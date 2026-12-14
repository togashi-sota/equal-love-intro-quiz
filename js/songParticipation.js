// 曲ごとの参加者と、メンバーの活動休止の期間を組み合わせる共通の部品（2026-12-14 v447 history 係。v448 で歌唱・MV・ライブと確かめた度合いの言い方をここに集めた）。
// 質問AI（js/qaHistory.js）・曲の一覧（js/songlist.js）・メンバーの個人ページ（js/membersScreen.js）・年表（js/discographyScreen.js）が同じ関数を使い、
// 同じ情報を別のファイルに持たない（曲・センター・ユニットは songs.js、加入と卒業は members.js、休止と参加の例外は data/groupHistory.js）。

import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_HIATUS, SONG_PARTICIPATION_EXCEPTIONS } from "./data/groupHistory.js";
import { GROUP_INFO } from "./data/groupInfo.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const MEMBER_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const COLLAB_BY_ID = new Map((GROUP_INFO.collaborationSongs ?? []).map((song) => [song.id, song]));

// ===== 【v448 history】確かめた度合いと言い方（質問AI・個人ページ・曲の一覧で同じ言葉を使う） =====
// 確認済み＝公式、または複数の報道／推定＝報道・資料1つ、または公式の発表から読める範囲／不明＝確かめられない
export const PARTICIPATION_STATUS_LABEL = Object.freeze({ confirmed: "確認済み", probable: "推定", unknown: "不明" });
const VALUE_WORDS = {
  singing: { sang: "参加", absent: "不参加", unknown: "不明" },
  mv: { appeared: "出演", absent: "出ていない", unknown: "不明" },
};
const ASPECT_LABEL = { singing: "歌唱", mv: "MV" };

// 曲名にかぎかっこを付ける（曲名そのものが「」で囲まれている曲（「君と私の歌」など）は重ねない）
export function songTitleLabel(title) {
  const text = String(title ?? "");
  return /^「.*」$/.test(text) ? text : `「${text}」`;
}

// 記録の1項目（singing・mv）を { value, status, basis, sources } にそろえる。記録が無ければ null
export function aspectState(entry, aspect) {
  const item = entry?.[aspect];
  if (!item || typeof item !== "object") return null;
  const value = VALUE_WORDS[aspect]?.[item.value] ? item.value : "unknown";
  const status = value === "unknown" ? "unknown" : PARTICIPATION_STATUS_LABEL[item.status] ? item.status : "probable";
  return { value, status, basis: item.basis ?? "", sources: item.sources ?? [] };
}

// 一覧の札の形：「歌唱：不参加（推定）」「MV：出ていない（確認済み）」「MV：不明」
export function participationCell(aspect, state) {
  if (!state) return "";
  const word = VALUE_WORDS[aspect][state.value];
  return `${ASPECT_LABEL[aspect]}：${word}${state.status === "unknown" ? "" : `（${PARTICIPATION_STATUS_LABEL[state.status]}）`}`;
}

// 文の中の形：確認済みは言い切り、推定は「（推定）」を付け、不明は「不明」と書く
//   歌唱：「歌唱には参加していません」「歌唱には参加していないとみられます（推定）」「歌唱に参加したかは確認できていません（不明）」
//   MV ：「MV には出ていません」「MV には出ていないとみられます（推定）」「MV に出ているかは確認できていません（不明）」
export function participationSentence(aspect, state) {
  if (!state) return "";
  const probable = state.status === "probable";
  if (aspect === "singing") {
    if (state.value === "sang") return probable ? "歌唱に参加したとみられます（推定）" : "歌唱に参加しています";
    if (state.value === "absent") return probable ? "歌唱には参加していないとみられます（推定）" : "歌唱には参加していません";
    return "歌唱に参加したかは確認できていません（不明）";
  }
  if (state.value === "appeared") return probable ? "MV に出ているとみられます（推定）" : "MV に出ています";
  if (state.value === "absent") return probable ? "MV には出ていないとみられます（推定）" : "MV には出ていません";
  return "MV に出ているかは確認できていません（不明）";
}

// ライブでの歌唱（発売の時の歌唱とは別）：「2020年9月6日のデビュー3周年記念コンサートで歌唱（推定）」
export function liveCell(live) {
  const [year, month, day] = String(live?.date ?? "").split("-").map(Number);
  const date = year && month && day ? `${year}年${month}月${day}日` : "";
  return `ライブ：${date}の${live?.showName ?? "公演"}で歌唱${live?.status === "confirmed" ? "（確認済み）" : "（推定）"}`;
}

// 合同曲（groupInfo.js の collaborationSongs）か songs.js の曲の名前
function titleOfSongId(songId) {
  return SONG_BY_ID.get(songId)?.title ?? COLLAB_BY_ID.get(songId)?.title ?? songId;
}

// その人の曲ごとの参加の記録（歌唱・MV・ライブを別々に）。記録の順（発売・公開の順に書いてある）
//   返す形：[{ songId, title, label, isCollab, workId, singing, mv, live: [...], entry }]
export function participationRowsForMember(memberId) {
  const name = MEMBER_BY_ID.get(memberId)?.name;
  // ユニット曲・ソロ曲で、もともと歌唱メンバーでない曲は出さない（休止のために参加しなかったのではないので、「不参加」と並べると誤解になる）
  const notUnitMember = (songId) => { const song = SONG_BY_ID.get(songId); return Boolean(song?.members?.length) && !song.members.includes(name); };
  return SONG_PARTICIPATION_EXCEPTIONS.filter((entry) => entry.memberId === memberId).flatMap((entry) =>
    entry.songIds.filter((songId) => !notUnitMember(songId)).map((songId) => ({
      songId,
      title: titleOfSongId(songId),
      label: songTitleLabel(titleOfSongId(songId)),
      isCollab: COLLAB_BY_ID.has(songId),
      workId: entry.workId ?? null,
      singing: aspectState(entry, "singing"),
      mv: aspectState(entry, "mv"),
      live: entry.live ?? [],
      entry,
    })));
}

// その曲（合同曲も）・その人の記録。無ければ null
export function participationRowOf(songId, memberId) {
  return participationRowsForMember(memberId).find((row) => row.songId === songId) ?? null;
}

// 合同曲の id（質問の文から合同曲の名前を探すとき用）
export function collaborationSongs() {
  return [...COLLAB_BY_ID.values()];
}

// 休止の長さ（区切りの公演または休止の始まり〜再開）：「約1年」「約4か月」「約1か月」
export function hiatusDurationText(record) {
  if (!record?.resumedDate) return "";
  const from = new Date(`${record.lastStageDate ?? record.from}T00:00:00Z`);
  const to = new Date(`${record.resumedDate}T00:00:00Z`);
  const days = Math.round((to - from) / 86400000);
  if (days >= 330) return "約1年";
  if (days >= 45) return `約${Math.round(days / 30)}か月`;
  return "約1か月";
}

// その人の活動休止の記録（古い順）
export function getMemberHiatuses(memberId) {
  return MEMBER_HIATUS.filter((record) => record.memberId === memberId).slice().sort((a, b) => String(a.from).localeCompare(String(b.from)));
}

// その日が休止の間か（from 以上・resumedDate より前）
export function isDateInHiatus(record, date) {
  if (!record || !date) return false;
  return String(date) >= String(record.from) && (!record.resumedDate || String(date) < String(record.resumedDate));
}

// 曲の発売の日に＝LOVE にいたメンバー（加入日・卒業日から）
export function membersAtRelease(song) {
  if (!song?.releaseDate) return [];
  return MEMBERS.filter((member) => member.joinDate && member.joinDate <= song.releaseDate && (!member.graduationDate || member.graduationDate > song.releaseDate));
}

// 曲の参加の例外（その曲・その人の組み合わせ）
export function participationExceptionsOf(songId) {
  return SONG_PARTICIPATION_EXCEPTIONS.filter((entry) => entry.songIds.includes(songId));
}

// 曲の参加の様子をまとめる。
// singers：歌唱の参加者（ユニット・ソロは songs.js の members、表題曲・全員曲は発売の日にいた人から例外の不参加を除いた人）
// absent：休止などで歌唱に参加していない人 [{ member, exception }]
// unknownSinging：歌唱の参加が確かめられない人
// mvAbsent / mvUnknown：公式 MV の出演が無い／確かめられない人（MV の出演者の一覧そのものは登録していない）
// basis："members"（songs.js の歌唱メンバー）／"atRelease"（発売の日にいた人から数えた）／"none"（数えられない）
export function describeSongParticipation(song) {
  if (!song) return null;
  const exceptions = participationExceptionsOf(song.id);
  const exceptionOf = (memberId) => exceptions.find((entry) => entry.memberId === memberId) ?? null;
  const isUnit = (song.members ?? []).length > 0;
  const groupWide = song.category === CATEGORY.TITLE_TRACK || song.category === CATEGORY.GROUP_SONG;
  const base = isUnit ? song.members.map((name) => MEMBER_BY_NAME.get(name)).filter(Boolean) : groupWide ? membersAtRelease(song) : [];
  const absent = [];
  const unknownSinging = [];
  const singers = [];
  const singingOf = (entry) => aspectState(entry, "singing")?.value ?? null;
  const mvOf = (entry) => aspectState(entry, "mv")?.value ?? null;
  for (const member of base) {
    const exception = exceptionOf(member.id);
    if (singingOf(exception) === "absent") absent.push({ member, exception });
    else if (singingOf(exception) === "unknown") unknownSinging.push({ member, exception });
    else singers.push(member);
  }
  // ユニット曲・ソロ曲でも、その作品に公式に参加していない人（休止中）は「この作品には不参加」として添える
  const workAbsent = isUnit ? exceptions.filter((entry) => singingOf(entry) === "absent" && !base.some((member) => member.id === entry.memberId)).map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member) : [];
  const mvAbsent = exceptions.filter((entry) => mvOf(entry) === "absent").map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member);
  const mvUnknown = exceptions.filter((entry) => mvOf(entry) === "unknown").map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member);
  return {
    song,
    basis: isUnit ? "members" : groupWide ? "atRelease" : "none",
    isUnit,
    isSolo: isUnit && song.members.length === 1,
    singers,
    absent: [...absent, ...workAbsent.filter((row) => !absent.some((other) => other.member.id === row.member.id))],
    unitAbsentFromWork: workAbsent,
    unknownSinging,
    mvAbsent,
    mvUnknown,
    exceptions,
  };
}

// その人が歌唱に参加していない曲（例外の記録から。ユニット曲で、もともと歌唱メンバーでない曲は「不参加」に入れない）
export function songsMemberDidNotSing(memberId) {
  return SONGS.filter((song) => {
    const view = describeSongParticipation(song);
    return view && view.absent.some((row) => row.member.id === memberId && !view.unitAbsentFromWork.some((other) => other.member.id === memberId));
  });
}

// 休止の間に発売された曲（発売日だけで決める一覧。参加したかどうかは別に describeSongParticipation で見る）
export function songsReleasedDuring(record) {
  return SONGS.filter((song) => song.releaseDate && isDateInHiatus(record, song.releaseDate)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)) || SONGS.indexOf(a) - SONGS.indexOf(b));
}

// 曲の一覧・曲の詳しい画面に添える短い1行（例外があるときだけ）。無ければ null
export function participationNoteLine(song) {
  const view = describeSongParticipation(song);
  if (!view) return null;
  // 【v448】確かめた度合いごとに分ける（推定は「（推定）」を付ける。質問AI・個人ページと同じ言葉）
  const parts = [];
  for (const status of ["confirmed", "probable"]) {
    const names = view.absent.filter((row) => row.exception.reason === "hiatus" && aspectState(row.exception, "singing")?.status === status).map((row) => row.member.name);
    if (names.length) parts.push(`${names.join("・")}は活動休止中のため${view.isUnit ? "この作品に" : ""}不参加${status === "probable" ? "（推定）" : ""}`);
  }
  return parts.length ? parts.join("／") : null;
}

// 年表に出す、休止と再開の出来事（members.js の卒業と同じように、データから作る）
export function hiatusTimelineEntries() {
  return MEMBER_HIATUS.flatMap((record) => {
    const name = MEMBER_BY_ID.get(record.memberId)?.name ?? record.memberId;
    const rows = [{ date: record.announcedDate, title: `${name} ${record.wording === "休養" ? "休養" : "活動休止"}を発表`, hiatusId: record.id }];
    if (record.resumedDate) rows.push({ date: record.resumedDate, title: `${name} 活動再開`, hiatusId: record.id });
    return rows;
  });
}
