// 【2026-12-15 v452 online係 新設】オンライン対戦で、ほかの端末から届いた値を「ホストが使う前に」確かめる小さな関数。
// Firebase も画面も読み込まない（テストから安全に読めるように、純粋な関数だけ）。
//
// 【なぜ必要か】（エミュレーターの試験で確認。C:\EqualLove-ai-lab\v452\online\NOTES.md）
// ① 一瞬バトル・一瞬協力では、matches/{試合}/audioFailures/{問題}/{uid} に1件でも報告があると、
//    ホストがその問題を無効にする。ところが Rules（今の本番と同じはずの v2.2）は「自分の uid のところなら誰でも書ける」ので、
//    観戦者やルームのコードを知っている部外者が報告を書くと、参加者でないのに問題を無効にできた。
//    → ホストは、その試合の参加者（participants）の報告だけを数える。
// ② 歌詞クイズ対戦の回答の submittedAt は、アプリはサーバーの時刻（serverTimestamp）で書くが、Rules は数値なら何でも通す。
//    改造した端末が「1時間後」の時刻を書くと、早押しの「最後の回答から 1.5 秒待つ」判定がいつまでも終わらず、問題が止まった。
//    → ホストは、ホストの今のサーバー時刻より先の値を「今＋少しの余裕」に、問題が始まる前の値を「問題の開始」にそろえて使う。
//    ふつうの端末の値はこの範囲に入るので、何も変わらない（余裕はホストの時刻の推定のずれを吸収するため）。

// ホストの時刻の推定（サーバーとの時刻のずれの補正）の誤差を吸収する余裕。ふつうは数十ミリ秒。
export const SUBMITTED_AT_FUTURE_TOLERANCE_MS = 2000;

// reportsByUid（{ uid: 値 }）のうち、participants（{ uid: {...} }）に入っている uid だけを返す。
export function filterParticipantReportUids(reportsByUid, participants) {
  if (!reportsByUid || typeof reportsByUid !== "object") return [];
  const allowed = participants && typeof participants === "object" ? participants : {};
  return Object.keys(reportsByUid).filter((uid) => Object.prototype.hasOwnProperty.call(allowed, uid));
}

// 回答の submittedAt を [questionStartedAt, hostNowMs + 余裕] の範囲へそろえた「写し」を返す（元の値は変えない）。
// 数値でない submittedAt（serverTimestamp が確定する前の形など）は、そのまま返す（今までの扱いを変えない）。
export function clampReportedSubmittedAt(answer, { questionStartedAt, hostNowMs }) {
  if (!answer || typeof answer !== "object" || typeof answer.submittedAt !== "number") return answer;
  let value = answer.submittedAt;
  if (typeof hostNowMs === "number" && Number.isFinite(hostNowMs)) value = Math.min(value, hostNowMs + SUBMITTED_AT_FUTURE_TOLERANCE_MS);
  if (typeof questionStartedAt === "number" && Number.isFinite(questionStartedAt)) value = Math.max(value, questionStartedAt);
  return value === answer.submittedAt ? answer : { ...answer, submittedAt: value };
}
