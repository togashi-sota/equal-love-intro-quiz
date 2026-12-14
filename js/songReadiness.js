// 曲の「準備の状態」（2026-12-05 v438 新設・担当どうしの約束 CONTRACTS F）。
//
// 【何を区別するか】公式発表済み／発売前／MV 公開済み／音源の準備がまだ／歌詞の準備がまだ／コールの準備がまだ／クイズで利用可能。
//
// 【二重登録にしないための決まり】新曲の置き場所は今までどおり1つだけ：
//   ・公式に発表された新曲は js/data/songs.js（SONGS）に足す（2026-08-17 本人指示：21stシングルの表題曲を、
//     音源ができる前に songs.js へ先に登録した方式と同じ）。発表だけの曲のために別の一覧は作らない。
//   ・「音源の準備ができたか」は、今までどおり js/data/audioMetadata.js（AUDIO_METADATA。実際の音源ファイルから
//     機械で作るデータ）に載っているかで決める（hasAudioSource）。人が「準備済み」と書き換える欄は作らない。
//   ・歌詞・コールの準備は、音源ができる前の曲だけ、songs.js の任意項目 readiness で書ける
//     （readiness: { lyrics: true|false, calls: true|false }。省略時、音源がまだの曲は「まだ」とみなす）。
//   ・公式の発表日は任意項目 announcedOn（"YYYY-MM-DD"）、発表の出典は任意項目 announcementUrls（公式 NEWS 等）。
//   ・自動更新で見つけた、まだ songs.js に無い曲（data/auto-feed.json の kind: "song"、playable: false）は、
//     人が確かめるまで「公式サイトで発表（アプリでは確認前）」として別に見せるだけ（songs.js には自動で足さない）。
//
// 【クイズに出さない決まり】音源の準備がない曲（songs.js にあって AUDIO_METADATA に無い曲）は、どのクイズにも出題しない。
//   出題の曲を決める根元（js/quiz.js の filterSongsByCategory・buildQuestionsFromSongIds・buildReviewQuizQuestions、
//   js/questionSource.js の sanitizeSongIds）で isQuizReadySong を通す。イントロ・ランダム・アウトロ・歌詞・一瞬・
//   タイムアタック・オリジナル・ローカル対戦・オンライン対戦・パーティーは、どれもこの根元を通って SONGS から出題する
//   （tests/songReadiness.test.js で確かめている）。songs.js に無い曲（自動で見つけた曲など）は、そもそも出題されない。
//   端末に音源を取り込んだかどうか（端末ごとの持ち物）の絞り込みは、今までどおり各モードが行う（この決まりとは別）。

import { SONGS } from "./data/songs.js";
import { hasAudioSource } from "./data/audioMetadata.js";
import { isOfficialMvLink } from "./songVideo.js";

const APP_SONG_IDS = new Set(SONGS.map((song) => song.id));

// アプリの曲（songs.js）なのに、音源そのものがまだ無い曲か（＝発表済み・音源の準備はまだ）
export function isAwaitingAudioSource(song) {
  return Boolean(song) && APP_SONG_IDS.has(song.id) && !hasAudioSource(song);
}

// クイズに出してよい曲か（音源の準備がない曲は出さない）。songs.js に無いテスト用の曲は、ここでは止めない
// （出題の関数を単体で試すテストの見本の曲を壊さないため。songs.js に無い曲は、出題の根元で SONGS から引くので出題されない）
export function isQuizReadySong(song) {
  return Boolean(song) && !isAwaitingAudioSource(song);
}

export function filterQuizReadySongs(songs) {
  return (songs ?? []).filter(isQuizReadySong);
}

function isIsoDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// 日本時間の今日（YYYY-MM-DD）。「発売前」は日本時間の日付で決める
export function todayInJapanForSongs(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 1曲の準備の状態。song は songs.js の1件、または自動更新の索引の曲（{ title, date, readiness, playable, review, source }）
// 戻り値：{ origin, announced, preRelease, mvPublished, audio, lyrics, calls, quizReady, releaseDate, announcedOn }
//   origin：app（songs.js の曲）／auto（自動で見つけた・アプリでは確認前）
//   lyrics・calls：true（準備済み）／false（まだ）／null（この画面では扱わない＝音源のある曲。端末ごとの持ち物は各画面が出す）
export function getSongReadiness(song, { today } = {}) {
  const isAppSong = Boolean(song) && APP_SONG_IDS.has(song.id);
  const releaseDate = isIsoDate(song?.releaseDate) ? song.releaseDate : isIsoDate(song?.date) ? song.date : null;
  const audio = isAppSong ? hasAudioSource(song) : song?.readiness?.audio === true && song?.playable === true;
  const explicit = song?.readiness ?? {};
  const lyrics = audio ? (explicit.lyrics === false ? false : null) : explicit.lyrics === true;
  const calls = audio ? (explicit.calls === false ? false : null) : explicit.calls === true;
  return {
    origin: isAppSong ? "app" : "auto",
    announced: true,
    preRelease: Boolean(releaseDate && isIsoDate(today) && releaseDate > today),
    // 【2026-12-15 v450 data】振り付け動画・ライブ映像・音源の動画は「MV 公開済み」にしない
    mvPublished: Boolean(song?.mvUrl || (song?.youtubeUrl && isOfficialMvLink(song))),
    audio,
    lyrics,
    calls,
    quizReady: isAppSong && audio,
    releaseDate,
    announcedOn: isIsoDate(song?.announcedOn) ? song.announcedOn : null,
  };
}

// 画面に出す札（短い言葉）。音源がある普通の曲は「発売前」のときだけ札を出す（いつもの曲の一覧を騒がしくしない）
//   戻り値：{ chips: [{ key, text }], pendingText: "音源・歌詞・コールの準備はまだ（クイズには出ません）" | null }
export function describeSongReadiness(readiness) {
  const chips = [];
  if (readiness.origin === "auto") chips.push({ key: "auto", text: "公式サイトで発表（アプリでは確認前）" });
  else if (!readiness.audio) chips.push({ key: "announced", text: "公式発表済み" });
  if (readiness.preRelease) chips.push({ key: "preRelease", text: "発売前" });
  if (readiness.mvPublished && !readiness.audio) chips.push({ key: "mvPublished", text: "MV公開済み" });
  if (readiness.audio) return { chips, pendingText: null };
  const pending = ["音源"];
  if (readiness.lyrics !== true) pending.push("歌詞");
  if (readiness.calls !== true) pending.push("コール");
  return { chips, pendingText: `${pending.join("・")}の準備はまだ（クイズには出ません）` };
}

// 札の行（DOM）。曲の一覧・作品の詳細・自動で見つけた新曲のカードで同じ見た目にする
export function buildSongReadinessLine(readiness, { className = "song-readiness-line" } = {}) {
  const { chips, pendingText } = describeSongReadiness(readiness);
  if (chips.length === 0 && !pendingText) return null;
  const line = document.createElement("span");
  line.className = className;
  chips.forEach((chip) => {
    const element = document.createElement("span");
    element.className = `song-readiness-chip is-${chip.key}`;
    element.textContent = chip.text;
    line.appendChild(element);
  });
  if (pendingText) {
    const text = document.createElement("span");
    text.className = "song-readiness-pending";
    text.textContent = pendingText;
    line.appendChild(text);
  }
  return line;
}
