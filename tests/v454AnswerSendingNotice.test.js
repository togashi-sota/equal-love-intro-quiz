// v454 rules3係（2026-12-16）：オンラインの歌詞クイズ対戦で、回答を押してからサーバーの返事が来るまでの表示。
// 通信が切れている・遅いと、Firebase は再接続まで返事をしない（送り直しはしてくれる）。以前は何も出ず、
// 送れたのか・勝ち負けが決まったのか分からなかった（エミュレーター：切断中に押すと 1.5 秒たっても結果が決まらないことを確認）。
// Rules に依存しない（今の2段階でも方式 b でも同じ）。
import { assertEqual } from "./test-utils.js";
import { describeAnswerSendingMessage, ANSWER_SENDING_SLOW_MS } from "../js/lyricsQuizBattleUi.js";

export function runV454AnswerSendingNoticeTests() {
  assertEqual(ANSWER_SENDING_SLOW_MS, 3000, "「遅れています」に切り替えるのは 3 秒");
  assertEqual(describeAnswerSendingMessage(0), "回答を送信しています…", "押した直後は「送信しています」");
  assertEqual(describeAnswerSendingMessage(2999), "回答を送信しています…", "3 秒未満は「送信しています」のまま");
  assertEqual(describeAnswerSendingMessage(3000).includes("押し直す必要はありません"), true, "3 秒を超えたら、押し直さなくてよいと伝える");
  assertEqual(describeAnswerSendingMessage(3000).length <= 40, true, "SE（320px）で長くなりすぎない（40 文字以内）");
}

async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}
export async function runV454AnswerSendingNoticeWiringTests(readSource = fetchSource) {
  const src = await readSource("js/onlineLyricsQuizBattleScreen.js");
  const click = src.slice(src.indexOf("async function handleAnswerChoiceClick"), src.indexOf("\n}\n", src.indexOf("async function handleAnswerChoiceClick")));
  assertEqual([/submitInFlight = true;\n  submitStartedAtMs = Date\.now\(\);/.test(click), /setTimeout\(/.test(click), (click.match(/clearSubmitSlowNoticeTimer\(\)/g) ?? []).length >= 2], [true, true, true],
    "押したときに送信の時刻を覚え、3 秒後に表示を更新する。返事が来たらタイマーを止める");
  const render = src.slice(src.indexOf("function renderCurrentQuestionState"));
  assertEqual(/const isSendingThisAnswer = submitInFlight && !myAnsweredThisQuestion && !isResolved;/.test(render) && /describeAnswerSendingMessage\(Date\.now\(\) - submitStartedAtMs\)/.test(render), true,
    "返事を待つ間は、状態の欄に送信中の文を出す（答え合わせが始まったら出さない）");
}
