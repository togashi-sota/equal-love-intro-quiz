// 【2026-12-06新設・v439】質問AI：言い換えを標準の言い方に直して1回だけ聞き直す（js/qaParaphrase.js）のテスト。
//   質問は開発担当が作った言い方（評価集の問題文は入れていない）。答えの値は、同じことを標準の言い方で聞いた答えと比べる。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { normalizeQaParaphrase, shouldRetryWithParaphrase, answerWithParaphraseRetry } from "../js/qaParaphrase.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });

// ---- 言い換えの表（文字の置きかえだけ）----
function runNormalizeTests() {
  assertEqual(normalizeQaParaphrase("一番新しく発売されたシングルは？"), "最新のシングルは？", "言い換え：「一番新しく発売された」→「最新の」");
  assertEqual(normalizeQaParaphrase("いちばん年上のメンバーは誰になる？"), "最年長のメンバーは誰？", "言い換え：「いちばん年上」→「最年長」・「誰になる」→「は誰」の重なりを1つに");
  assertEqual(normalizeQaParaphrase("日本以外で撮ったMVのロケ地は？"), "海外で撮ったMVの撮影地は？", "言い換え：「日本以外で」→「海外で」・「ロケ地」→「撮影地」");
  assertEqual(normalizeQaParaphrase("セカンドアルバムってなんて名前？"), "2ndアルバムは何？", "言い換え：「セカンド」→「2nd」・「ってなんて名前」→「は何」");
  assertEqual(normalizeQaParaphrase("ラブソングに襲われるのセンターは？"), "ラブソングに襲われるのセンターは？", "言い換え：直すところが無い文はそのまま");
}

// ---- 聞き直すのは「見つけられない」「その部分に答える仕組みが無い」ときだけ ----
function runRetryConditionTests() {
  assertEqual(shouldRetryWithParaphrase({ status: "unknown", intent: "unknown" }), true, "聞き直す：見つけられなかった");
  assertEqual(shouldRetryWithParaphrase({ status: "notFound", intent: "droppedCondition" }), true, "聞き直す：その部分に答える仕組みが無い");
  assertEqual(shouldRetryWithParaphrase({ status: "notFound", intent: "memberUnknownAttribute" }), false, "聞き直さない：データに無いと答えた（断ったまま）");
  assertEqual(shouldRetryWithParaphrase({ status: "answer", intent: "ageRank" }), false, "聞き直さない：答えが出た");
  assertEqual(shouldRetryWithParaphrase({ status: "candidates", intent: "ambiguousMember" }), false, "聞き直さない：聞き返した");
}

// ---- 会話の状態：聞き直す前に戻す・聞き直しても答えが出なければ最初の状態に戻す（偽の本体で確かめる）----
function runStateTests() {
  const fakeCore = (answers) => (text, options) => {
    options.conversation.calls = [...(options.conversation.calls ?? []), text];
    return answers(text);
  };
  // 聞き直して答えが出た：会話には聞き直した文の1回分だけが残る（最初の失敗の記録は残らない）
  const okConversation = { calls: [] };
  const ok = answerWithParaphraseRetry(fakeCore((text) => (text.includes("最年長") ? { status: "answer", intent: "ageRank", text: "答え" } : { status: "unknown", intent: "unknown", text: "見つからない" })), "いちばん年上は誰になる？", { conversation: okConversation });
  assertEqual([ok.status, ok.paraphrased, okConversation.calls], ["answer", "最年長は誰？", ["最年長は誰？"]], "会話の状態：聞き直して答えたら、最初の失敗の記録を残さない");
  assertEqual(ok.contextNote, "「最年長は誰？」と読んで答えています。", "聞き直して答えたら、読み方の注を付ける");
  // 聞き直しても答えが出ない：最初の答えと、最初の答えのあとの状態に戻す
  const ngConversation = { calls: [] };
  const ng = answerWithParaphraseRetry(fakeCore(() => ({ status: "unknown", intent: "unknown", text: "見つからない" })), "いちばん年上は誰になる？", { conversation: ngConversation });
  assertEqual([ng.status, ng.paraphrased ?? null, ngConversation.calls], ["unknown", null, ["いちばん年上は誰になる？"]], "会話の状態：聞き直しても答えが出なければ、最初の答えと状態に戻す");
  // 直すところが無い文は、本体を1回だけ呼ぶ
  const onceConversation = { calls: [] };
  answerWithParaphraseRetry(fakeCore(() => ({ status: "unknown", intent: "unknown" })), "ほげほげ", { conversation: onceConversation });
  assertEqual(onceConversation.calls.length, 1, "直すところが無い文は聞き直さない");
}

// ---- 本物の答え：標準の言い方で聞いた答えと同じになる ----
function runAnswerTests() {
  const pairs = [
    ["一番新しく発売されたシングルは？", "最新シングルは？"],
    ["日本以外でロケしたMVは？", "海外で撮影したMVは？"],
  ];
  for (const [paraphrased, canonical] of pairs) {
    const got = askOne(paraphrased);
    const want = askOne(canonical);
    assertEqual([got.status, got.text], [want.status, want.text], `言い換えで聞き直す：「${paraphrased}」は「${canonical}」と同じ答え`);
    assertEqual(Boolean(got.paraphrased) && String(got.contextNote ?? "").includes("と読んで答えています"), true, `言い換えで聞き直す：「${paraphrased}」に読み方の注が付く`);
  }
  // もともと答えられる質問は、聞き直さない（注も付かない）
  const plain = askOne("最年長のメンバーは？");
  assertEqual([plain.status, plain.paraphrased ?? null], ["answer", null], "もともと答えられる質問は、そのまま（聞き直さない）");
  // データに無いと断る質問は、断ったまま
  const refused = askOne("髙松瞳がふだん使ってる駅はどこ？");
  assertEqual([refused.status === "answer", refused.paraphrased ?? null], [false, null], "データに無いことを聞く質問は、断ったまま（聞き直さない）");
}

export async function runQaParaphraseTests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runNormalizeTests();
  runRetryConditionTests();
  runStateTests();
  runAnswerTests();
}
