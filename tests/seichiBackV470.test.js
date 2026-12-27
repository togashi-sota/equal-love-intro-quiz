// 【v470 係G1】聖地巡礼：詳細から［戻る］で、地図と状態を元に戻す（2026-12-28 本人の依頼）
// 本人の iPhone で起きたこと：千葉で地図を開く → 地図を仙台へ動かす → 三井アウトレットパーク仙台港のピン → 詳しく見る → 戻る →
//   地図が千葉の現在地の周りへ戻った。原因：［現在地を表示］・近くの聖地などで現在地（ui.origin）を取ったあとは、地図を描き直すたびに
//   現在地へ動かしていた（renderMapPanel の showUserPosition の center の初めの値が true）。
// ここでは本物の地図（Leaflet）は読み込まず、にせものの地図（中心・ズームと呼ばれた動きを記録する）で確かめる。現在地は架空（千葉・津田沼あたり）
import {
  initSeichiScreen,
  openSeichi,
  openSpot,
  setMapForTest,
  selectMapSpotForTest,
  renderMapPanelForTest,
  getSeichiBackStateForTest,
  getSeichiUiStateForTest,
  selectMapClusterForTest,
} from "../js/seichiScreen.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { assertEqual } from "./test-utils.js";

const CHIBA = { lat: 35.69, lng: 140.02 }; // 架空の現在地
const SENDAI_SPOT = "mitsui-outlet-park-sendai-port"; // 三井アウトレットパーク 仙台港（データの spotId）
const SENDAI = { lat: 38.2753, lng: 140.99 };
const OTHER_SPOT = "yourelm-yachiyodai"; // ユアエルム八千代台店（本人の画面で、戻ったあとに選ばれていた場所）
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

// にせものの地図：中心・ズームを持ち、呼ばれた動きを記録する
function fakeMap() {
  const calls = [];
  const state = { center: { lat: 36.2, lng: 138.25 }, zoom: 5, selected: null, userCenter: null };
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
    focusSpot: (id) => { calls.push(["focusSpot", id]); state.selected = id; state.zoom = Math.max(state.zoom, 16); return true; },
    showUserPosition: (position, { center = true, zoom = 12 } = {}) => {
      calls.push(["showUserPosition", center]);
      if (center) { state.center = { lat: position.lat, lng: position.lng }; state.zoom = Math.max(state.zoom, zoom); }
    },
    setViewNow: (center, zoom) => { calls.push("setViewNow"); state.center = { lat: center.lat, lng: center.lng }; state.zoom = zoom; },
    // 利用者が地図を指で動かしたのと同じ（プログラムからの移動）
    moveTo: (center, zoom) => { state.center = { ...center }; state.zoom = zoom; },
  };
}

// 呼ばれたら覚えておき、テストが好きなときに答える位置情報（現在地の取得が遅れて完了する形）
function deferredGeolocation() {
  const pending = [];
  return {
    pending,
    getCurrentPosition: (ok) => { pending.push(ok); },
    resolveAll: (position) => pending.splice(0).forEach((ok) => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } })),
  };
}
const instantGeolocation = (position) => ({ getCurrentPosition: (ok) => setTimeout(() => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } }), 0) });
const granted = { query: async () => ({ state: "granted" }) };

function setupScreen({ geolocation }) {
  const root = document.createElement("div");
  root.hidden = true;
  const main = document.createElement("div");
  main.className = "seichi-content";
  const spotBox = document.createElement("div");
  const routeBox = document.createElement("div");
  const back = document.createElement("button");
  const spotBack = document.createElement("button");
  root.append(main, spotBox, routeBox, back, spotBack);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const written = [];
  const inner = createMemoryStorage();
  const storage = { ...inner, setItem: (key, value) => { written.push(`${key}=${value}`); inner.setItem(key, value); } };
  const storeInner = createMemoryStorage();
  const storeStorage = { ...storeInner, setItem: (key, value) => { written.push(`${key}=${value}`); storeInner.setItem(key, value); } };
  const screens = [];
  const callbacks = {
    navigate: (name) => {
      screens.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: createSeichiStore(storeStorage),
    storage,
    mapsEnabled: false,
    guideEnabled: false,
    geolocation,
    permissions: granted,
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack }, callbacks);
  // 前のテストが残した現在地（ui.origin など）を忘れる（モードを一度出たのと同じ。全体のテストは1つのページで続けて流すため）
  callbacks.navigate("start");
  return {
    main,
    spotBox,
    spotBack,
    callbacks,
    screens,
    writtenText: () => written.join("|"),
    cleanup: () => {
      callbacks.navigate("start"); // モードを出る（現在地・覚えた地図の位置を忘れる。次のテストに残さない）
      setMapForTest(null);
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

const round = (center) => [Number(center.lat.toFixed(4)), Number(center.lng.toFixed(4))];
const previewId = (main) => main.querySelector("#seichi-map-selected .seichi-map-preview")?.dataset.spotId ?? null;

// 地図のタブを開いて、にせものの地図を置き、最初の表示（日本 → 現在地）まで進める
async function openMapTab(screen, map) {
  openSeichi({ returnScreen: "start" });
  setMapForTest(map);
  screen.main.querySelector('[data-seichi-tab="map"]').click();
  await wait(20);
}

export async function runSeichiBackV470Tests() {
  console.log("--- v470 係G1：聖地の詳細から［戻る］で地図と状態を元に戻す ---");

  // 1. 本人の不具合の流れ：［現在地を表示］のあと、仙台へ動かす → ピン → 詳しく見る → 戻る
  {
    const screen = setupScreen({ geolocation: instantGeolocation(CHIBA) });
    const map = fakeMap();
    try {
      await openMapTab(screen, map);
      assertEqual(round(map.state.center), [35.69, 140.02], "新しく開いた地図（条件なし）は現在地から（v437 の本人の指示。依頼の B）");
      screen.main.querySelector("#seichi-map-locate").click();
      await wait(20);
      assertEqual(round(map.state.center), [35.69, 140.02], "［現在地を表示］を押すと現在地へ（依頼の D）");
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      assertEqual(previewId(screen.main), SENDAI_SPOT, "仙台港のピンを押すと、下に仙台港が出る");
      const callsBefore = map.calls.length;
      screen.main.querySelector("#seichi-map-preview-open").click();
      assertEqual([document.body.dataset.screen, getSeichiBackStateForTest().spotMapView], ["seichiSpot", { lat: SENDAI.lat, lng: SENDAI.lng, zoom: 13 }], "［詳しく見る］：詳細へ。直前の地図の中心・ズームを覚える（メモリーだけ）");
      screen.spotBack.click();
      await renderMapPanelForTest();
      await wait(20);
      const recentered = map.calls.slice(callsBefore).filter((call) => Array.isArray(call) && call[0] === "showUserPosition" && call[1] === true).length;
      assertEqual([document.body.dataset.screen, round(map.state.center), map.state.zoom, previewId(screen.main), map.state.selected, recentered], ["seichi", [38.2753, 140.99], 13, SENDAI_SPOT, SENDAI_SPOT, 0], "［戻る］：地図は仙台のまま（中心・ズーム）・選んだピンとカードも仙台港のまま・現在地へ動かさない（不具合の直し）");
      assertEqual(previewId(screen.main) === OTHER_SPOT, false, "戻ったあと、別の場所（現在地の近くのユアエルム八千代台店）が選ばれていない");

      // 描き直し（［行きたい］を押した・写真の機能が変わったなど）でも現在地へ動かさない
      screen.main.querySelector("#seichi-map-selected .seichi-map-preview button[aria-pressed], #seichi-map-selected .seichi-map-preview .seichi-wish-button")?.click();
      await renderMapPanelForTest();
      assertEqual(round(map.state.center), [38.2753, 140.99], "地図の画面の描き直し（記録の変化など）でも、現在地へ戻さない");

      // D：戻ったあと［現在地を表示］を押したときだけ現在地へ
      screen.main.querySelector("#seichi-map-locate").click();
      await wait(20);
      assertEqual(round(map.state.center), [35.69, 140.02], "戻ったあと［現在地を表示］を押したら、現在地へ（依頼の D）");

      // E：詳細の［アプリの地図で見る］は、覚えていた位置よりその場所を優先
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      screen.main.querySelector("#seichi-map-preview-open").click();
      const toMap = [...screen.spotBox.querySelectorAll("button")].find((button) => button.textContent.includes("アプリの地図で見る"));
      toMap?.click();
      await renderMapPanelForTest();
      assertEqual([Boolean(toMap), document.body.dataset.screen, map.calls.some((call) => Array.isArray(call) && call[0] === "focusSpot" && call[1] === SENDAI_SPOT)], [true, "seichi", true], "詳細の［アプリの地図で見る］（依頼の E）：その場所へ動かす（戻す位置より優先）");

      // 位置（地図の中心・現在地）を保存していない
      const text = screen.writtenText();
      assertEqual([text.includes("38.27"), text.includes("35.69"), text.includes("140.99")], [false, false, false], "地図の中心・現在地の数字を、端末の保存場所に書かない");
    } finally {
      screen.cleanup();
    }
  }

  // 2. 現在地の取得が遅れて完了：取れる前に地図を動かして詳細へ行き、詳細にいる間／戻ったあとに取れても動かさない
  for (const resolveWhen of ["detail", "after-back"]) {
    const geo = deferredGeolocation();
    const screen = setupScreen({ geolocation: geo });
    const map = fakeMap();
    try {
      await openMapTab(screen, map);
      assertEqual(geo.pending.length, 1, `遅れる現在地（${resolveWhen}）：地図を開いたときに1回だけ聞く`);
      // ピンを押さずに、まとまりの一覧から詳細へ（選んだピンが無い形＝前の仕組みでは現在地へ動かしてよい形）
      map.moveTo(SENDAI, 12);
      selectMapClusterForTest([SENDAI_SPOT], { lat: SENDAI.lat, lng: SENDAI.lng });
      openSpot(SENDAI_SPOT, { from: "seichi" });
      if (resolveWhen === "detail") {
        geo.resolveAll(CHIBA);
        await wait(20);
      }
      screen.spotBack.click();
      await renderMapPanelForTest();
      if (resolveWhen === "after-back") {
        geo.resolveAll(CHIBA);
        await wait(20);
      }
      await wait(20);
      assertEqual([round(map.state.center), map.state.zoom, getSeichiUiStateForTest().mapCluster], [[38.2753, 140.99], 12, [SENDAI_SPOT]], `遅れる現在地（${resolveWhen === "detail" ? "詳細にいる間" : "戻ったあと"}に取れた）：地図は仙台のまま・まとまりの一覧も残る`);
    } finally {
      screen.cleanup();
    }
  }

  // 3. 詳細 → 写真の画面 → 別の詳細 → 戻る → 写真 → 戻る → 前の詳細 → 戻る → 地図（通った順）
  {
    const screen = setupScreen({ geolocation: instantGeolocation(CHIBA) });
    const map = fakeMap();
    try {
      await openMapTab(screen, map);
      map.moveTo(SENDAI, 15);
      selectMapSpotForTest(SENDAI_SPOT);
      openSpot(SENDAI_SPOT, { from: "seichi" });
      screen.callbacks.navigate("seichiPhoto"); // 詳細から写真の画面へ（js/seichiPhotoScreen.js が navigate する）
      openSpot(OTHER_SPOT, { from: "seichiPhoto" }); // 写真の画面の［この場所の詳細を見る］
      const mid = getSeichiBackStateForTest();
      assertEqual([mid.spotId, mid.spotStack, mid.spotReturnScreen], [OTHER_SPOT, [SENDAI_SPOT], "seichiPhoto"], "詳細 → 写真 → 別の詳細：前の詳細を覚える");
      screen.spotBack.click();
      assertEqual(document.body.dataset.screen, "seichiPhoto", "［戻る］1回目：写真の画面へ");
      screen.callbacks.navigate("seichiSpot"); // 写真の画面の［戻る］（来た画面＝詳細へ）
      const back = getSeichiBackStateForTest();
      assertEqual([back.spotId, screen.spotBox.querySelector("#seichi-spot-title")?.textContent.includes("仙台港") ?? null, back.spotReturnScreen], [SENDAI_SPOT, true, "seichi"], "写真の画面から戻ると、前の詳細（仙台港）が出る（前は最後に開いた詳細のままで、［戻る］が写真の画面との行き来になった）");
      screen.spotBack.click();
      await renderMapPanelForTest();
      assertEqual([document.body.dataset.screen, round(map.state.center), map.state.zoom, previewId(screen.main)], ["seichi", [38.2753, 140.99], 15, SENDAI_SPOT], "最後の［戻る］：地図（仙台・ズーム 15・仙台港を選んだまま）へ");
    } finally {
      screen.cleanup();
    }
  }

  // 4. ホームから開き直したとき（依頼の B）は、前に見ていた位置へ戻さない（今までの初めの表示）
  {
    const screen = setupScreen({ geolocation: instantGeolocation(CHIBA) });
    const map = fakeMap();
    try {
      await openMapTab(screen, map);
      map.moveTo(SENDAI, 13);
      selectMapSpotForTest(SENDAI_SPOT);
      openSpot(SENDAI_SPOT, { from: "seichi" });
      screen.callbacks.navigate("start"); // 詳細からホームへ出た（モードを出る）
      await openMapTab(screen, map);
      assertEqual([round(map.state.center), previewId(screen.main), getSeichiBackStateForTest().spotMapView], [[35.69, 140.02], null, null], "ホームから開き直すと、初めの表示（現在地から・選択なし）。覚えていた地図の位置は忘れる");
    } finally {
      screen.cleanup();
    }
  }
}
