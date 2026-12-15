// 【2026-12-15 v452 soak】起動・オフラインの守り：index.html から読む部品を「import のつながり」で全部たどり、
// 起動時に読むもの（静的 import）と後から読むもの（import()）の両方が、Service Worker の事前保存（APP_SHELL_FILES）に入っているかを確かめる。
//
// なぜ：serviceWorkerCacheCompleteness.test.js は決まったファイルだけを見ている。部品が 550 を超え、
// 「必要になったときに読む（import()）」形も 60 か所以上あるので、1つでも事前保存から漏れると、
// 電波の無い所でその画面を開いたときだけ読み込めなくなる（ふだんの試験では気づきにくい）。
// 数（v450 の時点、C:\EqualLove-ai-lab\v452\soak\NOTES.md）：起動時 394 部品・後から読む入口 62・その先 156 部品。
// 読むだけの試験（ファイルの文字を fetch して調べる）。アプリの画面・保存データには触らない。
import { assertEqual } from "./test-utils.js";

const STATIC_IMPORT = /(?:^|\n)\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s+)?["']([^"']+)["']/g;
const DYNAMIC_IMPORT = /import\(\s*["']([^"']+)["']\s*\)/g;

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function resolve(from, spec) {
  if (!spec.startsWith(".")) return spec;
  const parts = from.split("/").slice(0, -1);
  for (const piece of spec.split("/")) {
    if (piece === "..") parts.pop();
    else if (piece !== ".") parts.push(piece);
  }
  return parts.join("/");
}

// 入口から import をたどる。戻り値：{ staticFiles, lazyFiles }（どちらも "js/xxx.js" の形。外の URL は入れない）
export async function collectImportClosure(entries) {
  const sources = new Map();
  const read = async (file) => {
    if (!sources.has(file)) {
      const response = await fetch(file, { cache: "no-store" });
      sources.set(file, response.ok ? stripComments(await response.text()) : null);
    }
    return sources.get(file);
  };
  const walk = async (starts, collectLazy) => {
    const seen = new Set();
    const lazy = new Set();
    const stack = [...starts];
    while (stack.length) {
      const file = stack.pop();
      if (seen.has(file) || /^https?:/.test(file)) continue;
      seen.add(file);
      const source = await read(file);
      if (source === null) continue;
      for (const m of source.matchAll(STATIC_IMPORT)) stack.push(resolve(file, m[1]));
      if (collectLazy) for (const m of source.matchAll(DYNAMIC_IMPORT)) lazy.add(resolve(file, m[1]));
    }
    return { seen, lazy };
  };
  const boot = await walk(entries, true);
  const lazyFiles = new Set();
  let frontier = [...boot.lazy];
  while (frontier.length) {
    const next = [];
    const { seen, lazy } = await walk(frontier, true);
    for (const f of seen) if (!boot.seen.has(f) && !lazyFiles.has(f)) lazyFiles.add(f);
    for (const f of lazy) if (!boot.seen.has(f) && !lazyFiles.has(f) && !frontier.includes(f)) next.push(f);
    frontier = next.filter((f) => !lazyFiles.has(f));
  }
  const missing = [...boot.seen, ...lazyFiles].filter((f) => !/^https?:/.test(f) && sources.get(f) === null);
  return { staticFiles: [...boot.seen].filter((f) => !/^https?:/.test(f)), lazyFiles: [...lazyFiles].filter((f) => !/^https?:/.test(f)), missing };
}

export async function runSoakImportClosureTests() {
  console.log("--- v452 soak：import のつながり全部が事前保存に入っているか ---");
  const html = await (await fetch("index.html", { cache: "no-store" })).text();
  const entries = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter((src) => !/^https?:/.test(src));
  assertEqual(entries.includes("js/main.js") && entries.includes("js/bootWatchdog.js"), true, "SOAK-1: 入口は js/bootWatchdog.js と js/main.js");

  const sw = await (await fetch("sw.js", { cache: "no-store" })).text();
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  const shell = sw.slice(shellStart, sw.indexOf("];", shellStart));
  const inShell = (file) => shell.includes(`"./${file}"`);

  const { staticFiles, lazyFiles, missing } = await collectImportClosure(entries);
  assertEqual(staticFiles.length > 300, true, `SOAK-2: 起動時に読む部品をたどれた（${staticFiles.length} 個）`);
  assertEqual(lazyFiles.length > 50, true, `SOAK-3: 後から読む部品（import() の先）もたどれた（${lazyFiles.length} 個）`);
  assertEqual(missing.join("、"), "", "SOAK-4: import の先のファイルが全部ある（読めない部品が無い）");
  const staticNotCached = staticFiles.filter((file) => !inShell(file));
  assertEqual(staticNotCached.join("、"), "", "SOAK-5: 起動時に読む部品は全部、事前保存（APP_SHELL_FILES）に入っている");
  const lazyNotCached = lazyFiles.filter((file) => !inShell(file));
  assertEqual(lazyNotCached.join("、"), "", "SOAK-6: 後から読む部品も全部、事前保存に入っている（電波の無い所で開いても読める）");
  // 外の部品は Firebase の部品だけ（gstatic。別の箱で保存）。ほかの外の import が増えたら気づけるように
  const externalImports = [];
  for (const file of staticFiles) {
    const source = stripComments(await (await fetch(file, { cache: "no-store" })).text());
    for (const m of source.matchAll(STATIC_IMPORT)) if (/^https?:/.test(m[1])) externalImports.push(m[1]);
  }
  assertEqual(externalImports.every((url) => url.startsWith("https://www.gstatic.com/firebasejs/")), true, "SOAK-7: 外から import するのは Firebase の部品（gstatic）だけ");
}

// 【2026-12-15 v452 soak】長時間の試験で見つけた「増え続けるもの」の直しが戻らないように（文の確かめ。main.js は tests.html に import できないため）
export async function runSoakLeakWiringTests() {
  console.log("--- v452 soak：画面の行き来で window のリスナーが増え続けない ---");
  const main = await (await fetch("js/main.js", { cache: "no-store" })).text();
  const start = main.indexOf("function settleScrollRestore(");
  const body = main.slice(start, main.indexOf("\n}\n", start));
  assertEqual(start > 0, true, "LEAK-1: settleScrollRestore がある");
  const cleanupAt = body.indexOf("settleScrollCleanup?.()");
  const addAt = body.indexOf("window.addEventListener(type, onUserInput");
  assertEqual(cleanupAt > 0 && addAt > cleanupAt, true, "LEAK-2: 新しい見張りを付ける前に、前の回の見張り（window のリスナー）を外す");
  assertEqual(/settleScrollCleanup = \(\) => inputEvents\.forEach\(\(type\) => window\.removeEventListener\(type, onUserInput\)\)/.test(body), true, "LEAK-3: 外す関数は付けた4つを外す");
  assertEqual(body.indexOf("settleScrollCleanup?.()", addAt) > addAt, true, "LEAK-4: 時間が来たときも外す（今までどおり）");
}
