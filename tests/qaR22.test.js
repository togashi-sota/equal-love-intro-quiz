// 【2026-12-03新設・R22】質問AI：話題の切り替え（js/qaTopicShift.js）・MV の公開日（js/qaMv.js）・曲の集合（js/qaSetOps.js）・
//   「ほかの曲」で前の曲を除く・言い換えの表（js/qaFrame.js）・比べる性質（MV の公開日・ヒット）・「この回答を報告用にコピー」の文（js/qaAnswerView.js）のテスト
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { readTopicShift } from "../js/qaTopicShift.js";
import { mvPublishedAt } from "../js/qaMv.js";
import { canonicalizeQuestion } from "../js/qaFrame.js";
import { buildQaReportText } from "../js/qaAnswerView.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const ask = (question) => answerQuestion(question, { today: TODAY });
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const dateText = (iso) => {
  const [year, month, day] = iso.split("-").map(Number);
  return `${year}年${month}月${day}日`;
};

// ---- 話題の切り替え ----
function runTopicShiftTests() {
  assertEqual(readTopicShift("話を変えて、ナツマトペの発売日は？")?.rest, "ナツマトペの発売日は?", "R22 切り替え：「話を変えて、」を外す");
  assertEqual(readTopicShift("ちょっと話変わるけど、山本杏奈の出身はどこ？")?.keepContext, false, "R22 切り替え：「話変わるけど」は前の話題を引き継がない");
  assertEqual(readTopicShift("さっきの話はなしで、劇薬中毒のセンターは？")?.rest, "劇薬中毒のセンターは?", "R22 切り替え：「さっきの話はなしで」");
  assertEqual(readTopicShift("全然関係ないけど、髙松瞳の誕生日は？")?.rest, "髙松瞳の誕生日は?", "R22 切り替え：「全然関係ないけど」");
  assertEqual(readTopicShift("別の質問だけど、東京ドームはいつ？")?.rest, "東京ドームはいつ?", "R22 切り替え：「別の質問だけど」");
  assertEqual(readTopicShift("ところで次のシングルっていつ出るの？")?.keepContext, true, "R22 切り替え：「ところで」は言い方だけ外す（前の話題は残す）");
  assertEqual(readTopicShift("話を変えて、その人の誕生日は？")?.keepContext, true, "R22 切り替え：残りに「その」があれば前の話題を使う");
  assertEqual(readTopicShift("関係ないメンバーは誰？"), null, "R22 切り替え：質問の途中・言い方だけの「関係ない」は読まない");
  assertEqual(readTopicShift("あの子コンプレックスのセンターは？"), null, "R22 切り替え：曲名の「あの」を前置きとして読まない");

  // 第21集の例：前の人（齋藤樹愛羅）を引き継がずに2曲を比べ、次の「それ」は比べた答えの曲
  const flow = askFlow(["斎藤さんがセンターの表題曲ってなに？", "最初に出てきた人で", "話を変えて、ラストノートしか知らないとズルいよ ズルいねは、どっちが先に出た？", "それはシングルでいうと何番目？"]);
  assertEqual(flow[2].status === "answer" && flow[2].text.includes("ズルいよ ズルいね") && flow[2].topicShift === true, true, "R22 切り替え：前の人の条件を付けずに2曲の発売を比べる");
  assertEqual(flow[3].text.includes("6枚目"), true, "R22 切り替え：次の「それ」は切り替えたあとの答えの曲");
  // 切り替えたあとで「さっきの人」と前の話題に戻れる
  const back = askFlow(["大場花菜の誕生日はいつ？", "話を変えて、9周年ライブの最後の曲は？", "さっきの人の出身地は？"]);
  assertEqual(back[2].text.includes("大場花菜") && back[2].text.includes("埼玉"), true, "R22 切り替え：「さっきの人」で切り替える前の人に戻る");
  // 切り替えたあとで「その人」は前の人を指さない
  const carry = askFlow(["佐々木舞香の誕生日は？", "全然関係ないけど、ナツマトペの発売日は？"]);
  assertEqual(carry[1].text.includes("ナツマトペ") && !carry[1].text.includes("佐々木舞香"), true, "R22 切り替え：前の人を答えに混ぜない");
}

// ---- MV の公開日 ----
function runMvTests() {
  const official = SEICHI_MV_LEDGER.find((entry) => entry.mv === "official" && entry.publishedAt && entry.songId !== "love");
  const song = SONGS.find((entry) => entry.id === official.songId);
  assertEqual(mvPublishedAt(official.songId), official.publishedAt, "R22 MV：台帳の公開日を返す");
  const answer = ask(`${song.title}のMVが公開された日付`);
  assertEqual(answer.status === "answer" && answer.intent === "mvPublished" && answer.text.includes(dateText(official.publishedAt)), true, "R22 MV：MV の公開日を台帳から答える（発売日ではない）");
  const natsu = ask("ナツマトペのMVはいつ公開された？");
  assertEqual(natsu.text.includes("MV") && !natsu.text.includes("2023年7月19日に出た"), true, "R22 MV：発売日で答えない");
  const none = SEICHI_MV_LEDGER.find((entry) => entry.mv === "none");
  if (none) {
    const noneSong = SONGS.find((entry) => entry.id === none.songId);
    const noneAnswer = ask(`${noneSong.title}のMVはある？`);
    assertEqual(noneAnswer.status !== "answer" || /ありません/.test(noneAnswer.text), true, "R22 MV：MV が無い曲は「ありません」か答えない（日付を作らない）");
  }
  // 【v457 qa7】ウィークエンドシトロンは曲のデータのクレジットに MV 監督（峯岸みなみ）の記載があるので答える。登録の無い曲で「断る」を確かめる
  const staff = ask("ズルいよ ズルいねのMV撮った人だれ");
  assertEqual(staff.status === "notFound" && staff.intent === "mvStaff", true, "R22 MV：監督・撮った人は登録が無いと断る（曲の紹介で答えない）");
  const credited = ask("ウィークエンドシトロンのMV撮った人だれ");
  assertEqual(credited.status === "answer" && credited.intent === "mvStaff" && credited.text.includes("峯岸みなみ"), true, "v457 MV：クレジットに MV 監督の記載がある曲は、その記載で答える");
  const pair = ask("とくべチュ、してとナツマトペ、MVが先に公開されたのはどっち？");
  assertEqual(pair.intent === "compareTwo" && pair.text.includes("ナツマトペ") && pair.text.includes("MV"), true, "R22 MV：2曲の MV の公開の前後（発売の前後と取り違えない）");
  const gap = ask("ナツマトペのMVと発売、どっちが先？");
  assertEqual(gap.intent === "mvPublished" && gap.text.includes("30日前"), true, "R22 MV：MV の公開と発売の前後・何日前");
}

// ---- 曲の集合・比べる条件・「ほかの曲」・言い換え ----
function runSetAndCompareTests() {
  const either = ask("24/7かBPM170の君へ、どちらか一方にでも参加しているメンバーを全員挙げて");
  assertEqual(either.intent === "setOp" && textOf(either).includes("大場花菜"), true, "R22 集合：曲の「AかB」を歌っている人を合わせる");
  const both = ask("佐々木舞香と野口衣織が2人そろってセンターに立ってる曲");
  assertEqual(both.intent === "setOp" && both.text.includes("ナツマトペ") && both.text.includes("劇薬中毒"), true, "R22 集合：「2人そろってセンター」は両方（どちらが多いかではない）");
  const hit = ask("ズルいよ ズルいねとCAMEO、よりヒットしたのはどっち？");
  assertEqual(hit.intent !== "songCompare", true, "R22 比べる条件：「よりヒット」を発売の前後で答えない");
  const live = ask("セトリの記録に登場する公演の数で比べて、Oh!Darlingと青春\"サブリミナル\"、多いのは？");
  assertEqual(live.intent === "compareTwo" && live.text.includes("公演"), true, "R22 比べる条件：セトリの公演の数で比べる");
  const flow = askFlow(["絶対アイドル辞めないでの発売日は？", "その曲のセンターは？", "その人の誕生日は？", "その人がセンターのほかの曲は？", "その中で一番新しいのは？"]);
  assertEqual(flow[3].status === "answer" && !(flow[3].resultSet?.items ?? []).some((item) => (item.songId ?? item.id) === "zettai-idol-yamenaide"), true, "R22 ほかの曲：3ターン前の曲を除く");
  assertEqual(flow[4].status === "answer" && flow[4].text.includes("劇薬中毒"), true, "R22 ほかの曲：その中で一番新しい曲");
  const except = askFlow(["とくべチュ、してのセンター、誰だったっけ", "その子って何月何日がバースデー？", "その子がセンターをしてる曲、とくべチュ以外だと何がある？", "そのリストで発売がいちばん最近なのは？"]);
  assertEqual(except[2].intent === "setOp" && !except[2].text.includes("「とくべチュ、して」・"), true, "R22 集合：「とくべチュ以外」で曲を除く");
  assertEqual(except[3].text.includes("劇薬中毒"), true, "R22 言い換え：「そのリストで」は前の一覧");
  assertEqual(canonicalizeQuestion("そのシングルの表題曲で真ん中だったのは？")?.includes("センター"), true, "R22 言い換え：「真ん中」→センター");
  assertEqual(canonicalizeQuestion("ROCK IN JAPAN 2026に出たとき、1曲目のあとに続けて歌ったのは？")?.includes("2曲目"), true, "R22 言い換え：「1曲目のあと」→2曲目");
  assertEqual(ask("ズルいよ ズルいねのオリコンの集計で最初の週に何万枚いった？").text.includes("初週"), true, "R22 言い換え：「最初の週に何万枚」→初週売上");
}

// ---- 答えが決まらなかったあとの「その人」・2段の質問・生まれた年・曲を基準にした前後・指す言葉と曲名の2曲 ----
function runCascadeAndHopTests() {
  const cascade = askFlow(["佐々木舞香の誕生日は？", "ナツマトペのMVの監督は？", "その人の出身は？"]);
  assertEqual(cascade[2].intent === "unresolvedReference" && !cascade[2].text.includes("愛知"), true, "R22 続き：答えの人が決まらなかったあとの「その人」を前の話題の人で答えない");
  const named = askFlow(["佐々木舞香の好きな食べ物は？", "その人の誕生日は？"]);
  assertEqual(named[1].text.includes("佐々木舞香"), true, "R22 続き：人を答えとして聞いていない質問のあとは「その人」を今まで通り読む");
  const hop = ask("齊藤なぎさが卒業した年に出た表題曲は？");
  assertEqual(hop.trace?.route === "yearHop" && hop.text.includes("2023年"), true, "R22 2段の質問：「卒業した年に出た表題曲」");
  const firstHop = ask("髙松瞳がセンターの曲が初めて出た年に発売されたシングルは？");
  assertEqual(firstHop.trace?.route === "yearHop" && firstHop.text.includes("2017年"), true, "R22 2段の質問：「センターの曲が初めて出た年」");
  const decade = ask("1990年代に生まれた現役メンバーは？");
  assertEqual(decade.intent === "bornYearGroup" && decade.text.includes("4人"), true, "R22 生まれた年：年代で集める");
  const sameYear = askFlow(["野口衣織の誕生日は？", "同じ年に生まれたメンバーはほかに誰がいる？"]);
  assertEqual(sameYear[1].intent === "bornYearGroup" && sameYear[1].text.includes("佐々木舞香") && !(sameYear[1].answerMemberIds ?? []).includes("noguchi-iori"), true, "R22 生まれた年：話題の人と同じ年（本人は除く）");
  const after = ask("絶対アイドル辞めないでよりあとに発売された表題曲をすべて");
  assertEqual(after.intent === "tracksFiltered" && after.text.includes("とくべチュ、して") && !after.text.includes("呪って呪って」・"), true, "R22 前後：基準の曲よりあとに出た表題曲");
  const pair = askFlow(["絶対アイドル辞めないでのセンターは？", "その曲と恋人以上、好き未満は、どっちが先に出た？"]);
  assertEqual(pair[1].intent === "compareTwo" && pair[1].text.includes("絶対アイドル辞めないで") && !pair[1].text.includes("佐々木舞香"), true, "R22 指す言葉と曲名：2曲を比べる（前の人を足さない）");
  const early = askFlow(["さいとうさんがセンターをやった表題曲を知りたい", "なぎさちゃんのほう", "その2曲、リリースが早かったのはどっち？", "早いほうの曲は何枚目のシングルの表題曲？"]);
  assertEqual(early[3].text.includes("6枚目"), true, "R22 選ぶ：2曲を比べたあとの「早いほうの曲」");
  const title = ask("あの子コンプレックスの発売日は？");
  assertEqual(title.text.includes("2022年5月25日"), true, "R22 指す言葉：曲名の「あの子」を人を指す言葉にしない");
  assertEqual(ask("ナツマトペが初めてセトリに出てくるのはどのライブ？").intent, "songPerformances", "R22 言い換え：セトリに初めて出てくる");
  assertEqual(ask("ROCK IN JAPAN 2026に出たとき、1曲目のあとに続けて歌ったのは？").text.includes("恋、はじめました。"), true, "R22 言い換え：1曲目のあと→2曲目");
  assertEqual(canonicalizeQuestion("20thシングルから21stシングルの発売まで何日空いた？"), null, "R22 言い換え：2つの日の間は「あと何日」にしない");
  assertEqual(ask("まいかちゃんって好きな人いるのかな").status, "refuse", "R22 断る：私生活の推測");
  const days = askFlow(["6周年のライブはどこでやったの？", "そのライブは何日間あった？", "そのライブの1日目は何月何日？"]);
  assertEqual(days[1].intent === "showDays" && days[1].text.includes("2日間"), true, "R22 公演の日：何日間あった");
  assertEqual(days[2].intent === "showDays" && days[2].text.includes("2023年10月18日"), true, "R22 公演の日：1日目は何月何日");
  const firstDay = ask("名古屋ドームの2日目は何曜日？");
  assertEqual(firstDay.text.includes("2月25日") && !firstDay.text.startsWith("2027年2月24日"), true, "R22 予定の日：続いた日の予定から2日目を選ぶ");
}

// ---- 報告用にコピーの文 ----
function runReportTextTests() {
  const answer = { ...ask("劇薬中毒のセンターは？"), question: "劇薬中毒のセンターは？" };
  const text = buildQaReportText(answer);
  assertEqual(text.includes("質問：劇薬中毒のセンターは？") && text.includes("答え：") && text.includes("答えの種類："), true, "R22 報告用：質問・答え・答えの種類が入る");
  assertEqual(text.split("\n").length <= 9, true, "R22 報告用：短い要約（会話の履歴は入れない）");
  assertEqual(buildQaReportText(null), "", "R22 報告用：答えが無ければ空");
}

// ---- 速さ（新しい部品で遅くならない） ----
function runSpeedTests() {
  const started = performance.now();
  for (let index = 0; index < 5; index += 1) {
    askFlow(["話を変えて、ナツマトペのMVはいつ公開された？", "その曲のセンターは？"]);
  }
  assertEqual(performance.now() - started < 2000, true, "R22 速さ：切り替えと MV の質問 10問が 2 秒以内");
}

export async function runQaR22Tests() {
  console.log("\n=== 質問AI R22（話題の切り替え・MV の公開日・曲の集合・ほかの曲・報告用にコピー） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runTopicShiftTests();
    runMvTests();
    runSetAndCompareTests();
    runCascadeAndHopTests();
    runReportTextTests();
    runSpeedTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}
