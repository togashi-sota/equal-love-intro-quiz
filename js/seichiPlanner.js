// 【v470 プランナー】聖地巡礼プランナーの「時間と順番」（DESIGN 1-2・1-3）。画面を持たない純粋な関数だけ（node でテストできる）。
//
// 移動時間について（いちばん大事な決まり。DESIGN 0）：
//   ・移動時間は、端末の中で2点の直線距離（js/seichiSchema.js distanceMeters）から出す「目安」だけ。外の経路サービスは使わない
//     （利用者の位置を第三者に送らないため・無料で規約が確かなため。v470\RESEARCH_API.md の結論）
//   ・電車・バスと車は、乗り換え・渋滞・駐車が分からないので、必ず幅（例「目安 20〜35分」）で出す。徒歩は「目安 約12分（直線 0.8km）」
//   ・回り切れるか確かめられないときは「Google マップで確かめてください」と出し、断定しない（fits の maybe／no）
//   ・正確な道順・時間は Google マップの公式リンク（API キー不要。js/seichiModel.js の googleMaps*）で確かめてもらう
//
// 現在地について：
//   ・現在地の座標は planRoute などの引数 here でだけ受け取る。結果（order・legs・start）にも、保存する plan にも、Google マップの
//     リンクにも入れない（リンクは出発地を書かない＝Google マップ側がその場の現在地を使う）
//
// 巡回順の選び方（v470\core\NOTES.md で比べた結果）：
//   候補を絞った後（数十か所まで）、必ず行く場所を先に並べ（最近傍＋2-opt）、そこへ「点数 ÷ 足される時間」が良い場所から、
//   予算に入る限り「いちばん時間の増えない位置」に差し込む。最後に 2-opt で順番を直し、空いた時間にまた差し込む。
//   点数は今のおすすめと同じ js/seichiPick.js scoreSeichiSpot（確認済み・行きたい・推しメン・まだ行っていない…）
import { distanceMeters } from "./seichiSchema.js";
import { googleMapsPlaceOf, buildGoogleMapsDirectionsUrl, ROUTE_MAX_SPOTS_FOR_ONE_LINK, TRAVEL_MODES } from "./seichiModel.js";
import { scoreSeichiSpot, seichiPickTraitsOf } from "./seichiPick.js";
import { sanitizePlan, isClockText, PLAN_MODES, PLAN_PRIORITIES } from "./seichiPlanSanitize.js";
import { filterPlannerEntries, plannerEligibility, plannerStateSets, newSpotsFeed, PLANNER_HOURS_NOTICE } from "./seichiPlannerFacets.js";

export { sanitizePlan, isClockText };

// ---- 時間の選び方・テンプレート ----
export const PLANNER_TIME_PRESETS = [
  { minutes: 30, label: "30分" },
  { minutes: 60, label: "1時間" },
  { minutes: 120, label: "2時間" },
  { minutes: 180, label: "3時間" },
  { minutes: 240, label: "半日（4時間）" },
  { minutes: 480, label: "1日（8時間）" },
];
export const PLANNER_CUSTOM_MINUTES = { min: 10, max: 24 * 60, step: 10 }; // 「自由」に入れられる範囲

export const PLANNER_MODES = TRAVEL_MODES.filter((mode) => PLAN_MODES.includes(mode.id)).map((mode) => ({ id: mode.id, label: mode.id === "transit" ? "電車・バス＋徒歩" : mode.label }));

// テンプレート（DESIGN 1-3）。conditions は seichiPlannerFacets.js filterPlannerEntries の形
export const PLANNER_TEMPLATES = [
  { id: "short-1h", label: "1時間の短時間巡礼", minutes: 60, mode: "walking", conditions: {} },
  { id: "walk-2h", label: "2時間の街歩き", minutes: 120, mode: "walking", conditions: {} },
  { id: "half-day", label: "半日巡礼", minutes: 240, mode: "transit", conditions: {} },
  { id: "full-day", label: "1日満喫巡礼", minutes: 480, mode: "transit", conditions: {} },
  { id: "oshi", label: "推しメンの聖地", minutes: 240, mode: "transit", conditions: { oshi: true } },
  { id: "mv", label: "MV撮影地", minutes: 240, mode: "transit", conditions: { kinds: ["mv"] } },
  { id: "sns", label: "X・Instagram の聖地", minutes: 240, mode: "transit", conditions: { sources: ["x", "instagram"] } },
  // 最近追加：7日（2026-12-27 とりまとめ役。今のデータは addedOn がすべて 12-03 以降なので、30日だと全件になる）
  { id: "recent", label: "最近追加された聖地", minutes: 240, mode: "transit", conditions: { recentDays: 7 } },
  { id: "live-before", label: "ライブ前の聖地巡礼", minutes: null, mode: "transit", conditions: {}, live: true, marginMinutes: 60 },
];

// ---- 【v471】何を優先するか（本人の依頼 2026-12-28 の 3：A 効率重視／B ゆったり／C 推し活重視／D 新着優先／E 未訪問優先） ----
// 独立したモード（画面）は増やさず、今のプランの作り方（planRoute）に渡す「点数・滞在・余裕・選び方」を変えるだけ。
// 画面では「優先すること」を1つだけ選ぶ（既定は「おすすめ」＝今までと同じ）。絞り込み（くわしい条件の「推しメンの聖地」「行ったことがない場所」
// 「最近追加」）とは違い、合わない場所も時間が余れば入る（「優先」なので、0か所にならない）
export const PLANNER_PRIORITIES = [
  { id: "standard", label: "おすすめ", short: "標準", hint: "行きたい・推しメン・まだ行っていない場所を少しずつ重く見ます" },
  { id: "efficient", label: "効率重視", short: "移動を短く", hint: "移動を短くして、できるだけ多くの聖地を回ります" },
  { id: "relaxed", label: "ゆったり", short: "滞在長め", hint: "写真やカフェの滞在を長め（約1.5倍）にし、時間の余裕を2割とります" },
  { id: "oshi", label: "推しメン優先", hint: "推しメンにゆかりのある聖地を先に選びます" },
  { id: "new", label: "新着優先", short: "最近7日", hint: "最近アプリに登録した聖地を先に選びます" },
  { id: "unvisited", label: "未訪問優先", hint: "まだ行った記録の無い聖地を先に選びます" },
];
export const PLANNER_PRIORITY_IDS = ["standard", ...PLAN_PRIORITIES];
export const PLANNER_PRIORITY_BOOST = 6; // 推しメン・新着の場所に足す点（今の点数の「行きたい +3」より重く。確認済み 3 と合わせて、ほかの場所の約3倍）
export const PLANNER_RELAXED_STAY_RATIO = 1.5;
export const PLANNER_RELAXED_BUFFER = 0.2;
// 新着優先の「新着」：アプリに登録した日が今日から何日以内か（本人の依頼 1：新着の初期表示は 7日）。
// 日付の判定（最初からあった聖地・整理日の扱い）は新着聖地の画面と同じ関数（js/seichiPlannerFacets.js newSpotsFeed）に任せる（ここで別の決まりを作らない）
export const PLANNER_NEW_PRIORITY_DAYS = 7;
export function plannerNewSpotIds(index, { today, days = PLANNER_NEW_PRIORITY_DAYS } = {}) {
  if (!index || typeof today !== "string") return new Set();
  return new Set(newSpotsFeed(index, { today, basis: "added", source: "all", days }).map((item) => item.entry.id));
}

// 優先することから、planRoute に渡すもの（scoreOf・stays・bufferRatio・algorithm）を作る。
//   candidates：候補（entry か { entry }）。stays：利用者が変えた滞在（ゆったりでも、利用者が決めた値はそのまま）
//   戻り値：{ priority, scoreOf, stays, bufferRatio, algorithm, isPreferred(entry)（数える用。standard・efficient・relaxed は null）, missing（"oshi"＝推しメンが決まっていない／"new"＝新着が無い／null） }
export function plannerPriorityOptions(priority = "standard", { candidates = [], index = null, today = null, state = null, oshiIds = [], stays = {}, bufferRatio = 0.1, newSpotIds = null } = {}) {
  const id = PLANNER_PRIORITY_IDS.includes(priority) ? priority : "standard";
  const { wish, visited } = plannerStateSets(state);
  const base = (entry) => defaultPlannerScore(entry, { wish, visited, oshiIds });
  const out = { priority: id, scoreOf: null, stays: { ...(stays ?? {}) }, bufferRatio, algorithm: "insertion", isPreferred: null, missing: null };
  const entries = (Array.isArray(candidates) ? candidates : []).map(entryOf).filter((entry) => entry?.spot);
  if (id === "efficient") {
    // 点数を見ずに「時間がいちばん増えない場所・位置」から差し込む（v470 の比べで、回れる数がいちばん多かった選び方）
    out.algorithm = "cheapest";
  } else if (id === "relaxed") {
    entries.forEach((entry) => {
      if (Number.isInteger(out.stays[entry.id])) return;
      const stay = DEFAULT_STAY_MINUTES(entry);
      out.stays[entry.id] = Math.min(240, Math.max(stay + STAY_STEP_MINUTES, Math.ceil((stay * PLANNER_RELAXED_STAY_RATIO) / STAY_STEP_MINUTES) * STAY_STEP_MINUTES));
    });
    out.bufferRatio = Math.max(Number(bufferRatio) || 0, PLANNER_RELAXED_BUFFER);
  } else if (id === "oshi") {
    const oshi = new Set(oshiIds ?? []);
    if (oshi.size === 0) out.missing = "oshi";
    out.isPreferred = (entry) => [...(entry.memberIds ?? [])].some((memberId) => oshi.has(memberId));
    out.scoreOf = (entry) => base(entry) + (out.isPreferred(entry) ? PLANNER_PRIORITY_BOOST : 0);
  } else if (id === "new") {
    const ids = newSpotIds instanceof Set ? newSpotIds : plannerNewSpotIds(index, { today });
    if (!entries.some((entry) => ids.has(entry.id))) out.missing = "new";
    out.isPreferred = (entry) => ids.has(entry.id);
    out.scoreOf = (entry) => base(entry) + (out.isPreferred(entry) ? PLANNER_PRIORITY_BOOST : 0);
  } else if (id === "unvisited") {
    // 行った場所は点数をいちばん低く（0.2＝差し込みの下限）。時間が余れば入る（行った場所だけのエリアでも0か所にしない）
    out.isPreferred = (entry) => !visited.has(entry.id);
    out.scoreOf = (entry) => (out.isPreferred(entry) ? base(entry) + 2 : 0.2);
  }
  return out;
}

// ---- 【v471】手段ごとの目安の書き方（本人の依頼 4：徒歩・電車・車を分けて考える。時刻表・道路情報を使っていないので断定しない） ----
// 徒歩は「直線距離から出した目安」と分かる書き方を残す（街中ならおおよそ合う。坂・信号で変わる）。
// 電車・バスと車は「時間内に回れそう」と書かない。時刻表・乗り換え・渋滞・駐車場を使っていないことを書き、Google マップへ案内する
export const PLANNER_MODE_NOTES = {
  walking: "徒歩の時間は、直線距離を1.3倍して分速75mで出した目安です。坂・信号・人の多さで変わります。",
  transit: "電車・バスの時間は、時刻表・乗り換え・駅までの歩きを使っていない推定です（待ち時間10〜20分を含めた幅）。実際の時刻と乗り換えは Google マップで確かめてください。",
  driving: "車の時間は、道路の混み具合・駐車場の場所を使っていない推定です（駐車5〜15分を含めた幅）。実際の道と時間は Google マップで確かめてください。",
};
// 回れるかの札（fits：yes／maybe／no）。手段で言い方を変える
export function plannerFitsLabel(fits, mode = "walking") {
  const exact = mode === "walking";
  if (fits === "yes") return { kind: "yes", text: exact ? "徒歩の目安では時間内" : "目安の幅では時間内（時刻表・渋滞は見ていません）" };
  if (fits === "maybe") return { kind: "maybe", text: "遅い方の目安では時間を超えます。Google マップで確かめてください" };
  if (fits === "no") return { kind: "no", text: "目安では時間内に回り切れません" };
  return null;
}

// ---- 滞在の目安 ----
// 写真を撮るだけの場所 10・カフェ／飲食 30・お店 20・観光地 30・コラボ／展示 30・会場 10（DESIGN 1-2）。
// DESIGN に無い種類：テレビ・YouTube・SNS に出た場所はお店のこともあるので 15、施設 20、温泉 60、その他 10
const STAY_BY_CATEGORY = {
  "mv-location": 10,
  "shooting-location": 10,
  "photobook-location": 10,
  "tv-location": 15,
  "youtube-location": 15,
  "sns-place": 15,
  cafe: 30,
  restaurant: 30,
  shop: 20,
  sightseeing: 30,
  onsen: 60,
  facility: 20,
  "collab-shop": 30,
  exhibition: 30,
  "live-venue": 10,
  "event-venue": 10,
  other: 10,
};
export const STAY_STEP_MINUTES = 5;
export function DEFAULT_STAY_MINUTES(entry) {
  const category = (entry?.spot ?? entry)?.category;
  return STAY_BY_CATEGORY[category] ?? 10;
}
// 利用者が変えた滞在（5分きざみ・0〜240分）。変な値なら目安
function stayOf(entry, stays) {
  const value = stays?.[entry.id];
  if (Number.isInteger(value) && value >= 0 && value <= 240 && value % STAY_STEP_MINUTES === 0) return value;
  return DEFAULT_STAY_MINUTES(entry);
}

// ---- 1区間の目安 ----
export const WALK_DETOUR = 1.3; // 道は直線より回り道になる（市街地のおおよそ）
export const WALK_METERS_PER_MINUTE = 75; // 分速 75m（観光で歩く速さ）
export const WALK_SPREAD = 0.15; // 徒歩の幅（±15%）
export const WALK_FAR_METERS = 3000; // 直線でこれを超える区間は「徒歩では遠い」
export const TRANSIT_WALK_BELOW_METERS = 1000; // 電車・バスでも、これより近ければ歩く
export const TRANSIT = { waitLow: 10, waitHigh: 20, detour: 1.3, kmhLow: 25, kmhHigh: 40 };
export const DRIVE = { parkLow: 5, parkHigh: 15, detour: 1.4, kmhLow: 20, kmhHigh: 35 };
export const LONG_DISTANCE_METERS = 30000; // これより遠い区間は、特急・高速道路などで目安が大きく外れる

const kmText = (meters) => (meters < 100000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters / 1000)}km`);

// 分の表示（75 → 「1時間15分」）
export function formatPlanMinutes(minutes) {
  if (!Number.isFinite(minutes)) return "";
  const value = Math.max(0, Math.round(minutes));
  if (value < 60) return `${value}分`;
  const h = Math.floor(value / 60);
  const m = value % 60;
  return m ? `${h}時間${m}分` : `${h}時間`;
}
// 幅の表示（5分きざみに丸める：下は切り捨て・上は切り上げ。幅を細かく見せて正確そうに見せないため）
export function formatPlanRange({ low, high }) {
  const lo = Math.max(0, Math.floor(low / 5) * 5);
  const hi = Math.max(lo + 5, Math.ceil(high / 5) * 5);
  return `${formatPlanMinutes(lo)}〜${formatPlanMinutes(hi)}`;
}

const validPoint = (point) => Boolean(point) && Number.isFinite(point.lat) && Number.isFinite(point.lng);

// 2点の移動の目安。from・to は { lat, lng }（場所 spot でもよい）。座標が無ければ null（目安を作らない）
//   戻り値：{ meters（直線）, minutes: { low, mid, high }, mode（実際に使う手段。電車・バスでも近ければ walking）, walkedInstead,
//            tooFarToWalk, longDistance, label（「目安 …」の文）, estimate: true }
export function estimateLeg(fromPoint, toPoint, mode = "walking") {
  if (!validPoint(fromPoint) || !validPoint(toPoint)) return null;
  const meters = distanceMeters(fromPoint, toPoint);
  const useMode = PLAN_MODES.includes(mode) ? mode : "walking";
  const walk = useMode === "walking" || (useMode === "transit" && meters < TRANSIT_WALK_BELOW_METERS);
  let low;
  let mid;
  let high;
  let label;
  if (walk) {
    mid = (meters * WALK_DETOUR) / WALK_METERS_PER_MINUTE;
    low = mid * (1 - WALK_SPREAD);
    high = mid * (1 + WALK_SPREAD);
    const shown = meters > 0 ? Math.max(1, Math.round(mid)) : 0;
    label = `目安 約${shown}分（${useMode === "transit" ? "徒歩・" : ""}直線 ${kmText(meters)}）`;
  } else if (useMode === "transit") {
    const route = meters * TRANSIT.detour;
    low = TRANSIT.waitLow + route / ((TRANSIT.kmhHigh * 1000) / 60);
    high = TRANSIT.waitHigh + route / ((TRANSIT.kmhLow * 1000) / 60);
    mid = (low + high) / 2;
    label = `目安 ${formatPlanRange({ low, high })}`;
  } else {
    const route = meters * DRIVE.detour;
    low = DRIVE.parkLow + route / ((DRIVE.kmhHigh * 1000) / 60);
    high = DRIVE.parkHigh + route / ((DRIVE.kmhLow * 1000) / 60);
    mid = (low + high) / 2;
    label = `目安 ${formatPlanRange({ low, high })}`;
  }
  const round = (value) => Math.round(value * 10) / 10;
  return {
    meters: Math.round(meters),
    minutes: { low: round(low), mid: round(mid), high: round(high) },
    mode: walk ? "walking" : useMode,
    walkedInstead: walk && useMode === "transit",
    tooFarToWalk: walk && meters > WALK_FAR_METERS,
    longDistance: meters > LONG_DISTANCE_METERS,
    label,
    estimate: true,
  };
}

// ---- 点数 ----
// 今のおすすめと同じ点（js/seichiPick.js）。推しメン・行きたい・行ったは呼ぶ側の端末の記録（ここでは保存しない）
export function defaultPlannerScore(entry, { wish = new Set(), visited = new Set(), oshiIds = [] } = {}) {
  const spot = entry.spot;
  const traits = seichiPickTraitsOf(spot);
  const mvSongIds = (entry.appearances ?? []).filter((item) => item.kind === "mv").flatMap((item) => item.songIds ?? []);
  return scoreSeichiSpot({ spotId: spot.spotId, ...traits, memberIds: [...(entry.memberIds ?? [])], mvSongIds }, { wish, visited, memberIds: oshiIds });
}

// ---- 巡回順の部品（比べるため・テストのために外へ出す） ----
// nodes：点の配列。cost(a, b)：a から b への時間（a・b は nodes の番号。-1 は「固定の出発／終わり」、null は無し）
// path の作り：[first?, ...seq, last?]。cyclic（出発地なしで最初の場所に戻る）は seq の最後から seq[0] へ戻る

function pathCost(seq, ctx) {
  const { cost, first, last, cyclic } = ctx;
  if (seq.length === 0) return first != null && last != null ? cost(first, last) : 0;
  let total = 0;
  if (first != null) total += cost(first, seq[0]);
  for (let i = 0; i < seq.length - 1; i += 1) total += cost(seq[i], seq[i + 1]);
  if (last != null) total += cost(seq[seq.length - 1], last);
  else if (cyclic && seq.length > 1) total += cost(seq[seq.length - 1], seq[0]);
  return total;
}

// 最近傍：出発地から、いちばん近い場所へ順に。出発地が無ければ、全部の場所を出発点として試していちばん短いもの
export function nearestNeighbourOrder(items, ctx) {
  if (items.length <= 1) return items.slice();
  const run = (startItem) => {
    const rest = new Set(items);
    const seq = [];
    let current = ctx.first;
    if (startItem != null) {
      seq.push(startItem);
      rest.delete(startItem);
      current = startItem;
    }
    while (rest.size) {
      let best = null;
      let bestCost = Infinity;
      for (const item of rest) {
        const c = current == null ? 0 : ctx.cost(current, item);
        if (c < bestCost || (c === bestCost && ctx.key(item) < ctx.key(best))) {
          best = item;
          bestCost = c;
        }
      }
      seq.push(best);
      rest.delete(best);
      current = best;
    }
    return seq;
  };
  if (ctx.first != null) return run(null);
  let bestSeq = null;
  let bestCost = Infinity;
  [...items].sort((a, b) => ctx.key(a).localeCompare(ctx.key(b))).forEach((startItem) => {
    const seq = run(startItem);
    const c = pathCost(seq, ctx);
    if (c < bestCost - 1e-9) {
      bestSeq = seq;
      bestCost = c;
    }
  });
  return bestSeq;
}

// 2-opt：区間を逆にして短くなる限り繰り返す（移動時間は行きと帰りで同じなので、逆にしても時間の表は変わらない）
export function twoOptOrder(seq, ctx, maxRounds = 50) {
  let best = seq.slice();
  let bestCost = pathCost(best, ctx);
  for (let round = 0; round < maxRounds; round += 1) {
    let improved = false;
    for (let i = 0; i < best.length - 1; i += 1) {
      for (let j = i + 1; j < best.length; j += 1) {
        const candidate = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
        const c = pathCost(candidate, ctx);
        if (c < bestCost - 1e-9) {
          best = candidate;
          bestCost = c;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return best;
}

// 全通り（8か所以下だけ。テストと比べるため）。それより多いと時間がかかりすぎるので null
export const BRUTE_FORCE_MAX = 8;
export function bruteForceOrder(items, ctx) {
  if (items.length > BRUTE_FORCE_MAX) return null;
  let best = items.slice();
  let bestCost = pathCost(best, ctx);
  const sorted = [...items].sort((a, b) => ctx.key(a).localeCompare(ctx.key(b)));
  const used = new Array(sorted.length).fill(false);
  const current = [];
  const walk = () => {
    if (current.length === sorted.length) {
      const c = pathCost(current, ctx);
      if (c < bestCost - 1e-9) {
        bestCost = c;
        best = current.slice();
      }
      return;
    }
    for (let i = 0; i < sorted.length; i += 1) {
      if (used[i]) continue;
      used[i] = true;
      current.push(sorted[i]);
      walk();
      current.pop();
      used[i] = false;
    }
  };
  walk();
  return best;
}

export function orderCost(seq, ctx) {
  return pathCost(seq, ctx);
}

// 差し込む位置ごとの増える時間（いちばん少ない位置）。cyclic のときは輪の中のどこか
function bestInsertion(seq, item, ctx) {
  const { cost, first, last, cyclic } = ctx;
  const c = (a, b) => (a == null || b == null ? 0 : cost(a, b));
  if (seq.length === 0) return { position: 0, delta: first != null && last != null ? c(first, item) + c(item, last) - c(first, last) : c(first, item) + c(item, last) };
  let best = { position: -1, delta: Infinity };
  const positions = cyclic && first == null && last == null ? seq.length : seq.length + 1;
  for (let p = 0; p < positions; p += 1) {
    let prev;
    let next;
    if (cyclic && first == null && last == null) {
      prev = seq[(p - 1 + seq.length) % seq.length];
      next = seq[p];
      if (seq.length === 1) {
        // 1か所の輪（行って戻る）に足す：A→X→A
        const delta = c(prev, item) + c(item, next) - 0;
        if (delta < best.delta) best = { position: 1, delta };
        continue;
      }
    } else {
      prev = p === 0 ? first : seq[p - 1];
      next = p === seq.length ? last : seq[p];
    }
    const delta = c(prev, item) + c(item, next) - c(prev, next);
    if (delta < best.delta - 1e-9) best = { position: p, delta };
  }
  return best;
}

// 選びながら差し込む（おすすめの選び方）。
//   seq：すでに決まった順（必ず行く場所）。pool：足してもよい場所。valueOf(item)：点数。stayOf(item)：滞在。
//   fitsTotal(total)：その合計（移動＋滞在）が予算に入るか。allow(seq, item, position)：入れてよいか（徒歩で遠すぎる区間を作らないなど）
//   ratio：true＝点数 ÷ 増える時間（おすすめ）、false＝増える時間の少ない順（点数を見ない。比べる用）
export function greedyInsert(seq, pool, ctx, { valueOf, stayOf: stayFn, fitsTotal, allow = () => true, maxCount = Infinity, ratio = true }) {
  const order = seq.slice();
  const rest = pool.filter((item) => !order.includes(item));
  let total = pathCost(order, ctx) + order.reduce((sum, item) => sum + stayFn(item), 0);
  while (order.length < maxCount && rest.length) {
    let best = null;
    for (const item of rest) {
      const ins = bestInsertion(order, item, ctx);
      if (ins.position < 0) continue;
      const delta = ins.delta + stayFn(item);
      if (!fitsTotal(total + delta)) continue;
      if (!allow(order, item, ins.position)) continue;
      const value = ratio ? Math.max(valueOf(item), 0.2) / Math.max(delta, 1) : -delta;
      if (!best || value > best.value + 1e-12 || (Math.abs(value - best.value) <= 1e-12 && ctx.key(item) < ctx.key(best.item))) best = { item, position: ins.position, delta, value };
    }
    if (!best) break;
    order.splice(best.position, 0, best.item);
    rest.splice(rest.indexOf(best.item), 1);
    total += best.delta;
  }
  return order;
}

// ---- 時刻 ----
export function clockToMinutes(text) {
  if (!isClockText(text)) return null;
  const [h, m] = text.split(":").map(Number);
  return h * 60 + m;
}
export function minutesToClock(minutes) {
  if (!Number.isFinite(minutes)) return "";
  const value = Math.round(minutes);
  const day = Math.floor(value / 1440);
  const inDay = ((value % 1440) + 1440) % 1440;
  const text = `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
  return day > 0 ? `翌${text}` : text;
}

// ---- プランを作る ----

const entryOf = (item) => (item && item.entry && item.entry.spot ? item.entry : item);
const isLocatedEntry = (entry) => Boolean(entry?.spot) && entry.spot.precision !== "unknown" && Number.isFinite(entry.spot.lat) && Number.isFinite(entry.spot.lng);
// 必ず行く場所でも入れない理由（利用者が選んでも、行けない・位置の分からない場所は並べない）
const HARD_REASONS = ["no-visit", "closed", "temporarily-closed", "no-coords", "ended"];

export const PLANNER_POOL_LIMIT = 60; // 差し込みを試す候補の数の上限（それより多いときは、まとまりの中心に近い順）
export const PLANNER_MAX_STOPS = 30; // 1つのプランの場所の数（巡礼ルートに入る数 js/seichiStore.js ROUTE_MAX_SPOTS と同じ）

// planRoute の引数：
//   candidates   … 候補（filterPlannerEntries の entries、または索引の entry の配列）
//   mustIds      … 必ず行く場所。optionalIds … 時間があれば行く場所（null＝candidates の全部が「時間があれば」）
//   start        … { type: "none" }（最初の聖地から）｜{ type: "spot", spotId }｜{ type: "here" }（現在地。座標は here で渡す）
//   end          … { type: "last" }｜{ type: "return" }（出発地に戻る）｜{ type: "spot", spotId }
//   here         … { lat, lng }（start が here のときだけ。結果に入れない）
//   mode         … walking｜transit｜driving。budgetMinutes … 使える時間（分。null＝決めない＝全部を並べる）
//   stays        … { spotId: 分 }（利用者が変えた滞在）。bufferRatio … 余裕（既定 0.1＝目安の合計の 1 割）
//   today        … プランの日（YYYY-MM-DD。期間限定の判断）。index … 索引（出発地・終わりの場所・候補に無い id を引く）
//   state・oshiIds … 点数に使う（行きたい・行った・推しメン）。scoreOf(entry) … 点数を変えるとき
//   fitBy        … "mid"（既定：目安の真ん中＋余裕で予算に入れる）｜"high"（遅い方の目安で予算に入れる。ライブ前）
//   startAsStop  … 出発地の場所を最初の訪問先として並べるか（既定 true。巡礼中の組み直しでは false＝今いる場所から出るだけ）
// 戻り値は README（v470\core\READY.md）の形
export function planRoute({
  candidates = [],
  mustIds = [],
  optionalIds = null,
  start = { type: "none" },
  end = { type: "last" },
  here = null,
  mode = "walking",
  budgetMinutes = null,
  stays = {},
  bufferRatio = 0.1,
  today = null,
  index = null,
  state = null,
  oshiIds = [],
  scoreOf = null,
  fitBy = "mid",
  startAsStop = true,
  poolLimit = PLANNER_POOL_LIMIT,
  maxStops = PLANNER_MAX_STOPS,
  algorithm = "insertion",
} = {}) {
  const useMode = PLAN_MODES.includes(mode) ? mode : "walking";
  const budget = Number.isFinite(budgetMinutes) && budgetMinutes > 0 ? budgetMinutes : null;
  const buffer = Number.isFinite(bufferRatio) && bufferRatio >= 0 && bufferRatio < 1 ? bufferRatio : 0.1;
  const warnings = [];
  const dropped = [];
  const warn = (id, text, extra = {}) => {
    if (!warnings.some((item) => item.id === id && item.spotId === extra.spotId && item.fromId === extra.fromId)) warnings.push({ id, text, ...extra });
  };

  // 候補を集める（同じ id は1つ）
  const byId = new Map();
  (Array.isArray(candidates) ? candidates : []).forEach((item) => {
    const entry = entryOf(item);
    if (entry?.id && !byId.has(entry.id)) byId.set(entry.id, entry);
  });
  const lookup = (spotId) => byId.get(spotId) ?? index?.byId?.get(spotId) ?? null;
  const { wish, visited } = plannerStateSets(state);
  const score = (entry) => (typeof scoreOf === "function" ? Number(scoreOf(entry)) || 0 : defaultPlannerScore(entry, { wish, visited, oshiIds }));

  // 出発地・終わり
  const startType = ["none", "spot", "here"].includes(start?.type) ? start.type : "none";
  let endType = ["last", "return", "spot"].includes(end?.type) ? end.type : "last";
  let startEntry = null;
  let startPoint = null;
  if (startType === "spot") {
    startEntry = lookup(start.spotId);
    if (!isLocatedEntry(startEntry)) {
      warn("start-unknown", "出発地の位置が分かりません。最初の聖地から始めます");
      startEntry = null;
    } else startPoint = { lat: startEntry.spot.lat, lng: startEntry.spot.lng };
  } else if (startType === "here") {
    if (validPoint(here)) startPoint = { lat: here.lat, lng: here.lng };
    else warn("here-unknown", "現在地が分からないので、最初の聖地から始めます");
  }
  let endEntry = null;
  if (endType === "spot") {
    endEntry = lookup(end.spotId);
    if (!isLocatedEntry(endEntry)) {
      warn("end-unknown", "終わりの場所の位置が分かりません。最後の聖地で終わります");
      endEntry = null;
      endType = "last";
    }
  }
  // 出発地と同じ場所で終わる＝出発地に戻る（同じ場所を順番に2回入れない）
  if (endEntry && startEntry && endEntry.id === startEntry.id) {
    endEntry = null;
    endType = "return";
  }
  if (endType === "return" && startType === "here" && startPoint) {
    // 現在地へ戻る区間は時間に入れるが、Google マップのリンクには入れられない（座標を URL に書かない）
    warn("return-here", "出発地（現在地）へ戻る道は Google マップで確かめてください");
  }

  // 必ず行く・時間があれば行く
  const fixedIds = new Set([startAsStop && startEntry ? startEntry.id : null, endEntry ? endEntry.id : null].filter(Boolean));
  const mustList = [];
  const hard = (entry) => plannerEligibility(entry, { today, includeEstimated: true, area: entry?.overseas ? { type: "country", code: entry.spot.country } : null }).reasons.filter((reason) => HARD_REASONS.includes(reason.id));
  const requested = new Set();
  [...new Set(Array.isArray(mustIds) ? mustIds : [])].forEach((spotId) => {
    requested.add(spotId);
    if (fixedIds.has(spotId)) return;
    const entry = lookup(spotId);
    const reasons = entry ? hard(entry) : [{ id: "not-found" }];
    if (reasons.length) dropped.push({ spotId, reason: reasons[0].id, must: true });
    else mustList.push(entry);
  });
  let optionalList;
  if (Array.isArray(optionalIds)) {
    optionalList = [];
    [...new Set(optionalIds)].forEach((spotId) => {
      requested.add(spotId);
      if (fixedIds.has(spotId) || mustList.some((entry) => entry.id === spotId)) return;
      const entry = lookup(spotId);
      const reasons = entry ? hard(entry) : [{ id: "not-found" }];
      if (reasons.length) dropped.push({ spotId, reason: reasons[0].id, must: false });
      else optionalList.push(entry);
    });
  } else {
    optionalList = [...byId.values()].filter((entry) => !fixedIds.has(entry.id) && !mustList.includes(entry) && isLocatedEntry(entry) && hard(entry).length === 0);
  }
  if (startEntry && !startAsStop) optionalList = optionalList.filter((entry) => entry.id !== startEntry.id);

  // 候補が多すぎるときは、まとまりの中心（出発地・必ず行く場所の中心・候補の真ん中）に近いものだけ
  if (optionalList.length > poolLimit) {
    const anchor = startPoint ?? (mustList.length ? centroidOf(mustList.map((entry) => entry.spot)) : densestOf(optionalList).spot);
    optionalList = optionalList
      .map((entry) => ({ entry, d: distanceMeters(anchor, entry.spot) }))
      .sort((a, b) => a.d - b.d || a.entry.id.localeCompare(b.entry.id))
      .slice(0, poolLimit)
      .map((row) => row.entry);
  }

  // 点の表（0：出発地 here のとき。場所は 1 から）
  const nodes = [];
  const addNode = (node) => nodes.push(node) - 1;
  const hereNode = startType === "here" && startPoint ? addNode({ id: null, point: startPoint, entry: null, stay: 0 }) : null;
  const nodeOfEntry = new Map();
  const ensureNode = (entry, stayOverride = null) => {
    if (nodeOfEntry.has(entry.id)) return nodeOfEntry.get(entry.id);
    const node = addNode({ id: entry.id, point: { lat: entry.spot.lat, lng: entry.spot.lng }, entry, stay: stayOverride ?? stayOf(entry, stays) });
    nodeOfEntry.set(entry.id, node);
    return node;
  };
  const startNode = startEntry ? ensureNode(startEntry, startAsStop ? null : 0) : hereNode;
  const endNode = endEntry ? ensureNode(endEntry) : null;
  const mustNodes = mustList.map((entry) => ensureNode(entry));
  const poolNodes = optionalList.map((entry) => ensureNode(entry));

  // 時間の表（目安。fitBy が high なら遅い方、それ以外は真ん中）
  const n = nodes.length;
  const pick = fitBy === "high" ? "high" : "mid";
  const legCache = new Map();
  const legOf = (a, b) => {
    const k = a * n + b;
    if (!legCache.has(k)) legCache.set(k, a === b ? null : estimateLeg(nodes[a].point, nodes[b].point, useMode));
    return legCache.get(k);
  };
  const cost = (a, b) => (a === b ? 0 : legOf(Math.min(a, b), Math.max(a, b)).minutes[pick]);

  // 道の作り：first（出発の点）・last（終わりの点）
  const firstFixed = startNode;
  const returnTo = endType === "return" ? startNode : null;
  const lastFixed = endNode ?? returnTo;
  const cyclic = endType === "return" && startNode == null;
  const ctx = {
    cost,
    first: startAsStop || !startEntry ? firstFixed : startNode,
    last: lastFixed,
    cyclic,
    key: (node) => (node == null ? "" : nodes[node].id ?? ""),
  };
  // 出発地の場所・終わりの場所は seq（並べ替える列）に入れない。滞在の時間だけ足す
  const fixedStay = (startEntry && startAsStop ? nodes[startNode].stay : 0) + (endNode != null && endNode !== startNode ? nodes[endNode].stay : 0);
  const stayFn = (node) => nodes[node].stay;
  const valueOf = (node) => score(nodes[node].entry);
  const usable = budget == null ? Infinity : fitBy === "high" ? budget : budget / (1 + buffer);
  const fitsTotal = (total) => total + fixedStay <= usable + 1e-9;
  const maxMiddle = Math.max(0, maxStops - (startEntry && startAsStop ? 1 : 0) - (endNode != null && endNode !== startNode ? 1 : 0));
  // 徒歩では、時間があれば行く場所のために 3km を超える区間を作らない（必ず行く場所の区間は作るが、注意を出す）
  const allow = (seq, item, position) => {
    if (useMode !== "walking") return true;
    const prev = position === 0 ? (ctx.first ?? (cyclic ? seq[seq.length - 1] : null)) : seq[position - 1];
    const next = position === seq.length ? (ctx.last ?? (cyclic ? seq[0] : null)) : seq[position];
    return [prev, next].every((other) => other == null || other === item || legOf(Math.min(other, item), Math.max(other, item)).meters <= WALK_FAR_METERS);
  };

  // 1) 必ず行く場所を並べる（最近傍 → 2-opt）
  let seq = mustNodes.length ? twoOptOrder(nearestNeighbourOrder(mustNodes, ctx), ctx) : [];
  const mustTravel = pathCost(seq, ctx);
  const mustTotal = mustTravel + seq.reduce((sum, node) => sum + stayFn(node), 0);
  const mustOver = budget != null && !fitsTotal(mustTotal);

  // 2) 時間があれば行く場所を差し込む（予算が無いときは全部）
  if (!mustOver && poolNodes.length) {
    if (budget == null && Array.isArray(optionalIds)) {
      // 自分で選んだ場所を全部並べる（時間を決めないとき）
      seq = twoOptOrder(nearestNeighbourOrder([...seq, ...poolNodes].slice(0, maxMiddle), ctx), ctx);
    } else if (algorithm === "nn") {
      seq = selectNearestNeighbour(seq, poolNodes, ctx, { stayFn, fitsTotal, allow, maxCount: maxMiddle });
    } else if (algorithm === "nn2opt") {
      seq = twoOptOrder(selectNearestNeighbour(seq, poolNodes, ctx, { stayFn, fitsTotal, allow, maxCount: maxMiddle }), ctx);
      seq = greedyInsert(seq, poolNodes, ctx, { valueOf, stayOf: stayFn, fitsTotal, allow, maxCount: maxMiddle, ratio: false });
    } else {
      const ratio = algorithm !== "cheapest";
      // 出発地も必ず行く場所も無いときは、候補の真ん中（まわりに場所の多い所）から始める（遠い1か所から始めないため）
      if (seq.length === 0 && ctx.first == null && budget != null) {
        // 候補（60 か所まで）の真ん中＝ほかの場所までの距離の合計がいちばん小さい場所（比べた結果、まとまりの中では
        // 「まわりの数がいちばん多い場所」より多く回れた。NOTES.md）
        const seed = nodeOfEntry.get(medoidOf(poolNodes.map((node) => nodes[node].entry)).id);
        if (fitsTotal(pathCost([seed], ctx) + stayFn(seed)) && allow([], seed, 0)) seq = [seed];
      }
      for (let round = 0; round < 3; round += 1) {
        const before = seq.length;
        seq = greedyInsert(seq, poolNodes, ctx, { valueOf, stayOf: stayFn, fitsTotal, allow, maxCount: maxMiddle, ratio });
        seq = twoOptOrder(seq, ctx);
        if (seq.length === before) break;
      }
    }
  }

  // 3) 結果をまとめる
  const result = buildResult({ seq, nodes, ctx, legOf, startNode, endNode, hereNode, startEntry, startAsStop, endType, cyclic, budget, useMode, warnings, dropped, mustNodes, poolNodes, requested, today });
  result.mustIds = mustList.map((entry) => entry.id);
  result.optionalIds = result.order.filter((id) => !result.mustIds.includes(id) && !(startEntry && id === startEntry.id) && !(endEntry && id === endEntry.id));
  result.start = startType === "spot" && startEntry ? { type: "spot", spotId: startEntry.id } : startType === "here" && startPoint ? { type: "here" } : { type: "none" };
  result.end = endType === "spot" && endEntry ? { type: "spot", spotId: endEntry.id } : { type: endType };
  result.mode = useMode;
  result.stays = Object.fromEntries(result.stops.map((stop) => [stop.spotId, stop.stayMinutes]));
  result.candidateCount = poolNodes.length + mustNodes.length;

  // 必ず行く場所だけで余裕の分を使い切ったら、時間があれば行く場所は足さない（上の 2）。
  // そのうえで真ん中の目安でも時間を超える（fits no）ときだけ「超えます」と、どれを外すと入るかの案を出す
  // （余裕の分だけ超えて目安では入るときは yes／maybe のまま。超えていないのに「超えます」と言わないため）
  if (mustOver && result.fits === "no") {
    warn("must-over", "必ず行く場所だけで時間を超えます（目安）");
    result.dropSuggestions = suggestDrops(mustNodes, ctx, { stayFn, fitsTotal, nodes });
  } else result.dropSuggestions = [];
  // 選んだのに入らなかった場所（時間に入らない・数の上限）
  const inOrder = new Set(result.order);
  poolNodes.forEach((node) => {
    const id = nodes[node].id;
    if (!inOrder.has(id) && requested.has(id)) dropped.push({ spotId: id, reason: seq.length >= maxMiddle ? "max-stops" : "time", must: false });
  });
  result.dropped = dropped;
  result.unusedCount = poolNodes.filter((node) => !inOrder.has(nodes[node].id)).length;
  if (result.order.length === 0 && warnings.every((item) => item.id !== "empty")) warn("empty", "条件に合う聖地がありません");
  result.warnings = warnings;
  return result;
}

// 最近傍で選ぶ（比べる用）：今いる所からいちばん近い場所を、予算に入る限り足していく
function selectNearestNeighbour(seq, pool, ctx, { stayFn, fitsTotal, allow, maxCount }) {
  const order = seq.slice();
  const rest = pool.filter((node) => !order.includes(node));
  let total = pathCost(order, ctx) + order.reduce((sum, node) => sum + stayFn(node), 0);
  while (order.length < maxCount && rest.length) {
    const current = order.length ? order[order.length - 1] : ctx.first;
    let best = null;
    rest.forEach((node) => {
      const before = pathCost(order, ctx);
      const after = pathCost([...order, node], ctx);
      const delta = after - before + stayFn(node);
      if (!fitsTotal(total + delta) || !allow(order, node, order.length)) return;
      const d = current == null ? 0 : ctx.cost(current, node);
      if (!best || d < best.d || (d === best.d && ctx.key(node) < ctx.key(best.node))) best = { node, d, delta };
    });
    if (!best) break;
    order.push(best.node);
    rest.splice(rest.indexOf(best.node), 1);
    total += best.delta;
  }
  return order;
}

function centroidOf(points) {
  const lat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const lng = points.reduce((sum, p) => sum + p.lng, 0) / points.length;
  return { lat, lng };
}
// 始める場所の選び方（全国から選ぶときに、遠く離れた1か所や、地図の真ん中の何も無い所から始めないため）。
// 数百か所の組を測るので、ここでは軽い近似の距離（正距円筒図法。数 km なら誤差はわずか）を使う
const approxMeters = (a, b) => {
  const x = ((b.lng - a.lng) * Math.PI) / 180 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const y = ((b.lat - a.lat) * Math.PI) / 180;
  return 6371000 * Math.sqrt(x * x + y * y);
};
export const PLANNER_DENSITY_RADIUS_METERS = 1500;
// 候補の真ん中（ほかの場所までの距離の合計がいちばん小さい場所。同じなら id の順）。60 か所までの候補に使う
function medoidOf(entries) {
  let best = null;
  [...entries]
    .sort((a, b) => a.id.localeCompare(b.id))
    .forEach((entry) => {
      let sum = 0;
      entries.forEach((other) => {
        sum += approxMeters(entry.spot, other.spot);
      });
      if (!best || sum < best.sum - 1e-6) best = { entry, sum };
    });
  return best?.entry ?? null;
}
// 候補が多いとき（全国など）の中心：まわり 1.5km に場所がいちばん多い場所
function densestOf(entries) {
  if (!entries.length) return null;
  // 緯度の順に並べ、緯度の差だけで半径より離れた組は測らない（全国 500 か所でも数ミリ秒で終わるように）
  const sorted = [...entries].sort((a, b) => a.spot.lat - b.spot.lat || a.id.localeCompare(b.id));
  const counts = new Array(sorted.length).fill(1);
  const latLimit = PLANNER_DENSITY_RADIUS_METERS / 111000;
  for (let x = 0; x < sorted.length; x += 1) {
    for (let y = x + 1; y < sorted.length; y += 1) {
      if (sorted[y].spot.lat - sorted[x].spot.lat > latLimit) break;
      if (approxMeters(sorted[x].spot, sorted[y].spot) <= PLANNER_DENSITY_RADIUS_METERS) {
        counts[x] += 1;
        counts[y] += 1;
      }
    }
  }
  const top = Math.max(...counts);
  // 同じ数の場所が並んだら、ほかの場所までの距離の合計が小さい方（多すぎるときは id の順で 40 か所まで比べる）
  const ties = sorted.filter((_, k) => counts[k] === top).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 40);
  if (ties.length === 1) return ties[0];
  let best = null;
  ties.forEach((entry) => {
    let sum = 0;
    entries.forEach((other) => {
      sum += approxMeters(entry.spot, other.spot);
    });
    if (!best || sum < best.sum - 1e-6) best = { entry, sum };
  });
  return best.entry;
}
// 必ず行く場所が時間を超えたとき：どれを1つ外すと入るか（外したあとの目安の短い順）
function suggestDrops(mustNodes, ctx, { stayFn, fitsTotal, nodes }) {
  const rows = [];
  mustNodes.forEach((node) => {
    const rest = mustNodes.filter((other) => other !== node);
    const seq = rest.length ? twoOptOrder(nearestNeighbourOrder(rest, ctx), ctx) : [];
    const total = pathCost(seq, ctx) + seq.reduce((sum, item) => sum + stayFn(item), 0);
    if (fitsTotal(total)) rows.push({ spotId: nodes[node].id, totalMid: Math.round(total) });
  });
  return rows.sort((a, b) => a.totalMid - b.totalMid || a.spotId.localeCompare(b.spotId));
}

function buildResult({ seq, nodes, ctx, legOf, startNode, endNode, hereNode, startEntry, startAsStop, endType, cyclic, budget, useMode, warnings, mustNodes, today }) {
  const warn = (id, text, extra = {}) => {
    if (!warnings.some((item) => item.id === id && item.spotId === extra.spotId && item.fromId === extra.fromId)) warnings.push({ id, text, ...extra });
  };
  // 訪れる順（出発地の場所・終わりの場所を含む）
  const stopNodes = [];
  if (startEntry && startAsStop) stopNodes.push(startNode);
  stopNodes.push(...seq);
  if (endNode != null && endNode !== stopNodes[stopNodes.length - 1] && !(endNode === startNode && startAsStop && stopNodes.length === 1)) stopNodes.push(endNode);
  // 区間：出発の点（現在地・組み直しの今いる場所）→ 1か所目 → … → 最後 →（戻る）
  const pathNodes = [];
  if (hereNode != null) pathNodes.push(hereNode);
  else if (startEntry && !startAsStop) pathNodes.push(startNode);
  pathNodes.push(...stopNodes);
  if (endType === "return") {
    const back = hereNode ?? (startEntry ? startNode : stopNodes[0]);
    if (back != null && pathNodes.length > 1 && pathNodes[pathNodes.length - 1] !== back) pathNodes.push(back);
  }
  const legs = [];
  const legAt = []; // pathNodes の i 番目 → i+1 番目の区間（同じ点どうしは null）
  for (let i = 0; i < pathNodes.length - 1; i += 1) {
    const a = pathNodes[i];
    const b = pathNodes[i + 1];
    const leg = a === b ? null : legOf(Math.min(a, b), Math.max(a, b));
    legAt.push(leg);
    if (!leg) continue;
    legs.push({
      fromId: nodes[a].id, // null＝現在地（座標は入れない）
      toId: nodes[b].id,
      fromHere: a === hereNode,
      toHere: b === hereNode,
      meters: leg.meters,
      minutes: { ...leg.minutes },
      mode: leg.mode,
      walkedInstead: leg.walkedInstead,
      tooFarToWalk: leg.tooFarToWalk,
      longDistance: leg.longDistance,
      label: leg.label,
    });
    if (leg.tooFarToWalk && useMode === "walking") warn("walk-far", `直線 ${kmText(leg.meters)} の区間があります。徒歩では遠いので、電車・バスも考えてください`, { fromId: nodes[a].id, toId: nodes[b].id });
    if (leg.longDistance) warn("long-distance", "遠い区間の目安は大きく外れることがあります。Google マップで確かめてください", { fromId: nodes[a].id, toId: nodes[b].id });
  }
  const mustSet = new Set(mustNodes);
  const stops = [];
  // 到着の目安（出発から何分後か）。訪れる場所は pathNodes の offset 番目から
  const offset = stopNodes.length && pathNodes[0] === stopNodes[0] ? 0 : 1;
  let elapsed = { low: 0, mid: 0, high: 0 };
  stopNodes.forEach((node, i) => {
    const pathIndex = i + offset;
    const leg = pathIndex > 0 ? legAt[pathIndex - 1] : null;
    if (leg) elapsed = { low: elapsed.low + leg.minutes.low, mid: elapsed.mid + leg.minutes.mid, high: elapsed.high + leg.minutes.high };
    const entry = nodes[node].entry;
    const judged = plannerEligibility(entry, { today, includeEstimated: true, area: entry.overseas ? { type: "country", code: entry.spot.country } : null });
    const stay = nodes[node].stay;
    stops.push({
      spotId: entry.id,
      stayMinutes: stay,
      defaultStayMinutes: DEFAULT_STAY_MINUTES(entry),
      must: mustSet.has(node),
      fixed: node === startNode && startAsStop && i === 0 ? "start" : node === endNode && i === stopNodes.length - 1 ? "end" : null,
      arriveAfter: { low: Math.round(elapsed.low), mid: Math.round(elapsed.mid), high: Math.round(elapsed.high) },
      notes: judged.notes,
    });
    elapsed = { low: elapsed.low + stay, mid: elapsed.mid + stay, high: elapsed.high + stay };
  });
  const travel = legs.reduce((sum, leg) => ({ low: sum.low + leg.minutes.low, mid: sum.mid + leg.minutes.mid, high: sum.high + leg.minutes.high }), { low: 0, mid: 0, high: 0 });
  const stay = stops.reduce((sum, stop) => sum + stop.stayMinutes, 0);
  const round = (value) => Math.round(value);
  const totals = {
    travel: { low: round(travel.low), mid: round(travel.mid), high: round(travel.high) },
    stay,
    total: { low: round(travel.low + stay), mid: round(travel.mid + stay), high: round(travel.high + stay) },
    meters: legs.reduce((sum, leg) => sum + leg.meters, 0),
  };
  let fits = "none"; // 時間を決めていない
  if (stops.length === 0) fits = "empty"; // 並べる場所が無い
  else if (budget != null) fits = totals.total.high <= budget ? "yes" : totals.total.mid <= budget ? "maybe" : "no";
  if (fits === "maybe" || fits === "no") warn("check-maps", "時間内に回れるかは Google マップで確かめてください");
  if (stops.length) warn("estimate", "移動時間は直線距離からの目安です。実際の道順・時間は Google マップで確かめてください");
  if (stops.length) warn("hours", PLANNER_HOURS_NOTICE);
  return {
    order: stops.map((stop) => stop.spotId),
    stops,
    legs,
    totals,
    budgetMinutes: budget,
    fits,
  };
}

// ---- 巡礼中の組み直し ----
// previous：planRoute の結果か、保存したルート（{ spotIds, plan }）。doneIds：行った・skippedIds：今回は飛ばす
// remainingMinutes：残りの時間。here：［現在地から］を押したときの座標（保存しない）。currentSpotId：今いる聖地（無ければ最後に行った場所）
export function replanFromHere({ previous, doneIds = [], skippedIds = [], remainingMinutes = null, here = null, currentSpotId = null, candidates = null, index = null, today = null, state = null, oshiIds = [], scoreOf = null, stays = null } = {}) {
  const plan = previous?.plan ? sanitizePlan(previous.plan) : null;
  const order = Array.isArray(previous?.order) ? previous.order : Array.isArray(previous?.spotIds) ? previous.spotIds : [];
  const optional = new Set(Array.isArray(previous?.optionalIds) ? previous.optionalIds : plan?.optionalIds ?? []);
  const mode = previous?.mode ?? plan?.mode ?? "walking";
  const prevStart = previous?.start ?? plan?.start ?? { type: "none" };
  const prevEnd = previous?.end ?? plan?.end ?? { type: "last" };
  const finished = new Set([...doneIds, ...skippedIds]);
  const remaining = order.filter((id) => !finished.has(id));
  // 終わり方：最初に戻るなら、元の出発の場所（現在地から出たときは戻れないので最後で終わる）
  let end = prevEnd;
  if (prevEnd.type === "return") {
    if (prevStart.type === "spot") end = { type: "spot", spotId: prevStart.spotId };
    else if (prevStart.type === "none" && order.length) end = { type: "spot", spotId: order[0] };
    else end = { type: "last" };
  }
  if (end.type === "spot" && finished.has(end.spotId) && end.spotId !== prevStart.spotId) end = { type: "last" };
  const endId = end.type === "spot" ? end.spotId : null;
  const lastDone = [...order].reverse().find((id) => doneIds.includes(id)) ?? null;
  const current = currentSpotId ?? lastDone;
  let start = { type: "none" };
  if (validPoint(here)) start = { type: "here" };
  else if (current) start = { type: "spot", spotId: current };
  const mustIds = remaining.filter((id) => !optional.has(id) && id !== endId);
  const optionalIds = remaining.filter((id) => optional.has(id) && id !== endId);
  const pool = candidates ?? remaining.map((id) => index?.byId?.get(id)).filter(Boolean);
  return planRoute({
    candidates: pool,
    mustIds,
    optionalIds: candidates ? null : optionalIds,
    start,
    end,
    here,
    mode,
    budgetMinutes: remainingMinutes,
    stays: stays ?? previous?.stays ?? plan?.stays ?? {},
    today,
    index,
    state,
    oshiIds,
    scoreOf,
    startAsStop: false,
  });
}

// ---- ライブ前 ----
// 選べる公演：LIVE_EVENTS（index.livesById）の announced（発表済み）で、会場が登場の liveId で聖地（座標あり・訪問をおすすめしない場所でない）に
// つながり、今日以後の日がある公演だけ。日程・会場が決まっていない公演は出さない（推測しない）。
// 開場・開演の時刻は項目として持っていないので、到着したい時刻は利用者が決める（公式の注意書き episodeNote は文としてそのまま返す）
export function listLiveBeforeOptions(index, { today } = {}) {
  if (!index?.livesById || typeof today !== "string") return [];
  const venueByLive = new Map();
  index.entries.forEach((entry) => {
    if (!entry.located) return;
    entry.appearances.forEach((item) => {
      if (!item.liveId) return;
      const list = venueByLive.get(item.liveId) ?? [];
      if (!list.includes(entry)) list.push(entry);
      venueByLive.set(item.liveId, list);
    });
  });
  const options = [];
  [...index.livesById.values()].forEach((live) => {
    if (!live || live.status !== "announced") return;
    const venues = (venueByLive.get(live.id) ?? []).filter((entry) => plannerEligibility(entry, { today, includeEstimated: false }).reasons.every((reason) => !HARD_REASONS.includes(reason.id)));
    if (venues.length === 0) return;
    const dates = liveDatesOf(live).filter((date) => date >= today);
    if (dates.length === 0) return;
    // 会場らしい場所を先に（ライブ会場の分類）、同じなら id の順
    venues.sort((a, b) => Number(b.spot.category === "live-venue") - Number(a.spot.category === "live-venue") || a.id.localeCompare(b.id));
    options.push({
      liveId: live.id,
      title: live.title,
      dates,
      venueSpotId: venues[0].id,
      venueName: venues[0].spot.name,
      venueSpotIds: venues.map((entry) => entry.id),
      note: typeof live.episodeNote === "string" && live.episodeNote ? live.episodeNote : null,
      // 【v471】開場・開演の時刻（公式の案内の文に、はっきり1つずつ書かれているときだけ。読み取れなければ null＝推測しない）
      times: liveTimesFromNote(live.episodeNote, { days: liveDatesOf(live).length }),
      sourceUrls: Array.isArray(live.sourceUrls) ? live.sourceUrls.slice() : [],
    });
  });
  return options.sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.liveId.localeCompare(b.liveId));
}

// 公演の日（startDate〜endDate。7日まで。会場の date も足す）
function liveDatesOf(live) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const dates = new Set();
  if (day.test(live.startDate ?? "")) {
    const endText = day.test(live.endDate ?? "") && live.endDate >= live.startDate ? live.endDate : live.startDate;
    const [y, m, d] = live.startDate.split("-").map(Number);
    for (let i = 0; i < 7; i += 1) {
      const text = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
      if (text > endText) break;
      dates.add(text);
    }
  }
  (Array.isArray(live.venues) ? live.venues : []).forEach((venue) => {
    if (day.test(venue?.date ?? "")) dates.add(venue.date);
  });
  return [...dates].sort();
}

// ---- 【v471】ライブ前の「いつ着きたいか」（本人の依頼 2026-12-28 の 5） ----
// 開場・開演の時刻は、公演の公式の案内の文（LIVE_EVENTS の episodeNote。公式サイトで確かめて書いた文）に
// 「開場16:00／開演18:00」のように、はっきり1つずつ書かれているときだけ読む。
//   ・2つ以上の時刻がある（日ごとに違う・昼夜2回）・「予定」「変更」の言葉がある → 読まない（どちらか分からないので推測しない）
//   ・何日もある公演は「2日間とも」「両日」「各日」「全日」のように全部の日で同じと書いてあるときだけ使う
//   戻り値：{ doorsOpen: "HH:MM"｜null, start: "HH:MM"｜null }（どちらも読めなければ null）
const DOORS_PATTERN = /開場\s*(\d{1,2})[:：](\d{2})/g;
const START_PATTERN = /開演\s*(\d{1,2})[:：](\d{2})/g;
export function liveTimesFromNote(note, { days = 1 } = {}) {
  if (typeof note !== "string" || !note) return null;
  const text = note.normalize("NFKC");
  if (/予定|変更|未定|調整中|昼公演|夜公演|1部|2部|第1部|第2部/.test(text)) return null;
  if (days > 1 && !/(\d|二|三)日間とも|両日|各日|全日|全公演/.test(text)) return null;
  const read = (pattern) => {
    const found = [...text.matchAll(pattern)];
    if (found.length !== 1) return null;
    const h = Number(found[0][1]);
    const m = Number(found[0][2]);
    return h <= 23 && m <= 59 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : null;
  };
  const doorsOpen = read(DOORS_PATTERN);
  const start = read(START_PATTERN);
  if (!doorsOpen && !start) return null;
  // 開場が開演より後になっている文は読み違いなので使わない
  if (doorsOpen && start && clockToMinutes(doorsOpen) >= clockToMinutes(start)) return null;
  return { doorsOpen, start };
}
// 到着の選び方：［開場30分前］［開演1時間前］［時刻を指定］。開場・開演が分からない公演では、その選び方を出さない（推測しない）
export const LIVE_ARRIVAL_PRESETS = [
  { id: "doors-30", label: "開場30分前", basis: "doorsOpen", minutesBefore: 30 },
  { id: "start-60", label: "開演1時間前", basis: "start", minutesBefore: 60 },
  { id: "custom", label: "時刻を指定", basis: null, minutesBefore: 0 },
];
// 戻り値：[{ id, label, arriveBy（「HH:MM」。custom は null）, basisText（「開場 16:00」など） }]（使えるものだけ。custom は必ず入る）
export function liveArrivalChoices(times) {
  return LIVE_ARRIVAL_PRESETS.filter((preset) => preset.basis === null || Boolean(times?.[preset.basis])).map((preset) => {
    if (preset.basis === null) return { id: preset.id, label: preset.label, arriveBy: null, basisText: null };
    const base = clockToMinutes(times[preset.basis]);
    return { id: preset.id, label: preset.label, arriveBy: minutesToClock(base - preset.minutesBefore), basisText: `${preset.basis === "doorsOpen" ? "開場" : "開演"} ${times[preset.basis]}` };
  });
}
// ライブ前の決まりの文（推定の移動時間だけなので、間に合うことは保証しない。実際の経路を確かめる案内を残す）
export const LIVE_BEFORE_NOTICE = "会場に着く時刻は、直線距離から出した推定です。間に合うことを保証するものではありません。出発の前に、Google マップで会場までの実際の経路と時刻を確かめてください。";
export const LIVE_TIMES_UNKNOWN_NOTICE = "この公演の開場・開演の時刻はアプリに登録がありません（推測しません）。公式の案内で確かめて、着きたい時刻を入れてください。";

// ライブ前のプラン：最後を会場に固定し、使える時間＝到着希望 − 出発 − 余裕。
// 会場への到着は、遅い方の目安（high）でも「到着希望 − 余裕」までに着くように選ぶ（ぎりぎりにしない。本人の依頼 5）
//   引数：{ index, liveId, venueSpotId?, date?（公演の日。無ければ今日以後の最初の日）, arriveBy「HH:MM」, startAt「HH:MM」, marginMinutes=60,
//           mode, start, here, conditions（絞り込み。area が無ければ会場の周辺）, candidates?, mustIds, optionalIds, stays, state, oshiIds, today }
//   戻り値：planRoute の結果＋ live: { liveId, title, date, venueSpotId, venueName, arriveBy, startAt, marginMinutes, note, sourceUrls }＋
//           arrival: { mid, high, latest }（会場に着く時刻の目安「HH:MM」と、着いていたい一番遅い時刻）。使えないときは { error }
export const LIVE_BEFORE_RADIUS_KM = { walking: 2, transit: 5, driving: 5 };
export function planBeforeLive({ index, liveId, venueSpotId = null, date = null, arriveBy, startAt, marginMinutes = 60, mode = "transit", start = { type: "none" }, here = null, conditions = {}, candidates = null, mustIds = [], optionalIds = null, stays = {}, state = null, oshiIds = [], scoreOf = null, today, areas = null, arrivalPreset = null, algorithm = "insertion" } = {}) {
  const option = listLiveBeforeOptions(index, { today }).find((item) => item.liveId === liveId);
  if (!option) return { error: "no-live" };
  // 【v471】［開場30分前］［開演1時間前］：公式の案内から読めた時刻だけで決める（読めない公演では使えない＝推測しない）
  if (arrivalPreset && arrivalPreset !== "custom") {
    const choice = liveArrivalChoices(option.times).find((item) => item.id === arrivalPreset);
    if (!choice) return { error: "no-times" };
    arriveBy = choice.arriveBy;
  }
  const venueId = venueSpotId && option.venueSpotIds.includes(venueSpotId) ? venueSpotId : option.venueSpotId;
  const liveDate = date && option.dates.includes(date) ? date : option.dates[0];
  const arrive = clockToMinutes(arriveBy);
  const depart = clockToMinutes(startAt);
  if (arrive == null || depart == null) return { error: "bad-time" };
  const margin = Number.isInteger(marginMinutes) && marginMinutes >= 0 && marginMinutes <= 240 ? marginMinutes : 60;
  if (arrive <= depart) return { error: "time-order" };
  const budget = arrive - depart - margin;
  const useMode = PLAN_MODES.includes(mode) ? mode : "transit";
  let pool = candidates;
  if (!pool) {
    const area = conditions?.area ?? { type: "near", spotId: venueId, radiusKm: LIVE_BEFORE_RADIUS_KM[useMode] };
    pool = filterPlannerEntries(index, { ...conditions, area }, { today: liveDate, state, oshiIds, areas }).entries;
  }
  pool = pool.filter((item) => entryOf(item)?.id !== venueId);
  const result = planRoute({
    candidates: pool,
    mustIds,
    optionalIds,
    start,
    end: { type: "spot", spotId: venueId },
    here,
    mode: useMode,
    budgetMinutes: Math.max(budget, 1),
    stays: { ...stays, [venueId]: 0 },
    today: liveDate,
    index,
    state,
    oshiIds,
    scoreOf,
    fitBy: "high",
    algorithm,
  });
  const venueStop = result.stops.find((stop) => stop.spotId === venueId);
  const latest = arrive - margin;
  result.live = { liveId: option.liveId, title: option.title, date: liveDate, venueSpotId: venueId, venueName: index.byId.get(venueId)?.spot.name ?? option.venueName, arriveBy, startAt, marginMinutes: margin, note: option.note, times: option.times, arrivalPreset: arrivalPreset ?? "custom", sourceUrls: option.sourceUrls };
  result.arrival = venueStop ? { mid: minutesToClock(depart + venueStop.arriveAfter.mid), high: minutesToClock(depart + venueStop.arriveAfter.high), latest: minutesToClock(latest), onTime: depart + venueStop.arriveAfter.high <= latest } : null;
  if (budget <= 0 || (result.arrival && !result.arrival.onTime)) {
    result.fits = "no";
    if (!result.warnings.some((item) => item.id === "no-time")) result.warnings.push({ id: "no-time", text: "到着したい時刻までに、余裕を持って会場へ着けない目安です。出発を早めるか、余裕の時間を見直してください" });
  }
  if (start?.type === "none") result.warnings.push({ id: "start-not-counted", text: "出発地から1か所目までの移動は時間に入っていません" });
  result.warnings.push({ id: "live-not-guaranteed", text: LIVE_BEFORE_NOTICE });
  return result;
}

// ---- Google マップのリンク ----
// order：訪れる順の場所（spot か entry）。start：{ type }（spot なら order[0] が出発の場所＝origin に書く。here・none は origin を書かない＝
//   Google マップ側がその場の現在地を使う。アプリは現在地を URL に入れない）。end：{ type: "return" } なら最初の場所へ戻る区間を足す
//   （出発が here のときは戻り先を書けないので足さず、returnToHere: true）
// 戻り値：{ mode, perLeg（電車・バスは区間ごと）, routeUrls（まとめた経路。経由地はスマホで3か所までなので、長いときは分ける）, legs: [{ fromId, toId, url }], returnToHere }
export const MAPS_MAX_WAYPOINTS = ROUTE_MAX_SPOTS_FOR_ONE_LINK - 2; // 3
export function buildPlanMapsLinks(order, mode = "walking", start = { type: "none" }, end = { type: "last" }) {
  const travelMode = PLAN_MODES.includes(mode) ? mode : "walking";
  const spots = (Array.isArray(order) ? order : []).map((item) => item?.spot ?? item).filter(Boolean);
  const places = spots.map(googleMapsPlaceOf);
  const result = { mode: travelMode, perLeg: travelMode === "transit", routeUrls: [], legs: [], returnToHere: false };
  if (spots.length === 0) return result;
  const withOrigin = start?.type === "spot";
  const list = spots.slice();
  if (end?.type === "return") {
    if (start?.type === "here") result.returnToHere = true;
    else if (list.length > 1) list.push(list[0]);
  }
  const listPlaces = list.map(googleMapsPlaceOf);
  const base = `https://www.google.com/maps/dir/?api=1`;
  const enc = encodeURIComponent;
  // 区間ごと：出発地を書かないときの最初の区間は「1か所目への行き方」（現在地から）
  if (!withOrigin) result.legs.push({ fromId: null, toId: spots[0].spotId, url: buildGoogleMapsDirectionsUrl(spots[0], travelMode) });
  for (let i = 0; i < list.length - 1; i += 1) {
    const from = listPlaces[i];
    const to = listPlaces[i + 1];
    result.legs.push({ fromId: list[i].spotId, toId: list[i + 1].spotId, url: from && to ? `${base}&origin=${enc(from)}&destination=${enc(to)}&travelmode=${travelMode}` : null });
  }
  // まとめた経路（電車・バスは経由地が使えないので作らない）
  if (travelMode !== "transit" && listPlaces.every(Boolean)) {
    let i = 0;
    let first = true;
    while (i < listPlaces.length) {
      if (first && !withOrigin) {
        // 出発地なし：目的地＋経由地 3 か所まで
        const chunk = listPlaces.slice(0, MAPS_MAX_WAYPOINTS + 1);
        const destination = chunk[chunk.length - 1];
        let url = `${base}&destination=${enc(destination)}&travelmode=${travelMode}`;
        if (chunk.length > 1) url += `&waypoints=${chunk.slice(0, -1).map(enc).join("%7C")}`;
        result.routeUrls.push(url);
        i = chunk.length - 1;
      } else {
        const chunk = listPlaces.slice(i, i + ROUTE_MAX_SPOTS_FOR_ONE_LINK);
        if (chunk.length < 2) break;
        let url = `${base}&origin=${enc(chunk[0])}&destination=${enc(chunk[chunk.length - 1])}&travelmode=${travelMode}`;
        if (chunk.length > 2) url += `&waypoints=${chunk.slice(1, -1).map(enc).join("%7C")}`;
        result.routeUrls.push(url);
        i += chunk.length - 1;
      }
      first = false;
      if (i >= listPlaces.length - 1) break;
    }
  }
  return result;
}

// ---- 保存するプランの形 ----
// planRoute の結果と、画面で選んだ条件から、巡礼ルートの plan 欄（sanitizePlan の形）を作る。現在地の座標は入れない
export function planToSaved(result, { budgetMinutes = null, conditions = {}, template = null, live = null, priority = null } = {}) {
  return sanitizePlan(
    {
      v: 1,
      mode: result?.mode,
      budgetMinutes: budgetMinutes ?? result?.budgetMinutes ?? null,
      stays: result?.stays ?? {},
      optionalIds: result?.optionalIds ?? [],
      start: result?.start,
      end: result?.end,
      conditions,
      template,
      live: live ?? (result?.live ? { liveId: result.live.liveId, venueSpotId: result.live.venueSpotId, arriveBy: result.live.arriveBy, startAt: result.live.startAt, marginMinutes: result.live.marginMinutes, date: result.live.date, arrivalPreset: result.live.arrivalPreset } : null),
      priority,
    },
    { spotIds: result?.order ?? null },
  );
}
