// 【2026-12-07新設・v441】質問AI：会話の続きの指す言葉・省略を、前の答えの名前に置きかえて1回だけ聞き直す（js/qaContextCarry.js）のテスト。
//   質問は開発担当が作った言い方（評価集の問題文は入れていない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { findQaEntities, expectedAnswerType, rewriteWithContext } from "../js/qaContextCarry.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
function talk(questions) {
  const conversation = createQaConversation();
  return { conversation, answers: questions.map((question) => answerQuestion(question, { today: TODAY, conversation })) };
}
const turn = (status, names = {}) => ({ status, idEntities: names.id ?? [], answerEntities: names.answer ?? [], questionEntities: names.question ?? [] });
const pref = (label) => ({ type: "pref", label });
const song = (label) => ({ type: "song", label });
const member = (label) => ({ type: "member", label });

// ---- 名前を見つける・聞かれた種類 ----
function runLexiconTests() {
  const found = findQaEntities("「夏名残サマーチューン」の撮影地は千葉県です");
  assertEqual(found.map((entity) => [entity.type, entity.label]), [["song", "夏名残サマーチューン"], ["pref", "千葉県"]], "名前：曲（「」付き）と県を、出てくる順に見つける");
  assertEqual(findQaEntities("きょうはいい天気").length, 0, "名前：名前の無い文からは何も見つけない");
  assertEqual(expectedAnswerType("何県？"), "pref", "種類：「何県」は県");
  assertEqual(expectedAnswerType("その曲のセンターは？"), "member", "種類：「センター」は人");
  assertEqual(expectedAnswerType("いつ発売された？"), "date", "種類：「いつ」は日付");
  assertEqual(expectedAnswerType("それって好き？"), null, "種類：分からない聞き方は null（種類で聞き直さない）");
}

// ---- 置きかえの決まり ----
function runRewriteTests() {
  assertEqual(rewriteWithContext("その県の聖地は何か所ある？", [turn("answer", { answer: [pref("山口県")] })]), "山口県の聖地は何か所ある？", "置きかえ：「その県」→前の答えの県");
  assertEqual(rewriteWithContext("その曲のセンターは？", [turn("answer", { answer: [song("ナツマトペ")] })]), "「ナツマトペ」のセンターは？", "置きかえ：「その曲」→「」付きの曲名");
  assertEqual(rewriteWithContext("そのMVの撮影地は？", [turn("answer", { id: [song("ナツマトペ")] })]), "「ナツマトペ」のMVの撮影地は？", "置きかえ：「そのMV」→曲名のMV");
  assertEqual(rewriteWithContext("その子の誕生日は？", [turn("answer", { answer: [member("音嶋莉沙"), member("諸橋沙夏")] })]), null, "置きかえない：前の答えに人が2人以上（1つに決まらない）");
  assertEqual(rewriteWithContext("その子の誕生日は？", [turn("answer", { answer: [member("音嶋莉沙")] }), turn("candidates", { answer: [member("諸橋沙夏")] })]), null, "置きかえない：前のターンが聞き返し（返事は聞き返しの仕組みに任せる）");
  assertEqual(rewriteWithContext("その子の誕生日は？", [turn("answer", { answer: [member("音嶋莉沙")] }), turn("unknown")]), null, "置きかえない：前のターンに答えられなかった");
  assertEqual(rewriteWithContext("その人がその年に出た舞台は？", [turn("answer", { answer: [member("音嶋莉沙")] })]), null, "置きかえない：指す言葉が2つ");
  assertEqual(rewriteWithContext("その県の聖地は？", [turn("answer", { answer: [{ type: "venue", label: "横浜スタジアム" }] })]), null, "置きかえない：会場の県は分からないので決めない");
  assertEqual(rewriteWithContext("何県？", [turn("answer", { answer: [{ type: "spot", label: "袖ケ浦海浜公園", pref: "千葉県" }] })]), "袖ケ浦海浜公園は何県？", "省略：「何県？」→前の答えの場所を前に付ける");
  assertEqual(rewriteWithContext("7周年の", [turn("answer", { answer: [song("ナツマトペ")] })]), null, "置きかえない：疑問の言葉の無い短い返事");
  assertEqual(rewriteWithContext("その県の聖地は？", []), null, "置きかえない：1ターン目");
  assertEqual(rewriteWithContext("今日の天気は？", [turn("answer", { answer: [member("山本杏奈")] })]), null, "置きかえない：疑問の言葉の無い短い文（名前を付けると意味が変わる）");
  assertEqual(rewriteWithContext("その次は？", [turn("answer", { answer: [member("野口衣織")] })]), null, "置きかえない：「その次は？」は予定の続き（エンジンの仕組みに任せる）");
}

// ---- 本物のエンジン ----
function runEngineTests() {
  // 指す言葉で答えられなかった質問が、前の答えの県で答えられる
  const spot = talk(["角島大橋の聖地はどこの県？", "その県の聖地は何か所ある？"]);
  const second = spot.answers[1];
  assertEqual([second.status, second.contextRewrite, /山口県/.test(second.text), /と読んで答えています/.test(second.contextNote ?? "")], ["answer", "山口県の聖地は何か所ある?", true, true], "会話：「その県」を山口県と読んで答え、読み方を注に書く");
  // 1つに決まらない「その子」は、今まで通り聞き返す
  const list = talk(["B型のメンバーは？", "その子の誕生日は？"]);
  assertEqual([list.answers[1].status, list.answers[1].contextRewrite ?? null], ["candidates", null], "会話：前の答えに3人いれば置きかえず、聞き返す");
  // 答えられる続きの質問は、何も変えない
  const plain = talk(["諸橋沙夏の出身地はどこ？", "その県でMVを撮影した曲は？"]);
  assertEqual([plain.answers[1].status, plain.answers[1].contextRewrite ?? null, /探せ ダイヤモンドリリー/.test(plain.answers[1].text)], ["answer", null, true], "会話：もともと答えられる続きは、そのまま");
  // 会話の無い1問は何も変えない
  const single = answerQuestion("その県の聖地は何か所ある？", { today: TODAY });
  assertEqual(single.contextRewrite ?? null, null, "会話が無い1問は、置きかえない");
  // 覚えた名前は会話の中身に足さない（画面を閉じれば消えるメモリーだけ）
  const keys = Object.keys(spot.conversation).filter((key) => /context|carry|histor/i.test(key));
  assertEqual(keys, [], "会話のオブジェクトに、置きかえの記録の欄を足さない");
}

export async function runQaContextCarryTests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runLexiconTests();
  runRewriteTests();
  runEngineTests();
}
