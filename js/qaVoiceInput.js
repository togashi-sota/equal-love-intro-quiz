// 「質問AI」のマイク入力（2026-12-03新設・本人の依頼）。声を文字にして、質問の入力欄に入れるだけの部品。
// 声を文字にする仕組み（ブラウザの音声認識）と、答えを作る仕組み（js/qaEngine.js）は別。このファイルはエンジンを読まない。
//
// 【流れ】質問欄の右のマイクのボタンを押す → （初めてのときは説明を出して、利用者が選んだときだけ）認識を始める →
//         日本語（ja-JP）で話す → 認識した文を入力欄に入れる → 利用者が確かめて（必要なら直して）［質問する］を押す。
//         認識した文で自動では質問しない（誤認識した文を勝手に送らない）。
// 【v447 ui】認識の途中の文も、同じ入力欄に入れる（別の欄を出さない）。途中の文の間は入力欄を薄い色＋点線の下線
//         （.qa-input.is-interim）にして、確定したら普通の文に戻す。入れる場所は、入力欄のカーソルの位置（選んだ文があれば置きかえ）。
//         聞いている途中で利用者が文字を打ったら、認識を止めて打った文をそのまま残す（すぐ文字入力に戻れる）。
//         止まった・失敗・許可の拒否のお知らせは短い1行（くわしい案内は［くわしく］を押したときだけ）。入れたあとの毎回の説明は出さない。
//
// 【方式】（機能検出で決める。どれも使えない環境では、文字入力のまま。キーボードの音声入力の使い方を短く案内する）
//   ① 端末内の認識：SpeechRecognition.available({ langs: ["ja-JP"], processLocally: true }) が "available" と答えたときだけ、
//      processLocally = true で認識する（MDN：音声も文字も外部のサービスに送らない方式）。確かめられないときは使ったことにしない
//   ② ブラウザの音声認識（SpeechRecognition / webkitSpeechRecognition）：ブラウザによっては、声が外部
//      （Google・Apple など、ブラウザを提供する会社のサービス）に送られる。初めて使う前に説明して、利用者が［使う］を選んだときだけ使う。
//      同意は端末の中（localStorage）だけに保存し、いつでも取り消せる。既定では外部の認識を始めない
//   ③ OS のキーボードの音声入力：アプリの外の機能。使い方を案内するだけ
// 【守ること】
//   ・録音データ・音声ファイル・質問を、アプリのサーバーや Firebase に送らない・保存しない（このファイルは録音を持たない。
//     保存するのは同意の印だけ。バックアップの対象（js/backupSync.js の許可リスト）にも入らない）
//   ・画面を離れた／アプリが裏に回った／ページを閉じるときは、必ず止める（マイクを使い続けない）
//   ・音楽のコード（continuousPlay* など）を呼ばない。音楽を勝手に再生・停止・再開しない
//     （音楽の担当のお願い：js/playbackCoordinator.js の notifyPlaybackStarting・registerPlaybackStopper を使わない、
//      navigator.audioSession.type を変えない、#continuous-play-audio に触らない。OS が音楽を止めたときは、音楽の側が
//      「一時停止中（外部で停止）」にして ▶ を待つので、マイクの側では何もしない）
//   ・認識した文を勝手に書き換えない（曲名の表記揺れは、エンジンが別名で探す）
//   ・後ろを見る正規表現を使わない（iOS 15.4〜）
// 【v441 許可の確認を減らす】読むのは js/permissionMemory.js（許可の状態を裏で確かめるだけの小さな部品）だけ。
//   ・マイクが「拒否」と分かっている（permissions.query が denied）ときは、認識を始めずに、許可し直す方法だけを案内する
//   ・同意（外部の音声認識）は今までどおり1回だけ。2回目からは押せばすぐ聞き始める。OS の許可画面はアプリからは消せない
//     （iPhone のホーム画面のアプリは起動ごとに聞き直す：WebKit bug 327237）。そのことを初めての説明の中で1回だけ伝える

import { watchPermissionState, permissionSettingsHint, relaunchPromptNote, detectPlatform, PERMISSION_STATE } from "./permissionMemory.js";

export const QA_VOICE_LANG = "ja-JP";
export const QA_VOICE_CONSENT_KEY = "equalLoveIntroQuiz.qaVoiceConsent";
// 同意の印：local = 端末内の認識だけ／remote = 外部に送られることがあるブラウザの認識も使ってよい
export const QA_VOICE_CONSENT = Object.freeze({ LOCAL: "local-v1", REMOTE: "remote-v1" });
export const QA_VOICE_MODE = Object.freeze({ UNSUPPORTED: "unsupported", LOCAL: "local", REMOTE: "remote" });
// 押してから、この時間たっても聞き始めないときは止める（iPhone のホーム画面のアプリでは、start() のあと何のイベントも来ないことがある：
// js/partyBattleVoice.js の実機の記録。初めての権限の確認を待つ分、パーティー対戦より長め）
const START_TIMEOUT_MS = 6000;
// 【v441】マイクがまだ許可済みと分からないとき（OS の許可の画面が出るかもしれないとき）は、待つ時間を長めに。
//   6秒では、OS の画面の文を読んで［許可］を押す前に止まってしまい、もう一度マイクを押す必要があった（押す回数が1回増える）
const PROMPT_START_TIMEOUT_MS = 15000;
const LISTEN_LIMIT_MS = 15000; // 聞き続ける長さの上限（マイクを使い続けない）
const LOCAL_CHECK_TIMEOUT_MS = 2500;

// ---- 機能検出（DOM に触れない） ----

// どの音声認識が使えるか。win：window（テストでは偽物）
export function detectSpeechSupport(win) {
  const standard = win?.SpeechRecognition;
  const prefixed = win?.webkitSpeechRecognition;
  const Ctor = typeof standard === "function" ? standard : typeof prefixed === "function" ? prefixed : null;
  if (!Ctor) return { kind: "none", Ctor: null, canCheckLocal: false };
  // 端末内の認識を確かめられるのは、接頭辞の無い SpeechRecognition に available() と processLocally があるときだけ
  const canCheckLocal = Ctor === standard && typeof Ctor.available === "function" && Boolean(Ctor.prototype) && "processLocally" in Ctor.prototype;
  return { kind: Ctor === standard ? "standard" : "webkit", Ctor, canCheckLocal };
}

// 端末内の認識（日本語）が使えるか："available" / "downloadable" / "downloading" / "unavailable" / "unknown"（確かめられない）
export async function checkLocalRecognition(support, lang = QA_VOICE_LANG, timeoutMs = LOCAL_CHECK_TIMEOUT_MS) {
  if (!support?.canCheckLocal) return "unknown";
  try {
    const status = await Promise.race([
      support.Ctor.available({ langs: [lang], processLocally: true }),
      new Promise((resolve) => setTimeout(() => resolve("unknown"), timeoutMs)),
    ]);
    return ["available", "downloadable", "downloading", "unavailable"].includes(status) ? status : "unknown";
  } catch (error) {
    return "unknown";
  }
}

// どう動くかを決める（DOM に触れない）
//   返す形：{ mode, needsPanel, panel }
//   panel："keyboard"（使えない：キーボードの音声入力の案内）／"local"（端末内の認識の説明）／"remote"（外部に送られることの説明と選択）
export function decideVoiceStart({ support, localStatus, consent }) {
  if (!support || support.kind === "none") return { mode: QA_VOICE_MODE.UNSUPPORTED, needsPanel: true, panel: "keyboard" };
  if (localStatus === "available") {
    const agreed = consent === QA_VOICE_CONSENT.LOCAL || consent === QA_VOICE_CONSENT.REMOTE;
    return { mode: QA_VOICE_MODE.LOCAL, needsPanel: !agreed, panel: "local" };
  }
  return { mode: QA_VOICE_MODE.REMOTE, needsPanel: consent !== QA_VOICE_CONSENT.REMOTE, panel: "remote", canInstallLocal: localStatus === "downloadable" };
}

// 認識の結果から、確定した文と途中の文を取り出す
export function readRecognitionResults(event) {
  let finalText = "";
  let interimText = "";
  const results = event?.results ?? [];
  for (let index = event?.resultIndex ?? 0; index < results.length; index++) {
    const result = results[index];
    const transcript = String(result?.[0]?.transcript ?? "");
    if (result?.isFinal) finalText += transcript;
    else interimText += transcript;
  }
  return { finalText, interimText };
}

// 失敗の理由ごとの案内（SpeechRecognitionErrorEvent.error の値）
const KEYBOARD_HINT = "キーボードのマイクのボタン（音声入力）でも入力できます。";
export const QA_VOICE_ERROR_MESSAGES = Object.freeze({
  "no-speech": "声が聞き取れませんでした。もう一度マイクを押して、はっきり話してください。",
  "audio-capture": `マイクが見つからないか、使えませんでした。${KEYBOARD_HINT}`,
  "not-allowed": `マイクの使用が許可されていません。ブラウザ（端末）の設定でマイクを許可するか、${KEYBOARD_HINT}`,
  "service-not-allowed": `この端末・ブラウザでは、音声認識を使えませんでした（設定で音声入力が切ってある、など）。${KEYBOARD_HINT}`,
  network: `通信ができないため、声を文字にできませんでした（このブラウザの音声認識は通信を使います）。${KEYBOARD_HINT}`,
  "language-not-supported": `このブラウザでは、日本語の音声認識を使えませんでした。${KEYBOARD_HINT}`,
  "bad-grammar": "声を文字にできませんでした。もう一度マイクを押してください。",
  aborted: "マイクを止めました。",
  nomatch: "聞き取れませんでした。もう一度マイクを押して話してください。",
  timeout: `マイクを始められませんでした。もう一度押すか、${KEYBOARD_HINT}`,
  unknown: `声を文字にできませんでした。もう一度マイクを押すか、${KEYBOARD_HINT}`,
});
export function voiceErrorMessage(code) {
  return QA_VOICE_ERROR_MESSAGES[code] ?? QA_VOICE_ERROR_MESSAGES.unknown;
}
// 【v447 ui】画面に出す短い1行（くわしい文は上の QA_VOICE_ERROR_MESSAGES を［くわしく］の中に）。止めただけ（aborted）は何も出さない
export const QA_VOICE_ERROR_SHORT = Object.freeze({
  "no-speech": "聞き取れませんでした。もう一度押すか、文字で入力できます。",
  "audio-capture": "マイクを使えませんでした。文字で入力できます。",
  "not-allowed": "マイクが許可されていません。文字で入力できます。",
  "service-not-allowed": "この端末では音声認識を使えませんでした。文字で入力できます。",
  network: "通信ができず、声を文字にできませんでした。文字で入力できます。",
  "language-not-supported": "日本語の音声認識を使えませんでした。文字で入力できます。",
  "bad-grammar": "声を文字にできませんでした。もう一度押してください。",
  aborted: "",
  nomatch: "聞き取れませんでした。もう一度押すか、文字で入力できます。",
  timeout: "マイクを始められませんでした。文字で入力できます。",
  unknown: "声を文字にできませんでした。文字で入力できます。",
});
export function voiceErrorShort(code) {
  return QA_VOICE_ERROR_SHORT[code] ?? QA_VOICE_ERROR_SHORT.unknown;
}

// ---- 同意の保存（端末の中だけ。読めない端末では、毎回たずねる） ----
function safeStorage(storage) {
  if (storage) return storage;
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
}
export function readVoiceConsent(storage) {
  try {
    const value = safeStorage(storage)?.getItem(QA_VOICE_CONSENT_KEY) ?? null;
    return Object.values(QA_VOICE_CONSENT).includes(value) ? value : null;
  } catch (error) {
    return null;
  }
}
export function saveVoiceConsent(storage, value) {
  try {
    safeStorage(storage)?.setItem(QA_VOICE_CONSENT_KEY, value);
  } catch (error) {
    // 保存できない端末（プライベートブラウズなど）では、この画面を開いている間だけ有効
  }
}
export function clearVoiceConsent(storage) {
  try {
    safeStorage(storage)?.removeItem(QA_VOICE_CONSENT_KEY);
  } catch (error) {
    // 何もしない
  }
}

// ---- 画面の部品 ----

// 案内の文（説明の枠に出す）
export const QA_VOICE_TEXTS = Object.freeze({
  remoteTitle: "マイクで質問を入力する",
  remoteBody: [
    "質問への答えは、この端末の中で作ります。ただし、声を文字にする所は、ブラウザが提供する音声認識のサービスを使います。ブラウザによっては、声が外部（Google・Apple など、ブラウザを提供する会社のサービス）に送られます。",
    "アプリが声を録音して保存したり、アプリのサーバーへ送ったりすることはありません。認識した文は入力欄に入るだけで、自動では質問しません。",
    "音楽を再生中は、マイクを使う間、音楽が止まることがあります（あとで ▶ で再開できます）。",
  ],
  remoteUse: "外部の音声認識を使う",
  installLocal: "端末内の認識を準備する（日本語のデータをダウンロード）",
  localTitle: "マイクで質問を入力する（端末内の認識）",
  localBody: [
    "このブラウザは、声を端末の中で文字にできます（Web の仕様の説明では、この方式は声も文字も外部のサービスに送りません）。",
    "マイクの許可を求められたら［許可］を選んでください。認識した文は入力欄に入るだけで、自動では質問しません。",
    "音楽を再生中は、マイクを使う間、音楽が止まることがあります（あとで ▶ で再開できます）。",
  ],
  localUse: "マイクを使う",
  keyboardTitle: "このブラウザでは、アプリのマイク入力を使えません",
  keyboardBody: [
    "キーボードの音声入力を使えます。iPhone：キーボードのマイクのボタンを押して話します。Android：キーボード（Gboard など）のマイクのボタンを押して話します。",
    "話した文が入力欄に入ったら、確かめて［質問する］を押してください。キーボードの音声入力も、端末の設定によっては外部のサービスで文字にします。",
  ],
  keyboardShort: "使いたくないときは、キーボードの音声入力（キーボードのマイクのボタン）でも入力できます。",
  cancel: "使わない",
  close: "閉じる",
  // 聞いている間も、声をどこで文字にしているかを書く（端末内か、ブラウザの音声認識か）
  // 【v447 ui】短く（止めるボタンが横にあり、話し終わると止まることは見て分かる）。声をどこで文字にするかは残す
  listeningLocal: "聞いています（声は端末の中で文字にします）",
  listeningRemote: "聞いています（声はブラウザの音声認識で文字にします）",
  starting: "マイクの準備をしています…",
  startingPrompt: "マイクの準備をしています…（マイクの許可を求められたら［許可］を選んでください）",
  stop: "止める",
  // 【v447 ui】入れたあとの毎回の説明はやめた（自動では質問しないことは、初めての説明に書いてある）。前の文を置きかえたときだけ［元に戻す］と一緒に
  inserted: "声の文を入れました。",
  undo: "元に戻す",
  settingsRemote: "マイク入力：外部の音声認識を使う設定です。",
  settingsLocal: "マイク入力：端末内の認識を使う設定です。",
  revoke: "設定を取り消す",
  revoked: "マイク入力の設定を取り消しました。次にマイクを押したとき、もう一度説明します。",
});

const MIC_ICON = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="2"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// マイク入力を、質問の入力欄に付ける。
//   options: { form, input, submitButton, host（説明・状態を出す所）, settingsHost（設定の取り消しを出す所）,
//              win（window。テストでは偽物）, storage（localStorage。テストでは偽物）, isActiveScreen（今この画面か）,
//              startTimeoutMs・listenLimitMs（待つ時間。テスト用） }
//   返す：{ button, stop(), destroy(), getState() }
export function attachQaVoiceInput(options) {
  const { form, input, submitButton, host, settingsHost = null } = options;
  const win = options.win ?? window;
  const storage = options.storage ?? null;
  const isActiveScreen = options.isActiveScreen ?? (() => document.body.dataset.screen === "qa");
  // 待つ時間（テストでは短くする）
  const startTimeoutMs = options.startTimeoutMs ?? START_TIMEOUT_MS;
  const promptStartTimeoutMs = options.promptStartTimeoutMs ?? options.startTimeoutMs ?? PROMPT_START_TIMEOUT_MS;
  const listenLimitMs = options.listenLimitMs ?? LISTEN_LIMIT_MS;
  const support = detectSpeechSupport(win);
  // 【v441】端末の種類（説明の文を選ぶだけ）とマイクの許可の状態（裏で確かめる。画面は出さない）
  const platform = options.platform ?? detectPlatform(options.win ?? (typeof window !== "undefined" ? window : null));
  const micPermission = support.kind === "none" ? null : watchPermissionState("microphone", { nav: options.permissionsNav ?? win?.navigator ?? (typeof navigator !== "undefined" ? navigator : null) });
  // 失敗の案内（権限が無いときは、許可し直す方法を端末ごとに足す）
  const errorText = (code) => (code === "not-allowed" ? `マイクの使用が許可されていません。${permissionSettingsHint("microphone", platform)}${KEYBOARD_HINT}` : voiceErrorMessage(code));
  const state = { status: "idle", recognition: null, finalText: "", interimText: "", error: null, userStopped: false, timers: [], previousText: null, mode: null, destroyed: false, localStatus: null, base: null, discard: false };

  // 【v447 ui】聞き始めたときの入力欄（文・カーソルの位置）。認識した文は、ここに差し込む
  function captureBase() {
    const value = String(input.value ?? "");
    let start = typeof input.selectionStart === "number" ? input.selectionStart : value.length;
    let end = typeof input.selectionEnd === "number" ? input.selectionEnd : start;
    start = Math.max(0, Math.min(start, value.length));
    end = Math.max(start, Math.min(end, value.length));
    return { value, before: value.slice(0, start), after: value.slice(end) };
  }
  function setInputText(text, interim) {
    input.value = text;
    input.classList?.toggle("is-interim", Boolean(interim));
    onTextChange(text);
  }
  // 途中の文を、入力欄の中に薄い色で見せる
  function showInterim() {
    const base = state.base;
    if (!base) return;
    const heard = `${state.finalText}${state.interimText}`;
    if (!heard.trim()) return;
    setInputText(`${base.before}${heard}${base.after}`, true);
  }

  const button = el("button", "qa-voice-button");
  button.type = "button";
  button.dataset.support = support.kind;
  // 読み上げ：押すと何が起きるかを名前で伝える（聞いている間は「マイクを止める」。aria-pressed と名前の変化は併用しない）
  const label = support.kind === "none" ? "声で入力する方法" : "マイクで入力する";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = MIC_ICON;
  // 【v447 ui】［質問する］が入力欄の下の行（form の中の別の箱）にあっても、そのすぐ前に置く
  if (submitButton && submitButton.parentNode && form.contains(submitButton)) submitButton.parentNode.insertBefore(button, submitButton);
  else form.appendChild(button);
  // 入力欄の文を変えたことを、画面に知らせる（高さの調整など。input イベントは出さない＝利用者が打った文と区別する）
  const onTextChange = typeof options.onTextChange === "function" ? options.onTextChange : () => {};

  const status = el("p", "qa-voice-status");
  status.setAttribute("aria-live", "polite");
  status.hidden = true;
  const panel = el("section", "qa-voice-panel");
  panel.hidden = true;
  host.append(status, panel);
  const settings = settingsHost ? el("p", "qa-voice-settings") : null;
  if (settings) settingsHost.appendChild(settings);
  syncHost();

  // 説明も状態も出ていないときは、置き場ごと隠す（質問欄の下に空きを作らない）
  function syncHost() {
    host.hidden = status.hidden && panel.hidden;
  }

  function clearTimers() {
    state.timers.forEach((timer) => clearTimeout(timer));
    state.timers = [];
  }

  function setStatus(message, extras = [], isError = false) {
    status.replaceChildren();
    status.classList.remove("is-listening");
    status.classList.toggle("is-error", Boolean(message) && isError);
    if (!message) {
      status.hidden = true;
      syncHost();
      return;
    }
    status.hidden = false;
    status.appendChild(el("span", "qa-voice-status-text", message));
    extras.forEach((node) => status.appendChild(node));
    syncHost();
  }

  function renderButton() {
    const listening = state.status === "starting" || state.status === "listening";
    button.classList.toggle("is-listening", listening);
    form.classList?.toggle("is-voice-listening", listening);
    button.dataset.listening = String(listening);
    const text = listening ? "マイクを止める" : label;
    button.setAttribute("aria-label", text);
    button.title = text;
    button.innerHTML = listening ? STOP_ICON : MIC_ICON;
  }

  function renderSettings() {
    if (!settings) return;
    settings.replaceChildren();
    const consent = readVoiceConsent(storage);
    settings.hidden = !consent;
    if (!consent) return;
    settings.appendChild(el("span", null, consent === QA_VOICE_CONSENT.REMOTE ? QA_VOICE_TEXTS.settingsRemote : QA_VOICE_TEXTS.settingsLocal));
    const revoke = el("button", "qa-voice-revoke", QA_VOICE_TEXTS.revoke);
    revoke.type = "button";
    revoke.addEventListener("click", () => {
      stop("aborted", true);
      clearVoiceConsent(storage);
      renderSettings();
      closePanel();
      setStatus(QA_VOICE_TEXTS.revoked);
    });
    settings.appendChild(revoke);
  }

  function closePanel() {
    panel.hidden = true;
    panel.replaceChildren();
    syncHost();
  }

  function openPanel(kind, decision) {
    panel.replaceChildren();
    panel.hidden = false;
    panel.dataset.kind = kind;
    syncHost();
    const title = kind === "remote" ? QA_VOICE_TEXTS.remoteTitle : kind === "local" ? QA_VOICE_TEXTS.localTitle : QA_VOICE_TEXTS.keyboardTitle;
    const body = kind === "remote" ? QA_VOICE_TEXTS.remoteBody : kind === "local" ? QA_VOICE_TEXTS.localBody : QA_VOICE_TEXTS.keyboardBody;
    const heading = el("h3", "qa-voice-panel-title", title);
    heading.id = "qa-voice-panel-title";
    panel.setAttribute("aria-labelledby", heading.id);
    panel.appendChild(heading);
    body.forEach((line) => panel.appendChild(el("p", "qa-voice-panel-text", line)));
    // 【v441】iPhone のホーム画面のアプリだけ：OS の許可は起動ごとに聞かれる（アプリの説明は今回だけ）
    const relaunchNote = kind === "keyboard" ? "" : relaunchPromptNote("microphone", platform);
    if (relaunchNote) panel.appendChild(el("p", "qa-voice-panel-text qa-voice-panel-relaunch", relaunchNote));
    const actions = el("div", "qa-voice-panel-actions");
    if (kind === "remote") {
      const use = el("button", "qa-voice-use", QA_VOICE_TEXTS.remoteUse);
      use.type = "button";
      use.addEventListener("click", () => {
        saveVoiceConsent(storage, QA_VOICE_CONSENT.REMOTE);
        renderSettings();
        closePanel();
        startRecognition(QA_VOICE_MODE.REMOTE);
      });
      actions.appendChild(use);
      if (decision?.canInstallLocal) {
        // 端末内の認識のデータ（日本語）を、利用者が押したときだけブラウザに準備してもらう
        const install = el("button", "qa-voice-install", QA_VOICE_TEXTS.installLocal);
        install.type = "button";
        install.addEventListener("click", async () => {
          install.disabled = true;
          let ok = false;
          try {
            ok = Boolean(await support.Ctor.install({ langs: [QA_VOICE_LANG], processLocally: true }));
          } catch (error) {
            ok = false;
          }
          if (state.destroyed) return;
          if (ok) state.localStatus = await checkLocalRecognition(support);
          if (state.destroyed) return;
          if (ok && state.localStatus === "available") {
            saveVoiceConsent(storage, readVoiceConsent(storage) ?? QA_VOICE_CONSENT.LOCAL);
            renderSettings();
            closePanel();
            setStatus("端末内の認識を準備しました。もう一度マイクを押すと、端末の中で声を文字にします。");
          } else {
            install.disabled = false;
            setStatus("端末内の認識を準備できませんでした。");
          }
        });
        actions.appendChild(install);
      }
    } else if (kind === "local") {
      const use = el("button", "qa-voice-use", QA_VOICE_TEXTS.localUse);
      use.type = "button";
      use.addEventListener("click", () => {
        if (readVoiceConsent(storage) !== QA_VOICE_CONSENT.REMOTE) saveVoiceConsent(storage, QA_VOICE_CONSENT.LOCAL);
        renderSettings();
        closePanel();
        startRecognition(QA_VOICE_MODE.LOCAL);
      });
      actions.appendChild(use);
    }
    const cancel = el("button", "qa-voice-cancel", kind === "keyboard" ? QA_VOICE_TEXTS.close : QA_VOICE_TEXTS.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => {
      closePanel();
      input.focus?.();
    });
    actions.appendChild(cancel);
    panel.appendChild(actions);
    if (kind === "remote") panel.appendChild(el("p", "qa-voice-panel-note", QA_VOICE_TEXTS.keyboardShort));
    panel.querySelector(".qa-voice-use, .qa-voice-cancel")?.focus?.();
  }

  function finish() {
    clearTimers();
    const recognition = state.recognition;
    state.recognition = null;
    if (recognition) {
      recognition.onstart = recognition.onaudiostart = recognition.onresult = recognition.onerror = recognition.onend = recognition.onnomatch = null;
    }
    // 確定の文（isFinal）が来ないまま終わる端末がある（iPhone：js/partyBattleVoice.js の実機の記録）ので、途中の文を使う
    const finalText = (state.finalText.trim() || state.interimText.trim());
    const error = state.error;
    const base = state.base;
    const discard = state.discard;
    state.status = "idle";
    state.interimText = "";
    state.base = null;
    state.discard = false;
    renderButton();
    input.classList?.remove("is-interim");
    if (state.destroyed) return;
    // 聞いている途中で利用者が打った・［質問する］を押した：入力欄の文はそのまま（認識の文で上書きしない）
    if (discard) {
      setStatus("");
      return;
    }
    if (finalText) {
      // 認識した文を入力欄（カーソルの位置）に入れるだけ（自動で質問しない）。前に書いてあった文は［元に戻す］で戻せる
      const previous = base ? base.value : input.value;
      const before = base ? base.before : "";
      const after = base ? base.after : "";
      setInputText(`${before}${finalText}${after}`, false);
      try {
        input.setSelectionRange?.(before.length + finalText.length, before.length + finalText.length);
      } catch (error) {
        // カーソルを動かせない入力欄（テストの偽物など）
      }
      state.previousText = previous && previous !== input.value ? previous : null;
      if (state.previousText !== null) {
        const undo = el("button", "qa-voice-undo", QA_VOICE_TEXTS.undo);
        undo.type = "button";
        undo.addEventListener("click", () => {
          setInputText(state.previousText ?? "", false);
          state.previousText = null;
          setStatus("");
          input.focus?.();
        });
        setStatus(QA_VOICE_TEXTS.inserted, [undo]);
      } else setStatus("");
      // キーボードを勝手に出さない（iPhone では、押した操作の外の focus ではキーボードは出ない）。画面も動かさない
      input.focus?.({ preventScroll: true });
      return;
    }
    // 文が取れなかった：途中の文を見せていたら、聞く前の文に戻す
    if (base && input.value !== base.value) setInputText(base.value, false);
    if (state.userStopped) {
      if (error && error !== "aborted") showError(error);
      else setStatus("");
      return;
    }
    showError(error ?? "nomatch");
  }

  // 【v447 ui】失敗のお知らせは短い1行。くわしい案内（許可し直す方法・キーボードの音声入力）は［くわしく］を押したときだけ
  function showError(code) {
    const short = voiceErrorShort(code);
    const full = errorText(code);
    if (!short) {
      setStatus("");
      return;
    }
    const extras = [];
    if (full && full !== short) {
      const more = el("details", "qa-voice-error-more");
      more.appendChild(el("summary", null, "くわしく"));
      more.appendChild(el("span", "qa-voice-error-detail", full));
      extras.push(more);
    }
    setStatus(short, extras, true);
  }

  // 止める。reason：止めた理由（画面を離れた・取り消した＝"aborted"）。silent：案内を出さない
  function stop(reason = "aborted", silent = false, { keepText = false } = {}) {
    const recognition = state.recognition;
    if (!recognition) return false;
    state.userStopped = true;
    // 【v447 ui】利用者が打った・質問を送った：入力欄の今の文をそのまま残す
    if (keepText) state.discard = true;
    if (reason === "aborted" && !state.error) state.error = "aborted";
    try {
      // 画面を離れたときなどは、結果を待たずにすぐ止める（abort）。利用者の［止める］は、それまでの声を文字にする（stop）
      if (reason === "user") recognition.stop();
      else recognition.abort();
    } catch (error) {
      // すでに止まっている
    }
    if (reason === "user") {
      // stop のあと end が来ない実装に備えて、少し待っても終わらなければ片付ける（それまでに聞き取れた文は入れる）
      state.timers.push(setTimeout(() => {
        if (state.recognition === recognition) finish();
      }, 3000));
    } else {
      // abort のあとに end が来ない実装もあるので、ここで片付ける（画面を離れたときなどは、聞き取れた文も入れない）
      state.finalText = "";
      state.interimText = "";
      finish();
      if (silent || reason === "aborted") setStatus("");
    }
    return true;
  }

  function startRecognition(mode) {
    if (state.recognition || state.destroyed) return;
    if (!isActiveScreen()) return;
    let recognition;
    try {
      recognition = new support.Ctor();
    } catch (error) {
      showError("unknown");
      return;
    }
    recognition.lang = QA_VOICE_LANG;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    // 端末内の認識と確かめられたときだけ、端末の中で処理させる（確かめられないときは true にしない）
    if (mode === QA_VOICE_MODE.LOCAL) recognition.processLocally = true;
    state.recognition = recognition;
    state.mode = mode;
    state.finalText = "";
    state.interimText = "";
    state.error = null;
    state.userStopped = false;
    state.discard = false;
    state.base = captureBase();
    state.status = "starting";
    recognition.onstart = () => {
      if (state.recognition !== recognition) return;
      state.status = "listening";
      clearTimers();
      state.timers.push(setTimeout(() => stop("user"), listenLimitMs));
      renderButton();
      const stopButton = el("button", "qa-voice-stop", QA_VOICE_TEXTS.stop);
      stopButton.type = "button";
      stopButton.addEventListener("click", () => stop("user"));
      setStatus(mode === QA_VOICE_MODE.LOCAL ? QA_VOICE_TEXTS.listeningLocal : QA_VOICE_TEXTS.listeningRemote, [stopButton]);
      status.classList.add("is-listening");
    };
    recognition.onresult = (event) => {
      if (state.recognition !== recognition) return;
      const { finalText, interimText } = readRecognitionResults(event);
      if (finalText) state.finalText += finalText;
      state.interimText = interimText;
      // 【v447 ui】途中の文は、同じ入力欄の中に薄い色で（別の欄に出さない）
      showInterim();
    };
    recognition.onnomatch = () => {
      if (state.recognition === recognition && !state.error) state.error = "nomatch";
    };
    recognition.onerror = (event) => {
      if (state.recognition !== recognition) return;
      state.error = event?.error ?? "unknown";
    };
    recognition.onend = () => {
      if (state.recognition !== recognition) return;
      status.classList.remove("is-listening");
      finish();
    };
    renderButton();
    // 【v441】許可済みと分からないときは、OS の許可の画面が出るかもしれないことを一言
    setStatus(micPermission?.get() === PERMISSION_STATE.GRANTED ? QA_VOICE_TEXTS.starting : QA_VOICE_TEXTS.startingPrompt);
    // 押してもしばらく聞き始めないとき（権限の画面を閉じたまま・ホーム画面のアプリで動かない など）は止める
    state.timers.push(setTimeout(() => {
      if (state.recognition === recognition && state.status === "starting") {
        state.error = "timeout";
        try {
          recognition.abort();
        } catch (error) {
          // 何もしない
        }
        state.userStopped = false;
        finish();
      }
    }, micPermission?.get() === PERMISSION_STATE.GRANTED ? startTimeoutMs : promptStartTimeoutMs));
    try {
      recognition.start();
    } catch (error) {
      state.error = "unknown";
      finish();
    }
  }

  function decideAndStart(localStatus) {
    if (state.destroyed || !isActiveScreen()) return;
    const decision = decideVoiceStart({ support, localStatus, consent: readVoiceConsent(storage) });
    if (decision.needsPanel) openPanel(decision.panel, decision);
    else startRecognition(decision.mode);
  }

  function onButtonClick() {
    if (state.recognition) {
      stop("user");
      return;
    }
    closePanel();
    setStatus("");
    if (support.kind === "none") {
      openPanel("keyboard");
      return;
    }
    // 【v441】マイクが拒否されていると分かっているときは、始めない（拒否を尊重する）。許可し直す方法だけを出す
    //   （"prompt"・"unknown" は分からないので、今までどおり進む。Safari は拒否でも "prompt" と答えることがある）
    if (micPermission?.get() === PERMISSION_STATE.DENIED) {
      showError("not-allowed");
      return;
    }
    // iPhone（webkit）では、start() を押した操作の中で（待たずに）呼ばないと始まらないことがある（js/partyBattleVoice.js の実機の記録）。
    // 端末内の認識を確かめられないブラウザ・確かめ終わったあとは、待たずに決める
    if (!support.canCheckLocal) {
      decideAndStart("unknown");
      return;
    }
    if (state.localStatus === "available" || state.localStatus === "unavailable") {
      decideAndStart(state.localStatus);
      return;
    }
    // 端末内の認識を確かめる（Chrome など。確かめる間は少し待つ）
    checkLocalRecognition(support).then((localStatus) => {
      state.localStatus = localStatus;
      decideAndStart(localStatus);
    });
  }
  button.addEventListener("click", onButtonClick);

  // 画面を離れた・アプリが裏に回った・ページを閉じる：必ず止める
  const onVisibility = () => {
    if (document.visibilityState === "hidden") stop("aborted", true);
  };
  const onPageHide = () => stop("aborted", true);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  let observer = null;
  if (typeof MutationObserver === "function") {
    observer = new MutationObserver(() => {
      if (!isActiveScreen()) {
        stop("aborted", true);
        closePanel();
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-screen"] });
  }
  // 質問を送るときは、聞いている途中でも止める（送るのは利用者が［質問する］を押したときだけ）
  // 質問したあとは、マイクの説明・案内も閉じる（答えを読む邪魔をしない）
  form.addEventListener("submit", () => {
    stop("aborted", true, { keepText: true });
    closePanel();
    setStatus("");
  });
  // 【v447 ui】聞いている途中で文字を打ったら、認識を止めて、打った文をそのまま使う（すぐ文字入力に戻れる）。
  //   失敗のお知らせが出ているときも、打ち始めたら消す
  const onUserInput = () => {
    if (state.recognition) {
      input.classList?.remove("is-interim");
      stop("aborted", true, { keepText: true });
      return;
    }
    if (status.classList.contains("is-error")) setStatus("");
  };
  input.addEventListener("input", onUserInput);
  renderSettings();

  return {
    button,
    permissionReady: micPermission?.ready ?? Promise.resolve(null), // テスト用：マイクの許可の状態を確かめ終わったら
    stop: () => stop("aborted", true),
    destroy() {
      stop("aborted", true);
      state.destroyed = true;
      micPermission?.dispose();
      document.removeEventListener("visibilitychange", onVisibility);
      input.removeEventListener("input", onUserInput);
      window.removeEventListener("pagehide", onPageHide);
      observer?.disconnect();
    },
    getState: () => ({ micPermission: micPermission?.get() ?? null, status: state.status, mode: state.mode, listening: Boolean(state.recognition), panel: panel.hidden ? null : panel.dataset.kind ?? null, support: support.kind }),
  };
}
