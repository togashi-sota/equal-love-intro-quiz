// 【v473 planner 係】保存したプラン／続きから（巡礼の途中）の区別・写真の無い聖地の「写真なし」の印（2026-12-31 本人の依頼 §7）
// 記録：C:\EqualLove-ai-lab\v473\planner\NOTES.md
// ・まだ始めていない（保存しただけの）プランは、聖地巡礼のトップの［保存したプラン］（あるときだけ1行）→ 一覧で見られる
// ・巡礼を始めて終わっていないプランは「巡礼の途中のプラン」（続きから）だけに出し、保存したプランの一覧には出さない（二重に出さない）
// ・全部回って［巡礼を終える］をまだ押していないプランは「全部回りました」の札で一覧に出す。終えたあとは保存したプランに戻る
// ・保存の形（equalLoveSeichi.v1 の routes・plannerRun）は変えない。v470・v471 の形のままのデータを読める
// ・写真の無い聖地：一覧のカード・地図のプレビュー・プランナーは「写真なし」、写真が読めないときは「写真を読み込めません」（v475a までは「写真を読めません」）。
//   種類の色の絵・別の動画の画像を写真の代わりに出さない。詳細は YouTube に同意していないとき動画の説明を出さない
// 本物の localStorage（保存場所）・位置情報・地図は使わない（にせもの）。YouTube の同意の印だけは本物の localStorage を一時的に変えて元に戻す
import { initSeichiScreen, openSeichi, openPlanner, openSpot, setMapForTest, selectMapSpotForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { getPlannerStateForTest, resetPlannerForTest } from "../js/seichiPlannerScreen.js";
import { PLANNER_RUN_STORAGE_KEY, savedPlannerPlans, plannerRouteState, loadPlannerRun, sanitizePlannerRun } from "../js/seichiPlannerRun.js";
import { noPhotoElement, videoThumbElement, artOfCategory } from "../js/seichiArt.js";
import { spotPhotoOf } from "../js/seichiPlacePhoto.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE, resetYoutubeConsentMemoryForTest, hasYoutubeConsent, saveYoutubeConsent } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-31";
const NOPHOTO_SPOT = "sweets-paradise-solado-harajuku"; // 写真も公式の動画も無い
const VIDEO_SPOT = "adores-shibuya"; // 写真が無く、公式の動画がある
const PHOTO_SPOT = "nakano-sunplaza"; // 写真がある（当時の姿・今の姿の2枚）
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const plan470 = (ids) => sanitizePlan({ v: 1, order: ids, mode: "walking", budgetMinutes: 180, stays: {}, start: { type: "none" }, end: { type: "last" }, conditions: {} });

function fakeMap() {
  return {
    refreshSize: () => {}, setSpots: () => {}, setSelected: () => {}, clearUserPosition: () => {}, onUserInteract: () => () => {},
    getCenter: () => ({ lat: 35.67, lng: 139.7 }), getZoom: () => 16, fitToSpots: () => {}, fitToBounds: () => {}, setWideView: () => {},
    focusSpot: () => true, showUserPosition: () => {}, setViewNow: () => {},
  };
}

// 聖地の画面とプランナーの画面を見えない入れ物に作る（v471 resume のテストと同じ形）
function mount({ storage = createMemoryStorage(), store = null } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  const make = (tag = "div") => document.createElement(tag);
  const main = make();
  main.className = "seichi-content";
  const spotBox = make();
  const routeBox = make();
  const plannerBox = make();
  const back = make("button");
  const spotBack = make("button");
  const plannerBack = make("button");
  const plannerTitle = make("h2");
  root.append(main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const callbacks = {
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: store ?? createSeichiStore(storage),
    storage,
    geolocation: { getCurrentPosition: () => {} },
    permissions: { query: async () => ({ state: "prompt" }) },
    navigatorRef: { clipboard: { writeText: async () => {} } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => TODAY,
    now: () => Date.parse("2026-12-31T01:00:00Z"),
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  callbacks.navigate("start");
  return {
    main, spotBox, plannerBox, plannerBack, plannerTitle, store: callbacks.store, storage,
    cleanup: () => {
      callbacks.navigate("start");
      setMapForTest(null);
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}
const click = (box, selector) => {
  const element = box.querySelector(selector);
  if (!element) throw new Error(`見つからない：${selector}`);
  element.click();
  return element;
};
const text = (element) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();

// YouTube の同意の印を一時的に変える（終わったら、端末の印もメモリーの同意も元に戻す＝あとのテストに影響させない）
function withConsent(agreed, fn) {
  const before = localStorage.getItem(YOUTUBE_CONSENT_KEY);
  const memoryBefore = hasYoutubeConsent(null);
  resetYoutubeConsentMemoryForTest();
  if (agreed) localStorage.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
  else localStorage.removeItem(YOUTUBE_CONSENT_KEY);
  const restore = () => {
    resetYoutubeConsentMemoryForTest();
    if (before === null) localStorage.removeItem(YOUTUBE_CONSENT_KEY);
    else localStorage.setItem(YOUTUBE_CONSENT_KEY, before);
    if (memoryBefore) saveYoutubeConsent(null); // メモリーだけの同意（端末の印には書かない）
  };
  try {
    const result = fn();
    if (result && typeof result.then === "function") return result.finally(restore);
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

// ---- 1. 分け方（js/seichiPlannerRun.js。画面を使わない） ----
function runClassifyTests() {
  console.log("--- v473 planner：保存したプラン／巡礼の途中／全部回った の分け方 ---");
  const ids = ["tokyo-dome", "nippon-budokan", "makuhari-messe-mall"];
  // v470・v471 の形のまま（plan 欄に priority・arrivalPreset が無い・ある、どちらも）
  const routes = [
    { routeId: "r-running1", name: "巡礼中", spotIds: ids, plan: plan470(ids), createdAt: 3, updatedAt: 3 },
    { routeId: "r-saved1", name: "保存だけ", spotIds: [...ids, "gone-spot"], plan: { ...plan470(ids), priority: "oshi" }, createdAt: 2, updatedAt: 2 },
    { routeId: "r-plain1", name: "自分で並べたルート", spotIds: ids, createdAt: 1, updatedAt: 1 },
    { routeId: "r-noname", name: "  ", spotIds: ids, plan: plan470(ids), createdAt: 0, updatedAt: 0 },
  ];
  const known = (id) => id !== "gone-spot";
  const running = { routeId: "r-running1", order: ids, doneIds: ["tokyo-dome"], skippedIds: [], startedAt: 1000, budgetMinutes: 180 };
  const a = savedPlannerPlans({ routes, run: running, isKnownSpot: known });
  assertEqual(
    [a.running, a.items.map((item) => [item.routeId, item.state, item.name])],
    [{ routeId: "r-running1", name: "巡礼中" }, [["r-saved1", "saved", "保存だけ"], ["r-noname", "saved", "巡礼プラン"]]],
    "巡礼の途中のプランは「続きから」だけ（保存したプランの一覧に入れない）・自分で並べたルート（plan 欄なし）は入れない・名前が空なら「巡礼プラン」"
  );
  assertEqual(a.items[0].spotIds, ids, "今のデータに無い場所は数えない（保存の中身は変えない）");
  const finished = { ...running, doneIds: ["tokyo-dome", "nippon-budokan"], skippedIds: ["makuhari-messe-mall"] };
  const b = savedPlannerPlans({ routes, run: finished, isKnownSpot: known });
  assertEqual([b.running, b.items.map((item) => [item.routeId, item.state])], [null, [["r-running1", "finished"], ["r-saved1", "saved"], ["r-noname", "saved"]]], "全部回って［巡礼を終える］前：「全部回りました」として一覧に入る（続きからのカードは出ない＝v471 と同じ）");
  const c = savedPlannerPlans({ routes, run: null });
  assertEqual(c.items.map((item) => item.state), ["saved", "saved", "saved"], "［巡礼を終える］のあと（進み具合なし）：全部「保存したプラン」");
  const d = savedPlannerPlans({ routes, run: { ...running, routeId: "r-deleted" } });
  assertEqual([d.running, d.items.length], [null, 3], "消したプランの進み具合が残っていても、どこにも出さない");
  assertEqual(
    [plannerRouteState("r-running1", running), plannerRouteState("r-running1", finished), plannerRouteState("r-saved1", running), plannerRouteState("r-saved1", null)],
    ["running", "finished", "saved", "saved"],
    "1つのプランの状態（マイ巡礼の札に使う）"
  );
  // 保存場所から読むだけ（書かない）・壊れた保存は「進み具合なし」
  const storage = createMemoryStorage();
  storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify(running));
  const before = storage.getItem(PLANNER_RUN_STORAGE_KEY);
  const e = savedPlannerPlans({ routes, storage });
  assertEqual([e.running?.routeId, storage.getItem(PLANNER_RUN_STORAGE_KEY) === before], ["r-running1", true], "保存場所の進み具合を読む（書き換えない）");
  storage.setItem(PLANNER_RUN_STORAGE_KEY, "{壊れた");
  assertEqual(savedPlannerPlans({ routes, storage }).running, null, "壊れた進み具合の保存は読まない（一覧は出る）");
  assertEqual(savedPlannerPlans({ routes: null }).items, [], "ルートが無い・おかしいときは空");
  // 進み具合の形は v471 のまま（6項目）
  assertEqual(Object.keys(sanitizePlannerRun(running)).sort(), ["budgetMinutes", "doneIds", "order", "routeId", "skippedIds", "startedAt"], "進み具合の保存の形は変えていない");
}

// ---- 2. 画面：保存したプランの一覧と「続きから」 ----
async function runSavedScreenTests() {
  console.log("--- v473 planner：聖地巡礼のトップの［保存したプラン］と一覧・続きからとの区別 ---");
  const storage = createMemoryStorage();
  const t = mount({ storage });
  try {
    resetPlannerForTest();
    openSeichi({ returnScreen: "start" });
    assertEqual([t.main.querySelector("#seichi-hub-saved"), t.main.querySelector("#seichi-hub-resume")], [null, null], "保存したプランが無いとき：［保存したプラン］の行を出さない");
    const tiles = [...t.main.querySelectorAll("[data-tile]")].map((element) => element.dataset.tile);
    assertEqual(tiles.slice(0, 6), ["near", "planner", "new", "mvbook", "members", "areas"], "入口の順番（data-tile）は変えない");

    // 1つ目：保存だけ
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-minutes="180"]');
    click(t.plannerBox, "#planner-make");
    const name1 = t.plannerBox.querySelector("#planner-name");
    name1.value = "保存だけのプラン";
    name1.dispatchEvent(new Event("input"));
    click(t.plannerBox, "#planner-save");
    assertEqual(text(t.plannerBox.querySelector("#planner-save-message")).includes("［保存したプラン］"), true, "保存したときの文：どこから開けるか（聖地巡礼のトップの［保存したプラン］とマイ巡礼）");
    const savedId = getPlannerStateForTest().plan.routeId;
    t.plannerBack.click();
    t.plannerBack.click();
    assertEqual(document.body.dataset.screen, "seichi", "［戻る］で聖地巡礼のトップへ");
    const link = t.main.querySelector("#seichi-hub-saved");
    assertEqual([Boolean(link), text(link?.querySelector("#seichi-hub-saved-count")), t.main.querySelector("#seichi-hub-resume")], [true, "1件・開くと巡礼を始められます", null], "保存したプランがあるとき：［保存したプラン 1件］（始めていないので続きからのカードは出さない）");
    assertEqual([...t.main.querySelector(".seichi-planner-entries").children].map((element) => element.id), ["seichi-hub-planner", "seichi-hub-new", "seichi-hub-saved"], "行は新着聖地の下（巡礼プランナー・新着聖地の位置は変えない）");
    assertEqual(t.main.querySelector(".seichi-planner-entries").previousElementSibling?.id, "seichi-hub-near", "［近くの聖地を探す］はその上のまま");

    // 一覧 → プラン → 戻る → 一覧 → 戻る → トップ
    click(t.main, "#seichi-hub-saved");
    assertEqual([getPlannerStateForTest().view, t.plannerTitle.textContent, t.plannerBox.querySelectorAll(".planner-saved-row").length, t.plannerBox.querySelector("#planner-saved-resume-note")], ["saved", "保存したプラン", 1, null], "一覧：保存したプランが1件（巡礼の途中のプランが無いので、その知らせは出さない）");
    const row = t.plannerBox.querySelector(".planner-saved-row");
    assertEqual([row.dataset.routeId, row.dataset.state, text(row.querySelector(".planner-saved-text b")) === "保存だけのプラン", text(row).includes("使える時間 3時間・徒歩")], [savedId, "saved", true, true], "一覧の行：名前・場所・使える時間と手段");
    row.click();
    assertEqual([getPlannerStateForTest().view, getPlannerStateForTest().origin], ["result", "saved"], "行を押すとプラン（結果の画面）");
    t.plannerBack.click();
    assertEqual(getPlannerStateForTest().view, "saved", "プランから［戻る］：保存したプランの一覧へ");
    t.plannerBack.click();
    assertEqual([document.body.dataset.screen, getSeichiUiStateForTest().tab], ["seichi", "search"], "一覧から［戻る］：聖地巡礼のトップへ");

    // 一覧から巡礼を始める → 続きからのカードだけに出る（二重に出さない）
    click(t.main, "#seichi-hub-saved");
    click(t.plannerBox, ".planner-saved-row");
    click(t.plannerBox, "#planner-start-run");
    click(t.plannerBox, "#planner-run-visited");
    t.plannerBack.click(); // 巡礼中 → 結果
    t.plannerBack.click(); // 結果 → 一覧
    assertEqual([getPlannerStateForTest().view, t.plannerBox.querySelectorAll(".planner-saved-row").length, Boolean(t.plannerBox.querySelector("#planner-saved-empty")), text(t.plannerBox.querySelector("#planner-saved-resume-note")).includes("「保存だけのプラン」")], ["saved", 0, true, true], "巡礼を始めたプランは一覧に出さず、続きからの場所を1行で知らせる");
    t.plannerBack.click();
    assertEqual([Boolean(t.main.querySelector("#seichi-hub-resume")), t.main.querySelector("#seichi-hub-resume")?.dataset.routeId, t.main.querySelector("#seichi-hub-saved")], [true, savedId, null], "トップ：続きからのカードだけ（［保存したプラン］の行は出さない＝同じプランを2か所に出さない）");

    // 2つ目を保存：続きからのカードと［保存したプラン 1件］が並ぶ（中身は別のプラン）
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-minutes="120"]');
    click(t.plannerBox, "#planner-make");
    click(t.plannerBox, "#planner-save");
    const second = getPlannerStateForTest().plan.routeId;
    openSeichi({ returnScreen: "start" });
    assertEqual([t.main.querySelector("#seichi-hub-resume")?.dataset.routeId, t.main.querySelector("#seichi-hub-saved")?.dataset.count], [savedId, "1"], "続きから（1つ目）と保存したプラン（2つ目）を分けて出す");
    openPlanner({ view: "saved" });
    assertEqual([...t.plannerBox.querySelectorAll(".planner-saved-row")].map((element) => element.dataset.routeId), [second], "一覧には2つ目だけ");

    // マイ巡礼の巡礼ルート：札で見分ける
    openSeichi({ returnScreen: "start" });
    t.main.querySelector('[data-seichi-tab="my"]').click();
    const badges = Object.fromEntries([...t.main.querySelectorAll("#seichi-my-route .seichi-my-row")].map((element) => [element.dataset.routeId, element.querySelector(".seichi-route-plan-badge")?.textContent]));
    assertEqual([badges[savedId], badges[second]], ["巡礼の途中", "プラン"], "マイ巡礼：巡礼の途中のプランは「巡礼の途中」、保存しただけは「プラン」の札");

    // 全部回る →「全部回りました」で一覧へ →［巡礼を終える］で保存したプランに戻る
    openPlanner({ routeId: savedId });
    for (let i = 0; i < 30 && t.plannerBox.querySelector("#planner-run-visited"); i += 1) click(t.plannerBox, "#planner-run-visited");
    assertEqual(Boolean(t.plannerBox.querySelector("#planner-run-done")), true, "全部回った");
    openSeichi({ returnScreen: "start" });
    assertEqual([t.main.querySelector("#seichi-hub-resume"), t.main.querySelector("#seichi-hub-saved")?.dataset.count], [null, "2"], "全部回ったら続きからのカードは出さず、保存したプランに数える");
    openPlanner({ view: "saved" });
    const finishedRow = t.plannerBox.querySelector(`.planner-saved-row[data-route-id="${savedId}"]`);
    assertEqual([finishedRow?.dataset.state, text(finishedRow?.querySelector(".planner-saved-badge"))], ["finished", "全部回りました"], "一覧：［巡礼を終える］前のプランは「全部回りました」の札");
    finishedRow.click();
    assertEqual(getPlannerStateForTest().view, "run", "そのプランを開くと巡礼中の画面（［巡礼を終える］を押せる）");
    click(t.plannerBox, "#planner-run-finish");
    assertEqual([loadPlannerRun(storage), getPlannerStateForTest().view], [null, "result"], "［巡礼を終える］で進み具合を消す");
    t.plannerBack.click();
    assertEqual(t.plannerBox.querySelector(`.planner-saved-row[data-route-id="${savedId}"]`)?.dataset.state, "saved", "終えたあとは保存したプラン（札なし）");

    // 一覧から開いたプランを削除 → 一覧へ戻る（記録は消えない）
    const visitsBefore = t.store.allVisits().length;
    click(t.plannerBox, `.planner-saved-row[data-route-id="${second}"]`);
    [...t.plannerBox.querySelectorAll("button")].find((button) => button.textContent === "このプランを削除").click();
    [...t.plannerBox.querySelectorAll("button")].find((button) => button.textContent === "削除する").click();
    assertEqual([getPlannerStateForTest().view, t.store.getRoute(second), t.store.allVisits().length], ["saved", null, visitsBefore], "一覧から開いたプランを消すと一覧へ戻る（行った記録は消えない）");
  } finally {
    t.cleanup();
    resetPlannerForTest();
  }

  // v470・v471 の形で保存されたデータ（起動し直した形：メモリーに何も無い）
  {
    const old = createMemoryStorage();
    const ids = ["tokyo-dome", "nippon-budokan", "makuhari-messe-mall"];
    const oldStore = createSeichiStore(old);
    const a = oldStore.saveRoute({ name: "v470 のプラン", spotIds: ids, plan: plan470(ids) });
    const b = oldStore.saveRoute({ name: "v471 のプラン", spotIds: ids, plan: { ...plan470(ids), priority: "unvisited", conditions: { area: { type: "zone", id: "shibuya-harajuku" } } } });
    old.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: a.routeId, order: ids, doneIds: [], skippedIds: [], startedAt: 5000, budgetMinutes: 180 }));
    const routesBefore = JSON.stringify(oldStore.routes());
    const runBefore = old.getItem(PLANNER_RUN_STORAGE_KEY);
    const t2 = mount({ storage: old, store: oldStore });
    try {
      resetPlannerForTest();
      old.setItem(PLANNER_RUN_STORAGE_KEY, runBefore); // resetPlannerForTest が消すので戻す（起動し直した形）
      openSeichi({ returnScreen: "start" });
      assertEqual([t2.main.querySelector("#seichi-hub-resume")?.dataset.routeId, t2.main.querySelector("#seichi-hub-saved")?.dataset.count], [a.routeId, "1"], "古い形のデータ：v470 のプランは続きから、v471 のプランは保存したプラン");
      openPlanner({ view: "saved" });
      click(t2.plannerBox, ".planner-saved-row");
      assertEqual([getPlannerStateForTest().plan.routeId, getPlannerStateForTest().plan.priority], [b.routeId, "unvisited"], "v471 のプランを一覧から開ける（優先の選択もそのまま）");
      t2.plannerBack.click();
      t2.plannerBack.click();
      assertEqual([JSON.stringify(oldStore.routes()), old.getItem(PLANNER_RUN_STORAGE_KEY)], [routesBefore, runBefore], "見るだけではルート・進み具合の保存を書き換えない");
    } finally {
      t2.cleanup();
      resetPlannerForTest();
    }
  }
}

// ---- 3. 写真の無い聖地の表示 ----
function runNoPhotoElementTests() {
  console.log("--- v473 planner：写真なしの印・動画のサムネイルの代わり ---");
  const mark = noPhotoElement(artOfCategory("cafe"), "card");
  assertEqual([mark.dataset.visual, mark.classList.contains("is-nophoto"), mark.classList.contains("seichi-art--cafe"), text(mark), mark.querySelectorAll("img").length, mark.getAttribute("aria-hidden")], ["no-photo", true, true, "写真なし", 0, "true"], "写真なし：種類の小さな印＋「写真なし」（画像は使わない）");
  const off = noPhotoElement(artOfCategory("live-venue"), "preview", { reason: "unavailable" });
  assertEqual([off.dataset.visual, text(off)], ["photo-unavailable", "写真を読み込めません"], "写真が読めないとき：「写真を読み込めません」（v475b。前は「写真を読めません」）");
  const noConsent = videoThumbElement("abcdefghijk", { fallback: artOfCategory("cafe"), canLoadMedia: () => false, fallbackElement: () => noPhotoElement(artOfCategory("cafe"), "card") });
  assertEqual([noConsent.dataset.visual, noConsent.querySelectorAll("img").length], ["no-photo", 0], "YouTube に同意していない：動画の画像を読まずに「写真なし」");
  const plain = videoThumbElement("abcdefghijk", { fallback: artOfCategory("cafe"), canLoadMedia: () => false });
  assertEqual([plain.classList.contains("seichi-art--cafe"), plain.classList.contains("is-nophoto")], [true, false], "fallbackElement を渡さない所（作品・MV 図鑑など）は今までどおり種類の絵");
  const thumb = videoThumbElement("abcdefghijk", { fallback: artOfCategory("cafe"), canLoadMedia: () => true, fallbackElement: () => noPhotoElement(artOfCategory("cafe"), "card") });
  const holder = document.createElement("div");
  holder.append(thumb);
  thumb.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual([holder.firstElementChild?.dataset.visual, holder.querySelectorAll("img").length], ["no-photo", 0], "動画のサムネイルが読めない：渡した fallbackElement（ここでは「写真なし」）に変わる（壊れた画像・別の画像を出さない）。聖地のカードは v474 で「画像を読めません」（seichiV474）");
}

async function runNoPhotoScreenTests() {
  console.log("--- v473 planner：一覧のカード・詳細・地図のプレビュー・プランナーの写真の無い場所 ---");
  assertEqual([spotPhotoOf(NOPHOTO_SPOT), spotPhotoOf(VIDEO_SPOT), Boolean(spotPhotoOf(PHOTO_SPOT))], [null, null, true], "前提：テストに使う場所の写真の有無");
  const t = mount();
  try {
    resetPlannerForTest();
    // 一覧のカード（検索）
    await withConsent(false, async () => {
      openSeichi({ returnScreen: "start" });
      const input = t.main.querySelector("#seichi-search-input");
      input.value = "スイーツパラダイス SoLaDo";
      input.dispatchEvent(new Event("input"));
      await wait(400);
      const card = [...t.main.querySelectorAll(".seichi-card")].find((element) => element.textContent.includes("SoLaDo"));
      const visual = card?.querySelector(".seichi-card-visual")?.firstElementChild;
      assertEqual([visual?.dataset.visual, text(visual), card?.querySelectorAll(".seichi-card-visual img").length], ["no-photo", "写真なし", 0], "一覧のカード：写真も動画も無い場所は「写真なし」（画像なし）");
    });
    // 詳細：動画がある場所・同意なし
    withConsent(false, () => {
      openSpot(VIDEO_SPOT);
      const hero = t.spotBox.querySelector(".seichi-spot-hero-visual");
      assertEqual(
        [hero?.classList.contains("is-nophoto"), hero?.dataset.visual, Boolean(t.spotBox.querySelector("#seichi-spot-hero-caption")), text(t.spotBox.querySelector('[data-summary="photo"] dd'))],
        [true, "no-photo", false, "場所の写真はまだありません"],
        "詳細（同意の前）：「写真はまだありません」の帯。動画のサムネイルの説明・「上は公式の動画のサムネイル」は出さない（前は絵と説明が合っていなかった）"
      );
    });
    // 詳細：動画がある場所・同意あり → 今までどおり動画のサムネイル（説明つき）。読めなければ帯に変わる
    withConsent(true, () => {
      openSpot(VIDEO_SPOT);
      const hero = t.spotBox.querySelector(".seichi-spot-hero-visual");
      assertEqual(
        [hero?.classList.contains("is-video"), Boolean(t.spotBox.querySelector("#seichi-spot-hero-caption")), text(t.spotBox.querySelector('[data-summary="photo"] dd'))],
        [true, true, "場所の写真はまだありません（上は関連動画＝公式の動画のサムネイル）"],
        "詳細（同意のあと）：この場所が出てくる公式の動画のサムネイル（この場所の写真ではないと説明）"
      );
      hero.querySelector("img").dispatchEvent(new Event("error"));
      const after = t.spotBox.querySelector(".seichi-spot-hero-visual");
      // 【v474 seichi 本人の依頼 §6】読み込めなかった画像は「写真なし」と分ける（v473 は「写真はまだありません」の帯と同じだった）
      assertEqual([after?.dataset.visual, Boolean(t.spotBox.querySelector("#seichi-spot-hero-caption")), text(t.spotBox.querySelector('[data-summary="photo"] dd'))], ["video-unavailable", false, "場所の写真はまだありません（関連動画の画像も読み込めませんでした）"], "サムネイルが読めない：「関連動画の画像を読み込めませんでした」の帯に変わり、動画の説明を外す（v474）");
    });
    // 詳細：写真が読めない（電波が無いなど）
    openSpot(PHOTO_SPOT);
    assertEqual([Boolean(t.spotBox.querySelector("#seichi-spot-photo-credit")), Boolean(t.spotBox.querySelector("#seichi-era-switch"))], [true, true], "前提：写真の出典と［当時の姿］［今の姿］");
    t.spotBox.querySelector('.seichi-spot-hero-visual [data-visual="spot-photo"] img').dispatchEvent(new Event("error"));
    const failed = t.spotBox.querySelector(".seichi-spot-hero-visual");
    assertEqual(
      [failed?.dataset.visual, text(failed).startsWith("写真を読み込めませんでした"), Boolean(t.spotBox.querySelector("#seichi-spot-photo-credit")), Boolean(t.spotBox.querySelector("#seichi-era-switch")), text(t.spotBox.querySelector('[data-summary="photo"] dd'))],
      ["photo-unavailable", true, false, false, "場所の写真を読み込めませんでした（電波の状態など）"],
      "詳細（写真が読めない）：横いっぱいの色の絵ではなく「写真を読み込めませんでした」の帯。出典・時期の切り替えも外す"
    );
    // 地図のプレビュー（地図はにせもの）
    withConsent(false, () => {
      openSeichi({ returnScreen: "start" });
      setMapForTest(fakeMap());
      t.main.querySelector('[data-seichi-tab="map"]').click();
      selectMapSpotForTest(NOPHOTO_SPOT);
      const visual = t.main.querySelector("#seichi-map-selected .seichi-map-preview-visual")?.firstElementChild;
      assertEqual([visual?.dataset.visual, text(visual), visual?.classList.contains("seichi-art--preview")], ["no-photo", "写真なし", true], "地図のプレビュー：写真の無い場所は「写真なし」（前は大きな種類の色の絵）");
    });
    // プランナー：プランの一覧・巡礼中の次の場所
    const ids = [NOPHOTO_SPOT, PHOTO_SPOT];
    const route = t.store.saveRoute({ name: "写真なしを含むプラン", spotIds: ids, plan: plan470(ids) });
    openPlanner({ routeId: route.routeId });
    const stops = [...t.plannerBox.querySelectorAll("#planner-stops .planner-visual")].map((element) => element.firstElementChild?.dataset.visual);
    assertEqual(stops, ["no-photo", "spot-photo"], "プランナーの一覧：写真の無い場所は「写真なし」、ある場所は写真");
    click(t.plannerBox, "#planner-start-run");
    assertEqual(t.plannerBox.querySelector(".planner-next-head .planner-visual")?.firstElementChild?.dataset.visual, "no-photo", "巡礼中の次の場所：写真なし");
  } finally {
    t.cleanup();
    resetPlannerForTest();
  }
}

export async function runSeichiPlannerV473Tests() {
  runClassifyTests();
  await runSavedScreenTests();
  runNoPhotoElementTests();
  await runNoPhotoScreenTests();
}
