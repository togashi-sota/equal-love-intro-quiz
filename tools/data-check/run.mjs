// ＝LOVE の情報の点検をコマンドで流す（2026-12-15 v452 data 新設。npm の部品は使わない）。
//
// 使い方（リポジトリの一番上で）：
//   node tools/data-check/run.mjs                 … 全部の点検。error があれば終了コード 1
//   node tools/data-check/run.mjs --warn          … 人の目で確かめる所（warn）も全部出す
//   node tools/data-check/run.mjs --today=2026-12-15  … 「今日」を決めて流す（開催済み・予定の確かめ）
//   node tools/data-check/run.mjs --json          … 結果を JSON で出す
//   node tools/data-check/run.mjs --qa            … 質問AIの答えも、データ・画面と同じかを確かめる（tools/data-check/qa-check.mjs）
//
// 点検の中身は tools/data-check/checks.mjs。新曲・新しいライブなどを足したときの手順は tools/data-check/README.md。
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const todayArg = args.find((arg) => arg.startsWith("--today="))?.slice(8) ?? undefined;
const showWarn = args.includes("--warn");
const asJson = args.includes("--json");

const { runDataChecks } = await import(pathToFileURL(path.join(REPO, "tools/data-check/checks.mjs")).href);
const calendar = JSON.parse(await readFile(path.join(REPO, "data/calendar/official-schedule-seed.json"), "utf8"));
const result = runDataChecks({ today: todayArg, calendar });

let qaResult = null;
if (args.includes("--qa")) {
  const { runQaChecks } = await import(pathToFileURL(path.join(REPO, "tools/data-check/qa-check.mjs")).href);
  qaResult = await runQaChecks({ repo: REPO, today: result.today });
}

if (asJson) {
  console.log(JSON.stringify({ ...result, qa: qaResult }, null, 1));
} else {
  const print = (finding) => console.log(`  [${finding.area}] ${finding.id}：${finding.message}`);
  console.log(`＝LOVE 情報の点検（今日＝${result.today}）`);
  console.log(`error ${result.errors.length} 件・warn ${result.warnings.length} 件`);
  if (result.errors.length > 0) { console.log("■ 直すもの（error）"); result.errors.forEach(print); }
  if (showWarn && result.warnings.length > 0) { console.log("■ 人の目で確かめる所（warn）"); result.warnings.forEach(print); }
  else if (result.warnings.length > 0) console.log("（warn の中身は --warn で出す）");
  if (qaResult) {
    console.log(`質問AIの点検：${qaResult.checked} 問・食い違い ${qaResult.errors.length} 件`);
    qaResult.errors.forEach((finding) => console.log(`  [qa] ${finding.id}：${finding.message}`));
  }
}
process.exitCode = result.errors.length > 0 || (qaResult?.errors.length ?? 0) > 0 ? 1 : 0;
