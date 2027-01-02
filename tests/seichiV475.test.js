// 【v475 seichi 係】地図の［日本全体］・条件を外したときの地図・プランの複製（2027-01-02 本人の依頼 §3・§4）。記録：C:\EqualLove-ai-lab\v475\seichi\NOTES.md
// §3 条件を外したときは、国内・海外とも見ていた位置と拡大のまま（v474）。広い範囲を見直したいときは、地図の左上の［日本全体］を自分で押す。
//    ［日本全体］は地図だけを動かす（条件・選んだピン・現在地の表示はそのまま）。現在地は取らない。押したあとに遅れて届いた現在地で動かさない。
// §4 E 保存したプランの複製：保存の形は変えず、今の saveRoute で新しい巡礼ルートを1つ足すだけ（元のプランは変わらない）
// 本物の位置情報・地図・保存場所は使わない（にせもの）。架空の現在地は千葉県八千代市あたり（本人の位置ではない）。
import { initSeichiScreen, openSeichi, openPlanner, setMapForTest, renderMapPanelForTest, selectMapSpotForTest, getSeichiUiStateForTest, onMapJapanView, MAP_JAPAN_BUTTON_LABEL, MAP_JAPAN_MESSAGE } from "../js/seichiScreen.js";
import { resetPlannerForTest, planCopyName, PLAN_COPY_SUFFIX } from "../js/seichiPlannerScreen.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import { createSeichiStore, createMemoryStorage, ROUTE_NAME_MAX_LENGTH, ROUTES_MAX, SEICHI_STORAGE_KEY } from "../js/seichiStore.js";
import { PLANNER_RUN_STORAGE_KEY } from "../js/seichiPlannerRun.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { noPhotoElement, artOfCategory } from "../js/seichiArt.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { assertEqual } from "./test-utils.js";

const YACHIYO = { lat: 35.6935, lng: 140.083 }; // 架空の現在地（千葉県八千代市あたり）
const SENDAI = { lat: 38.2753, lng: 140.99 };
const SENDAI_SPOT = "mitsui-outlet-park-sendai-port";
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const text = (element) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
const round = (center) => [Number(center.lat.toFixed(4)), Number(center.lng.toFixed(4))];

// ---- にせものの地図（tests/seichiV474.test.js と同じ形＋［日本全体］の動き） ----
const JAPAN_VIEW = { center: { lat: 34.6167, lng: 133.2597 }, zoom: 4 };
function fakeMap() {
  const calls = [];
  const state = { center: { lat: 36.2, lng: 138.25 }, zoom: 5, selected: null, japanEntries: null };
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
    fitToBounds: () => { calls.push("fitToBounds"); state.center = { lat: 20, lng: 160 }; state.zoom = 3; },
    setWideView: () => calls.push("setWideView"),
    showJapanWide: (entries) => { calls.push("showJapanWide"); state.japanEntries = entries; state.center = { ...JAPAN_VIEW.center }; state.zoom = JAPAN_VIEW.zoom; },
    focusSpot: (id) => { state.selected = id; state.zoom = Math.max(state.zoom, 16); return true; },
    showUserPosition: (position, { center = true, zoom = 12 } = {}) => {
      calls.push(["showUserPosition", center]);
      if (center) { state.center = { lat: position.lat, lng: position.lng }; state.zoom = Math.max(state.zoom, zoom); }
    },
    setViewNow: (center, zoom) => { state.center = { lat: center.lat, lng: center.lng }; state.zoom = zoom; },
    moveTo: (center, zoom) => { state.center = { ...center }; state.zoom = zoom; },
  };
}
const instantGeolocation = (position) => ({ calls: 0, getCurrentPosition(ok) { this.calls += 1; setTimeout(() => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } }), 0); } });
// 返事を自分で出す位置情報（遅れて届く現在地を作る）
function manualGeolocation() {
  const pending = [];
  return {
    calls: 0,
    getCurrentPosition(ok) { this.calls += 1; pending.push(ok); },
    resolve(position) { pending.splice(0).forEach((ok) => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } })); },
  };
}
const recentered = (map, from) => map.calls.slice(from).filter((call) => Array.isArray(call) && call[0] === "showUserPosition" && call[1] === true).length;
const fits = (map, from) => map.calls.slice(from).filter((call) => call === "fitToSpots" || call === "fitToBounds" || call === "setWideView").length;

// 聖地の画面を見えない入れ物に作る（tests/seichiV474.test.js と同じ形）
function mount({ geolocation = instantGeolocation(YACHIYO), permission = "granted", storage = createMemoryStorage() } = {}) {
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
    store: createSeichiStore(storage),
    storage,
    geolocation,
    permissions: { query: async () => ({ state: permission }) },
    navigatorRef: { clipboard: { writeText: async () => {} } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => "2027-01-02",
    now: () => Date.parse("2027-01-02T01:00:00Z"),
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  callbacks.navigate("start"); // 前のテストが残した現在地を忘れる（モードを一度出たのと同じ）
  const search = (value) => {
    const input = main.querySelector("#seichi-search-input");
    input.value = value;
    input.dispatchEvent(new Event("input"));
  };
  const tab = (id) => main.querySelector(`[data-seichi-tab="${id}"]`).click();
  return {
    main, plannerBox, plannerBack, store: callbacks.store, storage, search, tab,
    cleanup: () => {
      callbacks.navigate("start");
      setMapForTest(null);
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function openFresh(t, map) {
  openSeichi({ returnScreen: "start" });
  setMapForTest(map);
  t.tab("map");
  await renderMapPanelForTest();
  await wait(30);
}

// ---- §3-1. ［日本全体］：地図だけ動かす・現在地を取らない・条件を変えない ----
async function runJapanButtonTests() {
  console.log("--- v475 seichi §3：地図の［日本全体］ ---");
  assertEqual([MAP_JAPAN_BUTTON_LABEL.includes("日本の全体を見る"), MAP_JAPAN_BUTTON_LABEL.includes("条件と現在地の表示はそのまま")], [true, true], "ボタンの読み上げの名前：何をするか（日本の全体）と、変えないもの（条件・現在地）");
  // 1. 新しく開く（現在地から）→［日本全体］：日本の全体へ。位置を新しく聞かない。条件は無いまま
  {
    const geo = instantGeolocation(YACHIYO);
    const t = mount({ geolocation: geo });
    const map = fakeMap();
    try {
      await openFresh(t, map);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "前提：新しく開いた地図は現在地から（v437 のまま）");
      const callsBefore = geo.calls;
      const from = map.calls.length;
      assertEqual(onMapJapanView(), true, "［日本全体］を押した");
      const entries = map.state.japanEntries ?? [];
      assertEqual(
        [map.calls.slice(from).filter((call) => call === "showJapanWide").length, round(map.state.center), map.state.zoom, geo.calls - callsBefore, recentered(map, from)],
        [1, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng], JAPAN_VIEW.zoom, 0, 0],
        "日本の全体へ動く・現在地は新しく取らない（位置の確認が出ない）・現在地へ戻さない"
      );
      assertEqual([entries.length > 0, entries.every((entry) => !entry.overseas && entry.located)], [true, true], "日本の全体＝国内のピンのある場所の範囲（海外・位置の分からない場所は入れない）");
      // 描き直しても（ピンを押す・タブを行き来する）日本の全体のまま
      const from2 = map.calls.length;
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([fits(map, from2), recentered(map, from2), round(map.state.center)], [0, 0, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng]], "押したあとに描き直しても、日本の全体のまま（合わせ直さない）");
    } finally {
      t.cleanup();
    }
  }
  // 2. 「仙台」で絞った地図 →［日本全体］：条件（検索語・帯）はそのまま、地図だけ日本の全体。範囲は絞った結果ではなく全国
  {
    const t = mount();
    const map = fakeMap();
    try {
      await openFresh(t, map);
      t.tab("search");
      t.search("仙台");
      t.tab("map");
      await renderMapPanelForTest();
      map.moveTo(SENDAI, 12);
      selectMapSpotForTest(SENDAI_SPOT);
      const bannerBefore = text(t.main.querySelector('[data-filter-banner="map"]'));
      const from = map.calls.length;
      onMapJapanView();
      await renderMapPanelForTest();
      await wait(30);
      const ui = getSeichiUiStateForTest();
      const entries = map.state.japanEntries ?? [];
      assertEqual(
        [ui.filters.query, text(t.main.querySelector('[data-filter-banner="map"]')) === bannerBefore, map.state.selected, fits(map, from), recentered(map, from), round(map.state.center)],
        ["仙台", true, SENDAI_SPOT, 0, 0, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng]],
        "絞り込み中に押した：検索語・絞り込みの帯・選んだピンはそのまま、地図だけ日本の全体"
      );
      assertEqual(entries.length > 100, true, `範囲は絞った結果（仙台）ではなく、全国の国内の場所（${entries.length}か所）`);
      // そのあと［条件を解除］：v474 の決まりどおり、今見ている日本の全体のまま
      const from2 = map.calls.length;
      t.main.querySelector("#seichi-map-clear-filters").click();
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([fits(map, from2), recentered(map, from2), round(map.state.center), getSeichiUiStateForTest().filters.query], [0, 0, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng], ""], "そのあと［条件を解除］：日本の全体のまま（条件は外れる）");
    } finally {
      t.cleanup();
    }
  }
  // 3. 開いたときの現在地が遅れて届く：届く前に［日本全体］を押したら、届いても現在地へ動かさない（印だけ）
  {
    const geo = manualGeolocation();
    const t = mount({ geolocation: geo });
    const map = fakeMap();
    try {
      await openFresh(t, map);
      assertEqual(geo.calls, 1, "前提：開いたときに現在地を1回だけ聞いている（返事はまだ）");
      onMapJapanView();
      const from = map.calls.length;
      geo.resolve(YACHIYO);
      await wait(30);
      const marks = map.calls.slice(from).filter((call) => Array.isArray(call) && call[0] === "showUserPosition");
      assertEqual([recentered(map, from), marks.length, round(map.state.center)], [0, 1, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng]], "押したあとに届いた現在地：地図は日本の全体のまま（現在地の印だけ出す）");
    } finally {
      t.cleanup();
    }
  }
  // 4. ［現在地を表示］を押して待っている間に［日本全体］：届いても動かさない。そのあと、もう一度［現在地を表示］なら現在地へ
  {
    const geo = manualGeolocation();
    const t = mount({ geolocation: geo, permission: "denied" });
    const map = fakeMap();
    try {
      await openFresh(t, map); // 許可が無い：開いたときは日本（現在地を聞かない）
      assertEqual(geo.calls, 0, "前提：許可が無いので、開いたときは現在地を聞かない");
      t.main.querySelector("#seichi-map-locate").click();
      await wait(0);
      onMapJapanView();
      const from = map.calls.length;
      geo.resolve(YACHIYO);
      await wait(30);
      assertEqual([recentered(map, from), round(map.state.center)], [0, [JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng]], "［現在地を表示］の返事を待つ間に［日本全体］：届いても日本の全体のまま");
      t.main.querySelector("#seichi-map-locate").click();
      await wait(0);
      geo.resolve(YACHIYO);
      await wait(30);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "そのあと［現在地を表示］を押せば、今までどおり現在地へ");
    } finally {
      t.cleanup();
    }
  }
  // 5. 地図の上の文：出ていたら今の表示に合う文に差し替える。出ていなければ出さない（地図が下へずれないように）
  {
    const t = mount({ permission: "denied", geolocation: { calls: 0, getCurrentPosition() { this.calls += 1; } } });
    const map = fakeMap();
    try {
      await openFresh(t, map);
      const message = t.main.querySelector("#seichi-map-locate-message");
      assertEqual(message.hidden, true, "前提：地図の上の文は出ていない");
      onMapJapanView();
      assertEqual([message.hidden, message.textContent], [true, ""], "文が出ていないとき：押しても出さない（地図の位置がずれない）");
      message.hidden = false;
      message.textContent = "現在地の周りを表示しています（位置は保存しません）。";
      onMapJapanView();
      assertEqual([message.hidden, message.textContent], [false, MAP_JAPAN_MESSAGE], "「現在地の周りを表示しています」が出ていたとき：「日本の全体を表示しています」に差し替える（行の数は同じ）");
    } finally {
      t.cleanup();
    }
  }
  // 6. 地図が無い（読めない・まだ作っていない）ときは何もしない
  {
    const t = mount();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(null);
      assertEqual(onMapJapanView(), false, "地図が無いとき：何もしない（例外を出さない）");
    } finally {
      t.cleanup();
    }
  }
}

// ---- §3-2. 海外 →［すべて］も位置を保つ（v474 の決まりの確かめ直し）→ そのあと［日本全体］ ----
async function runOverseasKeepTests() {
  console.log("--- v475 seichi §3：海外 →［すべて］も位置を保つ ---");
  const t = mount();
  const map = fakeMap();
  try {
    await openFresh(t, map);
    const overseas = t.main.querySelector('#seichi-scope-map [data-scope="overseas"]');
    if (!overseas) {
      assertEqual(true, true, "（海外の場所が無いデータ：海外の場面は流さない）");
      return;
    }
    overseas.click();
    await renderMapPanelForTest();
    map.moveTo({ lat: 37.5665, lng: 126.978 }, 11); // ソウルのあたりを見ている
    let from = map.calls.length;
    t.main.querySelector('#seichi-scope-map [data-scope="all"]').click();
    await renderMapPanelForTest();
    await wait(30);
    assertEqual([fits(map, from), recentered(map, from), round(map.state.center), map.state.zoom, getSeichiUiStateForTest().filters.scope ?? "all"], [0, 0, [37.5665, 126.978], 11, "all"], "海外 →［すべて］：見ていた海外の位置・ズームのまま（日本へ戻さない）");
    from = map.calls.length;
    onMapJapanView();
    assertEqual([round(map.state.center), getSeichiUiStateForTest().filters.scope ?? "all"], [[JAPAN_VIEW.center.lat, JAPAN_VIEW.center.lng], "all"], "そのあと［日本全体］：日本の全体へ（［すべて］のまま）");
    // 国内 → ［すべて］も同じ
    t.main.querySelector('#seichi-scope-map [data-scope="domestic"]')?.click();
    await renderMapPanelForTest();
    map.moveTo(SENDAI, 10);
    from = map.calls.length;
    t.main.querySelector('#seichi-scope-map [data-scope="all"]').click();
    await renderMapPanelForTest();
    await wait(30);
    assertEqual([fits(map, from), round(map.state.center), map.state.zoom], [0, [SENDAI.lat, SENDAI.lng], 10], "国内 →［すべて］：見ていた位置・ズームのまま");
  } finally {
    t.cleanup();
  }
}

// ---- §3-3. 読めないときの文字（カードの印）：おすすめ1つを入れた。ほかの候補は NOTES の表 ----
function runWordingTests() {
  console.log("--- v475 seichi §3：関連動画の画像が読めないときの文字 ---");
  const fallback = artOfCategory("cafe");
  const box = noPhotoElement(fallback, "card", { reason: "video-unavailable" });
  const phrases = [...box.querySelectorAll(".seichi-nophoto-phrase")].map((element) => element.textContent);
  assertEqual([text(box), phrases, box.dataset.visual, box.querySelectorAll("img").length], ["画像を読み込めません", ["画像を", "読み込めません"], "video-unavailable", 0], "関連動画の画像が読めない：「画像を読み込めません」（句の切れ目で折り返す。画像は使わない）");
  const others = ["none", "unavailable"].map((reason) => text(noPhotoElement(fallback, "card", { reason })));
  assertEqual(others, ["写真なし", "写真を読み込めません"], "ほかの2つ：写真なし（変えていない）・写真を読み込めません（v475b で揃えた）");
}

// ---- §4 E. 保存したプランの複製 ----
const planOf = (ids) => sanitizePlan({ v: 1, order: ids, mode: "transit", budgetMinutes: 240, stays: { [ids[0]]: 30 }, start: { type: "none" }, end: { type: "last" }, conditions: { area: { type: "near", spotId: ids[0], radiusKm: 2 } }, template: "live-before" }, { spotIds: ids });
const SPOT_IDS = SEICHI_SPOTS.filter((spot) => Number.isFinite(spot.lat) && spot.visit !== "no-visit" && !spot.country).slice(0, 3).map((spot) => spot.spotId);

async function runDuplicateTests() {
  console.log("--- v475 seichi §4 E：保存したプランの複製 ---");
  assertEqual([planCopyName("渋谷ライブ前"), planCopyName(""), [...planCopyName("あ".repeat(60))].length, planCopyName("あ".repeat(60)).endsWith(PLAN_COPY_SUFFIX)], ["渋谷ライブ前（コピー）", "巡礼プラン（コピー）", ROUTE_NAME_MAX_LENGTH, true], "複製の名前：「（コピー）」を付ける。長い名前は上限（40字）に収める");
  // 1. 保存したプランを開いて［別のプランとして保存］→ ルートが1つ増える。元のプランは名前・場所・条件とも変わらない
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "ライブ前のプラン", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      const originalJson = JSON.stringify(t.store.getRoute(original.routeId));
      const runBefore = t.storage.getItem(PLANNER_RUN_STORAGE_KEY);
      openSeichi({ returnScreen: "start" });
      openPlanner({ routeId: original.routeId });
      const button = t.plannerBox.querySelector("#planner-duplicate");
      assertEqual([Boolean(button), text(button)], [true, "別のプランとして保存（複製）"], "保存したプランの画面に［別のプランとして保存（複製）］");
      button.click();
      const routes = t.store.routes();
      const copy = routes.find((route) => route.routeId !== original.routeId);
      assertEqual([routes.length, copy?.name, JSON.stringify(copy?.spotIds), JSON.stringify(t.store.getRoute(original.routeId)) === originalJson], [2, "ライブ前のプラン（コピー）", JSON.stringify(SPOT_IDS), true], "複製：ルートが1つ増え、元のプランは変わらない");
      assertEqual([copy?.plan?.mode, copy?.plan?.budgetMinutes, copy?.plan?.template, copy?.plan?.conditions?.area?.spotId, copy?.plan?.stays?.[SPOT_IDS[0]]], ["transit", 240, "live-before", SPOT_IDS[0], 30], "複製にも、手段・使える時間・ひな形・エリア・滞在が入る");
      assertEqual([text(t.plannerBox.querySelector("#planner-save-message")).includes("元のプラン「ライブ前のプラン」はそのまま"), t.storage.getItem(PLANNER_RUN_STORAGE_KEY) === runBefore], [true, true], "保存の文で元のプランが残ることを伝える・巡礼の進み具合は写さない");
      // 2. 複製を直して［保存］：複製だけが変わる（元のプランはそのまま）
      t.plannerBox.querySelector(".planner-stop .planner-icon-button--danger")?.click();
      t.plannerBox.querySelector("#planner-save").click();
      assertEqual([t.store.getRoute(copy.routeId).spotIds.length, JSON.stringify(t.store.getRoute(original.routeId)) === originalJson], [SPOT_IDS.length - 1, true], "複製の方を直して保存：複製だけが変わり、元のプランはそのまま");
      // 3. 端末から読み直しても2つとも残る（保存の形は今までと同じ）
      const reloaded = createSeichiStore(t.storage);
      assertEqual([reloaded.routes().length, reloaded.routes().every((route) => route.plan && sanitizePlan(route.plan, { spotIds: route.spotIds }))], [2, true], "端末から読み直しても2つとも残る（今の形のまま読める）");
      const raw = JSON.parse(t.storage.getItem(SEICHI_STORAGE_KEY));
      assertEqual(Object.keys(raw).sort().join(","), Object.keys(JSON.parse(JSON.stringify(createSeichiStore(createMemoryStorage()).snapshot()))).sort().join(","), "保存の箱の項目は増えていない（形を変えていない）");
    } finally {
      t.cleanup();
      resetPlannerForTest();
    }
  }
  // 4. ルートの数が上限（50）のとき：複製しない・文で伝える
  {
    const t = mount();
    try {
      for (let i = 0; i < ROUTES_MAX; i += 1) t.store.saveRoute({ name: `ルート${i}`, spotIds: SPOT_IDS.slice(0, 1) });
      const target = t.store.routes()[0];
      t.store.saveRoute({ routeId: target.routeId, name: target.name, spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      openSeichi({ returnScreen: "start" });
      openPlanner({ routeId: target.routeId });
      t.plannerBox.querySelector("#planner-duplicate").click();
      assertEqual([t.store.routes().length, text(t.plannerBox.querySelector("#planner-save-message")).includes("複製できませんでした")], [ROUTES_MAX, true], "上限（50）のとき：増やさず「複製できませんでした」");
    } finally {
      t.cleanup();
      resetPlannerForTest();
    }
  }
  // 5. まだ保存していない（作ったばかりの）プランには出さない（［保存］と同じになるため）
  {
    const t = mount();
    try {
      openSeichi({ returnScreen: "start" });
      openPlanner({ view: "form" });
      t.plannerBox.querySelector("#planner-make")?.click();
      await wait(0);
      const onResult = Boolean(t.plannerBox.querySelector("#planner-save"));
      assertEqual([onResult, Boolean(t.plannerBox.querySelector("#planner-duplicate"))], [true, false], "保存前のプラン：［別のプランとして保存］は出さない（［保存］だけ）");
    } finally {
      t.cleanup();
      resetPlannerForTest();
    }
  }
}

// ---- つなぎ込み（地図の部品・登録） ----
async function runWiringTests() {
  console.log("--- v475 seichi：つなぎ込み ---");
  const source = async (path) => (await fetch(path, { cache: "no-store" })).text();
  const [mapJs, screenJs, css, html] = await Promise.all([source("./js/seichiMap.js"), source("./js/seichiScreen.js"), source("./css/seichi.css"), source("./tests.html")]);
  assertEqual(
    [mapJs.includes('position: "topleft"'), mapJs.includes("disableClickPropagation(wrap)"), screenJs.includes('addCornerButton?.({ id: "seichi-map-japan"'), /\.seichi-map-corner-button \{[^}]*min-height: 44px/.test(css), html.includes("runSeichiV475Tests")],
    [true, true, true, true, true],
    "［日本全体］は地図の左上（［＋］［−］の下）・押しても地図の操作にしない・押せる高さ 44px・tests.html に登録"
  );
}

export async function runSeichiV475Tests() {
  await runJapanButtonTests();
  await runOverseasKeepTests();
  runWordingTests();
  await runDuplicateTests();
  await runWiringTests();
}
