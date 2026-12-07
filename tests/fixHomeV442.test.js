// 【2026-12-07 v442 fix-home】初見レビュー（blind-review）の H1・M1・M4・M5・L3・L7・H2・U-18 の直しのテスト。
// 期待する値は、テストの中のダミーの予定を人が読んで書いたもの（判定のロジックから作らない）。公式サイトには繋がない。
import { assertEqual } from "./test-utils.js";
import { matchesKind, nextAgendaItemAfter, staleScheduleText } from "../js/calendarViews.js";
import { scheduleCalendarTarget, scheduleFilterKind } from "../js/qaScheduleLink.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { initCalendarScreen, openCalendar, resetCalendarScreenStateForTest, getCalendarScreenStateForTest, todayScrollDelta } from "../js/calendarScreen.js";
import { describeHomeCalendar, hasPendingHomeCalendarForTest, initHomeCalendar, refreshHomeCalendar } from "../js/calendarHome.js";
import { describeNewsHome } from "../js/homeNewsSummary.js";
import { answerQuestion } from "../js/qaEngine.js";

// 日本時間 2026-12-07（月）12:00
const NOW = new Date("2026-12-07T03:00:00.000Z");
const TODAY = "2026-12-07";

let nextId = 9000;
function ev({ date, title, category = "tv", time = null, station = null, memberIds = [], scope = null, status = "scheduled" }) {
  nextId += 1;
  return {
    id: `fh-${nextId}`,
    sourceId: nextId,
    dates: [date],
    title,
    siteCategory: category === "tv" || category === "radio" || category === "media" ? "media" : category === "live" ? "live-event" : category,
    category,
    memberIds,
    scope: scope ?? (memberIds.length ? "members" : "unknown"),
    otherGroups: [],
    time,
    detail: station ? { station } : null,
    status,
    missing: false,
    history: [],
    url: `https://equal-love.jp/schedule/detail/${nextId}`,
  };
}

// 今週（12/7〜12/13）は予定なし。次は 12/19 のテレビ、1/10 に舞台挨拶付き上映会（イベント）、1/19 に東京ドーム（ライブ）
const EVENTS = [
  ev({ date: "2026-12-19", title: "AT-X「マヂラブ・野口衣織のテスト番組」", category: "tv", station: "AT-X", time: { start: "20:00", end: "20:30", label: "20:00~20:30" }, memberIds: ["noguchi-iori"] }),
  ev({ date: "2027-01-10", title: "TVアニメ『テスト』キャスト舞台挨拶付き先行上映会※野口衣織", category: "live", memberIds: ["noguchi-iori"] }),
  ev({ date: "2027-01-19", title: "＝LOVE in TOKYO DOME「テスト」東京都・東京ドーム", category: "live", scope: "group" }),
  ev({ date: "2026-11-30", title: "YouTube「テスト配信」", category: "tv", station: "YouTube" }),
];
const MONTHS = { "2026-11": "2026-11-24T08:10:00Z", "2026-12": "2026-11-24T08:10:00Z", "2027-01": "2026-11-24T08:10:00Z" };
// 自動の更新が止まっている（11/24 の取得のまま）
const STALE = { state: "stale", events: EVENTS, months: MONTHS, fetchedAt: "2026-11-24T08:10:00.000Z", lastAttempt: { ok: true }, ageDays: 13, source: "published", error: null };

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

// main.js の openSearchTarget（kind: "calendar"）と同じ受け渡し（main.js は読み込めないので、同じ式をここに書き、下で main.js の文字も確かめる）
function openFromQaTarget(target) {
  openCalendar({
    date: target.date ?? null,
    view: target.view ?? null,
    member: target.member ?? (target.memberId ? null : "all"),
    memberId: target.memberId ?? null,
    kind: target.filterKind ?? (target.category ? null : "all"),
    category: target.category ?? null,
  });
}

// ---- H1：質問AI の［カレンダーで見る］で、答えた予定が必ず見える ----
async function runH1Tests() {
  const stage = EVENTS[1];
  const dome = EVENTS[2];
  const stream = EVENTS[3];
  assertEqual([matchesKind(stage, "live"), matchesKind(stage, "event"), matchesKind(dome, "live")], [false, true, true], "H1 前提：舞台挨拶付き上映会は「イベント」、東京ドームは「ライブ」");
  assertEqual(
    [scheduleFilterKind("live", [stage]), scheduleFilterKind("live", [dome]), scheduleFilterKind("live", [stage, dome]), scheduleFilterKind("tv", [stream]), scheduleFilterKind(null, [dome]), scheduleFilterKind("live", [])],
    ["event", "live", "all", "all", "all", "all"],
    "H1：答えた予定が全部入る種類だけで絞る（上映会→イベント／ドーム→ライブ／両方→絞らない／テレビの分類でも配信なら絞らない／分類なし・予定なし→絞らない）"
  );
  assertEqual(scheduleCalendarTarget({ date: TODAY }).member, "all", "H1：メンバーの指定が無いリンクは「すべて」を渡す（前の絞り込みを残さない）");

  setCalendarSnapshotForTest(STALE);
  const container = document.createElement("div");
  document.body.appendChild(container);
  initCalendarScreen({ container }, { now: () => NOW, getOshiIds: () => [] });
  resetCalendarScreenStateForTest();
  const ask = (text) => answerQuestion(text, { today: TODAY });

  const next = ask("次のイベントは？");
  const link = next.links?.find((item) => item.target?.kind === "calendar")?.target;
  assertEqual([next.intent, next.text.includes("舞台挨拶付き先行上映会"), link?.date, link?.filterKind], ["calendar", true, "2027-01-10", "event"], "H1：「次のイベントは？」→ 1/10 の上映会。リンクは「イベント・お話し会」で開く（前は「ライブ」で0件）");
  openFromQaTarget(link);
  const titles = [...container.querySelectorAll(".cal-item-title")].map((node) => node.textContent);
  assertEqual([getCalendarScreenStateForTest().view, titles.some((title) => title.includes("舞台挨拶付き先行上映会"))], ["week", true], "H1：開いたカレンダーに、答えた上映会が見える");

  // 前に「ライブ」で絞っていても、次の質問のリンクで絞り込みが残らない
  openCalendar({ view: "week", kind: "live" });
  const tv = ask("今週テレビに出る？");
  const tvLink = tv.links?.find((item) => item.target?.kind === "calendar")?.target;
  openFromQaTarget(tvLink);
  assertEqual(getCalendarScreenStateForTest().kind === "live", false, "H1：「今週テレビに出る？」で開くと、前の「ライブ」の絞り込みが残らない");
  openCalendar({ view: "week", kind: "live" });
  openFromQaTarget({ kind: "calendar", date: "2026-12-19" });
  assertEqual([getCalendarScreenStateForTest().kind, getCalendarScreenStateForTest().member], ["all", "all"], "H1：日付だけのリンク（ほかの質問の［カレンダーで見る］）は、すべての予定で開く");

  const today = ask("今日の予定は？");
  const todayLink = today.links?.find((item) => item.target?.kind === "calendar")?.target;
  assertEqual([today.intent, todayLink?.filterKind, todayLink?.member], ["calendar", "all", "all"], "H1：「今日の予定は？」のリンクは絞り込み無し");
  const live = ask("次のライブは？");
  const liveLink = live.links?.find((item) => item.target?.kind === "calendar")?.target;
  openFromQaTarget(liveLink);
  assertEqual([liveLink?.filterKind, [...container.querySelectorAll(".cal-item-title")].some((node) => node.textContent.includes("東京ドーム"))], ["live", true], "H1：「次のライブは？」→ 東京ドームは「ライブ」で絞っても見える");

  const mainJs = await (await fetch("./js/main.js", { cache: "no-store" })).text();
  assertEqual(
    mainJs.includes('member: target.member ?? (target.memberId ? null : "all"),') && mainJs.includes('kind: target.filterKind ?? (target.category ? null : "all"),'),
    true,
    "H1：main.js の受け渡しが、このテストの openFromQaTarget と同じ"
  );

  // ---- M5：今週が0件なら「次の予定」へ1回で行ける・古いデータの言い方は1つ ----
  openCalendar({ view: "week", kind: "all", member: "all" });
  const jump = container.querySelector(".cal-next-jump");
  assertEqual([container.querySelector(".cal-agenda-count")?.textContent, Boolean(jump), jump?.textContent.includes("12/19")], ["0件", true, true], "M5：今週が0件のとき「次の予定 12/19（土）…」の案内");
  jump.click();
  assertEqual(container.querySelector(".cal-period-label")?.textContent, "12/14（月）〜12/20（日）", "M5：押すと、その予定の週を開く");
  assertEqual(container.querySelector(".cal-next-jump"), null, "M5：予定がある週には案内を出さない");
  openCalendar({ view: "week", date: TODAY, kind: "release" });
  assertEqual(container.querySelector(".cal-next-jump"), null, "M5：絞り込みに合う次の予定が無ければ案内を出さない（別の種類の予定へ飛ばない）");
  assertEqual(nextAgendaItemAfter(EVENTS, { after: "2026-12-13", filter: { kind: "live" }, today: TODAY, now: NOW })?.date, "2027-01-19", "M5：次の予定は絞り込み（ライブ）に合うもの");
  openCalendar({ view: "week", kind: "all" });
  const warn = container.querySelector(".cal-status-warn")?.textContent ?? "";
  assertEqual([warn.startsWith("11月24日時点の予定です。"), container.querySelectorAll(".cal-status-warn").length], [true, 1], "M5：カレンダーの注意は「11月24日時点の予定です。…」の1つ");
  const qaNote = (today.details ?? []).find((line) => line.includes("時点")) ?? "";
  assertEqual(qaNote, staleScheduleText(STALE.fetchedAt).long, "M5：質問AI の注意も同じ文");
  assertEqual(staleScheduleText("2026-11-24T08:10:00.000Z"), { short: "11/24時点", long: "11月24日時点の予定です。その後に発表された予定は入っていないことがあります。最新は公式サイトで確かめてください。" }, "M5：言い方（ホームの短い字・長い文）");
  assertEqual(staleScheduleText("2026-11-30T16:00:00.000Z").short, "12/1時点", "M5：日付は日本時間（UTC 11/30 16:00 → 12/1）");
  assertEqual(staleScheduleText(null).short, "公式で確認", "M5：取得日が分からないとき");

  // ---- L3：推しメン未登録のとき、登録の案内を小さく出す ----
  let registered = 0;
  let oshi = [];
  initCalendarScreen({ container }, { now: () => NOW, getOshiIds: () => oshi, onRegisterOshi: () => (registered += 1) });
  openCalendar({ view: "week", member: "all" });
  const hint = container.querySelector(".cal-oshi-hint");
  assertEqual([Boolean(hint), hint?.tagName, hint?.textContent.includes("推しメンだけ")], [true, "BUTTON", true], "L3：推しメン未登録なら「推しメンを登録すると「推しメンだけ」で絞れます」");
  hint.click();
  assertEqual(registered, 1, "L3：押すと登録の入口（メンバー紹介）を開く");
  oshi = ["noguchi-iori"];
  openCalendar({ view: "week", member: "all" });
  assertEqual([container.querySelector(".cal-oshi-hint"), [...container.querySelectorAll(".cal-member option")].some((option) => option.value === "oshi")], [null, true], "L3：登録した後は案内を出さず「推しメンだけ」を選べる");
  container.remove();
  resetCalendarScreenStateForTest();
  setCalendarSnapshotForTest(null);
}

// ---- M1：SE・横向きで、開いた直後に操作の部分を画面の外に出さない ----
function runM1Tests() {
  // 初見レビューの SE：操作の下端 約513・今日の見出し 約550・画面 568。前は 484px 下がって操作が全部見えなくなった
  assertEqual(todayScrollDelta({ todayTop: 550, viewportHeight: 568, controlsTop: 303 }), 46, "M1：SE は今日の行が見えるだけ少しだけ動かす（46px。見え方の切り替えは画面の中）");
  assertEqual(todayScrollDelta({ todayTop: 400, viewportHeight: 844, controlsTop: 250 }), 0, "M1：今日の行がすでに見えていれば動かさない");
  assertEqual(todayScrollDelta({ todayTop: 470, viewportHeight: 390, controlsTop: 120 }), 0, "M1：横向きで、動かすと見え方の切り替えが［戻る］に隠れるほどなら動かさない");
  assertEqual(todayScrollDelta({ todayTop: 1200, viewportHeight: 844, controlsTop: 300 }), 0, "M1：日曜が今日で遠いときも、操作の部分を消してまで動かさない");
  assertEqual(todayScrollDelta({ todayTop: 900, viewportHeight: 844, controlsTop: 300 }), 120, "M1：少しで届くなら動かす（上の取得日時・注意だけが上に流れる）");
  assertEqual(todayScrollDelta({ todayTop: NaN, viewportHeight: 844, controlsTop: 300 }), 0, "M1：位置が分からなければ動かさない");
}

// ---- M4：ホームを見ている間に「次の予定」の1行を出し入れしない ----
function runM4Tests() {
  setCalendarSnapshotForTest(null);
  const make = (tag, hidden = false) => {
    const node = document.createElement(tag);
    node.hidden = hidden;
    return node;
  };
  const elements = { entry: make("button"), sub: make("small"), badge: make("span", true), line: make("button", true), tag: make("span"), time: make("span"), title: make("span"), more: make("span") };
  elements.sub.textContent = "週間・月間";
  let onScreen = true;
  const storage = memoryStorage();
  initHomeCalendar(elements, { now: () => NOW, storage, autoRefresh: false, isHomeOnScreen: () => onScreen });
  assertEqual(elements.line.hidden, true, "M4 前提：控えが無いときは1行を出さない");
  // ホームを見ている間にデータを読み終えた
  // 【2026-12-08 v444 data-safety】古いデータ（STALE）では「次 ○/○」の1行を出さなくなった（その後の予定が抜けているため）。
  // この M4（出し入れの時期）の確かめは、新しいデータ（12/7 1:00 取得）で行う
  const FRESH = { ...STALE, state: "ready", fetchedAt: "2026-12-06T16:00:00.000Z", ageDays: 0 };
  setCalendarSnapshotForTest(FRESH);
  assertEqual([elements.line.hidden, elements.sub.textContent, hasPendingHomeCalendarForTest()], [true, "週間・月間", true], "M4：ホームを見ている間は1行を出さず（下が約48px下がらない）、小さな字も途中で変えない");
  // ほかの画面へ行って戻った（main.js の onScreenChange("start") → refreshHomeCalendar）
  refreshHomeCalendar();
  assertEqual([elements.line.hidden, elements.tag.textContent, elements.sub.textContent, hasPendingHomeCalendarForTest()], [false, "次 12/19（土）", "今週0件", false], "M4：次にホームを開いたときに出す（「次 12/19（土）」・「今週0件」）");
  // ホームが画面に出ていないときは、すぐに描き直してよい
  onScreen = false;
  setCalendarSnapshotForTest({ ...STALE, state: "ready", fetchedAt: "2026-12-07T00:00:00.000Z", ageDays: 0 });
  assertEqual([elements.line.hidden, elements.sub.textContent], [false, "今週0件"], "M4：ホームが出ていなければ、その場で描き直す");
  assertEqual(describeHomeCalendar(null, NOW).sub, "週間・月間", "M4：控えが無いときの小さな字は前のまま");
  setCalendarSnapshotForTest(null);
}

// ---- H2・L7・U-18 ----
async function runOtherTests() {
  assertEqual(
    [describeNewsHome({ state: "missing" }).sub, describeNewsHome({ state: "error" }).sub, describeNewsHome({ state: "stale", items: [], fetchedAt: "2026-11-24T08:10:00.000Z" }).sub],
    ["まだ取得なし", "読み込めず", "11/24時点"],
    "H2・M5：最新情報のカードの字（取得していない／読めない／止まっている）。「公式サイトへ」と言わない（押すとアプリの中の画面）"
  );
  const css = await (await fetch("./css/calendar.css", { cache: "no-store" })).text();
  const sizeOf = (selector) => new RegExp(`\\n${selector.replace(/[.]/g, "\\.")} \\{[^}]*?font-size: ([0-9.]+)rem`).exec(css)?.[1];
  assertEqual(
    [".cal-item-time-undecided", ".cal-item-end", ".cal-phase", ".cal-badge", ".cal-kind", ".cal-filter-note", ".cal-agenda-none"].map((selector) => Number(sizeOf(selector)) >= 0.8),
    [true, true, true, true, true, true, true],
    "L7：「時間未定」「放送時間終了」などの字は 0.8rem（12.8px）以上"
  );
  const html = await (await fetch("./index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const topSummaries = [...doc.querySelectorAll("#settings-screen > details > summary")].map((node) => node.textContent.trim());
  assertEqual(topSummaries.some((text) => text.startsWith("バックアップ")), true, "U-18：設定のトップの見出しに「バックアップ」の言葉がある（ホームの［バックアップ・引き継ぎ］と同じ言葉で始まる）");
}

export async function runFixHomeV442Tests() {
  await runH1Tests();
  runM1Tests();
  runM4Tests();
  await runOtherTests();
}
