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
  MUSIC_LOG_CODE,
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
  MUSIC_DEV_TOOLS_STORAGE_KEY,
  applyMusicDevToolsUrlFlag,
} from "../js/audioPlatform.js";
import {
  analyzeMusicStops,
  formatMusicStopSummary,
  classifyStopCauses,
  formatStopCauseText,
  STOP_CAUSE,
  STOP_CAUSE_LABELS,
  STOP_SCENE,
  STOP_SCENE_LABELS,
  TEST_MARKER_KIND,
} from "../js/musicStopAnalysis.js";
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
    this.seekingOnLoop = true; // false：ループで先頭へ戻るとき seeking を出さない（timeupdate だけで気付く端末の再現）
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
    const durationChanged = !Object.is(this.duration, this.nextDuration);
    this.duration = this.nextDuration;
    this.readyState = 4;
    if (durationChanged) {
      this.dispatch("loadedmetadata");
      this.dispatch("durationchange");
    }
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
      // ループ再生：先頭へ戻って鳴り続ける。seeking が届く端末と、少し進んでから timeupdate で気付く端末がある
      if (this.seekingOnLoop) {
        this.currentTime = 0;
        this.dispatch("seeking");
        this.dispatch("timeupdate");
      } else {
        this.currentTime = 0.25; // 次の timeupdate までに、曲の頭が少し流れてしまう
        this.dispatch("timeupdate");
      }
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

function setupEngine({ available = SONGS.map((s) => s.id), strategy = TRACK_SWITCH_STRATEGY.ENDED, lyricsFor = () => false, withLyricsSharing = false } = {}) {
  // withLyricsSharing：歌詞の同期表示（js/lyricsSync.js）を、ほかの画面と取り合う状況を再現する（2026-12-03 夜）
  const lyricsShare = { canLoad: true, attached: true };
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
    log: (label, detail, code) => logs.push({ label, detail, code, t: new Date(nowMs).toISOString(), l: label, c: code, d: detail }),
    now: () => nowMs,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    getVisibilityState: () => visibility,
    getLastUserGestureAt: () => lastGestureAt,
    ...(withLyricsSharing ? { shouldLoadLyricsNow: () => lyricsShare.canLoad, isLyricsAttached: () => lyricsShare.attached } : {}),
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
    lyricsShare,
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
    logsWithCode(code) {
      return logs.filter((entry) => entry.code === code);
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
    assertEqual(ctx.logsWithCode(MUSIC_LOG_CODE.TRACK_END).filter((l) => l.detail?.via === "loop-wrap").length, 1, "BG-C5: 1回の終わりで1回だけ切り替える（二重に進まない）");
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
    // 曲の長さが分からない音源（まれ）：実験的なループ検出は使わず、標準（曲の終わりの知らせ）で次へ進む
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    ctx.audio.nextDuration = NaN;
    await startPlaying(ctx);
    assertEqual(ctx.audio.loop, false, "BG-C6b: 曲の長さが分からない音源は、ループ検出でもループにしない（同じ曲を繰り返し続けない）");
    ctx.audio.duration = 180;
    ctx.audio.reachEnd();
    assertEqual(ctx.srcSong(), "s2", "BG-C6b: 曲の終わりの知らせで次の曲へ進む");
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
  assertEqual(chooseTrackSwitchStrategy(iphone), TRACK_SWITCH_STRATEGY.ENDED, "BG-I1: iPhone も既定は標準の切り替え（ループ検出は実機で確かめるまで使わない）");
  const iphoneChrome = detectAudioPlatform({ userAgent: UA.iphoneChrome, maxTouchPoints: 5 });
  assertEqual([iphoneChrome.browser, iphoneChrome.engine, chooseTrackSwitchStrategy(iphoneChrome)], ["chrome", "webkit", "ended"], "BG-I2: iPhone の Chrome（中身は WebKit）も既定は標準");
  const iphoneFirefox = detectAudioPlatform({ userAgent: UA.iphoneFirefox, maxTouchPoints: 5 });
  assertEqual([iphoneFirefox.browser, chooseTrackSwitchStrategy(iphoneFirefox)], ["firefox", "ended"], "BG-I2: iPhone の Firefox も既定は標準");
  const pwa = detectAudioPlatform({ userAgent: UA.iphonePwa, maxTouchPoints: 5, displayModeStandalone: true });
  assertEqual([pwa.os, pwa.isStandalone, pwa.browser], ["ios", true, "webview-or-other"], "BG-I3: ホーム画面に追加した iPhone のアプリ（PWA）");
  const line = detectAudioPlatform({ userAgent: UA.iphoneLine, maxTouchPoints: 5 });
  assertEqual([line.browser, line.isInAppBrowser, inAppBrowserAdvice(line) !== null], ["line-in-app", true, true], "BG-I4: LINE の中のブラウザは注意を出す");
  const ipad = detectAudioPlatform({ userAgent: UA.ipadDesktop, maxTouchPoints: 5 });
  assertEqual([ipad.os, ipad.isAppleMobileWebKit], ["ipados", true], "BG-I5: Mac のふりをする iPad も iPad と判断する");
  const mac = detectAudioPlatform({ userAgent: UA.macSafari, maxTouchPoints: 0 });
  assertEqual([mac.os, chooseTrackSwitchStrategy(mac)], ["macos", "ended"], "BG-I5: 本物の Mac（タッチなし）は標準");
  const android = detectAudioPlatform({ userAgent: UA.androidChrome, maxTouchPoints: 5 });
  assertEqual([android.os, android.osVersion, android.browser, android.engine, chooseTrackSwitchStrategy(android)], ["android", "10", "chrome", "blink", "ended"], "BG-I6: Android の Chrome は標準（ended）");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidSamsung }).browser, "samsung-internet", "BG-I7: Samsung Internet");
  assertEqual([detectAudioPlatform({ userAgent: UA.androidFirefox }).browser, detectAudioPlatform({ userAgent: UA.androidFirefox }).engine], ["firefox", "gecko"], "BG-I7: Android の Firefox");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidEdge }).browser, "edge", "BG-I7: Android の Edge");
  assertEqual(detectAudioPlatform({ userAgent: UA.androidWebView }).isInAppBrowser, true, "BG-I7: Android のアプリの中の表示（WebView）");
  assertEqual(chooseTrackSwitchStrategy(detectAudioPlatform({ userAgent: UA.windowsChrome })), "ended", "BG-I8: パソコンは標準（既存の動きを保つ）");
  assertEqual(
    Object.values(UA).map((ua) => chooseTrackSwitchStrategy(detectAudioPlatform({ userAgent: ua, maxTouchPoints: 5 }))),
    Object.values(UA).map(() => "ended"),
    "BG-I8: 設定を変えない限り、どの端末・ブラウザでも標準の切り替え",
  );
  assertEqual(chooseTrackSwitchStrategy(iphone, "loop-wrap"), "loop-wrap", "BG-I9: 開発者向けの設定を選んだときだけ、iPhone で実験的なループ検出を試せる");
  assertEqual(chooseTrackSwitchStrategy(android, "loop-wrap"), "loop-wrap", "BG-I9: Android でも同じく試せる（比べるため）");
  assertEqual([chooseTrackSwitchStrategy(android, "変な値"), chooseTrackSwitchStrategy(iphone, "auto"), chooseTrackSwitchStrategy(iphone, "ended")], ["ended", "ended", "ended"], "BG-I9: 壊れた値・以前の版の値（auto・ended）は標準");
  assertEqual(detectAudioPlatform({}).os, "other", "BG-I10: 何も分からなくても落ちない");
  assertEqual(describeAudioPlatform(pwa).includes("ホーム画面に追加したアプリ"), true, "BG-I11: 日本語の説明に PWA かどうかが入る");

  const support = detectAudioApiSupport({ hasMediaSession: true, hasMediaMetadata: true, hasSetPositionState: false, hasAudioSession: true, audioSessionType: "auto" });
  assertEqual([support.mediaSession, support.setPositionState, support.audioSession, support.audioSessionType], [true, false, true, "auto"], "BG-I12: 使える機能を名前で確かめる（機能検出）");

  const fakeStorage = (() => {
    const map = new Map();
    return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
  })();
  assertEqual(readTrackSwitchOverride(fakeStorage), "standard", "BG-I13: 保存が無ければ「標準」");
  writeTrackSwitchOverride("loop-wrap", fakeStorage);
  assertEqual([readTrackSwitchOverride(fakeStorage), fakeStorage.map.get(TRACK_SWITCH_OVERRIDE_STORAGE_KEY)], ["loop-wrap", "loop-wrap"], "BG-I13: 実験的な方式を選んだことを保存できる");
  writeTrackSwitchOverride("standard", fakeStorage);
  assertEqual(fakeStorage.map.has(TRACK_SWITCH_OVERRIDE_STORAGE_KEY), false, "BG-I13: 「標準」に戻すと保存を消す");
  fakeStorage.setItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY, "ended");
  assertEqual(readTrackSwitchOverride(fakeStorage), "standard", "BG-I13: 以前の版の値（ended）は「標準」");
  fakeStorage.setItem(TRACK_SWITCH_OVERRIDE_STORAGE_KEY, "broken");
  assertEqual(readTrackSwitchOverride(fakeStorage), "standard", "BG-I13: 壊れた保存は「標準」");
  assertEqual(applyMusicDevToolsUrlFlag("", fakeStorage), false, "BG-I15: 開発者向けの道具は、ふだんは出さない");
  assertEqual(applyMusicDevToolsUrlFlag("?musicdev=on", fakeStorage), true, "BG-I15: URL に ?musicdev=on を付けて開くと出す");
  assertEqual([applyMusicDevToolsUrlFlag("?x=1", fakeStorage), fakeStorage.map.get(MUSIC_DEV_TOOLS_STORAGE_KEY)], [true, "on"], "BG-I15: 一度出したら、その端末では出し続ける");
  assertEqual(applyMusicDevToolsUrlFlag("?musicdev=off", fakeStorage), false, "BG-I15: ?musicdev=off で消える");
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
  const newFiles = ["./js/continuousPlayEngine.js", "./js/mediaSessionBridge.js", "./js/audioPlatform.js", "./js/musicPlaybackDiagnostics.js", "./js/musicStopAnalysis.js", "./js/musicDevTools.js"];
  assertEqual(newFiles.filter((file) => !shellBody.includes(`"${file}"`)), [], "BG-K1: 新しいファイルはオフラインでも使えるよう sw.js の APP_SHELL_FILES に入っている");
  // 統合2（2026-12-03 夕方）で CACHE_VERSION を v428 に上げた。ここでは「公開中の v422 より新しい番号」であることだけを見る
  assertEqual(Number(/const CACHE_VERSION = "v(\d+)";/.exec(sw)?.[1]) > 422, true, "BG-K1: CACHE_VERSION は公開中の v422 より新しい番号（統合のときに上げた）");

  const play = await fetchText("js/continuousPlay.js");
  assertEqual(play.includes("createContinuousPlayEngine({"), true, "BG-K2: 連続再生は js/continuousPlayEngine.js を使う");
  assertEqual(play.includes("createMediaSessionBridge({"), true, "BG-K2: ロック画面・通知欄の連携をつないでいる");
  assertEqual(play.includes('registerPlaybackStopper("continuousPlay"'), true, "BG-K2: ほかの音声との調整役への登録は以前と同じ名前");
  assertEqual(/audioElement\.play\(\)/.test(play), false, "BG-K2: <audio> の play() を直接呼ぶのは engine だけ");
  assertEqual(play.includes("audioSession.type ="), false, "BG-K3: Audio Session の種類はアプリから変えない（効果音のふるまいを変えないため。DESIGN.md）");

  const newSources = await Promise.all(["js/continuousPlayEngine.js", "js/mediaSessionBridge.js", "js/audioPlatform.js", "js/musicPlaybackDiagnostics.js", "js/musicStopAnalysis.js", "js/musicDevTools.js", "js/continuousPlay.js"].map(fetchText));
  const joined = newSources.join("\n");
  assertEqual(
    [/setInterval\(/.test(joined), /createElement\(["']video/.test(joined), /data:audio/.test(joined), /new (window\.)?AudioContext/.test(joined)],
    [false, false, false, false],
    "BG-K4: 無音ループ・隠し動画・頻繁なタイマーなど、OS の制限を回避する不自然な方法を使っていない",
  );
  // 「prefetch（先読み）」の関数名を通信と取り違えないよう、fetch( の前が英字でないものだけを数える
  assertEqual(/(^|[^A-Za-z])fetch\(|XMLHttpRequest|sendBeacon|firebase/i.test(newSources.slice(0, 6).join("\n")), false, "BG-K5: 新しいファイルは外部へ通信しない（記録は端末の中だけ）");

  const html = await fetchText("index.html");
  const screenStart = html.indexOf('<section id="continuous-play-screen"');
  const screenEnd = html.indexOf("</section>", screenStart);
  const screenHtml = html.slice(screenStart, screenEnd);
  const ids = ["continuous-play-playback-notice", "continuous-play-help", "continuous-play-log-copy-button", "continuous-play-log-show-button", "continuous-play-log-clear-button", "continuous-play-log-status", "continuous-play-log-textarea", "continuous-play-dev-tools", "continuous-play-audio"];
  assertEqual(ids.filter((id) => !screenHtml.includes(`id="${id}"`)), [], "BG-K6: 案内と再生の記録の部品が、連続再生画面の中にある");
  assertEqual(html.split('id="continuous-play-audio"').length - 1, 1, "BG-K6: 再生用の <audio> は1つだけ（画面を移っても作り直さない）");

  const mini = await fetchText("js/miniPlayer.js");
  assertEqual([mini.includes("state.hasQueue"), mini.includes("state.isActive"), mini.includes('interrupted: "')], [true, true, true], "BG-K7: ミニプレイヤーも新しい状態（読み込み中・外部で停止）を表示する");
  const screen = await fetchText("js/continuousPlayScreen.js");
  assertEqual(screen.includes("seekCurrentTrack(elements.seekRange.valueAsNumber)"), true, "BG-K8: 連続再生画面のシークバーは再生の仕組みを通して位置を動かす");
  const debugScreen = await fetchText("js/debugAudioLogScreen.js");
  assertEqual(debugScreen.includes("getMusicDiagnosticsReportText()"), true, "BG-K9: 既存の診断ログ画面にも音楽プレイヤーの記録（止まった場面の候補つき）が並ぶ（仕組みを重複させない）");
  assertEqual(debugScreen.includes('mountMusicDevTools(document.getElementById("debug-audio-music-dev-tools"))'), true, "BG-K11: 開発者向けの道具（切り替え方・印）は管理者用の診断ログ画面にある");
  assertEqual(html.includes('<div id="debug-audio-music-dev-tools"></div>'), true, "BG-K11: 診断ログ画面に道具の入れ物がある");
  assertEqual(/<select/.test(screenHtml), false, "BG-K11: ふつうの利用者が見る連続再生画面には、切り替え方を選ぶ欄が無い");
  assertEqual(screenHtml.includes('<div id="continuous-play-dev-tools" hidden></div>'), true, "BG-K11: 連続再生画面の道具の入れ物は、ふだん隠れている（?musicdev=on の端末だけ出す）");
  assertEqual(screen.includes("applyMusicDevToolsUrlFlag("), true, "BG-K11: 連続再生画面の道具は、?musicdev=on の印を確かめてから出す");
  const devTools = await fetchText("js/musicDevTools.js");
  assertEqual(
    ['value: "standard"', 'value: "loop-wrap"', "TEST_MARKER_KIND.LOCK", "TEST_MARKER_KIND.HOME", "TEST_MARKER_KIND.APP", "TEST_MARKER_KIND.RETURNED"].filter((text) => !devTools.includes(text)),
    [],
    "BG-K11: 道具には、標準・実験的な切り替え方と、ロック・ホーム・別アプリ・戻った の印がある",
  );
  // 浮く［戻る］を避ける印（統合候補の js/floatingBack.js が読む）。このブランチの floatingBack.js は変えない
  assertEqual(
    [screenHtml.includes('<div class="continuous-play-controls" data-floating-back-avoid>'), screenHtml.includes('<div class="continuous-play-seek-row" data-floating-back-avoid>')],
    [true, true],
    "BG-K12: 連続再生の操作の帯（前の曲・再生・次の曲）とシークバーの帯に、浮く［戻る］を避ける印がある",
  );

  // 【2026-12-03 夜の点検】二重再生の防止：試聴の音が鳴り始めたら（どの経路でも）ほかの音声を止める
  const songlist = await fetchText("js/songlist.js");
  assertEqual(
    songlist.includes('previewAudioElement.addEventListener("play", () => notifyPlaybackStarting("preview"));'),
    true,
    "BG-K13: 収録曲一覧の試聴は、play の知らせで連続再生など他の音声を止める（「歌詞を見る」の ▶・全画面の ▶・再開でも二重に鳴らない）",
  );
  const customQuiz = await fetchText("js/customQuizScreen.js");
  assertEqual(
    [
      customQuiz.includes('elements.previewAudioElement.addEventListener("play", () => notifyPlaybackStarting("customQuizPreview"));'),
      customQuiz.includes('registerPlaybackStopper("customQuizPreview",'),
    ],
    [true, true],
    "BG-K13: オリジナル問題作成の試聴も、ほかの音声との調整役に入っている（連続再生と同時に鳴らない・どちらから始めても）",
  );
  const liveCallMode = await fetchText("js/liveCallModeScreen.js");
  assertEqual(
    liveCallMode.includes('elements.audio.addEventListener("play", () => notifyPlaybackStarting("liveCallMode"));'),
    true,
    "BG-K13: ライブコールモードも、play の知らせで他の音声を止める（歌詞の全画面の ▶ でも二重に鳴らない）",
  );
  // 歌詞の表示の取り合い（js/lyricsSync.js は同時に1つの画面の歌詞しか表示できない）
  const lyricsSyncSource = await fetchText("js/lyricsSync.js");
  assertEqual(lyricsSyncSource.includes("export function getActiveLyricsPanelElement()"), true, "BG-K14: 歌詞の同期表示が今どの欄に付いているかを読める（読むだけ）");
  assertEqual(
    [play.includes("isLyricsAttached: isOurLyricsShown,"), play.includes("shouldLoadLyricsNow: () =>")],
    [true, true],
    "BG-K14: 連続再生は、ほかの画面の歌詞を横取りせず、自分の歌詞が消えたかを確かめる",
  );
  assertEqual(
    screen.includes('if (screenName === "continuousPlay") refreshContinuousPlayLyrics();'),
    true,
    "BG-K14: 連続再生の画面が出たら（［戻る］で戻ったときも）、消えていた歌詞を付け直す",
  );
  const lyricsModule = await import("../js/lyricsSync.js");
  assertEqual(typeof lyricsModule.getActiveLyricsPanelElement, "function", "BG-K14: getActiveLyricsPanelElement を読み込める");

  const css = await fetchText("css/style.css");
  const selectRule = css.slice(css.indexOf(".music-dev-tools-select {"), css.indexOf("}", css.indexOf(".music-dev-tools-select {")));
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

// ===== 実験的なループ検出の危険（総合レビュー1：既定では使わないが、実機で比べるために危険を確かめておく） =====

async function runLoopWrapRiskTests() {
  {
    // 曲の終わりが切れない：終わりの直前では切り替えない（標準・実験的の両方）
    for (const strategy of [TRACK_SWITCH_STRATEGY.ENDED, TRACK_SWITCH_STRATEGY.LOOP_WRAP]) {
      const ctx = setupEngine({ strategy });
      await startPlaying(ctx);
      [190, 198.5, 199.5, 199.9].forEach((time) => ctx.audio.tick(time));
      assertEqual(ctx.srcSong(), "s1", `BG-R1(${strategy}): 曲の終わりの直前（残り0.1秒まで）では切り替えない＝曲の終わりを切らない`);
      ctx.audio.reachEnd();
      assertEqual(ctx.srcSong(), "s2", `BG-R1(${strategy}): 最後まで流れてから次の曲へ`);
    }
  }
  {
    // 次の曲の頭：新しい曲は先頭から始まり、すぐもう一度切り替わったりしない
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx);
    ctx.audio.tick(199.6);
    ctx.audio.reachEnd();
    assertEqual([ctx.srcSong(), ctx.audio.currentTime], ["s2", 0], "BG-R2: 次の曲は先頭（0秒）から始まる");
    await flush();
    [0.3, 1.0, 1.4].forEach((time) => ctx.audio.tick(time));
    assertEqual(ctx.srcSong(), "s2", "BG-R2: 次の曲の頭で、もう一度切り替わったりしない");
    assertEqual(ctx.audio.loop, true, "BG-R2: 次の曲の長さが分かったら、次の曲にもループ検出が使われる");
  }
  {
    // 同じ音が一瞬聞こえる：seeking が届かず timeupdate で気付く端末では、曲の頭が少し流れてから切り替わる。その長さを記録する
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    ctx.audio.seekingOnLoop = false;
    await startPlaying(ctx);
    ctx.audio.tick(199.7);
    ctx.audio.reachEnd();
    const endLog = ctx.logsWithCode(MUSIC_LOG_CODE.TRACK_END).pop();
    assertEqual([ctx.srcSong(), endLog?.detail?.glimpseSec, endLog?.detail?.detectedBy], ["s2", 0.3, "timeupdate"], "BG-R3: timeupdate で気付く場合、曲の頭が約0.25秒聞こえてから切り替わる（記録に残る）");
    const ctx2 = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx2);
    ctx2.audio.tick(199.7);
    ctx2.audio.reachEnd();
    const endLog2 = ctx2.logsWithCode(MUSIC_LOG_CODE.TRACK_END).pop();
    assertEqual([endLog2?.detail?.glimpseSec, endLog2?.detail?.detectedBy], [0, "seeking"], "BG-R3: seeking で気付く場合は、曲の頭は聞こえない（0秒）");
    const ctx3 = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    await startPlaying(ctx3);
    ctx3.audio.reachEnd();
    const endLog3 = ctx3.logsWithCode(MUSIC_LOG_CODE.TRACK_END).pop();
    assertEqual([endLog3?.detail?.via, endLog3?.detail?.glimpseSec], ["ended", undefined], "BG-R3: 標準の切り替えでは、曲の頭が聞こえる心配が無い");
  }
  {
    // リピートとの組み合わせ
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx, SONGS.slice(0, 2));
    ctx.engine.setRepeatMode("one");
    ctx.audio.tick(199.6);
    ctx.audio.reachEnd();
    assertEqual([ctx.srcSong(), ctx.logsWithCode(MUSIC_LOG_CODE.TRACK_END).length], ["s1", 0], "BG-R4: 1曲リピート中は、先頭へ戻っても次の曲へ進まない");
    ctx.engine.goToNext();
    await flush();
    ctx.engine.setRepeatMode("none");
    assertEqual(ctx.audio.loop, false, "BG-R4: 最後の曲で1曲リピートをやめると、ループも外れる（普通に終わる）");
    ctx.engine.setRepeatMode("all");
    assertEqual(ctx.audio.loop, true, "BG-R4: 最後の曲で全体リピートにすると、次（先頭）があるのでループ検出が使われる");
    ctx.engine.setRepeatMode("none");
    ctx.audio.reachEnd();
    await flush();
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.FINISHED, "BG-R4: リピートなしに戻したら、最後まで流れて終わる");
  }
  {
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(ctx, SONGS.slice(0, 1));
    ctx.engine.setRepeatMode("all");
    ctx.audio.tick(199.6);
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.srcSong(), ctx.audio.srcHistory.length, ctx.engine.getState().status], ["s1", 1, PLAYBACK_STATUS.PLAYING], "BG-R4: 1曲だけの全体リピートは、読み直さずにそのまま続く");
  }
  {
    // 短い曲：実験的なループ検出は使わない（終わり付近と先頭付近が近すぎて取り違えるため）
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    ctx.audio.nextDuration = 6;
    await startPlaying(ctx);
    assertEqual(ctx.audio.loop, false, `BG-R5: ${ENGINE_TIMING.LOOP_WRAP_MIN_DURATION_SEC}秒より短い曲はループにしない`);
    ctx.audio.tick(5.5);
    ctx.audio.currentTime = 0.4; // 本人がシークで先頭へ戻しても
    ctx.audio.dispatch("seeking");
    assertEqual(ctx.srcSong(), "s1", "BG-R5: 短い曲で先頭へ戻しても、曲の終わりと取り違えない");
    ctx.audio.reachEnd();
    assertEqual(ctx.srcSong(), "s2", "BG-R5: 短い曲は標準（曲の終わりの知らせ）で次へ進む");
  }
  {
    // 長さちょうど下限の曲・下限より少し長い曲
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    ctx.audio.nextDuration = ENGINE_TIMING.LOOP_WRAP_MIN_DURATION_SEC;
    await startPlaying(ctx);
    assertEqual(ctx.audio.loop, true, "BG-R5: 下限の長さの曲はループ検出を使う");
    ctx.audio.tick(ENGINE_TIMING.LOOP_WRAP_MIN_DURATION_SEC - 0.3);
    ctx.audio.reachEnd();
    assertEqual(ctx.srcSong(), "s2", "BG-R5: 下限の長さの曲でも、先頭へ戻ったのを見つけて次の曲へ");
  }
  {
    // 曲の終わりから次の曲が鳴り始めるまでの時間を記録する（標準と実験的な方式を、実機の記録で比べるため）
    const ctx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.ENDED });
    await startPlaying(ctx);
    ctx.audio.reachEnd();
    ctx.advance(40);
    await flush();
    const switchLog = ctx.logsWithCode(MUSIC_LOG_CODE.SWITCH_DONE).pop();
    assertEqual([switchLog?.detail?.via, switchLog?.detail?.gapMs], ["ended", 40], "BG-R6: 曲の終わりから次の曲が鳴るまでの時間が記録に残る");
  }
}

// ===== 本人が止めた音楽を勝手に再開しない・表示を実際と一致させる（総合レビュー4） =====

async function runNoAutoResumeTests() {
  const scenarios = [
    { name: "本人の一時停止", act: (ctx) => ctx.engine.togglePlayPause(), status: PLAYBACK_STATUS.PAUSED },
    { name: "アプリの外での停止", act: (ctx) => ctx.audio.externalPause(), status: PLAYBACK_STATUS.INTERRUPTED },
    { name: "ほかのアプリ内音声", act: (ctx) => ctx.engine.yieldToOtherAudio(), status: PLAYBACK_STATUS.PAUSED },
  ];
  for (const scenario of scenarios) {
    const ctx = setupEngine();
    await startPlaying(ctx);
    scenario.act(ctx);
    await flush();
    const playCallsBefore = ctx.audio.playCalls.length;
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(60000);
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    ctx.timers.runUpTo(60000);
    await flush();
    const state = ctx.engine.getState();
    assertEqual([ctx.audio.playCalls.length, state.status, state.isActive], [playCallsBefore, scenario.status, false], `BG-N1: ${scenario.name}のあと、画面を離れて戻っても勝手に再開しない（表示は ▶）`);
  }
  {
    const ctx = setupEngine();
    ctx.audio.playMode = "NotAllowedError";
    await startPlaying(ctx);
    ctx.engine.handleVisibilityChange("visible");
    await flush();
    assertEqual([ctx.audio.playCalls.length, ctx.engine.getState().status, ctx.engine.getState().notice?.kind], [1, PLAYBACK_STATUS.PAUSED, "playBlocked"], "BG-N2: 再生が許可されなかったときは、▶ の案内を出したまま待つ（勝手に何度も試さない）");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ["s2", "s3", "s4"].forEach((id) => ctx.store.available.delete(id));
    ctx.engine.jumpToIndex(3);
    await flush(6);
    const state = ctx.engine.getState();
    assertEqual([state.status, state.isActive, ctx.audio.paused], [PLAYBACK_STATUS.ERROR, false, true], "BG-N3: 再生できないときは、表示も音も止まっている状態で一致する");
    ctx.store.available.add("s4");
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual([ctx.engine.getState().status, ctx.srcSong()], [PLAYBACK_STATUS.PLAYING, "s4"], "BG-N3: 音源が戻れば、▶ で読み込み直して再生できる");
  }
}

// ===== Android・Media Session が無い環境でも基本の再生が壊れない（総合レビュー6・モックでの確認） =====

function navigatorVariant(kind) {
  if (kind === "none") return { navigatorLike: {}, mediaSession: null };
  if (kind === "partial") {
    // Firefox for Android のように、API はあるが一部の操作・位置の知らせが無い
    const fake = createFakeNavigator({ throwFor: ["stop", "seekto", "previoustrack"], withPositionState: false });
    return fake;
  }
  return createFakeNavigator();
}

async function runPlatformMatrixTests() {
  const cases = [
    { name: "Android Chrome", env: { userAgent: UA.androidChrome, maxTouchPoints: 5, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "Android PWA（インストール）", env: { userAgent: UA.androidChrome, maxTouchPoints: 5, displayModeStandalone: true, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "Samsung Internet", env: { userAgent: UA.androidSamsung, maxTouchPoints: 5, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "Firefox for Android", env: { userAgent: UA.androidFirefox, maxTouchPoints: 5, hasMediaSession: true }, nav: "partial", metadata: true },
    { name: "Android Edge", env: { userAgent: UA.androidEdge, maxTouchPoints: 5, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "Android WebView（Media Session なし）", env: { userAgent: UA.androidWebView, maxTouchPoints: 5 }, nav: "none", metadata: false },
    { name: "iPhone Safari", env: { userAgent: UA.iphoneSafari, maxTouchPoints: 5, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "iPhone PWA", env: { userAgent: UA.iphonePwa, maxTouchPoints: 5, displayModeStandalone: true, hasMediaSession: true }, nav: "full", metadata: true },
    { name: "古い iPhone（Media Session なし）", env: { userAgent: UA.iphoneSafari.replace("17_5", "14_8"), maxTouchPoints: 5 }, nav: "none", metadata: false },
    { name: "Windows Chrome", env: { userAgent: UA.windowsChrome, hasMediaSession: true }, nav: "full", metadata: true },
  ];
  for (const testCase of cases) {
    const platform = detectAudioPlatform(testCase.env);
    const strategy = chooseTrackSwitchStrategy(platform);
    const ctx = setupEngine({ strategy });
    const nav = navigatorVariant(testCase.nav);
    let threw = null;
    try {
      const bridge = createMediaSessionBridge({
        navigatorLike: nav.navigatorLike,
        MediaMetadataCtor: testCase.metadata ? FakeMediaMetadata : undefined,
        audioElement: ctx.audio,
        actions: {
          play: () => ctx.engine.resume(),
          pause: () => ctx.engine.pause(),
          stop: () => ctx.engine.pause(),
          previous: () => ctx.engine.goToPrevious(),
          next: () => ctx.engine.goToNext(),
          seekTo: (sec) => ctx.engine.seekTo(sec),
        },
      });
      ctx.engine.onStateChange((state) => bridge.sync(state));
      await startPlaying(ctx);
      const started = ctx.engine.getState().status;
      ctx.audio.reachEnd(); // 曲の終わり → 次の曲
      await flush();
      const afterEnd = [ctx.engine.getState().currentIndex, ctx.engine.getState().status];
      ctx.audio.externalPause(); // 通話など
      const interrupted = ctx.engine.getState().status;
      ctx.engine.togglePlayPause(); // ▶ で再開
      await flush();
      const resumed = ctx.engine.getState().status;
      const title = nav.mediaSession ? nav.mediaSession.metadata?.title ?? null : null;
      ctx.engine.stop();
      assertEqual(
        [strategy, started, afterEnd, interrupted, resumed, ctx.engine.getState().status],
        ["ended", PLAYBACK_STATUS.PLAYING, [1, PLAYBACK_STATUS.PLAYING], PLAYBACK_STATUS.INTERRUPTED, PLAYBACK_STATUS.PLAYING, PLAYBACK_STATUS.IDLE],
        `BG-M1: ${testCase.name}：再生・曲の終わりで次へ・外部の停止・▶ で再開・停止が動く（標準の切り替え）`,
      );
      if (nav.mediaSession) {
        assertEqual(title, "曲2", `BG-M2: ${testCase.name}：ロック画面・通知欄に曲名が出る`);
      } else {
        assertEqual(nav.navigatorLike.mediaSession, undefined, `BG-M2: ${testCase.name}：Media Session が無くても何もしない（再生は上のとおり動く）`);
      }
    } catch (error) {
      threw = error?.message ?? String(error);
    }
    assertEqual(threw, null, `BG-M3: ${testCase.name}：途中でエラーにならない`);
  }
}

// ===== 止まった場面の候補（総合レビュー3） =====

function entryAt(baseMs, offsetSec, code, detail) {
  return { t: new Date(baseMs + offsetSec * 1000).toISOString(), l: code, c: code, d: detail };
}

function runStopAnalysisTests() {
  const base = Date.parse("2026-12-03T09:00:00.000Z");
  const C = MUSIC_LOG_CODE;
  const playing = (offset, song = "曲1") => [entryAt(base, offset, C.LOAD_START, { song, origin: "app" }), entryAt(base, offset + 0.1, C.PLAYING, { song })];
  const scene = (entries) => analyzeMusicStops(entries).stops.map((stop) => stop.scene);

  assertEqual(
    scene([entryAt(base, 0, C.BOOT, {}), ...playing(1), entryAt(base, 10, C.MARKER, { kind: TEST_MARKER_KIND.LOCK }), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 15, C.INTERRUPTED, { cause: "pause-event", song: "曲1", t: 20, d: 200 })]),
    [STOP_SCENE.AFTER_LOCK],
    "BG-S1: 印「ロックする」のあと画面が隠れて、すぐ止まった →「ロック直後」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 10, C.MARKER, { kind: TEST_MARKER_KIND.APP }), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 15, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.AFTER_APP],
    "BG-S1: 印「別アプリへ」→「別アプリへ移った直後」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 10, C.MARKER, { kind: TEST_MARKER_KIND.HOME }), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 15, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.AFTER_HOME],
    "BG-S1: 印「ホームへ」→「ホーム画面へ戻った直後」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 15, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.AFTER_HIDE],
    "BG-S1: 印が無ければ「画面が隠れた直後（区別できない）」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 10, C.MARKER, { kind: TEST_MARKER_KIND.LOCK }), entryAt(base, 400, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 403, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.AFTER_HIDE],
    "BG-S1: 古い印（2分より前）は使わない",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 100, C.INTERRUPTED, { cause: "pause-event", t: 99, d: 200 })]),
    [STOP_SCENE.MID_SONG_HIDDEN],
    "BG-S2: 画面が隠れてしばらくしてから止まった →「画面が隠れている間の、曲の途中」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 200, C.TRACK_END, { via: "ended", song: "曲1" }), ...playing(200.01, "曲2"), entryAt(base, 202, C.INTERRUPTED, { cause: "pause-event", song: "曲2" })]),
    [STOP_SCENE.RIGHT_AFTER_END],
    "BG-S3: 次の曲が鳴り始めてすぐ止まった →「曲が終わった直後」",
  );
  const stall = analyzeMusicStops([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 200, C.TRACK_END, { via: "ended", song: "曲1" }), entryAt(base, 200.01, C.LOAD_START, { song: "曲2", origin: "ended" }), entryAt(base, 900, C.VISIBILITY, { visibilityState: "visible" })]);
  assertEqual(
    [stall.stops.map((stop) => stop.scene), stall.stops[0]?.song, stall.stops[0]?.cause],
    [[STOP_SCENE.DURING_SWITCH], "曲2", "switch-stall"],
    "BG-S4: 次の曲の切り替えが、戻るまで進まなかった →「次の曲への切り替え中」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 200, C.TRACK_END, { via: "ended" }), entryAt(base, 200.01, C.LOAD_START, { song: "曲2", origin: "ended" }), entryAt(base, 200.05, C.PLAY_FAIL, { name: "NotAllowedError", song: "曲2" })]),
    [STOP_SCENE.DURING_SWITCH],
    "BG-S4: 切り替えの途中で再生を始められなかった →「次の曲への切り替え中」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 600, C.VISIBILITY, { visibilityState: "visible" }), entryAt(base, 600.01, C.INTERRUPTED, { cause: "resync" })]),
    [STOP_SCENE.FOUND_ON_RETURN],
    "BG-S5: 戻ったときに止まっていたと分かった（いつ止まったかは記録に無い）",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 600, C.VISIBILITY, { visibilityState: "visible" }), entryAt(base, 603, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.ON_RETURN],
    "BG-S6: 戻った直後に止まった →「アプリへ戻った直後」",
  );
  assertEqual(
    scene([...playing(1), entryAt(base, 300, C.INTERRUPTED, { cause: "pause-event" })]),
    [STOP_SCENE.WHILE_VISIBLE],
    "BG-S7: 画面を見ている間に止まった",
  );
  assertEqual(scene([entryAt(base, 0, C.PREVIOUS_SESSION_CUT, {}), entryAt(base, 0, C.BOOT, {})]), [STOP_SCENE.APP_TERMINATED], "BG-S8: 前回の起動が再生中のまま途切れた →「アプリごと終了した可能性」");
  const userOnly = analyzeMusicStops([...playing(1), entryAt(base, 20, C.PAUSE, { reason: "user" }), entryAt(base, 30, C.YIELD, {}), entryAt(base, 31, C.PAUSE, { reason: "conflict" })]);
  assertEqual([userOnly.stops.length, userOnly.counts.userPause, userOnly.counts.yieldToOtherAudio], [0, 1, 1], "BG-S9: 本人の一時停止・ほかの音声への譲り渡しは、止まった候補に数えない");
  const summary = formatMusicStopSummary(stall, { formatTime: () => "12/3 18:15:00" });
  assertEqual(
    [summary.includes("止まった場面の候補"), summary.includes("断定ではありません"), summary.includes("【次の曲への切り替え中】"), summary.includes("曲「曲2」"), summary.includes("記録されません")],
    [true, true, true, true, true],
    "BG-S10: 要約に、場面・曲名・推定であること・記録できない時間があることが書かれる",
  );
  assertEqual(formatMusicStopSummary(analyzeMusicStops([])).includes("止まった候補は見つかりませんでした"), true, "BG-S10: 候補が無いときもそう書く");
  assertEqual(analyzeMusicStops([{ t: "壊れた時刻", c: C.INTERRUPTED }, null, { c: C.INTERRUPTED, t: new Date(base).toISOString(), d: "文字だけの詳細" }]).stops.length, 1, "BG-S11: 壊れた記録が混ざっても落ちない");
  assertEqual(Object.keys(STOP_SCENE_LABELS).length, Object.keys(STOP_SCENE).length, "BG-S12: すべての場面に日本語の名前がある");
}

// エンジンが実際に出す記録から、場面が正しく分かれるか（記録の種類のつながりの確認）
async function runEngineStopAnalysisTests() {
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.logs.push({ t: new Date().toISOString(), c: MUSIC_LOG_CODE.MARKER, d: { kind: TEST_MARKER_KIND.LOCK } });
    ctx.logs[ctx.logs.length - 1].t = ctx.logs[ctx.logs.length - 2].t;
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(3000);
    ctx.audio.externalPause();
    const result = analyzeMusicStops(ctx.logs);
    assertEqual([result.stops.map((stop) => stop.scene), result.stops[0]?.song], [[STOP_SCENE.AFTER_LOCK], "曲1"], "BG-S13: エンジンの記録から「ロック直後」と分かる");
  }
  {
    const ctx = setupEngine();
    ctx.store.deferIds.add("s2");
    await startPlaying(ctx);
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(200000);
    ctx.audio.reachEnd(); // 曲の終わり → 次の曲の読み込みが進まない（先読みも間に合っていない）
    ctx.advance(300000);
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    const result = analyzeMusicStops(ctx.logs);
    assertEqual([result.stops.map((stop) => stop.scene), result.stops[0]?.song], [[STOP_SCENE.DURING_SWITCH], "曲2"], "BG-S14: エンジンの記録から「次の曲への切り替え中に進まなかった」と分かる");
  }
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(600000);
    ctx.audio.paused = true; // 知らせが届かないまま止まっていた
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    const result = analyzeMusicStops(ctx.logs);
    assertEqual(result.stops.map((stop) => stop.scene), [STOP_SCENE.FOUND_ON_RETURN], "BG-S15: エンジンの記録から「戻ったときに止まっていたと分かった」と分かる");
  }
}

// ===== 止まった原因の分類（2026-12-03 夜・本人の指示） =====
// A アプリの処理上の失敗／B 音源取得の失敗／C 曲切り替えの失敗／D OS・ブラウザによる中断の可能性／E 原因を確認できない

function runStopCauseTests() {
  const base = Date.parse("2026-12-03T12:00:00.000Z");
  const C = MUSIC_LOG_CODE;
  const playing = (offset, song = "曲1") => [entryAt(base, offset, C.LOAD_START, { song, origin: "app" }), entryAt(base, offset + 0.1, C.PLAYING, { song })];
  const categoriesOf = (entries) => analyzeMusicStops(entries).stops.map((stop) => stop.causes.map((item) => item.category));

  // A：表示と実際の音のずれ（画面を見ている間に見つけた＝隠れていた時間が無い）・アプリの処理のエラー
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 300, C.INTERRUPTED, { cause: "resync" })]),
    [[STOP_CAUSE.APP]],
    "BG-Z1: 画面を見ている間に表示と音のずれを見つけた → A（アプリの処理上の失敗・推定）",
  );
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 200, C.ENGINE_ERROR, { name: "TypeError" }), entryAt(base, 210, C.PLAY_FAIL, { name: "EncodingError", song: "曲1" })]),
    [[STOP_CAUSE.APP, STOP_CAUSE.UNKNOWN]],
    "BG-Z1: 想定していない再生の失敗（直前にアプリのエラー）→ A を先に、理由が分からないので E も候補",
  );
  // B：音源取得の失敗
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 200, C.TRACK_FAIL, { kind: "missing-audio", song: "曲2", willSkip: false })]),
    [[STOP_CAUSE.AUDIO_SOURCE]],
    "BG-Z2: 音源が見つからない・IndexedDB から取れない → B",
  );
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 200, C.TRACK_FAIL, { kind: "media-error", code: 4, song: "曲2" })]),
    [[STOP_CAUSE.AUDIO_SOURCE]],
    "BG-Z2: 読み込み・形式のエラー → B",
  );
  const merged = analyzeMusicStops([
    ...playing(1),
    entryAt(base, 200, C.PLAY_FAIL, { name: "NotSupportedError", song: "曲1" }),
    entryAt(base, 200.1, C.TRACK_FAIL, { kind: "not-supported", song: "曲1" }),
  ]);
  assertEqual(
    [merged.stops.length, merged.stops[0]?.causes.map((item) => item.category), merged.stops[0]?.errorName],
    [1, [STOP_CAUSE.AUDIO_SOURCE], "NotSupportedError"],
    "BG-Z2: 形式のエラー（play() の失敗と「再生できなかった」の二重の記録）は1件にまとめて B",
  );
  // C：曲切り替えの失敗
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 200, C.TRACK_END, { via: "ended" }), entryAt(base, 200.01, C.LOAD_START, { song: "曲2", origin: "ended" }), entryAt(base, 208, C.START_SLOW_NOTICE, { song: "曲2" })]),
    [[STOP_CAUSE.SWITCH]],
    "BG-Z3: 画面を見ている間、次の曲が鳴り始めないまま時間切れ → C",
  );
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 200, C.TRACK_END, { via: "ended" }), entryAt(base, 200.01, C.LOAD_START, { song: "曲2", origin: "ended" }), entryAt(base, 260, C.VISIBILITY, { visibilityState: "visible" })]),
    [[STOP_CAUSE.SWITCH, STOP_CAUSE.OS]],
    "BG-Z3: 隠れている間に切り替えが進まず戻った → C と D（OS が処理を止めた可能性）の候補。1つに決めない",
  );
  // D：OS・ブラウザによる中断の可能性
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 100, C.INTERRUPTED, { cause: "pause-event" })]),
    [[STOP_CAUSE.OS]],
    "BG-Z4: 画面が隠れている間にアプリの外から一時停止 → D（可能性）",
  );
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 30, C.PLAY_FAIL, { name: "NotAllowedError", song: "曲1" })]),
    [[STOP_CAUSE.OS]],
    "BG-Z4: バックグラウンドで play() が許可されなかった → D",
  );
  const frozen = analyzeMusicStops([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 60, C.FREEZE, {}), entryAt(base, 70, C.VISIBILITY, { visibilityState: "visible" }), entryAt(base, 70.01, C.INTERRUPTED, { cause: "resync" })]);
  assertEqual(
    [frozen.stops[0]?.causes.map((item) => item.category), frozen.stops[0]?.causes[0]?.reason.includes("凍結")],
    [[STOP_CAUSE.OS, STOP_CAUSE.APP], true],
    "BG-Z4: freeze のあと、戻ったら止まっていた → D を先に（凍結のあと）、表示のずれ A も候補",
  );
  // E：原因を確認できない
  assertEqual(
    categoriesOf([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 1800, C.VISIBILITY, { visibilityState: "visible" }), entryAt(base, 1800.01, C.INTERRUPTED, { cause: "resync" })]),
    [[STOP_CAUSE.OS, STOP_CAUSE.APP, STOP_CAUSE.UNKNOWN]],
    "BG-Z5: 隠れている間30分記録が無く、戻ったら止まっていた → D・A・E（記録の無い時間がある）の候補",
  );
  assertEqual(
    categoriesOf([entryAt(base, 0, C.PREVIOUS_SESSION_CUT, { pagehideSeen: false }), entryAt(base, 0, C.BOOT, {})]),
    [[STOP_CAUSE.OS, STOP_CAUSE.UNKNOWN]],
    "BG-Z5: アプリごと終了していた → D（可能性）と E（前後の記録が無い）",
  );
  assertEqual(
    classifyStopCauses({ cause: "slow-start", context: {} }).map((item) => item.category),
    [STOP_CAUSE.UNKNOWN],
    "BG-Z5: 再生の開始が長く終わらなかっただけ（切り替えでもなく、隠れてもいない）→ E",
  );
  assertEqual(classifyStopCauses({ cause: "知らない種類" }).map((item) => item.category), [STOP_CAUSE.UNKNOWN], "BG-Z5: 手がかりが無ければ E");
  // 決められない場合・決まった場合の書き方
  const undecided = analyzeMusicStops([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 200, C.TRACK_END, { via: "ended" }), entryAt(base, 200.01, C.LOAD_START, { song: "曲2", origin: "ended" }), entryAt(base, 200.05, C.INTERRUPTED, { cause: "play-aborted" })]).stops[0];
  assertEqual(
    [undecided.causeDecided, undecided.causes.map((item) => item.category), formatStopCauseText(undecided).startsWith("原因の分類：1つに決められない。候補")],
    [false, [STOP_CAUSE.SWITCH, STOP_CAUSE.OS, STOP_CAUSE.APP], true],
    "BG-Z6: 切り替え中に再生の開始が打ち切られた → C・D・A の候補を並べ「1つに決められない」と書く",
  );
  const decided = analyzeMusicStops([...playing(1), entryAt(base, 100, C.TRACK_FAIL, { kind: "missing-audio", song: "曲2" })]).stops[0];
  assertEqual([decided.causeDecided, formatStopCauseText(decided).startsWith("原因の分類：B 音源取得の失敗（記録からの推定）")], [true, true], "BG-Z6: 1つに決まったときは、その分類を「推定」として書く");
  // 本人の一時停止・アプリ内のほかの音声は「止まった」に数えない
  const userOnly = analyzeMusicStops([...playing(1), entryAt(base, 20, C.PAUSE, { reason: "user" }), entryAt(base, 30, C.YIELD, {}), entryAt(base, 31, C.PAUSE, { reason: "conflict" })]);
  assertEqual([userOnly.stops.length, Object.keys(userOnly.causeCounts).length], [0, 0], "BG-Z7: 本人の一時停止・ほかの音声に譲った分は、原因の分類にも数えない");
  // 要約に出ること・確定と書かないこと
  const summary = formatMusicStopSummary(analyzeMusicStops([...playing(1), entryAt(base, 12, C.VISIBILITY, { visibilityState: "hidden" }), entryAt(base, 100, C.INTERRUPTED, { cause: "pause-event" })]), { formatTime: () => "12/3 21:00:00" });
  assertEqual(
    [summary.includes("原因の分類：D OS・ブラウザによる中断の可能性"), summary.includes("原因の分類ごとの件数（候補を含む）：D OS・ブラウザによる中断の可能性 1件"), summary.includes("確定の原因ではありません"), /原因は[A-E]です|確定した原因/.test(summary)],
    [true, true, true, false],
    "BG-Z8: 記録の要約に原因の分類と件数が出て、推定・可能性であることが書かれる（確定とは書かない）",
  );
  assertEqual(
    Object.values(STOP_CAUSE).every((category) => /推定|可能性|確認できない/.test(STOP_CAUSE_LABELS[category])),
    true,
    "BG-Z8: A〜E の名前には、必ず「推定」「可能性」「確認できない」のどれかが付いている",
  );
}

// エンジンが実際に出す記録から、原因の分類が正しく付くか
async function runEngineStopCauseTests() {
  {
    // 隠れている間に外から一時停止 → D
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(60000);
    ctx.audio.externalPause();
    const stop = analyzeMusicStops(ctx.logs).stops[0];
    assertEqual(stop?.causes.map((item) => item.category), [STOP_CAUSE.OS], "BG-Z9: エンジンの記録から、隠れている間の外からの一時停止は D");
  }
  {
    // 音源が消えていて止まった → B
    const ctx = setupEngine();
    await startPlaying(ctx);
    ["s3", "s4"].forEach((id) => ctx.store.available.delete(id));
    ctx.engine.jumpToIndex(3);
    await flush(4);
    const stops = analyzeMusicStops(ctx.logs).stops;
    assertEqual(stops.map((stop) => stop.causes.map((item) => item.category)), [[STOP_CAUSE.AUDIO_SOURCE]], "BG-Z9: エンジンの記録から、音源が見つからないのは B");
  }
  {
    // 形式のエラー（play() の失敗と error の知らせ）→ 1件にまとめて B
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.playMode = "NotSupportedError";
    ctx.engine.jumpToIndex(3);
    await flush(4);
    const stops = analyzeMusicStops(ctx.logs).stops;
    assertEqual([stops.length, stops[0]?.causes.map((item) => item.category)], [1, [STOP_CAUSE.AUDIO_SOURCE]], "BG-Z9: エンジンの記録から、形式のエラーは1件の B");
  }
  {
    // 隠れている間に曲の切り替えが進まなかった → C と D
    const ctx = setupEngine();
    ctx.store.deferIds.add("s2");
    await startPlaying(ctx);
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.advance(200000);
    ctx.audio.reachEnd();
    ctx.advance(30000);
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    const stop = analyzeMusicStops(ctx.logs).stops[0];
    assertEqual(stop?.causes.map((item) => item.category), [STOP_CAUSE.SWITCH, STOP_CAUSE.OS], "BG-Z9: エンジンの記録から、隠れている間の切り替えの失敗は C・D の候補");
  }
  {
    // 本人の一時停止のあと → 止まった候補なし
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual(analyzeMusicStops(ctx.logs).stops.length, 0, "BG-Z9: 本人の一時停止は、止まった候補・原因の分類に出ない");
  }
}

// ===== 2026-12-03 夜の点検：歌詞の表示の取り合い・読み込み中の前の曲の終わり =====
// 歌詞の同期表示（js/lyricsSync.js）はアプリ全体で1つだけ。収録曲一覧の「歌詞を見る」・試聴などと取り合う。

async function runLyricsSharingTests() {
  {
    const ctx = setupEngine({ withLyricsSharing: true, lyricsFor: () => true });
    await startPlaying(ctx);
    assertEqual([ctx.engine.getState().hasLyrics, ctx.lyricsCalls], [true, ["s1"]], "BG-Y1: ふだんは曲が始まると歌詞を付ける（以前と同じ）");
    // 連続再生の画面が出ていない間に、収録曲一覧の「歌詞を見る」が歌詞の表示を使い始めた
    ctx.lyricsShare.attached = false;
    ctx.lyricsShare.canLoad = false;
    ctx.audio.reachEnd();
    await flush();
    assertEqual(ctx.srcSong(), "s2", "BG-Y1: 裏で次の曲へ進む（音楽は止めない）");
    assertEqual([ctx.lyricsCalls.includes("s2"), ctx.lyricsCalls.includes("destroy")], [false, false], "BG-Y1: ほかの画面で表示中の歌詞を横取りしない・消さない（以前は全画面の歌詞まで閉じていた）");
    assertEqual(ctx.engine.getState().hasLyrics, false, "BG-Y1: 付けていない間は「歌詞なし」の表示");
    // 連続再生の画面を開いた
    ctx.lyricsShare.canLoad = true;
    assertEqual(ctx.engine.refreshLyrics("screen"), true, "BG-Y2: 連続再生の画面を開いたら、あとで付ける約束だった歌詞を付ける");
    await flush();
    ctx.lyricsShare.attached = true;
    assertEqual([ctx.lyricsCalls[ctx.lyricsCalls.length - 1], ctx.engine.getState().hasLyrics], ["s2", true], "BG-Y2: 今の曲（曲2）の歌詞が付く");
    const callsBefore = ctx.lyricsCalls.length;
    assertEqual(ctx.engine.refreshLyrics("screen"), false, "BG-Y3: 付いたままなら、画面を開き直しても読み直さない");
    await flush();
    assertEqual(ctx.lyricsCalls.length, callsBefore, "BG-Y3: 歌詞の読み込みは増えない");
  }
  {
    // 再生中の曲の歌詞が、ほかの画面に使われて消えた
    const ctx = setupEngine({ withLyricsSharing: true, lyricsFor: () => true });
    await startPlaying(ctx);
    ctx.lyricsShare.attached = false;
    ctx.lyricsShare.canLoad = false;
    assertEqual(ctx.engine.refreshLyrics("screen"), false, "BG-Y4: ほかの画面が使っている間は付け直さない");
    assertEqual([ctx.engine.getState().hasLyrics, ctx.lyricsCalls.length], [false, 1], "BG-Y4: 消えた歌詞の欄・押しても何も起きない全画面ボタンを出さない（「歌詞なし」の表示にする）");
    // 試聴が始まって連続再生が止まり、そのあと連続再生の ▶ で再開（試聴が止まって歌詞の表示が空く）
    ctx.engine.yieldToOtherAudio();
    await flush();
    ctx.lyricsShare.canLoad = true;
    ctx.engine.togglePlayPause();
    await flush();
    ctx.lyricsShare.attached = true;
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.PLAYING, "BG-Y5: ▶ で再開できる");
    assertEqual([ctx.lyricsCalls.filter((id) => id === "s1").length, ctx.engine.getState().hasLyrics], [2, true], "BG-Y5: ▶ で再開したとき、消えていた歌詞を付け直す");
  }
  {
    // ふつうの一時停止→再開では、歌詞を読み直さない（表示のちらつき・スクロール位置の巻き戻りを起こさない）
    const ctx = setupEngine({ withLyricsSharing: true, lyricsFor: () => true });
    await startPlaying(ctx);
    ctx.engine.togglePlayPause();
    await flush();
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual(ctx.lyricsCalls, ["s1"], "BG-Y6: ふつうの一時停止→再開では、歌詞を読み直さない");
  }
  {
    // 停止（ミニプレイヤーの×）：ほかの画面の歌詞は消さない／連続再生の歌詞は片付ける
    const other = setupEngine({ withLyricsSharing: true });
    await startPlaying(other);
    other.lyricsShare.attached = false;
    other.engine.stop();
    assertEqual(other.lyricsCalls.includes("destroy"), false, "BG-Y7: 停止しても、ほかの画面で表示中の歌詞は消さない");
    const own = setupEngine({ withLyricsSharing: true });
    await startPlaying(own);
    own.engine.stop();
    assertEqual(own.lyricsCalls.includes("destroy"), true, "BG-Y7: 連続再生の歌詞が付いていれば、停止のときに片付ける（以前と同じ）");
  }
  {
    // 曲の読み込み中に画面を開いても何もしない（読み込みのあとで付く）
    const ctx = setupEngine({ withLyricsSharing: true, lyricsFor: () => true });
    await startPlaying(ctx);
    ctx.store.deferIds.add("s3");
    ctx.engine.jumpToIndex(2);
    assertEqual(ctx.engine.refreshLyrics("screen"), false, "BG-Y8: 曲の読み込み中は、画面を開いても歌詞を付けない（前の曲の歌詞を付けない）");
    ctx.store.release("s3");
    await flush();
    assertEqual([ctx.srcSong(), ctx.lyricsCalls[ctx.lyricsCalls.length - 1]], ["s3", "s3"], "BG-Y8: 読み込みのあとで、その曲の歌詞が付く");
  }
  {
    // 曲が最後まで流れて次の曲へ自動で進むときは、ほかの音声を止める合図を出さない
    // （以前は曲が変わるたびに合図を出し、鳴っていない「歌詞を見る」の全画面・止めてあったカラオケまで閉じていた）
    const ctx = setupEngine();
    await startPlaying(ctx);
    const afterStart = ctx.coordinatorCalls.length;
    ctx.audio.reachEnd();
    await flush();
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.srcSong(), ctx.coordinatorCalls.length], ["s3", afterStart], "BG-Y9: 曲の終わりから次の曲へ自動で進むときは、ほかの音声を止める合図を出さない（鳴っていない画面を閉じない）");
    ctx.engine.goToPrevious();
    await flush();
    assertEqual(ctx.coordinatorCalls.length, afterStart + 1, "BG-Y9: 本人の操作（前の曲・次の曲・▶）で鳴らすときは、今までどおり合図を出す");
    const loopCtx = setupEngine({ strategy: TRACK_SWITCH_STRATEGY.LOOP_WRAP });
    await startPlaying(loopCtx);
    const loopAfterStart = loopCtx.coordinatorCalls.length;
    loopCtx.audio.tick(199.5);
    loopCtx.audio.reachEnd();
    await flush();
    assertEqual([loopCtx.srcSong(), loopCtx.coordinatorCalls.length], ["s2", loopAfterStart], "BG-Y9: 実験的なループ検出で次の曲へ進むときも同じ");
    // 曲を再生できずに飛ばすとき（本人の ▶ から始まった場合もある）は、合図を出す
    const skipCtx = setupEngine();
    await startPlaying(skipCtx);
    skipCtx.store.available.delete("s3"); // 曲3の音源が端末から消えていた
    const beforeSkip = skipCtx.coordinatorCalls.length;
    skipCtx.engine.jumpToIndex(2);
    await flush();
    assertEqual([skipCtx.srcSong(), skipCtx.coordinatorCalls.length], ["s4", beforeSkip + 1], "BG-Y9: 再生できない曲を飛ばして鳴らすときは、合図を出す（ほかの音声と重ならない）");
  }
}

async function runLoadingRaceTests() {
  {
    // 本人が曲3を押して読み込んでいる途中（<audio> にはまだ曲1）に、曲1が最後まで流れ終わった
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.store.deferIds.add("s3");
    ctx.engine.jumpToIndex(2);
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.engine.getState().currentIndex, ctx.store.callsFor("s4")], [2, 0], "BG-RC1: 新しい曲の読み込み中に前の曲が終わっても、さらに次へ進まない（押した曲3を飛ばして曲4にしない）");
    ctx.store.release("s3");
    await flush();
    assertEqual([ctx.srcSong(), ctx.engine.getState().currentIndex, ctx.engine.getState().status], ["s3", 2, PLAYBACK_STATUS.PLAYING], "BG-RC1: 押した曲3が鳴る");
  }
  {
    // ふつうの曲の終わり（読み込み中ではない）は、今までどおり次へ進む
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.reachEnd();
    await flush();
    assertEqual([ctx.srcSong(), ctx.engine.getState().currentIndex], ["s2", 1], "BG-RC2: ふつうの曲の終わりでは、今までどおり次の曲へ進む");
  }
}

// ===== 2026-12-03 夜の追加点検：質問AI のマイク（音声入力）と音楽 =====
// マイクを使うと、OS（iPhone の音声セッション・Android の音声フォーカス）が音楽を止めることがある。
// アプリから見ると「頼んでいない pause の知らせ」と、場合によっては「頼んでいない playing の知らせ」になる。
// ここでは偽の<audio>でその知らせを再現し、アプリが勝手に再開しない・止める／鳴らすを繰り返さない・
// 表示が実際と合うことを確かめる（実機の iPhone・Android で本当にどう止まるかは、実機でしか分からない）。

function countPauseCalls(audio) {
  const counter = { n: 0 };
  const original = audio.pause.bind(audio);
  audio.pause = () => {
    counter.n += 1;
    original();
  };
  return counter;
}

async function runMicInterruptionTests() {
  {
    const ctx = setupEngine();
    await startPlaying(ctx);
    const playCalls = ctx.audio.playCalls.length;
    ctx.audio.externalPause(); // マイクを押した → OS が音楽を止めた
    await flush();
    let state = ctx.engine.getState();
    assertEqual([state.status, state.pauseReason, state.isActive, state.notice?.kind], [PLAYBACK_STATUS.INTERRUPTED, PAUSE_REASON.EXTERNAL, false, "externalPause"], "BG-MIC1: マイクで OS が音楽を止めたら「一時停止中（外部で停止）」・▶ の形になり、案内が出る");
    // マイクを止めて、画面を移る・ロックして解除する・音楽の画面へ戻る
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    ctx.engine.resyncWithElement("pageshow");
    ctx.engine.refreshLyrics("screen");
    ctx.timers.runUpTo(60000);
    await flush();
    state = ctx.engine.getState();
    assertEqual([ctx.audio.playCalls.length, state.status, ctx.audio.paused], [playCalls, PLAYBACK_STATUS.INTERRUPTED, true], "BG-MIC1: マイクのあと・画面の移動・ロック解除でも、アプリは勝手に再開しない（play() を呼ばない）");
    ctx.engine.togglePlayPause();
    await flush();
    assertEqual([ctx.engine.getState().status, ctx.srcSong(), ctx.audio.playCalls.length], [PLAYBACK_STATUS.PLAYING, "s1", playCalls + 1], "BG-MIC1: ▶ を押せば、同じ曲の続きから再開できる（1回押すだけ）");
  }
  {
    // OS が自分で音楽を再開した（Android で音声フォーカスが戻った など）
    const ctx = setupEngine();
    await startPlaying(ctx);
    const playCalls = ctx.audio.playCalls.length;
    const stopOthers = ctx.coordinatorCalls.length;
    ctx.audio.externalPause();
    await flush();
    ctx.audio.externalPlay();
    await flush();
    const state = ctx.engine.getState();
    assertEqual([state.status, state.notice, ctx.audio.playCalls.length], [PLAYBACK_STATUS.PLAYING, null, playCalls], "BG-MIC2: OS が自分で再開したときは、実際に合わせて「再生中」（アプリは play() を呼んでいない）・案内は消える");
    assertEqual(ctx.coordinatorCalls.length, stopOthers + 1, "BG-MIC2: そのときアプリ内のほかの音声は止める（二重に鳴らさない）");
  }
  {
    // 止める・鳴らすが短い間に何度も来ても、アプリは play()／pause() を呼ばない（繰り返しの原因にならない）
    const ctx = setupEngine();
    await startPlaying(ctx);
    const playCalls = ctx.audio.playCalls.length;
    const pauses = countPauseCalls(ctx.audio);
    for (let i = 0; i < 5; i++) {
      ctx.audio.externalPause();
      await flush();
      ctx.audio.externalPlay();
      await flush();
    }
    ctx.audio.externalPause();
    await flush();
    assertEqual([ctx.audio.playCalls.length, pauses.n], [playCalls, 0], "BG-MIC3: 外からの停止・再開が何度来ても、アプリ自身は play()・pause() を呼ばない（止める・鳴らすの繰り返しを起こさない）");
    assertEqual(ctx.engine.getState().status, PLAYBACK_STATUS.INTERRUPTED, "BG-MIC3: 表示は最後の実際の状態（止まっている）と同じ");
  }
  {
    // 本人が止めた音楽は、マイク・ロック解除・画面の出入りのあとも勝手に再開しない
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.engine.togglePlayPause();
    await flush();
    const playCalls = ctx.audio.playCalls.length;
    ctx.audio.externalPause();
    await flush();
    ctx.setVisibility("hidden");
    ctx.engine.handleVisibilityChange("hidden");
    ctx.setVisibility("visible");
    ctx.engine.handleVisibilityChange("visible");
    ctx.engine.resyncWithElement("resume");
    ctx.timers.runUpTo(60000);
    await flush();
    const state = ctx.engine.getState();
    assertEqual([state.status, state.pauseReason, ctx.audio.playCalls.length], [PLAYBACK_STATUS.PAUSED, PAUSE_REASON.USER, playCalls], "BG-MIC4: 本人が一時停止した音楽は、マイクの前後・ロック解除・画面の出入りで勝手に再開しない");
  }
  {
    // 再生を頼んだ直後（まだ鳴り始めていない）にマイクで止められた
    const aborted = setupEngine();
    aborted.audio.playMode = "pending";
    await startPlaying(aborted);
    aborted.audio.paused = true;
    aborted.audio.rejectPending("AbortError"); // OS が止めた → 頼んでいた play() は中断で終わる
    aborted.audio.dispatch("pause");
    aborted.timers.runUpTo(60000);
    await flush();
    assertEqual([aborted.engine.getState().status, aborted.audio.playCalls.length], [PLAYBACK_STATUS.INTERRUPTED, 1], "BG-MIC5: 再生の開始中にマイクで止められても「外部で停止」にし、play() をやり直さない");
    const blocked = setupEngine();
    blocked.audio.playMode = "pending";
    await startPlaying(blocked);
    blocked.audio.rejectPlay(undefined, "NotAllowedError"); // マイクを使っている間は再生を許されない端末
    blocked.timers.runUpTo(60000);
    await flush();
    const state = blocked.engine.getState();
    assertEqual([state.status, state.pauseReason, state.currentIndex, blocked.audio.playCalls.length], [PLAYBACK_STATUS.PAUSED, PAUSE_REASON.PLAY_BLOCKED, 0, 1], "BG-MIC5: 再生を許されなかったときは ▶ を待つ（次の曲へ進まない・何度も試さない）");
  }
  {
    // マイクで止まっている間に、ミニプレイヤーの表示に使う状態も「止まっている」になる
    const ctx = setupEngine();
    await startPlaying(ctx);
    ctx.audio.externalPause();
    await flush();
    const state = ctx.engine.getState();
    assertEqual([state.hasQueue, state.isActive, state.currentIndex], [true, false, 0], "BG-MIC6: 止まっている間もキューは残り（ミニプレイヤーは出たまま）、▶ の形・同じ曲のまま");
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
  await runLoopWrapRiskTests();
  await runNoAutoResumeTests();
  await runPlatformMatrixTests();
  runStopAnalysisTests();
  await runEngineStopAnalysisTests();
  runStopCauseTests();
  await runEngineStopCauseTests();
  await runLyricsSharingTests();
  await runLoadingRaceTests();
  await runMicInterruptionTests();
}
