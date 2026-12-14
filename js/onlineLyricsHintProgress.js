// 【2026-12-15 v451 battle §4】オンラインの歌詞クイズ対戦（正解数バトル・ポイントバトル）で、
// 「その問題で自分が何段階目までヒントを開いたか」を、この端末に覚えておく。
//
// なぜ必要か：ポイントバトルの点数は「回答した時点で開いていたヒントの段階」で決まる（少ないヒントで当てるほど高い）。
// 開いた段階は画面のメモリ（myOpenedHintLevel）だけにあったため、問題の途中でアプリを閉じて開き直す・
// 再読み込みすると「ヒント1」に戻り、ヒント3まで見てから、ヒント1の点数で答えられた。
// ここに残しておき、同じ試合の同じ問題へ戻ったときは、開いた段階をそのまま戻す（減らさない）。
//
// - 保存先は localStorage の新しいキー1つだけ（今の試合・今の問題の1件だけを上書きする。前のデータの形は変えない）。
// - 早押しバトルはヒントが時間で全員に出る（サーバーの時刻で決まる）ので、ここは使わない。
// - 改造したアプリなら自己申告の段階を偽れることは変わらない（Rules では確かめられない。提案 P1 に記録）。
//   ここで防ぐのは、ふつうのアプリで「閉じて開き直すだけ」でできてしまう得。

export const ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY = "equalLoveIntroQuiz.onlineLyricsHintProgress.v1";

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch (error) {
    return null;
  }
}

function isValidLevel(level, maxLevel) {
  return Number.isInteger(level) && level >= 1 && level <= maxLevel;
}

// 開いた段階を覚える（同じ問題の中で段階が下がることはないので、大きいほうを残す）。
export function saveOpenedHintLevel({ matchId, questionIndex, openedLevel, maxLevel = 4 }, storage = defaultStorage()) {
  if (!storage || typeof matchId !== "string" || !Number.isInteger(questionIndex) || !isValidLevel(openedLevel, maxLevel)) return;
  const previous = loadOpenedHintLevel({ matchId, questionIndex, maxLevel }, storage);
  const level = Math.max(previous ?? 1, openedLevel);
  try {
    storage.setItem(ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY, JSON.stringify({ v: 1, matchId, questionIndex, openedLevel: level }));
  } catch (error) {
    // 保存できない端末（容量不足・プライベートモード等）でも対戦は続ける（戻ったときに1から、の今までの動きになるだけ）
  }
}

// 同じ試合・同じ問題の記録があれば、その段階を返す。無ければ null。
export function loadOpenedHintLevel({ matchId, questionIndex, maxLevel = 4 }, storage = defaultStorage()) {
  if (!storage) return null;
  let saved;
  try {
    saved = JSON.parse(storage.getItem(ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY) ?? "null");
  } catch (error) {
    return null;
  }
  if (!saved || saved.v !== 1 || saved.matchId !== matchId || saved.questionIndex !== questionIndex) return null;
  return isValidLevel(saved.openedLevel, maxLevel) ? saved.openedLevel : null;
}

// 新しい問題を表示するときの「開いている段階」：記録があればそれ、無ければ 1。
export function resolveInitialOpenedHintLevel({ matchId, questionIndex, maxLevel = 4 }, storage = defaultStorage()) {
  return loadOpenedHintLevel({ matchId, questionIndex, maxLevel }, storage) ?? 1;
}
