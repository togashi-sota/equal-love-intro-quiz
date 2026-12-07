// 【2026-12-07新設・v442 qa-r30】質問AI R30 のテスト。
//   使い方の言葉の重みの索引・機能の名前・使い方の続き（js/qaAppGuide.js）、聖地の根拠の表（js/qaSeichiFacts.js）、
//   記録の全文検索（js/qaRecordSearch.js）、一覧の中の比べ（js/qaListCompare.js）、関係の1段のばし（js/qaR30Hop.js）、
//   置きかえた答えに会話の状態を合わせる（js/qaR30State.js）。
//   質問は開発担当が作った言い方（評価集の問題文は入れていない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { matchAppGuideScored, matchAppGuideName, readAppGuideFollowUp, answerAppGuide } from "../js/qaAppGuide.js";
import { readSeichiFactAspects, shouldUseSeichiFact } from "../js/qaSeichiFacts.js";
import { searchRecords, answerRecordSearch } from "../js/qaRecordSearch.js";
import { answerListCompare } from "../js/qaListCompare.js";
import { extendAnswerWithMemberAttribute } from "../js/qaR30Hop.js";
import { QA_SEICHI_FACTS } from "../js/data/qaSeichiFacts.js";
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
const one = (question) => answerQuestion(question, { today: TODAY });
const songSet = (ids) => ({ type: "song", items: ids.map((id) => ({ type: "song", id, songId: id })) });

// ---- 使い方：言葉の重み・機能の名前・続き ----
function runGuideTests() {
  assertEqual(matchAppGuideScored("聖地巡礼の画面ってどう使うの")?.entry.id, "seichi", "使い方の索引：「聖地巡礼の画面」は聖地巡礼の機能");
  assertEqual(matchAppGuideScored("きょうはいい天気"), null, "使い方の索引：機能の言葉が無い文は選ばない");
  assertEqual(matchAppGuideName("聖地巡礼の使い方を教えて")?.entry.id, "seichi", "機能の名前：「聖地巡礼」がそのまま入っていれば聖地巡礼");
  assertEqual(matchAppGuideName("近くの聖地はどうやって探すの")?.entry.id, "seichi-near", "機能の名前：長い名前（近くの聖地）を優先する");
  assertEqual(answerAppGuide("聖地巡礼の使い方を教えて")?.intent, "appGuide", "使い方：機能の名前がある「使い方を教えて」は全体の案内ではなくその機能");
  assertEqual(answerAppGuide("このアプリの使い方を教えて")?.intent, "appGuideOverview", "使い方：機能の名前が無い「使い方を教えて」は全体の案内");
  assertEqual(answerAppGuide("聖地巡礼のデータに載ってる？"), null, "使い方にしない：データに載っているかを聞く質問");
  assertEqual(readAppGuideFollowUp("それってどこから開くの？"), true, "使い方の続き：「それってどこから開くの？」");
  assertEqual(readAppGuideFollowUp("それって何年に出た曲？"), false, "使い方の続きにしない：使い方を聞いていない「それって」");
  const { answers } = talk(["コールを覚えたい", "それってどこから開くの？"]);
  assertEqual(answers[1].intent, "appGuide", "使い方の続き：前の答えの機能をもう一度案内する");
  assertEqual(/ライブを楽しむ/.test(answers[1].text), true, "使い方の続き：「どこから」には画面の場所を先に答える（ホームの「ライブを楽しむ」）");
  const seichi = talk(["聖地巡礼の使い方を教えて", "それってどこから開くの？"]).answers[1];
  assertEqual(/［聖地巡礼を開く］/.test(seichi.text), true, "使い方の続き：場所の説明が無い機能は、答えの下のボタンの名前で案内する");
}

// ---- 聖地の根拠の表 ----
function runSeichiFactTests() {
  assertEqual(Object.keys(QA_SEICHI_FACTS).length > 100, true, "聖地の根拠の表：場所ごとの根拠の文がある");
  assertEqual(readSeichiFactAspects("そこって公式？推定？"), ["certainty"], "聞かれたこと：公式か推定か");
  assertEqual(readSeichiFactAspects("その情報の出どころは？"), ["source"], "聞かれたこと：出どころ");
  assertEqual(readSeichiFactAspects("聖地なんですけど行きたい"), [], "聞かれたこと：「なんですけど」は理由（なんで）ではない");
  assertEqual(shouldUseSeichiFact({ status: "answer", intent: "mvPlace" }, ["certainty"]), false, "置きかえない：MV の撮影地をもう答えた答え");
  const { answers } = talk(["角島大橋の聖地は公式？推定？", "その情報の出どころは？"]);
  assertEqual(answers[0].intent, "seichiFact", "聖地の確かさ：場所の名前と「公式？推定？」で、確かさを答える");
  assertEqual(/確認済み|推定/.test(answers[0].text), true, "聖地の確かさ：確認済みか推定かを文で言う");
  assertEqual(answers[1].intent, "seichiFact", "聖地の出どころ：「その情報」は前の答えの場所");
  assertEqual(/情報の出どころ/.test(answers[1].text), true, "聖地の出どころ：情報源の種類を答える");
  assertEqual(one("横浜スタジアムでライブしたのっていつ？").intent === "seichiFact", false, "聖地の表を使わない：聖地の話ではないライブの質問");
}

// ---- 記録の全文検索 ----
function runRecordSearchTests() {
  const hit = answerRecordSearch("ロートリセのアイムービーっていつ公開された？");
  assertEqual(hit?.intent, "recordSearch", "記録の検索：ブランド名と中身の言葉で、タイアップの記録を見つける");
  assertEqual(/2024年12月24日/.test(hit?.text ?? ""), true, "記録の検索：記録の日付を答える");
  assertEqual(searchRecords("マックのワールドマックのCMっていつだった")?.matched.includes("マクドナルド"), true, "記録の検索：略称（マック→マクドナルド）で見つける");
  assertEqual(answerRecordSearch("ロートリセの曲は？"), null, "記録の検索をしない：曲を聞いている（ほかの種類の質問）");
  assertEqual(answerRecordSearch("じゃあその中で新しいのは？"), null, "記録の検索をしない：会話の続き（前の答えを指す）");
  assertEqual(answerRecordSearch("ポテトサラダのCMって誰が出てた？"), null, "記録の検索をしない：記録に無い言葉が残る（覆う割合が足りない）");
  assertEqual(answerRecordSearch("おすすめのラーメンのお店ってある？"), null, "記録の検索をしない：おすすめ・好みを聞く質問（記録の事実ではない）");
  assertEqual(one("マイナカードの政府広報に出たのはいつ").intent, "recordSearch", "記録の検索：今までの答え方が見つけられなかった質問に答える");
}

// ---- 一覧の中の比べ ----
function runListCompareTests() {
  const members = { prevMemberIds: ["otani-emiri", "takamatsu-hitomi"] };
  assertEqual(answerListCompare("その2人のうち身長が高いのは誰？", members)?.answerMemberIds, ["takamatsu-hitomi"], "一覧の比べ：前の2人の身長");
  assertEqual(answerListCompare("その3人のうち身長が高いのは誰？", members), null, "一覧の比べをしない：「その3人」と前の一覧の数が違う");
  assertEqual(answerListCompare("その2人を年上の順に並べて", members), null, "一覧の比べをしない：並べる質問（1人を選ぶ質問ではない）");
  assertEqual(answerListCompare("その2人で若いほうは何県の出身？", members), null, "一覧の比べをしない：選んだあとにさらに聞く質問");
  assertEqual(answerListCompare("その2曲のうち年上なのは？", members), null, "一覧の比べをしない：「2曲」なのに前の一覧が人");
  const songs = { prevSet: songSet(["genneki-idol-chu", "kimi-dake-no-hanamichi"]) };
  const first = answerListCompare("その2曲で先に発売されたのはどっち？", songs);
  assertEqual(first?.answerSongId, "genneki-idol-chu", "一覧の比べ：前の2曲の発売日");
  assertEqual(/君だけの花道/.test(`${first?.text}${(first?.details ?? []).join("")}`), false, "一覧の比べ：選ばなかった曲の名前は答えに出さない");
  assertEqual(answerListCompare("その2曲で2022年より前に出たのは？", songs), null, "一覧の比べをしない：期間で絞る質問は、今までの絞り込みに任せる");
  const { answers } = talk(["メンバーで東京都生まれなのは誰？", "埼玉県も入れたら？", "その3人のうち身長がいちばん高いのは誰？", "星座はなに？"]);
  assertEqual(answers[2].intent, "listCompare", "会話：前の答えの3人の中で身長を比べる");
  const three = talk(["メンバーで東京都生まれなのは誰？", "埼玉県も入れたら？", "その3人のうち身長がいちばん高いのは誰？"]);
  assertEqual(three.conversation.lastAnswerMemberIds, three.answers[2].answerMemberIds, "会話の状態：比べた答えの人を、前の答えの人として覚える");
  assertEqual(three.conversation.subject?.ids, three.answers[2].answerMemberIds, "会話の状態：比べた答えの1人を、今の話題にする");
  assertEqual(answers[3].intent, "zodiac", "会話：比べた答えの人の星座（省略の続き）");
}

// ---- 関係の1段のばし・会話の状態 ----
function runHopAndStateTests() {
  const base = { status: "answer", intent: "songSingers", text: "「虹の素」の歌唱メンバーは、佐々木舞香・野口衣織です。", answerMemberIds: ["sasaki-maika", "noguchi-iori"] };
  const hop = extendAnswerWithMemberAttribute("「虹の素」を歌っている2人は、それぞれどこの出身？", base);
  assertEqual(hop?.intent, "memberHop", "関係の1段：答えの人の出身を足す");
  assertEqual(/愛知県/.test(hop?.text ?? "") && /茨城県/.test(hop?.text ?? ""), true, "関係の1段：2人とも出身の値を足す");
  assertEqual(extendAnswerWithMemberAttribute("「虹の素」を歌っているのは誰？", base), null, "関係の1段をしない：プロフィールの値を聞いていない");
  assertEqual(extendAnswerWithMemberAttribute("出身は？", { ...base, text: "愛知県と茨城県です。" }), null, "関係の1段をしない：答えにもう値がある");
  const { answers } = talk(["髙松瞳の身長は？", "星座はなに？"]);
  assertEqual(answers[1].intent, "zodiac", "省略の続き：話題の人の星座（「星座はなに？」）");
}

export async function runQaR30Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runGuideTests();
  runSeichiFactTests();
  runRecordSearchTests();
  runListCompareTests();
  runHopAndStateTests();
  const sw = await fetch("./sw.js").then((response) => response.text());
  assertEqual(["./js/qaSeichiFacts.js", "./js/qaRecordSearch.js", "./js/qaListCompare.js", "./js/qaR30Hop.js", "./js/qaR30State.js", "./js/data/qaSeichiFacts.js"].every((file) => sw.includes(`"${file}"`)), true, "オフライン：R30 の新しいファイルを APP_SHELL に入れた");
}
