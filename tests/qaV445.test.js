// 【2026-12-11新設・v445 qa】質問AI v445 のテスト：前の質問の条件の入れかえ（js/qaCondEdit.js）・前の話題に戻る・
//   長い会話（選んだ動画・最初に聞いた一覧・2つから選んだもう一方・間に質問をはさんだ日の入れかえ）・アプリの案内・音声入力のかな。
//   質問は開発担当が作った言い方（評価集の問題文は入れていない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { readConditionEdit, applyConditionEdit, readTopicReturn } from "../js/qaCondEdit.js";
import { canonicalizeQuestion } from "../js/qaSlotFrame.js";
import { normalizeQuestion } from "../js/qaText.js";
import { splitChainQuestion } from "../js/qaChain.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
function talk(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const has = (answer, word) => String(answer?.text ?? "").includes(word);
// 画面と同じく、会話ありで1問だけ聞く
const ask = (question) => talk([question])[0];

// ---- 条件の入れかえ（部品） ----
function runCondEditUnitTests() {
  const year = readConditionEdit("じゃあ2023年にしたら？", { force: true });
  assertEqual(year?.values?.[0]?.type, "year", "入れかえ：年を読む");
  assertEqual(applyConditionEdit("2024年に発売された曲を教えて", year), "2023年に発売された曲を教えて", "入れかえ：前の質問の年だけを変える");
  const category = readConditionEdit("ユニット曲にして", { force: true });
  assertEqual(applyConditionEdit("2022年に発売された曲を教えて", category), "2022年に発売されたユニット曲を教えて", "入れかえ：種類が無い質問には「〜た曲」の前に種類を足す");
  const station = readConditionEdit("NHKにしたら？", { force: true });
  assertEqual(applyConditionEdit("とくべチュ、してをテレビで歌った2025年の回は？", station)?.includes("（NHK）"), true, "入れかえ：前の質問に局が無ければ、条件として後ろに足す");
  assertEqual(readConditionEdit("大場花菜の身長は？"), null, "入れかえにしない：ふつうの質問");
  const back = readTopicReturn("さっきの2024年の曲の話に戻って、年を2023年にしたら表題曲は？");
  assertEqual(back?.words?.includes("2024年"), true, "前の話題に戻る：戻る先の言葉を読む");
  assertEqual(back?.rest, "年を2023年にしたら表題曲は?", "前の話題に戻る：変える言葉を分ける");
  assertEqual(readTopicReturn("大場花菜の身長は？"), null, "前の話題に戻る：戻る言い方が無ければ読まない");
}

// ---- 会話：前の話題に戻って条件を変える ----
function runTopicReturnTests() {
  const answers = talk(["2024年に発売された曲を教えて", "全然違うけど、大場花菜の身長は？", "2024年の曲の話に戻って、年を2023年にしたら表題曲は？"]);
  assertEqual(answers[2].status, "answer", "戻る：答える");
  assertEqual(has(answers[2], "2023年") && has(answers[2], "表題曲"), true, "戻る：前の話題の質問の年と種類を変えて答える");
  assertEqual(has(answers[2], "ナツマトペ"), true, "戻る：2023年の表題曲が入る");
}

// ---- 1問の言い方 ----
function runSingleTests() {
  assertEqual(has(ask("ナツマトペと絶対アイドル辞めないで、新しく発売されたのはどっち？"), "「絶対アイドル辞めないで」のほうが後"), true, "「新しく出た」は後に出た曲");
  const duet = ask("野口衣織と齋藤樹愛羅が2人きりで歌う曲は？");
  assertEqual(duet.intent, "unitSongs", "2人きりで歌う曲：歌唱メンバーの登録で答える");
  assertEqual(has(duet, "Queens") && !has(duet, "24/7"), true, "2人きり：ちょうど2人の曲だけ");
  const positions = ask("＝LOVE 6th ANNIVERSARY PREMIUM CONCERT DAY2の8曲目と9曲目は誰が歌った？");
  assertEqual(positions.status, "answer", "2つの曲順：まとめて答える");
  assertEqual(has(positions, "諸橋沙夏") && has(positions, "大谷映美里") && !has(positions, "野口衣織"), true, "2つの曲順：歌った人はその日の記録（ソロ曲の交換）で");
  const tv = ask("とくべチュ、してをテレビで歌った回のうち2025年のは？");
  assertEqual(tv.intent, "musicTvOfSong", "テレビで歌った回：音楽番組の記録で答える（ライブの記録にしない）");
  const pair = ask("野口衣織と諸橋沙夏がコンビでセンターの曲は？");
  assertEqual(has(pair, "2人がセンター") && has(pair, "24/7"), true, "コンビでセンター：2人がセンターの曲（曲名も文に）");
  assertEqual(has(ask("大谷映美里と大場花菜の出身地は？"), "東京都"), true, "2人の値：答えの文に値を書く");
  const included = ask("ユニット曲もカップリングも含めて、大場花菜がセンターの曲全部");
  assertEqual(has(included, "ユニット曲・"), false, "含める言い方の種類は、条件にしない");
  const releases = ask("3rdシングルと4thシングルの発売日は？");
  assertEqual(has(releases, "2018年5月16日") && has(releases, "2018年10月17日"), true, "2つの番号のシングルの発売日を両方答える");
  assertEqual(ask("7th ANNIVERSARY PREMIUM CONCERTは何日だった？").text.includes("7thanniversary"), false, "英語の名前のライブ：正規化した文字を見せない");
}

// ---- 会話：一覧・選んだもの ----
function runListDialogTests() {
  const works = talk(["3rdシングルと4thシングルの発売日は？", "どっちが後に出た？", "もう片方の表題曲のセンターは？"]);
  assertEqual(has(works[1], "Want you！Want you！"), true, "作品の一覧：後に出たほう");
  assertEqual(has(works[2], "手遅れcaution"), true, "2つから選んだあとの「もう片方」は残りの1つ");
  const solo = talk(["2022年に発売されたユニット曲を教えて", "この中で1人で歌う曲を担当しているのは誰？"]);
  // 【v450 本人の判断】ユニット曲の一覧にソロ曲は入れない。代わりに、除いたソロ曲（髙松瞳・佐々木舞香の曲）の名前を答えに添える
  assertEqual(
    [has(solo[0], "僕のヒロイン") && has(solo[0], "真夜中マーメイド") && has(solo[0], "ユニット曲に数えていません"), solo[1].status, has(solo[1], "1人で歌う曲はありません")],
    [true, "notFound", true],
    "一覧の中で1人で歌う曲：ユニット曲の一覧にソロ曲は入れず、除いたソロ曲を最初の答えに書く。続きの質問は「1人で歌う曲はありません」と答える",
  );
  const videos = talk(["佐々木舞香さんと野口衣織さんが、そろって出ているYouTube動画は？", "その中で古いのは？", "いつ公開？", "その動画に一緒に出ているのは？"]);
  assertEqual(videos[1].intent, "resultPick", "動画の一覧：「その中で古いのは？」で1本選ぶ");
  assertEqual(videos[2].intent, "videoDate", "選んだ動画の公開日");
  assertEqual(videos[3].intent, "videoMembers", "選んだ動画に一緒に出ている人");
  assertEqual(has(videos[3], "ほかに出演しているメンバーの記録はありません"), true, "一緒に出ている人：聞いた2人のほかにいなければ、そう答える");
  const firstList = talk(["佐々木舞香さんと野口衣織さんが、そろって出ているYouTube動画は？", "その中で新しいのは？", "全然違う話、大場花菜の身長は？", "最初に聞いた2本のうち、古いほうの公開日は？"]);
  assertEqual(has(firstList[3], "2021年4月10日"), true, "最初に聞いたN本のうち：前のほうの一覧から選び直す");
  const days = talk(["7th ANNIVERSARY PREMIUM CONCERTは何日だった？", "そのライブの2日目だけ歌った曲は？", "その2曲のセンターは？", "1日目だけの曲は？"]);
  assertEqual(days[1].intent, "setlistDayOnly", "ライブの日付のあとのセトリの続き");
  assertEqual(days[3].intent, "setlistDayOnly", "間に質問をはさんでも、近くの「〜日目だけ」の日を入れかえる");
  const ages = talk(["劇薬中毒のセンターは？", "その2人の住んでいる家はどこ？", "じゃあ年齢は？"]);
  assertEqual(ages[2].status, "answer", "その2人の年齢：前の質問の2人に聞き直す");
  assertEqual(has(ages[2], "佐々木舞香") && has(ages[2], "野口衣織"), true, "その2人の年齢：2人とも答える");
}

// ---- アプリの案内 ----
function runAppGuideTests() {
  const toPhone = ask("アプリで撮った写真はカメラロールにも入る？");
  assertEqual(toPhone.intent, "appGuide", "写真アプリに入るか：使い方の案内");
  assertEqual(has(toPhone, "スマホの写真にも保存"), true, "写真アプリに入るか：今の画面のボタンの名前で答える");
  const lyrics = ask("機種を変えたら歌詞のデータも引き継げる？");
  assertEqual(has(lyrics, "引き継ぎされません") && has(lyrics, "データを追加・更新"), true, "音源・歌詞は引き継がれない（入れ直す場所も）");
  assertEqual(ask("タイムアタックってどんな遊び？").intent, "appGuide", "「どんな遊び？」も使い方の質問");
  const photo = ask("機種変更すると、写真や動画は引き継ぎコードで移る？");
  assertEqual(has(photo, "引き継ぎコードでは移りません"), true, "機種変更の写真：一覧の数の答えより使い方の案内");
}

// ---- 音声入力のかな・言い方 ----
function runVoiceTests() {
  assertEqual(canonicalizeQuestion("そのらいぶのさいごのきょくは"), "そのライブの最後の曲は", "かな：ライブの最後の曲");
  assertEqual(canonicalizeQuestion("はなしをかえて、ろっくいんじゃぱんにでたのはなんがつなんにち"), "話を変えて、ROCK IN JAPAN FESTIVALに出たのは何月何日", "かな：話を変えて・フェスの名前・何月何日");
  const voice = talk(["ぜつあいのせんたーってだれ", "ちなみに、そのひとのたんじょうびは", "そのひとと、おおばさんは、どっちがとしうえ"]);
  assertEqual(voice[1].intent, "memberBirthday", "かな：その人の誕生日");
  assertEqual(has(voice[2], "年上"), true, "かな：どっちが年上（前の質問の値で比べない）");
  assertEqual(ask("ROCK IN JAPANに出たのはいつ？").status, "answer", "「〜に出たのはいつ」は出演の日");
}

// ---- 速さの仕組み：同じ文の正規化を覚えても結果は同じ ----
function runCacheTests() {
  const first = normalizeQuestion("イコラブの　とくべチュ、して　のセンター？");
  const second = normalizeQuestion("イコラブの　とくべチュ、して　のセンター？");
  assertEqual(JSON.stringify(first), JSON.stringify(second), "正規化の結果を覚えても、同じ文には同じ結果");
}

// 「AとBの2人で歌う曲、その〜」は2段の質問。「どの都道府県で撮った」は撮影地
function runChainPairTests() {
  assertEqual(splitChainQuestion("野口衣織と諸橋沙夏の2人だけで歌っている曲、そのMVの撮影地は？")?.kind, "chain", "AとBの2人だけで歌う曲、その〜：2段に分ける");
  assertEqual(splitChainQuestion("大谷映美里と齋藤樹愛羅、どっちが年上？"), null, "AとB、どっち：分けない");
  assertEqual(/撮影地/.test(ask("「流星群」のMVはどの都道府県で撮ったの？").text), true, "どの都道府県で撮った：撮影地");
}

export async function runQaV445Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runCondEditUnitTests();
  runTopicReturnTests();
  runSingleTests();
  runListDialogTests();
  runAppGuideTests();
  runVoiceTests();
  runCacheTests();
  runChainPairTests();
}
