// 【2026-12-07 v442 新設】PC の試験で、本番の Firebase に「うっかり」つながないための守り（safety-tech）。
//
// 【なぜ必要か】v441 の初見レビューで、係が Firebase を止める設定を付けずに、PC の試験用の配信
// （http://127.0.0.1:<番号>/index.html）を1回開いた。アプリは開いただけで本番の Firebase に匿名ログインし、
// 本番の Authentication に匿名の利用者が1件増えた可能性がある（C:\EqualLove-ai-lab\v442\safety-tech\NOTES.md）。
// 道具の側で止める約束（tools\appbase.py など）は、係が付け忘れると効かない。そこでアプリの側でも、
// 「PC の試験用の配信（自分の PC の中だけの名前）では、はっきり印を付けない限り本番の Firebase につながない」ようにする。
//
// 【決まり】（v442 のときの形。v443 で下のとおり強めた）
//   ・本番（GitHub Pages など、自分の PC 以外の名前）：今までどおり つなぐ（利用者の動きは何も変わらない）
//   ・自分の PC の中だけの名前（localhost・*.localhost・127.x.x.x・[::1]・0.0.0.0）：既定で つながない
//       → 本人がわざと PC でオンラインの機能を確かめたいときだけ、アドレスの後ろに ?firebase=live を付ける
//   ・どの名前でも ?firebase=off を付けたら、その1回の読み込みは つながない（本番サイトの確認用。保存しない）
//   ・スマホから LAN の番号（192.168.x.x など）で開く本人の試験は、自分の PC の名前ではないので対象外
//     （そちらは v438 の試験版の印 js/previewBuild.js が守る）
// 「つながない」ときは、試験版の印と同じく：実在しない設定で初期化・匿名ログインしない・データベースを切った状態
// （js/firebaseClient.js）。画面は変えない（試験の撮影の見た目を変えないため。札も出さない）。
//
// 【2026-12-07 v443 ops-safety で強めた】v442 の決まりは「自分の PC の名前だけ つながない、それ以外は つなぐ」だった。
// これだと、LAN の番号（192.168.x.x・10.x・100.64〜127.x〈Tailscale など〉）を試験の道具で直接開いたとき、
// 別のプレビューの住所（PC の名前・*.local・127.0.0.1.nip.io のような名前・file:）で開いたとき、
// Node でアプリの JS を動かしたとき（location が無い）に、本番の Firebase へつないでしまう。
// そこで「本番の公開の住所（togashi-sota.github.io）だけ つなぐ。それ以外はどこでも、?firebase=live を付けない限り つながない」に変えた。
//   ・公開のアプリ（GitHub Pages）の動きは変わらない（住所が同じなので今までどおり つなぐ）
//   ・本人の iPhone の試験版（serve_preview.mjs が配る LAN の住所）は、前から試験版の印でつながない（同じ）
//   ・本人がわざと PC・LAN でオンラインの機能を確かめたいときは、今までどおり ?firebase=live を付ける
//
// このファイルは Firebase も画面も読み込まない（テストから安全に読めるように、純粋な関数と定数だけ）。

export const FIREBASE_CONNECTION_PARAM = "firebase";
export const FIREBASE_CONNECTION_LIVE = "live";
export const FIREBASE_CONNECTION_OFF = "off";

// 本番の公開の住所（GitHub Pages）。ここだけが既定で つなぐ。
// 【注意】独自ドメインなどへ引っ越すときは、ここに新しい住所を足す（足さないと、その住所ではオンラインの機能が使えない）。
export const PRODUCTION_HOSTS = Object.freeze(["togashi-sota.github.io"]);

function normalizeHost(hostname) {
  if (typeof hostname !== "string") return "";
  return hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

export function isProductionHost(hostname) {
  return PRODUCTION_HOSTS.includes(normalizeHost(hostname));
}

// 自分の PC の中だけで使う名前か（外の人が同じ名前でこのアプリを開くことは無い）。
export function isLocalDevelopmentHost(hostname) {
  const host = normalizeHost(hostname);
  if (host === "") return false;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "::1" || host === "0:0:0:0:0:0:0:1" || host === "0.0.0.0") return true;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
}

// 家・学校の中の番号（LAN）や、その中だけで通じる名前か。（記録の理由を分けるためだけに使う。どちらも既定でつながない）
//   10.x・172.16〜31.x・192.168.x・169.254.x・100.64〜127.x（Tailscale などの共有の番号）・fc00::/7・fe80::/10・*.local・点の無い名前
export function isPrivateNetworkHost(hostname) {
  const host = normalizeHost(hostname);
  if (host === "") return false;
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
  }
  if (host.includes(":")) return /^f[cd][0-9a-f]{0,2}:/.test(host) || /^fe[89ab][0-9a-f]?:/.test(host);
  return host.endsWith(".local") || !host.includes(".");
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
//   戻り値：{ connect: true|false, reason }
//     reason：production（本番の住所）／url-off（?firebase=off）／local-opt-in（本番以外で ?firebase=live）／
//             local-default-off（自分の PC の名前）／lan-default-off（LAN の番号・*.local など）／
//             file-default-off（file: で開いた）／no-location-off（Node など、場所が分からない）／other-host-off（そのほかの住所）
export function decideFirebaseConnection({ hostname, search, protocol } = {}) {
  const param = readConnectionParam(search);
  if (param === FIREBASE_CONNECTION_OFF) return Object.freeze({ connect: false, reason: "url-off" });
  const proto = typeof protocol === "string" ? protocol.toLowerCase() : "";
  if (isProductionHost(hostname) && (proto === "" || proto === "https:")) return Object.freeze({ connect: true, reason: "production" });
  if (param === FIREBASE_CONNECTION_LIVE && proto !== "file:" && normalizeHost(hostname) !== "") {
    return Object.freeze({ connect: true, reason: "local-opt-in" });
  }
  if (proto === "file:") return Object.freeze({ connect: false, reason: "file-default-off" });
  if (typeof hostname !== "string" || normalizeHost(hostname) === "") return Object.freeze({ connect: false, reason: "no-location-off" });
  if (isLocalDevelopmentHost(hostname)) return Object.freeze({ connect: false, reason: "local-default-off" });
  if (isPrivateNetworkHost(hostname)) return Object.freeze({ connect: false, reason: "lan-default-off" });
  return Object.freeze({ connect: false, reason: "other-host-off" });
}

// このページでの決定（起動のときに1回だけ読む）。
// 【v443】location が無い所（Node など）では「つながない」（v442 までは「つなぐ」だった。Node でアプリの JS を動かす試験が
// 本番へつながないように。ブラウザ・Service Worker には location があるので、公開のアプリには関係しない）。
export const FIREBASE_CONNECTION =
  typeof location !== "undefined" && location
    ? decideFirebaseConnection({ hostname: location.hostname, search: location.search, protocol: location.protocol })
    : Object.freeze({ connect: false, reason: "no-location-off" });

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
