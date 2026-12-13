// 曲ごとの参加者と、メンバーの活動休止の期間を組み合わせる共通の部品（2026-12-14 v447 history 係）。
// 質問AI（js/qaHistory.js）・曲の一覧（js/songlist.js）・メンバーの個人ページ（js/membersScreen.js）・年表（js/discographyScreen.js）が同じ関数を使い、
// 同じ情報を別のファイルに持たない（曲・センター・ユニットは songs.js、加入と卒業は members.js、休止と参加の例外は data/groupHistory.js）。

import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_HIATUS, SONG_PARTICIPATION_EXCEPTIONS } from "./data/groupHistory.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const MEMBER_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member]));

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
  for (const member of base) {
    const exception = exceptionOf(member.id);
    if (exception?.singing === "absent") absent.push({ member, exception });
    else if (exception?.singing === "unknown") unknownSinging.push({ member, exception });
    else singers.push(member);
  }
  // ユニット曲・ソロ曲でも、その作品に公式に参加していない人（休止中）は「この作品には不参加」として添える
  const workAbsent = isUnit ? exceptions.filter((entry) => entry.singing === "absent" && !base.some((member) => member.id === entry.memberId)).map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member) : [];
  const mvAbsent = exceptions.filter((entry) => entry.mv === "absent").map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member);
  const mvUnknown = exceptions.filter((entry) => entry.mv === "unknown").map((entry) => ({ member: MEMBER_BY_ID.get(entry.memberId), exception: entry })).filter((row) => row.member);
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
  const parts = [];
  const absentNames = view.absent.filter((row) => row.exception.reason === "hiatus").map((row) => row.member.name);
  if (absentNames.length) parts.push(`${absentNames.join("・")}は活動休止中のため${view.isUnit ? "この作品に" : ""}不参加`);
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
