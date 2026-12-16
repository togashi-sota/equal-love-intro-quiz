// パーティー対戦（2026-09-15新設、本人指示）の「設定 → 選曲 → 席 → 開始前チェック → 結果」の各画面を
// 担当するファイル。対戦盤面そのものはjs/partyBattlePlayScreen.js、進行はjs/partyBattleEngine.js。
//
// 【設計メモ】旧1台対戦（js/localBattleScreen.js）と同じく、画面遷移と効果音はmain.jsの
// navigateTo(screenName)コールバックへ委譲する。設定値はlocalStorage（js/partyBattleStorage.js）に
// 残し、「設定を変えて再戦」「次回開いたとき」の初期値にする。

import { SONGS } from "./data/songs.js";
import { createSongGroupSelectList } from "./songGroupSelectList.js";
import { bindSearchInputKeyboardAvoidance } from "./answerPoolBrowseUi.js";
import { getPlaylists } from "./playlists.js";
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import {
  PARTY_SEAT_IDS,
  PARTY_SEAT_COLORS,
  PARTY_QUIZ_TYPE,
  PARTY_QUIZ_TYPE_LABELS,
  PARTY_ANSWER_METHOD,
  PARTY_ANSWER_METHOD_LABELS,
  PARTY_SONG_SOURCE,
  getPartyQuestionCountValues,
  normalizePartySettings,
  computeStandings,
  buildRevealOrder,
} from "./partyBattleState.js";
// 【2026-12-03追加・本人指示：歌詞クイズの答え合わせで全ヒント・結果画面で見返す（全モード統一）】
import { recordPartyHintReview, createHintReviewToggle } from "./lyricsQuizHintReview.js";
import {
  getLastPartySettings,
  getRecentPartyPlayerNames,
  describePartySongSource,
  rememberPartyVoiceCheckSuccess,
  getPartyVoiceCheckSuccess,
} from "./partyBattleStorage.js";
import { watchPermissionState, PERMISSION_STATE } from "./permissionMemory.js";
import { resolvePartySongPool, preparePartyMatch, createPartyBattleEngine } from "./partyBattleEngine.js";
import {
  isSpeechRecognitionSupported,
  runVoiceRecognitionTest,
  resetVoiceRecognitionAvailability,
  requestMicrophonePermission,
  describeVoiceEnvironment,
  getVoiceDiagnostics,
  getVoiceSessionLogs,
  clearVoiceDiagnostics,
} from "./partyBattleVoice.js";
import { renderPartyPlaySnapshot, setPartyPlayEngine, resetPartyPlayScreen } from "./partyBattlePlayScreen.js";
import { listPartyMissedSongIds } from "./partyBattleState.js"; // 【v452 games】だれも正解できなかった曲
import { renderMissedSongChips } from "./missedSongReview.js"; // 【v452 games】間違えた曲のシート

let elements = null;
let settings = null;
let engine = null;
let lastMatch = null;
let preflightPool = null;
let revealTimers = [];
let visibilityHandlerAttached = false;
// 【2026-12-03追加】歌詞タイプの試合で、正解を公開した問題のヒント（出題したものの写し）を遊んだ順に持つ。
// 結果画面の［この問題のヒントを見る］だけに使う（保存しない。次の試合の開始で空に戻す）。
let partyHintReviewLog = [];

const QUESTION_COUNT_LABELS = { "3": "3問", "5": "5問", "10": "10問", "20": "20問", "50": "50問", all: "全曲" };
const SEAT_ORDER_LABELS = { topLeft: "席1", topRight: "席2", bottomLeft: "席3", bottomRight: "席4" };

function seatLabel(seatId) {
  return `${SEAT_ORDER_LABELS[seatId]}（${PARTY_SEAT_COLORS[seatId].label}）`;
}

// ===== 設定画面 =====

function readRadio(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
}

function setRadio(name, value) {
  const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (radio) radio.checked = true;
}

function renderPlayerNameFields() {
  elements.playerNameFields.innerHTML = "";
  for (let index = 0; index < settings.playerCount; index++) {
    const row = document.createElement("label");
    row.className = "party-player-name-row";
    const badge = document.createElement("span");
    badge.className = "party-player-badge";
    badge.textContent = `P${index + 1}`;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "party-player-name-input";
    input.maxLength = 12;
    input.placeholder = `プレイヤー${index + 1}`;
    input.value = settings.playerNames[index] ?? "";
    input.addEventListener("input", () => {
      settings.playerNames[index] = input.value;
    });
    row.append(badge, input);
    elements.playerNameFields.appendChild(row);
  }
}

function renderRecentNames() {
  const names = getRecentPartyPlayerNames();
  elements.recentNames.hidden = names.length === 0;
  elements.recentNamesChips.innerHTML = "";
  names.forEach((name) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "party-recent-name-chip";
    chip.textContent = name;
    chip.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      const inputs = [...elements.playerNameFields.querySelectorAll("input")];
      const target = inputs.find((input) => input.value.trim() === "") ?? inputs[inputs.length - 1];
      if (!target) return;
      target.value = name;
      settings.playerNames[inputs.indexOf(target)] = name;
    });
    elements.recentNamesChips.appendChild(chip);
  });
}

function renderSeatFigure() {
  const isThree = settings.playerCount === 3;
  elements.seatFieldset.hidden = !isThree;
  elements.seatFigure.innerHTML = "";
  if (!isThree) return;
  PARTY_SEAT_IDS.forEach((seatId) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "party-seat-tile";
    tile.dataset.seatId = seatId;
    tile.dataset.color = PARTY_SEAT_COLORS[seatId].key;
    const isEmpty = settings.emptySeatId === seatId;
    tile.classList.toggle("is-empty", isEmpty);
    tile.setAttribute("aria-pressed", String(isEmpty));
    const title = document.createElement("span");
    title.className = "party-seat-tile-title";
    title.textContent = seatLabel(seatId);
    const desc = document.createElement("span");
    desc.className = "party-seat-tile-desc";
    desc.textContent = isEmpty ? "空席" : "タップして空席にする";
    tile.append(title, desc);
    tile.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      settings.emptySeatId = seatId;
      renderSeatFigure();
    });
    elements.seatFigure.appendChild(tile);
  });
}

function renderQuestionCountOptions() {
  const values = getPartyQuestionCountValues(settings.quizType);
  if (!values.includes(settings.questionCountValue)) settings.questionCountValue = values[0];
  elements.questionCountOptions.innerHTML = "";
  values.forEach((value) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "party-question-count";
    radio.value = value;
    radio.checked = value === settings.questionCountValue;
    radio.addEventListener("change", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      settings.questionCountValue = value;
    });
    label.append(radio, document.createTextNode(` ${QUESTION_COUNT_LABELS[value] ?? value}`));
    elements.questionCountOptions.appendChild(label);
  });
}

function renderPlaylistSelect() {
  const playlists = getPlaylists();
  elements.playlistSelect.innerHTML = "";
  if (playlists.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "プレイリストがありません";
    elements.playlistSelect.appendChild(option);
    settings.playlistId = null;
    return;
  }
  playlists.forEach((playlist) => {
    const option = document.createElement("option");
    option.value = playlist.playlistId;
    option.textContent = `${playlist.playlistName}（${playlist.songIds.length}曲）`;
    elements.playlistSelect.appendChild(option);
  });
  if (!playlists.some((playlist) => playlist.playlistId === settings.playlistId)) {
    settings.playlistId = playlists[0].playlistId;
  }
  elements.playlistSelect.value = settings.playlistId;
}

function renderSongSourceDetails() {
  elements.manualSourceRow.hidden = settings.songSource !== PARTY_SONG_SOURCE.MANUAL;
  elements.playlistSourceRow.hidden = settings.songSource !== PARTY_SONG_SOURCE.PLAYLIST;
  elements.manualSourceSummary.textContent =
    settings.manualSongIds.length > 0 ? `${settings.manualSongIds.length}曲を選択中` : "まだ曲を選んでいません";
  let status = "";
  if (settings.songSource === PARTY_SONG_SOURCE.FAVORITES) {
    status = `お気に入り ${getFavoriteSongIds().length}曲`;
  } else if (settings.songSource === PARTY_SONG_SOURCE.PLAYLIST) {
    renderPlaylistSelect();
  }
  elements.songSourceStatus.textContent = status;
}

function renderConditionalFieldsets() {
  elements.instantFieldset.hidden = settings.quizType !== PARTY_QUIZ_TYPE.INSTANT;
  elements.voiceFieldset.hidden = settings.answerMethod !== PARTY_ANSWER_METHOD.VOICE;
}

function renderSetupFromSettings() {
  setRadio("party-player-count", String(settings.playerCount));
  setRadio("party-quiz-type", settings.quizType);
  setRadio("party-song-source", settings.songSource);
  setRadio("party-answer-method", settings.answerMethod);
  setRadio("party-otetsuki", settings.otetsuki ? "on" : "off");
  setRadio("party-voice-timeout", String(settings.voiceStartTimeoutSec));
  setRadio("party-instant-clip", settings.instantClipSec);
  setRadio("party-instant-max-listens", String(settings.instantMaxListens));
  renderPlayerNameFields();
  renderRecentNames();
  renderSeatFigure();
  renderQuestionCountOptions();
  renderConditionalFieldsets();
  renderSongSourceDetails();
  showSetupError(""); // 理由を消し、下に貼り付く帯に戻す
}

function showSetupError(message) {
  elements.setupError.textContent = message;
  elements.setupError.hidden = !message;
  // 【v453 games2・research2 の模擬評価 D】開始できないときは、下に貼り付いた帯（理由＋ボタン）が名前の欄に重なっていた。
  // ほかの設定画面と同じく（css/uxV452.css の is-start-gated-bar）、そのときだけ貼り付けをやめて設定の下の元の位置に置き、理由を見せる
  const bar = elements.setupError.closest?.(".quiz-setup-start-sticky");
  bar?.classList.toggle("is-start-gated-bar", Boolean(message));
  if (message) elements.setupError.scrollIntoView?.({ block: "center" });
}

// 設定画面を開く（ホームのカードから、または「設定を変えて再戦」から）。
export function openPartyBattleSetup({ keepSettings = false } = {}) {
  if (!keepSettings || !settings) settings = getLastPartySettings();
  renderSetupFromSettings();
}

async function handleSetupNext() {
  settings = normalizePartySettings(settings);
  if (settings.playerCount === 3 && !settings.emptySeatId) {
    showSetupError("3人対戦では、空席にする席を1つタップして選んでください。");
    return;
  }
  if (settings.songSource === PARTY_SONG_SOURCE.MANUAL && settings.manualSongIds.length === 0) {
    showSetupError("「曲を選んで出題」では、出題する曲を1曲以上選んでください。");
    return;
  }
  if (settings.songSource === PARTY_SONG_SOURCE.PLAYLIST && !settings.playlistId) {
    showSetupError("プレイリストがありません。「曲を聴く」からプレイリストを作るか、別の選曲にしてください。");
    return;
  }
  elements.setupNextButton.disabled = true;
  try {
    const pool = await resolvePartySongPool(settings);
    if (!pool.ok) {
      showSetupError(pool.message);
      return;
    }
    preflightPool = pool;
    showSetupError("");
    renderPreflight();
    elements.navigateTo("partyBattlePreflight");
  } finally {
    elements.setupNextButton.disabled = false;
  }
}

// ===== 選曲画面（曲を選んで出題） =====
//
// 【2026-09-15 第4回実機QA修正・本人指示】以前は全84曲を1本の長い縦リストにしていたが、iPhone実機で目的の曲を
// 探しにくかった。オンライン対戦の曲選択画面（js/onlineBattleSongPicker.js）と同じ操作感＝「シングルごと
// （1枚目／2枚目…）の折りたたみグループ・グループ単位の全選択／全解除・検索・選択中だけ表示・画面下の固定バー」
// へ揃えた。DOM の組み立ては共通部品 js/songGroupSelectList.js（オンライン側と同じ CSS クラス）を使う。
// 選択状態は pickerSelected（Set）1つに集約し、グループの開閉・検索・表示切替・ページ（グループ）移動で失わない。

let pickerSelected = new Set();
let pickerList = null;

// 「選択中：N曲」は全グループを通した合計（= pickerSelected.size）。4択回答は異なる4曲以上が開始条件
// （js/partyBattleEngine.js resolvePartySongPool と同じ基準。今表示中のグループの曲数では判定しない）。
function updatePickerSummary() {
  const count = pickerSelected.size;
  elements.pickerCount.textContent = String(count);
  if (elements.pickerStickyCount) elements.pickerStickyCount.textContent = String(count);
  const needsFour = settings.answerMethod === PARTY_ANSWER_METHOD.FOUR_CHOICE && count < 4;
  elements.pickerMinNotice.hidden = !needsFour;
  if (needsFour) elements.pickerMinNotice.textContent = `4択回答は異なる4曲以上必要です（あと${4 - count}曲）`;
  renderPickerReviewChips();
}

// 「選択中 N曲 ▾」を開いたときの、選択曲のチップ一覧（×で解除できる）。songs.js の登録順
function renderPickerReviewChips() {
  const chipsContainer = elements.pickerReviewChips;
  if (!chipsContainer) return;
  chipsContainer.innerHTML = "";
  SONGS.filter((song) => pickerSelected.has(song.id)).forEach((song) => {
    const chip = document.createElement("span");
    chip.className = "song-picker-review-chip";
    const title = document.createElement("span");
    title.textContent = song.title;
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `${song.title}の選択を解除`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      pickerSelected.delete(song.id);
      pickerList?.syncCheckboxes();
    });
    chip.append(title, removeButton);
    chipsContainer.appendChild(chip);
  });
}

function setPickerStickyBarVisible(visible) {
  if (!elements.pickerStickyBar) return;
  elements.pickerStickyBar.hidden = !visible;
  if (!visible && elements.pickerReviewPanel) {
    elements.pickerReviewPanel.hidden = true;
    elements.pickerStickyToggle?.setAttribute("aria-expanded", "false");
  }
}

function openSongPicker() {
  pickerSelected = new Set(settings.manualSongIds);
  elements.pickerSearchInput.value = "";
  elements.pickerSearchClearButton.hidden = true;
  elements.pickerSelectedOnlyCheckbox.checked = false;
  pickerList = createSongGroupSelectList({
    container: elements.pickerList,
    songs: SONGS,
    selectedSongIds: pickerSelected,
    onSelectionChange: updatePickerSummary,
    noResultsNotice: elements.pickerNoResultsNotice,
    playClick: () => playSfx(SFX_EVENTS.UI_CLICK),
  });
  pickerList.render();
  setPickerStickyBarVisible(true);
  elements.navigateTo("partyBattleSongPicker");
}

// 「この曲で決定」／「戻る」：どちらも固定バーを隠してから設定画面へ
function closeSongPicker({ confirm }) {
  if (confirm) {
    settings.manualSongIds = SONGS.filter((song) => pickerSelected.has(song.id)).map((song) => song.id);
    renderSongSourceDetails();
  }
  setPickerStickyBarVisible(false);
  elements.navigateTo("partyBattleSetup");
}

// テスト用：選曲画面の内部状態（選択集合・グループ数）を読む
export function getPartySongPickerStateForTest() {
  return { selectedSongIds: [...pickerSelected], groupCount: pickerList?.getGroupCount() ?? 0 };
}

// ===== 開始前チェック =====

function buildSummaryChips(container, currentSettings) {
  container.innerHTML = "";
  const chips = [
    `${currentSettings.playerCount}人`,
    PARTY_QUIZ_TYPE_LABELS[currentSettings.quizType],
    QUESTION_COUNT_LABELS[currentSettings.questionCountValue] ?? currentSettings.questionCountValue,
    describePartySongSource(currentSettings, {
      playlistName: getPlaylists().find((playlist) => playlist.playlistId === currentSettings.playlistId)?.playlistName ?? null,
    }),
    PARTY_ANSWER_METHOD_LABELS[currentSettings.answerMethod],
    `お手つき${currentSettings.otetsuki ? "あり" : "なし"}`,
  ];
  if (currentSettings.answerMethod === PARTY_ANSWER_METHOD.VOICE) chips.push(`回答${currentSettings.voiceStartTimeoutSec}秒`);
  if (currentSettings.quizType === PARTY_QUIZ_TYPE.INSTANT) {
    chips.push(`${currentSettings.instantClipSec}秒×最大${currentSettings.instantMaxListens}回`);
  }
  chips.forEach((text) => {
    const chip = document.createElement("span");
    chip.className = "battle-config-chip";
    chip.textContent = text;
    container.appendChild(chip);
  });
}

function renderPreflight() {
  buildSummaryChips(elements.preflightSummary, settings);
  elements.preflightPoolStatus.hidden = false;
  elements.preflightPoolStatus.textContent = `✓ 出題できる曲：${preflightPool.availableCount}曲（${
    settings.quizType === PARTY_QUIZ_TYPE.LYRICS ? "歌詞データあり" : "音源を読み込み済み"
  }）`;
  elements.preflightPoolError.hidden = true;
  elements.preflightError.hidden = true;
  const isVoice = settings.answerMethod === PARTY_ANSWER_METHOD.VOICE;
  elements.voiceBox.hidden = !isVoice;
  voiceTestTouched = false;
  if (isVoice) renderVoiceTestInitial();
}

// ===== 開始前のマイク／音声認識テスト（2026-09-15 第1回実機QA修正で段階化） =====
// 段階：①マイクAPI／権限（getUserMedia、明確なボタン操作から権限プロンプトを出す）
//       ②SpeechRecognition の有無 → ③start() が受理されマイクが開く → ④音・発話の検出 → ⑤文字起こし
// iOS では start() をユーザー操作の同期処理内で呼ぶ必要があり、getUserMedia（await あり）の後では
// 操作扱いにならない可能性がある。そのため1つのボタンを2段階に分け、1回目のタップでマイク権限、
// 2回目のタップで認識テスト（同期的に start()）を行う。マイクAPIが無い環境では1回目から認識テストへ進む。
let voiceTestPhase = "mic"; // "mic" | "recognition"
// 【2026-12-07 v442 safety-tech】毎回同じ確認を繰り返さない：
//   ・マイクの許可が「許可済み（granted）」と分かっていれば、①（マイクの許可を確認）を飛ばして②から始める
//     （状態は裏で確かめてメモリーにだけ覚える。js/permissionMemory.js。押した操作の中では待たない）
//   ・この端末で前に音声認識テストが通っていれば（同じ起動のしかた・90日以内）、「テストは不要」と出し、テストは任意にする
//   どちらも OS・ブラウザの許可画面を省くものではない（iPhone のホーム画面のアプリは起動ごとに聞かれる：WebKit bug 327237）。
let micPermissionWatch = null;
let voiceTestTouched = false;

function getMicPermissionState() {
  if (!micPermissionWatch) {
    micPermissionWatch = watchPermissionState("microphone", {
      onChange: () => {
        if (!voiceTestTouched && !elements.voiceBox.hidden) renderVoiceTestInitial();
      },
    });
    micPermissionWatch.ready.then(() => {
      if (!voiceTestTouched && !elements.voiceBox.hidden) renderVoiceTestInitial();
    });
  }
  return micPermissionWatch.get();
}

function formatVoiceCheckDate(atMs) {
  const date = new Date(atMs);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function renderVoiceTestInitial() {
  elements.voiceTestResult.hidden = true;
  elements.voiceDiagnostics.hidden = true;
  elements.voiceDiagnosticsToggle.hidden = true;
  // 【第6回】直前の試合の発話セッションログが残っていれば「診断情報を表示」を出せるようにする（本番画面は汚さない：折りたたみのまま）
  if (getVoiceSessionLogs().length > 0) renderVoiceDiagnostics();
  const env = describeVoiceEnvironment();
  const micGranted = env.hasMicrophoneApi && getMicPermissionState() === PERMISSION_STATE.GRANTED;
  voiceTestPhase = env.hasMicrophoneApi && !micGranted ? "mic" : "recognition";
  elements.voiceTestButton.disabled = false;
  elements.voiceTestButton.textContent = voiceTestPhase === "mic" ? "① マイクの許可を確認" : "音声認識テスト開始";
  if (!env.hasSpeechRecognition) {
    elements.voiceTestDesc.textContent =
      "この端末・ブラウザには音声認識API（SpeechRecognition）がありません。このまま開始すると、回答はすべて「正解／不正解」を人が判定する方式になります。4択回答がおすすめです。";
    elements.voiceTestButton.textContent = env.hasMicrophoneApi ? "① マイクの許可を確認（参考）" : "音声認識テスト開始";
    elements.voiceTestButton.disabled = !env.hasMicrophoneApi;
    return;
  }
  const previousSuccess = getPartyVoiceCheckSuccess({ standalone: env.isStandalone });
  if (previousSuccess) {
    // 前にこの端末で認識できた：テストは任意（押さなくても始められる）
    voiceTestPhase = "recognition";
    elements.voiceTestButton.textContent = "もう一度テストする（任意）";
    elements.voiceTestDesc.textContent = `✓ この端末では${formatVoiceCheckDate(previousSuccess.at)}に音声認識を使えました。テストはしなくても始められます（うまくいかなかったときだけ試してください）。`;
  } else {
    elements.voiceTestDesc.textContent =
      voiceTestPhase === "mic"
        ? "まず「① マイクの許可を確認」を押してマイクの使用を許可してください。次に「② 音声認識テスト」を押してから曲名を1つ話します（例：「イコールラブ」「青春サブリミナル」）。"
        : micGranted
          ? "マイクは許可済みです。「音声認識テスト開始」を押してから、曲名を1つ話してください（例：「イコールラブ」「青春サブリミナル」）。"
          : "「音声認識テスト開始」を押してから、曲名を1つ話してください（例：「イコールラブ」「青春サブリミナル」）。";
  }
  if (env.isStandalone && env.isIos) {
    elements.voiceTestDesc.textContent +=
      " ※iPhone／iPadのホーム画面版では音声認識が起動しないことがあります。その場合は自動的に人間判定へ切り替わります。";
  }
}

// 【第6回】発話セッション1件を、開発者が読める1ブロックの文字列にする（時系列の各イベントの相対ms・候補・判定）。
export function formatVoiceSessionLog(log) {
  const lines = [`--- 発話 #${log.id}（${log.origin === "prewarm" ? "押した瞬間に先行起動" : "回答権確定で起動"}）`];
  lines.push(`  events: ${log.events.map((event) => `${event.name}@${event.dtMs}ms${event.detail ? `(${event.detail})` : ""}`).join(" → ")}`);
  if (log.candidates.length > 0) {
    lines.push(`  candidates: ${log.candidates.map((candidate) => `[${candidate.source}${typeof candidate.confidence === "number" ? ` ${candidate.confidence.toFixed(2)}` : ""}@${candidate.atMs}ms]「${candidate.transcript}」`).join(" ")}`);
  }
  const judgement = log.judgement;
  if (judgement) {
    lines.push(
      `  judge: ${judgement.verdict}${judgement.manualReason ? `（${judgement.manualReason}）` : ""} / top=${judgement.top ? `${judgement.top.title} ${judgement.top.score}（final ${judgement.top.finalScore}, support ${judgement.top.support}）` : "-"} / 2nd=${judgement.runnerUp ? `${judgement.runnerUp.title} ${judgement.runnerUp.score}` : "-"}`
    );
    lines.push(
      `  timing: prewarm=${judgement.prewarmed ? `${judgement.prewarmLeadMs}ms先行` : "なし"} / claim→ready=${judgement.claimToReadyMs ?? "-"}ms / claim→speech=${judgement.claimToSpeechMs ?? "-"}ms / claim→judge=${judgement.claimToJudgeMs}ms`
    );
  }
  return lines.join("\n");
}

function renderVoiceDiagnostics() {
  const env = describeVoiceEnvironment();
  const lines = [
    `環境: SpeechRecognition=${env.hasSpeechRecognition ? (env.usesWebkitPrefix ? "webkit" : "yes") : "no"} / getUserMedia=${env.hasMicrophoneApi ? "yes" : "no"} / secure=${env.isSecureContext} / standalone=${env.isStandalone} / iOS=${env.isIos}`,
    ...getVoiceDiagnostics().map((entry) => `${entry.atMs}ms ${entry.stage}${entry.detail ? ` ${entry.detail}` : ""}`),
  ];
  const sessionLogs = getVoiceSessionLogs();
  if (sessionLogs.length > 0) {
    lines.push("", `【直近の発話セッション（${sessionLogs.length}件・この端末のメモリ上のみ。console: window.__partyVoiceLogs()）】`);
    sessionLogs.forEach((log) => lines.push(formatVoiceSessionLog(log)));
  }
  elements.voiceDiagnostics.textContent = lines.join("\n");
  elements.voiceDiagnosticsToggle.hidden = false;
}

function describeVoiceTestFailure(result) {
  const { stage, reason } = result;
  if (stage === "mic") {
    if (reason === "not-allowed") return "マイクの使用が許可されませんでした（端末の設定でこのアプリのマイクを許可してください）";
    if (reason === "not-found") return "マイクが見つかりませんでした";
    return `マイクを使えませんでした（${reason}）`;
  }
  if (stage === "api" || reason === "unsupported") return "この端末では音声認識API（SpeechRecognition）を利用できません";
  if (reason === "start-timeout" || reason === "no-start") return "音声認識が起動しませんでした（ホーム画面版のiPhone／iPadで起こる既知の制約。マイクは使えても認識APIが動かない状態です）";
  if (reason === "error:not-allowed" || reason === "error:service-not-allowed") return "音声認識サービスの利用が許可されませんでした（マイク権限は取得済み。認識API側で拒否）";
  if (reason === "error:network") return "音声認識サービスに接続できませんでした（通信を確認してください）";
  if (reason === "error:audio-capture") return "マイクから音を取得できませんでした";
  if (reason === "no-speech") return `マイクは開きましたが、音声を検出できませんでした（到達段階：${stage}）`;
  if (reason === "timeout") return `時間内に認識できませんでした（到達段階：${stage}）`;
  if (typeof reason === "string" && reason.startsWith("error:")) return `音声認識エラー（${reason.slice(6)}、到達段階：${stage}）`;
  return `音声を認識できませんでした（${reason}、到達段階：${stage}）`;
}

async function handleVoiceTest() {
  voiceTestTouched = true;
  playSfx(SFX_EVENTS.UI_CLICK);
  elements.voiceTestButton.disabled = true;
  elements.voiceTestResult.hidden = false;
  if (voiceTestPhase === "mic") {
    elements.voiceTestResult.textContent = "🎤 マイクの許可を確認しています…";
    const mic = await requestMicrophonePermission();
    renderVoiceDiagnostics();
    if (mic.ok) {
      if (!isSpeechRecognitionSupported()) {
        elements.voiceTestResult.textContent = "✓ マイクは使えます。ただし音声認識API（SpeechRecognition）が無いため、回答は人間判定になります。4択回答がおすすめです。";
        elements.voiceTestButton.disabled = true;
        return;
      }
      voiceTestPhase = "recognition";
      elements.voiceTestResult.textContent = "✓ マイクを使えます。次に「② 音声認識テスト」を押してから曲名を話してください。";
      elements.voiceTestButton.textContent = "② 音声認識テスト";
      elements.voiceTestButton.disabled = false;
      return;
    }
    if (mic.reason === "unsupported" && isSpeechRecognitionSupported()) {
      voiceTestPhase = "recognition";
      elements.voiceTestResult.textContent = "マイクAPI（getUserMedia）は無いため、音声認識APIで直接試します。「② 音声認識テスト」を押してください。";
      elements.voiceTestButton.textContent = "② 音声認識テスト";
      elements.voiceTestButton.disabled = false;
      return;
    }
    elements.voiceTestResult.textContent = `✕ ${describeVoiceTestFailure({ stage: "mic", reason: mic.reason })}。うまくいかない場合は4択回答がおすすめです。`;
    elements.voiceTestButton.disabled = false;
    return;
  }
  // 認識テスト：start() はこの click の同期処理内で呼ばれる（runVoiceRecognitionTest は skipMicRequest で await を挟まない）
  elements.voiceTestResult.textContent = "🎤 認識中… 曲名を話してください（数秒で自動終了します）";
  const result = await runVoiceRecognitionTest({ skipMicRequest: true });
  renderVoiceDiagnostics();
  elements.voiceTestButton.disabled = false;
  elements.voiceTestButton.textContent = "もう一度テスト";
  if (result.ok) {
    // 認識できた事実と日時だけを端末に残す（話した言葉は残さない）。次からテストを任意にする
    rememberPartyVoiceCheckSuccess({ standalone: describeVoiceEnvironment().isStandalone });
    elements.voiceTestResult.textContent = `✓ 認識できました：「${result.transcripts[0]}」（到達段階：${result.stage}）`;
  } else {
    elements.voiceTestResult.textContent = `✕ ${describeVoiceTestFailure(result)}。うまくいかない場合は4択回答がおすすめです（このまま開始しても、認識できない回答は人間判定で続行します）。`;
  }
}

async function handleStart() {
  elements.startButton.disabled = true;
  elements.preflightError.hidden = true;
  try {
    const prepared = await preparePartyMatch(settings);
    if (!prepared.ok) {
      elements.preflightError.textContent = prepared.message;
      elements.preflightError.hidden = false;
      return;
    }
    startMatch(prepared.match, prepared.pool);
  } finally {
    elements.startButton.disabled = false;
  }
}

// ===== 試合の開始・監視 =====

function handleVisibilityChange() {
  if (!engine) return;
  if (document.visibilityState === "hidden") {
    engine.pauseForBackground();
  } else {
    engine.reacquireWakeLock();
  }
}

function startMatch(match, pool) {
  showPartySetupAudioNotice(null); // 前の対戦を終えた理由は、新しい対戦を始めたら消す
  engine?.dispose();
  partyHintReviewLog = [];
  resetVoiceRecognitionAvailability();
  clearVoiceDiagnostics();
  engine = createPartyBattleEngine({
    onUpdate: (snapshot) => {
      if (snapshot.match?.settings?.quizType === PARTY_QUIZ_TYPE.LYRICS && snapshot.runtime) {
        partyHintReviewLog = recordPartyHintReview(partyHintReviewLog, {
          runtime: snapshot.runtime,
          lyricsElapsedMs: snapshot.ui?.lyricsElapsedMs,
        });
      }
      if (snapshot.ui.finished) {
        lastMatch = snapshot.match;
        showResult(snapshot.match);
        return;
      }
      if (snapshot.ui.aborted) {
        finishAbort();
        showPartySetupAudioNotice(snapshot.ui.abortNotice ?? null); // 【v455 audio4】音源の失敗で終えたときだけ文が入る
        return;
      }
      renderPartyPlaySnapshot(snapshot);
    },
  });
  setPartyPlayEngine(engine);
  engine.load(match, pool);
  if (!visibilityHandlerAttached) {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    visibilityHandlerAttached = true;
  }
  elements.navigateTo("partyBattlePlay");
  engine.start();
}

// 【2026-09-15 第4回実機QA修正・本人指示：終了後の戻り先】試合を途中終了したら、ホーム最上部ではなく
// 「パーティー対戦カードを押した直後の設定画面（設定トップ）」へ戻す。設定はその試合の内容のまま
// （もう一度遊ぶときに再入力が要らない）。設定画面は先頭までスクロールを戻す。
function returnToPartySetupTop() {
  if (settings) renderSetupFromSettings();
  elements.navigateTo("partyBattleSetup");
  elements.scrollToTop?.();
}

// 【v455 audio4・依頼 A§2】音源を続けて再生できず対戦を終えたとき、設定画面の上に理由と直し方を出す（null なら隠す）。
function showPartySetupAudioNotice(text) {
  const noticeElement = document.getElementById("party-battle-setup-audio-notice");
  if (!noticeElement) return;
  noticeElement.textContent = text ?? "";
  noticeElement.hidden = !text;
}

function finishAbort() {
  engine?.dispose();
  engine = null;
  resetPartyPlayScreen();
  returnToPartySetupTop();
}

// 「終了｜長押し」成立 → 確認モーダル（main.js側）→ 確定でここが呼ばれる。
export function abortPartyBattle() {
  engine?.abort();
}

export function isPartyBattleInProgress() {
  return engine !== null;
}

// ===== 結果画面 =====

function clearRevealTimers() {
  revealTimers.forEach((id) => clearTimeout(id));
  revealTimers = [];
}

// 【2026-09-16 第5回実機QA修正】優勝カードの中心から放射状に飛ぶ小さな光（sparkle）。confetti（画面全体）と組み合わせる。
// prefers-reduced-motion のときは出さない。
function spawnWinnerBurst() {
  const burst = elements.winnerBurst;
  if (!burst) return;
  burst.innerHTML = "";
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const count = reduceMotion ? 0 : 22;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.className = "party-winner-burst-piece";
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const distance = 90 + Math.random() * 110;
    piece.style.setProperty("--burst-x", `${Math.round(Math.cos(angle) * distance)}px`);
    piece.style.setProperty("--burst-y", `${Math.round(Math.sin(angle) * distance)}px`);
    piece.style.setProperty("--burst-delay", `${(Math.random() * 0.25).toFixed(2)}s`);
    piece.style.setProperty("--burst-hue", `${[45, 330, 200, 120][i % 4]}`);
    burst.appendChild(piece);
  }
}

function spawnConfetti() {
  elements.confetti.innerHTML = "";
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // 【第5回実機QA修正】1問ごとの正解とは別格の「試合終了」なので紙吹雪を増量（36→64）。画面全体が見えなくなるほどにはしない
  const count = reduceMotion ? 0 : 64;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.className = "party-confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.animationDelay = `${Math.random() * 1.2}s`;
    piece.style.animationDuration = `${2.4 + Math.random() * 1.6}s`;
    piece.style.setProperty("--confetti-hue", `${Math.floor(Math.random() * 360)}`);
    elements.confetti.appendChild(piece);
  }
}

function showResult(match) {
  engine?.dispose();
  engine = null;
  resetPartyPlayScreen();
  clearRevealTimers();
  buildSummaryChipsForResult(match);
  const standings = computeStandings(match);
  const order = buildRevealOrder(standings);
  elements.resultList.innerHTML = "";
  elements.winnerCard.hidden = true;
  elements.winnerCard.classList.remove("is-final");
  elements.resultActions.hidden = true;
  elements.confetti.innerHTML = "";
  if (elements.winnerBurst) elements.winnerBurst.innerHTML = "";
  elements.resultNote.textContent = match.stats.suddenDeathQuestionCount > 0 ? `サドンデス ${match.stats.suddenDeathQuestionCount}問で決着` : "";
  renderPartyHintReview(match);
  renderPartyMissedSongs(match);
  elements.navigateTo("partyBattleResult");

  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const stepMs = reduceMotion ? 0 : 650;
  const winner = standings.find((row) => row.playerId === match.winnerId) ?? standings[0];
  order.forEach((row, index) => {
    const isWinner = row.playerId === winner.playerId;
    if (isWinner) return;
    revealTimers.push(
      setTimeout(() => {
        const item = document.createElement("li");
        item.className = "party-result-row";
        item.dataset.color = row.color;
        item.innerHTML = "";
        const rank = document.createElement("span");
        rank.className = "party-result-rank";
        rank.textContent = `${row.rank}位`;
        const name = document.createElement("span");
        name.className = "party-result-name";
        name.textContent = row.name;
        const score = document.createElement("span");
        score.className = "party-result-score";
        score.textContent = `${row.score}pt`;
        item.append(rank, name, score);
        elements.resultList.prepend(item);
        // 順位発表の「ドラムロール」代わり：1行ごとに秒読み音（優勝発表へ向けて緊張感を出す）
        playSfx(SFX_EVENTS.COUNTDOWN_TICK);
      }, stepMs * (index + 1))
    );
  });
  const winnerDelay = stepMs * (order.length + 1);
  revealTimers.push(
    setTimeout(() => {
      // 【2026-09-16 第5回実機QA修正・本人指示：試合終了は1問ごとの正解とは別格に】
      // 優勝カード（🏆 WINNER／名前／pt）＋ カード起点の sparkle burst ＋ 画面全体の紙吹雪（増量）＋ 専用ファンファーレ
      // （PARTY_WINNER。SFX設定を尊重）＋ 対応端末での長めのバイブ。最終勝者が確定したここでだけ出す（通常問題の正解では出さない）。
      elements.winnerCard.hidden = false;
      elements.winnerCard.classList.add("is-final");
      elements.winnerCard.dataset.color = winner.color;
      elements.winnerName.textContent = winner.name;
      elements.winnerPoints.textContent = `${winner.score} POINTS`;
      playSfx(SFX_EVENTS.PARTY_WINNER);
      spawnConfetti();
      spawnWinnerBurst();
      const reduceMotionNow = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!reduceMotionNow) {
        try {
          navigator.vibrate?.([120, 60, 120, 60, 240]);
        } catch {
          /* 非対応は無視 */
        }
      }
      elements.resultActions.hidden = false;
      // 順位発表を邪魔しないよう、問題ごとのヒントの見返しはボタン類と同時に出す。
      if (elements.resultHintReview && elements.resultHintReview.childElementCount > 0) {
        elements.resultHintReview.hidden = false;
      }
    }, winnerDelay)
  );
}

// 【2026-12-03追加・本人指示】歌詞タイプの試合だけ、結果画面に「問題ごとのヒントを見る」を出す
// （各問題に［この問題のヒントを見る］、はじめは閉じている）。中身はpartyHintReviewLog
// （その試合で正解を公開した問題の写し）だけを使う。歌詞以外のタイプでは何も出さない。
function renderPartyHintReview(match) {
  const container = elements.resultHintReview;
  if (!container) return;
  container.replaceChildren();
  container.hidden = true;
  if (match?.settings?.quizType !== PARTY_QUIZ_TYPE.LYRICS || partyHintReviewLog.length === 0) return;

  const details = document.createElement("details");
  details.className = "lyrics-quiz-breakdown-details";
  const summary = document.createElement("summary");
  summary.textContent = "問題ごとのヒントを見る";
  details.appendChild(summary);
  const list = document.createElement("ul");
  list.className = "lyrics-quiz-breakdown-list";
  partyHintReviewLog.forEach((entry) => {
    const row = document.createElement("li");
    row.className = "lyrics-quiz-breakdown-row";
    const title = document.createElement("span");
    title.className = "lyrics-quiz-breakdown-title";
    title.textContent = `${entry.label}：${entry.songTitle}`;
    row.appendChild(title);
    const toggle = createHintReviewToggle(entry.hints, { usedHintCount: entry.usedHintCount });
    if (toggle) row.appendChild(toggle);
    list.appendChild(row);
  });
  details.appendChild(list);
  container.appendChild(details);
}

// 【v452 games・§13】だれも正解できなかった曲を札で出し、押すと間違えた曲のシート（聴く・歌詞・MV・コールなど）。
// 1台で対戦は個人の記録（苦手曲）を付けないので、練習は出さない（苦手曲の画面を開くだけ）。曲IDは試合の記録から（推測しない）
const PARTY_WEAK_MODE_BY_QUIZ_TYPE = { intro: "intro", random: "shuffle", outro: "outro", instant: "instant", lyrics: "lyrics" };
function renderPartyMissedSongs(match) {
  const section = elements.resultMissedSection;
  const row = elements.resultMissedChipRow;
  if (!section || !row) return;
  const songs = listPartyMissedSongIds(match)
    .map((songId) => SONGS.find((song) => song.id === songId))
    .filter(Boolean);
  section.hidden = songs.length === 0;
  renderMissedSongChips(row, songs, { mode: PARTY_WEAK_MODE_BY_QUIZ_TYPE[match?.settings?.quizType] ?? null });
}

function buildSummaryChipsForResult(match) {
  buildSummaryChips(elements.resultConfigSummary, match.settings);
}

async function handleRematchSameSettings() {
  if (!lastMatch) return;
  settings = normalizePartySettings(lastMatch.settings);
  elements.rematchButton.disabled = true;
  try {
    const prepared = await preparePartyMatch(settings);
    if (!prepared.ok) {
      elements.resultNote.textContent = prepared.message;
      return;
    }
    clearRevealTimers();
    startMatch(prepared.match, prepared.pool);
  } finally {
    elements.rematchButton.disabled = false;
  }
}

// ===== 初期化 =====
export function initPartyBattleScreens(newElements) {
  elements = newElements;
  settings = getLastPartySettings();

  // ラジオ類：変更のたびに設定へ反映し、関係する欄の表示を切り替える（操作音つき）
  const bindRadioGroup = (name, apply) => {
    document.querySelectorAll(`input[name="${name}"]`).forEach((radio) => {
      radio.addEventListener("change", () => {
        playSfx(SFX_EVENTS.UI_CLICK);
        apply(radio.value);
      });
    });
  };
  bindRadioGroup("party-player-count", (value) => {
    settings.playerCount = Number(value);
    if (settings.playerCount !== 3) settings.emptySeatId = null;
    renderPlayerNameFields();
    renderSeatFigure();
  });
  bindRadioGroup("party-quiz-type", (value) => {
    settings.quizType = value;
    renderQuestionCountOptions();
    renderConditionalFieldsets();
  });
  bindRadioGroup("party-song-source", (value) => {
    settings.songSource = value;
    renderSongSourceDetails();
  });
  bindRadioGroup("party-answer-method", (value) => {
    settings.answerMethod = value;
    renderConditionalFieldsets();
  });
  bindRadioGroup("party-otetsuki", (value) => {
    settings.otetsuki = value === "on";
  });
  bindRadioGroup("party-voice-timeout", (value) => {
    settings.voiceStartTimeoutSec = Number(value);
  });
  bindRadioGroup("party-instant-clip", (value) => {
    settings.instantClipSec = value;
  });
  bindRadioGroup("party-instant-max-listens", (value) => {
    settings.instantMaxListens = Number(value);
  });
  elements.playlistSelect.addEventListener("change", () => {
    settings.playlistId = elements.playlistSelect.value || null;
  });
  elements.manualSourceButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    openSongPicker();
  });
  // 【第4回実機QA修正】設定トップの「戻る」はホームの「パーティー対戦」カードが見える位置へ（main.js 側が実装。
  // 無ければ従来どおりスクロール記憶付きでホームへ）
  elements.setupBackButton.addEventListener("click", () => {
    if (elements.navigateHomeToPartyCard) elements.navigateHomeToPartyCard();
    else elements.navigateTo("start");
  });
  elements.setupHelpLink.addEventListener("click", () => elements.onShowHelp());
  elements.setupNextButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    handleSetupNext();
  });

  // 選曲画面（オンライン対戦の曲選択と同じ操作感。js/songGroupSelectList.js 参照）
  elements.pickerBackButton.addEventListener("click", () => closeSongPicker({ confirm: false }));
  // 【本人指示：テキスト入力中には音を付けない】検索欄の input は効果音なし
  elements.pickerSearchInput.addEventListener("input", () => {
    elements.pickerSearchClearButton.hidden = elements.pickerSearchInput.value === "";
    pickerList?.setSearchQuery(elements.pickerSearchInput.value);
  });
  bindSearchInputKeyboardAvoidance(elements.pickerSearchInput, elements.pickerSearchInput.closest(".search-field-row"));
  elements.pickerSearchClearButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.pickerSearchInput.value = "";
    elements.pickerSearchClearButton.hidden = true;
    pickerList?.setSearchQuery("");
    elements.pickerSearchInput.focus();
  });
  elements.pickerSelectedOnlyCheckbox.addEventListener("change", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    pickerList?.setShowSelectedOnly(elements.pickerSelectedOnlyCheckbox.checked);
  });
  // 全曲選択／全曲解除（グループ単位の全選択／全解除とは別。検索で隠れている曲も含む全曲が対象）
  elements.pickerSelectAllButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    pickerList?.selectAll();
  });
  elements.pickerDeselectAllButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    pickerList?.deselectAll();
  });
  elements.pickerDoneButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    closeSongPicker({ confirm: true });
  });
  elements.pickerStickyConfirmButton?.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    closeSongPicker({ confirm: true });
  });
  elements.pickerStickyToggle?.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    const isOpen = !elements.pickerReviewPanel.hidden;
    elements.pickerReviewPanel.hidden = isOpen;
    elements.pickerStickyToggle.setAttribute("aria-expanded", String(!isOpen));
  });

  // 開始前チェック
  elements.preflightBackButton.addEventListener("click", () => elements.navigateTo("partyBattleSetup"));
  elements.voiceTestButton.addEventListener("click", handleVoiceTest);
  elements.voiceDiagnosticsToggle.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.voiceDiagnostics.hidden = !elements.voiceDiagnostics.hidden;
  });
  elements.startButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    handleStart();
  });

  // 結果
  elements.rematchButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CONFIRM);
    handleRematchSameSettings();
  });
  elements.changeSettingsButton.addEventListener("click", () => {
    clearRevealTimers();
    if (lastMatch) settings = normalizePartySettings(lastMatch.settings);
    renderSetupFromSettings();
    elements.navigateTo("partyBattleSetup");
  });
  // 【第4回実機QA修正】結果画面の「終了」も設定トップへ（「同じ設定でもう一戦」＝即再戦、「設定を変えて再戦」＝
  // 設定画面へ、「終了」＝設定トップへ戻って一区切り。ホームへはそこから「戻る」でカード付近へ）
  elements.resultHomeButton.addEventListener("click", () => {
    clearRevealTimers();
    if (lastMatch) settings = normalizePartySettings(lastMatch.settings);
    returnToPartySetupTop();
  });
}
