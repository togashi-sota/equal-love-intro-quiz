// 古い iPhone（Safari）で動かない書き方を探す（node --expose-internals で実行）
// 使い方（リポジトリの一番上で）: node --expose-internals tools/compat/check-safari.cjs . [--json]
// 出すもの：起動時に読むファイル（main.js から静的 import でたどれるもの）と、開いたときに読むファイル（import() の先）ごとに、
//   古い Safari で「読み込みエラー」になる書き方（後読みの正規表現・static ブロックなど）と、「その行が動いたときだけ失敗する」API（.at() など）。
// 2026-12-03 新設（質問AI R18・聖地巡礼の公開候補の確かめ。tests/qaCompat.test.js と同じ目的）
// Node に同梱の acorn（JavaScript の構文解析器）を使うので、追加のダウンロードは要らない。
const fs = require("fs");
const path = require("path");
const acorn = require("internal/deps/acorn/acorn/dist/acorn");
const walk = require("internal/deps/acorn/acorn-walk/dist/walk");

const root = path.resolve(process.argv[2] || ".");
const asJson = process.argv.includes("--json");

// 正規表現の中身から、必要な Safari の版を決める
function regexNeeds(pattern, flags) {
  const out = [];
  if (/\(\?<[=!]/.test(pattern)) out.push(["正規表現の後読み (?<= / (?<!", "16.4"]);
  if (/\(\?<[A-Za-z_$]/.test(pattern)) out.push(["正規表現の名前付きグループ", "11.1"]);
  if (/\\[pP]\{/.test(pattern)) out.push(["正規表現の \\p{…}", "11.1"]);
  if (flags.includes("s")) out.push(["正規表現の s フラグ", "11.1"]);
  if (flags.includes("d")) out.push(["正規表現の d フラグ", "15"]);
  if (flags.includes("v")) out.push(["正規表現の v フラグ", "17"]);
  return out;
}

// 実行時に初めて分かる API（呼ばれたときだけ失敗する）
const RUNTIME_APIS = [
  [/\.at\(/, ".at()", "15.4"],
  [/\.findLast(Index)?\(/, ".findLast()", "15.4"],
  [/Object\.hasOwn\(/, "Object.hasOwn", "15.4"],
  [/structuredClone\(/, "structuredClone", "15.4"],
  [/\.to(Sorted|Reversed|Spliced)\(/, ".toSorted() など", "16"],
  [/Object\.groupBy|Map\.groupBy/, "Object.groupBy", "17.4"],
  [/Promise\.withResolvers/, "Promise.withResolvers", "17.4"],
  [/\.replaceAll\(/, ".replaceAll()", "13.1"],
  [/Promise\.any\(/, "Promise.any", "14"],
  [/new WeakRef|FinalizationRegistry/, "WeakRef", "14.1"],
  [/Intl\.Segmenter/, "Intl.Segmenter", "14.1"],
  [/crypto\.randomUUID/, "crypto.randomUUID", "15.4"],
  [/AbortSignal\.timeout/, "AbortSignal.timeout", "16"],
  [/Array\.fromAsync/, "Array.fromAsync", "16.4"],
  [/\.isWellFormed\(/, ".isWellFormed()", "16.4"],
  [/\.(union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/, "Set の集合メソッド", "17"],
  [/requestIdleCallback\(/, "requestIdleCallback（Safari は未対応）", "なし"],
];

function listJs(dir) {
  const res = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) res.push(...listJs(p));
    else if (e.name.endsWith(".js") || e.name.endsWith(".mjs")) res.push(p);
  }
  return res;
}

const files = listJs(path.join(root, "js"));
if (fs.existsSync(path.join(root, "sw.js"))) files.push(path.join(root, "sw.js"));
const report = {};
const graph = {}; // file -> {static:[], dynamic:[]}
const parseErrors = [];

for (const f of files) {
  const rel = path.relative(root, f).replace(/\\/g, "/");
  const src = fs.readFileSync(f, "utf8");
  let ast;
  try {
    ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", locations: true, allowHashBang: true });
  } catch (e) {
    try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script", locations: true }); }
    catch (e2) { parseErrors.push([rel, e.message]); continue; }
  }
  const items = [];
  const add = (node, feature, ver, kind) => items.push({ line: node.loc.start.line, feature, ver, kind });
  graph[rel] = { static: [], dynamic: [] };
  const resolve = (spec) => path.relative(root, path.resolve(path.dirname(f), spec)).replace(/\\/g, "/");
  walk.full(ast, (node) => {
    switch (node.type) {
      case "Literal":
        if (node.regex) for (const [ft, v] of regexNeeds(node.regex.pattern, node.regex.flags)) add(node, ft, v, "構文（読み込み時に失敗）");
        if (typeof node.bigint === "string") add(node, "BigInt", "14", "構文（読み込み時に失敗）");
        break;
      case "NewExpression": case "CallExpression":
        if (node.callee && node.callee.name === "RegExp" && node.arguments[0] && node.arguments[0].type === "Literal" && typeof node.arguments[0].value === "string") {
          const fl = node.arguments[1] && node.arguments[1].type === "Literal" ? String(node.arguments[1].value) : "";
          for (const [ft, v] of regexNeeds(node.arguments[0].value, fl)) add(node, ft + "（new RegExp）", v, "実行時（その行が動いたときだけ失敗）");
        }
        break;
      case "TemplateLiteral":
        // new RegExp(`…`) に渡す文字の中の後読み（その行が動いたときに失敗する）
        for (const quasi of node.quasis) if (/\(\?<[=!]/.test(quasi.value.cooked ?? quasi.value.raw)) add(node, "正規表現の後読み（テンプレート文字列）", "16.4", "実行時（その行が動いたときだけ失敗）");
        break;
      case "ChainExpression": add(node, "?.（optional chaining）", "13.1", "構文（読み込み時に失敗）"); break;
      case "LogicalExpression": if (node.operator === "??") add(node, "??", "13.1", "構文（読み込み時に失敗）"); break;
      case "AssignmentExpression": if (["&&=", "||=", "??="].includes(node.operator)) add(node, node.operator, "14", "構文（読み込み時に失敗）"); break;
      case "PropertyDefinition": add(node, node.static ? "static のクラスフィールド" : "クラスフィールド", node.static ? "14.1" : "14", "構文（読み込み時に失敗）"); break;
      case "PrivateIdentifier": add(node, "#private", "15", "構文（読み込み時に失敗）"); break;
      case "StaticBlock": add(node, "static { } ブロック", "16.4", "構文（読み込み時に失敗）"); break;
      case "ImportDeclaration": graph[rel].static.push(resolve(node.source.value)); break;
      case "ExportNamedDeclaration": case "ExportAllDeclaration": if (node.source) graph[rel].static.push(resolve(node.source.value)); break;
      case "ImportExpression":
        if (node.source.type === "Literal") graph[rel].dynamic.push(resolve(node.source.value));
        else if (node.source.type === "TemplateLiteral" && node.source.expressions.length === 0) graph[rel].dynamic.push(resolve(node.source.quasis[0].value.cooked));
        else graph[rel].dynamic.push("(式)");
        break;
    }
  });
  // 一番外側の await（top-level await）
  for (const st of ast.body) {
    let found = false;
    const base = Object.assign({}, walk.base, { Function() {}, ArrowFunctionExpression() {}, FunctionDeclaration() {}, FunctionExpression() {} });
    walk.simple(st, { AwaitExpression() { found = true; } }, base);
    if (found) items.push({ line: st.loc.start.line, feature: "top-level await", ver: "15", kind: "構文（読み込み時に失敗）" });
  }
  // 実行時 API（コメントを除いた本文で数える）
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:\\])\/\/.*$/gm, "$1");
  noComments.split("\n").forEach((ln, i) => {
    for (const [re, ft, v] of RUNTIME_APIS) if (re.test(ln)) items.push({ line: i + 1, feature: ft, ver: v, kind: "実行時（その行が動いたときだけ失敗）" });
  });
  if (items.length) report[rel] = items;
}

// 起動時に読み込まれるファイル（main.js から静的 import でたどれるもの）
function closure(starts) {
  const seen = new Set(); const st = [...starts];
  while (st.length) { const x = st.pop(); if (seen.has(x)) continue; seen.add(x); if (graph[x]) st.push(...graph[x].static); }
  return seen;
}
const startup = closure(["js/main.js"]);
const lazyRoots = new Set();
for (const f of Object.keys(graph)) for (const d of graph[f].dynamic) lazyRoots.add(d);
const lazy = new Set();
for (const r of lazyRoots) for (const x of closure([r])) if (!startup.has(x)) lazy.add(x);

const ver = (v) => (v === "なし" ? 99 : parseFloat(v));
const rows = [];
for (const [f, items] of Object.entries(report)) for (const it of items) rows.push({ file: f, ...it, when: startup.has(f) ? "起動時" : lazy.has(f) ? "開いたとき" : (f === "sw.js" ? "Service Worker" : "main.js からはたどれない") });
const out = { root, startupFiles: [...startup].sort(), lazyFiles: [...lazy].sort(), dynamicUnknown: Object.entries(graph).filter(([, g]) => g.dynamic.includes("(式)")).map(([f]) => f), parseErrors, rows };
if (asJson) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
const summarize = (filter) => { let max = 0, which = null; for (const r of rows.filter(filter)) if (ver(r.ver) > max) { max = ver(r.ver); which = r; } return [max, which]; };
const [sMax, sWhich] = summarize((r) => r.when === "起動時" && r.kind.startsWith("構文"));
const [lMax, lWhich] = summarize((r) => r.when === "開いたとき" && r.kind.startsWith("構文"));
console.log(`起動時に読むファイル ${startup.size} / 開いたときに読むファイル ${lazy.size} / 解析できないファイル ${parseErrors.length} / import 先が式のファイル ${out.dynamicUnknown.join(",") || "なし"}`);
console.log(`起動に必要な Safari（構文）: ${sMax || "-"} ${sWhich ? `← ${sWhich.file}:${sWhich.line} ${sWhich.feature}` : ""}`);
console.log(`開いたときに必要な Safari（構文）: ${lMax || "-"} ${lWhich ? `← ${lWhich.file}:${lWhich.line} ${lWhich.feature}` : ""}`);
const byFeat = {};
for (const r of rows) { const k = `${r.ver}\t${r.feature}\t${r.kind.slice(0, 3)}\t${r.when}`; (byFeat[k] ||= new Set()).add(`${r.file}:${r.line}`); }
for (const k of Object.keys(byFeat).sort((a, b) => ver(b.split("\t")[0]) - ver(a.split("\t")[0]))) {
  if (ver(k.split("\t")[0]) < 14) continue;
  const list = [...byFeat[k]]; console.log(`Safari ${k}  ${list.length}件  ${list.slice(0, 8).join(" ")}${list.length > 8 ? " …" : ""}`);
}
