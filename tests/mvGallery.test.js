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
} from "../js/officialVideos.js";
import {
  MV_GALLERY_RECENT_MILESTONE_DAYS,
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
} from "../js/mvGalleryModel.js";
import { assertEqual } from "./test-utils.js";

const NOW = new Date("2026-12-24T03:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const MAIN_MV_IDS = SONGS.map((song) => mainMvVideoId(song.id)).filter(Boolean);

// 試験用の再生回数のファイル（v462 の scripts/youtube/videoStatsCore.mjs が作る形：viewCount・fetchedAt・publishedOn）。
// 数は動画ごとに違う作りもの（動画 ID の並びの番号から作る）。skip に入れた動画は「取れていない」
function fakeStats({ fetchedAt = new Date(NOW.getTime() - 2 * 60 * 60 * 1000), skip = [], withPublished = true, extra = null, unavailable = [] } = {}) {
  const videos = {};
  listAllOfficialVideos().forEach((video, index) => {
    if (skip.includes(video.id) || unavailable.includes(video.id)) return;
    const published = new Date(Date.UTC(2017, 8, 6) + index * 11 * DAY).toISOString().slice(0, 10);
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
  setOfficialVideoStats(fakeStats({ skip: [MAIN_MV_IDS[1]] }), { now: new Date() });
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
  const text = overlay.querySelector(".mvg").textContent;
  assertEqual(/人気|ランキング|\d+位/.test(text), false, "画面：順位・人気の言葉を出さない");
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

export async function runMvGalleryTests() {
  console.log("--- MV ギャラリー（v463 mvg11） ---");
  testCards();
  testViewCounts();
  testRecentVideos();
  testMilestones();
  testEntryArgs();
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  resetOfficialVideoStats();
  await testScreen(screen);
}
