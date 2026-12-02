// 【2026-12-02新設・R17】質問AI：会話の参照の層（js/qaRefs.js）・人をたどる2段の質問（js/qaPeoplePaths.js）・
// 曲と売上の条件（js/qaSongFilter.js）・データにあるのに答え方が無かった事実（js/qaMoreFacts.js）・グループと作品の事実（js/qaGroupFacts.js）のテスト。
//   - 未知の評価（第9集・第10集）は、別の担当がデータだけから作り、実装する人が見る前に一度だけ測った。結果は QA_R17_RECORDED に書く（書き換えない）。
//     一度測ったあとは、外れを見て直すのに使ったので、ここでは「直したあとの成績から下がっていない」ことだけを確かめる（未知の成績ではない）。
//   - 封をした最終の集（C:\EqualLove-ai-lab\r17\sealed\final.mjs）は、ここには入れない（開発の最後に一度だけ測る）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { initQaScreen, openQaScreen, askQaForTest, resetQaScreenForTest } from "../js/qaScreen.js";
import { detectAnaphor, detectAttribute, scheduleOf } from "../js/qaRefs.js";
import { extractSongConstraints } from "../js/qaSongFilter.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { judgeQaCase, loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { QA_R17_EVAL9, QA_R17_EVAL9_DIALOGS } from "./qaR17.eval9.js";
import { QA_R17_EVAL10, QA_R17_EVAL10_DIALOGS } from "./qaR17.eval10.js";
import { QA_R17_EVAL11, QA_R17_EVAL11_DIALOGS } from "./qaR17.eval11.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

// 未知の評価の記録（一度だけ測った値。あとから書き換えない）。判定は文字列の判定（v1）
export const QA_R17_RECORDED = Object.freeze({
  note: "未知の集は、別の担当（質問AIの本体・tests/qa*・ほかの集を見ていない）がデータだけから作り、実装する人が見る前に一度だけ測った。そのあと外れを見て直したので、以後は未知の成績ではない。",
  eval9: { sha256: "284d3ca2d17ffd591e35f8afa8294693a7a302dc698505327e42205b8d6a3222", v422: "65/160（40.6%）・誤48（30.0%）・会話のターン39/100・会話の成立2/20", r16: "79/160（49.4%）・誤32（20.0%）・ターン43/100・成立1/20", r17FirstShot: "88/160（55.0%）・誤30（18.8%）・ターン51/100・成立2/20（R17 サイクル1・e23dc65）" },
  sealedFinal: { sha256: "cae9fd4ac4a2bd0bfa422850fbcf22d6f19390f593e05e6391d244ad3344c38f", v422: "82/200（41.0%）・誤59（29.5%）・ターン32/100", r16: "112/200（56.0%）・誤36（18.0%）・ターン39/100", r17FirstShot: "141/200（70.5%）・誤22（11.0%）・ターン44/100・成立1/20（R17 最終・8fab62b。開発の最後に一度だけ開けた）" },
  eval12: { sha256: "1ae584a491268aa97032a9f348b86a4ec0ea5d8d9437cc31df62aceea125fa94", v422: "71/160（44.4%）・誤49（30.6%）・ターン38/100", r16: "88/160（55.0%）・誤30（18.8%）・ターン46/100", r17FirstShot: "103/160（64.4%）・誤20（12.5%）・ターン62/100（R17 サイクル7・8fab62b）" },
  eval11: { sha256: "3b14fbd7fa2a8171829fa3623de575ef3a0cdd017a32d4250ab59bbd2ec86820", v422: "61/160（38.1%）・誤57（35.6%）・ターン36/100・成立0/20", r16: "77/160（48.1%）・誤35（21.9%）・ターン42/100・成立0/20", r17FirstShot: "110/160（68.8%）・誤24（15.0%）・ターン54/100・成立2/20（R17 サイクル6・71748b1）" },
  eval10: { sha256: "72e4f34ec42b6e914b806514477ee25d6a46cac053f758a2d82c68f6a360adb5", v422: "61/160（38.1%）・誤54（33.8%）・ターン26/100・成立0/20", r16: "76/160（47.5%）・誤31（19.4%）・ターン31/100・成立0/20", r17FirstShot: "96/160（60.0%）・誤20（12.5%）・ターン50/100・成立3/20（R17 サイクル4・4f3d0f5）" },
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

// 一度測ったあと直すのに使った集：直したあとの成績から下がっていないか（単発と5ターンの会話）
function runRegressionSet(label, singles, dialogs, { minCorrect, maxWrong, minTurns }) {
  const results = singles.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  let turnsCorrect = 0;
  let turnsTotal = 0;
  dialogs.forEach((dialog) => {
    const conversation = createQaConversation();
    dialog.turns.forEach((turn) => {
      turnsTotal += 1;
      if (judgeQaCase(turn, ask(turn.q, conversation)) === "correct") turnsCorrect += 1;
    });
  });
  console.log(`R17 回帰（${label}・直すのに使った）単発 ${correct}/${results.length}・誤回答 ${wrong.length}・会話のターン ${turnsCorrect}/${turnsTotal}`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(correct >= minCorrect && wrong.length <= maxWrong && turnsCorrect >= minTurns, true, `R17 回帰（${label}）：直したあとの成績（単発${minCorrect}以上・誤回答${maxWrong}以下・ターン${minTurns}以上）から下がっていない`);
}

// 会話の参照の層：答えを作ったときの id から「その2人」「その子」「何の役？」「何曜日？」を決める
function runReferenceTests() {
  assertEqual(detectAnaphor("その2人のうち、今もイコラブにいるのは？")?.number, "choice", "参照：「その2人のうち」は、選ぶ言い方");
  assertEqual(detectAnaphor("その子の出身は？")?.number, "singular", "参照：「その子」は、1人を指す言い方");
  assertEqual(detectAnaphor("その人気曲は？"), null, "参照：「その人気曲」の「その人」には当てない");
  assertEqual(detectAttribute("何の役？")?.key, "role", "参照：名前の無い「何の役？」は、役名を聞いている");
  assertEqual(scheduleOf(MEMBER_ACTIVITIES.find((activity) => activity.id === "oba-nack5-hanamaru"))?.phrase.includes("毎週日曜25:00"), true, "参照：放送の曜日・時間は説明文の「毎週日曜25:00〜」をそのまま使う");
  assertEqual(textOf(askFlow(["CAMEOのセンターって誰だったっけ", "その2人のうち、今もイコラブにいるのは？", "その人の誕生日は？"])).includes("3月15日"), true, "会話：Wセンターの2人から選んだ人の誕生日");
  const ambiguous = askFlow(["CAMEOのセンターは？", "その子の出身は？"]);
  assertEqual([ambiguous.status, ambiguous.candidates.length], ["candidates", 2], "会話：2人いるのに「その子」は、勝手に選ばず確かめる");
  assertEqual(textOf(askFlow(["CAMEOのセンターは？", "その子の出身は？", "大谷映美里"])).includes("東京都"), true, "会話：確かめた候補への返事で、その候補の質問に答える");
  assertEqual(textOf(askFlow(["佐々木舞香ってミュージカル出てたよね？", "何の役？"])).includes("橘日向"), true, "会話：舞台の作品の役名（名前の無い続き）");
  assertEqual(textOf(askFlow(["大場花菜のラジオ番組ってなに？", "何曜日にやってる？"])).includes("日曜"), true, "会話：ラジオの放送の曜日");
  assertEqual(textOf(askFlow(["髙松瞳ってCM出てる？", "それいつ公開？"])).includes("2026年10月20日"), true, "会話：「それ」は前の答えの CM");
  assertEqual(textOf(askFlow(["国立競技場でやったライブの名前なんだっけ", "そこでQueens歌ったのは誰？", "2人の誕生日は？"])).includes("11月26日"), true, "会話：ライブ→その日の歌唱→2人それぞれの誕生日");
  assertEqual(textOf(askFlow(["2023年に出たシングル", "ダブルセンターなのはどれ？", "そのシングルにほかに入ってる曲は？", "ユニット曲はどれ？", "その曲のセンターは？"])).includes("大場花菜"), true, "会話：一覧から選んだ曲のセンター（選んだ項目だけを参照にする）");
  assertEqual(textOf(askFlow(["5周年コンサートの会場は？", "その日に卒業を発表したメンバーは？"])).includes("齊藤なぎさ"), true, "会話：ライブの日の年表の出来事");
  const kept = askFlow(["日本武道館でやった公演は？", "そこで1曲目に歌った曲は？", "2023年の方", "その日は何人で出た？", "アンコールの1曲目は？"]);
  assertEqual(kept.status, "answer", "会話：読み取れなかった質問のあとも、前の公演の話題が続く");
  assertEqual(ask("2025年12月3日の予定").text.includes("12月3日"), true, "日付：年月日まである予定は、その日（月の予定にしない）");
}

// 人をたどる2段の質問・質問を分けて答える
function runPathTests() {
  assertEqual(textOf(ask("プロ野球ニュースでMCをしてる2人の出身地は？")).includes("広島県"), true, "2段：番組の役から2人をたどり、それぞれ答える");
  assertEqual(textOf(ask("さいたま観光大使をしているメンバーの血液型は？")).includes("A型"), true, "2段：個人活動の記録の索引から人をたどる");
  assertEqual(textOf(ask("TIF2024で最初に歌った曲のセンターは今何歳？")).includes("26歳"), true, "分ける：前半（最初に歌った曲）を先に答えてから、センターの年齢");
  assertEqual(textOf(ask("TVアニメ『クラスの大嫌いな女子と結婚することになった。』に出たメンバーのうち、AB型なのは？")).includes("髙松瞳"), true, "2段：作品の出演者の中から、構造の条件で選ぶ");
  assertEqual(ask("＝LOVEをプロデュースしているのは誰？").text.includes("大谷映美里"), false, "2段：ありふれた言葉（プロデュース）だけで人を決めない");
}

// 条件を構造で読む（比べ方・使っていない比べる言葉）
function runConditionTests() {
  const answer = ask("155cm以下で、1998年より前に生まれたメンバーは？");
  assertEqual([answer.text.includes("山本杏奈"), answer.text.includes("大谷映美里")], [true, false], "条件：身長と生まれ（より前）の両方を当てる");
  const constraints = extractSongConstraints("Wセンターの全員曲のうち、野口衣織がセンターに入っていない曲は？", TODAY).constraints.map((constraint) => constraint.key);
  assertEqual(constraints.sort(), ["category", "centerCount", "centerNot"], "条件：曲の条件（種類・Wセンター・センターに入らない人）を取り出す");
  assertEqual(ask("2020年以降に発売されたシングルで、Billboardの初週売上が一番少ないのは？").text.includes("いちばん少ない"), true, "売上：期間つきの一番少ない");
  assertEqual(ask("＝LOVEの3人目の卒業メンバーは誰？").status, "notFound", "答えない：いない3人目の卒業メンバーを作らない");
  assertEqual(ask("大谷映美里のInstagramのフォロワー数は？").status, "notFound", "答えない：SNS のフォロワー数は登録していない");
  assertEqual(ask("国立競技場ライブのBlu-rayに入る曲は？").status, "notFound", "答えない：映像商品の収録曲は登録していない（セトリを代わりに答えない）");
  assertEqual(textOf(ask("「僕のヒロイン」の振付は誰？")).includes("山本杏奈"), true, "クレジット：曲のデータに振付の記載があれば答える");
}

// 画面：根拠の欄に「使った記録」
async function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    await askQaForTest("髙松瞳ってCM出てる？");
    await askQaForTest("それいつ公開？");
    const lines = [...box.querySelectorAll(".qa-evidence-line")].map((line) => line.textContent);
    assertEqual(lines.some((line) => line.startsWith("使った記録：") && line.includes("390ペア")), true, "画面：根拠の欄に、答えに実際に使った記録（CM）を出す");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaR17Tests() {
  console.log("\n=== 質問AI R17（会話の参照の層・2段の質問・条件の構造・データの活用） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runReferenceTests();
    runPathTests();
    runConditionTests();
    runRegressionSet("第9集", QA_R17_EVAL9, QA_R17_EVAL9_DIALOGS, { minCorrect: 145, maxWrong: 5, minTurns: 73 });
    runRegressionSet("第10集", QA_R17_EVAL10, QA_R17_EVAL10_DIALOGS, { minCorrect: 134, maxWrong: 4, minTurns: 61 });
    runRegressionSet("第11集", QA_R17_EVAL11, QA_R17_EVAL11_DIALOGS, { minCorrect: 121, maxWrong: 8, minTurns: 58 });
    await runScreenTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
    setCalendarSnapshotForTest(null);
  }
}
