// 【2026-12-15 v452 games 係】本人の指示 §6（自己ベストの決まり）・§13（間違えた曲の復習）・§7（各モードの境目）のテスト。
// 本物の音源・歌詞は使わない（曲ID・自作の値だけ）。
import {
  CLEAN_TIME_BEST_SEGMENT,
  HARD_RULE_CLEAN_BEST_KEY,
  isCleanClearRun,
  resolveTimeAttackBestRuleKey,
  isTimeAttackRunEligibleForTimeBest,
  describeTotalTimeBestLine,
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
    "自己ベスト合計タイムは、全問正解した回だけ記録します",
    "全部まちがい・記録なし：「更新しました」と言わず、決まりを1行で伝える"
  );
  assertEqual(
    describeTotalTimeBestLine({ isCleanClear: false, isNewRecord: false, cleanBestMs: null, legacyBestMs: 6140, format: fmt }),
    "自己ベスト合計タイムは、全問正解した回だけ記録します（以前の記録 6.14秒 は、まちがえた回も含みます）",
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

export async function runGamesV452Tests() {
  runSelfBestRuleTests();
  runSelfBestStorageTests();
  await runSelfBestCallSiteTests();
}
