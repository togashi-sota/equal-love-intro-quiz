// 聖地巡礼モードの「計算」を担当するファイル（2026-12-03新設）。DOM に触れない（テストしやすくするため）。
//
// 担当すること：
// ・スポットと登場（作品）をつないだ「索引」を作る（未確認〈unverified〉は入れない＝通常の地図・一覧に出さない）
// ・検索（スポット名・都道府県・地域・曲名〈表記ゆれ・愛称〉・メンバー名〈愛称〉・作品名・分類）と絞り込み・並べ替え
// ・メンバー別の6つの区分（js/seichiSchema.js の SEICHI_SECTIONS）
// ・距離の計算と表示、GPS チェックインの判定（位置は受け取って計算するだけ。保存しない）
// ・Google マップの URL（API キー不要のリンク方式）・公式動画の再生位置つきリンク
//
// 検索の文字の正規化は、全体検索・歌詞検索と同じ js/searchNormalize.js を使う（質問AI〈qa*.js〉は使わない・変えない）。
import { normalizeSearchText } from "./searchNormalize.js";
import {
  SEICHI_PUBLIC_STATUSES,
  SEICHI_SECTIONS,
  SEICHI_CATEGORY_LABELS,
  SEICHI_KIND_LABELS,
  SEICHI_GROUP_LABELS,
  SEICHI_STATUS_LABELS,
  PREFECTURES,
  REGIONS,
  regionOfPrefecture,
  distanceMeters,
  isYoutubeVideoUrl,
} from "./seichiSchema.js";

export { distanceMeters };

// グループの呼び方（検索だけに使う。完全一致）
const GROUP_SEARCH_ALIASES = {
  "equal-love": ["＝LOVE", "イコラブ", "イコールラブ", "equallove", "=love"],
  "not-equal-me": ["≠ME", "ノイミー", "ノットイコールミー", "notequalme"],
  "nearly-equal-joy": ["≒JOY", "ニアジョイ", "ニアリーイコールジョイ", "nearlyequaljoy"],
};

const norm = (text) => normalizeSearchText(text ?? "");

// 検索語を空白（半角・全角）で区切り、正規化する。空の語は捨てる
export function splitSearchTokens(query) {
  return String(query ?? "")
    .split(/[\s　]+/)
    .map(norm)
    .filter((token) => token.length > 0);
}

// ---- 索引 ----

// メンバーの検索語：名前・読みは部分一致、愛称は完全一致（短い愛称が別の人に当たりすぎないように。曲の別名と同じ考え方）
function buildMemberTerms(member, profile) {
  const partial = [member.name, member.reading].filter(Boolean).map(norm);
  const exact = (profile?.nicknames ?? []).map((nickname) => norm(nickname.text)).filter(Boolean);
  return { partial, exact };
}

// 曲の検索語：曲名・読みは部分一致、別名（searchAliases）は完全一致（js/songSearch.js と同じ決まり）
function buildSongTerms(song) {
  const partial = [song.title, song.searchReading].filter(Boolean).map(norm);
  const exact = (song.searchAliases ?? [])
    .flatMap((alias) => (typeof alias === "string" ? [alias] : [alias.text, alias.reading]))
    .filter(Boolean)
    .map(norm);
  return { partial, exact };
}

// data：{ spots, appearances, songs, members, profiles, lives }（songs 以下は無くても動く）
// 戻り値：{ entries（画面に出してよいスポット）, byId, hiddenCount, members, songsById, membersById, livesById }
export function buildSeichiIndex({ spots = [], appearances = [], songs = [], members = [], profiles = [], lives = [] } = {}) {
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const membersById = new Map(members.map((member) => [member.id, member]));
  const livesById = new Map(lives.map((live) => [live.id, live]));
  const profileByMember = new Map(profiles.map((profile) => [profile.memberId, profile]));
  const memberTerms = new Map(members.map((member) => [member.id, buildMemberTerms(member, profileByMember.get(member.id))]));
  const songTerms = new Map(songs.map((song) => [song.id, buildSongTerms(song)]));

  const appearancesBySpot = new Map();
  appearances.forEach((item) => {
    if (!item || !SEICHI_PUBLIC_STATUSES.includes(item.status)) return; // 未確認の登場は出さない
    if (!appearancesBySpot.has(item.spotId)) appearancesBySpot.set(item.spotId, []);
    appearancesBySpot.get(item.spotId).push(item);
  });

  const entries = [];
  let hiddenCount = 0;
  spots.forEach((spot) => {
    if (!spot || !SEICHI_PUBLIC_STATUSES.includes(spot.status)) {
      hiddenCount += 1;
      return;
    }
    // 登場は新しい順（日付の無いものは後ろ）
    const spotAppearances = [...(appearancesBySpot.get(spot.spotId) ?? [])].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
    const memberIds = new Set(spotAppearances.flatMap((item) => item.memberIds ?? []));
    const songIds = new Set(spotAppearances.flatMap((item) => item.songIds ?? []));
    const kinds = new Set(spotAppearances.map((item) => item.kind));
    // 地図にピンを出すか：位置が分かっていて、訪問をおすすめしない場所（no-visit：結婚式場・会員制の施設・学校の構内など、
    // 一般の人が自由に入れるとは限らない場所）ではないとき（2026-12-03 本人の方針：訪問を促すピン・行き方を出さない。作品との関係は残す）
    const located = spot.visit !== "no-visit" && spot.precision !== "unknown" && Number.isFinite(spot.lat) && Number.isFinite(spot.lng);
    const region = regionOfPrefecture(spot.prefecture);

    // 部分一致で探す文字（正規化済み）
    const partial = [
      spot.name,
      spot.prefecture,
      spot.city,
      spot.address,
      region,
      SEICHI_CATEGORY_LABELS[spot.category],
      ...spot.groups.map((group) => SEICHI_GROUP_LABELS[group]),
      ...spotAppearances.flatMap((item) => [item.title, item.scene, SEICHI_KIND_LABELS[item.kind], item.post?.author, livesById.get(item.liveId)?.title]),
      ...SEICHI_SECTIONS.filter((section) => sectionMatches(section, spot, spotAppearances)).map((section) => section.label),
    ]
      .filter(Boolean)
      .map(norm);
    const exact = spot.groups.flatMap((group) => (GROUP_SEARCH_ALIASES[group] ?? []).map(norm));
    [...memberIds].forEach((id) => {
      const terms = memberTerms.get(id);
      if (terms) {
        partial.push(...terms.partial);
        exact.push(...terms.exact);
      }
    });
    [...songIds].forEach((id) => {
      const terms = songTerms.get(id);
      if (terms) {
        partial.push(...terms.partial);
        exact.push(...terms.exact);
      }
    });

    entries.push({
      id: spot.spotId,
      spot,
      appearances: spotAppearances,
      memberIds,
      songIds,
      kinds,
      located,
      region,
      latestDate: spotAppearances.find((item) => item.date)?.date ?? null,
      search: { partial, exact: new Set(exact) },
    });
  });

  return {
    entries,
    byId: new Map(entries.map((entry) => [entry.id, entry])),
    hiddenCount,
    members,
    songsById,
    membersById,
    livesById,
  };
}

// その区分に入るか（appearances を絞ってから呼ぶと「そのメンバーの」区分になる）
function sectionMatches(section, spot, appearances) {
  if (section.kinds.length > 0 && appearances.some((item) => section.kinds.includes(item.kind))) return true;
  return section.categories.includes(spot.category);
}

// メンバーに関係する登場だけ（includeGroupWide：メンバーの指定が無い〈グループ全体の〉登場も入れるか）
export function appearancesForMember(entry, memberId, includeGroupWide = false) {
  if (!memberId) return entry.appearances;
  return entry.appearances.filter((item) => (item.memberIds ?? []).includes(memberId) || (includeGroupWide && (item.memberIds ?? []).length === 0));
}

// スポットが入る区分の id（memberId があれば、そのメンバーの登場だけで決める。関係が無ければ空）
export function sectionIdsOf(entry, memberId = null, includeGroupWide = false) {
  const relevant = appearancesForMember(entry, memberId, includeGroupWide);
  if (memberId && relevant.length === 0) return [];
  return SEICHI_SECTIONS.filter((section) => sectionMatches(section, entry.spot, relevant)).map((section) => section.id);
}

// ---- 検索・絞り込み・並べ替え ----

// 1つの語が当たるか：部分一致の文字のどれかに含まれる、または完全一致の語と同じ
function tokenMatches(entry, token) {
  if (entry.search.exact.has(token)) return true;
  return entry.search.partial.some((text) => text.includes(token));
}

export function matchesQuery(entry, query) {
  const tokens = Array.isArray(query) ? query : splitSearchTokens(query);
  return tokens.every((token) => tokenMatches(entry, token));
}

// 絞り込みの初期値
export const DEFAULT_SEICHI_FILTERS = Object.freeze({
  query: "",
  section: "all", // all ／ SEICHI_SECTIONS の id
  memberId: "", // "" ＝ 全員
  includeGroupWide: false,
  prefecture: "", // "" ＝ 全国
  region: "",
  state: "all", // all ／ wish（行きたい）／ visited（巡礼済み）／ unvisited（未訪問）
  status: "all", // all ／ confirmed ／ fan-probable
  sort: "north", // north（北から）／ new（新しい作品から）／ near（近い順：origin が要る）
});

// 保存された絞り込み（localStorage など）が壊れていても、使える値だけを取り出す
export function sanitizeSeichiFilters(raw, { memberIds = [] } = {}) {
  const value = raw && typeof raw === "object" ? raw : {};
  const pick = (key, allowed) => (allowed.includes(value[key]) ? value[key] : DEFAULT_SEICHI_FILTERS[key]);
  return {
    query: typeof value.query === "string" ? value.query.slice(0, 100) : "",
    section: pick("section", ["all", ...SEICHI_SECTIONS.map((section) => section.id)]),
    memberId: memberIds.includes(value.memberId) ? value.memberId : "",
    includeGroupWide: value.includeGroupWide === true,
    prefecture: PREFECTURES.includes(value.prefecture) ? value.prefecture : "",
    region: REGIONS.includes(value.region) ? value.region : "",
    state: pick("state", ["all", "wish", "visited", "unvisited"]),
    status: pick("status", ["all", "confirmed", "fan-probable"]),
    // 近い順は、現在地をその場で取ったときだけ（保存しない）。保存された値からは戻さない
    sort: pick("sort", ["north", "new"]),
  };
}

// state：{ isWished(spotId), isVisited(spotId) }（js/seichiStore.js）。origin：{ lat, lng }（近い順のときだけ。保存しない）
export function filterSeichiEntries(index, filters = DEFAULT_SEICHI_FILTERS, state = null, origin = null) {
  const f = { ...DEFAULT_SEICHI_FILTERS, ...filters };
  const tokens = splitSearchTokens(f.query);
  const results = index.entries.filter((entry) => {
    if (f.status !== "all" && entry.spot.status !== f.status) return false;
    if (f.prefecture && entry.spot.prefecture !== f.prefecture) return false;
    if (f.region && entry.region !== f.region) return false;
    if (f.memberId && appearancesForMember(entry, f.memberId, f.includeGroupWide).length === 0) return false;
    if (f.section !== "all" && !sectionIdsOf(entry, f.memberId || null, f.includeGroupWide).includes(f.section)) return false;
    if (f.state === "wish" && !state?.isWished(entry.id)) return false;
    if (f.state === "visited" && !state?.isVisited(entry.id)) return false;
    if (f.state === "unvisited" && state?.isVisited(entry.id)) return false;
    return tokens.length === 0 || matchesQuery(entry, tokens);
  });
  return sortSeichiEntries(results, f.sort, origin);
}

const PREFECTURE_ORDER = new Map(PREFECTURES.map((name, index) => [name, index]));

export function sortSeichiEntries(entries, sort = "north", origin = null) {
  const byNorth = (a, b) =>
    (PREFECTURE_ORDER.get(a.spot.prefecture) ?? 99) - (PREFECTURE_ORDER.get(b.spot.prefecture) ?? 99) || a.spot.name.localeCompare(b.spot.name, "ja");
  const list = [...entries];
  if (sort === "near" && origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    // 位置の分からないスポットは後ろ（北から順）
    const distance = (entry) => (entry.located ? distanceMeters(origin, entry.spot) : Infinity);
    return list.sort((a, b) => distance(a) - distance(b) || byNorth(a, b));
  }
  if (sort === "new") {
    return list.sort((a, b) => String(b.latestDate ?? "").localeCompare(String(a.latestDate ?? "")) || byNorth(a, b));
  }
  return list.sort(byNorth);
}

// ---- まとめ方（都道府県別・作品別） ----

// 都道府県別：[{ key, label, entries }]（北から順）
export function groupByPrefecture(entries) {
  const groups = new Map();
  entries.forEach((entry) => {
    const key = entry.spot.prefecture;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  });
  return [...groups.entries()]
    .sort((a, b) => (PREFECTURE_ORDER.get(a[0]) ?? 99) - (PREFECTURE_ORDER.get(b[0]) ?? 99))
    .map(([key, list]) => ({ key, label: `${key}（${list.length}）`, entries: list }));
}

// 作品別：登場（作品）ごと。1つのスポットが複数の作品に入ることがある。新しい作品から
export function groupByWork(entries) {
  const groups = new Map();
  entries.forEach((entry) => {
    entry.appearances.forEach((item) => {
      const key = `${item.kind}|${item.liveId ?? item.title}`;
      if (!groups.has(key)) groups.set(key, { key, kind: item.kind, title: item.title, date: item.date ?? null, entries: [] });
      const group = groups.get(key);
      if (!group.entries.includes(entry)) group.entries.push(entry);
      if (item.date && (!group.date || item.date > group.date)) group.date = item.date;
    });
  });
  return [...groups.values()]
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.title.localeCompare(b.title, "ja"))
    .map((group) => ({ ...group, label: `${SEICHI_KIND_LABELS[group.kind] ?? ""}｜${group.title}` }));
}

// ---- メンバー別 ----

// 選べるメンバー：現役（出席番号順）→ 卒業メンバー。count は、そのメンバーの名前が登場に書かれているスポットの数（グループ全体は数えない）
export function listSeichiMembers(index) {
  const active = index.members.filter((member) => member.status === "active").sort((a, b) => (a.attendanceNumber ?? 99) - (b.attendanceNumber ?? 99));
  const graduated = index.members.filter((member) => member.status !== "active");
  return [...active, ...graduated].map((member) => ({
    id: member.id,
    name: member.name,
    graduated: member.status !== "active",
    color: member.memberColor?.hex ?? null,
    count: index.entries.filter((entry) => entry.memberIds.has(member.id)).length,
  }));
}

// メンバーの6つの区分：[{ id, label, items: [{ entry, appearances }] }]（区分は必ず6つ全部返す。空の区分は items が空）
export function buildMemberSections(index, memberId, { includeGroupWide = false, entries = null } = {}) {
  const pool = entries ?? index.entries;
  return SEICHI_SECTIONS.map((section) => {
    const items = [];
    pool.forEach((entry) => {
      const relevant = appearancesForMember(entry, memberId, includeGroupWide);
      if (relevant.length === 0) return;
      if (!sectionMatches(section, entry.spot, relevant)) return;
      // 区分に合う登場だけを添える（分類で入った「飲食店・観光地」は、関係する登場を全部）
      const shown = section.kinds.length > 0 && relevant.some((item) => section.kinds.includes(item.kind)) ? relevant.filter((item) => section.kinds.includes(item.kind)) : relevant;
      items.push({ entry, appearances: shown });
    });
    return { id: section.id, label: section.label, items: sortSeichiEntries(items.map((item) => item.entry)).map((entry) => items.find((item) => item.entry === entry)) };
  });
}

// ---- 表示用の小さな関数 ----

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 1000) return `約${Math.max(10, Math.round(meters / 10) * 10)}m`;
  if (meters < 100000) return `約${(meters / 1000).toFixed(1)}km`;
  return `約${Math.round(meters / 1000)}km`;
}

// 動画の再生位置の表示（83 → "1:23"、3723 → "1:02:03"）
export function formatVideoTime(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// 公式動画のリンク：再生位置（timeSeconds）が確かめてあり、YouTube の動画のときだけ t= を付ける。それ以外は元の URL のまま
export function buildOfficialVideoUrl(url, timeSeconds) {
  if (typeof url !== "string" || url === "") return null;
  if (!Number.isInteger(timeSeconds) || timeSeconds < 0 || !isYoutubeVideoUrl(url)) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("t", `${timeSeconds}s`);
    return parsed.toString();
  } catch {
    return url;
  }
}

export function statusLabel(status) {
  return SEICHI_STATUS_LABELS[status] ?? "";
}

// ---- Google マップ（API キー不要の URL。https://developers.google.com/maps/documentation/urls/get-started） ----
// 移動時間・経路はアプリでは出さない（Google マップに任せる）。

export const TRAVEL_MODES = [
  { id: "walking", label: "徒歩" },
  { id: "transit", label: "電車・バス" },
  { id: "driving", label: "車" },
];

// Google マップに渡す場所：施設の代表地点で住所があれば「名前＋住所」（施設の案内が出る）、それ以外は座標。
// 位置の詳細が不明・訪問をおすすめしない場所は null（リンクを出さない）
export function googleMapsPlaceOf(spot) {
  if (!spot || spot.visit === "no-visit") return null;
  if (spot.precision === "unknown" || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return null;
  if (spot.precision === "facility" && spot.address) return `${spot.name} ${spot.address}`;
  return `${spot.lat},${spot.lng}`;
}

export function buildGoogleMapsSearchUrl(spot) {
  const place = googleMapsPlaceOf(spot);
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null;
}

// 行き方：出発地は書かない（Google マップがその場の現在地を使う。アプリは現在地を渡さない）
export function buildGoogleMapsDirectionsUrl(spot, travelMode = "transit") {
  const place = googleMapsPlaceOf(spot);
  if (!place) return null;
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "transit";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}&travelmode=${mode}`;
}

// 巡礼ルートのまとめた経路：1か所目を出発地・最後を目的地・間を経由地にする。
// 経由地はスマホの Google マップでは3か所まで（https://developers.google.com/maps/documentation/urls/get-started の waypoints）なので、
// 5か所を超えるときと、電車・バス（経由地が使えない）のときは null（区間ごとのリンクを使う）
export const ROUTE_MAX_SPOTS_FOR_ONE_LINK = 5;
export function buildGoogleMapsRouteUrl(spots, travelMode = "walking") {
  const places = spots.map(googleMapsPlaceOf);
  if (places.length < 2 || places.some((place) => !place)) return null;
  if (places.length > ROUTE_MAX_SPOTS_FOR_ONE_LINK || travelMode === "transit") return null;
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "walking";
  const origin = places[0];
  const destination = places[places.length - 1];
  const waypoints = places.slice(1, -1);
  let url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=${mode}`;
  if (waypoints.length > 0) url += `&waypoints=${waypoints.map(encodeURIComponent).join("%7C")}`;
  return url;
}

// 区間ごと（1→2、2→3 …）の行き方
export function buildGoogleMapsLegUrls(spots, travelMode = "transit") {
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "transit";
  const legs = [];
  for (let i = 0; i < spots.length - 1; i += 1) {
    const from = googleMapsPlaceOf(spots[i]);
    const to = googleMapsPlaceOf(spots[i + 1]);
    legs.push({
      from: spots[i],
      to: spots[i + 1],
      url: from && to ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=${mode}` : null,
    });
  }
  return legs;
}

// ---- GPS チェックイン（位置は受け取って計算するだけ。保存も共有もしない） ----

// これより誤差が大きい位置では判定しない（屋内・電波の弱い所など）
export const CHECKIN_MAX_ACCURACY_METERS = 300;
// 誤差の分だけ広げる上限（誤差が大きいほど「近い」と判定しやすくなりすぎないように）
const CHECKIN_ACCURACY_ALLOWANCE_MAX = 150;
// 広い場所（会場・観光地など）は、代表地点から入口・外周まで離れていることがあるので広げる
const WIDE_CATEGORIES = new Set(["live-venue", "event-venue", "sightseeing", "exhibition", "onsen", "facility"]);

// チェックインできる距離（メートル）：位置の精度とスポットの種類から決める
export function checkInRadiusMeters(spot) {
  const base = spot.precision === "exact" ? 100 : spot.precision === "area" ? 250 : 300;
  return WIDE_CATEGORIES.has(spot.category) ? base + 200 : base;
}

// position：{ lat, lng, accuracy }（Geolocation API の coords から受け取る）
// 戻り値の result：
//   no-location … このスポットは位置の詳細が不明（GPS では確かめられない）
//   inaccurate  … 位置の誤差が大きく、確かめられなかった
//   ok          … 近くにいる（チェックインできる）
//   far         … 離れている
export function judgeCheckIn(spot, position) {
  if (!spot || spot.precision === "unknown" || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return { result: "no-location" };
  const accuracy = Number.isFinite(position?.accuracy) ? position.accuracy : Infinity;
  if (!Number.isFinite(position?.lat) || !Number.isFinite(position?.lng) || accuracy > CHECKIN_MAX_ACCURACY_METERS) {
    return { result: "inaccurate", accuracy };
  }
  const distance = distanceMeters(position, spot);
  const radius = checkInRadiusMeters(spot);
  const allowed = radius + Math.min(accuracy, CHECKIN_ACCURACY_ALLOWANCE_MAX);
  return { result: distance <= allowed ? "ok" : "far", distance, accuracy, radius, allowed };
}
