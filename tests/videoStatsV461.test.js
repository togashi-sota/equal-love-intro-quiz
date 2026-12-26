// 【v461 wf10】MV の再生回数を毎日の自動更新に組み込んだときの決まりのテスト。
// - 取得の回数（12時間に1回まで＝24時間で最大2回）・失敗したときの前の数字の扱い
// - 画面と質問AI の言葉（取得の日時・0回と出さない・古い数字・見られない動画・オフライン）
// - 統計を端末に残さない（Service Worker の箱・HTTP キャッシュ）・ワークフローの約束（鍵・成果物の保存期間・順番）
// - 聖地の候補の Summary に YouTube のデータの題を書かない
// 数字はテストのために作ったものだけ（本物の再生回数は git・テストに入れない：YouTube API の30日の決まり）。
import { assertEqual } from "./test-utils.js";
import {
  OFFICIAL_VIDEO_STATS_STALE_DAYS,
  setOfficialVideoStats,
  resetOfficialVideoStats,
  loadOfficialVideoStats,
  getOfficialVideoStatsState,
  describeVideoViewCount,
  describeStatsState,
  isViewCountStale,
  videoUnavailableSince,
  mainMvVideoId,
  videoViewCount,
  validateOfficialVideoStats,
} from "../js/officialVideos.js";
import { buildVideoStats, isRecentEnough, VIDEO_STATS_MIN_INTERVAL_HOURS } from "../scripts/youtube/videoStatsCore.mjs";
import { describeSeichiCandidatesSummary, splitSeichiCandidatesForSummary, YOUTUBE_API_CANDIDATE_KINDS, SUMMARY_TITLE_KINDS } from "../scripts/candidates/seichi-candidates-summary.mjs";
import { SEICHI_AUTO_KIND_LABELS } from "../scripts/candidates/seichiAutoCandidates.mjs";

const SEICHI_AUTO_KIND_KEYS = Object.keys(SEICHI_AUTO_KIND_LABELS);
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MV = "F3P8vcZkIh4"; // 「とくべチュ、して」の公式 MV（ID は songs.js。数字は作ったもの）
const OTHER = "hTu7a1kRXYQ";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

function statsAt(fetchedAt, extra = {}) {
  return {
    schema: 1,
    source: "youtube-data-api-v3",
    fetchedAt,
    expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(),
    videos: { [MV]: { viewCount: "31234567", fetchedAt } },
    unavailable: [],
    ...extra,
  };
}

// 取得の回数：いろいろな時刻に実行が来ても、24時間で2回を超えて API を呼ばない
function testFetchFrequency() {
  assertEqual(VIDEO_STATS_MIN_INTERVAL_HOURS, 12, "回数：前の取得から12時間以内は API を呼ばない（v461）");
  const ids = [MV];
  const start = Date.parse("2026-12-24T18:06:00Z"); // 03:06 JST の合図
  // 7日分：毎日 03:06 の合図・03:23 と 06:47 の定期・push が日中に5回（10分おきに続く日もある）
  const triggers = [];
  for (let day = 0; day < 7; day += 1) {
    const base = start + day * DAY;
    [0, 17 * 60e3, 221 * 60e3].forEach((offset) => triggers.push(base + offset));
    [6, 6.2, 6.4, 11, 13.5, 20].forEach((hours) => triggers.push(base + hours * HOUR));
  }
  triggers.sort((a, b) => a - b);
  let published = null;
  const fetchTimes = [];
  triggers.forEach((time) => {
    const now = new Date(time);
    if (isRecentEnough(published, now)) return; // API を呼ばない（公開中の数字のまま）
    const { data } = buildVideoStats({ wantedIds: ids, items: [{ id: MV, status: { privacyStatus: "public" }, statistics: { viewCount: String(1000 + fetchTimes.length) } }], previous: published, now });
    fetchTimes.push(time);
    published = data;
  });
  const maxIn24h = Math.max(...fetchTimes.map((time) => fetchTimes.filter((other) => other >= time && other < time + DAY).length));
  assertEqual(maxIn24h <= 2, true, `回数：push が続く日でも、24時間で API を呼ぶのは2回まで（模擬 ${triggers.length} 回の実行で ${fetchTimes.length} 回の取得）`);
  const gaps = fetchTimes.slice(1).map((time, index) => time - fetchTimes[index]);
  assertEqual(Math.max(...gaps) <= 24 * HOUR, true, "回数：毎日1回は取り直す（今の数に合わせる努力：開発者ポリシー III.E.4.e）");
}

// 失敗が続いたとき：数字は前の日時のまま。3日で「最新ではない」、【v463】27日で公開物から外す（アプリは30日で出さない）
function testFailureTimeline() {
  const t0 = new Date("2026-12-24T18:06:00Z");
  const { data: first } = buildVideoStats({ wantedIds: [MV], items: [{ id: MV, status: { privacyStatus: "public" }, statistics: { viewCount: "500" } }], previous: null, now: t0 });
  let published = first;
  const seen = [];
  [1, 2, 3, 10, 26, 27, 29, 30].forEach((days) => {
    const now = new Date(t0.getTime() + days * DAY);
    const { data } = buildVideoStats({ wantedIds: [MV], items: null, previous: published, now, fetchError: "403 quotaExceeded" });
    if (data) published = data;
    setOfficialVideoStats(data, { now });
    const view = describeVideoViewCount(MV, { now });
    seen.push([days, data ? data.videos[MV].fetchedAt === t0.toISOString() : null, view.status]);
  });
  // 【v463 mvui11】期待を変えた：前の数字を使い回してよいのは取得から27日未満（共通の決まり。実行の抜け・遅れがあっても公開物に30日を超えて残さない余裕 3日）。
  //   v461 の期待は「29日目もまだ公開物に残る（stale）」だった。今は 27日目から公開物に入れない（アプリは「準備中」）。
  //   アプリの表示の線（3日で注記・30日で出さない）は変えていない（下の testViewCountWords と v463 のテスト）
  assertEqual(
    seen,
    [[1, true, "fresh"], [2, true, "fresh"], [3, true, "stale"], [10, true, "stale"], [26, true, "stale"], [27, null, "pending"], [29, null, "pending"], [30, null, "pending"]],
    "失敗が続く：前の日時のまま（新しく見せない）→ 3日で「最新ではない」→ 27日で公開物から外す（0 と出さない）"
  );
  resetOfficialVideoStats();
}

// 画面の1行の言葉
async function testViewCountWords() {
  const fetchedAt = "2026-12-24T21:00:00Z"; // 2026-12-25 06:00 JST
  const now = new Date("2026-12-25T03:00:00Z");
  resetOfficialVideoStats();
  assertEqual(describeVideoViewCount(MV, { now }).text, "再生回数は準備中", "言葉：まだ読んでいない・ファイルが無いときは「準備中」");
  setOfficialVideoStats(statsAt(fetchedAt), { now });
  assertEqual(describeVideoViewCount(MV, { now }), { status: "fresh", text: "再生回数 31,234,567回", note: "（2026年12月25日 06:00 時点・YouTube）" }, "言葉：数字には取得の日時（日本時間）と YouTube を添える");
  const later = new Date(Date.parse(fetchedAt) + OFFICIAL_VIDEO_STATS_STALE_DAYS * DAY);
  const stale = describeVideoViewCount(MV, { now: later });
  assertEqual([stale.status, stale.note.includes("2026年12月25日 06:00 時点"), stale.note.includes("最新の数ではありません")], ["stale", true, true], "言葉：取得から3日を過ぎた数字は、日時を添えて「最新の数ではありません」");
  assertEqual(describeVideoViewCount(MV, { now: new Date(later.getTime() - 60e3) }).status, "fresh", "言葉：3日の少し前は、ふつうの表示");
  assertEqual(describeVideoViewCount(OTHER, { now }).status, "noCount", "言葉：読めたが、その動画の数字が無いときは「取得できていません」");
  setOfficialVideoStats(statsAt(fetchedAt, { videos: {}, unavailable: [{ id: MV, since: "2026-12-24T21:00:00.000Z" }] }), { now });
  const gone = describeVideoViewCount(MV, { now });
  assertEqual([gone.status, gone.text.includes("公開されていません"), gone.note.includes("2026年12月25日 06:00"), /\d回/.test(gone.text + gone.note)], ["unavailable", true, true, false], "言葉：非公開・削除の動画は「公開されていません」と、いつの確認かを出す（数字は出さない）");
  assertEqual(videoUnavailableSince(MV), "2026-12-24T21:00:00.000Z", "言葉：見られなくなった日時を返す");
  // 状態ごと：どれも「0回」と出さない
  const texts = [];
  for (const [label, fetchImpl] of [
    ["404", async () => ({ ok: false, status: 404, json: async () => ({}) })],
    ["503", async () => ({ ok: false, status: 503, json: async () => ({}) })],
    ["壊れた形", async () => ({ ok: true, status: 200, json: async () => ({ schema: 9 }) })],
    ["通信の失敗", async () => { throw new TypeError("Failed to fetch"); }],
  ]) {
    resetOfficialVideoStats();
    await loadOfficialVideoStats({ fetchImpl, force: true });
    const view = describeVideoViewCount(MV, { now });
    texts.push([label, getOfficialVideoStatsState().state, view.status]);
    assertEqual(/(^|[^0-9,])0回/.test(view.text + view.note + describeStatsState()), false, `言葉：${label} のとき「0回」と出さない`);
  }
  assertEqual(texts, [["404", "missing", "pending"], ["503", "error", "error"], ["壊れた形", "invalid", "error"], ["通信の失敗", "error", "error"]], "言葉：ファイルが無い・読めない・形が違う・通信の失敗を分ける");
  // オフライン（navigator.onLine が false）
  const descriptor = Object.getOwnPropertyDescriptor(navigator, "onLine");
  try {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    resetOfficialVideoStats();
    await loadOfficialVideoStats({ fetchImpl: async () => { throw new TypeError("Failed to fetch"); }, force: true });
    assertEqual([getOfficialVideoStatsState().state, describeVideoViewCount(MV, { now }).text, describeStatsState().includes("オフライン")], ["offline", "オフラインのため、再生回数は表示していません", true], "言葉：オフラインのときは、そう案内する（古い数字を出さない）");
    // オフラインの後は、次に開いたときに読み直す
    let calls = 0;
    await loadOfficialVideoStats({ fetchImpl: async () => { calls += 1; return { ok: true, status: 200, json: async () => statsAt(new Date(Date.now() - HOUR).toISOString()) }; } });
    assertEqual([calls, getOfficialVideoStatsState().state], [1, "ready"], "言葉：オフラインの後に開き直すと読み直す");
  } finally {
    if (descriptor) Object.defineProperty(navigator, "onLine", descriptor);
    else delete navigator.onLine;
  }
  // ファイル全体が古いとき、注記にも出す
  setOfficialVideoStats(statsAt(fetchedAt), { now: later });
  assertEqual(describeStatsState(getOfficialVideoStatsState(), { now: later }).includes("最新の数ではありません"), true, "言葉：最後の取得が3日より前なら、図鑑の注記にも「最新の数ではありません」");
  assertEqual(isViewCountStale({ fetchedAt: "壊れた日時" }), false, "言葉：日時が読めないものを「古い」とは決めない（数字も出ない）");
  resetOfficialVideoStats();
}

// 質問AI：古い数字・オフライン
function testQaWords() {
  const ask = (question, today) => answerQuestion(question, { today, conversation: createQaConversation() });
  assertEqual(mainMvVideoId("tokubechu-shite"), MV, "質問AI：テストの動画はとくべチュの公式 MV");
  setOfficialVideoStats(statsAt("2026-12-22T21:00:00Z"), { now: new Date("2026-12-23T03:00:00Z") });
  const fresh = ask("とくべチュのMVって何万回再生？", "2026-12-23").text;
  // 【v463 qa11】質問AI の言い方は「約○万回（○月○日 ○時 時点・YouTube）」（正確な数は details）
  assertEqual([fresh.includes("約3,123万回（12月23日 6時 時点・YouTube）です"), fresh.includes("最新の数ではありません")], [true, false], "質問AI：新しい数字は取得の日時つき（最新の数ではない、と言わない）");
  const old = ask("とくべチュのMVって何万回再生？", "2026-12-27").text;
  assertEqual([old.includes("約3,123万回（12月23日 6時 時点・YouTube）でした"), old.includes("最新の数ではありません")], [true, true], "質問AI：取得から3日を過ぎた数字は「○時点で〜でした。最新の数ではありません」");
  resetOfficialVideoStats();
  const descriptor = Object.getOwnPropertyDescriptor(navigator, "onLine");
  return (async () => {
    try {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
      await loadOfficialVideoStats({ fetchImpl: async () => { throw new TypeError("Failed to fetch"); }, force: true });
      const offline = ask("とくべチュのMVって何万回再生？", "2026-12-23").text;
      assertEqual([offline.includes("オフラインのため"), /\d回/.test(offline)], [true, false], "質問AI：オフラインのときは、そう答える（数を推定しない）");
    } finally {
      if (descriptor) Object.defineProperty(navigator, "onLine", descriptor);
      else delete navigator.onLine;
      resetOfficialVideoStats();
    }
  })();
}

// 端末に残さない：Service Worker の箱・HTTP キャッシュ・localStorage
async function testDeviceStorage() {
  const sw = await fetchText("./sw.js");
  const patternLine = sw.split("\n").find((line) => line.startsWith("const YOUTUBE_DATA_URL_PATTERN"));
  assertEqual(patternLine?.includes("official-video-stats"), false, "端末：再生回数は YouTube のデータの箱（network-first）に入れない");
  assertEqual(
    [sw.includes("const VIDEO_STATS_URL_PATTERN = /\\/data\\/official-video-stats\\.json$/;"), /if \(isVideoStatsRequest\(event\.request\.url\)\) \{\n\s+event\.respondWith\(videoStatsNetworkOnly\(event\)\);/.test(sw), /function videoStatsNetworkOnly[\s\S]*?cache: "no-store"[\s\S]*?\n\}/.test(sw), /async function videoStatsNetworkOnly[\s\S]*?\n\}/.exec(sw)?.[0].includes("cache.put")],
    [true, true, true, false],
    "端末：再生回数は Service Worker で network-only（箱に入れない・HTTP キャッシュも通さない）"
  );
  assertEqual(sw.indexOf("isVideoStatsRequest(event.request.url)") < sw.indexOf("isYoutubeDataRequest(event.request.url)") && sw.indexOf("isVideoStatsRequest(event.request.url)") > sw.indexOf('self.addEventListener("fetch"'), true, "端末：fetch の中で、YouTube のデータの箱より先に判定する");
  assertEqual(/self\.addEventListener\("activate"[\s\S]*?purgeVideoStatsCopies\(\)/.test(sw), true, "端末：更新のとき、前の作りで箱に入った写しを消す");
  if (typeof caches !== "undefined") {
    // 前の作り（v460）で箱に入った写しを模擬して、消えることを確かめる
    const cache = await caches.open("equal-love-youtube-data");
    const url = new URL("./data/official-video-stats.json", location.href).href;
    const keep = new URL("./data/youtube-appearances.json?wf10-test", location.href).href;
    await cache.put(url, new Response("{}"));
    await cache.put(keep, new Response("{}"));
    const source = /async function purgeVideoStatsCopies\(\) \{[\s\S]*?\n\}/.exec(sw)[0];
    const pattern = /const VIDEO_STATS_URL_PATTERN = (.*);/.exec(sw)[1];
    // sw.js の関数をそのまま動かす（同じ名前の箱・同じ決まり）
    const purge = new Function("caches", `const YOUTUBE_DATA_CACHE_NAME = "equal-love-youtube-data"; const VIDEO_STATS_URL_PATTERN = ${pattern}; function isVideoStatsRequest(url) { return VIDEO_STATS_URL_PATTERN.test(new URL(url).pathname); } ${source}; return purgeVideoStatsCopies();`);
    await purge(caches);
    assertEqual([Boolean(await cache.match(url)), Boolean(await cache.match(keep))], [false, true], "端末：箱の中の再生回数の写しだけを消す（出演図鑑のデータは残す）");
    await cache.delete(keep);
  }
  const app = await fetchText("./js/officialVideos.js");
  // コメント（「localStorage には書かない」などの説明）を除いて、コードだけを見る
  const codeOnly = (text) => text.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  const statsPart = codeOnly(app.slice(app.indexOf("// ---- 今の再生回数")));
  assertEqual([/localStorage|indexedDB|caches\.open/.test(statsPart), statsPart.includes('cache: "no-store"')], [false, true], "端末：再生回数は localStorage・IndexedDB・箱に書かず、HTTP キャッシュにも残さない（no-store）");
  const screen = await fetchText("./js/officialVideosScreen.js");
  assertEqual(/localStorage|indexedDB/.test(codeOnly(screen.slice(screen.indexOf("function buildViewCountLine"), screen.indexOf("function playInline")))), false, "端末：画面の再生回数の行も保存しない");
}

// ワークフローの約束（再生回数の手順）
async function testWorkflow() {
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const stepOf = (name) => {
    const start = workflow.indexOf(`- name: ${name}`);
    return start < 0 ? "" : workflow.slice(start, workflow.indexOf("\n      - name:", start + 10));
  };
  const stats = stepOf("MV・公式動画図鑑の再生回数を作る");
  assertEqual(
    [stats.includes("id: videostats"), stats.includes("continue-on-error: true"), stats.includes("if: ${{ !cancelled() }}"), stats.includes("YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}"), stats.includes("--force"), /echo[^\n]*YOUTUBE_API_KEY/.test(stats)],
    [true, true, true, true, false, false],
    "ワークフロー：再生回数は独立した手順（失敗してもほかを止めない・鍵は環境変数だけ・ログに出さない・間隔の決まりを外さない）"
  );
  assertEqual([stats.includes("checkVideoStatsOutput"), stats.includes("validateOfficialVideoStats"), (stats.match(/rm -f "\$OUT"/g) ?? []).length], [true, true, 2], "ワークフロー：途中で落ちた・検査に通らないファイルは公開物に入れない");
  const order = ["id: youtube\n", "id: videostats", "id: news\n", "id: publish", "公開用データをアップロード"].map((marker) => workflow.indexOf(marker));
  assertEqual(order.every((index, i) => index > 0 && (i === 0 || index > order[i - 1])), true, "ワークフロー：再生回数は YouTube の手順のあと、公開の判断の前（公開するかの判断には使わない）");
  const publish = stepOf("公開するかを決める");
  assertEqual(/videostats/.test(publish), false, "ワークフロー：再生回数の成否で公開を止めない・始めない");
  assertEqual(workflow.includes("grep -v '^!! data/official-video-stats.json$'"), true, "ワークフロー：git の確かめで、再生回数のファイルだけを許す");
  const pagesUpload = stepOf("公開用データをアップロード");
  assertEqual(pagesUpload.includes("retention-days: 1"), true, "ワークフロー：公開物の成果物（再生回数を含む）は1日で消す（30日より短い）");
  const reviewUpload = stepOf("確認候補のレビュー用ファイルを残す（7日で消える）");
  assertEqual([reviewUpload.includes("retention-days: 7"), reviewUpload.includes("/seichi-candidates"), reviewUpload.includes("/official-video-candidates"), reviewUpload.includes("continue-on-error: true"), reviewUpload.includes("if-no-files-found: ignore")], [true, true, true, true, true], "ワークフロー：確認候補（聖地・公式動画）のレビュー用ファイルは7日で消える（YouTube のデータの30日より短い）");
  // 【v461 wf10・取りまとめ役の連絡】公式動画図鑑・MV メモリアルの確認候補（mvdata10）：無い版では何もしない・Issue に書かない・確定しない
  const videoCandidates = stepOf("公式動画図鑑・MV メモリアルの確認候補を並べる（確認待ち・公開しない）");
  assertEqual(
    [videoCandidates.includes("continue-on-error: true"), videoCandidates.includes('[ -f "$VIDEO_CANDIDATES_SCRIPT" ] || {'), /gh issue|js\/data|--feed-out/.test(videoCandidates), videoCandidates.includes('--out "$DIR/'), videoCandidates.includes('DIR="$RUNNER_TEMP/official-video-candidates"')],
    [true, true, false, true, true],
    "ワークフロー：公式動画の確認候補は Summary（件数）と $RUNNER_TEMP だけ。Issue・データに書かない。スクリプトが無い版では何もしない"
  );
  // 【v466 wf13】公開物の控え（成果物 pages-safe-copy）だけは35日残す。中身は指紋の一覧と git に無いファイルだけで、YouTube API のデータを入れない
  //   （30日の決まりの外。中身の確かめは tests/safeCopyV466.test.js）。それ以外の成果物は、これまでどおり7日以内（2段目が v465 のままの版では控えの手順が無い）
  const safeCopyStart = workflow.includes("id: safecopy_restore") ? workflow.indexOf("- name: 公開物の控えを残す（35日）") : -1;
  const safeCopyKeep = safeCopyStart < 0 ? "" : workflow.slice(safeCopyStart, workflow.indexOf("\n  deploy:", safeCopyStart));
  const retentions = [...workflow.replace(safeCopyKeep, "").matchAll(/retention-days: (\d+)/g)].map((match) => Number(match[1]));
  assertEqual(retentions.every((days) => days <= 7), true, "ワークフロー：どの成果物も7日以内に消える（v466：YouTube API のデータを含まない公開物の控えだけ35日）");
  if (safeCopyStart >= 0) {
    assertEqual(
      [safeCopyKeep.includes("name: pages-safe-copy"), safeCopyKeep.includes("path: ${{ runner.temp }}/safe-copy"), safeCopyKeep.includes("retention-days: 35"), (workflow.match(/retention-days: (\d+)/g) ?? []).filter((line) => Number(line.split(": ")[1]) > 7).length],
      [true, true, true, 1],
      "ワークフロー（v466）：7日を超えて残すのは、公開物の控え（pages-safe-copy・$RUNNER_TEMP/safe-copy・YouTube API のデータを含まない）の35日の1か所だけ"
    );
  }
  // 成果物に入れるのは決めたものだけ（再生回数のファイルは Pages 用だけ。calendar-data には入れない）
  const calendarUpload = stepOf("＝LOVEカレンダーのデータを記録の仕事へ渡す");
  assertEqual(calendarUpload.includes("path: data/official-schedule.json"), true, "ワークフロー：カレンダーの成果物はカレンダーのデータだけ");
  const seichi = stepOf("聖地の候補をまとめに並べる（確認待ち・公開しない）");
  assertEqual([seichi.includes("seichiAutoCandidates.mjs"), seichi.includes("seichi-candidates-summary.mjs"), seichi.includes("--check-links"), seichi.includes("snsPlaceCandidates.mjs")], [true, true, false, true], "ワークフロー：聖地はまとめ版（外へ行かない）。落ちたら前の形で並べる");
  const script = await fetchText("./scripts/youtube/refresh-video-stats.mjs");
  const summaryPart = script.slice(script.indexOf("if (process.env.GITHUB_STEP_SUMMARY)"));
  assertEqual([/viewCount|data\.videos|items|title|apiKey|\$\{key\}|url/i.test(summaryPart), summaryPart.includes("report.fresh")], [false, true], "スクリプト：Summary には数だけ（題・再生回数・鍵・URL を書かない）");
}

// 聖地の候補の Summary
function testSeichiSummary() {
  const result = {
    generatedOn: "2026-12-24",
    inputs: { newsFetchedAt: null, calendarFetchedAt: null, youtubeFetchedAt: null, spots: 1, appearances: 1 },
    counts: {},
    candidates: [
      { id: "a", kind: "youtube", title: "テストの動画の題A", date: "2026-12-01", evidence: [{ label: "公式 YouTube の動画", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA" }] },
      { id: "b", kind: "mv", title: "テストの MV の題B", date: "2026-12-02", evidence: [] },
      { id: "c", kind: "news-place", title: "テストのお知らせC", date: "2026-12-03", evidence: [{ label: "公式 NEWS", url: "https://equal-love.jp/news/detail/1" }] },
    ],
  };
  const text = describeSeichiCandidatesSummary(result);
  assertEqual([text.includes("テストの動画の題A"), text.includes("テストの MV の題B"), text.includes("AAAAAAAAAAA"), text.includes("テストのお知らせC")], [false, false, false, true], "聖地の Summary：YouTube のデータから作った候補の題・動画は書かない（公式 NEWS の候補は書く）");
  assertEqual([text.includes("：1件（YouTube のデータなので、題はここに書かない）"), text.includes("review-candidates")], [true, true], "聖地の Summary：YouTube の候補は件数と、レビュー用のファイルの名前だけ");
  assertEqual(splitSeichiCandidatesForSummary(result).withheld, { mv: 1, youtube: 1 }, "聖地の Summary：外した件数を種類ごとに数える");
  assertEqual(YOUTUBE_API_CANDIDATE_KINDS, ["mv", "youtube"], "聖地の Summary：YouTube のデータから作る種類");
  // 知らない種類（seichiAutoCandidates に種類が増えた・名前が変わった）は、題を書かず件数だけ（許可した種類だけを出す守り）
  const unknown = describeSeichiCandidatesSummary({ ...result, candidates: [{ id: "d", kind: "youtube-v2", title: "新しい種類の題D", date: "2026-12-04", evidence: [{ label: "x", url: "https://www.youtube.com/watch?v=DDDDDDDDDDD" }] }] });
  assertEqual([unknown.includes("新しい種類の題D"), unknown.includes("DDDDDDDDDDD"), unknown.includes("youtube-v2 1件")], [false, false, true], "聖地の Summary：知らない種類の候補は題・動画を書かず件数だけ");
  assertEqual(SEICHI_AUTO_KIND_KEYS.every((kind) => YOUTUBE_API_CANDIDATE_KINDS.includes(kind) || SUMMARY_TITLE_KINDS.includes(kind)), true, "聖地の Summary：今の候補の種類は、どれも「件数だけ」か「題を書く」のどちらかに決まっている");
  assertEqual(result.candidates.length, 3, "聖地の Summary：元の候補（レビュー用のファイルに入る）は変えない");
}

async function testRegistration() {
  const html = await fetchText("./tests.html");
  assertEqual(html.includes('import { runVideoStatsV461Tests } from "./tests/videoStatsV461.test.js";') && html.includes("await runVideoStatsV461Tests();"), true, "登録：tests.html に入っている");
}

// 【v461 統合のレビュー R1・S5】前の数を残した1本だけが古くても、ほかの動画の数は消えない。0 はアプリでも受け付けない
function testOneOldVideoDoesNotHideAll() {
  const DAY = 864e5;
  const now = new Date("2027-02-01T00:00:00.000Z");
  const fresh = new Date(now.getTime() - 2 * 3600e3).toISOString();
  const old = new Date(now.getTime() - 31 * DAY).toISOString();
  const OTHER = "ZGVXDsrSMRs";
  const data = { schema: 1, source: "youtube-data-api-v3", fetchedAt: fresh, expiresAt: new Date(Date.parse(old) + 30 * DAY).toISOString(),
    videos: { [MV]: { viewCount: "1234", fetchedAt: fresh }, [OTHER]: { viewCount: "99", fetchedAt: old } }, unavailable: [] };
  setOfficialVideoStats(data, { now });
  assertEqual([getOfficialVideoStatsState().state, videoViewCount(MV, { now })?.count ?? null, videoViewCount(OTHER, { now })],
    ["ready", 1234, null], "R1：古い1本（31日前）は出さず、新しく取れた MV の数は出す（ファイル全体を期限切れにしない）");
  assertEqual(validateOfficialVideoStats({ ...data, videos: { [MV]: { viewCount: "0", fetchedAt: fresh } } }, { now }).ok, false, "S5：再生回数 0 のファイルはアプリでも受け付けない");
  resetOfficialVideoStats();
}

export async function runVideoStatsV461Tests() {
  testFetchFrequency();
  testFailureTimeline();
  await testViewCountWords();
  await testQaWords();
  await testDeviceStorage();
  await testWorkflow();
  testSeichiSummary();
  await testRegistration();
  testOneOldVideoDoesNotHideAll();
}
