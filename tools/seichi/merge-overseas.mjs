// 海外の聖地（検証済みの下書き）を、アプリのデータ（js/data/seichiSpots.js・seichiAppearances.js）に足すツール（開発者向け・2026-12-05 v437 新設）。
// アプリの画面からは使わない。海外専用のデータのファイルは作らない（国内と同じファイルに入れる。CONTRACTS D）。
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/merge-overseas.mjs --draft <検証済みの JSON> [--photos <写真のデータの .js> --photo-dir <写真のファイルのフォルダ>] [--note "見出しに書く一言"] [--check]
//     --check … 書き直さずに、入れるもの・エラーだけを出す（先にこれで確かめる）
//     --photos … 検証済みの場所の写真（CONTRACTS B の形の配列を書き出している .js。例 SEICHI_SPOT_PHOTOS_OVERSEAS）を js/data/seichiSpotPhotos.js の末尾に足す
//     --photo-dir … その写真のファイル（*.webp）のあるフォルダ。assets/seichi-photos/ に写す（同じ名前のファイルがあれば止める）
//   書き直したあと：node tools/seichi/build-search-summary.mjs → node tools/seichi/validate.mjs → 全体テスト
//
// 下書きの形（独立の検証役が確かめたものだけを入れる。調査の記録・候補は入れない）：
//   {
//     "spots": [ { spotId, name, localName, country, countryName, prefecture: null, city, address, placeLevel, lat, lng, precision, category, groups,
//                  status, evidence, visit, cautions, closed, sources, lastChecked, confirmScope, secondaryScopes? } ],
//     "appearances": [ { appearanceId, spotId, kind, title, date, songIds, memberIds, liveId, url, timeSeconds, scene, shotHint, status, evidence, sources, post?, sceneTitle?, recreate? } ],
//     "ledgerUpdates": … 省略可（MV の台帳の「海外（…）で撮影（国内の聖地の対象外）」を直すとき）。2つの形を受け付ける：
//        ・{ songId, from: { locationResearch, note }, to: { locationResearch, checkedAt, note }, reason }（検証役の形。from の値が今の台帳と同じときだけ、to の値に）
//        ・{ songId, field: "locationResearch", from, to, note }（前の形）
//   }
//   ほかの項目（meta・rejected・sourcesUsed・verification など）は読まない（公開のデータに入れない）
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
// 台帳で直してよい項目
const LEDGER_FIELDS = ["locationResearch", "checkedAt", "note"];
const LOCATION_RESEARCH = ["found", "partial", "not-found", "not-applicable"];
for (const update of draft.ledgerUpdates ?? []) {
  const entry = ledger.find((row) => row.songId === update.songId) ?? fail(`台帳に無い曲：${update.songId}`);
  // 前の形 { field, from, to, note } を、検証役の形 { from: {...}, to: {...} } にそろえる
  const from = update.field ? { [update.field]: update.from } : update.from ?? {};
  const to = update.field ? { [update.field]: update.to, ...(update.note ? { note: update.note } : {}) } : update.to ?? {};
  if (update.field && update.field !== "locationResearch") fail(`台帳は locationResearch・checkedAt・note だけ直せます（${update.field}）`);
  [...Object.keys(from), ...Object.keys(to)].forEach((key) => LEDGER_FIELDS.includes(key) || fail(`台帳の ${update.songId}：直せない項目 ${key}（${LEDGER_FIELDS.join("・")} だけ）`));
  Object.entries(from).forEach(([key, value]) => entry[key] === value || fail(`台帳の今の値が from と違います：${update.songId} の ${key}（今：${entry[key]}）`));
  if (to.locationResearch !== undefined && !LOCATION_RESEARCH.includes(to.locationResearch)) fail(`台帳の locationResearch「${to.locationResearch}」は決まった値ではありません`);
  if (to.checkedAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(to.checkedAt)) fail(`台帳の checkedAt は YYYY-MM-DD にしてください（${update.songId}）`);
  if (to.note !== undefined && (typeof to.note !== "string" || !to.note.trim())) fail(`台帳の note が空です（${update.songId}）`);
  if (to.locationResearch === "found" && !appearances.some((item) => item.songIds.includes(update.songId) && added.spots.includes(item.spotId))) fail(`台帳を found にするのに、足す海外の場所に ${update.songId} の登場がありません`);
  const before = entry.locationResearch;
  Object.entries(to).forEach(([key, value]) => (entry[key] = value));
  added.ledger.push(`${update.songId}：${before} → ${entry.locationResearch}`);
}

// 場所の写真（--photos）。形の確かめは画面と同じ normalizeSpotPhotos（js/seichiPlacePhoto.js）を使う
const photosFile = argValue("--photos");
const photoDir = argValue("--photo-dir");
const { SEICHI_SPOT_PHOTOS } = await importRepo("js/data/seichiSpotPhotos.js");
const photos = clone(SEICHI_SPOT_PHOTOS);
const newPhotos = [];
if (photosFile) {
  if (!photoDir) fail("--photos を使うときは --photo-dir（写真のファイルのフォルダ）も指定してください");
  const module = await import(pathToFileURL(path.resolve(process.cwd(), photosFile)).href);
  const list = Object.values(module).find((value) => Array.isArray(value)) ?? fail(`${photosFile} に写真の配列がありません`);
  const { spotPhotoProblems } = await importRepo("js/seichiPlacePhoto.js");
  const spotIds = new Set(spots.map((spot) => spot.spotId));
  for (const photo of list) {
    const problems = spotPhotoProblems(photo);
    if (problems.length) fail(`写真 ${photo.spotId}：${problems.join("／")}`);
    if (!spotIds.has(photo.spotId)) fail(`写真 ${photo.spotId}：その場所がデータにありません`);
    if (!added.spots.includes(photo.spotId)) fail(`写真 ${photo.spotId}：今回足す海外の場所ではありません（既存の場所の写真は写真の取り込みの手順で）`);
    if (photos.some((item) => item.spotId === photo.spotId) || newPhotos.some((item) => item.spotId === photo.spotId)) fail(`写真 ${photo.spotId}：同じ場所の写真がもうあります`);
    const source = path.join(path.resolve(process.cwd(), photoDir), path.basename(photo.file));
    if (!fs.existsSync(source)) fail(`写真のファイルがありません：${source}`);
    if (fs.existsSync(path.join(REPO, photo.file))) fail(`同じ名前の写真のファイルがもうあります：${photo.file}`);
    if (fs.statSync(source).size > 60 * 1024) console.log(`  △ 写真 ${photo.spotId} は 60KB を超えています（${fs.statSync(source).size} バイト）`);
    newPhotos.push({ photo: clone(photo), source });
  }
  // 並び：今のファイルの決まり（場所のデータの並び）に合わせる。海外の場所はデータの末尾に足すので、写真も末尾に場所の並びで
  newPhotos.sort((a, b) => spots.findIndex((spot) => spot.spotId === a.photo.spotId) - spots.findIndex((spot) => spot.spotId === b.photo.spotId));
  added.photos = newPhotos.map((item) => item.photo.spotId);
}

const result = schema.validateSeichiData(spots, appearances, {
  songIds: SONGS.map((song) => song.id),
  memberIds: MEMBERS.map((member) => member.id),
  liveIds: LIVE_EVENTS.map((live) => live.id),
});
console.log(`足す：海外の場所 ${added.spots.length} 件・登場 ${added.appearances.length} 件・台帳の直し ${added.ledger.length} 件・写真 ${newPhotos.length} 枚`);
added.ledger.forEach((line) => console.log(`  台帳：${line}`));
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
  write("seichiMvLedger.js", "SEICHI_MV_LEDGER", ledger, (header) => header.replace(/(\/\/ 【作り方】[^\n]*\n)/, `$1// 【海外の直し（${today}）】海外の撮影地を聖地のデータに足した曲（${added.ledger.map((line) => line.split("：")[0]).join("・")}）の locationResearch・checkedAt・note を、検証役の版のとおりに直した（tools/seichi/merge-overseas.mjs）。\n`));
}
if (newPhotos.length) {
  // 写真のデータは、今のファイルと同じ書き方（キーに引用符を付けない・2つずつの字下げ・末尾のカンマ）で末尾に足す
  const file = path.join(DATA, "seichiSpotPhotos.js");
  const text = fs.readFileSync(file, "utf8");
  if (text.includes("\r")) fail("seichiSpotPhotos.js に CR があります（LF のはず）");
  const end = text.lastIndexOf("];");
  if (end < 0) fail("seichiSpotPhotos.js の形が想定と違います");
  const KEYS = ["spotId", "file", "width", "height", "alt", "author", "license", "licenseUrl", "sourceTitle", "sourceUrl", "changes", "subject", "verifiedBy"];
  const block = newPhotos.map(({ photo }) => `  {\n${KEYS.filter((key) => photo[key] !== undefined).map((key) => `    ${key}: ${JSON.stringify(photo[key])},`).join("\n")}\n  },\n`).join("");
  let header = text.slice(0, end);
  const total = photos.length + newPhotos.length;
  header = header.replace(/(export const SEICHI_SPOT_PHOTOS_CHECKED_ON)/, `// 【海外の追加（${today}）】海外の聖地の写真 ${newPhotos.length} 件（独立の検証役の版${note ? `・${note}` : ""}）を末尾に足した（tools/seichi/merge-overseas.mjs）。全 ${total} 件。\n$1`);
  fs.writeFileSync(file, `${header}${block}${text.slice(end)}`, "utf8");
  fs.mkdirSync(path.join(REPO, "assets/seichi-photos"), { recursive: true });
  newPhotos.forEach(({ photo, source }) => fs.copyFileSync(source, path.join(REPO, photo.file)));
}
console.log("書き直しました。続けて：node tools/seichi/build-search-summary.mjs → node tools/seichi/validate.mjs → 全体テスト");
