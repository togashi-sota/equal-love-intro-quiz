// 【v470 係B＋C】聖地巡礼プランナーの中身（js/seichiPlannerFacets.js・js/seichiPlanner.js・js/seichiPlanSanitize.js・js/seichiStore.js の plan 欄）のテスト
// 依頼：C:\EqualLove-ai-lab\v470\REQUEST_2026-12-27_seichi_planner.md（本人の依頼 16 の確かめるケース）・設計：v470\DESIGN.md 1
// 記録：C:\EqualLove-ai-lab\v470\core\NOTES.md（巡回順の比べ方と結果）・READY.md（使える関数）
// ・日付は今日の日付を使わず、決まった日（TODAY）を渡す（日がたってもテストの結果が変わらないように）
// ・実データ（586 か所）と、作った小さなデータ（距離・期間・座標なしなどを狙って作る）の両方で確かめる
import { assertEqual } from "./test-utils.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import { distanceMeters } from "../js/seichiSchema.js";
import { createSeichiStore, createMemoryStorage, sanitizeSeichiState, mergeSeichiStates, SEICHI_STORAGE_KEY } from "../js/seichiStore.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import {
  PLANNER_KIND_FACETS,
  PLANNER_SOURCE_FACETS,
  PLANNER_HOURS_NOTICE,
  kindFacetsOf,
  sourceFacetsOf,
  plannerEligibility,
  filterPlannerEntries,
  buildPlannerAreas,
  newSpotsFeed,
  PLANNER_AREA_LANDMARK_CATEGORIES,
  PLANNER_AREA_NAME_RADIUS_METERS,
} from "../js/seichiPlannerFacets.js";
import {
  PLANNER_TIME_PRESETS,
  PLANNER_TEMPLATES,
  PLANNER_MODES,
  DEFAULT_STAY_MINUTES,
  estimateLeg,
  planRoute,
  planBeforeLive,
  listLiveBeforeOptions,
  replanFromHere,
  buildPlanMapsLinks,
  planToSaved,
  nearestNeighbourOrder,
  twoOptOrder,
  bruteForceOrder,
  orderCost,
  clockToMinutes,
  minutesToClock,
  formatPlanMinutes,
  WALK_FAR_METERS,
} from "../js/seichiPlanner.js";
import { seededRandom } from "../js/seichiPick.js";

const TODAY = "2026-12-27";
const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS, today: TODAY });
const AREAS = buildPlannerAreas(INDEX, { today: TODAY });
const SHIBUYA = AREAS.clusters.find((area) => area.city === "渋谷区");

// ---- 作った小さなデータ ----
const BASE = { lat: 35.66, lng: 139.7 };
// 基準から北へ north m・東へ east m の点
function offset(north, east) {
  return { lat: BASE.lat + north / 111320, lng: BASE.lng + east / (111320 * Math.cos((BASE.lat * Math.PI) / 180)) };
}
function mkSpot(spotId, north, east, extra = {}) {
  const point = offset(north, east);
  return {
    spotId,
    name: `テスト${spotId}`,
    prefecture: "東京都",
    city: "渋谷区",
    address: null,
    lat: point.lat,
    lng: point.lng,
    precision: "area",
    category: "sightseeing",
    groups: ["equal-love"],
    status: "confirmed",
    evidence: "テスト",
    visit: "ok",
    cautions: [],
    closed: null,
    sources: [{ label: "公式", url: "https://equal-love.jp/news/detail/1", kind: "official" }],
    lastChecked: "2026-12-01",
    confirmScope: "featured",
    addedOn: "2026-12-03",
    addedIn: "v428",
    ...extra,
  };
}
function mkAppearance(spotId, extra = {}) {
  return { appearanceId: `${spotId}--a`, spotId, kind: "youtube", title: "テスト", date: "2025-01-01", songIds: [], memberIds: [], liveId: null, url: null, status: "confirmed", evidenceKind: "official-statement", sources: [], addedOn: "2026-12-03", addedIn: "v428", ...extra };
}
function mkIndex(spots, appearances = []) {
  return buildSeichiIndex({ spots, appearances, lives: LIVE_EVENTS, today: TODAY });
}
// 格子に並べた n か所（間 step m）
function gridSpots(n, step = 300, prefix = "g") {
  const spots = [];
  for (let i = 0; i < n; i += 1) spots.push(mkSpot(`${prefix}${i}`, Math.floor(i / 4) * step, (i % 4) * step));
  return spots;
}

function runPresetTests() {
  assertEqual(PLANNER_TIME_PRESETS.map((item) => item.minutes), [30, 60, 120, 180, 240, 480], "プランナー：時間の選び方は 30分・1時間・2時間・3時間・半日（4時間）・1日（8時間）");
  assertEqual(PLANNER_MODES.map((item) => item.id), ["walking", "transit", "driving"], "プランナー：移動は徒歩・電車バス＋徒歩・車");
  assertEqual(PLANNER_TEMPLATES.map((item) => item.id), ["short-1h", "walk-2h", "half-day", "full-day", "oshi", "mv", "sns", "recent", "live-before"], "プランナー：テンプレート 9 つ（依頼 5 の例と同じ）");
  assertEqual(PLANNER_TEMPLATES.find((item) => item.id === "live-before").marginMinutes, 60, "テンプレート：ライブ前は余裕 60 分");
  // 最近追加は 7 日（30 日だと addedOn が 12-03 以降の全件になる）。v470 で入った 2026-12-27 の場所が入る
  const recent = PLANNER_TEMPLATES.find((item) => item.id === "recent");
  const recentIds = new Set(filterPlannerEntries(INDEX, recent.conditions, { today: TODAY }).entries.map((row) => row.entry.id));
  const all = filterPlannerEntries(INDEX, {}, { today: TODAY }).entries.length;
  assertEqual([recent.conditions.recentDays, ["tohocinemas-hibiya", "suntory-hall", "nippon-budokan"].every((id) => recentIds.has(id)), recentIds.size < all], [7, true, true], "テンプレート：最近追加は 7 日。2026-12-27 に入った場所（TOHOシネマズ 日比谷・サントリーホールなど）が入り、全件にはならない");
  assertEqual(
    [DEFAULT_STAY_MINUTES({ spot: { category: "mv-location" } }), DEFAULT_STAY_MINUTES({ spot: { category: "cafe" } }), DEFAULT_STAY_MINUTES({ spot: { category: "shop" } }), DEFAULT_STAY_MINUTES({ spot: { category: "sightseeing" } }), DEFAULT_STAY_MINUTES({ spot: { category: "collab-shop" } }), DEFAULT_STAY_MINUTES({ spot: { category: "live-venue" } })],
    [10, 30, 20, 30, 30, 10],
    "滞在の目安：撮影だけ 10・カフェ 30・お店 20・観光地 30・コラボ 30・会場 10（DESIGN 1-2）",
  );
  assertEqual([clockToMinutes("15:00"), clockToMinutes("25:00"), minutesToClock(900), minutesToClock(1500), formatPlanMinutes(75)], [900, null, "15:00", "翌01:00", "1時間15分"], "時刻：HH:MM と分の行き来");
}

function runEstimateTests() {
  const a = offset(0, 0);
  const b = offset(800, 0);
  const walk = estimateLeg(a, b, "walking");
  assertEqual([walk.estimate, /^目安 約\d+分（直線 0\.8km）$/.test(walk.label), walk.minutes.low <= walk.minutes.mid && walk.minutes.mid <= walk.minutes.high], [true, true, true], "目安：徒歩は「目安 約N分（直線 0.8km）」・low≦mid≦high");
  assertEqual(Math.round(walk.minutes.mid), Math.round((800 * 1.3) / 75), "目安：徒歩は直線×1.3 を分速 75m");
  const short = estimateLeg(a, b, "transit");
  assertEqual([short.mode, short.walkedInstead, short.label.includes("徒歩")], ["walking", true, true], "目安：電車・バスでも 1km 未満は歩く（徒歩の目安）");
  const far = estimateLeg(a, offset(6000, 0), "transit");
  assertEqual([far.mode, /^目安 \d+分〜\d+分$/.test(far.label), far.minutes.high - far.minutes.low >= 10], ["transit", true, true], "目安：電車・バスは必ず幅で出す（待ち・乗り換え 10〜20 分を含む）");
  const car = estimateLeg(a, offset(6000, 0), "driving");
  assertEqual([car.mode, car.label.includes("〜"), car.minutes.low >= 5], ["driving", true, true], "目安：車も幅（駐車 5〜15 分を含む）");
  assertEqual([estimateLeg(a, offset(3500, 0), "walking").tooFarToWalk, estimateLeg(a, offset(2500, 0), "walking").tooFarToWalk, WALK_FAR_METERS], [true, false, 3000], "目安：徒歩で直線 3km を超える区間は「徒歩では遠い」");
  assertEqual(estimateLeg(a, offset(40000, 0), "transit").longDistance, true, "目安：30km を超える区間は「目安が大きく外れることがある」印");
  // 座標が無いときは目安を作らない（移動時間が取得できない場合）
  assertEqual([estimateLeg(a, null, "walking"), estimateLeg({ lat: null, lng: 139 }, b, "transit"), estimateLeg(a, { lat: NaN, lng: 1 }, "driving")], [null, null, null], "目安：座標の無い区間は null（架空の時間を作らない）");
}

function runFacetTests() {
  assertEqual(PLANNER_KIND_FACETS.map((item) => item.id), ["mv", "youtube", "visited", "live", "event", "media", "collab", "exhibition"], "種類の軸：8つ（依頼 4）");
  assertEqual(PLANNER_SOURCE_FACETS.map((item) => item.id), ["x", "instagram", "youtube", "official", "media", "other"], "情報源の軸：6つ（依頼 4）");
  // MV 撮影地で、メンバーの Instagram にも出た場所は、種類 mv と情報源 instagram の両方に入る
  const spots = [mkSpot("both", 0, 0, { category: "mv-location" }), mkSpot("ig", 100, 0, { category: "cafe" }), mkSpot("plain", 200, 0, { category: "cafe", sources: [{ label: "店", url: "https://example.com/", kind: "facility" }] })];
  const apps = [
    mkAppearance("both", { kind: "mv", evidenceKind: "on-screen", post: { url: "https://www.instagram.com/p/abc/", author: "メンバー", postedAt: "2026-12-20", platform: "instagram", accessible: true } }),
    mkAppearance("ig", { kind: "sns", evidenceKind: "member-post", posts: [{ url: "https://www.instagram.com/p/def/", author: "メンバー", postedAt: "2026-11-01", platform: "instagram", accessible: true }] }),
    mkAppearance("plain", { kind: "tv" }),
  ];
  const index = mkIndex(spots, apps);
  const both = index.byId.get("both");
  assertEqual([kindFacetsOf(both).includes("mv"), sourceFacetsOf(both).includes("instagram")], [true, true], "種類と情報源は別の軸：MV撮影地で Instagram にも出た場所は両方に入る");
  assertEqual(kindFacetsOf(index.byId.get("ig")), ["visited"], "種類：本人の投稿が根拠の場所は「メンバーが訪れた場所」");
  assertEqual(sourceFacetsOf(index.byId.get("plain")), ["media"], "情報源：テレビの登場は「テレビ・雑誌」");
  const plainOther = mkIndex([mkSpot("p2", 0, 0, { category: "cafe", sources: [{ label: "店", url: "https://example.com/", kind: "facility" }] })], [mkAppearance("p2", { kind: "event" })]);
  assertEqual(sourceFacetsOf(plainOther.byId.get("p2")), ["other"], "情報源：どれにも入らない場所は「その他」");
  const ids = (result) => result.entries.map((row) => row.entry.id).sort();
  assertEqual(ids(filterPlannerEntries(index, { kinds: ["mv"], sources: ["instagram"] }, { today: TODAY })), ["both"], "絞り込み：種類と情報源は「かつ」");
  assertEqual(ids(filterPlannerEntries(index, { kinds: ["mv", "visited"] }, { today: TODAY })), ["both", "ig"], "絞り込み：同じ軸の中は「どれか」");
  // 実データ：MV 撮影地の場所は X・Instagram の条件と組み合わせられる（件数が「かつ」で減る）
  const mv = filterPlannerEntries(INDEX, { kinds: ["mv"], confirmedOnly: false }, { today: TODAY }).entries.length;
  const mvSns = filterPlannerEntries(INDEX, { kinds: ["mv"], sources: ["x", "instagram"], confirmedOnly: false }, { today: TODAY }).entries.length;
  assertEqual([mv > 0, mvSns <= mv], [true, true], "実データ：MV撮影地 × X・Instagram は MV撮影地より少ないか同じ");
  // メンバー・推しメン・曲・行きたい・行ったことがない
  const memberSpots = [mkSpot("m1", 0, 0), mkSpot("m2", 100, 0)];
  const memberIndex = mkIndex(memberSpots, [mkAppearance("m1", { memberIds: ["noguchi-iori"], songIds: ["love"] }), mkAppearance("m2", { memberIds: ["oba-hana"] })]);
  assertEqual(ids(filterPlannerEntries(memberIndex, { memberIds: ["noguchi-iori"] }, { today: TODAY })), ["m1"], "絞り込み：メンバー");
  assertEqual(ids(filterPlannerEntries(memberIndex, { oshi: true }, { today: TODAY, oshiIds: ["oba-hana"] })), ["m2"], "絞り込み：推しメン（端末の推しメンを渡す）");
  assertEqual(ids(filterPlannerEntries(memberIndex, { oshi: true }, { today: TODAY, oshiIds: [] })), [], "絞り込み：推しメンが決まっていなければ 0 か所（全員の場所にしない）");
  assertEqual(ids(filterPlannerEntries(memberIndex, { songIds: ["love"] }, { today: TODAY })), ["m1"], "絞り込み：曲");
  const state = { wish: { m2: 1 }, visits: [{ visitId: "v-1111", spotId: "m1", date: "2026-12-01", method: "manual", memo: "", createdAt: 1 }] };
  assertEqual([ids(filterPlannerEntries(memberIndex, { wishOnly: true }, { today: TODAY, state })), ids(filterPlannerEntries(memberIndex, { unvisitedOnly: true }, { today: TODAY, state }))], [["m2"], ["m2"]], "絞り込み：行きたいだけ・行ったことがない");
}

function runEligibilityTests() {
  // 実データ：訪問をおすすめしない・閉店・座標なし・海外は入れない（理由つき）
  const all = filterPlannerEntries(INDEX, { confirmedOnly: false }, { today: TODAY });
  assertEqual([all.excluded["no-visit"] > 0, all.excluded.closed > 0, all.excluded["no-coords"] > 0], [true, true, true], "実データ：no-visit・閉店・座標なしは理由つきで外す");
  const ids = new Set(all.entries.map((row) => row.entry.id));
  assertEqual([ids.has("asaka-history-museum"), ids.has("chitose-outlet-mall-rera"), ids.has("old-temiya-line"), ids.has("pier2-art-center")], [false, false, false, false], "実データ：no-visit・閉店・座標なし・海外の場所はプランに入らない");
  const tw = filterPlannerEntries(INDEX, { area: { type: "country", code: "TW" }, confirmedOnly: false }, { today: TODAY });
  assertEqual(tw.entries.some((row) => row.entry.id === "pier2-art-center"), true, "海外：エリアにその国を選んだときだけ入る");
  assertEqual(all.entries.every((row) => row.entry.located), true, "実データ：入る場所はすべて地図にピンを出せる場所");
  // 推定は既定で入れない・頼めば札つきで入る
  const confirmed = filterPlannerEntries(INDEX, {}, { today: TODAY });
  assertEqual([confirmed.entries.every((row) => row.entry.spot.status === "confirmed"), confirmed.excluded.estimated > 0], [true, true], "推定：既定では入れない（理由 estimated で数える）");
  const withEstimated = all.entries.filter((row) => row.entry.spot.status === "fan-probable");
  assertEqual([withEstimated.length > 0, withEstimated.every((row) => row.notes.some((note) => note.id === "estimated"))], [true, true], "推定：「推定も含める」で入り、札 estimated が付く");
  // 座標が不明な場所
  const unknown = mkIndex([mkSpot("u1", 0, 0, { precision: "unknown", lat: null, lng: null })]);
  assertEqual(plannerEligibility(unknown.byId.get("u1"), { today: TODAY }).reasons.map((r) => r.id), ["no-coords"], "座標が不明：理由 no-coords で入れない");
  // 営業時間・開催期間が不明
  const hours = mkIndex([mkSpot("h1", 0, 0, { cautions: ["営業時間は公式で確認", "撮影は周りの人に配慮"] }), mkSpot("h2", 100, 0)]);
  const hoursNotes = plannerEligibility(hours.byId.get("h1"), { today: TODAY }).notes.filter((note) => note.id === "hours");
  assertEqual(hoursNotes.map((note) => note.text), ["営業時間は公式で確認"], "営業時間：注意書きの営業・休館などの文だけをそのまま出す（時刻は作らない）");
  assertEqual(plannerEligibility(hours.byId.get("h2"), { today: TODAY }).notes, [], "営業時間：注意書きが無い場所に札は付けない（決まりの文は warnings で必ず出す）");
  const plan = planRoute({ candidates: hours.entries, mode: "walking", budgetMinutes: 120, today: TODAY });
  assertEqual(plan.warnings.find((item) => item.id === "hours")?.text, PLANNER_HOURS_NOTICE, "営業時間：プランには「営業時間はアプリに登録がありません」を必ず出す");
  // 期間限定：終わった／始まる前／開催中
  const limited = mkIndex([mkSpot("c1", 0, 0, { category: "collab-shop" }), mkSpot("c2", 100, 0, { category: "collab-shop" })], [mkAppearance("c1", { kind: "collab", date: "2027-01-08", endDate: "2027-01-20" }), mkAppearance("c2", { kind: "collab", date: "2027-01-08", endDate: "2027-01-20" }), { ...mkAppearance("c2", { kind: "tv", date: "2024-05-01" }), appearanceId: "c2--b" }]);
  const c1 = limited.byId.get("c1");
  assertEqual(plannerEligibility(c1, { today: "2027-01-21" }).reasons.map((r) => r.id), ["ended"], "期間限定：期間が終わった登場しかない場所は入れない（ended）");
  assertEqual(plannerEligibility(c1, { today: "2027-01-05" }).notes.find((note) => note.id === "limited-from")?.text, "1月8日から1月20日まで", "期間限定：始まる前は「M月D日から」");
  assertEqual(plannerEligibility(c1, { today: "2027-01-10" }).notes.find((note) => note.id === "limited-until")?.text, "1月20日まで", "期間限定：開催中は「M月D日まで」");
  const c2 = plannerEligibility(limited.byId.get("c2"), { today: "2027-01-21" });
  assertEqual([c2.ok, c2.notes.some((note) => note.id === "limited-ended")], [true, true], "期間限定：ほかの登場がある場所は入れる（終わった期間限定の札だけ）");
  // 実データ：コラボの期間（2027-01-08〜01-20）を過ぎた日のプランには、コラボだけの場所が入らない
  const after = filterPlannerEntries(INDEX, { confirmedOnly: false }, { today: "2027-02-01" });
  const during = filterPlannerEntries(INDEX, { confirmedOnly: false }, { today: "2027-01-10" });
  assertEqual([after.excluded.ended > 0, (during.excluded.ended ?? 0) < after.excluded.ended], [true, true], "実データ：期間が終わったコラボの場所は、終わった後の日だけ外す");
  // 休館中
  const closedIdx = mkIndex([mkSpot("t1", 0, 0, { facilityState: { status: "temporarily-closed", since: "2026-01", reopen: "2027-04" } })]);
  assertEqual(plannerEligibility(closedIdx.byId.get("t1"), { today: TODAY }).reasons.map((r) => r.id), ["temporarily-closed"], "休館中の場所は入れない");
  // 外から見るだけ・予約制は入れるが札
  const cond = mkIndex([mkSpot("o1", 0, 0, { visit: "outside-only" }), mkSpot("r1", 100, 0, { visitCondition: "reservation" })]);
  assertEqual([plannerEligibility(cond.byId.get("o1"), { today: TODAY }).notes.map((n) => n.id), plannerEligibility(cond.byId.get("r1"), { today: TODAY }).notes.map((n) => n.id)], [["outside-only"], ["reservation"]], "外から見るだけ・予約制：入れるが札を付ける");
  assertEqual(filterPlannerEntries(cond, { publicOnly: true }, { today: TODAY }).entries.length, 0, "「一般の人が訪問可能な場所」：外から見るだけ・予約制を外す");
}

function runAreaTests() {
  assertEqual([AREAS.clusters.length >= 5, AREAS.clusters.every((area) => area.count >= 6)], [true, true], "おすすめエリア：データから作り、確認済みで入れられる場所が 6 か所以上のまとまりだけ");
  assertEqual(Boolean(SHIBUYA) && SHIBUYA.name.startsWith("渋谷区（"), true, "おすすめエリア：渋谷のまとまりがあり、名前は「市区町村（代表の場所のあたり）」");
  const cities = new Set(AREAS.clusters.map((area) => area.city));
  assertEqual([cities.has("新宿区"), cities.has("台東区")], [true, true], "おすすめエリア：新宿・浅草もデータから出る");
  // 中心は実在の聖地の座標（手で入れた駅の座標ではない）
  assertEqual(AREAS.clusters.every((area) => INDEX.byId.get(area.centerSpotId)?.spot.lat === area.center.lat), true, "おすすめエリア：中心は登録済みの聖地の座標");
  assertEqual(AREAS.prefectures.every((pref) => pref.countWithEstimated > 0 && pref.cities.every((city) => city.countWithEstimated > 0)), true, "都道府県・市区町村の一覧：0 か所は出さない");
  const tokyo = AREAS.prefectures.find((pref) => pref.name === "東京都");
  assertEqual(filterPlannerEntries(INDEX, { area: { type: "prefecture", name: "東京都" } }, { today: TODAY }).entries.length, tokyo.count, "都道府県の数は、その都道府県で絞り込んだ数と同じ（確認済み）");
  const shibuya = filterPlannerEntries(INDEX, { area: { type: "cluster", id: SHIBUYA.id } }, { today: TODAY, areas: AREAS });
  assertEqual(shibuya.entries.length, SHIBUYA.count, "おすすめエリアの数は、そのエリアで絞り込んだ数と同じ");
  assertEqual(filterPlannerEntries(INDEX, { area: { type: "cluster", id: "area-no-such-place" } }, { today: TODAY, areas: AREAS }).entries.length, 0, "無いエリアは 0 か所（全国にしない）");
  // 呼び名：代表はよく知られた所（観光地・ライブ会場・イベント会場・施設を先に、その中で登場の多い順・同じなら spotId の順）
  const shibuyaRep = INDEX.byId.get(SHIBUYA.representativeSpotId).spot;
  assertEqual([PLANNER_AREA_LANDMARK_CATEGORIES.includes(shibuyaRep.category), ["restaurant", "cafe", "shop"].includes(shibuyaRep.category), SHIBUYA.name], [true, false, `渋谷区（${shibuyaRep.name}のあたり）`], "呼び名：渋谷のまとまりは飲食店・お店の名前にならない（目印になる場所の名前）");
  const shibuyaCenter = INDEX.byId.get(SHIBUYA.centerSpotId).spot;
  assertEqual([PLANNER_AREA_NAME_RADIUS_METERS, distanceMeters(shibuyaCenter, shibuyaRep) <= 600, SHIBUYA.representativeSpotId === "japan-national-stadium", SHIBUYA.name.includes("国立競技場")], [600, true, false, false], "呼び名：渋谷のまとまりの名前は中心から 600m 以内の場所（端の国立競技場にしない）");
  assertEqual(AREAS.clusters.every((area) => distanceMeters(INDEX.byId.get(area.centerSpotId).spot, INDEX.byId.get(area.representativeSpotId).spot) <= 600), true, "呼び名：どのエリアも代表は中心から 600m 以内");
  assertEqual(AREAS.clusters.every((area) => SEICHI_SPOTS.some((spot) => spot.spotId === area.representativeSpotId && area.name.includes(`（${spot.name}のあたり）`))), true, "呼び名：データにある場所の名前だけを使う（地名・駅名を作らない）");
  // 決まった順：目印の場所 → 登場の数 → spotId（作ったデータで確かめる）
  const nameIdx = mkIndex(
    [mkSpot("n-cafe", 0, 0, { category: "cafe" }), mkSpot("n-b-hall", 100, 0, { category: "live-venue" }), mkSpot("n-a-hall", 200, 0, { category: "event-venue" }), mkSpot("n-shop", 300, 0, { category: "shop" }), mkSpot("n-shop2", 0, 100, { category: "shop" }), mkSpot("n-shop3", 0, 200, { category: "shop" })],
    [mkAppearance("n-cafe"), { ...mkAppearance("n-cafe"), appearanceId: "n-cafe--b" }, { ...mkAppearance("n-cafe"), appearanceId: "n-cafe--c" }, mkAppearance("n-b-hall"), mkAppearance("n-a-hall")],
  );
  const nameAreas = buildPlannerAreas(nameIdx, { today: TODAY });
  assertEqual([nameAreas.clusters.length, nameAreas.clusters[0]?.representativeSpotId, nameAreas.clusters[0]?.name], [1, "n-a-hall", "渋谷区（テストn-a-hallのあたり）"], "呼び名：登場の多いカフェより会場を先に、会場どうしは登場の数→spotId の順");
  assertEqual(JSON.stringify(buildPlannerAreas(nameIdx, { today: TODAY })) === JSON.stringify(nameAreas), true, "呼び名：同じデータなら同じ名前");
  const noLandmark = buildPlannerAreas(mkIndex(gridSpots(6, 200, "c").map((spot) => ({ ...spot, category: "cafe" })), [mkAppearance("c3"), { ...mkAppearance("c3"), appearanceId: "c3--b" }]), { today: TODAY });
  assertEqual(noLandmark.clusters[0]?.representativeSpotId, "c3", "呼び名：目印の場所が無いまとまりは登場のいちばん多い場所");
  const near = filterPlannerEntries(INDEX, { area: { type: "near", spotId: "harajuku-takeshita-dori", radiusKm: 1 } }, { today: TODAY });
  assertEqual(near.entries.length > 0, true, "登録済みの場所の周辺（原宿・竹下通りの 1km）");
}

function runPlanTests() {
  const shibuya = filterPlannerEntries(INDEX, { area: { type: "cluster", id: SHIBUYA.id } }, { today: TODAY, areas: AREAS }).entries;
  let previous = 0;
  [60, 120, 240, 480].forEach((minutes) => {
    const plan = planRoute({ candidates: shibuya, mode: "walking", budgetMinutes: minutes, today: TODAY, index: INDEX });
    const inBudget = plan.totals.total.mid * 1.1 <= minutes + 0.5;
    assertEqual([plan.order.length > 0, inBudget, plan.fits !== "no", plan.order.length >= previous], [true, true, true, true], `プラン：渋谷・徒歩 ${minutes} 分（目安の合計＋余裕が時間内・時間が長いほど多いか同じ）`);
    assertEqual(plan.legs.every((leg) => leg.label.startsWith("目安")), true, `プラン：${minutes} 分の区間の時間はすべて「目安」と書く`);
    assertEqual(plan.warnings.some((item) => item.id === "estimate"), true, `プラン：${minutes} 分に「直線距離からの目安」の注意`);
    previous = plan.order.length;
  });
  ["transit", "driving"].forEach((mode) => {
    [120, 240, 480].forEach((minutes) => {
      const plan = planRoute({ candidates: shibuya, mode, budgetMinutes: minutes, today: TODAY, index: INDEX });
      assertEqual([plan.order.length > 0, plan.totals.total.low <= plan.totals.total.mid && plan.totals.total.mid <= plan.totals.total.high, ["yes", "maybe"].includes(plan.fits)], [true, true, true], `プラン：渋谷・${mode} ${minutes} 分（幅のある目安・fits は yes か maybe）`);
    });
  });
  // fits の決め方
  const grid = mkIndex(gridSpots(8));
  const tight = planRoute({ candidates: grid.entries, mode: "walking", budgetMinutes: 60, today: TODAY });
  assertEqual(tight.fits === "yes" ? tight.totals.total.high <= 60 : tight.totals.total.mid <= 60, true, "fits：yes は遅い方の目安でも時間内、maybe は真ん中の目安で時間内");
  // 5km 離れた2か所を電車で：真ん中の目安では入るが、遅い方の目安では入らない → maybe と「Google マップで確かめて」
  const twoFar = mkIndex([mkSpot("f0", 0, 0), mkSpot("f1", 5000, 0)]);
  const maybe = planRoute({ mustIds: ["f0", "f1"], optionalIds: [], index: twoFar, mode: "transit", budgetMinutes: 53, stays: { f0: 10, f1: 10 }, today: TODAY });
  assertEqual([maybe.fits, maybe.totals.total.mid <= 53, maybe.totals.total.high > 53, maybe.warnings.some((item) => item.id === "check-maps")], ["maybe", true, true, true], "fits：遅い方の目安で超えるときは maybe・Google マップで確かめる案内（断定しない）");
  // 0 か所
  const empty = planRoute({ candidates: [], mode: "walking", budgetMinutes: 60, today: TODAY });
  assertEqual([empty.order, empty.fits, empty.warnings.some((item) => item.id === "empty")], [[], "empty", true], "0 か所：並べる場所が無いと fits empty と「条件に合う聖地がありません」");
  assertEqual(filterPlannerEntries(INDEX, { songIds: ["no-such-song"] }, { today: TODAY }).entries.length, 0, "0 か所：当たる曲が無い条件");
  // 座標が不明な場所を必ず行く場所に選んだ
  const mixed = mkIndex([...gridSpots(3), mkSpot("nocoord", 0, 0, { precision: "unknown", lat: null, lng: null })]);
  const withUnknown = planRoute({ mustIds: ["g0", "nocoord"], optionalIds: [], index: mixed, mode: "walking", budgetMinutes: 60, today: TODAY });
  assertEqual([withUnknown.order, withUnknown.dropped], [["g0"], [{ spotId: "nocoord", reason: "no-coords", must: true }]], "座標が不明な場所：必ず行く場所に選んでも並べず、理由つきで外す");
  // 徒歩では回れない場所
  const farIndex = mkIndex([mkSpot("near1", 0, 0), mkSpot("near2", 300, 0), mkSpot("far1", 5000, 0)]);
  const farMust = planRoute({ mustIds: ["near1", "far1"], optionalIds: [], index: farIndex, mode: "walking", budgetMinutes: 480, today: TODAY });
  assertEqual([farMust.legs.some((leg) => leg.tooFarToWalk), farMust.warnings.some((item) => item.id === "walk-far")], [true, true], "徒歩では遠い：必ず行く場所の区間が 3km を超えると「徒歩では遠い」の注意");
  const farOptional = planRoute({ candidates: farIndex.entries, mode: "walking", budgetMinutes: 480, today: TODAY });
  assertEqual(farOptional.order.includes("far1"), false, "徒歩では遠い：時間があれば行く場所のために 3km を超える区間は作らない");
  assertEqual(planRoute({ candidates: farIndex.entries, mode: "transit", budgetMinutes: 480, today: TODAY }).order.includes("far1"), true, "電車・バスなら遠い場所も入る");
  // 選んだ場所が時間内に回れない
  const over = planRoute({ mustIds: ["g0", "g3", "g4", "g7"], optionalIds: ["g1"], index: grid, mode: "walking", budgetMinutes: 30, stays: { g0: 20, g3: 20, g4: 20, g7: 20 }, today: TODAY });
  assertEqual([over.fits, over.warnings.some((item) => item.id === "must-over"), over.order.length, over.dropped.some((row) => row.spotId === "g1" && row.reason === "time")], ["no", true, 4, true], "時間内に回れない：必ず行く場所は並べて fits no、時間があれば行く場所は「時間」で外す");
  // 余裕（1割）の分だけ超えるが、目安では時間内：「超えます」と言わない・時間があれば行く場所は足さない
  const edge = planRoute({ mustIds: ["g0", "g1"], optionalIds: ["g2"], index: grid, mode: "walking", budgetMinutes: 58, stays: { g0: 25, g1: 25 }, today: TODAY });
  assertEqual([edge.fits, edge.warnings.some((item) => item.id === "must-over"), edge.order.includes("g2"), edge.totals.total.high <= 58], ["yes", false, false, true], "時間ぎりぎり：余裕の分だけ超えても、目安で時間内なら fits yes（超えたと言わない）。ほかの場所は足さない");
  const suggest = planRoute({ mustIds: ["g0", "g1"], optionalIds: [], index: grid, mode: "walking", budgetMinutes: 30, stays: { g0: 10, g1: 30 }, today: TODAY });
  assertEqual([suggest.fits, suggest.dropSuggestions.map((row) => row.spotId)], ["no", ["g1"]], "時間内に回れない：どれを外すと入るかの案（30 分の g1 を外せば入る。g0 を外しても入らないので案に出さない）");
  // 出発地と目的地が違う
  const startEnd = planRoute({ candidates: grid.entries, start: { type: "spot", spotId: "g0" }, end: { type: "spot", spotId: "g7" }, mode: "walking", budgetMinutes: 240, today: TODAY });
  assertEqual([startEnd.order[0], startEnd.order[startEnd.order.length - 1], startEnd.stops[0].fixed, startEnd.stops[startEnd.stops.length - 1].fixed, startEnd.start, startEnd.end], ["g0", "g7", "start", "end", { type: "spot", spotId: "g0" }, { type: "spot", spotId: "g7" }], "出発地と目的地が違う：最初と最後を固定");
  // 最初の場所に戻る
  const back = planRoute({ candidates: grid.entries, start: { type: "spot", spotId: "g0" }, end: { type: "return" }, mode: "walking", budgetMinutes: 240, today: TODAY });
  assertEqual([back.order[0], back.legs[back.legs.length - 1].toId, back.order.filter((id) => id === "g0").length], ["g0", "g0", 1], "最初の場所に戻る：最後の区間は出発の場所へ（同じ場所を順番に2回入れない）");
  const backNone = planRoute({ candidates: grid.entries, start: { type: "none" }, end: { type: "return" }, mode: "walking", budgetMinutes: 240, today: TODAY });
  assertEqual(backNone.legs[backNone.legs.length - 1].toId, backNone.order[0], "最初の場所に戻る（出発地なし）：1か所目へ戻る区間");
  const sameStartEnd = planRoute({ candidates: grid.entries, start: { type: "spot", spotId: "g0" }, end: { type: "spot", spotId: "g0" }, mode: "walking", budgetMinutes: 120, today: TODAY });
  assertEqual([sameStartEnd.end.type, sameStartEnd.order.filter((id) => id === "g0").length], ["return", 1], "出発地と同じ場所で終わる＝戻る");
  // 現在地から（座標は結果に入れない）
  const here = { lat: 35.661234, lng: 139.701234 };
  const fromHere = planRoute({ candidates: grid.entries, start: { type: "here" }, here, end: { type: "return" }, mode: "walking", budgetMinutes: 120, today: TODAY });
  const text = JSON.stringify(fromHere);
  assertEqual([fromHere.start, fromHere.legs[0].fromHere, fromHere.legs[fromHere.legs.length - 1].toHere, text.includes("35.661234"), text.includes("139.701234"), fromHere.warnings.some((item) => item.id === "return-here")], [{ type: "here" }, true, true, false, false, true], "現在地から：座標は結果のどこにも入らない・現在地へ戻る道は Google マップで確かめる案内");
  // 滞在の変更（5分きざみ）
  const stay = planRoute({ mustIds: ["g0", "g1"], optionalIds: [], index: grid, stays: { g0: 45, g1: 7 }, mode: "walking", budgetMinutes: 120, today: TODAY });
  assertEqual(stay.stops.map((stop) => stop.stayMinutes), [45, 30], "滞在：利用者の値（5分きざみ）を使い、変な値は目安に戻す");
  // 自分で選ぶ（時間を決めない）
  const free = planRoute({ mustIds: ["g5"], optionalIds: ["g0", "g1", "g2", "g3"], index: grid, mode: "walking", budgetMinutes: null, today: TODAY });
  assertEqual([free.order.length, free.fits], [5, "none"], "自分で選ぶ：時間を決めなければ選んだ全部を並べる（fits none）");
  // 新しい聖地が追加された（索引を作り直すと、エリア・絞り込み・新着に出る）
  const center = INDEX.byId.get(SHIBUYA.centerSpotId).spot;
  const added = { ...mkSpot("v470-test-new-spot", 0, 0, { lat: center.lat + 0.001, lng: center.lng, prefecture: "東京都", city: "渋谷区", addedOn: TODAY, addedIn: "v470" }) };
  const index2 = buildSeichiIndex({ spots: [...SEICHI_SPOTS, added], appearances: SEICHI_APPEARANCES, lives: LIVE_EVENTS, today: TODAY });
  const areas2 = buildPlannerAreas(index2, { today: TODAY });
  const shibuya2 = areas2.clusters.find((area) => area.id === SHIBUYA.id);
  assertEqual([shibuya2?.spotIds.includes(added.spotId), filterPlannerEntries(index2, { area: { type: "cluster", id: SHIBUYA.id } }, { today: TODAY, areas: areas2 }).entries.some((row) => row.entry.id === added.spotId)], [true, true], "新しい聖地：索引を作り直すと、おすすめエリアと絞り込みに入る");
  const feed = newSpotsFeed(index2, { today: TODAY, basis: "added", days: 7 });
  const addedItem = feed.find((item) => item.entry.id === added.spotId);
  assertEqual([addedItem?.date, addedItem?.what, addedItem?.dateLabel, feed.findIndex((item) => item.date < TODAY) === -1 || feed.indexOf(addedItem) < feed.findIndex((item) => item.date < TODAY)], [TODAY, "spot", "聖地を登録", true], "新しい聖地：新着（聖地を登録）に今日の日付で出る（前の日の場所より上）。【v471 news】札を「聖地を登録」「登場を追加」に分けた");
}

function runFeedTests() {
  const added7 = newSpotsFeed(INDEX, { today: TODAY, basis: "added", days: 7 });
  const added30 = newSpotsFeed(INDEX, { today: TODAY, basis: "added", days: 30 });
  assertEqual([added7.length > 0, added7.length <= added30.length, added7.every((item) => item.date > "2026-12-20" && item.date <= TODAY)], [true, true, true], "新着（アプリに登録）：7日以内・30日以内（今日を含む）");
  assertEqual(added30.every((item, i) => i === 0 || added30[i - 1].date >= item.date), true, "新着：新しい順");
  const posted = newSpotsFeed(INDEX, { today: TODAY, basis: "posted", days: 365 });
  assertEqual([posted.length > 0, posted.every((item) => ["投稿の公開", "動画の公開"].includes(item.dateLabel))], [true, true], "新着（投稿の公開）：日付の意味を札で分ける（訪問日とは言わない）");
  const ig = newSpotsFeed(INDEX, { today: TODAY, basis: "posted", source: "instagram", days: 3650 });
  assertEqual(ig.every((item) => item.what === "post" && sourceFacetsOf(item.entry).includes("instagram")), true, "新着：Instagram で絞ると Instagram の投稿の日だけ");
  const mv = newSpotsFeed(INDEX, { today: TODAY, basis: "added", source: "mv", days: 30 });
  assertEqual(mv.every((item) => kindFacetsOf(item.entry).includes("mv")), true, "新着：MV で絞る");
  const other = newSpotsFeed(INDEX, { today: TODAY, basis: "added", source: "other", days: 30 });
  assertEqual(other.every((item) => !kindFacetsOf(item.entry).includes("mv") && !sourceFacetsOf(item.entry).some((id) => ["x", "instagram", "youtube"].includes(id))), true, "新着：その他＝X・Instagram・YouTube・MV のどれでもない");
  assertEqual(newSpotsFeed(INDEX, { today: "2027-12-31", basis: "added", days: 7 }).length, 0, "新着：期間に登録が無ければ 0 件");
}

function runSanitizeTests() {
  const grid = mkIndex(gridSpots(6));
  const result = planRoute({ candidates: grid.entries, start: { type: "here" }, here: { lat: 35.66, lng: 139.7 }, end: { type: "last" }, mode: "transit", budgetMinutes: 120, stays: { g0: 15 }, today: TODAY });
  const saved = planToSaved(result, { budgetMinutes: 120, conditions: { area: { type: "here", lat: 35.66, lng: 139.7, radiusKm: 2 }, kinds: ["mv"] }, template: "walk-2h" });
  assertEqual([saved.v, saved.mode, saved.budgetMinutes, saved.start, saved.conditions.area, saved.template], [1, "transit", 120, { type: "here" }, { type: "here", radiusKm: 2 }, "walk-2h"], "保存の形：現在地の座標は残さない（出発地・エリアとも type だけ）");
  assertEqual(sanitizePlan(JSON.parse(JSON.stringify(saved)), { spotIds: result.order }), saved, "保存の形：JSON にして戻しても同じ（往復）");
  assertEqual([sanitizePlan(null), sanitizePlan({ v: 2 }), sanitizePlan([1]), sanitizePlan("x")], [null, null, null, null], "保存の形：使えない値は null");
  const odd = sanitizePlan({ v: 1, mode: "plane", budgetMinutes: 99999, stays: { g0: 7, g1: 15, "Bad Id": 10 }, optionalIds: ["g1", "g1", 3], start: { type: "spot", spotId: "../x" }, end: { type: "spot" }, conditions: { recentDays: 9999, kinds: ["mv", "<script>"] }, live: { liveId: "x", venueSpotId: "y", arriveBy: "25:00" }, extra: "捨てる" });
  assertEqual([odd.mode, odd.budgetMinutes, odd.stays, odd.optionalIds, odd.start, odd.end, odd.conditions.recentDays, odd.conditions.kinds, "live" in odd, "extra" in odd], ["walking", null, { g1: 15 }, ["g1"], { type: "none" }, { type: "last" }, null, ["mv"], false, false], "保存の形：変な値は直すか捨てる");
  const bounds = sanitizePlan({ v: 1, conditions: { area: { type: "bounds", south: 35, west: 139, north: 36, east: 140 } } });
  assertEqual(bounds.conditions.area, { type: "bounds" }, "保存の形：地図の範囲の座標も残さない");
  assertEqual(sanitizePlan({ v: 1, stays: { g0: 10, g9: 10 }, optionalIds: ["g0", "g9"] }, { spotIds: ["g0"] }).optionalIds, ["g0"], "保存の形：ルートに入っていない場所の滞在・時間があればは外す");
}

function runStoreTests() {
  const storage = createMemoryStorage();
  let clock = 1000;
  const store = createSeichiStore(storage, { now: () => (clock += 1000), random: () => 0.5 });
  const old = store.saveRoute({ name: "古いルート", spotIds: ["a-1", "b-2"] });
  assertEqual("plan" in old, false, "記録：プランの無いルートは今までと同じ形");
  const plan = { v: 1, mode: "walking", budgetMinutes: 60, stays: { "a-1": 15 }, optionalIds: ["b-2"], start: { type: "here", lat: 35.1, lng: 139.1 }, end: { type: "last" }, conditions: {} };
  const route = store.saveRoute({ name: "プラン", spotIds: ["a-1", "b-2"], plan });
  assertEqual([route.plan.mode, route.plan.start, JSON.stringify(route).includes("35.1")], ["walking", { type: "here" }, false], "記録：saveRoute に plan を渡すと確かめて保存（現在地の座標は入らない）");
  const reloaded = createSeichiStore(storage);
  assertEqual(reloaded.getRoute(route.routeId).plan, route.plan, "記録：読み込み直しても plan が残る");
  assertEqual(reloaded.getRoute(old.routeId).plan, undefined, "記録：古いルートはそのまま");
  // 今の画面のように plan を渡さずに名前・順番を直しても、plan は残る（入っていない場所の滞在は外れる）
  const renamed = reloaded.saveRoute({ routeId: route.routeId, name: "名前を変えた", spotIds: ["b-2"] });
  assertEqual([renamed.name, renamed.plan?.mode, renamed.plan?.stays, renamed.plan?.optionalIds], ["名前を変えた", "walking", {}, ["b-2"]], "記録：plan を渡さない保存ではプランを残す（外した場所の滞在は消す）");
  const cleared = reloaded.saveRoute({ routeId: route.routeId, name: "外す", spotIds: ["b-2"], plan: null });
  assertEqual("plan" in cleared, false, "記録：plan: null で外す");
  // 写しを返す（画面が書き換えても記録は変わらない）
  const again = reloaded.saveRoute({ routeId: route.routeId, name: "戻す", spotIds: ["a-1"], plan });
  reloaded.getRoute(again.routeId).plan.mode = "driving";
  assertEqual(reloaded.getRoute(again.routeId).plan.mode, "walking", "記録：getRoute は写しを返す");
  // バックアップの復元（足すだけ）で plan が残る
  const incoming = { version: 1, wish: {}, visits: [], routes: [{ routeId: "r-import-1", name: "復元", spotIds: ["c-3"], createdAt: 5, updatedAt: 5, plan: { v: 1, mode: "driving", budgetMinutes: 240, stays: { "c-3": 20 }, optionalIds: [], start: { type: "none" }, end: { type: "return" }, conditions: { kinds: ["mv"] } } }] };
  const merged = mergeSeichiStates(reloaded.snapshot(), incoming);
  const imported = merged.state.routes.find((item) => item.routeId === "r-import-1");
  assertEqual([merged.added.routes, imported.plan.mode, imported.plan.conditions.kinds, imported.plan.end], [1, "driving", ["mv"], { type: "return" }], "記録：バックアップの復元（mergeSeichiStates）で plan が残る");
  const fromStore = reloaded.mergeFrom(incoming);
  assertEqual([fromStore.added.routes, reloaded.getRoute("r-import-1").plan.budgetMinutes], [1, 240], "記録：store.mergeFrom でも plan が残る");
  const broken = sanitizeSeichiState({ routes: [{ routeId: "r-bad-plan", name: "壊れた", spotIds: ["a-1"], createdAt: 1, updatedAt: 1, plan: { v: 99 } }] });
  assertEqual([broken.routes.length, "plan" in broken.routes[0]], [1, false], "記録：壊れた plan は捨て、ルートは残す");
  assertEqual(JSON.parse(storage.getItem(SEICHI_STORAGE_KEY)).routes.every((item) => !JSON.stringify(item).includes("lat")), true, "記録：保存した中身に緯度・経度が無い");
}

function runMapsTests() {
  const grid = mkIndex(gridSpots(7));
  const spots = (ids) => ids.map((id) => grid.byId.get(id));
  const here = { lat: 35.667891, lng: 139.712345 };
  const result = planRoute({ candidates: grid.entries, start: { type: "here" }, here, end: { type: "return" }, mode: "walking", budgetMinutes: 480, today: TODAY });
  const walk = buildPlanMapsLinks(spots(result.order), "walking", result.start, result.end);
  const allUrls = [...walk.routeUrls, ...walk.legs.map((leg) => leg.url)].join(" ");
  assertEqual([allUrls.includes("35.667891"), allUrls.includes("139.712345"), allUrls.includes("origin=") && walk.routeUrls[0].includes("origin="), walk.returnToHere], [false, false, false, true], "Google マップ：現在地の座標は URL に入れない・出発地を書かない（Google マップ側の現在地）");
  assertEqual(walk.routeUrls.length >= 2 && walk.routeUrls.every((url) => (url.match(/%7C/g) ?? []).length <= 2), true, "Google マップ：経由地はスマホで3か所までなので、長いルートは分ける");
  assertEqual(allUrls.split(" ").every((url) => url.startsWith("https://www.google.com/maps/dir/?api=1&")), true, "Google マップ：公式の Google Maps URLs（API キーなし）");
  const transit = buildPlanMapsLinks(spots(["g0", "g1", "g2", "g3"]), "transit", { type: "spot", spotId: "g0" }, { type: "last" });
  assertEqual([transit.perLeg, transit.routeUrls.length, transit.legs.length, transit.legs.every((leg) => leg.url.includes("travelmode=transit") && leg.url.includes("origin="))], [true, 0, 3, true], "Google マップ：電車・バスは区間ごと（経由地を使わない）");
  const none = buildPlanMapsLinks(spots(["g0", "g1"]), "walking", { type: "none" }, { type: "last" });
  assertEqual([none.legs[0].fromId, none.legs[0].url.includes("origin="), none.routeUrls[0].includes("origin=")], [null, false, false], "Google マップ：最初の聖地から（出発地なし）は 1か所目への行き方を現在地から");
  const fromSpot = buildPlanMapsLinks(spots(["g0", "g1", "g2"]), "driving", { type: "spot", spotId: "g0" }, { type: "return" });
  assertEqual([fromSpot.routeUrls.length, fromSpot.routeUrls[0].includes("origin="), fromSpot.legs.length], [1, true, 3], "Google マップ：出発地が聖地なら origin に書く・戻る区間も足す");
  assertEqual(buildPlanMapsLinks([], "walking").legs, [], "Google マップ：0 か所なら何も作らない");
}

function runLiveTests() {
  const options = listLiveBeforeOptions(INDEX, { today: TODAY });
  assertEqual(options.map((item) => item.liveId), ["live-tokyo-dome-announced", "live-nagoya-dome-announced"], "ライブ前：選べるのは発表済みで、会場が聖地につながる公演だけ");
  assertEqual([options[0].venueSpotId, options[0].dates, options[0].note.includes("開演18:00"), options[1].note], ["tokyo-dome", ["2027-01-19", "2027-01-20"], true, null], "ライブ前：会場・日程は公式の公演情報から。時刻は公式の注意書きの文のまま（項目として読まない）");
  assertEqual(listLiveBeforeOptions(INDEX, { today: "2027-03-01" }), [], "ライブ前：終わった公演は出さない");
  assertEqual(planBeforeLive({ index: INDEX, liveId: "live-9th-anniversary-premium-concert", arriveBy: "15:00", startAt: "10:00", today: TODAY }).error, "no-live", "ライブ前：開催済みの公演は選べない");
  assertEqual([planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "9:00", startAt: "10:00", today: TODAY }).error, planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "09:00", startAt: "10:00", today: TODAY }).error], ["bad-time", "time-order"], "ライブ前：時刻の形・順番を確かめる");
  // 到着希望 − 余裕 までに、遅い方の目安（high）でも着く
  let allOnTime = true;
  let anyStops = false;
  const cases = [];
  ["walking", "transit", "driving"].forEach((mode) => {
    [["10:00", "15:00", 60], ["12:00", "15:00", 60], ["13:30", "15:00", 30], ["09:00", "16:00", 90], ["14:00", "15:00", 60]].forEach(([startAt, arriveBy, marginMinutes]) => {
      ["none", "spot"].forEach((startType) => {
        const start = startType === "spot" ? { type: "spot", spotId: "nippon-budokan" } : { type: "none" };
        const plan = planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy, startAt, marginMinutes, mode, start, today: TODAY, areas: AREAS });
        const venue = plan.stops.find((stop) => stop.spotId === "tokyo-dome");
        const arriveHigh = clockToMinutes(startAt) + venue.arriveAfter.high;
        const latest = clockToMinutes(arriveBy) - marginMinutes;
        if (plan.fits === "yes" && arriveHigh > latest) allOnTime = false;
        if (plan.order[plan.order.length - 1] !== "tokyo-dome") allOnTime = false;
        if (plan.fits !== "no" && !plan.arrival.onTime) allOnTime = false;
        if (plan.order.length > 2) anyStops = true;
        cases.push(plan.fits);
      });
    });
  });
  assertEqual([allOnTime, anyStops], [true, true], "ライブ前：最後は会場。fits yes なら遅い方の目安でも「到着希望 − 余裕」までに着く（30 通り）");
  assertEqual(cases.includes("no"), true, "ライブ前：時間が足りない組み合わせは fits no（14:00 出発 → 15:00 到着希望・余裕 60 分など）");
  const noTime = planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "15:00", startAt: "14:00", marginMinutes: 60, mode: "transit", today: TODAY, areas: AREAS });
  assertEqual([noTime.fits, noTime.warnings.some((item) => item.id === "no-time"), noTime.order], ["no", true, ["tokyo-dome"]], "ライブ前：使える時間が 0 なら、聖地を入れず会場だけ・注意を出す");
  const dome = planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "15:00", startAt: "10:00", mode: "transit", today: TODAY, areas: AREAS });
  assertEqual([dome.live.date, dome.live.venueName, dome.arrival.latest, dome.stops[dome.stops.length - 1].stayMinutes, dome.warnings.some((item) => item.id === "start-not-counted")], ["2027-01-19", "東京ドーム", "14:00", 0, true], "ライブ前：ライブの日・会場・着いていたい時刻。会場の滞在は 0 分");
  // ライブの日（2027-01-19）は東京ドームのコラボの期間中なので、コラボの場所が「開催中」として入れる
  const collab = dome.stops.find((stop) => stop.spotId === "tokyo-dome-city-collab");
  assertEqual(collab ? collab.notes.some((note) => note.id === "limited-until") : true, true, "ライブ前：期間限定はライブの日で判断する（開催中なら「まで」の札）");
  const saved = planToSaved(dome, { budgetMinutes: null, template: "live-before" });
  assertEqual([saved.live.liveId, saved.live.arriveBy, saved.live.marginMinutes, saved.end], ["live-tokyo-dome-announced", "15:00", 60, { type: "spot", spotId: "tokyo-dome" }], "ライブ前：保存の形にライブ・到着希望・余裕を残す");
}

function runReplanTests() {
  const grid = mkIndex(gridSpots(8));
  const plan = planRoute({ candidates: grid.entries, start: { type: "spot", spotId: "g0" }, end: { type: "last" }, mode: "walking", budgetMinutes: 240, today: TODAY });
  const done = plan.order.slice(0, 2);
  const skipped = [plan.order[2]];
  const next = replanFromHere({ previous: plan, doneIds: done, skippedIds: skipped, remainingMinutes: 60, index: grid, today: TODAY });
  assertEqual([next.order.some((id) => done.includes(id) || skipped.includes(id)), next.start, next.totals.total.mid * 1.1 <= 60.5], [false, { type: "spot", spotId: done[1] }, true], "巡礼中：行った・飛ばした場所を除き、最後に行った場所から残りの時間で組み直す");
  const fromHere = replanFromHere({ previous: plan, doneIds: done, remainingMinutes: 120, here: { lat: 35.661, lng: 139.701 }, index: grid, today: TODAY });
  assertEqual([fromHere.start, JSON.stringify(fromHere).includes("35.661")], [{ type: "here" }, false], "巡礼中：［現在地から］組み直しても座標は結果に入らない");
  const store = createSeichiStore(createMemoryStorage());
  const savedRoute = store.saveRoute({ name: "保存", spotIds: plan.order, plan: planToSaved(plan, { budgetMinutes: 240 }) });
  const fromSaved = replanFromHere({ previous: savedRoute, doneIds: [plan.order[0]], remainingMinutes: 480, index: grid, today: TODAY });
  assertEqual(fromSaved.order.length, plan.order.length - 1, "巡礼中：保存したルート（spotIds＋plan）からも組み直せる");
}

function runOrderTests() {
  // 並べ方：8 か所以下は全通りと比べる（最近傍＋2-opt は全通りより長くならず、差は小さい）
  const rand = seededRandom("v470-order-test");
  const pool = filterPlannerEntries(INDEX, { area: { type: "cluster", id: SHIBUYA.id } }, { today: TODAY, areas: AREAS }).entries.map((row) => row.entry);
  let worstGap = 0;
  let sameCount = 0;
  let neverBetterThanBrute = true;
  const rounds = 30;
  for (let k = 0; k < rounds; k += 1) {
    const size = 5 + (k % 4);
    const chosen = [...pool].sort((a, b) => a.id.localeCompare(b.id)).sort(() => rand() - 0.5).slice(0, size);
    const mode = ["walking", "transit", "driving"][k % 3];
    const ctx = { cost: (a, b) => (a === b ? 0 : estimateLeg(chosen[a].spot, chosen[b].spot, mode).minutes.mid), first: null, last: null, cyclic: k % 2 === 0, key: (i) => (i == null ? "" : chosen[i].id) };
    const items = chosen.map((_, i) => i);
    const two = orderCost(twoOptOrder(nearestNeighbourOrder(items, ctx), ctx), ctx);
    const best = orderCost(bruteForceOrder(items, ctx), ctx);
    if (two < best - 1e-6) neverBetterThanBrute = false;
    worstGap = Math.max(worstGap, (two - best) / Math.max(best, 1e-9));
    if (two - best < 1e-6) sameCount += 1;
  }
  assertEqual([neverBetterThanBrute, worstGap <= 0.05, sameCount >= rounds * 0.8], [true, true, true], "並べ方：最近傍＋2-opt は全通り（8か所まで）と比べて差 5% 以内・8 割以上で同じ");
  assertEqual(bruteForceOrder([0, 1, 2, 3, 4, 5, 6, 7, 8], { cost: () => 1, key: String }), null, "並べ方：全通りは 8 か所まで（それより多いと時間がかかる）");
}

function runDeterminismTests() {
  const shibuya = filterPlannerEntries(INDEX, { area: { type: "cluster", id: SHIBUYA.id } }, { today: TODAY, areas: AREAS }).entries;
  const opts = { mode: "transit", budgetMinutes: 240, today: TODAY, index: INDEX, end: { type: "return" } };
  const a = planRoute({ candidates: shibuya, ...opts });
  const b = planRoute({ candidates: shibuya, ...opts });
  const c = planRoute({ candidates: [...shibuya].reverse(), ...opts });
  assertEqual([JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a.order) === JSON.stringify(c.order)], [true, true], "同じ入力なら同じプラン（候補の並びが違っても同じ順番）");
  const live1 = planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "15:00", startAt: "10:00", today: TODAY, areas: AREAS });
  const live2 = planBeforeLive({ index: INDEX, liveId: "live-tokyo-dome-announced", arriveBy: "15:00", startAt: "10:00", today: TODAY, areas: AREAS });
  assertEqual(JSON.stringify(live1) === JSON.stringify(live2), true, "ライブ前も同じ入力なら同じプラン");
  assertEqual(JSON.stringify(buildPlannerAreas(INDEX, { today: TODAY })) === JSON.stringify(AREAS), true, "おすすめエリアも同じデータなら同じ");
}

function runSpeedTests() {
  // 全 586 か所の索引から絞り込み＋プラン（推定も含める・エリアなし＝いちばん重い）。node で 50ms 以内が目標（iPhone は 3〜5 倍遅い）
  const t0 = performance.now();
  const all = filterPlannerEntries(INDEX, { confirmedOnly: false }, { today: TODAY });
  const plan = planRoute({ candidates: all.entries, mode: "transit", budgetMinutes: 480, today: TODAY, index: INDEX });
  const ms = performance.now() - t0;
  assertEqual([plan.order.length > 0, plan.order.length <= 30, plan.candidateCount <= 60], [true, true, true], "速さ：全国から選んでも、まとまりの近い 60 か所までに絞って計算する");
  assertEqual(ms < 1000, true, `速さ：全国の絞り込み＋1日のプランが 1 秒以内（今回 ${Math.round(ms)}ms。NOTES の目安は node で 10〜20ms）`);
}

async function runSwTests() {
  let sw = "";
  try {
    sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  } catch {
    try {
      const fs = await import("node:fs");
      sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
    } catch {
      sw = "";
    }
  }
  assertEqual(["./js/seichiPlanSanitize.js", "./js/seichiPlannerFacets.js", "./js/seichiPlanner.js"].map((file) => sw.includes(`"${file}"`)), [true, true, true], "オフライン：プランナーの中身のファイルを sw.js の一覧に入れた");
}

export async function runSeichiPlannerV470Tests() {
  runPresetTests();
  runEstimateTests();
  runFacetTests();
  runEligibilityTests();
  runAreaTests();
  runPlanTests();
  runFeedTests();
  runSanitizeTests();
  runStoreTests();
  runMapsTests();
  runLiveTests();
  runReplanTests();
  runOrderTests();
  runDeterminismTests();
  runSpeedTests();
  await runSwTests();
}
