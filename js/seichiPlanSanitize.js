// 【v470 プランナー】保存するプラン（巡礼ルートの plan 欄）の形を確かめるだけのファイル。
//
// なぜ別のファイルか：
//   js/seichiStore.js（行った・行きたい・ルートの記録）は、聖地のデータ本体や計算の部品を読まずに動く軽いファイル。
//   ここに js/seichiPlanner.js（計算の部品。seichiModel.js などを読む）を読み込ませると、記録を読むだけで重いファイルが
//   いっしょに読まれ、読み込みの輪（A が B を読み、B が A を読む）も起きやすい。そのため、形の確かめだけを
//   何も読み込まないこのファイルに分け、seichiStore.js と seichiPlanner.js の両方から使う（同じ決まりを2か所に書かない）。
//
// 守ること（DESIGN 0・1-2）：
//   ・現在地の座標は保存しない。出発地が「現在地から」でも { type: "here" } だけを残し、緯度・経度は捨てる
//   ・地図の範囲（bounds）も、現在地のまわりを開いた地図のことがあるので、座標は残さない（{ type: "bounds" } だけ）
//   ・知らない項目は捨てる（古い版・壊れた記録でアプリが落ちないように）
export const PLAN_VERSION = 1;
export const PLAN_MODES = ["walking", "transit", "driving"];
export const PLAN_START_TYPES = ["none", "spot", "here"];
export const PLAN_END_TYPES = ["last", "return", "spot"];
export const PLAN_AREA_TYPES = ["zone", "cluster", "prefecture", "city", "near", "here", "bounds", "country"];
// 【v471】プランの「何を優先するか」（js/seichiPlanner.js PLANNER_PRIORITIES の id）。standard は保存しない（今までのプランと同じ）
export const PLAN_PRIORITIES = ["efficient", "relaxed", "oshi", "new", "unvisited"];
// 【v471】ライブ前の「いつ着きたいか」の選び方（doors-30＝開場30分前・start-60＝開演1時間前・custom＝時刻を自分で指定）
export const PLAN_ARRIVAL_PRESETS = ["doors-30", "start-60", "custom"];
export const PLAN_BUDGET_MIN = 10;
export const PLAN_BUDGET_MAX = 24 * 60;
export const PLAN_STAY_MIN = 0; // 会場（ライブ前の最後）は 0 分（着いたら終わり）
export const PLAN_STAY_MAX = 240;
export const PLAN_MARGIN_MAX = 240;
export const PLAN_LIST_MAX = 30; // js/seichiStore.js の ROUTE_MAX_SPOTS と同じ（ルートに入る数）
const NEAR_RADIUS_KM = [1, 2, 5];

const SPOT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LIVE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TEMPLATE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MEMBER_ID = /^[a-z0-9_-]{1,40}$/i;
const SONG_ID = /^[a-z0-9_-]{1,60}$/i;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const COUNTRY = /^[A-Z]{2}$/;
// 都道府県・市区町村の名前（データにある名前と比べるだけ。長すぎる・制御文字のあるものは捨てる）
const PLACE_NAME = /^[^\u0000-\u001f]{1,30}$/;
const FACET_ID = /^[a-z]{1,20}$/;

const isSpotId = (value) => typeof value === "string" && SPOT_ID.test(value);
const intIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function idList(value, test, max = PLAN_LIST_MAX) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => typeof item === "string" && test(item)))].slice(0, max);
}

// 「HH:MM」の時刻か（24時間。ライブ前の到着希望・出発の時刻）
export function isClockText(value) {
  return typeof value === "string" && CLOCK.test(value);
}

// 絞り込みのエリア。座標は「登録済みの場所の id」から毎回求め直すので、保存には id・名前だけを残す
export function sanitizePlanArea(raw) {
  if (!raw || typeof raw !== "object" || !PLAN_AREA_TYPES.includes(raw.type)) return null;
  switch (raw.type) {
    case "zone":
      // 【v471】巡礼のまとまり（js/seichiPlannerZones.js の id）。表に無い id は絞り込みで 0 か所になる（ここでは形だけ確かめる）
      return typeof raw.id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.id) && raw.id.length <= 40 ? { type: "zone", id: raw.id } : null;
    case "cluster":
      return typeof raw.id === "string" && /^area-[a-z0-9-]{1,80}$/.test(raw.id) ? { type: "cluster", id: raw.id } : null;
    case "prefecture":
      return typeof raw.name === "string" && PLACE_NAME.test(raw.name) ? { type: "prefecture", name: raw.name } : null;
    case "city":
      return typeof raw.prefecture === "string" && PLACE_NAME.test(raw.prefecture) && typeof raw.city === "string" && PLACE_NAME.test(raw.city)
        ? { type: "city", prefecture: raw.prefecture, city: raw.city }
        : null;
    case "near":
      return isSpotId(raw.spotId) ? { type: "near", spotId: raw.spotId, radiusKm: NEAR_RADIUS_KM.includes(raw.radiusKm) ? raw.radiusKm : 2 } : null;
    case "country":
      return typeof raw.code === "string" && COUNTRY.test(raw.code) ? { type: "country", code: raw.code } : null;
    case "here":
      // 現在地のまわり：座標は残さない（開き直したら、もう一度［現在地から］を押してもらう）
      return { type: "here", radiusKm: NEAR_RADIUS_KM.includes(raw.radiusKm) ? raw.radiusKm : 2 };
    case "bounds":
      return { type: "bounds" };
    default:
      return null;
  }
}

// 絞り込みの条件（DESIGN 1-1 の conditions）。既定は「推定を入れない（confirmedOnly: true）」
export function sanitizePlanConditions(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  const conditions = {
    area: sanitizePlanArea(value.area),
    kinds: idList(value.kinds, (id) => FACET_ID.test(id), 10),
    sources: idList(value.sources, (id) => FACET_ID.test(id), 10),
    memberIds: idList(value.memberIds, (id) => MEMBER_ID.test(id), 20),
    oshi: value.oshi === true,
    songIds: idList(value.songIds, (id) => SONG_ID.test(id), 20),
    confirmedOnly: value.confirmedOnly !== false,
    unvisitedOnly: value.unvisitedOnly === true,
    wishOnly: value.wishOnly === true,
    recentDays: intIn(value.recentDays, 1, 365) ? value.recentDays : null,
    publicOnly: value.publicOnly === true,
  };
  return conditions;
}

function sanitizeStart(raw) {
  if (!raw || typeof raw !== "object" || !PLAN_START_TYPES.includes(raw.type)) return { type: "none" };
  if (raw.type === "spot") return isSpotId(raw.spotId) ? { type: "spot", spotId: raw.spotId } : { type: "none" };
  return { type: raw.type }; // here：座標は残さない
}

function sanitizeEnd(raw) {
  if (!raw || typeof raw !== "object" || !PLAN_END_TYPES.includes(raw.type)) return { type: "last" };
  if (raw.type === "spot") return isSpotId(raw.spotId) ? { type: "spot", spotId: raw.spotId } : { type: "last" };
  return { type: raw.type };
}

function sanitizeLive(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.liveId !== "string" || !LIVE_ID.test(raw.liveId) || !isSpotId(raw.venueSpotId) || !isClockText(raw.arriveBy)) return null;
  const live = {
    liveId: raw.liveId,
    venueSpotId: raw.venueSpotId,
    arriveBy: raw.arriveBy,
    marginMinutes: intIn(raw.marginMinutes, 0, PLAN_MARGIN_MAX) ? raw.marginMinutes : 60,
  };
  if (isClockText(raw.startAt)) live.startAt = raw.startAt;
  if (typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) live.date = raw.date;
  if (PLAN_ARRIVAL_PRESETS.includes(raw.arrivalPreset)) live.arrivalPreset = raw.arrivalPreset;
  return live;
}

// プランの形を確かめる。使えない値なら null（ルートはプランなしの今までの形で使える）
//   spotIds を渡すと、stays・optionalIds をそのルートに入っている場所だけにする（並べ替え・外したあとに古い値を残さない）
export function sanitizePlan(raw, { spotIds = null } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (raw.v !== PLAN_VERSION) return null;
  const inRoute = Array.isArray(spotIds) ? new Set(spotIds) : null;
  const allowed = (id) => isSpotId(id) && (!inRoute || inRoute.has(id));
  const stays = {};
  if (raw.stays && typeof raw.stays === "object" && !Array.isArray(raw.stays)) {
    Object.entries(raw.stays)
      .filter(([spotId, minutes]) => allowed(spotId) && intIn(minutes, PLAN_STAY_MIN, PLAN_STAY_MAX) && minutes % 5 === 0)
      .slice(0, PLAN_LIST_MAX)
      .forEach(([spotId, minutes]) => {
        stays[spotId] = minutes;
      });
  }
  const plan = {
    v: PLAN_VERSION,
    mode: PLAN_MODES.includes(raw.mode) ? raw.mode : "walking",
    budgetMinutes: intIn(raw.budgetMinutes, PLAN_BUDGET_MIN, PLAN_BUDGET_MAX) ? raw.budgetMinutes : null,
    stays,
    optionalIds: idList(raw.optionalIds, allowed),
    start: sanitizeStart(raw.start),
    end: sanitizeEnd(raw.end),
    conditions: sanitizePlanConditions(raw.conditions),
  };
  if (typeof raw.template === "string" && TEMPLATE_ID.test(raw.template) && raw.template.length <= 40) plan.template = raw.template;
  const live = sanitizeLive(raw.live);
  if (live) plan.live = live;
  if (PLAN_PRIORITIES.includes(raw.priority)) plan.priority = raw.priority;
  return plan;
}
