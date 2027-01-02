// 一瞬チャレンジ（曲のランダムな位置から一瞬〈1.5秒/1秒/0.5秒〉だけ再生し、
// 回答候補（4/10/全曲）から曲名を当てる高難度モード）の
// 設定画面・問題画面・結果画面を担当するファイル（2026-08-30新設）。
//
// 【設計方針】回答候補の生成・検証・大きい候補数のときの検索UIは、歌詞クイズ
// （js/lyricsQuizEngine.js・js/lyricsQuizScreen.js）の仕組みをそのまま再利用する
// （本人指示：「歌詞クイズで既に似た回答UI・選択肢生成ロジックがあるなら、可能な限り
// 共通化してください」）。歌詞クイズと違い「ヒントを段階的に増やす」進行が無く、
// 1回再生して1回答えたらすぐ次の問題へ進む、より単純な流れのため、進行状態
// （runState相当）はこのファイル内のモジュール変数だけで完結させている
// （js/timeAttackScreen.jsが独自の実行中状態を持つのと同じ考え方）。
//
// 【出題対象曲の決め方】js/questionSource.jsのresolveSongPool()（CATEGORY種別）を使い、
// 既存モードと同じカテゴリー絞り込みをそのまま利用する。回答候補プール自体は
// 「出題対象曲と同じプール」から作る（歌詞クイズと同じ考え方）。
//
// 【再生位置】js/randomPlaybackEngine.jsのcomputeRandomStartTimeSec()をそのまま再利用する
// （曲頭10秒・曲末5秒を避けるヒューリスティックは、一瞬チャレンジでも「0.5秒でも
// 確実に音が聞こえる位置を選ぶ」という本人の要望に合致するため、変更せず流用する）。
//
// 【クリアの考え方】タイムランキング競争ではなく、「全問正解で完走した」ことを
// その条件（再生時間×回答候補数）のクリアとして js/instantChallengeClearStore.js へ記録する。
// 称号・特殊ランキングの具体的な条件は今回決めない（本人指示）。
import { resolveSongPool, QUESTION_SOURCE_TYPE } from "./questionSource.js";
import { filterSongsByCategory } from "./quiz.js";
// 【2026-09-26追加・本人指示：サウンドシステム全面整備7章】正解・不正解は他のクイズ
// モードと同じ効果音で統一する。以前はこのモードだけSFXの呼び出しが1件もなく、
// 完全に無音だった（本人指示の監査で発覚）。
import { playCorrectSound, playWrongSound } from "./sfx.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { filterSongsWithImportedAudio } from "./audioStorage.js";
// 【2026-12-05 v438・CONTRACTS F】音源の準備がない曲は、選んだ曲から始めるときも出題しない
import { isQuizReadySong } from "./songReadiness.js";
import { SONGS } from "./data/songs.js";
import { LARGE_ANSWER_POOL_THRESHOLD } from "./lyricsQuizEngine.js";
import { buildInstantChallengeQuestion, resolveInstantChallengeMinSongsRequired } from "./instantChallengeQuestionBuilder.js";
import { computeRandomStartTimeSec } from "./randomPlaybackEngine.js";
import {
  createAnswerPoolBrowseState,
  resetAnswerPoolBrowseState,
  filterAnswerPool,
  renderAnswerJumpBar,
  bindSearchInputKeyboardAvoidance,
} from "./answerPoolBrowseUi.js";
import { playSongFromRandomPosition, stopAudio, attemptSilentUnlock } from "./audio.js";
import { recordAudioDiagnostic } from "./audioDiagnosticLog.js";
import { recordInstantChallengeWeakSongAttempt } from "./instantChallengeWeakSongStats.js";
import { recordInstantChallengeClear } from "./instantChallengeClearStore.js";
import { savePlayHistoryEntry } from "./playHistory.js";
import { evaluateInstantChallengeAchievements } from "./achievementEvaluation.js";
// 【v472 titles】称号に挑戦中の回だけ、取れなかった理由を結果に短く出す（js/titleChallenge.js）
// 【v475 titles・§3】聞き直したあとの小さな状態表示（一瞬マスターに挑戦中の回だけ）
import {
  describeInstantChallengeOutcome,
  isReplayStatusChallenge,
  describeReplayChallengeStatus,
  listInPlayChallengeShortfalls,
  getActiveTitleChallenge,
} from "./titleChallenge.js";
import { saveEarnedAchievements, getAchievementListSnapshot } from "./achievementProgress.js";
import { renderAchievementUnlockEvents } from "./achievementDisplay.js";
import { renderPlayerSummary } from "./playerScreen.js";
import { runLocalReplayCountdownForQuestion, cancelLocalReplayCountdown } from "./localReplayCountdown.js";
import { promptAnswerConfirm } from "./answerConfirmPrompt.js";
import { renderMissedSongTitle } from "./missedSongReview.js"; // 【v451 review】間違えた曲から復習
import { resolveCustomQuizDistractorPool, isSelectedSongsDistractorMode } from "./customQuizAnswerScope.js"; // 【v453 games2・§11】
import {
  getInstantChallengeRevealAudioEnabled,
  setInstantChallengeRevealAudioEnabled,
  initRevealAudioToggle,
} from "./revealAudioPreference.js";

// 【2026-08-30改訂・本人指示】回答候補は4択／10択／全曲検索の3段階のみに変更
// （30択・50択は一瞬チャレンジでは不要と判断し廃止。歌詞クイズ側のANSWER_POOL_SIZE_VALUES
// 〈js/lyricsQuizEngine.js〉は変更しない＝歌詞クイズの30択・50択には影響しない）。
export const INSTANT_CHALLENGE_ANSWER_POOL_SIZE_VALUES = ["4", "10", "all"];
// 再生時間の選択肢（本人指示：1.5/1/0.5秒の3段階のみ。長い時間は入れない）。
export const INSTANT_CHALLENGE_PLAY_DURATION_VALUES = ["1.5", "1", "0.5"];
// 出題数の選択肢（本人指示：3/5/10問の3段階のみに変更。20/50/全曲は廃止）。
export const INSTANT_CHALLENGE_QUESTION_COUNT_VALUES = ["3", "5", "10"];

let elements = null; // 設定画面
let questionElements = null; // 問題画面
let resultElements = null; // 結果画面

let currentSettings = null; // { questionCountValue, categoryFilterValue, playDurationValue, answerPoolSizeValue }
// 苦手曲モード「一瞬」タブから開始した場合の、出題対象の曲ID一覧（それ以外はnull）。
// retryInstantChallengeRun()（「もう一度挑戦する」）でも同じ曲一覧を再利用するために保持する。
let currentExplicitSongIds = null;
let questions = []; // { song, answerPool }[]
let currentIndex = 0;
let answers = []; // { songId, isCorrect, replayCount }[]
let replayCounts = []; // 問題ごとの「もう一度聞く」使用回数（questionsと同じ長さ）
let seed = 0;
let hasAnsweredCurrentQuestion = false;
let questionStartedAt = 0;
// 【2026-09-07新設・本人指示：50音UIの共通展開】全曲検索プールのときの検索文字列・
// 50音ジャンプの状態（js/answerPoolBrowseUi.js参照）。新しい問題に切り替わるたび
// resetAnswerPoolBrowseState()でリセットする。
const answerBrowseState = createAnswerPoolBrowseState();
// 【2026-09-07新設・本人指示：カウントダウン速度の統一】画面遷移直後（#screenEnterの
// 480msアニメーション中）に1問目のカウントダウンを重ねて始めると、アニメーションと
// 競合して1問目だけ遅く・カクついて見える（2問目以降は既にアクティブな画面内で
// カウントダウンだけが動くため、この競合が起きない）。1問目の開始だけ、画面遷移の
// アニメーションが終わるのを待ってからカウントダウンを始めることで体感速度を揃える。
let isFirstQuestionOfRun = true;
// 【2026-09-09新設・本人指示：音源再生失敗時の公平性対策】このモードは1人用で他プレイヤーと
// 問題を同期する必要が無いため、「その問題を無効化して全員で差し替える」ような複雑な仕組みは
// 不要で、単に「自分のこの問題スロットを、失敗しない別の曲に安全に差し替える」だけで
// 公平性を保てる（本人指示1-5「個人進行型」の設計方針）。開始時に出題数＋予備曲を確保しておき、
// 再生に失敗した問題だけ、まだ使っていない予備の曲へその場で差し替える（不正解にしない・
// ペナルティを与えない・問題数は変えない）。同じスロットで3曲連続（元の曲＋差し替え2回）
// 失敗したら、これ以上安全に続けられないと判断してランを中断する。
const AUDIO_FAILURE_RESERVE_SIZE = 3;
const MAX_SLOT_PLAYBACK_ATTEMPTS = 3;
let currentSongPool = []; // buildAndStartRun()で使った出題対象曲プール（差し替え曲の組み立てに使う）
// 【2026-10-01新設】回答候補（ダミー選択肢）専用の母集団。オリジナル問題作成モードで
// distractorModeを指定した場合はcurrentSongPoolと別集合になる（差し替え曲の回答候補にも
// 同じ母集団を使う）。
let currentDistractorPool = [];
let reserveSongs = []; // 予備の曲（出題数に含まれない、失敗時の差し替え専用）
let nextReserveIndex = 0;
let currentSlotFailureCount = 0;
// 【2026-09-13追加・本人指示：初回問題消失バグの調査で判明した別件の修正】「全曲」設定では
// 曲プール全体を出題数として使うため、予備曲を1曲も確保できない（reserveSongsが最初から
// 空になる）。この場合を「予備切れ」と誤判定して即座に中断しないよう、区別して覚えておく。
let reserveWasEverAvailable = false;
// 【2026-08-30追加・本人指示：苦手曲5系統完全分離／オリジナル問題作成モード一瞬対応】
// 通常の（カテゴリー絞り込みからの）一瞬チャレンジ以外の入り口から開始した回かどうか。
//   null                 : 通常の一瞬チャレンジ（#instant-challenge-setup-screen経由）
//   "weakSongsInstant"   : 苦手曲モード「一瞬」タブから開始
//   "customQuizInstant"  : オリジナル問題作成モード・一瞬チャレンジタイプから開始
// 苦手曲モード・オリジナル問題作成モードどちらも「練習結果を判定へ書き戻さない」方針
// （js/weakSongsScreen.js・他のオリジナル問題作成タイプと同じ）のため、null以外の間は
// recordInstantChallengeWeakSongAttempt・称号判定・クリア記録を呼ばない。
// プレイ履歴（js/playHistory.js）には他モードと同じく通常どおり記録する
// （modeId・modeLabelをこの値に応じて出し分ける）。
let practiceModeId = null;
// 【v472 titles・本人の依頼 2026-12-28 §2】一瞬エースの「やり直し0回」の数。
// このモードの「やり直し」は、問題画面の［戻る］で開く確認の［やり直す］（restartRun：今の回を捨てて、新しい問題で
// 最初から始め直す）のこと。設定画面の［開始する］・結果画面の［もう一度挑戦する］は新しい挑戦なので 0 に戻し、
// ［やり直す］のたびに 1 増やす。「もう一度聞く」（聞き直し・replayCounts）とは別に数える。
let restartCountInAttempt = 0;
// 【v472 titles】この回の出題範囲の曲数（端末に音源がある曲）と、同じカテゴリーでアプリとして出題できる曲数。
// 一瞬エースの「出題範囲は全曲」を、音源不足で範囲が狭い回まで認めないために使う（isInstantChallengeFullCatalogRun）。
let currentPoolCoverage = { playableSongCount: 0, catalogSongCount: 0 };

// ===== 1. 設定画面 =====

// elements: { startButton, startError, onStart }
export function initInstantChallengeSetupScreen(newElements) {
  elements = newElements;
  // 【2026-10-01追加・本人指示：実機テストで発覚、出題数・カテゴリ・再生時間・回答候補数の
  // ラジオボタンが無音だった】既存のオンライン対戦側と同じ、変更のたびにUI_CLICK効果音を
  // 鳴らす操作音を追加する。
  document
    .querySelectorAll(
      'input[name="instant-challenge-question-count"], input[name="instant-challenge-category-filter"], input[name="instant-challenge-play-duration"], input[name="instant-challenge-answer-pool-size"]'
    )
    .forEach((radio) => {
      radio.addEventListener("change", () => playSfx(SFX_EVENTS.UI_CLICK));
    });
  elements.startButton.addEventListener("click", handleStartButtonClick);

  initRevealAudioToggle(
    'input[name="instant-challenge-reveal-audio"]',
    getInstantChallengeRevealAudioEnabled,
    setInstantChallengeRevealAudioEnabled,
    () => playSfx(SFX_EVENTS.UI_CLICK)
  );
}

function getSelectedSettings() {
  return {
    questionCountValue: document.querySelector('input[name="instant-challenge-question-count"]:checked').value,
    categoryFilterValue: document.querySelector('input[name="instant-challenge-category-filter"]:checked').value,
    playDurationValue: document.querySelector('input[name="instant-challenge-play-duration"]:checked').value,
    answerPoolSizeValue: document.querySelector('input[name="instant-challenge-answer-pool-size"]:checked').value,
  };
}

async function handleStartButtonClick() {
  // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
  recordAudioDiagnostic("[GAME_START] スタートボタン押下（一瞬チャレンジ）");
  // 【2026-09-15追加・本人指示：アプリ起動後最初の第1問だけ無音になるバグ対策】
  attemptSilentUnlock();
  const settings = getSelectedSettings();
  practiceModeId = null;
  currentExplicitSongIds = null;
  restartCountInAttempt = 0;
  await buildAndStartRun(settings);
}

// 結果画面の［もう一度挑戦する］：新しい挑戦なので、やり直しの数を 0 に戻す。
export async function retryInstantChallengeRun() {
  if (!currentSettings) return;
  restartCountInAttempt = 0;
  await rebuildCurrentRun();
}

// 同じ設定・同じ出題対象で、新しい問題を組み立てて始める（［もう一度挑戦する］と［やり直す］の共通部分）。
async function rebuildCurrentRun() {
  if (!currentSettings) return;
  // practiceModeId・currentExplicitSongIdsは前回開始時の値のまま維持する
  // （「もう一度挑戦する」で練習/通常の種別・出題対象曲が変わることはないため）。
  await buildAndStartRun(currentSettings, currentExplicitSongIds);
}

// 苦手曲モード「一瞬」タブからの開始（2026-08-30新設、本人指示：苦手曲5系統完全分離）。
// カテゴリー絞り込みではなく、あらかじめ渡された曲IDだけを出題プールにする点だけが
// 通常の開始（handleStartButtonClick）と違う。設定画面のUIはjs/weakSongsScreen.js側の
// 専用fieldset（再生時間・回答方式・出題数）を使うため、このファイルの設定画面
// （#instant-challenge-setup-screen）は経由しない。
// 【2026-09-09改訂・本人指示：苦手曲モード全体の出題プールと回答候補プールの設計統一】
// distractorMode: "all"（オリジナル問題作成モードの「全曲」選択と同じ既存の値）を渡すことで、
// buildAndStartRun()内の「distractorPool＝カテゴリー全体（音源読み込み済みのみ）」という
// 既存の分岐をそのまま使う。これにより、出題される正解曲は苦手曲だけのまま、回答候補
// （ダミー選択肢）だけは通常の一瞬チャレンジで利用可能な全曲から選ばれるようになる
// （本人指示：「苦手曲だけを出題するのであって、苦手曲だけを回答候補にするモードでは
// ない」）。以前はここでdistractorModeを渡していなかったため、buildAndStartRun()の
// 分岐がdistractorPool＝pool（苦手曲そのもの）を選んでしまい、苦手曲が4曲未満の場合
// 「4択を選んでも回答候補が苦手曲数までしか出ない」実機バグの直接原因になっていた。
export async function startInstantChallengeWeakSongsPractice(songIds, settings) {
  practiceModeId = "weakSongsInstant";
  restartCountInAttempt = 0;
  return buildAndStartRun({ ...settings, categoryFilterValue: "weakSongs", distractorMode: "all" }, songIds);
}

// オリジナル問題作成モード・一瞬チャレンジタイプからの開始（2026-08-30新設、本人指示：後半②）。
// 上のstartInstantChallengeWeakSongsPractice()と同じ理由・同じ仕組みで、あらかじめ選んだ曲
// （songIds）だけを出題プールにする。出題数は他のオリジナル問題作成タイプと同じく
// 「選んだ曲すべて」にするため、questionCountValueは常に"all"を使う。
// 【2026-10-01改訂・本人指示：正解プールと不正解候補プールの分離】settings.distractorMode
// （カテゴリー：表題曲のみ/表題曲＋全員曲/全曲）を、buildAndStartRun()側で回答候補専用の
// 母集団として使う（他のオリジナル問題作成タイプ・オンライン一瞬バトルと同じ設計）。
export async function startInstantChallengeFromCustomPreset(songIds, settings) {
  practiceModeId = "customQuizInstant";
  restartCountInAttempt = 0;
  return buildAndStartRun({ ...settings, questionCountValue: "all", categoryFilterValue: "customQuiz" }, songIds);
}

// 今表示中の問題・結果が、苦手曲モード「一瞬」タブからの練習かどうか。main.js側で
// 「戻る」「設定へ戻る」「ホームへ戻る」の遷移先を、通常の一瞬チャレンジ設定画面ではなく
// 苦手曲モード画面へ切り替えるために使う。
export function isInstantChallengeWeakSongsPractice() {
  return practiceModeId === "weakSongsInstant";
}

// 今表示中の問題・結果が、オリジナル問題作成モードからの開始かどうか。main.js側で
// 「戻る」「設定へ戻る」「ホームへ戻る」の遷移先をプリセット一覧画面へ切り替えるために使う。
export function isInstantChallengeFromCustomPreset() {
  return practiceModeId === "customQuizInstant";
}

// 音源を読み込み済みの曲だけで出題プールを組み立てる（既存の各モードと同じ絞り込み方針）。
// explicitSongIdsが渡された場合は、カテゴリー絞り込みの代わりにその曲IDだけを対象にする
// （苦手曲モード「一瞬」タブ用）。
async function resolvePlayableSongPool(categoryFilterValue, explicitSongIds) {
  const categoryPool = resolveCategorySongs(categoryFilterValue, explicitSongIds);
  return filterSongsWithImportedAudio(categoryPool);
}

// 端末の音源の有無を見る前の、出題範囲の曲（アプリとして出題できる曲）
function resolveCategorySongs(categoryFilterValue, explicitSongIds) {
  return explicitSongIds
    ? explicitSongIds.map((songId) => SONGS.find((song) => song.id === songId)).filter((song) => song !== undefined && isQuizReadySong(song))
    : resolveSongPool({ type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue })
        .map((songId) => SONGS.find((song) => song.id === songId))
        .filter((song) => song !== undefined);
}

async function buildAndStartRun(settings, explicitSongIds = null) {
  elements.startError.hidden = true;

  const pool = await resolvePlayableSongPool(settings.categoryFilterValue, explicitSongIds);
  // 【QAで発見・修正：2026-09-09】苦手曲モード「一瞬」タブだけ、開始に必要な最低曲数を
  // 緩和する（js/instantChallengeQuestionBuilder.jsのresolveInstantChallengeMinSongsRequired()
  // 参照。判定ロジック自体はDOMに触れない純粋関数として切り出し、恒久テストで検証している）。
  const minSongsRequired = resolveInstantChallengeMinSongsRequired(practiceModeId);
  if (pool.length < minSongsRequired) {
    elements.startError.hidden = false;
    elements.startError.textContent =
      "音源を読み込んだ曲が足りません。ホームの「データを追加・更新」から追加するか、カテゴリの範囲を広げてください。";
    return false;
  }

  // 【2026-10-01新設・本人指示：正解プールと不正解候補プールの分離】オリジナル問題作成
  // モードから、曲を絞り込んで開始した場合（explicitSongIds＋distractorMode指定あり）は、
  // 回答候補（ダミー選択肢）の母集団を「選んだ曲だけ」ではなく「指定カテゴリー全体（音源
  // 読み込み済みのみ）」にする。他の絞り込み方法（苦手曲モード等、distractorModeを渡さない
  // 呼び出し元）は今までどおりpool自身が回答候補の母集団になる（既存動作を変えない）。
  // 【v453 games2・§11】範囲が「選んだ曲だけ」なら、選んだ曲（音源あり）で選択肢を作る。8曲未満（または選択肢の数より少ない）なら全曲（音源あり）から
  const distractorPool = explicitSongIds && settings.distractorMode
    ? isSelectedSongsDistractorMode(settings.distractorMode)
      ? resolveCustomQuizDistractorPool({
          distractorMode: settings.distractorMode,
          selectedPool: pool,
          categoryPool: null,
          allPool: await filterSongsWithImportedAudio(filterSongsByCategory(SONGS, "all")),
          answerPoolSizeValue: settings.answerPoolSizeValue,
        }).pool
      : await filterSongsWithImportedAudio(filterSongsByCategory(SONGS, settings.distractorMode))
    : pool;

  const requestedCount = settings.questionCountValue === "all" ? pool.length : Number(settings.questionCountValue);
  const questionCount = Math.min(requestedCount, pool.length);

  seed = Math.floor(Math.random() * 0x100000000) >>> 0;
  currentSettings = settings;
  currentExplicitSongIds = explicitSongIds;
  currentPoolCoverage = {
    playableSongCount: pool.length,
    catalogSongCount: resolveCategorySongs(settings.categoryFilterValue, explicitSongIds).length,
  };

  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const questionSongs = shuffled.slice(0, questionCount);
  // 予備曲：出題数に含めず、失敗した問題スロットの差し替え専用に確保しておく
  // （プール自体が小さい場合はslice()が自然に少ない件数を返すだけで、エラーにはならない）。
  reserveSongs = shuffled.slice(questionCount, questionCount + AUDIO_FAILURE_RESERVE_SIZE);
  nextReserveIndex = 0;
  currentSlotFailureCount = 0;
  reserveWasEverAvailable = reserveSongs.length > 0;
  currentSongPool = pool;
  currentDistractorPool = distractorPool;

  questions = questionSongs.map((song) => buildInstantChallengeQuestion(song, pool, settings, distractorPool));
  currentIndex = 0;
  answers = [];
  replayCounts = new Array(questions.length).fill(0);
  isFirstQuestionOfRun = true;
  // 新しい回：［開始する］・［もう一度挑戦する］は表示を消してから始める。［やり直す］は、やり直しで外れた称号なら表示を出し直す
  renderReplayChallengeStatus();

  elements.onStart();
  return true;
}

// ===== 2. 問題画面 =====

// questionElements: {
//   progress, answerSearchRow, answerSearchInput, answerCount, answerList,
//   countdown, countdownNumber, audioError, replayButton, nextButton,
//   backButton, quitConfirmModal, quitCancelButton, quitRestartButton, quitConfirmButton,
//   onQuit, onAudioFailureAbort,
// }
export function initInstantChallengeQuestionScreen(newElements) {
  questionElements = newElements;
  questionElements.answerSearchInput.addEventListener("input", () => {
    // 検索を始めたら50音ジャンプの選択行はいったん解除する（検索語のほうを優先して見せる。
    // js/onlineLyricsQuizBattleScreen.jsの既存の考え方と同じ）。
    // 【2026-09-06修正】jumpRowKeyをnullに戻すのに合わせて、ジャンプバー自身の見た目
    // （「すべて」がactiveに戻る）も必ず再描画する（renderAnswerJumpBarAndButtons参照）。
    answerBrowseState.searchQuery = questionElements.answerSearchInput.value;
    answerBrowseState.jumpRowKey = null;
    const pool = questions[currentIndex].answerPool;
    if (questionElements.answerJumpBar && !questionElements.answerJumpBar.hidden) {
      renderAnswerJumpBarAndButtons(pool);
    } else {
      renderAnswerButtons(pool);
    }
  });
  bindSearchInputKeyboardAvoidance(questionElements.answerSearchInput, questionElements.answerSearchRow);

  // 【2026-08-30追加・本人指示⑨】「もう一度聞く」：ソロプレイでは回数無制限。
  // 回答後（hasAnsweredCurrentQuestion===true）は正解が確定済みのため押せないようにする。
  questionElements.replayButton.addEventListener("click", () => {
    if (hasAnsweredCurrentQuestion) return;
    // 【2026-09-13追加・本人指示：一瞬バトルで実機再生失敗が再発（原因調査）】
    // js/onlineInstantBattleScreen.jsと同じ理由の保険（詳細はそちらのコメント参照）。
    attemptSilentUnlock();
    replayCounts[currentIndex] += 1;
    playCurrentQuestionAudio();
    renderReplayChallengeStatus(); // 音を出したあとに文字だけ変える（ボタンの位置・画面の高さは変えない）
  });

  // 【2026-09-07改訂・本人指示：答え合わせ4秒後に自動遷移が正式仕様】このボタンは
  // 「4秒待たずに今すぐ進みたい」ときのショートカット。押した時点で保留中の自動遷移
  // タイマーを止めてから即座に進める（タイマーを消し忘れると、既に次の問題・結果画面に
  // 進んだ後で古いタイマーがもう一度advanceToNextQuestionOrFinish()を呼んでしまい、
  // 最終問ではrenderInstantChallengeResult()の記録処理が二重に走る事故になるため）。
  questionElements.nextButton.addEventListener("click", () => {
    // 【v453 games2・§7】答え合わせのカードが見えていないとき（もう次の問題へ進んだ）は何もしない。
    // 同じ瞬間に2回届くと、問題が1つ飛ばされていた（画面操作で確認：3問のうち2問だけ出て、ページのエラーも出た）
    if (!questionElements.nextButton.offsetParent) return;
    clearTimeout(autoAdvanceTimerId);
    // 【2026-11-XX追加・本人指示：最優先1】答え合わせ楽曲の再生中に「次へ」を押した場合、
    // 次の問題（の出題音源）へ音が残らないよう、ここで確実に止める。
    clearTimeout(revealAudioNextEnableTimeoutId);
    stopAudio();
    advanceToNextQuestionOrFinish();
  });

  questionElements.backButton.addEventListener("click", openQuitConfirmModal);
  questionElements.quitCancelButton.addEventListener("click", closeQuitConfirmModal);
  if (questionElements.quitRestartButton) {
    questionElements.quitRestartButton.addEventListener("click", () => {
      closeQuitConfirmModal();
      restartRun();
    });
  }
  questionElements.quitConfirmButton.addEventListener("click", () => {
    closeQuitConfirmModal();
    quitRun();
  });
  questionElements.quitConfirmModal.addEventListener("click", (event) => {
    if (event.target === questionElements.quitConfirmModal) closeQuitConfirmModal();
  });
  document.addEventListener("keydown", (event) => {
    if (questionElements.quitConfirmModal.hidden) return;
    if (event.key === "Escape") closeQuitConfirmModal();
  });
}

function openQuitConfirmModal() {
  questionElements.quitConfirmModal.hidden = false;
  questionElements.quitCancelButton.focus();
}
function closeQuitConfirmModal() {
  questionElements.quitConfirmModal.hidden = true;
}

function quitRun() {
  stopAudio();
  cancelLocalReplayCountdown();
  clearTimeout(autoAdvanceTimerId);
  // 【2026-11-XX追加・実機バグ調査：仕様総監査で発見】renderCurrentQuestion()・
  // abortRunDueToAudioFailure()では既にクリアしていたが、この途中終了経路だけ
  // 漏れていた。答え合わせ音源ON設定時の「次へ」再有効化タイマー（500ms）が
  // 離脱後に発火しても実害は無いが（次回描画時に必ず作り直される）、一貫性のため揃える。
  clearTimeout(revealAudioNextEnableTimeoutId);
  questionElements.answerSearchInput.value = "";
  questions = [];
  currentIndex = 0;
  answers = [];
  replayCounts = [];
  renderReplayChallengeStatus();
  questionElements.onQuit();
}

// 【v475 titles・本人の依頼 2027-01-02 §3／v475b titles・§4】称号に［この称号に挑戦する］から挑戦している回で、
// 途中の操作（「もう一度聞く」・［やり直す］）でその称号の条件を外れたら、問題画面の上の行（［設定に戻る］の右）に
// 小さく「この回は○○対象外」と出す（一瞬エース＝やり直し／一瞬マスター＝やり直し・聞き直し／即聞即答＝聞き直し）。
// ・ふだんのプレイ・外れない称号への挑戦・苦手曲／オリジナル問題の一瞬・取得済みのときは何も出さない（文と決まりは js/titleChallenge.js）
// ・確認のダイアログは出さない。要素は上の行の中で場所を取らない（CSS で高さを固定・1行）ので、問題・選択肢・ボタンは動かない
// ・［やり直す］は数え方が「この挑戦の続き」（restartCountInAttempt は［開始する］・［もう一度挑戦する］で 0 に戻る）なので、
//   やり直したあとの新しい問題でも、一瞬エース・一瞬マスターでは表示が残る。即聞即答はやり直しを問わないので、新しい問題では消える
// ・取れるかどうかは今までどおり結果の判定（evaluateInstantChallengeAchievements）が決める。ここは同じ決まりで知らせるだけ
function renderReplayChallengeStatus() {
  const statusElement = document.getElementById("instant-challenge-title-status");
  if (!statusElement) return;
  let text = null;
  const challenge = getActiveTitleChallenge();
  // questions が空＝途中でやめた・まだ始まっていない（表示を消す）
  if (questions.length > 0 && isReplayStatusChallenge(challenge)) {
    const run = {
      replayCount: replayCounts.reduce((sum, count) => sum + count, 0),
      restartCount: restartCountInAttempt,
      practiceModeId,
    };
    // 取得済みかは、対象の挑戦で条件を外れたときだけ読む（ふだんのプレイでは読まない）
    if (listInPlayChallengeShortfalls(run, challenge).length > 0) {
      const isUnlocked = getAchievementListSnapshot().some((entry) => entry.id === challenge.achievementId && entry.isUnlocked);
      text = describeReplayChallengeStatus({ ...run, isUnlocked }, challenge);
    }
  }
  if ((statusElement.textContent || null) === text && statusElement.hidden === !text) return; // 同じ表示のままなら何もしない
  statusElement.textContent = text ?? "";
  statusElement.hidden = !text;
}

async function restartRun() {
  stopAudio();
  cancelLocalReplayCountdown();
  clearTimeout(autoAdvanceTimerId);
  // 【2026-11-XX追加・実機バグ調査：仕様総監査で発見】quitRun()と同じ理由。
  clearTimeout(revealAudioNextEnableTimeoutId);
  questionElements.answerSearchInput.value = "";
  // 【v472 titles】［やり直す］は今の挑戦の続き（一瞬エースの「やり直し0回」に数える）
  restartCountInAttempt += 1;
  await rebuildCurrentRun();
}

// 問題画面を開くたびに呼ぶ（main.js側でshowScreen()の直後に呼ぶ想定）。
export function startInstantChallengePlay() {
  renderCurrentQuestion();
}

function hideAudioErrorInline() {
  if (!questionElements.audioError) return;
  questionElements.audioError.hidden = true;
}

// 現在の問題の音源を、決まった再生位置・再生時間で再生する。初回再生・「もう一度聞く」の
// どちらからも同じ位置（questionIndexが同じ＝同じseedから同じ乱数が出る）が再生される。
function playCurrentQuestionAudio() {
  hideAudioErrorInline();
  const question = questions[currentIndex];
  // 【v453 games2・§7】3→2→1 の間に答えて最後の問題を終えると、残っていたカウントダウンの終わりでここが呼ばれ、
  // 無い問題を読んでページのエラーになっていた（画面操作で確認）。問題が無ければ何もしない
  if (!question) return;
  const questionIndex = currentIndex;
  const playDurationSec = Number(currentSettings.playDurationValue);
  const computeStartTimeSec = (durationSec) =>
    computeRandomStartTimeSec({ seed, songId: question.song.id, questionIndex, durationSec, playDurationSec });
  playSongFromRandomPosition(
    question.song,
    computeStartTimeSec,
    playDurationSec,
    (message) => handlePlaybackFailure(questionIndex, message),
    hideAudioErrorInline, // 差し替え後の再生が実際に始まったら、差し替え案内を自動的に消す
    () => {}
  );
}

// 【2026-09-09新設・本人指示：音源再生失敗時の公平性対策】再生失敗時に呼ぶ。
// 「その問題を不正解にしない・ペナルティを与えない・問題数を消費しない」を守るため、
// 得点処理には一切触れず、この問題スロットの曲を安全に差し替えるか、それでも無理なら
// ランを中断する。questionIndexは呼ばれた時点でのcurrentIndexを固定で受け取る
// （「もう一度聞く」連打・非同期の再試行中にcurrentIndexが先に進んでいた場合に、
// 既に離れた問題への失敗報告を誤って今の問題へ適用しないため）。
function handlePlaybackFailure(questionIndex, message) {
  if (questionIndex !== currentIndex) return; // 既に別の問題へ進んでいる場合は無視する
  if (hasAnsweredCurrentQuestion) return; // 既に回答確定済みなら今さら差し替えても無意味

  currentSlotFailureCount += 1;
  console.warn(`[一瞬チャレンジ] 音源再生に失敗しました（${currentSlotFailureCount}回目）`, message);

  // 【2026-09-13修正・本人指示：初回問題消失バグの調査で判明した別件の修正】「全曲」設定では
  // reserveSongsが最初から空になる（曲プール全体を出題数に使っているため）。この場合は
  // 「予備切れ」の判定から除外し、同じ曲のままMAX_SLOT_PLAYBACK_ATTEMPTS回まで再試行する。
  const reserveExhausted = reserveWasEverAvailable && nextReserveIndex >= reserveSongs.length;
  if (currentSlotFailureCount >= MAX_SLOT_PLAYBACK_ATTEMPTS || reserveExhausted) {
    abortRunDueToAudioFailure();
    return;
  }

  // 【2026-09-13修正・本人指示3：音源差し替え成功時のユーザー向けメッセージを消す】
  // 差し替えが成功して問題を続行できるなら、プレイヤーには何も表示しない。
  if (nextReserveIndex < reserveSongs.length) {
    const replacementSong = reserveSongs[nextReserveIndex];
    nextReserveIndex += 1;
    questions[currentIndex] = buildInstantChallengeQuestion(replacementSong, currentSongPool, currentSettings, currentDistractorPool);
    renderAnswerArea(questions[currentIndex]);
  }
  // 予備が無い場合（全曲設定等）は、questionsを差し替えずに同じ曲のまま再試行する。
  playCurrentQuestionAudio();
}

// 同じ問題スロットで規定回数（元の曲＋差し替え）すべて再生に失敗した、または差し替えられる
// 予備曲が無くなった場合に呼ぶ。この回はクリア記録・称号判定・プレイ履歴のいずれにも
// 記録しない（本人指示：中断結果を通常の記録として保存しない）。
function abortRunDueToAudioFailure() {
  stopAudio();
  cancelLocalReplayCountdown();
  clearTimeout(autoAdvanceTimerId);
  clearTimeout(revealAudioNextEnableTimeoutId);
  questionElements.onAudioFailureAbort?.(
    "音源を正常に再生できない状態が続いているため、この回は中断しました。データパックの導入状況や通信環境をご確認のうえ、もう一度お試しください。"
  );
}

function renderCurrentQuestion() {
  // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
  recordAudioDiagnostic("[QUESTION] 一瞬チャレンジ renderCurrentQuestion開始", {
    questionIndex: currentIndex,
    questionCount: questions.length,
    isFirstQuestionOfRun,
  });
  hasAnsweredCurrentQuestion = false;
  questionStartedAt = Date.now();
  questionElements.progress.textContent = `第${currentIndex + 1}問 / ${questions.length}問`;
  if (questionElements.answerReveal) questionElements.answerReveal.hidden = true;
  clearTimeout(autoAdvanceTimerId);
  // 【2026-11-XX追加・本人指示：最優先1】前の問題の答え合わせ楽曲（最長7秒）が鳴り続けた
  // まま次の問題へ進まないよう、確実に止める。
  clearTimeout(revealAudioNextEnableTimeoutId);
  stopAudio();
  renderAnswerArea(questions[currentIndex]);

  questionElements.replayButton.hidden = false;
  questionElements.replayButton.disabled = false;
  questionElements.nextButton.hidden = true;

  // 【2026-09-05新設、本人指示】初回出題の直前だけ3→2→1を表示する。聞き直し
  // （questionElements.replayButtonのクリック）は無制限で気軽に使えるままにしたいため、
  // そちらにはカウントダウンを挟まない（playCurrentQuestionAudio()を直接呼ぶ）。
  // 【2026-09-08改訂・本人指示：カウントダウン速度の完全統一】この問題セットの最初の問題だけ
  // 画面遷移アニメーションと重ならないよう待つロジックは、js/onlineInstantBattleScreen.jsと
  // 完全に共有するjs/localReplayCountdown.jsのrunLocalReplayCountdownForQuestion()へ
  // 一本化した（値・ロジックの複製をやめる）。
  if (questionElements.countdown && questionElements.countdownNumber) {
    runLocalReplayCountdownForQuestion(
      { containerElement: questionElements.countdown, numberElement: questionElements.countdownNumber, isFirstQuestion: isFirstQuestionOfRun },
      playCurrentQuestionAudio
    );
    isFirstQuestionOfRun = false;
  } else {
    playCurrentQuestionAudio();
  }
}

function renderAnswerArea(question) {
  const pool = question.answerPool;
  const isLargePool = pool.length >= LARGE_ANSWER_POOL_THRESHOLD;
  // 【2026-09-07新設・本人指示：検索状態を毎問題完全リセット】検索文字列・50音ジャンプの
  // 選択行を、新しい問題に切り替わるたび必ず初期状態へ戻す。
  resetAnswerPoolBrowseState(answerBrowseState);
  // 【2026-11-XX追加・本人指示Q1：固定回答候補UIの統一】js/lyricsQuizScreen.jsの
  // renderAnswerArea()と同じ理由・同じ判定（検索欄を出さない小さいプールのときだけ
  // 2列グリッドにする）。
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
  // 選択肢一覧のスクロール位置も、新しい問題ごとに先頭へ戻す。
  questionElements.answerList.scrollTop = 0;
  questionElements.answerList.hidden = false;
}

// 【2026-09-06修正・js/lyricsQuizScreen.jsと同じ不具合をこちらでも発見】50音ジャンプバーの
// onChangeがrenderAnswerButtons(pool)しか呼んでおらず、チップ自身のis-active表示が
// 更新されていなかった（絞り込みは効くが見た目が「すべて」のまま）。ジャンプバーと
// 回答候補一覧を必ずセットで再描画する。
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
    // 【2026-09-06新設、本人指示：実機フィードバック②】回答速度が勝敗に関係しないモード
    // のため、タップ即確定ではなく1回の確認を挟む（誤タップ対策）。
    // handleAnswerSelected()自身がhasAnsweredCurrentQuestionで二重回答を防いでいるため、
    // 確認画面が開いている間に既に別の回答が確定していても、ここで安全に弾かれる。
    button.addEventListener("click", () => {
      if (hasAnsweredCurrentQuestion) return;
      promptAnswerConfirm(song.title, () => handleAnswerSelected(song.id, button));
    });
    questionElements.answerList.appendChild(button);
  });
}


// 答え合わせカードを約4秒表示してから、自動的に次の問題（最終問なら結果画面）へ進む
// までの待ち時間。
// 【2026-09-07再改訂・本人指示：ChatGPTと確定した最新仕様】前回は「次の問題へ」ボタンを
// 手動で押す仕様（2026-08-30・本人指示⑧）との整合を優先し、カードを4秒間読んでから
// ボタンを押せるようにする形にしていたが、今回「4秒後に自動で次へ進む」ことを正式仕様として
// 確定する指示を受けたため、以前の「必ずボタンを押す」仕様をこの部分に限り上書きする
// （試合終了後の「もう一度」「ルーム設定に戻る」等は今までどおり自動選択しない）。
// 【2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】この4秒
// 自動進行は「音源OFF」の経路にだけ引き続き使う。音源ONのときは下のREVEAL_AUDIO_MAX_
// DURATION_SECのコメントの通り、自動進行そのものを廃止した（ユーザーが「次へ」を
// 押すまで待つ）。
const AUTO_ADVANCE_DELAY_MS = 4000;
const REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS = 500;
// 【2026-09-09新設】答え合わせ楽曲に渡すplaySongFromRandomPosition()の再生時間上限。
// js/lyricsQuizScreen.jsのREVEAL_AUDIO_MAX_DURATION_SECと同じ考え方（「最後まで再生する」
// の実体は、この安全上限に達する前に音源そのものが自然に終わって止まること）。
const REVEAL_AUDIO_MAX_DURATION_SEC = 600;
let autoAdvanceTimerId = null;
let revealAudioNextEnableTimeoutId = null;

// 【2026-09-07改訂・本人指示：答え合わせUIの統一】色（is-correct/is-wrong）だけに頼らず、
// 選択肢一覧そのものを答え合わせカードへ切り替える（歌詞クイズ対戦と同じ設計）。
function handleAnswerSelected(selectedSongId, buttonElement) {
  if (hasAnsweredCurrentQuestion) return;
  hasAnsweredCurrentQuestion = true;

  const question = questions[currentIndex];
  const isCorrect = selectedSongId === question.song.id;
  if (isCorrect) {
    playCorrectSound();
  } else {
    playWrongSound();
  }
  answers.push({ songId: question.song.id, isCorrect, replayCount: replayCounts[currentIndex] });
  if (practiceModeId === null) {
    recordInstantChallengeWeakSongAttempt(question.song.id, isCorrect);
  }

  renderAnswerReveal({ isCorrect, correctTitle: question.song.title, mySelectedSongId: selectedSongId, pool: question.answerPool });

  questionElements.replayButton.disabled = true; // 正解が確定した後の聞き直しは不要
  questionElements.nextButton.hidden = false;
  questionElements.nextButton.textContent = currentIndex + 1 >= questions.length ? "結果を見る" : "次の問題へ";
  clearTimeout(autoAdvanceTimerId);
  clearTimeout(revealAudioNextEnableTimeoutId);

  // 【2026-11-XX新設・本人指示：最優先1・正解発表の音源ON/OFF】ONのときだけ、この問題で
  // 実際に出題した位置から答え合わせ楽曲を再生する（本人指示：「問題で使用した開始位置
  // から」）。回答前には絶対に鳴らさない設計のため、必ずここ（回答確定後）で初めて再生を
  // 始める。誤タップ防止のため、「次へ」ボタンは短い時間だけ無効化する。
  // 【2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】以前はここに
  // 「音源の再生時間に合わせて自動的に次の問題へ進む」タイマーがあったが、本人指示
  // （「音源がendedになっても自動で次の問題へ進んではいけない」「ユーザーが次へを押すまで
  // 待機」）により廃止した。音源ONのときは、ユーザーが「次へ」を押すまで自動では一切
  // 進まない（放置しても、音源が鳴り終わっても、自動では進まない）。
  if (getInstantChallengeRevealAudioEnabled()) {
    playAnswerRevealAudio(question);
    questionElements.nextButton.disabled = true;
    revealAudioNextEnableTimeoutId = setTimeout(() => {
      questionElements.nextButton.disabled = false;
    }, REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS);
    return;
  }

  // OFF：今までどおり、余計な待ち時間を入れずに進行する（本人指示）。
  // 【2026-09-06修正・js/lyricsQuizScreen.jsの同種バグ調査で発見】以前はここで無条件に
  // disabled=falseにしていたため、「次の問題へ」ボタンが表示直後から押せる状態になっており、
  // 回答した候補ボタンの直後（同じ画面位置）にこのボタンが現れるケースで、連打・タップの
  // 押し直し等により意図せずこのボタンまで反応し、答え合わせカードがほぼ表示されないまま
  // 次の問題へ進んでしまう恐れがあった。音源ONの経路と同じ誤タップ防止時間を設ける。
  questionElements.nextButton.disabled = true;
  revealAudioNextEnableTimeoutId = setTimeout(() => {
    questionElements.nextButton.disabled = false;
  }, REVEAL_AUDIO_NEXT_BUTTON_DELAY_MS);
  // 【2026-09-07改訂】4秒経てば自動的に進むが、早く読み終えた人向けに、ボタンを押せば
  // 待たずに進めるようにしておく（本人指示の「4秒後に自動遷移」を基本にしつつ、
  // 待たされている感覚を減らすための補助。ゲームルール・結果には影響しない）。
  autoAdvanceTimerId = setTimeout(() => {
    advanceToNextQuestionOrFinish();
  }, AUTO_ADVANCE_DELAY_MS);
}

// 回答確定後、この問題で実際に出題した開始位置（seed・songId・questionIndexから
// computeRandomStartTimeSec()で決定論的に求まる、出題時と全く同じ位置）から答え合わせ
// 楽曲を再生する。
// 【2026-09-09改訂・本人指示：答え合わせ音源を最後まで聴けるようにする】以前は固定7秒
// だけ再生していたが、REVEAL_AUDIO_MAX_DURATION_SEC（安全上限）を渡すことで、音源
// そのものが自然に終わるまで再生され続けるようにした（js/lyricsQuizScreen.jsの
// playAnswerRevealAudio()と同じ設計）。
function playAnswerRevealAudio(question) {
  const questionIndex = currentIndex;
  const originalPlayDurationSec = Number(currentSettings.playDurationValue);
  const computeStartTimeSec = (durationSec) =>
    computeRandomStartTimeSec({ seed, songId: question.song.id, questionIndex, durationSec, playDurationSec: originalPlayDurationSec });
  playSongFromRandomPosition(
    question.song,
    computeStartTimeSec,
    REVEAL_AUDIO_MAX_DURATION_SEC,
    (message) =>
      console.warn(
        "[一瞬チャレンジ] 答え合わせ楽曲の再生に失敗しました（演出のみのため進行には影響しません）",
        message
      ),
    () => {},
    () => {}
  );
}

// 選択肢一覧を隠し、答え合わせカードへ切り替える（js/onlineLyricsQuizBattleScreen.jsの
// renderAnswerChoices()のisResolved分岐と同じ考え方）。このモードには「わからない」や
// 獲得ポイントの概念が無いため、正解／不正解の2パターンだけを扱う。
function renderAnswerReveal({ isCorrect, correctTitle, mySelectedSongId, pool }) {
  questionElements.answerList.hidden = true;
  if (questionElements.answerSearchRow) questionElements.answerSearchRow.hidden = true;
  // 【2026-09-13追加・本人指示：一瞬バトルの答え合わせが下に追いやられる不具合の修正】
  // js/onlineInstantBattleScreen.jsと同じ抜け漏れ（css/style.cssの[hidden]上書き漏れと
  // 合わせて二重の原因）。同じ設計のこの画面でも念のため揃えておく。
  if (questionElements.answerJumpBar) questionElements.answerJumpBar.hidden = true;
  if (!questionElements.answerReveal) return;

  questionElements.answerReveal.hidden = false;
  questionElements.answerRevealStatus.textContent = isCorrect ? "🎉 正解！" : "残念、不正解";
  questionElements.answerRevealStatus.classList.toggle("is-correct-answer-reveal-status", isCorrect);
  questionElements.answerRevealTitle.textContent = correctTitle;

  const mySong = pool.find((song) => song.id === mySelectedSongId);
  if (questionElements.answerRevealMyAnswer) {
    questionElements.answerRevealMyAnswer.hidden = !mySong;
    questionElements.answerRevealMyAnswer.textContent = mySong ? `あなたの回答：${mySong.title}` : "";
  }
}

function advanceToNextQuestionOrFinish() {
  // 【v453 games2・§7 二重保存】最後の問題のあと（もう結果へ進んだ）に、もう一度呼ばれても何もしない。
  // ［次へ］が同じ瞬間に2回届くと、結果の記録（クリア・称号・プレイ履歴）が2回走る余地があったため
  if (currentIndex >= questions.length) return;
  currentIndex += 1;
  currentSlotFailureCount = 0; // 新しい問題スロットへ移るので、再生失敗のカウントもリセットする
  if (currentIndex >= questions.length) {
    cancelLocalReplayCountdown(); // 【v453 games2】最後の問題のカウントダウンが残っていれば止める
    elements.onFinish?.();
    questionElements.onFinish?.();
    return;
  }
  renderCurrentQuestion();
}

// ===== 3. 結果画面 =====

// resultElements: { correctCount, missCount, clearBadge, breakdownList, achievementList, achievementListLink }
export function initInstantChallengeResultScreen(newElements) {
  resultElements = newElements;
}

export function renderInstantChallengeResult() {
  const correctCount = answers.filter((answer) => answer.isCorrect).length;
  const missCount = answers.length - correctCount;
  const isCleared = answers.length > 0 && missCount === 0;
  // 「即聞即答」等の裏チャレンジ判定材料：全問を通じて一度も「もう一度聞く」を使わなかったか。
  const noReplayUsed = answers.every((answer) => answer.replayCount === 0);
  const totalReplayCount = answers.reduce((sum, answer) => sum + answer.replayCount, 0);

  resultElements.correctCount.textContent = `${correctCount} / ${answers.length}問`;
  resultElements.missCount.textContent = `${missCount}問`;
  resultElements.clearBadge.hidden = !isCleared;

  // 【2026-08-30改訂・本人指示⑦⑪】クリア条件のキーに「実際に出題された問題数」を使う
  // （出題可能な曲が少なく、設定した問題数より少ない問題数で完走した場合、その実際の問題数を
  // 正直にキーへ反映する。これにより「10問クリア」相当の称号は、本当に10問出題された
  // 場合にしか成立しない）。
  // 【2026-08-30追加・本人指示：苦手曲5系統完全分離】苦手曲モード「一瞬」タブからの練習は、
  // クリア記録・称号判定のどちらにも一切反映しない（他の苦手曲タブと同じ「練習結果を
  // 判定へ書き戻さない」方針。クリアバッジ自体はその場の達成感として表示したままにする）。
  if (isCleared && practiceModeId === null) {
    recordInstantChallengeClear(currentSettings.playDurationValue, currentSettings.answerPoolSizeValue, String(answers.length), {
      noReplayUsed,
    });
  }

  // 【2026-08-30追加・本人指示⑦⑪】一瞬チャレンジ専用の称号判定（一瞬ビギナー〜マスター・
  // 即聞即答）。js/achievementEvaluation.jsのevaluateInstantChallengeAchievements()は
  // 「実際に出題された問題数」を条件キーとして受け取る（クリア記録と同じ理由）。
  // 【v472 titles】満たした称号を全部返す（上位の条件なら下位も同時に）。一瞬エースの「全曲」「やり直し0回」の材料も渡す。
  const runForTitles = {
    playDurationValue: currentSettings.playDurationValue,
    answerPoolSizeValue: currentSettings.answerPoolSizeValue,
    questionCountValue: String(answers.length),
    isCleared,
    noReplayUsed,
    categoryFilterValue: currentSettings.categoryFilterValue,
    playableSongCount: currentPoolCoverage.playableSongCount,
    catalogSongCount: currentPoolCoverage.catalogSongCount,
    restartCount: restartCountInAttempt,
  };
  const earnedAchievementIds = practiceModeId !== null ? [] : evaluateInstantChallengeAchievements(runForTitles);
  const achievementResult = saveEarnedAchievements(earnedAchievementIds);
  // 【v472 titles・§9】上位の称号から見せる（例：一瞬エース → 同時獲得：一瞬チャレンジャー・一瞬ビギナー）。
  // 判定の結果は下位から並んでいるので、表示だけ逆にする（保存の中身・順番には関係しない）
  renderAchievementUnlockEvents([...achievementResult.newlyUnlockedIds].reverse(), {
    chipContainer: resultElements.achievementList,
    achievementListLinkElement: resultElements.achievementListLink,
  });
  // 称号に挑戦中（［この称号に挑戦する］から来た）の回だけ、その称号の結果を短く出す
  if (resultElements.challengeNote) {
    const outcome = practiceModeId !== null ? null : describeInstantChallengeOutcome({ ...runForTitles, questionCount: answers.length, completed: true });
    resultElements.challengeNote.hidden = !outcome;
    resultElements.challengeNote.textContent = outcome ?? "";
  }
  if (achievementResult.newlyUnlockedIds.length > 0) {
    renderPlayerSummary(); // ＝LOVE完全制覇を新規獲得した場合、推しアイコンの装飾を即座に反映する
  }

  savePlayHistoryEntry({
    playedAt: Date.now(),
    modeId: practiceModeId ?? "instantChallenge",
    modeLabel:
      practiceModeId === "weakSongsInstant"
        ? "苦手曲を練習（一瞬）"
        : practiceModeId === "customQuizInstant"
          ? "オリジナル問題（一瞬）"
          : "一瞬チャレンジ",
    questionCount: answers.length,
    isAllSongsMode: currentSettings.categoryFilterValue === "all",
    correctCount,
    wrongCount: missCount,
    skippedCount: null,
    score: null,
    averageResponseMs: null,
    completed: true,
    details: {
      playDurationValue: currentSettings.playDurationValue,
      answerPoolSizeValue: currentSettings.answerPoolSizeValue,
      categoryFilterValue: currentSettings.categoryFilterValue,
      isCleared,
      noReplayUsed,
      totalReplayCount,
      // 【v472 titles】あとから称号の条件を確かめられるように残す（足しただけ。古い履歴には無い）
      restartCount: restartCountInAttempt,
      playableSongCount: currentPoolCoverage.playableSongCount,
      catalogSongCount: currentPoolCoverage.catalogSongCount,
    },
  });

  renderBreakdown();
}

function renderBreakdown() {
  resultElements.breakdownList.innerHTML = "";
  answers.forEach((answer, index) => {
    const question = questions[index];
    const row = document.createElement("li");
    row.className = "lyrics-quiz-breakdown-row";

    const title = document.createElement("span");
    title.className = "lyrics-quiz-breakdown-title";
    const replaySuffix = answer.replayCount > 0 ? `（聞き直し${answer.replayCount}回）` : "";
    title.textContent = `第${index + 1}問：${question.song.title}${replaySuffix}`;
    // 【v451 review・§6】不正解の曲名は押せる（聴く・歌詞・MV・コールなどを選ぶシート。js/missedSongReview.js）
    if (!answer.isCorrect) renderMissedSongTitle(title, question.song, { prefix: `第${index + 1}問：`, suffix: replaySuffix, mode: "instant" });
    row.appendChild(title);

    const status = document.createElement("span");
    status.className = answer.isCorrect
      ? "lyrics-quiz-breakdown-status is-correct"
      : "lyrics-quiz-breakdown-status is-wrong";
    status.textContent = answer.isCorrect ? "正解" : "不正解";
    row.appendChild(status);

    resultElements.breakdownList.appendChild(row);
  });
}
