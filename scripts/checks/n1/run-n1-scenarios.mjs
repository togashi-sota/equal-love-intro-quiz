// 【v451 ops・N1 の手元の検証】自動更新で「過去の正常な情報（NEWS・カレンダー・YouTube）が失われないか」を、
// 手元の模擬のサーバーとワークフローの再現で、場合ごとに確かめる（本番では使わない。GitHub・公式サイト・YouTube には何も送らない）。
//
// 使い方：node scripts/checks/n1/run-n1-scenarios.mjs [--repo <比べる木>] [--workflow <deploy-pages.yml>] [--port 9802] [--scale 50] [--only S01,S02] [--json <結果の書き出し先>] [--keep]
//   --repo に本番（master）の js・scripts・.github を git archive で出したフォルダを渡すと、本番の作りで同じ場合を流せる（比べるため）。
//   ダミーのデータは、いつもこのリポジトリのアプリの決まり（js）で作る。
//
// しくみ：
// - リポジトリの js・scripts・data/calendar・data/review を一時フォルダに写し、そこでワークフローの手順を bash で動かす（worktree の data/ を汚さない）
// - 模擬のサーバー（127.0.0.1 のこの番号だけ）が、公式サイト・自分の Pages（公開中のデータ）・記録の枝・YouTube の API の代わりに答える
// - 公開する（deploy=true）と決まった回は、その回の data/ のファイルで「公開中のデータ」を丸ごと置きかえる（GitHub Pages と同じ：無いファイルは消える）
// - カレンダーの成果物が渡された回は、記録の枝も scripts/calendar/archive-calendar.mjs で書きかえる（calendar-archive.yml と同じ）
// - 毎回のあとに「前の正常な記事・予定・動画が公開中のデータに残っているか」を数える
import http from "node:http";
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadCores, makeNewsFixtures, makeCalendarFixtures, makeYoutubeFixtures } from "./fixtures.mjs";
import { runBuild } from "./workflow-sim.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..", "..");
const arg = (name, fallback = null) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const PORT = Number(arg("--port", "9802"));
const SCALE = Number(arg("--scale", "50"));
const SOURCE = path.resolve(arg("--repo", REPO));
const WORKFLOW = path.resolve(arg("--workflow", path.join(SOURCE, ".github/workflows/deploy-pages.yml")));
const ONLY = arg("--only") ? new Set(arg("--only").split(",")) : null;
const JSON_OUT = arg("--json");

const SITE_PREFIX = "togashi-sota.github.io/equal-love-intro-quiz/data/";
const ARCHIVE_KEY = "raw.githubusercontent.com/togashi-sota/equal-love-intro-quiz/calendar-data/calendar/official-schedule-archive.json";
const FILES = { news: "official-news.json", calendar: "official-schedule.json", youtube: "youtube-appearances.json" };

// ---- 一時フォルダ・ダミーのデータ ----
const work = mkdtempSync(path.join(tmpdir(), "n1-sim-"));
const simRepo = path.join(work, "repo");
for (const part of ["js", "scripts", "data/calendar", "data/review"]) if (existsSync(path.join(SOURCE, part))) cpSync(path.join(SOURCE, part), path.join(simRepo, part), { recursive: true });
// 「外に出さない」差し替えは、比べる木に無くても、いつもこのフォルダのものを使う
cpSync(path.join(HERE, "mock-fetch.mjs"), path.join(simRepo, "scripts/checks/n1/mock-fetch.mjs"));
mkdirSync(path.join(simRepo, "data"), { recursive: true });
const cores = await loadCores(REPO);
const NOW = new Date();
const news = makeNewsFixtures(cores, { now: NOW });
const calendar = makeCalendarFixtures(cores, { repo: REPO, now: NOW });
const youtube = makeYoutubeFixtures(cores, { now: NOW });
const rawDir = path.join(work, "youtube-raw");
mkdirSync(rawDir, { recursive: true });
writeFileSync(path.join(rawDir, "videos.json"), JSON.stringify(youtube.raw.videos));
writeFileSync(path.join(rawDir, "playlists.json"), JSON.stringify(youtube.raw.playlists));
const discographyHtml = readFileSync(path.join(REPO, "tests/fixtures/officialNews/discography-page1-2026-11-03.html"), "utf8");

// ---- 模擬のサーバー ----
// state.site：公開中のデータ（ファイル名 → 本文。無いファイルは 404）／state.archive：記録の枝の本文（null は 404）
// state.overrides：この場合だけの答え方（キー＝ホスト＋パス。末尾 * は前方一致）
const state = { site: {}, archive: null, overrides: {}, counters: {}, requests: [] };
const officialPages = { news: news.todayPages, months: calendar.monthPages };

function baseAnswer(key, url) {
  if (key.startsWith(SITE_PREFIX)) {
    const file = key.slice(SITE_PREFIX.length);
    return file in state.site ? { status: 200, body: state.site[file] } : { status: 404, body: "not found" };
  }
  if (key === ARCHIVE_KEY) return state.archive === null ? { status: 404, body: "404: Not Found" } : { status: 200, body: state.archive };
  if (key === "equal-love.jp/news/") return { status: 200, body: officialPages.news[Number(url.searchParams.get("page") ?? 1)] ?? officialPages.news[5] };
  if (key === "equal-love.jp/discography/") return { status: 200, body: discographyHtml };
  let match;
  if ((match = /^equal-love\.jp\/schedule\/calender\/(\d{4})\/(\d{1,2})\/$/.exec(key))) {
    const monthKey = `${match[1]}-${match[2].padStart(2, "0")}`;
    return officialPages.months[monthKey] ? { status: 200, body: officialPages.months[monthKey] } : { status: 404, body: "not found" };
  }
  // 作品・予定の詳細のページ・YouTube の API：検証では 404・503（読めない）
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
  // 配信のキャッシュが古い：ふつうの URL は古い本文、キャッシュを通さない URL（?previous-check=）は今の本文
  if (behavior.cdnStale !== undefined) return url.searchParams.has("previous-check") ? baseAnswer(key, url) : { status: 200, body: behavior.cdnStale };
  if (behavior.pass) return baseAnswer(key, url);
  return behavior;
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  const key = url.pathname.slice(1);
  const reply = answer(pickOverride(key), key, url);
  state.requests.push({ key, query: url.search, status: reply.hang ? "hang" : reply.reset ? "reset" : reply.status });
  if (reply.hang) return; // 答えない（相手の時間切れを待つ）
  if (reply.reset) return request.socket.destroy(); // 通信の失敗
  response.writeHead(reply.status, { "Content-Type": key.endsWith(".json") ? "application/json" : "text/html; charset=utf-8" });
  response.end(reply.body ?? "");
});
await new Promise((resolve, reject) => server.once("error", reject).listen(PORT, "127.0.0.1", resolve));

// ---- 1回の実行（build →（公開）→ 記録の枝） ----
const nodeOptions = `--import=${pathToFileURL(path.join(simRepo, "scripts/checks/n1/mock-fetch.mjs")).href}`;
const workflowText = readFileSync(WORKFLOW, "utf8");

function runNode(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: simRepo, env: { ...process.env, NODE_OPTIONS: nodeOptions, N1_MOCK_PORT: String(PORT), N1_TIME_SCALE: String(SCALE), ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", (chunk) => (log += chunk));
    child.stderr.on("data", (chunk) => (log += chunk));
    child.on("close", (code) => resolve({ code, log }));
  });
}

async function runOnce({ event = "schedule", youtubeMode = "ok", crash = null, label, deferArchive = false, vars = {}, inputs = {} }) {
  for (const file of Object.values(FILES)) rmSync(path.join(simRepo, "data", file), { force: true });
  const runnerTemp = mkdtempSync(path.join(work, "runner-"));
  const result = await runBuild({
    workflowText,
    repo: simRepo,
    runnerTemp,
    event,
    port: PORT,
    scale: SCALE,
    nodeOptions,
    extraEnv: { N1_MOCK_PORT: String(PORT), N1_TIME_SCALE: String(SCALE), ...(crash ? { N1_CRASH_SCRIPT: crash } : {}) },
    secrets: youtubeMode === "api-fail" ? { YOUTUBE_API_KEY: "local-dummy-key" } : {},
    youtubeFromRaw: youtubeMode === "ok" ? rawDir : null,
    vars,
    inputs,
  });
  const produced = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name, existsSync(path.join(simRepo, "data", file)) ? readFileSync(path.join(simRepo, "data", file), "utf8") : null]));
  // 公開：Pages は丸ごと置きかえ（この回に無いファイルは公開から消える）
  if (result.deploy) {
    state.site = {};
    for (const [name, text] of Object.entries(produced)) if (text !== null) state.site[FILES[name]] = text;
  }
  // 記録の枝（calendar-archive.yml）：成果物が渡された回だけ。archive-calendar.mjs で「減らさない」ときだけ書く
  // deferArchive：記録の仕事をまだ動かさない（あとで processArchive に渡す。記録の仕事が遅れた・順番が入れかわったときの再現）
  const artifact = result.uploadedCalendar && produced.calendar ? produced.calendar : null;
  const archiveChanged = deferArchive ? "（あとで）" : artifact ? await processArchive(artifact) : "（成果物なし）";
  writeFileSync(path.join(work, `${label}.log`), result.log);
  return { ...result, produced, archiveChanged, artifact };
}

async function processArchive(artifact) {
  const dir = mkdtempSync(path.join(work, "archive-"));
  const current = path.join(dir, "calendar-current.json");
  const archiveFile = path.join(dir, "archive.json");
  writeFileSync(current, artifact);
  if (state.archive !== null) writeFileSync(archiveFile, state.archive);
  const archived = await runNode(["scripts/calendar/archive-calendar.mjs", "--current", current, "--archive", archiveFile], { GITHUB_OUTPUT: path.join(dir, "archive-out.txt") });
  const changed = /changed=true/.test(archived.log);
  if (changed) state.archive = readFileSync(archiveFile, "utf8");
  return changed ? "書いた" : "書かない";
}

// ---- 公開中のデータを数える ----
function siteCounts() {
  const parse = (file) => {
    try {
      return file in state.site ? JSON.parse(state.site[file]) : null;
    } catch {
      return "corrupt";
    }
  };
  const newsData = parse(FILES.news);
  const calendarData = parse(FILES.calendar);
  const youtubeData = parse(FILES.youtube);
  const newsIds = new Set(Array.isArray(newsData?.items) ? newsData.items.map((item) => item.id) : []);
  const calendarEvents = calendarData && calendarData !== "corrupt" ? cores.calendar.fromStoredCalendarData(calendarData).events : [];
  const visible = new Set(calendarEvents.filter((event) => !event.missing).map((event) => event.id));
  const archiveData = state.archive ? cores.calendar.fromStoredCalendarData(JSON.parse(state.archive)) : null;
  return {
    newsCount: newsIds.size,
    newsLost: news.previousIds.filter((id) => !newsIds.has(id)).length,
    newsNewKept: news.newIds.filter((id) => newsIds.has(`official-${id}`) || newsIds.has(id) || [...newsIds].some((value) => String(value).endsWith(`-${id}`))).length,
    calendarVisible: visible.size,
    calendarLost: calendar.liveIds.filter((id) => !visible.has(id)).length,
    calendarOldExtraLost: calendar.extraOldIds.filter((id) => !visible.has(id)).length,
    youtubeCount: Array.isArray(youtubeData?.videos) ? youtubeData.videos.length : 0,
    archiveCount: archiveData ? archiveData.events.length : 0,
  };
}

// ---- 場合の準備 ----
const good = () => ({
  [FILES.news]: JSON.stringify(news.previous),
  [FILES.calendar]: JSON.stringify(calendar.live),
  [FILES.youtube]: JSON.stringify(youtube.previous),
});
function reset({ site = good(), archive = JSON.stringify(calendar.live), overrides = {}, months = calendar.monthPages } = {}) {
  state.site = site;
  state.archive = archive;
  state.overrides = overrides;
  state.counters = {};
  state.requests = [];
  officialPages.months = months;
}
const NEWS_PREV = `${SITE_PREFIX}${FILES.news}`;
const CAL_PREV = `${SITE_PREFIX}${FILES.calendar}`;
const YT_PREV = `${SITE_PREFIX}${FILES.youtube}`;
const HANG = { hang: true };
const RESET = { reset: true };
const S503 = { status: 503, body: "Service Unavailable" };
const S404 = { status: 404, body: "not found" };
const EMPTY_ITEMS = { status: 200, body: JSON.stringify({ ...news.previous, items: [] }) };
const CORRUPT = { status: 200, body: '{"schema":1,"items":[{"id":' };
const EMPTY_BODY = { status: 200, body: "" };
const brokenNewsHtml = { status: 200, body: "<html><body>メンテナンス中</body></html>" };
const zeroNewsHtml = { status: 200, body: '<ul class="infoList"></ul>' };

// 期待：lost（前の正常な記事・予定・動画が公開から消えた数）は、どの場合も 0。deploy は場合ごと
const scenarios = [
  { id: "S01", group: "正常", name: "前のデータ・公式とも正常", expect: { deploy: true } },
  // 【v454 ops3】最新情報は 404 でも初回とみなさない。
  // 【v455 ops4】本当の初回は、手動の実行で news_first_build に印を付けた、その1回だけ（v454 の変数 NEWS_FIRST_BUILD=allow の代わり）
  { id: "S02", group: "初回", name: "前のデータが無い（公開中も記録の枝も 404）・手動の実行で news_first_build に印", setup: () => reset({ site: {}, archive: null }), event: "workflow_dispatch", inputs: { news_first_build: "true" }, expect: { deploy: true }, first: true },
  { id: "S03", group: "初回", name: "前のデータが無い＋公式も読めない（初回で取得失敗）・手動の実行で news_first_build に印", setup: () => reset({ site: {}, archive: null, overrides: { "equal-love.jp/*": S503 } }), event: "workflow_dispatch", inputs: { news_first_build: "true" }, expect: { deploy: true }, first: true },
  { id: "S02n", group: "初回", name: "前のデータが無い（すべて 404）・変数なし → 初回とみなさず公開しない", setup: () => reset({ site: {}, archive: null }), expect: { deploy: false }, first: true },
  { id: "S04", group: "一時的に取得できない（前のデータ）", name: "NEWS の前のデータ：通信の失敗（接続が切れる）", setup: () => reset({ overrides: { [NEWS_PREV]: RESET } }), expect: { deploy: false } },
  { id: "S05", group: "一時的に取得できない（前のデータ）", name: "NEWS の前のデータ：時間切れ（答えない）", setup: () => reset({ overrides: { [NEWS_PREV]: HANG } }), expect: { deploy: false } },
  { id: "S06", group: "一時的に取得できない（前のデータ）", name: "NEWS の前のデータ：5xx（503 が続く）", setup: () => reset({ overrides: { [NEWS_PREV]: S503 } }), expect: { deploy: false } },
  { id: "S07", group: "一時的に取得できない（前のデータ）", name: "NEWS の前のデータ：503 が1回だけ → やり直しで読める", setup: () => reset({ overrides: { [NEWS_PREV]: { seq: [S503, { pass: true }] } } }), expect: { deploy: true } },
  { id: "S08", group: "一時的に取得できない（前のデータ）", name: "NEWS の前のデータ：一時的な 404（1回だけ 404、すぐ後は読める）", setup: () => reset({ overrides: { [NEWS_PREV]: { seq: [S404, { pass: true }] } } }), expect: { deploy: true } },
  { id: "S09", group: "0件・壊れた JSON（前のデータ）", name: "NEWS の前のデータ：0件（items が空）", setup: () => reset({ overrides: { [NEWS_PREV]: EMPTY_ITEMS } }), expect: { deploy: false } },
  { id: "S10", group: "0件・壊れた JSON（前のデータ）", name: "NEWS の前のデータ：壊れた JSON", setup: () => reset({ overrides: { [NEWS_PREV]: CORRUPT } }), expect: { deploy: false } },
  { id: "S11", group: "0件・壊れた JSON（前のデータ）", name: "NEWS の前のデータ：200 で本文が空", setup: () => reset({ overrides: { [NEWS_PREV]: EMPTY_BODY } }), expect: { deploy: false } },
  { id: "S12", group: "一時的に取得できない（公式）", name: "公式 NEWS：通信の失敗", setup: () => reset({ overrides: { "equal-love.jp/news/": RESET } }), expect: { deploy: true } },
  { id: "S13", group: "一時的に取得できない（公式）", name: "公式 NEWS：時間切れ", setup: () => reset({ overrides: { "equal-love.jp/news/": HANG } }), expect: { deploy: true } },
  { id: "S14", group: "一時的に取得できない（公式）", name: "公式 NEWS：5xx", setup: () => reset({ overrides: { "equal-love.jp/news/": S503 } }), expect: { deploy: true } },
  { id: "S15", group: "一時的に取得できない（公式）", name: "公式 NEWS：404（一覧の場所が変わった）", setup: () => reset({ overrides: { "equal-love.jp/news/": S404 } }), expect: { deploy: true } },
  { id: "S16", group: "0件・壊れた（公式）", name: "公式 NEWS：0件の一覧", setup: () => reset({ overrides: { "equal-love.jp/news/": zeroNewsHtml } }), expect: { deploy: true } },
  { id: "S17", group: "0件・壊れた（公式）", name: "公式 NEWS：形の違うページ（メンテナンス中）", setup: () => reset({ overrides: { "equal-love.jp/news/": brokenNewsHtml } }), expect: { deploy: true } },
  { id: "S18", group: "0件・壊れた（公式）", name: "公式カレンダー：全部の月が0件", setup: () => reset({ months: calendar.emptyMonthPages }), expect: { deploy: true } },
  { id: "S19", group: "一部の情報源だけ失敗", name: "公式サイト全体が落ちている（NEWS・カレンダー）＋YouTube は取れる", setup: () => reset({ overrides: { "equal-love.jp/*": S503 } }), expect: { deploy: true } },
  { id: "S20", group: "一部の情報源だけ失敗", name: "YouTube の API だけ失敗（定期）＋NEWS・カレンダーは取れる", setup: () => reset(), youtubeMode: "api-fail", expect: { deploy: true } },
  { id: "S21", group: "一部の情報源だけ失敗", name: "YouTube の API 失敗＋公式も失敗（定期）", setup: () => reset({ overrides: { "equal-love.jp/*": S503 } }), youtubeMode: "api-fail", expect: { deploy: false } },
  { id: "S22", group: "一部の情報源だけ失敗", name: "カレンダーの公開中のデータだけ 503（記録の枝は読める）", setup: () => reset({ overrides: { [CAL_PREV]: S503 } }), expect: { deploy: true } },
  { id: "S23", group: "一部の情報源だけ失敗", name: "カレンダーの公開中のデータも記録の枝も読めない", setup: () => reset({ overrides: { [CAL_PREV]: S503, [ARCHIVE_KEY]: S503 } }), expect: { deploy: false } },
  { id: "S24", group: "一部の情報源だけ失敗", name: "NEWS の手順が途中で落ちた（公開中の NEWS を入れ直す）", setup: () => reset(), crash: "scripts/news/refresh-news.mjs", expect: { deploy: true } },
  { id: "S25", group: "一部の情報源だけ失敗", name: "NEWS の手順が落ち、公開中の NEWS も読めない", setup: () => reset({ overrides: { [NEWS_PREV]: S503 } }), crash: "scripts/news/refresh-news.mjs", expect: { deploy: false } },
  { id: "S26", group: "一部の情報源だけ失敗", name: "カレンダーの手順が途中で落ちた（公開中を入れ直す）", setup: () => reset(), crash: "scripts/calendar/refresh-calendar.mjs", expect: { deploy: true } },
  { id: "S27", group: "一部の情報源だけ失敗", name: "YouTube の前のデータが壊れている＋API 失敗（定期）", setup: () => reset({ overrides: { [YT_PREV]: CORRUPT } }), youtubeMode: "api-fail", expect: { deploy: false } },
  { id: "S28", group: "一部の情報源だけ失敗", name: "アプリの更新（push）の回に NEWS の前のデータが読めない", setup: () => reset({ overrides: { [NEWS_PREV]: S503 } }), event: "push", expect: { deploy: false } },
  // 【v454 ops3】公開中の最新情報だけが「2回とも 404」（ほかは読める）。前の作りでは初回として作り直し、50件より古い記事が落ちた
  { id: "S29", group: "2回とも 404（前のデータ）", name: "NEWS の前のデータだけが 404 が続く（定期）", setup: () => reset({ overrides: { [NEWS_PREV]: S404 } }), expect: { deploy: false } },
  { id: "S30", group: "2回とも 404（前のデータ）", name: "NEWS の前のデータが 404・404 → 入れ直しの時には読める（一時的）", setup: () => reset({ overrides: { [NEWS_PREV]: { seq: [S404, S404, { pass: true }] } } }), expect: { deploy: true } },
  { id: "S31", group: "2回とも 404（前のデータ）", name: "アプリの更新（push）の回に NEWS の前のデータが 404 が続く", setup: () => reset({ overrides: { [NEWS_PREV]: S404 } }), event: "push", expect: { deploy: false } },
  // 【v454 ops3・猶予の期限】サイトは動いている（索引 auto-feed.json が読める）のに NEWS だけ 404 が続く。最後の公開から48時間を過ぎたら止め続けない
  { id: "S32", group: "2回とも 404（前のデータ）", name: "NEWS だけ 404 が続く・索引は読める・最後の公開から 47時間 → まだ止める", setup: () => { reset({ overrides: { [NEWS_PREV]: S404 } }); state.site["auto-feed.json"] = JSON.stringify({ generatedAt: new Date(Date.now() - 47 * 3600000).toISOString() }); }, expect: { deploy: false } },
  { id: "S33", group: "2回とも 404（前のデータ）", name: "NEWS だけ 404 が続く・索引は読める・最後の公開から 49時間 → 猶予の期限を過ぎたので作り直して公開（知らせる）", setup: () => { reset({ overrides: { [NEWS_PREV]: S404 } }); state.site["auto-feed.json"] = JSON.stringify({ generatedAt: new Date(Date.now() - 49 * 3600000).toISOString() }); }, expect: { deploy: true }, first: true },
  // 【v455 ops4】作り直しの許可を「その1回の手動の実行だけ」にした確かめ。変数 NEWS_FIRST_BUILD=allow が残っていても、古い記事を落とさない
  { id: "S34", group: "作り直しの許可（1回限り）", name: "変数 NEWS_FIRST_BUILD=allow の消し忘れ＋一時的な 404・404（入れ直しの時には読める）・定期", setup: () => reset({ overrides: { [NEWS_PREV]: { seq: [S404, S404, { pass: true }] } } }), vars: { NEWS_FIRST_BUILD: "allow" }, expect: { deploy: true } },
  { id: "S35", group: "作り直しの許可（1回限り）", name: "変数 NEWS_FIRST_BUILD=allow の消し忘れ＋404 が続く・定期 → 作り直さず止める", setup: () => reset({ overrides: { [NEWS_PREV]: S404 } }), vars: { NEWS_FIRST_BUILD: "allow" }, expect: { deploy: false } },
  { id: "S36", group: "作り直しの許可（1回限り）", name: "変数の消し忘れ＋404 が続く・アプリの更新（push）→ 作り直さず止める", setup: () => reset({ overrides: { [NEWS_PREV]: S404 } }), event: "push", vars: { NEWS_FIRST_BUILD: "allow" }, expect: { deploy: false } },
  { id: "S37", group: "作り直しの許可（1回限り）", name: "外からの合図（手動の実行・印なし）＋404 が続く → 作り直さず止める", setup: () => reset({ overrides: { [NEWS_PREV]: S404 } }), event: "workflow_dispatch", expect: { deploy: false } },
  { id: "S38", group: "作り直しの許可（1回限り）", name: "手動の実行で印を付けたが、前のデータは読める（404 ではない）→ ふだんどおり（古い記事を残す）", setup: () => reset(), event: "workflow_dispatch", inputs: { news_first_build: "true" }, expect: { deploy: true } },
  // 【v455 ops4・記録】猶予の期限を過ぎた回に公式も読めない → 最新情報なしで公開（もう公開に無いので新しく失うものは無い）。
  // 公開で索引の時刻が新しくなるので、次の回からまた48時間止める（作り直しは公式が戻った回）。設計どおりの動きとして残す
  { id: "S40", group: "2回とも 404（前のデータ）", name: "NEWS だけ 404 が続く・最後の公開から 49時間・公式も 503 → 最新情報なしで公開（知らせる）", setup: () => { reset({ overrides: { [NEWS_PREV]: S404, "equal-love.jp/*": S503 } }); state.site["auto-feed.json"] = JSON.stringify({ generatedAt: new Date(Date.now() - 49 * 3600000).toISOString() }); }, expect: { deploy: true }, first: true },
  { id: "S39", group: "作り直しの許可（1回限り）", name: "手動の実行で印を付けたが、前のデータが読めない（503）→ 作り直さず止める（許可は 404 のときだけ）", setup: () => reset({ overrides: { [NEWS_PREV]: S503 } }), event: "workflow_dispatch", inputs: { news_first_build: "true" }, expect: { deploy: false } },
];

// 同時実行：本番のワークフローは concurrency（group: pages・queue: max）で1つずつ動く。続けて2回動いたときの「後勝ち」を確かめる
const sequences = [
  {
    id: "C01",
    group: "複数の更新（続けて2回）",
    name: "1回目で新着を公開 → 2回目は配信のキャッシュが古い（1回目の前の NEWS）が、公式は読める",
    runs: [{ setup: () => reset() }, { setup: () => (state.overrides = { [NEWS_PREV]: { cdnStale: JSON.stringify(news.previous) } }) }],
    expect: { deploy: true, newKept: true },
  },
  {
    id: "C02",
    group: "複数の更新（続けて2回）",
    name: "1回目で新着を公開 → 2回目は配信のキャッシュが古い＋公式が読めない",
    runs: [{ setup: () => reset() }, { setup: () => (state.overrides = { [NEWS_PREV]: { cdnStale: JSON.stringify(news.previous) }, "equal-love.jp/*": S503 }) }],
    expect: { deploy: true, newKept: true },
  },
  {
    id: "C03",
    group: "複数の更新（続けて2回）",
    name: "1回目で新着を公開 → 2回目は NEWS・カレンダーの公開中が古い（記録の枝は1回目で更新済み）＋公式が読めない",
    runs: [
      { setup: () => reset() },
      { setup: () => (state.overrides = { [NEWS_PREV]: { cdnStale: JSON.stringify(news.previous) }, [CAL_PREV]: { cdnStale: JSON.stringify(calendar.live) }, "equal-love.jp/*": S503 }) },
    ],
    expect: { deploy: true, newKept: true, calendarNewKept: true },
  },
  {
    id: "C04",
    group: "複数の更新（続けて2回）",
    name: "1回目で新着を公開・記録の仕事はまだ → 2回目はカレンダーの公開中が古い＋公式が読めない",
    runs: [
      { setup: () => reset(), deferArchive: true },
      { setup: () => (state.overrides = { [NEWS_PREV]: { cdnStale: JSON.stringify(news.previous) }, [CAL_PREV]: { cdnStale: JSON.stringify(calendar.live) }, "equal-love.jp/*": S503 }) },
    ],
    expect: { deploy: true, newKept: true, calendarNewKept: true },
  },
  {
    id: "C05",
    group: "複数の更新（続けて2回）",
    name: "1回目で新着を公開 → 2回目は NEWS の手順が落ち、入れ直しで読む公開中が古い",
    runs: [{ setup: () => reset() }, { setup: () => (state.overrides = { [NEWS_PREV]: { cdnStale: JSON.stringify(news.previous) } }), crash: "scripts/news/refresh-news.mjs" }],
    expect: { deploy: true, newKept: true },
  },
  {
    id: "C06",
    group: "複数の更新（続けて2回）",
    name: "記録の仕事の順番が入れかわる（2回目の成果物 → 1回目の成果物の順に記録）→ 3回目は公開中が読めない",
    runs: [
      { setup: () => reset(), deferArchive: true },
      { setup: () => (officialPages.months = renamedMonthPages()), deferArchive: true },
      { archiveOrder: [1, 0] },
      { setup: () => (state.overrides = { [CAL_PREV]: S503, "equal-love.jp/*": S503 }) },
    ],
    expect: { deploy: true, renamedKept: true },
  },
];

// 3か月先のダミーの予定 990101 の題だけを変えた、今日の公式の月のページ（記録の順番の入れかわりで、古い題に戻らないかを見る）
const RENAMED_TITLE = "【検証】ダミーの予定 990101（題が変わった）";
function renamedMonthPages() {
  return Object.fromEntries(Object.entries(calendar.monthPages).map(([key, html]) => [key, html.replace("【検証】ダミーの予定 990101</span>", `${RENAMED_TITLE}</span>`)]));
}

// ---- 流す ----
const rows = [];
function summarize(id, group, name, run, counts, expect, first = false) {
  const s = run.steps;
  const lostOk = first ? true : counts.newsLost === 0 && counts.calendarLost === 0 && (counts.youtubeCount >= youtube.previousCount || !expect.deploy);
  const deployOk = expect.deploy === undefined || run.deploy === expect.deploy;
  const newOk = !expect.newKept || counts.newsNewKept === news.newIds.length;
  const calendarNewOk = !expect.calendarNewKept || counts.calendarHasNew;
  const renamedOk = !expect.renamedKept || counts.renamed === true;
  const ok = lostOk && deployOk && newOk && calendarNewOk && renamedOk;
  const row = {
    id,
    group,
    name,
    ok,
    deploy: run.deploy,
    news: `${s.news?.outputs?.action ?? s.news?.outcome ?? "-"}（前:${s.news?.outputs?.previous_kind ?? "-"}／取得:${s.news?.outputs?.fetch ?? "-"}）`,
    newsKeepBlock: s.news_keep?.outputs?.block ?? "-",
    calendar: `${s.calendar?.outputs?.action ?? s.calendar?.outcome ?? "-"}（前:${s.calendar?.outputs?.previous ?? "-"}）`,
    calendarKeepBlock: s.calendar_keep?.outputs?.block ?? "-",
    youtube: s.youtube?.outputs?.action ?? s.youtube?.outcome ?? "-",
    ...counts,
    archive: run.archiveChanged,
  };
  rows.push(row);
  console.log(`${ok ? "OK" : "NG"} ${id} ${name}\n   deploy=${run.deploy} NEWS=${row.news} news_keep.block=${row.newsKeepBlock} カレンダー=${row.calendar} calendar_keep.block=${row.calendarKeepBlock} YouTube=${row.youtube}\n   公開中：NEWS ${counts.newsCount}件（前の記事の欠け ${counts.newsLost}・新着 ${counts.newsNewKept}/${news.newIds.length}）・カレンダー ${counts.calendarVisible}件（欠け ${counts.calendarLost}・前の月のダミー欠け ${counts.calendarOldExtraLost}）・YouTube ${counts.youtubeCount}本・記録の枝 ${counts.archiveCount}件（${run.archiveChanged}）${counts.calendarHasNew === undefined ? "" : `\n   同時実行の目印：新しい予定 990201 ${counts.calendarHasNew ? "あり" : "なし"}${counts.renamed === undefined || !expect.renamedKept ? "" : `・予定 990101 の新しい題 ${counts.renamed === null ? "（予定なし）" : counts.renamed ? "のまま" : "→ 古い題に戻った"}`}`}`);
}

const RENAMED_TITLE_KEPT = () => {
  const data = state.site[FILES.calendar] ? cores.calendar.fromStoredCalendarData(JSON.parse(state.site[FILES.calendar])) : null;
  const event = data?.events.find((item) => item.sourceId === 990101);
  return event ? event.title === RENAMED_TITLE : null;
};
const NEW_EVENT_ID = () => {
  const data = state.site[FILES.calendar] ? cores.calendar.fromStoredCalendarData(JSON.parse(state.site[FILES.calendar])) : null;
  return Boolean(data?.events.some((event) => event.sourceId === 990201 && !event.missing));
};

console.log(`比べる木：${SOURCE}\nワークフロー：${path.relative(SOURCE, WORKFLOW)}／模擬のサーバー 127.0.0.1:${PORT}／時間 1/${SCALE}`);
console.log(`ダミー：NEWS 前 ${news.previousIds.length}件＋新着 ${news.newIds.length}件／カレンダー 公開中 ${calendar.liveIds.length}件（土台 ${calendar.seedCount}件・前の月のダミー ${calendar.extraOldIds.length}件）／YouTube 前 ${youtube.previousCount}本\n`);
try {
  for (const scenario of scenarios) {
    if (ONLY && !ONLY.has(scenario.id)) continue;
    (scenario.setup ?? (() => reset()))();
    const run = await runOnce({ event: scenario.event ?? "schedule", youtubeMode: scenario.youtubeMode ?? "ok", crash: scenario.crash ?? null, label: scenario.id, vars: scenario.vars ?? {}, inputs: scenario.inputs ?? {} });
    summarize(scenario.id, scenario.group, scenario.name, run, siteCounts(), scenario.expect, scenario.first);
  }
  for (const sequence of sequences) {
    if (ONLY && !ONLY.has(sequence.id)) continue;
    let run;
    const artifacts = [];
    for (const [index, step] of sequence.runs.entries()) {
      if (step.archiveOrder) {
        // 遅れていた記録の仕事を、決めた順に動かす
        for (const at of step.archiveOrder) if (artifacts[at]) await processArchive(artifacts[at]);
        continue;
      }
      step.setup();
      run = await runOnce({ event: "schedule", crash: step.crash ?? null, deferArchive: Boolean(step.deferArchive), label: `${sequence.id}-${index + 1}` });
      artifacts.push(run.artifact);
      // 遅らせなかった回のあとで、前に遅らせた記録の仕事をまだ動かしていなければ、ここで動かす（C04：2回目のあとに1回目の記録）
      if (!step.deferArchive && sequence.id === "C04" && artifacts[0]) await processArchive(artifacts[0]);
    }
    summarize(sequence.id, sequence.group, sequence.name, run, { ...siteCounts(), calendarHasNew: NEW_EVENT_ID(), renamed: RENAMED_TITLE_KEPT() }, sequence.expect);
  }
} finally {
  server.closeAllConnections?.();
  server.close();
  if (!process.argv.includes("--keep")) process.on("exit", () => rmSync(work, { recursive: true, force: true }));
}
const externalBlocked = state.requests.length; // 模擬のサーバーに届いた要求の数（外には出ていない）
const failed = rows.filter((row) => !row.ok);
console.log(`\n合計 ${rows.length}件：成功 ${rows.length - failed.length}／失敗 ${failed.length}`);
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ workflow: WORKFLOW, at: NOW.toISOString(), rows, workDir: work }, null, 1));
if (!process.argv.includes("--keep")) rmSync(work, { recursive: true, force: true });
else console.log(`一時フォルダを残した：${work}`);
process.exit(failed.length ? 1 : 0);
