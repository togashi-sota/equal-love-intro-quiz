// 聖地のデータ（js/data/seichiSpots.js・seichiAppearances.js）の項目を、判断の表（JSON）のとおりに直すツール（開発者向け・2026-12-05 v438 新設）。
// アプリの画面からは使わない。v438 の「データの正確さ」（CONTRACTS E1〜E3：evidenceKind・datePrecision・dateEstimated・facilityState）で使った。
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/apply-edits.mjs --edits <判断の表の JSON> [--check]
//     --check … 書き直さずに、直す件数・エラーだけを出す（先にこれで確かめる）
//   書き直したあと：node tools/seichi/build-search-summary.mjs → node tools/qa/build-seichi-traits.mjs →
//                   node tools/seichi/build-recent-additions.mjs（【v461】最近の追加の控え）→ node tools/seichi/validate.mjs → 関係するテスト
//
// 判断の表の形（どの項目も省略可）：
//   {
//     "note": "見出しに書く一言",
//     "spots":       [ { "spotId": "…", "from": { 項目: 今の値 }, "set": { 項目: 新しい値 }, "unset": ["項目"], "why": "理由（データには入れない）" } ],
//     "appearances": [ { "appearanceId": "…", "from": {…}, "set": {…}, "unset": [...], "why": "…" } ],
//     "addSpots": [ スポット ], "addAppearances": [ 登場 ],
//     "removeAppearances": [ { "appearanceId": "…", "why": "理由（必須）" } ],
//     "removeSpots": [ { "spotId": "…", "why": "理由（必須）" } ]
//   }
//   【v440 R-18】remove…：私的な場所（家族・宿泊・日常の行きつけ・私的な旅行・地元の生活圏）に当たると分かった登場・場所を外す。
//   理由（why）が無いと止める。場所を外すのは、その場所の登場を全部外したときだけ（登場の残る場所は外さない）。
//   利用者の端末の記録（行った・行きたい）の spotId は消さない（データに無い場所は画面に出ないだけ。js/seichiModel.js）
// 決まり：
//   ・from に書いた項目は、今の値と同じときだけ直す（違えば止める。ほかの人の直しを上書きしない）
//   ・spotId・appearanceId は変えない。消すのは unset に書いた項目と、remove… に理由つきで書いた登場・場所だけ
//   ・最後にアプリの検証（js/seichiSchema.js の validateSeichiData）を通す。エラーが1つでもあれば書き出さない（終了コード 1）
//   ・【v471 news】同じ施設を2つの場所にしない：addSpots の名前が今の場所（同じ回に足す場所も）と同じ（全角・半角・空白・記号の違いを除く）なら止める。
//     同じ施設の新しい X・Instagram などの投稿は、新しい場所ではなく addAppearances で今の場所（spotId）へ足す。
//     別の施設で名前がたまたま同じときだけ、その場所に "sameNameOk": "理由" を書く（データには入れない）。名前の片方がもう片方を含むときは知らせるだけ。
//     addAppearances の投稿（post・posts の URL）が、もうほかの登場にあるときは知らせる（1つの投稿に2つの場所が出ることもあるので止めない）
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

const editsFile = argValue("--edits") ?? fail("--edits <判断の表の JSON> を指定してください");
const checkOnly = process.argv.includes("--check");
const edits = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), editsFile), "utf8"));

const { SEICHI_SPOTS } = await importRepo("js/data/seichiSpots.js");
const { SEICHI_APPEARANCES } = await importRepo("js/data/seichiAppearances.js");
const schema = await importRepo("js/seichiSchema.js");
const { isOverseasSpot } = await importRepo("js/seichiOverseas.js");
const { SONGS } = await importRepo("js/data/songs.js");
const { MEMBERS } = await importRepo("js/data/members.js");
const { LIVE_EVENTS } = await importRepo("js/data/liveHistory.js");
const { normalizeCandidateName, normalizeCandidateUrl } = await importRepo("js/seichiCandidate.js");

const clone = (value) => JSON.parse(JSON.stringify(value));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const spots = clone(SEICHI_SPOTS);
const appearances = clone(SEICHI_APPEARANCES);
const changed = { spots: new Set(), appearances: new Set(), fields: {} };

function applyOne(list, idKey, edit, label) {
  const target = list.find((item) => item[idKey] === edit[idKey]) ?? fail(`${label} ${edit[idKey]} がありません`);
  Object.entries(edit.from ?? {}).forEach(([key, value]) => {
    if (!same(target[key], value)) fail(`${label} ${edit[idKey]} の ${key} が from と違います（今：${JSON.stringify(target[key])}）`);
  });
  if ("spotId" in (edit.set ?? {}) && idKey === "spotId") fail(`spotId は変えられません（${edit[idKey]}）`);
  if ("appearanceId" in (edit.set ?? {})) fail(`appearanceId は変えられません（${edit[idKey]}）`);
  let touched = false;
  Object.entries(edit.set ?? {}).forEach(([key, value]) => {
    if (same(target[key], value)) return;
    target[key] = clone(value);
    changed.fields[key] = (changed.fields[key] ?? 0) + 1;
    touched = true;
  });
  (edit.unset ?? []).forEach((key) => {
    if (!(key in target)) return;
    delete target[key];
    changed.fields[`-${key}`] = (changed.fields[`-${key}`] ?? 0) + 1;
    touched = true;
  });
  if (touched) (idKey === "spotId" ? changed.spots : changed.appearances).add(edit[idKey]);
}

(edits.spots ?? []).forEach((edit) => applyOne(spots, "spotId", edit, "スポット"));
(edits.appearances ?? []).forEach((edit) => applyOne(appearances, "appearanceId", edit, "登場"));
for (const raw of edits.addSpots ?? []) {
  const { sameNameOk, ...spot } = raw;
  if (spots.some((item) => item.spotId === spot.spotId)) fail(`spotId が既存とぶつかります：${spot.spotId}`);
  // 【v471 news】同じ施設を重ねて登録しない（上の決まり）
  const sameName = spots.find((item) => normalizeCandidateName(item.name) && normalizeCandidateName(item.name) === normalizeCandidateName(spot.name));
  if (sameName && !(typeof sameNameOk === "string" && sameNameOk.trim())) fail(`スポット ${spot.spotId}（${spot.name}）は、今の場所 ${sameName.spotId}（${sameName.name}）と同じ名前です。同じ施設なら addAppearances で ${sameName.spotId} に登場として足してください（別の施設なら "sameNameOk": "理由" を書く）`);
  // 名前の片方がもう片方を含む（「サントリーホール」と「サントリーホール（ブルーローズ・小ホール）」など）は、知らせるだけ（別の施設のことも多い）
  const key = normalizeCandidateName(spot.name);
  const similar = key.length >= 4 && !sameName ? spots.filter((item) => item.spotId !== spot.spotId && normalizeCandidateName(item.name).length >= 4 && (normalizeCandidateName(item.name).includes(key) || key.includes(normalizeCandidateName(item.name)))) : [];
  if (similar.length && !sameNameOk) console.warn(`注意：スポット ${spot.spotId}（${spot.name}）は、今の場所 ${similar.slice(0, 3).map((item) => `${item.spotId}（${item.name}）`).join("・")} と名前が似ています。同じ施設なら addAppearances で登場として足してください`);
  if (spot.status === "unverified") fail(`スポット ${spot.spotId} は未確認（unverified）です。入れません`);
  // 【v461 seichi10】新しく足す場所には、その回の addedOn（アプリのデータに入った日）と addedIn（版）を書く（最近追加した順・質問AI の控えに使う）
  if (!spot.addedOn || !spot.addedIn) fail(`スポット ${spot.spotId} に addedOn・addedIn がありません（その回の日付と版を書いてください）`);
  spots.push(clone(spot));
  changed.spots.add(spot.spotId);
}
const postUrlsOf = (item) => [item?.post?.url, ...(Array.isArray(item?.posts) ? item.posts.map((post) => post?.url) : [])].filter((url) => typeof url === "string" && url).map(normalizeCandidateUrl).filter(Boolean);
for (const item of edits.addAppearances ?? []) {
  if (appearances.some((existing) => existing.appearanceId === item.appearanceId)) fail(`appearanceId が既存とぶつかります：${item.appearanceId}`);
  // 【v471 news】同じ投稿がもう載っているか（知らせるだけ）
  const urls = new Set(postUrlsOf(item));
  const samePost = urls.size ? appearances.filter((existing) => postUrlsOf(existing).some((url) => urls.has(url))) : [];
  if (samePost.length) console.warn(`注意：登場 ${item.appearanceId} の投稿は、もう ${samePost.map((existing) => `${existing.appearanceId}（${existing.spotId}）`).join("・")} にあります。同じ場所なら重ねて足していないか確かめてください`);
  if (item.status === "unverified") fail(`登場 ${item.appearanceId} は未確認（unverified）です。入れません`);
  if (!item.addedOn || !item.addedIn) fail(`登場 ${item.appearanceId} に addedOn・addedIn がありません（その回の日付と版を書いてください）`);
  appearances.push(clone(item));
  changed.appearances.add(item.appearanceId);
}

for (const item of edits.removeAppearances ?? []) {
  if (!item.why) fail(`登場 ${item.appearanceId} を外す理由（why）がありません`);
  const index = appearances.findIndex((existing) => existing.appearanceId === item.appearanceId);
  if (index < 0) fail(`外す登場 ${item.appearanceId} がありません`);
  appearances.splice(index, 1);
  changed.appearances.add(item.appearanceId);
  changed.fields["-appearance"] = (changed.fields["-appearance"] ?? 0) + 1;
}
for (const item of edits.removeSpots ?? []) {
  if (!item.why) fail(`場所 ${item.spotId} を外す理由（why）がありません`);
  const index = spots.findIndex((existing) => existing.spotId === item.spotId);
  if (index < 0) fail(`外す場所 ${item.spotId} がありません`);
  const left = appearances.filter((existing) => existing.spotId === item.spotId).map((existing) => existing.appearanceId);
  if (left.length) fail(`場所 ${item.spotId} にはまだ登場があります（${left.join("・")}）。登場を先に外すか、場所を残してください`);
  spots.splice(index, 1);
  changed.spots.add(item.spotId);
  changed.fields["-spot"] = (changed.fields["-spot"] ?? 0) + 1;
}

const result = schema.validateSeichiData(spots, appearances, {
  songIds: SONGS.map((song) => song.id),
  memberIds: MEMBERS.map((member) => member.id),
  liveIds: LIVE_EVENTS.map((live) => live.id),
});
console.log(`直す：スポット ${changed.spots.size} 件・登場 ${changed.appearances.size} 件（項目ごと ${JSON.stringify(changed.fields)}）`);
console.log(`直したあと：スポット ${spots.length}・登場 ${appearances.length}`);
console.log(`  根拠の種類：${JSON.stringify(result.stats?.appearancesByEvidenceKind ?? {})}`);
console.log(`  日付の精度：${JSON.stringify(result.stats?.appearancesByDatePrecision ?? {})}`);
console.log(`  施設の今の状態：${JSON.stringify(result.stats?.spotsByFacilityState ?? {})}`);
result.warnings.forEach((text) => console.log(`  △ ${text}`));
if (result.errors.length) {
  result.errors.forEach((text) => console.log(`  × ${text}`));
  fail(`検証のエラー ${result.errors.length} 件。書き出していません`);
}
if (checkOnly) {
  console.log("--check のため、書き直していません。");
  process.exit(0);
}

// 書き出し（見出しのコメントの件数を直し、直した行を足す。データは JSON.stringify(…, null, 2)・改行 LF）
const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10); // 日本時間の日付
const NOTE_LINE = `// 【データの直し（${today}）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs${edits.note ? `・${edits.note}` : ""}）。既存の spotId・appearanceId は変えていない。`;
const count = (list, key) => list.reduce((map, item) => ((map[key(item)] = (map[key(item)] ?? 0) + 1), map), {});
function write(file, exportName, data, fixHeader) {
  const text = fs.readFileSync(path.join(DATA, file), "utf8");
  if (text.includes("\r")) fail(`${file} に CR があります（LF のはず）`);
  const start = text.indexOf(`export const ${exportName} = [`);
  if (start < 0) fail(`${file} の形が想定と違います`);
  fs.writeFileSync(path.join(DATA, file), `${fixHeader(text.slice(0, start))}export const ${exportName} = ${JSON.stringify(data, null, 2)};\n`, "utf8");
}
// 見出しの最初の【…の追加】の前に、直しの行を入れる
const insertNote = (header) => header.replace(/(\/\/ 【(?:海外の追加|v\d+ の追加|データの直し))/, `${NOTE_LINE}\n$1`);
if (changed.spots.size) {
  const status = count(spots, (spot) => spot.status);
  const unknownPrecision = spots.filter((spot) => spot.precision === "unknown").length;
  write("seichiSpots.js", "SEICHI_SPOTS", spots, (header) =>
    insertNote(
      header.replace(
        /\/\/ 【件数】スポット \d+ 件（確認済み \d+・ファン調査による推定 \d+。うち海外 \d+）／\n\/\/   位置の詳細が不明（地図にピンを出さない・一覧には出す）\d+ 件\n/,
        `// 【件数】スポット ${spots.length} 件（確認済み ${status.confirmed ?? 0}・ファン調査による推定 ${status["fan-probable"] ?? 0}。うち海外 ${spots.filter(isOverseasSpot).length}）／\n//   位置の詳細が不明（地図にピンを出さない・一覧には出す）${unknownPrecision} 件\n`,
      ),
    ),
  );
}
if (changed.appearances.size) {
  const kinds = Object.entries(count(appearances, (item) => item.kind)).sort((a, b) => b[1] - a[1]).map(([kind, n]) => `${kind} ${n}`).join("・");
  write("seichiAppearances.js", "SEICHI_APPEARANCES", appearances, (header) => insertNote(header.replace(/\/\/ 【件数】登場 \d+ 件（[^\n]*）\n/, `// 【件数】登場 ${appearances.length} 件（${kinds}）\n`)));
}
// 【v441】外した場所の「場所の写真」の行（js/data/seichiSpotPhotos.js）も外す。画像のファイル（assets/seichi-photos）は消さない
//   （写真の担当が参照とバックアップを確かめて整理する）。知らない場所の写真の行が残ると、写真の検査（normalizeSpotPhotos）で落ちるため
const removedSpotIds = (edits.removeSpots ?? []).map((item) => item.spotId);
if (removedSpotIds.length) {
  const photoFile = path.join(DATA, "seichiSpotPhotos.js");
  let text = fs.readFileSync(photoFile, "utf8");
  if (text.includes("\r")) fail("seichiSpotPhotos.js に CR があります（LF のはず）");
  const dropped = [];
  removedSpotIds.forEach((spotId) => {
    // 1行の写真は「  {\n    spotId: "…",」で始まり、字下げ2つの「  },」で終わる（中の sceneMatch は字下げ4つ）
    const pattern = new RegExp(`\\n  \\{\\n    spotId: "${spotId}",\\n[\\s\\S]*?\\n  \\},(?=\\n)`, "g");
    const before = text;
    text = text.replace(pattern, "");
    if (text !== before) dropped.push(spotId);
  });
  if (dropped.length) {
    text = text.replace(/(export const SEICHI_SPOT_PHOTOS_CHECKED_ON)/, `// 【データの直し（${today}）】外した場所（${dropped.join("・")}）の写真の行を外した（tools/seichi/apply-edits.mjs。画像のファイルは消していない）。\n$1`);
    fs.writeFileSync(photoFile, text, "utf8");
    console.log(`場所の写真の行を外しました：${dropped.join("・")}（画像のファイルは残す）`);
  }
}
console.log("書き直しました。続けて：node tools/seichi/build-search-summary.mjs → node tools/qa/build-seichi-traits.mjs → node tools/seichi/build-recent-additions.mjs → node tools/seichi/validate.mjs → 関係するテスト");
