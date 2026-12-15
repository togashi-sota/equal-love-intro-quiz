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

// 【2026-12-15 v452 soak A1】起動できなかったとき、待っている新しい版の SW に切り替える（js/bootWatchdog.js activateWaitingWorker）
// 再現（v452 soak NOTES）：古い版の箱の一部が欠け、サーバーは新しい版 → 古い部品と新しい部品が混ざって import の名前が合わず起動しない →
// 新しい版の SW は入り終わっても待機のまま（skipWaiting は main.js が送るが、main.js が動けない）→ 開き直しても直らない。
// 偽の serviceWorker・sessionStorage・時計で確かめる（本物の SW・保存データには触らない）。
export async function runSoakBootRecoverTests() {
  console.log("--- v452 soak A1：起動できないときに待機中の新しい版へ切り替える ---");
  await import("../js/bootWatchdog.js");
  const W = window.EqualLoveBootWatchdog;
  const makeEnv = ({ waiting = true, mark = null, now = 1_000_000 } = {}) => {
    const log = [];
    const store = new Map(mark === null ? [] : [[W.RECOVER_MARK_KEY, String(mark)]]);
    const listeners = {};
    const worker = { postMessage: (m) => log.push(`post:${m}`) };
    const sw = {
      getRegistration: async () => ({ waiting: waiting ? worker : null, update: async () => log.push("update") }),
      addEventListener: (type, fn) => { listeners[type] = fn; },
    };
    const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
    const win = { setTimeout: (fn, ms) => log.push(`timer:${ms}`), location: { href: "http://127.0.0.1/" }, navigator: {} };
    const options = { serviceWorker: sw, storage, now: () => now, reload: () => log.push("reload") };
    return { log, store, listeners, win, options };
  };

  let env = makeEnv();
  const started = await W.activateWaitingWorker(env.win, env.options);
  assertEqual(started, true, "A1-1: 待機中の新しい版があれば切り替えを始める");
  assertEqual(env.log.includes("post:skipWaiting"), true, "A1-2: 待機中の SW に skipWaiting を送る");
  assertEqual(env.store.get(W.RECOVER_MARK_KEY), "1000000", "A1-3: 繰り返さないための時刻の印を sessionStorage に残す");
  env.listeners.controllerchange();
  env.listeners.controllerchange();
  assertEqual(env.log.filter((x) => x === "reload").length, 1, "A1-4: 受け持ちが変わったら1回だけ読み込み直す");
  assertEqual(env.log.includes("timer:3000"), true, "A1-5: 知らせが来ない環境のために 3 秒後の読み込み直しも用意する");

  env = makeEnv({ waiting: false });
  assertEqual(await W.activateWaitingWorker(env.win, env.options), false, "A1-6: 待機中の版が無ければ切り替えない");
  assertEqual(env.log.includes("update") && !env.log.includes("reload"), true, "A1-7: その代わり新しい版の確かめ（update）だけ頼む。読み込み直さない");

  env = makeEnv({ mark: 1_000_000 - 30_000 });
  assertEqual(await W.activateWaitingWorker(env.win, env.options), false, "A1-8: 60 秒以内に試したばかりなら繰り返さない（読み込み直しの繰り返しを防ぐ）");
  env = makeEnv({ mark: 1_000_000 - 61_000 });
  assertEqual(await W.activateWaitingWorker(env.win, env.options), true, "A1-9: 60 秒より前の印なら、もう一度試す");

  // 入れている途中の新しい版：入り終わった（installed）ら切り替える
  {
    const log = [];
    const listeners = {};
    const worker = { state: "installing", addEventListener: (type, fn) => { listeners[type] = fn; }, postMessage: (m) => log.push(`post:${m}`) };
    const registration = { waiting: null, installing: worker, update: async () => log.push("update"), addEventListener() {} };
    const sw = { getRegistration: async () => registration, addEventListener() {} };
    const opts = { serviceWorker: sw, storage: null, now: () => 5, reload: () => log.push("reload") };
    assertEqual(await W.activateWaitingWorker({ setTimeout: () => 0 }, opts), false, "A1-15: 入れている途中なら、まだ切り替えない");
    registration.waiting = worker;
    worker.state = "installed";
    listeners.statechange();
    await new Promise((r) => setTimeout(r, 0));
    assertEqual(log.includes("post:skipWaiting"), true, "A1-16: 入り終わったら（installed）待機中の版に切り替える");
  }

  const noSw = makeEnv();
  assertEqual(await W.activateWaitingWorker(noSw.win, { ...noSw.options, serviceWorker: null }), false, "A1-10: SW が使えないブラウザでは何もしない");

  // 見張りとのつながり：unsupported（名前の不一致）・failed で試し、slow（時間がかかる）では試さない
  for (const [kind, expect] of [["unsupported", true], ["failed", true], ["slow", false]]) {
    const e = makeEnv();
    const fakeDoc = document.implementation.createHTMLDocument("t");
    const timers = [];
    let onError = null;
    const win = { ...e.win, addEventListener: (type, fn) => { if (type === "error") onError = fn; }, removeEventListener() {},
      setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {} };
    const dog = W.createBootWatchdog(fakeDoc, win, { ...e.options, slowMs: 10 });
    dog.start();
    if (kind === "slow") timers[0]();
    else if (kind === "failed") onError({ target: { id: W.MAIN_SCRIPT_ID } });
    else onError({ target: null, filename: "http://127.0.0.1/js/storageProbe.js", message: "SyntaxError: does not provide an export named" });
    await (dog.state.recovering || Promise.resolve());
    assertEqual(fakeDoc.getElementById(W.NOTICE_ID)?.dataset.kind, kind, `A1-11: 案内「${kind}」が出る`);
    assertEqual(Boolean(dog.state.recovering) && e.log.includes("post:skipWaiting"), expect, `A1-12: 案内「${kind}」で待機中の版への切り替えを${expect ? "試す" : "試さない"}`);
  }
  const src = await (await fetch("js/bootWatchdog.js", { cache: "no-store" })).text();
  assertEqual(/if \(kind === "failed" \|\| kind === "unsupported"\) tryRecover\(\);/.test(src), true, "A1-13: 案内（failed・unsupported）を出したときに切り替えを試す（文）");
  assertEqual(/indexedDB|localStorage\.(removeItem|clear)|caches\.delete/.test(src), false, "A1-14: 見張りは保存データ・箱を消さない");
}
