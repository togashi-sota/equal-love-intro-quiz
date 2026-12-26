// 自動更新 v444 候補（ops）のテスト：gate の情報源ごとの判定・再試行の決まり・待ちを取り消さない concurrency・古いコードで公開しない。
// 見本のデータは自分で作ったもの（通信はしない。fetch・sleep は偽物を渡す）
import { decideGate, describeGate, jstMonths, GATE_MIN_COUNTS } from "../scripts/candidates/gateCore.mjs";
import { fetchWithRetry, parseRetryAfter, retryDelayMs, isRetryableStatus, isPermanentStatus } from "../scripts/lib/fetchRetry.mjs";
import { decideArchiveUpdate, fromStoredCalendarData } from "../js/calendarCore.js";
import { buildOfficialNewsData, decideNewsPublication } from "../js/officialNewsCore.js";
import { buildSourceStatus } from "../js/autoFeedCore.js";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const NOW = new Date("2027-03-10T00:30:00.000Z"); // 日本時間 2027-03-10 09:30
const hoursAgo = (h) => new Date(NOW.getTime() - h * 36e5).toISOString();

function source(label, h = 3, extra = {}) {
  return { label, ok: true, lastSuccessAt: hoursAgo(h), lastAttemptAt: hoursAgo(h), consecutiveFailures: 0, error: null, ...extra };
}
function healthy() {
  const feed = { schema: 1, generatedAt: hoursAgo(3), sources: { news: source("公式サイトの NEWS"), discography: source("公式サイトの DISCOGRAPHY"), calendar: source("公式サイトの SCHEDULE"), youtube: source("公式 YouTube") }, items: [] };
  const news = { schema: 1, fetchedAt: hoursAgo(3), lastAttempt: { at: hoursAgo(3), ok: true, error: null, discographyError: null }, items: Array.from({ length: 100 }, (_, i) => ({ id: `n${i}` })) };
  const events = Array.from({ length: 1500 }, (_, i) => ({ s: i, d: [i < 40 ? "2027-03-15" : i < 60 ? "2027-04-02" : "2025-01-01"] }));
  const calendar = { schema: 1, compact: 1, fetchedAt: hoursAgo(3), lastAttempt: { at: hoursAgo(3), ok: true, error: null }, months: { "2027-03": hoursAgo(3), "2027-04": hoursAgo(3) }, events };
  const youtube = { schema: 1, fetchedAt: hoursAgo(3), videos: Array.from({ length: 300 }, (_, i) => ({ id: `v${i}` })) };
  return { feed, news, calendar, youtube };
}
const judge = (mutate = () => {}, eventName = "schedule") => {
  const data = healthy();
  mutate(data);
  return decideGate({ eventName, ...data, now: NOW });
};

export async function runAutoWorkflowV444GateTests() {
  // ---- 判定の表（手順書 v2 の 4 章と同じ場面） ----
  assertEqual(judge().skip, true, "gate：全部の情報源が3時間前に成功・件数も正常 → 定期実行は何もしない");
  assertEqual([judge(() => {}, "workflow_dispatch").skip, judge(() => {}, "push").skip], [false, false], "gate：push・合図（Apps Script・手動）はいつも動かす");
  // 依頼の例：YouTube 成功・NEWS 成功・カレンダー失敗・auto-feed.json だけ新しい
  const calFail = judge((d) => { d.feed.sources.calendar = source("公式サイトの SCHEDULE", 30, { ok: false, consecutiveFailures: 1, error: "HTTP 503", lastAttemptAt: hoursAgo(3) }); d.calendar.fetchedAt = hoursAgo(30); d.calendar.lastAttempt = { at: hoursAgo(3), ok: false, error: "HTTP 503" }; });
  assertEqual([calFail.skip, calFail.reasons.some((r) => r.includes("SCHEDULE") && r.includes("失敗")), calFail.reasons.some((r) => r.includes("カレンダーのデータが古い"))], [false, true, true], "gate：索引だけ新しく、カレンダーが失敗 → 止めない（予備の定期実行で取り直す）");
  assertEqual(judge((d) => { d.feed.sources.news.ok = false; d.feed.sources.news.error = "HTTP 500"; }).skip, false, "gate：NEWS の取得が失敗 → 止めない");
  assertEqual(judge((d) => { d.news.lastAttempt.discographyError = "DISCOGRAPHY の作品数の急減"; }).skip, false, "gate：DISCOGRAPHY だけ失敗（NEWS は成功）→ 止めない");
  assertEqual(judge((d) => { d.feed.sources.youtube = source("公式 YouTube", 40, { ok: false, consecutiveFailures: 2 }); d.youtube.fetchedAt = hoursAgo(40); }).skip, false, "gate：YouTube が前のデータのまま（keep-live）→ 止めない");
  assertEqual(judge((d) => { d.youtube.fetchedAt = hoursAgo(40); }).skip, false, "gate：索引は YouTube 成功と言うが、公開中の YouTube のデータが古い → 止めない（データそのものも見る）");
  assertEqual(judge((d) => { d.feed.sources.news.consecutiveFailures = 1; }).skip, false, "gate：失敗が続いている印が残っている → 止めない");
  assertEqual(judge((d) => { d.feed.generatedAt = hoursAgo(13); }).skip, false, "gate：索引が13時間前 → 止めない（今までと同じ）");
  assertEqual(judge((d) => { d.feed.sources.calendar.lastSuccessAt = hoursAgo(12.5); }).skip, false, "gate：カレンダーの最後の成功が12時間より前 → 止めない");
  assertEqual(judge((d) => { delete d.feed.sources.discography; }).skip, false, "gate：索引に情報源の状態が無い（古い形）→ 止めない");
  assertEqual([judge((d) => { d.feed = null; }).skip, judge((d) => { d.news = null; }).skip, judge((d) => { d.calendar = null; }).skip, judge((d) => { d.youtube = null; }).skip], [false, false, false, false], "gate：どれか1つでも読めない → 止めない");
  // 件数の急減（異常）
  assertEqual(judge((d) => { d.news.items = d.news.items.slice(0, GATE_MIN_COUNTS.newsItems - 1); }).skip, false, "gate：NEWS の件数が下限未満 → 止めない");
  assertEqual(judge((d) => { d.calendar.events = d.calendar.events.slice(0, GATE_MIN_COUNTS.calendarEvents - 1); }).skip, false, "gate：カレンダーの予定の数が下限未満 → 止めない");
  assertEqual(judge((d) => { d.youtube.videos = d.youtube.videos.slice(0, GATE_MIN_COUNTS.youtubeVideos - 1); }).skip, false, "gate：YouTube の動画の数が下限未満 → 止めない");
  assertEqual(judge((d) => { d.calendar.events = d.calendar.events.map((e) => ({ ...e, d: ["2025-01-01"] })); }).skip, false, "gate：今月と来月の予定が0件（取得の異常の疑い）→ 止めない");
  assertEqual(judge((d) => { delete d.calendar.months["2027-03"]; }).skip, false, "gate：カレンダーの今月の取得時刻が無い → 止めない");
  assertEqual(judge((d) => { d.calendar.events = d.calendar.events.map((e) => ({ id: e.s, dates: e.d })); }).skip, true, "gate：カレンダーの古い形（dates）も読める");
  assertEqual(judge((d) => { d.feed.generatedAt = new Date(NOW.getTime() + 5 * 60e3).toISOString(); }).skip, true, "gate：時計の小さなずれ（5分先）は許す");
  assertEqual(judge((d) => { d.feed.generatedAt = new Date(NOW.getTime() + 2 * 36e5).toISOString(); }).skip, false, "gate：2時間先の時刻（壊れた値）→ 止めない");
  // 【v452 ops・長期の模擬で見つけた穴】前の日の夜に取ったデータ（12時間以内でも、今日の 03:00 JST より前）では止めない
  {
    const morning = new Date("2027-03-10T18:23:00.000Z"); // 日本時間 2027-03-11 03:23（定期の1回目）
    const lastNight = new Date("2027-03-10T12:40:00.000Z").toISOString(); // 日本時間 2027-03-10 21:40（前の日の夜の push）
    const data = healthy();
    data.feed.generatedAt = lastNight;
    for (const name of Object.keys(data.feed.sources)) data.feed.sources[name].lastSuccessAt = lastNight;
    data.news.fetchedAt = lastNight;
    data.calendar.fetchedAt = lastNight;
    data.calendar.months = { "2027-03": lastNight, "2027-04": lastNight };
    data.youtube.fetchedAt = lastNight;
    assertEqual(decideGate({ eventName: "schedule", ...data, now: morning }).skip, false, "gate：前の日の夜（21:40 JST）に取ったデータ → 次の朝 03:23 の定期実行は止めない");
    assertEqual(decideGate({ eventName: "schedule", ...data, now: new Date("2027-03-10T21:47:00.000Z") }).skip, false, "gate：朝の1回目が公開しなかった（前の夜のデータのまま）→ 予備の 06:47 も止めない");
    const today = new Date("2027-03-10T18:30:00.000Z").toISOString(); // 日本時間 03:30（今日の1回目）
    for (const name of Object.keys(data.feed.sources)) data.feed.sources[name].lastSuccessAt = today;
    data.feed.generatedAt = data.news.fetchedAt = data.calendar.fetchedAt = data.youtube.fetchedAt = today;
    data.calendar.months = { "2027-03": today, "2027-04": today };
    assertEqual(decideGate({ eventName: "schedule", ...data, now: new Date("2027-03-10T21:47:00.000Z") }).skip, true, "gate：今日の 03:30 JST に取れている → 予備の 06:47 は止める（今までどおり）");
  }
  assertEqual([jstMonths(Date.parse("2027-12-31T15:30:00Z")), jstMonths(Date.parse("2027-03-31T14:59:00Z"))], [{ current: "2028-01", next: "2028-02" }, { current: "2027-03", next: "2027-04" }], "gate：今月・来月は日本時間で決める（年またぎ）");
  const text = describeGate(calFail);
  assertEqual([text.startsWith("gate：更新を動かす"), describeGate(judge()).includes("何もしない")], [true, true], "gate：実行のまとめに理由を書く");
}

export async function runAutoWorkflowV444RetryTests() {
  // 偽の fetch：決めた順に応答（数字＝HTTP の状態、"net"＝通信の失敗）を返す
  const fake = (plan) => {
    const calls = [];
    return {
      calls,
      fetchImpl: async (url) => {
        const step = plan[calls.length] ?? 200;
        calls.push(url);
        if (step === "net") throw new TypeError("fetch failed");
        const [status, retryAfter] = Array.isArray(step) ? step : [step, null];
        return { ok: status >= 200 && status < 300, status, headers: { get: (name) => (name === "retry-after" ? retryAfter : null) } };
      },
    };
  };
  const run = async (plan, options = {}) => {
    const f = fake(plan);
    const waits = [];
    try {
      const result = await fetchWithRetry("https://example.invalid/x", () => ({}), { fetchImpl: f.fetchImpl, sleep: async (ms) => waits.push(ms), now: () => NOW.getTime(), ...options });
      return { status: result.response.status, attempts: result.attempts, gaveUp: result.gaveUp, calls: f.calls.length, waits };
    } catch (error) {
      return { threw: true, attempts: error.attempts, calls: f.calls.length, waits };
    }
  };
  assertEqual(await run([200]), { status: 200, attempts: 1, gaveUp: false, calls: 1, waits: [] }, "再試行：成功ならやり直さない");
  assertEqual(await run([503, 200]), { status: 200, attempts: 2, gaveUp: false, calls: 2, waits: [10000] }, "再試行：503 の次に成功 → 10秒待って1回やり直して取れる");
  assertEqual(await run([502, 504, 500]), { status: 500, attempts: 3, gaveUp: true, calls: 3, waits: [10000, 20000] }, "再試行：5xx が続く → 最大2回（10秒→20秒）であきらめる（合計3回まで）");
  assertEqual(await run(["net", "net", "net"]), { threw: true, attempts: 3, calls: 3, waits: [10000, 20000] }, "再試行：通信の失敗・時間切れが続く → 3回で失敗として返す");
  assertEqual(await run([[429, "15"], 200]), { status: 200, attempts: 2, gaveUp: false, calls: 2, waits: [15000] }, "再試行：429 と Retry-After 15秒 → 15秒待つ（自分の10秒より長い方）");
  assertEqual(await run([[429, "3"], 200]), { status: 200, attempts: 2, gaveUp: false, calls: 2, waits: [10000] }, "再試行：Retry-After が自分の待ちより短いときは自分の待ち（10秒）");
  assertEqual(await run([[503, "600"], 200]), { status: 503, attempts: 1, gaveUp: true, calls: 1, waits: [] }, "再試行：Retry-After が上限（60秒）より長い → やり直さずにあきらめる（相手の指示を守る）");
  for (const status of [400, 401, 403, 404, 410]) {
    assertEqual(await run([status, 200]), { status, attempts: 1, gaveUp: false, calls: 1, waits: [] }, `再試行：HTTP ${status} はやり直しても直らないので、やり直さない（すぐ知らせる）`);
  }
  assertEqual([isRetryableStatus(429), isRetryableStatus(503), isRetryableStatus(404), isPermanentStatus(401), isPermanentStatus(403), isPermanentStatus(429), isPermanentStatus(500)], [true, true, false, true, true, false, false], "再試行：やり直す・やり直さないの分け方");
  assertEqual([parseRetryAfter("120", 0), parseRetryAfter(new Date(NOW.getTime() + 30000).toUTCString(), NOW.getTime()), parseRetryAfter("abc", 0), parseRetryAfter(null, 0)], [120000, 30000, null, null], "再試行：Retry-After は秒でも日時でも読める");
  assertEqual([retryDelayMs(1), retryDelayMs(2), retryDelayMs(1, { baseDelayMs: 5000, retryAfterMs: 8000 })], [10000, 20000, 8000], "再試行：待ちは指数的（10秒→20秒）・Retry-After があればそれ以上");
  assertEqual(await run([503, 503, 200], { retries: 0 }), { status: 503, attempts: 1, gaveUp: true, calls: 1, waits: [] }, "再試行：retries 0（アクセスの上限に近いとき）はやり直さない");

  // ---- スクリプトへの組み込み（取得の部分だけ。判断の部分は変えていない） ----
  const news = await fetchText("./scripts/news/refresh-news.mjs");
  const calendar = await fetchText("./scripts/calendar/refresh-calendar.mjs");
  const youtube = await fetchText("./scripts/youtube/fetch-youtube.mjs");
  const others = await Promise.all(["./scripts/youtube/refresh.mjs", "./scripts/youtube/keep-previous.mjs", "./scripts/candidates/find-candidates.mjs"].map(fetchText));
  // 【v448 ops2】前のデータの読み取りは共通の scripts/lib/previousData.mjs（中で fetchWithRetry を使う）に移した。どちらかを通っていればよい
  const previousData = await fetchText("./scripts/lib/previousData.mjs");
  assertEqual(
    [news.includes("OFFICIAL_SITE_RETRY") && news.includes("isPermanentStatus"), calendar.includes("MAX_REQUESTS - requestCount - 1"), youtube.includes("YOUTUBE_RETRY") && !/url\.searchParams[\s\S]{0,40}console\.log/.test(youtube), others.every((code) => code.includes("fetchWithRetry") || (code.includes("readPreviousJson(") && previousData.includes("fetchWithRetry(")))],
    [true, true, true, true],
    "再試行：公式サイト（NEWS・SCHEDULE）・YouTube API・自分の公開サイト（前のデータ・索引）の取得に組み込んだ（カレンダーは1回のアクセスの上限も守る）"
  );
  assertEqual([news.includes("for (let attempt = 1; attempt <= 2"), calendar.includes("for (let attempt = 1; attempt <= 2")], [false, false], "再試行：前の独自のやり直し（1回・4xx は一律やり直さない・429 も Retry-After も見ない）は置きかえた");
}

export async function runAutoWorkflowV444WorkflowTests() {
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const archive = await fetchText("./.github/workflows/calendar-archive.yml");
  const concurrencyOf = (text) => (text.match(/\nconcurrency:\n((?: {2}.*\n)+)/) ?? ["", ""])[1];
  assertEqual(
    [concurrencyOf(workflow).includes("group: pages"), concurrencyOf(workflow).includes("queue: max"), concurrencyOf(workflow).includes("cancel-in-progress: false"), concurrencyOf(archive).includes("queue: max"), /^\s*cancel-in-progress: true/m.test(workflow + archive)],
    [true, true, true, true, false],
    "concurrency v444：公開は1つずつ（group: pages）のまま、待ちを取り消さない（queue: max）。cancel-in-progress: true は使わない（queue: max と一緒だと検証エラー）"
  );
  const stepOf = (name) => {
    const start = workflow.indexOf(`- name: ${name}`);
    return start < 0 ? "" : workflow.slice(start, workflow.indexOf("- name:", start + 10));
  };
  const latest = stepOf("古いコードで公開しない");
  assertEqual(
    [latest.includes("git ls-remote") && latest.includes("refs/heads/master"), latest.includes('"$HEAD_SHA" != "$GITHUB_SHA"'), latest.includes("stale=true"), workflow.indexOf("id: latest") > workflow.indexOf("id: publish")],
    [true, true, true, true],
    "古いコードで公開しない：この実行のコードが master の先頭と違えば公開しない（読めなければ今までどおり）"
  );
  // 【v463 ytp11】期限の守り（ytexpiry.force）が「外した公開」を強制する回を足した。古いコードの条件は今までどおり両方に残っていること
  //   （強制の側も、期限の守りの手順の中で master の先頭と比べ、古いコードでは強制しない：youtubeExpiryV463.test.js）
  //   2段階の公開の1段目（ワークフローが v462 のまま）では前の形。どちらの形でも、build の出力と2つの手順が同じ形にそろっていること
  const withGuard = workflow.includes("id: ytexpiry");
  // 【v466 wf13】build の出力に、最後に正常に公開した版から外した版（safecopy_restore.ready）を足した。同じ条件の手順は3つ（除外・アップロード・公開物の控えを作る）。
  //   控えからの公開は、古いコードの回は期限の守りが restore を出さない（expiryGuard.mjs・youtubeExpiryV463.test.js）。2段目が v465 のままの版では v463 の形
  const withSafeCopy = workflow.includes("id: safecopy_restore");
  assertEqual(
    withSafeCopy
      ? [
          workflow.includes("deploy: ${{ (steps.publish.outputs.deploy == 'true' && steps.latest.outputs.stale != 'true') || steps.ytexpiry.outputs.force == 'true' || steps.safecopy_restore.outputs.ready == 'true' }}"),
          (workflow.match(/if: \(steps\.publish\.outputs\.deploy == 'true' && steps\.latest\.outputs\.stale != 'true'\) \|\| steps\.ytexpiry\.outputs\.force == 'true'\n/g) ?? []).length,
        ]
      : withGuard
      ? [
          workflow.includes("deploy: ${{ (steps.publish.outputs.deploy == 'true' && steps.latest.outputs.stale != 'true') || steps.ytexpiry.outputs.force == 'true' }}"),
          (workflow.match(/if: \(steps\.publish\.outputs\.deploy == 'true' && steps\.latest\.outputs\.stale != 'true'\) \|\| steps\.ytexpiry\.outputs\.force == 'true'/g) ?? []).length,
        ]
      : [workflow.includes("deploy: ${{ steps.publish.outputs.deploy == 'true' && steps.latest.outputs.stale != 'true' }}"), (workflow.match(/if: steps\.publish\.outputs\.deploy == 'true' && steps\.latest\.outputs\.stale != 'true'/g) ?? []).length],
    [true, withSafeCopy ? 3 : 2],
    "古いコードで公開しない：build の出力（deploy）と、除外・アップロードの手順の両方で見る（v463：期限の守りの強制も同じ2か所。v466：公開物の控えを作る手順も同じ条件で3か所）"
  );
  const gate = workflow.slice(workflow.indexOf("\n  gate:\n"), workflow.indexOf("\n  build:\n"));
  assertEqual(
    [gate.includes("sparse-checkout") && gate.includes("scripts/candidates") && gate.includes("scripts/lib"), gate.includes("persist-credentials: false"), gate.includes("if: github.event_name == 'schedule'"), !gate.includes("FEED_URL")],
    [true, true, true, true],
    "gate v444：判定のスクリプトだけを取る（定期実行のときだけ・認証情報を残さない）。索引の時刻だけの判定はやめた"
  );
  const gateScript = await fetchText("./scripts/candidates/gate-check.mjs");
  assertEqual(
    [gateScript.includes("skip=false"), /equal-love\.jp|googleapis|youtube\.com/.test(gateScript), gateScript.includes("auto-feed.json") && gateScript.includes("official-schedule.json") && gateScript.includes("youtube-appearances.json") && gateScript.includes("official-news.json")],
    [true, false, true],
    "gate v444：読むのは自分の公開サイトの4つのファイルだけ。失敗したら止めない"
  );
}

// 【v453 ops2】長期の模擬で見つけた穴②③のテスト
// ②：公開中のカレンダーが壊れた日に記録の枝から入れ直すと、取得日時が記録の日時まで戻る → 記録の取得日時を約1日ごとに書き直して、戻る幅を抑える
// ③：前の索引が読めない回に DISCOGRAPHY も読めないと「最後の成功」が消える → 最新情報のデータ自身に「最後に読めた日時」を持たせる
export async function runAutoWorkflowV453HoleTests() {
  // ---- ② 記録の取得日時の書き直し ----
  // 予定は git の土台（公開の事実データ）から2件だけ借りる（形の検査に通る本物の形）
  const seed = fromStoredCalendarData(JSON.parse(await fetchText("./data/calendar/official-schedule-seed.json")));
  const events = seed.events.slice(0, 1);
  const calendarAt = (h) => ({ ...seed, fetchedAt: hoursAgo(h), events });
  const H20 = 20 * 36e5;
  assertEqual(decideArchiveUpdate({ archive: calendarAt(30), next: calendarAt(3) }).update, false, "穴②：書き直しの指定が無いときは今までどおり（予定が同じなら書かない）");
  assertEqual(decideArchiveUpdate({ archive: calendarAt(30), next: calendarAt(3), refreshFetchedAfterMs: H20 }).update, true, "穴②：予定が同じでも、記録の取得日時が 20 時間以上前なら取得日時だけ書き直す");
  assertEqual(decideArchiveUpdate({ archive: calendarAt(10), next: calendarAt(3), refreshFetchedAfterMs: H20 }).update, false, "穴②：記録の取得日時が 20 時間以内なら書かない（毎回のコミットを作らない）");
  assertEqual(decideArchiveUpdate({ archive: calendarAt(3), next: calendarAt(30), refreshFetchedAfterMs: H20 }).update, false, "穴②：今回の方が古い取得日時なら書かない");
  const fewer = { ...calendarAt(3), events: [] };
  const twoEvents = { ...calendarAt(30), events: seed.events.slice(0, 2) };
  assertEqual(decideArchiveUpdate({ archive: twoEvents, next: { ...calendarAt(3), events }, refreshFetchedAfterMs: H20 }).update, false, "穴②：取得日時が新しくても、記録の予定が減るデータでは書かない");
  assertEqual(decideArchiveUpdate({ archive: twoEvents, next: fewer, refreshFetchedAfterMs: H20 }).update, false, "穴②：形の壊れた（0件の）データでは書かない");

  // ---- ③ DISCOGRAPHY を最後に読めた日時 ----
  const items = [{ sourceId: 1, title: "作品", kind: "single", releaseOn: "2027-01-01", url: "https://equal-love.jp/discography/detail/1/" }];
  const t1 = new Date(NOW.getTime() - 48 * 36e5);
  const ok = buildOfficialNewsData({ fetchedRaw: [], discographyItems: items, now: t1 }).data;
  assertEqual(ok.lastAttempt.discographyOkAt, t1.toISOString(), "穴③：DISCOGRAPHY を読めた回は、その時刻を最新情報のデータに残す");
  const failed = buildOfficialNewsData({ fetchedRaw: [], previous: ok, discographyItems: null, discographyError: "HTML の形が変わった", now: NOW }).data;
  assertEqual(failed.lastAttempt.discographyOkAt, t1.toISOString(), "穴③：DISCOGRAPHY を読めない回は、前の「最後に読めた日時」を引き継ぐ");
  const kept = decideNewsPublication({ fresh: { error: "公式サイトの障害" }, previous: ok, now: NOW });
  if (kept.data) assertEqual(kept.data.lastAttempt.discographyOkAt, t1.toISOString(), "穴③：最新情報の取得に失敗して前のデータで公開する回も引き継ぐ");
  const status = buildSourceStatus({ newsData: failed, newsValid: true, previousFeed: null, now: NOW });
  assertEqual(status.discography.lastSuccessAt, t1.toISOString(), "穴③：前の索引が読めず DISCOGRAPHY も読めない回でも、最後の成功が消えない");
  assertEqual(status.discography.ok, false, "穴③：その回は失敗として数える（成功したふりをしない）");
  const prevFeed = { sources: { discography: { lastSuccessAt: hoursAgo(10), consecutiveFailures: 1 } } };
  assertEqual(buildSourceStatus({ newsData: failed, newsValid: true, previousFeed: prevFeed, now: NOW }).discography.lastSuccessAt, hoursAgo(10), "穴③：前の索引の方が新しければ、前の索引の値を使う（新しい方）");
  const oldNews = { ...failed, lastAttempt: { ...failed.lastAttempt, discographyOkAt: undefined } };
  assertEqual(buildSourceStatus({ newsData: oldNews, newsValid: true, previousFeed: null, now: NOW }).discography.lastSuccessAt, null, "穴③：古い形のデータ（項目が無い）でも落ちない（今までどおり null）");
}
