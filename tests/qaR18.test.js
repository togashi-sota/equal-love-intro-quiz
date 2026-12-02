// 【2026-12-03新設・R18】質問AI：会話の状態と確かめる流れ（js/qaDialog.js）・一覧の答えの仕上げ・順位の続き・
// 「2日目だけ」の曲・答えの構造（frame）と段ごとの記録（trace）のテスト。
//   未知の評価（第13集・第14集）と封をした最終の集（第2版）の記録は QA_R18_RECORDED に書く（一度だけ測った値。あとから書き換えない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { resolveClarifyReply, buildAnswerFrame } from "../js/qaDialog.js";
import { extractWorkNumber } from "../js/qaText.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

// ---- 確かめる流れ：確認 → 返事 → 元の質問の答え ----
function runClarifyTests() {
  // 順番で選ぶ・言い直し
  let answers = askFlow(["さいとうさんのソロ曲は？", "2番目", "違う、もう1人の方"]);
  assertEqual(answers[0].status, "candidates", "R18 確かめる：「さいとうさん」は2人いるので確かめる");
  assertEqual(answers[1].status === "answer" && textOf(answers[1]).includes("君だけの花道"), true, "R18 確かめる：「2番目」で2番目の候補（齊藤なぎさ）の、元の質問（ソロ曲）に答える");
  assertEqual(answers[2].status === "answer" && textOf(answers[2]).includes("Kiara Tiara"), true, "R18 確かめる：「違う、もう1人の方」で、選ばなかった候補（齋藤樹愛羅）の元の質問に答える");
  // 年で選ぶ・当てはまらない年はもう一度確かめる・言い直し
  answers = askFlow(["武道館のライブで最初に歌った曲は？", "去年の方", "2023年のほう", "違う、もう1つの方"]);
  assertEqual(answers[1].status, "candidates", "R18 確かめる：「去年の方」に当てはまる候補が無ければ、勝手に決めずにもう一度確かめる");
  assertEqual(answers[2].status === "answer" && answers[2].text.includes("この空がトリガー"), true, "R18 確かめる：「2023年のほう」で選び、元の質問（最初に歌った曲）をそのライブで答える");
  assertEqual(answers[3].status === "answer" && answers[3].text.includes("1曲目") && answers[3].text.includes("WINTER TOUR"), true, "R18 確かめる：言い直しで、もう1つのライブの元の質問に答える");
  // 比べ方で選ぶ・言い直し
  answers = askFlow(["ナツマトペのセンターは？", "その人の誕生日は？", "年上の方", "違う、もう1人"]);
  assertEqual(answers[2].text.includes("佐々木舞香") && answers[2].text.includes("1月21日"), true, "R18 確かめる：「年上の方」で年上の候補を選ぶ");
  assertEqual(answers[3].text.includes("野口衣織") && answers[3].text.includes("4月26日"), true, "R18 確かめる：「違う、もう1人」で、もう1人の誕生日に答える");
  // 両方
  answers = askFlow(["さいとうさんの誕生日は？", "両方"]);
  assertEqual(answers[1].status === "answer" && answers[1].text.includes("齋藤樹愛羅") && answers[1].text.includes("齊藤なぎさ"), true, "R18 確かめる：「両方」で、候補の全員の元の質問に答える");
  // 今もいる方・卒業した方
  answers = askFlow(["さいとうさんの誕生日っていつ？", "いまもいる方のさいとうさん", "いま何歳？", "卒業した方のさいとうさんは、いつ卒業した？"]);
  assertEqual(answers[1].text.includes("齋藤樹愛羅"), true, "R18 確かめる：「いまもいる方」で今のメンバーを選ぶ");
  assertEqual(answers[2].text.includes("齋藤樹愛羅") && answers[2].text.includes("22歳"), true, "R18 確かめる：選んだ人を、次の質問の話題にする");
  assertEqual(answers[3].text.includes("齊藤なぎさ") && answers[3].text.includes("2023年1月13日"), true, "R18 確かめる：質問の中の「卒業した方の」で、あいまいな名前を決める");
  // 返事ではない質問：確かめた候補を使わない
  const conversation = createQaConversation();
  answerQuestion("さいとうさんのソロ曲は？", { today: TODAY, conversation });
  assertEqual(resolveClarifyReply("野口衣織の誕生日は？", conversation, { today: TODAY }), null, "R18 確かめる：ふつうの質問は返事として読まない");
}

// ---- 一覧の答えの仕上げ・順位の続き・「2日目だけ」 ----
function runListTests() {
  const ask = (question) => answerQuestion(question, { today: TODAY });
  assertEqual(ask("野口衣織が初めてセンターを務めた表題曲は？").text.includes("Be Selfish"), true, "R18 一覧の仕上げ：「初めて」「表題曲」を一覧に当てる（野口衣織の初めての表題曲のセンター）");
  assertEqual(ask("表題曲で初めてセンターが2人になった曲は？").text.includes("CAMEO"), true, "R18 一覧の仕上げ：「初めて」で一番古いものを選ぶ");
  assertEqual(ask("国立競技場公演で2日目だけ歌われた曲は？").text.includes("笑顔のレシピ"), true, "R18 2日目だけ：ほかの日に歌っていない曲");
  assertEqual(ask("2番目に背が高いメンバーは？").text.includes("野口衣織"), true, "R18 順位：「2番目に背が高い」を CD の番号と取り違えない");
  assertEqual(extractWorkNumber("2番目のしんぐる"), 2, "R18 順位：「2番目のシングル」は CD の番号");
  assertEqual(extractWorkNumber("2番目にせがたかい"), null, "R18 順位：「2番目に〜」は CD の番号ではない");
  let answers = askFlow(["Billboardの初週売上が一番多かったシングルは？", "2番目は？", "その次は？"]);
  assertEqual(answers[1].text.includes("劇薬中毒") && answers[2].text.includes("ラブソングに襲われる"), true, "R18 順位の続き：「2番目は？」「その次は？」");
  answers = askFlow(["最年長のメンバーは？", "その次は？", "その人の出身地は？"]);
  assertEqual(answers[1].text.includes("山本杏奈") && answers[2].text.includes("広島県"), true, "R18 順位の続き：「その次は？」の人を、次の質問の話題にする");
  answers = askFlow(["山本杏奈が振付をした曲は？", "そのうち佐々木舞香のソロ曲は？"]);
  assertEqual(answers[1].text.includes("真夜中マーメイド"), true, "R18 一覧の絞り込み：「〜のソロ曲」を曲の条件（歌う人）で当てる（センターと取り違えない）");
  answers = askFlow(["ROCK IN JAPAN FESTIVAL 2026のセトリを教えて", "その中で21stシングルの曲は？"]);
  assertEqual(textOf(answers[1]).includes("恋、はじめました。"), true, "R18 一覧の絞り込み：「21stシングルの曲」を CD の条件で当てる");
  answers = askFlow(["大谷映美里の身長は？", "関東出身のメンバーは全部で何人？"]);
  assertEqual(answers[1].text.includes("6人"), true, "R18 話題の切り替え：メンバーの集まりを聞く質問に、前の人の話題を付けない");
  assertEqual(ask("卒業メンバーも含めて、メンバーカラーが青なのは誰？").text.includes("山本杏奈"), true, "R18 条件：「卒業メンバーも含めて」は卒業した人だけに絞らない");
  assertEqual(ask("フジテレビのSTARフェスで1曲目に歌った曲は？").text.includes("青春"), true, "R18 セトリ：「STARフェス」をテレビ番組「STAR」と取り違えない");
}

// ---- 答えの構造（frame）と段ごとの記録（trace） ----
function runFrameTests() {
  const answer = answerQuestion("木漏れ日メゾフォルテのセンターは？", { today: TODAY });
  assertEqual(Boolean(answer.trace?.route) && Boolean(answer.trace?.intent), true, "R18 段ごとの記録：どの段で答えたかを答えに付ける");
  const frame = buildAnswerFrame({ status: "answer", intent: "x", answerMemberIds: ["otoshima-risa"], resultSet: { type: "song", items: [{ id: "a" }] } }, TODAY);
  assertEqual(frame.kind === "members" && frame.ids[0] === "otoshima-risa" && frame.byKind.songs[0] === "a", true, "R18 答えの構造：答えの人を先に、一覧も種類ごとに残す");
  const conversation = createQaConversation();
  answerQuestion("さいとうさんのソロ曲は？", { today: TODAY, conversation });
  assertEqual(conversation.dialog.clarify?.original, "さいとうさんのソロ曲は？", "R18 会話の状態：確かめた元の質問を残す");
}

export async function runQaR18Tests() {
  console.log("\n=== 質問AI R18（会話の状態・確かめる流れ・一覧の仕上げ・順位の続き） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runClarifyTests();
    runListTests();
    runFrameTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}
