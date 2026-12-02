// 【2026-12-02新設・R15】質問AI：条件の組み合わせ・言い換え・関連する登録情報・YouTube とセトリの誤回答対策のテスト。
//   - 回帰：R14 の比較で使った未知の第3集（tests/qaR15.dev3.js。R15 で直すのに使ったので、未知の評価ではない）
//   - 最終の未知の評価（第4集）は、別の担当が作り、実装する人が見ずに一度だけ測った。結果は QA_R15_RECORDED に書く（書き換えない）
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { initQaScreen, openQaScreen, askQaForTest, resetQaScreenForTest } from "../js/qaScreen.js";
import { findRelatedInfo } from "../js/qaRelated.js";
import { judgeQaCase, loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { QA_R15_DEV3 } from "./qaR15.dev3.js";
import { QA_R15_EVAL4 } from "./qaR15.eval4.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

export const QA_R15_RECORDED = Object.freeze({
  dev3: { v421: "68/130（期待の誤り1問を直したあと。最初の測定は 67/130・誤回答17）", r15: "直すのに使ったので未知ではない" },
  eval4: { v421: "87/142（61.3%）・誤回答28（19.7%）", r15FirstShot: "97/142（68.3%）・誤回答20（14.1%）（見る前の一度だけの測定）", note: "このあと外れを見て直したので、以後は未知の成績に数えない" },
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

function runDevSet() {
  runRegressionSet("第4集（一度だけ測ったあと直すのに使った）", QA_R15_EVAL4, QA_R15_RECORDED.eval4.r15FirstShot);
  const results = QA_R15_DEV3.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R15 回帰（第3集・直すのに使った）${correct}/${results.length}・誤回答 ${wrong.length}（v421：${QA_R15_RECORDED.dev3.v421}）`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length, 0, "R15 回帰（第3集）：誤回答 0");
  assertEqual(correct / results.length >= 0.95, true, `R15 回帰（第3集）：正答 95%以上（${correct}/${results.length}）`);
}

function runRegressionSet(label, cases, recorded) {
  const results = cases.map((testCase) => ({ testCase, answer: Array.isArray(testCase.q) ? askFlow(testCase.q) : ask(testCase.q) })).map(({ testCase, answer }) => ({ q: testCase.q, verdict: judgeQaCase(testCase, answer), text: answer.text }));
  const correct = results.filter((item) => item.verdict === "correct").length;
  const wrong = results.filter((item) => item.verdict === "wrong");
  console.log(`R15 回帰（${label}）${correct}/${results.length}・誤回答 ${wrong.length}（R15 の一度だけの測定：${recorded}）`);
  wrong.forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.text.slice(0, 60)}`));
  assertEqual(wrong.length, 0, `R15 回帰（${label}）：誤回答 0`);
  assertEqual(correct / results.length >= 0.85, true, `R15 回帰（${label}）：正答 85%以上（${correct}/${results.length}）`);
}

function runConditionTests() {
  // メンバーの属性を組み合わせる（全部の条件を使う）
  const tokyoO = ask("東京生まれでO型のメンバーは？");
  assertEqual([tokyoO.status, textOf(tokyoO).includes("大谷映美里"), textOf(tokyoO).includes("髙松瞳")], [QA_STATUS.ANSWER, true, false], "条件：東京都出身 × O型 → 大谷映美里だけ（髙松瞳は AB型）");
  const tall = ask("身長160以上ある現役メンバー全員");
  assertEqual([textOf(tall).includes("髙松瞳"), textOf(tall).includes("山本杏奈")], [true, false], "条件：身長160cm以上 × 現役");
  assertEqual(ask("1998年生まれのメンバーってどこ出身？").details.join("").includes("東京都"), true, "条件：生まれ年 × 聞いている項目（出身）");
  assertEqual(ask("メンカラ青の人だれ").text.includes("佐竹のん乃（元メンバー）"), true, "条件：「今の」と書かれていなければ元メンバーも（元メンバーと書く）");
  // 曲：センター × 期間 × 表題曲
  const iori = ask("いおりがセンターで2024年以降に出た曲は？");
  assertEqual([textOf(iori).includes("呪って呪って"), textOf(iori).includes("Be Selfish")], [true, false], "条件：センター × 2024年以降（2022年の曲を出さない）");
  assertEqual(ask("佐々木舞香と野口衣織がふたりでセンターの曲").details.some((line) => line.includes("劇薬中毒")), true, "条件：2人だけのセンター（Wセンター）");
  // テレビ：メンバー × 期間（記録の確認日より後はカレンダー）
  assertEqual(textOf(ask("2026年11月に髙松瞳がテレビに出たのは何回？")).includes("めざましテレビ"), true, "条件：メンバー × 月 × テレビ（記録の後はカレンダー）");
  // セトリ：期間 × 部分
  const encore = ask("2023年のセットリストでアンコールに歌った曲は？");
  assertEqual([encore.status, textOf(encore).includes("2023年"), textOf(encore).includes("2024年")], [QA_STATUS.ANSWER, true, false], "条件：2023年 × アンコール（ほかの年を混ぜない）");
  // 一部の条件だけで答えない
  const dropped = ask("2024年の野口衣織の活動");
  assertEqual([dropped.status, dropped.reason], [QA_STATUS.NOT_FOUND, "partialCondition"], "一部の条件だけで答えない：期間で絞れない答え方は確定しない");
  assertEqual(ask("野口衣織と佐々木舞香のCM").status, QA_STATUS.NOT_FOUND, "一部の条件だけで答えない：2人を組み合わせられない答え方は確定しない");
}

function runParaphraseTests() {
  assertEqual(ask("あんなちゃんて何センチなの？").text.includes("149.5"), true, "言い換え：名前の読み＋ちゃん・何センチ → 身長");
  assertEqual(ask("さなつんの地元どこ？").text.includes("福島県"), true, "言い換え：地元 → 出身");
  assertEqual(ask("佐々木舞香って休みの日なにしてるのが好き？").text.includes("寝る"), true, "言い換え：休みの日 → 趣味");
  assertEqual(ask("しょこって何色担当？").text.includes("黄色"), true, "言い換え：何色担当 → メンバーカラー");
  assertEqual(ask("リーダーの得意なことってなに").text.includes("山本杏奈"), true, "言い換え：リーダー → その人（山本杏奈）");
  assertEqual(textOf(ask("競艇にハマってるメンバーって誰だっけ")).includes("髙松瞳"), true, "言い換え：競艇 → ボートレース（登録の文から）");
  assertEqual(textOf(ask("横スタのセトリ見たい")).includes("横浜スタジアム"), true, "言い換え：横スタ → 横浜スタジアム");
  // 意味が変わる言い換えは同じにしない：「次のシングルのセンター誰になると思う？」は予想
  assertEqual(ask("次のシングルのセンター誰になると思う？").status, QA_STATUS.REFUSE, "言い換え：予想の質問は、センターの質問にしない");
}

async function runYoutubeSetlistTests() {
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    const pair = ask("みりにゃといおりが2人でじっくり話してる動画いつのやつ？");
    assertEqual([textOf(pair).includes("2025年9月9日"), textOf(pair).includes("ゲーム大会")], [true, false], "YouTube：2人だけ × 題名の言葉（4人の動画を混ぜない）");
    const unknownCast = ask("去年の10月に上がった動画って誰が出てた？");
    assertEqual([unknownCast.status, textOf(unknownCast).includes("確認されていません")], [QA_STATUS.NOT_FOUND, true], "YouTube：出演者が未確認の動画は、未確認と言う（推測しない）");
    const confirmed = ask("大場花菜の出演が確定しているYouTube動画");
    assertEqual(textOf(confirmed).includes("ドライブ」"), false, "YouTube：確定を聞かれたら、推定の動画の題名を出さない");
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
  const national = ask("国立競技場の2日目で一番最後にやった曲");
  assertEqual([national.status, national.text.includes("DAY2")], [QA_STATUS.ANSWER, true], "セトリ：「国立」は国立競技場（代々木を含めない）× 2日目 × 最後の曲");
  assertEqual(ask("1周年のイベントで何曲目に何やったか知りたい").status, QA_STATUS.NOT_FOUND, "セトリ：曲順の無い公演は「登録されていない」（似た名前の公演・会場に当てない）");
  const day2 = askFlow(["9周年コンサートの1日目の最後の曲は？", "2日目は？"]);
  assertEqual([day2.text.includes("DAY2"), Boolean(day2.contextNote)], [true, true], "セトリ：会話の続き「2日目は？」は日だけを入れ替える");
}

function runFollowUpTests() {
  assertEqual(askFlow(["今週の予定ある？", "その中でテレビのだけ教えて"]).text.includes("テレビ"), true, "会話：期間の答えを種類で絞る");
  assertEqual(askFlow(["東京ドーム公演っていつ？", "それ何曜日？"]).text.includes("（火）"), true, "会話：予定の曜日");
  assertEqual(askFlow(["マヂでラブになるTVの次の放送"]).text.includes("12月19日"), true, "番組名の条件を落とさない（「次のテレビ」の答えにしない）");
}

// 【R15 公開前の確認・本人の指摘】意味の取り違え
async function runMeaningGuardTests() {
  // ① 「東京生まれ」：公式プロフィールにあるのは出身地。生まれた場所と断定しない
  const born = ask("東京生まれでO型のメンバーは？");
  assertEqual(born.details.some((line) => line.includes("出身地") && line.includes("生まれた場所として登録されているわけではありません")), true, "①「生まれ」は出身地で調べたと書く（生まれた場所と断定しない）");
  assertEqual(ask("大谷映美里はどこ生まれ？").details.some((line) => line.includes("出身地")), true, "①「どこ生まれ？」にも、出身地で答えたと書く");
  assertEqual(ask("東京都出身のメンバー").details.some((line) => line.includes("生まれた場所")), false, "①「出身」と聞かれたときは、その注意を付けない");
  // ② 「2人だけ」：出演の記録が2人だけ。本編にほかの人がいないとは言い切らない
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  try {
    const pair = ask("みりにゃといおりが2人で出てる動画");
    assertEqual([pair.text.includes("出演が確認されているメンバーが"), pair.details.some((line) => line.includes("言い切れません"))], [true, true], "②「2人で」：出演の記録が2人だけ、と書き、ほかの人がいないとは言い切らない");
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
  }
  // ③ 件数：出演済みと予定を分ける（予定は回数に入れない）。記録とカレンダーを二重に数えない
  const count = ask("2026年に野口衣織がテレビに出たのは何回？");
  assertEqual([count.text.includes("これからの予定が1件"), count.details.some((line) => line.includes("12月19日（予定）"))], [true, true], "③ 出演済みの回数と、これからの予定を分ける");
  const lines = count.details.filter((line) => /^\d{4}年\d+月\d+日：/.test(line));
  assertEqual(new Set(lines).size, lines.length, "③ 同じ日・同じ番組を二重に数えない");
  // ④ 登録の文の引用：期間・回数・「次の」を、文の日付と照らす
  assertEqual(ask("野口衣織の次の写真集").status, QA_STATUS.NOT_FOUND, "④「次の写真集」：過去の写真集の文で答えない");
  assertEqual(ask("瀧脇笙古の今年のマラソンの記録").status, QA_STATUS.NOT_FOUND, "④「今年の記録」：2023年の記録・記録の書かれていない文で答えない");
  const solo = ask("諸橋沙夏の11月のソロコン");
  assertEqual([solo.status, solo.details.some((line) => line.includes("2023年9月14日") && line.startsWith("個人活動"))], [QA_STATUS.ANSWER, false], "④「11月のソロコン」：11月の文だけを引用する（2023年9月の文を引用しない）");
  assertEqual(ask("諸橋沙夏の3rdソロコンサートっていつ？").status, QA_STATUS.NOT_FOUND, "④「3rd」：1回目・2回目の文で答えない（「3日目」と取り違えない）");
  const lovit = ask("2025年に佐々木舞香がラヴィット！に出た日");
  assertEqual([lovit.intent, lovit.details.filter((line) => line.includes("ラヴィット")).length], ["tvFilter", 4], "④ 番組名 × 期間：記録の4日（年の数字だけで別の文を引用しない）");
}

function runRelatedTests() {
  // 答えを確定できなかったときだけ。関係の薄い質問には出さない
  assertEqual(ask("ボートレース部ってなに").related.some((item) => item.text.includes("ボートレース部")), true, "関連する登録情報：近い登録を出す（答えとは別の欄）");
  ["今日の天気は？", "おすすめのラーメン屋", "1+1は？", "東京から大阪まで新幹線で何分？"].forEach((question) => assertEqual(ask(question).related.length, 0, `関連する登録情報：関係の無い質問には出さない（${question}）`));
  assertEqual(ask("佐々木舞香の家はどこ？").related.length, 0, "関連する登録情報：個人情報の質問には出さない");
  assertEqual(ask("呪って呪っては何枚目？").related.length, 0, "関連する登録情報：答えたときは出さない");
  assertEqual(findRelatedInfo("天気").length, 0, "関連する登録情報：短すぎる言葉では出さない");
  assertEqual(findRelatedInfo("ボートレース部ってなに").length <= 3, true, "関連する登録情報：3件まで（たくさん並べない）");
  const video = findRelatedInfo("Beyond KYUNのBlu-rayのこと");
  assertEqual(video.every((item) => item.target || item.url), true, "関連する登録情報：アプリのページか公式の情報へ移動できる");
}

function runSpeedTests() {
  const questions = QA_R15_DEV3.flatMap((testCase) => (Array.isArray(testCase.q) ? testCase.q : [testCase.q]));
  ask("ボートレース部ってなに"); // 関連する登録情報の一覧を先に作る（最初の1回だけ重い）
  const times = questions.map((question) => ask(question).tookMs).sort((a, b) => a - b);
  console.log(`R15 回答の速さ：中央値 ${times[Math.floor(times.length / 2)]}ms・95% ${times[Math.floor(times.length * 0.95)]}ms・最大 ${times.at(-1)}ms`);
  assertEqual(times[Math.floor(times.length / 2)] < 10, true, "回答の速さ：中央値 10ms 未満");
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
    await askQaForTest("ボートレース部ってなに");
    const related = box.querySelector(".qa-related");
    assertEqual([Boolean(related), related?.textContent.includes("答えではありません"), box.querySelector(".qa-card-text")?.textContent.includes("ボートレース部")], [true, true, false], "画面：関連する登録情報は答えとは別の枠（答えの文には入れない）");
    await askQaForTest("今日の天気は？");
    assertEqual(Boolean(box.querySelector(".qa-related")), false, "画面：関係の無い質問には関連の枠を出さない");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaR15Tests() {
  console.log("\n=== 質問AI R15（条件の組み合わせ・言い換え・関連する登録情報） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runDevSet();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
  try {
    runConditionTests();
    runParaphraseTests();
    await runYoutubeSetlistTests();
    runFollowUpTests();
    await runMeaningGuardTests();
    runRelatedTests();
    runSpeedTests();
    await runScreenTests();
  } finally {
    setCalendarSnapshotForTest(null);
  }
}
