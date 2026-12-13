// 【2026-12-03新設】質問AI のマイク入力（js/qaVoiceInput.js）のテスト。本物のマイク・音声認識は使わず、偽の SpeechRecognition で確かめる。
//   ・機能検出（使えない／webkit／接頭辞なし／端末内の認識を確かめられる）
//   ・同意：外部に送られることがある認識は、説明して［使う］を選んだときだけ。同意は端末の中だけに保存し、取り消せる
//   ・自動で質問しない：認識した文は入力欄に入るだけ
//   ・画面を離れたら止める・質問を送るときも止める・聞き始めないときは止める
//   ・失敗の案内（無音・権限・通信 など）
//   ※ 実機（iPhone・Android）での動きは、このテストでは確かめていない
import { detectSpeechSupport, checkLocalRecognition, decideVoiceStart, readRecognitionResults, voiceErrorMessage, attachQaVoiceInput, readVoiceConsent, QA_VOICE_CONSENT, QA_VOICE_CONSENT_KEY, QA_VOICE_MODE, QA_VOICE_LANG } from "../js/qaVoiceInput.js";
import { initQaScreen, openQaScreen, resetQaScreenForTest, QA_DISCLAIMER } from "../js/qaScreen.js";
import { isBackupWorthyLogicalKey } from "../js/backupSync.js";
import { assertEqual } from "./test-utils.js";

// 偽の音声認識（start・stop・abort を数えるだけ。イベントはテストから呼ぶ）
function makeFakeWindow({ kind = "webkit", local = null } = {}) {
  const instances = [];
  class FakeRecognition {
    constructor() {
      this.startCalls = 0;
      this.stopCalls = 0;
      this.abortCalls = 0;
      instances.push(this);
    }
    start() {
      this.startCalls++;
    }
    stop() {
      this.stopCalls++;
    }
    abort() {
      this.abortCalls++;
    }
  }
  if (local) {
    FakeRecognition.prototype.processLocally = false;
    FakeRecognition.available = async () => local;
    FakeRecognition.install = async () => true;
  }
  const win = {};
  if (kind === "standard") win.SpeechRecognition = FakeRecognition;
  if (kind === "webkit") win.webkitSpeechRecognition = FakeRecognition;
  return { win, instances, FakeRecognition };
}

function makeStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
}

const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const finalEvent = (text) => ({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
const interimEvent = (text) => ({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: false })] });

// 質問欄（入力・［質問する］）と、マイクの部品を作る
function makeForm(env, extra = {}) {
  const root = document.createElement("div");
  root.style.position = "absolute";
  root.style.left = "-9999px";
  const form = document.createElement("form");
  const input = document.createElement("input");
  const submit = document.createElement("button");
  submit.type = "submit";
  form.append(input, submit);
  const host = document.createElement("div");
  const settingsHost = document.createElement("div");
  root.append(form, host, settingsHost);
  document.body.appendChild(root);
  let submits = 0;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submits++;
  });
  const screen = { active: true };
  const voice = attachQaVoiceInput({ form, input, submitButton: submit, host, settingsHost, win: env.win, storage: env.storage, isActiveScreen: () => screen.active, ...extra });
  return { root, form, input, submit, host, settingsHost, voice, screen, submits: () => submits, cleanup: () => { voice.destroy(); root.remove(); } };
}

function runDetectionTests() {
  assertEqual(detectSpeechSupport({}).kind, "none", "マイク入力：音声認識が無いブラウザは「使えない」");
  assertEqual(detectSpeechSupport(makeFakeWindow({ kind: "webkit" }).win).kind, "webkit", "マイク入力：webkitSpeechRecognition を見つける");
  assertEqual([detectSpeechSupport(makeFakeWindow({ kind: "standard" }).win).kind, detectSpeechSupport(makeFakeWindow({ kind: "standard" }).win).canCheckLocal], ["standard", false], "マイク入力：接頭辞なしでも available() が無ければ、端末内の認識は確かめられない");
  assertEqual(detectSpeechSupport(makeFakeWindow({ kind: "standard", local: "available" }).win).canCheckLocal, true, "マイク入力：available() と processLocally があれば、端末内の認識を確かめられる");
  assertEqual(detectSpeechSupport(makeFakeWindow({ kind: "webkit", local: "available" }).win).canCheckLocal, false, "マイク入力：接頭辞付き（webkit）は、端末内の認識とみなさない");

  const none = { kind: "none" };
  const remote = { kind: "webkit", canCheckLocal: false };
  assertEqual(decideVoiceStart({ support: none, localStatus: "unknown", consent: null }), { mode: QA_VOICE_MODE.UNSUPPORTED, needsPanel: true, panel: "keyboard" }, "マイク入力：使えないときは、キーボードの音声入力の案内");
  assertEqual([decideVoiceStart({ support: remote, localStatus: "unknown", consent: null }).needsPanel, decideVoiceStart({ support: remote, localStatus: "unknown", consent: null }).panel], [true, "remote"], "マイク入力：同意が無いと、外部の認識を始めずに説明を出す");
  assertEqual(decideVoiceStart({ support: remote, localStatus: "unknown", consent: QA_VOICE_CONSENT.LOCAL }).needsPanel, true, "マイク入力：端末内だけの同意では、外部の認識を始めない");
  assertEqual(decideVoiceStart({ support: remote, localStatus: "unknown", consent: QA_VOICE_CONSENT.REMOTE }), { mode: QA_VOICE_MODE.REMOTE, needsPanel: false, panel: "remote", canInstallLocal: false }, "マイク入力：同意があれば、外部の認識をすぐ始める");
  assertEqual(decideVoiceStart({ support: { kind: "standard", canCheckLocal: true }, localStatus: "available", consent: QA_VOICE_CONSENT.REMOTE }).mode, QA_VOICE_MODE.LOCAL, "マイク入力：端末内の認識が使えるときは、外部の同意があっても端末内を使う");
  assertEqual(decideVoiceStart({ support: { kind: "standard", canCheckLocal: true }, localStatus: "downloadable", consent: null }).canInstallLocal, true, "マイク入力：端末内の認識のデータを入れられるときは、準備のボタンを出せる");

  assertEqual(readRecognitionResults({ resultIndex: 1, results: [Object.assign([{ transcript: "古い" }], { isFinal: true }), Object.assign([{ transcript: "内緒話って" }], { isFinal: true }), Object.assign([{ transcript: "いつ" }], { isFinal: false })] }), { finalText: "内緒話って", interimText: "いつ" }, "マイク入力：確定した文と途中の文を分ける（resultIndex から）");
  assertEqual([voiceErrorMessage("no-speech").includes("聞き取れません"), voiceErrorMessage("not-allowed").includes("許可"), voiceErrorMessage("network").includes("通信"), voiceErrorMessage("service-not-allowed").includes("キーボード"), voiceErrorMessage("何か").includes("キーボード")], [true, true, true, true, true], "マイク入力：失敗の理由ごとの案内（無音・権限・通信・使えない・その他）");
}

async function runLocalCheckTests() {
  assertEqual(await checkLocalRecognition(detectSpeechSupport(makeFakeWindow({ kind: "standard", local: "available" }).win)), "available", "マイク入力：端末内の認識（日本語）が使えるか確かめる");
  assertEqual(await checkLocalRecognition(detectSpeechSupport(makeFakeWindow({ kind: "webkit" }).win)), "unknown", "マイク入力：確かめられないときは unknown（端末内とはみなさない）");
  const broken = makeFakeWindow({ kind: "standard", local: "available" });
  broken.FakeRecognition.available = async () => {
    throw new Error("blocked");
  };
  assertEqual(await checkLocalRecognition(detectSpeechSupport(broken.win)), "unknown", "マイク入力：確かめる途中で失敗したら unknown");
  const slow = makeFakeWindow({ kind: "standard", local: "available" });
  slow.FakeRecognition.available = () => new Promise(() => {});
  assertEqual(await checkLocalRecognition(detectSpeechSupport(slow.win), QA_VOICE_LANG, 20), "unknown", "マイク入力：答えが来ないときは、待ちすぎずに unknown");
}

async function runRemoteFlowTests() {
  const fake = makeFakeWindow({ kind: "webkit" });
  const storage = makeStorage();
  const ui = makeForm({ win: fake.win, storage });
  try {
    assertEqual([ui.voice.button.parentNode === ui.form, ui.voice.button.nextSibling === ui.submit, ui.voice.button.getAttribute("aria-label")], [true, true, "マイクで入力する"], "マイク入力：質問欄の右（［質問する］の前）にマイクのボタン");
    assertEqual(ui.host.hidden, true, "マイク入力：はじめは、質問欄の下に何も出さない");
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, fake.instances.length, readVoiceConsent(storage)], ["remote", 0, null], "マイク入力：初めて押したときは説明だけ（外部の認識を始めない・同意も保存しない）");
    assertEqual(ui.host.textContent.includes("外部") && ui.host.textContent.includes("自動では質問しません") && ui.host.textContent.includes("音楽が止まることがあります"), true, "マイク入力：説明に「外部に送られることがある」「自動では質問しない」「音楽が止まることがある」");
    ui.host.querySelector(".qa-voice-cancel").click();
    assertEqual([ui.voice.getState().panel, fake.instances.length, storage.map.size], [null, 0, 0], "マイク入力：［使わない］なら、何も始めず何も保存しない");

    ui.voice.button.click();
    await tick();
    ui.host.querySelector(".qa-voice-use").click();
    const recognition = fake.instances[0];
    assertEqual([storage.map.get(QA_VOICE_CONSENT_KEY), fake.instances.length, recognition?.startCalls], [QA_VOICE_CONSENT.REMOTE, 1, 1], "マイク入力：［外部の音声認識を使う］で同意を端末に保存して、認識を始める");
    assertEqual([recognition.lang, recognition.interimResults, recognition.continuous, recognition.processLocally === true], ["ja-JP", true, false, false], "マイク入力：日本語・途中の文あり・1回だけ。端末内と確かめていないので processLocally にしない");
    recognition.onstart();
    assertEqual([ui.voice.button.getAttribute("aria-label"), ui.voice.button.classList.contains("is-listening"), Boolean(ui.host.querySelector(".qa-voice-stop"))], ["マイクを止める", true, true], "マイク入力：聞いている間は、ボタンが停止の形（読み上げは「マイクを止める」）・止めるボタン");
    assertEqual(ui.host.textContent.includes("ブラウザの音声認識で文字にします"), true, "マイク入力：聞いている間も、声をどこで文字にしているかを書く（ブラウザの音声認識）");
    recognition.onresult(interimEvent("内緒話って"));
    // 【v447 ui】途中の文は、同じ入力欄に薄い色で入れる（別の欄・案内には出さない。本人の指示 12/14 §6）
    assertEqual([ui.input.value, ui.input.classList.contains("is-interim")], ["内緒話って", true], "マイク入力：途中の文は同じ入力欄に（薄い色の印つきで）入る");
    recognition.onresult(finalEvent("内緒話っていつ出た"));
    recognition.onend();
    assertEqual([ui.input.value, ui.submits(), ui.voice.getState().listening], ["内緒話っていつ出た", 0, false], "マイク入力：認識した文は入力欄に入るだけで、自動で質問しない（文も書き換えない）");
    // 【v447 ui】毎回の説明はやめた（自動では質問しないことは、初めての説明に書いてある：上の「説明に〜」のテスト）
    assertEqual([ui.host.textContent.includes("自動では質問しません"), ui.input.classList.contains("is-interim")], [false, false], "マイク入力：入れたあとに毎回の説明は出さない・確定した文は普通の文");

    // 2回目からは説明なしで始まる
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, fake.instances.length, fake.instances[1].startCalls], [null, 2, 1], "マイク入力：同意したあとは、押すとすぐ始まる");
    fake.instances[1].onerror({ error: "not-allowed" });
    fake.instances[1].onend();
    assertEqual([ui.host.textContent.includes("許可"), ui.input.value], [true, "内緒話っていつ出た"], "マイク入力：権限が無いときの案内（入力欄の文はそのまま）");

    // 無音
    ui.voice.button.click();
    await tick();
    fake.instances[2].onstart();
    fake.instances[2].onerror({ error: "no-speech" });
    fake.instances[2].onend();
    assertEqual(ui.host.textContent.includes("聞き取れません"), true, "マイク入力：無音のときの案内");

    // 通信の失敗
    ui.voice.button.click();
    await tick();
    fake.instances[3].onerror({ error: "network" });
    fake.instances[3].onend();
    assertEqual(ui.host.textContent.includes("通信"), true, "マイク入力：通信ができないときの案内");

    // 前に書いてあった文は［元に戻す］で戻せる
    ui.input.value = "前に書いた文";
    ui.input.setSelectionRange(0, ui.input.value.length); // 【v447 ui】選んだ文は置きかえる（カーソルだけのときは、その位置に入れる：qaV447Ui.test.js）
    ui.voice.button.click();
    await tick();
    fake.instances[4].onstart();
    fake.instances[4].onresult(finalEvent("新しい文"));
    fake.instances[4].onend();
    assertEqual(ui.input.value, "新しい文", "マイク入力：認識した文を入力欄に入れる（選んでいた文は置きかえる）");
    ui.host.querySelector(".qa-voice-undo").click();
    assertEqual(ui.input.value, "前に書いた文", "マイク入力：［元に戻す］で前の文に戻せる");

    // ボタンをもう一度押すと止める（それまでの声を文字にする stop）
    ui.voice.button.click();
    await tick();
    fake.instances[5].onstart();
    ui.voice.button.click();
    assertEqual([fake.instances[5].stopCalls, fake.instances[5].abortCalls], [1, 0], "マイク入力：聞いている間にボタンを押すと止める（停止のボタン）");
    fake.instances[5].onend();

    // 画面を離れたら止める
    ui.voice.button.click();
    await tick();
    fake.instances[6].onstart();
    const savedScreen = document.body.dataset.screen;
    ui.screen.active = false;
    document.body.dataset.screen = "start";
    await tick(20);
    assertEqual([fake.instances[6].abortCalls, ui.voice.getState().listening, ui.voice.button.getAttribute("aria-label")], [1, false, "マイクで入力する"], "マイク入力：画面を離れたら必ず止める（マイクを使い続けない）");
    if (savedScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = savedScreen;
    ui.screen.active = true;
    ui.voice.button.click();
    await tick();
    assertEqual(fake.instances.length, 8, "マイク入力：戻ってきたら、また押して使える");

    // 質問を送るときは止める（送るのは利用者の［質問する］だけ）
    fake.instances[7].onstart();
    ui.form.dispatchEvent(new Event("submit", { cancelable: true }));
    assertEqual([fake.instances[7].abortCalls, ui.submits(), ui.voice.getState().listening], [1, 1, false], "マイク入力：［質問する］を押したら、聞いている途中でも止める");

    // 画面にいないときは始めない
    ui.screen.active = false;
    ui.voice.button.click();
    await tick();
    assertEqual(fake.instances.length, 8, "マイク入力：この画面にいないときは始めない");
    ui.screen.active = true;

    // 同意の取り消し
    assertEqual(ui.settingsHost.textContent.includes("外部の音声認識"), true, "マイク入力：同意したことと［設定を取り消す］を出す");
    ui.settingsHost.querySelector(".qa-voice-revoke").click();
    assertEqual([storage.map.has(QA_VOICE_CONSENT_KEY), ui.settingsHost.querySelector(".qa-voice-settings").hidden], [false, true], "マイク入力：取り消すと、端末の同意を消す");
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, fake.instances.length], ["remote", 8], "マイク入力：取り消したあとは、また説明してから（勝手に始めない）");
  } finally {
    ui.cleanup();
  }
}

async function runTimeoutAndDestroyTests() {
  const fake = makeFakeWindow({ kind: "webkit" });
  const storage = makeStorage();
  storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
  const ui = makeForm({ win: fake.win, storage }, { startTimeoutMs: 20, listenLimitMs: 40 });
  try {
    ui.voice.button.click();
    await tick();
    await tick(40);
    assertEqual([fake.instances[0].abortCalls, ui.voice.getState().listening, ui.host.textContent.includes("始められません")], [1, false, true], "マイク入力：押しても聞き始めないとき（ホーム画面のアプリなど）は止めて案内する");
    ui.voice.button.click();
    await tick();
    fake.instances[1].onstart();
    await tick(60);
    assertEqual(fake.instances[1].stopCalls, 1, "マイク入力：聞き続ける長さに上限（マイクを使い続けない）");
    fake.instances[1].onend();
    ui.voice.button.click();
    await tick();
    fake.instances[2].onstart();
  } finally {
    ui.cleanup();
  }
  assertEqual(fake.instances[2].abortCalls, 1, "マイク入力：部品を片付けるときも止める");
}

// iPhone の実機の記録（js/partyBattleVoice.js）から：start() は押した操作の中で呼ぶ・確定の文が来ないまま終わることがある
async function runIosLessonTests() {
  const fake = makeFakeWindow({ kind: "webkit" });
  const storage = makeStorage();
  storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
  const ui = makeForm({ win: fake.win, storage });
  try {
    ui.voice.button.click();
    assertEqual([fake.instances.length, fake.instances[0]?.startCalls], [1, 1], "マイク入力：webkit（iPhone など）では、押した操作の中で待たずに start() を呼ぶ");
    fake.instances[0].onstart();
    fake.instances[0].onresult(interimEvent("ナツマトペの収録曲"));
    fake.instances[0].onend();
    assertEqual([ui.input.value, ui.submits()], ["ナツマトペの収録曲", 0], "マイク入力：確定の文が来ないまま終わっても、途中の文を入力欄に入れる（自動で質問しない）");
  } finally {
    ui.cleanup();
  }
  const panelFake = makeFakeWindow({ kind: "webkit" });
  const ui2 = makeForm({ win: panelFake.win, storage: makeStorage() });
  try {
    ui2.voice.button.click();
    ui2.host.querySelector(".qa-voice-use").click();
    assertEqual(panelFake.instances[0]?.startCalls, 1, "マイク入力：説明の［外部の音声認識を使う］を押した操作の中で start() を呼ぶ");
  } finally {
    ui2.cleanup();
  }
}

async function runLocalAndKeyboardTests() {
  const local = makeFakeWindow({ kind: "standard", local: "available" });
  const storage = makeStorage();
  let ui = makeForm({ win: local.win, storage });
  try {
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, ui.host.textContent.includes("端末の中"), local.instances.length], ["local", true, 0], "マイク入力：端末内の認識が使えるときも、初めは説明（権限の説明）を出す");
    ui.host.querySelector(".qa-voice-use").click();
    assertEqual([local.instances[0].processLocally, local.instances[0].startCalls, storage.map.get(QA_VOICE_CONSENT_KEY)], [true, 1, QA_VOICE_CONSENT.LOCAL], "マイク入力：端末内の認識は processLocally = true で始め、同意は「端末内だけ」");
    local.instances[0].onstart();
    assertEqual(ui.host.textContent.includes("端末の中で文字にします"), true, "マイク入力：端末内の認識で聞いている間は、そう書く");
    local.instances[0].onend();
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, local.instances.length], [null, 2], "マイク入力：端末内の同意のあとは、すぐ始まる");
  } finally {
    ui.cleanup();
  }

  const downloadable = makeFakeWindow({ kind: "standard", local: "downloadable" });
  ui = makeForm({ win: downloadable.win, storage: makeStorage() });
  try {
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, Boolean(ui.host.querySelector(".qa-voice-install")), downloadable.instances.length], ["remote", true, 0], "マイク入力：端末内のデータが未準備なら、外部の説明と［端末内の認識を準備する］を出す（勝手にダウンロードしない）");
  } finally {
    ui.cleanup();
  }

  const none = makeFakeWindow({ kind: "none" });
  ui = makeForm({ win: none.win, storage: makeStorage() });
  try {
    assertEqual(ui.voice.button.getAttribute("aria-label"), "声で入力する方法", "マイク入力：使えないブラウザでは、ボタンは使い方の案内");
    ui.voice.button.click();
    await tick();
    assertEqual([ui.voice.getState().panel, ui.host.textContent.includes("キーボードの音声入力"), none.instances.length], ["keyboard", true, 0], "マイク入力：使えないブラウザでは、キーボードの音声入力の使い方を案内する（文字入力はそのまま）");
  } finally {
    ui.cleanup();
  }
}

async function runPrivacyTests() {
  assertEqual(isBackupWorthyLogicalKey(QA_VOICE_CONSENT_KEY.replace(/^equalLoveIntroQuiz\./, "")), false, "マイク入力：同意の印は、バックアップ（Firebase）の対象にならない（端末の中だけ）");
  const source = await (await fetch("js/qaVoiceInput.js")).text();
  const code = source.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  // 【v441】読んでよいのは、許可の状態を確かめるだけの js/permissionMemory.js だけ（答えのエンジン・音楽・Firebase とは別のまま）
  const imports = code.split("\n").filter((line) => /^\s*import\s/.test(line));
  assertEqual(imports.every((line) => line.includes('from "./permissionMemory.js"')), true, "マイク入力：ほかのファイルを読まない（読むのは許可の状態の部品 permissionMemory.js だけ。答えのエンジン・音楽・Firebase と別の仕組み）");
  assertEqual(["continuousPlay", "continuous-play-audio", "notifyPlaybackStarting", "registerPlaybackStopper", "audioSession", "playbackCoordinator", "MediaRecorder", "getUserMedia", "fetch(", "firebase", "XMLHttpRequest", "sendBeacon", "indexedDB"].filter((word) => code.includes(word)), [], "マイク入力：録音・送信・音楽のコード（playbackCoordinator・audioSession・#continuous-play-audio）を使わない");
  assertEqual(code.includes("requestSubmit") || /\.submit\(\)/.test(code), false, "マイク入力：自分で質問を送らない（自動送信しない）");
  assertEqual(QA_DISCLAIMER.includes("声の扱い") && QA_DISCLAIMER.includes("外に送らず"), true, "マイク入力：画面の説明に「声の扱いは使う前に説明する」");

  // 質問AI の画面に、マイクのボタンが入る
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    const button = box.querySelector(".qa-form .qa-voice-button");
    assertEqual([Boolean(button), button?.nextElementSibling?.classList.contains("qa-submit"), button?.type], [true, true, "button"], "質問AI の画面：質問欄と［質問する］の間にマイクのボタン（押しても送信しない type=button）");
  } finally {
    resetQaScreenForTest();
    box.remove();
  }
}

export async function runQaVoiceInputTests() {
  console.log("\n=== 質問AI：マイク入力（偽の音声認識で確かめる。実機の確認ではない） ===");
  runDetectionTests();
  await runLocalCheckTests();
  await runRemoteFlowTests();
  await runTimeoutAndDestroyTests();
  await runIosLessonTests();
  await runLocalAndKeyboardTests();
  await runPrivacyTests();
}
