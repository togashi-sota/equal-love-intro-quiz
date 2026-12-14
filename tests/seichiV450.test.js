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

export async function runSeichiV450Tests() {
  runDataTests();
  runQaTests();
}
