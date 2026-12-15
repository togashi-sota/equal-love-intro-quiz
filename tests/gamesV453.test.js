// 【2026-12-16 v453 games2 係】本人の指示 §11（セトリから開始するクイズの回答候補）・§12（1台で対戦の音声の案内）・
// §7（自己ベストの「記録なし」・0問正解の範囲）のテスト。本物の音源・歌詞は使わない（曲IDと自作の値だけ）。
import {
  SELECTED_SONGS_DISTRACTOR_MODE,
  MIN_SELECTED_SONGS_FOR_OWN_CHOICES,
  SELECTED_SONGS_DISTRACTOR_LABEL,
  isSelectedSongsDistractorMode,
  requiredSongsForSelectedScope,
  resolveCustomQuizDistractorPool,
} from "../js/customQuizAnswerScope.js";
import { SONGS, CATEGORY } from "../js/data/songs.js";
import { filterSongsByCategory, planCustomAudioQuiz, buildQuestionsFromSongIds } from "../js/quiz.js";
import { isQuizReadySong } from "../js/songReadiness.js";
import { generateAnswerPool } from "../js/lyricsQuizEngine.js";
import { buildInstantChallengeQuestion } from "../js/instantChallengeQuestionBuilder.js";
import { describeTotalTimeBestLine, describeTimeAttackBestChip, isCleanClearRun } from "../js/selfBestRules.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const fmt = (ms) => `${(ms / 1000).toFixed(2)}秒`;
const readySongs = SONGS.filter(isQuizReadySong);
const songsOf = (category) => readySongs.filter((song) => song.category === category);

// 試験用のセトリ：表題曲とそれ以外（全員曲・ユニット曲）を混ぜる（本物の公演の曲順ではない）
function makeSetlist(titleCount, otherCount) {
  const titles = songsOf(CATEGORY.TITLE_TRACK).slice(0, titleCount);
  const others = readySongs.filter((song) => song.category !== CATEGORY.TITLE_TRACK).slice(0, otherCount);
  return [...titles, ...others];
}

// ===== §11 決まり（純粋関数） =====
function runAnswerScopeRuleTests() {
  assertEqual(SELECTED_SONGS_DISTRACTOR_MODE, "selected-songs", "新しい値は旧い値（selected）と別");
  assertEqual(isSelectedSongsDistractorMode("selected"), false, "旧い値 selected は新しい範囲として扱わない（旧いセットの今の動きを変えない）");
  assertEqual(isSelectedSongsDistractorMode("selected-songs"), true, "新しい値を見分ける");
  assertEqual(MIN_SELECTED_SONGS_FOR_OWN_CHOICES, 8, "選んだ曲だけで選択肢を作る最低の曲数は8");
  assertEqual(requiredSongsForSelectedScope("4"), 8, "4択：8曲");
  assertEqual(requiredSongsForSelectedScope("10"), 10, "10択：10曲");
  assertEqual(requiredSongsForSelectedScope("30"), 30, "30択：30曲");
  assertEqual(requiredSongsForSelectedScope("all"), 8, "全曲検索：最低の8曲");
  assertEqual(requiredSongsForSelectedScope(undefined), 8, "指定なし：4択と同じ");

  const ids = (n) => Array.from({ length: n }, (_, i) => `s${i}`);
  const all = ids(40);
  const r7 = resolveCustomQuizDistractorPool({ distractorMode: "selected-songs", selectedPool: ids(7), categoryPool: null, allPool: all });
  assertEqual([r7.widened, r7.pool.length], [true, 40], "7曲：全曲へ広げる");
  const r8 = resolveCustomQuizDistractorPool({ distractorMode: "selected-songs", selectedPool: ids(8), categoryPool: null, allPool: all });
  assertEqual([r8.widened, r8.pool.length], [false, 8], "8曲：選んだ曲だけ");
  const r9x10 = resolveCustomQuizDistractorPool({ distractorMode: "selected-songs", selectedPool: ids(9), categoryPool: null, allPool: all, answerPoolSizeValue: "10" });
  assertEqual(r9x10.widened, true, "10択で9曲：全曲へ広げる（選択肢が足りない状態を作らない）");
  const dup = resolveCustomQuizDistractorPool({ distractorMode: "selected-songs", selectedPool: [...ids(8), "s0", "s1"], categoryPool: null, allPool: all });
  assertEqual(dup.pool.length, 8, "同じ曲が2回あっても1曲と数える");
  const cat = resolveCustomQuizDistractorPool({ distractorMode: "title-track", selectedPool: ids(20), categoryPool: ["a", "b"], allPool: all });
  assertEqual([cat.widened, cat.pool], [false, ["a", "b"]], "カテゴリーの範囲は今まで通り（そのまま返す）");
  assertEqual(filterSongsByCategory(SONGS, "selected").length, readySongs.length, "旧い値 selected の今の動き（全曲）は変えていない");
  assertEqual(SELECTED_SONGS_DISTRACTOR_LABEL, "選んだ曲だけ", "表示名");
}

// ===== §11 イントロ系（問題をつくる）：セトリの曲だけで選択肢を作る・正解は必ず入る =====
function runIntroScopeTests() {
  const setlist = makeSetlist(4, 10); // 14曲（表題曲4・ほか10）
  const setIds = new Set(setlist.map((song) => song.id));
  const pool = resolveCustomQuizDistractorPool({
    distractorMode: SELECTED_SONGS_DISTRACTOR_MODE,
    selectedPool: setlist,
    categoryPool: null,
    allPool: readySongs,
  }).pool;
  const plan = planCustomAudioQuiz({ playableSelectedSongs: setlist, categoryPlayablePool: pool, allPlayableSongs: readySongs });
  assertEqual([plan.ok, plan.widened, plan.questionSongIds.length], [true, false, 14], "14曲のセトリ：選んだ曲で選択肢を作る");
  let outside = 0;
  let missingCorrect = 0;
  let badCount = 0;
  let onlyNonTitle = 0;
  for (let round = 0; round < 50; round += 1) {
    buildQuestionsFromSongIds(plan.questionSongIds, plan.distractorPool).forEach((question) => {
      const choiceIds = question.choices.map((song) => song.id);
      if (!choiceIds.includes(question.song.id)) missingCorrect += 1;
      if (new Set(choiceIds).size !== 4) badCount += 1;
      outside += choiceIds.filter((id) => !setIds.has(id)).length;
      const nonTitle = question.choices.filter((song) => song.category !== CATEGORY.TITLE_TRACK);
      if (question.song.category !== CATEGORY.TITLE_TRACK && nonTitle.length === 1) onlyNonTitle += 1;
    });
  }
  assertEqual(missingCorrect, 0, "50回×14問：正解が選択肢に無い問題 0");
  assertEqual(badCount, 0, "50回×14問：選択肢はいつも重なりのない4つ");
  assertEqual(outside, 0, "50回×14問：セトリの外の曲は選択肢に出ない");

  // 比べ：前の既定（表題曲のみ）では、正解が表題曲でない問題で「正解だけが表題曲でない」
  const titlePool = songsOf(CATEGORY.TITLE_TRACK);
  const before = planCustomAudioQuiz({ playableSelectedSongs: setlist, categoryPlayablePool: titlePool, allPlayableSongs: readySongs });
  let beforeGiveaway = 0;
  let beforeNonTitleQuestions = 0;
  for (let round = 0; round < 20; round += 1) {
    buildQuestionsFromSongIds(before.questionSongIds, before.distractorPool).forEach((question) => {
      if (question.song.category === CATEGORY.TITLE_TRACK) return;
      beforeNonTitleQuestions += 1;
      if (question.choices.filter((song) => song.category !== CATEGORY.TITLE_TRACK).length === 1) beforeGiveaway += 1;
    });
  }
  assertEqual(beforeGiveaway === beforeNonTitleQuestions && beforeNonTitleQuestions > 0, true, "（前の既定の確認）表題曲のみでは、表題曲でない正解は必ず1つだけ浮く");
  assertEqual(onlyNonTitle < 50 * 10, true, "（新しい既定）表題曲でない正解が、いつも1つだけ浮くことはない");

  // セトリの曲が少ない（5曲）：全曲から選ぶ。正解は入り、4択がそろう
  const small = makeSetlist(2, 3);
  const smallPool = resolveCustomQuizDistractorPool({ distractorMode: SELECTED_SONGS_DISTRACTOR_MODE, selectedPool: small, categoryPool: null, allPool: readySongs });
  assertEqual(smallPool.widened, true, "5曲のセトリ：全曲へ広げる");
  const smallPlan = planCustomAudioQuiz({ playableSelectedSongs: small, categoryPlayablePool: smallPool.pool, allPlayableSongs: readySongs });
  let smallBad = 0;
  for (let round = 0; round < 30; round += 1) {
    buildQuestionsFromSongIds(smallPlan.questionSongIds, smallPlan.distractorPool).forEach((question) => {
      const choiceIds = question.choices.map((song) => song.id);
      if (!choiceIds.includes(question.song.id) || new Set(choiceIds).size !== 4) smallBad += 1;
    });
  }
  assertEqual([smallPlan.ok, smallPlan.questionSongIds.length, smallBad], [true, 5, 0], "5曲のセトリ：5問出し、どの問題も正解を含む4択");

  // セトリの曲が1曲：出題は1問、選択肢は全曲から（正解を含む4択）
  const one = makeSetlist(0, 1);
  const onePool = resolveCustomQuizDistractorPool({ distractorMode: SELECTED_SONGS_DISTRACTOR_MODE, selectedPool: one, categoryPool: null, allPool: readySongs });
  const onePlan = planCustomAudioQuiz({ playableSelectedSongs: one, categoryPlayablePool: onePool.pool, allPlayableSongs: readySongs });
  const oneQuestions = buildQuestionsFromSongIds(onePlan.questionSongIds, onePlan.distractorPool);
  assertEqual([oneQuestions.length, oneQuestions[0].choices.length, oneQuestions[0].choices.some((s) => s.id === one[0].id)], [1, 4, true], "1曲：1問・正解を含む4択");

  // 端末の音源が3曲だけ（全曲へ広げても4択を作れない）：始めない（今まで通り）
  const three = readySongs.slice(0, 3);
  const threePool = resolveCustomQuizDistractorPool({ distractorMode: SELECTED_SONGS_DISTRACTOR_MODE, selectedPool: three, categoryPool: null, allPool: three });
  const threePlan = planCustomAudioQuiz({ playableSelectedSongs: three, categoryPlayablePool: threePool.pool, allPlayableSongs: three });
  assertEqual([threePlan.ok, threePlan.reason], [false, "too-few-playable-songs"], "音源が3曲：始めずに理由を出す");
}

// ===== §11 歌詞クイズ・一瞬チャレンジ：回答候補の数ごと =====
function runLyricsAndInstantScopeTests() {
  const setlist = makeSetlist(3, 12); // 15曲
  const setIds = new Set(setlist.map((song) => song.id));
  const cases = [
    ["4", 4, false],
    ["10", 10, false],
    ["30", 30, true], // 15曲では足りない → 全曲から30択
    ["all", 15, false], // 全曲検索：セトリの15曲の中から探す
  ];
  cases.forEach(([sizeValue, expectedLength, expectedWidened]) => {
    const { pool, widened } = resolveCustomQuizDistractorPool({
      distractorMode: SELECTED_SONGS_DISTRACTOR_MODE,
      selectedPool: setlist,
      categoryPool: null,
      allPool: readySongs,
      answerPoolSizeValue: sizeValue,
    });
    let bad = 0;
    let outside = 0;
    setlist.forEach((song, index) => {
      const answerPool = generateAnswerPool(pool, song.id, sizeValue, () => ((index * 7919) % 1000) / 1000);
      const ids = answerPool.map((candidate) => candidate.id);
      if (!ids.includes(song.id) || new Set(ids).size !== ids.length || ids.length !== expectedLength) bad += 1;
      if (!widened) outside += ids.filter((id) => !setIds.has(id)).length;
    });
    assertEqual([widened, bad, outside], [expectedWidened, 0, 0], `歌詞クイズ ${sizeValue}：正解を含み・重なりなし・${expectedLength}件${expectedWidened ? "（全曲へ広げる）" : "（セトリの曲だけ）"}`);
  });
  // 一瞬チャレンジ（4択・10択）
  ["4", "10"].forEach((sizeValue) => {
    const { pool } = resolveCustomQuizDistractorPool({
      distractorMode: SELECTED_SONGS_DISTRACTOR_MODE,
      selectedPool: setlist,
      categoryPool: null,
      allPool: readySongs,
      answerPoolSizeValue: sizeValue,
    });
    let bad = 0;
    setlist.forEach((song) => {
      const question = buildInstantChallengeQuestion(song, setlist, { answerPoolSizeValue: sizeValue }, pool);
      const ids = (question?.answerPool ?? []).map((candidate) => candidate.id);
      if (!ids.includes(song.id) || ids.some((id) => !setIds.has(id)) || ids.length !== Number(sizeValue)) bad += 1;
    });
    assertEqual(bad, 0, `一瞬チャレンジ ${sizeValue}択：正解を含み、セトリの曲だけ`);
  });
}

// ===== §11 画面とのつながり（ソースの確認） =====
async function runScopeWiringTests() {
  const html = await fetchText("./index.html");
  assertEqual(/name="custom-quiz-distractor-mode" value="selected-songs"/.test(html), true, "問題をつくるの範囲に「選んだ曲だけ」がある");
  assertEqual(/name="custom-quiz-distractor-mode" value="title-track"[^>]*checked/.test(html), true, "画面の初期値は今まで通り「表題曲のみ」");
  const screen = await fetchText("./js/customQuizScreen.js");
  assertEqual(/const defaultDistractorMode = prefill \? SELECTED_SONGS_DISTRACTOR_MODE : "title-track";/.test(screen), true, "セトリ（prefill）から開いたときだけ「選んだ曲だけ」を既定にする");
  const main = await fetchText("./js/main.js");
  assertEqual(/resolveCustomQuizDistractorPool\(\{\s*distractorMode,\s*selectedPool: playableSelectedSongs/.test(main), true, "イントロ・アウトロ・ランダム再生：選んだ曲（音源あり）で選択肢を作る");
  const lyrics = await fetchText("./js/lyricsQuizScreen.js");
  assertEqual(/isSelectedSongsDistractorMode\(settings\.distractorMode\)/.test(lyrics) && /deviceLyricsSongIds\.includes\(songId\)/.test(lyrics), true, "歌詞クイズ：選んだ曲のうち端末に歌詞がある曲で選択肢を作る");
  const instant = await fetchText("./js/instantChallengeScreen.js");
  assertEqual(/isSelectedSongsDistractorMode\(settings\.distractorMode\)/.test(instant), true, "一瞬チャレンジも同じ決まり");
  const presets = await fetchText("./js/customQuizPresetsScreen.js");
  assertEqual(/\[SELECTED_SONGS_DISTRACTOR_MODE\]: SELECTED_SONGS_DISTRACTOR_LABEL/.test(presets) && /selected: "選択した曲だけ"/.test(presets), true, "保存したセットの一覧：新しい範囲の名前・旧い値の名前のどちらも出す");
  const sw = await fetchText("./sw.js");
  assertEqual(sw.includes("./js/customQuizAnswerScope.js"), true, "新しいファイルを sw.js の一覧に登録した");
}

// ===== §12 1台で対戦の音声の案内（実際の動きと文が合っているか） =====
async function runPartyVoiceNoteTests() {
  const html = await fetchText("./index.html");
  const fieldset = html.slice(html.indexOf('<fieldset id="party-voice-fieldset" hidden>'), html.indexOf("</fieldset>", html.indexOf('<fieldset id="party-voice-fieldset" hidden>')));
  assertEqual(fieldset.includes('id="party-voice-howto"'), true, "説明は音声回答を選んだときだけ見える欄（はじめは hidden）に置く＝毎回は出さない");
  const items = (fieldset.match(/<li>/g) || []).length;
  assertEqual(items, 3, "説明は3行だけ");
  assertEqual(/value="fourChoice"[^]*?マイクは使いません/.test(html), true, "4択回答はマイクを使わないと書く");
  assertEqual(/ブラウザの音声認識/.test(fieldset) && /録音・保存しません/.test(fieldset), true, "声の処理はブラウザの音声認識・録音しないことを書く");
  const voice = await fetchText("./js/partyBattleVoice.js");
  // 文の根拠：processLocally（端末の中だけで認識する指定）を使っていないので「ブラウザによっては外部のサービス」と書く。
  // もし将来 processLocally を使うなら、説明の文も変えること（このテストが知らせる）
  assertEqual(/processLocally/.test(voice), false, "音声回答は processLocally を使っていない（説明の「外部に送られることがある」と合う）");
  assertEqual((voice.match(/getUserMedia\(/g) || []).length, 1, "マイクの許可を求める所は1か所（開始前チェックのボタン）だけ");
  assertEqual(/stream\.getTracks\(\)\.forEach\(\(track\) => track\.stop\(\)\)/.test(voice), true, "許可の確認で開いたマイクはすぐ止める（録音しない）");
  const engine = await fetchText("./js/partyBattleEngine.js");
  assertEqual(/function prewarmVoice[^]*?if \(paused \|\| !runtime \|\| !isVoiceAnswerMethod\(\)\) return false;/.test(engine), true, "4択回答のときは音声認識を起動しない");
  const screen = await fetchText("./js/partyBattleScreen.js");
  assertEqual(/async function handleStart\(\) \{[^]*?preparePartyMatch/.test(screen) && !/voiceTestTouched[^\n]*startButton\.disabled/.test(screen), true, "音声認識テストをしなくても開始できる（読まないと始められない形にしない）");
}

// ===== §7 自己ベストの「記録なし」・0問正解の範囲 =====
async function runSelfBestNoRecordTests() {
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: null, legacyBestMs: null, format: fmt }),
    "自己ベスト合計タイム（全問正解の回）：記録なし",
    "新しい記録が無いときは「記録なし」"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: null, legacyBestMs: 4000, format: fmt }),
    "自己ベスト合計タイム（全問正解の回）：記録なし（以前の記録 4.00秒 は、まちがえた回も含みます）",
    "古い記録は消さず、別のものとして添える"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: true, isNewRecord: true, cleanBestMs: 9000, legacyBestMs: 4000, format: fmt }),
    "🎉 このモードの自己ベスト合計タイムを更新しました！",
    "全問正解の初めての記録は「更新しました」"
  );
  assertEqual(describeTimeAttackBestChip({ rule: "hard", bestMs: null, legacyBestMs: null }), "自己ベスト（全問正解）：記録なし", "正解数バトルの準備画面も「記録なし」");
  assertEqual(isCleanClearRun({ questionCount: 4, correctCount: 0, wrongCount: 4 }), false, "0問正解は全問正解ではない");
  const ta = await fetchText("./js/timeAttackScreen.js");
  assertEqual(/`自己ベスト（全問正解）：記録なし\$\{legacyNote\}`/.test(ta), true, "正解数バトルの結果も「記録なし」");
  // 0問正解でも、遊んだ履歴・苦手曲の記録は残す（0問正解で止めているのは歌詞クイズの自己ベストだけ）
  const lyrics = await fetchText("./js/lyricsQuizScreen.js");
  const resultFn = lyrics.slice(lyrics.indexOf("export function renderLyricsQuizResult()"), lyrics.indexOf("function renderBreakdown()"));
  assertEqual(/correctCount > 0/.test(resultFn) && (resultFn.match(/correctCount > 0/g) || []).length === 1, true, "歌詞クイズの結果で 0問正解を見ているのは自己ベストの1か所だけ");
  assertEqual(/savePlayHistoryEntry\(\{/.test(resultFn) && !/if \([^)]*correctCount[^)]*\)\s*\{?\s*savePlayHistoryEntry/.test(resultFn), true, "歌詞クイズ：0問正解でもプレイ履歴は保存する");
  const main = await fetchText("./js/main.js");
  const render = main.slice(main.indexOf("function renderResult() {"), main.indexOf("function renderResult() {") + 30000);
  assertEqual(/saveHistoryEntry\(\s*gameState,/.test(render) && !/correctCount > 0/.test(render), true, "通常イントロ：0問正解でもプレイ履歴を保存する（0問正解で止める条件は無い）");
}

// ===== §7 二重保存・一瞬チャレンジの後片付け・1台で対戦の音源なしの案内（ソースの確認。動きは画面操作で確認：NOTES） =====
async function runDoubleSaveAndPartyNoAudioTests() {
  const main = await fetchText("./js/main.js");
  assertEqual(/function goToNextQuestionOrResult\(\) \{[^]*?if \(document\.body\.dataset\.screen !== "quiz"\) return;\s*const hasMoreQuestions/.test(main), true, "イントロ系：問題の画面にいないときは結果へ進む処理をしない（最後の［次へ］2回で履歴が2件になるのを防ぐ）");
  const instant = await fetchText("./js/instantChallengeScreen.js");
  assertEqual(/function advanceToNextQuestionOrFinish\(\) \{[^]*?if \(currentIndex >= questions\.length\) return;/.test(instant), true, "一瞬チャレンジ：結果へ進んだあとにもう一度呼ばれても何もしない");
  assertEqual(/if \(!questionElements\.nextButton\.offsetParent\) return;/.test(instant), true, "一瞬チャレンジ：答え合わせが見えていないときの［次へ］は何もしない（問題が飛ばない）");
  assertEqual(/const question = questions\[currentIndex\];\s*\/\/[^\n]*\n[^\n]*\n\s*if \(!question\) return;/.test(instant) && /cancelLocalReplayCountdown\(\); \/\/ 【v453 games2】/.test(instant), true, "一瞬チャレンジ：最後の問題のあとに残ったカウントダウンで、無い問題を読まない");
  const engine = await fetchText("./js/partyBattleEngine.js");
  const notice = await fetchText("./js/newSingleAnnouncement.js");
  assertEqual(engine.includes("追加データパックを読み込む") || notice.includes("追加データパックを読み込む"), false, "今は無い入口（スタート画面の「追加データパックを読み込む」）を案内しない");
  assertEqual(engine.includes("ホームの「データを追加・更新」"), true, "1台で対戦の音源なしの案内は、今の入口（ホームの「データを追加・更新」）");
  const party = await fetchText("./js/partyBattleScreen.js");
  assertEqual(/bar\?\.classList\.toggle\("is-start-gated-bar", Boolean\(message\)\)/.test(party), true, "開始できないときは下に貼り付けない（名前の欄に重ならない）");
}

export async function runGamesV453Tests() {
  console.log("=== v453 games2：セトリから開始するクイズの回答候補・音声の案内・記録なし ===");
  runAnswerScopeRuleTests();
  runIntroScopeTests();
  runLyricsAndInstantScopeTests();
  await runScopeWiringTests();
  await runPartyVoiceNoteTests();
  await runSelfBestNoRecordTests();
  await runDoubleSaveAndPartyNoAudioTests();
}
