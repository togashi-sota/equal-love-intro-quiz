// 【2026-12-14 v449 ops3・N1】自動更新の「前のデータの読み込み」と「今回の取得」を、場合ごとに分けて確かめるテスト。
// 場合：取得失敗（fetch-failed）・空データ（empty）・破損データ（corrupt）・部分的な取得成功（partial）・本当に無い（absent＝404）・正常（ok）
// どの場合も「失敗した取得の結果で、正常なデータを上書きしない」ことを、NEWS・YouTube・カレンダー・CD（DISCOGRAPHY）で確かめる。
// 公式サイト・GitHub・YouTube には繋がない（fetch はテストの中の偽物。HTML はテストの中で作ったダミー）。
import { MEMBERS } from "../js/data/members.js";
import {
  NEWS_PREVIOUS_STATE,
  assessNewsPrevious,
  attachReleaseContents,
  buildOfficialNewsData,
  checkNewsPublication,
  classifyNewsFetch,
  decideNewsPublication,
  parseNewsListHtml,
} from "../js/officialNewsCore.js";
import { validateOfficialNewsData } from "../js/officialNewsData.js";
import { assessYoutubePrevious, buildYoutubePublishedData, checkYoutubePublication, classifyYoutubeFetch, decideYoutubePublication } from "../js/youtubeRefreshCore.js";
import { buildCalendarData, checkCalendarPublication, decideCalendarPublication, mergePreviousSources, parseScheduleMonthHtml, daysInMonth, toStoredCalendarData, validateCalendarData } from "../js/calendarCore.js";
import { PREVIOUS_KIND, PREVIOUS_STATE, classifyPreviousContent, readPreviousJson, readPreviousText } from "../scripts/lib/previousData.mjs";
import { assessCalendarSource, calendarEmptyFetchError, classifyCalendarFetch, decideCalendarPrevious } from "../scripts/lib/calendarPrevious.mjs";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const NOW = new Date("2026-12-14T03:00:00.000Z"); // 日本時間 2026-12-14 12:00
const DAY = 24 * 60 * 60 * 1000;
const memberIds = new Set(MEMBERS.map((member) => member.id));
const noSleep = async () => {};

// 偽の fetch（本文を文字で返す）：数字＝その HTTP の状態、"throw"＝通信の失敗、文字列＝200 でその本文、オブジェクト＝200 で JSON
function fakeTextFetch(sequence) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const next = sequence[Math.min(calls.length - 1, sequence.length - 1)];
    if (next === "throw") throw Object.assign(new Error("通信の失敗"), { name: "TypeError" });
    if (typeof next === "number") return { ok: next >= 200 && next < 300, status: next, headers: { get: () => null }, text: async () => "" };
    const body = typeof next === "string" ? next : JSON.stringify(next);
    return { ok: true, status: 200, headers: { get: () => null }, text: async () => body };
  };
  return { impl, calls };
}
const read = (sequence) => readPreviousJson("https://example.test/data/x.json", { fetchImpl: fakeTextFetch(sequence).impl, sleep: noSleep, now: () => 1 });

// ---- NEWS のダミー ----
function newsPage(startId, date, count = 10) {
  const lis = Array.from({ length: count }, (_, index) => `<li><a href="/news/detail/${startId - index}" class="clearfix"><div class="text"><p class="date"><span class="cat7">メディア</span>${date}</p><p class="tit">【出演情報】ダミー番組${startId - index}</p></div></a></li>`).join("\n");
  return `<ul class="infoList">${lis}<div id="next"><a href="/news/?page=2"></a></div></ul>`;
}
const DUMMY_RELEASES = Array.from({ length: 8 }, (_, index) => ({ sourceId: 9001 + index, title: `ダミー作品${index + 1}`, kind: "SINGLE", releaseOn: "2027-01-01", url: `https://equal-love.jp/discography/detail/${9001 + index}/` }));
// 前に公開したデータ：記事110件（公式の一覧の5ページ＝50件より多い）・CD の確認待ちの候補8件
function publishedNews110() {
  const raw = Array.from({ length: 11 }, (_, page) => newsPage(12600 - page * 10, `2026.12.${String(13 - page).padStart(2, "0")}`)).flatMap((html) => parseNewsListHtml(html).items);
  return buildOfficialNewsData({ fetchedRaw: raw, previous: null, discographyItems: DUMMY_RELEASES, now: new Date(NOW.getTime() - DAY), pagesRead: 11 }).data;
}
// 今回、公式の一覧の1〜pages ページから読めた分（新しい1件を含む）
function todaysRaw(pages = 5) {
  const fresh = parseNewsListHtml(newsPage(12601, "2026.12.14", 1)).items;
  const list = Array.from({ length: pages }, (_, page) => newsPage(12600 - page * 10, `2026.12.${String(13 - page).padStart(2, "0")}`));
  return [...fresh, ...list.flatMap((html) => parseNewsListHtml(html).items)].slice(0, pages * 10);
}
// 1回分の NEWS の流れ（スクリプトと同じ順：前のデータを判定 → 組み立て → 検査 → 判断）
function runNews({ previousRead, fetchedRaw = todaysRaw(), firstPageCount = 10, problems = [], fetchError = null, partialError = null, discographyItems = DUMMY_RELEASES, discographyError = null, hold = true }) {
  const assessed = assessNewsPrevious(previousRead, { now: NOW, memberIds });
  if (hold && ["unreadable", "invalid", "empty"].includes(assessed.state)) {
    const decision = decideNewsPublication({ fresh: { ok: false, error: "前に公開したデータが読めないので、今回は取得しない" }, previous: null, now: NOW, memberIds, previousState: assessed.state, previousDetail: assessed.detail, holdIfPreviousUnreadable: true });
    return { assessed, decision, fetchKind: classifyNewsFetch({ error: "前に公開したデータが読めないので、今回は取得しない" }) };
  }
  let fresh;
  let check = null;
  let built = null;
  if (fetchError) fresh = { ok: false, error: fetchError };
  else {
    built = buildOfficialNewsData({ fetchedRaw, previous: assessed.previous, discographyItems, discographyError, now: NOW, pagesRead: 5, partialError });
    check = checkNewsPublication({ data: built.data, firstPageCount, problems, previous: assessed.previous, now: NOW, memberIds });
    fresh = check.ok ? { ok: true, data: built.data } : { ok: false, error: check.errors.join("／") };
  }
  const decision = decideNewsPublication({ fresh, previous: assessed.previous, now: NOW, memberIds, previousState: assessed.state, previousDetail: assessed.detail, holdIfPreviousUnreadable: hold });
  const fetchKind = classifyNewsFetch({ error: fetchError, firstPageCount, check, partialError, discographyError: discographyError ?? built?.report?.discographyGuard ?? null });
  return { assessed, decision, fetchKind, built };
}

// ---- 1. 共通の読み方：5つの場合を分ける ----
export async function runAutoPreviousKindTests() {
  assertEqual([(await read([{ items: [1] }])).kind, (await read([{ items: [1] }])).state], [PREVIOUS_KIND.OK, PREVIOUS_STATE.OK], "読み方：200 で JSON → 正常（ok）");
  assertEqual((await read([404])).kind, PREVIOUS_KIND.ABSENT, "読み方：404 → 本当に無い（absent）");
  assertEqual([(await read([503])).kind, (await read([503])).state], [PREVIOUS_KIND.FETCH_FAILED, PREVIOUS_STATE.UNREADABLE], "読み方：5xx が続く → 取得失敗（fetch-failed・読めない）");
  assertEqual((await read(["throw"])).kind, PREVIOUS_KIND.FETCH_FAILED, "読み方：通信の失敗 → 取得失敗");
  assertEqual([(await read([""])).kind, (await read(["  \n"])).state], [PREVIOUS_KIND.EMPTY, PREVIOUS_STATE.UNREADABLE], "読み方：200 だが本文が空 → 空データ（empty・読めない。「無い」とは決めない）");
  assertEqual([(await read(["{壊れた"])).kind, (await read(['{"items":[1,'])).state], [PREVIOUS_KIND.CORRUPT, PREVIOUS_STATE.UNREADABLE], "読み方：JSON が壊れている・途中で切れている → 破損データ（corrupt）");
  assertEqual((await read([503, 503, 503, 404])).kind, PREVIOUS_KIND.FETCH_FAILED, "読み方：1回目が 5xx・キャッシュを通さない2回目が 404 → 取得失敗のまま（無いとは決めない）");
  assertEqual((await read([503, 503, 503, { items: [1] }])).kind, PREVIOUS_KIND.OK, "読み方：1回目が 5xx でも、キャッシュを通さずに読めれば正常");
  assertEqual([readPreviousText("").kind, readPreviousText("{").kind, readPreviousText(null).kind, readPreviousText('{"a":1}').kind], [PREVIOUS_KIND.EMPTY, PREVIOUS_KIND.CORRUPT, PREVIOUS_KIND.ABSENT, PREVIOUS_KIND.OK], "読み方（ファイル）：空／壊れている／無い／読めた");
  const zero = classifyPreviousContent({ state: "ok", kind: "ok", data: { items: [] }, detail: "読めた" }, (data) => data.items.length);
  assertEqual([zero.state, zero.kind, zero.data], [PREVIOUS_STATE.UNREADABLE, PREVIOUS_KIND.EMPTY, null], "読み方：読めたが中身が0件 → 空データ");
  assertEqual(classifyPreviousContent({ state: "ok", kind: "ok", data: { items: [1] } }, (data) => data.items.length).kind, PREVIOUS_KIND.OK, "読み方：中身があれば正常のまま");
}

// ---- 2. NEWS：前のデータの場合ごと ----
export async function runAutoPreviousNewsKindTests() {
  const previous = publishedNews110();
  assertEqual([previous.items.length, previous.candidates.length, validateOfficialNewsData(previous, { now: NOW, memberIds }).ok], [110, 8, true], "準備：前に公開したデータは記事110件・CD の候補8件で形が正しい");
  // 正常
  let r = runNews({ previousRead: { state: "ok", kind: "ok", data: previous } });
  assertEqual([r.assessed.kind, r.decision.action, r.decision.data.items.length, r.fetchKind], ["ok", "write-fresh", 111, "ok"], "NEWS 正常：50件だけ読んでも古い記事は残る（110＋1）");
  // 取得失敗・空データ・破損データ（どれも hold。公開しない＝公開中の110件はそのまま）
  for (const [label, sequence, kind] of [["取得失敗（5xx）", [503], "fetch-failed"], ["取得失敗（通信）", ["throw"], "fetch-failed"], ["空データ（本文が空）", [""], "empty"], ["空データ（記事0件）", [{ ...previous, items: [] }], "empty"], ["破損データ（壊れた JSON）", ["{壊れた"], "corrupt"]]) {
    r = runNews({ previousRead: await read(sequence) });
    assertEqual([r.assessed.kind, r.decision.action, r.decision.hold, r.decision.alert, r.decision.data], [kind, "hold", true, true, null], `NEWS 前のデータが${label} → 作り直さず hold（書かない・知らせる。公開中の110件を50件で上書きしない）`);
  }
  // 破損データ（形が合わず、直しても9割残らない）
  const mostlyBroken = { ...previous, items: previous.items.map((item, index) => (index < 30 ? { ...item, publishedOn: "壊れた" } : item)) };
  r = runNews({ previousRead: { state: "ok", kind: "ok", data: mostlyBroken } });
  assertEqual([r.assessed.state, r.assessed.kind, r.decision.action], [NEWS_PREVIOUS_STATE.INVALID, "corrupt", "hold"], "NEWS 前のデータの形が大きく壊れている → 破損データ・hold");
  // 部分的（形の合わない一部だけ）：直して引き継ぐ
  const someBroken = { ...previous, items: previous.items.map((item, index) => (index < 3 ? { ...item, memberIds: ["old-member-id"] } : index === 80 ? { ...item, url: "https://example.com/x" } : item)) };
  r = runNews({ previousRead: { state: "ok", kind: "ok", data: someBroken } });
  assertEqual([r.assessed.kind, r.decision.action, r.decision.alert, r.decision.data.items.length], ["partial", "write-fresh", true, 110], "NEWS 前のデータの一部だけ壊れている → 部分的：壊れた1件（今回の5ページより古い記事）だけ外し（109＋新しい1）、ほかは引き継ぐ・知らせる");
  // 本当に無い（404）：初回なので作ってよい（知らせる）
  r = runNews({ previousRead: await read([404]) });
  assertEqual([r.assessed.kind, r.decision.action, r.decision.alert, r.decision.data.items.length], ["absent", "write-fresh", true, 50], "NEWS 前のデータが本当に無い（404・初回）→ 読めた50件で作る（知らせる）");
  // hold を使わない今の本番のワークフローでも、黙って作り直さない
  r = runNews({ previousRead: await read([""]), hold: false });
  assertEqual([r.decision.action, r.decision.alert, r.decision.reason.includes("空")], ["write-fresh", true, true], "NEWS（今の本番のワークフロー）：空データでも作り直すが、必ず知らせる");
}

// ---- 3. NEWS：今回の取得の場合ごと（前のデータは正常） ----
export async function runAutoFetchNewsKindTests() {
  const previous = publishedNews110();
  const ok = { state: "ok", kind: "ok", data: previous };
  const kept = (r) => [r.decision.action, r.decision.data.items.length, r.decision.data.fetchedAt, r.decision.data.lastAttempt.ok];
  let r = runNews({ previousRead: ok, fetchError: "/news/ に繋がらない（TimeoutError・3回試した）" });
  assertEqual([r.fetchKind, ...kept(r)], ["fetch-failed", "write-previous", 110, previous.fetchedAt, false], "NEWS 取得失敗 → 前の110件のまま（最後に取得できた日時も前のまま・直近は失敗の印）");
  r = runNews({ previousRead: ok, fetchError: "/news/ が HTTP 404（やり直しても直らない種類）" });
  assertEqual([r.fetchKind, ...kept(r)], ["absent", "write-previous", 110, previous.fetchedAt, false], "NEWS 公式の一覧が 404（場所が変わった）→ 前の110件のまま");
  r = runNews({ previousRead: ok, fetchedRaw: [], firstPageCount: 0 });
  assertEqual([r.fetchKind, ...kept(r)], ["empty", "write-previous", 110, previous.fetchedAt, false], "NEWS 空データ（1ページ目が0件）→ 「記事が無い」と取り違えず前の110件のまま");
  r = runNews({ previousRead: ok, problems: Array.from({ length: 5 }, (_, index) => ({ sourceId: index, reason: "日付が読めない" })) });
  assertEqual([r.fetchKind, ...kept(r)], ["corrupt", "write-previous", 110, previous.fetchedAt, false], "NEWS 破損データ（読めない記事が多い＝形が変わった）→ 前の110件のまま");
  r = runNews({ previousRead: ok, fetchedRaw: todaysRaw(2), partialError: "3ページ目が読めない（HTTP 503）" });
  assertEqual([r.fetchKind, r.decision.action, r.decision.data.items.length, r.decision.data.items.filter((item) => item.id === "equal-love-news-12500").length], ["partial", "write-fresh", 111, 1], "NEWS 部分的な取得成功（3ページ目から読めない）→ 読めた分を前のデータと合わせる（読めなかった範囲の古い記事も残る：111件）");
  const dropped = buildOfficialNewsData({ fetchedRaw: todaysRaw(), previous: null, now: NOW, pagesRead: 5 }).data;
  const dropCheck = checkNewsPublication({ data: dropped, firstPageCount: 10, previous, now: NOW, memberIds });
  const dropDecision = decideNewsPublication({ fresh: { ok: dropCheck.ok, error: dropCheck.errors.join("／") }, previous, now: NOW, memberIds });
  assertEqual([classifyNewsFetch({ firstPageCount: 10, check: dropCheck }), dropDecision.action, dropDecision.data.items.length], ["drop", "write-previous", 110], "NEWS 件数の急減（110 → 50）→ 公開せず前の110件のまま");
}

// ---- 4. CD（DISCOGRAPHY。最新情報の中の確認待ちの候補） ----
export async function runAutoFetchCdKindTests() {
  const previous = publishedNews110();
  const ok = { state: "ok", kind: "ok", data: previous };
  const candidateIds = (r) => r.decision.data.candidates.map((candidate) => `${candidate.sourceId}:${candidate.firstSeenAt}`);
  const before = previous.candidates.map((candidate) => `${candidate.sourceId}:${candidate.firstSeenAt}`);
  let r = runNews({ previousRead: ok, discographyItems: null, discographyError: "/discography/ に繋がらない" });
  assertEqual([r.fetchKind, r.decision.action, candidateIds(r)], ["partial", "write-fresh", before], "CD 取得失敗 → 記事は更新し、CD の候補8件は前のまま（初めて見た日もそのまま）");
  r = runNews({ previousRead: ok, discographyItems: [] });
  assertEqual([r.fetchKind, candidateIds(r), r.built.report.discographyGuard?.includes("急減")], ["partial", before, true], "CD 空データ（作品0件）→ 作品数の急減の守りで、候補は前のまま");
  r = runNews({ previousRead: ok, discographyItems: DUMMY_RELEASES.slice(0, 3) });
  assertEqual([r.fetchKind, candidateIds(r)], ["partial", before], "CD 部分的（8件 → 3件）→ 作品数の急減の守りで、候補は前のまま");
  const withContents = { ...previous.candidates[0], contents: { typeLabel: "TYPE-A", discs: [{ disc: null, tracks: [{ no: 1, title: "ダミー曲" }] }], fetchedAt: new Date(NOW.getTime() - DAY).toISOString() } };
  assertEqual(attachReleaseContents(withContents, { ok: false, error: "収録曲が1曲も読めない（詳細未発表）" }, NOW), withContents, "CD 作品ページが壊れている・読めない → 前に読んだ収録曲のまま（空で上書きしない）");
  r = runNews({ previousRead: await read([503]) });
  assertEqual([r.decision.action, r.decision.data], ["hold", null], "CD 前のデータが読めない → 最新情報ごと hold（候補の初めて見た日をリセットしない・作品数の急減の守りが効かない日に作らない）");
  r = runNews({ previousRead: ok });
  assertEqual([r.fetchKind, candidateIds(r)], ["ok", before], "CD 正常 → 同じ候補で、初めて見た日は前のまま");
}

// ---- 5. YouTube ----
function rawVideo(id, publishedAt = "2024-01-01T09:00:00Z") {
  return { id, title: `ダミー動画 ${id}`, description: "ダミー", publishedAt, duration: "PT10M", privacyStatus: "public", liveStreaming: null };
}
function youtubeFetched(count, fetchedAt = new Date(NOW.getTime() - 60 * 1000).toISOString()) {
  const videos = Array.from({ length: count }, (_, index) => rawVideo(`dummyVid${String(index).padStart(3, "0")}`));
  return { meta: { fetchedAt, channelVideoCount: videos.length }, videos, shortsIds: [], liveIds: [], playlists: [] };
}
export async function runAutoYoutubeKindTests() {
  const previous = buildYoutubePublishedData({ fetched: youtubeFetched(20, new Date(NOW.getTime() - DAY).toISOString()), verifiedJudgments: [], previous: null, now: new Date(NOW.getTime() - DAY) }).data;
  assertEqual([previous.videos.length, checkYoutubePublication(previous, { now: NOW }).ok], [20, true], "準備：前に公開した YouTube のデータは20本で形が正しい");
  // 前のデータの場合ごと
  const assessed = {
    ok: assessYoutubePrevious({ state: "ok", kind: "ok", data: previous }, { now: NOW }),
    absent: assessYoutubePrevious(await read([404]), { now: NOW }),
    fetchFailed: assessYoutubePrevious(await read([503]), { now: NOW }),
    emptyBody: assessYoutubePrevious(await read([""]), { now: NOW }),
    emptyVideos: assessYoutubePrevious({ state: "ok", kind: "ok", data: { ...previous, videos: [] } }, { now: NOW }),
    corruptJson: assessYoutubePrevious(await read(["{壊れた"]), { now: NOW }),
    corruptShape: assessYoutubePrevious({ state: "ok", kind: "ok", data: { ...previous, videos: "壊れた" } }, { now: NOW }),
  };
  assertEqual(Object.values(assessed).map((item) => item.kind), ["ok", "absent", "fetch-failed", "empty", "empty", "corrupt", "corrupt"], "YouTube 前のデータ：正常／無い／取得失敗／空（本文が空・0本）／破損（壊れた JSON・形が合わない）を分ける");
  const failed = { ok: false, error: "API が 500" };
  for (const [name, item] of Object.entries(assessed).filter(([name]) => !["ok", "absent"].includes(name))) {
    const actions = ["push", "schedule", "dispatch"].map((trigger) => decideYoutubePublication({ trigger, fresh: failed, previous: item.previous, now: NOW, previousState: item.kind }).action);
    assertEqual(actions, ["keep-live", "keep-live", "keep-live"], `YouTube 前のデータが ${name}・取得も失敗 → データを外さず公開しない（公開中の動画を空で上書きしない）`);
  }
  assertEqual(decideYoutubePublication({ trigger: "push", fresh: failed, previous: null, now: NOW, previousState: assessed.absent.kind }).action, "publish-without-data", "YouTube 前のデータが本当に無い（404）・取得も失敗 → 今までどおり（データ無しで公開）");
  const freshOk = buildYoutubePublishedData({ fetched: youtubeFetched(21), verifiedJudgments: [], previous: null, now: NOW }).data;
  const loud = decideYoutubePublication({ trigger: "schedule", fresh: { ok: true, data: freshOk }, previous: null, now: NOW, previousState: assessed.emptyBody.kind });
  assertEqual([loud.action, loud.alert], ["publish-fresh", true], "YouTube 前のデータが空のまま取り直せた → 公開するが知らせる（件数の急減の検査が効かなかった）");
  // 今回の取得の場合ごと（前のデータは正常）：公開しないとき、前の20本のまま
  const cases = [
    ["fetch-failed", { error: "https://www.googleapis.com/youtube/v3/channels に繋がりませんでした" }, null],
    ["empty", { check: checkYoutubePublication(buildYoutubePublishedData({ fetched: youtubeFetched(0), verifiedJudgments: [], previous: null, now: NOW }).data, { now: NOW }) }, null],
    ["drop", { check: checkYoutubePublication(buildYoutubePublishedData({ fetched: youtubeFetched(5), verifiedJudgments: [], previous, now: NOW }).data, { previous, now: NOW }) }, null],
    ["corrupt", { check: { ok: false, errors: ["videos[0]：id の形"] } }, null],
  ];
  for (const [kind, facts] of cases) {
    const fetchKind = classifyYoutubeFetch(facts);
    const fresh = { ok: false, error: facts.error ?? facts.check.errors.join("／") };
    const push = decideYoutubePublication({ trigger: "push", fresh, previous: assessed.ok.previous, now: NOW, previousState: "ok" });
    const schedule = decideYoutubePublication({ trigger: "schedule", fresh, previous: assessed.ok.previous, now: NOW, previousState: "ok" });
    assertEqual([fetchKind, push.action, schedule.action], [kind, "publish-previous", "keep-live"], `YouTube 今回の取得が ${kind} → push は前の20本で公開・定期は公開しない（どちらも前のデータを上書きしない）`);
  }
  assertEqual(classifyYoutubeFetch({ check: { ok: true, errors: [] }, officialChannelError: "HTTP 503" }), "partial", "YouTube 部分的（＝LOVE 公式チャンネルの最新の動画だけ取れない）→ partial（出演図鑑は公開・公式チャンネルは前の7日以内のもの）");
  assertEqual(classifyYoutubeFetch({ check: { ok: true, errors: [] } }), "ok", "YouTube 正常");
}

// ---- 6. カレンダー ----
function monthPage(year, month, entries = {}) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (first + 6) % 7;
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push('<div class="cell"><span class="date"></span></div>');
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    const items = (entries[day] ?? []).map(([id, title]) => `<div class="live04 cat13"><a href="/schedule/detail/${id}"><div><span class="cat"> メディア</span><br><span class="tit">${title}</span></div></a></div>`).join("");
    cells.push(`<div class="cell"><span class="date">${day}</span>${items}</div>`);
  }
  return `<ul class="calendarHeader"><li><span class="year">${year}</span><span class="month">${String(month).padStart(2, "0")}</span></li></ul><div class="calendar"><div class="calendarBody"><div class="week">${cells.join("")}</div></div></div>`;
}
const monthKey = (year, month) => `${year}-${String(month).padStart(2, "0")}`;
const parsedMonth = (year, month, entries) => parseScheduleMonthHtml(monthPage(year, month, entries), monthKey(year, month));
const dayEntries = (startId, count, title = "番組") => Object.fromEntries(Array.from({ length: count }, (_, index) => [index + 1, [[startId + index, `${title}${startId + index}`]]]));
// 今回読む月（2026-11〜2027-04）。12月は予定4件
function todaysMonths({ dec = dayEntries(500, 4) } = {}) {
  const keys = [[2026, 11], [2026, 12], [2027, 1], [2027, 2], [2027, 3], [2027, 4]];
  return keys.map(([year, month]) => (year === 2026 && month === 12 ? parsedMonth(year, month, dec) : parsedMonth(year, month, {})));
}
function calendarSources() {
  const t0 = new Date("2026-11-24T00:00:00Z");
  // 土台（git、11/24）：2026年9月の予定10件
  const seed = buildCalendarData({ fetchedMonths: [parsedMonth(2026, 9, dayEntries(300, 10))], now: t0 }).data;
  // 公開中（12/13）：土台＋10月の予定5件（土台のあとに足した・今回は読まない月）＋12月の予定3件
  const live = buildCalendarData({ previous: seed, fetchedMonths: [parsedMonth(2026, 10, dayEntries(400, 5)), parsedMonth(2026, 12, dayEntries(500, 3))], now: new Date(NOW.getTime() - DAY) }).data;
  return { seed, live };
}
function runCalendar({ seed, liveSource, archiveSource, months = todaysMonths(), hold = true }) {
  const previousDecision = decideCalendarPrevious({ seed: { kind: "ok", detail: "土台" }, live: liveSource, archive: archiveSource });
  if (hold && previousDecision.hold) return { previousDecision, decision: { action: "hold", data: null, hold: true } };
  const merged = mergePreviousSources(seed, liveSource.data, archiveSource.data);
  const previous = { schema: 1, source: "test", fetchedAt: null, lastAttempt: null, coverage: null, months: merged.months, events: merged.events };
  const built = buildCalendarData({ previous, fetchedMonths: months, now: NOW });
  let check = checkCalendarPublication({ data: built.data, fetchedMonths: months, previous, now: NOW });
  const emptyError = calendarEmptyFetchError({ fetchedMonths: months, previous });
  if (emptyError) check = { ...check, ok: false, errors: [...check.errors, emptyError] };
  const decision = decideCalendarPublication({ fresh: check.ok ? { ok: true, data: built.data } : { ok: false, error: check.errors.join("／") }, previous, now: NOW });
  return { previousDecision, decision, check, built, fetchKind: classifyCalendarFetch({ check, fetchedMonths: months, report: built.report }) };
}
export async function runAutoCalendarKindTests() {
  const { seed, live } = calendarSources();
  assertEqual([seed.events.length, live.events.length, validateCalendarData(live).ok], [10, 18, true], "準備：土台10件・公開中18件（土台のあとに10月の5件・12月の3件）");
  const stored = toStoredCalendarData(live);
  // 前のデータの場合ごと（公開中・記録の枝）
  const src = {
    ok: assessCalendarSource({ state: "ok", kind: "ok", data: stored }, { label: "公開中" }),
    absent: assessCalendarSource(await read([404]), { label: "公開中" }),
    fetchFailed: assessCalendarSource(await read([503]), { label: "公開中" }),
    emptyBody: assessCalendarSource(await read([""]), { label: "公開中" }),
    emptyEvents: assessCalendarSource({ state: "ok", kind: "ok", data: { ...stored, events: [] } }, { label: "公開中" }),
    corruptJson: assessCalendarSource(await read(['{"schema":1,"events":[']), { label: "公開中" }),
    corruptShape: assessCalendarSource({ state: "ok", kind: "ok", data: { ...live, events: live.events.map((event, index) => (index < 5 ? { ...event, url: "https://example.com/x" } : event)) } }, { label: "公開中" }),
    partial: assessCalendarSource({ state: "ok", kind: "ok", data: { ...live, events: live.events.map((event) => (event.id === "els-400" ? { ...event, memberIds: ["old-member-id"] } : event)) } }, { label: "公開中" }),
  };
  assertEqual(Object.values(src).map((item) => item.kind), ["ok", "absent", "fetch-failed", "empty", "empty", "corrupt", "corrupt", "partial"], "カレンダー 前のデータ：正常／無い／取得失敗／空（本文・0件）／破損（壊れた JSON・形が大きく合わない）／部分的（1件だけ外す）を分ける");
  assertEqual([src.ok.data.events.length, src.partial.data.events.length, src.corruptShape.data], [18, 17, null], "カレンダー 部分的：形の合わない1件だけ外して17件を使う（今までは1件でもあると18件全部を捨てていた）");
  const absentArchive = { kind: "absent", data: null, detail: "記録：無い" };
  // 公開中が使えて記録の枝が無い／公開中が使えず記録の枝が使える → 正常に作る（公開中の18件より減らない）
  let r = runCalendar({ seed, liveSource: src.ok, archiveSource: absentArchive });
  assertEqual([r.previousDecision.state, r.decision.action, r.decision.data.events.length, r.fetchKind], ["ok", "write-fresh", 19, "ok"], "カレンダー 正常：公開中の18件＋12月の新しい1件＝19件");
  const archiveOk = assessCalendarSource({ state: "ok", kind: "ok", data: stored }, { label: "記録" });
  r = runCalendar({ seed, liveSource: src.fetchFailed, archiveSource: archiveOk });
  assertEqual([r.previousDecision.state, r.decision.data.events.length], ["ok", 19], "カレンダー 公開中が取得失敗でも、記録の枝（予定を減らさない）が使えれば同じ19件");
  // 公開中も記録の枝も使えない（取得失敗・空・破損）→ hold（土台だけで作り直さない）
  for (const name of ["fetchFailed", "emptyBody", "emptyEvents", "corruptJson", "corruptShape"]) {
    r = runCalendar({ seed, liveSource: src[name], archiveSource: { ...src.fetchFailed, detail: "記録：読めない" } });
    assertEqual([r.previousDecision.state, r.decision.action, r.decision.data], ["blocked", "hold", null], `カレンダー 公開中が ${name}・記録の枝も読めない → hold（土台だけのデータで公開中の18件を上書きしない）`);
  }
  // hold を使わない今の本番のワークフローだと、土台だけから作る → 10月の5件が公開から消える（これを防ぐのが hold）
  r = runCalendar({ seed, liveSource: src.fetchFailed, archiveSource: src.fetchFailed, hold: false });
  assertEqual([r.previousDecision.state, r.decision.action, r.decision.data.events.length, r.decision.data.events.some((event) => event.id === "els-400")], ["blocked", "write-fresh", 14, false], "カレンダー（今の本番のワークフロー）：公開中も記録の枝も読めないと、土台から14件で作り、10月の5件が一時的に消える（スクリプトは知らせる。ワークフローの案は hold で止める）");
  // 本当に無い（初回）→ 土台から作ってよい
  r = runCalendar({ seed, liveSource: src.absent, archiveSource: absentArchive });
  assertEqual([r.previousDecision.state, r.previousDecision.hold, r.decision.action], ["absent", false, "write-fresh"], "カレンダー 公開中も記録の枝も本当に無い（404・初回）→ 土台から作る");
  r = runCalendar({ seed, liveSource: src.partial, archiveSource: absentArchive });
  assertEqual([r.previousDecision.state, r.decision.action, r.decision.data.events.length], ["partial", "write-fresh", 18], "カレンダー 公開中が部分的（土台に無い1件を外した）→ 17件＋12月の新しい1件で作る（知らせる。外れた1件は記録の枝が残す）");

  // 今回の取得の場合ごと（前のデータは正常）：どれも公開中の18件を減らさない
  const failedMonths = todaysMonths().map((month) => (month.monthKey === "2026-12" ? { ok: false, monthKey: "2026-12", items: [], problems: [], error: "HTTP 503" } : month));
  r = runCalendar({ seed, liveSource: src.ok, archiveSource: absentArchive, months: failedMonths });
  assertEqual([r.fetchKind, r.decision.action, r.decision.data.events.length, r.decision.data.lastAttempt.ok], ["fetch-failed", "write-previous", 18, false], "カレンダー 取得失敗（今月が読めない）→ 前の18件のまま（直近は失敗の印）");
  r = runCalendar({ seed, liveSource: src.ok, archiveSource: absentArchive, months: todaysMonths({ dec: {} }) });
  assertEqual([r.fetchKind, r.decision.action, r.decision.data.events.length, r.decision.data.events.filter((event) => event.missing).length, r.decision.data.lastAttempt.ok], ["empty", "write-previous", 18, 0, false], "カレンダー 空データ（読んだ月が全部0件・前は12月に3件）→ 取得の失敗として前の18件のまま（「見当たらない」の印を付けて隠さない）");
  assertEqual(calendarEmptyFetchError({ fetchedMonths: [parsedMonth(2026, 12, {})], previous: live }), null, "カレンダー 1か月だけ0件は今までどおり（本当の中止・移動もあるので、前が5件以上の月だけ前のまま）");
  const otherFailed = todaysMonths().map((month) => (month.monthKey === "2027-02" ? { ok: false, monthKey: "2027-02", items: [], problems: [], error: "HTTP 503" } : month));
  r = runCalendar({ seed, liveSource: src.ok, archiveSource: absentArchive, months: otherFailed });
  assertEqual([r.fetchKind, r.decision.action, r.decision.data.events.length], ["partial", "write-fresh", 19], "カレンダー 部分的な取得成功（今月は読めて2月だけ読めない）→ 読めた月だけ更新し、読めない月は前のまま");
  const shrunk = { ...r.built.data, events: r.built.data.events.slice(0, 12) };
  const dropCheck = checkCalendarPublication({ data: shrunk, fetchedMonths: todaysMonths(), previous: live, now: NOW });
  assertEqual([classifyCalendarFetch({ check: dropCheck, fetchedMonths: todaysMonths() }), decideCalendarPublication({ fresh: { ok: false, error: dropCheck.errors.join("／") }, previous: live, now: NOW }).data.events.length], ["drop", 18], "カレンダー 予定の数が減った → 公開せず前の18件のまま");
  const broken = { ...r.built.data, events: r.built.data.events.map((event, index) => (index === 0 ? { ...event, title: "" } : event)) };
  const brokenCheck = checkCalendarPublication({ data: broken, fetchedMonths: todaysMonths(), previous: live, now: NOW });
  assertEqual([classifyCalendarFetch({ check: brokenCheck, fetchedMonths: todaysMonths() }), decideCalendarPublication({ fresh: { ok: false, error: "x" }, previous: live, now: NOW }).data.events.length], ["corrupt", 18], "カレンダー 破損データ（形の検査に通らない）→ 公開せず前の18件のまま");
}

// ---- 7. スクリプトとワークフローの案のつなぎ ----
export async function runAutoPreviousV449WiringTests() {
  const news = await fetchText("./scripts/news/refresh-news.mjs");
  const youtube = await fetchText("./scripts/youtube/refresh.mjs");
  const calendar = await fetchText("./scripts/calendar/refresh-calendar.mjs");
  assertEqual([news.includes("core.classifyNewsFetch("), news.includes("previous_kind: previousAssessed.kind, fetch: fetchKind")], [true, true], "NEWS のスクリプト：前のデータと今回の取得の区別を出力する");
  assertEqual([youtube.includes("assessYoutubePrevious("), youtube.includes("previousState: previousAssessed.kind"), youtube.includes("fetch: fetchKind")], [true, true, true], "YouTube のスクリプト：空・破損の前のデータも判断に渡し、区別を出力する");
  assertEqual(
    [calendar.includes("readPreviousJson(") && calendar.includes("assessCalendarSource("), calendar.includes("decideCalendarPrevious("), calendar.includes('hasFlag("--hold-if-previous-unreadable")'), calendar.includes('if (holdNow) throw new Error('), calendar.includes("previous_live: liveSource.kind")],
    [true, true, true, true, true],
    "カレンダーのスクリプト：公開中・記録の枝を共通の読み方で読み、使えないときは hold を選べる（公式サイトにも行かない）"
  );
  assertEqual(calendar.includes("const live = valid(await loadPreviousLive());"), false, "カレンダーのスクリプト：1件でも形が合わないと全部捨てる古い読み方は使わない");
}

// ワークフローの案（このブランチだけ。本番に出すのは本人の許可のあと）
export async function runAutoPreviousV449WorkflowTests() {
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const calendarStep = workflow.slice(workflow.indexOf("id: calendar\n"), workflow.indexOf("- name:", workflow.indexOf("id: calendar\n")));
  assertEqual(calendarStep.includes("--hold-if-previous-unreadable"), true, "ワークフロー案：カレンダーの手順に hold を使う指定を付ける");
  const keepStep = workflow.slice(workflow.indexOf("id: calendar_keep"), workflow.indexOf("- name:", workflow.indexOf("id: calendar_keep")));
  assertEqual([keepStep.includes('[ "$CALENDAR_PREVIOUS" = "absent" ] && node scripts/calendar/refresh-calendar.mjs --seed-only'), keepStep.includes("d.events.length>0"), keepStep.includes("block=true")], [true, true, true], "ワークフロー案：土台だけで作るのは本当に無い（初回）ときだけ。入れ直せないときは公開を止める印");
  const publishStep = workflow.slice(workflow.indexOf("id: publish\n"), workflow.indexOf("# 【2026-11-03追加・R11 D】ここまで"));
  assertEqual([publishStep.includes("CALENDAR_BLOCK: ${{ steps.calendar_keep.outputs.block }}"), publishStep.indexOf('"$CALENDAR_BLOCK" != "false"') > 0 && publishStep.indexOf('"$CALENDAR_BLOCK" != "false"') < publishStep.indexOf('elif [ "$YOUTUBE_DEPLOY" = "true" ]')], [true, true], "ワークフロー案：カレンダーの前のデータを入れ直せないときは、ほかが新しくても公開しない");
  const newsKeep = workflow.slice(workflow.indexOf("id: news_keep"), workflow.indexOf("- name:", workflow.indexOf("id: news_keep")));
  assertEqual(newsKeep.includes("d.items.length>0"), true, "ワークフロー案：最新情報の入れ直しも、0件のデータは使わない");
  // 権限・トリガーは変えていない（段階3 の SHA の行は別のテスト）
  // 【v467 wf14】戻しの試しだけの仕事（safecopy_test・読むだけ）を足した版は、仕事ごとが4つ（2段目が v466 のままの版では3つ）
  const jobPermissions = /^ {2}safecopy_test:\s*$/m.test(workflow) ? 4 : 3;
  assertEqual([workflow.includes("permissions:\n  contents: read"), (workflow.match(/permissions:/g) ?? []).length], [true, 1 + jobPermissions], "ワークフロー案：権限の書き方は今までと同じ（全体 contents: read・仕事ごとの3つ。v467 は戻しの試しの仕事を足して4つ）");
}

export async function runAutoPreviousV449Tests() {
  console.log("--- 自動更新：取得失敗・空データ・破損データ・部分的な取得成功・404 を分け、正常なデータを上書きしない（v449 ops3・N1） ---");
  await runAutoPreviousKindTests();
  await runAutoPreviousNewsKindTests();
  await runAutoFetchNewsKindTests();
  await runAutoFetchCdKindTests();
  await runAutoYoutubeKindTests();
  await runAutoCalendarKindTests();
  await runAutoPreviousV449WiringTests();
  await runAutoPreviousV449WorkflowTests();
}
