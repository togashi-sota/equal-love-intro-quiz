// 【2026-12-07 v443 seichi-photos】聖地の写真の続き：v442 で増えた場所（57 か所）などに足した写真
// ・本物のデータ：v443 で足した場所に写真があり、形に合う・画像のファイルがある
// ・写真の種類：施設全体の写真（coverage building）は札で「施設の写真」と分かる種類（外観・駅舎）だけ。場面の印（sceneMatch）は付けない
// ・調べて写真が無かった場所は写真なしのまま（今の小さな帯）。展示物が主役の写真・別の店の写真は使わない
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { normalizeSpotPhotos, spotPhotoCoverageBadge } from "../js/seichiPlacePhoto.js";
import { assertEqual } from "./test-utils.js";

// v443 で写真を足した場所（C:\EqualLove-ai-lab\v443\seichi-photos\edits\photo_rows_v443.json と同じ）
export const V443_PHOTO_SPOT_IDS = [
  "naminoue-beach",
  "haneda-jinja",
  "shurijo-park",
  "kure-bijutsukan-dori",
  "ex-theater-roppongi",
  "tokyo-dream-park",
  "mekiri-zaka",
  "nakaminato-osakana-ichiba",
  "yamasa-nakaminato",
  "fm-fukuoka-studio",
  "gettoku-hanten-itoigawa",
  "dining-cafe-r8-arimagawa",
  "hoshiimo-jinja",
  "yasaka-jinja-kyoto",
  "sakura-terrace-ujiie",
  "cool-japan-park-osaka-tt-hall",
  "design-hall-nagoya",
  "karasuma-hanto-shibafu",
  "shinagawa-intercity-hall",
  "yamano-hall",
  "hulic-hall-tokyo",
  "unko-museum-tokyo",
];
// 店・ホールそのものではなく、入っている建物の写真にした場所（札で「施設の写真」と分かること）
const V443_BUILDING_SPOT_IDS = [
  "yamasa-nakaminato",
  "fm-fukuoka-studio",
  "dining-cafe-r8-arimagawa",
  "design-hall-nagoya",
  "shinagawa-intercity-hall",
  "hulic-hall-tokyo",
  "unko-museum-tokyo",
];
// 調べたが使える写真が無かった場所の例（展示物が主役・別の店・撮影の場所と確かめられない）。写真なしのまま
const V443_CHECKED_NO_PHOTO = ["moegi-jonaizaka", "royal-garden-cafe-aoyama", "bentenwa-nou", "buc-ees-texas-city", "igarashi-river-shoei-bridge"];
// e45fecf（v441）の時点で写真のある場所
const PHOTO_SPOTS_AT_V441 = 310;

async function runRealDataTests() {
  console.log("--- v443 聖地の写真：本物のデータ（足した写真） ---");
  const knownSpotIds = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  const real = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS, { knownSpotIds });
  assertEqual(real.rejected, [], "本物のデータ：形に合わない行が無い");
  assertEqual(V443_PHOTO_SPOT_IDS.filter((id) => !knownSpotIds.has(id)), [], "v443 で写真を足した場所は場所データにある");
  assertEqual(V443_PHOTO_SPOT_IDS.filter((id) => !real.bySpot.has(id)), [], "v443 で足した場所に写真がある");
  assertEqual(
    real.bySpot.size >= PHOTO_SPOTS_AT_V441 + V443_PHOTO_SPOT_IDS.length,
    true,
    `写真のある場所が減っていない（${PHOTO_SPOTS_AT_V441}＋${V443_PHOTO_SPOT_IDS.length} 以上：${real.bySpot.size}）`
  );
  const rows = SEICHI_SPOT_PHOTOS.filter((p) => V443_PHOTO_SPOT_IDS.includes(p.spotId));
  assertEqual(rows.length, V443_PHOTO_SPOT_IDS.length, "v443 の場所はそれぞれ写真 1 枚");
  assertEqual(rows.filter((p) => p.verifiedBy !== "verifier").map((p) => p.spotId), [], "v443 の写真は全部、独立の検証役が確かめた行");
  assertEqual(
    rows.filter((p) => p.coverage === "building").map((p) => p.spotId).sort(),
    [...V443_BUILDING_SPOT_IDS].sort(),
    "店・ホールが入る建物の写真にした場所だけが施設の写真（coverage building）"
  );
  assertEqual(
    rows.filter((p) => p.coverage === "building" && !spotPhotoCoverageBadge(p)).map((p) => p.spotId),
    [],
    "施設の写真には「施設の外観」などの札が付く（場面の写真と誤解されない）"
  );
  assertEqual(rows.filter((p) => p.sceneMatch).map((p) => p.spotId), [], "v443 の写真には場面の印（sceneMatch）を付けない（場面の場所までは確かめていない）");
  assertEqual(V443_CHECKED_NO_PHOTO.filter((id) => real.bySpot.has(id)), [], "調べて使える写真が無かった場所は写真なしのまま");
  const missing = await Promise.all(rows.map((p) => fetch(p.file, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok ? null : p.file)).catch(() => p.file)));
  assertEqual(missing.filter(Boolean), [], "v443 で足した画像のファイルが全部ある");
}

export async function runSeichiPhotosV443Tests() {
  await runRealDataTests();
}
