// 【2026-12-02新設・R16】質問AI：前の答えの一覧を引き継ぐ会話・根拠の欄（読み取った条件）・答えでないときの札のテスト。
//   - 開発用（A）：tests/qaR16.dev.js（実装する人が見ながら直した質問。未知の評価ではない）
//   - 未知の評価（C〜E）は、別の担当が作り、一度だけ測った。結果は QA_R16_RECORDED に書く（書き換えない）
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { initQaScreen, openQaScreen, askQaForTest, resetQaScreenForTest } from "../js/qaScreen.js";
import { makeResultSet, detectResultOp, applyResultOp, liveItems } from "../js/qaResultSet.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { judgeQaCase, loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { QA_R16_DEV, QA_R16_DEV_TODAY } from "./qaR16.dev.js";
import { QA_R16_EVAL5 } from "./qaR16.eval5.js";
import { QA_R16_EVAL6 } from "./qaR16.eval6.js";
import { QA_R16_EVAL7 } from "./qaR16.eval7.js";
import { QA_R16_EVAL8 } from "./qaR16.eval8.js";
import { matchLiveShows, selectShowPerformances, liveShowByKey } from "../js/qaLiveShows.js";
import { findUnhandledCondition } from "../js/qaGuards.js";
import { assertEqual } from "./test-utils.js";

const TODAY = QA_R16_DEV_TODAY;

// 未知の評価の記録（一度だけ測った値。あとから書き換えない）
export const QA_R16_RECORDED = Object.freeze({
  note: "未知の集は、別の担当がデータだけを見て作り、実装する人が見る前に一度だけ測った。そのあと外れを見て直した集は、以後は未知の成績に数えない",
  eval5: { v422: "92/160（57.5%）・誤回答39（24.4%）", r16FirstShot: "95/160（59.4%）・誤回答38（23.8%）（R16 サイクル1・2 のあと、見る前に一度だけ）", note: "このあと外れを見て直したので、以後は未知の成績に数えない（回帰に使う）" },
  eval8: { v422: "100/160（62.5%）・誤回答30（18.8%）", r16FirstShot: "125/160（78.1%）・誤回答13（8.1%）（R16 サイクル8 のあと・コード 25eadeb、見る前に一度だけ）", note: "R16 の最終の未知の成績。このあと直していない（伸びが頭打ちになったので R16 の繰り返しを止めた）" },
  eval7: { v422: "80/160（50.0%）・誤回答35（21.9%）", r16FirstShot: "105/160（65.6%）・誤回答20（12.5%）（R16 サイクル7 のあと・コミット e79be79、見る前に一度だけ）", note: "このあと外れを見て直したので、以後は未知の成績に数えない（回帰に使う）" },
  eval6: { v422: "88/160（55.0%）・誤回答30（18.8%）", r16FirstShot: "97/160（60.6%）・誤回答27（16.9%）（R16 サイクル6 のあと・コミット f5b2e2c、見る前に一度だけ）", note: "このあと外れを見て直したので、以後は未知の成績に数えない（回帰に使う）" },
});

function ask(question, conversation = null) {
  return answerQuestion(question, { today: TODAY, conversation });
}
function askFlow(questions) {
  const conversation = createQaConversation();
  let answer = null;
  questions.forEach((question) => (answer = ask(question, conversation)));
  return answer;
}
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

// 第5集（一度だけ測ったあと直すのに使った）：回帰として、誤回答が増えていないか
// 第8集：R16 の最終の未知の成績（直していない）。成績が下がらないことだけを確かめる
function runEval8Recorded() {
  const results = QA_R16_EVAL8.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer) }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong").length;
  console.log(`R16 第8集（最終の未知の成績・直していない）${correct}/${results.length}・誤回答 ${wrong}（記録：${QA_R16_RECORDED.eval8.r16FirstShot}）`);
  assertEqual(correct >= 125 && wrong <= 13, true, "R16 第8集：記録した成績（125/160・誤回答13）より下がっていない");
}

function runEval7Regression() {
  const results = QA_R16_EVAL7.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R16 回帰（第7集・直すのに使った）${correct}/${results.length}・誤回答 ${wrong.length}（R16 の一度だけの測定：${QA_R16_RECORDED.eval7.r16FirstShot}）`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length <= 5, true, "R16 回帰（第7集）：誤回答が増えていない（直した後の 4件＋1以下）");
  assertEqual(correct / results.length >= 0.75, true, `R16 回帰（第7集）：正答 75%以上（${correct}/${results.length}）`);
}

function runEval6Regression() {
  const results = QA_R16_EVAL6.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R16 回帰（第6集・直すのに使った）${correct}/${results.length}・誤回答 ${wrong.length}（R16 の一度だけの測定：${QA_R16_RECORDED.eval6.r16FirstShot}）`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length <= 7, true, "R16 回帰（第6集）：誤回答が増えていない（直した後の 6件以下を守る）");
  assertEqual(correct / results.length >= 0.88, true, `R16 回帰（第6集）：正答 88%以上（${correct}/${results.length}）`);
}

function runEval5Regression() {
  const results = QA_R16_EVAL5.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R16 回帰（第5集・直すのに使った）${correct}/${results.length}・誤回答 ${wrong.length}（R16 の一度だけの測定：${QA_R16_RECORDED.eval5.r16FirstShot}）`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length <= 1, true, "R16 回帰（第5集）：誤回答 1以下（判定の文字列による1件を除く）");
  assertEqual(correct / results.length >= 0.95, true, `R16 回帰（第5集）：正答 95%以上（${correct}/${results.length}）`);
}

// ライブのまとまり・登録の無い日・条件の点検
function runLiveShowAndGuardTests() {
  const ig = matchLiveShows("IGアリーナの1日目のセトリ").shows;
  assertEqual(ig.length, 1, "ライブ：IGアリーナは1つのライブ");
  const day1 = selectShowPerformances(ig[0], "1日目");
  assertEqual([day1.perfs.length, day1.missing, day1.unverified.length > 0], [0, true, true], "ライブ：曲順の無い日は空（ほかの日で代わりに答えない）・確かめられなかった公演の記録");
  const answer = ask("IGアリーナの1日目のセトリ");
  assertEqual([answer.status, answer.reason, textOf(answer).includes("祝祭")], [QA_STATUS.NOT_FOUND, "noData", false], "ライブ：「IGアリーナの1日目」は登録なし（DAY2 の曲順を出さない）");
  assertEqual(matchLiveShows("娘がイコラブ好きでライブのBlu-rayをあげたい").shows.length, 0, "ライブ：グループ名・普通の言葉で、ライブの題名に当てない");
  assertEqual(Boolean(liveShowByKey("live-7th-anniversary")?.videos.length), true, "ライブ：映像商品をライブにつなぐ");
  assertEqual(findUnhandledCondition("2018年に出た曲で髙松瞳以外がセンターの曲", { status: "answer", intent: "songsCenteredBy" })?.key, "negation", "点検：「以外」を扱えない答え方は確定しない");
  assertEqual(findUnhandledCondition("東京ドームって1月じゃない？", { status: "answer", intent: "eventByName" }), null, "点検：確かめる言い方の「じゃない？」は除く条件ではない");
  const dropped = ask("国立競技場のライブでやった佐々木舞香センターの曲");
  assertEqual([dropped.status, textOf(dropped).includes("あの子コンプレックス")], [QA_STATUS.ANSWER, false], "条件：ライブ × センター（国立で歌っていない曲を出さない）");
  const age = ask("東京ドーム初日の日に髙松瞳は何歳になる？");
  assertEqual(textOf(age).includes("26歳"), true, "日付：予定の日の年齢");
  const inferred = ask("野口衣織のショート動画");
  assertEqual([inferred.status, inferred.reason, textOf(inferred).includes("推定")], [QA_STATUS.ANSWER, "inferredOnly", true], "YouTube：推定だけのときは「推定」と分かる形で");
  const chain = askFlow(["2021年のライブ", "武道館の公演", "ユニットの曲は何やった？", "その中でソロの曲は？"]);
  assertEqual([textOf(chain).includes("My Voice Is For You"), textOf(chain).includes("流星群")], [true, false], "会話：その日の歌唱の注記でソロを選ぶ");
}

function runDevSet() {
  const results = QA_R16_DEV.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R16 開発用 ${correct}/${results.length}・誤回答 ${wrong.length}`);
  results.filter((item) => item.verdict !== "correct").forEach((item) => console.log(`  外れ：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length, 0, "R16 開発用：誤回答 0");
  assertEqual(correct, results.length, "R16 開発用：全問正解");
}

// 一覧の操作の部品（画面やデータの読み込みに頼らない）
function runResultSetTests() {
  const lives = LIVE_EVENTS.filter((event) => event.startDate.startsWith("2024"));
  const set = makeResultSet("live", "2024年のライブ", liveItems(lives), "asc");
  assertEqual(detectResultOp("その中で横浜のやつは？", set)?.terms.includes("横浜"), true, "一覧の操作：「その中で横浜」は言葉で絞る");
  assertEqual(detectResultOp("新しい順にして", set)?.sort, "desc", "一覧の操作：「新しい順」は並べ替え");
  assertEqual(detectResultOp("一番新しいシングルは？", set), null, "一覧の操作：種類の違う言葉（シングル）は一覧を指していない");
  assertEqual(detectResultOp("今日の天気は？", set), null, "一覧の操作：関係の無い質問は操作にしない");
  const narrowed = applyResultOp(set, detectResultOp("その中で横浜のやつは？", set));
  assertEqual([narrowed.empty, narrowed.items.length >= 1, narrowed.items.every((entry) => entry.search.includes("横浜"))], [false, true, true], "一覧の操作：絞り込みは条件に合う項目だけ");
  const none = applyResultOp(set, detectResultOp("その中で東京ドームのは？", set));
  assertEqual(none.empty, true, "一覧の操作：当てはまらなければ空（一覧の外から探さない）");
}

// 本人の例の会話（2024年のライブ → 横浜 → 2日目 → 最後の曲 → センター → ほかの曲 → 一番新しい）
function runConversationChainTests() {
  const conversation = createQaConversation();
  const steps = [
    ["2024年のライブ教えて", "7th ANNIVERSARY"],
    ["その中で横浜のやつは？", "Kアリーナ横浜"],
    ["2日目は？", "2024年9月8日"],
    ["最後に歌った曲は？", "Want you！Want you！"],
    ["その曲のセンターは？", "髙松瞳"],
    ["ほかにその子がセンターの曲は？", "髙松瞳"],
    ["その中で一番新しいのは？", "仲直りシュークリーム"],
  ];
  steps.forEach(([question, expected], index) => {
    const answer = ask(question, conversation);
    assertEqual([answer.status, textOf(answer).includes(expected)], [QA_STATUS.ANSWER, true], `会話の続き ${index + 1}：「${question}」→「${expected}」`);
    if (index > 0) assertEqual(Boolean(answer.contextNote), true, `会話の続き ${index + 1}：前の答えを使ったことを書く`);
  });
  // 話題が変わったら、前の一覧を使わない
  const off = askFlow(["2024年のライブ教えて", "今日の天気は？"]);
  assertEqual(off.status, QA_STATUS.UNKNOWN, "会話の続き：関係の無い質問に、前の一覧を当てない");
  // 一覧に無いものは、一覧の外から探さず「無い」と言う
  const outside = askFlow(["2024年のライブ教えて", "その中で東京ドームのは？"]);
  assertEqual([outside.status, textOf(outside).includes("2027年1月19日")], [QA_STATUS.NOT_FOUND, false], "会話の続き：一覧に無いものは確認できない（一覧の外の予定を出さない）");
  // 数える
  const count = askFlow(["2024年のライブ教えて", "何件？"]);
  // 【v442】＝LOVE×LIVE（2024-05）をライブ履歴に足したので 2件→3件
  assertEqual(count.text.includes("3件"), true, "会話の続き：一覧を数える");
}

// 根拠の欄：質問から読み取った条件と、答えに当てた条件
function runEvidenceTests() {
  const center = ask("2024年以降で衣織がセンターの曲");
  assertEqual([center.understood.some((line) => line.includes("野口衣織")), center.understood.some((line) => line.includes("2024年"))], [true, true], "根拠：読み取った条件にメンバーと期間");
  assertEqual(center.checks.length > 0, true, "根拠：答えに当てた条件がある");
  const unknown = ask("今日の天気は？");
  assertEqual(unknown.understood.length, 0, "根拠：読み取れなかった質問には、読み取った条件を出さない");
}

async function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    await askQaForTest("2024年以降で衣織がセンターの曲");
    const evidence = box.querySelector(".qa-evidence");
    assertEqual([Boolean(evidence), evidence?.textContent.includes("質問から読み取ったこと"), evidence?.textContent.includes("答えに当てた条件")], [true, true, true], "画面：根拠の欄に、読み取った条件と当てた条件");
    assertEqual(evidence?.open ?? true, false, "画面：根拠の欄は、はじめはたたんでおく（答えを先に）");
    await askQaForTest("2024年のライブ教えて");
    await askQaForTest("その中で東京ドームのは？");
    assertEqual(box.querySelector(".qa-badge")?.textContent, "登録なし", "画面：一覧に無いときの札は「登録なし」");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaR16Tests() {
  console.log("\n=== 質問AI R16（前の答えの一覧を引き継ぐ会話・根拠の欄） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runDevSet();
    runEval5Regression();
    runEval6Regression();
    runEval7Regression();
    runEval8Recorded();
    runLiveShowAndGuardTests();
    runResultSetTests();
    runConversationChainTests();
    runEvidenceTests();
    await runScreenTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
    setCalendarSnapshotForTest(null);
  }
}
