// 【2026-12-07 v442 home-calendar】ホームの上の4つのカード・今日の予定の1行・お知らせのベル、
// カレンダーの週間・月間一覧・カレンダーの切り替え・絞り込み・画像保存の決まり・質問AI との連携のテスト。
// 期待する値は、テストの中のダミーの予定を人が読んで書いたもの（判定のロジックから作らない）。公式サイトには繋がない。
import { assertEqual } from "./test-utils.js";
import {
  KIND_FILTERS,
  broadcastPhase,
  buildAgenda,
  buildHomeDigest,
  displayKindOf,
  homeTodayLine,
  isDigestUsable,
  japanNow,
  matchesMember,
  memberChips,
  monthRangeOf,
  shiftMonth,
  shiftWeek,
  timeParts,
  weekLabel,
  weekRange,
} from "../js/calendarViews.js";
import { HOME_DIGEST_KEY, describeHomeCalendar, needsDigestRefresh, readHomeDigest, updateHomeDigestFromSnapshot } from "../js/calendarHome.js";
import { describeNewsHome } from "../js/homeNewsSummary.js";
import { scheduleCalendarTarget, scheduleViewForRange, setScheduleOshiProvider } from "../js/qaScheduleLink.js";
import { paginate, imageTitle, periodText, wrapText } from "../js/calendarImage.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { initCalendarScreen, openCalendar, resetCalendarScreenStateForTest, getCalendarScreenStateForTest } from "../js/calendarScreen.js";
import { answerQuestion } from "../js/qaEngine.js";

// 日本時間 2026-12-07（月）12:00
const NOW = new Date("2026-12-07T03:00:00.000Z");
const TODAY = "2026-12-07";

let nextId = 100;
function ev({ date, dates, title, category = "tv", time = null, station = null, memberIds = [], scope = null, status = "scheduled", missing = false, siteCategory = null }) {
  nextId += 1;
  return {
    id: `els-${nextId}`,
    sourceId: nextId,
    dates: dates ?? [date],
    title,
    siteCategory: siteCategory ?? (category === "tv" || category === "radio" || category === "media" ? "media" : category === "live" ? "live-event" : category),
    category,
    memberIds,
    scope: scope ?? (memberIds.length ? "members" : "unknown"),
    otherGroups: [],
    time,
    detail: station ? { station } : null,
    status,
    missing,
    history: [],
    url: `https://equal-love.jp/schedule/detail/${nextId}`,
  };
}
const t = (start, end = null, label = null) => ({ start, end, label: label ?? `${start}~${end ?? ""}` });

// 12月7日（月）〜13日（日）の週と、前後
const EVENTS = [
  ev({ date: "2026-12-06", title: "FM NACK5『はなまる！』※大場花菜", category: "radio", time: t("25:00", "25:30"), station: "FM NACK5", memberIds: ["oba-hana"] }),
  ev({ date: "2026-12-07", title: "ニッポン放送「＝LOVEのイコラフ」", category: "radio" }),
  ev({ date: "2026-12-07", title: "日本テレビ「ZIP!」※齋藤樹愛羅", category: "tv", time: t("05:50", "09:00"), station: "日本テレビ", memberIds: ["saito-kiara"] }),
  ev({ date: "2026-12-07", title: "TBS系「夜のうた」※＝LOVE", category: "tv", time: t("19:00", "20:54"), station: "TBS系", scope: "group" }),
  ev({ date: "2026-12-10", title: "SHOWROOM『教えて、花便り』", category: "media", memberIds: ["yamamoto-anna"] }),
  ev({ date: "2026-12-11", title: "YouTube「マヂでラブになるTV」#4※野口衣織", category: "tv", memberIds: ["noguchi-iori"] }),
  ev({ date: "2026-12-12", title: "日本テレビ系「笑ってコラえて！」※齋藤樹愛羅", category: "tv", time: t("19:56", "20:54"), station: "日本テレビ系", memberIds: ["saito-kiara"] }),
  ev({ date: "2026-12-12", title: "NHK総合「Venue101」※＝LOVE", category: "tv", time: t("23:00", "23:30"), station: "NHK総合", scope: "group" }),
  ev({ date: "2026-12-12", title: "日本テレビ系「ベストアーティスト」※＝LOVE", category: "tv", time: t("16:00", "17:00"), scope: "group", missing: true }),
  ev({ date: "2026-12-12", title: "日本テレビ系「ベストアーティスト」※＝LOVE", category: "tv", time: t("16:00", "17:00"), scope: "group" }),
  ev({ date: "2026-12-13", title: "「GIFT 〜Girls Idol Festival〜」※＝LOVE", category: "live", scope: "group" }),
  ev({ date: "2026-12-13", title: "舞台挨拶付き先行上映会", category: "live", memberIds: ["noguchi-iori"] }),
  ev({ date: "2026-12-13", title: "TELASAオリジナル「げーみんぐ」", category: "media" }),
  ev({ date: "2026-12-13", title: "光文社「FLASH」※瀧脇笙古", category: "media", memberIds: ["takiwaki-shoko"] }),
  ev({ date: "2026-12-14", title: "TBS系「CDTVライブ！ライブ！」※＝LOVE", category: "tv", time: t("18:30", "21:30"), scope: "group" }),
  ev({ date: "2026-12-20", title: "中止になった番組（中止）", category: "tv", status: "cancelled" }),
];
const MONTHS = { "2026-11": "2026-12-07T00:00:00Z", "2026-12": "2026-12-07T00:00:00Z", "2027-01": "2026-12-07T00:00:00Z" };
const READY = { state: "ready", events: EVENTS, months: MONTHS, fetchedAt: "2026-12-07T00:22:00.000Z", lastAttempt: { ok: true }, ageDays: 0, source: "published", error: null };

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

// ---- 1. 期間の計算（週・月・月またぎ・年またぎ・うるう年） ----
function runRangeTests() {
  assertEqual(weekRange("2026-12-07"), { from: "2026-12-07", to: "2026-12-13" }, "週：月曜の日 → その週（月〜日）");
  assertEqual(weekRange("2026-12-13"), { from: "2026-12-07", to: "2026-12-13" }, "週：日曜の日 → 同じ週（月曜はじまり）");
  assertEqual(weekRange("2026-12-01"), { from: "2026-11-30", to: "2026-12-06" }, "週：月をまたぐ週（11/30〜12/6）");
  assertEqual(weekRange("2027-01-01"), { from: "2026-12-28", to: "2027-01-03" }, "週：年をまたぐ週（12/28〜1/3）");
  assertEqual(weekRange("2028-02-29"), { from: "2028-02-28", to: "2028-03-05" }, "週：うるう年の2月29日を含む週");
  assertEqual(monthRangeOf("2028-02-10"), { from: "2028-02-01", to: "2028-02-29" }, "月：うるう年の2月は29日まで");
  assertEqual(monthRangeOf("2027-02-10"), { from: "2027-02-01", to: "2027-02-28" }, "月：うるう年でない2月は28日まで");
  assertEqual([shiftWeek("2026-12-09", 1), shiftWeek("2026-12-09", -1), shiftWeek("2026-12-28", 1)], ["2026-12-14", "2026-11-30", "2027-01-04"], "週の移動：次の週・前の週・年をまたいで");
  assertEqual([shiftMonth("2026-12-07", 1, TODAY), shiftMonth("2027-01-01", -1, TODAY), shiftMonth("2026-12-07", -12, TODAY)], ["2027-01-01", "2026-12-07", "2025-12-01"], "月の移動：今月に戻ると今日・ほかの月は1日");
  assertEqual(weekLabel("2026-12-07", "2026-12-13", TODAY), "12/7（月）〜12/13（日）", "週の見出し：今年は年なし");
  assertEqual(weekLabel("2026-12-28", "2027-01-03", TODAY), "2026年12/28（月）〜2027年1/3（日）", "週の見出し：年をまたぐ週は両方に年");
  assertEqual(weekLabel("2027-03-01", "2027-03-07", TODAY), "2027年3/1（月）〜3/7（日）", "週の見出し：来年の週は年つき");
  // 日本時間：UTC では前の日でも、日本時間の日付で決める
  assertEqual(japanNow(new Date("2026-12-06T15:30:00.000Z")), { date: "2026-12-07", minutes: 30 }, "日本時間：UTC 12/6 15:30 は 日本の 12/7 0:30");
}

// ---- 2. 種類・メンバー・重なり ----
function runKindTests() {
  const kindOf = (word) => displayKindOf(EVENTS.find((event) => event.title.includes(word)));
  assertEqual(
    ["はなまる", "ZIP", "教えて、花便り", "マヂでラブ", "げーみんぐ", "FLASH", "GIFT", "舞台挨拶"].map(kindOf),
    ["radio", "tv", "stream", "stream", "stream", "media", "live", "event"],
    "種類：ラジオ・テレビ・配信（SHOWROOM・YouTube・TELASA。題名に TV があっても媒体が YouTube なら配信）・雑誌・ライブ・イベント（舞台挨拶）"
  );
  assertEqual(displayKindOf(ev({ date: TODAY, title: "日本テレビ系「X」TVerでも配信", category: "tv", station: "日本テレビ系" })), "tv", "種類：テレビ局が先に書いてあればテレビ（あとの「配信」に引っぱられない）");
  assertEqual(KIND_FILTERS.map((filter) => filter.key), ["all", "tv", "radio", "stream", "live", "event", "release", "celebration", "other"], "絞り込み：すべて・テレビ・ラジオ・配信・ライブ・イベント・発売・誕生日/記念日・その他");
  const group = EVENTS.find((event) => event.title.includes("Venue101"));
  const unknown = EVENTS.find((event) => event.title.includes("イコラフ"));
  assertEqual([matchesMember(group, "oshi", ["noguchi-iori"]), matchesMember(group, "oshi-group", ["noguchi-iori"]), matchesMember(unknown, "oshi", ["noguchi-iori"]), matchesMember(unknown, "noguchi-iori"), matchesMember(unknown, "group")], [false, true, false, false, false], "メンバー：名前の無い予定・グループ全体を、推しメン個人の予定にしない（推しメン＋グループ全体を選んだときだけグループを出す）");
  assertEqual(memberChips(group), [{ id: "group", name: "＝LOVE", color: null, group: true }], "メンバー：グループ全体は「＝LOVE」");
  assertEqual(memberChips(unknown), [], "メンバー：公式に名前が無ければ何も出さない");
  const chip = memberChips(EVENTS.find((event) => event.title.includes("ZIP")))[0];
  assertEqual([chip.name, /^#[0-9a-f]{6}$/i.test(chip.color ?? "")], ["齋藤樹愛羅", true], "メンバー：名前とメンバーカラー（写真は使わない）");
}

// ---- 3. 一覧（日付と時刻の順・深夜・重なり・終わった/放送中） ----
function runAgendaTests() {
  const week = buildAgenda(EVENTS, { from: "2026-12-07", to: "2026-12-13", today: TODAY, now: NOW, includeEmpty: true });
  assertEqual(week.map((day) => day.date), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"], "週間：月曜〜日曜の7日（予定の無い日も1行）");
  assertEqual([week[0].isToday, week[1].items.length], [true, 0], "週間：今日の印・予定の無い日");
  assertEqual(week[0].items.map((item) => item.event.title.slice(0, 8)), ["日本テレビ「ZI", "TBS系「夜のう", "ニッポン放送「＝"], "1日の中：時刻の順、時刻の無い予定は後ろ（00:00 を作らない）");
  const sat = week[5].items.map((item) => item.event.title.slice(0, 10));
  assertEqual(sat, ["日本テレビ系「ベスト", "日本テレビ系「笑って", "NHK総合「Venu"], "重なり：「公式の予定表に見当たらない」印の予定は、同じ日・同じ題名の予定があれば出さない（16:00 の1件だけ）");
  const prevSun = buildAgenda(EVENTS, { from: "2026-12-06", to: "2026-12-06", today: TODAY, now: NOW })[0].items[0];
  assertEqual([prevSun.time.start, prevSun.time.lateNight], ["25:00", "実際は12/7 1:00〜1:30"], "深夜：公式の表記（25:00）のまま、実際の日時を添える");
  const late = ev({ date: "2026-12-07", title: "深夜", category: "tv", time: t("24:45", "25:15") });
  const order = buildAgenda([late, EVENTS[3]], { from: TODAY, to: TODAY, today: TODAY, now: NOW })[0].items.map((item) => item.time.start);
  assertEqual(order, ["19:00", "24:45"], "深夜：25時の番組は 23時の後（実際の時系列）");
  // 放送中・終わった（正確な時刻があるときだけ）。ライブ・イベントには付けない
  const zip = EVENTS.find((event) => event.title.includes("ZIP"));
  const yoru = EVENTS.find((event) => event.title.includes("夜のうた"));
  assertEqual([broadcastPhase(zip, TODAY, NOW), broadcastPhase(yoru, TODAY, NOW), broadcastPhase(yoru, TODAY, new Date("2026-12-07T10:30:00Z"))], ["ended", "upcoming", "onAir"], "時刻：終わった（12時に ZIP）・これから・放送中（19:30 に 19:00〜20:54）");
  assertEqual(broadcastPhase(EVENTS.find((event) => event.title.includes("GIFT")), "2026-12-13", new Date("2026-12-14T00:00:00Z")), null, "時刻：ライブ・イベントに「終わった」を付けない（開催されたかは分からない）");
  assertEqual(broadcastPhase(EVENTS[1], TODAY, NOW), null, "時刻：時刻の無い番組に「終わった」を付けない");
  assertEqual(broadcastPhase(EVENTS[0], "2026-12-06", new Date("2026-12-06T15:30:00Z")), "upcoming", "深夜：12/6 25:00 の番組は、12/7 0:30 にはまだこれから");
  assertEqual(broadcastPhase(ev({ date: TODAY, title: "x", category: "tv", time: t("20:00", "21:00"), status: "cancelled" }), TODAY, NOW), null, "中止の番組に「終わった」を付けない");
  assertEqual(timeParts(EVENTS[1], TODAY).undecided, true, "時刻の無い予定は「時間未定」");
  const tvOnly = buildAgenda(EVENTS, { from: "2026-12-07", to: "2026-12-13", filter: { kind: "tv" }, today: TODAY, now: NOW });
  assertEqual(tvOnly.flatMap((day) => day.items.map((item) => item.kind)).every((kind) => kind === "tv"), true, "絞り込み：テレビだけ（配信は入らない）");
  const oshi = buildAgenda(EVENTS, { from: "2026-12-01", to: "2026-12-31", filter: { member: "oshi", oshiIds: ["noguchi-iori"] }, today: TODAY, now: NOW });
  assertEqual(oshi.flatMap((day) => day.items.map((item) => (item.event.title.includes("マヂでラブ") ? "YouTube" : item.event.title.slice(0, 6)))), ["YouTube", "舞台挨拶付き"], "推しメンだけ：名前のある予定だけ（グループ全体・名前の無い予定は入らない）");
  const many = Array.from({ length: 3000 }, (_, index) => ev({ date: `20${17 + (index % 9)}-0${1 + (index % 9)}-1${index % 9}`, title: `過去${index}`, category: "tv" }));
  const started = Date.now();
  buildAgenda([...many, ...EVENTS], { from: "2026-12-07", to: "2026-12-13", today: TODAY, now: NOW, includeEmpty: true });
  assertEqual(Date.now() - started < 200, true, "速さ：過去の予定が3,000件あっても、1週間の一覧はすぐ作れる");
}

// ---- 4. ホームの今日の1行・控え ----
function runHomeTests() {
  const digest = buildHomeDigest(EVENTS, { today: TODAY, fetchedAt: READY.fetchedAt, state: "ready", savedAt: NOW.toISOString() });
  assertEqual([digest.from, digest.to, isDigestUsable(digest, TODAY), JSON.stringify(digest).length < 6000], ["2026-12-06", "2026-12-20", true, true], "控え：前1日〜後13日だけ（小さい）");
  const line = homeTodayLine(digest, { today: TODAY, now: NOW });
  assertEqual([line.mode, line.primary.event.title.slice(0, 8), line.more, line.todayCount], ["today", "TBS系「夜のう", 2, 3], "今日の1行：まだ終わっていない番組を先に（ZIP は終わった）、ほか2件");
  const view = describeHomeCalendar(digest, NOW);
  assertEqual([view.visible, view.tag, view.time, view.more, view.badge, view.sub], [true, "今日", "19:00〜", "ほか2件", "3", "今日3件"], "今日の1行：「今日 19:00〜 題名 ほか2件」・カードに今日の数");
  const night = describeHomeCalendar(digest, new Date("2026-12-06T15:30:00Z"));
  assertEqual([night.tag, night.time], ["今日", "1:00〜"], "今日の1行：0:30 に開くと、きのうの深夜（25:00）の番組を今日の 1:00 として出す");
  const quiet = describeHomeCalendar(digest, new Date("2026-12-08T03:00:00Z"));
  assertEqual([quiet.mode, quiet.tag.startsWith("次 12/10"), quiet.sub], ["next", true, "今週12件"], "今日の予定が無い日：次の予定（12/10）。カードは今週（月〜日）の数（重なりと中止は数えない）");
  assertEqual(describeHomeCalendar(null, NOW).visible, false, "データが分からないとき（控え無し）は1行を出さない（「予定なし」と言わない）");
  assertEqual(describeHomeCalendar(digest, new Date("2026-12-20T03:00:00Z")).visible, false, "控えが古くて期間が足りないときも出さない");
  assertEqual(describeHomeCalendar({ ...digest, state: "stale" }, NOW).sub, "12/7時点", "更新が止まっているときはカードに「いつの時点か」を出す（v442 fix-home M5。前は「更新停止中」）");
  const store = memoryStorage();
  assertEqual(updateHomeDigestFromSnapshot({ state: "error", events: [] }, { now: NOW, store }), null, "読めなかったときは控えを作らない（前の控えを消さない）");
  updateHomeDigestFromSnapshot(READY, { now: NOW, store });
  const saved = readHomeDigest(store);
  assertEqual([Boolean(saved), saved.events.some((raw) => raw.t.includes("齋藤樹愛羅")), needsDigestRefresh(saved, NOW), needsDigestRefresh(saved, new Date(NOW.getTime() + 7 * 3600 * 1000))], [true, true, false, true], "控え：保存・6時間たったら作り直す");
  store.setItem(HOME_DIGEST_KEY, "{壊れた");
  assertEqual(readHomeDigest(store), null, "壊れた控えは「無い」として読む");
  // 誕生日（アプリのデータから）も1行に入る
  const withBirthday = buildHomeDigest([...EVENTS, { ...ev({ date: TODAY, title: "誰かの誕生日", category: "birthday", memberIds: ["oba-hana"] }) }], { today: TODAY, state: "ready", savedAt: NOW.toISOString() });
  assertEqual(homeTodayLine(withBirthday, { today: TODAY, now: NOW }).todayCount, 4, "誕生日も今日の件数に入る");
}

// ---- 5. 最新情報のカードの一言 ----
function runNewsTests() {
  const items = [
    { publishedOn: "2026-12-05", title: "【出演情報】日本テレビ系「笑ってコラえて！」", memberIds: ["saito-kiara"], category: "media" },
    { publishedOn: "2026-12-04", title: "東京ドーム FC先行", memberIds: [], category: "live-event" },
  ];
  assertEqual(describeNewsHome({ state: "ready", items }, { now: NOW }), { sub: "ライブ情報あり", badge: "新着2" }, "最新情報：新着の数と、新しいライブの情報があること");
  assertEqual(describeNewsHome({ state: "ready", items }, { now: NOW, oshiIds: ["saito-kiara"] }).sub, "推しの話題1件", "最新情報：推しメンの話題を先に");
  assertEqual(describeNewsHome({ state: "ready", items: [...items, { publishedOn: TODAY, title: "x", memberIds: [], category: "other" }] }, { now: NOW }).sub, "今日の発表1件", "最新情報：今日の発表を一番先に");
  assertEqual(describeNewsHome({ state: "stale", items, fetchedAt: "2026-11-24T08:10:00.000Z" }, { now: NOW }), { sub: "11/24時点", badge: "" }, "最新情報：止まっているときは新着と言わず、いつの時点かを出す（v442 fix-home M5）");
  assertEqual([describeNewsHome({ state: "error" }, { now: NOW }).sub, describeNewsHome({ state: "missing" }, { now: NOW }).sub], ["読み込めず", "まだ取得なし"], "最新情報：読めないとき・まだ取得していないとき（v442 fix-home H2）");
}

// ---- 6. 画像（ページの分け方・題名） ----
function runImageTests() {
  const blocks = [];
  for (let day = 0; day < 7; day += 1) {
    blocks.push({ type: "day", date: `2026-12-${String(7 + day).padStart(2, "0")}`, height: 70 });
    for (let i = 0; i < 4; i += 1) blocks.push({ type: "item", item: { date: `2026-12-${String(7 + day).padStart(2, "0")}` }, height: 176 });
  }
  const pages = paginate(blocks, "pages");
  const heights = pages.map((page, index) => (index === 0 ? 300 : 170) + page.reduce((sum, block) => sum + block.height, 0) + 170);
  assertEqual([pages.length > 1, heights.every((height) => height <= 1920), pages.every((page) => page[0].type === "day"), pages.every((page) => page.at(-1).type === "item")], [true, true, true, true], "画像：数枚に分けるとき、どのページも 1920px に入る・頭は日付・最後に日付だけ残さない（文字は小さくしない）");
  assertEqual(paginate(blocks, "long").length, 1, "画像：縦長の1枚");
  const fakeCtx = { measureText: (text) => ({ width: [...text].length * 10 }) };
  assertEqual(wrapText(fakeCtx, "あいうえおか！」", 60, 3), ["あいうえお", "か！」"], "画像：行の頭に「！」」を置かない（前の字と一緒に送る）");
  assertEqual([imageTitle({ view: "week", from: "2026-12-07", to: "2026-12-13", today: TODAY }), imageTitle({ view: "week", from: "2026-12-14", to: "2026-12-20", today: TODAY }), imageTitle({ view: "list", from: "2027-01-01", to: "2027-01-31", today: TODAY })], ["今週のイコラブ", "イコラブの1週間", "2027年1月のイコラブ"], "画像：題名");
  assertEqual(periodText({ view: "week", from: "2026-12-07", to: "2026-12-13" }), "2026年12月7日（月）〜12月13日（日）", "画像：期間の文");
}

// ---- 7. 画面（週間・月間一覧・カレンダーの切り替え、絞り込みを保つ） ----
function runScreenTests() {
  setCalendarSnapshotForTest(READY);
  const container = document.createElement("div");
  document.body.appendChild(container);
  let oshiIds = [];
  initCalendarScreen({ container }, { now: () => NOW, getOshiIds: () => oshiIds });
  resetCalendarScreenStateForTest();
  openCalendar({ view: "week" });
  const days = [...container.querySelectorAll(".cal-agenda-day")];
  assertEqual([days.length, days[0].dataset.date, days[0].classList.contains("is-today"), container.querySelector(".cal-period-label")?.textContent], [7, "2026-12-07", true, "12/7（月）〜12/13（日）"], "画面：週間（初めの見え方）・今週の7日・今日の印");
  assertEqual(container.querySelector('.cal-view-button[aria-pressed="true"]')?.dataset.view, "week", "画面：週間が選ばれている");
  assertEqual(container.querySelector(".cal-today-button").disabled, true, "画面：今週のときは［今週］を押せない（今いる所が分かる）");
  container.querySelector('.cal-nav-arrow[aria-label="次の週"]').click();
  assertEqual([container.querySelector(".cal-period-label")?.textContent, container.querySelector(".cal-today-button").disabled], ["12/14（月）〜12/20（日）", false], "画面：次の週へ・［今週］で戻れる");
  container.querySelector(".cal-today-button").click();
  const kind = container.querySelector(".cal-kind-select");
  kind.value = "tv";
  kind.dispatchEvent(new Event("change"));
  assertEqual([container.querySelectorAll(".cal-item").length, Boolean(container.querySelector(".cal-filter-reset"))], [5, true], "画面：テレビだけ（5件）・［すべての予定に戻す］が出る");
  assertEqual(container.querySelectorAll(".cal-agenda-day.is-empty").length, 0, "画面：絞り込み中の週間は「予定なし」の日を並べない（本題を押し下げない）");
  container.querySelector('.cal-view-button[data-view="list"]').click();
  assertEqual([container.querySelectorAll(".cal-month-picker select").length, container.querySelector(".cal-month")?.selectedOptions[0]?.textContent], [1, "2026年12月"], "U-07：年月は「2026年12月」の1つの選択");
  assertEqual([getCalendarScreenStateForTest().kind, getCalendarScreenStateForTest().anchor.slice(0, 7), container.querySelector(".cal-kind-select").value], ["tv", "2026-12", "tv"], "画面：月間一覧へ切り替えても、絞り込みと期間（12月）はそのまま");
  assertEqual(container.querySelectorAll(".cal-agenda-day.is-empty").length <= 1, true, "画面：月間一覧は予定のある日だけ（今日は印の行）");
  container.querySelector('.cal-view-button[data-view="grid"]').click();
  assertEqual([container.querySelector(".cal-cell.is-today")?.dataset.date, container.querySelector(".cal-kind-select").value], ["2026-12-07", "tv"], "画面：カレンダー（今までの形）も残る・絞り込みはそのまま");
  container.querySelector('.cal-nav-arrow[aria-label="次の月"]').click();
  container.querySelector('.cal-view-button[data-view="week"]').click();
  assertEqual(container.querySelector(".cal-period-label")?.textContent, "2026年12/28（月）〜2027年1/3（日）", "画面：来月（1月）を見てから週間へ → 1月1日を含む週（年をまたぐ）");
  container.querySelector(".cal-filter-reset").click();
  assertEqual(getCalendarScreenStateForTest().kind, "all", "画面：すべての予定に戻す");
  // 推しメン：登録が無ければ選べない／あれば「推しメンの予定だけ」
  assertEqual([...container.querySelectorAll(".cal-member option")].some((option) => option.value === "oshi"), false, "画面：推しメンを登録していなければ「推しメン」は出さない");
  oshiIds = ["noguchi-iori"];
  openCalendar({ view: "list", member: "oshi" });
  assertEqual([...container.querySelectorAll(".cal-item-title")].map((node) => (node.textContent.includes("マヂでラブ") ? "YouTube" : node.textContent.slice(0, 6))), ["YouTube", "舞台挨拶付き"], "画面：推しメンの予定だけ（月間一覧）");
  assertEqual(Boolean(container.querySelector(".cal-filter-note")?.textContent.includes("グループ全体の出演は入っていません")), true, "画面：推しメンだけのときは、グループ全体が入っていないことを書く");
  // 行を開くと詳しい中身（出演・公式へのリンク）
  openCalendar({ view: "week", member: "all" });
  container.querySelector(".cal-item-main").click();
  const detail = container.querySelector(".cal-event--inline");
  assertEqual([Boolean(detail), detail?.querySelector(".cal-link-official")?.rel], [true, "noopener noreferrer"], "画面：予定を押すと詳しい中身と公式のリンク");
  // 読めないとき
  // （"error" は開いたときに読み直すので、読み直さない "missing"＝データが無い で確かめる）
  setCalendarSnapshotForTest({ state: "missing", events: [], months: {}, error: "offline" });
  openCalendar({ view: "week" });
  assertEqual([container.querySelectorAll(".cal-agenda-day").length, /予定が無いという意味ではありません/.test(container.querySelector(".cal-status")?.textContent ?? ""), Boolean(container.querySelector(".cal-retry"))], [0, true, true], "画面：読めないときは一覧を出さず「予定が無いという意味ではない」・もう一度読み込む");
  // U-07：収録済みの分だけ（seed）で更新も止まっているとき、黄色い注意は1つ
  setCalendarSnapshotForTest({ ...READY, state: "stale", source: "seed" });
  openCalendar({ view: "week" });
  assertEqual(container.querySelectorAll(".cal-status-warn").length, 1, "U-07：黄色い注意を2つ続けない（収録済みの分だけ・公式サイトで確かめて）");
  // 外の文字を HTML として入れない
  setCalendarSnapshotForTest({ ...READY, events: [ev({ date: TODAY, title: "<img src=x onerror=alert(1)>", category: "tv" })] });
  openCalendar({ view: "week" });
  assertEqual([container.querySelector(".cal-item-title")?.textContent, container.querySelector(".cal-agenda img")], ["<img src=x onerror=alert(1)>", null], "画面：題名の < > は文字のまま");
  // 前の版の開き方（日付だけ → カレンダーの形）
  setCalendarSnapshotForTest(READY);
  openCalendar({ date: "2026-12-12" });
  assertEqual(getCalendarScreenStateForTest().view, "grid", "画面：日付だけで開く（前の版の質問AI のリンク）は今までどおりカレンダーの形");
  container.remove();
  resetCalendarScreenStateForTest();
}

// ---- 8. 質問AI ----
function runQaTests() {
  setCalendarSnapshotForTest(READY);
  assertEqual([scheduleViewForRange({ from: TODAY, to: TODAY }), scheduleViewForRange({ from: "2026-12-07", to: "2026-12-13" }), scheduleViewForRange({ from: "2026-12-01", to: "2026-12-31" })], ["week", "week", "list"], "質問AI：1日・1週は週間、1か月は月間一覧で開く");
  assertEqual(scheduleCalendarTarget({ date: TODAY, oshi: true, memberId: "noguchi-iori" }), { kind: "calendar", date: TODAY, view: "week", memberId: null, member: "oshi", category: null, filterKind: "all" }, "質問AI：推しメンの予定は「推しメンだけ」で開く");
  const ask = (text) => answerQuestion(text, { today: TODAY });
  const today = ask("今日のイコラブの予定は？");
  assertEqual([today.intent, today.status, today.links?.[0]?.target?.view], ["calendar", "answer", "week"], "質問AI：今日の予定 → 週間で開ける");
  const tv = ask("今週テレビに出る？");
  assertEqual([tv.intent, tv.status, tv.links?.[0]?.target?.category], ["calendar", "answer", "tv"], "質問AI：今週テレビに出る？（テレビで絞って開く）");
  const radio = ask("今週のラジオは？");
  assertEqual([radio.intent, radio.status], ["calendar", "answer"], "質問AI：今週のラジオ");
  const month = ask("今月のライブは？");
  assertEqual([month.intent, month.links?.[0]?.target?.view], ["calendar", "list"], "質問AI：今月のライブ → 月間一覧");
  assertEqual(ask("明日の予定は？").intent, "calendar", "質問AI：明日の予定");
  const sat = ask("土曜日に何かある？");
  assertEqual([sat.intent, sat.status, sat.text.includes("12月12日")], ["calendar", "answer", true], "質問AI：土曜日に何かある？（12/12）");
  const iori = ask("今週の衣織の予定は？");
  assertEqual([iori.intent, iori.links?.[0]?.target?.memberId], ["calendar", "noguchi-iori"], "質問AI：今週の衣織の予定（メンバーで絞って開く）");
  assertEqual(ask("次のイベントは？").intent, "calendar", "質問AI：次のイベント");
  const all = ask("今週の予定を全部見たい");
  assertEqual([all.intent, all.links?.[0]?.target?.view], ["calendar", "week"], "質問AI：今週の予定を全部");
  setScheduleOshiProvider(() => []);
  const noOshi = ask("推しメンの予定を見たい");
  assertEqual([noOshi.intent, noOshi.status, noOshi.text.includes("推しメンがまだ登録されていない")], ["calendar", "notFound", true], "質問AI：推しメンが登録されていなければ、そう答える");
  setScheduleOshiProvider(() => ["noguchi-iori"]);
  const oshi = ask("推しメンの予定を見たい");
  assertEqual([oshi.intent, oshi.status, oshi.text.includes("推しメン（野口衣織）"), oshi.links?.[0]?.target?.member], ["calendar", "answer", true, "oshi"], "質問AI：推しメンの予定（登録した推しメン）");
  setScheduleOshiProvider(() => []);
  setCalendarSnapshotForTest(null);
}

// ---- 9. ホームの HTML（入口の id は前のまま・カードは4つ・ベル） ----
async function runHomeHtmlTests() {
  const html = await (await fetch("./index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const row = doc.getElementById("home-quick-row");
  assertEqual([row?.previousElementSibling?.id, [...row.querySelectorAll(".home-info")].map((node) => node.id)], ["app-search-link", ["qa-home-link", "official-news-home-link", "calendar-home-link", "seichi-quick-near-link"]], "ホーム：検索の下に4つのカード（id は前のまま）");
  const order = ["home-quick-row", "home-today-line", "home-category-nav", "home-card-game"].map((id) => html.indexOf(`id="${id}"`));
  assertEqual(order.every((pos, index) => pos > 0 && (index === 0 || pos > order[index - 1])), true, "ホーム：カード → 今日の1行 → 目次 → ゲームの順（イントロクイズを押し下げない）");
  assertEqual([doc.getElementById("home-today-line")?.hasAttribute("hidden"), Boolean(doc.querySelector(".home-topbar #app-updates-home-link.home-bell")), Boolean(doc.querySelector(".home-app-updates-row"))], [true, true, false], "ホーム：今日の1行は初めは隠す・お知らせはプロフィールのベル（下の文字の行は無い）");
  assertEqual(doc.getElementById("qa-home-link")?.getAttribute("aria-label"), "質問AI：アプリ内の情報から答えます", "ホーム：質問AI は「アプリ内の情報から答える」ことを伝える");
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  assertEqual(["./css/homeInfo.css", "./js/calendarViews.js", "./js/calendarHome.js", "./js/calendarImage.js", "./js/qaScheduleLink.js", "./js/homeNewsSummary.js"].every((file) => sw.includes(`"${file}"`)), true, "sw.js：新しいファイルを一覧に入れた");
  // ux-review3 から回ってきた問題（U-06・U-09・U-11）
  const [homeJs, mainJs, infoCss, calCss] = await Promise.all(["./js/homeScreen.js", "./js/main.js", "./css/homeInfo.css", "./css/calendar.css"].map(async (path) => (await fetch(path, { cache: "no-store" })).text()));
  assertEqual(homeJs.includes('dataset.kind === "start" && typeof callbacks.openDataManagement === "function") callbacks.openDataManagement();'), true, "U-06：「まず音源・歌詞を取り込もう」は、押したらデータを入れる画面を直接開く（1回で）");
  assertEqual(homeJs.includes('"next-live": { type: "nextLive" }') && mainJs.includes('openNextLive: (liveId) => openLiveHubFrom("start", { view: "history", liveId })'), true, "U-09：［次のライブ］はその公演の所を直接開く");
  assertEqual(/@media \(min-width: 460px\)[\s\S]*?\.home-tact \{[\s\S]*?white-space: nowrap;/.test(infoCss), true, "U-11：広い画面で［ランキング］を2行にしない");
  assertEqual(calCss.includes(".cal-month-picker .cal-month {") && calCss.includes("min-width: 7.4em;"), true, "U-07：年月の選択の数字が切れない幅");
  for (const id of ["home-intro-start-button", "home-intro-best", "home-intro-count-label"]) assertEqual(Boolean(doc.getElementById(id)), true, `ホーム：ゲームの部品（${id}）はそのまま`);
}

export async function runHomeCalendarTests() {
  runRangeTests();
  runKindTests();
  runAgendaTests();
  runHomeTests();
  runNewsTests();
  runImageTests();
  runScreenTests();
  runQaTests();
  await runHomeHtmlTests();
}
