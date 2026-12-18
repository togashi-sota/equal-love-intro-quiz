// 【v457 qa7】質問AI：好きな食べ物（公式の一次情報だけ）と、作詞・作曲・振付・声の出演・雑誌・公式 SNS・ソロ活動の自然な聞き方のテスト
//   ・好きな食べ物：公式ブログ・本人の公式 YouTube など、公式の場での本人の発言だけを登録（報道記事だけのものは入れない）。
//     1人ずつ・全員・食べ物から人。いつの発言かを必ず添える。
//   ・MV 監督（曲のデータのクレジットに記載がある曲）、グループの曲の作詞（通常は指原莉乃）
//   ・TikTok の登録がある人だけを答える、プロデューサーの公式アカウント、ひらがなの名の読み（文の頭の「りさの」）
//   ・雑誌の略し方（週プレ など）、フェスの略し方でソロステージ（TIF）、声の出演の人数・役名、今のラジオ
// 質問は開発担当が作った言い方（評価の問題文 unseen は入れていない）。期待の名前は、データと公式のページで確かめたもの。
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { magazineNameIn } from "../js/qaWorkAsk.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-18";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

function runFavoriteFoodDataTests() {
  const entries = MEMBER_PROFILES.filter((profile) => profile.favoriteFoods);
  // 公式の一次情報だけ：sourceType は official、出典の URL・発言の日・確かめた日がそろっている
  const bad = entries.filter((profile) => {
    const field = profile.favoriteFoods;
    return field.sourceType !== "official" || !field.items?.length || !field.sourceUrls?.length || !/^\d{4}-\d{2}-\d{2}$/.test(field.asOf ?? "") || !field.asOfNote || !field.lastVerifiedDate;
  }).map((profile) => profile.memberId);
  assertEqual(bad, [], "好きな食べ物：全部が公式（出典・発言の日・確かめた日つき）");
  // 報道だけの出典（モデルプレスなど）を入れない
  const press = entries.filter((profile) => profile.favoriteFoods.sourceUrls.some((url) => /mdpr\.jp|natalie\.mu|oricon|wikipedia/.test(url))).map((profile) => profile.memberId);
  assertEqual(press, [], "好きな食べ物：報道・Wikipedia の出典は使わない");
  assertEqual(entries.map((profile) => profile.memberId).sort(), ["noguchi-iori", "oba-hana", "otani-emiri", "otoshima-risa", "saito-kiara", "takamatsu-hitomi"], "好きな食べ物：v457 で確かめた6人");
}

function runFavoriteFoodAskTests() {
  const one = ask("えみりんの好物を知りたい");
  assertEqual([one.status, one.text.includes("二郎系ラーメン"), one.text.includes("2022年1月4日"), one.text.includes("今も同じとは限りません")], [QA_STATUS.ANSWER, true, true, true], "好きな食べ物：1人（時点つき）");
  const verb = ask("髙松瞳は何を食べるのが好き？");
  assertEqual([verb.intent, verb.text.includes("アイス")], ["member_favoriteFoods", true], "好きな食べ物：「何を食べるのが好き」の言い方");
  const none = ask("山本杏奈は何食べるのが好きなの？");
  assertEqual([none.status, none.intent, textOf(none).includes("報道記事だけのものは登録していません")], [QA_STATUS.NOT_FOUND, "member_favoriteFoods", true], "好きな食べ物：登録の無い人は登録の範囲を言う（切れ端を出さない）");
  const all = ask("メンバー全員の好きな食べ物は？");
  assertEqual([all.intent, all.text.includes("6人"), textOf(all).includes("登録なし：")], ["favoriteFoodsAll", true, true], "好きな食べ物：全員（登録の無い人は名前だけ）");
  const byFood = ask("チョコミントが好きなのは誰？");
  assertEqual([byFood.intent, byFood.answerMemberIds], ["favoriteFoodsAll", ["oba-hana"]], "好きな食べ物：食べ物から人");
}

function runCreditAndMvTests() {
  const mv = ask("ウィークエンドシトロンのMVを監督したのは誰？");
  assertEqual([mv.status, mv.intent, mv.text.includes("峯岸みなみ")], [QA_STATUS.ANSWER, "mvStaff", true], "MV 監督：曲のデータのクレジットで答える");
  const noMv = ask("ズルいよ ズルいねのMV監督は？");
  assertEqual([noMv.status, noMv.intent], [QA_STATUS.NOT_FOUND, "mvStaff"], "MV 監督：記載の無い曲は登録なし");
  const group = ask("＝LOVEの歌の作詞は誰がしてる？");
  assertEqual([group.status, group.text.includes("指原莉乃"), textOf(group).includes("ズッ友案件")], [QA_STATUS.ANSWER, true, true], "作詞：グループの曲（通常は指原莉乃と、違う曲）");
  const person = ask("HoneyWorksが作曲した曲は？");
  assertEqual([person.status, person.text.includes("アイカツハッピーエンド")], [QA_STATUS.ANSWER, true], "作曲：クレジットの名前から曲（今までどおり）");
}

function runSnsTests() {
  const tiktok = ask("TikTokのアカウントがあるメンバー");
  assertEqual([tiktok.status, tiktok.answerMemberIds?.includes("sasaki-maika"), tiktok.text.includes("登録なし")], [QA_STATUS.ANSWER, false, true], "TikTok：登録がある人だけを名前で答える");
  const producer = ask("さっしーのXのアカウント");
  assertEqual([producer.intent, producer.text.includes("345__chan")], ["producerSns", true], "プロデューサーの公式アカウント");
  const risa = ask("りさのインスタ教えて");
  assertEqual([risa.intent, risa.text.includes("音嶋莉沙")], ["memberSns", true], "ひらがなの名の読み：文の頭の「りさの」");
  const annaWord = ask("あんなの曲ある？");
  assertEqual((annaWord.answerMemberIds ?? []).includes("yamamoto-anna"), false, "「あんなの」はふつうの言葉（人にしない）");
}

function runMagazineSoloVoiceTests() {
  assertEqual([magazineNameIn("週プレに載った"), magazineNameIn("週プレ"), magazineNameIn("ヤンマガの表紙")], ["週刊プレイボーイ", null, "週刊ヤングマガジン"], "雑誌の略し方（雑誌の言葉があるときだけ）");
  const cover = ask("週プレで表紙になったメンバー");
  assertEqual([cover.intent, cover.text.includes("週刊プレイボーイ")], ["magazineCovers", true], "雑誌の略し方で表紙");
  const tif = ask("TIFにソロで出たメンバーは？");
  assertEqual([tif.intent, tif.answerMemberIds, (tif.details ?? []).some((line) => /TOKYO IDOL FESTIVAL/.test(line)), (tif.details ?? []).some((line) => /さいたま市文化センター/.test(line))], ["soloEvents", ["morohashi-sana"], true, false], "フェスの略し方でソロステージだけ");
  const count = ask("声優をやったことがあるメンバーって何人？");
  assertEqual([count.intent, count.text.includes("10人")], ["voiceExperience", true], "声の出演：人数");
  const role = ask("瞳がアニメで演じた役名を教えて");
  assertEqual([role.status, textOf(role).includes("静香")], [QA_STATUS.ANSWER, true], "声の出演：役名（1行ずつの役名で足りる）");
  const radio = ask("ラジオのレギュラーを持ってるメンバー");
  assertEqual([radio.intent, radio.text.includes("ラジオ"), textOf(radio).includes("プロ野球ニュース")], ["regulars", true, false], "今のラジオ（テレビのレギュラーを出さない）");
}

export function runQaPersonalV457Tests() {
  console.log("--- 質問AI v457 qa7：好きな食べ物（公式）・作詞/MV・SNS・雑誌・ソロ・声 ---");
  runFavoriteFoodDataTests();
  runFavoriteFoodAskTests();
  runCreditAndMvTests();
  runSnsTests();
  runMagazineSoloVoiceTests();
}
