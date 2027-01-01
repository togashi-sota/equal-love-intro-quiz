// 出題プールの絞り込み・シャッフル・4択生成を担当するファイル。

import { CATEGORY, SONGS } from "./data/songs.js";
// 【2026-12-05 v438・CONTRACTS F】音源の準備がない曲（songs.js にあって音源がまだ無い曲）は、どのクイズにも出題しない
import { isQuizReadySong } from "./songReadiness.js";

// 1問を作るのに最低限必要な曲数（正解1つ＋ダミー3つ＝4曲）。
// オリジナル問題作成モード（customQuizScreen.js）でも、選択曲だけをダミー選択肢の
// プールにする場合の下限として同じ値を使うため、外部公開している。
export const MIN_SONGS_REQUIRED = 4;

// カテゴリの選択値（"all" | "title-and-group" | "title-track"）に応じて曲を絞り込む。
// title-track      : 表題曲のみ
// title-and-group  : 表題曲＋全員曲（ユニット曲を除く）
// all              : 絞り込みなし（ユニット曲も含む全曲）
// 【2026-12-05 v438】どのカテゴリでも、音源の準備がない曲（発表済み・発売前に songs.js へ先に登録した曲など）は外す。
// ほとんどのモード（イントロ・アウトロ・一瞬・タイムアタック・ローカル対戦・オンライン対戦のカテゴリ・4択の不正解の候補）は
// ここを通って曲を決めるため、ここで外せば出題にも選択肢にも出ない（js/songReadiness.js）。
export function filterSongsByCategory(songs, categoryFilterValue) {
  const readySongs = songs.filter(isQuizReadySong);
  if (categoryFilterValue === "title-track") {
    return readySongs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
  }
  if (categoryFilterValue === "title-and-group") {
    return readySongs.filter(
      (song) => song.category === CATEGORY.TITLE_TRACK || song.category === CATEGORY.GROUP_SONG
    );
  }
  return readySongs;
}

// 【v473 titles・本人の依頼 2026-12-31 §1・§4】称号の「全曲」の確かめに使う、アプリとして出題できる全曲の数（音源を使うモード）。
// 固定の数（84）は書かない：js/data/songs.js の曲の一覧から、音源の準備がある曲（isQuizReadySong）を数える。
// 新曲が songs.js に加わり音源の準備ができれば、自動でこの数が増える（端末に音源があるかどうかは、ここでは見ない）。
export function countQuizCatalogSongs(songs = SONGS) {
  return listQuizCatalogSongIds(songs).length;
}

// 【v474 titles・本人の依頼 2027-01-01 §3】同じ「アプリの今の出題対象の全曲」の id の一覧。
// マスター系の「全曲」は、この曲が1曲残らず出題されたかで確かめる（問題数だけでは、同じ曲が2回出た回を見分けられないため）。
export function listQuizCatalogSongIds(songs = SONGS) {
  return filterSongsByCategory(songs, "all").map((song) => song.id);
}

// 曲プールに対して、出題数の選択値（"5" | "10" | "all"）を実際の問題数に変換する。
// プールの曲数より多い数は選べないので、プールの曲数で上限を切る。
export function resolveQuestionCount(questionCountValue, poolSize) {
  if (questionCountValue === "all") {
    return poolSize;
  }
  const requestedCount = Number(questionCountValue);
  return Math.min(requestedCount, poolSize);
}

// プールが4曲未満なら、4択クイズを作れないのでエラーメッセージを返す。
// 問題なければ null を返す。
export function validatePoolSize(pool) {
  if (pool.length < MIN_SONGS_REQUIRED) {
    return "曲数が足りません。カテゴリの範囲を広げてください。";
  }
  return null;
}

// 曲プールを、音源が読み込み済みの曲だけに絞り込む（純粋関数）。
// importedSongIdsは、この端末にIndexedDBで保存済みの曲idの集合（Set推奨。配列でも可）。
// 本人指示（2026-08-15）：音源（歌詞クイズの場合は歌詞）を読み込んでいない曲は、
// 出題にも4択の選択肢にも一切出さない。実際にIndexedDBへアクセスする部分は
// js/audioStorage.jsのfilterSongsWithImportedAudio()が担当し、この関数自体は
// IndexedDBに触れない（tests/quiz.test.jsでそのままテストできるようにするため）。
export function filterSongsByAvailableAudio(songs, importedSongIds) {
  const importedSet = importedSongIds instanceof Set ? importedSongIds : new Set(importedSongIds);
  return songs.filter((song) => importedSet.has(song.id));
}

// 音源を読み込み済みの曲だけで4択クイズを作れるかを検証する。
// validatePoolSize（カテゴリの絞り込みが原因）とはメッセージを分け、
// 「音源を読み込めば解決する」ことが伝わるようにする。
export function validatePlayablePoolSize(pool) {
  if (pool.length < MIN_SONGS_REQUIRED) {
    return "音源を読み込んだ曲が足りません。ホームの「データを追加・更新」から曲を追加するか、カテゴリの範囲を広げてください。";
  }
  return null;
}

// 配列をシャッフルした「新しい配列」を返す（元の配列は書き換えない）。
// Fisher–Yatesアルゴリズムを使い、どの並び順も同じ確率で出るようにしている。
//
// randomは「0以上1未満の乱数を返す関数」。デフォルトはMath.randomのため、
// 引数を渡さない既存の呼び出し元（通常プレイ・タイムアタック・苦手曲モード等）は
// 今までと完全に同じ動作のまま変わらない。対戦モードだけ、js/seededRandom.jsで作った
// 「シードから毎回同じ乱数列を返す関数」を渡すことで、全端末で同じ並び順を再現できる
// （2026-08-06、対戦モードのために追加）。
function shuffleArray(array, random = Math.random) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// プールをシャッフルし、先頭から count 曲を「出題する曲」として取り出す。
export function pickQuestionSongs(pool, count, random = Math.random) {
  return shuffleArray(pool, random).slice(0, count);
}

// 正解の曲とプール全体から、4択の選択肢（正解1つ＋ダミー3つ）を作る。
export function generateChoices(correctSong, pool, random = Math.random) {
  const distractorCandidates = pool.filter((song) => song.id !== correctSong.id);
  const distractors = shuffleArray(distractorCandidates, random).slice(0, 3);
  return shuffleArray([correctSong, ...distractors], random);
}

// 出題する曲一覧から、クイズ画面で使う問題データ（{ song, choices } の配列）を作る。
// distractorPool（ダミー選択肢の母集団）を省略した場合は、今までと同じくpool自身から
// ダミーを選ぶ（既存の呼び出し元は挙動が一切変わらない）。
// 【2026-09-14追加・本人指示：出題曲プールと回答選択肢プールの完全分離】オンライン対戦の
// 共同選曲機能で、出題対象（pool）とダミー選択肢の母集団（distractorPool＝現在の
// カテゴリ条件全体）を別々に扱えるようにするための引数。
export function buildQuizQuestions(pool, count, random = Math.random, distractorPool = pool) {
  const questionSongs = pickQuestionSongs(pool, count, random);
  return questionSongs.map((song) => ({
    song,
    choices: generateChoices(song, distractorPool, random),
  }));
}

// 復習クイズの問題を作る。通常のbuildQuizQuestionsと違い、「出題する曲」と
// 「ダミー選択肢を選ぶ元になるプール」を別々に受け取る。
// 復習対象（questionSongs）は間違えた曲がそのまま渡される想定で、件数による間引きは行わない
// （4曲未満でも4択が成立するよう、ダミーは常により大きいdistractorPoolから選ぶため）。
// generateChoices自体は通常のクイズと完全に共用し、変更しない。
export function buildReviewQuizQuestions(questionSongs, distractorPool) {
  // 【2026-12-05 v438】音源の準備がない曲は、復習・苦手曲・オリジナル問題でも出題しない（選択肢にも出さない）
  const shuffledQuestionSongs = shuffleArray(questionSongs.filter(isQuizReadySong));
  distractorPool = distractorPool.filter(isQuizReadySong);
  return shuffledQuestionSongs.map((song) => ({
    song,
    choices: generateChoices(song, distractorPool),
  }));
}

// 曲IDの配列から、クイズの問題データ（{ song, choices } の配列）を組み立てる。
// 苦手曲モード・将来のオリジナル問題作成モードなど、「曲IDの配列を渡してクイズを始める」系の
// 特別モード全般で共通して使う想定の汎用エンジン。「どの曲を選ぶか」は呼び出し側の責務とし、
// ここでは選ばれた曲IDをsongs.jsの曲データに引き直し、buildReviewQuizQuestions（既存、
// 出題対象とダミー選択肢のプールを別々に扱える）にそのまま渡すだけに専念する。
export function buildQuestionsFromSongIds(songIds, distractorPool) {
  const questionSongs = songIds
    .map((songId) => SONGS.find((song) => song.id === songId))
    .filter((song) => song !== undefined) // データ不整合で曲が見つからない場合は除外する
    .filter(isQuizReadySong); // 【2026-12-05 v438】音源の準備がない曲は出題しない（オリジナル問題で選んでいても）
  return buildReviewQuizQuestions(questionSongs, distractorPool);
}

// 【2026-12-15 v450 games係】オリジナル問題作成モード（音源を使う形式：イントロ・アウトロ・ランダム再生）で、
// 出題する曲と不正解の選択肢の母集団を決める（純粋関数。音源の有無は呼び出し側が調べて渡す）。
// 【直したこと】以前は (1) 選んだ曲に音源が1曲も無いとき、音源の無い曲のまま始めていた、
// (2) 不正解の選択肢を選ぶカテゴリ（初期値「表題曲のみ」）に音源のある曲が少ないと、選択肢が4つに満たず、
// 問題画面の描画（choices[index].title）で止まっていた。
//   playableSelectedSongs : 選んだ曲のうち、この端末に音源がある曲
//   categoryPlayablePool  : 不正解の選択肢のカテゴリのうち、音源がある曲
//   allPlayableSongs      : この端末で音源がある全曲（クイズに出せる曲だけ）
// 戻り値：{ ok: true, questionSongIds, distractorPool, widened }（widened＝カテゴリでは足りず全曲へ広げた）
//         { ok: false, reason, message }（始めない。message は画面に出す案内）
export function planCustomAudioQuiz({ playableSelectedSongs, categoryPlayablePool, allPlayableSongs }) {
  if (playableSelectedSongs.length === 0) {
    return {
      ok: false,
      reason: "no-playable-selected",
      message: "選んだ曲の音源が、この端末にありません。ホームの「データを追加・更新」から音源を入れてください。",
    };
  }
  // 正解の曲がカテゴリに入っていても不正解が3つ選べるよう、カテゴリに4曲以上あればそのまま使う。
  const useCategory = categoryPlayablePool.length >= MIN_SONGS_REQUIRED;
  const distractorPool = useCategory ? categoryPlayablePool : allPlayableSongs;
  if (distractorPool.length < MIN_SONGS_REQUIRED) {
    return {
      ok: false,
      reason: "too-few-playable-songs",
      message: `4択を作るには、音源の入った曲が${MIN_SONGS_REQUIRED}曲以上必要です（この端末は今${allPlayableSongs.length}曲）。ホームの「データを追加・更新」から音源を入れてください。`,
    };
  }
  return {
    ok: true,
    questionSongIds: playableSelectedSongs.map((song) => song.id),
    distractorPool,
    widened: !useCategory,
  };
}
