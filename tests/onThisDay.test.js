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
} from "../js/onThisDay.js";
import { collectOtdEvents, eventsOnDay, getOtdIndex, onThisDayCoverage, parseWorkName, classifyAnniversaryEvent } from "../js/onThisDayData.js";
import { describeHomeOnThisDay, initHomeOnThisDay, openOnThisDaySheet, closeSheet, refreshHomeOnThisDay, hasPendingHomeOnThisDayForTest, takeHomeOnThisDayLayoutShift } from "../js/onThisDayHome.js";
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
  // 2026-12-23：スタジアムの映像作品の発売日は「今日の予定」（発売済みの印が無いので過去にも実績にもしない）
  const dec23 = eventsOnDay(12, 23, { now });
  const video = dec23.today.find((event) => event.sources.includes("liveVideo"));
  assertEqual([video?.kindLabel, video?.status, video?.target?.liveId], ["発売日", "planned", "live-stadium-beyond-kyun"], "何の日：12/23 はライブの映像作品の発売日（今日の予定・ライブの記録へ）");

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
    if (t.kind === "liveHub") return !liveIds.has(t.liveId);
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
  const firstLoad = initHomeOnThisDay(elements, { now: () => clock, loadData, onOpenTarget: (target) => opened.push(target), isHomeOnScreen: () => false, loadDelayMs: 0 });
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
  assertEqual([elements.dialog.querySelector(".otd-title")?.textContent, elements.dialog.querySelectorAll(".otd-head").length, elements.dialog.querySelectorAll(".otd-section").length], ["2月18日はイコラブの何の日？", 1, 1], "何の日：描き直しの途中で続けて押しても（押したのは表示中の 2/17 の［次の日］）、2/18 の中身だけが1組出る");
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
  await initHomeOnThisDay(el2, { now: () => clock, loadData: async () => stub, isHomeOnScreen: () => onScreen, loadDelayMs: 0 });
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

export async function runOnThisDayTests() {
  runJstTests();
  runDateRuleTests();
  runLeapDayTests();
  runDedupeTests();
  runStatusTests();
  runTodayHomeTests();
  runRealDataTests();
  await runHomeTests();
}
