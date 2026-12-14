// 【2026-12-14 v449 photo5】
// 1. ライブの思い出の［再生］は1つ（カードの［▶ 再生］）。写真と動画があれば、そこで「スライドショー／動画を続けて／まぜて」を選ぶ。
//    アルバムの帯の［再生］は、思い出のページ（すべて・絞り込みなし）では出さない。写真・動画で絞ったとき・探したときは出す（見えているものを流す）
// 2. メンバーのソロ公演も公演の候補に（候補を出すだけ。行ったとは決めない）。同じ日に複数の候補があるときの並び・昼夜／1部2部と混ざらない
// 3. 日付・DAY1・部を省略しない（カードの DAY の印・ホームの見出しの部）
// 写真・動画はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。保存はメモリーの中の試験用の入れ物だけ。
import { assertEqual } from "./test-utils.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { listMemberSoloConcerts } from "../js/liveSetlistStats.js";
import {
  liveCandidatesForDay,
  workLiveTitle,
  liveFieldsFor,
  workInLiveFocus,
  liveLinkTargets,
  soloShowList,
  soloShowsForDay,
  orderSameDay,
  livePartRank,
  liveDayTag,
  groupsNeedingLive,
  memoryGroups,
  lateNightCandidates,
  calendarCandidatesForDay,
} from "../js/photoMemories.js";
import { allLiveChoices, pickerChoices } from "../js/photoLivePicker.js";
import { renderMemoryHead } from "../js/photoMemoryPage.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { closeWorkViewer } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) return true;
    await wait(20);
  }
  return false;
}
const TODAY = "2026-12-14";
const SOLO = soloShowList(listMemberSoloConcerts({ today: TODAY }), MEMBER_SOLO_SETLISTS);
const DATA = { performances: SETLIST_PERFORMANCES, unverified: UNVERIFIED_SETLIST_PERFORMANCES, events: LIVE_EVENTS, solo: SOLO };

// ---- 1. ［再生］は1つ ----
async function runPlayTests() {
  console.log("--- v449 photo5：ライブの思い出の［再生］は1つ（写真と動画があれば、そこで選ぶ） ----");
  const slot = document.createElement("div");
  document.body.append(slot);
  const photo = (i, extra = {}) => ({ workId: `p${i}`, kind: "plain", takenAt: `2026-10-15T19:0${i}`, eventName: "公演X", liveId: "live-x", photoIds: ["p"], thumb: null, ...extra });
  const video = (i) => ({ workId: `v${i}`, kind: "video", takenAt: `2026-10-15T20:0${i}`, eventName: "公演X", liveId: "live-x", thumb: null });
  const focus = { type: "live", id: "live-x", title: "公演X", date: "2026-10-15", venue: "会場X" };
  const calls = [];
  const render = (works, f = focus) => {
    calls.length = 0;
    renderMemoryHead(slot, { focus: f, works: () => works, api: { store: { updateWorks: async () => 0 }, push: () => {} }, openPlayer: (list, mode) => calls.push({ ids: list.map((w) => w.workId), mode }), playerItems: () => [], loadPlayer: async () => null, suggestCard: null, orderedWorks: () => works });
  };
  const skipOpening = async () => {
    await wait(0);
    const opening = document.getElementById("ps-opening");
    const had = Boolean(opening);
    opening?.click();
    return had;
  };
  try {
    // 写真と動画
    const mixed = [photo(1), photo(2), photo(3), video(1), video(2)];
    render(mixed);
    const play = slot.querySelector("#ps-memory-play");
    const menu = slot.querySelector("#ps-memory-playmenu");
    assertEqual([slot.querySelectorAll("button[id^='ps-memory-play']").length, Boolean(menu), menu?.hidden, play.getAttribute("aria-haspopup"), play.getAttribute("aria-expanded")], [1, true, true, "true", "false"], "写真と動画：［再生］は1つ・選ぶメニューは押すまで隠す");
    play.click();
    const items = [...menu.querySelectorAll(".ps-playmenu-item")].map((b) => b.id);
    assertEqual([menu.hidden, items, play.getAttribute("aria-expanded"), calls.length], [false, ["ps-memory-play-slideshow", "ps-memory-play-videos", "ps-memory-play-mixed"], "true", 0], "押すと スライドショー／動画を続けて／まぜて を選ぶ（まだ再生しない）");
    menu.querySelector("#ps-memory-play-slideshow").click();
    assertEqual([menu.hidden, await skipOpening(), calls[0]], [true, true, { ids: ["p1", "p2", "p3"], mode: "slideshow" }], "スライドショー：公演名のオープニングのあと写真だけ（前の［再生］と同じ）");
    play.click();
    menu.querySelector("#ps-memory-play-videos").click();
    assertEqual([await skipOpening(), calls[1]], [true, { ids: ["v1", "v2"], mode: "videos" }], "動画を続けて：オープニングのあと動画だけ（前は帯の［再生］にしか無かった）");
    play.click();
    menu.querySelector("#ps-memory-play-mixed").click();
    assertEqual([await skipOpening(), calls[2]?.mode, calls[2]?.ids.length], [true, "mixed", 5], "まぜて：オープニングのあと写真と動画の全部");
    play.click();
    play.click();
    assertEqual([menu.hidden, calls.length], [true, 3], "もう一度押すとメニューを閉じる（再生しない）");
    // 写真だけ：前と同じ（押すとすぐ。オープニング付き）
    render([photo(1), photo(2)]);
    assertEqual(Boolean(slot.querySelector("#ps-memory-playmenu")), false, "写真だけ：メニューは無い");
    slot.querySelector("#ps-memory-play").click();
    assertEqual([await skipOpening(), calls[0]], [true, { ids: ["p1", "p2"], mode: "slideshow" }], "写真だけ：押すとオープニングのあとスライドショー");
    // 動画だけ
    render([video(1)]);
    slot.querySelector("#ps-memory-play").click();
    assertEqual([await skipOpening(), calls[0]], [true, { ids: ["v1"], mode: "videos" }], "動画だけ：押すとオープニングのあと動画");
    // 日の思い出（オープニングなし）
    render(mixed.map((w) => ({ ...w, eventName: "", liveId: "" })), { type: "day", id: "2026-10-15", title: "10月15日" });
    slot.querySelector("#ps-memory-play").click();
    slot.querySelector("#ps-memory-play-slideshow").click();
    assertEqual([Boolean(document.getElementById("ps-opening")), calls[0]?.mode], [false, "slideshow"], "日の思い出：メニューから選ぶと、オープニングなしですぐ");
    // DAY1：複数日の公演はカードの日付の横に（データにある日だけ）
    render([photo(1, { eventName: "＝LOVE 9th ANNIVERSARY PREMIUM CONCERT", liveId: "live-9th-anniversary-premium-concert" })], { type: "live", id: "live-9th-anniversary-premium-concert", title: "＝LOVE 9th ANNIVERSARY PREMIUM CONCERT", date: "2026-10-15", venue: "TOYOTA ARENA TOKYO" });
    await waitFor(() => slot.querySelector("#ps-memory-daytag"), 4000);
    assertEqual([slot.querySelector("#ps-memory-sub-date")?.textContent, slot.querySelector("#ps-memory-sub").classList.contains("is-wrap")], ["2026年10月15日（木） DAY1", true], "9th DAY1：日付の横に「DAY1」・日付は折り返して省略しない形");
  } finally {
    document.getElementById("ps-opening")?.remove();
    slot.remove();
  }
  assertEqual(
    [
      liveDayTag({ liveId: "live-9th-anniversary-premium-concert", date: "2026-10-16" }, SETLIST_PERFORMANCES),
      liveDayTag({ liveId: "live-9th-anniversary-premium-concert", date: "2026-10-16", title: "X DAY2" }, SETLIST_PERFORMANCES),
      liveDayTag({ liveId: "live-arena-tour-2025", date: "2025-02-02" }, [...SETLIST_PERFORMANCES, ...UNVERIFIED_SETLIST_PERFORMANCES]),
      liveDayTag({ liveId: "", date: "2026-10-16" }, SETLIST_PERFORMANCES),
    ],
    ["DAY2", "", "", ""],
    "DAY の印：DAY2 は出す・公演名にあれば出さない・昼夜（部）は DAY の印にしない・id が無ければ出さない",
  );
}

// アルバムの帯の［再生］：思い出のページでは出さない・絞ったら出す（画面の結合）
async function runAlbumBandTests() {
  console.log("--- v449 photo5：アルバムの帯の［再生］（思い出のページでは出さない） ----");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const canvas = document.createElement("canvas");
  canvas.width = 20;
  canvas.height = 20;
  canvas.getContext("2d").fillRect(0, 0, 20, 20);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  const live = { eventName: "公演Y", liveId: "live-y", placeName: "会場Y" };
  for (let i = 0; i < 3; i += 1) await store.addPlainPhoto({ takenAt: `2026-10-15T19:0${i}`, ...live }, { blob, thumb: blob, width: 20, height: 20, thumbWidth: 20, thumbHeight: 20, hash: `s-v449p5-${i}` });
  await store.addVideoWork({ takenAt: "2026-10-15T20:00", ...live }, { blob: new Blob([new Uint8Array(32)], { type: "video/mp4" }), type: "video/mp4", width: 20, height: 20, duration: 3 }, { thumb: blob, thumbWidth: 20, thumbHeight: 20 });
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  initPhotoStudioScreen({ elements, store, navigate: () => {}, onScreenChange: () => {} });
  const q = (selector) => elements.content.querySelector(selector);
  const shown = (el) => Boolean(el) && !el.hidden && !el.closest("[hidden]");
  try {
    openPhotoStudioScreen("album", { live: { liveId: "live-y", title: "公演Y", date: "2026-10-15", venue: "会場Y" }, memory: true }, { from: "start" });
    await waitFor(() => q("#ps-memory-play") && q("#ps-album-grid [data-work-id]"), 6000);
    await wait(300);
    assertEqual([shown(q("#ps-memory-play")), shown(q("#ps-album-play-open")), shown(q("#ps-album-select-toggle"))], [true, false, true], "ライブの思い出：［再生］はカードの1つだけ（帯の［再生］は出さない・［選ぶ］は残る）");
    const photoKind = q('[data-inkind="photo"]');
    if (photoKind) {
      photoKind.click();
      await wait(50);
      // 【v450 decide・本人の判断】絞り込んでも［再生］を2つにしない（前の期待「帯の［再生］を出す」は本人の判断で変えた）
      assertEqual([shown(q("#ps-album-play-open")), shown(q("#ps-memory-play"))], [false, true], "写真だけに絞ったとき：帯の［再生］は出さず、カードの［すべて再生］1つだけ（v450）");
      q('[data-inkind="all"]').click();
      await wait(50);
      assertEqual(shown(q("#ps-album-play-open")), false, "すべてに戻すと、また出さない");
    } else {
      assertEqual(true, false, "写真・動画の切り替えが見つからない");
    }
    // 選んだものの再生は今までどおり
    q("#ps-album-select-toggle").click();
    await wait(50);
    assertEqual(Boolean(q("#ps-select-play") ?? document.querySelector("#ps-select-play")), true, "［選ぶ］→［選んだ分を再生］は今までどおりある");
  } finally {
    closeWorkViewer();
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
  }
}

// ---- 2. ソロ公演の候補 ----
function runSoloTests() {
  console.log("--- v449 photo5：ソロ公演も候補に（行ったとは決めない）・同じ日の並び ----");
  assertEqual(SOLO.map((s) => [s.date, s.title]), [
    ["2026-11-14", "＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～"],
    ["2023-09-14", "＝LOVE 諸橋沙夏 ソロコンサート（イコノイジョイ大感謝祭 3日目）"],
  ], "ソロ公演の一覧：個人の活動から・名前はソロ公演のセトリの正式な名前");
  const c1114 = liveCandidatesForDay("2026-11-14", DATA);
  assertEqual(c1114.map((c) => [c.title, c.venue, c.liveId, c.solo, c.exact]), [["＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～", "さいたま市文化センター 大ホール", "", true, true]], "2026-11-14：ソロ公演が候補に（liveId は入れない＝＝LOVE の公演と混ぜない）");
  assertEqual(liveCandidatesForDay("2023-09-14", DATA).map((c) => c.solo), [true], "2023-09-14：1stソロコンサートも候補に");
  assertEqual([liveCandidatesForDay("2026-11-15", DATA).length, liveCandidatesForDay("2026-11-14", { ...DATA, solo: [] }).length], [0, 0], "前後の日・ソロのデータが読めないときは出さない（前と同じ）");
  assertEqual(liveFieldsFor(c1114[0]), { eventName: "＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～", liveId: "", placeName: "さいたま市文化センター 大ホール", addAlbum: "live" }, "付けるときの値：名前・会場だけ（作品の形は前と同じ）");
  // 開催前のソロ公演は出さない・名前の付け方
  const future = soloShowList([{ activityId: "a-future", memberName: "X", title: "ソロ", date: "2027-01-01", endDate: "2027-01-01", venue: "V", upcoming: true }, { activityId: "a-past", memberName: "山田花子", title: "初ソロライブ", date: "2025-01-01", endDate: "2025-01-01", venue: "V" }], []);
  assertEqual(future.map((s) => s.title), ["山田花子 初ソロライブ"], "開催予定のソロ公演は候補にしない・セトリの名前が無ければ「メンバー名 活動の名前」");
  // 候補を出すだけ（groupsNeedingLive は作品を変えない）
  const works = [{ workId: "s1", kind: "plain", takenAt: "2026-11-14T18:00", createdAt: 1 }, { workId: "s2", kind: "plain", takenAt: "2026-11-14T18:30", createdAt: 2 }];
  const before = JSON.stringify(works);
  const need = groupsNeedingLive(memoryGroups(works), DATA);
  assertEqual([need.length, need[0]?.candidates[0]?.solo, JSON.stringify(works) === before, works.every((w) => !w.eventName && !w.liveId)], [1, true, true, true], "ホームの候補にソロ公演が出る・候補を出しても作品は変わらない（行ったとは決めない）");
  // カレンダーの同じ予定は重ねない（前：カレンダーから「…～埼玉県・さいたま市文化セ」と会場の混ざった名前で出た）
  const calendar = [{ id: "c1", title: "＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～埼玉県・さいたま市文化センター 大ホール", category: "live", dates: ["2026-11-14"] }, { id: "c2", title: "お話し会", category: "meet", dates: ["2026-11-14"] }];
  const needCal = groupsNeedingLive(memoryGroups(works), { ...DATA, calendar });
  assertEqual(needCal[0].candidates.map((c) => (c.solo ? "solo" : c.calendar ? `cal:${c.title}` : "other")), ["solo", "cal:お話し会"], "同じ日のカレンダーのライブ（同じソロ公演）は重ねない・お話し会は残す・ソロ公演が先");
  // 深夜：前の日のソロ公演も候補に
  const late = [{ workId: "l1", kind: "plain", takenAt: "2026-11-15T01:10", createdAt: 3 }];
  const lateGroups = memoryGroups(late);
  assertEqual(lateNightCandidates(lateGroups[0], lateGroups, DATA).map((c) => [c.date, c.solo, c.lateNight]), [["2026-11-14", true, true]], "深夜（0〜5時）の写真：前の日のソロ公演を候補に（勝手には付けない）");
  // 選ぶ画面
  const choices = allLiveChoices({ ...DATA, calendar });
  const day = choices.filter((c) => c.date === "2026-11-14");
  assertEqual(day.map((c) => (c.solo ? "solo" : c.calendar ? c.title : "?")), ["solo", "お話し会"], "選ぶ画面：その日のソロ公演が選べる・カレンダーの同じライブは重ねない");
  const near = pickerChoices(choices, { day: "2026-11-20" }).others.map((c) => c.date);
  assertEqual(near.includes("2026-11-14"), true, "選ぶ画面：近い日の公演にもソロ公演が出る");
  // ソロ公演の写真は、同じ日の＝LOVE の公演（昼・夜）の写真と混ざらない
  const soloWork = { workId: "w1", kind: "plain", takenAt: "2025-02-02T13:00", eventName: "ソロ公演Z", liveId: "" };
  const dayWork = { workId: "w2", kind: "plain", takenAt: "2025-02-02T13:00", eventName: "＝LOVE ARENA TOUR 2025「～Timeless Tales～」 昼公演", liveId: "live-arena-tour-2025" };
  const nightFocus = { type: "live", id: "live-arena-tour-2025", title: "＝LOVE ARENA TOUR 2025「～Timeless Tales～」 夜公演", date: "2025-02-02" };
  assertEqual([workInLiveFocus(soloWork, nightFocus), workInLiveFocus(dayWork, nightFocus), workInLiveFocus(soloWork, { type: "live", id: "", title: "ソロ公演Z", date: "2025-02-02" }), workInLiveFocus(dayWork, { type: "live", id: "", title: "ソロ公演Z", date: "2025-02-02" })], [false, false, true, false], "ソロ公演の写真と昼公演の写真は、夜公演・ソロのページで混ざらない");
  assertEqual(liveLinkTargets([soloWork, dayWork], { day: "2025-02-02", current: { title: "ソロ公演Z", liveId: "" } }), { ids: ["w1"], photos: 1, videos: 0, kept: 1 }, "ソロ公演の［公演を変える・外す］は、同じ日の昼公演の写真を変えない");
}

// 同じ日に複数の候補があるときの並び
function runOrderTests() {
  console.log("--- v449 photo5：同じ日の候補の並び（昼→夜・1部→2部・ソロ・予定・深夜） ----");
  const titles = (day, data = DATA) => liveCandidatesForDay(day, data).map((c) => workLiveTitle(c));
  assertEqual(titles("2025-02-02"), ["＝LOVE ARENA TOUR 2025「～Timeless Tales～」 昼公演", "＝LOVE ARENA TOUR 2025「～Timeless Tales～」 夜公演"], "2025-02-02：昼→夜（前：夜・昼の順だった）");
  assertEqual(titles("2025-03-08"), ["＝LOVE ARENA TOUR 2025「～Timeless Tales～」 昼公演", "＝LOVE ARENA TOUR 2025「～Timeless Tales～」 夜公演"], "2025-03-08：昼→夜");
  assertEqual(titles("2023-08-05").map((t) => t.slice(-2)), ["1部", "2部"], "夏祭り：1部→2部");
  assertEqual(titles("2024-05-22").map((t) => t.slice(-3)), ["昼公演", "夜公演"], "＝LOVE×LIVE 5/22：昼→夜");
  // 同じ日にソロ公演と＝LOVE の昼・夜がある（試験のデータ）：＝LOVE の昼→夜 → ソロ（部の名前は付かない）→ 予定
  const soloSameDay = { ...DATA, solo: [{ activityId: "t", title: "ソロ公演T", venue: "会場T", date: "2025-02-02", endDate: "2025-02-02" }] };
  const mixed = liveCandidatesForDay("2025-02-02", soloSameDay);
  assertEqual(mixed.map((c) => (c.solo ? `solo:${workLiveTitle(c)}` : c.dayLabel)), ["昼公演", "夜公演", "solo:ソロ公演T"], "同じ日に＝LOVE の昼・夜とソロ：昼→夜→ソロ。ソロに部の名前は付かない");
  assertEqual(mixed.filter((c) => c.sameDay).map((c) => c.dayLabel), ["昼公演", "夜公演"], "昼・夜だけが同じ日の2公演（ソロは数えない）");
  const groups = memoryGroups([{ workId: "a", kind: "plain", takenAt: "2025-02-02T12:00", createdAt: 1 }]);
  const cal = [{ id: "x", title: "お話し会", category: "meet", dates: ["2025-02-02"] }];
  assertEqual(groupsNeedingLive(groups, { ...soloSameDay, calendar: cal })[0].candidates.map((c) => (c.calendar ? "cal" : c.solo ? "solo" : c.dayLabel)), ["昼公演", "夜公演", "solo", "cal"], "ホームの候補：＝LOVE の公演 → ソロ → 公式の予定");
  const picker = allLiveChoices(soloSameDay).filter((c) => c.date === "2025-02-02").map((c) => (c.solo ? "solo" : c.dayLabel));
  assertEqual(picker, ["昼公演", "夜公演", "solo"], "選ぶ画面の「この日の公演」も同じ並び");
  assertEqual([livePartRank({ dayLabel: "昼公演" }), livePartRank({ dayLabel: "夜の部" }), livePartRank({ dayLabel: "第2部（夜）" }), livePartRank({ dayLabel: "1部" }), livePartRank({ dayLabel: "DAY2" }), livePartRank({ title: "X 夜公演" }), livePartRank({})], [1, 2, 2, 1, 2, 2, 0], "部の順番の数え方");
  assertEqual(orderSameDay([{ title: "B", date: "d", calendar: true }, { title: "A 夜公演", dayLabel: "夜公演", date: "d" }, { title: "S", date: "d", solo: true }, { title: "A 昼公演", dayLabel: "昼公演", date: "d" }, { title: "L", date: "d", lateNight: true }]).map((c) => c.title), ["A 昼公演", "A 夜公演", "S", "B", "L"], "並べ方：＝LOVE（昼→夜）→ソロ→予定→深夜");
  // カレンダーの部品は前のまま（ソロのデータが無くても動く）
  assertEqual(calendarCandidatesForDay("2026-11-14", [{ id: "c", title: "ライブ", category: "live", dates: ["2026-11-14"] }]).length, 1, "カレンダーの候補の部品は変えていない");
  assertEqual(soloShowsForDay("2026-11-14", {}), [], "ソロのデータが無ければ空");
}

export async function runPhoto5V449Tests() {
  console.log("=== v449 photo5 ===");
  await runPlayTests();
  await runAlbumBandTests();
  runSoloTests();
  runOrderTests();
}
