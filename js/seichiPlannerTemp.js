// 【v470 係A・仮】聖地巡礼プランナーの中身（係B＋C が js/seichiPlanner.js・js/seichiPlannerFacets.js で作る）の仮の版。
// 画面（js/seichiPlannerScreen.js）を契約（C:\EqualLove-ai-lab\v470\DESIGN.md の 1 章）どおりに作るためだけに置く。
// 係B＋C の枝（feature/v470-planner-core）を merge したら、このファイルは消して本物を読む（公開しない）。
import { distanceMeters } from "./seichiModel.js";
import { scoreSeichiSpot } from "./seichiPick.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";

export const PLANNER_KIND_FACETS = [
  { id: "mv", label: "MV撮影地" },
  { id: "youtube", label: "YouTubeロケ地" },
  { id: "visited", label: "メンバーが訪れた" },
  { id: "live", label: "ライブ会場" },
  { id: "event", label: "イベント会場" },
  { id: "media", label: "テレビ・雑誌・写真集" },
  { id: "collab", label: "期間限定コラボ" },
  { id: "exhibition", label: "展示" },
];
export const PLANNER_SOURCE_FACETS = [
  { id: "x", label: "X" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "official", label: "公式サイト" },
  { id: "media", label: "テレビ・雑誌" },
  { id: "other", label: "その他" },
];

const urlsOf = (entry) => [
  ...(entry.spot.sources ?? []).map((s) => s.url),
  ...entry.appearances.flatMap((a) => [a.url, ...(a.sources ?? []).map((s) => s.url), a.post?.url, ...(a.posts ?? []).map((p) => p.url)]),
].filter(Boolean);

export function kindFacetsOf(entry) {
  const kinds = entry.kinds ?? new Set();
  const c = entry.spot.category;
  const out = [];
  if (kinds.has("mv") || c === "mv-location") out.push("mv");
  if (kinds.has("youtube") || c === "youtube-location") out.push("youtube");
  if (entry.spot.confirmScope === "visited" || kinds.has("sns") || entry.appearances.some((a) => a.evidenceKind === "member-post")) out.push("visited");
  if (kinds.has("live") || c === "live-venue") out.push("live");
  if (kinds.has("event") || c === "event-venue") out.push("event");
  if (["tv", "radio", "drama", "magazine", "photobook", "ad"].some((k) => kinds.has(k)) || c === "tv-location" || c === "photobook-location") out.push("media");
  if (kinds.has("collab") || c === "collab-shop") out.push("collab");
  if (kinds.has("exhibition") || c === "exhibition") out.push("exhibition");
  return out;
}

export function sourceFacetsOf(entry) {
  const urls = urlsOf(entry);
  const out = [];
  if (urls.some((u) => /\/\/(?:www\.)?(?:x|twitter)\.com\//.test(u)) || entry.platforms?.has("x")) out.push("x");
  if (urls.some((u) => /instagram\.com\//.test(u)) || entry.platforms?.has("instagram")) out.push("instagram");
  if (urls.some((u) => /youtube\.com|youtu\.be/.test(u)) || entry.kinds?.has("youtube")) out.push("youtube");
  if (urls.some((u) => /equal-love\.jp/.test(u)) || (entry.spot.sources ?? []).some((s) => s.kind === "official" || s.kind === "member")) out.push("official");
  if ((entry.spot.sources ?? []).some((s) => ["tv", "magazine", "press"].includes(s.kind)) || entry.kinds?.has("tv") || entry.kinds?.has("magazine")) out.push("media");
  if (out.length === 0) out.push("other");
  return out;
}

const HOURS_WORDS = /営業|定休|休館|開館|予約/;
export function plannerEligibility(entry, { today, includeEstimated = false, area = null } = {}) {
  const spot = entry.spot;
  const reasons = [];
  const notes = [];
  if (spot.visit === "no-visit") reasons.push("no-visit");
  if (spot.closed || ["closed", "demolished", "moved"].includes(spot.facilityState)) reasons.push("closed");
  if (!entry.located) reasons.push("no-location");
  if (entry.overseas && !(area?.type === "country" && area.value === entry.country)) reasons.push("overseas");
  const limited = entry.appearances.filter((a) => a.endDate);
  if (limited.length > 0 && limited.length === entry.appearances.length && limited.every((a) => a.endDate < today)) reasons.push("ended");
  if (spot.status === "fan-probable") {
    if (!includeEstimated) reasons.push("estimated");
    notes.push({ id: "estimated", label: "推定" });
  }
  if (spot.visit === "outside-only") notes.push({ id: "outside-only", label: "外から見るだけ" });
  if (spot.visitCondition === "reservation") notes.push({ id: "reservation", label: "予約制" });
  const future = limited.filter((a) => a.endDate >= today).sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  if (future) {
    if (future.date && future.date > today) notes.push({ id: "from", label: `${md(future.date)}から`, date: future.date });
    notes.push({ id: "until", label: `${md(future.endDate)}まで`, date: future.endDate });
  }
  const hours = (spot.cautions ?? []).filter((text) => HOURS_WORDS.test(text));
  if (hours.length) notes.push({ id: "hours", label: "営業時間の注意", texts: hours });
  return { ok: reasons.length === 0, reasons, notes };
}
const md = (date) => `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;

function inArea(entry, area, clusters) {
  if (!area || area.type === "all") return true;
  const point = { lat: entry.spot.lat, lng: entry.spot.lng };
  if (area.type === "prefecture") return entry.spot.prefecture === area.value;
  if (area.type === "city") return entry.spot.prefecture === area.prefecture && entry.spot.city === area.city;
  if (area.type === "cluster") {
    const c = clusters?.find((item) => item.id === area.id);
    return c ? distanceMeters(c.center, point) <= c.radiusKm * 1000 : false;
  }
  if (area.type === "spot" || area.type === "here") {
    const center = area.type === "here" ? { lat: area.lat, lng: area.lng } : area.center;
    return center ? distanceMeters(center, point) <= (area.radiusKm ?? 2) * 1000 : false;
  }
  return true;
}

export function filterPlannerEntries(index, conditions = {}, { today, state = {}, oshiIds = [], clusters = null } = {}) {
  const c = conditions;
  const wish = new Set(state.wish ?? []);
  const visited = new Set(state.visited ?? []);
  return index.entries.filter((entry) => {
    const el = plannerEligibility(entry, { today, includeEstimated: c.confirmedOnly === false, area: c.area });
    if (!el.ok) return false;
    if (!inArea(entry, c.area, clusters)) return false;
    if (c.kinds?.length && !kindFacetsOf(entry).some((k) => c.kinds.includes(k))) return false;
    if (c.sources?.length && !sourceFacetsOf(entry).some((k) => c.sources.includes(k))) return false;
    const members = [...(c.memberIds ?? []), ...(c.oshi ? oshiIds : [])];
    if (members.length && ![...entry.memberIds].some((id) => members.includes(id))) return false;
    if (c.songIds?.length && ![...entry.songIds].some((id) => c.songIds.includes(id))) return false;
    if (c.unvisitedOnly && visited.has(entry.id)) return false;
    if (c.wishOnly && !wish.has(entry.id)) return false;
    if (c.recentDays && !(entry.latestAddedOn && daysBetween(entry.latestAddedOn, today) <= c.recentDays)) return false;
    return true;
  });
}
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export function buildPlannerAreas(index, { today } = {}) {
  const pool = index.entries.filter((e) => plannerEligibility(e, { today }).ok);
  const left = new Set(pool.map((e) => e.id));
  const clusters = [];
  for (let guard = 0; guard < 30; guard += 1) {
    let best = null;
    pool.forEach((e) => {
      if (!left.has(e.id)) return;
      const near = pool.filter((o) => left.has(o.id) && distanceMeters(e.spot, o.spot) <= 1500);
      if (!best || near.length > best.near.length) best = { e, near };
    });
    if (!best || best.near.length < 6) break;
    best.near.forEach((o) => left.delete(o.id));
    clusters.push({ id: `c-${best.e.id}`, label: `${best.e.spot.city ?? best.e.spot.prefecture}（${best.e.spot.name}のあたり）`, center: { lat: best.e.spot.lat, lng: best.e.spot.lng }, radiusKm: 1.5, count: best.near.length, prefecture: best.e.spot.prefecture });
  }
  const pc = new Map();
  const cc = new Map();
  pool.forEach((e) => {
    pc.set(e.spot.prefecture, (pc.get(e.spot.prefecture) ?? 0) + 1);
    const key = `${e.spot.prefecture}\u0000${e.spot.city}`;
    if (e.spot.city) cc.set(key, (cc.get(key) ?? 0) + 1);
  });
  return {
    clusters,
    prefectures: [...pc].filter(([p]) => p).map(([prefecture, count]) => ({ prefecture, count })).sort((a, b) => b.count - a.count),
    cities: [...cc].map(([key, count]) => ({ prefecture: key.split("\u0000")[0], city: key.split("\u0000")[1], count })).sort((a, b) => b.count - a.count),
  };
}

export function newSpotsFeed(index, { today, basis = "added", source = "all", days = 30 } = {}) {
  const items = [];
  index.entries.forEach((entry) => {
    if (!sourceMatchesFeed(entry, source)) return;
    if (basis === "added") {
      const date = entry.latestAddedOn;
      if (date && daysBetween(date, today) <= days && daysBetween(date, today) >= 0) items.push({ entry, date, basis });
    } else {
      const dates = entry.appearances.flatMap((a) => [a.post, ...(a.posts ?? [])]).filter((p) => p?.postedAt).map((p) => p.postedAt.slice(0, 10));
      const date = dates.sort().at(-1);
      if (date && daysBetween(date, today) <= days && daysBetween(date, today) >= 0) items.push({ entry, date, basis });
    }
  });
  return items.sort((a, b) => b.date.localeCompare(a.date));
}
function sourceMatchesFeed(entry, source) {
  if (source === "all") return true;
  if (source === "mv") return kindFacetsOf(entry).includes("mv");
  const s = sourceFacetsOf(entry);
  if (source === "other") return !s.some((k) => ["x", "instagram", "youtube"].includes(k)) && !kindFacetsOf(entry).includes("mv");
  return s.includes(source);
}

// ---- 時間と順番 ----
export const PLANNER_TIME_PRESETS = [30, 60, 120, 180, 240, 480];
export function DEFAULT_STAY_MINUTES(entry) {
  const c = entry.spot.category;
  if (["cafe", "restaurant", "sightseeing", "collab-shop", "exhibition"].includes(c)) return 30;
  if (c === "shop") return 20;
  return 10;
}

export function estimateLeg(from, to, mode = "walking") {
  const meters = Math.round(distanceMeters(from, to));
  const walk = (meters * 1.3) / 75;
  let minutes;
  if (mode === "walking" || (mode === "transit" && meters < 1000)) minutes = { low: Math.round(walk * 0.85), mid: Math.round(walk), high: Math.round(walk * 1.15) };
  else if (mode === "transit") minutes = { low: Math.round(10 + (meters * 1.3) / 1000 / 40 * 60), mid: Math.round(15 + (meters * 1.3) / 1000 / 32 * 60), high: Math.round(20 + (meters * 1.3) / 1000 / 25 * 60) };
  else minutes = { low: Math.round(5 + (meters * 1.4) / 1000 / 35 * 60), mid: Math.round(10 + (meters * 1.4) / 1000 / 27 * 60), high: Math.round(15 + (meters * 1.4) / 1000 / 20 * 60) };
  return { meters, minutes, label: "目安", tooFarToWalk: mode === "walking" && meters > 3000 };
}

const pointOf = (entry) => ({ lat: entry.spot.lat, lng: entry.spot.lng });

function evaluate(order, byId, { start, end, mode, stays }) {
  const legs = [];
  const pts = order.map((id) => ({ id, p: pointOf(byId.get(id)) }));
  const startPt = start?.type === "here" && Number.isFinite(start.lat) ? { id: null, p: { lat: start.lat, lng: start.lng } } : start?.type === "spot" && byId.get(start.spotId) ? { id: start.spotId, p: pointOf(byId.get(start.spotId)) } : null;
  const seq = startPt ? [startPt, ...pts] : [...pts];
  if (end?.type === "return" && seq.length > 1) seq.push(seq[0]);
  else if (end?.type === "spot" && byId.get(end.spotId) && order.at(-1) !== end.spotId) seq.push({ id: end.spotId, p: pointOf(byId.get(end.spotId)) });
  for (let i = 0; i < seq.length - 1; i += 1) legs.push({ fromId: seq[i].id, toId: seq[i + 1].id, ...estimateLeg(seq[i].p, seq[i + 1].p, mode) });
  const travel = legs.reduce((s, l) => ({ low: s.low + l.minutes.low, mid: s.mid + l.minutes.mid, high: s.high + l.minutes.high }), { low: 0, mid: 0, high: 0 });
  const stay = order.reduce((s, id) => s + (stays[id] ?? DEFAULT_STAY_MINUTES(byId.get(id))), 0);
  return { legs, totals: { travel, stay, total: { low: travel.low + stay, mid: travel.mid + stay, high: travel.high + stay } } };
}

function orderNearest(ids, byId, startPoint) {
  const left = [...ids];
  const out = [];
  let cur = startPoint ?? (left.length ? pointOf(byId.get(left[0])) : null);
  while (left.length) {
    let bi = 0;
    left.forEach((id, i) => {
      if (distanceMeters(cur, pointOf(byId.get(id))) < distanceMeters(cur, pointOf(byId.get(left[bi])))) bi = i;
    });
    const [id] = left.splice(bi, 1);
    out.push(id);
    cur = pointOf(byId.get(id));
  }
  return out;
}

export function planRoute({ candidates = [], mustIds = [], optionalIds = [], start = { type: "none" }, end = { type: "last" }, mode = "walking", budgetMinutes = 120, stays = {}, bufferRatio = 0.1, scoreOf = null } = {}) {
  const byId = new Map(candidates.map((e) => [e.id, e]));
  const limit = budgetMinutes * (1 - bufferRatio);
  const startPoint = start?.type === "here" && Number.isFinite(start.lat) ? { lat: start.lat, lng: start.lng } : start?.type === "spot" && byId.get(start.spotId) ? pointOf(byId.get(start.spotId)) : null;
  let chosen = mustIds.filter((id) => byId.has(id));
  const optional = (optionalIds.length ? optionalIds : candidates.map((e) => e.id)).filter((id) => byId.has(id) && !chosen.includes(id));
  const score = (id) => (scoreOf ? scoreOf(byId.get(id)) : scoreSeichiSpot({ spotId: id, status: byId.get(id).spot.status === "confirmed" ? "confirmed" : "fan", visit: byId.get(id).spot.visit === "ok" ? "ok" : "outside" }));
  const ctx = { start, end, mode, stays };
  const dropped = [];
  const warnings = [];
  let order = orderNearest(chosen, byId, startPoint);
  const mustOnly = evaluate(order, byId, ctx);
  if (chosen.length && mustOnly.totals.total.mid > limit) {
    warnings.push("must-over");
  } else {
    const pool = [...optional].sort((a, b) => score(b) - score(a)).slice(0, 40);
    for (const id of pool) {
      const tryOrder = orderNearest([...order, id], byId, startPoint);
      if (evaluate(tryOrder, byId, ctx).totals.total.mid <= limit) order = tryOrder;
      else if (optionalIds.includes(id)) dropped.push({ spotId: id, reason: "time" });
    }
  }
  const result = evaluate(order, byId, ctx);
  if (result.legs.some((l) => l.tooFarToWalk)) warnings.push("too-far-walk");
  const fits = result.totals.total.high <= budgetMinutes ? "yes" : result.totals.total.mid <= budgetMinutes ? "maybe" : "no";
  return { order, ...result, fits, dropped, warnings };
}

export function planBeforeLive({ venueSpotId, arriveBy, startAt, marginMinutes = 60, candidates = [], ...rest }) {
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const budget = Math.max(0, toMin(arriveBy) - toMin(startAt) - marginMinutes);
  const venue = candidates.find((e) => e.id === venueSpotId);
  return planRoute({ ...rest, candidates: venue ? candidates : candidates, budgetMinutes: budget, end: { type: "spot", spotId: venueSpotId }, mustIds: [] });
}

export function replanFromHere({ plan, doneIds = [], skippedIds = [], remainingMinutes, candidates, ...rest }) {
  const left = plan.order.filter((id) => !doneIds.includes(id) && !skippedIds.includes(id));
  return planRoute({ ...rest, candidates, mustIds: [], optionalIds: left, budgetMinutes: remainingMinutes });
}

export function sanitizePlan(raw) {
  if (!raw || typeof raw !== "object" || raw.v !== 1) return null;
  const mode = ["walking", "transit", "driving"].includes(raw.mode) ? raw.mode : "walking";
  const stays = {};
  Object.entries(raw.stays ?? {}).forEach(([id, m]) => {
    if (/^[a-z0-9-]+$/.test(id) && Number.isFinite(m) && m >= 0 && m <= 600) stays[id] = Math.round(m / 5) * 5;
  });
  const clean = (p) => (p && ["none", "spot", "here", "last", "return"].includes(p.type) ? { type: p.type, ...(p.type === "spot" && typeof p.spotId === "string" ? { spotId: p.spotId } : {}) } : { type: "none" });
  return { v: 1, mode, budgetMinutes: Number.isFinite(raw.budgetMinutes) ? raw.budgetMinutes : 120, stays, optionalIds: (raw.optionalIds ?? []).filter((id) => typeof id === "string"), start: clean(raw.start), end: clean(raw.end), conditions: raw.conditions && typeof raw.conditions === "object" ? { ...raw.conditions, area: raw.conditions.area?.type === "here" ? null : raw.conditions.area } : {}, ...(raw.template ? { template: String(raw.template) } : {}), ...(raw.live ? { live: raw.live } : {}) };
}

export const PLANNER_TEMPLATES = [
  { id: "short1h", label: "1時間で巡る", minutes: 60, mode: "walking", conditions: {} },
  { id: "walk2h", label: "2時間の街歩き", minutes: 120, mode: "walking", conditions: {} },
  { id: "half", label: "半日", minutes: 240, mode: "transit", conditions: {} },
  { id: "day", label: "1日満喫", minutes: 480, mode: "transit", conditions: {} },
  { id: "oshi", label: "推しメンの聖地", minutes: 240, mode: "transit", conditions: { oshi: true } },
  { id: "mv", label: "MV撮影地", minutes: 240, mode: "transit", conditions: { kinds: ["mv"] } },
  { id: "sns", label: "X・Instagram", minutes: 240, mode: "transit", conditions: { sources: ["x", "instagram"] } },
  { id: "recent", label: "最近追加", minutes: 240, mode: "transit", conditions: { recentDays: 30 } },
  { id: "live", label: "ライブ前", minutes: 180, mode: "transit", conditions: {}, live: true },
];

// ライブ前で選べる公演：発表済みで、会場が liveId で座標のある聖地につながるものだけ
export function plannerLiveOptions(index, { today } = {}) {
  return LIVE_EVENTS.filter((live) => live.status === "announced" && live.endDate >= today)
    .map((live) => {
      const venue = index.entries.find((e) => e.located && e.appearances.some((a) => a.liveId === live.id));
      return venue ? { liveId: live.id, title: live.title, date: live.startDate, venueSpotId: venue.id, venueName: venue.spot.name, note: live.episodeNote ?? null } : null;
    })
    .filter(Boolean);
}
