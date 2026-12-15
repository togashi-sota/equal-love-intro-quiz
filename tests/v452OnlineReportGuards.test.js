// v452 online係（2026-12-15）の直しのテスト：ホストが、ほかの端末から届いた値を使う前に確かめる（js/onlineBattleReportGuards.js）。
// - 一瞬バトル・一瞬協力：音の失敗の報告は、その試合の参加者の分だけを数える（観戦者・部外者の報告で問題を無効にさせない）。
// - 歌詞クイズ対戦：回答の送信時刻を「問題の開始〜ホストの今＋余裕」にそろえる（未来の時刻で早押しの判定を止めさせない）。
// どちらも、エミュレーター（tests/emulator/online-v452/rules-matrix.mjs）で、今の Rules では書けてしまうことを確かめた値。
import { assertEqual } from "./test-utils.js";
import {
  filterParticipantReportUids,
  clampReportedSubmittedAt,
  SUBMITTED_AT_FUTURE_TOLERANCE_MS,
} from "../js/onlineBattleReportGuards.js";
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
  assertEqual(/clampReportedSubmittedAt\(answer, \{ questionStartedAt: hostState\.currentQuestion\.startedAt, hostNowMs: hostServerNowMs\(\) \}\)/.test(lyrics), true, "歌詞クイズ対戦のホスト：回答を記録する前に送信時刻をそろえる");
}
