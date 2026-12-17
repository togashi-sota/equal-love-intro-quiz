// js/onlineAudioReportValidity.js（2026-12-17 v457 battle6）のテスト。
// オンライン対戦の「🔇 音が出ない」申告が、申告する理由のある人のときだけ有効になることを確かめる。
// ・イントロ・ランダム再生・アウトロ対戦：全問を答え終えた人・抜けた人・参加者でない人の
//   matchInvalidated は無効（試合は無効にならず、普通に結果へ進む）。
// ・一瞬バトル・一瞬協力：申告した時点で今の問題に答えていた（投票していた）人の申告は無効
//   （もう一度鳴らす・差し替え・ロビーへ、のどれにも数えない）。
// あわせて、ホストの進行（computeAudioTroubleRecoveryAction）・結果の確定の判定
// （isMatchInvalidated）・ロビーの知らせ用（hasMatchInvalidationFlag）への組み込みも確かめる。
import {
  canReportMatchInvalidation,
  isMatchInvalidationValid,
  canReportInstantAudioTrouble,
  isInstantAudioTroubleReportValid,
} from "../js/onlineAudioReportValidity.js";
import { isMatchInvalidated, hasMatchInvalidationFlag, isMatchReadyToFinalize } from "../js/onlineBattleMatchProgress.js";
import { computeAudioTroubleRecoveryAction } from "../js/audioTroubleRecovery.js";
import { assertEqual } from "./test-utils.js";

// 個人進行系の試合（3人。p1 は全問を答え終えた、p2 は途中、left は途中で抜けた）
function personalMatch(extra = {}) {
  return {
    participants: {
      host: { displayName: "ホスト", isHost: true },
      p1: { displayName: "p1", isHost: false },
      p2: { displayName: "p2", isHost: false },
      left: { displayName: "left", isHost: false, leftDuringMatch: true },
    },
    progress: {
      host: { answeredCount: 3, finished: false, updatedAt: 1 },
      p1: { answeredCount: 5, finished: true, updatedAt: 2 },
      p2: { answeredCount: 1, finished: false, updatedAt: 3 },
    },
    ...extra,
  };
}

// 一瞬系の試合（今は2問目＝index 2、答えが出る前）
function instantMatch(extra = {}) {
  return {
    participants: {
      host: { displayName: "ホスト", isHost: true },
      p1: { displayName: "p1", isHost: false },
      p2: { displayName: "p2", isHost: false },
      left: { displayName: "left", isHost: false, leftDuringMatch: true },
    },
    currentQuestionIndex: 2,
    questionStatus: "active",
    ...extra,
  };
}

export function runOnlineAudioReportValidityV457Tests() {
  // ===== 個人進行系：送る側 =====
  {
    const match = personalMatch();
    assertEqual(canReportMatchInvalidation({ match, uid: "p2" }), true, "V457-1 途中の参加者は無効化を申告できる");
    assertEqual(canReportMatchInvalidation({ match, uid: "host" }), true, "V457-2 ホストも途中なら申告できる（ホスト・ゲストで同じ）");
    assertEqual(canReportMatchInvalidation({ match, uid: "p1" }), false, "V457-3 全問を答え終えた人は申告できない");
    assertEqual(canReportMatchInvalidation({ match, uid: "left" }), false, "V457-4 この試合だけ抜けた人は申告できない");
    assertEqual(canReportMatchInvalidation({ match, uid: "stranger" }), false, "V457-5 参加者でない人は申告できない");
    assertEqual(canReportMatchInvalidation({ match, uid: null }), false, "V457-6 未ログイン（uid 無し）は申告できない");
    assertEqual(canReportMatchInvalidation({ match: null, uid: "p2" }), false, "V457-7 試合のデータが無ければ false（異常系）");
    // progress がまだ無い（1問目の途中で、まだ何も書いていない）人も申告できる
    const fresh = personalMatch({ progress: {} });
    assertEqual(canReportMatchInvalidation({ match: fresh, uid: "p2" }), true, "V457-8 progress がまだ無い参加者（1問目）は申告できる");
    // participants が true だけの古い形でも参加者として扱う
    const legacy = { participants: { a: true }, progress: {} };
    assertEqual(canReportMatchInvalidation({ match: legacy, uid: "a" }), true, "V457-9 participants が true の形でも参加者として扱う");
  }

  // ===== 個人進行系：受ける側（有効な無効化か）=====
  {
    const flag = (uid) => ({ reportedByUid: uid, reportedAt: 100 });
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: flag("p2") }) }), true, "V457-10 途中の参加者の申告は有効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: flag("host") }) }), true, "V457-11 途中のホストの申告は有効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: flag("p1") }) }), false, "V457-12 全問を答え終えた人の申告は無効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: flag("left") }) }), false, "V457-13 抜けた人の申告は無効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: flag("stranger") }) }), false, "V457-14 参加者でない人の申告は無効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch({ matchInvalidated: {} }) }), false, "V457-15 申告者の無い申告は無効");
    assertEqual(isMatchInvalidationValid({ match: personalMatch() }), false, "V457-16 申告が無ければ false");

    // 結果の確定・画面の切り替えが使う isMatchInvalidated も同じ答えになる
    assertEqual(isMatchInvalidated({ match: personalMatch({ matchInvalidated: flag("p2") }) }), true, "V457-17 isMatchInvalidated：有効な申告は true");
    assertEqual(isMatchInvalidated({ match: personalMatch({ matchInvalidated: flag("p1") }) }), false, "V457-18 isMatchInvalidated：答え終えた人の申告は false（試合は続く）");
    // ロビーの知らせ用は「フラグがあるか」だけを見る（古い版のホストが無効にして戻した場合のため）
    assertEqual(hasMatchInvalidationFlag({ match: personalMatch({ matchInvalidated: flag("p1") }) }), true, "V457-19 hasMatchInvalidationFlag：有効かどうかに関わらずフラグがあれば true");
    assertEqual(hasMatchInvalidationFlag({ match: personalMatch() }), false, "V457-20 hasMatchInvalidationFlag：フラグが無ければ false");

    // 無効な申告があっても、全員が答え終えれば結果へ進める（揃ったかの判定は今までどおり）
    const allDone = personalMatch({
      matchInvalidated: flag("p1"),
      progress: {
        host: { answeredCount: 5, finished: true, updatedAt: 9 },
        p1: { answeredCount: 5, finished: true, updatedAt: 2 },
        p2: { answeredCount: 5, finished: true, updatedAt: 9 },
      },
    });
    assertEqual(isMatchInvalidated({ match: allDone }), false, "V457-21 答え終えた人の申告が残っていても、試合は無効にならない");
    assertEqual(isMatchReadyToFinalize({ participants: allDone.participants, progress: allDone.progress }), true, "V457-22 その試合は全員が終われば結果へ進める");
  }

  // ===== 一瞬バトル：送る側 =====
  {
    const match = instantMatch({ instantAnswers: { 2: { p1: { selectedSongId: "s1", replayCount: 0, submittedAt: 50 } } } });
    const can = (uid, questionIndex = 2, m = match) => canReportInstantAudioTrouble({ match: m, uid, questionIndex, mode: "instantBattle" });
    assertEqual(can("p2"), true, "V457-23 一瞬バトル：まだ答えていない参加者は申告できる");
    assertEqual(can("host"), true, "V457-24 一瞬バトル：まだ答えていないホストも申告できる");
    assertEqual(can("p1"), false, "V457-25 一瞬バトル：今の問題に答えた人は申告できない");
    assertEqual(can("left"), false, "V457-26 一瞬バトル：抜けた人は申告できない");
    assertEqual(can("stranger"), false, "V457-27 一瞬バトル：参加者でない人は申告できない");
    assertEqual(can("p2", 1), false, "V457-28 一瞬バトル：今ではない問題には申告できない");
    assertEqual(can("p2", 2, instantMatch({ questionStatus: "resolved" })), false, "V457-29 一瞬バトル：答えが出た後は申告できない");
    const skipped = instantMatch({ forcedSkips: { 2: { p2: true } } });
    assertEqual(can("p2", 2, skipped), false, "V457-30 一瞬バトル：3分無操作で「わからない」になった人は申告できない");
    assertEqual(can("p1", 3, instantMatch({ currentQuestionIndex: 3, instantAnswers: { 2: { p1: { submittedAt: 1 } } } })), true, "V457-31 一瞬バトル：前の問題に答えていても、次の問題では申告できる");
  }

  // ===== 一瞬バトル：受ける側（ホストが数える申告か）=====
  {
    const answers = { 2: { p1: { selectedSongId: "s1", replayCount: 0, submittedAt: 50 } } };
    const valid = (report, m = instantMatch({ instantAnswers: answers })) =>
      isInstantAudioTroubleReportValid({ match: m, report, questionIndex: 2, mode: "instantBattle" });
    assertEqual(valid({ uid: "p2", reportedAt: 60 }), true, "V457-32 答えていない人の申告は有効");
    assertEqual(valid({ uid: "p1", reportedAt: 60 }), false, "V457-33 答えた後（submittedAt 50 < reportedAt 60）の申告は無効");
    assertEqual(valid({ uid: "p1", reportedAt: 40 }), true, "V457-34 申告した後に答えた（reportedAt 40 < submittedAt 50）なら有効（申告の時点では答えていない）");
    assertEqual(valid({ uid: "p1", reportedAt: 50 }), false, "V457-35 同じ時刻は「答えた後」とみなす（安全側）");
    assertEqual(valid({ uid: "left", reportedAt: 60 }), false, "V457-36 抜けた人の申告は無効");
    assertEqual(valid({ uid: "stranger", reportedAt: 60 }), false, "V457-37 参加者でない人の申告は無効");
    assertEqual(valid(null), false, "V457-38 申告が無ければ false");
    assertEqual(valid({ uid: "p1" }), false, "V457-39 時刻の無い申告で、答えがある人なら無効（安全側）");
    assertEqual(valid({ uid: "p2", reportedAt: 60 }, instantMatch({ questionStatus: "resolved" })), false, "V457-40 答えが出た後は数えない");
  }

  // ===== 一瞬協力：送る側・受ける側（回 coopRoundNumber ごと）=====
  {
    const votes = { 2: { 0: { p1: { selectedSongId: "s1", submittedAt: 50 } } } };
    const match0 = instantMatch({ coopVotes: votes });
    assertEqual(canReportInstantAudioTrouble({ match: match0, uid: "p1", questionIndex: 2, mode: "instantCoop" }), false, "V457-41 一瞬協力：今の回に投票した人は申告できない");
    assertEqual(canReportInstantAudioTrouble({ match: match0, uid: "p2", questionIndex: 2, mode: "instantCoop" }), true, "V457-42 一瞬協力：まだ投票していない人は申告できる");
    const match1 = instantMatch({ coopVotes: votes, coopRoundNumber: 1 });
    assertEqual(canReportInstantAudioTrouble({ match: match1, uid: "p1", questionIndex: 2, mode: "instantCoop" }), true, "V457-43 一瞬協力：同数で次の回になれば、前の回に投票した人も申告できる");
    assertEqual(isInstantAudioTroubleReportValid({ match: match0, report: { uid: "p1", reportedAt: 60 }, questionIndex: 2, mode: "instantCoop" }), false, "V457-44 一瞬協力：投票の後の申告は無効");
    assertEqual(isInstantAudioTroubleReportValid({ match: match0, report: { uid: "p1", reportedAt: 40 }, questionIndex: 2, mode: "instantCoop" }), true, "V457-45 一瞬協力：申告の後に投票したなら有効");
    // 一瞬協力は instantAnswers を見ない（モードごとに見る場所が違う）
    const crossed = instantMatch({ instantAnswers: { 2: { p2: { submittedAt: 1 } } } });
    assertEqual(canReportInstantAudioTrouble({ match: crossed, uid: "p2", questionIndex: 2, mode: "instantCoop" }), true, "V457-46 一瞬協力は一瞬バトルの答えの場所を見ない");
  }

  // ===== ホストの進行（computeAudioTroubleRecoveryAction）への組み込み =====
  {
    const answers = { 2: { p1: { selectedSongId: "s1", replayCount: 0, submittedAt: 50 } } };
    const base = { questionIndex: 2, nowMs: 1000, replayWindowMs: 5000 };
    const run = (reports, recovery, extraMatch = {}) => {
      const match = instantMatch({ instantAnswers: answers, ...extraMatch });
      return computeAudioTroubleRecoveryAction({
        ...base,
        recovery,
        reports,
        isReportValid: (report) => isInstantAudioTroubleReportValid({ match, report, questionIndex: 2, mode: "instantBattle" }),
      });
    };
    assertEqual(run({ 2: { 0: { uid: "p2", reportedAt: 60 } } }, undefined).type, "start-replay", "V457-47 有効な申告ならもう一度鳴らす");
    const ignored = run({ 2: { 0: { uid: "p1", reportedAt: 60 } } }, undefined);
    assertEqual(ignored.type, "none", "V457-48 答えた後の申告は数えない（鳴らし直さない）");
    assertEqual(ignored.ignoredInvalidReport, true, "V457-49 数えなかったことが分かる印が付く");
    // 安全な回数を使い切った後の申告でも、無効なら差し替え・ロビーへに進まない
    const exhausted = { questionIndex: 2, attemptCount: 2, swapCount: 1, status: "resolved" };
    assertEqual(run({ 2: { 2: { uid: "p1", reportedAt: 60 } } }, exhausted).type, "none", "V457-50 回数を使い切った後でも、無効な申告ではロビーへ戻らない");
    assertEqual(run({ 2: { 2: { uid: "p2", reportedAt: 60 } } }, exhausted).type, "return-to-lobby", "V457-51 有効な申告なら今までどおりロビーへ戻る");
    // isReportValid を渡さない（今までの呼び出し）は今までどおり
    assertEqual(
      computeAudioTroubleRecoveryAction({ ...base, recovery: undefined, reports: { 2: { 0: { uid: "p1", reportedAt: 60 } } } }).type,
      "start-replay",
      "V457-52 isReportValid を渡さなければ今までどおりすべて数える"
    );
  }
}
