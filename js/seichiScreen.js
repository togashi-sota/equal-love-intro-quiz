// 聖地巡礼モードの画面を担当するファイル（2026-12-03新設）。
//
// 画面は3つ（index.html・js/screens.js）：
//   seichi      … モードのトップ。タブ：地図／一覧／メンバー別／マイ巡礼
//   seichiSpot  … スポットの詳細（大事な情報から順に：名前・場所 → 作品・メンバー → 登場シーン → 地図・行き方 → 写真再現 → 巡礼の記録 → 情報源・注意）
//   seichiRoute … 巡礼ルート（自分のルートの編集）／共有リンクで開いたルート・一覧
// 計算は js/seichiModel.js、記録の保存は js/seichiStore.js、共有リンクは js/seichiShare.js、地図は js/seichiMap.js。
// 画面の移動（navigateWithScrollMemory）・効果音は main.js から受け取る（同じ処理を二重に書かない）。
//
// 【守ること】
// ・位置情報は、本人がボタン（現在地／近い順／GPS チェックイン）を押したときだけ1回取る。保存しない・共有しない。モードを出たら忘れる
// ・未確認（unverified）のスポット・登場は出さない。ファン調査の推定（fan-probable）は、そうと分かるように出す
// ・写真再現・巡礼アルバムは、つなぎ口（js/seichiPhotoHooks.js）に登録されるまで「準備中」で押せない
// ・データの文字は textContent で入れる（innerHTML にデータを入れない）
import { SEICHI_SPOTS, SEICHI_DATA_CHECKED_AT, SEICHI_DATA_IS_SAMPLE } from "./data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "./data/seichiAppearances.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import {
  validateSeichiData,
  SEICHI_SECTIONS,
  SEICHI_CATEGORY_LABELS,
  SEICHI_KIND_LABELS,
  SEICHI_STATUS_LABELS,
  SEICHI_CONFIRM_SCOPE_LABELS,
  SEICHI_CONFIRM_SCOPE_TEXTS,
  SEICHI_VISIT_LABELS,
  SEICHI_CLOSED_LABELS,
  SEICHI_PRECISION_LABELS,
  SEICHI_POST_PLATFORM_LABELS,
  SEICHI_GROUP_LABELS,
  SEICHI_KINDS,
  PREFECTURES,
  REGIONS,
} from "./seichiSchema.js";
import {
  buildSeichiIndex,
  filterSeichiEntries,
  sanitizeSeichiFilters,
  DEFAULT_SEICHI_FILTERS,
  groupByPrefecture,
  groupByWork,
  listSeichiMembers,
  buildMemberSections,
  formatDistance,
  formatVideoTime,
  buildOfficialVideoUrl,
  buildGoogleMapsSearchUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsRouteUrl,
  buildGoogleMapsLegUrls,
  TRAVEL_MODES,
  ROUTE_MAX_SPOTS_FOR_ONE_LINK,
  judgeCheckIn,
  distanceMeters,
} from "./seichiModel.js";
import { getSharedSeichiStore, todayInJapan, SEICHI_FILTERS_STORAGE_KEY, ROUTE_MAX_SPOTS, ROUTE_NAME_MAX_LENGTH, MEMO_MAX_LENGTH } from "./seichiStore.js";
import { buildSeichiShareUrl, buildSpotShareText, buildRouteShareText, buildRecordShareText, shareOrCopy, SHARE_LIST_MAX_SPOTS } from "./seichiShare.js";
import { loadLeaflet, createSeichiMap } from "./seichiMap.js";
import { getSeichiPhotoFeature, hasSeichiPhotoFeature, onSeichiPhotoFeatureChange, onSeichiPhotosChanged } from "./seichiPhotoHooks.js";
import { buildSeichiCandidate, buildCandidateFile, candidateFileName, loadCandidates, saveCandidates, CANDIDATES_MAX } from "./seichiCandidate.js";

// seichiPhoto（写真再現・巡礼アルバム・バックアップ。js/seichiPhotoScreen.js）もモードの中（出入りで現在地を忘れない）
const SEICHI_SCREENS = new Set(["seichi", "seichiSpot", "seichiRoute", "seichiPhoto"]);
const TAB_STORAGE_KEY = "equalLoveSeichi.tab.v1";
const TABS = [
  { id: "map", label: "地図" },
  { id: "list", label: "一覧" },
  { id: "member", label: "メンバー別" },
  { id: "my", label: "マイ巡礼" },
];

// ---- 小さな DOM の部品 ----

// h("div", { class: "x", text: "…", onclick }, 子ども…)。文字はいつも textContent（データを HTML として読まない）
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === false) return;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else if (key === "hidden") element.hidden = true;
    else if (value === true) element.setAttribute(key, "");
    else element.setAttribute(key, String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return element;
}

// 子どもを足す（null・false は飛ばす。条件つきの部品をそのまま渡せるように）
function put(parent, ...children) {
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child);
  });
}

// 外のページへのリンク（新しいタブ。元のページへ情報を渡さない）
function externalLink(url, text, className = "seichi-ext-link") {
  return h("a", { class: className, href: url, target: "_blank", rel: "noopener noreferrer" }, text, h("span", { class: "seichi-ext-mark", "aria-hidden": "true", text: "↗" }));
}

function badge(text, kind = "") {
  return h("span", { class: `seichi-badge${kind ? ` seichi-badge--${kind}` : ""}`, text });
}

function statusBadge(status) {
  if (status === "fan-probable") return badge("ファン調査による推定", "probable");
  if (status === "confirmed") return badge("確認済み", "confirmed");
  return null;
}

// 【2026-12-03 公開前の直し】「確かめられていること」「まだ確かめられていないこと」（js/seichiSchema.js の SEICHI_CONFIRM_SCOPE_TEXTS）。
// 施設の名前が正しいだけで、撮影の場面・位置まで確かめたと誤解されないようにする
function confirmScopeLines(spot) {
  const scopes = [spot.confirmScope, ...(spot.secondaryScopes ?? [])].filter((scope, index, all) => SEICHI_CONFIRM_SCOPE_TEXTS[scope] && all.indexOf(scope) === index);
  const known = scopes.map((scope) => SEICHI_CONFIRM_SCOPE_TEXTS[scope].known).filter(Boolean);
  const unknown = [...new Set(scopes.map((scope) => SEICHI_CONFIRM_SCOPE_TEXTS[scope].unknown).filter(Boolean))];
  if (spot.precision !== "exact" && !scopes.includes("shot-position") && scopes.some((scope) => scope.startsWith("filmed") || scope === "fan-estimate")) {
    const text = "地図の位置は施設・エリアの代表の地点で、撮影した場所そのものではありません。";
    if (!unknown.includes(text)) unknown.push(text);
  }
  return [
    known.length ? h("p", { class: "seichi-scope-known" }, h("b", { text: "確かめられていること：" }), known.join("")) : null,
    unknown.length ? h("p", { class: "seichi-scope-unknown" }, h("b", { text: "まだ確かめられていないこと：" }), unknown.join("")) : null,
  ];
}

function formatDate(date) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

function placeText(spot) {
  return `${spot.prefecture}${spot.city ?? ""}`;
}

// ---- 状態（この起動の間だけ。位置はここにしか持たない） ----

const ui = {
  ready: false,
  dataProblem: null,
  index: null,
  store: null,
  callbacks: null,
  elements: null,
  returnScreen: "start",
  tab: "map",
  filters: { ...DEFAULT_SEICHI_FILTERS },
  groupBy: "none", // none ／ prefecture ／ work
  origin: null, // 近い順・地図の現在地（押したときだけ。保存しない）
  originMessage: "",
  memberId: "",
  memberIncludeGroupWide: false,
  map: null,
  mapState: "idle", // idle ／ loading ／ ready ／ error
  mapSelectedId: null,
  pendingFocusSpotId: null,
  spotId: null,
  spotReturnScreen: "seichi",
  checkInMessage: null,
  route: null, // { mode: "edit"|"shared", routeId, name, spotIds, sharedType, unknownCount }
  routeMap: null,
  routeMapState: "idle",
  routeTravelMode: "walking",
  shareBox: null, // 共有の確認を出している所
  recordShare: null, // { selected: Set, includeDates }
  candidates: [],
  candidateMessage: "",
};

// ---- 初期化 ----

// elements：{ mainContainer, spotContainer, routeContainer, mainBackButton, spotBackButton, routeBackButton }
// callbacks：{ navigate(screenName), playClickSound(), playBackSound(), onScreenChange(listener),
//   テスト用（省略するとブラウザの本物）：store（記録）, storage（絞り込み・タブ・候補を覚える所）, geolocation, navigatorRef,
//   mapsEnabled（false で地図を読み込まない） }
export function initSeichiScreen(elements, callbacks) {
  ui.elements = elements;
  ui.callbacks = callbacks;
  ui.store = callbacks.store ?? getSharedSeichiStore();

  // データを確かめてから使う（エラーがあれば何も出さず、そのことを伝える。壊れたデータを訪問先として見せない）
  const check = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, {
    songIds: SONGS.map((song) => song.id),
    memberIds: MEMBERS.map((member) => member.id),
    liveIds: LIVE_EVENTS.map((live) => live.id),
  });
  if (check.errors.length > 0) {
    ui.dataProblem = check.errors;
    console.error("[聖地巡礼] データにエラーがあるため表示しません", check.errors);
    ui.index = buildSeichiIndex({});
  } else {
    ui.index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  }

  ui.filters = readSavedFilters();
  ui.tab = readSavedTab();
  ui.candidates = loadCandidates(safeStorage());

  elements.mainBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    callbacks.navigate(ui.returnScreen);
  });
  elements.spotBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    callbacks.navigate(ui.spotReturnScreen);
  });
  elements.routeBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    callbacks.navigate("seichi");
    renderMain();
  });

  ui.store.onChange(() => {
    if (!ui.ready) return;
    const screen = document.body.dataset.screen;
    if (screen === "seichi") renderActivePanel();
    if (screen === "seichiSpot") renderSpotRecords();
  });
  onSeichiPhotoFeatureChange(() => {
    if (!ui.ready) return;
    if (document.body.dataset.screen === "seichi") renderActivePanel();
    if (document.body.dataset.screen === "seichiSpot" && ui.spotId) renderSpotDetail(ui.spotId);
  });
  // 写真が増えた・消えた：詳細の「この場所の自分の写真：N枚」を数え直す（写真の画面にいる間も、戻ったときのために直しておく）
  onSeichiPhotosChanged(() => {
    if (ui.ready && ui.spotId) refreshSpotPhotoCount(ui.spotId);
  });
  // モードを出たら、位置（近い順・地図の現在地）を忘れる
  callbacks.onScreenChange?.((screenName) => {
    if (SEICHI_SCREENS.has(screenName)) {
      // トップへ戻ったとき：詳細で変えた「行きたい」などを描き直す（地図は、まだなら作る・大きさを測り直す）
      if (screenName === "seichi" && ui.ready) {
        renderActivePanel();
        if (ui.tab === "map") requestAnimationFrame(() => ui.map?.refreshSize());
      }
      if (screenName === "seichiRoute") requestAnimationFrame(() => ui.routeMap?.refreshSize());
      if (screenName === "seichiSpot" && ui.ready && ui.spotId) refreshSpotPhotoCount(ui.spotId);
      return;
    }
    forgetPosition();
  });

  buildMainSkeleton();
  ui.ready = true;
}

// 絞り込み・タブ・候補を覚える場所（テストではにせもの〈callbacks.storage〉を使う）
function safeStorage() {
  if (ui.callbacks?.storage) return ui.callbacks.storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readSavedFilters() {
  try {
    return sanitizeSeichiFilters(JSON.parse(safeStorage()?.getItem(SEICHI_FILTERS_STORAGE_KEY) ?? "null"), { memberIds: MEMBERS.map((member) => member.id) });
  } catch {
    return { ...DEFAULT_SEICHI_FILTERS };
  }
}

function saveFilters() {
  try {
    // 近い順（現在地）は保存しない
    const { sort, ...rest } = ui.filters;
    safeStorage()?.setItem(SEICHI_FILTERS_STORAGE_KEY, JSON.stringify({ ...rest, sort: sort === "near" ? "north" : sort }));
  } catch {
    // 保存できなくても困らない（次に開いたとき初期の絞り込みになるだけ）
  }
}

function readSavedTab() {
  try {
    const tab = safeStorage()?.getItem(TAB_STORAGE_KEY);
    return TABS.some((item) => item.id === tab) ? tab : "map";
  } catch {
    return "map";
  }
}

function forgetPosition() {
  ui.origin = null;
  ui.originMessage = "";
  if (ui.filters.sort === "near") ui.filters.sort = "north";
  ui.map?.clearUserPosition();
}

// ---- 入口 ----

// ホーム・共有リンクから開く。returnScreen：［戻る］の行き先
export function openSeichi({ returnScreen = "start", tab = null } = {}) {
  if (returnScreen && !SEICHI_SCREENS.has(returnScreen)) ui.returnScreen = returnScreen;
  if (tab && TABS.some((item) => item.id === tab)) ui.tab = tab;
  ui.callbacks.navigate("seichi");
  window.scrollTo(0, 0);
  renderMain();
}

// 共有リンク（js/seichiShare.js の readSeichiShareFromUrl の結果）を開く
export function openSeichiShared(shared, { returnScreen = "start" } = {}) {
  if (!shared) return false;
  ui.returnScreen = returnScreen;
  if (shared.type === "spot") {
    if (shared.spotIds.length === 0) {
      openSeichi({ returnScreen });
      showMainNotice("共有されたスポットは、このアプリの版では見つかりませんでした（アプリを新しくすると見られることがあります）。");
      return true;
    }
    renderMain();
    openSpot(shared.spotIds[0], { from: "seichi" });
    return true;
  }
  ui.route = { mode: "shared", routeId: null, name: "", spotIds: shared.spotIds, sharedType: shared.type, unknownCount: shared.unknownCount };
  renderMain();
  ui.callbacks.navigate("seichiRoute");
  window.scrollTo(0, 0);
  renderRoute();
  return true;
}

export function listSeichiSpotIds() {
  return ui.index ? ui.index.entries.map((entry) => entry.id) : [];
}

// 写真の画面（js/seichiPhotoScreen.js）に渡すスポットのまとめ（画面に出してよい場所だけ。無ければ null）。
// works：作品ごとの名前と、公式の動画・投稿へのリンク（再生位置は確かめてあるときだけ timeLabel）
export function getSeichiSpotSummary(spotId) {
  const entry = ui.index?.byId.get(spotId);
  if (!entry) return null;
  const spot = entry.spot;
  return {
    spotId: spot.spotId,
    name: spot.name,
    place: placeText(spot),
    status: spot.status,
    works: entry.appearances.map((item) => {
      const isVideo = (item.kind === "mv" || item.kind === "youtube") && Boolean(item.url);
      return {
        appearanceId: item.appearanceId,
        kind: item.kind,
        kindLabel: SEICHI_KIND_LABELS[item.kind] ?? "",
        title: item.title,
        date: item.date ?? null,
        videoUrl: isVideo ? buildOfficialVideoUrl(item.url, item.timeSeconds) : null,
        timeLabel: isVideo && Number.isInteger(item.timeSeconds) ? formatVideoTime(item.timeSeconds) : "",
        postUrl: item.post?.url ?? null,
      };
    }),
    memberNames: [...entry.memberIds].map((id) => ui.index.membersById.get(id)?.name).filter(Boolean),
  };
}

// ---- モードのトップ ----

function buildMainSkeleton() {
  const container = ui.elements.mainContainer;
  container.replaceChildren();
  const total = ui.index.entries.length;
  const confirmed = ui.index.entries.filter((entry) => entry.spot.status === "confirmed").length;
  const probable = total - confirmed;

  const summary = h(
    "div",
    { class: "seichi-summary" },
    h("p", { class: "seichi-summary-count" }, h("b", { text: `${total}か所` }), `（確認済み ${confirmed}・ファン調査による推定 ${probable}）`),
    h(
      "details",
      { class: "seichi-about" },
      h("summary", { text: "このモードとデータについて" }),
      SEICHI_DATA_IS_SAMPLE
        ? h("p", { class: "seichi-about-sample", text: "いまは見本のデータ（公式に発表されたライブ会場）だけが入っています。MV・番組・メンバーの SNS などの場所は、確かめてから追加します。" })
        : null,
      h("p", { text: "「確認済み」は公式の発表・本人の投稿・施設の公式の情報など、直接の根拠がある場所です。「ファン調査による推定」は、公開の映像や写真から一致が強いものの、公式の確認がない場所です（根拠と注意書きを添えています）。確かめられない場所は載せていません。" }),
      h("p", { text: "地図は OpenStreetMap、行き方は Google マップ（リンクを開くだけ）を使います。移動時間はアプリでは出しません。" }),
      h("p", { text: "位置情報は［現在地］［近い順］［GPS でチェックイン］を押したときだけ1回使い、保存も共有もしません。行きたい場所・巡礼の記録・ルートはこの端末だけに保存します。" }),
      h("p", { text: "訪問するときは、営業中のお店での長い撮影や、ほかの人が写る撮影は控え、私有地・立入禁止の場所には入らないでください。" }),
      h("p", { class: "seichi-about-date", text: `データの確認日：${formatDate(SEICHI_DATA_CHECKED_AT)}` }),
    ),
  );
  const notice = h("p", { class: "seichi-notice", id: "seichi-main-notice", role: "status", hidden: true });
  const problem = ui.dataProblem ? h("p", { class: "seichi-notice seichi-notice--warn", text: "聖地のデータに問題が見つかったため、いまは表示していません。アプリを新しくしてから、もう一度開いてください。" }) : null;

  const tablist = h("div", { class: "seichi-tabs", role: "tablist", "aria-label": "聖地巡礼の表示" });
  TABS.forEach((tab) => {
    put(tablist, 
      h("button", {
        class: "seichi-tab",
        type: "button",
        role: "tab",
        id: `seichi-tab-${tab.id}`,
        "aria-controls": `seichi-panel-${tab.id}`,
        dataset: { seichiTab: tab.id },
        text: tab.label,
        onclick: () => switchTab(tab.id),
      }),
    );
  });
  // 矢印キーでタブを移る
  tablist.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = TABS.findIndex((tab) => tab.id === ui.tab);
    const next = TABS[(index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    switchTab(next.id);
    container.querySelector(`[data-seichi-tab="${next.id}"]`)?.focus();
  });

  const panels = TABS.map((tab) => h("div", { class: "seichi-panel", role: "tabpanel", id: `seichi-panel-${tab.id}`, "aria-labelledby": `seichi-tab-${tab.id}`, dataset: { seichiPanel: tab.id } }));
  put(container, summary, problem, notice, tablist, ...panels);
  buildMapPanel(panels[0]);
  buildListPanel(panels[1]);
}

// トップの上の知らせ（共有リンクが読めなかったときなど。js/seichiEntry.js からも使う）
export function showMainNotice(text) {
  const notice = document.getElementById("seichi-main-notice");
  if (!notice) return;
  notice.textContent = text;
  notice.hidden = !text;
}

function switchTab(tabId) {
  if (ui.tab !== tabId) ui.callbacks.playClickSound?.();
  ui.tab = tabId;
  try {
    safeStorage()?.setItem(TAB_STORAGE_KEY, tabId);
  } catch {
    // 覚えられなくても困らない
  }
  renderMain();
}

export function renderMain() {
  if (!ui.ready) return;
  const container = ui.elements.mainContainer;
  container.querySelectorAll("[data-seichi-tab]").forEach((button) => {
    const selected = button.dataset.seichiTab === ui.tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  container.querySelectorAll("[data-seichi-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.seichiPanel !== ui.tab;
  });
  renderActivePanel();
}

function renderActivePanel() {
  if (ui.tab === "map") renderMapPanel();
  else if (ui.tab === "list") renderListResults();
  else if (ui.tab === "member") renderMemberPanel();
  else renderMyPanel();
}

function panelOf(tabId) {
  return ui.elements.mainContainer.querySelector(`[data-seichi-panel="${tabId}"]`);
}

// 一覧と地図で共通の絞り込みの結果
function currentResults() {
  return filterSeichiEntries(ui.index, ui.filters, ui.store, ui.origin);
}

function filtersAreActive() {
  const f = ui.filters;
  return Boolean(f.query.trim() || f.section !== "all" || f.memberId || f.prefecture || f.region || f.state !== "all" || f.status !== "all");
}

// ---- 位置（押したときだけ） ----

function geolocationOf() {
  return ui.callbacks.geolocation ?? (typeof navigator !== "undefined" ? navigator.geolocation : null);
}

// 1回だけ現在地を取る。戻り値：{ lat, lng, accuracy }。失敗したら { error: 文 }
function requestPositionOnce({ highAccuracy = true, timeout = 15000 } = {}) {
  const geolocation = geolocationOf();
  if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
    return Promise.resolve({ error: "この端末・ブラウザでは位置情報を使えません。手動で記録・検索できます。" });
  }
  return new Promise((resolve) => {
    try {
      geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
        (error) => resolve({ error: positionErrorText(error), code: error?.code ?? 0 }),
        { enableHighAccuracy: highAccuracy, timeout, maximumAge: 0 },
      );
    } catch {
      resolve({ error: "現在地を取得できませんでした。手動で記録・検索できます。" });
    }
  });
}

export function positionErrorText(error) {
  if (error?.code === 1) return "位置情報の利用が許可されていません。端末やブラウザの設定で許可するか、手動で記録・検索してください。";
  if (error?.code === 3) return "時間内に現在地を取得できませんでした。屋外で少し待ってから、もう一度お試しください。";
  return "現在地を取得できませんでした（電波・端末の設定を確かめてください）。手動でも記録・検索できます。";
}

// ---- 地図のタブ ----

function buildMapPanel(panel) {
  put(panel, 
    h(
      "div",
      { class: "seichi-map-toolbar" },
      h("button", { class: "seichi-button seichi-button--small", type: "button", id: "seichi-map-locate", text: "現在地を表示", onclick: onMapLocate }),
      h("p", { class: "seichi-map-filter-note", id: "seichi-map-filter-note", hidden: true }),
    ),
    h("p", { class: "seichi-inline-message", id: "seichi-map-locate-message", role: "status", hidden: true }),
    h(
      "div",
      { class: "seichi-map-frame" },
      h("div", { class: "seichi-map", id: "seichi-map", role: "application", "aria-label": "聖地の地図（ピンを押すとスポットの説明）" }),
      h("div", { class: "seichi-map-overlay", id: "seichi-map-overlay", role: "status" }),
    ),
    h("p", { class: "seichi-map-unknown", id: "seichi-map-unknown", hidden: true }),
    h("div", { class: "seichi-map-selected", id: "seichi-map-selected", "aria-live": "polite" }),
    h("p", { class: "seichi-map-credit-note", text: "地図：© OpenStreetMap contributors（地図の右下）。地図が表示できないときも、［一覧］から全部の場所を見られます。" }),
  );
}

async function renderMapPanel() {
  const results = currentResults();
  const note = document.getElementById("seichi-map-filter-note");
  if (note) {
    note.hidden = !filtersAreActive();
    note.replaceChildren(
      `一覧の絞り込み（${results.length}か所）を地図にも使っています`,
      h("button", { class: "seichi-text-button", type: "button", text: "解除", onclick: () => resetFilters() }),
    );
  }
  const unknown = results.filter((entry) => !entry.located && entry.spot.visit !== "no-visit");
  const noVisit = results.filter((entry) => entry.spot.visit === "no-visit");
  const unknownNote = document.getElementById("seichi-map-unknown");
  if (unknownNote) {
    const lines = [];
    if (unknown.length > 0) lines.push(`位置の詳細が分からないため、地図にピンを出していない場所が ${unknown.length}か所あります（［一覧］で見られます）。`);
    if (noVisit.length > 0) lines.push(`一般の人が自由に入れるとは限らない場所 ${noVisit.length}か所は、地図にピンを出していません（作品との関係は［一覧］で見られます）。`);
    unknownNote.hidden = lines.length === 0;
    unknownNote.textContent = lines.join(" ");
  }
  renderMapSelected();
  await ensureMainMap();
  if (ui.map && ui.mapState === "ready") {
    ui.map.refreshSize();
    ui.map.setSpots(results, { stateOf: (spotId) => (ui.store.isVisited(spotId) ? "visited" : ui.store.isWished(spotId) ? "wish" : "") });
    if (ui.pendingFocusSpotId) {
      const spotId = ui.pendingFocusSpotId;
      ui.pendingFocusSpotId = null;
      ui.mapSelectedId = spotId;
      if (!ui.map.focusSpot(spotId)) ui.map.fitToSpots(results);
      renderMapSelected();
    } else if (!ui.mapFitted) {
      ui.map.fitToSpots(results);
      ui.mapFitted = true;
    }
    if (ui.mapSelectedId) ui.map.setSelected(ui.mapSelectedId);
    if (ui.origin) ui.map.showUserPosition(ui.origin);
  }
}

function setMapOverlay(text, { retry = false } = {}) {
  const overlay = document.getElementById("seichi-map-overlay");
  if (!overlay) return;
  overlay.hidden = !text;
  overlay.replaceChildren();
  if (!text) return;
  put(overlay, h("p", { text }));
  if (retry) {
    put(overlay, 
      h(
        "div",
        { class: "seichi-map-overlay-actions" },
        h("button", { class: "seichi-button seichi-button--small", type: "button", text: "もう一度読み込む", onclick: () => { ui.mapState = "idle"; renderMapPanel(); } }),
        h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", text: "一覧で見る", onclick: () => switchTab("list") }),
      ),
    );
  }
}

// テストでは地図（ライブラリ・地図の画像）を読み込まない（callbacks.mapsEnabled: false）
const mapsEnabled = () => ui.callbacks?.mapsEnabled !== false;

async function ensureMainMap() {
  if (!mapsEnabled()) return;
  // トップの画面が見えていないとき（共有リンクで詳細を直接開いたときなど）は、地図を読み込まない
  if (document.body.dataset.screen !== "seichi") return;
  if (ui.mapState === "ready" || ui.mapState === "loading") return;
  const container = document.getElementById("seichi-map");
  if (!container || panelOf("map")?.hidden) return;
  ui.mapState = "loading";
  setMapOverlay("地図を読み込んでいます…");
  try {
    const L = await loadLeaflet();
    if (!ui.map) {
      ui.map = createSeichiMap(L, container, {
        onSelectSpot: (spotId) => {
          ui.mapSelectedId = spotId;
          ui.map.setSelected(spotId);
          renderMapSelected();
        },
        onTileProblem: (kind) => {
          if (kind === "tile-error") setMapOverlay("地図の画像を読み込めませんでした（通信を確かめてください）。ピン・一覧はそのまま使えます。", { retry: false });
          else setMapOverlay("");
        },
      });
    }
    ui.mapState = "ready";
    setMapOverlay("");
    ui.mapFitted = false;
    // ピンを置くのは呼び出し元（renderMapPanel）の続き。ここでもう一度描くと、ピンを2回作り直してしまう
  } catch (error) {
    ui.mapState = "error";
    console.warn("[聖地巡礼] 地図を準備できませんでした", error);
    setMapOverlay("地図を表示できませんでした（通信がないか、読み込みに失敗しました）。一覧からはいつでも見られます。", { retry: true });
  }
}

function renderMapSelected() {
  const box = document.getElementById("seichi-map-selected");
  if (!box) return;
  const entry = ui.mapSelectedId ? ui.index.byId.get(ui.mapSelectedId) : null;
  box.replaceChildren();
  if (!entry) {
    put(box, h("p", { class: "seichi-map-hint", text: "ピンを押すと、ここに場所の説明が出ます。数字の丸は、近くにある場所のまとまりです（押すと広がります）。" }));
    return;
  }
  put(box, spotCard(entry, { compact: false }));
}

async function onMapLocate() {
  ui.callbacks.playClickSound?.();
  const message = document.getElementById("seichi-map-locate-message");
  const show = (text) => {
    if (!message) return;
    message.hidden = !text;
    message.textContent = text;
  };
  show("現在地を確かめています…（1回だけ使い、保存しません）");
  const position = await requestPositionOnce({ highAccuracy: false, timeout: 15000 });
  if (position.error) {
    show(position.error);
    return;
  }
  ui.origin = position;
  show(`現在地を表示しました（誤差 ${formatDistance(position.accuracy)}）。位置は保存していません。`);
  ui.map?.showUserPosition(position);
}

// ---- 一覧のタブ ----

function selectField(id, label, options, value, onChange) {
  const select = h("select", { id, class: "seichi-select", onchange: (event) => onChange(event.target.value) });
  options.forEach(([optionValue, text]) => {
    const option = h("option", { value: optionValue, text });
    if (optionValue === value) option.selected = true;
    put(select, option);
  });
  return h("label", { class: "seichi-field", for: id }, h("span", { class: "seichi-field-label", text: label }), select);
}

function buildListPanel(panel) {
  const search = h("input", {
    id: "seichi-search-input",
    class: "seichi-search-input",
    type: "search",
    placeholder: "場所・曲名・メンバー・愛称で探す",
    "aria-label": "聖地を検索（場所・都道府県・曲名・メンバー・愛称）",
    autocomplete: "off",
    enterkeyhint: "search",
    value: ui.filters.query,
  });
  search.addEventListener("input", () => {
    ui.filters.query = search.value;
    saveFilters();
    renderListResults();
  });
  const chips = h("div", { class: "seichi-chips", role: "group", "aria-label": "区分で絞り込む", id: "seichi-section-chips" });
  [["all", "すべて"], ...SEICHI_SECTIONS.map((section) => [section.id, section.label])].forEach(([id, label]) => {
    put(chips, 
      h("button", {
        class: "seichi-chip",
        type: "button",
        dataset: { section: id },
        text: label,
        onclick: () => {
          ui.filters.section = id;
          saveFilters();
          renderListResults();
        },
      }),
    );
  });
  const more = h(
    "details",
    { class: "seichi-more-filters", id: "seichi-more-filters" },
    h("summary", { text: "さらに絞り込む・並べ替え" }),
    h("div", { class: "seichi-field-grid", id: "seichi-field-grid" }),
    h(
      "div",
      { class: "seichi-near-row" },
      h("button", { class: "seichi-button seichi-button--small", type: "button", id: "seichi-near-button", text: "現在地から近い順にする", onclick: onNearSort }),
      h("p", { class: "seichi-inline-message", id: "seichi-near-message", role: "status", hidden: true }),
    ),
  );
  put(panel, 
    h("div", { class: "seichi-search-row" }, search),
    chips,
    more,
    h("div", { class: "seichi-result-bar" }, h("p", { class: "seichi-result-count", id: "seichi-result-count", role: "status" }), h("button", { class: "seichi-text-button", type: "button", id: "seichi-reset-filters", text: "条件をリセット", onclick: () => resetFilters() })),
    h("div", { class: "seichi-results", id: "seichi-results" }),
  );
}

function renderFilterFields() {
  const grid = document.getElementById("seichi-field-grid");
  if (!grid) return;
  const f = ui.filters;
  const update = (key) => (value) => {
    ui.filters[key] = value;
    if (key === "region" && value) ui.filters.prefecture = "";
    if (key === "prefecture" && value) ui.filters.region = "";
    saveFilters();
    renderListResults();
  };
  const usedPrefectures = PREFECTURES.filter((name) => ui.index.entries.some((entry) => entry.spot.prefecture === name));
  const members = listSeichiMembers(ui.index);
  grid.replaceChildren(
    selectField("seichi-filter-member", "メンバー", [["", "全員"], ...members.map((member) => [member.id, `${member.name}${member.graduated ? "（卒業）" : ""}`])], f.memberId, update("memberId")),
    selectField("seichi-filter-region", "地域", [["", "全国"], ...REGIONS.map((name) => [name, name])], f.region, update("region")),
    selectField("seichi-filter-prefecture", "都道府県", [["", "すべて"], ...usedPrefectures.map((name) => [name, name])], f.prefecture, update("prefecture")),
    selectField("seichi-filter-state", "巡礼の状態", [["all", "すべて"], ["wish", "行きたい"], ["visited", "巡礼済み"], ["unvisited", "未訪問"]], f.state, update("state")),
    selectField("seichi-filter-status", "確認状態", [["all", "すべて"], ["confirmed", "確認済みだけ"], ["fan-probable", "ファン調査による推定だけ"]], f.status, update("status")),
    selectField("seichi-filter-group", "まとめ方", [["none", "まとめない"], ["prefecture", "都道府県別"], ["work", "作品別"]], ui.groupBy, (value) => {
      ui.groupBy = value;
      renderListResults();
    }),
    selectField("seichi-filter-sort", "並び", [["north", "北から"], ["new", "新しい作品から"], ...(ui.origin ? [["near", "現在地から近い順"]] : [])], f.sort, update("sort")),
  );
  if (f.memberId) {
    put(grid, 
      h(
        "label",
        { class: "seichi-check" },
        h("input", {
          type: "checkbox",
          id: "seichi-filter-groupwide",
          checked: f.includeGroupWide,
          onchange: (event) => {
            ui.filters.includeGroupWide = event.target.checked;
            saveFilters();
            renderListResults();
          },
        }),
        "グループ全体の場所（メンバーの指定がない登録）も入れる",
      ),
    );
  }
}

function renderListResults() {
  const panel = panelOf("list");
  if (!panel || panel.hidden) return;
  const search = document.getElementById("seichi-search-input");
  if (search && search.value !== ui.filters.query) search.value = ui.filters.query;
  panel.querySelectorAll("[data-section]").forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.section === ui.filters.section)));
  renderFilterFields();
  const results = currentResults();
  const count = document.getElementById("seichi-result-count");
  if (count) count.textContent = `${results.length}か所${ui.filters.sort === "near" && ui.origin ? "（現在地から近い順）" : ""}`;
  const reset = document.getElementById("seichi-reset-filters");
  if (reset) reset.hidden = !filtersAreActive() && ui.groupBy === "none";
  const list = document.getElementById("seichi-results");
  if (!list) return;
  list.replaceChildren();
  if (results.length === 0) {
    put(list, h("p", { class: "seichi-empty", text: ui.index.entries.length === 0 ? "まだ聖地が登録されていません。" : "条件に合う場所はありません。言葉を短くするか、条件をリセットしてください。" }));
    return;
  }
  if (ui.groupBy === "prefecture" || ui.groupBy === "work") {
    const groups = ui.groupBy === "prefecture" ? groupByPrefecture(results) : groupByWork(results);
    groups.forEach((group) => {
      put(list, h("h3", { class: "seichi-group-title", text: ui.groupBy === "work" ? `${group.label}（${group.entries.length}）` : group.label }));
      group.entries.forEach((entry) => put(list, spotCard(entry)));
    });
    return;
  }
  results.forEach((entry) => put(list, spotCard(entry)));
}

function resetFilters() {
  ui.filters = { ...DEFAULT_SEICHI_FILTERS, sort: ui.filters.sort === "near" && ui.origin ? "near" : "north" };
  ui.groupBy = "none";
  saveFilters();
  renderActivePanel();
}

async function onNearSort() {
  ui.callbacks.playClickSound?.();
  const message = document.getElementById("seichi-near-message");
  const show = (text) => {
    if (!message) return;
    message.hidden = !text;
    message.textContent = text;
  };
  show("現在地を確かめています…（1回だけ使い、保存しません）");
  const position = await requestPositionOnce({ highAccuracy: false });
  if (position.error) {
    show(position.error);
    return;
  }
  ui.origin = position;
  ui.filters.sort = "near";
  show(`現在地から近い順に並べました（誤差 ${formatDistance(position.accuracy)}）。位置は保存していません。`);
  renderListResults();
}

// スポットのカード（一覧・地図・メンバー別・マイ巡礼で共通）
function spotCard(entry, { appearances = null, compact = false } = {}) {
  const spot = entry.spot;
  const shown = appearances ?? entry.appearances;
  const worksText = shown.length === 0 ? "" : shown.length === 1 ? `${SEICHI_KIND_LABELS[shown[0].kind]}｜${shown[0].title}` : `${SEICHI_KIND_LABELS[shown[0].kind]}｜${shown[0].title} ほか${shown.length - 1}件`;
  const visited = ui.store.isVisited(spot.spotId);
  const wished = ui.store.isWished(spot.spotId);
  const distance = ui.origin && entry.located ? formatDistance(distanceMeters(ui.origin, spot)) : "";
  const open = h(
    "button",
    { class: "seichi-card-open", type: "button", onclick: () => openSpot(spot.spotId, { from: document.body.dataset.screen === "seichiRoute" ? "seichiRoute" : "seichi" }) },
    h("span", { class: "seichi-card-name", text: spot.name }),
    h(
      "span",
      { class: "seichi-card-meta" },
      h("span", { text: placeText(spot) }),
      h("span", { class: "seichi-card-category", text: SEICHI_CATEGORY_LABELS[spot.category] }),
      distance ? h("span", { class: "seichi-card-distance", text: distance }) : null,
    ),
    worksText && !compact ? h("span", { class: "seichi-card-works", text: worksText }) : null,
    h(
      "span",
      { class: "seichi-card-badges" },
      spot.status === "fan-probable" ? badge("推定", "probable") : null,
      spot.closed ? badge(spot.closed === "closed" ? "閉店・閉館" : "移転", "closed") : null,
      visited ? badge("✓ 巡礼済み", "visited") : null,
      spot.visit === "no-visit" ? badge("地図に出さない場所", "muted") : !entry.located ? badge("位置不明", "muted") : null,
    ),
  );
  const wishButton = h("button", {
    class: `seichi-wish-toggle${wished ? " is-on" : ""}`,
    type: "button",
    "aria-pressed": String(wished),
    "aria-label": wished ? `${spot.name}を行きたい場所から外す` : `${spot.name}を行きたい場所に入れる`,
    title: wished ? "行きたい場所から外す" : "行きたい場所に入れる",
    text: wished ? "♥" : "♡",
    onclick: () => {
      ui.callbacks.playClickSound?.();
      ui.store.setWished(spot.spotId, !ui.store.isWished(spot.spotId));
    },
  });
  return h("div", { class: `seichi-card${visited ? " is-visited" : ""}`, dataset: { spotId: spot.spotId } }, open, wishButton);
}

// ---- メンバー別のタブ ----

function renderMemberPanel() {
  const panel = panelOf("member");
  if (!panel) return;
  panel.replaceChildren();
  const members = listSeichiMembers(ui.index);
  put(panel, h("p", { class: "seichi-panel-lead", text: "メンバーを選ぶと、そのメンバーに関係する登録済みの場所を、6つの区分に分けて見られます。" }));
  const grid = h("div", { class: "seichi-member-grid", role: "group", "aria-label": "メンバーを選ぶ" });
  members.forEach((member) => {
    put(grid, 
      h(
        "button",
        {
          class: `seichi-member-chip${member.graduated ? " is-graduated" : ""}`,
          type: "button",
          "aria-pressed": String(ui.memberId === member.id),
          dataset: { memberId: member.id },
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.memberId = ui.memberId === member.id ? "" : member.id;
            renderMemberPanel();
            document.getElementById("seichi-member-sections")?.scrollIntoView({ block: "start", behavior: "smooth" });
          },
        },
        h("i", { class: "seichi-member-dot", style: member.color ? `background:${member.color}` : null, "aria-hidden": "true" }),
        h("span", { class: "seichi-member-name", text: member.name }),
        member.graduated ? h("small", { text: "卒業" }) : null,
        h("small", { class: "seichi-member-count", text: `${member.count}か所` }),
      ),
    );
  });
  put(panel, grid);
  put(panel, 
    h(
      "label",
      { class: "seichi-check" },
      h("input", {
        type: "checkbox",
        id: "seichi-member-groupwide",
        checked: ui.memberIncludeGroupWide,
        onchange: (event) => {
          ui.memberIncludeGroupWide = event.target.checked;
          renderMemberPanel();
        },
      }),
      "グループ全体の場所（ライブ会場など、メンバーの指定がない登録）も表示する",
    ),
  );
  const sectionsBox = h("div", { class: "seichi-member-sections", id: "seichi-member-sections" });
  put(panel, sectionsBox);
  if (!ui.memberId) {
    put(sectionsBox, h("p", { class: "seichi-empty", text: "上からメンバーを選んでください。" }));
    return;
  }
  const member = members.find((item) => item.id === ui.memberId);
  put(sectionsBox, h("h3", { class: "seichi-member-title", text: `${member?.name ?? ""}の聖地` }));
  buildMemberSections(ui.index, ui.memberId, { includeGroupWide: ui.memberIncludeGroupWide }).forEach((section) => {
    const box = h("section", { class: "seichi-member-section", dataset: { sectionId: section.id }, "aria-label": section.label });
    put(box, h("h4", { class: "seichi-member-section-title" }, section.label, h("small", { text: `${section.items.length}か所` })));
    if (section.items.length === 0) put(box, h("p", { class: "seichi-member-section-empty", text: "登録済みの場所はまだありません。" }));
    section.items.forEach((item) => put(box, spotCard(item.entry, { appearances: item.appearances })));
    put(sectionsBox, box);
  });
  put(sectionsBox, h("p", { class: "seichi-note", text: "確かめられた場所だけを載せています。自宅・宿泊先など、公開されていない生活の場所は載せません。" }));
}

// ---- マイ巡礼のタブ ----

function photoEntryButton(key, label, hint, onClick) {
  const available = hasSeichiPhotoFeature(key);
  return h(
    "button",
    {
      class: `seichi-my-row${available ? "" : " is-pending"}`,
      type: "button",
      disabled: !available,
      "aria-disabled": String(!available),
      dataset: { photoEntry: key },
      onclick: available ? onClick : null,
    },
    h("span", { class: "seichi-my-row-text" }, h("b", { text: label }), h("small", { text: available ? hint : "準備中（次の段階で追加します）" })),
    available ? h("span", { class: "seichi-chevron", "aria-hidden": "true", text: "›" }) : badge("準備中", "muted"),
  );
}

function renderMyPanel() {
  const panel = panelOf("my");
  if (!panel) return;
  panel.replaceChildren();
  const wished = ui.store.wishedSpotIds().map((id) => ui.index.byId.get(id)).filter(Boolean);
  const visitedIds = ui.store.visitedSpotIds();
  const visited = visitedIds.map((id) => ui.index.byId.get(id)).filter(Boolean);
  const allVisits = ui.store.allVisits().filter((visit) => ui.index.byId.has(visit.spotId));
  const unvisitedCount = ui.index.entries.filter((entry) => !ui.store.isVisited(entry.id)).length;

  put(panel, 
    h(
      "div",
      { class: "seichi-my-stats" },
      h("div", { class: "seichi-stat" }, h("b", { text: String(wished.length) }), h("small", { text: "行きたい" })),
      h("div", { class: "seichi-stat" }, h("b", { text: String(visited.length) }), h("small", { text: "巡礼済み" })),
      h("div", { class: "seichi-stat" }, h("b", { text: String(allVisits.length) }), h("small", { text: "訪問の記録" })),
    ),
  );
  if (!ui.store.lastSaveOk()) put(panel, h("p", { class: "seichi-notice seichi-notice--warn", text: "この端末に記録を保存できませんでした（容量がいっぱい・プライベートブラウズなど）。アプリを閉じると消える場合があります。" }));

  // 行きたい場所
  const wishBox = h("section", { class: "seichi-my-section", "aria-label": "行きたい場所" }, h("h3", { class: "seichi-my-title", text: `♡ 行きたい場所（${wished.length}）` }));
  if (wished.length === 0) put(wishBox, h("p", { class: "seichi-empty", text: "一覧・詳細の［♡］で入れると、ここに並びます。" }));
  wished.forEach((entry) => put(wishBox, spotCard(entry, { compact: true })));
  if (wished.length >= 1) {
    put(wishBox, h("button", { class: "seichi-button", type: "button", text: "行きたい場所から巡礼ルートを作る", onclick: () => openRouteEditor(null, { initialSpotIds: wished.slice(0, ROUTE_MAX_SPOTS).map((entry) => entry.id) }) }));
  }
  put(panel, wishBox);

  // 巡礼済み
  const visitedBox = h("section", { class: "seichi-my-section", "aria-label": "巡礼済み" }, h("h3", { class: "seichi-my-title", text: `✓ 巡礼済み（${visited.length}）` }));
  if (visited.length === 0) put(visitedBox, h("p", { class: "seichi-empty", text: "スポットの詳細で［巡礼済みにする］か［GPS でチェックイン］を押すと、ここに並びます。" }));
  visited.forEach((entry) => {
    const visits = ui.store.visitsOf(entry.id);
    put(visitedBox, spotCard(entry, { compact: true }), h("p", { class: "seichi-my-visit-line", text: `最後の訪問：${formatDate(visits[0]?.date)}（${visits.length}回）` }));
  });
  put(visitedBox, 
    h("button", {
      class: "seichi-text-button",
      type: "button",
      text: `まだ行っていない場所を一覧で見る（${unvisitedCount}か所）`,
      onclick: () => {
        ui.filters = { ...DEFAULT_SEICHI_FILTERS, state: "unvisited" };
        saveFilters();
        switchTab("list");
      },
    }),
  );
  put(panel, visitedBox);

  // 巡礼ルート
  const routes = ui.store.routes();
  const routeBox = h("section", { class: "seichi-my-section", "aria-label": "巡礼ルート" }, h("h3", { class: "seichi-my-title", text: `巡礼ルート（${routes.length}）` }));
  routes.forEach((route) => {
    const names = route.spotIds.map((id) => ui.index.byId.get(id)?.spot.name).filter(Boolean);
    put(routeBox, 
      h(
        "button",
        { class: "seichi-my-row", type: "button", onclick: () => openRouteEditor(route.routeId) },
        h("span", { class: "seichi-my-row-text" }, h("b", { text: route.name }), h("small", { text: names.length > 0 ? `${names.length}か所：${names.slice(0, 3).join(" → ")}${names.length > 3 ? " …" : ""}` : "場所がまだありません" })),
        h("span", { class: "seichi-chevron", "aria-hidden": "true", text: "›" }),
      ),
    );
  });
  put(routeBox, h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "新しい巡礼ルートを作る", onclick: () => openRouteEditor(null, { initialSpotIds: [] }) }));
  put(panel, routeBox);

  // 写真再現・巡礼アルバム（つなぎ口に登録されるまで「準備中」）
  const photo = getSeichiPhotoFeature();
  put(panel, 
    h(
      "section",
      { class: "seichi-my-section", "aria-label": "写真" },
      h("h3", { class: "seichi-my-title", text: "写真" }),
      photoEntryButton("openAlbum", "巡礼アルバム", "自分の写真を聖地ごとに見る", () => photo?.openAlbum?.({ spotId: null })),
      photoEntryButton("openBackup", "アルバムのバックアップ・復元", "写真と訪問の記録をファイルに保存・戻す", () => photo?.openBackup?.()),
      h("p", { class: "seichi-note", text: "写真再現（自分の写真と比べる写真の比較）は、スポットの詳細から開きます。写真はこの端末だけに保存します。" }),
    ),
  );

  // 共有（巡礼記録）
  put(panel, buildRecordShareSection(visited));

  // 新しい聖地の候補
  put(panel, buildCandidateSection());

  put(panel, h("p", { class: "seichi-note", text: "行きたい場所・巡礼の記録・ルート・候補は、この端末だけに保存しています（サーバーには送りません）。ブラウザのサイトデータを消すと消えます。" }));
}

// ---- 巡礼記録の共有（本人が選んだ場所だけ。訪問日は選んだときだけ文に入れる。メモ・写真は入れない） ----

function buildRecordShareSection(visited) {
  const box = h("section", { class: "seichi-my-section", "aria-label": "巡礼記録の共有" }, h("h3", { class: "seichi-my-title", text: "巡った場所を共有する" }));
  if (visited.length === 0) {
    put(box, h("p", { class: "seichi-empty", text: "巡礼済みの場所ができると、選んで共有できます。" }));
    return box;
  }
  if (!ui.recordShare) ui.recordShare = { selected: new Set(), includeDates: false };
  const state = ui.recordShare;
  // 巡礼済みでなくなった場所は外す
  [...state.selected].forEach((id) => {
    if (!visited.some((entry) => entry.id === id)) state.selected.delete(id);
  });
  put(box, h("p", { class: "seichi-panel-lead", text: "共有する場所を選んでください（最初はどれも選んでいません）。リンクに入るのは場所の id だけです。" }));
  const list = h("div", { class: "seichi-check-list" });
  visited.slice(0, SHARE_LIST_MAX_SPOTS).forEach((entry) => {
    put(list, 
      h(
        "label",
        { class: "seichi-check" },
        h("input", {
          type: "checkbox",
          dataset: { shareSpot: entry.id },
          checked: state.selected.has(entry.id),
          onchange: (event) => {
            if (event.target.checked) state.selected.add(entry.id);
            else state.selected.delete(entry.id);
            renderMyPanel();
          },
        }),
        `${entry.spot.name}（${entry.spot.prefecture}）`,
      ),
    );
  });
  put(box, 
    list,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", { class: "seichi-text-button", type: "button", text: "全部選ぶ", onclick: () => { visited.slice(0, SHARE_LIST_MAX_SPOTS).forEach((entry) => state.selected.add(entry.id)); renderMyPanel(); } }),
      h("button", { class: "seichi-text-button", type: "button", text: "選ぶのをやめる", onclick: () => { state.selected.clear(); renderMyPanel(); } }),
    ),
    h(
      "label",
      { class: "seichi-check" },
      h("input", { type: "checkbox", id: "seichi-share-dates", checked: state.includeDates, onchange: (event) => { state.includeDates = event.target.checked; renderMyPanel(); } }),
      "訪問日を文に入れる（リンクには入りません）",
    ),
  );
  const selectedEntries = visited.filter((entry) => state.selected.has(entry.id));
  const shareBox = h("div", { class: "seichi-share-slot", id: "seichi-record-share-slot" });
  put(box, 
    h("button", {
      class: "seichi-button",
      type: "button",
      disabled: selectedEntries.length === 0,
      text: selectedEntries.length === 0 ? "共有する場所を選んでください" : `選んだ ${selectedEntries.length}か所の共有の内容を確かめる`,
      onclick: () => {
        const items = selectedEntries.map((entry) => ({ spot: entry.spot, dates: ui.store.visitsOf(entry.id).map((visit) => visit.date) }));
        showShareConfirm(shareBox, {
          title: "＝LOVE 聖地巡礼",
          text: buildRecordShareText(items, { includeDates: state.includeDates }),
          url: buildSeichiShareUrl(appBaseUrl(), "list", selectedEntries.map((entry) => entry.id)),
          contents: ["選んだ場所の名前・都道府県", state.includeDates ? "訪問日（文だけ）" : null, "アプリのリンク（場所の id だけ）"].filter(Boolean),
          excluded: [state.includeDates ? null : "訪問日", "メモ", "写真", "現在地"].filter(Boolean),
        });
      },
    }),
    shareBox,
  );
  return box;
}

// ---- 新しい聖地の候補（端末で作ってファイルに書き出す。アプリのデータには入らない） ----

function buildCandidateSection() {
  const box = h("section", { class: "seichi-my-section", "aria-label": "新しい聖地の候補" });
  const details = h("details", { class: "seichi-candidate", id: "seichi-candidate-details" }, h("summary", { text: "新しい聖地の候補を作る" }));
  if (ui.candidateOpen) details.open = true;
  details.addEventListener("toggle", () => {
    ui.candidateOpen = details.open;
  });
  const url = h("input", { id: "seichi-candidate-url", class: "seichi-input", type: "url", inputmode: "url", placeholder: "https://…", autocomplete: "off" });
  const name = h("input", { id: "seichi-candidate-name", class: "seichi-input", type: "text", maxlength: "80", placeholder: "例：○○カフェ 渋谷店", autocomplete: "off" });
  const prefecture = h("select", { id: "seichi-candidate-prefecture", class: "seichi-select" }, h("option", { value: "", text: "分からない" }), ...PREFECTURES.map((item) => h("option", { value: item, text: item })));
  const kind = h("select", { id: "seichi-candidate-kind", class: "seichi-select" }, h("option", { value: "", text: "分からない" }), ...SEICHI_KINDS.map((item) => h("option", { value: item, text: SEICHI_KIND_LABELS[item] })));
  const member = h("select", { id: "seichi-candidate-member", class: "seichi-select" }, h("option", { value: "", text: "分からない・グループ" }), ...MEMBERS.map((item) => h("option", { value: item.id, text: item.name })));
  const memo = h("textarea", { id: "seichi-candidate-memo", class: "seichi-textarea", rows: "3", maxlength: "500", placeholder: "どの場面か・どうして分かったか（自宅や私的な場所は書かないでください）" });
  const message = h("p", { class: "seichi-inline-message", role: "status", hidden: !ui.candidateMessage, text: ui.candidateMessage });
  put(details, 
    h("p", { class: "seichi-panel-lead", text: "見つけた場所を「候補」として、この端末に保存し、ファイルで管理者（本人）へ送れます。候補はアプリに自動では載りません（確かめてから追加します）。現在地・写真は入りません。" }),
    h("label", { class: "seichi-field", for: url.id }, h("span", { class: "seichi-field-label", text: "元の投稿・動画の URL（必須）" }), url),
    h("label", { class: "seichi-field", for: name.id }, h("span", { class: "seichi-field-label", text: "場所の名前（必須）" }), name),
    h("div", { class: "seichi-field-grid" },
      h("label", { class: "seichi-field", for: prefecture.id }, h("span", { class: "seichi-field-label", text: "都道府県" }), prefecture),
      h("label", { class: "seichi-field", for: kind.id }, h("span", { class: "seichi-field-label", text: "元の種類" }), kind),
      h("label", { class: "seichi-field", for: member.id }, h("span", { class: "seichi-field-label", text: "メンバー" }), member),
    ),
    h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "メモ" }), memo),
    h("button", {
      class: "seichi-button",
      type: "button",
      text: "候補として保存",
      onclick: () => {
        const result = buildSeichiCandidate(
          { sourceUrl: url.value, placeName: name.value, prefecture: prefecture.value, kind: kind.value, memberIds: member.value ? [member.value] : [], memo: memo.value },
          { memberIds: MEMBERS.map((item) => item.id) },
        );
        if (result.errors) {
          ui.candidateMessage = result.errors.join("／");
        } else if (ui.candidates.length >= CANDIDATES_MAX) {
          ui.candidateMessage = `候補は${CANDIDATES_MAX}件までです。書き出してから、古い候補を消してください。`;
        } else {
          ui.candidates = [result.candidate, ...ui.candidates];
          ui.candidateMessage = saveCandidates(ui.candidates, safeStorage()) ? "候補を保存しました（この端末だけ）。" : "保存できませんでした（容量など）。書き出しはできます。";
        }
        ui.candidateOpen = true;
        renderMyPanel();
      },
    }),
    message,
  );
  if (ui.candidates.length > 0) {
    const list = h("ul", { class: "seichi-candidate-list" });
    ui.candidates.forEach((candidate) => {
      put(list, 
        h(
          "li",
          { class: "seichi-candidate-item" },
          h("span", { class: "seichi-candidate-text" }, h("b", { text: candidate.placeName }), h("small", { text: `${candidate.prefecture ?? "都道府県不明"}・${candidate.createdAt ?? ""}` })),
          h("button", {
            class: "seichi-text-button",
            type: "button",
            text: "消す",
            "aria-label": `候補「${candidate.placeName}」を消す`,
            onclick: () => {
              ui.candidates = ui.candidates.filter((item) => item.candidateId !== candidate.candidateId);
              saveCandidates(ui.candidates, safeStorage());
              ui.candidateMessage = "候補を消しました。";
              ui.candidateOpen = true;
              renderMyPanel();
            },
          }),
        ),
      );
    });
    put(details, 
      h("h4", { class: "seichi-candidate-title", text: `保存した候補（${ui.candidates.length}）` }),
      list,
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "候補をファイルに書き出す・送る", onclick: () => exportCandidates() }),
    );
  }
  put(box, details);
  return box;
}

async function exportCandidates() {
  ui.callbacks.playClickSound?.();
  const text = buildCandidateFile(ui.candidates);
  const fileName = candidateFileName();
  const nav = ui.callbacks.navigatorRef ?? navigator;
  try {
    if (typeof File === "function" && typeof nav.canShare === "function") {
      const file = new File([text], fileName, { type: "application/json" });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: "聖地の候補" });
        ui.candidateMessage = "候補のファイルを共有しました。";
        ui.candidateOpen = true;
        renderMyPanel();
        return;
      }
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
  }
  // 共有できないときは、ファイルとして保存する
  const blob = new Blob([text], { type: "application/json" });
  const link = h("a", { href: URL.createObjectURL(blob), download: fileName });
  put(document.body, link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  ui.candidateMessage = `「${fileName}」を保存しました。管理者に送ってください。`;
  ui.candidateOpen = true;
  renderMyPanel();
}

// ---- 共有の確認（本人が内容を見てから共有する） ----

function appBaseUrl() {
  return `${location.origin}${location.pathname}`;
}

// slot：確認を出す場所。payload：{ title, text, url, contents: [入るもの], excluded: [入らないもの] }
function showShareConfirm(slot, payload) {
  ui.callbacks.playClickSound?.();
  slot.replaceChildren();
  if (!payload.url) {
    put(slot, h("p", { class: "seichi-inline-message", text: "共有できる場所がありません。" }));
    return;
  }
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true });
  const manual = h("textarea", { class: "seichi-textarea seichi-share-manual", rows: "4", readonly: true, hidden: true, "aria-label": "共有する文とリンク（長押しでコピー）" });
  const box = h(
    "div",
    { class: "seichi-share-confirm", role: "group", "aria-label": "共有する内容の確認" },
    h("p", { class: "seichi-share-heading", text: "共有する内容を確かめてください" }),
    h("pre", { class: "seichi-share-preview", text: `${payload.text}\n${payload.url}` }),
    h("p", { class: "seichi-share-meta", text: `入るもの：${payload.contents.join("・")}` }),
    payload.excluded?.length ? h("p", { class: "seichi-share-meta", text: `入らないもの：${payload.excluded.join("・")}` }) : null,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", {
        class: "seichi-button",
        type: "button",
        text: "共有する",
        onclick: async () => {
          const result = await shareOrCopy(payload, ui.callbacks.navigatorRef ?? navigator);
          status.hidden = false;
          if (result.method === "shared") status.textContent = "共有しました。";
          else if (result.method === "cancelled") status.textContent = "共有をやめました（何も送っていません）。";
          else if (result.method === "copied") status.textContent = "この端末では共有の画面が使えないため、文とリンクをコピーしました。LINE などに貼り付けてください。";
          else {
            status.textContent = "共有・コピーができませんでした。下の文を長押ししてコピーしてください。";
            manual.hidden = false;
            manual.value = result.text;
            manual.focus();
            manual.select();
          }
        },
      }),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => slot.replaceChildren() }),
    ),
    status,
    manual,
  );
  put(slot, box);
  box.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---- スポットの詳細 ----

export function openSpot(spotId, { from = "seichi" } = {}) {
  const entry = ui.index.byId.get(spotId);
  if (!entry) return false;
  ui.callbacks.playClickSound?.();
  ui.spotReturnScreen = SEICHI_SCREENS.has(from) && from !== "seichiSpot" ? from : "seichi";
  ui.checkInMessage = null;
  renderSpotDetail(spotId);
  ui.callbacks.navigate("seichiSpot");
  window.scrollTo(0, 0);
  document.getElementById("seichi-spot-title")?.focus({ preventScroll: true });
  return true;
}

function relatedChips(entry) {
  const memberChips = [...entry.memberIds].map((id) => ui.index.membersById.get(id)).filter(Boolean).map((member) => h("span", { class: "seichi-chip seichi-chip--static", text: member.name }));
  const songChips = [...entry.songIds].map((id) => ui.index.songsById.get(id)).filter(Boolean).map((song) => h("span", { class: "seichi-chip seichi-chip--static seichi-chip--song", text: `♪ ${song.title}` }));
  const groupChips = entry.spot.groups.map((group) => h("span", { class: "seichi-chip seichi-chip--static seichi-chip--group", text: SEICHI_GROUP_LABELS[group] }));
  return { memberChips, songChips, groupChips };
}

function appearanceCard(item) {
  const timeLabel = Number.isInteger(item.timeSeconds) ? formatVideoTime(item.timeSeconds) : "";
  const videoUrl = buildOfficialVideoUrl(item.url, item.timeSeconds);
  const live = item.liveId ? ui.index.livesById.get(item.liveId) : null;
  const linkText = item.kind === "mv" || item.kind === "youtube" ? (timeLabel ? `公式の動画を見る（${timeLabel} 付近から）` : "公式の動画を見る") : item.kind === "sns" ? null : "公式のページを見る";
  // 根拠の投稿（SNS の登場のほか、番組・コラボなどでも本人の投稿が根拠のときに付く）
  const post = item.post ?? null;
  return h(
    "article",
    { class: "seichi-appearance", dataset: { appearanceId: item.appearanceId } },
    h("p", { class: "seichi-appearance-kind" }, badge(SEICHI_KIND_LABELS[item.kind], "kind"), item.date ? h("span", { text: formatDate(item.date) }) : null, item.status === "fan-probable" ? badge("推定", "probable") : null),
    h("h4", { class: "seichi-appearance-title", text: item.title }),
    item.scene ? h("p", { class: "seichi-appearance-scene", text: item.scene }) : null,
    // 【2026-12-03】再生位置は、公式の動画の画面を見て確かめた場面だけ（推測の時刻は入れない）
    timeLabel ? h("p", { class: "seichi-appearance-time", text: `この場所が映るのは ${timeLabel} 付近です（公式の動画で確かめた場面）` }) : null,
    item.shotHint ? h("p", { class: "seichi-appearance-hint" }, h("b", { text: "撮影位置のヒント：" }), item.shotHint) : null,
    [...(item.memberIds ?? [])].length > 0
      ? h("p", { class: "seichi-appearance-members", text: `メンバー：${item.memberIds.map((id) => ui.index.membersById.get(id)?.name).filter(Boolean).join("・")}` })
      : null,
    (item.songIds ?? []).length > 0 ? h("p", { class: "seichi-appearance-members", text: `曲：${item.songIds.map((id) => ui.index.songsById.get(id)?.title).filter(Boolean).join("・")}` }) : null,
    live && live.title !== item.title ? h("p", { class: "seichi-appearance-members", text: `公演：${live.title}` }) : null,
    post
      ? h(
          "p",
          { class: "seichi-appearance-post" },
          `投稿：${post.author}（${SEICHI_POST_PLATFORM_LABELS[post.platform] ?? ""}${post.postedAt ? `・${formatDate(post.postedAt)}` : ""}）`,
          post.accessible ? null : h("small", { text: "（今は見られない・ログインが要る場合があります）" }),
        )
      : null,
    h(
      "div",
      { class: "seichi-appearance-links" },
      videoUrl && linkText ? externalLink(videoUrl, linkText) : null,
      post?.url ? externalLink(post.url, "元の投稿を見る") : null,
    ),
    item.status === "fan-probable" && item.evidence ? h("p", { class: "seichi-appearance-evidence", text: `推定の根拠：${item.evidence}` }) : null,
  );
}

export function renderSpotDetail(spotId) {
  const container = ui.elements.spotContainer;
  const entry = ui.index.byId.get(spotId);
  container.replaceChildren();
  ui.spotId = spotId;
  if (!entry) {
    put(container, h("p", { class: "seichi-empty", text: "この場所は見つかりませんでした。" }));
    return;
  }
  const spot = entry.spot;
  const photo = getSeichiPhotoFeature();

  // ① 名前・場所
  const header = h(
    "header",
    { class: "seichi-spot-head" },
    h("h2", { class: "seichi-spot-title", id: "seichi-spot-title", tabindex: "-1", text: spot.name }),
    h(
      "p",
      { class: "seichi-spot-place" },
      h("span", { text: placeText(spot) }),
      badge(SEICHI_CATEGORY_LABELS[spot.category], "category"),
      statusBadge(spot.status),
      // 【2026-12-03 公開前の直し】確認済みが「何を」確かめたものか（ライブの会場／撮影した施設／訪れた場所 など）
      spot.status === "confirmed" && SEICHI_CONFIRM_SCOPE_LABELS[spot.confirmScope] ? badge(SEICHI_CONFIRM_SCOPE_LABELS[spot.confirmScope], "scope") : null,
    ),
  );
  const banners = [];
  if (spot.status === "fan-probable") {
    banners.push(
      h(
        "div",
        { class: "seichi-banner seichi-banner--probable", role: "note" },
        h("b", { text: "ファンの調査による推定・公式の確認はありません" }),
        h("p", { text: `根拠：${spot.evidence}` }),
        h("p", { text: "違っている場合があります。現地では施設の決まりに従い、無理に探さないでください。" }),
      ),
    );
  }
  if (spot.closed) banners.push(h("div", { class: "seichi-banner seichi-banner--closed", role: "note" }, h("b", { text: SEICHI_CLOSED_LABELS[spot.closed] }), h("p", { text: "今は当時の様子を見られないことがあります。" })));
  if (spot.visit !== "ok") banners.push(h("div", { class: "seichi-banner seichi-banner--warn", role: "note" }, h("b", { text: SEICHI_VISIT_LABELS[spot.visit] }), spot.visit === "no-visit" ? h("p", { text: "一般の人が自由に入れるとは限らない場所です。作品との関係だけを載せていて、地図のピン・行き方・GPS の記録は出していません。訪問・撮影はしないでください。" }) : h("p", { text: "敷地や店内には入らず、周りの人の迷惑にならないようにしてください。" })));

  // 行きたい・巡礼済み・共有
  const shareSlot = h("div", { class: "seichi-share-slot" });
  const actions = h(
    "div",
    { class: "seichi-spot-actions", id: "seichi-spot-actions" },
    h("button", { class: "seichi-action", type: "button", id: "seichi-spot-wish", onclick: () => { ui.callbacks.playClickSound?.(); ui.store.setWished(spot.spotId, !ui.store.isWished(spot.spotId)); } }),
    h("button", { class: "seichi-action", type: "button", text: "✓ 記録する", onclick: () => document.getElementById("seichi-spot-records")?.scrollIntoView({ block: "start", behavior: "smooth" }) }),
    h("button", {
      class: "seichi-action",
      type: "button",
      text: "共有",
      onclick: () =>
        showShareConfirm(shareSlot, {
          title: "＝LOVE 聖地巡礼",
          text: buildSpotShareText(spot),
          url: buildSeichiShareUrl(appBaseUrl(), "spot", [spot.spotId]),
          contents: ["場所の名前・都道府県", "アプリのリンク（場所の id だけ）"],
          excluded: ["巡礼の記録", "メモ", "写真", "現在地"],
        }),
    }),
  );

  // ② 関連する作品・メンバー
  const { memberChips, songChips, groupChips } = relatedChips(entry);
  const related = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-related-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-related-title", text: "関係する作品・メンバー" }),
    h("div", { class: "seichi-chip-row" }, groupChips, memberChips, songChips),
    h("ul", { class: "seichi-work-list" }, entry.appearances.map((item) => h("li", {}, badge(SEICHI_KIND_LABELS[item.kind], "kind"), ` ${item.title}`))),
  );

  // ③ 登場シーン（作品ごと）
  const scenes = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-scenes-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-scenes-title", text: `登場シーン（${entry.appearances.length}）` }),
    entry.appearances.length === 0 ? h("p", { class: "seichi-empty", text: "確かめられた登場はまだありません。" }) : entry.appearances.map(appearanceCard),
  );

  // ④ 地図・行き方
  const searchUrl = buildGoogleMapsSearchUrl(spot);
  const mapSection = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-map-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-map-title", text: "地図・行き方" }),
    spot.address && spot.visit !== "no-visit" ? h("p", { class: "seichi-spot-address", text: spot.address }) : null,
    h("p", { class: "seichi-spot-precision", text: `位置：${SEICHI_PRECISION_LABELS[spot.precision]}${spot.precision === "facility" ? "（撮影位置・入口とは限りません）" : ""}` }),
    entry.located
      ? h("button", {
          class: "seichi-button seichi-button--ghost",
          type: "button",
          text: "アプリの地図で見る",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.tab = "map";
            ui.pendingFocusSpotId = spot.spotId;
            ui.mapSelectedId = spot.spotId;
            if (!ui.index.entries.length || !currentResults().some((item) => item.id === spot.spotId)) {
              ui.filters = { ...DEFAULT_SEICHI_FILTERS };
              saveFilters();
            }
            ui.callbacks.navigate("seichi");
            window.scrollTo(0, 0);
            renderMain();
          },
        })
      : null,
    searchUrl
      ? h(
          "div",
          { class: "seichi-gmaps" },
          externalLink(searchUrl, "Google マップで場所を見る", "seichi-button seichi-button--link"),
          h("p", { class: "seichi-gmaps-label", text: "ここへ行く（Google マップで経路を調べる）" }),
          h("div", { class: "seichi-gmaps-modes" }, TRAVEL_MODES.map((mode) => externalLink(buildGoogleMapsDirectionsUrl(spot, mode.id), mode.label, "seichi-mode-link"))),
          h("p", { class: "seichi-note", text: "経路・移動時間は Google マップで確かめてください（アプリでは出しません）。現在地はアプリから渡しません。" }),
        )
      : h("p", { class: "seichi-note", text: spot.visit === "no-visit" ? "訪問をおすすめしない場所のため、行き方は出していません。" : "位置の詳細が分からないため、地図・行き方は出していません。" }),
  );

  // ⑤ 写真再現（つなぎ口に登録されるまで「準備中」）
  const compareAvailable = hasSeichiPhotoFeature("openCompare");
  const photoSection = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-photo-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-photo-title", text: "写真再現" }),
    h("p", { class: "seichi-note", text: "自分の写真と「比べる写真」（前に撮った自分の写真か、自分の端末から選んだ写真）を、左右・スライダー・重ねて比べます。公式の写真・MV の画像はアプリに入っていません（場面は公式の動画で確かめます）。" }),
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", {
        class: `seichi-button${compareAvailable ? "" : " is-pending"}`,
        type: "button",
        id: "seichi-spot-compare",
        disabled: !compareAvailable,
        text: compareAvailable ? "写真再現を開く" : "写真再現（準備中）",
        onclick: compareAvailable ? () => photo.openCompare({ spotId: spot.spotId, spotName: spot.name }) : null,
      }),
      hasSeichiPhotoFeature("openAlbum") ? h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "この場所のアルバム", onclick: () => photo.openAlbum({ spotId: spot.spotId }) }) : null,
    ),
    h("p", { class: "seichi-photo-count", id: "seichi-spot-photo-count", hidden: true }),
  );

  // ⑥ 巡礼の記録
  const records = h("section", { class: "seichi-spot-section", id: "seichi-spot-records", "aria-labelledby": "seichi-spot-records-title" });

  // ⑦ 情報源・注意事項
  const info = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-info-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-info-title", text: "情報源・注意事項" }),
    h("p", {}, h("b", { text: "確認状態：" }), `${SEICHI_STATUS_LABELS[spot.status]}（${spot.evidence}）`),
    ...confirmScopeLines(spot),
    h("p", {}, h("b", { text: "訪問：" }), SEICHI_VISIT_LABELS[spot.visit]),
    spot.cautions.length > 0 ? h("ul", { class: "seichi-cautions" }, spot.cautions.map((text) => h("li", { text }))) : null,
    h(
      "ul",
      { class: "seichi-cautions seichi-cautions--common" },
      h("li", { text: "営業中のお店では、撮影のための長い滞在や、お店の人・ほかのお客さんが写る撮影をしないでください。" }),
      h("li", { text: "私有地・立入禁止の場所には入らず、近くに住む人の迷惑にならないようにしてください。" }),
    ),
    h("p", { class: "seichi-sources-title", text: "情報源" }),
    h("ul", { class: "seichi-sources" }, spot.sources.map((source) => h("li", {}, externalLink(source.url, source.label)))),
    h("p", { class: "seichi-note", text: `最終確認日：${formatDate(spot.lastChecked)}` }),
  );

  put(container, header, ...banners, actions, shareSlot, related, scenes, mapSection, photoSection, records, info);
  renderSpotRecords();
  refreshSpotPhotoCount(spot.spotId);
}

// 詳細の「この場所の自分の写真：N枚」（0枚なら出さない）
function refreshSpotPhotoCount(spotId) {
  const photo = getSeichiPhotoFeature();
  if (typeof photo?.countPhotos !== "function") return;
  Promise.resolve(photo.countPhotos(spotId))
    .then((count) => {
      const element = ui.elements?.spotContainer?.querySelector("#seichi-spot-photo-count");
      if (!element || ui.spotId !== spotId) return;
      element.hidden = !(Number.isInteger(count) && count > 0);
      element.textContent = element.hidden ? "" : `この場所の自分の写真：${count}枚`;
    })
    .catch(() => {});
}

// 詳細の「行きたい」ボタンと「巡礼の記録」（記録が変わるたびに、ここだけ描き直す）
function renderSpotRecords() {
  const entry = ui.index.byId.get(ui.spotId);
  if (!entry) return;
  const spot = entry.spot;
  const wishButton = document.getElementById("seichi-spot-wish");
  if (wishButton) {
    const wished = ui.store.isWished(spot.spotId);
    wishButton.textContent = wished ? "♥ 行きたい" : "♡ 行きたい";
    wishButton.setAttribute("aria-pressed", String(wished));
    wishButton.classList.toggle("is-on", wished);
  }
  const section = document.getElementById("seichi-spot-records");
  if (!section) return;
  section.replaceChildren();
  const visits = ui.store.visitsOf(spot.spotId);
  put(section, h("h3", { class: "seichi-section-title", id: "seichi-spot-records-title", text: `巡礼の記録（${visits.length}回）` }));

  // GPS チェックイン
  const gpsAvailable = entry.located && spot.visit !== "no-visit";
  const message = ui.checkInMessage;
  put(section, 
    h(
      "div",
      { class: "seichi-checkin" },
      h("button", {
        class: "seichi-button",
        type: "button",
        id: "seichi-checkin-gps",
        disabled: !gpsAvailable,
        text: "GPS でチェックイン",
        onclick: () => onGpsCheckIn(spot),
      }),
      h("p", { class: "seichi-note", text: gpsAvailable ? "押したときだけ現在地を1回使い、近くにいるかを確かめます。位置は保存しません。GPS は訪問の証明ではありません。" : "この場所は位置の詳細が分からない（または訪問をおすすめしない）ため、GPS では確かめられません。" }),
      message ? h("p", { class: `seichi-inline-message${message.kind === "ok" ? " is-ok" : " is-warn"}`, role: "status", id: "seichi-checkin-message", text: message.text }) : null,
    ),
  );

  // 手動の記録
  const date = h("input", { type: "date", id: "seichi-visit-date", class: "seichi-input seichi-input--date", value: todayInJapan(), max: todayInJapan() });
  const memo = h("textarea", { id: "seichi-visit-memo", class: "seichi-textarea", rows: "2", maxlength: String(MEMO_MAX_LENGTH), placeholder: "メモ（この端末だけ。共有には入りません）" });
  put(section, 
    h(
      "div",
      { class: "seichi-manual" },
      h("p", { class: "seichi-manual-title", text: "自分で記録する（位置情報を使わない）" }),
      h("label", { class: "seichi-field", for: date.id }, h("span", { class: "seichi-field-label", text: "訪問日" }), date),
      h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "メモ" }), memo),
      h("button", {
        class: "seichi-button seichi-button--ghost",
        type: "button",
        id: "seichi-visit-add",
        text: "巡礼済みにする",
        onclick: () => {
          ui.callbacks.playClickSound?.();
          const visit = ui.store.addVisit(spot.spotId, { date: date.value, method: "manual", memo: memo.value });
          ui.checkInMessage = visit ? { kind: "ok", text: `${formatDate(visit.date)}の訪問を記録しました。` } : { kind: "warn", text: "記録を保存できませんでした（容量がいっぱいなど）。" };
          renderSpotRecords();
        },
      }),
    ),
  );

  // 記録の一覧（複数回の訪問は別の記録）
  if (visits.length > 0) {
    const list = h("ul", { class: "seichi-visit-list" });
    visits.forEach((visit) => put(list, visitItem(visit)));
    put(section, list);
  }
}

function visitItem(visit) {
  const item = h("li", { class: "seichi-visit", dataset: { visitId: visit.visitId } });
  const render = (mode = "view") => {
    item.replaceChildren();
    if (mode === "edit") {
      const date = h("input", { type: "date", class: "seichi-input seichi-input--date", value: visit.date, max: todayInJapan(), "aria-label": "訪問日" });
      const memo = h("textarea", { class: "seichi-textarea", rows: "2", maxlength: String(MEMO_MAX_LENGTH), "aria-label": "メモ" });
      memo.value = visit.memo;
      put(item, 
        date,
        memo,
        h(
          "div",
          { class: "seichi-inline-actions" },
          h("button", { class: "seichi-button seichi-button--small", type: "button", text: "保存", onclick: () => ui.store.updateVisit(visit.visitId, { date: date.value, memo: memo.value }) }),
          h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => render() }),
        ),
      );
      return;
    }
    if (mode === "confirm-delete") {
      put(item, 
        h("p", { class: "seichi-visit-confirm", text: `${formatDate(visit.date)}の記録を削除しますか？（元に戻せません）` }),
        h(
          "div",
          { class: "seichi-inline-actions" },
          h("button", { class: "seichi-button seichi-button--small seichi-button--danger", type: "button", text: "削除する", onclick: () => ui.store.removeVisit(visit.visitId) }),
          h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => render() }),
        ),
      );
      return;
    }
    put(item, 
      h("p", { class: "seichi-visit-line" }, h("b", { text: formatDate(visit.date) }), badge(visit.method === "gps" ? "GPS で確認" : "手動", visit.method === "gps" ? "gps" : "muted")),
      visit.memo ? h("p", { class: "seichi-visit-memo", text: visit.memo }) : null,
      h(
        "div",
        { class: "seichi-inline-actions" },
        h("button", { class: "seichi-text-button", type: "button", text: "編集", onclick: () => render("edit") }),
        h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "削除", onclick: () => render("confirm-delete") }),
      ),
    );
  };
  render();
  return item;
}

async function onGpsCheckIn(spot) {
  ui.callbacks.playClickSound?.();
  const button = document.getElementById("seichi-checkin-gps");
  if (button) {
    button.disabled = true;
    button.textContent = "現在地を確かめています…";
  }
  const position = await requestPositionOnce({ highAccuracy: true, timeout: 20000 });
  if (position.error) {
    ui.checkInMessage = { kind: "warn", text: position.error };
    renderSpotRecords();
    return;
  }
  const judge = judgeCheckIn(spot, position);
  // 位置（position）はここで使い終わり、どこにも保存しない
  if (judge.result === "ok") {
    const today = todayInJapan();
    const already = ui.store.visitsOf(spot.spotId).some((visit) => visit.date === today && visit.method === "gps");
    if (already) {
      ui.checkInMessage = { kind: "ok", text: `近くにいることを確かめました（${formatDistance(judge.distance)}）。今日の GPS の記録はすでにあります。` };
    } else {
      const visit = ui.store.addVisit(spot.spotId, { date: today, method: "gps" });
      ui.checkInMessage = visit
        ? { kind: "ok", text: `近くにいることを確かめ、巡礼済みにしました（スポットまで${formatDistance(judge.distance)}・誤差${formatDistance(judge.accuracy)}）。位置は保存していません。` }
        : { kind: "warn", text: "記録を保存できませんでした（容量がいっぱいなど）。" };
    }
  } else if (judge.result === "far") {
    ui.checkInMessage = { kind: "warn", text: `スポットから${formatDistance(judge.distance)}離れているため、チェックインできませんでした（${formatDistance(judge.allowed)}以内で確かめます）。現地に着いてから、もう一度お試しください。手動でも記録できます。` };
  } else if (judge.result === "inaccurate") {
    ui.checkInMessage = { kind: "warn", text: `位置の誤差が大きく（${Number.isFinite(judge.accuracy) ? formatDistance(judge.accuracy) : "不明"}）、正しく確かめられませんでした。屋外で少し待ってからもう一度お試しいただくか、手動で記録してください。` };
  } else {
    ui.checkInMessage = { kind: "warn", text: "この場所は位置の詳細が分からないため、GPS では確かめられません。手動で記録してください。" };
  }
  renderSpotRecords();
}

// ---- 巡礼ルート ----

function openRouteEditor(routeId, { initialSpotIds = [] } = {}) {
  ui.callbacks.playClickSound?.();
  const saved = routeId ? ui.store.getRoute(routeId) : null;
  ui.route = saved
    ? { mode: "edit", routeId: saved.routeId, name: saved.name, spotIds: saved.spotIds.filter((id) => ui.index.byId.has(id)), dirty: false }
    : { mode: "edit", routeId: null, name: "", spotIds: initialSpotIds.filter((id) => ui.index.byId.has(id)), dirty: initialSpotIds.length > 0 };
  ui.routeMessage = "";
  ui.callbacks.navigate("seichiRoute");
  window.scrollTo(0, 0);
  renderRoute();
}

function moveRouteSpot(index, delta) {
  const list = ui.route.spotIds;
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target], list[index]];
  ui.route.dirty = true;
  renderRoute();
}

export function renderRoute() {
  const container = ui.elements.routeContainer;
  container.replaceChildren();
  const route = ui.route;
  if (!route) return;
  const entries = route.spotIds.map((id) => ui.index.byId.get(id)).filter(Boolean);
  const title = document.getElementById("seichi-route-title");
  const isShared = route.mode === "shared";
  if (title) title.textContent = isShared ? (route.sharedType === "list" ? "共有された聖地" : "共有された巡礼ルート") : "巡礼ルート";

  if (isShared) {
    put(container, 
      h("p", { class: "seichi-panel-lead", text: route.sharedType === "list" ? "友達が共有した、巡った聖地の一覧です。" : "友達が共有した巡礼ルートです（番号の順に巡ります）。" }),
      route.unknownCount > 0 ? h("p", { class: "seichi-notice", text: `${route.unknownCount}か所は、このアプリの版では見つかりませんでした（アプリを新しくすると見られることがあります）。` }) : null,
    );
    if (entries.length === 0) {
      put(container, h("p", { class: "seichi-empty", text: "表示できる場所がありません。" }));
      return;
    }
  } else {
    const name = h("input", { id: "seichi-route-name", class: "seichi-input", type: "text", maxlength: String(ROUTE_NAME_MAX_LENGTH), placeholder: "ルートの名前（例：横浜の聖地めぐり）", value: route.name });
    name.addEventListener("input", () => {
      route.name = name.value;
      route.dirty = true;
    });
    put(container, h("label", { class: "seichi-field", for: name.id }, h("span", { class: "seichi-field-label", text: "ルートの名前（この端末だけ。共有のリンクには入りません）" }), name));
  }

  // 順番の一覧
  const list = h("ol", { class: "seichi-route-list" });
  entries.forEach((entry, index) => {
    put(list, 
      h(
        "li",
        { class: "seichi-route-item", dataset: { spotId: entry.id } },
        h("span", { class: "seichi-route-number", "aria-hidden": "true", text: String(index + 1) }),
        h("button", { class: "seichi-route-name", type: "button", onclick: () => openSpot(entry.id, { from: "seichiRoute" }) }, h("b", { text: entry.spot.name }), h("small", { text: placeText(entry.spot) })),
        isShared
          ? null
          : h(
              "span",
              { class: "seichi-route-controls" },
              h("button", { class: "seichi-icon-button", type: "button", disabled: index === 0, "aria-label": `${entry.spot.name}を1つ前へ`, text: "↑", onclick: () => moveRouteSpot(index, -1) }),
              h("button", { class: "seichi-icon-button", type: "button", disabled: index === entries.length - 1, "aria-label": `${entry.spot.name}を1つ後ろへ`, text: "↓", onclick: () => moveRouteSpot(index, 1) }),
              h("button", { class: "seichi-icon-button seichi-icon-button--danger", type: "button", "aria-label": `${entry.spot.name}をルートから外す`, text: "✕", onclick: () => { route.spotIds.splice(index, 1); route.dirty = true; renderRoute(); } }),
            ),
      ),
    );
  });
  if (entries.length === 0) put(list, h("li", { class: "seichi-empty", text: "下の「行きたい場所から足す」から場所を選んでください。" }));
  put(container, list);

  // 地図（番号の順に線でつなぐ。道順ではない）
  put(container, 
    h(
      "div",
      { class: "seichi-map-frame seichi-map-frame--route" },
      h("div", { class: "seichi-map seichi-map--route", id: "seichi-route-map", role: "application", "aria-label": "巡礼ルートの地図（番号の順）" }),
      h("div", { class: "seichi-map-overlay", id: "seichi-route-map-overlay", role: "status", hidden: true }),
    ),
    h("p", { class: "seichi-note", text: "地図の点線は巡る順番を示すだけで、実際の道順ではありません。" }),
  );

  // Google マップ
  const mode = ui.routeTravelMode;
  const routeSpots = entries.map((entry) => entry.spot);
  const oneLink = buildGoogleMapsRouteUrl(routeSpots, mode);
  const legs = buildGoogleMapsLegUrls(routeSpots, mode);
  const modeGroup = h("div", { class: "seichi-chips", role: "group", "aria-label": "移動の手段" });
  TRAVEL_MODES.forEach((item) => {
    put(modeGroup, h("button", { class: "seichi-chip", type: "button", "aria-pressed": String(item.id === mode), text: item.label, onclick: () => { ui.routeTravelMode = item.id; renderRoute(); } }));
  });
  const gmaps = h("section", { class: "seichi-spot-section", "aria-label": "Google マップで行き方を調べる" }, h("h3", { class: "seichi-section-title", text: "Google マップで行き方を調べる" }), modeGroup);
  if (entries.length >= 2) {
    if (oneLink) put(gmaps, externalLink(oneLink, `全部の順番で開く（${TRAVEL_MODES.find((item) => item.id === mode)?.label}）`, "seichi-button seichi-button--link"));
    else put(gmaps, h("p", { class: "seichi-note", text: mode === "transit" ? "電車・バスでは、区間ごとに開いてください（まとめた経路は Google マップが対応していません）。" : `${ROUTE_MAX_SPOTS_FOR_ONE_LINK}か所を超えるため、区間ごとに開いてください。` }));
    const legList = h("ol", { class: "seichi-leg-list" });
    legs.forEach((leg, index) => put(legList, h("li", {}, leg.url ? externalLink(leg.url, `${index + 1} → ${index + 2}：${leg.from.name} → ${leg.to.name}`) : h("span", { text: `${index + 1} → ${index + 2}：位置の詳細が分からないため開けません` }))));
    put(gmaps, legList);
  } else if (entries.length === 1) {
    const single = buildGoogleMapsDirectionsUrl(routeSpots[0], mode);
    put(gmaps, single ? externalLink(single, `${routeSpots[0].name}への行き方`, "seichi-button seichi-button--link") : h("p", { class: "seichi-note", text: "位置の詳細が分からないため、行き方は出していません。" }));
  }
  put(gmaps, h("p", { class: "seichi-note", text: "経路・移動時間は Google マップで確かめてください（アプリでは出しません）。" }));
  put(container, gmaps);

  // 共有・保存
  const shareSlot = h("div", { class: "seichi-share-slot" });
  const message = h("p", { class: "seichi-inline-message", role: "status", hidden: !ui.routeMessage, text: ui.routeMessage ?? "" });
  if (isShared) {
    put(container, 
      h(
        "div",
        { class: "seichi-inline-actions seichi-route-actions" },
        h("button", {
          class: "seichi-button",
          type: "button",
          text: "全部を行きたい場所に入れる",
          onclick: () => {
            entries.forEach((entry) => {
              if (!ui.store.isWished(entry.id)) ui.store.setWished(entry.id, true);
            });
            ui.routeMessage = `${entries.length}か所を行きたい場所に入れました。`;
            renderRoute();
          },
        }),
        route.sharedType === "route"
          ? h("button", {
              class: "seichi-button seichi-button--ghost",
              type: "button",
              text: "自分のルートとして保存",
              onclick: () => {
                const saved = ui.store.saveRoute({ name: "共有された巡礼ルート", spotIds: route.spotIds });
                if (saved) {
                  ui.route = { mode: "edit", routeId: saved.routeId, name: saved.name, spotIds: [...saved.spotIds], dirty: false };
                  ui.routeMessage = "自分のルートとして保存しました（名前は変えられます）。";
                } else ui.routeMessage = "保存できませんでした（ルートの数・容量の上限）。";
                renderRoute();
              },
            })
          : null,
      ),
      message,
    );
  } else {
    put(container, 
      h(
        "div",
        { class: "seichi-inline-actions seichi-route-actions" },
        h("button", {
          class: "seichi-button",
          type: "button",
          id: "seichi-route-save",
          text: "保存",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            const saved = ui.store.saveRoute({ routeId: route.routeId, name: route.name, spotIds: route.spotIds });
            if (saved) {
              route.routeId = saved.routeId;
              route.name = saved.name;
              route.dirty = false;
              ui.routeMessage = "ルートを保存しました（この端末だけ）。";
            } else ui.routeMessage = "保存できませんでした（ルートの数・容量の上限）。";
            renderRoute();
          },
        }),
        h("button", {
          class: "seichi-button seichi-button--ghost",
          type: "button",
          disabled: entries.length === 0,
          text: "共有",
          onclick: () =>
            showShareConfirm(shareSlot, {
              title: "＝LOVE 聖地巡礼ルート",
              text: buildRouteShareText(routeSpots),
              url: buildSeichiShareUrl(appBaseUrl(), "route", route.spotIds),
              contents: ["場所の名前・都道府県と順番", "アプリのリンク（場所の id だけ）"],
              excluded: ["ルートの名前", "巡礼の記録", "メモ", "写真", "現在地"],
            }),
        }),
      ),
      message,
      shareSlot,
    );

    // 行きたい場所から足す
    const candidates = ui.store.wishedSpotIds().filter((id) => ui.index.byId.has(id) && !route.spotIds.includes(id));
    const addBox = h("section", { class: "seichi-spot-section", "aria-label": "行きたい場所から足す" }, h("h3", { class: "seichi-section-title", text: "行きたい場所から足す" }));
    if (route.spotIds.length >= ROUTE_MAX_SPOTS) put(addBox, h("p", { class: "seichi-note", text: `1つのルートは${ROUTE_MAX_SPOTS}か所までです。` }));
    else if (candidates.length === 0) put(addBox, h("p", { class: "seichi-empty", text: "足せる「行きたい場所」がありません。一覧の［♡］で入れてください。" }));
    candidates.forEach((id) => {
      const entry = ui.index.byId.get(id);
      put(addBox, 
        h(
          "button",
          { class: "seichi-my-row", type: "button", disabled: route.spotIds.length >= ROUTE_MAX_SPOTS, onclick: () => { route.spotIds.push(id); route.dirty = true; renderRoute(); } },
          h("span", { class: "seichi-my-row-text" }, h("b", { text: entry.spot.name }), h("small", { text: placeText(entry.spot) })),
          h("span", { class: "seichi-plus", "aria-hidden": "true", text: "＋" }),
        ),
      );
    });
    put(container, addBox);

    if (route.routeId) {
      const deleteSlot = h("div", { class: "seichi-delete-slot" });
      const askDelete = () => {
        deleteSlot.replaceChildren(
          h("p", { class: "seichi-visit-confirm", text: `「${route.name || "巡礼ルート"}」を削除しますか？（元に戻せません。巡礼の記録は消えません）` }),
          h(
            "div",
            { class: "seichi-inline-actions" },
            h("button", { class: "seichi-button seichi-button--small seichi-button--danger", type: "button", text: "削除する", onclick: () => { ui.store.deleteRoute(route.routeId); ui.route = null; ui.callbacks.navigate("seichi"); ui.tab = "my"; renderMain(); } }),
            h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => deleteSlot.replaceChildren(deleteButton) }),
          ),
        );
      };
      const deleteButton = h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "このルートを削除", onclick: askDelete });
      put(deleteSlot, deleteButton);
      put(container, deleteSlot);
    }
    if (route.dirty && !ui.routeMessage) {
      message.hidden = false;
      message.textContent = "まだ保存していない変更があります。";
    }
  }

  renderRouteMap(entries);
}

async function renderRouteMap(entries) {
  const container = document.getElementById("seichi-route-map");
  const overlay = document.getElementById("seichi-route-map-overlay");
  if (!container) return;
  const located = entries.filter((entry) => entry.located);
  if (located.length === 0 || !mapsEnabled()) {
    container.parentElement.hidden = true;
    return;
  }
  try {
    if (overlay) {
      overlay.hidden = false;
      overlay.textContent = "地図を読み込んでいます…";
    }
    const L = await loadLeaflet();
    // ルートの画面は描き直すたびに地図の入れ物が新しくなるので、地図も作り直す
    if (ui.routeMap) ui.routeMap.destroy();
    ui.routeMap = createSeichiMap(L, container, {
      onSelectSpot: (spotId) => openSpot(spotId, { from: "seichiRoute" }),
      onTileProblem: (kind) => {
        if (!overlay) return;
        overlay.hidden = kind !== "tile-error";
        overlay.textContent = kind === "tile-error" ? "地図の画像を読み込めませんでした（通信を確かめてください）。上の一覧はそのまま使えます。" : "";
      },
    });
    ui.routeMap.showRoute(entries);
    if (overlay) overlay.hidden = true;
  } catch {
    if (overlay) {
      overlay.hidden = false;
      overlay.textContent = "地図を表示できませんでした（通信がないか、読み込みに失敗しました）。上の一覧はそのまま使えます。";
    }
  }
}

// ---- テスト用 ----
export function getSeichiUiStateForTest() {
  return { tab: ui.tab, filters: { ...ui.filters }, origin: ui.origin, spotId: ui.spotId, route: ui.route ? { ...ui.route } : null, dataProblem: ui.dataProblem };
}
