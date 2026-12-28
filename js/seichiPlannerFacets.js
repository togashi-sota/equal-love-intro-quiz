// 【v470 プランナー】聖地巡礼プランナーの「絞り込みの見方」（DESIGN 1-1）。画面を持たない純粋な関数だけ（node でテストできる）。
//
// 受け取るのは今の索引（js/seichiModel.js buildSeichiIndex の entries：{ spot, appearances, memberIds, songIds, … }）。
// データを別の形で持ち直さない（同じデータを二重に持たない。DESIGN 0）。
//
// 決まり：
//   ・「種類」（MV撮影地・ライブ会場など＝その場所で何があったか）と「情報源」（X・Instagram・公式など＝どこで知ったか）は別の軸。
//     1か所が両方の軸のいくつにも入る（例：MV撮影地で、メンバーの Instagram にも出た場所は mv と instagram の両方）
//   ・プランに入れない場所（訪問をおすすめしない・閉店・座標なし・海外・期間が終わった期間限定の場所）は理由つきで外す
//   ・推定（ファン調査による推定）は既定では入れない。「推定も含める」で入れたら札（notes）で分かるようにする
//   ・営業時間・定休日のデータは無いので、時刻を作らない。注意書き（cautions）に営業・休館・予約などの言葉があれば、その文をそのまま出す
//   ・エリアの候補は聖地のデータから作る（手で入れた駅の座標は使わない。聖地がほとんど無い地域をおすすめしない）
import { distanceMeters, postsOfAppearance, isFilmingAppearance, PREFECTURES } from "./seichiSchema.js";
import { isOverseasSpot } from "./seichiOverseas.js";
import { seichiNewsOfEntry, SEICHI_NEWS_DEFAULT_DAYS, SEICHI_NEWS_DATE_KINDS } from "./seichiNews.js";
import { PLANNER_ZONES, PLANNER_ZONE_BY_ID, PLANNER_ZONE_MIN_SPOTS } from "./seichiPlannerZones.js";

// ---- 種類（その場所で何があったか） ----
export const PLANNER_KIND_FACETS = [
  { id: "mv", label: "MV撮影地" },
  { id: "youtube", label: "YouTubeロケ地" },
  { id: "visited", label: "メンバーが訪れた場所" },
  { id: "live", label: "ライブ会場" },
  { id: "event", label: "イベント会場" },
  { id: "media", label: "テレビ・雑誌・写真集" },
  { id: "collab", label: "期間限定コラボ" },
  { id: "exhibition", label: "展示" },
];
const MEDIA_KINDS = ["tv", "radio", "drama", "magazine", "photobook", "ad"];

// ---- 情報源（どこで知ったか） ----
export const PLANNER_SOURCE_FACETS = [
  { id: "x", label: "X" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "official", label: "公式サイト" },
  { id: "media", label: "テレビ・雑誌" },
  { id: "other", label: "その他" },
];

const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    return "";
  }
};
const isXHost = (host) => host === "x.com" || host === "twitter.com" || host.endsWith(".x.com") || host.endsWith(".twitter.com");
const isInstagramHost = (host) => host === "instagram.com" || host.endsWith(".instagram.com");
const isYoutubeHost = (host) => host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com");
const isOfficialHost = (host) => host === "equal-love.jp" || host.endsWith(".equal-love.jp");

// 種類・情報源は場所ごとに1回だけ求めて覚えておく（URL を読み解くのは重く、絞り込みのたびに 586 か所ぶん繰り返さないため）。
// 索引の entry が作り直されれば（新しい聖地が足されたとき）覚えたものも使われなくなる（WeakMap）
const kindCache = new WeakMap();
const sourceCache = new WeakMap();

// その場所の種類（配列。PLANNER_KIND_FACETS の id。並びは PLANNER_KIND_FACETS の順）
export function kindFacetsOf(entry) {
  if (entry && typeof entry === "object" && kindCache.has(entry)) return kindCache.get(entry).slice();
  const ids = computeKindFacets(entry);
  if (entry && typeof entry === "object") kindCache.set(entry, ids);
  return ids.slice();
}

function computeKindFacets(entry) {
  const spot = entry?.spot ?? {};
  const items = Array.isArray(entry?.appearances) ? entry.appearances : [];
  const kinds = new Set();
  const scopes = new Set([spot.confirmScope, ...(Array.isArray(spot.secondaryScopes) ? spot.secondaryScopes : [])]);
  // MV：撮影協力だけ・取材だけの登場は撮影地に数えない（今の「MV・写真集の撮影地」と同じ考え方）
  if (spot.category === "mv-location" || items.some((item) => item.kind === "mv" && isFilmingAppearance(item))) kinds.add("mv");
  if (spot.category === "youtube-location" || items.some((item) => item.kind === "youtube")) kinds.add("youtube");
  // メンバーが訪れた場所：公式の記録で訪問を確かめた場所・本人の投稿が根拠・本人の SNS の登場（コラボの店を「訪れた」と言わないため、種類の kind だけでは決めない）
  if (scopes.has("visited") || items.some((item) => item.evidenceKind === "member-post" || item.kind === "sns")) kinds.add("visited");
  if (spot.category === "live-venue" || items.some((item) => item.kind === "live")) kinds.add("live");
  if (spot.category === "event-venue" || items.some((item) => item.kind === "event")) kinds.add("event");
  if (["tv-location", "photobook-location"].includes(spot.category) || items.some((item) => MEDIA_KINDS.includes(item.kind))) kinds.add("media");
  if (spot.category === "collab-shop" || items.some((item) => item.kind === "collab")) kinds.add("collab");
  if (spot.category === "exhibition" || items.some((item) => item.kind === "exhibition")) kinds.add("exhibition");
  return PLANNER_KIND_FACETS.map((facet) => facet.id).filter((id) => kinds.has(id));
}

// その場所の情報源（配列。PLANNER_SOURCE_FACETS の id）。場所の出典・登場の URL と出典・投稿（post／posts）を全部見る。
//   other は「上の5つのどれにも入らない場所」（施設の公式・ブログ・TikTok・ファンの調べだけ など）。
//   どれかに入る場所を other にも入れると、ほとんどの場所が other になって絞り込みの意味がなくなるため
export function sourceFacetsOf(entry) {
  if (entry && typeof entry === "object" && sourceCache.has(entry)) return sourceCache.get(entry).slice();
  const ids = computeSourceFacets(entry);
  if (entry && typeof entry === "object") sourceCache.set(entry, ids);
  return ids.slice();
}

function computeSourceFacets(entry) {
  const spot = entry?.spot ?? {};
  const items = Array.isArray(entry?.appearances) ? entry.appearances : [];
  const found = new Set();
  const lookUrl = (url) => {
    const host = hostOf(url);
    if (!host) return;
    if (isXHost(host)) found.add("x");
    else if (isInstagramHost(host)) found.add("instagram");
    else if (isYoutubeHost(host)) found.add("youtube");
    else if (isOfficialHost(host)) found.add("official");
  };
  const lookSource = (source) => {
    if (!source || typeof source !== "object") return;
    lookUrl(source.url);
    if (source.kind === "official" || source.kind === "member") found.add("official");
    if (source.kind === "tv" || source.kind === "magazine" || source.kind === "press") found.add("media");
    if (source.kind === "fan-x") found.add("x");
    if (source.kind === "fan-instagram") found.add("instagram");
    if (source.kind === "fan-youtube") found.add("youtube");
  };
  (Array.isArray(spot.sources) ? spot.sources : []).forEach(lookSource);
  items.forEach((item) => {
    lookUrl(item.url);
    (Array.isArray(item.sources) ? item.sources : []).forEach(lookSource);
    postsOfAppearance(item).forEach((post) => {
      if (post.platform === "x" || post.platform === "instagram" || post.platform === "youtube") found.add(post.platform);
      lookUrl(post.url);
    });
    if (item.kind === "youtube") found.add("youtube");
    if (item.kind === "tv" || item.kind === "magazine") found.add("media");
  });
  const ids = PLANNER_SOURCE_FACETS.map((facet) => facet.id).filter((id) => id !== "other" && found.has(id));
  return ids.length ? ids : ["other"];
}

// ---- プランに入れてよいか ----

// 理由・札の言葉（画面にそのまま出せる短い言葉）
export const PLANNER_REASON_LABELS = {
  "no-visit": "訪問をおすすめしない場所",
  closed: "閉店・閉館・移転",
  "temporarily-closed": "休館中",
  "no-coords": "位置が分からない",
  overseas: "海外の場所",
  ended: "期間が終わった",
  estimated: "推定の場所",
};
export const PLANNER_NOTE_LABELS = {
  estimated: "推定",
  "outside-only": "外から見るだけ",
  reservation: "予約制",
  "limited-until": "期間限定",
  "limited-from": "これから開催",
  "limited-ended": "期間が終わった登場あり",
  hours: "営業時間などの注意",
};
// 営業時間・定休日のデータは無い（どの場所にも出す決まりの文。DESIGN 0）
export const PLANNER_HOURS_NOTICE = "営業時間はアプリに登録がありません。行く前にお店・施設の公式で確かめてください";
// 注意書きのうち、詳細にそのまま出す文の言葉（推測で時刻を作らない。文を写すだけ）
const HOURS_WORDS = /営業|定休|休館|開館|閉館時間|予約|休業|入場時間|受付時間/;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const shortDate = (text) => `${Number(text.slice(5, 7))}月${Number(text.slice(8, 10))}日`;

// 期間限定の登場（endDate のある登場）の今の状態。today は日本時間の YYYY-MM-DD（プランの日。ライブ前ならライブの日）
function limitedStatesOf(entry, today) {
  return (Array.isArray(entry?.appearances) ? entry.appearances : [])
    .filter((item) => typeof item.endDate === "string" && DAY.test(item.endDate) && typeof item.date === "string" && DAY.test(item.date))
    .map((item) => ({ item, state: today > item.endDate ? "ended" : today < item.date ? "upcoming" : "ongoing" }));
}

// area：海外の場所は、エリアにその国を選んだときだけ入れる（{ type: "country", code }）
export function plannerEligibility(entry, { today, includeEstimated = false, area = null } = {}) {
  const reasons = [];
  const notes = [];
  const spot = entry?.spot;
  if (!spot) return { ok: false, reasons: [{ id: "no-coords", label: PLANNER_REASON_LABELS["no-coords"] }], notes };
  const reason = (id) => reasons.push({ id, label: PLANNER_REASON_LABELS[id] });
  const note = (id, extra = {}) => notes.push({ id, label: PLANNER_NOTE_LABELS[id], ...extra });
  if (spot.visit === "no-visit") reason("no-visit");
  const facility = spot.facilityState?.status;
  if (spot.closed || facility === "closed" || facility === "demolished" || facility === "moved") reason("closed");
  // 休館中（改修など）も入れない：行っても入れないため。再開の日が今日より前なら入れる（データの直しが遅れているとき）
  else if (facility === "temporarily-closed" && !(typeof spot.facilityState.reopen === "string" && DAY.test(spot.facilityState.reopen) && spot.facilityState.reopen <= today)) reason("temporarily-closed");
  if (spot.precision === "unknown" || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) reason("no-coords");
  if (isOverseasSpot(spot) && !(area?.type === "country" && area.code === spot.country)) reason("overseas");
  if (spot.status === "fan-probable") {
    if (includeEstimated) note("estimated");
    else reason("estimated");
  }
  // 期間限定：登場がすべて期間限定で、すべて終わっていたら入れない。1つでも終わっていない・期間のない登場があれば入れる
  const todayText = typeof today === "string" && DAY.test(today) ? today : null;
  if (todayText) {
    const limited = limitedStatesOf(entry, todayText);
    const all = Array.isArray(entry.appearances) ? entry.appearances.length : 0;
    if (limited.length > 0 && limited.length === all && limited.every((row) => row.state === "ended")) reason("ended");
    else {
      limited.forEach(({ item, state }) => {
        if (state === "ongoing") note("limited-until", { text: `${shortDate(item.endDate)}まで`, appearanceId: item.appearanceId, endDate: item.endDate });
        else if (state === "upcoming") note("limited-from", { text: `${shortDate(item.date)}から${shortDate(item.endDate)}まで`, appearanceId: item.appearanceId, date: item.date, endDate: item.endDate });
        else note("limited-ended", { text: `${shortDate(item.endDate)}で終了`, appearanceId: item.appearanceId, endDate: item.endDate });
      });
    }
  }
  if (spot.visit === "outside-only") note("outside-only");
  if (spot.visitCondition === "reservation") note("reservation");
  (Array.isArray(spot.cautions) ? spot.cautions : []).filter((text) => typeof text === "string" && HOURS_WORDS.test(text)).forEach((text) => note("hours", { text }));
  return { ok: reasons.length === 0, reasons, notes };
}

// ---- エリア ----
// area の形：
//   null                                  … どこでも（国内）
//   { type: "zone", id }                  … 【v471】おすすめエリア（巡礼のまとまり。js/seichiPlannerZones.js の id。登録済みの聖地を中心にした円の重なり）
//   { type: "cluster", id }               … v470 のおすすめエリア（buildPlannerAreas の id。中心と半径はそこから求める。保存したプラン・質問AI のために残す）
//   { type: "prefecture", name }          … 都道府県
//   { type: "city", prefecture, city }    … 市区町村
//   { type: "near", spotId, radiusKm }    … 登録済みの場所の周辺（1／2／5km）
//   { type: "here", lat, lng, radiusKm }  … 現在地の周辺（座標はこの呼び出しの間だけ。保存しない）
//   { type: "bounds", south, west, north, east } … 地図の範囲内
//   { type: "country", code }             … 海外の国
export const PLANNER_AREA_RADIUS_METERS = 1500;
export const PLANNER_AREA_MIN_SPOTS = 6;
// 名前に使いやすい場所（観光地・会場・施設は目印になりやすいので、お店・飲食店より先に）
export const PLANNER_AREA_NAME_RADIUS_METERS = 600; // 呼び名の代表を選ぶ範囲（中心から）
export const PLANNER_AREA_LANDMARK_CATEGORIES = ["sightseeing", "live-venue", "event-venue", "facility"];
const LANDMARK_CATEGORIES = PLANNER_AREA_LANDMARK_CATEGORIES;

// エリアの中心と半径（m）。中心が決まらないエリア（都道府県など）は null
export function areaCircleOf(area, index, areas = null) {
  if (!area) return null;
  if (area.type === "cluster") {
    const found = (areas ?? buildPlannerAreas(index)).clusters.find((item) => item.id === area.id);
    return found ? { center: found.center, radiusMeters: found.radiusMeters } : null;
  }
  if (area.type === "near") {
    const base = index?.byId?.get(area.spotId)?.spot;
    if (!base || !Number.isFinite(base.lat) || !Number.isFinite(base.lng)) return null;
    return { center: { lat: base.lat, lng: base.lng }, radiusMeters: (Number(area.radiusKm) || 2) * 1000 };
  }
  if (area.type === "here" && Number.isFinite(area.lat) && Number.isFinite(area.lng)) return { center: { lat: area.lat, lng: area.lng }, radiusMeters: (Number(area.radiusKm) || 2) * 1000 };
  return null;
}

function matchesArea(entry, area, circle) {
  if (!area) return !entry.overseas;
  const spot = entry.spot;
  switch (area.type) {
    case "zone":
      // circle にはまとまりの円の一覧（zoneCirclesOf）が入っている
      return !entry.overseas && Number.isFinite(spot.lat) && Number.isFinite(spot.lng) && Array.isArray(circle) && circle.some((c) => distanceMeters(c.center, spot) <= c.radiusMeters);
    case "prefecture":
      return spot.prefecture === area.name;
    case "city":
      return spot.prefecture === area.prefecture && spot.city === area.city;
    case "country":
      return entry.overseas && spot.country === area.code;
    case "bounds":
      return Number.isFinite(spot.lat) && spot.lat >= area.south && spot.lat <= area.north && spot.lng >= area.west && spot.lng <= area.east;
    default:
      if (!circle || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return false;
      return distanceMeters(circle.center, spot) <= circle.radiusMeters;
  }
}

// 行きたい・行ったの記録を Set にする（js/seichiStore.js の snapshot() の形 { wish:{}, visits:[] } か、store そのもの）
export function plannerStateSets(state) {
  const snap = state && typeof state.snapshot === "function" ? state.snapshot() : state;
  const wish = new Set(snap && snap.wish && typeof snap.wish === "object" ? Object.keys(snap.wish) : []);
  const visited = new Set((Array.isArray(snap?.visits) ? snap.visits : []).map((visit) => visit.spotId));
  return { wish, visited };
}

// 日付の足し引き（YYYY-MM-DD。日本時間の日付をそのまま日の数として扱う）
export function addDaysText(text, days) {
  const [y, m, d] = text.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export const DEFAULT_PLANNER_CONDITIONS = Object.freeze({
  area: null,
  kinds: [],
  sources: [],
  memberIds: [],
  oshi: false,
  songIds: [],
  confirmedOnly: true,
  unvisitedOnly: false,
  wishOnly: false,
  recentDays: null,
  publicOnly: false,
});

// 条件に合い、プランに入れてよい場所。kinds・sources は「どれか」、軸どうし（種類・情報源・メンバー・曲…）は「かつ」
//   options：{ today（プランの日）, state（行きたい・行った）, oshiIds（推しメンの id。conditions.oshi のとき使う）, areas（buildPlannerAreas の結果。何度も作らないため） }
//   戻り値：{ entries: [{ entry, notes }], excluded: { 理由の id: 数 }, matched（条件に合った数・入れない場所も含む） }
export function filterPlannerEntries(index, conditions = DEFAULT_PLANNER_CONDITIONS, { today, state = null, oshiIds = [], areas = null } = {}) {
  const c = { ...DEFAULT_PLANNER_CONDITIONS, ...(conditions ?? {}) };
  const result = { entries: [], excluded: {}, matched: 0 };
  if (!index || !Array.isArray(index.entries)) return result;
  const circle = c.area && ["cluster", "near", "here"].includes(c.area.type) ? areaCircleOf(c.area, index, areas) : c.area?.type === "zone" ? zoneCirclesOf(c.area.id, index) : null;
  // 中心が分からないエリア（消えた場所の周辺・表に無いまとまりなど）は、どこでもない＝0か所（勝手に全国にしない）
  if (c.area && ["cluster", "near", "here", "zone"].includes(c.area.type) && (!circle || (Array.isArray(circle) && circle.length === 0))) return result;
  const { wish, visited } = plannerStateSets(state);
  const memberIds = new Set([...(c.memberIds ?? []), ...(c.oshi ? oshiIds ?? [] : [])]);
  // 推しメンを選んだのに推しメンが決まっていないときは、0か所（全員の場所にしない）
  if (c.oshi && (!oshiIds || oshiIds.length === 0) && (c.memberIds ?? []).length === 0) return result;
  const since = c.recentDays && typeof today === "string" ? addDaysText(today, -c.recentDays) : null;
  index.entries.forEach((entry) => {
    if (!matchesArea(entry, c.area, circle)) return;
    if (c.kinds.length && !kindFacetsOf(entry).some((id) => c.kinds.includes(id))) return;
    if (c.sources.length && !sourceFacetsOf(entry).some((id) => c.sources.includes(id))) return;
    if (memberIds.size && ![...entry.memberIds].some((id) => memberIds.has(id))) return;
    if (c.songIds.length && !c.songIds.some((id) => entry.songIds.has(id))) return;
    if (c.unvisitedOnly && visited.has(entry.id)) return;
    if (c.wishOnly && !wish.has(entry.id)) return;
    // 【v471 news】「最近追加」は新着と同じ決まり（聖地巡礼の公開日からある場所・整理の版は数えない。js/seichiNews.js）
    if (since && !((seichiNewsOfEntry(entry).date ?? "") > since)) return;
    if (c.publicOnly && (entry.spot.visit !== "ok" || entry.spot.visitCondition === "reservation")) return;
    result.matched += 1;
    const judged = plannerEligibility(entry, { today, includeEstimated: !c.confirmedOnly, area: c.area });
    if (!judged.ok) {
      judged.reasons.forEach((reason) => {
        result.excluded[reason.id] = (result.excluded[reason.id] ?? 0) + 1;
      });
      return;
    }
    result.entries.push({ entry, notes: judged.notes });
  });
  return result;
}

// ---- おすすめエリア（データから作る） ----

// 戻り値：{ clusters: [{ id, name, prefecture, city, cities, center, radiusMeters, count, countWithEstimated, spotIds, representativeSpotId }],
//          prefectures: [{ name, count, countWithEstimated, cities: [{ name, count, countWithEstimated }] }] }
//   count＝プランに入れられる確認済みの場所の数、countWithEstimated＝推定も入れた数
//   clusters：確認済みで入れられる場所が半径 1.5km に 6 か所以上集まる所。いちばん多く集まる場所を中心にし、取った場所を外して繰り返す
//     （中心は実在の聖地の座標。手で入れた駅の座標は使わない）。名前は「市区町村（代表の場所のあたり）」
//   prefectures：0か所の都道府県・市区町村は出さない（推定も入れて 0 なら出さない。確認済みが 0 でも推定があれば count 0 で出す）
export function buildPlannerAreas(index, { today } = {}) {
  const empty = { clusters: [], prefectures: [] };
  if (!index || !Array.isArray(index.entries)) return empty;
  const todayText = typeof today === "string" ? today : null;
  const confirmed = [];
  const prefMap = new Map();
  // 入れてよいか（推定も含める）を1回だけ決める（まとまりごとに何度も決め直さない）
  const usable = new Set();
  index.entries.forEach((entry) => {
    if (entry.overseas) return;
    const loose = plannerEligibility(entry, { today: todayText, includeEstimated: true });
    if (!loose.ok) return;
    usable.add(entry);
    const isConfirmed = entry.spot.status === "confirmed";
    if (isConfirmed) confirmed.push(entry);
    const pref = prefMap.get(entry.spot.prefecture) ?? { name: entry.spot.prefecture, count: 0, countWithEstimated: 0, cities: new Map() };
    pref.countWithEstimated += 1;
    if (isConfirmed) pref.count += 1;
    const cityName = entry.spot.city || "";
    if (cityName) {
      const city = pref.cities.get(cityName) ?? { name: cityName, count: 0, countWithEstimated: 0 };
      city.countWithEstimated += 1;
      if (isConfirmed) city.count += 1;
      pref.cities.set(cityName, city);
    }
    prefMap.set(entry.spot.prefecture, pref);
  });

  // 近い場所の表（確認済みの数百か所なので、全部の組を1回だけ測る。数十ミリ秒以内）
  confirmed.sort((a, b) => a.id.localeCompare(b.id));
  const n = confirmed.length;
  const near = confirmed.map(() => []);
  // 緯度の順に並べ、緯度の差だけで 1.5km より離れた組は測らない（ハバーサインの式は重いので、iPhone でも速くするため）
  const byLat = confirmed.map((_, i) => i).sort((a, b) => confirmed[a].spot.lat - confirmed[b].spot.lat || a - b);
  const latLimit = PLANNER_AREA_RADIUS_METERS / 111000; // 緯度 1 度＝約 111km（少し広めに取る）
  for (let x = 0; x < n; x += 1) {
    const i = byLat[x];
    for (let y = x + 1; y < n; y += 1) {
      const j = byLat[y];
      if (confirmed[j].spot.lat - confirmed[i].spot.lat > latLimit) break;
      if (distanceMeters(confirmed[i].spot, confirmed[j].spot) <= PLANNER_AREA_RADIUS_METERS) {
        near[i].push(j);
        near[j].push(i);
      }
    }
  }
  const taken = new Array(n).fill(false);
  const clusters = [];
  for (;;) {
    let best = -1;
    let bestCount = 0;
    for (let i = 0; i < n; i += 1) {
      if (taken[i]) continue;
      const count = 1 + near[i].filter((j) => !taken[j]).length;
      if (count > bestCount) {
        best = i;
        bestCount = count;
      }
    }
    if (best < 0 || bestCount < PLANNER_AREA_MIN_SPOTS) break;
    const members = [best, ...near[best].filter((j) => !taken[j])];
    members.forEach((j) => {
      taken[j] = true;
    });
    const center = confirmed[best];
    const centerPoint = { lat: center.spot.lat, lng: center.spot.lng };
    // 市区町村は、まとまりの中でいちばん多いもの（同じ数なら中心の場所の市区町村）
    const cityCounts = new Map();
    members.forEach((j) => {
      const key = `${confirmed[j].spot.prefecture}\u0000${confirmed[j].spot.city ?? ""}`;
      cityCounts.set(key, (cityCounts.get(key) ?? 0) + 1);
    });
    const centerKey = `${center.spot.prefecture}\u0000${center.spot.city ?? ""}`;
    const [topKey] = [...cityCounts.entries()].sort((a, b) => b[1] - a[1] || (a[0] === centerKey ? -1 : b[0] === centerKey ? 1 : a[0].localeCompare(b[0])))[0];
    const [prefecture, city] = topKey.split("\u0000");
    // 半径の中の数は、まとまりを取る前の数（ほかのまとまりに取られた場所も、円の中にあれば絞り込みで入る）
    const insideOk = [...usable].filter((entry) => distanceMeters(centerPoint, entry.spot) <= PLANNER_AREA_RADIUS_METERS);
    // 名前に使う代表の場所（とりまとめ役の決まり 2026-12-27）：よく知られた所を、まとまりの中心から 600m 以内の場所だけから選ぶ
    //   （まとまりの端の有名な場所〈渋谷のまとまりの国立競技場など〉の名前にすると、中心のあたりにいる人が別の場所と思うため）。
    //   1) 600m 以内の確認済みの場所のうち、観光地・ライブ会場・イベント会場・施設（目印になりやすい）を、登場の多い順・同じなら spotId の順
    //   2) 無ければ 600m 以内で登場の多い場所（同じなら spotId の順）  3) それも無ければ中心の場所
    //   名前はデータにある場所の名前だけ（地名・駅名は作らない）。id は中心の場所で決める（代表の選び方を変えても id が変わらないように）
    const named = members.map((j) => confirmed[j]).filter((entry) => entry !== center && distanceMeters(centerPoint, entry.spot) <= PLANNER_AREA_NAME_RADIUS_METERS);
    named.push(center);
    const byFame = (a, b) => b.appearances.length - a.appearances.length || a.id.localeCompare(b.id);
    const landmarks = named.filter((entry) => LANDMARK_CATEGORIES.includes(entry.spot.category)).sort(byFame);
    const representative = landmarks[0] ?? named.sort(byFame)[0] ?? center;
    clusters.push({
      id: `area-${center.id}`,
      name: `${city || prefecture}（${representative.spot.name}のあたり）`,
      prefecture,
      city: city || null,
      cities: [...new Set(insideOk.map((entry) => entry.spot.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja")),
      center: centerPoint,
      radiusMeters: PLANNER_AREA_RADIUS_METERS,
      count: insideOk.filter((entry) => entry.spot.status === "confirmed").length,
      countWithEstimated: insideOk.length,
      spotIds: insideOk.map((entry) => entry.id).sort(),
      representativeSpotId: representative.id,
      centerSpotId: center.id,
    });
  }
  clusters.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  const prefectures = PREFECTURES.filter((name) => prefMap.has(name)).map((name) => {
    const pref = prefMap.get(name);
    return {
      name,
      count: pref.count,
      countWithEstimated: pref.countWithEstimated,
      cities: [...pref.cities.values()].sort((a, b) => b.countWithEstimated - a.countWithEstimated || a.name.localeCompare(b.name, "ja")),
    };
  });
  return { clusters, prefectures };
}

// ---- 【v471】おすすめエリア（巡礼のまとまり。js/seichiPlannerZones.js） ----

// まとまりの円の一覧（[{ center, radiusMeters, spotId }]）。中心の聖地がデータに無い・座標が無い円は使わない。表に無い id は null
export function zoneCirclesOf(zoneId, index) {
  const zone = PLANNER_ZONE_BY_ID.get(zoneId);
  if (!zone) return null;
  return zone.anchors
    .map((anchor) => ({ anchor, spot: index?.byId?.get(anchor.spotId)?.spot }))
    .filter(({ spot }) => spot && spot.precision !== "unknown" && Number.isFinite(spot.lat) && Number.isFinite(spot.lng))
    .map(({ anchor, spot }) => ({ center: { lat: spot.lat, lng: spot.lng }, radiusMeters: anchor.radiusMeters, spotId: anchor.spotId }));
}

// 条件を絞ったときの「エリアごとの該当する聖地の数」（エリアの条件だけを外して数える）。
//   本人の依頼（2026-12-28 の 2）：メンバー・曲から開いたときも、最初は該当する聖地を探せるようにし、利用者が地域を選ぶ。各エリアに数を出す
//   options：filterPlannerEntries と同じ（today・state・oshiIds・areas）
//   戻り値：{ total, totalWithEstimated（国内すべて）,
//            zones: [{ id, label, hint, group, walkable, count, countWithEstimated, baseCount, recommended }]（表の順）,
//            prefectures: [{ name, count, countWithEstimated, cities: [{ name, count, countWithEstimated }] }]（北から。0 は出さない） }
//   count＝確認済みでプランに入れられる数・countWithEstimated＝推定も入れた数。baseCount＝条件を何も付けないときの確認済みの数
//   recommended：おすすめエリアとして出してよいか（条件を付けないときに確認済みが PLANNER_ZONE_MIN_SPOTS 以上。聖地がほとんど無い所をおすすめしない）
export function countPlannerAreasFor(index, conditions = DEFAULT_PLANNER_CONDITIONS, { today, state = null, oshiIds = [], areas = null } = {}) {
  const empty = { total: 0, totalWithEstimated: 0, zones: [], prefectures: [] };
  if (!index || !Array.isArray(index.entries)) return empty;
  const c = { ...DEFAULT_PLANNER_CONDITIONS, ...(conditions ?? {}), area: null, confirmedOnly: false };
  const loose = filterPlannerEntries(index, c, { today, state, oshiIds, areas }).entries.map((item) => item.entry);
  const base = baseZoneCounts(index, today);
  const circles = new Map(PLANNER_ZONES.map((zone) => [zone.id, zoneCirclesOf(zone.id, index) ?? []]));
  const zones = PLANNER_ZONES.map((zone) => {
    const list = circles.get(zone.id);
    const inside = list.length ? loose.filter((entry) => matchesArea(entry, { type: "zone", id: zone.id }, list)) : [];
    const count = inside.filter((entry) => entry.spot.status === "confirmed").length;
    return { id: zone.id, label: zone.label, hint: zone.hint, group: zone.group, walkable: zone.walkable, count, countWithEstimated: inside.length, baseCount: base.get(zone.id) ?? 0, recommended: (base.get(zone.id) ?? 0) >= PLANNER_ZONE_MIN_SPOTS };
  });
  const prefMap = new Map();
  loose.forEach((entry) => {
    const isConfirmed = entry.spot.status === "confirmed";
    const pref = prefMap.get(entry.spot.prefecture) ?? { name: entry.spot.prefecture, count: 0, countWithEstimated: 0, cities: new Map() };
    pref.countWithEstimated += 1;
    if (isConfirmed) pref.count += 1;
    if (entry.spot.city) {
      const city = pref.cities.get(entry.spot.city) ?? { name: entry.spot.city, count: 0, countWithEstimated: 0 };
      city.countWithEstimated += 1;
      if (isConfirmed) city.count += 1;
      pref.cities.set(entry.spot.city, city);
    }
    prefMap.set(entry.spot.prefecture, pref);
  });
  const prefectures = PREFECTURES.filter((name) => prefMap.has(name)).map((name) => {
    const pref = prefMap.get(name);
    return { name, count: pref.count, countWithEstimated: pref.countWithEstimated, cities: [...pref.cities.values()].sort((a, b) => b.countWithEstimated - a.countWithEstimated || a.name.localeCompare(b.name, "ja")) };
  });
  return { total: loose.filter((entry) => entry.spot.status === "confirmed").length, totalWithEstimated: loose.length, zones, prefectures };
}

// 条件を何も付けないときの、まとまりごとの確認済みの数（索引と日ごとに1回だけ数える。画面を描くたびに数え直さないため）
const baseZoneCache = new WeakMap();
function baseZoneCounts(index, today) {
  const key = String(today ?? "");
  const cached = baseZoneCache.get(index);
  if (cached && cached.key === key) return cached.counts;
  const counts = new Map();
  PLANNER_ZONES.forEach((zone) => {
    counts.set(zone.id, filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, area: { type: "zone", id: zone.id } }, { today }).entries.length);
  });
  baseZoneCache.set(index, { key, counts });
  return counts;
}

// おすすめエリアとして出すまとまり（表の順）。データから数えて、確認済みでプランに入れられる場所が少ない所は出さない
export function recommendedPlannerZones(index, { today } = {}) {
  const base = baseZoneCounts(index, today);
  return PLANNER_ZONES.filter((zone) => (base.get(zone.id) ?? 0) >= PLANNER_ZONE_MIN_SPOTS).map((zone) => ({ ...zone, count: base.get(zone.id) }));
}

// ---- 新着聖地 ----
// basis："added"（アプリのデータに入った日 addedOn。【v471 news】場所の登録〈聖地を登録〉と、前からある場所に足した登場〈登場を追加〉を分ける。
//   聖地巡礼の公開日からある場所・整理の版は数えない：js/seichiNews.js）／"posted"（投稿の公開日 post(s).postedAt、
//   YouTube の動画は登場の日付＝動画の公開日）。どれも「メンバーが訪れた日」ではない（訪問日の項目はデータに無い）
// source："all"・"x"・"instagram"・"youtube"・"mv"・"other"（other＝X・Instagram・YouTube・MV のどれでもない）
// days：7・30・90 など（today から何日以内か。today を含む。【v471 news】省略・正しくない値は最初の 7日）
// 戻り値：[{ entry, date, basis, dateLabel, what: "spot"｜"appearance"｜"post"｜"video", appearance（その日付の登場。無ければ null）,
//   alsoSpotOn（登場の追加の場所が、期間の中に新しく登録した場所でもあるときの登録日。無ければ null）, plannable }]（新しい順。同じ日は名前の順）
export const NEW_SPOTS_DATE_LABELS = {
  added: SEICHI_NEWS_DATE_KINDS.spot.label,
  spot: SEICHI_NEWS_DATE_KINDS.spot.label,
  appearance: SEICHI_NEWS_DATE_KINDS.appearance.label,
  post: SEICHI_NEWS_DATE_KINDS.post.label,
  video: SEICHI_NEWS_DATE_KINDS.video.label,
};
export const NEW_SPOTS_SOURCES = ["all", "x", "instagram", "youtube", "mv", "other"];

function feedSourceMatch(entry, source) {
  if (!source || source === "all") return true;
  const sources = sourceFacetsOf(entry);
  const isMv = kindFacetsOf(entry).includes("mv");
  if (source === "mv") return isMv;
  if (source === "other") return !isMv && !sources.some((id) => id === "x" || id === "instagram" || id === "youtube");
  return sources.includes(source);
}

export function newSpotsFeed(index, { today, basis = "added", source = "all", days } = {}) {
  if (!index || !Array.isArray(index.entries) || typeof today !== "string" || !DAY.test(today)) return [];
  // 画面・質問AI は 7・30・90 だけを渡す（js/seichiNews.js）。計算はほかの日数も受ける（テスト・開発者向け）。省略・変な値は最初の 7日
  const since = addDaysText(today, -(Number.isInteger(Number(days)) && Number(days) > 0 ? Number(days) : SEICHI_NEWS_DEFAULT_DAYS));
  const items = [];
  index.entries.forEach((entry) => {
    if (!feedSourceMatch(entry, source)) return;
    let date = null;
    let what = null;
    let appearance = null;
    let alsoSpotOn = null;
    if (basis === "posted") {
      // 投稿の公開日（情報源で絞ったときは、その場所の投稿だけを見る）
      entry.appearances.forEach((item) => {
        postsOfAppearance(item).forEach((post) => {
          if (typeof post.postedAt !== "string" || !DAY.test(post.postedAt)) return;
          if (["x", "instagram", "youtube"].includes(source) && post.platform !== source) return;
          if (!date || post.postedAt > date) {
            date = post.postedAt;
            what = "post";
            appearance = item;
          }
        });
        const videoKind = item.kind === "youtube" || item.kind === "mv" || item.kind === "bonus-video";
        const isVideo = videoKind && typeof item.url === "string" && isYoutubeHost(hostOf(item.url)) && (item.datePrecision ?? "day") === "day" && DAY.test(item.date ?? "");
        if (isVideo && (source === "all" || source === "youtube" || source === "mv") && (!date || item.date > date)) {
          date = item.date;
          what = "video";
          appearance = item;
        }
      });
    } else {
      // 【v471 news】新着の日付（聖地を登録／登場を追加。公開日からある場所・整理の版は入らない）
      const news = seichiNewsOfEntry(entry);
      date = news.date;
      what = news.what;
      appearance = news.appearance;
      alsoSpotOn = what === "appearance" && news.spotOn && news.spotOn > since ? news.spotOn : null;
    }
    if (!date || date <= since || date > today) return;
    items.push({
      entry,
      date,
      basis: basis === "posted" ? "posted" : "added",
      dateLabel: NEW_SPOTS_DATE_LABELS[what] ?? NEW_SPOTS_DATE_LABELS.added,
      what,
      appearance: appearance ?? null,
      alsoSpotOn,
      plannable: plannerEligibility(entry, { today, includeEstimated: true }).ok,
    });
  });
  items.sort((a, b) => b.date.localeCompare(a.date) || (b.entry.latestAddedIn ?? 0) - (a.entry.latestAddedIn ?? 0) || a.entry.spot.name.localeCompare(b.entry.spot.name, "ja"));
  return items;
}
