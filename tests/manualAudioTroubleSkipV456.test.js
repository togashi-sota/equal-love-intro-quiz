// 【v456 audio5・依頼 2】手動の「🔇 音が出ない」に［この問題をとばす］を付けたことのテスト。
// ・js/quizAudioErrorPolicy.js の describeManualAudioTroublePanel（ボタン・文）を直接確かめる。
// ・つなぎ込み（js/main.js）は、ソースの文で確かめる（main.js は DOM を多く使い、テストから読み込めないため）。
// 守ること（自動で検出した失敗と同じ安全基準）：
//   ①とばしても不正解にしない ②とばした回は自己ベスト・ランキング・称号に入れない（同じ数 audioErrorSkippedCount を使う）
//   ③時間を止めない・タイム系では鳴らし直さない（聴いてから🔇で考える時間・聴き直しを得る抜け道を作らない）
//   ④どの問題でも同じ扱い ⑤押さなければ今まで通り（正常な時の流れは変えない）
// あわせて v455 レビュー R-6（1問目をとばすと、案内を詳しくするための失敗の回数が0に戻る）の再発防止。

import {
  MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION,
  describeManualAudioTroublePanel,
  resolveQuizAudioErrorPolicy,
  resolveRunRecordEligibilityAfterAudioErrors,
} from "../js/quizAudioErrorPolicy.js";
import { isAudioTroubleTimeSevere } from "../js/audioTroubleClassification.js";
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

// 「🔇 音が出ない」ボタンを出すモード（js/main.js updateAudioTroubleButtonVisibilityForQuestion と同じ並び）
const MANUAL_BUTTON_MODES = [
  { playMode: "normal" },
  { playMode: "timeAttack" },
  { playMode: "randomPlayback" },
  { playMode: "special", specialModeId: "outroQuiz" },
  { playMode: "special", specialModeId: "weakSongs" },
  { playMode: "special", specialModeId: "customQuiz" },
  { playMode: "review" },
];

function runManualPanelPolicyTests() {
  assertEqual(MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION, 2, "[audio5] 練習系の手動の鳴らし直しは2回まで（最初と合わせて3回＝前と同じ数）");

  MANUAL_BUTTON_MODES.forEach((mode) => {
    const label = `${mode.playMode}${mode.specialModeId ? "/" + mode.specialModeId : ""}`;
    const policy = resolveQuizAudioErrorPolicy(mode);
    const timeSevere = isAudioTroubleTimeSevere(mode);
    assertEqual(policy.handled, true, `[audio5] ${label}：🔇を出すモードは、すべて新しい案内で扱う`);
    const panel = describeManualAudioTroublePanel({ policy, timeSevere, replayCount: 0 });
    assertEqual(panel.showSkip, true, `[audio5] ${label}：手動でも［この問題をとばす］を出す`);
    assertEqual(panel.showClose, true, `[audio5] ${label}：［このまま答える］で閉じられる（押し間違い・音が戻ったとき）`);
    assertEqual(panel.showRetry, !timeSevere, `[audio5] ${label}：鳴らし直しは記録の無い練習系だけ（タイム系は抜け道になるので出さない）`);
    // 記録のあるモード（タイム系）と、とばした回を記録に入れないモードは一致する（どちらかだけ違うと抜け道になる）
    assertEqual(policy.skipBlocksRecords, timeSevere, `[audio5] ${label}：時間が成績になるモード＝とばした回を記録に入れないモード`);
    if (policy.skipBlocksRecords) {
      assertEqual(panel.skipNote.includes("自己ベスト・ランキング・称号に入りません"), true, `[audio5] ${label}：とばす前に、記録に入らないことを書く`);
      assertEqual(panel.skipNote.includes("不正解にはなりません"), true, `[audio5] ${label}：不正解にならないことも書く`);
      assertEqual(panel.status.includes("時間は止まっていません"), true, `[audio5] ${label}：時間を止めていないことを書く`);
    } else {
      assertEqual(panel.skipNote.includes("不正解にも苦手曲にも数えません"), true, `[audio5] ${label}：練習系の説明`);
    }
  });

  // 練習系：2回鳴らし直したら［もう一度再生］を消し、とばす案内に変える
  const practice = resolveQuizAudioErrorPolicy({ playMode: "special", specialModeId: "weakSongs" });
  const afterOne = describeManualAudioTroublePanel({ policy: practice, timeSevere: false, replayCount: 1 });
  assertEqual(afterOne.showRetry, true, "[audio5] 練習系：1回鳴らし直した後も、もう1回できる");
  const afterTwo = describeManualAudioTroublePanel({ policy: practice, timeSevere: false, replayCount: 2 });
  assertEqual(afterTwo.showRetry, false, "[audio5] 練習系：2回鳴らし直したら［もう一度再生］を出さない");
  assertEqual(afterTwo.showSkip, true, "[audio5] 練習系：2回の後も、とばせる");
  assertEqual(afterTwo.status.includes("とばせます"), true, "[audio5] 練習系：回数を使い切ったら、とばせることを書く");

  // 検出できないことを「分かった」と書かない（消音・音量はアプリには分からない）
  const anyPanel = describeManualAudioTroublePanel({ policy: resolveQuizAudioErrorPolicy({ playMode: "normal" }), timeSevere: true });
  const allText = [anyPanel.title, anyPanel.status, anyPanel.skipNote, ...anyPanel.tips].join(" ");
  ["無音を検出", "スピーカーから音が出ていません", "イヤホンを外しました"].forEach((phrase) => {
    assertEqual(allText.includes(phrase), false, `[audio5] 手動の案内に「${phrase}」のような、分からないことを書かない`);
  });

  // 手動でとばした回も、自動の失敗でとばした回と同じ判定（同じ数を使う）。どの問題でも同じ（問題の番号を受け取らない）
  assertEqual(resolveRunRecordEligibilityAfterAudioErrors({ audioErrorSkippedCount: 1 }).eligible, false, "[audio5] 1問でもとばした回は記録に入らない");
  assertEqual(resolveRunRecordEligibilityAfterAudioErrors({ audioErrorSkippedCount: 0 }).eligible, true, "[audio5] とばさなければ記録に入る（正常な回は変わらない）");
  assertEqual(resolveRunRecordEligibilityAfterAudioErrors.length <= 1, true, "[audio5] 判定は問題の番号・曲を見ない（どの問題でも同じ扱い）");
}

async function runManualWiringTests() {
  const main = await readSource("./js/main.js");

  const click = extractFunctionBody(main, "handleAudioTroubleButtonClick");
  assertEqual(click.includes("window.confirm"), false, "[audio5] 🔇：確認ダイアログではなく画面の中の案内にする");
  assertEqual(click.includes("quitCurrentQuizWithoutSaving") || click.includes("abortCurrentRunDueToAudioTrouble"), false, "[audio5] 🔇：押しただけでは回を中断しない（とばす／続けるを選べる）");
  assertEqual(click.includes("showManualAudioTroublePanel(policy)"), true, "[audio5] 🔇：手動の案内を出す");
  assertEqual(click.includes('quizAudioState.status === "failed"'), true, "[audio5] 🔇：自動の失敗の案内が出ているときは、そちらを使う");

  const show = extractFunctionBody(main, "showManualAudioTroublePanel");
  ["stopTimer()", "pauseAnswerTimer()", "stopAudio()", "button.disabled = true"].forEach((call) => {
    assertEqual(show.includes(call), false, `[audio5] 手動の案内では ${call} をしない（時間を止めない・答えられるまま・鳴っていれば鳴らしたまま）`);
  });
  assertEqual(show.includes("quizAudioState.manualPanelOpen = true"), true, "[audio5] 手動の案内の印を立てる");
  assertEqual(show.includes("isCurrentQuizAudioTroubleTimeSevere()"), true, "[audio5] タイム系かどうかで［もう一度再生］を出し分ける");

  const skip = extractFunctionBody(main, "skipQuizQuestionAfterAudioError");
  assertEqual(skip.includes("quizAudioState.manualPanelOpen"), true, "[audio5] 手動の［この問題をとばす］も、自動と同じ関数を通る");
  assertEqual(skip.includes("gameState.audioErrorSkippedCount += 1"), true, "[audio5] 手動でとばしても数える（記録に入れないため）");
  assertEqual(skip.includes("recordAnswer("), false, "[audio5] 手動でとばしても不正解として記録しない");
  assertEqual(skip.includes("if (gameState.isAnswered) return;"), true, "[audio5] 答えた後には、とばせない");

  const replay = extractFunctionBody(main, "replayQuestionAfterManualAudioTrouble");
  assertEqual(replay.includes("if (isCurrentQuizAudioTroubleTimeSevere()) return;"), true, "[audio5] タイム系では手動の鳴らし直しをしない（保険）");
  assertEqual(replay.includes("MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION"), true, "[audio5] 練習系の鳴らし直しに上限");
  assertEqual(replay.includes("gameState.audioErrorSkippedCount"), false, "[audio5] 鳴らし直しだけでは、とばした数に入れない");

  const hide = extractFunctionBody(main, "hideAudioTroubleButton");
  assertEqual(hide.includes("closeManualAudioTroublePanel()"), true, "[audio5] 案内を開いたまま答えたら、案内も閉じる");

  const failurePanel = extractFunctionBody(main, "showQuizAudioErrorPanel");
  assertEqual(failurePanel.includes("quizAudioState.manualPanelOpen = false"), true, "[audio5] 手動の案内中に自動の失敗が届いたら、自動の扱い（時間を止める）に切り替える");
  assertEqual(failurePanel.includes("quizAudioErrorCloseButtonElement.hidden = true"), true, "[audio5] 自動の失敗の案内には［このまま答える］を出さない（時間を止めているため）");

  // 古い流れ（タイム系は押すと中断／練習系は3回目で黙って外す）が残っていない
  assertEqual(main.includes("function abortCurrentRunDueToAudioTrouble("), false, "[audio5] 押すと中断する古い流れを消した");
  assertEqual(main.includes("function skipCurrentQuestionAsNotAdministered("), false, "[audio5] 3回目で黙って外す古い流れを消した（とばした数に入らない道を残さない）");

  // R-6：1問目をとばした直後は、同じ回の続きとみなす
  const reset = extractFunctionBody(main, "resetQuizAudioStateForRender");
  assertEqual(reset.includes("gameState.audioErrorSkippedCount === 0"), true, "[R-6] 1問目をとばした直後に、失敗の回数を0に戻さない");
  assertEqual(reset.includes("quizAudioState.manualPanelOpen = false"), true, "[audio5] 次の問題・出し直しで手動の案内の印を消す");

  const html = await readSource("./index.html");
  assertEqual(html.includes('id="quiz-audio-error-close-button"'), true, "[audio5] 画面の部品 #quiz-audio-error-close-button");
  assertEqual(/id="quiz-audio-error-close-button"[^>]*hidden/.test(html), true, "[audio5] ［このまま答える］はふだん隠す（自動の失敗の案内には出さない）");

  const guide = await readSource("./js/data/guideContent.js");
  assertEqual(guide.includes("その回を終える"), false, "[audio5] ガイドの説明を新しい動きに合わせた");
  assertEqual(guide.includes("その問題をとばせます"), true, "[audio5] ガイドに、とばせることを書いた");
}

// R-6 の判定を、main.js と同じ条件式で再現して確かめる（main.js は読み込めないため、条件だけを写す）
function shouldResetFailedTimesInRun({ currentIndex, answerLogLength, pendingRetry, audioErrorSkippedCount }) {
  return currentIndex === 0 && answerLogLength === 0 && !pendingRetry && audioErrorSkippedCount === 0;
}

function runR6ConditionTests() {
  assertEqual(shouldResetFailedTimesInRun({ currentIndex: 0, answerLogLength: 0, pendingRetry: false, audioErrorSkippedCount: 0 }), true, "[R-6] 新しい回の1問目は数え直す");
  assertEqual(shouldResetFailedTimesInRun({ currentIndex: 0, answerLogLength: 0, pendingRetry: false, audioErrorSkippedCount: 1 }), false, "[R-6] 1問目をとばした直後（同じ回）は数え直さない");
  assertEqual(shouldResetFailedTimesInRun({ currentIndex: 0, answerLogLength: 0, pendingRetry: true, audioErrorSkippedCount: 0 }), false, "[R-6] 1問目の再生し直しは数え直さない（前と同じ）");
  assertEqual(shouldResetFailedTimesInRun({ currentIndex: 1, answerLogLength: 1, pendingRetry: false, audioErrorSkippedCount: 0 }), false, "[R-6] 2問目以降は数え直さない（前と同じ）");
}

export async function runManualAudioTroubleSkipV456Tests() {
  runManualPanelPolicyTests();
  runR6ConditionTests();
  await runManualWiringTests();
}
