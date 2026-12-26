// 【v463 mvg11】MV ギャラリー（前の MV メモリアル）のテスト。
// データの計算（js/mvGalleryModel.js。node でも動く）と、図鑑の3つ目のタブの画面（ブラウザのときだけ）。
// 確かめること：サムネイル・見る先・再生回数が同じ動画／同じ動画が重ならない／公式 MV とほかの種類・Topic を混ぜない／
//   取れていない数を 0・未達成にしない／最近の再生記念の期間／27件の記録が残る／tab "memorial" の別名／順位・人気の並びが無い／
//   古い形（v462 の scripts が作る形・公開日の無い形・知らない項目のある形）の再生回数のファイルでも動く。
// 外へは通信しない：再生回数は試験用に作ったデータ（本物の数ではない）、サムネイルは自分のサイトの無いファイル。
import { SONGS } from "../js/data/songs.js";
import { MV_MILESTONES } from "../js/data/mvMilestones.js";
import {
  listAllOfficialVideos,
  mainMvVideoId,
  setOfficialVideoStats,
  resetOfficialVideoStats,
  OFFICIAL_VIDEO_STATS_SCHEMA,
  OFFICIAL_VIDEO_MUSIC_KINDS,
  isMusicOfficialVideo,
  officialVideoIsTopicAudio,
  officialVideoSeriesKey,
  pickOfficialVideosBySeries,
} from "../js/officialVideos.js";
import {
  MV_GALLERY_RECENT_MILESTONE_DAYS,
  MV_GALLERY_RECENT_VIDEO_DAYS,
  MV_GALLERY_RECENT_PER_SERIES,
  MV_GALLERY_RECENT_PER_SONG,
  MV_GALLERY_RECENT_VIDEO_LIMIT,
  MV_GALLERY_RECENT_TYPES,
  listRecentMusicStrip,
  listRecentVideoTypeOptions,
  recentVideoMatchesType,
  MV_GALLERY_VIEW_STEPS,
  parseMvGalleryTab,
  normalizeViewStep,
  formatApproxViewCount,
  listMvGalleryCards,
  sortMvGalleryCards,
  filterMvGalleryCards,
  listMvGalleryFilterOptions,
  parseMvGalleryFilterValue,
  listRecentOfficialVideos,
  officialVideoDatesFromStats,
  listRecentMvMilestones,
  listPastMvMilestones,
  describeMvGalleryViewCounts,
  listTodayMvPool,
  todayMvCycleOrder,
  pickTodaysMv,
  TODAY_MV_SCHEDULE_BASE,
  TODAY_MV_BASE_POOL_SIZE,
  listMvAnniversaries,
  mvLedgerPublishedOn,
  describeTodayMvs,
  gallerySongRole,
} from "../js/mvGalleryModel.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { buildOtdIndex, eventsOnDayFromIndex } from "../js/onThisDay.js";
import { collectOtdEvents } from "../js/onThisDayData.js";
import { assertEqual } from "./test-utils.js";
import { resetYoutubeConsentMemoryForTest, saveYoutubeConsent, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE } from "../js/youtubeConsentState.js";

// 【v467】YouTube の同意をテストの間だけ切り替える（ブラウザでは端末の印を、node ではメモリーの印を使う。終わったら元に戻す）
const savedConsent = globalThis.localStorage ? globalThis.localStorage.getItem(YOUTUBE_CONSENT_KEY) : null;
function setConsentForTest(on) {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (storage) {
    if (on) storage.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
    else if (savedConsent === null || !on) storage.removeItem(YOUTUBE_CONSENT_KEY);
  } else if (on) saveYoutubeConsent(null);
}
function restoreConsentForTest() {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (!storage) return;
  if (savedConsent === null) storage.removeItem(YOUTUBE_CONSENT_KEY);
  else storage.setItem(YOUTUBE_CONSENT_KEY, savedConsent);
}

const NOW = new Date("2026-12-24T03:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const MAIN_MV_IDS = SONGS.map((song) => mainMvVideoId(song.id)).filter(Boolean);

// 試験用の再生回数のファイル（v462 の scripts/youtube/videoStatsCore.mjs が作る形：viewCount・fetchedAt・publishedOn）。
// 数は動画ごとに違う作りもの（動画 ID の並びの番号から作る）。skip に入れた動画は「取れていない」
// 【v465】dates：動画 ID → 公開日（"YYYY-MM-DD"）。渡した動画だけ公開日を差しかえる（最近の列の試験に使う）
function fakeStats({ fetchedAt = new Date(NOW.getTime() - 2 * 60 * 60 * 1000), skip = [], withPublished = true, extra = null, unavailable = [], dates = null } = {}) {
  const videos = {};
  listAllOfficialVideos().forEach((video, index) => {
    if (skip.includes(video.id) || unavailable.includes(video.id)) return;
    const published = dates?.[video.id] ?? new Date(Date.UTC(2017, 8, 6) + index * 11 * DAY).toISOString().slice(0, 10);
    videos[video.id] = {
      viewCount: String(1_000_000 + index * 487_919),
      fetchedAt: fetchedAt.toISOString(),
      ...(withPublished ? { publishedOn: published } : {}),
      ...(extra ?? {}),
    };
  });
  return {
    schema: OFFICIAL_VIDEO_STATS_SCHEMA,
    source: "youtube-data-api-v3",
    fetchedAt: fetchedAt.toISOString(),
    expiresAt: new Date(fetchedAt.getTime() + 30 * DAY).toISOString(),
    videos,
    unavailable: unavailable.map((id) => ({ id, since: fetchedAt.toISOString() })),
  };
}

function testCards() {
  resetOfficialVideoStats();
  const cards = listMvGalleryCards({ now: NOW });
  assertEqual(cards.length, MAIN_MV_IDS.length, `すべての MV：公式 MV の本編の数だけ（${MAIN_MV_IDS.length}本）`);
  assertEqual(new Set(cards.map((card) => card.videoId)).size, cards.length, "すべての MV：同じ動画が重ならない");
  assertEqual(new Set(cards.map((card) => card.songId)).size, cards.length, "すべての MV：1曲1本");
  assertEqual(cards.every((card) => card.videoId === mainMvVideoId(card.songId)), true, "すべての MV：カードの動画はその曲の公式 MV");
  assertEqual(cards.every((card) => card.thumbnailUrl.includes(`/vi/${card.videoId}/`) && card.watchUrl.endsWith(`v=${card.videoId}`)), true, "すべての MV：サムネイルと見る先が同じ動画");
  const notMv = SONGS.filter((song) => song.youtubeKind).map((song) => song.id);
  assertEqual(notMv.length > 0 && cards.every((card) => !notMv.includes(card.songId)), true, "すべての MV：振り付け動画・ライブ映像・Topic の音源の曲は入れない（公式 MV として扱わない）");
  const byId = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
  assertEqual(cards.every((card) => byId.get(card.videoId)?.isMainMv && byId.get(card.videoId)?.channel === "equallove"), true, "すべての MV：どれも＝LOVE 公式チャンネルの本編の MV（Topic を混ぜない）");
  assertEqual(cards.every((card) => card.views === null && card.viewsText === null), true, "すべての MV：再生回数を読む前は数を出さない（0 にしない）");
  assertEqual(cards.every((card) => /^\d{4}-\d{2}-\d{2}$/.test(card.publishedOn ?? "")), true, "すべての MV：公開日（自動の取得が無いときは MV の台帳の日）");
  const dates = cards.map((card) => card.publishedOn);
  assertEqual(dates.every((date, index) => index === 0 || dates[index - 1] >= date), true, "並び：既定は公開日の新しい順");
  const oldest = sortMvGalleryCards(cards, "oldest").map((card) => card.publishedOn);
  assertEqual(oldest.every((date, index) => index === 0 || oldest[index - 1] <= date), true, "並び：古い順も選べる");
  // 種類の分け方：表題曲＋カップリング＋アルバムの曲＋配信限定＝全部（取りこぼし・重なりなし）
  const roles = {};
  cards.forEach((card) => (roles[card.role] = (roles[card.role] ?? 0) + 1));
  assertEqual((roles.title ?? 0) + (roles.coupling ?? 0) + (roles.album ?? 0) + (roles.digital ?? 0), cards.length, "絞り込み：表題曲・カップリング・アルバム・配信限定で全部");
  assertEqual(filterMvGalleryCards(cards, { type: "title" }).cards.every((card) => SONGS.find((s) => s.id === card.songId).category === "表題曲"), true, "絞り込み：表題曲");
  assertEqual(filterMvGalleryCards(cards, { type: "coupling" }).cards.every((card) => card.workId.startsWith("single-")), true, "絞り込み：カップリングはシングルの曲");
  assertEqual(filterMvGalleryCards(cards, { type: "work", workId: "single-18" }).cards.map((card) => card.songId).sort(), ["chotokkyu-tousouchu", "koibito-ijou-suki-miman", "tokubechu-shite"].sort(), "絞り込み：作品（18th）");
  assertEqual(filterMvGalleryCards(cards, { type: "favorite" }, { favoriteSongIds: ["shukipi", "no-such-song"] }).cards.map((card) => card.songId), ["shukipi"], "絞り込み：お気に入り曲（アプリのお気に入りの曲 ID）");
  const recent = filterMvGalleryCards(cards, { type: "recent" }, { now: NOW }).cards;
  assertEqual(recent.every((card) => NOW.getTime() - Date.parse(card.publishedOn) <= 366 * DAY), true, "絞り込み：最近1年に公開");
  assertEqual(parseMvGalleryFilterValue("views:10000000"), { type: "views", minViews: 10000000 }, "選ぶ欄：再生回数の値");
  assertEqual(parseMvGalleryFilterValue("work:single-21"), { type: "work", workId: "single-21" }, "選ぶ欄：作品の値");
  assertEqual(parseMvGalleryFilterValue("rank"), { type: "all" }, "選ぶ欄：知らない値は「すべて」");
  const options = listMvGalleryFilterOptions(cards, { now: NOW });
  assertEqual(options.some((option) => /人気|ランキング|順位|位$/.test(option.label)), false, "選ぶ欄：人気・順位の選択肢は無い");
  assertEqual(options.filter((option) => option.group === "views").map((option) => option.label), ["100万回以上", "500万回以上", "1,000万回以上", "2,000万回以上", "3,000万回以上"], "選ぶ欄：再生回数の節目（実際の分布から決めた5つ）");
}

function testViewCounts() {
  // v462 の scripts が作る形（status などの新しい項目は無い）
  const skip = MAIN_MV_IDS.slice(0, 3);
  const data = fakeStats({ skip });
  setOfficialVideoStats(data, { now: NOW });
  const cards = listMvGalleryCards({ now: NOW });
  const withCount = cards.filter((card) => card.views);
  assertEqual(withCount.length, cards.length - skip.length, "再生回数：取れた MV だけ数がある");
  assertEqual(withCount.every((card) => card.views.count === Number(data.videos[card.videoId].viewCount)), true, "再生回数：カードの数はその動画（同じ動画 ID）の数");
  assertEqual(cards.filter((card) => skip.includes(card.videoId)).every((card) => card.views === null && card.viewsText === null), true, "再生回数：取れていない MV は数を出さない（0 にしない）");
  assertEqual(withCount.every((card) => /^約[\d,]+万回$|^約[\d,]+億([\d,]+万)?回$/.test(card.viewsText)), true, "再生回数：カードは「約○万回」");
  const views10m = filterMvGalleryCards(cards, { type: "views", minViews: 10_000_000 });
  assertEqual(views10m.cards.every((card) => card.views && card.views.count >= 10_000_000), true, "1,000万回以上：取れた数で絞る");
  assertEqual(views10m.excludedNoCount, skip.length, "1,000万回以上：取れていない MV は「含めていない」と数える（未達成にしない）");
  assertEqual(views10m.cards.some((card) => skip.includes(card.videoId)), false, "1,000万回以上：取れていない MV は入れない");
  // 並びに再生回数を使わない：数を逆にしても並びは同じ
  const reversed = fakeStats({ skip });
  const ids = Object.keys(reversed.videos);
  const counts = ids.map((id) => reversed.videos[id].viewCount).reverse();
  ids.forEach((id, index) => (reversed.videos[id].viewCount = counts[index]));
  setOfficialVideoStats(reversed, { now: NOW });
  assertEqual(listMvGalleryCards({ now: NOW }).map((card) => card.songId), cards.map((card) => card.songId), "並び：再生回数で変わらない（順位・人気順にしない）");
  // 数の1行（ギャラリーの上に1回だけ）
  setOfficialVideoStats(data, { now: NOW });
  assertEqual(describeMvGalleryViewCounts(cards, { now: NOW }).text.includes("時点・YouTube"), true, "数の1行：取得の日時と YouTube");
  // 古い（3日を過ぎた）：日時を添えて「最新の数ではありません」
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(NOW.getTime() - 4 * DAY) }), { now: NOW });
  const staleCards = listMvGalleryCards({ now: NOW });
  assertEqual(staleCards.every((card) => card.views?.stale === true), true, "古い数：カードに古い印");
  assertEqual(describeMvGalleryViewCounts(staleCards, { now: NOW }), { status: "stale", missing: 0, text: describeMvGalleryViewCounts(staleCards, { now: NOW }).text }, "古い数：1行は stale");
  assertEqual(describeMvGalleryViewCounts(staleCards, { now: NOW }).text.includes("最新の数ではありません"), true, "古い数：「最新の数ではありません」");
  // 30日を過ぎた：出さない
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(NOW.getTime() - 31 * DAY) }), { now: NOW });
  assertEqual(listMvGalleryCards({ now: NOW }).every((card) => card.views === null), true, "30日を過ぎた数：出さない");
  // 古い形：公開日の無いファイル（v460 の形）・知らない項目のあるファイル（mvui11 が足す status など）
  setOfficialVideoStats(fakeStats({ withPublished: false }), { now: NOW });
  assertEqual(listMvGalleryCards({ now: NOW }).every((card) => card.views && card.publishedOn), true, "古い形：公開日の無いファイルでも数は出る（公開日は MV の台帳）");
  assertEqual(listRecentOfficialVideos({ now: NOW }).every((video) => video.isMainMv), true, "古い形：公開日の無いファイルでは、最近公開は MV だけ（日の分からない動画を出さない）");
  setOfficialVideoStats(fakeStats({ extra: { status: "ok", reusedFrom: "2026-12-20T00:00:00Z" } }), { now: NOW });
  assertEqual(listMvGalleryCards({ now: NOW }).every((card) => card.views), true, "新しい形：知らない項目があっても動く（あれば使う・無ければ今まで通り）");
  // 見られない動画
  setOfficialVideoStats(fakeStats({ unavailable: [MAIN_MV_IDS[0]] }), { now: NOW });
  const gone = listMvGalleryCards({ now: NOW }).find((card) => card.videoId === MAIN_MV_IDS[0]);
  assertEqual([gone.views, gone.unavailable], [null, true], "見られない動画：数を出さず、印を付ける");
  assertEqual(listRecentOfficialVideos({ now: NOW }).some((video) => video.videoId === MAIN_MV_IDS[0]), false, "見られない動画：最近公開に出さない");
  resetOfficialVideoStats();
}

function testRecentVideos() {
  resetOfficialVideoStats();
  assertEqual(officialVideoDatesFromStats(), false, "最近公開：再生回数のファイルを読む前は、公開日は MV の台帳だけ");
  assertEqual(listRecentOfficialVideos({ now: NOW }).every((video) => video.isMainMv), true, "最近公開：読む前は MV 本編だけ");
  setOfficialVideoStats(fakeStats(), { now: NOW });
  assertEqual(officialVideoDatesFromStats(), true, "最近公開：読めたら全部の種類");
  const all = listRecentOfficialVideos({ now: NOW });
  const total = listAllOfficialVideos().filter((video) => video.channel !== "topic").length;
  assertEqual(all.length, total, `最近公開：登録の公式動画を全部（Topic の音源を除く ${total}本）`);
  assertEqual(new Set(all.map((video) => video.videoId)).size, all.length, "最近公開：同じ動画が重ならない");
  assertEqual(all.every((video, index) => index === 0 || all[index - 1].publishedOn >= video.publishedOn), true, "最近公開：公開日の新しい順");
  assertEqual(all.some((video) => listAllOfficialVideos().find((v) => v.id === video.videoId).channel === "topic"), false, "最近公開：Topic の音源は入れない");
  assertEqual(new Set(all.map((video) => video.kind)).size >= 6, true, "最近公開：MV・ダンス・ライブ・公演・歌唱・メイキングなど全部の種類");
  assertEqual(all.every((video) => video.thumbnailUrl.includes(`/vi/${video.videoId}/`) && video.watchUrl.endsWith(`v=${video.videoId}`)), true, "最近公開：サムネイルと見る先が同じ動画");
  assertEqual(all.filter((video) => video.songIds.length).every((video) => video.target.songId === video.songIds[0] && video.target.focusVideoId === video.videoId), true, "最近公開：曲のある動画は、曲のページのその動画へ");
  const digest = all.find((video) => video.kind === "concert" && !video.songIds.length);
  assertEqual(digest.target, { tab: "shows", focusVideoId: digest.videoId }, "最近公開：曲の無い公演の映像は、公演から探すのその動画へ");
  const making = all.find((video) => video.kind === "making" && !video.songIds.length);
  assertEqual(making ? making.target.url.endsWith(`v=${making.videoId}`) : true, true, "最近公開：曲にも公演の一覧にもつながない動画は YouTube へ");
  assertEqual(listRecentOfficialVideos({ limit: 8, now: NOW }).length, 8, "最近公開：最初は数件（limit）");
  assertEqual(listRecentOfficialVideos({ kinds: ["live", "concert"], now: NOW }).every((video) => ["live", "concert"].includes(video.kind)), true, "最近公開：種類で絞れる（質問AI の「最近のライブ映像」）");
  assertEqual(listRecentOfficialVideos({ mainMvOnly: true, now: NOW }).every((video) => video.isMainMv), true, "最近公開：MV 本編だけにできる");
  resetOfficialVideoStats();
}

// ---- 【v465 gal12】最初の列（音楽の動画・公開から1年以内・同じ企画は2本まで）と［すべて見る］の種類 ----
const ALL_VIDEOS = listAllOfficialVideos();
const VIDEO_BY_ID = new Map(ALL_VIDEOS.map((video) => [video.id, video]));
// 「それでは聴いてください」のトーク（今は variant "soredewa"。info12 が種類 talk を足したあとは kind "talk" でも見つける）
const SOREDEWA_IDS = ALL_VIDEOS.filter((video) => video.variant === "soredewa" || video.kind === "talk").map((video) => video.id);
const TOPIC_IDS = ALL_VIDEOS.filter(officialVideoIsTopicAudio).map((video) => video.id);
// 音楽の動画の種類（テストの側でも、入れる種類を並べて書く。種類が増えても〈例：トーク talk〉ここに無いものは音楽ではない）
const MUSIC_KIND_SPEC = ["mv", "dance-practice", "dance", "live", "concert", "singing", "acoustic", "making"];
// 「そのほか」＝音楽の種類に入らず、Topic の音源でもないもの（今は kind "other"。info の係が足す talk もここに入る）
const OTHER_IDS = ALL_VIDEOS.filter((video) => !MUSIC_KIND_SPEC.includes(video.kind) && !officialVideoIsTopicAudio(video)).map((video) => video.id);
const KOI = "koi-hajimemashita";
const KOI_MV = mainMvVideoId(KOI);
// 同じ曲の一連の動画（MV の別バージョン・ダンス・Dance Practice・メイキング。ライブ映像は公演のまとまりなので除く）
const KOI_SPINOFFS = ALL_VIDEOS.filter((video) => video.songIds[0] === KOI && !video.isMainMv && isMusicOfficialVideo(video) && !["live", "concert"].includes(video.kind)).map((video) => video.id);
const AR2025_IDS = ALL_VIDEOS.filter((video) => video.show === "ar2025" && video.kind === "live").map((video) => video.id);

// now の日本時間の今日から days 日前の "YYYY-MM-DD"
function ymdBefore(now, days) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000 - days * DAY).toISOString().slice(0, 10);
}
// 最近の列の試験の公開日（作ったデータ）：トークと音源をいちばん新しくして、列から外れることを確かめる。
// 恋はじの一連の動画は新しく、その公式 MV だけ古い（MV を先に選ぶか）。アリーナツアー2025 のライブ映像を毎日1曲ずつ（同じ公演は2本まで）。ほかは全部 2018年
function recentDates(now) {
  const dates = {};
  ALL_VIDEOS.forEach((video) => (dates[video.id] = "2018-01-01"));
  SOREDEWA_IDS.forEach((id, index) => (dates[id] = ymdBefore(now, 1 + (index % 3))));
  TOPIC_IDS.forEach((id) => (dates[id] = ymdBefore(now, 2)));
  KOI_SPINOFFS.forEach((id, index) => (dates[id] = ymdBefore(now, 10 + index)));
  dates[KOI_MV] = ymdBefore(now, 100);
  AR2025_IDS.forEach((id, index) => (dates[id] = ymdBefore(now, 30 + index)));
  return dates;
}
// 期間内に音楽の動画が無い日付（作ったデータ）：トークだけ新しい。いちばん新しい音楽の動画は latestId（2019年）
function noRecentMusicDates(now, latestId) {
  const dates = {};
  ALL_VIDEOS.forEach((video) => (dates[video.id] = "2018-01-01"));
  SOREDEWA_IDS.forEach((id) => (dates[id] = ymdBefore(now, 1)));
  dates[latestId] = "2019-05-05";
  return dates;
}
// 作った再生記念（テスト用の架空の発表。公式の記録 js/data/mvMilestones.js には入れない）
function fakeMilestone(now, daysAgo) {
  return Object.freeze({
    songId: "tokubechu-shite",
    videoId: mainMvVideoId("tokubechu-shite"),
    kind: "mv",
    views: 100_000_000,
    announcedOn: ymdBefore(now, daysAgo),
    source: Object.freeze({ type: "test", label: "テスト用の架空の発表", url: "https://example.com/mv-gallery-test" }),
  });
}

function testMusicKinds() {
  assertEqual([MV_GALLERY_RECENT_VIDEO_DAYS, MV_GALLERY_RECENT_PER_SERIES, MV_GALLERY_RECENT_VIDEO_LIMIT], [365, 2, 8], "v465 最初の列：期間 365日（質問AI と同じ）・同じ企画は2本まで・8本まで");
  assertEqual([...OFFICIAL_VIDEO_MUSIC_KINDS].sort(), ["acoustic", "concert", "dance", "dance-practice", "live", "making", "mv", "singing"], "v465 音楽の動画の種類：MV・ライブ・公演・Dance Practice・ダンス・歌唱・アコースティック・メイキング");
  assertEqual(ALL_VIDEOS.filter((video) => !officialVideoIsTopicAudio(video) && MUSIC_KIND_SPEC.includes(video.kind)).every(isMusicOfficialVideo), true, "v465 音楽の動画：MV（別バージョンも）・ライブ映像・ダンス映像・メイキングなどは全部入る");
  assertEqual(ALL_VIDEOS.filter((video) => !MUSIC_KIND_SPEC.includes(video.kind)).some(isMusicOfficialVideo), false, "v465 音楽の動画：音楽の種類に無い種類の動画は、1本も入らない");
  // 入れる種類を並べる形か：知らない種類（あとで足す talk、今の other、まだ無い種類）は、最初の列にも「音楽の動画」にも入らず、「そのほか」で見られる
  const unknownKinds = [
    { id: "gal12-talk", songIds: [KOI], kind: "talk", variant: "soredewa" },
    { id: "gal12-other", songIds: [KOI], kind: "other" },
    { id: "gal12-new", songIds: [KOI], kind: "brand-new-kind" },
    { id: "gal12-nokind", songIds: [KOI] },
  ];
  assertEqual(unknownKinds.map(isMusicOfficialVideo), [false, false, false, false], "v465 音楽の動画：知らない種類（talk・other・新しい種類・種類なし）は入らない");
  assertEqual(unknownKinds.map((video) => recentVideoMatchesType(video, "music")), [false, false, false, false], "v465［すべて見る］「音楽の動画」：知らない種類は入らない");
  assertEqual(unknownKinds.map((video) => recentVideoMatchesType(video, "other")), [true, true, true, true], "v465［すべて見る］：知らない種類は「そのほか（トークなど）」で見られる");
  assertEqual(unknownKinds.map((video) => recentVideoMatchesType(video, "all")), [true, true, true, true], "v465［すべて見る］：知らない種類も「すべての種類」で見られる");
  assertEqual(pickOfficialVideosBySeries([{ video: unknownKinds[0] }, { video: VIDEO_BY_ID.get(KOI_MV) }].filter((entry) => isMusicOfficialVideo(entry.video)), { perSeries: 2 }).map((entry) => entry.video.id), [KOI_MV], "v465 最初の列の選び方：トーク（talk）を入れても、列に出るのは音楽の動画だけ");
  assertEqual(SOREDEWA_IDS.length > 0 && OTHER_IDS.length >= SOREDEWA_IDS.length && OTHER_IDS.every((id) => !isMusicOfficialVideo(VIDEO_BY_ID.get(id))), true, "v465 音楽の動画：「そのほか」（それでは聴いてください・MV 解説など）は入れない");
  assertEqual(TOPIC_IDS.length > 0 && TOPIC_IDS.every((id) => !isMusicOfficialVideo(VIDEO_BY_ID.get(id))), true, "v465 音楽の動画：Topic の音源は入れない");
  const fancams = ALL_VIDEOS.filter((video) => video.variant === "fancam");
  assertEqual(fancams.length > 0 && fancams.every(isMusicOfficialVideo), true, "v465 音楽の動画：FAN CAM は入る（ダンス映像の1つ）");
  // 同じ企画のまとまり
  assertEqual(AR2025_IDS.length >= 3 && AR2025_IDS.every((id) => officialVideoSeriesKey(VIDEO_BY_ID.get(id)) === "show:ar2025"), true, "v465 同じ企画：同じ公演のライブ映像は1つのまとまり");
  assertEqual([KOI_MV, ...KOI_SPINOFFS].every((id) => officialVideoSeriesKey(VIDEO_BY_ID.get(id)) === `song:${KOI}`) && KOI_SPINOFFS.length >= 3, true, "v465 同じ企画：同じ曲の MV・別バージョン・ダンス・メイキングは1つのまとまり");
  const digest = ALL_VIDEOS.find((video) => video.scope === "digest" && video.show);
  assertEqual(officialVideoSeriesKey(digest), `show:${digest.show}`, "v465 同じ企画：曲の無い公演のダイジェストは、その公演のまとまり");
  // 選び方の単体（作った5本。渡した順＝新しい順）
  const entries = [
    { video: { id: "a1", songIds: ["s1"], kind: "dance" } },
    { video: { id: "a2", songIds: ["s1"], kind: "making" } },
    { video: { id: "b1", songIds: ["s2"], kind: "mv", isMainMv: true } },
    { video: { id: "a3", songIds: ["s1"], kind: "dance-practice" } },
    { video: { id: "a0", songIds: ["s1"], kind: "mv", isMainMv: true } },
  ];
  assertEqual(pickOfficialVideosBySeries(entries, { perSeries: 2 }).map((entry) => entry.video.id), ["a1", "b1", "a0"], "v465 選び方：同じ企画は2本まで。公式 MV の本編を先に選び、残りは新しい順。並びは新しい順のまま");
  assertEqual(pickOfficialVideosBySeries(entries, { perSeries: 2, limit: 2 }).map((entry) => entry.video.id), ["a1", "b1"], "v465 選び方：limit で先頭から");
  assertEqual(pickOfficialVideosBySeries(entries, { perSeries: 1 }).map((entry) => entry.video.id), ["b1", "a0"], "v465 選び方：1本までなら MV の本編");
  // 【v465 取りまとめ】企画が違っても同じ曲は perSong 本まで（公式 MV の本編を先に選ぶ）
  const crossShow = [
    { video: { id: "L1", songIds: ["s1"], kind: "live", show: "x" } },
    { video: { id: "M1", songIds: ["s1"], kind: "making" } },
    { video: { id: "B1", songIds: ["s2"], kind: "mv", isMainMv: true } },
    { video: { id: "V1", songIds: ["s1"], kind: "mv", isMainMv: true } },
    { video: { id: "L2", songIds: ["s3"], kind: "live", show: "x" } },
    { video: { id: "L3", songIds: ["s4"], kind: "live", show: "x" } },
  ];
  assertEqual(pickOfficialVideosBySeries(crossShow, { perSeries: 2 }).map((entry) => entry.video.id), ["L1", "M1", "B1", "V1", "L2"], "v465 選び方：perSong を渡さなければ、同じ曲が企画をまたいで3本並ぶこともある（前のまま）");
  assertEqual(pickOfficialVideosBySeries(crossShow, { perSeries: 2, perSong: 2 }).map((entry) => entry.video.id), ["L1", "B1", "V1", "L2"], "v465 選び方：perSong 2 なら同じ曲は2本まで。MV の本編を残し、残りは新しい順（メイキングが外れる）");
  assertEqual(MV_GALLERY_RECENT_PER_SONG, 2, "v465 最初の列：企画が違っても同じ曲は2本まで");
}

function testRecentMusicStrip() {
  setOfficialVideoStats(fakeStats({ dates: recentDates(NOW) }), { now: NOW });
  const strip = listRecentMusicStrip({ now: NOW });
  assertEqual(strip.videos.length > 0 && strip.videos.length <= MV_GALLERY_RECENT_VIDEO_LIMIT, true, "v465 最初の列：8本まで");
  assertEqual(strip.videos.every((video) => video.isMusic && !video.isTopicAudio && MUSIC_KIND_SPEC.includes(video.kind)), true, "v465 最初の列：トーク・Topic の音源は、いちばん新しくても出さない（音楽の種類だけ）");
  const series = {};
  strip.videos.forEach((video) => (series[video.seriesKey] = (series[video.seriesKey] ?? 0) + 1));
  assertEqual(Object.values(series).every((count) => count <= MV_GALLERY_RECENT_PER_SERIES), true, "v465 最初の列：同じ企画は2本まで");
  assertEqual([series[`song:${KOI}`], series["show:ar2025"]], [2, 2], "v465 最初の列：同じ曲の一連の動画・同じ公演の映像は2本ずつ");
  assertEqual(strip.videos.map((video) => video.videoId), [KOI_SPINOFFS[0], AR2025_IDS[0], AR2025_IDS[1], KOI_MV], "v465 最初の列：決まりどおり（曲の新しい1本＋公式 MV、公演の新しい2本。並びは公開日の新しい順）");
  assertEqual(strip.videos.every((video, index) => index === 0 || strip.videos[index - 1].publishedOn >= video.publishedOn), true, "v465 最初の列：公開日の新しい順");
  assertEqual([strip.inWindow, strip.hiddenOtherCount, strip.hiddenAudioCount], [KOI_SPINOFFS.length + 1 + AR2025_IDS.length, SOREDEWA_IDS.length, TOPIC_IDS.length], "v465 最初の列：期間内の音楽の動画の数・外したトークと音源の数");
  // 並びに再生回数を使わない：数を逆にしても同じ
  const reversed = fakeStats({ dates: recentDates(NOW) });
  const ids = Object.keys(reversed.videos);
  const counts = ids.map((id) => reversed.videos[id].viewCount).reverse();
  ids.forEach((id, index) => (reversed.videos[id].viewCount = counts[index]));
  setOfficialVideoStats(reversed, { now: NOW });
  assertEqual(listRecentMusicStrip({ now: NOW }).videos.map((video) => video.videoId), strip.videos.map((video) => video.videoId), "v465 最初の列：再生回数で並びが変わらない（人気順にしない）");
  // 期間の境目：公開から365日目までは入り、366日目からは入れない。未来の日（取得のずれ）も入れない
  const edgeIn = ALL_VIDEOS.find((video) => video.kind === "dance-practice" && video.songIds[0] !== KOI);
  const edgeOut = ALL_VIDEOS.find((video) => video.kind === "making" && ![KOI, edgeIn.songIds[0]].includes(video.songIds[0]) && video.songIds.length);
  const future = ALL_VIDEOS.find((video) => video.kind === "dance" && ![KOI, edgeIn.songIds[0], edgeOut.songIds[0]].includes(video.songIds[0]) && video.songIds.length);
  setOfficialVideoStats(fakeStats({ dates: { ...recentDates(NOW), [edgeIn.id]: ymdBefore(NOW, MV_GALLERY_RECENT_VIDEO_DAYS), [edgeOut.id]: ymdBefore(NOW, MV_GALLERY_RECENT_VIDEO_DAYS + 1), [future.id]: ymdBefore(NOW, -3) } }), { now: NOW });
  const edge = listRecentMusicStrip({ now: NOW, limit: 99 }).videos.map((video) => video.videoId);
  assertEqual([edge.includes(edgeIn.id), edge.includes(edgeOut.id), edge.includes(future.id)], [true, false, false], "v465 最初の列：365日目までは入り、366日目と未来の日は入れない（古い動画を最近に見せない）");
  // 期間内に音楽の動画が無い：列は空。いちばん新しい音楽の動画（期間の外）を案内に使う
  setOfficialVideoStats(fakeStats({ dates: noRecentMusicDates(NOW, edgeIn.id) }), { now: NOW });
  const none = listRecentMusicStrip({ now: NOW });
  assertEqual([none.videos.length, none.inWindow, none.hiddenOtherCount], [0, 0, SOREDEWA_IDS.length], "v465 最初の列：期間内に音楽の動画が無ければ空（トークで埋めない・古い動画を出さない）");
  assertEqual([none.latest?.videoId, none.latest?.publishedOn], [edgeIn.id, "2019-05-05"], "v465 最初の列が空のとき：いちばん新しい音楽の動画を案内に使う");
  // 公開日を読めていない（再生回数のファイルが無い）：MV の本編だけ（台帳の日）を、同じ期間で
  resetOfficialVideoStats();
  const ledger = listRecentMusicStrip({ now: NOW });
  const ledgerAge = (video) => (Date.parse(`${ymdBefore(NOW, 0)}T00:00:00Z`) - Date.parse(`${video.publishedOn}T00:00:00Z`)) / DAY;
  assertEqual(ledger.videos.every((video) => video.isMainMv && ledgerAge(video) >= 0 && ledgerAge(video) <= MV_GALLERY_RECENT_VIDEO_DAYS), true, "v465 公開日を読めていないとき：MV の本編だけを、台帳の日で同じ期間に");
  resetOfficialVideoStats();
}

function testRecentTypes() {
  setOfficialVideoStats(fakeStats(), { now: NOW });
  const all = listRecentOfficialVideos({ type: "all", now: NOW });
  assertEqual(all.length, ALL_VIDEOS.length, `v465［すべて見る］：「すべての種類」で全部（Topic の音源・トークも。${ALL_VIDEOS.length}本。データは消さない）`);
  const list = (type) => listRecentOfficialVideos({ type, now: NOW });
  assertEqual(list("music").length + list("other").length + list("audio").length, all.length, "v465［すべて見る］：音楽の動画＋そのほか＋音源＝全部（取りこぼし・重なりなし）");
  assertEqual(list("music").every((video) => video.isMusic), true, "v465［すべて見る］：音楽の動画");
  assertEqual(list("other").map((video) => video.videoId).sort(), OTHER_IDS.slice().sort(), "v465［すべて見る］：そのほか（トーク・MV 解説など）");
  assertEqual(list("audio").map((video) => video.videoId).sort(), TOPIC_IDS.slice().sort(), "v465［すべて見る］：音源（Topic）");
  assertEqual(list("fancam").length > 0 && list("fancam").every((video) => video.variant === "fancam"), true, "v465［すべて見る］：FAN CAM");
  assertEqual(list("live").length > 0 && list("live").every((video) => ["live", "concert"].includes(video.kind)), true, "v465［すべて見る］：ライブ・公演の映像");
  assertEqual(list("mv").length > 0 && list("mv").every((video) => video.kind === "mv" && !video.isTopicAudio), true, "v465［すべて見る］：MV（別バージョンも）");
  assertEqual(MV_GALLERY_RECENT_TYPES.every((type) => list(type.value).length === ALL_VIDEOS.filter((video) => recentVideoMatchesType(video, type.value)).length), true, "v465［すべて見る］：どの種類も、判定と同じ本数");
  const options = listRecentVideoTypeOptions({ now: NOW });
  assertEqual(options.slice(0, 2).map((option) => option.value), ["music", "all"], "v465 種類の選ぶ欄：最初は音楽の動画、次にすべての種類");
  assertEqual(options.every((option) => option.count === list(option.value).length), true, "v465 種類の選ぶ欄：本数がその種類の一覧と同じ");
  assertEqual(options.some((option) => /人気|順位|ランキング|再生回数/.test(option.label)), false, "v465 種類の選ぶ欄：人気・順位・再生回数の順は無い");
  // 字の幅の目安：全角1・半角0.55。選ぶ欄（SE 320 で幅およそ 290px・16px の字）に本数の「（000）」と一緒に入る長さ
  const width = (text) => [...text].reduce((sum, char) => sum + (/[\x20-\x7e]/.test(char) ? 0.55 : 1), 0);
  assertEqual(options.every((option) => width(option.label) <= 12), true, "v465 種類の選ぶ欄：名前は短く（SE 320 でも切れない）");
  assertEqual(listRecentOfficialVideos({ now: NOW }).some((video) => video.isTopicAudio), false, "v465：type を渡さない呼び方は v463 のまま（Topic の音源を入れない）");
  resetOfficialVideoStats();
  assertEqual(listRecentVideoTypeOptions({ now: NOW }).map((option) => option.value), ["music", "all", "mv"], "v465 公開日を読めていないとき：選べるのは MV（台帳の日）だけ");
}

function testMilestonesFake() {
  const total = MV_MILESTONES.length;
  const entries = [...MV_MILESTONES, fakeMilestone(NOW, 3)];
  const recent = listRecentMvMilestones({ now: NOW, entries });
  const past = listPastMvMilestones({ now: NOW, entries });
  assertEqual([recent.length, recent[0]?.views, past.length], [1, 100_000_000, total], "v465 再生記念（作ったデータ）：最近60日の発表は最近、公式の記録はすべて過去のまま");
  assertEqual(MV_MILESTONES.length, total, "v465 再生記念：作ったデータは公式の記録に入らない（記録は変えない）");
  assertEqual(listRecentMvMilestones({ now: NOW, entries: [fakeMilestone(NOW, MV_GALLERY_RECENT_MILESTONE_DAYS + 1)] }).length, 0, "v465 再生記念（作ったデータ）：61日前の発表は最近にしない");
}

function testMilestones() {
  const total = MV_MILESTONES.length;
  const recent = listRecentMvMilestones({ now: NOW });
  const past = listPastMvMilestones({ now: NOW });
  assertEqual(recent.length + past.length, total, `再生記念：最近＋過去で、記録は全部残る（${total}件）`);
  assertEqual(total >= 27, true, "再生記念：前の MV メモリアルの27件を消していない");
  const keys = new Set([...recent, ...past].map((m) => `${m.videoId}:${m.views}`));
  assertEqual(keys.size, total, "再生記念：同じ記念が重ならない");
  assertEqual(past.every((m, index) => index === 0 || past[index - 1].announcedOn >= m.announcedOn), true, "再生記念：発表の新しい順");
  const all = [...recent, ...past];
  assertEqual(all.filter((m) => m.kind === "mv").every((m) => m.videoId === mainMvVideoId(m.songId)), true, "再生記念：MV のお祝いの動画は、その曲の公式 MV");
  const ids = new Set(listAllOfficialVideos().map((video) => video.id));
  assertEqual(all.every((m) => ids.has(m.videoId) && m.thumbnailUrl.includes(`/vi/${m.videoId}/`) && m.target.focusVideoId === m.videoId), true, "再生記念：サムネイル・行き先がお祝いの対象の動画（図鑑にある動画）");
  assertEqual(all.every((m) => /^https:\/\//.test(m.source.url)), true, "再生記念：どれにも公式の発表へのリンク");
  // 最近の期間：発表の日から60日まで。61日目からは「過去」
  const latest = [...MV_MILESTONES].sort((a, b) => b.announcedOn.localeCompare(a.announcedOn))[0];
  const at = (days) => new Date(Date.parse(`${latest.announcedOn}T12:00:00+09:00`) + days * DAY);
  assertEqual(listRecentMvMilestones({ now: at(0) }).some((m) => m.announcedOn === latest.announcedOn), true, "最近の期間：発表の日は最近");
  assertEqual(listRecentMvMilestones({ now: at(MV_GALLERY_RECENT_MILESTONE_DAYS) }).some((m) => m.announcedOn === latest.announcedOn), true, `最近の期間：${MV_GALLERY_RECENT_MILESTONE_DAYS}日目まで最近`);
  assertEqual(listRecentMvMilestones({ now: at(MV_GALLERY_RECENT_MILESTONE_DAYS + 1) }).some((m) => m.announcedOn === latest.announcedOn), false, `最近の期間：${MV_GALLERY_RECENT_MILESTONE_DAYS + 1}日目からは過去（古い発表を最近と見せない）`);
  assertEqual(listRecentMvMilestones({ now: new Date("2021-01-01T00:00:00Z") }).length, 0, "最近の期間：まだ発表の無い日には最近は無い（未来の発表を最近にしない）");
}

function testEntryArgs() {
  assertEqual(parseMvGalleryTab("memorial"), { isGallery: true, section: "milestones", minViews: null }, "入口：tab \"memorial\"（古いリンク）は再生記念");
  assertEqual(parseMvGalleryTab("gallery"), { isGallery: true, section: null, minViews: null }, "入口：tab \"gallery\"");
  assertEqual(parseMvGalleryTab("gallery", { section: "recent" }), { isGallery: true, section: "recent", minViews: null }, "入口：section \"recent\"");
  assertEqual(parseMvGalleryTab("gallery:milestones"), { isGallery: true, section: "milestones", minViews: null }, "入口：\"gallery:milestones\"（app-navigate は tab しか渡さない）");
  assertEqual(parseMvGalleryTab("gallery:views-10000000"), { isGallery: true, section: "all", minViews: 10_000_000 }, "入口：\"gallery:views-10000000\"");
  assertEqual(parseMvGalleryTab("gallery", { section: "all", minViews: 12_345_678 }), { isGallery: true, section: "all", minViews: 10_000_000 }, "入口：節目でない数は下の節目に");
  assertEqual(parseMvGalleryTab("gallery:nothing"), { isGallery: true, section: null, minViews: null }, "入口：知らない行き先はギャラリーの最初");
  assertEqual(parseMvGalleryTab("songs").isGallery, false, "入口：ほかのタブはギャラリーではない");
  assertEqual(normalizeViewStep(500), null, "入口：いちばん小さい節目より小さい数は絞り込まない");
  assertEqual(MV_GALLERY_VIEW_STEPS.every((step, index) => index === 0 || MV_GALLERY_VIEW_STEPS[index - 1] < step), true, "節目：小さい順");
  assertEqual(formatApproxViewCount(55_449_999), "約5,544万回", "言い方：約○万回（切り捨て。多く見せない）");
  assertEqual(formatApproxViewCount(123_456_789), "約1億2,345万回", "言い方：1億以上");
  assertEqual(formatApproxViewCount(9_876), "9,876回", "言い方：1万未満はそのまま");
  assertEqual([formatApproxViewCount(0), formatApproxViewCount(null), formatApproxViewCount("x")], [null, null, null], "言い方：0・無い数は出さない");
}

// ---- 【v466 mvx13】今日の MV：A 今日のおすすめ MV・B MV 公開記念日 ----
// 日本時間のその日の正午（"YYYY-MM-DD" → Date）
function jstNoon(ymd) {
  return new Date(`${ymd}T03:00:00Z`);
}
function addDays(ymd, days) {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

function testTodaysPick() {
  resetOfficialVideoStats();
  const pool = listTodayMvPool();
  const songIds = pool.map((entry) => entry.songId);
  assertEqual([pool.length, new Set(pool.map((entry) => entry.videoId)).size], [MAIN_MV_IDS.length, MAIN_MV_IDS.length], `今日のおすすめ：元は公式 MV の本編すべて（${MAIN_MV_IDS.length}本・重なり無し）`);
  assertEqual(songIds.join(), songIds.slice().sort().join(), "今日のおすすめ：元の並びは曲の ID の順（データの書き順・再生回数に左右されない）");
  const roles = new Set(pool.map((entry) => gallerySongRole(SONGS.find((song) => song.id === entry.songId))));
  assertEqual(["title", "coupling"].every((role) => roles.has(role)), true, "今日のおすすめ：表題曲もカップリング曲も元に入る（区別しない）");
  // 同じ日（日本時間）なら同じ1本。0:00・正午・23:59 で同じ。次の日の 0:00 で次の1本
  const day = "2026-12-26";
  const at = (iso) => pickTodaysMv({ now: new Date(iso) }).songId;
  const sameDay = [at("2026-12-25T15:00:00Z"), at("2026-12-26T03:00:00Z"), at("2026-12-26T14:59:59Z")];
  assertEqual(new Set(sameDay).size, 1, "今日のおすすめ：日本時間の同じ日（0:00〜23:59）は同じ1本");
  assertEqual(pickTodaysMv({ now: jstNoon(day) }).songId === pickTodaysMv({ now: jstNoon(day) }).songId, true, "今日のおすすめ：何回呼んでも同じ（開き直しても変わらない）");
  assertEqual(at("2026-12-26T15:00:00Z") === pickTodaysMv({ now: jstNoon("2026-12-27") }).songId, true, "今日のおすすめ：日本時間 0:00 で次の日の1本に変わる（端末の地域の時計に頼らない）");
  // 平等：1回り（N日）で全部の MV が1回ずつ。3回り続けて、同じ MV が2日続かない（回りの変わり目も）
  const start = pickTodaysMv({ now: jstNoon(day) });
  const cycleStart = addDays(day, -start.position);
  for (let round = 0; round < 3; round += 1) {
    const seen = new Set();
    for (let i = 0; i < pool.length; i += 1) seen.add(pickTodaysMv({ now: jstNoon(addDays(cycleStart, round * pool.length + i)) }).songId);
    assertEqual(seen.size, pool.length, `今日のおすすめ：${round + 1}回り目（${pool.length}日）で全部の MV が1回ずつ（昔の曲・カップリングも平等）`);
  }
  let repeats = 0;
  let previous = null;
  for (let i = -5; i < pool.length * 3 + 5; i += 1) {
    const id = pickTodaysMv({ now: jstNoon(addDays(cycleStart, i)) }).songId;
    if (id === previous) repeats += 1;
    previous = id;
  }
  assertEqual(repeats, 0, "今日のおすすめ：同じ MV が2日続かない（回りの変わり目も）");
  // 回りの変わり目の直し：前の回りの最後と同じ MV で始まる回りでも、最初の1本は前の回りの最後と違う（800回りを確かめる）
  let boundaryClash = 0;
  for (let cycle = 1; cycle <= 800; cycle += 1) {
    const before = todayMvCycleOrder(pool, cycle - 1);
    if (todayMvCycleOrder(pool, cycle)[0].songId === before[before.length - 1].songId) boundaryClash += 1;
  }
  assertEqual(boundaryClash, 0, "今日のおすすめ：800回りの変わり目で、前の回りの最後と同じ MV から始まらない");
  // 再生回数・公開日・見られない動画の印に左右されない（数を逆にしても、データが無くても同じ1本）
  const days = Array.from({ length: 30 }, (_, i) => addDays(day, i));
  const picksWithout = days.map((ymd) => pickTodaysMv({ now: jstNoon(ymd) }).songId);
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(jstNoon(day).getTime() - 3600 * 1000) }), { now: jstNoon(day) });
  const picksWith = days.map((ymd) => pickTodaysMv({ now: jstNoon(ymd) }).songId);
  const reversed = fakeStats({ fetchedAt: new Date(jstNoon(day).getTime() - 3600 * 1000) });
  const counts = Object.values(reversed.videos).map((entry) => entry.viewCount).reverse();
  Object.values(reversed.videos).forEach((entry, i) => (entry.viewCount = counts[i]));
  setOfficialVideoStats(reversed, { now: jstNoon(day) });
  const picksReversed = days.map((ymd) => pickTodaysMv({ now: jstNoon(ymd) }).songId);
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(jstNoon(day).getTime() - 3600 * 1000), unavailable: MAIN_MV_IDS.slice(0, 10) }), { now: jstNoon(day) });
  const picksUnavailable = days.map((ymd) => pickTodaysMv({ now: jstNoon(ymd) }).songId);
  assertEqual([picksWith, picksReversed, picksUnavailable], [picksWithout, picksWithout, picksWithout], "今日のおすすめ：再生回数（多い・少ない・無い）・見られない動画の印で選び方が変わらない");
  resetOfficialVideoStats();
  const pick = pickTodaysMv({ now: jstNoon(day) });
  assertEqual([pick.videoId === mainMvVideoId(pick.songId), pick.target.songId, pick.target.focusVideoId, pick.thumbnailUrl.includes(pick.videoId)], [true, pick.songId, pick.videoId, true], "今日のおすすめ：曲の公式 MV・押すと曲のページのその MV");
  assertEqual(pickTodaysMv({ now: jstNoon(day), pool: [] }), null, "今日のおすすめ：MV が無ければ出さない");
}

// 【v467 mvx14】今日のおすすめの回し方（一巡まで重ならない・次に出るまで MV の数の半分以上あく・新しい MV の差しこみ・日付の境目）
function testTodaysPickSchedule() {
  resetOfficialVideoStats();
  const pool = listTodayMvPool();
  const N = pool.length;
  const ids = (fromYmd, days, options = {}) => Array.from({ length: days }, (_, i) => pickTodaysMv({ now: jstNoon(addDays(fromYmd, i)), ...options }).songId);
  // 見張り：起点の時点の MV の数（昔の MV をあとから足した・MV を消したときに気づく。直し方は js/mvGalleryModel.js の【MV を足すとき】）
  assertEqual([pool.filter((entry) => !entry.joinOn).length, TODAY_MV_BASE_POOL_SIZE], [TODAY_MV_BASE_POOL_SIZE, N - pool.filter((entry) => entry.joinOn).length], `今日のおすすめ v467：起点（${TODAY_MV_SCHEDULE_BASE}）の時点の MV は ${TODAY_MV_BASE_POOL_SIZE}本（合わないときは TODAY_MV_JOIN_DATES に足した日を書く）`);
  // 起点を含む回りまでは v466 と同じ並び（公開したその日に今日のおすすめが変わらない）：起点の回りの日と、それより前の日は todayMvCycleOrder のまま
  const baseDay = Math.round(Date.parse(`${TODAY_MV_SCHEDULE_BASE}T00:00:00Z`) / DAY);
  const firstCycle = Math.floor(baseDay / N);
  const legacy = (day) => todayMvCycleOrder(pool, Math.floor(day / N))[day - Math.floor(day / N) * N].songId;
  const sample = [firstCycle * N - 400, firstCycle * N - 1, firstCycle * N, baseDay, (firstCycle + 1) * N - 1];
  assertEqual(sample.map((day) => pickTodaysMv({ now: new Date(day * DAY + 3 * 3600 * 1000) }).songId), sample.map(legacy), "今日のおすすめ v467：起点を含む回りまで（とそれより前の日）は v466 と同じ1本");
  // 一巡：起点の次の回りから 30回り、どの回りも N日で全部の MV が1回ずつ
  const nextStart = addDays("1970-01-01", (firstCycle + 1) * N);
  const longRun = ids(nextStart, N * 30);
  let fullCycles = 0;
  for (let round = 0; round < 30; round += 1) if (new Set(longRun.slice(round * N, (round + 1) * N)).size === N) fullCycles += 1;
  assertEqual(fullCycles, 30, `今日のおすすめ v467：一巡は ${N}日（30回り続けて、どの回りも全部の MV が1回ずつ）`);
  // 次に出るまでの日数：回りの変わり目でも、少なくとも MV の数の半分＋1日あく（v466 は2日のこともあった）
  const lastSeen = new Map();
  let minGap = Infinity;
  longRun.forEach((id, i) => {
    if (lastSeen.has(id)) minGap = Math.min(minGap, i - lastSeen.get(id));
    lastSeen.set(id, i);
  });
  const half = Math.floor(N / 2);
  assertEqual(minGap >= half + 1, true, `今日のおすすめ v467：同じ MV がふたたび出るまで ${half + 1}日以上（30回りで最短 ${minGap}日）`);
  let dupWindows = 0;
  for (let i = 0; i + half + 1 <= longRun.length; i += 1) if (new Set(longRun.slice(i, i + half + 1)).size < half + 1) dupWindows += 1;
  assertEqual(dupWindows, 0, `今日のおすすめ v467：どこから数えても、続く ${half + 1}日に同じ MV は出ない（回りをまたいでも）`);
  // 位置と長さ：その日が回りの何日目か・回りの長さ（ふだんは MV の数）
  const pickAtStart = pickTodaysMv({ now: jstNoon(nextStart) });
  assertEqual([pickAtStart.cycle, pickAtStart.position, pickAtStart.poolSize], [firstCycle + 1, 0, N], "今日のおすすめ v467：回りの初日は位置 0・長さは MV の数");
  // 日本時間の境目：端末の地域が違っても、同じ時刻なら同じ1本（ニューヨーク・ロンドン・ハワイの時刻の書き方で、日本時間 12月27日 0:30）
  const jst0030 = pickTodaysMv({ now: new Date("2026-12-27T00:30:00+09:00") }).songId;
  assertEqual(
    [new Date("2026-12-26T10:30:00-05:00"), new Date("2026-12-26T15:30:00Z"), new Date("2026-12-26T05:30:00-10:00")].map((now) => pickTodaysMv({ now }).songId),
    [jst0030, jst0030, jst0030],
    "今日のおすすめ v467：端末の地域（時差）に関係なく、日本時間で決まる"
  );
  assertEqual([pickTodaysMv({ now: new Date("2026-12-27T23:59:59+09:00") }).songId, pickTodaysMv({ now: new Date("2026-12-28T00:00:00+09:00") }).songId === jst0030], [jst0030, false], "今日のおすすめ v467：日本時間 23:59 までは同じ・0:00 で次の1本");
  // 年またぎ・うるう年：12月31日→1月1日、2月28日→29日→3月1日も1日ずつ進み、同じ MV が続かない（2027・2028・2100〈うるう年でない〉）
  const across = [["2027-12-30", 4], ["2028-02-27", 4], ["2100-02-27", 3], ["2029-12-31", 2]].map(([from, days]) => ids(from, days));
  assertEqual(across.map((run) => new Set(run).size === run.length), across.map(() => true), "今日のおすすめ v467：年またぎ・うるう年の2月29日・2100年の2月も1日1本で、続かない");
  // 昔と先の日付も読める（2017年・2100年）
  assertEqual([Boolean(pickTodaysMv({ now: jstNoon("2017-08-18") })?.songId), Boolean(pickTodaysMv({ now: jstNoon("2100-12-31") })?.songId)], [true, true], "今日のおすすめ v467：昔（2017年）と先（2100年）の日も1本");

  // ---- 新しい MV が増えたとき（作った元。曲のデータは変えない） ----
  const joinOn = "2027-03-10";
  const withNew = [...pool, Object.freeze({ songId: "zz-test-new-mv", videoId: "TESTNEWMV01", joinOn })].sort((a, b) => (a.songId < b.songId ? -1 : 1));
  const span = ids(nextStart, N * 4);
  const spanNew = ids(nextStart, N * 4 + 1, { pool: withNew });
  const joinIndex = Math.round((Date.parse(`${joinOn}T00:00:00Z`) - Date.parse(`${nextStart}T00:00:00Z`)) / DAY);
  const cycleOfJoin = Math.floor(joinIndex / N);
  const cycleEnd = (cycleOfJoin + 1) * N; // 差しこんだ回りは N+1日
  const firstAppear = spanNew.indexOf("zz-test-new-mv");
  assertEqual(spanNew.slice(0, joinIndex + 1).join(), span.slice(0, joinIndex + 1).join(), `今日のおすすめ v467：新しい MV を足しても、公開の日（${joinOn}）までの日は変わらない`);
  assertEqual([firstAppear > joinIndex, firstAppear <= cycleEnd, spanNew.slice(cycleOfJoin * N, cycleEnd + 1).filter((id) => id === "zz-test-new-mv").length], [true, true, 1], "今日のおすすめ v467：新しい MV は公開の次の日から、その回りの残りの日のどこかに1回だけ");
  const shifted = spanNew.slice(firstAppear + 1, cycleEnd + 1).join() === span.slice(firstAppear, cycleEnd).join();
  assertEqual([spanNew.slice(0, firstAppear).join() === span.slice(0, firstAppear).join(), shifted], [true, true], "今日のおすすめ v467：変わるのは、差しこんだ日より後のその回りの日だけ（1日ずつ後ろへ）");
  const nextCycle = spanNew.slice(cycleEnd + 1, cycleEnd + 1 + N + 1);
  assertEqual([new Set(nextCycle).size, nextCycle.includes("zz-test-new-mv")], [N + 1, true], `今日のおすすめ v467：次の回りからは ${N + 1}本で一巡（新しい MV も入る）`);
  // 台帳の公開日から回しに入れる日が決まる（起点より後の公開だけ。起点より前の公開は「起点の時点からある MV」）
  const realSong = SONGS.find((song) => mainMvVideoId(song.id) === MAIN_MV_IDS[0]);
  const ledgerOf = (publishedAt) => [{ songId: realSong.id, mv: "official", videoUrl: `https://www.youtube.com/watch?v=${MAIN_MV_IDS[0]}`, publishedAt }];
  assertEqual(
    [listTodayMvPool({ songs: [realSong], ledger: ledgerOf("2027-05-01") })[0].joinOn, listTodayMvPool({ songs: [realSong], ledger: ledgerOf("2019-05-01") })[0].joinOn, listTodayMvPool({ songs: [realSong], ledger: [] })[0].joinOn, listTodayMvPool({ songs: [realSong], ledger: [], joinDates: { [realSong.id]: "2027-06-01" } })[0].joinOn],
    ["2027-05-01", null, null, "2027-06-01"],
    "今日のおすすめ v467：回しに入れる日＝手で書いた日 → 台帳の公開日（起点より後だけ）。無ければ起点の時点からある MV"
  );
  // 記念日の日付の決まり（mvLedgerPublishedOn）を止めても、回し方は変わらない：回し方は台帳を別に読む
  assertEqual(listTodayMvPool().every((entry) => entry.joinOn === null), true, "今日のおすすめ v467：今の MV はすべて起点の時点からある MV");
}

function testMvAnniversaries() {
  resetOfficialVideoStats();
  // 台帳の公開日の読み方：年・月・日のそろった、暦にある日だけ（推測しない）
  assertEqual([mvLedgerPublishedOn({ publishedAt: "2019-10-04" }), mvLedgerPublishedOn({ publishedAt: "2023-02-29" }), mvLedgerPublishedOn({ publishedAt: "2024-02-29" }), mvLedgerPublishedOn({ publishedAt: "2020-05" }), mvLedgerPublishedOn({ publishedAt: null })], ["2019-10-04", null, "2024-02-29", null, null], "MV 公開記念日：台帳の日は年・月・日のそろった暦にある日だけ");
  // 作った台帳で：今年より前だけ・公式 MV だけ・公開日の無いものは出さない・新しい年から・2月29日は平年の2月28日に
  const song = SONGS.find((item) => mainMvVideoId(item.id));
  const other = SONGS.filter((item) => mainMvVideoId(item.id))[1];
  const url = (id) => `https://www.youtube.com/watch?v=${mainMvVideoId(id)}`;
  // 【v467】作った台帳の日は「公式 NEWS」の根拠つき（根拠の無い日は記念日に使わない決まりになったため）
  const ledger = [
    { songId: song.id, mv: "official", videoUrl: url(song.id), dateSource: "official-news", publishedAt: "2019-03-01" },
    { songId: other.id, mv: "official", videoUrl: url(other.id), dateSource: "official-news", publishedAt: "2022-03-01" },
    { songId: other.id, mv: "official", videoUrl: url(other.id), dateSource: "official-news", publishedAt: "2026-03-01" }, // 今年：記念日ではない
    { songId: song.id, mv: "unknown", videoUrl: null, dateSource: "official-news", publishedAt: "2018-03-01" }, // 公式 MV でない
    { songId: song.id, mv: "official", videoUrl: url(song.id), dateSource: "unknown", publishedAt: null }, // 公開日が無い
    { songId: "no-such-song", mv: "official", videoUrl: url(song.id), dateSource: "official-news", publishedAt: "2020-03-01" }, // 曲が無い
    { songId: song.id, mv: "official", videoUrl: url(song.id), dateSource: "official-news", publishedAt: "2024-02-29" },
  ];
  const march = listMvAnniversaries({ now: jstNoon("2026-03-01"), ledger });
  assertEqual(march.map((row) => [row.songId, row.yearsAgo, row.yearsAgoLabel]), [[other.id, 4, "4年前の今日"], [song.id, 7, "7年前の今日"]], "MV 公開記念日：去年までの公式 MV だけ・新しい年から（今年・公式でない・日の無い・曲の無いものは出さない）");
  assertEqual(march.every((row) => row.videoId === mainMvVideoId(row.songId) && row.target.focusVideoId === row.videoId && row.thumbnailUrl.includes(row.videoId)), true, "MV 公開記念日：サムネイルと行き先はその曲の MV");
  assertEqual(listMvAnniversaries({ now: jstNoon("2027-02-28"), ledger }).map((row) => [row.songId, row.yearsAgoLabel, row.leapShift]), [[song.id, "3年前の2月29日", true]], "MV 公開記念日：平年の2月28日は2月29日の公開も（「N年前の2月29日」）");
  assertEqual(listMvAnniversaries({ now: jstNoon("2028-02-28"), ledger }).length, 0, "MV 公開記念日：うるう年の2月28日には2月29日の公開を出さない（2月29日に出す）");
  assertEqual(listMvAnniversaries({ now: jstNoon("2028-02-29"), ledger }).map((row) => row.yearsAgoLabel), ["4年前の今日"], "MV 公開記念日：うるう年の2月29日");
  // 【v467 mvx14】日付の根拠（info14 の台帳の dateSource）：公式 NEWS などの独立した根拠の日 → 同意のあと・期限内の YouTube Data API の公開日 →
  //   （切り替えが true のときだけ）12/03 にページを読んだ日。同意の前・期限切れでは API の日を使わない
  const realDay = jstNoon("2026-10-04");
  const shifted = {};
  MAIN_MV_IDS.forEach((id) => (shifted[id] = "2020-10-04"));
  const pageOnly = SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official" && entry.dateSource === "youtube-page-2026-12-03");
  setConsentForTest(false);
  const noConsentBase = listMvAnniversaries({ now: realDay }).map((row) => row.songId);
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(realDay.getTime() - 3600 * 1000), dates: shifted }), { now: realDay });
  assertEqual(listMvAnniversaries({ now: realDay }).map((row) => row.songId), noConsentBase, "v467 MV 公開記念日：同意の前は YouTube API の公開日を使わない");
  setConsentForTest(true);
  const withApi = listMvAnniversaries({ now: realDay });
  assertEqual(withApi.length > noConsentBase.length && withApi.every((row) => row.publishedOn.slice(5) === "10-04"), true, `v467 MV 公開記念日：同意のあと・期限内は API の公開日も使う（作った日付で ${withApi.length}本）`);
  setOfficialVideoStats(fakeStats({ fetchedAt: new Date(realDay.getTime() - 31 * DAY), dates: shifted }), { now: realDay });
  assertEqual(listMvAnniversaries({ now: realDay }).map((row) => row.songId), noConsentBase, "v467 MV 公開記念日：取得から30日を過ぎた API の公開日は使わない");
  restoreConsentForTest();
  resetOfficialVideoStats();
  const pageEntry = pageOnly[0];
  const pageDay = jstNoon(`2030-${pageEntry.publishedAt.slice(5)}`);
  assertEqual(
    [listMvAnniversaries({ now: pageDay, ledger: [pageEntry], allowYoutubePageDates: false }).length, listMvAnniversaries({ now: pageDay, ledger: [pageEntry], allowYoutubePageDates: true }).length],
    [0, 1],
    "v467 MV 公開記念日：12/03 にページを読んだだけの日は、切り替えが true のときだけ使う（false なら使わない）"
  );
  resetOfficialVideoStats();
  // 「今日はイコラブの何の日？」の MV の公開日と、どの日も同じ（平年 2026 と うるう年 2028 の全部の日）
  const index = buildOtdIndex(collectOtdEvents({ todayIso: "2026-12-26" }));
  let mismatch = 0;
  let notInOtd = 0;
  let daysWith = 0;
  [2026, 2028].forEach((year) => {
    for (let ymd = `${year}-01-01`; ymd <= `${year}-12-31`; ymd = addDays(ymd, 1)) {
      const [, month, dayOfMonth] = ymd.split("-").map(Number);
      const otd = eventsOnDayFromIndex(index, month, dayOfMonth, { year })
        .past.filter((event) => event.sources.includes("mvLedger"))
        .map((event) => `${event.refs.songIds[0]}:${event.date}`)
        .sort();
      const gallery = listMvAnniversaries({ now: jstNoon(ymd), allowYoutubePageDates: true }).map((row) => `${row.songId}:${row.publishedOn}`).sort();
      const safeGallery = listMvAnniversaries({ now: jstNoon(ymd) }).map((row) => `${row.songId}:${row.publishedOn}`);
      if (otd.join() !== gallery.join()) mismatch += 1;
      if (safeGallery.some((key) => !otd.includes(key))) notInOtd += 1;
      if (safeGallery.length && year === 2026) daysWith += 1;
    }
  });
  assertEqual(notInOtd, 0, "v467 MV 公開記念日：切り替えが false（仮）のときの記念日は、何の日の MV 公開の出来事の中にある（何の日は今の仕様のまま）");
  assertEqual(mismatch, 0, `MV 公開記念日（切り替えが true のとき）：何の日の MV の公開日と、どの日も同じ（2026年・2028年の全部の日。2026年に記念日のある日 ${daysWith}日）`);
  const officialWithDate = SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official" && mvLedgerPublishedOn(entry));
  assertEqual(officialWithDate.every((entry) => entry.videoUrl.includes(mainMvVideoId(entry.songId))), true, `MV 公開記念日：台帳の公式 MV（${officialWithDate.length}本）は、曲のデータの公式 MV と同じ動画`);
  // おすすめが記念日の MV と同じ日は、おすすめの行を出さない（同じ MV を2回並べない）
  let clashDay = null;
  for (let i = 0; i < 4000 && !clashDay; i += 1) {
    const ymd = addDays("2026-01-01", i);
    const pick = pickTodaysMv({ now: jstNoon(ymd) });
    if (listMvAnniversaries({ now: jstNoon(ymd) }).some((row) => row.songId === pick.songId)) clashDay = ymd;
  }
  if (clashDay) {
    const view = describeTodayMvs({ now: jstNoon(clashDay) });
    assertEqual([view.pick, view.pickIsAnniversary, view.anniversaries.length > 0], [null, true, true], `今日の MV：おすすめが記念日の MV と同じ日（${clashDay}）は、おすすめの行を出さない`);
  }
  const plain = describeTodayMvs({ now: jstNoon("2026-12-26") });
  assertEqual([plain.date, Boolean(plain.pick) || plain.pickIsAnniversary], ["2026-12-26", true], "今日の MV：毎日おすすめ（か、同じ MV の記念日）がある");
}

// ---- 画面（ブラウザのときだけ） ----
function waitFor(check, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (check() || Date.now() - started > timeoutMs) resolve(check());
      else setTimeout(tick, 20);
    };
    tick();
  });
}

const TEST_OPTS = { baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg` };

async function openGallery(screen, extra = {}) {
  const overlay = screen.openOfficialVideosPanel({ ...TEST_OPTS, ...extra });
  await screen.waitOfficialVideosPanelShown();
  if (!extra.tab) overlay.querySelector('.ovd-tab[data-tab="gallery"]').click();
  await screen.waitOfficialVideosGallery();
  await waitFor(() => overlay.querySelector(".mvg"));
  return overlay;
}

async function testScreen(screen) {
  // 【v465】公開日は今日から数えた作ったデータ（トーク・音源がいちばん新しい。最初の列から外れるか）。取得の日時も今日から2時間前
  const realNow = new Date();
  setOfficialVideoStats(fakeStats({ skip: [MAIN_MV_IDS[1]], fetchedAt: new Date(realNow.getTime() - 2 * 60 * 60 * 1000), dates: recentDates(realNow) }), { now: realNow });
  let overlay = await openGallery(screen);
  const tabs = [...overlay.querySelectorAll(".ovd-tab")].map((tab) => [tab.dataset.tab, tab.textContent]);
  assertEqual(tabs, [["songs", "曲から探す"], ["shows", "公演から探す"], ["gallery", "MVギャラリー"]], "画面：タブは 曲から探す・公演から探す・MVギャラリー");
  assertEqual(Boolean(document.getElementById("mv-gallery-style")), true, "画面：ギャラリーの CSS は開いたときに足す");
  const cards = [...overlay.querySelectorAll(".mvg-sec--all .mvg-card")];
  assertEqual(cards.length, MAIN_MV_IDS.length, "画面：すべての MV のカード");
  assertEqual(cards.every((card) => card.querySelector("img").getAttribute("src").includes(card.dataset.videoId) && card.querySelector("img").getAttribute("loading") === "lazy"), true, "画面：サムネイルはカードの動画・見える所から読む（lazy）");
  assertEqual(cards.every((card) => !card.querySelector(".mvg-card-views") || card.querySelector(".mvg-card-views").dataset.videoId === card.dataset.videoId), true, "画面：数の動画 ID はカードの動画");
  const skipped = cards.find((card) => card.dataset.videoId === MAIN_MV_IDS[1]);
  assertEqual(skipped.querySelector(".mvg-card-views"), null, "画面：取れていない MV は数を出さない");
  assertEqual(/(^|[^\d,])0回/.test(overlay.querySelector(".mvg").textContent), false, "画面：「0回」と出さない");
  assertEqual(overlay.querySelectorAll(".mvg-strip .mvg-card").length > 0 && overlay.querySelectorAll(".mvg-strip .mvg-card").length <= 8, true, "画面：最近公開は数件");
  assertEqual(overlay.querySelector(".mvg-stats").textContent.includes("時点・YouTube"), true, "画面：数の取得の日時を1回だけ");
  assertEqual(overlay.querySelectorAll("iframe").length, 0, "画面：ギャラリーでは埋め込みを読まない");
  // 【v468 g15】順位の言葉を出してよいのは「MV再生回数 TOP30」の入口だけ（本人が許した例外）。ほかの所は今まで通り確かめる
  const text = [...overlay.querySelectorAll(".mvg > .mvg-sec")].filter((node) => node.dataset.gallerySection !== "top30").map((node) => node.textContent).join("");
  assertEqual(/人気|ランキング|\d+位/.test(text), false, "画面：順位・人気の言葉を出さない（TOP30 の入口のほか）");
  assertEqual(/人気|ランキング/.test(overlay.querySelector(".mvg-sec--top30")?.textContent ?? ""), false, "v468 画面：TOP30 の入口も「人気」「ランキング」とは言わない");
  // 【v465】最初の列：音楽の動画だけ・同じ企画は2本まで・データの関数と同じ並び・期間を書く
  const stripCards = [...overlay.querySelectorAll(".mvg-strip .mvg-card")];
  assertEqual(stripCards.every((card) => MUSIC_KIND_SPEC.includes(card.dataset.kind)), true, "v465 画面：最初の列にトーク・Topic の音源を出さない（音楽の種類だけ）");
  const stripSeries = {};
  stripCards.forEach((card) => (stripSeries[card.dataset.series] = (stripSeries[card.dataset.series] ?? 0) + 1));
  assertEqual(Object.values(stripSeries).every((count) => count <= MV_GALLERY_RECENT_PER_SERIES), true, "v465 画面：最初の列は同じ企画が2本まで");
  assertEqual(stripCards.map((card) => card.dataset.videoId), listRecentMusicStrip().videos.map((video) => video.videoId), "v465 画面：最初の列はデータの関数（listRecentMusicStrip）と同じ");
  assertEqual(overlay.querySelector(".mvg-sec--recent .mvg-sec-sub")?.textContent.includes("公開から1年以内"), true, "v465 画面：最初の列の期間を書く");
  // 【v465】再生記念：最近60日の公式の発表が無ければ1行（「再生記念　27件を見る ›」）。あれば大きいお祝いのカード
  const celeSection = overlay.querySelector(".mvg-sec--cele");
  const recentMilestones = listRecentMvMilestones();
  if (recentMilestones.length === 0) {
    assertEqual([celeSection.dataset.celeMode, celeSection.querySelectorAll(".mvg-cele").length, celeSection.querySelectorAll(".mvg-cele-row").length], ["compact", 0, 1], "v465 画面：最近の発表が無いときは、再生記念は1行だけ");
    assertEqual(celeSection.querySelector(".mvg-cele-row").textContent, `再生記念${MV_MILESTONES.length}件を見る ›`, "v465 画面：1行は「再生記念　27件を見る ›」");
  } else {
    assertEqual(celeSection.querySelectorAll(".mvg-cele--hero").length, recentMilestones.length, "v465 画面：最近の発表があるときは、お祝いのカード");
  }
  assertEqual(celeSection.querySelector(".mvg-cele-row").getBoundingClientRect().height >= 44, true, "v465 画面：再生記念の1行は押せる高さ（44px 以上）");
  // 【v466】今日の MV：再生記念と「すべての MV」の間。行は 44px 以上・データの関数と同じ・動画も音も読まない
  const sections = [...overlay.querySelectorAll(".mvg > .mvg-sec")].map((node) => node.dataset.gallerySection);
  // 【v468 g15】再生記念のすぐ下に「MV再生回数 TOP30」の入口が入った（今日の MV は、その入口と「すべての MV」の間）
  assertEqual(sections, ["recent", "milestones", "top30", "today", "all"], "v466 画面：今日の MV は再生記念（v468：と TOP30 の入口）と「すべての MV」の間");
  const todayView = describeTodayMvs();
  const todayRows = [...overlay.querySelectorAll(".mvg-sec--today .mvg-today-row")];
  assertEqual(todayRows.map((row) => [row.dataset.todayKind, row.dataset.songId]), [...todayView.anniversaries.map((row) => ["anniversary", row.songId]), ...(todayView.pick ? [["pick", todayView.pick.songId]] : [])], "v466 画面：今日の MV の行はデータの関数（記念日 → おすすめ）と同じ");
  assertEqual(todayRows.every((row) => row.getBoundingClientRect().height >= 44 && row.querySelector("img")?.getAttribute("src").includes(row.dataset.videoId)), true, "v466 画面：今日の MV の行は押せる高さ・その MV のサムネイル");
  assertEqual([overlay.querySelectorAll(".mvg iframe, .mvg video, .mvg audio").length, /人気|ランキング|\d+位/.test(overlay.querySelector(".mvg-sec--today").textContent)], [0, false], "v466 画面：今日の MV は再生しない・順位や人気の言葉を出さない");
  const pickRow = overlay.querySelector('.mvg-sec--today .mvg-today-row[data-today-kind="pick"]') ?? todayRows[0];
  const pickSong = pickRow.dataset.songId;
  pickRow.click();
  assertEqual([overlay.querySelector(".ovd-video.is-focus")?.dataset.videoId, overlay.querySelector(".ovd-title").textContent], [mainMvVideoId(pickSong), SONGS.find((song) => song.id === pickSong).title], "v466 画面：今日の MV を押すと曲のページのその MV");
  overlay.querySelector(".ovd-back").click();
  assertEqual(Boolean(overlay.querySelector(".mvg-sec--today")), true, "v466 画面：曲のページから戻ると、ギャラリーの最初の画面");
  // 絞り込み：1,000万回以上（取れていない MV の注記）
  const select = overlay.querySelector(".mvg-filter");
  select.value = "views:10000000";
  select.dispatchEvent(new Event("change"));
  const filtered = [...overlay.querySelectorAll(".mvg-sec--all .mvg-card")];
  const expected = filterMvGalleryCards(listMvGalleryCards(), { type: "views", minViews: 10_000_000 });
  assertEqual(filtered.length, expected.cards.length, "画面：1,000万回以上で絞り込む");
  assertEqual(overlay.querySelector(".mvg-filter-note").textContent.includes("取得できていない 1本は含めていません"), true, "画面：取れていない MV は「含めていません」と書く");
  select.value = "all";
  select.dispatchEvent(new Event("change"));
  // MV のカード → 曲のページ（その MV）→ 戻ると元の位置
  const body = overlay.querySelector(".ovd-body");
  const target = overlay.querySelector('.mvg-sec--all .mvg-card[data-song-id="tokubechu-shite"]');
  body.scrollTop = 300;
  const before = body.scrollTop;
  target.click();
  assertEqual(overlay.querySelector(".ovd-title").textContent, "とくべチュ、して", "画面：カードを押すと既存の曲のページ");
  assertEqual(overlay.querySelector(".ovd-video.is-focus")?.dataset.videoId, mainMvVideoId("tokubechu-shite"), "画面：曲のページのその MV へ");
  assertEqual(overlay.querySelector(".ovd-kind--memorial .ovd-kind-title")?.textContent.startsWith("過去の再生記念"), true, "画面：曲のページの節は「過去の再生記念」");
  assertEqual(overlay.querySelector(".ovd-back").id, "ovd-back-to-list-close", "画面：ギャラリーから開いた曲のページは、端末の戻るで一覧へ");
  overlay.querySelector(".ovd-back").click();
  assertEqual([Boolean(overlay.querySelector(".mvg")), body.scrollTop], [true, before], "画面：［‹ 一覧へ］でギャラリーの元の位置に戻る");
  // ［すべて見る］→ ギャラリーの中の画面 → ［‹ ギャラリーへ］
  overlay.querySelector(".mvg-sec--recent .mvg-more").click();
  assertEqual(overlay.querySelector(".mvg").dataset.view, "recent", "画面：［すべて見る］で最近公開の全部");
  assertEqual([overlay.querySelector(".ovd-back").hidden, overlay.querySelector(".ovd-back").textContent, overlay.querySelector(".ovd-back").id], [false, "‹ ギャラリーへ", "ovd-back-to-list-close"], "画面：中の画面では［‹ ギャラリーへ］（端末の戻るでも戻る）");
  // 【v465】［すべて見る］の種類：最初は音楽の動画。「すべての種類」でトーク・Topic の音源も見られる。種類で絞り込める
  const pageCards = () => [...overlay.querySelectorAll(".mvg-page--recent .mvg-card")];
  const chooseType = (value) => {
    const typeSelect = overlay.querySelector(".mvg-recent-type");
    typeSelect.value = value;
    typeSelect.dispatchEvent(new Event("change"));
  };
  assertEqual(overlay.querySelector(".mvg-recent-type")?.value, "music", "v465［すべて見る］：最初は音楽の動画");
  assertEqual(overlay.querySelector(".mvg-recent-type").getBoundingClientRect().height >= 44, true, "v465［すべて見る］：種類の選ぶ欄は押せる高さ");
  assertEqual(pageCards().length > 0 && pageCards().every((card) => MUSIC_KIND_SPEC.includes(card.dataset.kind)), true, "v465［すべて見る］：音楽の動画にトーク・音源は入らない（音楽の種類だけ）");
  chooseType("all");
  assertEqual([pageCards().filter((card) => !MUSIC_KIND_SPEC.includes(card.dataset.kind) && card.dataset.kind !== "audio").length, pageCards().filter((card) => card.dataset.kind === "audio").length], [SOREDEWA_IDS.length, TOPIC_IDS.length], "v465［すべて見る］：「すべての種類」でトーク・Topic の音源も見られる（データは消していない）");
  assertEqual(overlay.querySelector(".mvg-page--recent .mvg-count").textContent, `${listRecentOfficialVideos({ type: "all" }).length}本`, "v465［すべて見る］：「すべての種類」の本数");
  chooseType("audio");
  assertEqual(pageCards().length === TOPIC_IDS.length && pageCards().every((card) => card.dataset.kind === "audio"), true, "v465［すべて見る］：種類で絞り込める（音源）");
  chooseType("fancam");
  assertEqual(pageCards().length > 0 && pageCards().every((card) => VIDEO_BY_ID.get(card.dataset.videoId)?.variant === "fancam"), true, "v465［すべて見る］：種類で絞り込める（FAN CAM）");
  chooseType("music");
  assertEqual(overlay.querySelector(".mvg-recent-type").value, "music", "v465［すべて見る］：音楽の動画に戻せる");
  const firstRecent = overlay.querySelector(".mvg-page--recent .mvg-card");
  const recentId = firstRecent.dataset.videoId;
  firstRecent.click();
  assertEqual(overlay.querySelector(".ovd-video.is-focus")?.dataset.videoId, recentId, "画面：最近公開のカードは、その動画の所へ");
  overlay.querySelector(".ovd-back").click();
  assertEqual(overlay.querySelector(".mvg").dataset.view, "recent", "画面：曲のページから戻ると、元の中の画面");
  overlay.querySelector(".ovd-back").click();
  assertEqual([overlay.querySelector(".mvg").dataset.view, overlay.querySelector(".ovd-back").hidden], ["top", true], "画面：［‹ ギャラリーへ］で最初の画面");
  // 再生記念
  overlay.querySelector(".mvg-cele-row").click();
  assertEqual(overlay.querySelectorAll(".mvg-page--cele .mvg-cele").length, MV_MILESTONES.length, "画面：再生記念に記録が全部（前の MV メモリアルの27件を含む）");
  assertEqual([...overlay.querySelectorAll(".mvg-page--cele .mvg-cele")].every((card) => card.querySelector("img").getAttribute("src").includes(card.dataset.videoId) && card.querySelector(".mvg-cele-source").href.startsWith("https://")), true, "画面：お祝いのカードにサムネイル（その動画）と発表へのリンク");
  screen.closeOfficialVideosPanel();
  // 古いリンク：tab "memorial" → ギャラリーの再生記念。外から中の画面を直接開いたら、端末の戻る1回で閉じる
  overlay = await openGallery(screen, { tab: "memorial" });
  assertEqual([overlay.querySelector('.ovd-tab[aria-selected="true"]').dataset.tab, overlay.querySelector(".mvg").dataset.view], ["gallery", "milestones"], "入口：tab \"memorial\" は MV ギャラリーの再生記念");
  assertEqual(overlay.querySelector(".ovd-back").id, "ovd-back-to-list", "入口：直接開いた中の画面は、端末の戻る1回で閉じる（［×］が押される）");
  screen.closeOfficialVideosPanel();
  overlay = await openGallery(screen, { tab: "gallery:views-10000000" });
  assertEqual(overlay.querySelector(".mvg-filter").value, "views:10000000", "入口：\"gallery:views-10000000\" で絞り込んで開く");
  screen.closeOfficialVideosPanel();
  // 曲から探す・公演から探すは今まで通り
  overlay = await openGallery(screen, { tab: "songs" });
  assertEqual(overlay.querySelectorAll(".ovd-song-button").length > 0, true, "今まで通り：曲から探す");
  overlay.querySelector('.ovd-tab[data-tab="shows"]').click();
  assertEqual(overlay.querySelectorAll(".ovd-show").length > 0, true, "今まで通り：公演から探す");
  screen.closeOfficialVideosPanel();
  // 繰り返し開いても増えない
  const counts = [];
  for (let i = 0; i < 8; i += 1) {
    overlay = await openGallery(screen);
    overlay.querySelector(".mvg-cele-row").click();
    overlay.querySelector(".ovd-back").click();
    screen.closeOfficialVideosPanel();
    counts.push(document.querySelectorAll("*").length);
  }
  assertEqual(counts[counts.length - 1], counts[1], `繰り返し：8回開いて閉じても DOM が増えない（${counts[1]} → ${counts[counts.length - 1]}）`);
  assertEqual(document.querySelectorAll("#mv-gallery-style").length, 1, "繰り返し：CSS は1つだけ");
  resetOfficialVideoStats();
}

// 【v465】ギャラリーの部品を直接描く（作った再生記念・作った公開日。図鑑のシートは開かない）
async function testGalleryRender() {
  const gallery = await import("../js/mvGalleryScreen.js");
  await gallery.ensureMvGalleryStyles();
  const realNow = new Date();
  const host = document.createElement("div");
  // テストのページの body は flex なので、幅の指定が縮まないよう流れから外す（iPhone 13・15 の幅 390px で測る）
  host.style.cssText = "position:absolute;left:0;top:0;width:390px;";
  document.body.append(host);
  const ctxOf = (extra = {}) => ({ state: gallery.createMvGalleryState(), openTarget() {}, changeView() {}, thumbnailUrl: TEST_OPTS.thumbnailUrl, now: () => realNow, ...extra });
  try {
    setOfficialVideoStats(fakeStats({ fetchedAt: new Date(realNow.getTime() - 2 * 60 * 60 * 1000), dates: recentDates(realNow) }), { now: realNow });
    // 1. 最近60日に公式の発表がある（作ったデータ：3日前の「MV 1億回再生 突破」）→ 大きいお祝いのカード
    const entries = [...MV_MILESTONES, fakeMilestone(realNow, 3)];
    const recentCount = listRecentMvMilestones({ now: realNow, entries }).length;
    // 【v467】既定は compact になったので、v465 の大きいカードの確かめは large を渡して描く（既定の確かめは下）
    gallery.renderMvGallery(host, ctxOf({ milestoneEntries: entries, celeCardSize: "large" }));
    const section = host.querySelector(".mvg-sec--cele");
    const heroes = [...section.querySelectorAll(".mvg-cele--hero")];
    assertEqual([section.dataset.celeMode, heroes.length], ["recent", recentCount], "v465 お祝い（作ったデータ）：最近の発表は大きいお祝いのカード");
    const fake = heroes.find((card) => card.querySelector(".mvg-cele-views").textContent === "MV 1億回再生 突破");
    assertEqual(Boolean(fake) && fake.querySelector("img").getAttribute("src").includes(mainMvVideoId("tokubechu-shite")) && fake.dataset.videoId === mainMvVideoId("tokubechu-shite"), true, "v465 お祝い：サムネイルはお祝いの対象の動画");
    assertEqual([fake.querySelector(".mvg-cele-title").textContent, fake.querySelector(".mvg-cele-source").getAttribute("href"), fake.querySelector(".mvg-cele-badge").textContent], ["とくべチュ、して", "https://example.com/mv-gallery-test", "お祝い・公式の発表"], "v465 お祝い：曲名・発表へのリンク・札");
    const heroStyle = getComputedStyle(fake);
    assertEqual([heroStyle.backgroundImage.includes("linear-gradient"), getComputedStyle(fake.querySelector(".mvg-cele-views")).color], [true, "rgb(255, 255, 255)"], "v465 お祝い：ピンクの地に白い字（ふだんの一覧と見た目を変える）");
    const thumbWidth = Math.round(fake.querySelector(".mvg-thumb").getBoundingClientRect().width);
    const heroWidth = Math.round(fake.getBoundingClientRect().width);
    assertEqual(thumbWidth >= heroWidth * 0.85, true, `v465 お祝い：サムネイルを大きく（カードの幅いっぱい。サムネイル ${thumbWidth}px／カード ${heroWidth}px）`);
    assertEqual([fake.querySelector(".mvg-cele-main").getBoundingClientRect().height >= 44, fake.querySelector(".mvg-cele-source").getBoundingClientRect().height >= 44], [true, true], "v465 お祝い：押す所は 44px 以上");
    // 【v466】お祝いのカードの大きさ：既定は "large"（v465 と同じ数）。medium・compact は縦に短く、押す所は 44px 以上のまま
    assertEqual(section.querySelector(".mvg-cele-list--hero").dataset.celeSize, "large", "v466 お祝いの大きさ：large を渡すと large（v465 の形。戻すとき用）");
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const px = (node) => parseFloat(getComputedStyle(node).fontSize);
    assertEqual([px(fake.querySelector(".mvg-cele-views")), px(fake.querySelector(".mvg-cele-title")), px(fake.querySelector(".mvg-cele-date")), px(fake.querySelector(".mvg-cele-badge")), getComputedStyle(fake.querySelector(".mvg-cele-main")).paddingTop], [1.3 * root, 1 * root, 0.76 * root, 0.72 * root, "12px"], "v466 お祝いの大きさ：large の字と余白は v465 と同じ（1.3rem・1rem・0.76rem・0.72rem・12px）");
    const heights = { large: fake.getBoundingClientRect().height };
    const layouts = {};
    ["medium", "compact"].forEach((size) => {
      gallery.renderMvGallery(host, ctxOf({ milestoneEntries: entries, celeCardSize: size }));
      const card = [...host.querySelectorAll(".mvg-cele--hero")].find((node) => node.querySelector(".mvg-cele-views").textContent === "MV 1億回再生 突破");
      heights[size] = card.getBoundingClientRect().height;
      const thumb = card.querySelector(".mvg-thumb").getBoundingClientRect();
      const text = card.querySelector(".mvg-cele-text").getBoundingClientRect();
      layouts[size] = { side: thumb.right <= text.left + 1, thumbRatio: thumb.width / card.getBoundingClientRect().width, tap: card.querySelector(".mvg-cele-main").getBoundingClientRect().height >= 44 && card.querySelector(".mvg-cele-source").getBoundingClientRect().height >= 44 };
      assertEqual(host.querySelector(".mvg-cele-list--hero").dataset.celeSize, size, `v466 お祝いの大きさ：${size} の印`);
    });
    assertEqual([heights.medium < heights.large, heights.compact < heights.medium], [true, true], `v466 お祝いの大きさ：medium・compact は縦に短い（large ${Math.round(heights.large)}px・medium ${Math.round(heights.medium)}px・compact ${Math.round(heights.compact)}px）`);
    assertEqual([layouts.medium.side, layouts.medium.thumbRatio < 0.8, layouts.compact.side, layouts.medium.tap, layouts.compact.tap], [false, true, true, true, true], "v466 お祝いの大きさ：medium はサムネイルを小さく（縦のまま）、compact はサムネイルと字を横に並べる。押す所は 44px 以上");
    gallery.renderMvGallery(host, ctxOf({ milestoneEntries: entries, celeCardSize: "no-such-size" }));
    assertEqual(host.querySelector(".mvg-cele-list--hero").dataset.celeSize, gallery.MV_GALLERY_CELE_CARD_SIZE, "v466 お祝いの大きさ：知らない名前は既定の形");
    // 【v467 mvx14】既定は compact（本人が採用 2026-12-27）。お祝い感（ピンクの地・白い字・札）・サムネイル・発表へのリンク・44px は残る
    gallery.renderMvGallery(host, ctxOf({ milestoneEntries: entries }));
    const compactCard = [...host.querySelectorAll(".mvg-cele--hero")].find((node) => node.querySelector(".mvg-cele-views").textContent === "MV 1億回再生 突破");
    assertEqual([gallery.MV_GALLERY_CELE_CARD_SIZE, host.querySelector(".mvg-cele-list--hero").dataset.celeSize], ["compact", "compact"], "v467 お祝いの大きさ：既定は compact（本人の採用）");
    assertEqual(
      [getComputedStyle(compactCard).backgroundImage.includes("linear-gradient"), getComputedStyle(compactCard.querySelector(".mvg-cele-views")).color, compactCard.querySelector(".mvg-cele-badge").textContent, Boolean(compactCard.querySelector("img")?.getAttribute("src")?.includes(mainMvVideoId("tokubechu-shite"))), compactCard.querySelector(".mvg-cele-source").getBoundingClientRect().height >= 44, compactCard.querySelector(".mvg-cele-main").getBoundingClientRect().height >= 44],
      [true, "rgb(255, 255, 255)", "お祝い・公式の発表", true, true, true],
      "v467 お祝い compact：ピンクの地に白い字・札・その動画のサムネイル・発表へのリンク・押す所 44px 以上（お祝い感は残す）"
    );
    assertEqual(compactCard.getBoundingClientRect().height < heights.large * 0.6, true, `v467 お祝い compact：large の6割より低い（compact ${Math.round(compactCard.getBoundingClientRect().height)}px・large ${Math.round(heights.large)}px）`);
    assertEqual(section.querySelector(".mvg-cele-row").textContent, `過去の再生記念${MV_MILESTONES.length + 1 - recentCount}件を見る ›`, "v465 お祝いのあるとき：下に「過去の再生記念　N件を見る ›」");
    // 再生記念の画面：最近はお祝いのカード、過去は今の一覧（全部残る）
    const pageState = gallery.createMvGalleryState({ tab: "gallery:milestones" });
    gallery.renderMvGallery(host, ctxOf({ milestoneEntries: entries, state: pageState }));
    assertEqual([host.querySelectorAll(".mvg-page--cele .mvg-cele--hero").length, host.querySelectorAll(".mvg-page--cele .mvg-cele").length], [recentCount, entries.length], "v465 再生記念の画面：最近はお祝いのカード、過去もすべて");
    const pastCard = host.querySelector(".mvg-page--cele .mvg-cele--past");
    assertEqual(Boolean(pastCard) && !getComputedStyle(pastCard).backgroundImage.includes("gradient"), true, "v465 再生記念の画面：過去のカードはふだんの白い見た目のまま");
    // 2. ふだん（公式の記録だけ・最後の発表から61日後）→ 1行
    const latestOn = [...MV_MILESTONES].sort((a, b) => b.announcedOn.localeCompare(a.announcedOn))[0].announcedOn;
    const quiet = new Date(Date.parse(`${latestOn}T12:00:00+09:00`) + (MV_GALLERY_RECENT_MILESTONE_DAYS + 1) * DAY);
    gallery.renderMvGallery(host, ctxOf({ now: () => quiet }));
    const quietSection = host.querySelector(".mvg-sec--cele");
    assertEqual([quietSection.dataset.celeMode, quietSection.querySelectorAll(".mvg-cele").length, quietSection.querySelector(".mvg-cele-row").textContent], ["compact", 0, `再生記念${MV_MILESTONES.length}件を見る ›`], "v465 ふだん：再生記念は1行「再生記念　27件を見る ›」");
    const quietPage = gallery.createMvGalleryState({ tab: "gallery:milestones" });
    gallery.renderMvGallery(host, ctxOf({ now: () => quiet, state: quietPage }));
    assertEqual(host.querySelector(".mvg-page--cele .mvg-note--box")?.textContent.includes(`最後の発表：${formatGalleryDateForTest(latestOn)}`), true, "v465 ふだんの再生記念の画面：最近の発表が無いことと最後の発表の日");
    // 3. 期間内に音楽の動画が無い（作ったデータ）→ 古い動画を並べず、無いと分かる案内
    const latestMusic = ALL_VIDEOS.find((video) => video.kind === "dance-practice" && video.songIds.length);
    setOfficialVideoStats(fakeStats({ fetchedAt: new Date(realNow.getTime() - 2 * 60 * 60 * 1000), dates: noRecentMusicDates(realNow, latestMusic.id) }), { now: realNow });
    gallery.renderMvGallery(host, ctxOf());
    const recentSection = host.querySelector(".mvg-sec--recent");
    assertEqual([recentSection.dataset.recentState, recentSection.querySelector(".mvg-strip")], ["none", null], "v465 最初の列が空：カードを出さない（トークで埋めない・古い動画を最近に見せない）");
    assertEqual(/最近1年に公開された音楽の公式動画はありません。いちばん新しいのは.+（2019年5月5日 公開）/.test(recentSection.textContent), true, "v465 最初の列が空：無いことと、いちばん新しい音楽の動画の日を書く");
    assertEqual(Boolean(recentSection.querySelector(".mvg-more")), true, "v465 最初の列が空でも［すべて見る］で前の動画を見られる");
  } finally {
    host.remove();
    resetOfficialVideoStats();
  }
}

function formatGalleryDateForTest(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

export async function runMvGalleryTests() {
  console.log("--- MV ギャラリー（v463 mvg11） ---");
  testCards();
  testViewCounts();
  testRecentVideos();
  testMusicKinds();
  testRecentMusicStrip();
  testRecentTypes();
  testMilestones();
  testMilestonesFake();
  testEntryArgs();
  testTodaysPick();
  testTodaysPickSchedule();
  testMvAnniversaries();
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  resetOfficialVideoStats();
  await testScreen(screen);
  await testGalleryRender();
}
