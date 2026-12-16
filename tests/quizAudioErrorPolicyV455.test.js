// 【v455 audio4・依頼 A§2】音源エラーの新しい扱いのテスト。
// ・js/quizAudioErrorPolicy.js（モードごとの扱い・回数・記録に入るか・案内の文）を直接確かめる。
// ・js/state.js：新しい回を始めると「とばした問題の数」「止めていた時間」が0に戻る。
// ・つなぎ込み（js/main.js ほか）は、ソースの文で確かめる（main.js は DOM を多く使い、テストから読み込めないため）。
//   v454 games3 で見つけた次の3つが戻らないことを守る：
//   ①鳴らないまま失敗しても時間が進み、答えると記録に入った ②1台で対戦の差し替えに上限が無かった
//   ③手動の「🔇」と自動の失敗で扱いがずれていた（自動の失敗は文を出すだけ）

import {
  QUIZ_AUDIO_ERROR_MAX_RETRIES_PER_QUESTION,
  PARTY_AUDIO_MAX_CONSECUTIVE_REPLACEMENTS,
  classifyQuestionPlaybackFailure,
  resolveQuizAudioErrorPolicy,
  canRetryQuestionPlayback,
  describeQuizAudioErrorAdvice,
  describeQuizAudioErrorPanel,
  describeQuizAudioStoppedNotice,
  resolveRunRecordEligibilityAfterAudioErrors,
  decidePartyAudioFailureAction,
  describePartyAudioAbortNotice,
} from "../js/quizAudioErrorPolicy.js";
import {
  gameState,
  startQuiz,
  startReviewQuiz,
  startSpecialQuiz,
  startTimeAttackQuiz,
  startRandomPlaybackQuiz,
  startLocalBattleQuiz,
  resetGameState,
} from "../js/state.js";
import { assertEqual } from "./test-utils.js";

async function readSource(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// 関数の本体（次の行頭の "function " か、ファイルの終わりまで）を取り出す
function extractFunctionBody(source, name) {
  const start = source.indexOf(`function ${name}(`);
  if (start === -1) return "";
  const next = source.indexOf("\nfunction ", start + 10);
  return source.slice(start, next === -1 ? undefined : next);
}

function runPolicyTests() {
  // 失敗の種類
  assertEqual(classifyQuestionPlaybackFailure({ hasBeenAudible: false }), "beforeAudible", "[audio4] 一度も鳴っていない失敗");
  assertEqual(classifyQuestionPlaybackFailure({ hasBeenAudible: true }), "afterAudible", "[audio4] 鳴った後の失敗（一部だけ再生）");

  // モード別の扱い
  const recordModes = [
    { playMode: "normal" },
    { playMode: "timeAttack" },
    { playMode: "randomPlayback" },
    { playMode: "special", specialModeId: "outroQuiz" },
  ];
  recordModes.forEach((mode) => {
    assertEqual(
      resolveQuizAudioErrorPolicy(mode),
      { handled: true, allowSkip: true, skipBlocksRecords: true },
      `[audio4] 記録のあるモード ${mode.playMode}/${mode.specialModeId ?? "-"}：とばせるが、とばした回は記録に入らない`
    );
  });
  ["weakSongs", "weakSongsOutro", "weakSongsShuffle", "customQuiz", "customQuizOutro", "customQuizRandomPlayback"].forEach((id) => {
    assertEqual(
      resolveQuizAudioErrorPolicy({ playMode: "special", specialModeId: id }),
      { handled: true, allowSkip: true, skipBlocksRecords: false },
      `[audio4] 記録の無い特別モード ${id}：とばせる（記録はもともと無い）`
    );
  });
  assertEqual(
    resolveQuizAudioErrorPolicy({ playMode: "review" }),
    { handled: true, allowSkip: true, skipBlocksRecords: false },
    "[audio4] 復習：とばせる"
  );
  assertEqual(
    resolveQuizAudioErrorPolicy({ playMode: "localBattle" }),
    { handled: true, allowSkip: false, skipBlocksRecords: false },
    "[audio4] 旧ローカル対戦：別の端末と結果を比べるので、とばさない（もう一度再生か中止）"
  );
  assertEqual(
    resolveQuizAudioErrorPolicy({ playMode: "onlineBattle" }).handled,
    false,
    "[audio4] オンライン対戦は今ある仕組み（予備曲・3回で全員中断）のまま。この扱いを使わない"
  );

  // 再生し直しの回数（最初の再生＋2回＝合わせて3回）
  assertEqual(QUIZ_AUDIO_ERROR_MAX_RETRIES_PER_QUESTION, 2, "[audio4] 再生し直しは2回まで（合わせて3回鳴らしてみる）");
  assertEqual([0, 1, 2, 3].map(canRetryQuestionPlayback), [true, true, false, false], "[audio4] 2回し直したら［もう一度再生］を出さない");

  // パネルの文
  const recordPolicy = resolveQuizAudioErrorPolicy({ playMode: "timeAttack" });
  const first = describeQuizAudioErrorPanel({ policy: recordPolicy, retryCount: 0, sourceMessage: "音源を再生できませんでした", failedTimes: 1 });
  assertEqual([first.showRetry, first.showSkip], [true, true], "[audio4] 1回目：もう一度再生・とばすの両方を出す");
  assertEqual(first.status.includes("時間は止めています"), true, "[audio4] 時間を止めていることを伝える");
  assertEqual(first.skipNote.includes("自己ベスト・ランキング・称号に入りません"), true, "[audio4] 記録のあるモード：とばすと記録に入らないと先に伝える");
  assertEqual(first.skipNote.includes("不正解にはなりません"), true, "[audio4] とばしても不正解にしない");
  assertEqual(first.tips.length, 0, "[audio4] 1回目の失敗では長い案内を出さない（テンポを悪くしない）");
  const later = describeQuizAudioErrorPanel({ policy: recordPolicy, retryCount: 2, sourceMessage: "音源を再生できませんでした", failedTimes: 3 });
  assertEqual(later.showRetry, false, "[audio4] 回数を使い切ったら［もう一度再生］を出さない");
  assertEqual(later.tips.length >= 2, true, "[audio4] 失敗が続いたら直し方を案内する");
  assertEqual(later.tips.some((tip) => tip.includes("マナーモード")), true, "[audio4] 案内：マナーモード・音量");
  assertEqual(later.tips.some((tip) => tip.includes("データを追加・更新")), true, "[audio4] 案内：音源の入れ直し");
  assertEqual(later.tips.some((tip) => tip.includes("別のブラウザ")), true, "[audio4] 案内：別のブラウザ");
  const missing = describeQuizAudioErrorAdvice({ sourceMessage: "この曲の音源が読み込まれていません。ホームの「データを追加・更新」から追加してください", failedTimes: 1 });
  assertEqual(missing.length === 1 && missing[0].includes("入っていない"), true, "[audio4] 音源が入っていないときは、その直し方だけを出す");
  const practice = describeQuizAudioErrorPanel({ policy: resolveQuizAudioErrorPolicy({ playMode: "review" }), retryCount: 0 });
  assertEqual(practice.skipNote.includes("苦手曲にも数えません"), true, "[audio4] 練習系：とばした問題は不正解・苦手曲に数えない");
  const local = describeQuizAudioErrorPanel({ policy: resolveQuizAudioErrorPolicy({ playMode: "localBattle" }), retryCount: 2 });
  assertEqual([local.showRetry, local.showSkip], [false, false], "[audio4] 旧ローカル対戦で回数を使い切ったら、ボタンは出さず中止の方法を書く");
  assertEqual(local.skipNote.includes("中止"), true, "[audio4] 旧ローカル対戦：中止の方法");

  // 検出できないことを「分かった」と書かない（画面の文）
  const allTexts = [
    first.title, first.status, first.skipNote, ...later.tips, ...missing,
    describeQuizAudioStoppedNotice({ wasHidden: false }), describeQuizAudioStoppedNotice({ wasHidden: true }),
    describePartyAudioAbortNotice(),
  ].join("\n");
  ["スピーカーから音が出ていません", "音が出ていないことを検出", "無音を検出", "イヤホンを外しました"].forEach((phrase) => {
    assertEqual(allTexts.includes(phrase), false, `[audio4] 画面の文に「${phrase}」と書かない（検出できない）`);
  });
  assertEqual(describeQuizAudioStoppedNotice({ wasHidden: true }).includes("画面を離れている間"), true, "[audio4] 画面ロック・別のアプリ中に止まった");
  assertEqual(describeQuizAudioStoppedNotice({ wasHidden: false }).includes("時間はそのまま"), true, "[audio4] 鳴った後に止まっても時間は止めない（と伝える）");

  // 記録に入るか（悪用の防止）
  assertEqual(resolveRunRecordEligibilityAfterAudioErrors({ audioErrorSkippedCount: 0 }), { eligible: true, reason: "" }, "[audio4] とばしていない回は記録に入る");
  const blocked = resolveRunRecordEligibilityAfterAudioErrors({ audioErrorSkippedCount: 2 });
  assertEqual(blocked.eligible, false, "[audio4] 音源エラーでとばした問題がある回は記録に入らない");
  assertEqual(blocked.reason, "今回は記録に入りません（音が出なかった問題を2問とばしたため）", "[audio4] 記録に入らない理由の文");
  assertEqual(resolveRunRecordEligibilityAfterAudioErrors({}).eligible, true, "[audio4] 値が無い（古い呼び方）ときは今まで通り");

  // 1台で対戦の差し替えの上限
  assertEqual(PARTY_AUDIO_MAX_CONSECUTIVE_REPLACEMENTS, 3, "[audio4] 1台で対戦：続けての差し替えは3回まで");
  assertEqual(
    [1, 2, 3, 4].map((n) => decidePartyAudioFailureAction({ consecutiveFailures: n })),
    ["replace", "replace", "abort", "abort"],
    "[audio4] 1台で対戦：3回続けて鳴らなければ対戦を終える"
  );
  const partyNotice = describePartyAudioAbortNotice();
  assertEqual(
    ["マナーモード", "音量", "データを追加・更新", "別のブラウザ", "記録には残していません"].every((word) => partyNotice.includes(word)),
    true,
    "[audio4] 1台で対戦を終えたときの案内：理由と直し方"
  );
}

function runStateResetTests() {
  const sample = [{ song: { id: "s1", title: "曲" }, choices: [] }];
  const starters = [
    ["startQuiz", () => startQuiz(sample, "5", "all")],
    ["startReviewQuiz", () => startReviewQuiz(sample)],
    ["startSpecialQuiz", () => startSpecialQuiz(sample, "5", "weakSongs")],
    ["startTimeAttackQuiz", () => startTimeAttackQuiz(sample, "5", "all")],
    ["startRandomPlaybackQuiz", () => startRandomPlaybackQuiz(sample, "5", "all")],
    ["startLocalBattleQuiz", () => startLocalBattleQuiz(sample, "5", "all")],
    ["resetGameState", () => resetGameState()],
  ];
  starters.forEach(([name, start]) => {
    gameState.audioErrorSkippedCount = 3;
    gameState.audioErrorWaitMs = 1234;
    start();
    assertEqual(
      [gameState.audioErrorSkippedCount, gameState.audioErrorWaitMs],
      [0, 0],
      `[audio4] ${name}：新しい回では、とばした問題の数・止めていた時間を0に戻す`
    );
  });
  resetGameState();
}

async function runWiringTests() {
  const main = await readSource("./js/main.js");
  const render = extractFunctionBody(main, "renderQuestion");
  const startAudio = extractFunctionBody(main, "startCurrentQuestionAudio");
  assertEqual(render.includes("resetQuizAudioStateForRender()"), true, "[audio4] renderQuestion：問題ごとに音源エラーの状態を作り直す");
  assertEqual(render.includes("startCurrentQuestionAudio(buildQuizAudioFailureCallback())"), true, "[audio4] renderQuestion：失敗の知らせ先は buildQuizAudioFailureCallback");
  assertEqual(/\n\s+showAudioError,\n/.test(startAudio), false, "[audio4] 再生の分岐に showAudioError（文を出すだけ）を直接渡さない（①の再発防止）");
  assertEqual((startAudio.match(/audioFailureCallback,\n/g) ?? []).length >= 6, true, "[audio4] どの再生の分岐も同じ知らせ先を使う");

  const failure = extractFunctionBody(main, "handleQuizPlaybackFailure");
  ["stopTimer()", "pauseAnswerTimer()", "stopAudio()", "showQuizAudioErrorPanel(policy)"].forEach((call) => {
    assertEqual(failure.includes(call), true, `[audio4] 鳴らないまま失敗したら ${call}`);
  });
  assertEqual(failure.includes('quizAudioState.status === "audible"'), true, "[audio4] 鳴った後の失敗は別の扱い（時間を止めない）");
  assertEqual(failure.includes("renderGeneration !== quizAudioState.renderGeneration"), true, "[audio4] 古い再生の失敗は無視する");

  assertEqual(
    main.includes('if (quizAudioState.status === "failed" && document.body.dataset.screen === "quiz") return;\n      resumeAnswerTimer();'),
    true,
    "[audio4] 効果音設定を閉じても、音源エラーの案内中は時間を動かさない"
  );
  const panel = extractFunctionBody(main, "showQuizAudioErrorPanel");
  assertEqual(panel.includes("button.disabled = true"), true, "[audio4] 案内中は選択肢を押せない");
  assertEqual(panel.includes('button.textContent = "？"'), true, "[audio4] 案内中は曲名を隠す（止めている間に考えられないように）");
  assertEqual(panel.includes("hideSkipAndRevealButtons()"), true, "[audio4] 案内中はスキップ・答えを見るを隠す");

  const skip = extractFunctionBody(main, "skipQuizQuestionAfterAudioError");
  assertEqual(skip.includes("gameState.audioErrorSkippedCount += 1"), true, "[audio4] とばした問題を数える（記録に入れないため）");
  assertEqual(skip.includes("recordAnswer("), false, "[audio4] とばした問題を不正解として記録しない");
  assertEqual(skip.includes("discardTimeAttackQuestionProgress()"), true, "[audio4] タイムアタック：とばした問題のミスを次へ持ち越さない");

  const replay = extractFunctionBody(main, "replayQuizQuestionAudioKeepingTime");
  assertEqual(replay.includes("renderQuestion()") || replay.includes("markPlaybackStarted"), false, "[audio4] 鳴った後の再生し直しで、時間の起点を作り直さない（抜け道を作らない）");
  assertEqual(replay.includes("resumeAfterUnexpectedPause()") && !replay.includes("startCurrentQuestionAudio("), true, "[R-2] 鳴った後の［もう一度再生］は続きから（頭から鳴らし直して何度も聴けないように）");

  const removeAndContinue = extractFunctionBody(main, "removeCurrentQuestionAndContinue");
  assertEqual(removeAndContinue.includes("showResultForCurrentPlayMode()"), true, "[audio4] 最後の問題をとばしたら、モードに合った結果画面へ");

  const result = extractFunctionBody(main, "renderResult");
  assertEqual(result.includes("resolveRunRecordEligibilityAfterAudioErrors"), true, "[audio4] 結果画面：記録に入るかを確かめる");
  assertEqual(result.includes("!recordsBlockedByAudioError && saveHighScoreIfBetter"), true, "[audio4] 通常イントロ：とばした回は得点の自己ベストに入れない");
  assertEqual((result.match(/recordsBlockedByAudioError \? \{ newlyUnlockedIds: \[\] \}/g) ?? []).length, 2, "[audio4] 通常イントロ・アウトロ：とばした回は称号を判定しない");
  assertEqual((result.match(/if \(recordsBlockedByAudioError\) \{\n\s+resultLeaderboardStatusElement\.hidden = false;/g) ?? []).length, 2, "[audio4] 通常イントロ・アウトロ：ランキングに送らず、理由を出す");
  assertEqual((result.match(/- gameState\.audioErrorWaitMs\)/g) ?? []).length, 2, "[audio4] 案内で止めていた時間は通しタイムから引く");

  const timeAttack = await readSource("./js/timeAttackScreen.js");
  const taResult = extractFunctionBody(timeAttack, "renderTimeAttackResult");
  assertEqual(taResult.includes("audioRecordEligibility.eligible &&\n    isTimeAttackRunEligibleForTimeBest"), true, "[audio4] タイムアタック：とばした回は自己ベストに入れない");
  assertEqual(taResult.includes("LOVE_CHAIN && audioRecordEligibility.eligible"), true, "[audio4] タイムアタック：最高到達記録にも入れない");
  assertEqual(taResult.includes("missCount === 0 && audioRecordEligibility.eligible"), true, "[audio4] タイムアタック：ランキング候補にしない");

  const random = await readSource("./js/randomPlaybackScreen.js");
  const rpResult = extractFunctionBody(random, "renderRandomPlaybackResult");
  assertEqual(rpResult.includes("audioRecordEligibility.eligible &&\n    !stats.runFailed &&\n    !usedSkipOrReveal &&\n    saveRandomPlaybackBestIfBetter"), true, "[audio4] ランダム再生：とばした回は自己ベストに入れない");
  assertEqual(rpResult.includes("=== 0) {\n    // 【v455 audio4】音源エラーでとばした問題がある回は、ランキング候補にしない\n    if (audioRecordEligibility.eligible) {"), true, "[audio4] ランダム再生：ランキング候補にしない");

  const party = await readSource("./js/partyBattleEngine.js");
  const partyFailure = extractFunctionBody(party, "handleAudioFailure");
  assertEqual(partyFailure.includes("decidePartyAudioFailureAction"), true, "[audio4] 1台で対戦：差し替えの前に上限を確かめる（②の再発防止）");
  assertEqual(partyFailure.includes("abortMatch()"), true, "[audio4] 1台で対戦：上限で対戦を終える");
  assertEqual(party.includes("consecutiveAudioReplacements = 0; // 鳴ったので"), true, "[audio4] 1台で対戦：鳴ったら数え直す");
  const partyScreen = await readSource("./js/partyBattleScreen.js");
  assertEqual(partyScreen.includes("showPartySetupAudioNotice(snapshot.ui.abortNotice ?? null)"), true, "[audio4] 1台で対戦：設定画面に理由を出す");

  const audio = await readSource("./js/audio.js");
  assertEqual(audio.includes("export function setUnexpectedPauseListener"), true, "[audio4] 鳴った後の思いがけない止まり（画面ロック・イヤホン）を知らせる");
  assertEqual(audio.includes("expectedPausePlaybackToken = myToken"), true, "[audio4] 決めた秒数での自動停止は「思いがけない止まり」にしない");

  const html = await readSource("./index.html");
  ["quiz-audio-error-panel", "quiz-audio-error-retry-button", "quiz-audio-error-skip-button", "quiz-audio-stopped-notice", "party-battle-setup-audio-notice"].forEach((id) => {
    assertEqual(html.includes(`id="${id}"`), true, `[audio4] 画面の部品 #${id}`);
  });
  const sw = await readSource("./sw.js");
  assertEqual(sw.includes('"./js/quizAudioErrorPolicy.js"'), true, "[audio4] 新しいファイルを sw.js に登録（オフラインでも動く）");
}

export async function runQuizAudioErrorPolicyV455Tests() {
  runPolicyTests();
  runStateResetTests();
  await runWiringTests();
}
