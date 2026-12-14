// 連続再生画面（再生元・再生方式の設定と、再生中の操作）を組み立てるファイル。
// 設定と再生操作を1つの画面にまとめ、再生元を変えるたびに別画面へ行き来しなくてよいように
// している。実際のキュー生成・再生制御はjs/continuousPlay.jsが行い、このファイルは
// 画面の組み立てと操作の受け付けだけを行う（2026-08-04新設、同日中に1画面構成へ改訂、
// その後2回のUI/UXレビューを経て情報の優先順位・リピートの扱い・お気に入り/プレイリストの
// 見え方を再設計）。

import { SONGS, getSongById } from "./data/songs.js";
import { getPlaylists, getPlaylistById } from "./playlists.js";
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { loadPickedSongIds, resolvePickedSongs } from "./songPickSelection.js";
import { CATEGORY_PILL_INFO } from "./songlist.js";
import { openFullscreenLyrics } from "./lyricsFullscreen.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import {
  getPlaybackState,
  onPlaybackStateChange,
  startFromAllSongs,
  startFromFavorites,
  startFromPlaylist,
  startFromPickedSongs,
  startFromSetlist,
  restartFromLastSetlist,
  setRepeatMode,
  togglePlayPause,
  goToPrevious,
  goToNextManually,
  seekCurrentTrack,
  refreshContinuousPlayLyrics,
  getMusicDiagnosticsReportText,
  getMusicDiagnosticsCount,
  clearMusicDiagnostics,
  getMusicEnvironmentSummary,
} from "./continuousPlay.js";
// 【2026-12-03 夕方】開発者向けの道具（曲の切り替え方・印）。ふつうの利用者には出さない（?musicdev=on の端末だけ）
import { mountMusicDevTools } from "./musicDevTools.js";
import { applyMusicDevToolsUrlFlag } from "./audioPlatform.js";
// 【2026-12-03 夜】連続再生画面を開いたこと（［戻る］で戻ったときも含む）を知るため
import { onScreenChange } from "./screens.js";

let elements = null;

// 設定パネルの開閉と、「この内容で再生」を押すまでの下書き（まだ実際の再生には反映しない）。
let isSettingsOpen = false;
let draftSource = "all"; // "all" | "favorites" | "playlist" | "picked"
let draftPlaylistId = null;
let draftShuffle = false;

// プレイリスト選択欄は、既に選んでいるものがある間は畳んだ状態（コンパクト表示）から始め、
// 「変更する」を押したときだけ一覧を展開する（UI/UX再設計：選んだら自動で閉じるという要望への対応）。
let playlistListExpanded = false;

// リピートの循環順（なし→全体→1曲→なし）。設定パネルからは外し、
// 常時表示エリアの小さいアイコンボタンだけで切り替える（UI/UX再設計）。
const REPEAT_CYCLE = ["none", "all", "one"];

// ---- 設定パネル：再生元の説明・お気に入り/プレイリストの状態表示 ----

const SOURCE_EXPLAIN = {
  all: `全曲：収録されている${SONGS.length}曲すべてを対象にします`,
  favorites: "お気に入り：♡を付けた曲だけを再生します",
  playlist: "プレイリスト：作成した曲のまとめから選びます",
  picked: "選んだ曲：自分で選んだ曲だけを、選んだ順に再生します",
  // 【v451 live】ライブ履歴・セトリの［セトリ順に聴く］で始めたとき（再生元のボタンは無い。ほかのボタンを押すと切り替わる）
  setlist: "セトリ：ライブ履歴・セトリで選んだ公演の曲を、セトリの曲順で再生しています",
};
const ORDER_EXPLAIN = {
  sequential: "順番再生：一覧の1曲目から順に再生します",
  shuffle: "シャッフル：曲順をランダムに並べて再生します",
};

// 「選んだ曲」の数と、「曲を選ぶ」画面への入口（2026-11-01 r8-music）。
// 1曲も選んでいないときは「この内容で再生」を押せなくし、先に選ぶ画面へ案内する。
function updatePickedBlock() {
  const pickedCount = resolvePickedSongs(loadPickedSongIds(), getSongById).length;
  elements.pickedText.textContent =
    pickedCount > 0 ? `☑ 選んだ${pickedCount}曲を再生対象にします` : "まだ曲を選んでいません。下のボタンから選べます";
  elements.pickedText.classList.toggle("is-empty", pickedCount === 0);
  elements.pickedEditButton.textContent = pickedCount > 0 ? "選んだ曲を見直す・選び直す" : "曲を選ぶ";
  return pickedCount;
}

function updateFavoritesBlock() {
  const favoriteCount = getFavoriteSongIds().length;
  const hasFavorites = favoriteCount > 0;
  elements.favoritesOk.hidden = !hasFavorites;
  elements.favoritesOk.textContent = hasFavorites ? `♡ お気に入り${favoriteCount}曲を再生対象にします` : "";
  elements.favoritesEmpty.hidden = hasFavorites;
}

// プレイリスト選択欄を組み立てる。選んでいたプレイリストが無くなっていた・0曲になっていた
// 場合は、曲が入っている最初のプレイリストへ自動的に選び直す（空のプレイリストは選ばせない）。
function renderPlaylistPicker() {
  const playlists = getPlaylists();
  elements.playlistPicker.innerHTML = "";
  elements.playlistEmptyNotice.hidden = playlists.length > 0;

  if (!playlists.some((p) => p.playlistId === draftPlaylistId && p.songIds.length > 0)) {
    const firstPlayable = playlists.find((p) => p.songIds.length > 0);
    draftPlaylistId = firstPlayable ? firstPlayable.playlistId : null;
  }

  playlists.forEach((playlist) => {
    const isEmpty = playlist.songIds.length === 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "continuous-play-playlist-option";
    button.classList.toggle("is-active", playlist.playlistId === draftPlaylistId);
    button.disabled = isEmpty;
    button.textContent = isEmpty
      ? `${playlist.playlistName || "（名前未設定）"}（0曲）`
      : `${playlist.playlistName || "（名前未設定）"}（${playlist.songIds.length}曲）`;
    button.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      draftPlaylistId = playlist.playlistId;
      playlistListExpanded = false; // 選んだら自動で折りたたむ（UI/UX再設計）
      updatePlaylistBlockUI();
    });
    elements.playlistPicker.appendChild(button);
  });
}

// プレイリスト選択欄を、「選択中のコンパクト表示」と「一覧」のどちらか一方だけ見せる。
function updatePlaylistBlockUI() {
  const playlists = getPlaylists();
  const hasPlayableSelection = playlists.some((p) => p.playlistId === draftPlaylistId && p.songIds.length > 0);

  if (hasPlayableSelection && !playlistListExpanded) {
    const selected = getPlaylistById(draftPlaylistId);
    elements.playlistSummary.hidden = false;
    elements.playlistSummaryText.textContent = `${selected.playlistName || "（名前未設定）"}（${selected.songIds.length}曲）`;
    elements.playlistPicker.hidden = true;
    elements.playlistEmptyNotice.hidden = true;
  } else {
    elements.playlistSummary.hidden = true;
    elements.playlistPicker.hidden = false;
    renderPlaylistPicker();
  }
}

function updateDraftSourceUI() {
  elements.sourceButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.source === draftSource);
  });
  elements.sourceExplain.textContent = SOURCE_EXPLAIN[draftSource] ?? "";

  const isFavoritesSource = draftSource === "favorites";
  const isPlaylistSource = draftSource === "playlist";
  elements.favoritesBlock.hidden = !isFavoritesSource;
  elements.playlistBlock.hidden = !isPlaylistSource;
  const isPickedSource = draftSource === "picked";
  elements.pickedBlock.hidden = !isPickedSource;
  elements.applyButton.disabled = isPickedSource && updatePickedBlock() === 0;
  updateDraftOrderUI();

  if (isFavoritesSource) {
    updateFavoritesBlock();
  }
  if (isPlaylistSource) {
    updatePlaylistBlockUI();
  }
}

function updateDraftOrderUI() {
  elements.orderButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.order === (draftShuffle ? "shuffle" : "sequential"));
  });
  // 「選んだ曲」の順番再生は、一覧の順ではなく選んだ順（2026-11-01 r8-music）
  elements.orderExplain.textContent =
    !draftShuffle && draftSource === "picked"
      ? "順番再生：選んだ順に再生します"
      : !draftShuffle && draftSource === "setlist"
        ? "順番再生：セトリの曲順に再生します"
        : ORDER_EXPLAIN[draftShuffle ? "shuffle" : "sequential"];
}

// 設定パネルを開く/閉じる。ヘッダーのアイコン・常時表示エリアの控えめな入口、
// どちらからでも同じパネルを開閉できる（UI/UX再設計）。開くときは、下書きを
// 「今実際に再生している内容」で初期化し直す（前回開いたときの中途半端な選択を引きずらないため）。
function setSettingsOpen(open) {
  isSettingsOpen = open;
  elements.settingsToggle.classList.toggle("is-open", open);
  elements.settingsToggle.setAttribute("aria-expanded", String(open));
  elements.settingsIconButton.classList.toggle("is-open", open);
  elements.settingsIconButton.setAttribute("aria-expanded", String(open));
  elements.settingsPanel.hidden = !open;

  if (open) {
    const state = getPlaybackState();
    draftSource = state.source;
    draftPlaylistId = state.playlistId;
    draftShuffle = state.shuffle;
    playlistListExpanded = false; // 開くたびに、選択済み表示から始める
    updateDraftSourceUI();
    updateDraftOrderUI();
  }
}

async function handleApplyButtonClick() {
  playSfx(SFX_EVENTS.UI_CONFIRM);
  if (draftSource === "all") {
    await startFromAllSongs(draftShuffle);
  } else if (draftSource === "favorites") {
    await startFromFavorites(draftShuffle);
  } else if (draftSource === "playlist") {
    if (!draftPlaylistId) return;
    await startFromPlaylist(draftPlaylistId, draftShuffle);
  } else if (draftSource === "picked") {
    const songs = resolvePickedSongs(loadPickedSongIds(), getSongById);
    if (songs.length === 0) return;
    await startFromPickedSongs(songs, draftShuffle);
  } else if (draftSource === "setlist") {
    // 【v451 live】再生元のボタンには無い「セトリ」：順番・シャッフルだけ変えて、同じセトリで始め直す
    await restartFromLastSetlist(draftShuffle);
  }
  setSettingsOpen(false);
}

// ---- 常時表示の再生中エリア ----

function shortSourceLabel(state) {
  if (state.source === "all") return "全曲";
  if (state.source === "favorites") return "お気に入り";
  if (state.source === "playlist") {
    const playlist = state.playlistId ? getPlaylistById(state.playlistId) : null;
    return playlist ? playlist.playlistName || "プレイリスト" : "プレイリスト";
  }
  if (state.source === "picked") return "選んだ曲";
  if (state.source === "setlist") return "セトリ"; // 【v451 live】ライブ履歴・セトリから
  return "";
}

function updateSettingsSummary(state) {
  if (state.status === "idle") {
    elements.settingsSummary.textContent = "再生設定";
    return;
  }
  elements.settingsSummary.textContent = `${shortSourceLabel(state)}・${state.orderLabel}`;
}

function formatSongMeta(song) {
  const parts = [];
  const categoryInfo = CATEGORY_PILL_INFO[song.category];
  if (categoryInfo) parts.push(categoryInfo.text);
  if (song.members) {
    parts.push(song.members.length === 1 ? `歌唱：${song.members[0]}` : `歌唱：${song.members.join("・")}`);
  }
  return parts.join(" ／ ");
}

// 【2026-12-03改訂・音楽のバックグラウンド再生の改善】「読み込み中」（再生を頼んだが、まだ鳴り始めていない）・
// 「外部で停止」（通話・ほかのアプリなど）・「再生できない」を追加した。js/miniPlayer.jsのSTATUS_TEXTと同じ内容。
const STATUS_TEXT = {
  loading: "読み込み中…",
  playing: "再生中",
  paused: "一時停止中",
  interrupted: "一時停止中（外部で停止）",
  finished: "最後まで再生しました",
  error: "再生できませんでした",
};

// リピートの循環ボタン（なし→全体→1曲→なし）。状態は見た目にも一目で分かるよう、
// 選択中は色を塗りつぶし、1曲リピートのときだけ小さな「1」バッジを添える。
function updateRepeatButton(repeatMode) {
  elements.repeatButton.classList.toggle("is-active", repeatMode !== "none");
  const REPEAT_TITLE = { none: "リピート：なし", all: "リピート：全体", one: "リピート：1曲" };
  elements.repeatButton.title = REPEAT_TITLE[repeatMode];
  elements.repeatButton.setAttribute("aria-label", `リピートを切り替える（現在：${REPEAT_TITLE[repeatMode]}）`);

  let badge = elements.repeatButton.querySelector(".continuous-play-repeat-badge");
  if (repeatMode === "one") {
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "continuous-play-repeat-badge";
      badge.textContent = "1";
      elements.repeatButton.appendChild(badge);
    }
  } else if (badge) {
    badge.remove();
  }
}

function renderNowPlaying(state) {
  // hasQueue：再生中・読み込み中・一時停止中・最後まで再生した・再生できない のいずれか（js/continuousPlayEngine.js）
  const hasQueue = state.hasQueue;

  elements.emptyMessage.hidden = state.status !== "empty";
  if (state.status === "empty") {
    elements.emptyMessage.textContent = state.errorMessage;
  }

  elements.seekRow.hidden = !hasQueue;
  elements.controls.hidden = !hasQueue;
  elements.lyricsSection.hidden = !(hasQueue && state.hasLyrics);
  elements.lyricsFullscreenButton.hidden = !(hasQueue && state.hasLyrics);
  elements.queueLink.hidden = !hasQueue;

  // 「次に再生」カード：次の曲が無い場合（リピートなしで最後の曲）は非表示にする。
  const hasNextSong = hasQueue && state.nextSong !== null;
  elements.nextCard.hidden = !hasNextSong;
  if (hasNextSong) {
    elements.nextTitle.textContent = state.nextSong.title;
  }

  if (hasQueue) {
    elements.queueLinkCount.textContent = `${state.queueLength}曲 ›`;
  }

  if (!hasQueue) {
    elements.position.textContent = "";
    elements.songTitle.textContent = "";
    elements.songMeta.textContent = "";
    elements.statusText.textContent =
      // 【2026-12-07 v442 ux-review3】再生設定がすでに開いているときも「開いて」と出ていたため、どちらでも合う言い方にする
      state.status === "idle" ? "再生設定で再生元を選んで、［この内容で再生］を押してください" : "";
    elements.notice.hidden = true;
    renderPlaybackNotice(null);
    return;
  }

  elements.position.textContent = `${state.currentIndex + 1} / ${state.queueLength} 曲`;
  elements.songTitle.textContent = state.currentSong ? state.currentSong.title : "";
  elements.songMeta.textContent = state.currentSong ? formatSongMeta(state.currentSong) : "";
  elements.statusText.textContent = STATUS_TEXT[state.status] ?? "";

  if (state.unavailableCount > 0) {
    elements.notice.hidden = false;
    elements.notice.textContent = `${state.unavailableCount}曲は音源が読み込まれていないため、再生対象から除いています。`;
  } else {
    elements.notice.hidden = true;
  }

  renderPlaybackNotice(state.notice);

  // 読み込み中も「一時停止」ボタンにする（押すと読み込みをやめて止まる）。実際に鳴り始めるまでは「再生中」と書かない。
  elements.toggleButton.classList.toggle("is-playing", state.isActive);
  elements.toggleButton.disabled = state.status === "finished";
  elements.toggleButton.setAttribute("aria-label", state.isActive ? "一時停止する" : "再生する");
  elements.prevButton.disabled = !state.canGoPrevious;
  elements.nextButton.disabled = !state.canGoNext;
}

// 再生が止まった理由と、次にすること（js/continuousPlayEngine.jsのNOTICE_TEXT）。無いときは隠す。
// 同じ文を何度も出し直さない（読み上げ機能で繰り返し読まれないように、文が変わったときだけ書き換える）。
function renderPlaybackNotice(notice) {
  if (!helpElements.playbackNotice) return;
  const text = notice?.text ?? "";
  helpElements.playbackNotice.hidden = text === "";
  if (helpElements.playbackNotice.textContent !== text) helpElements.playbackNotice.textContent = text;
}

function renderState(state) {
  renderNowPlaying(state);
  updateSettingsSummary(state);
  updateRepeatButton(state.repeatMode);
}

// ---- シークバー（収録曲一覧のシーク欄と同じ考え方：<audio>要素へ直接配線する） ----

function formatTime(totalSeconds) {
  const safeSeconds = Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = Math.floor(safeSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function wireSeekBar() {
  const audio = document.getElementById("continuous-play-audio");
  audio.addEventListener("loadedmetadata", () => {
    elements.seekRange.max = audio.duration;
    elements.duration.textContent = formatTime(audio.duration);
  });
  audio.addEventListener("timeupdate", () => {
    elements.seekRange.value = audio.currentTime;
    elements.currentTime.textContent = formatTime(audio.currentTime);
  });
  elements.seekRange.addEventListener("input", () => {
    // 【2026-12-03改訂】<audio>へ直接書かず、再生の仕組み（js/continuousPlay.js）を通す。
    // 本人が動かした位置を知っておき、「曲の終わり→先頭」への移動を曲の切り替えと取り違えないため。
    seekCurrentTrack(elements.seekRange.valueAsNumber);
  });
}

// ---- 「画面を消したときに音楽が止まるときは」（案内・再生の記録・確認用の設定。2026-12-03追加） ----
// これらの要素は、統合のときにjs/main.jsとぶつかりにくいよう、main.jsから渡さずにここでidから取り出す。
const helpElements = {
  playbackNotice: document.getElementById("continuous-play-playback-notice"),
  details: document.getElementById("continuous-play-help"),
  env: document.getElementById("continuous-play-help-env"),
  advice: document.getElementById("continuous-play-help-advice"),
  copyButton: document.getElementById("continuous-play-log-copy-button"),
  showButton: document.getElementById("continuous-play-log-show-button"),
  clearButton: document.getElementById("continuous-play-log-clear-button"),
  status: document.getElementById("continuous-play-log-status"),
  textarea: document.getElementById("continuous-play-log-textarea"),
  devTools: document.getElementById("continuous-play-dev-tools"),
};

// 開発者向けの道具の表示を最新にする関数（道具を出していないときは何もしない）
let refreshDevTools = () => {};

function showHelpStatus(message) {
  helpElements.status.textContent = message;
  helpElements.status.hidden = false;
}

function renderHelpPanel() {
  const environment = getMusicEnvironmentSummary();
  helpElements.env.textContent = `この端末：${environment.description}／ロック画面・通知欄の操作：${environment.mediaSession ? "対応" : "非対応（ブラウザ標準の表示のみ）"}`;
  helpElements.advice.hidden = !environment.advice;
  helpElements.advice.textContent = environment.advice ?? "";
  refreshDevTools();
}

async function handleCopyMusicLog() {
  playSfx(SFX_EVENTS.UI_CLICK);
  const text = getMusicDiagnosticsReportText();
  try {
    // PWA でも使える標準の方法。使えない環境では、記録欄を選んだ状態にして手でコピーしてもらう。
    await navigator.clipboard.writeText(text);
    showHelpStatus(`記録（${getMusicDiagnosticsCount()}件）をコピーしました。そのまま貼り付けて送ってください。`);
  } catch {
    helpElements.textarea.value = text;
    helpElements.textarea.hidden = false;
    helpElements.textarea.focus();
    helpElements.textarea.select();
    showHelpStatus("自動でコピーできませんでした。下の欄が選ばれた状態なので、手でコピーしてください。");
  }
}

function wireHelpPanel() {
  if (!helpElements.details) return; // 古い index.html との組み合わせでも落ちないように
  helpElements.details.addEventListener("toggle", () => {
    if (helpElements.details.open) renderHelpPanel();
  });
  helpElements.copyButton.addEventListener("click", handleCopyMusicLog);
  helpElements.showButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    helpElements.textarea.value = getMusicDiagnosticsReportText();
    helpElements.textarea.hidden = false;
    showHelpStatus(`記録は${getMusicDiagnosticsCount()}件です（新しいものが下）。`);
  });
  helpElements.clearButton.addEventListener("click", () => {
    // 実機で再現させた直後の記録を誤って消さないよう、一度確認する（既存の診断ログ画面と同じ考え方）
    if (!window.confirm("再生の記録をすべて消しますか？（止まった直後は、先に「記録をコピー」してください）")) return;
    playSfx(SFX_EVENTS.UI_CONFIRM);
    clearMusicDiagnostics();
    helpElements.textarea.value = "";
    helpElements.textarea.hidden = true;
    showHelpStatus("記録を消しました。");
  });
  // 開発者向けの道具：アプリの URL に ?musicdev=on を付けて開いた端末だけ出す（?musicdev=off で消える）
  if (helpElements.devTools && applyMusicDevToolsUrlFlag(typeof location !== "undefined" ? location.search : "")) {
    helpElements.devTools.hidden = false;
    refreshDevTools = mountMusicDevTools(helpElements.devTools);
  }
}

// elements: {
//   settingsIconButton: ヘッダーの控えめな設定アイコン（UI/UX再設計で追加）,
//   settingsToggle, settingsSummary, settingsPanel: 常時表示エリア末尾の設定入口とパネル,
//   sourceButtons, orderButtons: 設定内の選択ボタン群（配列。リピートはここから除外）,
//   sourceExplain, orderExplain: 開いたときだけ見せる短い説明文（UI/UX再設計で追加）,
//   favoritesBlock, favoritesOk, favoritesEmpty, favoritesExploreButton: お気に入りの対象曲数表示（UI/UX再設計で追加）,
//   playlistBlock, playlistSummary, playlistSummaryText, playlistPicker, playlistEmptyNotice: プレイリスト選択欄,
//   applyButton: 「この内容で再生」ボタン,
//   position, songTitle, songMeta, statusText, notice: 再生中の各種テキスト,
//   repeatButton: リピート循環ボタン（UI/UX再設計で追加）,
//   seekRow, seekRange, currentTime, duration: シークバー欄,
//   controls, toggleButton, prevButton, nextButton: 操作ボタン,
//   nextCard, nextTitle: 「次に再生」プレビューカード（タップで再生キュー画面へ）,
//   queueLink, queueLinkCount: 「再生キューを見る」入口,
//   lyricsSection, lyricsPanel, lyricsFullscreenButton: 歌詞欄,
//   emptyMessage: 再生元が空のときの案内,
//   onOpenQueue: 「再生キューを見る」・「次に再生」カードが押されたときに呼ばれるコールバック,
//   onExploreFavorites: 「お気に入りを探す」が押されたときに呼ばれるコールバック,
//   pickedBlock, pickedText, pickedEditButton: 「選んだ曲」の数と「曲を選ぶ」入口（2026-11-01 r8-music）,
//   onPickSongs: 「曲を選ぶ」が押されたときに呼ばれるコールバック（「曲を選んで再生」の画面を開く）,
// }
export function initContinuousPlayScreen(newElements) {
  elements = newElements;

  elements.queueLink.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onOpenQueue();
  });
  elements.nextCard.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onOpenQueue();
  });

  elements.settingsToggle.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    setSettingsOpen(!isSettingsOpen);
  });
  elements.settingsIconButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    setSettingsOpen(!isSettingsOpen);
  });

  elements.sourceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      draftSource = button.dataset.source;
      updateDraftSourceUI();
    });
  });

  elements.orderButtons.forEach((button) => {
    button.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      draftShuffle = button.dataset.order === "shuffle";
      updateDraftOrderUI();
    });
  });

  elements.playlistSummary.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    playlistListExpanded = true; // 「変更する」で一覧を展開
    updatePlaylistBlockUI();
  });

  elements.pickedEditButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onPickSongs();
  });

  elements.favoritesExploreButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onExploreFavorites();
  });

  elements.repeatButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    const state = getPlaybackState();
    const currentIndex = REPEAT_CYCLE.indexOf(state.repeatMode);
    const nextMode = REPEAT_CYCLE[(currentIndex + 1) % REPEAT_CYCLE.length];
    setRepeatMode(nextMode);
  });

  elements.applyButton.addEventListener("click", handleApplyButtonClick);

  elements.toggleButton.addEventListener("click", togglePlayPause);
  elements.prevButton.addEventListener("click", goToPrevious);
  elements.nextButton.addEventListener("click", goToNextManually);

  elements.lyricsFullscreenButton.addEventListener("click", () => {
    const state = getPlaybackState();
    const audio = document.getElementById("continuous-play-audio");
    if (state.currentSong && !elements.lyricsPanel.hidden) {
      playSfx(SFX_EVENTS.UI_CLICK);
      openFullscreenLyrics(state.currentSong.title, audio, elements.lyricsPanel);
    }
  });

  wireSeekBar();
  wireHelpPanel();
  onPlaybackStateChange(renderState);
  // 連続再生画面が出たら、ほかの画面（収録曲一覧の「歌詞を見る」・試聴など）に使われて消えていた歌詞を付け直す
  // （以前は、歌詞の欄と全画面ボタンだけが残り、押しても何も起きなかった。2026-12-03 夜の点検で発見）。
  onScreenChange((screenName) => {
    if (screenName === "continuousPlay") refreshContinuousPlayLyrics();
  });
}

// 「曲を選んで再生」の画面から［戻る］で帰ってきたとき（2026-11-01 r8-music）：設定を開き、
// 再生元を「選んだ曲」にした下書きを見せる（選んだ数がすぐ分かり、そのまま「この内容で再生」を押せる）。
// 再生中の曲・キューには触らない（「この内容で再生」を押すまで今の再生はそのまま）。
export function showPickedSourceSettings() {
  setSettingsOpen(true);
  draftSource = "picked";
  updateDraftSourceUI();
  renderState(getPlaybackState());
}

// 連続再生画面を開くたびに呼ぶ。
// prefillを渡すと（プレイリスト詳細・収録曲一覧からの入口）、設定パネルを開かせず、
// その場で指定の再生元から再生を始める。
// prefillが無いときは、今の再生状態をそのまま表示する（再生中ならそのまま、
// 何も始めていなければ設定パネルを開いた状態から始める）。
export function refreshContinuousPlayScreen(prefill) {
  if (prefill) {
    setSettingsOpen(false);
    if (prefill.source === "all") {
      startFromAllSongs(false);
    } else if (prefill.source === "favorites") {
      startFromFavorites(false);
    } else if (prefill.source === "playlist" && prefill.playlistId) {
      startFromPlaylist(prefill.playlistId, false);
    } else if (prefill.source === "picked" && Array.isArray(prefill.songs)) {
      // 「曲を選んで再生」の［順番に再生］［シャッフル］から（2026-11-01 r8-music）
      startFromPickedSongs(prefill.songs, Boolean(prefill.shuffle));
    } else if (prefill.source === "setlist" && Array.isArray(prefill.songs)) {
      // 【v451 live】ライブ履歴・セトリの［セトリ順に聴く］から（セトリの順のまま）
      startFromSetlist(prefill.songs, prefill.label, false);
    }
    return;
  }

  const state = getPlaybackState();
  setSettingsOpen(state.status === "idle");
  renderState(state);
}
