// ライブ履歴と聖地（MV 図鑑）の自動の第1段（2026-12-04新設）。
//
// 新しい外部アクセスはしない。毎日すでに取っているデータだけを使う：
//   ・ライブ：＝LOVEカレンダー（公式 SCHEDULE。js/calendarData.js のスナップショット）
//   ・MV　　：YouTube 出演図鑑の公式チャンネルのデータ（js/youtubeAppearanceData.js のスナップショット）
// 人が確かめた固定データ（js/data/liveHistory.js・songs.js・seichiMvLedger.js）は読むだけで、書き換えない。
// どちらも「確かめ済みの記録」とは見た目で分け、データが古い・無い・正しくないときは出さない。

import { CALENDAR_STATE } from "./calendarData.js";
import { EVENT_STATUS } from "./calendarCore.js";
import { YOUTUBE_DATA_STATE } from "./youtubeAppearanceData.js";
// 【2026-12-04 v437】人の判断（data/review/decisions.json）で「図鑑に登録した」「却下（誤検出）」にしたものは、自動の欄に出さない
import { autoLiveKey, autoMvKey, isAutoFeedKeyHidden } from "./autoFeedKeys.js";
// 【2026-12-05 v438】メンバーのソロ公演など、個人の活動（memberActivities.js の status: "single"）に登録済みの1回きりの公演
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";

// ======================= ライブ（公式で発表されたライブ） =======================

// 単独ライブ・ツアー・周年公演・卒業コンサートの言葉
const LIVE_INCLUDE = /ワンマン|単独|ツアー|TOUR|周年|ANNIVERSARY|卒業コンサート|卒業公演|コンサート|CONCERT|ライブ|LIVE/i;
// サイン会・お渡し会・イベント出演・中継などは入れない
const LIVE_EXCLUDE = /サイン会|お渡し会|握手会|お話し会|特典会|チェキ|撮影会|リリースイベント|リリイベ|フェス|FES|出演|対バン|ゲスト|ビューイング|VIEWING|ディレイ|見逃し|配信番組|上映|観覧|生配信|ラジオ|テレビ/i;
const CANCEL_WORDS = /中止|見合わせ/;
const POSTPONE_WORDS = /延期/;
// 古い公演まで並べないよう、この日数より前に終わった公演は出さない（カレンダーには 2017 年からの予定がある）
export const AUTO_LIVE_RECENT_DAYS = 60;

export function isAutoLiveTitle(title) {
  const text = String(title ?? "").normalize("NFKC");
  return LIVE_INCLUDE.test(text) && !LIVE_EXCLUDE.test(text) && !isMemberOutsideAppearance(text);
}

// 【2026-12-04 v437】メンバー個人のほかの作品への出演（題の後ろに「※メンバー名」があり、題に ＝LOVE が無い）。
// 実例：「シャインポスト … Virtual LIVE 2027 …」※齋藤樹愛羅（公式 SCHEDULE のライブ/イベント）。＝LOVE のライブではないので、
// 自動の「公式で発表されたライブ」・推しフォトスタジオの公演には入れない（カレンダーには今までどおり出る）
export function isMemberOutsideAppearance(title) {
  const text = String(title ?? "").normalize("NFKC");
  return /※/.test(text) && !/=LOVE|イコラブ/i.test(text);
}

// 【v466 info13】ほかの主催の番組・合同のイベントへの＝LOVE の出演（題の「※」より前に ＝LOVE が無く、「※」の後ろが ＝LOVE）。
// 実例：「CDTVライブ！ライブ！春の大感謝祭2027」※＝LOVE（公式 SCHEDULE 12553）・「INKIGAYO LIVE in TOKYO」※＝LOVE。
// 合同のイベントは、ライブ履歴（＝LOVE の単独公演・ツアー・周年・卒業公演の記録）には入れない決まり。
// 自動の欄・推しフォトスタジオには今までどおり出すが、「ライブ履歴にまだ無い公演」とは書かず、合同のイベントと分かるようにする
export function isGroupGuestAppearance(title) {
  const text = String(title ?? "").normalize("NFKC");
  const mark = text.indexOf("※");
  if (mark < 0) return false;
  return !/=LOVE|イコラブ/i.test(text.slice(0, mark)) && /=LOVE|イコラブ/i.test(text.slice(mark));
}

// 1つのツアーを会場ごとに分けすぎないための、まとめのかぎ（「」の中があればそれ、無ければ括弧・日目・公演名の後ろを除いた題）
export function liveGroupKey(title) {
  const text = String(title ?? "").normalize("NFKC");
  const quoted = /「([^」]+)」/.exec(text)?.[1];
  const base = quoted ?? text.replace(/[（(【\[<＜][^）)】\]>＞]*[）)】\]>＞]/g, "").replace(/DAY\s*\d+|\d+日目|追加公演|昼公演|夜公演|公演$/gi, "");
  return base.replace(/[\s　・･]/g, "").toUpperCase();
}

function addDays(dateText, days) {
  const date = new Date(`${dateText}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 【2026-12-05 v438】個人の活動に登録済みの1回きりの公演（例：諸橋沙夏 2nd Solo concert）。
// ライブ履歴は本人が決めた範囲（＝LOVE の代表的な単独ライブ・ツアー・周年・卒業公演）なので、ソロ公演はそこには入らない。
// 同じ公演を「ライブ履歴に無い公演（記録の確認待ち）」として出し続けないよう、同じ日・同じ公演名なら「登録済み」とみなす
const soloKeyOf = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　・･~～〜]/g, "").toUpperCase();
export function soloLiveRecordsFrom(activities = MEMBER_ACTIVITIES) {
  return (activities ?? [])
    .filter((activity) => activity?.status === "single" && /^\d{4}-\d{2}-\d{2}$/.test(String(activity.startDate ?? "")) && soloKeyOf(activity.title).length >= 6)
    .map((activity) => ({ id: activity.id, date: activity.startDate, endDate: activity.endDate ?? activity.startDate, key: soloKeyOf(activity.title) }));
}
const DEFAULT_SOLO_RECORDS = soloLiveRecordsFrom();

// 公演の題と日付が、個人の活動に登録済みの1回きりの公演と同じか
export function matchesSoloRecord(title, dates = [], records = DEFAULT_SOLO_RECORDS) {
  const key = soloKeyOf(title);
  return records.some((record) => dates.some((date) => date >= record.date && date <= record.endDate) && key.includes(record.key));
}

// ライブ履歴（確かめ済み）にもう入っている日か（開始〜終了の間、または会場の日付）
export function isKnownLiveDate(date, liveEvents = []) {
  return liveEvents.some((live) => {
    if ((live.venues ?? []).some((venue) => venue.date === date)) return true;
    return typeof live.startDate === "string" && typeof live.endDate === "string" && live.startDate <= date && date <= live.endDate;
  });
}

function noticeOf(events) {
  if (events.some((event) => event.status === EVENT_STATUS.CANCELLED || CANCEL_WORDS.test(event.title ?? ""))) return "cancelled";
  if (events.some((event) => event.status === EVENT_STATUS.POSTPONED || POSTPONE_WORDS.test(event.title ?? ""))) return "postponed";
  return null;
}

// events：カレンダーの予定（expandEvent の形）。today：日本時間の YYYY-MM-DD
export function buildAutoLiveGroups({ events = [], liveEvents = [], today }) {
  const since = addDays(today, -AUTO_LIVE_RECENT_DAYS);
  const groups = new Map();
  events
    .filter((event) => event?.category === "live" && isAutoLiveTitle(event.title) && Array.isArray(event.dates) && event.dates.length > 0)
    .filter((event) => event.dates.some((date) => date >= since) && !event.dates.some((date) => isKnownLiveDate(date, liveEvents)))
    .forEach((event) => {
      const key = liveGroupKey(event.title);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    });
  return [...groups.entries()]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
      const dates = [...new Set(sorted.flatMap((event) => event.dates))].sort();
      const venues = [...new Set(sorted.map((event) => event.detail?.venue).filter((venue) => typeof venue === "string" && venue.trim()))];
      const guest = sorted.every((event) => isGroupGuestAppearance(event.title));
      return { key, title: sorted[0].title, dates, venues, count: sorted.length, notice: noticeOf(sorted), url: sorted[0].url ?? null, sourceIds: sorted.map((event) => event.sourceId), guest };
    })
    .sort((a, b) => b.dates[0].localeCompare(a.dates[0]));
}

// 状態の文：中止・延期の言葉があればそれ。開催日を過ぎても「開催済み」と言い切らない
export function autoLiveStatusText(group, today) {
  if (group.notice === "cancelled") return "中止（公式の発表）";
  if (group.notice === "postponed") return "延期（公式の発表）";
  if (group.dates[group.dates.length - 1] < today) return "開催日を過ぎました（公式の記録の確認待ち）";
  return "開催予定（公式で発表）";
}

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(isoDate) {
  const [year, month, day] = String(isoDate).split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function fetchedLine(fetchedAt) {
  if (!fetchedAt) return null;
  const date = new Date(new Date(fetchedAt).getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return el("p", "auto-feed-updated", `公式サイトから自動取得：${formatDate(date)}`);
}

// ライブ履歴の画面の欄（出すものが無い・データが古い／無いときは null）
// 【v438】個人の活動に登録済みのソロ公演は出さない（soloRecords）
export function buildAutoLiveSection(snapshot, liveEvents, today, soloRecords = DEFAULT_SOLO_RECORDS) {
  if (!snapshot || snapshot.state !== CALENDAR_STATE.READY) return null;
  const groups = buildAutoLiveGroups({ events: snapshot.events ?? [], liveEvents, today }).filter((group) => !isAutoFeedKeyHidden(autoLiveKey(group.key)) && !matchesSoloRecord(group.title, group.dates, soloRecords));
  if (groups.length === 0) return null;
  const section = el("section", "auto-feed-section auto-live-section");
  section.dataset.autoLive = "true";
  section.append(el("p", "live-hub-group-heading", "公式で発表されたライブ（自動取得）"));
  // 【v466 info13】合同のイベントへの出演だけのときは「ライブ履歴にまだ無い公演」とは書かない（ライブ履歴には入れないので）
  const allGuest = groups.every((group) => group.guest);
  section.append(el("p", "auto-feed-note", allGuest ? "＝LOVEカレンダー（公式 SCHEDULE）から自動で見つけた、これからの出演の予定です。確かめ済みの記録ではありません。" : "＝LOVEカレンダー（公式 SCHEDULE）から自動で見つけた、ライブ履歴にまだ無い公演です。確かめ済みの記録ではありません。"));
  const updated = fetchedLine(snapshot.fetchedAt);
  if (updated) section.append(updated);
  groups.forEach((group) => {
    const card = el("div", "auto-feed-card");
    card.dataset.autoLiveKey = group.key;
    if (group.guest) card.dataset.autoLiveGuest = "true";
    card.append(el("span", `auto-feed-badge${group.notice ? " is-notice" : ""}`, autoLiveStatusText(group, today)));
    card.append(el("p", "auto-feed-title", group.title));
    if (group.guest) card.append(el("p", "auto-feed-meta", "ほかの主催の番組・イベントへの出演です（合同のイベントなので、ライブ履歴には入れません）"));
    const dateText = group.dates.length > 1 ? `${formatDate(group.dates[0])}〜${formatDate(group.dates[group.dates.length - 1])}（${group.count}公演）` : formatDate(group.dates[0]);
    card.append(el("p", "auto-feed-meta", `日付：${dateText}`));
    if (group.venues.length) card.append(el("p", "auto-feed-meta", `会場：${group.venues.join("／")}`));
    if (group.url) {
      const link = el("a", "auto-feed-link", "公式の予定を見る");
      link.href = group.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    }
    section.append(card);
  });
  return section;
}

// ======================= MV（新しい MV・撮影地は調査中） =======================

// 【v460 auto9】MV の本編だけを数える（seichi9 の scripts/candidates/seichiAutoCandidates.mjs の isMainMvTitle とそろえた）。
// 公式チャンネルには、ショート動画の告知（題に #ハッシュタグが並ぶ「MV公開中💘#…」「Music Videoが公開！#…」）・
// メンバー紹介・「MV白ドレスver.」・Dance／Position Shuffle／360°／Korean version などがあり、v459 の判定ではこれらを
// 「新しい MV」として索引に入れていた（2026-12-23 の公開データで MV の21件がすべてこの種類）。
// ・本編の印：「【MV】」「【MV full】」「』MV」「」MV」「MV full」「Music Video」「ミュージックビデオ」
// ・本編ではない：題に # がある（ショート・告知）／メンバー紹介／ver.・version（ただし公式 MV の「【YouTube ver.】」は本編）／
//   ダンス・360・Position・One-Take・Korean など別の版／メイキング・ティザー・予告・解説・密着 など（下の MV_EXCLUDE）
const MV_TITLE = /【\s*MV(?:\s*(?:full|フル))?\s*[】\s]|[』」]\s*MV\b|\bMV\s*(?:full|フル)\b|MUSIC\s*VIDEO|ミュージックビデオ/i;
// 【2026-12-04】公開中のデータには「MV密着」「MVを解説」「MV撮影の裏側」などの動画がある（MV そのものではない）ので除く
// 【v463 info11】英語の「MV off-shot Edit」（MV のオフショット）も本編と判定していた（v461 mvdata10 の点検で見つけた）ので OFF-SHOT を足した
const MV_EXCLUDE = /解説|密着|裏側|撮影|見てみた|鑑賞|振り返|反応|メイキング|MAKING|BEHIND|ティザー|TEASER|予告|TRAILER|リアクション|REACTION|ダンス|DANCE|CHOREO|振り付け|振付|踊ってみた|SHORTS?\b|切り抜き|撮影の裏|オフショット|OFF-?\s?SHOT|LYRIC|リリック|SPOT|ダイジェスト|DIGEST|PRACTICE|360|POSITION|ONE-?TAKE|メンバー紹介|公開中|が公開|KOREAN|사랑/i;
// 別の版（「白ドレスver.」「Dance version」など）。公式 MV の「YouTube ver.」は本編なので先に外して見る
const MV_OTHER_VERSION = /ver\.|version/i;

export function isMvTitle(title) {
  const text = String(title ?? "").normalize("NFKC");
  if (text.includes("#")) return false; // ショート動画・告知（題にハッシュタグ）
  if (!MV_TITLE.test(text) || MV_EXCLUDE.test(text)) return false;
  return !MV_OTHER_VERSION.test(text.replace(/YouTube\s*ver\.?/gi, ""));
}

export function youtubeIdOf(url) {
  const text = String(url ?? "");
  return /[?&]v=([\w-]{11})/.exec(text)?.[1] ?? /youtu\.be\/([\w-]{11})/.exec(text)?.[1] ?? /\/(?:embed|shorts)\/([\w-]{11})/.exec(text)?.[1] ?? null;
}

// アプリにもう入っている MV の動画（songs.js の youtubeUrl・MV の台帳の videoUrl）
export function knownMvVideoIds(songs = [], ledger = []) {
  const ids = new Set();
  songs.forEach((song) => {
    const id = youtubeIdOf(song?.youtubeUrl);
    if (id) ids.add(id);
  });
  ledger.forEach((row) => {
    const id = youtubeIdOf(row?.videoUrl);
    if (id) ids.add(id);
  });
  return ids;
}

// 公式チャンネルの動画から、まだアプリに無い MV（撮影地は作らない。location は持たない）
export function findNewMvVideos({ videos = [], knownIds = new Set() }) {
  return videos
    .filter((video) => video && typeof video.title === "string" && (video.kind ?? "video") === "video" && isMvTitle(video.title) && !knownIds.has(video.id))
    .map((video) => ({ id: video.id, title: video.title, publishedAt: video.publishedAt ?? null, url: `https://www.youtube.com/watch?v=${video.id}`, locationStatus: "調査中" }))
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

// 【2026-12-05 v438】＝LOVE 公式チャンネル（@equallove_。曲の MV はここにある）の新しい動画。
// data/youtube-appearances.json の officialChannel（毎日の手順が最新の50本の ID・題・公開日だけを入れる。同じ30日の期限）。
// 出演図鑑（videos）とは混ぜない。無い・形が違うときは空
const VIDEO_ID = /^[\w-]{11}$/;
export function officialChannelVideosOf(data, now = new Date()) {
  const list = data?.officialChannel?.videos;
  if (!Array.isArray(list)) return [];
  // YouTube のデータは取得から30日を超えて使わない（この部分の取得日時で数える）
  const fetched = Date.parse(data.officialChannel.fetchedAt ?? "");
  if (!Number.isFinite(fetched) || now.getTime() - fetched > 30 * 24 * 60 * 60 * 1000) return [];
  return list
    .filter((video) => video && VIDEO_ID.test(String(video.id)) && typeof video.title === "string" && video.title && /^\d{4}-\d{2}-\d{2}$/.test(String(video.publishedAt ?? "")))
    .slice(0, 60)
    .map((video) => ({ id: video.id, title: video.title.slice(0, 200), publishedAt: video.publishedAt, kind: "video" }));
}

// MV 図鑑の欄（出すものが無い・データが期限切れ／無いときは null）
export function buildAutoMvSection(snapshot, songs, ledger) {
  if (!snapshot || snapshot.state !== YOUTUBE_DATA_STATE.READY) return null;
  const pool = [...(snapshot.videos ?? []), ...officialChannelVideosOf(snapshot.data).filter((video) => !(snapshot.videos ?? []).some((other) => other.id === video.id))];
  const videos = findNewMvVideos({ videos: pool, knownIds: knownMvVideoIds(songs, ledger) }).filter((video) => !isAutoFeedKeyHidden(autoMvKey(video.id)));
  if (videos.length === 0) return null;
  const section = el("section", "auto-feed-section auto-mv-section");
  section.dataset.autoMv = "true";
  section.append(el("p", "auto-feed-heading", "新しい MV（撮影地は調査中）"));
  section.append(el("p", "auto-feed-note", "公式 YouTube チャンネルのデータから自動で見つけた、MV 図鑑にまだ無い動画です。撮影地は調べてから足します（自動では作りません）。"));
  const updated = fetchedLine(snapshot.data?.fetchedAt);
  if (updated) section.append(updated);
  videos.forEach((video) => {
    const card = el("div", "auto-feed-card");
    card.dataset.videoId = video.id;
    card.append(el("span", "auto-feed-badge", "新しい MV・撮影地は調査中"));
    card.append(el("p", "auto-feed-title", video.title));
    if (video.publishedAt) card.append(el("p", "auto-feed-meta", `公開：${formatDate(String(video.publishedAt).slice(0, 10))}`));
    const link = el("a", "auto-feed-link", "公式の動画を見る");
    link.href = video.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(link);
    section.append(card);
  });
  return section;
}
