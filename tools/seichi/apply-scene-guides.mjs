// 検証役が作った「場面の名前・撮り方」の表を、出演記録（js/data/seichiAppearances.js）に入れる（2026-12-03 v3）。
//   node tools/seichi/apply-scene-guides.mjs [表のファイル]   （省略時：C:\EqualLove-seichi-research\v3\scene_guides.json）
//   node tools/seichi/apply-scene-guides.mjs [表] --dry-run    （書きかえずに、入る件数・はじいた件数だけ見る）
//
// 表の形：{ "<appearanceId>": { "sceneTitle": "…", "recreate": { timeOfDay, standHint, frameHint, difficulty } | null, "notes": "…" }, ... }
// 決まり：
// ・入れるのは sceneTitle と recreate だけ（notes は入れない＝検証のメモ）。appearanceId がデータに無い行は使わない
// ・形の検査は js/seichiSchema.js（sceneTitle：40文字まで／recreate：validateRecreate）。形の違う行は入れない（理由を出す）
// ・ほかの項目（事実）は変えない。項目の順番もそのまま（sceneTitle・recreate は各出演記録の最後に足す・書きかえる）
// ・入れたあと：node tools/seichi/build-search-summary.mjs → node tools/seichi/validate.mjs → tests.html
// ・注意：tools/seichi/import-research.mjs で調査のデータから作り直すと、ここで入れた項目は消える（作り直したら、このスクリプトをもう一度）
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const tablePath = args.find((arg) => !arg.startsWith("--")) ?? "C:\\EqualLove-seichi-research\\v3\\scene_guides.json";
const dataPath = path.join(REPO, "js/data/seichiAppearances.js");

const { validateRecreate, SEICHI_SCENE_TITLE_MAX } = await import(pathToFileURL(path.join(REPO, "js/seichiSchema.js")).href);

// 表の1行を確かめて、入れてよい形にする。戻り値：{ value: { sceneTitle?, recreate? } } ／ { error }
export function cleanGuideRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return { error: "形が { sceneTitle, recreate, notes } ではありません" };
  const value = {};
  if (row.sceneTitle !== undefined && row.sceneTitle !== null) {
    if (typeof row.sceneTitle !== "string" || !row.sceneTitle.trim() || row.sceneTitle.length > SEICHI_SCENE_TITLE_MAX) return { error: `sceneTitle は${SEICHI_SCENE_TITLE_MAX}文字までの文にしてください` };
    value.sceneTitle = row.sceneTitle.trim();
  }
  if (row.recreate !== undefined && row.recreate !== null) {
    const problems = validateRecreate(row.recreate);
    if (problems.length) return { error: `recreate：${problems.join("／")}` };
    // 空の項目（null）だけの recreate は入れない
    const recreate = {};
    ["timeOfDay", "standHint", "frameHint", "difficulty"].forEach((key) => {
      recreate[key] = row.recreate[key] ?? null;
    });
    if (Object.values(recreate).some((item) => item !== null)) value.recreate = recreate;
  }
  return { value };
}

const text = await readFile(dataPath, "utf8");
const marker = "export const SEICHI_APPEARANCES = ";
const start = text.indexOf(marker);
if (start < 0) throw new Error("js/data/seichiAppearances.js の形が想定と違います");
const header = text.slice(0, start);
const { SEICHI_APPEARANCES } = await import(pathToFileURL(dataPath).href);
const table = JSON.parse(await readFile(tablePath, "utf8"));
const byId = new Map(SEICHI_APPEARANCES.map((item) => [item.appearanceId, item]));

let applied = 0;
const skipped = [];
const next = SEICHI_APPEARANCES.map((item) => ({ ...item }));
const nextById = new Map(next.map((item) => [item.appearanceId, item]));
Object.entries(table).forEach(([appearanceId, row]) => {
  if (!byId.has(appearanceId)) {
    skipped.push(`${appearanceId}：データに無い appearanceId`);
    return;
  }
  const cleaned = cleanGuideRow(row);
  if (cleaned.error) {
    skipped.push(`${appearanceId}：${cleaned.error}`);
    return;
  }
  if (Object.keys(cleaned.value).length === 0) {
    skipped.push(`${appearanceId}：入れる項目（sceneTitle・recreate）が無い`);
    return;
  }
  Object.assign(nextById.get(appearanceId), cleaned.value);
  applied += 1;
});

console.log(`表：${Object.keys(table).length}行／入れた：${applied}件／はじいた：${skipped.length}件`);
skipped.forEach((line) => console.log(`  はじいた：${line}`));
if (dryRun) {
  console.log("（--dry-run：書きかえていません）");
} else {
  await writeFile(dataPath, `${header}${marker}${JSON.stringify(next, null, 2)};\n`, "utf8");
  console.log("→ js/data/seichiAppearances.js を書きかえました。次：node tools/seichi/build-search-summary.mjs・node tools/seichi/validate.mjs・tests.html");
}
