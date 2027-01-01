// 【2026-12-05 v437】海外の聖地（CONTRACTS D）のテスト。
// 仕組みは、本物のデータから海外の場所を除いた「国内だけ」のデータ ＋ tests/fixtures/seichiOverseasFixture.js の仮のデータ（テストの中だけ）で確かめる
// （本物の海外のデータが増えても、数が変わらないように）。国内だけのデータでは、画面・地図・数が今までと同じであることも確かめる。
// 本物の海外のデータ（検証済み・2026-12-05 に 21か所）は、最後の runRealDataTests で確かめる。
// 地図のライブラリ・本物の位置情報は使わない（にせものの地図・位置で、地図をどこへ動かすかを確かめる）。
import { validateSeichiData } from "../js/seichiSchema.js";
import {
  buildSeichiIndex,
  filterSeichiEntries,
  sortSeichiEntries,
  groupByPrefecture,
  countNotOnMap,
  countByScope,
  buildRegionProgress,
  describeSeichiFilters,
  isSeichiFilterActive,
  sanitizeSeichiFilters,
  googleMapsPlaceOf,
  DEFAULT_SEICHI_FILTERS,
} from "../js/seichiModel.js";
import { spotPlaceText, wideAreaText, overseasViewBounds, findCountryMentions, countryOf, isPointInCountry, SEICHI_COUNTRIES } from "../js/seichiOverseas.js";
import { buildSeichiSearchRows } from "../js/seichiSearchSummaryModel.js";
import { buildSpotShareText, buildRouteShareText } from "../js/seichiShare.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { initSeichiScreen, openSeichi, openSpot, openSearchFromOutside, openMvFromOutside, selectMapClusterForTest, getSeichiUiStateForTest, runMapViewForTest, requestMapStartPosition } from "../js/seichiScreen.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { answerQuestion } from "../js/qaEngine.js";
import { setOverseasSeichiRowsForTest, answerSeichiOverseas } from "../js/qaSeichiOverseas.js";
import { isValidQaAction } from "../js/qaActions.js";
import { matchCandidateKinds, suggestDataFile, CANDIDATE_RULES } from "../scripts/candidates/candidatesCore.mjs";
import { SEICHI_SPOTS as ALL_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES as ALL_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { OVERSEAS_TEST_SPOTS, OVERSEAS_TEST_APPEARANCES, withOverseasFixture } from "./fixtures/seichiOverseasFixture.js";
import { measureInFrame, inspectCards, duplicateIds, SCREENSHOT_NINE_SPOT_IDS, nearbySpotIds } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

// 国内だけのデータ（本物のデータから海外の場所とその登場を除いたもの）
const SEICHI_SPOTS = ALL_SPOTS.filter((spot) => !spot.country || spot.country === "JP");
const DOMESTIC_IDS = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
const SEICHI_APPEARANCES = ALL_APPEARANCES.filter((item) => DOMESTIC_IDS.has(item.spotId));
const DOMESTIC = { spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES };
const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const FIXTURE = withOverseasFixture(SEICHI_SPOTS, SEICHI_APPEARANCES);
const buildIndex = (data) => buildSeichiIndex({ ...data, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const REAL_INDEX = buildIndex(DOMESTIC); // 国内だけ（名前は前のまま）
const ALL_INDEX = buildIndex({ spots: ALL_SPOTS, appearances: ALL_APPEARANCES }); // 本物のデータ（海外も）
const FX_INDEX = buildIndex(FIXTURE);
const OVERSEAS_IDS = OVERSEAS_TEST_SPOTS.map((spot) => spot.spotId);
const LOCATED_OVERSEAS_IDS = OVERSEAS_TEST_SPOTS.filter((spot) => spot.lat !== null).map((spot) => spot.spotId);
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runSeichiOverseasTests() {
  runSchemaTests();
  runModelTests();
  runSummaryAndShareTests();
  await runScreenTests();
  await runMapTests();
  runQaTests();
  runCandidateTests();
  await runFileListTests();
  await runRealDataTests();
}

// ---- 1. データの決まり（js/seichiSchema.js） ----
function runSchemaTests() {
  console.log("--- v437 海外の聖地：データの決まり ---");
  const real = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN);
  assertEqual([real.errors.length, real.stats.spotsByScope, Object.keys(real.stats.spotsByCountry).length, "海外" in real.stats.spotsByRegion], [0, { domestic: SEICHI_SPOTS.length, overseas: 0 }, 0, false], "決まり：国内だけのデータ（海外の項目の無い古い形）はそのまま通る・国内と海外を分けて数える");
  const fx = validateSeichiData(FIXTURE.spots, FIXTURE.appearances, KNOWN);
  assertEqual(
    [fx.errors, fx.warnings.filter((text) => text.includes("test-overseas")), fx.stats.spotsByScope, fx.stats.spotsByCountry, fx.stats.spotsByRegion["海外"], fx.stats.spotsByPrefecture["null"] ?? 0],
    [[], [], { domestic: SEICHI_SPOTS.length, overseas: 5 }, { FR: 2, PH: 1, KR: 1, US: 1 }, 5, 0],
    "決まり：海外の場所（施設・島・都市）を足しても通る。海外は地域「海外」・国ごとに数え、都道府県の数には入れない",
  );
  const errorsOf = (patch, base = OVERSEAS_TEST_SPOTS[0]) => {
    const spot = { ...base, ...patch };
    Object.keys(patch).forEach((key) => patch[key] === undefined && delete spot[key]);
    return validateSeichiData([spot], [{ ...OVERSEAS_TEST_APPEARANCES[0], spotId: spot.spotId }], {});
  };
  const has = (result, word) => result.errors.some((text) => text.includes(word));
  assertEqual(
    [
      has(errorsOf({ prefecture: "東京都" }), "prefecture を null"),
      has(errorsOf({ countryName: undefined }), "countryName"),
      has(errorsOf({ localName: undefined }), "localName"),
      has(errorsOf({ placeLevel: undefined }), "placeLevel"),
      has(errorsOf({ placeLevel: "town" }), "placeLevel「town」"),
      has(errorsOf({ country: "fr" }), "ISO 3166-1"),
    ],
    [true, true, true, true, true, true],
    "決まり：海外は prefecture が null・countryName・localName・placeLevel が必須・country は英大文字2文字",
  );
  assertEqual(
    [
      has(errorsOf({ placeLevel: "island", precision: "unknown" }), "lat・lng を null"),
      has(errorsOf({ placeLevel: "city", lat: null, lng: null, precision: "facility" }), "precision を unknown"),
      errorsOf({ placeLevel: "island", lat: null, lng: null, precision: "unknown" }).errors.length,
    ],
    [true, true, 0],
    "決まり：島・都市・国・地域までの場所は lat・lng が null（中心に点を作らない）・precision は unknown",
  );
  assertEqual(
    [has(errorsOf({ lat: 2.52, lng: 48.97 }), "フランス の範囲の外"), has(errorsOf({ country: "US", countryName: "アメリカ", lat: 21.3, lng: -157.85 }), "範囲の外")],
    [true, false],
    "決まり：海外の座標はその国の範囲で確かめる（緯度と経度の逆を見つける。ハワイのような離れた所は通す）",
  );
  const unknownCountry = errorsOf({ country: "BR", countryName: "ブラジル", lat: -23.55, lng: -46.63 });
  const otherName = errorsOf({ countryName: "仏国" });
  assertEqual(
    [unknownCountry.errors.length, unknownCountry.warnings.some((text) => text.includes("国の表")), otherName.errors.length, otherName.warnings.some((text) => text.includes("表の名前「フランス」"))],
    [0, true, 0, true],
    "決まり：表に無い国・表と違う国名は、エラーではなく警告（地図の範囲・絞り込みの名前のため）",
  );
  const domestic = SEICHI_SPOTS.find((spot) => spot.precision === "facility" && spot.visit === "ok");
  const domesticCheck = (patch) => validateSeichiData([{ ...domestic, ...patch }], [{ ...SEICHI_APPEARANCES.find((item) => item.spotId === domestic.spotId) }], {});
  assertEqual(
    [domesticCheck({ country: "JP" }).errors.length, has(domesticCheck({ lat: 48.9 }), "日本の範囲の外"), has(domesticCheck({ prefecture: null }), "都道府県の名前ではありません"), domesticCheck({ placeLevel: "city", lat: null, lng: null, precision: "unknown" }).errors.length],
    [0, true, true, 0],
    "決まり：国内（country 無し・JP）は今までどおり prefecture が必須・日本の範囲で確かめる",
  );
}

// ---- 2. 計算（索引・絞り込み・数・並び） ----
function runModelTests() {
  console.log("--- v437 海外の聖地：計算 ---");
  const entry = (id) => FX_INDEX.byId.get(id);
  assertEqual(
    OVERSEAS_IDS.map((id) => [entry(id).overseas, entry(id).country, entry(id).located, entry(id).wideArea]),
    [[true, "FR", true, false], [true, "FR", true, false], [true, "PH", false, true], [true, "KR", false, true], [true, "US", true, false]],
    "索引：海外の場所・国・地図にピンを出すか（島・都市までの場所は出さない）",
  );
  assertEqual(REAL_INDEX.entries.every((item) => !item.overseas && item.country === null), true, "索引：国内だけのデータはすべて国内");
  const ids = (filters) => filterSeichiEntries(FX_INDEX, { ...DEFAULT_SEICHI_FILTERS, ...filters }).map((item) => item.id);
  assertEqual(
    [ids({ query: "海外" }).sort(), ids({ query: "フランス" }).sort(), ids({ query: "villepinte" }), ids({ query: "横浜" }).length === filterSeichiEntries(REAL_INDEX, { ...DEFAULT_SEICHI_FILTERS, query: "横浜" }).length],
    [[...OVERSEAS_IDS].sort(), ["test-overseas-paris-expo", "test-overseas-paris-park"], ["test-overseas-paris-expo"], true],
    "検索：「海外」・国名・現地の名前で見つかる。国内の言葉の検索の結果は変わらない",
  );
  assertEqual(
    [ids({}).length, ids({ scope: "domestic" }).length, ids({ scope: "overseas" }).length, ids({ scope: "overseas", country: "FR" }).length, ids({ country: "KR" }), ids({ scope: "domestic", query: "フランス" })],
    [SEICHI_SPOTS.length + 5, SEICHI_SPOTS.length, 5, 2, ["test-overseas-seoul"], []],
    "絞り込み：すべて／国内／海外／国",
  );
  assertEqual(
    [isSeichiFilterActive(DEFAULT_SEICHI_FILTERS), isSeichiFilterActive({ scope: "overseas" }), isSeichiFilterActive({ country: "FR" }), describeSeichiFilters({ scope: "overseas" }, FX_INDEX), describeSeichiFilters({ scope: "overseas", country: "FR" }, FX_INDEX), describeSeichiFilters({ scope: "domestic" }, FX_INDEX)],
    [false, true, true, ["海外"], ["海外：フランス"], ["国内"]],
    "絞り込み：初めは「すべて」（絞り込みなし）・帯の言葉",
  );
  assertEqual([sanitizeSeichiFilters({ scope: "overseas", country: "FR" }).scope, sanitizeSeichiFilters({ scope: "overseas", country: "FR" }).country], ["all", ""], "絞り込み：国内・海外は保存された値から戻さない（開いたらいつも「すべて」）");
  const sorted = sortSeichiEntries(FX_INDEX.entries).map((item) => item.id);
  assertEqual([sorted.slice(-5).sort(), sorted.slice(0, 3)], [[...OVERSEAS_IDS].sort(), sortSeichiEntries(REAL_INDEX.entries).slice(0, 3).map((item) => item.id)], "並び：北から順は、国内のあとに海外（国内の順は今までどおり）");
  const groups = groupByPrefecture(FX_INDEX.entries).slice(-4).map((group) => group.label);
  assertEqual(groups, ["海外・アメリカ（1）", "海外・フィリピン（1）", "海外・フランス（2）", "海外・韓国（1）"], "まとめ方：都道府県別では、海外は国ごと（国内のあと）");

  // 地図にピンを出さない場所の数（足し算が合う）
  const real = countNotOnMap(REAL_INDEX.entries);
  const oldUnknownOnly = REAL_INDEX.entries.filter((item) => !item.located && item.spot.visit !== "no-visit").length;
  assertEqual([real.wideArea, real.unknownOnly, real.total], [0, oldUnknownOnly, oldUnknownOnly + real.noVisit], "数：国内だけのデータでは、地図にピンを出さない場所の数は今までと同じ（広い範囲の情報 0）");
  const fx = countNotOnMap(FX_INDEX.entries);
  assertEqual([fx.wideArea, fx.wideAreaOverseas, fx.unknownOnly + fx.wideArea + fx.noVisit === fx.total, fx.total - real.total], [2, 2, true, 2], "数：島・都市までの海外の場所は「広い範囲の情報」として数え、足し算が合う");
  const scope = countByScope(FX_INDEX.entries);
  assertEqual(
    [scope.domestic, scope.overseas, scope.overseasLocated, scope.domesticLocated === countByScope(REAL_INDEX.entries).domesticLocated, scope.overseasCountries.map((item) => `${item.name}${item.count}`)],
    [SEICHI_SPOTS.length, 5, 3, true, ["フランス2", "アメリカ1", "フィリピン1", "韓国1"]],
    "数：国内と海外を分けて数える（国は多い順）",
  );
  const progress = buildRegionProgress(FX_INDEX, { isVisited: (id) => id === "test-overseas-cebu" });
  const overseas = progress.find((item) => item.region === "海外");
  assertEqual(
    [progress.at(-1).region, overseas.total, overseas.visited, overseas.prefectures.map((item) => `${item.prefecture}:${item.country}:${item.visited}/${item.total}`), buildRegionProgress(REAL_INDEX, { isVisited: () => false }).some((item) => item.region === "海外")],
    [
      "海外",
      5,
      1,
      ["フランス:FR:0/2", "アメリカ:US:0/1", "フィリピン:PH:1/1", "韓国:KR:0/1"],
      false,
    ],
    "マイ巡礼のふり返り：海外は国内の地域のあとに「海外」→ 国ごと（海外の場所が無ければ出さない）",
  );

  // 所在地の言い方・広い範囲の情報
  const spot = (id) => entry(id).spot;
  assertEqual(
    [
      spotPlaceText(spot("test-overseas-paris-expo")),
      spotPlaceText(spot("test-overseas-cebu")),
      spotPlaceText(REAL_INDEX.entries[0].spot) === `${REAL_INDEX.entries[0].spot.prefecture}${REAL_INDEX.entries[0].spot.city ?? ""}`,
      wideAreaText(spot("test-overseas-cebu"), [...entry("test-overseas-cebu").kinds]),
      wideAreaText(spot("test-overseas-seoul"), ["mv"]),
      wideAreaText({ ...spot("test-overseas-cebu"), placeLevel: "country", category: "live-venue" }, ["live"]),
      wideAreaText(spot("test-overseas-paris-expo"), ["event"]),
    ],
    ["フランス・ヴィルパント（パリ近郊）", "フィリピン・セブ島", true, "撮影地：テスト用：セブ島（フィリピン）※島の中のどこかは分かっていません", "撮影地：テスト用：ソウル（韓国）※都市の中のどこかは分かっていません", "会場：フィリピン※国の中のどこかは分かっていません", ""],
    "言い方：所在地（国内は今までどおり）・広い範囲の情報（島・都市・国）",
  );
  // 地図の範囲：国の表の範囲（ピンが無い国でも範囲へ）
  const wideOnly = FX_INDEX.entries.filter((item) => item.wideArea);
  assertEqual(overseasViewBounds(wideOnly, ""), [[4.6, 116.9], [38.7, 131]], "地図の範囲：「海外」でピンが無い（広い範囲の情報だけ）ときは、その国々の表の範囲");
  assertEqual(
    [overseasViewBounds(FX_INDEX.entries, "FR"), overseasViewBounds(FX_INDEX.entries, "GB"), overseasViewBounds(REAL_INDEX.entries, ""), overseasViewBounds(FX_INDEX.entries, "")],
    [countryOf("FR").bounds, countryOf("GB").bounds, null, [[34.04, -118.27], [48.97, 2.52]]],
    "地図の範囲：国を選ぶとその国の表の範囲（ピンが無い国でも）・「海外」は海外のピンの範囲・海外の場所が無ければ null（呼び出し側が広い範囲）",
  );
  assertEqual(SEICHI_COUNTRIES.every((country) => isPointInCountry(country.code, (country.bounds[0][0] + country.bounds[1][0]) / 2, (country.bounds[0][1] + country.bounds[1][1]) / 2)), true, "国の表：どの国も範囲の形が正しい（南＜北・西＜東）");
  // 国の名前の読み取り（言葉の一部を国と読まない）
  const codes = (text) => findCountryMentions(text).map((item) => item.code);
  assertEqual(
    [codes("タイトルが好き"), codes("タイ・バンコクで"), codes("中国地方の聖地"), codes("中国新聞に掲載"), codes("スパリゾートハワイアンズ"), codes("ソウルフード"), codes("パリピ"), codes("舞台北海道公演"), codes("セブン-イレブン"), codes("韓国語の曲"), codes("韓国で撮影したMV"), codes("アメリカではどこで"), codes("台北と上海で公演")],
    [[], ["TH"], [], [], [], [], [], [], [], [], ["KR"], ["US"], ["TW", "CN"]],
    "国の読み取り：「タイトル」「中国地方」「ハワイアンズ」「ソウルフード」「舞台北海道」「セブン」「韓国語」は国と読まない",
  );
  // Google マップ：海外の施設は現地の名前で
  assertEqual(
    [googleMapsPlaceOf({ ...spot("test-overseas-paris-expo"), address: "ZAC Paris Nord 2" }), googleMapsPlaceOf(spot("test-overseas-paris-expo")), googleMapsPlaceOf(spot("test-overseas-cebu"))],
    ["Parc des Expositions de Paris-Nord Villepinte (test) ZAC Paris Nord 2", "48.97,2.52", null],
    "行き方：海外の施設は現地の名前＋住所・座標。広い範囲の情報は行き方を出さない",
  );
}

// ---- 3. 全体検索の索引・共有の文 ----
function runSummaryAndShareTests() {
  console.log("--- v437 海外の聖地：全体検索・共有の文 ---");
  const realRows = buildSeichiSearchRows(REAL_INDEX);
  assertEqual(
    [realRows.every((row) => row.length === 7), JSON.stringify(realRows) === JSON.stringify(SEICHI_SEARCH_SPOTS.filter((row) => row.length === 7)), JSON.stringify(buildSeichiSearchRows(ALL_INDEX)) === JSON.stringify(SEICHI_SEARCH_SPOTS)],
    [true, true, true],
    "全体検索の索引：国内の行は今までどおり7つ（ファイルの中身もデータと同じ）",
  );
  const rows = buildSeichiSearchRows(FX_INDEX);
  const cebu = rows.find((row) => row[0] === "test-overseas-cebu");
  assertEqual(cebu, ["test-overseas-cebu", "テスト用：セブ島", "フィリピン", "セブ島", "MV撮影地", ["natsumatope"], [], { country: "PH", localName: "Cebu Island (test)", placeLevel: "island", works: [["mv", "テスト用の MV（セブ島）", "2023-06-19"]], terms: ["フィリピン", "PHILIPPINES", "CEBU"] }], "全体検索の索引：海外の行は国名と { country, localName, placeLevel, works, terms }（【v439】terms＝英語の国名・都市名など）");
  const entries = buildAppSearchEntries({ seichiSpots: rows });
  const found = searchAppEntries(entries, "海外").results.filter((item) => (item.entry ?? item).category === "seichi");
  const paris = entries.find((item) => item.key === "seichi:test-overseas-paris-expo");
  assertEqual([found.length, paris?.subtitle, paris?.lines?.[0]], [5, "聖地巡礼・海外・イベント会場", "フランス・ヴィルパント（パリ近郊）（Parc des Expositions de Paris-Nord Villepinte (test)）"], "全体検索：「海外」で海外の聖地が出る・所在地は国と都市と現地の名前");
  const spot = FX_INDEX.byId.get("test-overseas-paris-expo").spot;
  assertEqual([buildSpotShareText(spot), buildRouteShareText([spot, FX_INDEX.byId.get("test-overseas-cebu").spot]).split("\n").slice(1)], ["＝LOVE の聖地「テスト用：パリ・ノール・ヴィルパント見本市会場」（フランス・ヴィルパント（パリ近郊））", ["1. テスト用：パリ・ノール・ヴィルパント見本市会場（フランス）", "2. テスト用：セブ島（フィリピン）"]], "共有の文：海外は国名（「null」と書かない）");
}

// ---- 4. 画面（一覧・詳細） ----
function setupScreen({ data = null, geolocation = null, permissions = null } = {}) {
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
  // 書かれた値をすべて覚える入れ物（座標を保存していないかを確かめるため）
  const recording = () => {
    const inner = createMemoryStorage();
    const written = [];
    return { ...inner, setItem: (key, value) => { written.push(`${key}=${value}`); inner.setItem(key, value); }, writtenText: () => written.join("|") };
  };
  const storage = recording();
  const storeStorage = recording();
  const callbacks = {
    navigate: (name) => {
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
    ...(data ? { seichiData: data } : {}),
    ...(geolocation ? { geolocation } : {}),
    ...(permissions !== null ? { permissions } : {}),
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack }, callbacks);
  return {
    main,
    spotBox,
    spotBack,
    callbacks,
    storage,
    storeStorage,
    cleanup: () => {
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function runScreenTests() {
  console.log("--- v437 海外の聖地：画面（一覧・詳細） ---");
  // 国内だけのデータ：［すべて・国内・海外］は出ない（画面は今までと同じ）
  const plain = setupScreen({ data: DOMESTIC });
  try {
    openSeichi({ returnScreen: "start" });
    plain.main.querySelector("#seichi-show-all").click();
    const allText = plain.main.querySelector("#seichi-show-all small")?.textContent ?? "";
    assertEqual([Boolean(plain.main.querySelector("#seichi-scope-list")), allText.includes("海外"), plain.main.querySelectorAll("#seichi-results .seichi-card").length], [false, false, 60], "国内だけのデータ：一覧に［すべて・国内・海外］を出さない（今までどおり）");
    plain.main.querySelector('[data-seichi-tab="map"]').click();
    assertEqual([Boolean(plain.main.querySelector("#seichi-scope-map")), Boolean(plain.main.querySelector("#seichi-map-scope-count")), plain.main.querySelector("#seichi-map-unknown")?.textContent.includes("広い範囲")], [false, false, false], "国内だけのデータ：地図にも出さない（今までどおり）");
  } finally {
    plain.cleanup();
  }

  const screen = setupScreen({ data: FIXTURE });
  const { main, spotBox, spotBack } = screen;
  const cards = () => [...main.querySelectorAll("#seichi-results .seichi-card")].map((card) => card.dataset.spotId);
  const chip = (selector) => main.querySelector(`#seichi-scope-list ${selector}`) ?? main.querySelector(`#seichi-country-list ${selector}`);
  try {
    openSeichi({ returnScreen: "start" });
    assertEqual(main.querySelector("#seichi-show-all small")?.textContent.endsWith("・うち海外 5"), true, "トップ：［すべての聖地］の小さな文に海外の数");
    // 押す回数：［すべての聖地］1 →［海外］2
    main.querySelector("#seichi-show-all").click();
    const scopeChips = [...main.querySelectorAll("#seichi-scope-list .seichi-scope-chip")].map((button) => [button.dataset.scope, button.textContent, button.getAttribute("aria-pressed")]);
    assertEqual(scopeChips, [["all", "すべて", "true"], ["domestic", `国内${SEICHI_SPOTS.length}`, "false"], ["overseas", "海外5", "false"]], "一覧：［すべて］［国内 N］［海外 N］・初めは「すべて」");
    assertEqual([cards().length, Boolean(main.querySelector("#seichi-country-list"))], [60, false], "一覧：初めは国内の使い方と同じ（60か所ずつ・国の選択は出ない）");
    chip('[data-scope="overseas"]').click();
    assertEqual(
      [cards().sort(), main.querySelector(".seichi-filter-banner-conditions")?.textContent, [...main.querySelectorAll("#seichi-country-list .seichi-chip")].map((button) => `${button.textContent}:${button.getAttribute("aria-pressed")}`)],
      [[...OVERSEAS_IDS].sort(), "海外", ["すべての国5:true", "フランス2:false", "アメリカ1:false", "フィリピン1:false", "韓国1:false"]],
      "一覧：［海外］を押すと海外だけ（2回の操作）・国（件数つき）を選べる",
    );
    chip('[data-country="FR"]').click();
    assertEqual([cards(), main.querySelector(".seichi-filter-banner-conditions")?.textContent], [["test-overseas-paris-expo", "test-overseas-paris-park"], "海外：フランス"], "一覧：国を選ぶとその国だけ（帯に「海外：フランス」）");
    // 都道府県を選んだら、海外の絞り込みは外す（当たらない組み合わせを作らない）
    main.querySelector("#seichi-filter-prefecture").value = "千葉県";
    main.querySelector("#seichi-filter-prefecture").dispatchEvent(new Event("change"));
    assertEqual([getSeichiUiStateForTest().filters.scope, getSeichiUiStateForTest().filters.country, cards().length > 0], ["all", "", true], "一覧：都道府県を選ぶと、海外の絞り込みを外す");
    chip('[data-scope="domestic"]').click();
    assertEqual([getSeichiUiStateForTest().filters.scope, cards().some((id) => id.startsWith("test-overseas"))], ["domestic", false], "一覧：［国内］は国内だけ");
    chip('[data-scope="overseas"]').click();
    assertEqual(getSeichiUiStateForTest().filters.prefecture, "", "一覧：［海外］を押すと、都道府県の条件は外す");
    // カード：広い範囲の情報
    const cebuCard = main.querySelector('.seichi-card[data-spot-id="test-overseas-cebu"]');
    assertEqual([cebuCard.querySelector(".seichi-card-meta span")?.textContent, [...cebuCard.querySelectorAll(".seichi-badge")].map((item) => item.textContent).includes("広い範囲")], ["フィリピン・セブ島", true], "カード：所在地は国と島・札は「広い範囲」");
    assertEqual(duplicateIds(main), [], "一覧：同じ id が2つ無い");

    // 詳細：広い範囲の情報（島）
    cebuCard.querySelector(".seichi-card-open").click();
    assertEqual(
      [
        spotBox.querySelector("#seichi-spot-wide")?.textContent,
        spotBox.querySelector("#seichi-spot-local-name")?.textContent,
        spotBox.querySelector(".seichi-spot-place span")?.textContent,
        spotBox.querySelector(".seichi-spot-precision")?.textContent,
        [...spotBox.querySelectorAll("button")].some((button) => button.textContent.includes("アプリの地図で見る")),
        spotBox.querySelector("#seichi-spot-directions")?.disabled,
      ],
      ["撮影地：テスト用：セブ島（フィリピン）※島の中のどこかは分かっていません", "現地の名前：Cebu Island (test)", "フィリピン・セブ島", "位置：広い範囲の情報（島まで分かっています。地図にピンは出していません）", false, true],
      "詳細（島まで）：「撮影地：セブ島（フィリピン）※島の中のどこかは分かっていません」・現地の名前・国・地図と行き方は出さない",
    );
    assertEqual([spotBox.querySelector(".seichi-chip--song")?.textContent, spotBox.querySelector(".seichi-appearance-title")?.textContent, spotBox.querySelector(".seichi-appearance-kind > span:not(.seichi-badge)")?.textContent], ["♪ ナツマトペ", "テスト用の MV（セブ島）", "2023年6月19日"], "詳細（海外）：関係する曲・作品・日付は国内と同じ形で出る");
    spotBack.click();
    // 詳細：施設まで分かる海外の場所
    openSpot("test-overseas-paris-expo");
    assertEqual(
      [Boolean(spotBox.querySelector("#seichi-spot-wide")), spotBox.querySelector("#seichi-spot-local-name")?.textContent, spotBox.querySelector(".seichi-spot-place span")?.textContent, [...spotBox.querySelectorAll("button")].some((button) => button.textContent.includes("アプリの地図で見る")), duplicateIds(spotBox)],
      [false, "現地の名前：Parc des Expositions de Paris-Nord Villepinte (test)", "フランス・ヴィルパント（パリ近郊）", true, []],
      "詳細（施設まで）：国と都市・［アプリの地図で見る］がある",
    );
    // ［アプリの地図で見る］：地図のタブでその場所を選ぶ（海外のスポットの位置へ）
    [...spotBox.querySelectorAll("button")].find((button) => button.textContent.includes("アプリの地図で見る")).click();
    assertEqual([getSeichiUiStateForTest().tab, document.body.dataset.screen], ["map", "seichi"], "詳細の［アプリの地図で見る］：地図のタブへ（海外のピンへ動く）");
    // 国内の詳細は今までと同じ（海外の欄を出さない）
    openSpot(SCREENSHOT_NINE_SPOT_IDS[0]);
    assertEqual(Boolean(spotBox.querySelector("#seichi-spot-overseas")), false, "詳細（国内）：海外の欄は出ない（今までと同じ）");
    spotBack.click();
    // ほかの画面（質問AI など）から：「海外」・国名で開く
    assertEqual([openSearchFromOutside({ area: "海外" }), getSeichiUiStateForTest().filters.scope], [true, "overseas"], "外から開く：area「海外」で海外だけの一覧");
    assertEqual([openSearchFromOutside({ area: "フランス" }), getSeichiUiStateForTest().filters.country, openSearchFromOutside({ area: "FR" }), getSeichiUiStateForTest().filters.country], [true, "FR", true, "FR"], "外から開く：国名・国のコードでその国の一覧");
    assertEqual([openSearchFromOutside({ area: "ブラジル" }), getSeichiUiStateForTest().filters.scope], [false, "all"], "外から開く：データに無い国は絞らない");
  } finally {
    screen.cleanup();
  }
}

// ---- 5. 地図（国内・海外の数・まとまりの一覧の回帰・地図の動き・現在地） ----
function fakeMap({ interact = false } = {}) {
  const calls = [];
  let userCallback = null;
  const noop = () => {};
  return {
    calls,
    // 地図の画面のほかの処理（描き直し）から呼ばれても止まらないように
    refreshSize: noop,
    setSpots: noop,
    setSelected: noop,
    clearUserPosition: noop,
    focusSpot: () => false,
    fitToSpots: (entries) => calls.push(["fitToSpots", entries.map((entry) => entry.id)]),
    fitToBounds: (bounds) => calls.push(["fitToBounds", bounds]),
    setWideView: (center, zoom) => calls.push(["setWideView", center, zoom]),
    showUserPosition: (position, options = {}) => calls.push(["showUserPosition", position, options.center !== false]),
    onUserInteract: (callback) => {
      userCallback = callback;
      if (interact) callback();
      return () => {};
    },
    touch: () => userCallback?.(),
  };
}
function fakeGeolocation(result, { delay = 0 } = {}) {
  const log = { calls: 0 };
  return {
    log,
    getCurrentPosition: (ok, ng) => {
      log.calls += 1;
      if (result === "never") return;
      setTimeout(() => (result.code ? ng(result) : ok({ coords: { latitude: result.lat, longitude: result.lng, accuracy: 30 } })), delay);
    },
  };
}
const permissionsOf = (state) => ({ query: async () => ({ state }) });

async function runMapTests() {
  console.log("--- v437 海外の聖地：地図 ---");
  const HOME = { lat: 35.68, lng: 139.76 };
  const screen = setupScreen({ data: FIXTURE, geolocation: fakeGeolocation(HOME), permissions: permissionsOf("granted") });
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    const scope = countByScope(FX_INDEX.entries);
    assertEqual(
      // 【v441 fix-photo V-16】後ろにピンの無い場所の数の説明（#seichi-map-scope-nopin）が付く。ここでは前の部分だけを比べる
      [main.querySelector("#seichi-map-scope-count")?.textContent.replace(main.querySelector("#seichi-map-scope-nopin")?.textContent ?? "", ""), [...main.querySelectorAll("#seichi-scope-map .seichi-scope-chip")].map((button) => button.dataset.scope)],
      [`地図のピン：国内 ${scope.domesticLocated}か所・海外 ${scope.overseasLocated}か所`, ["all", "domestic", "overseas"]],
      "地図：ピンの数を国内・海外に分けて出す・［すべて・国内・海外］",
    );
    const unknownBox = main.querySelector("#seichi-map-unknown");
    const numbers = [...unknownBox.querySelectorAll("li")].map((item) => Number(/(\d+)か所/.exec(item.textContent)?.[1] ?? 0));
    const total = Number(/：(\d+)か所/.exec(unknownBox.querySelector(".seichi-map-unknown-title").textContent)[1]);
    assertEqual([numbers.reduce((sum, n) => sum + n, 0), total, [...unknownBox.querySelectorAll("li")].some((item) => item.textContent.startsWith("島・都市・国までしか分からない（広い範囲の情報）2か所"))], [total, countNotOnMap(FX_INDEX.entries).total, true], "地図：ピンを出していない場所の内訳（広い範囲の情報を含む）の足し算が合う");

    // 地図をどこへ動かすか（にせものの地図）
    let map = fakeMap();
    let view = await runMapViewForTest(map);
    assertEqual([view.fitted.mode, map.calls[0][0], map.calls[0][1].some((id) => id.startsWith("test-overseas"))], ["domestic", "fitToSpots", false], "地図：初めは日本（海外のピンは範囲に入れない）");
    main.querySelector('#seichi-scope-map [data-scope="overseas"]').click();
    map = fakeMap();
    view = await runMapViewForTest(map);
    assertEqual([view.fitted.mode, map.calls[0]], ["overseas", ["fitToBounds", [[34.04, -118.27], [48.97, 2.52]]]], "地図：［海外］を押すと、海外のピンの範囲へ");
    main.querySelector('#seichi-country-map [data-country="FR"]').click();
    map = fakeMap();
    await runMapViewForTest(map);
    assertEqual(map.calls[0], ["fitToBounds", countryOf("FR").bounds], "地図：国を選ぶと、その国の範囲（国の表）へ");
    main.querySelector('#seichi-scope-map [data-scope="all"]').click();
    openSearchFromOutside({ query: "ロサンゼルス" });
    map = fakeMap();
    view = await runMapViewForTest(map);
    assertEqual([view.fitted.mode, map.calls[0]], ["overseas-results", ["fitToSpots", ["test-overseas-la-hall"]]], "地図：言葉で探して海外の場所だけが当たったときは、そのピンへ");
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();

    // 【本人の指示】開いたときは現在地から：許可あり → 現在地へ動かす（保存しない）
    map = fakeMap();
    view = await runMapViewForTest(map, { start: true });
    assertEqual([view.started.reason, view.started.applied, map.calls.at(-1)], ["ok", true, ["showUserPosition", { lat: HOME.lat, lng: HOME.lng, accuracy: 30 }, true]], "現在地：許可がある → 日本を出してから現在地へ動かす");
    assertEqual([getSeichiUiStateForTest().mapStartPosition?.lat, getSeichiUiStateForTest().origin], [HOME.lat, null], "現在地：メモリーだけに持つ（一覧の距離・近い順〈origin〉には使わない）");
    // ♡ を押して記録を書かせてから、書かれた値に座標が無いかを見る
    screen.callbacks.store.setWished("test-overseas-paris-expo", true);
    const stored = [screen.storage.writtenText(), screen.storeStorage.writtenText()];
    let localText = "";
    try {
      localText = Object.keys(localStorage).map((key) => localStorage.getItem(key)).join("|");
    } catch {
      localText = "";
    }
    assertEqual([stored[1].length > 0, stored.some((text) => text.includes(String(HOME.lat)) || text.includes(String(HOME.lng))), localText.includes(`${HOME.lat}`) && localText.includes(`${HOME.lng}`)], [true, false, false], "現在地：座標を保存していない（記録・設定・localStorage のどこにも無い）");
    // 2回目（同じモードの中）：もう一度聞かない（覚えた位置へ）
    const calls = screen.callbacks.geolocation.log.calls;
    map = fakeMap();
    view = await runMapViewForTest(map, { start: true });
    assertEqual([screen.callbacks.geolocation.log.calls, view.started.applied], [calls, true], "現在地：同じモードの中では聞き直さない");
    // 利用者が先に地図を動かした：動かさない（印だけ）
    screen.callbacks.navigate("start");
    assertEqual(getSeichiUiStateForTest().mapStartPosition, null, "現在地：モードを出たら忘れる");
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    map = fakeMap({ interact: true });
    view = await runMapViewForTest(map, { start: true });
    assertEqual([view.started.applied, map.calls.at(-1)?.[2]], [false, false], "現在地：取れる前に地図を動かしたら、地図は動かさない（印だけ）");
  } finally {
    screen.cleanup();
  }
  // 許可なし・失敗・時間切れ → 日本のまま
  for (const [label, geolocation, permissions, reason, askedCount] of [
    ["許可されていない（denied）・端末に聞かない", fakeGeolocation(HOME), permissionsOf("denied"), "denied", 0],
    ["断られた（エラー 1）", fakeGeolocation({ code: 1 }), permissionsOf("prompt"), "denied", 1],
    ["取れない（エラー 2）・permissions の無い端末", fakeGeolocation({ code: 2 }), {}, "error", 1],
  ]) {
    const other = setupScreen({ data: FIXTURE, geolocation, permissions });
    try {
      openSeichi({ returnScreen: "start" });
      other.main.querySelector('[data-seichi-tab="map"]').click();
      const map = fakeMap();
      const view = await runMapViewForTest(map, { start: true });
      assertEqual([view.started.reason, view.started.applied, map.calls.map((call) => call[0]), geolocation.log.calls], [reason, false, ["fitToSpots"], askedCount], `現在地：${label} → 日本のまま（地図を動かさない）`);
    } finally {
      other.cleanup();
    }
  }
  const slow = setupScreen({ data: FIXTURE, geolocation: fakeGeolocation("never"), permissions: permissionsOf("prompt") });
  try {
    const result = await requestMapStartPosition({ deadlineMs: 60 });
    assertEqual(result, { position: null, reason: "timeout" }, "現在地：時間切れ → 日本のまま");
  } finally {
    slow.cleanup();
  }

  // 【回帰】v437 で直した「押した丸の中の N か所」のカードが、海外のスポットを足しても潰れない
  const cluster = setupScreen({ data: FIXTURE });
  try {
    openSeichi({ returnScreen: "start" });
    cluster.main.querySelector('[data-seichi-tab="map"]').click();
    for (const [label, ids, count] of [
      ["9か所＋海外 3", [...SCREENSHOT_NINE_SPOT_IDS, ...LOCATED_OVERSEAS_IDS], 12],
      ["海外 3", LOCATED_OVERSEAS_IDS, 3],
      ["82か所＋海外 3", [...nearbySpotIds({ lat: 35.6483, lng: 140.0347 }, 82), ...LOCATED_OVERSEAS_IDS], 12],
    ]) {
      selectMapClusterForTest(ids, { lat: 35.6483, lng: 140.0347 });
      for (const width of [320, 375, 390, 430]) {
        const reports = await measureInFrame(cluster.main, width, (doc) => inspectCards(doc, "#seichi-map-cluster-list .seichi-card"));
        assertEqual(
          { cards: reports.length, squashed: reports.filter((item) => item.squashed).length, overflowX: reports.filter((item) => item.overflowX).length, heart: reports.filter((item) => item.heartOverlaps || item.heartOutside).length, missing: reports.filter((item) => !item.visualShown || !item.metaShown || !item.badgeShown).length },
          { cards: count, squashed: 0, overflowX: 0, heart: 0, missing: 0 },
          `回帰：押した丸の中（${label}）・幅 ${width}px：カードが潰れない・はみ出さない・♡ が重ならない`,
        );
      }
    }
  } finally {
    cluster.cleanup();
  }
}

// ---- 6. 質問AI ----
function runQaTests() {
  console.log("--- v437 海外の聖地：質問AI ---");
  const ask = (question) => answerQuestion(question, { today: "2026-12-05", withSources: true });
  // 海外の場所が無いとき（国内だけの索引）：分かっていないことは「分かっていません」
  setOverseasSeichiRowsForTest(buildSeichiSearchRows(REAL_INDEX));
  const noData = ask("イコラブの海外の聖地は？");
  assertEqual([noData.status, noData.intent, noData.text.includes("まだ登録されていません")], ["notFound", "seichiOverseas", true], "質問AI（海外の場所が無いとき）：海外の聖地 → まだ登録されていない");
  const liveNo = ask("イコラブは海外ライブをしたことがある？");
  assertEqual([liveNo.status, liveNo.text.includes("分かっていません"), /していません|したことはありません|はい/.test(liveNo.text)], ["notFound", true, false], "質問AI（海外の場所が無いとき）：海外ライブ → 記録が無い・したかどうかは分かっていない（「していない」と言い切らない）");
  const notOverseas = ["タイトルが一番長い曲は？", "中国地方の聖地は？", "スパリゾートハワイアンズはどこ？", "横浜の聖地は？", "ソウルフードは？", "海外のホテルを予約したい"].map((question) => answerSeichiOverseas({ raw: question, songIds: [], memberIds: [] }));
  setOverseasSeichiRowsForTest(null);
  assertEqual(notOverseas, [null, null, null, null, null, null], "質問AI：海外の話ではない質問（タイトル・中国地方・ハワイアンズ・横浜・ソウルフード）と、旅行の予約には答えない");

  // 仮の海外のデータ（テストの中だけ）
  const index = FX_INDEX;
  const rows = buildSeichiSearchRows(index);
  const known = new Set(rows.map((row) => row[0]));
  const actionOk = (action) => (action.screen === "seichiSpot" ? known.has(action.params.spotId) : isValidQaAction(action));
  setOverseasSeichiRowsForTest(rows);
  try {
    const list = ask("イコラブの海外の聖地は？");
    assertEqual([list.status, list.text.startsWith("海外の聖地は5か所です"), list.text.includes("テスト用：セブ島（島の中のどこかは分かっていません）"), list.actions.map((action) => [action.screen, action.params.area, actionOk(action)])], ["answer", true, true, [["seichiSearch", "海外", true]]], "質問AI：海外の聖地 → 国ごとに5か所（広い範囲の情報はそう書く）・聖地のさがす（海外）へ");
    const natsuFx = ask("ナツマトペはどこで撮影した？");
    assertEqual([natsuFx.status, natsuFx.text, natsuFx.actions.map((action) => [action.screen, actionOk(action)])], ["answer", "「ナツマトペ」の MV の撮影地（聖地巡礼のデータ）は、海外のテスト用：セブ島（フィリピン。島の中のどこかは分かっていません）です。", [["seichiSpot", true], ["mvBook", true]]], "質問AI：曲の撮影地 → 聖地のデータの海外の場所・聖地と MV 図鑑へ");
    const koreaFx = ask("韓国で撮影したMVは？");
    assertEqual([koreaFx.text.includes("「Be Selfish」"), koreaFx.text.includes("聖地巡礼のデータ"), koreaFx.resultSet?.items?.length, koreaFx.actions.every(actionOk)], [true, true, 1, true], "質問AI：国で撮影した MV → 聖地のデータで（一覧にして続けて聞ける）");
    const live = ask("イコラブは海外ライブをしたことがある？");
    assertEqual([live.status, live.text.startsWith("はい。"), live.text.includes("2018年7月5日"), live.text.includes("2019年7月6日")], ["answer", true, true, true], "質問AI：海外ライブをしたことがある？ → はい・会場と日付");
    const usa = ask("アメリカではどこでライブをした？");
    assertEqual([usa.status, usa.text.includes("ロサンゼルス"), usa.text.includes("フランス"), usa.actions.map((action) => [action.screen, actionOk(action)])], ["answer", true, false, [["seichiSpot", true]]], "質問AI：アメリカではどこでライブ？ → アメリカの会場だけ・その場所へ");
    const taiwan = ask("台湾でライブした？");
    assertEqual([taiwan.status, taiwan.text.includes("台湾でライブをしたことがあるかどうかは、分かっていません")], ["notFound", true], "質問AI：データに無い国 → 分かっていません");
    const france = ask("フランスの聖地は？");
    assertEqual([france.text, france.actions.map((action) => [action.screen, action.params.area, actionOk(action)])], ["フランスの聖地は2か所です：テスト用：パリ・ノール・ヴィルパント見本市会場・テスト用：パリの公園。", [["seichiSearch", "フランス", true]]], "質問AI：国の聖地 → その国の一覧へ（国名はデータから）");
    const paris = ask("パリで撮影した動画は？");
    assertEqual([paris.status, paris.text.includes("テスト用：パリの公園")], ["answer", true], "質問AI：データの都市名（パリ）でも国が分かる");
    const member = ask("野口衣織の海外の聖地は？");
    assertEqual([member.status, member.text.includes("野口衣織に関係する海外の場所")], ["notFound", true], "質問AI：メンバーで絞ったときは、その条件も書く");
  } finally {
    setOverseasSeichiRowsForTest(null);
  }
}

// ---- 7. 自動更新の確認待ち ----
function runCandidateTests() {
  console.log("--- v437 海外の聖地：自動更新の確認待ち ---");
  const kinds = (title) => matchCandidateKinds(title, [], null);
  assertEqual(
    [kinds("＝LOVE「JAPAN EXPO 2027」出演決定！"), kinds("＝LOVE 初の海外公演 開催決定"), kinds("【出演情報】台北で開催のイベントに出演決定"), kinds("＝LOVE タイ・バンコクでのイベント出演決定"), kinds("KCON 2027 出演決定")],
    [["overseas"], ["live", "overseas"], ["overseas"], ["overseas"], ["overseas"]],
    "確認待ち：海外のイベント名・海外公演・国名・海外の都市を「海外の活動（聖地の候補）」に",
  );
  assertEqual(
    [kinds("映像商品の海外配信決定"), kinds("＝LOVE 全国ツアー 中国・四国公演 開催決定"), kinds("舞台北海道公演 決定"), kinds("新曲のタイトル決定"), kinds("セブン-イレブンとのコラボ決定"), kinds("海外のファンの皆さまへ")],
    [["video"], ["live"], ["live"], ["release"], [], []],
    "確認待ち：海外配信・中国地方・舞台北海道・タイトル・セブン・海外のファンへのお知らせは海外の活動にしない",
  );
  assertEqual([CANDIDATE_RULES.find((rule) => rule.kind === "overseas")?.label, suggestDataFile("＝LOVE 初の海外公演", ["overseas"]).includes("merge-overseas.mjs")], ["海外の活動（聖地の候補）", true], "確認待ち：名前と、足す先の目安（自動で確定・公開しない）");
}

// ---- 8. ファイルの一覧（sw.js・tests.html） ----
async function runFileListTests() {
  console.log("--- v437 海外の聖地：ファイルの一覧 ---");
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const tests = await (await fetch("./tests.html", { cache: "no-store" })).text();
  assertEqual([sw.includes('"./js/seichiOverseas.js"'), sw.includes('"./js/qaSeichiOverseas.js"'), tests.includes("./tests/seichiOverseas.test.js")], [true, true, true], "ファイル：新しい部品を sw.js の事前キャッシュと tests.html に入れた");
}

// ---- 9. 本物の海外のデータ（独立の検証役が確かめた版・2026-12-05） ----
async function runRealDataTests() {
  console.log("--- v437 海外の聖地：本物のデータ（検証済み） ---");
  const overseasSpots = ALL_SPOTS.filter((spot) => spot.country && spot.country !== "JP");
  const overseasIds = new Set(overseasSpots.map((spot) => spot.spotId));
  const overseasApps = ALL_APPEARANCES.filter((item) => overseasIds.has(item.spotId));
  const check = validateSeichiData(ALL_SPOTS, ALL_APPEARANCES, KNOWN);
  const levels = overseasSpots.reduce((map, spot) => ({ ...map, [spot.placeLevel]: (map[spot.placeLevel] ?? 0) + 1 }), {});
  assertEqual(
    [check.errors.length, ALL_SPOTS.length, check.stats.spotsByScope, check.stats.spotsByCountry, overseasSpots.filter((spot) => spot.status !== "confirmed").map((spot) => spot.spotId), overseasSpots.filter((spot) => spot.lat !== null).length, levels],
    // 【v440 SNS】国内に 65か所足した（Instagram・X・公式の発表の場所。海外は変わらない）
    // 【v441 seichi-sns】国内に 123か所足し（足したあと式場2を外した数）、私的な外出の場所2（ディズニー・市川市動植物園）を外した。海外は凱旋門（4th の特典映像「おフランス旅行記」。ファンのロケ地ブログによる推定）を1か所足した
    // 【v442 seichi-research】国内に 56か所足した。海外は Buc-ee's テキサスシティ店（21st の特典映像。ファンのロケ地ブログによる推定）を1か所足した
    // 【v443 seichi-research】国内に 13か所足した（公式のスペシャルプレゼント告知・フェスや公開イベント・上映会の会場）。海外は変わらない
    // 【v444 seichi】国内に 2か所足した（ファンのロケ地ブログによる MV の推定：富山岩井コミュニティセンター・ファーマシーガーデン浦賀）。海外は変わらない
    // 【v445 seichi】国内に 5か所足した（公式のスケジュール・ニュースや放送局の公開放送・イベントの会場）。海外は変わらない
    // 【v450 seichi】国内に 5か所足した（テレビの単発ロケの店4〈番組の放送記録・お店の公式発表〉・SANRIO FES 2025 の会場）。海外は変わらない
    // 【v450 seichi 第2回】国内に 21か所足した（テレビの単発ロケの店。TVでた蔵〈今のページ・Web Archive の保存版〉と公式 SCHEDULE で確かめた）。海外は変わらない
    // 【v460 seichi9】国内に 11か所足した（東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボで館内装飾・等身大パネルのある施設。公式のお知らせ・施設のイベントページ）。海外は変わらない
    // 【v465 info12】国内に 1か所足した（カラフルタウン岐阜。同じコラボの最後の施設。v463 までの 585 → 586）。海外は変わらない
    // 【v470 係D】国内に 8か所足した（公式 SCHEDULE の会場 7・公式ニュースの1。586 → 594）。海外は変わらない
    // 【v471 data 係】国内に 1か所足した（NHK大阪ホール。放送局と本人の公式Xで会場を確認。594 → 595）。海外は変わらない
    // 【v473 data 係】国内に 1か所足した（新国立劇場。公式 SCHEDULE と報道で会場を確認。595 → 596）。海外は変わらない
    [0, 596, { domestic: 572, overseas: 24 }, { PH: 6, US: 5, FR: 4, KR: 4, TW: 3, CN: 2 }, ["arc-de-triomphe-paris", "buc-ees-texas-city"], 14, { facility: 15, city: 3, region: 1, country: 1, island: 4 }],
    "本物のデータ：海外 24か所（v442 で Buc-ee's〈推定〉）（台湾3・フランス4・中国2・アメリカ4・韓国4・フィリピン6。v438 で Sugbo Mercado〈撮影協力だけ・移転・座標なし〉、v441 で凱旋門〈推定〉を足した）・凱旋門のほかは確認済み・ピンあり 13・広い範囲 9（島4・都市3・地域1・国1）・国内と合わせて 585か所（v461 seichi10 で国内にコラボの施設 9・上映会の会場 1・推定のロケ地 3 を足し、v463 seichi11 で根拠の足りない国内の1か所を一覧から外した時点）",
  );
  assertEqual([overseasApps.length, overseasApps.filter((item) => item.status === "fan-probable").map((item) => item.appearanceId)], [29, ["nalusuan-island--natsumatope-pier-rooftop", "arc-de-triomphe-paris--fr2-0044", "paris-nord-villepinte--fr2-0046", "buc-ees-texas-city--v442-r73-0012"]], "本物のデータ：海外の登場 29件（v442 で Buc-ee's の1件）（v438 で Sugbo Mercado の1件、v441 で 4th の特典映像「おフランス旅行記」の2件）（推定はナルスアン島の桟橋と屋上・おフランス旅行記の2件）");
  const photos = SEICHI_SPOT_PHOTOS.filter((photo) => overseasIds.has(photo.spotId));
  assertEqual([new Set(SEICHI_SPOT_PHOTOS.map((photo) => photo.spotId)).size >= 196, photos.length, photos.every((photo) => photo.verifiedBy === "verifier"), photos.some((photo) => photo.spotId === "mactan-cebu-international-airport")], [true, 17, true, false], "本物のデータ：海外の場所の写真 17枚（検証役の版。空港の写真は入れない。v441 seichi-photos で凱旋門を足した。v442 seichi-photos でパリ・ヒューストン・セブ島・マクタン島を足した。v445 seichi でナルスアン島を足した）・写真のある場所は全部で 196か所以上（v440 R-18 で私的な場所 5 か所、v441 でディズニー・市川市動植物園の写真の行を外した。当時と今の2枚組があるので、行の数ではなく場所の数で数える）");
  const ledger = (songId) => SEICHI_MV_LEDGER.find((row) => row.songId === songId);
  assertEqual([ledger("natsumatope").locationResearch, ledger("natsumatope").checkedAt, ledger("be-selfish").locationResearch, ledger("be-selfish").note], ["found", "2026-12-05", "found", "韓国で2日間撮影された MV です（公式の説明欄）。撮影した都市・スタジオは公表されていません"], "本物のデータ：MV の台帳（ナツマトペ・Be Selfish）は検証役の版のとおり found");
  // 区分：雑誌（取材・訪問の記事）は「MV撮影地」ではなく「本人SNS・訪問地」
  const sectionIds = (section) => filterSeichiEntries(ALL_INDEX, { ...DEFAULT_SEICHI_FILTERS, section }).map((entry) => entry.id);
  // 雑誌（取材・訪問の記事）の登場だけの場所（国内：SUUMOタウン・つなぐ旅・ゴルフの連載）
  const magazineOnly = ALL_INDEX.entries.filter((entry) => entry.appearances.length > 0 && entry.appearances.every((item) => item.kind === "magazine")).map((entry) => entry.id);
  assertEqual([sectionIds("mv").includes("shanghai-disney-resort"), sectionIds("sns").includes("shanghai-disney-resort"), magazineOnly.length >= 5 && magazineOnly.every((id) => !sectionIds("mv").includes(id) && sectionIds("sns").includes(id)), sectionIds("mv").includes("cebu-island")], [false, true, true, true], "区分：取材・訪問の記事（上海ディズニー・SUUMOタウンなど）は「本人SNS・訪問地」に入り、「MV撮影地」には入らない");

  // 画面：広い範囲の場所の写真は「島の写真」など（撮影の場面の写真ではないと分かるように）
  const screen = setupScreen();
  const { main, spotBox, spotBack } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    openSearchFromOutside({ area: "海外" });
    const card = (id) => main.querySelector(`.seichi-card[data-spot-id="${id}"]`);
    const badgeOf = (id) => card(id)?.querySelector(".seichi-spot-photo-badge")?.textContent;
    assertEqual([main.querySelectorAll("#seichi-results .seichi-card").length, badgeOf("caohagan-island"), badgeOf("myeongdong"), badgeOf("eiffel-tower"), card("caohagan-island")?.querySelector("[data-wide]") !== null], [24, "島の写真", "地域の写真", "写真", true], "一覧（本物のデータ）：海外 24か所（v442 で Buc-ee's）（v441 で凱旋門）。島・地域の写真の札は「島の写真」「地域の写真」（施設はふつうの「写真」）");
    assertEqual(main.querySelector(".seichi-visual-note")?.textContent.includes("「島の写真」など＝島・地域そのものの写真（撮影の場面ではありません）"), true, "一覧：札の説明に「島の写真」の意味");
    openSpot("caohagan-island");
    assertEqual(
      [spotBox.querySelector("#seichi-spot-wide")?.textContent, spotBox.querySelector("#seichi-spot-photo-wide-note")?.textContent, spotBox.querySelector(".seichi-spot-photo-badge")?.textContent],
      ["撮影地：カオハガン島（フィリピン）※島の中のどこかは分かっていません", "島そのものの写真です。撮影の場面の写真ではありません（島の中のどこで撮影したかは分かっていません）。", "島の写真"],
      "詳細（カオハガン島）：広い範囲の情報・島そのものの写真で撮影の場面ではない、と書く",
    );
    spotBack.click();
    openSpot("south-korea");
    assertEqual(spotBox.querySelector("#seichi-spot-wide")?.textContent, "撮影地：韓国※国の中のどこかは分かっていません", "詳細（Be Selfish の韓国）：国までしか分からないと書く");
    spotBack.click();
    // MV 図鑑：Be Selfish は「国まで」・台帳の注（都市・スタジオは非公表）
    openMvFromOutside({ songId: "be-selfish" });
    assertEqual(
      [main.querySelector("#seichi-mv-scenes .seichi-scene-wide")?.textContent, [...main.querySelectorAll("#seichi-mv-scenes .seichi-badge")].map((item) => item.textContent).includes("広い範囲"), main.querySelector("#seichi-research-status")?.textContent.includes("撮影した都市・スタジオは公表されていません")],
      ["撮影地：韓国※国の中のどこかは分かっていません", true, true],
      "MV 図鑑（Be Selfish）：撮影地は国まで（都市・スタジオは非公表）と分かる",
    );
    openMvFromOutside({ songId: "natsumatope" });
    const scenes = [...main.querySelectorAll("#seichi-mv-scenes .seichi-scene-card")];
    assertEqual([scenes.length, scenes.filter((item) => item.querySelector(".seichi-scene-wide")).length], [6, 4], "MV 図鑑（ナツマトペ）：6か所の場面（v438 で Sugbo Mercado）（空港は施設まで・4つの島は広い範囲と書く）");
    // 地図：海外を選ぶと海外のピン（12か所）の範囲へ・国を選ぶとその国の範囲へ
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    main.querySelector('#seichi-scope-map [data-scope="overseas"]').click();
    let map = fakeMap();
    let view = await runMapViewForTest(map);
    assertEqual([view.fitted.mode, map.calls[0][0], JSON.stringify(map.calls[0][1]) === JSON.stringify(overseasViewBounds(ALL_INDEX.entries, ""))], ["overseas", "fitToBounds", true], "地図（本物のデータ）：［海外］で海外のピンの範囲へ");
    main.querySelector('#seichi-country-map [data-country="PH"]').click();
    map = fakeMap();
    await runMapViewForTest(map);
    assertEqual(map.calls[0], ["fitToBounds", overseasViewBounds(ALL_INDEX.entries, "PH")], "地図（本物のデータ）：フィリピンを選ぶとフィリピンの範囲へ");
  } finally {
    screen.cleanup();
  }

  // 質問AI：本物のデータ（全体検索の索引の海外の行）で、5つの質問
  setOverseasSeichiRowsForTest(null);
  const ask = (question) => answerQuestion(question, { today: "2026-12-05", withSources: true });
  const valid = (answer) => answer.actions.map((action) => [action.screen, action.params.area ?? action.params.spotId ?? action.params.songId, isValidQaAction(action)]);
  const list = ask("イコラブの海外の聖地は？");
  assertEqual([list.status, list.text.startsWith("海外の聖地は24か所です"), valid(list)], ["answer", true, [["seichiSearch", "海外", true]]], "質問AI（本物）：海外の聖地 → 24か所（v442 で Buc-ee's）（v441 で凱旋門を足した）・聖地のさがす（海外）へ");
  const natsu = ask("ナツマトペはどこで撮影した？");
  assertEqual([natsu.status, ["セブ島", "マクタン島", "ナルスアン島", "カオハガン島", "マクタン・セブ国際空港"].every((name) => natsu.text.includes(name)), valid(natsu)], ["answer", true, [["seichiSearch", "フィリピン", true], ["mvBook", "natsumatope", true]]], "質問AI（本物）：ナツマトペの撮影地 → 4つの島と空港・フィリピンの聖地と MV 図鑑へ");
  const korea = ask("韓国で撮影したMVは？");
  assertEqual([korea.status, korea.text.includes("「Be Selfish」"), korea.text.includes("聖地巡礼のデータ"), valid(korea)], ["answer", true, true, [["seichiSpot", "south-korea", true], ["mvBook", "be-selfish", true]]], "質問AI（本物）：韓国で撮影した MV → Be Selfish（聖地のデータ）");
  const live = ask("イコラブは海外ライブをしたことがある？");
  assertEqual([live.status, live.text.startsWith("はい。"), ["大港開唱", "台北", "JAPAN EXPO", "C3 in Shanghai", "Anime Matsuri"].every((word) => live.text.includes(word)), valid(live)], ["answer", true, true, [["seichiSearch", "海外", true]]], "質問AI（本物）：海外ライブ → はい・台湾・フランス・中国・アメリカの公演とイベント");
  const usa = ask("アメリカではどこでライブをした？");
  assertEqual([usa.status, usa.text.includes("ジョージ・R・ブラウン・コンベンションセンター"), usa.text.includes("2024年8月10日"), usa.text.includes("台北"), valid(usa)], ["answer", true, true, false, [["seichiSpot", "george-r-brown-convention-center", true]]], "質問AI（本物）：アメリカのライブ → ヒューストンの会場だけ・その場所へ");
}
