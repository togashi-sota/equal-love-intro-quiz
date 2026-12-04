// 【2026-12-04 v437】聖地巡礼の画面の直し（地図のまとまりの一覧・場所の写真・参考写真と比べる・好きな深さで使う）のテスト。
// ・地図の数字のまとまりの一覧：本人の iPhone で潰れた 9か所・82か所を再現し、320・375・390・430px の幅（iframe の中で本物の CSS）で
//   どのカードも中身の高さより低くない・横にはみ出さない・♡ が文字と重ならない、を確かめる
// 本物の位置情報・地図（Leaflet・地図の画像）・YouTube の画像は使わない（画像の読み込みは、テストのページの外へは出さない）。
import { initSeichiScreen, openSeichi, selectMapClusterForTest, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { buildSeichiIndex, distanceMeters, countNotOnMap, filterSeichiEntries, DEFAULT_SEICHI_FILTERS, workKeyOf } from "../js/seichiModel.js";
import { SEICHI_SPOT_PHOTOS, SEICHI_SPOT_PHOTOS_CHECKED_ON } from "../js/data/seichiSpotPhotos.js";
import { normalizeSpotPhotos, spotPhotoProblems, setSpotPhotosForTest, spotPhotoOf } from "../js/seichiPlacePhoto.js";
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
  const sw = await fetchText("sw.js");
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  assertEqual([shell.includes('"./js/seichiPlacePhoto.js"'), shell.includes('"./js/data/seichiSpotPhotos.js"'), /"\.\/assets\/seichi-photos\//.test(shell)], [true, true, false], "Service Worker：部品とデータは事前キャッシュに入れる・写真の画像は入れない");

  const screen = setupSeichiScreenForTest();
  const { main, spotBox } = screen;
  const usjCard = () => main.querySelector('#seichi-results .seichi-card[data-spot-id="universal-studios-japan"]');
  try {
    // 本人のスクリーンショット 7abfefd3：Instagram の投稿（初めてのユニハロ）を選ぶと、USJ のカードに別の動画のサムネイルが出ていた
    const insta = SEICHI_APPEARANCES.find((item) => item.appearanceId === "universal-studios-japan--saito-insta-2026");
    openSeichi({ returnScreen: "start" });
    assertEqual(openWorkFromShelves(main, workKeyOf(insta)), true, "MV・作品から探す → SNS の投稿（齋藤樹愛羅 Instagram）を選ぶ");
    assertEqual(
      [getSeichiUiStateForTest().view, Boolean(usjCard()), Boolean(usjCard()?.querySelector(".seichi-card-visual .seichi-thumb")), Boolean(usjCard()?.querySelector(".seichi-card-visual .seichi-art"))],
      ["work", true, false, true],
      "SNS の投稿を選んだとき：USJ のカードに別の動画（ユニ春ライブ2024）のサムネイルを出さない（場所の種類の絵）"
    );
    assertEqual(usjCard()?.querySelector(".seichi-card-works")?.textContent.includes("初めてのユニハロ"), true, "カードの作品の行は、選んだ作品");
    // 動画の作品（ユニ春ライブ2024）を選んだときは、その作品の動画のサムネイル
    const unihaaru = SEICHI_APPEARANCES.find((item) => item.appearanceId === "universal-studios-japan--unihaaru-live-2024");
    openSeichi({ returnScreen: "start" });
    openWorkFromShelves(main, workKeyOf(unihaaru));
    assertEqual(usjCard()?.querySelector('.seichi-card-visual [data-visual="video-thumb"] img')?.getAttribute("src"), "https://img.youtube.com/vi/L8mZa1izUWI/mqdefault.jpg", "動画の作品を選んだとき：その作品の動画のサムネイル");
    // 作品を選んでいない一覧：関係する動画のサムネイル（「動画」の札・この場所の写真ではない説明）
    openSeichi({ returnScreen: "start" });
    const videoVisual = showAllUntil(main, "universal-studios-japan")?.querySelector('[data-visual="video-thumb"]');
    assertEqual([Boolean(videoVisual), videoVisual?.title.includes("この場所が写っている写真ではありません"), main.querySelector(".seichi-visual-note")?.textContent.includes("「動画」＝関係する公式の動画のサムネイル")], [true, true, true], "作品を選んでいない一覧：動画のサムネイル（「動画」の札・説明）");

    // 仮の写真データ：カード・詳細・地図のプレビューに場所の写真（①が②より先）
    setSpotPhotosForTest([testSpotPhoto("universal-studios-japan"), testSpotPhoto("makuhari-event-hall", { license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", changes: "" })]);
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
    assertEqual(Boolean(usjCard()?.querySelector('[data-visual="spot-photo"]')), true, "SNS の投稿を選んでいても、場所の写真は出す");
    // 詳細：大きな写真と出典（作者・ライセンス・元のページ・改変）
    usjCard().querySelector(".seichi-card-open").click();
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

export async function runSeichiUx4Tests() {
  await runMapClusterTests();
  await runNotOnMapCountTests();
  await runSpotPhotoTests();
}
