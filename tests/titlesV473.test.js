// v473 titles（本人の依頼 2026-12-31 §1〜§6）の恒久テスト。DOM・localStorage を使わない。
// node でも動く（C:\EqualLove-ai-lab\v473\titles\scripts\run_node_tests.mjs）。tests.html にも登録している。
//
// 確かめること：
//   §1 全曲の数を固定の 84 にしない（アプリの曲の一覧から数える・新曲が増えても合う）／新曲の追加で前の称号が消えない
//   §3 一瞬エースは今は固定の10択だけ（全曲検索は外す）。ほかの一瞬の称号は v472 のまま
//   §4 音源不足の抜け道：問題数の称号は実際に出題され正しく終えた問題数で判定／選んだ段階だけでは取れない／
//      マスター系の「全曲」は全曲がそろって全曲を遊んだときだけ／即聞即答の全曲検索の候補が音源不足で減っていない／
//      より多い問題数なら下の段階も同時に取れる
//   §5 起動時の後付けは、記録で確かめられる称号だけ・取得日を変えない
//   §6 一瞬チャレンジ以外の結果画面の「取れなかった理由」：理由が0個 ⇔ 判定がその称号を返す
import {
  normalizeQuizClearResult,
  evaluateDirectAchievements,
  evaluateGrowthTierAchievements,
  evaluateInstantChallengeAchievements,
  listInstantChallengeShortfalls,
  getInstantChallengeTitleCondition,
  hasFullCatalogCoverage,
  isInstantChallengeFullSearchPool,
  collectInstantChallengeBackfill,
  listQuizTitleShortfalls,
  QUIZ_SHORTFALL_TEXT,
  INSTANT_SHORTFALL_TEXT,
} from "../js/achievementEvaluation.js";
import { mergeAchievementProgress, mergeBackfilledAchievements } from "../js/achievementProgress.js";
import { ACHIEVEMENTS, getAchievementById } from "../js/achievementDefinitions.js";
import {
  checkSettingsForTitle,
  summarizeTitleChallenge,
  describeQuizTitleChallengeOutcome,
  describeInstantChallengeOutcome,
} from "../js/titleChallenge.js";
import { countQuizCatalogSongs } from "../js/quiz.js";
import { SONGS } from "../js/data/songs.js";
import { isQuizReadySong } from "../js/songReadiness.js";
import { assertEqual } from "./test-utils.js";

// 通常のゲームの1回（既定：イントロクイズ・全問正解）
// 【v474 titles・§3】「全曲」は、アプリの全曲（catalogSongIds）が1曲残らず出題されたかで確かめるようになった。
// v473 のテストは「出た問題は全部ちがう曲」の前提なので、全曲の数と問題数から、テストの中だけの曲の id を作って渡す
// （重複出題・未出題は tests/titlesV474.test.js で確かめる）。
const testSongIds = (count) => Array.from({ length: count }, (_, index) => `test-song-${index + 1}`);
function quiz(overrides = {}) {
  const input = {
    modeId: "intro",
    questionCountValue: "5",
    categoryFilterValue: "all",
    correctCount: 5,
    wrongCount: 0,
    skippedCount: 0,
    completed: true,
    averageResponseMs: null,
    maxHintLevelByQuestion: null,
    answerPoolSizeValue: null,
    catalogSongCount: 84,
    ...overrides,
  };
  const total = input.correctCount + input.wrongCount + input.skippedCount;
  if (!("catalogSongIds" in overrides) && Number.isFinite(input.catalogSongCount)) input.catalogSongIds = testSongIds(input.catalogSongCount);
  if (!("askedSongIds" in overrides)) input.askedSongIds = testSongIds(total);
  return normalizeQuizClearResult(input);
}

// 一瞬チャレンジの1回（既定：0.5秒・10択・10問・全曲・音源そろい・やり直し0回・全問正解）
function instant(overrides = {}) {
  return evaluateInstantChallengeAchievements({
    playDurationValue: "0.5",
    answerPoolSizeValue: "10",
    questionCountValue: "10",
    isCleared: true,
    noReplayUsed: false,
    categoryFilterValue: "all",
    playableSongCount: 84,
    catalogSongCount: 84,
    restartCount: 0,
    ...overrides,
  });
}

function storedWith(ids, at = "2026-08-30T03:00:00.000Z") {
  return { schemaVersion: 2, unlockedAchievementIds: ids, unlockedAtById: Object.fromEntries(ids.map((id) => [id, at])) };
}

export function runTitlesV473Tests() {
  // ===== §1 全曲の数は固定の 84 ではなく、アプリの曲の一覧から数える =====
  {
    const readyCount = countQuizCatalogSongs();
    assertEqual(readyCount > 0 && readyCount <= SONGS.length, true, "§1 全曲の数は songs.js の曲の一覧から数える（今の一覧の数）");
    // 新曲が1曲増えた一覧（テストの中だけ）：数が自動で1つ増える
    const withNewSong = [...SONGS, { ...SONGS[0], id: "v473-test-new-song", title: "テスト用の新曲" }];
    assertEqual(countQuizCatalogSongs(withNewSong), readyCount + 1, "§1 新曲が増えたら、全曲の数も自動で増える（固定の数を使わない）");
    // 音源の準備が無い（発売前などで songs.js に先に入れた）曲は、全曲の数に入れない（出題と同じ isQuizReadySong で数える）
    assertEqual(readyCount, SONGS.filter(isQuizReadySong).length, "§1 全曲の数＝音源の準備がある曲の数（発売前で音源が無い曲は入れない。出題と同じ決まり）");

    // 全曲が85曲になったとき：端末に84曲しか無ければ一瞬エースは取れない・85曲あれば取れる
    assertEqual(instant({ playableSongCount: 84, catalogSongCount: 85 }).includes("instant_ace"), false, "§1 全曲が85曲に増えて、端末が84曲なら一瞬エースは取れない");
    assertEqual(instant({ playableSongCount: 85, catalogSongCount: 85 }).includes("instant_ace"), true, "§1 全曲が85曲に増えて、端末も85曲なら一瞬エースが取れる");
    // マスター系も同じ：全曲が85曲になったら、84問では全曲に数えない
    assertEqual(evaluateDirectAchievements(quiz({ questionCountValue: "all", correctCount: 85, catalogSongCount: 85 })).includes("no_miss_master"), true, "§1 全曲85曲を85問ノーミス → イントロマスター");
    assertEqual(evaluateDirectAchievements(quiz({ questionCountValue: "all", correctCount: 84, catalogSongCount: 85 })).includes("no_miss_master"), false, "§1 全曲85曲のとき84問（1曲の音源が無い）ではイントロマスターにならない");

    // 新曲の追加で、前に取った称号は消えない（保存は足すだけ。取得日も変わらない）
    const before = storedWith(["instant_ace", "no_miss_master"]);
    const earned = instant({ playableSongCount: 84, catalogSongCount: 85 });
    const { progress } = mergeAchievementProgress(before, earned, "2027-01-01T00:00:00.000Z");
    assertEqual(progress.unlockedAchievementIds.includes("instant_ace"), true, "§1 全曲が増えて今は条件に届かなくても、前に取った一瞬エースは残る");
    assertEqual(progress.unlockedAtById.instant_ace, "2026-08-30T03:00:00.000Z", "§1 前に取った一瞬エースの取得日は変わらない");
    assertEqual(progress.unlockedAchievementIds.includes("no_miss_master"), true, "§1 前に取ったイントロマスターも残る");
  }

  // ===== §3 一瞬エースは今は「固定の10択」だけ =====
  {
    assertEqual(instant().includes("instant_ace"), true, "§3 0.5秒・10択・10問・全曲・やり直し0 → 一瞬エース");
    assertEqual(instant({ answerPoolSizeValue: "all" }).includes("instant_ace"), false, "§3 全曲検索では一瞬エースにならない（今は10択だけ）");
    assertEqual(
      instant({ answerPoolSizeValue: "all" }),
      // 【v474 titles・§1】一瞬マスターも10択だけになったので、全曲検索で取れるのはビギナー・チャレンジャーだけ
      ["instant_beginner", "instant_challenger"],
      "§3 全曲検索（聞き直しあり）では、チャレンジャー・ビギナーだけ（v474：マスターも10択だけ）"
    );
    const ace = getInstantChallengeTitleCondition("instant_ace");
    assertEqual(
      listInstantChallengeShortfalls(ace, { playDurationValue: "0.5", answerPoolSizeValue: "all", questionCount: 10, categoryFilterValue: "all", playableSongCount: 84, catalogSongCount: 84 }, { checkPlay: false }),
      ["answerPoolExact"],
      "§3 全曲検索で一瞬エースに挑戦：理由は「回答方式が10択ではない」"
    );
    assertEqual(
      listInstantChallengeShortfalls(ace, { playDurationValue: "0.5", answerPoolSizeValue: "4", questionCount: 10, categoryFilterValue: "all", playableSongCount: 84, catalogSongCount: 84 }, { checkPlay: false }),
      ["answerPool"],
      "§3 4択で一瞬エースに挑戦：理由は「回答候補が少ない」"
    );
    assertEqual(INSTANT_SHORTFALL_TEXT.answerPoolExact.includes("10択"), true, "§3 理由の文に「10択」と書く");
    // 【v474 titles・§5】帯の条件に「やり直す 0回」「もう一度聞く 0回」も並べるようになった
    assertEqual(summarizeTitleChallenge("instant_ace", "instantChallenge").conditions, "0.5秒・10択・10問以上・出題範囲は全曲・やり直す 0回", "§3 挑戦中の帯の条件：10択（以上を付けない）");
    assertEqual(
      summarizeTitleChallenge("instant_master", "instantChallenge").conditions,
      "0.5秒・10択・10問以上・出題範囲は全曲・もう一度聞く 0回・やり直す 0回",
      "§3 → v474 §1 一瞬マスターは10択・全曲・聞き直し0回・やり直し0回"
    );
    const radios = (values) => (name) => values[name] ?? null;
    assertEqual(
      checkSettingsForTitle(
        "instant_ace",
        "instantChallenge",
        radios({ "instant-challenge-play-duration": "0.5", "instant-challenge-answer-pool-size": "all", "instant-challenge-question-count": "10", "instant-challenge-category-filter": "all" }),
        { playableSongCount: 84, catalogSongCount: 84 }
      ),
      [INSTANT_SHORTFALL_TEXT.answerPoolExact],
      "§3 設定画面の帯：全曲検索を選ぶと一瞬エースは「回答方式が10択ではない」"
    );
    assertEqual(getAchievementById("instant_ace").challengeConditions.some((line) => line.includes("10択（全曲検索は対象外")), true, "§3 称号一覧の条件にも10択だけと書く");
    // 一発即答（即聞即答）との関係：全曲検索・聞き直し0回・全曲の音源そろい → 即聞即答・マスター・チャレンジャー・ビギナー（エースは10択だけ）
    assertEqual(
      instant({ answerPoolSizeValue: "all", noReplayUsed: true }),
      // 【v474 titles・§1】一瞬マスターは10択だけになったので、全曲検索の回には入らない
      ["instant_beginner", "instant_challenger", "instant_flash_answer"],
      "§1・§3 即聞即答は今までどおり。同じ回でチャレンジャー・ビギナーも取れる（v474：マスターは10択だけ）"
    );
    // 「もう一度聞く」は一瞬エースで禁止しない
    assertEqual(instant({ noReplayUsed: false }).includes("instant_ace"), true, "§1 「もう一度聞く」を使っても一瞬エースは取れる（やり直しの［やり直す］とは別）");
    assertEqual(instant({ restartCount: 1 }).includes("instant_ace"), false, "§1 ［やり直す］を1回使ったら一瞬エースは取れない");
  }

  // ===== §4 音源不足の抜け道（一瞬チャレンジ） =====
  {
    // 10問を選んでも音源が足りず5問しか出なかった → 実際の5問で判定（一瞬チャレンジは v472 から実際の問題数）
    assertEqual(instant({ questionCountValue: "5", categoryFilterValue: "title-track", playableSongCount: 5, catalogSongCount: 23 }), ["instant_beginner", "instant_challenger"], "§4 一瞬：10問を選んでも5問しか出なければ、5問までの称号だけ");
    // 即聞即答：全曲検索の候補は端末に音源がある曲だけ。音源10曲（全曲84曲）なら全曲検索＝10択と同じなので取れない
    assertEqual(instant({ answerPoolSizeValue: "all", noReplayUsed: true, playableSongCount: 10, catalogSongCount: 84 }).includes("instant_flash_answer"), false, "§4 即聞即答：音源が10曲しか無く全曲検索の候補が10曲なら取れない（抜け道をふさいだ）");
    assertEqual(instant({ answerPoolSizeValue: "all", noReplayUsed: true, categoryFilterValue: "title-track", playableSongCount: 23, catalogSongCount: 23 }).includes("instant_flash_answer"), true, "§4 即聞即答：出題範囲（表題曲のみ23曲）の音源が全部あれば、今までどおり取れる（カテゴリは問わない）");
    assertEqual(isInstantChallengeFullSearchPool({ playableSongCount: 22, catalogSongCount: 23 }), false, "§4 全曲検索の候補が1曲でも欠けたら、候補がそろっていない");
    const flash = getInstantChallengeTitleCondition("instant_flash_answer");
    assertEqual(
      listInstantChallengeShortfalls(flash, { playDurationValue: "0.5", answerPoolSizeValue: "all", questionCount: 10, categoryFilterValue: "all", playableSongCount: 10, catalogSongCount: 84, isCleared: true, noReplayUsed: true, restartCount: 0 }),
      ["searchPoolAudio"],
      "§4 即聞即答の取れなかった理由：全曲検索の候補がそろっていない"
    );
    // 【v474 titles・§1】一瞬マスターは出題範囲が全曲・全曲の音源がそろうことが条件になった（表題曲のみ・音源10曲では取れない）
    assertEqual(instant({ categoryFilterValue: "title-track", playableSongCount: 10, catalogSongCount: 23, noReplayUsed: true }).includes("instant_master"), false, "§4 → v474 一瞬マスター：表題曲のみ（音源10曲）では取れない");
  }

  // ===== §4 音源不足の抜け道（イントロ・アウトロ・ランダム再生・タイムアタック・歌詞の成長段階） =====
  {
    // 本人の例：20問を選んだが、音源不足で3問（アプリは4曲未満だと始められないので、実際は最小4問）しか出なかった
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "20", correctCount: 4 })), [], "§4 20問を選んで4問しか出なかった回は、20問の称号も5問の称号も取れない（以前はイントロエースまで取れていた）");
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "20", correctCount: 7 })), ["intro_beginner"], "§4 20問を選んで7問出た回は、5問のイントロビギナーだけ");
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "20", correctCount: 12 })), ["intro_beginner", "intro_challenger"], "§4 20問を選んで12問出た回は、10問まで");
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "20", correctCount: 20 })), ["intro_beginner", "intro_challenger", "intro_ace"], "§4 20問ちゃんと出て全問正解なら、下の段階も同時に取れる（今までどおり）");
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "50", correctCount: 50 })), ["intro_beginner", "intro_challenger", "intro_ace"], "§4 50問は20問以上なので3段階（v472 のまま）");
    // 全曲を選んでも音源が4曲なら4問 → 全曲の3段階一括にはしない
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "all", correctCount: 4 })), [], "§4 全曲を選んでも音源が4曲なら4問：成長段階は何も取れない（以前は3段階一括で取れていた）");
    assertEqual(evaluateGrowthTierAchievements(quiz({ questionCountValue: "all", correctCount: 84 })), ["intro_beginner", "intro_challenger", "intro_ace"], "§4 全曲84曲をノーミス → 3段階一括（今までどおり）");
    // 途中終了（ノーミスチャレンジの失敗）・ミスは取れない
    assertEqual(evaluateGrowthTierAchievements(quiz({ modeId: "timeAttack", questionCountValue: "20", correctCount: 9, wrongCount: 1, completed: false })), [], "§4 途中で終わった回は取れない");
    assertEqual(evaluateGrowthTierAchievements(quiz({ modeId: "lyricsQuiz", questionCountValue: "10", correctCount: 9, skippedCount: 1 })), [], "§4 スキップがあると取れない");
    // ほかのモードも同じ
    ["outroQuiz", "randomPlayback", "timeAttackRandomPlayback", "timeAttackOutro", "lyricsQuiz"].forEach((modeId) => {
      assertEqual(evaluateGrowthTierAchievements(quiz({ modeId, questionCountValue: "20", correctCount: 4 })), [], `§4 ${modeId}：20問を選んで4問だけの回は取れない`);
    });
  }

  // ===== §4 マスター系の「全曲」 =====
  {
    const master = (overrides) => evaluateDirectAchievements(quiz({ questionCountValue: "all", correctCount: 84, averageResponseMs: 1500, ...overrides }));
    assertEqual(master({}), ["intro_beginner", "intro_challenger", "intro_ace", "no_miss_master", "lightning_fast"], "§4 全曲84曲を84問・平均1.5秒ノーミス → 成長3段階・イントロマスター・電光石火");
    assertEqual(master({ correctCount: 4 }), [], "§4 全曲を選んでも音源が4曲（4問）なら、イントロマスター・電光石火は取れない（抜け道をふさいだ）");
    assertEqual(master({ correctCount: 83 }).includes("no_miss_master"), false, "§4 1曲でも音源が欠けた（83問）ならイントロマスターは取れない");
    assertEqual(master({ catalogSongCount: null }).includes("no_miss_master"), false, "§4 全曲の数が分からない（古い呼び出し）ときは、満たしたことにしない");
    assertEqual(master({ modeId: "timeAttack" }).includes("no_miss_master"), true, "§4 タイムアタック（イントロ）の全曲84問もイントロマスター");
    assertEqual(master({ modeId: "outroQuiz" }), ["outro_beginner", "outro_challenger", "outro_ace", "outro_master", "complete_finale"], "§4 アウトロ全曲84問 → アウトロマスター・完全終曲");
    assertEqual(master({ modeId: "outroQuiz", correctCount: 10 }), ["outro_beginner", "outro_challenger"], "§4 アウトロ：全曲を選んでも10問だけなら、10問までの成長段階だけ（マスター・完全終曲は無し）");
    assertEqual(master({ modeId: "randomPlayback" }), ["shuffle_beginner", "shuffle_challenger", "shuffle_ace", "full_chorus_master", "melody_ace"], "§4 ランダム再生全曲84問 → シャッフルマスター・絶対音感");
    assertEqual(master({ modeId: "randomPlayback", correctCount: 30 }).includes("full_chorus_master"), false, "§4 ランダム再生：全曲を選んでも30問ならシャッフルマスターは取れない");
    assertEqual(master({ categoryFilterValue: "title-track", correctCount: 23, catalogSongCount: 84 }), ["intro_beginner", "intro_challenger", "intro_ace"], "§4 表題曲のみの全曲（23問）は全曲ではない：成長段階だけ（v472 のまま）");
    // 歌詞クイズ：端末に歌詞がある曲の数で確かめる（答えが1曲に決まらない行を除くので、問題数は全曲の数より少ないことがある）
    const lyrics = (overrides) =>
      evaluateDirectAchievements(
        quiz({ modeId: "lyricsQuiz", questionCountValue: "all", answerPoolSizeValue: "all", correctCount: 80, catalogSongCount: 83, playableSongCount: 83, catalogSongIds: testSongIds(80), maxHintLevelByQuestion: new Array(80).fill(1), ...overrides })
      );
    assertEqual(lyrics({}), ["lyric_beginner", "lyric_challenger", "lyric_ace", "song_master", "lyric_master"], "§4 歌詞：全曲83曲の歌詞がそろい、全曲（出題できる80問）をノーミス → リリックマスター・完全記憶");
    assertEqual(lyrics({ playableSongCount: 82 }).includes("song_master"), false, "§4 歌詞：端末に歌詞が1曲足りないと、リリックマスターは取れない");
    assertEqual(lyrics({ playableSongCount: null }).includes("song_master"), false, "§4 歌詞：歌詞の数が渡らないときは問題数で確かめる（80問＜83曲なので全曲にしない＝安全な側）");
    assertEqual(lyrics({ playableSongCount: 10, correctCount: 10, maxHintLevelByQuestion: new Array(10).fill(1) }), ["lyric_beginner", "lyric_challenger"], "§4 歌詞：端末に歌詞が10曲だけなら、全曲を選んでも10問までの成長段階だけ");
    // 【v474 titles・§3】問題数と数だけの古い呼び出し（曲の id が無い）は、確かめられないので全曲にしない
    assertEqual(hasFullCatalogCoverage({ totalQuestions: 84, catalogSongCount: 84, playableSongCount: null }), false, "§4 → v474 曲の id が無い（数だけの）呼び出しは全曲にしない");
    assertEqual(hasFullCatalogCoverage({ totalQuestions: 0, askedSongIds: [], catalogSongIds: testSongIds(83), catalogSongCount: 83, playableSongCount: 83 }), false, "§4 1問も出ていない回は全曲ではない");
  }

  // ===== §5 起動時の後付け（一瞬チャレンジのクリア記録から） =====
  {
    const records = [
      { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCountValue: "10", clearedAt: "2026-09-10T00:00:00.000Z" },
      { playDurationValue: "0.5", answerPoolSizeValue: "all", questionCountValue: "10", clearedAt: "2026-09-05T00:00:00.000Z", noReplayClearedAt: "2026-09-05T00:00:00.000Z" },
      { playDurationValue: "1", answerPoolSizeValue: "4", questionCountValue: "5", clearedAt: "2026-09-01T00:00:00.000Z" },
    ];
    const backfill = collectInstantChallengeBackfill(records);
    // 【v474 titles・§1】一瞬マスターも後付けしない（新しい条件の範囲・音源・やり直し・聞き直しが記録に無い）
    assertEqual(backfill.map((entry) => entry.id), ["instant_beginner", "instant_challenger"], "§5 → v474 後から付けるのはビギナー・チャレンジャーだけ（エース・マスター・即聞即答は付けない）");
    assertEqual(backfill.find((entry) => entry.id === "instant_challenger").unlockedAt, "2026-09-01T00:00:00.000Z", "§5 後付けの取得日は、その条件を満たした一番早いクリアの日");
    const { progress, added } = mergeBackfilledAchievements(storedWith(["instant_beginner"], "2026-08-31T00:00:00.000Z"), backfill);
    assertEqual(added, ["instant_challenger"], "§5 もう持っている称号には触らない");
    assertEqual(progress.unlockedAtById.instant_beginner, "2026-08-31T00:00:00.000Z", "§5 もう持っている称号の取得日は変えない");
    assertEqual(mergeBackfilledAchievements(progress, backfill).added, [], "§5 何度起動しても同じ（2回目は何も足さない＝バックアップの同期も起きない）");
    // 問題数が分からない古い記録（schemaVersion 1）は使わない
    assertEqual(collectInstantChallengeBackfill([{ playDurationValue: "0.5", answerPoolSizeValue: "10", clearedAt: "2026-08-30T00:00:00.000Z" }]), [], "§5 問題数の無い古い記録からは付けない");
  }

  // ===== §6 一瞬チャレンジ以外の結果画面：挑戦中の称号が取れなかった理由 =====
  {
    // 理由が0個 ⇔ 判定がその称号を返す（いろいろな回で確かめる）
    const titleIds = [
      "intro_beginner", "intro_challenger", "intro_ace", "outro_beginner", "outro_ace", "shuffle_challenger", "lyric_ace",
      "no_miss_master", "lightning_fast", "outro_master", "complete_finale", "full_chorus_master", "melody_ace", "song_master", "lyric_master",
    ];
    const modes = ["intro", "timeAttack", "outroQuiz", "timeAttackOutro", "randomPlayback", "timeAttackRandomPlayback", "lyricsQuiz"];
    let checked = 0;
    let mismatches = 0;
    modes.forEach((modeId) => {
      [["5", 5], ["20", 4], ["20", 20], ["all", 84], ["all", 30]].forEach(([questionCountValue, count]) => {
        ["all", "title-track"].forEach((categoryFilterValue) => {
          [0, 1].forEach((wrong) => {
            [1500, 2500].forEach((averageResponseMs) => {
              ["all", "4"].forEach((answerPoolSizeValue) => {
                [1, 2].forEach((hint) => {
                  const result = quiz({
                    modeId, questionCountValue, categoryFilterValue, correctCount: count - wrong, wrongCount: wrong, averageResponseMs,
                    answerPoolSizeValue: modeId === "lyricsQuiz" ? answerPoolSizeValue : null,
                    maxHintLevelByQuestion: modeId === "lyricsQuiz" ? new Array(count).fill(hint) : null,
                  });
                  const earned = evaluateDirectAchievements(result);
                  titleIds.forEach((id) => {
                    const reasons = listQuizTitleShortfalls(id, result);
                    if (reasons === null) return;
                    checked += 1;
                    if ((reasons.length === 0) !== earned.includes(id)) mismatches += 1;
                  });
                });
              });
            });
          });
        });
      });
    });
    assertEqual(checked > 1000 && mismatches === 0, true, `§6 理由が0個 ⇔ 判定がその称号を返す（${checked}通りで食い違い ${mismatches}）`);

    assertEqual(listQuizTitleShortfalls("no_miss_master", quiz({ questionCountValue: "all", correctCount: 4 })), ["catalogAudio"], "§6 イントロマスター：全曲を選んだが音源が4曲 → 「全曲の音源がそろっていない」");
    assertEqual(listQuizTitleShortfalls("no_miss_master", quiz({ questionCountValue: "20", categoryFilterValue: "title-track", correctCount: 20 })), ["countNotAll", "categoryNotAll"], "§6 出題数とカテゴリの両方がずれていれば、両方出す");
    assertEqual(listQuizTitleShortfalls("intro_ace", quiz({ questionCountValue: "20", correctCount: 4 })), ["questionCount"], "§6 イントロエース：20問を選んだが4問しか出なかった → 「実際に出題された問題数が足りない」");
    assertEqual(listQuizTitleShortfalls("lightning_fast", quiz({ questionCountValue: "all", correctCount: 84, averageResponseMs: 2000 })), ["speed"], "§6 電光石火：平均が遅い");
    assertEqual(listQuizTitleShortfalls("lyric_master", quiz({ modeId: "lyricsQuiz", questionCountValue: "all", answerPoolSizeValue: "all", correctCount: 80, catalogSongCount: 83, playableSongCount: 83, catalogSongIds: testSongIds(80), maxHintLevelByQuestion: [1, 2, ...new Array(78).fill(1)] })), ["hint"], "§6 完全記憶：ヒント2を使った問題がある");
    assertEqual(listQuizTitleShortfalls("intro_beginner", quiz({ correctCount: 5 }), { audioErrorBlocked: true }), ["audioError"], "§6 音源エラーでとばした回（記録に入らない）はそれを理由に出す");
    assertEqual(listQuizTitleShortfalls("lyric_ace", quiz({ modeId: "intro" })), null, "§6 別のゲームの称号には理由を出さない");
    assertEqual(QUIZ_SHORTFALL_TEXT.speed.includes("1.7秒"), true, "§6 速さの理由の文は判定と同じしきい値（1.7秒）から作る");

    const challenge = { achievementId: "intro_ace", groupKey: "intro" };
    assertEqual(
      describeQuizTitleChallengeOutcome(quiz({ questionCountValue: "20", correctCount: 4 }), {}, challenge),
      "挑戦中の「イントロエース」は、今回は条件に届きませんでした：実際に出題された問題数が足りない",
      "§6 結果画面の1行（イントロエースに挑戦して、音源不足で4問だけだった）"
    );
    assertEqual(describeQuizTitleChallengeOutcome(quiz({ questionCountValue: "20", correctCount: 20 }), {}, challenge), null, "§6 届いたときは何も出さない（獲得の演出が出る）");
    assertEqual(describeQuizTitleChallengeOutcome(quiz({ questionCountValue: "20", correctCount: 4 }), {}, null), null, "§6 挑戦していないふだんのプレイでは何も出さない");
    assertEqual(describeQuizTitleChallengeOutcome(quiz({ modeId: "timeAttack", questionCountValue: "20", correctCount: 4 }), {}, challenge), null, "§6 イントロクイズで挑戦中に、タイムアタックで遊んだ結果には出さない");
    assertEqual(
      describeQuizTitleChallengeOutcome(quiz({ modeId: "timeAttack", questionCountValue: "20", correctCount: 19, wrongCount: 1 }), {}, { achievementId: "intro_ace", groupKey: "timeAttackIntro" })?.includes("ミス・スキップ・答えを見るがあった"),
      true,
      "§6 タイムアタックから挑戦した回は、タイムアタックの結果に出す"
    );
    assertEqual(
      describeQuizTitleChallengeOutcome(quiz({ modeId: "lyricsQuiz", questionCountValue: "all", categoryFilterValue: "all", answerPoolSizeValue: "10", correctCount: 80, catalogSongCount: 83, playableSongCount: 83, catalogSongIds: testSongIds(80), maxHintLevelByQuestion: new Array(80).fill(1) }), {}, { achievementId: "song_master", groupKey: "lyricsQuiz" }),
      "挑戦中の「リリックマスター」は、今回は条件に届きませんでした：回答方式が全曲検索ではない",
      "§6 歌詞クイズ：回答方式がずれていた"
    );
    // 一瞬チャレンジの理由（v472）はそのまま
    assertEqual(
      describeInstantChallengeOutcome(
        { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCount: 10, isCleared: true, completed: true, noReplayUsed: false, categoryFilterValue: "all", playableSongCount: 84, catalogSongCount: 84, restartCount: 1 },
        { achievementId: "instant_ace", groupKey: "instantChallenge" }
      ),
      "挑戦中の「一瞬エース」は、今回は条件に届きませんでした：途中で［やり直す］を使った",
      "§6 一瞬チャレンジの理由の1行は v472 のまま"
    );
  }

  // ===== §2 一瞬マスターの位置付け（説明に書いた） =====
  {
    const master = getAchievementById("instant_master");
    assertEqual(master.category, "masterPath", "§2 一瞬マスターはマスター称号の欄（category は変えない）");
    assertEqual(master.challengeConditions.some((line) => line.includes("＝LOVEマスターの条件（4つのマスター）には入りません")), true, "§2 一瞬マスターは＝LOVEマスターの条件に入らないことを書いた");
    assertEqual(getAchievementById("equal_love_master").compositeOf.includes("instant_master"), false, "§2 ＝LOVEマスターの条件は変えていない（一瞬マスターは入らない）");
    assertEqual(ACHIEVEMENTS.map((a) => a.id).filter((id) => id.startsWith("instant_")), ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"], "§2 称号 ID は変えていない");
  }
}
