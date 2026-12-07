// 【2026-12-07新設・v443 qa-r31】質問AI R31 のテスト：会話の「枠」（js/qaSlotFrame.js）。
//   長い会話の「最初に聞いた〜」「さっきの〜」・言い直し・「じゃあ◯◯は？」の入れかえ・一覧の条件の絞り込み・
//   1人と比べて当てはまるメンバー・音声入力のひらがなの言い方をそろえる。
//   質問は開発担当が作った言い方（評価集の問題文は入れていない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { canonicalizeQuestion, answerSlotComparative, resolveSlotQuestion, recordSlotTurn, normalizeSlotText } from "../js/qaSlotFrame.js";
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

// ---- 言い方をそろえる（音声入力のひらがな・言い換え） ----
function runCanonTests() {
  assertEqual(canonicalizeQuestion("もろはしさなのしんちょうおしえて"), "諸橋沙夏の身長おしえて", "そろえる：ひらがなのフルネームと「しんちょう」");
  assertEqual(canonicalizeQuestion("ひとみちゃんのけつえきがたは"), "髙松瞳ちゃんの血液型は", "そろえる：3文字以上の名の読み（ひとみ）");
  assertEqual(canonicalizeQuestion("齊藤なぎさの卒業"), "齊藤なぎさの卒業", "そろえる：漢字の名字のあとのひらがなの名は置きかえない");
  assertEqual(canonicalizeQuestion("ひろしましゅっしんのめんばー"), "広島出身のメンバー", "そろえる：都道府県の読みと「しゅっしん」「めんばー」");
  assertEqual(canonicalizeQuestion("ならべてみて"), "ならべてみて", "そろえる：2文字の県の読みは「出身・県」が続くときだけ");
  assertEqual(canonicalizeQuestion("瀧脇笙古の生まれ故郷"), "瀧脇笙古の出身", "そろえる：生まれ故郷→出身");
  assertEqual(canonicalizeQuestion("ななしゅうねんのらいぶ"), "7周年のライブ", "そろえる：周年の数の読み");
  assertEqual(normalizeSlotText("髙松 瞳"), normalizeSlotText("高松瞳"), "名前の字の揺れ（髙／高）と空白をそろえる");
}

// ---- 1人と比べる ----
function runComparativeTests() {
  const taller = answerSlotComparative("メンバーで佐々木舞香より背が高い人は？");
  assertEqual(taller?.status, "answer", "比べ：「◯◯より背が高い人」に答える");
  assertEqual(taller.answerMemberIds.includes("sasaki-maika"), false, "比べ：比べる本人は入れない");
  assertEqual(taller.answerMemberIds.every((id) => !["sato-nonno", "saito-nagisa", "satake-nonno"].includes(id)), true, "比べ：今のメンバーだけ");
  assertEqual(answerSlotComparative("佐々木舞香より背が高い人は何人？"), null, "比べにしない：人数を聞く質問");
  assertEqual(answerSlotComparative("劇薬中毒より新しい曲は？"), null, "比べにしない：メンバーの名前が無い");
}

// ---- 会話の枠 ----
function runFrameTests() {
  // 話題を2回変えたあとに「最初に聞いた人」に戻る
  const back = talk(["瀧脇笙古の誕生日は？", "話は変わるけど、来月の東京ドームはいつ？", "ところで山本杏奈の出身は？", "最初に聞いた人の血液型は？"]);
  assertEqual(/瀧脇笙古/.test(back.answers[3].text) && back.answers[3].intent === "memberBloodType", true, "枠：話題を変えたあとの「最初に聞いた人」は最初のターンの人");
  // 「じゃあ◯thは？」：前の質問の作品だけを入れかえる
  const swap = talk(["11thシングルの発売日は？", "じゃあ12thは？"]);
  assertEqual(/12thシングル/.test(swap.answers[1].text) && /発売日/.test(swap.answers[1].text), true, "枠：「じゃあ12thは？」は前の質問（発売日）の作品を入れかえる");
  // 名前のほかに聞くことがある「◯◯の△△は？」は入れかえにしない（全体テストで見つけた取り違え）
  const notSwap = talk(["佐々木舞香の誕生日は？", "ナツマトペのMVの監督は？"]);
  assertEqual(notSwap.answers[1].trace?.route?.startsWith("slotFrame") ?? false, false, "枠：「ナツマトペのMVの監督は？」は前の質問の入れかえではない");
  // 言い直し（AじゃなくてB）
  const fix = talk(["音嶋莉沙の身長は？", "あ、ごめん、音嶋さんじゃなくて諸橋さん"]);
  assertEqual(/諸橋沙夏/.test(fix.answers[1].text) && fix.answers[1].intent === "memberHeight", true, "枠：言い直し「AじゃなくてB」は前の質問の人を入れかえる");
  // 「その人より背が高い人」：指す言葉を枠で名前にしてから比べる
  const comp = talk(["大場花菜の身長は？", "メンバーで、その人より背が低いのは誰？"]);
  assertEqual(comp.answers[1].intent, "slotComparative", "枠：「その人より背が低い」は直前の人と比べる");
  // 一覧の条件の絞り込み
  const filtered = talk(["2021年に出た曲を全部", "その中で表題曲だけ"]);
  assertEqual(filtered.answers[1].status, "answer", "枠：前の答えの曲の一覧を、種類（表題曲）で絞る");
  // 指す先が決まらないときは置きかえない
  const none = createQaConversation();
  assertEqual(resolveSlotQuestion("最初に聞いた人の誕生日は？", none), null, "枠：会話が無ければ置きかえない");
  const unclear = createQaConversation();
  recordSlotTurn(unclear, { question: "8周年のツアーの最後の曲は？", answer: { status: "candidates", text: "どれのことですか？" } });
  recordSlotTurn(unclear, { question: "佐竹のん乃の卒業コンサートの日は？", answer: { status: "answer", text: "2021年3月6日です。", selectedLiveId: "live-satake-graduation" } });
  assertEqual(resolveSlotQuestion("最初に聞いたツアーの会場は？", unclear), null, "枠：最初のターンが確かめたまま（名前が無い）なら、あとのターンのライブと取り違えない");
  const both = talk(["齋藤樹愛羅と髙松瞳の誕生日は？", "2人のどっちかの身長が知りたい"]);
  assertEqual(both.answers[1].trace?.route?.startsWith("slotFrame") ?? false, false, "枠：「2人のどっちか」は指す先が決まらないので置きかえない");
  // 置きかえた答えも会話に残る（次の「その人」が置きかえた答えの人を指す）
  const chain = talk(["大谷映美里の誕生日は？", "話を変えて、来週の予定は？", "最初に聞いた人の出身は？", "その人の身長は？"]);
  assertEqual(/大谷映美里/.test(chain.answers[3].text), true, "枠：置きかえた答えのあとの「その人」");
}

export async function runQaR31Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runCanonTests();
  runComparativeTests();
  runFrameTests();
  const sw = await fetch("./sw.js").then((response) => response.text());
  assertEqual(sw.includes(`"./js/qaSlotFrame.js"`), true, "オフライン：R31 の新しいファイル（qaSlotFrame.js）を APP_SHELL に入れた");
}
