// js/onlineBattleResume.js（オンライン対戦の途中でアプリを閉じて戻ったとき、続きの問題から再開する記録）のテスト。
// 2026-12-15 v450 games係 新設。偽の保存先（Map）とダミーの問題だけを使う。

import {
  buildOnlineBattleResumeSnapshot,
  decideOnlineBattleResume,
  saveOnlineBattleResumeSnapshot,
  loadOnlineBattleResumeSnapshot,
  clearOnlineBattleResumeSnapshot,
  ONLINE_BATTLE_RESUME_STORAGE_KEY,
  ONLINE_BATTLE_RESUME_MAX_CARRIED_MS_PER_QUESTION,
} from "../js/onlineBattleResume.js";
import {
  startTimeAttackRun,
  recordTimeAttackAnswer,
  registerTimeAttackMiss,
  getCurrentTimeAttackStats,
  restoreTimeAttackRunProgress,
  getCurrentTimeAttackQuestionProgress,
  registerTimeAttackSelection,
  markTimeAttackRunFailed,
} from "../js/timeAttackScreen.js";
import { assertEqual } from "./test-utils.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}

function fakeQuestion(songId) {
  return { song: { id: songId, title: `曲${songId}` }, choices: [{ id: songId, title: `曲${songId}` }, { id: "x", title: "X" }, { id: "y", title: "Y" }, { id: "z", title: "Z" }] };
}

// 1問ずつ「ミス missPerQuestion 回 → elapsedMs で正解」を記録して、続きの記録を保存する（main.js の流れの再現）
function playQuestions({ storage, matchId, songIds, elapsedMs, missPerQuestion = 0 }) {
  songIds.forEach((songId, index) => {
    for (let miss = 0; miss < missPerQuestion; miss++) registerTimeAttackMiss();
    recordTimeAttackAnswer({ elapsedMs, isCorrect: true, question: fakeQuestion(songId) });
    saveOnlineBattleResumeSnapshot(buildOnlineBattleResumeSnapshot({ matchId, nextIndex: index + 1, stats: getCurrentTimeAttackStats() }), storage);
  });
}

export function runOnlineBattleResumeTests() {
  const totalQuestions = 5;

  // ===== 前の作り（再開しない）と、今の作り（続きから）の比較 =====
  {
    const storage = fakeStorage();
    startTimeAttackRun("normal", "5", "all");
    // 3問目まで、1問 8 秒・ミス1回ずつで終えたところでアプリを閉じた
    playQuestions({ storage, matchId: "m1", songIds: ["a", "b", "c"], elapsedMs: 8000, missPerQuestion: 1 });

    // 前の作り：戻ると startTimeAttackRun で全部0に戻り、第1問から計り直していた
    startTimeAttackRun("normal", "5", "all");
    const before = getCurrentTimeAttackStats();
    assertEqual([before.totalElapsedMs, before.missCount, before.perQuestionResults.length], [0, 0, 0], "（前の作り）閉じて戻ると、終えた3問のタイム24秒・ミス3回が消えていた");

    // 今の作り：同じ試合の記録があれば、続き（4問目）から、終えた問題のタイム・ミスを残して再開する
    const decision = decideOnlineBattleResume({ snapshot: loadOnlineBattleResumeSnapshot(storage), matchId: "m1", totalQuestions });
    assertEqual([decision.resume, decision.nextIndex], [true, 3], "同じ試合に戻ったら、4問目（index 3）から再開する");
    restoreTimeAttackRunProgress(decision.stats);
    const after = getCurrentTimeAttackStats();
    assertEqual([after.totalElapsedMs, after.correctCount, after.missCount, after.perQuestionResults.length], [24000, 3, 3, 3], "終えた3問のタイム・正解数・ミス数・問題ごとの記録がそのまま残る");

    // 残り2問を 5 秒・ミスなしで終える → 最終の合計は 34 秒・ミス3
    playQuestions({ storage, matchId: "m1", songIds: ["d", "e"], elapsedMs: 5000 });
    const final = getCurrentTimeAttackStats();
    assertEqual([final.totalElapsedMs, final.missCount, final.perQuestionResults.map((entry) => entry.songId)], [34000, 3, ["a", "b", "c", "d", "e"]], "再開したあとも、5問ぶんの記録が順番どおりにそろう");
  }

  // ===== 使わない記録 =====
  {
    const snapshot = buildOnlineBattleResumeSnapshot({
      matchId: "m1",
      nextIndex: 2,
      stats: { totalElapsedMs: 9000, correctCount: 2, missCount: 0, skippedCount: 0, perQuestionResults: [{}, {}] },
    });
    assertEqual(decideOnlineBattleResume({ snapshot, matchId: "m2", totalQuestions }).resume, false, "別の試合（もう一度遊んだ次の試合など）の記録は使わない");
    assertEqual(decideOnlineBattleResume({ snapshot: { ...snapshot, nextIndex: 0, perQuestionResults: [] }, matchId: "m1", totalQuestions }).resume, false, "まだ1問も終えていなければ、最初から（今までどおり）");
    assertEqual(decideOnlineBattleResume({ snapshot: { ...snapshot, totalElapsedMs: -1 }, matchId: "m1", totalQuestions }).resume, false, "壊れた数値の記録は使わない");
    assertEqual(decideOnlineBattleResume({ snapshot: { ...snapshot, perQuestionResults: [{}] }, matchId: "m1", totalQuestions }).resume, false, "問題ごとの記録の数が合わない記録は使わない");
    assertEqual(decideOnlineBattleResume({ snapshot: { ...snapshot, v: 99 }, matchId: "m1", totalQuestions }).resume, false, "知らない形の記録は使わない");
    assertEqual(decideOnlineBattleResume({ snapshot: null, matchId: "m1", totalQuestions }).resume, false, "記録が無ければ最初から");
    assertEqual(decideOnlineBattleResume({ snapshot, matchId: null, totalQuestions }).resume, false, "試合IDが分からなければ使わない");
  }

  // ===== 保存先 =====
  {
    const storage = fakeStorage();
    storage.setItem(ONLINE_BATTLE_RESUME_STORAGE_KEY, "{壊れた");
    assertEqual(loadOnlineBattleResumeSnapshot(storage), null, "壊れた保存内容は読まない（落ちない）");
    const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    saveOnlineBattleResumeSnapshot({ v: 1 }, throwing);
    assertEqual(loadOnlineBattleResumeSnapshot(throwing), null, "保存できない端末でも落ちない（今までどおり最初から）");
  }

  runInQuestionResumeTests(totalQuestions);
  runResumeClearTests();
}

// ===== レビュー M2：問題の途中で閉じて戻ったとき、その問題で使った時間（上限あり）とミスを足す =====
// main.js の saveOnlineBattleResumeProgress() と同じ形で、問題の途中の記録を作る。
function saveInQuestion({ storage, matchId, startedAtWallMs }) {
  const stats = getCurrentTimeAttackStats();
  saveOnlineBattleResumeSnapshot(
    buildOnlineBattleResumeSnapshot({
      matchId,
      nextIndex: stats.perQuestionResults.length,
      stats,
      inProgress: { startedAtWallMs, ...getCurrentTimeAttackQuestionProgress() },
    }),
    storage
  );
}

function runInQuestionResumeTests(totalQuestions) {
  const T0 = 1_800_000_000_000; // 3問目が始まった時刻（端末の時計）
  const CAP = ONLINE_BATTLE_RESUME_MAX_CARRIED_MS_PER_QUESTION;

  // 3問目の途中（12秒考えて、1回間違えた）で閉じ、すぐ戻って 3 秒で正解した
  {
    const storage = fakeStorage();
    startTimeAttackRun("normal", "5", "all");
    playQuestions({ storage, matchId: "m1", songIds: ["a", "b"], elapsedMs: 8000 });
    saveInQuestion({ storage, matchId: "m1", startedAtWallMs: T0 });
    registerTimeAttackSelection("X");
    registerTimeAttackMiss();
    saveInQuestion({ storage, matchId: "m1", startedAtWallMs: T0 });

    // 戻った（閉じてから戻るまでを含めて、問題が始まってから 12 秒）
    startTimeAttackRun("normal", "5", "all");
    const decision = decideOnlineBattleResume({ snapshot: loadOnlineBattleResumeSnapshot(storage), matchId: "m1", totalQuestions, nowMs: T0 + 12_000 });
    assertEqual([decision.resume, decision.nextIndex], [true, 2], "（M2）途中だった3問目（index 2）から出し直す");
    assertEqual(decision.currentQuestion, { missCount: 1, selectedAnswers: ["X"], carriedElapsedMs: 12_000 }, "（M2）途中の問題のミス1回・押した曲・使った12秒を引き継ぐ");
    restoreTimeAttackRunProgress({ ...decision.stats, currentQuestion: decision.currentQuestion });
    recordTimeAttackAnswer({ elapsedMs: 3000, isCorrect: true, question: fakeQuestion("c") });
    const stats = getCurrentTimeAttackStats();
    const third = stats.perQuestionResults[2];
    assertEqual([third.elapsedMs, third.missCountThisQuestion, third.selectedAnswers], [15_000, 1, ["X"]], "（M2）3問目の記録は 12秒＋3秒＝15秒・ミス1（前の作りでは 3秒・ミス0 になり、閉じると得をしていた）");
    assertEqual([stats.totalElapsedMs, stats.missCount], [31_000, 1], "（M2）合計も 8＋8＋15＝31秒・ミス1");
    recordTimeAttackAnswer({ elapsedMs: 2000, isCorrect: true, question: fakeQuestion("d") });
    assertEqual(getCurrentTimeAttackStats().perQuestionResults[3].elapsedMs, 2000, "（M2）引き継いだ時間は、その問題だけに足す（次の問題には足さない）");
  }

  // 上限：長く閉じていても、1問に足すのは上限まで。何回閉じても合計で上限まで。
  {
    const snapshot = buildOnlineBattleResumeSnapshot({
      matchId: "m1",
      nextIndex: 0,
      stats: { totalElapsedMs: 0, correctCount: 0, missCount: 0, skippedCount: 0, perQuestionResults: [] },
      inProgress: { startedAtWallMs: T0, missCount: 0, selectedAnswers: [], carriedElapsedMs: 0 },
    });
    const long = decideOnlineBattleResume({ snapshot, matchId: "m1", totalQuestions, nowMs: T0 + 10 * 60_000 });
    assertEqual([long.resume, long.nextIndex, long.currentQuestion.carriedElapsedMs], [true, 0, CAP], "（M2）10分閉じていても、足すのは上限の60秒まで（1問目の途中でも戻せる）");
    const again = decideOnlineBattleResume({
      snapshot: { ...snapshot, inProgress: { ...snapshot.inProgress, carriedElapsedMs: 50_000 } },
      matchId: "m1",
      totalQuestions,
      nowMs: T0 + 20_000,
    });
    assertEqual(again.currentQuestion.carriedElapsedMs, CAP, "（M2）2回目に閉じたときは前の分に足し、合計でも上限まで");
    const clockBack = decideOnlineBattleResume({ snapshot, matchId: "m1", totalQuestions, nowMs: T0 - 5000 });
    assertEqual(clockBack.currentQuestion.carriedElapsedMs, 0, "（M2）端末の時計が戻っていても、マイナスの時間は足さない");
    const broken = decideOnlineBattleResume({ snapshot: { ...snapshot, inProgress: { startedAtWallMs: "x" } }, matchId: "m1", totalQuestions, nowMs: T0 });
    assertEqual(broken.resume, false, "（M2）1問も終えておらず、途中の記録も壊れていれば、最初から");
  }

  // 1問を確定した直後（ハードの不正解・LOVE連チャンの脱落）の記録
  {
    const storage = fakeStorage();
    startTimeAttackRun("hard", "5", "all");
    registerTimeAttackMiss();
    recordTimeAttackAnswer({ elapsedMs: 4000, isCorrect: false, question: fakeQuestion("a") });
    const afterHardMiss = getCurrentTimeAttackStats();
    saveOnlineBattleResumeSnapshot(buildOnlineBattleResumeSnapshot({ matchId: "m1", nextIndex: afterHardMiss.perQuestionResults.length, stats: afterHardMiss }), storage);
    const hard = decideOnlineBattleResume({ snapshot: loadOnlineBattleResumeSnapshot(storage), matchId: "m1", totalQuestions, nowMs: T0 });
    assertEqual([hard.resume, hard.nextIndex, hard.stats.missCount, hard.currentQuestion], [true, 1, 1, null], "（M2）ハードで間違えた直後に閉じても、その問題は不正解のまま、次の問題から");

    startTimeAttackRun("loveChain", "5", "all");
    registerTimeAttackMiss();
    recordTimeAttackAnswer({ elapsedMs: 4000, isCorrect: false, question: fakeQuestion("a") });
    markTimeAttackRunFailed();
    const failed = getCurrentTimeAttackStats();
    saveOnlineBattleResumeSnapshot(buildOnlineBattleResumeSnapshot({ matchId: "m1", nextIndex: failed.perQuestionResults.length, stats: failed }), storage);
    const chain = decideOnlineBattleResume({ snapshot: loadOnlineBattleResumeSnapshot(storage), matchId: "m1", totalQuestions, nowMs: T0 });
    assertEqual([chain.resume, chain.runEnded, chain.stats.runFailed], [true, true, true], "（M2）LOVE連チャンで脱落した直後に閉じても、続きは始めず脱落のまま結果を送る");
    startTimeAttackRun("loveChain", "5", "all");
    restoreTimeAttackRunProgress({ ...chain.stats, currentQuestion: chain.currentQuestion });
    assertEqual(getCurrentTimeAttackStats().runFailed, true, "（M2）戻した記録でも脱落のまま");

    const done = decideOnlineBattleResume({
      snapshot: buildOnlineBattleResumeSnapshot({ matchId: "m1", nextIndex: 5, stats: { totalElapsedMs: 9000, correctCount: 5, missCount: 0, skippedCount: 0, perQuestionResults: [{}, {}, {}, {}, {}] } }),
      matchId: "m1",
      totalQuestions,
    });
    assertEqual([done.resume, done.runEnded], [true, true], "（M2）全問終えた記録（結果を送る前に閉じた）なら、続きは始めずその記録で結果を送る");
  }

  // 前の形（v1：途中の問題の記録なし）も読める
  {
    const v1 = { v: 1, matchId: "m1", nextIndex: 2, totalElapsedMs: 9000, correctCount: 2, missCount: 0, skippedCount: 0, perQuestionResults: [{}, {}] };
    const decision = decideOnlineBattleResume({ snapshot: v1, matchId: "m1", totalQuestions, nowMs: T0 });
    assertEqual([decision.resume, decision.runEnded, decision.nextIndex, decision.currentQuestion], [true, false, 2, null], "前の形（v1）の記録も今までどおり読める");
  }
}

// ===== レビュー M3：試合が終わったとき・抜けたときに消す =====
function runResumeClearTests() {
  const storage = fakeStorage();
  saveOnlineBattleResumeSnapshot(
    buildOnlineBattleResumeSnapshot({ matchId: "m1", nextIndex: 1, stats: { totalElapsedMs: 1, correctCount: 1, missCount: 0, skippedCount: 0, perQuestionResults: [{}] } }),
    storage
  );
  clearOnlineBattleResumeSnapshot(storage);
  assertEqual(loadOnlineBattleResumeSnapshot(storage), null, "（M3）消したあとは、記録が残っていない");
  const throwing = { removeItem: () => { throw new Error("blocked"); } };
  clearOnlineBattleResumeSnapshot(throwing);
  assertEqual(true, true, "（M3）消せない端末でも落ちない");
}
