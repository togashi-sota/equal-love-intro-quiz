// v452 online係（2026-12-15）の直しのテスト：ホストが、ほかの端末から届いた値を使う前に確かめる（js/onlineBattleReportGuards.js）。
// - 一瞬バトル・一瞬協力：音の失敗の報告は、その試合の参加者の分だけを数える（観戦者・部外者の報告で問題を無効にさせない）。
// - 歌詞クイズ対戦：回答の送信時刻を「問題の開始〜ホストの今＋余裕」にそろえる（未来の時刻で早押しの判定を止めさせない）。
// どちらも、エミュレーター（tests/emulator/online-v452/rules-matrix.mjs）で、今の Rules では書けてしまうことを確かめた値。
import { assertEqual } from "./test-utils.js";
import {
  filterParticipantReportUids,
  clampReportedSubmittedAt,
  clampAnswersByUid,
  clampMatchAnswersForRestore,
  SUBMITTED_AT_FUTURE_TOLERANCE_MS,
} from "../js/onlineBattleReportGuards.js";
import { restoreMatchProgressFromFirebase } from "../js/lyricsQuizMatchProgress.js";
import { shouldEndQuestion, STEAL_CLAIM_GRACE_MS } from "../js/battleRules/stealRule.js";

export function runV452OnlineReportGuardsTests() {
  const participants = { H: { displayName: "H", isHost: true }, G: { displayName: "G", isHost: false } };
  assertEqual(filterParticipantReportUids({ G: true }, participants), ["G"], "音の失敗：参加者の報告は数える");
  assertEqual(filterParticipantReportUids({ S: true, X: true }, participants), [], "音の失敗：観戦者・部外者だけの報告は数えない（問題は無効にならない）");
  assertEqual(filterParticipantReportUids({ X: true, H: true }, participants), ["H"], "音の失敗：部外者と参加者が混ざっても、参加者の分だけ");
  assertEqual([filterParticipantReportUids(undefined, participants), filterParticipantReportUids({ G: true }, undefined), filterParticipantReportUids(null, null)], [[], [], []], "音の失敗：報告や参加者が無い・壊れた形でも例外にならない");
  assertEqual(filterParticipantReportUids({ constructor: true, __proto__: true }, participants), [], "音の失敗：Object の組み込みの名前（constructor など）は参加者とみなさない");

  const start = 1_000_000;
  const now = start + 30_000;
  const normal = { selectedSongId: "song-001", hintLevel: 1, submittedAt: start + 12_000 };
  assertEqual(clampReportedSubmittedAt(normal, { questionStartedAt: start, hostNowMs: now }), normal, "送信時刻：ふつうの回答（問題の開始〜今）はそのまま（同じオブジェクト）");
  const slightlyAhead = { ...normal, submittedAt: now + 500 };
  assertEqual(clampReportedSubmittedAt(slightlyAhead, { questionStartedAt: start, hostNowMs: now }).submittedAt, now + 500, "送信時刻：ホストの時刻の推定のずれ（余裕の範囲）はそのまま");
  const future = { ...normal, submittedAt: now + 3_600_000 };
  const clampedFuture = clampReportedSubmittedAt(future, { questionStartedAt: start, hostNowMs: now });
  assertEqual([clampedFuture.submittedAt, future.submittedAt], [now + SUBMITTED_AT_FUTURE_TOLERANCE_MS, now + 3_600_000], "送信時刻：1時間後は「今＋余裕」にそろえる（元の値は変えない）");
  assertEqual(clampReportedSubmittedAt({ ...normal, submittedAt: 1 }, { questionStartedAt: start, hostNowMs: now }).submittedAt, start, "送信時刻：問題の開始より前は「開始」にそろえる");
  const pending = { ...normal, submittedAt: { ".sv": "timestamp" } };
  assertEqual(clampReportedSubmittedAt(pending, { questionStartedAt: start, hostNowMs: now }), pending, "送信時刻：まだ数値でない（確定前）ときは今までどおり触らない");

  // 早押し：全員が答えたあと、未来の時刻を書いた人がいても問題が終わる（直す前は終わらなかった）
  const allPlayerUids = ["H", "G"];
  const raw = { H: { selectedSongId: "x", hintLevel: 1, submittedAt: start + 1000 }, G: { selectedSongId: "y", hintLevel: 1, submittedAt: now + 3_600_000 } };
  const later = now + SUBMITTED_AT_FUTURE_TOLERANCE_MS + STEAL_CLAIM_GRACE_MS;
  const before = shouldEndQuestion({ answersByUid: raw, winner: null, allPlayerUids, nowMs: later });
  const fixed = Object.fromEntries(Object.entries(raw).map(([uid, a]) => [uid, clampReportedSubmittedAt(a, { questionStartedAt: start, hostNowMs: now })]));
  const after = shouldEndQuestion({ answersByUid: fixed, winner: null, allPlayerUids, nowMs: later });
  assertEqual([before, after], [false, true], "早押し：未来の送信時刻で問題が止まっていた → そろえると、余裕と猶予のあとで終わる");
  runRestoreClampTests();
}

// レビュー R3［中1］：ホストの交代・再読み込みで復元した回答も、同じ関数でそろえる
function runRestoreClampTests() {
  const start = 2_000_000;
  const hostNow = start + 40_000;
  const settings = { battleRuleId: "steal", battleRuleVersion: 2, answerPoolSizeValue: 4, questionCountValue: "5" };
  const questions = [0, 1, 2].map((i) => ({ song: { id: `song-${i}` } }));
  const allPlayerUids = ["H", "G"];
  const match = {
    currentQuestionIndex: 1,
    questionStatus: "active",
    currentQuestionStartedAt: start,
    answers: {
      0: { H: { selectedSongId: "song-0", hintLevel: 1, answeredAt: 1, submittedAt: start - 5_000 }, G: { selectedSongId: "x", hintLevel: 1, answeredAt: 1, submittedAt: hostNow + 9_999_999 } },
      1: { H: { selectedSongId: "x", hintLevel: 1, answeredAt: 1, submittedAt: start + 1_000 }, G: { selectedSongId: "y", hintLevel: 1, answeredAt: 1, submittedAt: hostNow + 3_600_000 } },
    },
    questionClaims: { 0: { winner: { uid: "H", submittedAt: start - 5_000 } } },
  };
  const original = JSON.stringify(match);
  const restore = (m) => restoreMatchProgressFromFirebase({ questions, allPlayerUids, hostUid: "H", match: m, settings, nowMs: hostNow });
  const later = hostNow + SUBMITTED_AT_FUTURE_TOLERANCE_MS + STEAL_CLAIM_GRACE_MS;
  const ends = (state) => shouldEndQuestion({ answersByUid: state.currentQuestion.answersByUid, winner: null, allPlayerUids, nowMs: later });

  const rawState = restore(match);
  const safeState = restore(clampMatchAnswersForRestore(match, { hostNowMs: hostNow }));
  assertEqual([ends(rawState), ends(safeState)], [false, true], "復元：未来の送信時刻があっても、そろえて復元すると余裕＋1.5秒で終わる（そろえないと終わらない）");
  assertEqual(JSON.stringify(match), original, "復元：Firebase から読んだ元のデータは変えない");
  assertEqual(safeState.currentQuestion.answersByUid.H.submittedAt, start + 1_000, "復元：ふつうの回答の送信時刻はそのまま");
  const pastMs = safeState.historyByUid.G[0].responseMs;
  assertEqual(pastMs <= hostNow + SUBMITTED_AT_FUTURE_TOLERANCE_MS, true, "終わった問題の再計算：未来の送信時刻は「今＋余裕」まで（参考の時間が極端にならない）");
  assertEqual(clampMatchAnswersForRestore({ currentQuestionIndex: 0 }, { hostNowMs: hostNow }).answers, undefined, "復元：回答が無い試合でも例外にならない");

  // サーバーとの時刻のずれが届く前（hostNowMs=null）は上の側をそろえない → 届いたあと、毎回の確認で同じ関数がそろえる
  const beforeOffset = restore(clampMatchAnswersForRestore(match, { hostNowMs: null }));
  assertEqual(beforeOffset.currentQuestion.answersByUid.G.submittedAt, hostNow + 3_600_000, "ずれが届く前：上の側はそろえない（推定のずれた今で本物の回答を削らない）");
  const afterOffset = clampAnswersByUid(beforeOffset.currentQuestion.answersByUid, { questionStartedAt: beforeOffset.currentQuestion.startedAt, hostNowMs: hostNow });
  assertEqual(shouldEndQuestion({ answersByUid: afterOffset, winner: null, allPlayerUids, nowMs: later }), true, "ずれが届いたあと：毎回の確認でそろえて、余裕＋1.5秒で終わる");
  const unchanged = { H: { submittedAt: start + 10 } };
  assertEqual(clampAnswersByUid(unchanged, { questionStartedAt: start, hostNowMs: hostNow }) === unchanged, true, "何も変わらないときは同じオブジェクト（毎回の確認で状態を作り直さない）");
}

// 画面のファイルで、上の関数が正しい場所で使われているか（ソースの文字で確かめる）
async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}
export async function runV452OnlineReportGuardsWiringTests(readSource = fetchSource) {
  const instant = await readSource("js/onlineInstantBattleScreen.js");
  const coop = await readSource("js/onlineInstantCoopBattleScreen.js");
  const lyrics = await readSource("js/onlineLyricsQuizBattleScreen.js");
  const raw = "Object.keys(match.audioFailures?.[qIndex] ?? {})";
  assertEqual([instant.includes(raw), instant.includes("filterParticipantReportUids(match.audioFailures?.[qIndex], match.participants)")], [false, true], "一瞬バトルのホスト：音の失敗は参加者の報告だけを数える");
  assertEqual([coop.includes(raw), coop.includes("filterParticipantReportUids(match.audioFailures?.[qIndex], match.participants)")], [false, true], "一瞬協力のホスト：音の失敗は参加者の報告だけを数える");
  assertEqual(/clampAnswersByUid\(hostState\.currentQuestion\.answersByUid, \{ questionStartedAt: hostState\.currentQuestion\.startedAt, hostNowMs: hostNowForReportedTimesMs\(\) \}\)/.test(lyrics), true, "歌詞クイズ対戦のホスト：毎回の確認で、今の問題の回答（取り込んだもの・復元したもの）の送信時刻をそろえる");
  const restoreCalls = lyrics.match(/restoreMatchProgressFromFirebase\(\{[\s\S]*?\}\)/g) ?? [];
  assertEqual([restoreCalls.length, restoreCalls.every((c) => c.includes("match: clampMatchAnswersForRestore(match, { hostNowMs: hostNowForReportedTimesMs() })"))], [2, true], "歌詞クイズ対戦のホスト：復元（ホストの交代・再読み込みの2か所）の前に、全問題の回答の送信時刻をそろえる");
  assertEqual([/serverTimeOffsetKnown = true;/.test(lyrics), /return serverTimeOffsetKnown \? hostServerNowMs\(\) : null;/.test(lyrics)], [true, true], "歌詞クイズ対戦のホスト：サーバーとの時刻のずれが届く前は、上の側をそろえない");
}
