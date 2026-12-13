// 【2026-12-14 v447 research 新設】質問AI：答えの検証（js/qaV447Verify.js）のテスト。
// 1) 曲のまとめで答えていた「曲＋別の項目」の質問が、その項目の答えになる（MV の撮影地・歌っている人・作詞・センター）
// 2) 置きかえない質問（曲そのものを聞いた・画面を開きたい・項目の言葉が無い）
// 3) 聞き直しても答えにならないときは、今の答えのまま
// 4) 会話の中でも同じ（会話の続きが壊れない）
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { askedAttributeQuestion, verifyAskedAttribute } from "../js/qaV447Verify.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
const one = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const has = (answer, words) => words.every((word) => String(answer.text ?? "").includes(word));

export async function runQaV447VerifyTests() {
  // 1) 聞かれた項目に答える
  {
    const a = one("仲直りシュークリームのMVってどこの遊園地？");
    assertEqual([a.status, a.intent, has(a, ["那須ハイランドパーク"])], ["answer", "mvPlace", true], "v447 検証：曲＋「MVってどこの遊園地」→ MV の撮影地");
    const b = one("Queensを歌ってるのはどのペア？");
    assertEqual([b.status, has(b, ["齋藤樹愛羅", "野口衣織"])], ["answer", true], "v447 検証：曲＋「歌ってるのはどのペア」→ 歌っている人");
    const c = one("ズッ友案件ってHKTの人が詞を書いたんだよね、誰と誰だっけ");
    assertEqual([c.status, has(c, ["宮脇咲良", "村重杏奈"])], ["answer", true], "v447 検証：曲＋「詞を書いた」→ 作詞");
    assertEqual(String(c.trace?.route ?? "").startsWith("v447Verify"), true, "v447 検証：置きかえた答えは道筋（route）に v447Verify が付く");
    assertEqual(c.question, "ズッ友案件ってHKTの人が詞を書いたんだよね、誰と誰だっけ", "v447 検証：置きかえても、答えの質問は聞いた文のまま");
  }
  // 2) 置きかえない
  {
    const a = one("866ってなんの曲？");
    assertEqual(a.intent, "songSummary", "v447 検証：曲そのものを聞いたときは曲のまとめのまま");
    const b = one("ウィークエンドシトロンの曲のページ開いて");
    assertEqual(String(b.trace?.route ?? "").startsWith("v447Verify"), false, "v447 検証：画面を開きたい質問は置きかえない");
    assertEqual(askedAttributeQuestion("ナツマトペって何年何月何日に出た？", "ナツマトペ"), null, "v447 検証：項目の言葉が無い質問からは聞き直す文を作らない");
    assertEqual(askedAttributeQuestion("流星群のMVって北海道で撮ったってほんと？", "流星群"), "「流星群」のMVの撮影地は？", "v447 検証：MV＋撮った → 撮影地の聞き方");
    assertEqual(askedAttributeQuestion("劇薬中毒のMVっていつ公開された？", "劇薬中毒"), "「劇薬中毒」のMVの公開日は？", "v447 検証：MV＋公開は撮影地より先に見る");
  }
  // 3) 聞き直しても答えにならない／曲のまとめ以外は触らない
  {
    const summary = { status: "answer", intent: "songSummary", text: "「流星群」は、8thシングルの曲です。" };
    assertEqual(verifyAskedAttribute("流星群のMVってどこ？", summary, () => ({ status: "notFound", intent: "mvPlace", text: "" })), summary, "v447 検証：聞き直しが見つからないときは今の答えのまま");
    assertEqual(verifyAskedAttribute("流星群のMVってどこ？", summary, () => ({ status: "answer", intent: "songSummary", text: "" })), summary, "v447 検証：聞き直しも曲のまとめなら今の答えのまま");
    const other = { status: "answer", intent: "centerOfSong", text: "「流星群」のセンターは…" };
    let called = 0;
    assertEqual(verifyAskedAttribute("流星群のMVってどこ？", other, () => { called += 1; return null; }), other, "v447 検証：曲のまとめ以外の答えは確かめない");
    assertEqual(called, 0, "v447 検証：曲のまとめ以外の答えでは聞き直さない（速さを落とさない）");
    const unknownSong = { status: "answer", intent: "songSummary", text: "まとめ" };
    assertEqual(verifyAskedAttribute("このMVってどこ？", unknownSong, () => ({ status: "answer", intent: "mvPlace", text: "x" })), unknownSong, "v447 検証：答えの曲が分からないときは聞き直さない");
  }
  // 4) 会話の中でも答え、続きが壊れない
  {
    const conversation = createQaConversation();
    const first = answerQuestion("ウィークエンドシトロンのMVの撮影に協力した農園ってどこ？", { today: TODAY, conversation });
    assertEqual([first.status, has(first, ["観光農園花ひろば"])], ["answer", true], "v447 検証：会話の1ターン目でも撮影地を答える");
    const next = answerQuestion("その曲のセンターは？", { today: TODAY, conversation });
    assertEqual(next.status, "answer", "v447 検証：置きかえたあとの「その曲」も答えられる（会話の続きが壊れない）");
  }
}
