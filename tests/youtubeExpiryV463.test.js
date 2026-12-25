// 【v463 ytp11】YouTube のデータの期限（2026-12-24 本人の依頼【1】）を確かめる。
// YouTube API Services 開発者ポリシー III.E.4：API のデータ（統計・題・公開日など）は、取得から30日を超えてどこにも残さない。
// 確かめること：
//   1. 公開物で前のデータを使い回してよいのは、取得から27日未満まで（出演図鑑・索引の MV の項目）。アプリの表示の線（30日）は変えない
//   2. 期限の守り（scripts/youtube/expiryGuard.mjs）：公開しない回でも27日以上なら外した公開を強制する。強制しない場合（dry_run・古いコード・block）
//   3. 手元の公開物から27日以上のデータを外す（新しい数字・題は作らない）・手動の指示で全部外す
//   4. Issue・Summary の文に題・説明・再生回数・MV の公開日を書かない
//   5. 端末：Service Worker の箱から30日以上の写しを返さない・消す。アプリの読み込みは no-store
//   6. ワークフロー：期限の守りは独立した手順・入力 remove_youtube_data・公開の条件
// 本物の API・本番のサイトには触れない（偽の箱・偽の通信だけ）。node（v463\ytp11\tools\run_node_tests.mjs）でも、tests.html でも動く。
// 【2段階の公開】1段目（js・sw.js・tests）だけが入った版では、scripts/youtube/expiryGuard.mjs とワークフローの手順がまだ無い。
//   ワークフローに期限の守り（id: ytexpiry）があるときだけ 2〜4・6 を確かめる（あるのに expiryGuard.mjs が読めなければ失敗にする）。
import { assertEqual } from "./test-utils.js";
import { YOUTUBE_DATA_REUSE_DAYS, YOUTUBE_DATA_MAX_AGE_DAYS, isYoutubeDataReusable, isYoutubeDataExpired } from "../js/youtubeAppearanceData.js";
import { decideYoutubePublication } from "../js/youtubeRefreshCore.js";
import { buildMvItems, buildAutoFeed, interpretAutoFeed, issueWhenOf, issueTitleOf, describeAutoFeedForIssue, isYoutubeItemReusable, isYoutubeItemShowable, AUTO_FEED_SCHEMA } from "../js/autoFeedCore.js";
import { loadAutoFeedData, setAutoFeedSnapshotForTest } from "../js/autoFeedData.js";

// 2段目（scripts・.github）の部品。期限の守りの手順があるときだけ読み込む
let EXPIRY_GUARD_LIMIT_DAYS, youtubeContentOf, describePublished, decideExpiryGuard, planLocalCleanup, shouldRestorePublishedAppearances, describeGuardSummary, describeGuardForIssue, describeDailyNotice, auditStateOf;
async function loadStageTwo() {
  const guard = await import("../scripts/youtube/expiryGuard.mjs");
  ({ EXPIRY_GUARD_LIMIT_DAYS, youtubeContentOf, describePublished, decideExpiryGuard, planLocalCleanup, shouldRestorePublishedAppearances, describeGuardSummary, describeGuardForIssue, auditStateOf } = guard);
  ({ describeDailyNotice } = await import("../scripts/candidates/reviewQueueCore.mjs"));
}

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-01-20T03:00:00.000Z");
const ago = (days) => new Date(NOW.getTime() - days * DAY).toISOString();
const MV_ID = "ytp11MvTst1";
const SECRET_TITLE = "＝LOVE『期限テストの曲』MV";

// 形の検査に通る、合成の出演図鑑のデータ（本物の題・数ではない）
function appearances(fetchedDaysAgo, { withChannel = false } = {}) {
  const fetchedAt = ago(fetchedDaysAgo);
  return {
    schema: 1,
    source: "YouTube Data API v3",
    fetchedAt,
    expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(),
    counts: {},
    videos: [{ id: MV_ID, title: SECRET_TITLE, publishedAt: "2026-09-01", kind: "video", status: "group-only", memberIds: [], footageMemberIds: [], privacy: "public" }],
    ...(withChannel ? { officialChannel: { channelId: "x", label: "x", fetchedAt, videos: [{ id: MV_ID, title: SECRET_TITLE, publishedAt: "2026-09-01" }] } } : {}),
  };
}

function stats(daysAgoList) {
  const videos = {};
  daysAgoList.forEach((days, index) => (videos[`ytp11Stat0${index}`] = { viewCount: String(123456789 + index), fetchedAt: ago(days), publishedOn: "2026-09-01" }));
  const times = daysAgoList.map((days) => Date.parse(ago(days)));
  return { schema: 1, source: "youtube-data-api-v3", fetchedAt: new Date(Math.max(...times)).toISOString(), expiresAt: new Date(Math.min(...times) + 30 * DAY).toISOString(), videos, unavailable: [] };
}

function mvItem(fetchedDaysAgo, id = MV_ID) {
  const fetchedAt = ago(fetchedDaysAgo);
  return {
    key: `mv:${id}`,
    kind: "mv",
    title: SECRET_TITLE,
    date: "2026-09-01",
    state: "published",
    review: "auto",
    memberIds: [],
    songIds: [],
    detail: { videoId: id },
    source: { label: "＝LOVE 公式 YouTube", url: `https://www.youtube.com/watch?v=${id}` },
    fetchedAt,
    expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(),
    todo: "テスト",
    links: [{ type: "open", screen: "mvBook", params: {}, label: "MV 図鑑で見る" }],
  };
}

function feed(items, generatedDaysAgo = 0) {
  return { schema: AUTO_FEED_SCHEMA, note: "test", generatedAt: ago(generatedDaysAgo), generatedOn: ago(generatedDaysAgo).slice(0, 10), sources: {}, items, hiddenKeys: [], rejectedKeys: [], ledger: [] };
}

const newsItem = () => ({ key: "news:99999", kind: "news", title: "公式のお知らせ（テスト）", date: "2027-01-10", state: "announced", review: "pending", memberIds: [], songIds: [], detail: {}, source: { label: "＝LOVE 公式サイト", url: "https://equal-love.jp/news/detail/99999" }, fetchedAt: ago(1), todo: "テスト", links: [] });

// ---------------------------------------------------------------- 1. 27日の線
function testReuseLimit() {
  assertEqual([YOUTUBE_DATA_REUSE_DAYS, YOUTUBE_DATA_MAX_AGE_DAYS], [27, 30], "期限：使い回しは27日（共通の数字・置き場所は js/youtubeAppearanceData.js）、表示は30日のまま");
  assertEqual([isYoutubeDataReusable(appearances(26.9), NOW), isYoutubeDataReusable(appearances(27), NOW), isYoutubeDataExpired(appearances(27), NOW), isYoutubeDataExpired(appearances(29.9), NOW)], [true, false, false, false], "期限：26.9日は使い回せる・27日は使い回さない（アプリはまだ表示してよい＝30日の前）");
  assertEqual(isYoutubeDataReusable({ ...appearances(1), fetchedAt: "壊れた" }, NOW), false, "期限：取得の日時が読めないデータは使い回さない");
  const failed = { ok: false, error: "模擬の失敗" };
  const table = [
    ["push", 26, "publish-previous"],
    ["push", 27, "publish-without-data"],
    ["schedule", 26, "keep-live"],
    ["schedule", 27, "publish-without-data"],
    ["dispatch", 28.5, "publish-without-data"],
  ].map(([trigger, days]) => decideYoutubePublication({ trigger, fresh: failed, previous: appearances(days), now: NOW }).action);
  assertEqual(table, ["publish-previous", "publish-without-data", "keep-live", "publish-without-data", "publish-without-data"], "出演図鑑：取得に失敗した日、前のデータは27日未満なら使い回し、27日以上なら外して公開（30日まで待たない）");
  // 索引の MV の項目
  const songs = [];
  assertEqual([buildMvItems({ youtubeData: appearances(26), songs, now: NOW }).length, buildMvItems({ youtubeData: appearances(27), songs, now: NOW }).length], [1, 0], "索引：27日以上の YouTube のデータからは MV の項目を作らない");
  assertEqual([isYoutubeItemReusable(mvItem(26.5), NOW), isYoutubeItemReusable(mvItem(27), NOW), isYoutubeItemShowable(mvItem(29), NOW), isYoutubeItemShowable(mvItem(30), NOW)], [true, false, true, false], "索引：MV の項目は27日未満だけ使い回す・アプリは30日まで出す");
  const { fetchedAt, ...noFetched } = mvItem(1);
  const { expiresAt, fetchedAt: _f, ...noTimes } = mvItem(1);
  assertEqual([isYoutubeItemReusable(noFetched, NOW), isYoutubeItemShowable(noTimes, NOW), Boolean(fetchedAt && expiresAt)], [true, false, true], "索引：取得の日時が無い古い形は期限から数える・期限も無い MV の項目は出さない");
  // 前の索引からの引き継ぎ（YouTube のデータが無い日）
  const carried = (days) => buildAutoFeed({ previousFeed: feed([mvItem(days), newsItem()], 1), now: NOW }).data.items.filter((item) => item.kind === "mv").length;
  assertEqual([carried(26), carried(27)], [1, 0], "索引：YouTube のデータが無い日、前の索引の MV の項目は27日未満だけ引き継ぐ");
  // アプリの表示（v462 のデータでも動く）：期限の無い MV の項目は出さない。ほかの種類は今までどおり
  const shown = interpretAutoFeed(feed([mvItem(29), { ...mvItem(1, "ytp11MvTst2"), expiresAt: undefined, fetchedAt: undefined }, newsItem()]), { now: NOW }).items.map((item) => item.key);
  assertEqual(shown, ["mv:ytp11MvTst1", "news:99999"], "アプリ：29日の MV は出す・期限の分からない MV は出さない・お知らせ（期限なし）は今までどおり出す");
}

// ---------------------------------------------------------------- 2. 期限の守りの判断
function testGuardDecision() {
  assertEqual(EXPIRY_GUARD_LIMIT_DAYS, YOUTUBE_DATA_REUSE_DAYS, "守り：期限の守りの線は共通の数字（27日）を使う");
  const read = (a, s, f) => ({ appearances: a, stats: s, feed: f });
  const ok = (data) => ({ state: "ok", data });
  const fresh = describePublished(read(ok(appearances(1)), ok(stats([1, 1])), ok(feed([mvItem(1)]))), NOW);
  const old = describePublished(read(ok(appearances(27.5)), ok(stats([2, 28])), ok(feed([mvItem(27.2), newsItem()]))), NOW);
  assertEqual([fresh.appearances.overLimit, fresh.stats.overLimit, fresh.feed.overLimit, old.appearances.overLimit, old.stats.overLimit, old.feed.overLimit], [false, false, false, true, true, true], "守り：公開中の3つのファイルの古さ（再生回数はいちばん古い数字・索引は MV の項目だけで数える）");
  const noMv = describePublished(read({ state: "absent", data: null }, { state: "unreadable", data: null }, ok(feed([newsItem()]))), NOW);
  assertEqual([noMv.appearances.present, noMv.stats.present, noMv.feed.present, noMv.feed.overLimit], [false, false, false, false], "守り：無い・読めない・MV の無い索引は「YouTube のデータが無い」");
  assertEqual(youtubeContentOf("appearances", appearances(3, { withChannel: true })).count, 1, "守り：出演図鑑の動画の数を数える（題は見ない）");
  // 【v465 audit12】点検の手順はいつも block= を書くので、ふだんの値は "false"（v463 は空＝「点検の手順が無い版」として扱っていた。今の空は「点検の結果が無い」）
  const base = { event: "schedule", dryRun: "", removeRequested: "", publishDeploy: "false", stale: "false", newsBlock: "false", calendarBlock: "false", auditBlock: "false", auditStatus: "ok" };
  const cases = [
    ["公開する回", { ...base, publishDeploy: "true", published: old }, { deploy: true, force: false, alert: false, mode: "trim" }],
    ["公開しない回・27日未満", { ...base, published: fresh }, { deploy: false, force: false, alert: false, mode: "trim" }],
    ["公開しない回・27日以上 → 強制・知らせる", { ...base, published: old }, { deploy: false, force: true, alert: true, mode: "trim" }],
    ["dry_run（手動）", { ...base, event: "workflow_dispatch", dryRun: "true", published: old }, { deploy: false, force: false, alert: false, mode: "trim" }],
    ["dry_run と remove の両方 → 公開しない", { ...base, event: "workflow_dispatch", dryRun: "true", removeRequested: "true", published: fresh }, { deploy: false, force: false, alert: false, mode: "remove-all" }],
    ["古いコード（公開する回）", { ...base, publishDeploy: "true", stale: "true", published: old }, { deploy: false, force: false, alert: false, mode: "trim" }],
    ["古いコード（公開しない回）", { ...base, stale: "true", published: old }, { deploy: false, force: false, alert: false, mode: "trim" }],
    ["最新情報の block → 強制しない・知らせる", { ...base, newsBlock: "true", published: old }, { deploy: false, force: false, alert: true, mode: "trim" }],
    ["最新情報の block が空（手順が落ちた）→ 止める側", { ...base, newsBlock: "", published: old }, { deploy: false, force: false, alert: true, mode: "trim" }],
    ["カレンダーの block", { ...base, calendarBlock: "true", published: old }, { deploy: false, force: false, alert: true, mode: "trim" }],
    ["公開前の点検の block（v463 の出力＝status なし）", { ...base, auditBlock: "true", auditStatus: "", published: old }, { deploy: false, force: false, alert: true, mode: "trim" }],
    ["公開前の点検の重大な食い違い（status=block）→ 強制しない", { ...base, auditBlock: "true", auditStatus: "block", published: old }, { deploy: false, force: false, alert: true, mode: "trim" }],
    ["（v465）点検できていない（status=incomplete）・27日以上 → 自動の強制は許す・知らせる", { ...base, auditBlock: "true", auditStatus: "incomplete", published: old }, { deploy: false, force: true, alert: true, mode: "trim" }],
    ["（v465）点検の結果が無い（空）・27日以上 → 自動の強制は許す", { ...base, auditBlock: "", auditStatus: "", published: old }, { deploy: false, force: true, alert: true, mode: "trim" }],
    ["（v465）点検できていない・27日未満 → 何もしない", { ...base, auditBlock: "true", auditStatus: "incomplete", published: fresh }, { deploy: false, force: false, alert: false, mode: "trim" }],
    ["（v465）点検できていない・手動の remove だけ → 強制しない（audit_override も要る）・知らせる", { ...base, event: "workflow_dispatch", removeRequested: "true", auditBlock: "true", auditStatus: "incomplete", published: fresh }, { deploy: false, force: false, alert: true, mode: "remove-all" }],
    ["（v465）点検できていないが audit_override の印（block=false）・手動の remove → 強制", { ...base, event: "workflow_dispatch", removeRequested: "true", auditBlock: "false", auditStatus: "incomplete", published: fresh }, { deploy: false, force: true, alert: false, mode: "remove-all" }],
    ["（v465）点検できていない・手動の remove と27日以上 → 自動の強制として外す", { ...base, event: "workflow_dispatch", removeRequested: "true", auditBlock: "true", auditStatus: "incomplete", published: old }, { deploy: false, force: true, alert: true, mode: "remove-all" }],
    ["（v465）重大な食い違い・手動の remove → 強制しない", { ...base, event: "workflow_dispatch", removeRequested: "true", auditBlock: "true", auditStatus: "block", published: fresh }, { deploy: false, force: false, alert: true, mode: "remove-all" }],
    ["remove_youtube_data（手動・公開しない回）→ 強制・知らせない", { ...base, event: "workflow_dispatch", removeRequested: "true", published: fresh }, { deploy: false, force: true, alert: false, mode: "remove-all" }],
    ["remove_youtube_data（手動・公開する回）→ 全部外して公開", { ...base, event: "workflow_dispatch", removeRequested: "true", publishDeploy: "true", published: fresh }, { deploy: true, force: false, alert: false, mode: "remove-all" }],
    ["remove_youtube_data と最新情報の block → 公開しない（記事を失わない）・知らせる", { ...base, event: "workflow_dispatch", removeRequested: "true", newsBlock: "true", published: fresh }, { deploy: false, force: false, alert: true, mode: "remove-all" }],
    ["remove は手動の実行だけ（push の値は使わない）", { ...base, event: "push", removeRequested: "true", published: fresh }, { deploy: false, force: false, alert: false, mode: "trim" }],
  ];
  for (const [label, input, want] of cases) {
    const got = decideExpiryGuard(input);
    assertEqual({ deploy: got.deploy, force: got.force, alert: got.alert, mode: got.mode }, want, `守り：${label}`);
  }
  const blocked = decideExpiryGuard({ ...base, newsBlock: "true", calendarBlock: "true", published: old });
  assertEqual([blocked.blockers.length, blocked.needs.length >= 3, /記事/.test(blocked.reason)], [2, true, true], "守り：止めた理由と、外したい理由を全部持つ");
  // 【v465 audit12】公開前の点検の3つの分け方
  assertEqual(
    [auditStateOf("false", "ok"), auditStateOf("false", "incomplete"), auditStateOf("true", "block"), auditStateOf("true", ""), auditStateOf("true", undefined), auditStateOf("true", "incomplete"), auditStateOf("", ""), auditStateOf(undefined, undefined), auditStateOf("garbage", "ok")],
    ["pass", "pass", "block", "block", "block", "unchecked", "unchecked", "unchecked", "unchecked"],
    "守り（v465）：公開前の点検を「止めていない／重大な食い違い／点検できていない」に分ける（v463 の出力の true は重大な食い違い）"
  );
  const unchecked = decideExpiryGuard({ ...base, auditBlock: "true", auditStatus: "incomplete", published: old });
  const passed = decideExpiryGuard({ ...base, published: old });
  const manualUnchecked = decideExpiryGuard({ ...base, event: "workflow_dispatch", removeRequested: "true", auditBlock: "true", auditStatus: "incomplete", published: fresh });
  assertEqual(
    [unchecked.notes.length, /点検していない版が公開される/.test(unchecked.reason), passed.notes.length, manualUnchecked.blockers.some((blocker) => blocker.includes("audit_override")), decideExpiryGuard({ ...base, auditBlock: "true", auditStatus: "block", published: old }).blockers.some((blocker) => blocker.includes("重大なデータの食い違い"))],
    [1, true, 0, true, true],
    "守り（v465）：点検できていないまま強制する回は、そのことを理由に書く・手動で外すだけなら audit_override が要ると書く・重大な食い違いは止めた理由に書く"
  );
}

// ---------------------------------------------------------------- 3. 手元の公開物を合わせる
function testLocalCleanup() {
  const local = { appearances: appearances(1), stats: stats([1, 28, 2]), feed: feed([mvItem(1), mvItem(27.5, "ytp11MvTst3"), newsItem()]) };
  const plan = planLocalCleanup(local, { now: NOW, mode: "trim" });
  assertEqual([plan.appearances.action, plan.stats.action, plan.stats.removed, Object.keys(plan.stats.data.videos).length, plan.feed.action, plan.feed.removed, plan.feed.data.items.map((item) => item.key)], ["keep", "trim", 1, 2, "strip", 1, ["mv:ytp11MvTst1", "news:99999"]], "手元：27日以上の数字・MV の項目だけを抜く（ほかは残す）");
  const statsData = plan.stats.data;
  assertEqual([statsData.fetchedAt === ago(1), Date.parse(statsData.expiresAt) - Date.parse(ago(2)) === 30 * DAY, Object.entries(statsData.videos).every(([id, entry]) => entry.viewCount === local.stats.videos[id].viewCount && entry.fetchedAt === local.stats.videos[id].fetchedAt)], [true, true, true], "手元：抜いたあとの期限は残った数字のいちばん古いものから30日（数字は変えない・作らない）");
  const stale = planLocalCleanup({ appearances: appearances(27), stats: stats([28, 29]), feed: feed([mvItem(28)]) }, { now: NOW, mode: "trim" });
  assertEqual([stale.appearances.action, stale.stats.action, stale.feed.action, stale.feed.data.items.length], ["remove", "remove", "strip", 0], "手元：全部が27日以上 → 出演図鑑・再生回数はファイルごと外す。索引はファイルを残して MV の項目を抜く");
  const all = planLocalCleanup(local, { now: NOW, mode: "remove-all" });
  assertEqual([all.appearances.action, all.stats.action, all.feed.data.items.map((item) => item.kind)], ["remove", "remove", ["news"]], "手元：手動の指示なら YouTube のデータを全部外す（公式サイトの項目は残す）");
  const none = planLocalCleanup({ appearances: null, stats: null, feed: null }, { now: NOW });
  assertEqual([none.appearances.action, none.stats.action, none.feed.action], ["none", "none", "none"], "手元：ファイルが無ければ何もしない");
  // 強制した回に手元の出演図鑑が無い（YouTube の取得に失敗して「前のまま」と決めた回）→ 公開中の27日未満の分だけ入れ直す
  const forced = { force: true, mode: "trim" };
  const restore = (decision, localAppearances, days, state = "ok") => shouldRestorePublishedAppearances({ decision, localAppearances, publishedRead: { state, data: days === null ? null : appearances(days) }, now: NOW });
  assertEqual(
    [restore(forced, null, 5), restore(forced, null, 27), restore(forced, appearances(1), 5), restore({ force: true, mode: "remove-all" }, null, 5), restore({ force: false, mode: "trim" }, null, 5), restore(forced, null, null, "unreadable")],
    [true, false, false, false, false, false],
    "手元：強制した回に出演図鑑が無ければ、公開中の27日未満の分を入れ直す（27日以上・手元にある・全部外す回・強制しない回・読めないときは入れ直さない）"
  );
  const broken = planLocalCleanup({ appearances: { broken: true }, stats: { broken: true }, feed: { broken: true } }, { now: NOW });
  assertEqual([broken.appearances.action, broken.stats.action, broken.feed.action], ["remove", "remove", "none"], "手元：壊れた出演図鑑・再生回数は外す（索引の形は別の手順が確かめる）");
}

// ---------------------------------------------------------------- 4. 記録・Issue の文
function testTexts() {
  const old = describePublished({ appearances: { state: "ok", data: appearances(27.5) }, stats: { state: "ok", data: stats([28]) }, feed: { state: "ok", data: feed([mvItem(27.2)]) } }, NOW);
  const forced = decideExpiryGuard({ event: "schedule", publishDeploy: "false", stale: "false", newsBlock: "false", calendarBlock: "false", auditBlock: "false", published: old });
  const blocked = decideExpiryGuard({ event: "schedule", publishDeploy: "false", stale: "false", newsBlock: "true", calendarBlock: "false", auditBlock: "false", published: old });
  const plan = planLocalCleanup({ appearances: appearances(27.5), stats: stats([28]), feed: feed([mvItem(27.2)]) }, { now: NOW });
  const texts = [describeGuardSummary({ decision: forced, published: old, plan }), describeGuardForIssue({ decision: forced, published: old, runUrl: "https://example.invalid/run" }), describeGuardForIssue({ decision: blocked, published: old })];
  const leaks = texts.map((text) => [text.includes("期限テストの曲"), /12345678\d/.test(text), text.includes("2026-09-01")]);
  assertEqual(leaks, [[false, false, false], [false, false, false], [false, false, false]], "記録・Issue：題・再生回数・公開日を書かない（数と日数だけ）");
  assertEqual([texts[1].includes("外して"), texts[2].includes("本人がすること"), texts[2].includes("止めた理由"), describeGuardForIssue({ decision: { ...forced, alert: false }, published: old })], [true, true, true, ""], "Issue：強制した・できなかった、の両方を書く。知らせない回は空");
  // 【v465 audit12】点検できていないまま強制した回は、Summary と Issue にそう書く（題・再生回数・公開日は書かない）
  const uncheckedForced = decideExpiryGuard({ event: "schedule", publishDeploy: "false", stale: "false", newsBlock: "false", calendarBlock: "false", auditBlock: "true", auditStatus: "incomplete", published: old });
  const uncheckedTexts = [describeGuardSummary({ decision: uncheckedForced, published: old, plan }), describeGuardForIssue({ decision: uncheckedForced, published: old })];
  assertEqual(
    [uncheckedForced.force, uncheckedTexts.every((text) => text.includes("点検していない版")), uncheckedTexts[1].includes("点検できなかったので公開を止めました"), uncheckedTexts.some((text) => text.includes("期限テストの曲") || /12345678\d/.test(text) || text.includes("2026-09-01")), texts[1].includes("点検していない版")],
    [true, true, true, false, false],
    "記録・Issue（v465）：点検できていないまま期限のために公開した回は「点検していない版」と書き、点検の Issue を案内する（ふだんの強制では書かない）"
  );
  const item = mvItem(1);
  const notice = describeDailyNotice({ newItems: [{ ...item, queue: "unreviewed" }], recheckItems: [], changedItems: [], undecided: [item], baseline: false }, { runUrl: "" });
  assertEqual([notice.includes(MV_ID), notice.includes("2026-09-01"), notice.includes("期限テストの曲")], [true, false, false], "Issue：確認待ちの知らせ（scripts）の MV は動画 ID だけ（公開日・題は書かない）");
}

// 索引の Issue の文（js/autoFeedCore.js。1段目に入る）：MV は題も公開日も書かない（v462 までは公開日が出ていた）
function testIssueWhen() {
  const item = mvItem(1);
  assertEqual([issueWhenOf(item), issueWhenOf(newsItem()), issueTitleOf(item).includes("期限テストの曲")], ["公開日は書かない", "2027-01-10", false], "Issue：MV の日付は YouTube API の公開日なので書かない（お知らせの日付は今までどおり）");
  const legacy = describeAutoFeedForIssue({ newItems: [item], undecided: [item] });
  assertEqual([legacy.includes(MV_ID), legacy.includes("2026-09-01"), legacy.includes("期限テストの曲")], [true, false, false], "Issue：索引の知らせの MV は動画 ID だけ（公開日・題は書かない）");
}

// ---------------------------------------------------------------- 5. 端末（Service Worker の箱・読み込み）
function fakeCaches() {
  const boxes = new Map();
  const boxOf = (name) => {
    if (!boxes.has(name)) boxes.set(name, new Map());
    return boxes.get(name);
  };
  return {
    boxes,
    async open(name) {
      const box = boxOf(name);
      return {
        match: async (request) => box.get(request.url)?.clone() ?? undefined,
        put: async (request, response) => void box.set(request.url, response),
        delete: async (request) => box.delete(request.url),
        keys: async () => [...box.keys()].map((url) => new Request(url)),
      };
    },
  };
}

async function loadServiceWorker(fetchImpl, caches) {
  const text = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const self = { addEventListener() {}, skipWaiting() {}, clients: { claim() {} } };
  return new Function("self", "caches", "fetch", `${text}\nreturn { youtubeDataNetworkFirst, officialNewsDataNetworkFirst, purgeExpiredYoutubeCopies };`)(self, caches, fetchImpl);
}

const json = (value, status = 200) => new Response(typeof value === "string" ? value : JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const realAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const ytData = (days) => ({ schema: 1, fetchedAt: realAgo(days), expiresAt: new Date(Date.parse(realAgo(days)) + 30 * DAY).toISOString(), videos: [{ id: MV_ID }] });
const feedData = (days) => ({ schema: 1, generatedAt: realAgo(0), items: [{ key: `mv:${MV_ID}`, kind: "mv", fetchedAt: realAgo(days), expiresAt: new Date(Date.parse(realAgo(days)) + 30 * DAY).toISOString() }, { key: "news:1", kind: "news" }] });

async function testServiceWorker() {
  const BASE = "https://example.test/equal-love-intro-quiz/";
  const caches = fakeCaches();
  let next = () => json(ytData(1));
  const sw = await loadServiceWorker(async () => next(), caches);
  const yt = new Request(`${BASE}data/youtube-appearances.json`);
  const af = new Request(`${BASE}data/auto-feed.json`);
  const news = new Request(`${BASE}data/official-news.json`);
  const inBox = async (name, request) => Boolean(await (await caches.open(name)).match(request));
  const offline = () => Promise.reject(new TypeError("Failed to fetch"));

  // 出演図鑑
  await sw.youtubeDataNetworkFirst(yt);
  assertEqual(await inBox("equal-love-youtube-data", yt), true, "端末：新しい出演図鑑は今までどおり箱に入れる");
  next = offline;
  assertEqual((await (await sw.youtubeDataNetworkFirst(yt)).json()).fetchedAt.slice(0, 10), realAgo(1).slice(0, 10), "端末：オフラインのとき、30日未満の写しは返す（今までどおり）");
  await (await caches.open("equal-love-youtube-data")).put(yt, json(ytData(31)));
  let error = null;
  try {
    await sw.youtubeDataNetworkFirst(yt);
  } catch (caught) {
    error = caught;
  }
  assertEqual([Boolean(error), await inBox("equal-love-youtube-data", yt)], [true, false], "端末：オフラインで写しが30日以上 → 返さず箱から消す（アプリは「読めない」と出す）");
  await (await caches.open("equal-love-youtube-data")).put(yt, json(ytData(30.5)));
  next = () => json({ error: "x" }, 503);
  const r503 = await sw.youtubeDataNetworkFirst(yt);
  assertEqual([r503.status, await inBox("equal-love-youtube-data", yt)], [503, false], "端末：公開側の一時的な失敗（503）でも、30日以上の写しは返さず消す");
  next = () => json(ytData(31));
  await sw.youtubeDataNetworkFirst(yt);
  assertEqual(await inBox("equal-love-youtube-data", yt), false, "端末：公開側のデータそのものが30日以上（公開が止まった）なら箱に入れない");
  next = () => json("{壊れた");
  await sw.youtubeDataNetworkFirst(yt);
  assertEqual(await inBox("equal-love-youtube-data", yt), false, "端末：読めない出演図鑑は箱に入れない");

  // 索引（MV の項目）
  next = () => json(feedData(2));
  await sw.officialNewsDataNetworkFirst(af);
  assertEqual(await inBox("equal-love-official-news-data", af), true, "端末：MV の項目が30日未満の索引は今までどおり箱に入れる");
  next = offline;
  assertEqual((await (await sw.officialNewsDataNetworkFirst(af)).json()).items.length, 2, "端末：オフラインのとき、30日未満の索引の写しは返す");
  await (await caches.open("equal-love-official-news-data")).put(af, json(feedData(30.2)));
  error = null;
  try {
    await sw.officialNewsDataNetworkFirst(af);
  } catch (caught) {
    error = caught;
  }
  assertEqual([Boolean(error), await inBox("equal-love-official-news-data", af)], [true, false], "端末：オフラインで索引の写しに30日以上の MV の項目 → 返さず箱から消す");
  next = () => json(feedData(31));
  const passed = await sw.officialNewsDataNetworkFirst(af);
  assertEqual([passed.status, await inBox("equal-love-official-news-data", af)], [200, false], "端末：公開側の索引に30日以上の MV の項目 → 届いたものは返す（出さないのはアプリ）・箱には入れない");
  next = () => json({ schema: 1, fetchedAt: realAgo(40), items: [{ id: "n1" }] });
  await sw.officialNewsDataNetworkFirst(news);
  next = offline;
  assertEqual((await (await sw.officialNewsDataNetworkFirst(news)).json()).items.length, 1, "端末：最新情報（YouTube のデータではない）は古くても今までどおり返す");

  // 更新（activate）のときの片付け
  await (await caches.open("equal-love-youtube-data")).put(yt, json(ytData(35)));
  await (await caches.open("equal-love-official-news-data")).put(af, json(feedData(33)));
  await sw.purgeExpiredYoutubeCopies();
  assertEqual([await inBox("equal-love-youtube-data", yt), await inBox("equal-love-official-news-data", af), await inBox("equal-love-official-news-data", news)], [false, false, true], "端末：更新のとき、30日以上の YouTube のデータの写しだけを消す（最新情報は残す）");

  const swText = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const activate = swText.slice(swText.indexOf('self.addEventListener("activate"'));
  assertEqual(activate.slice(0, activate.indexOf("});")).includes("purgeExpiredYoutubeCopies()"), true, "端末：Service Worker の更新（activate）のときに片付ける");

  // アプリの読み込みは HTTP キャッシュに残さない
  let asked = null;
  setAutoFeedSnapshotForTest(null);
  await loadAutoFeedData({ fetchImpl: async (url, init) => ((asked = [url, init?.cache]), { ok: false, status: 404 }), force: true });
  setAutoFeedSnapshotForTest(null);
  assertEqual(asked, ["data/auto-feed.json", "no-store"], "端末：索引の読み込みは no-store（HTTP キャッシュに MV の題・公開日を残さない）");
}

// ---------------------------------------------------------------- 6. ワークフロー
async function testWorkflow(workflow) {
  const stepOf = (name) => {
    const start = workflow.indexOf(`- name: ${name}`);
    return start < 0 ? "" : workflow.slice(start, workflow.indexOf("\n      - name:", start + 10));
  };
  const guard = stepOf("YouTube のデータの期限の守り（取得から27日以上は外して公開する）");
  const run = guard.slice(guard.indexOf("run: |"));
  assertEqual(
    [guard.includes("id: ytexpiry"), guard.includes("continue-on-error: true"), run.includes("${{"), guard.includes("scripts/youtube/expiry-guard.mjs"), guard.includes("AUDIT_BLOCK: ${{ steps.audit.outputs.block }}"), guard.includes("NEWS_BLOCK: ${{ steps.news_keep.outputs.block }}"), guard.includes("CALENDAR_BLOCK: ${{ steps.calendar_keep.outputs.block }}"), guard.includes("secrets.")],
    [true, true, false, true, true, true, true, false],
    "ワークフロー：期限の守りは独立した手順（失敗してもほかを止めない・run に式を書かない・鍵を使わない・点検の block を受ける）"
  );
  assertEqual([run.includes("git ls-remote") && run.includes('"$HEAD_SHA" != "$GITHUB_SHA"'), run.includes('echo "force=false"') && run.includes('echo "alert=true"')], [true, true], "ワークフロー：公開しない回も古いコードを確かめる・手順が落ちたら強制しないで知らせる");
  assertEqual([guard.includes("AUDIT_STATUS: ${{ steps.audit.outputs.status }}"), run.includes('--audit-status "$AUDIT_STATUS"')], [true, true], "ワークフロー（v465）：期限の守りは公開前の点検の分け方（status）も受ける");
  const order = ["id: publish", "id: latest", "id: ytexpiry", "- name: 自動の更新が YouTube のデータ以外を変えていないか確かめる", "- name: 知らせる（Issue）\n", "- name: 公開しないフォルダ・ファイルを除外する", "- name: 公開用データをアップロード"].map((marker) => workflow.indexOf(marker));
  assertEqual(order.every((position, index) => position > 0 && (index === 0 || position > order[index - 1])), true, "ワークフロー：公開の判断 → 古いコード → 期限の守り → git の確かめ → Issue → 除外 → アップロード の順");
  const force = "(steps.publish.outputs.deploy == 'true' && steps.latest.outputs.stale != 'true') || steps.ytexpiry.outputs.force == 'true'";
  assertEqual([workflow.includes(`deploy: \${{ ${force} }}`), stepOf("公開しないフォルダ・ファイルを除外する").includes(`if: ${force}`), stepOf("公開用データをアップロード").includes(`if: ${force}`)], [true, true, true], "ワークフロー：強制の回は build の出力・除外・アップロードの3か所で同じ条件");
  assertEqual(stepOf("知らせる（Issue）").includes("steps.ytexpiry.outputs.alert == 'true'") && stepOf("知らせる（Issue）").includes('TITLE="YouTube 出演図鑑の自動更新：確認が必要です"'), true, "ワークフロー：知らせは今までの YouTube の Issue（新しい種類の通知は作らない）");
  const input = workflow.slice(workflow.indexOf("      remove_youtube_data:"), workflow.indexOf("  schedule:"));
  assertEqual([input.includes("type: boolean"), input.includes("default: false"), input.includes("required: false")], [true, true, true], "ワークフロー：手動の入力 remove_youtube_data（boolean・既定 false）");
  assertEqual(stepOf("公開用データをアップロード").includes("retention-days: 1"), true, "ワークフロー：Pages 用の成果物は今までどおり1日で消える");
  // 再生回数の27日（mvui11 の係の videoStatsCore.mjs）が入っていれば、同じ数字か
  const core = await import("../scripts/youtube/videoStatsCore.mjs");
  const reuse = Object.entries(core).filter(([name]) => /REUSE/.test(name));
  assertEqual(reuse.every(([, value]) => value === 27), true, `共通の数字：再生回数の使い回しの期限（${reuse.map(([name]) => name).join("・") || "まだ無い"}）も27日`);
}

export async function runYoutubeExpiryV463Tests() {
  console.log("--- v463 ytp11：YouTube のデータの期限（公開物の使い回し27日・期限の守り・端末30日・Issue に題と公開日を書かない） ---");
  // 1段目（アプリ：js・sw.js）
  testReuseLimit();
  testIssueWhen();
  await testServiceWorker();
  // 2段目（scripts・.github）：ワークフローに期限の守りの手順があるときだけ
  const workflow = await (await fetch("./.github/workflows/deploy-pages.yml", { cache: "no-store" })).text();
  if (!workflow.includes("id: ytexpiry")) {
    console.log("（v463 の2段目〈scripts・.github〉がまだ入っていない版：期限の守り・確認待ちの知らせ・ワークフローの確かめは、2段目を入れたあとに流れる）");
    return;
  }
  let loaded = true;
  try {
    await loadStageTwo();
  } catch (error) {
    loaded = false;
    console.log(`EXC youtubeExpiryV463：scripts/youtube/expiryGuard.mjs を読めない（${error?.message ?? error}）`);
  }
  assertEqual(loaded, true, "2段目：ワークフローに期限の守りがあるなら、判断の部品（scripts/youtube/expiryGuard.mjs）も読める");
  if (!loaded) return;
  testGuardDecision();
  testLocalCleanup();
  testTexts();
  await testWorkflow(workflow);
}
