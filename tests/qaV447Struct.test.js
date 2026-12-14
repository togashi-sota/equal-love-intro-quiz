// 【2026-12-14 v447 struct 新設】質問AI：質問を共通の要素に分ける（js/qaQuestionStruct.js）・メンバーの数値の項目の共通の処理（js/qaMemberMetric.js）・
// 答えの形のデータ display（js/qaAnswerDisplay.js、COMMON_RULES §8）のテスト。
// 1) 本人の §7 の例（そのまま）
// 2) 言い方を変えた別の例（例の丸暗記ではないことを確かめる。§7 の例と同じ答えになるか）
// 3) 同じ値は同じ順位・年齢は今日の日付から計算・登録の無い値は「登録なし」として分ける
// 4) 前の答えの集合への参照（「その中で」）と、全体への新しい質問の区別・前の質問の続き（卒業メンバーも含めて／今のメンバーだけで／逆は？）
// 5) 使わない質問（ほかのグループ・CM の人たち・差・2人の比べ）
// 6) display：順＝ranking、一番＝single、平均＝single＋内訳、絞り込み＝list、比べ＝table、セトリ・予定・聖地の一覧
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { readMemberMetricFrame, answerMemberMetric } from "../js/qaMemberMetric.js";
import { readQuestionStructure } from "../js/qaQuestionStruct.js";
import { attachAnswerDisplay } from "../js/qaAnswerDisplay.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
function talk(questions, today = TODAY) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today, conversation }));
}
const one = (question, today = TODAY) => talk([question], today)[0];
const ids = (answer) => (answer.display?.rows ?? []).map((row) => row.memberId);
const textOf = (answer) => String(answer?.text ?? "");
const ranks = (answer) => (answer.display?.rows ?? []).map((row) => row.rank ?? null);
const HEIGHT_DESC = ["takamatsu-hitomi", "noguchi-iori", "oba-hana", "otoshima-risa", "takiwaki-shoko", "morohashi-sana", "sasaki-maika", "saito-kiara", "otani-emiri", "yamamoto-anna"];
const OLDER_FIRST = ["morohashi-sana", "yamamoto-anna", "otani-emiri", "otoshima-risa", "sasaki-maika", "oba-hana", "noguchi-iori", "takamatsu-hitomi", "takiwaki-shoko", "saito-kiara"];

export async function runQaV447StructTests() {
  // 1) 本人の §7 の例
  {
    const order = one("イコラブメンバーの身長順は？");
    assertEqual([order.status, order.display?.type, ids(order)], ["answer", "ranking", HEIGHT_DESC], "v447：身長順は、全員を順位つきの一覧（ranking）で答える");
    assertEqual(/^今のメンバー10人を背の高い順に並べると、1位 髙松瞳/.test(order.text), true, "v447：順を聞いたら、文も順位の一覧から始める（「一番は〜」から始めない）");
    assertEqual(order.display.rows[0].values.value, 163, "v447：順位の一覧には数値（身長）が付く");
    const followUp = talk(["イコラブメンバーの身長順は？", "その中で一番背が高いのは？"])[1];
    assertEqual([followUp.display?.type, followUp.answerMemberId, /^前の答えの10人のうち/.test(followUp.text)], ["single", "takamatsu-hitomi", true], "v447：「その中で一番背が高いのは？」は前の答えの10人の中の一番（single）");
    const examples = [
      ["メンバーを身長順に並べて", "ranking", HEIGHT_DESC],
      ["身長順教えて", "ranking", HEIGHT_DESC],
      ["背が高い順は？", "ranking", HEIGHT_DESC],
      ["身長が低い順に教えて", "ranking", HEIGHT_DESC.slice().reverse()],
      ["メンバーを年齢順に並べて", "ranking", OLDER_FIRST],
      ["年上から順番に", "ranking", OLDER_FIRST],
      ["若い順に教えて", "ranking", OLDER_FIRST.slice().reverse()],
    ];
    for (const [question, type, order10] of examples) {
      const answer = one(question);
      // 同じ順位の中の並び（158cm の2人など）は向きで入れかわるので、順位の値と人の集まりで比べる
      assertEqual([answer.status, answer.display?.type, ids(answer).length], ["answer", type, 10], `v447：§7「${question}」は10人の ranking`);
      assertEqual(ids(answer)[0], order10[0], `v447：§7「${question}」の1位`);
      assertEqual(ids(answer).at(-1), order10.at(-1), `v447：§7「${question}」の最後`);
    }
    const tallest = one("一番背が高いのは？");
    assertEqual([tallest.display?.type, tallest.answerMemberId], ["single", "takamatsu-hitomi"], "v447：一番背が高いのは？＝single");
    assertEqual(tallest.display.breakdown?.type, "ranking", "v447：一番の答えでも、全員の順位を開ける（breakdown）");
    const youngest = one("最年少は？");
    assertEqual([youngest.display?.type, youngest.answerMemberId], ["single", "saito-kiara"], "v447：最年少は？＝single（齋藤樹愛羅）");
    const birthday = one("誕生日順にして");
    assertEqual([birthday.display?.type, ids(birthday)[0], ids(birthday).at(-1)], ["ranking", "takamatsu-hitomi", "yamamoto-anna"], "v447：誕生日順は月日の順（1/19 から 11/30）。生年月日の順とは違う");
    const avgHeight = one("メンバーの平均身長は？");
    assertEqual([avgHeight.display?.type, avgHeight.display?.rows?.[0]?.name, avgHeight.display?.breakdown?.rows?.length], ["single", "157.8cm", 10], "v447：平均身長＝single＋内訳10人");
    const avgAge = one("平均年齢は？");
    assertEqual([avgAge.display?.type, /平均年齢は26\.5歳/.test(avgAge.text)], ["single", true], "v447：平均年齢（2026/12/14 の年齢で 26.5歳）");
    const over160 = one("160cm以上のメンバーは？");
    assertEqual([over160.display?.type, ids(over160)], ["list", ["takamatsu-hitomi", "noguchi-iori", "oba-hana", "otoshima-risa"]], "v447：160cm以上＝list（4人・身長つき）");
    const inside = talk(["160cm以上のメンバーは？", "その中で一番年上なのは？"])[1];
    assertEqual([inside.answerMemberId, /^前の答えの4人のうち/.test(inside.text)], ["otoshima-risa", true], "v447：「その中で一番年上」は前の答えの4人の中（音嶋莉沙）");
  }
  // 2) 言い方を変えた別の例（自分で作った 24 例）
  {
    const variants = [
      ["背の高い順に並べてくれる？", "ranking", "takamatsu-hitomi"],
      ["身長のランキング見せて", "ranking", "takamatsu-hitomi"],
      ["ちっちゃい順に教えて", "ranking", "yamamoto-anna"],
      ["小さい順に並べると？", "ranking", "yamamoto-anna"],
      ["誰が一番ちっちゃい？", "single", "yamamoto-anna"],
      ["いちばん身長が低いのはだれ", "single", "yamamoto-anna"],
      ["一番年長なのは誰？", "single", "morohashi-sana"],
      ["最年長だれ", "single", "morohashi-sana"],
      ["年下から順番に並べて", "ranking", "saito-kiara"],
      ["年齢が低い順は？", "ranking", "saito-kiara"],
      ["お誕生日の順番は？", "ranking", "takamatsu-hitomi"],
      ["生まれた順に並べて", "ranking", "morohashi-sana"],
      ["平均の身長いくつ？", "single", null],
      ["メンバーの年齢の平均", "single", null],
      ["158センチ以上の人", "list", "takamatsu-hitomi"],
      ["155cm未満は何人？", "single", null],
      ["20代のメンバーは何人？", "single", null],
      ["背が高い順に上位3人", "ranking", "takamatsu-hitomi"],
      ["背の順で最後に来るのは？", "single", "yamamoto-anna"],
      ["今の10人を背の順に並べたら先頭に来るのは誰？", "single", "takamatsu-hitomi"],
      ["2番目に背が高いのは？", "single", "noguchi-iori"],
      ["3番目に年上なのは？", "single", "otani-emiri"],
      ["野口衣織は何番目に背が高い？", "ranking", "takamatsu-hitomi"],
      ["話を変えて、今いるメンバーで最年長は？", "single", "morohashi-sana"],
    ];
    for (const [question, type, first] of variants) {
      const answer = one(question);
      assertEqual([answer.status, answer.display?.type], ["answer", type], `v447：言い換え「${question}」の答えの形（${type}）`);
      if (first) assertEqual(ids(answer)[0], first, `v447：言い換え「${question}」の先頭`);
    }
    assertEqual(one("155cm未満は何人？").display.rows[0].name, "1人", "v447：155cm未満は1人（山本杏奈 149.5cm）");
    assertEqual(one("20代のメンバーは何人？").display.rows[0].name, "9人", "v447：20代は9人（今日の年齢）");
    const top3 = one("背が高い順に上位3人");
    assertEqual(ids(top3), ["takamatsu-hitomi", "noguchi-iori", "oba-hana", "otoshima-risa"], "v447：上位3人は、3位が同じ2人を両方入れる");
    const position = one("野口衣織は何番目に背が高い？");
    assertEqual([position.answerMemberId, /2位/.test(position.text), position.display.rows.find((row) => row.highlight)?.memberId], ["noguchi-iori", true, "noguchi-iori"], "v447：1人の順位（野口衣織は2位）。一覧でその人を目立たせる");
  }
  // 3) 同じ順位・今日の年齢・登録なし
  {
    const order = one("背が高い順は？");
    assertEqual(ranks(order), [1, 2, 3, 3, 5, 5, 7, 8, 9, 10], "v447：同じ身長は同じ順位（3位が2人なら次は5位）");
    assertEqual(order.display.rows[2].tie && order.display.rows[3].tie, true, "v447：同じ順位の行には tie の印");
    const none = one("4番目に背が高いのは？");
    assertEqual([none.status, /いません/.test(none.text)], ["answer", true], "v447：同じ順位で飛んだ番目（4番目）は「いません」と答える（推測で選ばない）");
    const ageNow = one("年齢の高い順に並べて");
    assertEqual(ageNow.display.rows[0].values.age, 30, "v447：年齢は今日（2026/12/14）から計算（諸橋沙夏 30歳）");
    const ageLater = one("年齢の高い順に並べて", "2027-08-04");
    assertEqual(ageLater.display.rows[0].values.age, 31, "v447：日付が変われば年齢も変わる（2027/8/4 は 31歳。固定の年齢を使わない）");
    // 【v448 age】年齢順は順位・タイを付けない（本人の指示 B-1）。同じ28歳の2人は生年月日の順
    assertEqual([ranks(ageNow).slice(0, 5), ageNow.display.ranked, ageNow.display.rows.slice(2, 4).map((row) => row.memberId)], [[null, null, null, null, null], false, ["otani-emiri", "otoshima-risa"]], "v448：年齢順に順位を付けない（同じ28歳は生年月日の順）");
    const all = one("卒業メンバーも含めて背の高い順に並べて");
    const missing = all.display.rows.filter((row) => row.note === "登録なし").map((row) => row.memberId);
    // 【v448 age】齊藤なぎさの身長（152cm・事務所の公式プロフィール）を登録。
    // 【v449 qa2】佐竹のん乃の身長（159cm）も旧公式サイトの個人ページ（Web Archive）で確かめて登録 → 卒業込みでも「登録なし」の人はいない
    //   （値が無い人の分け方は qaV449Qa2.test.js で、値を一時的に外して確かめる）
    assertEqual([missing.sort(), /データが未確認/.test(all.text), all.display.rows.length], [[], false, 12], "v447：卒業メンバーを含めると、全員の身長がある（推測では埋めていない。出典つき）");
    const grad = one("卒業メンバーだけの身長順");
    assertEqual([grad.status, grad.display.rows.map((row) => [row.memberId, row.rank])], ["answer", [["satake-nonno", 1], ["saito-nagisa", 2]]], "v449：卒業メンバーだけの身長順は、佐竹のん乃（159cm）・齊藤なぎさ（152cm）");
  }
  // 4) 前の答えへの参照と全体の質問・前の質問の続き
  {
    const [, insideTop, globalTop] = talk(["160cm以上のメンバーは？", "その中で一番年上なのは？", "一番年上なのは？"]);
    assertEqual([insideTop.answerMemberId, globalTop.answerMemberId], ["otoshima-risa", "morohashi-sana"], "v447：「その中で」は前の答えの中、言わなければ全体（諸橋沙夏）");
    const flow = talk(["身長順は？", "卒業メンバーも含めて", "今のメンバーだけで", "逆は？", "平均は？"]);
    assertEqual(flow.map((answer) => answer.intent), ["memberMetricOrder", "memberMetricOrder", "memberMetricOrder", "memberMetricOrder", "memberMetricAvg"], "v447：続きの言い方（卒業も含めて・今のメンバーだけ・逆・平均）は前の項目のまま");
    assertEqual([flow[1].display.rows.length, flow[2].display.rows.length, ids(flow[3])[0]], [12, 10, "yamamoto-anna"], "v447：卒業も含めると12行（2人は登録なし）、今のメンバーだけで10行、逆は低い順");
    const widen = talk(["1月が誕生日のメンバーって誰？", "そこに2月生まれも入れたら？", "3人の中で身長がいちばんあるのは"]);
    assertEqual([widen[1].intent, ids(widen[1]).length, widen[2].answerMemberId, textOf(widen[2]).startsWith("前の答えの3人のうち")], ["memberMetricFilter", 3, "takamatsu-hitomi", true], "v447：「〜も入れたら」は前の条件に足す（1月か2月生まれ3人）、「3人の中で」はその3人");
    const blood = talk(["身長160cm以上でA型のメンバーは？", "B型も入れたら？"])[1];
    assertEqual([blood.intent, (blood.display?.rows ?? []).every((row) => row.values?.value >= 160)], ["memberMetricFilter", true], "v447：血液型の条件に「B型も」を足しても、身長の条件は残る");
    const noMatch = talk(["160cm以上のメンバーは？", "5人の中で一番年上は？"])[1];
    assertEqual(noMatch.intent === "memberMetricTop" && textOf(noMatch).startsWith("今のメンバー"), false, "v447：「5人の中で」に人数の合う前の一覧が無いときは、全体の答えにすり替えない");
    // 差：両端の差・前の答えの2人の差（年齢は今日から）
    const ends = one("一番背が高い人と一番低い人の差は？");
    assertEqual([ends.intent, ends.display?.type, textOf(ends).includes("13.5cm")], ["memberMetricDiff", "table", true], "v447：両端の身長の差（髙松瞳163cmと山本杏奈149.5cm）");
    const ageEnds = one("今のメンバーで、いちばん年上と年下って何歳離れてるの？");
    assertEqual([ageEnds.intent, textOf(ageEnds).includes("8歳離れて")], ["memberMetricDiff", true], "v447：一番年上と一番年下の年齢の差（今日の年齢）");
    const pairGap = talk(["大場花菜と野口衣織の身長は？", "2人の身長は何センチ違う？"])[1];
    assertEqual([pairGap.intent, textOf(pairGap).includes("1cm")], ["memberMetricDiff", true], "v447：前の答えの2人の身長の差");
    const order2 = talk(["プロ野球の始球式で投げたことあるメンバーって誰がいたっけ", "生まれた順（お姉さんから）にしてみて"])[1];
    assertEqual([order2.intent, order2.display?.rows?.length], ["memberMetricOrder", 2], "v447：「生まれた順（お姉さんから）」は前の答えの人を年上から");
    const wrongRef = talk(["9周年のDAY1のセトリ", "その中で一番背が高いのは？"])[1];
    assertEqual(wrongRef.intent === "memberMetricTop", false, "v447：前の答えが曲の一覧のときは、メンバーの一番として答えない");
  }
  // 5) 使わない質問
  {
    for (const question of ["≠MEのメンバーで一番背が高いのは誰？", "AOKIのキャンペーンキャラの5人で一番年下は誰？", "野口衣織と佐々木舞香はどっちが背が高い？", "一番新しいシングルは？", "2024年のライブで一番多く歌った曲は？"]) {
      assertEqual(readMemberMetricFrame(question, { memberIds: [] }), null, `v447：「${question}」は数値の項目の共通の処理で答えない`);
    }
    // 【v448 age】「誕生日が近い順」は答えるようになった（次の誕生日までの日数。本人の指示 B-4）
    assertEqual(readMemberMetricFrame("誕生日が近い順に教えて", { memberIds: [] })?.op, "upcoming", "v448：「誕生日が近い順に教えて」は誕生日が近い順の一覧で答える");
    assertEqual(readMemberMetricFrame("その中で一番年上は？", { hasPrevMembers: false }), null, "v447：前の答えに人の一覧が無いときの「その中で」は答えない");
  }
  // 6) 構造化・display
  {
    const structure = readQuestionStructure("2000年生まれのメンバーを年上の順に並べて", { parsed: { memberIds: [], songIds: [], workIds: [], year: 2000 } });
    assertEqual([structure.target, structure.attribute, structure.conditions[0], structure.order?.dir, structure.set], ["member", "birthdate", "2000年生まれ", "hi", "active"], "v447：質問を対象・項目・条件・並べかえ・集合に分ける");
    const frame = readMemberMetricFrame("身長160cm以上の人を年上の順に", {});
    const answered = answerMemberMetric(frame, { today: TODAY });
    assertEqual([answered.intent, ids(answered)], ["memberMetricOrder", ["otoshima-risa", "oba-hana", "noguchi-iori", "takamatsu-hitomi"]], "v447：絞り込み＋並べかえ（160cm以上を年上の順）");
    const compare = one("野口衣織と佐々木舞香はどっちが背が高い？");
    assertEqual([compare.display?.type, compare.display?.columns?.length <= 3, compare.display?.rows?.length], ["table", true, 2], "v447：2人の比べは数値つきの表（列は3つまで）");
    const setlist = one("9周年のDAY1のセトリ");
    assertEqual([setlist.display?.type, setlist.display?.numbered, setlist.display?.rows?.[0]?.rank, setlist.display?.rows?.length], ["list", true, 1, 26], "v447：セトリは曲順つきの一覧");
    assertEqual(setlist.display.rows.find((row) => row.rank === 23)?.note, "アンコール", "v447：セトリのアンコールの区切り");
    const event = attachAnswerDisplay({ status: "answer", intent: "calendar", text: "今週の予定は1件です。", details: [], resultSet: { type: "event", label: "今週の予定", items: [{ type: "event", id: "x@2026-12-19", label: "番組A", date: "2026-12-19", memberIds: ["noguchi-iori"], time: "20:00~", url: "https://equal-love.jp/schedule/detail/1" }] } });
    assertEqual([event.display?.type, event.display?.rows?.[0]?.values?.date, event.display?.rows?.[0]?.values?.time, event.display?.rows?.[0]?.values?.members], ["list", "12月19日（土）", "20:00~", "野口衣織"], "v447：予定の一覧は日付・時間・出演者");
    const seichi = attachAnswerDisplay({ status: "answer", intent: "seichiNear", text: "千葉県の聖地は3か所です。", details: ["場所A（千葉県いすみ市）", "場所B（千葉県松戸市）"], spotIds: ["a", "b", "c"] });
    assertEqual([seichi.display?.type, seichi.display?.rows?.[1]?.name, seichi.display?.rows?.[1]?.spotId, /全部で3か所/.test(seichi.display?.note ?? "")], ["list", "場所B", "b", true], "v447：聖地の一覧は場所の名前・市区町村・詳しくへの spotId");
    const plain = one("髙松瞳の身長は？");
    assertEqual(plain.display, undefined, "v447：1つの値の答えには display を付けない（今までどおり文で描く）");
    assertEqual(typeof one("身長順は？").text, "string", "v447：display がある答えでも文（text）は残す");
  }
}
