// 公開前のデータ点検（pre-publish-audit.mjs）の自己点検（2026-12-24 v463 audit11 新設）。手元で流す。ワークフローでは流さない。
//   node scripts/checks/pre-publish-audit-selftest.mjs
// リポジトリの js/・data/・tools/・scripts/・sw.js を OS の一時フォルダに写し、写しのほうを壊して、点検が
// 「止める／止めない／手動の印は workflow_dispatch のときだけ」になるかを確かめる。
// 【v465 audit12】道具が落ちた・時間切れ・出力が半分・形が違う・Node が無いときは「点検できていない」（status=incomplete）として
//   止める（block=true）・印（手動の実行の audit_override）のときだけ止めない、を確かめる（v463 は「道具が落ちても止めない」だった）。
// 最後に、ワークフローの手順「公開前のデータを点検する」「公開するかを決める」の run を bash で動かして、出力と判定を確かめる。
// 【決まり】リポジトリのファイルは1つも書き換えない（本物のリポジトリでは点検を1回流すだけで、前後でファイルが同じかを確かめる）。
//   外のサイトへは行かない。一時フォルダは最後に消す。
import { readFile, writeFile, readdir, mkdir, mkdtemp, rm, cp, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = "scripts/checks/pre-publish-audit.mjs";
const COPY_ITEMS = ["js", "data", "tools", "scripts", "sw.js"];
const LIMIT_SECONDS = 30;
let pass = 0;
let fail = 0;
const check = (ok, label, detail = "") => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? "OK " : "NG "} ${label}${ok || !detail ? "" : `（${detail}）`}`);
};
const slash = (file) => file.replace(/\\/g, "/");

function runAudit(root, outDir, extra = []) {
  return new Promise((resolve) => {
    const started = Date.now();
    execFile(process.execPath, [path.join(root, SCRIPT), "--out-dir", outDir, "--summary", path.join(outDir, "summary.md"), ...extra], { cwd: root, timeout: 120_000, maxBuffer: 8 * 1024 * 1024 }, (problem, stdout, stderr) => {
      const code = problem ? (typeof problem.code === "number" ? problem.code : 1) : 0;
      resolve({ code, stdout, stderr, seconds: (Date.now() - started) / 1000 });
    });
  });
}

async function readOutputs(outDir) {
  const file = path.join(outDir, "outputs.txt");
  if (!existsSync(file)) return null;
  return Object.fromEntries((await readFile(file, "utf8")).trim().split("\n").map((line) => line.split("=")));
}
const readResult = async (outDir) => JSON.parse(await readFile(path.join(outDir, "result.json"), "utf8"));

// リポジトリのファイルの指紋（点検の前後で同じか）
async function fingerprint(root) {
  const hash = createHash("sha256");
  const walk = async (dir) => {
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else {
        hash.update(slash(path.relative(root, full)));
        hash.update(await readFile(full));
      }
    }
  };
  for (const item of COPY_ITEMS.concat(["tests.html", "index.html", ".github"])) {
    const full = path.join(root, item);
    if (!existsSync(full)) continue;
    if ((await stat(full)).isDirectory()) await walk(full);
    else {
      hash.update(item);
      hash.update(await readFile(full));
    }
  }
  return hash.digest("hex");
}
const gitStatus = (root) => spawnSync("git", ["-c", "gc.auto=0", "status", "--porcelain", "--ignored", "--untracked-files=all"], { cwd: root, encoding: "utf8" }).stdout ?? "";

// 写しのファイルを一時的に変えて流し、元に戻す
async function withChange(copy, file, change, body) {
  const full = path.join(copy, file);
  const original = await readFile(full, "utf8");
  const changed = change(original);
  if (changed === original) throw new Error(`見本の変更が効いていない：${file}`);
  await writeFile(full, changed, "utf8");
  try {
    return await body();
  } finally {
    await writeFile(full, original, "utf8");
  }
}

// ワークフローの手順の run を取り出す（10文字の字下げを外す）
function workflowRun(workflow, stepName) {
  const steps = workflow.split(/\n {6}- name: /);
  const step = steps.find((entry) => entry.startsWith(stepName));
  if (!step) throw new Error(`ワークフローに手順「${stepName}」が無い`);
  const body = step.split(/\n {8}run: \|\n/)[1] ?? "";
  const lines = [];
  for (const line of body.split("\n")) {
    if (line.trim() === "") {
      lines.push("");
      continue;
    }
    if (!line.startsWith("          ")) break;
    lines.push(line.slice(10));
  }
  return lines.join("\n");
}
const hasBash = () => spawnSync("bash", ["-c", "echo ok"], { encoding: "utf8" }).stdout?.trim() === "ok";
function runBash(script, cwd, env) {
  const result = spawnSync("bash", ["-c", script], { cwd, env: { ...process.env, ...env }, encoding: "utf8", timeout: 180_000 });
  return { code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}
const parseOutputFile = async (file) => Object.fromEntries((existsSync(file) ? await readFile(file, "utf8") : "").trim().split("\n").filter(Boolean).map((line) => line.split("=")));

async function main() {
  const temp = await mkdtemp(path.join(os.tmpdir(), "pre-publish-audit-selftest-"));
  let n = 0;
  const outDir = async () => {
    n += 1;
    const dir = path.join(temp, `out-${String(n).padStart(2, "0")}`);
    await mkdir(dir, { recursive: true });
    return dir;
  };
  try {
    // ---- 1. 本物のリポジトリ（1回だけ流す。前後でファイルが同じ） ----
    const beforePrint = await fingerprint(REPO);
    const beforeStatus = gitStatus(REPO);
    const realOut = await outDir();
    const real = await runAudit(REPO, realOut, ["--event", "push"]);
    const realOutputs = await readOutputs(realOut);
    check(real.code === 0, "本物：終了コード 0", `code=${real.code} ${real.stderr.slice(0, 300)}`);
    check(realOutputs?.block === "false" && realOutputs?.completed === "true" && realOutputs?.found === "false" && ["ok", "warn"].includes(realOutputs?.status), "本物：今のデータで止める理由 0 件・道具が最後まで動いた（status は ok か warn）", JSON.stringify(realOutputs));
    check(real.seconds < LIMIT_SECONDS, `本物：${LIMIT_SECONDS} 秒以内（${real.seconds.toFixed(1)} 秒）`);
    check((await fingerprint(REPO)) === beforePrint && gitStatus(REPO) === beforeStatus, "本物：点検の前後でリポジトリのファイルが同じ（書き換え・新しいファイル・消したファイルが無い）");
    const realResult = await readResult(realOut);
    // 【v463 統合】本物の知らせるだけの件数は、データを直すと 0 にもなる（tvVariety の重なりを直して 0 件になった）。止めないことだけを確かめる
    check(realResult.decision.block === false, `本物：知らせるだけ（${realResult.decision.counts.warn}件）では止めない`);
    const realSummary = await readFile(path.join(realOut, "summary.md"), "utf8");
    check(realSummary.includes("### 公開前のデータ点検") && realSummary.includes("公開を止める食い違いは無い") && !realSummary.includes("${{"), "本物：Summary に日本語のまとめを書く");
    check(!existsSync(path.join(realOut, "issue.md")) && !existsSync(path.join(realOut, "tool-issue.md")), "本物：止める理由も道具の壊れも無いので Issue の本文を作らない");

    // ---- 2. 写しで、壊した見本 ----
    const copy = path.join(temp, "repo");
    for (const item of COPY_ITEMS) await cp(path.join(REPO, item), path.join(copy, item), { recursive: true });
    const copyOut = await outDir();
    const copyRun = await runAudit(copy, copyOut, ["--event", "push"]);
    check(copyRun.code === 0 && (await readOutputs(copyOut))?.block === "false", "写し：そのままなら止めない（写しが正しく動く）", copyRun.stderr.slice(0, 200));

    const expectBlock = async (label, file, change, predicate, extra = ["--event", "push"]) =>
      withChange(copy, file, change, async () => {
        const out = await outDir();
        const run = await runAudit(copy, out, extra);
        const outputs = await readOutputs(out);
        const result = existsSync(path.join(out, "result.json")) ? await readResult(out) : null;
        const blockItems = (result?.items ?? []).filter((item) => item.gate === "block");
        check(run.code === 0 && outputs?.block === "true" && outputs?.completed === "true" && outputs?.status === "block" && blockItems.some(predicate), `止める見本：${label}`, `code=${run.code} outputs=${JSON.stringify(outputs)} block=${JSON.stringify(blockItems.slice(0, 2))}`);
        check(existsSync(path.join(out, "issue.md")) && (await readFile(path.join(out, "issue.md"), "utf8")).includes("<!-- pre-publish-audit-key:"), `止める見本：${label} → Issue の本文（印つき）を作る`);
        return { out, outputs, result };
      });

    await expectBlock("データのファイルが読めない（文法の誤り）", "js/data/magazines.js", (text) => `${text}\nexport const BROKEN_FOR_SELFTEST = ;\n`, (item) => item.area === "load" && item.id === "magazines.js");
    await expectBlock("作り直し忘れの索引", "js/data/seichiSearchSummary.js", (text) => `${text}\n// 作り直し忘れの見本\n`, (item) => item.area === "index" && item.id === "js/data/seichiSearchSummary.js");
    await expectBlock(
      "公式動画の重なり",
      "js/data/officialVideos.js",
      (text) => {
        const lines = text.split("\n");
        const at = lines.findIndex((line) => line.startsWith("export const OFFICIAL_VIDEOS = Object.freeze(["));
        return [...lines.slice(0, at + 2), lines[at + 1], ...lines.slice(at + 2)].join("\n");
      },
      (item) => item.area === "video" && item.message.includes("同じ動画 ID")
    );
    await expectBlock("アプリが読む名前（export）が無い", "js/data/members.js", (text) => text.replace("export const MEMBERS = [", "export const MEMBERS_RENAMED_FOR_SELFTEST = ["), (item) => item.area === "load");
    // 【v466 wf13】架空のデータが本番に混ざらない（撮影で使った形の架空の再生記念・撮影用のファイル）
    const FIRST_MILESTONE = '    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 1_000_000,';
    await expectBlock(
      "撮影用の架空の再生記念（出典の種類 test・「テスト用」・example.com）",
      "js/data/mvMilestones.js",
      (text) => text.replace(FIRST_MILESTONE, `    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 100_000_000, announcedOn: "2026-12-20", source: { type: "test", label: "テスト用の架空の発表", url: "https://example.com/mv-gallery-test" } },\n${FIRST_MILESTONE}`),
      (item) => item.area === "fake" && item.message.includes("出典の種類が「test」")
    );
    await expectBlock("js/data の架空の宛先（example.com）", "js/data/members.js", (text) => `${text}\nexport const LINKS_FOR_SELFTEST = [{ url: "https://example.com/shot" }];\n`, (item) => item.area === "fake" && item.message.includes("example.com"));
    {
      // 撮影用の名前のファイル（写しには .git が無い＝git が読めない → git に入っているとみなして止める側）
      const fakeFile = path.join(copy, "js/data/fake_stats.json");
      await writeFile(fakeFile, JSON.stringify({ schema: 1, source: "youtube-data-api-v3", note: "撮影用の架空のデータ（selftest）", videos: {} }), "utf8");
      try {
        const out = await outDir();
        const run = await runAudit(copy, out, ["--event", "push"]);
        const outputs = await readOutputs(out);
        const result = existsSync(path.join(out, "result.json")) ? await readResult(out) : null;
        const hit = (result?.items ?? []).some((item) => item.gate === "block" && item.area === "fake" && item.file === "js/data/fake_stats.json");
        check(run.code === 0 && outputs?.block === "true" && outputs?.status === "block" && hit, "止める見本：撮影用の名前のファイル（js/data/fake_stats.json）", JSON.stringify(outputs));
      } finally {
        await rm(fakeFile, { force: true });
      }
    }

    // ---- 3. 手動の印（audit_override）：workflow_dispatch のときだけ ----
    await withChange(copy, "js/data/seichiSearchSummary.js", (text) => `${text}\n// 作り直し忘れの見本\n`, async () => {
      const cases = [
        [["--event", "workflow_dispatch", "--override", "true"], { block: "false", found: "true", overridden: "true" }],
        [["--event", "workflow_dispatch", "--override", "false"], { block: "true", found: "true", overridden: "false" }],
        [["--event", "push", "--override", "true"], { block: "true", found: "true", overridden: "false" }],
        [["--event", "schedule", "--override", "true"], { block: "true", found: "true", overridden: "false" }],
      ];
      for (const [extra, expected] of cases) {
        const out = await outDir();
        await runAudit(copy, out, extra);
        const outputs = await readOutputs(out);
        check(Object.entries(expected).every(([key, value]) => outputs?.[key] === value), `手動の印：${extra.join(" ")} → block=${expected.block}`, JSON.stringify(outputs));
        if (expected.overridden === "true") {
          const issue = await readFile(path.join(out, "issue.md"), "utf8");
          check(issue.includes("この1回は止めずに公開しました"), "手動の印：止めなかった回も Issue に「食い違いは残っている」と書く");
        }
      }
    });

    // ---- 4. 日付で変わるものは止めない（3年後の今日） ----
    const laterOut = await outDir();
    await runAudit(copy, laterOut, ["--event", "schedule", "--today=2029-12-24"]);
    const laterOutputs = await readOutputs(laterOut);
    check(laterOutputs?.block === "false" && laterOutputs?.completed === "true", "日付：3年後の今日（2029-12-24）でも止める理由は増えない", JSON.stringify(laterOutputs));

    // ---- 5. 【v465 audit12】道具が落ちたら「点検できていない」として止める（印〈手動の実行〉のときだけ止めない） ----
    await withChange(copy, "tools/data-check/auditChecks.mjs", (text) => `${text}\n}}} // 壊した見本\n`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      const outputs = await readOutputs(out);
      const result = existsSync(path.join(out, "result.json")) ? await readResult(out) : null;
      check(run.code === 0 && outputs?.block === "true" && outputs?.completed === "false" && outputs?.status === "incomplete" && outputs?.found === "false", "道具の壊れ：点検の1つが読めない → 点検できていない（status=incomplete）として止める（block=true）", `code=${run.code} ${JSON.stringify(outputs)}`);
      check((result?.toolErrors ?? []).some((entry) => entry.label.includes("auditChecks.mjs") && entry.source === "audit") && (result?.groups ?? []).some((group) => group.source === "data-check") && (result?.groups ?? []).some((group) => group.source === "index"), "道具の壊れ：壊れた道具を名前で知らせ、ほかの点検（情報の点検・索引）は流す");
      const toolIssue = existsSync(path.join(out, "tool-issue.md")) ? await readFile(path.join(out, "tool-issue.md"), "utf8") : "";
      check(toolIssue.includes("この回は公開しませんでした（サイトは前のまま）") && toolIssue.includes("audit_override") && !toolIssue.includes("これだけでは公開を止めていません"), "道具の壊れ：道具の Issue の本文に「公開しなかった」と急ぐときの印を書く");
      const summary = await readFile(path.join(out, "summary.md"), "utf8");
      check(summary.includes("**点検できていない（道具の失敗）→ 公開を止める**") && summary.includes("#### 点検できていない部分（道具の失敗・1件。データの食い違いではない）"), "道具の壊れ：Summary で「点検できていない」を重大な食い違い・軽い警告と分けて書く");
      for (const [extra, expected, label] of [
        [["--event", "workflow_dispatch", "--override", "true"], { block: "false", overridden: "true", status: "incomplete" }, "手動の実行＋印 → 止めない"],
        [["--event", "push", "--override", "true"], { block: "true", overridden: "false", status: "incomplete" }, "push の印は効かない → 止める"],
        [["--event", "schedule", "--override", "true"], { block: "true", overridden: "false", status: "incomplete" }, "定期実行の印は効かない → 止める"],
      ]) {
        const out2 = await outDir();
        await runAudit(copy, out2, extra);
        const outputs2 = await readOutputs(out2);
        check(Object.entries(expected).every(([key, value]) => outputs2?.[key] === value), `道具の壊れ：${label}`, JSON.stringify(outputs2));
        if (expected.overridden === "true") check((await readFile(path.join(out2, "tool-issue.md"), "utf8")).includes("この1回は点検できていないまま公開しました"), "道具の壊れ：印で止めなかった回も、道具の Issue に「点検できていないまま公開した」と書く");
      }
    });
    await withChange(copy, "tools/seichi/build-search-summary.mjs", (text) => `throw new Error("壊した見本");\n${text}`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      const outputs = await readOutputs(out);
      check(run.code === 0 && outputs?.block === "true" && outputs?.completed === "false" && outputs?.status === "incomplete", "道具の壊れ：索引を作る道具が落ちる → 点検できていないとして止める", JSON.stringify(outputs));
    });
    await withChange(copy, "scripts/checks/prePublishAuditCore.mjs", (text) => `${text}\nexport const = ; // 壊した見本\n`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      check(run.code !== 0 && !existsSync(path.join(out, "outputs.txt")), "道具の壊れ：点検のスクリプトそのものが落ちたら終了コードが 0 でなく、outputs.txt を書かない（ワークフローが status=incomplete・block=true を書く）", `code=${run.code}`);
    });

    // ---- 6. リポジトリの中に書かない ----
    const inside = path.join(copy, "tmp-audit-out");
    const insideRun = await new Promise((resolve) => execFile(process.execPath, [path.join(copy, SCRIPT), "--out-dir", inside], { cwd: copy }, (problem) => resolve(problem?.code ?? 0)));
    check(insideRun === 2 && !existsSync(inside), "リポジトリの中の --out-dir は断る（終了コード 2・フォルダを作らない）", `code=${insideRun}`);

    // ---- 7. ワークフローの手順を bash で動かす ----
    if (!hasBash()) {
      console.log("（bash が無いので、ワークフローの手順の確かめは飛ばした）");
    } else {
      const workflow = await readFile(path.join(REPO, ".github/workflows/deploy-pages.yml"), "utf8");
      const auditScript = workflowRun(workflow, "公開前のデータを点検する");
      const publishScript = workflowRun(workflow, "公開するかを決める");
      const stepEnv = async (extra = {}) => {
        const dir = await outDir();
        return { dir, env: { RUNNER_TEMP: slash(dir), GITHUB_OUTPUT: slash(path.join(dir, "github-output.txt")), GITHUB_STEP_SUMMARY: slash(path.join(dir, "step-summary.md")), EVENT_NAME: "push", RUN_URL: "https://example.invalid/run/1", AUDIT_OVERRIDE_REQUEST: "", ...extra } };
      };
      const copyTopBefore = (await readdir(copy)).sort().join(",");
      {
        const { dir, env } = await stepEnv();
        const run = runBash(auditScript, copy, env);
        const output = await parseOutputFile(path.join(dir, "github-output.txt"));
        check(run.code === 0 && output.block === "false" && output.completed === "true" && ["ok", "warn"].includes(output.status) && existsSync(path.join(dir, "pre-publish-audit", "result.json")), "手順：ふだんは block=false・status は ok か warn・結果は RUNNER_TEMP に置く", `${run.code} ${JSON.stringify(output)} ${run.stderr.slice(0, 200)}`);
        check((await readdir(copy)).sort().join(",") === copyTopBefore, "手順：リポジトリ（写し）の中にファイルを作らない");
      }
      await withChange(copy, "js/data/seichiSearchSummary.js", (text) => `${text}\n// 作り直し忘れの見本\n`, async () => {
        const { dir, env } = await stepEnv();
        const run = runBash(auditScript, copy, env);
        const output = await parseOutputFile(path.join(dir, "github-output.txt"));
        const summary = existsSync(path.join(dir, "step-summary.md")) ? await readFile(path.join(dir, "step-summary.md"), "utf8") : "";
        check(run.code === 0 && output.block === "true" && output.found === "true" && output.status === "block" && existsSync(path.join(dir, "pre-publish-audit", "issue.md")), "手順：重大な食い違いがあれば block=true・status=block・Issue の本文を作る", JSON.stringify(output));
        check(summary.includes("#### 重大なデータの食い違い（公開を止める理由・1件）") && summary.includes("**直し方**"), "手順：Summary に止めた理由と直し方を書く");
      });
      // 【v465 audit12】道具の失敗の場面（スクリプトが落ちる・時間切れ・出力が半分・形が違う・Node が無い）→ status=incomplete・block=true。印のときだけ block=false
      const stepCase = async (label, extraEnv, expected, { prefix = "", summaryText = null } = {}) => {
        const { dir, env } = await stepEnv(extraEnv);
        const started = Date.now();
        const run = runBash(prefix + auditScript, copy, env);
        const output = await parseOutputFile(path.join(dir, "github-output.txt"));
        const summary = existsSync(path.join(dir, "step-summary.md")) ? await readFile(path.join(dir, "step-summary.md"), "utf8") : "";
        const ok = run.code === 0 && Object.entries(expected).every(([key, value]) => output[key] === value) && Object.keys(output).length === 5 && (summaryText === null || summary.includes(summaryText));
        check(ok, `手順：${label}`, `code=${run.code} ${JSON.stringify(output)} ${run.stdout.slice(-200)} ${run.stderr.slice(-200)}`);
        return { output, seconds: (Date.now() - started) / 1000 };
      };
      const stopped = { block: "true", found: "false", completed: "false", overridden: "false", status: "incomplete" };
      const overriddenRun = { block: "false", found: "false", completed: "false", overridden: "true", status: "incomplete" };
      const dispatchOverride = { EVENT_NAME: "workflow_dispatch", AUDIT_OVERRIDE_REQUEST: "true" };
      await withChange(copy, "scripts/checks/prePublishAuditCore.mjs", (text) => `${text}\nexport const = ; // 壊した見本\n`, async () => {
        await stepCase("スクリプトが落ちた → 点検できていない・止める（Summary に1行）", {}, stopped, { summaryText: "点検できていない（点検のスクリプトが最後まで動かなかった" });
        await stepCase("スクリプトが落ちた＋手動の実行の印 → 止めない（Summary に1行）", dispatchOverride, overriddenRun, { summaryText: "audit_override の印で、この1回は止めずに公開する" });
        await stepCase("スクリプトが落ちた＋push の印（効かない）→ 止める", { EVENT_NAME: "push", AUDIT_OVERRIDE_REQUEST: "true" }, stopped);
        await stepCase("スクリプトが落ちた＋定期実行の印（効かない）→ 止める", { EVENT_NAME: "schedule", AUDIT_OVERRIDE_REQUEST: "true" }, stopped);
      });
      await withChange(copy, SCRIPT, () => "await new Promise((resolve) => setTimeout(resolve, 60_000));\n", async () => {
        const slow = await stepCase("時間切れ（timeout で切る）→ 点検できていない・止める", { AUDIT_TIME_LIMIT_SECONDS: "2" }, stopped, { summaryText: "点検できていない" });
        check(slow.seconds < 20, `手順：時間切れは上限で切れる（${slow.seconds.toFixed(1)} 秒。手順の上限〈3分〉より前に「点検できていない」を書く）`);
        await stepCase("時間切れ＋手動の実行の印 → 止めない", { ...dispatchOverride, AUDIT_TIME_LIMIT_SECONDS: "2" }, overriddenRun);
      });
      const writer = (body) => () => `import { writeFileSync } from "node:fs";\nconst dir = process.argv[process.argv.indexOf("--out-dir") + 1];\nwriteFileSync(dir + "/outputs.txt", ${JSON.stringify(body)});\n`;
      const badOutputs = [
        ["出力が半分（途中で切れた）", "block=false\nfound=fal"],
        ["出力の名前が足りない（status が無い・v463 の形）", "block=false\nfound=false\ncompleted=true\noverridden=false\n"],
        ["出力の名前が2回（block が true と false）", "block=true\nblock=false\nfound=false\ncompleted=true\noverridden=false\n"],
        ["出力の値がおかしい（status=maybe）", "block=false\nfound=false\ncompleted=true\noverridden=false\nstatus=maybe\n"],
        ["出力の行が多い", "block=false\nfound=false\ncompleted=true\noverridden=false\nstatus=ok\nextra=1\n"],
        ["食い違いがあるのに block=false（印なし）", "block=false\nfound=true\ncompleted=true\noverridden=false\nstatus=block\n"],
        ["点検できていないのに block=false（印なし）", "block=false\nfound=false\ncompleted=false\noverridden=false\nstatus=incomplete\n"],
        ["印を使ったと書くが、印は頼まれていない", "block=false\nfound=true\ncompleted=true\noverridden=true\nstatus=block\n"],
      ];
      for (const [label, body] of badOutputs) {
        await withChange(copy, SCRIPT, writer(body), async () => stepCase(`${label} → 使わない・点検できていない・止める`, {}, stopped));
      }
      await withChange(copy, SCRIPT, writer("block=false\nfound=false\ncompleted=true\noverridden=false\nstatus=ok\n"), async () => {
        await stepCase("形の正しい出力はそのまま使う（ふだんの道）", {}, { block: "false", found: "false", completed: "true", overridden: "false", status: "ok" });
      });
      await withChange(copy, SCRIPT, writer("block=false\nfound=true\ncompleted=true\noverridden=true\nstatus=block\n"), async () => {
        await stepCase("印を頼んだ手動の実行で、食い違いがあるのに block=false・overridden=true → そのまま使う", dispatchOverride, { block: "false", found: "true", completed: "true", overridden: "true", status: "block" });
      });
      // Node が無い（PATH から node を外す）。外せない環境なら確かめを飛ばす（まちがって成功にしない）
      const noNode = 'export PATH="$(printf "%s" "$PATH" | tr ":" "\\n" | grep -vi node | paste -sd: -)"\nif command -v node >/dev/null 2>&1; then echo "NODE_STILL_FOUND"; exit 99; fi\n';
      const probe = runBash(`${noNode}echo READY`, copy, {});
      if (probe.stdout.includes("READY")) {
        await stepCase("Node が無い → 点検できていない・止める", {}, stopped, { prefix: noNode, summaryText: "点検できていない" });
        await stepCase("Node が無い＋手動の実行の印 → 止めない", dispatchOverride, overriddenRun, { prefix: noNode });
      } else {
        console.log("（PATH から node を外せない環境なので、「Node が無い」の確かめは飛ばした）");
      }
      // 「公開するかを決める」：AUDIT_BLOCK が "false" のときだけ止めていない（true・空・おかしな値は止める側）。dry_run が先・最新情報／カレンダーの順は変えない
      const decide = async (env) => {
        const { dir, env: base } = await stepEnv();
        const run = runBash(publishScript, copy, { ...base, DRY_RUN: "false", YOUTUBE_DEPLOY: "true", YOUTUBE_KEEP_OK: "", NEWS_FRESH: "", CALENDAR_FRESH: "", NEWS_HOLD: "false", NEWS_BLOCK: "false", CALENDAR_BLOCK: "false", AUDIT_BLOCK: "false", AUDIT_STATUS: "ok", ...env });
        const summary = existsSync(path.join(dir, "step-summary.md")) ? await readFile(path.join(dir, "step-summary.md"), "utf8") : "";
        return { deploy: (await parseOutputFile(path.join(dir, "github-output.txt"))).deploy, text: run.stdout + summary };
      };
      const decisions = [
        [{ AUDIT_BLOCK: "true", AUDIT_STATUS: "block" }, "false", "重大な食い違いで点検が止めた", "重大なデータの食い違いを見つけた"],
        [{ AUDIT_BLOCK: "true", AUDIT_STATUS: "incomplete" }, "false", "点検できていない（道具の失敗）", "点検できていない・道具の失敗"],
        [{ AUDIT_BLOCK: "", AUDIT_STATUS: "" }, "false", "点検の出力が空（手順の時間切れ）→ 止める側", "点検の結果が無い"],
        [{ AUDIT_BLOCK: "garbage", AUDIT_STATUS: "ok" }, "false", "点検の出力がおかしな値 → 止める側", "点検の結果が無い"],
        [{ AUDIT_BLOCK: "false", AUDIT_STATUS: "ok" }, "true", "点検が止めない（問題なし）", null],
        [{ AUDIT_BLOCK: "false", AUDIT_STATUS: "warn" }, "true", "点検が止めない（軽い警告だけ）", null],
        [{ AUDIT_BLOCK: "false", AUDIT_STATUS: "incomplete" }, "true", "点検できていないが印で止めない（block=false）", null],
        [{ AUDIT_BLOCK: "true", AUDIT_STATUS: "block", YOUTUBE_DEPLOY: "", YOUTUBE_KEEP_OK: "true", NEWS_FRESH: "true" }, "false", "点検が止めた（ニュースだけ新しい日）", null],
        [{ AUDIT_BLOCK: "false", YOUTUBE_DEPLOY: "", YOUTUBE_KEEP_OK: "true", NEWS_FRESH: "true" }, "true", "点検が止めない（ニュースだけ新しい日）", null],
        [{ AUDIT_BLOCK: "false", EVENT_NAME: "workflow_dispatch", DRY_RUN: "true" }, "false", "dry_run（点検が止めなくても公開しない）", "確かめるだけの実行なので公開しない"],
        [{ AUDIT_BLOCK: "true", AUDIT_STATUS: "incomplete", EVENT_NAME: "workflow_dispatch", DRY_RUN: "true" }, "false", "dry_run が先（点検の理由ではなく dry_run の理由を書く）", "確かめるだけの実行なので公開しない"],
        [{ AUDIT_BLOCK: "false", NEWS_BLOCK: "true" }, "false", "点検は止めないが、最新情報の前のデータが無い（今までどおり止める）", "最新情報の前のデータが読めない"],
        [{ AUDIT_BLOCK: "true", AUDIT_STATUS: "incomplete", NEWS_BLOCK: "true" }, "false", "点検と最新情報の両方 → 点検の理由を先に書く（順番は v463 のまま）", "点検できていない・道具の失敗"],
      ];
      for (const [env, expected, label, text] of decisions) {
        const got = await decide(env);
        check(got.deploy === expected && (text === null || got.text.includes(text)), `公開するかを決める：${label} → deploy=${expected}`, `${got.deploy} ${got.text.slice(0, 160)}`);
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  console.log(`\n公開前のデータ点検の自己点検：${pass + fail}件中 成功 ${pass}・失敗 ${fail}`);
  process.exitCode = fail ? 1 : 0;
}

await main();
