// 【2026-12-05 v438】聖地巡礼の画面の直しのテスト（本人の iPhone の意見・ChatGPT の追加指示・REQUEST_REVIEW の ⑦）。
// ・「場面を再現する」の一覧・MV 図鑑のシーンのカード：本物と同じ大きさ（320x180）の画像が入っても、絵が横に広がらず文字の列が潰れない
//   （v437 のテストは画像の src を外して測っていたので、この不具合を捕まえられなかった）
// ・近くの聖地：直線距離で近い順・位置の分からない場所／訪問をおすすめしない場所を出さない・基準を登録済みの場所にできる・20か所ずつ
// ・地域から探す：数が一覧の絞り込みと合う
// ・参考写真と比べる：初めは左右・切り替えは1つのボタン・上下を選んだら覚える（左右に戻すと消える）
import { openSeichi, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { buildSeichiIndex, buildNearList, findNearBaseSpots, buildAreaCounts, filterSeichiEntries, DEFAULT_SEICHI_FILTERS, distanceMeters } from "../js/seichiModel.js";
import { initSeichiPhotoScreen, openSeichiPhoto, getSeichiPhotoUiStateForTest, COMPARE_BOARD_KEY } from "../js/seichiPhotoScreen.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";
import { evidenceLabel, isUncertainFilming, appearanceDateText, facilityBadgeText, facilityStateInfo, photoEraBadge } from "../js/seichiEvidenceView.js";
import { normalizeSpotPhotos, setSpotPhotosForTest, spotPhotoOf, spotPhotoAltOf, spotPhotoElement } from "../js/seichiPlacePhoto.js";
import { openSpot } from "../js/seichiScreen.js";
// 【v467】YouTube の画像は同意のあとだけ読む（pp14）。白い空白の測りは「画像が入った形」を見るので、その間だけメモリーで同意する
import { saveYoutubeConsent, resetYoutubeConsentMemoryForTest } from "../js/youtubeConsentState.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}
const WIDTHS = [320, 375, 390, 430];
const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES });

// 320x180 の画像（YouTube の mqdefault と同じ大きさ）。外へは読みに行かない
function thumbDataUrl() {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const g = canvas.getContext("2d");
  g.fillStyle = "#334";
  g.fillRect(0, 0, 320, 180);
  return canvas.toDataURL("image/png");
}

// 本物の CSS の iframe（幅 width）に要素の写しを置き、画像は本物の大きさの画像にしてから測る
async function measureWithImages(source, width, measure) {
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
  const copy = source.cloneNode(true);
  copy.hidden = false;
  const src = thumbDataUrl();
  copy.querySelectorAll("img").forEach((image) => {
    image.loading = "eager";
    image.src = src;
  });
  doc.getElementById("frame-content").append(doc.adoptNode(copy));
  await waitFor(() => [...doc.querySelectorAll("img")].every((image) => image.complete && image.naturalWidth > 0), 4000);
  await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => frame.contentWindow.requestAnimationFrame(resolve)));
  try {
    return measure(doc);
  } finally {
    frame.remove();
  }
}

function rowReport(doc, selector) {
  return [...doc.querySelectorAll(selector)].slice(0, 6).map((row) => {
    const visual = row.querySelector(".seichi-card-visual").getBoundingClientRect();
    const body = row.querySelector(".seichi-card-body").getBoundingClientRect();
    return { visualW: Math.round(visual.width), bodyW: Math.round(body.width), h: Math.round(row.getBoundingClientRect().height), hasImg: Boolean(row.querySelector(".seichi-card-visual img")) };
  });
}

async function runWhiteSpaceTests() {
  console.log("--- v438 聖地巡礼：場面を再現する・MV 図鑑のシーンのカードの白い空白（本物の大きさの画像で） ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  saveYoutubeConsent(null); // メモリーだけで同意（端末の印には書かない）
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-tile="scenes"]').click();
    assertEqual([getSeichiUiStateForTest().view, main.querySelectorAll("#seichi-scene-list .seichi-scene-row").length, main.querySelector("#seichi-scene-more")?.textContent.startsWith("もっと見る")], ["scenes", 20, true], "場面を再現する：最初は20場面＋［もっと見る］（サムネイルを一度に読みすぎない）");
    for (const width of WIDTHS) {
      const rows = await measureWithImages(main, width, (doc) => rowReport(doc, "#seichi-scene-list .seichi-scene-row"));
      const bad = rows.filter((row) => row.visualW > 120 || row.visualW < 60 || row.bodyW < 120 || row.h > 320);
      assertEqual([rows.length > 0, rows.every((row) => row.hasImg), bad], [true, true, []], `場面を再現する・幅 ${width}px：画像が入っても絵は 60〜120px・文字の列は 120px 以上・1行 320px 以下（前は絵 320px・文字 0px・466〜677px）`);
    }
    // MV 図鑑のシーンのカード
    main.querySelector(".seichi-up-link").click();
    main.querySelector("#seichi-mv-hero").click();
    const song = [...main.querySelectorAll(".seichi-mv-song")].find((item) => item.querySelector(".seichi-mv-locs"));
    song.querySelector(".seichi-mv-song-open").click();
    assertEqual(main.querySelectorAll("#seichi-mv-scenes .seichi-scene-card").length > 0, true, "MV 図鑑：撮影地のある曲のシーンのカード");
    for (const width of [320, 390]) {
      const rows = await measureWithImages(main, width, (doc) => rowReport(doc, "#seichi-mv-scenes .seichi-scene-card"));
      const bad = rows.filter((row) => row.visualW > 120 || row.visualW < 60 || row.bodyW < 120 || row.h > 560); // 撮り方の案内・ボタンがあるカードは高い（前の不具合は文字の列 0px・677px）
      assertEqual(bad, [], `MV 図鑑のシーンのカード・幅 ${width}px：絵が広がらず文字の列が潰れない`);
    }
  } finally {
    resetYoutubeConsentMemoryForTest();
    screen.cleanup();
  }
}

function runNearModelTests() {
  console.log("--- v438 聖地巡礼：近くの聖地の計算（直線距離・近い順） ---");
  // 既知の座標：東京駅（35.6812, 139.7671）
  const tokyo = { lat: 35.6812, lng: 139.7671 };
  const list = buildNearList(index, tokyo);
  const distances = list.items.map((item) => item.distance);
  assertEqual(distances.every((d, i) => i === 0 || distances[i - 1] <= d), true, "近い順（距離が小さい順）に並ぶ");
  assertEqual(list.items.every((item) => item.entry.located && item.entry.spot.visit !== "no-visit"), true, "位置の分からない場所・広い範囲の場所・訪問をおすすめしない場所は入れない（架空の距離を付けない）");
  const all = index.entries.length;
  assertEqual(list.items.length + list.notLocated + list.noVisit, all, "一覧に入れた数＋位置不明・広い範囲＋訪問をおすすめしない＝全部（数が合う）");
  const first = list.items[0];
  assertEqual(Math.abs(first.distance - distanceMeters(tokyo, first.entry.spot)) < 1, true, "距離は distanceMeters（ハバーサインの式の直線距離）");
  // 東京ドーム（35.7056, 139.7519）からの直線距離はおよそ 3km（東京駅と東京ドームの間）
  const dome = index.entries.find((entry) => entry.id === "tokyo-dome");
  if (dome) assertEqual(Math.round(distanceMeters(tokyo, dome.spot) / 100) / 10 > 2 && Math.round(distanceMeters(tokyo, dome.spot) / 100) / 10 < 4, true, "東京駅→東京ドームの直線距離は 2〜4km（既知の座標で確かめる）");
  const within5 = buildNearList(index, tokyo, { maxKm: 5 });
  assertEqual([within5.items.length > 0, within5.items.every((item) => item.distance <= 5000), within5.items.length < list.items.length], [true, true, true], "距離の範囲（5km 以内）");
  const mv = buildNearList(index, tokyo, { filters: { ...DEFAULT_SEICHI_FILTERS, section: "mv" } });
  assertEqual(mv.items.every((item) => filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, section: "mv" }).some((entry) => entry.id === item.entry.id)), true, "ほかの条件（区分）は一覧・地図と同じ絞り込み");
  const okOnly = buildNearList(index, tokyo, { visitOkOnly: true });
  assertEqual(okOnly.items.every((item) => item.entry.spot.visit === "ok"), true, "一般に訪問できる場所だけ（外から見るだけの場所を外す）");
  assertEqual(buildNearList(index, null).items.length, 0, "基準が無いときは空（距離を作らない）");
  const picks = findNearBaseSpots(index, "東京ドーム");
  assertEqual([picks.length > 0, picks[0]?.spot.name.startsWith("東京ドーム"), picks.every((entry) => entry.located && entry.spot.visit !== "no-visit")], [true, true, true], "基準の場所を登録済みの場所の名前から探す（名前の先頭に当たるものを先に・ピンを出す場所だけ）");
  const areas = buildAreaCounts(index);
  const sum = areas.regions.reduce((total, region) => total + region.total, 0) + areas.countries.reduce((total, country) => total + country.total, 0);
  assertEqual(sum, all, "地域から探す：地域と海外の数の合計＝全部の場所");
  const kanto = areas.regions.find((region) => region.region === "関東");
  assertEqual(kanto.total, filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, region: "関東" }).length, "地域の数は、一覧で地域を絞ったときの数と同じ");
}

async function runNearScreenTests() {
  console.log("--- v438 聖地巡礼：ホームの［近くの聖地を探す］と近くの聖地の一覧 ---");
  const geo = { calls: 0, deny: false };
  const geolocation = {
    getCurrentPosition: (ok, ng) => {
      geo.calls += 1;
      if (geo.deny) ng({ code: 1 });
      else ok({ coords: { latitude: 35.6812, longitude: 139.7671, accuracy: 25 } });
    },
  };
  const screen = setupSeichiScreenForTest();
  const { main, callbacks } = screen;
  callbacks.geolocation = geolocation;
  const writes = [];
  const storage = callbacks.storage;
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    writes.push(`${key}=${value}`);
    setItem(key, value);
  };
  try {
    openSeichi({ returnScreen: "start" });
    const hub = main.querySelector("#seichi-search-body");
    assertEqual(hub.firstElementChild?.id, "seichi-hub-near", "ホーム：［近くの聖地を探す］がいちばん上（検索欄のすぐ下）");
    assertEqual(geo.calls, 0, "押すまで現在地を使わない");
    main.querySelector("#seichi-hub-near").click();
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card"));
    const cards = [...main.querySelectorAll("#seichi-near-list .seichi-card")];
    assertEqual([geo.calls, getSeichiUiStateForTest().view, cards.length, cards[0].querySelector(".seichi-card-distance")?.textContent.startsWith("直線 約")], [1, "near", 20, true], "押すと現在地を1回だけ使い、近い順の20か所（距離は「直線」）");
    assertEqual([Boolean(main.querySelector("#seichi-near-more")), main.querySelector("#seichi-near-filters")?.open], [true, false], "［もっと見る］あり・絞り込みは閉じている");
    assertEqual(writes.some((item) => /35\.68|139\.76/.test(item)), false, "現在地を端末に保存しない");
    assertEqual(main.querySelector("#seichi-near-note")?.textContent.includes("直線の距離"), true, "直線距離であることを書く");
    main.querySelector("#seichi-near-more").click();
    assertEqual(main.querySelectorAll("#seichi-near-list .seichi-card").length, 40, "［もっと見る］で次の20か所");
    // 断られたとき：代わりに場所を選ぶ
    screen.callbacks.navigate("start"); // モードを出る＝現在地を忘れる
    openSeichi({ returnScreen: "start" });
    geo.deny = true;
    main.querySelector("#seichi-hub-near").click();
    await waitFor(() => main.querySelector("#seichi-near-chooser"));
    assertEqual([Boolean(main.querySelector("#seichi-near-chooser")), main.querySelector("#seichi-near-status")?.textContent.includes("場所を選ぶ")], [true, true], "断られたら：代わりの探し方（現在地から・場所の名前から・地域から）");
    // 【v442 U-17】断られたときの文は短く（前は許可し直す手順まで入れて SE〜13 で6行）。手順は［許可し直すには］の折りたたみ（閉じた状態）
    const help = main.querySelector("#seichi-near-permission-help");
    assertEqual([main.querySelector("#seichi-near-status")?.textContent.length <= 60, main.querySelector("#seichi-near-status")?.textContent.includes("設定"), Boolean(help), help?.open, help?.querySelector("summary")?.textContent, help?.querySelector("p")?.textContent.length > 10], [true, false, true, false, "許可し直すには", true], "断られたら：短い文＋［許可し直すには］（閉じた折りたたみに端末ごとの手順）");
    const input = main.querySelector("#seichi-near-pick");
    input.value = "東京ドーム";
    input.dispatchEvent(new Event("input"));
    main.querySelector(".seichi-near-pick-item").click();
    const first = main.querySelector("#seichi-near-list .seichi-card");
    assertEqual([main.querySelector("#seichi-near-base")?.textContent.includes("東京ドーム"), first?.querySelector(".seichi-card-distance")?.textContent], [true, "基準にした場所"], "登録済みの場所（東京ドーム）を基準に近い順");
    // 地域から探す → 都道府県 → 一覧 →［戻る］で地域の一覧へ
    main.querySelector(".seichi-up-link").click();
    main.querySelector('[data-tile="areas"]').click();
    main.querySelector('[data-area-prefecture="千葉県"]').click();
    assertEqual([getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.prefecture], ["results", "千葉県"], "地域から探す：都道府県を押すとその一覧");
    screen.back.click();
    assertEqual(getSeichiUiStateForTest().view, "areas", "［戻る］で地域の一覧へ");
  } finally {
    screen.cleanup();
  }
}

async function makeImage(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").fillRect(0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  return new File([blob], "a.jpg", { type: "image/jpeg" });
}

async function runCompareLayoutTests() {
  console.log("--- v438 聖地巡礼：参考写真と比べる（初めは左右・切り替えは1つ・上下を覚える） ---");
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const storage = createMemoryStorage();
  const ctx = {
    storage,
    elements: { content, title, backButton: document.createElement("button") },
    navigate: (name) => {
      document.body.dataset.screen = name;
    },
    onScreenChange: () => {},
    getSpot: (spotId) => ({ spotId, name: "テストの場所", place: "", status: "confirmed", visit: "ok", recreatable: true, works: [], memberNames: [] }),
    openSpot: () => {},
    seichiStore: createSeichiStore(createMemoryStorage()),
    photoStore: createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() }),
    navigatorRef: { canShare: () => false },
    mediaDevices: undefined,
  };
  const set = (input, file) => {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change"));
  };
  try {
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("compare", { spotId: "makuhari-event-hall" }, { from: "seichiSpot" });
    set(content.querySelector("#seichi-cmp-ref-file"), await makeImage(1280, 720));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasRef);
    set(content.querySelector("#seichi-cmp-mine-file"), await makeImage(1600, 1200));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasMine);
    const toggle = () => content.querySelector("#seichi-cmp-layout-toggle");
    assertEqual([getSeichiPhotoUiStateForTest().compare.board, content.querySelector("#seichi-cmp-board")?.classList.contains("is-side"), toggle()?.textContent, content.querySelectorAll(".seichi-cmp-board-tools button").length], ["side", true, "⇅ 上下にする", 2], "横長の写真2枚でも初めは左右。切り替えは小さなボタン1つ＋［全画面］");
    toggle().click();
    assertEqual([content.querySelector("#seichi-cmp-board")?.classList.contains("is-stack"), storage.getItem(COMPARE_BOARD_KEY), toggle()?.textContent], [true, "stack", "⇆ 左右にする"], "押すと上下・選んだ並べ方を端末に覚える");
    openSeichiPhoto("compare", { spotId: "makuhari-messe" }, { from: "seichiSpot" });
    assertEqual(getSeichiPhotoUiStateForTest().compare.board, "stack", "次に開いたときも上下（覚えている）");
    set(content.querySelector("#seichi-cmp-mine-file"), await makeImage(900, 1200));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasMine);
    toggle().click();
    assertEqual([getSeichiPhotoUiStateForTest().compare.board, storage.getItem(COMPARE_BOARD_KEY)], ["side", null], "左右に戻すと記憶を消す（元の決まりに戻る＝リセット）");
    content.querySelector("#seichi-cmp-fullscreen").click();
    assertEqual(Boolean(document.getElementById("seichi-cmp-zoom")), true, "［全画面］で比べる");
    document.getElementById("seichi-cmp-zoom-close").click();
  } finally {
    root.remove();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

function runEvidenceLabelTests() {
  console.log("--- v438 聖地巡礼：CONTRACTS E の札の文字（仮のデータ） ---");
  assertEqual([evidenceLabel({ evidenceKind: "credit-only" }), evidenceLabel({ evidenceKind: "interview" }), evidenceLabel({}), isUncertainFilming({ evidenceKind: "credit-only" }), isUncertainFilming({ evidenceKind: "on-screen" })], ["撮影協力に名前あり（撮影場所かは未確認）", "取材記事で訪問", "", true, false], "E1：撮影協力・取材記事の札。項目が無ければ今までどおり（空）");
  assertEqual(
    [appearanceDateText({ date: "2018-07", datePrecision: "month" }), appearanceDateText({ date: "2018", datePrecision: "year" }), appearanceDateText({ date: "2018-07-01", datePrecision: "month", dateEstimated: true }), appearanceDateText({ date: "2024-05-03" })],
    ["2018年7月", "2018年", "2018年7月ごろ（推定）", "2024年5月3日"],
    "E2：日付の精度（月まで・年まで）と推定（ごろ〈推定〉）。精度が無ければ日まで"
  );
  const closed = { facilityState: { status: "closed", since: "2021-12", sameViewPossible: false, note: "建物は残っていません", sources: [{ label: "公式のお知らせ", url: "https://example.jp/news" }, { label: "x", url: "javascript:alert(1)" }] } };
  const info = facilityStateInfo(closed);
  assertEqual([facilityBadgeText(closed), info.title, info.lines, info.sources.length], ["閉館・同じ構図は撮れない", "閉館・閉店しています", ["2021年12月から", "今は当時と同じ構図では撮影できません。", "建物は残っていません"], 1], "E3：閉館・今は同じ構図で撮れない・出典は https だけ");
  assertEqual([facilityBadgeText({ facilityState: { status: "renamed", currentName: "新しい名前" } }), facilityStateInfo({ facilityState: { status: "renamed", currentName: "新しい名前" } }).lines, facilityBadgeText({}), facilityStateInfo({ facilityState: { status: "open" } })], ["名前が変わった", ["今の名前：新しい名前"], "", null], "E3：改名は今の名前。項目が無い・open だけなら何も出さない");
  assertEqual([photoEraBadge({ era: "then", takenYear: 2018 }), photoEraBadge({ era: "then" }), photoEraBadge({ era: "now" }), photoEraBadge({})], ["2018年ごろの写真", "当時の姿", "今の姿", ""], "E4：写真の時期の札");
}

function fixturePhoto(spotId, extra = {}) {
  return { spotId, file: `assets/seichi-photos/${spotId}.webp`, width: 640, height: 427, alt: "外観", author: "テスト", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", sourceTitle: "File:t.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:t.jpg", changes: "縮小", subject: "exterior", verifiedBy: "verifier", ...extra };
}

async function runEvidenceScreenTests() {
  console.log("--- v438 聖地巡礼：CONTRACTS E を一覧・詳細・地図のプレビュー・MV 図鑑に出す（仮のデータ） ---");
  // E4：then と now の2枚
  const norm = normalizeSpotPhotos([fixturePhoto("tokyo-dome", { era: "now" }), fixturePhoto("tokyo-dome", { era: "then", takenYear: 2018 }), fixturePhoto("tokyo-dome", { era: "then" }), fixturePhoto("nippon-budokan"), fixturePhoto("nippon-budokan", { era: "odd" })]);
  assertEqual([norm.bySpot.get("tokyo-dome").era, norm.altBySpot.get("tokyo-dome").era, norm.bySpot.get("nippon-budokan").era, norm.altBySpot.has("nippon-budokan")], ["then", "now", undefined, false], "E4：1か所に then と now の2枚まで・最初は当時（then）。era の無い写真は今までどおり1枚");
  const sceneNow = normalizeSpotPhotos([fixturePhoto("a-b", { era: "then" }), fixturePhoto("a-b", { era: "now", sceneMatch: { appearanceId: "x", level: "same-spot" } })]);
  assertEqual(sceneNow.bySpot.get("a-b").era, "now", "E4：今の写真だけが ＝LOVE の場面に近いときは、今の写真を先に");
  assertEqual(spotPhotoElement(fixturePhoto("t", { era: "then", takenYear: 2018 })).querySelector(".seichi-spot-photo-badge").textContent, "2018年ごろの写真", "写真の札「2018年ごろの写真」");

  const dome = SEICHI_SPOTS.find((spot) => spot.spotId === "tokyo-dome");
  const domeAppearance = SEICHI_APPEARANCES.find((item) => item.spotId === "tokyo-dome");
  if (!dome || !domeAppearance) return;
  const spots = SEICHI_SPOTS.map((spot) => (spot.spotId === "tokyo-dome" ? { ...spot, facilityState: { status: "rebuilt", since: "2020", sameViewPossible: false, sources: [{ label: "公式", url: "https://example.jp/" }] } } : spot));
  const appearances = SEICHI_APPEARANCES.map((item) => (item.spotId === "tokyo-dome" ? { ...item, evidenceKind: "credit-only", dateEstimated: true } : item));
  setSpotPhotosForTest([fixturePhoto("tokyo-dome", { era: "then", takenYear: 2018 }), fixturePhoto("tokyo-dome", { era: "now" })]);
  const screen = setupSeichiScreenForTest({ seichiData: { spots, appearances } });
  const { main, spotBox } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-search-input").value = "東京ドーム";
    main.querySelector("#seichi-search-input").dispatchEvent(new Event("input"));
    const card = main.querySelector('.seichi-card[data-spot-id="tokyo-dome"]');
    const badges = [...card.querySelectorAll(".seichi-card-badges .seichi-badge, .seichi-card-badges span")].map((item) => item.textContent);
    assertEqual([badges.includes("建て替え済み・同じ構図は撮れない"), badges.includes("撮影協力に名前あり"), card.querySelector(".seichi-card-works")?.textContent.includes("（撮影協力）"), card.querySelector(".seichi-spot-photo-badge")?.textContent], [true, true, domeAppearance.kind !== "mv" || true, "2018年ごろの写真"], "一覧のカード：今の状態・撮影協力・写真の時期の札");
    openSpot("tokyo-dome");
    assertEqual(
      [Boolean(spotBox.querySelector("#seichi-spot-facility")), spotBox.querySelector("#seichi-spot-facility")?.textContent.includes("今は当時と同じ構図では撮影できません"), [...spotBox.querySelectorAll("#seichi-era-switch button")].map((button) => [button.textContent, button.getAttribute("aria-pressed")])],
      [true, true, [["当時の姿", "true"], ["今の姿", "false"]]],
      "詳細：建て替え済み・同じ構図で撮れない（出典つき）・［当時の姿］［今の姿］（最初は当時）"
    );
    spotBox.querySelector('#seichi-era-switch [data-era="now"]').click();
    assertEqual([spotBox.querySelector(".seichi-spot-hero-visual .seichi-spot-photo-badge")?.textContent, spotBox.querySelector('#seichi-era-switch [data-era="now"]').getAttribute("aria-pressed")], ["今の姿", "true"], "［今の姿］で写真と札が変わる");
    const appearanceText = spotBox.querySelector(".seichi-appearance .seichi-appearance-kind")?.textContent ?? "";
    assertEqual([appearanceText.includes("撮影協力に名前あり（撮影場所かは未確認）"), appearanceText.includes("ごろ（推定）")], [true, true], "詳細の登場：撮影協力の札と「ごろ（推定）」の日付");
  } finally {
    screen.cleanup();
    setSpotPhotosForTest(null);
  }
}

export async function runSeichiV438Tests() {
  runEvidenceLabelTests();
  await runEvidenceScreenTests();
  await runWhiteSpaceTests();
  runNearModelTests();
  await runNearScreenTests();
  await runCompareLayoutTests();
}
