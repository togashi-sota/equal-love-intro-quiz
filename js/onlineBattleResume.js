// オンライン対戦（イントロ・ランダム再生・アウトロ対戦）で、対戦の途中にアプリを閉じて戻った・
// 再読み込みしたときに、「最初の問題からやり直し」にならず、続きの問題から再開するための記録
// （2026-12-15 v450 games係 新設）。
//
// 【何を防ぐか】この3モードは各自が自分のペースで進み、最後に合計タイム・ミス数を送って順位を決める。
// 以前は、対戦の途中でアプリを閉じて戻る（iPhone でアプリが裏で終了した・再読み込みした）と、
// 同じ seed から同じ問題を作り直して第1問からやり直していた。そのとき合計タイム・ミス数も0に戻るため、
//   ・それまでのミスやかかった時間が消える
//   ・一度聴いた問題の答えを知った状態で、もう一度タイムを計り直せる
// という、知識や実力と関係のない有利が生まれていた（わざと閉じて戻ることもできた）。
//
// 【仕組み】1問終えるたびに、この端末の localStorage に「どの試合の何問目まで終えたか」と
// その時点の合計タイム・正解数・ミス数・問題ごとの記録を保存する。同じ試合（matchId）に戻ったら、
// その続きの問題から再開する（終えた問題のタイム・ミスはそのまま残る）。
// Firebase には何も足さない（データベースのルールは変えない）。別の試合の記録は使わない。
//
// 【分かっている限界】閉じたときに途中だった問題は、その問題の頭から計り直す（その問題で使った時間は
// 数えない）。別の端末で入り直した・この端末のデータを消した場合は、今までどおり最初からになる。

export const ONLINE_BATTLE_RESUME_STORAGE_KEY = "equalLoveIntroQuiz.onlineBattleResume.v1";
const RESUME_FORMAT_VERSION = 1;

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

// 1問終えたときに保存する内容を作る（純粋関数）。
// stats: js/timeAttackScreen.js の getCurrentTimeAttackStats() の戻り値
export function buildOnlineBattleResumeSnapshot({ matchId, nextIndex, stats }) {
  return {
    v: RESUME_FORMAT_VERSION,
    matchId,
    nextIndex,
    totalElapsedMs: stats.totalElapsedMs,
    correctCount: stats.correctCount,
    missCount: stats.missCount,
    skippedCount: stats.skippedCount ?? 0,
    perQuestionResults: stats.perQuestionResults ?? [],
  };
}

// 対戦の画面に入るときに、続きから再開するかを決める（純粋関数）。
// 同じ試合で、1問以上終えていて、まだ全問は終えていない記録だけを使う。壊れた記録は使わない。
// 戻り値: { resume: false } または { resume: true, nextIndex, stats }
export function decideOnlineBattleResume({ snapshot, matchId, totalQuestions }) {
  if (!snapshot || typeof snapshot !== "object" || snapshot.v !== RESUME_FORMAT_VERSION) return { resume: false };
  if (typeof matchId !== "string" || snapshot.matchId !== matchId) return { resume: false };
  const { nextIndex } = snapshot;
  if (!Number.isInteger(nextIndex) || nextIndex <= 0 || nextIndex >= totalQuestions) return { resume: false };
  if (![snapshot.totalElapsedMs, snapshot.correctCount, snapshot.missCount, snapshot.skippedCount].every(isNonNegativeNumber)) {
    return { resume: false };
  }
  if (!Array.isArray(snapshot.perQuestionResults) || snapshot.perQuestionResults.length !== nextIndex) return { resume: false };
  return {
    resume: true,
    nextIndex,
    stats: {
      totalElapsedMs: snapshot.totalElapsedMs,
      correctCount: snapshot.correctCount,
      missCount: snapshot.missCount,
      skippedCount: snapshot.skippedCount,
      perQuestionResults: snapshot.perQuestionResults,
    },
  };
}

// ===== この端末の保存（localStorage。使えない端末では何もしない＝今までどおり最初から） =====

export function saveOnlineBattleResumeSnapshot(snapshot, storage = globalThis.localStorage) {
  try {
    storage?.setItem(ONLINE_BATTLE_RESUME_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // 保存できなくても対戦は続けられる。
  }
}

export function loadOnlineBattleResumeSnapshot(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(ONLINE_BATTLE_RESUME_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
