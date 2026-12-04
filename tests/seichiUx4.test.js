// 【2026-12-04 v437】聖地巡礼の画面の直し（地図のまとまりの一覧・場所の写真・参考写真と比べる・好きな深さで使う）のテスト。
// ・地図の数字のまとまりの一覧：本人の iPhone で潰れた 9か所・82か所を再現し、320・375・390・430px の幅（iframe の中で本物の CSS）で
//   どのカードも中身の高さより低くない・横にはみ出さない・♡ が文字と重ならない、を確かめる
// 本物の位置情報・地図（Leaflet・地図の画像）・YouTube の画像は使わない（画像の読み込みは、テストのページの外へは出さない）。
import { initSeichiScreen, openSeichi, selectMapClusterForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { buildSeichiIndex, distanceMeters, countNotOnMap, filterSeichiEntries, DEFAULT_SEICHI_FILTERS } from "../js/seichiModel.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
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

const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });

// 本人の iPhone のスクリーンショット（2026-12-04 16:37）の「この近くの 9か所」と同じ9か所
export const SCREENSHOT_NINE_SPOT_IDS = [
  "tokyo-disney-resort",
  "tokyo-disneysea",
  "ikazuchi-kitamatsudo-honten",
  "mori-no-hall-21",
  "ichikawa-zoo",
  "makuhari-event-hall",
  "zozo-marine-stadium",
  "makuhari-messe-mall",
  "lala-arena-tokyo-bay",
];
const MAKUHARI = { lat: 35.6483, lng: 140.0347 };
// 「82か所」：幕張から近い、地図にピンを出す場所の 82か所（関東の大きなまとまりの再現）
export function nearbySpotIds(center, count) {
  return index.entries
    .filter((entry) => entry.located)
    .map((entry) => ({ id: entry.id, distance: distanceMeters(center, entry.spot) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map((item) => item.id);
}

// 聖地巡礼の画面を、テスト用の入れ物で作る（地図・使い方は出さない。記録はメモリーだけ）
export function setupSeichiScreenForTest() {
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
  const navigations = [];
  const listeners = [];
  const callbacks = {
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: createSeichiStore(createMemoryStorage()),
    storage: createMemoryStorage(),
    mapsEnabled: false,
    guideEnabled: false,
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack }, callbacks);
  return {
    root,
    main,
    spotBox,
    back,
    spotBack,
    callbacks,
    navigations,
    cleanup: () => {
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

// 本物の CSS（style.css・seichi.css）を読んだ iframe（幅 width・高さ 844）の中に、要素の写しを置いて測る。
// iframe の中なら、画面の幅（vw・@media）がその幅になる（テストのページの幅に引きずられない）。
// 画像は外へ読みに行かないよう、写しの img の src を外す（枠の大きさは CSS の aspect-ratio で決まる）
export async function measureInFrame(source, width, measure, { height = 844 } = {}) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = `position:absolute;left:-10000px;top:0;width:${width}px;height:${height}px;border:0;visibility:hidden;`;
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
  const copy = source.cloneNode(true);
  copy.hidden = false;
  copy.querySelectorAll("img").forEach((image) => image.removeAttribute("src"));
  doc.getElementById("frame-content").append(doc.adoptNode(copy));
  await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => frame.contentWindow.requestAnimationFrame(resolve)));
  try {
    return measure(doc, frame.contentWindow);
  } finally {
    frame.remove();
  }
}

// カードごとに：潰れていないか・横にはみ出していないか・♡ が文字（名前・所在地・作品・札）や絵に重なっていないか・名前が2行までか
export function inspectCards(doc, selector) {
  const hit = (a, b) => Boolean(a && b) && !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
  const viewWidth = doc.documentElement.clientWidth;
  return [...doc.querySelectorAll(selector)].map((card) => {
    const rect = card.getBoundingClientRect();
    const heart = card.querySelector(".seichi-wish-toggle")?.getBoundingClientRect();
    const parts = [".seichi-card-name", ".seichi-card-meta", ".seichi-card-works", ".seichi-card-badges", ".seichi-card-visual"].map((part) => card.querySelector(part)?.getBoundingClientRect());
    const name = card.querySelector(".seichi-card-name");
    const lineHeight = parseFloat(doc.defaultView.getComputedStyle(name).lineHeight) || 20;
    return {
      squashed: card.scrollHeight > card.clientHeight + 1,
      overflowX: card.scrollWidth > card.clientWidth + 1 || rect.right > viewWidth + 0.5 || rect.left < -0.5,
      heartOverlaps: parts.some((part) => hit(heart, part)),
      heartOutside: Boolean(heart) && (heart.top < rect.top - 0.5 || heart.bottom > rect.bottom + 0.5 || heart.left < rect.left - 0.5 || heart.right > rect.right + 0.5),
      nameLines: Math.round(name.getBoundingClientRect().height / lineHeight),
      height: Math.round(rect.height),
      visualShown: (card.querySelector(".seichi-card-visual")?.getBoundingClientRect().height ?? 0) > 20,
      metaShown: (parts[1]?.height ?? 0) > 8,
      badgeShown: (parts[3]?.height ?? 0) > 8,
    };
  });
}

const WIDTHS = [320, 375, 390, 430];

function summarize(reports) {
  return {
    cards: reports.length,
    squashed: reports.filter((item) => item.squashed).length,
    overflowX: reports.filter((item) => item.overflowX).length,
    heartOverlaps: reports.filter((item) => item.heartOverlaps || item.heartOutside).length,
    nameOver2Lines: reports.filter((item) => item.nameLines > 2).length,
    missingParts: reports.filter((item) => !item.visualShown || !item.metaShown || !item.badgeShown).length,
  };
}

async function runMapClusterTests() {
  console.log("--- v437 聖地巡礼：地図の数字のまとまりの一覧（9か所・82か所が潰れない） ---");
  const screen = setupSeichiScreenForTest();
  const { main, spotBack, callbacks } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    assertEqual(getSeichiUiStateForTest().tab, "map", "地図のタブを開く");

    // ---- 9か所（本人の画面と同じ場所） ----
    selectMapClusterForTest(SCREENSHOT_NINE_SPOT_IDS, MAKUHARI);
    const box = () => main.querySelector("#seichi-map-cluster");
    assertEqual(
      [box()?.querySelectorAll(".seichi-map-cluster-list .seichi-card").length, Boolean(main.querySelector("#seichi-map-cluster-more")), main.querySelector("#seichi-map-cluster-title")?.textContent],
      [9, false, "押した丸の中の 9か所"],
      "9か所：9枚とも出す（12か所までは［もっと見る］なし）・見出しは「押した丸の中の」"
    );
    assertEqual(main.querySelector("#seichi-map-cluster-sub")?.textContent.includes("押した丸（9）"), true, "地図の数字（押した丸）と一覧の数の関係を書く");
    const firstId = box().querySelector(".seichi-card").dataset.spotId;
    assertEqual(["makuhari-event-hall", "zozo-marine-stadium", "makuhari-messe-mall"].includes(firstId), true, "押した丸の位置（幕張）から近い順（現在地を使わない）");
    for (const width of WIDTHS) {
      const reports = await measureInFrame(main, width, (doc) => inspectCards(doc, "#seichi-map-cluster-list .seichi-card"));
      assertEqual(summarize(reports), { cards: 9, squashed: 0, overflowX: 0, heartOverlaps: 0, nameOver2Lines: 0, missingParts: 0 }, `9か所・幅 ${width}px：潰れない・はみ出さない・♡ が文字に重ならない・名前は2行まで・絵／所在地／札が見える`);
    }

    // ---- 82か所（多い：最初は12か所＋［もっと見る］） ----
    const eightyTwo = nearbySpotIds(MAKUHARI, 82);
    selectMapClusterForTest(eightyTwo, MAKUHARI);
    assertEqual(
      [box().querySelectorAll(".seichi-map-cluster-list .seichi-card").length, main.querySelector("#seichi-map-cluster-more")?.textContent, main.querySelector("#seichi-map-cluster-title")?.textContent],
      [12, "もっと見る（残り 70か所）", "押した丸の中の 82か所"],
      "82か所：最初は12か所＋［もっと見る（残り 70か所）］"
    );
    for (const width of WIDTHS) {
      const reports = await measureInFrame(main, width, (doc) => {
        const list = doc.querySelector("#seichi-map-cluster-list");
        const style = doc.defaultView.getComputedStyle(list);
        return { cards: inspectCards(doc, "#seichi-map-cluster-list .seichi-card"), nested: style.overflowY === "auto" || style.overflowY === "scroll" || style.maxHeight !== "none", pageOverflow: doc.documentElement.scrollWidth > doc.documentElement.clientWidth };
      });
      assertEqual(
        { ...summarize(reports.cards), nested: reports.nested, pageOverflow: reports.pageOverflow },
        { cards: 12, squashed: 0, overflowX: 0, heartOverlaps: 0, nameOver2Lines: 0, missingParts: 0, nested: false, pageOverflow: false },
        `82か所・幅 ${width}px：12枚とも潰れない・入れ子のスクロールにしない（ページのふつうのスクロール）・横にはみ出さない`
      );
    }
    main.querySelector("#seichi-map-cluster-more").click();
    assertEqual([box().querySelectorAll(".seichi-map-cluster-list .seichi-card").length, main.querySelector("#seichi-map-cluster-more")?.textContent], [24, "もっと見る（残り 58か所）"], "［もっと見る］で次の12か所");

    // ♡ を押しても（記録が変わって描き直しても）一覧・出している数はそのまま
    const firstCard = box().querySelector(".seichi-card");
    const wishedId = firstCard.dataset.spotId;
    firstCard.querySelector(".seichi-wish-toggle").click();
    assertEqual(
      [callbacks.store.isWished(wishedId), box()?.querySelectorAll(".seichi-map-cluster-list .seichi-card").length, box()?.querySelector(`.seichi-card[data-spot-id="${wishedId}"] .seichi-wish-toggle`)?.getAttribute("aria-pressed")],
      [true, 24, "true"],
      "♡ を押す：行きたいに入り、一覧（24か所）はそのまま"
    );

    // 場所の詳細へ行って［戻る］：一覧と出している数が残る
    box().querySelector(".seichi-card .seichi-card-open").click();
    assertEqual(document.body.dataset.screen, "seichiSpot", "カードを押すと場所の詳細");
    spotBack.click();
    assertEqual([document.body.dataset.screen, box()?.querySelectorAll(".seichi-map-cluster-list .seichi-card").length, getSeichiUiStateForTest().mapClusterShown], ["seichi", 24, 24], "詳細から［戻る］：まとまりの一覧（24か所まで出した状態）が残る");

    // 閉じる → 開き直すと、また最初の12か所から
    box().querySelector(".seichi-map-preview-close").click();
    assertEqual([box(), getSeichiUiStateForTest().mapCluster], [null, null], "×で閉じる");
    selectMapClusterForTest(eightyTwo, null);
    assertEqual(box().querySelectorAll(".seichi-map-cluster-list .seichi-card").length, 12, "閉じて開き直す：最初の12か所から（位置が分からなくても出る）");
    assertEqual(main.querySelector("#seichi-map-cluster-sub")?.textContent.includes("近い順"), false, "現在地も押した位置も無いときは「近い順」と書かない");
  } finally {
    screen.cleanup();
  }
}

// ---- 2. 地図にピンを出さない場所の数（画面の「14か所」と、データの集計の「位置不明 20」が食い違って見えた） ----
async function runNotOnMapCountTests() {
  console.log("--- v437 聖地巡礼：地図にピンを出さない場所の数（合計と内訳が合う） ---");
  const counts = countNotOnMap(index.entries);
  const unknownPrecision = SEICHI_SPOTS.filter((spot) => spot.precision === "unknown").length;
  const noVisit = SEICHI_SPOTS.filter((spot) => spot.visit === "no-visit").length;
  const located = index.entries.filter((entry) => entry.located).length;
  assertEqual(
    [counts.unknownAll, counts.noVisit, counts.unknownOnly + counts.noVisit, counts.total, located + counts.total],
    [unknownPrecision, noVisit, counts.total, index.entries.length - located, index.entries.length],
    "数え方：位置の詳細が分からない（全部）＝データの集計の位置不明・内訳の足し算＝合計・ピンのある数＋ピンの無い数＝全部"
  );
  // 今のデータ（2026-12-04・260か所）：位置不明 20（うち訪問をおすすめしない 6）・訪問をおすすめしない 11 → 地図に出さない 25 ＝ 14 ＋ 11
  assertEqual(counts, { total: 25, unknownOnly: 14, noVisit: 11, noVisitUnknown: 6, unknownAll: 20 }, "今のデータ：地図に出さない 25か所＝位置が分からない 14＋自由に入れるとは限らない 11（うち 6 は位置も不明。位置不明は全部で 20）");
  const screen = setupSeichiScreenForTest();
  try {
    openSeichi({ returnScreen: "start" });
    screen.main.querySelector('[data-seichi-tab="map"]').click();
    const note = screen.main.querySelector("#seichi-map-unknown");
    assertEqual(
      [note?.hidden, note?.querySelector(".seichi-map-unknown-title")?.textContent.startsWith("地図にピンを出していない場所：25か所"), [...note.querySelectorAll("li")].map((item) => item.textContent)],
      [false, true, ["位置の詳細が分からない 14か所", "一般の人が自由に入れるとは限らない 11か所（うち 6か所は位置も分からない）"]],
      "地図の下：合計（25か所）を先に、内訳は足し算で合うように"
    );
    // 絞り込み（関東）でも、合計と内訳が合う
    const kanto = filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, region: "関東" });
    const kantoCounts = countNotOnMap(kanto);
    assertEqual(kantoCounts.unknownOnly + kantoCounts.noVisit, kantoCounts.total, "絞り込んだ結果でも、内訳の足し算＝合計");
  } finally {
    screen.cleanup();
  }
}

export async function runSeichiUx4Tests() {
  await runMapClusterTests();
  await runNotOnMapCountTests();
}
