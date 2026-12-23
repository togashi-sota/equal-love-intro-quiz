// ライブ履歴・メンバーのページから「MV・公式動画図鑑」へつなぐための計算（2026-12-23 v461 link10 新設）。DOM に触れない。
//
// 【なぜ別のファイルか】図鑑のデータ（js/data/officialVideos.js）は大きいので、起動時には読まない。
//   ライブ履歴・メンバーのページを開いたときに、js/officialVideoLinksView.js がこのファイルを import() で読む。
// 【データの持ち主（同じ情報を2か所に書かない）】
//   - 動画：js/data/officialVideos.js（と、曲の本編 MV は js/data/songs.js）。読むのは js/officialVideos.js の関数を通してだけ
//   - 公演：js/data/liveHistory.js。図鑑の公演（OFFICIAL_VIDEO_SHOWS）の liveId でつなぐ（名前の似た別の公演・ツアーの別の会場はつながない）
//   - センター：js/data/songs.js の center と js/data/centerSources.js。数え方は js/centerChart.js の summarizeMemberCenters
//     （発売当時のセンター・ソロ曲と「全員」は数えない・単独／W／複数の区別・確かめられていないものは［推定］）
// 【決まり】並びは曲の発売順と動画の種類の順だけ（再生回数の順・人気の順にはしない）。無いものは作らない（空なら null や空の配列）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { OFFICIAL_VIDEO_SHOWS } from "./data/officialVideos.js";
// 細かい形（variant：FAN CAM・Dance Focus・ソロ Ver. など）の名前は、v461 で mvdata10 が足す OFFICIAL_VIDEO_VARIANTS（v461\mvdata10\SCHEMA.md）。
// まだ無い版でも読み込みが失敗しないよう、名前空間で読む（無い名前を普通に import すると、ファイルごと読めなくなる）
import * as officialVideoData from "./data/officialVideos.js";
import { OFFICIAL_VIDEO_KINDS, officialVideosForLive, officialVideosForMember, officialVideosForSong } from "./officialVideos.js";
import { summarizeMemberCenters, CENTER_SHAPE_LABELS, CENTER_ESTIMATE_MARK } from "./centerChart.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
// 曲の発売順（同じ日は songs.js の順）
const SONG_ORDER = new Map(
  SONGS.map((song, index) => ({ song, index }))
    .sort((a, b) => String(a.song.releaseDate).localeCompare(String(b.song.releaseDate)) || a.index - b.index)
    .map(({ song }, order) => [song.id, order])
);

const kindOrder = (kind) => OFFICIAL_VIDEO_KINDS[kind]?.order ?? 99;
export const kindLabel = (kind) => OFFICIAL_VIDEO_KINDS[kind]?.label ?? "そのほか";
// 動画の札：細かい形の名前（FAN CAM など）があればそれ、無ければ種類の名前（ダンス映像 など）
export function videoTagLabel(video) {
  return officialVideoData.OFFICIAL_VIDEO_VARIANTS?.[video.variant]?.label ?? kindLabel(video.kind);
}

// 動画の種類の名前を、種類の順に重ならないように並べる（「MV・Dance Practice・ライブ映像」）
export function describeKinds(videos) {
  return [...new Set(videos.map((video) => video.kind))].sort((a, b) => kindOrder(a) - kindOrder(b)).map(kindLabel);
}

// ---- ライブ履歴 → その公演の公式映像 ----

// 公演（liveHistory.js の id）の公式映像のまとめ。無ければ null（ライブ履歴にボタンを出さない）。
// 戻り値：{ liveId, showKeys, videos, digestCount（公演全体のダイジェスト）, songClipCount（曲ごとの映像）, total }
export function liveOfficialVideoSummary(liveId) {
  if (!liveId) return null;
  const videos = officialVideosForLive(liveId);
  if (videos.length === 0) return null;
  const showKeys = [...new Set(videos.map((video) => video.show))];
  const digestCount = videos.filter((video) => video.scope === "digest").length;
  return { liveId, showKeys, videos, digestCount, songClipCount: videos.length - digestCount, total: videos.length };
}

// ライブ履歴の公演のうち、公式映像がある公演の id（テスト・点検用。図鑑の公演が指す liveId のうち、映像が1本以上あるもの）
export function liveIdsWithOfficialVideos() {
  const ids = new Set(Object.values(OFFICIAL_VIDEO_SHOWS).map((show) => show.liveId).filter(Boolean));
  return [...ids].filter((liveId) => liveOfficialVideoSummary(liveId));
}

// ボタンの文字。「YouTube の公式映像（3本）」。中身の種類（ダイジェスト・曲の映像）は短く添える
export function liveOfficialVideoButtonLabel(summary) {
  return `YouTube の公式映像（${summary.total}本）`;
}

export function liveOfficialVideoNote(summary) {
  const parts = [];
  if (summary.digestCount) parts.push(`公演のダイジェスト ${summary.digestCount}本`);
  if (summary.songClipCount) parts.push(`曲ごとのライブ映像 ${summary.songClipCount}本`);
  return parts.join("・");
}

// ---- メンバーのページ → 本人が中心の動画・センター曲の動画 ----

// メンバーの公式動画のまとめ。戻り値：{ memberId, memberName, focusVideos, centerSongs, focusCount, centerSongCount } か null（どちらも無い）
//   focusVideos：その人が中心の映像（Dance Focus・FAN CAM・ソロ Ver.・オフショット・少人数の歌唱など。データの memberIds にその人がいるもの。
//     全員の映像には memberIds を付けない決まり＝SCHEMA.md）。[{ video, song（先頭の曲）, songTitles, kindLabel（札）, otherMembers }]。曲の発売順 → 種類の順
//   centerSongs：その人のセンター曲のうち、公式動画が1本以上ある曲（発売順）。
//     [{ song, shapeLabel（単独センター／Wセンター／複数センター）, estimated（［推定］）, videos, kindLabels }]
// 人ごとの本数は画面に出さない（人を比べない。SCHEMA.md）。数はテスト・点検のためだけに返す。
export function memberOfficialVideoGuide(memberId, { songs = SONGS } = {}) {
  const member = MEMBER_BY_ID.get(memberId);
  if (!member) return null;
  const focusVideos = officialVideosForMember(memberId)
    .filter((video) => video.scope !== "digest")
    .map((video) => {
      const songIdsInApp = video.songIds.filter((id) => SONG_BY_ID.has(id));
      return {
        video,
        song: SONG_BY_ID.get(songIdsInApp[0]) ?? null,
        songTitles: songIdsInApp.map((id) => SONG_BY_ID.get(id).title),
        kindLabel: videoTagLabel(video),
        // 少人数の映像：一緒に中心になっている人（名前は members.js から）
        otherMembers: video.memberIds.filter((id) => id !== memberId).map((id) => MEMBER_BY_ID.get(id)?.name).filter(Boolean),
      };
    })
    .filter((entry) => entry.song) // 図鑑の曲のページで見られるもの（曲がアプリにある）だけ
    .sort((a, b) => (SONG_ORDER.get(a.song.id) ?? 0) - (SONG_ORDER.get(b.song.id) ?? 0) || kindOrder(a.video.kind) - kindOrder(b.video.kind));

  const centerSongs = summarizeMemberCenters(member.name, songs)
    .rows.map((row) => {
      const videos = officialVideosForSong(row.song.id);
      return {
        song: row.song,
        shapeLabel: CENTER_SHAPE_LABELS[row.shape],
        estimated: Boolean(row.status && row.status !== "confirmed"),
        videos,
        kindLabels: describeKinds(videos),
      };
    })
    .filter((entry) => entry.videos.length > 0);

  if (focusVideos.length === 0 && centerSongs.length === 0) return null;
  return { memberId, memberName: member.name, focusVideos, centerSongs, focusCount: focusVideos.length, centerSongCount: centerSongs.length };
}

// 欄の下の説明の書き出し（本数は書かない＝人を比べない）。「本人が中心の動画と、センター曲の動画です」
export function memberOfficialVideoSummaryText(guide) {
  const parts = [];
  if (guide.focusCount) parts.push("本人が中心の動画");
  if (guide.centerSongCount) parts.push("センター曲の動画");
  return `${parts.join("と、")}です`;
}

export { CENTER_ESTIMATE_MARK };
