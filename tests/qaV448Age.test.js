// 【v448 age】年齢・誕生日・プロフィールの答えのテスト（2026-12-14 本人の指示 A-2・B-1〜B-4）。
//   ・歴代12人の年齢（指示書の一覧と同じ。日付を 2026-12-14 に固定）、誕生日の当日・翌日
//   ・年齢順・生年月日順は順位・タイを付けない時系列の一覧（年上順・年下順、同じ年齢は生年月日の順）
//   ・不明な値に順位を付けない（どのランキングでも）。平均で不明を 0 にしない
//   ・誕生日が近い順（あと何日。年をまたぐ・2月29日生まれ）
//   ・関連質問（件数ではなく役立つか）と、押したときの絞り込み
// 期待する年齢・日数は、生年月日と日付から人が数えたもの（計算の処理から作らない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { nextQuestionsFor } from "../js/qaNextQuestions.js";
import { nextBirthdayOf } from "../js/qaMemberMetric.js";
import { renderQaDisplay } from "../js/qaDisplayView.js";
import { initQaScreen, openQaScreen, resetQaScreenForTest, renderQaAnswerForTest } from "../js/qaScreen.js";
import { MEMBERS } from "../js/data/members.js";
import { computeAge } from "../js/memberAge.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
const talk = (questions, today = TODAY) => {
  const conversation = createQaConversation();
  const answers = questions.map((question) => answerQuestion(question, { today, conversation }));
  return { conversation, answers, last: answers.at(-1) };
};
const one = (question, today = TODAY) => talk([question], today).last;
const NAME = new Map(MEMBERS.map((member) => [member.id, member.name]));
const rowNames = (answer) => (answer.display?.rows ?? []).map((row) => row.name);

function runDataTests() {
  const satake = MEMBERS.find((member) => member.id === "satake-nonno");
  const nagisa = MEMBERS.find((member) => member.id === "saito-nagisa");
  assertEqual([satake.birthday, nagisa.birthday], ["1998-11-06", "2003-07-06"], "v448 データ：卒業メンバーの生年月日（本人の公式ブログ・事務所の公式プロフィール）");
  assertEqual([satake.profileSource?.urls?.includes("https://ameblo.jp/equal-love/entry-12333474242.html"), nagisa.profileSource?.urls?.includes("https://www.evergreen-e.com/feature/saito_nagisa")], [true, true], "v448 データ：出典の URL を持つ");
  // 【v449 qa2】佐竹のん乃の身長・出身地、齊藤なぎさの血液型は、旧公式サイトの個人ページ（Web Archive）で確かめて登録した（qaV449Qa2.test.js）
  assertEqual([satake.heightCm, satake.birthplace, nagisa.bloodType], [159, "群馬県", "AB型"], "v448→v449 データ：旧公式サイトで確かめた値（推測で埋めていない）");
  // 2026-12-14 の年齢（指示書 B-2 の一覧）：計算した年齢をそのまま比べる（固定の年齢をデータに持たない）
  assertEqual(MEMBERS.some((member) => "age" in member), false, "v448 データ：年齢を固定の値で持たない（生年月日から計算）");
  // 誕生日の当日・翌日（佐竹のん乃 11/6、齊藤なぎさ 7/6）
  assertEqual([computeAge(satake.birthday, "2026-11-05"), computeAge(satake.birthday, "2026-11-06"), computeAge(satake.birthday, "2026-11-07")], [27, 28, 28], "v448 年齢：佐竹のん乃は誕生日の前日27歳・当日28歳・翌日28歳");
  assertEqual([computeAge(nagisa.birthday, "2026-07-05"), computeAge(nagisa.birthday, "2026-07-06"), computeAge(nagisa.birthday, "2026-07-07")], [22, 23, 23], "v448 年齢：齊藤なぎさは誕生日の前日22歳・当日23歳・翌日23歳");
}

function runAgeOrderTests() {
  // 指示書 B-2：卒業込みの年齢順（12/14）
  const expected = [["諸橋沙夏", 30], ["山本杏奈", 29], ["大谷映美里", 28], ["音嶋莉沙", 28], ["佐竹のん乃", 28], ["佐々木舞香", 26], ["大場花菜", 26], ["野口衣織", 26], ["髙松瞳", 25], ["瀧脇笙古", 25], ["齊藤なぎさ", 23], ["齋藤樹愛羅", 22]];
  const all = one("卒業メンバーも含めて年齢順に並べて");
  assertEqual(all.display.rows.map((row) => [row.name, row.values.age]), expected, "v448 年齢順：歴代12人の年齢と並び（指示書の一覧と同じ。同じ年齢は生年月日の順）");
  assertEqual([all.display.type, all.display.ranked, all.display.rows.some((row) => "rank" in row || "tie" in row)], ["ranking", false, false], "v448 年齢順：順位・タイを付けない並び（ranked: false）");
  assertEqual([/\d+位|タイ|同じ順位/.test(all.text), /\d+位|タイ|同じ順位/.test(all.display.note ?? "")], [false, false], "v448 年齢順：文・注記にも順位・タイを書かない");
  assertEqual(all.display.rows.some((row) => /卒業/.test(`${row.name}${row.note ?? ""}`)), false, "v448 年齢順：卒業込みでも、行ごとに「卒業」の札を付けない");
  assertEqual(all.display.rows[4].values.birthday, "1998年11月6日生まれ", "v448 年齢順：生年月日は「〜生まれ」で名前の下に小さく");
  // 年上順・年下順（同じ年齢の中も生年月日の順）
  const older = one("年上順に並べて");
  const younger = one("年下順に並べて");
  assertEqual([rowNames(older)[0], rowNames(older).at(-1), rowNames(younger)[0], rowNames(younger).at(-1)], ["諸橋沙夏", "齋藤樹愛羅", "齋藤樹愛羅", "諸橋沙夏"], "v448 年齢順：年上順・年下順の両方");
  assertEqual(rowNames(younger).slice(1, 3), ["瀧脇笙古", "髙松瞳"], "v448 年齢順：年下順では同じ25歳の中も若い（生年月日の遅い）順");
  assertEqual([older.display.ranked, younger.display.ranked], [false, false], "v448 年齢順：年上順・年下順も順位なし");
  // 基準日は注記に1回だけ
  const current = one("今のメンバーを年齢順に並べて");
  assertEqual((current.display.note.match(/2026年12月14日/g) ?? []).length, 1, "v448 年齢順：基準日は注記に1回だけ");
  // 誕生日の当日・翌日で並びの年齢が変わる（佐竹のん乃 11/6）
  const before = talk(["卒業メンバーも含めて年齢順に並べて"], "2026-11-05").last.display.rows.find((row) => row.name === "佐竹のん乃");
  const onDay = talk(["卒業メンバーも含めて年齢順に並べて"], "2026-11-06").last.display.rows.find((row) => row.name === "佐竹のん乃");
  const after = talk(["卒業メンバーも含めて年齢順に並べて"], "2026-11-07").last.display.rows.find((row) => row.name === "佐竹のん乃");
  assertEqual([before.values.age, onDay.values.age, after.values.age], [27, 28, 28], "v448 年齢順：誕生日の前日・当日・翌日の年齢");
  // 質問AIの1人の年齢
  assertEqual([one("佐竹のん乃は何歳？").text.includes("28歳"), one("齊藤なぎさは何歳？").text.includes("23歳")], [true, true], "v448 年齢：卒業メンバーの年齢も答える（登録なしにならない）");
}

function runUnknownTests() {
  // 【v449 qa2】佐竹のん乃の身長を登録したので、値が無い人の扱いは、試験のために身長を一時的に外して確かめる（終わったら元に戻す）
  const satake = MEMBERS.find((member) => member.id === "satake-nonno");
  const savedHeight = satake.heightCm;
  satake.heightCm = null;
  try {
    runUnknownTestsWithoutSatakeHeight();
  } finally {
    satake.heightCm = savedHeight;
  }
}
function runUnknownTestsWithoutSatakeHeight() {
  // 身長：佐竹のん乃はデータ未確認 → 順位を付けない
  const heights = one("卒業メンバーも含めて背の高い順に並べて");
  const satakeRow = heights.display.rows.find((row) => row.name === "佐竹のん乃");
  assertEqual([satakeRow && "rank" in satakeRow, heights.display.rows.filter((row) => Number.isFinite(row.rank)).length], [false, 11], "v448 不明：身長が未確認の人には順位を付けない（11人に順位）");
  assertEqual([/佐竹のん乃（\d/.test(heights.text), /データが未確認：佐竹のん乃/.test(heights.text), /1[12]位 佐竹/.test(heights.text)], [false, true, false], "v448 不明：文でも順位に入れず「データが未確認」");
  // 画面：「データ未確認」の1行。11位・12位と描かない
  const node = renderQaDisplay(heights.display);
  const ranks = [...node.querySelectorAll(".qa-display-rank")].map((rank) => rank.firstChild.textContent);
  assertEqual([ranks.length, ranks.includes("12位"), node.querySelector(".qa-display-unknown")?.textContent], [11, false, "データ未確認：佐竹のん乃"], "v448 不明：画面は順位11人＋下に「データ未確認：佐竹のん乃」");
  // 部品だけで：rank の無い行に並び順の番号を付けない
  const plain = renderQaDisplay({ type: "ranking", columns: [{ key: "h", label: "身長", unit: "cm", num: true }], rows: [{ rank: 1, name: "A", values: { h: 160 } }, { rank: 2, name: "B", values: { h: 150 } }, { name: "C", values: {}, note: "登録なし" }, { name: "D", values: {}, note: "登録なし" }] });
  assertEqual([[...plain.querySelectorAll(".qa-display-rank")].length, plain.textContent.includes("3位"), plain.textContent.includes("4位"), plain.querySelector(".qa-display-unknown")?.textContent], [2, false, false, "データ未確認：C・D"], "v448 不明：画面の部品は、値の無い行に順位を付けない（どのランキングでも）");
  // 順位を付けない並び（年齢）に値の無い人がいても、同じく下に分ける
  const timeline = renderQaDisplay({ type: "ranking", ranked: false, columns: [{ key: "age", label: "年齢", unit: "歳", num: true }, { key: "birthday", label: "生年月日", bare: true }], rows: [{ name: "A", values: { age: 30, birthday: "1996年8月3日生まれ" } }, { name: "X", values: {}, note: "登録なし" }] });
  assertEqual([timeline.querySelectorAll(".qa-display-rank").length, timeline.querySelectorAll("li").length, timeline.querySelector(".qa-display-row-note")?.textContent, timeline.querySelector(".qa-display-unknown")?.textContent], [0, 1, "1996年8月3日生まれ", "データ未確認：X"], "v448 不明：順位なしの並びは順位の列なし・生年月日は見出し無しで小さく・未確認は下に");
  // 平均：不明を 0 にしない
  const avg = talk(["卒業メンバーも含めて背の高い順に並べて", "平均は？"]).last;
  const values = MEMBERS.map((member) => member.heightCm).filter((value) => Number.isFinite(value));
  const mean = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
  assertEqual([values.length, avg.display.rows[0].name, avg.display.rows[0].values.count], [11, `${mean}cm`, "11人"], "v448 平均：身長の平均は値のある11人で割る（佐竹のん乃を 0 として数えない）");
  assertEqual([/平均に入れていません/.test(avg.display.note), /順位/.test(avg.display.note)], [true, false], "v448 平均：注記は「平均に入れていません」（平均の答えに順位の言葉を使わない）");
  const avgAge = one("歴代メンバーの平均年齢");
  const ages = MEMBERS.map((member) => computeAge(member.birthday, TODAY));
  assertEqual([avgAge.display.rows[0].name, avgAge.display.rows[0].values.count], [`${Math.round((ages.reduce((sum, value) => sum + value, 0) / ages.length) * 10) / 10}歳`, "12人"], "v448 平均：歴代12人の平均年齢");
}

function runUpcomingTests() {
  // 2026-12-14：髙松瞳 1/19 はあと36日（年をまたぐ）、齋藤樹愛羅 11/26 は過ぎたので来年＝あと347日
  const soon = one("誕生日が近い順に並べて");
  assertEqual([soon.intent, soon.display.ranked, soon.display.rows[0].name, soon.display.rows[0].values.days, soon.display.rows.at(-1).name, soon.display.rows.at(-1).values.days], ["memberBirthdayUpcoming", false, "髙松瞳", "あと36日", "山本杏奈", "あと351日"], "v448 誕生日：近い順（年をまたぐ・過ぎた誕生日は来年）");
  assertEqual(soon.display.rows.find((row) => row.name === "齋藤樹愛羅").values.days, "あと347日", "v448 誕生日：11月26日は 2026-12-14 から来年まであと347日");
  assertEqual(soon.display.rows[0].values.date, "1月19日（26歳になる）", "v448 誕生日：誕生日と、何歳になるか");
  // 当日・翌日
  const onDay = one("誕生日が近い順に並べて", "2027-01-19");
  const nextDay = one("誕生日が近い順に並べて", "2027-01-20");
  assertEqual([onDay.display.rows[0].name, onDay.display.rows[0].values.days, nextDay.display.rows.at(-1).name, nextDay.display.rows.at(-1).values.days], ["髙松瞳", "今日", "髙松瞳", "あと364日"], "v448 誕生日：当日は「今日」、翌日はいちばん遠い（あと364日）");
  // 2月29日生まれ（memberAge・カレンダーと同じ：平年は3月1日）
  assertEqual([nextBirthdayOf("2004-02-29", "2027-02-28"), nextBirthdayOf("2004-02-29", "2028-02-28"), nextBirthdayOf("2004-02-29", "2027-03-02")?.date], [{ date: "2027-03-01", days: 1, turning: 23 }, { date: "2028-02-29", days: 1, turning: 24 }, "2028-02-29"], "v448 誕生日：2月29日生まれ（平年は3月1日・うるう年は2月29日）");
  assertEqual(nextBirthdayOf("1999-12-31", "2026-12-31"), { date: "2026-12-31", days: 0, turning: 27 }, "v448 誕生日：大みそか生まれの当日は0日");
  // 卒業込み
  const withGrad = talk(["誕生日が近い順に並べて", "卒業メンバーも含めて"]).last;
  assertEqual([withGrad.display.rows.length, withGrad.display.rows.find((row) => row.name === "齊藤なぎさ")?.values.days], [12, "あと204日"], "v448 誕生日：卒業メンバーも含めると12人（齊藤なぎさ 7/6 はあと204日）");
}

function runNextQuestionTests() {
  // 10人の身長順でも、役に立つ続きの質問を出す（件数で決めない）
  const height = talk(["身長順に並べて"]);
  const next = nextQuestionsFor(height.last, height.conversation, { today: TODAY });
  assertEqual(next, ["逆の順は？", "平均は？", "その中で160cm以上は？", "卒業メンバーも含めて"], "v448 関連質問：10人の身長順 → 逆の順・平均・160cm以上・卒業も含めて");
  const press = (question) => talk(["身長順に並べて", question]).last;
  const reverse = press("逆の順は？");
  const avg = press("平均は？");
  const over = press("その中で160cm以上は？");
  const grad = press("卒業メンバーも含めて");
  assertEqual(rowNames(reverse)[0], "山本杏奈", "v448 関連質問：「逆の順は？」は背の低い順");
  assertEqual([avg.intent, avg.display.rows[0].name], ["memberMetricAvg", "157.8cm"], "v448 関連質問：「平均は？」は今のメンバー10人の平均身長");
  assertEqual((over.answerMemberIds ?? []).map((id) => NAME.get(id)).sort(), ["大場花菜", "野口衣織", "髙松瞳", "音嶋莉沙"].sort(), "v448 関連質問：「その中で160cm以上は？」は一覧の10人から160cm以上の4人");
  assertEqual([grad.display.rows.length, rowNames(grad).includes("齊藤なぎさ")], [12, true], "v448 関連質問：「卒業メンバーも含めて」は12人（未確認の人も一覧の下に）");
  // 年齢順の続き
  const age = talk(["今のメンバーを年齢順に並べて"]);
  const ageNext = nextQuestionsFor(age.last, age.conversation, { today: TODAY });
  assertEqual(ageNext, ["逆の順は？", "平均は？", "誕生日が近い順は？", "卒業メンバーも含めて"], "v448 関連質問：年齢順 → 逆・平均・誕生日が近い順・卒業も含めて");
  assertEqual(talk(["今のメンバーを年齢順に並べて", "誕生日が近い順は？"]).last.display.rows.length, 10, "v448 関連質問：「誕生日が近い順は？」は前の一覧（10人）を並べる");
  // 卒業込みの答えには「卒業メンバーも含めて」を出さず「今のメンバーだけで」
  const allAge = talk(["卒業メンバーも含めて年齢順に並べて"]);
  const allNext = nextQuestionsFor(allAge.last, allAge.conversation, { today: TODAY });
  assertEqual([allNext.includes("卒業メンバーも含めて"), allNext.includes("今のメンバーだけで")], [false, true], "v448 関連質問：卒業込みのあとは「今のメンバーだけで」");
  assertEqual(talk(["卒業メンバーも含めて年齢順に並べて", "今のメンバーだけで"]).last.display.rows.length, 10, "v448 関連質問：「今のメンバーだけで」は10人");
}

// 質問の意味で形を変える：身長だけ順位、ほかの並びは順位なし。曲の発売順・ライブの開催順は時系列の一覧
function runFormatTests() {
  const height = one("身長順に並べて");
  assertEqual([height.display.ranked, height.display.rows.slice(2, 4).map((row) => [row.rank, row.tie])], [undefined, [[3, true], [3, true]]], "v448 形：身長順は順位あり（同じ160cmは同じ3位）");
  for (const question of ["誕生日順に並べて", "加入順に並べて", "出席番号順に並べて"]) {
    const answer = one(question);
    assertEqual([answer.display.ranked, answer.display.rows.some((row) => "rank" in row), /\d+位/.test(answer.text)], [false, false, false], `v448 形：「${question}」は順位を付けない並び`);
  }
  // 曲の発売順：曲名・発売日・収録作品。正式な曲名に「」がある曲は括弧を重ねない
  // 【v447 統合】ふつうの曲の一覧は「曲名・発売日・収録作品」。センター曲の一覧は center 係の形（「1st・カップリング」と札）なので、ここでは年の曲の一覧で確かめる
  const songs = one("2020年に発売された曲を発売順に教えて");
  const kimi = songs.display.rows.find((row) => row.songId === "kimi-to-watashi-no-uta");
  assertEqual([kimi?.name, kimi?.note, songs.display.rows.some((row) => "rank" in row)], ["「君と私の歌」", "2020年7月8日発売・7thシングル「CAMEO」収録（Type-A/D）", false], "v448 形：発売順は曲名・発売日・収録作品（括弧を重ねない・順位なし。v451：公式 DISCOGRAPHY で確かめた TYPE つき）");
  const centerSongs = one("衣織がセンターの曲を発売順に教えて");
  assertEqual([centerSongs.display.rows.find((row) => row.songId === "kimi-to-watashi-no-uta")?.name, centerSongs.display.rows.some((row) => "rank" in row)], ["「君と私の歌」", false], "v448 形：センター曲の一覧も括弧を重ねず順位なし");
  // 前の一覧から1曲を選んだ答えには、前の一覧を付けない
  const picked = talk(["衣織がセンターの曲を発売順に教えて", "2020年の曲は？"]).last;
  assertEqual([picked.intent, picked.display ?? null], ["resultPick", null], "v448 形：一覧から1曲を選んだ答えに、前の15曲の一覧を付けない");
  // ライブの開催順：日付・公演名・会場（順位なし）。一覧の行でない文は注記に残す
  const lives = one("2024年のライブを開催順に");
  const extraLines = (lives.details ?? []).filter((line) => !lives.display.rows.some((row) => String(line).startsWith(row.name)));
  assertEqual([lives.display.type, lives.display.rows.map((row) => row.values.date), lives.display.rows[1].values.venue, extraLines.every((line) => (lives.display.note ?? "").includes(line))], ["list", ["2024年2月3日〜4月14日", "2024年5月21日〜5月22日", "2024年9月7日〜9月8日"], "ぴあアリーナMM（全3公演）", true], "v448 形：ライブは開催の順に日付・公演名・会場（一覧の行でない文は注記に残す）");
}

function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  box.style.width = "320px";
  document.body.appendChild(box);
  const savedScreen = document.body.dataset.screen;
  resetQaScreenForTest();
  initQaScreen({ container: box }, { onOpenTarget: () => {} });
  document.body.dataset.screen = "qa";
  openQaScreen();
  try {
    renderQaAnswerForTest(one("卒業メンバーも含めて年齢順に並べて"));
    const card = box.querySelector(".qa-card");
    const cautionText = [...card.querySelectorAll(".qa-cautions li")].map((li) => li.textContent).join("");
    assertEqual([card.querySelectorAll(".qa-display-rank").length, card.textContent.includes("タイ"), /\d+位/.test(card.querySelector(".qa-display").textContent)], [0, false, false], "v448 画面：年齢順に順位・タイが出ない");
    assertEqual([(card.textContent.match(/2026年12月14日/g) ?? []).length, cautionText.includes("時点で計算")], [1, false], "v448 画面：基準日は1回だけ（黄色の注意に重ねない）");
    assertEqual(card.querySelector(".qa-display-ranking.is-unranked .qa-display-name")?.textContent, "諸橋沙夏", "v448 画面：名前（太字）の並び");
  } finally {
    resetQaScreenForTest();
    box.remove();
    if (savedScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = savedScreen;
  }
}

export function runQaV448AgeTests() {
  console.log("\n=== 質問AI v448：年齢・誕生日・不明な値・関連質問 ===");
  runDataTests();
  runAgeOrderTests();
  runUnknownTests();
  runUpcomingTests();
  runNextQuestionTests();
  runFormatTests();
  runScreenTests();
}
