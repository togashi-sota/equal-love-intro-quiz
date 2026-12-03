// 【2026-12-03新設・R21】質問AI：質問を型（フレーム）として読む部品のテスト。
//   js/qaFrame.js（曲順の位置・否定・曲名の言葉の言い方をそろえる）／js/qaArith.js（曜日・日数・年齢・2つの値の差）／
//   js/qaDialogFrame.js（会話の状態で指す言い方を名前に置きかえる）／js/qaSetOps.js（AかB・AとBの両方・A以外）／
//   js/qaCompare.js（R20 の比べる性質の表）／js/qaDialog.js（確かめた候補への返事を広く読む）
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { canonicalizeSetlistPosition, canonicalizeNegation, readTitleContains } from "../js/qaFrame.js";
import { readArithFrame, daysBetween, weekdayOf, singleNumberOf } from "../js/qaArith.js";
import { pickOtherOne } from "../js/qaDialogFrame.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const last = (questions) => askFlow(questions).at(-1);
const ask = (question) => answerQuestion(question, { today: TODAY });
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

// ---- 部品だけのテスト（データを使わない読み方） ----
function runReaderTests() {
  assertEqual(canonicalizeSetlistPosition("横浜スタジアムでのライブ、オープニングの曲（Overtureの次）は？"), "横浜スタジアムでのライブ、1曲目は?", "R21 曲順の位置：「オープニングの曲（Overtureの次）」→「1曲目」");
  assertEqual(canonicalizeSetlistPosition("9周年の1日目、オープニングから数えて5番目にやった曲は何？")?.includes("5曲目"), true, "R21 曲順の位置：「オープニングから数えて5番目にやった曲」→「5曲目」");
  assertEqual(canonicalizeSetlistPosition("なぎさの卒コンでラストを飾った曲は？")?.includes("最後の曲"), true, "R21 曲順の位置：「ラストを飾った曲」→「最後の曲」");
  assertEqual(canonicalizeSetlistPosition("ラストノートしか知らないのセンターは？"), null, "R21 曲順の位置：曲名の中の「ラスト」は位置の言葉にしない");
  assertEqual(canonicalizeSetlistPosition("2番目に挙げた曲の発売日は？"), null, "R21 曲順の位置：ライブの話でなければ読まない");
  assertEqual(canonicalizeNegation("そのうちWセンターじゃないのは？"), "そのうちWセンターを除くのは?", "R21 否定：「Wセンターじゃない」→「Wセンターを除く」");
  assertEqual(canonicalizeNegation("（アルバムと配信限定は除く）")?.includes("アルバムは除く、配信限定は除く"), true, "R21 否定：「AとBは除く」を1つずつに分ける");
  assertEqual(readTitleContains("タイトルに『レモン』が入ってる曲は？")?.term, "レモン", "R21 曲名の言葉：「タイトルに『レモン』が入ってる曲」");
  assertEqual(readTitleContains("タイトルにお姫様って入ってる曲のセンター、だれ？"), null, "R21 曲名の言葉：曲の性質（センター）を聞くときは読まない");
  assertEqual(readArithFrame("その放送日は何曜日？")?.op, "weekday", "R21 演算の型：曜日");
  assertEqual(readArithFrame("＝LOVEのデビュー日から今日までで何日たった？")?.op, "daysSince", "R21 演算の型：経った日数");
  assertEqual(readArithFrame("東京ドーム公演の初日まで、今日からあと何日？")?.op, "daysUntil", "R21 演算の型：あと何日");
  assertEqual(readArithFrame("20thシングルから21stシングルの発売まで何日空いた？")?.op, "daysBetween", "R21 演算の型：2つの日の間");
  assertEqual(readArithFrame("Billboardの初週売上で、21stは20thより何枚多い？")?.unit, "枚", "R21 演算の型：差（枚）");
  assertEqual(readArithFrame("ラジオって何曜日にやってる？"), null, "R21 演算の型：放送の曜日（毎週の予定）は日付の曜日にしない");
  assertEqual(daysBetween("2026-04-01", "2026-08-26"), 147, "R21 日付の引き算");
  assertEqual(weekdayOf("2025-09-29"), "月", "R21 日付の曜日");
  assertEqual(singleNumberOf({ status: "answer", text: "オリコン初週売上は51.5万枚です（2026-09-07付）。" }, "枚")?.value, 515000, "R21 答えの数（万枚）");
  assertEqual(singleNumberOf({ status: "answer", text: "A は 1,000枚、B は 2,000枚です。" }, "枚"), null, "R21 答えの数が2つあれば使わない");
  assertEqual(pickOtherOne("もう1人のセンターは誰？", ["otani-emiri", "saito-nagisa"], ["otani-emiri"])?.id, "saito-nagisa", "R21 もう1人：会話に出た人を除いた1人");
  assertEqual(pickOtherOne("もう1人のセンターは誰？", ["otani-emiri", "saito-nagisa"], []), null, "R21 もう1人：どちらも会話に出ていなければ選ばない");
}

// ---- 確かめた候補への返事 ----
function runClarifyReplyTests() {
  let answers = askFlow(["卒コンの本編ラストって何の曲だった？", "なぎさちゃんの卒コンのほう", "ごめん違った、のん乃ちゃんのほうが聞きたい"]);
  assertEqual(answers[1].status === "answer" && answers[1].text.includes("探せ ダイヤモンドリリー"), true, "R21 返事：候補の名前に入っている人の名前で選び、元の質問（本編ラスト）に答える");
  assertEqual(answers[2].status === "answer" && answers[2].text.includes("佐竹のん乃卒業コンサート"), true, "R21 返事：「〜のほうが聞きたい」の言い直し");
  answers = askFlow(["国立競技場のライブのアンコール、全部で何をやった？", "下に出てたほうで"]);
  assertEqual(answers[1].text.includes("DAY2"), true, "R21 返事：「下に出てたほう」で2つ目の候補");
  answers = askFlow(["フェスに出たときのセトリを全部見せて", "ロッキンのやつ"]);
  assertEqual(answers[1].text.includes("ROCK IN JAPAN"), true, "R21 返事：略称（ロッキン）で候補を選ぶ");
  answers = askFlow(["6周年コンサートでわたし、魔法使いを歌ったのは誰？", "18日のほうの2人で、年下なのは？"]);
  assertEqual(answers[1].text.includes("大谷映美里"), true, "R21 返事：日にち（18日）で選び、続けて聞いた「年下なのは？」に答える");
}

// ---- 会話の状態で指す言い方を名前に置きかえる ----
function runDialogFrameTests() {
  assertEqual(last(["7周年コンサートのアンコール曲を全部", "2日目で", "やっぱり1日目にして"]).text.includes("DAY1") && last(["7周年コンサートのアンコール曲を全部", "2日目で", "やっぱり1日目にして"]).text.includes("アンコール"), true, "R21 言い直し：前の質問の「2日目」を「1日目」に変えて答える");
  assertEqual(last(["今年リリースされたシングルのタイトル曲を挙げて", "最初に挙げた方のBillboard初週は何枚？"]).text.includes("劇薬中毒"), true, "R21 並びの位置：最初に挙げた方");
  assertEqual(last(["大谷映美里がWセンターに入っている曲は？", "上に書いてある方の曲で、もう1人のセンターは誰？"]).text.includes("齊藤なぎさ"), true, "R21 並びの位置＋もう1人（会話に出た大谷映美里を除く）");
  assertEqual(last(["さいとうって子のイメージの色、メンバーカラーは何？", "卒業したなぎさちゃんの方", "そういえば今のリーダーって誰だった？", "さっきの色の話、樹愛羅ちゃんのほうも教えて"]).text.includes("齋藤樹愛羅のメンバーカラー"), true, "R21 言い直し：話題の言葉（色の話）で前の質問を探し、人を入れかえる");
  assertEqual(last(["大谷映美里と大場花菜、年上はどっち？", "年下の方のファンの名前は？"]).text.includes("大場花菜"), true, "R21 性質で選ぶ：前の2人から年下の方を選んで聞き直す");
  assertEqual(last(["卒業したメンバーは？", "先に卒業したほうは？"]).text.includes("佐竹のん乃"), true, "R21 性質で選ぶ：先に卒業した方");
  assertEqual(last(["1人で歌ってる曲って全部でどれがある？", "そのうち今もグループにいるメンバーの曲だけ", "その中で一番新しい曲を歌ってる人の身長は？"]).intent, "memberHeight", "R21 一番〜の：一覧から一番新しい曲を選び、その曲の人の身長");
  assertEqual(last(["ところで大谷映美里の生まれた所は？", "同じ東京出身の現役メンバーはほかに誰？"]).text.includes("大谷映美里のほかは、髙松瞳"), true, "R21 ほかに：前の質問の人を答えから除く");
  assertEqual(last(["ところで大谷映美里の生まれた所は？", "同じ東京出身の現役メンバーはほかに誰？", "その2人、今いくつ離れてる？"]).text.includes("3歳差"), true, "R21 その2人：除いた人と答えの人の年の差");
}

// ---- 演算の型 ----
function runArithTests() {
  assertEqual(ask("佐々木舞香と野口衣織、生まれたのはどっちが先で、何日早い？").text.includes("96日"), true, "R21 差：誕生日の日数の差");
  assertEqual(ask("20thシングルから21stシングルの発売まで何日空いた？").text.includes("147日"), true, "R21 2つの日の間");
  assertEqual(ask("Billboardの初週売上で、21stは20thより何枚多い？").text.includes("85,975枚"), true, "R21 差：初週売上の枚数（ふつうの質問の答えの数から）");
  assertEqual(ask("21stと20thで、オリコンの初週売上は何万枚の差がある？").text.includes("15.5万枚"), true, "R21 差：万枚で書かれた値は万枚で答える");
  assertEqual(ask("諸橋沙夏が初めてのソロコンサートを開いたとき、何歳だった？").text.includes("27歳"), true, "R21 そのときの年齢");
  assertEqual(ask("東京ドーム公演の初日まで、今日からあと何日？").text.includes("48日"), true, "R21 あと何日");
  assertEqual(last(["超特急逃走中でセンターなのは誰？", "その曲がテレビの音楽番組で初めて披露されたのは何て番組？", "その放送日は何曜日？"]).text.includes("月曜日"), true, "R21 曜日：前の答えの日付");
  assertEqual(ask("グループ名「＝LOVE」が発表されてから、今日で何日たった？").intent !== "arith:daysSince", true, "R21 日数：値を取った答えに「発表」が無ければ（別の日なので）計算しない");
}

// ---- 集合 ----
function runSetOpTests() {
  const zodiac = ask("星座がおうし座か、いて座のメンバーはだれ？");
  assertEqual(zodiac.intent === "setOp" && textOf(zodiac).includes("野口衣織") && textOf(zodiac).includes("山本杏奈"), true, "R21 集合：AかB（和）");
  assertEqual(ask("現役の10人のうち、1月生まれと2月生まれを全員").text.includes("大場花菜"), true, "R21 集合：同時に当てはまらない値の「と」も和");
  assertEqual(ask("大谷映美里と野口衣織が両方出てるCMってある？").intent, "setOp", "R21 集合：AとBの両方（積）");
  assertEqual(ask("諸橋沙夏以外で朗読劇に出たメンバーは？").text.includes("大場花菜") && !ask("諸橋沙夏以外で朗読劇に出たメンバーは？").text.includes("諸橋沙夏で"), true, "R21 集合：A以外（差）");
  assertEqual(ask("髙松瞳以外で、表題曲のセンターを務めたことがある現役メンバーは？").intent, "songConditions", "R21 集合：ふつうの答えが「以外」を読めていれば、そのまま");
  assertEqual(ask("＝LOVEの曲でタイトルに『レモン』か『シュークリーム』が入ってるのは？").text.includes("海とレモンティー"), true, "R21 集合＋曲名の言葉");
  assertEqual(last(["斎藤さんがセンターをしてる全員曲を教えて", "元メンバーのなぎさちゃんの方", "そのうちWセンターじゃないのは？"]).text.includes("届いてLOVE YOU♡"), true, "R21 否定：前の一覧から「Wセンターじゃない」曲");
}

// ---- 収録曲の条件・ほかに・作品の名前を聞く質問 ----
function runListAndGuardTests() {
  assertEqual(last(["名字がさいとうの子がセンターをやった表題曲、どれだっけ", "樹愛羅ちゃんの方でお願い", "その曲が表題のシングル、Billboardの初週は何枚？", "同じシングルに収録の全員曲はどれとどれ？"]).text.includes("狂想カタストロフィ"), true, "R21 収録曲＋条件：同じシングルの全員曲");
  const other = last(["野口衣織が初めてセンターを務めた表題曲は？", "そのシングルの収録曲で、ほかに野口衣織がセンターの曲は？"]);
  assertEqual(other.text.includes("好きって、言えなかった") && !other.text.startsWith("「Be Selfish」（"), true, "R21 ほかに（曲）：前の答えの曲を除く");
  assertEqual(last(["野口衣織が初めてセンターを務めた表題曲は？", "そのシングルの収録曲で、ほかに野口衣織がセンターの曲は？", "その曲は何のドラマの主題歌？"]).intent !== "songSummary", true, "R21 何のドラマ：曲の紹介だけの答えは確定しない");
  assertEqual(last(["2025年に発売された全員曲は？", "その中でセンターが1人だけの曲は？", "その2曲のセンターを、年上の人から順に並べて"]).intent, "memberSortByAttribute", "R21 1つずつ聞いて並べる（その2曲のセンターを年上の順に）");
  assertEqual(last(["劇薬中毒っていつ出た？", "そのシングルはオリコンの初週で何万枚売れた？"]).text.includes("36万枚"), true, "R21 読めなかった続きを、前の質問の対象（劇薬中毒）で書きかえる");
  assertEqual(last(["山本杏奈のメンバーカラーは？", "今日の天気は？"]).status !== "answer", true, "R21 関係の無い質問（今日の天気）に前の対象を付けない");
}

// ---- 速さ：新しい部品で1問の時間が大きく増えていない ----
function runSpeedTests() {
  const questions = ["佐々木舞香と野口衣織、生まれたのはどっちが先で、何日早い？", "星座がおうし座か、いて座のメンバーはだれ？", "9周年の1日目、オープニングから数えて5番目にやった曲は何？"];
  questions.forEach((question) => ask(question));
  const times = questions.map((question) => {
    const runs = [0, 1, 2].map(() => {
      const started = performance.now();
      ask(question);
      return performance.now() - started;
    });
    return Math.min(...runs);
  });
  assertEqual(Math.max(...times) < 100, true, `R21 速さ：演算・集合・曲順の位置の質問も、準備後の1問は100ms未満（${times.map((time) => time.toFixed(1)).join("・")}ms）`);
}

export async function runQaR21Tests() {
  console.log("\n=== 質問AI R21（質問の型・演算・集合・会話の状態で置きかえる） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runReaderTests();
    runClarifyReplyTests();
    runDialogFrameTests();
    runArithTests();
    runSetOpTests();
    runListAndGuardTests();
    runSpeedTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}
