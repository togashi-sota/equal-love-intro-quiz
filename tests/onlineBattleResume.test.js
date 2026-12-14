// js/onlineBattleResume.js（オンライン対戦の途中でアプリを閉じて戻ったとき、続きの問題から再開する記録）のテスト。
// 2026-12-15 v450 games係 新設。偽の保存先（Map）とダミーの問題だけを使う。

import {
  buildOnlineBattleResumeSnapshot,
  decideOnlineBattleResume,
  saveOnlineBattleResumeSnapshot,
  loadOnlineBattleResumeSnapshot,
  ONLINE_BATTLE_RESUME_STORAGE_KEY,
} from "../js/onlineBattleResume.js";
import {
  startTimeAttackRun,
  recordTimeAttackAnswer,
  registerTimeAttackMiss,
  getCurrentTimeAttackStats,
  restoreTimeAttackRunProgress,
} from "../js/timeAttackScreen.js";
import { assertEqual } from "./test-utils.js";

function fakeStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), map };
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
    assertEqual(decideOnlineBattleResume({ snapshot: { ...snapshot, nextIndex: 5, perQuestionResults: [{}, {}, {}, {}, {}] }, matchId: "m1", totalQuestions }).resume, false, "全問終えた記録では再開しない（結果の送信側の仕組みに任せる）");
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
}
