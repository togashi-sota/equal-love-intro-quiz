// 【v470 新設】聖地巡礼プランナー・新着聖地の画面（画面の名前 seichiPlanner。index.html の #seichi-planner-screen）。
//
// 本人の依頼（2026-12-27）：今の聖地のデータ・地図・行きたい・行った記録を使って、実際に出かけるときのプランを作る。
//   おすすめ：テンプレート → どこで → どのくらい → 移動 → ［プランを作る］（くわしい条件は必要な人だけ開く）
//   自分で選ぶ：行きたい・一覧から「必ず行く」「時間があれば」を選んで、回る順番を作る
//   結果：合計（目安）・番号つきの地図（点線は順番だけ）・一覧（滞在 ±・上下・外す・足す）・区間ごとの目安と Google マップ
//   巡礼中：次の場所・［行き方］［行った］［今回は飛ばす］・残りの時間・［残りの時間で組み直す］
//   新着聖地：最近アプリに登録した場所（addedOn）／最近公開された投稿（postedAt）を、情報源・日数で切り替える
// 画面の案は3つ（1画面＋折りたたみ／順に進む手順／地図が主）を iPhone SE・15 で比べ、1画面＋折りたたみにした
//   （記録 C:\EqualLove-ai-lab\v470\ui\NOTES.md）。
//
// 【守ること】（C:\EqualLove-ai-lab\v470\DESIGN.md の 0 章）
// ・プランは今の「巡礼ルート」（js/seichiStore.js の routes）に入れる。新しい保存の箱を作らない（バックアップ・共有にそのまま乗る）
//   例外：巡礼中の進み具合（どこまで行ったか・飛ばしたか・始めた時刻）だけは、アプリを閉じても続けられるように別のキーに持つ（場所の id と時刻だけ）
// ・移動時間は端末の中で直線距離から出す「目安」だけ（外の経路サービスは使わない）。必ず「目安」と書き、電車・バスと車は幅で出す
// ・現在地は［現在地から］を押したときだけ1回取る。保存しない・送らない・Google マップのリンクに入れない。画面を出たら忘れる
// ・［行った］は押したときだけ（今の記録に「自分で記録」として足す）。位置だけで行ったことにしない
// ・文字は textContent（h() は js/seichiScreen.js のものを受け取って使う）。押す所は 44px
import { buildSeichiShareUrl, buildRouteShareText } from "./seichiShare.js";
import { buildGoogleMapsDirectionsUrl } from "./seichiModel.js";
import { spotPlaceText } from "./seichiOverseas.js";
import { ROUTE_NAME_MAX_LENGTH } from "./seichiStore.js";
import { formatSeichiDate, SEICHI_KIND_LABELS } from "./seichiSchema.js";
import { SEICHI_NEWS_DAYS, SEICHI_NEWS_DEFAULT_DAYS, SEICHI_NEWS_BASELINE, SEICHI_NEWS_DATE_KINDS, seichiNewsDays } from "./seichiNews.js";
import { spotPhotoOf, spotPhotoElement } from "./seichiPlacePhoto.js";
import { artOfCategory, iconSvg, noPhotoElement } from "./seichiArt.js";
import { loadLeaflet, createSeichiMap } from "./seichiMap.js";
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
// 中身（係B＋C）：絞り込みの見方・おすすめエリア・新着聖地（js/seichiPlannerFacets.js）と、移動の目安・巡回順・ライブ前・組み直し・
// Google マップのリンク・保存の形（js/seichiPlanner.js）。画面はこれを呼ぶだけ（同じ計算を二重に書かない）
import { PLANNER_KIND_FACETS, PLANNER_SOURCE_FACETS, sourceFacetsOf, kindFacetsOf, plannerEligibility, filterPlannerEntries, buildPlannerAreas, newSpotsFeed, PLANNER_HOURS_NOTICE, countPlannerAreasFor, recommendedPlannerZones } from "./seichiPlannerFacets.js";
// 【v471 planner】おすすめエリア（巡礼のまとまり）の表
import { PLANNER_ZONE_BY_ID, PLANNER_ZONE_GROUP_LABELS } from "./seichiPlannerZones.js";
import {
  PLANNER_TIME_PRESETS,
  PLANNER_CUSTOM_MINUTES,
  PLANNER_MODES,
  PLANNER_TEMPLATES,
  DEFAULT_STAY_MINUTES,
  STAY_STEP_MINUTES,
  estimateLeg,
  planRoute,
  planBeforeLive,
  replanFromHere,
  buildPlanMapsLinks,
  sanitizePlan,
  listLiveBeforeOptions,
  // 【v471 planner】何を優先するか・手段ごとの目安の書き方・ライブ前の到着の選び方
  PLANNER_PRIORITIES,
  plannerPriorityOptions,
  PLANNER_MODE_NOTES,
  plannerFitsLabel,
  liveArrivalChoices,
  LIVE_BEFORE_NOTICE,
  LIVE_TIMES_UNKNOWN_NOTICE,
  PLANNER_NEW_PRIORITY_DAYS,
} from "./seichiPlanner.js";

// 巡礼中の進み具合（場所の id・時刻だけ。位置は入れない）
// 【v471 resume】読み書きの決まりは js/seichiPlannerRun.js へ移した（聖地巡礼の入口の「巡礼の続き」カード・バックアップでも同じ決まりを使う）
import { PLANNER_RUN_STORAGE_KEY, loadPlannerRun, savePlannerRun, clearPlannerRun, savedPlannerPlans } from "./seichiPlannerRun.js";
export { PLANNER_RUN_STORAGE_KEY };
const STAY_STEP = STAY_STEP_MINUTES;
const STAY_MAX = 240;
const RADIUS_CHOICES_KM = [1, 2, 5];
// 【v471 news】新着聖地の期間（7・30・90日。最初は 7日）は js/seichiNews.js の決まり
const FEED_DAYS = SEICHI_NEWS_DAYS;
const FEED_SOURCES = [
  { id: "all", label: "すべて" },
  { id: "x", label: "X" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "mv", label: "MV" },
  { id: "other", label: "その他" },
];
const MODE_LABELS = Object.fromEntries(PLANNER_MODES.map((m) => [m.id, m.label]));
const NOTE_BADGE_KIND = { must: "category", estimated: "probable", "outside-only": "muted", reservation: "time", "limited-until": "time", "limited-from": "time", "limited-ended": "muted" };
const HOURS_NOTE = `${PLANNER_HOURS_NOTICE}。`;
const LINE_NOTE = "地図の点線は巡る順番を示すだけで、実際の道順ではありません。";

let h = null;
let deps = null;
let els = null;
const pl = {
  view: "form",
  origin: "hub", // hub（聖地のトップから）／my（マイ巡礼のルートから）／outside（質問AI などほかの画面から。［戻る］でその画面へ）／saved（【v473】保存したプランの一覧から）／resume（巡礼の続きのカードから）
  returnScreen: null, // origin outside のときの［戻る］の行き先
  form: null,
  detailsOpen: false,
  areaMore: null, // 地域の選び方を開いている所（null／"region"／"spot"）
  here: null, // 現在地（{lat,lng}。メモリーだけ・画面を出たら忘れる）
  hereStatus: "idle",
  hereMessage: "",
  plan: null,
  pick: new Map(), // spotId → "must"｜"optional"
  pickMode: "new", // new（自分で選ぶ）／add（結果に足す）
  pickTab: "wish",
  pickQuery: "",
  message: "",
  run: null,
  feed: { basis: "added", source: "all", days: SEICHI_NEWS_DEFAULT_DAYS },
  map: null,
  areasCache: null,
  areaCountCache: null, // 【v471】エリアごとの該当する聖地の数（条件が同じ間は数え直さない）
};

// 初めの条件（何も選ばなくても［プランを作る］を押せる：いちばん聖地の多いおすすめエリア・2時間・徒歩）
function defaultForm() {
  return {
    templateId: null,
    area: null,
    minutes: 120,
    customMinutes: false,
    mode: "walking",
    kinds: [],
    sources: [],
    memberId: "",
    oshi: false,
    songId: "",
    includeEstimated: false,
    unvisitedOnly: false,
    wishOnly: false,
    recentDays: 0,
    start: { type: "none" },
    end: { type: "last" },
    bufferRatio: 0.1,
    priority: "standard", // 【v471】何を優先するか（PLANNER_PRIORITIES の id）
    live: { liveId: "", date: "", arriveBy: "", startAt: "", marginMinutes: 60, arrivalPreset: null },
  };
}

// 【v471】エリアのほかに、場所を絞る条件があるか（メンバー・曲・種類など）。
// あるときは、エリアを勝手に決めず「全国」から始め、エリアごとの該当する聖地の数を見せて利用者が選ぶ（本人の依頼 2）
function isNarrowed(f) {
  return Boolean(f.memberId || f.songId || f.oshi || f.kinds.length || f.sources.length || f.recentDays || f.unvisitedOnly || f.wishOnly);
}

// elements：{ container, backButton, title }
// d：{ h, put, getIndex(), store, storage(), navigate(name), playClickSound(), playBackSound(), onScreenChange(listener),
//   requestPosition()（1回だけ現在地を取る。{lat,lng}｜{error}）, mapsEnabled(), today(), now(), openSpot(spotId),
//   openCandidateForm(), backToSeichi({ tab }), showShareConfirm(slot, payload), appBaseUrl(), oshiIds() }
export function initSeichiPlannerScreen(elements, d) {
  els = elements;
  deps = d;
  h = d.h;
  pl.form = defaultForm();
  pl.view = "form";
  pl.here = null;
  pl.plan = null;
  pl.areasCache = null;
  pl.run = loadRun();
  elements.backButton?.addEventListener("click", () => {
    deps.playBackSound?.();
    goBack();
  });
  // 聖地巡礼の外へ出たら現在地を忘れる（詳細を見に行くときは覚えたまま）
  d.onScreenChange?.((name) => {
    if (name === "seichiPlanner" || name === "seichiSpot") return;
    forgetHere();
  });
}

function forgetHere() {
  pl.here = null;
  pl.hereStatus = "idle";
  pl.hereMessage = "";
  if (pl.form?.area?.type === "here") pl.form.area = null;
  if (pl.form?.start?.type === "here") pl.form.start = { type: "none" };
}

const put = (...args) => deps.put(...args);
const today = () => deps.today();
const nowMs = () => (deps.now ? deps.now() : Date.now());
const index = () => deps.getIndex();
const entryOf = (id) => index().byId.get(id);

// ---- 入口 ----

// view：form（プランを作る）／feed（新着聖地）。routeId：保存したプランを開く（マイ巡礼の巡礼ルートから）
// 【v470 係F】preset：条件を先に入れて開く（質問AI の案内から。js/qaActions.js の seichiPlanner の params）。
//   プランは作り始めない（利用者が［プランを作る］を押す）。値は聖地のデータでもう一度確かめ、知らない値は使わない
// returnScreen：ほかの画面（質問AI など）から開いたとき、［戻る］の行き先（条件の画面・新着聖地の画面から1回で戻る）
// 【v471 resume】from: "resume"：聖地巡礼の入口の「巡礼の続き」カードから（［戻る］で聖地巡礼のトップへ。マイ巡礼を挟まない）
// 【v473 planner】view: "saved"：保存したプランの一覧（聖地巡礼のトップの［保存したプラン］から。［戻る］で聖地巡礼のトップへ）
export function openSeichiPlanner({ view = "form", routeId = null, preset = null, returnScreen = null, from = null } = {}) {
  if (!deps) return false;
  pl.message = "";
  pl.returnScreen = null;
  if (returnScreen && !routeId) {
    pl.origin = "outside";
    pl.returnScreen = returnScreen;
    pl.view = view === "feed" ? "feed" : "form";
    pl.plan = null;
    if (pl.view === "feed") pl.feed = feedFromPreset(preset);
    else applyPreset(preset);
  } else if (routeId) {
    const route = deps.store.getRoute(routeId);
    if (!route) return false;
    pl.origin = from === "resume" ? "resume" : "my";
    pl.plan = planFromRoute(route);
    // 【v471 resume】バックアップから戻した進み具合など、起動のあとに保存された分も読む（メモリーに進み具合が無いときだけ）
    if (!pl.run) pl.run = loadRun();
    pl.view = pl.run?.routeId === routeId ? "run" : "result";
  } else if (view === "saved") {
    pl.origin = "hub";
    pl.view = "saved";
    pl.plan = null;
    if (!pl.run) pl.run = loadRun();
  } else {
    pl.origin = "hub";
    pl.view = view === "feed" ? "feed" : "form";
    if (view !== "feed") pl.plan = null;
  }
  deps.navigate("seichiPlanner");
  window.scrollTo(0, 0);
  render();
  return true;
}

function goBack() {
  if (pl.view === "run") return show("result");
  if (pl.view === "pick") return show(pl.pickMode === "add" ? "result" : "form");
  // 【v473 planner】保存したプランの一覧から開いたプランは、一覧へ戻る
  if (pl.view === "result" && pl.origin === "saved") return showSaved();
  if (pl.view === "result" && (pl.origin === "hub" || pl.origin === "outside")) return show("form");
  destroyMap();
  // 【v470 係F】質問AI などから開いたときは、その画面へ戻る（聖地巡礼のトップを挟まない）
  if (pl.origin === "outside" && pl.returnScreen) {
    const back = pl.returnScreen;
    pl.origin = "hub";
    pl.returnScreen = null;
    deps.navigate(back);
    return;
  }
  deps.backToSeichi({ tab: pl.origin === "my" ? "my" : null });
}

// ---- 【v470 係F】条件を先に入れる（質問AI の案内から）----
// 新着聖地：情報源・日数・日付の種類（決まりの中の値だけ）
function feedFromPreset(preset) {
  const p = preset && typeof preset === "object" ? preset : {};
  return {
    basis: p.feedBasis === "posted" ? "posted" : "added",
    source: FEED_SOURCES.some((item) => item.id === p.feedSource) ? p.feedSource : "all",
    days: seichiNewsDays(p.feedDays),
  };
}
// 条件の画面：ひな形 → エリア・時間・手段・くわしい条件の順に入れる。データに無い値（消えたエリア・曲・公演）は入れない
function applyPreset(preset) {
  const p = preset && typeof preset === "object" ? preset : {};
  pl.form = defaultForm();
  pl.detailsOpen = false;
  pl.areaMore = null;
  const t = PLANNER_TEMPLATES.find((item) => item.id === p.template);
  if (t) setTemplateForm(t, null);
  const f = pl.form;
  const area = presetArea(p.area);
  if (area) f.area = area;
  const { min, max, step } = PLANNER_CUSTOM_MINUTES;
  if (Number.isInteger(p.minutes) && p.minutes >= min && p.minutes <= max && p.minutes % step === 0) {
    f.minutes = p.minutes;
    f.customMinutes = !PLANNER_TIME_PRESETS.some((item) => item.minutes === p.minutes);
  }
  if (PLANNER_MODES.some((m) => m.id === p.mode)) f.mode = p.mode;
  const kindIds = PLANNER_KIND_FACETS.map((facet) => facet.id);
  const sourceIds = PLANNER_SOURCE_FACETS.map((facet) => facet.id);
  if (Array.isArray(p.kinds)) f.kinds = [...new Set(p.kinds.filter((id) => kindIds.includes(id)))];
  if (Array.isArray(p.sources)) f.sources = [...new Set(p.sources.filter((id) => sourceIds.includes(id)))];
  if (typeof p.memberId === "string" && MEMBERS.some((m) => m.id === p.memberId)) f.memberId = p.memberId;
  if (typeof p.songId === "string" && index().entries.some((e) => e.songIds.has(p.songId))) f.songId = p.songId;
  if (FEED_DAYS.includes(p.recentDays)) f.recentDays = p.recentDays;
  if (p.unvisited === true) f.unvisitedOnly = true;
  if (PLANNER_PRIORITIES.some((item) => item.id === p.priority)) f.priority = p.priority;
  // ライブ前：発表済みで会場が聖地につながる公演だけ（日は最初の日。利用者が選び直せる）
  if (isLiveForm(f) && typeof p.liveId === "string") {
    const option = liveOptions().find((o) => o.liveId === p.liveId);
    if (option) f.live = { ...f.live, liveId: option.liveId, date: option.dates[0] };
  }
  // くわしい条件に入れたものがあれば、開いて見えるようにする（何で絞られているか分かるように）
  if (f.kinds.length || f.sources.length || f.memberId || f.songId || f.recentDays || f.unvisitedOnly) pl.detailsOpen = true;
}
function presetArea(area) {
  if (!area || typeof area !== "object") return null;
  // 【v471】おすすめエリア（巡礼のまとまり）：データから数えて画面に出しているものだけ
  if (area.type === "zone") return zones().some((zone) => zone.id === area.id) ? { type: "zone", id: area.id } : null;
  if (area.type === "cluster") return areas().clusters.some((c) => c.id === area.id) ? { type: "cluster", id: area.id } : null;
  if (area.type === "prefecture") return areas().prefectures.some((p) => p.name === area.name) ? { type: "prefecture", name: area.name } : null;
  if (area.type === "city") return areas().prefectures.some((p) => p.name === area.prefecture && (p.cities ?? []).some((c) => c.name === area.city)) ? { type: "city", prefecture: area.prefecture, city: area.city } : null;
  if (area.type === "near") return entryOf(area.spotId)?.located && RADIUS_CHOICES_KM.includes(area.radiusKm) ? { type: "near", spotId: area.spotId, radiusKm: area.radiusKm } : null;
  // here（現在地）は受け付けない：現在地は［現在地から］を押したときだけ
  return null;
}

function show(view) {
  pl.view = view;
  pl.message = "";
  window.scrollTo(0, 0);
  render();
}

export function renderSeichiPlanner() {
  render();
}

function render() {
  const box = els.container;
  if (!box) return;
  destroyMap();
  box.replaceChildren();
  const titles = { feed: "新着聖地", run: "巡礼中", saved: "保存したプラン" };
  if (els.title) els.title.textContent = titles[pl.view] ?? "巡礼プランナー";
  box.dataset.plannerView = pl.view;
  if (pl.view === "feed") renderFeed(box);
  else if (pl.view === "saved") renderSaved(box);
  else if (pl.view === "pick") renderPick(box);
  else if (pl.view === "result" && pl.plan) renderResult(box);
  else if (pl.view === "run" && pl.plan) renderRun(box);
  else renderForm(box);
}

// ======================================================================
// 条件（1画面＋くわしい条件）
// ======================================================================

function areas() {
  if (!pl.areasCache) pl.areasCache = buildPlannerAreas(index(), { today: today() });
  return pl.areasCache;
}
// 【v471】おすすめエリア（巡礼のまとまり）のうち、データから数えて出すもの（表の順）
function zones() {
  return recommendedPlannerZones(index(), { today: today() });
}
// 【v471】今の条件（エリアを除く）で、エリアごとに該当する聖地の数
function areaCounts() {
  const f = pl.form;
  const conditions = { ...conditionsOf(f), area: null };
  const key = JSON.stringify([today(), conditions, deps.oshiIds(), deps.store.wishedSpotIds?.().length ?? 0]);
  if (pl.areaCountCache?.key !== key) pl.areaCountCache = { key, value: countPlannerAreasFor(index(), conditions, { today: today(), state: recordState(), oshiIds: deps.oshiIds(), areas: areas() }) };
  return pl.areaCountCache.value;
}
const countOf = (row, f) => (f.includeEstimated ? row.countWithEstimated : row.count);

function chip(text, pressed, onclick, extra = {}) {
  return h("button", { class: "seichi-chip planner-chip", type: "button", "aria-pressed": String(Boolean(pressed)), text, onclick: () => { deps.playClickSound?.(); onclick(); }, ...extra });
}

function section(title, ...children) {
  return h("section", { class: "planner-step", "aria-label": title }, h("h3", { class: "planner-step-title", text: title }), ...children);
}

function renderForm(box) {
  const f = pl.form;
  // 何も絞っていないときだけ、いちばん聖地の多いおすすめエリアを最初に選んでおく（何も選ばなくても［プランを作る］を押せる）。
  // メンバー・曲などで絞ったときは「全国」のまま（エリアごとの数を見て、利用者が選ぶ）
  if (!f.area && !isNarrowed(f) && zones().length > 0) f.area = { type: "zone", id: zones()[0].id };

  // 1. テンプレート
  const templates = h("div", { class: "seichi-chips planner-templates", role: "group", "aria-label": "おすすめのテンプレート" });
  PLANNER_TEMPLATES.forEach((t) => put(templates, chip(t.label, f.templateId === t.id, () => applyTemplate(t), { dataset: { template: t.id } })));

  // 2. どこで
  const where = section("どこで", areaChips(), areaMoreRow(), pl.hereMessage ? h("p", { class: "seichi-inline-message", role: "status", text: pl.hereMessage }) : null);
  const live = isLiveForm(f) ? liveBox() : null;

  // 3. どのくらい
  const time = h("div", { class: "seichi-chips", role: "group", "aria-label": "使える時間" });
  PLANNER_TIME_PRESETS.forEach(({ minutes: m }) => put(time, chip(minutesLabel(m, { preset: true }), !f.customMinutes && f.minutes === m, () => { f.minutes = m; f.customMinutes = false; render(); }, { dataset: { minutes: String(m) } })));
  put(time, chip("自由", f.customMinutes, () => { f.customMinutes = true; render(); }, { dataset: { minutes: "custom" } }));
  const custom = f.customMinutes ? customMinutesInput() : null;

  // 4. 移動
  const mode = h("div", { class: "seichi-chips", role: "group", "aria-label": "移動の手段" });
  PLANNER_MODES.forEach((m) => put(mode, chip(MODE_LABELS[m.id], f.mode === m.id, () => { f.mode = m.id; render(); }, { dataset: { mode: m.id } })));

  // 【v471】何を優先するか（1つだけ選ぶ。既定は「おすすめ」＝今までと同じ）。
  // ［プランを作る］が片手・スクロールなしで押せる位置に残るよう、見出しの横の1行の選択にする（短い言葉だけ選択肢の中に。幅 320px でも切れない長さ。くわしい説明は title と結果の「優先：…」）
  const priority = h("select", { class: "seichi-select planner-priority-select", id: "planner-priority", "aria-label": "優先すること" });
  PLANNER_PRIORITIES.forEach((item) => put(priority, h("option", { value: item.id, text: item.short ? `${item.label}（${item.short}）` : item.label, title: item.hint })));
  priority.value = f.priority;
  priority.addEventListener("change", () => {
    const id = priority.value;
    if (!PLANNER_PRIORITIES.some((item) => item.id === id)) return;
    f.priority = id;
    pl.message = id === "oshi" && deps.oshiIds().length === 0 ? "推しメンが登録されていないので、推しメンを優先できません（ほかの選び方と同じになります）。" : "";
    render();
  });
  const priorityRow = h("label", { class: "planner-step planner-priority-row", for: priority.id }, h("span", { class: "planner-step-title planner-priority-title", text: "優先" }), priority);

  // 5. 作る
  const make = h(
    "div",
    { class: "planner-make" },
    h("button", { class: "seichi-button planner-make-button", type: "button", id: "planner-make", onclick: () => { deps.playClickSound?.(); makeRecommendedPlan(); } }, iconSvg("route", "seichi-button-icon"), "プランを作る"),
    h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "planner-pick-open", onclick: () => { deps.playClickSound?.(); openPick("new"); } }, "自分で選ぶ"),
  );

  put(
    box,
    templates,
    live,
    isLiveForm(f) ? null : where,
    section(isLiveForm(f) ? "ライブまでの時間" : "どのくらい", isLiveForm(f) ? h("p", { class: "seichi-note", text: "会場に着きたい時刻と出発する時刻から決めます。" }) : time, custom),
    // 徒歩の目安の説明は結果の画面だけに出す（条件の画面は、言い切れない電車・車の注意だけ）
    section("移動", mode, f.mode === "walking" ? null : modeNote(f.mode)),
    priorityRow,
    pl.message ? h("p", { class: "seichi-notice seichi-notice--warn", role: "alert", id: "planner-message", text: pl.message }) : null,
    make,
    detailsBox(),
  );
}

function minutesLabel(m, { preset = false } = {}) {
  if (preset && m === 240) return "半日";
  if (preset && m === 480) return "1日";
  if (m < 60) return `${m}分`;
  return m % 60 === 0 ? `${m / 60}時間` : `${Math.floor(m / 60)}時間${m % 60}分`;
}

function customMinutesInput() {
  const f = pl.form;
  const { min, max, step } = PLANNER_CUSTOM_MINUTES;
  const input = h("input", { class: "seichi-input planner-minutes-input", id: "planner-custom-minutes", type: "number", inputmode: "numeric", min: String(min), max: String(max), step: String(step), value: String(f.minutes), "aria-label": "使える時間（分）" });
  input.addEventListener("change", () => {
    const value = Math.round(Number(input.value) / step) * step;
    if (Number.isFinite(value) && value >= min && value <= max) f.minutes = value;
    input.value = String(f.minutes);
  });
  return h("label", { class: "planner-inline-field", for: input.id }, input, h("span", { text: `分（${min}〜${max}）` }));
}

// ライブ前のひな形か（ひな形の id ではなく live の印で見分ける）
function isLiveForm(f) {
  return Boolean(f.templateId && PLANNER_TEMPLATES.find((t) => t.id === f.templateId)?.live);
}

function applyTemplate(t) {
  const f = pl.form;
  if (f.templateId === t.id) {
    f.templateId = null;
    render();
    return;
  }
  setTemplateForm(t, f.area);
  render();
}

// ひな形の条件を入れる（［テンプレート］を押したとき・質問AI の案内から開いたとき）
function setTemplateForm(t, keepArea) {
  pl.form = { ...defaultForm(), area: keepArea, templateId: t.id, minutes: t.minutes ?? 180, mode: t.mode };
  const c = t.conditions ?? {};
  if (c.kinds) pl.form.kinds = [...c.kinds];
  if (c.sources) pl.form.sources = [...c.sources];
  if (c.oshi) pl.form.oshi = true;
  if (c.recentDays) pl.form.recentDays = c.recentDays;
  if (t.live) {
    const first = liveOptions()[0];
    pl.form.live = { liveId: first?.liveId ?? "", date: first?.dates[0] ?? "", arriveBy: "", startAt: nowTimeText(), marginMinutes: t.marginMinutes ?? 60 };
  }
  // 推しメンが決まっていないときは、くわしい条件を開いてメンバーを選んでもらう
  if (c.oshi && deps.oshiIds().length === 0) {
    pl.detailsOpen = true;
    pl.form.oshi = false;
    pl.message = "推しメンが登録されていません。くわしい条件でメンバーを選んでください。";
  } else pl.message = "";
}

function liveOptions() {
  return listLiveBeforeOptions(index(), { today: today() });
}

function nowTimeText() {
  const japan = new Date(nowMs() + 9 * 3600 * 1000);
  const minutes = Math.ceil((japan.getUTCHours() * 60 + japan.getUTCMinutes()) / 5) * 5;
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// 【v471】おすすめエリア：巡礼に便利なまとまり（js/seichiPlannerZones.js）を、東京とほかの地域に分けて、該当する聖地の数つきで出す。
//   メンバー・曲などで絞っているときは、その条件で該当する数（0 のエリアは出さない）と「全国」を出す
function areaChips() {
  const f = pl.form;
  const counts = areaCounts();
  const narrowed = isNarrowed(f);
  const byId = new Map(counts.zones.map((row) => [row.id, row]));
  const visible = zones().filter((zone) => !narrowed || countOf(byId.get(zone.id) ?? { count: 0, countWithEstimated: 0 }, f) > 0);
  const zoneChip = (zone) => chip(`${zone.label} ${countOf(byId.get(zone.id), f)}`, f.area?.type === "zone" && f.area.id === zone.id, () => { f.area = { type: "zone", id: zone.id }; pl.areaMore = null; render(); }, { dataset: { area: zone.id }, class: "seichi-chip planner-chip planner-area-chip", title: zone.hint });
  const box = h("div", { class: "planner-areas-box", id: "planner-areas" });
  // 質問AI・保存したプランから v470 のおすすめエリア（データのまとまり）で開いたときは、そのエリアを選んだ印として先に出す
  const cluster = f.area?.type === "cluster" ? areas().clusters.find((c) => c.id === f.area.id) : null;
  // 東京 → ほかの地域の順に、横にスクロールする1行にまとめる（［プランを作る］を片手で押せる位置に残すため。見出しは付けない）
  const row = h("div", { class: "seichi-chips planner-areas", role: "group", "aria-label": "おすすめエリア" });
  // 絞ったとき：先頭の「全国 N」が条件に合う聖地の数（説明の行を足すと［プランを作る］が押し出されるので、数はチップに出す）
  const total = countOf({ count: counts.total, countWithEstimated: counts.totalWithEstimated }, f);
  if (narrowed) put(row, chip(`全国 ${total}`, !f.area, () => { f.area = null; pl.areaMore = null; render(); }, { id: "planner-area-total", dataset: { area: "all" }, class: "seichi-chip planner-chip planner-area-chip", "aria-label": `全国（条件に合う聖地 ${total}か所）` }));
  if (cluster) put(row, chip(`${cluster.name}・${cluster.count}`, true, () => {}, { dataset: { area: cluster.id }, class: "seichi-chip planner-chip planner-area-chip" }));
  ["tokyo", "region"].forEach((group) => visible.filter((zone) => zone.group === group).forEach((zone) => {
    const c = zoneChip(zone);
    c.dataset.group = group;
    c.setAttribute("aria-label", `${PLANNER_ZONE_GROUP_LABELS[group]}：${c.textContent}`);
    put(row, c);
  }));
  if (row.children.length > 0) put(box, row);
  if (narrowed && visible.length === 0) put(box, h("p", { class: "seichi-note", text: "おすすめエリアには、条件に合う聖地がありません。「地域を選ぶ」から都道府県・市区町村を選べます。" }));
  return box;
}

// 【v471】手段ごとの目安の書き方（徒歩・電車・車を分ける。本人の依頼 4）
function modeNote(mode) {
  return h("p", { class: "seichi-note planner-mode-note", id: "planner-mode-note", dataset: { mode }, text: PLANNER_MODE_NOTES[mode] ?? "" });
}

function areaMoreRow() {
  const f = pl.form;
  const here = h(
    "button",
    { class: "seichi-button seichi-button--small seichi-button--ghost planner-here", type: "button", id: "planner-here", "aria-pressed": String(f.area?.type === "here"), disabled: pl.hereStatus === "locating", onclick: () => { deps.playClickSound?.(); useHere("area"); } },
    iconSvg("locate", "seichi-button-icon"),
    pl.hereStatus === "locating" ? "現在地を確かめています…" : "現在地から",
  );
  const regionButton = chip(f.area?.type === "prefecture" || f.area?.type === "city" ? areaText(f.area) : "地域を選ぶ", f.area?.type === "prefecture" || f.area?.type === "city", () => { pl.areaMore = pl.areaMore === "region" ? null : "region"; render(); }, { id: "planner-region-open" });
  const spotButton = chip(f.area?.type === "near" ? `${entryOf(f.area.spotId)?.spot.name ?? ""}の周辺` : "場所の周辺", f.area?.type === "near", () => { pl.areaMore = pl.areaMore === "spot" ? null : "spot"; render(); }, { id: "planner-spot-open" });
  const row = h("div", { class: "planner-area-more" }, here, regionButton, spotButton);
  const extra = [];
  if (pl.areaMore === "region") extra.push(regionSelect());
  if (pl.areaMore === "spot") extra.push(spotFinder("planner-area-spot", (entry) => { f.area = { type: "near", spotId: entry.id, radiusKm: 2 }; pl.areaMore = null; render(); }));
  if (f.area?.type === "near" || f.area?.type === "here") {
    const radius = h("div", { class: "seichi-chips", role: "group", "aria-label": "周辺の広さ" });
    RADIUS_CHOICES_KM.forEach((km) => put(radius, chip(`${km}km`, (f.area.radiusKm ?? 2) === km, () => { f.area = { ...f.area, radiusKm: km }; render(); }, { dataset: { radius: String(km) } })));
    extra.push(radius);
  }
  return [row, ...extra];
}

function areaText(area) {
  if (!area) return "";
  if (area.type === "zone") return PLANNER_ZONE_BY_ID.get(area.id)?.label ?? "";
  if (area.type === "cluster") return areas().clusters.find((c) => c.id === area.id)?.name ?? "";
  if (area.type === "prefecture") return area.name;
  if (area.type === "city") return `${area.prefecture}${area.city}`;
  if (area.type === "near") return `${entryOf(area.spotId)?.spot.name ?? ""}の周辺 ${area.radiusKm ?? 2}km`;
  if (area.type === "here") return `現在地の周辺 ${area.radiusKm ?? 2}km`;
  return "";
}

function regionSelect() {
  const f = pl.form;
  const select = h("select", { class: "seichi-select planner-region-select", id: "planner-region-select", "aria-label": "都道府県・市区町村" }, h("option", { value: "", text: "都道府県・市区町村を選ぶ" }));
  // 【v471】数は今の条件（メンバー・曲など）で該当する聖地の数。0 の都道府県・市区町村は出さない
  areaCounts().prefectures.filter((p) => countOf(p, f) > 0).forEach((p) => {
    const group = h("optgroup", { label: `${p.name}（${countOf(p, f)}）` }, h("option", { value: `p\u0000${p.name}`, text: `${p.name}の全体（${countOf(p, f)}）` }));
    (p.cities ?? []).filter((c) => countOf(c, f) > 0).forEach((c) => put(group, h("option", { value: `c\u0000${p.name}\u0000${c.name}`, text: `${c.name}（${countOf(c, f)}）` })));
    put(select, group);
  });
  if (f.area?.type === "prefecture") select.value = `p\u0000${f.area.name}`;
  if (f.area?.type === "city") select.value = `c\u0000${f.area.prefecture}\u0000${f.area.city}`;
  select.addEventListener("change", () => {
    const [kind, a, b] = select.value.split("\u0000");
    if (kind === "p") f.area = { type: "prefecture", name: a };
    else if (kind === "c") f.area = { type: "city", prefecture: a, city: b };
    else return;
    pl.areaMore = null;
    render();
  });
  return select;
}

// 登録済みの場所を名前で探して1つ選ぶ（外の地名検索は使わない）
function spotFinder(id, onPick, { placeholder = "場所の名前（例：東京ドーム）" } = {}) {
  const input = h("input", { class: "seichi-input", id, type: "search", placeholder, autocomplete: "off", "aria-label": "登録済みの場所の名前" });
  const list = h("div", { class: "planner-finder-list", role: "list" });
  const update = () => {
    const q = input.value.trim();
    list.replaceChildren();
    if (!q) return;
    index().entries.filter((e) => e.located && e.spot.visit !== "no-visit" && e.spot.name.includes(q)).slice(0, 6).forEach((e) => {
      put(list, h("button", { class: "seichi-my-row planner-finder-row", type: "button", role: "listitem", onclick: () => { deps.playClickSound?.(); onPick(e); } }, h("span", { class: "seichi-my-row-text" }, h("b", { text: e.spot.name }), h("small", { text: spotPlaceText(e.spot) }))));
    });
    if (list.childElementCount === 0) put(list, h("p", { class: "seichi-note", text: "見つかりません（登録済みの聖地の名前で探せます）。" }));
  };
  input.addEventListener("input", update);
  return h("div", { class: "planner-finder" }, input, list);
}

async function useHere(target) {
  if (pl.hereStatus === "locating") return;
  pl.hereStatus = "locating";
  pl.hereMessage = "";
  render();
  const result = await deps.requestPosition();
  if (result?.error) {
    pl.hereStatus = "error";
    pl.hereMessage = result.error;
  } else {
    pl.hereStatus = "ok";
    pl.here = { lat: result.lat, lng: result.lng };
    if (target === "area") pl.form.area = { type: "here", lat: result.lat, lng: result.lng, radiusKm: pl.form.mode === "walking" ? 1 : 2 };
    if (target === "start") pl.form.start = { type: "here" };
    pl.hereMessage = "現在地を使います（保存・送信はしません）。";
  }
  render();
}

function liveBox() {
  const f = pl.form;
  const options = liveOptions();
  if (options.length === 0) return h("p", { class: "seichi-empty", id: "planner-live-none", text: "日程と会場が決まっている公演がありません。" });
  // 公演と日（2日ある公演は日ごとに選ぶ）
  const md = (date) => `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;
  const select = h("select", { class: "seichi-select", id: "planner-live-select", "aria-label": "ライブ" }, ...options.flatMap((o) => o.dates.map((date) => h("option", { value: `${o.liveId}\u0000${date}`, text: `${md(date)} ${o.venueName}（${o.title}）` }))));
  if (!options.some((o) => o.liveId === f.live.liveId && o.dates.includes(f.live.date))) {
    f.live.liveId = options[0].liveId;
    f.live.date = options[0].dates[0];
  }
  select.value = `${f.live.liveId}\u0000${f.live.date}`;
  select.addEventListener("change", () => {
    const [liveId, date] = select.value.split("\u0000");
    f.live.liveId = liveId;
    f.live.date = date;
    render();
  });
  const chosen = options.find((o) => o.liveId === f.live.liveId) ?? options[0];
  // 【v471】会場に着きたい時刻：［開場30分前］［開演1時間前］［時刻を指定］（本人の依頼 5）。
  //   開場・開演は公式の案内の文から読めた公演だけ（読めない公演は［時刻を指定］だけ＝推測しない）。
  //   選ぶと下の時刻の欄に入る。欄を自分で変えたら［時刻を指定］になる（利用者がいつでも変えられる）
  const choices = liveArrivalChoices(chosen.times);
  if (!choices.some((c) => c.id === f.live.arrivalPreset)) {
    const first = choices.find((c) => c.id !== "custom");
    f.live.arrivalPreset = first ? first.id : "custom";
    if (first) f.live.arriveBy = first.arriveBy;
  }
  const preset = choices.find((c) => c.id === f.live.arrivalPreset);
  if (preset?.arriveBy) f.live.arriveBy = preset.arriveBy;
  const arrivalRow = h("div", { class: "seichi-chips planner-arrival", role: "group", "aria-label": "会場に着きたい時刻の決め方" });
  choices.forEach((c) => put(arrivalRow, chip(c.label, f.live.arrivalPreset === c.id, () => { f.live.arrivalPreset = c.id; if (c.arriveBy) f.live.arriveBy = c.arriveBy; render(); }, { dataset: { arrival: c.id } })));
  const arrive = h("input", { class: "seichi-input", id: "planner-live-arrive", type: "time", value: f.live.arriveBy, "aria-label": "会場に着きたい時刻" });
  arrive.addEventListener("change", () => {
    f.live.arriveBy = arrive.value;
    // 自分で時刻を変えたら［時刻を指定］（公式の時刻から決めた値ではなくなるため）
    if (preset?.arriveBy !== arrive.value && f.live.arrivalPreset !== "custom") {
      f.live.arrivalPreset = "custom";
      render();
    }
  });
  const arrivalBasis = preset?.basisText ? h("p", { class: "seichi-note", id: "planner-live-basis", text: `${preset.basisText} の${preset.id === "doors-30" ? "30分" : "1時間"}前（公式の案内の時刻から）` }) : !chosen.times ? h("p", { class: "seichi-note", id: "planner-live-basis", text: LIVE_TIMES_UNKNOWN_NOTICE }) : null;
  const start = h("input", { class: "seichi-input", id: "planner-live-start", type: "time", value: f.live.startAt, "aria-label": "出発する時刻" });
  start.addEventListener("change", () => { f.live.startAt = start.value; });
  const margin = h("div", { class: "seichi-chips", role: "group", "aria-label": "会場での余裕" });
  [30, 60, 90].forEach((m) => put(margin, chip(`余裕 ${m}分`, f.live.marginMinutes === m, () => { f.live.marginMinutes = m; render(); }, { dataset: { margin: String(m) } })));
  return section(
    "ライブ",
    select,
    chosen.note ? h("p", { class: "seichi-note", id: "planner-live-note", text: `公式の案内：${chosen.note}` }) : h("p", { class: "seichi-note", id: "planner-live-note", text: "開場・開演の時刻はアプリに登録がありません。公式の案内で確かめてください。" }),
    h("span", { class: "seichi-field-label", text: "会場に着きたい時刻" }),
    arrivalRow,
    // 選んだ到着の根拠（開場・開演の何分前か）は、選び方のすぐ下に出す（狭い画面で「出発する時刻」の下に離れないように）
    arrivalBasis,
    h("div", { class: "planner-time-grid" }, h("label", { class: "seichi-field", for: arrive.id }, h("span", { class: "seichi-field-label", text: "着きたい時刻" }), arrive), h("label", { class: "seichi-field", for: start.id }, h("span", { class: "seichi-field-label", text: "出発する時刻" }), start)),
    margin,
    h("p", { class: "seichi-note", text: "入場・物販のため、遅い方の目安に余裕を足しても間に合う順番にします（推定なので、間に合うことは保証しません）。" }),
  );
}

function detailsBox() {
  const f = pl.form;
  const details = h("details", { class: "seichi-more-filters planner-details", id: "planner-details" }, h("summary", { class: "planner-details-summary", text: "くわしい条件" }));
  if (pl.detailsOpen) details.open = true;
  details.addEventListener("toggle", () => { pl.detailsOpen = details.open; });
  const multi = (facets, key, label) => {
    const row = h("div", { class: "seichi-chip-row", role: "group", "aria-label": label });
    facets.forEach((facet) => put(row, chip(facet.label, f[key].includes(facet.id), () => { f[key] = f[key].includes(facet.id) ? f[key].filter((id) => id !== facet.id) : [...f[key], facet.id]; render(); }, { dataset: { [key === "kinds" ? "kind" : "source"]: facet.id } })));
    return row;
  };
  const check = (id, key, text) => {
    const input = h("input", { type: "checkbox", id, checked: Boolean(f[key]) });
    input.addEventListener("change", () => { f[key] = input.checked; });
    return h("label", { class: "planner-check", for: id }, input, h("span", { text }));
  };
  const member = h("select", { class: "seichi-select", id: "planner-member", "aria-label": "メンバー" }, h("option", { value: "", text: "メンバーを選ばない" }), ...MEMBERS.map((m) => h("option", { value: m.id, text: m.name })));
  member.value = f.memberId;
  member.addEventListener("change", () => { f.memberId = member.value; });
  const songIds = new Set(index().entries.flatMap((e) => [...e.songIds]));
  const song = h("select", { class: "seichi-select", id: "planner-song", "aria-label": "曲" }, h("option", { value: "", text: "曲を選ばない" }), ...SONGS.filter((s) => songIds.has(s.id)).map((s) => h("option", { value: s.id, text: s.title })));
  song.value = f.songId;
  song.addEventListener("change", () => { f.songId = song.value; });
  const recent = h("select", { class: "seichi-select", id: "planner-recent", "aria-label": "最近追加" }, h("option", { value: "0", text: "追加した日で絞らない" }), ...FEED_DAYS.map((d) => h("option", { value: String(d), text: `最近${d}日に追加` })));
  recent.value = String(f.recentDays);
  recent.addEventListener("change", () => { f.recentDays = Number(recent.value); });
  const start = h("select", { class: "seichi-select", id: "planner-start", "aria-label": "出発地" }, h("option", { value: "none", text: "最初の聖地から" }), h("option", { value: "here", text: "現在地から（押したときだけ）" }), f.area?.type === "near" ? h("option", { value: "area-spot", text: `${entryOf(f.area.spotId)?.spot.name ?? ""}から` }) : null);
  start.value = f.start.type === "spot" ? "area-spot" : f.start.type;
  start.addEventListener("change", () => {
    if (start.value === "here") useHere("start");
    else if (start.value === "area-spot") f.start = { type: "spot", spotId: f.area.spotId };
    else f.start = { type: "none" };
  });
  const end = h("select", { class: "seichi-select", id: "planner-end", "aria-label": "終わり方" }, h("option", { value: "last", text: "最後の聖地で終わる" }), h("option", { value: "return", text: "最初の場所に戻る" }), h("option", { value: "spot", text: "行き先の場所を選ぶ" }));
  end.value = f.end.type;
  const endFinderSlot = h("div");
  const endFinder = () => endFinderSlot.replaceChildren(spotFinder("planner-end-spot", (entry) => { f.end = { type: "spot", spotId: entry.id }; render(); }, { placeholder: "行き先の聖地の名前" }));
  end.addEventListener("change", () => {
    if (end.value === "spot") endFinder();
    else {
      f.end = { type: end.value };
      endFinderSlot.replaceChildren();
    }
  });
  const buffer = h("div", { class: "seichi-chips", role: "group", "aria-label": "余裕" });
  [[0, "余裕なし"], [0.1, "余裕 1割"], [0.2, "余裕 2割"]].forEach(([ratio, text]) => put(buffer, chip(text, f.bufferRatio === ratio, () => { f.bufferRatio = ratio; render(); })));
  const field = (label, control) => h("div", { class: "planner-field" }, h("span", { class: "seichi-field-label", text: label }), control);
  put(
    details,
    h(
      "div",
      { class: "planner-details-body" },
      field("種類（どれか）", multi(PLANNER_KIND_FACETS, "kinds", "種類")),
      field("情報源（どれか）", multi(PLANNER_SOURCE_FACETS, "sources", "情報源")),
      h("div", { class: "planner-field-grid" }, field("メンバー", member), field("曲", song)),
      h(
        "div",
        { class: "planner-checks" },
        check("planner-oshi", "oshi", "推しメンの聖地"),
        check("planner-estimated", "includeEstimated", "推定の場所も入れる"),
        check("planner-unvisited", "unvisitedOnly", "行ったことがない場所"),
        check("planner-wish", "wishOnly", "行きたいに入れた場所だけ"),
      ),
      field("最近追加", recent),
      h("div", { class: "planner-field-grid" }, field("出発地", start), field("終わり方", end)),
      f.end.type === "spot" ? h("p", { class: "seichi-note", text: `行き先：${entryOf(f.end.spotId)?.spot.name ?? ""}` }) : null,
      endFinderSlot,
      field("時間の余裕", buffer),
    ),
  );
  return details;
}

// 条件を契約の形（filterPlannerEntries の conditions）にする
function conditionsOf(f) {
  const c = {
    area: f.area ? { ...f.area } : null,
    kinds: [...f.kinds],
    sources: [...f.sources],
    memberIds: f.memberId ? [f.memberId] : [],
    oshi: Boolean(f.oshi),
    songIds: f.songId ? [f.songId] : [],
    confirmedOnly: !f.includeEstimated,
    unvisitedOnly: Boolean(f.unvisitedOnly),
    wishOnly: Boolean(f.wishOnly),
    recentDays: f.recentDays || null,
    publicOnly: false, // 外から見るだけ・予約制の場所も入れる（札と注意を出す。DESIGN 0）
  };
  return c;
}

// 行きたい・行った記録（store をそのまま渡す。中身の側が snapshot() で読む）
function recordState() {
  return deps.store;
}

function makeRecommendedPlan() {
  const f = pl.form;
  pl.message = "";
  if (isLiveForm(f)) return makeLivePlan();
  const conditions = conditionsOf(f);
  const filtered = filterPlannerEntries(index(), conditions, { today: today(), state: recordState(), oshiIds: deps.oshiIds(), areas: areas() });
  const candidates = filtered.entries;
  if (candidates.length === 0) {
    pl.message = "条件に合う聖地がありません。エリアを広げるか、くわしい条件を減らしてください。";
    render();
    document.getElementById("planner-message")?.focus?.();
    return;
  }
  const start = startOf(f);
  // 【v471】何を優先するか：点数・滞在・余裕・選び方だけを変えて、今と同じ planRoute で作る（独立したモードにしない）
  const prio = priorityOptions(f, candidates);
  const result = planRoute({ candidates, start, end: f.end, here: pl.here, mode: f.mode, budgetMinutes: f.minutes, stays: prio.stays, bufferRatio: prio.bufferRatio, today: today(), index: index(), state: recordState(), oshiIds: deps.oshiIds(), scoreOf: prio.scoreOf, algorithm: prio.algorithm });
  setPlanFromResult(result, { candidates, mustIds: [], conditions, name: planName(f), prio });
}

function priorityOptions(f, candidates) {
  return plannerPriorityOptions(f.priority, { candidates, index: index(), today: today(), state: recordState(), oshiIds: deps.oshiIds(), stays: {}, bufferRatio: f.bufferRatio });
}
// 優先したものがプランにいくつ入ったか（入らなかったときも、そう書く。できていないことをできたように見せない）
function setPriorityNote(plan, prio) {
  plan.priority = prio.priority;
  plan.bufferRatio = prio.bufferRatio;
  const label = PLANNER_PRIORITIES.find((item) => item.id === prio.priority)?.label ?? "";
  let note = "";
  if (prio.missing === "oshi") note = "推しメンが登録されていないので、推しメンは優先できませんでした。";
  else if (prio.missing === "new") note = `このエリアには最近${PLANNER_NEW_PRIORITY_DAYS}日にアプリに登録した聖地がありません。ふつうのおすすめと同じ選び方です。`;
  else if (prio.isPreferred) {
    const hits = plan.order.filter((id) => entryOf(id) && prio.isPreferred(entryOf(id))).length;
    const what = { oshi: "推しメンにゆかりのある聖地", new: `最近${PLANNER_NEW_PRIORITY_DAYS}日に登録した聖地`, unvisited: "まだ行っていない聖地" }[prio.priority];
    note = `${what}を ${hits}か所 入れました。`;
  } else if (prio.priority === "relaxed") note = "滞在を長め（約1.5倍）にし、時間の余裕を2割とりました。";
  else if (prio.priority === "efficient") note = "移動と滞在の合計がいちばん増えない場所から足しました。";
  plan.priorityNote = prio.priority === "standard" ? "" : `優先：${label}。${note}`;
}

function makeLivePlan() {
  const f = pl.form;
  if (liveOptions().length === 0) {
    pl.message = "日程と会場が決まっている公演がありません。";
    return render();
  }
  if (!/^\d{2}:\d{2}$/.test(f.live.arriveBy) || !/^\d{2}:\d{2}$/.test(f.live.startAt)) {
    pl.message = "会場に着きたい時刻と、出発する時刻を入れてください。";
    return render();
  }
  const conditions = { ...conditionsOf(f), area: null };
  // 【v471】何を優先するか（ライブ前も同じ）。候補は会場の周辺（planBeforeLive が決める）なので、滞在（ゆったり）は区切らずに全部の場所へ
  const prio = priorityOptions(f, index().entries);
  const result = planBeforeLive({ index: index(), liveId: f.live.liveId, date: f.live.date, arriveBy: f.live.arriveBy, startAt: f.live.startAt, marginMinutes: f.live.marginMinutes, mode: f.mode, start: startOf(f), here: pl.here, conditions: { ...conditions, area: undefined }, stays: prio.stays, state: recordState(), oshiIds: deps.oshiIds(), today: today(), areas: areas(), scoreOf: prio.scoreOf, algorithm: prio.algorithm, arrivalPreset: f.live.arrivalPreset === "custom" ? null : f.live.arrivalPreset });
  if (result.error) {
    pl.message = result.error === "time-order" ? "会場に着きたい時刻は、出発する時刻より後にしてください。" : result.error === "bad-time" ? "時刻の形が正しくありません。" : result.error === "no-times" ? LIVE_TIMES_UNKNOWN_NOTICE : "日程と会場が決まっている公演がありません。";
    return render();
  }
  setPlanFromResult(result, { candidates: [], mustIds: [], conditions, name: `ライブ前：${result.live.venueName}`, budgetMinutes: result.budgetMinutes, live: { liveId: result.live.liveId, venueSpotId: result.live.venueSpotId, arriveBy: result.live.arriveBy, startAt: result.live.startAt, marginMinutes: result.live.marginMinutes, date: result.live.date, arrivalPreset: result.live.arrivalPreset }, prio, liveInfo: result.live });
}

const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function startOf(f) {
  if (f.start.type === "here" && pl.here) return { type: "here", lat: pl.here.lat, lng: pl.here.lng };
  if (f.start.type === "spot") return { ...f.start };
  if (f.area?.type === "here" && pl.here) return { type: "here", lat: pl.here.lat, lng: pl.here.lng };
  return { type: "none" };
}

function planName(f) {
  const t = PLANNER_TEMPLATES.find((item) => item.id === f.templateId);
  const area = f.area ? areaText(f.area).replace(/（.*）$/, "") : isNarrowed(f) ? "全国" : "";
  return `${area || "聖地"}・${t ? t.label : minutesLabel(f.minutes, { preset: true })}`.slice(0, 40);
}

function setPlanFromResult(result, { candidates, mustIds, conditions, name, budgetMinutes = pl.form.minutes, live = null, prio = null, liveInfo = null }) {
  const f = pl.form;
  const order = result.order.filter((id) => entryOf(id));
  pl.plan = {
    routeId: null,
    name,
    order,
    mustIds: new Set(mustIds),
    stays: Object.fromEntries(order.map((id) => [id, result.stops?.find((stop) => stop.spotId === id)?.stayMinutes ?? DEFAULT_STAY_MINUTES(entryOf(id))])),
    mode: f.mode,
    budgetMinutes,
    start: startOf(f),
    end: { ...f.end },
    bufferRatio: f.bufferRatio,
    conditions,
    template: f.templateId,
    live,
    dropped: result.dropped ?? [],
    warnings: result.warnings ?? [],
    candidateCount: result.candidateCount ?? candidates.length,
    optionalIds: result.optionalIds ?? [],
    dirty: true,
    saveMessage: "",
    priority: "standard",
    priorityNote: "",
    liveInfo,
  };
  if (prio) setPriorityNote(pl.plan, prio);
  if (order.length === 0) {
    pl.message = mustIds.length > 0 ? mustOverText(mustIds) : "時間内に回れる聖地が見つかりませんでした。時間を長くするか、エリアを変えてください。";
    pl.plan = mustIds.length > 0 ? pl.plan : null;
    if (!pl.plan) return render();
  }
  show("result");
}

function mustOverText() {
  return "必ず行く場所だけで、時間内に回り切れません。";
}

// ======================================================================
// 自分で選ぶ（行きたい・一覧から。必ず行く／時間があれば）
// ======================================================================

function openPick(mode) {
  pl.pickMode = mode;
  if (mode === "new") pl.pick = new Map();
  pl.pickTab = deps.store.wishedSpotIds().length > 0 ? "wish" : "all";
  pl.pickQuery = "";
  show("pick");
}

function pickable(entry) {
  return plannerEligibility(entry, { today: today(), includeEstimated: true, area: null }).ok;
}

function renderPick(box) {
  const tabs = h("div", { class: "seichi-chips", role: "group", "aria-label": "選ぶ所" }, chip("行きたい", pl.pickTab === "wish", () => { pl.pickTab = "wish"; render(); }, { id: "planner-pick-wish" }), chip("聖地の一覧", pl.pickTab === "all", () => { pl.pickTab = "all"; render(); }, { id: "planner-pick-all" }));
  const query = h("input", { class: "seichi-input", id: "planner-pick-query", type: "search", placeholder: "名前・地域で絞る", value: pl.pickQuery, autocomplete: "off", "aria-label": "名前・地域で絞る" });
  const list = h("ul", { class: "planner-pick-list", id: "planner-pick-list" });
  const fill = () => {
    list.replaceChildren();
    const q = pl.pickQuery.trim();
    const already = new Set(pl.pickMode === "add" ? pl.plan?.order ?? [] : []);
    const base = pl.pickTab === "wish" ? deps.store.wishedSpotIds().map(entryOf).filter(Boolean) : index().entries;
    const items = base.filter((e) => pickable(e) && !already.has(e.id) && (!q || e.spot.name.includes(q) || spotPlaceText(e.spot).includes(q)));
    if (items.length === 0) put(list, h("li", { class: "seichi-empty", text: pl.pickTab === "wish" ? "プランに入れられる「行きたい」の場所がありません。「聖地の一覧」から選べます。" : "見つかりません。" }));
    items.slice(0, q ? 60 : 40).forEach((e) => put(list, pickRow(e)));
    if (items.length > (q ? 60 : 40)) put(list, h("li", { class: "seichi-note", text: `ほか ${items.length - (q ? 60 : 40)}か所（名前・地域で絞ってください）` }));
  };
  query.addEventListener("input", () => { pl.pickQuery = query.value; fill(); });
  fill();
  const counts = () => {
    const values = [...pl.pick.values()];
    return { must: values.filter((v) => v === "must").length, optional: values.filter((v) => v === "optional").length };
  };
  const c = counts();
  const bar =
    pl.pickMode === "add"
      ? null
      : h(
          "div",
          { class: "planner-sticky-bar" },
          h("span", { class: "planner-sticky-count", id: "planner-pick-count", text: `必ず ${c.must}・できれば ${c.optional}` }),
          h("button", { class: "seichi-button", type: "button", id: "planner-pick-make", disabled: pl.pick.size === 0, text: "この場所で作る", onclick: () => { deps.playClickSound?.(); makeCustomPlan(); } }),
        );
  put(box, h("p", { class: "seichi-panel-lead", text: pl.pickMode === "add" ? "足す場所を選んでください。" : "「必ず」は外さない場所、「できれば」は時間があれば入れる場所です。" }), tabs, query, pl.message ? h("p", { class: "seichi-notice seichi-notice--warn", role: "alert", id: "planner-message", text: pl.message }) : null, list, bar);
  // 時間・移動は、条件の画面で選んだもの（ここで短く見せる）
  if (pl.pickMode !== "add") put(box, h("p", { class: "seichi-note", text: `時間 ${minutesLabel(pl.form.minutes, { preset: true })}・${MODE_LABELS[pl.form.mode]}（前の画面で変えられます）` }));
}

function pickRow(entry) {
  const state = pl.pick.get(entry.id) ?? null;
  const set = (value) => {
    deps.playClickSound?.();
    if (pl.pickMode === "add") {
      addToPlan(entry.id);
      return;
    }
    if (pl.pick.get(entry.id) === value) pl.pick.delete(entry.id);
    else pl.pick.set(entry.id, value);
    render();
  };
  const notes = plannerEligibility(entry, { today: today(), includeEstimated: true }).notes;
  return h(
    "li",
    { class: "planner-pick-row", dataset: { spotId: entry.id } },
    smallVisual(entry),
    h("span", { class: "planner-pick-text" }, h("b", { text: entry.spot.name }), h("small", { text: spotPlaceText(entry.spot) }), noteBadges(notes)),
    pl.pickMode === "add"
      ? h("span", { class: "planner-pick-buttons" }, h("button", { class: "planner-toggle", type: "button", "aria-label": `${entry.spot.name}を足す`, text: "足す", onclick: () => set("add") }))
      : h(
          "span",
          { class: "planner-pick-buttons" },
          h("button", { class: "planner-toggle", type: "button", "aria-pressed": String(state === "must"), dataset: { pick: "must" }, "aria-label": `${entry.spot.name}：必ず行く`, text: "必ず", onclick: () => set("must") }),
          h("button", { class: "planner-toggle", type: "button", "aria-pressed": String(state === "optional"), dataset: { pick: "optional" }, "aria-label": `${entry.spot.name}：できれば`, text: "できれば", onclick: () => set("optional") }),
        ),
  );
}

function makeCustomPlan() {
  const f = pl.form;
  const mustIds = [...pl.pick].filter(([, v]) => v === "must").map(([id]) => id);
  const optionalIds = [...pl.pick].filter(([, v]) => v === "optional").map(([id]) => id);
  const candidates = [...pl.pick.keys()].map(entryOf).filter(Boolean);
  const result = planRoute({ candidates, mustIds, optionalIds, start: startOf(f), end: f.end, here: pl.here, mode: f.mode, budgetMinutes: f.minutes, stays: {}, bufferRatio: f.bufferRatio, today: today(), index: index(), state: recordState(), oshiIds: deps.oshiIds() });
  // 必ず行く場所が時間内に入らないときも、必ず行く場所は全部並べて見せる（どれを外すと入るかを結果の画面で出す）
  if (mustIds.length > 0 && !mustIds.every((id) => result.order.includes(id))) result.order = [...mustIds, ...result.order.filter((id) => !mustIds.includes(id))];
  setPlanFromResult(result, { candidates, mustIds, conditions: { ...conditionsOf(f), area: null }, name: `自分で選んだ ${candidates.length}か所` });
  if (pl.plan) pl.plan.optionalIds = optionalIds;
}

function addToPlan(spotId) {
  if (!pl.plan || pl.plan.order.includes(spotId)) return;
  pl.plan.order.push(spotId);
  pl.plan.stays[spotId] = DEFAULT_STAY_MINUTES(entryOf(spotId));
  pl.plan.dirty = true;
  show("result");
}

// ======================================================================
// 結果
// ======================================================================

// 今の順番で区間と合計を出し直す（利用者が並べ替え・滞在を変えたとき。並べ直しはしない）
export function evaluatePlanOrder(plan, here = pl.here) {
  const points = plan.order.map((id) => ({ id, entry: entryOf(id) })).filter((p) => p.entry);
  const pointOf = (entry) => ({ lat: entry.spot.lat, lng: entry.spot.lng });
  const seq = [];
  if (plan.start?.type === "here" && here) seq.push({ id: null, p: { lat: here.lat, lng: here.lng }, kind: "here" });
  else if (plan.start?.type === "spot" && entryOf(plan.start.spotId) && plan.order[0] !== plan.start.spotId) seq.push({ id: plan.start.spotId, p: pointOf(entryOf(plan.start.spotId)), kind: "start" });
  points.forEach((p) => seq.push({ id: p.id, p: pointOf(p.entry), kind: "stop" }));
  if (plan.end?.type === "return" && seq.length > 1) seq.push({ ...seq[0], kind: "end" });
  else if (plan.end?.type === "spot" && entryOf(plan.end.spotId) && plan.order.at(-1) !== plan.end.spotId) seq.push({ id: plan.end.spotId, p: pointOf(entryOf(plan.end.spotId)), kind: "end" });
  const legs = [];
  for (let i = 0; i < seq.length - 1; i += 1) {
    const leg = estimateLeg(seq[i].p, seq[i + 1].p, plan.mode);
    if (leg) legs.push({ fromId: seq[i].id, toId: seq[i + 1].id, fromKind: seq[i].kind, toKind: seq[i + 1].kind, ...leg });
  }
  const travel = legs.reduce((s, l) => ({ low: s.low + l.minutes.low, mid: s.mid + l.minutes.mid, high: s.high + l.minutes.high }), { low: 0, mid: 0, high: 0 });
  const stay = points.reduce((s, p) => s + (plan.stays[p.id] ?? DEFAULT_STAY_MINUTES(p.entry)), 0);
  const total = { low: travel.low + stay, mid: travel.mid + stay, high: travel.high + stay };
  const fits = points.length === 0 ? "no" : total.high <= plan.budgetMinutes ? "yes" : total.mid <= plan.budgetMinutes ? "maybe" : "no";
  return { legs, totals: { travel, stay, total }, fits, hereMissing: plan.start?.type === "here" && !here };
}

function durationText(m) {
  const v = Math.max(0, Math.round(m));
  if (v < 60) return `${v}分`;
  return v % 60 === 0 ? `${v / 60}時間` : `${Math.floor(v / 60)}時間${v % 60}分`;
}
function rangeText({ low, high }) {
  return low === high ? `約${durationText(low)}` : `${durationText(low)}〜${durationText(high)}`;
}

// 区間の目安の文（徒歩は1つの数・電車・バスと車は幅。直線距離も添える）
// 区間の目安の文：中身が作る label（「目安 約5分（直線 0.3km）」「目安 20分〜35分」）に、手段の名前を前に付ける。
// 電車・バスでも近くて歩く区間は、label の中に「徒歩・」が入っているので名前を付けない
export function legText(leg, mode) {
  if (leg.walkedInstead) return leg.label;
  const name = mode === "driving" ? "車" : mode === "transit" ? "電車・バス" : "徒歩";
  return `${name} ${leg.label}`;
}

const FITS_TEXT = {
  yes: { text: "時間内に回れそう（目安）", kind: "yes" },
  maybe: { text: "ぎりぎり。Google マップで確かめてください", kind: "maybe" },
  no: { text: "時間内に回り切れません", kind: "no" },
};

function renderResult(box) {
  const plan = pl.plan;
  const ev = evaluatePlanOrder(plan);
  // 【v471】回れるかの札は手段で言い方を変える（電車・バス・車は「回れそう」と言い切らない）
  const fits = plannerFitsLabel(ev.fits, plan.mode) ?? FITS_TEXT[ev.fits];
  const summary = h(
    "section",
    { class: "planner-summary", "aria-label": "プランの合計", id: "planner-summary" },
    h("p", { class: "planner-summary-main" }, h("b", { text: `目安 ${rangeText(ev.totals.total)}` }), h("span", { text: `・${plan.order.length}か所` })),
    h("p", { class: "planner-summary-sub", text: `移動 ${rangeText(ev.totals.travel)}・滞在 ${durationText(ev.totals.stay)}／使える時間 ${durationText(plan.budgetMinutes)}・${MODE_LABELS[plan.mode]}` }),
    h("span", { class: `planner-fits planner-fits--${fits.kind}`, id: "planner-fits", dataset: { fits: ev.fits }, text: fits.text }),
  );
  const notices = [];
  // ライブ前：会場に着く目安の時刻（遅い方の目安でも「着いていたい時刻」までに着くか）。時刻は利用者が入れたものから計算するだけ
  if (plan.live && /^\d{2}:\d{2}$/.test(plan.live.startAt ?? "")) {
    const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
    const depart = toMinutes(plan.live.startAt);
    const latest = toMinutes(plan.live.arriveBy) - plan.live.marginMinutes;
    const onTime = depart + ev.totals.total.high <= latest;
    notices.push(
      h("p", { class: `seichi-notice${onTime ? "" : " seichi-notice--warn"}`, id: "planner-live-arrival", text: `${entryOf(plan.live.venueSpotId)?.spot.name ?? "会場"}に着く目安 ${clock(depart + ev.totals.total.low)}〜${clock(depart + ev.totals.total.high)}（余裕 ${plan.live.marginMinutes}分を見て ${clock(latest)} まで）${onTime ? "" : "。間に合わないかもしれません"}` }),
      // 【v471】推定の移動時間だけなので、間に合うことは保証しない。実際の経路を確かめる案内（本人の依頼 5）
      h("p", { class: "seichi-note", id: "planner-live-guarantee", text: LIVE_BEFORE_NOTICE }),
    );
    if (plan.start?.type === "none") notices.push(h("p", { class: "seichi-note", text: "出発地から1か所目までの移動は、時間に入っていません。" }));
  }
  if (pl.message) notices.push(h("p", { class: "seichi-notice seichi-notice--warn", role: "alert", id: "planner-message", text: pl.message }));
  if (plan.priorityNote) notices.push(h("p", { class: "seichi-note", id: "planner-priority-note", text: plan.priorityNote }));
  const mustIds = [...plan.mustIds].filter((id) => plan.order.includes(id));
  if (mustIds.length > 0 && ev.fits === "no") notices.push(mustOverBox(plan, mustIds));
  if (ev.hereMissing) notices.push(h("p", { class: "seichi-notice", text: "現在地からの区間は、［現在地から］を押すと目安を出します（保存しません）。" }));
  if (ev.legs.some((l) => l.tooFarToWalk)) notices.push(h("p", { class: "seichi-notice seichi-notice--warn", id: "planner-too-far", text: "徒歩では遠い区間があります（直線 3km 超）。電車・バスも考えてください。" }));
  if (plan.dropped?.length) notices.push(h("p", { class: "seichi-note", id: "planner-dropped", text: `時間が足りないため ${plan.dropped.length}か所を入れていません。` }));

  // 地図
  const mapFrame = h("div", { class: "seichi-map-frame seichi-map-frame--route planner-map-frame" }, h("div", { class: "seichi-map seichi-map--route", id: "planner-map", role: "application", "aria-label": "プランの地図（番号の順）" }), h("div", { class: "seichi-map-overlay", id: "planner-map-overlay", role: "status", hidden: true }));

  // 一覧と区間
  const list = h("ol", { class: "planner-stops", id: "planner-stops" });
  const legsTo = new Map(ev.legs.filter((l) => l.toKind === "stop").map((l) => [l.toId, l]));
  const firstLeg = ev.legs[0]?.fromKind === "here" || ev.legs[0]?.fromKind === "start" ? ev.legs[0] : null;
  const spots = plan.order.map(entryOf).filter(Boolean).map((e) => e.spot);
  const mapsLinks = buildPlanMapsLinks(plan.order.map(entryOf).filter(Boolean), plan.mode, plan.start, plan.end);
  const legUrl = (fromId, toId) => mapsLinks.legs.find((leg) => leg.fromId === fromId && leg.toId === toId)?.url ?? null;
  if (firstLeg) put(list, legRow(firstLeg, plan.mode, firstLeg.fromKind === "here" ? legUrl(null, firstLeg.toId) : null, firstLeg.fromKind === "here" ? "現在地から" : `${entryOf(firstLeg.fromId)?.spot.name ?? ""}から`));
  plan.order.forEach((id, i) => {
    const entry = entryOf(id);
    if (!entry) return;
    if (i > 0) put(list, legRow(legsTo.get(id), plan.mode, legUrl(plan.order[i - 1], id)));
    put(list, stopRow(entry, i, plan));
  });
  const lastLeg = ev.legs.at(-1);
  if (lastLeg && lastLeg.toKind === "end") put(list, legRow(lastLeg, plan.mode, legUrl(lastLeg.fromId, lastLeg.toId), lastLeg.toId ? `${entryOf(lastLeg.toId)?.spot.name ?? ""}へ` : "最初の場所へ"));
  if (plan.order.length === 0) put(list, h("li", { class: "seichi-empty", text: "場所がありません。下の［場所を足す］から選んでください。" }));

  const add = h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "planner-add", onclick: () => { deps.playClickSound?.(); openPick("add"); } }, iconSvg("plus", "seichi-button-icon"), "場所を足す");
  const needsHours = plan.order.some((id) => ["cafe", "restaurant", "shop", "collab-shop", "exhibition", "onsen", "facility", "sightseeing"].includes(entryOf(id)?.spot.category));

  // 操作
  const name = h("input", { id: "planner-name", class: "seichi-input", type: "text", maxlength: "40", value: plan.name, "aria-label": "プランの名前（この端末だけ）" });
  name.addEventListener("input", () => { plan.name = name.value; plan.dirty = true; });
  const shareSlot = h("div", { class: "seichi-share-slot" });
  const actions = h(
    "div",
    { class: "planner-actions" },
    h("button", { class: "seichi-button", type: "button", id: "planner-start-run", disabled: plan.order.length === 0, onclick: () => { deps.playClickSound?.(); startRun(); } }, "巡礼を始める"),
    h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "planner-save", disabled: plan.order.length === 0, text: plan.routeId && !plan.dirty ? "保存済み" : "保存", onclick: () => { deps.playClickSound?.(); savePlan(); } }),
    h("button", {
      class: "seichi-button seichi-button--ghost",
      type: "button",
      id: "planner-share",
      disabled: plan.order.length === 0,
      text: "共有",
      onclick: () =>
        deps.showShareConfirm(shareSlot, {
          title: "＝LOVE 聖地巡礼ルート",
          text: buildRouteShareText(spots),
          url: buildSeichiShareUrl(deps.appBaseUrl(), "route", plan.order),
          contents: ["場所の名前・都道府県と順番", "アプリのリンク（場所の id だけ）"],
          excluded: ["プランの名前", "時間・滞在", "巡礼の記録", "現在地"],
        }),
    }),
    ...gmapsButtons(mapsLinks, plan),
  );
  put(
    box,
    summary,
    notices,
    mapFrame,
    h("p", { class: "seichi-note", text: LINE_NOTE }),
    list,
    add,
    needsHours ? h("p", { class: "seichi-note", id: "planner-hours-note", text: HOURS_NOTE }) : null,
    h("p", { class: "seichi-note", text: "移動時間は直線距離からの目安です。正確な道順・時間は Google マップで確かめてください。" }),
    h("p", { class: "seichi-note planner-mode-note", id: "planner-result-mode-note", dataset: { mode: plan.mode }, text: PLANNER_MODE_NOTES[plan.mode] ?? "" }),
    h("label", { class: "seichi-field", for: name.id }, h("span", { class: "seichi-field-label", text: "プランの名前（この端末だけ）" }), name),
    actions,
    plan.saveMessage ? h("p", { class: "seichi-inline-message is-ok", role: "status", id: "planner-save-message", text: plan.saveMessage }) : plan.dirty && plan.routeId ? h("p", { class: "seichi-inline-message", role: "status", text: "まだ保存していない変更があります。" }) : null,
    shareSlot,
    plan.routeId ? duplicateButton(plan) : null,
    plan.routeId ? deleteRow(plan) : null,
  );
  renderMap(plan.order.map(entryOf).filter(Boolean));
}

function mustOverBox(plan, mustIds) {
  // どれを外すと入るか（必ず行く場所を1つずつ外して、目安が使える時間に入るものを挙げる）
  const fixes = mustIds.filter((id) => evaluatePlanOrder({ ...plan, order: plan.order.filter((other) => other !== id) }).fits !== "no").map((id) => entryOf(id)?.spot.name).filter(Boolean);
  return h(
    "div",
    { class: "seichi-notice seichi-notice--warn", role: "alert", id: "planner-must-over" },
    h("p", { class: "planner-notice-line", text: "必ず行く場所だけで、時間内に回り切れません。" }),
    fixes.length ? h("p", { class: "planner-notice-line", text: `外すと入る場所：${fixes.slice(0, 3).join("・")}` }) : h("p", { class: "planner-notice-line", text: "時間を長くするか、場所を減らしてください。" }),
  );
}

function legRow(leg, mode, url, label = null) {
  if (!leg) return null;
  return h(
    "li",
    { class: `planner-leg${leg.tooFarToWalk ? " is-far" : ""}`, "aria-label": "移動の目安" },
    h("span", { class: "planner-leg-line", "aria-hidden": "true" }),
    h("span", { class: "planner-leg-text", text: `${label ? `${label}：` : ""}${legText(leg, mode)}${leg.tooFarToWalk ? "・徒歩では遠い" : ""}` }),
    url ? h("a", { class: "planner-leg-link", href: url, target: "_blank", rel: "noopener noreferrer", text: "Google マップ" }) : null,
  );
}

// 【v473 planner 本人の依頼 §7】写真の無い場所は「写真なし」の印（前は種類の色の絵だけで、写真の代わりの画像にも見えた）。
//   プランナーでは動画のサムネイルを出さない（v470 から。一覧が重くならないように・YouTube へ通信しない）
function smallVisual(entry) {
  const photo = spotPhotoOf(entry.id);
  const fallback = artOfCategory(entry.spot.category);
  return h("span", { class: "planner-visual" }, photo ? spotPhotoElement(photo, { size: "card", fallback }) : noPhotoElement(fallback, "card"));
}

function noteBadges(notes) {
  // 営業時間などの注意は札にせず、場所の下の「営業・予約の注意」に文で出す。終わった期間限定の登場は札にしない（入れる場所なので）
  const shown = notes.filter((n) => n.id !== "hours" && n.id !== "limited-ended");
  if (shown.length === 0) return null;
  // 期間限定は日付の文（「1月20日まで」「1月8日から1月20日まで」）を札にする
  return h("span", { class: "planner-badges" }, ...shown.map((n) => h("span", { class: `seichi-badge seichi-badge--${NOTE_BADGE_KIND[n.id] ?? "muted"}`, dataset: { note: n.id }, text: n.id.startsWith("limited-") && n.text ? n.text : n.label })));
}

function stayControl(spotId, plan, onChange) {
  const minutes = plan.stays[spotId] ?? DEFAULT_STAY_MINUTES(entryOf(spotId));
  const change = (delta) => {
    deps.playClickSound?.();
    plan.stays[spotId] = Math.min(STAY_MAX, Math.max(0, minutes + delta));
    plan.dirty = true;
    onChange();
  };
  const name = entryOf(spotId)?.spot.name ?? "";
  return h(
    "span",
    { class: "planner-stay", role: "group", "aria-label": `${name}の滞在` },
    h("button", { class: "planner-stay-button", type: "button", disabled: minutes <= 0, "aria-label": `${name}の滞在を5分短く`, text: "−", onclick: () => change(-STAY_STEP) }),
    h("span", { class: "planner-stay-value", dataset: { stay: String(minutes) }, text: `滞在 ${minutes}分` }),
    h("button", { class: "planner-stay-button", type: "button", disabled: minutes >= STAY_MAX, "aria-label": `${name}の滞在を5分長く`, text: "＋", onclick: () => change(STAY_STEP) }),
  );
}

function stopRow(entry, i, plan) {
  const notes = plannerEligibility(entry, { today: today(), includeEstimated: true }).notes;
  const hours = notes.filter((n) => n.id === "hours" && n.text).map((n) => n.text);
  const move = (delta) => {
    deps.playClickSound?.();
    const j = i + delta;
    if (j < 0 || j >= plan.order.length) return;
    [plan.order[i], plan.order[j]] = [plan.order[j], plan.order[i]];
    plan.dirty = true;
    plan.saveMessage = "";
    render();
  };
  return h(
    "li",
    { class: "planner-stop", dataset: { spotId: entry.id } },
    h(
      "div",
      { class: "planner-stop-main" },
      h("span", { class: "seichi-route-number", "aria-hidden": "true", text: String(i + 1) }),
      smallVisual(entry),
      h(
        "button",
        { class: "planner-stop-name", type: "button", onclick: () => deps.openSpot(entry.id) },
        h("b", { text: entry.spot.name }),
        h("small", { text: spotPlaceText(entry.spot) }),
        noteBadges([...(plan.mustIds.has(entry.id) ? [{ id: "must", label: "必ず" }] : []), ...notes]),
      ),
    ),
    h(
      "div",
      { class: "planner-stop-controls" },
      stayControl(entry.id, plan, () => { plan.saveMessage = ""; render(); }),
      h(
        "span",
        { class: "planner-order-buttons" },
        h("button", { class: "planner-icon-button", type: "button", disabled: i === 0, "aria-label": `${entry.spot.name}を1つ前へ`, text: "↑", onclick: () => move(-1) }),
        h("button", { class: "planner-icon-button", type: "button", disabled: i === plan.order.length - 1, "aria-label": `${entry.spot.name}を1つ後ろへ`, text: "↓", onclick: () => move(1) }),
        h("button", { class: "planner-icon-button planner-icon-button--danger", type: "button", "aria-label": `${entry.spot.name}をプランから外す`, text: "✕", onclick: () => { deps.playClickSound?.(); plan.order.splice(i, 1); plan.mustIds.delete(entry.id); plan.dirty = true; plan.saveMessage = ""; render(); } }),
      ),
    ),
    hours.length ? h("details", { class: "planner-caution" }, h("summary", { text: "営業・予約の注意" }), ...hours.map((t) => h("p", { class: "seichi-note", text: t }))) : null,
  );
}

// ［Google マップで開く］：まとめた経路（徒歩・車。経由地が多いときは分けたリンク）。電車・バスは区間ごとの［Google マップ］で開く
function gmapsButtons(mapsLinks, plan) {
  const urls = mapsLinks.routeUrls ?? [];
  if (urls.length === 1) return [h("a", { class: "seichi-button seichi-button--ghost planner-gmaps", id: "planner-gmaps", href: urls[0], target: "_blank", rel: "noopener noreferrer", text: "Google マップで開く" })];
  if (urls.length > 1) {
    return [
      h(
        "div",
        { class: "planner-gmaps-split", id: "planner-gmaps", role: "group", "aria-label": "Google マップで開く（分けたリンク）" },
        h("span", { class: "seichi-field-label", text: "Google マップで開く（経由地の数のため分けています）" }),
        ...urls.map((url, i) => h("a", { class: "seichi-button seichi-button--ghost", href: url, target: "_blank", rel: "noopener noreferrer", text: `${i + 1}本目` })),
      ),
    ];
  }
  const single = plan.order.length === 1 ? buildGoogleMapsDirectionsUrl(entryOf(plan.order[0])?.spot, plan.mode) : null;
  if (single) return [h("a", { class: "seichi-button seichi-button--ghost planner-gmaps", id: "planner-gmaps", href: single, target: "_blank", rel: "noopener noreferrer", text: "Google マップで開く" })];
  return [h("p", { class: "seichi-note planner-gmaps-note", id: "planner-gmaps", text: plan.mode === "transit" ? "電車・バスは、区間ごとの［Google マップ］で開いてください。" : "区間ごとの［Google マップ］で開いてください。" })];
}

// 【v475 seichi 本人の依頼 §4 E】保存したプランの複製：今の画面のプラン（並べ替え・滞在・名前の直しを含む）を、新しい巡礼ルートとして保存する。
//   ライブ遠征で「同じ会場の周りを、別の日・別の時間で回る」ときに、元のプランを残したまま直せるように。
//   保存の形は変えない（今の saveRoute に routeId を渡さずに保存するだけ＝新しい巡礼ルートが1つ増える。ルートの数の上限 50 は今までどおり）。
//   複製したあとは、この画面のプランは複製の方（このあとの［保存］は複製に入る。元のプランは変わらない）。巡礼の進み具合は写さない
export const PLAN_COPY_SUFFIX = "（コピー）";
export function planCopyName(name) {
  const base = String(name ?? "").trim() || "巡礼プラン";
  const max = ROUTE_NAME_MAX_LENGTH - PLAN_COPY_SUFFIX.length;
  return `${[...base].slice(0, max).join("")}${PLAN_COPY_SUFFIX}`;
}
// 【v475b seichi 本人の依頼 §5】元のプランの名前は、端末に保存してある名前を使う（前は画面の入力欄の名前で、
//   名前を直して保存しないまま複製すると「元のプラン『直した名前』はそのまま」と、実際に残る元の名前と違う文になっていた）。
//   保存していない変更（名前・順番・滞在など）は複製の方に入り、元のプランは前に保存したときのまま。そのことも文で伝える。
//   写さないもの：巡礼の進み具合（equalLoveSeichi.plannerRun.v1。ルートの id で覚えるので、新しい id の複製は「まだ始めていない」）・
//   行った記録（訪問の記録は場所ごとの記録で、ルートには入っていない＝複製しても増えない）。tests/seichiV475b.test.js で確かめる
function duplicatePlan(plan) {
  const stored = plan.routeId ? deps.store.getRoute(plan.routeId) : null;
  const originalName = stored?.name || plan.name || "巡礼プラン";
  const hadUnsaved = Boolean(plan.dirty && stored);
  const saved = deps.store.saveRoute({ routeId: null, name: planCopyName(plan.name), spotIds: plan.order, plan: planRecordOf(plan) });
  if (!saved) {
    plan.saveMessage = "複製できませんでした（ルートの数・容量の上限）。";
    render();
    return null;
  }
  plan.routeId = saved.routeId;
  plan.name = saved.name;
  plan.dirty = false;
  plan.saveMessage = hadUnsaved
    ? `別のプラン「${saved.name}」として保存しました（まだ保存していなかった変更も、こちらに入っています）。元のプラン「${originalName}」は、前に保存したときのままです。`
    : `別のプラン「${saved.name}」として保存しました。元のプラン「${originalName}」はそのままです。`;
  render();
  return saved;
}
function duplicateButton(plan) {
  return h("button", { class: "seichi-text-button planner-duplicate", type: "button", id: "planner-duplicate", text: "別のプランとして保存（複製）", onclick: () => { deps.playClickSound?.(); duplicatePlan(plan); } });
}

function deleteRow(plan) {
  const slot = h("div", { class: "seichi-delete-slot" });
  const ask = () =>
    slot.replaceChildren(
      h("p", { class: "seichi-visit-confirm", text: `「${plan.name || "巡礼ルート"}」を削除しますか？（元に戻せません。行った記録は消えません）` }),
      h(
        "div",
        { class: "seichi-inline-actions" },
        h("button", { class: "seichi-button seichi-button--small seichi-button--danger", type: "button", text: "削除する", onclick: () => { deps.store.deleteRoute(plan.routeId); if (pl.run?.routeId === plan.routeId) clearRun(); pl.plan = null; destroyMap(); if (pl.origin === "saved") showSaved(); else deps.backToSeichi({ tab: "my" }); } }),
        h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => slot.replaceChildren(button) }),
      ),
    );
  const button = h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "このプランを削除", onclick: ask });
  slot.append(button);
  return slot;
}

// ---- 保存（今の巡礼ルートに plan 欄を足す。現在地の座標は入れない） ----

export function planRecordOf(plan) {
  const start = plan.start?.type === "here" ? { type: "here" } : plan.start?.type === "spot" ? { type: "spot", spotId: plan.start.spotId } : { type: "none" };
  const conditions = { ...(plan.conditions ?? {}) };
  if (conditions.area?.type === "here") conditions.area = null; // 現在地の座標は保存しない
  return sanitizePlan(
    {
    v: 1,
    mode: plan.mode,
    budgetMinutes: plan.budgetMinutes,
    stays: { ...plan.stays },
    optionalIds: (plan.optionalIds ?? []).filter((id) => plan.order.includes(id)),
    start,
    end: plan.end?.type === "spot" ? { type: "spot", spotId: plan.end.spotId } : { type: plan.end?.type ?? "last" },
    conditions,
    ...(plan.template ? { template: plan.template } : {}),
    ...(plan.live ? { live: plan.live } : {}),
    ...(plan.priority && plan.priority !== "standard" ? { priority: plan.priority } : {}),
    },
    { spotIds: plan.order },
  );
}

function savePlan() {
  const plan = pl.plan;
  const saved = deps.store.saveRoute({ routeId: plan.routeId, name: plan.name, spotIds: plan.order, plan: planRecordOf(plan) });
  if (saved) {
    plan.routeId = saved.routeId;
    plan.name = saved.name;
    plan.dirty = false;
    plan.saveMessage = "保存しました。聖地巡礼のトップの［保存したプラン］と、マイ巡礼の「巡礼ルート」から開けます（この端末だけ）。";
  } else plan.saveMessage = "保存できませんでした（ルートの数・容量の上限）。";
  render();
}

function planFromRoute(route) {
  const saved = sanitizePlan(route.plan, { spotIds: route.spotIds }) ?? { v: 1, mode: "walking", budgetMinutes: 120, stays: {}, optionalIds: [], start: { type: "none" }, end: { type: "last" }, conditions: {} };
  const order = route.spotIds.filter((id) => entryOf(id));
  return {
    routeId: route.routeId,
    name: route.name,
    order,
    mustIds: new Set(order.filter((id) => !(saved.optionalIds ?? []).includes(id) && (saved.optionalIds ?? []).length > 0)),
    optionalIds: saved.optionalIds ?? [],
    stays: Object.fromEntries(order.map((id) => [id, saved.stays?.[id] ?? DEFAULT_STAY_MINUTES(entryOf(id))])),
    mode: saved.mode,
    budgetMinutes: saved.budgetMinutes ?? 120,
    start: saved.start,
    end: saved.end,
    bufferRatio: 0.1,
    conditions: saved.conditions ?? {},
    template: saved.template ?? null,
    live: saved.live ?? null,
    priority: saved.priority ?? "standard",
    priorityNote: "",
    dropped: [],
    warnings: [],
    dirty: false,
    saveMessage: "",
  };
}

// ---- 地図（今の巡礼ルートと同じ番号つきピン＋点線） ----

async function renderMap(entries) {
  const container = document.getElementById("planner-map");
  const overlay = document.getElementById("planner-map-overlay");
  if (!container) return;
  const located = entries.filter((e) => e.located);
  if (located.length === 0 || !deps.mapsEnabled()) {
    container.parentElement.hidden = true;
    return;
  }
  try {
    overlay.hidden = false;
    overlay.textContent = "地図を読み込んでいます…";
    const L = await loadLeaflet();
    if (!container.isConnected) return;
    destroyMap();
    pl.map = createSeichiMap(L, container, {
      onSelectSpot: (spotId) => deps.openSpot(spotId),
      onTileProblem: (kind) => {
        overlay.hidden = kind !== "tile-error";
        overlay.textContent = kind === "tile-error" ? "地図の画像を読み込めませんでした（通信を確かめてください）。下の一覧はそのまま使えます。" : "";
      },
    });
    pl.map.showRoute(entries);
    overlay.hidden = true;
  } catch {
    overlay.hidden = false;
    overlay.textContent = "地図を表示できませんでした（通信がないか、読み込みに失敗しました）。下の一覧はそのまま使えます。";
  }
}

function destroyMap() {
  if (pl.map) {
    try {
      pl.map.destroy();
    } catch {
      // 地図の後片付けに失敗しても画面は描き直せる
    }
    pl.map = null;
  }
}

// ======================================================================
// 巡礼中（次の場所・行った・飛ばす・残りの時間・組み直す）
// ======================================================================

// 【v471 resume】中身は js/seichiPlannerRun.js（形の確かめ方は v470 と同じ。保存の形も変えていない）
function loadRun() {
  return loadPlannerRun(deps.storage(), { now: nowMs() });
}
function saveRun() {
  if (pl.run) savePlannerRun(deps.storage(), pl.run);
}
function clearRun() {
  pl.run = null;
  clearPlannerRun(deps.storage());
}

function startRun() {
  const plan = pl.plan;
  // 保存していないプランは、始める前に保存する（巡礼中の進み具合はルートの id で覚えるため）
  if (!plan.routeId || plan.dirty) {
    const saved = deps.store.saveRoute({ routeId: plan.routeId, name: plan.name, spotIds: plan.order, plan: planRecordOf(plan) });
    if (!saved) {
      plan.saveMessage = "保存できなかったため、始められませんでした（ルートの数・容量の上限）。";
      return render();
    }
    plan.routeId = saved.routeId;
    plan.dirty = false;
  }
  pl.run = { routeId: plan.routeId, order: [...plan.order], doneIds: [], skippedIds: [], startedAt: nowMs(), budgetMinutes: plan.budgetMinutes };
  saveRun();
  show("run");
}

function remainingMinutes() {
  return Math.round(pl.run.budgetMinutes - (nowMs() - pl.run.startedAt) / 60000);
}

function renderRun(box) {
  const run = pl.run;
  const plan = pl.plan;
  if (!run || run.routeId !== plan.routeId) return show("result");
  const left = run.order.filter((id) => !run.doneIds.includes(id) && !run.skippedIds.includes(id) && entryOf(id));
  const remaining = remainingMinutes();
  const head = h(
    "section",
    { class: "planner-summary planner-run-summary", id: "planner-run-summary" },
    h("p", { class: "planner-summary-main" }, h("b", { id: "planner-remaining", text: remaining >= 0 ? `残り 目安 ${durationText(remaining)}` : `予定より ${durationText(-remaining)} 過ぎています` })),
    h("p", { class: "planner-summary-sub", text: `行った ${run.doneIds.length}・飛ばした ${run.skippedIds.length}・残り ${left.length}か所` }),
  );
  put(box, head, pl.message ? h("p", { class: "seichi-inline-message", role: "status", id: "planner-message", text: pl.message }) : null);
  if (left.length === 0) {
    put(box, h("p", { class: "seichi-empty", id: "planner-run-done", text: "プランの場所を全部回りました。おつかれさまでした。" }), h("button", { class: "seichi-button", type: "button", id: "planner-run-finish", text: "巡礼を終える", onclick: () => { clearRun(); show("result"); } }));
    return;
  }
  const next = entryOf(left[0]);
  const prevId = [...run.doneIds].reverse().find((id) => entryOf(id));
  const leg = prevId ? estimateLeg(entryOf(prevId).spot, next.spot, plan.mode) : null;
  const directions = buildGoogleMapsDirectionsUrl(next.spot, plan.mode);
  const notes = plannerEligibility(next, { today: today(), includeEstimated: true }).notes;
  const card = h(
    "section",
    { class: "planner-next", id: "planner-next", dataset: { spotId: next.id }, "aria-label": "次の場所" },
    h("p", { class: "planner-next-label", text: `次の場所（${run.order.indexOf(next.id) + 1}/${run.order.length}）` }),
    h("div", { class: "planner-next-head" }, smallVisual(next), h("button", { class: "planner-stop-name", type: "button", onclick: () => deps.openSpot(next.id) }, h("b", { text: next.spot.name }), h("small", { text: spotPlaceText(next.spot) }), noteBadges(notes))),
    leg ? h("p", { class: "seichi-note", id: "planner-run-leg", text: `前の場所から：${legText(leg, plan.mode)}` }) : null,
    h(
      "div",
      { class: "planner-next-actions" },
      directions ? h("a", { class: "seichi-button seichi-button--ghost", id: "planner-run-directions", href: directions, target: "_blank", rel: "noopener noreferrer", text: "行き方" }) : null,
      h("button", { class: "seichi-button", type: "button", id: "planner-run-visited", text: "行った", onclick: () => { deps.playClickSound?.(); markVisited(next.id); } }),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "planner-run-skip", text: "今回は飛ばす", onclick: () => { deps.playClickSound?.(); run.skippedIds.push(next.id); saveRun(); pl.message = `「${next.spot.name}」を飛ばしました。`; render(); } }),
    ),
    stayControl(next.id, plan, () => { saveStays(); render(); }),
  );
  const rest = h("ol", { class: "planner-run-rest", id: "planner-run-rest" });
  left.slice(1).forEach((id) => put(rest, h("li", { text: entryOf(id).spot.name })));
  put(
    box,
    card,
    left.length > 1 ? h("section", { class: "planner-step", "aria-label": "このあと" }, h("h3", { class: "planner-step-title", text: "このあと" }), rest) : null,
    h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "planner-replan", text: "残りの時間で組み直す", onclick: () => { deps.playClickSound?.(); replan(); } }),
    h("button", { class: "seichi-text-button", type: "button", id: "planner-run-end", text: "巡礼を終える", onclick: () => { clearRun(); show("result"); } }),
    h("p", { class: "seichi-note", text: "［行った］は押したときだけ記録します（位置では記録しません）。" }),
  );
}

function markVisited(spotId) {
  const visit = deps.store.addVisit(spotId, { method: "manual" });
  pl.run.doneIds.push(spotId);
  saveRun();
  pl.message = visit ? `「${entryOf(spotId)?.spot.name ?? ""}」を行った記録に入れました。` : "記録を保存できませんでした（容量など）。";
  render();
}

function saveStays() {
  const plan = pl.plan;
  if (plan.routeId) deps.store.saveRoute({ routeId: plan.routeId, name: plan.name, spotIds: plan.order, plan: planRecordOf(plan) });
  plan.dirty = false;
}

function replan() {
  const run = pl.run;
  const plan = pl.plan;
  const left = run.order.filter((id) => !run.doneIds.includes(id) && !run.skippedIds.includes(id) && entryOf(id));
  const lastDone = [...run.doneIds].reverse().find((id) => entryOf(id));
  const result = replanFromHere({ previous: { spotIds: run.order, plan: planRecordOf(plan) }, doneIds: run.doneIds, skippedIds: run.skippedIds, remainingMinutes: Math.max(1, remainingMinutes()), currentSpotId: lastDone ?? null, index: index(), today: today(), state: recordState(), oshiIds: deps.oshiIds(), stays: plan.stays });
  const kept = result.order.filter((id) => left.includes(id));
  const dropped = left.filter((id) => !kept.includes(id));
  run.order = [...run.order.filter((id) => run.doneIds.includes(id) || run.skippedIds.includes(id)), ...kept];
  run.skippedIds.push(...dropped);
  saveRun();
  pl.message = dropped.length ? `残りの時間に合わせて組み直しました（${dropped.length}か所は今回は外しました）。` : "残りの時間に合わせて組み直しました。";
  render();
}

// ======================================================================
// 新着聖地
// ======================================================================

// ======================================================================
// 【v473 planner 本人の依頼 §7】保存したプラン（まだ始めていないプランなど）の一覧
// ======================================================================
// 出すもの：プランナーで作って保存したプラン（巡礼ルートの plan 欄があるもの）。新しく直した順（store.routes() の順）。
// 出さないもの：巡礼の途中のプラン（聖地巡礼のトップの「巡礼の途中のプラン」＝続きから、に出るので。同じプランを2か所に並べない）。
//   巡礼の途中のプランがあるときは、どこにあるかを1行で知らせる。自分で並べた巡礼ルート（plan 欄なし）はマイ巡礼のまま。
// 新しい保存の箱は作らない（巡礼ルートと進み具合を読むだけ）。現在地は使わない。
function showSaved() {
  pl.plan = null;
  show("saved");
}

function openSavedPlan(routeId) {
  const route = deps.store.getRoute(routeId);
  if (!route) return showSaved(); // 別の画面で消したなど：一覧を描き直す
  pl.origin = "saved";
  pl.plan = planFromRoute(route);
  if (!pl.run) pl.run = loadRun();
  show(pl.run?.routeId === routeId ? "run" : "result");
}

function renderSaved(box) {
  const { items, running } = savedPlannerPlans({ routes: deps.store.routes(), run: pl.run ?? null, isKnownSpot: (id) => Boolean(entryOf(id)) });
  put(box, h("p", { class: "seichi-panel-lead", id: "planner-saved-lead", text: "プランナーで作って保存したプランです（この端末だけ）。押すと、プランを見て巡礼を始められます。" }));
  if (running) put(box, h("p", { class: "seichi-note", id: "planner-saved-resume-note", text: `巡礼の途中のプラン「${running.name}」は、聖地巡礼のトップの「巡礼の途中のプラン」から続きを見られます（ここには出しません）。` }));
  if (items.length === 0) {
    put(
      box,
      h("p", { class: "seichi-empty", id: "planner-saved-empty", text: "保存したプランはありません。" }),
      h("button", { class: "seichi-button", type: "button", id: "planner-saved-make", text: "プランを作る", onclick: () => { deps.playClickSound?.(); pl.origin = "hub"; show("form"); } }),
    );
    return;
  }
  const list = h("ul", { class: "planner-saved-list", id: "planner-saved-list" });
  items.forEach((item) => {
    const entries = item.spotIds.map(entryOf).filter(Boolean);
    const names = entries.map((e) => e.spot.name);
    const budget = Number.isFinite(item.plan?.budgetMinutes) ? durationText(item.plan.budgetMinutes) : "";
    const mode = MODE_LABELS[item.plan?.mode] ?? "";
    put(
      list,
      h(
        "li",
        {},
        h(
          "button",
          { class: "planner-saved-row", type: "button", dataset: { routeId: item.routeId, state: item.state }, onclick: () => { deps.playClickSound?.(); openSavedPlan(item.routeId); } },
          entries[0] ? smallVisual(entries[0]) : h("span", { class: "planner-visual" }),
          h(
            "span",
            { class: "planner-saved-text" },
            h("b", { text: item.name }, item.state === "finished" ? h("span", { class: "seichi-badge seichi-badge--time planner-saved-badge", text: "全部回りました" }) : null),
            h("small", { text: names.length > 0 ? `${names.length}か所：${names.slice(0, 3).join(" → ")}${names.length > 3 ? " …" : ""}` : "場所がありません" }),
            budget || mode ? h("small", { class: "planner-saved-meta", text: [budget ? `使える時間 ${budget}` : "", mode].filter(Boolean).join("・") }) : null,
          ),
          iconSvg("chevron", "seichi-chevron-icon"),
        ),
      ),
    );
  });
  put(box, list, h("p", { class: "seichi-note", id: "planner-saved-routes-note", text: "自分で並べた巡礼ルートは、マイ巡礼の「巡礼ルート」にあります。" }));
}

function renderFeed(box) {
  const feed = pl.feed;
  const basis = h("div", { class: "seichi-chips", role: "group", "aria-label": "どの日付で" }, chip("最近登録", feed.basis === "added", () => { feed.basis = "added"; render(); }, { id: "planner-feed-added" }), chip("最近の投稿", feed.basis === "posted", () => { feed.basis = "posted"; render(); }, { id: "planner-feed-posted" }));
  const sources = h("div", { class: "seichi-chips", role: "group", "aria-label": "情報源" });
  FEED_SOURCES.forEach((s) => put(sources, chip(s.label, feed.source === s.id, () => { feed.source = s.id; render(); }, { dataset: { feedSource: s.id } })));
  const days = h("div", { class: "seichi-chips", role: "group", "aria-label": "期間" });
  FEED_DAYS.forEach((d) => put(days, chip(`${d}日以内`, feed.days === d, () => { feed.days = d; render(); }, { dataset: { feedDays: String(d) } })));
  const items = newSpotsFeed(index(), { today: today(), basis: feed.basis, source: feed.source, days: feed.days });
  const list = h("ul", { class: "planner-feed-list", id: "planner-feed-list" });
  items.forEach((item) => put(list, feedRow(item)));
  // 【v471 news】0件のときは、長い期間なら何か所あるかも書く（データの数。最初の 7日で空のまま終わらないように）
  const longer = items.length ? null : FEED_DAYS.filter((d) => d > feed.days).map((d) => ({ d, n: newSpotsFeed(index(), { today: today(), basis: feed.basis, source: feed.source, days: d }).length })).find((item) => item.n > 0) ?? null;
  if (items.length === 0) put(list, h("li", { class: "seichi-empty", text: `${feed.basis === "posted" ? "この期間に公開された投稿につながる聖地はありません。" : "この期間にアプリに登録した聖地はありません。"}${longer ? `${longer.d}日以内なら${longer.n}か所あります。` : ""}` }));
  put(
    box,
    basis,
    h("p", { class: "seichi-note", id: "planner-feed-basis-note", text: feedBasisNote(feed.basis) }),
    sources,
    days,
    h("p", { class: "planner-feed-count", id: "planner-feed-count", text: feedCountText(items, feed.basis) }),
    list,
    h(
      "section",
      { class: "planner-step", "aria-label": "候補を送る" },
      h("h3", { class: "planner-step-title", text: "載っていない聖地を見つけたら" }),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "planner-feed-candidate", text: "投稿の URL で候補を送る", onclick: () => { deps.playClickSound?.(); deps.openCandidateForm(); } }),
    ),
  );
}

// 【v471 news】どの日付の順かを1行で（4種類の日付を取り違えないように）
function feedBasisNote(basis) {
  const md = (text) => `${Number(text.slice(5, 7))}月${Number(text.slice(8, 10))}日`;
  if (basis === "posted") return `「${SEICHI_NEWS_DATE_KINDS.post.label}」「${SEICHI_NEWS_DATE_KINDS.video.label}」は、投稿・動画が公開された日の順です（メンバーがその日に訪れたとは限りません）。「${SEICHI_NEWS_DATE_KINDS.happened.label}」は開催・放送・公開の日です。`;
  return `「${SEICHI_NEWS_DATE_KINDS.spot.label}」は新しく載せた場所、「${SEICHI_NEWS_DATE_KINDS.appearance.label}」は前からある場所に作品・出来事を足した日です（アプリに載せた日。訪れた日ではありません）。聖地巡礼の公開日（${md(SEICHI_NEWS_BASELINE.through)}）からある場所は入れていません。`;
}
// 【v471 news】数（最近登録のときは、新しい聖地と登場の追加を分けて）
function feedCountText(items, basis) {
  if (basis === "posted" || items.length === 0) return `${items.length}か所`;
  const spots = items.filter((item) => item.what === "spot").length;
  return `${items.length}か所（新しい聖地 ${spots}・登場を追加 ${items.length - spots}）`;
}
// 【v471 news】その日付の登場（題と出来事の日）。出来事の日は登録の日・投稿の日と分けて書く
function feedAppearanceLine(item) {
  const appearance = item.appearance;
  if (!appearance || typeof appearance.title !== "string") return null;
  // 題は短く（SE で行が高くなりすぎないように）
  const title = appearance.title.length > 24 ? `${appearance.title.slice(0, 24)}…` : appearance.title;
  const when = formatSeichiDate(appearance);
  const kind = SEICHI_KIND_LABELS[appearance.kind] ?? "";
  return h("small", { class: "planner-feed-appearance", dataset: { newsDate: "happened" }, text: `${title}${when ? `（${kind ? `${kind}・` : ""}${SEICHI_NEWS_DATE_KINDS.happened.label} ${when}）` : ""}` });
}

function feedRow(item) {
  const entry = item.entry;
  const md = `${Number(item.date.slice(5, 7))}月${Number(item.date.slice(8, 10))}日`;
  const facets = sourceFacetsOf(entry).filter((id) => ["x", "instagram", "youtube"].includes(id));
  if (kindFacetsOf(entry).includes("mv")) facets.push("mv");
  const label = { x: "X", instagram: "Instagram", youtube: "YouTube", mv: "MV" };
  return h(
    "li",
    { class: "planner-feed-row", dataset: { spotId: entry.id } },
    h(
      "button",
      { class: "planner-feed-button", type: "button", onclick: () => deps.openSpot(entry.id) },
      smallVisual(entry),
      h(
        "span",
        { class: "planner-pick-text" },
        h("b", { text: entry.spot.name }),
        h("small", { text: spotPlaceText(entry.spot) }),
        feedAppearanceLine(item),
        h(
          "span",
          { class: "planner-badges" },
          h("span", { class: "seichi-badge seichi-badge--time", dataset: { dateKind: item.basis, what: item.what }, text: `${item.dateLabel} ${md}` }),
          // 【v471 news】登場の追加の場所が、期間の中に新しく登録した場所でもあるとき（2つの日付を両方）
          item.alsoSpotOn ? h("span", { class: "seichi-badge seichi-badge--muted", dataset: { what: "spot" }, text: `${SEICHI_NEWS_DATE_KINDS.spot.label} ${Number(item.alsoSpotOn.slice(5, 7))}月${Number(item.alsoSpotOn.slice(8, 10))}日` }) : null,
          entry.spot.status === "fan-probable" ? h("span", { class: "seichi-badge seichi-badge--probable", text: "推定" }) : null,
          ...facets.map((id) => h("span", { class: "seichi-badge seichi-badge--sns", text: label[id] })),
        ),
      ),
    ),
  );
}

// ---- テスト用 ----
export function getPlannerStateForTest() {
  return { view: pl.view, origin: pl.origin, returnScreen: pl.returnScreen, detailsOpen: pl.detailsOpen, message: pl.message, here: pl.here ? { ...pl.here } : null, plan: pl.plan ? { ...pl.plan, mustIds: [...pl.plan.mustIds] } : null, run: pl.run ? { ...pl.run } : null, form: { ...pl.form }, feed: { ...pl.feed } };
}
export function resetPlannerForTest() {
  pl.form = defaultForm();
  pl.origin = "hub";
  pl.returnScreen = null;
  pl.view = "form";
  pl.plan = null;
  pl.pick = new Map();
  pl.message = "";
  pl.detailsOpen = false;
  pl.areaMore = null;
  pl.feed = { basis: "added", source: "all", days: SEICHI_NEWS_DEFAULT_DAYS };
  pl.areasCache = null;
  clearRun();
  forgetHere();
}
