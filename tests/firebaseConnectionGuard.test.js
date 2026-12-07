// 【2026-12-07 v442 新設】PC の試験用の配信で本番の Firebase につながない守り（js/firebaseConnectionGuard.js）のテスト。
// いちばん大事なのは：
//   ・本番（GitHub Pages など）は今までどおり つなぐ（利用者の動きは変わらない）
//   ・127.0.0.1・localhost では、?firebase=live の印が無い限り つながない（係が通信を止め忘れても本番へ届かない）
//   ・?firebase=off は、どの場所でも その1回は つながない（本番サイトの確認用）
//   ・スマホから LAN の番号で開く本人の試験（192.168.x.x 等）は対象外（試験版の印が守る）
import { assertEqual } from "./test-utils.js";
import {
  FIREBASE_CONNECTION,
  FIREBASE_CONNECTION_PARAM,
  decideFirebaseConnection,
  isLocalDevelopmentHost,
  markFirebaseConnection,
} from "../js/firebaseConnectionGuard.js";

async function fetchText(path) {
  const response = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
  return response.text();
}

export async function runFirebaseConnectionGuardTests() {
  console.log("--- Firebase 接続の守り（PC の試験用の配信ではつながない）---");

  // 自分の PC の中だけの名前
  assertEqual(
    ["localhost", "LOCALHOST", "app.localhost", "127.0.0.1", "127.1.2.3", "[::1]", "::1", "0.0.0.0", "localhost."].map(isLocalDevelopmentHost),
    [true, true, true, true, true, true, true, true, true],
    "自分の PC の中だけの名前（localhost・*.localhost・127.x・::1・0.0.0.0）を見分ける"
  );
  assertEqual(
    ["togashi-sota.github.io", "192.168.10.104", "100.64.1.2", "10.0.0.5", "localhost.example.com", "127.0.0.1.example.com", "", null, undefined].map(isLocalDevelopmentHost),
    [false, false, false, false, false, false, false, false, false],
    "本番・LAN の番号・それらしい別の名前は、自分の PC の名前として扱わない"
  );

  // 決定
  const d = (hostname, search = "") => {
    const r = decideFirebaseConnection({ hostname, search });
    return `${r.connect ? "つなぐ" : "つながない"}:${r.reason}`;
  };
  assertEqual(d("togashi-sota.github.io"), "つなぐ:production", "本番はこれまでどおりつなぐ");
  assertEqual(d("togashi-sota.github.io", "?firebase=live"), "つなぐ:production", "本番に live を付けても同じ（何も変わらない）");
  assertEqual(d("togashi-sota.github.io", "?firebase=off"), "つながない:url-off", "本番でも ?firebase=off の1回はつながない（本番サイトの確認用）");
  assertEqual(d("127.0.0.1"), "つながない:local-default-off", "127.0.0.1 は既定でつながない");
  assertEqual(d("localhost", "?calltext=on"), "つながない:local-default-off", "ほかの印があっても、live が無ければつながない");
  assertEqual(d("127.0.0.1", "?firebase=live"), "つなぐ:local-opt-in", "本人がわざと ?firebase=live を付けたときだけ PC でもつなぐ");
  assertEqual(d("127.0.0.1", "?x=1&firebase=LIVE"), "つなぐ:local-opt-in", "大文字・ほかの印との並びでも読める");
  assertEqual(d("127.0.0.1", "?firebase=yes"), "つながない:local-default-off", "live 以外の値ではつながない");
  assertEqual(d("192.168.10.104"), "つなぐ:production", "LAN の番号（スマホからの本人の試験）は対象外（試験版の印が守る）");
  assertEqual(d(undefined), "つなぐ:production", "場所が分からないときは今までどおり");
  assertEqual(FIREBASE_CONNECTION_PARAM, "firebase", "印の名前は firebase");

  // この tests.html（127.0.0.1 で配る）自身はつながない
  assertEqual(FIREBASE_CONNECTION.connect, !isLocalDevelopmentHost(location.hostname) || new URLSearchParams(location.search).get("firebase") === "live", "このページの決定は場所どおり");

  // 印（data-firebase-connection）
  const doc = document.implementation.createHTMLDocument("t");
  markFirebaseConnection({ connect: false, reason: "local-default-off" }, doc);
  assertEqual([doc.documentElement.dataset.firebaseConnection, doc.documentElement.dataset.firebaseConnectionReason], ["off", "local-default-off"], "試験の道具が読む印を書く（つながない）");
  markFirebaseConnection({ connect: true, reason: "production" }, doc);
  assertEqual(doc.documentElement.dataset.firebaseConnection, "live", "つなぐときは live");
  markFirebaseConnection({ connect: false }, null);
  assertEqual(true, true, "document が無くても例外にしない");

  // firebaseClient.js の配線
  const client = await fetchText("js/firebaseClient.js");
  const guardIndex = client.indexOf("const OFFLINE_MODE = PREVIEW_BUILD ?? (FIREBASE_CONNECTION.connect ? null : FIREBASE_CONNECTION);");
  assertEqual(
    [
      client.includes('import { FIREBASE_CONNECTION, markFirebaseConnection } from "./firebaseConnectionGuard.js";'),
      guardIndex !== -1 && guardIndex < client.indexOf("initializeApp("),
      client.indexOf("if (OFFLINE_MODE) goOffline(database);") > guardIndex,
      client.includes("previewBuild: OFFLINE_MODE"),
    ],
    [true, true, true, true],
    "firebaseClient.js：初期化より前に決め、つながないときは設定・ログイン・データベースを止める"
  );
  // 決定の部品は Firebase・画面・保存を使わない
  const guard = await fetchText("js/firebaseConnectionGuard.js");
  assertEqual(
    [/\bimport\b/.test(guard.replace(/^\/\/.*$/gm, "")), /localStorage|sessionStorage|indexedDB/.test(guard.replace(/^\/\/.*$/gm, "")), /firebasejs|gstatic/.test(guard.replace(/^\/\/.*$/gm, ""))],
    [false, false, false],
    "firebaseConnectionGuard.js：ほかを読み込まず・端末に保存せず・Firebase を読まない"
  );
  // Firebase の初期化はアプリの中で firebaseClient.js の1か所だけ（ほかに本番へつなぐ入口を作らない）
  const sw = await fetchText("sw.js");
  assertEqual(sw.includes('"./js/firebaseConnectionGuard.js"'), true, "sw.js の事前保存の一覧に入っている");
}
