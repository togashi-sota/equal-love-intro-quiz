// 連続再生（音楽プレイヤー）の「再生の中身」を担当するファイル（2026-12-03新設・
// 音楽のバックグラウンド再生の改善。それまで js/continuousPlay.js の中にあった処理を、
// テストできる形に分けて作り直した）。
//
// 【このファイルがすること】
// - 再生キュー（曲の並び）・今の位置・リピート・シャッフルの管理（以前と同じ決まり）
// - <audio>要素への「再生して」「止めて」の指示と、要素から届く知らせ（playing・pause・ended など）を
//   見て、「アプリが思っている状態」と「実際に鳴っているか」を一致させること
// - 次の曲の音源を前もって1曲だけ用意しておき（先読み）、曲の切り替えをすぐ（待ち時間なしで）行うこと
// - 何が起きたかを診断ログへ記録すること（log に渡す。記録先は js/continuousPlay.js が決める）
//
// 【このファイルがしないこと】
// - 画面の組み立て（js/continuousPlayScreen.js・js/miniPlayer.js）
// - ロック画面・通知欄との連携（js/mediaSessionBridge.js）
// - document・IndexedDB・URL などへ直接さわること（すべて createContinuousPlayEngine() の引数で受け取る）。
//   こうしておくと、テストでは偽の<audio>要素・偽の音源置き場を渡して、iPhone や Android の
//   いろいろな状況（再生が拒否された・途中で止められた・読み込みが遅い など）を再現できる。
//   ※偽物での成功は、実機での成功と同じではない（DEVICE_CHECKLIST.md の手順で実機を確かめる）。
//
// 【再生の状態】
//   idle        : まだ何も選んでいない（起動直後・停止ボタンのあと）
//   loading     : 曲を読み込み中、または「再生して」と頼んだがまだ鳴り始めていない
//   playing     : 実際に鳴っている（<audio>要素が playing を知らせた、または play() が成功した）
//   paused      : 一時停止中（本人の操作・アプリ内のほかの音声・ブラウザの制限）
//   interrupted : アプリの外で止められた（通話・ほかのアプリの音声・イヤホンの抜き差し・ロック画面の標準ボタンなど）
//   finished    : リピートなしでキューの最後まで再生した
//   empty       : 再生元に曲が無い・音源のある曲が1曲も無い
//   error       : 曲を再生できず、続けられなかった
// 「再生を頼んだ（loading）」と「実際に鳴り始めた（playing）」を分けているのが、以前との大きな違い。

import { shuffleSongs, planPlaybackQueue } from "./continuousPlayQueuePlan.js";
import { quoteTitle } from "./titleQuote.js"; // 【v448】「」付きの曲名を二重に囲まない

export const PLAYBACK_STATUS = Object.freeze({
  IDLE: "idle",
  LOADING: "loading",
  PLAYING: "playing",
  PAUSED: "paused",
  INTERRUPTED: "interrupted",
  FINISHED: "finished",
  EMPTY: "empty",
  ERROR: "error",
});

// なぜ止まっているか（画面の案内・ロック画面の表示・診断ログに使う）。
export const PAUSE_REASON = Object.freeze({
  USER: "user", // 本人が一時停止した（アプリのボタン・ロック画面や通知欄のボタン）
  CONFLICT: "conflict", // アプリ内のほかの音声（クイズ・試聴など）が始まった
  EXTERNAL: "external", // アプリの外で止められた（通話・ほかのアプリ・イヤホン・OS）
  PLAY_BLOCKED: "play-blocked", // ブラウザが再生を許可しなかった（もう一度 ▶ を押す必要がある）
  LOAD_FAILED: "load-failed", // 音源が見つからない・読み込めない
  UNKNOWN: "unknown", // 原因が分からない
});

// 曲の切り替え方（js/audioPlatform.js の chooseTrackSwitchStrategy() が決める）。
// - ended     : 【標準・すべての端末の既定】曲の終わり（ended の知らせ）で、先読みしておいた次の曲へ
//               待たずに切り替える。
// - loop-wrap : 【実験的・既定では使わない】曲を「ループ再生」の設定で流し、終わりから先頭へ戻った瞬間を
//               見つけて次の曲へ。iPhone・iPad で、画面ロック中に曲が終わると次の曲を始められない
//               （と報告されている）問題への対策候補。実機で効果が確かめられるまでは、開発者向けの
//               診断画面から本人が選んだときだけ使う（2026-12-03 夕方の総合レビューで既定を無効に変更）。
//               危険（曲の頭が一瞬聞こえる・短い曲・リピートとの組み合わせ）は DESIGN.md と
//               tests/backgroundAudio.test.js の「実験的なループ検出の危険」で確かめている。
export const TRACK_SWITCH_STRATEGY = Object.freeze({ ENDED: "ended", LOOP_WRAP: "loop-wrap" });

// 診断ログの「種類」（記録を機械的に読み分けるための短い英字。js/musicStopAnalysis.js が
// 「止まった場面の候補」を作るときに使う。画面には出さない）。
export const MUSIC_LOG_CODE = Object.freeze({
  BOOT: "boot",
  PREVIOUS_SESSION_CUT: "prev-cut",
  MARKER: "marker",
  VISIBILITY: "vis",
  PAGEHIDE: "pagehide",
  PAGESHOW: "pageshow",
  FREEZE: "freeze",
  PAGE_RESUME: "page-resume",
  QUEUE: "queue",
  LOAD_START: "load-start",
  LOAD_END: "load-end",
  PREFETCH: "prefetch",
  PLAY_CALL: "play-call",
  PLAY_OK: "play-ok",
  PLAY_FAIL: "play-fail",
  PLAY_FAIL_STALE: "play-fail-stale",
  PLAYING: "playing",
  SWITCH_DONE: "switch-done",
  START_SLOW: "start-slow",
  START_SLOW_NOTICE: "start-slow-notice",
  INTERRUPTED: "interrupted",
  RESUMED_EXTERNALLY: "resumed-externally",
  RESYNC_PLAYING: "resync-playing",
  TRACK_END: "track-end",
  TRACK_FAIL: "track-fail",
  FINISHED: "finished",
  PAUSE: "pause",
  YIELD: "yield",
  STOP: "stop",
  SEEK: "seek",
  STRATEGY: "strategy",
  MEDIA_SESSION: "media-session",
  ELEMENT: "el",
  ENGINE_ERROR: "engine-error", // アプリ（このファイルの通知先など）の処理で起きたエラー（原因の分類 A に使う）
  OTHER: "other",
});

// 調整用の数値（意味を名前で分かるようにまとめておく）。
export const ENGINE_TIMING = Object.freeze({
  SLOW_START_LOG_MS: 4000, // play() が決着しないまま、この時間たったら記録する
  SLOW_START_NOTICE_MS: 8000, // さらにこの時間たっても鳴らなければ、画面に案内を出す
  WRAP_TAIL_SEC: 2.0, // 「曲の終わり付近」とみなす範囲（最後の何秒か）
  WRAP_HEAD_SEC: 1.5, // 「曲の先頭付近」とみなす範囲（最初の何秒か）
  USER_SEEK_GRACE_MS: 1500, // 本人が操作した直後の「先頭へ戻る」は、曲の切り替えと見なさない
  MAX_CONSECUTIVE_FAILURES: 3, // 続けてこの曲数だけ再生できなければ、自動で進むのをやめる
  END_EPSILON_SEC: 0.25, // 「曲の最後にいる」とみなす誤差
  // 実験的なループ検出を使う曲の長さの下限。これより短い曲・長さが分からない曲は、ループにせず標準の切り替えにする
  // （短い曲では「終わり付近」と「先頭付近」が近すぎて、本人のシークや一時的な位置の揺れを曲の終わりと取り違えるため）。
  LOOP_WRAP_MIN_DURATION_SEC: 10,
});

// 画面に出す案内文（技術的な言葉を使わず、次に何をすればよいかを書く）。
export const NOTICE_TEXT = Object.freeze({
  playBlocked: "ブラウザの制限で、再生を始めるには ▶ を押す操作が必要です。",
  externalPause: "ほかのアプリの音声・通話・イヤホンの操作などで一時停止しました。▶ で再開できます。",
  conflict: "ほかの音声（クイズ・試聴など）を鳴らすため一時停止しました。▶ で再開できます。",
  slowStart: "再生の開始に時間がかかっています。止まったままのときは ▶ をもう一度押してください。",
  missingAudio: "この曲の音源が端末に見つかりません。ホームの「データを追加・更新」から追加してください。",
  trackFailed: "この曲を再生できませんでした。▶ でもう一度試すか、次の曲へ進んでください。",
  stoppedAfterFailures: "続けて再生できない曲があったため、再生を止めました。音源を読み込み直すと直ることがあります。",
  unknownStartFailure: "再生を開始できませんでした（原因は分かりません）。▶ でもう一度試せます。",
  detectedStopOnReturn: "アプリを見ていない間に再生が止まっていました（OS やほかのアプリによる停止と考えられます）。▶ で再開できます。",
});

export function skippedTrackNoticeText(title) {
  return `${quoteTitle(title)}を再生できなかったため、次の曲へ進みました。`;
}

// キュー（再生中・一時停止中など）があるとみなす状態。画面の表示・ミニプレイヤーの表示に使う。
const HAS_QUEUE_STATUSES = new Set([
  PLAYBACK_STATUS.LOADING,
  PLAYBACK_STATUS.PLAYING,
  PLAYBACK_STATUS.PAUSED,
  PLAYBACK_STATUS.INTERRUPTED,
  PLAYBACK_STATUS.FINISHED,
  PLAYBACK_STATUS.ERROR,
]);

// 前の曲が最後まで流れて、次の曲へ自動で進むときの origin（advanceAfterNaturalEnd が渡す via と同じ）。
// 失敗した曲を飛ばしたとき（skip-after-failure）は含めない：本人の ▶ から始まった場合もあるため、合図を出す。
const NATURAL_ADVANCE_ORIGINS = new Set([TRACK_SWITCH_STRATEGY.ENDED, TRACK_SWITCH_STRATEGY.LOOP_WRAP]);

function roundOne(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

// 全体リピートで1周し終えたときの再シャッフル。可能な範囲で、直前に流れ終えた曲と
// 次の1曲目が同じにならないようにする（2曲以上あるときだけ意味のある調整。以前と同じ決まり）。
export function reshuffleAvoidingRepeatBoundary(songs, lastSongId, shuffle = shuffleSongs) {
  const reshuffled = shuffle(songs);
  if (reshuffled.length > 1 && reshuffled[0].id === lastSongId) {
    [reshuffled[0], reshuffled[1]] = [reshuffled[1], reshuffled[0]];
  }
  return reshuffled;
}

export function createContinuousPlayEngine(options) {
  const {
    audioElement: audio,
    getAudioBlob,
    getImportedSongIds,
    loadLyrics = async () => false,
    destroyLyrics = () => {},
    notifyPlaybackStarting = () => {},
    createObjectUrl = (blob) => URL.createObjectURL(blob),
    revokeObjectUrl = (url) => URL.revokeObjectURL(url),
    trackSwitchStrategy = TRACK_SWITCH_STRATEGY.ENDED,
    log = () => {},
    now = () => Date.now(),
    setTimer = (callback, ms) => setTimeout(callback, ms),
    clearTimer = (id) => clearTimeout(id),
    getVisibilityState = () => (typeof document !== "undefined" ? document.visibilityState : "visible"),
    getLastUserGestureAt = () => -Infinity,
    shuffle = shuffleSongs,
    planQueue = planPlaybackQueue,
    // 【2026-12-03 夜・点検で追加】歌詞の同期表示（js/lyricsSync.js）は、アプリ全体で1つしか同時に使えない。
    // - shouldLoadLyricsNow：今、連続再生の歌詞を付けてよいか（ほかの画面〈収録曲一覧の「歌詞を見る」など〉が
    //   使っている間は、連続再生の画面が出ていなければ横取りしない）
    // - isLyricsAttached：連続再生の歌詞が、今も連続再生の欄に付いているか（ほかの画面に使われたら false）
    // 既定（テストなど）では「いつでも付けてよい・付いたまま」＝以前と同じ動き。
    shouldLoadLyricsNow = () => true,
    isLyricsAttached = () => true,
  } = options;

  // ---- 画面に見せる状態 ----
  let status = PLAYBACK_STATUS.IDLE;
  let pauseReason = null;
  let notice = null; // { kind, text } | null
  let queue = [];
  let currentIndex = -1;
  let source = "all";
  let playlistId = null;
  let shuffleEnabled = false;
  let repeatMode = "none"; // "none" | "all" | "one"
  let unavailableCount = 0;
  let errorMessage = "";
  let hasLyrics = false;
  let isBuffering = false;
  // アプリ内のほかの音声に場所をゆずったか（ゆずっている間は、ロック画面の表示も外す）
  let yieldedToOtherAudio = false;
  let strategy = trackSwitchStrategy;

  // ---- 内部の管理用 ----
  // 「最新の意図」の番号。曲の読み込み・一時停止・停止・ほかの音声への譲り渡しのたびに増える。
  // 非同期の処理（音源の読み込み・play()）は、始めたときの番号と今の番号が違えば、結果を捨てる
  // （曲Aの読み込み中に曲Bへ移ったら、あとから曲Aが届いても曲Bを止めない・上書きしない）。
  let requestToken = 0;
  // 曲を読み込もうとした回数の通し番号（歌詞の取得結果・失敗の二重処理を防ぐために使う）。
  let attemptSerial = 0;
  let srcAttemptSerial = 0; // 今 <audio> に入っている音源を入れたときの attemptSerial
  let currentObjectUrl = null;
  let srcSongId = null; // 今 <audio> に入っている曲の id
  let intendedPlaying = false; // アプリとして「鳴っていてほしい」か
  let startTimerIds = [];
  let consecutiveFailureCount = 0;
  let lastObservedTime = 0;
  let lastUserSeekAt = -Infinity;
  let prefetched = null; // { songId, blob }（先読みは次の1曲だけ）
  let prefetchInFlightSongId = null;
  let prefetchGeneration = 0;
  let upcomingWrapQueue = null; // 全体リピート＋シャッフルで、1周したあとに使う並び（先読みのために前もって決める）
  let pendingSwitch = null; // 曲の終わりから次の曲が鳴り始めるまでを測るための { since, via }
  // 今の曲の歌詞を、まだ付けていない（ほかの画面が歌詞の表示を使っていたので、あとで付ける）
  let lyricsPending = false;
  const listeners = new Set();

  // ---- 状態の読み出し・通知 ----

  function currentSongOrNull() {
    return currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  }

  // 「次に流れる曲」のキュー内での位置（以前と同じ決まり。画面の「次に再生」・キュー画面の強調に使う）。
  function resolveNextIndex() {
    if (currentIndex < 0 || queue.length === 0) return -1;
    if (repeatMode === "one") return currentIndex;
    if (currentIndex < queue.length - 1) return currentIndex + 1;
    if (repeatMode === "all") return 0;
    return -1;
  }

  // 今の曲が「最後まで流れたら」次にどの並びの何番目へ進むか。無ければ null。
  // 全体リピート＋シャッフルで最後の曲のときは、混ぜ直した並びをここで1回だけ作って覚えておく
  // （先読みする曲と、実際に次に流れる曲を必ず一致させるため）。
  function peekNextAfterNaturalEnd() {
    if (currentIndex < 0 || queue.length === 0) return null;
    if (repeatMode === "one") return { queue, index: currentIndex };
    if (currentIndex < queue.length - 1) return { queue, index: currentIndex + 1 };
    if (repeatMode === "all") {
      if (shuffleEnabled) {
        if (!upcomingWrapQueue) upcomingWrapQueue = reshuffleAvoidingRepeatBoundary(queue, queue[currentIndex].id, shuffle);
        return { queue: upcomingWrapQueue, index: 0 };
      }
      return { queue, index: 0 };
    }
    return null;
  }

  function getState() {
    const currentSong = currentSongOrNull();
    const upcoming = peekNextAfterNaturalEnd();
    return {
      status,
      pauseReason,
      notice,
      isBuffering,
      yieldedToOtherAudio,
      source,
      playlistId,
      shuffle: shuffleEnabled,
      repeatMode,
      unavailableCount,
      errorMessage,
      queue,
      queueLength: queue.length,
      currentIndex,
      currentSong,
      nextIndex: resolveNextIndex(),
      nextSong: upcoming ? (upcoming.queue[upcoming.index] ?? null) : null,
      canGoPrevious: currentIndex > 0,
      canGoNext: currentIndex >= 0 && currentIndex < queue.length - 1,
      hasLyrics,
      hasQueue: HAS_QUEUE_STATUSES.has(status),
      isActive: status === PLAYBACK_STATUS.PLAYING || status === PLAYBACK_STATUS.LOADING,
      trackSwitchStrategy: strategy,
    };
  }

  function notify() {
    applyLoopAttribute();
    const state = getState();
    listeners.forEach((listener) => {
      try {
        listener(state);
      } catch (error) {
        log("状態の通知先でエラー（再生は続ける）", { name: error?.name, message: error?.message }, MUSIC_LOG_CODE.ENGINE_ERROR);
      }
    });
  }

  function onStateChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  // 診断ログ用の、<audio>要素の今の様子（音源の中身・URL は入れない）。
  function snapshot() {
    return {
      status,
      paused: audio.paused,
      ended: audio.ended,
      loop: audio.loop,
      t: roundOne(audio.currentTime),
      d: roundOne(audio.duration),
      rs: audio.readyState,
      ns: audio.networkState,
      err: audio.error?.code ?? null,
      vis: getVisibilityState(),
    };
  }

  // 記録用：画面が見えているかだけ（snapshot より短い）
  function visibilityOnly() {
    return { vis: getVisibilityState() };
  }

  function isOurSrcLoaded() {
    return currentObjectUrl !== null && audio.src === currentObjectUrl;
  }

  // 次の曲（または同じ位置の曲の読み直し）の音源を読み込んでいる途中で、<audio>にはまだ前の曲が入っているか。
  // この間に前の曲から届く「曲の終わり」は、もう今の曲の終わりではない（2026-12-03 夜の点検で追加）。
  function isAnotherTrackLoading() {
    return srcAttemptSerial !== attemptSerial;
  }

  function isAtEnd() {
    const duration = audio.duration;
    return Number.isFinite(duration) && duration > 0 && audio.currentTime >= duration - ENGINE_TIMING.END_EPSILON_SEC;
  }

  // 実験的なループ検出を、今の曲に使ってよいか（曲の長さが分かっていて、十分に長いときだけ）。
  function isLoopWrapEligibleDuration() {
    const duration = audio.duration;
    return Number.isFinite(duration) && duration >= ENGINE_TIMING.LOOP_WRAP_MIN_DURATION_SEC;
  }

  // ループ再生の設定を、今の状況に合わせる。
  // - 1曲リピート：どの端末でもループ再生（曲の終わりで止まらず、そのまま頭から流れる）
  // - 実験的なループ検出：次の曲があり、曲の長さが分かって十分長いときだけループ再生にし、先頭へ戻った瞬間に次の曲へ
  //   （曲の長さが分かるまで〈読み込み直後〉はループにしない。loadedmetadata・durationchange で決め直す）
  // - 標準・リピートなしの最後の曲：ループしない（普通に終わる）
  function applyLoopAttribute() {
    const hasNext = peekNextAfterNaturalEnd() !== null;
    const useLoopWrap = strategy === TRACK_SWITCH_STRATEGY.LOOP_WRAP && hasNext && isLoopWrapEligibleDuration();
    const shouldLoop = currentIndex >= 0 && (repeatMode === "one" || useLoopWrap);
    if (audio.loop !== shouldLoop) {
      try {
        audio.loop = shouldLoop;
      } catch {
        // ループの設定ができない古いブラウザでも、ended での切り替えが代わりに働く
      }
    }
  }

  // ---- 時間のかかる再生開始の見張り（曲ごとに2回だけ。頻繁なタイマーは使わない） ----

  function clearStartTimers() {
    startTimerIds.forEach((id) => clearTimer(id));
    startTimerIds = [];
  }

  function scheduleStartWatch(token) {
    clearStartTimers();
    startTimerIds.push(
      setTimer(() => {
        if (token !== requestToken || status !== PLAYBACK_STATUS.LOADING) return;
        log("再生の開始がまだ終わらない（長時間未完了）", { waitedMs: ENGINE_TIMING.SLOW_START_LOG_MS, ...snapshot() }, MUSIC_LOG_CODE.START_SLOW);
      }, ENGINE_TIMING.SLOW_START_LOG_MS),
      setTimer(() => {
        if (token !== requestToken || status !== PLAYBACK_STATUS.LOADING) return;
        log("再生の開始が長く終わらないため、画面に案内を出す", { waitedMs: ENGINE_TIMING.SLOW_START_NOTICE_MS, song: currentSongOrNull()?.title ?? null, ...snapshot() }, MUSIC_LOG_CODE.START_SLOW_NOTICE);
        notice = { kind: "slowStart", text: NOTICE_TEXT.slowStart };
        notify();
      }, ENGINE_TIMING.SLOW_START_NOTICE_MS),
    );
  }

  // ---- 先読み（次の1曲の音源だけを、前もって取り出しておく） ----
  // IndexedDB から取り出した Blob は、多くのブラウザで「端末内のファイルへの参照」で、
  // 音源のデータ全体をメモリーに読み込むわけではない（ここでは .arrayBuffer() などで中身を読まない）。
  // それでもメモリーを使いすぎないよう、持つのは「次の1曲」だけにする。

  function dropPrefetch() {
    prefetched = null;
    prefetchInFlightSongId = null;
    prefetchGeneration += 1;
  }

  function takePrefetchedBlob(songId) {
    if (prefetched && prefetched.songId === songId) {
      const blob = prefetched.blob;
      prefetched = null;
      return blob;
    }
    return null;
  }

  function schedulePrefetch() {
    const upcoming = peekNextAfterNaturalEnd();
    if (!upcoming) return;
    const song = upcoming.queue[upcoming.index];
    if (!song || song.id === srcSongId) return; // 1曲リピート・同じ曲は先読み不要
    if (prefetched?.songId === song.id || prefetchInFlightSongId === song.id) return;
    prefetched = null;
    prefetchGeneration += 1;
    const generation = prefetchGeneration;
    prefetchInFlightSongId = song.id;
    const startedAt = now();
    Promise.resolve()
      .then(() => getAudioBlob(song.id))
      .then(
        (blob) => {
          if (generation !== prefetchGeneration) return;
          prefetchInFlightSongId = null;
          prefetched = blob ? { songId: song.id, blob } : null;
          log("次の曲を先読みした", { song: song.title, found: Boolean(blob), ms: now() - startedAt }, MUSIC_LOG_CODE.PREFETCH);
        },
        (error) => {
          if (generation !== prefetchGeneration) return;
          prefetchInFlightSongId = null;
          log("次の曲の先読みに失敗（切り替えのときに読み直す）", { song: song.title, name: error?.name }, MUSIC_LOG_CODE.PREFETCH);
        },
      );
  }

  // ---- 曲の読み込みと再生 ----

  async function loadAndPlayTrack(index, { origin, keepNotice = false } = {}) {
    const token = ++requestToken;
    attemptSerial += 1;
    const attempt = attemptSerial;
    clearStartTimers();
    currentIndex = index;
    upcomingWrapQueue = null;
    const song = queue[index];
    status = PLAYBACK_STATUS.LOADING;
    pauseReason = null;
    isBuffering = false;
    yieldedToOtherAudio = false;
    hasLyrics = false; // 歌詞の取得結果が届くまでは「歌詞なし」扱い（前の曲の歌詞が一瞬残るのを防ぐ）
    if (!keepNotice) notice = null;
    intendedPlaying = true;
    notify();

    // 先読み済みなら、待たずにその場で切り替える（画面ロック中でも、待ち時間を作らないため）。
    let blob = takePrefetchedBlob(song.id);
    if (blob) {
      log("先読みしておいた音源で切り替える", { song: song.title, origin, prefetched: true, ...visibilityOnly() }, MUSIC_LOG_CODE.LOAD_START);
    } else {
      const startedAt = now();
      log("音源の読み込み開始", { song: song.title, origin, prefetched: false, ...visibilityOnly() }, MUSIC_LOG_CODE.LOAD_START);
      try {
        blob = await getAudioBlob(song.id);
      } catch (error) {
        // IndexedDB 自体の失敗も、止まらずに「再生できなかった曲」として扱う（2026-09-07 の修正と同じ考え方）
        log("音源の読み込みでエラー", { song: song.title, name: error?.name, message: error?.message }, MUSIC_LOG_CODE.LOAD_END);
        blob = null;
      }
      if (token !== requestToken) {
        log("古い読み込みの結果なので使わない", { song: song.title }, MUSIC_LOG_CODE.LOAD_END);
        return;
      }
      log("音源の読み込み終了", { song: song.title, found: Boolean(blob), ms: now() - startedAt }, MUSIC_LOG_CODE.LOAD_END);
    }

    if (!blob) {
      handleTrackFailure(attempt, song, "missing-audio");
      return;
    }
    startTrackWithBlob(token, attempt, song, blob, origin);
  }

  function startTrackWithBlob(token, attempt, song, blob, origin) {
    // 鳴らす直前に、クイズ・試聴などアプリ内のほかの音声を止める（js/playbackCoordinator.js）。
    // ただし、前の曲が最後まで流れて次の曲へ自動で進むとき（ended・loop-wrap）は合図を出さない
    // （2026-12-03 夜の点検で変更）。そのときは直前まで連続再生が鳴っていた＝ほかの音声は鳴っていない
    // （ほかの音声が始まれば、連続再生はその時点で一時停止している）。以前は曲が変わるたびに合図を出していたため、
    // 収録曲一覧の「歌詞を見る」（全画面）・止めてあったカラオケなど、鳴っていない画面まで閉じたり巻き戻したりしていた。
    if (!NATURAL_ADVANCE_ORIGINS.has(origin)) notifyPlaybackStarting();
    if (token !== requestToken) return;
    const previousUrl = currentObjectUrl;
    currentObjectUrl = createObjectUrl(blob);
    srcSongId = song.id;
    srcAttemptSerial = attempt;
    lastObservedTime = 0;
    audio.src = currentObjectUrl;
    // 新しい曲の長さはまだ分からない（NaN）ので、ここでは1曲リピートのループだけが付く。
    // 実験的なループ検出を使うかは、長さが分かったとき（loadedmetadata・durationchange）に決める。
    applyLoopAttribute();
    // 前の曲の URL は、src を新しい URL に切り替えた「あと」で解放する
    // （今 src に入っている URL を先に解放すると、iPhone で <audio> がエラー状態になることがある：js/audio.js と同じ教訓）。
    if (previousUrl) revokeObjectUrl(previousUrl);
    requestPlay(token, origin);
    attachLyricsForTrack(attempt, song);
  }

  // 新しい曲の歌詞を付ける。ほかの画面が歌詞の表示を使っている間（連続再生の画面は出ていない）は横取りせず、
  // 連続再生の画面を開いたとき・▶ で再開したとき（refreshLyrics）に付ける（2026-12-03 夜の点検で追加）。
  function attachLyricsForTrack(attempt, song) {
    if (shouldLoadLyricsNow()) {
      lyricsPending = false;
      loadLyricsFor(attempt, song);
      return;
    }
    lyricsPending = true;
    log("ほかの画面が歌詞の表示を使っているため、歌詞はあとで付ける", { song: song.title }, MUSIC_LOG_CODE.OTHER);
  }

  // 連続再生の画面を開いたとき・▶ で再開したときに呼ぶ。歌詞をまだ付けていない、またはほかの画面に
  // 使われて消えていたら、付け直す。付けられない間は「歌詞なし」の表示にする（空の欄・押しても何も起きない
  // 全画面ボタンを出さない）。曲の読み込み中は何もしない（読み込みのあとで付く）。
  function refreshLyrics(trigger = "app") {
    const song = currentSongOrNull();
    if (!song || srcSongId !== song.id || isAnotherTrackLoading()) return false;
    const detached = hasLyrics && !isLyricsAttached();
    if (!lyricsPending && !detached) return false;
    if (detached) {
      hasLyrics = false;
      lyricsPending = true;
      notify();
    }
    if (!shouldLoadLyricsNow()) return false;
    log("歌詞の表示を付け直す", { trigger, detached, song: song.title }, MUSIC_LOG_CODE.OTHER);
    lyricsPending = false;
    loadLyricsFor(attemptSerial, song);
    return true;
  }

  function loadLyricsFor(attempt, song) {
    Promise.resolve()
      .then(() => loadLyrics(song.id))
      .then(
        (found) => {
          if (attempt !== attemptSerial) return; // その間に曲が切り替わっていたら無視
          hasLyrics = Boolean(found);
          notify();
        },
        () => {
          if (attempt !== attemptSerial) return;
          hasLyrics = false;
          notify();
        },
      );
  }

  // play() を呼び、その結果（成功・失敗・長時間未完了）を見張る。
  function requestPlay(token, origin) {
    intendedPlaying = true;
    log("play() を呼ぶ", { origin, song: currentSongOrNull()?.title ?? null, ...snapshot() }, MUSIC_LOG_CODE.PLAY_CALL);
    let playResult;
    try {
      playResult = audio.play();
    } catch (error) {
      handlePlayRejected(token, error);
      return;
    }
    scheduleStartWatch(token);
    // 古いブラウザでは play() が Promise を返さない。その場合は playing の知らせだけで判断する。
    if (!playResult || typeof playResult.then !== "function") return;
    playResult.then(
      () => {
        if (token !== requestToken) return;
        log("play() 成功", { origin }, MUSIC_LOG_CODE.PLAY_OK);
        markPlaying(token, "play-promise");
      },
      (error) => handlePlayRejected(token, error),
    );
  }

  function markPlaying(token, via) {
    if (token !== requestToken || !intendedPlaying) return;
    clearStartTimers();
    const wasPlaying = status === PLAYBACK_STATUS.PLAYING;
    const clearsNotice = notice !== null && notice.kind !== "skippedTrack";
    const changed = !wasPlaying || isBuffering || clearsNotice || pauseReason !== null;
    status = PLAYBACK_STATUS.PLAYING;
    pauseReason = null;
    isBuffering = false;
    consecutiveFailureCount = 0;
    if (clearsNotice) notice = null;
    if (!wasPlaying) log("再生中になった", { via, song: currentSongOrNull()?.title ?? null, ...visibilityOnly() }, MUSIC_LOG_CODE.PLAYING);
    if (pendingSwitch) {
      // 曲の終わりから、次の曲が実際に鳴り始めるまでの時間（標準と実験的な方式を、実機の記録で比べるため）
      log("次の曲が鳴り始めるまでの時間", { gapMs: now() - pendingSwitch.since, via: pendingSwitch.via, ...visibilityOnly() }, MUSIC_LOG_CODE.SWITCH_DONE);
      pendingSwitch = null;
    }
    if (changed) notify();
    schedulePrefetch();
  }

  function handlePlayRejected(token, error) {
    const name = error?.name ?? "Error";
    if (token !== requestToken) {
      log("古い play() の失敗なので無視する", { name }, MUSIC_LOG_CODE.PLAY_FAIL_STALE);
      return;
    }
    if (!intendedPlaying) {
      // その間に一時停止された（AbortError など）。止めたのは本人・アプリなので、止まった候補には数えない
      log("play() 失敗（その前に一時停止されていた）", { name }, MUSIC_LOG_CODE.PLAY_FAIL_STALE);
      return;
    }
    log("play() 失敗", { name, message: error?.message, song: currentSongOrNull()?.title ?? null, ...snapshot() }, MUSIC_LOG_CODE.PLAY_FAIL);
    if (name === "AbortError") {
      // 同じ曲のまま中断された。実際に止まっているなら、アプリの外からの停止として扱う。
      if (audio.paused) setInterrupted("play-aborted", NOTICE_TEXT.externalPause, "externalPause");
      return;
    }
    if (name === "NotAllowedError") {
      // ブラウザの自動再生の制限。次の曲へ勝手に進んだり、何度も試したりはしない（本人の操作を待つ）。
      intendedPlaying = false;
      clearStartTimers();
      status = PLAYBACK_STATUS.PAUSED;
      pauseReason = PAUSE_REASON.PLAY_BLOCKED;
      notice = { kind: "playBlocked", text: NOTICE_TEXT.playBlocked };
      notify();
      return;
    }
    if (name === "NotSupportedError") {
      handleTrackFailure(srcAttemptSerial, currentSongOrNull(), "not-supported", { name });
      return;
    }
    intendedPlaying = false;
    clearStartTimers();
    status = PLAYBACK_STATUS.PAUSED;
    pauseReason = PAUSE_REASON.UNKNOWN;
    notice = { kind: "unknownStartFailure", text: NOTICE_TEXT.unknownStartFailure };
    notify();
  }

  function setInterrupted(cause, text, kind) {
    intendedPlaying = false;
    clearStartTimers();
    status = PLAYBACK_STATUS.INTERRUPTED;
    pauseReason = PAUSE_REASON.EXTERNAL;
    isBuffering = false;
    notice = { kind, text };
    pendingSwitch = null;
    log("アプリの外で止められたと判断", { cause, song: currentSongOrNull()?.title ?? null, ...snapshot() }, MUSIC_LOG_CODE.INTERRUPTED);
    notify();
  }

  // 曲を再生できなかったとき。続けて失敗していなければ次の曲へ進み、何曲も続けて失敗したら止める
  // （全曲の音源が消えていた場合などに、次々と飛ばし続けないため）。
  function handleTrackFailure(attempt, song, kind, detail = {}) {
    if (attempt !== attemptSerial) return; // すでに別の曲へ進んでいる（同じ失敗を二重に扱わない）
    clearStartTimers();
    consecutiveFailureCount += 1;
    const upcoming = repeatMode === "one" ? null : peekNextAfterNaturalEnd();
    const upcomingSong = upcoming ? upcoming.queue[upcoming.index] : null;
    const canSkip =
      upcomingSong && consecutiveFailureCount < ENGINE_TIMING.MAX_CONSECUTIVE_FAILURES && upcomingSong.id !== song?.id;
    // willSkip：このあと次の曲へ自動で進むか（進むなら、音楽そのものは止まらない。記録を読むときの手がかり）
    log(
      "曲を再生できなかった",
      { kind, song: song?.title ?? null, consecutiveFailureCount, willSkip: Boolean(canSkip), ...detail, ...visibilityOnly() },
      MUSIC_LOG_CODE.TRACK_FAIL,
    );
    if (canSkip) {
      notice = { kind: "skippedTrack", text: skippedTrackNoticeText(song?.title ?? "") };
      if (upcoming.queue !== queue) queue = upcoming.queue;
      loadAndPlayTrack(upcoming.index, { origin: "skip-after-failure", keepNotice: true });
      return;
    }
    intendedPlaying = false;
    try {
      audio.pause();
    } catch {
      // 止められなくても状態は「再生できない」にする
    }
    status = PLAYBACK_STATUS.ERROR;
    pauseReason = PAUSE_REASON.LOAD_FAILED;
    let text = NOTICE_TEXT.trackFailed;
    if (consecutiveFailureCount >= ENGINE_TIMING.MAX_CONSECUTIVE_FAILURES) text = NOTICE_TEXT.stoppedAfterFailures;
    else if (kind === "missing-audio") text = NOTICE_TEXT.missingAudio;
    notice = { kind: "trackFailed", text };
    notify();
  }

  // 曲が最後まで流れたとき（ended の知らせ、またはループで先頭へ戻ったのを見つけたとき）。
  // extra：記録に足す情報（ループ検出なら、見つけたときに先頭から何秒の位置だったか＝曲の頭が聞こえた長さの目安）。
  function advanceAfterNaturalEnd(via, extra = {}) {
    log("曲の終わり", { via, song: currentSongOrNull()?.title ?? null, ...extra, ...visibilityOnly() }, MUSIC_LOG_CODE.TRACK_END);
    pendingSwitch = { since: now(), via };
    const upcoming = peekNextAfterNaturalEnd();
    if (!upcoming) {
      finishQueue();
      return;
    }
    const upcomingSong = upcoming.queue[upcoming.index];
    if (via === "loop-wrap" && upcomingSong?.id === srcSongId) {
      // 全体リピートで1曲だけのキュー：同じ曲を読み直さず、そのままループさせる
      log("同じ曲をそのまま続ける（1曲だけの全体リピート）", undefined, MUSIC_LOG_CODE.OTHER);
      upcomingWrapQueue = null;
      pendingSwitch = null;
      return;
    }
    if (upcoming.queue !== queue) {
      queue = upcoming.queue;
      log("全体リピート：並びを混ぜ直して先頭へ戻る", undefined, MUSIC_LOG_CODE.OTHER);
    }
    if (notice?.kind === "skippedTrack") notice = null;
    loadAndPlayTrack(upcoming.index, { origin: via });
  }

  function finishQueue() {
    requestToken += 1;
    intendedPlaying = false;
    clearStartTimers();
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // 止められなくても「最後まで再生しました」にする
    }
    status = PLAYBACK_STATUS.FINISHED;
    pauseReason = null;
    isBuffering = false;
    pendingSwitch = null;
    log("キューの最後まで再生した", undefined, MUSIC_LOG_CODE.FINISHED);
    notify();
  }

  // ---- <audio>要素から届く知らせ ----

  function logElementEvent(eventName, extra = {}) {
    log(`audio要素: ${eventName}`, { ...snapshot(), ...extra }, `${MUSIC_LOG_CODE.ELEMENT}:${eventName}`);
  }

  function handlePlayingEvent() {
    logElementEvent("playing");
    if (!isOurSrcLoaded()) return;
    if (audio.paused) return; // 知らせが届く前に、すでに一時停止されている（古い知らせ）
    if (!intendedPlaying) {
      // アプリが止めたつもりなのに鳴り始めた（通話のあとに OS が再開した・ブラウザ標準のボタン など）。
      // 実際に合わせて「再生中」にし、アプリ内のほかの音声とは重ならないようにする。
      log("アプリの外から再生が再開された（実際の状態に合わせる）", snapshot(), MUSIC_LOG_CODE.RESUMED_EXTERNALLY);
      notifyPlaybackStarting();
      requestToken += 1;
      intendedPlaying = true;
      yieldedToOtherAudio = false;
    }
    markPlaying(requestToken, "playing-event");
  }

  function handlePauseEvent() {
    logElementEvent("pause");
    if (!isOurSrcLoaded()) return;
    if (!audio.paused) return; // そのあとすでに再生し直している（古い知らせ）
    if (audio.ended || isAtEnd()) return; // 曲の終わり（ended の側で扱う）
    if (!intendedPlaying) return; // アプリ自身が止めた
    setInterrupted("pause-event", NOTICE_TEXT.externalPause, "externalPause");
  }

  function handleEndedEvent() {
    logElementEvent("ended");
    if (!isOurSrcLoaded()) return;
    if (!intendedPlaying) return;
    // 本人が「次の曲」「前の曲」などを押して、新しい曲を読み込んでいる途中に前の曲が終わった。
    // ここで「曲の終わり」として進めると、新しい曲の位置からさらに1曲進んでしまう（押した曲が飛ばされる）。
    if (isAnotherTrackLoading()) {
      log("新しい曲の読み込み中に前の曲が終わった（進めない）", visibilityOnly(), MUSIC_LOG_CODE.OTHER);
      return;
    }
    if (repeatMode === "one") {
      // ループ再生が効かなかった場合の保険（普通はループ再生で ended は来ない）
      try {
        audio.currentTime = 0;
      } catch {
        // 位置を戻せなくても、play() は試す
      }
      requestPlay(requestToken, "repeat-one-fallback");
      return;
    }
    advanceAfterNaturalEnd("ended");
  }

  function handleErrorEvent() {
    const code = audio.error?.code ?? null;
    logElementEvent("error", { message: audio.error?.message ?? null });
    if (!isOurSrcLoaded()) return;
    if (code === 1) return; // 読み込みを中断しただけ（MEDIA_ERR_ABORTED）
    if (!intendedPlaying && status !== PLAYBACK_STATUS.LOADING) return; // 止まっている間：次に再生するとき読み直す
    handleTrackFailure(srcAttemptSerial, currentSongOrNull(), "media-error", { code });
  }

  function handleWaitingEvent() {
    logElementEvent("waiting");
    if (!isOurSrcLoaded() || !intendedPlaying) return;
    if (!isBuffering) {
      isBuffering = true;
      notify();
    }
  }

  // ループ再生中に「曲の終わり付近 → 先頭付近」へ位置が戻ったら、曲が最後まで流れたと判断する。
  // timeupdate（再生中に数回/秒）と seeking（ループで先頭へ戻るときにも届く）の両方で確かめる。
  function observePosition(eventName) {
    if (!isOurSrcLoaded()) return;
    const time = audio.currentTime;
    const duration = audio.duration;
    const previous = lastObservedTime;
    lastObservedTime = time;
    if (!audio.loop) return;
    if (time >= ENGINE_TIMING.WRAP_HEAD_SEC) return;
    // 「終わり付近 → 先頭付近」へ戻ったときだけ。曲の長さが分からない・短い曲は、実験的なループ検出では
    // そもそもループにしていない（applyLoopAttribute）。1曲リピートのループも同じ判定で「1周した」ことだけを記録する。
    if (!Number.isFinite(duration) || duration < ENGINE_TIMING.WRAP_TAIL_SEC * 2) return;
    const wrapped = previous >= duration - ENGINE_TIMING.WRAP_TAIL_SEC;
    if (!wrapped) return;
    const lastUserAction = Math.max(lastUserSeekAt, getLastUserGestureAt());
    if (now() - lastUserAction < ENGINE_TIMING.USER_SEEK_GRACE_MS) {
      log("本人の操作で先頭へ戻ったので、曲は切り替えない", { via: eventName }, MUSIC_LOG_CODE.OTHER);
      return;
    }
    if (repeatMode === "one") {
      log("1曲リピート：先頭に戻った", { via: eventName }, MUSIC_LOG_CODE.OTHER);
      return;
    }
    if (!intendedPlaying) return;
    if (isAnotherTrackLoading()) return; // 新しい曲の読み込み中（前の曲のループは、もう今の曲の終わりではない）
    // glimpseSec：見つけたときに先頭から何秒の位置だったか（＝次の曲へ移る前に、今の曲の頭が聞こえた長さの目安）
    advanceAfterNaturalEnd("loop-wrap", { detectedBy: eventName, previous: roundOne(previous), d: roundOne(duration), glimpseSec: roundOne(time) });
  }

  function wireAudioElementEvents() {
    audio.addEventListener("playing", handlePlayingEvent);
    audio.addEventListener("pause", handlePauseEvent);
    audio.addEventListener("ended", handleEndedEvent);
    audio.addEventListener("error", handleErrorEvent);
    audio.addEventListener("waiting", handleWaitingEvent);
    audio.addEventListener("stalled", () => logElementEvent("stalled"));
    audio.addEventListener("suspend", () => logElementEvent("suspend"));
    audio.addEventListener("timeupdate", () => observePosition("timeupdate"));
    // 曲の長さが分かった・変わったら、ループ再生の設定を決め直す（実験的なループ検出は長さで使うかを決めるため）
    audio.addEventListener("loadedmetadata", applyLoopAttribute);
    audio.addEventListener("durationchange", applyLoopAttribute);
    audio.addEventListener("seeking", () => observePosition("seeking"));
  }
  wireAudioElementEvents();

  // ---- 外から呼ぶ操作 ----

  // 候補曲から再生キューを作って、1曲目から再生する（重複の除去・音源の無い曲の除外・シャッフルは以前と同じ）。
  async function startQueue({ source: newSource, playlistId: newPlaylistId = null, songs, shuffle: newShuffle, emptySourceMessage }) {
    // 選んだ内容は、結果が空であっても反映する（次に設定を開いたときに「さっき選んだ内容」が見えるように）
    source = newSource;
    playlistId = newPlaylistId;
    shuffleEnabled = Boolean(newShuffle);
    const token = ++requestToken;

    if (!songs || songs.length === 0) {
      setEmpty(emptySourceMessage);
      return;
    }
    let importedIds;
    try {
      importedIds = new Set(await getImportedSongIds());
    } catch (error) {
      log("音源の一覧を確かめられなかった", { name: error?.name }, MUSIC_LOG_CODE.QUEUE);
      if (token !== requestToken) return;
      setEmpty("音源の確認中にエラーが発生しました。もう一度お試しください。");
      return;
    }
    if (token !== requestToken) {
      log("再生を始める前に別の操作があったため、始めない", undefined, MUSIC_LOG_CODE.QUEUE);
      return;
    }
    const plan = planQueue({ songs, importedIds, shuffle: shuffleEnabled });
    unavailableCount = plan.unavailableCount;
    if (plan.kind === "no-playable") {
      setEmpty("この再生元には、音源が読み込まれている曲が1曲もありません。ホームの「データを追加・更新」から追加してください。");
      return;
    }
    queue = plan.queue;
    dropPrefetch();
    upcomingWrapQueue = null;
    consecutiveFailureCount = 0;
    errorMessage = "";
    notice = null;
    log("再生キューを作った", { source, shuffle: shuffleEnabled, songs: queue.length, unavailableCount, strategy }, MUSIC_LOG_CODE.QUEUE);
    await loadAndPlayTrack(0, { origin: "start-queue" });
  }

  // 再生元が空だったとき。以前は音を止めずに画面だけ「曲がありません」にしていたため、
  // 前のキューの曲が鳴り続けたまま止める手段が無くなることがあった（今回の調査で発見）。音も止める。
  function setEmpty(message) {
    stopInternal();
    status = PLAYBACK_STATUS.EMPTY;
    errorMessage = message;
    notify();
  }

  function setRepeatMode(mode) {
    repeatMode = mode;
    upcomingWrapQueue = null;
    notify();
    if (status === PLAYBACK_STATUS.PLAYING) schedulePrefetch();
  }

  function pause({ reason = PAUSE_REASON.USER, origin = "app" } = {}) {
    if (status !== PLAYBACK_STATUS.PLAYING && status !== PLAYBACK_STATUS.LOADING) return false;
    requestToken += 1; // 読み込み中・再生待ちの曲は、あとから届いても鳴らさない
    intendedPlaying = false;
    clearStartTimers();
    try {
      audio.pause();
    } catch {
      // 止められなくても状態は合わせる
    }
    status = PLAYBACK_STATUS.PAUSED;
    pauseReason = reason;
    isBuffering = false;
    notice = reason === PAUSE_REASON.CONFLICT ? { kind: "conflict", text: NOTICE_TEXT.conflict } : null;
    pendingSwitch = null;
    log("一時停止", { reason, origin, ...visibilityOnly() }, MUSIC_LOG_CODE.PAUSE);
    notify();
    return true;
  }

  function resume({ origin = "app" } = {}) {
    const song = currentSongOrNull();
    if (!song) return false;
    if (status === PLAYBACK_STATUS.PLAYING || status === PLAYBACK_STATUS.LOADING || status === PLAYBACK_STATUS.FINISHED) return false;
    consecutiveFailureCount = 0; // 本人がもう一度試すので、失敗の数え直し
    yieldedToOtherAudio = false;
    notice = null;
    if (srcSongId === song.id && isOurSrcLoaded() && !audio.error) {
      notifyPlaybackStarting();
      const token = ++requestToken;
      status = PLAYBACK_STATUS.LOADING;
      pauseReason = null;
      intendedPlaying = true;
      notify();
      requestPlay(token, origin);
      // 止まっている間に、ほかの画面（試聴・「歌詞を見る」など）が歌詞の表示を使っていたら付け直す
      // （notifyPlaybackStarting で試聴が止まり、歌詞の表示が空いたあと）
      refreshLyrics("resume");
    } else {
      // 音源が入っていない・エラー状態のときは、読み込みからやり直す
      loadAndPlayTrack(currentIndex, { origin });
    }
    return true;
  }

  function togglePlayPause({ origin = "app" } = {}) {
    if (status === PLAYBACK_STATUS.PLAYING || status === PLAYBACK_STATUS.LOADING) return pause({ reason: PAUSE_REASON.USER, origin });
    return resume({ origin });
  }

  // 前へ／次へ／指定位置へ：リピートに関わらず、隣（指定）の曲へ移るだけ（以前と同じ決まり）。
  function goToNext({ origin = "app" } = {}) {
    if (!(currentIndex >= 0 && currentIndex < queue.length - 1)) return false;
    consecutiveFailureCount = 0;
    loadAndPlayTrack(currentIndex + 1, { origin });
    return true;
  }

  function goToPrevious({ origin = "app" } = {}) {
    if (currentIndex <= 0) return false;
    consecutiveFailureCount = 0;
    loadAndPlayTrack(currentIndex - 1, { origin });
    return true;
  }

  function jumpToIndex(index, { origin = "queue" } = {}) {
    if (index < 0 || index >= queue.length || index === currentIndex) return false;
    consecutiveFailureCount = 0;
    loadAndPlayTrack(index, { origin });
    return true;
  }

  // 並び替えは配列の中身を動かすだけで、<audio>要素・再生状態には触れない（以前と同じ）。
  function reorderQueue(fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= queue.length || toIndex >= queue.length) return;
    const currentSongId = currentIndex >= 0 ? queue[currentIndex].id : null;
    const [movedSong] = queue.splice(fromIndex, 1);
    queue.splice(toIndex, 0, movedSong);
    if (currentSongId !== null) currentIndex = queue.findIndex((song) => song.id === currentSongId);
    upcomingWrapQueue = null;
    notify();
    if (status === PLAYBACK_STATUS.PLAYING) schedulePrefetch();
  }

  function seekTo(seconds, { origin = "app" } = {}) {
    if (!isOurSrcLoaded()) return false;
    let target = Number(seconds);
    if (!Number.isFinite(target)) return false;
    const duration = audio.duration;
    target = Math.max(0, Number.isFinite(duration) ? Math.min(target, Math.max(0, duration - 0.1)) : target);
    lastUserSeekAt = now();
    lastObservedTime = target;
    try {
      audio.currentTime = target;
    } catch {
      return false;
    }
    if (origin !== "app") log("再生位置を移動", { origin, to: roundOne(target) }, MUSIC_LOG_CODE.SEEK);
    return true;
  }

  // アプリ内のほかの音声（クイズ・試聴・ライブコールなど）が始まるとき（js/playbackCoordinator.js から）。
  // 一時停止するだけで、勝手には再開しない（本人の希望。再開は本人の操作でだけ行う）。
  function yieldToOtherAudio() {
    requestToken += 1; // 読み込み途中の曲が、あとから鳴り出さないように
    if (status === PLAYBACK_STATUS.PLAYING || status === PLAYBACK_STATUS.LOADING) {
      log("アプリ内のほかの音声が始まるため一時停止", snapshot(), MUSIC_LOG_CODE.YIELD);
      pause({ reason: PAUSE_REASON.CONFLICT, origin: "other-in-app-audio" });
    }
    if (!yieldedToOtherAudio && currentSongOrNull() && HAS_QUEUE_STATUSES.has(status)) {
      yieldedToOtherAudio = true;
      notify();
    }
  }

  // 再生元の選択（source・shuffle など）は、次に設定を開いたときの初期値として残す（以前と同じ）。
  function stopInternal() {
    requestToken += 1;
    pendingSwitch = null;
    attemptSerial += 1;
    intendedPlaying = false;
    clearStartTimers();
    dropPrefetch();
    upcomingWrapQueue = null;
    try {
      audio.pause();
      audio.loop = false;
    } catch {
      // 止められなくても先へ進む
    }
    const url = currentObjectUrl;
    currentObjectUrl = null;
    srcSongId = null;
    if (url) {
      // 音源を外して、ブラウザが持っている再生の準備（メモリー）も手放す。
      // Android の通知欄のプレイヤー表示も、これで消える（Chrome の説明どおり）。
      try {
        audio.removeAttribute("src");
        audio.load();
      } catch {
        // 外せない古いブラウザでも、URL の解放は行う
      }
      revokeObjectUrl(url);
    }
    queue = [];
    currentIndex = -1;
    status = PLAYBACK_STATUS.IDLE;
    pauseReason = null;
    notice = null;
    errorMessage = "";
    hasLyrics = false;
    lyricsPending = false;
    isBuffering = false;
    yieldedToOtherAudio = false;
    consecutiveFailureCount = 0;
    // 連続再生の歌詞が付いているときだけ片付ける（ほかの画面が使っている歌詞の表示は消さない）
    if (isLyricsAttached()) destroyLyrics();
  }

  // 再生を完全に止め、キューも空にする（ミニプレイヤーの×・プレイヤー切替）。
  function stop({ origin = "app" } = {}) {
    log("停止（キューを空にする）", { origin }, MUSIC_LOG_CODE.STOP);
    stopInternal();
    notify();
  }

  // 画面の表示・非表示が変わったとき（js/continuousPlay.js が document から受け取って渡す）。
  function handleVisibilityChange(visibilityState) {
    log("画面の表示状態が変わった", { visibilityState, ...snapshot() }, MUSIC_LOG_CODE.VISIBILITY);
    if (visibilityState === "visible") resyncWithElement("visible");
  }

  // 「アプリの状態」と「実際に鳴っているか」を照らし合わせ、ずれていたら実際に合わせる。
  function resyncWithElement(trigger) {
    if (!isOurSrcLoaded()) {
      notify();
      return;
    }
    const actuallyPlaying = !audio.paused && !audio.ended;
    if (status === PLAYBACK_STATUS.PLAYING && !actuallyPlaying) {
      log("状態のずれ：アプリは再生中のつもりだが、実際は止まっている", { trigger, ...snapshot() }, MUSIC_LOG_CODE.OTHER);
      setInterrupted("resync", NOTICE_TEXT.detectedStopOnReturn, "detectedStopOnReturn");
      return;
    }
    if ((status === PLAYBACK_STATUS.PAUSED || status === PLAYBACK_STATUS.INTERRUPTED) && actuallyPlaying) {
      log("状態のずれ：アプリは止まっているつもりだが、実際は鳴っている", { trigger, ...snapshot() }, MUSIC_LOG_CODE.RESYNC_PLAYING);
      requestToken += 1;
      intendedPlaying = true;
      status = PLAYBACK_STATUS.PLAYING;
      pauseReason = null;
      notice = null;
      notify();
      return;
    }
    notify(); // 画面・ロック画面の表示を最新にし直す
  }

  function setTrackSwitchStrategy(nextStrategy) {
    if (nextStrategy !== TRACK_SWITCH_STRATEGY.ENDED && nextStrategy !== TRACK_SWITCH_STRATEGY.LOOP_WRAP) return;
    strategy = nextStrategy;
    log("曲の切り替え方を変えた", { strategy }, MUSIC_LOG_CODE.STRATEGY);
    notify();
  }

  // テスト・診断用：内部の様子を読むだけ（状態は変えない）。
  function getDiagnostics() {
    return {
      requestToken,
      attemptSerial,
      intendedPlaying,
      srcSongId,
      hasObjectUrl: currentObjectUrl !== null,
      prefetchedSongId: prefetched?.songId ?? null,
      prefetchInFlightSongId,
      consecutiveFailureCount,
      strategy,
      element: snapshot(),
    };
  }

  return {
    getState,
    onStateChange,
    startQueue,
    setRepeatMode,
    togglePlayPause,
    pause,
    resume,
    goToNext,
    goToPrevious,
    jumpToIndex,
    reorderQueue,
    seekTo,
    yieldToOtherAudio,
    stop,
    handleVisibilityChange,
    resyncWithElement,
    refreshLyrics,
    setTrackSwitchStrategy,
    getDiagnostics,
  };
}
