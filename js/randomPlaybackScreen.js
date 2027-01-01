// ランダム再生クイズ（曲中のランダムな位置から数秒間だけ再生し、曲名を当てるモード)の
// 設定画面・結果画面を担当するファイル。
//
// 【設計方針】進行ルール（ノーマル/ハード/LOVE連チャン）・タイマー計測・実行中の記録
// （合計タイム・ミス数など）は、タイムアタック（js/timeAttackScreen.js）と完全に同じ仕組みを
// そのまま再利用する（本人の要望：「既存のタイムアタックエンジンをアダプター方式で再利用し、
// 差し替えるのは音源の再生開始位置・再生時間だけにする」）。このファイルが新しく持つのは、
// ①このモード専用の再生開始位置の種（seed）の発行、②自己ベストの保存先（タイムアタックとは
// 別のjs/randomPlaybackScore.js）、③設定・結果、2つの画面の組み立て、の3つだけに絞っている。
import {
  TIME_ATTACK_RULE,
  TIME_ATTACK_VARIANT,
  startTimeAttackRun,
  getCurrentTimeAttackStats,
  buildAchievementResultInput,
} from "./timeAttackScreen.js";
import {
  getRandomPlaybackBest,
  saveRandomPlaybackBestIfBetter,
} from "./randomPlaybackScore.js";
import { evaluateAndSaveAchievements } from "./achievementProgress.js";
import { gameState } from "./state.js";
import { resolveRunRecordEligibilityAfterAudioErrors } from "./quizAudioErrorPolicy.js"; // 【v455 audio4】
import { renderAchievementUnlockEvents } from "./achievementDisplay.js";
import { attemptSilentUnlock } from "./audio.js";
import { getAchievementById } from "./achievementDefinitions.js";
import { savePlayHistoryEntry } from "./playHistory.js";
import { formatResponseSeconds } from "./responseTime.js";
import { describeSpeedProgressForPlay, buildSpeedProgressResultBlock } from "./speedAchievementProgress.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";

let elements = null;
let resultElements = null;

// ===== 1. 設定画面 =====

export function initRandomPlaybackScreen(newElements) {
  elements = newElements;
  // 【2026-10-01追加・本人指示：実機テストで発覚、出題数・カテゴリ・ルールのラジオボタンが
  // 無音だった】既存のオンライン対戦側と同じ、変更のたびにUI_CLICK効果音を鳴らす操作音を追加する。
  document
    .querySelectorAll(
      'input[name="random-playback-question-count"], input[name="random-playback-category-filter"]'
    )
    .forEach((radio) => {
      radio.addEventListener("change", () => playSfx(SFX_EVENTS.UI_CLICK));
    });
  elements.startButton.addEventListener("click", () => {
    // 【2026-09-15追加・本人指示：アプリ起動後最初の第1問だけ無音になるバグ対策】
    attemptSilentUnlock();
    const questionCountValue = document.querySelector('input[name="random-playback-question-count"]:checked').value;
    const categoryFilterValue = document.querySelector('input[name="random-playback-category-filter"]:checked').value;
    elements.onStart(questionCountValue, categoryFilterValue);
  });
}

// ===== 再生開始位置の種（seed） =====
// 全端末で同じ計算結果になる必要があるオンライン対戦とは異なり、1人用では「毎回違う位置から
// 再生される」ことだけが目的のため、Math.random()で発行した値をそのまま種として使う
// （js/randomPlaybackEngine.jsのcomputeRandomStartTimeSec()自体は、種が決まれば
// 同じ問題・同じ曲では必ず同じ位置になる、という決定論的な計算をする）。
let currentSeed = 0;

// タイムアタックを開始する直前に呼ぶstartTimeAttackRun()と同じタイミングで、seedの発行も含めて呼ぶ。
// 実行中の記録（合計タイム・ミス数等）自体はstartTimeAttackRun()にそのまま任せる。
// 【2026-09-15追加、本人指示】通常ランダム再生の内部ルール。通常イントロ／アウトロと同じ「通常クイズ」として
// 出題数・カテゴリだけを選ぶ画面に揃えたため、ルール選択は無くした。タイムアタックのエンジンを流用している
// 都合上、内部的には normal（間違えた選択肢が消えて選び直せる。正解するまで／スキップ・答えを見るまで続く）で
// 固定する。normal を選ぶ理由：既存の自己ベスト（randomPlaybackBest.normal.*）とそのまま連続させるため。
// この値は互換のための内部値であり、結果画面・履歴・ランキングには「ルール」として表示・送信しない。
// タイムアタック／正解数バトル／ノーミスチャレンジは、タイムアタック側の出題タイプ「ランダム再生」で引き続き選べる。
export const RANDOM_PLAYBACK_RULE = TIME_ATTACK_RULE.NORMAL;

export function startRandomPlaybackRun(questionCountValue, categoryFilterValue) {
  const rule = RANDOM_PLAYBACK_RULE;
  currentSeed = Math.floor(Math.random() * 0x100000000) >>> 0;
  startTimeAttackRun(rule, questionCountValue, categoryFilterValue);
}

export function getCurrentRandomPlaybackSeed() {
  return currentSeed;
}

// 【2026-08-29追加、本人指示（⑭）】オリジナル問題作成モードのランダム再生タイプから使う、
// 種（seed）の発行だけを行う版。startRandomPlaybackRun()と違い、タイムアタック側の
// 進行状態（js/timeAttackScreen.jsのstartTimeAttackRun）は一切呼ばない
// （オリジナル問題作成モードはgameState.playMode==="special"で進行するため、
// タイムアタック側の状態を巻き込む必要が無い・巻き込むと無関係な状態が混ざってしまう）。
export function generateNewRandomPlaybackSeed() {
  currentSeed = Math.floor(Math.random() * 0x100000000) >>> 0;
  return currentSeed;
}

// ===== 2. 結果画面 =====

export function initRandomPlaybackResultScreen(newElements) {
  resultElements = newElements;
}

function formatSeconds(ms) {
  return (ms / 1000).toFixed(2);
}


// 結果画面を描画し、自己ベスト・最高到達記録の判定・保存もすべてここで行う。
// タイムアタックのrenderTimeAttackResult()との違いは、①保存先がjs/randomPlaybackScore.js
// （このモード専用）であること、②プレイ履歴（js/timeAttackHistory.js）へは保存しないこと
// の2点のみ（対戦モードのfinishBattlePlay()も同じ理由で履歴には保存していない）。
export function renderRandomPlaybackResult(questionCountValue, categoryFilterValue) {
  const stats = getCurrentTimeAttackStats();
  // 内部ルールは常に RANDOM_PLAYBACK_RULE（normal）。自己ベストのキーにだけ使い、表示・送信には使わない。
  const rule = RANDOM_PLAYBACK_RULE;

  const previousBest = getRandomPlaybackBest(rule, questionCountValue, categoryFilterValue);
  // 【2026-09-15追加、本人指示】「スキップ」「答えを見る」を1回でも使った回は、全問クリアではないため
  // 自己ベスト・最高到達記録の対象外（ランキング・称号も下の判定で対象外になる）。
  const usedSkipOrReveal = (stats.skippedCount ?? 0) > 0;
  // 【v455 audio4・依頼 A§2】音源エラーでとばした問題がある回も、自己ベスト・ランキング・称号の対象外（理由を出す）
  const audioRecordEligibility = resolveRunRecordEligibilityAfterAudioErrors({
    audioErrorSkippedCount: gameState.audioErrorSkippedCount,
  });
  const isNewRecord =
    audioRecordEligibility.eligible &&
    !stats.runFailed &&
    !usedSkipOrReveal &&
    saveRandomPlaybackBestIfBetter(stats.totalElapsedMs, rule, questionCountValue, categoryFilterValue);


  resultElements.totalTime.textContent = `${formatSeconds(stats.totalElapsedMs)}秒`;
  resultElements.correctCount.textContent = `${stats.correctCount} / ${stats.perQuestionResults.length}問`;
  resultElements.missCount.textContent = `${stats.missCount}回`;
  // 【2026-09-15】通常ランダム再生にはルール選択が無いため、ルール欄は表示しない（内部値を見せない）。
  if (resultElements.ruleStat) resultElements.ruleStat.hidden = true;
  resultElements.ruleLabel.textContent = "";

  resultElements.newRecordBadge.hidden = !isNewRecord;
  resultElements.failStatus.hidden = !stats.runFailed;
  if (stats.runFailed) {
    resultElements.failStatus.textContent = `${stats.perQuestionResults.length}問目で失敗しました（ノーミスチャレンジは全問クリアのタイムだけが記録されます）`;
  }
  if (resultElements.skippedStatus) {
    resultElements.skippedStatus.hidden = !usedSkipOrReveal && audioRecordEligibility.eligible;
    if (usedSkipOrReveal) {
      resultElements.skippedStatus.textContent = `スキップ・答えを見る：${stats.skippedCount}回（この回は自己ベスト・ランキングの対象外です）`;
    } else if (!audioRecordEligibility.eligible) {
      resultElements.skippedStatus.textContent = audioRecordEligibility.reason;
    }
  }

  // グローバルランキングへの送信（2026-08-16追加、本人指示）。タイムアタックの
  // onNewRecordコールバック（js/timeAttackScreen.jsのrenderTimeAttackResult参照）と全く同じ
  // 設計。variantは、このモードの実行中に共有モジュール変数currentVariantが
  // "intro"のまま（startRandomPlaybackRunがstartTimeAttackRunへvariant引数を渡していない
  // ため）になっていても正しく送信できるよう、ここで明示的にRANDOM_PLAYBACKを指定する
  // （getCurrentTimeAttackVariant()には頼らない）。
  if (resultElements.leaderboardStatus) {
    resultElements.leaderboardStatus.hidden = true;
  }
  if (isNewRecord) {
    // ランキングへは通常イントロ／アウトロと同じく rule:null で送る（source:"normal" は呼び出し側 js/main.js で付与）。
    resultElements.onNewRecord?.({
      variant: TIME_ATTACK_VARIANT.RANDOM_PLAYBACK,
      questionCountValue,
      categoryFilterValue,
      rule: null,
      totalElapsedMs: stats.totalElapsedMs,
      missCount: stats.missCount,
      actualQuestionCount: stats.perQuestionResults.length,
    });
  }

  // 【2026-08-16追加、本人指示】公開設定に関係なく、ランキング条件（ミス0・完走）を
  // 満たした記録は常にローカルへ保存しておく（js/timeAttackScreen.jsのonCleanClearと
  // 同じ理由・同じ設計。isNewRecordだけに頼るとランキング条件を満たした記録を
  // 取りこぼす場合があるため、意図的に別の判定にしている）。
  // ランキング候補：完走・ミス0・スキップ/答えを見る0（本人指示：missCount だけに頼らず skippedCount も明示的に確認）
  if (!stats.runFailed && stats.missCount === 0 && (stats.skippedCount ?? 0) === 0) {
    // 【v455 audio4】音源エラーでとばした問題がある回は、ランキング候補にしない
    if (audioRecordEligibility.eligible) {
      resultElements.onCleanClear?.({
        variant: TIME_ATTACK_VARIANT.RANDOM_PLAYBACK,
        questionCountValue,
        categoryFilterValue,
        rule: null,
        totalElapsedMs: stats.totalElapsedMs,
        missCount: stats.missCount,
        actualQuestionCount: stats.perQuestionResults.length,
      });
    }
  }

  // 称号（実績）判定（2026-08-07追加、本人指示）。ランダム再生クイズの全曲ノーミスで
  // フルコーラスマスター・メロディアスを取得できる。判定の組み立て方はタイムアタックと
  // 完全に共通（js/timeAttackScreen.jsのbuildAchievementResultInput参照）。
  const achievementInput = buildAchievementResultInput(stats, "randomPlayback", questionCountValue, categoryFilterValue);
  const achievementResult = audioRecordEligibility.eligible
    ? evaluateAndSaveAchievements(achievementInput)
    : { newlyUnlockedIds: [] };
  renderAchievementUnlockEvents(achievementResult.newlyUnlockedIds, {
    chipContainer: resultElements.achievementChipContainer,
    achievementListLinkElement: resultElements.achievementListLink,
  });
  // 【v473 titles・§6】［この称号に挑戦する］から来て届かなかったときだけ、理由を1行（ふだんは何も出ない）
  resultElements.showTitleChallengeNote?.(achievementInput, { audioErrorBlocked: !audioRecordEligibility.eligible });

  // 結果の達成度に応じた効果音（2026-08-10新設）。LOVE連チャン失敗時は鳴らさない。
  // 称号を新規獲得した回はachievementUnlock側の音と重ならないよう、こちらは鳴らさない。
  if (achievementResult.newlyUnlockedIds.length === 0 && !stats.runFailed) {
    const isCleanClearForSound = achievementInput.correctCount > 0 && achievementInput.wrongCount === 0;
    playSfx(isCleanClearForSound ? SFX_EVENTS.RESULT_PERFECT : SFX_EVENTS.RESULT_GOOD);
  }

  // 平均回答時間の表示（2026-08-09新設）。称号判定に渡したのと同じachievementInputの
  // averageResponseMsをそのまま使う（称号判定と画面表示の値が絶対にずれないようにするため）。
  if (resultElements.averageTime) {
    const formattedAverageResponseTime = formatResponseSeconds(achievementInput.averageResponseMs);
    resultElements.averageTime.hidden = formattedAverageResponseTime === null;
    if (formattedAverageResponseTime !== null) {
      resultElements.averageTime.textContent = `平均回答時間 ${formattedAverageResponseTime}`;
    }
  }

  // メロディアスまでの進捗（全曲モードのときだけ）。
  if (resultElements.speedProgressContainer) {
    const isCleanClear =
      achievementInput.correctCount > 0 && achievementInput.wrongCount === 0 && achievementInput.completed;
    const speedProgress = describeSpeedProgressForPlay({
      modeId: "randomPlayback",
      isAllSongsMode: categoryFilterValue === "all",
      isCleanClear,
      averageResponseMs: achievementInput.averageResponseMs,
    });
    resultElements.speedProgressContainer.innerHTML = "";
    const speedProgressBlock = buildSpeedProgressResultBlock(
      speedProgress,
      getAchievementById("melody_ace")?.name ?? "メロディアス"
    );
    if (speedProgressBlock) resultElements.speedProgressContainer.appendChild(speedProgressBlock);
  }

  // 【2026-08-08新設】統一プレイ履歴（js/playHistory.js）への保存。自己ベスト・称号とは
  // 別の保存先のため、この保存に失敗しても上のjs/randomPlaybackScore.jsへの自己ベスト保存・
  // 称号判定には一切影響しない。
  // 【2026-08-09修正】averageResponseMsを称号判定と同じachievementInputの値にした
  // （以前はnull固定で保存されており、プレイ履歴に平均回答時間が一切表示されないバグだった）。
  savePlayHistoryEntry({
    playedAt: Date.now(),
    modeId: "randomPlayback",
    modeLabel: "ランダム再生クイズ",
    questionCount: stats.perQuestionResults.length,
    isAllSongsMode: categoryFilterValue === "all",
    correctCount: stats.correctCount,
    wrongCount: stats.missCount,
    skippedCount: stats.skippedCount ?? 0,
    score: null,
    averageResponseMs: achievementInput.averageResponseMs,
    completed: !stats.runFailed,
    details: {
      // rule は内部値（normal固定）のため履歴には残さない（履歴詳細に「ルール」行を出さない）。
      totalElapsedMs: stats.totalElapsedMs,
      isNewRecord,
    },
  });

  if (previousBest !== null) {
    resultElements.bestTime.hidden = false;
    resultElements.bestTime.textContent = isNewRecord
      ? `自己ベストを更新しました（前回: ${formatSeconds(previousBest)}秒）`
      : `自己ベスト: ${formatSeconds(previousBest)}秒`;
  } else if (!stats.runFailed && !usedSkipOrReveal) {
    resultElements.bestTime.hidden = false;
    resultElements.bestTime.textContent = "はじめての記録です";
  } else {
    // 失敗した回、またはスキップ／答えを見るを使った回（自己ベストを保存していない）は「はじめての記録」と
    // 誤解させないよう表示しない。
    resultElements.bestTime.hidden = true;
  }
}
