// 聖地巡礼モードの「この端末だけの記録」を担当するファイル（2026-12-03新設）。
//
// 保存するもの（localStorage の1つのキー。Firebase のバックアップとは混ぜない・どこへも送らない）：
//   wish   … 行きたい場所（spotId → 追加した時刻）
//   visits … 巡礼の記録（複数回の訪問は別の記録）。{ visitId, spotId, date, method: "manual"|"gps", memo, createdAt }
//            位置（緯度・経度）・誤差は保存しない（GPS で確かめたことだけを method: "gps" で残す）
//   routes … 巡礼ルート。{ routeId, name, spotIds, createdAt, updatedAt, plan? }
//            【v470 プランナー】plan（任意）＝プランナーで作ったときの条件（移動手段・時間・滞在・時間があれば行く場所・出発と終わり・
//            絞り込み・テンプレート・ライブ前）。形は js/seichiPlanSanitize.js sanitizePlan で確かめる。現在地の座標は入れない。
//            plan の無い古いルートは今までどおり使える（新しい欄を足しただけ。前の版のアプリは plan を読み飛ばす）
// 写真は持たない（巡礼アルバムの担当が IndexedDB に持つ。visitId・spotId でつなぐ）。
//
// プレイヤー（同じ端末の別の人）ごとには分けていない（写真も端末ごとに持つため。必要になったらキーにプレイヤーの id を足す）。
// 読み込むときは形を確かめ、壊れた記録は捨てる（アプリが落ちないように）。
// 【v470】プランの形の確かめは、何も読み込まない小さなファイルにある（この記録のファイルを軽いままにするため）
import { sanitizePlan } from "./seichiPlanSanitize.js";

export const SEICHI_STORAGE_KEY = "equalLoveSeichi.v1";
export const SEICHI_FILTERS_STORAGE_KEY = "equalLoveSeichi.filters.v1";
export const SEICHI_STATE_VERSION = 1;

const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RECORD_ID_PATTERN = /^[a-z0-9-]{4,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MEMO_MAX_LENGTH = 500;
export const ROUTE_NAME_MAX_LENGTH = 40;
export const ROUTE_MAX_SPOTS = 30;
export const ROUTES_MAX = 50;
export const VISITS_MAX = 2000;

export function emptySeichiState() {
  return { version: SEICHI_STATE_VERSION, wish: {}, visits: [], routes: [] };
}

const isSpotId = (value) => typeof value === "string" && SPOT_ID_PATTERN.test(value);
const isRecordId = (value) => typeof value === "string" && RECORD_ID_PATTERN.test(value);
// 本当にある日付か（2026-13-40 などは使わない）
const isDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};
const isTime = (value) => Number.isFinite(value) && value > 0;

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "";
}

// 形を確かめた記録だけを返す（JSON の文字・オブジェクトのどちらでも受け取る）
export function sanitizeSeichiState(raw) {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return emptySeichiState();
    }
  }
  if (!value || typeof value !== "object") return emptySeichiState();
  const state = emptySeichiState();
  if (value.wish && typeof value.wish === "object" && !Array.isArray(value.wish)) {
    Object.entries(value.wish).forEach(([spotId, addedAt]) => {
      if (isSpotId(spotId)) state.wish[spotId] = isTime(addedAt) ? addedAt : 1;
    });
  }
  const seenVisits = new Set();
  (Array.isArray(value.visits) ? value.visits : []).forEach((visit) => {
    if (!visit || !isRecordId(visit.visitId) || seenVisits.has(visit.visitId) || !isSpotId(visit.spotId) || !isDate(visit.date)) return;
    seenVisits.add(visit.visitId);
    state.visits.push({
      visitId: visit.visitId,
      spotId: visit.spotId,
      date: visit.date,
      method: visit.method === "gps" ? "gps" : "manual",
      memo: cleanText(visit.memo, MEMO_MAX_LENGTH),
      createdAt: isTime(visit.createdAt) ? visit.createdAt : 1,
    });
  });
  state.visits = state.visits.slice(-VISITS_MAX);
  const seenRoutes = new Set();
  (Array.isArray(value.routes) ? value.routes : []).forEach((route) => {
    if (!route || !isRecordId(route.routeId) || seenRoutes.has(route.routeId)) return;
    const spotIds = (Array.isArray(route.spotIds) ? route.spotIds : []).filter(isSpotId).slice(0, ROUTE_MAX_SPOTS);
    seenRoutes.add(route.routeId);
    const cleanRoute = {
      routeId: route.routeId,
      name: cleanText(route.name, ROUTE_NAME_MAX_LENGTH).trim() || "巡礼ルート",
      spotIds,
      createdAt: isTime(route.createdAt) ? route.createdAt : 1,
      updatedAt: isTime(route.updatedAt) ? route.updatedAt : 1,
    };
    // 【v470】プランがあれば形を確かめて残す（使えない形なら捨てる。ルートそのものは残す）
    const plan = route.plan === undefined ? null : sanitizePlan(route.plan, { spotIds });
    if (plan) cleanRoute.plan = plan;
    state.routes.push(cleanRoute);
  });
  state.routes = state.routes.slice(0, ROUTES_MAX);
  return state;
}

// 2つの記録をまとめる（バックアップからの復元で使う。巡礼アルバムの担当が使う予定）。
// 同じ visitId・routeId は今の端末の方を残す（上書きしない）。行きたい場所は両方を合わせる。
// 戻り値：{ state, added: { wish, visits, routes }, skipped: { visits, routes } }
export function mergeSeichiStates(current, incoming) {
  const base = sanitizeSeichiState(current);
  const add = sanitizeSeichiState(incoming);
  const added = { wish: 0, visits: 0, routes: 0 };
  const skipped = { visits: 0, routes: 0 };
  Object.entries(add.wish).forEach(([spotId, addedAt]) => {
    if (!(spotId in base.wish)) {
      base.wish[spotId] = addedAt;
      added.wish += 1;
    }
  });
  const visitIds = new Set(base.visits.map((visit) => visit.visitId));
  add.visits.forEach((visit) => {
    if (visitIds.has(visit.visitId)) skipped.visits += 1;
    else {
      base.visits.push(visit);
      visitIds.add(visit.visitId);
      added.visits += 1;
    }
  });
  const routeIds = new Set(base.routes.map((route) => route.routeId));
  add.routes.forEach((route) => {
    if (routeIds.has(route.routeId) || base.routes.length >= ROUTES_MAX) skipped.routes += 1;
    else {
      base.routes.push(route);
      routeIds.add(route.routeId);
      added.routes += 1;
    }
  });
  return { state: sanitizeSeichiState(base), added, skipped };
}

// 日本時間の今日（YYYY-MM-DD）。訪問日の初期値
export function todayInJapan(now = new Date()) {
  const japan = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return japan.toISOString().slice(0, 10);
}

// 記録の id（端末の中だけで重ならなければよい。個人の情報は入れない）
export function makeRecordId(prefix, now = Date.now(), random = Math.random) {
  return `${prefix}-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}

// アプリの中で1つだけ使う記録（画面・巡礼アルバムの担当が同じ記録を読む・書くため。2つ作ると食い違う）
let sharedStore = null;
export function getSharedSeichiStore() {
  if (!sharedStore) {
    let storage = null;
    try {
      storage = globalThis.localStorage ?? null;
    } catch {
      storage = null; // 保存が許可されていない環境（その起動の間だけ覚える）
    }
    sharedStore = createSeichiStore(storage ?? createMemoryStorage());
  }
  return sharedStore;
}

// localStorage が使えないときの代わり（起動している間だけ覚える）
export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

// ルートの写し（plan は JSON の値だけなので、JSON で写す）
function copyRoute(route) {
  const copy = { ...route, spotIds: [...route.spotIds] };
  if (route.plan) copy.plan = JSON.parse(JSON.stringify(route.plan));
  return copy;
}

// storage：localStorage と同じ形（getItem・setItem）。テストではにせものを渡す
export function createSeichiStore(storage = globalThis.localStorage ?? null, { now = () => Date.now(), random = Math.random } = {}) {
  let state = emptySeichiState();
  let lastSaveOk = true;
  const listeners = new Set();

  function load() {
    try {
      state = sanitizeSeichiState(storage?.getItem(SEICHI_STORAGE_KEY) ?? null);
    } catch {
      state = emptySeichiState();
    }
  }

  function save() {
    try {
      storage?.setItem(SEICHI_STORAGE_KEY, JSON.stringify(state));
      lastSaveOk = Boolean(storage);
    } catch {
      // 容量がいっぱい・プライベートモードなど。画面で「保存できませんでした」と出す
      lastSaveOk = false;
    }
    listeners.forEach((listener) => listener());
    return lastSaveOk;
  }

  load();

  const visitsOf = (spotId) => state.visits.filter((visit) => visit.spotId === spotId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  return {
    reload: load,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    lastSaveOk: () => lastSaveOk,
    snapshot: () => sanitizeSeichiState(state),

    // ---- 行きたい ----
    isWished: (spotId) => spotId in state.wish,
    wishedSpotIds: () => Object.entries(state.wish).sort((a, b) => b[1] - a[1]).map(([spotId]) => spotId),
    setWished(spotId, wished) {
      if (!isSpotId(spotId)) return false;
      if (wished) state.wish[spotId] = now();
      else delete state.wish[spotId];
      return save();
    },

    // ---- 巡礼の記録 ----
    isVisited: (spotId) => state.visits.some((visit) => visit.spotId === spotId),
    visitedSpotIds: () => [...new Set([...state.visits].sort((a, b) => b.date.localeCompare(a.date)).map((visit) => visit.spotId))],
    visitsOf,
    allVisits: () => [...state.visits].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    // method：manual（自分で記録）／gps（GPS で近くにいると確かめた）。位置そのものは受け取らない
    addVisit(spotId, { date, method = "manual", memo = "" } = {}) {
      if (!isSpotId(spotId)) return null;
      const visit = {
        visitId: makeRecordId("v", now(), random),
        spotId,
        date: isDate(date) ? date : todayInJapan(new Date(now())),
        method: method === "gps" ? "gps" : "manual",
        memo: cleanText(memo, MEMO_MAX_LENGTH),
        createdAt: now(),
      };
      state.visits.push(visit);
      if (state.visits.length > VISITS_MAX) state.visits = state.visits.slice(-VISITS_MAX);
      return save() ? visit : null;
    },
    updateVisit(visitId, { date, memo } = {}) {
      const visit = state.visits.find((item) => item.visitId === visitId);
      if (!visit) return false;
      if (isDate(date)) visit.date = date;
      if (typeof memo === "string") visit.memo = cleanText(memo, MEMO_MAX_LENGTH);
      return save();
    },
    removeVisit(visitId) {
      const before = state.visits.length;
      state.visits = state.visits.filter((visit) => visit.visitId !== visitId);
      return before !== state.visits.length ? save() : false;
    },

    // ---- 巡礼ルート ----
    // 【v470】プランを持つルートもあるので、写しを返す（画面が中身を書き換えても記録が変わらないように）
    routes: () => [...state.routes].sort((a, b) => b.updatedAt - a.updatedAt).map(copyRoute),
    getRoute: (routeId) => {
      const route = state.routes.find((item) => item.routeId === routeId);
      return route ? copyRoute(route) : null;
    },
    // routeId が無ければ新しく作る。戻り値は保存したルート（保存できなければ null）
    // 【v470】plan：undefined＝今のプランをそのまま残す（今までの画面で名前・順番を直しても、プランナーの条件は消えない。
    //   入っていない場所の滞在などは外す）／null＝プランを外す／オブジェクト＝sanitizePlan で確かめて入れる（使えない形なら外す）
    saveRoute({ routeId = null, name = "", spotIds = [], plan = undefined } = {}) {
      const cleanIds = [...new Set(spotIds.filter(isSpotId))].slice(0, ROUTE_MAX_SPOTS);
      const cleanName = cleanText(name, ROUTE_NAME_MAX_LENGTH).trim() || "巡礼ルート";
      let route = routeId ? state.routes.find((item) => item.routeId === routeId) : null;
      if (route) {
        route.name = cleanName;
        route.spotIds = cleanIds;
        route.updatedAt = now();
      } else {
        if (state.routes.length >= ROUTES_MAX) return null;
        route = { routeId: makeRecordId("r", now(), random), name: cleanName, spotIds: cleanIds, createdAt: now(), updatedAt: now() };
        state.routes.push(route);
      }
      const nextPlan = plan === undefined ? (route.plan ? sanitizePlan(route.plan, { spotIds: cleanIds }) : null) : plan === null ? null : sanitizePlan(plan, { spotIds: cleanIds });
      if (nextPlan) route.plan = nextPlan;
      else delete route.plan;
      return save() ? copyRoute(route) : null;
    },
    deleteRoute(routeId) {
      const before = state.routes.length;
      state.routes = state.routes.filter((route) => route.routeId !== routeId);
      return before !== state.routes.length ? save() : false;
    },

    // バックアップの復元用（巡礼アルバムの担当が使う予定）：今の記録に足す。上書きしない
    mergeFrom(incoming) {
      const result = mergeSeichiStates(state, incoming);
      state = result.state;
      save();
      return { added: result.added, skipped: result.skipped, saved: lastSaveOk };
    },
  };
}
