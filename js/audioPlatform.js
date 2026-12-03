// 音楽再生（連続再生）のための「端末・ブラウザの種類」と「使える機能」を調べるファイル
// （2026-12-03新設・音楽のバックグラウンド再生の改善）。
//
// 【なぜ必要か】画面ロック中・別アプリ使用中の音楽の続き方は、OS（iPhone／Android）と
// ブラウザ（Safari／Chrome など）、ホーム画面に追加したアプリ（PWA）かどうかで変わる。
// 判定した結果は診断ログに残し、実機で止まったときに「どの環境で起きたか」を分けて調べられるようにする。
// iPhone・iPad では、Chrome や Firefox も中身は Safari と同じ仕組み（WebKit）で動く点に注意。
// 【2026-12-03 夕方の改訂】曲の切り替え方は、端末で自動的に変えない（すべての端末で標準の方式）。
// 実験的な「ループ検出」は、本人が開発者向けの画面で選んだときだけ使う（実機で効果が確かめられるまで）。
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

// 本人が実機で比べるときに、実験的な「ループ検出」を選んだことを覚えておく場所
// （ふつうは保存されておらず「標準」。開発者向けの画面〈js/musicDevTools.js〉からだけ変えられる）。
export const TRACK_SWITCH_OVERRIDE_STORAGE_KEY = "equalLoveIntroQuiz.musicTrackSwitchStrategy";
export const TRACK_SWITCH_SETTING_STANDARD = "standard";
export const TRACK_SWITCH_OVERRIDE_VALUES = [TRACK_SWITCH_SETTING_STANDARD, TRACK_SWITCH_STRATEGY_LOOP_WRAP];

// 開発者向けの道具（切り替え方の選択・止まった場面を分けるための「印」）を、連続再生画面に出すかどうか。
// アプリの URL に ?musicdev=on を付けて1回開くと、その端末だけで出る（?musicdev=off で消える）。
// ふつうの利用者には出さない。管理者は、既存の「音源診断ログ」画面からも同じ道具を使える。
export const MUSIC_DEV_TOOLS_STORAGE_KEY = "equalLoveIntroQuiz.musicDevTools";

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
    // 前面に戻るまで再開させないことがある、と報告されている（INVESTIGATION.md P1。実機では未確認）。
    // 記録・案内のための情報で、これを見て曲の切り替え方を自動で変えることはしない。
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

// 曲の切り替え方を決める。setting は "standard"（既定）／"loop-wrap"（実験的）。
// 端末（platform）によって自動で変えることはしない（iPhone でも Android でも PC でも、既定は標準の方式）。
// platform は記録のために受け取るだけ（将来、実機の結果で端末ごとの既定を決めるときの入口）。
export function chooseTrackSwitchStrategy(platform, setting = TRACK_SWITCH_SETTING_STANDARD) {
  return setting === TRACK_SWITCH_STRATEGY_LOOP_WRAP ? TRACK_SWITCH_STRATEGY_LOOP_WRAP : TRACK_SWITCH_STRATEGY_ENDED;
}

// 保存されている設定を読む。"loop-wrap" のときだけ実験的な方式、それ以外（保存なし・壊れた値・以前の版の "auto"／"ended"）は標準。
export function readTrackSwitchOverride(storage = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    return storage?.getItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY) === TRACK_SWITCH_STRATEGY_LOOP_WRAP
      ? TRACK_SWITCH_STRATEGY_LOOP_WRAP
      : TRACK_SWITCH_SETTING_STANDARD;
  } catch {
    return TRACK_SWITCH_SETTING_STANDARD;
  }
}

export function writeTrackSwitchOverride(value, storage = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    if (value === TRACK_SWITCH_STRATEGY_LOOP_WRAP) {
      storage?.setItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY, value);
    } else {
      storage?.removeItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY);
    }
  } catch {
    // 保存できない環境では「標準」のまま（再生には影響しない）
  }
}

// URL の ?musicdev=on／off を読んで、開発者向けの道具を出すかを保存する。戻り値は「出すか」。
export function applyMusicDevToolsUrlFlag(search, storage = typeof localStorage !== "undefined" ? localStorage : undefined) {
  try {
    const value = new URLSearchParams(search || "").get("musicdev");
    if (value === "on") storage?.setItem(MUSIC_DEV_TOOLS_STORAGE_KEY, "on");
    else if (value === "off") storage?.removeItem(MUSIC_DEV_TOOLS_STORAGE_KEY);
    return storage?.getItem(MUSIC_DEV_TOOLS_STORAGE_KEY) === "on";
  } catch {
    return false;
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
