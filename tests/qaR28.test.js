// 【2026-12-05新設・R28】質問AI：答える前に、答えが質問の条件を使ったかを確かめる（js/qaVerify.js）と、ストリーミングの記録の種類の分け方。
//   質問はすべて開発担当が作った言い方（評価の集の問題文は入れていない）。答えの値は、テストの中でデータから作る。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { findUnusedCondition, holdUnusedCondition } from "../js/qaVerify.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { SONG_RECORDS } from "../js/data/cdSales.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const fakeAnswer = (text, extra = {}) => ({ status: "answer", intent: "test", text, details: [], ...extra });

function runVerifyUnitTests() {
  // 条件の言葉が答えに無い → 確かめられない
  assertEqual(findUnusedCondition("2020年以降に出た曲は？", fakeAnswer("「A」です。"))?.id, "range", "R28 確かめ：範囲の条件が答えに無い");
  assertEqual(findUnusedCondition("2020年以降に出た曲は？", fakeAnswer("2020年以降に出た曲は「A」です。")), null, "R28 確かめ：範囲の条件が答えにある");
  assertEqual(findUnusedCondition("2020年以降に出た曲は？", fakeAnswer("「A」です。", { details: ["2021年〜2022年"] })), null, "R28 確かめ：詳しくの「〜」も範囲の跡");
  assertEqual(findUnusedCondition("最後に歌った番組は？", fakeAnswer("「B」で歌いました。"))?.id, "recent", "R28 確かめ：最後の条件が答えに無い");
  assertEqual(findUnusedCondition("フルサイズで歌った番組は？", fakeAnswer("「B」です。"))?.id, "full", "R28 確かめ：フルサイズの条件");
  assertEqual(findUnusedCondition("韓国の音楽番組で歌った曲は？", fakeAnswer("「C」です。"))?.id, "korea", "R28 確かめ：韓国の番組の条件");
  // 「いつまで」は範囲の条件にしない・「いちばん最近の」は条件にしない
  assertEqual(findUnusedCondition("任期はいつまでになってる？", fakeAnswer("2026年10月1日から2028年3月31日です。")), null, "R28 確かめ：いつまで は終わりの日を聞いている");
  assertEqual(findUnusedCondition("これまでに出したシングルは何枚？", fakeAnswer("21作です。")), null, "R28 確かめ：これまでに は範囲の条件にしない");
  assertEqual(findUnusedCondition("3回以上歌った曲は？", fakeAnswer("「D」です。")), null, "R28 確かめ：数の下限（以上）は見ない");
  assertEqual(findUnusedCondition("いちばん最近の動画に出てるのは？", fakeAnswer("（仮）の動画（2026年7月7日）です。")), null, "R28 確かめ：いちばん最近 は条件にしない");
  // 答えではないもの（断る・確かめる）は確かめない
  assertEqual(findUnusedCondition("2020年以降に出た曲は？", { status: "notFound", text: "見つかりません" }), null, "R28 確かめ：答えでないものは見ない");
  // 置きかえた答えの形：答えの id・案内を残さない・道筋に印
  const held = holdUnusedCondition("2020年以降に出た曲は？", fakeAnswer("「A」です。", { answerSongId: "love", actions: [{ type: "open", screen: "song" }], trace: { route: "decide" } }));
  assertEqual([held.status, held.intent, held.answerSongId, held.actions.length, held.trace.route, held.trace.guard], ["notFound", "uncheckedCondition", null, 0, "decide", "verify:range"], "R28 確かめ：確定しない答えの形");
}

function runEngineTests() {
  // 条件を答えに使えるふつうの質問は今までどおり答える
  const range = askOne("2025年以降に出た表題曲は？");
  assertEqual([range.status, range.intent], ["answer", "songConditions"], "R28 エンジン：範囲の条件を使った答えは確かめを通る");
  // ストリーミングの記録：認定（riaj_streaming）と累計の節目（streaming_total）を分けて書く。undefined を出さない
  const songId = "zettai-idol-yamenaide";
  const totals = SONG_RECORDS.filter((row) => row.songId === songId && row.kind === "streaming_total");
  const stream = askOne("絶対アイドル辞めないでのストリーミングって何回までいった？");
  assertEqual(stream.intent, "streamingRecord", "R28 ストリーミング：記録の答え");
  assertEqual(/undefined/.test(stream.text), false, "R28 ストリーミング：undefined を出さない");
  if (totals.length) assertEqual(totals.every((row) => stream.text.includes(row.milestone)), true, "R28 ストリーミング：累計の節目を書く");
}

export async function runQaR28Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runVerifyUnitTests();
  runEngineTests();
}
