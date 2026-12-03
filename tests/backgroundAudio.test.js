// 音楽のバックグラウンド再生の改善（2026-12-03）のテスト。
//
// 本物の<audio>・IndexedDB・ロック画面の代わりに「偽物」（FakeAudio・偽の音源置き場・偽の navigator）を使い、
// iPhone や Android で起きる状況（再生の拒否・途中で止められる・読み込みが遅い・曲の終わりのループ など）を
// パソコンの上で再現して、js/continuousPlayEngine.js などの判断が正しいかを確かめる。
// 【大事】ここでの成功は「アプリの判断が正しい」ことの確認であり、実機（iPhone・Android）で
// バックグラウンド再生が続くことの確認ではない（実機の確認は DEVICE_CHECKLIST.md の手順で行う）。

import { assertEqual } from "./test-utils.js";
import {
  createContinuousPlayEngine,
  PLAYBACK_STATUS,
  PAUSE_REASON,
  TRACK_SWITCH_STRATEGY,
  ENGINE_TIMING,
  NOTICE_TEXT,
  reshuffleAvoidingRepeatBoundary,
} from "../js/continuousPlayEngine.js";
import { createMediaSessionBridge, buildMediaMetadataInit, MEDIA_SESSION_ARTWORK } from "../js/mediaSessionBridge.js";
import {
  detectAudioPlatform,
  detectAudioApiSupport,
  chooseTrackSwitchStrategy,
  readTrackSwitchOverride,
  writeTrackSwitchOverride,
  readAudioPlatformEnv,
  describeAudioPlatform,
  TRACK_SWITCH_OVERRIDE_STORAGE_KEY,
} from "../js/audioPlatform.js";
import {
  takePreviousMusicSessionMarker,
  describePreviousMusicSessionMarker,
  markMusicPlaybackActive,
  clearMusicPlaybackActiveMarker,
  notePagehideOnActiveMarker,
  buildMusicDiagnosticsReport,
  inAppBrowserAdvice,
  MUSIC_ACTIVE_MARKER_STORAGE_KEY,
} from "../js/musicPlaybackDiagnostics.js";

// ===== 偽物の部品 =====

function makeDomError(name) {
  const error = new Error(name);
  error.name = name;
  return error;
}

// 本物の HTMLAudioElement の、テストに必要な部分だけをまねた偽物。
// 知らせ（イベント）は本物と同じく「あとで」届く（マイクロタスク）。
class FakeAudio {
  constructor() {
    this.listeners = new Map();
    this._src = "";
    this.loop = false;
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
    this.duration = NaN;
    this.readyState = 0;
    this.networkState = 0;
    this.error = null;
    this.playbackRate = 1;
    this.playCalls = [];
    this.pendingPlays = [];
    this.playMode = "resolve"; // "resolve" | "pending" | "NotAllowedError" | "NotSupportedError" | "legacy"
    this.nextDuration = 200;
    this.loadCalls = 0;
    this.srcHistory = [];
  }
  get src() {
    return this._src;
  }
  set src(value) {
    this._src = String(value);
    this.srcHistory.push(this._src);
    this.ended = false;
    this.currentTime = 0;
    this.duration = NaN;
    this.error = null;
    this.paused = true;
    this.rejectPending("AbortError");
  }
  removeAttribute(name) {
    if (name === "src") this._src = "";
  }
  load() {
    this.loadCalls += 1;
    this.paused = true;
    this.rejectPending("AbortError");
  }
  addEventListener(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(listener);
  }
  dispatch(name) {
    (this.listeners.get(name) ?? []).slice().forEach((listener) => listener({ type: name }));
  }
  dispatchSoon(name) {
    queueMicrotask(() => this.dispatch(name));
  }
  rejectPending(name) {
    const pending = this.pendingPlays;
    this.pendingPlays = [];
    pending.forEach((entry) => entry.reject(makeDomError(name)));
  }
  play() {
    this.playCalls.push(this._src);
    if (this.playMode === "legacy") {
      this.paused = false;
      return undefined; // 古いブラウザ：Promise を返さない
    }
    this.paused = false;
    this.ended = false;
    return new Promise((resolve, reject) => {
      const entry = { resolve, reject, src: this._src };
      this.pendingPlays.push(entry);
      if (this.playMode === "resolve") queueMicrotask(() => this.resolvePlay(entry));
      else if (this.playMode === "NotAllowedError" || this.playMode === "NotSupportedError") {
        const name = this.playMode;
        queueMicrotask(() => this.rejectPlay(entry, name));
      }
    });
  }
  resolvePlay(entry = this.pendingPlays[0]) {
    if (!entry || !this.pendingPlays.includes(entry)) return;
    this.pendingPlays = this.pendingPlays.filter((item) => item !== entry);
    this.duration = this.nextDuration;
    this.readyState = 4;
    entry.resolve();
    this.dispatchSoon("playing");
  }
  rejectPlay(entry = this.pendingPlays[0], name = "NotAllowedError") {
    if (!entry || !this.pendingPlays.includes(entry)) return;
    this.pendingPlays = this.pendingPlays.filter((item) => item !== entry);
    this.paused = true;
    entry.reject(makeDomError(name));
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.rejectPending("AbortError");
    this.dispatchSoon("pause");
  }
  // 再生位置の知らせ（timeupdate）を1回起こす
  tick(time) {
    this.currentTime = time;
    this.dispatch("timeupdate");
  }
  // 曲の最後まで流れたときの、本物の動きをまねる
  reachEnd() {
    if (this.loop) {
      this.currentTime = 0; // ループ再生：先頭へ戻って鳴り続ける（seeking が届く）
      this.dispatch("seeking");
      this.dispatch("timeupdate");
      return;
    }
    this.currentTime = this.duration;
    this.paused = true;
    this.ended = true;
    this.dispatch("pause");
    this.dispatch("ended");
  }
  // アプリの外で止められた（通話・ほかのアプリの音声など）
  externalPause() {
    this.paused = true;
    this.dispatch("pause");
  }
  // アプリの外で再開された（通話のあとに OS が再開した など）
  externalPlay() {
    this.paused = false;
    this.dispatch("playing");
  }
}

// 偽の音源置き場（IndexedDB の代わり）。遅らせたい曲は deferred にしておき、あとで手で届ける。
function createFakeStore(availableIds) {
  const store = {
    available: new Set(availableIds),
    calls: [],
    deferred: new Map(), // songId -> [{ resolve, reject }]
    deferIds: new Set(),
    throwIds: new Set(),
    getAudioBlob(songId) {
      store.calls.push(songId);
      if (store.throwIds.has(songId)) return Promise.reject(makeDomError("UnknownError"));
      const blob = store.available.has(songId) ? { fakeBlobOf: songId } : null;
      if (store.deferIds.has(songId)) {
        return new Promise((resolve, reject) => {
          if (!store.deferred.has(songId)) store.deferred.set(songId, []);
          store.deferred.get(songId).push({ resolve: () => resolve(blob), reject });
        });
      }
      return Promise.resolve(blob);
    },
    release(songId) {
      const waiting = store.deferred.get(songId) ?? [];
      store.deferred.delete(songId);
      waiting.forEach((entry) => entry.resolve());
    },
    getImportedSongIds() {
      return Promise.resolve([...store.available]);
    },
    callsFor(songId) {
      return store.calls.filter((id) => id === songId).length;
    },
  };
  return store;
}

function createFakeTimers() {
  const timers = new Map();
  let nextId = 1;
  return {
    setTimer(callback, ms) {
      const id = nextId++;
      timers.set(id, { callback, ms });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    // 指定ミリ秒以下のタイマーをすべて実行する
    runUpTo(ms) {
      [...timers.entries()]
        .filter(([, timer]) => timer.ms <= ms)
        .forEach(([id, timer]) => {
          timers.delete(id);
          timer.callback();
        });
    },
    count() {
      return timers.size;
    },
  };
}

const SONGS = [
  { id: "s1", title: "曲1" },
  { id: "s2", title: "曲2" },
  { id: "s3", title: "曲3" },
  { id: "s4", title: "曲4" },
];

async function flush(times = 4) {
  for (let i = 0; i < times; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function setupEngine({ available = SONGS.map((s) => s.id), strategy = TRACK_SWITCH_STRATEGY.ENDED, lyricsFor = () => false } = {}) {
  const audio = new FakeAudio();
  const store = createFakeStore(available);
  const timers = createFakeTimers();
  const logs = [];
  const revoked = [];
  const revokeWhileCurrent = [];
  let urlCounter = 0;
  let nowMs = 100000;
  let lastGestureAt = -Infinity;
  let visibility = "visible";
  const coordinatorCalls = [];
  const lyricsCalls = [];
  const lyricsDeferred = new Map();
  const engine = createContinuousPlayEngine({
    audioElement: audio,
    getAudioBlob: (id) => store.getAudioBlob(id),
    getImportedSongIds: () => store.getImportedSongIds(),
    loadLyrics: (songId) => {
      lyricsCalls.push(songId);
      if (lyricsDeferred.has(songId)) return lyricsDeferred.get(songId).promise;
      return Promise.resolve(lyricsFor(songId));
    },
    destroyLyrics: () => lyricsCalls.push("destroy"),
    notifyPlaybackStarting: () => coordinatorCalls.push("stop-others"),
    createObjectUrl: (blob) => `blob:fake/${blob.fakeBlobOf}/${++urlCounter}`,
    revokeObjectUrl: (url) => {
      revoked.push(url);
      if (audio.src === url) revokeWhileCurrent.push(url);
    },
    trackSwitchStrategy: strategy,
    log: (label, detail) => logs.push({ label, detail }),
    now: () => nowMs,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    getVisibilityState: () => visibility,
    getLastUserGestureAt: () => lastGestureAt,
  });
  return {
    engine,
    audio,
    store,
    timers,
    logs,
    revoked,
    revokeWhileCurrent,
    coordinatorCalls,
    lyricsCalls,
    lyricsDeferred,
    advance(ms) {
      nowMs += ms;
    },
    gestureNow() {
      lastGestureAt = nowMs;
    },
    setVisibility(value) {
      visibility = value;
    },
    srcSong() {
      const match = audio.src.match(/^blob:fake\/([^/]+)\//);
      return match ? match[1] : null;
    },
  };
}

async function startPlaying(ctx, songs = SONGS, extra = {}) {
  await ctx.engine.startQueue({ source: "all", songs, shuffle: false, emptySourceMessage: "空", ...extra });
  await flush();
}

// ===== 再生の開始と Promise =====

async function runStartTests() {
  {
    const ctx = setupEngine();
    ctx.audio.playMode = "pending";
    const startPromise = ctx.engine.startQueue({ source: "all", songs: SONGS, shuffle: false, emptySourceMessage: "空" });
    await startPromise;
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.LOADING, "BG-A1: play() がまだ決着していない間は「読み込み中」（画面だけ再生中にしない）");
    assertEqual(ctx.engine.getState().isActive, true, "BG-A1: 読み込み中は「再生しようとしている」扱い（ボタンは一時停止の形）");
    assertEqual(ctx.srcSong(), "s1", "BG-A1: 1曲目の音源が入っている");
    assertEqual(ctx.coordinatorCalls.length, 1, "BG-A1: 鳴らす前に、アプリ内のほかの音声を止める合図を1回出す");
    ctx.timers.runUpTo(ENGINE_TIMING.SLOW_START_LOG_MS);
    assertEqual(ctx.logs.some((l) => l.label.includes("長時間未完了")), true, "BG-A2: play() が長く決着しないと記録される");
    assertEqual(ctx.engine.getState().notice, null, "BG-A2: 記録の時点では、まだ画面に案内を出さない（一時的な遅れで警告を繰り返さない）");
    ctx.timers.runUpTo(ENGINE_TIMING.SLOW_START_NOTICE_MS);
    assertEqual(ctx.engine.getState().notice?.kind, "slowStart", "BG-A2: さらに待っても鳴らなければ、画面に案内を出す");
    ctx.audio.resolvePlay();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-A3: play() が成功したら「再生中」");
    assertEqual(ctx.engine.getState().notice, null, "BG-A3: 再生が始まったら、遅れの案内は消える");
  }
  {
    const ctx = setupEngine();
    ctx.audio.playMode = "NotAllowedError";
    await startPlaying(ctx);
    const state = ctx.engine.getState();
    assertEqual([state.status, state.pauseReason], [PLAYBACK_STATUS.PAUSED, PAUSE_REASON.PLAY_BLOCKED], "BG-A4: ブラウザが再生を許可しないときは「一時停止中（▶ が必要）」");
    assertEqual(state.notice?.text, NOTICE_TEXT.playBlocked, "BG-A4: 「▶ を押す操作が必要」と案内する");
    assertEqual([state.currentIndex, ctx.audio.playCalls.length], [0, 1], "BG-A4: 次の曲へ勝手に進まず、何度も play() を繰り返さない");
    ctx.audio.playMode = "resolve";
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-A5: 本人が ▶ を押せば再生できる");
    assertEqual(ctx.engine.getState().notice, null, "BG-A5: 再生できたら案内は消える");
  }
  {
    const ctx = setupEngine();
    ctx.audio.playMode = "legacy";
    await startPlaying(ctx);
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.LOADING, "BG-A6: play() が Promise を返さない古いブラウザでも落ちない（playing の知らせを待つ）");
    ctx.audio.dispatch("playing");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-A6: playing の知らせで「再生中」になる");
  }
  {
    const ctx = setupEngine();
    ctx.audio.playMode = "pending";
    await startPlaying(ctx);
    ctx.engine.togglePlayPause(); // 読み込み中に一時停止
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PAUSED, "BG-A7: 読み込み中に一時停止を押すと止まる");
    ctx.audio.dispatch("playing"); // 古い知らせが遅れて届いても
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PAUSED, "BG-A7: 遅れて届いた playing の知らせで勝手に再生中に戻らない");
  }
}

// ===== 非同期の競合（曲A の読み込み中に曲B へ） =====

async function runRaceTests() {
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.store.deferIds.add("s2");
    ctx.store.deferIds.add("s3");
    // 先読みを止めるため、先読み済みのものを使わない状況を作る（手動の移動を2回）
    ctx.engine.jumpToIndex(1);
    ctx.engine.jumpToIndex(2);
    ctx.store.release("s3");
    await flush();
    assertEqual(ctx.srcSong(), "s3", "BG-B1: あとから押した曲（曲3）が鳴る");
    ctx.store.release("s2");
    await flush();
    assertEqual(ctx.srcSong(), "s3", "BG-B1: 先に押した曲（曲2）の読み込みがあとから届いても、曲3を上書きしない");
    assertEqual([ctx.engine.getState().currentIndex, ctx.engine.getState().status], [2, PLAYBACK_STATUS.PLAYING], "BG-B1: 位置と状態も曲3のまま");
  }
  {
    // 曲が切り替わったことで前の play() が AbortError で終わっても、「一時停止」にしない（以前のずれの原因）
    const ctx = setupEngine();
    ctx.audio.playMode = "pending";
    await startPlaying(ctx);
    ctx.audio.playMode = "resolve";
    ctx.engine.goToNext();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-B2: 前の曲の play() が中断されても、新しい曲は「再生中」のまま");
    assertEqual(ctx.srcSong(), "s2", "BG-B2: 新しい曲が入っている");
  }
  {
    // アプリ内のほかの音声（クイズ）が、曲の読み込み中に始まった場合：読み込みが届いても鳴らさない
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.store.deferIds.add("s3");
    ctx.engine.jumpToIndex(2);
    ctx.engine.yieldToOtherAudio();
    const playCallsBefore = ctx.audio.playCalls.length;
    ctx.store.release("s3");
    await flush();
    assertEqual(ctx.audio.playCalls.length, playCallsBefore, "BG-B3: クイズが始まったあとに曲の読み込みが届いても、再生しない（二重再生しない）");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PAUSED, "BG-B3: 状態は一時停止");
    assertEqual(ctx.engine.getState().pauseReason, PAUSE_REASON.CONFLICT, "BG-B3: 理由は「アプリ内のほかの音声」");
  }
  {
    // 再生キューを作っている途中（音源の一覧の確認中）にクイズが始まったら、始めない
    const ctx = setupEngine();
    let releaseIds;
    ctx.store.getImportedSongIds = () => new Promise((resolve) => {
      releaseIds = () => resolve(SONGS.map((s) => s.id));
    });
    const starting = ctx.engine.startQueue({ source: "all", songs: SONGS, shuffle: false, emptySourceMessage: "空" });
    ctx.engine.yieldToOtherAudio();
    releaseIds();
    await starting;
    await flush();
    assertEqual(ctx.audio.playCalls.length, 0, "BG-B4: キューを作っている途中でほかの音声が始まったら、あとから鳴り出さない");
  }
}

// ===== 曲の切り替え（先読み・ended 方式・ループ検出方式） =====

async function runTrackSwitchTests() {
  {
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    await startPlaying(ctx);
    assertEqual(ctx.engine.getDiagnostics().prefetchedSongId, "s2", "BG-C1: 再生が始まったら、次の曲（曲2）を1曲だけ先読みする");
    assertEqual(ctx.audio.loop, false, "BG-C1: ended 方式ではループ再生にしない");
    const callsBefore = ctx.store.callsFor("s2");
    ctx.audio.reachEnd();
    assertEqual(ctx.srcSong(), "s2", "BG-C2: 曲の終わりの知らせ（ended）の中で、その場で次の曲へ切り替える（読み込み待ちが無い）");
    assertEqual(ctx.store.callsFor("s2"), callsBefore, "BG-C2: 切り替えのときに IndexedDB を読み直さない（先読みを使う）");
    await flush();
    assertEqual([ctx.engine.getState().status, ctx.engine.getState().currentIndex], [PLAYBACK_STATUS.PLAYING, 1], "BG-C2: 曲2が再生中");
    assertEqual(ctx.revokeWhileCurrent.length, 0, "BG-C3: 再生中の音源の URL を先に解放しない（src を切り替えたあとで解放）");
    assertEqual(ctx.revoked.some((url) => url.startsWith("blob:fake/s1/")), true, "BG-C3: 前の曲の URL は解放される");
  }
  {
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx);
    assertEqual(ctx.audio.loop, true, "BG-C4: ループ検出方式（iPhone 向け）では、次の曲があるときループ再生にする");
    ctx.audio.tick(150);
    ctx.audio.tick(199.5);
    ctx.audio.reachEnd(); // ループで先頭へ戻る（seeking → timeupdate）
    assertEqual(ctx.srcSong(), "s2", "BG-C5: 先頭へ戻ったのを見つけて、その場で次の曲へ切り替える（曲を「終わらせない」）");
    await flush();
    assertEqual(ctx.engine.getState().currentIndex, 1, "BG-C5: 位置は曲2");
    assertEqual(ctx.logs.filter((l) => l.label.includes("ループで先頭へ戻った")).length, 1, "BG-C5: 1回の終わりで1回だけ切り替える（二重に進まない）");
  }
  {
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx);
    ctx.audio.tick(199);
    ctx.gestureNow(); // 本人がシークバーを動かした直後
    ctx.audio.currentTime = 0.5;
    ctx.audio.dispatch("seeking");
    assertEqual(ctx.srcSong(), "s1", "BG-C6: 本人が曲の終わり付近から先頭へ戻した場合は、次の曲へ進まない");
    ctx.advance(10000);
    ctx.engine.seekTo(199);
    ctx.engine.seekTo(0.2);
    assertEqual(ctx.srcSong(), "s1", "BG-C6: アプリのシークバー（seekTo）で先頭へ戻しても、次の曲へ進まない");
  }
  {
    // 曲の長さが分からない音源（まれ）でも、同じ曲を繰り返し続けずに次へ進む
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    ctx.audio.nextDuration = NaN;
    await startPlaying(ctx);
    ctx.audio.tick(30);
    ctx.audio.tick(185);
    ctx.audio.reachEnd();
    assertEqual(ctx.srcSong(), "s2", "BG-C6b: 曲の長さが分からなくても、大きく先頭へ戻ったら次の曲へ進む");
  }
  {
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx, SONGS.slice(0, 2));
    ctx.engine.goToNext();
    await flush();
    assertEqual(ctx.audio.loop, false, "BG-C7: リピートなしの最後の曲はループしない");
    ctx.audio.reachEnd();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.FINISHED, "BG-C7: 最後まで流れたら「最後まで再生しました」");
  }
  for (const strategy of [TRACK_SWITCH_STRATEGY.ENDED, TRACK_SWITCH_STRATEGY.LOOP_WRAP]) {
    const ctx = setupEngine({ strategy });
    await startPlaying(ctx);
    ctx.engine.setRepeatMode("one");
    assertEqual(ctx.audio.loop, true, `BG-C8(${strategy}): 1曲リピートはループ再生（曲の終わりで途切れない）`);
    ctx.audio.tick(199.6);
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.srcSong(), ctx.engine.getState().status], ["s1", PLAYBACK_STATUS.PLAYING], `BG-C8(${strategy}): 1曲リピートでは同じ曲のまま再生が続く`);
    ctx.engine.setRepeatMode("none");
    assertEqual(ctx.audio.loop, strategy === TRACK_SWITCH_STRATEGY.LOOP_WRAP, `BG-C8(${strategy}): リピートをやめるとループの設定も戻る`);
  }
  {
    // 全体リピート＋シャッフル：1周したあとの1曲目を前もって決め、その曲を先読みしておく
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    await ctx.engine.startQueue({ source: "all", songs: SONGS, shuffle: true, emptySourceMessage: "空" });
    await flush();
    ctx.engine.setRepeatMode("all");
    const lastIndex = SONGS.length - 1;
    ctx.engine.jumpToIndex(lastIndex);
    await flush();
    const lastSongId = ctx.engine.getState().currentSong.id;
    const predicted = ctx.engine.getState().nextSong.id;
    await flush();
    assertEqual(ctx.engine.getDiagnostics().prefetchedSongId, predicted, "BG-C9: 1周したあとの1曲目を先読みしている");
    ctx.audio.reachEnd();
    await flush();
    assertEqual(ctx.engine.getState().currentSong.id, predicted, "BG-C9: 先読みした曲と、実際に次に流れる曲が一致する");
    assertEqual(ctx.engine.getState().currentIndex, 0, "BG-C9: 1周して先頭へ");
    assertEqual(predicted !== lastSongId, true, "BG-C9: 直前に流れた曲が、1周後の1曲目にならない");
    assertEqual(ctx.engine.getState().queueLength, SONGS.length, "BG-C9: 曲数は変わらない");
  }
  {
    // 全体リピート（順番）：最後の曲のあとは先頭へ
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx, SONGS.slice(0, 2));
    ctx.engine.setRepeatMode("all");
    ctx.engine.goToNext();
    await flush();
    assertEqual(ctx.audio.loop, true, "BG-C10: 全体リピートの最後の曲も、次（先頭）があるのでループ検出方式");
    ctx.audio.tick(199.4);
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.engine.getState().currentIndex, ctx.srcSong()], [0, "s1"], "BG-C10: 最後の曲のあとは先頭の曲へ");
  }
  {
    // 先読みが間に合わなかった場合（読み込みが遅い）でも、切り替え自体はできる
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    ctx.store.deferIds.add("s2");
    await startPlaying(ctx);
    ctx.audio.reachEnd();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.LOADING, "BG-C11: 先読みが間に合わないときは「読み込み中」");
    ctx.store.release("s2");
    await flush();
    assertEqual([ctx.srcSong(), ctx.engine.getState().status], ["s2", PLAYBACK_STATUS.PLAYING], "BG-C11: 読み込みが届いたら次の曲が始まる");
  }
}

// ===== 一時停止・中断・再開（アプリの外・アプリ内のほかの音声・本人） =====

async function runInterruptionTests() {
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.externalPause(); // 通話・ほかのアプリの音声など
    let state = ctx.engine.getState();
    assertEqual([state.status, state.pauseReason], [PLAYBACK_STATUS.INTERRUPTED, PAUSE_REASON.EXTERNAL], "BG-D1: アプリの外で止められたら「外部で停止」（画面が再生中のまま残らない）");
    assertEqual(state.notice?.text, NOTICE_TEXT.externalPause, "BG-D1: ▶ で再開できると案内する");
    await flush();
    assertEqual(ctx.audio.playCalls.length, 1, "BG-D2: 勝手に再開しない（play() を呼び直さない）");
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-D3: ▶ で同じ曲の続きから再開できる");
    assertEqual(ctx.audio.srcHistory.length, 1, "BG-D3: 再開では音源を入れ直さない（続きから）");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual([ctx.engine.getState().status, ctx.engine.getState().pauseReason], [PLAYBACK_STATUS.PAUSED, PAUSE_REASON.USER], "BG-D4: 本人の一時停止は「一時停止中（本人）」");
    assertEqual(ctx.engine.getState().notice, null, "BG-D4: 本人の一時停止では案内を出さない");
    ctx.engine.yieldToOtherAudio();
    assertEqual(ctx.engine.getState().pauseReason, PAUSE_REASON.USER, "BG-D5: 本人が止めた曲は、クイズが始まっても理由が変わらない");
    assertEqual(ctx.engine.getState().yieldedToOtherAudio, true, "BG-D5: アプリ内のほかの音声に譲っている印が付く（ロック画面の表示を外すため）");
    ctx.audio.externalPlay(); // OS がほかの理由で鳴らし始めた
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-D6: アプリの外で再開されたら、実際に合わせて「再生中」にする");
    assertEqual(ctx.coordinatorCalls.length >= 2, true, "BG-D6: そのときもアプリ内のほかの音声を止める（二重再生しない）");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.paused = true; // 画面を見ていない間に止まっていた（知らせが届かなかった）
    ctx.engine.handleVisibilityChange("visible");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.INTERRUPTED, "BG-D7: アプリに戻ったとき、実際に止まっていれば表示を合わせる");
    assertEqual(ctx.engine.getState().notice?.kind, "detectedStopOnReturn", "BG-D7: 「見ていない間に止まっていた」と案内する");
    ctx.audio.paused = false; // 逆に、止まっているつもりが鳴っていた
    ctx.engine.handleVisibilityChange("visible");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-D8: 止まっているつもりで実際は鳴っていたら「再生中」に合わせる");
    assertEqual(ctx.logs.filter((l) => l.label.includes("状態のずれ")).length, 2, "BG-D8: 状態のずれは記録される");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.handleVisibilityChange("hidden");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-D9: 画面が隠れただけでは止めない・状態を変えない");
    assertEqual(ctx.audio.paused, false, "BG-D9: 画面が隠れても <audio> を止めない");
  }
  {
    // 曲の終わりの pause の知らせは「外部で停止」と取り違えない
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    await startPlaying(ctx, SONGS.slice(0, 1));
    ctx.audio.reachEnd();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.FINISHED, "BG-D10: 曲の終わりの pause は中断扱いにしない");
  }
}

// ===== 音源が無い・読み込めない =====

async function runFailureTests() {
  // ※曲2は、曲1の再生が始まった時点で先読み済み。ここでは先読みしていない曲3以降を使って確かめる。
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.store.available.delete("s3"); // 再生中に音源が消えた
    ctx.engine.jumpToIndex(2);
    await flush();
    const state = ctx.engine.getState();
    assertEqual([state.currentIndex, ctx.srcSong()], [3, "s4"], "BG-E1: 音源が見つからない曲は飛ばして次へ進む");
    assertEqual(state.notice?.kind, "skippedTrack", "BG-E1: 飛ばしたことを短く案内する");
    assertEqual(state.notice?.text.includes("曲3"), true, "BG-E1: どの曲を飛ばしたかが分かる");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ["s3", "s4"].forEach((id) => ctx.store.available.delete(id));
    ctx.engine.jumpToIndex(2);
    await flush(8);
    const state = ctx.engine.getState();
    assertEqual(state.status, PLAYBACK_STATUS.ERROR, "BG-E2: 次に進める曲が無くなったら、飛ばし続けずに止めて案内する");
    assertEqual(state.notice?.kind, "trackFailed", "BG-E2: 再生できなかったことを案内する");
    assertEqual(ctx.store.calls.length <= 2 + 2, true, "BG-E2: 何度も読み直し続けない");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.setRepeatMode("all");
    SONGS.forEach((song) => ctx.store.available.delete(song.id));
    ctx.engine.jumpToIndex(2);
    await flush(10);
    const state = ctx.engine.getState();
    assertEqual(state.status, PLAYBACK_STATUS.ERROR, "BG-E3: 全体リピート中に全曲の音源が消えても、無限に飛ばし続けない");
    assertEqual(state.notice?.text, NOTICE_TEXT.stoppedAfterFailures, "BG-E3: 続けて失敗したので止めた、と案内する");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.store.throwIds.add("s3");
    ctx.engine.jumpToIndex(2);
    await flush(8);
    assertEqual(ctx.srcSong(), "s4", "BG-E4: IndexedDB の読み込みでエラーが出ても止まらず、次の曲へ進む");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.playMode = "NotSupportedError";
    ctx.engine.goToNext();
    // 本物と同じく、error の知らせと play() の失敗の両方が届く
    ctx.audio.error = { code: 4, message: "decode" };
    ctx.audio.dispatch("error");
    ctx.audio.playMode = "resolve";
    await flush(6);
    assertEqual(ctx.engine.getState().currentIndex, 2, "BG-E5: 読めない曲（デコードできない）は1曲だけ飛ばす（error と play() 失敗で二重に飛ばさない）");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-E5: 次の曲は再生中");
  }
  {
    const ctx = setupEngine({ available: [] });
    await startPlaying(ctx);
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.EMPTY, "BG-E6: 音源のある曲が無いときは「空」の案内");
    assertEqual(ctx.audio.playCalls.length, 0, "BG-E6: 再生しようとしない");
  }
  {
    // 以前は、再生中に「空の再生元」を選ぶと、画面は空なのに前の曲が鳴り続けていた
    const ctx = setupEngine();
    await startPlaying(ctx);
    await ctx.engine.startQueue({ source: "favorites", songs: [], shuffle: false, emptySourceMessage: "お気に入りがありません" });
    assertEqual([ctx.engine.getState().status, ctx.audio.paused], [PLAYBACK_STATUS.EMPTY, true], "BG-E7: 空の再生元を選んだら、前の曲も止まる（画面と音を一致させる）");
    assertEqual(ctx.engine.getState().errorMessage, "お気に入りがありません", "BG-E7: 空の理由の文が出る");
  }
}

// ===== 手動の操作・キュー・停止・歌詞 =====

async function runOperationTests() {
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    assertEqual(ctx.engine.goToPrevious(), false, "BG-F1: 1曲目で「前の曲」は何もしない");
    ctx.engine.jumpToIndex(3);
    await flush();
    assertEqual(ctx.engine.goToNext(), false, "BG-F1: 最後の曲で「次の曲」は何もしない（リピート中でも手動は隣へ移るだけ）");
    ctx.engine.reorderQueue(3, 0);
    assertEqual([ctx.engine.getState().currentIndex, ctx.engine.getState().currentSong.id], [0, "s4"], "BG-F2: 並び替えても、再生中の曲を指したまま");
    assertEqual(ctx.audio.srcHistory.length, 2, "BG-F2: 並び替えでは音源を入れ直さない（途切れない）");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.stop();
    const state = ctx.engine.getState();
    assertEqual([state.status, state.queueLength, state.currentIndex], [PLAYBACK_STATUS.IDLE, 0, -1], "BG-F3: 停止するとキューが空になる（ミニプレイヤーの×と同じ）");
    assertEqual([ctx.audio.src, ctx.audio.loadCalls > 0], ["", true], "BG-F3: 停止すると音源を外す（メモリーと通知欄の表示を手放す）");
    assertEqual(ctx.revoked.length >= 1, true, "BG-F3: 停止すると URL を解放する");
    assertEqual(ctx.engine.getDiagnostics().prefetchedSongId, null, "BG-F3: 停止すると先読みも手放す");
    ctx.engine.setRepeatMode("one");
    assertEqual(ctx.audio.loop, false, "BG-F3: 何も再生していないときは、1曲リピートでもループの設定をしない");
    assertEqual(ctx.lyricsCalls.includes("destroy"), true, "BG-F3: 歌詞の表示も片付ける");
  }
  {
    const ctx = setupEngine({ lyricsFor: (id) => id === "s1" });
    await startPlaying(ctx);
    assertEqual(ctx.engine.getState().hasLyrics, true, "BG-F4: 歌詞のある曲は歌詞ありになる");
    let resolveLyrics;
    ctx.lyricsDeferred.set("s2", { promise: new Promise((resolve) => (resolveLyrics = resolve)) });
    ctx.engine.goToNext();
    await flush();
    ctx.engine.goToNext();
    await flush();
    resolveLyrics(true);
    await flush();
    assertEqual(ctx.engine.getState().currentSong.id, "s3", "BG-F5: 前提：曲3を再生中");
    assertEqual(ctx.engine.getState().hasLyrics, false, "BG-F5: 前の曲の歌詞の結果が遅れて届いても、今の曲に反映しない");
  }
  {
    // 状態の通知の内容（画面が使う値）
    const ctx = setupEngine();
    let lastState = null;
    ctx.engine.onStateChange((state) => (lastState = state));
    await startPlaying(ctx);
    assertEqual(
      [lastState.hasQueue, lastState.isActive, lastState.nextSong?.id, lastState.canGoNext],
      [true, true, "s2", true],
      "BG-F6: 画面へ渡す状態に、キューの有無・再生しようとしているか・次の曲が入っている",
    );
  }
  {
    const shuffled = reshuffleAvoidingRepeatBoundary(SONGS, "s1", (songs) => [...songs]);
    assertEqual(shuffled[0].id !== "s1", true, "BG-F7: 1周後の混ぜ直しで、直前の曲が先頭にならない");
  }
}

// ===== Media Session（ロック画面・通知欄） =====

function createFakeNavigator({ throwFor = [], withPositionState = true } = {}) {
  const handlers = new Map();
  const positionCalls = [];
  let registerCount = 0;
  const mediaSession = {
    metadata: null,
    playbackState: "none",
    setActionHandler(action, handler) {
      if (throwFor.includes(action)) throw new TypeError(`${action} is not supported`);
      registerCount += 1;
      handlers.set(action, handler);
    },
  };
  if (withPositionState) {
    mediaSession.setPositionState = (state) => {
      positionCalls.push(state);
    };
  }
  return { navigatorLike: { mediaSession }, mediaSession, handlers, positionCalls, registerCount: () => registerCount };
}

class FakeMediaMetadata {
  constructor(init) {
    Object.assign(this, init);
  }
}

function sampleState(overrides = {}) {
  return {
    status: "playing",
    currentSong: { id: "s1", title: "曲1", single: "1stシングル「＝LOVE」" },
    canGoPrevious: false,
    canGoNext: true,
    yieldedToOtherAudio: false,
    ...overrides,
  };
}

function runMediaSessionTests() {
  {
    const audio = new FakeAudio();
    const bridge = createMediaSessionBridge({ navigatorLike: {}, MediaMetadataCtor: undefined, audioElement: audio, actions: {} });
    let threw = false;
    try {
      bridge.sync(sampleState());
      bridge.release();
    } catch {
      threw = true;
    }
    assertEqual([bridge.supported, threw], [false, false], "BG-G1: Media Session が無いブラウザでも落ちない（何もしない）");
  }
  {
    const audio = new FakeAudio();
    audio.duration = 240;
    audio.currentTime = 30;
    const fake = createFakeNavigator();
    const calls = [];
    const actions = {
      play: () => calls.push("play"),
      pause: () => calls.push("pause"),
      stop: () => calls.push("stop"),
      previous: () => calls.push("previous"),
      next: () => calls.push("next"),
      seekTo: (s) => calls.push(`seek:${s}`),
    };
    const bridge = createMediaSessionBridge({ navigatorLike: fake.navigatorLike, MediaMetadataCtor: FakeMediaMetadata, audioElement: audio, actions });
    bridge.sync(sampleState());
    assertEqual(
      [fake.mediaSession.metadata?.title, fake.mediaSession.metadata?.artist, fake.mediaSession.metadata?.album],
      ["曲1", "＝LOVE", "1stシングル「＝LOVE」"],
      "BG-G2: 曲名・グループ名・収録作品をロック画面へ渡す",
    );
    assertEqual(fake.mediaSession.metadata?.artwork?.[0]?.src, MEDIA_SESSION_ARTWORK[0].src, "BG-G2: 画像はアプリ自身のアイコンだけ（公式写真は使わない）");
    assertEqual(fake.mediaSession.playbackState, "playing", "BG-G3: 再生中は playing");
    assertEqual([fake.handlers.get("seekbackward"), fake.handlers.get("seekforward")], [null, null], "BG-G4: 10秒送りは外す（iPhone のロック画面に前の曲・次の曲を出すため）");
    assertEqual([fake.handlers.get("previoustrack"), typeof fake.handlers.get("nexttrack")], [null, "function"], "BG-G4: 前の曲が無いときは「前の曲」を出さない・次の曲はある");
    fake.handlers.get("pause")();
    fake.handlers.get("play")();
    fake.handlers.get("nexttrack")();
    fake.handlers.get("stop")();
    fake.handlers.get("seekto")({ seekTime: 12.5 });
    fake.handlers.get("seekto")({});
    assertEqual(calls, ["pause", "play", "next", "stop", "seek:12.5"], "BG-G5: ロック画面・通知欄の操作が、アプリの再生の操作につながる（不正な位置は無視）");
    const lastPosition = fake.positionCalls[fake.positionCalls.length - 1];
    assertEqual([lastPosition?.duration, lastPosition?.position, lastPosition?.playbackRate], [240, 30, 1], "BG-G6: 再生位置と曲の長さを知らせる");
    audio.currentTime = 999;
    bridge.updatePositionState();
    assertEqual(fake.positionCalls[fake.positionCalls.length - 1].position, 240, "BG-G6: 位置は曲の長さを超えない（超えるとブラウザがエラーにする）");
    bridge.sync(sampleState({ status: "paused" }));
    assertEqual(fake.mediaSession.playbackState, "paused", "BG-G7: 一時停止中は paused（ロック画面とアプリで違う状態を出さない）");
    bridge.sync(sampleState({ status: "loading" }));
    assertEqual(fake.mediaSession.playbackState, "playing", "BG-G7: 次の曲の読み込み中は playing のまま（ロック画面の表示が途切れない）");
    bridge.sync(sampleState({ yieldedToOtherAudio: true, status: "paused" }));
    assertEqual([fake.mediaSession.metadata, fake.mediaSession.playbackState, fake.handlers.get("play")], [null, "none", null], "BG-G8: クイズなどに譲ったら、ロック画面の表示と操作を外す");
    bridge.sync(sampleState({ status: "playing", currentSong: { id: "s2", title: "曲2", members: ["Aさん", "Bさん"] } }));
    assertEqual(fake.mediaSession.metadata?.artist, "＝LOVE（Aさん・Bさん）", "BG-G9: ユニット曲は歌っている人も出す");
    bridge.sync(sampleState({ status: "idle", currentSong: null }));
    assertEqual(fake.mediaSession.playbackState, "none", "BG-G10: 停止したら表示を外す");
    bridge.sync(sampleState({ status: "finished" }));
    assertEqual(fake.mediaSession.playbackState, "none", "BG-G10: 最後まで再生したら表示を外す");
  }
  {
    const audio = new FakeAudio();
    const fake = createFakeNavigator({ throwFor: ["stop", "seekto"], withPositionState: false });
    const bridge = createMediaSessionBridge({ navigatorLike: fake.navigatorLike, MediaMetadataCtor: FakeMediaMetadata, audioElement: audio, actions: { play() {}, pause() {}, stop() {}, previous() {}, next() {}, seekTo() {} } });
    let threw = false;
    try {
      bridge.sync(sampleState({ canGoPrevious: true }));
      audio.duration = 100;
      bridge.updatePositionState();
    } catch {
      threw = true;
    }
    assertEqual([threw, typeof fake.handlers.get("play"), typeof fake.handlers.get("previoustrack")], [false, "function", "function"], "BG-G11: 一部の操作に対応していない古いブラウザでも、ほかの操作は登録される");
    const before = fake.registerCount();
    audio.dispatch("playing");
    assertEqual(fake.registerCount() > before, true, "BG-G12: 再生が始まるたびに操作を登録し直す（iPhone で前の曲・次の曲が出ないことへの対策）");
  }
  {
    assertEqual(buildMediaMetadataInit({ title: "X" }).album, "", "BG-G13: 収録作品が無い曲でも落ちない");
  }
}

// ===== エンジンと Media Session をつないだとき =====

async function runEngineWithMediaSessionTests() {
  const ctx = setupEngine();
  const fake = createFakeNavigator();
  const bridge = createMediaSessionBridge({
    navigatorLike: fake.navigatorLike,
    MediaMetadataCtor: FakeMediaMetadata,
    audioElement: ctx.audio,
    actions: {
      play: () => ctx.engine.resume({ origin: "media-session" }),
      pause: () => ctx.engine.pause({ origin: "media-session" }),
      stop: () => ctx.engine.pause({ origin: "media-session-stop" }),
      previous: () => ctx.engine.goToPrevious({ origin: "media-session" }),
      next: () => ctx.engine.goToNext({ origin: "media-session" }),
      seekTo: (s) => ctx.engine.seekTo(s, { origin: "media-session" }),
    },
  });
  ctx.engine.onStateChange((state) => bridge.sync(state));
  await startPlaying(ctx);
  assertEqual([fake.mediaSession.metadata?.title, fake.mediaSession.playbackState], ["曲1", "playing"], "BG-H1: 再生を始めるとロック画面に曲名と再生中が出る");
  fake.handlers.get("nexttrack")();
  await flush();
  assertEqual([ctx.engine.getState().currentIndex, fake.mediaSession.metadata?.title], [1, "曲2"], "BG-H2: ロック画面の「次の曲」で曲が進み、曲名も変わる");
  fake.handlers.get("pause")();
  await flush();
  assertEqual([ctx.engine.getState().status, ctx.engine.getState().pauseReason, fake.mediaSession.playbackState], [PLAYBACK_STATUS.PAUSED, PAUSE_REASON.USER, "paused"], "BG-H3: ロック画面の一時停止は「本人の一時停止」、表示も一時停止");
  fake.handlers.get("play")();
  await flush();
  assertEqual([ctx.engine.getState().status, fake.mediaSession.playbackState], [PLAYBACK_STATUS.PLAYING, "playing"], "BG-H4: ロック画面の再生で再開し、表示も再生中");
  fake.handlers.get("stop")();
  await flush();
  assertEqual([ctx.engine.getState().status, ctx.engine.getState().queueLength], [PLAYBACK_STATUS.PAUSED, SONGS.length], "BG-H5: 通知欄の「停止」はキューを消さずに一時停止");
  ctx.engine.resume();
  await flush();
  ctx.audio.externalPause();
  assertEqual(fake.mediaSession.playbackState, "paused", "BG-H6: 通話などで止まったら、ロック画面も一時停止の表示");
  ctx.engine.yieldToOtherAudio();
  assertEqual(fake.mediaSession.metadata, null, "BG-H7: クイズなどが始まったら、ロック画面の表示を外す");
  ctx.engine.resume();
  await flush();
  assertEqual(fake.mediaSession.metadata?.title, "曲2", "BG-H8: 再開すると、ロック画面の表示が戻る");
  fake.handlers.get("seekto")({ seekTime: 50 });
  assertEqual(ctx.audio.currentTime, 50, "BG-H9: ロック画面のシークバーで再生位置を移動できる");
}

// ===== 端末・ブラウザの判定 =====

const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneFirefox: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15",
  iphonePwa: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  iphoneLine: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.0",
  ipadDesktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  androidChrome: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  androidSamsung: "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0",
  androidEdge: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.0.0",
  androidWebView: "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36",
  windowsChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};

function runPlatformTests() {
  const iphone = detectAudioPlatform({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 });
  assertEqual([iphone.os, iphone.osVersion, iphone.browser, iphone.engine, iphone.isAppleMobileWebKit], ["ios", "17.5", "safari", "webkit", true], "BG-I1: iPhone の Safari");
  assertEqual(chooseTrackSwitchStrategy(iphone), TRACK_SWITCH_STRATEGY.LOOP_WRAP, "BG-I1: iPhone は自動でループ検出方式");
  const iphoneChrome = detectAudioPlatform({ userAgent: UA.iphoneChrome, maxTouchPoints: 5 });
  assertEqual([iphoneChrome.browser, iphoneChrome.engine, chooseTrackSwitchStrategy(iphoneChrome)], ["chrome", "webkit", "loop-wrap"], "BG-I2: iPhone の Chrome も中身は WebKit なのでループ検出方式");
  const iphoneFirefox = detectAudioPlatform({ userAgent: UA.iphoneFirefox, maxTouchPoints: 5 });
  assertEqual([iphoneFirefox.browser, chooseTrackSwitchStrategy(iphoneFirefox)], ["firefox", "loop-wrap"], "BG-I2: iPhone の Firefox もループ検出方式");
  const pwa = detectAudioPlatform({ userAgent: UA.iphonePwa, maxTouchPoints: 5, displayModeStandalone: true });
  assertEqual([pwa.os, pwa.isStandalone, pwa.browser], ["ios", true, "webview-or-other"], "BG-I3: ホーム画面に追加した iPhone のアプリ（PWA）");
  const line = detectAudioPlatform({ userAgent: UA.iphoneLine, maxTouchPoints: 5 });
  assertEqual([line.browser, line.isInAppBrowser, inAppBrowserAdvice(line) !== null], ["line-in-app", true, true], "BG-I4: LINE の中のブラウザは注意を出す");
  const ipad = detectAudioPlatform({ userAgent: UA.ipadDesktop, maxTouchPoints: 5 });
  assertEqual([ipad.os, ipad.isAppleMobileWebKit], ["ipados", true], "BG-I5: Mac のふりをする iPad も iPad と判断する");
  const mac = detectAudioPlatform({ userAgent: UA.macSafari, maxTouchPoints: 0 });
  assertEqual([mac.os, chooseTrackSwitchStrategy(mac)], ["macos", "ended"], "BG-I5: 本物の Mac（タッチなし）は従来の方式");
  const android = detectAudioPlatform({ userAgent: UA.androidChrome, maxTouchPoints: 5 });
  assertEqual([android.os, android.osVersion, android.browser, android.engine, chooseTrackSwitchStrategy(android)], ["android", "10", "chrome", "blink", "ended"], "BG-I6: Android の Chrome は従来の方式（ended）");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidSamsung }).browser, "samsung-internet", "BG-I7: Samsung Internet");
  assertEqual([detectAudioPlatform({ userAgent: UA.androidFirefox }).browser, detectAudioPlatform({ userAgent: UA.androidFirefox }).engine], ["firefox", "gecko"], "BG-I7: Android の Firefox");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidEdge }).browser, "edge", "BG-I7: Android の Edge");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidWebView }).isInAppBrowser, true, "BG-I7: Android のアプリの中の表示（WebView）");
  assertEqual(chooseTrackSwitchStrategy(detectAudioPlatform({ userAgent: UA.windowsChrome })), "ended", "BG-I8: パソコンは従来の方式（既存の動きを保つ）");
  assertEqual(chooseTrackSwitchStrategy(iphone, "ended"), "ended", "BG-I9: 確認用の設定で、iPhone でも従来の方式に戻せる");
  assertEqual(chooseTrackSwitchStrategy(android, "loop-wrap"), "loop-wrap", "BG-I9: 確認用の設定で、Android でもループ検出方式を試せる");
  assertEqual(chooseTrackSwitchStrategy(android, "変な値"), "ended", "BG-I9: 壊れた設定値は「自動」として扱う");
  assertEqual(detectAudioPlatform({}).os, "other", "BG-I10: 何も分からなくても落ちない");
  assertEqual(describeAudioPlatform(pwa).includes("ホーム画面に追加したアプリ"), true, "BG-I11: 日本語の説明に PWA かどうかが入る");

  const support = detectAudioApiSupport({ hasMediaSession: true, hasMediaMetadata: true, hasSetPositionState: false, hasAudioSession: true, audioSessionType: "auto" });
  assertEqual([support.mediaSession, support.setPositionState, support.audioSession, support.audioSessionType], [true, false, true, "auto"], "BG-I12: 使える機能を名前で確かめる（機能検出）");

  const fakeStorage = (() => {
    const map = new Map();
    return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
  })();
  assertEqual(readTrackSwitchOverride(fakeStorage), "auto", "BG-I13: 保存が無ければ「自動」");
  writeTrackSwitchOverride("ended", fakeStorage);
  assertEqual([readTrackSwitchOverride(fakeStorage), fakeStorage.map.get(TRACK_SWITCH_OVERRIDE_STORAGE_KEY)], ["ended", "ended"], "BG-I13: 確認用の設定を保存できる");
  writeTrackSwitchOverride("auto", fakeStorage);
  assertEqual(fakeStorage.map.has(TRACK_SWITCH_OVERRIDE_STORAGE_KEY), false, "BG-I13: 「自動」に戻すと保存を消す");
  fakeStorage.setItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY, "broken");
  assertEqual(readTrackSwitchOverride(fakeStorage), "auto", "BG-I13: 壊れた保存は「自動」");
  const throwingStorage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  let threw = false;
  try {
    readTrackSwitchOverride(throwingStorage);
    writeTrackSwitchOverride("ended", throwingStorage);
  } catch {
    threw = true;
  }
  assertEqual(threw, false, "BG-I13: 保存が使えない環境（プライベートブラウズなど）でも落ちない");

  const env = readAudioPlatformEnv({ navigator: { userAgent: UA.androidChrome, maxTouchPoints: 5, mediaSession: { setPositionState() {} } }, MediaMetadata: function MediaMetadata() {} });
  assertEqual([env.hasMediaSession, env.hasMediaMetadata, env.hasSetPositionState, env.hasAudioSession, env.displayModeStandalone], [true, true, true, false, false], "BG-I14: window から必要な値だけを集める（matchMedia が無くても落ちない）");
  assertEqual(readAudioPlatformEnv(null).userAgent, "", "BG-I14: window が無くても落ちない");
}

// ===== 「再生中のまま途切れたか」の印・記録のまとめ =====

function runDiagnosticsMarkerTests() {
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  assertEqual(takePreviousMusicSessionMarker(storage), null, "BG-J1: 印が無ければ null");
  markMusicPlaybackActive({ song: "曲1" }, storage);
  notePagehideOnActiveMarker(storage);
  const marker = takePreviousMusicSessionMarker(storage);
  assertEqual([marker?.song, typeof marker?.pagehideAt, map.has(MUSIC_ACTIVE_MARKER_STORAGE_KEY)], ["曲1", "string", false], "BG-J2: 前回の印を1回だけ読み出して消す");
  assertEqual(describePreviousMusicSessionMarker(marker).includes("pagehide）は記録されていました"), true, "BG-J3: 閉じる合図があったかを説明する");
  assertEqual(describePreviousMusicSessionMarker({ song: "曲1" }).includes("断定はできません"), true, "BG-J3: 閉じる合図が無い場合も、原因は断定しない");
  markMusicPlaybackActive({ song: "曲2" }, storage);
  clearMusicPlaybackActiveMarker(storage);
  assertEqual(takePreviousMusicSessionMarker(storage), null, "BG-J4: 一時停止・停止したら印は消える");
  map.set(MUSIC_ACTIVE_MARKER_STORAGE_KEY, "{壊れた");
  assertEqual(takePreviousMusicSessionMarker(storage), null, "BG-J5: 壊れた印でも落ちない");

  const report = buildMusicDiagnosticsReport({
    platform: detectAudioPlatform({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 }),
    apiSupport: detectAudioApiSupport({ hasMediaSession: true }),
    strategy: "loop-wrap",
    strategyOverride: "auto",
    state: { status: "playing", pauseReason: null, currentSong: { title: "曲1" }, currentIndex: 0, queueLength: 3, repeatMode: "all", shuffle: true },
    engineDiagnostics: { requestToken: 3 },
  });
  assertEqual(report.includes("iPhone（iOS） 17.5"), true, "BG-J6: コピー用の記録に端末の種類が入る");
  assertEqual(report.includes("「記録が無い＝正常」ではありません"), true, "BG-J6: 記録が無いことを正常と取り違えない注意が入る");
  assertEqual(report.includes("Mozilla/5.0"), false, "BG-J6: ブラウザの名乗り（UserAgent）の文字列そのものは入れない");
}

// ===== 実際のファイルの組み立て（ソースの確認） =====

async function fetchText(path) {
  const response = await fetch(path);
  return (await response.text()).replace(/\r\n/g, "\n");
}

export async function runBackgroundAudioWiringTests() {
  const sw = await fetchText("sw.js");
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  const shellBody = sw.slice(shellStart, sw.indexOf("];", shellStart));
  const newFiles = ["./js/continuousPlayEngine.js", "./js/mediaSessionBridge.js", "./js/audioPlatform.js", "./js/musicPlaybackDiagnostics.js"];
  assertEqual(newFiles.filter((file) => !shellBody.includes(`"${file}"`)), [], "BG-K1: 新しいファイルはオフラインでも使えるよう sw.js の APP_SHELL_FILES に入っている");
  assertEqual(sw.includes('const CACHE_VERSION = "v422";'), true, "BG-K1: CACHE_VERSION は上げていない（統合のときに決める）");

  const play = await fetchText("js/continuousPlay.js");
  assertEqual(play.includes("createContinuousPlayEngine({"), true, "BG-K2: 連続再生は js/continuousPlayEngine.js を使う");
  assertEqual(play.includes("createMediaSessionBridge({"), true, "BG-K2: ロック画面・通知欄の連携をつないでいる");
  assertEqual(play.includes('registerPlaybackStopper("continuousPlay"'), true, "BG-K2: ほかの音声との調整役への登録は以前と同じ名前");
  assertEqual(/audioElement\.play\(\)/.test(play), false, "BG-K2: <audio> の play() を直接呼ぶのは engine だけ");
  assertEqual(play.includes("audioSession.type ="), false, "BG-K3: Audio Session の種類はアプリから変えない（効果音のふるまいを変えないため。DESIGN.md）");

  const newSources = await Promise.all(["js/continuousPlayEngine.js", "js/mediaSessionBridge.js", "js/audioPlatform.js", "js/musicPlaybackDiagnostics.js", "js/continuousPlay.js"].map(fetchText));
  const joined = newSources.join("\n");
  assertEqual(
    [/setInterval\(/.test(joined), /createElement\(["']video/.test(joined), /data:audio/.test(joined), /new (window\.)?AudioContext/.test(joined)],
    [false, false, false, false],
    "BG-K4: 無音ループ・隠し動画・頻繁なタイマーなど、OS の制限を回避する不自然な方法を使っていない",
  );
  // 「prefetch（先読み）」の関数名を通信と取り違えないよう、fetch( の前が英字でないものだけを数える
  assertEqual(/(^|[^A-Za-z])fetch\(|XMLHttpRequest|sendBeacon|firebase/i.test(newSources.slice(0, 4).join("\n")), false, "BG-K5: 新しいファイルは外部へ通信しない（記録は端末の中だけ）");

  const html = await fetchText("index.html");
  const screenStart = html.indexOf('<section id="continuous-play-screen"');
  const screenEnd = html.indexOf("</section>", screenStart);
  const screenHtml = html.slice(screenStart, screenEnd);
  const ids = ["continuous-play-playback-notice", "continuous-play-help", "continuous-play-log-copy-button", "continuous-play-log-show-button", "continuous-play-log-clear-button", "continuous-play-log-status", "continuous-play-log-textarea", "continuous-play-track-switch-select", "continuous-play-audio"];
  assertEqual(ids.filter((id) => !screenHtml.includes(`id="${id}"`)), [], "BG-K6: 案内と再生の記録の部品が、連続再生画面の中にある");
  assertEqual(html.split('id="continuous-play-audio"').length - 1, 1, "BG-K6: 再生用の <audio> は1つだけ（画面を移っても作り直さない）");

  const mini = await fetchText("js/miniPlayer.js");
  assertEqual([mini.includes("state.hasQueue"), mini.includes("state.isActive"), mini.includes('interrupted: "')], [true, true, true], "BG-K7: ミニプレイヤーも新しい状態（読み込み中・外部で停止）を表示する");
  const screen = await fetchText("js/continuousPlayScreen.js");
  assertEqual(screen.includes("seekCurrentTrack(elements.seekRange.valueAsNumber)"), true, "BG-K8: 連続再生画面のシークバーは再生の仕組みを通して位置を動かす");
  const debugScreen = await fetchText("js/debugAudioLogScreen.js");
  assertEqual(debugScreen.includes("formatMusicPlaybackHistoryText()"), true, "BG-K9: 既存の診断ログ画面にも音楽プレイヤーの記録が並ぶ（仕組みを重複させない）");

  const css = await fetchText("css/style.css");
  const selectRule = css.slice(css.indexOf(".continuous-play-help-select {"), css.indexOf("}", css.indexOf(".continuous-play-help-select {")));
  const textareaRule = css.slice(css.indexOf(".continuous-play-log-textarea {"), css.indexOf("}", css.indexOf(".continuous-play-log-textarea {")));
  assertEqual([selectRule.includes("font-size: 16px"), textareaRule.includes("font-size: 16px")], [true, true], "BG-K10: 入力欄は 16px（iPhone で勝手に拡大されない）");
}

// ===== 端末に残る記録（localStorage を使う。元の内容は最後に戻す） =====

export async function runBackgroundAudioStorageTests() {
  const diagnosticLog = await import("../js/audioDiagnosticLog.js");
  const KEY = "equalLoveIntroQuiz.musicPlaybackHistory.v1";
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  try {
    diagnosticLog.clearMusicPlaybackHistory();
    diagnosticLog.recordMusicPlaybackDiagnostic("テストの記録", { a: 1 });
    diagnosticLog.reloadMusicPlaybackHistoryForTests();
    assertEqual(diagnosticLog.getMusicPlaybackHistoryCount(), 1, "BG-L1: 記録は端末に残り、読み直しても消えない（アプリを閉じても残る）");
    assertEqual(diagnosticLog.formatMusicPlaybackHistoryText().includes("テストの記録"), true, "BG-L1: コピー用のテキストに入る");
    assertEqual(diagnosticLog.formatAudioDiagnosticLogText().includes("[MUSIC] テストの記録"), true, "BG-L2: クイズの音声の記録と同じ時系列にも並ぶ");
    for (let i = 0; i < diagnosticLog.MUSIC_HISTORY_MAX_ENTRIES + 50; i++) diagnosticLog.recordMusicPlaybackDiagnostic(`連続${i}`);
    assertEqual(diagnosticLog.getMusicPlaybackHistoryCount(), diagnosticLog.MUSIC_HISTORY_MAX_ENTRIES, "BG-L3: 件数に上限がある（古いものから消える）");
    assertEqual((localStorage.getItem(KEY) ?? "").length <= diagnosticLog.MUSIC_HISTORY_MAX_CHARS, true, "BG-L3: 保存する容量にも上限がある");
    diagnosticLog.recordMusicPlaybackDiagnostic("大きな詳細", { big: "あ".repeat(5000) });
    const lastLine = diagnosticLog.formatMusicPlaybackHistoryText().split("\n").pop();
    assertEqual(lastLine.length < 1000, true, "BG-L4: 1件の詳細が大きすぎても、短く切って保存する");
    diagnosticLog.clearMusicPlaybackHistory();
    diagnosticLog.reloadMusicPlaybackHistoryForTests();
    assertEqual(diagnosticLog.getMusicPlaybackHistoryCount(), 0, "BG-L5: 本人が記録を消せる");
  } finally {
    try {
      if (saved === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, saved);
    } catch {
      // 戻せない環境では何もしない
    }
    diagnosticLog.reloadMusicPlaybackHistoryForTests();
  }
}

// tests.html から呼ぶ入口（偽物を使う部分。Node でも動く）。
export async function runBackgroundAudioTests() {
  await runStartTests();
  await runRaceTests();
  await runTrackSwitchTests();
  await runInterruptionTests();
  await runFailureTests();
  await runOperationTests();
  runMediaSessionTests();
  await runEngineWithMediaSessionTests();
  runPlatformTests();
  runDiagnosticsMarkerTests();
}
