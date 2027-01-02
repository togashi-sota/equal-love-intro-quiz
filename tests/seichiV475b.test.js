// 【v475b seichi 係】画像・写真を読み込めなかったときの文字の統一／保存したプランの複製の安全確認（2027-01-02 本人の依頼 §5）。
// 記録：C:\EqualLove-ai-lab\v475b\seichi\NOTES.md
// §5-1 文字の決まり：小さな印は「○○を読み込めません」（句の切れ目で折り返す）、文は「○○を読み込めませんでした」。
//      写真が登録されていないとき（「写真なし」「写真はまだありません」）と、読み込みに失敗したときは引き続き分ける。
// §5-2 複製で、元のプランが変わらないこと・巡礼の進み具合（plannerRun）と行った記録（visits）が写らないこと・
//      複製のあとに元／複製を直す・消すしても、もう一方に影響しないこと・古いバックアップと合わせても増えたり消えたりしないこと。
// 本物の位置情報・地図・保存場所は使わない（にせもの）。架空の現在地は千葉県八千代市あたり（本人の位置ではない）。
import { initSeichiScreen, openSeichi, openPlanner, setMapForTest } from "../js/seichiScreen.js";
import { resetPlannerForTest } from "../js/seichiPlannerScreen.js";
import { sanitizePlan } from "../js/seichiPlanSanitize.js";
import { createSeichiStore, createMemoryStorage, mergeSeichiStates, SEICHI_STORAGE_KEY } from "../js/seichiStore.js";
import { PLANNER_RUN_STORAGE_KEY, savedPlannerPlans, plannerRouteState } from "../js/seichiPlannerRun.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { noPhotoElement, artOfCategory } from "../js/seichiArt.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { assertEqual } from "./test-utils.js";

const YACHIYO = { lat: 35.6935, lng: 140.083 }; // 架空の現在地（千葉県八千代市あたり）
const text = (element) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
const instantGeolocation = (position) => ({ calls: 0, getCurrentPosition(ok) { this.calls += 1; setTimeout(() => ok({ coords: { latitude: position.lat, longitude: position.lng, accuracy: 30 } }), 0); } });

// ---- 画面の下ごしらえ（tests/seichiV475.test.js と同じ形） ----
function mount({ storage = createMemoryStorage() } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  const make = (tag = "div") => document.createElement(tag);
  const main = make();
  main.className = "seichi-content";
  const spotBox = make();
  const routeBox = make();
  const plannerBox = make();
  const back = make("button");
  const spotBack = make("button");
  const plannerBack = make("button");
  const plannerTitle = make("h2");
  root.append(main, spotBox, routeBox, plannerBox, back, spotBack, plannerBack, plannerTitle);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const callbacks = {
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: createSeichiStore(storage),
    storage,
    geolocation: instantGeolocation(YACHIYO),
    permissions: { query: async () => ({ state: "granted" }) },
    navigatorRef: { clipboard: { writeText: async () => {} } },
    mapsEnabled: false,
    guideEnabled: false,
    today: () => "2027-01-02",
    now: () => Date.parse("2027-01-02T01:00:00Z"),
    oshiIds: () => [],
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack, plannerContainer: plannerBox, plannerBackButton: plannerBack, plannerTitle }, callbacks);
  callbacks.navigate("start");
  resetPlannerForTest(); // 前のテストの進み具合（メモリーの中）を忘れる
  return {
    plannerBox,
    store: callbacks.store,
    storage,
    cleanup: () => {
      callbacks.navigate("start");
      setMapForTest(null);
      root.remove();
      resetPlannerForTest();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

const SPOT_IDS = SEICHI_SPOTS.filter((spot) => Number.isFinite(spot.lat) && spot.visit !== "no-visit" && !spot.country).slice(0, 4).map((spot) => spot.spotId);
const planOf = (ids) => sanitizePlan({ v: 1, order: ids, mode: "walking", budgetMinutes: 180, stays: { [ids[0]]: 20 }, start: { type: "none" }, end: { type: "last" }, conditions: {} }, { spotIds: ids });
const ROUTE_KEYS = ["createdAt", "name", "plan", "routeId", "spotIds", "updatedAt"]; // 巡礼ルートの項目（v470 からの形。複製で増えない）
const RUN_WORDS = /doneIds|skippedIds|startedAt|visitId|"visits"/; // 巡礼の進み具合・行った記録の項目

function openRoute(routeId) {
  openSeichi({ returnScreen: "start" });
  openPlanner({ routeId });
}
const routeJson = (store, routeId) => JSON.stringify(store.getRoute(routeId));

// ---- §5-1. 読み込めなかったときの文字 ----
async function runWordingTests() {
  console.log("--- v475b seichi §5：画像・写真を読み込めなかったときの文字 ---");
  const fallback = artOfCategory("cafe");
  const marks = ["none", "unavailable", "video-unavailable"].map((reason) => {
    const box = noPhotoElement(fallback, "card", { reason });
    return {
      text: text(box),
      visual: box.dataset.visual,
      phrases: [...box.querySelectorAll(".seichi-nophoto-phrase")].map((element) => element.textContent),
      pieces: [...box.querySelectorAll(".seichi-nophoto-piece")].map((element) => element.textContent),
      images: box.querySelectorAll("img").length,
    };
  });
  assertEqual(
    marks,
    [
      { text: "写真なし", visual: "no-photo", phrases: [], pieces: [], images: 0 },
      { text: "写真を読み込めません", visual: "photo-unavailable", phrases: ["写真を", "読み込めません"], pieces: ["読み込め", "ません"], images: 0 },
      { text: "画像を読み込めません", visual: "video-unavailable", phrases: ["画像を", "読み込めません"], pieces: ["読み込め", "ません"], images: 0 },
    ],
    "小さな印：写真なし（登録されていない）／写真を読み込めません（場所の写真）／画像を読み込めません（関連動画）。読めないときは句の切れ目で折り返す。画像は使わない"
  );
  // 古い言い方が画面に出る文字として残っていない（コメントは除く：引用符の中の文字だけを見る）
  const files = ["js/seichiArt.js", "js/seichiScreen.js", "js/seichiPlacePhoto.js", "js/seichiPlannerScreen.js", "js/memoryPlayer.js", "js/youtubeThumbnail.js", "js/youtubeAppearancesScreen.js"];
  const sources = await Promise.all(files.map(async (path) => (await fetch(`./${path}`, { cache: "no-store" })).text()));
  const oldWords = [/["'`]写真を読めません/, /["'`]画像を読めません/, /["'`]画像を表示できません/, /["'`]この写真を表示できませんでした/];
  const leftovers = files.filter((path, i) => oldWords.some((pattern) => pattern.test(sources[i])));
  assertEqual(leftovers, [], "古い言い方（写真を読めません・画像を読めません・画像を表示できません・この写真を表示できませんでした）が画面の文字に残っていない");
  const screenJs = sources[1];
  assertEqual(
    [screenJs.includes('"写真はまだありません", "自由に使える写真が見つかっていない場所です"'), screenJs.includes('"写真を読み込めませんでした", "電波の状態などで、この場所の写真を表示できません"'), screenJs.includes('"関連動画の画像を読み込めませんでした", "電波の状態などで、表示できません（この場所の写真はまだありません）"')],
    [true, true, true],
    "詳細の帯：写真がまだない（変えていない）・写真を読み込めませんでした・関連動画の画像を読み込めませんでした（2行目を「電波の状態などで、」に揃えた）"
  );
  const css = await (await fetch("./css/seichiPlanner.css", { cache: "no-store" })).text();
  assertEqual(/\.planner-visual > \.seichi-art\.is-nophoto:has\(\.seichi-nophoto-label\.is-phrases\) \.seichi-art-icon \{\s*width: 14px;/.test(css), true, "プランナーの 52px の四角：3行になるときは種類の印を小さくして収める");
}

// ---- §5-2. 保存したプランの複製の安全確認 ----
async function runDuplicateSafetyTests() {
  console.log("--- v475b seichi §5：保存したプランの複製（元のプラン・巡礼の進み具合・行った記録） ---");
  // 1. 別のプラン A を巡礼中（1か所行った）で、保存したプラン B を複製：A の進み具合・行った記録は変わらない。複製は「まだ始めていない」
  {
    const t = mount();
    try {
      const a = t.store.saveRoute({ name: "巡礼中のプラン", spotIds: SPOT_IDS.slice(0, 2), plan: planOf(SPOT_IDS.slice(0, 2)) });
      const b = t.store.saveRoute({ name: "あしたのプラン", spotIds: SPOT_IDS.slice(1, 4), plan: planOf(SPOT_IDS.slice(1, 4)) });
      t.store.addVisit(SPOT_IDS[0], { date: "2027-01-02" });
      t.store.addVisit(SPOT_IDS[1], { date: "2026-12-28" }); // B にも入っている場所の、前の日の記録
      t.storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: a.routeId, order: SPOT_IDS.slice(0, 2), doneIds: [SPOT_IDS[0]], skippedIds: [], startedAt: Date.parse("2027-01-02T00:00:00Z"), budgetMinutes: 180 }));
      const runBefore = t.storage.getItem(PLANNER_RUN_STORAGE_KEY);
      const visitsBefore = JSON.stringify(t.store.snapshot().visits);
      const aBefore = routeJson(t.store, a.routeId);
      const bBefore = routeJson(t.store, b.routeId);
      openRoute(b.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copy = t.store.routes().find((route) => ![a.routeId, b.routeId].includes(route.routeId));
      assertEqual(
        [Boolean(copy), t.storage.getItem(PLANNER_RUN_STORAGE_KEY) === runBefore, JSON.stringify(t.store.snapshot().visits) === visitsBefore, routeJson(t.store, a.routeId) === aBefore, routeJson(t.store, b.routeId) === bBefore],
        [true, true, true, true, true],
        "複製：巡礼中のプランの進み具合・行った記録（2件）・元のプラン B・別のプラン A は変わらない"
      );
      const run = JSON.parse(t.storage.getItem(PLANNER_RUN_STORAGE_KEY));
      const { items, running } = savedPlannerPlans({ routes: t.store.routes(), run });
      assertEqual(
        [running?.routeId === a.routeId, plannerRouteState(copy.routeId, run), items.map((item) => item.routeId).includes(copy.routeId), items.map((item) => item.routeId).includes(b.routeId)],
        [true, "saved", true, true],
        "複製は「まだ始めていない」（保存したプランの一覧に出る）。巡礼の途中は A のまま（複製は「続きから」にならない）"
      );
      assertEqual([Object.keys(copy).sort(), RUN_WORDS.test(JSON.stringify(copy))], [ROUTE_KEYS, false], "複製したルートの項目は今までのルートと同じ（行った・飛ばした・始めた時刻・訪問の記録は入っていない）");
    } finally {
      t.cleanup();
    }
  }
  // 2. 巡礼中のプランを開くと巡礼中の画面（複製のボタンは出ない＝進み具合の途中のプランを写すことはない）
  {
    const t = mount();
    try {
      const a = t.store.saveRoute({ name: "巡礼中のプラン", spotIds: SPOT_IDS.slice(0, 2), plan: planOf(SPOT_IDS.slice(0, 2)) });
      t.storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: a.routeId, order: SPOT_IDS.slice(0, 2), doneIds: [SPOT_IDS[0]], skippedIds: [], startedAt: Date.parse("2027-01-02T00:00:00Z"), budgetMinutes: 180 }));
      openRoute(a.routeId);
      assertEqual([Boolean(t.plannerBox.querySelector("#planner-run-summary")), Boolean(t.plannerBox.querySelector("#planner-duplicate"))], [true, false], "巡礼中のプラン：巡礼中の画面で開き、［別のプランとして保存（複製）］は出ない");
      // ［巡礼を終える］のあと（進み具合が消えたあと）は、ふつうのプランの画面に複製が出る。複製しても進み具合は作らない
      t.plannerBox.querySelector("#planner-run-end").click();
      const duplicate = t.plannerBox.querySelector("#planner-duplicate");
      duplicate?.click();
      assertEqual([Boolean(duplicate), t.storage.getItem(PLANNER_RUN_STORAGE_KEY), t.store.routes().length], [true, null, 2], "巡礼を終えたあとの複製：ルートが1つ増えるだけ（進み具合は作らない）");
    } finally {
      t.cleanup();
    }
  }
  // 3. 複製のあと：元を直して保存 → 複製は変わらない／複製を直して保存 → 元は変わらない（名前・場所・滞在）
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "元のプラン", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      openRoute(original.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copyId = t.store.routes().find((route) => route.routeId !== original.routeId).routeId;
      const copyBefore = routeJson(t.store, copyId);
      openRoute(original.routeId);
      const nameInput = t.plannerBox.querySelector("#planner-name");
      nameInput.value = "元のプラン（直した）";
      nameInput.dispatchEvent(new Event("input"));
      t.plannerBox.querySelector(".planner-stop .planner-icon-button--danger").click();
      t.plannerBox.querySelector("#planner-save").click();
      assertEqual(
        [t.store.getRoute(original.routeId).name, t.store.getRoute(original.routeId).spotIds.length, routeJson(t.store, copyId) === copyBefore],
        ["元のプラン（直した）", SPOT_IDS.length - 1, true],
        "元を直して保存：元だけが変わり、複製（名前・場所・滞在）はそのまま"
      );
      const originalAfterEdit = routeJson(t.store, original.routeId);
      openRoute(copyId);
      t.plannerBox.querySelectorAll(".planner-stop .planner-icon-button--danger")[1].click();
      t.plannerBox.querySelector("#planner-save").click();
      assertEqual([t.store.getRoute(copyId).spotIds.length, routeJson(t.store, original.routeId) === originalAfterEdit], [SPOT_IDS.length - 1, true], "複製を直して保存：複製だけが変わり、元はそのまま");
      assertEqual(t.store.getRoute(copyId).spotIds.includes(SPOT_IDS[0]) && !t.store.getRoute(original.routeId).spotIds.includes(SPOT_IDS[0]), true, "元で外した場所は、複製には残っている（配列を共有していない）");
    } finally {
      t.cleanup();
    }
  }
  // 4. 削除：複製を消しても元と進み具合は残る／元を消しても複製は残る
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "元のプラン", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      const other = t.store.saveRoute({ name: "巡礼中のプラン", spotIds: SPOT_IDS.slice(0, 2), plan: planOf(SPOT_IDS.slice(0, 2)) });
      t.storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify({ routeId: other.routeId, order: SPOT_IDS.slice(0, 2), doneIds: [], skippedIds: [], startedAt: Date.parse("2027-01-02T00:00:00Z"), budgetMinutes: 180 }));
      const runBefore = t.storage.getItem(PLANNER_RUN_STORAGE_KEY);
      const originalBefore = routeJson(t.store, original.routeId);
      openRoute(original.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copyId = t.store.routes().find((route) => ![original.routeId, other.routeId].includes(route.routeId)).routeId;
      // 複製の画面のまま［このプランを削除］→［削除する］（消えるのは複製）
      t.plannerBox.querySelector(".seichi-delete-slot .seichi-text-button--danger").click();
      [...t.plannerBox.querySelectorAll(".seichi-delete-slot button")].find((button) => text(button) === "削除する").click();
      assertEqual([Boolean(t.store.getRoute(copyId)), routeJson(t.store, original.routeId) === originalBefore, t.storage.getItem(PLANNER_RUN_STORAGE_KEY) === runBefore], [false, true, true], "複製を削除：複製だけが消え、元のプラン・巡礼中の進み具合は残る");
      // もう一度複製して、今度は元を消す
      openRoute(original.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copy2Id = t.store.routes().find((route) => ![original.routeId, other.routeId].includes(route.routeId)).routeId;
      const copy2Before = routeJson(t.store, copy2Id);
      t.store.deleteRoute(original.routeId);
      assertEqual([Boolean(t.store.getRoute(original.routeId)), routeJson(t.store, copy2Id) === copy2Before, t.storage.getItem(PLANNER_RUN_STORAGE_KEY) === runBefore], [false, true, true], "元を削除：複製は残る（巡礼中の進み具合もそのまま）");
    } finally {
      t.cleanup();
    }
  }
  // 5. 保存していない変更があるまま複製：元は前に保存したときのまま。文の「元のプラン」は保存してある名前
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "保存した名前", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      const originalBefore = routeJson(t.store, original.routeId);
      openRoute(original.routeId);
      const nameInput = t.plannerBox.querySelector("#planner-name");
      nameInput.value = "直しかけの名前";
      nameInput.dispatchEvent(new Event("input"));
      t.plannerBox.querySelector(".planner-stop .planner-icon-button--danger").click();
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copy = t.store.routes().find((route) => route.routeId !== original.routeId);
      const message = text(t.plannerBox.querySelector("#planner-save-message"));
      assertEqual(
        [routeJson(t.store, original.routeId) === originalBefore, copy?.name, copy?.spotIds.length, message.includes("元のプラン「保存した名前」は、前に保存したときのまま"), message.includes("まだ保存していなかった変更も、こちらに入っています"), message.includes("直しかけの名前（コピー）")],
        [true, "直しかけの名前（コピー）", SPOT_IDS.length - 1, true, true, true],
        "保存していない変更のまま複製：変更は複製に入り、元は前に保存したときのまま。文の元の名前は保存してある名前（前は入力欄の名前だった）"
      );
    } finally {
      t.cleanup();
    }
  }
  // 6. バックアップと合わせる（mergeSeichiStates）：複製の前のバックアップを足しても、増えも消えもしない。複製のあとのバックアップを前の端末に足すと、複製だけが足される
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "元のプラン", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      t.store.addVisit(SPOT_IDS[0], { date: "2026-12-28" });
      const backupBefore = JSON.parse(t.storage.getItem(SEICHI_STORAGE_KEY)); // 複製の前の記録（古いバックアップ）
      openRoute(original.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const now = t.store.snapshot();
      const merged = mergeSeichiStates(now, backupBefore);
      assertEqual([merged.state.routes.length, merged.added.routes, merged.skipped.routes, merged.state.visits.length, merged.added.visits], [2, 0, 1, 1, 0], "複製の前のバックアップを足す：ルートは2つのまま（元は重ならない）・行った記録も1件のまま");
      const mergedOld = mergeSeichiStates(backupBefore, now);
      assertEqual([mergedOld.state.routes.length, mergedOld.added.routes, mergedOld.state.visits.length], [2, 1, 1], "複製のあとのバックアップを複製の前の端末に足す：複製だけが足される（行った記録は増えない）");
      // 古い形（v469 まで。plan 欄が無いルート）と合わせても、複製は消えない
      const legacy = { wish: {}, visits: [], routes: [{ routeId: original.routeId, name: "元のプラン", spotIds: SPOT_IDS, createdAt: 1, updatedAt: 1 }] };
      const mergedLegacy = mergeSeichiStates(now, legacy);
      assertEqual([mergedLegacy.state.routes.length, mergedLegacy.state.routes.every((route) => route.plan)], [2, true], "プランの欄が無い古い形の記録と合わせても、元・複製ともプランが残る（今の端末の方を残す）");
    } finally {
      t.cleanup();
    }
  }
  // 7. 複製で巡礼を始める：進み具合は複製の id で始まり、元のプランは変わらない
  {
    const t = mount();
    try {
      const original = t.store.saveRoute({ name: "元のプラン", spotIds: SPOT_IDS, plan: planOf(SPOT_IDS) });
      const originalBefore = routeJson(t.store, original.routeId);
      openRoute(original.routeId);
      t.plannerBox.querySelector("#planner-duplicate").click();
      const copyId = t.store.routes().find((route) => route.routeId !== original.routeId).routeId;
      t.plannerBox.querySelector("#planner-start-run").click();
      t.plannerBox.querySelector("#planner-run-visited").click();
      const run = JSON.parse(t.storage.getItem(PLANNER_RUN_STORAGE_KEY));
      assertEqual([run.routeId === copyId, run.doneIds.length, routeJson(t.store, original.routeId) === originalBefore, plannerRouteState(original.routeId, run)], [true, 1, true, "saved"], "複製で巡礼を始めて1か所行った：進み具合は複製のもの。元のプランは「まだ始めていない」のまま");
    } finally {
      t.cleanup();
    }
  }
}

export async function runSeichiV475bTests() {
  await runWordingTests();
  await runDuplicateSafetyTests();
}
