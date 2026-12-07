// 【2026-12-07 v442 新設】PC の試験で、本番の Firebase に「うっかり」つながないための守り（safety-tech）。
//
// 【なぜ必要か】v441 の初見レビューで、係が Firebase を止める設定を付けずに、PC の試験用の配信
// （http://127.0.0.1:<番号>/index.html）を1回開いた。アプリは開いただけで本番の Firebase に匿名ログインし、
// 本番の Authentication に匿名の利用者が1件増えた可能性がある（C:\EqualLove-ai-lab\v442\safety-tech\NOTES.md）。
// 道具の側で止める約束（tools\appbase.py など）は、係が付け忘れると効かない。そこでアプリの側でも、
// 「PC の試験用の配信（自分の PC の中だけの名前）では、はっきり印を付けない限り本番の Firebase につながない」ようにする。
//
// 【決まり】
//   ・本番（GitHub Pages など、自分の PC 以外の名前）：今までどおり つなぐ（利用者の動きは何も変わらない）
//   ・自分の PC の中だけの名前（localhost・*.localhost・127.x.x.x・[::1]・0.0.0.0）：既定で つながない
//       → 本人がわざと PC でオンラインの機能を確かめたいときだけ、アドレスの後ろに ?firebase=live を付ける
//   ・どの名前でも ?firebase=off を付けたら、その1回の読み込みは つながない（本番サイトの確認用。保存しない）
//   ・スマホから LAN の番号（192.168.x.x など）で開く本人の試験は、自分の PC の名前ではないので対象外
//     （そちらは v438 の試験版の印 js/previewBuild.js が守る）
// 「つながない」ときは、試験版の印と同じく：実在しない設定で初期化・匿名ログインしない・データベースを切った状態
// （js/firebaseClient.js）。画面は変えない（試験の撮影の見た目を変えないため。札も出さない）。
//
// このファイルは Firebase も画面も読み込まない（テストから安全に読めるように、純粋な関数と定数だけ）。

export const FIREBASE_CONNECTION_PARAM = "firebase";
export const FIREBASE_CONNECTION_LIVE = "live";
export const FIREBASE_CONNECTION_OFF = "off";

// 自分の PC の中だけで使う名前か（外の人が同じ名前でこのアプリを開くことは無い）。
export function isLocalDevelopmentHost(hostname) {
  if (typeof hostname !== "string") return false;
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (host === "") return false;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "::1" || host === "0:0:0:0:0:0:0:1" || host === "0.0.0.0") return true;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
}

function readConnectionParam(search) {
  if (typeof search !== "string" || search === "") return "";
  try {
    return (new URLSearchParams(search).get(FIREBASE_CONNECTION_PARAM) ?? "").trim().toLowerCase();
  } catch {
    return "";
  }
}

// つなぐか・つながないかを決める（場所と、アドレスの印だけで決める。保存はしない）。
//   戻り値：{ connect: true|false, reason: "production"|"local-opt-in"|"local-default-off"|"url-off" }
export function decideFirebaseConnection({ hostname, search } = {}) {
  const param = readConnectionParam(search);
  if (param === FIREBASE_CONNECTION_OFF) return Object.freeze({ connect: false, reason: "url-off" });
  if (isLocalDevelopmentHost(hostname)) {
    if (param === FIREBASE_CONNECTION_LIVE) return Object.freeze({ connect: true, reason: "local-opt-in" });
    return Object.freeze({ connect: false, reason: "local-default-off" });
  }
  return Object.freeze({ connect: true, reason: "production" });
}

// このページでの決定（起動のときに1回だけ読む）。location が無い所（Node など）では「つなぐ」扱い（=今までどおり）。
export const FIREBASE_CONNECTION =
  typeof location !== "undefined"
    ? decideFirebaseConnection({ hostname: location.hostname, search: location.search })
    : Object.freeze({ connect: true, reason: "production" });

// 試験の道具が「守りが効いているか」を読めるように、ページの印（data-firebase-connection）に書く。
// 値：live（つないでいる）／off（つないでいない）。画面の見た目には使わない。
export function markFirebaseConnection(decision, doc = typeof document !== "undefined" ? document : null) {
  try {
    if (doc?.documentElement?.dataset) {
      doc.documentElement.dataset.firebaseConnection = decision?.connect ? FIREBASE_CONNECTION_LIVE : FIREBASE_CONNECTION_OFF;
      doc.documentElement.dataset.firebaseConnectionReason = decision?.reason ?? "";
    }
  } catch {
    // 印を書けなくても、決定そのもの（つなぐ・つながない）は変わらない
  }
}
