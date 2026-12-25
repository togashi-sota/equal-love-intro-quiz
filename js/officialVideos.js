// 「MV・公式動画図鑑」の中身を組み立てる部品（2026-12-23 v460 mv9 新設）。DOM に触れない（テストと質問AI から直接呼べるように）。
//
// 【データの持ち主】
//   - 曲の公式 MV（本編）：js/data/songs.js の youtubeUrl（youtubeKind が無い曲）。MV でない動画（振り付け・ライブ・音源）もここから足す
//   - そのほかの公式動画：js/data/officialVideos.js
//   - 公式が発表した再生回数の節目：js/data/mvMilestones.js（公式の発表の記録）
//   - 今の再生回数：data/official-video-stats.json（自動の取得。git に入れない。取得から30日で期限切れ）← loadOfficialVideoStats
// 【決まり】
//   - 並びは曲の発売順・作品の順（再生回数の順にはしない。人気の比べ・順位・点数を作らない）
//   - 公演全体のダイジェスト（scope "digest"）は、どの曲の動画としても出さない
//   - 再生回数は、取れた数字を取得の日時と一緒に出すだけ。取れないときは null（0 にしない・推測しない）
//   - 利用者の端末から YouTube の API は呼ばない（キーを端末に置かない）。読むのは自分のサイトの JSON だけ
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_CHANNELS, OFFICIAL_VIDEO_SHOWS } from "./data/officialVideos.js";
import * as OFFICIAL_VIDEO_DATA from "./data/officialVideos.js";
import { MV_MILESTONES, MV_MILESTONE_STEPS } from "./data/mvMilestones.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";

// 動画の種類。order は曲のページでの並び（MV → ダンス → ライブ → …）。図鑑の絞り込みもこの順
export const OFFICIAL_VIDEO_KINDS = Object.freeze({
  mv: Object.freeze({ label: "MV", order: 1 }),
  "dance-practice": Object.freeze({ label: "Dance Practice", order: 2 }),
  dance: Object.freeze({ label: "ダンス映像", order: 3 }),
  live: Object.freeze({ label: "ライブ映像", order: 4 }),
  concert: Object.freeze({ label: "公演の映像", order: 5 }),
  singing: Object.freeze({ label: "歌唱映像", order: 6 }),
  acoustic: Object.freeze({ label: "アコースティック", order: 7 }),
  making: Object.freeze({ label: "メイキング", order: 8 }),
  // 【v465 info12】トーク（歌の映像ではない、メンバーのおしゃべりの回。例：「それでは聴いてください」＝歌詞について2人で話す前口上の回）。
  //   前は「そのほか」に入れていた。MV ギャラリーの新着の列（音楽の種類だけ）には入れない。［すべて］と［トーク］の絞り込み・曲のページでは見られる
  talk: Object.freeze({ label: "トーク", order: 9 }),
  other: Object.freeze({ label: "そのほか", order: 10 }),
});

export const OFFICIAL_VIDEO_SCOPES = Object.freeze(["song", "multi", "medley", "digest"]);
// 【v463 mvui11】「＝LOVE - Topic」の音源の札・見出し（officialVideoIsTopicAudio）
export const OFFICIAL_VIDEO_AUDIO_BADGE = "音源";
export const OFFICIAL_VIDEO_STATS_PATH = "data/official-video-stats.json";
export const OFFICIAL_VIDEO_STATS_SCHEMA = 1;
export const OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS = 30;
// 【v461 wf10】取得からこの日数を過ぎた数字は、日時を添えたうえで「最新の数ではありません」と添える（30日を過ぎたら出さない）。
// ふだんは毎日1回取り直すので、3日たっているのは自動の取得が2回以上続けて止まったとき
export const OFFICIAL_VIDEO_STATS_STALE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));
// MV の台帳（公開日）を動画 ID で引く（youtubeVideoIdFromUrl は下の関数宣言。宣言は先に使える）
const MV_LEDGER_BY_VIDEO_ID = new Map(
  SEICHI_MV_LEDGER.map((entry) => [youtubeVideoIdFromUrl(entry.videoUrl), entry]).filter(([id]) => id)
);
// 曲の並び：発売日 → songs.js の順（同じ日のシングルは表題曲・カップリングの順に書いてある）
const SONG_ORDER = new Map(
  SONGS.map((song, index) => ({ song, index }))
    .sort((a, b) => String(a.song.releaseDate).localeCompare(String(b.song.releaseDate)) || a.index - b.index)
    .map(({ song }, order) => [song.id, order])
);

// YouTube の URL から動画 ID（watch?v=・youtu.be/・shorts/）。読めなければ null
export function youtubeVideoIdFromUrl(url) {
  const text = String(url ?? "");
  const match = text.match(/[?&]v=([A-Za-z0-9_-]{11})/) ?? text.match(/youtu\.be\/([A-Za-z0-9_-]{11})/) ?? text.match(/\/shorts\/([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export function youtubeWatchUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

// 公式のサムネイル（i.ytimg.com の mqdefault＝320×180）。画面は img で出すだけ（保存・加工・再配布しない。Service Worker も素通し）
export function officialVideoThumbnailUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

// 押したときだけ読み込む埋め込み（Cookie を使わない youtube-nocookie.com）。端末には何も保存しない
export function youtubeEmbedUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`;
}

// songs.js の youtubeUrl を図鑑の1本にする（youtubeKind：省略＝MV／choreography／live／audio）
const SONG_LINK_KIND = { choreography: "dance", live: "live", audio: "other" };
const SONG_LINK_LABEL = { mv: "公式 MV", choreography: "振り付け動画", live: "ライブ映像", audio: "公式の音源" };
function videoFromSongLink(song) {
  const id = youtubeVideoIdFromUrl(song.youtubeUrl);
  if (!id) return null;
  const linkKind = song.youtubeKind ?? "mv";
  return Object.freeze({
    id,
    // 【v461 mvdata10】音源の2本の投稿元は「＝LOVE - Topic」（videos.list の channelId で確かめた）。前は null で「投稿元」が出せなかった
    channel: linkKind === "audio" ? "topic" : "equallove",
    ...(linkKind === "audio" ? { variant: "official-audio" } : {}),
    kind: SONG_LINK_KIND[linkKind] ?? "mv",
    scope: "song",
    songIds: Object.freeze([song.id]),
    label: SONG_LINK_LABEL[linkKind] ?? "公式 MV",
    isMainMv: linkKind === "mv",
    fromSongsData: true,
  });
}

// 全部の公式動画（songs.js の分＋図鑑のデータ）。同じ動画 ID は図鑑のデータの方を使う（例：866 のライブ映像）
let allVideosCache = null;
export function listAllOfficialVideos() {
  if (allVideosCache) return allVideosCache;
  const byId = new Map();
  OFFICIAL_VIDEOS.forEach((video) => byId.set(video.id, Object.freeze({ ...video, isMainMv: false, fromSongsData: false })));
  SONGS.forEach((song) => {
    const video = videoFromSongLink(song);
    if (!video) return;
    if (byId.has(video.id)) {
      // 図鑑にもある動画が、曲の公式 MV でもあるとき（今は無い）は MV の印だけ足す
      if (video.isMainMv) byId.set(video.id, Object.freeze({ ...byId.get(video.id), isMainMv: true }));
      return;
    }
    byId.set(video.id, video);
  });
  allVideosCache = Object.freeze([...byId.values()]);
  return allVideosCache;
}

function compareVideosInSong(a, b) {
  if (a.isMainMv !== b.isMainMv) return a.isMainMv ? -1 : 1;
  const kindDiff = (OFFICIAL_VIDEO_KINDS[a.kind]?.order ?? 99) - (OFFICIAL_VIDEO_KINDS[b.kind]?.order ?? 99);
  if (kindDiff) return kindDiff;
  // 同じ種類の中では、全員の映像を先に、1人に寄った映像（Dance Focus・FAN CAM・ソロ Ver.）を後に
  const focusDiff = Number(a.memberIds?.length === 1) - Number(b.memberIds?.length === 1);
  if (focusDiff) return focusDiff;
  const yearDiff = (OFFICIAL_VIDEO_SHOWS[a.show]?.year ?? 0) - (OFFICIAL_VIDEO_SHOWS[b.show]?.year ?? 0);
  if (yearDiff) return yearDiff;
  return 0; // 同じ種類・同じ年は、データに書いた順（公開の順に書いてある）
}

// 【質問AI・画面から呼ぶ】その曲の公式動画（ダイジェストは入れない）。曲が無ければ空の配列
export function officialVideosForSong(songId) {
  if (!SONG_BY_ID.has(songId)) return [];
  return listAllOfficialVideos()
    .filter((video) => video.scope !== "digest" && video.songIds.includes(songId))
    .slice()
    .sort(compareVideosInSong);
}

// 種類ごとにまとめる（曲のページの見出し用）。[{ kind, label, videos }]
// 【v463 mvui11】Topic の音源（データの種類は "other" のまま）は、見出しだけ「音源」に分ける（kind "audio"・「そのほか」の前）。
//   データの種類・絞り込みのボタン（「そのほか」に入る）・質問AI の数え方は変えない
// 【v465 info12】「トーク」の種類を足したので、音源（音楽）はトークの前（メイキングとトークの間）に置く
const AUDIO_GROUP = Object.freeze({ kind: "audio", label: OFFICIAL_VIDEO_AUDIO_BADGE, order: (OFFICIAL_VIDEO_KINDS.talk.order ?? 9) - 0.5 });
export function groupVideosByKind(videos) {
  const groups = new Map();
  videos.forEach((video) => {
    const key = officialVideoIsTopicAudio(video) ? AUDIO_GROUP.kind : video.kind;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(video);
  });
  const orderOf = (key) => (key === AUDIO_GROUP.kind ? AUDIO_GROUP.order : OFFICIAL_VIDEO_KINDS[key]?.order ?? 99);
  const labelOf = (key) => (key === AUDIO_GROUP.kind ? AUDIO_GROUP.label : OFFICIAL_VIDEO_KINDS[key]?.label ?? key);
  return [...groups.entries()].sort((a, b) => orderOf(a[0]) - orderOf(b[0])).map(([kind, list]) => ({ kind, label: labelOf(kind), videos: list }));
}

// 曲の公式 MV（本編）の動画 ID。MV が無い曲は null
export function mainMvVideoId(songId) {
  const song = SONG_BY_ID.get(songId);
  if (!song || (song.youtubeKind ?? "mv") !== "mv") return null;
  return youtubeVideoIdFromUrl(song.youtubeUrl);
}

// 動画の説明の1行（公演名・会場・ほかの曲・メンバー）。画面と質問AI で同じ言い方にする
export function describeOfficialVideo(video, { forSongId = null } = {}) {
  const parts = [];
  const show = OFFICIAL_VIDEO_SHOWS[video.show];
  if (show) parts.push(show.name);
  if (video.venue) parts.push(video.venue);
  if (video.scope === "multi" || video.scope === "medley") {
    const others = video.songIds.filter((id) => id !== forSongId).map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean);
    if (others.length) parts.push(`${video.scope === "medley" ? "メドレー" : "ほかの曲"}：${others.join("・")}`);
  }
  return parts.join("／");
}

export function officialVideoChannel(video) {
  return OFFICIAL_VIDEO_CHANNELS[video.channel] ?? null;
}

export function officialVideoShow(video) {
  return OFFICIAL_VIDEO_SHOWS[video.show] ?? null;
}

export function memberNames(memberIds) {
  return (memberIds ?? []).map((id) => MEMBER_BY_ID.get(id)?.name).filter(Boolean);
}

// ---- 動画の札（種類・細かい形・公演の日・公開日）【v461 mvui10】 ----
// 画面のカードと質問AI で同じ言い方にするため、DOM に触れない形でここに置く。
// 細かい形（variant）は mvdata10 が js/data/officialVideos.js に足す項目（v461\mvdata10\SCHEMA.md）。
// まだ無いデータでも動くよう、名前空間で読み（無い名前を import すると読み込みごと失敗するため）、無いときは短い名前から読み取る。
const VARIANT_LABELS = OFFICIAL_VIDEO_DATA.OFFICIAL_VIDEO_VARIANTS ?? {};
// variant が無い動画だけに使う、短い名前からの読み取り（はっきり書いてあるものだけ。推測で札を付けない）
const VARIANT_FROM_LABEL = [
  [/FAN CAM/i, "FAN CAM"],
  [/Dance Focus/i, "Dance Focus"],
  [/ソロ Ver\./, "ソロ Ver."],
  [/THE FIRST TAKE/, "THE FIRST TAKE"],
  [/それでは聴いてください/, "それでは聴いてください"],
];

// 細かい形の日本語名（"FAN CAM" など）。無ければ null
export function officialVideoVariantLabel(video) {
  const fromData = video?.variant ? VARIANT_LABELS[video.variant]?.label : null;
  if (fromData) return fromData;
  if (video?.variant || video?.fromSongsData) return null;
  return VARIANT_FROM_LABEL.find(([pattern]) => pattern.test(video?.label ?? ""))?.[1] ?? null;
}

// 【v463 mvui11】「＝LOVE - Topic」の音源の動画か（配信の音源から YouTube が自動で作る、ジャケットの静止画＋音の動画。MV ではない）
export function officialVideoIsTopicAudio(video) {
  return video?.channel === "topic" || video?.variant === "official-audio";
}
// カードの札：["MV"]／["ダンス映像", "FAN CAM"] のように、種類を先に・細かい形を後に（同じ言葉は2回出さない）
// 【v463 mvui11】Topic の音源は ["音源"] だけ（前は「そのほか」＋「公式の音源」で、MV と見分けにくかった）
export function officialVideoBadges(video) {
  if (officialVideoIsTopicAudio(video)) return [OFFICIAL_VIDEO_AUDIO_BADGE];
  let kind = OFFICIAL_VIDEO_KINDS[video.kind]?.label ?? "そのほか";
  if (video.kind === "mv" && !video.isMainMv) kind = "MV の別バージョン";
  if (video.scope === "digest") kind = "公演のダイジェスト";
  const variant = officialVideoVariantLabel(video);
  return variant && variant !== kind ? [kind, variant] : [kind];
}

// ---- 音楽の動画・同じ企画【v465 gal12】（MV ギャラリーの「最近公開」の列と質問AI で同じ決まりにするため、ここに置く） ----
// 本人の依頼（2026-12-25【1】）：最初の列は「音楽に直接関係する公式動画」を優先する。
//   入れる：公式 MV（本編・別バージョン）・ライブ映像・公演の映像・Dance Practice・ダンス映像（FAN CAM・Dance Focus などを含む）・歌唱映像・アコースティック・メイキング
//   入れない：「そのほか」（それでは聴いてください のトーク・MV 解説・リハーサル映像）と、Topic の音源（YouTube が配信の音源から自動で作る静止画の動画）
//   入れる種類を並べる形にしている（外す種類を並べる形にしない）：あとで種類が増えても（例：トーク talk）、ここに足すまでは音楽の動画に入らない
//   種類（kind）は js/data/officialVideos.js の持ち主（info の係）が決める。ここは種類で分けるだけ（題名から推測しない）
export const OFFICIAL_VIDEO_MUSIC_KINDS = Object.freeze(["mv", "dance-practice", "dance", "live", "concert", "singing", "acoustic", "making"]);
export function isMusicOfficialVideo(video) {
  return Boolean(video) && !officialVideoIsTopicAudio(video) && OFFICIAL_VIDEO_MUSIC_KINDS.includes(video.kind);
}

// 「同じ企画」のまとまりの名前。最初の列に同じ企画の動画ばかり並ばないように使う。
//   同じ公演のライブ映像・公演の映像 → "show:公演"（例：ツアーの映像を毎日1曲ずつ公開したもの）
//   それ以外で曲のある動画 → "song:曲"（同じ曲の MV・別バージョン・ダンス・Dance Practice・メイキングなど、発売に合わせた一連の動画）
//   どちらでもない → "video:動画 ID"（1本で1つ）
export function officialVideoSeriesKey(video) {
  if (video?.show && (video.kind === "live" || video.kind === "concert")) return `show:${video.show}`;
  if (video?.songIds?.length) return `song:${video.songIds[0]}`;
  if (video?.show) return `show:${video.show}`;
  return `video:${video?.id ?? ""}`;
}

// 同じ企画は perSeries 本まで選ぶ（公式 MV の本編があれば、それを先に選ぶ：曲のいちばん中心の動画なので）。
// 【v465 取りまとめ】perSong（省略で制限なし）を渡すと、企画が違っても同じ曲（songIds の1つ目）は perSong 本までにする
//   （例：同じ曲の MV・メイキングと、別の公演のライブ映像で、8本中3本が同じ曲になるのを防ぐ）。このときも公式 MV の本編を先に選ぶ。
// 選ぶ順：公式 MV の本編（新しい順）→ ほかの動画（新しい順）。perSong を渡さなければ、v465 gal12 の選び方と同じ結果になる。
// entries は { video, ... } の配列で、公開日の新しい順に並べて渡す。戻り値も同じ順（並べ替えない）。limit を渡せば先頭からその本数
export function pickOfficialVideosBySeries(entries, { perSeries = 2, perSong = null, limit = null } = {}) {
  const seriesCount = new Map();
  const songCount = new Map();
  const songLimit = Number.isFinite(perSong) && perSong > 0 ? perSong : Infinity;
  const ordered = [...entries.filter((entry) => entry.video.isMainMv), ...entries.filter((entry) => !entry.video.isMainMv)];
  const chosen = new Set();
  ordered.forEach((entry) => {
    const seriesKey = officialVideoSeriesKey(entry.video);
    const songKey = entry.video.songIds?.[0] ?? null;
    if ((seriesCount.get(seriesKey) ?? 0) >= perSeries) return;
    if (songKey && (songCount.get(songKey) ?? 0) >= songLimit) return;
    seriesCount.set(seriesKey, (seriesCount.get(seriesKey) ?? 0) + 1);
    if (songKey) songCount.set(songKey, (songCount.get(songKey) ?? 0) + 1);
    chosen.add(entry);
  });
  const picked = entries.filter((entry) => chosen.has(entry));
  return Number.isFinite(limit) && limit > 0 ? picked.slice(0, limit) : picked;
}

// 公演の開催日。ライブ履歴にある公演（liveId）はライブ履歴の日を読む（同じ日を2か所に書かない）。
// ライブ履歴に無い公演は、公演のデータに書いた日（mvdata10 が足す startDate／endDate）だけ。どちらも無ければ null
// ※ js/officialVideoCounts.js からも、この関数をそのまま渡している（v461 統合で1つにした）
export function officialVideoShowDates(showKey) {
  const show = OFFICIAL_VIDEO_SHOWS[showKey];
  if (!show) return null;
  const live = show.liveId ? LIVE_BY_ID.get(show.liveId) : null;
  if (live?.startDate) return { startDate: live.startDate, endDate: live.endDate ?? live.startDate, source: "liveHistory" };
  if (show.startDate) return { startDate: show.startDate, endDate: show.endDate ?? show.startDate, source: "shows" };
  return null;
}

function splitYmd(ymd) {
  const match = String(ymd ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) } : null;
}

// 「2023年10月18日」「2023年10月18日〜19日」「2024年5月3日〜6月30日」「2024年12月30日〜2025年1月5日」
export function formatYmdRangeJa(startDate, endDate = startDate) {
  const a = splitYmd(startDate);
  const b = splitYmd(endDate) ?? a;
  if (!a) return "";
  const head = `${a.y}年${a.m}月${a.d}日`;
  if (!b || (a.y === b.y && a.m === b.m && a.d === b.d)) return head;
  if (a.y !== b.y) return `${head}〜${b.y}年${b.m}月${b.d}日`;
  if (a.m !== b.m) return `${head}〜${b.m}月${b.d}日`;
  return `${head}〜${b.d}日`;
}

// ライブ映像・公演の映像の「いつの公演か」の1行。その映像の日（performedOn）→ 公演の開催日 → 公演の年 の順。分からなければ ""
export function officialVideoShowDateText(video) {
  if (splitYmd(video.performedOn)) return `${formatYmdRangeJa(video.performedOn)}の公演`;
  if (!video.show) return "";
  const dates = officialVideoShowDates(video.show);
  if (dates) return `開催：${formatYmdRangeJa(dates.startDate, dates.endDate)}`;
  const year = OFFICIAL_VIDEO_SHOWS[video.show]?.year;
  return year ? `${year}年の公演` : "";
}

// 動画の公開日。{ date: "YYYY-MM-DD", source: "youtube"（自動の取得・30日の期限つき）｜"ledger"（MV の台帳） } か null
// 本編の MV は、自動の取得が無いときは MV の台帳（js/data/seichiMvLedger.js の publishedAt）を使う。それ以外は自動の取得の分だけ
export function officialVideoPublishedOn(video, options = {}) {
  const fromStats = videoPublishedOn(video.id, options);
  if (fromStats) return { date: fromStats, source: "youtube" };
  if (!video.isMainMv) return null;
  const ledger = MV_LEDGER_BY_VIDEO_ID.get(video.id);
  return splitYmd(ledger?.publishedAt) ? { date: ledger.publishedAt, source: "ledger" } : null;
}

// サムネイルが出ないときの札に書く名前（曲名。数曲なら「A ほか」、ダイジェストは公演名）
export function officialVideoFallbackTitle(video) {
  if (video.scope === "digest") return OFFICIAL_VIDEO_SHOWS[video.show]?.name ?? video.label;
  const titles = video.songIds.map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean);
  if (titles.length === 0) return video.label;
  return titles.length === 1 ? titles[0] : `${titles[0]} ほか`;
}

// 図鑑のトップ：曲の一覧（発売順）。各曲の本数・種類。動画が1本も無い曲は入れない
export function listSongsWithOfficialVideos({ kind = null } = {}) {
  return SONGS.map((song) => {
    const videos = officialVideosForSong(song.id).filter((video) => !kind || video.kind === kind);
    return { song, videos, kinds: [...new Set(videos.map((video) => video.kind))] };
  })
    .filter((entry) => entry.videos.length > 0)
    .sort((a, b) => SONG_ORDER.get(a.song.id) - SONG_ORDER.get(b.song.id));
}

// 図鑑の「公演の映像」：公演ごとのライブ映像・ダイジェスト（年の順）。[{ showKey, show, videos }]
export function listShowsWithOfficialVideos() {
  const byShow = new Map();
  listAllOfficialVideos().forEach((video) => {
    if (!video.show || !["live", "concert"].includes(video.kind)) return;
    if (!byShow.has(video.show)) byShow.set(video.show, []);
    byShow.get(video.show).push(video);
  });
  return [...byShow.entries()]
    .map(([showKey, videos]) => ({
      showKey,
      show: OFFICIAL_VIDEO_SHOWS[showKey],
      // ダイジェストを先に、曲の映像は曲の発売順
      videos: videos.slice().sort((a, b) => (a.scope === "digest") !== (b.scope === "digest") ? (a.scope === "digest" ? -1 : 1) : (SONG_ORDER.get(a.songIds[0]) ?? 0) - (SONG_ORDER.get(b.songIds[0]) ?? 0)),
    }))
    .sort((a, b) => (a.show?.year ?? 0) - (b.show?.year ?? 0));
}

// ライブ履歴の公演（liveId）につながる公式映像（ライブ履歴・セトリから「この公演の公式映像」を出すとき用）
export function officialVideosForLive(liveId) {
  const showKeys = Object.entries(OFFICIAL_VIDEO_SHOWS).filter(([, show]) => show.liveId === liveId).map(([key]) => key);
  return listAllOfficialVideos().filter((video) => showKeys.includes(video.show));
}

// メンバーに寄った映像（Dance Focus・FAN CAM・ソロ Ver.・歌唱映像など）
export function officialVideosForMember(memberId) {
  return listAllOfficialVideos().filter((video) => video.memberIds?.includes(memberId));
}

// ---- MV メモリアル（公式の発表の記録） ----

// その曲の節目（発表の日の順）
export function milestonesForSong(songId) {
  return MV_MILESTONES.filter((entry) => entry.songId === songId).slice().sort((a, b) => a.announcedOn.localeCompare(b.announcedOn));
}

// メモリアルの一覧：曲の発売順に、曲ごとの節目（どの曲も同じ形。数の大きい順・回数の順には並べない）
export function listMilestoneSongs() {
  const songIds = [...new Set(MV_MILESTONES.map((entry) => entry.songId))].filter((id) => SONG_BY_ID.has(id));
  return songIds
    .sort((a, b) => SONG_ORDER.get(a) - SONG_ORDER.get(b))
    .map((songId) => ({ song: SONG_BY_ID.get(songId), milestones: milestonesForSong(songId) }));
}

export function formatMilestoneViews(views) {
  // 【v460 統合】1億以上の区切りは「1億回」「1.5億回」と書く（「10,000万回」と書かない。質問AI の言い方とそろえる）
  if (views >= 100_000_000 && views % 10_000_000 === 0) return `${(views / 100_000_000).toLocaleString("ja-JP")}億回`;
  if (views >= 10_000 && views % 10_000 === 0) return `${(views / 10_000).toLocaleString("ja-JP")}万回`;
  return `${Number(views).toLocaleString("ja-JP")}回`;
}

export { MV_MILESTONE_STEPS };

// ---- 今の再生回数（自動の取得。data/official-video-stats.json） ----
// 形：{ schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt, videos: { <動画ID>: { viewCount: "123", fetchedAt } }, unavailable: [{ id, since }] }
//   - 動画ごとの fetchedAt：取得に失敗した回は、前に取れた数字を前の日時のまま残す（scripts/youtube/refresh-video-stats.mjs）。
//   - unavailable：取りに行ったが返ってこなかった（非公開・削除の可能性）動画。数字は持たない

// 期限：ファイルの fetchedAt（いちばん新しい取得）＋30日。動画ごとの fetchedAt も30日を過ぎたら、その動画だけ出さない（videoViewCount）
// 【v461 統合のレビュー R1】前は expiresAt（いちばん古い数＋30日）との早い方にしていたため、前の数を残した1本が古くなると、
//   取得が動いているのに全部の MV の数が消えた。古い1本は動画ごとの期限で消えるので、ファイル全体は最後の取得から数える
export function officialVideoStatsExpiry(data) {
  const fetched = Date.parse(data?.fetchedAt ?? "");
  if (!Number.isFinite(fetched)) return null;
  return new Date(fetched + OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS * DAY_MS);
}

export function validateOfficialVideoStats(data, { now = new Date() } = {}) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, errors: ["JSON のオブジェクトではない"] };
  if (data.schema !== OFFICIAL_VIDEO_STATS_SCHEMA) errors.push("schema が違う");
  const fetched = Date.parse(data.fetchedAt ?? "");
  if (!Number.isFinite(fetched)) errors.push("fetchedAt が無い");
  else if (fetched > now.getTime() + DAY_MS) errors.push("fetchedAt が未来");
  if (!data.videos || typeof data.videos !== "object" || Array.isArray(data.videos)) errors.push("videos がオブジェクトではない");
  else {
    Object.entries(data.videos).forEach(([id, entry]) => {
      if (!VIDEO_ID_PATTERN.test(id)) errors.push(`動画 ID の形：${id}`);
      if (!/^[1-9]\d*$/.test(String(entry?.viewCount ?? ""))) errors.push(`${id} の viewCount が1以上の数字ではない`); // 0 は書き出さない決まり（v461 レビュー S5）
      if (!Number.isFinite(Date.parse(entry?.fetchedAt ?? ""))) errors.push(`${id} の fetchedAt が無い`);
      if (Object.keys(entry ?? {}).some((key) => /key|token/i.test(key))) errors.push(`${id} に鍵のような項目がある`);
    });
  }
  // 【v463 mvui11】任意の印（notEmbeddable・blockedInJapan）。無いファイル（v462 の scripts が作る形）はここを通らない
  OFFICIAL_VIDEO_PLAYBACK_MARK_FIELDS.forEach((field) => {
    if (data[field] === undefined) return;
    if (!Array.isArray(data[field])) {
      errors.push(`${field} が配列ではない`);
      return;
    }
    data[field].forEach((entry) => {
      if (!VIDEO_ID_PATTERN.test(entry?.id ?? "")) errors.push(`${field} の動画 ID の形`);
      const checked = Date.parse(entry?.checkedAt ?? "");
      if (!Number.isFinite(checked)) errors.push(`${field} の ${entry?.id} の checkedAt が無い`);
      else if (checked > now.getTime() + DAY_MS) errors.push(`${field} の ${entry?.id} の checkedAt が未来`);
    });
  });
  return { ok: errors.length === 0, errors: errors.slice(0, 20) };
}

// 【v463 mvui11】再生できるかの印の項目（scripts/youtube/videoStatsCore.mjs が、ある日だけ書く）
export const OFFICIAL_VIDEO_PLAYBACK_MARK_FIELDS = Object.freeze(["notEmbeddable", "blockedInJapan"]);

// 読み込んだ状態（画面・質問AI で共有する）。state：idle｜loading｜ready｜missing｜expired｜invalid｜error｜offline（v461：電波が無い）
// 【v461 wf10・端末内の保存】読んだ数字はこの変数（メモリ）にだけ置く。localStorage・IndexedDB には書かない。
//   Service Worker の箱にも入れない（sw.js：network-only）。HTTP キャッシュにも残さない（cache: "no-store"）。
//   YouTube API の決まり（統計は30日を超えて保存しない）を、端末の中でも守るため
let statsState = { state: "idle", data: null };

export function getOfficialVideoStatsState() {
  return statsState;
}

// テスト用・画面用：読み込んだデータを入れる（検査と期限の確認をここで行う）
export function setOfficialVideoStats(data, { now = new Date() } = {}) {
  if (data == null) {
    statsState = { state: "missing", data: null };
    return statsState;
  }
  const check = validateOfficialVideoStats(data, { now });
  if (!check.ok) statsState = { state: "invalid", data: null, errors: check.errors };
  else if (now.getTime() >= officialVideoStatsExpiry(data).getTime()) statsState = { state: "expired", data: null, fetchedAt: data.fetchedAt };
  else statsState = { state: "ready", data };
  return statsState;
}

export function resetOfficialVideoStats() {
  statsState = { state: "idle", data: null };
}

// 図鑑を開いたときに読む。fetchImpl はテストで差し替える
// 読めた（ready）・形が違う（invalid）・期限切れ（expired）のときは、同じ画面の中で読み直さない。
// 【v460 レビュー #6】読めなかった（error：電波が無いなど）・まだ無い（missing：自動の取得を入れる前）のときは、
// 次に開いたときに読み直す（前は1回失敗すると、アプリを開き直すまで「準備中」のままだった）。
const STATS_RETRY_STATES = new Set(["idle", "error", "missing", "offline"]);
let loadingPromise = null;
export function loadOfficialVideoStats({ fetchImpl = globalThis.fetch, baseUrl = "", now = () => new Date(), force = false } = {}) {
  if (loadingPromise) return loadingPromise;
  if (!force && !STATS_RETRY_STATES.has(statsState.state)) return Promise.resolve(statsState);
  statsState = { state: "loading", data: null };
  loadingPromise = (async () => {
    try {
      // 【v461 wf10】no-cache → no-store：ブラウザの HTTP キャッシュにも写しを残さない（端末に30日を超えて残さない）
      const response = await fetchImpl(`${baseUrl}${OFFICIAL_VIDEO_STATS_PATH}`, { cache: "no-store" });
      if (response.status === 404) return (statsState = { state: "missing", data: null });
      if (!response.ok) return (statsState = { state: "error", data: null });
      return setOfficialVideoStats(await response.json(), { now: now() });
    } catch (error) {
      // 【v461 wf10】電波が無いときは offline（「オフラインのため表示していません」）。それ以外の失敗は error
      return (statsState = { state: globalThis.navigator?.onLine === false ? "offline" : "error", data: null });
    } finally {
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

// 動画の今の再生回数。{ count（数）, fetchedAt（ISO） } か null（無い・期限切れ・読めていない）。0 や推測の数は返さない
export function videoViewCount(videoId, { now = new Date() } = {}) {
  if (statsState.state !== "ready") return null;
  const entry = statsState.data.videos?.[videoId];
  if (!entry || !/^\d+$/.test(String(entry.viewCount ?? ""))) return null;
  const fetched = Date.parse(entry.fetchedAt);
  if (!Number.isFinite(fetched) || now.getTime() - fetched >= OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS * DAY_MS) return null;
  return { count: Number(entry.viewCount), fetchedAt: entry.fetchedAt };
}

// 動画の公開日（YouTube から自動で取った日。"YYYY-MM-DD"）。取れていなければ null（API のデータなので、期限は再生回数と同じ）
export function videoPublishedOn(videoId, options = {}) {
  if (!videoViewCount(videoId, options)) return null;
  const value = statsState.data.videos[videoId]?.publishedOn;
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? value : null;
}

// 【質問AI・画面から呼ぶ】曲の公式 MV（本編）の今の再生回数。{ count, fetchedAt } か null
export function mvViewCount(songId, options = {}) {
  const videoId = mainMvVideoId(songId);
  return videoId ? videoViewCount(videoId, options) : null;
}

// 取りに行ったが返ってこなかった（非公開・削除の可能性がある）か
export function isVideoReportedUnavailable(videoId) {
  if (statsState.state !== "ready") return false;
  return (statsState.data.unavailable ?? []).some((entry) => entry?.id === videoId);
}

// 取りに行ったが返ってこなかった日（最初にそうなった日時の ISO）か null
export function videoUnavailableSince(videoId) {
  if (!isVideoReportedUnavailable(videoId)) return null;
  const since = statsState.data.unavailable.find((entry) => entry?.id === videoId)?.since;
  return Number.isFinite(Date.parse(since ?? "")) ? since : null;
}

// 【v463 mvui11】この動画を、アプリの中（埋め込み）で再生できない理由。最後の自動の確認（data/official-video-stats.json）から読む。
//   戻り値：null（分からない・問題なし。今まで通り埋め込みを作る）か
//     { reason: "unavailable"（YouTube で公開されていない：削除・非公開の可能性）
//              ｜"blockedInJapan"（YouTube の設定で日本から見られない）
//              ｜"notEmbeddable"（投稿したチャンネルの設定で、ほかのアプリ・サイトの中での再生が止められている）,
//       checkedAt（確かめた日時の ISO。分からなければ null） }
//   印も API のデータなので、確かめてから30日を過ぎたものは使わない（再生回数と同じ）。読めていないとき（電波なし・期限切れなど）は null
export function videoPlaybackLimit(videoId, { now = new Date() } = {}) {
  if (statsState.state !== "ready") return null;
  const data = statsState.data;
  if (isVideoReportedUnavailable(videoId)) return { reason: "unavailable", checkedAt: data.fetchedAt ?? null };
  for (const [field, reason] of [["blockedInJapan", "blockedInJapan"], ["notEmbeddable", "notEmbeddable"]]) {
    const entry = Array.isArray(data[field]) ? data[field].find((item) => item?.id === videoId) : null;
    const checked = Date.parse(entry?.checkedAt ?? "");
    if (entry && Number.isFinite(checked) && now.getTime() - checked < OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS * DAY_MS) return { reason, checkedAt: entry.checkedAt };
  }
  return null;
}

// 【v463 mvui11】再生できない理由の言葉。card：カードに添える短い1行、message：再生を押したときに枠の中に出す案内
//   どれも［YouTube で開く］（カードの下にいつもある）へ案内する。日本から見られない動画は YouTube でも見られないので、そう書く
export function describeVideoPlaybackLimit(limit) {
  if (!limit) return null;
  const when = formatFetchedAtJst(limit.checkedAt);
  const at = when ? `（${when} の自動の確認）` : "（自動の確認から）";
  switch (limit.reason) {
    case "unavailable":
      return {
        card: "最後の自動の確認で、YouTube で公開されていませんでした（非公開・削除の可能性）",
        message: `この動画は、YouTube で公開されていませんでした${at}。削除か非公開になった可能性があります。下の［YouTube で開く］で、今の状態を確かめられます。`,
      };
    case "blockedInJapan":
      return {
        card: "YouTube の設定で、日本からは見られない動画です（自動の確認から）",
        message: `この動画は、YouTube の設定で日本からは見られないようになっていました${at}。ここでも YouTube でも再生できない見込みです。`,
      };
    case "notEmbeddable":
      return {
        card: "投稿したチャンネルの設定で、アプリの中では再生できません。［YouTube で開く］で見られます",
        message: `この動画は、投稿したチャンネルの設定で、ほかのアプリやサイトの中での再生が止められています${at}。下の［YouTube で開く］で見られます。`,
      };
    default:
      return null;
  }
}

// 【v461 wf10】数字が古い（STALE_DAYS を過ぎた）か。古い数字も30日までは日時を添えて出すが、最新とは言わない
export function isViewCountStale(result, { now = new Date() } = {}) {
  const time = Date.parse(result?.fetchedAt ?? "");
  return Number.isFinite(time) && now.getTime() - time >= OFFICIAL_VIDEO_STATS_STALE_DAYS * DAY_MS;
}

// 【v461 wf10】画面の「再生回数」の1行の決まり（画面の作りは officialVideosScreen.js。ここは言葉だけ）
//   戻り値：{ status, text（太字の所）, note（小さく添える所。無ければ ""） }
//   status：fresh｜stale｜unavailable｜noCount｜loading｜offline｜error｜expired｜pending
//   決まり：0回と出さない／取得の日時をいつも添える／古い数字は「最新の数ではありません」／見られない動画は数字を出さない
export function describeVideoViewCount(videoId, { now = new Date() } = {}) {
  const state = statsState.state;
  if (state === "ready" && isVideoReportedUnavailable(videoId)) {
    const since = formatFetchedAtJst(videoUnavailableSince(videoId));
    return { status: "unavailable", text: "再生回数は出していません（YouTube で公開されていません）", note: since ? `（${since} の自動の確認から。非公開・削除の可能性）` : "（非公開・削除の可能性）" };
  }
  const result = videoViewCount(videoId, { now });
  if (result) {
    const when = `${formatFetchedAtJst(result.fetchedAt)} 時点・YouTube`;
    if (isViewCountStale(result, { now })) {
      return { status: "stale", text: `再生回数 ${result.count.toLocaleString("ja-JP")}回`, note: `（${when}。自動の取得が止まっているため、最新の数ではありません）` };
    }
    return { status: "fresh", text: `再生回数 ${result.count.toLocaleString("ja-JP")}回`, note: `（${when}）` };
  }
  switch (state) {
    case "ready":
      return { status: "noCount", text: "再生回数は取得できていません", note: "" };
    case "loading":
      return { status: "loading", text: "再生回数を読み込み中…", note: "" };
    case "offline":
      return { status: "offline", text: "オフラインのため、再生回数は表示していません", note: "" };
    case "error":
    case "invalid":
      return { status: "error", text: "再生回数を読み込めませんでした（あとで開き直すと読み直します）", note: "" };
    case "expired":
      return { status: "expired", text: "再生回数は、自動の取得が止まっているため表示していません", note: "" };
    default:
      return { status: "pending", text: "再生回数は準備中", note: "" };
  }
}

// 「12,345,678回（2026年12月23日 時点・YouTube）」の形。日時は日本時間
export function formatViewCount(result) {
  if (!result) return null;
  return `${result.count.toLocaleString("ja-JP")}回`;
}

export function formatFetchedAtJst(iso) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return null;
  const jst = new Date(time + 9 * 60 * 60 * 1000);
  return `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日 ${String(jst.getUTCHours()).padStart(2, "0")}:${String(jst.getUTCMinutes()).padStart(2, "0")}`;
}

// 今の状態の説明（画面の「再生回数」の欄に出す1行）
export function describeStatsState(state = statsState, { now = new Date() } = {}) {
  switch (state.state) {
    case "ready": {
      const base = `再生回数は YouTube から自動で取得しています（最後の取得：${formatFetchedAtJst(state.data.fetchedAt)}）`;
      // 【v461 wf10】ファイル全体の最後の取得が古い＝自動の取得が止まっている
      return isViewCountStale({ fetchedAt: state.data.fetchedAt }, { now }) ? `${base}。自動の取得が止まっているため、最新の数ではありません` : base;
    }
    case "expired":
      return "再生回数の自動の取得が止まっているため、表示していません";
    case "loading":
      return "再生回数を読み込み中…";
    case "offline":
      return "オフラインのため、再生回数は表示していません（電波のある所で開き直すと読み直します）";
    case "error":
    case "invalid":
      return "再生回数を読み込めませんでした（あとで開き直すと読み直します）";
    default:
      return "再生回数は準備中です（自動で取得する仕組みの準備ができたら表示します）";
  }
}

// 【v463 mvui11】重複登録の点検（テストと、公開前の点検 audit11 から呼ぶ。DOM・通信なし。データは変えない）
//   errors：直す必要があるもの（同じ動画 ID を図鑑に2回／songs.js の2曲が同じ動画／1本の中で同じ曲・メンバーを2回／
//            本編の MV を図鑑にも書いた／曲のページに同じ動画が2回並ぶ）
//   notes：わざと持っている重なり（songs.js の MV でない動画が図鑑にもある＝図鑑の方の説明を使う。例：866 のライブ映像）
//   sameContent：同じ曲・種類・形・メンバー・公演・会場・日・短い名前で、動画 ID だけ違うもの（中身が同じ動画の2本目かもしれない。人が見る）
export function checkOfficialVideoRegistrations({ videos = OFFICIAL_VIDEOS, songs = SONGS } = {}) {
  const errors = [];
  const notes = [];
  const catalogIds = new Map();
  videos.forEach((video) => catalogIds.set(video.id, (catalogIds.get(video.id) ?? 0) + 1));
  catalogIds.forEach((count, id) => count > 1 && errors.push(`図鑑のデータに同じ動画が${count}回：${id}`));
  videos.forEach((video) => {
    if (new Set(video.songIds ?? []).size !== (video.songIds ?? []).length) errors.push(`1本の中で同じ曲を2回：${video.id}`);
    if (video.memberIds && new Set(video.memberIds).size !== video.memberIds.length) errors.push(`1本の中で同じメンバーを2回：${video.id}`);
  });
  const songsByVideo = new Map();
  songs.forEach((song) => {
    const id = youtubeVideoIdFromUrl(song.youtubeUrl);
    if (id) songsByVideo.set(id, [...(songsByVideo.get(id) ?? []), song]);
  });
  songsByVideo.forEach((list, id) => {
    if (list.length > 1) errors.push(`songs.js の${list.length}曲が同じ動画：${id}（${list.map((song) => song.id).join("・")}）`);
    if (!catalogIds.has(id)) return;
    if (list.some((song) => (song.youtubeKind ?? "mv") === "mv")) errors.push(`本編の MV を図鑑のデータにも書いた：${id}`);
    else notes.push(`songs.js の動画が図鑑にもある（図鑑の説明を使う）：${id}（${list.map((song) => song.id).join("・")}）`);
  });
  const signatures = new Map();
  videos.forEach((video) => {
    (video.songIds ?? []).forEach((songId) => {
      const key = [songId, video.kind, video.variant ?? "", (video.memberIds ?? []).join("+"), video.show ?? "", video.venue ?? "", video.performedOn ?? "", video.label].join("|");
      signatures.set(key, [...(signatures.get(key) ?? []), video.id]);
    });
  });
  const sameContent = [...signatures.values()].filter((ids) => new Set(ids).size > 1).map((ids) => [...new Set(ids)]);
  return { errors, notes, sameContent };
}

// 曲の数・動画の数（図鑑の見出し用）
export function countOfficialVideos() {
  const all = listAllOfficialVideos();
  const byKind = {};
  all.forEach((video) => (byKind[video.kind] = (byKind[video.kind] ?? 0) + 1));
  return { total: all.length, byKind, songs: listSongsWithOfficialVideos().length };
}
