// 【2026-12-11 v445 seichi】予約制の場所の訪問の行と、Openverse のやり直しで足した写真のテスト
// 記録：C:\EqualLove-ai-lab\v445\seichi\NOTES.md
// ・予約した人しか入れない場所（visitCondition: reservation）は「一般に訪問できます」と出さない。visit の 3 つの値は変えない
// ・富山岩井コミュニティセンターは注意書きのとおり「外から見るだけ」
// ・ナルスアン島の写真は Flickr の CC BY-SA 2.0（枠を切り取った＝改変あり・2008年撮影・今の桟橋は作り直し）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { validateSeichiData, seichiVisitLabel, SEICHI_VISIT_LABELS, SEICHI_VISIT_CONDITIONS } from "../js/seichiSchema.js";
import { omakaseReasonOf } from "../js/seichiOmakase.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const RESERVATION_IDS = ["akasaka-sauna", "caohagan-island", "farmasea-garden-uraga", "first-airlines"];
const spotOf = (spotId) => SEICHI_SPOTS.find((spot) => spot.spotId === spotId);
const clone = (value) => JSON.parse(JSON.stringify(value));

function runVisitTests() {
  console.log("--- v445 聖地：予約制の場所の訪問の行 ---");
  assertEqual(validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN).errors, [], "検証のエラーが無い");
  assertEqual(SEICHI_SPOTS.filter((spot) => spot.visitCondition).map((spot) => spot.spotId).sort(), RESERVATION_IDS, "予約制の印は公式の案内で完全予約制・予約のツアーだけと確かめた 4 か所だけ");
  assertEqual(RESERVATION_IDS.every((id) => spotOf(id).visit === "ok" && spotOf(id).cautions.some((text) => /予約/.test(text))), true, "予約制の場所は visit が ok のままで、注意書きに予約のことがある");
  assertEqual(RESERVATION_IDS.map((id) => seichiVisitLabel(spotOf(id))).every((text) => text.startsWith("予約した人だけ") && !text.includes("一般に")), true, "予約制の場所の訪問の行は『予約した人だけ入れます』（一般に訪問できますと出さない）");
  assertEqual(seichiVisitLabel(spotOf("tokyo-dome")), SEICHI_VISIT_LABELS.ok, "印の無い場所の訪問の行は今までどおり");
  assertEqual(spotOf("tomiyama-iwai-community-center").visit, "outside-only", "富山岩井コミュニティセンターは注意書きのとおり外から見るだけ");
  assertEqual(seichiVisitLabel(spotOf("tomiyama-iwai-community-center")), SEICHI_VISIT_LABELS["outside-only"], "外から見るだけの場所の訪問の行");
  assertEqual(QA_SEICHI_TRAITS_TEXT.split(" ").find((row) => row.startsWith("tomiyama-iwai-community-center:")), "tomiyama-iwai-community-center:fx0", "質問AI の表も作り直してある（外から見るだけ＝x）");
  assertEqual(SEICHI_VISIT_CONDITIONS, ["reservation"], "訪問の条件の値は 1 つだけ");
  // 形の確かめ：知らない値・visit が ok でない場所・注意書きに予約が無い場所はエラー
  const base = clone(SEICHI_SPOTS);
  const broken = (change) => {
    const spots = clone(base);
    change(spots.find((spot) => spot.spotId === "first-airlines"));
    return validateSeichiData(spots, SEICHI_APPEARANCES, KNOWN).errors.filter((text) => text.includes("visitCondition") || text.includes("予約制")).length;
  };
  assertEqual([
    broken((spot) => { spot.visitCondition = "members-only"; }),
    broken((spot) => { spot.visit = "outside-only"; }),
    broken((spot) => { spot.cautions = ["住所・営業は公式で確認"]; }),
  ], [1, 1, 1], "visitCondition の形が違うとエラー（知らない値・ok 以外の場所・注意書きに予約が無い）");
  // おまかせの選んだ理由
  const reasonOf = (id, visit) => omakaseReasonOf({ spotId: id, memberIds: [], status: "confirmed", visit, entry: { spot: spotOf(id) } });
  assertEqual([reasonOf("farmasea-garden-uraga", "ok").includes("予約した人だけ入れる場所"), reasonOf("farmasea-garden-uraga", "ok").includes("一般に訪問できる"), reasonOf("tokyo-dome", "ok").includes("一般に訪問できる場所")], [true, false, true], "おまかせの理由も予約制の場所では『一般に訪問できる』と書かない");
}

function runPhotoTests() {
  console.log("--- v445 聖地の写真：Openverse のやり直し ---");
  const rows = SEICHI_SPOT_PHOTOS.filter((photo) => photo.spotId === "nalusuan-island");
  assertEqual(rows.length, 1, "ナルスアン島に写真が 1 枚");
  const row = rows[0];
  assertEqual([row.license, row.licenseUrl, row.sourceSite, row.subject, row.sceneMatch ?? null, row.verifiedBy, /^https:\/\/www\.flickr\.com\/photos\/[^/]+\/2477476373\/$/.test(row.sourceUrl)], ["CC BY-SA 2.0", "https://creativecommons.org/licenses/by-sa/2.0/", "flickr", "landmark", null, "verifier", true], "Flickr の CC BY-SA 2.0・目印の写真・場面の印なし・検証役の確認つき");
  assertEqual([row.changes.includes("切り取り"), row.alt.includes("2008年"), row.alt.includes("作り直"), /MV|場面/.test(row.alt)], [true, true, true, false], "改変（枠の切り取り）を書き、alt に撮影の年と今は作り直されたことを書く（MV の場面とは言わない）");
  // やり直しても使える写真が無かった場所（違う場所・確かめられない写真は使わない）
  const NO_PHOTO = ["kenmin-kyosai-mirai-hall", "ribisco-hitachinaka", "moegi-jonaizaka", "gatabaru-higata", "modis-shibuya", "buc-ees-texas-city", "ajirushi-hitachinaka", "shin-miura-hakata", "manos-sangenjaya", "mekarauroko-sangenjaya", "yoani-live-station", "takeshiba-new-pier-hall", "seoul-city", "south-korea", "farmasea-garden-uraga"];
  assertEqual(NO_PHOTO.filter((id) => SEICHI_SPOT_PHOTOS.some((photo) => photo.spotId === id)), [], "Openverse をやり直して使える写真が無かった 15 か所は写真なしのまま");
}

export async function runSeichiV445Tests() {
  runVisitTests();
  runPhotoTests();
}
