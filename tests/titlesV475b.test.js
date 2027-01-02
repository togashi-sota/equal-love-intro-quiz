// v475b titles（本人の依頼 2027-01-02 §4）の恒久テスト。DOM・localStorage を使わない。
// node でも動く（C:\EqualLove-ai-lab\v475b\titles\scripts\run_node_tests.mjs）。tests.html にも登録している。
//
// 確かめること：
//   ・途中の［やり直す］で条件を外れたときも「この回は○○対象外」を出す（一瞬エース・一瞬マスター）
//   ・即聞即答に挑戦中は「もう一度聞く」で外れたときに出す（やり直しは即聞即答の条件に無いので出さない）
//   ・表示と判定が必ず一致する：称号ごとに、その称号の条件を満たす回を作り、聞き直し・やり直しの回数を変えて
//     「表示が出る ⇔ 判定（evaluateInstantChallengeAchievements）でその称号が取れない」を全部の組み合わせで比べる
//   ・ふだんのプレイ・外れない称号・練習の入口・取得済み・材料が欠けたときは出さない
//   ・条件の表は v474 のまま（判定のコードは変えていない）
import {
  isReplayStatusChallenge,
  describeReplayChallengeStatus,
  listInPlayChallengeShortfalls,
} from "../js/titleChallenge.js";
import {
  INSTANT_CHALLENGE_TITLE_CONDITIONS,
  evaluateInstantChallengeAchievements,
} from "../js/achievementEvaluation.js";
import { assertEqual } from "./test-utils.js";

const challengeOf = (id) => ({ achievementId: id, groupKey: "instantChallenge" });
const CATALOG = 84; // 曲数そのものは判定に関係しない（playable >= catalog かだけを見る）

// その称号の条件を（聞き直し・やり直し以外は）満たす回。一瞬系の4つは 0.5秒・10択・10問・全曲、即聞即答は 0.5秒・全曲検索・10問
function perfectRunFor(id) {
  const base = {
    playDurationValue: "0.5",
    questionCountValue: "10",
    isCleared: true,
    categoryFilterValue: "all",
    playableSongCount: CATALOG,
    catalogSongCount: CATALOG,
  };
  return id === "instant_flash_answer" ? { ...base, answerPoolSizeValue: "all" } : { ...base, answerPoolSizeValue: "10" };
}

export function runTitlesV475bTests() {
  // ===== 条件の表は v474 のまま（やり直し・聞き直しの項目） =====
  {
    const summary = INSTANT_CHALLENGE_TITLE_CONDITIONS.map((c) => `${c.id}:${c.maxRestartCount}:${c.requiresNoReplay}`).join(",");
    assertEqual(
      summary,
      "instant_beginner:null:false,instant_challenger:null:false,instant_ace:0:false,instant_master:0:true,instant_flash_answer:null:true",
      "§4 条件の表（やり直しの上限・聞き直し0回）は v474 のまま"
    );
  }

  // ===== 表示と判定が必ず一致する（全部の組み合わせ） =====
  {
    let compared = 0;
    let mismatches = 0;
    INSTANT_CHALLENGE_TITLE_CONDITIONS.forEach(({ id }) => {
      [0, 1, 3].forEach((replayCount) => {
        [0, 1, 2].forEach((restartCount) => {
          const earned = evaluateInstantChallengeAchievements({
            ...perfectRunFor(id),
            noReplayUsed: replayCount === 0,
            restartCount,
          }).includes(id);
          const text = describeReplayChallengeStatus({ replayCount, restartCount, practiceModeId: null, isUnlocked: false }, challengeOf(id));
          compared += 1;
          if (Boolean(text) === earned) {
            mismatches += 1;
            console.log(`不一致：${id} 聞き直し${replayCount} やり直し${restartCount} 表示=${text} 判定=${earned}`);
          }
        });
      });
    });
    assertEqual(compared, 45, "§4 5称号 × 聞き直し3通り × やり直し3通り = 45 通りを比べた");
    assertEqual(mismatches, 0, "§4 表示が出る ⇔ 判定でその称号が取れない（45 通りすべて一致）");
  }

  // ===== やり直しで外れた（一瞬マスター・一瞬エース） =====
  {
    const base = { replayCount: 0, restartCount: 1, practiceModeId: null, isUnlocked: false };
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_master")), "この回は一瞬マスター対象外", "§4 一瞬マスターに挑戦中に［やり直す］→「この回は一瞬マスター対象外」");
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_ace")), "この回は一瞬エース対象外", "§4 一瞬エースに挑戦中に［やり直す］→「この回は一瞬エース対象外」");
    assertEqual(describeReplayChallengeStatus({ ...base, restartCount: 4 }, challengeOf("instant_master")), "この回は一瞬マスター対象外", "§4 何回やり直しても同じ1行");
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_flash_answer")), null, "§4 即聞即答はやり直しを問わない → 出さない");
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_beginner")), null, "§4 一瞬ビギナーは出さない");
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_challenger")), null, "§4 一瞬チャレンジャーは出さない");
    assertEqual(listInPlayChallengeShortfalls(base, challengeOf("instant_master")).join(","), "restart", "§4 理由の鍵は判定と同じ restart");
    assertEqual(
      listInPlayChallengeShortfalls({ ...base, replayCount: 2 }, challengeOf("instant_master")).join(","),
      "restart,replay",
      "§4 両方使ったら restart と replay（文は同じ1行）"
    );
  }

  // ===== 即聞即答：聞き直しで外れた =====
  {
    const base = { replayCount: 1, restartCount: 0, practiceModeId: null, isUnlocked: false };
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_flash_answer")), "この回は即聞即答対象外", "§4 即聞即答に挑戦中に「もう一度聞く」→「この回は即聞即答対象外」");
    assertEqual(describeReplayChallengeStatus({ ...base, replayCount: 0 }, challengeOf("instant_flash_answer")), null, "§4 即聞即答で聞き直していない間は出さない");
    assertEqual(describeReplayChallengeStatus(base, challengeOf("instant_ace")), null, "§4 一瞬エースは聞き直してよい → 出さない（v474 の条件のまま）");
    assertEqual(isReplayStatusChallenge(challengeOf("instant_flash_answer")), true, "§4 即聞即答への挑戦は状態表示の対象");
    assertEqual(isReplayStatusChallenge(challengeOf("instant_ace")), true, "§4 一瞬エースへの挑戦は状態表示の対象（やり直しで外れる）");
    assertEqual(isReplayStatusChallenge(challengeOf("instant_beginner")), false, "§4 一瞬ビギナーは対象外（途中の操作で外れない）");
    assertEqual(isReplayStatusChallenge(challengeOf("instant_challenger")), false, "§4 一瞬チャレンジャーは対象外");
  }

  // ===== 出さないとき =====
  {
    const out = { replayCount: 2, restartCount: 1, practiceModeId: null, isUnlocked: false };
    assertEqual(describeReplayChallengeStatus(out, null), null, "§4 ふだんのプレイ（挑戦していない回）は出さない");
    assertEqual(isReplayStatusChallenge(null), false, "§4 ふだんのプレイは対象外（取得済みかも読みに行かない）");
    assertEqual(describeReplayChallengeStatus(out, { achievementId: "instant_master", groupKey: "intro" }), null, "§4 ほかのゲームのまとまりでは出さない");
    assertEqual(describeReplayChallengeStatus(out, { achievementId: "no_miss_master", groupKey: "intro" }), null, "§4 ほかのゲームの称号では出さない");
    assertEqual(describeReplayChallengeStatus({ ...out, practiceModeId: "weakSongsInstant" }, challengeOf("instant_master")), null, "§4 苦手曲の一瞬では出さない");
    assertEqual(describeReplayChallengeStatus({ ...out, practiceModeId: "customQuizInstant" }, challengeOf("instant_flash_answer")), null, "§4 オリジナル問題の一瞬では出さない");
    assertEqual(describeReplayChallengeStatus({ ...out, isUnlocked: true }, challengeOf("instant_ace")), null, "§4 取得済みの称号では出さない");
    assertEqual(describeReplayChallengeStatus(null, challengeOf("instant_master")), null, "§4 材料が無いときは出さない");
    assertEqual(
      describeReplayChallengeStatus({ replayCount: 0, practiceModeId: null, isUnlocked: false }, challengeOf("instant_master")),
      null,
      "§4 やり直しの回数が分からないときは「外れた」と言わない（v475 の呼び方でも誤って出さない）"
    );
    assertEqual(
      describeReplayChallengeStatus({ replayCount: Number.NaN, restartCount: Number.NaN, practiceModeId: null, isUnlocked: false }, challengeOf("instant_master")),
      null,
      "§4 数が壊れているときも出さない"
    );
    assertEqual(
      describeReplayChallengeStatus({ replayCount: 0, restartCount: 0, practiceModeId: null, isUnlocked: false }, challengeOf("instant_master")),
      null,
      "§4 聞き直し・やり直しとも0回なら出さない"
    );
  }
}
