// 【v450 movie で作成・v451 ops で feature/v449-ops3 に取り込み】ワークフローの案（N1・段階3）の「安全の追加テスト」。
// ワークフロー（.github/workflows）を変えたら流す。tests.html ではなく node で動かす（bash で手順を実際に動かすため）。
// 使い方：node scripts/checks/workflow-safety-check.mjs <本番の deploy-pages.yml> <案の deploy-pages.yml> <本番の calendar-archive.yml> <案の calendar-archive.yml>
//   本番の版は git show <本番のコミット>:.github/workflows/deploy-pages.yml > 一時ファイル で取り出して渡す。
// 確かめること（読むだけ。GitHub・本番には何も送らない）：
//   A. 段階3：案のすべての uses: が 40桁の SHA で固定され、後ろに版の名前がある。actions/ 以外のアクションを足していない
//   B. 権限・きっかけ・秘密の使い方が本番から増えていない（permissions・on:・secrets.・pull_request_target）
//      【v466 wf13】permissions は、下の ALLOWED_PERMISSION_ADDITIONS に名前を書いた「読むだけ」の追加（どの仕事に足したかも決める）だけを許す。
//      足したものは NG にしないが、毎回「本人の判断が要る追加」として行に出す（本番から消した権限・書き込みの権限の追加は NG）
//   C. 「公開するかを決める」の判定表：dry_run は公開しない／block が空（手順が落ちた）なら公開しない／block=false のときは本番と同じ判定
//      （bash で実際に動かす）。あわせて「アプリの更新（push）でも NEWS の block で公開が止まる」ことを事実として出す（本人の判断が要る点）
//   D. news_keep・calendar_keep：どの道でも block= を書く（書かずに終わる道が無い）・continue-on-error と if: always() が付いている
//   E.【v454 ops3】Dependabot（5つ目の引数に .github/dependabot.yml を渡したとき）：見るのは github-actions だけ・自動マージの項目が無い・
//      秘密（registries）を渡さない／どのワークフローにも pull_request・pull_request_target のきっかけが無い（Dependabot の PR で公開・秘密の処理が動かない）／
//      deploy-pages の push は master だけ／自動マージ・自動承認の手順（gh pr merge・--approve・fetch-metadata）が無い／pull-requests の書き込み権限が無い
//   G.【v467 wf14】actions: read が決めた仕事（build・safecopy_test）だけにあること・戻しの試しの仕事が公開・Issue・秘密に触れないこと
//   F.【v454 ops3】重なり：公開（push・定期・外からの合図）は1つの concurrency の組 pages で順番に動き、取り消さない（queue: max）。
//      記録の仕事は別の組。合図（workflow_dispatch）だけの別のワークフローが無い（あると pages の組の外で公開しうる）
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [masterDeploy, proposalDeploy, masterArchive, proposalArchive, dependabot = null] = process.argv.slice(2).map((path) => readFileSync(path, "utf8"));
let pass = 0;
let fail = 0;
const check = (ok, label, detail = "") => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? "OK " : "NG "} ${label}${detail ? `：${detail}` : ""}`);
};

// ---- A. 段階3 ----
for (const [name, text] of [["deploy-pages", proposalDeploy], ["calendar-archive", proposalArchive]]) {
  const uses = [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)].map((m) => ({ ref: m[1], tail: m[2].trim() }));
  const unpinned = uses.filter((u) => !/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/.test(u.ref));
  const noComment = uses.filter((u) => !/^#\s*v\d+(\.\d+)*$/.test(u.tail));
  const foreign = uses.filter((u) => !u.ref.startsWith("actions/"));
  check(uses.length > 0 && unpinned.length === 0, `A ${name}：uses ${uses.length}個がすべて 40桁の SHA`, unpinned.map((u) => u.ref).join(", "));
  check(noComment.length === 0, `A ${name}：SHA の後ろに版の名前（# vX.Y.Z）`, noComment.map((u) => u.ref).join(", "));
  check(foreign.length === 0, `A ${name}：GitHub 自身（actions/）以外のアクションを足していない`, foreign.map((u) => u.ref).join(", "));
}

// ---- B. 権限・きっかけ・秘密 ----
const lines = (text, re) => [...text.matchAll(re)].map((m) => m[0].trim()).sort();
// 【v455 ops4】on: の塊から、workflow_dispatch の inputs: の中身を外す／入力ごとの中身（名前 → 行をつないだ文字）を読む
const withoutInputs = (onBlock) => {
  const out = [];
  let skipIndent = -1;
  for (const line of onBlock.split("\n")) {
    const indent = line.match(/^\s*/)[0].length;
    if (skipIndent >= 0 && (line.trim() === "" || indent > skipIndent)) continue;
    skipIndent = -1;
    if (/^\s*inputs:\s*$/.test(line)) {
      skipIndent = indent;
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
};
const readInputs = (onBlock) => {
  const all = onBlock.split("\n");
  const at = all.findIndex((line) => /^\s*inputs:\s*$/.test(line));
  if (at < 0) return {};
  const base = all[at].match(/^\s*/)[0].length;
  const result = {};
  let current = null;
  for (const line of all.slice(at + 1)) {
    const indent = line.match(/^\s*/)[0].length;
    if (line.trim() === "") continue;
    if (indent <= base) break;
    const name = /^\s*([\w-]+):\s*$/.exec(line);
    if (name && indent === base + 2) {
      current = name[1];
      result[current] = "";
      continue;
    }
    if (current) result[current] += `${line.trim()}\n`;
  }
  return result;
};
const block = (text, start) => {
  // 行頭が start の行から、次の同じ深さの行の前まで（YAML を簡単に切り出す）
  const all = text.split("\n");
  const i = all.findIndex((line) => line === start);
  if (i < 0) return "";
  const out = [all[i]];
  for (let j = i + 1; j < all.length && (all[j].startsWith(" ") || all[j].trim() === "" || all[j].trim().startsWith("#")); j += 1) {
    if (!all[j].trim().startsWith("#")) out.push(all[j]);
  }
  return out.join("\n").trim();
};
// 【v466 wf13】本番から足してよい権限（ワークフロー → [{ job: 仕事の名前, line: "actions: read", why }]）。読むだけのものに限る
const ALLOWED_PERMISSION_ADDITIONS = Object.freeze({
  "deploy-pages": [
    { job: "build", line: "actions: read", why: "期限の日に、最後に正常に公開した回の控え（成果物 pages-safe-copy）を探して取り出す（v466 wf13）" },
    // 【v467 wf14】戻しの試しだけの仕事（手動の実行の safecopy_test のときだけ動く・公開しない）。仕事の見出しの行と、読むだけの2つ
    { job: "safecopy_test", line: "permissions:", why: "戻しの試しだけの新しい仕事の permissions の見出し（v467 wf14）" },
    { job: "safecopy_test", line: "contents: read", why: "戻しの試し：コードを読む（v467 wf14）" },
    { job: "safecopy_test", line: "actions: read", why: "戻しの試し：控えの一覧・実行の結果・zip を読む（v467 wf14）" },
  ],
  "calendar-archive": [],
});
const PERMISSION_LINE = /^\s*(?:permissions:.*|(?:contents|pages|id-token|issues|actions|pull-requests|statuses|checks|deployments|packages|security-events|attestations):\s*\w+)\s*$/gm;
// 仕事ごとの permissions の行（"仕事の名前 行" の形。全体の permissions は仕事の名前を "（全体）" にする）
const permissionsByJob = (text) => {
  const out = [];
  let job = "（全体）";
  let inJobs = false;
  for (const line of text.split("\n")) {
    if (/^jobs:\s*$/.test(line)) inJobs = true;
    const jobName = inJobs ? /^ {2}([\w-]+):\s*$/.exec(line) : null;
    if (jobName) job = jobName[1];
    if (new RegExp(PERMISSION_LINE.source).test(line)) out.push(`${job} ${line.trim()}`);
  }
  return out.sort();
};
const multisetMinus = (a, b) => {
  const rest = [...b];
  return a.filter((item) => {
    const at = rest.indexOf(item);
    if (at < 0) return true;
    rest.splice(at, 1);
    return false;
  });
};
for (const [name, before, after] of [["deploy-pages", masterDeploy, proposalDeploy], ["calendar-archive", masterArchive, proposalArchive]]) {
  const permBefore = permissionsByJob(before);
  const permAfter = permissionsByJob(after);
  const removedPerms = multisetMinus(permBefore, permAfter);
  const addedPerms = multisetMinus(permAfter, permBefore);
  const allowed = (ALLOWED_PERMISSION_ADDITIONS[name] ?? []).map((entry) => `${entry.job} ${entry.line}`);
  // 【v467 wf14】新しい仕事の見出しの行「仕事 permissions:」は、決めた追加にあるときだけ通す（中身の行は read だけ）
  const unexpected = addedPerms.filter((entry) => !allowed.includes(entry) || !(/:\s*read$/.test(entry) || /\spermissions:$/.test(entry)));
  check(removedPerms.length === 0 && unexpected.length === 0, `B ${name}：permissions が本番と同じ（足したのは、決めた読むだけの権限だけ）`, `${permBefore.length}行${removedPerms.length ? `／消えた ${removedPerms.join(", ")}` : ""}${unexpected.length ? `／決めていない追加 ${unexpected.join(", ")}` : ""}`);
  if (addedPerms.length && !unexpected.length) {
    console.log(`注意 B ${name}：本番から足した権限（本人の判断が要る）：${addedPerms.map((entry) => `${entry}（${(ALLOWED_PERMISSION_ADDITIONS[name] ?? []).find((item) => `${item.job} ${item.line}` === entry)?.why ?? ""}）`).join("・")}`);
  }
  check(addedPerms.every((entry) => /:\s*read$/.test(entry) || /\spermissions:$/.test(entry)), `B ${name}：本番に無い書き込みの権限（write）を、どの仕事にも足していない`, addedPerms.join(", "));
  // 【v455 ops4】きっかけ（イベント・枝・定期の時刻）は本番とまったく同じであること。手動の実行の入力（inputs）だけは別に確かめる：
  // 足してよいのは「真偽・既定 false」の入力だけ（印を付けた人の、その1回の実行にだけ効く）。本番の入力を消す・形を変えるのは不可
  // （外からの合図〈Apps Script〉は reason を送るので、消すと合図が失敗する）
  check(withoutInputs(block(before, "on:")) === withoutInputs(block(after, "on:")), `B ${name}：きっかけ（on:。手動の実行の入力を除く）が本番と同じ`);
  const inputsBefore = readInputs(block(before, "on:"));
  const inputsAfter = readInputs(block(after, "on:"));
  const changed = Object.keys(inputsBefore).filter((key) => inputsAfter[key] !== inputsBefore[key]);
  const added = Object.keys(inputsAfter).filter((key) => !(key in inputsBefore));
  const badAdded = added.filter((key) => !(/\btype: boolean\b/.test(inputsAfter[key]) && /\bdefault: false\b/.test(inputsAfter[key]) && !/\brequired: true\b/.test(inputsAfter[key])));
  check(changed.length === 0 && badAdded.length === 0, `B ${name}：手動の実行の入力は、本番のものがそのまま・足したのは「真偽・既定 false・必須でない」だけ`, `本番 ${Object.keys(inputsBefore).join(",") || "なし"}／足した ${added.join(",") || "なし"}${changed.length ? `／変わった ${changed.join(",")}` : ""}${badAdded.length ? `／形が違う ${badAdded.join(",")}` : ""}`);
  const secretsBefore = lines(before, /secrets\.[A-Z0-9_]+/g);
  const secretsAfter = lines(after, /secrets\.[A-Z0-9_]+/g);
  check(JSON.stringify(secretsBefore) === JSON.stringify(secretsAfter), `B ${name}：secrets の使い方が増えていない`, [...new Set(secretsAfter)].join(", "));
  check(!/pull_request_target/.test(after), `B ${name}：pull_request_target を使わない`);
  // シェルの命令の行（node・curl・echo・if [・elif）に ${{ }} を直接書かない（YAML の if: は対象外）
  const injected = after.split("\n").filter((l) => /^\s+(?:node|curl|echo|if \[|elif)\b/.test(l) && l.includes("${{"));
  check(injected.length === 0, `B ${name}：run の命令の行に \${{ }} を直接書かない（env で受け取る）`, injected.map((l) => l.trim().slice(0, 60)).join(" | "));
}

// ---- C. 公開の判定表（bash で動かす） ----
function extractRun(text, stepName) {
  const all = text.split("\n");
  const i = all.findIndex((line) => line.includes(`- name: ${stepName}`));
  if (i < 0) return null;
  const runAt = all.findIndex((line, j) => j > i && /^\s+run: \|\s*$/.test(line));
  const indent = all[runAt + 1].match(/^\s*/)[0].length;
  const body = [];
  for (let j = runAt + 1; j < all.length; j += 1) {
    const line = all[j];
    if (line.trim() !== "" && line.match(/^\s*/)[0].length < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}
const work = mkdtempSync(join(tmpdir(), "ops3safety-"));
function decide(script, env) {
  const out = join(work, "out.txt");
  writeFileSync(out, "");
  const file = join(work, "run.sh");
  writeFileSync(file, script);
  execFileSync("bash", [file], { env: { ...process.env, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(work, "summary.txt"), ...env }, stdio: ["ignore", "ignore", "inherit"] });
  return /deploy=true/.test(readFileSync(out, "utf8"));
}
const before = extractRun(masterDeploy, "公開するかを決める");
const after = extractRun(proposalDeploy, "公開するかを決める");
check(Boolean(before && after), "C 「公開するかを決める」の手順を両方で見つけた");
if (before && after) {
  // 【v465 audit12】公開前の点検の出力（AUDIT_BLOCK・AUDIT_STATUS）も「止めていない」の値を入れる（v465 から、空は止める側）
  const base = { EVENT_NAME: "schedule", DRY_RUN: "", YOUTUBE_DEPLOY: "", YOUTUBE_KEEP_OK: "", NEWS_FRESH: "", CALENDAR_FRESH: "", NEWS_HOLD: "", NEWS_BLOCK: "false", CALENDAR_BLOCK: "false", AUDIT_BLOCK: "false", AUDIT_STATUS: "ok" };
  const table = [];
  for (const EVENT_NAME of ["schedule", "push", "workflow_dispatch"])
    for (const DRY_RUN of ["", "true"])
      for (const YOUTUBE_DEPLOY of ["", "true"])
        for (const YOUTUBE_KEEP_OK of ["", "true"])
          for (const NEWS_FRESH of ["", "true"])
            for (const CALENDAR_FRESH of ["", "true"]) table.push({ ...base, EVENT_NAME, DRY_RUN, YOUTUBE_DEPLOY, YOUTUBE_KEEP_OK, NEWS_FRESH, CALENDAR_FRESH });
  const same = table.filter((env) => decide(before, env) !== decide(after, env));
  check(same.length === 0, `C block=false のときは本番と同じ判定（${table.length}通り）`, same.slice(0, 3).map((e) => JSON.stringify(e)).join(" "));
  const dry = table.filter((env) => env.EVENT_NAME === "workflow_dispatch" && env.DRY_RUN === "true").some((env) => decide(after, { ...env, NEWS_BLOCK: "true" }) || decide(after, env));
  check(!dry, "C dry_run の手動実行は、どの組み合わせでも公開しない");
  const failSafe = ["", "true", "garbage"].every((value) => !decide(after, { ...base, YOUTUBE_DEPLOY: "true", NEWS_BLOCK: value }) && !decide(after, { ...base, YOUTUBE_DEPLOY: "true", CALENDAR_BLOCK: value }));
  check(failSafe, "C block が空・true・おかしな値（手順が落ちた）なら公開しない（止める側に倒れる）");
  const pushBlocked = !decide(after, { ...base, EVENT_NAME: "push", YOUTUBE_DEPLOY: "true", NEWS_BLOCK: "true" });
  console.log(`事実：アプリの更新（push）でも、NEWS の前のデータを入れ直せない回は公開しない＝${pushBlocked ? "はい（アプリの更新も止まる。本人の判断が要る）" : "いいえ"}`);
  // 【v465 audit12】公開前の点検：AUDIT_BLOCK が "false" のときだけ止めていない（点検できていない・結果が無い・おかしな値は止める側）。
  // 点検の手順が無い本番の版（v463 より前）には AUDIT_BLOCK が無いので、案のときだけ確かめる
  if (/AUDIT_BLOCK/.test(after)) {
    const auditCases = [["true", "block"], ["true", "incomplete"], ["", ""], ["garbage", "ok"]];
    const auditSafe = auditCases.every(([AUDIT_BLOCK, AUDIT_STATUS]) => ["schedule", "push", "workflow_dispatch"].every((EVENT_NAME) => !decide(after, { ...base, EVENT_NAME, YOUTUBE_DEPLOY: "true", AUDIT_BLOCK, AUDIT_STATUS }) && !decide(after, { ...base, EVENT_NAME, YOUTUBE_KEEP_OK: "true", NEWS_FRESH: "true", AUDIT_BLOCK, AUDIT_STATUS })));
    check(auditSafe, "C 公開前の点検が止めた・点検できていない・結果が無い（空）・おかしな値なら、push・定期・手動のどれでも公開しない（止める側に倒れる）");
    check(decide(after, { ...base, YOUTUBE_DEPLOY: "true", AUDIT_BLOCK: "false", AUDIT_STATUS: "incomplete" }), "C 点検できていないが audit_override の印で block=false の回は、ほかの判定どおり公開する（例外は印の1回だけ）");
    console.log(`事実：アプリの更新（push）でも、公開前の点検が点検できていない回は公開しない＝${!decide(after, { ...base, EVENT_NAME: "push", YOUTUBE_DEPLOY: "true", AUDIT_BLOCK: "true", AUDIT_STATUS: "incomplete" }) ? "はい（v465 の決まり。急ぐときは手動の実行の audit_override）" : "いいえ"}`);
  }
}

// ---- D. news_keep・calendar_keep が、どの道でも block= を書く ----
for (const stepName of ["＝LOVE 最新情報のデータが無いときは、公開中のデータを入れ直す（できなければ公開を止める）", "＝LOVEカレンダーのデータが無いときは、前のデータを入れ直す"]) {
  const script = extractRun(proposalDeploy, stepName);
  check(Boolean(script), `D 手順を見つけた：${stepName.slice(0, 18)}…`);
  if (!script) continue;
  const all = proposalDeploy.split("\n");
  const at = all.findIndex((line) => line.includes(`- name: ${stepName}`));
  const header = all.slice(at, at + 8).join("\n");
  check(/if: always\(\)/.test(header) && /continue-on-error: true/.test(header), `D ${stepName.slice(0, 12)}…：if: always() と continue-on-error: true`);
  // 外の命令（curl・node・rm）を置きかえて、いろいろな道を通す
  const results = [];
  for (const scenario of [
    { name: "今回のファイルがある", file: "x", curl: 0, node: 0, previous: "ok", hold: "" },
    { name: "無い・前は404・hold なし", file: "", curl: 1, node: 1, previous: "absent", hold: "" },
    { name: "無い・入れ直せた", file: "", curl: 0, node: 0, previous: "ok", hold: "" },
    { name: "無い・入れ直せない", file: "", curl: 1, node: 1, previous: "fetch-failed", hold: "true" },
    { name: "無い・入れ直したが壊れている", file: "", curl: 0, node: 1, previous: "corrupt", hold: "true" },
  ]) {
    const dir = mkdtempSync(join(work, "s-"));
    const out = join(dir, "out.txt");
    writeFileSync(out, "");
    const stub = `set +e\ncd "${dir.replace(/\\/g, "/")}"\nmkdir -p data\n${scenario.file ? `echo '{"x":1}' > data/official-news.json; echo '{"x":1}' > data/official-schedule.json` : ""}\n` +
      `curl() { local o=""; while [ $# -gt 0 ]; do [ "$1" = "-o" ] && o="$2"; shift; done; [ ${scenario.curl} = 0 ] && [ -n "$o" ] && echo '{"y":1}' > "$o"; return ${scenario.curl}; }\n` +
      `node() { return ${scenario.node}; }\nSITE=https://example.invalid\n`;
    writeFileSync(join(dir, "run.sh"), stub + script);
    try {
      execFileSync("bash", [join(dir, "run.sh")], { env: { ...process.env, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, "summary.txt"), NEWS_PREVIOUS: scenario.previous, NEWS_HOLD: scenario.hold, CALENDAR_PREVIOUS: scenario.previous }, stdio: ["ignore", "ignore", "ignore"] });
    } catch {
      // 失敗で終わっても、block= を書いたかを見る（continue-on-error の手順）
    }
    const written = readFileSync(out, "utf8");
    results.push([scenario.name, (written.match(/block=(\w+)/) ?? [])[1] ?? "（書いていない）"]);
  }
  const missing = results.filter(([, value]) => value === "（書いていない）");
  check(missing.length === 0, `D ${stepName.slice(0, 12)}…：5つの道すべてで block= を書く`, results.map(([n, v]) => `${n}=${v}`).join("／"));
}
// ---- E. Dependabot とワークフローのきっかけ ----
for (const [name, text] of [["deploy-pages", proposalDeploy], ["calendar-archive", proposalArchive]]) {
  const on = block(text, "on:");
  check(!/^\s*pull_request(_target)?\s*:/m.test(on) && !/^\s*-\s*pull_request/m.test(on), `E ${name}：きっかけに pull_request・pull_request_target が無い（Dependabot の PR で動かない）`);
  check(!/gh pr (merge|review)|--approve|dependabot\/fetch-metadata|auto-merge|automerge/i.test(text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n")), `E ${name}：自動マージ・自動承認の手順が無い`);
  check(!/^\s*pull-requests:\s*write/m.test(text), `E ${name}：pull-requests の書き込み権限が無い`);
}
{
  const on = block(proposalDeploy, "on:");
  const pushBranches = /push:\s*\n\s*branches:\s*\n((?:\s*-\s*\S+\s*\n)+)/.exec(on)?.[1].split("\n").map((l) => l.replace(/^\s*-\s*/, "").trim()).filter(Boolean) ?? [];
  check(JSON.stringify(pushBranches) === JSON.stringify(["master"]), "E deploy-pages：push のきっかけは master だけ（Dependabot の枝への push では動かない）", pushBranches.join(","));
  const archiveOn = block(proposalArchive, "on:");
  check(/workflow_run:\s*\n\s*workflows:\s*\["Deploy to GitHub Pages"\]/.test(archiveOn) && !/push:|schedule:|workflow_dispatch:/.test(archiveOn), "E calendar-archive：きっかけは「Deploy to GitHub Pages」のあとだけ");
}
if (dependabot !== null) {
  const body = dependabot.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
  const ecosystems = [...body.matchAll(/package-ecosystem:\s*"?([\w-]+)"?/g)].map((m) => m[1]);
  check(ecosystems.length > 0 && ecosystems.every((e) => e === "github-actions"), "E dependabot.yml：見るのは github-actions だけ", ecosystems.join(","));
  check(!/auto-?merge|registries:|insecure-external-code-execution|target-branch:/i.test(body), "E dependabot.yml：自動マージ・秘密の登録（registries）・外のコードの実行・別の枝への PR が無い");
  check(/open-pull-requests-limit:\s*[1-5]\b/.test(body), "E dependabot.yml：同時に開く PR の数に上限がある（1〜5）");
}

// ---- G.【v467 wf14】権限の広がりと、戻しの試しの仕事 ----
{
  // 仕事ごとの permissions を読む（"仕事 行" の形）
  const perms = permissionsByJob(proposalDeploy);
  const jobsWith = (line) => perms.filter((entry) => entry.endsWith(` ${line}`)).map((entry) => entry.split(" ")[0]).sort();
  check(JSON.stringify(jobsWith("actions: read").filter((job) => job !== "（全体）")) === JSON.stringify(["build", "safecopy_test"].filter((job) => perms.some((entry) => entry.startsWith(`${job} `)))) && !jobsWith("actions: read").includes("（全体）"),
    "G deploy-pages：actions: read は build と safecopy_test の仕事だけ（全体・gate・deploy に無い）", jobsWith("actions: read").join(","));
  check(!/^\s*actions:\s*write/m.test(proposalDeploy) && !/^\s*permissions:\s*(write-all|read-all)\s*$/m.test(proposalDeploy), "G deploy-pages：actions: write・write-all・read-all を使わない");
  // 仕事の塊を切り出す
  const jobBlock = (text, job) => {
    const all = text.split("\n");
    const at = all.findIndex((line) => line === `  ${job}:`);
    if (at < 0) return "";
    const out = [];
    for (let j = at + 1; j < all.length && !/^ {2}[\w-]+:\s*$/.test(all[j]) && !/^\S/.test(all[j]); j += 1) if (!all[j].trim().startsWith("#")) out.push(all[j]);
    return out.join("\n");
  };
  const test = jobBlock(proposalDeploy, "safecopy_test");
  if (test) {
    check(/^\s{4}if: github\.event_name == 'workflow_dispatch' && inputs\.safecopy_test == true\s*$/m.test(test), "G safecopy_test：手動の実行で印を付けたときだけ動く");
    check(!/secrets\./.test(test) && !/YOUTUBE|API_KEY/.test(test), "G safecopy_test：secrets・YouTube の鍵を使わない");
    check(!/upload-(pages-)?artifact|deploy-pages|gh issue|git push/.test(test), "G safecopy_test：成果物を残さない・公開しない・Issue を書かない・push しない");
    check(/safe-copy\.mjs restore-test/.test(test), "G safecopy_test：safe-copy.mjs restore-test を呼ぶ");
    const build = jobBlock(proposalDeploy, "build");
    check(/^\s{4}if: .*inputs\.safecopy_test != true/m.test(build), "G build：戻しの試しの実行では動かない（公開の流れが動かない）");
    const deploy = jobBlock(proposalDeploy, "deploy");
    check(/^\s{4}needs: build\s*$/m.test(deploy) && /^\s{4}if: needs\.build\.outputs\.deploy == 'true'\s*$/m.test(deploy), "G deploy：build の答えだけで動く（戻しの試しを待たない・試しでは公開しない）");
  } else {
    console.log("事実：戻しの試しの仕事（safecopy_test）は無い（v466 の形）");
  }
}

// ---- F. 重なり（concurrency） ----
{
  const deployConcurrency = block(proposalDeploy, "concurrency:");
  check(/group:\s*pages\b/.test(deployConcurrency) && /cancel-in-progress:\s*false/.test(deployConcurrency) && /queue:\s*max/.test(deployConcurrency), "F deploy-pages：公開は1つの組（pages）で順番に・取り消さない（queue: max）", deployConcurrency.replace(/\s+/g, " "));
  check(!/^\s{2,}concurrency:/m.test(proposalDeploy), "F deploy-pages：仕事ごとの別の concurrency で組を分けていない（push・定期・合図が同じ組）");
  const archiveConcurrency = block(proposalArchive, "concurrency:");
  check(/group:\s*calendar-archive\b/.test(archiveConcurrency) && /cancel-in-progress:\s*false/.test(archiveConcurrency), "F calendar-archive：別の組（calendar-archive）で順番に・取り消さない", archiveConcurrency.replace(/\s+/g, " "));
}

rmSync(work, { recursive: true, force: true });
console.log(`\n合計 ${pass + fail}件：成功 ${pass}／失敗 ${fail}`);
process.exit(fail ? 1 : 0);
