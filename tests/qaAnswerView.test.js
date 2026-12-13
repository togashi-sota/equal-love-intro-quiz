// 【2026-12-03新設】質問AI の答えの画面を読みやすくする（js/qaAnswerView.js・js/qaScreen.js）のテスト。
//   ・要約（まず答え）を作る関数：文の分け方・太字にする所・たたむ文
//   ・注意を残す決まり：誤解につながる注意（公式の情報ではない・推定・日付の基準・一部だけ など）は、たたまずに見せる
//   ・消さない決まり：エンジンが作った答えの文・行は、どれも画面のどこかに出る（たたみの中に入れるのはよい）
//   ・折りたたみ：details/summary（読み上げでも開け閉めが伝わる）。はじめは閉じている
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { initQaScreen, openQaScreen, askQaForTest, resetQaScreenForTest } from "../js/qaScreen.js";
import { splitAnswerSentences, splitLeadAsides, splitLeadKey, splitSetlistLine, isQaCautionText, buildQaAnswerView, findMissingInView, QA_VIEW_LIMITS } from "../js/qaAnswerView.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { assertEqual } from "./test-utils.js";
import { QA_DISPLAY_VISIBLE_ROWS } from "../js/qaDisplayView.js";

const TODAY = "2026-12-02";

// エンジンを通さない、形だけの答え（エンジンの答えと同じ項目）
function fakeAnswer(fields) {
  return { status: "answer", intent: "glossary", text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields };
}

function runSplitTests() {
  const text = "代表的な活動には、「いおはにほへと。～神アニメ×神セリフ＝♡～」／写真集があります（2024年。発売）。次の文です。";
  const pieces = splitAnswerSentences(text);
  assertEqual(pieces.length, 2, "答えの見せ方：かぎかっこ・丸かっこの中の「。」では文を分けない");
  assertEqual(pieces.join(""), text, "答えの見せ方：分けた文をつなぐと元の文に戻る");
  assertEqual(splitAnswerSentences("A です。 B です。").join(""), "A です。 B です。", "答えの見せ方：空白もそのまま残る");
  assertEqual(splitAnswerSentences("閉じない（かっこ。のまま。").length, 1, "答えの見せ方：閉じないかっこの後ろは分けない（たたみすぎない）");

  const asides = splitLeadAsides("野口衣織（のぐちいおり）は2000年4月26日（水曜日）です（2026年12月3日の時点で26歳（登録上））。");
  assertEqual(asides.map((segment) => segment.text).join(""), "野口衣織（のぐちいおり）は2000年4月26日（水曜日）です（2026年12月3日の時点で26歳（登録上））。", "答えの見せ方：添え書きに分けても文字は同じ");
  assertEqual(asides.filter((segment) => segment.aside).map((segment) => segment.text), ["（のぐちいおり）", "（水曜日）", "（2026年12月3日の時点で26歳（登録上））"], "答えの見せ方：入れ子の（）も1つの添え書き");
  assertEqual(splitLeadAsides("閉じない（かっこ").every((segment) => !segment.aside), true, "答えの見せ方：閉じない（は添え書きにしない");

  // 太字にする所
  const short = "「内緒バナシ」は2025年8月22日に出た曲です。";
  assertEqual(splitLeadKey(short), { key: short, rest: "" }, "まず答え：短い答えは全部を太字");
  const twoSentences = "野口衣織（のぐちいおり）は、＝LOVE のメンバーです。アニメが大好きで、歌も演技もダンスもできる声優を夢見て＝LOVEに加入した。";
  assertEqual(splitLeadKey(twoSentences).key, "野口衣織（のぐちいおり）は、＝LOVE のメンバーです。", "まず答え：長いときは最初の文だけを太字");
  const oneLong = "「オンラインサイン会」：CD などを買った人が参加できる特典イベントの一つで、メンバーとビデオ通話などで短い時間話しながら、その場でサインを書いてもらうものが多いです。";
  const key = splitLeadKey(oneLong);
  assertEqual([key.key.endsWith("一つで、"), key.key + key.rest === oneLong, key.key.length <= QA_VIEW_LIMITS.keyMaxChars], [true, true, true], "まず答え：最初の文も長いときは、かっこの外の最初の区切り（、）まで太字");
  const noBreak = "＝LOVEアリーナツアー2024「Tell me what's more than \"LOVE\"」（DAY2（ファイナル））（2024年4月14日・有明アリーナ）のセットリストは28曲です（Overture は数えていません）。";
  assertEqual(splitLeadKey(noBreak), { key: "", rest: noBreak }, "まず答え：区切りが無い長い文は、太字にしない（全体を少し弱い太さで）");
  const topicOnly = "次のライブ・イベントは、2027年1月19日（火）の「＝LOVE in TOKYO DOME「全ては＝LOVE」東京都・東京ドーム」です。";
  assertEqual(splitLeadKey(topicOnly).key, "", "まず答え：「〜は、」（話題）だけを太字にしない（答えの所が普通の太さにならないように）");

  // セットリストの行
  assertEqual(splitSetlistLine("本編：1. Junkies／2. Be Selfish／3. 24/7"), { section: "本編", entries: ["1. Junkies", "2. Be Selfish", "3. 24/7"] }, "答えの見せ方：セットリストの行を曲ごとに分ける（曲名の / はそのまま）");
  assertEqual(splitSetlistLine("Wアンコール：28. 笑顔のレシピ"), { section: "Wアンコール", entries: ["28. 笑顔のレシピ"] }, "答えの見せ方：1曲だけの段もセットリストの行");
  assertEqual(splitSetlistLine("1月19日：髙松瞳（25歳）"), null, "答えの見せ方：ふつうの一覧の行はセットリストにしない");
}

function runCautionTests() {
  [
    "※ アプリが用意した一般的な説明で、公式の情報ではありません。",
    "やり方・開催の有無・申し込み方法は、イベントごとに違います。＝LOVE の場合は、公式サイト・公式 SNS の案内で確認してください。",
    "自動の更新が止まっているため、新しく発表された予定が入っていない可能性があります。",
    "曲の発売日は、その曲が最初に入った CD（配信限定の曲は配信）の発売日です。",
    "曲順は、公式・報道で確かめられた33公演だけを登録しています。",
    "一覧の外は探していません。一覧に無いものを知りたいときは、条件を入れて聞き直してください。",
    "出演者は推定です。",
    "2026年10月31日までの記録です（その後の出演は別に数えています）。",
    "この日の歌唱の記録は確認できません。",
  ].forEach((line) => assertEqual(isQaCautionText(line), true, `注意の決まり：「${line.slice(0, 24)}…」は注意（たたまない）`));
  ["1月19日：髙松瞳（25歳）", "メンバーカラー：紫", "すべての TYPE に収録", "Type-A（CD+Blu-ray）：曲 「恋、はじめました。」"].forEach((line) => assertEqual(isQaCautionText(line), false, `注意の決まり：「${line}」は注意ではない`));
}

function runViewTests() {
  // 言葉の意味：最初の文が答え、2文目は［詳しく見る］、注意は見える所
  const glossary = fakeAnswer({
    intent: "glossary",
    text: "「オンラインサイン会」：CD などを買った人が参加できる特典イベントの一つで、メンバーとビデオ通話などで短い時間話しながら、その場でサインを書いてもらうものが多いです。サインを書いたもの（CD のジャケットや色紙など）は、あとで送られてくる形が一般的です。",
    details: ["やり方・開催の有無・申し込み方法は、イベントごとに違います。＝LOVE の場合は、公式サイト・公式 SNS の案内で確認してください。", "※ アプリが用意した一般的な説明で、公式の情報ではありません。"],
  });
  let view = buildQaAnswerView(glossary);
  assertEqual([view.lead.length, view.more.length, view.more[0]?.startsWith("サインを書いたもの")], [1, 1, true], "まず答え：言葉の意味は最初の文だけを先に、続きは［詳しく見る］");
  assertEqual([view.cautions.length, view.rows.length], [2, 0], "注意の決まり：「公式の情報ではありません」「公式の案内で確認」は一覧に混ぜず、見える注意に");
  assertEqual(findMissingInView(glossary, view), [], "消さない決まり：言葉の意味の答えの文・行がすべて画面に出る");

  // たたむ文のうち注意に当たる文は、たたまずに見せる
  const withCautionSentence = fakeAnswer({ intent: "memberProfile", text: "Aさんは＝LOVE のメンバーで、歌もダンスも得意で、たくさんの作品に出ています。代表的な活動は、ドラマ・舞台・バラエティなどたくさんあります。この紹介の一部は推定です。舞台では主役を務めたこともあり、いろいろな役を演じてきました。" });
  view = buildQaAnswerView(withCautionSentence);
  assertEqual([view.sub.includes("この紹介の一部は推定です。"), view.more.some((sentence) => sentence.includes("推定"))], [true, false], "注意の決まり：答えの文の中の注意（推定）は、たたまずに見せる");
  assertEqual(findMissingInView(withCautionSentence, view), [], "消さない決まり：たたんだ文・見える文を合わせると、答えの文がそろう");

  // 説明の答えでなければ、長くても文を切らない（何人かへの答え・理由の答え）
  const mapped = fakeAnswer({ intent: "memberBirthday", text: "野口衣織の誕生日は2000年4月26日（水曜日）です（2026年12月3日の時点で26歳）。 佐々木舞香の誕生日は2000年1月21日（金曜日）です（2026年12月3日の時点で26歳）。 髙松瞳の誕生日は2001年1月19日（金曜日）です。" });
  view = buildQaAnswerView(mapped);
  assertEqual([view.more.length, view.lead.length], [0, 3], "まず答え：何人かへの答え（説明の答えではない）は、長くても文をたたまない");
  const reason = fakeAnswer({ intent: "memberJoinReason", text: "a".repeat(60) + "。" + "b".repeat(60) + "。" + "c".repeat(60) + "。" });
  assertEqual(buildQaAnswerView(reason).more.length, 0, "まず答え：理由の答え（なぜ入った？）は、途中で切らない");
  assertEqual(buildQaAnswerView({ ...glossary, status: "notFound" }).more.length, 0, "まず答え：答えでないとき（確認できません など）は、文をたたまない");

  // たたむ文が短ければ、たたまない
  const shortRest = fakeAnswer({ intent: "glossary", text: `${"あ".repeat(95)}です。短い補足です。` });
  view = buildQaAnswerView(shortRest);
  assertEqual([view.more.length, view.sub.length], [0, 1], "まず答え：たたむ文が短ければ、たたまずに見せる（1回押す手間に見合わない）");

  // 長い一覧：先頭の数件＋［すべて見る］。最後の注意の行は、たたまずに見せる
  const list = fakeAnswer({
    intent: "calendar",
    text: "次のライブ・イベントは、2027年1月19日（火）の「東京ドーム」です。",
    details: [...Array.from({ length: 9 }, (unused, index) => `${index + 1}月20日（水） ライブ・イベント：公演${index + 1}`), "自動の更新が止まっているため、新しく発表された予定が入っていない可能性があります。"],
  });
  view = buildQaAnswerView(list);
  assertEqual([view.visibleRows, view.hiddenCount, view.unit, view.cautions.length], [QA_VIEW_LIMITS.listVisible, 9 - QA_VIEW_LIMITS.listVisible, "件", 1], "一覧：先頭の数件だけ見せて、残りは［すべて見る］。注意の行は一覧が長くてもたたまない");
  const sixRows = fakeAnswer({ intent: "birthdayList", details: Array.from({ length: QA_VIEW_LIMITS.listVisible + 1 }, (unused, index) => `${index + 1}月1日：メンバー${index}`) });
  assertEqual(buildQaAnswerView(sixRows).visibleRows, QA_VIEW_LIMITS.listVisible + 1, "一覧：1件だけ多いときは、たたまずに全部見せる");

  // セットリスト：曲ごとの行と見出し。数える単位は「曲」
  const setlist = fakeAnswer({
    intent: "setlist",
    text: "ツアーのセットリストは8曲です（Overture は数えていません）。",
    details: ["本編：1. A／2. B／3. C／4. D／5. E／6. F", "アンコール：7. G", "Wアンコール：8. H"],
  });
  view = buildQaAnswerView(setlist);
  assertEqual([view.rows.filter((row) => row.heading).map((row) => row.text), view.rows.filter((row) => !row.heading).length], [["本編", "アンコール", "Wアンコール"], 8], "セットリスト：段の見出しと、曲ごとの行");
  assertEqual([view.unit, view.hiddenCount, view.rows.slice(0, view.visibleRows).filter((row) => !row.heading).length], ["曲", 3, QA_VIEW_LIMITS.listVisible], "セットリスト：先頭の数曲＋［すべて見る（あとN曲）］");
  assertEqual(view.rows[view.visibleRows - 1].heading, undefined, "セットリスト：見せる最後の行が見出しだけにならない");
  assertEqual(findMissingInView(setlist, view), [], "消さない決まり：セットリストの曲がすべて画面に出る");
}

// エンジンの本当の答えで：消さない・注意をたたまない
async function runEngineAnswerTests() {
  await loadSeedCalendarForQaTests();
  const questions = ["オンラインサイン会って何？", "野口衣織はどんな人？", "大場花菜はどんな人？", "佐々木舞香はなぜイコラブに入ったの？", "ツアー2024のセットリストは？", "2024年以降で衣織がセンターの曲", "メンバーの誕生日一覧", "ライブの持ち物は？", "何時ごろ行けばいい？", "箱推しって？", "内緒バナシと絶対アイドル辞めないで、どっちが先？", "野口衣織のテレビ出演は？", "イコノイジョイ2024のセトリは？", "今日の天気は？", "次のセンターは誰？", "斎藤さんの誕生日は？", "野口衣織と佐々木舞香の誕生日は？"];
  const problems = [];
  questions.forEach((question) => {
    const answer = answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
    const view = buildQaAnswerView(answer);
    findMissingInView(answer, view).forEach((missing) => problems.push(`${question}：消えた ${missing.slice(0, 40)}`));
    view.more.filter(isQaCautionText).forEach((sentence) => problems.push(`${question}：注意をたたんだ ${sentence.slice(0, 40)}`));
    if (view.leadKey.length > QA_VIEW_LIMITS.wholeBoldChars && view.leadRest) problems.push(`${question}：太字が長い`);
  });
  assertEqual(problems, [], "エンジンの答え：答えの文・行を消さない／注意をたたまない／太字は短く（いろいろな質問）");
  const glossary = answerQuestion("オンラインサイン会って何？", { today: TODAY });
  const view = buildQaAnswerView(glossary);
  assertEqual([view.lead.join("").length <= 100, view.cautions.some((line) => line.includes("公式の情報ではありません"))], [true, true], "エンジンの答え：「オンラインサイン会って何？」は短い結論＋見える注意（公式の情報ではありません）");
}

// 画面：まず答え・詳しく見る・根拠を見る・注意・続けて聞く
async function runScreenTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  box.style.width = "390px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    await askQaForTest("オンラインサイン会って何？");
    const card = box.querySelector(".qa-card");
    const more = box.querySelector(".qa-detail-more");
    assertEqual([more?.tagName, more?.open, more?.firstElementChild?.tagName, more?.querySelector("summary")?.textContent.includes("詳しく見る")], ["DETAILS", false, "SUMMARY", true], "画面：［詳しく見る］は details/summary で、はじめは閉じている");
    assertEqual(box.querySelector(".qa-card-text")?.textContent.includes("あとで送られてくる"), false, "画面：まず答えには、説明の続きを入れない");
    assertEqual(card?.textContent.includes("あとで送られてくる形が一般的です。"), true, "画面：説明の続きも画面から消さない（たたみの中）");
    assertEqual(box.querySelector(".qa-cautions")?.textContent.includes("公式の情報ではありません"), true, "画面：「公式の情報ではありません」は、たたまずに見える所に");
    assertEqual(Boolean(box.querySelector(".qa-cautions")?.closest("details")), false, "画面：注意は折りたたみの中に無い");
    const evidence = box.querySelector(".qa-evidence");
    assertEqual([evidence?.tagName, evidence?.open, evidence?.querySelector("summary")?.textContent.includes("根拠を見る"), Boolean(evidence?.querySelector(".qa-time"))], ["DETAILS", false, true, true], "画面：［根拠を見る］は閉じていて、かかった時間もその中");
    assertEqual(box.querySelector(".qa-card-text .qa-lead-key")?.textContent.endsWith("一つで、"), true, "画面：長いまず答えは、最初の区切りまでだけを太字に");
    assertEqual([...box.querySelectorAll(".qa-fold")].every((fold) => fold.tagName === "DETAILS" && fold.firstElementChild?.tagName === "SUMMARY"), true, "画面：たたむ欄は、どれも details/summary（読み上げで開け閉めが伝わる）");

    await askQaForTest("ツアー2024のセットリストは？");
    // v447：セトリは番号つきの一覧（display）で描く。先頭の10曲を見せて、残りは［すべて見る］の中（28曲すべてを画面に持つ）
    const songs = [...box.querySelectorAll(".qa-card .qa-display.is-list li")];
    const firstList = box.querySelector(".qa-card .qa-display-list-box > ol");
    assertEqual([songs.length, firstList?.querySelectorAll(":scope > li").length], [28, QA_DISPLAY_VISIBLE_ROWS], "画面：セットリストは先頭の数曲を見せて、28曲すべてを画面に持つ");
    assertEqual(box.querySelector(".qa-display-more summary")?.textContent, `すべて見る（あと ${28 - QA_DISPLAY_VISIBLE_ROWS}曲）`, "画面：［すべて見る（あとN曲）］");

    await askQaForTest("今日の天気は？");
    assertEqual([Boolean(box.querySelector(".qa-evidence")), Boolean(box.querySelector(".qa-time"))], [false, true], "画面：根拠の無い答えには［根拠を見る］を出さない（かかった時間は小さく残す）");

    await askQaForTest("野口衣織はどんな人？");
    assertEqual([box.querySelector(".qa-topic-name")?.textContent, box.querySelector(".qa-topic")?.hidden, box.querySelector(".qa-followups.is-continue .qa-followups-label")?.textContent], ["野口衣織", false, "続けて聞く：野口衣織について"], "画面：いまの話題と、続けて聞く欄に話題の名前");
    assertEqual(box.querySelector(".qa-card-text")?.textContent.includes("＝LOVE のメンバーです"), true, "画面：「どんな人？」は最初の文から");
    assertEqual(box.querySelectorAll(".qa-card b").length, 0, "画面：<b> を使わない（質問の文字を HTML として出さない決まりの確かめと同じ）");
    await askQaForTest("野口衣織がセンターの曲は？");
    const chips = [...box.querySelectorAll(".qa-followups.is-continue .qa-followup")].map((button) => button.textContent);
    assertEqual([chips.includes("センター曲は？"), chips.includes("誕生日は？")], [false, true], "画面：続けて聞く欄に、今聞いたのと同じ質問（「の」の有無だけ違う）を出さない");
  } finally {
    box.remove();
    resetQaScreenForTest();
  }
}

export async function runQaAnswerViewTests() {
  console.log("\n=== 質問AI：答えの画面（まず答え・詳しく見る・根拠を見る・注意を残す） ===");
  runSplitTests();
  runCautionTests();
  runViewTests();
  await runEngineAnswerTests();
  await runScreenTests();
}
