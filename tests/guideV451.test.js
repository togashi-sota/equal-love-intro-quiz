// 【2026-12-15 v451 guide】初心者向けの案内（本人の指示 §7）とホームの見直し（§8）のテスト。
//   - ホームの「はじめての方へ」（js/firstRunGuide.js）：初めての端末だけに出す・既存の人には出さない・［あとで］［スキップ］・中身はデータから
//   - 質問AI：はじめての人の「何から聴けばいい？」などに、データと画面で道案内する（js/qaBeginnerGuide.js）
//   - ホームの目次：右に続きがあるときの印（js/homeScreen.js の describeNavOverflow）
//   - 遊び方・機能ガイド：初回登録の画面が出る、と書かない・「はじめての案内をホームに出す」がある
import {
  hasRealAppDataKeys,
  decideFirstRunGuide,
  parseFirstRunGuideState,
  stateAfterLater,
  buildFirstRunGuideContent,
  AUTO_WRITTEN_KEYS,
  LATER_LIMIT,
  FIRST_RUN_GUIDE_KEY,
  markFirstRunGuideDone,
} from "../js/firstRunGuide.js";
import { readBeginnerAsk, answerBeginnerGuide, titleTrackFacts, gamesByNeeds } from "../js/qaBeginnerGuide.js";
import { isKnownAppGuideId } from "../js/qaAppGuide.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { describeNavOverflow } from "../js/homeScreen.js";
import { isBackupWorthyLogicalKey } from "../js/backupSync.js";
import { GUIDE_FIRST_STEPS } from "../js/data/guideContent.js";
import { GAME_GUIDE_MODES } from "../js/data/gameGuideContent.js";
import { SONGS, CATEGORY } from "../js/data/songs.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

function testFirstRunDecision() {
  // 判定に数えないキー（起動しただけで書かれる）だけなら、初めての端末
  assertEqual(hasRealAppDataKeys([]), false, "初回の案内: キーなし＝初めて");
  assertEqual(hasRealAppDataKeys(["equalLoveIntroQuiz.musicPlaybackHistory.v1", "equalLoveIntroQuiz.calendarHomeDigest.v1"]), false, "初回の案内: 音楽の診断の記録・カレンダーの控えは数えない（v428 から起動時に書かれる）");
  assertEqual(hasRealAppDataKeys(["equalLoveIntroQuiz.musicPlaybackHistory.v1", "equalLoveIntroQuiz.players"]), true, "初回の案内: 使ったデータ（players）があれば既存");
  assertEqual(hasRealAppDataKeys(["firebase:host", "other.key"]), false, "初回の案内: アプリ以外のキーは数えない");
  assertEqual(AUTO_WRITTEN_KEYS.has(FIRST_RUN_GUIDE_KEY), true, "初回の案内: 自分の印も数えない");
  assertEqual(isBackupWorthyLogicalKey(FIRST_RUN_GUIDE_KEY.replace("equalLoveIntroQuiz.", "")), false, "初回の案内: 案内の印は端末ごと（バックアップに入れない）");

  assertEqual(decideFirstRunGuide({ keys: ["equalLoveIntroQuiz.musicPlaybackHistory.v1"] }), { show: true, write: { status: "pending", later: 0 }, reason: "new" }, "初回の案内: 初めての端末には出して、出す印を保存");
  assertEqual(decideFirstRunGuide({ onboardingCompleted: true, keys: [] }).show, false, "初回の案内: 前の初回登録の完了の印がある端末（既存の人）には出さない");
  assertEqual(decideFirstRunGuide({ onboardingCompleted: true, keys: [] }).write, null, "初回の案内: 既存の人には何も書かない");
  assertEqual(decideFirstRunGuide({ keys: ["equalLoveIntroQuiz.history"] }).show, false, "初回の案内: 印が無くても使ったデータがあれば出さない");
  assertEqual(decideFirstRunGuide({ stored: { status: "pending", later: 1 }, onboardingCompleted: true, keys: ["equalLoveIntroQuiz.players"] }).show, true, "初回の案内: ［あとで］のあとは、使い始めていても次の起動でまた出す");
  assertEqual(decideFirstRunGuide({ stored: { status: "done", later: 0 }, keys: [] }).show, false, "初回の案内: ［スキップ］のあとは出さない");

  assertEqual(parseFirstRunGuideState("{broken"), null, "初回の案内: 壊れた値は無いのと同じ");
  assertEqual(parseFirstRunGuideState('{"status":"pending","later":-3}'), { status: "pending", later: 0 }, "初回の案内: 回数のおかしな値は 0");
  assertEqual(parseFirstRunGuideState('{"status":"other"}'), null, "初回の案内: 知らない状態は無いのと同じ");

  let state = { status: "pending", later: 0 };
  const seen = [];
  for (let i = 0; i < LATER_LIMIT; i += 1) {
    state = stateAfterLater(state);
    seen.push(state.status);
  }
  assertEqual(seen, [...Array(LATER_LIMIT - 1).fill("pending"), "done"], `初回の案内: ［あとで］は ${LATER_LIMIT} 回目で出さなくなる（しつこくしない）`);
}

// 【レビューの指摘】引き継ぎ・バックアップから戻せたら、印を done にする（再読み込みのあとに初めての案内を出さない）
function testMarkDoneAfterRestore() {
  const store = new Map();
  const storage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)) };
  store.set(FIRST_RUN_GUIDE_KEY, JSON.stringify({ status: "pending", later: 1 }));
  assertEqual(markFirstRunGuideDone(storage), true, "復元のあと: 印を書ける");
  const state = parseFirstRunGuideState(store.get(FIRST_RUN_GUIDE_KEY));
  assertEqual([state.status, state.later], ["done", 1], "復元のあと: 印は done（あとでの回数は残す）");
  assertEqual(decideFirstRunGuide({ stored: state, keys: [FIRST_RUN_GUIDE_KEY] }).show, false, "復元のあと: 再読み込みしても初めての案内は出ない");
  store.clear();
  markFirstRunGuideDone(storage);
  assertEqual(parseFirstRunGuideState(store.get(FIRST_RUN_GUIDE_KEY))?.status, "done", "復元のあと: 印が無かった端末でも done");
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  assertEqual(markFirstRunGuideDone(broken), false, "復元のあと: 保存できない端末でも止まらない");
}

function testFirstRunContent() {
  const content = buildFirstRunGuideContent();
  const audioCount = GAME_GUIDE_MODES.filter((mode) => mode.needs?.includes("audio")).length;
  assertEqual(content.rows.map((row) => row.kind), ["free", "audio", "lyrics"], "初回の案内: 音源なしでも／音源を入れると／歌詞を入れると の3行");
  assertEqual(content.rows[1].text.includes(`${audioCount}種類`), true, "初回の案内: 音源の要るゲームの数はゲームの説明データから数える");
  assertEqual(content.rows[2].text.startsWith("歌詞クイズ"), true, "初回の案内: 歌詞のデータで遊べるゲーム（歌詞クイズ）が先頭");
  // 【レビューの指摘】歌詞を入れると遊べるものは、実際に歌詞の問題を選べるゲームに合わせる（「だけで」と書かない）
  ["歌詞を読む", "カラオケ"].forEach((name) => {
    assertEqual(content.rows[2].text.includes(name), true, `初回の案内: 歌詞を入れると遊べるものに「${name}」`);
  });
  // 歌詞の問題を選べるゲーム（苦手曲を練習・オンライン対戦・1台で対戦・問題をつくる）の数は、ゲームの説明データから数える
  const lyricsOptionCount = GAME_GUIDE_MODES.filter((mode) => mode.needs?.includes("audio") && mode.needs.includes("lyrics") && !mode.needs.includes("calls")).length;
  assertEqual(lyricsOptionCount, 4, "ゲームの説明データ: 歌詞の問題を選べるゲームは4種類（苦手曲を練習・オンライン対戦・1台で対戦・問題をつくる）");
  assertEqual(content.rows[2].text.includes(`ほか${lyricsOptionCount}種類のゲームも、歌詞の問題で`), true, "初回の案内: 歌詞の問題を選べるゲームの数を書く");
  assertEqual(content.rows[2].text.includes("コールを覚える"), false, "初回の案内: コールが要るものは歌詞の行に入れない");
  assertEqual(content.rows.some((row) => row.text.includes("だけで")), false, "初回の案内: 「だけで」と書かない");
  assertEqual(/登録/.test(content.lead) && /あとから/.test(content.lead), true, "初回の案内: 登録しなくても使え、あとからできると書く");
  assertEqual(content.note.includes("遊び方・機能ガイド"), true, "初回の案内: 閉じても見直せる場所を書く");
}

function testBeginnerQuestions() {
  const cases = [
    ["初心者は何から聴けばいい？", "listen"],
    ["まず聴くべき曲は？", "listen"],
    ["おすすめの曲は？", "listen"],
    ["何を聴けばいい？", "listen"],
    ["音源がなくても何ができる？", "noAudio"],
    ["ライブに初めて行くけど何をすればいい？", "live"],
    ["はじめてのライブで気をつけることは？", "live"],
    ["推しメンの曲を覚えたい", "oshi"],
    ["はじめて使うけど何から始めればいい？", "start"],
    // 当てない質問（事実・その公演・名前つき）
    ["初めてのライブはいつ？", null],
    ["ちなみにそこで初めてライブしたのは何年？", null],
    ["この前はじめてライブ行ってきたんだけど 横浜スタジアムのやつ 一曲目なんだっけ", null],
    ["イントロクイズを始めるには？", null],
  ];
  cases.forEach(([question, expected]) => assertEqual(readBeginnerAsk(question), expected, `はじめての人の質問: 「${question}」→ ${expected}`));
  assertEqual(readBeginnerAsk("おすすめの曲は？", { hasNamedEntity: true }), null, "はじめての人の質問: 名前つき（「野口衣織のおすすめ」）は当てない");

  ["listen", "noAudio", "live", "oshi", "start"].forEach((kind) => {
    const question = cases.find((row) => row[1] === kind)[0];
    const answer = answerBeginnerGuide(question);
    assertEqual(answer.status === "answer" && answer.intent === "appGuideBeginner" && answer.beginnerKind === kind, true, `はじめての人の答え（${kind}）: 答えの形`);
    assertEqual(answer.actions.length >= 1 && answer.actions.every((action) => action.screen === "appFeature" && isKnownAppGuideId(action.params.featureId)), true, `はじめての人の答え（${kind}）: ボタンは今ある機能だけ`);
  });

  const facts = titleTrackFacts();
  const titleCount = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK).length;
  assertEqual(facts.count, titleCount, "はじめての人の答え: 表題曲の数は楽曲データから数える");
  const listen = answerBeginnerGuide("初心者は何から聴けばいい？");
  assertEqual(listen.text.includes("決まった正解はありません") && listen.text.includes(`${titleCount}曲`), true, "はじめての人の答え: おすすめを正解と言わず、数を添える");
  assertEqual(listen.details[0].startsWith("おすすめの理由：") && listen.details[0].includes("公式 MV"), true, "はじめての人の答え: おすすめの理由（データにある事実）を書く");
  assertEqual(listen.notes.some((note) => note.includes("決まった正解ではありません")), true, "はじめての人の答え: おすすめは作り手の案内だと書く");
  const games = gamesByNeeds();
  assertEqual(answerBeginnerGuide("音源がなくても何ができる？").details[0].includes(`${games.audio.length}種類`), true, "はじめての人の答え: 音源の要るゲームの数はゲームの説明データから");
  const live = answerBeginnerGuide("ライブに初めて行くけど何をすればいい？");
  assertEqual(live.details.some((line) => line.includes("予想ではありません")), true, "はじめての人の答え: 過去のセトリは次のライブの予想ではないと書く");
}

function testBeginnerThroughEngine() {
  loadSeedCalendarForQaTests();
  setQaNewsProvider(() => QA_FAKE_NEWS);
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  const ask = (question) => answerQuestion(question, { today: "2026-12-14", conversation: createQaConversation(), random: () => 0.5 });
  [
    ["初心者は何から聴けばいい？", "listen"],
    ["最近好きになったんだけど何を聴けばいい？", "listen"],
    ["おすすめの曲は？", "listen"],
    ["音源がなくても何ができる？", "noAudio"],
    ["初めてライブに行きます。何を準備すればいい？", "live"],
    ["推しメンの曲を覚えたい", "oshi"],
  ].forEach(([question, kind]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.beginnerKind], ["appGuideBeginner", kind], `質問AI（画面と同じ会話あり）: 「${question}」→ はじめての人の案内（${kind}）`);
  });
  // 今までの答えのまま（事実の質問・名前つき・使い方の案内）
  assertEqual(ask("初めてのライブはいつ？").intent, "firstLive", "質問AI: グループの初ステージの質問は今までどおり");
  assertEqual(ask("野口衣織のおすすめの曲は？").intent, "speculation", "質問AI: 名前つきのおすすめは今までどおり答えない");
  assertEqual(ask("イントロクイズを始めるには？").intent, "appGuide", "質問AI: イントロクイズの始め方は今までの使い方の案内");
  // 【レビューの指摘】前は拾えなかった言い方
  [
    ["入門におすすめの曲ある？", "listen"],
    ["初心者向けの曲を教えて", "listen"],
    ["曲のデータを入れてなくても使える？", "noAudio"],
    ["初心者だけどこのアプリの使い方は？", "start"],
  ].forEach(([question, kind]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.beginnerKind], ["appGuideBeginner", kind], `質問AI: 「${question}」→ はじめての人の案内（${kind}）`);
  });
  // 【レビューの指摘】聖地のおすすめは 9aca352 と同じ（聖地のおすすめで答える。表題曲の案内に取られない）
  [
    "初心者におすすめの聖地巡礼スポットは？",
    "聖地巡礼初心者です。おすすめの場所は？",
    "最近ファンになったばかりでおすすめの聖地を知りたい",
    "新規におすすめの聖地",
    "初めて聖地巡礼するならどこがおすすめ？",
    "初心者におすすめの聖地は？",
  ].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.status, answer.intent], ["answer", "seichiRecommend"], `質問AI: 「${question}」は聖地のおすすめのまま`);
  });
  // 【レビューの指摘】曲を聴くこと以外の「おすすめ」・定番曲・事実の質問には、はじめての人の案内を出さない（今までの答えのまま）
  [
    "新規ファンにおすすめのグッズは？",
    "初心者におすすめのゲームは？",
    "ライブの定番曲は？",
    "定番曲って何？",
    "初ライブの会場はどこ？",
    "初めてライブに行った時のセトリは？",
    "おすすめのMVは？",
    "初心者でも楽しめるライブ映像は？",
    "初心者におすすめのアルバムは？",
    "初めて聴いた曲が忘れられない",
    "新規加入メンバーは誰？",
    "最近ハマった曲の歌詞",
    "おすすめのカップリング曲は？",
    "推しの誕生日はいつ？",
    "初心者向けのペンライトの色は？",
    "初心者は何色のペンライトを持てばいい？",
    "新曲は何？",
    "初めてセンターになった曲は？",
    "初心者におすすめのライブ映像は？",
    "初心者におすすめのライブは？",
    "新規におすすめのメンバーは？",
    "初心者におすすめの写真の撮り方は？",
    "最近好きになったけどおすすめの番組は？",
  ].forEach((question) => {
    assertEqual(ask(question).intent === "appGuideBeginner", false, `質問AI: 「${question}」には、はじめての人の案内を出さない`);
  });
  const noAudio = answerBeginnerGuide("音源がなくても何ができる？");
  assertEqual(noAudio.details.some((line) => line.includes("だけで")), false, "はじめての人の答え: 「歌詞のデータだけで」と書かない");
  assertEqual(noAudio.details.some((line) => line.includes("苦手曲を練習") && line.includes("歌詞の問題なら")), true, "はじめての人の答え: 歌詞の問題を選べるゲームも書く");
}

function testNavOverflow() {
  assertEqual(describeNavOverflow({ scrollLeft: 0, clientWidth: 318, scrollWidth: 475 }), "right", "目次: 右に続きがあるときは印");
  assertEqual(describeNavOverflow({ scrollLeft: 157, clientWidth: 318, scrollWidth: 475 }), "", "目次: いちばん右まで動かしたら印なし");
  assertEqual(describeNavOverflow({ scrollLeft: 0, clientWidth: 1198, scrollWidth: 1198 }), "", "目次: 全部見えている（PC）ときは印なし");
}

async function testScreensAndGuide() {
  const step = GUIDE_FIRST_STEPS.find((item) => item.title === "名前と推しメンを登録する");
  assertEqual(/プロフィールを設定しよう/.test(step.text), false, "ガイド: 初回登録の画面が出る、と書かない（必須にしない）");
  assertEqual(step.text.includes("登録しなくても"), true, "ガイド: 登録しなくても遊べると書く");
  const guideSource = await fetchText("js/guideScreen.js");
  assertEqual(guideSource.includes("はじめての案内をホームに出す") && guideSource.includes("firstRunGuide: true"), true, "ガイド: 「はじめての人へ」に［はじめての案内をホームに出す］");
  const mainSource = await fetchText("js/main.js");
  assertEqual(/needsOnboarding\(\)/.test(mainSource), false, "main.js: 起動時に必須の登録画面へ送らない");
  assertEqual(mainSource.indexOf("initFirstRunGuideState();") > 0 && mainSource.indexOf("initFirstRunGuideState();") < mainSource.indexOf("\ninitPlayerScreen("), true, "main.js: 初めての端末かの判定は、players を作る初期化より先");
  assertEqual(mainSource.includes("open.firstRunGuide"), true, "main.js: ガイドの「はじめての案内をホームに出す」を扱う");
  ["引き継ぎが完了しました", "復元が完了しました"].forEach((done) => {
    const at = mainSource.indexOf(done);
    // 【v453 transfer】完了の文を作る直前（同じ関数の中）で印を付ける形になったので、「文の前後 400 文字以内にあり、再読み込みより前」を確かめる
    const markAt = mainSource.lastIndexOf("markFirstRunGuideDone();", at);
    assertEqual(at > 0 && markAt > 0 && at - markAt < 400 && markAt < mainSource.indexOf("window.location.reload()", at), true, `main.js: 「${done}」のあと、再読み込みの前に初めての案内の印を done にする`);
  });
  const html = await fetchText("index.html");
  assertEqual(/<section id="home-first-guide"[^>]*hidden>/.test(html), true, "index.html: 案内の入れ物は最初は隠しておく（既存の人に一瞬も出さない）");
  assertEqual(html.indexOf('class="home-intro-links"') < html.indexOf('id="home-first-guide"') && html.indexOf('id="home-first-guide"') < html.indexOf('id="home-games"'), true, "index.html: 案内はイントロクイズの箱（記録と使い方）の下・ほかのゲームの上（イントロクイズを下へ押し出さない）");
  const sw = await fetchText("sw.js");
  assertEqual(sw.includes('"./js/firstRunGuide.js"') && sw.includes('"./css/firstRunGuide.css"') && sw.includes('"./js/qaBeginnerGuide.js"'), true, "sw.js: 新しいファイルを一覧に登録");
  const css = await fetchText("css/firstRunGuide.css");
  assertEqual(/font-size:\s*0\.(6|7[0-4])/.test(css), false, "css: 文字は 12px（0.75rem）より小さくしない");
}

export async function runGuideV451Tests() {
  testFirstRunDecision();
  testFirstRunContent();
  testMarkDoneAfterRestore();
  testBeginnerQuestions();
  testBeginnerThroughEngine();
  testNavOverflow();
  await testScreensAndGuide();
}
