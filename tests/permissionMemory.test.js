// 【2026-12-07 v441 新設】マイク・位置情報・カメラの「確認の回数を減らす」のテスト（js/permissionMemory.js と、呼び出す所）。
//   ・許可の状態を裏で確かめる（permissions.query）。使えない・失敗・時間切れは "unknown"
//   ・マイク：拒否と分かっているときは始めない（拒否を尊重）・許可し直す方法を出す。同意があれば2回目からすぐ始まる（今までどおり）
//   ・iPhone のホーム画面のアプリだけ、「起動ごとに OS が聞き直す」ことを初めての説明の中で1回だけ伝える
//   ・近くの聖地：押していないとき（アプリに戻った・詳細から戻った）は、許可が「未定」「拒否」なら位置を求めない（OS の画面を勝手に出さない）
//   ※ 本物の OS の許可画面は出ない（偽の permissions・偽の音声認識・偽の位置）。実機の確認ではない
import { queryPermissionState, watchPermissionState, permissionSettingsHint, relaunchPromptNote, detectPlatform, PERMISSION_STATE } from "../js/permissionMemory.js";
import { attachQaVoiceInput, QA_VOICE_CONSENT, QA_VOICE_CONSENT_KEY } from "../js/qaVoiceInput.js";
import { cameraErrorText } from "../js/seichiOverlayCamera.js";
import { openSeichi, recheckNearQuietly } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

// 偽の navigator.permissions（状態を変えると change を知らせる）
function makePermissions(initial = {}) {
  const states = { ...initial };
  const statuses = {};
  const queries = [];
  const permissions = {
    query: async ({ name }) => {
      queries.push(name);
      if (!(name in states)) throw new TypeError(`unknown permission ${name}`);
      if (!statuses[name]) {
        const status = new EventTarget();
        Object.defineProperty(status, "state", { get: () => states[name] });
        statuses[name] = status;
      }
      return statuses[name];
    },
  };
  return {
    nav: { permissions },
    permissions,
    queries,
    set(name, value) {
      states[name] = value;
      statuses[name]?.dispatchEvent(new Event("change"));
    },
  };
}

function makeStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
}

function makeFakeSpeech() {
  const instances = [];
  class FakeRecognition {
    constructor() {
      this.startCalls = 0;
      instances.push(this);
    }
    start() {
      this.startCalls++;
    }
    stop() {}
    abort() {}
  }
  return { win: { webkitSpeechRecognition: FakeRecognition }, instances };
}

function makeQaForm(options) {
  const root = document.createElement("div");
  root.style.position = "absolute";
  root.style.left = "-9999px";
  const form = document.createElement("form");
  const input = document.createElement("input");
  const submit = document.createElement("button");
  submit.type = "submit";
  form.append(input, submit);
  form.addEventListener("submit", (event) => event.preventDefault());
  const host = document.createElement("div");
  const settingsHost = document.createElement("div");
  root.append(form, host, settingsHost);
  document.body.appendChild(root);
  const voice = attachQaVoiceInput({ form, input, submitButton: submit, host, settingsHost, isActiveScreen: () => true, ...options });
  return { root, input, host, voice, cleanup: () => { voice.destroy(); root.remove(); } };
}

const IOS_APP = Object.freeze({ isIos: true, isAndroid: false, isStandalone: true });
const IOS_SAFARI = Object.freeze({ isIos: true, isAndroid: false, isStandalone: false });
const ANDROID = Object.freeze({ isIos: false, isAndroid: true, isStandalone: false });
const ANDROID_APP = Object.freeze({ isIos: false, isAndroid: true, isStandalone: true });
const PC = Object.freeze({ isIos: false, isAndroid: false, isStandalone: false });

async function runQueryTests() {
  assertEqual(await queryPermissionState("microphone", { nav: {} }), PERMISSION_STATE.UNKNOWN, "許可の状態：permissions が無いブラウザは unknown（確かめられない）");
  assertEqual(await queryPermissionState("microphone", { nav: null }), PERMISSION_STATE.UNKNOWN, "許可の状態：navigator が無くても止まらない");
  const fake = makePermissions({ geolocation: "granted", microphone: "denied", camera: "prompt" });
  assertEqual(
    [await queryPermissionState("geolocation", { nav: fake.nav }), await queryPermissionState("microphone", { nav: fake.nav }), await queryPermissionState("camera", { nav: fake.nav })],
    ["granted", "denied", "prompt"],
    "許可の状態：granted・denied・prompt をそのまま返す",
  );
  assertEqual(await queryPermissionState("notifications", { nav: fake.nav }), PERMISSION_STATE.UNKNOWN, "許可の状態：名前を知らないブラウザ（TypeError。Firefox の microphone など）は unknown");
  const slow = { permissions: { query: () => new Promise(() => {}) } };
  assertEqual(await queryPermissionState("geolocation", { nav: slow, timeoutMs: 20 }), PERMISSION_STATE.UNKNOWN, "許可の状態：答えが来ないときは、待ちすぎずに unknown");
  const odd = { permissions: { query: async () => ({ state: "something" }) } };
  assertEqual(await queryPermissionState("geolocation", { nav: odd }), PERMISSION_STATE.UNKNOWN, "許可の状態：知らない値は unknown");

  // 見張る：最初は unknown → 確かめ終わると状態 → 設定で変えると追いつく → 片付けたら追わない
  const watched = makePermissions({ microphone: "prompt" });
  const changes = [];
  const watch = watchPermissionState("microphone", { nav: watched.nav, onChange: (state) => changes.push(state) });
  assertEqual(watch.get(), PERMISSION_STATE.UNKNOWN, "見張る：確かめ終わるまでは unknown（押した操作の中で待たない）");
  await watch.ready;
  assertEqual(watch.get(), "prompt", "見張る：確かめ終わったら状態を覚える（メモリーの中だけ）");
  watched.set("microphone", "granted");
  assertEqual([watch.get(), changes], ["granted", ["granted"]], "見張る：OS・ブラウザの設定で変わったら追いつく（change）");
  watch.dispose();
  watched.set("microphone", "denied");
  assertEqual(watch.get(), "granted", "見張る：片付けたあとは追わない");
}

function runTextTests() {
  const kinds = ["microphone", "geolocation", "camera"];
  const labels = { microphone: "マイク", geolocation: "位置情報", camera: "カメラ" };
  [IOS_APP, IOS_SAFARI, ANDROID, ANDROID_APP, PC].forEach((platform) => {
    kinds.forEach((kind) => {
      const text = permissionSettingsHint(kind, platform);
      assertEqual(text.length > 10 && text.length <= 110 && (text.includes(labels[kind]) || kind === "geolocation"), true, `許可し直す方法：短く、何の許可かが分かる（${JSON.stringify(platform)}・${kind}：${text.length}字）`);
    });
  });
  assertEqual(permissionSettingsHint("geolocation", IOS_APP).includes("位置情報サービス"), true, "iPhone の位置情報：［位置情報サービス］→［Safari の Web サイト］の場所を書く");
  assertEqual(permissionSettingsHint("microphone", IOS_APP).includes("開き直す"), true, "iPhone のホーム画面のアプリのマイク：開き直すともう一度聞かれる（WebKit bug 327237 の動き）");
  assertEqual(permissionSettingsHint("microphone", IOS_SAFARI).includes("Web サイトの設定"), true, "iPhone の Safari のマイク：Safari の［Web サイトの設定］で許可を変えられる");
  assertEqual(permissionSettingsHint("microphone", ANDROID).includes("権限"), true, "Android：サイトの設定の［権限］");
  assertEqual([relaunchPromptNote("microphone", IOS_APP).length > 0, relaunchPromptNote("camera", IOS_APP).length > 0], [true, true], "起動ごとの一言：iPhone のホーム画面のアプリのマイク・カメラだけ");
  assertEqual([relaunchPromptNote("microphone", IOS_SAFARI), relaunchPromptNote("microphone", ANDROID_APP), relaunchPromptNote("geolocation", IOS_APP)], ["", "", ""], "起動ごとの一言：Safari・Android・位置情報には出さない（確かめられたことだけを書く）");
  assertEqual(detectPlatform({ navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", standalone: true }, matchMedia: () => ({ matches: false }) }), IOS_APP, "端末の種類：iPhone のホーム画面のアプリ（navigator.standalone）");
  assertEqual(detectPlatform({ navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 }, matchMedia: () => ({ matches: false }) }).isIos, true, "端末の種類：Mac と名乗る iPad も iPhone と同じ扱い");
  assertEqual(detectPlatform({ navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14)" }, matchMedia: () => ({ matches: true }) }), ANDROID_APP, "端末の種類：Android のホーム画面のアプリ（display-mode: standalone）");
  assertEqual(cameraErrorText({ name: "NotAllowedError" }).includes("［カメラで撮る（標準のカメラ）］で撮ってください"), true, "カメラを断られたとき：標準のカメラで撮れることを書く（比べる画面はこの文を置き換えて使う）");
}

async function runMicTests() {
  // 拒否と分かっている：始めない・説明も出さない・同意も保存しない。許可し直す方法を出す
  {
    const perms = makePermissions({ microphone: "denied" });
    const speech = makeFakeSpeech();
    const storage = makeStorage();
    storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
    const ui = makeQaForm({ win: speech.win, storage, permissionsNav: perms.nav, platform: IOS_SAFARI });
    try {
      await ui.voice.permissionReady;
      ui.voice.button.click();
      await wait(5);
      assertEqual([speech.instances.length, ui.voice.getState().panel, ui.host.textContent.includes("Web サイトの設定")], [0, null, true], "マイク：拒否と分かっているときは認識を始めない（拒否を尊重）。許可し直す方法を出す");
      perms.set("microphone", "granted");
      ui.voice.button.click();
      assertEqual([speech.instances.length, speech.instances[0]?.startCalls], [1, 1], "マイク：設定で許可し直したら、次に押したときすぐ始まる（説明は出さない）");
    } finally {
      ui.cleanup();
    }
  }
  // 同意あり・許可済み：押せばすぐ（アプリの確認 0回）
  {
    const perms = makePermissions({ microphone: "granted" });
    const speech = makeFakeSpeech();
    const storage = makeStorage();
    storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
    const ui = makeQaForm({ win: speech.win, storage, permissionsNav: perms.nav, platform: IOS_APP });
    try {
      ui.voice.button.click();
      assertEqual([speech.instances.length, speech.instances[0]?.startCalls, ui.voice.getState().panel], [1, 1, null], "マイク：同意があれば、2回目からは押した操作の中ですぐ始まる（状態を確かめ終わる前でも待たない）");
    } finally {
      ui.cleanup();
    }
  }
  // 確かめられない（unknown）・未定（prompt）：今までどおり（初めては説明 → ［使う］で始める）
  for (const nav of [{}, makePermissions({ microphone: "prompt" }).nav]) {
    const speech = makeFakeSpeech();
    const storage = makeStorage();
    const ui = makeQaForm({ win: speech.win, storage, permissionsNav: nav, platform: IOS_APP });
    try {
      await ui.voice.permissionReady;
      ui.voice.button.click();
      await wait(5);
      assertEqual([ui.voice.getState().panel, speech.instances.length], ["remote", 0], "マイク：状態が分からない・未定のときは、今までどおり初めては説明だけ（外部の認識を勝手に始めない）");
      assertEqual(ui.host.querySelector(".qa-voice-panel-relaunch")?.textContent.includes("開き直すたび"), true, "マイク：iPhone のホーム画面のアプリでは、初めての説明の中で「OS が起動ごとに聞き直す」を1回だけ伝える");
      ui.host.querySelector(".qa-voice-use").click();
      assertEqual([storage.map.get(QA_VOICE_CONSENT_KEY), speech.instances.length], [QA_VOICE_CONSENT.REMOTE, 1], "マイク：［外部の音声認識を使う］を押したときだけ同意を保存して始める");
    } finally {
      ui.cleanup();
    }
  }
  // Safari・Android では起動ごとの一言を出さない
  {
    const speech = makeFakeSpeech();
    const ui = makeQaForm({ win: speech.win, storage: makeStorage(), permissionsNav: {}, platform: ANDROID });
    try {
      ui.voice.button.click();
      await wait(5);
      assertEqual([ui.voice.getState().panel, ui.host.querySelector(".qa-voice-panel-relaunch")], ["remote", null], "マイク：Android・Safari では、起動ごとの一言を出さない");
    } finally {
      ui.cleanup();
    }
  }
  // 開始の待ち時間：許可済みなら短く、未定なら OS の画面を読む分だけ長く（6秒で止まって押し直しになっていた）
  for (const [state, expected] of [["granted", "idle"], ["prompt", "starting"]]) {
    const perms = makePermissions({ microphone: state });
    const speech = makeFakeSpeech();
    const storage = makeStorage();
    storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
    const ui = makeQaForm({ win: speech.win, storage, permissionsNav: perms.nav, platform: IOS_APP, startTimeoutMs: 20, promptStartTimeoutMs: 400 });
    try {
      await ui.voice.permissionReady;
      ui.voice.button.click();
      const startingText = ui.host.textContent;
      await wait(80);
      assertEqual(ui.voice.getState().status, expected, `マイク：許可が ${state} のとき、80ミリ秒後は ${expected}（未定なら OS の許可の画面を待つ）`);
      assertEqual(startingText.includes("［許可］を選んで"), state !== "granted", `マイク：準備中の一言（許可が ${state}：OS の画面が出るかもしれないときだけ「［許可］を選んで」）`);
    } finally {
      ui.cleanup();
    }
  }
  // 認識の途中で not-allowed：許可し直す方法を出す
  {
    const speech = makeFakeSpeech();
    const storage = makeStorage();
    storage.setItem(QA_VOICE_CONSENT_KEY, QA_VOICE_CONSENT.REMOTE);
    const ui = makeQaForm({ win: speech.win, storage, permissionsNav: {}, platform: ANDROID });
    try {
      ui.voice.button.click();
      const recognition = speech.instances[0];
      recognition.onerror({ error: "not-allowed" });
      recognition.onend();
      assertEqual([ui.host.textContent.includes("許可されていません"), ui.host.textContent.includes("権限"), ui.host.textContent.includes("キーボード")], [true, true, true], "マイク：OS の画面で断られたら、許可し直す方法（端末ごと）とキーボードの音声入力を案内する");
      assertEqual(storage.map.get(QA_VOICE_CONSENT_KEY), QA_VOICE_CONSENT.REMOTE, "マイク：断られても、アプリが同意を勝手に消したり付けたりしない");
    } finally {
      ui.cleanup();
    }
  }
}

async function runNearTests() {
  const screen = setupSeichiScreenForTest();
  const { main, callbacks } = screen;
  let calls = 0;
  callbacks.geolocation = {
    getCurrentPosition: (ok) => {
      calls += 1;
      ok({ coords: { latitude: 35.6812, longitude: 139.7671, accuracy: 30 } });
    },
  };
  const perms = makePermissions({ geolocation: "granted" });
  callbacks.permissions = perms.permissions;
  const realNow = Date.now;
  let shift = 0;
  Date.now = () => realNow() + shift;
  try {
    openSeichi({ returnScreen: "start", view: "near" });
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card"));
    main.querySelector("#seichi-near-refresh")?.click();
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card") && !main.querySelector("#seichi-near-status"));
    assertEqual([calls >= 1, Boolean(main.querySelector("#seichi-near-base b"))], [true, true], "近くの聖地：押したら位置を1回求めて近い順（アプリ独自の確認は無し）");

    // 3分後に戻った：許可が「未定」に戻っていたら（iPhone のホーム画面のアプリ・Safari の期限切れ）、位置を求めない
    perms.set("geolocation", "prompt");
    shift = 3 * 60 * 1000;
    const before = calls;
    const skipped = await recheckNearQuietly();
    assertEqual([skipped.checked, skipped.skipped, calls], [false, "prompt", before], "近くの聖地：押していないとき、許可が未定なら位置を求めない（アプリに戻っただけで OS の画面を出さない）");
    perms.set("geolocation", "denied");
    shift = 6 * 60 * 1000;
    assertEqual([(await recheckNearQuietly()).skipped, calls], ["denied", before], "近くの聖地：拒否のときも求めない");
    // 許可済みなら今までどおりそっと確かめる
    perms.set("geolocation", "granted");
    shift = 9 * 60 * 1000;
    const checked = await recheckNearQuietly();
    assertEqual([checked.checked, calls], [true, before + 1], "近くの聖地：許可済みなら、今までどおり2分たったらそっと確かめる");
    const stored = JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])));
    assertEqual(stored.includes("139.767") || stored.includes("35.681"), false, "近くの聖地：現在地を localStorage に保存しない");
  } finally {
    Date.now = realNow;
    delete callbacks.permissions;
    screen.cleanup();
  }
}

async function runSourceTests() {
  const source = await (await fetch("js/permissionMemory.js")).text();
  const code = source.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  assertEqual(/^\s*import\s/m.test(code), false, "許可の部品：ほかのファイルを読まない");
  assertEqual(["getUserMedia", "getCurrentPosition", "watchPosition", "SpeechRecognition", "localStorage", "indexedDB", "fetch(", "firebase", "XMLHttpRequest", "sendBeacon", ".request("].filter((word) => code.includes(word)), [], "許可の部品：許可を求めない・位置や声を扱わない・保存も送信もしない（状態を確かめるだけ）");
  const sw = await (await fetch("sw.js")).text();
  assertEqual(sw.includes('"./js/permissionMemory.js"'), true, "許可の部品：オフラインでも動くよう sw.js の一覧に入っている");
}

export async function runPermissionMemoryTests() {
  console.log("\n=== v441 許可の確認を減らす（マイク・位置情報・カメラ。偽の許可で確かめる。実機の確認ではない） ===");
  await runQueryTests();
  runTextTests();
  await runMicTests();
  await runNearTests();
  await runSourceTests();
}
