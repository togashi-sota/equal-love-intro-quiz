// 【2026-12-15 v452 games 係】本人の指示 §6（自己ベストの決まり）・§13（間違えた曲の復習）・§7（各モードの境目）のテスト。
// 本物の音源・歌詞は使わない（曲ID・自作の値だけ）。
import {
  CLEAN_TIME_BEST_SEGMENT,
  HARD_RULE_CLEAN_BEST_KEY,
  isCleanClearRun,
  resolveTimeAttackBestRuleKey,
  isTimeAttackRunEligibleForTimeBest,
  describeTotalTimeBestLine,
  describeLegacyTimeNote,
  describeTimeAttackBestChip,
} from "../js/selfBestRules.js";
import {
  getNormalQuizTimeBest,
  saveNormalQuizTimeBestIfBetter,
  getNormalQuizCleanTimeBest,
  saveNormalQuizCleanTimeBestIfBetter,
} from "../js/normalQuizTimeScore.js";
import { getOutroQuizTimeBest, getOutroQuizCleanTimeBest, saveOutroQuizCleanTimeBestIfBetter } from "../js/outroQuizTimeScore.js";
import { getTimeAttackBest, saveTimeAttackBestIfBetter } from "../js/timeAttackScore.js";
import { isBackupWorthyLogicalKey } from "../js/backupSync.js";
import { classifyBackupKey } from "../js/identityDataComparison.js";
import { SONGS } from "../js/data/songs.js";
import { hasAudioSource } from "../js/data/audioMetadata.js";
import { isLyricsQuizEligibleSong } from "../js/lyricsQuizQuestionBuilder.js";
import {
  MISSED_SONG_ACTIONS,
  listMissedSongActions,
  initMissedSongReview,
  renderMissedSongChips,
  closeMissedSongSheet,
} from "../js/missedSongReview.js";
import {
  normalizePartySettings,
  createDefaultPartySettings,
  buildPartyPlayers,
  createPartyMatch,
  createQuestionRuntime,
  resolveParticipantIds,
  beginCountdown,
  activateQuestion,
  claimAnswer,
  resolveCorrect,
  passQuestion,
  applyQuestionOutcome,
  listPartyMissedSongIds,
} from "../js/partyBattleState.js";
import { buildPartyBattleHistoryEntry } from "../js/partyBattleStorage.js";
import { buildLocalBattleSaveSignature } from "../js/localBattleResultScreen.js";
import {
  MIN_SONGS_REQUIRED,
  resolveQuestionCount,
  validatePlayablePoolSize,
  buildQuizQuestions,
  buildReviewQuizQuestions,
  buildQuestionsFromSongIds,
  planCustomAudioQuiz,
} from "../js/quiz.js";
import { getMissedSongs } from "../js/state.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const fmt = (ms) => `${(ms / 1000).toFixed(2)}秒`;

// ===== §6 自己ベストの決まり（純粋関数） =====
function runSelfBestRuleTests() {
  console.log("--- v452 games：自己ベストに数えてよい回（§6） ---");
  // 本人のスクショの場面：4問すべてミス
  assertEqual(isCleanClearRun({ questionCount: 4, correctCount: 0, wrongCount: 4, skippedCount: 0 }), false, "4問すべてミスは全問正解ではない");
  assertEqual(isCleanClearRun({ questionCount: 4, correctCount: 4, wrongCount: 0, skippedCount: 0 }), true, "4問すべて正解は全問正解");
  assertEqual(isCleanClearRun({ questionCount: 4, correctCount: 3, wrongCount: 0, skippedCount: 1 }), false, "スキップ・答えを見るが1問でもあれば全問正解ではない");
  assertEqual(isCleanClearRun({ questionCount: 0, correctCount: 0, wrongCount: 0, skippedCount: 0 }), false, "0問（何も出せなかった）は全問正解と言わない");
  assertEqual(isCleanClearRun({ questionCount: 5, correctCount: 4, wrongCount: 0, skippedCount: 0 }), false, "数が合わない（途中で止まった）回は全問正解ではない");

  assertEqual(resolveTimeAttackBestRuleKey("hard"), HARD_RULE_CLEAN_BEST_KEY, "正解数バトルは新しい保存先（hardClean）");
  assertEqual(resolveTimeAttackBestRuleKey("normal"), "normal", "ノーマルは今までの保存先のまま");
  assertEqual(resolveTimeAttackBestRuleKey("loveChain"), "loveChain", "ノーミスチャレンジは今までの保存先のまま");

  assertEqual(
    isTimeAttackRunEligibleForTimeBest({ rule: "hard", runFailed: false, correctCount: 0, missCount: 5, questionCount: 5 }),
    false,
    "正解数バトル：全部まちがえて速く進んだ回は、自己ベストタイムに数えない"
  );
  assertEqual(
    isTimeAttackRunEligibleForTimeBest({ rule: "hard", runFailed: false, correctCount: 4, missCount: 1, questionCount: 5 }),
    false,
    "正解数バトル：1問でもまちがえた回は数えない"
  );
  assertEqual(
    isTimeAttackRunEligibleForTimeBest({ rule: "hard", runFailed: false, correctCount: 5, missCount: 0, questionCount: 5 }),
    true,
    "正解数バトル：全問を1回目で正解した回は数える"
  );
  assertEqual(
    isTimeAttackRunEligibleForTimeBest({ rule: "normal", runFailed: false, correctCount: 5, missCount: 3, questionCount: 5 }),
    true,
    "ノーマル：まちがえても正解するまで続く（まちがいは時間に入る）ので今まで通り数える"
  );
  assertEqual(
    isTimeAttackRunEligibleForTimeBest({ rule: "loveChain", runFailed: true, correctCount: 2, missCount: 1, questionCount: 3 }),
    false,
    "ノーミスチャレンジの途中終了は今まで通り数えない"
  );

  // 結果画面の1行
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: null, legacyBestMs: null, format: fmt }),
    "自己ベスト合計タイム（全問正解の回）：記録なし", // v453 games2 §7：「記録なし」とはっきり出す（仕様変更）
    "全部まちがい・記録なし：「更新しました」と言わず、決まりを1行で伝える"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: null, legacyBestMs: 6140, format: fmt }),
    "自己ベスト合計タイム（全問正解の回）：記録なし（以前の記録 6.14秒 は、まちがえた回も含みます）", // v453 games2 §7
    "前の決まりの記録があるときは、消さずに「まちがえた回も含む」と添える"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: 21000, legacyBestMs: 6140, format: fmt }),
    "このモードの自己ベスト合計タイム：21.00秒（全問正解の回だけ記録します）",
    "全問正解の記録があれば、それを自己ベストとして出す（前の記録は出さない）"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: true, isNewRecord: true, cleanBestMs: 20000, legacyBestMs: 6140, format: fmt }),
    "🎉 このモードの自己ベスト合計タイムを更新しました！",
    "全問正解で更新したときだけ「更新しました」"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: true, isNewRecord: false, cleanBestMs: 20000, legacyBestMs: null, format: fmt }),
    "このモードの自己ベスト合計タイム：20.00秒",
    "全問正解で更新しなかったとき：今の自己ベストだけ"
  );
}

// ===== §6 保存先（前の記録を消さない・混ぜない・バックアップに入る） =====
function runSelfBestStorageTests() {
  console.log("--- v452 games：自己ベストの保存先（§6） ---");
  const keys = [
    "equalLoveIntroQuiz.normalQuizTimeBest.4.all",
    "equalLoveIntroQuiz.normalQuizTimeBest.clean.4.all",
    "equalLoveIntroQuiz.outroQuizTimeBest.4.all",
    "equalLoveIntroQuiz.outroQuizTimeBest.clean.4.all",
    "equalLoveIntroQuiz.timeAttackBest.hard.5.all",
    "equalLoveIntroQuiz.timeAttackBest.hardClean.5.all",
  ];
  const saved = keys.map((key) => [key, localStorage.getItem(key)]);
  try {
    keys.forEach((key) => localStorage.removeItem(key));
    // 前の決まりの記録（まちがいだらけで 6.14 秒）がある端末
    localStorage.setItem("equalLoveIntroQuiz.normalQuizTimeBest.4.all", "6140");
    assertEqual(getNormalQuizCleanTimeBest("4", "all"), null, "前の記録があっても、全問正解の記録はまだ無い（混ぜない）");
    assertEqual(saveNormalQuizCleanTimeBestIfBetter(21000, "4", "all"), true, "全問正解の初めての記録は保存される（前の 6.14 秒より遅くても）");
    assertEqual(getNormalQuizCleanTimeBest("4", "all"), 21000, "全問正解の記録が読める");
    assertEqual(getNormalQuizTimeBest("4", "all"), 6140, "前の決まりの記録は消えない・変わらない");
    assertEqual(saveNormalQuizCleanTimeBestIfBetter(25000, "4", "all"), false, "遅い全問正解は更新しない");
    assertEqual(saveNormalQuizCleanTimeBestIfBetter(19000, "4", "all"), true, "速い全問正解は更新する");
    assertEqual(localStorage.getItem("equalLoveIntroQuiz.normalQuizTimeBest.clean.4.all"), "19000", `新しい記録のキーは normalQuizTimeBest.${CLEAN_TIME_BEST_SEGMENT}.4.all`);
    // 前の保存関数は今も前のキーだけを触る（古い版のアプリから戻したバックアップと同じ意味のまま）
    assertEqual(saveNormalQuizTimeBestIfBetter(5000, "4", "all"), true, "（前の関数は前のキーにだけ書く）");
    assertEqual(getNormalQuizCleanTimeBest("4", "all"), 19000, "前のキーへの書き込みは、全問正解の記録に混ざらない");

    assertEqual(getOutroQuizCleanTimeBest("4", "all"), null, "アウトロ：全問正解の記録はまだ無い");
    assertEqual(saveOutroQuizCleanTimeBestIfBetter(30000, "4", "all"), true, "アウトロ：全問正解の記録を保存");
    assertEqual(getOutroQuizTimeBest("4", "all"), null, "アウトロ：前のキーには書かない");

    localStorage.setItem("equalLoveIntroQuiz.timeAttackBest.hard.5.all", "3000");
    assertEqual(getTimeAttackBest(HARD_RULE_CLEAN_BEST_KEY, "5", "all"), null, "正解数バトル：前の記録（全部まちがいでも入っていた）とは別の保存先");
    saveTimeAttackBestIfBetter(40000, HARD_RULE_CLEAN_BEST_KEY, "5", "all");
    assertEqual(getTimeAttackBest("hard", "5", "all"), 3000, "正解数バトル：前の記録は消えない");
    assertEqual(getTimeAttackBest(HARD_RULE_CLEAN_BEST_KEY, "5", "all"), 40000, "正解数バトル：全問正解の記録が読める");

    // バックアップ・引き継ぎ・データの見比べに入るか（バックアップのコードは変えていない。キーの頭で選ばれる）
    ["normalQuizTimeBest.clean.4.all", "outroQuizTimeBest.clean.4.all", "timeAttackBest.hardClean.5.all", "timeAttackBest.randomPlayback.hardClean.5.all"].forEach((key) => {
      assertEqual(isBackupWorthyLogicalKey(key), true, `バックアップに入る：${key}`);
      assertEqual(classifyBackupKey(key), "best-lower", `データの見比べでは「短いほど良い記録」として扱われる：${key}`);
    });
  } finally {
    saved.forEach(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)));
  }
}

// ===== §6 呼び出し側（main.js・timeAttackScreen.js）が新しい決まりを使っているか =====
async function runSelfBestCallSiteTests() {
  console.log("--- v452 games：結果画面が新しい決まりを使う（§6） ---");
  const main = await fetchText("./js/main.js");
  assertEqual(/saveNormalQuizTimeBestIfBetter\(/.test(main), false, "通常のイントロクイズは、まちがいのある回を合計タイムの自己ベストに保存しない（前の関数を呼ばない）");
  assertEqual(/saveOutroQuizTimeBestIfBetter\(/.test(main), false, "アウトロクイズも同じ");
  assertEqual((main.match(/saveNormalQuizCleanTimeBestIfBetter\(|saveOutroQuizCleanTimeBestIfBetter\(/g) ?? []).length, 2, "全問正解の回だけの保存を2か所（イントロ・アウトロ）で使う");
  assertEqual((main.match(/describeTotalTimeBestLine\(/g) ?? []).length, 2, "結果の1行は共通の関数で作る（2か所）");
  const ta = await fetchText("./js/timeAttackScreen.js");
  assertEqual(/isTimeAttackRunEligibleForTimeBest\(/.test(ta), true, "タイムアタックの結果は、数えてよい回かを確かめてから保存する");
  assertEqual(/resolveTimeAttackBestRuleKey\(/.test(ta), true, "タイムアタックの自己ベストは、正解数バトルだけ新しい保存先を読む・書く");
  assertEqual(/resolveTimeAttackBestRuleKey\(/.test(main), true, "タイムアタックの準備画面の自己ベスト表示も同じ保存先を読む");
  const lyrics = await fetchText("./js/lyricsQuizScreen.js");
  assertEqual(/result\.correctCount > 0/.test(lyrics), true, "歌詞クイズ：0問正解の回は自己ベスト（初めての記録）にしない");
}

const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

// ===== §13 間違えた曲のシート：短い説明・押してできることに合わせた名前 =====
async function runMissedSongSheetV452Tests() {
  console.log("--- v452 games：間違えた曲のシート（§13） ---");
  MISSED_SONG_ACTIONS.filter((action) => action.note).forEach((action) => {
    assertEqual(action.note.length <= 15, true, `説明は短く（15文字以内）：${action.id}「${action.note}」`);
  });
  const song = SONGS.find((s) => s.youtubeUrl && isLyricsQuizEligibleSong(s) && hasAudioSource(s));
  const weakAction = (opts) => listMissedSongActions(song, opts).at(-1);
  assertEqual(weakAction({ weakStatus: true }).id + ":" + weakAction({ weakStatus: true }).label, "weak:苦手曲を練習", "苦手曲に入っている曲：［苦手曲を練習］（開いた画面にこの曲がある）");
  assertEqual(weakAction({ weakStatus: false, practiceMissedCount: 3 }).id, "practice", "入っていない曲で練習できる結果：［間違えた曲だけ練習］");
  assertEqual(weakAction({ weakStatus: false, practiceMissedCount: 3 }).note, "今回の3曲・記録に残りません", "何曲で、記録に残らないことを書く");
  assertEqual(weakAction({ weakStatus: false }).label, "苦手曲の画面を開く", "練習できない結果（歌詞・一瞬・1台で対戦）：［苦手曲を練習］と言わない");
  assertEqual(/まだ苦手曲ではありません/.test(weakAction({ weakStatus: false }).note), true, "まだ苦手曲でない理由を書く");
  assertEqual(weakAction({ weakStatus: null }).label, "苦手曲の画面を開く", "判定できないときも［苦手曲を練習］と言わない");
  assertEqual(listMissedSongActions(song, { weakStatus: false, practiceMissedCount: 3 }).length, 6, "操作の数は6つのまま");

  const calls = [];
  initMissedSongReview({
    openSongInList: () => {},
    openCall: () => {},
    openWeakSongs: (mode) => calls.push(["weak", mode]),
    practiceMissedSongs: (context) => calls.push(["practice", context.mode, context.missedCount]),
    isWeakSong: (songId, mode) => {
      calls.push(["isWeak", mode]);
      return false;
    },
  });
  const row = document.createElement("div");
  document.body.append(row);
  try {
    const other = SONGS.find((s) => s.id !== song.id);
    renderMissedSongChips(row, [song, other], { mode: "outro", practice: true });
    row.querySelector("button.missed-song-chip").click();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["isWeak", "outro"]), "苦手曲かどうかは、開くタブ（遊んだモード）で判定する");
    document.querySelector('#missed-song-review-sheet [data-review-action="practice"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["practice", "outro", 2]), "［間違えた曲だけ練習］＝今回の2曲で練習を始める");
    renderMissedSongChips(row, [song], { mode: "instant" });
    row.querySelector("button.missed-song-chip").click();
    assertEqual(Boolean(document.querySelector('#missed-song-review-sheet [data-review-action="practice"]')), false, "practice の無い結果では練習を出さない");
    document.querySelector('#missed-song-review-sheet [data-review-action="weak"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["weak", "instant"]), "［苦手曲の画面を開く］＝そのタブ");
    initMissedSongReview({ openSongInList: () => {}, openCall: () => {}, openWeakSongs: () => {}, isWeakSong: () => false });
    renderMissedSongChips(row, [song], { mode: "intro", practice: true });
    row.querySelector("button.missed-song-chip").click();
    assertEqual(Boolean(document.querySelector('#missed-song-review-sheet [data-review-action="practice"]')), false, "練習の行き先（main.js）が無ければ出さない");
  } finally {
    closeMissedSongSheet({ silent: true, restoreFocus: false });
    row.remove();
  }

  const main = await fetchText("./js/main.js");
  assertEqual(/practiceMissedSongs: \(\) => \{\s*stopAudio\(\);\s*beginReviewQuiz\(\);/.test(main), true, "［間違えた曲だけ練習］は結果画面の「間違えた曲だけ復習する」と同じ処理（記録に残らない復習）");
  assertEqual(/resolveMissedSongsWeakMode\(gameState\.specialModeId\)/.test(main), true, "苦手曲のタブは遊んだモードから決める（前のモードの値を使わない）");
}

// ===== §13 1台で対戦：曲IDを安全に持つ =====
function buildPartyTestMatch() {
  const song = (id) => ({ id, title: id.toUpperCase() });
  const q = (id) => ({ song: song(id), choices: ["a", "b", "c", "d"].map(song), hints: [] });
  const settings = normalizePartySettings({ ...createDefaultPartySettings(), playerCount: 2, questionCountValue: "3" });
  const built = buildPartyPlayers(settings);
  const match = createPartyMatch({ settings, players: built.players, layout: built.layout, seats: built.seats, questions: [q("a"), q("b"), q("c")], plannedCount: 3, seed: 1 });
  return { match, q };
}

function runPartySongIdTests() {
  console.log("--- v452 games：1台で対戦の曲ID（§13） ---");
  const { match: start, q } = buildPartyTestMatch();
  const active = (question) =>
    activateQuestion(beginCountdown(createQuestionRuntime({ question, questionNumber: 1, totalQuestions: 3, isSuddenDeath: false, participantIds: resolveParticipantIds(start) })));
  let match = start;
  match = applyQuestionOutcome(match, resolveCorrect(claimAnswer(active(q("a")), { playerId: "p1", choiceId: "a" })));
  match = applyQuestionOutcome(match, passQuestion(active(q("b"))));
  match = applyQuestionOutcome(match, passQuestion(active(q("c"))));
  assertEqual(match.questionOutcomes.map((o) => `${o.songId}:${o.solved}`).join(","), "a:true,b:false,c:false", "1問ごとに曲IDと「だれかが正解したか」を残す");
  assertEqual(listPartyMissedSongIds(match), ["b", "c"], "だれも答えられなかった曲＝PASS の曲");
  assertEqual(match.usedSongIds, ["a", "b", "c"], "前からある usedSongIds は今まで通り");
  const entry = buildPartyBattleHistoryEntry({ ...match, status: "finished", winnerId: "p1" }, { playedAt: 1 });
  assertEqual(entry.details.questionSongIds, ["a", "b", "c"], "プレイ履歴に出した曲の曲IDを足す");
  assertEqual(entry.details.missedSongIds, ["b", "c"], "プレイ履歴にだれも答えられなかった曲の曲IDを足す");
  assertEqual(entry.modeId === "partyBattle" && entry.details.standings.length === 2 && entry.wrongCount === 0 && entry.skippedCount === 2, true, "前からある項目の形・意味は変えない");
  // 古い形（questionOutcomes が無い試合）：曲名から推測しない
  const old = { ...start, status: "finished", winnerId: "p1", usedSongIds: ["a", "b"] };
  delete old.questionOutcomes;
  const oldEntry = buildPartyBattleHistoryEntry(old, { playedAt: 1 });
  assertEqual("missedSongIds" in oldEntry.details || "questionSongIds" in oldEntry.details, false, "古い形の試合には曲IDの項目を作らない（推測しない）");
  assertEqual(listPartyMissedSongIds(old), [], "古い形の試合：間違えた曲は空");
  assertEqual(listPartyMissedSongIds(null), [], "試合が無くても止まらない");
}

async function runDoubleSaveGuardTests() {
  console.log("--- v452 games：同じ結果の二重保存（§6） ---");
  const engine = await fetchText("./js/partyBattleEngine.js");
  assertEqual(/next\(\) \{[\s\S]{0,200}if \(finished \|\| aborted/.test(engine), true, "1台で対戦：試合が終わったあとの「次へ」は受け付けない（履歴の二重保存を防ぐ）");
  assertEqual(buildLocalBattleSaveSignature([{ resultCode: "B" }, { resultCode: "A" }]), buildLocalBattleSaveSignature([{ resultCode: "A" }, { resultCode: "B" }]), "ローカル対戦：同じ参加者なら同じ印（並び順に関係なく）");
  assertEqual(buildLocalBattleSaveSignature([{ resultCode: "A" }]) !== buildLocalBattleSaveSignature([{ resultCode: "A" }, { resultCode: "C" }]), true, "参加者を足したら別の集計");
  const screen = await fetchText("./js/localBattleResultScreen.js");
  assertEqual(/signature === lastSavedLocalBattleSignature\) return;/.test(screen), true, "ローカル対戦：同じ集計の［集計を終える］2回目は保存しない");
}

// ===== §7 各モードの境目（曲の数・重なり） =====
function runBoundaryTests() {
  console.log("--- v452 games：各モードの境目（§7） ---");
  const ready = SONGS.filter((song) => hasAudioSource(song));
  assertEqual(new Set(SONGS.map((s) => s.id)).size, SONGS.length, "曲IDに重なりが無い（同じ曲の重複登録は起きない）");
  assertEqual(new Set(SONGS.map((s) => s.title.normalize("NFKC").replace(/\s/g, ""))).size, SONGS.length, "曲名にも重なりが無い（4択に同じ名前が2つ並ばない）");
  [0, 1, 3].forEach((n) => assertEqual(validatePlayablePoolSize(ready.slice(0, n)) !== null, true, `音源のある曲が${n}曲：4択を作れないので始めず、理由を出す`));
  assertEqual(validatePlayablePoolSize(ready.slice(0, MIN_SONGS_REQUIRED)), null, "4曲あれば始められる");
  assertEqual(resolveQuestionCount("10", 4), 4, "出題数（10問）より曲が少ない（4曲）：4問に減らす");
  assertEqual(resolveQuestionCount("all", 4), 4, "全問：曲の数だけ");
  const pool = ready.slice(0, 4);
  const qs = buildQuizQuestions(pool, resolveQuestionCount("10", pool.length));
  assertEqual(new Set(qs.map((q) => q.song.id)).size, 4, "曲が少なくても、1回の中で同じ曲を2回出さない");
  assertEqual(qs.every((q) => q.choices.length === 4 && new Set(q.choices.map((c) => c.id)).size === 4 && q.choices.some((c) => c.id === q.song.id)), true, "どの問題も4択（重なりなし・正解を含む）");
  const one = buildReviewQuizQuestions([ready[0]], ready.slice(0, 10));
  assertEqual(one.length === 1 && one[0].choices.length === 4, true, "対象曲が1曲（間違えた曲・苦手曲が1曲）：1問だけ・選択肢は広いところから4つ");
  const dup = buildQuestionsFromSongIds([ready[0].id, ready[0].id, "no-such-song"], ready.slice(0, 10));
  assertEqual(dup.length, 2, "（記録）同じ曲IDを2回渡すと2問になる。呼び出し側（苦手曲・問題をつくる）は重なりの無い一覧を渡している");
  const plan1 = planCustomAudioQuiz({ playableSelectedSongs: [ready[0]], categoryPlayablePool: ready.slice(0, 2), allPlayableSongs: ready.slice(0, 6) });
  assertEqual(plan1.ok && plan1.widened, true, "問題をつくる：選んだ曲が1曲・カテゴリに2曲だけ→選択肢を音源のある全曲へ広げて始める");
  const plan0 = planCustomAudioQuiz({ playableSelectedSongs: [], categoryPlayablePool: [], allPlayableSongs: ready.slice(0, 6) });
  assertEqual(plan0.ok, false, "問題をつくる：選んだ曲に音源が無い→始めず理由を出す");
  const missed = getMissedSongs([
    { song: ready[0], resultType: "wrong" },
    { song: ready[0], resultType: "skip" },
    { song: ready[1], resultType: "correct" },
    { song: ready[2], resultType: "reveal" },
  ]);
  assertEqual(missed.map((s) => s.id), [ready[0].id, ready[2].id], "間違えた曲：不正解・スキップ・答えを見るを、重なりなしで集める");
}

// ===== レビュー R1 M-1：正解数バトルの前の記録を消えたように見せない（表示だけ） =====
async function runHardLegacyDisplayTests() {
  console.log("--- v452 games：正解数バトルの前の記録の表示（R1 M-1） ---");
  assertEqual(describeTimeAttackBestChip({ rule: "hard", bestMs: null, legacyBestMs: 3000 }), "自己ベスト（全問正解）：記録なし（以前の記録 3.00秒・まちがえた回も含む）", "チップ：全問正解の記録が無くても、前の記録を添えて見せる");
  assertEqual(describeTimeAttackBestChip({ rule: "hard", bestMs: 40000, legacyBestMs: 3000 }), "自己ベスト（全問正解）：40.00秒", "チップ：全問正解の記録があればそれだけ");
  assertEqual(describeTimeAttackBestChip({ rule: "hard", bestMs: null, legacyBestMs: null }), "自己ベスト（全問正解）：記録なし", "チップ：どちらも無ければ記録なし");
  assertEqual(describeTimeAttackBestChip({ rule: "normal", bestMs: 12340, legacyBestMs: null }), "自己ベスト：12.34秒", "チップ：ノーマルは今まで通り");
  assertEqual(describeTimeAttackBestChip({ rule: "loveChain", bestMs: null }), "自己ベスト：記録なし", "チップ：ノーミスチャレンジも今まで通り");
  assertEqual(describeLegacyTimeNote(3000, fmt), "（以前の記録 3.00秒 は、まちがえた回も含みます）", "結果画面に添える文");
  assertEqual(describeLegacyTimeNote(null, fmt), "", "前の記録が無ければ何も添えない");
  const main = await fetchText("./js/main.js");
  assertEqual(/describeTimeAttackBestChip\(\{ rule, bestMs, legacyBestMs \}\)/.test(main), true, "準備画面のチップは前の記録も渡す");
  const ta = await fetchText("./js/timeAttackScreen.js");
  assertEqual(/describeLegacyTimeNote\(/.test(ta) && /記録なし\$\{legacyNote\}/.test(ta) && /はじめての記録です\$\{legacyNote\}/.test(ta), true, "結果画面：全問正解の記録が無いときは前の記録を添える");
  // データに触らない：表示の関数は読むだけ（前の記録のキーはそのまま）
  const key = "equalLoveIntroQuiz.timeAttackBest.hard.5.all";
  const saved = localStorage.getItem(key);
  try {
    localStorage.setItem(key, "3000");
    describeTimeAttackBestChip({ rule: "hard", bestMs: null, legacyBestMs: getTimeAttackBest("hard", "5", "all") });
    assertEqual(localStorage.getItem(key), "3000", "表示しても前の記録は変わらない");
  } finally {
    saved === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved);
  }
}

export async function runGamesV452Tests() {
  await runHardLegacyDisplayTests();
  runSelfBestRuleTests();
  runSelfBestStorageTests();
  await runSelfBestCallSiteTests();
  await runMissedSongSheetV452Tests();
  runPartySongIdTests();
  await runDoubleSaveGuardTests();
  runBoundaryTests();
}
