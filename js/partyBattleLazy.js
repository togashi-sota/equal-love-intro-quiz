// パーティー対戦（1台で対戦）の画面を、［パーティー対戦］を初めて押したときに読み込む入口（2026-12-24 v463 perf11 起動の軽さ）。
// 対象：js/partyBattleScreen.js（と、そこからだけ読む部品：partyBattleEngine・partyBattleVoice・songNameMatcher・
//   partyBattleStorage・permissionMemory・songGroupSelectList。合わせて7ファイル・約190KB）。
//
// 【なぜ】パーティー対戦の設定・声で答える仕組みは、ホームを出すのには要らない。前は起動のときに全部読んでいた。
// 【main.js から見た形は今までと同じ】関数の名前と引数は js/partyBattleScreen.js と同じ（main.js は import の行と、押したときの1か所だけを変えた）。
//   - initPartyBattleScreens(elements)：受け取った部品を覚えるだけ。読めたときに、元の init へそのまま渡す。
//   - openPartyBattleSetup(options)：読み込み済みならその場で（前と同じ）。まだなら読めてから。
//   - abortPartyBattle()：試合中だけ呼ばれる（試合中は必ず読み込み済み）。読む前は、元の関数と同じく何もしない（試合が無い）。
//   - openPartyBattleWhenReady(open)：［パーティー対戦］を押したとき。読めてから open（設定を描いて画面を移す）を呼ぶ。
//     読めなければ案内を出し、画面は移さない（設定が描かれていない画面を見せない）。
// 【オフライン】画面と部品のファイルは、今までどおり Service Worker の一覧（sw.js の APP_SHELL）に入っている。
import { createLazyScreen } from "./lazyInfoScreens.js";

const party = createLazyScreen({ load: () => import("./partyBattleScreen.js"), initName: "initPartyBattleScreens", label: "パーティー対戦" });

export function initPartyBattleScreens(elements) {
  party.init(elements);
}
export function openPartyBattleSetup(options = {}) {
  return party.call("openPartyBattleSetup", [options]);
}
export function abortPartyBattle() {
  if (party.isLoaded()) party.call("abortPartyBattle", []);
}
export function openPartyBattleWhenReady(open) {
  party.whenReady(open);
}
// テスト用：読み込み済みか
export function isPartyBattleLoaded() {
  return party.isLoaded();
}
