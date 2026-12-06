// 【2026-12-07 v441 聖地の写真の追加】
// ・台帳の形の追加（どれも省略可・古い形はそのまま読める）：
//   sourceSite（"commons"＝省略時・"flickr"）と licenseCheckedOn（Flickr のライセンスを確かめた日）、
//   coverage（"spot"＝省略時・"building"＝お店・ステージが入っている施設の全体の写真）
// ・カードの札：施設全体の写真は「施設の外観」「施設の中」「施設の写真」（その場所そのもの・場面の写真と誤解されないように）
// ・詳細の出典：元のページのサイト名（Wikimedia Commons／Flickr）・施設全体の写真であることの説明
// ・本物のデータ：画像のファイルが全部ある・事前キャッシュ（sw.js の一覧）に入れていない・施設全体の写真に sceneMatch が無い
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { normalizeSpotPhotos, spotPhotoProblems, spotPhotoElement, spotPhotoCreditElement, spotPhotoCreditText, spotPhotoCoverageBadge } from "../js/seichiPlacePhoto.js";
import { testSpotPhoto } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

// v441 で足した場所（写真の数が減っていないことを確かめる。e0fd286 の時点で 198か所）
const PHOTO_SPOTS_BEFORE_V441 = 198;

function runShapeTests() {
  console.log("--- v441 聖地の写真：台帳の形（出典のサイト・写っている範囲） ---");
  const flickr = testSpotPhoto("tokyo-dome", {
    sourceSite: "flickr",
    sourceTitle: "RXV00279",
    sourceUrl: "https://www.flickr.com/photos/zengame/35086455254/",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    licenseCheckedOn: "2026-12-07",
  });
  assertEqual(spotPhotoProblems(flickr), [], "Flickr の写真：元のページ・ライセンス・確かめた日があれば受け付ける");
  assertEqual(spotPhotoProblems({ ...flickr, licenseCheckedOn: undefined }).length, 1, "Flickr の写真：ライセンスを確かめた日が無いと出さない（後から変えられるため）");
  assertEqual(spotPhotoProblems({ ...flickr, sourceUrl: "https://commons.wikimedia.org/wiki/File:Test.jpg" }).length, 1, "Flickr の写真：元のページが Flickr の写真のページでないと出さない");
  assertEqual(spotPhotoProblems({ ...flickr, license: "CC BY-NC 2.0" }).length > 0, true, "Flickr の写真：NC などは今までどおり出さない");
  assertEqual(spotPhotoProblems(testSpotPhoto("tokyo-dome", { sourceSite: "instagram" })).length > 0, true, "知らない出典のサイトは出さない");
  assertEqual(spotPhotoProblems(testSpotPhoto("tokyo-dome", { sourceUrl: "https://www.flickr.com/photos/a/1/" })).length, 1, "sourceSite を書かない行（今までの形）は Commons だけ");
  assertEqual(
    [spotPhotoProblems(testSpotPhoto("tokyo-dome", { coverage: "building" })), spotPhotoProblems(testSpotPhoto("tokyo-dome", { coverage: "spot" })), spotPhotoProblems(testSpotPhoto("tokyo-dome", { coverage: "near" })).length],
    [[], [], 1],
    "coverage は spot・building だけ（省略は今までどおり）"
  );
  assertEqual(
    spotPhotoProblems(testSpotPhoto("tokyo-dome", { coverage: "building", sceneMatch: { appearanceId: "x--y", level: "same-spot" } })).length,
    1,
    "施設全体の写真に「場面の場所の写真」の印は付けない"
  );
  const old = normalizeSpotPhotos([testSpotPhoto("tokyo-dome"), testSpotPhoto("nippon-budokan", { coverage: "building" })]);
  assertEqual([old.bySpot.size, old.rejected.length], [2, 0], "古い形の行と新しい形の行が同じ台帳で読める");
}

function runDisplayTests() {
  console.log("--- v441 聖地の写真：札と出典 ---");
  const badgeOf = (photo, opts = {}) => spotPhotoElement(photo, opts).querySelector(".seichi-spot-photo-badge")?.textContent;
  assertEqual(
    [
      badgeOf(testSpotPhoto("x", { coverage: "building", subject: "exterior" })),
      badgeOf(testSpotPhoto("x", { coverage: "building", subject: "interior" })),
      badgeOf(testSpotPhoto("x", { coverage: "building", subject: "landmark" })),
      badgeOf(testSpotPhoto("x")),
      badgeOf(testSpotPhoto("x", { coverage: "building", alt: "閉館前の会場" })),
      badgeOf(testSpotPhoto("x", { coverage: "building" }), { badgeText: "島の写真" }),
    ],
    ["施設の外観", "施設の中", "施設の写真", "写真", "閉館前の写真", "島の写真"],
    "札：施設全体の写真は「施設の外観」など。時期の札・広い範囲の札が先（今までの優先のまま）。その場所の写真は今までどおり「写真」"
  );
  assertEqual(
    [spotPhotoCoverageBadge(testSpotPhoto("x")), spotPhotoElement(testSpotPhoto("x", { coverage: "building" })).dataset.coverage],
    ["", "building"],
    "札の判定：その場所の写真は空・施設全体の写真は data-coverage"
  );
  const flickr = testSpotPhoto("x", { sourceSite: "flickr", sourceUrl: "https://www.flickr.com/photos/a/1/", licenseCheckedOn: "2026-12-07" });
  assertEqual(
    [spotPhotoCreditText(testSpotPhoto("x")).endsWith("／Wikimedia Commons"), spotPhotoCreditText(flickr).endsWith("／Flickr")],
    [true, true],
    "短い出典：サイト名（Commons・Flickr）"
  );
  const credit = spotPhotoCreditElement(flickr).textContent;
  assertEqual([credit.includes("元のページ（Flickr）"), credit.includes("2026-12-07 に確認")], [true, true], "詳細の出典：Flickr の元のページ・ライセンスを確かめた日");
  const building = spotPhotoCreditElement(testSpotPhoto("x", { coverage: "building" })).textContent;
  assertEqual([building.includes("施設の写真です"), building.includes("場面の写真ではありません"), building.includes("元のページ（Wikimedia Commons）")], [true, true, true], "詳細の出典：施設全体の写真であることと、場面の写真ではないこと");
}

async function runRealDataTests() {
  console.log("--- v441 聖地の写真：本物のデータ ---");
  const knownSpotIds = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  const real = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS, { knownSpotIds });
  assertEqual(real.rejected, [], "本物のデータ：形に合わない行が無い（新しい行も）");
  assertEqual(real.bySpot.size >= PHOTO_SPOTS_BEFORE_V441 + 1, true, `本物のデータ：写真のある場所が増えた（${PHOTO_SPOTS_BEFORE_V441}→${real.bySpot.size}）`);
  assertEqual(SEICHI_SPOT_PHOTOS.filter((p) => p.coverage === "building").every((p) => !p.sceneMatch && ["exterior", "interior", "landmark"].includes(p.subject)), true, "本物のデータ：施設全体の写真は sceneMatch なし・外観／中の様子／目印");
  assertEqual(SEICHI_SPOT_PHOTOS.filter((p) => p.sourceSite === "flickr").every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.licenseCheckedOn)), true, "本物のデータ：Flickr の写真は、どれもライセンスを確かめた日がある");
  const noVisit = new Set(SEICHI_SPOTS.filter((s) => s.visit === "no-visit").map((s) => s.spotId));
  assertEqual(SEICHI_SPOT_PHOTOS.filter((p) => noVisit.has(p.spotId)).map((p) => p.spotId), [], "本物のデータ：訪問しない場所（学校・式場など）には写真を付けない");
  // 画像のファイルが全部ある（壊れた画像の印・代わりの絵に戻るのを防ぐ）。同じ場所（127.0.0.1）からだけ読む
  const results = await Promise.all(
    SEICHI_SPOT_PHOTOS.map((p) => fetch(p.file, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok ? null : p.file)).catch(() => p.file))
  );
  assertEqual(results.filter(Boolean), [], "本物のデータ：台帳の画像のファイルが全部ある");
  // 事前キャッシュ（起動のときに全部取る一覧）には入れない（起動・一覧が重くならないように。実行時のキャッシュだけ）
  const sw = await fetch("./sw.js", { cache: "no-store" }).then((r) => r.text());
  const shell = sw.slice(0, sw.indexOf("];", sw.indexOf("APP_SHELL_FILES")));
  assertEqual(/assets\/seichi-photos\/[^"']+\.webp/.test(shell), false, "sw.js の事前キャッシュの一覧に場所の写真を入れていない");
}

export async function runSeichiPhotosV441Tests() {
  runShapeTests();
  runDisplayTests();
  await runRealDataTests();
}
