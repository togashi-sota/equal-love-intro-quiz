// 「問題をつくる」の選択肢の範囲に「選んだ曲だけ」を足すための決まり（2026-12-16 v453 games2 係・本人の指示 §11）。
//
// 【なぜ要るか】ライブ履歴・セトリの「このセトリで予習・復習」から問題をつくるを開くと、選択肢の範囲の既定が
//   「表題曲のみ」だった。セトリにはカップリング曲・ユニット曲も入るので、正解が表題曲でない問題では
//   選択肢の中で正解だけが表題曲でなくなり、消去法で分かってしまう（v452 lyrics3 の数え上げ：セトリ 75/105 問）。
// 【決まり】
//   ・選択肢の範囲に「選んだ曲だけ」（値 SELECTED_SONGS_DISTRACTOR_MODE）を足す。セトリから開いたときだけ既定にする。
//     ほかの入口（ホームの問題をつくる・保存したセット）の既定は今まで通り「表題曲のみ」（通常の設定は変えない）。
//   ・出題する曲（正解になる曲）と、選択肢に出す曲は別に扱う。どの範囲でも、正解の曲は必ず選択肢に入る
//     （各形式の組み立て側が「正解が範囲に無ければ足す」作りになっている。下の resolve… はその前の母集団だけを決める）。
//   ・選んだ曲が少ないと、選択肢がいつも同じ顔ぶれになる（2026-10-01 に本人が「選択した曲だけ」をやめた理由）。
//     そこで「選んだ曲だけ」で選択肢を作るのは、使える曲が MIN_SELECTED_SONGS_FOR_OWN_CHOICES 曲以上
//     （かつ選択肢の数以上）あるときだけにし、足りなければ全曲から選ぶ（正解は必ず入る）。
//   ・2026-10-01 より前に保存されたセットの旧い値 "selected" とは別の値にした。旧いセットの今の動き
//     （範囲の決まりに当てはまらず全曲になる）を、勝手に変えないため。
// このファイルは DOM・保存に触れない純粋関数だけ（テストしやすくするため）。

export const SELECTED_SONGS_DISTRACTOR_MODE = "selected-songs";

// 「選んだ曲だけ」で選択肢を作るのに必要な最低の曲数。4択でも正解以外に7曲から選べ、毎回同じ顔ぶれになりにくい数。
export const MIN_SELECTED_SONGS_FOR_OWN_CHOICES = 8;

export function isSelectedSongsDistractorMode(distractorMode) {
  return distractorMode === SELECTED_SONGS_DISTRACTOR_MODE;
}

// 選択肢の数の設定（"4"・"10"・"30"・"50"・"all"＝全曲検索、または数）から、「選んだ曲だけ」に必要な曲数を出す。
// 全曲検索は数の決まりが無いので、最低の曲数だけを求める。
export function requiredSongsForSelectedScope(answerPoolSizeValue = "4") {
  const asNumber = Number(answerPoolSizeValue);
  const choiceCount = Number.isFinite(asNumber) && asNumber > 0 ? asNumber : 4;
  return Math.max(MIN_SELECTED_SONGS_FOR_OWN_CHOICES, choiceCount);
}

// 選択肢の母集団を決める（曲でも曲IDでも、配列の中身はそのまま返す）。
//   distractorMode       : 選んだ範囲（"title-track" など、または SELECTED_SONGS_DISTRACTOR_MODE）
//   selectedPool         : 選んだ曲のうち、この形式で使える曲（音源・歌詞がある曲など。呼び出し側が絞る）
//   categoryPool         : 範囲がカテゴリーのときの母集団（今まで通りの値）
//   allPool              : この形式で使える全曲（足りないときに広げる先）
//   answerPoolSizeValue  : 選択肢の数の設定（イントロ系は "4"）
// 戻り値：{ pool, widened }（widened＝「選んだ曲だけ」では足りず全曲へ広げた）
export function resolveCustomQuizDistractorPool({ distractorMode, selectedPool, categoryPool, allPool, answerPoolSizeValue = "4" }) {
  if (!isSelectedSongsDistractorMode(distractorMode)) {
    return { pool: categoryPool, widened: false };
  }
  const uniqueSelected = dedupeById(selectedPool ?? []);
  if (uniqueSelected.length >= requiredSongsForSelectedScope(answerPoolSizeValue)) {
    return { pool: uniqueSelected, widened: false };
  }
  return { pool: allPool, widened: true };
}

function dedupeById(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = typeof item === "string" ? item : item?.id;
    if (key === undefined || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 保存したセットの一覧・詳細に出す、選択肢の範囲の名前（js/customQuizPresetsScreen.js）
export const SELECTED_SONGS_DISTRACTOR_LABEL = "選んだ曲だけ";
