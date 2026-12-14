// v451 battle係（2026-12-15）の直しのテスト。
// - P3：回答時間の起点は、その問題で曲が最初に鳴り始めた瞬間の1回だけ（一時停止→再開で置き直さない）。
// - P4：続けて遊んだとき、前の回の曲を後回しにする（1人用）／ホストが前の試合と重なりの少ない seed を選ぶ（オンライン）。
// - §4：歌詞クイズ対戦で開いたヒントの段階を、閉じて戻っても戻す。音源を使う対戦の参加者側の版の確認。
// - §4 互換：歌詞クイズ対戦の版の値が変わっても（lyrics2 係が上げても）、版違いを見つけて理由を出せること。
// - P5：クイズの出題・正解を作るファイルが、センターのデータ（推定を含む）を読んでいないこと。
// 歌詞本文は使わない（歌詞の照合は曲IDとダミーのハッシュだけ）。
import { assertEqual } from "./test-utils.js";
import {
  gameState,
  markPlaybackStarted,
  markAudiblePlaybackStarted,
  pauseAnswerTimer,
  resumeAnswerTimer,
  isAnswerTimerPaused,
  getElapsedMsSincePlaybackStart,
} from "../js/state.js";
import {
  pickSongsAvoidingRecent,
  chooseSeedAvoidingRecentSongs,
  chooseOnlineMatchSeed,
  buildQuizQuestionsAvoidingRecent,
  getRecentQuestionSongs,
  clearRecentQuestionSongsForTest,
  scoreRepeat,
  SEED_CANDIDATE_COUNT,
} from "../js/questionRepeatAvoidance.js";
import { buildQuestionsForMode, usesQuizCatalogCompatibility } from "../js/battleModes/index.js";
import { defaultSettings as defaultTimeAttackBattleSettings } from "../js/battleModes/timeAttackBattleMode.js";
import { createSeededRandom } from "../js/seededRandom.js";
import {
  saveOpenedHintLevel,
  loadOpenedHintLevel,
  resolveInitialOpenedHintLevel,
  ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY,
} from "../js/onlineLyricsHintProgress.js";
import {
  resolveQuizCatalogGuestGate,
  computeQuizCatalogSignature,
  LEGACY_QUIZ_CATALOG_SIGNATURE,
} from "../js/onlineBattleQuizCatalog.js";
import {
  buildLyricsBattleCapabilityFromHashes,
  evaluateLyricsBattleCompatibility,
  describeCompatProblem,
  COMPAT_PROBLEM,
  LYRICS_QUESTION_ENGINE_VERSION,
} from "../js/lyricsQuizBattleCompatibility.js";
import { LYRICS_UNIQUENESS_RULES_VERSION } from "../js/lyricsQuestionUniqueness.js";

function fakeStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

function fakeSongs(count) {
  return Array.from({ length: count }, (_, i) => ({ id: `s${i + 1}`, title: `曲${i + 1}` }));
}

// ===== P3：回答時間の起点 =====
function runAnswerTimerTests() {
  markPlaybackStarted(); // 問題を出した（暫定の起点）
  assertEqual(gameState.answerTimerAudibleConfirmed, false, "P3：問題を出した直後は、まだ「鳴り始めた」記録が無い");
  assertEqual(markAudiblePlaybackStarted(), true, "P3：最初の playing で起点を置く（true＝最初の記録）");
  const firstStart = gameState.answerTimerStartMs;
  pauseAnswerTimer(); // 効果音設定パネルを開いた（音も止まる）
  assertEqual(isAnswerTimerPaused(), true, "P3：パネルを開いている間は計測が止まっている");
  const pausedA = getElapsedMsSincePlaybackStart();
  const pausedB = getElapsedMsSincePlaybackStart();
  assertEqual(pausedA === pausedB, true, "P3：止めている間は回答時間が増えない");
  // 再開すると audio 要素から playing がもう一度届く（以前はここで起点が今へ置き直され、聴いた時間が消えていた）
  assertEqual(markAudiblePlaybackStarted(), false, "P3：2回目の playing（一時停止からの再開）では起点を置き直さない");
  assertEqual(gameState.answerTimerStartMs, firstStart, "P3：2回目の playing のあとも、起点は最初に鳴り始めた時刻のまま");
  resumeAnswerTimer();
  assertEqual(isAnswerTimerPaused(), false, "P3：パネルを閉じたら計測を続ける");
  assertEqual(gameState.answerTimerStartMs >= firstStart, true, "P3：止めていた時間の分だけ起点を後ろへずらす（止める前の時間は残る）");
  assertEqual(getElapsedMsSincePlaybackStart() >= pausedA, true, "P3：再開後の回答時間は、止める前の時間より短くならない");

  // 次の問題では、また最初の playing で起点を置く
  markPlaybackStarted();
  assertEqual(markAudiblePlaybackStarted(), true, "P3：次の問題では、最初の playing でまた起点を置く");

  // 読み込み中にパネルを開き、開いている間に鳴り始めた場合：止めた時刻を起点にそろえる（マイナスにならない）
  markPlaybackStarted();
  pauseAnswerTimer();
  markAudiblePlaybackStarted();
  assertEqual(getElapsedMsSincePlaybackStart(), 0, "P3：パネルを開いている間に鳴り始めたら、閉じるまで回答時間は0のまま");
  resumeAnswerTimer();
  assertEqual(getElapsedMsSincePlaybackStart() >= 0, true, "P3：閉じたあとも回答時間はマイナスにならない");

  // 計測が始まっていない（再生に失敗した等）なら null のまま
  gameState.answerTimerStartMs = null;
  gameState.answerTimerPausedAtMs = null;
  assertEqual(getElapsedMsSincePlaybackStart(), null, "P3：計測が始まっていないときは null（今までどおり）");
  pauseAnswerTimer();
  assertEqual(isAnswerTimerPaused(), false, "P3：計測が始まっていないときは、止める操作も何もしない");
}

// ===== P4：1人用（前の回の曲を後回しにする） =====
function runSoloRepeatAvoidanceTests() {
  const pool23 = fakeSongs(23);
  const random = createSeededRandom(20261215);
  let overlapTotal = 0;
  let firstRepeatsLast = 0;
  let previous = [];
  let allDistinct = true;
  for (let run = 0; run < 2000; run++) {
    const recentSongIds = previous;
    const picked = pickSongsAvoidingRecent(pool23, 5, { recentSongIds, previousLastSongId: previous[previous.length - 1] ?? null }, random);
    const ids = picked.map((song) => song.id);
    overlapTotal += scoreRepeat(ids, recentSongIds).overlap;
    if (previous.length > 0 && ids[0] === previous[previous.length - 1]) firstRepeatsLast += 1;
    if (new Set(ids).size !== 5) allDistinct = false;
    previous = ids;
  }
  assertEqual(allDistinct, true, "P4：1回の中で同じ曲は出ない（2,000回すべて5曲とも別の曲）");
  assertEqual(overlapTotal, 0, "P4：23曲から5問なら、続けて2,000回遊んでも前の回と同じ曲は0回（以前は平均1.08曲）");
  assertEqual(firstRepeatsLast, 0, "P4：直前の回の最後の曲が、次の回の最初に来ることは無い");

  // 候補が少ないとき：遊べなくしない（必ず必要な曲数がそろう）
  const pool6 = fakeSongs(6);
  const few = pickSongsAvoidingRecent(pool6, 5, { recentSongIds: ["s1", "s2", "s3", "s4", "s5"], previousLastSongId: "s5" }, createSeededRandom(1));
  assertEqual([few.length, new Set(few.map((s) => s.id)).size], [5, 5], "P4：6曲から5問で前の回が5曲でも、5問そろう（重複なし）");
  assertEqual(few.some((s) => s.id === "s6"), true, "P4：前の回に出なかった曲（1曲）は必ず入る");
  assertEqual(few[0].id === "s5", false, "P4：候補が少なくても、直前の回の最後の曲から始めない");
  const pool4 = fakeSongs(4);
  const all4 = pickSongsAvoidingRecent(pool4, 4, { recentSongIds: ["s1", "s2", "s3", "s4"], previousLastSongId: "s4" }, createSeededRandom(2));
  assertEqual([all4.length, all4[0].id === "s4"], [4, false], "P4：4曲だけ（全部前の回と同じ）でも4問そろい、最後の曲から始めない");
  const one = pickSongsAvoidingRecent(fakeSongs(1), 1, { recentSongIds: ["s1"], previousLastSongId: "s1" }, createSeededRandom(3));
  assertEqual(one.map((s) => s.id), ["s1"], "P4：1曲しかなければ、その曲を出す（入れ替えられないので落ちない）");

  // 長く遊んだときに、曲の出やすさが偏らない（どの曲もほぼ同じ回数）
  const counts = new Map(pool23.map((s) => [s.id, 0]));
  previous = [];
  const r2 = createSeededRandom(77);
  for (let run = 0; run < 23000; run++) {
    const ids = pickSongsAvoidingRecent(pool23, 5, { recentSongIds: previous, previousLastSongId: previous[previous.length - 1] ?? null }, r2).map((s) => s.id);
    ids.forEach((id) => counts.set(id, counts.get(id) + 1));
    previous = ids;
  }
  const values = [...counts.values()];
  const expected = (23000 * 5) / 23;
  assertEqual(Math.min(...values) > expected * 0.95 && Math.max(...values) < expected * 1.05, true, "P4：23,000回遊んでも、どの曲も出る回数は平均の±5%以内（前の回を避けても偏らない）");

  // buildQuizQuestionsAvoidingRecent：選択肢は4択・正解を含む、前の回を覚える
  clearRecentQuestionSongsForTest();
  const q1 = buildQuizQuestionsAvoidingRecent(pool23, 5, "test-intro", createSeededRandom(5));
  const q2 = buildQuizQuestionsAvoidingRecent(pool23, 5, "test-intro", createSeededRandom(6));
  const q1Ids = q1.map((q) => q.song.id);
  assertEqual(q2.filter((q) => q1Ids.includes(q.song.id)).length, 0, "P4：同じモードの次の回は、前の回の曲を避ける（アプリを開いている間だけ覚える）");
  assertEqual(q2.every((q) => q.choices.length === 4 && q.choices.some((c) => c.id === q.song.id)), true, "P4：選択肢は今までどおり4択で、正解を含む");
  assertEqual(getRecentQuestionSongs("test-intro").recentSongIds, q2.map((q) => q.song.id), "P4：覚えるのは直前の1回の曲だけ");
  assertEqual(getRecentQuestionSongs("test-other").recentSongIds, [], "P4：モードが違えば、前の回として扱わない");
  clearRecentQuestionSongsForTest();
}

// ===== P4：オンライン（ホストが seed を選ぶ。全員の問題の作り方は変えない） =====
function runOnlineSeedChoiceTests() {
  const settings = defaultTimeAttackBattleSettings(); // 表題曲・5問
  const songIdsOf = (seed) => buildQuestionsForMode("timeAttack", settings, seed, 3).filter((q) => !q.isReserve).map((q) => q.song.id);
  const random = createSeededRandom(4242);
  const nextSeed = () => Math.floor(random() * 2 ** 32);
  let overlapBefore = 0;
  let overlapAfter = 0;
  let firstWasCandidate = true;
  const TRIALS = 300;
  for (let t = 0; t < TRIALS; t++) {
    const previousSeed = nextSeed();
    const candidateSeeds = Array.from({ length: SEED_CANDIDATE_COUNT }, nextSeed);
    const previousIds = songIdsOf(previousSeed);
    overlapBefore += scoreRepeat(songIdsOf(candidateSeeds[0]), previousIds).overlap; // 今までの作り＝最初の乱数
    const chosen = chooseOnlineMatchSeed({ gameMode: "timeAttack", previousSettings: settings, previousSeed, nextSettings: settings, candidateSeeds, buildQuestions: buildQuestionsForMode });
    if (!candidateSeeds.includes(chosen)) firstWasCandidate = false;
    overlapAfter += scoreRepeat(songIdsOf(chosen), previousIds).overlap;
  }
  assertEqual(firstWasCandidate, true, "P4（オンライン）：選ぶ seed は必ず候補の乱数のどれか（形は今までと同じ 32bit の seed）");
  assertEqual(overlapAfter < overlapBefore / 5, true, `P4（オンライン）：再戦で前の試合と同じ曲の数 ${overlapBefore}→${overlapAfter}（${TRIALS}試合、表題曲5問）`);

  // 全員が同じ問題になる：選んだ seed から作った問題は、どの端末で作っても同じ（作り方は変えていない）
  const chosen = chooseOnlineMatchSeed({ gameMode: "timeAttack", previousSettings: settings, previousSeed: 1, nextSettings: settings, candidateSeeds: [11, 12, 13], buildQuestions: buildQuestionsForMode });
  const deviceA = JSON.stringify(buildQuestionsForMode("timeAttack", settings, chosen, 3).map((q) => [q.song.id, q.choices.map((c) => c.id)]));
  const deviceB = JSON.stringify(buildQuestionsForMode("timeAttack", settings, chosen, 3).map((q) => [q.song.id, q.choices.map((c) => c.id)]));
  assertEqual(deviceA === deviceB, true, "P4（オンライン）：選んだ seed から作る問題・選択肢は、全員同じ");

  // 前の試合が無い・問題を作れないモード（歌詞の読み込みが要る）は、最初の候補＝今までと同じ
  assertEqual(chooseOnlineMatchSeed({ gameMode: "timeAttack", previousSettings: null, previousSeed: null, nextSettings: settings, candidateSeeds: [7, 8, 9], buildQuestions: buildQuestionsForMode }), 7, "P4（オンライン）：はじめての試合は最初の候補（今までと同じ）");
  assertEqual(chooseOnlineMatchSeed({ gameMode: "lyricsQuiz", previousSettings: {}, previousSeed: 5, nextSettings: {}, candidateSeeds: [7, 8, 9], buildQuestions: buildQuestionsForMode }), 7, "P4（オンライン）：歌詞クイズ対戦（ここでは問題を作れない）は最初の候補（今までと同じ）");
  assertEqual(chooseSeedAvoidingRecentSongs({ candidateSeeds: [3, 4], buildSongIdsForSeed: () => { throw new Error("x"); }, recentSongIds: ["a"] }), 3, "P4（オンライン）：問題を作るときに失敗しても、最初の候補で開始できる");
}

// ===== §4：歌詞クイズ対戦で開いたヒントの段階 =====
function runHintProgressTests() {
  const storage = fakeStorage();
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 2 }, storage), 1, "§4：記録が無ければヒント1から");
  saveOpenedHintLevel({ matchId: "m1", questionIndex: 2, openedLevel: 3 }, storage);
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 2 }, storage), 3, "§4：同じ試合の同じ問題へ（閉じて開き直して）戻ったら、開いていたヒント3から（以前は1に戻り、少ないヒントの点数で答えられた）");
  saveOpenedHintLevel({ matchId: "m1", questionIndex: 2, openedLevel: 2 }, storage);
  assertEqual(loadOpenedHintLevel({ matchId: "m1", questionIndex: 2 }, storage), 3, "§4：同じ問題の中で、段階は下がらない");
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 3 }, storage), 1, "§4：次の問題はヒント1から");
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m2", questionIndex: 2 }, storage), 1, "§4：別の試合（再戦）の同じ番号の問題はヒント1から");
  storage.setItem(ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY, "{壊れたデータ");
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 2 }, storage), 1, "§4：記録が壊れていても落ちずにヒント1から");
  storage.setItem(ONLINE_LYRICS_HINT_PROGRESS_STORAGE_KEY, JSON.stringify({ v: 1, matchId: "m1", questionIndex: 2, openedLevel: 99 }));
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 2 }, storage), 1, "§4：範囲外の段階は使わない");
  const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  saveOpenedHintLevel({ matchId: "m1", questionIndex: 0, openedLevel: 2 }, throwing);
  assertEqual(resolveInitialOpenedHintLevel({ matchId: "m1", questionIndex: 0 }, throwing), 1, "§4：保存できない端末でも落ちない（今までどおりヒント1から）");
}

// ===== §4 互換：音源を使う対戦の参加者側の確認 =====
function runQuizCatalogGuestGateTests() {
  const mine = computeQuizCatalogSignature();
  const hostNew = { name: "ホスト", quizCatalog: { v: 1, signature: mine }, availableAudioSongIds: [] };
  assertEqual(resolveQuizCatalogGuestGate({ hostUid: "H", players: { H: hostNew }, mySignature: mine }).canReady, true, "§4互換：ホストと同じ曲の一覧なら準備完了にできる");
  const hostOther = { name: "ホスト", quizCatalog: { v: 1, signature: "deadbeef" }, availableAudioSongIds: [] };
  const blocked = resolveQuizCatalogGuestGate({ hostUid: "H", players: { H: hostOther }, mySignature: mine });
  assertEqual([blocked.canReady, /更新/.test(blocked.message), /ホスト（ホストさん）/.test(blocked.message)], [false, true, true], "§4互換：ホストと曲の一覧が違えば準備完了にできず、理由と「更新」を出す");
  const hostLegacy = { name: "古い", availableAudioSongIds: ["a"] }; // 署名を書かない古いアプリ
  assertEqual(resolveQuizCatalogGuestGate({ hostUid: "H", players: { H: hostLegacy }, mySignature: LEGACY_QUIZ_CATALOG_SIGNATURE }).canReady, true, "§4互換：古いホストでも、曲の一覧が同じ（今の状態）なら止めない");
  const legacyBlocked = resolveQuizCatalogGuestGate({ hostUid: "H", players: { H: hostLegacy }, mySignature: "0000beef" });
  assertEqual([legacyBlocked.canReady, /古い版/.test(legacyBlocked.message)], [false, true], "§4互換：古いホスト（署名なし）で曲の一覧が違えば、無言で始まらないよう準備完了にできない");
  assertEqual(resolveQuizCatalogGuestGate({ hostUid: "H", players: { H: { name: "まだ" } }, mySignature: "0000beef" }).canReady, true, "§4互換：ホストの報告がまだ届いていない間は止めない（確認中）");
  assertEqual(mine, LEGACY_QUIZ_CATALOG_SIGNATURE, "§4互換：今の版の曲の一覧は、古いアプリ（v448以前）と同じ（＝今は誰も止められない）");
  assertEqual(
    ["timeAttack", "randomPlayback", "outroQuiz", "instantBattle", "instantCoop", "lyricsQuiz"].map(usesQuizCatalogCompatibility),
    [true, true, true, true, true, false],
    "§4互換：曲の一覧の確認を使うのは音源を使う5モード（歌詞クイズ対戦は歌詞の版の確認を使う）"
  );
}

// ===== §4 互換：歌詞クイズ対戦の版の値が変わっても、版違いを見つける =====
function runLyricsVersionBumpTests() {
  const songPool = ["s1", "s2"];
  const base = buildLyricsBattleCapabilityFromHashes({ checkedSongIds: songPool, songHashById: { s1: "aaaa", s2: "bbbb" } });
  const settings = { lyricsUniquenessRulesVersion: LYRICS_UNIQUENESS_RULES_VERSION };
  const room = (hostCap, guestCap, roomSettings = settings) =>
    evaluateLyricsBattleCompatibility({
      settings: roomSettings,
      songPool,
      hostUid: "H",
      players: { H: { name: "ホスト", lyricsCoverage: { capability: hostCap } }, G: { name: "参加者", lyricsCoverage: { capability: guestCap } } },
    });
  assertEqual(room(base, base).ok, true, "§4互換（歌詞）：同じ版・同じ歌詞データなら開始できる");
  const bumped = { ...base, engineVersion: LYRICS_QUESTION_ENGINE_VERSION + 1 };
  const guestNewer = room(base, bumped);
  assertEqual(guestNewer.problems.map((p) => [p.uid, p.kind]), [["G", COMPAT_PROBLEM.HOST_APP_OUTDATED]], "§4互換（歌詞）：参加者だけ問題生成の版が上がった → 「ホストのアプリが古い」");
  const hostNewer = room(bumped, base);
  assertEqual(hostNewer.problems.map((p) => [p.uid, p.kind]), [["G", COMPAT_PROBLEM.OUTDATED_APP]], "§4互換（歌詞）：ホストだけ版が上がった → 「参加者のアプリが古い」");
  assertEqual(room(bumped, bumped).ok, true, "§4互換（歌詞）：全員が上がった版なら開始できる（版の値を固定で比べていない）");
  const rulesBumped = { ...base, uniquenessRulesVersion: LYRICS_UNIQUENESS_RULES_VERSION + 1 };
  const rulesRoom = room(rulesBumped, base, { lyricsUniquenessRulesVersion: LYRICS_UNIQUENESS_RULES_VERSION + 1 });
  assertEqual(rulesRoom.problems.some((p) => p.uid === "G" && p.kind === COMPAT_PROBLEM.OUTDATED_APP), true, "§4互換（歌詞）：除外ルールの版が上がった部屋に古い参加者 → 「アプリが古い」");
  const lyricsDiff = room(base, buildLyricsBattleCapabilityFromHashes({ checkedSongIds: songPool, songHashById: { s1: "aaaa" } }));
  const message = describeCompatProblem(lyricsDiff.problems[0], { displayNameByUid: { G: "参加者" }, viewerUid: "H", hostUid: "H" });
  assertEqual([lyricsDiff.problems[0].kind, lyricsDiff.problems[0].count, /歌詞データを入れて/.test(message)], [COMPAT_PROBLEM.MISSING_LYRICS, 1, true], "§4互換（歌詞）：歌詞データが無い曲があれば、曲数と入れ方を出して止める");
  const noCapability = evaluateLyricsBattleCompatibility({ settings, songPool, hostUid: "H", players: { H: { lyricsCoverage: { capability: base } }, G: { lyricsCoverage: {} } } });
  assertEqual(noCapability.problems.map((p) => p.kind), [COMPAT_PROBLEM.OUTDATED_APP], "§4互換（歌詞）：識別情報（capability）を書かない古いアプリ → 「アプリが古い」で止める");
}

export function runV451BattleFairnessTests() {
  runAnswerTimerTests();
  runSoloRepeatAvoidanceTests();
  runOnlineSeedChoiceTests();
  runHintProgressTests();
  runQuizCatalogGuestGateTests();
  runLyricsVersionBumpTests();
}

// ===== 画面のファイルで、上の部品が正しい場所で呼ばれているか（ソースの文字で確かめる） =====
async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}

export async function runV451BattleSourceWiringTests(readSource = fetchSource) {
  const main = await readSource("js/main.js");
  const lyricsScreen = await readSource("js/onlineLyricsQuizBattleScreen.js");
  const battle = await readSource("js/onlineBattle.js");
  const battleScreen = await readSource("js/onlineBattleScreen.js");
  const timeAttack = await readSource("js/timeAttackScreen.js");

  // P3：問題の曲の playing では、起点を1回だけ置く関数を使う（markPlaybackStarted を直接渡さない）
  const renderStart = main.indexOf("const audioFailureQuestionIndex = gameState.currentIndex;");
  const renderEnd = main.indexOf("startTimer(updateTimerDisplay);\n}", renderStart);
  const renderPart = main.slice(renderStart, renderEnd);
  assertEqual([renderStart > 0, renderPart.includes("markPlaybackStarted"), (renderPart.match(/handleQuestionPlaybackAudible/g) ?? []).length >= 7], [true, false, true], "P3：問題の再生（7か所）は、鳴り始めを1回だけ記録する handleQuestionPlaybackAudible を渡している");
  assertEqual(main.includes("pauseAnswerTimer();") && main.includes("resumeAnswerTimer();"), true, "P3：効果音設定パネルを開く・閉じるで、回答時間も止める・続ける");

  // P4
  assertEqual(main.includes('buildQuizQuestionsAvoidingRecent(pool, questionCount, "intro")') && main.includes('buildQuizQuestionsAvoidingRecent(pool, questionCount, "outro")'), true, "P4：イントロクイズ・アウトロクイズは前の回の曲を後回しにする");
  assertEqual(timeAttack.includes("buildQuizQuestionsAvoidingRecent(pool, questionCount, repeatAvoidanceKey)"), true, "P4：タイムアタック・ランダム再生クイズも同じ");
  assertEqual(battle.includes("const seed = chooseSeedForNewMatch({ room, finalSettings });"), true, "P4：オンライン対戦の新しい試合は、ホストが seed を選ぶ");

  // §4
  assertEqual(lyricsScreen.includes("myOpenedHintLevel = resolveInitialOpenedHintLevel({ matchId: currentMatchId, questionIndex: qIndex"), true, "§4：歌詞対戦の新しい問題を表示するとき、同じ問題の記録があれば開いた段階を戻す");
  assertEqual(lyricsScreen.includes("saveOpenedHintLevel({ matchId: currentMatchId, questionIndex: lastRenderedQuestionIndex, openedLevel: nextLevel"), true, "§4：ヒントを開いたら段階を覚える");
  assertEqual(battleScreen.includes("applyQuizCatalogGuestGate(room, myReady);"), true, "§4互換：音源を使う対戦のロビーで、参加者側も版を確かめる");

  // P5：出題・正解を作るファイルは、センターのデータ（推定を含む）を読まない
  const quizBuilders = [
    "js/quiz.js",
    "js/questionSource.js",
    "js/lyricsQuizQuestionBuilder.js",
    "js/instantChallengeQuestionBuilder.js",
    "js/partyBattleEngine.js",
    "js/localBattle.js",
    "js/battleModes/timeAttackBattleMode.js",
    "js/battleModes/lyricsQuizBattleMode.js",
    "js/battleModes/instantBattleMode.js",
    "js/battleModes/instantCoopBattleMode.js",
    "js/questionRepeatAvoidance.js",
  ];
  const offenders = [];
  for (const path of quizBuilders) {
    const source = await readSource(path);
    if (source.length < 100) offenders.push(`${path}（読めない）`);
    else if (/centerChart|centerSources|centerEstimateMark|\.center\b/.test(source)) offenders.push(path);
  }
  assertEqual(offenders, [], "P5：出題・正解を作るファイルは、センターのデータ（推定を含む）を使っていない（センターを問うクイズは無い）");
}
