// 【v455 qa4】質問AI：作品名の別名・表記の揺れ、出演を作品とメンバーの両方から、答えられない理由の区別のテスト（2026-12-17 本人の依頼 B）。
//   ・作品名：正式名（「。」の有無・『』の有無）・公式略称（クラ婚）・かな（くらこん・クラコン）・一部分・軽い入力ミス → 同じ作品 ID
//   ・決めつけない：同じくらい当たる作品が2つ（けものフレンズの舞台とゲーム）・「私結婚しました」は候補を出して聞き返す
//   ・作品名の中の「結婚」「嫌い」を推測の質問にしない（メンバーの結婚の質問は今までどおり断る）
//   ・作品→出演・役・何話（＝LOVE 公式スケジュール）・主題歌、メンバー→声優・舞台の経験、雑誌の掲載、スポーツの番組
//   ・答えられない理由：作品を特定できない／候補が複数／作品は分かったが未登録／その人の出演は無い／対応外（あらすじ）
// 質問は開発担当が作った言い方（評価の問題文 unseen は入れていない）。期待の名前・回は、データと公式のページを人が見て書いた。
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { findWorkMention, replaceWorkMention, workKey, WORK_ALIASES } from "../js/qaWorkTitles.js";
import { VOICE_APPEARANCES } from "../js/data/memberStageVoice.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-17";
const KURAKON = "voice-kurakon-2025";
const textOf = (answer) => [answer.text, ...(answer.details ?? []), answer.contextNote ?? ""].join("\n");
const talk = (questions) => {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
};
const last = (questions) => talk(questions).at(-1);

function runTitleTests() {
  assertEqual(workKey("クラ婚。『』！ ").key, "くら婚", "作品名：記号・空白を外し、カタカナをひらがなに");
  const same = ["クラスの大嫌いな女子と結婚することになった。の声優", "クラスの大嫌いな女子と結婚することになったの声優", "クラ婚の声優", "くら婚の声優", "クラコンの声優", "くらこんの声優", "クラスの嫌いな女子と結婚するアニメ", "結婚することになったアニメの声優", "クラスの大嫌いな女子とけっこんすることになった"]
    .map((text) => findWorkMention(text)?.work?.id ?? null);
  assertEqual(same.every((id) => id === KURAKON), true, "作品名：正式名・略称・かな・一部分・入力ミスが同じ作品 ID");
  assertEqual(WORK_ALIASES.every((alias) => alias.sourceUrl && /^https:\/\//.test(alias.sourceUrl) && alias.lastVerifiedDate), true, "別名：出典の URL と確かめた日がある");
  const mention = findWorkMention("くらこんで衣織は何役？");
  assertEqual([mention.how, replaceWorkMention("くらこんで衣織は何役？", mention)], ["alias", "『クラスの大嫌いな女子と結婚することになった。』で衣織は何役?"], "作品名：別名を正式名に置きかえる");
  // 決めつけない・関係ない言葉に当てない
  assertEqual(findWorkMention("けものフレンズに出たメンバー")?.candidates?.length, 2, "作品名：舞台とゲームの両方に当たる名前は候補（2つ）");
  assertEqual(findWorkMention("けものフレンズの舞台で樹愛羅がやった役")?.work?.id, "stage-kemono-friends-2018", "作品名：「舞台の」があれば舞台に決める");
  assertEqual(findWorkMention("けものフレンズ3の声優")?.work?.id, "voice-kemono-friends-3-2020", "作品名：長い名前（けものフレンズ3）を先に");
  assertEqual([findWorkMention("ミュージックステーションに初めて出たのは？"), findWorkMention("＝LOVEが結成されたのはいつ？"), findWorkMention("友達に誘われて東京ドーム行くことになった"), findWorkMention("私結婚しました")], [null, null, null, null], "作品名：言葉の途中（ステーション）・グループ名・言い回し（ことになった）・2文字（結婚）では当てない");
  assertEqual(findWorkMention("『けものフレンズ3』と『シャインポスト』の両方で声を担当したメンバー")?.multiple, true, "作品名：2つの作品をはっきり挙げた質問は、1つに決めない");
}

function runWorkAnswerTests() {
  const cast = last(["クラスの大嫌いな女子と結婚することになったの声優をしたのは誰"]);
  assertEqual([cast.status, cast.intent, ["野口衣織（奥山梨央役）", "齋藤樹愛羅（上園桃香役）", "髙松瞳（長谷川柚希役）"].every((word) => cast.text.includes(word))], [QA_STATUS.ANSWER, "workCast", true], "作品→出演：「。」の無い正式名でも推測の質問にしない（本人の実例）");
  const alias = last(["クラ婚の声優誰？"]);
  assertEqual([alias.intent, textOf(alias).includes("「クラ婚」は『クラスの大嫌いな女子と結婚することになった。』のこととして答えています")], ["workCast", true], "作品→出演：略称で聞いたら、どの作品として答えたかを書く");
  assertEqual(last(["くらこんで衣織は何役？"]).text.includes("「奥山梨央」役"), true, "作品→役：かなの略称＋メンバーの呼び名");
  assertEqual(last(["クラ婚で齋藤樹愛羅は何役？"]).text.includes("上園桃香"), true, "作品→役：フルネーム");
  const notCast = last(["クラ婚に笙古は出てる？"]);
  assertEqual([notCast.status, notCast.reason, textOf(notCast).includes("登録されている＝LOVE の出演")], [QA_STATUS.NOT_FOUND, "workNotCast", true], "作品→役：出ていない人は「登録に無い」と言い、出演者を案内");
  assertEqual([last(["クラ婚の主題歌は？"]).text.includes("恋人以上、好き未満"), last(["結婚することになったアニメの声優誰だっけ？"]).intent], [true, "workCast"], "作品→主題歌・一部分の名前");
  const center = last(["クラ婚の主題歌のセンターは？"]);
  assertEqual([center.status, textOf(center).includes("恋人以上、好き未満")], [QA_STATUS.ANSWER, true], "作品→主題歌の曲のこと（センター）は、曲の答え方で答える");
  const unsupported = last(["クラ婚のあらすじは？"]);
  assertEqual([unsupported.status, unsupported.reason], [QA_STATUS.NOT_FOUND, "workUnsupported"], "作品の中身（あらすじ）は対応外と言う");
  assertEqual(last(["阿波連さんで衣織は何役？"]).text.includes("新垣"), true, "作品→役：名前の頭の部分（阿波連さん）");
  assertEqual(last(["勇者パーティーの声優は？"]).text.includes("野口衣織（ハピネス役）"), true, "作品→出演：名前の頭から5文字以上");
  const kemono = last(["けものフレンズに出たメンバー"]);
  assertEqual([kemono.status, kemono.candidates.length, kemono.candidates.every((candidate) => candidate.question.includes("『"))], [QA_STATUS.CANDIDATES, 2, true], "作品：舞台とゲームのどちらか決まらないときは聞き返す（押すと正式名で聞き直す）");
  const exclude = last(["駅メモ！のショートアニメで、女生徒じゃなくて名前のある役をもらってたのは誰？"]);
  assertEqual([exclude.intent, exclude.text.includes("佐々木舞香（みろく役）"), exclude.text.includes("（女生徒役）")], ["workCast", true, false], "作品→出演：「〜じゃなくて」の役を除く");
  const union = last(["けものフレンズ3かアニメのシャインポスト、どっちかで声をやってるメンバーを全員"]);
  assertEqual([union.intent, ["佐々木舞香", "野口衣織", "大谷映美里", "齋藤樹愛羅"].every((name) => union.text.includes(name))], ["workSetOp", true], "2作品：どちらかに出たメンバー");
}

async function runEpisodeTests() {
  await loadSeedCalendarForQaTests();
  const record = VOICE_APPEARANCES.find((work) => work.id === KURAKON);
  assertEqual([record.description.includes("第1話"), record.description.includes("第10話"), record.links.some((link) => link.url.endsWith("/9539")), record.lastVerifiedDate], [true, true, true, "2026-12-17"], "データ：クラ婚の出演回（公式 SCHEDULE 9533・9538・9539）");
  const [first, episodes] = talk(["クラ婚の声優は？", "その3人は何話に出演した？"]);
  assertEqual([first.intent, episodes.intent, ["第1話（2025年1月3日放送）", "第4話（2025年1月24日放送）", "第10話（2025年3月7日放送）"].every((word) => episodes.text.includes(word)), textOf(episodes).includes("前の質問の続き")], ["workCast", "workEpisodes", true, true], "会話の続き：「その3人は何話？」は前の作品の放送回");
  const [, theme] = talk(["クラ婚の声優は？", "主題歌は？"]);
  assertEqual(theme.text.includes("恋人以上、好き未満"), true, "会話の続き：「主題歌は？」は前の作品の主題歌");
  assertEqual(last(["クラ婚の第10話はいつ？"]).text.includes("2025年3月7日"), true, "作品→放送回の日");
}

function runSpeculationTests() {
  const marriage = last(["私結婚しました"]);
  assertEqual([marriage.status, marriage.intent, marriage.candidates.length, textOf(marriage).includes("推測や好み")], [QA_STATUS.CANDIDATES, "workClarify", 1, false], "推測：作品名の中の言葉だけなら断らず、作品か聞き返す（決めつけない）");
  assertEqual([last(["結婚したメンバーはいる？"]).intent, last(["誰と結婚すると思う？"]).intent], ["speculation", "speculation"], "推測：メンバーの結婚・予想は今までどおり答えない");
  const unknownWork = last(["あのアニメの声優は？"]);
  assertEqual([unknownWork.status, unknownWork.reason, textOf(unknownWork).includes("作品の名前")], [QA_STATUS.UNKNOWN, "workUnidentified", true], "作品を特定できないときは、作品名を入れて聞き直す案内");
  // 役名 → 演じたメンバー
  const roleOwner = last(["長谷川柚希の声優は？"]);
  assertEqual([roleOwner.intent, roleOwner.text.includes("髙松瞳")], ["workRoleOwner", true], "役名から演じたメンバー");
  // 「出演してる」「役名を全部」などの言い方・空白で区切った「主題歌」の条件・作品名の頭をかなで書いた形
  const castWords = last(["大嫌いな女子と結婚のアニメにイコラブは出演してる？"]);
  assertEqual([castWords.intent, castWords.text.includes("髙松瞳")], ["workCast", true], "作品の一部分＋「イコラブは出演してる？」");
  assertEqual(last(["クラ婚に出演したメンバーの役名を全部教えて"]).intent, "workCast", "「役名を全部」：メンバーの属性ではなく、作品の出演と役名");
  assertEqual(last(["クラスの大嫌いな女子と結婚 タイアップ曲"]).intent, "workTheme", "空白で区切った主題歌の質問を、条件の確かめで止めない");
  const kanaHead = findWorkMention("ゆうしゃパーティーにかわいい子がいたので告白してみたに出たのは？");
  assertEqual(replaceWorkMention("ゆうしゃパーティーにかわいい子がいたので告白してみたに出たのは？", kanaHead).startsWith("『勇者パーティー"), true, "作品名の頭の漢字をかなで書いた部分も置きかえる");
}

function runMemberSideTests() {
  const voice = last(["イコラブで声優経験があるメンバーは？"]);
  assertEqual([voice.intent, ["野口衣織", "齋藤樹愛羅", "髙松瞳", "佐々木舞香", "瀧脇笙古"].every((name) => voice.text.includes(name))], ["voiceExperience", true], "メンバー→声優の経験：出演の記録から（文の検索ではない）");
  const reading = last(["朗読劇に出たことがあるメンバーは？"]);
  assertEqual([reading.intent, reading.text.includes("諸橋沙夏"), reading.text.includes("大場花菜"), reading.text.includes("佐々木舞香")], ["stageExperience", true, true, false], "メンバー→舞台の経験：種類（朗読劇）で絞る");
  const stages = last(["メンバーが出演した舞台は？"]);
  assertEqual([stages.intent, textOf(stages).includes("脳漿炸裂ガール"), textOf(stages).includes("フルーツバスケット")], ["stageWorks", true, true], "メンバー→舞台の一覧");
  assertEqual(last(["衣織が声優をしたアニメは？"]).text.includes("アニメの声優の出演"), true, "メンバー→アニメだけ（ゲーム・吹替を除く）");
  assertEqual(last(["さいとうさんが声を担当したアニメは？"]).intent === "voiceWorks", false, "メンバー：あいまいな名前（さいとうさん）は一覧にしない");
  const magazines = last(["衣織と舞香が一緒に掲載された雑誌は？"]);
  assertEqual([magazines.intent, magazines.text.includes("野口衣織と佐々木舞香が一緒に"), /登録上\d+冊/.test(magazines.text)], ["magazines", true, true], "雑誌：2人とも名前が出た号");
  assertEqual(last(["のんのが卒業したのっていつだっけ"]).intent === "magazines", false, "雑誌：「のって」を「載って」と読まない");
  const sport = last(["笙古が出演したスポーツ関連の番組は？"]);
  assertEqual([sport.intent, sport.text.includes("プロ野球ニュース"), textOf(sport).includes("番組名から判断")], ["sportTv", true, true], "テレビ：スポーツの番組（番組名から判断と書く）");
  assertEqual(last(["フジテレビONEの「プロ野球ニュース」でMCをしているのは？"]).intent === "sportTv", false, "テレビ：番組名を挙げた質問は、今までの答え方");
}

export async function runQaWorksV455Tests() {
  runTitleTests();
  runWorkAnswerTests();
  await runEpisodeTests();
  runSpeculationTests();
  runMemberSideTests();
}
