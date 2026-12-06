// 質問AI：この端末の中の設定と記録を、答えを作るときだけ読む（2026-12-07 v441 新設）。DOM に触れない。
// 読むもの：推しメン（js/oshiMembers.js と同じ保存）・聖地巡礼の行きたい（♡）・行った記録（js/seichiStore.js と同じ保存）の id だけ。
// 【決まり】読むだけ（書かない・消さない）。外へ送らない・質問AI の中にも残さない（質問のたびに読み直し、答えを作ったら捨てる）。
//   行った日付・メモ・写真・位置は読まない（おすすめに要るのは「どの場所に行ったか」だけ）。読めないとき（プライベートブラウズなど）は空。
import { getFavoriteMemberIds, getMostOshiMemberId } from "./oshiMembers.js";
import { SEICHI_STORAGE_KEY, sanitizeSeichiState } from "./seichiStore.js";

export function readQaDeviceContext(storage = globalThis.localStorage ?? null) {
  const context = { oshiMemberIds: [], mostOshiMemberId: null, wishSpotIds: [], visitedSpotIds: [] };
  try {
    context.oshiMemberIds = [...getFavoriteMemberIds()];
    context.mostOshiMemberId = getMostOshiMemberId();
  } catch {
    // 推しメンを読めなくても、ほかはそのまま
  }
  try {
    const state = sanitizeSeichiState(storage?.getItem(SEICHI_STORAGE_KEY) ?? null);
    context.wishSpotIds = Object.keys(state.wish);
    context.visitedSpotIds = [...new Set(state.visits.map((visit) => visit.spotId))];
  } catch {
    // 聖地巡礼の記録を読めなくても、ほかはそのまま
  }
  return context;
}
