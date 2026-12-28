// 【v471 resume 係】巡礼プランの再開・進み具合のバックアップ・共有に個人情報が無いこと・聖地マップの戻る（2026-12-28 本人の依頼 §6・§7）
// 記録：C:\EqualLove-ai-lab\v471\resume\NOTES.md
// ・聖地巡礼のトップ：未完了のプランがあるときだけ「巡礼の途中のプラン」カード（プラン名・行った／全体・［巡礼の続きを見る］）。無ければ出さない
// ・進み具合（場所の id と時刻だけ）をバックアップに入れる。古いバックアップ（進み具合なし）も読める・古い版の読み方でも壊れない
// ・プランの共有は場所の id と順番だけ（プラン名・現在地・訪問の記録は入らない）
// ・地図を現在地へ動かすのは、利用者が現在地を表示する操作をしたときだけ。遅れて届いた現在地で地図を動かさない
// 本物の localStorage・位置情報・地図は使わない（にせものの保存場所・位置情報・地図）。架空の現在地は千葉県八千代市あたり（本人の位置ではない）
import { initSeichiScreen, openSeichi, openPlanner, openSpot, setMapForTest, selectMapSpotForTest, renderMapPanelForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { getPlannerStateForTest, resetPlannerForTest } from "../js/seichiPlannerScreen.js";
import { PLANNER_RUN_STORAGE_KEY, sanitizePlannerRun, loadPlannerRun, plannerRunProgress, resumeCardInfo, restorePlannerRunFromBackup } from "../js/seichiPlannerRun.js";
import { buildBackupBlob, readBackupFile, restoreBackupFile, BACKUP_VERSION } from "../js/seichiPhotoBackup.js";
import { buildSeichiShareUrl, buildRouteShareText, parseSeichiShareValue } from "../js/seichiShare.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-28";
const YACHIYO = { lat: 35.6935, lng: 140.083 }; // 架空の現在地（千葉県八千代市あたり）
const SENDAI = { lat: 38.2753, lng: 140.99 };
const SENDAI_SPOT = "mitsui-outlet-park-sendai-port";
const YOURELM = "yourelm-yachiyodai"; // 本人の画面で、戻ったあとに選ばれていた場所（現在地にいちばん近い聖地）
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const COORD_PATTERN = /"lat"|"lng"|latitude|longitude|35\.69|140\.08/;

// ---- にせもの ----
function fakeMap() {
  const calls = [];
  const state = { center: { lat: 36.2, lng: 138.25 }, zoom: 5, selected: null };
  return {
    calls,
    state,
    refreshSize: () => {},
    setSpots: () => {},
    setSelected: (id) => { state.selected = id; },
    clearUserPosition: () => {},
    onUserInteract: () => () => {},
    getCenter: () => ({ ...state.center }),
    getZoom: () => state.zoom,
    fitToSpots: () => { calls.push("fitToSpots"); state.center = { lat: 36.2, lng: 138.25 }; state.zoom = 5; },
    fitToBounds: () => calls.push("fitToBounds"),
    setWideView: () => calls.push("setWideView"),
    focusSpot: (id) => { state.selected = id; state.zoom = Math.max(state.zoom, 16); return true; },
    showUserPosition: (position, { center = true, zoom = 12 } = {}) => {
      calls.push(["showUserPosition", center]);
      if (center) { state.center = { lat: position.lat, lng: position.lng }; state.zoom = Math.max(state.zoom, zoom); }
    },
    setViewNow: (center, zoom) => { state.center = { lat: center.lat, lng: center.lng }; state.zoom = zoom; },
    // 地図の外の操作（検索・ボタンなど）で地図が動いた形（指の操作の知らせ onUserInteract は来ない）
    moveTo: (center, zoom) => { state.center = { ...center }; state.zoom = zoom; },
  };
}
function deferredGeolocation() {
  const pending = [];
  return {
    pending,
    calls: 0,
    getCurrentPosition(ok) { this.calls += 1; pending.push(ok); },
    resolveAll: (position) => pending.splice(0).forEach((ok) => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } })),
  };
}
const instantGeolocation = (position) => ({ calls: 0, getCurrentPosition(ok) { this.calls += 1; setTimeout(() => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } }), 0); } });
const recentered = (map, from) => map.calls.slice(from).filter((call) => Array.isArray(call) && call[0] === "showUserPosition" && call[1] === true).length;
const round = (center) => [Number(center.lat.toFixed(4)), Number(center.lng.toFixed(4))];
const previewId = (main) => main.querySelector("#seichi-map-selected .seichi-map-preview")?.dataset.spotId ?? null;

// 聖地の画面とプランナーの画面を見えない入れ物に作る（storage は進み具合・絞り込みの保存場所、store は記録）
function mount({ storage = createMemoryStorage(), store = null, geolocation = instantGeolocation(YACHIYO), clock = { now: Date.parse("2026-12-28T01:00:00Z") } } = {}) {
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
  const navigations = [];
  const callbacks = {
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: store ?? createSeichiStore(storage),
    storage,
    geolocation,
    permissions: { query: async () => ({ state: "granted" }) },
    navigatorRef: { clipboard: { writeText: async () => {} } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => TODAY,
    now: () => clock.now,
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  callbacks.navigate("start"); // 前のテストが残した現在地を忘れる（モードを一度出たのと同じ）
  return {
    root, main, spotBox, spotBack, plannerBox, plannerBack, plannerTitle, store: callbacks.store, storage, geolocation, navigations, clock,
    navigateForTest: (name) => callbacks.navigate(name),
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

// ---- 1. 進み具合の形（js/seichiPlannerRun.js）----
function runRunShapeTests() {
  console.log("--- v471 resume：巡礼中の進み具合の形・数え方 ---");
  const raw = { routeId: "r-abc123", order: ["a-spot", "b-spot", "c-spot", "BAD ID", "a-spot"], doneIds: ["a-spot"], skippedIds: ["b-spot", "dropped-spot"], startedAt: 1000, budgetMinutes: 90, here: { lat: 35.69, lng: 140.08 }, lat: 35.69, home: "自宅" };
  const clean = sanitizePlannerRun(raw);
  assertEqual(Object.keys(clean).sort(), ["budgetMinutes", "doneIds", "order", "routeId", "skippedIds", "startedAt"], "進み具合：決まった項目だけを残す（現在地・自宅などの知らない項目は捨てる）");
  assertEqual([clean.order, clean.doneIds, clean.skippedIds], [["a-spot", "b-spot", "c-spot"], ["a-spot"], ["b-spot", "dropped-spot"]], "進み具合：場所の id の形だけ・重なりを除く（組み直しで外した場所は skippedIds に残す＝v470 と同じ）");
  assertEqual(COORD_PATTERN.test(JSON.stringify(clean)), false, "進み具合：座標が入らない");
  assertEqual([sanitizePlannerRun(null), sanitizePlannerRun({ order: [] }), sanitizePlannerRun({ routeId: "r-1", order: "x" }), sanitizePlannerRun({ routeId: "<script>", order: [] })], [null, null, null, null], "進み具合：形がおかしければ null（画面は落ちない）");
  // v470 で保存された形（そのまま読める）
  const v470Storage = createMemoryStorage();
  v470Storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: "r-old1", order: ["a-spot", "b-spot"], doneIds: [], skippedIds: [], startedAt: 5000, budgetMinutes: 120 }));
  assertEqual(loadPlannerRun(v470Storage), { routeId: "r-old1", order: ["a-spot", "b-spot"], doneIds: [], skippedIds: [], startedAt: 5000, budgetMinutes: 120 }, "v470 で保存した進み具合をそのまま読める（保存の形は変えていない）");
  v470Storage.setItem(PLANNER_RUN_STORAGE_KEY, "{壊れた");
  assertEqual(loadPlannerRun(v470Storage), null, "壊れた保存は読まない（null）");
  assertEqual(plannerRunProgress(clean, { isKnownSpot: (id) => id !== "c-spot" }), { total: 2, done: 1, skipped: 1, left: 0, unfinished: false }, "数え方：データから外れた場所は数えない・全部行った／飛ばした＝完了");
  assertEqual(plannerRunProgress(clean), { total: 3, done: 1, skipped: 1, left: 1, unfinished: true }, "数え方：残りがあれば未完了");

  // 再開のカードの情報
  const storage = createMemoryStorage();
  const routes = { "r-abc123": { routeId: "r-abc123", name: "渋谷の午後" } };
  const getRoute = (id) => routes[id] ?? null;
  assertEqual(resumeCardInfo({ storage, getRoute }), null, "カード：進み具合が無ければ出さない");
  storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify(raw));
  assertEqual(resumeCardInfo({ storage, getRoute }), { routeId: "r-abc123", name: "渋谷の午後", startedAt: 1000, total: 3, done: 1, skipped: 1, left: 1, unfinished: true }, "カード：プラン名・行った／全体");
  assertEqual(resumeCardInfo({ storage, getRoute: () => null }), null, "カード：プランを消したあとは出さない");
  storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ ...raw, doneIds: ["a-spot", "c-spot"] }));
  assertEqual(resumeCardInfo({ storage, getRoute }), null, "カード：全部回ったら出さない");

  // バックアップから戻す（足すだけ）
  const target = createMemoryStorage();
  assertEqual(restorePlannerRunFromBackup(undefined, { storage: target, getRoute }), { restored: false, skipped: "none" }, "戻す：古いバックアップ（進み具合なし）では何もしない");
  assertEqual(restorePlannerRunFromBackup({ routeId: 1 }, { storage: target, getRoute }), { restored: false, skipped: "invalid" }, "戻す：形が正しくなければ戻さない");
  assertEqual(restorePlannerRunFromBackup({ ...raw, routeId: "r-missing" }, { storage: target, getRoute }), { restored: false, skipped: "no-route" }, "戻す：そのプランがこの端末に無ければ戻さない");
  assertEqual(restorePlannerRunFromBackup(raw, { storage: target, getRoute }), { restored: true, skipped: null }, "戻す：この端末に進み具合が無ければ戻す");
  target.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ ...raw, doneIds: [] }));
  assertEqual([restorePlannerRunFromBackup(raw, { storage: target, getRoute }).skipped, loadPlannerRun(target).doneIds], ["exists", []], "戻す：この端末の今の進み具合を残す（上書きしない）");
}

// ---- 2. バックアップの互換 ----
async function runBackupTests() {
  console.log("--- v471 resume：進み具合のバックアップ（新しいファイル・古いファイル・古い版の読み方） ---");
  const storage = createMemoryStorage();
  const store = createSeichiStore(storage);
  const route = store.saveRoute({ name: "八千代と幕張", spotIds: [YOURELM, "makuhari-messe-mall"] });
  const run = { routeId: route.routeId, order: [YOURELM, "makuhari-messe-mall"], doneIds: [YOURELM], skippedIds: [], startedAt: 1766880000000, budgetMinutes: 120 };
  const now = new Date("2026-12-28T03:00:00Z");
  const built = await buildBackupBlob({ records: store.snapshot(), plannerRun: { ...run, here: { lat: 35.69, lng: 140.08 } }, now });
  const text = await built.blob.text();
  const headerLine = text.split("\n")[0];
  const header = JSON.parse(`${headerLine.slice(0, -'"photos":['.length).replace(/,$/, "")}}`);
  assertEqual([header.version, BACKUP_VERSION, headerLine.endsWith('"photos":[')], [1, 1, true], "新しいファイル：version は 1 のまま・1行目の形も同じ（古い版のアプリの読み方がそのまま使える）");
  assertEqual(header.plannerRun, run, "新しいファイル：先頭に進み具合（決まった項目だけ）");
  assertEqual(COORD_PATTERN.test(JSON.stringify(header.plannerRun)), false, "新しいファイル：進み具合に座標・現在地が入らない");
  const knownV470Keys = ["format", "version", "exportedAt", "note", "records", "personal", "candidates", "photoCount"];
  assertEqual(Object.keys(header).filter((key) => !knownV470Keys.includes(key)), ["plannerRun"], "新しいファイル：v470 から増えた項目は plannerRun だけ（古い版は知らない項目を読み飛ばす：checkHeader は format と version だけを見る）");
  // 古い版のアプリ（v470）の読み方：記録・ルートは header.records から。進み具合は読まない → 今までどおり戻せる
  const read = await readBackupFile(new File([text], "b.json"));
  assertEqual([read.records.routes.length, read.plannerRun?.routeId], [1, route.routeId], "新しいファイルをこの版で読む：ルートと進み具合");

  // ルートの無い進み具合は入れない
  const lonely = await buildBackupBlob({ records: createSeichiStore(createMemoryStorage()).snapshot(), plannerRun: run, now });
  assertEqual((await lonely.blob.text()).includes("plannerRun"), false, "そのプランが記録に無いときは、進み具合を入れない");

  // 古いファイル（v470 までの形：plannerRun が無い）
  const oldHeader = { format: "equal-love-seichi-backup", version: 1, exportedAt: now.toISOString(), note: "old", records: store.snapshot(), photoCount: 0 };
  const oldText = `${JSON.stringify(oldHeader).slice(0, -1)},"photos":[\n\n]}\n`;
  const oldRead = await readBackupFile(new File([oldText], "old.json"));
  assertEqual([oldRead.records.routes.length, oldRead.plannerRun], [1, null], "古いファイル（進み具合なし）もこれまでどおり読める");
  const restoreStorage = createMemoryStorage();
  const restoreStore = createSeichiStore(restoreStorage);
  const restoredOld = await restoreBackupFile(new File([oldText], "old.json"), { seichiStore: restoreStore, plannerRunStorage: restoreStorage, photoStore: { get: async () => null, addRestored: async () => "added" }, makeImages: async () => ({}) });
  assertEqual([restoredOld.records.added.routes, restoredOld.plannerRun, restoreStorage.getItem(PLANNER_RUN_STORAGE_KEY)], [1, { restored: false, skipped: "none" }, null], "古いファイルを戻す：ルートは足す・進み具合は何もしない");
  // 新しいファイルを別の端末へ戻す：ルートを足してから進み具合を戻す
  const otherStorage = createMemoryStorage();
  const otherStore = createSeichiStore(otherStorage);
  const restoredNew = await restoreBackupFile(new File([text], "b.json"), { seichiStore: otherStore, plannerRunStorage: otherStorage, photoStore: { get: async () => null, addRestored: async () => "added" }, makeImages: async () => ({}) });
  assertEqual([restoredNew.records.added.routes, restoredNew.plannerRun.restored, loadPlannerRun(otherStorage)?.doneIds], [1, true, [YOURELM]], "新しいファイルを戻す：ルートと進み具合（足すだけ）");
  // 進み具合を渡さない呼び方（v470 までの呼び方）でも同じように動く
  const plainStorage = createMemoryStorage();
  const plain = await restoreBackupFile(new File([text], "b.json"), { seichiStore: createSeichiStore(plainStorage), photoStore: { get: async () => null, addRestored: async () => "added" }, makeImages: async () => ({}) });
  assertEqual([plain.records.added.routes, plainStorage.getItem(PLANNER_RUN_STORAGE_KEY)], [1, null], "進み具合の保存場所を渡さない呼び方（前の呼び方）では、進み具合に触らない");
}

// ---- 3. 入口の「巡礼の途中のプラン」カード ----
async function runResumeCardTests() {
  console.log("--- v471 resume：聖地巡礼の入口の「巡礼の途中のプラン」カード ---");
  const storage = createMemoryStorage();
  const t = mount({ storage });
  try {
    resetPlannerForTest();
    openSeichi({ returnScreen: "start" });
    assertEqual(t.main.querySelector("#seichi-hub-resume"), null, "未完了のプランが無いとき：カードを出さない");
    const tiles = [...t.main.querySelectorAll("[data-tile]")].map((element) => element.dataset.tile);
    assertEqual(tiles.slice(0, 6), ["near", "planner", "new", "mvbook", "members", "areas"], "入口の順番は変えない（カードは data-tile を持たない）");

    // プランを作って巡礼を始める
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-minutes="180"]');
    click(t.plannerBox, "#planner-make");
    const plan = getPlannerStateForTest().plan;
    click(t.plannerBox, "#planner-start-run");
    assertEqual(getPlannerStateForTest().view, "run", "巡礼を始める");
    const routeName = t.store.getRoute(getPlannerStateForTest().run.routeId)?.name;
    // 聖地のトップへ（［戻る］2回：巡礼中 → 結果 → 条件 → トップ）
    t.plannerBack.click();
    t.plannerBack.click();
    t.plannerBack.click();
    assertEqual(document.body.dataset.screen, "seichi", "［戻る］で聖地巡礼のトップへ");
    const card = t.main.querySelector("#seichi-hub-resume");
    assertEqual([Boolean(card), card?.querySelector("#seichi-hub-resume-name")?.textContent, card?.querySelector("#seichi-hub-resume-count")?.textContent, card?.querySelector("#seichi-hub-resume-open")?.textContent], [true, routeName, `行った 0／${plan.order.length}か所`, "巡礼の続きを見る"], "未完了のプランがあるとき：プラン名・行った 0／全体・［巡礼の続きを見る］");
    assertEqual(t.main.querySelector(".seichi-planner-entries")?.firstElementChild?.id, "seichi-hub-resume", "カードは巡礼プランナーの入口のすぐ上（［近くの聖地を探す］より下）");

    // ［巡礼の続きを見る］→ 巡礼中の画面 →［行った］
    click(t.main, "#seichi-hub-resume-open");
    assertEqual([t.navigations.at(-1), getPlannerStateForTest().view, getPlannerStateForTest().origin], ["seichiPlanner", "run", "resume"], "［巡礼の続きを見る］：巡礼中の画面をすぐ開く");
    click(t.plannerBox, "#planner-run-visited");
    // 戻る：巡礼中 → 結果 → 聖地のトップ（マイ巡礼を挟まない）
    t.plannerBack.click();
    t.plannerBack.click();
    assertEqual([document.body.dataset.screen, getSeichiUiStateForTest().tab], ["seichi", "search"], "カードから開いたときは、［戻る］で聖地巡礼のトップへ");
    assertEqual(t.main.querySelector("#seichi-hub-resume-count")?.textContent, `行った 1／${plan.order.length}か所`, "［行った］のあと：行った 1／全体");
    assertEqual(COORD_PATTERN.test(storage.getItem(PLANNER_RUN_STORAGE_KEY) ?? ""), false, "保存した進み具合に座標が入らない");

  } finally {
    t.cleanup();
  }

  // オフラインの開き直し：保存場所に進み具合とプランがあるだけ（メモリーには無い）の状態から
  {
    const offline = createMemoryStorage();
    const offlineStore = createSeichiStore(offline);
    const ids = ["tokyo-dome", "yourelm-yachiyodai", "makuhari-messe-mall"];
    const saved = offlineStore.saveRoute({ name: "保存したプラン", spotIds: ids, plan: sanitizePlan({ order: ids, mode: "walking", budgetMinutes: 180, stays: {}, start: { type: "none" }, end: { type: "last" }, conditions: {} }) });
    const t3 = mount({ storage: offline, store: offlineStore });
    try {
      resetPlannerForTest(); // 進み具合も消える
      offline.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: saved.routeId, order: ids, doneIds: ["tokyo-dome"], skippedIds: ["makuhari-messe-mall"], startedAt: Date.parse("2026-12-28T00:00:00Z"), budgetMinutes: 180 }));
      openSeichi({ returnScreen: "start" });
      assertEqual([t3.main.querySelector("#seichi-hub-resume-name")?.textContent, t3.main.querySelector("#seichi-hub-resume-count")?.textContent], ["保存したプラン", "行った 1／3か所（飛ばした 1か所）"], "オフライン：端末に保存したプランと進み具合だけでカードが出る（飛ばした数も。今日始めたものは開始日を付けない）");
      click(t3.main, "#seichi-hub-resume-open");
      assertEqual([getPlannerStateForTest().view, t3.plannerBox.querySelector("#planner-next")?.dataset.spotId], ["run", "yourelm-yachiyodai"], "オフライン：起動し直しても（メモリーに無くても）巡礼中の画面で次の場所から続けられる");
      click(t3.plannerBox, "#planner-run-visited");
      assertEqual(t3.plannerBox.querySelector("#planner-run-done") !== null, true, "残りの場所を行ったら「全部回りました」");
      openSeichi({ returnScreen: "start" });
      assertEqual(t3.main.querySelector("#seichi-hub-resume"), null, "全部回ったら、カードは出さない");
      // 終わったあと［巡礼を終える］→ 進み具合が消える
      openPlanner({ routeId: saved.routeId });
      click(t3.plannerBox, "#planner-run-finish");
      assertEqual(offline.getItem(PLANNER_RUN_STORAGE_KEY), null, "［巡礼を終える］で進み具合を消す");
      // 前の日に始めた巡礼：開始日を付ける
      offline.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: saved.routeId, order: ids, doneIds: [], skippedIds: [], startedAt: Date.parse("2026-12-26T03:00:00Z"), budgetMinutes: 180 }));
      openSeichi({ returnScreen: "start" });
      assertEqual(t3.main.querySelector("#seichi-hub-resume-count")?.textContent, "行った 0／3か所・12月26日に開始", "前の日以前に始めた巡礼は「12月26日に開始」を付ける（何日も前の巡礼だと分かる）");
      // プランを消したらカードは出ない
      offline.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: saved.routeId, order: ids, doneIds: [], skippedIds: [], startedAt: 0, budgetMinutes: 180 }));
      offlineStore.deleteRoute(saved.routeId);
      openSeichi({ returnScreen: "start" });
      assertEqual(t3.main.querySelector("#seichi-hub-resume"), null, "プランを消したあとは、カードを出さない");
    } finally {
      t3.cleanup();
      resetPlannerForTest();
    }
  }
}

// ---- 4. 共有に個人情報が入らない ----
function runShareTests() {
  console.log("--- v471 resume：プランの共有は場所の id と順番だけ ---");
  const base = "https://example.test/app/index.html?player=abc#x";
  const url = buildSeichiShareUrl(base, "route", ["tokyo-dome", "35.69,140.08", "自宅", "yourelm-yachiyodai", "tokyo-dome", "a b"]);
  assertEqual(url, "https://example.test/app/index.html?seichi=route:tokyo-dome,yourelm-yachiyodai", "共有のリンク：場所の id と順番だけ（座標・日本語・重なり・アプリの URL の引数〈player など〉・# は入らない）");
  const parsed = parseSeichiShareValue("route:yourelm-yachiyodai,tokyo-dome,unknown-spot", new Set(["tokyo-dome", "yourelm-yachiyodai"]));
  assertEqual(parsed, { type: "route", spotIds: ["yourelm-yachiyodai", "tokyo-dome"], unknownCount: 1 }, "共有を開く側：知っている場所の id だけを順番どおり（知らない id は数だけ）");
  const text = buildRouteShareText([{ name: "東京ドーム", prefecture: "東京都", city: "文京区", lat: 35.7056, lng: 139.7519 }]);
  assertEqual([/35\.7|139\.7/.test(text), /文京区/.test(text) || /東京都/.test(text)], [false, true], "共有の文：場所の名前と地域だけ（座標は入らない）");
  // 保存するプランの形：現在地から始めたプランでも座標は残らない（共有・バックアップに乗る形）
  const plan = sanitizePlan({ order: ["tokyo-dome"], mode: "walking", budgetMinutes: 60, stays: {}, start: { type: "here", lat: 35.6935, lng: 140.083 }, end: { type: "return", lat: 35.6935, lng: 140.083 }, conditions: { area: { type: "here", lat: 35.6935, lng: 140.083, radiusKm: 2 } }, home: "千葉県八千代市…" });
  assertEqual(COORD_PATTERN.test(JSON.stringify(plan)) || /自宅|八千代市/.test(JSON.stringify(plan)), false, "保存するプラン：現在地・自宅の座標や住所は残らない（出発が現在地だったことだけ）");
}

// ---- 5. 聖地マップ：現在地へ動かすのは操作したときだけ・遅れて届いた現在地で動かさない・戻ったら元の状態 ----
async function runMapTests() {
  console.log("--- v471 resume：聖地マップ（現在地へ動かすのは操作したときだけ・遅れて届いた現在地・戻る） ---");

  // 5-1. 近い順で現在地を取ったあと、地図のタブへ移っても現在地へ動かさない（v470 では最初の1回は動いた）
  {
    const t = mount({ geolocation: instantGeolocation(YACHIYO) });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      map.moveTo(SENDAI, 12); // 開いたときの現在地のあと、仙台を見ている
      t.main.querySelector('[data-seichi-tab="search"]').click();
      await wait(5);
      t.main.querySelector("#seichi-search-input").value = "仙台";
      t.main.querySelector("#seichi-search-input").dispatchEvent(new Event("input"));
      t.main.querySelector("#seichi-near-button")?.click(); // 現在地から近い順（現在地を取る）
      await wait(20);
      assertEqual(Boolean(getSeichiUiStateForTest().origin), true, "近い順：現在地を取った（メモリーだけ）");
      t.main.querySelector("#seichi-search-input").value = "";
      t.main.querySelector("#seichi-search-input").dispatchEvent(new Event("input"));
      const from = map.calls.length;
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await renderMapPanelForTest();
      assertEqual(recentered(map, from), 0, "近い順で現在地を取ったあと地図のタブへ移っても、現在地へ動かさない（印だけ）");
      // マイ巡礼の［現在地の近くを見る］→［地図で見る］は、現在地のまわりを見る操作なので動かす
      t.main.querySelector('[data-seichi-tab="my"]').click();
      await wait(5);
      t.main.querySelector("#seichi-my-near-button")?.click();
      await wait(20);
      const from2 = map.calls.length;
      t.main.querySelector("#seichi-my-near-map")?.click();
      await renderMapPanelForTest();
      assertEqual([recentered(map, from2) >= 1, round(map.state.center)], [true, [YACHIYO.lat, YACHIYO.lng]], "マイ巡礼の近くの聖地の［地図で見る］（利用者の操作）では現在地へ動かす");
      const from3 = map.calls.length;
      map.moveTo(SENDAI, 13);
      await renderMapPanelForTest();
      assertEqual([recentered(map, from3), round(map.state.center)], [0, [SENDAI.lat, SENDAI.lng]], "その次の描き直しでは動かさない（1回だけ）");
    } finally {
      t.cleanup();
    }
  }

  // 5-2. ［現在地を表示］を押したあと、届く前に地図を動かした → 届いても地図はそのまま（印だけ）。もう一度押せば動く
  {
    const geo = deferredGeolocation();
    const t = mount({ geolocation: geo });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      geo.resolveAll(YACHIYO); // 開いたときの現在地
      await wait(20);
      map.moveTo(SENDAI, 13);
      t.main.querySelector("#seichi-map-locate").click();
      await wait(5);
      map.moveTo({ lat: 38.26, lng: 140.88 }, 13); // 待っている間に、仙台の別の所へ動かした
      geo.resolveAll(YACHIYO);
      await wait(20);
      assertEqual(round(map.state.center), [38.26, 140.88], "［現在地を表示］のあと、届く前に地図を動かした：届いても千葉へ戻らない");
      assertEqual(/地図はそのまま/.test(t.main.querySelector("#seichi-map-locate-message")?.textContent ?? ""), true, "そのときは「地図はそのまま」と知らせる");
      t.main.querySelector("#seichi-map-locate").click();
      await wait(5);
      geo.resolveAll(YACHIYO);
      await wait(20);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "もう一度押して待てば、現在地へ動く");
      // 押したあと、届く前に詳細へ行った → 戻ってから届いても動かさない
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      t.main.querySelector("#seichi-map-locate").click();
      await wait(5);
      t.main.querySelector("#seichi-map-preview-open").click();
      t.spotBack.click();
      await renderMapPanelForTest();
      geo.resolveAll(YACHIYO);
      await wait(20);
      assertEqual([round(map.state.center), previewId(t.main)], [[SENDAI.lat, SENDAI.lng], SENDAI_SPOT], "押したあと詳細へ行って戻った：あとから届いても仙台のまま・仙台港を選んだまま");
    } finally {
      t.cleanup();
    }
  }

  // 5-3. 開いたときの現在地（v437）が遅れて届く間に、指以外の操作で地図が動いた → 動かさない
  {
    const geo = deferredGeolocation();
    const t = mount({ geolocation: geo });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      assertEqual(geo.pending.length, 1, "開いたとき：現在地を1回だけ聞く");
      map.moveTo(SENDAI, 12);
      geo.resolveAll(YACHIYO);
      await wait(20);
      assertEqual(round(map.state.center), [SENDAI.lat, SENDAI.lng], "開いたときの現在地が遅れて届いた：その間に地図が仙台へ動いていたら、千葉へ戻さない");
    } finally {
      t.cleanup();
    }
    // 何もしないで待てば、今までどおり現在地から（v437 の本人の指示）
    const geo2 = deferredGeolocation();
    const t2 = mount({ geolocation: geo2 });
    const map2 = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map2);
      t2.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      geo2.resolveAll(YACHIYO);
      await wait(20);
      assertEqual(round(map2.state.center), [YACHIYO.lat, YACHIYO.lng], "何も動かさずに待てば、開いたときは現在地から（今までどおり）");
    } finally {
      t2.cleanup();
    }
  }

  // 5-4. 八千代の現在地・近くの聖地の先頭がユアエルム → 仙台港を選んで詳細 → 戻る：検索・選んだ聖地・地図を保つ
  {
    const t = mount({ geolocation: instantGeolocation(YACHIYO) });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      t.main.querySelector("#seichi-map-locate").click();
      await wait(20);
      // 近くの聖地（現在地から近い順）の先頭はユアエルム（本人の画面で選ばれていた場所）
      t.main.querySelector('[data-seichi-tab="search"]').click();
      t.main.querySelector("#seichi-show-all")?.click(); // すべての聖地の一覧
      t.main.querySelector("#seichi-near-button")?.click();
      await wait(20);
      const firstCard = t.main.querySelector("#seichi-results .seichi-card[data-spot-id]")?.dataset.spotId;
      assertEqual(firstCard, YOURELM, "架空の現在地（八千代）では、近い順の先頭はユアエルム八千代台店");
      // 検索語を入れた状態で地図へ
      const input = t.main.querySelector("#seichi-search-input");
      input.value = "仙台";
      input.dispatchEvent(new Event("input"));
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await renderMapPanelForTest();
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      const before = { center: round(map.state.center), zoom: map.state.zoom, query: getSeichiUiStateForTest().filters.query, sort: getSeichiUiStateForTest().filters.sort };
      t.main.querySelector("#seichi-map-preview-open").click();
      t.spotBack.click();
      await renderMapPanelForTest();
      await wait(20);
      const after = { center: round(map.state.center), zoom: map.state.zoom, query: getSeichiUiStateForTest().filters.query, sort: getSeichiUiStateForTest().filters.sort };
      assertEqual([after, previewId(t.main), map.state.selected], [before, SENDAI_SPOT, SENDAI_SPOT], "戻る：地図の中心・ズーム・検索語・並び・選んだ聖地（仙台港）を保つ");
      assertEqual(previewId(t.main) === YOURELM || map.state.selected === YOURELM, false, "戻ったあと、近い順の先頭（ユアエルム）が選ばれることはない");
      // さらに描き直し（記録の変化など）でも変わらない
      t.store.setWished(SENDAI_SPOT, true);
      await renderMapPanelForTest();
      assertEqual([previewId(t.main), round(map.state.center)], [SENDAI_SPOT, [SENDAI.lat, SENDAI.lng]], "描き直しでも、選んだ聖地と地図の位置は変わらない");
    } finally {
      t.cleanup();
    }
  }

  // 5-5. 新しく開いた場合（ホームから開き直す）は、覚えていた位置・選んだ聖地を使わない
  {
    const t = mount({ geolocation: instantGeolocation(YACHIYO) });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await wait(20);
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      openSpot(SENDAI_SPOT, { from: "seichi" });
      // 詳細からホームへ出て（モードを出る）、ホームから開き直す
      t.navigateForTest("start");
      setMapForTest(null);
      const map2 = fakeMap();
      openSeichi({ returnScreen: "start" });
      setMapForTest(map2);
      t.main.querySelector('[data-seichi-tab="map"]').click();
      await renderMapPanelForTest();
      await wait(20);
      assertEqual([getSeichiUiStateForTest().tab, round(map2.state.center)], ["map", [YACHIYO.lat, YACHIYO.lng]], "新しく開いたとき：今までの初めの表示（開いたときは現在地から）");
    } finally {
      t.cleanup();
    }
  }
}

// ---- 6. 配線（sw.js・tests.html） ----
async function runWiringTests() {
  console.log("--- v471 resume：配線 ---");
  const sw = await (await fetch("sw.js", { cache: "no-store" })).text();
  assertEqual(sw.includes('"./js/seichiPlannerRun.js"'), true, "sw.js の APP_SHELL_FILES に js/seichiPlannerRun.js（オフラインでも再開のカードが動く）");
  const backup = await (await fetch("js/seichiPhotoBackup.js", { cache: "no-store" })).text();
  assertEqual(/BACKUP_VERSION = 1;/.test(backup), true, "バックアップの version は 1 のまま（古い版のアプリが「新しい版で作られた」と断らない）");
}

export async function runSeichiResumeV471Tests() {
  runRunShapeTests();
  await runBackupTests();
  await runResumeCardTests();
  runShareTests();
  await runMapTests();
  await runWiringTests();
}
