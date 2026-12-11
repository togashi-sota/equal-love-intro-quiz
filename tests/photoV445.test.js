// 【2026-12-11 v445 photo】1年のふり返り（年間のまとめ）・加工の入口を上に・公演の候補を小さく・カレンダーの小さなイベントも候補に のテスト。
// 写真はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。localStorage は試験の前の値に戻す。
// カレンダーはテストの中の小さな配列だけ（本物のカレンダーのファイルは読まない＝loadCalendar を差し替える）。
import { assertEqual } from "./test-utils.js";
import { calendarCandidatesForDay, calendarTitle, groupsNeedingLive, needsCalendarForSuggest, firstLiveSuggestion, liveFieldsFor, memoryGroups, monthCounts, yearHighlights, yearsWithMemories, defaultReviewYear, LIVE_SUGGEST_KEY } from "../js/photoMemories.js";
import { renderPhotoHome, liveSuggestCard } from "../js/photoStudioHome.js";
import { renderYearReview, yearStatItems, YEAR_FEW } from "../js/photoYearReview.js";
import * as memoriesModule from "../js/photoMemories.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const blob = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
let seq = 0;
const work = (fields = {}) => ({ workId: `v445w${(seq += 1)}`, kind: "plain", createdAt: 1_700_000_000_000 + seq, takenAt: "", date: "", thumb: blob(), ...fields });

// カレンダーの予定（calendarCore.js の expandEvent の形）
const CAL = [
  { id: "els-1", dates: ["2026-05-03"], title: "＝LOVE 20thシングル発売記念 個別お話し会", category: "meet", status: "scheduled" },
  { id: "els-2", dates: ["2026-05-03"], title: "＝LOVE 20thシングル発売記念 オンラインサイン会", category: "meet", status: "scheduled" },
  { id: "els-3", dates: ["2026-05-03"], title: "NHK「うたコン」", category: "tv", status: "scheduled" },
  { id: "els-4", dates: ["2026-07-12"], title: "「BEAT AX -SUMMER EDITION 2026-」※＝LOVE", category: "live", status: "scheduled" },
  { id: "els-5", dates: ["2026-07-13"], title: "【延期】「何かのフェス」", category: "live", status: "postponed" },
  { id: "els-6", dates: ["2026-07-14"], title: "見当たらなくなった予定", category: "live", status: "scheduled", missing: true },
  { id: "els-7", dates: ["2026-10-15"], title: "＝LOVE 9周年コンサート「＝LOVE 9th ANNIVERSARY PREMIUM CONCERT」", category: "live", status: "scheduled" },
  { id: "els-8", dates: ["2026-10-15"], title: "【全国握手会】東京都：会場Z", category: "meet", status: "scheduled" },
  { id: "els-9", dates: ["2026-06-01"], title: "【発売日】21stシングル", category: "release", status: "scheduled" },
];
const PERFS = [{ id: "perf-a1", liveId: "live-a", title: "公演A", date: "2026-10-15", dayLabel: "DAY1", venue: "会場A", items: [{ songId: "s1" }, { songId: "s2" }] }];
const APP = { performances: PERFS, events: [] };

function withStorage(keys, run) {
  const saved = keys.map((key) => [key, localStorage.getItem(key)]);
  return Promise.resolve()
    .then(run)
    .finally(() => saved.forEach(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))));
}

async function runCalendarTests() {
  console.log("--- v445 写真：カレンダーの小さなイベントも候補に ---");
  assertEqual(calendarCandidatesForDay("2026-05-03", CAL).map((item) => [item.title, item.liveId, item.calendar, item.exact]), [["＝LOVE 20thシングル発売記念 個別お話し会", "", true, false]], "会場へ行ける予定（お話し会）だけ。オンライン・テレビは入れない・公演の id は入れない");
  assertEqual([calendarCandidatesForDay("2026-07-12", CAL).length, calendarCandidatesForDay("2026-07-13", CAL).length, calendarCandidatesForDay("2026-07-14", CAL).length, calendarCandidatesForDay("2026-06-01", CAL).length, calendarCandidatesForDay("", CAL).length], [1, 0, 0, 0, 0], "フェス出演は入れる・延期・見当たらなくなった予定・発売日・日付なしは入れない");
  assertEqual(calendarCandidatesForDay("2026-10-15", CAL, { hasAppLive: true }).map((item) => item.title), ["東京都：会場Z"], "ライブ履歴に同じ日の公演があれば、カレンダーのライブは重ねない（握手会などは残す）・【…】の札は名前から外す");
  assertEqual([calendarTitle("  【FC限定】 定期公演  "), calendarTitle("あ".repeat(80)).length], ["定期公演", 60], "名前：前の【…】と余分な空白を外す・60文字まで（作品の公演名の長さ）");
  const fields = liveFieldsFor(calendarCandidatesForDay("2026-05-03", CAL)[0]);
  assertEqual([fields.eventName, fields.liveId, fields.placeName], ["＝LOVE 20thシングル発売記念 個別お話し会", "", ""], "まとめるときは名前だけ（ライブ履歴の公演ではないので id・会場は入れない＝前からある項目だけ）");
  const groups = memoryGroups([work({ takenAt: "2026-05-03T12:00" }), work({ takenAt: "2026-10-15T19:00" }), work({ takenAt: "2026-11-30T10:00" })]);
  assertEqual(groupsNeedingLive(groups, { ...APP, calendar: CAL }).map((item) => [item.group.day, item.candidates.map((c) => (c.calendar ? "cal" : "app"))]), [["2026-10-15", ["app", "cal"]], ["2026-05-03", ["cal"]]], "ライブ履歴・セトリの候補が先・カレンダーは後ろに足す");
  assertEqual([needsCalendarForSuggest(groups, APP), needsCalendarForSuggest(memoryGroups([work({ takenAt: "2026-05-03T12:00" })]), APP), needsCalendarForSuggest(memoryGroups([work({ takenAt: "2016-05-03T12:00" })]), APP), needsCalendarForSuggest([], APP)], [false, true, false, false], "カレンダーを読むのは、ライブ履歴の候補が1つも無く、まだまとめていない日があるときだけ（2017年より前・写真なしは読まない）");
  await withStorage([LIVE_SUGGEST_KEY], async () => {
    localStorage.removeItem(LIVE_SUGGEST_KEY);
    let calls = 0;
    const loader = async () => {
      calls += 1;
      return CAL;
    };
    const onlyMay = memoryGroups([work({ takenAt: "2026-05-03T12:00" })]);
    const need = await firstLiveSuggestion(onlyMay, { loadCalendar: loader, dismissed: new Set() });
    assertEqual([need?.group.day, need?.candidates[0]?.calendar, calls], ["2026-05-03", true, 1], "ライブ履歴に無い日：カレンダーを読んで、公式の予定のお話し会を候補に");
    const broken = await firstLiveSuggestion(onlyMay, { loadCalendar: async () => { throw new Error("offline"); }, dismissed: new Set() });
    assertEqual(broken, null, "カレンダーが読めない（オフライン）：止まらず、候補なし");
    const none = await firstLiveSuggestion(memoryGroups([work({ takenAt: "2026-08-30T12:00" })]), { loadCalendar: async () => CAL, dismissed: new Set() });
    assertEqual(none, null, "その日に予定が無ければ候補なし");
    const dismissed = await firstLiveSuggestion(onlyMay, { loadCalendar: loader, dismissed: new Set(["2026-05-03"]) });
    assertEqual(dismissed, null, "［ちがう］で断った日には出さない");
  });
  // カードの文：公式の予定と分かる・1つのときは小さなカード
  const card = liveSuggestCard({ group: onlyGroup(), candidates: calendarCandidatesForDay("2026-05-03", CAL) }, { api: { updateWorks: async () => 1 }, memoriesModule });
  assertEqual([card.classList.contains("is-compact"), /公式の予定/.test(card.textContent), Boolean(card.querySelector("#ps-live-suggest-link")), card.querySelector("#ps-live-suggest-no")?.textContent, /行ったかどうかは、アプリでは決めません/.test(card.textContent)], [true, true, true, "ちがう", true], "候補のカード：1つなら小さな形・「（公式の予定）」と出す・行ったとは決めないと書く");
}
function onlyGroup() {
  return memoryGroups([work({ takenAt: "2026-05-03T12:00" }), work({ takenAt: "2026-05-03T13:00" })])[0];
}

function runYearCalcTests() {
  console.log("--- v445 写真：年間のまとめの計算 ---");
  const list = [
    work({ takenAt: "2026-01-04T10:00" }),
    work({ takenAt: "2026-10-15T19:00", eventName: "公演A", liveId: "live-a" }),
    work({ takenAt: "2026-10-15T19:30", kind: "video", eventName: "公演A", liveId: "live-a" }),
    work({ takenAt: "2026-10-20T10:00", favorite: true }),
    work({ date: "2025-12-24" }),
    work({ createdAt: new Date(2024, 6, 1, 12).getTime() }), // 撮影日の無い古い形（保存した日で数える）
  ];
  assertEqual([yearsWithMemories(list), defaultReviewYear(list), defaultReviewYear([])], [["2026", "2025", "2024"], "2026", ""], "写真のある年（新しい年から）・入口に出す年＝いちばん新しい年・写真なしは出さない");
  const months = monthCounts(list, 2026);
  assertEqual([months.length, months[0].total, months[9].total, months[9].videos, months[11].total], [12, 1, 3, 1, 0], "月ごとの数（12か月・動画も数える）");
  const info = yearHighlights(list, "2026");
  assertEqual([info.first?.day, info.last?.day, info.lives.map((group) => group.live.title), info.favorites.length, info.busiestMonth], ["2026-01-04", "2026-10-20", ["公演A"], 1, 10], "その年の最初と最後の日・まとめたライブ・お気に入り・いちばん多い月");
  assertEqual(yearHighlights(list, "2024").first?.day, "2024-07-01", "撮影日の無い前の形の写真も、保存した日で入る");
  assertEqual(yearStatItems({ photos: 3, videos: 0, days: 2, lives: 0, seichiSpots: 0 }).map((item) => item.id), ["photos", "days"], "0 の数は並べない（寂しく見せない）");
}

const fakeApi = (works, pushed) => ({
  videoEnabled: true, storyEnabled: true, nav: {}, isCurrent: () => true, push: (mode, args) => pushed.push([mode, args]), aboutStudio: () => null,
  loadAllWorks: async () => works, listAlbums: async () => [], hasSeichiPhotos: async () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
  openViewer: () => {}, openPlayer: (list, mode, title) => pushed.push(["player", { count: list.length, mode, title }]), startFromFiles: () => {}, updateWorks: async (ids) => ids.length,
  loadCalendar: async () => CAL,
  pickInput: (label, { id }) => { const input = document.createElement("label"); const inner = document.createElement("input"); inner.id = id; input.append(inner, label); return input; },
});

async function render(fn, works, until, args) {
  const pushed = [];
  const box = document.createElement("div");
  fn(box, fakeApi(works, pushed), args);
  for (let i = 0; i < 150 && !until(box); i += 1) await wait(20);
  return { box, pushed };
}

async function runHomeTests() {
  console.log("--- v445 写真：ホームの加工の入口・ふり返りの入口・小さな候補 ---");
  await withStorage([LIVE_SUGGEST_KEY], async () => {
    localStorage.removeItem(LIVE_SUGGEST_KEY);
    const empty = await render(renderPhotoHome, [], (box) => box.querySelector("#ps-hub-play-empty"));
    const top = empty.box.querySelector(".ps-home-top");
    assertEqual([Boolean(top?.querySelector("#ps-home-decorate")), Boolean(empty.box.querySelector("#ps-home-year")), Boolean(empty.box.querySelector("#ps-top-more #ps-hub-decorate"))], [true, false, true], "0件：加工の入口は上の行にも（下の行も残す）・ふり返りの入口は出さない");
    empty.box.querySelector("#ps-home-decorate").click();
    assertEqual(empty.pushed.at(-1)?.[0], "decorateHome", "上の［加工］で推しフォトスタジオへ（1回）");
    const one = await render(renderPhotoHome, [work({ takenAt: "2026-05-03T12:00" })], (box) => box.querySelector("#ps-home-year") && box.querySelector("#ps-live-suggest"));
    const order = [...one.box.querySelector(".ps-home-top").children].map((node) => node.id);
    assertEqual([order.indexOf("ps-home-decorate") > order.indexOf("ps-home-album-open"), order.indexOf("ps-home-decorate") < order.indexOf("ps-home-add-files") || order.includes("ps-home-top-add") === false], [true, true], "上の行：アルバムの名前 → ［加工］ → ［＋ 追加］");
    assertEqual([one.box.querySelector("#ps-home-year")?.dataset.year, one.box.querySelector("#ps-home-year b")?.textContent, one.box.querySelector("#ps-live-suggest")?.classList.contains("is-compact"), /公式の予定/.test(one.box.querySelector("#ps-live-suggest")?.textContent ?? "")], ["2026", "2026年のふり返り", true, true], "1件でも：思い出の列に［2026年のふり返り］・カレンダーのお話し会が小さな候補に");
    one.box.querySelector("#ps-home-year").click();
    assertEqual(one.pushed.at(-1), ["yearReview", { year: "2026" }], "ふり返りの入口は1回で開く");
  });
}

async function runYearScreenTests() {
  console.log("--- v445 写真：1年のふり返りの画面 ---");
  const none = await render(renderYearReview, [], (box) => box.querySelector("#ps-year-empty"));
  assertEqual([Boolean(none.box.querySelector("#ps-year-empty")), Boolean(none.box.querySelector("#ps-year-add"))], [true, true], "写真が無い：何がまとまるかの説明と［追加］");
  const few = Array.from({ length: YEAR_FEW - 1 }, (_, i) => work({ takenAt: `2026-0${i + 1}-10T10:00` }));
  const small = await render(renderYearReview, few, (box) => box.querySelector("#ps-year-head"));
  assertEqual([Boolean(small.box.querySelector("#ps-year-few")), small.box.querySelectorAll("#ps-year-few .ps-year-thumb").length, Boolean(small.box.querySelector("#ps-year-months")), Boolean(small.box.querySelector("#ps-year-hint")), small.box.querySelector("#ps-year-years")?.hidden], [true, YEAR_FEW - 1, false, true, true], "少ない年：月の棒の代わりに写真を全部並べる・増えると何が出るかの一言・年が1つなら年の切り替えは出さない");
  const many = [
    ...Array.from({ length: 30 }, (_, i) => work({ takenAt: `2026-10-15T19:${String(i).padStart(2, "0")}`, eventName: "公演A", liveId: "live-a", favorite: i < 2 })),
    ...Array.from({ length: 5 }, () => work({ takenAt: "2026-03-01T10:00" })),
    ...Array.from({ length: 4 }, () => work({ takenAt: "2025-08-05T10:00" })),
  ];
  const big = await render(renderYearReview, many, (box) => box.querySelector("#ps-year-months"), { year: "2026" });
  const q = (s) => big.box.querySelector(s);
  assertEqual([q("#ps-year-title")?.textContent, big.box.querySelectorAll(".ps-year-bar").length, /10月/.test(q("#ps-year-months .ps-home-section-title")?.textContent ?? ""), q("#ps-year-first b")?.textContent, q("#ps-year-last b")?.textContent, big.box.querySelectorAll("#ps-year-lives .ps-home-memory").length, big.box.querySelectorAll("#ps-year-favs .ps-year-thumb").length], ["2026年の思い出", 12, true, "3月1日", "公演A", 1, 2], "多い年：12か月の棒・いちばん多い月・最初と最後・ライブの思い出・お気に入り");
  q("#ps-year-play").click();
  q("#ps-year-album").click();
  assertEqual([big.pushed.at(-2)?.[1].count, big.pushed.at(-2)?.[1].mode, big.pushed.at(-1)], [35, "slideshow", ["album", { year: "2026" }]], "この年を再生（35枚）・アルバムでその年を全部見る");
  q("#ps-year-lives .ps-home-memory").click();
  assertEqual([big.pushed.at(-1)?.[0], big.pushed.at(-1)?.[1].live?.title, big.pushed.at(-1)?.[1].memory], ["album", "公演A", true], "ライブの思い出を押すと、その公演の思い出のページ");
  q('#ps-year-years [data-year="2025"]').click();
  assertEqual([q("#ps-year-title")?.textContent, q('#ps-year-years [aria-checked="true"]')?.dataset.year, Boolean(q("#ps-year-few"))], ["2025年の思い出", "2025", true], "年の切り替え（写真のある年だけ）");
}

export async function runPhotoV445Tests() {
  await runCalendarTests();
  runYearCalcTests();
  await runHomeTests();
  await runYearScreenTests();
}
