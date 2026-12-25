// 公開前のデータ点検（pre-publish-audit.mjs）の自己点検（2026-12-24 v463 audit11 新設）。手元で流す。ワークフローでは流さない。
//   node scripts/checks/pre-publish-audit-selftest.mjs
// リポジトリの js/・data/・tools/・scripts/・sw.js を OS の一時フォルダに写し、写しのほうを壊して、点検が
// 「止める／止めない／道具が落ちても止めない／手動の印は workflow_dispatch のときだけ」になるかを確かめる。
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
    check(realOutputs?.block === "false" && realOutputs?.completed === "true" && realOutputs?.found === "false", "本物：今のデータで止める理由 0 件・道具が最後まで動いた", JSON.stringify(realOutputs));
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
        check(run.code === 0 && outputs?.block === "true" && outputs?.completed === "true" && blockItems.some(predicate), `止める見本：${label}`, `code=${run.code} outputs=${JSON.stringify(outputs)} block=${JSON.stringify(blockItems.slice(0, 2))}`);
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

    // ---- 5. 道具が落ちても止めない ----
    await withChange(copy, "tools/data-check/auditChecks.mjs", (text) => `${text}\n}}} // 壊した見本\n`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      const outputs = await readOutputs(out);
      const result = existsSync(path.join(out, "result.json")) ? await readResult(out) : null;
      check(run.code === 0 && outputs?.block === "false" && outputs?.completed === "false", "道具の壊れ：点検の1つが読めなくても止めない（completed=false）", `code=${run.code} ${JSON.stringify(outputs)}`);
      check((result?.toolErrors ?? []).some((entry) => entry.label.includes("auditChecks.mjs")) && (result?.groups ?? []).some((group) => group.source === "data-check") && (result?.groups ?? []).some((group) => group.source === "index"), "道具の壊れ：壊れた道具を名前で知らせ、ほかの点検（情報の点検・索引）は流す");
      check(existsSync(path.join(out, "tool-issue.md")) && (await readFile(path.join(out, "tool-issue.md"), "utf8")).includes("これだけでは公開を止めていません"), "道具の壊れ：道具の Issue の本文を作る");
    });
    await withChange(copy, "tools/seichi/build-search-summary.mjs", (text) => `throw new Error("壊した見本");\n${text}`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      const outputs = await readOutputs(out);
      check(run.code === 0 && outputs?.block === "false" && outputs?.completed === "false", "道具の壊れ：索引を作る道具が落ちても止めない", JSON.stringify(outputs));
    });
    await withChange(copy, "scripts/checks/prePublishAuditCore.mjs", (text) => `${text}\nexport const = ; // 壊した見本\n`, async () => {
      const out = await outDir();
      const run = await runAudit(copy, out, ["--event", "push"]);
      check(run.code !== 0 && !existsSync(path.join(out, "outputs.txt")), "道具の壊れ：点検のスクリプトそのものが落ちたら終了コードが 0 でなく、outputs.txt を書かない（ワークフローが block=false を書く）", `code=${run.code}`);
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
        check(run.code === 0 && output.block === "false" && output.completed === "true" && existsSync(path.join(dir, "pre-publish-audit", "result.json")), "手順：ふだんは block=false・結果は RUNNER_TEMP に置く", `${run.code} ${JSON.stringify(output)} ${run.stderr.slice(0, 200)}`);
        check((await readdir(copy)).sort().join(",") === copyTopBefore, "手順：リポジトリ（写し）の中にファイルを作らない");
      }
      await withChange(copy, "js/data/seichiSearchSummary.js", (text) => `${text}\n// 作り直し忘れの見本\n`, async () => {
        const { dir, env } = await stepEnv();
        const run = runBash(auditScript, copy, env);
        const output = await parseOutputFile(path.join(dir, "github-output.txt"));
        const summary = existsSync(path.join(dir, "step-summary.md")) ? await readFile(path.join(dir, "step-summary.md"), "utf8") : "";
        check(run.code === 0 && output.block === "true" && output.found === "true" && existsSync(path.join(dir, "pre-publish-audit", "issue.md")), "手順：止める理由があれば block=true・Issue の本文を作る", JSON.stringify(output));
        check(summary.includes("#### 公開を止める理由（1件）") && summary.includes("**直し方**"), "手順：Summary に止めた理由と直し方を書く");
      });
      await withChange(copy, "scripts/checks/prePublishAuditCore.mjs", (text) => `${text}\nexport const = ; // 壊した見本\n`, async () => {
        const { dir, env } = await stepEnv();
        const run = runBash(auditScript, copy, env);
        const output = await parseOutputFile(path.join(dir, "github-output.txt"));
        const summary = existsSync(path.join(dir, "step-summary.md")) ? await readFile(path.join(dir, "step-summary.md"), "utf8") : "";
        check(run.code === 0 && output.block === "false" && output.completed === "false" && summary.includes("点検の道具が途中で終わった"), "手順：スクリプトが落ちたら block=false・completed=false と Summary の一行（公開は止めない）", `${run.code} ${JSON.stringify(output)}`);
      });
      // 「公開するかを決める」：AUDIT_BLOCK が "true" のときだけ止める（空＝道具が落ちた・時間切れは止めない）
      const decide = async (env) => {
        const { dir, env: base } = await stepEnv();
        runBash(publishScript, copy, { ...base, DRY_RUN: "false", YOUTUBE_DEPLOY: "true", YOUTUBE_KEEP_OK: "", NEWS_FRESH: "", CALENDAR_FRESH: "", NEWS_HOLD: "false", NEWS_BLOCK: "false", CALENDAR_BLOCK: "false", AUDIT_BLOCK: "", ...env });
        return (await parseOutputFile(path.join(dir, "github-output.txt"))).deploy;
      };
      const decisions = [
        [{ AUDIT_BLOCK: "true" }, "false", "点検が止めた"],
        [{ AUDIT_BLOCK: "false" }, "true", "点検が止めない"],
        [{ AUDIT_BLOCK: "" }, "true", "点検の出力が空（道具が落ちた）"],
        [{ AUDIT_BLOCK: "true", YOUTUBE_DEPLOY: "", YOUTUBE_KEEP_OK: "true", NEWS_FRESH: "true" }, "false", "点検が止めた（ニュースだけ新しい日）"],
        [{ AUDIT_BLOCK: "false", YOUTUBE_DEPLOY: "", YOUTUBE_KEEP_OK: "true", NEWS_FRESH: "true" }, "true", "点検が止めない（ニュースだけ新しい日）"],
        [{ AUDIT_BLOCK: "false", EVENT_NAME: "workflow_dispatch", DRY_RUN: "true" }, "false", "dry_run（点検が止めなくても公開しない）"],
        [{ AUDIT_BLOCK: "false", NEWS_BLOCK: "true" }, "false", "点検は止めないが、最新情報の前のデータが無い（今までどおり止める）"],
      ];
      for (const [env, expected, label] of decisions) check((await decide(env)) === expected, `公開するかを決める：${label} → deploy=${expected}`);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  console.log(`\n公開前のデータ点検の自己点検：${pass + fail}件中 成功 ${pass}・失敗 ${fail}`);
  process.exitCode = fail ? 1 : 0;
}

await main();
