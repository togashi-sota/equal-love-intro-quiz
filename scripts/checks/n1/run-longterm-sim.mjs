// 【v452 ops・§16】自動更新の「長期の模擬運用」：30〜90日分の毎日の自動更新を、手元で続けて動かす（本番では使わない）。
//
// 34通りの検証（run-n1-scenarios.mjs）は「1回の実行（か2〜4回の続き）」を見る。こちらは、日をまたいで
// 公開中のデータ・記録の枝・自動取得の索引が積み重なっていく様子を見る（ある日の失敗が、何日か後に響かないか）。
//
// 使い方：node scripts/checks/n1/run-longterm-sim.mjs [--days 90] [--seed 1] [--start 2026-12-16] [--port 9936] [--scale 50]
//                                                     [--repo <比べる木>] [--json <結果>] [--quiet] [--prev-404-run]
//   --repo に本番（master）の木（git archive で出したもの）を渡すと、本番の作りで同じ日々を流せる（比べるため）。
//   ダミーのデータは、いつもこのリポジトリのアプリの決まり（js）で作る。同じ --seed なら同じ日々になる。
//
// しくみ：
// - 「世界」：公式サイトの NEWS（毎日0〜3件の新着）・SCHEDULE（ときどき新しい予定）・YouTube のチャンネル（ときどき新しい動画）。日が進むと増える。
// - 1日の実行：定期（03:23・06:47 JST）＋毎週月曜の外からの合図（Apps Script）＋ときどき push。定期は gate（scripts/candidates/gate-check.mjs）で止まることがある。
//   同時に1つずつ（本番の concurrency: pages / queue: max）。時刻は mock-fetch.mjs の N1_FAKE_NOW で、その実行の日時にする。
// - 出来事（その日の障害）：更新なし・公式サイトの障害・0件・壊れた JSON・HTML の形の変化・一部の情報源の失敗・実行の遅れ・重複・
//   途中で停止・新旧が逆順に完了・前のデータが一時的に読めない。これらを組み合わせる（最初の22日は1つずつ、その後は組み合わせ）。
// - 毎回の実行のあとに、不変条件を確かめる（下の checkInvariants）。
// 外への接続：模擬のサーバー（127.0.0.1 のこの番号だけ）以外には何も送らない（mock-fetch.mjs と curl の差し替えで止める）。
// ダミーのデータはすべて作り物（題は【検証】…）。歌詞・ヒント・実在の個人の情報は入れない。カレンダーの土台はリポジトリにある公開の予定の事実データ。
import http from "node:http";
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadCores, renderNewsSite, renderMonthPage, makeCalendarFixtures } from "./fixtures.mjs";
import { runBuild, RUN_STEP_IDS } from "./workflow-sim.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..", "..");
const arg = (name, fallback = null) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const DAYS = Number(arg("--days", "90"));
const SEED = Number(arg("--seed", "1"));
const START = arg("--start", "2026-12-16"); // 1日目（日本時間の日付）
const PORT = Number(arg("--port", "9936"));
const SCALE = Number(arg("--scale", "50"));
const SOURCE = path.resolve(arg("--repo", REPO));
// 【v454 ops3】--prev-404-run：前のデータが「その実行のあいだずっと 404」（2回とも 404・入れ直しも 404）の障害も混ぜる。
// 付けないと今までと同じ日々（同じ --seed で前の回の結果と比べられる）
const FORCE_PREV_404 = new Map((arg("--force-prev-404", "") ?? "").split(",").filter(Boolean).map((item) => { const [d, f] = item.split(":"); return [Number(d), f ?? "news"]; }));
const PREVIOUS_FAULT_HOWS = process.argv.includes("--prev-404-run") ? ["503", "404-once", "hang", "404-run"] : ["503", "404-once", "hang"];
const WORKFLOW = path.resolve(arg("--workflow", path.join(SOURCE, ".github/workflows/deploy-pages.yml")));
const JSON_OUT = arg("--json");
const QUIET = process.argv.includes("--quiet");
const LOG_DIR = arg("--log-dir"); // 実行ごとの記録（bash・node の出力）を残す場所（調べるとき用）

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const JST_MS = 9 * 60 * 60 * 1000;
const SITE_PREFIX = "togashi-sota.github.io/equal-love-intro-quiz/data/";
const ARCHIVE_KEY = "raw.githubusercontent.com/togashi-sota/equal-love-intro-quiz/calendar-data/calendar/official-schedule-archive.json";
const FILES = { news: "official-news.json", calendar: "official-schedule.json", youtube: "youtube-appearances.json", feed: "auto-feed.json" };
const LONG_RUN_STEPS = new Set([...RUN_STEP_IDS, "candidates", "auto_feed_keep"]);

// ---- 決まった乱数（同じ seed なら同じ日々） ----
function makeRandom(seed) {
  let state = seed >>> 0 || 1;
  const next = () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  return { next, int: (min, max) => min + Math.floor(next() * (max - min + 1)), pick: (list) => list[Math.floor(next() * list.length)], chance: (p) => next() < p };
}
const rand = makeRandom(SEED * 2654435761);

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const jstDay = (ms) => isoDay(ms + JST_MS);
// 日本時間の「その日の hh:mm」の UTC ミリ秒
const jstAt = (day, hh, mm) => Date.parse(`${day}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+09:00`);
const addDays = (day, n) => isoDay(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS);

// ---- 一時フォルダ・アプリの決まり ----
const work = mkdtempSync(path.join(tmpdir(), "n1-long-"));
const simRepo = path.join(work, "repo");
for (const part of ["js", "scripts", "data/calendar", "data/review"]) if (existsSync(path.join(SOURCE, part))) cpSync(path.join(SOURCE, part), path.join(simRepo, part), { recursive: true });
cpSync(path.join(HERE, "mock-fetch.mjs"), path.join(simRepo, "scripts/checks/n1/mock-fetch.mjs"));
mkdirSync(path.join(simRepo, "data"), { recursive: true });
const cores = await loadCores(REPO);
const feedCore = await import(pathToFileURL(path.join(REPO, "js/autoFeedCore.js")).href);
const memberIds = new Set(cores.members.MEMBERS.map((member) => member.id));
const discographyHtml = readFileSync(path.join(REPO, "tests/fixtures/officialNews/discography-page1-2026-11-03.html"), "utf8");

// ---- 世界（公式サイト・YouTube のチャンネル） ----
const START_MS = jstAt(START, 0, 0);
const world = { articles: [], events: [], videos: [], nextArticle: 30001, nextEvent: 991001 };
const newsArticle = (id, publishedOn) => ({ id, publishedOn, title: `【検証】ダミーのお知らせ ${id}`, catClass: "cat7", catLabel: "メディア" });
const rawVideo = (index) => ({ id: `dmyVid${String(index).padStart(4, "0")}X`, title: `【検証】ダミー動画 ${index}`, description: "ダミー", publishedAt: new Date(START_MS - DAY_MS * 400 + index * DAY_MS).toISOString(), duration: "PT10M", privacyStatus: "public", liveStreaming: null });

// 最初の日の前日までに公式にあった記事 110件（新しい順）・YouTube 150本（gate の下限 100本より多く）
for (let index = 110; index >= 1; index -= 1) world.articles.push(newsArticle(world.nextArticle + 110 - index, jstDay(START_MS - index * DAY_MS)));
world.nextArticle += 110;
world.articles.reverse(); // 新しい順
for (let index = 0; index < 150; index += 1) world.videos.push(rawVideo(index));

// ---- 最初の日の「公開中のデータ」（前の日に、全部の記事を読めたとして作る） ----
const yesterday = new Date(START_MS - 6 * 60 * 60 * 1000);
const initialNews = (() => {
  const fetchedRaw = world.articles.flatMap((article) => cores.news.parseNewsListHtml(renderNewsSite([article], 1)[1]).items);
  const built = cores.news.buildOfficialNewsData({ fetchedRaw, previous: null, discographyItems: null, discographyError: "検証用（作品は読まない）", now: yesterday, pagesRead: 11 });
  // 前の日に DISCOGRAPHY も読めたことにする（gate が最初から「失敗」と見ないように）
  built.data.lastAttempt.discographyError = null;
  return built.data;
})();
const calendarFixture = makeCalendarFixtures(cores, { repo: REPO, now: new Date(START_MS + 3 * 60 * 60 * 1000) });
world.events = cores.calendar.fromStoredCalendarData(calendarFixture.live).events.filter((event) => !event.missing).map((event) => ({ sourceId: event.sourceId, dates: [...event.dates], siteCategory: event.siteCategory, title: event.title }));
const initialYoutube = cores.youtube.buildYoutubePublishedData({ fetched: { meta: { fetchedAt: yesterday.toISOString(), channelVideoCount: world.videos.length }, videos: world.videos, shortsIds: [], liveIds: [], playlists: [] }, verifiedJudgments: [], previous: null, now: yesterday }).data;

// ---- 模擬のサーバー ----
// state.site：公開中のデータ（ファイル名 → 本文）／state.sitePrevious：1つ前の公開（配信の古い写しの再現に使う）／state.archive：記録の枝の本文
const state = {
  site: { [FILES.news]: JSON.stringify(initialNews), [FILES.calendar]: JSON.stringify(calendarFixture.live), [FILES.youtube]: JSON.stringify(initialYoutube) },
  sitePrevious: null,
  archive: JSON.stringify(calendarFixture.live),
  overrides: {},
  counters: {},
  official: { news: {}, months: {} },
  requests: 0,
};

function baseAnswer(key, url) {
  if (key.startsWith(SITE_PREFIX)) {
    const file = key.slice(SITE_PREFIX.length);
    return file in state.site ? { status: 200, body: state.site[file] } : { status: 404, body: "not found" };
  }
  if (key === ARCHIVE_KEY) return state.archive === null ? { status: 404, body: "404: Not Found" } : { status: 200, body: state.archive };
  if (key === "equal-love.jp/news/") return { status: 200, body: state.official.news[Number(url.searchParams.get("page") ?? 1)] ?? state.official.news[5] };
  if (key === "equal-love.jp/discography/") return { status: 200, body: discographyHtml };
  const match = /^equal-love\.jp\/schedule\/calender\/(\d{4})\/(\d{1,2})\/$/.exec(key);
  if (match) {
    const page = state.official.months[`${match[1]}-${match[2].padStart(2, "0")}`];
    return page ? { status: 200, body: page } : { status: 404, body: "not found" };
  }
  if (key.startsWith("www.googleapis.com/")) return { status: 503, body: "{}" };
  return { status: 404, body: "not found" };
}

function pickOverride(key) {
  if (state.overrides[key]) return state.overrides[key];
  const prefix = Object.keys(state.overrides).find((item) => item.endsWith("*") && key.startsWith(item.slice(0, -1)));
  return prefix ? state.overrides[prefix] : null;
}

function answer(behavior, key, url) {
  if (!behavior) return baseAnswer(key, url);
  if (behavior.seq) {
    const count = (state.counters[key] = (state.counters[key] ?? 0) + 1);
    return answer(behavior.seq[Math.min(count - 1, behavior.seq.length - 1)], key, url);
  }
  // 配信の古い写し：ふつうの URL は1つ前の公開の本文、キャッシュを通さない URL（?previous-check=）は今の本文
  if (behavior.cdnStale) {
    if (url.searchParams.has("previous-check")) return baseAnswer(key, url);
    const file = key.slice(SITE_PREFIX.length);
    const old = state.sitePrevious?.[file];
    return old === undefined ? baseAnswer(key, url) : { status: 200, body: old };
  }
  if (behavior.pass) return baseAnswer(key, url);
  return behavior;
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  const key = url.pathname.slice(1);
  const reply = answer(pickOverride(key), key, url);
  state.requests += 1;
  if (reply.hang) return; // 答えない（相手の時間切れを待つ）
  if (reply.reset) return request.socket.destroy(); // 通信の失敗
  response.writeHead(reply.status, { "Content-Type": key.endsWith(".json") ? "application/json" : "text/html; charset=utf-8" });
  response.end(reply.body ?? "");
});
await new Promise((resolve, reject) => server.once("error", reject).listen(PORT, "127.0.0.1", resolve));

// ---- 出来事（障害）の種類 ----
const HANG = { hang: true };
const RESET = { reset: true };
const S503 = { status: 503, body: "Service Unavailable" };
const S404 = { status: 404, body: "not found" };
const CORRUPT = { status: 200, body: '{"schema":1,"items":[{"id":' };
const FAULTS = ["no-update", "outage", "zero", "corrupt-json", "html-change", "partial", "delay", "duplicate", "crash", "reverse", "prev-unreadable"];
const FAULT_LABELS = {
  normal: "正常",
  "no-update": "更新なし",
  outage: "公式サイトの障害",
  zero: "0件",
  "corrupt-json": "壊れた JSON（前のデータ）",
  "html-change": "HTML の構造の変化",
  partial: "一部の情報源の失敗",
  delay: "実行の遅れ・抜け",
  duplicate: "同じ更新の重複",
  crash: "途中で停止",
  reverse: "新旧が逆順に完了",
  "prev-unreadable": "前のデータが一時的に読めない",
};

// 日ごとの出来事を決める。最初の 2×11 日は1つずつ（全部の種類を2回ずつ確かめる）、その後は 0〜3 個の組み合わせ。
// 続く出来事（公式サイトの障害は1〜3日・HTML の変化は2〜6日）は、その日数だけ続ける。
function planDays() {
  const plans = [];
  const ongoing = []; // { kind, until, detail }
  for (let index = 0; index < DAYS; index += 1) {
    const day = addDays(START, index);
    const faults = {};
    let picked;
    if (index === 0) picked = [];
    else if (index <= 2 * FAULTS.length) picked = [FAULTS[(index - 1) % FAULTS.length]];
    else {
      const count = rand.chance(0.35) ? 0 : rand.int(1, 3);
      picked = [];
      while (picked.length < count) {
        const kind = rand.pick(FAULTS);
        if (!picked.includes(kind)) picked.push(kind);
      }
    }
    for (const item of ongoing.filter((entry) => entry.until >= index)) faults[item.kind] = { ...item.detail, continuing: true };
    for (const kind of picked) {
      if (faults[kind]) continue;
      const detail = makeFaultDetail(kind, index);
      faults[kind] = detail;
      if (detail.days > 1) ongoing.push({ kind, until: index + detail.days - 1, detail });
    }
    // 【v454 ops3】--force-prev-404 <日の番号:ファイル,…>（例 3:news,4:news,5:news,8:all）：その日はずっと前のデータが 404（ほかの出来事に足す）。
    // 何日も続く 404 で、止めたまま・猶予の期限（48時間）で作り直す、の両方を見るため。乱数の並びは変えない
    if (FORCE_PREV_404.has(index)) faults["prev-unreadable"] = { file: FORCE_PREV_404.get(index), how: "404-run", forced: true };
    plans.push({ index, day, faults });
  }
  return plans;
}

function makeFaultDetail(kind, index) {
  switch (kind) {
    case "outage":
      return { days: index <= 22 ? 1 : rand.int(1, 3), how: rand.pick(["503", "hang", "reset"]) };
    case "zero":
      return { target: rand.pick(["news", "calendar", "both"]) };
    case "corrupt-json":
      return { file: rand.pick(["news", "calendar", "youtube", "feed", "archive"]) };
    case "html-change":
      return { days: index <= 22 ? 2 : rand.int(2, 6), target: rand.pick(["news", "calendar", "both"]) };
    case "partial":
      return { source: rand.pick(["youtube", "discography", "calendar", "news"]) };
    case "delay":
      return { firstDelayHours: rand.int(3, 20), secondDelayHours: rand.int(0, 6), firstDropped: rand.chance(0.3) };
    case "duplicate":
      return { how: rand.pick(["dispatch-twice", "schedule-twice"]) };
    case "crash":
      return { where: rand.pick(["news", "calendar", "youtube", "candidates", "before-deploy", "deploy-failed"]) };
    case "reverse":
      return {};
    case "prev-unreadable":
      return { file: rand.pick(["news", "calendar", "youtube", "feed", "archive", "all"]), how: rand.pick(PREVIOUS_FAULT_HOWS) };
    default:
      return {};
  }
}

// その日の実行（時刻の順）。kind：schedule（cron の名前つき）・dispatch・push
function planRuns(plan) {
  const runs = [];
  const delay = plan.faults.delay;
  const first = jstAt(plan.day, 3, 23) + (delay ? delay.firstDelayHours * 60 * MIN_MS : 0);
  const second = jstAt(plan.day, 6, 47) + (delay ? delay.secondDelayHours * 60 * MIN_MS : 0);
  if (!delay?.firstDropped) runs.push({ at: first, event: "schedule", cron: "03:23" });
  runs.push({ at: second, event: "schedule", cron: "06:47" });
  // 毎週月曜の外からの合図（Apps Script）
  if (new Date(`${plan.day}T00:00:00Z`).getUTCDay() === 1) runs.push({ at: jstAt(plan.day, 3, 41), event: "workflow_dispatch" });
  // ときどきアプリの更新（push）
  if (rand.chance(0.12)) runs.push({ at: jstAt(plan.day, 21, rand.int(0, 50)), event: "push" });
  runs.sort((a, b) => a.at - b.at);
  const dup = plan.faults.duplicate;
  if (dup) {
    const base = runs[0];
    runs.splice(1, 0, dup.how === "dispatch-twice" ? { at: base.at + 2 * MIN_MS, event: "workflow_dispatch", duplicate: true } : { at: base.at + 1 * MIN_MS, event: "schedule", cron: base.cron ?? "03:23", duplicate: true });
  }
  if (plan.faults.reverse) {
    // 新旧が逆順に完了：2回続けて動き、2回目は配信の古い写しを読む。記録の仕事は 2回目 → 1回目 の順に動く
    const base = runs[0];
    if (runs.length < 2 || runs[1].at - base.at > 30 * MIN_MS) runs.splice(1, 0, { at: base.at + 3 * MIN_MS, event: "workflow_dispatch", reverseSecond: true });
    else runs[1].reverseSecond = true;
    base.reverseFirst = true;
  }
  return runs.sort((a, b) => a.at - b.at);
}

// ---- その日の世界を進める（日本時間の 0 時） ----
function advanceWorld(plan) {
  if (plan.index === 0 || plan.faults["no-update"]) return { news: 0, events: 0, videos: 0 };
  const added = { news: rand.int(0, 3), events: rand.chance(0.5) ? 1 : 0, videos: rand.chance(0.4) ? 1 : 0 };
  for (let count = 0; count < added.news; count += 1) world.articles.unshift(newsArticle(world.nextArticle++, plan.day));
  if (added.events) {
    const window = cores.calendar.monthsToRefresh(new Date(jstAt(plan.day, 3, 0)));
    const month = window[rand.int(1, window.length - 1)];
    world.events.push({ sourceId: world.nextEvent++, dates: [`${month}-${String(rand.int(1, 28)).padStart(2, "0")}`], siteCategory: "media", title: `【検証】ダミーの予定 ${world.nextEvent - 1}` });
  }
  if (added.videos) world.videos.push(rawVideo(world.videos.length));
  return added;
}

// 公式サイトのページを、今の世界から作る（その実行の時刻の「読む月」）
function renderOfficial(at, faults) {
  const window = cores.calendar.monthsToRefresh(new Date(at));
  state.official.news = renderNewsSite(world.articles);
  state.official.months = Object.fromEntries(window.map((key) => [key, renderMonthPage(cores, key, world.events)]));
  const zero = faults.zero?.target;
  const html = faults["html-change"]?.target;
  if (zero === "news" || zero === "both") state.official.news = Object.fromEntries(Object.keys(state.official.news).map((page) => [page, '<ul class="infoList"></ul>']));
  if (zero === "calendar" || zero === "both") state.official.months = Object.fromEntries(window.map((key) => [key, renderMonthPage(cores, key, [])]));
  // HTML の構造の変化：一覧の入れ物・クラスの名前が変わる（読み方が合わなくなる）
  if (html === "news" || html === "both") state.official.news = Object.fromEntries(Object.entries(state.official.news).map(([page, text]) => [page, text.replaceAll('class="infoList"', 'class="news-list-v2"').replaceAll('class="tit"', 'class="ttl"').replaceAll('class="date"', 'class="day"')]));
  if (html === "calendar" || html === "both") state.official.months = Object.fromEntries(Object.entries(state.official.months).map(([key, text]) => [key, text.replaceAll("calendarBody", "schedule-grid").replaceAll('class="cell"', 'class="day-cell"').replaceAll('class="tit"', 'class="ttl"')]));
}

// その実行の答え方（障害）を決める。返り値：{ overrides, youtubeMode, crash, deployLost, deployFailed, deferArchive, healthy }
function runConditions(plan, run, runIndex) {
  const f = plan.faults;
  const overrides = {};
  let youtubeMode = "ok";
  let crash = null;
  let killedBeforeDeploy = false;
  let deployFailed = false;
  if (f.outage) overrides["equal-love.jp/*"] = f.outage.how === "hang" ? HANG : f.outage.how === "reset" ? RESET : S503;
  if (f.partial) {
    if (f.partial.source === "youtube") youtubeMode = "api-fail";
    if (f.partial.source === "discography") overrides["equal-love.jp/discography/"] = S503;
    if (f.partial.source === "calendar") overrides["equal-love.jp/schedule/*"] = S503;
    if (f.partial.source === "news") overrides["equal-love.jp/news/"] = S503;
  }
  const fileKey = (name) => (name === "archive" ? ARCHIVE_KEY : `${SITE_PREFIX}${FILES[name]}`);
  if (f["corrupt-json"] && runIndex === 0) overrides[fileKey(f["corrupt-json"].file)] = CORRUPT;
  if (f["prev-unreadable"] && runIndex === 0) {
    const names = f["prev-unreadable"].file === "all" ? ["news", "calendar", "youtube", "feed", "archive"] : [f["prev-unreadable"].file];
    const how = f["prev-unreadable"].how;
    for (const name of names) overrides[fileKey(name)] = how === "hang" ? HANG : how === "404-once" ? { seq: [S404, { pass: true }] } : how === "404-run" ? S404 : S503;
  }
  if (run.reverseSecond) for (const name of ["news", "calendar", "youtube", "feed"]) overrides[fileKey(name)] = { cdnStale: true };
  if (f.crash && runIndex === 0) {
    const where = f.crash.where;
    if (where === "news") crash = "scripts/news/refresh-news.mjs";
    if (where === "calendar") crash = "scripts/calendar/refresh-calendar.mjs";
    if (where === "youtube") crash = "scripts/youtube/refresh.mjs";
    if (where === "candidates") crash = "scripts/candidates/find-candidates.mjs";
    if (where === "before-deploy") killedBeforeDeploy = true;
    if (where === "deploy-failed") deployFailed = true;
  }
  // 情報源ごとに「この実行で公式が正しく読めたか」（更新日時の確かめに使う）
  const newsHealthy = !f.outage && !["news", "both"].includes(f.zero?.target) && !["news", "both"].includes(f["html-change"]?.target) && f.partial?.source !== "news";
  const sources = {
    news: newsHealthy,
    discography: newsHealthy && f.partial?.source !== "discography",
    calendar: !f.outage && !["calendar", "both"].includes(f.zero?.target) && !["calendar", "both"].includes(f["html-change"]?.target) && f.partial?.source !== "calendar",
    youtube: youtubeMode === "ok",
  };
  const healthy = Object.keys(overrides).length === 0 && youtubeMode === "ok" && !crash && !killedBeforeDeploy && !deployFailed && Object.values(sources).every(Boolean);
  return { overrides, youtubeMode, crash, killedBeforeDeploy, deployFailed, deferArchive: Boolean(run.reverseFirst), sources, healthy };
}

// ---- 1回の実行（gate → build →（公開）→ 記録の枝） ----
const nodeOptions = `--import=${pathToFileURL(path.join(simRepo, "scripts/checks/n1/mock-fetch.mjs")).href}`;
const workflowText = readFileSync(WORKFLOW, "utf8");
const rawDir = path.join(work, "youtube-raw");
mkdirSync(rawDir, { recursive: true });

function runNode(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: simRepo, env: { ...process.env, NODE_OPTIONS: nodeOptions, N1_MOCK_PORT: String(PORT), N1_TIME_SCALE: String(SCALE), ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", (chunk) => (log += chunk));
    child.stderr.on("data", (chunk) => (log += chunk));
    child.on("close", (code) => resolve({ code, log }));
  });
}

async function gate(at) {
  const dir = mkdtempSync(path.join(work, "gate-"));
  const out = path.join(dir, "out.txt");
  const result = await runNode(["scripts/candidates/gate-check.mjs", "--event", "schedule", "--site", "https://togashi-sota.github.io/equal-love-intro-quiz"], { GITHUB_OUTPUT: out, N1_FAKE_NOW: new Date(at).toISOString() });
  const text = existsSync(out) ? readFileSync(out, "utf8") : "";
  rmSync(dir, { recursive: true, force: true });
  return { skip: /skip=true/.test(text), log: result.log.trim().split("\n").slice(0, 3).join(" ") };
}

async function processArchive(artifact, at) {
  const dir = mkdtempSync(path.join(work, "archive-"));
  const current = path.join(dir, "calendar-current.json");
  const archiveFile = path.join(dir, "archive.json");
  writeFileSync(current, artifact);
  if (state.archive !== null) writeFileSync(archiveFile, state.archive);
  const archived = await runNode(["scripts/calendar/archive-calendar.mjs", "--current", current, "--archive", archiveFile], { GITHUB_OUTPUT: path.join(dir, "out.txt"), N1_FAKE_NOW: new Date(at).toISOString() });
  const changed = existsSync(path.join(dir, "out.txt")) && /changed=true/.test(readFileSync(path.join(dir, "out.txt"), "utf8"));
  if (changed) state.archive = readFileSync(archiveFile, "utf8");
  rmSync(dir, { recursive: true, force: true });
  return changed ? "書いた" : archived.code === 0 ? "書かない" : `失敗（${archived.log.trim().slice(0, 120)}）`;
}

async function runOnce(run, cond) {
  for (const file of Object.values(FILES)) rmSync(path.join(simRepo, "data", file), { force: true });
  const runnerTemp = mkdtempSync(path.join(work, "runner-"));
  // YouTube：取れる日は、今のチャンネルの一覧を「前に取った結果」として渡す（API は呼ばない）
  if (cond.youtubeMode === "ok") {
    writeFileSync(path.join(rawDir, "videos.json"), JSON.stringify({ meta: { fetchedAt: new Date(run.at - MIN_MS).toISOString(), channelVideoCount: world.videos.length }, videos: world.videos }));
    writeFileSync(path.join(rawDir, "playlists.json"), JSON.stringify({ shortsIds: [], liveIds: [], playlists: [] }));
  }
  const result = await runBuild({
    workflowText,
    repo: simRepo,
    runnerTemp,
    event: run.event,
    port: PORT,
    scale: SCALE,
    nodeOptions,
    extraEnv: { N1_MOCK_PORT: String(PORT), N1_TIME_SCALE: String(SCALE), N1_FAKE_NOW: new Date(run.at).toISOString(), ...(cond.crash ? { N1_CRASH_SCRIPT: cond.crash } : {}) },
    secrets: cond.youtubeMode === "api-fail" ? { YOUTUBE_API_KEY: "local-dummy-key" } : {},
    youtubeFromRaw: cond.youtubeMode === "ok" ? rawDir : null,
    runStepIds: LONG_RUN_STEPS,
  });
  const produced = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name, existsSync(path.join(simRepo, "data", file)) ? readFileSync(path.join(simRepo, "data", file), "utf8") : null]));
  // 途中で止まった（公開の直前）・公開の仕事が失敗した：公開されない。記録の仕事は、成果物があれば動く（workflow_run の completed は失敗でも動く）
  const deployed = result.deploy && !cond.killedBeforeDeploy && !cond.deployFailed;
  if (deployed) {
    state.sitePrevious = { ...state.site };
    state.site = {};
    for (const [name, text] of Object.entries(produced)) if (text !== null) state.site[FILES[name]] = text;
  }
  const artifact = result.uploadedCalendar && produced.calendar ? produced.calendar : null;
  if (LOG_DIR) {
    mkdirSync(LOG_DIR, { recursive: true });
    writeFileSync(path.join(LOG_DIR, `${new Date(run.at).toISOString().replace(/[:.]/g, "-")}-${run.event}.log`), result.log);
  }
  rmSync(runnerTemp, { recursive: true, force: true });
  return { steps: result.steps, buildDeploy: result.deploy, deployed, artifact };
}

// ---- 不変条件 ----
const parse = (text) => {
  try {
    return text === undefined || text === null ? null : JSON.parse(text);
  } catch {
    return "corrupt";
  }
};
const memory = {
  everNews: new Set(),
  everCalendar: new Set(),
  everArchive: new Set(),
  everYoutube: new Set(),
  everFiles: new Set(),
  lastHealthy: { news: yesterday.getTime(), discography: yesterday.getTime(), calendar: yesterday.getTime(), youtube: yesterday.getTime() },
  previousSite: null,
  firstSeen: new Map(), // NEWS の記事 → 初めて取得した日時
  missedForever: new Set(), // 50件より多く新着がたまって、読む前に一覧から落ちた記事（取りこぼし）
};
const violations = [];
const notes = [];

function siteView() {
  const news = parse(state.site[FILES.news]);
  const calendarRaw = parse(state.site[FILES.calendar]);
  const calendar = calendarRaw && calendarRaw !== "corrupt" ? cores.calendar.fromStoredCalendarData(calendarRaw) : null;
  const youtube = parse(state.site[FILES.youtube]);
  const feed = parse(state.site[FILES.feed]);
  const archiveRaw = parse(state.archive);
  const archive = archiveRaw && archiveRaw !== "corrupt" ? cores.calendar.fromStoredCalendarData(archiveRaw) : null;
  return {
    news,
    calendar,
    calendarRaw,
    youtube,
    feed,
    archive,
    newsIds: new Set(Array.isArray(news?.items) ? news.items.map((item) => item.id) : []),
    calendarVisible: new Set(calendar ? calendar.events.filter((event) => !event.missing).map((event) => event.sourceId) : []),
    archiveIds: new Set(archive ? archive.events.map((event) => event.sourceId) : []),
    youtubeIds: new Set(Array.isArray(youtube?.videos) ? youtube.videos.map((video) => video.id) : []),
  };
}

// 世界と比べて「全部そろっているか」（取りこぼしは除く）
function upToDate(view) {
  const missingNews = world.articles.map((article) => cores.news.newsItemId(article.id)).filter((id) => !view.newsIds.has(id) && !memory.missedForever.has(id));
  const missingEvents = world.events.filter((event) => !view.calendarVisible.has(event.sourceId)).map((event) => event.sourceId);
  const missingVideos = world.videos.filter((video) => !view.youtubeIds.has(video.id)).map((video) => video.id);
  return { ok: !missingNews.length && !missingEvents.length && !missingVideos.length, missingNews, missingEvents, missingVideos };
}

const tsOf = (value) => {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
};

function checkInvariants({ plan, run, cond, outcome, gateResult }) {
  const view = siteView();
  const at = run.at;
  const where = `${plan.day} ${new Date(at + JST_MS).toISOString().slice(11, 16)} ${run.event}${run.cron ? `(${run.cron})` : ""}`;
  const fail = (kind, detail) => violations.push({ day: plan.index + 1, where, kind, detail, faults: Object.keys(plan.faults) });

  // 1. 前に公開した記事・予定・動画が公開から消えない（記録の枝も減らない）
  const lostNews = [...memory.everNews].filter((id) => !view.newsIds.has(id));
  if (lostNews.length) fail("NEWS の記事が公開から消えた", `${lostNews.length}件（例 ${lostNews.slice(0, 3).join("・")}）`);
  const lostEvents = [...memory.everCalendar].filter((id) => !view.calendarVisible.has(id));
  if (lostEvents.length) fail("カレンダーの予定が公開から消えた・隠れた", `${lostEvents.length}件（例 ${lostEvents.slice(0, 3).join("・")}）`);
  const lostArchive = [...memory.everArchive].filter((id) => !view.archiveIds.has(id));
  if (lostArchive.length) fail("記録の枝の予定が減った", `${lostArchive.length}件`);
  const youtubeAge = view.youtube && view.youtube !== "corrupt" ? (at - (tsOf(view.youtube.fetchedAt) ?? at)) / DAY_MS : 0;
  const lostVideos = [...memory.everYoutube].filter((id) => !view.youtubeIds.has(id));
  if (lostVideos.length && youtubeAge < 30) fail("YouTube の動画が公開から消えた", `${lostVideos.length}本`);
  for (const file of memory.everFiles) if (!(file in state.site)) fail("公開していたファイルが無くなった", file);

  // 2. 公開中のデータの形（アプリの検査に通る）
  const now = new Date(at + MIN_MS);
  if (view.news !== null) {
    const shape = view.news === "corrupt" ? { ok: false, errors: ["JSON が壊れている"] } : cores.newsData.validateOfficialNewsData(view.news, { now, memberIds });
    if (!shape.ok) fail("公開中の NEWS が形の検査に通らない", shape.errors.slice(0, 2).join("／"));
  }
  if (view.calendarRaw !== null) {
    const shape = view.calendar ? cores.calendar.validateCalendarData(view.calendar) : { ok: false, errors: ["JSON が壊れている"] };
    if (!shape.ok) fail("公開中のカレンダーが形の検査に通らない", shape.errors.slice(0, 2).join("／"));
  }
  if (view.feed !== null) {
    const shape = view.feed === "corrupt" ? { ok: false, errors: ["JSON が壊れている"] } : feedCore.validateAutoFeed(view.feed, { now });
    if (!shape.ok) fail("公開中の索引が形の検査に通らない", (shape.errors ?? []).slice(0, 2).join("／"));
  }

  // 3. 更新日時：未来にならない・戻らない・「公式が読めなかった回」の時刻にならない（読めた最後の時刻より新しくならない）
  for (const name of ["news", "discography", "calendar", "youtube"]) if (cond.sources[name] && outcome.ranBuild) memory.lastHealthy[name] = Math.max(memory.lastHealthy[name], at);
  const before = memory.previousSite;
  const stamps = {
    "NEWS の取得日時（fetchedAt）": [tsOf(view.news?.fetchedAt), tsOf(before?.news?.fetchedAt), memory.lastHealthy.news],
    "カレンダーの取得日時（fetchedAt）": [tsOf(view.calendarRaw?.fetchedAt), tsOf(before?.calendarRaw?.fetchedAt), memory.lastHealthy.calendar],
    "YouTube の取得日時（fetchedAt）": [tsOf(view.youtube?.fetchedAt), tsOf(before?.youtube?.fetchedAt), memory.lastHealthy.youtube],
    "索引の作成日時（generatedAt）": [tsOf(view.feed?.generatedAt), tsOf(before?.feed?.generatedAt), Infinity],
  };
  for (const name of ["news", "discography", "calendar", "youtube"]) stamps[`索引の「${name} の最後の成功」`] = [tsOf(view.feed?.sources?.[name]?.lastSuccessAt), tsOf(before?.feed?.sources?.[name]?.lastSuccessAt), memory.lastHealthy[name]];
  for (const [label, [current, previous, healthy]] of Object.entries(stamps)) {
    if (current === null) {
      // 前の公開にあった日時が、次の公開で無くなった（「まだ無い」と出てしまう）
      if (previous !== null) fail("更新日時が消えた", `${label}（前 ${new Date(previous).toISOString()}）`);
      continue;
    }
    if (current > at + 5 * MIN_MS) fail("更新日時が未来", `${label} ${new Date(current).toISOString()}`);
    if (previous !== null && current < previous) fail("更新日時が戻った", `${label} ${new Date(previous).toISOString()} → ${new Date(current).toISOString()}`);
    if (current > healthy + 5 * MIN_MS) fail("更新日時が、公式を読めた最後の時刻より新しい（読めていないのに更新したことになっている）", `${label} ${new Date(current).toISOString()}（読めた最後 ${new Date(healthy).toISOString()}）`);
  }
  // NEWS の記事の「初めて取得した日時」は変わらない
  if (Array.isArray(view.news?.items)) {
    for (const item of view.news.items) {
      const seen = memory.firstSeen.get(item.id);
      if (seen === undefined) memory.firstSeen.set(item.id, item.fetchedAt);
      else if (seen !== item.fetchedAt) fail("記事の「初めて取得した日時」が変わった", `${item.id} ${seen} → ${item.fetchedAt}`);
    }
  }

  // 4. 回復：何の障害も無い実行のあとは、世界と全部そろう（gate が止めた回は、すでにそろっているはず）
  let status = upToDate(view);
  if (cond.healthy && (outcome.deployed || gateResult?.skip)) {
    // 取りこぼし：一覧（5ページ＝50件）に無い記事は、読む手段が無い（障害の間に新着が50件を超えた）。別に数える
    const listed = new Set(world.articles.slice(0, 50).map((article) => cores.news.newsItemId(article.id)));
    const beyond = status.missingNews.filter((id) => !listed.has(id));
    if (beyond.length) {
      beyond.forEach((id) => memory.missedForever.add(id));
      notes.push({ day: plan.index + 1, where, text: `取りこぼし（一覧の50件より古くなってから読めた）：${beyond.length}件` });
      status = upToDate(view);
    }
    if (!status.ok) fail(gateResult?.skip ? "gate が止めたのに、そろっていない" : "障害の無い実行のあとも、そろわない（回復しない）", `NEWS 欠け ${status.missingNews.length}・予定 欠け ${status.missingEvents.length}・動画 欠け ${status.missingVideos.length}`);
  }
  if (cond.healthy && gateResult && !gateResult.skip && !outcome.deployed) fail("障害の無い実行なのに公開しなかった", outcome.why ?? "");

  // 覚える
  view.newsIds.forEach((id) => memory.everNews.add(id));
  view.calendarVisible.forEach((id) => memory.everCalendar.add(id));
  view.archiveIds.forEach((id) => memory.everArchive.add(id));
  view.youtubeIds.forEach((id) => memory.everYoutube.add(id));
  Object.keys(state.site).forEach((file) => memory.everFiles.add(file));
  memory.previousSite = view;
  return status;
}

// ---- 流す ----
const plans = planDays();
const days = [];
const startedAt = Date.now();
console.log(`比べる木：${SOURCE}\nワークフロー：${path.relative(SOURCE, WORKFLOW)}／${DAYS}日（${START} から）・seed ${SEED}・模擬のサーバー 127.0.0.1:${PORT}・待ち時間 1/${SCALE}`);
try {
  for (const plan of plans) {
    const added = advanceWorld(plan);
    const runs = planRuns(plan);
    const dayRows = [];
    const deferred = [];
    for (const [runIndex, run] of runs.entries()) {
      const cond = runConditions(plan, run, runIndex);
      renderOfficial(run.at, plan.faults);
      state.overrides = cond.overrides;
      state.counters = {};
      let gateResult = null;
      let outcome = { ranBuild: false, deployed: false };
      if (run.event === "schedule") gateResult = await gate(run.at);
      if (!gateResult?.skip) {
        const result = await runOnce(run, cond);
        outcome = { ranBuild: true, deployed: result.deployed, why: `publish=${result.steps.publish?.outputs?.deploy ?? result.steps.publish?.outcome}` };
        // 記録の仕事（calendar-archive.yml）：逆順の日は、1回目の分をあとに回す
        if (result.artifact) {
          if (cond.deferArchive) deferred.push(result.artifact);
          else outcome.archive = await processArchive(result.artifact, run.at + 2 * MIN_MS);
        }
        if (run.reverseSecond) for (const artifact of deferred.splice(0)) outcome.archiveLate = await processArchive(artifact, run.at + 3 * MIN_MS);
        const s = result.steps;
        outcome.summary = `YouTube=${s.youtube?.outputs?.action ?? s.youtube?.outcome ?? "-"} NEWS=${s.news?.outputs?.action ?? s.news?.outcome ?? "-"}${s.news_keep?.outputs?.block === "true" ? "(block)" : ""} カレンダー=${s.calendar?.outputs?.action ?? s.calendar?.outcome ?? "-"}${s.calendar_keep?.outputs?.block === "true" ? "(block)" : ""} 索引=${s.candidates?.outcome ?? "-"}`;
      }
      // 次の実行が無い逆順の日（2回目が gate で止まった等）：残った記録の仕事を動かす
      if (runIndex === runs.length - 1) for (const artifact of deferred.splice(0)) outcome.archiveLate = await processArchive(artifact, run.at + 3 * MIN_MS);
      const status = checkInvariants({ plan, run, cond, outcome, gateResult });
      dayRows.push({ at: new Date(run.at).toISOString(), event: run.event, cron: run.cron ?? null, gate: gateResult ? (gateResult.skip ? "skip" : "run") : "-", healthy: cond.healthy, deployed: outcome.deployed, summary: outcome.summary ?? (gateResult?.skip ? "gate で止めた" : ""), upToDate: status.ok });
    }
    const status = upToDate(siteView());
    const faultText = Object.entries(plan.faults).map(([kind, detail]) => `${FAULT_LABELS[kind]}${detail.continuing ? "（続き）" : ""}${detail.how || detail.target || detail.file || detail.source || detail.where ? `:${detail.how ?? detail.target ?? detail.file ?? detail.source ?? detail.where}` : ""}`).join("・") || "正常";
    days.push({ day: plan.index + 1, date: plan.day, faults: Object.keys(plan.faults), faultText, added, runs: dayRows, upToDateAtEnd: status.ok, missing: { news: status.missingNews.length, events: status.missingEvents.length, videos: status.missingVideos.length } });
    if (!QUIET) console.log(`${String(plan.index + 1).padStart(2)}日目 ${plan.day} ${faultText}｜実行 ${dayRows.length}回（公開 ${dayRows.filter((row) => row.deployed).length}・gate で止め ${dayRows.filter((row) => row.gate === "skip").length}）｜日の終わり ${status.ok ? "そろっている" : `欠け NEWS ${status.missingNews.length}・予定 ${status.missingEvents.length}・動画 ${status.missingVideos.length}`}`);
  }
} finally {
  server.closeAllConnections?.();
  server.close();
}

// ---- まとめ ----
const streaks = [];
let current = 0;
for (const day of days) {
  if (!day.upToDateAtEnd) current += 1;
  else if (current) {
    streaks.push(current);
    current = 0;
  }
}
if (current) streaks.push(current);
const allRuns = days.flatMap((day) => day.runs);
const faultCounts = Object.fromEntries(FAULTS.map((kind) => [FAULT_LABELS[kind], days.filter((day) => day.faults.includes(kind)).length]));
const summary = {
  days: DAYS,
  seed: SEED,
  start: START,
  runs: allRuns.length,
  builds: allRuns.filter((row) => row.gate !== "skip").length,
  gateSkips: allRuns.filter((row) => row.gate === "skip").length,
  deploys: allRuns.filter((row) => row.deployed).length,
  normalDays: days.filter((day) => !day.faults.length).length,
  faultDays: faultCounts,
  daysNotUpToDate: days.filter((day) => !day.upToDateAtEnd).length,
  longestNotUpToDateStreak: streaks.length ? Math.max(...streaks) : 0,
  world: { articles: world.articles.length, events: world.events.length, videos: world.videos.length },
  violations: violations.length,
  violationKinds: Object.fromEntries([...new Set(violations.map((item) => item.kind))].map((kind) => [kind, violations.filter((item) => item.kind === kind).length])),
  missedForever: memory.missedForever.size,
  mockRequests: state.requests,
  seconds: Math.round((Date.now() - startedAt) / 1000),
};
console.log(`\n合計：${DAYS}日・実行 ${summary.runs}回（build ${summary.builds}・gate で止め ${summary.gateSkips}・公開 ${summary.deploys}）・正常の日 ${summary.normalDays}`);
console.log(`障害の日数：${Object.entries(faultCounts).map(([kind, count]) => `${kind} ${count}`).join("・")}`);
console.log(`日の終わりにそろっていない日 ${summary.daysNotUpToDate}（いちばん長く続いた ${summary.longestNotUpToDateStreak}日）・取りこぼし ${summary.missedForever}件`);
console.log(`不変条件の違反 ${violations.length}件${violations.length ? `：${Object.entries(summary.violationKinds).map(([kind, count]) => `${kind} ${count}`).join("／")}` : ""}`);
for (const item of violations.slice(0, 30)) console.log(`  NG ${item.day}日目 ${item.where}［${item.faults.map((kind) => FAULT_LABELS[kind]).join("・") || "正常"}］${item.kind}：${item.detail}`);
for (const item of notes.slice(0, 10)) console.log(`  メモ ${item.day}日目 ${item.where}：${item.text}`);
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ workflow: WORKFLOW, summary, violations, notes, days }, null, 1));
rmSync(work, { recursive: true, force: true });
process.exit(violations.length ? 1 : 0);
