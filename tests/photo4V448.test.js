// 【2026-12-14 v448 photo4】
// 1. 同じ公演の id（liveId）で、別の日・同じ日の別の部（昼・夜、1部・2部）の写真が混ざらないか：ライブ履歴・セトリの全部の公演で点検
// 2. ライブの思い出ページは写真が主役（最初に 公演名・日付と枚数・［再生］、ほかは［セトリ・感想など］の中）
// 3. 深夜（0時〜5時前）の写真：勝手に前の日の公演に付けない・前の日の公演を候補に出す・撮影日時を変えない
// 4. 動画の書き出しの判定：アプリの版だけでは確かめ直さない・条件が変わったら・実際の書き出しに失敗したら確かめ直す
// 写真・動画はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。保存はメモリーの中の試験用の入れ物だけ。
import { assertEqual } from "./test-utils.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import {
  liveCandidatesForDay,
  workLiveTitle,
  liveFieldsFor,
  workInLiveFocus,
  liveLinkTargets,
  setlistFor,
  splitLivePart,
  differentLivePart,
  eventForShow,
  unverifiedShowsForDay,
  livePartsOnDay,
  memoryDay,
  memoryGroups,
  groupsNeedingLive,
  isLateNightTaken,
  isLateNightWork,
  previousDay,
  lateNightCandidates,
  LATE_NIGHT_END_HOUR,
} from "../js/photoMemories.js";
import { allLiveChoices, unlinkFields, lateNightTargets, openLivePicker, closeLivePicker } from "../js/photoLivePicker.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { renderMemoryHead } from "../js/photoMemoryPage.js";
import { liveSuggestCard } from "../js/photoStudioHome.js";
import * as memoriesModule from "../js/photoMemories.js";
import {
  ensureMovieChecks,
  readMovieCheck,
  noteMovieExportFailure,
  changedEnvParts,
  checkStatusText,
  movieCheckStamp,
  PHOTO_MOVIE_CHECK_KEY,
  MOVIE_CHECK_FORMAT,
  RECHECK_ENV_KEYS,
} from "../js/movieCapability.js";
import { buildMovieAuto } from "../js/photoStudioMovieExport.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jpeg = (n = 0) => new Blob([new Uint8Array([0xff, 0xd8, n, n + 1, 0xff, 0xd9])], { type: "image/jpeg" });
const DATA = { performances: SETLIST_PERFORMANCES, unverified: UNVERIFIED_SETLIST_PERFORMANCES, events: LIVE_EVENTS, calendar: null };

// ライブ履歴・セトリに出てくる全部の日付
function allLiveDays() {
  const days = new Set();
  for (const event of LIVE_EVENTS) {
    for (const venue of event.venues ?? []) if (venue?.date) days.add(venue.date);
    days.add(event.startDate);
    days.add(event.endDate);
  }
  for (const perf of [...SETLIST_PERFORMANCES, ...UNVERIFIED_SETLIST_PERFORMANCES, ...(MEMBER_SOLO_SETLISTS ?? [])]) if (perf?.date) days.add(perf.date);
  return [...days].filter(Boolean).sort();
}
// その候補を付けた作品（計算だけの試験用）
const workFor = (candidate, n, time = "19:00") => ({ workId: `w-${candidate.date}-${n}`, kind: "plain", takenAt: `${candidate.date}T${time}`, ...liveFieldsFor(candidate) });

// ---- 1. 混ざりの点検（データ全体） ----
function runAuditTests() {
  console.log("--- v448 photo4：同じ公演の id で、別の日・別の部の写真が混ざらないか（ライブ履歴・セトリの全部） ---");
  const days = allLiveDays();
  const all = days.flatMap((day) => liveCandidatesForDay(day, DATA));
  // 複数日の公演（同じ liveId で日付が2つ以上）
  const byLive = new Map();
  for (const candidate of all) if (candidate.liveId) byLive.set(candidate.liveId, [...(byLive.get(candidate.liveId) ?? []), candidate]);
  const multiDay = [...byLive.entries()].filter(([, list]) => new Set(list.map((item) => item.date)).size > 1);
  assertEqual(multiDay.length >= 10, true, `複数日の公演が点検に入っている（${multiDay.length}公演）`);
  let mixedDays = 0;
  let mixedLinks = 0;
  for (const [, list] of multiDay) {
    const works = list.map((candidate, index) => workFor(candidate, index));
    for (const candidate of list) {
      const focus = { type: "live", id: candidate.liveId, title: workLiveTitle(candidate), date: candidate.date };
      const shown = works.filter((work) => workInLiveFocus(work, focus));
      if (shown.some((work) => memoryDay(work) !== candidate.date)) mixedDays += 1;
      const targets = liveLinkTargets(works, { day: candidate.date, current: { liveId: candidate.liveId, title: workLiveTitle(candidate) } });
      if (targets.ids.some((id) => !id.startsWith(`w-${candidate.date}-`))) mixedLinks += 1;
    }
  }
  assertEqual([mixedDays, mixedLinks], [0, 0], "複数日の公演：どの日のページにも別の日の写真が入らない・付け替え／外すのもその日だけ（v447 の直しが全部の複数日の公演に効く）");

  // 同じ日に2つ以上の部（昼・夜、1部・2部）
  const sameDay = days.map((day) => liveCandidatesForDay(day, DATA).filter((item) => item.sameDay)).filter((list) => list.length > 1);
  const sameDayDates = sameDay.map((list) => list[0].date);
  assertEqual(sameDayDates, ["2023-08-05", "2024-02-03", "2024-03-02", "2024-03-23", "2024-05-22", "2025-02-02", "2025-03-08", "2025-04-12"], "同じ日に2つの部がある日（夏祭りの1部・2部、アリーナツアー2024・2025 の昼・夜、＝LOVE×LIVE 5/22 の昼・夜）が全部候補で分かれる");
  let partMix = 0;
  let partLinkMix = 0;
  for (const list of sameDay) {
    const works = list.flatMap((candidate, index) => [workFor(candidate, index * 10 + 1), workFor(candidate, index * 10 + 2)]);
    for (const candidate of list) {
      const title = workLiveTitle(candidate);
      const focus = { type: "live", id: candidate.liveId, title, date: candidate.date };
      if (works.filter((work) => workInLiveFocus(work, focus)).some((work) => work.eventName !== title)) partMix += 1;
      const targets = liveLinkTargets(works, { day: candidate.date, current: { liveId: candidate.liveId, title } });
      if (targets.ids.length !== 2 || targets.kept !== works.length - 2) partLinkMix += 1;
    }
  }
  assertEqual([partMix, partLinkMix], [0, 0], "同じ日の別の部：ページに入らない・［公演を変える・外す］でも変わらない（同じ liveId でも）");

  // セトリ：昼公演のページに夜公演のセトリを出さない（2025-02-02 はセトリが夜公演だけ）
  const arena = liveCandidatesForDay("2025-02-02", DATA);
  const day = arena.find((item) => item.dayLabel === "昼公演");
  const night = arena.find((item) => item.dayLabel === "夜公演");
  assertEqual([Boolean(day), Boolean(night?.performanceId), Boolean(day?.performanceId)], [true, true, false], "2025-02-02：夜公演（セトリあり）と昼公演（セトリなし）の両方が候補");
  assertEqual(setlistFor({ liveId: day.liveId, title: workLiveTitle(day), date: day.date }, SETLIST_PERFORMANCES), null, "昼公演のページ：夜公演のセトリを出さない（前：夜公演のセトリが出た）");
  assertEqual(setlistFor({ liveId: night.liveId, title: workLiveTitle(night), date: night.date }, SETLIST_PERFORMANCES)?.dayLabel, "夜公演", "夜公演のページ：夜公演のセトリ");
  // 前の版で付けた写真（部の名前なし）：セトリは今までどおり出すが、どの部のものかが分かるように（部が2つあることを数える）
  assertEqual(setlistFor({ liveId: night.liveId, title: night.title, date: night.date }, SETLIST_PERFORMANCES)?.dayLabel, "夜公演", "前の版の名前（部なし）：今までどおり夜公演のセトリ（消さない）");
  assertEqual(livePartsOnDay({ liveId: night.liveId, date: night.date }, DATA).sort(), ["夜公演", "昼公演"].sort(), "その日の部の数（見出しに「夜公演のもの」と出すため）");
  // 前の版で部なしで付けた写真は、どちらの部のページからも消えない（勝手に分けない）
  const old = { workId: "old", kind: "plain", takenAt: "2025-02-02T15:00", eventName: night.title, liveId: night.liveId };
  assertEqual([workInLiveFocus(old, { type: "live", id: night.liveId, title: night.title, date: night.date }), workInLiveFocus(old, { type: "live", id: day.liveId, title: workLiveTitle(day), date: day.date })], [true, true], "前の版の写真（部なし）：部のページからも見える（どちらの部か分からないので変えない）");

  // ＝LOVE×LIVE 5/22：前は候補が出なかった
  assertEqual(liveCandidatesForDay("2024-05-22", DATA).map(workLiveTitle), ["＝LOVE×LIVE 昼公演", "＝LOVE×LIVE 夜公演"], "＝LOVE×LIVE 5/22：昼・夜の2つが候補（前：0）");
  // 確かめていない公演は、名前と期間が合うときだけライブ履歴の公演に結ぶ（8th の広島などライブ履歴に無い公演は結ばない）
  assertEqual(eventForShow({ date: "2025-09-06", title: "＝LOVE 8th ANNIVERSARY PREMIUM TOUR（広島公演）" }, LIVE_EVENTS), null, "ライブ履歴に無い公演（8th 広島）は推測で結ばない");
  assertEqual(eventForShow({ date: "2025-11-15", title: "＝LOVE 8th ANNIVERSARY PREMIUM TOUR（愛知公演）" }, LIVE_EVENTS)?.id, "live-8th-anniversary-tour-ig-arena", "名前（「（」の前）と期間が合う公演には結ぶ");
  assertEqual(unverifiedShowsForDay("2025-09-06", DATA), [], "結べない公演は候補に足さない");
  // 選ぶ画面にも同じ部
  const choices = allLiveChoices(DATA).filter((item) => item.date === "2025-02-02").map((item) => item.dayLabel).sort();
  assertEqual(choices, ["夜公演", "昼公演"].sort(), "選ぶ画面：2025-02-02 の昼・夜を両方選べる");

  // ソロ公演（メンバーのソロコンサート）：1日1公演・liveId なし → 混ざる形が無い
  const solo = (MEMBER_SOLO_SETLISTS ?? []).map((item) => item.date);
  assertEqual([solo.length >= 2, new Set(solo).size === solo.length, (MEMBER_SOLO_SETLISTS ?? []).every((item) => !item.liveId)], [true, true, true], "ソロ公演：日付が重ならず、公演の id を持たない（同じ id で混ざる形が無い）");
  // DAY1・DAY2 は「部」ではない（日が違う）
  assertEqual([splitLivePart("公演 DAY1").part, splitLivePart("公演 昼公演").part, splitLivePart("夏祭り 2部").part, differentLivePart("X 昼公演", "X 夜公演"), differentLivePart("X", "X 夜公演"), differentLivePart("X 昼公演", "Y 夜公演")], ["", "昼公演", "2部", true, false, false], "部の名前の分け方");
}

// ---- 2. ライブの思い出ページの並び ----
async function runMemoryPageTests() {
  console.log("--- v448 photo4：ライブの思い出ページは写真が主役（並びと、開いたときだけ出るもの） ---");
  localStorage.setItem("equalLovePhoto.liveNotes.v1", JSON.stringify({ "live-x|2026-10-15": { note: "試験の感想", updatedAt: 1 } }));
  const slot = document.createElement("div");
  document.body.append(slot);
  const works = Array.from({ length: 5 }, (_, i) => ({ workId: `m${i}`, kind: i === 4 ? "video" : "plain", takenAt: "2026-10-15T19:00", eventName: "公演X", liveId: "live-x", photoIds: ["p"], thumb: null }));
  const focus = { type: "live", id: "live-x", title: "公演X", date: "2026-10-15", venue: "会場X" };
  const pushed = [];
  try {
    renderMemoryHead(slot, { focus, works: () => works, api: { store: { updateWorks: async () => 0 }, push: (...a) => pushed.push(a) }, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    const card = slot.querySelector("#ps-memory-card");
    const order = [...card.children].map((el) => el.id || el.className.split(" ")[0]);
    assertEqual(order.slice(0, 4), ["ps-memory-kicker", "ps-memory-title", "ps-memory-sub", "ps-memory-actions"], "最初に：ライブの思い出・公演名・日付と枚数・操作");
    assertEqual(slot.querySelector("#ps-memory-sub").textContent.startsWith("2026年10月15日（木）写真 4・動画 1"), true, `日付と枚数が先（会場は後ろ）：${slot.querySelector("#ps-memory-sub").textContent}`);
    const actions = [...card.querySelector(".ps-memory-actions").children].map((el) => el.id);
    assertEqual(actions, ["ps-memory-play", "ps-memory-more-toggle"], "上の操作は［再生］［セトリ・感想など］だけ");
    const more = slot.querySelector("#ps-memory-more");
    assertEqual([more.hidden, ["ps-memory-card-make", "ps-memory-link", "ps-memory-setlist", "ps-memory-notebox"].every((id) => more.querySelector(`#${id}`))], [true, true], "記念カード・公演の変更・セトリ・感想は［セトリ・感想など］の中（機能は残る・最初は閉じている）");
    assertEqual(Boolean(slot.querySelector("#ps-memory-more-toggle .ps-memory-more-dot")), true, "感想があることはボタンの印で分かる");
    slot.querySelector("#ps-memory-more-toggle").click();
    assertEqual([more.hidden, slot.querySelector("#ps-memory-more-toggle").getAttribute("aria-expanded")], [false, "true"], "押すと開く");
    slot.querySelector("#ps-memory-card-make").click();
    assertEqual(pushed[0]?.[0], "create", "中の［記念カードを作る］は今までどおり動く");
    slot.querySelector("#ps-memory-more-toggle").click();
    assertEqual(more.hidden, true, "もう一度押すと閉じる");
    // セトリの見出し：1stコンサート（会場名に「昼・夜2公演」）はセトリが第2部（夜）だけ → どの部のセトリかを出す
    renderMemoryHead(slot, { focus: { type: "live", id: "live-1st-concert", title: "＝LOVE 1stコンサート「初めまして、＝LOVEです。」", date: "2019-02-16", venue: "" }, works: () => works, api: { store: { updateWorks: async () => 0 }, push: () => {} }, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    let summary = "";
    for (let t = 0; t < 4000 && !summary; t += 20) {
      await wait(20);
      summary = slot.querySelector("#ps-memory-setlist summary")?.textContent ?? "";
    }
    assertEqual(summary.startsWith("セトリ（第2部（夜）のもの・"), true, `セトリの見出しに、どの部のものかを出す：${summary}`);
    // 日の思い出は今までの形（［公演を選ぶ］などが上に見える）
    renderMemoryHead(slot, { focus: { type: "day", id: "2026-10-15", title: "10月15日" }, works: () => works.map((work) => ({ ...work, eventName: "", liveId: "" })), api: { store: { updateWorks: async () => 0 }, push: () => {} }, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    assertEqual([Boolean(slot.querySelector(".ps-memory-actions #ps-memory-link")), Boolean(slot.querySelector("#ps-memory-more"))], [true, false], "日の思い出：［公演を選ぶ］は上のまま（変えない）");
  } finally {
    slot.remove();
    localStorage.removeItem("equalLovePhoto.liveNotes.v1");
  }
}

// ---- 3. 深夜の写真 ----
async function runLateNightTests() {
  console.log("--- v448 photo4：深夜の写真（0時〜5時前）は、前の日の公演を候補に出すだけ（勝手に付けない・撮影日時を変えない） ---");
  assertEqual(
    [isLateNightTaken("2026-10-16T00:00"), isLateNightTaken("2026-10-16T04:59"), isLateNightTaken("2026-10-16T05:00"), isLateNightTaken("2026-10-15T23:59"), isLateNightTaken("2026-10-16"), isLateNightTaken("")],
    [true, true, false, false, false, false],
    `深夜の決まり：0:00〜4:59（${LATE_NIGHT_END_HOUR}時より前）。時刻の分からない写真は深夜にしない`,
  );
  assertEqual([previousDay("2026-03-01"), previousDay("2027-01-01"), previousDay("2024-03-01")], ["2026-02-28", "2026-12-31", "2024-02-29"], "前の日（月・年・うるう年をまたぐ）");
  const L9 = { eventName: "＝LOVE 9th ANNIVERSARY PREMIUM CONCERT", liveId: "live-9th-anniversary-premium-concert", placeName: "TOYOTA ARENA TOKYO" };
  const works = [
    ...Array.from({ length: 3 }, (_, i) => ({ workId: `d1-${i}`, kind: "plain", takenAt: "2026-10-15T19:00", date: "2026-10-15", ...L9 })),
    ...Array.from({ length: 2 }, (_, i) => ({ workId: `n-${i}`, kind: "plain", takenAt: "2026-10-16T01:30", date: "2026-10-16" })), // 取り込みで撮影日が date に入った形
    { workId: "n-own", kind: "plain", takenAt: "2026-10-16T02:00", date: "2026-10-20" }, // 自分で別の日を入れた
    { workId: "d2-0", kind: "plain", takenAt: "2026-10-16T19:00", ...L9 },
  ];
  const frozen = JSON.stringify(works);
  const groups = memoryGroups(works);
  const g16 = groups.find((group) => group.day === "2026-10-16");
  assertEqual([g16.works.length, g16.live?.liveId], [3, L9.liveId], "10/16 のまとまり：深夜の2件＋DAY2 の1件（公演はもう付いている）");
  const late = lateNightCandidates(g16, groups, DATA);
  assertEqual([late.length >= 1, late[0]?.date, late[0]?.lateIds, late[0]?.lateNight], [true, "2026-10-15", ["n-0", "n-1"], true], "前の日（10/15 DAY1）の公演を候補に。対象は深夜で公演の付いていない写真だけ");
  const needs = groupsNeedingLive(groups, DATA, new Set());
  const n16 = needs.find((item) => item.group.day === "2026-10-16");
  assertEqual([Boolean(n16), n16?.candidates.every((item) => item.lateNight)], [true, true], "公演が付いた日でも、深夜の写真がまだなら前の日の公演だけを候補に");
  assertEqual(JSON.stringify(works), frozen, "候補を出しただけ：写真の値は何も変わらない（勝手に付けない）");
  // 公演の無い日（10/16 に深夜の写真だけ）：その日の公演の候補（DAY2）が先、前の日の公演は後ろ
  const onlyLate = works.filter((work) => work.workId.startsWith("n-") || work.workId.startsWith("d1"));
  const needs2 = groupsNeedingLive(memoryGroups(onlyLate), DATA, new Set()).find((item) => item.group.day === "2026-10-16");
  assertEqual([needs2.candidates[0].lateNight ?? false, needs2.candidates.at(-1).lateNight], [false, true], "その日の公演（DAY2）が先、前の日の公演（深夜の写真だけ）は後ろ");
  assertEqual(groupsNeedingLive(memoryGroups(onlyLate), DATA, new Set(["2026-10-16"])).some((item) => item.group.day === "2026-10-16"), false, "［ちがう］で断った日には出さない");
  assertEqual([isLateNightWork(works[3]), isLateNightWork(works[5]), lateNightTargets(works, "2026-10-16")], [true, false, ["n-0", "n-1"]], "自分で別の日を入れた写真は対象にしない");

  // 保存（試験用のメモリーの入れ物）：付けたときだけ「自分で入れた日」を前の日に。撮影日時はそのまま。外すと撮影日の日に戻る
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const add = async (fields, n) => (await store.addPlainPhoto({ albumId: "other", ...fields }, { blob: jpeg(n), thumb: jpeg(100 + n), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 })).work.workId;
  const a = await add({ takenAt: "2026-10-16T01:30", date: "2026-10-16" }, 1);
  const b = await add({ takenAt: "2026-10-16T00:10" }, 2);
  const c = await add({ takenAt: "2026-10-16T19:00", date: "2026-10-16" }, 3);
  const own = await add({ takenAt: "2026-10-16T02:00", date: "2026-10-20" }, 4);
  const before = new Map((await store.listWorks()).map((work) => [work.workId, work]));
  const day1 = liveCandidatesForDay("2026-10-15", DATA)[0];
  await store.updateWorks([a, b, c, own], { ...liveFieldsFor(day1), lateNightDate: "2026-10-15" });
  let now = new Map((await store.listWorks()).map((work) => [work.workId, work]));
  assertEqual([now.get(a).date, now.get(b).date, now.get(c).date, now.get(own).date], ["2026-10-15", "2026-10-15", "2026-10-16", "2026-10-20"], "深夜の写真だけ日を前の日に（深夜でない写真・自分で入れた日はそのまま）");
  assertEqual([a, b, c, own].every((id) => now.get(id).takenAt === before.get(id).takenAt), true, "撮影日時（takenAt）は変えない");
  assertEqual([a, b].every((id) => workInLiveFocus(now.get(id), { type: "live", id: day1.liveId, title: workLiveTitle(day1), date: "2026-10-15" })), true, "付けたあと：DAY1（10/15）のライブの思い出に入る");
  await store.updateWorks([a, b], unlinkFields({ title: workLiveTitle(day1), liveId: day1.liveId, venue: day1.venue }));
  now = new Map((await store.listWorks()).map((work) => [work.workId, work]));
  assertEqual([now.get(a).date, now.get(b).date, now.get(a).liveId, now.get(a).takenAt], ["2026-10-16", "2026-10-16", "", "2026-10-16T01:30"], "外すと撮影日の日に戻る（撮影日時はそのまま）");

  // 候補のカード：押すまで何も変えない。押すと深夜の写真だけ
  const calls = [];
  const need = { group: memoryGroups([{ workId: "x1", kind: "plain", takenAt: "2026-10-16T01:30", date: "2026-10-16" }])[0], candidates: lateNightCandidates(memoryGroups([{ workId: "x1", kind: "plain", takenAt: "2026-10-16T01:30", date: "2026-10-16" }])[0], [], DATA) };
  const card = liveSuggestCard({ group: need.group, candidates: [need.candidates[0]] }, { api: { updateWorks: async (ids, fields) => calls.push([ids, fields]) }, memoriesModule, after: () => {} });
  document.body.append(card);
  assertEqual([calls.length, /前の日/.test(card.textContent), /深夜/.test(card.textContent)], [0, true, true], "カード：「前の日の公演の帰り？」と聞くだけ（押すまで変えない）");
  card.querySelector("#ps-live-suggest-link").click();
  await wait(20);
  assertEqual([calls.length, calls[0]?.[0], calls[0]?.[1].lateNightDate], [1, ["x1"], "2026-10-15"], "押したときだけ、深夜の写真に前の日の公演を付ける");
  card.remove();

  // 選ぶ画面：前の日の公演の段（深夜の写真だけに付ける）
  const pickWorks = [{ workId: "p1", kind: "plain", takenAt: "2026-10-16T01:30", date: "2026-10-16" }, { workId: "p2", kind: "plain", takenAt: "2026-10-16T19:00", date: "2026-10-16" }];
  const picked = [];
  openLivePicker({ workIds: ["p1", "p2"], works: pickWorks, day: "2026-10-16", current: null, updateWorks: async (ids, fields) => picked.push([ids, fields]), load: async () => DATA, onDone: () => {} });
  await wait(30);
  const lateRow = document.querySelector("#ps-live-picker .ps-live-picker-late");
  assertEqual([Boolean(document.getElementById("ps-live-picker-late-head")), lateRow?.dataset.date], [true, "2026-10-15"], "選ぶ画面：前の日の公演の段がある");
  lateRow?.click();
  await wait(30);
  assertEqual([picked[0]?.[0], picked[0]?.[1].lateNightDate], [["p1"], "2026-10-15"], "前の日の公演を選ぶと、深夜の写真だけに付ける");
  closeLivePicker();
}

// ---- 4. 動画の書き出しの判定のやり直し ----
function memoryStorage(init = {}) {
  const raw = new Map(Object.entries(init));
  return { raw, getItem: (key) => (raw.has(key) ? raw.get(key) : null), setItem: (key, value) => raw.set(key, String(value)), removeItem: (key) => raw.delete(key) };
}
async function runRecheckTests() {
  console.log("--- v448 photo4：動画の書き出しの判定は、条件が変わったとき・書き出しに失敗したときだけ確かめ直す ---");
  const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
  const ENV = { navigator: { userAgent: UA } };
  let clock = 1_800_000_000_000;
  const now = () => clock;
  const runs = [];
  const run = (result) => async (engine) => (runs.push(engine), result);
  const ok = { ok: true, audio: true, features: {}, reasons: [] };
  const context = { app: "v446", ua: "ua-1", quick: "q-1" };
  const storage = memoryStorage();
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage, run: run(ok), now, context });
  assertEqual(runs, ["mediabunny"], "初めて：1回確かめる");
  assertEqual(RECHECK_ENV_KEYS.includes("app"), false, "アプリの版は確かめ直しの条件に入れない");
  const cases = [
    ["アプリの版だけが変わった（v446 → v447）", { ...context, app: "v447" }, []],
    ["ブラウザ・OS の版が変わった", { ...context, ua: "ua-2" }, ["mediabunny"]],
    ["対応形式（軽い検査の印）が変わった", { ...context, quick: "q-2" }, ["mediabunny"]],
  ];
  for (const [label, ctx, expected] of cases) {
    runs.length = 0;
    const copy = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: storage.raw.get(PHOTO_MOVIE_CHECK_KEY) });
    await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: copy, run: run(ok), now, context: ctx });
    assertEqual(runs, expected, `${label}：${expected.length ? "確かめ直す" : "確かめ直さない"}`);
  }
  assertEqual(changedEnvParts({ check: 1, mb: "1.66.5", mux: "5.2.2", ua: "u", quick: "q" }, { check: 1, mb: "1.67.0", mux: "5.2.2", ua: "u", quick: "q" }), ["mb"], "動画エンジン（Mediabunny）の版が変わったら確かめ直す");
  // 実際の書き出しに失敗 → 次に入口を開いたときに確かめ直す
  const fail = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: storage.raw.get(PHOTO_MOVIE_CHECK_KEY) });
  assertEqual(noteMovieExportFailure("mediabunny", "aborted", { storage: fail, env: ENV, now: clock }), false, "利用者がやめた：失敗として覚えない");
  assertEqual(noteMovieExportFailure("mediabunny", "video-read", { storage: fail, env: ENV, now: clock }), false, "読めない動画（素材の問題）：覚えない");
  assertEqual(noteMovieExportFailure("mediabunny", "encode", { storage: fail, env: ENV, now: clock }), true, "書き出しの失敗（encode）：覚える");
  const saved = JSON.parse(fail.raw.get(PHOTO_MOVIE_CHECK_KEY));
  assertEqual([saved.format, saved.engines.mediabunny.ok, saved.engines.mediabunny.reason, saved.stamp], [MOVIE_CHECK_FORMAT, false, "export-failed", movieCheckStamp(ENV)], "保存の形は format 2 のまま（古い版のアプリでも読める印 stamp もそのまま）");
  runs.length = 0;
  let statusInfo = null;
  const rechecked = await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: fail, run: run(ok), now, context, onStatus: (engine, info) => (statusInfo = info) });
  assertEqual([runs, rechecked.engines.mediabunny.ok], [["mediabunny"], true], "失敗のあと：次に開いたときに確かめ直す（使えればまた使う）");
  assertEqual(/前回の書き出し/.test(checkStatusText(statusInfo)), true, `確かめ直す理由の文：${checkStatusText(statusInfo)}`);
  runs.length = 0;
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: fail, run: run(ok), now, context });
  assertEqual(runs, [], "確かめ直したあとは、また確かめない");
  assertEqual(noteMovieExportFailure("mediabunny", "encode", { storage: memoryStorage(), env: ENV, now: clock }), false, "まだ確かめていない端末：何もしない");
  // 古い形（v446）：同じ印なら確かめ直さずに使い、新しい形に書き直す
  const legacy = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: JSON.stringify({ stamp: movieCheckStamp(ENV), at: clock - 1000, engines: { mediabunny: ok } }) });
  runs.length = 0;
  const migrated = await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: legacy, run: run(ok), now, context });
  assertEqual([runs, migrated.engines.mediabunny.ok, JSON.parse(legacy.raw.get(PHOTO_MOVIE_CHECK_KEY)).format], [[], true, MOVIE_CHECK_FORMAT], "古い形：確かめ直さずに使い、新しい形（format 2）に書き直す");
  assertEqual(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: "{壊れた" }), ENV, clock, context).engines, {}, "壊れた値：例外を出さない");
  assertEqual([/ブラウザまたは OS/.test(checkStatusText({ changed: ["ua"] })), /初めて/.test(checkStatusText({ changed: [] }))], [true, true], "確かめる理由の文（更新・初めて）");

  // 書き出し（buildMovieAuto）の失敗で、覚えた結果に印が付く。元の素材（sources）は変えない
  // 準備：書き出しの部品（buildMovieAuto）と同じ聞き方（UA から作る印）で「使える」と覚えた端末
  const s2 = memoryStorage();
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: s2, run: run(ok), now: () => Date.now() }); // 書き出しの部品は今の時刻で読む
  const capability = await import("../js/movieCapability.js");
  const sources = Object.freeze([Object.freeze({ kind: "video", blob: jpeg(1) })]); // 動画を含む＝今までの方式で作り直さない（試しの書き出しを走らせない）
  let thrown = null;
  try {
    await buildMovieAuto(sources, { env: ENV, storage: s2, capability, engines: { mediabunny: async () => { const e = new Error("x"); e.code = "muxer"; throw e; }, current: async () => { throw new Error("no"); } } });
  } catch (error) {
    thrown = error;
  }
  const after = JSON.parse(s2.raw.get(PHOTO_MOVIE_CHECK_KEY));
  assertEqual([Boolean(thrown), after.engines.mediabunny.reason], [true, "export-failed"], "書き出しが失敗したら：次に確かめ直す印が付く");
  assertEqual([sources[0].kind, sources[0].blob.size], ["video", 6], "元の素材は変えない");
}

export async function runPhoto4V448Tests() {
  runAuditTests();
  await runMemoryPageTests();
  await runLateNightTests();
  await runRecheckTests();
}
