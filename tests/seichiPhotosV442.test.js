// 【2026-12-07 v442 seichi-photos】聖地の写真の続き（写真の無かった場所に足した写真）と、写真の無い場所の詳細の見せ方
// ・写真も公式の動画も無い場所の詳細：前は横いっぱいの大きな色の絵（イベント会場は黄色）。
//   今は小さな種類の印＋「写真はまだありません」の短い帯（.seichi-spot-hero-visual.is-nophoto）。写真・動画のある場所は今までどおり
// ・本物のデータ：v442 で足した場所に写真があり、形に合う・画像のファイルがある・Flickr はライセンスを確かめた日がある
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { normalizeSpotPhotos, setSpotPhotosForTest } from "../js/seichiPlacePhoto.js";
import { openSpotFromOutside } from "../js/seichiScreen.js";
import { buildSeichiIndex, pickSpotVideo } from "../js/seichiModel.js";
import { setupSeichiScreenForTest, testSpotPhoto } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";
import { saveYoutubeConsent, resetYoutubeConsentMemoryForTest, hasYoutubeConsent } from "../js/youtubeConsentState.js";

// v442 で写真を足した場所（C:\EqualLove-ai-lab\v442\seichi-photos\edits\photo_rows_v442.json と同じ）
export const V442_PHOTO_SPOT_IDS = [
  "yoyogi-nohbutai",
  "paris-city",
  "houston-city",
  "cebu-island",
  "mactan-island",
  "symphony-cruise-hinode",
  "motosuka-beach",
  "senkoji-peak-onomichi",
  "fudekageyama-observatory",
  "hisui-kaigan",
  "kyobashigawa-promenade",
  "seibuen-yuenchi",
  "katsuissen-norbesa",
  "neutralworks-hibiya",
  "hmv-books-hakata",
  "shinsen-station-front",
];
// 6de50c5（v440）の時点で写真のある場所
const PHOTO_SPOTS_AT_V440 = 294;

function runNoPhotoHeroTests() {
  console.log("--- v442 聖地：写真の無い場所の詳細（大きな色の絵をやめて短い帯） ---");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES });
  // 写真も動画も無い・訪問できる場所（本物のデータから選ぶ。写真は空にして確かめる）
  const plain = index.entries.find((entry) => entry.spot.visit !== "no-visit" && !pickSpotVideo(entry));
  const withVideo = index.entries.find((entry) => entry.spot.visit !== "no-visit" && pickSpotVideo(entry));
  const screen = setupSeichiScreenForTest();
  const { spotBox } = screen;
  try {
    setSpotPhotosForTest([]);
    openSpotFromOutside(plain.spot.spotId);
    const hero = spotBox.querySelector(".seichi-spot-hero-visual");
    assertEqual(
      [hero?.classList.contains("is-nophoto"), hero?.dataset.visual, hero?.textContent.includes("写真はまだありません"), Boolean(hero?.querySelector(".seichi-art--mini")), Boolean(spotBox.querySelector(".seichi-art--hero"))],
      [true, "no-photo", true, true, false],
      "写真も動画も無い場所：小さな種類の印＋「写真はまだありません」の帯（大きな色の絵は出さない）"
    );
    assertEqual(Boolean(spotBox.querySelector("#seichi-spot-hero-caption")), false, "写真の無い場所：動画のサムネイルの説明は出さない");
    // 【v473 planner】動画のサムネイルを詳細のいちばん上に出すのは YouTube に同意したあとだけ（同意の前は帯。tests/seichiPlannerV473.test.js）。
    //   前はこのテストの前に流れるテストの同意の状態しだいだったので、ここで同意した状態（メモリーだけ）にしてから確かめる
    const agreedBefore = hasYoutubeConsent(null);
    saveYoutubeConsent(null);
    openSpotFromOutside(withVideo.spot.spotId);
    assertEqual(
      [Boolean(spotBox.querySelector(".seichi-spot-hero-visual.is-video")), Boolean(spotBox.querySelector(".is-nophoto"))],
      [true, false],
      "動画のある場所：今までどおり動画のサムネイル（帯にしない。YouTube に同意したあと）"
    );
    if (!agreedBefore) resetYoutubeConsentMemoryForTest();
    setSpotPhotosForTest([testSpotPhoto(plain.spot.spotId)]);
    openSpotFromOutside(plain.spot.spotId);
    assertEqual(
      [Boolean(spotBox.querySelector('.seichi-spot-hero-visual.is-photo [data-visual="spot-photo"]')), Boolean(spotBox.querySelector(".is-nophoto"))],
      [true, false],
      "写真のある場所：今までどおり写真（帯にしない）"
    );
  } finally {
    setSpotPhotosForTest(null);
    screen.cleanup();
  }
}

async function runRealDataTests() {
  console.log("--- v442 聖地の写真：本物のデータ（足した写真） ---");
  const knownSpotIds = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  const real = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS, { knownSpotIds });
  assertEqual(real.rejected, [], "本物のデータ：形に合わない行が無い");
  assertEqual(V442_PHOTO_SPOT_IDS.filter((id) => !real.bySpot.has(id)), [], "v442 で足した場所に写真がある");
  assertEqual(real.bySpot.size >= PHOTO_SPOTS_AT_V440 + V442_PHOTO_SPOT_IDS.length, true, `写真のある場所が減っていない（${PHOTO_SPOTS_AT_V440}＋${V442_PHOTO_SPOT_IDS.length} 以上：${real.bySpot.size}）`);
  const rows = SEICHI_SPOT_PHOTOS.filter((p) => V442_PHOTO_SPOT_IDS.includes(p.spotId));
  assertEqual(rows.filter((p) => p.sourceSite === "flickr" && !/^\d{4}-\d{2}-\d{2}$/.test(p.licenseCheckedOn ?? "")).map((p) => p.spotId), [], "Flickr の写真はライセンスを確かめた日がある");
  assertEqual(rows.filter((p) => p.coverage === "building" && p.subject !== "exterior").map((p) => p.spotId), [], "v442 の施設の写真は外観（中の舞台の写真が無いので外観にし、札で分ける）");
  // 撮影の場所が国までしか分からない場所（韓国〈撮影場所は非公表〉）には、場所を推し量らせる写真を付けない
  assertEqual(real.bySpot.has("south-korea"), false, "撮影場所が非公表の場所（国まで）には写真を付けない");
  const missing = await Promise.all(rows.map((p) => fetch(p.file, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok ? null : p.file)).catch(() => p.file)));
  assertEqual(missing.filter(Boolean), [], "v442 で足した画像のファイルが全部ある");
}

export async function runSeichiPhotosV442Tests() {
  runNoPhotoHeroTests();
  await runRealDataTests();
}
