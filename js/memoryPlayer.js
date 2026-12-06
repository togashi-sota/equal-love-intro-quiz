// 思い出の再生（2026-12-06 v440 新設）：写真のスライドショー・動画の連続再生・写真と動画を混ぜた再生。開いたときだけ読み込む。
//
// 使い方（思い出アルバム・推し活ストーリーから呼ぶ）：
//   const player = openMemoryPlayer({ items, mode, startIndex, title });  …  player.close();
//   mode："slideshow"（写真だけ）／ "videos"（動画を続けて）／ "mixed"（写真と動画を順番に）
//   items：[{ id, kind: "photo"|"video", loadBlob: () => Promise<Blob>, loadThumb?: () => Promise<Blob>, date?, title? }]
//     ・写真・動画は、見せる直前に loadBlob で読む（全部を先に読まない）。先読みは「次の1件」だけ。
//     ・【ストーリー用の拡張】render?: (holder) => Promise<{ video?, release?, caption? }>、seconds?（写真を見せる秒数）。
//       フレーム付きの作品のように、自分で描くものは render で描く（js/photoStudioStory.js）。
//
// 決まり：
//   ・開いたらすぐ始まる。細かい設定（表示時間・ランダム・くり返し・順番・音）は［設定］を押したときだけ出す。前回の設定を覚える。
//   ・画面が消えた・ほかのアプリに移ったときは止める（戻っても勝手に再開しない）。
//   ・閉じたら Object URL をすべて解放し、もとの画面・スクロールの位置・押していたボタンに戻る
//     （画面の固定と位置の復元は .modal-overlay の共通の仕組み＝js/scrollLock.js。端末の「戻る」でも閉じる＝js/appHistory.js）。
//   ・iPhone の Safari の自動再生の決まり：動画は1つの <video>（playsinline）を使い回す。開いたとき（利用者が押した直後）に
//     その <video> の再生を一度呼んでおくと、次の動画からも音つきで続けて再生できる。音つきの自動再生が止められたときは、
//     音を消して再生し［音を出す］を出す。音を消しても再生できない（省電力モードなど）ときは、大きな［再生］を出す。
//   ・音の出る動画を再生したら、ほかの音（連続再生など）を止める（js/playbackCoordinator.js）。閉じても音楽は再開しない。
//   ・アプリの中の楽曲は使わない（動画の音は、利用者の動画の音だけ）。
import { registerPlaybackStopper, notifyPlaybackStarting } from "./playbackCoordinator.js";
import { isMovieLabEnabled } from "./photoStudioLab.js";

export const MEMORY_PLAYER_SETTINGS_KEY = "memoryPlayer.settings";
export const PHOTO_SECONDS_CHOICES = Object.freeze([3, 5, 8, 12]);
export const DEFAULT_PLAYER_SETTINGS = Object.freeze({ photoSeconds: 5, shuffle: false, loop: false, muted: false, volume: 1 });
export const MEMORY_PLAYER_MODES = Object.freeze(["slideshow", "videos", "mixed"]);
const BARS_MAX = 30; // これより多いときは、進み具合の線を「今の1件」だけにする
const SWIPE_MIN_PX = 48;
const ERROR_SKIP_MS = 2500; // 表示できなかったものは、少し見せてから次へ
const PLAYBACK_KEY = "memoryPlayer";
const STYLE_ID = "memory-player-css";
// 音のアイコン（アプリのほかの線のアイコンと同じ描き方。絵文字は端末で見た目が変わるので使わない）
const SPEAKER_ON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4ZM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SPEAKER_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4ZM17 9.5l5 5M22 9.5l-5 5"/></svg>';

// ---- 設定（前回の設定を覚える。写真・動画のデータには触れない） ----
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadPlayerSettings(storage = defaultStorage()) {
  let saved = {};
  try {
    saved = JSON.parse(storage?.getItem(MEMORY_PLAYER_SETTINGS_KEY) ?? "{}") ?? {};
  } catch {
    saved = {};
  }
  const volume = Number(saved.volume);
  return {
    photoSeconds: PHOTO_SECONDS_CHOICES.includes(saved.photoSeconds) ? saved.photoSeconds : DEFAULT_PLAYER_SETTINGS.photoSeconds,
    shuffle: saved.shuffle === true,
    loop: saved.loop === true,
    muted: saved.muted === true,
    volume: Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : DEFAULT_PLAYER_SETTINGS.volume,
  };
}

export function savePlayerSettings(settings, storage = defaultStorage()) {
  try {
    storage?.setItem(MEMORY_PLAYER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 保存できない環境（プライベートブラウズなど）：次に開いたときは既定の設定
  }
}

// ---- 並べ方（画面に触れない。テストで確かめる） ----
// mode に合うものだけを選ぶ。戻り値：{ list（選んだもの）, start（list の中の最初の番号） }
export function selectItems(items, mode, startIndex = 0) {
  const usable = (Array.isArray(items) ? items : [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item && (typeof item.render === "function" || typeof item.loadBlob === "function"))
    .filter(({ item }) => typeof item.render === "function" || mode === "mixed" || (mode === "slideshow" ? item.kind === "photo" : item.kind === "video"))
    .filter(({ item }) => typeof item.render === "function" || item.kind === "photo" || item.kind === "video");
  // 最初に見せるもの：指定したものが選ばれなかったときは、その後ろで一番近いもの
  let start = usable.findIndex(({ index }) => index >= Number(startIndex || 0));
  if (start < 0) start = 0;
  return { list: usable.map(({ item }) => item), start };
}

// 見せる順（list の番号の並び）。ランダムのときは「今のもの」を先頭にして、残りを混ぜる
export function makeOrder(length, { shuffle = false, first = 0, random = Math.random } = {}) {
  const order = Array.from({ length }, (_, index) => index);
  if (!shuffle || length < 2) return order;
  const rest = order.filter((index) => index !== first);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

// 順番の入れかえ（新しい配列を返す）
export function moveInOrder(order, from, to) {
  if (from < 0 || from >= order.length || to < 0 || to >= order.length || from === to) return order.slice();
  const next = order.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// 【v440 uxfix R-12】日付の書き方を、思い出アルバムの全画面・見出しとそろえる（2026年12月6日）
export function playerDateText(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(date)) return "";
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

export function itemLabel(item, position) {
  const kind = item.kind === "video" ? "動画" : "写真";
  const date = playerDateText(item.date);
  // 動画は「動画」と分かるように（題名に「動画」が入っていれば重ねない）
  const videoMark = item.title && item.kind === "video" && !item.title.includes("動画") ? "・動画" : "";
  return `${position + 1}. ${item.title || kind}${date ? `（${date}）` : ""}${videoMark}`;
}

// iPhone の Safari は、ページから音量を変えられない（端末のボタンだけ）。変えられない端末では音量のつまみを出さない
export function canSetVolume(doc = globalThis.document) {
  try {
    const probe = doc.createElement("video");
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

// ---- 確かめ用：開いている数・解放していない Object URL の数 ----
let liveObjectUrls = 0;
let current = null;
export function memoryPlayerStats() {
  return { liveObjectUrls, open: Boolean(current) };
}

let stopperRegistered = false;
function registerStopper() {
  if (stopperRegistered) return;
  stopperRegistered = true;
  // ほかの音（連続再生・クイズなど）が始まったら、音の出ている動画を止める
  registerPlaybackStopper(PLAYBACK_KEY, () => current?.stopForOtherAudio());
}

export function ensureMemoryPlayerStyles(doc = document) {
  if (doc.getElementById(STYLE_ID)) return;
  const link = doc.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = new URL("../css/memoryPlayer.css", import.meta.url).href;
  doc.head.append(link);
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== "string") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  });
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// 開いたときにスクロールしていた入れ物（画面の中の一覧など）。window の位置は js/scrollLock.js が戻す
function captureInnerScroll(origin) {
  const saved = [];
  for (let node = origin?.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.scrollTop > 0 || node.scrollLeft > 0) saved.push([node, node.scrollTop, node.scrollLeft]);
  }
  return () => saved.forEach(([node, top, left]) => node.isConnected && node.scrollTo?.(left, top));
}

// ---- 開く ----
// options：{ items, mode, startIndex, title, idPrefix（画面の id の頭。既定 "mp"）, storage, labEnabled（試験中の思い出動画を出すか。既定は端末の切り替え）, onClose }
export function openMemoryPlayer({ items, mode = "mixed", startIndex = 0, title = "", idPrefix = "mp", storage = defaultStorage(), labEnabled, onClose } = {}) {
  current?.close();
  const doc = document;
  ensureMemoryPlayerStyles(doc);
  registerStopper();
  const playMode = MEMORY_PLAYER_MODES.includes(mode) ? mode : "mixed";
  const { list, start } = selectItems(items, playMode, startIndex);
  const settings = loadPlayerSettings(storage);
  const origin = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  const restoreInnerScroll = captureInnerScroll(origin);
  const volumeSettable = canSetVolume(doc);
  const hasSharedVideo = list.some((item) => item.kind === "video" && typeof item.render !== "function");
  const showLab = (labEnabled ?? isMovieLabEnabled(storage)) && list.some((item) => typeof item.loadBlob === "function");
  const id = (name) => `${idPrefix}-${name}`;

  const state = {
    order: makeOrder(list.length, { shuffle: settings.shuffle, first: start }),
    pos: 0,
    playing: true, // 利用者が「再生中」にしているか（一時停止で false）
    token: 0,
    view: null, // 今見せているもの：{ kind, video?, release() }
    timer: 0,
    photoStartedAt: 0,
    photoRemaining: 0,
    photoTotal: 0,
    prefetch: null, // { listIndex, promise }
    urls: new Set(),
    failures: 0,
    forcedMute: false,
    pausingByApp: false,
    closed: false,
    ended: false,
  };
  if (!settings.shuffle) state.pos = start;

  // ---- 画面 ----
  const titleText = el("p", { class: "mp-title", id: id("title"), text: title || (playMode === "slideshow" ? "スライドショー" : playMode === "videos" ? "動画を続けて再生" : "思い出を再生") });
  const counter = el("span", { class: "mp-count", id: id("count"), "aria-live": "polite" });
  const closeButton = el("button", { type: "button", class: "mp-icon-button", id: id("close"), "aria-label": "閉じる", text: "×" });
  const settingsButton = el("button", { type: "button", class: "mp-icon-button", id: id("settings"), "aria-label": "設定", "aria-expanded": "false", "aria-controls": id("sheet") });
  settingsButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/></svg>';
  const bars = el("div", { class: "mp-bars", id: id("bars"), "aria-hidden": "true" });
  const slide = el("div", { class: "mp-slide", id: id("slide") });
  const prevZone = el("button", { type: "button", class: "mp-zone mp-zone--prev", tabindex: "-1", "aria-hidden": "true" });
  const nextZone = el("button", { type: "button", class: "mp-zone mp-zone--next", tabindex: "-1", "aria-hidden": "true" });
  const centerButton = el("button", { type: "button", class: "mp-center", id: id("tap-play"), hidden: true, text: "▶ 再生する" });
  const soundButton = el("button", { type: "button", class: "mp-sound", id: id("unmute"), hidden: true, text: "音を出す" });
  const stage = el("div", { class: "mp-stage", id: id("stage") }, slide, prevZone, nextZone, centerButton, soundButton);
  const caption = el("p", { class: "mp-caption", id: id("caption") });
  const seek = el("input", { type: "range", class: "mp-seek", id: id("seek"), min: "0", max: "0", step: "0.1", value: "0", "aria-label": "再生位置" });
  const timeText = el("span", { class: "mp-time", id: id("time"), text: "0:00 / 0:00" });
  const muteButton = el("button", { type: "button", class: "mp-icon-button", id: id("mute"), "aria-pressed": settings.muted ? "true" : "false", "aria-label": "音を消す" });
  const volume = el("input", { type: "range", class: "mp-volume", id: id("volume"), min: "0", max: "1", step: "0.05", value: String(settings.volume), "aria-label": "音量", hidden: !volumeSettable });
  const seekRow = el("div", { class: "mp-seek-row", id: id("seek-row"), hidden: true }, timeText, seek, muteButton, volume);
  const prevButton = el("button", { type: "button", class: "mp-icon-button", id: id("prev"), "aria-label": "前へ", text: "‹" });
  const playButton = el("button", { type: "button", class: "mp-icon-button mp-play", id: id("play"), "aria-label": "一時停止" });
  const nextButton = el("button", { type: "button", class: "mp-icon-button", id: id("next"), "aria-label": "次へ", text: "›" });
  const controls = el("div", { class: "mp-controls" }, seekRow, el("div", { class: "mp-buttons" }, prevButton, playButton, nextButton));
  const sheet = el("div", { class: "mp-sheet", id: id("sheet"), hidden: true, role: "group", "aria-label": "再生の設定" });
  const overlay = el(
    "div",
    { class: "modal-overlay mp-player", id: id("player"), role: "dialog", "aria-modal": "true", "aria-label": titleText.textContent, style: "background:#0e0410;z-index:95" },
    el("div", { class: "mp-top" }, closeButton, el("div", { class: "mp-titles" }, titleText, counter), settingsButton),
    bars,
    stage,
    caption,
    controls,
    sheet,
  );

  // 1つの <video> を使い回す（iPhone：最初の再生を利用者の操作から始めると、次の動画も続けて再生できる）
  const video = hasSharedVideo ? el("video", { class: "mp-video", id: id("video"), playsinline: true, preload: "auto", disablePictureInPicture: true }) : null;
  if (video) {
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.controls = false;
    video.muted = settings.muted;
    if (volumeSettable) video.volume = settings.volume;
  }

  // ---- Object URL（全部を数えて、閉じたら必ず解放） ----
  const createUrl = (blob) => {
    const url = URL.createObjectURL(blob);
    state.urls.add(url);
    liveObjectUrls += 1;
    return url;
  };
  const revokeUrl = (url) => {
    if (!url || !state.urls.delete(url)) return;
    URL.revokeObjectURL(url);
    liveObjectUrls -= 1;
  };

  // ---- 進み具合の線 ----
  const manyItems = list.length > BARS_MAX;
  bars.replaceChildren(...Array.from({ length: manyItems ? 1 : list.length }, () => el("span", { class: `mp-bar ${idPrefix}-bar` }, el("i"))));
  const setBars = ({ fraction = 0, animateSeconds = 0 } = {}) => {
    [...bars.children].forEach((bar, i) => {
      const fill = bar.firstChild;
      const isCurrent = manyItems || i === state.pos;
      fill.style.transition = "none";
      fill.style.width = isCurrent ? `${Math.round(fraction * 1000) / 10}%` : i < state.pos ? "100%" : "0%";
      if (isCurrent && animateSeconds > 0) {
        void fill.offsetWidth;
        fill.style.transition = `width ${animateSeconds}s linear`;
        fill.style.width = "100%";
      }
    });
  };

  const currentItem = () => list[state.order[state.pos]];
  const updateHeader = () => {
    const item = currentItem();
    counter.textContent = list.length ? `${state.pos + 1} / ${list.length}` : "";
    const date = playerDateText(item?.date);
    caption.textContent = [item?.title, date].filter(Boolean).join("・");
  };
  const updatePlayButton = () => {
    playButton.textContent = state.playing ? "❚❚" : "▶";
    playButton.setAttribute("aria-label", state.playing ? "一時停止" : "再開");
    overlay.dataset.playing = state.playing ? "true" : "false";
  };
  const updateMuteButton = () => {
    const muted = state.view?.video ? state.view.video.muted : settings.muted;
    muteButton.innerHTML = muted ? SPEAKER_OFF_SVG : SPEAKER_ON_SVG;
    muteButton.setAttribute("aria-pressed", muted ? "true" : "false");
    muteButton.setAttribute("aria-label", muted ? "音を出す" : "音を消す");
  };

  // ---- 写真の時間 ----
  const clearTimer = () => {
    clearTimeout(state.timer);
    state.timer = 0;
  };
  const startPhotoTimer = () => {
    clearTimer();
    if (!state.playing || state.view?.kind !== "photo") return;
    state.photoStartedAt = performance.now();
    const remaining = Math.max(0, state.photoRemaining);
    setBars({ fraction: 1 - remaining / (state.photoTotal || 1), animateSeconds: remaining / 1000 });
    const token = state.token;
    state.timer = setTimeout(() => {
      if (token === state.token && state.playing) goNext({ auto: true });
    }, remaining);
  };
  const freezePhotoTimer = () => {
    if (!state.timer) return;
    clearTimer();
    state.photoRemaining = Math.max(0, state.photoRemaining - (performance.now() - state.photoStartedAt));
    setBars({ fraction: 1 - state.photoRemaining / (state.photoTotal || 1) });
  };

  // ---- 先読み（次の1件の Blob だけ。Object URL は見せるときに作る） ----
  const nextPos = () => (state.pos + 1 < list.length ? state.pos + 1 : settings.loop && !settings.shuffle && list.length > 1 ? 0 : -1);
  const prefetchNext = () => {
    const pos = nextPos();
    const listIndex = pos >= 0 ? state.order[pos] : -1;
    const item = list[listIndex];
    if (!item || typeof item.render === "function" || state.prefetch?.listIndex === listIndex) return;
    const promise = Promise.resolve().then(() => item.loadBlob());
    promise.catch(() => {});
    state.prefetch = { listIndex, promise };
  };
  const takeBlob = (listIndex) => {
    if (state.prefetch?.listIndex === listIndex) {
      const { promise } = state.prefetch;
      state.prefetch = null;
      return promise;
    }
    state.prefetch = null; // 違うものを先読みしていたら捨てる（2件以上を持たない）
    return Promise.resolve().then(() => list[listIndex].loadBlob());
  };

  const releaseView = (view) => {
    try {
      view?.release?.();
    } catch {
      // そのまま
    }
  };

  const showMessage = (text) => slide.replaceChildren(el("p", { class: "mp-message", id: id("message"), text }));

  // ---- 動画の再生（iPhone の自動再生の決まりに合わせる） ----
  const hideBlocked = () => {
    centerButton.hidden = true;
  };
  const attemptPlay = async (target) => {
    if (!target || state.closed) return;
    const token = state.token;
    if (target === video) target.muted = settings.muted || state.forcedMute;
    try {
      await target.play();
      if (token !== state.token) return;
      hideBlocked();
      soundButton.hidden = !(state.forcedMute && !settings.muted);
    } catch (error) {
      // 読み直し（AbortError）・再生できない形式（error イベントの側で知らせて次へ）は、ここでは何もしない
      if (token !== state.token || state.closed || error?.name === "AbortError" || error?.name === "NotSupportedError" || target.error) return;
      if (error?.name === "NotAllowedError" && !target.muted) {
        // 音つきの自動再生が止められた：音を消して続け、［音を出す］を出す
        state.forcedMute = true;
        target.muted = true;
        updateMuteButton();
        try {
          await target.play();
          if (token !== state.token) return;
          hideBlocked();
          soundButton.hidden = false;
          return;
        } catch {
          // 音を消しても再生できない（省電力モードなど）：大きな［再生］
        }
      }
      if (token !== state.token) return;
      state.playing = false;
      updatePlayButton();
      centerButton.hidden = false;
    }
  };

  const onVideoEnded = () => {
    if (state.playing) goNext({ auto: true });
    else setBars({ fraction: 1 });
  };
  const onVideoTime = (target) => {
    if (state.view?.video !== target) return;
    const duration = Number.isFinite(target.duration) ? target.duration : 0;
    if (document.activeElement !== seek) seek.value = String(target.currentTime);
    seek.max = String(duration || 0);
    timeText.textContent = `${formatClock(target.currentTime)} / ${formatClock(duration)}`;
    if (duration > 0) setBars({ fraction: Math.min(1, target.currentTime / duration) });
  };
  const onVideoPause = (target) => {
    // 利用者・アプリの操作ではない一時停止（電話・ほかの音・iPhone の割り込み）：再生中の印を合わせる
    if (state.view?.video !== target || state.pausingByApp || target.ended || state.closed) return;
    if (state.playing) {
      state.playing = false;
      updatePlayButton();
    }
  };
  const bindVideoEvents = (target) => {
    target.addEventListener("ended", () => state.view?.video === target && onVideoEnded());
    target.addEventListener("timeupdate", () => onVideoTime(target));
    target.addEventListener("loadedmetadata", () => onVideoTime(target));
    target.addEventListener("pause", () => onVideoPause(target));
    target.addEventListener("volumechange", () => {
      updateMuteButton();
      if (target === video && !target.paused && !target.muted && target.volume > 0) notifyPlaybackStarting(PLAYBACK_KEY);
    });
    target.addEventListener("play", () => {
      if (target === video && !target.muted && target.volume > 0) notifyPlaybackStarting(PLAYBACK_KEY);
    });
    target.addEventListener("error", () => {
      if (state.view?.video !== target || !target.getAttribute("src")) return;
      const failed = state.view;
      state.view = null;
      releaseView(failed);
      failCurrent("この動画は、この端末では再生できませんでした（形式によっては再生できません）。");
    });
  };
  if (video) bindVideoEvents(video);

  const pauseMedia = () => {
    const target = state.view?.video;
    if (!target || target.paused) return;
    state.pausingByApp = true;
    target.pause();
    state.pausingByApp = false;
  };

  // ---- 1件を見せる ----
  async function show(pos) {
    if (state.closed || list.length === 0) return;
    state.ended = false;
    state.pos = Math.max(0, Math.min(list.length - 1, pos));
    state.token += 1;
    const token = state.token;
    clearTimer();
    pauseMedia();
    centerButton.hidden = true;
    soundButton.hidden = true;
    updateHeader();
    updateOrderList();
    setBars({ fraction: 0 });
    const listIndex = state.order[state.pos];
    const item = list[listIndex];
    const previous = state.view;
    state.view = null;
    let view = null;
    try {
      if (typeof item.render === "function") {
        // ストーリーの作品など：自分で描く
        releaseView(previous);
        slide.replaceChildren(el("p", { class: "mp-message", text: "読み込んでいます…" }));
        const holder = el("div", { class: "mp-slide" });
        const result = (await item.render(holder)) ?? {};
        if (token !== state.token || state.closed) {
          releaseView(result);
          return;
        }
        slide.replaceChildren(holder);
        if (typeof result.caption === "string") caption.textContent = result.caption;
        if (result.video) {
          result.video.playsInline = true;
          result.video.setAttribute("playsinline", "");
          result.video.controls = false;
          bindVideoEvents(result.video);
        }
        view = { kind: result.video ? "video" : "photo", video: result.video ?? null, release: () => result.release?.() };
      } else if (item.kind === "photo") {
        const blob = await takeBlob(listIndex);
        if (token !== state.token || state.closed) return;
        const url = createUrl(blob);
        const image = el("img", { class: "mp-photo", id: id("photo"), alt: item.title || "写真", decoding: "async", draggable: "false" });
        image.src = url;
        try {
          await image.decode();
        } catch {
          if (!image.complete || !image.naturalWidth) {
            revokeUrl(url);
            throw new Error("decode");
          }
        }
        if (token !== state.token || state.closed) {
          revokeUrl(url);
          return;
        }
        // 新しい写真を描けてから、前のものを片づける（ちらつかない）
        slide.replaceChildren(image);
        releaseView(previous);
        view = { kind: "photo", release: () => revokeUrl(url) };
      } else {
        releaseView(previous);
        let posterUrl = "";
        if (typeof item.loadThumb === "function") {
          try {
            const thumb = await item.loadThumb();
            if (token !== state.token || state.closed) return;
            if (thumb) posterUrl = createUrl(thumb);
          } catch {
            posterUrl = "";
          }
        }
        if (posterUrl) video.poster = posterUrl;
        else video.removeAttribute("poster");
        slide.replaceChildren(video);
        const blob = await takeBlob(listIndex);
        if (token !== state.token || state.closed) {
          revokeUrl(posterUrl);
          return;
        }
        const url = createUrl(blob);
        video.src = url;
        video.load();
        view = {
          kind: "video",
          video,
          release: () => {
            state.pausingByApp = true;
            try {
              video.pause();
              if (video.getAttribute("src") === url) {
                video.removeAttribute("src");
                video.load();
              }
            } catch {
              // そのまま
            }
            state.pausingByApp = false;
            revokeUrl(url);
            revokeUrl(posterUrl);
          },
        };
      }
    } catch {
      if (token !== state.token || state.closed) return;
      releaseView(previous);
      failCurrent(item.kind === "video" ? "この動画を読み込めませんでした。" : "この写真を表示できませんでした。");
      return;
    }
    state.view = view;
    state.failures = 0;
    seekRow.hidden = view.kind !== "video";
    seek.value = "0";
    updateMuteButton();
    if (view.kind === "photo") {
      state.photoTotal = (Number(item.seconds) > 0 ? Number(item.seconds) : settings.photoSeconds) * 1000;
      state.photoRemaining = state.photoTotal;
      if (state.playing) startPhotoTimer();
    } else {
      timeText.textContent = "0:00 / 0:00";
      if (view.video !== video) view.video.muted = settings.muted;
      if (state.playing) attemptPlay(view.video);
    }
    prefetchNext();
  }

  // 表示できなかったもの：理由を見せて、再生中なら少しして次へ（全部だめなら止める）
  function failCurrent(text) {
    clearTimer();
    state.failures += 1;
    showMessage(`${text}次へ進みます。元の写真・動画はそのままです。`);
    seekRow.hidden = true;
    if (state.failures >= list.length) {
      state.playing = false;
      updatePlayButton();
      showMessage(`${text}表示できるものがありませんでした。元の写真・動画はそのままです。`);
      return;
    }
    if (!state.playing) return;
    const token = state.token;
    state.timer = setTimeout(() => token === state.token && goNext({ auto: true }), ERROR_SKIP_MS);
  }

  function showEnd() {
    clearTimer();
    pauseMedia();
    releaseView(state.view);
    state.view = null;
    state.ended = true;
    state.playing = false;
    updatePlayButton();
    seekRow.hidden = true;
    setBars({ fraction: 1 });
    slide.replaceChildren(
      el(
        "div",
        { class: "mp-end", id: id("end") },
        el("p", { class: "mp-message", text: "最後まで見ました。" }),
        el(
          "div",
          { class: "mp-end-buttons" },
          el("button", { type: "button", id: id("replay"), text: "もう一度見る", onclick: () => replay() }),
          el("button", { type: "button", id: id("end-close"), text: "閉じる", onclick: () => close() }),
        ),
      ),
    );
  }

  function replay() {
    if (settings.shuffle) state.order = makeOrder(list.length, { shuffle: true, first: state.order[Math.floor(Math.random() * list.length)] });
    state.playing = true;
    updatePlayButton();
    show(0);
  }

  function goNext({ auto = false } = {}) {
    if (state.closed || list.length === 0) return;
    if (state.pos + 1 < list.length) {
      show(state.pos + 1);
      return;
    }
    if (settings.loop) {
      // くり返し：ランダムのときは混ぜ直す（直前のものがすぐ続かないように、先頭を変える）
      if (settings.shuffle && list.length > 1) {
        const last = state.order[state.pos];
        const others = state.order.filter((index) => index !== last);
        state.order = makeOrder(list.length, { shuffle: true, first: others[Math.floor(Math.random() * others.length)] });
      }
      show(0);
      return;
    }
    if (auto || state.pos === list.length - 1) showEnd();
  }

  function goPrev() {
    if (state.closed || list.length === 0) return;
    // 動画の途中（3秒より後）なら、その動画の最初へ
    const target = state.view?.video;
    if (target && target.currentTime > 3) {
      target.currentTime = 0;
      return;
    }
    if (state.pos > 0) show(state.pos - 1);
    else if (settings.loop) show(list.length - 1);
    else show(0);
  }

  function pause() {
    if (!state.playing) return;
    state.playing = false;
    updatePlayButton();
    freezePhotoTimer();
    pauseMedia();
  }

  function resume() {
    if (state.closed) return;
    if (state.ended) {
      replay();
      return;
    }
    state.playing = true;
    updatePlayButton();
    if (state.view?.kind === "photo") startPhotoTimer();
    else if (state.view?.video) {
      if (state.view.video.ended) state.view.video.currentTime = 0;
      attemptPlay(state.view.video);
    } else if (!state.view) show(state.pos); // 表示できなかったものの上で再開：もう一度
  }

  // ---- 細かい設定（押したときだけ） ----
  const orderList = el("ol", { class: "mp-order", id: id("order") });
  function updateOrderList() {
    if (sheet.hidden) return;
    orderList.replaceChildren(
      ...state.order.map((listIndex, pos) =>
        el(
          "li",
          { "aria-current": pos === state.pos ? "true" : "false" },
          el("button", { type: "button", class: "mp-order-name", text: itemLabel(list[listIndex], pos), onclick: () => show(pos) }),
          el("button", { type: "button", class: "mp-order-move", "aria-label": "前へ", text: "↑", disabled: pos === 0, onclick: () => moveItem(pos, pos - 1) }),
          el("button", { type: "button", class: "mp-order-move", "aria-label": "後ろへ", text: "↓", disabled: pos === state.order.length - 1, onclick: () => moveItem(pos, pos + 1) }),
        ),
      ),
    );
  }
  function moveItem(from, to) {
    const playingIndex = state.order[state.pos];
    state.order = moveInOrder(state.order, from, to);
    state.pos = state.order.indexOf(playingIndex);
    state.prefetch = null;
    updateHeader();
    updateOrderList();
    setBars({ fraction: 0 });
    if (state.view?.kind === "photo" && state.playing) startPhotoTimer();
    prefetchNext();
  }
  const changeSetting = (patch) => {
    Object.assign(settings, patch);
    savePlayerSettings(settings, storage);
  };
  const hasPhoto = list.some((item) => item.kind === "photo" || typeof item.render === "function");
  const hasVideo = list.some((item) => item.kind === "video" || typeof item.render === "function");
  function buildSheet() {
    const secondsChips = PHOTO_SECONDS_CHOICES.map((seconds) =>
      el("button", {
        type: "button",
        class: "mp-chip",
        text: `${seconds}秒`,
        "aria-pressed": settings.photoSeconds === seconds ? "true" : "false",
        dataset: undefined,
        onclick: () => {
          changeSetting({ photoSeconds: seconds });
          secondsChips.forEach((chip) => chip.setAttribute("aria-pressed", chip === secondsChips[PHOTO_SECONDS_CHOICES.indexOf(seconds)] ? "true" : "false"));
          // 今の写真にもすぐ効かせる（決めた秒数から数え直す）
          if (state.view?.kind === "photo" && !(Number(currentItem()?.seconds) > 0)) {
            state.photoTotal = seconds * 1000;
            state.photoRemaining = state.photoTotal;
            if (state.playing) startPhotoTimer();
            else setBars({ fraction: 0 });
          }
        },
      }),
    );
    secondsChips.forEach((chip, i) => (chip.id = id(`seconds-${PHOTO_SECONDS_CHOICES[i]}`)));
    const shuffle = el("input", { type: "checkbox", id: id("shuffle"), checked: settings.shuffle });
    shuffle.addEventListener("change", () => {
      changeSetting({ shuffle: shuffle.checked });
      const playingIndex = state.order[state.pos];
      state.order = shuffle.checked ? makeOrder(list.length, { shuffle: true, first: playingIndex }) : makeOrder(list.length);
      state.pos = state.order.indexOf(playingIndex);
      state.prefetch = null;
      updateHeader();
      updateOrderList();
      prefetchNext();
    });
    const loop = el("input", { type: "checkbox", id: id("loop"), checked: settings.loop });
    loop.addEventListener("change", () => {
      changeSetting({ loop: loop.checked });
      prefetchNext();
    });
    const lab = showLab
      ? el("button", {
          type: "button",
          class: "mp-lab-button",
          id: id("movie"),
          text: "この写真・動画で思い出動画を作る（試験中）",
          onclick: async () => {
            // この再生を閉じて（もとの画面に戻ってから）、思い出動画の画面を開く。プレビューはその上に開く
            const chosen = state.order.map((index) => list[index]).filter((item) => typeof item.loadBlob === "function");
            close();
            const { openMemoryMovie } = await import("./memoryMovie.js");
            openMemoryMovie({ items: chosen, title });
          },
        })
      : null;
    // 無いもの（null）は入れない（そのまま渡すと「null」という字が出る）
    const parts = [
      el("div", { class: "mp-sheet-head" }, el("b", { text: "再生の設定" }), el("button", { type: "button", class: "mp-sheet-close", id: id("sheet-close"), text: "閉じる", onclick: () => toggleSheet(false) })),
      hasPhoto ? el("div", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "写真を見せる時間" }), el("div", { class: "mp-chips" }, secondsChips)) : null,
      el("div", { class: "mp-field" }, el("label", { class: "mp-check" }, shuffle, el("span", { text: "ランダムな順で見る" })), el("label", { class: "mp-check" }, loop, el("span", { text: "最後まで見たら、最初からくり返す" }))),
      list.length > 1 ? el("div", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "順番（押すとそこから。↑↓で入れかえ。この再生の間だけ）" }), orderList) : null,
      hasVideo ? el("p", { class: "mp-note", text: volumeSettable ? "音量は動画の下のつまみで変えられます。" : "音量は端末のボタンで変えてください（この端末では画面から音量を変えられません）。" }) : null,
      lab,
    ];
    sheet.replaceChildren(...parts.filter(Boolean));
  }
  function toggleSheet(open = sheet.hidden) {
    if (open && !sheet.childElementCount) buildSheet();
    sheet.hidden = !open;
    settingsButton.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      updateOrderList();
      sheet.querySelector("[aria-current='true'] .mp-order-name")?.scrollIntoView?.({ block: "nearest" });
    } else settingsButton.focus({ preventScroll: true });
  }

  // ---- 操作 ----
  closeButton.addEventListener("click", () => close());
  settingsButton.addEventListener("click", () => toggleSheet());
  prevButton.addEventListener("click", goPrev);
  nextButton.addEventListener("click", () => goNext());
  playButton.addEventListener("click", () => (state.playing ? pause() : resume()));
  prevZone.addEventListener("click", goPrev);
  nextZone.addEventListener("click", () => goNext());
  centerButton.addEventListener("click", () => {
    // 利用者が押したので、この中で再生を始める（iPhone の決まり）
    state.playing = true;
    updatePlayButton();
    centerButton.hidden = true;
    if (state.view?.video) attemptPlay(state.view.video);
    else resume();
  });
  soundButton.addEventListener("click", () => {
    state.forcedMute = false;
    soundButton.hidden = true;
    changeSetting({ muted: false });
    const target = state.view?.video;
    if (target) {
      target.muted = false;
      if (target.paused && state.playing) attemptPlay(target);
    }
    updateMuteButton();
  });
  muteButton.addEventListener("click", () => {
    const target = state.view?.video;
    const muted = !(target ? target.muted : settings.muted);
    state.forcedMute = false;
    soundButton.hidden = true;
    changeSetting({ muted });
    if (target) target.muted = muted;
    updateMuteButton();
  });
  volume.addEventListener("input", () => {
    const value = Number(volume.value);
    changeSetting({ volume: value });
    if (state.view?.video) state.view.video.volume = value;
  });
  seek.addEventListener("input", () => {
    const target = state.view?.video;
    if (target && Number.isFinite(target.duration)) target.currentTime = Math.min(target.duration, Number(seek.value));
  });
  // スワイプで前へ・次へ。真ん中を軽く押すと、操作を隠す・出す（写真・動画だけを見る）
  let touchStart = null;
  stage.addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY, target: event.target };
  });
  stage.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    const startTarget = touchStart.target;
    touchStart = null;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      stage.dataset.swiped = String(Date.now());
      if (dx < 0) goNext();
      else goPrev();
      return;
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && (startTarget === stage || slide.contains(startTarget))) overlay.classList.toggle("is-bare");
  });
  stage.addEventListener("pointercancel", () => (touchStart = null));
  // スワイプの指を離したときに、端の［前へ］［次へ］が押されたことにならないように
  stage.addEventListener(
    "click",
    (event) => {
      if (stage.dataset.swiped && Date.now() - Number(stage.dataset.swiped) < 400 && (event.target === prevZone || event.target === nextZone)) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true,
  );
  const onKey = (event) => {
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      if (!sheet.hidden) toggleSheet(false);
      else close();
    } else if (event.key === "ArrowRight") goNext();
    else if (event.key === "ArrowLeft") goPrev();
    else if (event.key === " " && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      state.playing ? pause() : resume();
    } else return;
  };
  // 画面が消えた・ほかのアプリに移った：止める（戻っても勝手に再開しない）
  const onHidden = () => {
    if (document.visibilityState === "hidden") pause();
  };
  const onPageHide = () => pause();
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onHidden);
  window.addEventListener("pagehide", onPageHide);

  function close() {
    if (state.closed) return;
    state.closed = true;
    state.token += 1;
    clearTimer();
    pauseMedia();
    releaseView(state.view);
    state.view = null;
    state.prefetch = null;
    if (video) {
      try {
        video.removeAttribute("src");
        video.removeAttribute("poster");
        video.load();
      } catch {
        // そのまま
      }
    }
    [...state.urls].forEach(revokeUrl);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onHidden);
    window.removeEventListener("pagehide", onPageHide);
    overlay.remove();
    if (current === handle) current = null;
    // もとの画面へ：押していたボタンに戻り（スクロールさせない）、画面の中の一覧の位置も戻す
    restoreInnerScroll();
    if (origin?.isConnected) origin.focus?.({ preventScroll: true });
    try {
      onClose?.();
    } catch {
      // そのまま
    }
  }

  const handle = {
    close,
    element: overlay,
    next: () => goNext(),
    prev: goPrev,
    pause,
    resume,
    stopForOtherAudio: () => {
      // ほかの音が始まった：この画面の共通の <video> だけ止める（ストーリーの動画はフォトスタジオの仕組みが止める）
      if (state.view?.video && state.view.video === video && !video.paused && !video.muted) pause();
    },
    getState: () => ({ pos: state.pos, order: state.order.slice(), playing: state.playing, ended: state.ended, kind: state.view?.kind ?? null, urls: state.urls.size, settings: { ...settings }, itemId: currentItem()?.id ?? null }),
  };
  current = handle;

  document.body.append(overlay);
  updatePlayButton();
  updateMuteButton();
  if (list.length === 0) {
    state.playing = false;
    updatePlayButton();
    showMessage(playMode === "slideshow" ? "見せられる写真がありません。" : playMode === "videos" ? "再生できる動画がありません。" : "見せられる写真・動画がありません。");
  } else {
    // iPhone：押した直後のこの中で、使い回す <video> の再生を一度呼んでおく（次の動画からも続けて再生できるように）
    if (video && playMode !== "slideshow") {
      try {
        video.play()?.catch?.(() => {});
      } catch {
        // そのまま
      }
    }
    show(state.pos);
  }
  playButton.focus({ preventScroll: true });
  return handle;
}

// 今開いているものを閉じる（画面を移るときなど）
export function closeMemoryPlayer() {
  current?.close();
}
