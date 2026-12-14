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
// 【途中の問題（2026-12-15 レビュー M2 で追加）】問題が始まったとき・ノーマルで間違えたときにも保存し、
// 「その問題が始まった時刻（端末の時計）・その問題でのミス・押した曲」を残す。戻ったときは、その問題を
// 頭から出し直すが、閉じる前にその問題で使った時間（上限あり、下の ONLINE_BATTLE_RESUME_MAX_CARRIED_MS_PER_QUESTION）
// と、その問題でのミスを足したまま始める。1問を確定した直後（ハード・LOVE連チャンの不正解を含む）にも保存するので、
// 「間違えた直後に閉じて、同じ問題を答え直す」こともできない。LOVE連チャンで脱落が決まっていた記録からは、
// 続きを始めずにそのまま結果を送る。
//
// 【分かっている限界】別の端末で入り直した・この端末のデータを消した場合は、今までどおり最初からになる。
// 試合が終わったとき・自分で抜けたときは、この記録を消す（clearOnlineBattleResumeSnapshot）。

export const ONLINE_BATTLE_RESUME_STORAGE_KEY = "equalLoveIntroQuiz.onlineBattleResume.v1";
// 2: 途中の問題（inProgress）と脱落（runFailed）を足した形。1 の記録も今までどおり読める。
const RESUME_FORMAT_VERSION = 2;
const READABLE_FORMAT_VERSIONS = [1, 2];

// 途中で閉じた問題に足す時間の上限（1問あたり、何回閉じても合計でこの長さまで）。
// 【決め方】この3モードには1問の制限時間がなく、ふだんの1問は数秒〜20秒ほどで答えている。
// 60秒あれば、ふつうに考えている途中で閉じた人は「使った時間がそのまま足される」ので、閉じても得をしない。
// 一方、電話が来た・アプリが裏で落ちたなど、本人のせいではない長い中断で試合全体が台無しにならないよう、
// 1問ぶんの「とても遅い回答」程度で止める。
export const ONLINE_BATTLE_RESUME_MAX_CARRIED_MS_PER_QUESTION = 60_000;

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

// 保存する内容を作る（純粋関数）。
// stats: js/timeAttackScreen.js の getCurrentTimeAttackStats() の戻り値
// inProgress: 問題の途中なら { startedAtWallMs, missCount, selectedAnswers, carriedElapsedMs }、問題の間なら null
export function buildOnlineBattleResumeSnapshot({ matchId, nextIndex, stats, inProgress = null }) {
  return {
    v: RESUME_FORMAT_VERSION,
    matchId,
    nextIndex,
    totalElapsedMs: stats.totalElapsedMs,
    correctCount: stats.correctCount,
    missCount: stats.missCount,
    skippedCount: stats.skippedCount ?? 0,
    perQuestionResults: stats.perQuestionResults ?? [],
    runFailed: stats.runFailed === true,
    inProgress: inProgress
      ? {
          startedAtWallMs: inProgress.startedAtWallMs,
          missCount: inProgress.missCount,
          selectedAnswers: [...(inProgress.selectedAnswers ?? [])],
          carriedElapsedMs: inProgress.carriedElapsedMs ?? 0,
        }
      : null,
  };
}

// 途中だった問題の記録を、戻った時刻 nowMs で読み直す。形が壊れていれば null。
function readInProgressQuestion(inProgress, nowMs) {
  if (!inProgress || typeof inProgress !== "object") return null;
  const { startedAtWallMs, missCount, selectedAnswers, carriedElapsedMs } = inProgress;
  if (typeof startedAtWallMs !== "number" || !Number.isFinite(startedAtWallMs)) return null;
  if (!Number.isInteger(missCount) || missCount < 0) return null;
  if (!Array.isArray(selectedAnswers) || !selectedAnswers.every((title) => typeof title === "string")) return null;
  if (!isNonNegativeNumber(carriedElapsedMs)) return null;
  // 端末の時計が戻っていたときは、閉じていた間を0として扱う（マイナスにはしない）。
  const usedMs = Number.isFinite(nowMs) ? Math.max(0, nowMs - startedAtWallMs) : 0;
  return {
    missCount,
    selectedAnswers: [...selectedAnswers],
    carriedElapsedMs: Math.min(ONLINE_BATTLE_RESUME_MAX_CARRIED_MS_PER_QUESTION, carriedElapsedMs + usedMs),
  };
}

// 対戦の画面に入るときに、続きから再開するかを決める（純粋関数）。同じ試合の、壊れていない記録だけを使う。
// 戻り値: { resume: false }
//       または { resume: true, runEnded, nextIndex, stats, currentQuestion }
//         runEnded: 全問を終えていた・LOVE連チャンで脱落していた（続きを始めず結果を送る）
//         currentQuestion: 途中だった問題に足すもの { missCount, selectedAnswers, carriedElapsedMs } または null
export function decideOnlineBattleResume({ snapshot, matchId, totalQuestions, nowMs = Date.now() }) {
  if (!snapshot || typeof snapshot !== "object" || !READABLE_FORMAT_VERSIONS.includes(snapshot.v)) return { resume: false };
  if (typeof matchId !== "string" || snapshot.matchId !== matchId) return { resume: false };
  const { nextIndex } = snapshot;
  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex > totalQuestions) return { resume: false };
  if (![snapshot.totalElapsedMs, snapshot.correctCount, snapshot.missCount, snapshot.skippedCount].every(isNonNegativeNumber)) {
    return { resume: false };
  }
  if (!Array.isArray(snapshot.perQuestionResults) || snapshot.perQuestionResults.length !== nextIndex) return { resume: false };
  const runFailed = snapshot.runFailed === true;
  const stats = {
    totalElapsedMs: snapshot.totalElapsedMs,
    correctCount: snapshot.correctCount,
    missCount: snapshot.missCount,
    skippedCount: snapshot.skippedCount,
    perQuestionResults: snapshot.perQuestionResults,
    runFailed,
  };
  if (runFailed || nextIndex === totalQuestions) {
    if (nextIndex === 0) return { resume: false };
    return { resume: true, runEnded: true, nextIndex, stats, currentQuestion: null };
  }
  const currentQuestion = readInProgressQuestion(snapshot.inProgress, nowMs);
  // 1問も終えておらず、途中の問題の記録もなければ、戻すものがない（最初から始める）。
  if (nextIndex === 0 && !currentQuestion) return { resume: false };
  return { resume: true, runEnded: false, nextIndex, stats, currentQuestion };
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

// 試合が終わったとき・自分で抜けたときに呼ぶ（もう使わない記録を残さない）。
export function clearOnlineBattleResumeSnapshot(storage = globalThis.localStorage) {
  try {
    storage?.removeItem(ONLINE_BATTLE_RESUME_STORAGE_KEY);
  } catch {
    // 消せなくても、別の試合の記録は matchId が違うので使われない。
  }
}
