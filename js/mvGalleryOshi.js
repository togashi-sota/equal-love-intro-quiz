// MV ギャラリーの「推しの公式動画」（2026-12-27 v467 mvx14 新設。本人の依頼 2026-12-27【2】優先度 A。記録：C:\EqualLove-ai-lab\v467\mvx14\NOTES.md §4）
//
// 【何をするか】ギャラリーの「すべての MV」の絞り込みの選ぶ欄に、推しメン（js/oshiMembers.js で登録した人）ごとの1行を足す。
//   選ぶと、その人の センター曲（単独・W・複数）・ユニット曲・ソロ曲 の MV と、その人が中心の公式動画（Dance Focus・FAN CAM・個人 Ver.・少人数の歌唱など）が並ぶ。
//   新しい欄・ボタンをギャラリーの上に足さない（今ある選ぶ欄の中だけ）。
// 【データは二重に持たない】メンバーのページと同じ部品から読むだけ：
//   - センター曲と、その人が中心の動画：js/officialVideoLinks.js の memberOfficialVideoGuide（メンバーのページの「公式動画」の欄と同じ）
//   - ユニット曲・ソロ曲：js/memberUtils.js の getMemberUnitSongs・getMemberSoloSongs（メンバーのページの欄と同じ）
//   - 推しメン：js/oshiMembers.js（最推し → 登録した順）
// 【しないこと】全員が出る動画（データの memberIds が無いもの）を、推しの個人の動画として出さない（memberOfficialVideoGuide の決まりのまま）。
//   人ごとの本数を比べる表示・順位はしない（選ぶ欄の「（N本）」はその人の中の数だけ）。YouTube API のデータは使わない・保存しない。
// 【読み込み】ギャラリーの画面（js/mvGalleryScreen.js）だけが読む。ギャラリーは開いたときに import() で読まれるので、起動は重くならない。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { getFavoriteMemberIds, getMostOshiMemberId } from "./oshiMembers.js";
import { memberOfficialVideoGuide, CENTER_ESTIMATE_MARK } from "./officialVideoLinks.js";
import { getMemberUnitSongs, getMemberSoloSongs } from "./memberUtils.js";
import { mainMvVideoId } from "./officialVideos.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));

// 推しメンの ID（最推しが先、ほかは登録した順）。登録が読めないとき・いないときは []
export function listGalleryOshiMemberIds({ favoriteIds = null, mostOshiId = undefined } = {}) {
  let favorites = favoriteIds;
  let most = mostOshiId;
  try {
    if (favorites === null) favorites = getFavoriteMemberIds();
    if (most === undefined) most = getMostOshiMemberId();
  } catch {
    favorites = favorites ?? [];
    most = most ?? null;
  }
  const ids = [];
  [most, ...(Array.isArray(favorites) ? favorites : [])].forEach((id) => {
    if (id && MEMBER_BY_ID.has(id) && !ids.includes(id)) ids.push(id);
  });
  return ids;
}

// その人の公式動画のまとめ。{ memberId, memberName, mvRoles: Map(曲の ID → 札), focusVideos: [{ video, song, kindLabel, otherMembers }], count } か null（何も無い人）
//   mvRoles の札：「センター」「Wセンター」「複数センター」（推定のときは［推定］の印）・「ユニット曲」・「ソロ曲」。公式 MV のある曲だけ
//   focusVideos：その人が中心の動画のうち、公式 MV の本編でないもの（MV は上の MV の一覧に出るので、重ねない）
export function buildGalleryOshiGuide(memberId, { songs = SONGS } = {}) {
  const member = MEMBER_BY_ID.get(memberId);
  if (!member) return null;
  const guide = memberOfficialVideoGuide(memberId, { songs });
  const mvRoles = new Map();
  const add = (song, label) => {
    if (!song || !mainMvVideoId(song.id) || mvRoles.has(song.id)) return;
    mvRoles.set(song.id, label);
  };
  (guide?.centerSongs ?? []).forEach((row) => add(row.song, `${centerShortLabel(row.shapeLabel)}${row.estimated ? `（${CENTER_ESTIMATE_MARK}）` : ""}`));
  getMemberUnitSongs(songs, MEMBERS, memberId).forEach((song) => add(song, "ユニット曲"));
  getMemberSoloSongs(songs, MEMBERS, memberId).forEach((song) => add(song, "ソロ曲"));
  const mainIds = new Set(songs.map((song) => mainMvVideoId(song.id)).filter(Boolean));
  const focusVideos = (guide?.focusVideos ?? []).filter((entry) => !mainIds.has(entry.video.id));
  if (!mvRoles.size && !focusVideos.length) return null;
  return { memberId, memberName: member.name, mvRoles, focusVideos, count: mvRoles.size + focusVideos.length };
}

// 「単独センター」→「センター」（カードの小さな札は短く。W・複数はそのまま）
function centerShortLabel(shapeLabel) {
  if (!shapeLabel) return "センター";
  if (shapeLabel === "単独センター") return "センター";
  return shapeLabel; // 「Wセンター」「複数センター」はメンバーのページと同じ言葉
}

// 選ぶ欄の value（"oshi:<メンバーの ID>"）→ メンバーの ID か null
export function parseOshiFilterValue(value) {
  const text = String(value ?? "");
  return text.startsWith("oshi:") && MEMBER_BY_ID.has(text.slice(5)) ? text.slice(5) : null;
}
