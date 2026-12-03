// 連続再生（音楽プレイヤー）を、ロック画面・コントロールセンター・Android の通知欄・
// イヤホンや Bluetooth 機器のボタンとつなぐファイル（2026-12-03新設・音楽のバックグラウンド再生の改善）。
//
// 使うのはブラウザ標準の Media Session API（navigator.mediaSession）だけ。外部の仕組みは使わない。
// - 曲名・歌っている人・収録作品を表示する（画像は、このアプリ自身のアイコンだけ。公式写真・ジャケットは使わない）
// - 再生／一時停止／前の曲／次の曲／再生位置の移動 を、アプリの再生の仕組み（js/continuousPlayEngine.js）へ渡す
// - 再生中か止まっているかを、実際の再生状態に合わせて知らせる
//
// 【大事な注意】Media Session を使うこと自体は、バックグラウンドで再生が続くことの保証にはならない。
// 再生が続くかどうかは OS・ブラウザの決まりで決まる（DESIGN.md・DEVICE_CHECKLIST.md 参照）。
// Media Session が無いブラウザ（古い iPhone〈iOS 14 以前〉・Android の WebView など）では、何もしない
// （ブラウザ標準の表示・操作のまま、音楽の再生そのものは今までどおり続く）。
//
// 【iPhone での工夫】
// - 「10秒戻る／進む」の操作を null にしておくと、ロック画面に「前の曲／次の曲」のボタンが出る
//   （両方あると iOS は 10秒送りを優先して表示する）。
// - iPhone は、<audio>要素が「いま再生中のもの」になる前に登録した操作を無視することがあるため、
//   playing の知らせのたびに、前の曲／次の曲の操作を登録し直す（実機での確認が必要）。

const ALL_ACTIONS = ["play", "pause", "stop", "previoustrack", "nexttrack", "seekto", "seekbackward", "seekforward"];

// ロック画面に出してよい状態（それ以外の状態や、アプリ内のほかの音声に譲っている間は表示を外す）。
const ACTIVE_STATUSES = new Set(["loading", "playing", "paused", "interrupted", "error"]);

// このアプリ自身のアイコン（manifest.json と同じ画像）。公式の写真・ジャケットは使わない。
export const MEDIA_SESSION_ARTWORK = Object.freeze([
  { src: "assets/icons/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "assets/icons/icon-512.png", sizes: "512x512", type: "image/png" },
]);

// 曲データから、ロック画面に出す文字を作る（テストしやすいよう、ここだけ切り出してある）。
export function buildMediaMetadataInit(song) {
  const members = Array.isArray(song?.members) && song.members.length > 0 ? song.members : null;
  return {
    title: song?.title ?? "",
    artist: members ? `＝LOVE（${members.join("・")}）` : "＝LOVE",
    album: typeof song?.single === "string" ? song.single : "",
    artwork: MEDIA_SESSION_ARTWORK.map((art) => ({ ...art })),
  };
}

// navigatorLike: navigator（テストでは偽物）。MediaMetadataCtor: window.MediaMetadata（無ければ undefined）。
// actions: { play, pause, stop, previous, next, seekTo(seconds) } … ロック画面などで押されたときに呼ぶ関数。
export function createMediaSessionBridge({ navigatorLike, MediaMetadataCtor, audioElement, actions, log = () => {} }) {
  const session = navigatorLike && navigatorLike.mediaSession ? navigatorLike.mediaSession : null;
  const supported = session !== null;
  let active = false;
  let lastMetadataSongId = null;
  let lastState = null;
  const unsupportedActions = new Set();

  function safeSetActionHandler(action, handler) {
    if (unsupportedActions.has(action)) return false;
    try {
      session.setActionHandler(action, handler);
      return true;
    } catch {
      // 対応していない操作の名前は、ブラウザによって例外になる（以後は登録しない）
      unsupportedActions.add(action);
      return false;
    }
  }

  function registerActionHandlers(state) {
    safeSetActionHandler("play", () => {
      log("ロック画面・通知欄などから：再生");
      actions.play();
    });
    safeSetActionHandler("pause", () => {
      log("ロック画面・通知欄などから：一時停止");
      actions.pause();
    });
    safeSetActionHandler("stop", () => {
      log("ロック画面・通知欄などから：停止（一時停止として扱う）");
      actions.stop();
    });
    safeSetActionHandler(
      "previoustrack",
      state.canGoPrevious
        ? () => {
            log("ロック画面・通知欄などから：前の曲");
            actions.previous();
          }
        : null,
    );
    safeSetActionHandler(
      "nexttrack",
      state.canGoNext
        ? () => {
            log("ロック画面・通知欄などから：次の曲");
            actions.next();
          }
        : null,
    );
    safeSetActionHandler("seekto", (details) => {
      if (details && Number.isFinite(details.seekTime)) actions.seekTo(details.seekTime);
    });
    // 10秒送りを外して、iPhone のロック画面に「前の曲／次の曲」を出す
    safeSetActionHandler("seekbackward", null);
    safeSetActionHandler("seekforward", null);
  }

  function clearActionHandlers() {
    ALL_ACTIONS.forEach((action) => safeSetActionHandler(action, null));
  }

  function setPlaybackState(value) {
    try {
      session.playbackState = value;
    } catch {
      // 古い実装で代入できなくても、再生には影響しない
    }
  }

  // 今の再生位置・曲の長さを知らせる（ロック画面のシークバー）。曲の長さが分からない間は何もしない。
  function updatePositionState() {
    if (!supported || !active || typeof session.setPositionState !== "function") return;
    const duration = audioElement.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const rate = Number.isFinite(audioElement.playbackRate) && audioElement.playbackRate > 0 ? audioElement.playbackRate : 1;
    const position = Math.min(Math.max(0, Number(audioElement.currentTime) || 0), duration);
    try {
      session.setPositionState({ duration, playbackRate: rate, position });
    } catch (error) {
      log("ロック画面の再生位置を更新できなかった", { name: error?.name });
    }
  }

  function release() {
    if (!supported) return;
    try {
      session.metadata = null;
    } catch {
      // 外せなくても続ける
    }
    setPlaybackState("none");
    clearActionHandlers();
    active = false;
    lastMetadataSongId = null;
  }

  // 再生の状態が変わるたびに呼ぶ（js/continuousPlay.js が engine.onStateChange でつなぐ）。
  function sync(state) {
    lastState = state;
    if (!supported) return;
    const shouldBeActive = Boolean(state.currentSong) && !state.yieldedToOtherAudio && ACTIVE_STATUSES.has(state.status);
    if (!shouldBeActive) {
      if (active) {
        log("ロック画面・通知欄の表示を外す", { status: state.status, yielded: state.yieldedToOtherAudio });
        release();
      }
      return;
    }
    active = true;
    if (state.currentSong.id !== lastMetadataSongId) {
      if (typeof MediaMetadataCtor === "function") {
        try {
          session.metadata = new MediaMetadataCtor(buildMediaMetadataInit(state.currentSong));
        } catch (error) {
          log("曲の情報をロック画面へ渡せなかった", { name: error?.name });
        }
      }
      lastMetadataSongId = state.currentSong.id;
    }
    setPlaybackState(state.status === "playing" || state.status === "loading" ? "playing" : "paused");
    registerActionHandlers(state);
    updatePositionState();
  }

  if (supported && audioElement) {
    ["loadedmetadata", "durationchange", "seeked", "ratechange", "pause"].forEach((eventName) => {
      audioElement.addEventListener(eventName, updatePositionState);
    });
    // iPhone：再生が始まるたびに操作を登録し直す（いま再生中のものになる前の登録が無視されることがあるため）
    audioElement.addEventListener("playing", () => {
      if (active && lastState) registerActionHandlers(lastState);
      updatePositionState();
    });
  }

  return {
    supported,
    sync,
    release,
    updatePositionState,
    isActive: () => active,
  };
}
