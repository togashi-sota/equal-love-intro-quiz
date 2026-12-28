// 【v471 back】「戻る」で元の画面・元の位置へ（本人の依頼 2026-12-28 §8・§9）のテスト。
// 記録：C:\EqualLove-ai-lab\v471\back\NOTES.md
//   1. 控え（js/backVisitStack.js）：ホームの上のシートから飛んだときだけ、シートの控えを残す（keepsFrame）。
//      ホームへ帰ったらそれだけを戻し、ほかの控えは今までどおり捨てる。何段か通っても通った順に戻る
//   2. カレンダーの見え方の写し（週・月・日・種類・メンバー・過去の予定の開閉・開いた予定）を、本物の部品で写して戻す
//   3. CD売上・テレビ出演・音楽番組の写し（開き直すと条件が書き換わる図鑑）を、本物の部品で写して戻す
//   4. 「今日はイコラブの何の日？」・アプリのお知らせのシート：飛ぶときに閉じる前の状態を渡し、開き直せる
//   5. つなぎ込み（main.js・フォトスタジオ・タイムアタックの記録・CD・特典映像図鑑・sw.js・tests.html）
import { createBackVisitStack } from "../js/backVisitStack.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { initCalendarScreen, openCalendar, captureCalendarViewState, restoreCalendarViewState, getCalendarScreenStateForTest, resetCalendarScreenStateForTest } from "../js/calendarScreen.js";
import { initCdSalesScreen, openCdSalesScreen, getCdSalesModel, captureCdSalesViewState, restoreCdSalesViewState } from "../js/cdSalesScreen.js";
import { initTvVarietyScreen, openTvVarietyScreen, captureTvVarietyViewState, restoreTvVarietyViewState } from "../js/tvVarietyScreen.js";
import { initTvAppearancesScreen, openTvAppearancesScreen, captureTvAppearancesViewState, restoreTvAppearancesViewState } from "../js/tvAppearancesScreen.js";
import { initHomeOnThisDay, openOnThisDaySheet, reopenOnThisDaySheet, getOnThisDaySheetDateForTest } from "../js/onThisDayHome.js";
import { initAppUpdatesPanel } from "../js/appUpdatesPanel.js";
import { loadGlyphsForImage } from "../js/calendarImage.js";
import { assertEqual } from "./test-utils.js";

async function source(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// ---- 1. ホームの上のシートから飛んだときの控え ----
function testSheetFrames() {
  console.log("--- v471 戻る：シートから飛んだときの控え ---");
  const stack = createBackVisitStack();
  let list = "A"; // 楽曲一覧の絞り込みのつもり（ホームへ帰ったら捨てる控え）
  let sheet = null; // 開いていたシートのつもり（ホームへ帰ったら開き直す控え）
  const reopened = [];
  stack.register("list", { capture: () => list, restore: (value) => (list = value) });
  stack.register("sheet", {
    capture: () => sheet,
    keepsFrame: (value) => Boolean(value),
    restore: (value, { visibleScreen }) => {
      if (value && visibleScreen === value.screen) reopened.push(value.kind);
    },
  });
  // シートが無いとき：ホームからは今までどおり積まない
  assertEqual(stack.commit(stack.begin("start"), "songlist"), false, "控え v471：シートの無いホームから開いた画面は積まない（今までどおり＝区別 B）");
  // シートから：シートの控えだけを積む
  sheet = { kind: "onThisDay", screen: "start", date: "2026-09-06", scrollTop: 120 };
  const token = stack.begin("start");
  sheet = null;
  list = "B";
  assertEqual(stack.commit(token, "songlist"), true, "控え v471：ホームの上のシートから飛んだときは積む");
  assertEqual([...stack.describe()], [{ from: "start", landing: "songlist" }], "控え v471：ホーム → 楽曲一覧 の1件");
  // さらに1段
  const t2 = stack.begin("songlist");
  list = "C";
  stack.commit(t2, "centers");
  stack.leaveByBack("centers", "songlist");
  assertEqual([list, reopened], ["B", []], "控え v471：上の段から戻ると、その段の写しだけ戻る（シートはまだ開かない）");
  const count = stack.leaveByBack("songlist", "start");
  assertEqual([count, reopened, list, stack.describe().length], [1, ["onThisDay"], "B", 0], "控え v471：ホームへ帰ったらシートだけ開き直し、ほかの控えは戻さず全部捨てる");
  // ホームへ別の道（ホームのボタン）で帰ったときは clear（main.js）。シートの記録は残らない
  sheet = { kind: "news", screen: "start", scrollTop: 0 };
  const t3 = stack.begin("start");
  sheet = null;
  stack.commit(t3, "officialNews");
  stack.clear();
  assertEqual([stack.leaveByBack("officialNews", "start"), reopened.length], [0, 1], "控え v471：記録を捨てたあとは開き直さない");
  // 途中の画面の上のシート（カレンダーの「何の日？」）：カレンダーへ帰ったら開き直す
  sheet = { kind: "onThisDay", screen: "calendar", date: null, scrollTop: 0 };
  const t4 = stack.begin("calendar");
  sheet = null;
  stack.commit(t4, "songlist");
  stack.leaveByBack("songlist", "calendar");
  assertEqual(reopened, ["onThisDay", "onThisDay"], "控え v471：カレンダーの上のシートから飛んだ先から戻ると、カレンダーでシートを開き直す");
}

// ---- 2. カレンダーの写し ----
function testCalendarSnapshot() {
  console.log("--- v471 戻る：カレンダーの見え方の写し ---");
  setCalendarSnapshotForTest({ state: "ready", events: [], months: { "2026-12": "2026-12-27T00:00:00.000Z", "2026-11": "2026-12-27T00:00:00.000Z" }, fetchedAt: "2026-12-27T00:00:00.000Z", lastAttempt: { ok: true }, ageDays: 0, source: "published", error: null });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const clock = new Date("2026-12-27T03:00:00Z"); // 日本時間 12/27 12:00（日曜）
  initCalendarScreen({ container }, { now: () => clock, getOshiIds: () => [] });
  resetCalendarScreenStateForTest();
  try {
    openCalendar({ view: "list", kind: "radio", member: "oba-hana", date: "2026-11-10" });
    const before = captureCalendarViewState();
    assertEqual([before.view, before.anchor, before.kind, before.member, before.pastOpen, before.expanded], ["list", "2026-11-10", "radio", "oba-hana", false, []], "カレンダー v471：写しは見え方・期間・種類・メンバー・過去の開閉・開いた予定");
    assertEqual(restoreCalendarViewState(before, { visible: true }), false, "カレンダー v471：同じ見え方なら描き直さない（ちらつかない）");
    // 別の条件で開き直す（質問AI・何の日のシートの「カレンダーで見る」など）
    openCalendar({ view: "week", date: "2026-12-27", kind: "all", member: "all" });
    assertEqual(getCalendarScreenStateForTest().view, "week", "カレンダー v471：別の条件で開くと書き換わる");
    assertEqual(restoreCalendarViewState({ ...before, pastOpen: true, expanded: ["e1|2026-11-10"] }), true, "カレンダー v471：写しへ戻すと描き直す");
    const now = getCalendarScreenStateForTest();
    assertEqual([now.view, now.anchor, now.selectedDate, now.kind, now.member, now.pastOpen], ["list", "2026-11-10", "2026-11-10", "radio", "oba-hana", true], "カレンダー v471：月間一覧・11月・種類・メンバー・過去の開閉が元どおり");
    assertEqual([container.dataset.view, container.querySelector(".cal-kind-select")?.value, container.querySelector(".cal-member")?.value], ["list", "radio", "oba-hana"], "カレンダー v471：画面の選択も元の条件で描き直される");
    assertEqual(captureCalendarViewState().expanded, ["e1|2026-11-10"], "カレンダー v471：開いていた予定も戻る");
    assertEqual(restoreCalendarViewState(null), false, "カレンダー v471：写しが無いときは何もしない");
    assertEqual(restoreCalendarViewState({ ...before, view: "bogus" }), false, "カレンダー v471：おかしな見え方の写しは使わない");
  } finally {
    resetCalendarScreenStateForTest();
    container.remove();
  }
}

// ---- 3. 図鑑の写し（CD売上・テレビ出演・音楽番組） ----
function testInfoSnapshots() {
  console.log("--- v471 戻る：図鑑の条件の写し ---");
  // CD売上：タブ・選んだ作品・開いた欄
  const cds = document.createElement("div");
  document.body.appendChild(cds);
  try {
    initCdSalesScreen({ container: cds }, {});
    assertEqual(captureCdSalesViewState(), null, "CD売上 v471：まだ開いていなければ写すものは無い");
    const singles = getCdSalesModel().singles;
    const first = singles[0].workId;
    const last = singles[singles.length - 1].workId;
    openCdSalesScreen({ workId: first });
    const before = captureCdSalesViewState();
    assertEqual([before.tab, before.selectedWorkId, before.openIds], ["singles", first, [first]], "CD売上 v471：写しはタブ・選んだ作品・開いた欄");
    // 作品のページの「CD売上で見る」から別の作品で開き直す
    openCdSalesScreen({ workId: last });
    openCdSalesScreen({ tab: "records" });
    assertEqual(restoreCdSalesViewState(before), true, "CD売上 v471：写しへ戻す");
    const now = captureCdSalesViewState();
    assertEqual([now.tab, now.selectedWorkId, now.openIds], ["singles", first, [first]], "CD売上 v471：タブ・選んだ作品・開いた欄が元どおり（開き直した作品の欄は閉じる）");
  } finally {
    cds.remove();
  }
  // テレビ出演：条件・開いた年・続きの件数
  const tvv = document.createElement("div");
  document.body.appendChild(tvv);
  try {
    initTvVarietyScreen({ container: tvv }, {});
    openTvVarietyScreen({ query: "ヒルナンデス" });
    const before = captureTvVarietyViewState();
    assertEqual(before.filter.query, "ヒルナンデス", "テレビ出演 v471：写しに検索の言葉");
    openTvVarietyScreen({}); // ホーム・メンバーのページなどから開き直すと、条件は初めに戻る
    assertEqual(tvv.querySelector(".tvv-search")?.value, "", "テレビ出演 v471：開き直すと条件は初めに戻る（今までどおり）");
    assertEqual(restoreTvVarietyViewState(before), true, "テレビ出演 v471：写しへ戻す");
    assertEqual([tvv.querySelector(".tvv-search")?.value, JSON.stringify(captureTvVarietyViewState()) === JSON.stringify(before)], ["ヒルナンデス", true], "テレビ出演 v471：言葉・開いた年・件数が元どおり");
    assertEqual(restoreTvVarietyViewState(before), false, "テレビ出演 v471：同じなら描き直さない");
  } finally {
    tvv.remove();
  }
  // 音楽番組：条件・件数・開いた回
  const tva = document.createElement("div");
  document.body.appendChild(tva);
  try {
    initTvAppearancesScreen({ container: tva }, {});
    openTvAppearancesScreen({ query: "Mステ" });
    const before = captureTvAppearancesViewState();
    assertEqual(before.filter.query, "Mステ", "音楽番組 v471：写しに検索の言葉");
    openTvAppearancesScreen({ query: "" });
    assertEqual(restoreTvAppearancesViewState(before), true, "音楽番組 v471：写しへ戻す");
    assertEqual([tva.querySelector(".tv-search")?.value, captureTvAppearancesViewState().filter.query], ["Mステ", "Mステ"], "音楽番組 v471：言葉が元どおり（入力欄も）");
  } finally {
    tva.remove();
  }
}

// ---- 4. シート：閉じる前の状態を渡し、開き直す ----
async function testSheets() {
  console.log("--- v471 戻る：何の日・お知らせのシートを開き直す ---");
  const box = document.createElement("div");
  box.innerHTML = `<button id="b471-otd-line" hidden><span id="b471-otd-when"></span><span id="b471-otd-title"></span><span id="b471-otd-more"></span></button><dialog id="b471-otd-dialog"></dialog>`;
  document.body.appendChild(box);
  const elements = { line: box.querySelector("#b471-otd-line"), when: box.querySelector("#b471-otd-when"), title: box.querySelector("#b471-otd-title"), more: box.querySelector("#b471-otd-more"), dialog: box.querySelector("#b471-otd-dialog") };
  const stub = {
    eventsOnDay: (month, day, { year }) => {
      const past = month === 9 && day === 6 ? [{ date: "2017-09-06", year: 2017, kind: "release", kindLabel: "発売日", detail: null, title: "テストの発売", status: "done", target: { kind: "work", workId: "w1" }, yearsAgo: year - 2017, yearsAgoLabel: `${year - 2017}年前の今日`, note: null }] : [];
      return { month, day, year, today: [], past, representative: past[0] ?? null };
    },
  };
  const opened = [];
  try {
    await initHomeOnThisDay(elements, { now: () => new Date("2026-12-27T03:00:00Z"), loadData: async () => stub, loadVideos: async () => null, onOpenTarget: (target, from) => opened.push([target, from]), isHomeOnScreen: () => false, loadDelayMs: 0 });
    await openOnThisDaySheet({ date: "2026-09-06" });
    elements.dialog.querySelector("button.otd-row")?.click();
    const [target, from] = opened[0] ?? [];
    assertEqual([target?.workId, elements.dialog.open, from?.sheet?.date, typeof from?.sheet?.scrollTop], ["w1", false, "2026-09-06", "number"], "何の日 v471：出来事を押すとシートを閉じ、閉じる前の日・位置も行き先へ渡す");
    await openOnThisDaySheet(); // 別の日（今日）を見たあとでも
    elements.dialog.close();
    assertEqual(await reopenOnThisDaySheet(from.sheet), true, "何の日 v471：開き直す");
    assertEqual([elements.dialog.open, getOnThisDaySheetDateForTest(), elements.dialog.querySelector(".otd-date")?.textContent.startsWith("2026年9月6日")], [true, "2026-09-06", true], "何の日 v471：閉じる前と同じ日で開き直す");
  } finally {
    if (elements.dialog.open) elements.dialog.close();
    box.remove();
  }
  // お知らせ
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  document.body.appendChild(dialog);
  const targets = [];
  const memory = new Map();
  const storage = { getItem: (key) => (memory.has(key) ? memory.get(key) : null), setItem: (key, value) => memory.set(key, String(value)), removeItem: (key) => memory.delete(key) };
  try {
    const panel = initAppUpdatesPanel({
      entryButton: entry,
      dialog,
      openTarget: (target, from) => targets.push([target, from]),
      news: [{ id: "n1", date: "2026-12-20", icon: "📅", title: "テスト", lead: "説明", details: ["詳しく"], action: { label: "開く", target: { kind: "feature", action: { type: "click", selector: "#x" } } } }],
      storage,
      feed: { getSnapshot: () => ({ state: "ready" }), load: () => {}, recent: () => [], freshness: () => [] },
      now: () => new Date("2026-12-27T03:00:00Z"),
    });
    assertEqual(typeof panel?.reopen, "function", "お知らせ v471：開き直す関数を返す");
    entry.click();
    const item = dialog.querySelector('.app-news-item[data-news-id="n1"]');
    item.open = true;
    item.querySelector(".app-news-action").click();
    assertEqual([dialog.open, targets[0]?.[0]?.kind, typeof targets[0]?.[1]?.sheet?.scrollTop], [false, "feature", "number"], "お知らせ v471：行き先へ閉じる前の位置も渡す");
    assertEqual([panel.reopen(targets[0][1].sheet), dialog.open, dialog.querySelector('.app-news-item[data-news-id="n1"]')?.open], [true, true, true], "お知らせ v471：開き直すと、開いていたお知らせも開いたまま（短い形に戻さない）");
    assertEqual(panel.reopen({ scrollTop: 0 }), false, "お知らせ v471：開いているときは何もしない");
  } finally {
    if (dialog.open) dialog.close();
    dialog.remove();
  }
}

// ---- 5. つなぎ込み ----
async function testWiring() {
  console.log("--- v471 戻る：つなぎ込み ---");
  const main = await source("./js/main.js");
  ["originSheet", "calendar", "cdSales", "tvVariety", "tvAppearances"].forEach((name) => {
    assertEqual(main.includes(`backVisitStack.register("${name}"`), true, `つなぎ込み v471：控え役 ${name} を登録`);
  });
  assertEqual(main.includes('keepsFrame: (origin) => Boolean(origin)'), true, "つなぎ込み v471：シートの控えはホームからでも残す");
  assertEqual(/onOpenTarget: \(target, from = \{\}\) => openSearchTargetFromSheet\(/.test(main), true, "つなぎ込み v471：何の日のシートの行き先は openSearchTargetFromSheet");
  assertEqual(/openTarget: \(target, from = \{\}\) => openSearchTargetFromSheet\(/.test(main), true, "つなぎ込み v471：お知らせの行き先も openSearchTargetFromSheet");
  assertEqual(main.includes("reopenSheetAfterOverlay(origin)"), true, "つなぎ込み v471：同じ画面の上に重ねる行き先（MV 図鑑など）を閉じたら開き直す");
  assertEqual(main.includes('openAsLink(() => openTvVarietyFrom("memberDetail", { memberId }))'), true, "つなぎ込み v471：メンバーのページの「テレビ出演」はリンクとして控えを積む");
  assertEqual(/renderTimeAttackHistoryScreen\(\);\n  navigateWithScrollMemory\("timeAttackHistory"\);\n  window\.scrollTo\(0, 0\);/.test(main), true, "つなぎ込み v471：タイムアタックの記録の一覧は一番上から（設定の画面の位置は覚えて戻す）");
  assertEqual(/showScreen\("timeAttackHistoryDetail"\);\n[^\n]*\n    window\.scrollTo\(0, 0\);/.test(main), true, "つなぎ込み v471：タイムアタックの記録の詳細は一番上から");
  const studio = await source("./js/photoStudioScreen.js");
  assertEqual([studio.includes("current.returnScroll = captureReturnScroll()"), studio.includes("back.args.returnScroll = saved")], [true, true], "つなぎ込み v471：フォトスタジオは段を進む前の位置を控え、アルバムへは目印のタイルで戻す");
  const album = await source("./js/photoStudioAlbum.js");
  assertEqual(album.includes("const tile = saved.anchorId ? ensureShown(saved.anchorId) : null;"), true, "つなぎ込み v471：アルバムは目印のタイルまで足してから位置を合わせる");
  const cdb = await source("./js/cdBonusScreen.js");
  assertEqual(cdb.includes("scrollY: Math.round(window.scrollY || 0)"), true, "つなぎ込み v471：CD・特典映像図鑑の作品から作品へ：前の作品の位置を控える");
  const html = await source("./tests.html");
  assertEqual(html.includes("./tests/backNavigationV471.test.js"), true, "つなぎ込み v471：tests.html に登録");
}

// §9：週間の画像は、たたんだ日の字も先に読んでから描く
async function testWeekImageGlyphs() {
  const original = document.fonts.load;
  const calls = [];
  document.fonts.load = (font, text) => {
    calls.push([font, text]);
    return Promise.resolve([]);
  };
  try {
    const days = [{ date: "2026-12-22", items: [{ event: { title: "ダミー雑誌" } }] }];
    const result = await loadGlyphsForImage(days, "sans-serif");
    assertEqual(result, true, "§9 週間の画像：字を先に読む");
    assertEqual(calls.map(([font]) => font), ["700 30px sans-serif", "800 30px sans-serif", "900 30px sans-serif"], "§9 週間の画像：画像で使う太さ（700・800・900）をすべて読む");
    assertEqual(calls.every(([, text]) => text.includes("ダミー雑誌")), true, "§9 週間の画像：画面に出ていない日の字も読む対象に入る");
    document.fonts.load = () => new Promise(() => {});
    const started = Date.now();
    await loadGlyphsForImage(days, "sans-serif");
    assertEqual(Date.now() - started < 4500, true, "§9 週間の画像：字の読み込みが終わらなくても 3 秒で描き始める");
  } finally {
    document.fonts.load = original;
  }
  const image = await source("./js/calendarImage.js");
  assertEqual(image.includes("await loadGlyphsForImage(days, family);"), true, "つなぎ込み v471：週間の画像は描く前に字を読む");
}

export async function runBackNavigationV471Tests() {
  testSheetFrames();
  testCalendarSnapshot();
  testInfoSnapshots();
  await testSheets();
  await testWiring();
  await testWeekImageGlyphs();
}
