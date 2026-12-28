// 「MV ギャラリー」の中身を組み立てる部品（2026-12-24 v463 mvg11 新設）。DOM に触れない（画面・質問AI・テストから同じ関数を呼ぶ）。
//
// 【なぜ作ったか】本人が実機で見て、前の「MV メモリアル」（公式の再生記念を文字で並べただけ）は「使う意味をあまり感じない」。
//   サムネイル・今の再生回数・最近公開された公式動画・最近の再生記念を、データから毎回計算して見せる（新しい動画・記念が登録されれば、そのまま出る）。
// 【データの持ち主（ここでは書かない・写さない）】
//   - 公式 MV の本編：js/data/songs.js の youtubeUrl（js/officialVideos.js の listAllOfficialVideos が isMainMv を付ける）
//   - そのほかの公式動画：js/data/officialVideos.js／公式の再生記念：js/data/mvMilestones.js
//   - 今の再生回数・公開日：data/official-video-stats.json（自動の取得。30日の期限。js/officialVideos.js の videoViewCount・officialVideoPublishedOn）
// 【しないこと】再生回数の順位・人気順・不人気順・メンバーの比べ・点数・報酬。再生回数の履歴・伸び。取れていない数を 0 や「未達成」にすること。
//   Topic（配信の音源から YouTube が自動で作る動画）やライブ映像を、公式 MV として扱うこと。
// 受け口の決まり（質問AI 向け）：C:\EqualLove-ai-lab\v463\mvg11\INTERFACE.md
import { SONGS, CATEGORY } from "./data/songs.js";
import { MV_MILESTONES } from "./data/mvMilestones.js";
// 【v466 mvx13】MV 公開記念日の日付（MV の台帳の publishedAt。js/officialVideos.js がすでに読んでいるので、読み込みは増えない）
import { SEICHI_MV_LEDGER, mvAnniversaryDate, MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES } from "./data/seichiMvLedger.js";
// 【v467 mvx14】YouTube の同意（pp14 の係の共通の関数。ここでは使うだけで、新しい判定は作らない）
import { hasYoutubeConsent } from "./youtubeConsentState.js";
import {
  youtubeVideoIdFromUrl,
  listAllOfficialVideos,
  mainMvVideoId,
  officialVideoPublishedOn,
  officialVideoBadges,
  officialVideoFallbackTitle,
  officialVideoThumbnailUrl,
  youtubeWatchUrl,
  videoViewCount,
  videoPublishedOn,
  isViewCountStale,
  isVideoReportedUnavailable,
  getOfficialVideoStatsState,
  formatMilestoneViews,
  formatFetchedAtJst,
  officialVideoIsTopicAudio,
  isMusicOfficialVideo,
  officialVideoSeriesKey,
  pickOfficialVideosBySeries,
} from "./officialVideos.js";

// 発表からこの日数までを「最近の再生記念」とする（2026年の公式の発表の間隔は長くて約2か月。古い発表を最近と見せない）
export const MV_GALLERY_RECENT_MILESTONE_DAYS = 60;
// 最初の画面に出す「最近公開された公式動画」の件数（残りは［すべて見る］）
export const MV_GALLERY_RECENT_VIDEO_LIMIT = 8;
// 絞り込み「最近公開された MV」の期間（公開からの日数）
export const MV_GALLERY_RECENT_MV_DAYS = 365;
// 【v465 gal12】最初の列「最近公開された公式動画」の期間。公開からこの日数より前の動画は、列に出さない（古い動画を最近に見せない）。
// 質問AI の「最近」（js/qaV463.js の QA_GALLERY_RECENT_VIDEO_DAYS）・絞り込み「最近1年に公開」と同じ 365日にそろえる（1つの意味にする。NOTES §2）
export const MV_GALLERY_RECENT_VIDEO_DAYS = MV_GALLERY_RECENT_MV_DAYS;
// 【v465 gal12】最初の列に、同じ企画（同じ曲の一連の動画・同じ公演の映像）から出す本数（js/officialVideos.js の pickOfficialVideosBySeries）
export const MV_GALLERY_RECENT_PER_SERIES = 2;
// 【v465 取りまとめ】企画が違っても、同じ曲（songIds の1つ目）は最初の列に2本まで（本番のデータで「恋、はじめました。」が8本中3本になったため）
export const MV_GALLERY_RECENT_PER_SONG = 2;
// 【v465 gal12】［すべて見る］の種類の絞り込み。value は選ぶ欄の値。最初は "music"（最初の列と同じ、音楽の動画）
//   "all" で全部の種類（トーク・Topic の音源も）。種類の分け方は js/officialVideos.js の OFFICIAL_VIDEO_KINDS・variant・Topic の判定のまま
//   label は SE 320 の選ぶ欄でも切れない短さにする（何が入るかは画面の注記に書く）
export const MV_GALLERY_RECENT_TYPES = Object.freeze([
  Object.freeze({ value: "music", label: "音楽の動画" }), // MV・ライブ・公演・Dance Practice・ダンス（FAN CAM など）・歌唱・メイキング
  Object.freeze({ value: "all", label: "すべての種類" }), // トーク・Topic の音源も
  Object.freeze({ value: "mv", label: "MV" }), // 本編と別バージョン（ソロ Ver.・別の言語の版・360° 映像）
  Object.freeze({ value: "live", label: "ライブ・公演の映像" }),
  Object.freeze({ value: "dance-practice", label: "Dance Practice" }),
  Object.freeze({ value: "dance", label: "ダンス映像" }),
  Object.freeze({ value: "fancam", label: "FAN CAM" }),
  Object.freeze({ value: "singing", label: "歌唱映像" }),
  Object.freeze({ value: "making", label: "メイキング" }),
  Object.freeze({ value: "other", label: "そのほか（トークなど）" }), // 音楽の種類に入らないものすべて（それでは聴いてください のトーク・MV 解説・リハーサル映像。あとで足す種類 talk など）
  Object.freeze({ value: "audio", label: "音源（Topic）" }),
]);
// 再生回数の節目の絞り込み。2026-12-24 の公開データの分布（公式 MV 79本：100万以上 69・500万以上 27・1,000万以上 12・2,000万以上 5・3,000万以上 2・5,000万以上 1）から、
// 1本だけになる 5,000万は入れない（2本以上になったら足す）。公式が発表してきた節目（1,000万・2,000万・3,000万）とも合う
export const MV_GALLERY_VIEW_STEPS = Object.freeze([1_000_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000]);
// 【v468 g15】"top30"＝MV再生回数 TOP30 の画面（"gallery:top30" で直接開ける。質問AI の案内用）
export const MV_GALLERY_SECTIONS = Object.freeze(["recent", "milestones", "all", "top30"]);

const DAY_MS = 24 * 60 * 60 * 1000;
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
// 曲の並び（発売日 → songs.js の順）。同じ日に公開された MV の並びに使う
const SONG_ORDER = new Map(
  SONGS.map((song, index) => ({ song, index }))
    .sort((a, b) => String(a.song.releaseDate).localeCompare(String(b.song.releaseDate)) || a.index - b.index)
    .map(({ song }, order) => [song.id, order])
);

// ---- 入口の引数 ----

// 図鑑のタブの値を読む。"memorial"（v460〜v462 のリンク）は「再生記念」の別名。
// "app-navigate" は tab しか渡さないため、"gallery:recent"・"gallery:views-10000000" の形も受ける（INTERFACE.md §1-2）
export function parseMvGalleryTab(tab, { section = null, minViews = null } = {}) {
  const text = String(tab ?? "");
  if (text === "memorial") return { isGallery: true, section: "milestones", minViews: null };
  const match = text.match(/^gallery(?::(.*))?$/);
  if (!match) return { isGallery: false, section: null, minViews: null };
  // 知らない行き先（"gallery:xxx"）はギャラリーの最初を開く
  const views = String(match[1] ?? "").match(/^views-(\d+)$/);
  let wantSection = match[1] ? (views ? "all" : match[1]) : section;
  const wantViews = views ? Number(views[1]) : minViews;
  if (!MV_GALLERY_SECTIONS.includes(wantSection)) wantSection = null;
  const step = normalizeViewStep(wantViews);
  if (step) wantSection = "all";
  return { isGallery: true, section: wantSection, minViews: step };
}

// 節目の数に合わせる（いちばん近い下の節目。どれより小さい・数でなければ null）
export function normalizeViewStep(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  const steps = MV_GALLERY_VIEW_STEPS.filter((step) => step <= number);
  return steps.length ? steps[steps.length - 1] : null;
}

// ---- 表示の言い方 ----

// 「約5,544万回」（切り捨て。多く見せない）。1万未満はそのまま「9,876回」。数が無ければ null
export function formatApproxViewCount(count) {
  const number = Number(count);
  if (!Number.isFinite(number) || number <= 0) return null;
  if (number >= 100_000_000) {
    const oku = Math.floor(number / 100_000_000);
    const man = Math.floor((number % 100_000_000) / 10_000);
    return `約${oku.toLocaleString("ja-JP")}億${man ? `${man.toLocaleString("ja-JP")}万` : ""}回`;
  }
  if (number >= 10_000) return `約${Math.floor(number / 10_000).toLocaleString("ja-JP")}万回`;
  return `${Math.floor(number).toLocaleString("ja-JP")}回`;
}

// 「2026年12月24日」
export function formatGalleryDate(ymd) {
  const match = String(ymd ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日` : "";
}

// 日本時間の今日（"YYYY-MM-DD"）
function todayJst(now) {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}

// a から b までの日数（どちらも "YYYY-MM-DD"）。読めなければ null
function daysBetween(fromYmd, toYmd) {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / DAY_MS) : null;
}

// ---- 作品・曲の種類（絞り込み用） ----

// 作品の名前：表題曲の single（「18thシングル「とくべチュ、して／恋人以上、好き未満」」）から「収録（Type-A）」などを外したもの
const WORK_LABELS = (() => {
  const labels = new Map();
  SONGS.forEach((song) => {
    if (!song.workId || !song.single) return;
    const label = String(song.single).replace(/収録.*$/, "").trim();
    if (!labels.has(song.workId) || song.category === CATEGORY.TITLE_TRACK) labels.set(song.workId, label);
  });
  return labels;
})();

export function galleryWorkLabel(workId) {
  return WORK_LABELS.get(workId) ?? "";
}

// 曲の種類：title（表題曲・アルバムのリード曲）／coupling（シングルの表題曲以外）／album（アルバムの曲）／digital（配信限定）／other
export function gallerySongRole(song) {
  const head = String(song?.workId ?? "").split("-")[0];
  if (song?.category === CATEGORY.TITLE_TRACK) return "title";
  if (head === "single") return "coupling";
  if (head === "album") return "album";
  if (head === "digital") return "digital";
  return "other";
}

// ---- すべての MV ----

// 公式 MV（本編）のカード。1曲1本（songs.js の youtubeUrl が公式 MV の曲だけ。振り付け・ライブ・音源の曲は入れない）
// 並び：公開日の新しい順（同じ日は曲の発売順）。並びに再生回数は使わない
export function listMvGalleryCards({ now = new Date() } = {}) {
  const mainById = new Map(listAllOfficialVideos().filter((video) => video.isMainMv).map((video) => [video.id, video]));
  const milestoneCount = new Map();
  MV_MILESTONES.forEach((entry) => {
    if (entry.kind === "mv") milestoneCount.set(entry.songId, (milestoneCount.get(entry.songId) ?? 0) + 1);
  });
  const cards = [];
  SONGS.forEach((song) => {
    const videoId = mainMvVideoId(song.id);
    const video = videoId ? mainById.get(videoId) : null;
    if (!video) return;
    const result = videoViewCount(videoId, { now });
    cards.push(
      Object.freeze({
        songId: song.id,
        title: song.title,
        videoId,
        thumbnailUrl: officialVideoThumbnailUrl(videoId),
        watchUrl: youtubeWatchUrl(videoId),
        publishedOn: officialVideoPublishedOn(video, { now })?.date ?? null,
        workId: song.workId ?? null,
        workLabel: galleryWorkLabel(song.workId),
        role: gallerySongRole(song),
        views: result ? Object.freeze({ count: result.count, fetchedAt: result.fetchedAt, stale: isViewCountStale(result, { now }) }) : null,
        viewsText: result ? formatApproxViewCount(result.count) : null,
        unavailable: isVideoReportedUnavailable(videoId),
        milestoneCount: milestoneCount.get(song.id) ?? 0,
      })
    );
  });
  return sortMvGalleryCards(cards, "newest");
}

// 並び：newest（公開日の新しい順。既定）／oldest（古い順＝ほぼシングルの発売順）。公開日の無いものは最後（発売順）
export function sortMvGalleryCards(cards, order = "newest") {
  const sign = order === "oldest" ? 1 : -1;
  return cards.slice().sort((a, b) => {
    if (Boolean(a.publishedOn) !== Boolean(b.publishedOn)) return a.publishedOn ? -1 : 1;
    const byDate = a.publishedOn && b.publishedOn ? a.publishedOn.localeCompare(b.publishedOn) * sign : 0;
    return byDate || ((SONG_ORDER.get(a.songId) ?? 0) - (SONG_ORDER.get(b.songId) ?? 0)) * sign;
  });
}

// 絞り込み。戻り値 { cards, excludedNoCount }。
// 再生回数の絞り込みでは、数を取れていない MV を「未達成」にせず、含めなかった本数を excludedNoCount で返す（画面と質問AI で添える）
export function filterMvGalleryCards(cards, filter = { type: "all" }, { favoriteSongIds = [], now = new Date() } = {}) {
  const type = filter?.type ?? "all";
  if (type === "views") {
    const minViews = normalizeViewStep(filter.minViews);
    if (!minViews) return { cards: cards.slice(), excludedNoCount: 0 };
    const withCount = cards.filter((card) => card.views);
    return { cards: withCount.filter((card) => card.views.count >= minViews), excludedNoCount: cards.length - withCount.length };
  }
  let picked = cards;
  if (type === "recent") {
    const today = todayJst(now);
    picked = cards.filter((card) => {
      const days = card.publishedOn ? daysBetween(card.publishedOn, today) : null;
      return days !== null && days >= 0 && days <= MV_GALLERY_RECENT_MV_DAYS;
    });
  } else if (type === "title") picked = cards.filter((card) => card.role === "title");
  else if (type === "coupling") picked = cards.filter((card) => card.role === "coupling");
  else if (type === "work") picked = cards.filter((card) => card.workId === filter.workId);
  // 【v469・本人の依頼【5】A】公開年：カードの公開日（並び・「最近1年に公開」と同じ日付）の年。公開日が無い MV はどの年にも入れない（推測しない）
  else if (type === "year") picked = cards.filter((card) => mvCardPublishedYear(card) === filter.year);
  else if (type === "favorite") {
    const favorites = new Set(favoriteSongIds);
    picked = cards.filter((card) => favorites.has(card.songId));
  }
  return { cards: picked.slice(), excludedNoCount: 0 };
}

// 絞り込みの選択肢（画面の1つの選ぶ欄）。{ value, label, count, group } の配列。count は今のデータで当てはまる本数
//   value の形："all"・"recent"・"title"・"coupling"・"favorite"・"views:10000000"・"work:single-18"・"year:2025"（v469）
export function listMvGalleryFilterOptions(cards, { favoriteSongIds = [], now = new Date() } = {}) {
  const count = (filter) => filterMvGalleryCards(cards, filter, { favoriteSongIds, now }).cards.length;
  const options = [
    { value: "all", label: "すべての MV", count: cards.length, group: "main" },
    { value: "recent", label: "最近1年に公開", count: count({ type: "recent" }), group: "main" },
    { value: "title", label: "表題曲", count: count({ type: "title" }), group: "main" },
    { value: "coupling", label: "カップリング曲", count: count({ type: "coupling" }), group: "main" },
    { value: "favorite", label: "お気に入り曲", count: count({ type: "favorite" }), group: "main" },
  ];
  MV_GALLERY_VIEW_STEPS.forEach((step) => {
    options.push({ value: `views:${step}`, label: `${formatMilestoneViews(step)}以上`, count: count({ type: "views", minViews: step }), group: "views" });
  });
  // 作品は発売の新しい順（ギャラリーの既定の並びと同じ向き）
  const works = [...new Set(cards.map((card) => card.workId).filter(Boolean))].sort(
    (a, b) => Math.max(...cards.filter((c) => c.workId === b).map((c) => SONG_ORDER.get(c.songId) ?? 0)) - Math.max(...cards.filter((c) => c.workId === a).map((c) => SONG_ORDER.get(c.songId) ?? 0))
  );
  works.forEach((workId) => options.push({ value: `work:${workId}`, label: galleryWorkLabel(workId) || workId, count: count({ type: "work", workId }), group: "work" }));
  // 【v469】公開年（新しい年から。1本もない年は出さない）
  listMvGalleryYears(cards).forEach((year) => options.push({ value: `year:${year}`, label: `${year}年に公開`, count: count({ type: "year", year }), group: "year" }));
  return options;
}

// 【v469】カードの公開年（数）か null。公開日（YYYY-MM-DD）が無い・読めないときは null（推測しない）
export function mvCardPublishedYear(card) {
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(String(card?.publishedOn ?? ""));
  return match ? Number(match[1]) : null;
}

// 【v469】公開年の一覧（新しい年から）。公開日のある MV がある年だけ
export function listMvGalleryYears(cards) {
  return [...new Set(cards.map(mvCardPublishedYear).filter((year) => year !== null))].sort((a, b) => b - a);
}

// 選ぶ欄の value → filter
export function parseMvGalleryFilterValue(value) {
  const text = String(value ?? "all");
  if (text.startsWith("views:")) return { type: "views", minViews: Number(text.slice(6)) };
  if (text.startsWith("work:")) return { type: "work", workId: text.slice(5) };
  if (/^year:\d{4}$/.test(text)) return { type: "year", year: Number(text.slice(5)) };
  return ["all", "recent", "title", "coupling", "favorite"].includes(text) ? { type: text } : { type: "all" };
}

// 【v467 mvx14】お気に入りの動画（js/favoriteVideos.js の動画 ID）→ 図鑑の動画。新しく登録した順。図鑑のデータに無い ID は出さない（保存からは消さない）
//   戻り値の1件：{ videoId, songId（曲が無ければ null）, title, kindLabel, isMainMv, target }
export function listFavoriteGalleryVideos(videoIds = []) {
  const byId = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
  return videoIds
    .slice()
    .reverse()
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((video) => {
      const badges = officialVideoBadges(video);
      const songId = video.songIds.find((id) => SONG_BY_ID.has(id)) ?? null;
      return Object.freeze({
        videoId: video.id,
        songId,
        title: songId ? SONG_BY_ID.get(songId).title : officialVideoFallbackTitle(video),
        kindLabel: badges[badges.length - 1],
        isMainMv: Boolean(video.isMainMv),
        target: videoTarget(video),
      });
    });
}

// ---- 最近公開された公式動画（全部の種類） ----

// 公開日を自動の取得から読めているか（false のときは MV 本編の台帳の日だけ＝ほかの種類は日が分からないので出せない）
export function officialVideoDatesFromStats() {
  return getOfficialVideoStatsState().state === "ready";
}

// 動画を押したときの行き先：曲のある動画は曲のページのその動画へ／曲の無い公演の映像は「公演から探す」のその動画へ／
// どちらでもない（曲につながないメイキング）は YouTube の動画のページ
function videoTarget(video) {
  if (video.songIds.length) return Object.freeze({ songId: video.songIds[0], focusVideoId: video.id });
  if (video.show && ["live", "concert"].includes(video.kind)) return Object.freeze({ tab: "shows", focusVideoId: video.id });
  return Object.freeze({ url: youtubeWatchUrl(video.id) });
}

// 【v465 gal12】［すべて見る］の種類の絞り込み（MV_GALLERY_RECENT_TYPES の value）に当てはまるか
export function recentVideoMatchesType(video, type) {
  const topic = officialVideoIsTopicAudio(video);
  switch (type) {
    case "all":
      return true;
    case "audio":
      return topic;
    case "other":
      // 音楽の種類（入れる種類を並べた OFFICIAL_VIDEO_MUSIC_KINDS）に入らないものは、みな「そのほか」。
      // 種類が増えても（例：トーク talk）、最初の列には混ざらず、ここで見られる
      return !topic && !isMusicOfficialVideo(video);
    case "mv":
      return !topic && video.kind === "mv";
    case "live":
      return !topic && (video.kind === "live" || video.kind === "concert");
    case "singing":
      return !topic && (video.kind === "singing" || video.kind === "acoustic");
    case "fancam":
      return !topic && video.variant === "fancam";
    case "dance-practice":
    case "dance":
    case "making":
      return !topic && video.kind === type;
    default:
      return isMusicOfficialVideo(video); // "music"・知らない値
  }
}

// 公開日の新しい順。limit（件数。省略で全部）・kinds（種類のキーの配列）・mainMvOnly（MV 本編だけ）・type（【v465】［すべて見る］の種類）
// 入れないもの：公開日の分からない動画、最後の自動の確認で見られなかった動画。
// Topic の音源（YouTube が自動で作る動画で、公式の投稿ではない）は、type が "all"・"audio" のときだけ入れる（type を渡さないときは v463 のまま入れない）
export function listRecentOfficialVideos({ limit = null, kinds = null, mainMvOnly = false, type = null, now = new Date() } = {}) {
  const rows = [];
  listAllOfficialVideos().forEach((video, index) => {
    if (type ? !recentVideoMatchesType(video, type) : officialVideoIsTopicAudio(video)) return;
    if (mainMvOnly && !video.isMainMv) return;
    if (kinds && !kinds.includes(video.kind)) return;
    if (isVideoReportedUnavailable(video.id)) return;
    const published = officialVideoPublishedOn(video, { now });
    if (!published) return;
    rows.push({ video, index, publishedOn: published.date });
  });
  rows.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || Number(b.video.isMainMv) - Number(a.video.isMainMv) || a.index - b.index);
  const picked = Number.isFinite(limit) && limit > 0 ? rows.slice(0, limit) : rows;
  return picked.map(({ video, publishedOn }) => {
    const badges = officialVideoBadges(video);
    return Object.freeze({
      videoId: video.id,
      kind: video.kind,
      badges: Object.freeze(badges),
      kindLabel: badges.join("・"),
      songIds: video.songIds,
      title: officialVideoFallbackTitle(video),
      label: video.label,
      publishedOn,
      isMainMv: Boolean(video.isMainMv),
      isMusic: isMusicOfficialVideo(video),
      isTopicAudio: officialVideoIsTopicAudio(video),
      variant: video.variant ?? null,
      seriesKey: officialVideoSeriesKey(video),
      thumbnailUrl: officialVideoThumbnailUrl(video.id),
      watchUrl: youtubeWatchUrl(video.id),
      target: videoTarget(video),
    });
  });
}

// 【v465 gal12】ギャラリーの最初の列「最近公開された公式動画」。決まり（説明できる単純な形。NOTES §2）：
//   1. 音楽の動画だけ（js/officialVideos.js の isMusicOfficialVideo。トーク・Topic の音源は［すべて見る］で見る）
//   2. 公開から days 日（365日）以内だけ（古い動画を最近に見せない）
//   3. 同じ企画（同じ曲の一連の動画・同じ公演の映像）は perSeries 本（2本）まで。公式 MV の本編があれば、それを先に選ぶ
//   3b.【v465 取りまとめ】企画が違っても、同じ曲は perSong 本（2本）まで（公式 MV の本編を先に選ぶ）
//   4. 並びは公開日の新しい順（人気・再生回数の順にはしない）。limit 本（8本）まで
// 戻り値：{ videos, inWindow（期間内の音楽の動画の数）, latest（期間に関係なく、いちばん新しい音楽の動画。無い列の案内に使う）,
//          hiddenOtherCount（期間内の「そのほか」の数）, hiddenAudioCount（期間内の Topic の音源の数）, days }
export function listRecentMusicStrip({ now = new Date(), limit = MV_GALLERY_RECENT_VIDEO_LIMIT, days = MV_GALLERY_RECENT_VIDEO_DAYS, perSeries = MV_GALLERY_RECENT_PER_SERIES, perSong = MV_GALLERY_RECENT_PER_SONG } = {}) {
  const today = todayJst(now);
  const within = (video) => {
    const age = daysBetween(video.publishedOn, today);
    return age !== null && age >= 0 && age <= days;
  };
  const all = listRecentOfficialVideos({ type: "all", now });
  const music = all.filter((video) => video.isMusic);
  const inWindow = music.filter(within);
  const byId = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
  const picked = pickOfficialVideosBySeries(
    inWindow.map((row) => ({ video: byId.get(row.videoId), row })),
    { perSeries, perSong, limit }
  ).map((entry) => entry.row);
  const hidden = all.filter((video) => !video.isMusic && within(video));
  return {
    videos: picked,
    inWindow: inWindow.length,
    latest: music.find((video) => daysBetween(video.publishedOn, today) >= 0) ?? null,
    hiddenOtherCount: hidden.filter((video) => !video.isTopicAudio).length,
    hiddenAudioCount: hidden.filter((video) => video.isTopicAudio).length,
    days,
  };
}

// 【v465 gal12】［すべて見る］の種類の選ぶ欄。{ value, label, count } の配列（count は公開日の分かる本数）。
// 0本の種類は出さない（"music"・"all" はいつも出す）
export function listRecentVideoTypeOptions({ now = new Date() } = {}) {
  const all = listRecentOfficialVideos({ type: "all", now });
  const byId = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
  return MV_GALLERY_RECENT_TYPES.map((type) => ({
    value: type.value,
    label: type.label,
    count: all.filter((row) => recentVideoMatchesType(byId.get(row.videoId), type.value)).length,
  })).filter((option) => option.count > 0 || option.value === "music" || option.value === "all");
}

// ---- 再生記念（公式の発表の記録） ----

function toMilestone(entry, today, days) {
  const age = daysBetween(entry.announcedOn, today);
  const song = SONG_BY_ID.get(entry.songId);
  // サムネイル・見る先は、お祝いの対象の動画（ふつうは公式 MV。ライブ映像のお祝いはそのライブ映像）。同じ動画の ID で揃える
  const videoId = entry.videoId;
  return Object.freeze({
    songId: entry.songId,
    title: song?.title ?? "",
    videoId,
    mvVideoId: mainMvVideoId(entry.songId),
    thumbnailUrl: officialVideoThumbnailUrl(videoId),
    watchUrl: youtubeWatchUrl(videoId),
    kind: entry.kind,
    views: entry.views,
    viewsLabel: formatMilestoneViews(entry.views),
    announcedOn: entry.announcedOn,
    achievedOn: entry.achievedOn ?? null,
    source: entry.source,
    officialTiming: entry.officialTiming ?? null,
    note: entry.note ?? null,
    isRecent: age !== null && age >= 0 && age <= days,
    target: Object.freeze({ songId: entry.songId, focusVideoId: videoId }),
  });
}

// entries：ふだんは公式の発表の記録（js/data/mvMilestones.js）。【v465 gal12】テスト・画面の確かめでは作ったデータを渡せる（記録の方は変えない）
function allMilestones({ now, days, entries = MV_MILESTONES }) {
  const today = todayJst(now);
  return entries.filter((entry) => SONG_BY_ID.has(entry.songId))
    .map((entry, index) => ({ milestone: toMilestone(entry, today, days), index }))
    .sort((a, b) => b.milestone.announcedOn.localeCompare(a.milestone.announcedOn) || a.index - b.index)
    .map(({ milestone }) => milestone);
}

// 最近の再生記念（発表から days 日まで）。発表の新しい順
export function listRecentMvMilestones({ now = new Date(), days = MV_GALLERY_RECENT_MILESTONE_DAYS, entries = MV_MILESTONES } = {}) {
  return allMilestones({ now, days, entries }).filter((milestone) => milestone.isRecent);
}

// 過去の再生記念（最近でないもの全部）。発表の新しい順。最近の分と合わせると、記録はいつも全部（今は27件）
export function listPastMvMilestones({ now = new Date(), days = MV_GALLERY_RECENT_MILESTONE_DAYS, entries = MV_MILESTONES } = {}) {
  return allMilestones({ now, days, entries }).filter((milestone) => !milestone.isRecent);
}

// ---- 再生回数の1行（ギャラリーの上に1回だけ出す。カードごとに日時を繰り返さない） ----
// 言い方は js/officialVideos.js の describeVideoViewCount・describeStatsState と同じ決まり（0回と出さない・日時・3日で「最新の数ではありません」・30日で出さない）
export function describeMvGalleryViewCounts(cards, { now = new Date() } = {}) {
  const state = getOfficialVideoStatsState();
  const missing = cards.filter((card) => !card.views).length;
  if (state.state === "ready") {
    const when = formatFetchedAtJst(state.data.fetchedAt);
    const stale = isViewCountStale({ fetchedAt: state.data.fetchedAt }, { now });
    const base = `再生回数は ${when} 時点・YouTube`;
    return { status: stale ? "stale" : "fresh", missing, text: stale ? `${base}（自動の取得が止まっているため、最新の数ではありません）` : base };
  }
  const texts = {
    loading: "再生回数を読み込み中…",
    offline: "オフラインのため、再生回数は表示していません",
    error: "再生回数を読み込めませんでした（あとで開き直すと読み直します）",
    invalid: "再生回数を読み込めませんでした（あとで開き直すと読み直します）",
    expired: "再生回数は、自動の取得が止まっているため表示していません",
  };
  return { status: state.state in texts ? state.state : "pending", missing, text: texts[state.state] ?? "再生回数は準備中です" };
}

// ---- 【v466 mvx13】今日の MV：A「今日のおすすめ MV」と B「MV 公開記念日」（本人の依頼 2026-12-25【2】A・B。記録：C:\EqualLove-ai-lab\v466\mvx13\NOTES.md） ----
// 【A の決まり】
//   - 日本時間の日付だけで決める（同じ日に開き直しても、同じ1本。端末・人で変わらない。保存もしない）。
//   - 選ぶ元は公式 MV の本編すべて（songs.js の youtubeUrl。表題曲・カップリング・アルバム・配信・昔の曲を区別しない）。
//   - 再生回数・人気・お気に入り・公開日の新しさは使わない（自動の取得のデータが読めても読めなくても、同じ1本）。
//   - 平等に回す：MV の数（N本）を1回りとして、1回りの中では同じ MV が2回出ない（N日で全部の MV が1回ずつ）。
//     1回りごとの順は、回りの番号から作る決まった並べかえ（乱数の種＝回りの番号。だれが計算しても同じ）。
//     回りの変わり目で、前の回りの最後と同じ MV が続かないようにする（続くときは1番目と2番目を入れかえる）。
//   - 【v467】回りの変わり目の間隔・新しい MV の入れ方は、下の「今日のおすすめ MV の回し方」の段（v466 の「MV が増えると並びが全部変わる」をやめた）。
// 【B の決まり】
//   - 公開日は MV の台帳（js/data/seichiMvLedger.js の publishedAt。年・月・日のそろった日付だけ）だけを使う。
//     YouTube API から取った公開日（data/official-video-stats.json の publishedOn。取得から30日の期限つき）は使わない：
//     期限やオフラインで記念日が出たり消えたりしないため。台帳の日は「今日はイコラブの何の日？」の MV の公開日と同じ（js/onThisDayData.js の buildMvEvents）。
//     2026-12-26 に数えたとき、公式 MV 79本の台帳の日は、自動の取得の公開日と 79本とも同じだった（NOTES §2）。
//   - 公開日の無い MV・公式 MV でない曲は出さない（発売日などから推測しない）。今年より前の年に公開された MV だけ（「N年前の今日」）。
//   - うるう年でない年の2月28日は、2月29日に公開された MV も出す（何の日と同じ決まり）。

const MV_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// 日本時間の日付 → 1970-01-01 から数えた日の番号
function jstDayNumber(now) {
  return Math.round(Date.parse(`${todayJst(now)}T00:00:00Z`) / DAY_MS);
}

// 決まった並べかえ用の小さな乱数（mulberry32。種が同じなら、どの端末でも同じ並び）
function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 【v467 mvx14】今日のおすすめ MV の回し方（本人の依頼 2026-12-27【1】。記録：C:\EqualLove-ai-lab\v467\mvx14\NOTES.md §2） ----
// 【決まり】
//   - 1回り（MV の数の日数）の中では同じ MV が2回出ない。回りごとに並びを変える（種＝回りの番号。だれが計算しても同じ）。
//   - v467 から、回りの変わり目では「前の回りの終わりの半分」に出た MV を、次の回りの初めの半分に入れない
//     → 同じ MV がふたたび出るまで、少なくとも MV の数の半分＋1日あく（79本なら 40日。v466 は「2日続かない」だけだった）。
//   - 新しい MV：台帳の公開日（または下の TODAY_MV_JOIN_DATES）の次の日から、その時の回りの「まだ出ていない日」のどこかに1本差しこむ。
//     → 差しこむ前の日（すでに出た日）は変わらない。差しこんだ日より後の、その回りの日だけが1日ずつ後ろへずれる。次の回りから全部の MV で回る。
//   - 起点の日（TODAY_MV_SCHEDULE_BASE）を含む回りまでは v466 と同じ並び（公開したその日に、今日のおすすめが変わらない）。
//   - 再生回数・人気・お気に入り・表題曲かどうかは使わない。日付は日本時間（0:00 で次の日。端末の地域の時計に頼らない）。
// 【MV を足すとき（保守）】
//   - 新しい MV（公開日が起点より後）：songs.js の youtubeUrl と台帳の publishedAt を足すだけ（何もしなくても上の決まりで入る）。
//   - 昔の MV をあとから見つけて足す・公開から日がたってから足す：TODAY_MV_JOIN_DATES に「足した日」を書く（書かないと、起点から並びが全部変わる。
//     テストの「起点の時点の MV の数」が TODAY_MV_BASE_POOL_SIZE と合わなくなって気づける）。
//   - MV を消す（songs.js から外す）と並びが変わる。消さずに「見られない」の印にする方が並びは変わらない。

// 起点の日（日本時間）。この日を含む回りまでは v466 と同じ並び
export const TODAY_MV_SCHEDULE_BASE = "2026-12-27";
// 起点の時点の公式 MV の数（見張りの数。テストでだけ使う）
export const TODAY_MV_BASE_POOL_SIZE = 79;
// 回しに入れる日を手で決める MV（{ 曲の ID: "YYYY-MM-DD"（日本時間）}）。昔の MV をあとから足すときに書く（上の【MV を足すとき】）
export const TODAY_MV_JOIN_DATES = Object.freeze({});

// 台帳の公開日（回しに入れる日を決めるためだけに読む。記念日の表示の決まり〈mvLedgerPublishedOn〉とは分ける：記念日を止めても回し方は変えない）
function ledgerRawPublishedOn(songId, videoId, ledger) {
  const entry = ledger.find((item) => item.songId === songId && item.mv === "official" && String(item.videoUrl ?? "").includes(videoId));
  const value = String(entry?.publishedAt ?? "");
  return MV_DAY_PATTERN.test(value) ? value : null;
}

// 「今日のおすすめ」の元：公式 MV の本編すべて。曲の ID の順（データの書き順・再生回数に左右されない）。
// joinOn：回しに入れる日（起点より後に公開・追加された MV だけ。起点の時点からある MV は null）
export function listTodayMvPool({ songs = SONGS, ledger = SEICHI_MV_LEDGER, joinDates = TODAY_MV_JOIN_DATES } = {}) {
  return songs
    .map((song) => ({ songId: song.id, videoId: mainMvVideoId(song.id) }))
    .filter((entry) => entry.videoId)
    .map((entry) => {
      const join = MV_DAY_PATTERN.test(String(joinDates[entry.songId] ?? "")) ? joinDates[entry.songId] : ledgerRawPublishedOn(entry.songId, entry.videoId, ledger);
      return Object.freeze({ ...entry, joinOn: join && join > TODAY_MV_SCHEDULE_BASE ? join : null });
    })
    .sort((a, b) => (a.songId < b.songId ? -1 : a.songId > b.songId ? 1 : 0));
}

// 回り（cycle）ごとの並び（並べかえだけ。回りの変わり目の直しはしない）。v466 と同じ
function rawCycleOrder(pool, cycle) {
  const order = pool.slice();
  const random = seededRandom(0x9e3779b1 ^ Math.imul(cycle + 1, 0x85ebca6b) ^ pool.length);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// v466 の回りの並び（前の回りの最後と同じ MV が最初に来たら、1番目と2番目を入れかえる）。起点を含む回りまでと、起点より前の日に使う
export function todayMvCycleOrder(pool, cycle) {
  const order = rawCycleOrder(pool, cycle);
  if (order.length > 1) {
    const previous = rawCycleOrder(pool, cycle - 1);
    if (order[0].songId === previous[previous.length - 1].songId) [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
}

// 【v467】起点より後の回りの並び：前の回りの終わりの半分に出た MV を、この回りの初めの半分に入れない（並べかえの順のまま後ろへ回す）
function spacedCycleOrder(members, cycle, previousOrder) {
  const order = rawCycleOrder(members, cycle);
  const half = Math.floor(members.length / 2);
  if (half < 1) return order;
  const recent = new Set(previousOrder.slice(-half).map((entry) => entry.songId));
  const front = [];
  const rest = [];
  order.forEach((entry) => (front.length < half && !recent.has(entry.songId) ? front : rest).push(entry));
  return front.concat(rest);
}

// 曲の ID から決まった数（差しこむ場所を決める種。FNV-1a）
function hashSongId(songId) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < songId.length; i += 1) hash = Math.imul(hash ^ songId.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

function dayNumberOfYmd(ymd) {
  return Math.round(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);
}

// 起点からの回りを、日付の順に組み立てる（元が同じなら作り直さない）。{ initial, firstStart, cycles: [{ cycle, start, order }], joiners, next }
const scheduleCache = new Map();
function scheduleFor(pool) {
  const key = pool.map((entry) => `${entry.songId}:${entry.videoId}:${entry.joinOn ?? ""}`).join("|");
  let schedule = scheduleCache.get(key);
  if (schedule) return schedule;
  let initial = pool.filter((entry) => !entry.joinOn);
  if (!initial.length) initial = pool.slice(); // 全部が「あとから」のとき（テストのみ）は、全部を起点の MV とみなす
  const initialIds = new Set(initial.map((entry) => entry.songId));
  const joiners = pool
    .filter((entry) => !initialIds.has(entry.songId))
    .map((entry) => ({ entry, eligible: dayNumberOfYmd(entry.joinOn) + 1 })) // 公開の次の日から（公開の日の朝はまだ見られないことがある）
    .sort((a, b) => a.eligible - b.eligible || (a.entry.songId < b.entry.songId ? -1 : 1));
  const firstCycle = Math.floor(dayNumberOfYmd(TODAY_MV_SCHEDULE_BASE) / initial.length);
  schedule = { initial, firstStart: firstCycle * initial.length, firstCycle, cycles: [], joiners, nextJoiner: 0 };
  if (scheduleCache.size > 20) scheduleCache.clear(); // テストで多くの元を作ったときに増え続けないように
  scheduleCache.set(key, schedule);
  return schedule;
}

// 次の回りを1つ作る（差しこみも含めて、回りの長さが決まる）
function extendSchedule(schedule) {
  const last = schedule.cycles[schedule.cycles.length - 1];
  const cycle = last ? last.cycle + 1 : schedule.firstCycle;
  const start = last ? last.start + last.order.length : schedule.firstStart;
  const members = schedule.initial.slice();
  let index = 0;
  while (index < schedule.nextJoiner) members.push(schedule.joiners[index++].entry);
  while (schedule.nextJoiner < schedule.joiners.length && schedule.joiners[schedule.nextJoiner].eligible <= start) {
    members.push(schedule.joiners[schedule.nextJoiner++].entry);
  }
  members.sort((a, b) => (a.songId < b.songId ? -1 : a.songId > b.songId ? 1 : 0));
  const order = last ? spacedCycleOrder(members, cycle, last.order) : todayMvCycleOrder(members, cycle);
  // この回りの途中で入る MV：入る日より後の「まだの日」のどこかへ（すでに出た日は変えない）
  while (schedule.nextJoiner < schedule.joiners.length && schedule.joiners[schedule.nextJoiner].eligible < start + order.length) {
    const { entry, eligible } = schedule.joiners[schedule.nextJoiner++];
    const from = eligible - start;
    const random = seededRandom(hashSongId(entry.songId) ^ Math.imul(cycle + 1, 0x27d4eb2d));
    order.splice(from + Math.floor(random() * (order.length - from + 1)), 0, entry);
  }
  schedule.cycles.push({ cycle, start, order });
}

// その日の1本と、回りの中の位置。{ entry, cycle, position, length }
function scheduledEntry(pool, day) {
  const schedule = scheduleFor(pool);
  if (day < schedule.firstStart) {
    // 起点より前の日：v466 と同じ（起点の時点の MV だけで回す）
    const size = schedule.initial.length;
    const cycle = Math.floor(day / size);
    const position = day - cycle * size;
    return { entry: todayMvCycleOrder(schedule.initial, cycle)[position], cycle, position, length: size };
  }
  let found = null;
  while (!found) {
    const last = schedule.cycles[schedule.cycles.length - 1];
    if (!last || day >= last.start + last.order.length) {
      extendSchedule(schedule);
      continue;
    }
    // 作り終えた回りの中を後ろから探す（ふつうは最後の回り）
    for (let i = schedule.cycles.length - 1; i >= 0 && !found; i -= 1) {
      const item = schedule.cycles[i];
      if (day >= item.start) found = { entry: item.order[day - item.start], cycle: item.cycle, position: day - item.start, length: item.order.length };
    }
  }
  return found;
}

// 今日のおすすめ MV（1本）。{ songId, title, videoId, thumbnailUrl, watchUrl, publishedOn, cycle, position, poolSize, target } か null（MV が無いとき）
//   poolSize：その回りの長さ（ふだんは MV の数。途中で MV が入った回りは、そのぶん長い）
export function pickTodaysMv({ now = new Date(), pool = listTodayMvPool() } = {}) {
  if (!pool.length) return null;
  const { entry, cycle, position, length } = scheduledEntry(pool, jstDayNumber(now));
  const song = SONG_BY_ID.get(entry.songId);
  const video = listAllOfficialVideos().find((item) => item.id === entry.videoId && item.isMainMv);
  return Object.freeze({
    songId: entry.songId,
    title: song?.title ?? "",
    videoId: entry.videoId,
    thumbnailUrl: officialVideoThumbnailUrl(entry.videoId),
    watchUrl: youtubeWatchUrl(entry.videoId),
    // 公開日の表示は「すべての MV」のカードと同じ（自動の取得の日。無ければ台帳の日）。選ぶことには使わない
    publishedOn: video ? officialVideoPublishedOn(video, { now })?.date ?? null : null,
    unavailable: isVideoReportedUnavailable(entry.videoId),
    cycle,
    position,
    poolSize: length,
    target: Object.freeze({ songId: entry.songId, focusVideoId: entry.videoId }),
  });
}

function isLeapYearNumber(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// B の日付：MV の台帳の公開日（年・月・日のそろった、暦にある日だけ）。読めなければ null（推測しない）
export function mvLedgerPublishedOn(entry) {
  const match = MV_DAY_PATTERN.exec(String(entry?.publishedAt ?? ""));
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const last = [31, isLeapYearNumber(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return month >= 1 && month <= 12 && day >= 1 && day <= last ? entry.publishedAt : null;
}

// 【v467 mvx14】記念日に使う日付（info14 の台帳の「根拠の種類」に合わせた。C:\EqualLove-ai-lab\v467\info14\NOTES.md「mvx14 へ」）。
//   js/data/seichiMvLedger.js の mvAnniversaryDate の順：独立した根拠（公式 NEWS など）の台帳の日 → YouTube Data API の公開日 →
//   （切り替え MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES が true のときだけ）2026-12-03 にページを読んだ日。
//   API の公開日は、YouTube の同意のあと（hasYoutubeConsent）かつ自動の取得の期限内（videoPublishedOn が 30日を過ぎたら null）のときだけ渡す。
//   切り替えは台帳のファイルの1行（本人の判断）。allowYoutubePageDates はテストで両方の形を確かめるときだけ渡す。
function anniversaryDateOf(entry, { now, allowYoutubePageDates = MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES } = {}) {
  const videoId = youtubeVideoIdFromUrl(entry?.videoUrl);
  let apiPublishedOn = null;
  try {
    apiPublishedOn = videoId && hasYoutubeConsent() ? videoPublishedOn(videoId, { now }) : null;
  } catch {
    apiPublishedOn = null;
  }
  const picked = mvAnniversaryDate(entry, { apiPublishedOn, allowYoutubePageDates });
  return picked ? mvLedgerPublishedOn({ publishedAt: picked.date }) : null; // 暦にある日だけ（今までの決まり）
}

// MV 公開記念日：今日（日本時間）の月日に、去年までに公開された公式 MV。公開の新しい年から（「1年前」が先頭）。
// 戻り値の1件：{ songId, title, videoId, thumbnailUrl, publishedOn, yearsAgo, leapShift, yearsAgoLabel, target }
export function listMvAnniversaries({ now = new Date(), ledger = SEICHI_MV_LEDGER, allowYoutubePageDates = MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES } = {}) {
  const today = todayJst(now);
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  const wanted = new Map([[md, false]]);
  if (md === "02-28" && !isLeapYearNumber(year)) wanted.set("02-29", true);
  const rows = [];
  ledger.forEach((entry) => {
    if (entry.mv !== "official" || !SONG_BY_ID.has(entry.songId)) return;
    const date = anniversaryDateOf(entry, { now, allowYoutubePageDates });
    if (!date || !wanted.has(date.slice(5))) return;
    const published = Number(date.slice(0, 4));
    if (published >= year) return; // 今年の分は「記念日」ではない（公開した日そのもの・まだ来ていない日）
    const videoId = youtubeVideoIdFromUrl(entry.videoUrl);
    if (!videoId) return;
    const leapShift = wanted.get(date.slice(5));
    const yearsAgo = year - published;
    rows.push(
      Object.freeze({
        songId: entry.songId,
        title: SONG_BY_ID.get(entry.songId).title,
        videoId,
        thumbnailUrl: officialVideoThumbnailUrl(videoId),
        publishedOn: date,
        yearsAgo,
        leapShift,
        yearsAgoLabel: leapShift ? `${yearsAgo}年前の2月29日` : `${yearsAgo}年前の今日`,
        target: Object.freeze({ songId: entry.songId, focusVideoId: videoId }),
      })
    );
  });
  return rows.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.songId.localeCompare(b.songId));
}

// ギャラリーの「今日の MV」の中身。{ date（"YYYY-MM-DD"）, anniversaries, pick（今日のおすすめ。記念日の MV と同じなら null）, pickIsAnniversary }
//   ledger：テスト・画面の確かめで作った台帳を渡すときだけ（ふだんは MV の台帳）
export function describeTodayMvs({ now = new Date(), ledger = SEICHI_MV_LEDGER, seasons = MV_SEASON_FEATURES } = {}) {
  const anniversaries = listMvAnniversaries({ now, ledger });
  const pick = pickTodaysMv({ now });
  const same = Boolean(pick && anniversaries.some((row) => row.songId === pick.songId));
  const shownPick = same ? null : pick;
  // 【v469】季節の MV（その季節の間だけ1行。同じ曲がもう出ていれば出さない）
  const season = pickSeasonMv({ now, ledger, features: seasons, exclude: [...anniversaries.map((row) => row.songId), ...(shownPick ? [shownPick.songId] : [])] });
  return { date: todayJst(now), anniversaries, pick: shownPick, pickIsAnniversary: same, season };
}

// ---- 【v469・本人の依頼【5】B】季節の MV 特集 ----
// 季節に関係することが明確な曲だけ：曲名にその季節の言葉がはっきり入っている曲（推測しない・歌詞からは選ばない）。
// 【v471 data 係（本人の依頼 §10「ナツマトペなど季節との関係が明確な曲は追加して構いません。根拠のない分類はしない」）】
//   曲名に季節の言葉が無くても、公式の発表（レーベル・公式サイト）がその季節の曲だとはっきり書いている曲は足してよい。
//   そのときは officialBasis に、曲ごとの根拠（発表の URL と、その発表の言葉）を書く（tests/mvGalleryV469.test.js が見張る）。
//   記録：C:\EqualLove-ai-lab\v471\data\NOTES.md の §4
// その季節の間（日本時間・両端を含む）だけ、今日の MV の下に1行出す。何曲かあるときは日付で1曲（みんな同じ・毎日かわる）。
// 曲を足すときは、ここに書くだけ（公式 MV が台帳に無い曲は出ない）。
export const MV_SEASON_FEATURES = Object.freeze([
  Object.freeze({
    key: "spring",
    label: "春の MV",
    from: "03-15",
    to: "04-15",
    songIds: Object.freeze(["sakura-no-saku-oto-ga-shita", "kimi-no-dai-3-button"]),
    reason: "曲名に「桜」／公式の発表で「卒業ソング」",
    officialBasis: Object.freeze({
      "kimi-no-dai-3-button": Object.freeze({
        url: "https://prtimes.jp/main/html/rd/p/000004100.000013546.html",
        words: "爽やかな卒業ソング",
        note: "株式会社ソニー・ミュージックレーベルズの発表（2024-03-05・MV 公開の日）。卒業の季節（3月）の曲として春に入れる",
      }),
    }),
  }),
  Object.freeze({
    key: "summer",
    label: "夏の MV",
    from: "07-01",
    to: "08-31",
    songIds: Object.freeze(["natsumatsuri-koishitau", "natsumatope", "natsunagori-summer-tune", "umi-to-lemon-tea", "koi-hajimemashita"]),
    reason: "曲名に「夏」「ナツ」「サマー」／公式の発表で「サマーソング」",
    officialBasis: Object.freeze({
      "umi-to-lemon-tea": Object.freeze({
        url: "https://prtimes.jp/main/html/rd/p/000004285.000013546.html",
        words: "切ないサマーソング",
        note: "株式会社ソニー・ミュージックレーベルズの発表（2024-07-30・MV 公開の告知）",
      }),
      "koi-hajimemashita": Object.freeze({
        url: "https://prtimes.jp/main/html/rd/p/000004966.000013546.html",
        words: "キュートなサマーラブソング",
        note: "株式会社ソニー・ミュージックレーベルズの発表（2026-08-14・MV 公開の日）の題",
      }),
    }),
  }),
  Object.freeze({ key: "christmas", label: "クリスマスの MV", from: "12-01", to: "12-25", songIds: Object.freeze(["bokura-no-seifuku-christmas"]), reason: "曲名に「クリスマス」" }),
]);

// 今日が季節の間なら { key, label, songId, title, videoId, publishedOn, target }。間でない・出せる曲が無いときは null
export function pickSeasonMv({ now = new Date(), ledger = SEICHI_MV_LEDGER, features = MV_SEASON_FEATURES, exclude = [] } = {}) {
  const monthDay = todayJst(now).slice(5);
  const feature = features.find((item) => item.from <= monthDay && monthDay <= item.to);
  if (!feature) return null;
  const skip = new Set(exclude);
  const songs = feature.songIds
    .map((songId) => {
      const entry = ledger.find((row) => row.songId === songId && row.mv === "official");
      const videoId = entry ? youtubeVideoIdFromUrl(entry.videoUrl ?? "") : null;
      return videoId && SONG_BY_ID.has(songId) ? { songId, videoId } : null;
    })
    .filter(Boolean);
  if (!songs.length || songs.every((song) => skip.has(song.songId))) return null;
  const choices = songs.filter((song) => !skip.has(song.songId));
  const chosen = choices[((jstDayNumber(now) % choices.length) + choices.length) % choices.length];
  const video = listAllOfficialVideos().find((item) => item.id === chosen.videoId && item.isMainMv);
  return Object.freeze({
    key: feature.key,
    label: feature.label,
    songId: chosen.songId,
    title: SONG_BY_ID.get(chosen.songId).title,
    videoId: chosen.videoId,
    publishedOn: video ? officialVideoPublishedOn(video, { now })?.date ?? null : null,
    target: Object.freeze({ songId: chosen.songId, focusVideoId: chosen.videoId }),
  });
}
