// v472 titles（本人の依頼 2026-12-28「称号の取得条件と称号への導線」）の恒久テスト。DOM・localStorage を使わない。
// node でも動く（C:\EqualLove-ai-lab\v472\titles\scripts\run_node_tests.mjs）。tests.html にも登録している。
//
// 確かめること（依頼の §10 の一覧をそのまま）：
//   1.5秒・4択・3問／1秒・4択・5問／0.5秒・10択・10問・全曲・やり直し0回／0.5秒・10択・20問・全曲・やり直し0回／
//   0.5秒・10択・10問・表題曲のみ／0.5秒・4択・10問・全曲／1秒・10択・10問・全曲／やり直し1回／途中で不正解／途中終了／
//   下位称号が未取得／下位称号が取得済み／旧条件でエースを取得済み
// ＋ 全曲を選んでも音源が足りない回、聞き直しとやり直しの区別、ほかの称号の「以上」の判定、過去の記録からの補い、
//   ［この称号に挑戦する］のプリセットと今の設定の確かめ、［称号 n/m］の数。
import {
  evaluateInstantChallengeAchievements,
  listInstantChallengeShortfalls,
  getInstantChallengeTitleCondition,
  isInstantChallengeFullCatalogRun,
  collectInstantChallengeBackfill,
  evaluateGrowthTierAchievements,
  evaluateDirectAchievements,
  normalizeQuizClearResult,
} from "../js/achievementEvaluation.js";
import { mergeAchievementProgress, mergeBackfilledAchievements } from "../js/achievementProgress.js";
import { ACHIEVEMENTS } from "../js/achievementDefinitions.js";
import {
  MODE_TITLE_GROUPS,
  getModeTitleIds,
  countModeTitles,
  buildTitleChallengePreset,
  checkSettingsForTitle,
  findNextTitleGoal,
  resolveDefaultTitleGroup,
  resolveTimeAttackGroupKey,
  summarizeTitleChallenge,
  describeInstantChallengeOutcome,
} from "../js/titleChallenge.js";
import { assertEqual } from "./test-utils.js";

const CATALOG = 84; // テストの中だけの「全曲」の曲数（判定は固定の数を使わず、渡された数で比べる）

// 一瞬チャレンジの1回（既定：0.5秒・10択・10問・全曲・音源84曲そろい・やり直し0回・全問正解）
function instant(overrides = {}) {
  return evaluateInstantChallengeAchievements({
    playDurationValue: "0.5",
    answerPoolSizeValue: "10",
    questionCountValue: "10",
    isCleared: true,
    noReplayUsed: false,
    categoryFilterValue: "all",
    playableSongCount: CATALOG,
    catalogSongCount: CATALOG,
    restartCount: 0,
    ...overrides,
  });
}

// 保存の結果（下位取得済み・旧条件で取得済みなど）を、本物の保存の関数（mergeAchievementProgress）で確かめる
function saveOnTop(storedIds, earnedIds) {
  const stored = {
    schemaVersion: 2,
    unlockedAchievementIds: storedIds,
    unlockedAtById: Object.fromEntries(storedIds.map((id) => [id, "2026-08-30T03:00:00.000Z"])),
  };
  return mergeAchievementProgress(stored, earnedIds, "2026-12-29T00:00:00.000Z");
}

function radios(values) {
  return (name) => values[name] ?? null;
}

export function runTitlesV472Tests() {
  // ===== 1. 依頼 §10 の一覧（一瞬チャレンジ） =====
  assertEqual(
    instant({ playDurationValue: "1.5", answerPoolSizeValue: "4", questionCountValue: "3", categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }),
    ["instant_beginner"],
    "§10 1.5秒・4択・3問を全問正解 → 一瞬ビギナーだけ"
  );
  assertEqual(
    instant({ playDurationValue: "1", answerPoolSizeValue: "4", questionCountValue: "5", categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }),
    ["instant_beginner", "instant_challenger"],
    "§10 1秒・4択・5問を全問正解 → 一瞬チャレンジャーと、条件を満たす一瞬ビギナー"
  );
  // 【v474 titles・§1】一瞬マスターは「一瞬エース＋「もう一度聞く」0回」になった（期待値を新しい条件に直した）
  assertEqual(
    instant(),
    ["instant_beginner", "instant_challenger", "instant_ace"],
    "§10 0.5秒・10択・10問・全曲・やり直し0回（聞き直しあり）→ 一瞬ビギナー・チャレンジャー・エース（v474：マスターは聞き直し0回も要る）"
  );
  assertEqual(
    instant({ questionCountValue: "20" }),
    ["instant_beginner", "instant_challenger", "instant_ace"],
    "§10 0.5秒・10択・20問・全曲・やり直し0回 → 10問以上なので同じく取れる（今の画面に20問の選択肢は無い。判定だけの確認）"
  );
  assertEqual(
    instant({ categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }),
    ["instant_beginner", "instant_challenger"],
    "§10 0.5秒・10択・10問・表題曲のみ → 一瞬エースは取れない（出題範囲が全曲ではない）"
  );
  assertEqual(
    instant({ categoryFilterValue: "title-and-group", playableSongCount: 62, catalogSongCount: 62 }),
    ["instant_beginner", "instant_challenger"],
    "表題曲＋全員曲でも一瞬エースは取れない"
  );
  assertEqual(
    instant({ answerPoolSizeValue: "4" }),
    ["instant_beginner", "instant_challenger"],
    "§10 0.5秒・4択・10問・全曲 → 10択ではないので一瞬エースは取れない（ビギナー・チャレンジャーは取れる）"
  );
  assertEqual(
    instant({ playDurationValue: "1" }),
    ["instant_beginner", "instant_challenger"],
    "§10 1秒・10択・10問・全曲 → 0.5秒ではないので一瞬エースは取れない"
  );
  assertEqual(
    instant({ restartCount: 1 }),
    ["instant_beginner", "instant_challenger"],
    "§10 やり直し1回 → 一瞬エース（と v474 の一瞬マスター）は取れない（ビギナー・チャレンジャーのやり直しは従来どおり問わない）"
  );
  assertEqual(
    instant({ isCleared: false }),
    [],
    "§10 途中で不正解（全問正解ではない）→ 何も取れない"
  );
  // 途中終了：一瞬チャレンジは途中でやめると結果画面に行かず、判定自体を呼ばない（js/instantChallengeScreen.js の quitRun）。
  // 判定の関数としては「完走していない回」は isCleared:false と同じ扱いで、理由の文は「最後まで遊んでいない」になる
  assertEqual(
    listInstantChallengeShortfalls(getInstantChallengeTitleCondition("instant_ace"), {
      playDurationValue: "0.5", answerPoolSizeValue: "10", questionCount: 4, isCleared: false, completed: false,
      categoryFilterValue: "all", playableSongCount: CATALOG, catalogSongCount: CATALOG, restartCount: 0,
    }),
    ["notCompleted", "questionCount"],
    "§10 途中終了 → 「最後まで遊んでいない」「必要な問題数に達していない」"
  );
  // 下位が未取得 → 3つとも新しく取れる／下位が取得済み → 上位だけ新しく取れる（獲得日は変えない）
  {
    const { newlyUnlockedThisTime } = saveOnTop([], instant());
    assertEqual(
      newlyUnlockedThisTime,
      ["instant_beginner", "instant_challenger", "instant_ace"],
      "§10 下位称号が未取得 → 下位も同時に新しく獲得"
    );
  }
  {
    const { progress, newlyUnlockedThisTime } = saveOnTop(["instant_beginner"], instant());
    assertEqual(newlyUnlockedThisTime, ["instant_challenger", "instant_ace"], "§10 ビギナー取得済み → チャレンジャー・エースだけを新しく獲得");
    assertEqual(progress.unlockedAtById.instant_beginner, "2026-08-30T03:00:00.000Z", "§10 取得済みのビギナーの獲得日は変わらない");
    assertEqual(progress.unlockedAchievementIds.filter((id) => id === "instant_beginner").length, 1, "§10 取得済みの称号は重複しない");
  }
  {
    // 旧条件（1秒・10択・10問）で一瞬エースを取った人：取り消さない・獲得日も変えない
    const { progress, newlyUnlockedThisTime } = saveOnTop(
      ["instant_ace"],
      instant({ playDurationValue: "1", categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 })
    );
    assertEqual(progress.unlockedAchievementIds.includes("instant_ace"), true, "§10 旧条件でエースを取得済み → 新しい条件を満たさない回を遊んでもエースは残る");
    assertEqual(progress.unlockedAtById.instant_ace, "2026-08-30T03:00:00.000Z", "§10 旧条件で取ったエースの獲得日は変わらない");
    assertEqual(newlyUnlockedThisTime, ["instant_beginner", "instant_challenger"], "§10 旧条件エース取得済みの人も、満たした下位は新しく取れる");
  }

  // ===== 2. 全曲を選んでも音源が足りない回（抜け道にしない） =====
  assertEqual(
    instant({ playableSongCount: 15 }),
    ["instant_beginner", "instant_challenger"],
    "全曲を選んでも端末の音源が84曲中15曲だけ → 一瞬エースは取れない（実際の範囲が全曲ではない）"
  );
  assertEqual(instant({ playableSongCount: 83 }).includes("instant_ace"), false, "1曲でも足りなければ「全曲」に数えない");
  assertEqual(
    isInstantChallengeFullCatalogRun({ categoryFilterValue: "all", playableSongCount: 90, catalogSongCount: 90 }),
    true,
    "新曲が増えて全曲が90曲になっても、固定の数を使わずに判定する"
  );
  assertEqual(
    instant({ playableSongCount: null, catalogSongCount: null }).includes("instant_ace"),
    false,
    "曲数が分からない（古い呼び出し）ときは、一瞬エースを満たしたことにしない"
  );
  assertEqual(
    instant({ restartCount: null }).includes("instant_ace"),
    false,
    "やり直しの回数が分からないときは、一瞬エースを満たしたことにしない"
  );

  // ===== 3. 聞き直し（もう一度聞く）とやり直しは別 =====
  assertEqual(instant({ noReplayUsed: false }).includes("instant_ace"), true, "一瞬エースは「もう一度聞く」を使っても取れる（やり直しとは別）");
  assertEqual(
    instant({ answerPoolSizeValue: "all", noReplayUsed: true }),
    // 【v473 titles・§3】一瞬エースは今は「固定の10択」だけ（全曲検索は外した）。ほかの4つは v472 のまま全曲検索も上位に数える
    // 【v474 titles・§1】一瞬マスターも10択だけになった
    ["instant_beginner", "instant_challenger", "instant_flash_answer"],
    "0.5秒・全曲検索・10問・全曲・聞き直し0回 → 即聞即答・チャレンジャー・ビギナー（v473：エースは10択だけ／v474：マスターも10択だけ）"
  );
  assertEqual(
    instant({ answerPoolSizeValue: "all", noReplayUsed: false }).includes("instant_flash_answer"),
    false,
    "即聞即答（特殊条件）は今までどおり聞き直し0回が必要"
  );
  assertEqual(
    instant({ answerPoolSizeValue: "10", noReplayUsed: true }).includes("instant_flash_answer"),
    false,
    "即聞即答は今までどおり全曲検索だけ（10択では取れない）"
  );

  // ===== 4. 27通りすべて：以前の4通りの組み合わせは、今も同じ称号が取れる（減らない） =====
  [
    ["1.5", "4", "3", "instant_beginner"],
    ["1", "4", "5", "instant_challenger"],
    // 【v474 titles・§1】一瞬マスター（0.5秒・10択・10問）は、本人の決定で全曲・聞き直し0回・やり直し0回が要るようになった
    // （表題曲のみでは取れない）。前に取った人の称号は残る（下の「旧条件で取得済み」）
  ].forEach(([d, a, q, id]) => {
    assertEqual(
      instant({ playDurationValue: d, answerPoolSizeValue: a, questionCountValue: q, categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }).includes(id),
      true,
      `以前取れた組み合わせ（${d}秒・${a}択・${q}問）では今も ${id} が取れる`
    );
  });
  // 旧エース（1秒・10択・10問）だけは、本人の指定で一瞬エースではなくなった（取得済みの人の記録は残る：上の §10）
  assertEqual(
    instant({ playDurationValue: "1", categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }).includes("instant_ace"),
    false,
    "旧エースの組み合わせ（1秒・10択・10問）は、新しい条件では一瞬エースにならない（本人の指定）"
  );

  // ===== 5. ほかの称号の「以上」の判定（§5） =====
  const growth = (overrides) =>
    evaluateGrowthTierAchievements(
      normalizeQuizClearResult({ modeId: "lyricsQuiz", questionCountValue: "50", categoryFilterValue: "all", correctCount: 50, wrongCount: 0, skippedCount: 0, ...overrides })
    );
  assertEqual(growth({}), ["lyric_beginner", "lyric_challenger", "lyric_ace"], "§5 歌詞クイズ50問ノーミス → 5・10・20問の3つ（以前は完全一致でないため何も取れなかった）");
  assertEqual(growth({ questionCountValue: "20", correctCount: 20 }), ["lyric_beginner", "lyric_challenger", "lyric_ace"], "§5 20問ノーミス → 5問・10問も取れる（以前から）");
  assertEqual(growth({ questionCountValue: "50", correctCount: 49, wrongCount: 1 }), [], "§5 50問で1問ミス → 取れない");
  assertEqual(
    growth({ modeId: "intro", questionCountValue: "all", categoryFilterValue: "title-track", correctCount: 23 }),
    ["intro_beginner", "intro_challenger", "intro_ace"],
    "§5 イントロクイズ 表題曲のみの全23問ノーミス → 3段階（以前は何も取れなかった）"
  );
  assertEqual(
    growth({ modeId: "intro", questionCountValue: "all", categoryFilterValue: "title-track", correctCount: 23 }).includes("no_miss_master"),
    false,
    "§5 カテゴリーを絞った全曲では、イントロマスター（全曲の称号）はまとめて取らせない"
  );
  assertEqual(
    evaluateDirectAchievements(
      normalizeQuizClearResult({ modeId: "intro", questionCountValue: "50", categoryFilterValue: "all", correctCount: 50, wrongCount: 0, skippedCount: 0 })
    ),
    ["intro_beginner", "intro_challenger", "intro_ace"],
    "§5 50問ノーミスでも、全曲の称号（イントロマスター・電光石火）は取らない（全曲タイムアタック・マスター称号はまとめない）"
  );
  assertEqual(
    growth({ modeId: "timeAttack", questionCountValue: "50", correctCount: 12, wrongCount: 1, completed: false }),
    [],
    "§5 タイムアタックのノーミスチャレンジで途中終了 → 取れない（従来どおり）"
  );

  // ===== 6. 過去の記録からの補い（§4） =====
  {
    const backfill = collectInstantChallengeBackfill([
      { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCountValue: "10", clearedAt: "2026-12-28T13:10:00.000Z", clearCount: 1 },
      { playDurationValue: "1", answerPoolSizeValue: "4", questionCountValue: "5", clearedAt: "2026-12-01T00:00:00.000Z", clearCount: 2 },
    ]);
    assertEqual(
      backfill,
      [
        { id: "instant_beginner", unlockedAt: "2026-12-01T00:00:00.000Z" },
        { id: "instant_challenger", unlockedAt: "2026-12-01T00:00:00.000Z" },
      ],
      // 【v474 titles・§1】一瞬マスターも補わない（新しい条件を記録で確かめられない）
      "§4 クリア記録から、条件が全部記録されている称号だけを、満たした一番早い日で補う（一瞬エース・一瞬マスターは補わない）"
    );
    assertEqual(
      collectInstantChallengeBackfill([{ playDurationValue: "0.5", answerPoolSizeValue: "10", clearedAt: "2026-09-01T00:00:00.000Z" }]),
      [],
      "§4 問題数が無い古い記録（schemaVersion 1）は使わない"
    );
    assertEqual(collectInstantChallengeBackfill("壊れた値"), [], "§4 壊れた記録でも止まらない");
    const stored = { schemaVersion: 2, unlockedAchievementIds: ["instant_beginner", "instant_ace"], unlockedAtById: { instant_beginner: "2026-08-30T03:00:00.000Z", instant_ace: "2026-09-01T00:00:00.000Z" } };
    const { progress, added } = mergeBackfilledAchievements(stored, backfill);
    assertEqual(added, ["instant_challenger"], "§4 補うのは持っていないものだけ");
    assertEqual(progress.unlockedAtById.instant_beginner, "2026-08-30T03:00:00.000Z", "§4 取得済みの獲得日は変えない");
    assertEqual(progress.unlockedAchievementIds.includes("instant_ace"), true, "§4 旧条件で取った一瞬エースは消えない");
    assertEqual(mergeBackfilledAchievements(progress, backfill).added, [], "§4 何度呼んでも同じ（2回目は何も足さない）");
  }

  // ===== 7. ［称号 n/m］の数（実際の称号データから数える） =====
  assertEqual(countModeTitles("instantChallenge", new Set(["instant_beginner", "instant_challenger"])), { unlocked: 2, total: 5 }, "§6 一瞬チャレンジは 2/5（本人の画面の状態）");
  Object.keys(MODE_TITLE_GROUPS).forEach((key) => {
    const ids = getModeTitleIds(key);
    assertEqual(ids.every((id) => ACHIEVEMENTS.some((achievement) => achievement.id === id)), true, `§6 ${key} の称号はすべて実在する（固定の数を出さない）`);
  });
  assertEqual(resolveTimeAttackGroupKey("randomPlayback"), "timeAttackRandomPlayback", "§6 タイムアタックは出題タイプで称号のまとまりが変わる");
  assertEqual(getModeTitleIds("timeAttackRandomPlayback").includes("full_chorus_master"), false, "§6 ランダム再生のタイムアタックでは取れない称号（シャッフルマスター）は数えない");
  const allModeIds = new Set(Object.values(MODE_TITLE_GROUPS).flatMap((group) => group.ids));
  assertEqual(allModeIds.has("equal_love_master") || allModeIds.has("equal_love_complete"), false, "§7 積み重ねの複合称号は、ゲームの称号の一覧（挑戦）に入れない");

  // ===== 8. ［この称号に挑戦する］のプリセット =====
  {
    const preset = buildTitleChallengePreset("instant_ace", "instantChallenge");
    assertEqual(preset.screenKey, "instantChallengeSetup", "§7 一瞬エース → 一瞬チャレンジの設定画面");
    assertEqual(
      preset.fields,
      {
        "instant-challenge-play-duration": "0.5",
        "instant-challenge-answer-pool-size": "10",
        "instant-challenge-question-count": "10",
        "instant-challenge-category-filter": "all",
      },
      "§7 一瞬エース → 0.5秒・10択・10問・全曲を選ぶ"
    );
    const read = radios(preset.fields);
    assertEqual(checkSettingsForTitle("instant_ace", "instantChallenge", read, { playableSongCount: CATALOG, catalogSongCount: CATALOG }), [], "§7 プリセットのままなら条件に合う");
    assertEqual(
      checkSettingsForTitle("instant_ace", "instantChallenge", radios({ ...preset.fields, "instant-challenge-play-duration": "1" }), { playableSongCount: CATALOG, catalogSongCount: CATALOG }),
      ["再生時間が長い"],
      "§7 利用者が1秒に変えたら「再生時間が長い」と分かる"
    );
    assertEqual(
      checkSettingsForTitle("instant_ace", "instantChallenge", read, { playableSongCount: 30, catalogSongCount: CATALOG }),
      ["全曲の音源がそろっていない"],
      "§7 音源が足りない端末では、そのことが分かる"
    );
  }
  assertEqual(buildTitleChallengePreset("lyric_challenger", "lyricsQuiz").fields, { "lyrics-quiz-question-count": "10" }, "§7 歌詞クイズ10問ノーミス → 10問を選ぶ（カテゴリ・回答方式は利用者のまま）");
  assertEqual(
    checkSettingsForTitle("lyric_challenger", "lyricsQuiz", radios({ "lyrics-quiz-question-count": "20" })),
    [],
    "§7 歌詞クイズ10問ノーミスに挑戦中に20問へ変えても、条件（10問以上）には合う"
  );
  assertEqual(
    checkSettingsForTitle("lyric_challenger", "lyricsQuiz", radios({ "lyrics-quiz-question-count": "5" })),
    ["必要な問題数に達していない"],
    "§7 5問へ変えたら、条件から外れたと分かる"
  );
  assertEqual(
    checkSettingsForTitle("song_master", "lyricsQuiz", radios({ "lyrics-quiz-question-count": "all", "lyrics-quiz-category-filter": "title-track", "lyrics-quiz-answer-pool-size": "4" })),
    ["カテゴリが全曲ではない", "回答方式が全曲検索ではない"],
    "§7 リリックマスターは、カテゴリと回答方式のずれを両方出す"
  );
  assertEqual(buildTitleChallengePreset("intro_ace", "intro").fields, { "question-count": "20" }, "§7 イントロエース → ゲーム画面のイントロクイズで20問");
  assertEqual(buildTitleChallengePreset("intro_ace", "timeAttackIntro").fields, { "time-attack-variant": "intro", "time-attack-question-count": "20" }, "§7 タイムアタックから挑戦すると、タイムアタックの設定に入れる");
  assertEqual(buildTitleChallengePreset("equal_love_master", "intro"), null, "§7 ＝LOVEマスター（積み重ね）にはプリセットが無い（一覧の進み具合へ）");
  assertEqual(buildTitleChallengePreset("lyric_beginner", "intro"), null, "§7 別のゲームの称号のプリセットは作らない");
  assertEqual(resolveDefaultTitleGroup("melody_ace"), "randomPlayback", "§7 全称号一覧から挑戦するときのゲーム（絶対音感 → ランダム再生）");
  // 【v473 titles・§3】一瞬エースは10択だけになったので「以上」を付けない
  // 【v474 titles・§5】遊び方の条件（やり直す 0回）も並べるようになった
  assertEqual(summarizeTitleChallenge("instant_ace", "instantChallenge").conditions, "0.5秒・10択・10問以上・出題範囲は全曲・やり直す 0回", "§8 次の目標の短い条件");

  // ===== 9. 次の目標（すべて取得済みなら出さない） =====
  assertEqual(findNextTitleGoal("instantChallenge", new Set(["instant_beginner", "instant_challenger"])), "instant_ace", "§8 本人の状態（ビギナー・チャレンジャー取得）→ 次の目標は一瞬エース");
  assertEqual(findNextTitleGoal("instantChallenge", new Set(getModeTitleIds("instantChallenge"))), null, "§8 すべて取得済みなら次の目標は出さない");

  // ===== 10. 結果画面の「取れなかった理由」（挑戦中のときだけ） =====
  const run = { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCount: 10, isCleared: true, completed: true, noReplayUsed: false, categoryFilterValue: "all", playableSongCount: CATALOG, catalogSongCount: CATALOG, restartCount: 1 };
  assertEqual(
    describeInstantChallengeOutcome(run, { achievementId: "instant_ace", groupKey: "instantChallenge" }),
    "挑戦中の「一瞬エース」は、今回は条件に届きませんでした：途中で［やり直す］を使った",
    "§9 やり直しを使ったときの理由"
  );
  assertEqual(
    describeInstantChallengeOutcome({ ...run, restartCount: 0, categoryFilterValue: "title-track", isCleared: false }, { achievementId: "instant_ace", groupKey: "instantChallenge" }),
    "挑戦中の「一瞬エース」は、今回は条件に届きませんでした：全問正解ではなかった・出題範囲が全曲ではない",
    "§9 全問正解でない・範囲が全曲でないときの理由"
  );
  assertEqual(describeInstantChallengeOutcome({ ...run, restartCount: 0 }, { achievementId: "instant_ace", groupKey: "instantChallenge" }), null, "§9 条件を満たしたときは理由を出さない（獲得の演出だけ）");
  assertEqual(describeInstantChallengeOutcome(run, null), null, "§9 挑戦中でない（ふだんのプレイ）では何も出さない");

  // ===== 11. 称号 id は変えていない（取得済みの記録・バックアップがそのまま読める） =====
  ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"].forEach((id) => {
    assertEqual(ACHIEVEMENTS.some((achievement) => achievement.id === id), true, `§4 称号 id「${id}」はそのまま`);
  });
  assertEqual(ACHIEVEMENTS.length, 27, "称号の総数は変えていない（27）");
}
