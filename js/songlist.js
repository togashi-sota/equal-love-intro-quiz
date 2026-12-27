// 収録曲一覧画面を組み立てるファイル。
// シングル単位のアコーディオンで曲を一覧し、各曲の試聴もできるようにする。
// クイズ本編の再生（audio.js）とは完全に独立した専用の<audio>要素で再生するため、
// ここでの再生開始・停止はgameStateや採点には一切影響しない。

import { keepScrollAnchor } from "./scrollKeep.js";
import { CATEGORY } from "./data/songs.js";
import { onScreenChange } from "./screens.js"; // 【v438】一覧の画面を開いたときに、まだなら組み立てる
// 【2026-10-31追加】表題曲の行の「CD売上・チャート記録へ」（数値がある作品だけ）
import { CD_SALES_SINGLES, CD_SALES_ALBUMS } from "./data/cdSales.js";
const CD_SALES_WORK_IDS = new Set([...CD_SALES_SINGLES, ...CD_SALES_ALBUMS].map((entry) => entry.workId));
import { hasAudioSource } from "./data/audioMetadata.js";
// 【2026-12-05 v438・CONTRACTS F】曲の準備の状態（公式発表済み・発売前・MV公開済み・音源/歌詞/コールの準備・クイズに出るか）
import { getSongReadiness, buildSongReadinessLine, todayInJapanForSongs } from "./songReadiness.js";
import { buildAutoAnnouncedSongsSection } from "./announcedSongsSection.js";
import { getAutoFeedSnapshot, onAutoFeedDataChange } from "./autoFeedData.js";
import { getAudioBlob } from "./audioStorage.js";
import { buildNoAudioNotice } from "./dataImportPrompt.js"; // 【v450 decide】音源の無い端末で［▶］を押したときの案内（P1 案B）
import { loadLyricsForSong, destroyLyricsSync } from "./lyricsSync.js";
import { openFullscreenLyrics } from "./lyricsFullscreen.js";
import { isLyricsQuizEligibleSong } from "./lyricsQuizQuestionBuilder.js";
import { buildMvThumbnailElement } from "./youtubeThumbnail.js";
import { onYoutubeConsentGranted, onYoutubeConsentRevoked } from "./youtubeConsentState.js";
import { buildYoutubeConsentHint } from "./youtubeConsentHint.js";
import { songVideoLabel } from "./songVideo.js"; // 【v451 review】サムネイルが読めないときの代わりの表示に動画の種類の名前
// 【2026-10-27追加】センターの根拠の表示（「ライブでの披露」は2026-10-28に【ライブ】ページへ移した）
import { classifyCenter, formatCenterLine, createCenterEstimateBadge } from "./centerChart.js";
import { participationNoteLine } from "./songParticipation.js";
import {
  isFavoriteSong,
  toggleFavoriteSong,
  areAllFavoriteSongs,
  isAnyFavoriteSong,
  addFavoriteSongs,
  removeFavoriteSongs,
} from "./favoriteSongs.js";
import { getPlaylists, createPlaylist, addSongToPlaylist } from "./playlists.js";
import { registerPlaybackStopper, notifyPlaybackStarting } from "./playbackCoordinator.js";
// この画面内で完結する操作（試聴・お気に入り・プレイリスト追加・タブ切替等）に効果音を鳴らすため追加。
import { SFX_EVENTS, playSfx } from "./soundManager.js";

// 試聴を10秒戻す/送るときの秒数。
const SEEK_SKIP_SECONDS = 10;

// 【2026-09-15移設・本人指示：パーティー対戦の曲選択をオンライン対戦と同じ操作感へ】カテゴリバッジの定義
// （CATEGORY_PILL_INFO）と、シングルごとの区分け（resolveSongGroup／buildSongGroups）は、DOMに一切触れない
// js/songGrouping.js へ移した（normalizeForSearch を js/songSearch.js へ移したのと同じ理由：このファイルは
// モジュール読み込み時に DOM へ触れるため tests.html から import できない。共通部品 js/songGroupSelectList.js と
// そのテストが、DOM に依存しない置き場所を必要とした）。既存の呼び出し元（customQuizScreen.js・
// onlineBattleSongPicker.js 等）は引き続きこのファイルから import できるよう、ここで再export している（仕様・挙動は無変更）。
import { CATEGORY_PILL_INFO, buildSongGroups } from "./songGrouping.js";
export { CATEGORY_PILL_INFO, buildSongGroups };

// 【2026-09-15移設・本人指示：パーティー対戦の音声回答】曲名検索の正規化（normalizeForSearch）と
// 一致判定（songMatchesSearch）は、DOMに一切触れない純粋関数だけを集めたjs/songSearch.jsへ移した。
// 理由：このファイル（songlist.js）はモジュール読み込み時に#preview-audio等のDOM要素へ直接触れる
// ため、tests.htmlのようなDOMを持たない環境からimportできない。音声回答の曲名マッチング
// （js/songNameMatcher.js）はこの2関数を土台にしており、そちらをテストできるようにするには
// DOMに依存しない置き場所が必要だった。既存の呼び出し元（customQuizScreen.js・
// onlineBattleSongPicker.js・answerPoolBrowseUi.js・onlineLyricsQuizBattleScreen.js）は
// 引き続きこのファイルからimportできるよう、ここで再export している（仕様・挙動は無変更）。
import { normalizeForSearch, songMatchesSearch } from "./songSearch.js";
// 【2026-12-15 v450 data】公式 MV が無い曲の動画（振り付け動画など）を「MV」と呼ばない
import { songVideoButtonLabel, songVideoLinkLabel } from "./songVideo.js";
import { createInfoReportEntry } from "./infoReportPanel.js"; // 【v451 report】「この情報が違うかも」
import { songReportFields } from "./infoReport.js";
export { normalizeForSearch, songMatchesSearch };

// 【2026-08-31新設・オンライン対戦「歌詞クイズ」全曲プール用】50音の行ごとに曲を
// ジャンプできる索引バーのための行分け定義。小さい文字（ぁぃぅ等）・濁音・半濁音は、
// 見出しとしては清音と同じ行にまとめる（辞書・五十音表の一般的な並びに合わせた）。
// 「わ行」には「ん」も含める（「ん」だけの専用行を作ると1文字のためのタブになり
// 煩雑なため、実用上は「わ」行の続きとして扱う）。
export const GOJUON_ROWS = [
  { key: "a", label: "あ", chars: "あいうえおぁぃぅぇぉ" },
  { key: "ka", label: "か", chars: "かきくけこがぎぐげご" },
  { key: "sa", label: "さ", chars: "さしすせそざじずぜぞ" },
  { key: "ta", label: "た", chars: "たちつてとだぢづでどっ" },
  { key: "na", label: "な", chars: "なにぬねの" },
  { key: "ha", label: "は", chars: "はひふへほばびぶべぼぱぴぷぺぽ" },
  { key: "ma", label: "ま", chars: "まみむめも" },
  { key: "ya", label: "や", chars: "やゆよゃゅょ" },
  { key: "ra", label: "ら", chars: "らりるれろ" },
  { key: "wa", label: "わ", chars: "わをんゎ" },
];

// 曲名（またはsearchReading）の先頭文字から、GOJUON_ROWSのどの行に属するかを求める。
// normalizeForSearch()でカタカナ→ひらがな変換済みの文字列を見るため、読み仮名が
// カタカナで書かれていても正しく行分けできる。数字・英字など、どの行にも属さない
// 先頭文字の場合はnullを返す（「すべて」タブでのみ見つかる曲として扱う）。
export function deriveGojuonRowKey(text) {
  const normalized = normalizeForSearch(text ?? "");
  const firstChar = normalized[0];
  if (!firstChar) return null;
  return GOJUON_ROWS.find((row) => row.chars.includes(firstChar))?.key ?? null;
}

// 【2026-09-15新設・本人指示：50音ジャンプ後は表示順も五十音順にする】日本語の
// 五十音順に文字列を比較できるCollator（Intl.Collator、"ja"ロケール）を使い回す。
// 生成コストがあるため、呼び出しのたびに new せず1つだけ保持する。
const gojuonCollator = new Intl.Collator("ja");

// 曲データ（{ searchReading?, title }を持つオブジェクト）の配列を、読み仮名
// （無ければ曲名）を基準にした自然な五十音順へ並び替えた「新しい配列」を返す
// （元の配列は書き換えない）。通常表示（既存のランダム順・シャッフル順）には使わず、
// 「50音ジャンプで絞り込んだグループの中だけ見やすくする」用途に限定する
// （本人指示：正解位置のランダム性は出題プール全体の並びで担保されており、
// グループ内の表示順を並び替えても公平性には影響しない）。
export function sortSongsByReading(songs) {
  return [...songs].sort((a, b) => {
    const readingA = normalizeForSearch(a.searchReading ?? a.title);
    const readingB = normalizeForSearch(b.searchReading ?? b.title);
    return gojuonCollator.compare(readingA, readingB);
  });
}

const previewAudioElement = document.getElementById("preview-audio");
const groupsContainerElement = document.getElementById("songlist-groups");
const totalCountElement = document.getElementById("songlist-total-count");
const breakdownElement = document.getElementById("songlist-breakdown");
const searchInputElement = document.getElementById("songlist-search-input");
const searchClearButtonElement = document.getElementById("songlist-search-clear-button");
const searchFieldRowElement = document.querySelector(".search-field-row");
const noResultsElement = document.getElementById("songlist-no-results-notice");
const totalCountChipElement = document.querySelector("#songlist-screen .total-count-chip");

// 作品単位のお気に入り一括登録/解除を行ったときの、短時間だけ表示する完了案内。
// js/customQuizPresetsScreen.jsのshowPresetActionBanner()と同じ考え方（2026-08-04追加）。
const actionBannerElement = document.getElementById("songlist-action-banner");
let actionBannerHideTimeoutId = null;
const ACTION_BANNER_DISPLAY_MS = 3000;

function showSonglistActionBanner(message) {
  actionBannerElement.textContent = message;
  actionBannerElement.hidden = false;
  if (actionBannerHideTimeoutId !== null) {
    clearTimeout(actionBannerHideTimeoutId);
  }
  actionBannerHideTimeoutId = setTimeout(() => {
    actionBannerElement.hidden = true;
    actionBannerHideTimeoutId = null;
  }, ACTION_BANNER_DISPLAY_MS);
}

// お気に入りタブ関連のDOM要素（2026-08-04追加）。
const tabAllButtonElement = document.getElementById("songlist-tab-all");
const tabFavoritesButtonElement = document.getElementById("songlist-tab-favorites");
const favoritesContainerElement = document.getElementById("songlist-favorites-container");
const favoritesCountElement = document.getElementById("songlist-favorites-count");
const favoritesListElement = document.getElementById("songlist-favorites-list");
const favoritesEmptyNoticeElement = document.getElementById("songlist-favorites-empty-notice");

// プレイリスト追加モーダル関連のDOM要素（2026-08-04追加）。
const addToPlaylistModalElement = document.getElementById("add-to-playlist-modal");
const addToPlaylistModalCloseButtonElement = document.getElementById("add-to-playlist-modal-close-button");
const addToPlaylistSongNameElement = document.getElementById("add-to-playlist-song-name");
const addToPlaylistListElement = document.getElementById("add-to-playlist-list");
const addToPlaylistEmptyNoticeElement = document.getElementById("add-to-playlist-empty-notice");
const addToPlaylistNewNameInputElement = document.getElementById("add-to-playlist-new-name-input");
const addToPlaylistNewButtonElement = document.getElementById("add-to-playlist-new-button");

// 今まさに試聴中の行のDOM要素。試聴していないときはnull。
let currentlyPlayingRowElement = null;

// 「歌詞を見る」で歌詞パネルだけを開いている行のDOM要素（音源が未読み込みで試聴はできない
// 状態）。試聴中の行はcurrentlyPlayingRowElementで管理するため、この2つは同時に同じ行を
// 指すことはない（2026-08-25追加、詳細は17-12章）。
let currentLyricsOnlyRowElement = null;

// 曲名検索の検索語。表示（どの行・シングルを見せるか）だけに関わる。
let searchQuery = "";

// 「すべての曲」「お気に入り」タブの現在の選択状態。
let activeTab = "all";

// 連続再生画面への入口（「連続再生で聴く」リンク）が、今どちらのタブを再生元にすべきか
// 判断するために参照する（2026-08-04追加）。
export function getActiveSonglistTab() {
  return activeTab;
}

// renderSongList()に渡された曲データ一式。タブ切替・お気に入り一覧の再描画に使い回す。
let allSongsRef = [];

// 「＋プレイリストに追加」モーダルを開いたときの対象曲。閉じたらnullに戻す。
let pendingAddToPlaylistSong = null;

// 試聴用に作った再生用URL。次の曲に切り替える・試聴を止めるたびに解放する
// （audio.jsのcurrentObjectUrlと同じ考え方）。
let currentPreviewObjectUrl = null;

function releaseCurrentPreviewObjectUrl() {
  if (currentPreviewObjectUrl !== null) {
    URL.revokeObjectURL(currentPreviewObjectUrl);
    currentPreviewObjectUrl = null;
  }
}


// 試聴に失敗したときの一言（音源は読み込み済みなのに鳴らなかった曲）
export const SONG_PREVIEW_ERROR_TEXT = "この曲を再生できませんでした。もう一度 ▶ を押してください。続くときは、ホームの「データを追加・更新」から音源を読み込み直してください";

// 歌唱メンバー欄の文字列を組み立てる。1人ならソロ表記、2人以上は「・」区切り。
// membersフィールドがない曲（表題曲・全員曲）では呼び出さない。
function formatMembersLine(members) {
  if (members.length === 1) {
    return `歌唱：${members[0]}（ソロ）`;
  }
  return `歌唱：${members.join("・")}`;
}

// センター欄の文字列（formatCenterLine）は js/centerChart.js へ移した（2026-10-27。tests.html から確かめられるようにするため）。

// 秒数を「分:秒」の表示用文字列にする（例: 65秒 → "1:05"）。
function formatTime(totalSeconds) {
  const safeSeconds = Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = Math.floor(safeSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// 行が「試聴対象として選択されているか」の見た目（背景・シークバーの表示）を切り替える。
// 一時停止中もこの状態は維持したいため、「実際に音が鳴っているか」の判定
// （syncRowAudioPlayingIcon）とはあえて分離している。
// SVG要素はhidden属性・hiddenプロパティの反映がブラウザによって不安定なため、
// より確実なクラスベースの表示切り替えに統一している。
function setRowPlayingState(rowElement, isPlaying) {
  rowElement.classList.toggle("is-playing", isPlaying);
  rowElement.classList.remove("is-audio-paused"); // 選択し直すたびに、アイコンの状態を一旦リセットする
  rowElement.querySelector(".track-seek").hidden = !isPlaying;
  // 全画面表示ボタンは、歌詞データが実際に見つかったときだけplayPreview()側で表示する
  // （曲を選び直すたびに、まず非表示へリセットしておく。Overture等、歌詞が無い曲では
  // ボタン自体を出さないための対応。2026-08-03）。
  rowElement.querySelector(".lyrics-fullscreen-open-button").hidden = true;
}

// 再生/一時停止アイコンの切り替えだけを、audio.pausedの実際の値から行う。
// 「行が選択中か」とは別に管理することで、一時停止してもシークバー・歌詞パネルは
// そのまま維持され、アイコンだけが正しく切り替わる（.track-row.is-playing.is-audio-paused
// というCSSの組み合わせで、選択中かつ一時停止中の見た目を表現する）。
function syncRowAudioPlayingIcon() {
  if (!currentlyPlayingRowElement) return;
  currentlyPlayingRowElement.classList.toggle("is-audio-paused", previewAudioElement.paused);
}

// 「この曲を再生できませんでした」の小さな案内文の表示・非表示を切り替える
// （2026-09-05追加。createTrackRow()側で常に要素自体は作ってあるので、ここではhiddenの
// 切り替えだけを行う）。
function setPlaybackErrorNoteVisible(rowElement, isVisible) {
  const noteElement = rowElement.querySelector(".track-playback-error-note");
  if (noteElement) noteElement.hidden = !isVisible;
}

// 【v450 decide・本人の判断 P1＝案B】この端末に音源が無い曲の［▶］を押したときだけ、曲名の下に
// 「この端末に音源がありません。［データを追加・更新へ］」を出す（前は静かに何もしなかった）。
// 要素は押したときに1回だけ作る（一覧の80曲以上の行に、使わないボタンを作っておかない）。確認画面は出さない。
function setNoAudioNoteVisible(rowElement, isVisible) {
  let noteElement = rowElement.querySelector(".track-no-audio-note");
  if (!noteElement) {
    if (!isVisible) return;
    noteElement = buildNoAudioNotice({ className: "track-meta-line track-no-audio-note" });
    const errorNote = rowElement.querySelector(".track-playback-error-note");
    if (errorNote) errorNote.after(noteElement);
    else rowElement.querySelector(".track-title")?.after(noteElement);
  }
  noteElement.hidden = !isVisible;
}

// 行のシークバー・時間表示を初期状態（0秒）に戻す。
function resetRowSeekUI(rowElement) {
  const rangeElement = rowElement.querySelector(".seek-range");
  rangeElement.value = 0;
  rowElement.querySelector(".seek-current").textContent = formatTime(0);
  rowElement.querySelector(".seek-duration").textContent = formatTime(0);
}

// 試聴中の曲を止める。収録曲一覧画面から離れるとき（戻るボタン）・
// 再生中の曲のアコーディオンを閉じたときにも必ず呼ぶ。
// 同期歌詞パネル（js/lyricsSync.js）の後片付けも、必ずここで一緒に行う
// （試聴を止めるすべての場面で、歌詞パネルの表示・イベント購読も確実に消えるようにするため）。
//
// destroyLyricsSync()は、currentlyPlayingRowElementがある（＝実際にこの収録曲一覧が
// 歌詞パネルを表示していた）ときだけ呼ぶ。lyricsSync.jsは呼び出し元を問わない単一の
// 状態を持つ設計のため、ここを無条件に呼ぶと、他の画面（ライブコールモード等）が
// notifyPlaybackStarting()経由でこの関数を呼んだだけで、収録曲一覧では何も再生していないのに
// 他の画面の歌詞パネルまで巻き込んで消してしまう不具合があった（2026-08-06発見・修正）。
export function stopSongListPreview() {
  previewAudioElement.pause();
  previewAudioElement.currentTime = 0;
  releaseCurrentPreviewObjectUrl();
  // 【2026-08-25追記・重要】releaseCurrentPreviewObjectUrl()はcreateObjectURL()で発行した
  // URLを無効化するだけで、<audio>要素自身のsrc属性はそれまでのblob URLを指したまま残る。
  // 多くのブラウザは一度読み込んだメディアデータを内部に保持しているため、revokeObjectURL()
  // した後でも、そのまま.play()すると前の曲がそのまま鳴ってしまうことがある。
  // 「歌詞を見る」機能の追加で、playPreview()を経由せず.play()が呼ばれうる経路
  // （歌詞全画面の再生ボタン）ができたことでこの問題が表面化した（詳細は17-12章）。
  // srcを確実に空にしてload()し、次にplayPreview()が新しいsrcを設定するまで
  // 何も再生できない状態に完全リセットする。
  previewAudioElement.removeAttribute("src");
  previewAudioElement.load();
  if (currentlyPlayingRowElement) {
    destroyLyricsSync();
    setRowPlayingState(currentlyPlayingRowElement, false);
    resetRowSeekUI(currentlyPlayingRowElement);
    currentlyPlayingRowElement = null;
  }
  // 「歌詞を見る」で音源無しのまま開いていた行があれば、それも一緒に閉じる
  // （2026-08-25追加。試聴の開始・切り替えのたびに必ずこの関数を通るため、ここで一括して
  // 片付けることで、他の行を開いたときに前の行の歌詞パネルが開いたまま残ってしまう
  // 不具合を防ぐ。詳細は17-12章）。
  if (currentLyricsOnlyRowElement) {
    closeLyricsViewPanel(currentLyricsOnlyRowElement);
    currentLyricsOnlyRowElement = null;
  }
}

// 「歌詞を見る」で開いた歌詞パネル（音源無しの閲覧のみの状態）を閉じる。
// 「歌詞データがありません」の案内表示だけの場合はlyricsSync.js側は何も繋がっていないが、
// 歌詞が見つかって表示中の場合はlyricsSync.jsの購読・状態が残っているため、
// destroyLyricsSync()は常に呼ぶ（何も繋がっていなければ安全に無視される設計）。
function closeLyricsViewPanel(rowElement) {
  destroyLyricsSync();
  const lyricsPanel = rowElement.querySelector(".track-lyrics");
  const fullscreenButton = rowElement.querySelector(".lyrics-fullscreen-open-button");
  lyricsPanel.hidden = true;
  lyricsPanel.textContent = "";
  delete lyricsPanel.dataset.emptyState;
  fullscreenButton.hidden = true;
}

registerPlaybackStopper("preview", stopSongListPreview);

// 指定した曲の試聴を開始する。
// クイズ本編と同じ考え方で、introLeadInSecがある曲は無音区間を飛ばして頭出しする。
// 音源はIndexedDB（audioStorage.js）から取得するため非同期処理になる。
// 未読み込みの曲の場合は、再生中の見た目にはせず、曲名の下に「この端末に音源がありません」と
// 音源を入れる画面へのボタンだけを出す（【v450 decide】本人の判断 P1＝案B。前は静かに何もしなかった）。
async function playPreview(song, rowElement) {
  // 【QAで発見・修正：2026-09-07】IndexedDB自体が読み取りに失敗した場合（getAudioBlobが
  // 例外を投げた場合）にtry/catchが無く、未処理のPromise rejectionになっていた。
  // このファイルは「未読み込みの曲は静かに何もしない」という既存方針のため、
  // IndexedDBの読み取り失敗も同じ扱い（blobが無い場合と同じ早期return）にする。
  let blob;
  try {
    blob = await getAudioBlob(song.id);
  } catch (error) {
    console.warn("試聴用の音源の読み込みに失敗しました", error);
    return;
  }
  if (!blob) {
    // 【v450 decide】音源が無い：前の「再生できませんでした」は消して、音源が無いことと入れ方だけを伝える
    setPlaybackErrorNoteVisible(rowElement, false);
    setNoAudioNoteVisible(rowElement, true);
    return;
  }
  setNoAudioNoteVisible(rowElement, false);

  // 試聴の音声を鳴らす直前に、クイズ・連続再生など他の音声を止める
  // （playbackCoordinator.js参照、2026-08-04追加）。
  notifyPlaybackStarting("preview");

  // 今回は「読み込み済みなのに再生に失敗した」ケースかどうかをこれから判定するので、
  // 前回このボタンを押したときに出た案内文が残っていれば、いったん消しておく
  // （2026-09-05追加）。
  setPlaybackErrorNoteVisible(rowElement, false);

  releaseCurrentPreviewObjectUrl();
  currentPreviewObjectUrl = URL.createObjectURL(blob);

  previewAudioElement.onloadedmetadata = () => {
    previewAudioElement.currentTime = song.introLeadInSec || 0;
    const rangeElement = rowElement.querySelector(".seek-range");
    rangeElement.max = previewAudioElement.duration;
    rowElement.querySelector(".seek-duration").textContent = formatTime(previewAudioElement.duration);
  };
  previewAudioElement.src = currentPreviewObjectUrl;

  previewAudioElement.play().catch(() => {
    // 試聴は補助機能なので、大げさなエラー画面やロビー移動などはしない、という既存方針は
    // 変えないが、「押しても本当に何も起きていないように見える」状態は分かりにくいという
    // 指摘を受け、曲名の下に小さな案内文だけ出すようにした（2026-09-05追加。
    // 音源が未読み込みの場合はこの関数の先頭の`if (!blob)`の分岐（【v450】音源が無い案内を出して抜ける）で既に抜けているため、
    // ここに来るのは「読み込み済みなのに再生できなかった」場合だけに絞られる）。
    setRowPlayingState(rowElement, false);
    setPlaybackErrorNoteVisible(rowElement, true);
    currentlyPlayingRowElement = null;
  });

  currentlyPlayingRowElement = rowElement;
  setRowPlayingState(rowElement, true);

  // 歌詞データがある曲だけ、同期歌詞パネルを表示する（ない曲では静かに何もしない）。
  // 全画面表示ボタンも、実際に歌詞データが見つかった曲だけ表示する
  // （曲IDのハードコードではなく、データの有無で自動判定する。2026-08-03）。
  loadLyricsForSong(song.id, previewAudioElement, rowElement.querySelector(".track-lyrics")).then(
    (lyricsFound) => {
      if (currentlyPlayingRowElement !== rowElement) return; // 切り替わった後の古い結果は無視する
      rowElement.querySelector(".lyrics-fullscreen-open-button").hidden = !lyricsFound;
    }
  );
}

// 再生ボタンを押したときの処理。
// 今まさに試聴中の行をもう一度押した場合は一時停止/再開を切り替え（位置・歌詞パネルは維持）、
// 別の行（または何も試聴していない状態）から押した場合は、前の曲を完全に止めてから新しい曲を再生する。
function handlePlayButtonClick(song, rowElement) {
  playSfx(SFX_EVENTS.UI_CLICK);
  const isThisRowPlaying = currentlyPlayingRowElement === rowElement;
  if (isThisRowPlaying) {
    if (previewAudioElement.paused) {
      // 【2026-08-25追記】「歌詞を見る」から音源を読み込み済み・一時停止中の行を、
      // そのままこの再生ボタンで再開するケースも通るため、srcが無い場合でも
      // 未処理rejectionでコンソールを汚さないよう安全策を追加（lyricsFullscreen.jsと同じ対応）。
      // 2026-09-05追加：再開の一発目も、playPreview()と同じく失敗時だけ小さな案内文を出す
      // （一度再生できていた行がここで急に失敗するのは稀だが、分かりにくい無反応を防ぐため）。
      previewAudioElement.play().catch(() => {
        setRowPlayingState(rowElement, false);
        setPlaybackErrorNoteVisible(rowElement, true);
        currentlyPlayingRowElement = null;
      });
    } else {
      previewAudioElement.pause();
    }
    return;
  }
  stopSongListPreview();
  playPreview(song, rowElement);
}

// 「歌詞を見る」ボタンの処理：試聴を開始しなくても、その曲の歌詞だけを確認できるようにする
// （2026-08-25追加、本人指示）。
//
// 【2026-08-25改訂・重要】当初は音源(src)を一切読み込まずlyricsSync.jsだけを繋ぐ設計だったが、
// それだと歌詞全画面の再生ボタンを押しても何も起こらない（音源未読み込みのため）か、
// 最悪の場合previewAudioElementに残っていた「前に試聴した別の曲」がそのまま再生されてしまう
// 不具合があった（stopSongListPreview()がsrcをクリアしていなかったことが根本原因。
// 詳細は17-12章、stopSongListPreview()側も併せて修正済み）。
// 今回から、歌詞が見つかった曲は音源も一時停止の状態で読み込んでおき、この行を正式に
// 「現在の行」（currentlyPlayingRowElement）にする。こうすることで、歌詞全画面・通常の
// 再生ボタンのどちらからも、試聴時と全く同じ仕組み（同じsrc・同じ状態管理）でその場から
// 再生を始められる。音源が未読み込みの端末では、従来どおり歌詞の閲覧だけができる状態のまま
// 静かに何もしない（エラーにはしない、既存の一貫した方針）。
async function handleLyricsViewButtonClick(song, rowElement) {
  playSfx(SFX_EVENTS.UI_CLICK);
  const lyricsPanel = rowElement.querySelector(".track-lyrics");
  const fullscreenButton = rowElement.querySelector(".lyrics-fullscreen-open-button");

  // すでにこの行が開いている（試聴中＝currentlyPlayingRowElement、または音源無しで
  // 歌詞だけ閲覧中＝currentLyricsOnlyRowElement）なら、もう一度押すと完全に閉じる（トグル）。
  if (currentlyPlayingRowElement === rowElement || currentLyricsOnlyRowElement === rowElement) {
    stopSongListPreview();
    return;
  }

  // 他に開いている行（試聴中／歌詞のみ閲覧中のどちらでも）があれば、まずしっかり閉じる。
  // 【2026-08-25修正・重要】以前はcurrentlyPlayingRowElementしか見ていなかったため、
  // 「歌詞データがありません」の行を開いたまま別の行の歌詞を見ると、前の行の案内表示が
  // 残ってしまう不具合があった。stopSongListPreview()側でcurrentLyricsOnlyRowElementも
  // まとめて片付けるよう修正済みなので、常にこれを呼べば両方のケースが正しく閉じる
  // （詳細は17-12章）。
  stopSongListPreview();

  const lyricsFound = await loadLyricsForSong(song.id, previewAudioElement, lyricsPanel);
  if (!lyricsFound) {
    // 歌詞データが端末に入っていない曲では、押せなかったことが分かる案内だけ出す
    // （エラー表示にはしない、既存の一貫した方針）。
    lyricsPanel.hidden = false;
    lyricsPanel.textContent = "歌詞データがありません";
    lyricsPanel.dataset.emptyState = "true";
    currentLyricsOnlyRowElement = rowElement;
    return;
  }
  fullscreenButton.hidden = false;

  // 【2026-08-29変更】本人指示：「歌詞を見る」は行内の簡易表示だけで止めず、既存の全画面歌詞
  // 表示（js/lyricsFullscreen.js、行の「全画面表示」ボタンと同じ仕組み）へ直接進む。
  // openFullscreenLyrics()はaudio要素にまだsrc（再生対象）が無くても安全に動く設計
  // （同ファイルのコメント参照）なので、この直後に始まる音源の非同期読み込みを待たずに
  // 呼んでよい。歌詞パネル自体はこの後も更新され続けるが、全画面側は同じlyricsPanel要素を
  // 参照しているだけなので、closeFullscreenLyrics()で元の位置へ戻る際も辻褄が合う。
  openFullscreenLyrics(song.title, previewAudioElement, lyricsPanel);

  // ここから、音源があれば一時停止の状態で読み込む（自動再生はしない）。
  // この行を正式に「現在の行」にすることで、通常の再生ボタン・シークバー・他の行へ
  // 切り替えたときの後片付けも、試聴時と完全に同じ仕組みで安全に処理される。
  const blob = await getAudioBlob(song.id);
  if (lyricsPanel.hidden) return; // 読み込み中に閉じられていたら何もしない（安全策）
  if (!blob) {
    // 音源未読み込みの端末では、歌詞の閲覧だけができる状態のまま
    // （this行を「歌詞のみ閲覧中」として記録し、他の行を開いたときに正しく片付けられるようにする）。
    currentLyricsOnlyRowElement = rowElement;
    return;
  }

  currentlyPlayingRowElement = rowElement;
  releaseCurrentPreviewObjectUrl();
  currentPreviewObjectUrl = URL.createObjectURL(blob);
  previewAudioElement.onloadedmetadata = () => {
    previewAudioElement.currentTime = song.introLeadInSec || 0;
    const rangeElement = rowElement.querySelector(".seek-range");
    rangeElement.max = previewAudioElement.duration;
    rowElement.querySelector(".seek-duration").textContent = formatTime(previewAudioElement.duration);
  };
  previewAudioElement.src = currentPreviewObjectUrl;
  setRowPlayingState(rowElement, true);
  fullscreenButton.hidden = false; // setRowPlayingState()が一旦hiddenへ戻すため、再度表示する
  rowElement.classList.add("is-audio-paused"); // まだ再生していない（一時停止扱い）ことを見た目にも反映
}

// 試聴中の再生位置を、今何秒かに合わせてシークバー・時間表示に反映する。
// previewAudioElementのtimeupdateイベントで1回だけ登録し、
// 今再生中の行だけを更新する（81行分のイベントリスナーを作らない）。
previewAudioElement.addEventListener("timeupdate", () => {
  if (!currentlyPlayingRowElement) return;
  currentlyPlayingRowElement.querySelector(".seek-range").value = previewAudioElement.currentTime;
  currentlyPlayingRowElement.querySelector(".seek-current").textContent = formatTime(previewAudioElement.currentTime);
});

// 再生/一時停止アイコンとイコライザー演出を、実際の再生状態に確実に同期させる
// （ボタン操作だけでなく、何らかの理由でブラウザ側から再生/一時停止された場合にも対応するため）。
previewAudioElement.addEventListener("play", syncRowAudioPlayingIcon);
previewAudioElement.addEventListener("pause", syncRowAudioPlayingIcon);

// 【2026-12-03 夜・音楽の点検で追加】試聴の音が鳴り始めたら、連続再生など他の音声を止める（二重に鳴らさない）。
// playPreview()は鳴らす前に知らせているが、「歌詞を見る」から開いた行の ▶・歌詞の全画面の ▶・一時停止からの
// 再開は play() を直接呼ぶため、連続再生と同時に鳴っていた。どの経路でも必ず通る play の知らせで止める。
// 他の音声を止めるだけで、自分（試聴）は止めない（"preview" は除かれる）。
previewAudioElement.addEventListener("play", () => notifyPlaybackStarting("preview"));

// 1曲分の行（再生ボタン・曲名・歌唱メンバー/センター/説明・再生中表示・シークバー・カテゴリバッジ）を作る。
// options.playlistControls を渡すと、プレイリスト詳細画面用の「上へ/下へ/削除」ボタンを追加する
// （js/playlistScreen.jsから再利用するため。渡さなければ収録曲一覧と同じ見た目になる。2026-08-04）。
export function createTrackRow(song, options = {}) {
  const { playlistControls } = options;
  const row = document.createElement("div");
  row.className = "track-row";
  // お気に入りボタンの状態を、収録曲一覧・お気に入り一覧・プレイリスト画面など
  // 複数箇所に同じ曲の行が同時に存在していても一括で同期できるよう、曲idを持たせておく
  // （syncFavoriteButtons参照。2026-08-04）。
  row.dataset.songId = song.id;
  // 曲名検索で読み仮名・別名（愛称）も対象にできるよう、行のdata属性に持たせておく
  // （読み仮名を持たない曲はsong.searchReadingがundefinedなので、空文字列にしておく。
  // 別名は文字列と{ text, reading }オブジェクトが混在する配列のため、JSON文字列として
  // 保持する。customQuizScreen.jsの選曲行と同じパターン）。
  row.dataset.searchReading = song.searchReading ?? "";
  row.dataset.searchAliases = JSON.stringify(song.searchAliases ?? []);

  // 音源がまだ存在しない曲（hasAudioSource参照）では、再生できるように見えるボタンを
  // 出さない（本人指示・2026-08-17：「押せる・再生できると勘違いしない表示にする」）。
  // 同じ32px円形の場所に、押せないことが見た目でも分かる非活性プレースホルダーを置き、
  // 他の行と左端の位置が揃うようにする（.play-button-placeholder、CSS側でopacityを下げる）。
  const audioAvailable = hasAudioSource(song);
  let playButton;
  if (audioAvailable) {
    playButton = document.createElement("button");
    playButton.type = "button";
    playButton.className = "play-button";
    playButton.setAttribute("aria-label", `${song.title}を再生`);
    playButton.innerHTML = `
      <svg class="icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>
      <svg class="icon-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
    `;
    playButton.addEventListener("click", () => handlePlayButtonClick(song, row));
  } else {
    playButton = document.createElement("span");
    playButton.className = "play-button play-button-placeholder";
    playButton.setAttribute("aria-hidden", "true");
  }

  const infoBlock = document.createElement("div");
  infoBlock.className = "track-info";

  const titleElement = document.createElement("span");
  titleElement.className = "track-title";
  titleElement.textContent = song.title;
  infoBlock.appendChild(titleElement);

  // 音源が無い曲は、試聴・同期歌詞のどちらも（歌詞パネルは試聴中にしか出せない構造のため）
  // 実質的に利用できないので、1つの案内文にまとめて表示する
  // （本人指示：「音源・歌詞Coming Soon」のようにまとめてもよい）。
  // 【2026-12-05 v438】「音源・歌詞 Coming Soon」の1行を、準備の状態の札に置き換えた（公式発表済み・発売前・MV公開済みと、
  // 音源・歌詞・コールのどれがまだか・クイズには出ないこと）。音源のある普通の曲は、発売前のときだけ札を出す。
  const readinessLine = buildSongReadinessLine(getSongReadiness(song, { today: todayInJapanForSongs() }), {
    className: "track-meta-line track-audio-status-note song-readiness-line",
  });
  if (readinessLine) infoBlock.appendChild(readinessLine);

  // 【2026-09-05追加・本人指示：試聴の無音失敗が分かりにくい問題への対応】
  // 「音源・歌詞 Coming Soon」（=この端末に音源が未読み込み。上のaudioStatusElement）とは別に、
  // 「この端末に音源は読み込み済みなのに、実際の再生には失敗した」場合だけの案内文。
  // 上のComing Soon表示とは意味が異なる（未読み込み vs 読み込み済みだが再生失敗）ため、
  // audioAvailableの値に関わらず要素自体は常に作っておき（曲を選び直すたびに毎回作り直す
  // 手間を避けるため）、普段はhiddenにしておいてplayPreview()の再生失敗時だけ表示する。
  // 「試聴は補助機能なのでエラー表示は出さない」という既存方針自体は変えていない
  // （大きなエラー画面やロビー強制移動などはしない。曲名の下に小さく添えるだけ）。
  const playbackErrorNoteElement = document.createElement("span");
  playbackErrorNoteElement.className = "track-meta-line track-playback-error-note";
  // 【v454 ui3・§11】「音源データを確認」では何をすればよいか分からないため、次の一手を書く
  playbackErrorNoteElement.textContent = SONG_PREVIEW_ERROR_TEXT;
  playbackErrorNoteElement.hidden = true;
  infoBlock.appendChild(playbackErrorNoteElement);

  // 歌唱メンバー：ユニット曲・ソロ曲のみ（表題曲・全員曲はカテゴリバッジで「全員曲」と分かるため省略）
  if (song.members) {
    const membersElement = document.createElement("span");
    membersElement.className = "track-meta-line";
    membersElement.textContent = formatMembersLine(song.members);
    infoBlock.appendChild(membersElement);
  }

  // 【v447 history】活動休止などで参加していないメンバー（js/data/groupHistory.js の確かめた記録があるときだけ。例：「髙松瞳は活動休止中のため不参加」）
  const participationNote = participationNoteLine(song);
  if (participationNote) {
    const participationElement = document.createElement("span");
    participationElement.className = "track-meta-line track-participation-note";
    participationElement.textContent = participationNote;
    infoBlock.appendChild(participationElement);
  }

  // センター：centerTypeが確認できている曲のみ（ソロ・デュオ曲、Overture、未確認の曲では表示しない）
  if (song.centerType) {
    const centerElement = document.createElement("span");
    centerElement.className = "track-meta-line track-center-line";
    centerElement.textContent = formatCenterLine(song.center, song.centerType, song);
    // 【2026-10-28 本人指示】ふだんの画面には根拠の種類（ファン資料のみ・アプリ内設定 等）を出さない。
    // 根拠のデータは js/data/centerSources.js に残し、要素の属性にだけ持たせる（後から確かめられるように）
    const center = classifyCenter(song);
    if (center.evidenceKind) centerElement.dataset.evidenceKind = center.evidenceKind;
    // 【v449 center2】推定のセンターだけ小さく［推定］（本人の指示 2026-12-14。根拠の種類の名前は出さない）
    const estimateBadge = createCenterEstimateBadge(song);
    if (estimateBadge) centerElement.appendChild(estimateBadge);
    // 「歴代センター一覧へ」：一覧のこの曲の行を開く（画面移動は main.js の app-navigate に任せる）
    centerElement.appendChild(document.createTextNode(" "));
    const centersLink = document.createElement("button");
    centersLink.type = "button";
    centersLink.className = "track-credit-link track-credit-nav-button track-centers-link";
    centersLink.textContent = "歴代センター一覧へ";
    centersLink.addEventListener("click", () => {
      stopSongListPreview();
      window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "centers", songId: song.id } }));
    });
    centerElement.appendChild(centersLink);
    infoBlock.appendChild(centerElement);
  }

  // 【2026-10-31追加】表題曲の行だけ「売上・チャート記録へ」（その作品の数値が js/data/cdSales.js にあるとき）
  if (song.category === CATEGORY.TITLE_TRACK && song.workId && CD_SALES_WORK_IDS.has(song.workId)) {
    const salesLine = document.createElement("span");
    salesLine.className = "track-meta-line track-sales-line";
    const salesLink = document.createElement("button");
    salesLink.type = "button";
    salesLink.className = "track-credit-link track-credit-nav-button track-sales-link";
    salesLink.textContent = "CD売上・チャート記録へ";
    salesLink.addEventListener("click", () => {
      stopSongListPreview();
      window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "cdSales", workId: song.workId } }));
    });
    salesLine.appendChild(salesLink);
    infoBlock.appendChild(salesLine);
  }

  // 【2026-11-01 nx-nav】曲の短い説明（songs.js の shortNote。今は Overture の「ライブのオープニング曲・歌詞なし」だけ）
  if (song.shortNote) {
    const shortNoteElement = document.createElement("span");
    shortNoteElement.className = "track-meta-line track-short-note";
    shortNoteElement.textContent = song.shortNote;
    infoBlock.appendChild(shortNoteElement);
  }

  // 補足説明：releaseContext・descriptionのどちらか/両方がある曲のみ、つなげて1〜2文で表示する
  const descriptionText = [song.releaseContext, song.description].filter(Boolean).join("");
  if (descriptionText) {
    const descriptionElement = document.createElement("span");
    descriptionElement.className = "track-meta-line";
    descriptionElement.textContent = descriptionText;
    infoBlock.appendChild(descriptionElement);
  }

  // 特別クレジット：作詞・作曲・MV監督などが通常（作詞：指原莉乃 等）と異なる曲だけ、
  // 曲名のすぐ下に小さく表示する（本人指示：全曲に付けると見づらくなるため、例外の曲のみ）。
  // urlが設定されているクレジット（監督本人のメイキング動画など）は、行内の小さなリンクにする
  // （official-link-buttonのような大きなボタンにはせず、あくまで補足情報として控えめに）。
  if (song.specialCredits?.length > 0) {
    song.specialCredits.forEach((credit) => {
      const creditElement = document.createElement("span");
      creditElement.className = "track-meta-line track-credit-line";
      creditElement.textContent = credit.text;
      if (credit.url) {
        creditElement.appendChild(document.createTextNode(" "));
        const creditLink = document.createElement("a");
        creditLink.className = "track-credit-link";
        creditLink.href = credit.url;
        creditLink.target = "_blank";
        creditLink.rel = "noopener noreferrer";
        creditLink.textContent = credit.linkLabel ?? "▶ 関連動画を見る";
        creditElement.appendChild(creditLink);
      } else if (credit.navigateTo) {
        // 外部リンクではなく、アプリ内の別画面（例：＝LOVEについてのドラマ紹介）へ移動する
        // クレジットの場合は、window宛カスタムイベント経由でjs/main.jsに画面遷移を任せる
        // （js/main.js参照。2026-08-23追加）。
        creditElement.appendChild(document.createTextNode(" "));
        const creditNavButton = document.createElement("button");
        creditNavButton.type = "button";
        creditNavButton.className = "track-credit-link track-credit-nav-button";
        creditNavButton.textContent = credit.linkLabel ?? "▶ 詳しく見る";
        // 【二重再生防止】"app-navigate"イベントのリスナー（main.js側）の先頭で既に
        // playSfx(UI_CLICK)相当のplayClickSound()が鳴っているため、ここでは重ねて鳴らさない。
        creditNavButton.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: credit.navigateTo } }));
        });
        creditElement.appendChild(creditNavButton);
      }
      infoBlock.appendChild(creditElement);
    });
  }

  // MVサムネイル（2026-08-24追加、本人指示。3曲での確認を経て全曲へ展開）：曲名・センター等の
  // 情報のすぐ下、「MVを見る」ボタンの上に表示する。公式YouTubeのサムネイル画像URLをそのまま
  // 参照するだけで、アプリ側には一切保存しない（YouTubeサムネイルの標準的な扱い方、
  // img.youtube.com/vi/{videoId}/…）。サムネイル自体をタップしても「MVを見る」ボタンと
  // 同じ公式MVへ移動する。問題画面・クイズ画面など収録曲一覧以外の画面には影響しない
  // （createTrackRowは収録曲一覧・お気に入り一覧・プレイリスト画面でのみ使われる）。
  if (song.youtubeUrl) {
    const thumbLink = buildMvThumbnailElement(song.youtubeUrl, {
      ariaLabel: `${song.title}の${songVideoLinkLabel(song)}`,
      title: song.title,
      kindLabel: songVideoLabel(song) ?? "MV",
      failMode: "hide", // 【v452 ux】読めないときは隠す（すぐ下の［MVを見る］と同じ行き先なので、代わりの箱は出さない）
      onBeforeNavigate: stopSongListPreview,
    });
    if (thumbLink) {
      infoBlock.appendChild(thumbLink);
    }
    // 【v460 mv9】MV・公式動画図鑑のこの曲のページ（MV のほかのバージョン・ライブ映像・ダンス映像など）。
    // 図鑑のデータは押したときに読む（js/officialVideosEntry.js が "app-navigate" を受けて開く）ので、ここでは本数を数えない
    const officialVideosLine = document.createElement("span");
    officialVideosLine.className = "track-meta-line track-official-videos-line";
    const officialVideosButton = document.createElement("button");
    officialVideosButton.type = "button";
    officialVideosButton.className = "track-credit-link track-credit-nav-button track-official-videos-link";
    officialVideosButton.textContent = "公式動画・ライブ映像へ";
    officialVideosButton.addEventListener("click", () => {
      stopSongListPreview();
      window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "officialVideos", songId: song.id } }));
    });
    officialVideosLine.appendChild(officialVideosButton);
    infoBlock.appendChild(officialVideosLine);
  }

  // 「MVを見る」「歌詞を見る」ボタンの並び。どちらか一方しか無い曲でも、
  // 常に同じ右寄せの並びになるよう共通の入れ物（.track-action-buttons）にまとめる
  // （本人指示：MVを見るボタンの横の空きへ歌詞を見るボタンを追加。2026-08-25）。
  const actionButtonsRow = document.createElement("div");
  actionButtonsRow.className = "track-action-buttons";

  // MVを見るボタン：youtubeUrlがある曲だけ、再生前の通常表示から常に見える位置に置く
  // （以前は試聴中だけ見えるシーク欄の中にあったが、MVだけ見たい人も一度試聴しないと
  // ボタンが出ないのは分かりにくいという本人フィードバックを受けて移動。2026-08-05）。
  // 公式YouTubeへ別タブで移動する（target="_blank"）。試聴中の音とMVの音が重ならないよう、
  // タブが開くのと同時に試聴は止めておく。
  if (song.youtubeUrl) {
    const mvLinkButton = document.createElement("a");
    mvLinkButton.className = "mv-link-button";
    mvLinkButton.href = song.youtubeUrl;
    mvLinkButton.target = "_blank";
    mvLinkButton.rel = "noopener noreferrer";
    mvLinkButton.innerHTML = `
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>
      ${songVideoButtonLabel(song)}
    `;
    mvLinkButton.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      stopSongListPreview();
    });
    actionButtonsRow.appendChild(mvLinkButton);
  }

  // 歌詞を見るボタン：試聴していない状態でも、その曲の歌詞だけを確認できる入口
  // （2026-08-25追加、本人指示）。既存の同期歌詞パネル（lyricsSync.js）をそのまま流用し、
  // 音源を読み込まない試聴用<audio>要素（previewAudioElement、src未設定）に紐付けることで
  // 「音は鳴らさず歌詞だけ表示する」を実現する（lyricsSync.js側は音源の有無を意識しない
  // 設計のため、src未設定のまま渡しても安全に動作する。歌詞行タップ時のシークも
  // currentTimeへの代入が何も起きないだけで実害はない）。他の曲を試聴中に押した場合は
  // 先に試聴を止めてから表示する（MV導線と同じく音の重複を避けるため）。
  // Overture等、歌詞データがそもそも存在しない曲（isLyricsQuizEligibleSongで判定。
  // 歌詞クイズ専用に見える名前だが、実態は「歌詞データを持ちうる曲か」の判定であり、
  // 歌詞クイズ以外のこのボタンでも同じ意味で使い回せる）ではボタン自体を出さない。
  // 単に「まだこの端末にインポートしていないだけ」の曲とは違い、構造的に歌詞が
  // 存在しないため、押しても必ず「歌詞データがありません」しか出ず紛らわしいため
  // （2026-08-29追加、本人指示）。
  if (isLyricsQuizEligibleSong(song)) {
    const lyricsViewButton = document.createElement("button");
    lyricsViewButton.type = "button";
    lyricsViewButton.className = "lyrics-view-button";
    lyricsViewButton.innerHTML = `
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5h16v2H4V5zm0 6h16v2H4v-2zm0 6h10v2H4v-2z"/></svg>
      歌詞を見る
    `;
    lyricsViewButton.addEventListener("click", () => handleLyricsViewButtonClick(song, row));
    actionButtonsRow.appendChild(lyricsViewButton);
  }

  // 歌詞の全画面表示を開くボタン。以前は再生中だけ見える`.track-seek`内に置いていたが、
  // 「歌詞を見る」（試聴なしの閲覧）でも全画面表示を使えるようにするため、再生状態と
  // 無関係な.track-action-buttons側へ移した（2026-08-25）。歌詞データが実際に見つかった
  // ときだけplayPreview()／handleLyricsViewButtonClick()側で表示する（Overture等、
  // 歌詞が無い曲ではボタン自体を出さない。2026-08-03からの既存方針を踏襲）。
  const lyricsFullscreenButton = document.createElement("button");
  lyricsFullscreenButton.type = "button";
  lyricsFullscreenButton.className = "lyrics-fullscreen-open-button";
  lyricsFullscreenButton.setAttribute("aria-label", "歌詞を全画面表示");
  lyricsFullscreenButton.hidden = true;
  lyricsFullscreenButton.innerHTML = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
  `;
  // 再生中・「歌詞を見る」表示中のどちらでも、パネルが表示されていれば全画面表示を開ける
  // （以前は再生中限定の条件だったが、試聴なしの閲覧でも使えるよう条件を緩和した）。
  lyricsFullscreenButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    if (!lyricsPanel.hidden) {
      openFullscreenLyrics(song.title, previewAudioElement, lyricsPanel);
    }
  });
  actionButtonsRow.appendChild(lyricsFullscreenButton);

  infoBlock.appendChild(actionButtonsRow);

  // 【v451 report・本人の指示 §9】「この情報が違うかも」：曲のデータ（公開の項目だけ）から報告用の文をコピーする小さな入口。
  // 歌詞・音源・お気に入り・遊んだ記録は入らない。押したときだけ欄を作る（84曲ぶんの欄を最初から作らない）
  // 【v453 research2・本人の指示 §15】全曲の行の下に出ていて、1曲あたり 34px（84曲で約2,900px）一覧を長くしていた。
  // 右の列の小さな［…］にまとめ、押したときだけ行の中に出す（機能は同じ。下の buildTrackMoreMenu）。
  const moreMenu = buildTrackMoreMenu(song, playlistControls);
  infoBlock.appendChild(moreMenu.menu);


  // 再生中だけ表示する、イコライザー演出＋「再生中」の文字
  const nowPlayingTag = document.createElement("span");
  nowPlayingTag.className = "now-playing-tag";
  nowPlayingTag.innerHTML = `
    <span class="now-playing-eq" aria-hidden="true"><span></span><span></span><span></span></span>
    再生中
  `;
  infoBlock.appendChild(nowPlayingTag);

  // 再生中だけ表示する、再生位置バー（10秒戻し/送りボタン付き）
  const seekBlock = document.createElement("div");
  seekBlock.className = "track-seek";
  seekBlock.hidden = true;
  seekBlock.innerHTML = `
    <div class="seek-controls">
      <button type="button" class="seek-skip-button" data-skip="back" aria-label="10秒戻す">−10</button>
      <input type="range" class="seek-range" min="0" value="0" step="0.1">
      <button type="button" class="seek-skip-button" data-skip="forward" aria-label="10秒送る">+10</button>
      <button type="button" class="playlist-add-open-button" aria-label="プレイリストに追加">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 6h12M4 12h12M4 18h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M18 14v6M15 17h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
    <span class="seek-time"><span class="seek-current">0:00</span> / <span class="seek-duration">0:00</span></span>
  `;
  infoBlock.appendChild(seekBlock);

  // プレイリストに追加ボタン：再生中かどうかに関わらず押せてよいが、シーク欄自体が
  // 再生中の行にしか表示されないため、実質「再生中の曲をプレイリストに追加する」導線になる
  // （2026-08-04追加。一覧の見た目を圧迫しないよう、常時表示のボタンにはしていない）。
  seekBlock.querySelector(".playlist-add-open-button").addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    openAddToPlaylistModal(song);
  });

  // シークバー・10秒戻す/送るボタンは再生位置の微調整用の操作のため、他の画面のシーク系
  // 操作と同じ考え方で効果音は付けない（連打・ドラッグでも音が鳴り続けて煩わしくなるため）。
  const rangeElement = seekBlock.querySelector(".seek-range");
  rangeElement.addEventListener("input", () => {
    if (currentlyPlayingRowElement === row) {
      previewAudioElement.currentTime = rangeElement.valueAsNumber;
    }
  });
  seekBlock.querySelector('[data-skip="back"]').addEventListener("click", () => {
    if (currentlyPlayingRowElement === row) {
      previewAudioElement.currentTime = Math.max(0, previewAudioElement.currentTime - SEEK_SKIP_SECONDS);
    }
  });
  seekBlock.querySelector('[data-skip="forward"]').addEventListener("click", () => {
    if (currentlyPlayingRowElement === row) {
      const duration = previewAudioElement.duration || previewAudioElement.currentTime;
      previewAudioElement.currentTime = Math.min(duration, previewAudioElement.currentTime + SEEK_SKIP_SECONDS);
    }
  });

  // 同期歌詞パネル（js/lyricsSync.js）。歌詞データがある曲を再生したときだけ、
  // loadLyricsForSong()がここへ行を描画してhiddenを解除する。歌詞データがない曲では
  // 何も描画されず非表示のままなので、収録曲一覧の見た目には一切影響しない。
  const lyricsPanel = document.createElement("div");
  lyricsPanel.className = "track-lyrics synced-lyrics-panel";
  lyricsPanel.hidden = true;
  infoBlock.appendChild(lyricsPanel);

  const categoryInfo = CATEGORY_PILL_INFO[song.category];
  const categoryPill = document.createElement("span");
  categoryPill.className = `category-pill ${categoryInfo.className}`;
  categoryPill.textContent = categoryInfo.text;

  const actionColumn = document.createElement("div");
  actionColumn.className = "track-action-column";
  actionColumn.appendChild(buildFavoriteButton(song));
  actionColumn.appendChild(categoryPill);
  actionColumn.appendChild(moreMenu.button);

  row.appendChild(playButton);
  row.appendChild(infoBlock);
  row.appendChild(actionColumn);

  // プレイリスト詳細画面だけで使う「上へ/下へ/削除」ボタン（js/playlistScreen.jsから
  // options.playlistControlsを渡されたときだけ追加する。収録曲一覧・お気に入り一覧には出さない）。
  if (playlistControls) {
    row.appendChild(buildPlaylistControlButtons(playlistControls));
  }

  // 【2026-10-28削除・本人指示】曲ごとの「ライブでの披露」（2026-10-27追加）は、収録曲一覧を簡潔にするため外した。
  // 曲からライブ・ライブ映像を探すのは【ライブ】ページ（js/liveHubScreen.js）で行う
  // （表示部品 buildSongLiveSection は js/setlistView.js に残している）。

  return row;
}

// 【v453 research2・本人の指示 §15】行の右の列の小さな［…］と、押したときだけ出る選択肢
// （「この情報が違うかも」と「プレイリストに追加」）。ふだんは行の高さを増やさない。
// 「プレイリストに追加」は前は再生中の行のシーク欄にしか無かったので、再生しなくても追加できるようにした（同じ画面を開くだけ）。
// 一度に開くのは1曲だけ（ほかの曲の［…］を開くと前のものは閉じる）。Esc で閉じて［…］へ戻る。
let openTrackMoreMenu = null;
let trackMoreMenuSerial = 0;

function buildTrackMoreMenu(song, playlistControls) {
  const menuId = `track-more-menu-${song.id}-${playlistControls ? "pl" : "list"}-${++trackMoreMenuSerial}`;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "track-more-button";
  button.textContent = "…";
  button.setAttribute("aria-label", `${song.title}のその他（この情報が違うかも・プレイリストに追加）`);
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", menuId);

  const menu = document.createElement("div");
  menu.className = "track-more-menu";
  menu.id = menuId;
  menu.hidden = true;

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "track-more-item track-more-playlist";
  addButton.textContent = "プレイリストに追加";
  addButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    openAddToPlaylistModal(song);
  });
  menu.appendChild(addButton);
  menu.appendChild(
    createInfoReportEntry({ screenName: playlistControls ? "プレイリスト" : "楽曲一覧", subjectLabel: `曲「${song.title}」`, subjectId: song.id, getFields: () => songReportFields(song) }),
  );

  const control = {
    button,
    menu,
    setOpen(open) {
      menu.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        if (openTrackMoreMenu && openTrackMoreMenu !== control) openTrackMoreMenu.setOpen(false);
        openTrackMoreMenu = control;
      } else if (openTrackMoreMenu === control) {
        openTrackMoreMenu = null;
      }
    },
  };
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    playSfx(SFX_EVENTS.UI_CLICK);
    control.setOpen(menu.hidden);
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    control.setOpen(false);
    button.focus();
  });
  return control;
}
// 曲のお気に入りハートボタンを作る。メンバー一覧の「推し」ハートと見た目の形は揃えつつ、
// 混同しないよう色をコーラルオレンジ系（.track-favorite-button）にしている（2026-08-04）。
const SONG_HEART_ICON_PATH =
  "M12 20.5 4.6 13.2C2 10.6 2.3 6.4 5.3 4.4c2.3-1.5 5.2-1 6.7 1 1.5-2 4.4-2.5 6.7-1 3 2 3.3 6.2.7 8.8L12 20.5Z";

function buildFavoriteButton(song) {
  const button = document.createElement("button");
  button.type = "button";
  const isFavorite = isFavoriteSong(song.id);
  button.className = "track-favorite-button";
  button.classList.toggle("is-favorite", isFavorite);
  button.dataset.songId = song.id;
  button.setAttribute("aria-label", isFavorite ? "お気に入りを解除する" : "お気に入りに登録する");
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SONG_HEART_ICON_PATH}"/></svg>`;
  button.addEventListener("click", (event) => {
    playSfx(SFX_EVENTS.UI_CLICK);
    event.stopPropagation();
    toggleFavoriteSong(song.id);
    syncFavoriteButtons(song.id);
    // お気に入りタブを見ているときに解除すると、その場で一覧から消えるようにする。
    if (activeTab === "favorites") {
      // 【v440】一覧を作り直しても、見ていた曲を同じ位置に保つ（iPhone の WebKit で上へ飛ばないように。js/scrollKeep.js）
      keepScrollAnchor(favoritesListElement, renderFavoritesList);
    }
  });
  return button;
}

// 同じ曲のハートボタンが複数箇所（収録曲一覧・お気に入り一覧・プレイリスト画面）に
// 同時に存在していても、登録状態の見た目をまとめて正しく揃える（2026-08-04）。
function syncFavoriteButtons(songId) {
  const isFavorite = isFavoriteSong(songId);
  document.querySelectorAll(`.track-favorite-button[data-song-id="${songId}"]`).forEach((button) => {
    button.classList.toggle("is-favorite", isFavorite);
    button.setAttribute("aria-label", isFavorite ? "お気に入りを解除する" : "お気に入りに登録する");
  });
}

// 「すべての曲」タブのアコーディオンは、アプリ起動時に一度だけ作られてそのまま使い回される
// （resetSongListToDefaultView()は開閉状態のリセットのみで、行そのものは作り直さない）ため、
// プレイヤーを切り替えたときは、それまで表示していたハートの状態が前のプレイヤーのまま
// 残ってしまう。main.js側のonPlayerChangedから呼び、画面上の全ハートボタンを今の
// プレイヤーの状態に合わせて一括で描き直す（2026-08-04追加）。
export function refreshAllFavoriteButtons() {
  ensureSongListRendered();
  document.querySelectorAll(".track-favorite-button[data-song-id]").forEach((button) => {
    const isFavorite = isFavoriteSong(button.dataset.songId);
    button.classList.toggle("is-favorite", isFavorite);
    button.setAttribute("aria-label", isFavorite ? "お気に入りを解除する" : "お気に入りに登録する");
  });
  // 作品単位の一括登録ボタン（未登録／一部登録済み／全登録済み）も同様に描き直す。
  document.querySelectorAll(".single-group-favorite-button").forEach(refreshWorkFavoriteButtonState);
}

// プレイリスト詳細画面用の「上へ/下へ/削除」ボタン列を作る。
function buildPlaylistControlButtons({ onRemove, onMoveUp, onMoveDown, canMoveUp, canMoveDown }) {
  const column = document.createElement("div");
  column.className = "track-playlist-controls";

  const upButton = document.createElement("button");
  upButton.type = "button";
  upButton.className = "track-playlist-control-button";
  upButton.setAttribute("aria-label", "1つ上へ移動する");
  upButton.textContent = "↑";
  upButton.disabled = !canMoveUp;
  upButton.addEventListener("click", (event) => {
    playSfx(SFX_EVENTS.UI_CLICK);
    event.stopPropagation();
    onMoveUp();
  });

  const downButton = document.createElement("button");
  downButton.type = "button";
  downButton.className = "track-playlist-control-button";
  downButton.setAttribute("aria-label", "1つ下へ移動する");
  downButton.textContent = "↓";
  downButton.disabled = !canMoveDown;
  downButton.addEventListener("click", (event) => {
    playSfx(SFX_EVENTS.UI_CLICK);
    event.stopPropagation();
    onMoveDown();
  });

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "track-playlist-control-button is-remove";
  removeButton.setAttribute("aria-label", "プレイリストから削除する");
  removeButton.textContent = "×";
  // このボタンは確認モーダルを経由せず即座に削除を実行するため、「決定・確定」寄りの
  // UI_CONFIRMを使う（本人指示：削除等の危険操作の確定音の考え方に合わせる）。
  removeButton.addEventListener("click", (event) => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    event.stopPropagation();
    onRemove();
  });

  column.appendChild(upButton);
  column.appendChild(downButton);
  column.appendChild(removeButton);
  return column;
}

// このアコーディオン区分が「単一の作品（workId）」を表しているかを判定する。
// 「配信限定シングル」区分のように、複数の異なる作品を1つの見出しにまとめている場合や、
// 866のようにworkIdを持たない曲だけの場合は、作品単位の一括登録ボタンを出さない
// （どの作品を操作しているのか本人に伝わらなくなるため。2026-08-04追加）。
// プレイリストへの曲追加画面（playlistAddSongsScreen.js）の作品単位一括選択でも
// 同じ判定ロジックを再利用するため、外部公開している（UI/UX再設計で追加）。
export function resolveGroupWorkId(groupSongs) {
  const workIds = new Set(groupSongs.map((song) => song.workId));
  if (workIds.size !== 1) return null;
  const [workId] = workIds;
  return workId ?? null;
}

// 作品単位のお気に入りボタンの見た目（未登録／一部登録済み／全登録済み）を、
// 現在のお気に入り状態に合わせて描き直す。ボタン作成時だけでなく、プレイヤー切替時
// （refreshAllFavoriteButtons参照）にも外から呼べるよう、対象曲idと作品名をボタン自身の
// data属性に持たせておく（2026-08-04追加）。
function refreshWorkFavoriteButtonState(button) {
  const groupSongIds = JSON.parse(button.dataset.groupSongIds);
  const groupLabel = button.dataset.groupLabel;
  const allFavorited = areAllFavoriteSongs(groupSongIds);
  const anyFavorited = isAnyFavoriteSong(groupSongIds);
  button.classList.toggle("is-full", allFavorited);
  button.classList.toggle("is-partial", !allFavorited && anyFavorited);
  button.setAttribute(
    "aria-label",
    allFavorited ? `${groupLabel}の全曲をお気に入りから解除する` : `${groupLabel}の全曲をお気に入りに登録する`
  );
}

// 作品単位のお気に入り一括登録/解除ボタンを作る。
// 「未登録／一部登録済み／全登録済み」の3状態を見た目で区別する
// （一部登録済みのときに押すと、残りの未登録曲だけを追加登録する）。
function buildWorkFavoriteButton(groupLabel, groupSongIds, onChanged) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "single-group-favorite-button";
  button.dataset.groupSongIds = JSON.stringify(groupSongIds);
  button.dataset.groupLabel = groupLabel;
  refreshWorkFavoriteButtonState(button);

  button.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SONG_HEART_ICON_PATH}"/></svg>
    <span>全曲</span>
  `;
  button.addEventListener("click", (event) => {
    playSfx(SFX_EVENTS.UI_CLICK);
    event.stopPropagation();
    const allFavorited = areAllFavoriteSongs(groupSongIds);
    if (allFavorited) {
      removeFavoriteSongs(groupSongIds);
      showSonglistActionBanner(`${groupLabel}の${groupSongIds.length}曲をお気に入りから解除しました`);
    } else {
      const additionCount = groupSongIds.filter((songId) => !isFavoriteSong(songId)).length;
      addFavoriteSongs(groupSongIds);
      showSonglistActionBanner(`${groupLabel}の${additionCount}曲をお気に入りに追加しました`);
    }
    refreshWorkFavoriteButtonState(button);
    groupSongIds.forEach((songId) => syncFavoriteButtons(songId));
    onChanged();
  });

  return button;
}

// 1つのシングル区分（アコーディオン1つ分）を作る。
// 「開閉」（.single-group-header）と「作品ごとのお気に入り登録」（.single-group-favorite-button）を
// 別々のボタンに分けている（ボタンの中にボタンは入れられないため。オリジナル問題作成モードの
// 選曲画面の「全選択・全解除」と同じ考え方、2026-08-04追加）。
function createSingleGroupElement(group, isInitiallyOpen) {
  const groupElement = document.createElement("div");
  groupElement.className = "single-group";
  groupElement.classList.toggle("is-open", isInitiallyOpen);

  const headerRow = document.createElement("div");
  headerRow.className = "single-group-header-row";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "single-group-header";
  toggleButton.innerHTML = `
    <svg class="chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="single-group-name">${group.label}</span>
    <span class="track-count-chip">${group.songs.length}曲</span>
  `;
  toggleButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    // 再生中の曲を含むアコーディオンを閉じるときは、必ず試聴を止める
    const willClose = groupElement.classList.contains("is-open");
    if (willClose && currentlyPlayingRowElement && groupElement.contains(currentlyPlayingRowElement)) {
      stopSongListPreview();
    }
    groupElement.classList.toggle("is-open");
  });
  headerRow.appendChild(toggleButton);

  // この区分がちょうど1つの作品（workId）だけで構成されているときだけ、
  // 作品単位の一括お気に入りボタンを追加する。
  const workId = resolveGroupWorkId(group.songs);
  if (workId) {
    const groupSongIds = group.songs.map((song) => song.id);
    const bulkActions = document.createElement("div");
    bulkActions.className = "single-group-bulk-actions";
    bulkActions.appendChild(
      buildWorkFavoriteButton(group.label, groupSongIds, () => {
        if (activeTab === "favorites") {
          renderFavoritesList();
        }
      })
    );
    headerRow.appendChild(bulkActions);
  }

  const tracksContainer = document.createElement("div");
  tracksContainer.className = "single-group-tracks";
  group.songs.forEach((song) => {
    tracksContainer.appendChild(createTrackRow(song));
  });

  groupElement.appendChild(headerRow);

  // カップリング等がまだ出揃っていない案内は、見出し行と横幅を取り合わないよう
  // 独立した行にする（375px幅で長い曲名が潰れてしまう不具合を2026-08-17に修正）。
  if (group.comingSoonNote) {
    const comingSoonRow = document.createElement("p");
    comingSoonRow.className = "coming-soon-note";
    comingSoonRow.textContent = group.comingSoonNote;
    groupElement.appendChild(comingSoonRow);
  }

  groupElement.appendChild(tracksContainer);
  return groupElement;
}

// カテゴリ別の内訳チップ（表題曲◯・全員曲◯・ユニット曲◯・特別収録曲◯）を組み立てる。
// 曲数はHTMLに固定で書かず、songsの中身から毎回数え直すので、
// 新曲・アルバム曲・配信限定曲を追加しても自動的に数字が更新される。
function renderCategoryBreakdown(songs) {
  const countsByCategory = {
    [CATEGORY.TITLE_TRACK]: 0,
    [CATEGORY.GROUP_SONG]: 0,
    [CATEGORY.UNIT_SONG]: 0,
    [CATEGORY.SPECIAL]: 0,
  };
  songs.forEach((song) => {
    countsByCategory[song.category] += 1;
  });

  breakdownElement.innerHTML = "";
  Object.entries(countsByCategory).forEach(([categoryName, count]) => {
    const chip = document.createElement("span");
    chip.className = "breakdown-chip";
    chip.innerHTML = `${categoryName}<strong>${count}</strong>`;
    breakdownElement.appendChild(chip);
  });
}

// 収録曲一覧画面の中身を組み立てる。アプリ起動時に一度だけ呼べばよい。
// 【2026-12-05 v438 軽さ】約 7,600 個の部品（84曲の行）を、起動の途中では作らない。ホームが使えるようになってから
// 手が空いたとき（requestIdleCallback・最長 4 秒後）か、一覧の画面を開いたとき・一覧を使う関数が呼ばれたときの、早い方で作る。
// 一覧の画面は、組み立てが終わるまで表示されない（画面の切り替えの通知の中で、同じ処理の中で作るので、空の画面は描かれない）。
let pendingSongListSongs = null;
export function renderSongList(songs) {
  allSongsRef = songs;
  totalCountElement.textContent = songs.length;
  pendingSongListSongs = songs;
  const idle = typeof window !== "undefined" && typeof window.requestIdleCallback === "function"
    ? (fn) => window.requestIdleCallback(fn, { timeout: 4000 })
    : (fn) => setTimeout(fn, 1500);
  idle(() => ensureSongListRendered());
}

// まだ組み立てていなければ、いま組み立てる（何度呼んでもよい）
export function ensureSongListRendered() {
  if (!pendingSongListSongs) return false;
  const songs = pendingSongListSongs;
  pendingSongListSongs = null;
  renderSongListNow(songs);
  return true;
}

// 一覧の画面に来たとき（ホーム・検索・端末の「戻る」など、どの入口からでも）
onScreenChange((screenName) => {
  if (screenName === "songlist") ensureSongListRendered();
});

function renderSongListNow(songs) {
  renderCategoryBreakdown(songs);

  const groups = buildSongGroups(songs);
  const newestGroup = groups[0]; // orderで並び替え済みなので、先頭＝一番新しいシングル

  groupsContainerElement.innerHTML = "";
  groups.forEach((group) => {
    groupsContainerElement.appendChild(createSingleGroupElement(group, group === newestGroup));
  });
  renderAutoAnnouncedSongs();
  renderYoutubeConsentHint();
}

// 【v467 pp14】YouTube の機能に同意する前は、MV の画像を YouTube から読まない（js/youtubeThumbnail.js）。
// 一覧の上に1行だけ「MV の画像は、同意すると表示します ［YouTube の機能を使う］」を出す（曲ごとには出さない）。
// 同意したら一覧を描き直して画像を出す。ほかの所で同意したときは、次に一覧を開いたときに描き直す。
let youtubeConsentHintElement = null;
function renderYoutubeConsentHint() {
  youtubeConsentHintElement?.remove();
  youtubeConsentHintElement = buildYoutubeConsentHint({
    text: "MV の画像は、YouTube の機能に同意すると表示します。",
    className: "songlist-yt-consent-hint",
    // 描き直しは、同意の知らせ（下の onYoutubeConsentGranted）で行う（ここで描き直すと2回になる）
  });
  if (youtubeConsentHintElement) groupsContainerElement.before(youtubeConsentHintElement);
}
function scheduleSongListRerender() {
  if (allSongsRef.length === 0) return;
  pendingSongListSongs = allSongsRef;
  if (typeof document !== "undefined" && document.body?.dataset?.screen === "songlist") ensureSongListRendered();
}
onYoutubeConsentGranted(scheduleSongListRerender);
onYoutubeConsentRevoked(scheduleSongListRerender);

// 【2026-12-05 v438】公式で発表された新曲（自動取得・まだこの一覧に無い曲）の欄。曲の一覧（シングルの区分）の上に置く。
// 自動更新の索引が読めたとき・変わったときに描き直す。出す曲が無ければ欄ごと出さない。
let autoAnnouncedSectionElement = null;
function renderAutoAnnouncedSongs() {
  autoAnnouncedSectionElement?.remove();
  autoAnnouncedSectionElement = buildAutoAnnouncedSongsSection(getAutoFeedSnapshot().items ?? [], {
    today: todayInJapanForSongs(),
    songs: allSongsRef,
  });
  if (!autoAnnouncedSectionElement) return;
  autoAnnouncedSectionElement.hidden = activeTab !== "all" || normalizeForSearch(searchQuery) !== "";
  groupsContainerElement.before(autoAnnouncedSectionElement);
}
onAutoFeedDataChange(() => {
  if (allSongsRef.length > 0) renderAutoAnnouncedSongs();
});

// 「お気に入り」タブの中身を組み立てる（シングル区分なし、曲データの並び順そのままの
// フラットな一覧）。お気に入りの登録/解除のたびに呼び直して最新の状態に保つ（2026-08-04）。
function renderFavoritesList() {
  const favoriteSongs = allSongsRef.filter((song) => isFavoriteSong(song.id));
  favoritesCountElement.textContent = `お気に入り ${favoriteSongs.length}曲`;
  favoritesListElement.innerHTML = "";
  favoriteSongs.forEach((song) => {
    favoritesListElement.appendChild(createTrackRow(song));
  });
  favoritesEmptyNoticeElement.hidden = favoriteSongs.length > 0;
}

// 「すべての曲」「お気に入り」タブを切り替える。切替時は試聴中の曲を必ず止める
// （別タブに移ると再生中の行が画面から消え、操作できないミニプレイヤーだけが
// 残ってしまうのを防ぐため。single-groupの開閉時と同じ考え方）。
function switchSonglistTab(tab) {
  if (activeTab === tab) return;
  stopSongListPreview();
  activeTab = tab;

  tabAllButtonElement.classList.toggle("is-active", tab === "all");
  tabFavoritesButtonElement.classList.toggle("is-active", tab === "favorites");

  const isFavoritesTab = tab === "favorites";
  groupsContainerElement.hidden = isFavoritesTab;
  totalCountChipElement.hidden = isFavoritesTab;
  breakdownElement.hidden = isFavoritesTab;
  searchFieldRowElement.hidden = isFavoritesTab;
  noResultsElement.hidden = true; // タブを切り替えたら、前のタブの検索結果なし表示は必ず消す
  favoritesContainerElement.hidden = !isFavoritesTab;
  if (autoAnnouncedSectionElement) autoAnnouncedSectionElement.hidden = isFavoritesTab || normalizeForSearch(searchQuery) !== "";

  if (isFavoritesTab) {
    renderFavoritesList();
  }
}

tabAllButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_CLICK);
  switchSonglistTab("all");
});
tabFavoritesButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_CLICK);
  switchSonglistTab("favorites");
});

// 曲名検索の検索語に合わせて、各曲行・シングル区分の表示/非表示を更新する。
// 一致した区分は、閉じたままだと該当の曲が見えないため自動的に開く
// （一致しなくなったからといって、開いた区分を自動的に閉じることはしない。
// customQuizScreen.jsの絞り込みと同じ考え方）。
// 見出しの「◯曲」チップは、絞り込み中は一致した曲数に、絞り込みがなければ
// その区分の全曲数に、常に描画し直す（検索中に見出しの数字と実際に表示されている
// 曲の数がずれて見えないようにするため）。
// 検索結果が1曲もないときは、案内文（#songlist-no-results-notice）を表示する。
// 試聴中の曲の行が検索で非表示になった場合は、行が見えないままミニプレイヤー相当の
// 表示だけ残ると分かりにくいため、試聴自体を止める。
function updateRowVisibility() {
  const normalizedQuery = normalizeForSearch(searchQuery);
  let hasAnyVisibleRow = false;

  groupsContainerElement.querySelectorAll(".single-group").forEach((groupElement) => {
    let visibleRowCount = 0;

    groupElement.querySelectorAll(".track-row").forEach((row) => {
      const title = row.querySelector(".track-title").textContent;
      const reading = row.dataset.searchReading;
      const aliases = JSON.parse(row.dataset.searchAliases);
      const isVisible = songMatchesSearch(title, reading, aliases, normalizedQuery);
      row.hidden = !isVisible;
      if (isVisible) visibleRowCount += 1;
    });

    const hasVisibleRow = visibleRowCount > 0;
    groupElement.hidden = !hasVisibleRow;
    groupElement.querySelector(".track-count-chip").textContent = `${visibleRowCount}曲`;
    if (hasVisibleRow && normalizedQuery !== "") {
      groupElement.classList.add("is-open");
    }
    if (hasVisibleRow) hasAnyVisibleRow = true;
  });

  noResultsElement.hidden = hasAnyVisibleRow;
  // 【2026-12-05 v438】検索中は、自動で見つけた新曲の欄を隠す（検索の結果だけを見せる）
  if (autoAnnouncedSectionElement) autoAnnouncedSectionElement.hidden = activeTab !== "all" || normalizedQuery !== "";

  if (currentlyPlayingRowElement && currentlyPlayingRowElement.hidden) {
    stopSongListPreview();
  }
}

// 検索語を初期状態（空）に戻す。画面を開くたびに呼び、前回の検索を持ち越さない
// （customQuizScreen.jsのresetFilters()と同じ考え方）。
function resetSearch() {
  searchQuery = "";
  searchInputElement.value = "";
  searchClearButtonElement.hidden = true;
  updateRowVisibility();
}

searchInputElement.addEventListener("input", () => {
  searchQuery = searchInputElement.value;
  searchClearButtonElement.hidden = searchQuery === "";
  updateRowVisibility();
});

// 【QAで発見・修正：2026-09-07】歌詞クイズ・一瞬チャレンジの検索欄にだけ適用されていた
// iPhoneキーボード対策（js/answerPoolBrowseUi.jsのbindSearchInputKeyboardAvoidance()と
// 全く同じロジック）が、この収録曲一覧の検索欄には未適用だった。同じ不具合形状
// （キーボード表示中は絞り込み結果がほぼ見えない）が起きるため、ここにも適用する。
// このファイル自身をanswerPoolBrowseUi.jsからimportすると循環参照になるため
// （answerPoolBrowseUi.js側がこのファイルのnormalizeForSearch等を使っている）、
// 同じロジックをそのままこのファイル内に複製する。
{
  const searchFieldRowElement = searchInputElement.closest(".search-field-row");
  let isSearchInputFocused = false;
  const scrollSearchRowNearTop = () => {
    if (!isSearchInputFocused || !searchFieldRowElement) return;
    searchFieldRowElement.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  searchInputElement.addEventListener("focus", () => {
    isSearchInputFocused = true;
    setTimeout(scrollSearchRowNearTop, 50);
    setTimeout(scrollSearchRowNearTop, 400);
  });
  searchInputElement.addEventListener("blur", () => {
    isSearchInputFocused = false;
  });
  window.visualViewport?.addEventListener("resize", scrollSearchRowNearTop);
}

// 検索欄の「×」ボタン：検索語を空にし、一覧を元の状態に戻し、検索欄へフォーカスを戻す
// （消したあとすぐ別の語を打ち始められるようにするため）。
searchClearButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_CLICK);
  resetSearch();
  searchInputElement.focus();
});

// 収録曲一覧画面を開くたびに呼ぶ。最新のシングルだけ展開し、それ以外は畳んだ状態に戻す
// （閲覧中に開閉した状態を次回に持ち越さず、毎回同じ見え方から始められるようにするため）。
// あわせて検索語・タブ選択もリセットする。
// initialTabに"favorites"を渡すと、開いた直後から「お気に入り」タブを表示する
// （スタート画面の「お気に入り」タイルから直接開くための入口。UI/UX再設計で追加）。
// 【2026-10-23追加】全体検索・歌詞検索の「収録曲一覧で見る」「曲を聴く」用。一覧を初期表示に戻したうえで、
// 指定した曲を含む作品の折りたたみを開き、その曲の行（要素）を返す。自動再生はしない（本人資料の仕様）。
export function revealSongInList(songId) {
  ensureSongListRendered();
  resetSongListToDefaultView();
  const row = [...groupsContainerElement.querySelectorAll(".track-row")].find((element) => element.dataset.songId === songId) ?? null;
  if (!row) return null;
  row.closest(".single-group")?.classList.add("is-open");
  return row;
}

export function resetSongListToDefaultView(initialTab = "all") {
  ensureSongListRendered();
  const groupElements = groupsContainerElement.querySelectorAll(".single-group");
  groupElements.forEach((element, index) => {
    element.classList.toggle("is-open", index === 0);
  });
  resetSearch();
  activeTab = "all";
  tabAllButtonElement.classList.add("is-active");
  tabFavoritesButtonElement.classList.remove("is-active");
  groupsContainerElement.hidden = false;
  totalCountChipElement.hidden = false;
  breakdownElement.hidden = false;
  searchFieldRowElement.hidden = false;
  favoritesContainerElement.hidden = true;

  if (initialTab === "favorites") {
    switchSonglistTab("favorites");
  }
}

// 【v470 係G2】「戻る」で元の表示へ戻すための写し（js/backVisitStack.js の控え役が使う）。
// タブ・検索語・開いているシングルの欄（上から何番目か）だけを写す。曲の行そのもの（お気に入りの印など）は写さない
export function captureSongListViewState() {
  if (pendingSongListSongs) return null; // まだ組み立てていない＝書き換えられていない
  const open = [];
  groupsContainerElement.querySelectorAll(".single-group").forEach((element, index) => {
    if (element.classList.contains("is-open")) open.push(index);
  });
  return { tab: activeTab, query: searchInputElement.value, open };
}

export function restoreSongListViewState(snapshot) {
  if (!snapshot || pendingSongListSongs) return;
  const groupElements = groupsContainerElement.querySelectorAll(".single-group");
  const openSet = new Set(snapshot.open);
  groupElements.forEach((element, index) => element.classList.toggle("is-open", openSet.has(index)));
  if (searchInputElement.value !== snapshot.query) {
    searchQuery = snapshot.query;
    searchInputElement.value = snapshot.query;
    searchClearButtonElement.hidden = snapshot.query === "";
    updateRowVisibility();
  }
  if (snapshot.tab !== activeTab) switchSonglistTab(snapshot.tab);
}

// ---- 「＋プレイリストに追加」モーダル ----

// モーダルを開き、対象曲名・登録済みプレイリスト一覧を表示する。
function openAddToPlaylistModal(song) {
  pendingAddToPlaylistSong = song;
  addToPlaylistSongNameElement.textContent = song.title;
  addToPlaylistNewNameInputElement.value = "";
  renderAddToPlaylistList();
  addToPlaylistModalElement.hidden = false;
}

function closeAddToPlaylistModal() {
  addToPlaylistModalElement.hidden = true;
  pendingAddToPlaylistSong = null;
}

// プレイリスト一覧を、それぞれ「追加する/追加済み」ボタンとして描画する。
// 追加済みのプレイリストも一覧には出したままにする（何に入っているか確認・見返せるように）。
function renderAddToPlaylistList() {
  const playlists = getPlaylists();
  addToPlaylistListElement.innerHTML = "";
  addToPlaylistEmptyNoticeElement.hidden = playlists.length > 0;

  playlists.forEach((playlist) => {
    const isAdded = playlist.songIds.includes(pendingAddToPlaylistSong.id);

    const row = document.createElement("div");
    row.className = "add-to-playlist-row";

    const nameSpan = document.createElement("span");
    nameSpan.className = "add-to-playlist-row-name";
    nameSpan.textContent = playlist.playlistName || "（名前未設定）";
    row.appendChild(nameSpan);

    const actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.className = "add-to-playlist-row-button";
    actionButton.classList.toggle("is-added", isAdded);
    actionButton.textContent = isAdded ? "追加済み" : "＋ 追加する";
    actionButton.disabled = isAdded;
    actionButton.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      addSongToPlaylist(playlist.playlistId, pendingAddToPlaylistSong.id);
      renderAddToPlaylistList();
    });
    row.appendChild(actionButton);

    addToPlaylistListElement.appendChild(row);
  });
}

// モーダル内から直接、新しいプレイリストを作ってその場で曲を追加する
// （「プレイリスト画面で先に作ってから、また曲一覧に戻って追加する」という
// 手戻りのある動線を避けるため。2026-08-04）。
function commitCreatePlaylistAndAddSong() {
  const name = addToPlaylistNewNameInputElement.value.trim();
  if (!name || !pendingAddToPlaylistSong) return;
  // ボタンクリック・Enterキーのどちらから呼ばれても、新規作成の確定は1回だけ鳴ればよいため、
  // ボタン側ではなくこの共通関数の中で鳴らす（入力欄が空のときは何も起きないため鳴らさない）。
  playSfx(SFX_EVENTS.UI_CONFIRM);
  const newPlaylist = createPlaylist(name);
  addSongToPlaylist(newPlaylist.playlistId, pendingAddToPlaylistSong.id);
  addToPlaylistNewNameInputElement.value = "";
  renderAddToPlaylistList();
}

addToPlaylistModalCloseButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  closeAddToPlaylistModal();
});
addToPlaylistModalElement.addEventListener("click", (event) => {
  // 新規プレイリスト名の入力中に外側を誤タップして、入力中の文字が消えたりモーダルが
  // 閉じたりしないようにする（プレイヤー名変更モーダルで発生した不具合と同じ対策）。
  if (document.activeElement === addToPlaylistNewNameInputElement) return;
  if (event.target === addToPlaylistModalElement) closeAddToPlaylistModal();
});
addToPlaylistNewButtonElement.addEventListener("click", commitCreatePlaylistAndAddSong);
// Enterキーでも作成できるようにする。stopPropagation()で、document側のキー操作
// リスナー（main.js）まで伝わって別のショートカットが誤発火しないようにする
// （プレイヤー名変更モーダルで発生した不具合と同じ対策。2026-08-04）。
addToPlaylistNewNameInputElement.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    event.stopPropagation();
    commitCreatePlaylistAndAddSong();
  }
});
