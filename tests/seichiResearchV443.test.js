// 【2026-12-07 v443】聖地の追加調査（公式のスペシャルプレゼント告知 8th・9th・13th、公式のお知らせ・スケジュールで確かめたフェス・公開イベントの会場）のテスト
// 記録：C:\EqualLove-ai-lab\v443\seichi-research\NOTES.md
// ・足した場所はすべて確認済み（公式の告知・スケジュール・映画の公式サイトに会場名）。座標・注意書き・根拠の URL がある
// ・宿泊施設・私生活の場所は入っていない。X の投稿のリンクは公式・主催者の投稿だけ（本文・画像は持たない）
// ・投稿の URL が無いときの1行は「確認できませんでした」（「ありません」と断定しない）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { validateSeichiData, looksLikeLodging, isFanSourceKind, postsOfAppearance, SEICHI_SECTIONS } from "../js/seichiSchema.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const NEW_SPOT_IDS = [
  "dojima-river-forum", "belluna-dome", "noevir-stadium-kobe", "glion-arena-kobe", "kyocera-dome-osaka", "iwate-apio",
  "shinjuku-wald-9", "hbg-hall-hiroshima", "nissan-global-hq-gallery", "rakuten-mobile-park-miyagi", "toyosu-pit", "tachikawa-stage-garden",
  "united-cinema-toyosu",
];
const NEW_APPEARANCES = SEICHI_APPEARANCES.filter((item) => item.appearanceId.includes("--v443-"));
const spotOf = (spotId) => SEICHI_SPOTS.find((spot) => spot.spotId === spotId);

function runDataTests() {
  console.log("--- v443 聖地の追加調査：取り込んだデータ ---");
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN);
  assertEqual(result.errors, [], "検証のエラーが無い");
  const spots = NEW_SPOT_IDS.map(spotOf);
  assertEqual(spots.every(Boolean), true, "v443 の新しい場所 13か所がデータにある");
  assertEqual(NEW_APPEARANCES.length, 16, "v443 の新しい登場は 16件（新しい場所へ 15・銀河劇場へ 1）");
  assertEqual(spots.every((spot) => spot.status === "confirmed" && spot.confirmScope === "held-at" && Number.isFinite(spot.lat) && Number.isFinite(spot.lng) && spot.cautions.length >= 2), true, "新しい場所は確認済み・座標・注意書きがある");
  assertEqual(spots.every((spot) => spot.lat > 24 && spot.lat < 46 && spot.lng > 122 && spot.lng < 146), true, "新しい場所の座標は日本の中");
  assertEqual(spots.filter((spot) => looksLikeLodging(spot)).map((spot) => spot.spotId), [], "宿泊施設に見える名前の場所は無い");
  assertEqual(NEW_APPEARANCES.every((item) => item.status === "confirmed" && item.evidenceKind === "official-statement"), true, "新しい登場は確認済み（公式の発表）");
  assertEqual(NEW_APPEARANCES.every((item) => item.sources.some((source) => source.kind === "official" && /^https:\/\/(equal-love\.jp|equal-love-movie(2025)?\.jp)\//.test(source.url))), true, "新しい登場はどれも ＝LOVE 公式（サイト・映画の公式サイト）の URL を根拠に持つ");
  assertEqual(NEW_APPEARANCES.every((item) => item.sources.every((source) => !isFanSourceKind(source.kind))), true, "新しい登場の根拠にファンのブログ・まとめは無い");
  assertEqual(NEW_APPEARANCES.every((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date)), true, "新しい登場の日付は日まで分かる");
  assertEqual(NEW_APPEARANCES.every((item) => !/v44\d|担当|取りまとめ|調査中/.test(`${item.evidence}${item.scene}`)), true, "利用者に見える文に調査の内部のメモが無い");
  const posts = NEW_APPEARANCES.flatMap(postsOfAppearance);
  assertEqual([posts.length, posts.every((post) => post.platform === "x" && /^https:\/\/x\.com\/(Equal_LOVE_12|chagurock)\/status\/\d+$/.test(post.url) && !("text" in post))], [5, true], "X の投稿のリンクは5件で、＝LOVE 公式・フェスの主催者の投稿だけ（本文は持たない）");
  assertEqual(posts.every((post) => NEW_APPEARANCES.some((item) => item.sources.some((source) => source.url === post.url))), true, "投稿のリンクは根拠（sources）にも入っている");
  assertEqual(NEW_SPOT_IDS.every((id) => SEICHI_SEARCH_SPOTS.some((row) => row.spotId === id || row.id === id || row[0] === id)), true, "検索のまとめ（seichiSearchSummary）にも新しい場所が入っている");
}

function runExistingVenueTests() {
  console.log("--- v443 既存の会場に足したスペシャルプレゼントの回 ---");
  const design = SEICHI_APPEARANCES.find((item) => item.appearanceId === "design-hall-nagoya--v442-of-0005");
  assertEqual([design.date, ["2021-04-25", "2021-12-12", "2023-06-11"].every((date) => design.title.includes(date)), ["3493", "4431", "6357"].every((id) => design.sources.some((source) => source.url.endsWith(`/news/detail/${id}`)))], ["2021-04-25", true, true], "デザインホール：8th・9th・13th の名古屋公演（公式の告知）を足した");
  const yoani = SEICHI_APPEARANCES.find((item) => item.appearanceId === "yoani-live-station--v442-of-0010");
  assertEqual([yoani.title.includes("vol.14〜18"), yoani.sources.some((source) => source.url.endsWith("/news/detail/6357"))], [true, true], "代アニLIVEステーション：行こラブ会 vol.14（13th の告知）を足した");
  const ginga = SEICHI_APPEARANCES.filter((item) => item.spotId === "tennozu-ginga-theater").map((item) => item.date);
  assertEqual(ginga.includes("2021-11-28"), true, "銀河劇場：9th のスペシャルライブ（2021-11-28）を足した");
  const dojima = SEICHI_APPEARANCES.filter((item) => item.spotId === "dojima-river-forum").map((item) => item.date).sort();
  assertEqual(dojima, ["2021-04-11", "2021-11-20"], "堂島リバーフォーラム：8th・9th の大阪公演（公式の告知で会場が分かる2回だけ。2022-07-31 は公式の告知を開いていないので入れない）");
  const live = SEICHI_SECTIONS.find((section) => section.id === "live");
  assertEqual(NEW_APPEARANCES.every((item) => live.kinds.includes(item.kind)), true, "新しい登場はどれも「ライブ・イベント」の区分で絞り込める");
}

export async function runSeichiResearchV443Tests() {
  runDataTests();
  runExistingVenueTests();
}
