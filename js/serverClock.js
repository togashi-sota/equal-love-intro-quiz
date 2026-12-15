// Firebase のサーバー時刻の推定（端末の時計＋.info/serverTimeOffset）を、招待などの画面から使うための部品
// （2026-12-16 v453 online2係）。中身の計算は js/presencePayloads.js の createServerClock（純粋関数・テストあり）。
//
// 【なぜ必要か】ルームへの招待・一緒に遊ぶ招待は、送る端末の時計で createdAt・expiresAt を書いていた。
// 本番の Rules（v2.2）は createdAt を「サーバー時刻±2分」で確かめるため、時計が2分以上ずれた端末からは
// 招待が送れなかった（一緒に遊ぶ招待は「送信中のものがあります」という別の理由が出ていた）。
// 受け取る側も自分の時計で期限（5分）を判定していたため、時計が進んでいる端末では届いた招待が消えて見えた。
// .info/serverTimeOffset は端末の中で計算される値で、読み取りの課金は発生しない。
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { database } from "./firebaseClient.js";
import { createServerClock } from "./presencePayloads.js";

const clock = createServerClock({
  subscribe: (onOffset) => onValue(ref(database, ".info/serverTimeOffset"), (snapshot) => onOffset(snapshot.val())),
});

// 画面の表示（期限の判定など）に使う「今」。オフセットがまだ届いていなければ端末の時計のまま。
export function getServerNowMs() {
  return clock.getNowMs();
}

// Firebase へ書く時刻に使う「今」。オフセットがまだ届いていなければ少しだけ待つ。
export function readServerNowMs(options) {
  return clock.readNowMs(options);
}
