// 歌詞クイズモード（1人用MVP）の設定画面・問題画面・結果画面を組み立てるファイル。
//
// 【設計方針】区間生成・ヒント進行・回答候補生成・採点はすべてjs/lyricsSegmentEngine.js・
// js/lyricsQuizEngine.js・js/lyricsQuizQuestionBuilder.jsの純粋関数に任せてあるため、
// このファイルの役割は「その結果を画面に表示する」「ボタン操作を受け取って次の状態へ進める」
// ことだけに絞っている。タイムアタック・ランダム再生クイズと同じ3画面構成
// （設定→問題→結果）だが、回答方式が「4択ボタン」ではなく「ヒントを見ながら曲名を探す」
// という別物のため、進行状態はgameStateに乗せず、このファイル内で完結させている
// （js/timeAttackScreen.jsが独自の実行中状態を持つのと同じ考え方）。
//
// 【出題範囲について】依頼にあった「現在のquestionSource基盤」は、MVPでは既存の
// タイムアタック・ランダム再生クイズと同じ「カテゴリ絞り込み」だけを窓口にしている
// （js/questionSource.jsのCATEGORY種別）。プレイリスト・お気に入り等の他の出題範囲は、
// 今後questionSource基盤を通じてそのまま拡張できる（このファイルの変更は不要な設計）。

import { SONGS } from "./data/songs.js";
import { QUESTION_SOURCE_TYPE } from "./questionSource.js";
import { filterSongsByCategory } from "./quiz.js";
import { computeRevealedHintLines } from "./lyricsSegmentEngine.js";
// 【2026-09-26追加・本人指示：サウンドシステム全面整備7章】正解・不正解は他のクイズ
// モードと同じ効果音（SFX_EVENTS.QUIZ_CORRECT/QUIZ_WRONG）で統一する。以前はこのモードだけ
// SFXの呼び出しが1件もなく、完全に無音だった（本人指示の監査で発覚）。
import { playCorrectSound, playWrongSound } from "./sfx.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { recordLyricsQuizWeakSongAttempt } from "./lyricsQuizWeakSongStats.js";
// 【2026-11-XX改訂・本人指示：大きい候補プールから曲名を選ぶUIでは五十音フィルターを使う】
// 以前はこのファイル自身がnormalizeForSearch/songMatchesSearchを直接呼んで検索だけを
// 行っていたが、一瞬チャレンジ・オンライン対戦と同じ50音ジャンプ付きの検索UI
// （js/answerPoolBrowseUi.js、js/onlineLyricsQuizBattleScreen.jsが最初に持っていた
// 実装を共通化したもの）へ統一した。検索・50音の判定ロジック自体は変えていない
// （js/answerPoolBrowseUi.js内部でsonglist.jsの同じ関数を使っている）。
import {
  createAnswerPoolBrowseState,
  resetAnswerPoolBrowseState,
  filterAnswerPool,
  renderAnswerJumpBar,
  bindSearchInputKeyboardAvoidance,
} from "./answerPoolBrowseUi.js";
import {
  loadLyricsQuizSourceForDevice,
  filterQuizzableSongs,
  validateLyricsQuizAvailability,
  buildLyricsQuizQuestions,
  resolveLyricsQuizSongPool,
  isLyricsQuizEligibleSong,
} from "./lyricsQuizQuestionBuilder.js";
import {
  createLyricsQuizResult,
  LARGE_ANSWER_POOL_THRESHOLD,
  LYRICS_QUIZ_ANSWER_OUTCOME,
} from "./lyricsQuizEngine.js";
import { getLyricsQuizBest, saveLyricsQuizBestIfBetter } from "./lyricsQuizScore.js";
import {
  createLyricsQuizRunState,
  getCurrentQuestion,
  isRunFinished,
  advanceHint,
  recordAnswerAndAdvance,
} from "./lyricsQuizRunState.js";
import { evaluateAndSaveAchievements } from "./achievementProgress.js";
import { renderAchievementUnlockEvents, clearAchievementUnlockEvents } from "./achievementDisplay.js";
import { savePlayHistoryEntry } from "./playHistory.js";
import {
  getLyricsQuizRevealAudioEnabled,
  setLyricsQuizRevealAudioEnabled,
  initRevealAudioToggle,
} from "./revealAudioPreference.js";
import { playSongFromRandomPosition, stopAudio } from "./audio.js";
import { promptAnswerConfirm } from "./answerConfirmPrompt.js";
import { renderMissedSongTitle } from "./missedSongReview.js"; // 【v451 review】間違えた曲から復習
import { resolveCustomQuizDistractorPool, isSelectedSongsDistractorMode } from "./customQuizAnswerScope.js"; // 【v453 games2・§11】
// 【2026-12-03追加・本人指示：答え合わせで、その問題のヒントを全部見たい】
import {
  renderHintReviewList,
  createHintReviewToggle,
  pairAnswersWithQuestionHints,
} from "./lyricsQuizHintReview.js";

// 【2026-12-03廃止】以前ここにあった「正解/不正解の演出を見せてから自動で次の問題へ進むまでの
// 待ち時間」（ANSWER_FEEDBACK_DELAY_MS＝0.9秒）は、答え合わせで全ヒントを読めるよう、
// どの経路でも答え合わせカードを通す仕様（presentAnswerOutcome参照）になったため使わなくなった。

let elements = null; // 設定画面
let questionElements = null; // 問題画面
// 【2026-11-XX新設】検索文字列・50音ジャンプの選択行（answerPoolBrowseUi.js参照）。
const answerBrowseState = createAnswerPoolBrowseState();
let resultElements = null; // 結果画面

let currentSettings = null; // { questionCountValue, categoryFilterValue, answerPoolSizeValue }
// 【2026-08-29追加、本人指示】この回が「通常の入り口（カテゴリー絞り込み）から始まった
// 歌詞クイズ」("normal")なのか、曲IDを直接指定して始まった回（"weakSongPractice"＝苦手曲
// モードB、"customQuiz"＝オリジナル問題作成モードの歌詞クイズタイプ）なのかを区別するフラグ。
// "normal"のときだけ、①js/lyricsQuizWeakSongStats.jsへ曲ごとの正誤を記録する
// ②自己ベスト・称号を更新する。それ以外（"normal"でない値すべて）は、既存の苦手曲モード
// （イントロ側）・オリジナル問題作成モード（イントロ側）と同じ考え方
// （js/main.jsのgameState.playMode==="special"の扱い）で、判定に使う統計への書き戻しを
// しない（自己強化ループ・練習結果の混入を避ける）・自己ベストや称号も更新しない
// （プレイ履歴にだけ、それぞれ専用のmodeIdで記録する）。
let currentRunSource = "normal";
// 「今何問目か」「各解答の記録」はjs/lyricsQuizRunState.jsの純粋関数で管理する
// （画面のDOMを介さずに進行ロジックだけを自動テストできるようにするため）。
let runState = null;
// 【v473 titles・§4】この回を始めたときの「全曲の歌詞がそろっているか」（マスター系の「全曲」の確かめ。称号の判定だけに使う）
//   catalogSongCount：アプリの歌詞クイズの全曲（歌詞のある曲。固定の数は使わない）／playableSongCount：そのうち端末に歌詞がある曲
// 【v474 titles・§3】quizzableSongIds：この回の出題範囲で、答えが1曲に決まる行があり出題できる曲の id（全曲の歌詞がそろった
//   端末で範囲が全曲なら＝アプリの歌詞クイズの今の出題対象の全曲）。マスター系の「全曲」は、この曲が全部出題されたかで確かめる
let currentLyricsCoverage = { catalogSongCount: null, playableSongCount: null, quizzableSongIds: null };
// 「今どのヒント段階を画面に表示しているか」。採点に使う「到達した最大ヒント段階」
// （runState.currentHintCount）とは別に持つ。ヒント一覧のボタンで過去のヒントへ
// 戻って見返しても、runState.currentHintCountは変わらない＝使用ヒント数は減らない
// （本人の指示どおり）。1〜runState.currentHintCountの範囲だけを取りうる。
let viewingHintLevel = 1;
let hasAnsweredCurrentQuestion = false;
let questionStartedAt = 0;
let runStartedAt = 0;
// 【2026-11-XX新設・実機バグ調査：仕様総監査で発見】buildAndStartRun()は
// loadSongsWithLyrics()でIndexedDBの読み込みを非同期に待つ。この待機中に
// quitLyricsQuizRun()で明示的に離脱した後、遅れてbuildAndStartRun()が解決すると、
// 既に離脱したはずのrunStateを上書きし、elements.onStart()が強制的に問題画面へ
// 呼び戻してしまう不具合があった（js/audio.jsのcurrentPlaybackTokenと同じ考え方の
// 世代トークン。buildAndStartRun()が呼ばれるたびに発行し、await後に「自分がまだ
// 最新の開始要求か」を確認してから状態を書き換える）。
let runRequestToken = 0;
let elapsedTimerId = null;
// 正解/不正解演出のあと、自動で次の問題へ進むsetTimeoutの予約ID。
// 途中でクイズをやめたときにこれを解除し忘れると、離脱後に古いタイマーが発火して
// 勝手に次の問題や結果画面へ進んでしまう（quitLyricsQuizRun()参照）。
let pendingAnswerFeedbackTimeoutId = null;

// 【2026-11-XX新設→2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】
// 以前は答え合わせ楽曲をREVEAL_AUDIO_DURATION_SEC（7秒）で強制停止していたが、本人指示
// により「固定時間では止めず、音源そのものの終わりまで再生できる。止めるのは『次へ』を
// 押した瞬間だけ」という仕様へ変更した。そのため「止めるためのタイマー」は廃止し、
// 「次へ」ボタンを解禁するsetTimeoutの予約ID（誤タップ防止）だけが残る。
let revealAudioNextEnableTimeoutId = null;
// 「次へ」ボタンを解禁するまでの誤タップ防止時間。
const REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS = 500;
// 【2026-09-09新設】答え合わせ楽曲に渡すplaySongFromRandomPosition()の再生時間上限。
// 「最後まで再生する」の実体は、この上限に達する前に音源そのものが自然に終わって
// 止まること（playSongFromRandomPosition()は残り時間が上限に満たない場合、自然終了に
// 任せる設計になっている）。この上限自体は「万一に備えた安全装置」であり、＝LOVEの
// 実際の楽曲尺（数分程度）よりも十分大きい値にしてあるため、実用上は音源の末尾までしか
// 再生されない。次へ押下時はこの秒数を待たず、その場でstopAudio()により即座に停止する。
const REVEAL_AUDIO_MAX_DURATION_SEC = 600;

// ===== 1. 設定画面 =====

// elements: {
//   startButton, startError, bestChip,
//   onStart: 出題が確定し、問題画面へ進める準備ができたときに呼ばれるコールバック（引数なし）,
// }
export function initLyricsQuizSetupScreen(newElements) {
  elements = newElements;
  elements.startButton.addEventListener("click", handleStartButtonClick);

  document
    .querySelectorAll('input[name="lyrics-quiz-question-count"], input[name="lyrics-quiz-answer-pool-size"]')
    .forEach((input) => input.addEventListener("change", updateBestChip));

  // 【2026-10-01追加・本人指示：実機テストで発覚、出題数・カテゴリ・回答候補数の
  // ラジオボタンが無音だった】既存のオンライン対戦側と同じ、変更のたびにUI_CLICK効果音を
  // 鳴らす操作音を追加する（カテゴリは元々change時の処理自体が無かったため、リスナーごと追加）。
  document
    .querySelectorAll(
      'input[name="lyrics-quiz-question-count"], input[name="lyrics-quiz-category-filter"], input[name="lyrics-quiz-answer-pool-size"]'
    )
    .forEach((input) => input.addEventListener("change", () => playSfx(SFX_EVENTS.UI_CLICK)));

  initRevealAudioToggle(
    'input[name="lyrics-quiz-reveal-audio"]',
    getLyricsQuizRevealAudioEnabled,
    setLyricsQuizRevealAudioEnabled,
    () => playSfx(SFX_EVENTS.UI_CLICK)
  );
}

function getSelectedSettings() {
  return {
    questionCountValue: document.querySelector('input[name="lyrics-quiz-question-count"]:checked').value,
    categoryFilterValue: document.querySelector('input[name="lyrics-quiz-category-filter"]:checked').value,
    answerPoolSizeValue: document.querySelector('input[name="lyrics-quiz-answer-pool-size"]:checked').value,
  };
}

// 選択中の出題数・回答方式に対応する自己ベストを表示する（ラジオボタンを切り替えるたびに呼ばれる）。
export function updateBestChip() {
  if (!elements) return;
  const { questionCountValue, answerPoolSizeValue } = getSelectedSettings();
  const best = getLyricsQuizBest(questionCountValue, answerPoolSizeValue);

  if (!best) {
    elements.bestChip.classList.add("is-empty");
    elements.bestChip.textContent = "自己ベスト：記録なし";
    return;
  }
  elements.bestChip.classList.remove("is-empty");
  elements.bestChip.textContent =
    `自己ベスト：${best.correctCount}/${best.totalQuestions}問正解・平均ヒント${best.averageHintsUsed.toFixed(1)}回`;
}

async function handleStartButtonClick() {
  const settings = getSelectedSettings();
  currentRunSource = "normal";
  await buildAndStartRun(settings);
}

// 直前と同じ設定のまま、問題を再抽選して開始する（「もう一度挑戦する」用）。
// 出題数不足等で開始できない事態は、直前に一度成立した設定を再利用するだけなので
// 現在（直近に開始した）回が、「通常の入り口」以外（苦手曲モードBの練習・オリジナル問題
// 作成モードの歌詞クイズタイプ）から始まったかどうか。js/main.js側が「戻る」ボタンの
// 文言・戻り先画面をどちらにするか判断するために使う（2026-08-29追加・改訂）。
export function isLyricsQuizPracticeRun() {
  return currentRunSource !== "normal";
}

// 【2026-10-01追加・本人指示：実機で発覚、オリジナル問題作成モードから歌詞クイズを
// 始めたのに「苦手曲モードへ戻る」と表示され実際に苦手曲モードへ遷移するバグの修正】
// isLyricsQuizPracticeRun()は"weakSongPractice"と"customQuiz"を区別せず1つにまとめて
// いたため、js/main.js側の戻るボタン・戻り先判定が常に苦手曲モード扱いになっていた。
// js/instantChallengeScreen.jsのisInstantChallengeWeakSongsPractice()・
// isInstantChallengeFromCustomPreset()と同じパターンで、起点ごとに個別の判定関数を
// 用意する（既存のcurrentRunSource自体は変更しない、読み取り方だけを増やす）。
export function isLyricsQuizWeakSongsPractice() {
  return currentRunSource === "weakSongPractice";
}

export function isLyricsQuizFromCustomPreset() {
  return currentRunSource === "customQuiz";
}

// 直前と同じ設定のまま、問題を再抽選して開始する（「もう一度挑戦する」用）。
// 出題数不足等で開始できない事態は、直前に一度成立した設定を再利用するだけなので
// 通常は起こらないが、念のため同じ検証を通してから開始する。
// 【2026-08-29改訂】currentRunSourceは直前の回のままにする（通常プレイのリトライは
// 通常のまま、苦手曲モードBの練習・オリジナル問題作成モードのリトライもそれぞれ同じ種類のまま）。
export async function retryLyricsQuizRun() {
  if (!currentSettings) return;
  await buildAndStartRun(currentSettings);
}

// 【2026-08-29新設、2026-08-29改訂・本人指示】苦手曲モードB（歌詞クイズ版）・オリジナル問題
// 作成モードの歌詞クイズタイプから、カテゴリー絞り込みではなく「曲IDを直接指定して」出題を
// 開始する。曲プールの決め方以外（問題の組み立て・進行・結果画面）は通常の歌詞クイズと
// 完全に同じ仕組みをそのまま再利用する（本人指示：「既存の歌詞クイズの出題・進行エンジンを
// できる限り再利用してください」）。
// questionCountValueは常に"all"（渡された曲IDすべて）にする。呼び出し側
// （js/weakSongsScreen.js・オリジナル問題作成モードの選曲画面）で「実際に出題する曲」を
// すでに絞り込み済みのため、ここでさらに絞り込む必要はない。
// sourceは"weakSongPractice"（苦手曲モードB）または"customQuiz"（オリジナル問題作成モード）。
// 戻り値：実際に開始できたかどうか（呼び出し側が、開始できなかった場合に案内を出せる
// ようにするため。この画面自身のstartErrorはここでは表示されない別画面からの呼び出しのため）。
// distractorMode（2026-10-01追加・本人指示：正解プールと不正解候補プールの分離）：
// 選んだ曲（正解の出題対象）とは別に、指定カテゴリー全体（表題曲のみ/表題曲＋全員曲/全曲）を
// 回答候補の母集団にする（js/main.jsのbeginCustomQuiz()等、他のオリジナル問題作成タイプと
// 同じ設計）。省略時（null）だけ、今までどおり曲IDそのものが回答候補の母集団にもなる。
// 【2026-09-09改訂・本人指示：苦手曲モード全体の出題プールと回答候補プールの設計統一】
// 苦手曲モードBの練習（js/main.jsのbeginWeakSongsLyricsPractice）は"all"（全曲）を渡す
// ように改訂した。以前はここを省略しており、苦手曲が4曲未満だと回答候補も苦手曲数までしか
// 出ないバグ（苦手曲モード「一瞬」と同型）を抱えていたため。
export async function startManualSelectionLyricsQuizRun(songIds, answerPoolSizeValue, source, distractorMode = null) {
  currentRunSource = source;
  return buildAndStartRun({
    questionCountValue: "all",
    categoryFilterValue: "all",
    answerPoolSizeValue,
    manualSongIds: songIds,
    distractorMode,
  });
}

// 出題数不足チェック→問題セットの組み立て→実行中状態のリセット、までを行う共通処理。
// 開始できた場合はelements.onStart()を呼ぶ（開始できなければ何も呼ばない）。戻り値は
// 実際に開始できたかどうか。
// settings.manualSongIdsがあれば（苦手曲モードBの練習）曲IDを直接プールにし、無ければ
// （通常の入り口）今までどおりカテゴリー絞り込みでプールを決める。
async function buildAndStartRun(settings) {
  elements.startError.hidden = true;
  // 【2026-11-XX追加・実機バグ調査：仕様総監査で発見】この呼び出し自身の世代番号を
  // 発行する。下のawait（IndexedDB読み込み）の間に、より新しい開始要求
  // （retry/restart/開始ボタン連打）や明示的な離脱（quitLyricsQuizRun()）が入ったら、
  // 自分は「追い越された」と判断してrunStateを一切書き換えずに終える。
  const myToken = ++runRequestToken;

  // 【2026-08-08修正】resolveSongPool()ではなく、歌詞クイズ対象外の曲
  // （Overture等、ボーカルの無い曲）を除いたresolveLyricsQuizSongPool()を使う。
  const songPool = resolveLyricsQuizSongPool(
    settings.manualSongIds
      ? { type: QUESTION_SOURCE_TYPE.MANUAL_SELECTION, songIds: settings.manualSongIds }
      : { type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue: settings.categoryFilterValue }
  );
  // 【2026-10-28変更・本人指示：答えが1曲に決まらない問題の防止】出題範囲の曲の歌詞に加えて、
  // 端末にある全曲の歌詞と比べた「出題しない行」を付けて読み込む
  // （js/lyricsQuizQuestionBuilder.jsのloadLyricsQuizSourceForDevice()参照）。
  // 【2026-12-15 v451】端末に歌詞がある曲の一覧も受け取り、歌詞が端末に無い曲を選択肢に入れない
  // （その曲との重なりは確かめられないため。js/lyricsQuizQuestionBuilder.jsのgenerateAnswerPoolPreferringDeviceLyrics参照）。
  const { songsWithLyrics, deviceLyricsSongIds } = await loadLyricsQuizSourceForDevice(songPool);
  if (myToken !== runRequestToken) return false; // 追い越された：何もせず終える

  const availability = validateLyricsQuizAvailability(songsWithLyrics, settings.questionCountValue);

  if (!availability.ok) {
    elements.startError.hidden = false;
    elements.startError.textContent = availability.reason;
    logInsufficientSongsForDebug(songPool, songsWithLyrics);
    return false;
  }

  // 【2026-10-01新設・本人指示：正解プールと不正解候補プールの分離】settings.distractorMode
  // が渡された場合、回答候補（ダミー選択肢）の母集団を「選んだ曲だけ」ではなく「指定
  // カテゴリー全体」にする（js/main.jsのbeginCustomQuiz()等、他のオリジナル問題作成
  // タイプと同じ設計）。オリジナル問題作成モードの歌詞クイズタイプ・苦手曲モードBの練習
  // （2026-09-09改訂でdistractorMode: "all"を渡すようにした）はこちらを通る。
  // distractorModeを渡さない通常の入り口（カテゴリー絞り込みでの通常プレイ）だけは
  // 今までどおりsongPool自身が回答候補の母集団になる。
  // 【v453 games2・§11】範囲が「選んだ曲だけ」（セトリから開いたときの既定）なら、選んだ曲のうち端末に歌詞がある曲で
  // 選択肢を作る。8曲未満（または選択肢の数より少ない）なら全曲から。正解は下の組み立てで必ず選択肢に入る
  const allEligibleSongIds = () => filterSongsByCategory(SONGS, "all").filter(isLyricsQuizEligibleSong).map((song) => song.id);
  const distractorSongPool = !settings.distractorMode
    ? songPool
    : isSelectedSongsDistractorMode(settings.distractorMode)
      ? resolveCustomQuizDistractorPool({
          distractorMode: settings.distractorMode,
          selectedPool: songPool.filter((songId) => !deviceLyricsSongIds || deviceLyricsSongIds.includes(songId)),
          categoryPool: null,
          allPool: allEligibleSongIds(),
          answerPoolSizeValue: settings.answerPoolSizeValue,
        }).pool
      : filterSongsByCategory(SONGS, settings.distractorMode)
          .filter(isLyricsQuizEligibleSong)
          .map((song) => song.id);

  const seed = Math.floor(Math.random() * 0x100000000) >>> 0;
  currentSettings = settings;
  const lyricsCatalogSongIds = resolveLyricsQuizSongPool({ type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue: "all" });
  currentLyricsCoverage = {
    catalogSongCount: lyricsCatalogSongIds.length,
    playableSongCount: deviceLyricsSongIds ? lyricsCatalogSongIds.filter((songId) => deviceLyricsSongIds.includes(songId)).length : null,
    // 歌詞クイズは1曲につき1問（js/lyricsQuizQuestionBuilder.js の pickQuestionEntries：同じ曲は2回出ない）。
    // 全曲の歌詞がそろっていても、答えが1曲に決まる行が無い曲は出題されないので、その曲は「全曲」の対象から外す
    quizzableSongIds: filterQuizzableSongs(songsWithLyrics).map((entry) => entry.song.id),
  };
  const questions = buildLyricsQuizQuestions({
    songsWithLyrics,
    songPool,
    distractorSongPool,
    questionCountValue: settings.questionCountValue,
    answerPoolSizeValue: settings.answerPoolSizeValue,
    seed,
    deviceLyricsSongIds,
  });
  runState = createLyricsQuizRunState(questions);
  runStartedAt = Date.now();

  elements.onStart();
  return true;
}

// 出題可能な曲が足りない場合に、どの曲が原因かを曲名でブラウザのConsoleにだけ出す
// （一般利用者向け画面には出さない。デバッグ時に曲名で確認できるようにという本人の要望への対応）。
// 「歌詞データ自体が無い曲」と「歌詞データはあるが有効な区間が作れない曲」を分けて表示する。
function logInsufficientSongsForDebug(songPool, songsWithLyrics) {
  const titleOf = (songId) => SONGS.find((song) => song.id === songId)?.title ?? songId;

  const withLyricsIds = new Set(songsWithLyrics.map((entry) => entry.song.id));
  const noLyricsData = songPool.filter((songId) => !withLyricsIds.has(songId)).map(titleOf);

  const quizzableIds = new Set(filterQuizzableSongs(songsWithLyrics).map((entry) => entry.song.id));
  const insufficientSegments = songsWithLyrics
    .filter((entry) => !quizzableIds.has(entry.song.id))
    .map((entry) => entry.song.title);

  console.warn("[歌詞クイズ] 出題対象から除外された曲", { 歌詞データが無い: noLyricsData, 有効な区間が作れない: insufficientSegments });
}

// ===== 2. 問題画面 =====

// questionElements: {
//   progress, elapsedTime, hintLevelLabel, hintLevelNav, hintList, nextHintButton, skipButton,
//   answerSection, answerSearchRow, answerSearchInput, answerCount, answerList,
//   answerReveal, answerRevealStatus, answerRevealTitle, answerRevealMeta, answerRevealNextButton,
//   backButton, quitConfirmModal, quitCancelButton, quitRestartButton, quitConfirmButton,
//   onQuit: 「今回の挑戦をやめる」が確定したときに呼ばれるコールバック（引数なし）。
//     画面遷移はmain.js側だけで行うというプロジェクトの決まりに合わせ、実際の
//     showScreen()呼び出しはこのコールバック側（main.js）に任せる。このファイル自身は
//     呼ぶ前に進行状態の後片付けをすべて終わらせておく（quitLyricsQuizRun()参照）。
// }
export function initLyricsQuizQuestionScreen(newElements) {
  questionElements = newElements;
  questionElements.nextHintButton.addEventListener("click", handleNextHintButtonClick);
  questionElements.skipButton.addEventListener("click", handleSkipButtonClick);
  questionElements.answerRevealNextButton.addEventListener("click", handleAnswerRevealNextButtonClick);
  questionElements.answerSearchInput.addEventListener("input", () => {
    // 検索を始めたら50音ジャンプの選択行はいったん解除する（js/onlineLyricsQuizBattleScreen.js・
    // js/instantChallengeScreen.jsと同じ、検索を優先する既存の設計）。
    // 【2026-09-06修正】jumpRowKeyをnullに戻すのに合わせて、ジャンプバー自身の見た目
    // （「すべて」がactiveに戻る）も必ず再描画する（renderAnswerJumpBarAndButtons参照）。
    answerBrowseState.searchQuery = questionElements.answerSearchInput.value;
    answerBrowseState.jumpRowKey = null;
    const pool = getCurrentQuestion(runState).answerPool;
    if (questionElements.answerJumpBar && !questionElements.answerJumpBar.hidden) {
      renderAnswerJumpBarAndButtons(pool);
    } else {
      renderAnswerButtons(pool);
    }
  });
  bindSearchInputKeyboardAvoidance(questionElements.answerSearchInput, questionElements.answerSearchRow);

  questionElements.backButton.addEventListener("click", openLyricsQuizQuitConfirmModal);
  questionElements.quitCancelButton.addEventListener("click", closeLyricsQuizQuitConfirmModal);
  // 【2026-08-29追加、本人指示（追加5）】「やり直す」：今回と同じ設定（currentSettings、
  // 苦手曲モードBの練習中ならcurrentRunSourceも維持）のまま、最初から再抽選して始め直す。
  if (questionElements.quitRestartButton) {
    questionElements.quitRestartButton.addEventListener("click", () => {
      closeLyricsQuizQuitConfirmModal();
      restartLyricsQuizRun();
    });
  }
  questionElements.quitConfirmButton.addEventListener("click", () => {
    closeLyricsQuizQuitConfirmModal();
    quitLyricsQuizRun();
  });
  // オーバーレイの背景部分をクリックしたときも閉じる（誤って終了しない。既存の
  // #quiz-quit-confirm-modalと同じ考え方。event.targetがオーバーレイ自身のときだけ、
  // つまりモーダルカードの外側をクリックしたときだけ閉じる）。
  questionElements.quitConfirmModal.addEventListener("click", (event) => {
    if (event.target === questionElements.quitConfirmModal) {
      closeLyricsQuizQuitConfirmModal();
    }
  });
  // Escキーは「クイズを続ける」と同じ扱いにする（誤って終了させないため、Escでは
  // 閉じるだけで終了はしない）。このモーダルが開いているときだけ反応する。
  document.addEventListener("keydown", (event) => {
    if (questionElements.quitConfirmModal.hidden) return;
    if (event.key === "Escape") closeLyricsQuizQuitConfirmModal();
  });
}

function openLyricsQuizQuitConfirmModal() {
  questionElements.quitConfirmModal.hidden = false;
  // 誤ってEnterキー等で「今回の挑戦をやめる」を押してしまわないよう、
  // 表示時は安全な方の「クイズを続ける」ボタンへフォーカスを合わせる。
  questionElements.quitCancelButton.focus();
}

function closeLyricsQuizQuitConfirmModal() {
  questionElements.quitConfirmModal.hidden = true;
}

// 途中で歌詞クイズをやめるときの後片付けをまとめて行う。画面をただ切り替えるだけでなく、
// 実行中の状態を必ず明示的に破棄する（本人の要望：以前オンライン対戦で、Firebase側の
// 状態を変えないまま画面だけ移動してしまい不整合が起きた反省から、今回はそれを避けたい）。
// ・経過時間タイマーを止める
// ・正解/不正解演出のあとに自動で次の問題へ進む予約（setTimeout）を解除する
//   （解除しないと、離脱後にタイマーが発火し、もう表示されていない問題の続きが
//   　勝手に進行してしまう）
// ・検索欄をクリアする
// ・runStateをnullにする（今の問題配列・currentQuestionIndex・currentHintCount・
//   　回答履歴は、すべてrunStateの中にまとまっているため、これで一括して破棄される。
//   　次回開始時は必ずcreateLyricsQuizRunState()から作り直すので、古い内容が
//   　引き継がれることはない）
// ・viewingHintLevelを1に戻す
// 結果は一切作成せず（createLyricsQuizResult()を呼ばない）、自己ベストも更新しない。
function quitLyricsQuizRun() {
  stopElapsedTimer();
  clearPendingAnswerFeedbackTimeout();
  questionElements.answerSearchInput.value = "";
  hideAnswerReveal(); // 正解確認カードを表示したまま離脱した場合に備え、必ず隠しておく
  // 【2026-11-XX追加・実機バグ調査：仕様総監査で発見】まだ解決していないbuildAndStartRun()
  // （やり直す・開始ボタン連打等で予約されたもの）があれば無効化する。これが無いと、
  // 明示的に離脱した直後に古いbuildAndStartRun()が遅れて解決し、問題画面へ引き戻して
  // しまう競合状態があった。
  runRequestToken += 1;

  runState = null;
  viewingHintLevel = 1;
  hasAnsweredCurrentQuestion = false;

  questionElements.onQuit();
}

// 「やり直す」（2026-08-29追加、本人指示の追加5）：quitLyricsQuizRun()と全く同じ後片付け
// （タイマー停止・保留中のタイムアウト解除・検索欄クリア・正解確認カードを隠す）を行うが、
// onQuit()で画面を離れる代わりに、同じ設定（currentSettings）でretryLyricsQuizRun()を呼び、
// その場で新しい問題セットを開始する。currentRunSourceは変えないため、苦手曲モードBの
// 練習中に「やり直す」を押しても、通常プレイ用の統計へ誤って書き戻されることはない。
async function restartLyricsQuizRun() {
  stopElapsedTimer();
  clearPendingAnswerFeedbackTimeout();
  questionElements.answerSearchInput.value = "";
  hideAnswerReveal();
  viewingHintLevel = 1;
  hasAnsweredCurrentQuestion = false;

  await retryLyricsQuizRun();
}

function formatElapsed(ms) {
  return `${Math.floor(ms / 1000)}秒`;
}

function startElapsedTimer() {
  stopElapsedTimer();
  questionElements.elapsedTime.textContent = formatElapsed(0);
  elapsedTimerId = setInterval(() => {
    questionElements.elapsedTime.textContent = formatElapsed(Date.now() - runStartedAt);
  }, 1000);
}

function stopElapsedTimer() {
  if (elapsedTimerId !== null) {
    clearInterval(elapsedTimerId);
    elapsedTimerId = null;
  }
}

// 問題画面を開くたびに呼ぶ（main.js側でshowScreen()の直後に呼ぶ想定）。
export function startLyricsQuizPlay() {
  startElapsedTimer();
  renderCurrentQuestion();
}

function renderCurrentQuestion() {
  const question = getCurrentQuestion(runState);
  hasAnsweredCurrentQuestion = false;
  questionStartedAt = Date.now();
  viewingHintLevel = 1;

  questionElements.progress.textContent = `第${runState.currentQuestionIndex + 1}問 / ${runState.questions.length}問`;
  questionElements.skipButton.disabled = false;
  hideAnswerReveal(); // 前の問題の正解確認カードが残っていないよう、必ず隠してから始める

  renderHint(question);
  renderAnswerArea(question);
}

// デバッグ用ログ（区間の選ばれ方・ヒントが止まった理由の確認用）を出すかどうか。
// 通常のプレイでは表示しない。js/main.jsのisRandomPlaybackDebugLoggingEnabled()と
// 同じ考え方で、ブラウザのコンソールで以下を実行してから再読み込みすると有効になる：
//   localStorage.setItem("equalLoveIntroQuiz.debugLyricsQuiz", "1")
// 【重要】歌詞本文（segment.text）は絶対にログへ出さない。曲名・区間の位置情報・
// 品質スコアなど、歌詞本文を含まない情報だけを出す。
function isLyricsQuizDebugLoggingEnabled() {
  try {
    return localStorage.getItem("equalLoveIntroQuiz.debugLyricsQuiz") === "1";
  } catch {
    return false;
  }
}

// DEBUGログに出す「今どのDOM形式（見た目の版）で動いているか」の目印。
// 見た目を大きく変えるたびに文字列を変える。本人が実機で「今のは新しい版か」を
// 判断したいときに、この値だけで判断できるようにするための簡易な目印
// （キャッシュが古いままだと、そもそもこのログ自体が出ない・別の値になる）。
const LYRICS_QUIZ_HINT_UI_VERSION = "hint-nav-v1（積み上げ表示＋段階ボタンで行き来可能）";

// hintLevel段階目で新しく追加された行の行番号を返す（1段階目は基準行そのもの）。
// 【2026-10-01改訂】新方式ではhints[i]自体が既に独立した1行のため、「そのレベルで
// 新しく増えた行」は常にそのレベル自身のstartLineになる（差分計算が不要になった）。
function computeAddedLineForLevel(hints, hintLevel) {
  return hints[hintLevel - 1].startLine;
}

function logHintDebugInfo(question, viewedHint) {
  if (!isLyricsQuizDebugLoggingEnabled()) return;
  const segment = viewedHint.segment;
  const lastHint = question.hints[question.hints.length - 1];
  console.log("[歌詞クイズ] ヒント表示", {
    domVersion: LYRICS_QUIZ_HINT_UI_VERSION,
    songTitle: question.song.title,
    segmentId: segment.id,
    hintLevel: viewedHint.hintLevel,
    maxHintLevelReached: runState.currentHintCount,
    lineCount: segment.endLine - segment.startLine + 1,
    startLine: segment.startLine,
    endLine: segment.endLine,
    addedLine: computeAddedLineForLevel(question.hints, viewedHint.hintLevel),
    quality: segment.quality,
    isRepeat: segment.isRepeat,
    containsTitle: segment.containsTitle,
    // 途中で打ち切られた場合だけ値が入る（js/lyricsSegmentEngine.jsのbuildHintSequence()参照）。
    growthStoppedReason: lastHint.stopReason ?? null,
  });
}

// 新しく表示された行が画面外にある場合、そこまで自動スクロールする。
// prefers-reduced-motionが有効な環境ではアニメーションさせない。
function scrollHintElementIntoView(element) {
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion ? "auto" : "smooth" });
}

// これまでに公開したヒントの行を、歌詞の登場順（上から下）に、それぞれ
// 「ヒント1」「ヒント2」のようなラベル付きで表示する。過去に表示した行は消さない
// （本人からの指摘：以前は段階が進むと別の区間へ切り替わり、前のヒントが消えて
// 「情報が減った」ように見えることがあったため、常に積み上げ表示にする）。
// viewingHintLevelまでの行を表示する（到達済みの段階なら、過去の段階へ戻って
// その時点までの表示に戻すこともできる。詳しくはhandleHintLevelNavClick()参照）。
//
// newlyRevealedLevel: 「次のヒントを見る」で今まさに新しく開放した段階（本人指示：
// 新しく追加されたヒントだけ軽くフェードインさせる）。段階ボタンで過去を振り返っている
// だけのとき（handleHintLevelNavClick経由）はnullを渡し、フェードインさせない。
function renderHintList(question, newlyRevealedLevel = null) {
  const revealed = computeRevealedHintLines(question.hints, viewingHintLevel);
  questionElements.hintList.innerHTML = "";

  let currentElement = null;
  let newlyRevealedElement = null;
  revealed.forEach((entry) => {
    const item = document.createElement("li");
    item.className = "lyrics-quiz-hint-line";

    const badge = document.createElement("span");
    badge.className = "lyrics-quiz-hint-line-badge";
    badge.textContent = `ヒント${entry.level}`;
    item.appendChild(badge);

    const text = document.createElement("p");
    text.className = "lyrics-quiz-hint-line-text";
    text.textContent = entry.text;
    item.appendChild(text);

    questionElements.hintList.appendChild(item);
    if (entry.level === viewingHintLevel) {
      item.classList.add("is-current");
      currentElement = item;
    }
    if (entry.level === newlyRevealedLevel) {
      item.classList.add("is-newly-revealed");
      newlyRevealedElement = item;
    }
  });

  // 新しく開放したヒントがあれば、そのヒントが見える位置まで自動スクロールする
  // （ヒント領域内だけ。回答候補一覧のスクロール位置は触らない）。無ければ今見ている
  // 段階（currentElement）を優先する。
  const scrollTarget = newlyRevealedElement ?? currentElement;
  if (scrollTarget) scrollHintElementIntoView(scrollTarget);
}

// これまでに開放した段階（1〜runState.currentHintCount）へ、いつでも自由に
// 表示を切り替えられるボタン列を作る。未開放の段階はdisabledにする
// （本人の指示：戻って見返せるが、まだ見ていない段階を先に覗くことはできない）。
function renderHintLevelNav(question) {
  questionElements.hintLevelNav.innerHTML = "";
  question.hints.forEach((hint) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lyrics-quiz-hint-level-button";
    button.textContent = `ヒント${hint.hintLevel}`;
    button.disabled = hint.hintLevel > runState.currentHintCount;
    if (hint.hintLevel === viewingHintLevel) button.classList.add("is-active");
    button.addEventListener("click", () => handleHintLevelNavClick(hint.hintLevel, question));
    questionElements.hintLevelNav.appendChild(button);
  });
}

// 開放済みのヒント段階ボタンが押されたときの処理。表示だけを切り替え、
// runState.currentHintCount（＝採点に使う「到達した最大ヒント段階」）は変更しない
// （戻って見返しても使用ヒント数が減らないようにするため）。
function handleHintLevelNavClick(level, question) {
  if (level > runState.currentHintCount) return;
  viewingHintLevel = level;
  renderHint(question);
}

function renderHint(question, newlyRevealedLevel = null) {
  const viewedHint = question.hints[viewingHintLevel - 1];
  logHintDebugInfo(question, viewedHint);

  questionElements.hintLevelLabel.textContent = `ヒント ${viewingHintLevel} / ${question.hints.length}`;
  renderHintList(question, newlyRevealedLevel);
  renderHintLevelNav(question);
  questionElements.nextHintButton.disabled =
    hasAnsweredCurrentQuestion || runState.currentHintCount >= question.hints.length;
}

function handleNextHintButtonClick() {
  const question = getCurrentQuestion(runState);
  if (hasAnsweredCurrentQuestion || runState.currentHintCount >= question.hints.length) return;
  runState = advanceHint(runState);
  // 新しく開放した段階へ表示も進める（過去の段階を見ていた状態から押しても、
  // 常に「新しく見えるようになった段階」へジャンプする、という自然な挙動にする）。
  viewingHintLevel = runState.currentHintCount;
  renderHint(question, runState.currentHintCount);
}

function renderAnswerArea(question) {
  const pool = question.answerPool;
  const isLargePool = pool.length >= LARGE_ANSWER_POOL_THRESHOLD;

  // 【2026-11-XX新設・本人指示：問題ごとに検索・50音ジャンプ状態を完全リセット】
  // js/instantChallengeScreen.jsのrenderAnswerArea()と同じ理由。
  resetAnswerPoolBrowseState(answerBrowseState);
  // 【2026-11-XX追加・本人指示Q1：固定回答候補UIの統一】検索欄を出さない小さいプール
  // （4択・10択）のときだけ、2列グリッド表示にする（css/style.cssの
  // .lyrics-quiz-answer-list.is-fixed-choice-grid参照）。全曲検索等の大きいプールは
  // 従来どおり縦1列のまま。
  questionElements.answerList.classList.toggle("is-fixed-choice-grid", !isLargePool);
  questionElements.answerSearchRow.hidden = !isLargePool;
  if (isLargePool) {
    questionElements.answerSearchInput.value = "";
    questionElements.answerCount.textContent = `${pool.length}曲`;
  }
  if (questionElements.answerJumpBar) {
    questionElements.answerJumpBar.hidden = !isLargePool;
    if (isLargePool) renderAnswerJumpBarAndButtons(pool);
    else renderAnswerButtons(pool);
  } else {
    renderAnswerButtons(pool);
  }
}

// 【2026-09-06修正・本人のiPhone実機報告で発覚】50音ジャンプバー（すべて／あ／か…）の
// チップを押すと絞り込み自体（filterAnswerPool）は正しく効いていたのに、押したチップの
// 見た目（is-active）がいつまでも「すべて」のままになる不具合があった。原因は、
// renderAnswerJumpBar()のonChangeコールバックがrenderAnswerButtons(pool)しか呼んでおらず、
// ジャンプバー自身（各チップのis-active）を再描画していなかったこと。検索欄への入力時も
// 同様に、jumpRowKeyをnullへ戻しているのにジャンプバーの見た目は再描画していなかった。
// js/onlineLyricsQuizBattleScreen.js（この検索・ジャンプUIの元になった実装）は
// renderCurrentQuestionState()という共通の再描画関数を都度呼んでいるため、この問題が
// 起きていなかった。ここでは同じように「ジャンプバーと回答候補一覧の両方を必ずセットで
// 再描画する」関数を用意し、絞り込み状態が変わりうる箇所（ジャンプバー自身のクリック・
// 検索欄への入力）の両方から必ずこちらを呼ぶようにする。
function renderAnswerJumpBarAndButtons(pool) {
  renderAnswerJumpBar(questionElements.answerJumpBar, answerBrowseState, () => renderAnswerJumpBarAndButtons(pool));
  renderAnswerButtons(pool);
}

function renderAnswerButtons(pool) {
  const filtered = filterAnswerPool(pool, answerBrowseState);

  questionElements.answerList.innerHTML = "";
  filtered.forEach((song) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button lyrics-quiz-answer-button";
    button.textContent = song.title;
    button.dataset.songId = song.id;
    // 【2026-09-06改訂・本人指示：誤タップ防止のため回答確認モーダルを導入】以前は
    // bindPressReleaseAnswer（押したままボタンの外へ指を逃がせばキャンセルできる方式）を
    // 使っていたが、スクロール中の誤回答・ネイティブclickのすり抜け等、実機で複数回
    // 不具合が発生していた。オフライン歌詞クイズは対戦と違って回答速度が成績に関係しない
    // ため、js/instantChallengeScreen.js・js/onlineInstantBattleScreen.js等の非速度系
    // モードと同じ「候補タップ→確認モーダル→『回答する』で初めて確定」という、より安全な
    // 設計（js/answerConfirmPrompt.js共用）へ統一する。候補タップの時点ではスコア・
    // 履歴・問題進行を一切確定しない（＝candidate tap ≠ answer submit）。
    // hasAnsweredCurrentQuestionのチェックはjs/instantChallengeScreen.jsと同じ理由
    // （確認モーダルが開いている間に既に別経路で回答確定していても、ここで安全に弾く）。
    button.addEventListener("click", () => {
      if (hasAnsweredCurrentQuestion) return;
      promptAnswerConfirm(song.title, () => handleAnswerSelected(song.id, button));
    });
    questionElements.answerList.appendChild(button);
  });
}

function disableAllAnswerButtons() {
  questionElements.answerList.querySelectorAll(".lyrics-quiz-answer-button").forEach((button) => {
    button.disabled = true;
  });
  questionElements.skipButton.disabled = true;
}

// 解答の記録・進行はjs/lyricsQuizRunState.jsのrecordAnswerAndAdvance()が担う。
// このファイル側はDate.now()で経過時間を計算して渡すだけにしている
// （recordAnswerAndAdvance自体は非純粋な処理を持たない設計にするため）。
// 呼び出し時点ではまだ進行前の問題を対象にするので、questionは呼び出し側で
// 進行前に取得しておいたものを渡してもらう（revealCorrectAnswerButtonが
// 「今表示している問題」の正解ボタンを探すのに使うため）。
function revealCorrectAnswerButton(question) {
  const correctButton = questionElements.answerList.querySelector(
    `.lyrics-quiz-answer-button[data-song-id="${question.song.id}"]`
  );
  if (correctButton) correctButton.classList.add("is-correct");
}

// 「第X問・ヒントYまで使用」のような、正解確認カードに添える簡潔な内訳を組み立てる。
// 歌詞本文には一切触れない（曲名・問題番号・ヒント段階だけ）。
//
// 【2026-09-06修正・本人のiPhone実機報告の周辺調査で発見】以前はここでrunState（モジュール
// 変数）を直接読んでいたが、この関数はrecordAnswerAndAdvance()で状態が「次の問題」へ
// 進んだ後に呼ばれるため、常に「今答えたばかりの問題」ではなく「次の問題」の番号を、
// ヒント使用数も常にリセット後の1を表示してしまっていた（常に発生する不具合だが、
// 保存される自己ベスト・成績・履歴自体は進行前の値を使っており無事だったため、
// これまでの環境上の制約でこのカード自体を実機以外で確認できず見つかっていなかった）。
// 呼び出し側（handleAnswerSelected/handleSkipButtonClick）に、状態を進める「前」の
// 正しい問題番号・ヒント使用数を明示的に渡してもらう方式へ変更した。
function buildAnswerRevealMetaText(questionNumber, hintLevelUsed) {
  return `第${questionNumber}問・ヒント${hintLevelUsed}まで使用`;
}

// 正解確認カードを表示し、選択肢・スキップボタンを隠す（本人指示：不正解／スキップ後は
// 自動で次へ進まず、「次の問題へ」を押すまでこのカードにとどまる）。
// isCorrect（2026-11-XX追加）：正解発表の音源ONのときは、正解時もこのカードを使うため、
// 赤（不正解）／控えめ（わからない）／ピンク（正解）を出し分けられるようにした。
// 【2026-09-06修正・本人の実機報告：正解・不正解・わからないを一目で区別したい】
// isNeutralを追加。以前はこのコメントで「出し分けられるようにした」と書かれていながら、
// 実際には isCorrect の2値（赤／ピンク）しか出し分けておらず、「わからない」も不正解と
// 全く同じ赤色になっていた（テキストでしか区別できなかった）。js/onlineInstantCoopBattleScreen.js
// が既に持っている.is-neutral-answer-reveal-status（同じCSSで定義済み、控えめな中間トーン）を
// オフライン歌詞クイズ側でも使い、3状態を色でも区別できるようにする。
// myAnswerSongTitle（2026-09-06追加・本人の実機報告）：不正解時に選んだ曲名。指定があれば
// 「あなたの回答：〇〇」を表示する（js/onlineLyricsQuizBattleScreen.jsの
// battleAnswerRevealMyAnswerと全く同じ表示方式・文言を流用）。正解時・わからない時はnullを渡し、
// この欄自体を隠す（正解時は自分の回答＝正解の曲と同じで表示する意味が無く、わからない時は
// そもそも何も選んでいないため）。
function showAnswerReveal(
  question,
  statusText,
  isCorrect = false,
  isNeutral = false,
  myAnswerSongTitle = null,
  questionNumber,
  hintLevelUsed
) {
  questionElements.answerSection.hidden = true;
  questionElements.skipButton.hidden = true;

  questionElements.answerRevealStatus.textContent = statusText;
  questionElements.answerRevealStatus.classList.toggle("is-correct-answer-reveal-status", isCorrect);
  questionElements.answerRevealStatus.classList.toggle("is-neutral-answer-reveal-status", isNeutral);
  questionElements.answerRevealTitle.textContent = question.song.title;
  if (questionElements.answerRevealMyAnswer) {
    questionElements.answerRevealMyAnswer.hidden = !myAnswerSongTitle;
    questionElements.answerRevealMyAnswer.textContent = myAnswerSongTitle ? `あなたの回答：${myAnswerSongTitle}` : "";
  }
  questionElements.answerRevealMeta.textContent = buildAnswerRevealMetaText(questionNumber, hintLevelUsed);
  // 【2026-12-03追加・本人指示：答え合わせで、その問題のヒントを全部見たい】
  // 回答が確定したこの時点で初めて、この問題に実際に設定されていたヒントを全部
  // （まだ出していなかったものも）並べる。questionは呼び出し側が状態を進める「前」に
  // 取り出した「今答えた問題」そのもの、hintLevelUsedは採点に使った「回答の前に使った
  // ヒントの数」。ここでは表示するだけで、採点・記録には一切触れない。
  // 答え合わせ中は、出題中のヒント欄（使ったヒントだけ）を隠し、この一覧へ一本化する
  // （同じ歌詞が2回並んで縦に長くなりすぎないようにするため）。
  if (questionElements.answerRevealHints) {
    renderHintReviewList(questionElements.answerRevealHints, question.hints, { usedHintCount: hintLevelUsed });
  }
  questionElements.answerReveal.parentElement?.classList.add("is-showing-lyrics-answer-reveal");
  questionElements.answerReveal.hidden = false;

  // 【2026-09-06修正・本人のiPhone実機報告：回答した瞬間、答え合わせを一切表示せず次問題へ飛ぶ】
  // 以前はここで無条件にdisabled=falseにしていたため、「次の問題へ」ボタンが表示直後から
  // 押せる状態になっていた。回答した候補ボタンの直後（同じ画面位置）にこのボタンが現れる
  // ケースがあり、連打・タップの押し直し等で意図せずこのボタンまで反応してしまうと、
  // 答え合わせカードがほぼ表示されないまま次の問題へ進んでしまう（本人の実機報告と一致）。
  // 音源ONの答え合わせ（showAnswerRevealWithAudio）は元々REVEAL_AUDIO_NEXT_BUTTON_DELAY_MSだけ
  // 解禁を遅らせる誤タップ防止を持っていたが、音源OFFの経路（showAnswerRevealを直接呼ぶ側）には
  // 同じ保護が無かった。ここへ一本化し、音源ON/OFFどちらの経路でも必ず同じ誤タップ防止時間を
  // 経由するようにした（showAnswerRevealWithAudio側の個別実装は撤去、この関数に統一）。
  questionElements.answerRevealNextButton.disabled = true;
  if (revealAudioNextEnableTimeoutId !== null) {
    clearTimeout(revealAudioNextEnableTimeoutId);
  }
  revealAudioNextEnableTimeoutId = setTimeout(() => {
    revealAudioNextEnableTimeoutId = null;
    questionElements.answerRevealNextButton.disabled = false;
  }, REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS);
}

// 正解確認カードを隠し、選択肢・スキップボタンを元通り表示する。
// 次の問題の描画（renderAnswerArea）が、隠した選択肢エリアを改めて組み立て直す。
function hideAnswerReveal() {
  questionElements.answerReveal.hidden = true;
  questionElements.answerReveal.parentElement?.classList.remove("is-showing-lyrics-answer-reveal");
  // 次の問題で前の問題のヒントが一瞬でも見えないよう、一覧の中身も必ず空にしておく。
  if (questionElements.answerRevealHints) {
    questionElements.answerRevealHints.replaceChildren();
    questionElements.answerRevealHints.hidden = true;
  }
  questionElements.answerSection.hidden = false;
  questionElements.skipButton.hidden = false;
  questionElements.answerRevealStatus.classList.remove("is-correct-answer-reveal-status", "is-neutral-answer-reveal-status");
  if (questionElements.answerRevealMyAnswer) {
    questionElements.answerRevealMyAnswer.hidden = true;
    questionElements.answerRevealMyAnswer.textContent = "";
  }
  stopAnswerRevealAudio();
}

// 【2026-11-XX新設→2026-09-09改訂】答え合わせ楽曲の再生・後片付けをまとめて行う。
// 「止めるためのタイマー」は無くなったため（上のREVEAL_AUDIO_MAX_DURATION_SECのコメント
// 参照）、ここではもう「次へ」ボタンの誤タップ防止タイマーの解除とstopAudio()だけを行う。
function stopAnswerRevealAudio() {
  if (revealAudioNextEnableTimeoutId !== null) {
    clearTimeout(revealAudioNextEnableTimeoutId);
    revealAudioNextEnableTimeoutId = null;
  }
  stopAudio();
}

// 回答確定時点で最後に見ていたヒント段階（viewingHintLevel）の歌詞開始位置から答え合わせ
// 楽曲を再生する（本人指示：「回答時点の最後に開いたヒント位置から」。オンライン対戦の
// startRevealMusic()と同じ考え方）。
// 【2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】以前はここで
// REVEAL_AUDIO_DURATION_SEC（7秒）で強制停止していたが、その固定停止タイマーを廃止した。
// playSongFromRandomPosition()へ渡す再生時間はREVEAL_AUDIO_MAX_DURATION_SEC（安全上限、
// 実際の楽曲尺より十分大きい）にすることで、音源そのものが自然に終わるまで再生され続ける
// （＝「音源ファイルの最後まで再生可能」という新しい仕様の実体）。停止するのは「次へ」を
// 押してstopAnswerRevealAudio()が呼ばれた瞬間だけになる。
function playAnswerRevealAudio(question) {
  const byLevel = question.revealStartTimeSecByHintLevel ?? {};
  const startTimeSec = byLevel[viewingHintLevel] ?? question.revealStartTimeSec ?? 0;
  playSongFromRandomPosition(
    question.song,
    (actualDurationSec) => Math.min(Math.max(startTimeSec, 0), Math.max(actualDurationSec - 0.5, 0)),
    REVEAL_AUDIO_MAX_DURATION_SEC,
    (message) =>
      console.warn(
        "[歌詞クイズ] 答え合わせ楽曲の再生に失敗しました（演出のみのため進行には影響しません）",
        message
      ),
    () => {},
    () => {}
  );
}

// 正解確認カードを表示したうえで、答え合わせ楽曲を再生する。「次へ」ボタンは短い誤タップ
// 防止時間（REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS）だけ待ってから解禁される。
// 【2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】以前はここに
// 「7秒経っても『次へ』が押されなければ自動的に次の問題へ進む」という保険のタイマーが
// あったが、本人指示（「音源がendedになっても自動で次の問題へ進んではいけない」「ユーザーが
// 次へを押すまで待機」）により廃止した。音源を最後まで聴くかどうか・いつ次へ進むかは、
// 完全にユーザー自身の「次へ」タップに委ねる（放置しても、音源が鳴り終わっても、自動では
// 進まない）。
function showAnswerRevealWithAudio(
  question,
  statusText,
  isCorrect,
  isNeutral = false,
  myAnswerSongTitle = null,
  questionNumber,
  hintLevelUsed
) {
  // 「次へ」ボタンの誤タップ防止時間はshowAnswerReveal()側に一本化済み（音源OFFの経路と共通化）。
  showAnswerReveal(question, statusText, isCorrect, isNeutral, myAnswerSongTitle, questionNumber, hintLevelUsed);
  playAnswerRevealAudio(question);
  // 音源OFFの経路（scheduleAnswerFeedbackAdvance）から予約が残っている可能性に備え、
  // 念のため解除しておく（この経路自体は新しく予約を入れない）。
  clearPendingAnswerFeedbackTimeout();
}

// 1問分の回答が確定した直後に必ず呼ぶ、進行方法の振り分け（本人指示・2026-11-XX新設：
// 正解発表の音源設定に応じて、答え合わせカードを出すかどうか・自動進行までの待ち時間が
// 変わる）。
// ・音源ON：正解／不正解／わからないの区別なく、必ず答え合わせカードを出し、答え合わせ
//   楽曲を再生する（本人指示：「回答前には絶対に鳴らさない」＝答えが確定したこの時点で
//   初めて再生を始める）。
// ・音源OFF：答え合わせカードだけを出す（楽曲は鳴らさない）。
// 【2026-12-03改訂・本人指示：答え合わせで全ヒントを見たい・歌詞クイズのすべてのモードで統一】
// 以前は音源OFFかつ4択のときだけ、正解／不正解のボタンを光らせて約0.9秒後に自動で次の
// 問題へ進んでいた。それだと答え合わせのヒント一覧を読む時間が無いため、音源ON/OFF・
// 4択／10択／30択／50択／全曲・正解／不正解／わからないのどれでも、同じ答え合わせカード
// （ヒント一覧付き）を通り、［次の問題へ］を押すまで進まないようにした。
// 音源ON/OFFの設定そのもの（鳴らすかどうか）は今までどおり保つ。
function presentAnswerOutcome(
  question,
  statusText,
  isCorrect,
  isNeutral = false,
  myAnswerSongTitle = null,
  questionNumber,
  hintLevelUsed
) {
  if (getLyricsQuizRevealAudioEnabled()) {
    showAnswerRevealWithAudio(question, statusText, isCorrect, isNeutral, myAnswerSongTitle, questionNumber, hintLevelUsed);
    return;
  }
  // 音源OFFの経路でも、念のため古い自動進行の予約が残っていれば解除してから出す。
  clearPendingAnswerFeedbackTimeout();
  showAnswerReveal(question, statusText, isCorrect, isNeutral, myAnswerSongTitle, questionNumber, hintLevelUsed);
}

// 正解確認カードの「次の問題へ」ボタン。本人指示：「何度押しても次の問題が
// 二重に開始されないようにする」ため、クリック直後に即座に無効化する。
function handleAnswerRevealNextButtonClick() {
  if (questionElements.answerRevealNextButton.disabled) return;
  questionElements.answerRevealNextButton.disabled = true;
  clearPendingAnswerFeedbackTimeout();
  stopAnswerRevealAudio();
  advanceToNextQuestionOrFinish();
}

function handleAnswerSelected(selectedSongId, buttonElement) {
  if (hasAnsweredCurrentQuestion) return;
  hasAnsweredCurrentQuestion = true;

  const question = getCurrentQuestion(runState);
  const isCorrect = selectedSongId === question.song.id;
  // 【2026-09-06修正・本人のiPhone実機報告の周辺調査で発見】正解確認カードの
  // 「第X問・ヒントYまで使用」表示は、state進行前のこの時点の値を必ず使う
  // （buildAnswerRevealMetaText参照。recordAnswerAndAdvance()後に読むと、
  // 既に「次の問題」の番号・リセット後のヒント数になってしまう）。
  const questionNumberForReveal = runState.currentQuestionIndex + 1;
  const hintLevelUsedForReveal = runState.currentHintCount;
  // 回答時間は、この時点（回答を確定した瞬間）で必ず確定させる。この後に表示する
  // 正解確認カードをどれだけ長く見ていても、平均回答時間・称号判定・自己ベストには
  // 一切影響しない（本人指示）。
  const elapsedMs = Date.now() - questionStartedAt;
  runState = recordAnswerAndAdvance(
    runState,
    isCorrect ? LYRICS_QUIZ_ANSWER_OUTCOME.CORRECT : LYRICS_QUIZ_ANSWER_OUTCOME.WRONG_ANSWER,
    elapsedMs
  );
  // 【2026-08-29追加】通常の入り口から始まった回だけ、歌詞クイズ版の苦手曲統計へ記録する
  // （苦手曲モードBの練習中はcurrentRunSourceが"weakSongPractice"になり記録しない。
  // js/weakSongStats.jsが既存4モードの「苦手曲モード自身は対象外」としているのと同じ考え方）。
  if (currentRunSource === "normal") {
    recordLyricsQuizWeakSongAttempt(question.song.id, isCorrect);
  }

  buttonElement.classList.add(isCorrect ? "is-correct" : "is-wrong");
  if (isCorrect) {
    playCorrectSound();
  } else {
    playWrongSound();
    revealCorrectAnswerButton(question);
  }

  questionElements.nextHintButton.disabled = true;
  disableAllAnswerButtons();

  // 正解発表の音源がONなら、正解／不正解を問わず必ず答え合わせカード＋楽曲再生を経由する
  // （presentAnswerOutcome参照）。
  // 【2026-09-06修正・本人の実機報告：正解時のフィードバックが分かりにくい】音源OFFのときも
  // 以前は正解時だけ常にscheduleAnswerFeedbackAdvance()（ボタンが黄色く光るだけ）に
  // なっており、10択以上の検索式（isWideAnswerMode）では「正解！」の明確な表示が
  // 一切出ないまま次の問題へ進んでいた（4択は正解ボタン自体が常に画面内に見えているため、
  // 本人の既存指示どおりこれまでの自動進行のまま維持する）。不正解／わからないと同じ
  // 正解確認カード（showAnswerReveal、isCorrect=trueで「正解！」表示＋専用スタイル）を、
  // 正解時にもisWideAnswerMode()なら使うようにした（4択のときの挙動は変更なし）。
  // 【2026-12-03改訂・本人指示】4択も含め、どの回答方式・音源設定でも必ず答え合わせカード
  // （その問題のヒント一覧付き）を通すようにした（presentAnswerOutcome参照）。
  // 【2026-09-06追加・本人の実機報告】不正解時は、自分が選んだ曲名も
  // 「あなたの回答：〇〇」としてカードへ渡す（js/onlineLyricsQuizBattleScreen.jsの
  // 正解数バトル・ポイントバトルと同じ表示。正解時は自分の回答＝正解の曲なので渡さない）。
  const myAnswerSongTitle = isCorrect
    ? null
    : question.answerPool.find((song) => song.id === selectedSongId)?.title ?? null;
  presentAnswerOutcome(
    question,
    isCorrect ? "正解！" : "不正解",
    isCorrect,
    false,
    myAnswerSongTitle,
    questionNumberForReveal,
    hintLevelUsedForReveal
  );
}

function handleSkipButtonClick() {
  if (hasAnsweredCurrentQuestion) return;
  hasAnsweredCurrentQuestion = true;

  const question = getCurrentQuestion(runState);
  // 【2026-09-06修正・本人のiPhone実機報告の周辺調査で発見】handleAnswerSelected()と同じ理由で、
  // state進行前の値をここで確定させる（buildAnswerRevealMetaText参照）。
  const questionNumberForReveal = runState.currentQuestionIndex + 1;
  const hintLevelUsedForReveal = runState.currentHintCount;
  const elapsedMs = Date.now() - questionStartedAt;
  runState = recordAnswerAndAdvance(runState, LYRICS_QUIZ_ANSWER_OUTCOME.SKIPPED, elapsedMs);
  // 【2026-08-29追加】スキップも「間違えた」扱いでattemptsだけ積む（js/state.jsのrecordAnswer()が
  // resultType==="skip"を不正解扱いにしているのと同じ考え方）。対象・除外の条件は
  // handleAnswerSelected()と同じ。
  if (currentRunSource === "normal") {
    recordLyricsQuizWeakSongAttempt(question.song.id, false);
  }
  revealCorrectAnswerButton(question);

  questionElements.nextHintButton.disabled = true;
  disableAllAnswerButtons();

  // 【2026-09-06修正・本人の実機報告】「不正解」と紛らわしくないよう、自分の意思で
  // わからないを選んだことが一目で分かる文言にし、かつ「不正解」と同じ赤色ではなく
  // 中間トーン（isNeutral）にすることで、正解・不正解・わからないの3状態が
  // 一目で区別できるようにした。
  presentAnswerOutcome(
    question,
    "『わからない』を選びました",
    false,
    true,
    null,
    questionNumberForReveal,
    hintLevelUsedForReveal
  );
}

// 【2026-12-03】自動で次の問題へ進む予約（scheduleAnswerFeedbackAdvance）は廃止した
// （presentAnswerOutcome参照）。予約IDの後片付けだけは、途中離脱などの既存の経路の
// 保険としてそのまま残す。
function clearPendingAnswerFeedbackTimeout() {
  if (pendingAnswerFeedbackTimeoutId === null) return;
  clearTimeout(pendingAnswerFeedbackTimeoutId);
  pendingAnswerFeedbackTimeoutId = null;
}

function advanceToNextQuestionOrFinish() {
  if (isRunFinished(runState)) {
    stopElapsedTimer();
    elements.onFinish();
    return;
  }
  renderCurrentQuestion();
}

// ===== 3. 結果画面 =====

// resultElements: {
//   correctCount, missCount, totalHintsUsed, averageHintsUsed, firstHintCorrectCount, totalElapsedTime,
//   newRecordBadge, breakdownList, achievementChipContainer, achievementListLink,
// }
export function initLyricsQuizResultScreen(newElements) {
  resultElements = newElements;
}

// 結果画面を描画し、自己ベストの判定・保存もここで行う。
// 戻り値：将来オンライン対戦・ランキングへ流用できる集計結果（createLyricsQuizResult()の戻り値）。
// プレイ履歴に記録するmodeId・modeLabelを、currentRunSourceの種類ごとに対応づける表。
// "normal"はこの表を使わず、常に既存の"lyricsQuiz"のまま（js/playHistory.jsのHISTORY_MODE_DISPLAY
// に既にある値。変更しない）。
const PRACTICE_LIKE_PLAY_HISTORY_MODE = {
  weakSongPractice: { modeId: "weakSongsLyrics", modeLabel: "苦手曲を練習（歌詞）" },
  customQuiz: { modeId: "customQuizLyrics", modeLabel: "オリジナル問題（歌詞）" },
};

// 【2026-08-29改訂、本人指示】苦手曲モードB（歌詞クイズ版）・オリジナル問題作成モードの
// 歌詞クイズタイプの練習・プレイは、既存の苦手曲モード・オリジナル問題作成モード
// （どちらもイントロ側、js/main.jsのgameState.playMode==="special"の扱い）と同じく、
// 自己ベスト・称号には反映せず、プレイ履歴にだけ記録する（判定に使う統計への書き戻しは
// 呼び出し元のhandleAnswerSelected/handleSkipButtonClickがcurrentRunSourceで既に制御済み）。
export function renderLyricsQuizResult() {
  const isPractice = currentRunSource !== "normal";
  const result = createLyricsQuizResult(runState.answers);
  // 【v452 games・§6】0問正解の回は、初めての記録でも自己ベスト（新記録）にしない
  const isNewRecord = isPractice || !(result.correctCount > 0)
    ? false
    : saveLyricsQuizBestIfBetter(result, currentSettings.questionCountValue, currentSettings.answerPoolSizeValue);

  resultElements.correctCount.textContent = `${result.correctCount} / ${result.totalQuestions}問`;
  resultElements.missCount.textContent = `${result.missCount}問`;
  resultElements.totalHintsUsed.textContent = `${result.totalHintsUsed}回`;
  resultElements.averageHintsUsed.textContent = `${result.averageHintsUsed.toFixed(1)}回`;
  resultElements.firstHintCorrectCount.textContent = `${result.firstHintCorrectCount}問`;
  resultElements.totalElapsedTime.textContent = formatElapsed(result.totalElapsedMs);
  resultElements.newRecordBadge.hidden = !isNewRecord;

  const wrongCount = runState.answers.filter(
    (answer) => answer.outcome === LYRICS_QUIZ_ANSWER_OUTCOME.WRONG_ANSWER
  ).length;
  const skippedCount = runState.answers.filter(
    (answer) => answer.outcome === LYRICS_QUIZ_ANSWER_OUTCOME.SKIPPED
  ).length;

  if (isPractice) {
    resultElements.showTitleChallengeNote?.(null); // 【v473 titles・§6】練習では理由の1行を出さない
    // 苦手曲モードBの練習中は称号判定を行わない（既存の苦手曲モードAと同じ方針）。
    clearAchievementUnlockEvents({
      chipContainer: resultElements.achievementChipContainer,
      achievementListLinkElement: resultElements.achievementListLink,
    });
  } else {
    // 称号（実績）判定（2026-08-07追加、本人指示）。歌マスター・リリックマスターの条件には
    // 時間もヒント合計も関係しないため、averageResponseMsは渡さない（null＝判定に使われない）。
    // maxHintLevelByQuestionは、各問題のhintsUsedCount（＝到達した最大ヒント段階、
    // js/lyricsQuizRunState.js参照）をそのまま使う。
    const achievementInput = {
      modeId: "lyricsQuiz",
      questionCountValue: currentSettings.questionCountValue,
      categoryFilterValue: currentSettings.categoryFilterValue,
      correctCount: result.correctCount,
      wrongCount,
      skippedCount,
      completed: true,
      averageResponseMs: null,
      maxHintLevelByQuestion: runState.answers.map((answer) => answer.hintsUsedCount),
      answerPoolSizeValue: currentSettings.answerPoolSizeValue,
      // 【v473 titles・§4】全曲の歌詞がそろっていて全曲を遊んだときだけ、マスター系の「全曲」に数える
      catalogSongCount: currentLyricsCoverage.catalogSongCount,
      playableSongCount: currentLyricsCoverage.playableSongCount,
      // 【v474 titles・§3】出題できる曲が1曲残らず出題されたかを、実際に出題された曲の id で確かめる
      catalogSongIds: currentLyricsCoverage.quizzableSongIds,
      askedSongIds: runState.answers.map((answer) => answer.songId ?? null),
    };
    const achievementResult = evaluateAndSaveAchievements(achievementInput);
    renderAchievementUnlockEvents(achievementResult.newlyUnlockedIds, {
      chipContainer: resultElements.achievementChipContainer,
      achievementListLinkElement: resultElements.achievementListLink,
    });
    // 【v473 titles・§6】［この称号に挑戦する］から来て届かなかったときだけ、理由を1行（ふだんは何も出ない）
    resultElements.showTitleChallengeNote?.(achievementInput);
  }

  // 【2026-08-08新設】統一プレイ履歴（js/playHistory.js）への保存。自己ベスト・称号とは
  // 別の保存先のため、この保存に失敗しても上の自己ベスト保存・称号判定には一切影響しない。
  // 【2026-08-29改訂】練習・オリジナル問題作成モードは、既存のweakSongs・customQuiz
  // （どちらもイントロ側）と同じ考え方で専用のmodeIdで記録し、通常の歌詞クイズの記録とは
  // 見分けられるようにする。
  const practiceLikeMode = PRACTICE_LIKE_PLAY_HISTORY_MODE[currentRunSource];
  savePlayHistoryEntry({
    playedAt: Date.now(),
    modeId: isPractice ? (practiceLikeMode?.modeId ?? currentRunSource) : "lyricsQuiz",
    modeLabel: isPractice ? (practiceLikeMode?.modeLabel ?? "歌詞クイズ（その他）") : "歌詞クイズ",
    questionCount: result.totalQuestions,
    isAllSongsMode: currentSettings.categoryFilterValue === "all",
    correctCount: result.correctCount,
    wrongCount,
    skippedCount,
    score: null,
    averageResponseMs: null,
    completed: true,
    details: {
      totalHintsUsed: result.totalHintsUsed,
      averageHintsUsed: result.averageHintsUsed,
      firstHintCorrectCount: result.firstHintCorrectCount,
      totalElapsedMs: result.totalElapsedMs,
      answerPoolSizeValue: currentSettings.answerPoolSizeValue,
      isNewRecord,
    },
  });

  renderBreakdown();
  return result;
}

// 【2026-12-03改訂・本人指示：結果画面で各問題のヒントを見返したい】
// 各問題の行に［この問題のヒントを見る］を付け、押すとその問題のヒント（出題したときと
// 同じ内容）が開く（はじめは閉じている）。正解・不正解・スキップ（わからない）のどれでも同じ。
// 回答と問題の組み合わせはpairAnswersWithQuestionHints()で問題番号ごとに作る
// （曲のidが食い違えば、その問題のヒントは出さない保険付き）。表示だけで、採点・記録には触れない。
function renderBreakdown() {
  resultElements.breakdownList.innerHTML = "";
  const hintReviewEntries = pairAnswersWithQuestionHints(runState.questions, runState.answers);
  runState.answers.forEach((answer, index) => {
    const question = runState.questions[index];
    const row = document.createElement("li");
    row.className = "lyrics-quiz-breakdown-row";

    const title = document.createElement("span");
    title.className = "lyrics-quiz-breakdown-title";
    title.textContent = `第${index + 1}問：${question.song.title}`;
    // 【v451 review・§6】不正解・スキップの曲名は押せる（聴く・歌詞・MV・コールなどを選ぶシート。js/missedSongReview.js）
    if (!answer.isCorrect) renderMissedSongTitle(title, question.song, { prefix: `第${index + 1}問：`, mode: "lyrics" });
    row.appendChild(title);

    const status = document.createElement("span");
    status.className = answer.isCorrect
      ? "lyrics-quiz-breakdown-status is-correct"
      : "lyrics-quiz-breakdown-status is-wrong";
    // 画面上の表示は「不正解」「スキップ」を分けて見せるが、集計上はどちらも
    // 不正解として扱う（本人の指示どおり）。色分けはis-wrongで統一し、
    // テキストだけ内訳を分かりやすくしている。
    status.textContent = answer.isCorrect
      ? `ヒント${answer.hintsUsedCount}で正解`
      : answer.outcome === LYRICS_QUIZ_ANSWER_OUTCOME.SKIPPED
        ? "スキップ"
        : "不正解";
    row.appendChild(status);

    const reviewEntry = hintReviewEntries[index];
    const hintToggle = reviewEntry
      ? createHintReviewToggle(reviewEntry.hints, { usedHintCount: reviewEntry.usedHintCount })
      : null;
    if (hintToggle) row.appendChild(hintToggle);

    resultElements.breakdownList.appendChild(row);
  });
}
