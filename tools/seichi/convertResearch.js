// 調査担当のデータ（C:\EqualLove-seichi-research\data\）を、アプリのデータ（js/data/seichiSpots.js・seichiAppearances.js）に
// 入れる形へ変える「変換」（2026-12-03新設・開発者向け。アプリの画面からは使わない）。
//
// 調査担当のデータとアプリのデータは、項目の名前・形が同じ（DESIGN_BRIEF.md の形）。そのため、変換でやることは少ない：
//   1. 未確認（C：status "unverified"）のスポットは入れない（内部の調査候補。地図・一覧に出さないだけでなく、
//      公開するファイルにも入れない＝ファイルを開いても見えない）。調査記録（RESEARCH_LOG.md・研究フォルダのデータ）には残る
//   2. 未確認（C）の登場、未確認のスポットにつながる登場も入れない
//   3. それ以外は、項目を1つも落とさずにそのまま写す（status・precision・visit・cautions・closed・sources・post など全部）。
//      知らない項目があっても落とさず、そのまま写し、unknownKeys で知らせる（人が確かめる）
//
// DOM にも Node.js にも頼らない（tools/seichi/import-research.mjs と tests/seichiConvert.test.js の両方から使うため）。

// アプリのデータの形（js/seichiSchema.js・DESIGN_BRIEF.md）で知っている項目
export const KNOWN_SPOT_KEYS = [
  "spotId", "name", "prefecture", "city", "address", "lat", "lng", "precision", "category", "groups",
  "status", "evidence", "visit", "cautions", "closed", "sources", "lastChecked",
  "confirmScope", "secondaryScopes", // 2026-12-03 公開前の再点検で追加（何を確かめたか。js/seichiSchema.js）
];
export const KNOWN_APPEARANCE_KEYS = [
  "appearanceId", "spotId", "kind", "title", "date", "songIds", "memberIds", "liveId", "url", "timeSeconds",
  "scene", "shotHint", "status", "evidence", "sources", "post",
];

const UNVERIFIED = "unverified";

// 深い写し（元のデータを書き換えないため。データは JSON で表せる値だけ）
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// spots・appearances：調査担当のデータ（配列）
// 戻り値：{ spots, appearances, excluded: { spots: [{ spotId, name }], appearances: [{ appearanceId, spotId, reason }] }, unknownKeys: [文] }
export function convertResearchSeichiData(spots, appearances) {
  if (!Array.isArray(spots) || !Array.isArray(appearances)) throw new Error("spots・appearances は配列にしてください");
  const excluded = { spots: [], appearances: [] };
  const unknownKeys = [];
  const keptSpotIds = new Set();
  const outSpots = [];
  spots.forEach((spot, index) => {
    Object.keys(spot ?? {})
      .filter((key) => !KNOWN_SPOT_KEYS.includes(key))
      .forEach((key) => unknownKeys.push(`スポット[${index}]（${spot?.spotId}）の項目「${key}」`));
    if (spot?.status === UNVERIFIED) {
      excluded.spots.push({ spotId: spot.spotId, name: spot.name });
      return;
    }
    keptSpotIds.add(spot?.spotId);
    outSpots.push(clone(spot));
  });
  const excludedSpotIds = new Set(excluded.spots.map((spot) => spot.spotId));
  const outAppearances = [];
  appearances.forEach((item, index) => {
    Object.keys(item ?? {})
      .filter((key) => !KNOWN_APPEARANCE_KEYS.includes(key))
      .forEach((key) => unknownKeys.push(`登場[${index}]（${item?.appearanceId}）の項目「${key}」`));
    if (excludedSpotIds.has(item?.spotId)) {
      excluded.appearances.push({ appearanceId: item.appearanceId, spotId: item.spotId, reason: "未確認（C）のスポットの登場" });
      return;
    }
    if (item?.status === UNVERIFIED) {
      excluded.appearances.push({ appearanceId: item.appearanceId, spotId: item.spotId, reason: "未確認（C）の登場" });
      return;
    }
    outAppearances.push(clone(item));
  });
  return { spots: outSpots, appearances: outAppearances, excluded, unknownKeys };
}
