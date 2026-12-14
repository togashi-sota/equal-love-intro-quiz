// 【2026-12-15 v451 battle P4】続けて遊んだとき、同じ曲ばかり出ないようにするための小さな部品。
//
// 本人の判断（P4 採用）：同じ対戦中の同じ問題・直前と同じ曲の連続・同じヒントばかりを、
// 候補が十分あるときは避ける。候補が少ないときに遊べなくなる制限はしない。
// 苦手曲を練習・オリジナル問題（問題をつくる）・復習など、繰り返しに意味があるモードには使わない。
//
// 1回の中では、もともとどのモードも曲を重ねずに選んでいる（シャッフルして先頭から取る）。
// ここで扱うのは「前の回（直前の1回）」との重なり。
//
// 使い方は2つ：
// (1) 1人で遊ぶモード：pickSongsAvoidingRecent() で、前の回の曲を後回しにして選ぶ。
// (2) オンライン対戦：全員が同じ seed から同じ問題を作る仕組みは変えない。ホストが seed を決めるときに、
//     いくつかの候補 seed で「全員が作るのと同じ問題」を作ってみて、前の試合と重なりが一番少ない seed を選ぶ
//     （chooseSeedAvoidingRecentSongs）。参加者の端末は今までどおり seed から問題を作るだけなので、
//     古い版のアプリとも同じ問題になる（問題の作り方の版を上げる必要がない）。

import { generateChoices } from "./quiz.js";

// 配列を並べ替えた新しい配列を返す（元の配列は変えない）。js/quiz.js の shuffleArray と同じ Fisher–Yates。
function shuffleArray(array, random = Math.random) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// 前の回の曲を「どれだけ」避けられたかの評価。小さいほど良い。
// 1番目：前の回と同じ曲の数。2番目：最初の問題が前の回の最後の曲と同じか（直前と同じ曲の連続）。
export function scoreRepeat(songIds, recentSongIds = [], previousLastSongId = null) {
  const recent = new Set(recentSongIds);
  const overlap = songIds.filter((songId) => recent.has(songId)).length;
  const repeatsLast = previousLastSongId !== null && songIds[0] === previousLastSongId ? 1 : 0;
  return { overlap, repeatsLast };
}

function isBetterScore(a, b) {
  if (a.overlap !== b.overlap) return a.overlap < b.overlap;
  return a.repeatsLast < b.repeatsLast;
}

// (1) 1人で遊ぶモード用。pool（曲オブジェクトの配列）から count 曲を、前の回の曲を後回しにして選ぶ。
// - 前の回に出なかった曲が count 曲以上あれば、前の回の曲は出ない。
// - 足りなければ、足りない分だけ前の回の曲から（ランダムに）足す。曲数が少なくても必ず count 曲そろう。
// - 選んだ曲の順番はシャッフルし直す。最初の問題が前の回の最後の曲になったら、ほかの曲と入れ替える。
export function pickSongsAvoidingRecent(pool, count, { recentSongIds = [], previousLastSongId = null } = {}, random = Math.random) {
  const recent = new Set(recentSongIds);
  const fresh = shuffleArray(pool.filter((song) => !recent.has(song.id)), random);
  const repeated = shuffleArray(pool.filter((song) => recent.has(song.id)), random);
  const picked = shuffleArray([...fresh, ...repeated].slice(0, count), random);
  if (picked.length > 1 && previousLastSongId !== null && picked[0].id === previousLastSongId) {
    const swapIndex = 1 + Math.floor(random() * (picked.length - 1));
    [picked[0], picked[swapIndex]] = [picked[swapIndex], picked[0]];
  }
  return picked;
}

// 1人で遊ぶモード用：buildQuizQuestions（js/quiz.js）と同じ形の問題を、前の回の曲を後回しにして作り、
// 今回の曲を key の「前の回」として覚える。選択肢（4択）の作り方は buildQuizQuestions と同じ generateChoices。
export function buildQuizQuestionsAvoidingRecent(pool, count, key, random = Math.random) {
  const songs = pickSongsAvoidingRecent(pool, count, getRecentQuestionSongs(key), random);
  rememberRecentQuestionSongs(key, songs.map((song) => song.id));
  return songs.map((song) => ({ song, choices: generateChoices(song, pool, random) }));
}

// (2) オンライン対戦用。候補の seed を順に試し、前の試合と一番重ならない seed を返す。
// buildSongIdsForSeed(seed)：その seed で全員が作るのと同じ問題の曲IDの並び（作れなければ空配列）。
// 前の試合の曲が分からない・問題を作れないときは、最初の候補（今までと同じ、ただの乱数）を返す。
// 候補の数は計算の量の上限で、遊び方の決まりではない（表題曲23曲から5問なら、12個で約97%の確率で重なり0）。
export const SEED_CANDIDATE_COUNT = 12;

export function chooseSeedAvoidingRecentSongs({ candidateSeeds, buildSongIdsForSeed, recentSongIds = [], previousLastSongId = null }) {
  if (!Array.isArray(candidateSeeds) || candidateSeeds.length === 0) return null;
  const firstSeed = candidateSeeds[0];
  if (recentSongIds.length === 0 && previousLastSongId === null) return firstSeed;
  let bestSeed = firstSeed;
  let bestScore = null;
  for (const seed of candidateSeeds) {
    let songIds;
    try {
      songIds = buildSongIdsForSeed(seed) ?? [];
    } catch (error) {
      songIds = [];
    }
    if (songIds.length === 0) continue;
    const score = scoreRepeat(songIds, recentSongIds, previousLastSongId);
    if (bestScore === null || isBetterScore(score, bestScore)) {
      bestSeed = seed;
      bestScore = score;
    }
    if (score.overlap === 0 && score.repeatsLast === 0) break; // これ以上良くならない
  }
  return bestSeed;
}

// オンライン対戦の画面が問題を作るときに足す予備曲の数（js/onlineBattleScreen.js・onlineInstant*Screen.js の
// AUDIO_FAILURE_RESERVE_SIZE と同じ値）。予備を足すと乱数の使い方が変わるモードがあるため、同じ数で作ってみる。
export const ONLINE_RESERVE_COUNT_FOR_PREVIEW = 3;

// オンライン対戦の新しい試合の seed を、ホストが選ぶ。
// buildQuestions(gameMode, settings, seed, reserveCount)：js/battleModes/index.js の buildQuestionsForMode（全員が使うのと同じ関数）。
// previousSettings・previousSeed：直前の試合のもの（このルームで試合をしたことが無ければ null）。
// 歌詞クイズ対戦のように、歌詞の読み込みが無いと問題を作れないモードは空になり、最初の候補（今までと同じ乱数）を使う。
export function chooseOnlineMatchSeed({ gameMode, previousSettings, previousSeed, nextSettings, candidateSeeds, buildQuestions }) {
  const songIdsOf = (settings, seed) =>
    (buildQuestions(gameMode, settings, seed, ONLINE_RESERVE_COUNT_FOR_PREVIEW) ?? [])
      .filter((question) => !question.isReserve)
      .map((question) => question.song?.id)
      .filter(Boolean);
  let previousSongIds = [];
  if (previousSettings && previousSeed !== null && previousSeed !== undefined) {
    try {
      previousSongIds = songIdsOf(previousSettings, previousSeed);
    } catch (error) {
      previousSongIds = [];
    }
  }
  return chooseSeedAvoidingRecentSongs({
    candidateSeeds,
    buildSongIdsForSeed: (seed) => songIdsOf(nextSettings, seed),
    recentSongIds: previousSongIds,
    previousLastSongId: previousSongIds.length > 0 ? previousSongIds[previousSongIds.length - 1] : null,
  });
}

// 1人で遊ぶモードの「前の回の曲」。アプリを開いている間だけ覚える（端末には保存しない＝
// 今までの保存データの形は変えない。アプリを閉じれば忘れる）。key はモードごと（例："intro"・"timeAttack:intro"）。
const recentQuestionSongIdsByKey = new Map();

export function getRecentQuestionSongs(key) {
  const songIds = recentQuestionSongIdsByKey.get(key) ?? [];
  return { recentSongIds: songIds, previousLastSongId: songIds.length > 0 ? songIds[songIds.length - 1] : null };
}

export function rememberRecentQuestionSongs(key, songIds) {
  recentQuestionSongIdsByKey.set(key, [...songIds]);
}

// テスト用：覚えている前の回の曲を消す。
export function clearRecentQuestionSongsForTest() {
  recentQuestionSongIdsByKey.clear();
}
