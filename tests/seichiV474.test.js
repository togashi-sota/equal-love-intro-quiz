// 【v474 seichi 係】聖地の写真の区別と、地図の位置（2027-01-01 本人の依頼 §6・§8）。記録：C:\EqualLove-ai-lab\v474\seichi\NOTES.md
// §6 写真が無くても関連する公式動画のサムネイルを使ってよい。ただし次の4つを見た目で分ける：
//   ① 施設の写真（「写真」などの札）② 関連動画のサムネイル（「関連動画」の札・この場所の写真ではない説明）
//   ③ 写真が登録されていない（「写真なし」。YouTube に同意する前もこれ＝YouTube の画像を読まない）
//   ④ 読み込めなかった画像（点線の枠。写真は「写真を読めません」、関連動画は「画像を読めません」）
//   無関係な画像（別の場所の動画）は使わない。プランナーは今までどおり動画を使わない（「写真なし」）
// §8 条件を外したときは、日本の全体にも現在地にも戻さず、最後に見ていた地図の中心・ズームのまま。
//   新しく開いたとき（v437：現在地から）・［現在地を表示］・条件を足したとき・詳細から戻るときは今までどおり
// 本物の位置情報・地図・保存場所は使わない（にせもの）。架空の現在地は千葉県八千代市あたり（本人の位置ではない）。
// YouTube の同意の印だけは本物の localStorage を一時的に変えて元に戻す（tests/seichiPlannerV473.test.js と同じやり方）
import { initSeichiScreen, openSeichi, openPlanner, openSpot, setMapForTest, renderMapPanelForTest, selectMapSpotForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { resetPlannerForTest } from "../js/seichiPlannerScreen.js";
import { noPhotoElement, videoThumbElement, artOfCategory, RELATED_VIDEO_BADGE, RELATED_VIDEO_TITLE } from "../js/seichiArt.js";
import { spotPhotoOf } from "../js/seichiPlacePhoto.js";
import { isSeichiFilterRemovalOnly, DEFAULT_SEICHI_FILTERS, pickSpotVideo } from "../js/seichiModel.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE, resetYoutubeConsentMemoryForTest, hasYoutubeConsent, saveYoutubeConsent } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const NOPHOTO_SPOT = "sweets-paradise-solado-harajuku"; // 写真も公式の動画も無い
const VIDEO_SPOT = "adores-shibuya"; // 写真が無く、公式の動画がある
const PHOTO_SPOT = "nakano-sunplaza"; // 写真がある
const YACHIYO = { lat: 35.6935, lng: 140.083 }; // 架空の現在地（千葉県八千代市あたり）
const SENDAI = { lat: 38.2753, lng: 140.99 };
const SENDAI_SPOT = "mitsui-outlet-park-sendai-port";
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const text = (element) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
const round = (center) => [Number(center.lat.toFixed(4)), Number(center.lng.toFixed(4))];

// ---- にせものの地図・位置情報（tests/backNavigationV473.test.js と同じ形） ----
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
    fitToBounds: () => { calls.push("fitToBounds"); state.center = { lat: 20, lng: 160 }; state.zoom = 3; },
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
const fits = (map, from) => map.calls.slice(from).filter((call) => call === "fitToSpots" || call === "fitToBounds" || call === "setWideView").length;

// 聖地の画面を見えない入れ物に作る
function mount({ geolocation = instantGeolocation(YACHIYO), permission = "granted" } = {}) {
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
    permissions: { query: async () => ({ state: permission }) },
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
  const search = (value) => {
    const input = main.querySelector("#seichi-search-input");
    input.value = value;
    input.dispatchEvent(new Event("input"));
  };
  const tab = (id) => main.querySelector(`[data-seichi-tab="${id}"]`).click();
  return {
    main, spotBox, spotBack, plannerBox, store: callbacks.store, search, tab,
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

// YouTube の同意の印を一時的に変える（終わったら、端末の印もメモリーの同意も元に戻す）
async function withConsent(agreed, fn) {
  const before = localStorage.getItem(YOUTUBE_CONSENT_KEY);
  const memoryBefore = hasYoutubeConsent(null);
  resetYoutubeConsentMemoryForTest();
  if (agreed) localStorage.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
  else localStorage.removeItem(YOUTUBE_CONSENT_KEY);
  try {
    return await fn();
  } finally {
    resetYoutubeConsentMemoryForTest();
    if (before === null) localStorage.removeItem(YOUTUBE_CONSENT_KEY);
    else localStorage.setItem(YOUTUBE_CONSENT_KEY, before);
    if (memoryBefore) saveYoutubeConsent(null);
  }
}

// ---- §6-1. 印の部品（js/seichiArt.js） ----
function runVisualPartTests() {
  console.log("--- v474 seichi §6：写真・関連動画・写真なし・読めない の印 ---");
  const fallback = artOfCategory("cafe");
  const kinds = ["none", "unavailable", "video-unavailable"].map((reason) => {
    const box = noPhotoElement(fallback, "card", { reason });
    return [box.dataset.visual, text(box), box.querySelectorAll("img").length];
  });
  assertEqual(
    kinds,
    [["no-photo", "写真なし", 0], ["photo-unavailable", "写真を読み込めません", 0], ["video-unavailable", "画像を読み込めません", 0]],
    "印は3つ：写真なし／写真を読み込めません（v475b）／画像を読み込めません（v475。関連動画のサムネイルが読めない）。どれも画像は使わない"
  );
  assertEqual([RELATED_VIDEO_BADGE, RELATED_VIDEO_TITLE.includes("この場所の写真ではありません")], ["関連動画", true], "関連動画の札と説明の言葉");

  // fallbackElement に理由が渡る：同意の前（画像を読まない）＝ no-media、読んだが読めない＝ error
  const reasons = [];
  const record = (reason) => {
    reasons.push(reason);
    return noPhotoElement(fallback, "card", { reason: reason === "error" ? "video-unavailable" : "none" });
  };
  const noMedia = videoThumbElement("abcdefghijk", { fallback, badge: RELATED_VIDEO_BADGE, canLoadMedia: () => false, fallbackElement: record });
  assertEqual([noMedia.dataset.visual, noMedia.querySelectorAll("img").length], ["no-photo", 0], "同意の前：YouTube の画像を読まず「写真なし」");
  const thumb = videoThumbElement("abcdefghijk", { fallback, badge: RELATED_VIDEO_BADGE, canLoadMedia: () => true, fallbackElement: record });
  assertEqual([thumb.querySelector("img")?.getAttribute("src"), thumb.querySelector("img")?.referrerPolicy, text(thumb.querySelector(".seichi-thumb-badge"))], ["https://img.youtube.com/vi/abcdefghijk/mqdefault.jpg", "no-referrer", "関連動画"], "同意のあと：サムネイル（referrer を送らない）と「関連動画」の札");
  const holder = document.createElement("div");
  holder.append(thumb);
  thumb.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual([reasons, holder.firstElementChild?.dataset.visual, text(holder.firstElementChild), holder.querySelectorAll("img").length], [["no-media", "error"], "video-unavailable", "画像を読み込めません", 0], "読めなかった：「画像を読めません」（写真なしと分ける。壊れた画像の印を出さない）");
  // 前の形（引数を見ない fallbackElement）もそのまま動く
  const legacy = videoThumbElement("abcdefghijk", { fallback, canLoadMedia: () => false, fallbackElement: () => noPhotoElement(fallback, "card") });
  assertEqual(legacy.dataset.visual, "no-photo", "前の形の fallbackElement（引数なし）も使える");
}

// ---- §6-2. データ：関連動画は、その場所が出てくる登場の動画だけ（無関係な画像を使わない） ----
function runRelatedVideoDataTests() {
  console.log("--- v474 seichi §6：関連動画はその場所の登場の動画だけ ---");
  const bySpot = new Map();
  for (const appearance of SEICHI_APPEARANCES) {
    const list = bySpot.get(appearance.spotId) ?? [];
    list.push(appearance);
    bySpot.set(appearance.spotId, list);
  }
  const noPhoto = SEICHI_SPOTS.filter((spot) => !spotPhotoOf(spot.spotId));
  const withVideo = noPhoto.map((spot) => ({ spot, video: pickSpotVideo({ appearances: bySpot.get(spot.spotId) ?? [] }) })).filter((row) => row.video);
  const foreign = withVideo.filter(({ spot, video }) => video.appearance.spotId !== spot.spotId);
  const badIds = withVideo.filter(({ video }) => !/^[A-Za-z0-9_-]{11}$/.test(video.videoId));
  console.log(`  写真の無い場所 ${noPhoto.length}・そのうち関連動画のサムネイルを出す場所 ${withVideo.length}`);
  assertEqual([withVideo.length > 0, foreign.length, badIds.length], [true, 0, 0], "写真の無い場所の関連動画は、どれもその場所の登場の動画（別の場所の動画 0・形の崩れた動画 ID 0）");
}

// ---- §6-3. 画面：一覧のカード・地図のプレビュー・詳細・プランナー ----
async function runVisualScreenTests() {
  console.log("--- v474 seichi §6：一覧のカード・地図のプレビュー・詳細・プランナー ---");
  assertEqual([spotPhotoOf(NOPHOTO_SPOT), spotPhotoOf(VIDEO_SPOT), Boolean(spotPhotoOf(PHOTO_SPOT))], [null, null, true], "前提：テストに使う場所の写真の有無");
  const t = mount({ permission: "prompt", geolocation: { getCurrentPosition: () => {} } });
  const cardOf = (query, spotId) => {
    t.search(query);
    return t.main.querySelector(`.seichi-card[data-spot-id="${spotId}"]`);
  };
  try {
    resetPlannerForTest();
    await withConsent(true, async () => {
      openSeichi({ returnScreen: "start" });
      // ② 関連動画（一覧のカード）
      const card = cardOf("アドアーズ渋谷", VIDEO_SPOT);
      await wait(350);
      const visual = t.main.querySelector(`.seichi-card[data-spot-id="${VIDEO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      assertEqual(
        [Boolean(card), visual?.dataset.visual, text(visual?.querySelector(".seichi-thumb-badge")), visual?.title, Boolean(visual?.querySelector('img[src*="img.youtube.com"]'))],
        [true, "video-thumb", "関連動画", RELATED_VIDEO_TITLE, true],
        "一覧のカード（同意のあと）：関連動画のサムネイル・「関連動画」の札・この場所の写真ではない説明"
      );
      assertEqual(text(t.main.querySelector(".seichi-visual-note")).includes("「関連動画」＝この場所が出てくる公式の動画のサムネイル（この場所の写真ではありません）"), true, "一覧の下の「絵の札」の説明も「関連動画」");
      // ④ 関連動画が読めない
      visual.querySelector("img").dispatchEvent(new Event("error"));
      const failed = t.main.querySelector(`.seichi-card[data-spot-id="${VIDEO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      assertEqual([failed?.dataset.visual, text(failed), failed?.querySelectorAll("img").length], ["video-unavailable", "画像を読み込めません", 0], "一覧のカード：関連動画のサムネイルが読めない →「画像を読めません」（点線）。「写真なし」と分ける");
      // ① 施設の写真
      t.search("中野サンプラザ");
      await wait(350);
      const photoVisual = t.main.querySelector(`.seichi-card[data-spot-id="${PHOTO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      const photoBadge = text(photoVisual?.querySelector(".seichi-spot-photo-badge"));
      assertEqual([photoVisual?.dataset.visual, photoBadge.length > 0, photoBadge.includes("動画")], ["spot-photo", true, false], "一覧のカード：施設の写真は写真の札（「動画」の言葉は入らない）");
      photoVisual.querySelector("img").dispatchEvent(new Event("error"));
      const photoFailed = t.main.querySelector(`.seichi-card[data-spot-id="${PHOTO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      assertEqual([photoFailed?.dataset.visual, text(photoFailed)], ["photo-unavailable", "写真を読み込めません"], "一覧のカード：施設の写真が読めない →「写真を読み込めません」（v475b。前は「写真を読めません」）");
      // ③ 写真も動画も無い
      t.search("スイーツパラダイス SoLaDo");
      await wait(350);
      const none = t.main.querySelector(`.seichi-card[data-spot-id="${NOPHOTO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      assertEqual([none?.dataset.visual, text(none)], ["no-photo", "写真なし"], "一覧のカード：写真も関連動画も無い →「写真なし」");

      // 地図のプレビュー
      t.search("");
      setMapForTest(fakeMap());
      t.tab("map");
      selectMapSpotForTest(VIDEO_SPOT);
      const preview = t.main.querySelector("#seichi-map-selected .seichi-map-preview-visual")?.firstElementChild;
      assertEqual([preview?.dataset.visual, text(preview?.querySelector(".seichi-thumb-badge")), preview?.title], ["video-thumb", "関連動画", RELATED_VIDEO_TITLE], "地図のプレビュー（同意のあと）：関連動画の札と説明");

      // 詳細
      openSpot(VIDEO_SPOT);
      const hero = t.spotBox.querySelector(".seichi-spot-hero-visual");
      assertEqual(
        [hero?.classList.contains("is-video"), text(hero?.querySelector(".seichi-thumb-badge")), text(t.spotBox.querySelector("#seichi-spot-hero-caption")).startsWith("関連動画：この場所が出てくる公式の動画のサムネイルです（この場所の写真ではありません）"), text(t.spotBox.querySelector('[data-summary="photo"] dd'))],
        [true, "関連動画", true, "場所の写真はまだありません（上は関連動画＝公式の動画のサムネイル）"],
        "詳細（同意のあと）：「関連動画」の札・説明・写真の行"
      );
      hero.querySelector("img").dispatchEvent(new Event("error"));
      const heroFailed = t.spotBox.querySelector(".seichi-spot-hero-visual");
      assertEqual(
        [heroFailed?.dataset.visual, text(heroFailed).startsWith("関連動画の画像を読み込めませんでした"), Boolean(t.spotBox.querySelector("#seichi-spot-hero-caption"))],
        ["video-unavailable", true, false],
        "詳細：関連動画が読めない →「関連動画の画像を読み込めませんでした」の帯（動画の説明を外す）"
      );
    });

    // 同意の前：YouTube の画像を読まない・「写真なし」（動画の札・説明を付けない）。v473 で直した「同意前の説明の食い違い」を崩さない
    await withConsent(false, async () => {
      openSeichi({ returnScreen: "start" });
      t.search("アドアーズ渋谷");
      await wait(350);
      const visual = t.main.querySelector(`.seichi-card[data-spot-id="${VIDEO_SPOT}"] .seichi-card-visual`)?.firstElementChild;
      assertEqual([visual?.dataset.visual, text(visual), visual?.title ?? "", // 一覧の中だけを数える（同意のあとの場面で作った地図のプレビューは、地図のタブを開くまで描き直さないので数えない）
        (t.main.querySelector("#seichi-results")?.querySelectorAll('img[src*="youtube"]') ?? []).length, Boolean(t.main.querySelector(".seichi-visual-note") && text(t.main.querySelector(".seichi-visual-note")).includes("関連動画"))], ["no-photo", "写真なし", "", 0, false], "一覧のカード（同意の前）：「写真なし」だけ（YouTube の画像 0・動画の札と説明なし）");
      setMapForTest(fakeMap());
      t.search("");
      t.tab("map");
      selectMapSpotForTest(VIDEO_SPOT);
      const preview = t.main.querySelector("#seichi-map-selected .seichi-map-preview-visual")?.firstElementChild;
      assertEqual([preview?.dataset.visual, text(preview)], ["no-photo", "写真なし"], "地図のプレビュー（同意の前）：「写真なし」");
      openSpot(VIDEO_SPOT);
      const hero = t.spotBox.querySelector(".seichi-spot-hero-visual");
      assertEqual([hero?.dataset.visual, Boolean(t.spotBox.querySelector("#seichi-spot-hero-caption")), t.spotBox.querySelectorAll('img[src*="youtube"]').length, text(t.spotBox.querySelector('[data-summary="photo"] dd'))], ["no-photo", false, 0, "場所の写真はまだありません"], "詳細（同意の前）：「写真はまだありません」の帯（動画の説明なし・YouTube の画像 0）");
    });

    // プランナー：今までどおり動画を使わない（関連動画のある場所も「写真なし」。YouTube へ通信しない）
    await withConsent(true, async () => {
      const ids = [VIDEO_SPOT, PHOTO_SPOT];
      const route = t.store.saveRoute({ name: "関連動画のある場所を含むプラン", spotIds: ids, plan: sanitizePlan({ v: 1, order: ids, mode: "walking", budgetMinutes: 180, stays: {}, start: { type: "none" }, end: { type: "last" }, conditions: {} }) });
      openPlanner({ routeId: route.routeId });
      const stops = [...t.plannerBox.querySelectorAll("#planner-stops .planner-visual")].map((element) => element.firstElementChild?.dataset.visual);
      assertEqual([stops, t.plannerBox.querySelectorAll('img[src*="youtube"]').length], [["no-photo", "spot-photo"], 0], "プランナー：関連動画のある場所も「写真なし」（動画のサムネイルを使わない・v470 からの仕様のまま）");
    });
  } finally {
    t.cleanup();
    resetPlannerForTest();
  }
}

// ---- §8-1. 条件を「外しただけ」の判定（js/seichiModel.js） ----
function runRemovalOnlyTests() {
  console.log("--- v474 seichi §8：条件を外しただけか ---");
  const D = DEFAULT_SEICHI_FILTERS;
  const cases = [
    [{ ...D, query: "仙台" }, { ...D }, true, "検索語を消した"],
    [{ ...D, query: "仙台", memberId: "m1" }, { ...D, query: "仙台" }, true, "メンバーだけ外した"],
    [{ ...D, scope: "overseas", country: "US" }, { ...D }, true, "海外・国を外した（［すべて］）"],
    [{ ...D, spotIds: ["a", "b"], spotSetLabel: "作品の撮影地" }, { ...D }, true, "MV 図鑑の「撮影地を地図で見る」の条件を外した"],
    [{ ...D, query: "仙台", sort: "north" }, { ...D, sort: "near" }, true, "並べ方の違いは見ない"],
    [{ ...D, query: "仙台" }, { ...D, query: "大阪" }, false, "別の語に変えた（別の地域の検索）"],
    [{ ...D }, { ...D, query: "仙台" }, false, "条件を足した"],
    [{ ...D, query: "仙台" }, { ...D, query: "仙台" }, false, "変わっていない"],
    [{ ...D, sections: ["mv", "live"] }, { ...D, sections: ["mv"] }, false, "区分を1つ減らした（まだ選んでいる＝絞り方が変わった）"],
    [{ ...D, query: "仙台" }, { ...D, memberId: "m1" }, false, "外して別の条件を足した"],
    [null, { ...D }, false, "前の条件が分からない（地図を作り直した・新しく開いた）"],
  ];
  assertEqual(cases.map(([a, b]) => isSeichiFilterRemovalOnly(a, b)), cases.map((row) => row[2]), `条件を外しただけか：${cases.map((row) => row[3]).join("／")}`);
}

// ---- §8-2. 地図：条件を外しても、最後に見ていた位置・ズームのまま ----
async function openFresh(t, map) {
  openSeichi({ returnScreen: "start" });
  setMapForTest(map);
  t.tab("map");
  await renderMapPanelForTest();
  await wait(30);
}

async function runMapKeepTests() {
  console.log("--- v474 seichi §8：条件を外しても地図は動かさない ---");
  // 1. 新しく開く（現在地から・v437）→「仙台」で地図 → 仙台を見る → 地図の［条件を解除］：仙台・ズーム 12 のまま
  {
    const t = mount();
    const map = fakeMap();
    try {
      await openFresh(t, map);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "新しく開いた地図は、今までどおり現在地から（v437・初期表示は変えない）");
      t.tab("search");
      t.search("仙台");
      let from = map.calls.length;
      t.tab("map");
      await renderMapPanelForTest();
      assertEqual([fits(map, from) > 0, recentered(map, from)], [true, 0], "別の地域（仙台）を探した：その結果が見える範囲へ（現在地へは動かさない）");
      map.moveTo(SENDAI, 12);
      from = map.calls.length;
      const clear = t.main.querySelector("#seichi-map-clear-filters");
      assertEqual(Boolean(clear), true, "前提：地図の［条件を解除］");
      clear.click();
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([fits(map, from), recentered(map, from), round(map.state.center), map.state.zoom, getSeichiUiStateForTest().filters.query], [0, 0, [SENDAI.lat, SENDAI.lng], 12, ""], "地図の［条件を解除］：日本の全体・現在地へ戻さず、仙台・ズーム 12 のまま（条件は外れる）");
      // そのあと条件を足す（大阪）：その結果へ。現在地へは動かさない
      t.tab("search");
      t.search("大阪");
      from = map.calls.length;
      t.tab("map");
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([fits(map, from) > 0, recentered(map, from)], [true, 0], "条件を外したあとに別の地域（大阪）を探した：その結果へ（現在地へ動かさない）");
      // ［現在地を表示］：利用者の操作なので現在地へ
      t.main.querySelector("#seichi-map-locate").click();
      await wait(30);
      assertEqual(round(map.state.center), [YACHIYO.lat, YACHIYO.lng], "［現在地を表示］を押したときは現在地へ");
    } finally {
      t.cleanup();
    }
  }
  // 2. 海外 → ［すべて］：海外で見ていた位置のまま
  {
    const t = mount();
    const map = fakeMap();
    try {
      await openFresh(t, map);
      const overseas = t.main.querySelector('#seichi-scope-map [data-scope="overseas"]');
      if (!overseas) {
        assertEqual(true, true, "（海外の場所が無いデータ：海外の場面は流さない）");
      } else {
        overseas.click();
        await renderMapPanelForTest();
        map.moveTo({ lat: 21.3, lng: -157.8 }, 9); // ハワイのあたりを見ている
        const from = map.calls.length;
        t.main.querySelector('#seichi-scope-map [data-scope="all"]').click();
        await renderMapPanelForTest();
        await wait(30);
        assertEqual([fits(map, from), recentered(map, from), round(map.state.center), map.state.zoom], [0, 0, [21.3, -157.8], 9], "海外 →［すべて］：見ていた位置・ズームのまま");
      }
    } finally {
      t.cleanup();
    }
  }
  // 3. 検索 → ピン → 詳細 → 戻る → 検索語を消す：仙台のまま（詳細から戻るときも、条件を外すときも現在地へ動かない）
  {
    const t = mount();
    const map = fakeMap();
    try {
      await openFresh(t, map);
      t.tab("search");
      t.search("仙台港");
      t.tab("map");
      await renderMapPanelForTest();
      selectMapSpotForTest(SENDAI_SPOT);
      map.moveTo(SENDAI, 15);
      let from = map.calls.length;
      t.main.querySelector("#seichi-map-preview-open").click();
      t.spotBack.click();
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([recentered(map, from), fits(map, from), round(map.state.center), map.state.zoom, map.state.selected], [0, 0, [SENDAI.lat, SENDAI.lng], 15, SENDAI_SPOT], "詳細から戻る：仙台・ズーム 15・選んだ場所のまま（v470 を壊していない）");
      t.tab("search");
      t.search("");
      from = map.calls.length;
      t.tab("map");
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([recentered(map, from), fits(map, from), round(map.state.center), map.state.zoom], [0, 0, [SENDAI.lat, SENDAI.lng], 15], "そのあと検索語を消して地図へ：仙台・ズーム 15 のまま");
    } finally {
      t.cleanup();
    }
  }
  // 4. 新しく開き直す：初期表示（現在地から・v437）は今までどおり。条件を外すときの決まりは、開き直しには効かない
  {
    const geo = instantGeolocation(YACHIYO);
    const t = mount({ geolocation: geo });
    const map = fakeMap();
    try {
      await openFresh(t, map);
      t.tab("search");
      t.search("仙台");
      t.tab("map");
      await renderMapPanelForTest();
      map.moveTo(SENDAI, 12);
      t.navigateForTest("start"); // ホームへ出る
      setMapForTest(null);
      const map2 = fakeMap();
      await openFresh(t, map2);
      assertEqual([round(map2.state.center), getSeichiUiStateForTest().filters.query], [[YACHIYO.lat, YACHIYO.lng], ""], "ホームから開き直した：条件なし・現在地から（v437 の初期表示のまま）");
    } finally {
      t.cleanup();
    }
  }
  // 5. 位置の許可が無い：新しく開くと日本の全体（v437）。仙台を見てから条件を外しても、日本の全体へ戻さない
  {
    const t = mount({ permission: "denied", geolocation: { calls: 0, getCurrentPosition() { this.calls += 1; } } });
    const map = fakeMap();
    try {
      await openFresh(t, map);
      assertEqual([round(map.state.center), map.state.zoom], [[36.2, 138.25], 5], "位置の許可が無いときの初期表示：日本の全体（v437）");
      t.tab("search");
      t.search("仙台");
      t.tab("map");
      await renderMapPanelForTest();
      map.moveTo(SENDAI, 11);
      const from = map.calls.length;
      t.main.querySelector("#seichi-map-clear-filters").click();
      await renderMapPanelForTest();
      await wait(30);
      assertEqual([fits(map, from), round(map.state.center), map.state.zoom], [0, [SENDAI.lat, SENDAI.lng], 11], "許可が無くても、条件を外したときは仙台・ズーム 11 のまま");
    } finally {
      t.cleanup();
    }
  }
}

// ---- つなぎ込み ----
async function runWiringTests() {
  console.log("--- v474 seichi：つなぎ込み ---");
  const source = async (path) => (await fetch(path, { cache: "no-store" })).text();
  const [guide, html] = await Promise.all([source("./js/seichiGuide.js"), source("./tests.html")]);
  assertEqual([guide.includes("guideThumb(sample, RELATED_VIDEO_BADGE)"), html.includes("runSeichiV474Tests")], [true, true], "使い方の見本のカードも「関連動画」の札・tests.html に登録");
}

export async function runSeichiV474Tests() {
  runVisualPartTests();
  runRelatedVideoDataTests();
  await runVisualScreenTests();
  runRemovalOnlyTests();
  await runMapKeepTests();
  await runWiringTests();
}
