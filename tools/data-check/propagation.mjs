// 公式情報の「反映先の対応表」と「反映漏れの点検」をコマンドで流す（2026-12-23 v461 auto10 新設。npm の部品は使わない）。
//
// 使い方（リポジトリの一番上で）：
//   node tools/data-check/propagation.mjs                     … 反映漏れの点検（error があれば終了コード 1）
//   node tools/data-check/propagation.mjs --map               … 対応表（公式情報 → 入れる先 → 反映される機能）を Markdown で出す
//   node tools/data-check/propagation.mjs --calendar=<file>   … カレンダーのデータを指定（省略時は data/calendar/official-schedule-seed.json）
//   node tools/data-check/propagation.mjs --today=2026-12-23  … 「今日」を決めて流す
//   node tools/data-check/propagation.mjs --json              … 結果を JSON で
// 点検の中身は tools/data-check/propagationChecks.mjs、対応表は tools/data-check/propagationMap.mjs。データは読むだけ。
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const valueOf = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? undefined;
const load = (file) => import(pathToFileURL(path.join(REPO, file)).href);
const readJson = async (file) => (file && existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : null);

const { runPropagationChecks } = await load("tools/data-check/propagationChecks.mjs");
const { buildPropagationReport, describePropagationMarkdown } = await load("tools/data-check/propagationMap.mjs");

const calendar = await readJson(valueOf("calendar") ?? path.join(REPO, "data/calendar/official-schedule-seed.json"));
const decisions = await readJson(path.join(REPO, "data/review/decisions.json"));
const result = runPropagationChecks({ today: valueOf("today"), calendar, decisions });
const report = await buildPropagationReport((file) => readFile(path.join(REPO, file), "utf8"));
const mapErrors = [
  ...report.missingEntries.map((entry) => `入り口のファイルが無い：${entry}`),
  ...report.unknownFeatureIds.map((entry) => `対応表に知らない機能：${entry}`),
  ...report.kinds.flatMap((row) => row.notReached.map((id) => `${row.label} → ${id} は、入れる先のファイルを読んでいない（反映されない）`)),
];

if (args.includes("--json")) {
  console.log(JSON.stringify({ ...result, map: report.kinds, mapErrors }, null, 1));
} else if (args.includes("--map")) {
  console.log(describePropagationMarkdown(report));
} else {
  const print = (finding) => console.log(`  [${finding.area}] ${finding.id}：${finding.message}`);
  console.log(`＝LOVE 反映漏れの点検（今日＝${result.today}）`);
  console.log(`error ${result.errors.length + mapErrors.length} 件・warn ${result.warnings.length} 件・info ${result.infos.length} 件`);
  mapErrors.forEach((message) => console.log(`  [map] ${message}`));
  if (result.errors.length) { console.log("■ 直すもの（error）"); result.errors.forEach(print); }
  if (result.warnings.length) { console.log("■ 人が確かめる候補（warn）"); result.warnings.forEach(print); }
  if (result.infos.length) { console.log("■ 参考（info）"); result.infos.forEach(print); }
}
process.exitCode = result.errors.length + mapErrors.length > 0 ? 1 : 0;
