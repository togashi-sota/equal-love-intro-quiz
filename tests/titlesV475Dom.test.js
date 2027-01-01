// v475 titles の画面の部品の恒久テスト（DOM を使う。tests.html で流す）。
//   ・一瞬チャレンジの称号の一覧（［称号 n/m］から開く）で、一瞬マスターのカードに「最高の目標」の札（1枚だけ・数は変えない）
//   ・全称号一覧：マスター称号の欄の一瞬マスターに同じ札／ステップアップの一瞬チャレンジ系の行の下に1行（カードは置かない）
//   ・一瞬チャレンジの問題画面に、聞き直したあとの小さな状態表示の入れ物がある（最初は隠れている・上の行の中）
import { buildModeTitleList, buildGrowthSection, buildMasterPathSection } from "../js/achievementList.js";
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

export function runTitlesV475DomTests() {
  // ===== 一瞬チャレンジの称号の一覧 =====
  {
    const host = document.createElement("div");
    host.appendChild(buildModeTitleList("instantChallenge", snapshotOf([])));
    const badges = host.querySelectorAll(".title-top-goal-badge");
    assertEqual(badges.length, 1, "§2 一瞬の称号の一覧で、最高の目標の札は1つだけ");
    assertEqual(badges[0]?.closest("[data-achievement-id]")?.dataset.achievementId, "instant_master", "§2 札は一瞬マスターのカードに付く");
    assertEqual(host.querySelectorAll('[data-achievement-id="instant_master"]').length, 1, "§2 一瞬マスターのカードは1枚だけ（二重に並べない）");
    assertEqual(host.querySelectorAll(".mode-title-grid [data-achievement-id]").length, 5, "§2 カードは5枚のまま");
    assertEqual(host.querySelector(".mode-title-summary")?.textContent, "⚡ 0 / 5 取得", "§2 取得数の表示は 0 / 5 のまま");
    const card = host.querySelector('[data-achievement-id="instant_master"]');
    assertEqual(card.classList.contains("is-top-goal"), true, "§2 一瞬マスターのカードに最高の目標の枠");
    assertEqual(card.querySelector(".achievement-card-header")?.nextElementSibling?.classList.contains("title-top-goal-badge"), true, "§2 札は称号名のすぐ下");
    assertEqual(Boolean(card.querySelector("[data-challenge-achievement='instant_master']")), true, "§2 ［この称号に挑戦する］は今までどおり付く");
  }
  {
    const host = document.createElement("div");
    host.appendChild(buildModeTitleList("instantChallenge", snapshotOf(["instant_master"])));
    const card = host.querySelector('[data-achievement-id="instant_master"]');
    assertEqual(host.querySelector(".mode-title-summary")?.textContent, "⚡ 1 / 5 取得", "§2 一瞬マスターだけ取得 → 1 / 5（二重に数えない）");
    assertEqual(Boolean(card.querySelector(".title-top-goal-badge")), true, "§2 取得済みでも札は付く");
    assertEqual(card.querySelector(".achievement-card-status")?.textContent, "2026/8/30 獲得", "§2 取得日の表示は今までどおり");
  }
  {
    const host = document.createElement("div");
    host.appendChild(buildModeTitleList("intro", snapshotOf([])));
    assertEqual(host.querySelector(".title-top-goal-badge"), null, "§2 ほかのゲームの一覧には札を付けない");
  }

  // ===== 全称号一覧 =====
  {
    const snapshot = snapshotOf([]);
    const growth = buildGrowthSection(snapshot.filter((entry) => ["intro_beginner", "intro_challenger", "intro_ace", "outro_beginner", "outro_challenger", "outro_ace", "shuffle_beginner", "shuffle_challenger", "shuffle_ace", "lyric_beginner", "lyric_challenger", "lyric_ace", "instant_beginner", "instant_challenger", "instant_ace"].includes(entry.id)));
    const lines = growth.querySelectorAll(".growth-series-top-goal");
    assertEqual(lines.length, 1, "§2 ステップアップの中の最高の目標の案内は1行だけ（一瞬チャレンジ系）");
    assertEqual(lines[0]?.textContent.includes("一瞬マスター"), true, "§2 案内の行に一瞬マスターの名前");
    assertEqual(growth.querySelector('[data-achievement-id="instant_master"]'), null, "§2 ステップアップには一瞬マスターのカードを置かない（二重に並べない）");
    const master = buildMasterPathSection(snapshot.filter((entry) => ["no_miss_master", "outro_master", "full_chorus_master", "song_master", "instant_master", "equal_love_master"].includes(entry.id)));
    const masterBadges = master.querySelectorAll(".title-top-goal-badge");
    assertEqual(masterBadges.length, 1, "§2 マスター称号の欄の札は1つだけ");
    assertEqual(masterBadges[0]?.closest("[data-achievement-id]")?.dataset.achievementId, "instant_master", "§2 マスター称号の欄でも、札は一瞬マスターに付く");
  }

  // ===== 問題画面の状態表示の入れ物（テストのページには本物の画面が無いので HTML を読む） =====
  return fetch("./index.html")
    .then((response) => response.text())
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const status = doc.getElementById("instant-challenge-title-status");
      assertEqual(Boolean(status), true, "§3 一瞬チャレンジの問題画面に状態表示の入れ物がある");
      assertEqual(status?.hasAttribute("hidden"), true, "§3 最初は隠れている（ふだんのプレイでは出さない）");
      assertEqual(status?.parentElement?.classList.contains("quiz-header-row"), true, "§3 入れ物は上の行（［設定に戻る］の行）の中");
      assertEqual(status?.closest("section")?.id, "instant-challenge-question-screen", "§3 一瞬チャレンジの問題画面だけ");
      assertEqual(status?.getAttribute("role"), "status", "§3 読み上げでも知らせる（role=status）");
    });
}
