// 【2026-12-06 v438】統合（git のマージ）の跡が残っていないかの点検。
// v438 の統合で css/seichi.css に衝突の跡（「=======」の行・閉じていない「{」）が残り、後ろのスタイルが全部効かなくなった
// （マイ巡礼の「思い出を残す」のボタンが押せない。第三者 UX レビュー I-01）。同じことが二度と起きないように、
// sw.js の事前保存の一覧にある CSS・JS・HTML をすべて読み、衝突の印の行が無いこと・CSS の { と } の数が合うことを確かめる。
import { assertEqual } from "./test-utils.js";

// 行の頭にある git の衝突の印（7文字）。文字列の中の「=======」の飾り線と区別するため、行全体が印のときだけ数える
const MARKER_LINE = /^(<{7}( .*)?|={7}|>{7}( .*)?)$/;

export function findMergeMarkers(text) {
  return text
    .split(/\r?\n/)
    .map((line, index) => (MARKER_LINE.test(line) ? index + 1 : 0))
    .filter(Boolean);
}

// CSS の { と } の数（コメントと文字列の中は数えない）。depth が 0 で、途中で負にならなければ形が合っている
export function cssBraceBalance(text) {
  const plain = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"\n]*"|'[^'\n]*'/g, "");
  let depth = 0;
  let lowest = 0;
  for (const char of plain) {
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      lowest = Math.min(lowest, depth);
    }
  }
  return { depth, lowest };
}

export async function runMergeLeftoversTests() {
  // 部品の確かめ
  assertEqual(findMergeMarkers("a\n=======\nb\n<<<<<<< HEAD\n>>>>>>> x"), [2, 4, 5], "統合の跡：衝突の印の行を見つける");
  assertEqual(findMergeMarkers('const line = "=======";\n// ======= 飾り'), [], "統合の跡：文字列・コメントの中の飾り線は印にしない");
  assertEqual(cssBraceBalance(".a { color: red; }\n.b {"), { depth: 1, lowest: 0 }, "統合の跡：閉じていない { を見つける");
  assertEqual(cssBraceBalance(".a { content: \"}\"; }"), { depth: 0, lowest: 0 }, "統合の跡：文字列の中の括弧は数えない");

  // 本物のファイル
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const files = [...sw.matchAll(/"\.\/([^"]+\.(?:css|js|html))"/g)].map((match) => match[1]);
  const uniqueFiles = [...new Set(files)];
  assertEqual(uniqueFiles.length > 50, true, "統合の跡：事前保存の一覧から CSS・JS・HTML を読めた");
  const markers = [];
  const unbalanced = [];
  for (const file of uniqueFiles) {
    const response = await fetch(`./${file}`, { cache: "no-store" });
    if (!response.ok) continue; // 一覧とファイルの対応は別のテストが確かめている
    const text = await response.text();
    const found = findMergeMarkers(text);
    if (found.length > 0) markers.push(`${file}:${found.join(",")}`);
    if (file.endsWith(".css")) {
      const { depth, lowest } = cssBraceBalance(text);
      if (depth !== 0 || lowest < 0) unbalanced.push(`${file}（${depth}・${lowest}）`);
    }
  }
  assertEqual(markers, [], "統合の跡：アプリのファイルに衝突の印（<<<<<<< ・======= ・>>>>>>> の行）が無い");
  assertEqual(unbalanced, [], "統合の跡：CSS の { と } の数が合う（閉じていない・余った括弧が無い）");
}
