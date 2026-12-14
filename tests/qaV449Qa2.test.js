// 【v449 qa2】年齢・身長・センター曲数の会話の続き、同じ順位の見せ方、卒業メンバーのプロフィール、活動休止と歌唱の参加の言い方のテスト
// （2026-12-14 本人の指示 1・3）。
//   ・同じ順位は同じ数字だけ（「タイ」の札を出さない。読み上げには「同じ順位」）
//   ・前の質問の対象（卒業込み・今のメンバー・「その中で」の絞り込み）と条件を、平均・一番・逆の順・人数で引き継ぐ
//   ・値が確認できない人がいるとき「12人のうち身長が確認できた11人」と全体の人数と確認できた人数を出す
//   ・センター曲数のランキングのあとの「平均は？」「逆の順は？」「卒業メンバーも含めて」「今のメンバーだけで」、センター曲の一覧のあとの「単独だけ」
//   ・佐竹のん乃の身長・出身地、齊藤なぎさの血液型（旧公式サイトの個人ページ。Web Archive）
//   ・ユニット曲の歌唱メンバーでないこと（選ばれていない）と、活動休止で作品に参加していないことを分けて答える。理由は記録にあることだけ
// 期待する数・名前は、データを人が数えたもの（計算の処理から作らない）。日付は 2026-12-14 に固定。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { renderQaDisplay } from "../js/qaDisplayView.js";
import { MEMBERS } from "../js/data/members.js";
import { describeSongParticipation, songsMemberDidNotSing } from "../js/songParticipation.js";
import { SONGS } from "../js/data/songs.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
const talk = (questions) => {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
};
const last = (questions) => talk(questions).at(-1);
const member = (id) => MEMBERS.find((entry) => entry.id === id);

function runProfileTests() {
  const satake = member("satake-nonno");
  const nagisa = member("saito-nagisa");
  assertEqual([satake.heightCm, satake.birthplace, nagisa.bloodType], [159, "群馬県", "AB型"], "v449 データ：旧公式サイトの個人ページ（在籍中の最後の保存）の値");
  assertEqual([satake.profileSource.urls.some((url) => url.includes("web.archive.org") && url.includes("equal-love.jp/feature/satake_nonno")), nagisa.profileSource.urls.some((url) => url.includes("web.archive.org") && url.includes("equal-love.jp/feature/saito_nagisa"))], [true, true], "v449 データ：出典（Web Archive の公式ページ）を持つ");
  assertEqual(last(["佐竹のん乃の身長は？"]).text.includes("159cm"), true, "v449 答え：佐竹のん乃の身長");
  assertEqual(last(["のんのの出身地どこだっけ"]).text.includes("群馬県"), true, "v449 答え：佐竹のん乃の出身地");
  assertEqual(last(["齊藤なぎさの血液型は？"]).text.includes("AB型"), true, "v449 答え：齊藤なぎさの血液型");
}

function runTieTests() {
  const answer = last(["身長順に並べて"]);
  const node = renderQaDisplay(answer.display);
  const labels = [...node.querySelectorAll(".qa-display-rank")].map((el) => el.textContent);
  assertEqual(labels.slice(0, 6), ["1位", "2位", "3位", "3位", "5位", "5位"], "v449 同じ順位：同じ数字だけ（3位・3位・5位・5位）");
  assertEqual([node.textContent.includes("タイ"), node.querySelectorAll(".qa-display-tie").length], [false, 0], "v449 同じ順位：「タイ」の札を出さない");
  assertEqual(node.querySelectorAll(".qa-display-rank")[2].getAttribute("aria-label"), "3位（同じ順位）", "v449 同じ順位：読み上げには「同じ順位」を残す");
}

function runCarryTests() {
  // 卒業込みの身長順 → 平均は？：卒業込みのまま（12人）
  const grad = talk(["卒業メンバーも含めて身長順に並べて", "平均は？"]);
  assertEqual([grad[1].intent, grad[1].text.includes("12人"), grad[1].display.rows[0].values.count], ["memberMetricAvg", true, "12人"], "v449 引き継ぎ：卒業込みの身長順→平均は？で卒業込みを維持");
  // 値が確認できない人がいるとき（試験のため佐竹のん乃の身長を一時的に外す）：「12人のうち身長が確認できた11人」
  const satake = member("satake-nonno");
  const saved = satake.heightCm;
  try {
    satake.heightCm = null;
    const missing = talk(["卒業メンバーも含めて身長順に並べて", "平均は？"]);
    assertEqual(/12人のうち身長が確認できた11人を背の高い順/.test(missing[0].text), true, "v449 確認できた人数：身長順の文に「12人のうち身長が確認できた11人」");
    assertEqual([/12人のうち身長が確認できた11人の平均は/.test(missing[1].text), missing[1].display.rows[0].values.count, /佐竹のん乃.*平均に入れていません/.test(missing[1].display.note ?? "")], [true, "11人", true], "v449 確認できた人数：平均は確認できた11人で割り、そう書く");
    assertEqual(/身長が確認できた11人の身長の平均/.test(missing[1].text), false, "v449 確認できた人数：「身長」を重ねない");
  } finally {
    satake.heightCm = saved;
  }
  // 卒業込みの年齢順 → 平均は？ → 逆の順は？（平均のあとの逆は、同じ対象を逆の向きに並べる）
  const age = talk(["卒業メンバーも含めて年齢順に並べて", "平均は？", "逆の順は？"]);
  assertEqual([age[1].intent, /12人の平均年齢は26\.3歳/.test(age[1].text)], ["memberMetricAvgAge", true], "v449 引き継ぎ：卒業込みの年齢順→平均は？（12人・26.3歳）");
  assertEqual([age[2].intent, age[2].display.rows[0].name, age[2].display.rows.length], ["memberMetricOrder", "齋藤樹愛羅", 12], "v449 引き継ぎ：平均のあとの逆の順は、卒業込みの年齢の低い順");
  // 身長順 → その中で160cm以上は？ → 平均は？／一番年上は？（絞り込みを引き継ぐ）
  const filtered = talk(["身長順に並べて", "その中で160cm以上は？", "平均は？"]);
  assertEqual([/160cm以上の4人の身長の平均は161cm/.test(filtered[2].text)], [true], "v449 引き継ぎ：その中で160cm以上→平均は？（4人・161cm）");
  const older = talk(["身長順に並べて", "その中で160cm以上は？", "その中で一番年上は？", "一番年上は？"]);
  assertEqual([older[2].answerMemberId ?? older[2].answerMemberIds?.[0], older[3].answerMemberId ?? older[3].answerMemberIds?.[0]], ["otoshima-risa", "morohashi-sana"], "v449 引き継ぎ：「その中で」と言えば4人の中（音嶋莉沙）、言わなければ全体（諸橋沙夏。v447 の決まり）");
  // 項目の言葉がある短い続き（「平均年齢は？」「一番年下は？」）も、前の対象を引き継ぐ
  const upcoming = talk(["卒業メンバーも含めて誕生日が近い順は？", "平均年齢は？"]);
  assertEqual(/卒業したメンバーも含めた全員12人の平均年齢/.test(upcoming[1].text), true, "v449 引き継ぎ：卒業込みの誕生日が近い順→平均年齢は？も卒業込み");
  const youngest = talk(["卒業メンバーも含めて年齢順", "一番年下は？", "身長の平均は？"]);
  assertEqual([/卒業したメンバーも含めた全員で一番年下/.test(youngest[1].text), /卒業したメンバーも含めた全員12人の身長の平均/.test(youngest[2].text)], [true, true], "v449 引き継ぎ：卒業込みの年齢順→一番年下は？→身長の平均は？");
  // 今のメンバーの話のあとはそのまま今のメンバー（引き継ぎで広げない）
  const active = talk(["年齢順", "一番年下は？"]);
  assertEqual(/今のメンバーで一番年下/.test(active[1].text), true, "v449 引き継ぎ：今のメンバーの年齢順→一番年下は？は今のメンバー");
  // 卒業込みのあと「今のメンバーだけで」
  const back = talk(["卒業メンバーも含めて身長順", "今のメンバーだけで", "平均は？"]);
  assertEqual([back[1].display.rows.length, /今のメンバー10人の身長の平均は157\.8cm/.test(back[2].text)], [10, true], "v449 引き継ぎ：卒業込み→今のメンバーだけで→平均は？");
}

function runCenterCarryTests() {
  const chain = talk(["センター曲が多い順に並べて", "逆の順は？", "卒業メンバーも含めて", "平均は？", "今のメンバーだけで"]);
  assertEqual([chain[1].intent, /いちばん少ないのは、瀧脇笙古（2曲）/.test(chain[1].text), /今のメンバー10人/.test(chain[1].text)], ["centerFactsRanking", true, true], "v449 センター曲数：逆の順は少ない順（今のメンバー）");
  assertEqual([chain[2].intent, /卒業メンバーを含む12人/.test(chain[2].text), /いちばん少ない/.test(chain[2].text)], ["centerFactsRanking", true, true], "v449 センター曲数：少ない順のあとの卒業メンバーも含めて（向きを保つ）");
  assertEqual([chain[3].intent, /卒業メンバーを含む12人のセンターの曲数の平均は6\.5曲/.test(chain[3].text)], ["centerFactsAverage", true], "v449 センター曲数：平均は？（卒業込み 78曲÷12人）");
  assertEqual([chain[4].intent, /今のメンバー10人のセンターの曲数の平均は7\.2曲/.test(chain[4].text)], ["centerFactsAverage", true], "v449 センター曲数：今のメンバーだけで（72曲÷10人）");
  const solo = talk(["卒業メンバーも含めて単独センターが多い順は？", "平均は？"]);
  assertEqual(/卒業メンバーを含む12人の単独センターの曲数の平均は4\.5曲/.test(solo[1].text), true, "v449 センター曲数：単独センターの数え方も引き継ぐ");
  // 衣織のセンター曲 → 単独だけ → 何曲？
  const iori = talk(["衣織のセンター曲は？", "単独だけ", "何曲？"]);
  assertEqual([iori[1].status, /単独センター/.test(iori[1].text), /9曲/.test(iori[2].text)], ["answer", true, true], "v449 センター曲：単独だけ→何曲？（9曲）");
  const w = talk(["衣織のセンター曲は？", "Wだけ"]);
  assertEqual([w[1].status, /6件/.test(w[1].text)], ["answer", true], "v449 センター曲：Wだけ（6曲）");
  const notW = last(["衣織のセンター曲は？", "Wセンターを除いて"]);
  assertEqual(/センターが1人）・センターが1人/.test(notW.text), false, "v449 センター曲：絞り込みの説明を重ねない");
}

function runParticipationTests() {
  // ユニット曲の歌唱メンバーでない（活動休止とは関係ない）
  const notUnit = last(["野口衣織はSweetest girlに参加してる？"]);
  assertEqual([notUnit.intent, /5人のユニット曲で、野口衣織は歌唱メンバーではありません/.test(notUnit.text), /活動休止/.test(notUnit.text)], ["historySongMember", true, false], "v449 参加：ユニット曲に入っていない人には休止のことを書かない");
  const inUnit = last(["野口衣織は推しのいる世界を歌ってる？"]);
  assertEqual(/はい。「推しのいる世界」は6人のユニット曲で、野口衣織は歌唱メンバーです/.test(inUnit.text), true, "v449 参加：ユニット曲の歌唱メンバー");
  const solo = last(["瀧脇笙古はMy Voice Is For Youを歌ってる？"]);
  assertEqual(/諸橋沙夏のソロ曲で、瀧脇笙古は歌っていません/.test(solo.text), true, "v449 参加：ソロ曲");
  // 活動休止で作品自体に参加していない人（6th。公式の発表）は、「選ばれていない」と書かず作品に参加していないと答える
  const hiatusUnit = last(["髙松瞳はSweetest girlに参加してる？"]);
  assertEqual(/活動休止中で、6thシングル自体に参加していません（公式の発表）/.test(hiatusUnit.text), true, "v449 参加：休止中のユニット曲は、作品自体に不参加（公式）と書く");
  const why = last(["Sweetest girlに瞳がいないのはなぜ？"]);
  assertEqual([why.status, /6thシングル自体に参加していません/.test(why.text)], ["answer", true], "v449 参加：「なぜ」にも記録にある事実だけで答える");
  const whyUnit = last(["Sweetest girlに野口衣織がいないのはなぜ？"]);
  assertEqual([whyUnit.status, /歌唱メンバーではありません/.test(whyUnit.text), (whyUnit.notes ?? []).some((line) => /選ばれ方の理由は、公式に説明された記録が無いため答えません/.test(line))], ["answer", true, true], "v449 参加：選ばれ方の理由は作らない");
  // 休止中に発売されたというだけで不参加にしない（記録のある曲だけ。推定は「推定」）
  const releasedDuring = SONGS.filter((song) => song.releaseDate >= "2019-09-13" && song.releaseDate < "2020-09-06");
  const myVoice = releasedDuring.find((song) => song.id === "my-voice-is-for-you") ?? SONGS.find((song) => /My Voice Is For You/.test(song.title));
  assertEqual(describeSongParticipation(myVoice).absent.length, 0, "v449 参加：休止中に発売されたソロ曲を、休止を理由に不参加にしない");
  assertEqual(songsMemberDidNotSing("takamatsu-hitomi").map((song) => song.id).sort(), ["cameo", "kimi-to-watashi-no-uta", "zurui-yo-zurui-ne"], "v449 参加：髙松瞳の不参加は記録のある3曲だけ（ユニット曲は入れない）");
  const cameo = last(["髙松瞳はCAMEOを歌ってる？"]);
  assertEqual(/参加していないとみられます（推定）/.test(cameo.text), true, "v449 参加：公式の不参加の発表が無い曲は推定と書く");
}

function runReasonTests() {
  const stepDown = last(["髙松瞳はなぜセンターを降りたの？"]);
  assertEqual([stepDown.intent, /もっと上を目指せるのではと考え/.test(stepDown.text), /後悔していない/.test(stepDown.text)], ["historyCenterStepDown", true, true], "v449 理由：センターを降りた理由は本人の発言の要約から");
  const takeover = last(["佐々木舞香がセンターになったのはなぜ？"]);
  assertEqual(/佐々木舞香は、指原莉乃が歌詞を書いている段階で/.test(takeover.text), true, "v449 理由：佐々木舞香の発言も添える");
  const hiatus = last(["髙松瞳はなぜ活動休止したの？"]);
  assertEqual([hiatus.intent, /公式の発表では「体調不良が続いており、療養が必要」/.test(hiatus.text), /詳しい事情は公表されていません/.test(hiatus.text)], ["historyHiatus", true, true], "v449 理由：休止の理由は公式の発表の説明だけ");
  const twice = last(["佐々木舞香が休止した理由は？"]);
  assertEqual([/2018年の活動休止の理由は/.test(twice.text), /2024年の休養の理由は/.test(twice.text)], [true, true], "v449 理由：2回の休止はそれぞれの発表の説明");
}

function runSpokenCorrectionTests() {
  const answer = last(["歌詞クイズで4択じゃなくて自分で曲名を探して答えたい"]);
  assertEqual([answer.status, /歌詞クイズ/.test(answer.text), /全曲検索/.test(answer.text)], ["answer", true, true], "v449 言い直し：「歌詞クイズで4択じゃなくて〜」は歌詞クイズの答え方を案内");
}

export function runQaV449Qa2Tests() {
  runProfileTests();
  runTieTests();
  runCarryTests();
  runCenterCarryTests();
  runParticipationTests();
  runReasonTests();
  runSpokenCorrectionTests();
}
