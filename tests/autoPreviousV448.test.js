// 【2026-12-14 v448 ops2・N1】自動更新で「前に公開したデータ」が読めないときに、古い記事を落とさないことのテスト。
// - 「無い（404）」と「読めない（通信の失敗・5xx・壊れた JSON）」を分ける（scripts/lib/previousData.mjs）
// - 最新情報（NEWS）：読めないときは作り直さず hold（ワークフローが公開を止める）。形の合わない一部だけなら直して引き継ぐ。
//   空の結果・件数の急減では前のデータが残る
// - YouTube：前のデータが読めず取得も失敗 → データを外して公開しない（keep-live）。0本は公開しない
// 公式サイト・GitHub・YouTube には繋がない（fetch はテストの中の偽物）。
import { MEMBERS } from "../js/data/members.js";
import {
  NEWS_PREVIOUS_STATE,
  assessNewsPrevious,
  buildOfficialNewsData,
  checkNewsPublication,
  decideNewsPublication,
  parseNewsListHtml,
  salvageOfficialNewsPrevious,
} from "../js/officialNewsCore.js";
import { validateOfficialNewsData } from "../js/officialNewsData.js";
import { buildYoutubePublishedData, checkYoutubePublication, decideYoutubePublication } from "../js/youtubeRefreshCore.js";
import { PREVIOUS_STATE, cacheBustedUrl, readPreviousJson, readPreviousText } from "../scripts/lib/previousData.mjs";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const NOW = new Date("2026-12-14T03:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const memberIds = new Set(MEMBERS.map((member) => member.id));
const noSleep = async () => {};

// 偽の fetch：順に返す（数字＝その HTTP の状態、"throw"＝通信の失敗、"broken"＝200 だが JSON が壊れている、オブジェクト＝200 で JSON）
function fakeFetch(sequence) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const next = sequence[Math.min(calls.length - 1, sequence.length - 1)];
    if (next === "throw") throw Object.assign(new Error("通信の失敗"), { name: "TypeError" });
    if (next === "broken") return { ok: true, status: 200, headers: { get: () => null }, json: async () => JSON.parse("{壊れた") };
    if (typeof next === "number") return { ok: next >= 200 && next < 300, status: next, headers: { get: () => null }, json: async () => ({}) };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => next };
  };
  return { impl, calls };
}

// ダミーの公式の一覧のページ（公式の形と同じ）
function newsPage(startId, date, count = 10) {
  const lis = Array.from({ length: count }, (_, index) => `<li><a href="/news/detail/${startId - index}" class="clearfix"><div class="text"><p class="date"><span class="cat7">メディア</span>${date}</p><p class="tit">【出演情報】ダミー番組${startId - index}</p></div></a></li>`).join("\n");
  return `<ul class="infoList">${lis}<div id="next"><a href="/news/?page=2"></a></div></ul>`;
}

// 前に公開したデータ：110件（11ページ分。公式の一覧の5ページ＝50件より多い）
function publishedNews110() {
  const pages = Array.from({ length: 11 }, (_, page) => newsPage(12600 - page * 10, `2026.12.${String(13 - page).padStart(2, "0")}`));
  const raw = pages.flatMap((html) => parseNewsListHtml(html).items);
  return buildOfficialNewsData({ fetchedRaw: raw, previous: null, now: new Date(NOW.getTime() - DAY), pagesRead: 11 }).data;
}

// 今回、公式の一覧から読めた分（新しい1件 ＋ 上の5ページ分の一部＝合わせて50件）
function todaysRaw() {
  const fresh = parseNewsListHtml(newsPage(12601, "2026.12.14", 1)).items;
  const pages = Array.from({ length: 5 }, (_, page) => newsPage(12600 - page * 10, `2026.12.${String(13 - page).padStart(2, "0")}`));
  return [...fresh, ...pages.flatMap((html) => parseNewsListHtml(html).items)].slice(0, 50);
}

export async function runAutoPreviousReadTests() {
  // ---- 読み方：無い／読めない を分ける ----
  const data = { schema: 1, items: [] };
  let fake = fakeFetch([data]);
  let read = await readPreviousJson("https://example.test/data/x.json", { fetchImpl: fake.impl, sleep: noSleep });
  assertEqual([read.state, read.data, fake.calls.length], [PREVIOUS_STATE.OK, data, 1], "前のデータ：200 なら読めた（1回だけ）");
  fake = fakeFetch([404]);
  read = await readPreviousJson("https://example.test/data/x.json", { fetchImpl: fake.impl, sleep: noSleep });
  assertEqual([read.state, fake.calls.length], [PREVIOUS_STATE.ABSENT, 2], "前のデータ：404 は、待ってもう1回だけ確かめ、2回とも 404 なら「無い」（v451 ops：一時的な 404 で作り直さない）");
  fake = fakeFetch([410]);
  assertEqual((await readPreviousJson("https://example.test/x.json", { fetchImpl: fake.impl, sleep: noSleep })).state, PREVIOUS_STATE.ABSENT, "前のデータ：410 も「無い」");
  fake = fakeFetch([503, 503, 503, 503, 503]);
  read = await readPreviousJson("https://example.test/data/x.json", { fetchImpl: fake.impl, sleep: noSleep });
  assertEqual([read.state, fake.calls.length], [PREVIOUS_STATE.UNREADABLE, 5], "前のデータ：5xx が続く → 「読めない」（無いとは決めない）。3回＋キャッシュを通さずに2回");
  fake = fakeFetch(["throw", "throw", "throw", "throw", "throw"]);
  assertEqual((await readPreviousJson("https://example.test/x.json", { fetchImpl: fake.impl, sleep: noSleep })).state, PREVIOUS_STATE.UNREADABLE, "前のデータ：通信の失敗が続く → 「読めない」");
  fake = fakeFetch(["broken", "broken"]);
  assertEqual((await readPreviousJson("https://example.test/x.json", { fetchImpl: fake.impl, sleep: noSleep })).state, PREVIOUS_STATE.UNREADABLE, "前のデータ：JSON が壊れている → 「読めない」");
  fake = fakeFetch([503, 503, 503, data]);
  read = await readPreviousJson("https://example.test/data/x.json", { fetchImpl: fake.impl, sleep: noSleep, now: () => 1234 });
  assertEqual([read.state, fake.calls[0], fake.calls.at(-1)], [PREVIOUS_STATE.OK, "https://example.test/data/x.json?previous-check=1234", "https://example.test/data/x.json"], "前のデータ：1回目はキャッシュを通さない URL。読めなくても、配信の写し（ふつうの URL）で読めれば使う（v451 ops で順番を入れかえた）");
  fake = fakeFetch([503, 503, 503, 404]);
  assertEqual((await readPreviousJson("https://example.test/x.json", { fetchImpl: fake.impl, sleep: noSleep })).state, PREVIOUS_STATE.UNREADABLE, "前のデータ：1回目が 5xx・2回目が 404 → 「読めない」のまま（無いとは決めない）");
  assertEqual(cacheBustedUrl("https://a.test/x.json?a=1", 5), "https://a.test/x.json?a=1&previous-check=5", "キャッシュ避けの URL：? があれば & でつなぐ");
  assertEqual([readPreviousText(null).state, readPreviousText("{").state, readPreviousText('{"a":1}').state], [PREVIOUS_STATE.ABSENT, PREVIOUS_STATE.UNREADABLE, PREVIOUS_STATE.OK], "前のデータ（ファイル）：無い／壊れている／読めた");
}

export async function runAutoPreviousNewsTests() {
  const previous = publishedNews110();
  assertEqual([previous.items.length, validateOfficialNewsData(previous, { now: NOW, memberIds }).ok], [110, true], "準備：前に公開したデータは110件で形が正しい");
  const raw = todaysRaw();

  // ---- 読めたとき：古い60件も残る（今までどおり） ----
  const ok = assessNewsPrevious({ state: "ok", data: previous }, { now: NOW, memberIds });
  const built = buildOfficialNewsData({ fetchedRaw: raw, previous: ok.previous, now: NOW, pagesRead: 5 });
  const check = checkNewsPublication({ data: built.data, firstPageCount: 10, previous: ok.previous, now: NOW, memberIds });
  const decided = decideNewsPublication({ fresh: { ok: check.ok, data: built.data }, previous: ok.previous, now: NOW, memberIds, previousState: ok.state, holdIfPreviousUnreadable: true });
  assertEqual([ok.state, decided.action, decided.alert, decided.data.items.length], [NEWS_PREVIOUS_STATE.OK, "write-fresh", false, 111], "NEWS：前のデータが読めた → 50件だけ読んでも、古い記事は残る（110＋新しい1＝111）");

  // ---- 読めないとき（N1）：作り直さない ----
  const unreadable = assessNewsPrevious({ state: "unreadable", data: null, detail: "HTTP 503" }, { now: NOW, memberIds });
  const rebuilt = buildOfficialNewsData({ fetchedRaw: raw, previous: null, now: NOW, pagesRead: 5 });
  const held = decideNewsPublication({ fresh: { ok: true, data: rebuilt.data }, previous: null, now: NOW, memberIds, previousState: unreadable.state, previousDetail: unreadable.detail, holdIfPreviousUnreadable: true });
  assertEqual([unreadable.state, held.action, held.hold, held.alert, held.data], [NEWS_PREVIOUS_STATE.UNREADABLE, "hold", true, true, null], "NEWS：前のデータが読めない → 取り直せても50件で作り直さず hold（公開を止める・知らせる）");
  assertEqual(held.reason.includes("読めない") && held.reason.includes("無い") && held.reason.includes("HTTP 503"), true, "NEWS：hold の理由に「読めない」と「無い」の違いと、読めなかった訳を書く");
  // 止めない設定（今の本番のワークフロー）でも、黙って作り直さない
  const loud = decideNewsPublication({ fresh: { ok: true, data: rebuilt.data }, previous: null, now: NOW, memberIds, previousState: unreadable.state, holdIfPreviousUnreadable: false });
  assertEqual([loud.action, loud.alert, loud.reason.includes("落ちた可能性")], ["write-fresh", true, true], "NEWS：hold を使わないとき（今のワークフロー）は作り直すが、必ず知らせる（古い記事が落ちた可能性）");
  // 本当に無い（404・初回）は作ってよい。ただし知らせる
  const absent = assessNewsPrevious({ state: "absent", data: null, detail: "HTTP 404" }, { now: NOW, memberIds });
  const first = decideNewsPublication({ fresh: { ok: true, data: rebuilt.data }, previous: null, now: NOW, memberIds, previousState: absent.state, holdIfPreviousUnreadable: true });
  assertEqual([absent.state, first.action, first.alert], [NEWS_PREVIOUS_STATE.ABSENT, "write-fresh", true], "NEWS：404（まだ公開したことが無い）は hold にせず作る。知らせる");
  // 省略したときは今までと同じ（前のテストの決まりを壊さない）
  assertEqual(decideNewsPublication({ fresh: { ok: true, data: rebuilt.data }, previous: null, now: NOW, memberIds }).alert, false, "NEWS：previousState を渡さない呼び方は今までと同じ");

  // ---- 形の合わない前のデータ：全部は捨てない ----
  const withOldMember = { ...previous, items: previous.items.map((item, index) => (index < 3 ? { ...item, memberIds: ["old-member-id"] } : item)) };
  assertEqual(validateOfficialNewsData(withOldMember, { now: NOW, memberIds }).ok, false, "準備：知らないメンバーの ID が3件 → 今までは前のデータ全体が使えなかった");
  const repaired = assessNewsPrevious({ state: "ok", data: withOldMember }, { now: NOW, memberIds });
  assertEqual([repaired.state, repaired.previous?.items.length, repaired.previous?.items[0].memberIds], [NEWS_PREVIOUS_STATE.REPAIRED, 110, []], "NEWS：知らないメンバーの ID だけを外して、110件とも引き継ぐ");
  const brokenOne = { ...previous, items: previous.items.map((item, index) => (index === 5 ? { ...item, url: "https://example.com/x" } : item)) };
  const salvaged = salvageOfficialNewsPrevious(brokenOne, { now: NOW, memberIds });
  assertEqual([salvaged.kept, salvaged.dropped], [109, 1], "NEWS：壊れた記事1件だけを外す");
  const mostlyBroken = { ...previous, items: previous.items.map((item, index) => (index < 30 ? { ...item, publishedOn: "壊れた" } : item)) };
  const invalid = assessNewsPrevious({ state: "ok", data: mostlyBroken }, { now: NOW, memberIds });
  assertEqual([invalid.state, invalid.previous], [NEWS_PREVIOUS_STATE.INVALID, null], "NEWS：直しても9割残らない → invalid（作り直さない側へ）");
  assertEqual(decideNewsPublication({ fresh: { ok: true, data: rebuilt.data }, previous: null, now: NOW, memberIds, previousState: invalid.state, holdIfPreviousUnreadable: true }).action, "hold", "NEWS：invalid も hold");

  // ---- 空の結果・件数の急減：前のデータが残る ----
  const emptyFirstPage = checkNewsPublication({ data: buildOfficialNewsData({ fetchedRaw: [], previous, now: NOW, pagesRead: 1 }).data, firstPageCount: 0, previous, now: NOW, memberIds });
  const keptOnEmpty = decideNewsPublication({ fresh: { ok: emptyFirstPage.ok, error: emptyFirstPage.errors.join("／") }, previous, now: NOW, memberIds, previousState: "ok", holdIfPreviousUnreadable: true });
  assertEqual([emptyFirstPage.ok, keptOnEmpty.action, keptOnEmpty.data.items.length, keptOnEmpty.data.lastAttempt.ok], [false, "write-previous", 110, false], "NEWS：公式の一覧が空（0件）→ 「記事が無い」と取り違えず、前の110件のまま（直近は失敗の印）");
  const dropped = { ...built.data, items: built.data.items.slice(0, 50) };
  const dropCheck = checkNewsPublication({ data: dropped, firstPageCount: 10, previous, now: NOW, memberIds });
  const keptOnDrop = decideNewsPublication({ fresh: { ok: dropCheck.ok, error: dropCheck.errors.join("／") }, previous, now: NOW, memberIds, previousState: "ok", holdIfPreviousUnreadable: true });
  assertEqual([dropCheck.ok, dropCheck.errors.some((error) => error.includes("急減")), keptOnDrop.action, keptOnDrop.data.items.length], [false, true, "write-previous", 110], "NEWS：件数の急減（110 → 50）→ 公開せず前の110件のまま");
  const failedFetch = decideNewsPublication({ fresh: { ok: false, error: "/news/ に繋がらない（TimeoutError）" }, previous, now: NOW, memberIds, previousState: "ok", holdIfPreviousUnreadable: true });
  assertEqual([failedFetch.action, failedFetch.data.items.length], ["write-previous", 110], "NEWS：取得に失敗 → 前の110件のまま");
}

export async function runAutoPreviousYoutubeTests() {
  const fetched = { meta: { fetchedAt: new Date(NOW.getTime() - 60 * 1000).toISOString(), channelVideoCount: 0 }, videos: [] };
  const { data: empty } = buildYoutubePublishedData({ fetched, verifiedJudgments: [], previous: null, now: NOW });
  const emptyCheck = checkYoutubePublication(empty, { now: NOW });
  assertEqual([emptyCheck.ok, emptyCheck.errors.some((error) => error.includes("0本"))], [false, true], "YouTube：0本は公開しない（取得の失敗を「動画が無い」と取り違えない）");
  const failed = { ok: false, error: "API が 500" };
  assertEqual(
    ["push", "schedule", "dispatch"].map((trigger) => decideYoutubePublication({ trigger, fresh: failed, previous: null, now: NOW, previousState: "unreadable" }).action),
    ["keep-live", "keep-live", "keep-live"],
    "YouTube：前のデータが読めず取得も失敗 → データを外して公開しない（keep-live・サイトは前のまま）"
  );
  assertEqual(decideYoutubePublication({ trigger: "push", fresh: failed, previous: null, now: NOW, previousState: "absent" }).action, "publish-without-data", "YouTube：前のデータが本当に無い（404）ときは今までどおり");
  assertEqual(decideYoutubePublication({ trigger: "push", fresh: failed, previous: null, now: NOW }).action, "publish-without-data", "YouTube：previousState を渡さない呼び方は今までと同じ");
  const freshOk = decideYoutubePublication({ trigger: "schedule", fresh: { ok: true, data: empty }, previous: null, now: NOW, previousState: "unreadable" });
  assertEqual([freshOk.action, freshOk.alert], ["publish-fresh", true], "YouTube：前のデータが読めないまま取り直せた → 公開するが知らせる");
}

export async function runAutoPreviousWiringTests() {
  const news = await fetchText("./scripts/news/refresh-news.mjs");
  const youtube = await fetchText("./scripts/youtube/refresh.mjs");
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  assertEqual(
    [news.includes("readPreviousJson(") && news.includes("core.assessNewsPrevious("), news.includes("previousState: previousAssessed.state") && news.includes("holdIfPreviousUnreadable"), /hold: decision\.hold \? "true" : "false"/.test(news), news.includes('if (holdNow) throw new Error(')],
    [true, true, true, true],
    "NEWS のスクリプト：前のデータの状態を分けて読み、判断に渡し、hold を出力する。hold のときは公式サイトに行かない"
  );
  assertEqual(/else if \(!decision\.hold\) \{\s*await rm\(outFile/.test(news), true, "NEWS のスクリプト：hold のときは手元のファイルも消さない");
  // 【v449 ops3】前のデータの判定を assessYoutubePrevious に移した（空・破損も分ける）ので、渡す値の名前が previousAssessed.kind になった。確かめる中身は同じ
  assertEqual(youtube.includes("readPreviousJson(") && youtube.includes("previousState: previousAssessed.kind"), true, "YouTube のスクリプト：前のデータの状態を判断に渡す");
  // ワークフロー（このブランチの案。本番に出すのは本人の許可のあと）
  const newsStep = workflow.slice(workflow.indexOf("id: news\n"), workflow.indexOf("- name:", workflow.indexOf("id: news\n")));
  assertEqual(newsStep.includes("--hold-if-previous-unreadable"), true, "ワークフロー案：NEWS の手順に hold を使う指定を付ける");
  const keepStep = workflow.slice(workflow.indexOf("id: news_keep"), workflow.indexOf("- name:", workflow.indexOf("id: news_keep")));
  assertEqual([keepStep.includes("if: always()"), keepStep.includes("official-news.json"), keepStep.includes("validateOfficialNewsData"), keepStep.includes("block=true")], [true, true, true, true], "ワークフロー案：NEWS のデータが無い日は公開中のものを入れ直し、入れ直せなければ公開を止める印を出す");
  const publishStep = workflow.slice(workflow.indexOf("id: publish\n"), workflow.indexOf("# 【2026-11-03追加・R11 D】ここまで"));
  assertEqual([publishStep.includes("NEWS_HOLD: ${{ steps.news.outputs.hold }}"), publishStep.includes("NEWS_BLOCK: ${{ steps.news_keep.outputs.block }}"), publishStep.indexOf('"$NEWS_BLOCK" != "false"') > 0 && publishStep.indexOf('"$NEWS_BLOCK" != "false"') < publishStep.indexOf('elif [ "$YOUTUBE_DEPLOY" = "true" ]')], [true, true, true], "ワークフロー案：NEWS の前のデータを入れ直せないとき（空＝手順が落ちたときも）は、YouTube などが新しくても公開しない（古い記事を落とさない）");
}

export async function runAutoPreviousV448Tests() {
  console.log("--- 自動更新：前のデータが読めないときに古い記事を落とさない（v448 ops2・N1） ---");
  await runAutoPreviousReadTests();
  await runAutoPreviousNewsTests();
  await runAutoPreviousYoutubeTests();
  await runAutoPreviousWiringTests();
}
