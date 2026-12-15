// 自己ベストに「数えてよい回」の決まりを1か所にまとめたファイル（2026-12-15 v452 games 係・本人の指示 §6）。
//
// 【なぜ要るか】本人のスクショで、4問すべてミスなのに「このモードの自己ベスト合計タイムを更新しました！」と出た。
//   原因（コードで確認）：通常のイントロクイズ・アウトロクイズの「合計タイム」の自己ベストは、各問題の考えた時間の合計を
//   正誤に関係なく保存していた（js/main.js renderResult → saveNormalQuizTimeBestIfBetter／saveOutroQuizTimeBestIfBetter）。
//   まちがいの選択肢をすぐ押せば、合計タイムはいくらでも短くなる。タイムアタックの「正解数バトル」（hard）も、
//   1回まちがえたらその問題が終わる決まりなので、全部まちがえて速く進めば同じことが起きた（js/timeAttackScreen.js）。
// 【決まり（これからの記録だけに効く）】
//   ・時間を競う自己ベストは「全問正解（まちがい・スキップ・答えを見る なし）」の回だけを数える。
//     ランキングの対象（全問正解の回だけ）と同じ考え方にそろえる。
//   ・前の決まりで保存した記録は消さない・直さない（本人の指示：過去の記録を削除・再集計しない）。
//     新しい決まりの記録は、前の記録と混ざらないよう別の保存キーに置く（下の CLEAN_TIME_BEST_SEGMENT）。
//     キーの頭（normalQuizTimeBest. など）は今までと同じなので、バックアップ・引き継ぎ・データの見比べ（js/backupSync.js・
//     js/identityDataComparison.js の「頭で選ぶ」一覧）にそのまま入る（バックアップのコードは変えない）。
//   ・得点の自己ベスト（highScore）は今のまま（まちがえると点が入らないので、まちがいで有利にならない）。
// このファイルは DOM・localStorage に触れない（テストしやすくするため）。

// 「全問正解」の回の新しい合計タイムの記録を置く、キーの中の目印（例：normalQuizTimeBest.clean.5.all）。
// 前の記録のキー（normalQuizTimeBest.5.all）とは、出題数の位置に "clean" が入るので重ならない（出題数に "clean" という値は無い）。
export const CLEAN_TIME_BEST_SEGMENT = "clean";

// タイムアタックの「正解数バトル」（rule: "hard"）の、新しい決まりの記録のルール名（キー：timeAttackBest.hardClean.5.all など）。
// ノーマル（normal）・ノーミスチャレンジ（loveChain）は前から「全問正解しないと終わらない／記録しない」決まりなので変えない。
export const HARD_RULE_CLEAN_BEST_KEY = "hardClean";

// 1回の結果が「全問正解」か。questionCount は実際に出した問題の数。
// 0問（何も出せなかった）は全問正解と言わない。
export function isCleanClearRun({ questionCount, correctCount, wrongCount = 0, skippedCount = 0 }) {
  return (
    Number.isFinite(questionCount) &&
    questionCount > 0 &&
    correctCount === questionCount &&
    wrongCount === 0 &&
    skippedCount === 0
  );
}

// タイムアタックの自己ベストを読む・書くときに使うルール名。正解数バトルだけ新しい保存先にする。
export function resolveTimeAttackBestRuleKey(rule) {
  return rule === "hard" ? HARD_RULE_CLEAN_BEST_KEY : rule;
}

// タイムアタックの1回が、自己ベスト（合計タイム）として数えてよい回か。
//   ・ノーミスチャレンジで途中終了（runFailed）した回は数えない（今まで通り）
//   ・正解数バトルは、全問を1回目で正解した回（missCount 0・正解数＝問題数）だけ
//   ・ノーマルは、まちがえても正解するまで続く（まちがいは時間として入る）ので今まで通り
export function isTimeAttackRunEligibleForTimeBest({ rule, runFailed, correctCount, missCount, questionCount }) {
  if (runFailed) return false;
  if (rule === "hard") {
    return Number.isFinite(questionCount) && questionCount > 0 && correctCount === questionCount && missCount === 0;
  }
  return true;
}

// 通常のイントロクイズ・アウトロクイズの結果に出す「自己ベスト合計タイム」の1行。
//   isCleanClear：今回が全問正解か
//   isNewRecord：今回の記録で新しい決まりの自己ベストを更新したか
//   cleanBestMs：新しい決まり（全問正解の回だけ）の自己ベスト（無ければ null）
//   legacyBestMs：前の決まりで保存した記録（まちがいがあった回も入っている。無ければ null）
//   format：ミリ秒 → 表示（js/main.js の formatResponseSeconds）
export function describeTotalTimeBestLine({ isCleanClear, isNewRecord, cleanBestMs, legacyBestMs = null, format }) {
  if (isCleanClear && isNewRecord) return "🎉 このモードの自己ベスト合計タイムを更新しました！";
  if (cleanBestMs !== null && cleanBestMs !== undefined) {
    const base = `このモードの自己ベスト合計タイム：${format(cleanBestMs)}`;
    return isCleanClear ? base : `${base}（全問正解の回だけ記録します）`;
  }
  // 【v453 レビュー R2 小-2】全問正解したのに記録が無い＝保存に失敗した（容量不足など）。「記録なし」と出すと、
  // 全問正解が記録されないように読めるので、保存できなかったことをそのまま伝える
  if (isCleanClear) return "このモードの自己ベスト合計タイム：今回の記録を保存できませんでした";
  // まだ全問正解の記録が無い
  const legacyNote =
    legacyBestMs !== null && legacyBestMs !== undefined
      ? `（以前の記録 ${format(legacyBestMs)} は、まちがえた回も含みます）`
      : "";
  // 【v453 games2・§7】新しい記録がまだ無いことを「記録なし」とはっきり出す（本人の指示）。前の記録は消さず、別のものとして添える
  return `自己ベスト合計タイム（全問正解の回）：記録なし${legacyNote}`;
}

// 【v452 games・レビュー R1 M-1】正解数バトルで、全問正解の記録（hardClean）がまだ無い人に、前の記録（hard）を消えたように見せない。
// 前の記録は「まちがえた回も含む」と添えて見せるだけ（データは読むだけ・書き換えない）。
export function describeLegacyTimeNote(legacyBestMs, format) {
  if (legacyBestMs === null || legacyBestMs === undefined) return "";
  return `（以前の記録 ${format(legacyBestMs)} は、まちがえた回も含みます）`;
}

// タイムアタックの準備画面の「自己ベスト」チップの文字。
//   bestMs：今のルールの自己ベスト（正解数バトルは全問正解の記録）／legacyBestMs：正解数バトルの前の記録（ほかのルールは null）
export function describeTimeAttackBestChip({ rule, bestMs, legacyBestMs = null }) {
  const seconds = (ms) => `${(ms / 1000).toFixed(2)}秒`;
  if (rule !== "hard") return bestMs !== null ? `自己ベスト：${seconds(bestMs)}` : "自己ベスト：記録なし";
  if (bestMs !== null) return `自己ベスト（全問正解）：${seconds(bestMs)}`;
  if (legacyBestMs !== null && legacyBestMs !== undefined) return `自己ベスト（全問正解）：記録なし（以前の記録 ${seconds(legacyBestMs)}・まちがえた回も含む）`;
  return "自己ベスト（全問正解）：記録なし";
}
