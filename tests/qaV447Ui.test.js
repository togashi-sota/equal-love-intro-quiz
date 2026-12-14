// 【v447 ui】質問AI の入力欄（複数行・Enter と日本語の変換・二重送信）、声の文が同じ入力欄に入ること、答えの形（display）の描き方のテスト。
//   ・入力欄の高さ・キーボードの代わりの見える高さは、ブラウザの部品で確かめる。iPhone の本物のキーボードでの動きは、このテストでは確かめていない
import { createQaComposerGuard, isSendEnter, qaInputMaxHeight, QA_INPUT_MAX_LINES, COMPOSITION_GRACE_MS } from "../js/qaComposer.js";
import { renderQaDisplay, normalizeQaDisplay, rankLabels, decideQaDisplayBar, formatQaDisplayValue, QA_DISPLAY_VISIBLE_ROWS } from "../js/qaDisplayView.js";
import { initQaScreen, openQaScreen, resetQaScreenForTest, getQaScreenParts, getQaScreenState, isQaBusyForTest, waitQaIdleForTest, renderQaAnswerForTest, askQaForTest, getQaAnswerForTest, QA_SAME_QUESTION_IGNORE_MS } from "../js/qaScreen.js";
import { attachQaVoiceInput, QA_VOICE_CONSENT, QA_VOICE_CONSENT_KEY } from "../js/qaVoiceInput.js";
import { assertEqual } from "./test-utils.js";

const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

function keyEvent(type, init) {
  return new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
}

function runComposerRuleTests() {
  const enter = { key: "Enter", keyCode: 13 };
  assertEqual(isSendEnter(enter, { now: 10000 }), true, "入力欄：ふつうの Enter は送る");
  assertEqual(isSendEnter({ ...enter, isComposing: true }, { now: 10000 }), false, "入力欄：変換中（isComposing）の Enter は送らない");
  assertEqual(isSendEnter({ key: "Enter", keyCode: 229 }, { now: 10000 }), false, "入力欄：keyCode 229（iOS Safari の変換の確定）の Enter は送らない");
  assertEqual(isSendEnter(enter, { composing: true, now: 10000 }), false, "入力欄：compositionstart〜end の間の Enter は送らない");
  assertEqual(isSendEnter(enter, { lastCompositionEnd: 10000 - 10, now: 10000 }), false, "入力欄：変換を確定した直後の Enter は送らない");
  assertEqual(isSendEnter(enter, { lastCompositionEnd: 10000 - COMPOSITION_GRACE_MS - 1, now: 10000 }), true, "入力欄：確定から少したった Enter は送る");
  assertEqual(isSendEnter({ ...enter, shiftKey: true }, { now: 10000 }), false, "入力欄：Shift＋Enter は送らない");
  assertEqual(isSendEnter({ key: "a" }, { now: 10000 }), false, "入力欄：Enter 以外は送らない");

  assertEqual(qaInputMaxHeight({ lineHeight: 24, padding: 14, viewportHeight: 844 }), 24 * QA_INPUT_MAX_LINES + 14, "入力欄の高さ：ふつうは最大6行");
  assertEqual(qaInputMaxHeight({ lineHeight: 24, padding: 14, viewportHeight: 400 }), 24 * 4 + 14, "入力欄の高さ：見える高さが低い（キーボードが出ている）ときは、見える高さの3割まで（行の途中で切らない）");
  assertEqual(qaInputMaxHeight({ lineHeight: 24, padding: 14, viewportHeight: 200 }), 24 * 3 + 14, "入力欄の高さ：とても低くても3行は見せる");
}

async function runComposerGuardTests() {
  const area = document.createElement("textarea");
  document.body.appendChild(area);
  let sent = 0;
  let clock = 100000;
  const guard = createQaComposerGuard({ input: area, onSubmit: () => sent++, now: () => clock });
  try {
    area.dispatchEvent(keyEvent("keydown", { key: "Enter", keyCode: 229 }));
    assertEqual(sent, 0, "入力欄：変換の確定の Enter（229）では送らない");
    area.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    area.dispatchEvent(keyEvent("keydown", { key: "Enter", keyCode: 13 }));
    assertEqual([sent, guard.isComposing()], [0, true], "入力欄：変換中の Enter では送らない");
    area.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    clock += 10;
    area.dispatchEvent(keyEvent("keydown", { key: "Enter", keyCode: 13 }));
    assertEqual(sent, 0, "入力欄：変換を確定した直後の Enter では送らない（確定と送信を区別）");
    clock += 1000;
    const event = keyEvent("keydown", { key: "Enter", keyCode: 13 });
    area.dispatchEvent(event);
    assertEqual([sent, event.defaultPrevented], [1, true], "入力欄：確定したあとの Enter で送る（改行は入れない）");
    const shift = keyEvent("keydown", { key: "Enter", keyCode: 13, shiftKey: true });
    area.dispatchEvent(shift);
    assertEqual([sent, shift.defaultPrevented], [1, true], "入力欄：Shift＋Enter は送らず、改行も入れない");
    // Android の一部のキーボード：keydown が来ず、beforeinput の改行だけ
    clock += 1000;
    const before = new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertLineBreak" });
    area.dispatchEvent(before);
    assertEqual([sent, before.defaultPrevented], [2, true], "入力欄：keydown を出さないキーボードの改行（beforeinput）でも送り、改行は入れない");
    area.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    area.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertParagraph" }));
    assertEqual(sent, 2, "入力欄：変換中の改行（beforeinput）では送らない");
    area.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    area.value = "一行目\n二行目\r\n三";
    guard.stripNewlines();
    assertEqual(area.value, "一行目 二行目 三", "入力欄：貼り付けた改行は空白にする");
  } finally {
    guard.destroy();
    area.remove();
  }
}

function mountScreen(width = 320) {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  box.style.top = "0";
  box.style.width = `${width}px`;
  document.body.appendChild(box);
  const opened = [];
  resetQaScreenForTest();
  initQaScreen({ container: box }, { onOpenTarget: (target) => opened.push(target) });
  const savedScreen = document.body.dataset.screen;
  document.body.dataset.screen = "qa";
  openQaScreen();
  return {
    box,
    opened,
    cleanup() {
      resetQaScreenForTest();
      box.remove();
      if (savedScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = savedScreen;
    },
  };
}

async function runScreenComposerTests() {
  const ui = mountScreen(320);
  try {
    const { form, input, submit } = getQaScreenParts();
    assertEqual([input.tagName, input.rows, input.maxLength, input.enterKeyHint, input.id], ["TEXTAREA", 1, 120, "send", "qa-input"], "入力欄：複数行の入力欄（textarea・はじめは1行・120字まで・キーボードの［送信］）");
    const bar = form.querySelector(".qa-composer-bar");
    assertEqual([Boolean(bar?.contains(submit)), Boolean(bar?.querySelector(".qa-voice-button")), bar?.querySelector(".qa-voice-button")?.nextElementSibling === submit], [true, true, true], "入力欄：［マイク］［質問する］は入力欄の下の行の右（文が長くなってもボタンの位置は同じ）");
    const oneLine = input.getBoundingClientRect().height;
    input.value = "イコラブの今のメンバーの中で、2024年以降にセンターを務めた曲がある人を、身長が高い順に並べて教えてください";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const grown = input.getBoundingClientRect().height;
    assertEqual([grown > oneLine * 1.8, input.scrollHeight <= input.clientHeight + 1], [true, true], "入力欄：長くなると自動で高くなり、全文が見える（前半が隠れない）");
    input.value = "あ".repeat(120);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
    assertEqual([Math.round(input.getBoundingClientRect().height) <= Math.round(lineHeight * 6 + 16), input.style.overflowY], [true, "auto"], "入力欄：とても長いときは最大6行で止まり、欄の中でスクロール");
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    assertEqual([Math.round(input.getBoundingClientRect().height), input.dataset.lines], [Math.round(oneLine), "1"], "入力欄：短くすると1行に戻る");

    // 送る：入力欄を空にして、キーボードを閉じる（入力欄から外す）。答えには質問の全文
    const longQuestion = "イコラブメンバーの身長順は？";
    input.focus();
    input.value = longQuestion;
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    assertEqual([input.value, document.activeElement === input, submit.disabled, isQaBusyForTest()], ["", false, true, true], "送信：送ったら入力欄を空にし、キーボードを閉じ（入力欄から外す）、答えを作る間は［質問する］を止める");
    // 答えを作っている間の2回目は無視（二重送信しない）
    input.value = "別の質問";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await waitQaIdleForTest();
    await tick(10);
    assertEqual([getQaScreenState().question, submit.disabled], [longQuestion, false], "送信：答えを作っている間に押しても、2回目は送らない");
    assertEqual(input.value, "別の質問", "送信：止めている間に打った文は消さない");
    const card = ui.box.querySelector(".qa-card");
    assertEqual(ui.box.querySelector(".qa-card-question")?.textContent, `Q. ${longQuestion}`, "答え：質問の全文を出す（省略しない）");
    // 同じ文の連打は無視
    input.value = longQuestion;
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await waitQaIdleForTest();
    assertEqual(ui.box.querySelector(".qa-card") === card, true, "送信：同じ文をすぐ続けて送っても、もう一度は答えない（連打を無視）");
    // 空のまま送っても、答えは消さない
    input.value = "  ";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await waitQaIdleForTest();
    assertEqual(Boolean(ui.box.querySelector(".qa-card")), true, "送信：空のまま送っても、前の答えは消さない");
    assertEqual(QA_SAME_QUESTION_IGNORE_MS > 0 && QA_SAME_QUESTION_IGNORE_MS <= 2000, true, "送信：連打を無視する時間は短い（わざと聞き直すのは妨げない）");

    // 答えられなかったときは［質問を直す］で入力欄に戻せる
    await askQaForTest("今日の天気は？");
    const edit = ui.box.querySelector(".qa-edit-question");
    assertEqual(Boolean(edit), true, "答え：答えられなかったときは［質問を直す］");
    edit.click();
    assertEqual([input.value, document.activeElement === input], ["今日の天気は？", true], "答え：［質問を直す］で質問を入力欄に戻す");
    input.blur();
    await askQaForTest("野口衣織の誕生日は？");
    assertEqual(ui.box.querySelector(".qa-edit-question"), null, "答え：答えが出たときは［質問を直す］を出さない（画面を増やさない）");

    // 「できること・できないこと」は閉じた欄
    const limits = ui.box.querySelector(".qa-limits");
    assertEqual([limits?.tagName, limits?.open, limits?.textContent.includes("生成AI") || ui.box.querySelector(".qa-about")?.textContent.includes("生成AI")], ["DETAILS", false, true], "画面：できること・できないことは閉じた欄（入力欄と例を先に）。生成AIではないことは一番上に見える");
  } finally {
    ui.cleanup();
  }
}

// 声の文を同じ入力欄に入れる（偽の音声認識）
async function runVoiceInFieldTests() {
  const instances = [];
  class FakeRecognition {
    constructor() {
      this.abortCalls = 0;
      this.stopCalls = 0;
      instances.push(this);
    }
    start() {}
    stop() {
      this.stopCalls++;
    }
    abort() {
      this.abortCalls++;
    }
  }
  const map = new Map([[QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE]]);
  const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: (key) => map.delete(key) };
  const root = document.createElement("div");
  root.style.position = "absolute";
  root.style.left = "-9999px";
  const form = document.createElement("form");
  const input = document.createElement("textarea");
  const bar = document.createElement("div");
  const submit = document.createElement("button");
  submit.type = "submit";
  bar.appendChild(submit);
  form.append(input, bar);
  const host = document.createElement("div");
  root.append(form, host);
  document.body.appendChild(root);
  let submits = 0;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submits++;
  });
  let changes = 0;
  const voice = attachQaVoiceInput({ form, input, submitButton: submit, host, win: { webkitSpeechRecognition: FakeRecognition }, storage, isActiveScreen: () => true, onTextChange: () => changes++ });
  const interim = (text) => ({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: false })] });
  const final = (text) => ({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
  try {
    assertEqual(voice.button.parentNode === bar && voice.button.nextSibling === submit, true, "音声：マイクは［質問する］のすぐ前（入力欄の下の行）");
    voice.button.click();
    instances[0].onstart();
    instances[0].onresult(interim("イコラブの身長"));
    assertEqual([input.value, input.classList.contains("is-interim"), form.classList.contains("is-voice-listening"), host.querySelectorAll("input, textarea").length], ["イコラブの身長", true, true, 0], "音声：認識の途中の文は同じ入力欄に薄い色で入る（別の欄を出さない）");
    instances[0].onresult(final("イコラブの身長順は"));
    instances[0].onend();
    assertEqual([input.value, input.classList.contains("is-interim"), submits, changes > 0], ["イコラブの身長順は", false, 0, true], "音声：確定したら普通の文になり、自動では送らない（高さも合わせる）");
    assertEqual(host.textContent.includes("自動では質問しません"), false, "音声：入れたあと毎回の説明は出さない");

    // カーソルの位置に差し込む（打った文の続きに話す）
    input.value = "野口衣織の";
    input.setSelectionRange(5, 5);
    voice.button.click();
    instances[1].onstart();
    instances[1].onresult(interim("誕生"));
    assertEqual(input.value, "野口衣織の誕生", "音声：途中の文も、カーソルの位置に入る");
    instances[1].onresult(final("誕生日は"));
    instances[1].onend();
    assertEqual(input.value, "野口衣織の誕生日は", "音声：認識した文はカーソルの位置に入る（打った文は消えない）");
    host.querySelector(".qa-voice-undo")?.click();
    assertEqual(input.value, "野口衣織の", "音声：［元に戻す］で話す前の文に戻せる");

    // 聞いている途中で文字を打ったら、認識を止めて打った文を残す
    voice.button.click();
    instances[2].onstart();
    instances[2].onresult(interim("あいう"));
    input.value = "野口衣織の年齢";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    assertEqual([instances[2].abortCalls, voice.getState().listening, input.value, input.classList.contains("is-interim")], [1, false, "野口衣織の年齢", false], "音声：聞いている途中で打ったら、認識を止めて打った文をそのまま使う");

    // 失敗：途中の文を見せていたら、話す前の文に戻し、短い1行のお知らせ
    voice.button.click();
    instances[3].onstart();
    instances[3].onresult(interim("ざざ"));
    instances[3].onerror({ error: "not-allowed" });
    // 途中の文はあるが、拒否で止まった → 途中の文は入れる（iPhone は確定が来ないことがあるため）。拒否のお知らせは、文が無いときだけ
    instances[3].onend();
    voice.button.click();
    instances[4].onstart();
    const beforeText = input.value;
    instances[4].onerror({ error: "no-speech" });
    instances[4].onend();
    const status = host.querySelector(".qa-voice-status-text")?.textContent ?? "";
    assertEqual([input.value, status.includes("聞き取れません"), status.includes("文字で入力"), status.length <= 40], [beforeText, true, true, true], "音声：聞き取れないときは入力欄をそのままにして、短い1行で「文字で入力できます」");
    input.value = beforeText + "x";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    assertEqual(host.querySelector(".qa-voice-status")?.hidden, true, "音声：打ち始めたら失敗のお知らせを消す（すぐ文字入力に戻れる）");
    voice.button.click();
    instances[5].onerror({ error: "not-allowed" });
    instances[5].onend();
    const denied = host.querySelector(".qa-voice-status");
    assertEqual([denied.querySelector(".qa-voice-status-text")?.textContent, Boolean(denied.querySelector("details.qa-voice-error-more")), denied.querySelector("details")?.open], ["マイクが許可されていません。文字で入力できます。", true, false], "音声：許可の拒否は短い1行。許可し直す方法は［くわしく］の中（OS の許可は回避しない）");
    assertEqual(submits, 0, "音声：どの流れでも自動では送らない");
  } finally {
    voice.destroy();
    root.remove();
  }
}

// 答えの形（display）
function sampleHeights() {
  return {
    type: "ranking",
    title: "今のメンバーの身長（高い順）",
    columns: [{ key: "height", label: "身長", unit: "cm", num: true }],
    bar: { key: "height" },
    rows: [
      { rank: 1, name: "髙松瞳", values: { height: 163 } },
      { rank: 2, name: "野口衣織", values: { height: 161 } },
      { rank: 3, name: "大場花菜", values: { height: 160 } },
      { rank: 3, name: "音嶋莉沙", values: { height: 160 } },
      { rank: 5, name: "瀧脇笙古", values: { height: 158 } },
      { rank: 10, name: "山本杏奈", values: { height: 149.5 } },
      { rank: 11, name: "（テスト）", values: {} },
    ],
  };
}

function runDisplayTests() {
  assertEqual([normalizeQaDisplay(null), normalizeQaDisplay({ type: "pie", rows: [{ name: "A" }] }), normalizeQaDisplay({ type: "list", rows: [] })], [null, null, null], "答えの形：形が無い・知らない形・行が無いときは描かない（今までどおり文で描く）");
  assertEqual(rankLabels([{ rank: 1 }, { rank: 2 }, { rank: 2 }, { rank: 4 }]).map((entry) => `${entry.label}${entry.tie ? "タイ" : ""}`), ["1位", "2位タイ", "2位タイ", "4位"], "答えの形：同じ順位は「タイ」");
  assertEqual(rankLabels([{}, {}]).map((entry) => entry.label), ["1位", "2位"], "答えの形：順位が無ければ並び順");
  assertEqual([formatQaDisplayValue(156.2, { unit: "cm" }), formatQaDisplayValue(null, { unit: "cm" }), formatQaDisplayValue("2000年4月26日", {})], ["156.2cm", "登録なし", "2000年4月26日"], "答えの形：数値に単位を付ける・値が無いときは推測せず「登録なし」");

  const heights = normalizeQaDisplay(sampleHeights());
  assertEqual(decideQaDisplayBar(heights), null, "答えの形：身長のように差が小さい（最小が最大の8割より大きい）ときは棒を付けない（読みやすくならない）");
  const counts = normalizeQaDisplay({ type: "ranking", columns: [{ key: "n", label: "センター曲", unit: "曲", num: true }], bar: { key: "n" }, rows: [{ name: "A", values: { n: 15 } }, { name: "B", values: { n: 6 } }, { name: "C", values: { n: 2 } }] });
  assertEqual(decideQaDisplayBar(counts), { key: "n", max: 15 }, "答えの形：数の差が大きいときは細い棒を付ける");

  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  box.style.width = "246px"; // iPhone SE（320）の答えのカードの中の幅
  document.body.appendChild(box);
  try {
    const node = renderQaDisplay(sampleHeights());
    box.appendChild(node);
    const rows = [...node.querySelectorAll(".qa-display-rank-row")];
    assertEqual([node.tagName, node.dataset.type, rows.length, node.querySelector(".qa-display-title")?.textContent], ["SECTION", "ranking", 7, "今のメンバーの身長（高い順）"], "順位：順位つきの縦の一覧（題つき）");
    // 【v449 qa2】同じ順位は同じ数字だけ（「タイ」の札は出さない。本人の指示 1）。読み上げには「同じ順位」
    assertEqual(rows.map((row) => row.querySelector(".qa-display-rank").textContent), ["1位", "2位", "3位", "3位", "5位", "10位", "11位"], "順位：同じ身長は同じ順位（同じ数字だけ）");
    assertEqual(rows.map((row) => row.querySelector(".qa-display-rank").getAttribute("aria-label")), [null, null, "3位（同じ順位）", "3位（同じ順位）", null, null, null], "順位：同じ順位は読み上げで「同じ順位」");
    assertEqual(rows.map((row) => row.querySelector(".qa-display-value").textContent), ["163cm", "161cm", "160cm", "160cm", "158cm", "149.5cm", "登録なし"], "順位：値は単位つき・登録の無い値は「登録なし」");
    assertEqual(rows.map((row) => row.classList.contains("is-top")), [true, true, true, true, false, false, false], "順位：上位3位の色は順位で決める（同じ3位の2人とも）");
    assertEqual(rows[6].querySelector(".qa-display-value").classList.contains("is-missing"), true, "順位：登録の無い値は小さく薄く（推測の値と見間違えない）");
    const rights = rows.slice(0, 6).map((row) => Math.round(row.querySelector(".qa-display-value").getBoundingClientRect().right));
    assertEqual(new Set(rights).size, 1, "順位：数値は右にそろう");
    assertEqual([node.querySelectorAll(".qa-display-bar").length, box.scrollWidth <= box.clientWidth + 1], [0, true], "順位：棒なし・SE の幅で横にはみ出さない");

    box.replaceChildren();
    const long = renderQaDisplay({ type: "ranking", columns: [{ key: "v", label: "数", num: true }], rows: Array.from({ length: 20 }, (_, index) => ({ name: `項目${index + 1}`, values: { v: 20 - index } })) });
    box.appendChild(long);
    assertEqual([long.querySelectorAll(":scope > div > ol > li").length, Boolean(long.querySelector("details.qa-display-more")), long.querySelector("details.qa-display-more summary")?.textContent], [QA_DISPLAY_VISIBLE_ROWS, true, `すべて見る（あと ${20 - QA_DISPLAY_VISIBLE_ROWS}人・件）`], "順位：長い一覧は最初の10件＋［すべて見る］");

    box.replaceChildren();
    const table = renderQaDisplay({ type: "table", title: "比べる", columns: [{ key: "h", label: "身長", unit: "cm", num: true }, { key: "age", label: "年齢", unit: "歳", num: true }, { key: "color", label: "色" }], rows: [{ name: "野口衣織", values: { h: 161, age: 26, color: "紫" } }, { name: "齊藤なぎさ（卒業メンバー・とても長い名前の例）", values: { h: 156, age: 22, color: "ピンク" } }] });
    box.appendChild(table);
    const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent);
    assertEqual([heads.length, heads.slice(1), table.querySelector("tbody tr .qa-display-row-note")?.textContent], [3, ["身長", "年齢"], "色 紫"], "表：見える列は名前を入れて3つまで。入りきらない列は行の下に小さく");
    assertEqual(box.scrollWidth <= box.clientWidth + 1, true, "表：SE の幅でも横スクロールしない（長い名前は折り返す）");

    box.replaceChildren();
    const single = renderQaDisplay({ type: "single", title: "一番背が高い", columns: [{ key: "h", label: "身長", unit: "cm", num: true }], rows: [{ name: "髙松瞳", values: { h: 163 } }] });
    box.appendChild(single);
    const nameSize = parseFloat(getComputedStyle(single.querySelector(".qa-display-single-name")).fontSize);
    assertEqual([single.querySelector(".qa-display-single-name")?.textContent, single.querySelector(".qa-display-single-value")?.textContent, nameSize >= 20], ["髙松瞳", "163cm", true], "1つ：名前と値を大きく");

    box.replaceChildren();
    const opened = [];
    const steps = renderQaDisplay({ type: "steps", rows: [{ name: "ホームの「思い出の写真・動画」を開く", href: { screen: "photo" } }, { name: "公式サイトで確かめる", href: "https://example.com/" }, { name: "写真を選ぶ" }] }, { onOpenTarget: (target) => opened.push(target), toTarget: (href) => ({ kind: "test", screen: href.screen }) });
    box.appendChild(steps);
    const items = [...steps.querySelectorAll("li")];
    assertEqual([items.length, items[0].querySelector("button.qa-display-step-open")?.textContent, items[1].querySelector("a")?.target, items[2].querySelector(".qa-display-step-open")], [3, "開く →", "_blank", null], "手順：番号つき・画面へのボタン・外のページはリンク・開く先が無い手順はボタンなし");
    items[0].querySelector("button").click();
    assertEqual(opened, [{ kind: "test", screen: "photo" }], "手順：ボタンで、その画面を開く");
    const noTarget = renderQaDisplay({ type: "steps", rows: [{ name: "知らない画面", href: { screen: "nope" } }] }, { toTarget: () => null });
    assertEqual(noTarget.querySelector(".qa-display-step-open"), null, "手順：開けない行き先はボタンにしない（無い画面を案内しない）");

    box.replaceChildren();
    const list = renderQaDisplay({ type: "list", columns: [{ key: "d", label: "発売" }], rows: [{ name: "<b>曲</b>", values: { d: "2024年" }, note: "メモ" }] });
    box.appendChild(list);
    assertEqual([list.querySelectorAll("b").length, list.querySelector(".qa-display-name")?.textContent, list.querySelector(".qa-display-list-values")?.textContent], [0, "<b>曲</b>", "発売 2024年"], "一覧：文字は HTML として出さない");
  } finally {
    box.remove();
  }
}

// struct 係の display の形（tie・highlight・note・memberId などの id・numbered・breakdown）をそのまま描く
function runStructShapeTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  box.style.width = "246px";
  document.body.appendChild(box);
  try {
    // tie は struct の印を使う（同じ値でも tie:false なら「同じ順位」にしない）。note の「同じ順位」「登録なし」は順位・値と重ねない
    const ranking = renderQaDisplay({ type: "ranking", columns: [{ key: "value", label: "身長", unit: "cm", num: true }], rows: [
      { rank: 1, name: "A", memberId: "m-a", values: { value: 163 }, highlight: true },
      { rank: 2, name: "B", values: { value: 160 }, tie: true, note: "同じ順位" },
      { rank: 2, name: "C", values: { value: 160 }, tie: true, note: "同じ順位" },
      { rank: 4, name: "D", values: {}, note: "登録なし" },
    ] });
    box.appendChild(ranking);
    const rows = [...ranking.querySelectorAll(".qa-display-rank-row")];
    // 【v449 qa2】tie:true は同じ数字＋読み上げの「同じ順位」（「タイ」の札はやめた）
    assertEqual(rows.map((row) => [row.querySelector(".qa-display-rank").textContent, row.querySelector(".qa-display-rank").getAttribute("aria-label")]), [["1位", null], ["2位", "2位（同じ順位）"], ["2位", "2位（同じ順位）"], ["4位", null]], "struct の形：tie:true は同じ数字（読み上げで同じ順位）");
    assertEqual(rows.map((row) => row.querySelector(".qa-display-row-note")?.textContent ?? ""), ["", "", "", ""], "struct の形：「同じ順位」「登録なし」の注記は、タイの札・登録なしの値と二重に出さない");
    assertEqual([rows[0].classList.contains("is-highlight"), rows[1].classList.contains("is-highlight")], [true, false], "struct の形：highlight の行に印");
    assertEqual(rankLabels([{ rank: 1, tie: false }, { rank: 1, tie: false }]).map((entry) => entry.tie), [false, false], "struct の形：tie:false と書いてあれば数えない");

    // numbered（セトリ）：番号・曲名・右の札（アンコール）。songId で曲を開く
    box.replaceChildren();
    const opened = [];
    const setlist = renderQaDisplay({ type: "list", numbered: true, title: "セトリ", rows: [
      { rank: 1, name: "曲1", songId: "s1" },
      { rank: 2, name: "曲2" },
      { rank: 3, name: "曲3", songId: "s3", note: "アンコール" },
    ] }, { onOpenTarget: (target) => opened.push(target), toTarget: (href) => ({ kind: href.screen, ...href.params }) });
    box.appendChild(setlist);
    const items = [...setlist.querySelectorAll("ol.qa-display-list.is-numbered > li")];
    assertEqual(items.map((item) => item.querySelector(".qa-display-num")?.textContent), ["1", "2", "3"], "struct の形：numbered は番号つきの一覧");
    assertEqual([items[2].querySelector(".qa-display-list-tag")?.textContent, items[0].querySelector(".qa-display-list-tag")], ["アンコール", null], "struct の形：セトリの区切り（アンコール）は右の札");
    assertEqual([items[0].querySelector("button.qa-display-name")?.textContent, items[1].querySelector("button")], ["曲1", null], "struct の形：一覧の songId は曲を開くボタン（id の無い行はただの文字）");
    items[0].querySelector("button").click();
    assertEqual(opened, [{ kind: "song", songId: "s1" }], "struct の形：押すとその曲を開く");
    assertEqual(box.scrollWidth <= box.clientWidth + 1, true, "struct の形：セトリは SE の幅で横にはみ出さない");

    // 予定：日付・時間は見出しなしで名前の上、出演者は「見出し 値」、url は外のリンク
    box.replaceChildren();
    const events = renderQaDisplay({ type: "list", columns: [{ key: "date", label: "日付" }, { key: "time", label: "時間" }, { key: "members", label: "出演" }], rows: [
      { name: "テレビ出演", values: { date: "12月14日（日）", time: "18:00", members: "A・B" }, href: "https://example.com/" },
    ] });
    box.appendChild(events);
    assertEqual([events.querySelector(".qa-display-list-when")?.textContent, events.querySelector(".qa-display-list-values")?.textContent, events.querySelector("a.qa-display-name")?.target], ["12月14日（日） 18:00", "出演 A・B", "_blank"], "struct の形：予定は日付・時間を先に、出演者は見出しつき、公式のページは外のリンク");

    // breakdown：本体の下に閉じた［内訳を見る］。中は同じ描き方
    box.replaceChildren();
    const counting = renderQaDisplay({ type: "single", title: "160cm以上", rows: [{ name: "3人" }], breakdown: { type: "list", rows: [{ name: "A", memberId: "a" }, { name: "B", memberId: "b" }, { name: "C", memberId: "c" }] } });
    box.appendChild(counting);
    const fold = counting.querySelector("details.qa-display-breakdown");
    assertEqual([counting.querySelector(".qa-display-single-name")?.textContent, Boolean(fold), fold?.open, fold?.querySelector("summary")?.textContent, fold?.querySelectorAll("li").length], ["3人", true, false, "内訳を見る（3人）", 3], "struct の形：breakdown は閉じた［内訳を見る］で、中に一覧");
    assertEqual(normalizeQaDisplay({ type: "list", rows: [{ name: "x" }], breakdown: { type: "list", rows: [{ name: "y" }], breakdown: { type: "list", rows: [{ name: "z" }] } } }).breakdown.breakdown, null, "struct の形：内訳の中の内訳は描かない（1段だけ）");

    // 比べる表：値が「登録なし」の文字でも小さく薄く。highlight の行に印
    box.replaceChildren();
    const compare = renderQaDisplay({ type: "table", columns: [{ key: "h", label: "身長", unit: "cm", num: true }, { key: "age", label: "年齢", unit: "歳", num: true }], rows: [{ name: "A", values: { h: 160, age: "登録なし" }, highlight: true }, { name: "B", values: { h: 158, age: 20 } }] });
    box.appendChild(compare);
    const trs = [...compare.querySelectorAll("tbody tr")];
    assertEqual([trs[0].classList.contains("is-highlight"), trs[0].querySelectorAll("td")[1].classList.contains("is-missing"), trs[0].querySelectorAll("td")[1].textContent], [true, true, "登録なし"], "struct の形：比べる表の「登録なし」は薄く・highlight の行に印");
  } finally {
    box.remove();
  }
}

// 画面の中：display がある答えは、一覧の文の行を表・順位に置きかえる（答えの文は残す）。display が無い答えは今まで通り
async function runScreenDisplayTests() {
  const ui = mountScreen(320);
  try {
    const base = { status: "answer", intent: "memberRanking", question: "メンバーの身長順は？", text: "今のメンバー10人を、身長の高い順に並べました。", details: ["身長の順（高い順）：髙松瞳 163cm・野口衣織 161cm"], evidence: [], links: [], candidates: [], related: [], tookMs: 1, understood: [], checks: [] };
    renderQaAnswerForTest({ ...base, display: sampleHeights() });
    const card = ui.box.querySelector(".qa-card");
    assertEqual([Boolean(card.querySelector(".qa-display.is-ranking")), card.querySelector("#qa-answer-text")?.textContent, card.querySelector(".qa-details"), card.querySelector(".qa-display")?.previousElementSibling?.classList.contains("qa-lead")], [true, base.text, null, true], "画面：順位の答えは、最初の文のすぐ下に順位の一覧（文の一覧は出さない・答えの文は残す）");
    renderQaAnswerForTest({ ...base, display: { type: "single", columns: [{ key: "h", unit: "cm", num: true }], rows: [{ name: "髙松瞳", values: { h: 163 } }] } });
    const lead = ui.box.querySelector(".qa-lead");
    assertEqual([lead.firstElementChild?.classList.contains("qa-display"), Boolean(lead.querySelector("#qa-answer-text.is-with-display"))], [true, true], "画面：1つの答えは名前と値を先に大きく、文はその下");
    renderQaAnswerForTest({ ...base, display: { type: "single", note: "注記", rows: [{ name: "3人" }], breakdown: { type: "list", rows: [{ name: "A" }, { name: "B" }] } } });
    const order = [...ui.box.querySelector(".qa-lead").children].map((node) => node.classList.contains("qa-display") ? "display" : node.id === "qa-answer-text" ? "text" : node.classList.contains("qa-display-note") ? "note" : node.classList.contains("qa-display-breakdown") ? "breakdown" : "other");
    assertEqual(order.slice(0, 4), ["display", "text", "note", "breakdown"], "画面：1つの答えは 名前と値 → 答えの文 → 注記 → ［内訳を見る］の順");
    // 一覧の形で display.lead があるとき：画面の一番上は短い1文だけ（全員を書き並べた文は出さない）。注意の文は残す。answer.text は変えない
    const longText = "今のメンバー10人を背の高い順に並べると、1位 髙松瞳（163cm）、2位 野口衣織（161cm）です。身長は推定を含みます。";
    const withLead = { ...base, text: longText, display: { ...sampleHeights(), lead: "今のメンバー10人を背の高い順に並べました。" } };
    renderQaAnswerForTest(withLead);
    const leadShown = ui.box.querySelector(".qa-lead")?.textContent ?? "";
    assertEqual([leadShown.includes("今のメンバー10人を背の高い順に並べました。"), leadShown.includes("1位 髙松瞳"), leadShown.includes("推定を含みます"), withLead.text], [true, false, true, longText], "画面：順位の答えは短い1文だけ（全員の文は出さない・注意の文は残す・答えの文のデータは変えない）");
    renderQaAnswerForTest({ ...base, text: longText, display: { type: "single", lead: "短い文", rows: [{ name: "髙松瞳" }] } });
    assertEqual(ui.box.querySelector("#qa-answer-text")?.textContent.includes("1位 髙松瞳"), true, "画面：1つの答え（single）は lead があっても今の文のまま");
    renderQaAnswerForTest({ ...base, text: longText, display: sampleHeights() });
    assertEqual(ui.box.querySelector("#qa-answer-text")?.textContent.includes("1位 髙松瞳"), true, "画面：lead が無いときは今の文を出す");
    renderQaAnswerForTest({ ...base, display: { type: "pie", rows: [] } });
    assertEqual([ui.box.querySelector(".qa-display"), Boolean(ui.box.querySelector(".qa-details"))], [null, true], "画面：描けない形は今までどおり文で描く");
    renderQaAnswerForTest({ ...base });
    assertEqual([ui.box.querySelector(".qa-display"), Boolean(ui.box.querySelector(".qa-details"))], [null, true], "画面：display が無い答えは今までどおり");
    // 本物のエンジンの答え：身長順・160cm以上・年齢順は短い1文（答えの文そのものは長いまま）
    for (const [question, short, longPart] of [
      ["身長順に並べて", "今のメンバー10人を背の高い順に並べました。", "1位 髙松瞳"],
      ["身長160cm以上のメンバーは？", "今のメンバーで身長160cm以上なのは4人です。", "髙松瞳"],
      ["今のメンバーを年齢順に並べて", "今のメンバー10人を年齢の高い順に並べました。", "諸橋沙夏（30歳"], // 【v448 age】年齢順は順位なし
    ]) {
      const real = mountScreen(320);
      try {
        await askQaForTest(question);
        const answer = getQaAnswerForTest();
        const shown = real.box.querySelector("#qa-answer-text")?.textContent ?? "";
        assertEqual([answer?.display?.lead, shown.startsWith(short), shown.includes(longPart), String(answer?.text ?? "").includes(longPart)], [short, true, false, true], `画面：「${question}」は短い1文（答えの文のデータは全員のまま）`);
      } finally {
        real.cleanup();
      }
    }
  } finally {
    ui.cleanup();
  }
}

// tests.html は css/qa.css を読まないので、高さ・文字の大きさ・はみ出しを確かめる間だけ読み込む（終わったら外す）
async function withQaCss(run) {
  if (document.querySelector('link[href$="css/qa.css"]')) return run();
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "css/qa.css";
  await new Promise((resolve) => {
    link.onload = resolve;
    link.onerror = resolve;
    document.head.appendChild(link);
  });
  try {
    return await run();
  } finally {
    link.remove();
  }
}

export async function runQaV447UiTests() {
  runComposerRuleTests();
  await runComposerGuardTests();
  await withQaCss(async () => {
    await runScreenComposerTests();
    await runVoiceInFieldTests();
    runDisplayTests();
    runStructShapeTests();
    await runScreenDisplayTests();
  });
}
