// 【v471 planner】聖地巡礼プランナーの改善のテスト（本人の依頼 2026-12-28 の 2〜5）。
//   2：おすすめエリア（巡礼のまとまり js/seichiPlannerZones.js。行政の名前と分ける・数を出す・メンバー／曲から開くときに都道府県で勝手に絞らない）
//   3：何を優先するか（効率重視・ゆったり・推しメン優先・新着優先・未訪問優先。今の planRoute に渡すものを変えるだけ）
//   4：徒歩・電車・車を分けた目安の書き方（電車・車は「回れそう」と言い切らない）・質問AI の所要時間も推定と分かる文
//   5：ライブ前の到着（開場30分前・開演1時間前・時刻を指定。開場が分からない公演は推測しない。間に合うことを保証しない）
// 記録：C:\EqualLove-ai-lab\v471\planner\NOTES.md
// 前半（データ・中身・質問AI）は node でも動く。後半（画面）はブラウザのテストのページの中だけ。
// ・日付は決まった日（TODAY）を渡す（日がたっても結果が変わらないように）。期待は聖地のデータと部品から作る（数を書き写さない）
import { assertEqual } from "./test-utils.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import { distanceMeters } from "../js/seichiSchema.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { sanitizePlan, PLAN_PRIORITIES, PLAN_ARRIVAL_PRESETS } from "../js/seichiPlanSanitize.js";
import { PLANNER_ZONES, PLANNER_ZONE_IDS, PLANNER_ZONE_MIN_SPOTS } from "../js/seichiPlannerZones.js";
import { DEFAULT_PLANNER_CONDITIONS, filterPlannerEntries, buildPlannerAreas, countPlannerAreasFor, recommendedPlannerZones, zoneCirclesOf, newSpotsFeed, plannerEligibility } from "../js/seichiPlannerFacets.js";
import {
  PLANNER_PRIORITIES,
  PLANNER_PRIORITY_IDS,
  plannerPriorityOptions,
  plannerNewSpotIds,
  DEFAULT_STAY_MINUTES,
  PLANNER_MODE_NOTES,
  plannerFitsLabel,
  planRoute,
  planBeforeLive,
  listLiveBeforeOptions,
  liveTimesFromNote,
  liveArrivalChoices,
  LIVE_BEFORE_NOTICE,
  planToSaved,
} from "../js/seichiPlanner.js";
import { QA_PLANNER_PRIORITY_IDS, isValidQaAction } from "../js/qaActions.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { prepareSeichiPlannerForQa, resetSeichiPlannerDataForTest } from "../js/qaSeichiPlanner.js";

const TODAY = "2026-12-28";
const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS, today: TODAY });
const areas = buildPlannerAreas(index, { today: TODAY });
const zoneArea = (id) => ({ type: "zone", id });
const confirmedIn = (conditions) => filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, ...conditions }, { today: TODAY, areas }).entries;

// ---- 2. おすすめエリア ----
function runZoneTableTests() {
  console.log("--- v471 プランナー：おすすめエリア（巡礼のまとまり）の表 ---");
  assertEqual(new Set(PLANNER_ZONE_IDS).size, PLANNER_ZONES.length, "まとまりの id は重ならない");
  const missing = PLANNER_ZONES.flatMap((zone) => zone.anchors.filter((anchor) => !index.byId.get(anchor.spotId)?.located).map((anchor) => `${zone.id}:${anchor.spotId}`));
  assertEqual(missing, [], "まとまりの中心は、どれも座標のある登録済みの聖地（手で作った駅の座標を使わない）");
  // 行政の名前と巡礼のまとまりを分ける：呼び名が都道府県・市区町村の名前そのものにならない
  const adminNames = new Set(index.entries.flatMap((entry) => [entry.spot.prefecture, entry.spot.city].filter(Boolean)));
  assertEqual(PLANNER_ZONES.filter((zone) => adminNames.has(zone.label)).map((zone) => zone.label), [], "呼び名は行政の名前（都道府県・市区町村）と同じにしない");
  assertEqual(PLANNER_ZONES.every((zone) => ["tokyo", "region"].includes(zone.group) && zone.hint && zone.words.every((word) => word.length >= 2)), true, "どのまとまりにも、東京／ほかの地域・どのあたりかの説明・2文字以上の言い方がある");
}

function runZoneCountTests() {
  console.log("--- v471 プランナー：おすすめエリアの数（データから数える） ---");
  const recommended = recommendedPlannerZones(index, { today: TODAY });
  assertEqual(recommended.length > 0 && recommended.every((zone) => zone.count >= PLANNER_ZONE_MIN_SPOTS), true, "画面に出すまとまりは、確認済みでプランに入れられる場所が決まりの数以上");
  assertEqual(recommended.map((zone) => [zone.id, zone.count]), recommended.map((zone) => [zone.id, confirmedIn({ area: zoneArea(zone.id) }).length]), "まとまりの数は、そのまとまりで絞り込んだときの数と同じ");
  const hidden = PLANNER_ZONES.filter((zone) => !recommended.some((item) => item.id === zone.id));
  assertEqual(hidden.every((zone) => confirmedIn({ area: zoneArea(zone.id) }).length < PLANNER_ZONE_MIN_SPOTS), true, "出さないまとまりは、聖地が少ない所だけ");
  const odaiba = recommended.find((zone) => zone.id === "odaiba");
  assertEqual(Boolean(odaiba) && confirmedIn({ area: zoneArea("odaiba") }).every((item) => /港区|江東区/.test(item.entry.spot.city ?? "")), true, "お台場は独立したまとまり（港区・江東区の台場・青海の場所）");
  const shibuya = confirmedIn({ area: zoneArea("shibuya-harajuku") });
  assertEqual([shibuya.some((item) => item.entry.id === "harajuku-takeshita-dori"), shibuya.some((item) => item.entry.id === "shibuya-109")], [true, true], "渋谷・原宿：渋谷駅のあたりと竹下通りの両方が入る");
  // まとまりの中は、どれかの円の中にある・入れてよい場所だけ（閉店・訪問をおすすめしない・海外は入らない）
  const circles = zoneCirclesOf("shibuya-harajuku", index);
  assertEqual(shibuya.every((item) => circles.some((c) => distanceMeters(c.center, item.entry.spot) <= c.radiusMeters) && plannerEligibility(item.entry, { today: TODAY }).ok && !item.entry.overseas), true, "まとまりの中の場所は、円の中で、プランに入れてよい場所だけ");
  assertEqual([confirmedIn({ area: zoneArea("no-such-zone") }).length, zoneCirclesOf("no-such-zone", index)], [0, null], "表に無いまとまりは 0 か所（勝手に全国にしない）");
  // 中心の聖地がデータから消えたときは、その円を使わない（ほかの円だけで数える）
  const fakeIndex = { ...index, byId: new Map([...index.byId].filter(([id]) => id !== "shibuya-109")), entries: index.entries };
  assertEqual(zoneCirclesOf("shibuya-harajuku", fakeIndex).map((c) => c.spotId), ["harajuku-takeshita-dori"], "中心の聖地が無くなった円は使わない");
}

function runNarrowedCountTests() {
  console.log("--- v471 プランナー：メンバー・曲で絞ったときのエリアごとの数 ---");
  const member = MEMBERS.find((m) => index.entries.some((entry) => entry.memberIds.has(m.id)));
  const conditions = { ...DEFAULT_PLANNER_CONDITIONS, memberIds: [member.id] };
  const counts = countPlannerAreasFor(index, conditions, { today: TODAY, areas });
  const all = confirmedIn({ memberIds: [member.id] });
  assertEqual(counts.total, all.length, "全国の数：その人の確認済みでプランに入れられる場所の数");
  assertEqual(counts.zones.map((zone) => zone.count), PLANNER_ZONES.map((zone) => confirmedIn({ memberIds: [member.id], area: zoneArea(zone.id) }).length), "まとまりごとの数：その人の条件で絞った数と同じ");
  assertEqual(counts.prefectures.reduce((sum, pref) => sum + pref.count, 0), counts.total, "都道府県ごとの数を足すと全国の数");
  assertEqual(counts.prefectures.every((pref) => pref.countWithEstimated > 0), true, "0 か所の都道府県は出さない");
  const loose = filterPlannerEntries(index, { ...conditions, confirmedOnly: false }, { today: TODAY, areas }).entries.length;
  assertEqual(counts.totalWithEstimated, loose, "推定も入れた数も出す（［推定の場所も入れる］のとき）");
  const song = SONGS.find((s) => index.entries.some((entry) => entry.songIds.has(s.id) && entry.spot.status === "confirmed"));
  const songCounts = countPlannerAreasFor(index, { ...DEFAULT_PLANNER_CONDITIONS, songIds: [song.id] }, { today: TODAY, areas });
  assertEqual(songCounts.total, confirmedIn({ songIds: [song.id] }).length, "曲で絞ったときも全国の数を出す");
}

// ---- 3. 何を優先するか ----
function runPriorityTests() {
  console.log("--- v471 プランナー：何を優先するか（効率・ゆったり・推しメン・新着・未訪問） ---");
  assertEqual(PLANNER_PRIORITY_IDS, ["standard", ...PLAN_PRIORITIES], "優先の id は保存の決まり（js/seichiPlanSanitize.js）と同じ");
  assertEqual(QA_PLANNER_PRIORITY_IDS, PLAN_PRIORITIES, "質問AI の案内で使える優先の id も同じ");
  assertEqual(PLANNER_PRIORITIES.map((p) => p.id), PLANNER_PRIORITY_IDS, "画面に出す順（おすすめが先頭＝今までと同じ）");
  const candidates = confirmedIn({ area: zoneArea("shibuya-harajuku") });
  const plan = (priority, extra = {}) => {
    const o = plannerPriorityOptions(priority, { candidates, index, today: TODAY, oshiIds: extra.oshiIds ?? [], state: extra.state ?? null, bufferRatio: 0.1 });
    return { o, r: planRoute({ candidates, mode: "walking", budgetMinutes: extra.minutes ?? 240, today: TODAY, index, oshiIds: extra.oshiIds ?? [], state: extra.state ?? null, scoreOf: o.scoreOf, stays: o.stays, bufferRatio: o.bufferRatio, algorithm: o.algorithm }) };
  };
  const standard = plan("standard");
  const plain = planRoute({ candidates, mode: "walking", budgetMinutes: 240, today: TODAY, index, bufferRatio: 0.1 });
  assertEqual(standard.r.order, plain.order, "おすすめ：今までのプランと同じ（何も変えない）");
  // A 効率重視：点数を見ずに時間の増えない所から＝今までより少なくならない
  const efficient = plan("efficient");
  assertEqual([efficient.o.algorithm, efficient.r.order.length >= standard.r.order.length], ["cheapest", true], "効率重視：時間の増えない順に足す選び方で、回る数は減らない");
  // B ゆったり：滞在を約1.5倍（5分きざみ・少なくとも5分長く）・余裕2割
  const relaxed = plan("relaxed");
  assertEqual(candidates.every((item) => relaxed.o.stays[item.entry.id] >= DEFAULT_STAY_MINUTES(item.entry) + 5 && relaxed.o.stays[item.entry.id] % 5 === 0), true, "ゆったり：どの場所も滞在が長くなる（5分きざみ）");
  assertEqual([relaxed.o.bufferRatio, relaxed.r.stops.every((stop) => stop.stayMinutes > stop.defaultStayMinutes), relaxed.r.order.length <= standard.r.order.length], [0.2, true, true], "ゆったり：余裕2割・プランの滞在が長い・回る数は増えない");
  const kept = plannerPriorityOptions("relaxed", { candidates, stays: { [candidates[0].entry.id]: 5 } });
  assertEqual(kept.stays[candidates[0].entry.id], 5, "ゆったり：利用者が決めた滞在はそのまま");
  // C 推しメン優先：推しメンの場所が今まで以上に入る。推しメンがいなければ「できない」と分かる
  const oshiMember = MEMBERS.find((m) => candidates.filter((item) => item.entry.memberIds.has(m.id)).length >= 2);
  if (oshiMember) {
    const count = (r) => r.order.filter((id) => index.byId.get(id).memberIds.has(oshiMember.id)).length;
    const oshi = plan("oshi", { oshiIds: [oshiMember.id], minutes: 120 });
    const base = plan("standard", { oshiIds: [oshiMember.id], minutes: 120 });
    assertEqual([count(oshi.r) >= count(base.r), count(oshi.r) > 0], [true, true], "推しメン優先：推しメンにゆかりのある場所が今まで以上に入る");
    assertEqual(oshi.r.order.length > 0 && oshi.r.order.length >= Math.min(candidates.length, 1), true, "推しメン優先：合わない場所も時間が余れば入る（0か所にしない）");
  }
  assertEqual(plan("oshi").o.missing, "oshi", "推しメンが決まっていないときは missing＝oshi（画面でそう書く）");
  // D 新着優先：新着の判定は新着聖地と同じ関数（newSpotsFeed の 7日）に任せる
  const newIds = plannerNewSpotIds(index, { today: TODAY });
  assertEqual([...newIds].sort(), newSpotsFeed(index, { today: TODAY, basis: "added", source: "all", days: 7 }).map((item) => item.entry.id).sort(), "新着優先：新着の場所は新着聖地（7日）と同じ");
  const fresh = plan("new", { minutes: 120 });
  const inArea = candidates.filter((item) => newIds.has(item.entry.id)).length;
  assertEqual(fresh.o.missing === "new", inArea === 0, "新着優先：エリアに新着が無ければ missing＝new（ふつうの選び方と書く）");
  if (inArea) assertEqual(fresh.r.order.filter((id) => newIds.has(id)).length >= plan("standard", { minutes: 120 }).r.order.filter((id) => newIds.has(id)).length, true, "新着優先：新着の場所が今まで以上に入る");
  // E 未訪問優先：行った場所を後回しにする（行った場所しか無くても0か所にしない）
  const visitedIds = candidates.slice(0, Math.ceil(candidates.length / 2)).map((item) => item.entry.id);
  const state = { wish: {}, visits: visitedIds.map((spotId) => ({ spotId })) };
  const unvisited = plan("unvisited", { state, minutes: 120 });
  const stdVisited = plan("standard", { state, minutes: 120 });
  const visitedCount = (r) => r.order.filter((id) => visitedIds.includes(id)).length;
  assertEqual(visitedCount(unvisited.r) <= visitedCount(stdVisited.r), true, "未訪問優先：行った場所は今まで以上に入らない");
  const allVisited = { wish: {}, visits: candidates.map((item) => ({ spotId: item.entry.id })) };
  assertEqual(plan("unvisited", { state: allVisited, minutes: 60 }).r.order.length > 0, true, "未訪問優先：全部行った場所でも0か所にしない（優先なので）");
  // 保存：優先は plan に残る（おすすめは書かない＝今までのプランと同じ形）
  assertEqual([planToSaved(relaxed.r, { priority: "relaxed" }).priority, "priority" in planToSaved(standard.r, { priority: "standard" })], ["relaxed", false], "保存：優先（おすすめ以外）を残す");
}

// ---- 4. 手段ごとの目安の書き方 ----
function runModeWordingTests() {
  console.log("--- v471 プランナー：徒歩・電車・車の目安の書き方 ---");
  assertEqual(new Set(Object.values(PLANNER_MODE_NOTES)).size, 3, "徒歩・電車・車で別の説明");
  assertEqual([/直線距離/.test(PLANNER_MODE_NOTES.walking), /時刻表/.test(PLANNER_MODE_NOTES.transit) && /乗り換え/.test(PLANNER_MODE_NOTES.transit), /混み具合/.test(PLANNER_MODE_NOTES.driving) && /駐車/.test(PLANNER_MODE_NOTES.driving)], [true, true, true], "徒歩は直線距離から・電車は時刻表と乗り換えを使っていない・車は混み具合と駐車場を使っていない");
  assertEqual([PLANNER_MODE_NOTES.transit, PLANNER_MODE_NOTES.driving].every((text) => /Google マップ/.test(text)), true, "電車・車は Google マップで確かめる案内");
  const yes = ["walking", "transit", "driving"].map((mode) => plannerFitsLabel("yes", mode).text);
  assertEqual([yes.some((text) => /回れそう|回れます|間に合います/.test(text)), /目安/.test(yes[0]), /時刻表|渋滞/.test(yes[1]) && /時刻表|渋滞/.test(yes[2])], [false, true, true], "時間内の札：どの手段でも言い切らない。電車・車は時刻表・渋滞を見ていないと書く");
  assertEqual([plannerFitsLabel("maybe", "transit").kind, /Google マップ/.test(plannerFitsLabel("maybe", "walking").text), plannerFitsLabel("no", "driving").kind, plannerFitsLabel("none", "walking")], ["maybe", true, "no", null], "ぎりぎり・超える・時間を決めていないときの札");
}

// ---- 5. ライブ前の到着 ----
function runLiveArrivalTests() {
  console.log("--- v471 プランナー：ライブ前の到着（開場30分前・開演1時間前・時刻を指定） ---");
  assertEqual(liveTimesFromNote("＝LOVE初の東京ドーム公演。開場16:00／開演18:00（2日間とも）。", { days: 2 }), { doorsOpen: "16:00", start: "18:00" }, "公式の案内の文に1つずつ書かれた開場・開演を読む");
  assertEqual(liveTimesFromNote("開場16:00／開演18:00", { days: 2 }), null, "2日ある公演で「2日間とも」が無ければ使わない（日ごとに違うかもしれない）");
  assertEqual([liveTimesFromNote(null), liveTimesFromNote("開場時間は後日発表")], [null, null], "時刻が書かれていなければ null（推測しない）");
  assertEqual(liveTimesFromNote("昼公演 開場12:00／開演13:00、夜公演 開場17:00／開演18:00"), null, "2回公演（時刻が2つずつ）は使わない");
  assertEqual(liveTimesFromNote("開場16:00（予定）／開演18:00（予定）"), null, "「予定」の時刻は使わない");
  assertEqual(liveTimesFromNote("開場19:00／開演18:00"), null, "開場が開演より後の文は読み違いとして使わない");
  assertEqual(liveTimesFromNote("開演18:00"), { doorsOpen: null, start: "18:00" }, "開演だけ分かるときは開演だけ");
  assertEqual(liveArrivalChoices({ doorsOpen: "16:00", start: "18:00" }).map((c) => [c.id, c.arriveBy]), [["doors-30", "15:30"], ["start-60", "17:00"], ["custom", null]], "選び方：開場30分前 15:30・開演1時間前 17:00・時刻を指定");
  assertEqual(liveArrivalChoices(null).map((c) => c.id), ["custom"], "開場・開演が分からない公演は［時刻を指定］だけ");
  assertEqual(liveArrivalChoices({ doorsOpen: null, start: "18:00" }).map((c) => c.id), ["start-60", "custom"], "開場が分からなければ［開場30分前］は出さない");
  assertEqual(PLAN_ARRIVAL_PRESETS, ["doors-30", "start-60", "custom"], "保存の決まりと同じ選び方");

  const options = listLiveBeforeOptions(index, { today: TODAY });
  const dome = options.find((o) => o.times?.doorsOpen);
  const unknown = options.find((o) => !o.times);
  if (dome) {
    const r = planBeforeLive({ index, liveId: dome.liveId, startAt: "11:00", arrivalPreset: "doors-30", mode: "transit", today: TODAY });
    assertEqual([r.live.arriveBy, r.live.arrivalPreset], [liveArrivalChoices(dome.times)[0].arriveBy, "doors-30"], "開場30分前：公式の開場の時刻から着きたい時刻を決める");
    assertEqual(r.warnings.some((w) => w.id === "live-not-guaranteed" && w.text === LIVE_BEFORE_NOTICE), true, "推定なので間に合うことを保証しない・Google マップで経路を確かめる案内");
    assertEqual(!r.arrival || !r.arrival.onTime || r.arrival.high <= r.arrival.latest, true, "間に合う目安のときは、遅い方の目安でも着いていたい時刻まで（遅刻しない側に倒す）");
    const start60 = planBeforeLive({ index, liveId: dome.liveId, startAt: "11:00", arrivalPreset: "start-60", mode: "walking", today: TODAY });
    assertEqual(start60.live.arriveBy, liveArrivalChoices(dome.times).find((c) => c.id === "start-60").arriveBy, "開演1時間前");
    // 時間がほとんど無いときは「間に合わない」と言う（間に合うように見せない）
    const tight = planBeforeLive({ index, liveId: dome.liveId, startAt: "15:00", arrivalPreset: "doors-30", marginMinutes: 60, mode: "transit", today: TODAY });
    assertEqual([tight.fits, tight.warnings.some((w) => w.id === "no-time")], ["no", true], "時間が足りないときは fits no と「余裕を持って着けない目安」");
  }
  if (unknown) assertEqual(planBeforeLive({ index, liveId: unknown.liveId, startAt: "11:00", arrivalPreset: "doors-30", mode: "transit", today: TODAY }).error, "no-times", "開場が分からない公演で［開場30分前］は使えない（推測しない）");
}

// ---- 保存の形（古いプランも読める） ----
function runSanitizeTests() {
  console.log("--- v471 プランナー：保存の形（まとまり・優先・到着の選び方）と古いプランとの互換 ---");
  const base = { v: 1, mode: "walking", budgetMinutes: 120, stays: {}, optionalIds: [], start: { type: "none" }, end: { type: "last" }, conditions: {} };
  const plan = sanitizePlan({ ...base, conditions: { area: { type: "zone", id: "odaiba" } }, priority: "relaxed", live: { liveId: "live-tokyo-dome-announced", venueSpotId: "tokyo-dome", arriveBy: "15:30", marginMinutes: 60, arrivalPreset: "doors-30" } });
  assertEqual([plan.conditions.area, plan.priority, plan.live.arrivalPreset], [{ type: "zone", id: "odaiba" }, "relaxed", "doors-30"], "まとまり・優先・到着の選び方を残す");
  const bad = sanitizePlan({ ...base, conditions: { area: { type: "zone", id: "../x" } }, priority: "turbo", live: { liveId: "live-x", venueSpotId: "tokyo-dome", arriveBy: "15:30", arrivalPreset: "doors-99" } });
  assertEqual([bad.conditions.area, "priority" in bad, "arrivalPreset" in bad.live], [null, false, false], "知らない値は捨てる（アプリが落ちない）");
  // v470 で保存したプラン（新しい項目なし）は、今までと同じ形のまま
  const old = sanitizePlan({ ...base, conditions: { area: { type: "cluster", id: "area-ishigamaya-goku-burger" } }, template: "walk-2h" });
  assertEqual([old.conditions.area, "priority" in old, old.template], [{ type: "cluster", id: "area-ishigamaya-goku-burger" }, false, "walk-2h"], "v470 のプラン（データのまとまり・優先なし）はそのまま読める");
  // 巡礼ルートに入れて、記録の読み直し（バックアップの復元と同じ道）でも残る
  const storage = createMemoryStorage();
  const store = createSeichiStore(storage);
  const saved = store.saveRoute({ name: "お台場・ゆったり", spotIds: ["fcg-building-odaiba", "diver-city-tokyo-plaza"], plan: { ...base, conditions: { area: { type: "zone", id: "odaiba" } }, priority: "relaxed" } });
  const again = createSeichiStore(storage).getRoute(saved.routeId);
  assertEqual([again.plan.conditions.area, again.plan.priority, again.spotIds], [{ type: "zone", id: "odaiba" }, "relaxed", ["fcg-building-odaiba", "diver-city-tokyo-plaza"]], "巡礼ルートに保存して読み直しても残る（ルートの形は今までどおり）");
}

// ---- 質問AI ----
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation(), random: () => 0.5 });
async function runQaTests() {
  console.log("--- v471 プランナー：質問AI（推定の書き方・まとまり・都道府県で絞らない・ライブ前） ---");
  const q1 = "原宿で1時間で回れる聖地は？";
  await prepareSeichiPlannerForQa(q1, { today: TODAY });
  const harajuku = ask(q1);
  assertEqual([harajuku.intent, /推定/.test(harajuku.text), /回れます/.test(harajuku.text), harajuku.actions?.[0]?.params?.area], ["seichiPlannerTime", true, false, zoneArea("shibuya-harajuku")], "原宿で1時間：まとまり「渋谷・原宿」・合計は推定と書き、「回れます」と言い切らない");
  const q2 = "お台場で2時間で回れる聖地は？";
  await prepareSeichiPlannerForQa(q2, { today: TODAY });
  const odaiba = ask(q2);
  assertEqual([odaiba.intent, odaiba.actions?.[0]?.params?.area, odaiba.spotIds?.every((id) => confirmedIn({ area: zoneArea("odaiba") }).some((item) => item.entry.id === id))], ["seichiPlannerTime", zoneArea("odaiba"), true], "お台場で2時間：お台場のまとまりで答える");
  const q3 = "新宿で半日電車で回れる聖地は？";
  await prepareSeichiPlannerForQa(q3, { today: TODAY });
  const train = ask(q3);
  assertEqual([train.intent, /回れます/.test(train.text), (train.notes ?? []).includes(PLANNER_MODE_NOTES.transit)], ["seichiPlannerTime", false, true], "電車で半日：言い切らず、時刻表・乗り換えを使っていない推定と書く");
  if (train.seichiPlanner?.fits === "yes") assertEqual(/言い切れません/.test(train.text), true, "電車で時間内の目安でも「時間内に回れるとは言い切れません」");
  const q4 = "広島県で半日巡りたい";
  await prepareSeichiPlannerForQa(q4, { today: TODAY });
  const hiroshima = ask(q4);
  if (hiroshima.intent === "seichiPlannerTime") assertEqual(hiroshima.actions?.[0]?.params?.area, { type: "prefecture", name: "広島県" }, "「広島県」と書いたら行政の名前（都道府県）のまま");
  // メンバーの聖地：いちばん多い都道府県に勝手に絞らない
  const iori = ask("衣織に関連する聖地は？");
  const planner = (iori.actions ?? []).find((action) => action.screen === "seichiPlanner");
  assertEqual([Boolean(planner), planner?.params.area, /（東京都）/.test(planner?.label ?? "")], [true, undefined, false], "メンバーの聖地：プランナーはエリアを決めずに開く（ボタンの名前にも都道府県を付けない）");
  const q5 = "とくべチュの撮影地を巡りたい";
  await prepareSeichiPlannerForQa(q5, { today: TODAY });
  const song = ask(q5);
  assertEqual((song.actions ?? []).filter((action) => action.screen === "seichiPlanner").every((action) => !action.params.area), true, "曲の聖地：プランナーはエリアを決めずに開く");
  // ライブ前：到着の選び方と、保証しない文
  const q6 = "東京ドームのライブ前に行ける聖地は？";
  await prepareSeichiPlannerForQa(q6, { today: TODAY });
  const live = ask(q6);
  assertEqual([(live.notes ?? []).some((n) => /［開場30分前］/.test(n)), (live.notes ?? []).some((n) => /保証しません/.test(n))], [true, true], "ライブ前：到着の選び方（開場30分前など）と、間に合うことを保証しない文");
  assertEqual([...(harajuku.actions ?? []), ...(odaiba.actions ?? []), ...(iori.actions ?? []), ...(live.actions ?? [])].every((action) => isValidQaAction(action)), true, "どの案内のボタンも確かめた案内");
  assertEqual([isValidQaAction({ type: "open", screen: "seichiPlanner", params: { priority: "relaxed" }, label: "x" }), isValidQaAction({ type: "open", screen: "seichiPlanner", params: { priority: "turbo" }, label: "x" })], [true, false], "案内：優先は決まりの id だけ");
  resetSeichiPlannerDataForTest();
}

// ---- 画面（ブラウザのテストのページだけ） ----
async function runScreenTests() {
  console.log("--- v471 プランナー：画面（エリアの数・全国・優先・手段の説明・ライブ前の到着） ---");
  const { initSeichiScreen, openPlanner } = await import("../js/seichiScreen.js");
  const { getPlannerStateForTest, resetPlannerForTest, planRecordOf } = await import("../js/seichiPlannerScreen.js");
  const { resetSeichiPhotoFeatureForTest } = await import("../js/seichiPhotoHooks.js");
  const root = document.createElement("div");
  root.hidden = true;
  const make = (tag = "div") => document.createElement(tag);
  const [main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle] = [make(), make(), make(), make(), make("button"), make("button"), make("button"), make("h2")];
  root.append(main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle);
  document.body.append(root);
  const listeners = [];
  const store = createSeichiStore(createMemoryStorage());
  let oshi = [];
  const geolocation = { calls: 0, getCurrentPosition() { this.calls += 1; } };
  const click = (selector) => {
    const element = plannerBox.querySelector(selector);
    if (!element) throw new Error(`見つからない：${selector}`);
    element.click();
    return element;
  };
  const screenBefore = document.body.dataset.screen;
  try {
    resetSeichiPhotoFeatureForTest();
    initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, {
      navigate: (name) => listeners.forEach((listener) => listener(name)),
      playClickSound: () => {},
      playBackSound: () => {},
      onScreenChange: (listener) => listeners.push(listener),
      store,
      storage: createMemoryStorage(),
      geolocation,
      mapsEnabled: false,
      guideEnabled: false,
      today: () => TODAY,
      now: () => Date.parse("2026-12-28T01:00:00Z"),
      oshiIds: () => oshi,
    });
    resetPlannerForTest();
    // 1) ふつうに開いたとき：東京・ほかの地域に分けたおすすめエリア（数つき）。いちばん上のまとまりが選ばれている
    openPlanner({ view: "form" });
    const recommended = recommendedPlannerZones(index, { today: TODAY });
    const chips = [...plannerBox.querySelectorAll(".planner-areas [data-area]")];
    assertEqual(chips.map((c) => c.dataset.area), recommended.map((z) => z.id), "おすすめエリア：データから数えて出すまとまりが、表の順に並ぶ");
    assertEqual(chips.map((c) => c.textContent), recommended.map((z) => `${z.label} ${z.count}`), "おすすめエリア：名前と該当する聖地の数");
    const groupsInRow = chips.map((c) => c.dataset.group);
    assertEqual([plannerBox.querySelectorAll(".planner-areas").length, groupsInRow.indexOf("region") > 0, groupsInRow.slice(groupsInRow.indexOf("region")).every((g) => g === "region")], [1, true, true], "おすすめエリアは1行（東京のまとまり → ほかの地域の順）");
    assertEqual([getPlannerStateForTest().form.area, chips[0].getAttribute("aria-pressed"), Boolean(plannerBox.querySelector('[data-area="all"]'))], [zoneArea(recommended[0].id), "true", false], "何も絞っていないときは、いちばん上のまとまりを選んでおく（全国は出さない）");
    assertEqual(Boolean(plannerBox.querySelector("#planner-region-open")), true, "行政の名前（都道府県・市区町村）は「地域を選ぶ」から（まとまりとは別）");

    // 2) メンバーの条件で開いたとき（質問AI から）：全国のまま、エリアごとの該当する数
    const member = MEMBERS.find((m) => confirmedIn({ memberIds: [m.id] }).length > 3);
    openPlanner({ view: "form", preset: { memberId: member.id }, returnScreen: "qa" });
    const counts = countPlannerAreasFor(index, { ...DEFAULT_PLANNER_CONDITIONS, memberIds: [member.id] }, { today: TODAY, areas });
    assertEqual([getPlannerStateForTest().form.area, plannerBox.querySelector('[data-area="all"]')?.getAttribute("aria-pressed")], [null, "true"], "メンバーから開く：いちばん多い都道府県に絞らず「全国」");
    assertEqual([plannerBox.querySelector("#planner-area-total")?.textContent, plannerBox.querySelector("#planner-area-total")?.dataset.area], [`全国 ${counts.total}`, "all"], "メンバーから開く：先頭の「全国 N」が全国で該当する聖地の数");
    const shown = [...plannerBox.querySelectorAll(".planner-areas [data-area]")].filter((c) => c.dataset.area !== "all");
    assertEqual(shown.map((c) => c.dataset.area), recommended.filter((z) => counts.zones.find((row) => row.id === z.id).count > 0).map((z) => z.id), "メンバーから開く：該当する聖地があるまとまりだけ（0 のまとまりは出さない）");
    assertEqual(shown.every((c) => c.textContent.endsWith(` ${counts.zones.find((row) => row.id === c.dataset.area).count}`)), true, "メンバーから開く：まとまりごとの数はその人の数");
    plannerBox.querySelector("#planner-region-open")?.click();
    const groups = [...plannerBox.querySelectorAll("#planner-region-select optgroup")].map((g) => g.label);
    assertEqual(groups, counts.prefectures.filter((p) => p.count > 0).map((p) => `${p.name}（${p.count}）`), "地域を選ぶ：都道府県の数もその人の数（0 は出さない）");
    click('[data-area="all"]');
    click("#planner-make");
    assertEqual([getPlannerStateForTest().view, getPlannerStateForTest().plan?.order.length > 0, getPlannerStateForTest().plan?.order.every((id) => index.byId.get(id).memberIds.has(member.id))], ["result", true, true], "全国のままでもプランを作れる（その人の場所だけ）");

    // 3) 何を優先するか：6つ・既定はおすすめ。ゆったりで作ると札と保存に残る
    resetPlannerForTest();
    openPlanner({ view: "form" });
    const prioritySelect = () => plannerBox.querySelector("#planner-priority");
    const choosePriority = (id) => { const sel = prioritySelect(); sel.value = id; sel.dispatchEvent(new Event("change")); };
    assertEqual([[...prioritySelect().options].map((o) => o.value), prioritySelect().value, plannerBox.querySelectorAll("[data-priority]").length], [PLANNER_PRIORITY_IDS, "standard", 0], "優先すること：1行の選択で6つから1つ（既定はおすすめ）");
    const relaxedOption = [...prioritySelect().options].find((o) => o.value === "relaxed");
    assertEqual([/滞在長め/.test(relaxedOption?.textContent ?? ""), /1\.5倍/.test(relaxedOption?.title ?? "")], [true, true], "優先の短い説明は選択肢の中に出る（くわしい説明は title）");
    choosePriority("relaxed");
    assertEqual(prioritySelect().value, "relaxed", "選んだ優先が残る");
    click("#planner-make");
    let state = getPlannerStateForTest();
    assertEqual([state.plan?.priority, /優先：ゆったり/.test(plannerBox.querySelector("#planner-priority-note")?.textContent ?? "")], ["relaxed", true], "ゆったりで作った：結果に「優先：ゆったり」");
    assertEqual(planRecordOf(state.plan).priority, "relaxed", "保存の形に優先が入る");
    assertEqual(plannerBox.querySelector("#planner-result-mode-note")?.textContent, PLANNER_MODE_NOTES[state.plan.mode], "結果の画面には手段の説明を出す（徒歩の説明はここだけ）");
    // 推しメン優先：推しメンがいなければ、そう書く（できたように見せない）
    plannerBack.click();
    choosePriority("oshi");
    assertEqual(/推しメンが登録されていない/.test(plannerBox.querySelector("#planner-message")?.textContent ?? ""), true, "推しメンがいないときの推しメン優先：できないと知らせる");

    // 4) 手段ごとの説明・回れるかの札（電車・車は言い切らない）
    choosePriority("standard");
    for (const mode of ["walking", "transit", "driving"]) {
      click(`[data-mode="${mode}"]`);
      assertEqual(plannerBox.querySelector("#planner-mode-note")?.textContent ?? null, mode === "walking" ? null : PLANNER_MODE_NOTES[mode], `手段の説明（${mode}。徒歩は結果の画面だけ）`);
    }
    click("#planner-make");
    const fitsText = plannerBox.querySelector("#planner-fits")?.textContent ?? "";
    assertEqual([/回れそう/.test(fitsText), plannerBox.querySelector("#planner-result-mode-note")?.textContent], [false, PLANNER_MODE_NOTES.driving], "結果：車の札は言い切らず、車の目安の説明を出す");
    assertEqual(Boolean(plannerBox.querySelector(".planner-leg-link, #planner-gmaps")), true, "結果：Google マップで経路を見る仕組みは残す");

    // 5) ライブ前：到着の選び方
    resetPlannerForTest();
    openPlanner({ view: "form" });
    click('[data-template="live-before"]');
    const options = listLiveBeforeOptions(index, { today: TODAY });
    const dome = options.find((o) => o.times?.doorsOpen);
    if (dome) {
      const select = plannerBox.querySelector("#planner-live-select");
      select.value = `${dome.liveId}\u0000${dome.dates[0]}`;
      select.dispatchEvent(new Event("change"));
      assertEqual([...plannerBox.querySelectorAll("[data-arrival]")].map((c) => c.dataset.arrival), ["doors-30", "start-60", "custom"], "開場・開演が分かる公演：3つの選び方");
      assertEqual([plannerBox.querySelector('[data-arrival="doors-30"]')?.getAttribute("aria-pressed"), plannerBox.querySelector("#planner-live-arrive")?.value], ["true", liveArrivalChoices(dome.times)[0].arriveBy], "最初は［開場30分前］で、時刻の欄に入る");
      click('[data-arrival="start-60"]');
      assertEqual(plannerBox.querySelector("#planner-live-arrive")?.value, liveArrivalChoices(dome.times)[1].arriveBy, "［開演1時間前］で時刻が変わる");
      const input = plannerBox.querySelector("#planner-live-arrive");
      input.value = "14:10";
      input.dispatchEvent(new Event("change"));
      assertEqual([getPlannerStateForTest().form.live.arrivalPreset, plannerBox.querySelector("#planner-live-arrive")?.value], ["custom", "14:10"], "時刻を自分で変えたら［時刻を指定］（利用者が変えられる）");
      const start = plannerBox.querySelector("#planner-live-start");
      start.value = "10:00";
      start.dispatchEvent(new Event("change"));
      click('[data-arrival="doors-30"]');
      click("#planner-make");
      state = getPlannerStateForTest();
      assertEqual([state.view, state.plan?.live?.arrivalPreset, Boolean(plannerBox.querySelector("#planner-live-guarantee")), plannerBox.querySelector("#planner-live-guarantee")?.textContent], ["result", "doors-30", true, LIVE_BEFORE_NOTICE], "ライブ前の結果：選び方を残し、間に合うことを保証しない文と経路の確かめを出す");
      plannerBack.click();
    }
    const unknown = options.find((o) => !o.times);
    if (unknown) {
      const select = plannerBox.querySelector("#planner-live-select");
      select.value = `${unknown.liveId}\u0000${unknown.dates[0]}`;
      select.dispatchEvent(new Event("change"));
      assertEqual([[...plannerBox.querySelectorAll("[data-arrival]")].map((c) => c.dataset.arrival), /推測しません/.test(plannerBox.querySelector("#planner-live-basis")?.textContent ?? "")], [["custom"], true], "開場・開演が分からない公演：［時刻を指定］だけと「推測しません」");
    }
    assertEqual(geolocation.calls, 0, "現在地は押すまで取らない");
  } finally {
    root.remove();
    resetPlannerForTest();
    if (screenBefore === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = screenBefore;
  }
}

async function runSwTests() {
  if (typeof fetch !== "function" || typeof location === "undefined") return;
  let sw = "";
  try {
    sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  } catch {
    sw = "";
  }
  if (sw) assertEqual(sw.includes('"./js/seichiPlannerZones.js"'), true, "オフライン：おすすめエリアの表のファイルを sw.js の一覧に入れた");
}

export async function runSeichiPlannerV471Tests() {
  runZoneTableTests();
  runZoneCountTests();
  runNarrowedCountTests();
  runPriorityTests();
  runModeWordingTests();
  runLiveArrivalTests();
  runSanitizeTests();
  await runQaTests();
  if (typeof HTMLElement !== "undefined") await runScreenTests();
  else console.log("（画面のテストはブラウザのテストのページで動かす）");
  await runSwTests();
}
