// 海外の聖地（検証済みの下書き）を、アプリのデータ（js/data/seichiSpots.js・seichiAppearances.js）に足すツール（開発者向け・2026-12-05 v437 新設）。
// アプリの画面からは使わない。海外専用のデータのファイルは作らない（国内と同じファイルに入れる。CONTRACTS D）。
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/merge-overseas.mjs --draft <検証済みの JSON> [--note "見出しに書く一言"] [--check]
//     --check … 書き直さずに、入れるもの・エラーだけを出す（先にこれで確かめる）
//   書き直したあと：node tools/seichi/build-search-summary.mjs → node tools/seichi/validate.mjs → 全体テスト
//
// 下書きの形（独立の検証役が確かめたものだけを入れる。調査の記録・候補は入れない）：
//   {
//     "spots": [ { spotId, name, localName, country, countryName, prefecture: null, city, address, placeLevel, lat, lng, precision, category, groups,
//                  status, evidence, visit, cautions, closed, sources, lastChecked, confirmScope, secondaryScopes? } ],
//     "appearances": [ { appearanceId, spotId, kind, title, date, songIds, memberIds, liveId, url, timeSeconds, scene, shotHint, status, evidence, sources, post?, sceneTitle?, recreate? } ],
//     "ledgerUpdates": [ { songId, field: "locationResearch", from, to, note } ]   … 省略可（MV の台帳の「海外（…）で撮影（国内の聖地の対象外）」を直すとき）
//   }
// 決まり：
//   ・足すのは海外の場所（country が JP 以外）だけ。既存の spotId・appearanceId とぶつかれば止める（既存は1つも変えない）
//   ・知らない項目があれば止める（調査の記録を公開のデータに混ぜない）
//   ・島・都市・国までしか分からない場所（placeLevel が country・region・city・island）は lat・lng が null（中心に点を作らない）
//   ・未確認（unverified）は入れない
//   ・最後にアプリの検証（js/seichiSchema.js の validateSeichiData）を通す。エラーが1つでもあれば書き出さない（終了コード 1）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const DATA = path.join(REPO, "js/data");
const importRepo = (relative) => import(pathToFileURL(path.join(REPO, relative)).href);
const argValue = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
};
const fail = (message) => {
  console.error(`止めました：${message}`);
  process.exit(1);
};

const draftFile = argValue("--draft") ?? fail("--draft <検証済みの JSON> を指定してください");
const note = argValue("--note") ?? "";
const checkOnly = process.argv.includes("--check");
const draft = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), draftFile), "utf8"));

const { SEICHI_SPOTS } = await importRepo("js/data/seichiSpots.js");
const { SEICHI_APPEARANCES } = await importRepo("js/data/seichiAppearances.js");
const { SEICHI_MV_LEDGER } = await importRepo("js/data/seichiMvLedger.js");
const schema = await importRepo("js/seichiSchema.js");
const { isOverseasSpot } = await importRepo("js/seichiOverseas.js");
const { SONGS } = await importRepo("js/data/songs.js");
const { MEMBERS } = await importRepo("js/data/members.js");
const { LIVE_EVENTS } = await importRepo("js/data/liveHistory.js");

// 項目の並び（既存のデータの並び ＋ 海外の項目）
const SPOT_KEYS = ["spotId", "name", "localName", "country", "countryName", "prefecture", "city", "address", "placeLevel", "lat", "lng", "precision", "category", "groups", "status", "evidence", "visit", "cautions", "closed", "sources", "lastChecked", "confirmScope", "secondaryScopes"];
const APP_KEYS = ["appearanceId", "spotId", "kind", "title", "date", "songIds", "memberIds", "liveId", "url", "timeSeconds", "scene", "shotHint", "status", "evidence", "sources", "post", "sceneTitle", "recreate"];
const pick = (object, keys) => Object.fromEntries(keys.filter((key) => object[key] !== undefined).map((key) => [key, object[key]]));
const clone = (value) => JSON.parse(JSON.stringify(value));

const spots = clone(SEICHI_SPOTS);
const appearances = clone(SEICHI_APPEARANCES);
const ledger = clone(SEICHI_MV_LEDGER);
const added = { spots: [], appearances: [], ledger: [] };

for (const spot of draft.spots ?? []) {
  const unknown = Object.keys(spot).filter((key) => !SPOT_KEYS.includes(key));
  if (unknown.length) fail(`スポット ${spot.spotId} に知らない項目：${unknown.join("・")}`);
  if (!isOverseasSpot(spot)) fail(`スポット ${spot.spotId} は海外の場所ではありません（country が無い・JP）。国内の場所は import-research.mjs で入れてください`);
  if (spot.status === "unverified") fail(`スポット ${spot.spotId} は未確認（unverified）です。入れません`);
  if (spots.some((item) => item.spotId === spot.spotId)) fail(`spotId が既存とぶつかります：${spot.spotId}`);
  spots.push(pick(clone(spot), SPOT_KEYS));
  added.spots.push(spot.spotId);
}
for (const item of draft.appearances ?? []) {
  const unknown = Object.keys(item).filter((key) => !APP_KEYS.includes(key));
  if (unknown.length) fail(`登場 ${item.appearanceId} に知らない項目：${unknown.join("・")}`);
  if (item.status === "unverified") fail(`登場 ${item.appearanceId} は未確認（unverified）です。入れません`);
  if (!spots.some((spot) => spot.spotId === item.spotId)) fail(`登場 ${item.appearanceId} の場所 ${item.spotId} がありません`);
  if (appearances.some((existing) => existing.appearanceId === item.appearanceId)) fail(`appearanceId が既存とぶつかります：${item.appearanceId}`);
  appearances.push(pick(clone(item), APP_KEYS));
  added.appearances.push(item.appearanceId);
}
for (const update of draft.ledgerUpdates ?? []) {
  const entry = ledger.find((row) => row.songId === update.songId) ?? fail(`台帳に無い曲：${update.songId}`);
  if (update.field !== "locationResearch") fail(`台帳は locationResearch と note だけ直せます（${update.field}）`);
  if (entry[update.field] !== update.from) fail(`台帳の今の値が from と違います：${update.songId}（${entry[update.field]}）`);
  if (update.to === "found" && !appearances.some((item) => item.songIds.includes(update.songId) && added.spots.includes(item.spotId))) fail(`台帳を found にするのに、足す海外の場所に ${update.songId} の登場がありません`);
  entry[update.field] = update.to;
  if (typeof update.note === "string" && update.note.trim()) entry.note = update.note;
  added.ledger.push(`${update.songId}：${update.from} → ${update.to}`);
}

const result = schema.validateSeichiData(spots, appearances, {
  songIds: SONGS.map((song) => song.id),
  memberIds: MEMBERS.map((member) => member.id),
  liveIds: LIVE_EVENTS.map((live) => live.id),
});
console.log(`足す：海外の場所 ${added.spots.length} 件・登場 ${added.appearances.length} 件・台帳の直し ${added.ledger.length} 件`);
console.log(`入れたあと：国内 ${result.stats?.spotsByScope?.domestic ?? "?"}・海外 ${result.stats?.spotsByScope?.overseas ?? "?"}（国ごと ${JSON.stringify(result.stats?.spotsByCountry ?? {})}）`);
result.warnings.filter((text) => added.spots.some((id) => text.includes(id)) || added.appearances.some((id) => text.includes(id))).forEach((text) => console.log(`  △ ${text}`));
if (result.errors.length) {
  result.errors.forEach((text) => console.log(`  × ${text}`));
  fail(`検証のエラー ${result.errors.length} 件。書き出していません`);
}
if (checkOnly) {
  console.log("--check のため、書き直していません。");
  process.exit(0);
}

// 書き出し（見出しのコメントの件数を直し、海外の追加の行を足す。データは JSON.stringify(…, null, 2)・改行 LF）
const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10); // 日本時間の日付
const NOTE_LINE = `// 【海外の追加（${today}）】海外の聖地の下書きを独立の検証役が確かめたものだけを足した（tools/seichi/merge-overseas.mjs${note ? `・${note}` : ""}）。既存の spotId は変えていない。\n`;
const count = (list, key) => list.reduce((map, item) => ((map[key(item)] = (map[key(item)] ?? 0) + 1), map), {});
function write(file, exportName, data, fixHeader) {
  const text = fs.readFileSync(path.join(DATA, file), "utf8");
  if (text.includes("\r")) fail(`${file} に CR があります（LF のはず）`);
  const start = text.indexOf(`export const ${exportName} = [`);
  if (start < 0) fail(`${file} の形が想定と違います`);
  const header = fixHeader(text.slice(0, start));
  fs.writeFileSync(path.join(DATA, file), `${header}export const ${exportName} = ${JSON.stringify(data, null, 2)};\n`, "utf8");
}
// 見出しの最初の【v…の追加】の前に、海外の追加の行を入れる
const insertNote = (header) => header.replace(/(\/\/ 【v\d+ の追加)/, `${NOTE_LINE.trimEnd()}\n$1`);
const status = count(spots, (spot) => spot.status);
const unknownPrecision = spots.filter((spot) => spot.precision === "unknown").length;
write("seichiSpots.js", "SEICHI_SPOTS", spots, (header) =>
  insertNote(
    header.replace(
      /\/\/ 【件数】スポット \d+ 件（確認済み \d+・ファン調査による推定 \d+）／\n\/\/   位置の詳細が不明（地図にピンを出さない・一覧には出す）\d+ 件\n/,
      `// 【件数】スポット ${spots.length} 件（確認済み ${status.confirmed ?? 0}・ファン調査による推定 ${status["fan-probable"] ?? 0}。うち海外 ${spots.filter(isOverseasSpot).length}）／\n//   位置の詳細が不明（地図にピンを出さない・一覧には出す）${unknownPrecision} 件\n`,
    ),
  ),
);
const kinds = Object.entries(count(appearances, (item) => item.kind)).sort((a, b) => b[1] - a[1]).map(([kind, n]) => `${kind} ${n}`).join("・");
write("seichiAppearances.js", "SEICHI_APPEARANCES", appearances, (header) => insertNote(header.replace(/\/\/ 【件数】登場 \d+ 件（[^\n]*）\n/, `// 【件数】登場 ${appearances.length} 件（${kinds}）\n`)));
if (added.ledger.length) {
  write("seichiMvLedger.js", "SEICHI_MV_LEDGER", ledger, (header) => header.replace(/(\/\/ 【作り方】[^\n]*\n)/, `$1// 【海外の直し（${today}）】海外の撮影地を聖地のデータに足した曲の locationResearch・note を直した（tools/seichi/merge-overseas.mjs）。\n`));
}
console.log("書き直しました。続けて：node tools/seichi/build-search-summary.mjs → node tools/seichi/validate.mjs → 全体テスト");
