// 【2026-12-15 v450 seichi】聖地・SNS の追加調査で足したデータと、質問AI の直しのテスト
// 記録：C:\EqualLove-ai-lab\v450\seichi\NOTES.md
// ・テレビの単発ロケの店（番組の放送記録・お店の公式発表で確かめた店）は「番組・YouTubeロケ地」。本人SNS・訪問地には入れない
// ・2025〜2026 のフェス出演（CENTRAL 2026・TIF 2025/2026・SANRIO FES 2025）はライブ・イベント。公式 TikTok のお礼は投稿のリンクとして持つ（区分は変えない）
// ・質問AI：記録に無いフェスの名前（「SANRIO FES 2025」）を、年だけで別のフェス（LuckyFes'25）の会場として答えない
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { TV_VARIETY_RECORDS } from "../js/data/tvVariety.js";
import { postsOfAppearance } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, sectionIdsOf } from "../js/seichiModel.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
const spot = (id) => SEICHI_SPOTS.find((item) => item.spotId === id);
const app = (id) => SEICHI_APPEARANCES.find((item) => item.appearanceId === id);
const entry = (id) => INDEX.entries.find((item) => item.id === id);
const ask = (question) => answerQuestion(question, { today: "2026-12-15", conversation: createQaConversation() });

const TV_SHOPS = ["shunkoen-kamata", "panda-sumibi-kushiyaki-kamata", "hokaen-kamata", "taiwan-sabou-e-one-omiya"];

function runDataTests() {
  console.log("--- v450 聖地：テレビの単発ロケの店・フェスの出演・公式 TikTok のお礼 ---");
  // テレビの単発ロケの店：確認済み・番組ロケ地・座標あり・情報源に番組の記録（kind: tv）
  assertEqual(
    TV_SHOPS.map((id) => [spot(id)?.status, spot(id)?.category, spot(id)?.precision, Number.isFinite(spot(id)?.lat), spot(id)?.sources.some((source) => source.kind === "tv")]),
    TV_SHOPS.map(() => ["confirmed", "tv-location", "facility", true, true]),
    "テレビの単発ロケの店 4か所：確認済み・番組ロケ地・座標あり・番組の記録が情報源",
  );
  assertEqual(
    TV_SHOPS.map((id) => sectionIdsOf(entry(id)).includes("media") && !sectionIdsOf(entry(id)).includes("sns")),
    TV_SHOPS.map(() => true),
    "テレビの単発ロケの店は「番組・YouTubeロケ地」に入り、「本人SNS・訪問地」には入らない",
  );
  // 蒲田の3店は野口衣織、大宮の店は齋藤樹愛羅（どの登場も tv・確認済み）
  const shopApps = SEICHI_APPEARANCES.filter((item) => TV_SHOPS.includes(item.spotId));
  assertEqual(
    shopApps.map((item) => [item.spotId, item.kind, item.status, item.memberIds.join("+"), item.date]),
    [
      ["shunkoen-kamata", "tv", "confirmed", "noguchi-iori", "2026-01-17"],
      ["panda-sumibi-kushiyaki-kamata", "tv", "confirmed", "noguchi-iori", "2026-01-17"],
      ["hokaen-kamata", "tv", "confirmed", "noguchi-iori", "2026-01-17"],
      ["taiwan-sabou-e-one-omiya", "tv", "confirmed", "saito-kiara", "2026-01-25"],
    ],
    "テレビの単発ロケの登場：蒲田の3店（最強LINEグループ旅・野口衣織）・大宮の台湾料理（つぶれない店・齋藤樹愛羅）",
  );
  // フェスの出演（既存の会場に足した登場と、新しい会場）
  assertEqual(
    [
      app("k-arena-yokohama--central-fest-2026")?.date,
      app("tokyo-idol-festival-odaiba-aomi-area--tif-2025")?.date,
      app("tokyo-idol-festival-odaiba-aomi-area--tif-2026")?.date,
      app("pacifico-yokohama-exhibition-hall--sanrio-fes-2025")?.date,
      spot("pacifico-yokohama-exhibition-hall")?.category,
      sectionIdsOf(entry("pacifico-yokohama-exhibition-hall")),
    ],
    ["2026-04-03", "2025-08-03", "2026-08-01", "2025-06-28", "event-venue", ["live"]],
    "フェスの出演：CENTRAL 2026（Kアリーナ横浜）・TIF 2025/2026・SANRIO FES 2025（パシフィコ横浜 展示ホール。ライブ・イベントの区分だけ）",
  );
  // 公式 TikTok のお礼：投稿のリンク（TikTok）として数えるが、区分は変えない（本人SNS・訪問地にしない）
  const tiktokIds = ["hitachi-seaside-park--luckyfes-2025", "yokohama-stadium--oshioshi-idol-series-2025", "k-arena-yokohama--central-fest-2026"];
  assertEqual(
    tiktokIds.map((id) => postsOfAppearance(app(id)).some((post) => post.platform === "tiktok")),
    tiktokIds.map(() => true),
    "公式 TikTok のお礼の投稿を、フェス・球場のイベントの登場の投稿のリンクに足した",
  );
  const tiktokSpots = filterSeichiEntries(INDEX, { snsPlatforms: ["tiktok"] }).map((item) => item.id);
  assertEqual(
    [tiktokSpots.includes("hitachi-seaside-park"), tiktokSpots.includes("k-arena-yokohama"), filterSeichiEntries(INDEX, { sections: ["sns"] }).some((item) => ["hitachi-seaside-park", "k-arena-yokohama", "yokohama-stadium"].includes(item.id))],
    [true, true, false],
    "［TikTok］で絞るとフェスの会場が出る。本人SNS・訪問地には出ない（v447 の決まりのまま）",
  );
  // 仙台の2日目のお礼は、すでにある投稿（1日目）を変えずに情報源に足す
  assertEqual(
    [app("xebio-arena-sendai--8th-tour")?.post?.url.endsWith("7559906182484348168"), app("xebio-arena-sendai--8th-tour")?.sources.some((source) => source.url.endsWith("7560262466324778258"))],
    [true, true],
    "仙台公演：1日目の投稿はそのまま、2日目のお礼を情報源に足した",
  );
  // 新しい場所の写真は1枚（Commons・CC BY-SA 4.0・作者と出典の記録あり）。お店の写真は無い（許諾の明確な写真が見つからない）
  const photo = SEICHI_SPOT_PHOTOS.find((item) => item.spotId === "pacifico-yokohama-exhibition-hall");
  assertEqual(
    [photo?.license, photo?.author, photo?.sourceUrl.startsWith("https://commons.wikimedia.org/wiki/File:"), TV_SHOPS.some((id) => SEICHI_SPOT_PHOTOS.some((item) => item.spotId === id))],
    ["CC BY-SA 4.0", "Project Kei", true, false],
    "写真：パシフィコ横浜 展示ホールだけ Commons の写真（作者・出典・ライセンス）。お店の写真は載せない",
  );
}

// 【第2回】残していた未調査の範囲（つぶれない店・ラヴィット・めざまし・コスられない街・TIF 2018〜2023・VMAJ）で足した場所と登場
const MORE_TV_SPOTS = [
  "bakery-restaurant-c-shibuya-mark-city", "tsutaya-bookstore-marunouchi", "toyosuna-park", "imoka-gakugeidaigaku", "cafe-512-grill-roppongi",
  "bic-camera-yurakucho", "alpen-outdoors-flagship-kashiwa", "onishi-nikuten-honten", "kamo-to-negi-eato-lumine-shinjuku",
  "rake-tokyo-butaman-eato-lumine-shinjuku", "thai-ryori-kenkyujo-ecute-akabane-minami", "yaoshichi-kitasenju", "hareruya-nishiogikubo",
  "asakusa-tsurujiro", "asakusa-kinefuku", "iriya-plus-cafe-custom-souko", "shisen-hashoku-asakusa", "asakusa-hirayama",
  "hontosaya-asakusa", "frites-bruges-asakusa", "edo-niku-kappo-sasaya-asakusa",
];

function runMoreDataTests() {
  console.log("--- v450 聖地（第2回）：テレビの単発ロケの店 21か所・TIF 2018〜2023・VMAJ ---");
  assertEqual(
    MORE_TV_SPOTS.map((id) => [spot(id)?.status, spot(id)?.category, Number.isFinite(spot(id)?.lat), sectionIdsOf(entry(id)).includes("media"), sectionIdsOf(entry(id)).includes("sns")]),
    MORE_TV_SPOTS.map(() => ["confirmed", "tv-location", true, true, false]),
    "第2回のテレビの単発ロケの店 21か所：確認済み・番組ロケ地・座標あり・「番組・YouTubeロケ地」に入り「本人SNS・訪問地」には入らない",
  );
  assertEqual(
    [spot("toyosuna-park")?.precision, MORE_TV_SPOTS.every((id) => SEICHI_APPEARANCES.some((item) => item.spotId === id && item.kind === "tv" && item.status === "confirmed"))],
    ["area", true],
    "豊砂公園は広い範囲（住所の検索が街区までのため）。21か所とも確認済みのテレビの登場がある",
  );
  assertEqual(
    SEICHI_APPEARANCES.filter((item) => item.spotId === "bic-camera-yurakucho").map((item) => item.date).sort(),
    ["2025-09-08", "2025-09-22"],
    "ビックカメラ有楽町店：ラヴィットの家電ツアー 2回（前半・後半）",
  );
  assertEqual(
    ["tif-2018", "tif-2019", "tif-2021", "tif-2022", "tif-2023"].map((key) => app(`tokyo-idol-festival-odaiba-aomi-area--${key}`)?.date),
    ["2018-08-03", "2019-08-02", "2021-10-03", "2022-08-06", "2023-08-06"],
    "TIF 2018〜2023 の出演を会場に足した（2020 はオンラインだけの開催なので足さない）",
  );
  assertEqual(
    [app("tokyo-dome--mtv-vmaj-2026")?.date, app("tokyo-idol-festival-odaiba-aomi-area--tif-2020")],
    ["2026-10-29", undefined],
    "MTV VMAJ 2026（東京ドーム）を足した。TIF 2020 は無い",
  );
  // 宿泊もできるキャンプ場は、撮影地としての公表が見つからないので入れない（本人の判断待ち）
  assertEqual(
    SEICHI_SPOTS.filter((item) => /キャンプ場|キャビンズ/.test(item.name) && item.sources?.some((source) => /loveit|ラヴィット|datazoo/.test(`${source.url} ${source.title ?? ""}`))).map((item) => item.spotId),
    [],
    "ラヴィットのキャンプ企画のキャンプ場（宿泊もできる施設）は入れていない",
  );
  const maru = SEICHI_SPOT_PHOTOS.find((item) => item.spotId === "tsutaya-bookstore-marunouchi");
  assertEqual(
    [maru?.license, maru?.author, maru?.coverage, maru?.sceneMatch, maru?.width, maru?.height],
    ["CC0", "Daderot", "building", undefined, 427, 640],
    "写真：丸ビルの外観（Commons・CC0）。店そのものではなく店が入る建物の写真（coverage: building）",
  );
}

// 【第2回のレビューの直し】REVIEW.md 3-1〜3-4 と tvVariety の日付
function runReviewFixTests() {
  console.log("--- v450 聖地（第2回のレビュー）：豊砂公園の座標・根拠・小さな店の注意書き・テレビ一覧の日付 ---");
  const park = spot("toyosuna-park");
  const mall = spot("aeon-mall-makuhari-shintoshin");
  assertEqual(
    [park?.lat, park?.lng, park?.lat === mall?.lat && park?.lng === mall?.lng],
    [35.6531, 140.0298, false],
    "豊砂公園は公園の地点（イオンモール幕張新都心とは別の座標）",
  );
  const onishiApp = app("onishi-nikuten-honten--loveit-2025-07-08");
  assertEqual(
    [onishiApp?.sources.some((source) => source.url.endsWith("/1802609/2")), /2ページ目/.test(onishiApp?.evidence ?? ""), /つるの剛士/.test(onishiApp?.evidence ?? "")],
    [true, true, false],
    "大西肉店：佐々木のロケは TVでた蔵の2ページ目（スタジオトーク）が根拠",
  );
  const eone = app("taiwan-sabou-e-one-omiya--tsuburenai-2026-01-25");
  assertEqual(
    [eone?.sources.some((source) => source.url.endsWith("/1844298/2")), eone?.sources.some((source) => source.url.includes("thetv.jp")), spot("taiwan-sabou-e-one-omiya")?.sources.some((source) => source.url.includes("thetv.jp"))],
    [true, false, false],
    "e-one：店名と齋藤樹愛羅の名前が出る TVでた蔵の回を情報源にした（店名の無い放送内容一覧は外した）",
  );
  const small = ["hareruya-nishiogikubo", "hokaen-kamata", "yaoshichi-kitasenju", "onishi-nikuten-honten", "taiwan-sabou-e-one-omiya", "shisen-hashoku-asakusa", "asakusa-tsurujiro"];
  assertEqual(
    small.map((id) => spot(id)?.cautions.some((text) => /混む時間を避け/.test(text) && /店の中での撮影やメンバーの話は控えめに/.test(text))),
    small.map(() => true),
    "小さな店に、混む時間・店の中での撮影・メンバーの話の注意を1行足した",
  );
  assertEqual(spot("shisen-hashoku-asakusa")?.visitCondition, undefined, "巴蜀：予約制は店の公式で確かめられないので visitCondition は付けない（注意書きの「予約制の情報あり」のまま）");
  const tv = TV_VARIETY_RECORDS.find((record) => record.id === "tv-2025-02-23-9658");
  assertEqual(tv?.date, "2025-03-23", "テレビ一覧：つぶれない店（公式 9658）の放送日は 2025-03-23（id は変えない。聖地の登場の日付と合う）");
}

function runQaTests() {
  console.log("--- v450 質問AI：足した聖地に答える・記録に無いフェスを別のフェスにしない ---");
  const kamata = ask("蒲田の聖地を教えて");
  assertEqual(
    [kamata.status, TV_SHOPS.slice(0, 3).every((id) => (kamata.display?.rows ?? []).some((row) => row.spotId === id))],
    ["answer", true],
    "質問AI：「蒲田の聖地」に、蒲田の3店が出る",
  );
  const sanrio = ask("SANRIO FES 2025の会場は？");
  assertEqual(String(sanrio.text ?? "").includes("LuckyFes"), false, "質問AI：「SANRIO FES 2025の会場」に、LuckyFes'25 の会場を答えない（年だけで別のフェスに決めない）");
  const lucky = ask("LuckyFes'25の会場は？");
  assertEqual([lucky.status, String(lucky.text).includes("国営ひたち海浜公園")], ["answer", true], "質問AI：LuckyFes'25 の会場は今までどおり答える");
  const rijf = ask("ROCK IN JAPAN FESTIVAL 2026の会場は？");
  assertEqual([rijf.status, String(rijf.text).includes("蘇我スポーツ公園")], ["answer", true], "質問AI：英字の名前のフェス（ROCK IN JAPAN FESTIVAL 2026）は今までどおり答える");
}

function runMoreQaTests() {
  console.log("--- v450 質問AI（第2回）：浅草の店 ---");
  const asakusa = ask("浅草の聖地を教えて");
  assertEqual(
    [asakusa.status, (asakusa.display?.rows ?? []).some((row) => ["asakusa-tsurujiro", "asakusa-kinefuku", "asakusa-hirayama"].includes(row.spotId))],
    ["answer", true],
    "質問AI：「浅草の聖地」に、コスられない街の浅草の店が出る",
  );
}

export async function runSeichiV450Tests() {
  runDataTests();
  runMoreDataTests();
  runReviewFixTests();
  runQaTests();
  runMoreQaTests();
}
