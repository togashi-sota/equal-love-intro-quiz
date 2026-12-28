// v472 titles の画面の部品の恒久テスト（DOM を使う。tests.html で流す）。
//   ・そのゲームの称号だけの一覧（js/achievementList.js の buildModeTitleList）：取得数・次の目標・［この称号に挑戦する］・全称号への入口
//   ・全称号一覧のカードの［挑戦する］（未取得で、1回のゲームで挑戦できる称号だけ）
//   ・［この称号に挑戦する］の設定の入れ方（js/titleGuide.js の applyTitleChallengePreset）
//   ・結果画面の同時獲得（js/achievementDisplay.js）
import { buildModeTitleList, buildGrowthBadgeCard, appendTitleChallengeButton, buildAchievementCard } from "../js/achievementList.js";
import { applyTitleChallengePreset } from "../js/titleGuide.js";
import { renderAchievementUnlockEvents, clearAchievementUnlockEvents } from "../js/achievementDisplay.js";
import { ACHIEVEMENTS } from "../js/achievementDefinitions.js";
import { assertEqual } from "./test-utils.js";

// 称号一覧のスナップショット（js/achievementProgress.js の getAchievementListSnapshot と同じ形）を、取得済みの id から作る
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

export function runTitlesV472DomTests() {
  // ===== そのゲームの称号だけの一覧 =====
  {
    const host = document.createElement("div");
    host.appendChild(buildModeTitleList("instantChallenge", snapshotOf(["instant_beginner", "instant_challenger"])));
    assertEqual(host.querySelector(".mode-title-summary")?.textContent.includes("2 / 5 取得"), true, "§6 一瞬チャレンジの称号：2 / 5 取得（数は称号データから）");
    assertEqual(host.querySelectorAll(".mode-title-grid .achievement-card").length, 5, "§6 一瞬チャレンジの称号のカードは5枚（ほかのゲームの称号は出さない）");
    assertEqual(host.querySelector(".mode-title-next-goal-label")?.textContent, "次の目標：一瞬エース", "§8 次の目標：一瞬エース");
    assertEqual(
      host.querySelector('.mode-title-next-goal [data-challenge-achievement="instant_ace"]')?.dataset.challengeGroup,
      "instantChallenge",
      "§7 次の目標に［この称号に挑戦する］"
    );
    assertEqual(
      host.querySelector('.mode-title-grid [data-achievement-id="instant_beginner"] [data-challenge-achievement]'),
      null,
      "§7 取得済みの称号には挑戦ボタンを出さない"
    );
    assertEqual(host.querySelector("[data-title-list-show-all]") !== null, true, "§6 全称号一覧への入口を残す");
  }
  {
    const host = document.createElement("div");
    const ids = ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"];
    host.appendChild(buildModeTitleList("instantChallenge", snapshotOf(ids)));
    assertEqual(host.querySelector(".mode-title-next-goal"), null, "§8 すべて取得済みなら次の目標を出さない");
    assertEqual(host.querySelector(".mode-title-all-done") !== null, true, "§8 すべて取得済みの一言");
    assertEqual(host.querySelectorAll("[data-challenge-achievement]").length, 0, "§8 すべて取得済みなら挑戦ボタンも無い");
  }

  // ===== 全称号一覧のカード =====
  {
    const entry = snapshotOf([]).find((item) => item.id === "lyric_challenger");
    const card = buildGrowthBadgeCard(entry, "10問");
    const button = card.querySelector("[data-challenge-achievement]");
    assertEqual(button?.dataset.challengeGroup, "lyricsQuiz", "§7 全称号一覧のリリックチャレンジャーに［挑戦する］（歌詞クイズへ）");
    assertEqual(button?.classList.contains("title-challenge-button--compact"), true, "§8 小さいカードには短い［挑戦する］");
    const composite = snapshotOf([]).find((item) => item.id === "equal_love_master");
    const compositeCard = buildAchievementCard({ ...composite, compositeProgress: { achievedCount: 0, requiredCount: 4, items: [] } });
    assertEqual(appendTitleChallengeButton(compositeCard, composite, "intro"), null, "§7 ＝LOVEマスター（積み重ね）には挑戦ボタンを付けない");
  }

  // ===== 設定の入れ方 =====
  {
    const host = document.createElement("div");
    host.innerHTML = `
      <input type="radio" name="t472-count" value="5" checked><input type="radio" name="t472-count" value="10">
      <details data-setup-details><input type="radio" name="t472-pool" value="4" checked><input type="radio" name="t472-pool" value="10"></details>`;
    document.body.appendChild(host);
    const changes = [];
    host.addEventListener("change", (event) => changes.push(`${event.target.name}=${event.target.value}`));
    const count = applyTitleChallengePreset({ fields: { "t472-count": "10", "t472-pool": "10", "t472-missing": "x" } });
    assertEqual(count, 2, "§7 プリセットの値を入れる（無いラジオは静かに飛ばす）");
    assertEqual(changes, ["t472-count=10", "t472-pool=10"], "§7 入れたラジオには change を送る（前回の設定の記憶・見出しも同じ仕組みで更新）");
    assertEqual(host.querySelector("details").open, true, "§7 ［詳細設定］の中を変えたら、［詳細設定］を開いて見えるようにする");
    assertEqual(applyTitleChallengePreset({ fields: { "t472-count": "10" } }), 0, "§7 もう選ばれている値なら何も送らない");
    host.remove();
  }
  // ===== 結果画面の同時獲得 =====
  {
    const chipContainer = document.createElement("div");
    const achievementListLinkElement = document.createElement("button");
    renderAchievementUnlockEvents(["instant_ace", "instant_challenger", "instant_beginner"], { chipContainer, achievementListLinkElement });
    assertEqual(chipContainer.querySelector(".achievement-event-summary")?.textContent, "新しい称号を3つ同時に獲得！", "§9 同時に何個取れたかを1行で出す");
    assertEqual(
      chipContainer.querySelector('[data-achievement-id="instant_ace"] .achievement-event-caption')?.textContent,
      "新しい称号を獲得！",
      "§9 1つ目（上位の一瞬エース）は「新しい称号を獲得！」"
    );
    clearAchievementUnlockEvents({ chipContainer, achievementListLinkElement });
    renderAchievementUnlockEvents(["intro_beginner"], { chipContainer, achievementListLinkElement });
    assertEqual(chipContainer.querySelector(".achievement-event-summary"), null, "§9 1つだけのときは、同時獲得の行を出さない（今までどおり）");
    clearAchievementUnlockEvents({ chipContainer, achievementListLinkElement });
  }
}
