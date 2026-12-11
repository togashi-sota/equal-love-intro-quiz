// 【2026-12-11 v445 seichi】予約制の場所の訪問の行と、Openverse のやり直しで足した写真のテスト
// 記録：C:\EqualLove-ai-lab\v445\seichi\NOTES.md
// ・予約した人しか入れない場所（visitCondition: reservation）は「一般に訪問できます」と出さない。visit の 3 つの値は変えない
// ・富山岩井コミュニティセンターは注意書きのとおり「外から見るだけ」
// ・ナルスアン島の写真は Flickr の CC BY-SA 2.0（枠を切り取った＝改変あり・2008年撮影・今の桟橋は作り直し）
// ・調査の続き：公式・放送局・会社の告知で会場を確かめた 5 か所（イベンターノートの 2017〜2019-03 と 2019 の公開放送から）。スタジオ・個別握手会の会場・宿泊施設は入れない
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { validateSeichiData, looksLikeLodging, seichiVisitLabel, SEICHI_VISIT_LABELS, SEICHI_VISIT_CONDITIONS } from "../js/seichiSchema.js";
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


// 調査の続き：足した 5 か所・登場 6
const NEW_SPOTS = {
  "kirarina-keio-kichijoji": ["2017-11-25"],
  "sakaechika-crystal-hiroba": ["2019-04-27"],
  "solaria-plaza-love-fm-studio": ["2019-04-08"],
  "tenjin-kirameki-dori-studio": ["2018-10-15", "2019-04-08"],
  "yourelm-yachiyodai": ["2018-04-30"],
};
function runResearchTests() {
  console.log("--- v445 聖地の追加調査：公開放送・イベントの会場 ---");
  const ids = Object.keys(NEW_SPOTS);
  const spots = ids.map(spotOf);
  assertEqual(spots.every(Boolean), true, "新しい 5 か所がデータにある");
  assertEqual(spots.every((spot) => spot.status === "confirmed" && spot.confirmScope === "held-at" && spot.category === "event-venue" && Number.isFinite(spot.lat)), true, "どれも確認済み（会場）・イベント会場・座標あり");
  assertEqual(spots.every((spot) => spot.sources.some((source) => ["official", "organizer"].includes(source.kind))), true, "どれも＝LOVE 公式か主催者（放送局）の告知が根拠");
  assertEqual(ids.map((id) => SEICHI_APPEARANCES.filter((item) => item.spotId === id).map((item) => item.date).sort()), Object.values(NEW_SPOTS), "登場の日付（会場の名前が公式に書いてある回だけ）");
  assertEqual(ids.flatMap((id) => SEICHI_APPEARANCES.filter((item) => item.spotId === id)).every((item) => item.status === "confirmed" && item.evidenceKind === "official-statement" && item.kind === "event"), true, "登場は確認済みの公式の告知・イベント");
  assertEqual(spots.filter((spot) => looksLikeLodging(spot)).map((spot) => spot.spotId), [], "宿泊施設に見える名前の場所は無い");
  assertEqual([spotOf("tenjin-kirameki-dori-studio").visit, spotOf("tenjin-kirameki-dori-studio").precision], ["outside-only", "area"], "サテライトスタジオ（通りに面したもの）は外から見るだけ・ピンはあたり");
  assertEqual(spots.filter((spot) => spot.precision === "area").every((spot) => spot.cautions.some((text) => text.includes("正確な位置ではありません"))), true, "ピンが『あたり』の場所は注意書きにそう書いてある");
  assertEqual(spotOf("sakaechika-crystal-hiroba").cautions.some((text) => text.includes("大同特殊鋼 Phenix スクエア")), true, "クリスタル広場は今の名前（2023-06 から）を書く");
  // 載せないと決めたもの（スタジオ・結婚式場・撮影スタジオ・会場の名前が公式に無い回）
  assertEqual(SEICHI_SPOTS.filter((spot) => /角川大映スタジオ|パラッツィーナ|たちかわ創造舎|AbemaStudio|乃木坂スクエア|TFTホール|マイドームおおさか/.test(spot.name)).map((spot) => spot.spotId), [], "撮影スタジオ・結婚式場・個別握手会の会場・都内某所の回は載せない");
  assertEqual(SEICHI_APPEARANCES.some((item) => item.spotId === "solaria-plaza-love-fm-studio" && item.date === "2019-10-21"), false, "会場の名前が公式に書いていない回（2019-10-21）は入れない");
  assertEqual(ids.every((id) => SEICHI_SEARCH_SPOTS.some((row) => row.spotId === id || row.id === id || row[0] === id)), true, "検索のまとめにも新しい場所が入っている");
  // 新しい場所の写真（Commons・検証役の確認つき）
  const photoOf = (id) => SEICHI_SPOT_PHOTOS.find((photo) => photo.spotId === id);
  assertEqual([photoOf("kirarina-keio-kichijoji")?.license, photoOf("sakaechika-crystal-hiroba")?.license], ["CC BY 4.0", "CC BY-SA 4.0"], "キラリナの屋上庭園・クリスタル広場の看板の写真（Commons）");
  assertEqual(photoOf("sakaechika-crystal-hiroba").alt.includes("大同特殊鋼 Phenix スクエア") && photoOf("sakaechika-crystal-hiroba").alt.includes("改装"), true, "看板の写真は改装のあと・今は名前が違うことを alt に書く");
  // 公開放送の会場3か所の写真（Commons・CC BY-SA 4.0・検証役の確認つき。スタジオの中・放送の場面の写真ではない）
  const broadcastPhotos = ["solaria-plaza-love-fm-studio", "tenjin-kirameki-dori-studio", "yourelm-yachiyodai"].map(photoOf);
  assertEqual(broadcastPhotos.map((photo) => [photo?.license, photo?.subject, photo?.coverage ?? null, photo?.verifiedBy]), [["CC BY-SA 4.0", "exterior", "building", "verifier"], ["CC BY-SA 4.0", "area", null, "verifier"], ["CC BY-SA 4.0", "exterior", "building", "verifier"]], "公開放送の会場の写真：ソラリアプラザ・ユアエルムは建物の外観、きらめき通りは通りの写真");
  assertEqual(photoOf("tenjin-kirameki-dori-studio").alt.includes("スタジオそのものは写っていません"), true, "きらめき通りの写真は、スタジオが写っていないことを alt に書く");
}

export async function runSeichiV445Tests() {
  runVisitTests();
  runPhotoTests();
  runResearchTests();
}
