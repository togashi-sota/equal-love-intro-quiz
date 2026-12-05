// 【2026-12-06 v438 聖地の場所の写真 第4回の検証】
// ・本物の写真のデータ：当時と今（E4）の2枚組が決まりどおり（1か所に2枚まで・then と now が1枚ずつ・撮影の年がある）・全部が検証役の確認済み
// ・聖地の詳細：中野サンプラザ・TOKYO DOME CITY HALL で［当時の姿］［今の姿］を切り替えると、写真・札・出典が入れ替わる
// ・元のページの点検の判定の決まり（tools/seichi/photoSourceRules.js）：削除依頼・削除・ライセンスの変化を見つける
//   （ここではネットワークに出ない。作った API の応答の形で判定だけを確かめる。点検の実行は tools/seichi/check-photo-sources.mjs を人が動かす）
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { normalizeSpotPhotos, spotPhotoOf, spotPhotoAltOf, setSpotPhotosForTest } from "../js/seichiPlacePhoto.js";
import { openSeichi, openSpot } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";
import { commonsTitleOf, judgeCommonsPage, judgeOtherPage, summarizeResults, normalizeUrl } from "../tools/seichi/photoSourceRules.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function runRealDataTests() {
  console.log("--- v438 場所の写真 第4回：本物のデータの当時と今（E4） ---");
  const bySpot = new Map();
  SEICHI_SPOT_PHOTOS.forEach((photo) => bySpot.set(photo.spotId, [...(bySpot.get(photo.spotId) ?? []), photo]));
  const multi = [...bySpot.entries()].filter(([, list]) => list.length > 1);
  assertEqual(multi.every(([, list]) => list.length === 2 && list.map((p) => p.era).sort().join() === "now,then"), true, "本物のデータ：2枚ある場所は、どれも then と now が1枚ずつ（3枚以上・同じ時期の2枚は無い）");
  assertEqual(["nakano-sunplaza", "tokyo-dome-city-hall"].every((id) => multi.some(([spotId]) => spotId === id)), true, "本物のデータ：中野サンプラザ・TOKYO DOME CITY HALL は当時と今の2枚組");
  assertEqual(SEICHI_SPOT_PHOTOS.filter((p) => p.era).every((p) => Number.isInteger(p.takenYear) && p.takenYear >= 1990 && p.takenYear <= 2026), true, "本物のデータ：時期（era）のある写真は、どれも撮影の年（takenYear）がある");
  assertEqual(SEICHI_SPOT_PHOTOS.every((p) => p.era === undefined || p.era === "then" || p.era === "now"), true, "本物のデータ：era は then か now だけ");
  assertEqual(SEICHI_SPOT_PHOTOS.every((p) => p.verifiedBy === "verifier"), true, "本物のデータ：場所の写真は全部、独立の検証役が確かめた版");
  assertEqual(new Set(SEICHI_SPOT_PHOTOS.map((p) => p.file)).size, SEICHI_SPOT_PHOTOS.length, "本物のデータ：同じ画像のファイルを2行で使っていない（差し替えた写真は新しい名前）");
  const spotsById = new Map(SEICHI_SPOTS.map((s) => [s.spotId, s]));
  const thenOnlyClosed = [...bySpot.entries()].filter(([id, list]) => list.length === 1 && list[0].era === "then").map(([id]) => spotsById.get(id)?.facilityState?.status);
  assertEqual(thenOnlyClosed.every((status) => ["closed", "temporarily-closed", "rebuilt", "demolished", "moved", "renamed"].includes(status)), true, "本物のデータ：当時の写真だけの場所は、どれも閉館・休館などの施設（今の姿の写真が無い理由がある）");
  const real = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS);
  assertEqual([real.bySpot.get("nakano-sunplaza")?.era, real.altBySpot.get("nakano-sunplaza")?.era, real.bySpot.get("tokyo-dome-city-hall")?.era, real.altBySpot.get("tokyo-dome-city-hall")?.era], ["then", "now", "then", "now"], "本物のデータ：最初は当時の姿、もう1枚は今の姿");
  const tdc = spotsById.get("tokyo-dome-city-hall");
  assertEqual([tdc?.facilityState?.status, tdc?.facilityState?.sameViewPossible, (tdc?.facilityState?.sources ?? []).every((s) => /^https:\/\//.test(s.url))], ["renamed", true, true], "本物のデータ：TOKYO DOME CITY HALL は名前が変わっただけで、今も同じ向きで撮れる（出典つき）");
  const roppongi = SEICHI_SPOT_PHOTOS.find((p) => p.spotId === "roppongi-hills");
  assertEqual([roppongi?.sceneMatch?.level, roppongi?.sceneMatch?.appearanceId], ["same-spot", "roppongi-hills--summer-station-2019"], "本物のデータ：六本木ヒルズはアリーナの公演の場所の写真");
}

async function runDetailToggleTests() {
  console.log("--- v438 場所の写真 第4回：聖地の詳細の［当時の姿］［今の姿］（本物のデータ） ---");
  setSpotPhotosForTest(null);
  const screen = setupSeichiScreenForTest({});
  const { spotBox } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    for (const spotId of ["nakano-sunplaza", "tokyo-dome-city-hall"]) {
      openSpot(spotId);
      await wait(0);
      const first = spotPhotoOf(spotId);
      const second = spotPhotoAltOf(spotId);
      const img = () => spotBox.querySelector(".seichi-spot-hero-visual .seichi-spot-photo img");
      const badge = () => spotBox.querySelector(".seichi-spot-hero-visual .seichi-spot-photo-badge")?.textContent;
      const credit = () => spotBox.querySelector("#seichi-spot-photo-credit")?.textContent ?? "";
      const chips = [...spotBox.querySelectorAll("#seichi-era-switch button")];
      assertEqual([chips.map((b) => b.textContent).join("・"), chips.find((b) => b.getAttribute("aria-pressed") === "true")?.dataset.era], ["当時の姿・今の姿", "then"], `${spotId}：詳細に［当時の姿］［今の姿］があり、最初は当時の姿`);
      assertEqual([img()?.getAttribute("src"), badge(), credit().includes(first.author)], [first.file, `${first.takenYear}年ごろの写真`, true], `${spotId}：最初の写真は当時の写真で、札は撮影の年・出典はその写真の作者`);
      chips.find((b) => b.dataset.era === "now")?.click();
      await wait(0);
      assertEqual([img()?.getAttribute("src"), badge(), credit().includes(second.author) && !credit().includes(first.author)], [second.file, "今の姿", true], `${spotId}：［今の姿］で今の写真・札・出典（作者）に入れ替わる`);
    }
  } finally {
    screen.cleanup?.();
    setSpotPhotosForTest(null);
  }
}

function runSourceRuleTests() {
  console.log("--- v438 場所の写真：元のページの点検の判定の決まり（外に出ない） ---");
  const photo = { spotId: "x", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", author: "Alice", sourceTitle: "File:A b.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:A_b.jpg" };
  const meta = (license, url, artist) => ({ LicenseShortName: { value: license }, LicenseUrl: { value: url }, Artist: { value: artist } });
  const page = (extra = {}) => ({ title: "File:A b.jpg", missing: false, categories: ["Buildings"], templates: ["Information"], imageinfo: { sha1: "aaa", timestamp: "2020-01-01T00:00:00Z", extmetadata: meta("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0", '<a href="//commons.wikimedia.org/wiki/User:Alice">Alice</a>') }, ...extra });
  assertEqual([commonsTitleOf(photo), commonsTitleOf({ sourceUrl: "https://www.flickr.com/photos/a/1/" }), commonsTitleOf({ sourceUrl: "https://commons.wikimedia.org/wiki/File:C_d.jpg" })], ["File:A b.jpg", null, "File:C d.jpg"], "点検：Commons の File: の名前を取り出す（Commons 以外は null）");
  const ok = judgeCommonsPage(photo, page());
  assertEqual([ok.errors, ok.warnings, ok.now.license], [[], [], "CC BY-SA 4.0"], "点検：問題の無いページは要対応・確かめるとも 0（作者のリンクの HTML は文字だけにして比べる）");
  assertEqual(judgeCommonsPage(photo, null).errors.length > 0 && judgeCommonsPage(photo, { missing: true }).errors[0].includes("無い"), true, "点検：ファイルが無い（削除）は要対応");
  const del = judgeCommonsPage(photo, page({ categories: ["Deletion requests September 2026"], templates: ["Delete"] }));
  assertEqual(del.errors.length, 2, "点検：削除依頼のカテゴリ・テンプレートは要対応");
  const nc = judgeCommonsPage(photo, page({ imageinfo: { sha1: "aaa", extmetadata: meta("CC BY-NC 2.0", "https://creativecommons.org/licenses/by-nc/2.0", "Alice") } }));
  assertEqual(nc.errors.some((e) => e.includes("使える種類ではない")), true, "点検：NC などアプリで使えないライセンスに変わったら要対応");
  const changed = judgeCommonsPage(photo, page(), null, { sha1: "old", timestamp: "2019-01-01T00:00:00Z", license: "CC BY-SA 4.0", artist: "Alice" });
  assertEqual([changed.errors.length, changed.warnings.some((w) => w.includes("上書き"))], [0, true], "点検：前回の記録よりファイルが上書きされたら「確かめる」");
  const fop = judgeCommonsPage(photo, page({ templates: ["NoFoP-Japan", "Personality rights"] }));
  assertEqual([fop.errors.length, fop.warnings.length], [0, 2], "点検：パノラマの自由・肖像権の印は「確かめる」");
  const otherAuthor = judgeCommonsPage({ ...photo, author: "Bob" }, page());
  const reviewed = judgeCommonsPage({ ...photo, author: "Bob" }, page(), null, { sha1: "aaa", license: "CC BY-SA 4.0", artist: "Alice" });
  assertEqual([otherAuthor.warnings.length, reviewed.warnings.length], [1, 0], "点検：作者のずれは「確かめる」。前回の記録で人が確かめた表示なら出さない");
  assertEqual(judgeCommonsPage(photo, page(), "File:New.jpg").warnings[0].includes("転送"), true, "点検：ファイルの名前が変わった（転送）は「確かめる」");
  const flickrPhoto = { spotId: "f", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" };
  assertEqual([judgeOtherPage(flickrPhoto, 404, "").errors.length, judgeOtherPage(flickrPhoto, 200, '<a href="https://creativecommons.org/licenses/by/2.0/">').warnings.length, judgeOtherPage(flickrPhoto, 200, "All rights reserved").warnings.length], [1, 0, 1], "点検（Commons 以外）：ページが無いは要対応、ライセンスの URL が見つからなければ「確かめる」（文字として探すだけ）");
  assertEqual(normalizeUrl("http://creativecommons.org/publicdomain/zero/1.0/deed.en"), "https://creativecommons.org/publicdomain/zero/1.0", "点検：ライセンスの URL の書き方の違い（http・deed.en・最後の /）は同じとみなす");
  assertEqual(summarizeResults([{ errors: ["e"], warnings: [] }, { errors: [], warnings: ["w"] }, { errors: [], warnings: [] }]), { photos: 3, error: 1, warning: 1, ok: 1 }, "点検：要約の数");
}

export async function runSeichiPhotoSourcesTests() {
  runRealDataTests();
  await runDetailToggleTests();
  runSourceRuleTests();
}
