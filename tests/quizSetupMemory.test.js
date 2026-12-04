// js/quizSetupMemory.js と、設定画面の「基本と詳細」・貼り付く［開始する］・オリジナル問題の名前なし保存の回帰防止テスト
// （2026-12-04 v437 操作の見直しで新設）。
// ・純粋関数（保存値の整え方・実在する選択肢だけを使う・見出しの文・オンライン対戦の入力の初期値・セットの自動の名前）
// ・画面の配線（前回の設定を入れる／おすすめの設定に戻す／見出しの今の設定）を、テスト用の小さな部品で確かめる
// ・index.html の形（基本の設定は外・細かい設定は［詳細設定］の中・［開始する］と案内は貼り付く入れ物の中）
import { assertEqual } from "./test-utils.js";
import {
  QUIZ_SETUP_MEMORY_KEY,
  QUIZ_SETUP_FORMS,
  parseQuizSetupMemory,
  resolveRestoredSelection,
  isSameSelection,
  buildSetupSummaryText,
  restoreQuizSetup,
  resetQuizSetup,
  saveQuizSetupSelection,
  isQuizSetupAtDefault,
  refreshSetupDetailsSummary,
  resolveOnlineBattleCreateDefaults,
  ONLINE_BATTLE_CREATE_MEMORY_KEY,
  saveOnlineBattleCreateMemory,
  loadOnlineBattleCreateMemory,
} from "../js/quizSetupMemory.js";
import { buildDefaultPresetName, CUSTOM_QUIZ_TYPE } from "../js/customQuizPresets.js";

function runPureFunctionTests() {
  // ---- 保存値の整え方 ----
  assertEqual(parseQuizSetupMemory(null), {}, "保存が無ければ空");
  assertEqual(parseQuizSetupMemory("{壊れた"), {}, "壊れた JSON は空（画面を壊さない）");
  assertEqual(parseQuizSetupMemory("[1,2]"), {}, "配列は空");
  assertEqual(
    parseQuizSetupMemory(
      JSON.stringify({
        lyricsQuiz: { "lyrics-quiz-question-count": "20", "lyrics-quiz-answer-pool-size": 30, unknown: "x" },
        unknownMode: { a: "b" },
        timeAttack: "x",
      })
    ),
    { lyricsQuiz: { "lyrics-quiz-question-count": "20" } },
    "知らないモード・知らない name・文字列でない値は捨てる"
  );

  // ---- 実在する選択肢だけを使う ----
  assertEqual(
    resolveRestoredSelection(
      { a: "10", b: "999", c: "all" },
      { a: ["5", "10"], b: ["1", "2"], c: ["all"] }
    ),
    { a: "10", c: "all" },
    "今の画面に無い値（古い版の値など）は使わない"
  );
  assertEqual(resolveRestoredSelection(undefined, { a: ["5"] }), {}, "保存が無ければ何もしない");

  assertEqual(isSameSelection({ a: "1" }, { a: "1" }), true, "同じ設定");
  assertEqual(isSameSelection({ a: "1" }, { a: "2" }), false, "違う設定");
  assertEqual(isSameSelection({ a: "1" }, { a: "1", b: "x" }), false, "片方にしか無い項目があれば違う");

  assertEqual(buildSetupSummaryText([" 4択 ", "", "正解発表で\n曲を再生"]), "4択・正解発表で 曲を再生", "見出しの今の設定の文");

  // ---- オンライン対戦：［ルームを作る］の入力の初期値 ----
  const range = { minPlayers: 2, maxPlayers: 10 };
  assertEqual(
    resolveOnlineBattleCreateDefaults({ profileName: "みーこ", saved: { displayName: "前の名前", maxPlayers: 4 }, ...range }),
    { displayName: "みーこ", maxPlayers: 4 },
    "プレイヤー設定の名前があればそれを使い、人数は前回の値"
  );
  assertEqual(
    resolveOnlineBattleCreateDefaults({ profileName: "", saved: { displayName: " 前の名前 " }, ...range }),
    { displayName: "前の名前", maxPlayers: 2 },
    "プレイヤー設定の名前が無ければ前回の表示名、人数の記録が無ければ今までどおり2人"
  );
  assertEqual(
    resolveOnlineBattleCreateDefaults({ profileName: null, saved: { maxPlayers: 99 }, ...range }).maxPlayers,
    2,
    "範囲の外の人数は使わない"
  );
  assertEqual(
    resolveOnlineBattleCreateDefaults({ profileName: undefined, saved: { maxPlayers: "6" }, ...range }).maxPlayers,
    6,
    "文字の人数も数として読む"
  );

  // ---- オリジナル問題：名前を空欄のまま保存したときの名前 ----
  const day = new Date(2026, 11, 4);
  assertEqual(buildDefaultPresetName(CUSTOM_QUIZ_TYPE.INTRO, 4, day, []), "イントロのセット（4曲・12/4）", "イントロのセットの名前");
  assertEqual(buildDefaultPresetName(CUSTOM_QUIZ_TYPE.LYRICS_QUIZ, 12, day, []), "歌詞クイズのセット（12曲・12/4）", "歌詞クイズのセットの名前");
  assertEqual(
    buildDefaultPresetName(CUSTOM_QUIZ_TYPE.INTRO, 4, day, ["イントロのセット（4曲・12/4）", "イントロのセット（4曲・12/4） 2"]),
    "イントロのセット（4曲・12/4） 3",
    "同じ名前があれば番号を付けて区別する"
  );
  assertEqual(buildDefaultPresetName("unknown", 5, day, []), "イントロのセット（5曲・12/4）", "知らない種類はイントロとして名前を付ける");
}

// テスト用の小さな部品：ランダム再生の設定画面と同じ name のラジオ（初期値＝HTML の checked）
function buildFixture() {
  const root = document.createElement("div");
  root.id = "random-playback-setup-screen";
  root.hidden = true;
  root.innerHTML = `
    <fieldset><input type="radio" name="random-playback-question-count" value="5" checked>
      <input type="radio" name="random-playback-question-count" value="10">
      <input type="radio" name="random-playback-question-count" value="all"></fieldset>
    <details data-setup-details><summary><small data-setup-summary></small></summary>
      <fieldset><label><input type="radio" name="random-playback-category-filter" value="title-track" data-summary="表題のみ" checked> 表題曲のみ</label>
        <label><input type="radio" name="random-playback-category-filter" value="all"> 全曲</label></fieldset>
      <fieldset hidden><label><input type="radio" name="ux-test-hidden" value="x" checked> 見えない</label></fieldset>
    </details>`;
  document.body.appendChild(root);
  return root;
}

function radioValue(root, name) {
  return root.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
}

function runDomWiringTests() {
  const savedMemory = localStorage.getItem(QUIZ_SETUP_MEMORY_KEY);
  const savedOnline = localStorage.getItem(ONLINE_BATTLE_CREATE_MEMORY_KEY);
  // 本物の画面（tests.html には無い）と同じ name が document に無いことを確かめてから使う
  const already = document.querySelectorAll('input[name="random-playback-question-count"]').length;
  assertEqual(already, 0, "（前提）tests.html にはランダム再生の設定画面のラジオが無い");
  const root = buildFixture();
  try {
    // 前回の設定を入れる（実在しない値は無視）
    localStorage.setItem(
      QUIZ_SETUP_MEMORY_KEY,
      JSON.stringify({ randomPlayback: { "random-playback-question-count": "all", "random-playback-category-filter": "999" } })
    );
    assertEqual(restoreQuizSetup("randomPlayback"), true, "前回の設定を入れると、変わったことを返す");
    assertEqual(radioValue(root, "random-playback-question-count"), "all", "前回の出題数（全曲）になる");
    assertEqual(radioValue(root, "random-playback-category-filter"), "title-track", "実在しない値は使わず、初期値のまま");
    assertEqual(isQuizSetupAtDefault("randomPlayback"), false, "おすすめの設定と違う");

    // 見出しの今の設定：見えている fieldset だけ・data-summary があればそれを使う
    const details = root.querySelector("details");
    refreshSetupDetailsSummary(details);
    assertEqual(details.querySelector("[data-setup-summary]").textContent, "表題のみ", "見出しに今の設定（短い名前）が出る。隠れた欄は出さない");

    // 画面で選び直したら保存される
    root.querySelector('input[name="random-playback-category-filter"][value="all"]').checked = true;
    saveQuizSetupSelection("randomPlayback");
    assertEqual(
      JSON.parse(localStorage.getItem(QUIZ_SETUP_MEMORY_KEY)).randomPlayback,
      { "random-playback-question-count": "all", "random-playback-category-filter": "all" },
      "今の選択がこのモードの前回の設定として保存される"
    );
    refreshSetupDetailsSummary(details);
    assertEqual(details.querySelector("[data-setup-summary]").textContent, "全曲", "data-summary が無ければ選択肢の文字を使う");

    // おすすめの設定に戻す
    resetQuizSetup("randomPlayback");
    assertEqual(radioValue(root, "random-playback-question-count"), "5", "おすすめの設定（HTML の checked）へ戻る：出題数");
    assertEqual(radioValue(root, "random-playback-category-filter"), "title-track", "おすすめの設定へ戻る：カテゴリ");
    assertEqual(isQuizSetupAtDefault("randomPlayback"), true, "戻したあとはおすすめの設定と同じ");
    assertEqual(
      JSON.parse(localStorage.getItem(QUIZ_SETUP_MEMORY_KEY)).randomPlayback,
      undefined,
      "戻したら、このモードの前回の設定は消える（ほかのモードの記録には触らない）"
    );
    assertEqual(restoreQuizSetup("randomPlayback"), false, "記録が無ければ何も変えない");
    assertEqual(restoreQuizSetup("unknownMode"), false, "知らないモードは何もしない");

    // オンライン対戦の入力の記録
    localStorage.removeItem(ONLINE_BATTLE_CREATE_MEMORY_KEY);
    saveOnlineBattleCreateMemory({ maxPlayers: 4 });
    saveOnlineBattleCreateMemory({ displayName: "  みーこ  " });
    saveOnlineBattleCreateMemory({ displayName: "   " });
    assertEqual(loadOnlineBattleCreateMemory(), { maxPlayers: 4, displayName: "みーこ" }, "人数と表示名を別々に覚える。空の名前では上書きしない");
  } finally {
    root.remove();
    if (savedMemory === null) localStorage.removeItem(QUIZ_SETUP_MEMORY_KEY);
    else localStorage.setItem(QUIZ_SETUP_MEMORY_KEY, savedMemory);
    if (savedOnline === null) localStorage.removeItem(ONLINE_BATTLE_CREATE_MEMORY_KEY);
    else localStorage.setItem(ONLINE_BATTLE_CREATE_MEMORY_KEY, savedOnline);
  }
}

async function runIndexHtmlShapeTests() {
  const html = await (await fetch("index.html")).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  assertEqual(!!doc.querySelector('link[href="css/quizSetup.css"]'), true, "css/quizSetup.css を読み込んでいる");

  const START_IDS = {
    randomPlayback: "random-playback",
    outroQuiz: "outro-quiz",
    lyricsQuiz: "lyrics-quiz",
    instantChallenge: "instant-challenge",
    timeAttack: "time-attack",
  };
  // 毎回の基本（出題数・カテゴリ・ルール・再生時間）は外、細かい設定は［詳細設定］の中
  const IN_DETAILS = {
    lyricsQuiz: ["lyrics-quiz-answer-pool-size", "lyrics-quiz-reveal-audio"],
    instantChallenge: ["instant-challenge-answer-pool-size", "instant-challenge-reveal-audio"],
    timeAttack: ["time-attack-variant"],
  };
  for (const [modeId, form] of Object.entries(QUIZ_SETUP_FORMS)) {
    const screen = doc.getElementById(form.screenId);
    assertEqual(!!screen, true, `${modeId}：設定画面がある`);
    if (!screen) continue;
    for (const name of [...form.fields, ...form.resetOnlyFields]) {
      const radios = [...screen.querySelectorAll(`input[type="radio"][name="${name}"]`)];
      assertEqual(radios.length >= 2, true, `${modeId}：${name} のラジオがこの画面にある`);
      assertEqual(radios.filter((radio) => radio.hasAttribute("checked")).length, 1, `${modeId}：${name} のおすすめ（checked）は1つ`);
      const insideDetails = !!radios[0]?.closest("details");
      assertEqual(insideDetails, (IN_DETAILS[modeId] ?? []).includes(name), `${modeId}：${name} は${insideDetails ? "［詳細設定］の中" : "最初から見える所"}`);
    }
    const prefix = START_IDS[modeId];
    const sticky = screen.querySelector(".quiz-setup-start-sticky");
    assertEqual(!!sticky?.querySelector(`#${prefix}-start-button`), true, `${modeId}：［開始する］は貼り付く入れ物の中`);
    assertEqual(!!sticky?.querySelector(`#${prefix}-start-error`), true, `${modeId}：開始できないときの案内も、ボタンと一緒に見える所`);
    assertEqual(screen.querySelectorAll(`[data-quiz-setup-reset="${modeId}"]`).length, 1, `${modeId}：［おすすめの設定に戻す］がある`);
    assertEqual(screen.querySelector(`[data-quiz-setup-reset="${modeId}"]`)?.hasAttribute("hidden"), true, `${modeId}：［おすすめの設定に戻す］は最初は隠れている`);
    for (const details of screen.querySelectorAll("details[data-setup-details]")) {
      assertEqual(details.hasAttribute("open"), false, `${modeId}：［詳細設定］は最初は閉じている`);
      assertEqual(!!details.querySelector("summary [data-setup-summary]"), true, `${modeId}：［詳細設定］の見出しに今の設定を出す場所がある`);
    }
    const intro = screen.querySelector(".special-modes-intro");
    assertEqual((intro?.textContent.trim().length ?? 0) <= 40, true, `${modeId}：最初の説明は短い（40字以内）`);
  }

  // パーティー対戦：［開始前チェックへ］と案内は貼り付く入れ物の中
  const partySticky = doc.querySelector("#party-battle-setup-screen .quiz-setup-start-sticky");
  assertEqual(!!partySticky?.querySelector("#party-battle-setup-next-button"), true, "パーティー対戦：［開始前チェックへ］は貼り付く入れ物の中");
  assertEqual(!!partySticky?.querySelector("#party-battle-setup-error"), true, "パーティー対戦：案内も一緒");

  // オリジナル問題：［保存］［始める］は貼り付く帯の中・細かい設定は［詳細設定］の中・名前は任意
  const bar = doc.querySelector("#custom-quiz-screen .custom-quiz-action-bar.quiz-setup-start-sticky");
  assertEqual(!!bar?.querySelector("#custom-quiz-save-button") && !!bar?.querySelector("#custom-quiz-start-button"), true, "オリジナル問題：［保存］［始める］は貼り付く帯の中");
  assertEqual(!!bar?.querySelector("#custom-quiz-action-bar-count"), true, "オリジナル問題：帯に選んだ曲の数を出す場所がある");
  const cqDetails = doc.getElementById("custom-quiz-settings-details");
  for (const id of [
    "custom-quiz-distractor-mode-fieldset",
    "custom-quiz-answer-pool-size-fieldset",
    "custom-quiz-lyrics-reveal-audio-fieldset",
    "custom-quiz-instant-duration-fieldset",
    "custom-quiz-instant-answer-pool-size-fieldset",
    "custom-quiz-instant-reveal-audio-fieldset",
  ]) {
    assertEqual(!!cqDetails?.querySelector(`#${id}`), true, `オリジナル問題：${id} は［詳細設定］の中（id はそのまま）`);
  }
  assertEqual(cqDetails?.hasAttribute("open"), false, "オリジナル問題：［詳細設定］は最初は閉じている");
  assertEqual(doc.getElementById("custom-quiz-name-input")?.closest("label")?.textContent.includes("空欄なら自動で付きます"), true, "オリジナル問題：セット名は空欄でよいと分かる");
  assertEqual(doc.body.textContent.includes("母集団"), false, "オリジナル問題：「母集団」のような難しい言葉を画面に出さない");

  const sw = await (await fetch("sw.js")).text();
  assertEqual(sw.includes('"./css/quizSetup.css"') && sw.includes('"./js/quizSetupMemory.js"'), true, "sw.js の事前キャッシュに新しいファイルが入っている");
}

export async function runQuizSetupMemoryTests() {
  runPureFunctionTests();
  runDomWiringTests();
  await runIndexHtmlShapeTests();
}
