// 【2026-12-05 v438 新設】「試験版（プレビュー）」の印。本人が iPhone で次の版の候補を、本番のアプリ・本番のデータを
// 壊さずに確かめるためのもの（取りまとめ役の約束 CONTRACTS P）。
//
// 【印の出どころ】本番（GitHub Pages）の index.html には、この印（<meta name="equal-love-preview-build">）が無い。
// 印は、PC の試験用の配信（C:\EqualLove-ai-lab\v438\preview\serve_preview.mjs）が index.html を配るときにだけ、
// 配る中身に書き足す（リポジトリのファイルは書き換えない）。印が無ければ PREVIEW_BUILD は null で、今までと何も変わらない
// （本番では、このファイルは「印が無いことを確かめる」だけ。tests/previewBuild.test.js で確かめている）。
//
// 【印があるとき（試験版）】
//   ・Firebase の本番の設定を使わない・匿名ログインもしない・データベースにもつながない（js/firebaseClient.js）
//     → オンライン対戦・フレンド・ランキング・クラウドのバックアップ・機種変更の引き継ぎは、試験版では使えない
//   ・画面に「試験版」の札と、使えない機能の説明を出す（js/previewBuildUi.js。試験版のときだけ読み込む）
//
// このファイルは Firebase も画面も読み込まない（テストから安全に読めるように、純粋な関数と定数だけにする）。

export const PREVIEW_BUILD_META_NAME = "equal-love-preview-build";
export const PREVIEW_BUILD_KIND = "equal-love-preview";

// 試験版で Firebase に渡す設定。どれも実在しない値（.invalid は、決して名前の引けない予約済みの名前）。
// 本番の Firebase の値は1つも入れない（本番のプロジェクトにはつながらない）。
export const PREVIEW_OFFLINE_FIREBASE_CONFIG = Object.freeze({
  apiKey: "preview-build-no-firebase",
  authDomain: "equal-love-preview.invalid",
  databaseURL: "https://equal-love-preview.invalid/?ns=equal-love-preview-offline",
  projectId: "equal-love-preview-offline",
  storageBucket: "equal-love-preview.invalid",
  messagingSenderId: "0",
  appId: "preview-build-no-firebase",
});

const SHORT_TEXT_LIMIT = 80;

function shortText(value) {
  return typeof value === "string" ? value.trim().slice(0, SHORT_TEXT_LIMIT) : "";
}

// meta の content（JSON の文字列）を読む。形が違えば null（＝試験版ではない扱い）。
// 例：{"kind":"equal-love-preview","label":"v438 候補","version":"v438","commit":"abc1234","servedAt":"2026-12-05T20:00:00+09:00"}
export function parsePreviewBuild(content) {
  if (typeof content !== "string" || content.trim() === "") return null;
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data) || data.kind !== PREVIEW_BUILD_KIND) return null;
  return Object.freeze({
    kind: PREVIEW_BUILD_KIND,
    label: shortText(data.label) || "試験版",
    version: shortText(data.version),
    commit: shortText(data.commit),
    servedAt: shortText(data.servedAt),
  });
}

// ページの中の印を読む。document が無い所（Service Worker・Node など）では null。
export function readPreviewBuild(doc = typeof document !== "undefined" ? document : null) {
  try {
    const meta = doc?.querySelector?.(`meta[name="${PREVIEW_BUILD_META_NAME}"]`);
    return meta ? parsePreviewBuild(meta.getAttribute("content")) : null;
  } catch {
    return null;
  }
}

// このページが試験版か（起動のときに1回だけ読む。本番では必ず null）。
export const PREVIEW_BUILD = readPreviewBuild();

// Firebase の設定を選ぶ：試験版なら、つながらない設定。そうでなければ、渡された本番の設定をそのまま返す（同じもの）。
export function chooseFirebaseConfig(productionConfig, previewBuild) {
  return previewBuild ? PREVIEW_OFFLINE_FIREBASE_CONFIG : productionConfig;
}

// 匿名ログインを始めてよいか：自動テスト（tests.html）と試験版では始めない。本番は今までどおり始める。
export function shouldStartAnonymousSignIn({ isTestRunner, previewBuild }) {
  return !isTestRunner && !previewBuild;
}
