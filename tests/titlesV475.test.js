// v475 titles（本人の依頼 2027-01-02 §2）の恒久テスト。DOM・localStorage を使わない。
// node でも動く（C:\EqualLove-ai-lab\v475\titles\scripts\run_node_tests.mjs）。tests.html にも登録している。
//
// 確かめること：
//   ・一瞬マスターを一瞬チャレンジの「最高の目標」として見せる決まり（MODE_TITLE_TOP_GOALS）。新しい id を作らない・
//     ［称号 n/m］の数が変わらない（二重に数えない）・ほかのゲームには付けない
//   ・v474 の一瞬エース・一瞬マスター・即聞即答の条件がそのまま（判定のコードは変えていない）
//   ・聞き直したあとの小さな状態表示の文（describeReplayChallengeStatus）：一瞬マスターに挑戦中で1回以上聞き直した回だけ。
//     ふだんのプレイ・ほかの称号への挑戦・練習の入口・取得済みでは出さない
import {
  MODE_TITLE_GROUPS,
  MODE_TITLE_TOP_GOALS,
  getModeTitleTopGoal,
  findTopGoalLabel,
  getModeTitleIds,
  countModeTitles,
  isReplayStatusChallenge,
  describeReplayChallengeStatus,
} from "../js/titleChallenge.js";
import {
  getInstantChallengeTitleCondition,
  evaluateInstantChallengeAchievements,
} from "../js/achievementEvaluation.js";
import { ACHIEVEMENTS } from "../js/achievementDefinitions.js";
import { assertEqual } from "./test-utils.js";

const MASTER_CHALLENGE = { achievementId: "instant_master", groupKey: "instantChallenge" };

export function runTitlesV475Tests() {
  // ===== §2 最高の目標：一瞬マスター（新しい id を作らない・数を変えない） =====
  {
    const goal = getModeTitleTopGoal("instantChallenge");
    assertEqual(goal?.id, "instant_master", "§2 一瞬チャレンジの最高の目標は一瞬マスター");
    assertEqual(goal?.label.includes("最高の目標"), true, "§2 札の文に「最高の目標」と書く");
    Object.entries(MODE_TITLE_TOP_GOALS).forEach(([groupKey, topGoal]) => {
      assertEqual(ACHIEVEMENTS.some((achievement) => achievement.id === topGoal.id), true, `§2 ${groupKey} の最高の目標の id は、今ある称号の id（新しい id を作らない）`);
      assertEqual(getModeTitleIds(groupKey).includes(topGoal.id), true, `§2 ${groupKey} の最高の目標は、そのゲームの称号の一覧にもともとある`);
    });
    Object.keys(MODE_TITLE_GROUPS)
      .filter((key) => key !== "instantChallenge")
      .forEach((key) => assertEqual(getModeTitleTopGoal(key), null, `§2 ${key} には最高の目標の札を付けない（今までどおり）`));
    assertEqual(findTopGoalLabel("instant_master"), goal?.label, "§2 全称号一覧のマスター称号の欄でも、一瞬マスターに同じ札");
    ["instant_ace", "instant_flash_answer", "no_miss_master", "outro_master", "song_master", "full_chorus_master", "equal_love_master"].forEach((id) =>
      assertEqual(findTopGoalLabel(id), null, `§2 ${id} には札を付けない`)
    );
    // ［称号 n/m］の数：v474 と同じ 5 つ（ビギナー・チャレンジャー・エース・マスター・即聞即答）。二重に数えない
    assertEqual(
      getModeTitleIds("instantChallenge").join(","),
      "instant_beginner,instant_challenger,instant_ace,instant_master,instant_flash_answer",
      "§2 一瞬チャレンジの称号は v474 と同じ5つ・同じ順"
    );
    assertEqual(countModeTitles("instantChallenge", new Set()).total, 5, "§2 ［称号 n/m］の m は 5 のまま");
    assertEqual(countModeTitles("instantChallenge", new Set(["instant_master"])).unlocked, 1, "§2 一瞬マスターだけ取得 → n は 1（二重に数えない）");
    assertEqual(
      countModeTitles("instantChallenge", new Set(["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"])).unlocked,
      5,
      "§2 全部取得 → 5 / 5"
    );
    assertEqual(new Set(ACHIEVEMENTS.map((achievement) => achievement.id)).size, ACHIEVEMENTS.length, "§2 称号の id に重複が無い");
  }

  // ===== v474 の条件がそのまま（判定のコードは変えない） =====
  {
    const master = getInstantChallengeTitleCondition("instant_master");
    const ace = getInstantChallengeTitleCondition("instant_ace");
    const flash = getInstantChallengeTitleCondition("instant_flash_answer");
    assertEqual(
      JSON.stringify(master),
      JSON.stringify({ id: "instant_master", maxPlayDurationSec: 0.5, minAnswerPoolRank: 10, answerPoolValues: ["10"], minQuestionCount: 10, requiresFullCatalog: true, requiresFullSearchPool: false, maxRestartCount: 0, requiresNoReplay: true }),
      "一瞬マスターの条件は v474 のまま（0.5秒・固定10択・10問以上・全曲・やり直し0回・聞き直し0回）"
    );
    const { id: _aceId, requiresNoReplay: aceNoReplay, ...aceRest } = ace;
    const { id: _masterId, requiresNoReplay: masterNoReplay, ...masterRest } = master;
    assertEqual(JSON.stringify(aceRest), JSON.stringify(masterRest), "一瞬エースとの違いは聞き直しだけ（v474 のまま）");
    assertEqual([aceNoReplay, masterNoReplay].join(","), "false,true", "一瞬エースは聞き直してよい・一瞬マスターは聞き直し0回");
    assertEqual(flash.requiresFullSearchPool && flash.requiresNoReplay && flash.maxPlayDurationSec === 0.5 && flash.minQuestionCount === 10, true, "即聞即答の条件は v474 のまま");

    const run = (extra) => ({
      playDurationValue: "0.5",
      answerPoolSizeValue: "10",
      questionCountValue: "10",
      isCleared: true,
      categoryFilterValue: "all",
      playableSongCount: 84,
      catalogSongCount: 84,
      restartCount: 0,
      noReplayUsed: true,
      ...extra,
    });
    assertEqual(evaluateInstantChallengeAchievements(run()).includes("instant_master"), true, "全問正解・聞き直し0・やり直し0 → 一瞬マスター（v474 のまま）");
    const replayed = evaluateInstantChallengeAchievements(run({ noReplayUsed: false }));
    assertEqual([replayed.includes("instant_master"), replayed.includes("instant_ace")].join(","), "false,true", "聞き直し1回 → 一瞬マスターは取れず、一瞬エースは取れる（v474 のまま）");
  }

  // ===== §3 聞き直したあとの小さな状態表示の文 =====
  {
    const base = { replayCount: 1, practiceModeId: null, isUnlocked: false };
    assertEqual(isReplayStatusChallenge(MASTER_CHALLENGE), true, "§3 一瞬マスターへの挑戦は状態表示の対象");
    assertEqual(describeReplayChallengeStatus(base, MASTER_CHALLENGE), "この回は一瞬マスター対象外", "§3 一瞬マスターに挑戦中で1回聞き直した → 「この回は一瞬マスター対象外」");
    assertEqual(describeReplayChallengeStatus({ ...base, replayCount: 3 }, MASTER_CHALLENGE), "この回は一瞬マスター対象外", "§3 何回聞き直しても同じ1行（増えない）");
    assertEqual(describeReplayChallengeStatus({ ...base, replayCount: 0 }, MASTER_CHALLENGE), null, "§3 聞き直していない間は何も出さない");
    assertEqual(describeReplayChallengeStatus(base, null), null, "§3 ふだんのプレイ（挑戦していない回）は何も出さない");
    assertEqual(isReplayStatusChallenge(null), false, "§3 ふだんのプレイは対象外（取得済みかも読みに行かない）");
    // 【v475b titles・本人の依頼 2027-01-02 §4】即聞即答（聞き直し0回が条件）に挑戦中も、聞き直したら出すことにした（tests/titlesV475b.test.js）。
    // 聞き直しで外れない3つ（ビギナー・チャレンジャー・エース）は、聞き直しでは今までどおり出さない
    ["instant_beginner", "instant_challenger", "instant_ace"].forEach((id) =>
      assertEqual(describeReplayChallengeStatus(base, { achievementId: id, groupKey: "instantChallenge" }), null, `§3 ${id} に挑戦中は、聞き直しでは出さない（聞き直しで外れない称号）`)
    );
    assertEqual(describeReplayChallengeStatus(base, { achievementId: "instant_master", groupKey: "intro" }), null, "§3 ほかのゲームのまとまりでは出さない");
    assertEqual(describeReplayChallengeStatus({ ...base, practiceModeId: "weakSongsInstant" }, MASTER_CHALLENGE), null, "§3 苦手曲の一瞬（練習・判定しない）では出さない");
    assertEqual(describeReplayChallengeStatus({ ...base, practiceModeId: "customQuizInstant" }, MASTER_CHALLENGE), null, "§3 オリジナル問題の一瞬では出さない");
    assertEqual(describeReplayChallengeStatus({ ...base, isUnlocked: true }, MASTER_CHALLENGE), null, "§3 一瞬マスターを取得済みなら出さない");
    assertEqual(describeReplayChallengeStatus(null, MASTER_CHALLENGE), null, "§3 材料が無いときは出さない");
  }
}
