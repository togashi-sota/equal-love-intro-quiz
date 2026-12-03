// 音楽再生（連続再生）のための「端末・ブラウザの種類」と「使える機能」を調べるファイル
// （2026-12-03新設・音楽のバックグラウンド再生の改善）。
//
// 【なぜ必要か】画面ロック中・別アプリ使用中の音楽の続き方は、OS（iPhone／Android）と
// ブラウザ（Safari／Chrome など）、ホーム画面に追加したアプリ（PWA）かどうかで変わる。
// 特に iPhone・iPad では、Chrome や Firefox も中身は Safari と同じ仕組み（WebKit）で動くため、
// 「iPhone・iPad かどうか」で曲の切り替え方を変える必要がある（js/continuousPlayEngine.js 参照）。
//
// 【方針】
// - 使える機能（Media Session など）は、名前があるかどうかで調べる（機能検出）。
// - OS の決まり（iPhone で曲が終わると音声の権利が閉じられる、など）は機能検出では分からないため、
//   UserAgent（ブラウザが名乗る文字列）から OS を判断する。ここだけは推定である点に注意。
// - 端末名・個人を特定できる情報は返さない（診断ログにそのまま載せても安全な粒度にする）。
// - window・navigator には直接さわらず、readAudioPlatformEnv() で集めた値を受け取る形にして、
//   テストからは偽の値を渡して確かめられるようにしている。

// 曲の切り替え方（js/continuousPlayEngine.js の TRACK_SWITCH_STRATEGY と同じ値）。
export const TRACK_SWITCH_STRATEGY_LOOP_WRAP = "loop-wrap";
export const TRACK_SWITCH_STRATEGY_ENDED = "ended";

// 本人が実機で確かめるときに、切り替え方を手で選べるようにするための保存場所
// （ふつうは保存されておらず「自動」。js/continuousPlayScreen.js の確認用の選択欄から変える）。
export const TRACK_SWITCH_OVERRIDE_STORAGE_KEY = "equalLoveIntroQuiz.musicTrackSwitchStrategy";
export const TRACK_SWITCH_OVERRIDE_VALUES = ["auto", TRACK_SWITCH_STRATEGY_LOOP_WRAP, TRACK_SWITCH_STRATEGY_ENDED];

// 本物の window から、判定に必要な値だけを安全に集める（どれかが読めなくても落ちない）。
export function readAudioPlatformEnv(win = typeof window !== "undefined" ? window : undefined) {
  const env = {
    userAgent: "",
    maxTouchPoints: 0,
    displayModeStandalone: false,
    navigatorStandalone: false,
    hasMediaSession: false,
    hasMediaMetadata: false,
    hasSetPositionState: false,
    hasAudioSession: false,
    audioSessionType: null,
    audioSessionState: null,
    hasFreezeEvent: false,
  };
  if (!win) return env;
  try {
    const nav = win.navigator || {};
    env.userAgent = String(nav.userAgent || "");
    env.maxTouchPoints = Number(nav.maxTouchPoints) || 0;
    env.navigatorStandalone = nav.standalone === true;
    env.hasMediaSession = Boolean(nav.mediaSession);
    env.hasMediaMetadata = typeof win.MediaMetadata === "function";
    env.hasSetPositionState = Boolean(nav.mediaSession) && typeof nav.mediaSession.setPositionState === "function";
    env.hasAudioSession = Boolean(nav.audioSession);
    env.audioSessionType = nav.audioSession && typeof nav.audioSession.type === "string" ? nav.audioSession.type : null;
    env.audioSessionState = nav.audioSession && typeof nav.audioSession.state === "string" ? nav.audioSession.state : null;
    env.hasFreezeEvent = Boolean(win.document) && "onfreeze" in win.document;
  } catch {
    // 読めない項目は初期値のまま（判定は「分からない」側に倒れるだけで、再生には影響しない）
  }
  try {
    env.displayModeStandalone = typeof win.matchMedia === "function" && win.matchMedia("(display-mode: standalone)").matches;
  } catch {
    env.displayModeStandalone = false;
  }
  return env;
}

function matchNumberVersion(text, pattern) {
  const match = text.match(pattern);
  if (!match) return null;
  return match[2] !== undefined ? `${match[1]}.${match[2]}` : match[1];
}

// OS・ブラウザ・実行のしかた（PWA かどうか）を判定する。
export function detectAudioPlatform(env) {
  const ua = String(env?.userAgent || "");
  const maxTouchPoints = Number(env?.maxTouchPoints) || 0;

  let os = "other";
  let osVersion = null;
  if (/iPhone|iPod/.test(ua)) {
    os = "ios";
    osVersion = matchNumberVersion(ua, /OS (\d+)[_.](\d+)/);
  } else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) {
    // iPadOS 13 以降の Safari は、既定で「Mac のふり」（Macintosh と名乗る）をする。
    // タッチ点が2つ以上ある Mac は実在しないため、それを iPad と判断する（よく使われる見分け方）。
    os = "ipados";
    osVersion = matchNumberVersion(ua, /OS (\d+)[_.](\d+)/) ?? matchNumberVersion(ua, /Version\/(\d+)\.(\d+)/);
  } else if (/Android/i.test(ua)) {
    os = "android";
    osVersion = matchNumberVersion(ua, /Android (\d+)(?:\.(\d+))?/);
  } else if (/Windows/.test(ua)) {
    os = "windows";
  } else if (/CrOS/.test(ua)) {
    os = "chromeos";
  } else if (/Macintosh/.test(ua)) {
    os = "macos";
  } else if (/Linux/.test(ua)) {
    os = "linux";
  }

  const isAppleMobile = os === "ios" || os === "ipados";
  let browser = "other";
  if (/\bLine\//.test(ua)) {
    browser = "line-in-app"; // LINE の中で開いたページ（アプリ内ブラウザ）
  } else if (/Instagram|FBAN|FBAV/.test(ua)) {
    browser = "sns-in-app";
  } else if (isAppleMobile) {
    if (/CriOS\//.test(ua)) browser = "chrome";
    else if (/FxiOS\//.test(ua)) browser = "firefox";
    else if (/EdgiOS\//.test(ua)) browser = "edge";
    else if (/Version\/[\d.]+.*Safari\//.test(ua)) browser = "safari";
    else browser = "webview-or-other"; // ホーム画面のアプリ（PWA）や、ほかのアプリの中の表示など
  } else if (/SamsungBrowser\//.test(ua)) {
    browser = "samsung-internet";
  } else if (/EdgA?\//.test(ua) || /Edg\//.test(ua)) {
    browser = "edge";
  } else if (/Firefox\//.test(ua)) {
    browser = "firefox";
  } else if (/OPR\//.test(ua)) {
    browser = "opera";
  } else if (os === "android" && /; wv\)/.test(ua)) {
    browser = "android-webview";
  } else if (/Chrome\//.test(ua)) {
    browser = "chrome";
  } else if (/Safari\//.test(ua)) {
    browser = "safari";
  }

  // iPhone・iPad では、どのブラウザも WebKit（Safari と同じ仕組み）で動く決まりになっている。
  let engine = "other";
  if (isAppleMobile) engine = "webkit";
  else if (browser === "firefox") engine = "gecko";
  else if (["chrome", "edge", "samsung-internet", "opera", "android-webview"].includes(browser)) engine = "blink";
  else if (browser === "safari") engine = "webkit";

  const isStandalone = Boolean(env?.displayModeStandalone) || Boolean(env?.navigatorStandalone);
  const isInAppBrowser = browser === "line-in-app" || browser === "sns-in-app" || browser === "android-webview";

  return {
    os,
    osVersion,
    browser,
    engine,
    isStandalone,
    isInAppBrowser,
    // iPhone・iPad の WebKit は、画面ロック中などに曲が「最後まで終わる」と、その後の再生を
    // 前面に戻るまで再開させないことがある（DESIGN.md・INVESTIGATION.md 参照）。
    isAppleMobileWebKit: isAppleMobile,
  };
}

// Media Session・Audio Session などが「あるかどうか」（あること＝効果がある、ではない点に注意）。
export function detectAudioApiSupport(env) {
  return {
    mediaSession: Boolean(env?.hasMediaSession),
    mediaMetadata: Boolean(env?.hasMediaMetadata),
    setPositionState: Boolean(env?.hasSetPositionState),
    audioSession: Boolean(env?.hasAudioSession),
    audioSessionType: env?.audioSessionType ?? null,
    audioSessionState: env?.audioSessionState ?? null,
    freezeEvent: Boolean(env?.hasFreezeEvent),
  };
}

// 曲の切り替え方を決める。override は "auto"／"loop-wrap"／"ended"（保存が無い・壊れているときは "auto"）。
// 自動のときは、iPhone・iPad（WebKit）だけ「ループ検出」、それ以外は今までどおり「曲の終わり（ended）」。
export function chooseTrackSwitchStrategy(platform, override = "auto") {
  if (override === TRACK_SWITCH_STRATEGY_LOOP_WRAP || override === TRACK_SWITCH_STRATEGY_ENDED) return override;
  return platform?.isAppleMobileWebKit ? TRACK_SWITCH_STRATEGY_LOOP_WRAP : TRACK_SWITCH_STRATEGY_ENDED;
}

export function readTrackSwitchOverride(storage = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    const value = storage?.getItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY);
    return TRACK_SWITCH_OVERRIDE_VALUES.includes(value) ? value : "auto";
  } catch {
    return "auto";
  }
}

export function writeTrackSwitchOverride(value, storage = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    if (value === TRACK_SWITCH_STRATEGY_LOOP_WRAP || value === TRACK_SWITCH_STRATEGY_ENDED) {
      storage?.setItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY, value);
    } else {
      storage?.removeItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY);
    }
  } catch {
    // 保存できない環境では「自動」のまま（再生には影響しない）
  }
}

// 診断ログ・画面の案内に使う、日本語の短い説明。
const OS_LABELS = { ios: "iPhone（iOS）", ipados: "iPad（iPadOS）", android: "Android", windows: "Windows", macos: "Mac", chromeos: "ChromeOS", linux: "Linux", other: "不明なOS" };
const BROWSER_LABELS = {
  safari: "Safari",
  chrome: "Chrome",
  firefox: "Firefox",
  edge: "Edge",
  opera: "Opera",
  "samsung-internet": "Samsung Internet",
  "android-webview": "アプリの中の表示（WebView）",
  "line-in-app": "LINE の中のブラウザ",
  "sns-in-app": "SNS アプリの中のブラウザ",
  "webview-or-other": "ホーム画面のアプリ、またはアプリの中の表示",
  other: "不明なブラウザ",
};

export function describeAudioPlatform(platform) {
  const osLabel = OS_LABELS[platform?.os] ?? OS_LABELS.other;
  const version = platform?.osVersion ? ` ${platform.osVersion}` : "";
  const browserLabel = BROWSER_LABELS[platform?.browser] ?? BROWSER_LABELS.other;
  const mode = platform?.isStandalone ? "ホーム画面に追加したアプリ（PWA）" : "ブラウザのタブ";
  return `${osLabel}${version} ／ ${browserLabel} ／ ${mode}`;
}
