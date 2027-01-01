// 【v473 back】地図と「戻る」（本人の依頼 2026-12-31 §8）のテスト。記録：C:\EqualLove-ai-lab\v473\back\NOTES.md
//   1. 聖地の地図：「開いたときは現在地から」（v437）は、ホームなどから新しく開いて最初に地図を出したときだけ。
//      別の地域（仙台）を調べたあとに検索語・絞り込みを外しても、現在地（千葉）へ戻さない。現在地へは［現在地を表示］で動く
//   2. 巡礼アルバム → 写真1枚 → ［戻る］：アルバムの同じ写真が同じ高さ（前はいちばん上から）
//   3. フォトスタジオの写真を大きく見る重ね表示を閉じたら、後ろの画面の固定（js/scrollLock.js）をすぐ外す
//      （前は次の画面へ進んだあとで外れ、作品のページがアルバムで見ていた位置＝一番下から開いた）
//   4. つなぎ込み（タイムアタックの記録の戻る・tests.html）
// 本物の位置情報・地図・IndexedDB は使わない（にせものの位置情報・地図・メモリーの写真の保存場所）。架空の現在地は千葉県八千代市あたり（本人の位置ではない）
import { initSeichiScreen, openSeichi, setMapForTest, renderMapPanelForTest, selectMapSpotForTest } from "../js/seichiScreen.js";
import { initSeichiPhotoScreen, openSeichiPhoto, goBackInSeichiPhoto, getSeichiPhotoUiStateForTest } from "../js/seichiPhotoScreen.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { closeWorkViewer } from "../js/photoStudioAlbum.js";
import { syncScrollLockState } from "../js/scrollLock.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { assertEqual } from "./test-utils.js";

const YACHIYO = { lat: 35.6935, lng: 140.083 }; // 架空の現在地（千葉県八千代市あたり）
const SENDAI = { lat: 38.2753, lng: 140.99 };
const SENDAI_SPOT = "mitsui-outlet-park-sendai-port";
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}
async function source(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

// ---- にせものの地図・位置情報（tests/seichiResumeV471.test.js と同じ形） ----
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
    moveTo: (center, zoom) => { state.center = { ...center }; state.zoom = zoom; },
  };
}
const instantGeolocation = (position) => ({ calls: 0, getCurrentPosition(ok) { this.calls += 1; setTimeout(() => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } }), 0); } });
const recentered = (map, from) => map.calls.slice(from).filter((call) => Array.isArray(call) && call[0] === "showUserPosition" && call[1] === true).length;
const round = (center) => [Number(center.lat.toFixed(4)), Number(center.lng.toFixed(4))];

function mountSeichi({ geolocation = instantGeolocation(YACHIYO) } = {}) {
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
  const storage = createMemoryStorage();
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
    permissions: { query: async () => ({ state: "granted" }) },
    navigatorRef: { clipboard: { writeText: async () => {} } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => "2027-01-01",
    now: () => Date.parse("2027-01-01T01:00:00Z"),
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  callbacks.navigate("start"); // 前のテストが残した現在地を忘れる（モードを一度出たのと同じ）
  const search = (text) => {
    const input = main.querySelector("#seichi-search-input");
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  const tab = (id) => main.querySelector(`[data-seichi-tab="${id}"]`).click();
  return {
    main, spotBack, search, tab,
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

// ---- 1. 聖地の地図 ----
async function runMapTests() {
  console.log("--- v473 back：聖地の地図（現在地へ動かすのは、新しく開いたときと［現在地を表示］だけ） ---");

  // 1-1. 新しく開いて待つ → 現在地から（v437 の本人の指示を残す）→ 仙台を検索して地図 → 検索語を消して地図：千葉へ戻さない
  {
    const t = mountSeichi();
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "ホームから新しく開いた地図は、今までどおり現在地から（v437）");
      t.tab("search");
      t.search("仙台");
      t.tab("map");
      await renderMapPanelForTest();
      map.moveTo(SENDAI, 12); // 仙台のまわりを見ている
      t.tab("search");
      t.search("");
      const from = map.calls.length;
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      assertEqual(recentered(map, from), 0, "仙台を調べたあとに検索語を消しても、現在地（千葉）へ動かさない（前は、取ってあった現在地へすぐ動かした）");
      // 【v474 seichi 本人の依頼 §8】v473 では「条件なしの初めの表示（日本の全体）」にしていた。本人の答え：条件を外しても日本の全体・現在地へ戻さず、最後に見ていた位置のまま
      assertEqual([map.calls.slice(from).includes("fitToSpots"), round(map.state.center), map.state.zoom], [false, [SENDAI.lat, SENDAI.lng], 12], "検索語を消したときは、最後に見ていた地図（仙台・ズーム 12）のまま（v474。v473 は日本の全体）");
      assertEqual(map.calls.slice(from).some((call) => Array.isArray(call) && call[0] === "showUserPosition" && call[1] === false), true, "現在地の印は出す（地図は動かさない）");
    } finally {
      t.cleanup();
    }
  }

  // 1-2. ［現在地を表示］のあとに都道府県などで絞り込み → 外す：動かさない。もう一度［現在地を表示］を押せば動く
  {
    const t = mountSeichi();
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      t.main.querySelector("#seichi-map-locate").click();
      await wait(20);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "［現在地を表示］で現在地へ");
      t.tab("search");
      t.search("仙台港");
      t.tab("map");
      await renderMapPanelForTest();
      selectMapSpotForTest(SENDAI_SPOT);
      map.moveTo(SENDAI, 14);
      t.tab("search");
      t.search("");
      const from = map.calls.length;
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      assertEqual(recentered(map, from), 0, "［現在地を表示］のあとでも、別の地域を調べてから条件を外したときは現在地へ戻さない");
      t.main.querySelector("#seichi-map-locate").click();
      await wait(20);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "もう一度［現在地を表示］を押せば現在地へ動く（利用者の操作を優先）");
    } finally {
      t.cleanup();
    }
  }

  // 1-3. 最初に条件付きで地図を出した（「仙台」で探してから地図）→ 条件を外す：開いたときの現在地は使わない（その開き方の最初の地図は条件付きだった）
  {
    const geo = instantGeolocation(YACHIYO);
    const t = mountSeichi({ geolocation: geo });
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.search("仙台");
      t.tab("map");
      await renderMapPanelForTest();
      t.tab("search");
      t.search("");
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      assertEqual([geo.calls, recentered(map, 0)], [0, 0], "条件付きで開いた地図から条件を外しても、現在地を聞かない・動かさない");
      // モードを出て、ホームから開き直す → 新しく開いたので、現在地から
      t.navigateForTest("start");
      setMapForTest(null);
      const map2 = fakeMap();
      openSeichi({ returnScreen: "start" });
      setMapForTest(map2);
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      assertEqual([geo.calls, round(map2.state.center)], [1, [YACHIYO.lat, YACHIYO.lng]], "モードを出てホームから開き直したら、また「開いたときは現在地から」");
    } finally {
      t.cleanup();
    }
  }

  // 1-4. 詳細から戻る：地図の中心・ズーム・選んだ聖地を保つ（v470・v471 の動きを壊していない）
  {
    const t = mountSeichi();
    const map = fakeMap();
    try {
      openSeichi({ returnScreen: "start" });
      setMapForTest(map);
      t.tab("map");
      await renderMapPanelForTest();
      await wait(20);
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      const from = map.calls.length;
      t.main.querySelector("#seichi-map-preview-open").click();
      t.spotBack.click();
      await renderMapPanelForTest();
      await wait(20);
      assertEqual([recentered(map, from), round(map.state.center), map.state.zoom, map.state.selected], [0, [SENDAI.lat, SENDAI.lng], 13, SENDAI_SPOT], "詳細から戻る：仙台のまま・ズームのまま・仙台港を選んだまま（現在地へ動かさない）");
    } finally {
      t.cleanup();
    }
  }
}

// ---- 2. 巡礼アルバム → 写真1枚 → 戻る ----
async function makeImage(width, height, hue) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = `hsl(${hue}, 60%, 60%)`;
  context.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.7));
}

async function runSeichiAlbumTests() {
  console.log("--- v473 back：巡礼アルバム → 写真1枚 → ［戻る］で同じ位置 ---");
  // 画面に見える形で置く（位置を測るため）。下に長い余白を足して、ページを動かせるようにする
  const root = document.createElement("div");
  const title = document.createElement("h2");
  const content = document.createElement("div");
  const backButton = document.createElement("button");
  const spacer = document.createElement("div");
  spacer.style.height = "2400px";
  root.append(title, content, backButton, spacer);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const previousY = window.scrollY;
  const listeners = [];
  const photoStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  let time = Date.parse("2026-12-01T00:00:00Z");
  const ctx = {
    elements: { content, title, backButton },
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => ({ spotId, name: `試験の場所 ${spotId}`, works: [], memberNames: [] }),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore: createSeichiStore(createMemoryStorage()),
    photoStore,
    navigatorRef: { storage: { estimate: async () => ({ usage: 1024, quota: 1024 * 1024 }) } },
  };
  try {
    for (let i = 0; i < 24; i += 1) {
      const blob = await makeImage(320, 240, i * 15);
      const thumb = await makeImage(160, 120, i * 15);
      time += 60000;
      await photoStore.add({ spotId: `spot-${i % 3}`, date: `2026-11-${String(1 + i).padStart(2, "0")}`, memo: "" }, { blob, thumb, width: 320, height: 240, thumbWidth: 160, thumbHeight: 120 });
    }
    document.body.dataset.screen = "seichi";
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("album", {}, { from: "seichi" });
    await waitFor(() => content.querySelectorAll("[data-photo-id]").length === 24);
    const thumbs = [...content.querySelectorAll("[data-photo-id]")];
    assertEqual(thumbs.length, 24, "巡礼アルバムに 24 枚（メモリーの保存場所）");
    const target = thumbs[15];
    // その写真が画面の上から 120px に来るように動かす
    window.scrollTo(0, Math.max(0, window.scrollY + target.getBoundingClientRect().top - 120));
    await wait(30);
    const before = { id: target.dataset.photoId, top: Math.round(target.getBoundingClientRect().top), y: Math.round(window.scrollY) };
    target.click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "viewer");
    assertEqual([getSeichiPhotoUiStateForTest().mode, Math.round(window.scrollY) <= 1], ["viewer", true], "写真1枚は一番上から開く（今までどおり）");
    goBackInSeichiPhoto();
    const found = await waitFor(() => {
      const node = [...content.querySelectorAll("[data-photo-id]")].find((item) => item.dataset.photoId === before.id);
      return node && Math.abs(node.getBoundingClientRect().top - before.top) <= 2;
    });
    assertEqual([getSeichiPhotoUiStateForTest().mode, before.y > 0, found], ["album", true, true], "［戻る］：アルバムの同じ写真が同じ高さ（前はいちばん上から出ていた）");
    // アルバムを新しく開くと、一番上から（戻る以外では前の位置を使わない）
    openSeichiPhoto("album", {}, { from: "seichi" });
    await waitFor(() => content.querySelectorAll("[data-photo-id]").length === 24);
    await wait(50);
    assertEqual(Math.round(window.scrollY) <= 1, true, "アルバムを新しく開いたときは一番上から");
  } finally {
    ctx.navigate("start");
    root.remove();
    window.scrollTo(0, previousY);
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

// ---- 3. 写真を大きく見る重ね表示を閉じたら、すぐに後ろの画面の固定を外す ----
async function runViewerLockTests() {
  console.log("--- v473 back：写真を大きく見る重ね表示を閉じたら、後ろの画面の固定をすぐ外す ---");
  const previousY = window.scrollY;
  const spacer = document.createElement("div");
  spacer.style.height = "3000px";
  document.body.append(spacer);
  try {
    window.scrollTo(0, 900);
    const y = Math.round(window.scrollY);
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay ps-viewer";
    overlay.id = "ps-viewer";
    document.body.append(overlay);
    syncScrollLockState(); // アプリでは body の子の変化を見る仕組みが呼ぶ（ここでは直接）
    assertEqual(document.body.style.position, "fixed", "重ね表示を開いている間は、後ろの画面を止める（js/scrollLock.js）");
    closeWorkViewer();
    // 次の仕組み（MutationObserver）の番を待たずに外れていること（このあとすぐ次の画面を一番上から開くため）
    const released = [document.body.style.position, Math.round(window.scrollY)];
    window.scrollTo(0, 0); // 次の画面へ進んで一番上へ（push の動き）
    await wait(30); // MutationObserver の番が来ても、位置を戻し直さない
    assertEqual([...released, Math.round(window.scrollY)], ["", y, 0], "閉じたらすぐ固定を外して元の位置へ。そのあと次の画面で一番上へ動かしても、あとから戻し直さない");
  } finally {
    document.getElementById("ps-viewer")?.remove();
    syncScrollLockState();
    spacer.remove();
    window.scrollTo(0, previousY);
  }
}

// ---- 4. つなぎ込み ----
async function runWiringTests() {
  console.log("--- v473 back：つなぎ込み ---");
  const main = await source("js/main.js");
  assertEqual(/showScreen\("timeAttackHistory"\);[\s\S]{0,600}const targetY = timeAttackHistoryListScrollY;\n  window\.scrollTo\(0, targetY\);[\s\S]{0,300}requestAnimationFrame/.test(main), true, "タイムアタックの記録：詳細から戻ったら一覧の元の位置へ（次の描画のあとにもう一度合わせる）");
  assertEqual(/renderTimeAttackHistoryScreen\(\);\n  navigateWithScrollMemory\("timeAttackHistory"\);\n  window\.scrollTo\(0, 0\);/.test(main), true, "タイムアタックの記録の一覧は、設定の画面から開くときは今までどおり一番上から");
  const seichi = await source("js/seichiScreen.js");
  assertEqual(/if \(freshOpen && fitted\?\.mode === "domestic" && !filtersAreActive\(\)\) ui\.mapStartPromise = startMapFromCurrentLocation\(\);/.test(seichi), true, "聖地の地図：開いたときの現在地は、新しく開いたときだけ");
  const tests = await source("tests.html");
  assertEqual(tests.includes("runBackNavigationV473Tests"), true, "tests.html に登録");
}

export async function runBackNavigationV473Tests() {
  await runMapTests();
  await runSeichiAlbumTests();
  await runViewerLockTests();
  await runWiringTests();
}
