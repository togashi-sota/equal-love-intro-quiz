// 【2026-12-06 v438】聖地巡礼の画面の UX の直し（第三者 UX レビュー C:\EqualLove-ai-lab\v438\uxreview\ISSUES.md の I-01・I-03〜I-10・I-12・I-13・I-16・I-18）のテスト。
// ・I-01：マイ巡礼の「思い出を残す」の3つのボタンが、本物の CSS の中で押した所にある（見えない写真の入力がかぶらない）・押すと画面が開く
//   原因は css/seichi.css の統合のときの衝突の跡（「=======」と閉じていない「{」）で、後ろのスタイルが効いていなかった。CSS の形も確かめる
// ・I-03：アプリ全体のホームの上の小さな行に［近くの聖地］（1行だけ）。押すと近くの聖地の一覧を1回だけ開く
// ・I-05：ホームの入口から目的の画面へ直接来たときは、初めての使い方をかぶせない（前は入口の見張りが行き先なしでもう1回開き、使い方が出ていた）
// ・I-06：ホームから直接来た近くの聖地・MV から探す・マイ巡礼は、［戻る］1回でホームへ
// ・I-04：近くの一覧 → 地図 → 一覧：地図も一覧と同じ場所・同じ数（前は「284か所 すべての聖地」）。一覧の下にも［地図で見る］
import { buildMemoryEntryCard } from "../js/seichiPersonalSection.js";
import { initSeichiEntry, resetSeichiEntryForTest } from "../js/seichiEntry.js";
import { openSeichi, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { closeSeichiGuide } from "../js/seichiGuide.js";
import { createMemoryStorage } from "../js/seichiStore.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

// 本物の CSS の iframe（幅 width）に要素を置いて、measure(doc, frameWindow) を呼ぶ
async function inRealCss(node, width, measure) {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute;left:-10000px;top:0;width:${width}px;height:844px;border:0;visibility:hidden;`;
  frame.srcdoc =
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="css/seichi.css">' +
    '<style>.screen.is-active{animation:none!important}</style></head>' +
    '<body data-screen="seichi"><main class="game-frame"><section class="screen seichi-screen is-active"><div class="seichi-content" id="frame-content"></div></section></main></body></html>';
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const doc = frame.contentDocument;
  await waitFor(() => [...doc.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet));
  doc.getElementById("frame-content").append(doc.adoptNode(node));
  await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => frame.contentWindow.requestAnimationFrame(resolve)));
  try {
    return await measure(doc, frame.contentWindow);
  } finally {
    frame.remove();
  }
}

// CSS の文字の形：衝突の跡が無い・コメントを除いた「{」と「}」の数が合う
function cssShape(text) {
  const markers = text.split("\n").filter((line) => /^(<<<<<<<|=======|>>>>>>>)( |$)/.test(line)).length;
  const body = text.replace(/\/\*[\s\S]*?\*\//g, "");
  let depth = 0;
  let negative = false;
  for (const ch of body) {
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    if (depth < 0) negative = true;
  }
  return { markers, depth, negative };
}

async function runCssShapeTests() {
  console.log("--- v438 UX 直し：CSS に統合の衝突の跡が残っていない（I-01 の原因） ---");
  for (const file of ["css/style.css", "css/seichi.css", "css/photoStudio.css"]) {
    const response = await fetch(file, { cache: "no-store" });
    if (!response.ok) continue; // 無いファイルは飛ばす（photoStudio.css は版によって無い）
    const shape = cssShape(await response.text());
    assertEqual(shape, { markers: 0, depth: 0, negative: false }, `${file}：「=======」などの跡が無く、括弧の数が合う（閉じていない「{」があると後ろのスタイルが全部効かない）`);
  }
}

async function runMemoryEntryTests() {
  console.log("--- v438 UX 直し（I-01）：マイ巡礼の「思い出を残す」の3つのボタン ---");
  for (const width of [320, 390]) {
    const calls = [];
    const feature = { openMemory: (mode, args) => calls.push([mode, args]) };
    const card = buildMemoryEntryCard({ feature, idPrefix: "seichi-my-memory-entry", compact: true });
    const result = await inRealCss(card, width, (doc, win) => {
      const report = {};
      for (const id of ["compare", "place"]) {
        const button = doc.getElementById(`seichi-my-memory-entry-${id}`);
        const rect = button.getBoundingClientRect();
        const top = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const style = win.getComputedStyle(button);
        report[id] = { onTop: button.contains(top), radius: style.borderTopLeftRadius !== "0px", surface: style.backgroundColor !== "rgb(240, 240, 240)" };
        // 本物の利用者と同じように、見えている所の要素を押す
        top?.click();
      }
      const photo = doc.getElementById("seichi-my-memory-entry-photo");
      const input = doc.getElementById("seichi-my-memory-entry-photo-input");
      const photoRect = photo.getBoundingClientRect();
      const inputRect = input.getBoundingClientRect();
      report.inputInsidePhotoRow = inputRect.width <= photoRect.width + 1 && inputRect.height <= photoRect.height + 1;
      return report;
    });
    assertEqual(
      result,
      { compare: { onTop: true, radius: true, surface: true }, place: { onTop: true, radius: true, surface: true }, inputInsidePhotoRow: true },
      `幅 ${width}px：［参考写真と比べる］［自分だけの聖地を登録］は押した所にボタンがあり（写真の入力がかぶらない）、ほかの入口と同じ角丸・白の見た目`,
    );
    assertEqual(calls.map(([mode]) => mode), ["compare", "memory-new"], `幅 ${width}px：見えている所を押すと、自由に比べる・自分だけの聖地の画面を開く`);
  }
}

async function runHomeQuickNearTests() {
  console.log("--- v438 UX 直し（I-03・I-05）：ホームの上の行の［近くの聖地］・入口から1回だけ開く ---");
  const html = await (await fetch("index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const row = doc.getElementById("home-quick-row");
  const quick = doc.getElementById("seichi-quick-near-link");
  assertEqual(
    [quick?.parentElement === row, quick?.classList.contains("home-quick"), quick?.querySelector("b")?.textContent, doc.querySelectorAll('[id="seichi-home-near"]').length, row.querySelectorAll(".home-quick").length],
    [true, true, "近くの聖地", 1, 4],
    "ホームの検索の下の小さな行（質問AI・最新情報・カレンダーと同じ形）に［近くの聖地］を1行だけ。聖地巡礼のカードの［近くの聖地を探す］も残す（行き先は同じ）",
  );
  const mainJs = await (await fetch("js/main.js", { cache: "no-store" })).text();
  assertEqual(mainJs.includes('homeQuickNearLink: document.getElementById("seichi-quick-near-link")'), true, "main.js が新しい入口を js/seichiEntry.js に渡す");

  // 入口の動き：にせものの画面で、押したら openSeichi が「近くの聖地」で1回だけ呼ばれる（前は行き先なしでもう1回呼ばれ、使い方が出ていた）
  const opened = [];
  const listeners = [];
  const el = (tag = "div") => document.createElement(tag);
  const elements = { mainContainer: el(), spotContainer: el(), routeContainer: el(), mainBackButton: el("button"), spotBackButton: el("button"), routeBackButton: el("button"), homeLink: el("button"), homeBadge: el("span"), homeNearLink: el("button"), homeQuickNearLink: el("button") };
  let current = "start";
  const screen = { initSeichiScreen: () => {}, openSeichi: (options) => opened.push(options.view ?? "(なし)"), getSeichiSpotSummary: () => null, listSeichiSpotIds: () => [], openSpot: () => {} };
  try {
    initSeichiEntry({
      elements,
      photoElements: { screen: el("section"), content: el(), title: el("h2"), backButton: el("button") },
      navigate: (name) => {
        current = name;
        listeners.forEach((listener) => listener(name));
      },
      onScreenChange: (listener) => listeners.push(listener),
      currentScreen: () => current,
      location: { href: "https://example.test/app/index.html" },
      history: { state: null, replaceState: () => {} },
      loadModules: async () => {
        await wait(5);
        return [screen, { initSeichiPhotoEntry: () => {} }, {}];
      },
    });
    elements.homeQuickNearLink.click();
    await waitFor(() => opened.length > 0);
    await wait(30);
    assertEqual([current, opened], ["seichi", ["near"]], "ホームの上の行の［近くの聖地］：近くの聖地の一覧を1回だけ開く（行き先なしで開き直さない）");
    opened.length = 0;
    elements.homeNearLink.click();
    await waitFor(() => opened.length > 0);
    assertEqual(opened, ["near"], "聖地巡礼のカードの［近くの聖地を探す］も同じ行き先");
  } finally {
    resetSeichiEntryForTest();
  }
}

const TOKYO_STATION = { getCurrentPosition: (ok) => ok({ coords: { latitude: 35.6812, longitude: 139.7671, accuracy: 20 } }) };

async function runDirectEntryTests() {
  console.log("--- v438 UX 直し（I-05・I-06）：ホームから直接来た画面の使い方・［戻る］ ---");
  const screen = setupSeichiScreenForTest();
  const { main, back, callbacks, navigations } = screen;
  callbacks.geolocation = TOKYO_STATION;
  callbacks.guideEnabled = true;
  callbacks.guideRealImages = false;
  const guideShown = () => Boolean(document.getElementById("seichi-guide"));
  try {
    for (const [target, label] of [
      [{ view: "near" }, "近くの聖地"],
      [{ view: "works" }, "MV から探す"],
      [{ tab: "my" }, "マイ巡礼"],
    ]) {
      callbacks.storage = createMemoryStorage(); // 使い方をまだ見ていない人
      navigations.length = 0;
      openSeichi({ returnScreen: "start", ...target });
      await wait(20);
      const shown = guideShown();
      closeSeichiGuide("replace");
      back.click();
      assertEqual([shown, navigations.at(-1)], [false, "start"], `ホームの［${label}］から：初めてでも使い方をかぶせない・［戻る］1回でホームへ（前はさがすのトップへ）`);
    }
    // 近くの一覧の中から別の探し方へ進んだら、［戻る］は今までどおり1つ上
    openSeichi({ returnScreen: "start", view: "near" });
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card"));
    const up = main.querySelector("#seichi-search-body .seichi-up-link");
    assertEqual(up?.textContent.includes("ほかの探し方"), true, "近くの一覧の上のリンクは行き先が分かる言葉（「戻る」が2つに見えない）");
    up.click();
    navigations.length = 0;
    assertEqual(getSeichiUiStateForTest().view, "hub", "［ほかの探し方］でさがすのトップへ");
    back.click();
    assertEqual(navigations.at(-1), "start", "さがすのトップで［戻る］→ ホーム");
    // 聖地巡礼のトップから初めて入ったときは、今までどおり使い方を出す
    callbacks.storage = createMemoryStorage();
    openSeichi({ returnScreen: "start" });
    await wait(20);
    assertEqual(guideShown(), true, "聖地巡礼のトップ（［聖地巡礼する］）から初めて入ったときは使い方を出す");
  } finally {
    closeSeichiGuide("replace");
    document.getElementById("seichi-guide")?.remove();
    screen.cleanup();
  }
}

async function runNearMapTests() {
  console.log("--- v438 UX 直し（I-04）：近くの一覧 ↔ 地図で条件・数を保つ ---");
  const screen = setupSeichiScreenForTest();
  const { main, callbacks } = screen;
  callbacks.geolocation = TOKYO_STATION;
  try {
    openSeichi({ returnScreen: "start", view: "near" });
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card"));
    const distance = main.querySelector("#seichi-near-distance");
    distance.value = "5";
    distance.dispatchEvent(new Event("change", { bubbles: true }));
    const listCount = main.querySelector("#seichi-near-count b")?.textContent;
    assertEqual([Boolean(main.querySelector("#seichi-near-to-map")), Boolean(main.querySelector("#seichi-near-to-map-bottom"))], [true, true], "［地図で見る］は一覧の上と下（下まで見た人も上へ戻らずに地図へ）");
    main.querySelector("#seichi-near-to-map-bottom").click();
    await wait(10);
    const banner = document.getElementById("seichi-map-near-banner");
    assertEqual(
      [getSeichiUiStateForTest().tab, banner?.querySelector("b")?.textContent, banner?.textContent.includes("直線 5km 以内"), document.getElementById("seichi-map-scope-slot")?.childElementCount ?? 0, Boolean(document.getElementById("seichi-map-back-near"))],
      ["map", listCount, true, 0, true],
      `地図：一覧と同じ ${listCount}・同じ条件（直線 5km 以内）を出す（前は「284か所 すべての聖地」）・全部の数の［すべて・国内・海外］は出さない・［近くの聖地の一覧へ］`,
    );
    document.getElementById("seichi-map-show-all").click();
    assertEqual([Boolean(document.getElementById("seichi-map-near-banner")), Boolean(document.getElementById("seichi-map-back-near"))], [false, true], "［すべての聖地を地図に出す］で全部に。一覧へ戻るボタンは残る");
    document.getElementById("seichi-map-back-near").click();
    const state = getSeichiUiStateForTest();
    assertEqual([state.tab, state.view, main.querySelector("#seichi-near-count b")?.textContent, main.querySelector("#seichi-near-distance")?.value], ["search", "near", listCount, "5"], "一覧へ戻ると、同じ条件・同じ数の近くの一覧");
    main.querySelector('[data-seichi-tab="map"]').click();
    assertEqual(document.getElementById("seichi-map-near-banner")?.querySelector("b")?.textContent, listCount, "上のタブの［地図］で切り替えても、地図は一覧と同じ場所");
  } finally {
    screen.cleanup();
  }
}

function runAppSearchNearTests() {
  console.log("--- v438 UX 直し（I-08）：アプリ内検索で「近くの聖地」「近く」「現在地」 ---");
  const entries = buildAppSearchEntries();
  for (const query of ["近くの聖地", "近く", "現在地", "近所の聖地"]) {
    const { results } = searchAppEntries(entries, query);
    const index = results.findIndex(({ entry }) => entry.key === "feature:feature-seichi-near");
    assertEqual([index >= 0 && index < 3, results.find(({ entry }) => entry.key === "feature:feature-seichi-near")?.entry.action.target.action.selector], [true, "#seichi-quick-near-link"], `「${query}」：機能の［近くの聖地］が上から3件以内（前は0件）。開くとホームの［近くの聖地］と同じ一覧`);
  }
}

export async function runSeichiUxFix438Tests() {
  runAppSearchNearTests();
  await runCssShapeTests();
  await runMemoryEntryTests();
  await runHomeQuickNearTests();
  await runDirectEntryTests();
  await runNearMapTests();
}
