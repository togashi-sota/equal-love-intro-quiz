// 【2026-12-04 v437】聖地巡礼の画面の直し（地図のまとまりの一覧・場所の写真・参考写真と比べる・好きな深さで使う）のテスト。
// ・地図の数字のまとまりの一覧：本人の iPhone で潰れた 9か所・82か所を再現し、320・375・390・430px の幅（iframe の中で本物の CSS）で
//   どのカードも中身の高さより低くない・横にはみ出さない・♡ が文字と重ならない、を確かめる
// 本物の位置情報・地図（Leaflet・地図の画像）・YouTube の画像は使わない（画像の読み込みは、テストのページの外へは出さない）。
import { saveYoutubeConsent, resetYoutubeConsentMemoryForTest } from "../js/youtubeConsentState.js";
import { initSeichiScreen, openSeichi, selectMapClusterForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { buildSeichiIndex, distanceMeters, countNotOnMap, filterSeichiEntries, DEFAULT_SEICHI_FILTERS, workKeyOf, buildRegionProgress, buildWorkProgress, buildVisitTimeline, nearestVisitableEntries } from "../js/seichiModel.js";
import { SEICHI_SPOT_PHOTOS, SEICHI_SPOT_PHOTOS_CHECKED_ON } from "../js/data/seichiSpotPhotos.js";
import { normalizeSpotPhotos, spotPhotoProblems, setSpotPhotosForTest, spotPhotoOf, spotPhotoPeriodNote, spotPhotoElement, spotPhotoCreditElement } from "../js/seichiPlacePhoto.js";
import { createSeichiStore, createMemoryStorage, todayInJapan } from "../js/seichiStore.js";
import { initSeichiPhotoScreen, openSeichiPhoto, goBackInSeichiPhoto, getSeichiPhotoUiStateForTest } from "../js/seichiPhotoScreen.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { closeOverlayCamera } from "../js/seichiOverlayCamera.js";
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
// 【v441】そのうち東京ディズニーリゾート・市川市動植物園は私的な外出の近況投稿だけだったのでデータから外した。
//   9枚の並びを確かめる意味を保つため、同じ千葉の近くのららぽーとTOKYO-BAY・イオンモール幕張新都心に置き換える
export const SCREENSHOT_NINE_SPOT_IDS = [
  "lalaport-tokyo-bay",
  "tokyo-disneysea",
  "ikazuchi-kitamatsudo-honten",
  "mori-no-hall-21",
  "aeon-mall-makuhari-shintoshin",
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
export function setupSeichiScreenForTest({ seichiData = null } = {}) {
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
    ...(seichiData ? { seichiData } : {}), // 【v438】仮のデータ（CONTRACTS E の項目を足したもの）で画面を作る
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
    // 【v441】♡ はカードの右上。名前・所在地の最初の行は ♡ をよけて回り込む（要素の箱は ♡ の下まで広がる）ので、
    // 重なりは「文字の行の箱」（Range の getClientRects）と札・絵の箱で見る
    const textBoxes = [".seichi-card-name", ".seichi-card-meta", ".seichi-card-works"].flatMap((part) => {
      const element = card.querySelector(part);
      if (!element) return [];
      const range = doc.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].filter((box) => box.width > 0.5 && box.height > 0.5);
    });
    const badgeBoxes = [...card.querySelectorAll(".seichi-card-badges > *")].map((element) => element.getBoundingClientRect());
    const name = card.querySelector(".seichi-card-name");
    const lineHeight = parseFloat(doc.defaultView.getComputedStyle(name).lineHeight) || 20;
    return {
      squashed: card.scrollHeight > card.clientHeight + 1,
      overflowX: card.scrollWidth > card.clientWidth + 1 || rect.right > viewWidth + 0.5 || rect.left < -0.5,
      heartOverlaps: [...textBoxes, ...badgeBoxes, parts[4]].some((part) => hit(heart, part)),
      heartOutside: Boolean(heart) && (heart.top < rect.top - 0.5 || heart.bottom > rect.bottom + 0.5 || heart.left < rect.left - 0.5 || heart.right > rect.right + 0.5),
      nameLines: Math.round(name.getBoundingClientRect().height / lineHeight),
      height: Math.round(rect.height),
      visualShown: (card.querySelector(".seichi-card-visual")?.getBoundingClientRect().height ?? 0) > 20,
      metaShown: (parts[1]?.height ?? 0) > 8,
      badgeShown: (parts[3]?.height ?? 0) > 8,
    };
  });
}

// 同じ id が2つ以上ある要素（label の for・querySelector が違う要素を指してしまう）
export function duplicateIds(root) {
  const counts = new Map();
  root.querySelectorAll("[id]").forEach((element) => counts.set(element.id, (counts.get(element.id) ?? 0) + 1));
  return [...counts].filter(([, count]) => count > 1).map(([id]) => id);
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
      [12, "もっと見る（あと 70か所）", "押した丸の中の 82か所"],
      "82か所：最初は12か所＋［もっと見る（あと 70か所）］"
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
    assertEqual([box().querySelectorAll(".seichi-map-cluster-list .seichi-card").length, main.querySelector("#seichi-map-cluster-more")?.textContent], [24, "もっと見る（あと 58か所）"], "［もっと見る］で次の12か所");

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
    [counts.unknownAll, counts.noVisit, counts.unknownOnly + counts.wideArea + counts.noVisit, counts.total, located + counts.total],
    [unknownPrecision, noVisit, counts.total, index.entries.length - located, index.entries.length],
    "数え方：位置の詳細が分からない（全部）＝データの集計の位置不明・内訳の足し算＝合計・ピンのある数＋ピンの無い数＝全部"
  );
  // 今のデータ（2026-12-05・262か所）：位置不明 21（うち訪問をおすすめしない 7）・訪問をおすすめしない 12 → 地図に出さない 26 ＝ 14 ＋ 12
  //   （v5 で足した2か所：御殿場市民会館＝ピンあり／加藤学園 御殿場キャンパス＝訪問をおすすめしない・位置も不明 → 訪問をおすすめしない・位置不明が1つずつ増える）
  // 【v437 海外】島・都市・国までの「広い範囲の情報」（wideArea）を分けて数える。
  //   2026-12-05 に海外の 21か所（検証済み）を足した：島4・都市3・地域1・国の1＝広い範囲 9（どれも海外）。施設まで分かる 12か所はピンあり
  //   → 地図に出さない 35 ＝ 位置が分からない 14 ＋ 広い範囲 9 ＋ 自由に入れるとは限らない 12（位置不明は全部で 30 ＝ 21 ＋ 9）
  // 【v440 SNS】位置が分からない場所が3つ増えた（ゆめタウン南行橋・PGMゴルフアカデミー銀座・FIRST AIRLINES：住所・番地を確かめられず、ピンを出さない）→ 39 ＝ 18 ＋ 9 ＋ 12
  // 【v440 R-18】私的な場所の見直しで PGMゴルフアカデミー銀座（位置不明）を外した → 38 ＝ 17 ＋ 9 ＋ 12（位置不明は全部で 33）
  assertEqual(counts, { total: 38, unknownOnly: 17, wideArea: 9, wideAreaOverseas: 9, noVisit: 12, noVisitUnknown: 7, unknownAll: 33 }, "今のデータ：地図に出さない 38か所（v440 R-18 で位置不明の PGM を外した）＝位置が分からない 17＋広い範囲の情報 9（海外）＋自由に入れるとは限らない 12（うち 7 は位置も不明。位置不明は全部で 33）");
  const screen = setupSeichiScreenForTest();
  try {
    openSeichi({ returnScreen: "start" });
    screen.main.querySelector('[data-seichi-tab="map"]').click();
    const note = screen.main.querySelector("#seichi-map-unknown");
    assertEqual(
      [note?.hidden, note?.querySelector(".seichi-map-unknown-title")?.textContent.startsWith("地図にピンを出していない場所：38か所"), [...note.querySelectorAll("li")].map((item) => item.textContent)],
      [false, true, ["位置の詳細が分からない 17か所", "島・都市・国までしか分からない（広い範囲の情報）9か所（海外）", "一般の人が自由に入れるとは限らない 12か所（うち 7か所は位置も分からない）"]],
      "地図の下：合計（38か所）を先に、内訳は足し算で合うように"
    );
    // 絞り込み（関東）でも、合計と内訳が合う
    const kanto = filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, region: "関東" });
    const kantoCounts = countNotOnMap(kanto);
    assertEqual(kantoCounts.unknownOnly + kantoCounts.noVisit, kantoCounts.total, "絞り込んだ結果でも、内訳の足し算＝合計");
  } finally {
    screen.cleanup();
  }
}

// ---- 3. 場所の写真（CONTRACTS B）・作品を選んだときに別の動画のサムネイルを出さない ----
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

// テスト用の仮の写真（本物の写真ではない。ファイルは無いので、読み込めないときの絵への切り替えも確かめられる）
export function testSpotPhoto(spotId, extra = {}) {
  return {
    spotId,
    file: `assets/seichi-photos/test-${spotId}.webp`,
    width: 640,
    height: 427,
    alt: "テスト用の外観の写真",
    author: "テストの作者",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceTitle: "File:Test.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Test.jpg",
    changes: "縮小・切り抜き",
    subject: "exterior",
    verifiedBy: "verifier",
    ...extra,
  };
}

// MV・作品から探す → 作品の種類のたなを順に見て、その作品を開く
function openWorkFromShelves(main, workKey) {
  main.querySelector("#seichi-mv-hero").click();
  const shelfIds = [...main.querySelectorAll("#seichi-work-shelves [data-shelf]")].map((chip) => chip.dataset.shelf);
  for (const shelfId of shelfIds) {
    main.querySelector(`#seichi-work-shelves [data-shelf="${shelfId}"]`).click();
    const row = [...main.querySelectorAll(".seichi-work-row")].find((element) => element.dataset.workKey === workKey);
    if (row) {
      row.click();
      return true;
    }
  }
  return false;
}

function showAllUntil(main, spotId) {
  main.querySelector("#seichi-show-all").click();
  const card = () => main.querySelector(`#seichi-results .seichi-card[data-spot-id="${spotId}"]`);
  while (!card() && main.querySelector("#seichi-results-more")) main.querySelector("#seichi-results-more").click();
  return card();
}

async function runSpotPhotoTests() {
  console.log("--- v437 聖地巡礼：場所の写真（CONTRACTS B）・作品の画像の出し方 ---");
  // データの形
  const knownSpotIds = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  const real = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS, { knownSpotIds });
  assertEqual([Array.isArray(SEICHI_SPOT_PHOTOS), /^\d{4}-\d{2}-\d{2}$/.test(SEICHI_SPOT_PHOTOS_CHECKED_ON), real.rejected], [true, true, []], "場所の写真のデータ：配列・確認日・形に合わない行が無い（知らない場所の写真も無い）");
  assertEqual(SEICHI_SPOT_PHOTOS.every((photo) => String(photo.file).startsWith("assets/seichi-photos/")), true, "写真のファイルはリポジトリの assets/seichi-photos/ の中だけ（外の URL を読まない）");
  const bad = [
    testSpotPhoto("tokyo-dome", { file: "https://upload.wikimedia.org/x.jpg" }),
    testSpotPhoto("tokyo-dome", { license: "CC BY-NC 4.0" }),
    testSpotPhoto("tokyo-dome", { author: "" }),
    testSpotPhoto("tokyo-dome", { sourceUrl: "https://example.com/x" }),
    testSpotPhoto("tokyo-dome", { changes: undefined }),
    testSpotPhoto("no-such-spot"),
  ];
  const checked = normalizeSpotPhotos(bad, { knownSpotIds });
  assertEqual([checked.bySpot.size, checked.rejected.length], [0, 6], "形に合わない写真は出さない（外の URL・NC ライセンス・作者なし・出典が Commons でない・改変の欄なし・知らない場所）");
  assertEqual(
    [spotPhotoProblems(testSpotPhoto("tokyo-dome")), spotPhotoProblems(testSpotPhoto("tokyo-dome", { license: "Public domain", licenseUrl: "" })), spotPhotoProblems(testSpotPhoto("tokyo-dome", { license: "CC BY-SA 2.1 jp" }))],
    [[], [], []],
    "受け付けるライセンス：CC BY-SA 4.0・Public domain（ライセンスの URL なし）・国別の版"
  );
  // 閉館前・建て替え前などの写真は、札で分かるように（alt の言葉から）
  assertEqual(
    [spotPhotoPeriodNote({ alt: "閉館前の Zepp Tokyo の入口（夜）" }), spotPhotoPeriodNote({ alt: "建て替え前の日比谷野外大音楽堂の舞台（2019年）" }), spotPhotoPeriodNote({ alt: "北海きたえーるの外観" }), spotPhotoElement(testSpotPhoto("tokyo-dome", { alt: "閉館前の会場" })).querySelector(".seichi-spot-photo-badge")?.textContent],
    ["閉館前の写真", "建て替え前の写真", "", "閉館前の写真"],
    "閉館前・建て替え前の写真は、札に「閉館前の写真」など（ふつうは「写真」）"
  );
  // 【2026-12-05 v437・CONTRACTS B2】＝LOVE がいた場所（場面・公演）に近い写真の印 sceneMatch（省略可）
  const sceneSpot = testSpotPhoto("tokyo-dome", { sceneMatch: { appearanceId: "x--y", level: "same-spot", note: "テスト" } });
  const scenePart = testSpotPhoto("tokyo-dome", { sceneMatch: { appearanceId: "x--y", level: "same-facility-part" } });
  assertEqual(
    [
      spotPhotoProblems(sceneSpot),
      spotPhotoProblems(testSpotPhoto("tokyo-dome", { sceneMatch: { appearanceId: "x--y", level: "somewhere" } })).length,
      spotPhotoProblems(testSpotPhoto("tokyo-dome", { sceneMatch: { level: "same-spot" } })).length,
      spotPhotoElement(sceneSpot).querySelector(".seichi-spot-photo-badge")?.textContent,
      spotPhotoElement(scenePart).querySelector(".seichi-spot-photo-badge")?.textContent,
      spotPhotoElement(sceneSpot).dataset.scene,
      spotPhotoElement(testSpotPhoto("tokyo-dome", { alt: "閉館前の会場", sceneMatch: { appearanceId: "x--y", level: "same-spot" } })).querySelector(".seichi-spot-photo-badge")?.textContent,
      spotPhotoElement(sceneSpot, { badgeText: "島の写真" }).querySelector(".seichi-spot-photo-badge")?.textContent,
      spotPhotoCreditElement(sceneSpot).textContent.includes("＝LOVE の場面・公演があった場所の写真です（同じ時に撮った写真ではありません）"),
      spotPhotoCreditElement(testSpotPhoto("tokyo-dome")).textContent.includes("＝LOVE の場面"),
    ],
    [[], 1, 1, "場面の場所の写真", "場面の近くの写真", "same-spot", "閉館前の写真", "島の写真", true, false],
    "場面に近い写真：形の確かめ・札（場面の場所の写真／場面の近くの写真。閉館前・島の写真の札が先）・出典に「同じ時に撮った写真ではありません」"
  );
  const sw = await fetchText("sw.js");
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  assertEqual([shell.includes('"./js/seichiPlacePhoto.js"'), shell.includes('"./js/data/seichiSpotPhotos.js"'), /"\.\/assets\/seichi-photos\//.test(shell)], [true, true, false], "Service Worker：部品とデータは事前キャッシュに入れる・写真の画像は入れない");

  const screen = setupSeichiScreenForTest();
  const { main, spotBox } = screen;
  const usjCard = () => main.querySelector('#seichi-results .seichi-card[data-spot-id="universal-studios-japan"]');
  // 【v440 R-18】USJ の SNS の登場（齋藤樹愛羅のユニハロ）は私的な旅行として外した。SNS の投稿を選んだときの確かめは、
  //   同じく SNS と公式の動画の両方がある群馬サファリパーク（大谷映美里 Instagram／公式の動画）で行う
  // 【v441】群馬サファリパークの Instagram の近況投稿（私的な外出）も外したので、SNS の投稿と公式の動画の両方がある
  //   スペースセンター・ヒューストン（大場花菜 公式X＝公式の遠征中の投稿／公式の動画）で確かめる
  const snsCard = () => main.querySelector('#seichi-results .seichi-card[data-spot-id="space-center-houston"]');
  try {
    // 本人のスクリーンショット 7abfefd3：Instagram の投稿を選ぶと、カードに別の動画のサムネイルが出ていた（当時は USJ。v440 R-18 で群馬サファリパークに置き換え）
    // （場所の写真が無いときの②③の決まりを確かめるため、ここでは場所の写真を空にする。本物の写真があるときは下で確かめる）
    setSpotPhotosForTest([]);
    const insta = SEICHI_APPEARANCES.find((item) => item.appearanceId === "space-center-houston--oba-x-2024");
    openSeichi({ returnScreen: "start" });
    assertEqual(openWorkFromShelves(main, workKeyOf(insta)), true, "MV・作品から探す → SNS の投稿（大場花菜 公式X）を選ぶ");
    assertEqual(
      [getSeichiUiStateForTest().view, Boolean(snsCard()), Boolean(snsCard()?.querySelector(".seichi-card-visual .seichi-thumb")), Boolean(snsCard()?.querySelector(".seichi-card-visual .seichi-art"))],
      ["work", true, false, true],
      "SNS の投稿を選んだとき：カードに別の動画（同じ場所の YouTube）のサムネイルを出さない（場所の種類の絵）"
    );
    assertEqual(snsCard()?.querySelector(".seichi-card-works")?.textContent.includes("大場花菜 公式X"), true, "カードの作品の行は、選んだ作品");
    // 動画の作品（ユニ春ライブ2024）を選んだときは、その作品の動画のサムネイル
    const unihaaru = SEICHI_APPEARANCES.find((item) => item.appearanceId === "universal-studios-japan--unihaaru-live-2024");
    // 【v467 pp14】YouTube の画像は同意のあとだけ読む。ここは同意のあとの形を確かめる（メモリーだけで同意。端末の印には書かない）
    saveYoutubeConsent(null);
    try {
      openSeichi({ returnScreen: "start" });
      openWorkFromShelves(main, workKeyOf(unihaaru));
      assertEqual(usjCard()?.querySelector('.seichi-card-visual [data-visual="video-thumb"] img')?.getAttribute("src"), "https://img.youtube.com/vi/L8mZa1izUWI/mqdefault.jpg", "動画の作品を選んだとき：その作品の動画のサムネイル");
    } finally {
      resetYoutubeConsentMemoryForTest();
    }
    openSeichi({ returnScreen: "start" });
    openWorkFromShelves(main, workKeyOf(unihaaru));
    assertEqual(usjCard()?.querySelector('.seichi-card-visual img[src*="youtube"]') ?? null, null, "v467 同意の前：動画の作品を選んでも、YouTube の画像は読まない（種類の絵）");
    // 作品を選んでいない一覧：関係する動画のサムネイル（【v474】「関連動画」の札・この場所の写真ではない説明）
    // 【v474 seichi】v473 までは、同意の前でも「写真なし」の印に動画の目印（data-visual="video-thumb"・説明の title）を付けていて、
    //   一覧の下の説明にも「動画」＝… が出ていた（画像は読まないが説明だけ動画）。この確かめも同意の前に流れていた。今は同意のあとで確かめ、同意の前は「写真なし」
    saveYoutubeConsent(null);
    try {
      openSeichi({ returnScreen: "start" });
      const videoVisual = showAllUntil(main, "universal-studios-japan")?.querySelector('[data-visual="video-thumb"]');
      assertEqual([Boolean(videoVisual), videoVisual?.title.includes("この場所の写真ではありません"), main.querySelector(".seichi-visual-note")?.textContent.includes("「関連動画」＝この場所が出てくる公式の動画のサムネイル")], [true, true, true], "作品を選んでいない一覧：動画のサムネイル（【v474】「関連動画」の札・説明）");
    } finally {
      resetYoutubeConsentMemoryForTest();
    }
    openSeichi({ returnScreen: "start" });
    const beforeConsent = showAllUntil(main, "universal-studios-japan")?.querySelector(".seichi-card-visual")?.firstElementChild;
    assertEqual([beforeConsent?.dataset.visual, beforeConsent?.querySelectorAll("img").length, Boolean(beforeConsent?.title)], ["no-photo", 0, false], "【v474】同意の前：「写真なし」の印だけ（動画の目印・説明を付けない）");

    // 本物のデータ（調査の下書き）：スペースセンター・ヒューストンには場所の写真がある → SNS の投稿を選んでも、出るのは場所の写真（別の動画のサムネイルではない）
    setSpotPhotosForTest(null);
    if (spotPhotoOf("space-center-houston")) {
      openSeichi({ returnScreen: "start" });
      openWorkFromShelves(main, workKeyOf(insta));
      assertEqual([Boolean(snsCard()?.querySelector('[data-visual="spot-photo"]')), Boolean(snsCard()?.querySelector(".seichi-thumb"))], [true, false], "本物のデータ：SNS の投稿を選んだカードは場所の写真（動画のサムネイルを出さない）");
    }
    // 仮の写真データ：カード・詳細・地図のプレビューに場所の写真（①が②より先）
    setSpotPhotosForTest([testSpotPhoto("universal-studios-japan"), testSpotPhoto("space-center-houston"), testSpotPhoto("makuhari-event-hall", { license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", changes: "" })]);
    assertEqual([Boolean(spotPhotoOf("universal-studios-japan")), spotPhotoOf("tokyo-dome")], [true, null], "仮のデータに差し替え");
    openSeichi({ returnScreen: "start" });
    const photoImg = showAllUntil(main, "universal-studios-japan")?.querySelector('.seichi-card-visual [data-visual="spot-photo"] img');
    assertEqual(
      [photoImg?.getAttribute("src"), photoImg?.loading, photoImg?.alt, usjCard()?.querySelector(".seichi-spot-photo-badge")?.textContent, Boolean(usjCard()?.querySelector(".seichi-thumb")), main.querySelector(".seichi-visual-note")?.textContent.includes("「写真」＝この場所の写真")],
      ["assets/seichi-photos/test-universal-studios-japan.webp", "lazy", "", "写真", false, true],
      "カード：場所の写真（遅延読み込み・「写真」の札・動画のサムネイルより先）"
    );
    assertEqual([...main.querySelectorAll("#seichi-results img")].filter((image) => image.loading !== "lazy").length, 0, "一覧の画像はすべて遅延読み込み（開いただけで全部を読まない）");
    // 作品（SNS の投稿）を選んでいても、場所の写真は出す（場所そのものの写真なので、作品の画像には見えない）
    openSeichi({ returnScreen: "start" });
    openWorkFromShelves(main, workKeyOf(insta));
    assertEqual(Boolean(snsCard()?.querySelector('[data-visual="spot-photo"]')), true, "SNS の投稿を選んでいても、場所の写真は出す");
    // 詳細：大きな写真と出典（作者・ライセンス・元のページ・改変）
    snsCard().querySelector(".seichi-card-open").click();
    const credit = spotBox.querySelector("#seichi-spot-photo-credit");
    assertEqual(
      [
        Boolean(spotBox.querySelector('.seichi-spot-hero-visual [data-visual="spot-photo"] img[alt="テスト用の外観の写真"]')),
        credit?.textContent.includes("テストの作者"),
        [...(credit?.querySelectorAll("a") ?? [])].map((a) => a.getAttribute("href")),
        credit?.textContent.includes("改変：縮小・切り抜き"),
        Boolean(spotBox.querySelector("#seichi-spot-hero-caption")),
      ],
      [true, true, ["https://creativecommons.org/licenses/by-sa/4.0/", "https://commons.wikimedia.org/wiki/File:Test.jpg"], true, false],
      "詳細：場所の写真（何が写っているかの alt）と出典（作者・ライセンス・元のページ・改変）。動画のサムネイルの説明は出さない"
    );
    assertEqual([...(credit?.querySelectorAll("a") ?? [])].every((a) => a.target === "_blank" && a.rel.includes("noopener")), true, "出典のリンクは新しいタブ（元のページへ情報を渡さない）");
    // 読み込めないとき：種類の絵に戻し、出典の文も外す
    spotBox.querySelector('.seichi-spot-hero-visual [data-visual="spot-photo"] img').dispatchEvent(new Event("error"));
    assertEqual([Boolean(spotBox.querySelector(".seichi-spot-hero-visual .seichi-art")), Boolean(spotBox.querySelector("#seichi-spot-photo-credit"))], [true, false], "写真を読み込めないとき：種類の絵に戻す（出典の文も外す）");
    // 地図のプレビュー（地図のライブラリは読まない。詳細の［アプリの地図で見る］から）
    openSeichi({ returnScreen: "start" });
    showAllUntil(main, "makuhari-event-hall").querySelector(".seichi-card-open").click();
    [...spotBox.querySelectorAll("button")].find((button) => button.textContent.includes("アプリの地図で見る")).click();
    const preview = main.querySelector('.seichi-map-preview[data-spot-id="makuhari-event-hall"]');
    assertEqual([Boolean(preview?.querySelector('[data-visual="spot-photo"] img')), preview?.querySelector(".seichi-map-preview-credit")?.textContent], [true, "写真：テストの作者（CC0）／Wikimedia Commons"], "地図のプレビュー：場所の写真と短い出典");
  } finally {
    setSpotPhotosForTest(null);
    screen.cleanup();
  }
}

// ---- 4. 参考写真と比べる（左右の大きな枠・1回で保存・フォトスタジオ〈CONTRACTS A〉） ----
async function makeImage(width, height, hue = 330) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = `hsl(${hue}, 70%, 70%)`;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#fff";
  context.fillRect(width * 0.3, height * 0.3, width * 0.4, height * 0.3);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  canvas.width = 0;
  return new File([blob], `photo-${width}x${height}.jpg`, { type: "image/jpeg" });
}

function setFile(input, file) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

function photoScreenForTest({ studioEntry = null } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const seichiStore = createSeichiStore(createMemoryStorage());
  const photoStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const ctx = {
    storage: createMemoryStorage(), // 【v438】並べ方の記憶（テストのページの localStorage を使わない）
    elements: { content, title, backButton: document.createElement("button") },
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => ({ spotId, name: "幕張メッセ", place: "千葉県千葉市美浜区", status: "confirmed", memberNames: [], works: [{ appearanceId: "a1", kind: "mv", kindLabel: "MV", title: "テストの MV", date: null, videoUrl: "https://www.youtube.com/watch?v=abc", timeLabel: "", postUrl: null, scene: "", recreate: null }] }),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore,
    photoStore,
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    mediaDevices: null,
    loadPhotoStudioEntry: studioEntry ? async () => studioEntry : async () => ({}),
  };
  initSeichiPhotoScreen(ctx);
  return {
    content,
    title,
    seichiStore,
    photoStore,
    ctx,
    cleanup: () => {
      closeOverlayCamera("test");
      document.getElementById("seichi-cmp-zoom")?.remove();
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function runCompareTests() {
  console.log("--- v437 聖地巡礼：参考写真と比べる（左右の大きな枠・1回で保存・フォトスタジオで飾る） ---");
  const opened = [];
  const studio = { PHOTO_STUDIO_CREATE_READY: true, openPhotoStudio: async (mode, args) => { opened.push({ mode, args }); return true; } };
  const screen = photoScreenForTest({ studioEntry: studio });
  const { content, photoStore, seichiStore } = screen;
  try {
    openSeichiPhoto("compare", { spotId: "makuhari-event-hall", spotName: "幕張メッセ" }, { from: "seichiSpot" });
    // 開いた直後：左＝参考写真・右＝自分の写真の空の枠（押すと写真を選ぶ）。説明・細かい機能は閉じている
    const frames = [...content.querySelectorAll("#seichi-cmp-board .seichi-cmp-frame")].map((frame) => frame.dataset.frame);
    assertEqual(
      [frames, Boolean(content.querySelector('[data-frame="ref"] label.seichi-cmp-frame-face #seichi-cmp-ref-file')), Boolean(content.querySelector('[data-frame="mine"] label.seichi-cmp-frame-face #seichi-cmp-mine-file')), content.querySelector("#seichi-cmp-mine-file")?.hasAttribute("capture"), content.querySelectorAll("img").length],
      [["ref", "mine"], true, true, false, 0],
      "開いた直後：左＝参考写真・右＝自分の写真の空の枠。枠を押すと選ぶ（右は撮る・選ぶを端末が聞く）。画像はまだ無い"
    );
    assertEqual(
      [content.querySelector("#seichi-cmp-more")?.open, content.querySelector("#seichi-cmp-refs")?.open, content.querySelector("#seichi-cmp-refs summary")?.textContent, Boolean(content.querySelector("#seichi-cmp-save-quick")), content.querySelector("#seichi-cmp-board")?.compareDocumentPosition(content.querySelector("#seichi-cmp-refs")) & Node.DOCUMENT_POSITION_FOLLOWING],
      [false, false, "参考になる動画・投稿（1件）", false, Node.DOCUMENT_POSITION_FOLLOWING],
      "［詳しく比べる］と［参考になる動画・投稿］は最初は閉じて、枠より下。写真が無いうちは保存のボタンを出さない"
    );
    // 2枚を選ぶ → すぐ左右に出る
    setFile(content.querySelector("#seichi-cmp-ref-file"), await makeImage(600, 800, 200));
    await waitFor(() => content.querySelector('[data-frame="ref"] img'));
    setFile(content.querySelector("#seichi-cmp-mine-file"), await makeImage(600, 800, 330));
    await waitFor(() => content.querySelector('[data-frame="mine"] img') && content.querySelector("#seichi-cmp-save-quick"));
    assertEqual(
      [Boolean(content.querySelector('[data-frame="ref"] img')), Boolean(content.querySelector('[data-frame="mine"] img')), getSeichiPhotoUiStateForTest().compare.board, content.querySelector("#seichi-cmp-ref-status")?.textContent, [...content.querySelectorAll(".seichi-cmp-change")].length],
      [true, true, "side", "自分で選んだ参考写真（保存しません）", 2],
      "選んだらすぐ左右の枠に出る（縦の写真は左右）・参考写真は保存しないと分かる・［写真を変える］"
    );
    assertEqual(duplicateIds(content), [], "比べる画面の中に同じ id が2つ無い（［写真を変える］の入力と枠の入力が重ならない）");
    // 写真を押すと拡大（アプリ共通のモーダル：端末の戻るで閉じる）。2枚を並べて全画面でも
    content.querySelector('[data-frame="mine"] .seichi-cmp-frame-face').click();
    const zoom = document.getElementById("seichi-cmp-zoom");
    assertEqual([zoom?.classList.contains("modal-overlay"), zoom?.querySelector(".seichi-cmp-zoom-body img")?.alt, Boolean(document.getElementById("seichi-cmp-zoom-close"))], [true, "自分の写真", true], "写真を押すと大きく見る（閉じるボタンの id は -close で終わる）");
    zoom.querySelector('[data-zoom="both"]').click();
    assertEqual(zoom.querySelectorAll(".seichi-cmp-zoom-body.is-both img").length, 2, "全画面で2枚を並べて比べる");
    document.getElementById("seichi-cmp-zoom-close").click();
    assertEqual(document.getElementById("seichi-cmp-zoom"), null, "閉じる");
    // 並べ方を変える（上下）
    content.querySelector('[data-board="stack"]').click();
    assertEqual(content.querySelector("#seichi-cmp-board")?.classList.contains("is-stack"), true, "上下に並べる");
    // ［マイ巡礼に保存］1回で保存（今日・同じ日の行った記録があればつなぐ）。参考写真は保存しない
    const today = todayInJapan();
    const visit = seichiStore.addVisit("makuhari-event-hall", { date: today, method: "manual" });
    content.querySelector("#seichi-cmp-save-quick").click();
    await waitFor(() => content.querySelector("#seichi-cmp-save-message"));
    let photos = await photoStore.list();
    assertEqual([photos.length, photos[0]?.date, photos[0]?.visitId === visit.visitId, photos[0]?.memo, Boolean(content.querySelector("#seichi-cmp-save-quick")), content.querySelector("#seichi-cmp-save-message")?.textContent.startsWith("マイ巡礼に保存しました")], [1, today, true, "", false, true], "［マイ巡礼に保存］1回で保存（今日・同じ日の行った記録につなぐ・メモなし）。もう一度押すボタンは出さない");
    // ［フォトスタジオで飾る］：保存した写真の id で、入力済みで開く（もう一度保存しない＝複製しない）
    content.querySelector("#seichi-cmp-frame").click();
    await waitFor(() => opened.length > 0);
    photos = await photoStore.list();
    assertEqual(
      [opened[0]?.mode, opened[0]?.args.source, opened[0]?.args.template, opened[0]?.args.photo, opened[0]?.args.fields.placeName, opened[0]?.args.fields.spotId, opened[0]?.args.fields.workTitle, opened[0]?.args.fields.date, photos.length, "ref" in (opened[0]?.args ?? {})],
      ["create", "seichi", "seichi-card", { kind: "seichi-photo", id: photos[0].photoId }, "幕張メッセ", "makuhari-event-hall", "テストの MV", today, 1, false],
      "フォトスタジオで飾る（CONTRACTS A）：source seichi・template seichi-card・保存した写真の id・聖地名・spotId・作品・訪問日。写真は1枚のまま・参考写真は渡さない"
    );
    // 写真1枚（日付・メモを直す）へ進んで［戻る］：比べていた2枚はそのまま（選び直さなくてよい）
    content.querySelector("#seichi-cmp-edit-saved").click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "viewer");
    goBackInSeichiPhoto();
    await waitFor(() => content.querySelector('[data-frame="ref"] img'));
    assertEqual([getSeichiPhotoUiStateForTest().mode, Boolean(content.querySelector('[data-frame="ref"] img')), Boolean(content.querySelector('[data-frame="mine"] img')), Boolean(content.querySelector("#seichi-cmp-save-message"))], ["compare", true, true, true], "写真1枚から［戻る］：比べていた2枚と「保存しました」がそのまま");
    // 比べる画面を出たら、参考写真を忘れる（保存もしない）
    goBackInSeichiPhoto();
    assertEqual([getSeichiPhotoUiStateForTest().compare, (await photoStore.list()).length], [null, 1], "比べる画面を出たら参考写真を忘れる。保存したのは自分の写真1枚だけ");
  } finally {
    screen.cleanup();
  }

  // フォトスタジオがまだ "create" に対応していないとき：今までの動き（この画面のフレーム）。保存もしない
  const fallback = photoScreenForTest({ studioEntry: { openPhotoStudio: async () => true } });
  try {
    openSeichiPhoto("compare", { spotId: "makuhari-event-hall", spotName: "幕張メッセ" }, { from: "seichiSpot" });
    setFile(fallback.content.querySelector("#seichi-cmp-mine-file"), await makeImage(800, 600, 120));
    await waitFor(() => fallback.content.querySelector("#seichi-cmp-frame"));
    assertEqual(getSeichiPhotoUiStateForTest().compare.board, "side", "【v438 ⑦】横長の写真でも、初めは左右に並べる（自動で上下にしない）");
    fallback.content.querySelector("#seichi-cmp-frame").click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "frame");
    assertEqual([getSeichiPhotoUiStateForTest().mode, (await fallback.photoStore.list()).length], ["frame", 0], "フォトスタジオの入力済みで開く仕組みが無いとき：今までのフレームで飾る（保存はしない）");
  } finally {
    fallback.cleanup();
  }
}

// ---- 5. 好きな深さで使う（押すだけで行った・行きたいと行ったの見分け・ふり返り・近くの聖地） ----
async function runDepthTests() {
  console.log("--- v437 聖地巡礼：好きな深さで使う（行った・ふり返り・近くの聖地） ---");
  // 計算
  const memoryStore = createSeichiStore(createMemoryStorage());
  const visitable = index.entries.filter((entry) => entry.spot.visit !== "no-visit");
  let regions = buildRegionProgress(index, memoryStore);
  assertEqual(
    [regions.reduce((sum, item) => sum + item.total, 0), visitable.length, regions.every((item) => item.prefectures.reduce((sum, pref) => sum + pref.total, 0) === item.total), regions.map((item) => item.region)[0]],
    [visitable.length, index.entries.length - countNotOnMap(index.entries).noVisit, true, "北海道"],
    "地域ごとの数：訪問をおすすめしない場所は数えない・都道府県の足し算＝地域・北から"
  );
  memoryStore.addVisit("makuhari-event-hall", { date: "2026-11-03" });
  memoryStore.addVisit("makuhari-event-hall", { date: "2026-12-01" });
  memoryStore.addVisit("zozo-marine-stadium", { date: "2026-12-01", memo: "試合の日" });
  const noVisitSpot = index.entries.find((entry) => entry.spot.visit === "no-visit");
  memoryStore.addVisit(noVisitSpot.id, { date: "2026-10-10" });
  regions = buildRegionProgress(index, memoryStore);
  const kanto = regions.find((item) => item.region === "関東");
  assertEqual([kanto.visited, kanto.prefectures.find((pref) => pref.prefecture === "千葉県").visited], [2, 2], "行った数：同じ場所に2回行っても1・訪問をおすすめしない場所の記録は数えない");
  const works = buildWorkProgress(index, memoryStore, { kinds: ["mv"] });
  assertEqual([works.length > 0, works.every((work) => work.kind === "mv"), works.every((work) => work.total === work.spotIds.length && work.visited <= work.total), works.every((work, i) => i === 0 || works[i - 1].visited >= work.visited)], [true, true, true, true], "作品（MV）ごとの数：行った数の多い順");
  const timeline = buildVisitTimeline(index, memoryStore);
  assertEqual([timeline.map((month) => month.label), timeline[0].items.length], [["2026年12月", "2026年11月", "2026年10月"], 2], "日付のふり返り：月ごと・新しい順（行った記録はどれも残す）");
  const near = nearestVisitableEntries(index, MAKUHARI, 10);
  assertEqual([near.length, near.every((item) => item.entry.located && item.entry.spot.visit !== "no-visit"), near.every((item, i) => i === 0 || near[i - 1].distance <= item.distance), nearestVisitableEntries(index, null)], [10, true, true, []], "近くの聖地：位置が分かる・訪問できる場所だけを近い順に（現在地が無ければ空）");

  // 画面
  const screen = setupSeichiScreenForTest();
  const { main, spotBox, spotBack, back, callbacks } = screen;
  callbacks.geolocation = { getCurrentPosition: (success) => setTimeout(() => success({ coords: { latitude: MAKUHARI.lat, longitude: MAKUHARI.lng, accuracy: 30 } }), 0) };
  try {
    // 地図：ピンの意味の凡例（行きたい＝♥・行った＝✓。色だけに頼らない）
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    assertEqual([...main.querySelectorAll("#seichi-map-legend li")].map((item) => item.textContent), ["確認済み", "推定", "行きたい", "行った"], "地図の下にピンの凡例");
    const pinMarks = await measureInFrame(main, 390, (doc, win) => ["is-wish", "is-visited", ""].map((state) => win.getComputedStyle(doc.querySelector(`#seichi-map-legend .seichi-pin-wrap${state ? `.${state}` : ""} .seichi-pin`), "::after").content));
    assertEqual(pinMarks, ['"♥"', '"✓"', '""'], "ピンの形：行きたいは ♥・行ったは ✓（ふつうのピンは白い点）");

    // 詳細の［✓ 行った］1回で今日の記録 → マイ巡礼のふり返りに出る
    main.querySelector('[data-seichi-tab="search"]').click();
    main.querySelector("#seichi-show-all").click();
    while (!main.querySelector('#seichi-results .seichi-card[data-spot-id="makuhari-event-hall"]') && main.querySelector("#seichi-results-more")) main.querySelector("#seichi-results-more").click();
    main.querySelector('#seichi-results .seichi-card[data-spot-id="makuhari-event-hall"] .seichi-card-open').click();
    spotBox.querySelector("#seichi-spot-visit-toggle").click();
    assertEqual([callbacks.store.visitsOf("makuhari-event-hall").length, callbacks.store.visitsOf("makuhari-event-hall")[0]?.date], [1, todayInJapan()], "［✓ 行った］1回で今日の記録");
    spotBox.querySelector("#seichi-visit-edit-new").click();
    spotBox.querySelector("#seichi-visit-edit-date").value = "2026-11-03";
    spotBox.querySelector("#seichi-visit-edit-memo").value = "初めて";
    spotBox.querySelector("#seichi-visit-edit-save").click();
    assertEqual([callbacks.store.visitsOf("makuhari-event-hall").length, callbacks.store.visitsOf("makuhari-event-hall")[0]?.date, callbacks.store.visitsOf("makuhari-event-hall")[0]?.memo], [1, "2026-11-03", "初めて"], "［日付・メモを変える］で、その記録を直す（記録は増えない）");
    spotBack.click();
    main.querySelector('[data-seichi-tab="my"]').click();
    const chiba = () => main.querySelector('#seichi-review-regions .seichi-review-pref[data-prefecture="千葉県"]');
    // 【v437 仕上げ】最初は「行った 1 / 全体」の帯だけ。［地域ごと］を押すと開く
    assertEqual([main.querySelector("#seichi-review-summary")?.textContent.includes(`1 / ${visitable.length}`), Boolean(chiba()), main.querySelector("#seichi-review-body")?.hidden], [true, false, true], "マイ巡礼のふり返り：最初は行った 1 / 全体の帯だけ（地域・作品・日付は閉じている）");
    main.querySelector('#seichi-review-tabs [data-review="region"]').click();
    assertEqual([chiba()?.querySelector(".seichi-review-count")?.textContent.startsWith("1 / "), main.querySelector("#seichi-review-body")?.hidden], [true, false], "マイ巡礼のふり返り（地域）：押すと開く。都道府県ごとにも");
    // 都道府県を押す → その一覧 → ［戻る］でマイ巡礼へ
    chiba().click();
    assertEqual([getSeichiUiStateForTest().tab, getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.prefecture], ["search", "results", "千葉県"], "都道府県を押すと、その聖地の一覧");
    back.click();
    assertEqual([getSeichiUiStateForTest().tab, getSeichiUiStateForTest().filters.prefecture], ["my", ""], "［戻る］でマイ巡礼へ（さがすのトップではなく）");
    // タブで移ったあとは、古い「マイ巡礼へ戻る」を使わない（ふつうの［戻る］＝さがすのトップへ）
    chiba().click();
    main.querySelector('[data-seichi-tab="search"]').click();
    back.click();
    assertEqual([getSeichiUiStateForTest().tab, getSeichiUiStateForTest().view], ["search", "hub"], "タブで移ったあとの［戻る］は、ふつうどおり さがすのトップへ");
    main.querySelector('[data-seichi-tab="my"]').click();
    // 作品（MV）・日付と写真
    main.querySelector('#seichi-review-tabs [data-review="work"]').click();
    assertEqual(main.querySelectorAll("#seichi-review-works .seichi-review-work").length > 0, true, "作品（MV）ごとの行った数");
    main.querySelector('#seichi-review-tabs [data-review="date"]').click();
    const visitRow = main.querySelector('#seichi-review-timeline .seichi-review-visit[data-spot-id="makuhari-event-hall"]');
    // 【v438】日ごとにまとめる（日付は、その日のまとまりの見出し）
    assertEqual([main.querySelector(".seichi-review-month")?.textContent, visitRow?.closest(".seichi-review-day")?.querySelector(".seichi-review-visit-date")?.textContent.startsWith("11月3日"), visitRow?.textContent.includes("初めて")], ["2026年11月", true, true], "日付のふり返り：月ごと・日ごとに、日付・場所・メモ");
    // 近くの聖地（押したときだけ現在地）
    assertEqual([main.querySelectorAll("#seichi-my-near-list .seichi-card").length, getSeichiUiStateForTest().origin], [0, null], "近くの聖地：押すまで現在地を使わない");
    main.querySelector("#seichi-my-near-button").click();
    await waitFor(() => main.querySelectorAll("#seichi-my-near-list .seichi-card").length > 0);
    const nearCards = [...main.querySelectorAll("#seichi-my-near-list .seichi-card")];
    assertEqual([nearCards.length, nearCards.every((card) => card.querySelector(".seichi-card-distance")), main.querySelector("#seichi-my-near-message")?.textContent.includes("保存していません")], [10, true, true], "押すと近い順に10か所（距離つき）。位置は保存しない");
    assertEqual([duplicateIds(main), duplicateIds(spotBox)], [[], []], "マイ巡礼・詳細の中に同じ id が2つ無い");
    callbacks.navigate("start");
    assertEqual(getSeichiUiStateForTest().origin, null, "モードを出たら現在地を忘れる");
  } finally {
    screen.cleanup();
  }
}

export async function runSeichiUx4Tests() {
  await runMapClusterTests();
  await runNotOnMapCountTests();
  await runSpotPhotoTests();
  await runCompareTests();
  await runDepthTests();
}
