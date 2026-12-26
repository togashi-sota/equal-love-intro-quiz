// 公開前のデータ点検（2026-12-24 v463 audit11 新設・本人の依頼【2】「公開前のデータ自動点検」）。
// ワークフロー .github/workflows/deploy-pages.yml の手順「公開前のデータを点検する」（id: audit）が、データを取る前に動かす。
//
// 使い方（リポジトリの一番上で）：
//   node scripts/checks/pre-publish-audit.mjs                 … 手元で流す（結果を画面に出す。止める理由があっても終了コードは 0）
//   node scripts/checks/pre-publish-audit.mjs --out-dir <dir> --summary <file> --event <名前> --override <true|false> --run-url <URL>
//     --out-dir  … result.json（全部の結果）・outputs.txt（block=・found=・completed=・overridden=・status=）・issue.md・tool-issue.md を書く。
//                  リポジトリの外（ワークフローでは $RUNNER_TEMP）を渡す。公開物に入れない
//     --summary  … GitHub の Summary（$GITHUB_STEP_SUMMARY）に日本語のまとめを足す
//     --event・--override … 手動の実行（workflow_dispatch）で audit_override に印があるときだけ、止める理由（重大な食い違い・点検できていない）があっても block=false にする
//     --today=YYYY-MM-DD … 「今日」を決めて流す（試験用。ふだんは日本の今日）
//     --json     … 結果の JSON を画面に出す
// 終了コード：0＝点検を最後まで決めた（止めるかは outputs.txt の block・分け方は status）／2＝スクリプトそのものが途中で終わった（outputs.txt は書かない）。
//   【v465 audit12】点検の一部の道具が落ちた日は、終了コード 0・status=incomplete・block=true（点検できていない → 公開を止める）。
//   スクリプトそのものが落ちた・時間切れ・outputs.txt が欠けた日は、ワークフローの手順が status=incomplete・block=true を書く（どちらも印のときだけ止めない）。
//
// 【決まり】
//   ・リポジトリのファイルは1つも書き換えない・作らない・消さない。作り直す索引は一時フォルダ（--out-dir か OS の一時フォルダ）で作って比べ、最後に消す。
//   ・外のサイトへは行かない（見るのは git の中のデータだけ）。
//   ・止める・止めないの決まりは scripts/checks/prePublishAuditCore.mjs（重さの表）。点検の中身は tools/data-check と tools/song-add。
import { readdir, readFile, writeFile, appendFile, mkdir, mkdtemp, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as core from "./prePublishAuditCore.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const argValue = (name) => {
  const at = args.indexOf(name);
  if (at >= 0 && at + 1 < args.length) return args[at + 1];
  return args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;
};
const japanToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const firstLine = (problem) => String(problem?.message ?? problem).split("\n")[0].slice(0, 400);
const importRepo = (file) => import(pathToFileURL(path.join(REPO, file)).href);

// git の中の JSON（アプリ・ワークフローが読む）。gate：読めないときの重さ
const JSON_FILES = Object.freeze([
  { file: "data/calendar/official-schedule-seed.json", gate: "error", note: "カレンダーの過去の分の土台（公開中のカレンダーが読めないとき、アプリがこれを読む・毎日の更新の土台）" },
  { file: "data/review/decisions.json", gate: "warn", note: "人の判断のファイル（壊れた日は、毎日の候補探しが索引を作らず公開中の索引のまま。v461 auto10 の守り）" },
]);

// 点検の道具（tools/data-check・tools/song-add）。3つ目は、その道具が読めないと動かない点検の元（source）
const TOOL_FILES = Object.freeze([
  ["checks", "tools/data-check/checks.mjs", "data-check"],
  ["propagation", "tools/data-check/propagationChecks.mjs", "propagation"],
  ["propagationMap", "tools/data-check/propagationMap.mjs", "map"],
  ["audit", "tools/data-check/auditChecks.mjs", "audit"],
  ["songAdd", "tools/song-add/songAddCheck.mjs", "song-add"],
]);

// データから作る索引（作り直しを一時フォルダで行い、git の中のものと比べる）
const INDEX_BUILDERS = Object.freeze([
  { script: "tools/seichi/build-search-summary.mjs", outputs: ["js/data/seichiSearchSummary.js", "js/data/seichiSummary.js"], what: "全体検索の聖地の索引・ホームの聖地の数" },
  { script: "tools/qa/build-seichi-traits.mjs", outputs: ["js/data/qaSeichiTraits.js", "js/data/qaSeichiFacts.js"], what: "質問AI の聖地の表（確かさ・訪問・根拠）" },
  { script: "tools/seichi/build-recent-additions.mjs", outputs: ["js/data/seichiRecentAdditions.js"], what: "質問AI の「最近追加された聖地」の控え" },
]);

function runNode(script, cwd) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [script], { cwd, timeout: 60_000, maxBuffer: 4 * 1024 * 1024 }, (problem, stdout, stderr) => {
      if (problem) reject(new Error(`${script} が失敗：${firstLine(stderr || problem)}`));
      else resolve(stdout);
    });
  });
}

// 道具が読めなかった文から、原因のデータのファイル（js/data/〇〇.js）を探す。
// 「The requested module './data/members.js' does not provide an export named 'MEMBERS'」のように、
// アプリのコードどうしの import（./data/〇〇.js）で書かれることもあるので、ファイル名が js/data にあるかで決める
function dataFileOfImportProblem(message, modules) {
  const direct = /js[\\/]data[\\/]([\w.-]+\.js)/.exec(message);
  if (direct) return `js/data/${direct[1]}`;
  const spec = /module '([^']+)' does not provide an export named/.exec(message);
  const name = spec ? path.posix.basename(spec[1].replace(/\\/g, "/")) : null;
  return name && /(?:^|\/)data\//.test(spec[1].replace(/\\/g, "/")) && Object.prototype.hasOwnProperty.call(modules, name) ? `js/data/${name}` : null;
}

// 1. js/data のファイルを1つずつ読む（読めないファイル＝アプリが壊れる → 止める理由）
async function loadDataModules() {
  const dir = path.join(REPO, "js/data");
  const names = (await readdir(dir)).filter((name) => name.endsWith(".js")).sort();
  const modules = {};
  const findings = [];
  for (const name of names) {
    try {
      modules[name] = await import(pathToFileURL(path.join(dir, name)).href);
    } catch (problem) {
      findings.push({ level: "error", area: "load", id: name, file: `js/data/${name}`, message: `データのファイルが読み込めない：${firstLine(problem)}` });
    }
  }
  return { modules, findings, count: names.length };
}

// 2. git の中の JSON
async function loadJsonFiles(decisionsCore) {
  const findings = [];
  const json = {};
  for (const entry of JSON_FILES) {
    const full = path.join(REPO, entry.file);
    if (!existsSync(full)) {
      findings.push({ level: entry.gate, area: "load", id: entry.file, file: entry.file, message: `ファイルが無い（${entry.note}）` });
      continue;
    }
    const text = await readFile(full, "utf8");
    if (entry.file.endsWith("decisions.json")) {
      const assessed = decisionsCore.assessDecisionsText(text);
      if (assessed.state === "broken") findings.push({ level: entry.gate, area: "load", id: entry.file, file: entry.file, message: `${assessed.error}（${entry.note}）` });
      json[entry.file] = assessed.json;
      continue;
    }
    try {
      json[entry.file] = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch (problem) {
      findings.push({ level: entry.gate, area: "load", id: entry.file, file: entry.file, message: `JSON として読めない（${firstLine(problem).slice(0, 120)}）（${entry.note}）` });
    }
  }
  return { json, findings };
}

// 【v466 wf13】架空のデータの点検に渡すファイルの一覧（js/data・data/ の下の全部）と、git に入っているもの。
//   git が使えない（git の外の写しで流した）ときは tracked=null（今あるもの全部を git にあるとみなす＝止める側）。
//   YouTube API のデータのファイル（data/official-video-stats.json など）は、中身も読んで渡す（架空の印を見るため。表示しない・書かない）
async function listDataFiles(apiDataFiles) {
  const present = [];
  const walk = async (relative) => {
    const full = path.join(REPO, relative);
    if (!existsSync(full)) return;
    for (const entry of await readdir(full, { withFileTypes: true })) {
      const child = `${relative}/${entry.name}`;
      if (entry.isDirectory()) await walk(child);
      else present.push(child);
    }
  };
  await walk("js/data");
  await walk("data");
  const tracked = await new Promise((resolve) => {
    execFile("git", ["-c", "gc.auto=0", "ls-files", "-z", "--", "js/data", "data"], { cwd: REPO, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 }, (problem, stdout) => {
      if (problem) resolve(null);
      else resolve(new Set(String(stdout).split("\0").filter(Boolean)));
    });
  });
  const contents = {};
  for (const file of apiDataFiles) {
    if (!present.includes(file)) continue;
    try {
      contents[file] = JSON.parse(await readFile(path.join(REPO, file), "utf8"));
    } catch {
      contents[file] = undefined;
    }
  }
  return { present: present.sort(), tracked, contents };
}

// 作り直し忘れの索引：一時フォルダに js/ と作る道具を写して動かし、できたファイルを git の中のものと比べる
async function checkIndexes(workRoot) {
  const findings = [];
  await mkdir(workRoot, { recursive: true });
  const temp = await mkdtemp(path.join(workRoot, "index-rebuild-"));
  try {
    await cp(path.join(REPO, "js"), path.join(temp, "js"), { recursive: true });
    for (const builder of INDEX_BUILDERS) {
      await mkdir(path.dirname(path.join(temp, builder.script)), { recursive: true });
      await cp(path.join(REPO, builder.script), path.join(temp, builder.script));
    }
    for (const builder of INDEX_BUILDERS) {
      await runNode(builder.script, temp);
      for (const output of builder.outputs) {
        const [inGit, rebuilt] = await Promise.all([readFile(path.join(REPO, output), "utf8"), readFile(path.join(temp, output), "utf8")]);
        if (inGit.replace(/\r\n/g, "\n") !== rebuilt.replace(/\r\n/g, "\n")) {
          findings.push({ level: "error", area: "index", id: output, file: output, message: `${builder.what}が、今のデータから作り直したものと違う（作り直し忘れ。\`node ${builder.script}\` を動かしてコミットする）` });
        }
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  return findings;
}

async function main() {
  const started = Date.now();
  const today = argValue("--today") ?? japanToday();
  const outDir = argValue("--out-dir");
  const summaryFile = argValue("--summary");
  const event = argValue("--event") ?? "";
  const override = argValue("--override") ?? "";
  const runUrl = argValue("--run-url") ?? "";
  const workRoot = outDir ? path.resolve(outDir) : os.tmpdir();
  if (outDir && path.resolve(outDir).startsWith(`${REPO}${path.sep}`)) throw new Error("--out-dir はリポジトリの外を渡す（リポジトリにファイルを作らない決まり）");

  const groups = [];
  const toolErrors = [];
  const runGroup = async (source, label, run) => {
    const groupStarted = Date.now();
    try {
      groups.push({ source, label, findings: await run(), ms: Date.now() - groupStarted });
    } catch (problem) {
      toolErrors.push({ source, label, message: firstLine(problem), ms: Date.now() - groupStarted });
    }
  };

  // 読み込み（ここで落ちたデータのファイルは、ほかの点検でも読めないので、ほかの点検は飛ばす）
  const decisionsCore = await importRepo("scripts/candidates/decisionsFile.mjs");
  const data = await loadDataModules();
  const jsonFiles = await loadJsonFiles(decisionsCore);
  groups.push({ source: "load", label: "データのファイルの読み込み", findings: [...data.findings, ...jsonFiles.findings] });
  const seed = jsonFiles.json["data/calendar/official-schedule-seed.json"] ?? null;
  const decisions = jsonFiles.json["data/review/decisions.json"] ?? null;

  if (data.findings.length === 0) {
    // 点検の道具を1つずつ読む（1つが壊れても、ほかの点検は流す）。
    // 読めないときに、文が js/data を指していれば「アプリが読む名前（export）がデータのファイルに無い」＝アプリが壊れる側（重大な食い違い）。
    // それ以外は道具の壊れ（点検できていない＝公開を止める。Summary と Issue で知らせる）
    const tools = {};
    const exportProblems = new Set();
    for (const [name, file, source] of TOOL_FILES) {
      try {
        tools[name] = await importRepo(file);
      } catch (problem) {
        const message = firstLine(problem);
        const dataFile = dataFileOfImportProblem(message, data.modules);
        if (dataFile) {
          if (!exportProblems.has(dataFile)) {
            exportProblems.add(dataFile);
            groups[0].findings.push({ level: "error", area: "load", id: dataFile, file: dataFile, message: `アプリが読む名前（export）がデータのファイルに無い・読めない：${message}` });
          }
        } else {
          toolErrors.push({ source, label: `点検の道具の読み込み（${file}）`, message });
        }
      }
    }
    if (exportProblems.size === 0) {
      if (tools.checks) await runGroup("data-check", "情報の点検", () => tools.checks.runDataChecks({ today, calendar: seed }).findings);
      if (tools.propagation) await runGroup("propagation", "反映漏れ", () => tools.propagation.runPropagationChecks({ today, calendar: seed, decisions }).findings);
      if (tools.propagationMap) {
        await runGroup("map", "反映先の対応表", async () => {
          const report = await tools.propagationMap.buildPropagationReport((file) => readFile(path.join(REPO, file), "utf8"));
          return [
            ...report.missingEntries.map((entry) => ({ level: "warn", area: "map", id: entry, message: `機能の入り口のファイルが無い：${entry}` })),
            ...report.unknownFeatureIds.map((entry) => ({ level: "warn", area: "map", id: entry, message: `対応表に知らない機能：${entry}` })),
            ...report.kinds.flatMap((row) => row.notReached.map((id) => ({ level: "warn", area: "map", id: `${row.label}→${id}`, message: `${row.label} → ${id} は、入れる先のファイルを読んでいない（反映されないかもしれない）` }))),
          ];
        });
      }
      // 【v466 wf13】架空のデータの点検（auditChecks.mjs の 9）に、js/data・data/ のファイルの一覧も渡す（道具が古い版なら files は使われないだけ）
      if (tools.audit) {
        await runGroup("audit", "公式動画・何の日・雑誌と出演・ID・日付・リンク・架空のデータ", async () => {
          const fake = await importRepo("tools/data-check/fakeDataChecks.mjs").catch(() => null);
          const files = fake ? await listDataFiles(fake.API_DATA_FILES) : null;
          return tools.audit.runAuditDataChecks({ today, modules: data.modules, ...(files ? { files } : {}) }).findings;
        });
      }
      if (tools.songAdd) {
        await runGroup("song-add", "新曲の反映", async () => {
          const ctx = await tools.songAdd.loadAppSongContext();
          return ctx.songs.flatMap((song) => {
            const report = tools.songAdd.checkSongAddition(song.id, ctx, { today });
            if (!report.missing?.length) return [];
            return [{ level: "warn", area: "song-add", id: song.id, file: "js/data/songs.js ほか", message: `新曲の反映の漏れ ${report.missing.length}件：${report.missing.map((entry) => entry.area).filter((area, index, list) => list.indexOf(area) === index).join("・")}（node tools/song-add/check-new-song.mjs ${song.id}）` }];
          });
        });
      }
      await runGroup("index", "作り直し忘れの索引", () => checkIndexes(workRoot));
    }
  }

  // 【v465 audit12】毎回動くはずの点検が、結果も失敗の記録も無く飛ばされていたら、道具の失敗として数える（「最後まで動いた」と書かない）
  core.findMissingChecks({ groups, toolErrors }).forEach((source) => toolErrors.push({ source, label: `点検「${source}」`, message: "結果が無い（飛ばされた理由が記録されていない。点検の道具の作りのまちがい）" }));

  const items = core.classifyFindings(groups);
  const decision = core.decideAudit({ items, toolErrors, event, override });
  const seconds = (Date.now() - started) / 1000;
  const result = { schema: 1, today, event, seconds, loadedFiles: data.count, decision, groups: groups.map(({ source, label, findings, ms }) => ({ source, label, count: findings.length, ms: ms ?? null })), toolErrors, items };
  const summary = core.renderSummary({ items, decision, groups, toolErrors, seconds, today, loadedFiles: data.count });

  if (outDir) {
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "result.json"), `${JSON.stringify(result, null, 1)}\n`, "utf8");
    if (decision.found) await writeFile(path.join(outDir, "issue.md"), core.renderIssueBody({ items, decision }, { runUrl }), "utf8");
    if (!decision.completed) await writeFile(path.join(outDir, "tool-issue.md"), core.renderToolIssueBody(toolErrors, { runUrl, overridden: decision.overridden }), "utf8");
  }
  if (summaryFile) await appendFile(summaryFile, summary, "utf8");
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 1));
  else {
    const statusLabel = { ok: "問題なし", warn: "軽い警告だけ", block: "重大なデータの食い違い", incomplete: "点検できていない（道具の失敗）" }[decision.status];
    console.log(`公開前のデータ点検（今日＝${today}・${seconds.toFixed(1)} 秒）：止める ${decision.counts.block}件・知らせるだけ ${decision.counts.warn}件・参考 ${decision.counts.info}件・点検できていない部分 ${toolErrors.length}件 → ${statusLabel}`);
    console.log(decision.block ? "→ 公開を止める" : decision.overridden ? "→ 止める理由はあるが、手動の実行の印で止めない" : "→ 公開を止める食い違いは無い");
    items.filter((item) => item.gate !== core.GATE.INFO).forEach((item) => console.log(`  [${item.gate}] [${item.area}] ${item.file} ${item.id}：${item.message}`));
    toolErrors.forEach((entry) => console.log(`  [点検できていない] ${entry.label}：${entry.message}`));
  }
  // outputs.txt は最後に1回だけ書く（途中で落ちたときに半分だけの値が残らないように）
  if (outDir) await writeFile(path.join(outDir, "outputs.txt"), core.renderOutputs(decision), "utf8");
}

try {
  await main();
} catch (problem) {
  console.error(`公開前のデータ点検の道具が途中で終わった：${problem?.stack ?? problem}`);
  process.exitCode = 2;
}
