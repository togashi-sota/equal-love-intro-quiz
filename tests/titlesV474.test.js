// v474 titles（本人の依頼 2027-01-01 §1・§2・§3・§5・§12）の恒久テスト。DOM・localStorage を使わない。
// node でも動く（C:\EqualLove-ai-lab\v474\titles\scripts\run_node_tests.mjs）。tests.html にも登録している。
//
// 確かめること：
//   §1 一瞬マスター＝一瞬エースの条件＋「もう一度聞く」0回（案1）。全問正解／聞き直し1回／やり直し1回／全曲以外／音源不足／
//      出題数不足（9問）／途中終了／下位が未取得（同時に取れる）／旧条件で取得済み（取り消さない）／後付けしない
//   §2 即聞即答は「全曲検索で挑む別の挑戦」。出題範囲は問わず、出題範囲の全曲の音源がそろうことは条件。5つの違いの説明
//   §3 マスター系の「全曲」は、アプリの今の出題対象の全曲が1曲残らず出題されたかで確かめる（重複出題・音源不足・新曲85曲）。
//      歌詞クイズは1曲1問で、出題できる曲の集合で確かめる
//   §5 挑戦の導線：一瞬マスターの自動選択（0.5秒・10択・10問・全曲）と、始める前の「もう一度聞く 0回・やり直す 0回」の表示
import {
  normalizeQuizClearResult,
  evaluateDirectAchievements,
  evaluateInstantChallengeAchievements,
  listInstantChallengeShortfalls,
  getInstantChallengeTitleCondition,
  INSTANT_CHALLENGE_TITLE_CONDITIONS,
  INSTANT_SHORTFALL_TEXT,
  collectInstantChallengeBackfill,
  describeCatalogCoverage,
  hasFullCatalogCoverage,
  listQuizTitleShortfalls,
  QUIZ_SHORTFALL_TEXT,
} from "../js/achievementEvaluation.js";
import { mergeAchievementProgress, mergeBackfilledAchievements } from "../js/achievementProgress.js";
import { getAchievementById } from "../js/achievementDefinitions.js";
import {
  buildTitleChallengePreset,
  checkSettingsForTitle,
  summarizeTitleChallenge,
  describeInstantPlayRules,
  describeInstantChallengeOutcome,
  MODE_TITLE_GROUP_NOTES,
} from "../js/titleChallenge.js";
import { listQuizCatalogSongIds, countQuizCatalogSongs } from "../js/quiz.js";
import { buildLyricsQuizQuestions, filterQuizzableSongs } from "../js/lyricsQuizQuestionBuilder.js";
import { SONGS } from "../js/data/songs.js";
import { assertEqual } from "./test-utils.js";

const CATALOG = 84; // テストの中だけの「全曲」の曲数（判定は固定の数を使わず、渡された数で比べる）
const ORDER = ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"];

// 一瞬チャレンジの1回（既定：一瞬マスターの条件をすべて満たす回＝0.5秒・10択・10問・全曲・音源そろい・やり直し0回・聞き直し0回・全問正解）
function masterRun(overrides = {}) {
  return {
    playDurationValue: "0.5",
    answerPoolSizeValue: "10",
    questionCountValue: "10",
    isCleared: true,
    noReplayUsed: true,
    categoryFilterValue: "all",
    playableSongCount: CATALOG,
    catalogSongCount: CATALOG,
    restartCount: 0,
    ...overrides,
  };
}
const instant = (overrides) => evaluateInstantChallengeAchievements(masterRun(overrides));
// 判定を通さずに、一瞬マスター1つの足りない点だけを見る（結果画面・帯の理由と同じ関数）
const masterShortfalls = (overrides = {}) => {
  const run = masterRun(overrides);
  return listInstantChallengeShortfalls(getInstantChallengeTitleCondition("instant_master"), {
    ...run,
    questionCount: Number(run.questionCountValue),
    completed: overrides.completed ?? true,
  });
};

function stored(ids, at = "2026-08-30T03:00:00.000Z") {
  return { schemaVersion: 2, unlockedAchievementIds: ids, unlockedAtById: Object.fromEntries(ids.map((id) => [id, at])) };
}

const testSongIds = (count, prefix = "song") => Array.from({ length: count }, (_, index) => `${prefix}-${index + 1}`);

// 通常のゲームの全曲の1回（既定：イントロクイズ・全曲84曲が1回ずつ出て全問正解・平均1.5秒）
function fullRun(overrides = {}) {
  // null を渡したときは「材料が渡らない回」を試すので、既定の一覧に置き換えない
  const catalogSongIds = "catalogSongIds" in overrides ? overrides.catalogSongIds : testSongIds(CATALOG);
  const askedSongIds = "askedSongIds" in overrides ? overrides.askedSongIds : [...(catalogSongIds ?? testSongIds(CATALOG))];
  return normalizeQuizClearResult({
    modeId: "intro",
    questionCountValue: "all",
    categoryFilterValue: "all",
    correctCount: askedSongIds.length,
    wrongCount: 0,
    skippedCount: 0,
    completed: true,
    averageResponseMs: 1500,
    maxHintLevelByQuestion: null,
    answerPoolSizeValue: null,
    catalogSongCount: catalogSongIds ? catalogSongIds.length : null,
    ...overrides,
    catalogSongIds,
    askedSongIds,
  });
}

// 84問だが1曲が2回・1曲が未出題（本人の例）
function duplicatedAsked() {
  const ids = testSongIds(CATALOG);
  return [...ids.slice(0, CATALOG - 1), ids[0]]; // song-84 が出ず、song-1 が2回
}

const radios = (values) => (name) => values[name] ?? null;

export function runTitlesV474Tests() {
  // ===== §1 一瞬マスター（案1）の条件 =====
  {
    const master = getInstantChallengeTitleCondition("instant_master");
    const ace = getInstantChallengeTitleCondition("instant_ace");
    assertEqual(
      [master.maxPlayDurationSec, master.answerPoolValues, master.minQuestionCount, master.requiresFullCatalog, master.maxRestartCount, master.requiresNoReplay],
      [0.5, ["10"], 10, true, 0, true],
      "§1 一瞬マスターの条件：0.5秒・固定10択・10問以上・全曲（音源そろい）・やり直し0回・聞き直し0回"
    );
    // 一瞬エースとの違いは「もう一度聞く」0回だけ
    const differentKeys = Object.keys(master).filter((key) => key !== "id" && JSON.stringify(master[key]) !== JSON.stringify(ace[key]));
    assertEqual(differentKeys, ["requiresNoReplay"], "§1 一瞬マスターは、一瞬エースの条件に「もう一度聞く」0回を足しただけ");
    assertEqual(INSTANT_CHALLENGE_TITLE_CONDITIONS.map((condition) => condition.id), ORDER, "§1 称号の並び（ID）は変えていない");

    // 全問正解（聞き直し0・やり直し0・全曲）→ マスターと、条件を満たす下位が全部同時に
    assertEqual(instant(), ["instant_beginner", "instant_challenger", "instant_ace", "instant_master"], "§12 全問正解 → 一瞬マスターと、エース・チャレンジャー・ビギナーも同時に");
    assertEqual(masterShortfalls(), [], "§12 全問正解の回は、一瞬マスターの足りない点が0個");
    // 聞き直し1回
    assertEqual(instant({ noReplayUsed: false }), ["instant_beginner", "instant_challenger", "instant_ace"], "§12 聞き直し1回 → 一瞬マスターは取れない（エースまでは取れる）");
    assertEqual(masterShortfalls({ noReplayUsed: false }), ["replay"], "§12 聞き直し1回の理由は「もう一度聞くを使った」だけ");
    // やり直し1回
    assertEqual(instant({ restartCount: 1 }), ["instant_beginner", "instant_challenger"], "§12 やり直し1回 → 一瞬マスター・一瞬エースは取れない");
    assertEqual(masterShortfalls({ restartCount: 1 }), ["restart"], "§12 やり直し1回の理由は「［やり直す］を使った」だけ");
    assertEqual(masterShortfalls({ restartCount: 1, noReplayUsed: false }), ["restart", "replay"], "§12 両方使ったら、理由も両方出る");
    // 全曲以外
    assertEqual(instant({ categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }).includes("instant_master"), false, "§12 出題範囲が表題曲のみ → 一瞬マスターは取れない");
    assertEqual(masterShortfalls({ categoryFilterValue: "title-and-group", playableSongCount: 62, catalogSongCount: 62 }), ["category"], "§12 全曲以外の理由は「出題範囲が全曲ではない」");
    // 音源不足（全曲を選んだが端末の音源が1曲足りない）
    assertEqual(instant({ playableSongCount: CATALOG - 1 }).includes("instant_master"), false, "§12 全曲の音源が1曲足りない → 一瞬マスターは取れない");
    assertEqual(masterShortfalls({ playableSongCount: CATALOG - 1 }), ["catalogAudio"], "§12 音源不足の理由は「全曲の音源がそろっていない」");
    assertEqual(instant({ playableSongCount: null, catalogSongCount: null }).includes("instant_master"), false, "§12 音源の数が分からない（古い呼び出し）ときは、満たしたことにしない");
    // 新曲が増えて全曲が85曲：端末が84曲なら取れない・85曲なら取れる（固定の数を使わない）
    assertEqual(instant({ playableSongCount: 84, catalogSongCount: 85 }).includes("instant_master"), false, "§12 全曲が85曲に増えて端末が84曲 → 一瞬マスターは取れない");
    assertEqual(instant({ playableSongCount: 85, catalogSongCount: 85 }).includes("instant_master"), true, "§12 全曲が85曲で端末も85曲 → 一瞬マスターが取れる");
    // 出題数不足（9問）
    assertEqual(instant({ questionCountValue: "9" }), ["instant_beginner", "instant_challenger"], "§12 実際の出題が9問 → 一瞬マスター・エースは取れない（ビギナー・チャレンジャーは取れる）");
    assertEqual(masterShortfalls({ questionCountValue: "9" }), ["questionCount"], "§12 出題数不足の理由は「必要な問題数に達していない」");
    // 全曲検索（即聞即答の道）では一瞬マスターにならない
    assertEqual(masterShortfalls({ answerPoolSizeValue: "all" }), ["answerPoolExact"], "§12 全曲検索で挑むと、理由は「回答方式が10択ではない」");
    assertEqual(INSTANT_SHORTFALL_TEXT.answerPoolExact.includes("一瞬マスター") && INSTANT_SHORTFALL_TEXT.answerPoolExact.includes("即聞即答"), true, "§2 その理由の文に、全曲検索で挑むのは即聞即答と書く");
    // 途中終了：一瞬チャレンジは途中でやめると結果画面に行かず判定しない。判定の関数としては何も返さない・理由は「最後まで遊んでいない」
    assertEqual(instant({ isCleared: false }), [], "§12 途中終了（全問正解にならない回）→ 何も取れない");
    assertEqual(masterShortfalls({ isCleared: false, completed: false, questionCountValue: "4" }), ["notCompleted", "questionCount"], "§12 途中終了の理由は「最後まで遊んでいない」");
    // 不正解
    assertEqual(masterShortfalls({ isCleared: false }), ["notAllCorrect"], "§12 1問でも不正解なら「全問正解ではなかった」");
  }

  // ===== §1 上位を取ったら、条件を満たす未取得の下位も同時に（保存の関数で確かめる） =====
  {
    const { progress, newlyUnlockedThisTime } = mergeAchievementProgress(stored([]), instant(), "2027-01-01T00:00:00.000Z");
    assertEqual(newlyUnlockedThisTime, ["instant_beginner", "instant_challenger", "instant_ace", "instant_master"], "§12 下位が未取得 → 4つとも同時に新しく取れる");
    assertEqual(progress.unlockedAtById.instant_master, "2027-01-01T00:00:00.000Z", "§12 同時に取った称号の取得日はこの回");
    const onlyAce = mergeAchievementProgress(stored(["instant_beginner", "instant_challenger", "instant_ace"]), instant(), "2027-01-01T00:00:00.000Z");
    assertEqual(onlyAce.newlyUnlockedThisTime, ["instant_master"], "§12 エースまで取得済み → 一瞬マスターだけ新しく取れる");
    assertEqual(onlyAce.progress.unlockedAtById.instant_ace, "2026-08-30T03:00:00.000Z", "§12 取得済みのエースの取得日は変わらない");

    // 性質：どんな回でも、一瞬マスターを満たす回は エース・チャレンジャー・ビギナーも必ず満たす（難しさの順が逆転しない）
    let checked = 0;
    let masterCount = 0;
    let violation = null;
    ["0.5", "1", "1.5"].forEach((playDurationValue) =>
      ["4", "10", "all"].forEach((answerPoolSizeValue) =>
        ["3", "5", "9", "10", "20"].forEach((questionCountValue) =>
          ["all", "title-track"].forEach((categoryFilterValue) =>
            [CATALOG, CATALOG - 1, 10].forEach((playableSongCount) =>
              [0, 1].forEach((restartCount) =>
                [true, false].forEach((noReplayUsed) => {
                  const earned = instant({ playDurationValue, answerPoolSizeValue, questionCountValue, categoryFilterValue, playableSongCount, restartCount, noReplayUsed });
                  checked += 1;
                  if (earned.includes("instant_master")) {
                    masterCount += 1;
                    if (!["instant_beginner", "instant_challenger", "instant_ace"].every((id) => earned.includes(id))) violation = earned;
                  }
                  if (earned.includes("instant_ace") && !earned.includes("instant_challenger")) violation = earned;
                  if (earned.includes("instant_challenger") && !earned.includes("instant_beginner")) violation = earned;
                })
              )
            )
          )
        )
      )
    );
    assertEqual(violation, null, `§1 ${checked}通りの回で、上位を満たすのに下位を満たさない回は無い（マスターになる回 ${masterCount}通り）`);
    assertEqual(masterCount > 0 && checked >= 1000, true, "§1 性質の確かめは1,000通り以上で、マスターになる回も含む");
  }

  // ===== §1 旧条件で取った一瞬マスターは取り消さない・後付けしない =====
  {
    // v473 までの条件（0.5秒・10択・10問・表題曲のみ・聞き直しあり）で一瞬マスターを取った人が、新しい条件に届かない回を遊ぶ
    const before = stored(["instant_beginner", "instant_challenger", "instant_master"], "2026-10-01T00:00:00.000Z");
    const earned = instant({ categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23, noReplayUsed: false });
    const { progress, newlyUnlockedThisTime } = mergeAchievementProgress(before, earned, "2027-01-01T00:00:00.000Z");
    assertEqual(progress.unlockedAchievementIds.includes("instant_master"), true, "§12 旧条件で取った一瞬マスターは残る（取り消さない）");
    assertEqual(progress.unlockedAtById.instant_master, "2026-10-01T00:00:00.000Z", "§12 旧条件で取った一瞬マスターの取得日は変わらない");
    assertEqual(newlyUnlockedThisTime, [], "§12 旧条件のマスターを持つ人が届かない回を遊んでも、何も足されず何も消えない");
    // 旧条件のマスターを持つ人が、まだエースを持っていなければ、エースの条件を満たした回で取れる（段階の穴を埋められる）
    const aceLater = mergeAchievementProgress(before, instant({ noReplayUsed: false }), "2027-01-02T00:00:00.000Z");
    assertEqual(aceLater.newlyUnlockedThisTime, ["instant_ace"], "§12 旧条件のマスターを持つ人も、あとからエースを取れる");

    // 起動時の後付け：クリア記録に範囲・音源・やり直し・聞き直しが無いので、一瞬マスターは付けない（推測で付与しない）
    const records = [
      { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCountValue: "10", clearedAt: "2026-12-30T00:00:00.000Z", noReplayClearedAt: "2026-12-30T00:00:00.000Z" },
      { playDurationValue: "0.5", answerPoolSizeValue: "all", questionCountValue: "10", clearedAt: "2026-12-31T00:00:00.000Z" },
    ];
    const backfill = collectInstantChallengeBackfill(records);
    assertEqual(backfill.map((entry) => entry.id), ["instant_beginner", "instant_challenger"], "§12 過去の記録からは一瞬マスターを後付けしない（ビギナー・チャレンジャーは今までどおり）");
    const kept = mergeBackfilledAchievements(before, backfill);
    assertEqual(kept.progress.unlockedAchievementIds.includes("instant_master"), true, "§12 後付けの処理でも、持っている一瞬マスターは消えない");
    assertEqual(kept.progress.unlockedAtById.instant_master, "2026-10-01T00:00:00.000Z", "§12 後付けの処理でも、一瞬マスターの取得日は変わらない");
  }

  // ===== §2 即聞即答は「全曲検索で挑む別の挑戦」（条件は v473 のまま） =====
  {
    const flash = (overrides) => instant({ answerPoolSizeValue: "all", ...overrides });
    assertEqual(flash(), ["instant_beginner", "instant_challenger", "instant_flash_answer"], "§2 全曲検索・聞き直し0回・全曲の音源そろい → 即聞即答（マスター・エースは10択だけなので入らない）");
    assertEqual(
      flash({ categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }).includes("instant_flash_answer"),
      true,
      "§2 即聞即答は出題範囲を全曲に限らない（表題曲のみで、その23曲の音源がそろえば取れる）"
    );
    const flashCondition = getInstantChallengeTitleCondition("instant_flash_answer");
    assertEqual(
      listInstantChallengeShortfalls(flashCondition, { ...masterRun({ answerPoolSizeValue: "all", categoryFilterValue: "title-track", playableSongCount: 10, catalogSongCount: 23 }), questionCount: 10, completed: true }),
      ["searchPoolAudio"],
      "§2 出題範囲の音源が足りない（23曲中10曲）と即聞即答は取れない（v473 の実装のまま）"
    );
    assertEqual(flash({ noReplayUsed: false }).includes("instant_flash_answer"), false, "§2 即聞即答は今までどおり聞き直し0回が必要");

    // 5つの称号の目的の違い（称号の説明）
    ORDER.forEach((id) => {
      assertEqual(getAchievementById(id).challengeConditions.some((line) => line.startsWith("位置付け：")), true, `§2 ${getAchievementById(id).name}の挑戦条件に「位置付け」の1行がある`);
    });
    assertEqual(getAchievementById("instant_master").challengeConditions.some((line) => line.includes("「もう一度聞く」0回") && line.includes("［やり直す］0回")), true, "§1 一瞬マスターの挑戦条件に「もう一度聞く」0回・［やり直す］0回と書く");
    assertEqual(getAchievementById("instant_master").challengeConditions.some((line) => line.includes("出題範囲（カテゴリ）：全曲")), true, "§1 一瞬マスターの挑戦条件に、出題範囲は全曲と書く");
    assertEqual(getAchievementById("instant_master").challengeConditions.some((line) => line.includes("問いません")), false, "§1 v473 の「出題範囲・やり直しは問いません」の補足は消した");
    assertEqual(getAchievementById("instant_master").conditionText.includes("聞き直し"), true, "§1 一瞬マスターの短い条件に、聞き直しなしと書く");
    assertEqual(getAchievementById("instant_flash_answer").challengeConditions.some((line) => line.includes("別の挑戦") && line.includes("全曲検索")), true, "§2 即聞即答は「全曲検索で挑む別の挑戦」と書く");
    assertEqual(/即聞即答/.test(MODE_TITLE_GROUP_NOTES.instantChallenge) && /全曲検索/.test(MODE_TITLE_GROUP_NOTES.instantChallenge) && /段階/.test(MODE_TITLE_GROUP_NOTES.instantChallenge), true, "§2 一瞬チャレンジの称号の一覧に、段階と別の挑戦の違いを書く");
  }

  // ===== §5 ［この称号に挑戦する］：一瞬マスターの自動選択と、始める前の確認表示 =====
  {
    const preset = buildTitleChallengePreset("instant_master", "instantChallenge");
    assertEqual(
      preset.fields,
      { "instant-challenge-play-duration": "0.5", "instant-challenge-answer-pool-size": "10", "instant-challenge-question-count": "10", "instant-challenge-category-filter": "all" },
      "§5 一瞬マスターに挑戦すると、0.5秒・10択・10問・全曲が自動で選ばれる"
    );
    assertEqual(checkSettingsForTitle("instant_master", "instantChallenge", radios(preset.fields), { playableSongCount: CATALOG, catalogSongCount: CATALOG }), [], "§5 自動で選ばれた設定は、一瞬マスターの設定の条件を全部満たす");
    assertEqual(
      checkSettingsForTitle("instant_master", "instantChallenge", radios({ ...preset.fields, "instant-challenge-category-filter": "title-track" }), { playableSongCount: 23, catalogSongCount: 23 }),
      [INSTANT_SHORTFALL_TEXT.category],
      "§5 設定を表題曲のみに変えると、帯に「出題範囲が全曲ではない」"
    );
    const summary = summarizeTitleChallenge("instant_master", "instantChallenge");
    assertEqual(summary.conditions, "0.5秒・10択・10問以上・出題範囲は全曲・もう一度聞く 0回・やり直す 0回", "§5 確認表示の条件に「もう一度聞く 0回・やり直す 0回」を並べる");
    assertEqual(summary.playRules, "遊び方の条件：「もう一度聞く」0回・［やり直す］0回（1回でも押すと、この回は取れません）", "§5 確認表示に、聞き直し・やり直しの条件を別の1行で出す");
    assertEqual(summarizeTitleChallenge("instant_ace", "instantChallenge").playRules, "遊び方の条件：［やり直す］0回（1回でも押すと、この回は取れません）", "§5 一瞬エースは［やり直す］0回だけ");
    assertEqual(summarizeTitleChallenge("instant_flash_answer", "instantChallenge").playRules, "遊び方の条件：「もう一度聞く」0回（1回でも押すと、この回は取れません）", "§5 即聞即答は「もう一度聞く」0回だけ");
    assertEqual(summarizeTitleChallenge("instant_beginner", "instantChallenge").playRules, null, "§5 ビギナーは遊び方の条件が無いので、その行は出さない");
    assertEqual(summarizeTitleChallenge("intro_ace", "intro").playRules, null, "§5 一瞬チャレンジ以外の称号は、今までどおり（その行は出さない）");
    assertEqual(describeInstantPlayRules(null), null, "§5 条件が無いときは何も返さない");

    // 届かなかったときの理由（結果画面）
    const challenge = { achievementId: "instant_master", groupKey: "instantChallenge" };
    const outcome = (overrides) => {
      const run = masterRun(overrides);
      return describeInstantChallengeOutcome({ ...run, questionCount: Number(run.questionCountValue), completed: true }, challenge);
    };
    assertEqual(outcome({}), null, "§5 一瞬マスターに届いた回は理由を出さない（獲得の演出が出る）");
    assertEqual(outcome({ noReplayUsed: false }), "挑戦中の「一瞬マスター」は、今回は条件に届きませんでした：「もう一度聞く」を使った", "§5 聞き直しを使った回の理由");
    assertEqual(outcome({ restartCount: 1 }), "挑戦中の「一瞬マスター」は、今回は条件に届きませんでした：途中で［やり直す］を使った", "§5 やり直しを使った回の理由");
    assertEqual(outcome({ playableSongCount: 80 }).includes(INSTANT_SHORTFALL_TEXT.catalogAudio), true, "§5 音源不足の回の理由");
    assertEqual(outcome({ questionCountValue: "9" }).includes(INSTANT_SHORTFALL_TEXT.questionCount), true, "§5 9問だった回の理由");
  }

  // ===== §3 マスター系の「全曲」＝アプリの今の出題対象の全曲が、1曲残らず出題されたか =====
  {
    const MASTER_IDS_BY_MODE = {
      intro: ["no_miss_master", "lightning_fast"],
      timeAttack: ["no_miss_master", "lightning_fast"],
      outroQuiz: ["outro_master", "complete_finale"],
      timeAttackOutro: ["outro_master", "complete_finale"],
      randomPlayback: ["full_chorus_master", "melody_ace"],
    };
    Object.entries(MASTER_IDS_BY_MODE).forEach(([modeId, ids]) => {
      const full = evaluateDirectAchievements(fullRun({ modeId }));
      assertEqual(ids.every((id) => full.includes(id)), true, `§3 ${modeId}：全曲84曲が1回ずつ出てノーミス → ${ids.join("・")}`);
      const duplicated = fullRun({ modeId, askedSongIds: duplicatedAsked() });
      assertEqual(duplicated.totalQuestions, CATALOG, `§3 ${modeId}：重複の回も問題数は84問（問題数だけでは見分けられない）`);
      assertEqual(ids.some((id) => evaluateDirectAchievements(duplicated).includes(id)), false, `§12 ${modeId}：84問だが1曲が2回・1曲が未出題 → マスター系は取れない`);
      // 成長段階は実際の問題数で決まるので、重複の回でも 20問以上のエースまでは取れる（v473 のまま）
      const growthGroup = { intro: "intro", timeAttack: "intro", outroQuiz: "outro", timeAttackOutro: "outro", randomPlayback: "shuffle" }[modeId];
      assertEqual(evaluateDirectAchievements(duplicated).includes(`${growthGroup}_ace`), true, `§3 ${modeId}：重複の回でも、実際の問題数（84問）で成長段階のエースは取れる`);
      assertEqual(listQuizTitleShortfalls(ids[0], duplicated), ["catalogNotCovered"], `§3 ${modeId}：重複の回の理由は「出題されなかった曲がある」`);
    });
    assertEqual(QUIZ_SHORTFALL_TEXT.catalogNotCovered, "出題されなかった曲がある（全曲が1回ずつ出題されていない）", "§3 重複の回の理由の文");

    // 音源不足：端末の音源が80曲だけ（全曲を選んでも80問）
    const shortAudio = fullRun({ askedSongIds: testSongIds(80) });
    assertEqual(evaluateDirectAchievements(shortAudio).includes("no_miss_master"), false, "§12 音源不足（84曲中80曲だけ出題）→ イントロマスターは取れない");
    assertEqual(listQuizTitleShortfalls("no_miss_master", shortAudio), ["catalogAudio"], "§3 音源不足の回の理由は「全曲の音源がそろっていない」");
    // 音源不足なのに問題数は全曲の数（同じ曲が重なって84問）でも取れない
    const shortButPadded = fullRun({ askedSongIds: [...testSongIds(80), ...testSongIds(4)] });
    assertEqual(evaluateDirectAchievements(shortButPadded).includes("no_miss_master"), false, "§3 80曲を重ねて84問にした回も、全曲にならない");

    // 新曲が増えて全曲が85曲：85曲が1回ずつなら取れる・前の84曲だけなら取れない
    const catalog85 = testSongIds(85);
    assertEqual(evaluateDirectAchievements(fullRun({ catalogSongIds: catalog85 })).includes("no_miss_master"), true, "§12 全曲が85曲に増えて、85曲が1回ずつ出た → イントロマスター");
    assertEqual(evaluateDirectAchievements(fullRun({ catalogSongIds: catalog85, askedSongIds: testSongIds(84) })).includes("no_miss_master"), false, "§12 全曲が85曲に増えたのに、前の84曲だけ → 全曲ではない");
    assertEqual(evaluateDirectAchievements(fullRun({ catalogSongIds: catalog85, askedSongIds: [...testSongIds(84), "song-1"] })).includes("no_miss_master"), false, "§12 85問でも1曲が2回・新曲が未出題 → 全曲ではない");

    // 全問正解でない回はマスターにならない（全部出題されても）
    assertEqual(evaluateDirectAchievements(fullRun({ correctCount: 83, wrongCount: 1 })).includes("no_miss_master"), false, "§3 全曲が出ても1問まちがえたらマスターにならない");
    // 材料が足りない回
    assertEqual(hasFullCatalogCoverage({ totalQuestions: CATALOG, askedSongIds: testSongIds(CATALOG), catalogSongIds: null }), false, "§3 アプリの全曲の一覧が渡らないときは、全曲にしない");
    assertEqual(hasFullCatalogCoverage({ totalQuestions: CATALOG, askedSongIds: null, catalogSongIds: testSongIds(CATALOG) }), false, "§3 出題された曲が分からないときは、全曲にしない");
    assertEqual(describeCatalogCoverage({ totalQuestions: 85, askedSongIds: testSongIds(CATALOG), catalogSongIds: testSongIds(CATALOG) }).shortfall, "unknown", "§3 問題数と出題された曲の数が合わないときは確かめられない（全曲にしない）");
    assertEqual(describeCatalogCoverage({ totalQuestions: CATALOG, askedSongIds: duplicatedAsked(), catalogSongIds: testSongIds(CATALOG) }).missingSongIds, ["song-84"], "§3 出題されなかった曲が分かる");
    assertEqual(listQuizTitleShortfalls("no_miss_master", fullRun({ catalogSongIds: null })), ["catalogUnknown"], "§3 材料が無い回の理由は「確かめられなかった」");
    // 表題曲のみ・出題数が全曲でない回は、今までどおり全曲ではない
    assertEqual(evaluateDirectAchievements(fullRun({ categoryFilterValue: "title-track" })).includes("no_miss_master"), false, "§3 カテゴリが全曲でない回は、今までどおり全曲ではない");

    // アプリの全曲の一覧（端末の音源ではなく songs.js の出題対象から決める・新曲で自動で増える）
    const appCatalog = listQuizCatalogSongIds();
    assertEqual(appCatalog.length, countQuizCatalogSongs(), "§3 全曲の id の一覧と全曲の数は同じ決まり（isQuizReadySong）");
    assertEqual(new Set(appCatalog).size, appCatalog.length, "§3 全曲の id は重ならない");
    const withNewSong = [...SONGS, { ...SONGS[0], id: "v474-test-new-song", title: "テスト用の新曲" }];
    assertEqual(listQuizCatalogSongIds(withNewSong).includes("v474-test-new-song") && listQuizCatalogSongIds(withNewSong).length === appCatalog.length + 1, true, "§3 新曲が songs.js に増えたら、全曲の一覧にも自動で入る（固定の数を書かない）");
    const realFull = fullRun({ catalogSongIds: appCatalog });
    assertEqual(evaluateDirectAchievements(realFull).includes("no_miss_master"), true, "§3 アプリの本物の全曲の一覧で、全曲が1回ずつ出てノーミス → イントロマスター");
  }

  // ===== §3 歌詞クイズ：1曲1問。出題できる曲の集合で確かめる =====
  {
    // 歌詞の本文は使わない（テスト用の作った行だけ）。12曲・各14行・どの行も他の曲と重ならない
    const songs = SONGS.slice(0, 12);
    const songsWithLyrics = songs.map((song, songIndex) => ({
      song,
      lines: Array.from({ length: 14 }, (_, lineIndex) => ({ line: lineIndex + 1, text: `テスト用の行${songIndex}の${lineIndex}番目あいうえおかきく`, start: lineIndex * 3, end: lineIndex * 3 + 2 })),
    }));
    const questions = buildLyricsQuizQuestions({ songsWithLyrics, songPool: songs.map((song) => song.id), questionCountValue: "all", answerPoolSizeValue: "4", seed: 20270101 });
    const askedIds = questions.map((question) => question.song.id);
    const quizzableIds = filterQuizzableSongs(songsWithLyrics).map((entry) => entry.song.id);
    assertEqual(new Set(askedIds).size, askedIds.length, "§3 歌詞クイズの全曲は、同じ曲を2回出さない（1曲1問）");
    assertEqual([...askedIds].sort(), [...quizzableIds].sort(), "§3 歌詞クイズの全曲は、出題できる曲が全部1回ずつ出る");

    const lyrics = (overrides = {}) =>
      fullRun({
        modeId: "lyricsQuiz",
        answerPoolSizeValue: "all",
        averageResponseMs: null,
        catalogSongIds: testSongIds(80),
        catalogSongCount: 83,
        playableSongCount: 83,
        maxHintLevelByQuestion: new Array(overrides.askedSongIds?.length ?? 80).fill(1),
        ...overrides,
      });
    assertEqual(evaluateDirectAchievements(lyrics()).includes("song_master"), true, "§3 歌詞：全曲の歌詞がそろい、出題できる80曲が1回ずつ出てノーミス → リリックマスター");
    assertEqual(evaluateDirectAchievements(lyrics()).includes("lyric_master"), true, "§3 歌詞：全問ヒント1なら完全記憶も");
    const lyricsDuplicated = lyrics({ askedSongIds: [...testSongIds(79), "song-1"] });
    assertEqual(evaluateDirectAchievements(lyricsDuplicated).includes("song_master"), false, "§3 歌詞：80問でも1曲が2回・1曲が未出題 → リリックマスターは取れない");
    assertEqual(listQuizTitleShortfalls("song_master", lyricsDuplicated), ["catalogNotCovered"], "§3 歌詞：重複の回の理由は「出題されなかった曲がある」");
    const lyricsShort = lyrics({ playableSongCount: 82 });
    assertEqual(evaluateDirectAchievements(lyricsShort).includes("song_master"), false, "§3 歌詞：端末に歌詞が1曲足りない → 出題できる曲が全部出ても取れない（端末の曲だけで全曲を決めない）");
    assertEqual(listQuizTitleShortfalls("song_master", lyricsShort), ["catalogLyrics"], "§3 歌詞：歌詞不足の理由は「全曲の歌詞がそろっていない」");
    assertEqual(evaluateDirectAchievements(lyrics({ playableSongCount: null })).includes("song_master"), false, "§3 歌詞：歌詞の数が渡らないときは確かめられないので全曲にしない");
  }
}
