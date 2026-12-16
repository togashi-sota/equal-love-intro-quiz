// 【2026-12-08新設・v444 qa】質問AI の「質問の例」と「関連する質問」のテスト。
//   ・質問の例（js/data/qaSuggestions.js）を全部、押したのと同じように聞き、正しい答えが返ることを、答えの中身の要点で確かめる
//     （例が増えたのに期待が無いときもテストが落ちる）
//   ・会話の例（最初の質問→続けて聞く質問）を、続けて聞いたときの答えまで確かめる
//   ・一般的な操作（並べかえ・メンバーの年齢順・セトリの比べ・場所の入れかえ・公式 SNS・推しメン）を、例と違う言い方でも確かめる
//   ・答えのあとの関連する質問：出したものが全部「実際に答えられる」こと・速さ
//   ・画面：おすすめのタブ・カテゴリーの切り替え・会話の例・関連する質問のボタン
// 質問は開発担当が作った言い方（評価集の問題文は入れていない）。
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { QA_SUGGESTION_CATEGORIES } from "../js/data/qaSuggestions.js";
import { proposeNextQuestions, nextQuestionsFor } from "../js/qaNextQuestions.js";
import { readDateOrder, isBareOrderRequest, readBarePlace, swapPlaceInQuestion, canonicalPlaceMvQuestion, rewriteOshiQuestion, readSnsAsk } from "../js/qaFollowOps.js";
import { initQaScreen, openQaScreen, askQaForTest, askQaDialogForTest, resetQaScreenForTest, buildPersonalSuggestions } from "../js/qaScreen.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
function talk(questions, device) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation, device }));
}

// 質問の例ごとの正しい答えの要点（status・intent・必ず含む言葉・含んではいけない言葉）。
// 予定（今週・今月）は、収録された予定で答えが変わるので、「予定の答え方で答えた（読み取れないにならない）」ことと期間を確かめる
const EXPECT = {
  "衣織がセンターの曲を発売順に教えて": { intent: "orderedList", has: ["1. 記憶のどこかで（2017年9月6日）", "15曲"], firstDetail: "1. 記憶のどこかで" },
  "千葉県のMV撮影地は？": { has: ["海とレモンティー", "太東海水浴場"] },
  // v447：並べかえは共通の処理（memberMetricOrder）で、順位つきの文と順位表（display）で答える
  // 【v448 age】年齢順は順位・タイを付けない時系列の一覧（本人の指示 B-1）。並びの先頭と最後の人で確かめる
  "メンバーを年齢順に並べて": { intent: "memberMetricOrder", has: ["並べると、諸橋沙夏（30歳", "齋藤樹愛羅（22歳・2004年11月26日生まれ）です"], not: ["佐竹のん乃", "1位", "タイ"] },
  "機種変更しても称号を残すには？": { intent: "appGuide", has: ["バックアップ", "引き継ぎ"] },
  "呪って呪っては何枚目のシングル？": { has: ["16枚目"] },
  "ナツマトペを初めてライブで歌ったのは？": { has: ["2023年8月5日", "初めて"] },
  "ナツマトペと呪って呪ってのセンターの違いは？": { has: ["「ナツマトペ」：佐々木舞香・野口衣織", "「呪って呪って」：野口衣織"] },
  "みりにゃ何歳？": { has: ["大谷映美里", "1998年3月15日"] },
  "メンバーカラーが青のメンバーは？": { has: ["山本杏奈"] },
  "佐々木舞香はなぜイコラブに入ったの？": { has: ["佐々木舞香", "声優"] },
  "最新シングルは？": { has: ["21枚目", "恋、はじめました。"] },
  "人狼の特典映像はどのCD？": { has: ["人狼ゲーム", "ウィークエンドシトロン"] },
  "特典映像に旅行が入ってるCDは？": { has: ["旅行"] },
  "次のライブはいつ？": { calendar: true, has: ["次のライブ"] },
  "9周年のDAY1と8周年のDAY1のセトリを比べて": { intent: "setlistCompare", has: ["両方で歌った曲は10曲", "9th ANNIVERSARY", "横浜スタジアム"] },
  "ナツマトペを最後にライブで歌ったのは？": { has: ["2026年10月16日", "最後"] },
  "初めて聖地巡礼するならどこがおすすめ？": { intent: "seichiRecommend", has: ["おすすめ"] },
  "海外で撮影されたMVは？": { has: ["Be Selfish", "ナツマトペ"] },
  "野口衣織のXは？": { intent: "memberSns", has: ["https://twitter.com/noguchi_iori"] },
  "メンバーのTikTokは？": { intent: "memberSns", has: ["TikTok", "大谷映美里"] },
  "野口衣織が出ているYouTubeの動画は？": { intent: "youtube", has: ["野口衣織"] },
  "今のメンバーのレギュラー番組は？": { has: ["レギュラー"] },
  "野口衣織が出たCMは？": { has: ["野口衣織", "CM"] },
  "野口衣織のラジオは？": { has: ["推しをあつめて"] },
  "今週のイコラブの予定は？": { calendar: true, has: ["今週"] },
  "今週イコラブが出演するテレビ番組は？": { calendar: true, has: ["今週", "テレビ"] },
  "今月の衣織の予定は？": { calendar: true, has: ["今月", "野口衣織"] },
  "苦手な曲だけ練習する方法は？": { intent: "appGuide", has: ["苦手曲"] },
  "ライブの写真を60枚まとめて保存したい": { intent: "appGuide", has: ["まとめて保存"] },
  "聖地の種類って複数選べる？": { intent: "appGuide", has: ["複数選べます", "もう一度押すと外れます"] },
  // 【v447】おすすめの「機種変更しても称号を残すには？」と重なっていたので、困ったときの例に（歌詞のデータの確かめ方と入れ方を答える）
  "歌詞が表示されないときは？": { intent: "appGuide", has: ["歌詞のデータ", "［データの状態を確かめる］", "［データを追加・更新］"] },
  "野口衣織と佐々木舞香どっちが年上？": { has: ["佐々木舞香のほうが年上"] },
  "野口衣織と佐々木舞香が2人ともセンターの曲は？": { has: ["ナツマトペ", "劇薬中毒"] },
  "野口衣織と佐々木舞香と髙松瞳の身長は？": { has: ["野口衣織：161cm", "髙松瞳：163cm"] },
  // 【v455 qa4】作品の公式の略称・かなでも、出演・役名に答える（memberStageVoice voice-kurakon-2025）。雑誌は magazines.js（2人とも名前が出た号）
  "クラ婚の声優は？": { intent: "workCast", has: ["野口衣織（奥山梨央役）", "齋藤樹愛羅（上園桃香役）", "髙松瞳（長谷川柚希役）"] },
  "くらこんで衣織は何役？": { intent: "workRole", has: ["奥山梨央"], not: ["くらこん役"] },
  "声優経験があるメンバーは？": { intent: "voiceExperience", has: ["野口衣織", "髙松瞳", "瀧脇笙古"] },
  "衣織と舞香が一緒に載った雑誌は？": { intent: "magazines", has: ["野口衣織と佐々木舞香が一緒に", "MYOJO"] },
};
// 【v447】会話の例：最初の質問の答えの要点（一連の会話として、最初の答えも正しいかを確かめる）
const DIALOG_FIRST_EXPECT = {
  "衣織がセンターの曲は？": { intent: "songsCenteredBy", has: ["野口衣織", "15曲"] },
  "海外の聖地は？": { intent: "seichiOverseas", has: ["韓国 4"] },
  "9周年のDAY1のセトリは？": { intent: "setlist", has: ["9th ANNIVERSARY", "DAY1"] },
  "クラ婚の声優は？": { intent: "workCast", has: ["クラスの大嫌いな女子と結婚することになった。"] },
};
// 会話の例：続けて聞く質問の答えの要点
const DIALOG_EXPECT = {
  "その中で2024年の曲は？": { has: ["呪って呪って", "仲直りシュークリーム", "2件"], not: ["ナツマトペ"] },
  "その中で韓国は？": { has: ["韓国の聖地は4か所", "明洞"], not: ["エッフェル塔"] },
  "DAY2と比べて": { intent: "setlistCompare", has: ["DAY1", "DAY2", "両方で歌った曲は21曲"] },
  // ＝LOVE 公式 SCHEDULE（9533・9538・9539）の放送回
  "その3人は何話に出た？": { intent: "workEpisodes", has: ["第1話", "第4話", "第10話"] },
};

function checkAnswer(answer, expect, label) {
  if (expect.calendar) {
    assertEqual([answer.intent !== "unknown", [QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(answer.status)], [true, true], `${label}：予定の答え方で答える`);
  } else {
    assertEqual(answer.status, QA_STATUS.ANSWER, `${label}：答えが出る`);
  }
  if (expect.intent) assertEqual(answer.intent, expect.intent, `${label}：答え方`);
  const body = textOf(answer);
  (expect.has ?? []).forEach((word) => assertEqual(body.includes(word), true, `${label}：「${word}」を含む`));
  (expect.not ?? []).forEach((word) => assertEqual(body.includes(word), false, `${label}：「${word}」を含まない`));
  if (expect.firstDetail) assertEqual(String(answer.details?.[0] ?? "").startsWith(expect.firstDetail), true, `${label}：並べた先頭`);
}

// ---- 1. 質問の例を全部聞く ----
function runSuggestionTests() {
  const all = QA_SUGGESTION_CATEGORIES.flatMap((category) => category.questions);
  assertEqual(QA_SUGGESTION_CATEGORIES[0].id, "recommend", "例：最初のタブはおすすめ");
  assertEqual(QA_SUGGESTION_CATEGORIES.length >= 10, true, "例：カテゴリー（楽曲・メンバー・CD・ライブ・聖地・SNS・テレビ・予定・使い方・比較・会話）");
  assertEqual(QA_SUGGESTION_CATEGORIES.every((category) => category.questions.length <= 4 && (category.dialogs ?? []).length <= 4), true, "例：1つのカテゴリーは4問まで・会話の例は4つまで（画面を例だらけにしない）");
  [...new Set(all)].forEach((question) => {
    const expect = EXPECT[question];
    assertEqual(Boolean(expect), true, `例「${question}」：期待の答えが書いてある`);
    if (!expect) return;
    const [answer] = talk([question]);
    checkAnswer(answer, expect, `例「${question}」`);
  });
  QA_SUGGESTION_CATEGORIES.flatMap((category) => category.dialogs ?? []).forEach((dialog) => {
    const [first, then] = talk([dialog.q, dialog.then]);
    assertEqual(first.status, QA_STATUS.ANSWER, `会話の例「${dialog.q}」：最初の質問に答える`);
    assertEqual(Boolean(DIALOG_FIRST_EXPECT[dialog.q]), true, `会話の例「${dialog.q}」：最初の質問の期待の答えが書いてある`);
    if (DIALOG_FIRST_EXPECT[dialog.q]) checkAnswer(first, DIALOG_FIRST_EXPECT[dialog.q], `会話の例「${dialog.q}」（最初）`);
    const expect = DIALOG_EXPECT[dialog.then];
    assertEqual(Boolean(expect), true, `会話の例「${dialog.then}」：期待の答えが書いてある`);
    if (expect) checkAnswer(then, expect, `会話の例「${dialog.q}」→「${dialog.then}」`);
  });
}

// ---- 2. 一般的な操作（例と違う言い方・違う人・違う公演でも） ----
function runGeneralOpsTests() {
  assertEqual([readDateOrder("発売順に教えて"), readDateOrder("新しい順にして"), readDateOrder("センターは誰")], ["asc", "desc", null], "並べかえ：言葉を読む");
  assertEqual([isBareOrderRequest("発売順に並べて"), isBareOrderRequest("それを新しい順に"), isBareOrderRequest("大場花菜の曲を発売順に")], [true, true, false], "並べかえ：並べかえだけの続きか");
  const [list, ordered] = talk(["大場花菜がセンターの曲は？", "古い順に並べて"]);
  assertEqual([list.status, ordered.intent, String(ordered.details?.[0] ?? "").includes("祝祭")], [QA_STATUS.ANSWER, "orderedList", true], "並べかえ：前の答えの一覧（別の人）を古い順に");
  const [newest] = talk(["佐々木舞香がセンターの曲を新しい順に教えて"]);
  const dates = (newest.resultSet?.items ?? []).map((item) => item.date);
  assertEqual([newest.status, dates.length > 2, dates.every((date, i) => i === 0 || dates[i - 1] >= date)], [QA_STATUS.ANSWER, true, true], "並べかえ：同じ文の中の「新しい順」");
  const [young] = talk(["メンバーを若い順に"]);
  // v447：並べかえの答えは順位表（display.rows）の1位で確かめる
  assertEqual([young.intent, young.display?.rows?.[0]?.name], ["memberMetricOrder", "齋藤樹愛羅"], "年齢順：若い順");
  const [birthday] = talk(["メンバーを誕生日順に並べて"]);
  assertEqual([birthday.intent, birthday.display?.rows?.[0]?.name], ["memberMetricOrder", "髙松瞳"], "年齢順：誕生日（1月から）の順");
  // セトリの比べ：同じ文で2つ・前の答えの公演と別の日・日が決まらないときは聞き返す
  const [sevenDays] = talk(["7周年のDAY1とDAY2のセトリの違いは？"]);
  assertEqual([sevenDays.intent, textOf(sevenDays).includes("DAY1だけ")], ["setlistCompare", true], "比べ：同じライブの1日目と2日目（日だけの右側）");
  const [, compared] = talk(["7周年のDAY1のセトリは？", "DAY2と比べて"]);
  assertEqual(compared.intent, "setlistCompare", "比べ：前の答えの公演の別の日");
  const [ask] = talk(["9周年と8周年のDAY1のセトリを比べて"]);
  assertEqual([ask.status, ask.candidates.length >= 2, ask.candidates.every((candidate) => /DAY/.test(candidate.label) && candidate.question)], [QA_STATUS.CANDIDATES, true, true], "比べ：日が決まらない公演は、どの日かを聞き返す（押すと比べる）");
  const [plain] = talk(["比べてみたい気持ち"]);
  assertEqual(plain.intent === "setlistCompare", false, "比べにしない：公演が無い");
  // 場所の入れかえ・場所の言い方
  assertEqual([readBarePlace("その中で韓国は？"), readBarePlace("じゃあ千葉は？"), readBarePlace("その中で一番古いのは？")], ["韓国", "千葉県", null], "場所：場所だけの続きを読む");
  assertEqual(swapPlaceInQuestion("千葉県の聖地は？", "神奈川県"), "神奈川県の聖地は?", "場所：前の質問の場所を入れかえる");
  assertEqual(swapPlaceInQuestion("野口衣織の誕生日は？", "韓国"), null, "場所：場所の質問でなければ入れかえない");
  assertEqual(canonicalPlaceMvQuestion("神奈川にあるMVのロケ地は？"), "神奈川県で撮影されたMVは？", "場所：MV の撮影地の言い方をそろえる");
  const [, kanagawa] = talk(["千葉県の聖地は？", "神奈川は？"]);
  assertEqual([kanagawa.status, kanagawa.text.includes("神奈川県")], [QA_STATUS.ANSWER, true], "場所：「神奈川は？」で前の質問の場所を入れかえて答える");
  const [, philippines] = talk(["海外の聖地は？", "そのうちフィリピンのだけ"]);
  assertEqual([philippines.status, philippines.text.includes("フィリピン")], [QA_STATUS.ANSWER, true], "場所：「そのうちフィリピンのだけ」");
  // 公式 SNS（登録された公式リンクだけ）
  assertEqual([Boolean(readSnsAsk("大場花菜のインスタ")), readSnsAsk("インスタに投稿した聖地"), readSnsAsk("SNSで紹介されたCM")], [true, null, null], "SNS：アカウントの質問だけを読む");
  const [insta] = talk(["はなちゃんのインスタ教えて"]);
  assertEqual([insta.intent, insta.links.some((link) => /instagram\.com/.test(link.url ?? ""))], ["memberSns", true], "SNS：愛称でもインスタのリンク");
  // 推しメン：この端末の推しメン（1人に決まるとき）の名前に置きかえる。曲名「推しのいる世界」は置きかえない
  const device = { mostOshiMemberId: "takamatsu-hitomi", oshiMemberIds: ["takamatsu-hitomi"], wishSpotIds: [], visitedSpotIds: [] };
  assertEqual(rewriteOshiQuestion("推しの誕生日は？", device), "髙松瞳の誕生日は?", "推し：名前に置きかえる");
  assertEqual([rewriteOshiQuestion("推しのいる世界のセンターは？", device), rewriteOshiQuestion("推しの誕生日は？", { oshiMemberIds: [] })], [null, null], "推し：曲名・推しメン未登録は置きかえない");
  const [oshiBirthday] = talk(["推しの誕生日は？"], device);
  assertEqual([oshiBirthday.status, oshiBirthday.text.includes("髙松瞳"), oshiBirthday.text.includes("2001年1月19日")], [QA_STATUS.ANSWER, true, true], "推し：推しの誕生日に答える");
  const [song] = talk(["推しのいる世界のセンターは？"], device);
  assertEqual(song.text.includes("佐竹のん乃"), true, "推し：曲名の「推しのいる世界」はそのまま");
}

// ---- 3. 関連する質問 ----
function runNextQuestionTests() {
  const cases = [
    ["衣織がセンターの曲は？", ["発売順に並べて"]],
    ["呪って呪っては何枚目のシングル？", ["呪って呪ってのMVの撮影地は？"]],
    ["9周年のDAY1のセトリは？", ["DAY2と比べて"]],
    ["海外の聖地は？", []],
    ["東京出身のメンバーは？", ["その中で一番年上は？"]],
  ];
  const times = [];
  cases.forEach(([question, mustHave]) => {
    const conversation = createQaConversation();
    const answer = answerQuestion(question, { today: TODAY, conversation });
    const started = performance.now();
    const next = nextQuestionsFor(answer, conversation, { today: TODAY });
    times.push(performance.now() - started);
    assertEqual([next.length >= 2, next.length <= 3], [true, true], `関連「${question}」：2〜3個`);
    mustHave.forEach((item) => assertEqual(next.includes(item), true, `関連「${question}」：「${item}」`));
    // 出した関連する質問は、押すと全部答えが出る（続きの会話として）
    next.forEach((follow) => {
      const trial = createQaConversation();
      answerQuestion(question, { today: TODAY, conversation: trial });
      const again = answerQuestion(follow, { today: TODAY, conversation: trial });
      assertEqual([again.status, again.intent !== "unknown"], [QA_STATUS.ANSWER, true], `関連「${question}」→「${follow}」：押すと答える`);
    });
    // 関連する質問を作っても、今の会話は変わらない
    const before = conversation.lastQuestion;
    nextQuestionsFor(answer, conversation, { today: TODAY });
    assertEqual(conversation.lastQuestion, before, `関連「${question}」：試しても今の会話を変えない`);
  });
  assertEqual(proposeNextQuestions({ status: QA_STATUS.UNKNOWN }).length, 0, "関連：答えが出なかったときは出さない");
  times.sort((a, b) => a - b);
  console.log(`関連する質問を作る時間（node ではなくブラウザ）：中央値 ${times[Math.floor(times.length / 2)].toFixed(1)}ms・最大 ${times[times.length - 1].toFixed(1)}ms`);
  assertEqual(times[Math.floor(times.length / 2)] < 300, true, "関連：作る時間（中央値 300ms 未満。答えを出したあとで作る）");
}

// ---- 4. 画面 ----
async function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    const tabs = [...box.querySelectorAll(".qa-suggest-tab")].map((button) => button.textContent);
    assertEqual([tabs[0], tabs.length], ["おすすめ", QA_SUGGESTION_CATEGORIES.length], "画面：最初のタブはおすすめ・カテゴリーの数");
    assertEqual(box.querySelectorAll(".qa-suggest").length <= 4, true, "画面：最初の画面の例は4つまで");
    box.querySelector('.qa-suggest-tab[data-category="dialog"]').click();
    assertEqual([box.querySelectorAll(".qa-suggest.is-dialog").length, Boolean(box.querySelector(".qa-suggest-then"))], [3, true], "画面：会話の例（最初の質問と続けて聞く質問）");
    await askQaDialogForTest({ q: "衣織がセンターの曲は？", then: "その中で2024年の曲は？" });
    const first = box.querySelector(".qa-followups.is-related .qa-next");
    assertEqual([first?.textContent, first?.classList.contains("is-suggested")], ["その中で2024年の曲は？", true], "画面：会話の例の続けて聞く質問を、関連する質問の先頭に");
    first.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    assertEqual(box.querySelector(".qa-card-text")?.textContent.includes("2024年"), true, "画面：続けて聞く質問を押すと、続きの会話として答える");
    await askQaForTest("呪って呪っては何枚目のシングル？");
    const chips = [...box.querySelectorAll(".qa-followups.is-related .qa-next")].map((button) => button.textContent);
    assertEqual([chips.length >= 2, chips.length <= 3, chips.includes("呪って呪ってのMVの撮影地は？")], [true, true, true], "画面：答えのあとの関連する質問（2〜3個）");
    await askQaForTest("今日の天気は？");
    assertEqual(box.querySelectorAll(".qa-followups.is-related").length, 0, "画面：答えが出なかったときは関連する質問を出さない");
    // 推しメン：例を作るのは、答えられると確かめたときだけ
    const personal = buildPersonalSuggestions({ mostOshiMemberId: "oba-hana", oshiMemberIds: ["oba-hana"], wishSpotIds: [], visitedSpotIds: [] });
    assertEqual(personal.some((entry) => entry.question === "大場花菜がセンターの曲を発売順に教えて" && entry.tag === "推し"), true, "画面：推しメンに合わせた例（答えられる）");
    assertEqual(buildPersonalSuggestions({ oshiMemberIds: [], wishSpotIds: [], visitedSpotIds: [] }).every((entry) => entry.tag !== "推し"), true, "画面：推しメンが無いときは推しの例を出さない");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaSuggestionsTests() {
  console.log("\n=== 質問AI v444：質問の例・関連する質問 ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runSuggestionTests();
    runGeneralOpsTests();
    runNextQuestionTests();
    await runScreenTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
    setCalendarSnapshotForTest(null);
  }
}
