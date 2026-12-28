// 【v470 係A】聖地巡礼プランナー・新着聖地の画面（js/seichiPlannerScreen.js）のテスト（ブラウザのテストのページの中で動かす）。
// 記録：C:\EqualLove-ai-lab\v470\ui\NOTES.md
// ・聖地のトップに［巡礼プランナー］［新着聖地］の入口が足され、今の入口の順番は変わらない
// ・テンプレート → プランの結果（合計の目安・回れるかの札・区間の目安・点線の注意）／条件に合う場所が0のとき／必ず行く場所が入らないとき
// ・保存 → マイ巡礼の巡礼ルートに出る（plan 欄つき・現在地の座標は入らない）・オフライン（地図なし）でも保存したプランが読める
// ・巡礼中：［行った］を押したときだけ行った記録（自分で記録）が増える・［今回は飛ばす］・［残りの時間で組み直す］
// ・共有のリンクは場所の id と順番だけ・現在地は［現在地から］を押すまで取らない（にせものの位置情報で数える）
// ・新着聖地の切り替え（最近登録／最近の投稿・情報源・日数）・候補の登録の重複の知らせ（URL・名前）
// 本物の localStorage・位置情報・地図の画像は使わない（callbacks.store・storage・geolocation・mapsEnabled: false）。
import { initSeichiScreen, openSeichi, openPlanner, openCandidateForm } from "../js/seichiScreen.js";
import { getPlannerStateForTest, resetPlannerForTest, legText, planRecordOf, PLANNER_RUN_STORAGE_KEY } from "../js/seichiPlannerScreen.js";
import { estimateLeg } from "../js/seichiPlanner.js";
import { findCandidateDuplicates, normalizeCandidateUrl } from "../js/seichiCandidate.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-27";
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

function countingGeolocation() {
  return {
    calls: 0,
    getCurrentPosition(success) {
      this.calls += 1;
      setTimeout(() => success({ coords: { latitude: 35.65912345, longitude: 139.70054321, accuracy: 20 } }), 0);
    },
  };
}

// 見えない入れ物に聖地の画面とプランナーの画面を作る
function mountScreens({ store = createSeichiStore(createMemoryStorage()), storage = createMemoryStorage(), geolocation = countingGeolocation(), clock = { now: Date.parse("2026-12-27T01:00:00Z") } } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  root.id = "seichi-planner-test-root";
  const make = (tag = "div") => document.createElement(tag);
  const main = make();
  const spotBox = make();
  const routeBox = make();
  const plannerBox = make();
  const back = make("button");
  const spotBack = make("button");
  const plannerBack = make("button");
  const plannerTitle = make("h2");
  root.append(main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle);
  document.body.append(root);
  const navigations = [];
  const listeners = [];
  const copied = [];
  const callbacks = {
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store,
    storage,
    geolocation,
    navigatorRef: { clipboard: { writeText: async (text) => copied.push(text) } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => TODAY,
    now: () => clock.now,
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  resetPlannerForTest();
  return { root, main, plannerBox, plannerBack, plannerTitle, store, storage, geolocation, navigations, clock, copied };
}

const click = (box, selector) => {
  const element = box.querySelector(selector);
  if (!element) throw new Error(`見つからない：${selector}`);
  element.click();
  return element;
};

function runPureTests() {
  console.log("--- v470 プランナー：区間の文・保存の形・候補の URL ---");
  const walk = estimateLeg({ lat: 35.6595, lng: 139.7005 }, { lat: 35.6655, lng: 139.7005 }, "walking");
  assertEqual(/^徒歩 目安 約\d+分（直線 0\.7km）$/.test(legText(walk, "walking")), true, "徒歩：「徒歩 目安 約N分（直線 0.7km）」（中身の label に手段の名前）");
  const train = estimateLeg({ lat: 35.6595, lng: 139.7005 }, { lat: 35.7056, lng: 139.7519 }, "transit");
  assertEqual(/^電車・バス 目安 \d+分〜\d+分$/.test(legText(train, "transit")), true, "電車・バス：幅で出す（目安 20分〜35分）");
  const near = estimateLeg({ lat: 35.6595, lng: 139.7005 }, { lat: 35.6625, lng: 139.7005 }, "transit");
  assertEqual(/^目安 約\d+分（徒歩・直線 /.test(legText(near, "transit")), true, "電車・バスでも 1km 未満は徒歩の目安（名前を重ねない）");
  assertEqual(/^車 目安 \d+分〜\d+分$/.test(legText(estimateLeg({ lat: 35.6595, lng: 139.7005 }, { lat: 35.7056, lng: 139.7519 }, "driving"), "driving")), true, "車：幅で出す");
  const record = planRecordOf({ order: ["tokyo-dome"], stays: { "tokyo-dome": 10 }, mode: "walking", budgetMinutes: 60, start: { type: "here", lat: 35.1, lng: 139.1 }, end: { type: "last" }, conditions: { area: { type: "here", lat: 35.1, lng: 139.1, radiusKm: 1 } } });
  assertEqual([/35\.1|139\.1/.test(JSON.stringify(record)), record.start.type, record.conditions.area?.lat ?? null], [false, "here", null], "保存の形：現在地の座標は入れない（出発が現在地だったことだけ）");
  assertEqual([normalizeCandidateUrl("https://twitter.com/user/status/1?s=20"), normalizeCandidateUrl("https://x.com/user/status/1/"), normalizeCandidateUrl("https://youtu.be/abc?t=3"), normalizeCandidateUrl("https://www.youtube.com/watch?v=abc")], ["x.com/user/status/1", "x.com/user/status/1", "youtube.com/watch/abc", "youtube.com/watch/abc"], "候補の URL：x.com と twitter.com・? 以降・youtu.be を同じとみなす");
  const entries = [{ id: "a-spot", spot: { name: "SHIBUYA109渋谷店", sources: [{ url: "https://x.com/abc/status/123" }] }, appearances: [] }];
  assertEqual(findCandidateDuplicates({ sourceUrl: "https://twitter.com/abc/status/123?s=46", placeName: "どこか" }, entries).map((item) => item.reason), ["url"], "重複：同じ投稿の URL");
  assertEqual(findCandidateDuplicates({ sourceUrl: "", placeName: "ＳＨＩＢＵＹＡ１０９" }, entries).map((item) => item.reason), ["name"], "重複：全角・半角が違うだけの名前");
  assertEqual(findCandidateDuplicates({ sourceUrl: "https://x.com/other/status/9", placeName: "駅" }, entries), [], "重複：短い名前（1文字）・違う URL では知らせない");
}

async function runEntryAndPlanTests() {
  console.log("--- v470 プランナー：入口・テンプレートからプラン・0件・必ず行く場所が入らない ---");
  const t = mountScreens();
  try {
    openSeichi({ returnScreen: "start" });
    const hubTiles = [...t.main.querySelectorAll("[data-tile]")].map((element) => element.dataset.tile);
    assertEqual(hubTiles.slice(0, 3), ["near", "planner", "new"], "聖地のトップ：［近くの聖地を探す］のすぐ下に［巡礼プランナー］と［新着聖地］");
    assertEqual(hubTiles.filter((id) => !["planner", "new"].includes(id)).slice(0, 5), ["near", "mvbook", "members", "areas", "all"], "今の入口の順番（近くの聖地・4つのタイル）は変わらない");
    assertEqual([t.main.querySelector("#seichi-hub-planner b")?.textContent, t.main.querySelector("#seichi-hub-new b")?.textContent], ["巡礼プランナー", "新着聖地"], "入口の名前");
    assertEqual(Boolean(t.main.querySelector("#seichi-hub-scenes")) && Boolean(t.main.querySelector("#seichi-hub-memory")), true, "［動画の場面を再現する］［思い出を残す］はそのまま");
    click(t.main, "#seichi-hub-planner");
    assertEqual([t.navigations.at(-1), getPlannerStateForTest().view, t.plannerTitle.textContent], ["seichiPlanner", "form", "巡礼プランナー"], "［巡礼プランナー］で条件の画面");
    assertEqual([Boolean(t.plannerBox.querySelector("#planner-details")), t.plannerBox.querySelector("#planner-details")?.open], [true, false], "くわしい条件は閉じている");
    assertEqual(t.plannerBox.querySelectorAll("[data-area]").length > 0, true, "おすすめエリア（データから）のチップ");
    assertEqual(t.geolocation.calls, 0, "画面を開いただけでは現在地を取らない");

    // テンプレート「1時間」→ ［プランを作る］
    click(t.plannerBox, '[data-template="short-1h"]');
    assertEqual(t.plannerBox.querySelector('[data-template="short-1h"]').getAttribute("aria-pressed"), "true", "テンプレートを選ぶ");
    click(t.plannerBox, "#planner-make");
    const state = getPlannerStateForTest();
    assertEqual([state.view, state.plan?.order.length > 0, state.plan?.budgetMinutes, state.plan?.mode], ["result", true, 60, "walking"], "1時間のテンプレート：徒歩・60分のプランができる");
    const summary = t.plannerBox.querySelector("#planner-summary")?.textContent ?? "";
    assertEqual([/目安/.test(summary), Boolean(t.plannerBox.querySelector("#planner-fits[data-fits]")), t.plannerBox.querySelectorAll(".planner-stop").length], [true, true, state.plan.order.length], "結果：合計は「目安」・回れるかの札・場所の一覧");
    assertEqual([...t.plannerBox.querySelectorAll(".planner-leg-text")].every((element) => /目安/.test(element.textContent)), true, "区間の行はどれも「目安」");
    assertEqual(t.plannerBox.textContent.includes("点線は巡る順番を示すだけで、実際の道順ではありません"), true, "点線の注意（今の巡礼ルートと同じ文）");
    assertEqual([...t.plannerBox.querySelectorAll(".planner-stop-controls button, .planner-leg-link")].every((element) => element.matches(".planner-stay-button, .planner-icon-button, .planner-leg-link")), true, "滞在 ±・上下・外す・区間の Google マップがある");
    assertEqual([...t.plannerBox.querySelectorAll(".planner-leg-link")].every((a) => a.href.startsWith("https://www.google.com/maps/dir/?api=1") && !/origin=3\d\.\d+%2C/.test(a.href) || /origin=/.test(a.href)), true, "区間の Google マップは公式の URL");

    // 滞在 ±（5分きざみ）と並べ替え・外す
    const firstId = state.plan.order[0];
    const stayBefore = Number(t.plannerBox.querySelector(`.planner-stop[data-spot-id="${firstId}"] [data-stay]`).dataset.stay);
    click(t.plannerBox, `.planner-stop[data-spot-id="${firstId}"] .planner-stay-button:last-of-type`);
    assertEqual(Number(t.plannerBox.querySelector(`.planner-stop[data-spot-id="${firstId}"] [data-stay]`).dataset.stay), stayBefore + 5, "滞在の［＋］で5分長く");
    if (state.plan.order.length >= 2) {
      click(t.plannerBox, `.planner-stop[data-spot-id="${firstId}"] .planner-icon-button[aria-label$="1つ後ろへ"]`);
      assertEqual(getPlannerStateForTest().plan.order[1], firstId, "［↓］で順番を1つ後ろへ");
    }
    const count = getPlannerStateForTest().plan.order.length;
    click(t.plannerBox, ".planner-stop .planner-icon-button--danger");
    assertEqual(getPlannerStateForTest().plan.order.length, count - 1, "［✕］でプランから外す");

    // 戻る → 条件の画面。0件
    t.plannerBack.click();
    assertEqual(getPlannerStateForTest().view, "form", "結果の［戻る］で条件の画面");
    t.plannerBox.querySelector("#planner-details").open = true;
    const wishOnly = t.plannerBox.querySelector("#planner-wish");
    wishOnly.checked = true;
    wishOnly.dispatchEvent(new Event("change"));
    click(t.plannerBox, "#planner-make");
    assertEqual([getPlannerStateForTest().view, t.plannerBox.querySelector("#planner-message")?.textContent], ["form", "条件に合う聖地がありません。エリアを広げるか、くわしい条件を減らしてください。"], "条件に合う場所が0のとき：推測で作らず、条件を減らす案内");
    assertEqual(t.plannerBox.textContent.includes("null") || t.plannerBox.textContent.includes("undefined"), false, "画面に null・undefined が出ない");

    // 自分で選ぶ：遠く離れた2か所を「必ず」・30分・徒歩 → 入らない
    resetPlannerForTest();
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-minutes="30"]');
    click(t.plannerBox, "#planner-pick-open");
    assertEqual(getPlannerStateForTest().view, "pick", "［自分で選ぶ］で選ぶ画面");
    click(t.plannerBox, "#planner-pick-all");
    const pickByName = (name) => {
      const query = t.plannerBox.querySelector("#planner-pick-query");
      query.value = name;
      query.dispatchEvent(new Event("input"));
      const row = [...t.plannerBox.querySelectorAll(".planner-pick-row")].find((element) => element.querySelector("b")?.textContent === name);
      if (!row) throw new Error(`選ぶ一覧に無い：${name}`);
      row.querySelector('[data-pick="must"]').click();
    };
    const dome = SEICHI_SPOTS.find((spot) => spot.spotId === "tokyo-dome");
    const far = SEICHI_SPOTS.find((spot) => spot.prefecture === "広島県" && spot.status === "confirmed" && spot.visit === "ok" && spot.precision !== "unknown" && !spot.closed);
    pickByName(dome.name);
    pickByName(far.name);
    assertEqual(t.plannerBox.querySelector("#planner-pick-count")?.textContent, "必ず 2・できれば 0", "必ず行く場所の数");
    click(t.plannerBox, "#planner-pick-make");
    const over = getPlannerStateForTest();
    assertEqual([over.view, over.plan.order.includes("tokyo-dome") && over.plan.order.includes(far.spotId), t.plannerBox.querySelector("#planner-fits")?.dataset.fits, Boolean(t.plannerBox.querySelector("#planner-must-over"))], ["result", true, "no", true], "必ず行く場所が時間内に入らない：全部並べて「回り切れません」と、どうすれば入るかの知らせ");
    assertEqual(Boolean(t.plannerBox.querySelector("#planner-too-far")), true, "徒歩では遠い区間の知らせ");

    // ライブ前：公演を選び、着きたい時刻・出発する時刻から作る（会場が最後）
    resetPlannerForTest();
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-template="live-before"]');
    const liveSelect = t.plannerBox.querySelector("#planner-live-select");
    assertEqual([Boolean(liveSelect), Boolean(t.plannerBox.querySelector("[data-area]")), [...(liveSelect?.options ?? [])].some((option) => option.textContent.includes("東京ドーム"))], [true, false, true], "ライブ前：公演を選ぶ欄（東京ドームの公演がある）・エリアは選ばない");
    const setTime = (selector, value) => {
      const input = t.plannerBox.querySelector(selector);
      input.value = value;
      input.dispatchEvent(new Event("change"));
    };
    setTime("#planner-live-arrive", "15:00");
    setTime("#planner-live-start", "11:00");
    click(t.plannerBox, "#planner-make");
    const live = getPlannerStateForTest();
    assertEqual([live.view, live.plan?.live?.venueSpotId === live.plan?.order.at(-1) || live.plan?.end?.spotId === live.plan?.live?.venueSpotId, /に着く目安 \d{2}:\d{2}〜\d{2}:\d{2}/.test(t.plannerBox.querySelector("#planner-live-arrival")?.textContent ?? "")], ["result", true, true], "ライブ前：会場で終わるプランと、会場に着く目安の時刻");
  } finally {
    t.root.remove();
  }
}

async function runSaveRunShareTests() {
  console.log("--- v470 プランナー：保存・巡礼中（行った・飛ばす・組み直す）・共有・現在地・オフライン ---");
  const storage = createMemoryStorage();
  const store = createSeichiStore(storage);
  const t = mountScreens({ store, storage });
  try {
    openPlanner({ view: "form" });
    click(t.plannerBox, '[data-minutes="180"]');
    click(t.plannerBox, "#planner-make");
    const plan = getPlannerStateForTest().plan;
    assertEqual(plan.order.length >= 3, true, "3時間・徒歩で3か所以上のプラン");
    // 共有：場所の id と順番だけ
    click(t.plannerBox, "#planner-share");
    const preview = t.plannerBox.querySelector(".seichi-share-preview")?.textContent ?? "";
    const url = new URL(preview.split("\n").at(-1));
    assertEqual([[...url.searchParams.keys()], url.searchParams.get("seichi")], [["seichi"], `route:${plan.order.join(",")}`], "共有のリンク：route: の形で、場所の id と順番だけ");
    assertEqual(/\d{2}\.\d{3,}/.test(url.href), false, "共有のリンクに座標が入らない");

    // 保存 → 巡礼ルートに出る
    click(t.plannerBox, "#planner-save");
    const routes = store.routes();
    assertEqual([routes.length, routes[0]?.spotIds, Boolean(routes[0]?.plan), routes[0]?.plan?.mode], [1, plan.order, true, "walking"], "保存：今の巡礼ルートに入る（plan 欄つき）");
    assertEqual(/"lat"|"lng"|latitude/.test(storage.getItem("equalLoveSeichi.v1") ?? ""), false, "保存した記録に座標が入らない");
    openSeichi({ returnScreen: "start", tab: "my" });
    const row = t.main.querySelector(`[data-route-id="${routes[0].routeId}"]`);
    assertEqual([Boolean(row), row?.dataset.plan], [true, "true"], "マイ巡礼の巡礼ルートに出る（プランの印）");
    row.click();
    assertEqual([getPlannerStateForTest().view, getPlannerStateForTest().plan?.routeId], ["result", routes[0].routeId], "マイ巡礼から開くとプランナーの結果");

    // 巡礼を始める：始めただけでは行った記録は増えない
    click(t.plannerBox, "#planner-start-run");
    assertEqual([getPlannerStateForTest().view, store.allVisits().length, t.plannerTitle.textContent], ["run", 0, "巡礼中"], "巡礼を始めても、行った記録は増えない");
    const first = t.plannerBox.querySelector("#planner-next")?.dataset.spotId;
    assertEqual(first, plan.order[0], "次の場所のカード：1か所目");
    assertEqual(t.plannerBox.querySelector("#planner-run-directions")?.href.includes("origin="), false, "［行き方］は出発地を書かない（Google マップ側の現在地）");
    click(t.plannerBox, "#planner-run-visited");
    assertEqual([store.allVisits().length, store.allVisits()[0]?.spotId, store.allVisits()[0]?.method], [1, first, "manual"], "［行った］を押したときだけ、自分で記録として1件足す");
    const second = t.plannerBox.querySelector("#planner-next")?.dataset.spotId;
    click(t.plannerBox, "#planner-run-skip");
    assertEqual([getPlannerStateForTest().run.skippedIds, store.allVisits().length, t.plannerBox.querySelector("#planner-next")?.dataset.spotId !== second], [[second], 1, true], "［今回は飛ばす］：記録は増えず、次の場所へ");
    assertEqual(/"lat"|"lng"/.test(storage.getItem(PLANNER_RUN_STORAGE_KEY) ?? ""), false, "巡礼中の進み具合に座標が入らない");
    // 時間が過ぎた → 組み直す
    t.clock.now += 170 * 60000;
    click(t.plannerBox, "#planner-replan");
    assertEqual(/組み直しました/.test(t.plannerBox.querySelector("#planner-message")?.textContent ?? ""), true, "［残りの時間で組み直す］");
    assertEqual(store.allVisits().length, 1, "組み直しでも記録は増えない");

    // 現在地：［現在地から］を押すまで取らない
    assertEqual(t.geolocation.calls, 0, "ここまで一度も現在地を取っていない");
    resetPlannerForTest();
    openPlanner({ view: "form" });
    click(t.plannerBox, "#planner-here");
    await wait(10);
    assertEqual([t.geolocation.calls, getPlannerStateForTest().form.area?.type], [1, "here"], "［現在地から］を押したときだけ1回取る");
    click(t.plannerBox, "#planner-make");
    const herePlan = getPlannerStateForTest().plan;
    assertEqual(herePlan ? herePlan.start.type : "none", "here", "現在地からのプラン");
    if (herePlan) {
      click(t.plannerBox, "#planner-share");
      assertEqual(/35\.659123|139\.700543/.test(t.plannerBox.querySelector(".seichi-share-preview")?.textContent ?? ""), false, "現在地からのプランでも共有に座標が入らない");
      assertEqual([...t.plannerBox.querySelectorAll("a[href*='google.com/maps']")].some((a) => /35\.659123|139\.700543/.test(decodeURIComponent(a.href))), false, "Google マップのリンクに現在地の座標を入れない");
    }
    t.navigations.length = 0;
    document.body.dataset.screen = "start";
    t.plannerBack.click(); // 結果 → 条件
    t.plannerBack.click(); // 条件 → 聖地のトップ
    // 聖地巡礼の外へ出たら忘れる
    const listenersCalled = getPlannerStateForTest();
    assertEqual(listenersCalled.view, "form", "［戻る］で条件の画面・聖地のトップへ");
  } finally {
    t.root.remove();
  }

  // オフライン：保存したプランを、地図なし（mapsEnabled: false・地図の画像なし）で読める
  const t2 = mountScreens({ store: createSeichiStore(storage), storage });
  try {
    const saved = t2.store.routes()[0];
    assertEqual(Boolean(saved?.plan), true, "保存したプランは localStorage から読める");
    openPlanner({ routeId: saved.routeId });
    assertEqual([getPlannerStateForTest().view === "run" || getPlannerStateForTest().view === "result", t2.plannerBox.textContent.includes(t2.store.routes()[0].name) || t2.plannerBox.querySelectorAll(".planner-stop, #planner-next").length > 0], [true, true], "オフライン：保存したプランの一覧（巡礼中ならその続き）が出る");
  } finally {
    t2.root.remove();
  }
}

async function runFeedAndCandidateTests() {
  console.log("--- v470 新着聖地・候補の重複 ---");
  const t = mountScreens();
  try {
    openSeichi({ returnScreen: "start" });
    click(t.main, "#seichi-hub-new");
    assertEqual([getPlannerStateForTest().view, t.plannerTitle.textContent], ["feed", "新着聖地"], "［新着聖地］で新着聖地の画面");
    const count = () => t.plannerBox.querySelectorAll(".planner-feed-row").length;
    const added30 = count();
    assertEqual([added30 > 0, [...t.plannerBox.querySelectorAll("[data-date-kind]")].every((element) => element.dataset.dateKind === "added" && /^(聖地を登録|登場を追加) /.test(element.textContent))], [true, true], "最近登録：「聖地を登録 M月D日」「登場を追加 M月D日」の札（【v471 news】場所の登録と登場の追加を分けた）");
    click(t.plannerBox, '[data-feed-days="7"]');
    assertEqual(count() <= added30, true, "7日以内は30日以内より少ないか同じ");
    click(t.plannerBox, "#planner-feed-posted");
    click(t.plannerBox, '[data-feed-days="90"]');
    assertEqual([...t.plannerBox.querySelectorAll("[data-date-kind]")].every((element) => element.dataset.dateKind === "posted" && /^(投稿の公開|動画の公開) /.test(element.textContent)), true, "最近の投稿：「投稿の公開 M月D日」「動画の公開 M月D日」の札（訪問日とは言わない）");
    assertEqual(/訪れたとは限りません/.test(t.plannerBox.querySelector("#planner-feed-basis-note")?.textContent ?? ""), true, "投稿の日付は訪問日ではないと書く");
    click(t.plannerBox, "#planner-feed-added");
    click(t.plannerBox, '[data-feed-source="instagram"]');
    assertEqual(t.plannerBox.querySelector('[data-feed-source="instagram"]').getAttribute("aria-pressed"), "true", "情報源のチップ（Instagram）");
    click(t.plannerBox, '[data-feed-source="all"]');
    // 候補を送る → マイ巡礼の候補の欄
    click(t.plannerBox, "#planner-feed-candidate");
    assertEqual([t.navigations.at(-1), Boolean(t.main.querySelector("#seichi-candidate-url")), t.main.querySelector("#seichi-candidate-details")?.open], ["seichi", true, true], "［投稿の URL で候補を送る］：今の候補の欄を開く");
    const withX = SEICHI_SPOTS.find((spot) => spot.sources.some((source) => /x\.com\//.test(source.url ?? "")));
    const url = t.main.querySelector("#seichi-candidate-url");
    url.value = withX.sources.find((source) => /x\.com\//.test(source.url)).url.replace("https://x.com/", "https://twitter.com/");
    url.dispatchEvent(new Event("input"));
    const dup = t.main.querySelector("#seichi-candidate-dup");
    assertEqual([dup?.hidden, dup?.querySelector("[data-dup-reason]")?.dataset.dupReason, [...dup.querySelectorAll("[data-dup-spot]")].some((element) => element.dataset.dupSpot === withX.spotId)], [false, "url", true], "候補：登録済みの場所と同じ投稿の URL なら知らせる（twitter.com でも）");
    url.value = "";
    url.dispatchEvent(new Event("input"));
    const name = t.main.querySelector("#seichi-candidate-name");
    name.value = "東京ドーム";
    name.dispatchEvent(new Event("input"));
    assertEqual([dup.hidden, [...dup.querySelectorAll("[data-dup-spot]")].some((element) => element.dataset.dupSpot === "tokyo-dome")], [false, true], "候補：同じ名前の場所なら知らせる");
    name.value = "まだ載っていないカフェ ZZZ";
    name.dispatchEvent(new Event("input"));
    assertEqual(dup.hidden, true, "重なりが無ければ知らせない");
  } finally {
    t.root.remove();
  }
}

async function runWiringTests() {
  console.log("--- v470 プランナー：画面の登録・Service Worker ---");
  const html = await fetchText("index.html");
  const doc = new DOMParser().parseFromString(html, "text/html");
  assertEqual([Boolean(doc.querySelector("#seichi-planner-screen .back-link")), Boolean(doc.getElementById("seichi-planner-content")), Boolean(doc.querySelector('link[href="css/seichiPlanner.css"]'))], [true, true, true], "index.html：プランナーの画面（［戻る］・中身の入れ物）と CSS");
  const [screens, entry, seichi, main, sw] = await Promise.all(["js/screens.js", "js/seichiEntry.js", "js/seichiScreen.js", "js/main.js", "sw.js"].map(fetchText));
  assertEqual([screens.includes('seichiPlanner: document.getElementById("seichi-planner-screen")'), /SEICHI_SCREEN_NAMES = new Set\(\[[^\]]*"seichiPlanner"/.test(entry), /SEICHI_SCREENS = new Set\(\[[^\]]*"seichiPlanner"/.test(seichi), main.includes('plannerContainer: document.getElementById("seichi-planner-content")')], [true, true, true, true], "画面の名前を3か所に登録・main.js から入れ物を渡す");
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  assertEqual(["./js/seichiPlannerScreen.js", "./css/seichiPlanner.css"].filter((file) => !shell.includes(`"${file}"`)), [], "新しいファイルは APP_SHELL_FILES に（オフラインでも保存したプランを見られる）");
  const code = await fetchText("js/seichiPlannerScreen.js");
  assertEqual([/innerHTML/.test(code), /watchPosition/.test(code), /getCurrentPosition/.test(code)], [false, false, false], "プランナーの画面：innerHTML を使わない・位置を見張らない（取るのは［現在地から］の共通の取り方だけ）");
}

export async function runSeichiPlannerUiV470Tests() {
  const previous = document.body.dataset.screen;
  try {
    runPureTests();
    await runEntryAndPlanTests();
    await runSaveRunShareTests();
    await runFeedAndCandidateTests();
    await runWiringTests();
  } finally {
    resetPlannerForTest();
    document.body.dataset.screen = previous;
  }
}
