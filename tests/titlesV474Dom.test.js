// v474 titles の画面の部品の恒久テスト（DOM を使う。tests.html で流す）。
//   ・一瞬チャレンジの称号の一覧に「5つの称号の目的の違い」の説明（js/achievementList.js の buildModeTitleList）
//   ・タイムアタック・ランダム再生の結果から、実際に出題された曲の id を判定に渡す（js/timeAttackScreen.js の buildAchievementResultInput）
//   ・一瞬マスターの挑戦のプリセットの値が、一瞬チャレンジの設定画面に本当にある（index.html）
import { buildModeTitleList } from "../js/achievementList.js";
import { buildAchievementResultInput } from "../js/timeAttackScreen.js";
import { normalizeQuizClearResult, evaluateDirectAchievements } from "../js/achievementEvaluation.js";
import { buildTitleChallengePreset, MODE_TITLE_GROUP_NOTES } from "../js/titleChallenge.js";
import { listQuizCatalogSongIds } from "../js/quiz.js";
import { ACHIEVEMENTS } from "../js/achievementDefinitions.js";
import { assertEqual } from "./test-utils.js";

function snapshotOf(unlockedIds) {
  const set = new Set(unlockedIds);
  return ACHIEVEMENTS.map((achievement) => ({
    id: achievement.id,
    name: achievement.name,
    category: achievement.category,
    iconKey: achievement.iconKey,
    conditionText: achievement.conditionText,
    challengeConditions: achievement.challengeConditions ?? null,
    rewardNote: achievement.rewardNote,
    isUnlocked: set.has(achievement.id),
    unlockedAt: set.has(achievement.id) ? "2026-08-30T03:00:00.000Z" : null,
    compositeProgress: null,
  }));
}

// タイムアタック・ランダム再生の1回の生データ（getCurrentTimeAttackStats の形。1問ずつ songId を持つ）
function statsOf(songIds) {
  return {
    runFailed: false,
    perQuestionResults: songIds.map((songId, index) => ({ questionNumber: index + 1, songId, isCorrect: true, missCountThisQuestion: 0, elapsedMs: 1200, resolution: null })),
  };
}

export function runTitlesV474DomTests() {
  // ===== §2 一瞬チャレンジの称号の一覧：段階と別の挑戦の違い =====
  {
    const host = document.createElement("div");
    host.appendChild(buildModeTitleList("instantChallenge", snapshotOf([])));
    const note = host.querySelector(".mode-title-group-note");
    assertEqual(note?.textContent, MODE_TITLE_GROUP_NOTES.instantChallenge, "§2 一瞬チャレンジの称号の一覧に、5つの称号の目的の違いを1つ出す");
    assertEqual(host.querySelectorAll(".mode-title-group-note").length, 1, "§2 説明は1つだけ");
    const masterCard = host.querySelector('.mode-title-grid [data-achievement-id="instant_master"]');
    assertEqual(masterCard?.textContent.includes("「もう一度聞く」0回"), true, "§1 一瞬マスターのカードに「もう一度聞く」0回と書く");
    assertEqual(host.querySelector('.mode-title-grid [data-achievement-id="instant_flash_answer"]')?.textContent.includes("別の挑戦"), true, "§2 即聞即答のカードに「別の挑戦」と書く");
    const introHost = document.createElement("div");
    introHost.appendChild(buildModeTitleList("intro", snapshotOf([])));
    assertEqual(introHost.querySelector(".mode-title-group-note"), null, "§2 ほかのゲームの称号の一覧は今までどおり（説明を足さない）");
  }

  // ===== §3 タイムアタック・ランダム再生：実際に出題された曲の id で全曲を確かめる =====
  {
    const catalog = listQuizCatalogSongIds();
    const all = normalizeQuizClearResult(buildAchievementResultInput(statsOf(catalog), "timeAttack", "all", "all"));
    assertEqual(evaluateDirectAchievements(all).includes("no_miss_master"), true, "§3 タイムアタック：アプリの全曲が1回ずつ出てノーミス → イントロマスター");
    const duplicated = [...catalog.slice(0, -1), catalog[0]]; // 最後の曲が出ず、最初の曲が2回（問題数は全曲の数と同じ）
    const dupResult = normalizeQuizClearResult(buildAchievementResultInput(statsOf(duplicated), "timeAttack", "all", "all"));
    assertEqual(dupResult.totalQuestions, catalog.length, "§3 重複の回も問題数は全曲の数と同じ");
    assertEqual(evaluateDirectAchievements(dupResult).includes("no_miss_master"), false, "§12 タイムアタック：1曲が2回・1曲が未出題 → イントロマスターは取れない");
    const shuffleDup = normalizeQuizClearResult(buildAchievementResultInput(statsOf(duplicated), "randomPlayback", "all", "all"));
    assertEqual(evaluateDirectAchievements(shuffleDup).includes("full_chorus_master"), false, "§12 ランダム再生：1曲が2回・1曲が未出題 → シャッフルマスターは取れない");
    const shuffleAll = normalizeQuizClearResult(buildAchievementResultInput(statsOf(catalog), "randomPlayback", "all", "all"));
    assertEqual(evaluateDirectAchievements(shuffleAll).includes("full_chorus_master"), true, "§3 ランダム再生：アプリの全曲が1回ずつ出てノーミス → シャッフルマスター");
  }

  // ===== §5 一瞬マスターの挑戦のプリセットの値が、設定画面に本当にある（テストのページには本物の画面が無いので HTML を読む） =====
  return fetch("./index.html")
    .then((response) => response.text())
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const preset = buildTitleChallengePreset("instant_master", "instantChallenge");
      Object.entries(preset.fields).forEach(([name, value]) => {
        const radio = doc.querySelector(`input[type="radio"][name="${name}"][value="${value}"]`);
        assertEqual(Boolean(radio), true, `§5 一瞬マスターの自動選択：${name}=${value} のボタンが一瞬チャレンジの設定画面にある`);
      });
    });
}
