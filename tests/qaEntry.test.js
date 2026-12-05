// 【2026-12-05 v438 軽さ】質問AI の入口（js/qaEntry.js）のテスト。
// 質問AI の画面と答えの仕組みは、［質問AIに聞く］を押したときに初めて読み込む（起動時は読まない）。
// 読み込む関数をにせもの（loadModules）に差し替えて、順番・1回だけ読むこと・失敗したときの表示と再試行・端末の「戻る」で来たときを確かめる。
import { initQaEntry, openQaFromEntry, isQaLoaded, loadQaModules, resetQaEntryForTest } from "../js/qaEntry.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function fakeModules(log) {
  const screen = {
    initQaScreen: (elements, options) => log.push(["init", Boolean(elements.container), typeof options.onOpenTarget]),
    openQaScreen: (options) => log.push(["open", options.question ?? null]),
    focusQaInput: () => log.push(["focus"]),
  };
  const bridge = { setQaNewsProvider: (fn) => log.push(["news", typeof fn]) };
  return [screen, bridge];
}

function makeEnv({ fail = 0 } = {}) {
  const log = [];
  const listeners = [];
  let loads = 0;
  const container = document.createElement("div");
  initQaEntry({
    container,
    onOpenTarget: () => {},
    newsProvider: () => ({ state: "ready", items: [] }),
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => log.push(["click"]),
    loadModules: async () => {
      loads += 1;
      await wait(5);
      if (loads <= fail) throw new Error("読み込めない（テスト）");
      return fakeModules(log);
    },
  });
  return { log, listeners, container, loads: () => loads };
}

async function runOrderTests() {
  const before = document.body.dataset.screen;
  document.body.dataset.screen = "qa";
  try {
    const env = makeEnv();
    assertEqual(isQaLoaded(), false, "起動時：質問AI はまだ読み込まない");
    const opening = openQaFromEntry();
    assertEqual(env.container.querySelector(".qa-loading")?.textContent, "質問AIを準備しています…", "読み込み中：白いままにせず「準備しています」");
    await opening;
    assertEqual(JSON.stringify(env.log), JSON.stringify([["news", "function"], ["init", true, "function"], ["open", null], ["focus"]]), "順番：最新情報の読み口 → 準備 → 開く → 入力欄");
    await openQaFromEntry({ question: "誕生日は？", focus: false });
    assertEqual(env.loads(), 1, "2回目に開くときは読み直さない");
    assertEqual(JSON.stringify(env.log.slice(-1)), JSON.stringify([["open", "誕生日は？"]]), "質問つきで開ける（今の openQaScreen と同じ）");
    resetQaEntryForTest();

    // 続けて2回押しても1回だけ読む
    const env2 = makeEnv();
    await Promise.all([loadQaModules(), loadQaModules()]);
    assertEqual(env2.loads(), 1, "続けて押しても1回だけ読む");
    resetQaEntryForTest();
  } finally {
    document.body.dataset.screen = before;
    resetQaEntryForTest();
  }
}

async function runFailureTests() {
  const before = document.body.dataset.screen;
  document.body.dataset.screen = "qa";
  try {
    const env = makeEnv({ fail: 1 });
    const ok = await openQaFromEntry();
    assertEqual(ok, false, "失敗：false を返す");
    assertEqual(Boolean(env.container.querySelector(".qa-load-error")) && Boolean(env.container.querySelector(".qa-load-retry")), true, "失敗：理由と［もう一度読み込む］を出す（白い画面のままにしない）");
    env.container.querySelector(".qa-load-retry").click();
    await wait(30);
    assertEqual(isQaLoaded(), true, "再試行：もう一度読み込めたら開く");
    assertEqual(env.log.some((row) => row[0] === "open"), true, "再試行のあとに画面を開く");
  } finally {
    document.body.dataset.screen = before;
    resetQaEntryForTest();
  }
}

async function runHistoryTests() {
  const before = document.body.dataset.screen;
  try {
    const env = makeEnv();
    document.body.dataset.screen = "qa";
    env.listeners.forEach((listener) => listener("qa"));
    await wait(30);
    assertEqual(isQaLoaded(), true, "端末の「戻る・進む」で質問AI の画面が出たときも、読み込んで開く");
    assertEqual(env.log.some((row) => row[0] === "focus"), false, "そのときはキーボードを勝手に出さない");
  } finally {
    document.body.dataset.screen = before;
    resetQaEntryForTest();
  }
}

async function runWiringTests() {
  const [main, sw] = await Promise.all(["js/main.js", "sw.js"].map((file) => fetch(file, { cache: "no-store" }).then((r) => r.text())));
  assertEqual(/^import [^;]*from "\.\/qaScreen\.js";/m.test(main), false, "起動時：main.js は質問AI の画面（qaScreen.js）を直接読まない");
  assertEqual(/^import [^;]*from "\.\/qaEngine\.js";/m.test(main), false, "起動時：main.js は答えの仕組み（qaEngine.js）を直接読まない");
  assertEqual(main.includes('from "./qaEntry.js"'), true, "main.js は小さな入口だけを読む");
  assertEqual(sw.includes('"./js/qaEntry.js"') && sw.includes('"./js/qaScreen.js"') && sw.includes('"./js/qaEngine.js"'), true, "オフライン：入口と画面の部品は事前保存の一覧に入ったまま");
}

export async function runQaEntryTests() {
  console.log("--- 質問AI の入口（v438 軽さ：押したときに読み込む） ---");
  await runOrderTests();
  await runFailureTests();
  await runHistoryTests();
  await runWiringTests();
}
