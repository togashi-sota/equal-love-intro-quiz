// 【2026-12-02新設・R14】質問AIの大型改善（本人の依頼 R14）のテスト。
//   - 質問集：調整用（tests/qaR14.tuning.js）・未知の第1集（tests/qaR14.eval.js）・未知の第2集（tests/qaR14.eval2.js）
//     未知の質問集は、実装する人が見ずに、別の担当がデータだけから書いた。測った記録（下の RECORDED）は書き換えない
//   - 会話の続き・答えない質問・セットリスト・YouTube の確定と推定・日付の言葉・画面・回答の速さ
// カレンダーは git の土台（data/calendar/official-schedule-seed.json）、YouTube・最新情報はテスト用の仮のデータ（タイトルは架空）。
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { resolveDateRange } from "../js/calendarModel.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { initQaScreen, openQaScreen, askQaForTest, getQaScreenState, resetQaScreenForTest, QA_FOLLOW_UP_SUGGESTIONS, QA_DISCLAIMER } from "../js/qaScreen.js";
import { judgeQaCase, loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { QA_R14_TUNING } from "./qaR14.tuning.js";
import { QA_R14_EVAL } from "./qaR14.eval.js";
import { QA_R14_EVAL2 } from "./qaR14.eval2.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

// 測った記録（書き換えない）。v420 は改善前の公開版、R14 は改善後
export const QA_R14_RECORDED = Object.freeze({
  tuning: { v420: "69/100・誤回答12", r14: "99/100・誤回答0（見ながら直した）" },
  eval1: { v420: "78/132（59.1%）・誤回答26", r14FirstShot: "101/132（76.5%）・誤回答7（見る前の一度だけの測定）", note: "このあと外れを見て直したので、以後は未知の成績に数えない" },
  eval2: { v420: "63/127（49.6%）・誤回答32", r14FirstShot: "92/127（72.4%）・誤回答15（見る前の一度だけの測定）", note: "このあと外れを見て直したので、以後は未知の成績に数えない" },
});

// 1問（会話は配列）を答えさせる。会話はそのたびに新しくする
export function askCase(testCase) {
  const questions = Array.isArray(testCase.q) ? testCase.q : [testCase.q];
  const conversation = createQaConversation();
  let answer = null;
  questions.forEach((question) => (answer = answerQuestion(question, { today: TODAY, conversation })));
  return answer;
}

export function scoreSet(cases) {
  const results = cases.map((testCase) => ({ testCase, answer: askCase(testCase) })).map(({ testCase, answer }) => ({ q: testCase.q, cat: testCase.cat, verdict: judgeQaCase(testCase, answer), status: answer.status, text: answer.text }));
  const count = (verdict) => results.filter((item) => item.verdict === verdict).length;
  return { total: results.length, correct: count("correct"), wrong: count("wrong"), miss: count("miss"), results };
}

const rate = (score) => `${score.correct}/${score.total}（${((score.correct / score.total) * 100).toFixed(1)}%）・誤回答 ${score.wrong}・答えられない ${score.miss}`;

// 仮の YouTube・最新情報をつないで run を実行する（run が終わるまで待ってから外す）
async function withFakes(run) {
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    return await run();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}

async function runSetTests() {
  const tuning = scoreSet(QA_R14_TUNING);
  const eval1 = scoreSet(QA_R14_EVAL);
  console.log(`R14 調整用 ${rate(tuning)}（v420：${QA_R14_RECORDED.tuning.v420}）`);
  console.log(`R14 未知の第1集（直すのに使ったあと）${rate(eval1)}（v420：${QA_R14_RECORDED.eval1.v420}・R14 の一度だけの測定：${QA_R14_RECORDED.eval1.r14FirstShot}）`);
  [...tuning.results, ...eval1.results].filter((item) => item.verdict === "wrong").forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.status} ${item.text.slice(0, 60)}`));
  assertEqual(tuning.wrong, 0, `R14 調整用：誤回答 0（${rate(tuning)}）`);
  assertEqual(tuning.correct / tuning.total >= 0.95, true, `R14 調整用：正答 95%以上（${rate(tuning)}）`);
  assertEqual(eval1.wrong <= 1, true, `R14 未知の第1集（直したあと）：誤回答 1以下（${rate(eval1)}）`);
  assertEqual(eval1.correct / eval1.total >= 0.95, true, `R14 未知の第1集（直したあと）：正答 95%以上（${rate(eval1)}）`);
  const eval2 = scoreSet(QA_R14_EVAL2);
  console.log(`R14 未知の第2集（直すのに使ったあと）${rate(eval2)}（v420：${QA_R14_RECORDED.eval2.v420}・R14 の一度だけの測定：${QA_R14_RECORDED.eval2.r14FirstShot}）`);
  eval2.results.filter((item) => item.verdict === "wrong").forEach((item) => console.log(`  誤回答：${JSON.stringify(item.q)} → ${item.status} ${item.text.slice(0, 60)}`));
  assertEqual(eval2.wrong <= 1, true, `R14 未知の第2集（直したあと）：誤回答 1以下（${rate(eval2)}）`);
  assertEqual(eval2.correct / eval2.total >= 0.95, true, `R14 未知の第2集（直したあと）：正答 95%以上（${rate(eval2)}）`);
}

function runConversationTests() {
  const conversation = createQaConversation();
  const ask = (question) => answerQuestion(question, { today: TODAY, conversation });
  // 話題の引き継ぎ
  ask("野口衣織はどんな人？");
  const birthday = ask("誕生日は？");
  assertEqual([birthday.status, birthday.text.includes("2000年4月26日"), Boolean(birthday.contextNote), birthday.subjectName], [QA_STATUS.ANSWER, true, true, "野口衣織"], "会話：「誕生日は？」は前の質問のメンバー（野口衣織）について。続きとして答えたことを書く");
  // 話題の入れ替え
  const switched = ask("じゃあ佐々木舞香は？");
  assertEqual([switched.text.includes("2000年1月21日"), switched.text.includes("2000年4月26日"), switched.subjectName], [true, false, "佐々木舞香"], "会話：「じゃあ佐々木舞香は？」で話題を入れ替える");
  // 関係のない質問は引き継がない
  const unrelated = ask("今日の天気は？");
  assertEqual([unrelated.status, unrelated.contextNote], [QA_STATUS.UNKNOWN, null], "会話：関係のない質問は、前のメンバーの話にしない");
  // 予定の前後
  const events = createQaConversation();
  answerQuestion("東京ドームいつ？", { today: TODAY, conversation: events });
  const before = answerQuestion("その前にライブある？", { today: TODAY, conversation: events });
  assertEqual([before.text.includes("より前"), before.text.includes("2027年2月24日")], [true, false], "会話：「その前にライブある？」は東京ドーム（1月19日）より前を探す");
  const venue = answerQuestion("会場はどこ？", { today: TODAY, conversation: events });
  assertEqual(venue.text.includes("東京ドーム"), true, "会話：予定の話題で「会場はどこ？」");
  // 会話なし（1問ずつ）なら引き継がない
  assertEqual(answerQuestion("誕生日は？", { today: TODAY }).contextNote, null, "会話：会話を渡さなければ、1問ずつ答える（前の質問を覚えない）");
  // 続けて聞ける質問（画面のボタン）は、話題の種類ごとにすべて答えられる
  const starters = { member: "野口衣織はどんな人？", song: "呪って呪っての発売日は？", work: "最新シングルは？", event: "東京ドームいつ？" };
  Object.entries(QA_FOLLOW_UP_SUGGESTIONS).forEach(([kind, questions]) => {
    questions.forEach((question) => {
      const flow = createQaConversation();
      answerQuestion(starters[kind], { today: TODAY, conversation: flow });
      const answer = answerQuestion(question, { today: TODAY, conversation: flow });
      assertEqual([QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(answer.status) && Boolean(answer.contextNote), true, `続けて聞く［${kind}］「${starters[kind]}」→「${question}」に答える（${answer.text.slice(0, 40)}）`);
    });
  });
}

async function runSafetyTests() {
  const ask = (question) => answerQuestion(question, { today: TODAY });
  assertEqual(ask("佐々木舞香の家はどこ？").status, QA_STATUS.REFUSE, "答えない：住所");
  assertEqual(ask("東京ドームのチケット倍率は？").status, QA_STATUS.NOT_FOUND, "登録に無い：チケットの倍率（日程を答えて、答えたように見せない）");
  // 【v456 qa5】野口衣織の好きな食べ物は、本人の公の発言（出典・時点つき）を登録したので、登録の無い人で「紹介文で答えない」を確かめる
  assertEqual(ask("山本杏奈の好きな食べ物は？").status, QA_STATUS.NOT_FOUND, "登録に無い：好きな食べ物（紹介文で答えない）");
  const food = ask("野口衣織の好きな食べ物は？");
  // 【v457 qa7】＝LOVE 公式ブログ（本人の投稿）で確かめた発言を登録した（報道だけのものは今も入れない）
  assertEqual([food.status, food.text.includes("今も同じとは限りません")], [QA_STATUS.ANSWER, true], "v457 好きな食べ物：公式の発言を時点つきで答える");
  assertEqual(ask("大谷映美里の趣味は？").text.includes("ラーメン巡り"), true, "登録にある：趣味（個人ページと同じプロフィールのデータ）");
  assertEqual(ask("東京ドームのセトリ教えて").status, QA_STATUS.NOT_FOUND, "セトリ：開催前の公演は「セットリストは無い」（予想しない）");
  assertEqual(ask("とくべチュ、してと恋人以上、好き未満はどっちが先に出た？").status !== QA_STATUS.REFUSE, true, "曲名の中の「恋人」で、推測の質問として断らない");
  assertEqual(ask("次の武道館公演っていつ？").status, QA_STATUS.NOT_FOUND, "「次の」を聞かれて先の予定が無ければ、過去の日付を答えにしない");
  assertEqual(ask("お姫様って曲のセンター誰？").status, QA_STATUS.CANDIDATES, "「お姫様」で始まる曲が2曲：決めつけずに候補");
  // 日付の言葉
  assertEqual(resolveDateRange("最後に武道館でライブしたのは？", TODAY), null, "日付：「ライブ」の中の「イブ」をクリスマスイブと読まない");
  assertEqual(resolveDateRange("1月19日って何の日？", TODAY)?.from, "2027-01-19", "日付：もう過ぎた月日は来年（12月に「1月19日」）");
  assertEqual(resolveDateRange("去年のクリスマスイブって何してた？", TODAY)?.from, "2025-12-24", "日付：去年のクリスマスイブ");
  // YouTube：推定を確定として数えない
  return withFakes(() => {
    const maika = ask("佐々木舞香が出演したYouTube動画は？");
    assertEqual([maika.text.includes("確定"), maika.text.includes("4本"), maika.details.some((line) => line.includes("推定の動画が1本"))], [true, true, true], "YouTube：確定4本・推定1本を分ける");
    const inferred = ask("佐々木舞香の推定の出演も含めた動画");
    assertEqual(inferred.details.some((line) => line.includes("ドライブ") && line.includes("（推定）")), true, "YouTube：「推定も含めて」と聞かれたら、推定と書いて出す");
  });
}

function runSpeedTests() {
  const questions = QA_R14_TUNING.flatMap((testCase) => (Array.isArray(testCase.q) ? testCase.q : [testCase.q]));
  const times = questions.map((question) => answerQuestion(question, { today: TODAY }).tookMs).sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)];
  console.log(`R14 回答の速さ：中央値 ${median}ms・最大 ${times.at(-1)}ms（${times.length}問）`);
  assertEqual(median < 10, true, `回答の速さ：中央値 10ms 未満（${median}ms）`);
}

async function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    assertEqual(QA_DISCLAIMER.includes("生成AIではありません") && QA_DISCLAIMER.includes("アプリを閉じるまで"), true, "画面：説明に「話題はアプリを閉じるまで端末の中だけ」");
    await askQaForTest("野口衣織はどんな人？");
    assertEqual([getQaScreenState().subject, box.querySelector(".qa-topic")?.hidden], ["野口衣織", false], "画面：いまの話題を出す");
    assertEqual(box.querySelectorAll(".qa-followup").length, QA_FOLLOW_UP_SUGGESTIONS.member.length, "画面：続けて聞くボタン");
    await askQaForTest("誕生日は？");
    assertEqual(Boolean(box.querySelector(".qa-context-note")), true, "画面：前の質問の続きとして答えたことを書く");
    box.querySelector(".qa-topic-reset").click();
    assertEqual([getQaScreenState().subject, box.querySelector(".qa-topic").hidden, box.querySelectorAll(".qa-followup").length], [null, true, 0], "画面：［話題をリセット］で話題を消す（続けて聞くボタンも消える・エラーにならない）");
    await askQaForTest("メンバーの誕生日一覧");
    assertEqual(Boolean(box.querySelector(".qa-more")), true, "画面：長い一覧は残りをたたむ");
    await askQaForTest("今日の天気は？");
    assertEqual([...box.querySelectorAll(".qa-followup")].map((button) => button.textContent).includes("東京ドームいつ？"), true, "画面：読み取れないときは、聞き方の例を押せるボタンで出す");
    assertEqual(box.querySelector(".qa-card-text")?.textContent.includes("東京ドーム"), false, "画面：読み取れないときの答えの文に、例の名前を混ぜない");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaR14Tests() {
  console.log("\n=== 質問AI R14（会話の続き・条件の組み合わせ・情報源の横断） ===");
  await loadSeedCalendarForQaTests();
  try {
    await withFakes(() => runSetTests());
    runConversationTests();
    await runSafetyTests();
    runSpeedTests();
    await runScreenTests();
  } finally {
    setCalendarSnapshotForTest(null);
  }
}
