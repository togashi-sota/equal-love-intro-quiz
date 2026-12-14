// 連続再生機能のキュー生成・再生制御の「入口」となるファイル（画面のDOM組み立てはcontinuousPlayScreen.jsが行う）。
// 「全曲／お気に入り／プレイリスト／選んだ曲」のいずれかから再生キュー（曲の並び）を作り、
// 順に自動再生する。音源はaudio.js・songlist.jsと同じくIndexedDB（audioStorage.js）から
// 取得し、複製は一切行わない。歌詞も、収録曲一覧と同じjs/lyricsSync.jsをそのまま呼ぶだけで、
// 歌詞データの複製は行わない（2026-08-04新設、Step1で基本機能、同日中に1画面UI・リピート・
// 歌詞連携を追加）。
//
// 【2026-12-03 改訂・音楽のバックグラウンド再生の改善】
// 再生の中身（状態の管理・曲の切り替え・先読み・<audio>要素の知らせの扱い）は
// js/continuousPlayEngine.js へ移し、テストできる形にした。このファイルは、
//   ・本物の<audio>要素・IndexedDB・歌詞・ほかの音声との調整役（playbackCoordinator）を engine へつなぐ
//   ・ロック画面・通知欄（js/mediaSessionBridge.js）をつなぐ
//   ・画面の表示／非表示・ページを閉じる合図などを記録する（js/musicPlaybackDiagnostics.js）
// だけを行う。画面側（continuousPlayScreen.js・miniPlayer.js・continuousPlayQueueScreen.js・main.js）が
// 使う関数の名前と使い方は、以前と同じにしてある。

import { SONGS, getSongById } from "./data/songs.js";
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { getPlaylistById } from "./playlists.js";
import { getAudioBlob, getImportedSongIds } from "./audioStorage.js";
import { registerPlaybackStopper, notifyPlaybackStarting } from "./playbackCoordinator.js";
import { loadLyricsForSong, destroyLyricsSync, getActiveLyricsPanelElement } from "./lyricsSync.js";
import { createContinuousPlayEngine, PLAYBACK_STATUS, MUSIC_LOG_CODE } from "./continuousPlayEngine.js";
import { TEST_MARKER_LABELS } from "./musicStopAnalysis.js";
// キューの組み立て方（重複の除去・音源の無い曲の除外・シャッフル）は、テストできるよう js/continuousPlayQueuePlan.js へ移した（2026-11-01 r8-music）
import { planPlaybackQueue } from "./continuousPlayQueuePlan.js";
import { createMediaSessionBridge } from "./mediaSessionBridge.js";
import {
  readAudioPlatformEnv,
  detectAudioPlatform,
  detectAudioApiSupport,
  chooseTrackSwitchStrategy,
  readTrackSwitchOverride,
  writeTrackSwitchOverride,
  describeAudioPlatform,
} from "./audioPlatform.js";
import {
  recordMusicPlaybackDiagnostic,
  recordMusicEnvironmentOnStartup,
  takePreviousMusicSessionMarker,
  describePreviousMusicSessionMarker,
  markMusicPlaybackActive,
  clearMusicPlaybackActiveMarker,
  notePagehideOnActiveMarker,
  buildMusicDiagnosticsReport,
  buildMusicStopSummaryText,
  clearMusicPlaybackHistory,
  getMusicPlaybackHistoryCount,
  inAppBrowserAdvice,
} from "./musicPlaybackDiagnostics.js";

const audioElement = document.getElementById("continuous-play-audio");
const lyricsPanelElement = document.getElementById("continuous-play-lyrics-panel");

// ---- 端末・ブラウザの種類と、曲の切り替え方 ----
// 切り替え方は、すべての端末で標準（先読み＋曲の終わりですぐ切り替え）が既定。実験的な「ループ検出」は、
// 本人が開発者向けの画面（js/musicDevTools.js）で選んだときだけ使う（2026-12-03 夕方の総合レビュー1）。
const platformEnv = readAudioPlatformEnv();
const platform = detectAudioPlatform(platformEnv);
const apiSupport = detectAudioApiSupport(platformEnv);
let trackSwitchOverride = readTrackSwitchOverride();
const initialStrategy = chooseTrackSwitchStrategy(platform, trackSwitchOverride);

recordMusicEnvironmentOnStartup({ platform, apiSupport, strategy: initialStrategy, strategyOverride: trackSwitchOverride });
const previousSessionMarker = takePreviousMusicSessionMarker();
const previousSessionNote = describePreviousMusicSessionMarker(previousSessionMarker);
if (previousSessionNote) {
  // pagehideSeen：前回、ページを閉じる合図が記録されていたか（原因の分類で「本人が閉じた」か「OS が終了した」かの手がかり）
  recordMusicPlaybackDiagnostic(
    previousSessionNote,
    { song: previousSessionMarker?.song ?? null, pagehideSeen: Boolean(previousSessionMarker?.pagehideAt) },
    MUSIC_LOG_CODE.PREVIOUS_SESSION_CUT,
  );
}

// 本人が最後に画面を触った時刻（実験的なループ検出で「本人が先頭へ戻した」のか「曲が終わった」のかを分けるため）。
let lastUserGestureAt = -Infinity;
["pointerdown", "keydown", "input", "change"].forEach((eventName) => {
  document.addEventListener(
    eventName,
    () => {
      lastUserGestureAt = Date.now();
    },
    { capture: true, passive: true },
  );
});

// 【2026-12-03 夜・点検で追加】歌詞の同期表示（js/lyricsSync.js）はアプリ全体で1つだけ。
// 収録曲一覧の「歌詞を見る」・試聴・オリジナル問題作成の試聴なども同じものを使うため、
// - 連続再生の歌詞が、ほかの画面に使われて消えていないか（消えていたら、連続再生の画面を開いたとき・▶ のときに付け直す）
// - 連続再生の画面が出ていない間に曲が変わっても、ほかの画面で表示中の歌詞を横取りしない
// を確かめる。以前は、裏で曲が変わるたびに、ほかの画面で開いていた歌詞（全画面も）が閉じていた。
const isContinuousPlayScreenShown = () => document.body?.dataset?.screen === "continuousPlay";
const isOurLyricsShown = () => getActiveLyricsPanelElement() === lyricsPanelElement;

const engine = createContinuousPlayEngine({
  audioElement,
  getAudioBlob,
  getImportedSongIds,
  planQueue: ({ songs, importedIds, shuffle }) => planPlaybackQueue({ songs, importedIds, shuffle }),
  // 同期歌詞（js/lyricsSync.jsを収録曲一覧と共通で使う。歌詞データの複製はしない）
  loadLyrics: (songId) => loadLyricsForSong(songId, audioElement, lyricsPanelElement),
  destroyLyrics: destroyLyricsSync,
  isLyricsAttached: isOurLyricsShown,
  shouldLoadLyricsNow: () => isContinuousPlayScreenShown() || getActiveLyricsPanelElement() === null || isOurLyricsShown(),
  // 鳴らす直前に、クイズ・試聴など他の音声を止める（playbackCoordinator.js参照）
  notifyPlaybackStarting: () => notifyPlaybackStarting("continuousPlay"),
  trackSwitchStrategy: initialStrategy,
  log: recordMusicPlaybackDiagnostic,
  getLastUserGestureAt: () => lastUserGestureAt,
});

// 他の音声（クイズ・試聴など）が始まったときは一時停止するだけで、勝手に再開しない（本人の希望）。
registerPlaybackStopper("continuousPlay", () => engine.yieldToOtherAudio());

// ---- ロック画面・通知欄・イヤホンのボタン（Media Session） ----
const mediaSessionBridge = createMediaSessionBridge({
  navigatorLike: typeof navigator !== "undefined" ? navigator : null,
  MediaMetadataCtor: typeof window !== "undefined" ? window.MediaMetadata : undefined,
  audioElement,
  log: (label, detail) => recordMusicPlaybackDiagnostic(label, detail, MUSIC_LOG_CODE.MEDIA_SESSION),
  actions: {
    play: () => engine.resume({ origin: "media-session" }),
    pause: () => engine.pause({ origin: "media-session" }),
    // 通知欄の「停止」は、キューを消さずに一時停止として扱う（勝手にキューを消さないため）
    stop: () => engine.pause({ origin: "media-session-stop" }),
    previous: () => engine.goToPrevious({ origin: "media-session" }),
    next: () => engine.goToNext({ origin: "media-session" }),
    seekTo: (seconds) => engine.seekTo(seconds, { origin: "media-session" }),
  },
});
engine.onStateChange((state) => mediaSessionBridge.sync(state));

// ---- 「再生中のまま記録が途切れたか」を次回の起動で調べるための印 ----
let markedSongId = null;
engine.onStateChange((state) => {
  const playingSongId = state.status === PLAYBACK_STATUS.PLAYING && state.currentSong ? state.currentSong.id : null;
  if (playingSongId === markedSongId) return;
  markedSongId = playingSongId;
  if (playingSongId) markMusicPlaybackActive({ song: state.currentSong.title });
  else clearMusicPlaybackActiveMarker();
});

// ---- 画面の表示・ページの出入りの記録 ----
document.addEventListener("visibilitychange", () => {
  engine.handleVisibilityChange(document.visibilityState);
});
window.addEventListener("pagehide", (event) => {
  recordMusicPlaybackDiagnostic("pagehide（ページを離れる・閉じる合図）", { persisted: Boolean(event.persisted), status: engine.getState().status }, MUSIC_LOG_CODE.PAGEHIDE);
  notePagehideOnActiveMarker();
});
window.addEventListener("pageshow", (event) => {
  recordMusicPlaybackDiagnostic("pageshow（ページが表示された）", { persisted: Boolean(event.persisted), status: engine.getState().status }, MUSIC_LOG_CODE.PAGESHOW);
  if (event.persisted) engine.resyncWithElement("pageshow");
});
// Chrome などのページの「凍結」（裏で長く置かれたときに JavaScript が止められる）と、その解除
document.addEventListener("freeze", () =>
  recordMusicPlaybackDiagnostic("freeze（ブラウザがページを凍結）", { status: engine.getState().status }, MUSIC_LOG_CODE.FREEZE),
);
document.addEventListener("resume", () => {
  recordMusicPlaybackDiagnostic("resume（ページの凍結が解除された）", { status: engine.getState().status }, MUSIC_LOG_CODE.PAGE_RESUME);
  engine.resyncWithElement("resume");
});
// Audio Session API の「中断」の知らせ（対応ブラウザだけ。種類〈type〉はアプリからは変えない：DESIGN.md 参照）
try {
  if (navigator.audioSession && typeof navigator.audioSession.addEventListener === "function") {
    navigator.audioSession.addEventListener("statechange", () => {
      recordMusicPlaybackDiagnostic(
        "Audio Session の状態が変わった",
        { state: navigator.audioSession.state ?? null, type: navigator.audioSession.type ?? null },
        MUSIC_LOG_CODE.OTHER,
      );
    });
  }
} catch {
  // 対応していないブラウザでは何もしない
}

// ---- 画面側へ見せる状態 ----

const ORDER_LABELS = { false: "順番再生", true: "シャッフル再生" };
const REPEAT_LABELS = { none: "リピートなし", all: "全体リピート", one: "1曲リピート" };

// 「選んだ曲」で再生したときの、選んだ曲の数（音源の無い曲も含む。表示用。2026-11-01 r8-music 追加）
let activePickedCount = 0;

function resolveSourceLabel(state) {
  if (state.source === "all") return `全${SONGS.length}曲`;
  if (state.source === "favorites") return `お気に入り${getFavoriteSongIds().length}曲`;
  if (state.source === "picked") return `選んだ${activePickedCount}曲`;
  if (state.source === "setlist") return `セトリ：${activeSetlist.label}`;
  const playlist = state.playlistId ? getPlaylistById(state.playlistId) : null;
  return playlist ? `プレイリスト：${playlist.playlistName || "名前未設定"}` : "プレイリスト";
}

// 画面側は、この関数が返す情報だけを見て表示を組み立てればよい。
export function getPlaybackState() {
  const state = engine.getState();
  return {
    ...state,
    sourceLabel: resolveSourceLabel(state),
    orderLabel: ORDER_LABELS[state.shuffle],
    repeatLabel: REPEAT_LABELS[state.repeatMode],
  };
}

export function onPlaybackStateChange(listener) {
  return engine.onStateChange(() => listener(getPlaybackState()));
}

// 全曲から再生キューを作る。
export async function startFromAllSongs(shuffle) {
  await engine.startQueue({ source: "all", playlistId: null, songs: SONGS, shuffle, emptySourceMessage: "収録曲がありません。" });
}

// お気に入り曲から再生キューを作る。
export async function startFromFavorites(shuffle) {
  const songs = getFavoriteSongIds().map(getSongById).filter(Boolean);
  await engine.startQueue({
    source: "favorites",
    playlistId: null,
    songs,
    shuffle,
    emptySourceMessage: "お気に入り曲がまだありません。楽曲一覧から♡を押して登録できます。",
  });
}

// 指定したプレイリストから再生キューを作る。
export async function startFromPlaylist(playlistId, shuffle) {
  const playlist = getPlaylistById(playlistId);
  if (!playlist) return;
  const songs = playlist.songIds.map(getSongById).filter(Boolean);
  await engine.startQueue({ source: "playlist", playlistId, songs, shuffle, emptySourceMessage: "このプレイリストにはまだ曲が入っていません。" });
}

// 「曲を選んで再生」で選んだ曲から再生キューを作る（2026-11-01 r8-music・本人の依頼 R8-2）。
// songs は選んだ順の曲データ（js/songPickSelection.js の resolvePickedSongs）。
export async function startFromPickedSongs(songs, shuffle) {
  activePickedCount = songs.length;
  await engine.startQueue({
    source: "picked",
    playlistId: null,
    songs,
    shuffle,
    emptySourceMessage: "曲がまだ選ばれていません。「曲を選び直す」から選んでください。",
  });
}

// 【2026-12-15 v451 live】ライブ履歴・セトリの「このセトリで予習・復習」の［セトリ順に聴く］から。
// songs はセトリの順の曲データ（カバー曲・アプリ未収録は呼び出し側で除いてある）。label は公演名（再生元の表示に使う）。
// 「選んだ曲」（pickedSongs）には保存しない（利用者が自分で選んだ曲を上書きしないため）。
let activeSetlist = { label: "", songs: [] };
export async function startFromSetlist(songs, label, shuffle = false) {
  activeSetlist = { label: label || "公演", songs: [...songs] };
  await engine.startQueue({
    source: "setlist",
    playlistId: null,
    songs: activeSetlist.songs,
    shuffle,
    emptySourceMessage: "このセトリには、再生できる曲がありません。",
  });
}
// 設定パネルで順番・シャッフルだけを変えて「この内容で再生」を押したとき：同じセトリで始め直す
export async function restartFromLastSetlist(shuffle) {
  await startFromSetlist(activeSetlist.songs, activeSetlist.label, shuffle);
}

// リピート方式を変える（設定パネルの「適用」を待たず即時反映する。本人と合意済み）。
export function setRepeatMode(mode) {
  engine.setRepeatMode(mode);
}

export function togglePlayPause() {
  engine.togglePlayPause({ origin: "app" });
}

// 前へ/次への手動操作は、リピート方式に関わらず常に「隣の曲へ移動する」だけ（本人の希望）。
export function goToNextManually() {
  engine.goToNext({ origin: "app" });
}

export function goToPrevious() {
  engine.goToPrevious({ origin: "app" });
}

// 再生キュー画面で、曲を直接タップして再生位置を移動するための操作。
export function jumpToIndex(index) {
  engine.jumpToIndex(index, { origin: "queue" });
}

// 再生キュー画面のドラッグ並び替え・↑↓ボタンから呼ぶ（<audio>要素・再生状態には触れない）。
export function reorderQueue(fromIndex, toIndex) {
  engine.reorderQueue(fromIndex, toIndex);
}

// 連続再生画面を開いたときに呼ぶ（js/continuousPlayScreen.js。2026-12-03 夜追加）。
// ほかの画面に使われて消えていた歌詞・まだ付けていなかった歌詞を付け直す。
export function refreshContinuousPlayLyrics() {
  engine.refreshLyrics("screen");
}

// 連続再生画面のシークバーから呼ぶ（2026-12-03追加：本人が動かした位置を engine が知っておくため）。
export function seekCurrentTrack(seconds) {
  engine.seekTo(seconds, { origin: "app" });
}

// ミニプレイヤーの×ボタンなど、「一時停止ではなく完全に止めたい」ときに呼ぶ。
export function stopPlayback() {
  engine.stop({ origin: "app" });
}

// プレイヤーを切り替えたときに呼ぶ（main.js）。お気に入り・プレイリストはプレイヤーごとの
// データのため、切替後もそのまま再生を続けると「前のプレイヤーの曲」を鳴らし続けることになる。
// 「全曲」はプレイヤーに関係なく同じ内容なので、そのときだけは何もしない。
export function handlePlayerChanged() {
  if (engine.getState().source === "all") return;
  engine.stop({ origin: "player-changed" });
}

// ---- 再生の記録（診断）・開発者向けの設定（js/continuousPlayScreen.js の「再生が止まるときは」と、
//      js/musicDevTools.js〈管理者用の音源診断ログ画面・?musicdev=on のときの連続再生画面〉から使う） ----

export function getMusicDiagnosticsReportText() {
  return buildMusicDiagnosticsReport({
    platform,
    apiSupport,
    strategy: engine.getState().trackSwitchStrategy,
    strategyOverride: trackSwitchOverride,
    state: engine.getState(),
    engineDiagnostics: engine.getDiagnostics(),
  });
}

// 「止まった場面の候補」の要約だけ（記録の先頭に付くものと同じ）。
export function getMusicStopSummaryText() {
  return buildMusicStopSummaryText();
}

export function getMusicDiagnosticsCount() {
  return getMusicPlaybackHistoryCount();
}

export function clearMusicDiagnostics() {
  clearMusicPlaybackHistory();
}

export function getMusicEnvironmentSummary() {
  return {
    description: describeAudioPlatform(platform),
    advice: inAppBrowserAdvice(platform),
    mediaSession: apiSupport.mediaSession,
  };
}

// "standard"（既定）／"loop-wrap"（実験的）。開発者向けの画面だけから使う。
export function getTrackSwitchSetting() {
  return trackSwitchOverride;
}

export function setTrackSwitchSetting(value) {
  writeTrackSwitchOverride(value);
  trackSwitchOverride = readTrackSwitchOverride();
  engine.setTrackSwitchStrategy(chooseTrackSwitchStrategy(platform, trackSwitchOverride));
}

// 本人が実機で確かめるときの「印」（これからロックする・ホームへ戻る・別アプリへ移る・戻った）。
// ブラウザからはロック・ホーム・別アプリの区別がつかないため、操作の直前に印を付けて記録に残す。
export function recordMusicTestMarker(kind) {
  const label = TEST_MARKER_LABELS[kind];
  if (!label) return false;
  recordMusicPlaybackDiagnostic(`印：${label}`, { kind, status: engine.getState().status }, MUSIC_LOG_CODE.MARKER);
  return true;
}
