// 【v470 係F】質問AI と巡礼プランナー・新着聖地の連携のテスト（js/qaSeichiPlanner.js・js/qaActions.js の seichiPlanner・
// js/seichiPlannerScreen.js の preset／returnScreen・js/seichiEntry.js の openSeichiPlannerFromOutside）。
// 質問は本人の依頼（2026-12-27 の 12）の例そのもの。期待は聖地のデータと巡礼プランナーの部品から作る（数を書き写さない）。
// 前半（データと答え）は node でも動く。後半（画面）はブラウザのテストのページの中だけ。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { isValidQaAction, qaActionToTarget, setQaPlannerClusterIds, QA_PLANNER_TEMPLATE_IDS, QA_PLANNER_KIND_IDS, QA_PLANNER_SOURCE_IDS, QA_PLANNER_MODE_IDS, QA_PLANNER_FEED_SOURCES, QA_MAX_ACTIONS } from "../js/qaActions.js";
import { prepareSeichiPlannerForQa, resetSeichiPlannerDataForTest, needsSeichiPlannerData, readSeichiPlannerAsk, isSeichiPlannerDataReady } from "../js/qaSeichiPlanner.js";
import { PLANNER_TEMPLATES, PLANNER_MODES, planRoute, listLiveBeforeOptions, LIVE_BEFORE_RADIUS_KM, liveArrivalChoices } from "../js/seichiPlanner.js";
import { PLANNER_KIND_FACETS, PLANNER_SOURCE_FACETS, NEW_SPOTS_SOURCES, DEFAULT_PLANNER_CONDITIONS, filterPlannerEntries, buildPlannerAreas, newSpotsFeed, addDaysText, recommendedPlannerZones } from "../js/seichiPlannerFacets.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import { isFilmingAppearance } from "../js/seichiSchema.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-28";
const ask = (question, options = {}) => answerQuestion(question, { today: TODAY, conversation: createQaConversation(), random: () => 0.5, ...options });
const prep = (question) => prepareSeichiPlannerForQa(question, { today: TODAY });
const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS, today: TODAY });
const areas = buildPlannerAreas(index, { today: TODAY });
const plannerActions = (answer) => (answer.actions ?? []).filter((action) => action.screen === "seichiPlanner");
const allValid = (answer) => (answer.actions ?? []).length <= QA_MAX_ACTIONS && (answer.actions ?? []).every((action) => isValidQaAction(action));

function runConstantsAndActionTests() {
  console.log("--- v470 質問AI × 巡礼プランナー：決まりの写し・案内の確かめ ---");
  assertEqual(QA_PLANNER_TEMPLATE_IDS, PLANNER_TEMPLATES.map((t) => t.id), "ひな形の id は js/seichiPlanner.js と同じ");
  assertEqual(QA_PLANNER_KIND_IDS, PLANNER_KIND_FACETS.map((f) => f.id), "種類の id は js/seichiPlannerFacets.js と同じ");
  assertEqual(QA_PLANNER_SOURCE_IDS, PLANNER_SOURCE_FACETS.map((f) => f.id), "情報源の id は js/seichiPlannerFacets.js と同じ");
  assertEqual(QA_PLANNER_MODE_IDS, PLANNER_MODES.map((m) => m.id), "移動の手段の id は js/seichiPlanner.js と同じ");
  assertEqual(QA_PLANNER_FEED_SOURCES, NEW_SPOTS_SOURCES, "新着聖地の情報源は js/seichiPlannerFacets.js と同じ");

  const open = (params) => ({ type: "open", screen: "seichiPlanner", params, label: "x" });
  const cluster = areas.clusters[0];
  setQaPlannerClusterIds([]);
  assertEqual(isValidQaAction(open({ area: { type: "cluster", id: cluster.id } })), false, "まとまりの id は、質問AI がデータを読み込んで教えてもらうまで使わない");
  setQaPlannerClusterIds(areas.clusters.map((c) => c.id));
  assertEqual(isValidQaAction(open({ template: "short-1h", area: { type: "cluster", id: cluster.id } })), true, "ひな形＋おすすめエリア");
  assertEqual(isValidQaAction(open({ area: { type: "cluster", id: "area-no-such-spot" } })), false, "無いまとまり");
  assertEqual(isValidQaAction(open({ template: "no-such" })), false, "無いひな形");
  assertEqual(isValidQaAction(open({ area: { type: "here", lat: 35.6, lng: 139.7, radiusKm: 1 } })), false, "現在地（here）は質問AI からは開かない");
  assertEqual(isValidQaAction(open({ area: { type: "prefecture", name: "東京都" } })), true, "都道府県");
  assertEqual(isValidQaAction(open({ area: { type: "prefecture", name: "火星県" } })), false, "無い都道府県");
  const row = SEICHI_SEARCH_SPOTS.find((r) => r[3] && !(r[7] && typeof r[7] === "object"));
  assertEqual(isValidQaAction(open({ area: { type: "city", prefecture: row[2], city: row[3] } })), true, "市区町村（索引にある組み合わせ）");
  assertEqual(isValidQaAction(open({ area: { type: "city", prefecture: "北海道", city: "渋谷区" } })), false, "都道府県と合わない市区町村");
  assertEqual(isValidQaAction(open({ area: { type: "near", spotId: "tokyo-dome", radiusKm: 2 } })), true, "登録済みの場所の周辺（1・2・5km）");
  assertEqual(isValidQaAction(open({ area: { type: "near", spotId: "tokyo-dome", radiusKm: 3 } })), false, "周辺の広さは 1・2・5km だけ");
  assertEqual([isValidQaAction(open({ minutes: 60 })), isValidQaAction(open({ minutes: 65 })), isValidQaAction(open({ minutes: 1500 }))], [true, false, false], "時間は 10〜1440分・10分きざみ");
  assertEqual([isValidQaAction(open({ kinds: ["mv"] })), isValidQaAction(open({ kinds: ["mv", "nope"] })), isValidQaAction(open({ sources: ["instagram"] }))], [true, false, true], "種類・情報源は決まりの id だけ");
  assertEqual(isValidQaAction(open({ memberId: "no-such-member" })), false, "無いメンバー");
  const songWithoutSpot = SONGS.find((song) => !SEICHI_SEARCH_SPOTS.some((r) => (r[5] ?? []).includes(song.id)));
  if (songWithoutSpot) assertEqual(isValidQaAction(open({ songId: songWithoutSpot.id })), false, "聖地の無い曲では開かない");
  assertEqual(isValidQaAction(open({ unvisited: true, foo: 1 })), false, "知らない params は受け付けない");
  const announced = LIVE_EVENTS.find((live) => live.status === "announced");
  if (announced) {
    assertEqual(isValidQaAction(open({ template: "live-before", liveId: announced.id })), true, "ライブ前のひな形＋発表済みの公演");
    assertEqual(isValidQaAction(open({ liveId: announced.id })), false, "公演はライブ前のひな形のときだけ");
  }
  const past = LIVE_EVENTS.find((live) => live.status !== "announced");
  if (past) assertEqual(isValidQaAction(open({ template: "live-before", liveId: past.id })), false, "終わった公演ではライブ前を開かない");
  assertEqual([isValidQaAction(open({ view: "feed", feedSource: "instagram", feedDays: 30, feedBasis: "added" })), isValidQaAction(open({ view: "feed", feedDays: 14 })), isValidQaAction(open({ view: "feed", template: "mv" }))], [true, false, false], "新着聖地：情報源・7/30/90日・日付の種類だけ");
  assertEqual(qaActionToTarget(open({ view: "feed", feedSource: "x", feedDays: 7 })), { kind: "seichiPlanner", view: "feed", preset: { feedSource: "x", feedDays: 7 } }, "行き先：新着聖地");
  assertEqual(qaActionToTarget(open({ template: "short-1h", area: { type: "cluster", id: cluster.id } })), { kind: "seichiPlanner", view: "form", preset: { template: "short-1h", area: { type: "cluster", id: cluster.id } } }, "行き先：条件を入れたプランナー（preset）");
}

function runAskReadingTests() {
  console.log("--- v470 質問AI × 巡礼プランナー：どの質問でデータを読むか ---");
  const planner = ["原宿で1時間で回れる聖地は？", "最近Instagramで追加された聖地は？", "東京ドームのライブ前に行ける聖地は？", "とくべチュの撮影地を巡りたい", "新宿で半日巡りたい"];
  assertEqual(planner.map(needsSeichiPlannerData), planner.map(() => true), "プランナーの質問（時間・新着・ライブ前・巡りたい）はデータを読む");
  const others = ["流星群のMVのロケ地は？", "おすすめの聖地は？", "渋谷のイコラブの聖地を教えて", "まだ行ったことがない聖地を探したい", "1月1日のライブは？", "ライブまでに覚えたい曲は？", "衣織に関連する聖地は？", "千葉県の聖地は何か所？"];
  assertEqual(others.map(needsSeichiPlannerData), others.map(() => false), "ほかの質問ではデータを読まない（今までどおり軽い）");
  assertEqual([readSeichiPlannerAsk("原宿で1時間で回れる聖地は？")?.minutes, readSeichiPlannerAsk("新宿で半日巡りたい")?.minutes, readSeichiPlannerAsk("横浜で1時間半で回れる聖地")?.minutes, readSeichiPlannerAsk("1日で回れる聖地は？")?.minutes, readSeichiPlannerAsk("12月1日で回れる聖地")?.kind ?? null], [60, 240, 90, 480, null], "時間の読み取り（1時間・半日・1時間半・1日。日付の「1日」は時間にしない）");
  assertEqual([readSeichiPlannerAsk("最近Instagramで追加された聖地は？")?.feedSource, readSeichiPlannerAsk("最近Xで追加された聖地は？")?.feedSource, readSeichiPlannerAsk("最近Instagramに投稿された聖地は？")?.feedBasis], ["instagram", "x", "posted"], "新着：情報源と日付の種類（追加＝アプリに登録・投稿＝投稿の公開）");
  assertEqual([readSeichiPlannerAsk("電車で2時間回れる聖地")?.mode, readSeichiPlannerAsk("車で半日回れる聖地")?.mode, readSeichiPlannerAsk("ドライブ デート 都内の撮影地を巡りたい")?.mode ?? null], ["transit", "driving", null], "移動の手段（曲名の「ドライブ」は車と読まない）");
}

async function runAnswerTests() {
  console.log("--- v470 質問AI × 巡礼プランナー：例の質問の答え ---");
  // データを読む前は、今までの答えのまま（プランナーの答えを作らない）
  resetSeichiPlannerDataForTest();
  const before = ask("原宿で1時間で回れる聖地は？");
  assertEqual([isSeichiPlannerDataReady(), /^seichiPlanner/.test(before.intent ?? ""), plannerActions(before).length], [false, false, 0], "データを読む前：プランナーの答えもボタンも作らない（今までの答え）");

  // 1) 原宿で1時間：データのおすすめエリア（名前に「原宿」）・ひな形「1時間」・プランナーと同じ計算
  await prep("原宿で1時間で回れる聖地は？");
  const harajuku = ask("原宿で1時間で回れる聖地は？");
  // 【v471 planner】「原宿」は巡礼のまとまり「渋谷・原宿」（js/seichiPlannerZones.js）で答える（v470 はデータのまとまり〈cluster〉）
  const zone = recommendedPlannerZones(index, { today: TODAY }).find((z) => z.words.includes("原宿"));
  const cluster = zone ? { id: zone.id } : null;
  if (cluster) {
    const candidates = filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, area: { type: "zone", id: zone.id } }, { today: TODAY, areas }).entries;
    const plan = planRoute({ candidates, start: { type: "none" }, end: { type: "last" }, mode: "walking", budgetMinutes: 60, stays: {}, bufferRatio: 0.1, today: TODAY, index, state: { wish: {}, visits: [] }, oshiIds: [] });
    assertEqual(harajuku.intent, "seichiPlannerTime", "原宿で1時間：時間で回れる聖地の答え");
    assertEqual(harajuku.spotIds, plan.order, "原宿で1時間：プランナーと同じ計算の順番（直線距離の目安）");
    assertEqual([/目安/.test(harajuku.text), (harajuku.notes ?? []).some((n) => /直線距離から出した目安/.test(n)), (harajuku.notes ?? []).some((n) => /営業時間はアプリに登録がありません/.test(n))], [true, true, true], "原宿で1時間：「目安」と書き、営業時間が無いことを書く");
    assertEqual(plannerActions(harajuku).map((a) => a.params), [{ template: "short-1h", area: { type: "zone", id: zone.id } }], "原宿で1時間：ひな形「1時間の短時間巡礼」＋そのエリアでプランナーを開くボタン");
  }
  assertEqual(allValid(harajuku), true, "原宿で1時間：ボタンは2つまで・どれも確かめた案内");

  // 2) エリアに当たらない場所の言葉は、別のエリアにしない
  await prep("札幌で1時間で回れる聖地");
  const sapporo = ask("札幌で1時間で回れる聖地");
  const sapporoCluster = areas.clusters.some((c) => c.name.includes("札幌"));
  if (!sapporoCluster) assertEqual([sapporo.intent, plannerActions(sapporo).every((a) => !a.params.area)], ["seichiPlannerAreaUnknown", true], "札幌で1時間：エリアに無い言葉は「当たりません」（ほかのエリアで答えない）");
  const here = ask("現在地から1時間で回れる聖地");
  assertEqual([/現在地は［現在地から］を押したときだけ/.test(here.text), plannerActions(here).every((a) => !a.params.area)], [true, true], "現在地から：質問AI は現在地を使わず、プランナーの［現在地から］へ");

  // 3) 渋谷のイコラブの聖地を教えて：市区町村（渋谷区）の場所の数（全体検索の索引で数える）
  const shibuya = ask("渋谷のイコラブの聖地を教えて");
  const shibuyaRows = SEICHI_SEARCH_SPOTS.filter((r) => r[2] === "東京都" && r[3] === "渋谷区");
  assertEqual([shibuya.intent, shibuya.spotIds?.length], ["seichiCity", shibuyaRows.length], "渋谷の聖地：渋谷区の場所の数（名前の切れ端の1か所だけにしない）");
  assertEqual(shibuya.actions.map((a) => a.screen), ["seichiSearch", "seichiPlanner"], "渋谷の聖地：［さがす］と［プランを作る］（渋谷区）");

  // 4) 衣織に関連する聖地は？：今のおすすめの答えのまま、プランナーのボタン（いちばん多い都道府県で開く）
  const iori = ask("衣織に関連する聖地は？");
  assertEqual([iori.intent, iori.actions.map((a) => a.screen), plannerActions(iori)[0]?.params.memberId], ["seichiRecommend", ["seichiSearch", "seichiPlanner"], "noguchi-iori"], "衣織の聖地：おすすめの答え＋その人の条件でプランナーを開くボタン");
  // 【v471 planner】本人の依頼（2026-12-28 の 2）：いちばん多い都道府県に勝手に絞らない（プランナーで該当する数を見てエリアを選ぶ）
  assertEqual(plannerActions(iori)[0]?.params.area, undefined, "衣織の聖地：エリアを決めずに開く（いちばん多い都道府県に絞らない）");

  // 5) 最近Instagramで追加された聖地は？：アプリに登録した日（7日）。0か所なら0と言う
  await prep("最近Instagramで追加された聖地は？");
  const insta = ask("最近Instagramで追加された聖地は？");
  const feed7 = newSpotsFeed(index, { today: TODAY, basis: "added", source: "instagram", days: 7 });
  assertEqual(insta.intent, "seichiPlannerFeed", "最近Instagramで追加：新着聖地の答え");
  assertEqual(insta.text.includes(`${feed7.length}か所`), true, "最近Instagramで追加：数はデータ（newSpotsFeed の7日）と同じ。0なら0か所");
  assertEqual([insta.text.includes(`${addDaysText(TODAY, -6).slice(5, 7).replace(/^0/, "")}月`), (insta.notes ?? []).some((n) => /投稿の日・訪問の日ではありません/.test(n))], [true, true], "最近Instagramで追加：期間を書き、登録の日を訪問の日と言わない");
  assertEqual([plannerActions(insta)[0]?.params.view, plannerActions(insta)[0]?.params.feedSource], ["feed", "instagram"], "最近Instagramで追加：新着聖地（Instagram）を開くボタン");
  const recent = ask("最近追加された聖地は？");
  // 【v471 news】本人の依頼（2026-12-28「質問AIも7日に統一」）：情報源・期間を言わなくても、新着聖地の画面と同じ7日の答え
  const all7 = newSpotsFeed(index, { today: TODAY, basis: "added", days: 7 });
  assertEqual([recent.intent, recent.text.includes(`最近7日`), recent.text.includes(`${all7.length}か所`), recent.actions.map((a) => [a.params.view, a.params.feedDays])], ["seichiPlannerFeed", true, true, [["feed", 7]]], "最近追加された聖地（情報源なし）：7日の新着（画面と同じ数）＋新着聖地（7日）のボタン");
  await prep("新しく追加された聖地教えて");
  assertEqual(["新しく追加された聖地教えて", "新しく増えた聖地ある？"].map((q) => ask(q).intent), ["seichiPlannerFeed", "seichiPlannerFeed"], "情報源も期間も言わない新着の質問は、言い方を変えても同じ答え（【v471 news】7日の新着）");

  // 6) 東京ドームのライブ前：日程と会場が決まっている公演だけ。公式の案内の文はそのまま
  await prep("東京ドームのライブ前に行ける聖地は？");
  const dome = ask("東京ドームのライブ前に行ける聖地は？");
  const option = listLiveBeforeOptions(index, { today: TODAY }).find((o) => o.venueSpotIds.includes("tokyo-dome"));
  if (option) {
    const around = filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, area: { type: "near", spotId: option.venueSpotId, radiusKm: LIVE_BEFORE_RADIUS_KM.transit } }, { today: option.dates[0], areas }).entries.filter((item) => item.entry.id !== option.venueSpotId);
    assertEqual([dome.intent, dome.text.includes(`${around.length}か所`)], ["seichiPlannerLive", true], "東京ドームのライブ前：会場の周辺の数（ライブの日で数える）");
    assertEqual(plannerActions(dome)[0]?.params, { template: "live-before", liveId: option.liveId }, "東京ドームのライブ前：ひな形「ライブ前」＋その公演で開く（到着したい時刻は利用者が入れる）");
    if (option.note) assertEqual((dome.details ?? []).some((line) => line === `公式の案内：${option.note}`), true, "東京ドームのライブ前：開場・開演は公式の案内の文をそのまま（時刻を作らない）");
  } else assertEqual(dome.intent, "seichiPlannerLiveNone", "東京ドームの公演が無いときは、無いと答える");
  await prep("日本武道館のライブ前に行ける聖地は？");
  const budokan = ask("日本武道館のライブ前に行ける聖地は？");
  if (!listLiveBeforeOptions(index, { today: TODAY }).some((o) => o.venueSpotIds.includes("nippon-budokan"))) assertEqual([budokan.intent, /アプリに登録がありません/.test(budokan.text)], ["seichiPlannerLiveNone", true], "日本武道館のライブ前：発表済みの公演が無ければ無いと言う（推測しない）");

  // 7) とくべチュの撮影地を巡りたい：その曲の MV の撮影地だけを「撮影地」と言う
  await prep("とくべチュの撮影地を巡りたい");
  const toku = ask("とくべチュの撮影地を巡りたい");
  const filming = filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, songIds: ["tokubechu-shite"], confirmedOnly: false }, { today: TODAY, areas }).entries.filter((item) => item.entry.appearances.some((a) => a.kind === "mv" && (a.songIds ?? []).includes("tokubechu-shite") && isFilmingAppearance(a)));
  assertEqual(toku.intent, "seichiPlannerTour", "とくべチュの撮影地：巡りたいの答え");
  assertEqual(/MV の撮影地で、巡礼プランに入れられる場所は登録されていません/.test(toku.text), filming.length === 0, "とくべチュの撮影地：MV の撮影地が無いときは無いと言う（紅白の会場などを撮影地と言わない）");
  assertEqual([plannerActions(toku).every((a) => a.params.songId === "tokubechu-shite"), allValid(toku)], [true, true], "とくべチュの撮影地：その曲の条件でプランナーを開く");

  // 8) まだ行ったことがない聖地：記録は端末の中。ボタンは「行ったことがない場所だけ」
  const unvisited = ask("まだ行ったことがない聖地を探したい");
  assertEqual([unvisited.intent, plannerActions(unvisited)[0]?.params], ["seichiUnvisited", { unvisited: true }], "未訪問（記録なし）：今の答え＋「行ったことがない場所だけ」でプランナーを開く");
  const device = { mostOshiMemberId: "noguchi-iori", oshiMemberIds: [], wishSpotIds: [], visitedSpotIds: ["tokyo-dome"] };
  const unvisitedDevice = ask("まだ行ったことがない聖地を探したい", { device });
  assertEqual([unvisitedDevice.intent, plannerActions(unvisitedDevice)[0]?.params, JSON.stringify(unvisitedDevice.actions).includes("tokyo-dome")], ["seichiUnvisited", { unvisited: true }, false], "未訪問（記録あり）：ボタンに行った記録の id を入れない（記録はプランナーが端末の中で読む）");
  const oshiNone = ask("推しメンの聖地を巡りたい");
  assertEqual(oshiNone.intent, "seichiOshiUnset", "推しメンが決まっていない「推しメンの聖地を巡りたい」：今の答え（推しメンを登録する案内）");

  // 9) 今までの聖地の答えを壊さない
  await prepareSeichiPlannerForQa("x", { today: TODAY, force: true });
  const kept = ["流星群のMVのロケ地は？", "幕張の近くにイコラブの聖地ってある？", "那須ハイランドパークってイコラブの聖地なの？", "君の第3ボタンのMVの学校に聖地巡礼したいんだけど、行き方を教えて"].map((q) => [q, ask(q).intent]);
  resetSeichiPlannerDataForTest();
  const keptBefore = kept.map(([q]) => [q, ask(q).intent]);
  assertEqual(kept, keptBefore, "MV のロケ地・近くの聖地・聖地かどうか・訪問をおすすめしない場所の答えは、データを読んでも変わらない");
  assertEqual(kept[3][1], "seichiNoVisit", "訪問をおすすめしない撮影地（学校）は、巡りたいと言われても案内しない");
  // 例の質問のボタンはどれも確かめた案内・2つまで
  for (const q of ["原宿で1時間で回れる聖地は？", "最近Instagramで追加された聖地は？", "東京ドームのライブ前に行ける聖地は？", "とくべチュの撮影地を巡りたい", "新宿で半日巡りたい"]) await prep(q);
  const examples = ["原宿で1時間で回れる聖地は？", "渋谷のイコラブの聖地を教えて", "衣織に関連する聖地は？", "最近Instagramで追加された聖地は？", "東京ドームのライブ前に行ける聖地は？", "とくべチュの撮影地を巡りたい", "まだ行ったことがない聖地を探したい", "新宿で半日巡りたい"].map((q) => ask(q));
  assertEqual(examples.map(allValid), examples.map(() => true), "例の質問：ボタンはどれも2つまで・確かめた案内");
  assertEqual(examples.every((a) => !/(lat|lng)\b/.test(JSON.stringify(a.actions))), true, "例の質問：ボタンに座標を入れない");
}

// ---- 画面（ブラウザだけ）----
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function runScreenTests() {
  console.log("--- v470 質問AI × 巡礼プランナー：条件を先に入れて開く・［戻る］で質問AI へ ---");
  const { initSeichiScreen, openPlanner } = await import("../js/seichiScreen.js");
  const { getPlannerStateForTest, resetPlannerForTest } = await import("../js/seichiPlannerScreen.js");
  const { createSeichiStore, createMemoryStorage } = await import("../js/seichiStore.js");
  const { resetSeichiPhotoFeatureForTest } = await import("../js/seichiPhotoHooks.js");
  const root = document.createElement("div");
  root.hidden = true;
  const make = (tag = "div") => document.createElement(tag);
  const [main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle] = [make(), make(), make(), make(), make("button"), make("button"), make("button"), make("h2")];
  root.append(main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle);
  document.body.append(root);
  const navigations = [];
  const listeners = [];
  const geolocation = { calls: 0, getCurrentPosition(success) { this.calls += 1; setTimeout(() => success({ coords: { latitude: 35.659, longitude: 139.7, accuracy: 20 } }), 0); } };
  const screenBefore = document.body.dataset.screen;
  try {
    resetSeichiPhotoFeatureForTest();
    initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, {
      navigate: (name) => { navigations.push(name); listeners.forEach((listener) => listener(name)); },
      playClickSound: () => {},
      playBackSound: () => {},
      onScreenChange: (listener) => listeners.push(listener),
      store: createSeichiStore(createMemoryStorage()),
      storage: createMemoryStorage(),
      geolocation,
      mapsEnabled: false,
      guideEnabled: false,
      today: () => TODAY,
      now: () => Date.parse("2026-12-28T01:00:00Z"),
      oshiIds: () => [],
    });
    resetPlannerForTest();
    const cluster = areas.clusters[0];
    // 1) ひな形＋エリア：条件の画面に入れて開く。プランは作り始めない
    openPlanner({ view: "form", preset: { template: "short-1h", area: { type: "cluster", id: cluster.id } }, returnScreen: "qa" });
    let state = getPlannerStateForTest();
    assertEqual([navigations.at(-1), state.view, state.plan, state.origin, state.returnScreen], ["seichiPlanner", "form", null, "outside", "qa"], "質問AI から：条件の画面で開く（プランはまだ作らない）");
    assertEqual([state.form.templateId, state.form.minutes, state.form.mode, state.form.area], ["short-1h", 60, "walking", { type: "cluster", id: cluster.id }], "質問AI から：ひな形・時間・手段・エリアが入っている");
    assertEqual([plannerBox.querySelector('[data-template="short-1h"]')?.getAttribute("aria-pressed"), plannerBox.querySelector(`[data-area="${cluster.id}"]`)?.getAttribute("aria-pressed")], ["true", "true"], "質問AI から：画面のチップも選ばれている");
    plannerBack.click();
    assertEqual(navigations.at(-1), "qa", "［戻る］1回で質問AI の画面へ（聖地巡礼のトップを挟まない）");

    // 2) プランを作ってから［戻る］：結果 → 条件 → 質問AI
    openPlanner({ view: "form", preset: { template: "short-1h", area: { type: "cluster", id: cluster.id } }, returnScreen: "qa" });
    plannerBox.querySelector("#planner-make")?.click();
    assertEqual(getPlannerStateForTest().view, "result", "［プランを作る］を押したときにプランを作る");
    plannerBack.click();
    assertEqual([getPlannerStateForTest().view, navigations.at(-1)], ["form", "seichiPlanner"], "結果の［戻る］は条件の画面");
    plannerBack.click();
    assertEqual(navigations.at(-1), "qa", "条件の画面の［戻る］で質問AI へ");

    // 3) くわしい条件（メンバー・曲・未訪問・種類）：入れて、くわしい条件を開いて見せる
    const songEntry = index.entries.find((entry) => entry.songIds.size > 0);
    const songId = [...songEntry.songIds][0];
    openPlanner({ view: "form", preset: { area: { type: "prefecture", name: "東京都" }, memberId: "noguchi-iori", songId, unvisited: true, kinds: ["mv"], sources: ["instagram"], recentDays: 30 }, returnScreen: "qa" });
    state = getPlannerStateForTest();
    assertEqual([state.form.area, state.form.memberId, state.form.songId, state.form.unvisitedOnly, state.form.kinds, state.form.sources, state.form.recentDays, state.detailsOpen], [{ type: "prefecture", name: "東京都" }, "noguchi-iori", songId, true, ["mv"], ["instagram"], 30, true], "くわしい条件を入れて、くわしい条件を開く");
    assertEqual([plannerBox.querySelector("#planner-details")?.open, plannerBox.querySelector("#planner-member")?.value, plannerBox.querySelector("#planner-unvisited")?.checked], [true, "noguchi-iori", true], "画面の選択にも出ている");

    // 4) 知らない値・現在地は入れない
    openPlanner({ view: "form", preset: { area: { type: "here", lat: 35.6, lng: 139.7, radiusKm: 1 }, memberId: "no-such", template: "nope", minutes: 7 }, returnScreen: "qa" });
    state = getPlannerStateForTest();
    // 【v471 planner】エリアが無いときの最初のエリアは、巡礼のまとまり（zone）のいちばん上
    assertEqual([state.form.area?.type, state.form.memberId, state.form.templateId, state.form.minutes, geolocation.calls], ["zone", "", null, 120, 0], "現在地・無いメンバー・無いひな形・決まりに無い時間は入れない（現在地は取らない）");
    openPlanner({ view: "form", preset: { area: { type: "cluster", id: "area-no-such" } }, returnScreen: "qa" });
    assertEqual(getPlannerStateForTest().form.area?.id === "area-no-such", false, "無いおすすめエリアは入れない");

    // 5) ライブ前：公演を選んだ状態（到着したい時刻は空のまま＝利用者が入れる）
    const option = listLiveBeforeOptions(index, { today: TODAY })[0];
    if (option) {
      openPlanner({ view: "form", preset: { template: "live-before", liveId: option.liveId }, returnScreen: "qa" });
      state = getPlannerStateForTest();
      // 【v471 planner】本人の依頼 5：開場の時刻が公式の案内で分かる公演は［開場30分前］を最初に選ぶ（分からない公演は空のまま＝推測しない）
      const firstChoice = liveArrivalChoices(option.times).find((c) => c.id !== "custom");
      assertEqual([state.form.templateId, state.form.live.liveId, state.form.live.date, state.form.live.arriveBy], ["live-before", option.liveId, option.dates[0], firstChoice?.arriveBy ?? ""], "ライブ前：公演を選んで開く（着きたい時刻は公式の開場・開演から。分からなければ入れない）");
    }

    // 6) 新着聖地：情報源・日数・日付の種類
    openPlanner({ view: "feed", preset: { feedSource: "instagram", feedDays: 30, feedBasis: "added" }, returnScreen: "qa" });
    state = getPlannerStateForTest();
    assertEqual([state.view, state.feed], ["feed", { basis: "added", source: "instagram", days: 30 }], "新着聖地：情報源・日数を入れて開く");
    assertEqual(plannerBox.querySelector('[data-feed-source="instagram"]')?.getAttribute("aria-pressed"), "true", "新着聖地：Instagram のチップが選ばれている");
    plannerBack.click();
    assertEqual(navigations.at(-1), "qa", "新着聖地の［戻る］で質問AI へ");

    // 7) 聖地のトップから開いたときは今までどおり（［戻る］で聖地のトップ）
    openPlanner({ view: "form" });
    assertEqual(getPlannerStateForTest().origin, "hub", "聖地のトップから：今までどおり");
    plannerBack.click();
    assertEqual(navigations.at(-1), "seichi", "聖地のトップから開いたときの［戻る］は聖地のトップ");
  } finally {
    resetPlannerForTest();
    root.remove();
    if (screenBefore === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = screenBefore;
  }

  // 8) 入口（js/seichiEntry.js）：読み込んでから openPlanner に preset と戻り先を渡す
  const entry = await import("../js/seichiEntry.js");
  const log = [];
  const el = (tag = "div") => document.createElement(tag);
  let current = "qa";
  entry.resetSeichiEntryForTest?.();
  entry.initSeichiEntry({
    elements: { mainContainer: el(), spotContainer: el(), routeContainer: el(), mainBackButton: el("button"), spotBackButton: el("button"), routeBackButton: el("button"), homeLink: el("button"), homeBadge: el("span") },
    photoElements: { screen: el("section"), content: el(), title: el("h2"), backButton: el("button") },
    navigate: (name) => { current = name; log.push(["navigate", name]); },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: () => {},
    appBaseUrl: () => "https://example.test/app/index.html",
    currentScreen: () => current,
    location: { href: "https://example.test/app/index.html" },
    history: { state: null, replaceState: () => {} },
    loadModules: async () => [{ initSeichiScreen: () => {}, openSeichi: (o) => log.push(["openSeichi", o.returnScreen]), openPlanner: (o) => { log.push(["openPlanner", o.view, o.preset, o.returnScreen]); return true; }, getSeichiSpotSummary: () => null, listSeichiSpotIds: () => [], openSpot: () => {} }, { initSeichiPhotoEntry: () => {} }, {}],
  });
  await entry.openSeichiPlannerFromOutside({ view: "feed", preset: { feedSource: "x" } }, { returnScreen: "qa" });
  await entry.openSeichiPlannerFromOutside({ view: "form", preset: { template: "mv" } }, { returnScreen: "seichi" });
  await wait(0);
  assertEqual(log.filter((item) => item[0] === "openPlanner"), [["openPlanner", "feed", { feedSource: "x" }, "qa"], ["openPlanner", "form", { template: "mv" }, null]], "入口：preset と戻り先（聖地巡礼の中からなら戻り先なし＝今までどおり）を渡す");
  entry.resetSeichiEntryForTest?.();
}

export async function runQaSeichiPlannerV470Tests() {
  runConstantsAndActionTests();
  runAskReadingTests();
  await runAnswerTests();
  if (typeof HTMLElement !== "undefined") await runScreenTests();
  else console.log("（画面のテストはブラウザのテストのページで動かす）");
  resetSeichiPlannerDataForTest();
}
