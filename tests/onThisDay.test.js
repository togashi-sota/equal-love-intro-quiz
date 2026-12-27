// 「今日はイコラブの何の日？」（js/onThisDay.js・js/onThisDayData.js・js/onThisDayHome.js）のテスト（2026-12-23 v460 otd9）
// 確かめること：日本時間の日付の境目・2月29日・同じ出来事のまとめ・日付の種類を混ぜない・予定と延期・中止を過去に入れない・
// 本物のデータで行き先が実在する・ホームの1行の置き場所（［スタート］より下）・シートの開閉
import {
  OTD_KIND,
  OTD_STATUS,
  buildOtdIndex,
  dedupeOtdEvents,
  eventsOnDayFromIndex,
  isExactDate,
  jstDateParts,
  makeOtdEvent,
  normalizeOtdStatus,
  otdCoverage,
  pickRepresentativeEvent,
  formatOtdDate,
  pickTodayEvent,
  todayTitleOf,
  shiftOtdDate,
  otdDateRange,
  clampOtdDate,
  describeSelectedOtdDate,
} from "../js/onThisDay.js";
import { collectOtdEvents, eventsOnDay, getOtdIndex, onThisDayCoverage, parseWorkName, classifyAnniversaryEvent, buildMvMilestoneEvents, parseViewsFromTitle, formatOtdViews, buildMvEvents, ledgerVideoId } from "../js/onThisDayData.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { describeHomeOnThisDay, initHomeOnThisDay, openOnThisDaySheet, closeSheet, refreshHomeOnThisDay, hasPendingHomeOnThisDayForTest, takeHomeOnThisDayLayoutShift, relatedLinksOf, statusBadgeOf, sheetModelOf, pastHeadingOf } from "../js/onThisDayHome.js";
import { MV_MILESTONES } from "../js/data/mvMilestones.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { TV_APPEARANCE_RECORDS } from "../js/data/tvAppearances.js";
import { APP_SEARCH_FEATURES } from "../js/data/appSearchFeatures.js";
import { initCalendarScreen, renderCalendar, resetCalendarScreenStateForTest } from "../js/calendarScreen.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

function ev(fields) {
  return makeOtdEvent({ status: OTD_STATUS.DONE, ...fields });
}

function runJstTests() {
  // 日本時間の0時（UTC の前日15時）が境目
  assertEqual(jstDateParts(new Date("2026-12-22T14:59:59Z")).iso, "2026-12-22", "何の日：UTC 14:59 はまだ日本時間の前の日");
  assertEqual(jstDateParts(new Date("2026-12-22T15:00:00Z")).iso, "2026-12-23", "何の日：UTC 15:00 で日本時間の次の日");
  assertEqual(jstDateParts(new Date("2026-12-31T15:00:00Z")).iso, "2027-01-01", "何の日：大みそかの日本時間0時で年も変わる");
  assertEqual(jstDateParts(new Date("2028-02-28T15:30:00Z")).md, "02-29", "何の日：うるう年の2月29日（日本時間）");
  // 端末の地域に関係なく同じ（Date の UTC の値だけで決まる）
  const at = new Date(Date.UTC(2026, 6, 1, 20, 0, 0));
  assertEqual(jstDateParts(at), { year: 2026, month: 7, day: 2, iso: "2026-07-02", md: "07-02" }, "何の日：UTC 7/1 20時は日本時間 7/2");
  // 本物のデータの入口も日本時間で今日を決める（12/22 23:30 JST は 12/22）
  const late = eventsOnDay(12, 22, { now: new Date("2026-12-22T14:30:00Z") });
  assertEqual(late.year, 2026, "何の日：eventsOnDay の year の既定は日本時間の今年");
  const newYear = eventsOnDay(1, 1, { now: new Date("2026-12-31T15:00:00Z") });
  assertEqual(newYear.year, 2027, "何の日：日本時間で年が変わった直後は、新しい年を基準に「N年前」を数える");
}

function runDateRuleTests() {
  assertEqual([isExactDate("2024-02-29"), isExactDate("2023-02-29"), isExactDate("2023-04"), isExactDate("2023-04-31"), isExactDate(null)], [true, false, false, false, false], "何の日：年月日がそろった暦にある日付だけを使う");
  assertEqual(ev({ source: "songs", sourceId: "x", date: "2023-04", kind: OTD_KIND.RELEASE, title: "月だけ" }), null, "何の日：月までの日付の出来事は作らない");
  assertEqual(formatOtdDate("2019-02-16"), "2019年2月16日", "何の日：日付の書き方");
  assertEqual(
    [normalizeOtdStatus("held"), normalizeOtdStatus("announced"), normalizeOtdStatus("scheduled"), normalizeOtdStatus("postponed"), normalizeOtdStatus("中止"), normalizeOtdStatus(null, { planned: true })],
    ["done", "planned", "planned", "postponed", "cancelled", "planned"],
    "何の日：状態の読み方（行われた・予定・延期・中止）"
  );
  assertEqual(parseWorkName("1stアルバム「全部、内緒。」収録（Type-A）"), { label: "1stアルバム", name: "全部、内緒。" }, "何の日：作品名は single の欄の最初の「」（アルバムは表題曲の名前にしない）");
}

function runLeapDayTests() {
  const index = buildOtdIndex([
    ev({ source: "songs", sourceId: "leap", date: "2020-02-29", kind: OTD_KIND.RELEASE, title: "うるう日の発売" }),
    ev({ source: "songs", sourceId: "feb28", date: "2021-02-28", kind: OTD_KIND.RELEASE, title: "2月28日の発売" }),
  ]);
  const leapYear = eventsOnDayFromIndex(index, 2, 29, { year: 2028 });
  assertEqual(leapYear.past.map((event) => [event.title, event.yearsAgoLabel]), [["うるう日の発売", "8年前の今日"]], "何の日：2月29日はうるう年の2月29日に出る");
  const normalYear = eventsOnDayFromIndex(index, 2, 28, { year: 2027 });
  assertEqual(normalYear.past.map((event) => [event.title, event.yearsAgoLabel]), [["2月28日の発売", "6年前の今日"], ["うるう日の発売", "7年前の2月29日"]], "何の日：うるう年でない年の2月28日は、2月29日の出来事も「N年前の2月29日」として出す");
  const leap28 = eventsOnDayFromIndex(index, 2, 28, { year: 2028 });
  assertEqual(leap28.past.map((event) => event.title), ["2月28日の発売"], "何の日：うるう年の2月28日には2月29日の出来事を出さない（29日に出る）");
  assertEqual(eventsOnDayFromIndex(index, 2, 30, { year: 2027 }).past.length + eventsOnDayFromIndex(index, 13, 1, { year: 2027 }).past.length, 0, "何の日：無い月日を聞いても止まらず0件");
}

function runDedupeTests() {
  // 作品の発売：曲のデータ＋周年ヒストリー（同じ作品・同じ日）＝1件。題は作品の正しい名前、周年ヒストリーの言い方は添え書き
  const merged = dedupeOtdEvents([
    ev({ source: "songs", sourceId: "single-06", date: "2019-10-30", kind: OTD_KIND.RELEASE, title: "6thシングル「ズルいよ ズルいね」発売", target: { kind: "work", workId: "single-06" }, keys: ["work:single-06"] }),
    ev({ source: "anniversary", sourceId: "a", date: "2019-10-30", kind: OTD_KIND.RELEASE, title: "初のオリコン週間1位", target: { kind: "song", songId: "zurui" }, keys: ["work:single-06"], highlight: true }),
  ]);
  assertEqual(merged.length, 1, "何の日：同じ作品の同じ日の発売は1件にまとめる");
  assertEqual([merged[0].title, merged[0].note, merged[0].kindLabel, merged[0].sources, merged[0].highlight, merged[0].target.kind], ["6thシングル「ズルいよ ズルいね」発売", "初のオリコン週間1位", "発売日", ["songs", "anniversary"], true, "work"], "何の日：まとめた1件は作品名・添え書き・出典の両方・大きな出来事の印を持つ");

  // ライブ＋周年ヒストリー＋年表（年表は周年ヒストリーが名指し）＝1件。開催と発表は混ぜない
  const live = dedupeOtdEvents([
    ev({ source: "liveHistory", sourceId: "l:start", date: "2025-11-16", kind: OTD_KIND.HELD, title: "8周年ツアー 2日目", keys: ["live:ig"] }),
    ev({ source: "anniversary", sourceId: "b", date: "2025-11-16", kind: OTD_KIND.ANNOUNCE, title: "横浜スタジアム公演の開催を発表", keys: [] }),
    ev({ source: "anniversary", sourceId: "c", date: "2022-09-25", kind: OTD_KIND.HELD, title: "5周年記念コンサート", keys: ["live:5th", "any:hist:2022-09-25 5周年記念コンサート"] }),
    ev({ source: "liveHistory", sourceId: "5th", date: "2022-09-25", kind: OTD_KIND.HELD, title: "＝LOVE 5th ANNIVERSARY", keys: ["live:5th"] }),
    ev({ source: "historyEvents", sourceId: "h", date: "2022-09-25", kind: OTD_KIND.OTHER, title: "5周年記念コンサート", keys: ["any:hist:2022-09-25 5周年記念コンサート"] }),
  ]);
  assertEqual(live.length, 3, "何の日：公演の日に発表したことは別の1件（開催と発表を混ぜない）・同じ公演の3つのデータは1件");
  const fifth = live.find((event) => event.date === "2022-09-25");
  assertEqual([fifth.title, fifth.kindLabel, fifth.sources.sort()], ["5周年記念コンサート", "開催日", ["anniversary", "historyEvents", "liveHistory"]], "何の日：公演は周年ヒストリーの題・ライブの日付の種類（開催日）");

  // 同じ曲でも、MV の公開日と CD の発売日は別（日付の種類が違う）
  const mv = dedupeOtdEvents([
    ev({ source: "mvLedger", sourceId: "s", date: "2020-01-01", kind: OTD_KIND.PUBLISH, title: "MV 公開", keys: ["mv:s"] }),
    ev({ source: "songs", sourceId: "w", date: "2020-01-01", kind: OTD_KIND.RELEASE, title: "発売", keys: ["work:w"] }),
  ]);
  assertEqual(mv.length, 2, "何の日：MV の公開日と発売日は、同じ日でも別の出来事");

  // 本物のデータ：同じ日に同じ題が2回出ない
  const index = getOtdIndex("2026-12-23");
  const seen = new Set();
  let duplicates = 0;
  index.events.forEach((event) => {
    const key = `${event.date}|${event.kind}|${event.title}`;
    if (seen.has(key)) duplicates += 1;
    seen.add(key);
  });
  assertEqual(duplicates, 0, "何の日：本物のデータで、同じ日・同じ種類・同じ題の出来事が重ならない");
  const tif = index.events.filter((event) => event.date === "2017-08-05");
  assertEqual([tif.length, tif[0]?.sources.length >= 2], [1, true], "何の日：TIF2017 の初ステージ（ライブ履歴・周年ヒストリー・年表）は1件");
  const satake = index.events.filter((event) => event.date === "2021-03-06");
  assertEqual([satake.length, satake[0]?.sources.includes("members"), satake[0]?.sources.includes("liveHistory")], [1, true, true], "何の日：卒業の日と卒業コンサートは1件（メンバーのデータとライブ履歴）");
}

function runStatusTests() {
  const index = buildOtdIndex([
    ev({ source: "liveHistory", sourceId: "a", date: "2025-12-23", kind: OTD_KIND.HELD, title: "行われた公演" }),
    ev({ source: "liveHistory", sourceId: "b", date: "2024-12-23", kind: OTD_KIND.HELD, title: "予定のまま", status: OTD_STATUS.PLANNED }),
    ev({ source: "liveHistory", sourceId: "c", date: "2023-12-23", kind: OTD_KIND.HELD, title: "延期", status: OTD_STATUS.POSTPONED }),
    ev({ source: "liveHistory", sourceId: "d", date: "2022-12-23", kind: OTD_KIND.HELD, title: "中止", status: OTD_STATUS.CANCELLED }),
    ev({ source: "liveVideo", sourceId: "e", date: "2026-12-23", kind: OTD_KIND.RELEASE, title: "今日の発売", status: OTD_STATUS.PLANNED }),
    ev({ source: "songs", sourceId: "f", date: "2027-12-23", kind: OTD_KIND.RELEASE, title: "来年の発売", status: OTD_STATUS.PLANNED }),
  ]);
  const day = eventsOnDayFromIndex(index, 12, 23, { year: 2026 });
  assertEqual(day.past.map((event) => event.title), ["行われた公演"], "何の日：予定・延期・中止は過去の出来事に入れない");
  assertEqual(day.today.map((event) => [event.title, event.status]), [["今日の発売", "planned"]], "何の日：今年の今日の分は「今日の予定」に札つきで（来年の分は出さない）");
  assertEqual(day.past[0].yearsAgoLabel, "1年前の今日", "何の日：「1年前の今日」");
  assertEqual(otdCoverage(index).events, 1, "何の日：点検の数は行われた出来事だけ");
  // 代表の1件：大きな出来事の印 → 種類（発表は後）→ 区切りの年
  const rep = pickRepresentativeEvent([
    { title: "発表", kind: OTD_KIND.ANNOUNCE, highlight: true, yearsAgo: 2, year: 2024 },
    { title: "発売", kind: OTD_KIND.RELEASE, highlight: false, yearsAgo: 3, year: 2023 },
    { title: "大きな公演", kind: OTD_KIND.HELD, highlight: true, yearsAgo: 4, year: 2022 },
  ]);
  assertEqual(rep.title, "大きな公演", "何の日：ホームの代表は、大きな出来事の印のある公演・発売を先に（発表より）");
  assertEqual(pickRepresentativeEvent([]), null, "何の日：出来事が無ければ代表も無い");
  assertEqual(describeHomeOnThisDay({ past: [], representative: null }).visible, false, "何の日：過去の出来事が無い日はホームに出さない（埋めない）");
  assertEqual(describeHomeOnThisDay({ past: [{}, {}], representative: { yearsAgoLabel: "3年前の今日", title: "X" } }), { visible: true, mode: "past", when: "3年前の今日", title: "X", more: "ほか1件", label: "今日はイコラブの何の日？ 3年前の今日、X、ほか1件。一覧を開く" }, "何の日：ホームの1行の文");
}

// 【v460 otd9 追加】今年の今日の公式の分があれば、過去の出来事が0件の日でもホームに「今日」として出す（「発売された」とは言わない）
function runTodayHomeTests() {
  const planned = { title: "＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」の映像作品が発売", kind: OTD_KIND.RELEASE, kindLabel: "発売日", status: OTD_STATUS.PLANNED };
  const onlyToday = describeHomeOnThisDay({ today: [planned], past: [], representative: null });
  assertEqual([onlyToday.visible, onlyToday.mode, onlyToday.when, onlyToday.title, onlyToday.more], [true, "today", "今日", "＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」の映像作品の発売日", ""], "何の日：過去が0件でも、今日の発売日があれば「今日：…の発売日」を出す（発売されたとは言わない）");
  const both = describeHomeOnThisDay({ today: [planned], past: [{}, {}], representative: { yearsAgoLabel: "3年前の今日", title: "X" } });
  assertEqual([both.mode, both.when, both.more], ["today", "今日", "ほか2件"], "何の日：今日の分を先に出し、過去の出来事は「ほかN件」に数える");
  const cancelled = describeHomeOnThisDay({ today: [{ ...planned, status: OTD_STATUS.CANCELLED }], past: [], representative: null });
  assertEqual(cancelled.visible, false, "何の日：中止・延期の今日の分はホームの「今日」にしない（シートには札つきで出る）");
  assertEqual(pickTodayEvent([{ ...planned, kind: OTD_KIND.ANNOUNCE }]), null, "何の日：ホームの「今日」は発売・公演・公開・放送だけ（発表などは出さない）");
  assertEqual(
    [
      todayTitleOf({ title: "21stシングル「恋、はじめました。」発売", kind: OTD_KIND.RELEASE, kindLabel: "発売日" }),
      todayTitleOf({ title: "「X」の MV 公開", kind: OTD_KIND.PUBLISH, kindLabel: "公開日" }),
      todayTitleOf({ title: "初の東京ドーム公演「全ては＝LOVE」（開催予定）", kind: OTD_KIND.HELD, kindLabel: "開催日" }),
    ],
    ["21stシングル「恋、はじめました。」の発売日", "「X」の MV の公開日", "初の東京ドーム公演「全ては＝LOVE」の開催日"],
    "何の日：今日の分の言い方（…の発売日・…の公開日・…の開催日。「予定」の添え書きは外す）"
  );
  const dec23 = eventsOnDay(12, 23, { now: new Date("2026-12-23T03:00:00Z") });
  const home = describeHomeOnThisDay(dec23);
  assertEqual([dec23.past.length, home.visible, home.when, home.title], [0, true, "今日", "＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」の映像作品の発売日"], "何の日：本物のデータの 2026-12-23 はホームに「今日：スタジアムの映像作品の発売日」");
}

function runRealDataTests() {
  const now = new Date("2026-12-23T03:00:00Z");
  const sep6 = eventsOnDay(9, 6, { now });
  const debut = sep6.past.find((event) => event.date === "2017-09-06");
  assertEqual([debut?.kindLabel, debut?.title, debut?.target], ["発売日", "1stシングル「＝LOVE」発売", { kind: "work", workId: "single-01" }], "何の日：9月6日はデビュー（1stシングルの発売日・作品へ行ける）");
  assertEqual(debut?.yearsAgoLabel, "9年前の9月6日", "何の日：今日（12/23）ではない日を引いたときは「9年前の9月6日」（「今日」と言わない。レビュー #3）");
  const sep6Today = eventsOnDay(9, 6, { now: new Date("2026-09-06T03:00:00Z") });
  assertEqual([sep6Today.isToday, sep6Today.past.find((event) => event.date === "2017-09-06")?.yearsAgoLabel], [true, "9年前の今日"], "何の日：日本時間の今日が 9/6 なら「9年前の今日」");
  assertEqual([sep6.isToday, eventsOnDay(12, 23, { now }).today[0]?.yearsAgoLabel, eventsOnDay(12, 23, { now: new Date("2026-12-20T03:00:00Z") }).today[0]?.yearsAgoLabel], [false, "今日", "今年の12月23日"], "何の日：今年の分も、今日でない日は「今年の12月23日」");
  assertEqual(sep6.past.every((event, i, list) => i === 0 || list[i - 1].date >= event.date), true, "何の日：過去の出来事は新しい年から並ぶ");
  // 2026-12-23：スタジアムの映像作品の発売日は「今日」の分（ライブの記録へ）
  // 【2026-12-25 v465 info12】前は発売済みの印が無く「予定」（planned）だった。公式 DISCOGRAPHY（RELEASE 2026.12.23）で発売を確かめて
  //   released にしたので、今は「済み」（done）。印が無いうちは予定のまま、という決まりは見本の点検（releaseStatusV460 の H）で確かめている
  const dec23 = eventsOnDay(12, 23, { now });
  const video = dec23.today.find((event) => event.sources.includes("liveVideo"));
  assertEqual([video?.kindLabel, video?.status, video?.target?.liveId], ["発売日", "done", "live-stadium-beyond-kyun"], "何の日：12/23 はライブの映像作品の発売日（今日の分・発売を確かめた印があるので済み・ライブの記録へ）");

  const index = getOtdIndex(jstDateParts(now).iso);
  const songIds = new Set(SONGS.map((song) => song.id));
  const workIds = new Set(SONGS.map((song) => song.workId));
  const liveIds = new Set(LIVE_EVENTS.map((live) => live.id));
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  const bad = index.events.filter((event) => {
    const t = event.target;
    if (!t) return false;
    if (t.kind === "song") return !songIds.has(t.songId);
    if (t.kind === "work") return !workIds.has(t.workId);
    // 【v461 otd10】フェスの出演はセトリの画面（公演の ID）、初出演は音楽番組のその回、MV の節目は MV・公式動画図鑑のその曲
    if (t.kind === "liveHub" && t.view === "setlistDetail") return !SETLIST_PERFORMANCES.some((performance) => performance.id === t.performanceId);
    if (t.kind === "liveHub") return !liveIds.has(t.liveId);
    if (t.kind === "tvAppearances") return !TV_APPEARANCE_RECORDS.some((record) => record.publish && record.date === t.focusDate);
    if (t.kind === "feature") return !(t.action?.type === "officialVideos" && songIds.has(t.action.songId));
    if (t.kind === "member") return !memberIds.has(t.memberId);
    return !["anniversary", "cdBonus", "discography", "calendar"].includes(t.kind);
  });
  assertEqual(bad.map((event) => event.id), [], "何の日：すべての出来事の行き先が実在する（曲・作品・ライブ・メンバー）");
  assertEqual(index.events.every((event) => isExactDate(event.date) && event.kindLabel), true, "何の日：すべて年月日がそろい、日付の種類の名前を持つ");
  assertEqual(index.events.some((event) => event.sourceIds.some((id) => id.startsWith("songs:special-"))), false, "何の日：特別枠の曲（日付の意味が決められない）は使わない");
  const raw = collectOtdEvents({ todayIso: "2026-12-23" });
  assertEqual(raw.some((event) => event.sources[0] === "soloConcerts" && !/ソロ|Solo/.test(event.title + event.detail)), false, "何の日：メンバーの活動はソロ公演（公式で日付を確かめたもの）だけ");
  assertEqual(raw.filter((event) => event.sources[0] === "mvLedger").every((event) => event.kind === OTD_KIND.PUBLISH), true, "何の日：MV は公開日として出す");
  // 予定（東京ドーム）は、日付が過ぎても過去の出来事にしない
  const dome = eventsOnDay(1, 19, { now: new Date("2028-01-19T03:00:00Z") });
  assertEqual(dome.past.some((event) => event.date === "2027-01-19"), false, "何の日：予定のまま（announced）の公演は、日付を過ぎても「1年前の今日」にしない");
  // 周年ヒストリーの種類：発表と開催を分ける
  assertEqual(classifyAnniversaryEvent({ title: "初の東京ドーム公演を発表", category: "milestone", related: { liveHistoryId: "x" } }, new Map()), OTD_KIND.ANNOUNCE, "何の日：「〜を発表」は発表日（公演の記録があっても開催日にしない）");
  assertEqual(classifyAnniversaryEvent({ title: "MVが1,000万回再生を突破", category: "release", date: "2024-11-12", related: { songId: "s" } }, new Map()), OTD_KIND.RECORD, "何の日：再生回数の突破は記録の日（発売日にしない）");
  const coverage = onThisDayCoverage(now);
  assertEqual(coverage.daysWithEvents > 100 && coverage.daysWithEvents <= 366, true, `何の日：366日のうち出来事のある日 ${coverage.daysWithEvents}日（点検）`);
}

async function runHomeTests() {
  const html = await fetchText("./index.html");
  const doc = new DOMParser().parseFromString(html, "text/html");
  const line = doc.getElementById("home-otd-line");
  const start = doc.getElementById("home-intro-start-button");
  assertEqual(Boolean(line?.closest(".home-intro-links")), true, "何の日：ホームの1行はイントロクイズの下の［プレイ履歴］の行の中");
  assertEqual(Boolean(start && line && start.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING), true, "何の日：1行は［この設定でスタート］より後ろ（スタートを下へ押さない）");
  assertEqual([line?.hidden, Boolean(doc.getElementById("otd-dialog"))], [true, true], "何の日：1行は最初は隠しておく（出来事がある日だけ出す）・一覧のシートがある");
  // 【v461 otd10】シートはどの画面（.screen）の中にも置かない。カレンダー・全体検索から開いたとき、隠れた画面の中の dialog は出ないため
  assertEqual([doc.getElementById("otd-dialog")?.closest(".screen"), doc.getElementById("otd-dialog")?.parentElement?.classList.contains("game-frame")], [null, true], "何の日 v461：シートはホームの画面の外（画面を並べる箱の直下）にある（ほかの画面から開いても見える）");
  const sw = await fetchText("./sw.js");
  assertEqual(["./js/onThisDay.js", "./js/onThisDayData.js", "./js/onThisDayHome.js", "./css/onThisDay.css"].every((path) => sw.includes(`"${path}"`)), true, "何の日：sw.js の一覧に新しいファイルを登録");
  assertEqual(html.includes('href="css/onThisDay.css"'), true, "何の日：CSS を読み込む");

  // 本物の形の1行とシート（データは差し替え：決まった出来事2件）
  const box = document.createElement("div");
  box.innerHTML = `<button id="t-otd-line" hidden><span id="t-otd-when"></span><span id="t-otd-title"></span><span id="t-otd-more"></span></button><dialog id="t-otd-dialog"></dialog>`;
  document.body.appendChild(box);
  const elements = { line: box.querySelector("#t-otd-line"), when: box.querySelector("#t-otd-when"), title: box.querySelector("#t-otd-title"), more: box.querySelector("#t-otd-more"), dialog: box.querySelector("#t-otd-dialog") };
  const opened = [];
  const stub = {
    eventsOnDay: (month, day, { year }) => {
      const past = month === 2 && day === 16
        ? [
            { date: "2020-02-16", year: 2020, kind: "held", kindLabel: "開催日", detail: null, title: "テストの公演", status: "done", target: { kind: "liveHub", view: "history", liveId: "x" }, yearsAgo: year - 2020, yearsAgoLabel: `${year - 2020}年前の今日`, note: null },
            { date: "2019-02-16", year: 2019, kind: "release", kindLabel: "発売日", detail: null, title: "テストの発売", status: "done", target: null, yearsAgo: year - 2019, yearsAgoLabel: `${year - 2019}年前の今日`, note: "添え書き" },
          ]
        : [];
      return { month, day, year, today: [], past, representative: past[0] ?? null };
    },
  };
  let clock = new Date("2026-02-15T15:30:00Z"); // 日本時間 2/16 0:30
  // 読み込みは最初の表示の後（init の中ではデータを読まない。レビュー #2）
  let loadCalls = 0;
  const loadData = async () => {
    loadCalls += 1;
    return stub;
  };
  const firstLoad = initHomeOnThisDay(elements, { now: () => clock, loadData, loadVideos: async () => null, onOpenTarget: (target) => opened.push(target), isHomeOnScreen: () => false, loadDelayMs: 0 });
  assertEqual([loadCalls, elements.line.hidden], [0, true], "何の日：起動の途中（init のすぐ後）ではデータを読まない");
  await firstLoad;
  assertEqual(loadCalls, 1, "何の日：最初の表示の後に1回だけ読む");
  assertEqual([elements.line.hidden, elements.when.textContent, elements.title.textContent, elements.more.textContent], [false, "6年前の今日", "テストの公演", "ほか1件"], "何の日：日本時間で出来事のある日は1行が出る（代表1件＋ほかN件）");
  await openOnThisDaySheet();
  const rows = [...elements.dialog.querySelectorAll(".otd-row")];
  assertEqual([elements.dialog.open, rows.length, elements.dialog.querySelector(".otd-close")?.getAttribute("aria-label"), Boolean(elements.dialog.querySelector(".otd-calendar-link"))], [true, 2, "閉じる", true], "何の日：シートに全部の出来事・［×］・カレンダーの今日の予定への入口");
  assertEqual([rows[0].tagName, rows[1].tagName, rows[1].textContent.includes("添え書き")], ["BUTTON", "DIV", true], "何の日：行き先のある出来事だけ押せる・添え書きも出る");
  rows[0].click();
  assertEqual([opened[0]?.liveId, elements.dialog.open], ["x", false], "何の日：出来事を押すとシートを閉じてその画面へ");
  await openOnThisDaySheet();
  elements.dialog.querySelector(".otd-day-button:last-child")?.click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assertEqual([elements.dialog.querySelector(".otd-title")?.textContent, Boolean(elements.dialog.querySelector(".otd-empty"))], ["2月17日はイコラブの何の日？", true], "何の日：［次の日］でほかの日も見られる（無い日は「まだありません」）");
  // ［次の日］を続けて押しても、中身が混ざらない（回ごとの番号。レビュー S2）
  const nextButton = () => elements.dialog.querySelector(".otd-datebar .otd-day-button:last-child");
  nextButton()?.click();
  nextButton()?.click();
  await new Promise((resolve) => setTimeout(resolve, 60));
  assertEqual([elements.dialog.querySelector(".otd-title")?.textContent, elements.dialog.querySelectorAll(".otd-head").length, elements.dialog.querySelectorAll(".otd-section").length], ["2月18日はイコラブの何の日？", 1, 2], "何の日：描き直しの途中で続けて押しても（押したのは表示中の 2/17 の［次の日］）、2/18 の中身だけが1組出る（v461：その日の欄＋過去の同じ日の2つ）");
  closeSheet();
  clock = new Date("2026-02-16T15:30:00Z"); // 日本時間 2/17：出来事が無い日
  refreshHomeOnThisDay();
  assertEqual(elements.line.hidden, true, "何の日：日付が変わって出来事が無い日になったら、ホームへ戻ったときに1行を隠す");
  box.remove();

  // ホームを見ている間に読み終えたときは、その場で出さない（次にホームを開いたときに出す。calendarHome の v442 M4 と同じ）
  const box2 = document.createElement("div");
  box2.innerHTML = `<button id="t2-otd-line" hidden><span id="t2-otd-when"></span><span id="t2-otd-title"></span><span id="t2-otd-more"></span></button><dialog id="t2-otd-dialog"></dialog>`;
  document.body.appendChild(box2);
  const el2 = { line: box2.querySelector("#t2-otd-line"), when: box2.querySelector("#t2-otd-when"), title: box2.querySelector("#t2-otd-title"), more: box2.querySelector("#t2-otd-more"), dialog: box2.querySelector("#t2-otd-dialog") };
  clock = new Date("2026-02-15T15:30:00Z"); // 日本時間 2/16（出来事がある日）
  let onScreen = true;
  await initHomeOnThisDay(el2, { now: () => clock, loadData: async () => stub, loadVideos: async () => null, isHomeOnScreen: () => onScreen, loadDelayMs: 0 });
  assertEqual([el2.line.hidden, hasPendingHomeOnThisDayForTest()], [true, true], "何の日：ホームを見ている間に読み終えたら、1行を出さずに待たせる（下のゲームの一覧を動かさない）");
  onScreen = false;
  refreshHomeOnThisDay({ trackShift: true });
  const shift = takeHomeOnThisDayLayoutShift();
  assertEqual([el2.line.hidden, el2.title.textContent, hasPendingHomeOnThisDayForTest()], [false, "テストの公演", false], "何の日：次にホームを開いたとき（戻る・開き直す）に待たせていた1行を出す");
  assertEqual(shift === null || (typeof shift.top === "number" && shift.delta > 0), true, "何の日：戻った瞬間に出た高さは、スクロールの位置の直しに渡す（{ top, delta }）");
  // 同じ日のうちは、見ている間に何度戻っても変えない（中身が同じなら何もしない）
  refreshHomeOnThisDay({ trackShift: true });
  assertEqual(takeHomeOnThisDayLayoutShift(), null, "何の日：変わらないときは高さの差を渡さない");
  box2.remove();
}

// ---- 【v461 otd10・本人の依頼 6】日付を選ぶ・年をまたぐ・うるう年・日本時間の切り替え・今と過去の区別 ----
function runV461DateTests() {
  // 本当の暦で動かす（年をまたぐ・2月29日はうるう年にだけ）
  assertEqual(
    [shiftOtdDate("2026-12-31", 1), shiftOtdDate("2027-01-01", -1), shiftOtdDate("2028-02-28", 1), shiftOtdDate("2028-02-29", 1), shiftOtdDate("2027-02-28", 1), shiftOtdDate("2027-03-01", -1), shiftOtdDate("2027-02-29", 1)],
    ["2027-01-01", "2026-12-31", "2028-02-29", "2028-03-01", "2027-03-01", "2027-02-28", null],
    "何の日 v461：前の日・次の日は本当の暦（12/31→来年1/1、うるう年だけ2/29、暦に無い日は動かさない）"
  );
  assertEqual(otdDateRange("2026-12-23"), { min: "2025-01-01", max: "2027-12-31" }, "何の日 v461：選べる範囲は去年の1月1日〜来年の12月31日");
  assertEqual([clampOtdDate("2024-12-31", "2026-12-23"), clampOtdDate("2028-01-01", "2026-12-23"), clampOtdDate("2027-02-29", "2026-12-23"), clampOtdDate("2026-09-06", "2026-12-23"), clampOtdDate("", "2026-12-23")], [null, null, null, "2026-09-06", null], "何の日 v461：範囲の外・暦に無い日・空の値は選べない");
  // 選んでいる日と今日の関係で、見出しを変える（今日でない日に「今日の予定」と書かない）
  const t = describeSelectedOtdDate("2026-12-23", "2026-12-23");
  const past = describeSelectedOtdDate("2026-09-06", "2026-12-23");
  const future = describeSelectedOtdDate("2027-01-19", "2026-12-23");
  const lastYear = describeSelectedOtdDate("2025-12-31", "2026-12-23");
  assertEqual([t.relation, t.sectionTitle], ["today", "今日の予定"], "何の日 v461：今日は「今日の予定」");
  assertEqual([past.relation, past.sectionTitle, future.relation, future.sectionTitle, lastYear.sectionTitle], ["past", "2026年9月6日（今年）の出来事", "future", "2027年1月19日（来年）の予定", "2025年12月31日（去年）の出来事"], "何の日 v461：前の日・次の日は「2026年9月6日（今年）の出来事」「2027年1月19日（来年）の予定」（今日とは言わない）");
  assertEqual([past.sectionTitle, future.sectionTitle, lastYear.sectionTitle].some((text) => text.includes("今日")), false, "何の日 v461：今日でない日の見出しに「今日」が入らない");
  // 日本時間の日付の切り替え（23:59→0:00）で、今日と範囲が変わる
  const before = jstDateParts(new Date("2026-12-31T14:59:59Z"));
  const after = jstDateParts(new Date("2026-12-31T15:00:00Z"));
  assertEqual([before.iso, after.iso, otdDateRange(before.iso).max, otdDateRange(after.iso).max], ["2026-12-31", "2027-01-01", "2027-12-31", "2028-12-31"], "何の日 v461：日本時間 12/31 23:59:59 はまだ大みそか、0:00 で来年（範囲も1年進む）");
  assertEqual([describeSelectedOtdDate("2026-12-31", before.iso).relation, describeSelectedOtdDate("2026-12-31", after.iso).relation], ["today", "past"], "何の日 v461：0:00 を過ぎると、さっきの「今日」は過去の日になる");
  // 札：予定のまま日が過ぎたものは「記録の確認待ち」（行われたとは言わない）
  assertEqual([pastHeadingOf(2026, 2026), pastHeadingOf(2027, 2026), pastHeadingOf(2025, 2026)], ["過去の同じ日", "過去の同じ日（2026年まで）", "2025年より前の同じ日"], "何の日 v461：過去の同じ日の見出しは、選んだ年に合わせる");
  assertEqual([statusBadgeOf(OTD_STATUS.PLANNED, "today"), statusBadgeOf(OTD_STATUS.PLANNED, "future"), statusBadgeOf(OTD_STATUS.PLANNED, "past"), statusBadgeOf(OTD_STATUS.DONE, "past"), statusBadgeOf(OTD_STATUS.CANCELLED, "future")], ["予定", "予定", "記録の確認待ち", null, "中止"], "何の日 v461：予定の札は今日・これからは「予定」、過ぎた日は「記録の確認待ち」");

  // 去年の日を選んだときは、その年より後（今年まで）の出来事を later に（どこにも出なくなるのを防ぐ）
  const index = buildOtdIndex([
    ev({ source: "songs", sourceId: "a", date: "2024-09-06", kind: OTD_KIND.RELEASE, title: "2024年の発売" }),
    ev({ source: "songs", sourceId: "b", date: "2025-09-06", kind: OTD_KIND.RELEASE, title: "2025年の発売" }),
    ev({ source: "songs", sourceId: "c", date: "2026-09-06", kind: OTD_KIND.RELEASE, title: "2026年の発売" }),
    ev({ source: "liveHistory", sourceId: "d", date: "2027-09-06", kind: OTD_KIND.HELD, title: "来年の公演", status: OTD_STATUS.PLANNED }),
  ]);
  const lastYearView = eventsOnDayFromIndex(index, 9, 6, { year: 2025, todayMd: "12-23", todayYear: 2026 });
  assertEqual([lastYearView.past.map((e) => e.title), lastYearView.today.map((e) => e.title), lastYearView.later.map((e) => [e.title, e.yearsAgoLabel])], [["2024年の発売"], ["2025年の発売"], [["2026年の発売", "1年後の9月6日"]]], "何の日 v461：去年の9月6日を選ぶと、前（2024）・その年（2025）・後（2026）に分けて全部出る（来年の予定は出さない）");
  const nextYearView = eventsOnDayFromIndex(index, 9, 6, { year: 2027, todayMd: "12-23", todayYear: 2026 });
  assertEqual([nextYearView.past.map((e) => e.title), nextYearView.today.map((e) => [e.title, e.status]), nextYearView.later.length], [["2026年の発売", "2025年の発売", "2024年の発売"], [["来年の公演", "planned"]], 0], "何の日 v461：来年の9月6日は、今年までが過去・来年の予定は札つき");
  const thisYearView = eventsOnDayFromIndex(index, 9, 6, { year: 2026, todayMd: "12-23", todayYear: 2026 });
  assertEqual([thisYearView.later.length, thisYearView.today.map((e) => e.title)], [0, ["2026年の発売"]], "何の日 v461：今年の日は later が空（今年の出来事はその日の欄）");

  // うるう年：2028年は2月29日がある日として選べ、2027年の2月28日には2月29日の出来事を「2月29日」として出す
  const leapIndex = buildOtdIndex([ev({ source: "songs", sourceId: "l", date: "2024-02-29", kind: OTD_KIND.RELEASE, title: "うるう日の発売" })]);
  const leap2028 = eventsOnDayFromIndex(leapIndex, 2, 29, { year: 2028, todayMd: "12-23", todayYear: 2026 });
  const feb28of2027 = eventsOnDayFromIndex(leapIndex, 2, 28, { year: 2027, todayMd: "12-23", todayYear: 2026 });
  const feb28of2028 = eventsOnDayFromIndex(leapIndex, 2, 28, { year: 2028, todayMd: "12-23", todayYear: 2026 });
  assertEqual([leap2028.past.map((e) => e.yearsAgoLabel), feb28of2027.past.map((e) => e.yearsAgoLabel), feb28of2028.past.length], [["4年前の2月29日"], ["3年前の2月29日"], 0], "何の日 v461：2028/2/29 は「4年前の2月29日」、平年の 2027/2/28 には「3年前の2月29日」、うるう年の 2/28 には出さない");
}

// 【v461 otd10】シートの中身（データは差し替え）：選んでいる日の欄の言い方・札
function runV461SheetModelTests() {
  const stub = {
    eventsOnDay: (month, day, { year }) => ({
      month,
      day,
      year,
      today: month === 1 && day === 19 ? [{ date: `${year}-01-19`, year, kind: "held", kindLabel: "開催日", detail: null, title: "東京ドーム公演（開催予定）", status: year >= 2027 ? "planned" : "planned", target: null, refs: { songIds: [], liveIds: [] } }] : [],
      past: [],
      later: [],
    }),
  };
  const now = new Date("2026-12-23T03:00:00Z");
  const future = sheetModelOf(stub, "2027-01-19", now);
  assertEqual([future.info.sectionTitle, future.dayRows[0]?.yearsAgoLabel, future.dayRows[0]?.title, future.dayRows[0]?.badge], ["2027年1月19日（来年）の予定", "来年の1月19日", "東京ドーム公演の開催日", "予定"], "何の日 v461：来年の日は「来年の1月19日」「…の開催日」「予定」（今日・行われたとは言わない）");
  const lateNow = new Date("2027-02-01T03:00:00Z"); // 公演の日を過ぎても、行われた記録がまだ無い
  const passed = sheetModelOf(stub, "2027-01-19", lateNow);
  assertEqual([passed.info.sectionTitle, passed.dayRows[0]?.yearsAgoLabel, passed.dayRows[0]?.badge, passed.dayRows[0]?.title], ["2027年1月19日（今年）の出来事", "今年の1月19日", "記録の確認待ち", "東京ドーム公演の開催日"], "何の日 v461：日を過ぎても記録が無ければ「記録の確認待ち」（開催された、とは書かない）");
}

// 【v461 otd10】MV 再生の節目（公式の発表の日）・初出演・フェス・関係する入口（本物のデータ）
function runV461DataTests() {
  const now = new Date("2026-12-23T03:00:00Z");
  const index = getOtdIndex(jstDateParts(now).iso);
  const milestones = index.events.filter((event) => event.sources.includes("mvMilestones"));
  const knownSongs = new Set(SONGS.map((song) => song.id));
  const expected = MV_MILESTONES.filter((entry) => knownSongs.has(entry.songId));
  assertEqual(milestones.length, expected.length, "何の日 v461：MV メモリアルの節目は全部、1件ずつ何の日に入る（重なり・取りこぼし無し）");
  assertEqual(milestones.every((event) => event.kind === OTD_KIND.ANNOUNCE && event.kindLabel === "発表日" && /公式の発表/.test(event.title) && /公式が発表した日/.test(event.note ?? "")), true, "何の日 v461：節目は「発表日」（達成した日ではない）と分かる題と添え書き");
  assertEqual(expected.every((entry) => milestones.some((event) => event.date === entry.announcedOn && event.refs.songIds.includes(entry.songId))), true, "何の日 v461：節目の日付は announcedOn（公式が発表した日）");
  // 達成した日の項目が今後できても、日付には使わない（発表日と達成日を混ぜない）
  const synthetic = buildMvMilestoneEvents([{ songId: SONGS[0].id, videoId: "x", kind: "mv", views: 1_000_000, announcedOn: "2025-05-02", achievedOn: "2025-04-28" }], SONGS, "2026-12-23");
  assertEqual([synthetic.length, synthetic[0]?.date, synthetic[0]?.title.includes("100万回"), synthetic[0]?.note], [1, "2025-05-02", true, "公式が発表した日です。公式に書かれた達成の日は2025年4月28日。"], "何の日 v461：achievedOn があっても、何の日の日付は発表日（announcedOn）。達成の日は添え書きだけ");
  const noted = buildMvMilestoneEvents([{ songId: SONGS[0].id, videoId: "y", kind: "mv", views: 5_000_000, announcedOn: "2025-06-01", note: "別のお知らせの中の記載です。" }], SONGS, "2026-12-23");
  assertEqual(noted[0]?.note, "公式が発表した日です。再生回数が届いた日時とは違うことがあります。別のお知らせの中の記載です。", "何の日 v461：発表の文の注意（note）も添える");
  const jan7 = eventsOnDay(1, 7, { now });
  const tokubechu = jan7.today.find((event) => event.sources.includes("mvMilestones"));
  assertEqual([tokubechu?.yearsAgoLabel, tokubechu?.status, tokubechu?.target?.action?.type, tokubechu?.target?.action?.songId], ["今年の1月7日", OTD_STATUS.DONE, "officialVideos", "tokubechu-shite"], "何の日 v461：今年1/7 の節目の発表は「今年の1月7日」・押すと MV・公式動画図鑑のその曲");
  assertEqual(eventsOnDay(1, 7, { now: new Date("2027-01-07T03:00:00Z") }).past.some((event) => event.sources.includes("mvMilestones") && event.yearsAgoLabel === "1年前の今日"), true, "何の日 v461：2027/1/7 には「1年前の今日」の節目の発表として出る");
  assertEqual([parseViewsFromTitle("「絶対アイドル辞めないで」MVが1,000万回再生を突破"), parseViewsFromTitle("1億回"), parseViewsFromTitle("再生回数"), formatOtdViews(30_000_000), formatOtdViews(100_000_000)], [10_000_000, 100_000_000, null, "3,000万回", "1億回"], "何の日 v461：題の節目の数を読む・数の言い方は図鑑と同じ");
  // 初出演（確認済みだけ）は、＝LOVEの歩みの同じ日の出来事と1件にまとまる
  const mste = index.events.filter((event) => event.date === "2021-09-17" && event.kind === OTD_KIND.BROADCAST);
  assertEqual([mste.length, mste[0]?.sources.includes("anniversary"), mste[0]?.sources.includes("tvMilestones")], [1, true, true], "何の日 v461：Mステ初出演は、周年ヒストリーと番組の記録が1件にまとまる");
  assertEqual(index.events.some((event) => event.sources.includes("tvMilestones") && event.date === "2021-12-31"), false, "何の日 v461：初出演が「準確認」のもの（CDTV 年越し）は入れない");
  // フェス・ライブ履歴に無い公演：行き先はその公演のセトリ（実在する）
  const performanceIds = new Set(SETLIST_PERFORMANCES.map((performance) => performance.id));
  const setlistEvents = index.events.filter((event) => event.sources.includes("setlists"));
  assertEqual(setlistEvents.length > 0 && setlistEvents.every((event) => event.target?.view === "setlistDetail" && performanceIds.has(event.target.performanceId)), true, "何の日 v461：フェスの出演はセトリの画面へ（公演の ID が実在）");
  assertEqual(new Set(setlistEvents.map((event) => `${event.date}|${event.title}`)).size, setlistEvents.length, "何の日 v461：同じ日の1部・2部は1件");
  // 関係する曲・ライブの id は本物
  const liveIds = new Set(LIVE_EVENTS.map((live) => live.id));
  assertEqual(index.events.every((event) => event.refs.songIds.every((id) => knownSongs.has(id)) && event.refs.liveIds.every((id) => liveIds.has(id))), true, "何の日 v461：関係する曲・ライブの id はどれも実在する");
  const coverage = onThisDayCoverage(now);
  assertEqual(coverage.daysWithEvents > 134 && coverage.bySource.mvMilestones > 0 && coverage.bySource.tvMilestones > 0 && coverage.bySource.setlists > 0, true, `何の日 v461：出来事のある日が増えた（v460 の 134日 → ${coverage.daysWithEvents}日）`);

  // 小さな入口：あるものだけ・3つまで・行き先と同じものは出さない
  const videos = { officialVideosForSong: (id) => (id === "s1" ? [{}] : []), officialVideosForLive: (id) => (id === "l1" ? [{}] : []) };
  const mvRow = { target: { kind: "song", songId: "s1" }, refs: { songIds: ["s1"], liveIds: [] } };
  const liveRow = { target: { kind: "liveHub", view: "history", liveId: "l1" }, refs: { songIds: [], liveIds: ["l1"] } };
  const milestoneRow = { target: { kind: "feature", action: { type: "officialVideos", songId: "s1" } }, refs: { songIds: ["s1"], liveIds: [] } };
  const annRow = { target: { kind: "anniversary" }, refs: { songIds: ["s1"], liveIds: ["l1"] } };
  assertEqual(relatedLinksOf(mvRow, videos).map((link) => link.key), ["videos"], "何の日 v461：MV の公開日 → 公式動画（曲は行き先と同じなので出さない）");
  assertEqual(relatedLinksOf(liveRow, videos).map((link) => [link.key, link.target.action?.tab ?? null]), [["liveVideos", "shows"]], "何の日 v461：ライブ → 公式映像（公演の映像）");
  assertEqual(relatedLinksOf(milestoneRow, videos).map((link) => link.key), ["song"], "何の日 v461：節目（図鑑が行き先）→ 曲だけ");
  assertEqual(relatedLinksOf(annRow, videos).map((link) => link.key), ["song", "videos", "live"], "何の日 v461：入口は3つまで");
  assertEqual(relatedLinksOf(mvRow, null).map((link) => link.key), [], "何の日 v461：図鑑のデータが読めないときは公式動画の入口を出さない");
  // 全体検索から、出来事の無い日でも開ける
  const feature = APP_SEARCH_FEATURES.find((item) => item.id === "feature-on-this-day");
  assertEqual([feature?.action?.selector, feature?.aliases.includes("何の日")], ["#home-otd-line", true], "何の日 v461：全体検索の「何の日」から、ホームの1行と同じシートを開ける");
}

// 【v461 otd10】シートの操作（日付を選ぶ・年をまたぐ・今日に戻る・範囲の端）と、カレンダーの入口
async function runV461SheetTests() {
  const box = document.createElement("div");
  box.innerHTML = `<button id="t3-otd-line" hidden><span id="t3-otd-when"></span><span id="t3-otd-title"></span><span id="t3-otd-more"></span></button><dialog id="t3-otd-dialog"></dialog>`;
  document.body.appendChild(box);
  const elements = { line: box.querySelector("#t3-otd-line"), when: box.querySelector("#t3-otd-when"), title: box.querySelector("#t3-otd-title"), more: box.querySelector("#t3-otd-more"), dialog: box.querySelector("#t3-otd-dialog") };
  const calls = [];
  const stub = {
    eventsOnDay: (month, day, { year }) => {
      calls.push([month, day, year]);
      const past = month === 1 && day === 1 ? [{ date: "2020-01-01", year: 2020, kind: "release", kindLabel: "発売日", detail: null, title: "元日の発売", status: "done", target: { kind: "song", songId: "s1" }, refs: { songIds: ["s1"], liveIds: [] }, yearsAgo: year - 2020, yearsAgoLabel: `${year - 2020}年前の1月1日`, note: null }] : [];
      return { month, day, year, today: [], past, later: [], representative: past[0] ?? null };
    },
  };
  let clock = new Date("2026-12-31T14:59:00Z"); // 日本時間 12/31 23:59
  const opened = [];
  await initHomeOnThisDay(elements, { now: () => clock, loadData: async () => stub, loadVideos: async () => ({ officialVideosForSong: () => [{}], officialVideosForLive: () => [] }), onOpenTarget: (target) => opened.push(target), isHomeOnScreen: () => false, loadDelayMs: 0 });
  const wait = () => new Promise((resolve) => setTimeout(resolve, 30));
  const q = (selector) => elements.dialog.querySelector(selector);
  await openOnThisDaySheet();
  assertEqual([q(".otd-title")?.textContent, q(".otd-section--day .otd-section-title")?.textContent, Boolean(q(".otd-back-today")), q(".otd-pick-input")?.value, q(".otd-pick-input")?.min, q(".otd-pick-input")?.max], ["今日はイコラブの何の日？", "今日の予定", false, "2026-12-31", "2025-01-01", "2027-12-31"], "何の日 v461：日本時間 23:59 の大みそかは今日＝12/31（日付の欄・範囲）");
  q('[data-nav="next"]').click();
  await wait();
  const dialogText = () => elements.dialog.textContent;
  assertEqual([q(".otd-title")?.textContent, q(".otd-date")?.textContent, q(".otd-section--day .otd-section-title")?.textContent, Boolean(q(".otd-back-today")), calls.at(-1)], ["1月1日はイコラブの何の日？", "2027年1月1日（来年）", "2027年1月1日（来年）の予定", true, [1, 1, 2027]], "何の日 v461：12/31 の［次の日］は来年の1月1日（年をまたぐ）");
  assertEqual([dialogText().includes("今日の予定"), q(".otd-list .otd-row-ago")?.textContent], [false, "7年前の1月1日"], "何の日 v461：今日でない日には「今日の予定」が出ない・N年前は選んだ年から数える");
  assertEqual([...elements.dialog.querySelectorAll(".otd-row-link")].map((chip) => chip.dataset.link), ["videos"], "何の日 v461：過去の出来事の下に公式動画への入口");
  q(".otd-row-link").click();
  assertEqual([opened.at(-1)?.action?.type, opened.at(-1)?.action?.songId, elements.dialog.open], ["officialVideos", "s1", false], "何の日 v461：入口を押すとシートを閉じて MV・公式動画図鑑のその曲へ");
  await openOnThisDaySheet({ date: "2027-01-01" });
  q('[data-nav="prev"]').click();
  await wait();
  assertEqual([q(".otd-title")?.textContent, q(".otd-section--day .otd-section-title")?.textContent], ["今日はイコラブの何の日？", "今日の予定"], "何の日 v461：1/1 の［前の日］で大みそか（今日）へ戻る");
  // 日付を選ぶ
  const input = q(".otd-pick-input");
  input.value = "2026-09-06";
  input.dispatchEvent(new Event("change"));
  await wait();
  assertEqual([q(".otd-title")?.textContent, q(".otd-section--day .otd-section-title")?.textContent, calls.at(-1)], ["9月6日はイコラブの何の日？", "2026年9月6日（今年）の出来事", [9, 6, 2026]], "何の日 v461：日付の欄で選んだ日を開く（今年の過ぎた日は「出来事」）");
  const back = q(".otd-back-today");
  back.click();
  await wait();
  assertEqual([q(".otd-title")?.textContent, Boolean(q(".otd-back-today"))], ["今日はイコラブの何の日？", false], "何の日 v461：［今日に戻る］で今日へ（今日では出さない）");
  const input2 = q(".otd-pick-input");
  input2.value = "2030-01-01";
  input2.dispatchEvent(new Event("change"));
  await wait();
  assertEqual([q(".otd-title")?.textContent, q(".otd-pick-input")?.value], ["今日はイコラブの何の日？", "2026-12-31"], "何の日 v461：範囲の外の日は選べない（元の日のまま）");
  // 範囲の端では押せない
  await openOnThisDaySheet({ date: "2027-12-31" });
  assertEqual([q('[data-nav="next"]').disabled, q('[data-nav="prev"]').disabled], [true, false], "何の日 v461：来年の12月31日では［次の日］を押せない");
  await openOnThisDaySheet({ date: "2025-01-01" });
  assertEqual([q('[data-nav="prev"]').disabled, q(".otd-section--past .otd-section-title")?.textContent], [true, "2025年より前の同じ日"], "何の日 v461：去年の1月1日では［前の日］を押せない・見出しは「2025年より前の同じ日」");
  // 日本時間 0:00 を過ぎてから開き直すと、今日は来年の1月1日
  closeSheet();
  clock = new Date("2026-12-31T15:00:00Z");
  await openOnThisDaySheet();
  assertEqual([q(".otd-title")?.textContent, q(".otd-date")?.textContent, q(".otd-pick-input")?.max], ["今日はイコラブの何の日？", "2027年1月1日（今日・日本時間）", "2028-12-31"], "何の日 v461：0:00 を過ぎると今日は 2027/1/1（範囲も進む）");
  // うるう年：2028/2/28 の［次の日］は 2/29、2027/2/28 の［次の日］は 3/1
  clock = new Date("2028-02-28T03:00:00Z");
  await openOnThisDaySheet();
  q('[data-nav="next"]').click();
  await wait();
  assertEqual(q(".otd-title")?.textContent, "2月29日はイコラブの何の日？", "何の日 v461：うるう年の 2/28 の次は 2/29");
  await openOnThisDaySheet({ date: "2027-02-28" });
  q('[data-nav="next"]').click();
  await wait();
  assertEqual(q(".otd-title")?.textContent, "3月1日はイコラブの何の日？", "何の日 v461：平年の 2/28 の次は 3/1");
  // v460 の形（month・day だけ）でも開ける
  clock = new Date("2026-12-23T03:00:00Z");
  await openOnThisDaySheet({ month: 9, day: 6 });
  assertEqual(q(".otd-date")?.textContent, "2026年9月6日（今年）", "何の日 v461：月日だけで開くと今年のその日");
  closeSheet();
  box.remove();

  // カレンダーの画面の小さな入口（出来事の無い日でも、ここから別の日を調べられる）
  const calBox = document.createElement("div");
  document.body.appendChild(calBox);
  const asked = [];
  resetCalendarScreenStateForTest?.();
  initCalendarScreen({ container: calBox }, { now: () => new Date("2026-12-23T03:00:00Z"), openOnThisDay: (date) => asked.push(date) });
  renderCalendar();
  // 【v470】入口は、一番下の小さなボタンから、上の小さなカード（.cal-otd-card）へ移した（tests/calendarV470.test.js）。押すと今日の日付でシートを開くのは同じ
  const calLink = calBox.querySelector(".cal-otd-card");
  calLink?.click();
  assertEqual([calLink?.querySelector(".cal-otd-card-label")?.textContent, asked], ["今日はイコラブの何の日？", ["2026-12-23"]], "何の日 v461（v470 で上のカードへ）：カレンダーの画面に入口（今日の日付でシートを開く）");
  initCalendarScreen({ container: calBox }, { now: () => new Date("2026-12-23T03:00:00Z") });
  renderCalendar();
  assertEqual([calBox.querySelector(".cal-otd-link"), calBox.querySelector(".cal-otd-card")], [null, null], "何の日 v461：開く関数を渡さないときは入口を出さない");
  resetCalendarScreenStateForTest?.();
  calBox.remove();
  const html = await fetchText("./tests.html");
  assertEqual(html.includes("appNewsReturning.test.js"), true, "何の日 v461：久しぶりの人のテストを tests.html に登録");
}

// 【v466 mvx13】MV 公開記念日（本人の依頼 2026-12-25b【2】B）：MV の公開日の出来事に動画の ID を持たせ、シートでサムネイルつきの図鑑への入口。
// サムネイルは YouTube の機能に同意済みのときだけ読む（同意の前は画像の要素を作らない＝通信しない）
function runV466MvDataTests() {
  // 動画の ID：台帳の URL から読む（watch?v=・youtu.be/）。読めなければ null
  assertEqual([ledgerVideoId("https://www.youtube.com/watch?v=xOAaBsPaPpY"), ledgerVideoId("https://youtu.be/xOAaBsPaPpY?t=1"), ledgerVideoId(null), ledgerVideoId("https://example.com/")], ["xOAaBsPaPpY", "xOAaBsPaPpY", null, null], "何の日 v466：台帳の URL から動画の ID");
  const songs = [{ id: "s1", title: "曲1" }, { id: "s2", title: "曲2" }];
  const ledger = [
    { songId: "s1", mv: "official", videoUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedAt: "2020-03-04" },
    { songId: "s2", mv: "official", videoUrl: "https://www.youtube.com/watch?v=BBBBBBBBBBB", publishedAt: null }, // 公開日が無い：出来事にしない（推測しない）
    { songId: "s2", mv: "unknown", videoUrl: null, publishedAt: "2021-01-01" }, // 公式 MV ではない
  ];
  const events = buildMvEvents(ledger, songs, "2026-12-26").filter(Boolean);
  assertEqual(events.map((event) => [event.refs.songIds[0], event.date, event.videoId, event.kind]), [["s1", "2020-03-04", "AAAAAAAAAAA", OTD_KIND.PUBLISH]], "何の日 v466：MV の公開日は台帳の日だけ・その MV の動画 ID を持つ（公開日の無い MV・公式でないものは出さない）");
  // 本物のデータ：MV の公開日の出来事の動画 ID は、どれも台帳の動画（＝曲の公式 MV）。ほかの出来事は動画 ID を持たない
  const index = getOtdIndex(jstDateParts().iso);
  const mvEvents = index.events.filter((event) => event.sources.includes("mvLedger"));
  const ledgerIds = new Map(SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official").map((entry) => [entry.songId, ledgerVideoId(entry.videoUrl)]));
  assertEqual(mvEvents.length > 0 && mvEvents.every((event) => event.videoId && event.videoId === ledgerIds.get(event.refs.songIds[0])), true, `何の日 v466：MV の公開日 ${mvEvents.length}件に、その曲の MV の動画 ID`);
  assertEqual(index.events.filter((event) => !event.sources.includes("mvLedger")).every((event) => event.videoId === null), true, "何の日 v466：MV の公開日でない出来事は動画 ID を持たない");
  // 入口：動画 ID のある出来事（MV の公開日）は、図鑑のその MV へ直接。無い出来事は今までどおり「公式動画」
  const videos = { officialVideosForSong: (id) => (id === "s1" ? [{}] : []), officialVideosForLive: () => [] };
  const mvRow = { target: { kind: "song", songId: "s1" }, refs: { songIds: ["s1"], liveIds: [] }, videoId: "AAAAAAAAAAA" };
  const links = relatedLinksOf(mvRow, videos);
  assertEqual(links.map((link) => [link.key, link.videoId, link.target.action?.type, link.target.action?.songId, link.target.action?.focusVideoId]), [["mv", "AAAAAAAAAAA", "officialVideos", "s1", "AAAAAAAAAAA"]], "何の日 v466：MV の公開日 → 図鑑のその曲のその MV（focusVideoId）");
  assertEqual(relatedLinksOf(mvRow, null).length, 0, "何の日 v466：図鑑のデータが読めないときは MV の入口を出さない（今までどおり）");
}

async function runV466MvSheetTests() {
  // 押す所の高さは本番の見た目（index.html が読む css/onThisDay.css）で測る。テストのページは style.css だけなので、ここで読み、終わったら外す
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "./css/onThisDay.css";
  const styleLoaded = new Promise((resolve) => {
    style.addEventListener("load", resolve, { once: true });
    style.addEventListener("error", resolve, { once: true });
  });
  document.head.append(style);
  await styleLoaded;
  const box = document.createElement("div");
  box.innerHTML = `<button id="t4-otd-line" hidden><span id="t4-otd-when"></span><span id="t4-otd-title"></span><span id="t4-otd-more"></span></button><dialog id="t4-otd-dialog"></dialog>`;
  document.body.appendChild(box);
  const elements = { line: box.querySelector("#t4-otd-line"), when: box.querySelector("#t4-otd-when"), title: box.querySelector("#t4-otd-title"), more: box.querySelector("#t4-otd-more"), dialog: box.querySelector("#t4-otd-dialog") };
  const mvEvent = { date: "2019-12-26", year: 2019, kind: "publish", kindLabel: "公開日", detail: "MV", title: "「曲1」の MV 公開", status: "done", target: { kind: "song", songId: "s1" }, refs: { songIds: ["s1"], liveIds: [] }, videoId: "AAAAAAAAAAA", yearsAgo: 7, yearsAgoLabel: "7年前の今日", note: null };
  const stub = { eventsOnDay: (month, day, { year }) => ({ month, day, year, today: [], past: [mvEvent], later: [], representative: mvEvent }) };
  const clock = new Date("2026-12-26T03:00:00Z");
  let consent = false;
  const thumbs = [];
  const opened = [];
  await initHomeOnThisDay(elements, {
    now: () => clock,
    loadData: async () => stub,
    loadVideos: async () => ({ officialVideosForSong: () => [{}], officialVideosForLive: () => [] }),
    hasYoutubeConsent: async () => consent,
    thumbnailUrl: (id) => {
      thumbs.push(id);
      return `./__no_such_dir__/${id}.jpg`; // 外へは通信しない
    },
    onOpenTarget: (target) => opened.push(target),
    isHomeOnScreen: () => false,
    loadDelayMs: 0,
  });
  const q = (selector) => elements.dialog.querySelector(selector);
  // 同意の前：入口はあるが、画像の要素を作らない（YouTube へ通信しない）。「MV」と曲名の札
  await openOnThisDaySheet();
  const mvButton = q(".otd-row-mv");
  assertEqual([Boolean(mvButton), mvButton?.querySelector("img"), thumbs.length, mvButton?.querySelector(".otd-mv-thumb")?.classList.contains("is-noconsent"), mvButton?.querySelector(".otd-mv-thumb-fallback")?.textContent], [true, null, 0, true, "MV曲1"], "何の日 v466：同意の前は MV のサムネイルを読まない（札だけ）");
  assertEqual([mvButton?.textContent.includes("公式動画図鑑で MV を見る ›"), [...elements.dialog.querySelectorAll(".otd-row-link")].map((chip) => chip.dataset.link)], [true, []], "何の日 v466：MV の公開日の下は［公式動画図鑑で MV を見る ›］（「公式動画」の小さな入口と2つ並べない）");
  assertEqual(mvButton.getBoundingClientRect().height >= 44, true, "何の日 v466：MV の入口は押せる高さ（44px 以上）");
  mvButton.click();
  assertEqual([opened.at(-1)?.action?.type, opened.at(-1)?.action?.songId, opened.at(-1)?.action?.focusVideoId, elements.dialog.open], ["officialVideos", "s1", "AAAAAAAAAAA", false], "何の日 v466：押すとシートを閉じて、図鑑のその曲のその MV へ");
  assertEqual([elements.dialog.querySelectorAll("iframe, video, audio").length], [0], "何の日 v466：シートでは動画・音を読まない（勝手に再生しない）");
  // 同意のあと：サムネイルを lazy で読む
  consent = true;
  await openOnThisDaySheet();
  const img = q(".otd-row-mv img");
  assertEqual([Boolean(img), img?.getAttribute("loading"), img?.getAttribute("src"), img?.dataset.videoId, thumbs], [true, "lazy", "./__no_such_dir__/AAAAAAAAAAA.jpg", "AAAAAAAAAAA", ["AAAAAAAAAAA"]], "何の日 v466：同意のあとは MV のサムネイル（その MV の画像・lazy）");
  closeSheet();
  box.remove();
  style.remove();
}

export async function runOnThisDayTests() {
  runJstTests();
  runDateRuleTests();
  runLeapDayTests();
  runDedupeTests();
  runStatusTests();
  runTodayHomeTests();
  runRealDataTests();
  await runHomeTests();
  runV461DateTests();
  runV461SheetModelTests();
  runV461DataTests();
  await runV461SheetTests();
  runV466MvDataTests();
  await runV466MvSheetTests();
}
