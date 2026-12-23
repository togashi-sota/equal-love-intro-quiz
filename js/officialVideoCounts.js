// 公式動画の「数え方」と「公演の開催日」の部品（2026-12-23 v461 mvdata10 新設）。DOM に触れない（画面・質問AI・テストから呼ぶ）。
//
// 【なぜ要るか】v460 の報告は「図鑑のデータ 182 本＋本編の MV 79 本」、画面は「265 本」で、関係が分かりにくかった。
//   実際は：図鑑のデータ 182 件＋songs.js の動画 84 件（本編の MV 79＋振り付け 2・ライブ 1・音源 2）− 両方にある 1 本（866 のライブ映像）＝ 265 本。
//   ここでは「実際に異なる動画の本数」「登録件数」「楽曲との関連付け件数」を分けて数える（項目の意味は v461\mvdata10\SCHEMA.md）。
// 【データの持ち主は変えない】本編の MV＝js/data/songs.js、そのほか＝js/data/officialVideos.js、MV 台帳＝js/data/seichiMvLedger.js（MV の有無と撮影地の調べ）。
//   MV 台帳の動画は songs.js の本編の MV と同じ動画（テストで確かめる）なので、異なる動画の本数には増えない。
import { SONGS } from "./data/songs.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_SHOWS, OFFICIAL_VIDEO_VARIANTS } from "./data/officialVideos.js";
import { listAllOfficialVideos, youtubeVideoIdFromUrl } from "./officialVideos.js";

const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));

// 【画面・報告・テストで使う】数え方をまとめて返す。どの数も「同じ動画を2回数えない」かどうかが分かるように分けてある
export function countOfficialVideoCatalog({ songs = SONGS, catalog = OFFICIAL_VIDEOS, ledger = SEICHI_MV_LEDGER, all = listAllOfficialVideos() } = {}) {
  const catalogIds = new Set(catalog.map((video) => video.id));
  const songLinkIds = songs.map((song) => youtubeVideoIdFromUrl(song.youtubeUrl)).filter(Boolean);
  const mainMvIds = new Set(
    songs.filter((song) => (song.youtubeKind ?? "mv") === "mv").map((song) => youtubeVideoIdFromUrl(song.youtubeUrl)).filter(Boolean)
  );
  const ledgerIds = new Set(ledger.filter((entry) => entry.mv === "official").map((entry) => youtubeVideoIdFromUrl(entry.videoUrl)).filter(Boolean));
  const distinct = new Set([...catalogIds, ...songLinkIds, ...ledgerIds]);
  const nonDigest = all.filter((video) => video.scope !== "digest");
  const byKind = {};
  all.forEach((video) => (byKind[video.kind] = (byKind[video.kind] ?? 0) + 1));
  return {
    distinctVideos: distinct.size,
    catalogEntries: catalog.length,
    catalogDistinct: catalogIds.size,
    songsDataLinks: songLinkIds.length,
    mainMvs: mainMvIds.size,
    ledgerOfficialMvs: ledgerIds.size,
    ledgerNotInSongs: [...ledgerIds].filter((id) => !mainMvIds.has(id)).length,
    overlapCatalogSongs: songLinkIds.filter((id) => catalogIds.has(id)).length,
    songLinks: nonDigest.reduce((sum, video) => sum + video.songIds.length, 0),
    multiSongVideos: nonDigest.filter((video) => video.songIds.length > 1).length,
    songsWithVideos: new Set(nonDigest.flatMap((video) => video.songIds)).size,
    digestVideos: all.length - nonDigest.length,
    listed: all.length,
    byKind,
  };
}

// 【画面・link10・otd10 から呼ぶ】公演の開催日。{ startDate, endDate, source } か null
//   liveId のある公演はライブ履歴（js/data/liveHistory.js）の日を読む（同じ日を2か所に書かない）。無い公演だけ OFFICIAL_VIDEO_SHOWS の日
export function officialVideoShowDates(showKey) {
  const show = OFFICIAL_VIDEO_SHOWS[showKey];
  if (!show) return null;
  const live = show.liveId ? LIVE_BY_ID.get(show.liveId) : null;
  if (live?.startDate) return { startDate: live.startDate, endDate: live.endDate ?? live.startDate, source: "liveHistory" };
  if (show.startDate) return { startDate: show.startDate, endDate: show.endDate ?? show.startDate, source: "shows" };
  return null;
}

// 「2025年9月27日〜28日」の形（同じ日なら1日だけ）。日が無ければ null
export function formatShowDates(dates) {
  if (!dates?.startDate) return null;
  const [y1, m1, d1] = dates.startDate.split("-").map(Number);
  const [y2, m2, d2] = (dates.endDate ?? dates.startDate).split("-").map(Number);
  const head = `${y1}年${m1}月${d1}日`;
  if (dates.startDate === dates.endDate || !dates.endDate) return head;
  if (y1 !== y2) return `${head}〜${y2}年${m2}月${d2}日`;
  if (m1 !== m2) return `${head}〜${m2}月${d2}日`;
  return `${head}〜${d2}日`;
}

// 動画の細かい形の日本語名（variant が無ければ null）
export function officialVideoVariantLabel(video) {
  return OFFICIAL_VIDEO_VARIANTS[video?.variant]?.label ?? null;
}

// メンバー本人が中心の映像か（FAN CAM・Dance Focus・ソロ Ver.・少人数の歌唱など。全員の映像には memberIds を付けない決まり）
export function isMemberCenteredVideo(video) {
  return Array.isArray(video?.memberIds) && video.memberIds.length > 0;
}
