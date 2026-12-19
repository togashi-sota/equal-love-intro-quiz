// 【v456 qa5】質問AI：個人の情報・活動の答え方のテスト（本人の依頼 1）
//   ・好きな食べ物：公式プロフィールに項目が無い。本人の公の発言だけを、出典と「いつの発言か」と一緒に答える
//   ・作詞・振付：曲のデータのクレジットにメンバーの名前があるかで答える（無ければ「記載が無い」と、登録の範囲を言う）
//   ・ソロ公演・ソロステージ、個人の活動を種類から（モデル・ラジオ・個人の YouTube チャンネルなど）
//   ・雑誌の表紙。雑誌の名前と曲名が似ているとき（sweet と Sweetest girl）：雑誌の言葉があれば雑誌、名前だけなら聞き返す
//   ・グループの公式サイト・SNS・YouTube、メンバーのブログ
//   ・声の出演の種類を、1人ずつの配役で分ける（アニメの中のナレーション・コラボ企画のキャラクターボイス・名前の無い役）
// 質問は開発担当が作った言い方（評価の問題文 unseen は入れていない）。期待の名前は、データと公式のページで確かめたもの。
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { voiceCastKind, isMinorVoiceRole, magazineContextWins, magazineNameIn } from "../js/qaWorkAsk.js";
import { VOICE_APPEARANCES } from "../js/data/memberStageVoice.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-17";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const textOf = (answer) => [answer.text, ...(answer.details ?? []), ...(answer.candidates ?? []).map((candidate) => candidate.label)].join("\n");

function runFoodAndCreditTests() {
  const food = ask("いおりの好物は？");
  // 【v455 統合】報道の発言は外した →【v457 qa7】＝LOVE 公式ブログ（2017-12-01、本人の投稿）で確かめた「麺・肉」を登録。時点つきで答える
  assertEqual([food.status, food.text.includes("麺"), food.text.includes("2017年12月1日"), food.text.includes("今も同じとは限りません")], [QA_STATUS.ANSWER, true, true, true], "好きな食べ物：公式の発言を、いつの発言かと一緒に答える");
  // 【v458 qa8】佐々木舞香は公式ブログ（2017-12-02）の「好きな物」を登録したので、登録の無い瀧脇笙古で確かめる
  const none = ask("笙古の好きな食べ物は？");
  assertEqual([none.status, textOf(none).includes("公式サイトのプロフィールには「好きな食べ物」の項目がありません")], [QA_STATUS.NOT_FOUND, true], "好きな食べ物：登録の無い人は、公式プロフィールに項目が無いことを言う");
  const lyric = ask("作詞をしたメンバーは？");
  assertEqual([lyric.status, lyric.intent, textOf(lyric).includes("指原莉乃"), lyric.text.includes("まだ登録されていません")], [QA_STATUS.NOT_FOUND, "songCredits", true, false], "作詞：メンバーの作詞の記載は無い、と登録の範囲で言う");
  const choreo = talk(["山本杏奈が振付をした曲は？", "そのうち佐々木舞香のソロ曲は？"]);
  assertEqual([choreo[0].text.includes("僕のヒロイン"), choreo[0].resultSet?.items?.length >= 3, choreo[1].text.includes("真夜中マーメイド")], [true, true, true], "振付：メンバーの振付の曲と、続きの絞り込み");
}

function talk(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}

function runActivityTests() {
  const solo = ask("ソロライブをしたことがあるメンバーは？");
  assertEqual([solo.intent, solo.text.includes("諸橋沙夏")], ["soloEvents", true], "ソロ公演：メンバーの一覧");
  const first = ask("沙夏の初めてのソロコンサートはいつ？");
  assertEqual([first.intent, first.text.includes("2023年9月14日")], ["soloEvents", true], "ソロ公演：何回目（初めて）を1件に絞る");
  assertEqual(ask("諸橋沙夏の2ndソロコンサートで歌った曲は？").intent === "soloEvents", false, "ソロ公演：歌った曲（セトリ）は今までの答え方に任せる");
  const noSolo = ask("大場花菜のソロイベントは？");
  assertEqual([noSolo.status, noSolo.text.includes("そろ")], [QA_STATUS.NOT_FOUND, false], "ソロ公演：記録の無い人は、登録が無いと言う（ひらがなの読みを出さない）");
  const model = ask("モデルをしているメンバーは？");
  assertEqual([model.intent, model.text.includes("音嶋莉沙")], ["activityKind", true], "活動の種類：モデル");
  assertEqual(ask("さいたまの観光大使をしているのは誰？").intent === "activityKind", false, "活動の種類：場所などほかの条件が残る質問は、今までの答え方に任せる");
  assertEqual(ask("舞香が出ているYouTubeの動画は何本？").intent === "activityKind", false, "活動の種類：YouTube の出演動画は、個人チャンネルの答えにしない");
}

function runMagazineAndLinkTests() {
  assertEqual([magazineNameIn("sweetの表紙は誰？"), magazineContextWins("sweetの表紙は誰？"), magazineContextWins("Sweetest girlのセンター")], ["sweet", true, false], "雑誌：雑誌の名前と雑誌の言葉");
  const sweet = ask("sweetの表紙は誰？");
  assertEqual([sweet.intent, textOf(sweet).includes("Sweetest girl")], ["magazineCovers", false], "雑誌：表紙を聞いたら曲名と取り違えない");
  assertEqual(ask("Sweetest girlのセンターは？").text.includes("大谷映美里"), true, "雑誌：曲名そのものは曲");
  const bare = ask("sweet");
  assertEqual([bare.status, textOf(bare).includes("雑誌「sweet」"), textOf(bare).includes("曲「Sweetest girl」")], [QA_STATUS.CANDIDATES, true, true], "雑誌：名前だけなら雑誌か曲かを聞き返す");
  const covers = ask("表紙になったことがあるメンバーは？");
  assertEqual([covers.intent, /登録上\d+号/.test(covers.text)], ["magazineCovers", true], "雑誌：表紙になったメンバー");
  assertEqual(ask("美的の表紙は？").text.includes("＝LOVE（グループ）"), true, "雑誌：2文字の雑誌名は、雑誌の言葉があるときだけ");
  assertEqual(ask("美的センスがあるメンバー").intent === "magazineCovers", false, "雑誌：2文字の雑誌名を、雑誌の言葉が無い文で当てない");
  const insta = ask("イコラブの公式インスタは？");
  assertEqual([insta.intent, insta.text.includes("instagram.com/equal_love.official")], ["groupLinks", true], "公式リンク：グループの Instagram");
  const blog = ask("公式ブログはある？");
  assertEqual([blog.status, textOf(blog).includes("ameblo.jp/equal-oba")], [QA_STATUS.NOT_FOUND, true], "公式リンク：グループのブログは登録なし、メンバーのブログを案内");
  assertEqual(ask("野口衣織のインスタ").intent, "memberSns", "公式リンク：メンバーの名前があればメンバーの SNS");
}

function runVoiceKindTests() {
  const enoshima = VOICE_APPEARANCES.find((record) => /えのしまんず/.test(record.title));
  const obaCast = enoshima.casts.find((cast) => cast.memberId === "oba-hana");
  assertEqual([voiceCastKind(enoshima, obaCast), isMinorVoiceRole(obaCast)], ["ナレーション", true], "声の種類：アニメの中のナレーションはナレーション");
  const monster = VOICE_APPEARANCES.find((record) => /モンスターコレクト/.test(record.title));
  assertEqual(voiceCastKind(monster, monster.casts[0]), "キャラクターボイス", "声の種類：コラボ企画のキャラクターの声");
  const named = ask("アニメで名前のある役をしたメンバーは？");
  assertEqual([named.intent, named.text.includes("野口衣織"), named.text.includes("山本杏奈"), named.text.includes("大場花菜")], ["voiceExperience", true, false, false], "声の種類：アニメで名前のある役（女生徒・ナレーションを除く）");
  const narration = ask("ナレーションをしたメンバーは？");
  assertEqual([narration.intent, narration.text.includes("大場花菜")], ["voiceExperience", true], "声の種類：ナレーション");
  const oba = ask("大場花菜はアニメの声優をしたことある？");
  assertEqual([oba.text.includes("1件"), textOf(oba).includes("ナレーション「えのしまんず")], [true, true], "声の種類：1人の答えで、ほかの種類（ナレーション）を分けて見せる");
  const all = ask("声優をしたことがあるメンバーは？");
  assertEqual([all.text.includes("10人"), textOf(all).includes("日本語吹替：佐々木舞香・諸橋沙夏")], [true, true], "声の種類：声優経験の答えに種類ごとの内訳");
}

export async function runQaPersonalV456Tests() {
  runFoodAndCreditTests();
  runActivityTests();
  runMagazineAndLinkTests();
  runVoiceKindTests();
}
