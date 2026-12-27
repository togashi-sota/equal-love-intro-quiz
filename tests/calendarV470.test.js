// 【2026-12-27 v470・本人の依頼】＝LOVEカレンダーを開いたとき、今日の予定とこれからの予定がすぐ見える（js/calendarToday.js・js/calendarScreen.js）。
// 期待する値は、下のダミーの予定（公式サイトには繋がない）を人が数えて書いたもの（判定のロジックから作らない）。
// 「今」はすべて日本時間で書き、UTC に直して渡す（日本時間 = UTC + 9時間）。
//   - 決まり（DOM なし）：月曜・水曜・日曜／今日の予定なし／今日の予定が全部終わった／過去の予定が多い／過去の週・未来の週／
//     月末・年末・年始（2026-12-31・2027-01-01・2027-01-03）／深夜24時以降／日付が変わるとき／絞り込み／何の日？のカード（無い日・複数・MV）
//   - 画面（ブラウザのときだけ）：折りたたみの1行・開く・次の週へ・今週に戻る・画像は週の全部・同意の前は YouTube の画像を作らない
import { assertEqual } from "./test-utils.js";
import { addDays } from "../js/calendarCore.js";
import { japanToday } from "../js/calendarModel.js";
import { buildAgenda, monthRangeOf, weekRange } from "../js/calendarViews.js";
import { hasPendingLateNight, nextWeekJump, otdCardModel, splitPastDays, todayEmptyText, withTodayDay } from "../js/calendarToday.js";
import { pickTodayEvent, todayTitleOf } from "../js/onThisDay.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import {
  OTD_CARD_PLACE,
  getCalendarScreenStateForTest,
  getImageAgendaForTest,
  initCalendarScreen,
  openCalendar,
  resetCalendarScreenStateForTest,
  waitOtdCardForTest,
} from "../js/calendarScreen.js";

// 日本時間の「YYYY-MM-DD HH:MM」→ Date
function jst(text) {
  return new Date(`${text.replace(" ", "T")}:00+09:00`);
}

let nextId = 47000;
function ev({ date, title, category = "tv", start = null, end = null, station = null, memberIds = [], scope = null }) {
  nextId += 1;
  return {
    id: `v470-${nextId}`,
    sourceId: nextId,
    dates: [date],
    title,
    siteCategory: category === "tv" || category === "radio" || category === "media" ? "media" : category === "live" ? "live-event" : category,
    category,
    memberIds,
    scope: scope ?? (memberIds.length ? "members" : "group"),
    otherGroups: [],
    time: start ? { start, end, label: null } : null,
    detail: station ? { station } : null,
    status: "scheduled",
    missing: false,
    history: [],
    url: `https://equal-love.jp/schedule/detail/${nextId}`,
  };
}

// ダミーの予定（今週 12/21〜12/27：11件、そのうち 12/21〜12/26 が8件。次の週 12/28〜1/3：3件）
const EVENTS = [
  ev({ date: "2026-12-21", title: "テスト局「年間ランキング（ダミー）」", start: "18:00", end: "22:00", station: "テスト局" }),
  ev({ date: "2026-12-21", title: "テスト放送「ダミーのラジオ」", category: "radio" }),
  ev({ date: "2026-12-21", title: "テストテレビ「深夜のダミー番組」", start: "24:55", end: "25:25", station: "テストテレビ" }), // 実際は 12/22 0:55〜1:25
  ev({ date: "2026-12-22", title: "テスト社「ダミー雑誌 2月号」", category: "media" }),
  ev({ date: "2026-12-23", title: "【発売日】ダミーの映像商品", category: "release" }),
  ev({ date: "2026-12-24", title: "テスト放送「クリスマスのダミー」", category: "radio", start: "21:00", end: "21:30", memberIds: ["oba-hana"], scope: "members" }),
  ev({ date: "2026-12-25", title: "テスト局「ダミーの音楽番組」", start: "19:00", end: "20:00" }),
  ev({ date: "2026-12-26", title: "ダミーの年末イベント", category: "live", start: "17:00" }),
  ev({ date: "2026-12-27", title: "テスト局「ダミーのバラエティ」", start: "18:00", end: "21:00", memberIds: ["otani-emiri"], scope: "members" }),
  ev({ date: "2026-12-27", title: "テスト放送「ダミーのトーク」", category: "radio", start: "21:00", end: "21:30", memberIds: ["saito-kiara"], scope: "members" }),
  ev({ date: "2026-12-27", title: "テストFM「ダミーの深夜ラジオ」", category: "radio", start: "25:00", end: "25:30", memberIds: ["oba-hana"], scope: "members" }), // 実際は 12/28 1:00〜1:30
  ev({ date: "2026-12-28", title: "テスト局「ダミーの年末特番」", start: "20:00", end: "21:00" }),
  ev({ date: "2026-12-31", title: "テスト局「ダミーの大みそか」", start: "19:20", end: "23:45" }),
  ev({ date: "2027-01-02", title: "テストFM「ダミーの新年深夜ラジオ」", category: "radio", start: "25:00", end: "25:30" }), // 実際は 1/3 1:00〜1:30
];

function weekSplit(now, { filter = {}, events = EVENTS } = {}) {
  const today = japanToday(now);
  const { from, to } = weekRange(today);
  const days = buildAgenda(events, { from, to, filter, today, now, includeEmpty: !filter.kind && !filter.member });
  return { today, from, to, split: splitPastDays(days, { today, from, to }), days };
}

function runRuleTests() {
  // ---- 月曜・水曜・日曜 ----
  const monday = weekSplit(jst("2026-12-21 12:00"));
  assertEqual([monday.split.fold, monday.split.shownDays.length, monday.split.shownDays[0].date], [false, 7, "2026-12-21"], "v470：月曜は何も折りたたまない（月曜から7日）");
  const wednesday = weekSplit(jst("2026-12-23 12:00"));
  assertEqual(
    [wednesday.split.fold, wednesday.split.label, wednesday.split.pastDays.map((day) => day.date), wednesday.split.shownDays[0].date],
    [true, "12/21〜12/22 の過去の予定（4件）", ["2026-12-21", "2026-12-22"], "2026-12-23"],
    "v470：水曜は月・火を折りたたむ（今日の水曜から出す）"
  );
  const sunday = weekSplit(jst("2026-12-27 12:00"));
  assertEqual(
    [sunday.split.label, sunday.split.pastCount, sunday.split.shownDays.map((day) => day.date)],
    ["12/21〜12/26 の過去の予定（8件）", 8, ["2026-12-27"]],
    "v470：日曜は月〜土を折りたたむ（本人の例「12/21〜12/26 の過去の予定」）"
  );
  // ---- 過去の予定が多い（同じ日に30件）：件数だけ1行に。今日の行は先頭のまま ----
  const many = [...EVENTS, ...Array.from({ length: 30 }, (_, index) => ev({ date: "2026-12-24", title: `ダミーの過去の予定 ${index + 1}`, category: "media" }))];
  const manySplit = weekSplit(jst("2026-12-27 12:00"), { events: many });
  assertEqual([manySplit.split.label, manySplit.split.shownDays[0].date], ["12/21〜12/26 の過去の予定（38件）", "2026-12-27"], "v470：過去の予定が多くても1行（38件）。今日が最初に出る");
  // ---- 過去の週・未来の週はいつも通り ----
  const today = "2026-12-27";
  const now = jst("2026-12-27 12:00");
  const pastWeek = buildAgenda(EVENTS, { ...weekRange("2026-12-14"), today, now, includeEmpty: true });
  const futureWeek = buildAgenda(EVENTS, { ...weekRange("2026-12-28"), today, now, includeEmpty: true });
  assertEqual(
    [splitPastDays(pastWeek, { today, ...weekRange("2026-12-14") }).fold, splitPastDays(futureWeek, { today, ...weekRange("2026-12-28") }).fold, splitPastDays(futureWeek, { today, ...weekRange("2026-12-28") }).shownDays.length],
    [false, false, 7],
    "v470：過去の週・未来の週は折りたたまない（7日をいつも通り）"
  );
  // ---- 今日の予定が全部終わっても、今日の予定は全部出す（終わったテレビ・ラジオを隠さない） ----
  const late = weekSplit(jst("2026-12-27 21:45"));
  assertEqual(
    late.split.shownDays[0].items.map((item) => [item.time.start, item.phase]),
    [["18:00", "ended"], ["21:00", "ended"], ["25:00", "upcoming"]],
    "v470：今日の終わったテレビ・ラジオも今日の行に残す（25:00 はこれから）"
  );
  const allEnded = weekSplit(jst("2026-12-25 22:00"));
  assertEqual(
    [allEnded.split.shownDays[0].date, allEnded.split.shownDays[0].items.length, allEnded.split.shownDays[0].items[0].phase],
    ["2026-12-25", 1, "ended"],
    "v470：今日までの予定が全部終わった日も、今日の行と終わった予定はそのまま"
  );
  // ---- 深夜24時以降：きのうの深夜の番組がまだ終わっていなければ、きのうは折りたたまない ----
  const tuesdayNight = weekSplit(jst("2026-12-22 00:30"));
  assertEqual(
    [tuesdayNight.today, hasPendingLateNight(tuesdayNight.days[0], "2026-12-22"), tuesdayNight.split.fold, tuesdayNight.split.shownDays[0].date],
    ["2026-12-22", true, false, "2026-12-21"],
    "v470：火曜 0:30 は、月曜の 24:55 の番組（実際は火曜 0:55）がこれからなので、月曜を折りたたまない"
  );
  const tuesdayLater = weekSplit(jst("2026-12-22 01:30"));
  assertEqual([tuesdayLater.split.fold, tuesdayLater.split.label], [true, "12/21 の過去の予定（3件）"], "v470：その番組が終わったら（1:25 の後）月曜を折りたたむ（1日だけのときは「12/21 の」）");
  const sundayLate = buildAgenda(EVENTS, { from: "2026-12-27", to: "2026-12-27", today: "2026-12-27", now: jst("2026-12-27 12:00") })[0];
  assertEqual(sundayLate.items[2].time.lateNight, "実際は12/28 1:00〜1:30", "v470：25:00 の表示（公式の日付のまま・実際の放送日時を添える）は今まで通り");
  // ---- 日付が変わるとき（日本時間の 0:00） ----
  assertEqual([japanToday(new Date("2026-12-23T14:59:59Z")), japanToday(new Date("2026-12-23T15:00:00Z"))], ["2026-12-23", "2026-12-24"], "v470：日本時間の 23:59:59 は 12/23、0:00 は 12/24（端末の地域に関係なく）");
  assertEqual(
    [weekSplit(new Date("2026-12-23T14:59:59Z")).split.label, weekSplit(new Date("2026-12-23T15:00:00Z")).split.label],
    ["12/21〜12/22 の過去の予定（4件）", "12/21〜12/23 の過去の予定（5件）"],
    "v470：0:00 を過ぎると、きのう（水曜）が折りたたみに入る"
  );
  // ---- 月末・年末・年始（週は年をまたぐ） ----
  const dec31 = weekSplit(jst("2026-12-31 12:00"));
  assertEqual([dec31.from, dec31.to, dec31.split.label, dec31.split.shownDays[0].date], ["2026-12-28", "2027-01-03", "12/28〜12/30 の過去の予定（1件）", "2026-12-31"], "v470：大みそか（木）：12/28〜12/30 を折りたたむ");
  const jan1 = weekSplit(jst("2027-01-01 12:00"));
  assertEqual([jan1.split.label, jan1.split.shownDays.map((day) => day.date)], ["12/28〜12/31 の過去の予定（2件）", ["2027-01-01", "2027-01-02", "2027-01-03"]], "v470：元日（金）：年をまたいで 12/28〜12/31 を折りたたむ");
  const jan3 = weekSplit(jst("2027-01-03 12:00"));
  const jan3Night = weekSplit(jst("2027-01-03 00:30"));
  assertEqual([jan3.split.label, jan3Night.split.label], ["12/28〜1/2 の過去の予定（3件）", "12/28〜1/1 の過去の予定（2件）"], "v470：1/3（日）：1/2 の 25:00（実際は 1/3 1:00）が終わる前は 1/2 を出す");
  // 月間一覧（月の1日〜）
  const list = (now) => {
    const t = japanToday(now);
    const range = monthRangeOf(t);
    return splitPastDays(withTodayDay(buildAgenda(EVENTS, { ...range, today: t, now }), { today: t, ...range }), { today: t, ...range });
  };
  assertEqual([list(jst("2026-12-31 12:00")).label, list(jst("2027-01-01 12:00")).fold, list(jst("2026-12-01 12:00")).fold], ["12/1〜12/30 の過去の予定（12件）", false, false], "v470：月間一覧も今月だけ月初〜きのうを折りたたむ（1日は折りたたまない）");
  // ---- 今日の予定が無い日 ----
  const noToday = withTodayDay(buildAgenda(EVENTS, { from: "2026-12-28", to: "2027-01-03", today: "2026-12-29", now: jst("2026-12-29 12:00") }), { today: "2026-12-29", from: "2026-12-28", to: "2027-01-03" });
  assertEqual(
    [noToday.map((day) => day.date), todayEmptyText(), todayEmptyText({ filtered: true })],
    [["2026-12-28", "2026-12-29", "2026-12-31", "2027-01-02"], "今日の予定はありません", "今日は、この条件に合う予定はありません"],
    "v470：予定のある日だけの並びにも今日の行を入れる。「今日の予定はありません」"
  );
  // ---- 絞り込み（種類・メンバー）：折りたたみの件数も絞り込みに合う予定だけ ----
  assertEqual(weekSplit(jst("2026-12-27 12:00"), { filter: { kind: "radio" } }).split.label, "12/21〜12/26 の過去の予定（2件）", "v470：ラジオで絞ると、過去の予定もラジオだけ数える");
  assertEqual(weekSplit(jst("2026-12-27 12:00"), { filter: { member: "oba-hana" } }).split.label, "12/21〜12/26 の過去の予定（1件）", "v470：メンバーで絞ると、そのメンバーの予定だけ数える");
  // ---- 次の週への入口 ----
  assertEqual(
    nextWeekJump(EVENTS, { anchor: "2026-12-27", today: "2026-12-27", now: jst("2026-12-27 12:00") }),
    { from: "2026-12-28", to: "2027-01-03", count: 3, title: "明日以降の予定を見る", sub: "12/28（月）〜1/3（日）・3件", ariaLabel: "明日以降の予定を見る（12/28（月）〜1/3（日）・3件）" },
    "v470：日曜は「明日以降の予定を見る」（次の週の日付と件数）"
  );
  assertEqual(
    [nextWeekJump(EVENTS, { anchor: "2026-12-23", today: "2026-12-23" }).title, nextWeekJump(EVENTS, { anchor: "2026-12-14", today: "2026-12-27" }).title, nextWeekJump(EVENTS, { anchor: "2027-01-01", today: "2027-01-01" }).sub],
    ["次の週の予定を見る", "次の週の予定を見る", "1/4（月）〜1/10（日）・0件"],
    "v470：日曜以外・ほかの週は「次の週の予定を見る」。年をまたいだ次の週"
  );
}

function runOtdCardTests() {
  const opts = { month: 12, day: 27, todayTitleOf, pickTodayEvent };
  // 記念日が無い日：作らない。「まだアプリにありません」（何も無かったとは言わない）
  const none = otdCardModel({ today: [], past: [], later: [], representative: null }, opts);
  assertEqual([none.mode, none.title, none.action, none.videoId], ["none", "この日の出来事は、まだアプリにありません", "ほかの日を見る ›", null], "v470：何の日？ 出来事の無い日は記念日を作らず、シートを開ける小さな入口");
  assertEqual(otdCardModel(null, opts).mode, "unknown", "v470：何の日？ 読めていないときは「無い」と言わない");
  // 複数ある日：1件だけ（代表）＋「ほかN件」
  const rep = { date: "2021-12-27", year: 2021, kind: "release", title: "ダミーのシングル発売", yearsAgoLabel: "5年前の今日", status: "done" };
  const multi = otdCardModel({ today: [], past: [rep, { ...rep, date: "2019-12-27", year: 2019, title: "ダミーのライブ", yearsAgoLabel: "7年前の今日" }, { ...rep, date: "2018-12-27", year: 2018, title: "ダミーの発表", yearsAgoLabel: "8年前の今日" }], later: [], representative: rep }, opts);
  assertEqual(
    [multi.mode, multi.when, multi.date, multi.title, multi.more, multi.videoId, multi.action],
    ["past", "5年前の今日", "2021年12月27日", "ダミーのシングル発売", "ほか2件", null, "すべて見る ›"],
    "v470：何の日？ 複数ある日は代表の1件と「ほか2件」（残りはシートで）"
  );
  // MV の公開日：動画 ID を渡す（同意の前に画像を作らないのは画面のテスト）
  const mv = { ...rep, kind: "publish", title: "「ダミー曲」の MV 公開", videoId: "abcdefghijk" };
  assertEqual(otdCardModel({ today: [], past: [mv], later: [], representative: mv }, opts).videoId, "abcdefghijk", "v470：何の日？ MV の公開日のときだけサムネイル用の動画 ID");
  // 今年の今日の公式の分だけ（過去は無い）：「…の発売日」と言う（発売されたとは言わない）
  const todayOnly = otdCardModel({ today: [{ date: "2026-12-27", year: 2026, kind: "release", kindLabel: "発売日", title: "ダミーの映像作品が発売", status: "planned" }], past: [], later: [], representative: null }, opts);
  assertEqual([todayOnly.mode, todayOnly.when, todayOnly.title], ["today", "今日", "ダミーの映像作品の発売日"], "v470：何の日？ 今年の今日の公式の分だけの日");
}

// ---- 画面（ブラウザのときだけ） ----
const MONTHS = { "2026-12": "2026-12-27T11:00:00Z", "2027-01": "2026-12-27T11:00:00Z" };
function setData() {
  setCalendarSnapshotForTest({ state: "ready", events: EVENTS, months: MONTHS, fetchedAt: "2026-12-27T11:26:00.000Z", lastAttempt: { ok: true }, ageDays: 0, source: "published", error: null });
}

function fakeOtdModule(byMd) {
  return { eventsOnDay: (month, day) => byMd[`${month}-${day}`] ?? { today: [], past: [], later: [], representative: null } };
}

async function runScreenTests() {
  if (typeof globalThis.HTMLElement !== "function") return; // node（DOM が無い）では決まりのテストだけ
  setData();
  const container = document.createElement("div");
  document.body.appendChild(container);
  let clock = jst("2026-12-27 12:00");
  const asked = [];
  const mvRep = { date: "2021-12-17", year: 2021, kind: "publish", title: "「ダミー曲」の MV 公開", yearsAgoLabel: "5年前の今日", status: "done", videoId: "abcdefghijk" };
  const otd = fakeOtdModule({
    "12-17": { today: [], past: [mvRep, { ...mvRep, kind: "release", title: "ダミーのシングル発売", videoId: null }], later: [], representative: mvRep },
  });
  let consent = false;
  const init = () =>
    initCalendarScreen(
      { container },
      { now: () => clock, getOshiIds: () => [], openOnThisDay: (date) => asked.push(date), loadOnThisDayData: async () => otd, hasYoutubeConsent: async () => consent, thumbnailUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }
    );
  init();
  resetCalendarScreenStateForTest();
  const q = (selector) => container.querySelector(selector);
  const dates = () => [...container.querySelectorAll(".cal-agenda-day")].map((node) => node.dataset.date);

  // 日曜に開く：月〜土は1行に。今日の行が最初
  openCalendar({ view: "week" });
  assertEqual(
    [q(".cal-past-toggle")?.textContent.startsWith("12/21〜12/26 の過去の予定（"), q(".cal-past-toggle")?.getAttribute("aria-expanded"), dates()],
    [true, "false", ["2026-12-27"]],
    "v470 画面：日曜に開くと「12/21〜12/26 の過去の予定（N件）」の1行と、今日の行だけ"
  );
  const todayItems = [...container.querySelectorAll('.cal-agenda-day[data-date="2026-12-27"] .cal-item')];
  assertEqual(todayItems.length, 3, "v470 画面：今日の予定（3件）は全部出す");
  assertEqual(Boolean(q('.cal-agenda-day.is-today .cal-item-late')?.textContent.includes("実際は12/28 1:00〜1:30")), true, "v470 画面：25:00 の番組に「実際は12/28 1:00〜1:30」");
  // 何の日？のカードは上の共通の所（見え方の切り替えの上）
  const children = [...container.children];
  assertEqual([OTD_CARD_PLACE, children.indexOf(q(".cal-otd-card")) < children.indexOf(q(".cal-views")), Boolean(q(".cal-footer .cal-otd-link"))], ["top", true, false], "v470 画面：何の日？は上のカード（下の小さな入口は無くした）");
  await waitOtdCardForTest();
  await Promise.resolve();
  assertEqual([q(".cal-otd-card")?.dataset.mode, q(".cal-otd-card-title")?.textContent], ["none", "この日の出来事は、まだアプリにありません"], "v470 画面：出来事の無い日は記念日を作らず、小さな入口");
  q(".cal-otd-card").click();
  assertEqual(asked, ["2026-12-27"], "v470 画面：カードを押すと今日の何の日？を開く");
  // 開く → 過去の日が出る。件数は1行の数と同じ
  q(".cal-past-toggle").click();
  const count = Number(/（(\d+)件）/.exec(container.querySelector(".cal-past-toggle")?.textContent ?? "")?.[1] ?? -1);
  const pastItems = [...container.querySelectorAll(".cal-agenda-day")].filter((node) => node.dataset.date < "2026-12-27").reduce((sum, node) => sum + node.querySelectorAll(".cal-item").length, 0);
  assertEqual(
    [q(".cal-past-toggle")?.getAttribute("aria-expanded"), q(".cal-past-toggle")?.textContent.startsWith("12/21〜12/26 の過去の予定を閉じる"), dates().length, count],
    ["true", true, 7, -1],
    "v470 画面：押すと月〜土が出る（7日）。もう一度押すと閉じる"
  );
  q(".cal-past-toggle").click();
  const closedCount = Number(/（(\d+)件）/.exec(q(".cal-past-toggle")?.textContent ?? "")?.[1] ?? -1);
  assertEqual(closedCount, pastItems, "v470 画面：1行の件数＝開いたときの過去の予定の数（予定は消していない）");
  // 画像は週の全部（折りたたんでいても）
  const image = getImageAgendaForTest();
  assertEqual([image.from, image.to, image.days[0].date, image.days.some((day) => day.date === "2026-12-21")], ["2026-12-21", "2026-12-27", "2026-12-21", true], "v470 画面：［画像で保存］は折りたたみに関係なく週の全部の日");
  // 次の週へ（日曜は「明日以降の予定を見る」）
  assertEqual(q(".cal-week-next-title")?.textContent, "明日以降の予定を見る", "v470 画面：日曜は週の終わりに「明日以降の予定を見る」");
  q(".cal-week-next").click();
  assertEqual([getCalendarScreenStateForTest().anchor, q(".cal-past-toggle"), dates()[0], q(".cal-period-label")?.textContent], ["2026-12-28", null, "2026-12-28", "2026年12/28（月）〜2027年1/3（日）"], "v470 画面：押すと次の週（月曜から全部。折りたたみ無し）");
  // 前の週（過去の週）はいつも通り
  container.querySelector('.cal-nav-arrow[aria-label="前の週"]').click();
  container.querySelector('.cal-nav-arrow[aria-label="前の週"]').click();
  assertEqual([q(".cal-past-toggle"), dates().length], [null, 7], "v470 画面：過去の週は折りたたまない");
  // 今週に戻る → 今日が先頭の形に戻る（開いていても閉じる）
  q(".cal-today-button").click();
  q(".cal-past-toggle").click(); // 開いてから、次の週へ行って［今週］で戻る
  container.querySelector('.cal-nav-arrow[aria-label="次の週"]').click();
  q(".cal-today-button").click();
  assertEqual([getCalendarScreenStateForTest().pastOpen, dates()], [false, ["2026-12-27"]], "v470 画面：［今週］で戻ると、今日より前は折りたたんだ形");
  // 月曜に開く：何も折りたたまない
  clock = jst("2026-12-21 12:00");
  openCalendar({ view: "week" });
  assertEqual([q(".cal-past-toggle"), dates().length, q(".cal-week-next-title")?.textContent], [null, 7, "次の週の予定を見る"], "v470 画面：月曜は折りたたまない（月曜から7日）");
  // 水曜に開く
  clock = jst("2026-12-23 12:00");
  openCalendar({ view: "week" });
  assertEqual([q(".cal-past-toggle")?.textContent.startsWith("12/21〜12/22 の過去の予定（"), dates()], [true, ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]], "v470 画面：水曜は月・火を折りたたむ");
  // 今日の予定が無い日（12/29）
  clock = jst("2026-12-29 12:00");
  openCalendar({ view: "week" });
  assertEqual(q(".cal-agenda-day.is-today .cal-today-empty")?.textContent, "今日の予定はありません", "v470 画面：今日の予定が無い日は「今日の予定はありません」");
  // 絞り込み中（予定のある日だけ）でも今日の行は残す
  openCalendar({ view: "week", kind: "radio" });
  assertEqual([q(".cal-agenda-day.is-today .cal-today-empty")?.textContent, container.querySelectorAll(".cal-agenda-day.is-empty").length], ["今日は、この条件に合う予定はありません", 0], "v470 画面：絞り込み中も今日の行（この条件に合う予定はありません）");
  openCalendar({ view: "week", kind: "all" });
  // 月間一覧（12/27）：12/1〜12/26 を折りたたむ
  clock = jst("2026-12-27 12:00");
  openCalendar({ view: "list" });
  assertEqual([q(".cal-past-toggle")?.textContent.startsWith("12/1〜12/26 の過去の予定（"), dates()[0], q(".cal-week-next")], [true, "2026-12-27", null], "v470 画面：月間一覧も今日が先頭（月初〜きのうは1行）");
  // カレンダー（月のマス）：今日を強調・［今日］で今日の予定へ
  openCalendar({ view: "grid" });
  assertEqual([q(".cal-cell.is-today")?.dataset.date, q(".cal-today-button")?.textContent, Boolean(q(".cal-otd-card"))], ["2026-12-27", "今日", true], "v470 画面：カレンダーは今日のマスに印・ボタンは「今日」・上のカードも同じ場所");
  q('.cal-cell[data-date="2026-12-24"]').click();
  q(".cal-today-button").click();
  assertEqual([getCalendarScreenStateForTest().selectedDate, q(".cal-day-title")?.textContent.includes("今日")], ["2026-12-27", true], "v470 画面：［今日］を押すと今日の予定");

  // 記念日が複数ある日・MV（同意の前は画像の要素を作らない＝YouTube に通信しない）
  clock = jst("2026-12-17 12:00");
  resetCalendarScreenStateForTest();
  consent = false;
  openCalendar({ view: "week" });
  await waitOtdCardForTest();
  await Promise.resolve();
  assertEqual(
    [q(".cal-otd-card")?.dataset.mode, q(".cal-otd-card-when")?.textContent, q(".cal-otd-card-title")?.textContent, q(".cal-otd-card-more")?.textContent, q(".cal-otd-card img"), q(".cal-otd-card-thumb-tag")?.textContent],
    ["past", "5年前の今日（2021年12月17日）", "「ダミー曲」の MV 公開", "・ほか1件", null, "MV"],
    "v470 画面：記念日が複数の日は1件＋「ほか1件」。同意の前は画像を作らず「MV」の札だけ"
  );
  const ytBefore = performance.getEntriesByType("resource").filter((entry) => /ytimg|youtube\.com|googlevideo/.test(entry.name)).length;
  assertEqual([ytBefore, document.querySelectorAll('img[src*="ytimg"]').length], [0, 0], "v470 画面：同意の前は YouTube への通信なし");
  resetCalendarScreenStateForTest();
  consent = true;
  openCalendar({ view: "week" });
  await waitOtdCardForTest();
  await Promise.resolve();
  assertEqual(q(".cal-otd-card img")?.getAttribute("src")?.startsWith("data:image/gif"), true, "v470 画面：同意の後だけサムネイルの画像");

  resetCalendarScreenStateForTest();
  container.remove();
  setCalendarSnapshotForTest(null);
}

export async function runCalendarV470Tests() {
  runRuleTests();
  runOtdCardTests();
  await runScreenTests();
  // 週の範囲の確かめ（年をまたぐ週）
  assertEqual([weekRange("2027-01-01").from, addDays(weekRange("2027-01-01").from, 6)], ["2026-12-28", "2027-01-03"], "v470：元日の週は 12/28（月）〜1/3（日）");
}
