// 確認待ちの管理（scripts/candidates/reviewQueueCore.mjs）のテスト（2026-12-05 v438 新設・自動更新の担当）。
// 毎日の手順を何日分か続けて動かし、6つの状態・内容の印での再確認・登録済みのお知らせの見張り・ライブ履歴と公式 SCHEDULE の食い違い・
// 未確認を判断まで残す・自動で片づいた・状況（health）・Issue の本文（新規中心＋一覧）を確かめる。見本のデータは自分で作ったもの
import { buildAutoFeed, validateAutoFeed } from "../js/autoFeedCore.js";
import { snapshotFromAutoFeed, getRecentAutoItems, listLiveChoices } from "../js/autoFeedData.js";
import {
  LIST_ISSUE_TITLE,
  applyReviewQueue,
  buildLiveScheduleChecks,
  buildRegisteredNewsWatch,
  describeDailyNotice,
  describeQueueList,
  itemContentHash,
  readDecisionsV438,
  safeIssueText,
} from "../scripts/candidates/reviewQueueCore.mjs";
import { assertEqual } from "./test-utils.js";

const DAY = 864e5;
const START = new Date("2027-03-10T03:00:00.000Z");
const dayOf = (n) => new Date(START.getTime() + n * DAY);
const newsItem = (number, title, publishedOn, fetchedAt = "2027-03-09T18:30:00.000Z") => ({ id: `equal-love-news-${number}`, title, publishedOn, category: "media", memberIds: [], scope: "unknown", otherGroups: [], flags: [], url: `https://equal-love.jp/news/detail/${number}`, source: "equal-love.jp NEWS", fetchedAt, lastSeenAt: fetchedAt });
const newsData = (items, fetchedAt) => ({ schema: 1, fetchedAt, lastAttempt: { at: fetchedAt, ok: true, error: null, consecutiveFailures: 0, discographyError: null, discographyCount: 30 }, items, candidates: [] });
const candidateOf = (news, kinds = ["goods"]) => ({ id: `candidate-${news.id}`, newsId: news.id, title: news.title, publishedOn: news.publishedOn, url: news.url, memberIds: [], kinds, fetchedAt: news.fetchedAt, suggestedFile: "js/data/goods.js（グッズ図鑑。公式ショップは読まない）" });
const calendarEvent = (sourceId, date, title, extra = {}) => ({ id: `els-${sourceId}`, sourceId, dates: [date], title, siteCategory: "live-event", category: "live", memberIds: [], scope: "unknown", otherGroups: [], time: null, detail: null, status: "scheduled", missing: false, history: [], url: `https://equal-love.jp/schedule/detail/${sourceId}`, firstSeenAt: "2027-03-01T00:00:00.000Z", updatedAt: "2027-03-01T00:00:00.000Z", detailFetchedAt: null, pendingReason: null, ...extra });
const calendarData = (events, fetchedAt = "2027-03-09T18:31:00.000Z") => ({ schema: 1, source: "equal-love.jp SCHEDULE", fetchedAt, lastAttempt: { at: fetchedAt, ok: true, error: null }, coverage: { from: "2027-02", to: "2027-08" }, months: { "2027-03": fetchedAt }, events });

// 1日分：buildAutoFeed（v437 の組み立て）→ applyReviewQueue（v438）
function runDay({ now, news, candidates, decisions = null, previousFeed = null, registeredNumbers = new Set(), calendar = null, liveEvents = [], memberActivities = [] }) {
  const parsed = readDecisionsV438(decisions);
  const fetchedAt = new Date(now.getTime() - 8 * 36e5).toISOString();
  const nd = newsData(news, fetchedAt);
  const { data, report } = buildAutoFeed({ newsData: nd, calendarData: calendar, newsCandidates: candidates, newsKindLabels: { goods: "グッズ", role: "役目・出演" }, fixed: { songs: [], liveEvents, mvLedger: [], memberActivities: [], upcomingRelease: null }, decisionsJson: parsed.legacyJson, previousFeed, now });
  return applyReviewQueue({ data, report, decisions: parsed.map, decisionErrors: parsed.errors, previousFeed, registeredNumbers, newsData: nd, calendarData: calendar, fixed: { songs: [], liveEvents, memberActivities, knownDiscographyIds: new Set() }, trigger: "schedule", now });
}

export async function runReviewQueueTests() {
  // ---- 判断のファイル：6つの状態・古い形・壊れた行の場所 ----
  const parsed = readDecisionsV438({ schema: 1, decisions: [{ key: "news:1", state: "registered", decidedOn: "2027-03-01" }, { key: "news:2", state: "needs-fix" }, { key: "bad", state: "verified" }, { key: "news:3", state: "done" }, { key: "news:4", state: "on-hold", decidedOn: "3/1" }] });
  assertEqual([parsed.map.size, parsed.map.get("news:2").state, parsed.errors.map((error) => error.slice(0, 4)), parsed.legacyJson.decisions.map((entry) => entry.key)], [2, "needs-fix", ["3件目：", "4件目（", "5件目（"], ["news:1"]], "判断のファイル：needs-fix を読める。壊れた行は何件目かを返す。v437 の組み立てには4つの状態の行だけを渡す");
  assertEqual([readDecisionsV438(null).map.size, readDecisionsV438({ decisions: "x" }).errors.length], [0, 1], "判断のファイル：無ければ何もしない・形が違えば1つの理由");

  // ---- 外の文字：Issue で人に通知しない・印を壊さない ----
  assertEqual(safeIssueText("＝LOVE @equal_love_12 <!-- auto-feed-key:0 --> [x](https://evil.invalid) `code`\n改行"), "＝LOVE ＠equal_love_12 auto-feed-key:0 [x] (https://evil.invalid) ｀code｀ 改行", "Issue の文字：@ は全角に・コメントの印を外す・リンクの書き方を崩す・改行は空白に");

  // ---- 内容の印：日付で変わる状態・取得日時は入れない。MV は題を使わない ----
  const base = { key: "news:9", kind: "news", title: "題", date: "2027-03-01", state: "announced", source: { url: "https://equal-love.jp/news/detail/9" } };
  assertEqual([itemContentHash(base) === itemContentHash({ ...base, fetchedAt: "x", firstSeenAt: "y" }), itemContentHash(base) === itemContentHash({ ...base, title: "題（訂正）" })], [true, false], "内容の印：取得日時では変わらず、題が変われば変わる");
  const mv = { key: "mv:a", kind: "mv", title: "A", date: "2027-03-01", detail: { videoId: "a" }, source: { url: "https://www.youtube.com/watch?v=a" } };
  assertEqual(itemContentHash(mv) === itemContentHash({ ...mv, title: "B" }), true, "内容の印：MV は YouTube の題を使わない");
  const live = { key: "live:1", kind: "live", title: "L", date: "2027-04-01", dates: ["2027-04-01"], state: "upcoming", detail: { venues: [] }, source: { url: null } };
  assertEqual([itemContentHash(live) === itemContentHash({ ...live, state: "past-unconfirmed" }), itemContentHash(live) === itemContentHash({ ...live, state: "cancelled" })], [true, false], "内容の印：開催日を過ぎただけでは変わらず、中止の印で変わる");

  // ---- 何日か続けて動かす ----
  const goodsA = newsItem(90001, "春のグッズ 発売", "2027-03-08");
  const goodsB = newsItem(90002, "夏のグッズ 発売", "2027-03-11", "2027-03-11T18:30:00.000Z");
  // 1日目：前の索引なし → 件数だけ（知らせない新規）
  const d1 = runDay({ now: dayOf(0), news: [goodsA], candidates: [candidateOf(goodsA)] });
  assertEqual([validateAutoFeed(d1.data, { now: dayOf(0) }).ok, d1.notice.baseline, d1.data.items[0].queue, d1.data.items[0].hash.length, d1.data.health.ok, d1.data.health.alerts.every((alert) => alert.includes("まだ一度も取得できていない")), d1.data.run], [true, true, "unreviewed", 8, false, true, { trigger: "schedule" }], "1日目：形の検査に通る・前の索引なし・未確認・内容の印・状況（この見本はカレンダー・YouTube なし→そう書く）・きっかけ");
  assertEqual(describeDailyNotice(d1.notice).includes("前の記録が読めなかったので、今回は件数だけ"), true, "1日目：Issue は件数だけ");
  assertEqual(d1.data.ledger.every((entry) => !("title" in entry)), true, "台帳に題を入れない（v437 の約束のまま）");
  // 2日目：新しいお知らせ → 新しく見つけたもの1件（グッズでまとめる）
  const d2 = runDay({ now: dayOf(2), news: [goodsB, goodsA], candidates: [candidateOf(goodsB), candidateOf(goodsA)], previousFeed: d1.data });
  const notice2 = describeDailyNotice(d2.notice, { runUrl: "https://example.invalid/run/2" });
  assertEqual([d2.notice.newItems.map((item) => item.key), notice2.includes("### お知らせ（グッズ）（1件）"), notice2.includes("【news:90002】"), notice2.includes("【news:90001】"), notice2.includes(LIST_ISSUE_TITLE), /auto-feed-key:[0-9a-f]{8}/.test(notice2)], [["news:90002"], true, true, false, true, true], "2日目：新しく見つけたものだけを種類でまとめて知らせ、全部の一覧の場所を書く");
  // 3日目：本人が確かめた（verified）→ 確認済み。知らせない
  const decided = { schema: 1, decisions: [{ key: "news:90001", state: "verified", decidedOn: "2027-03-12" }] };
  const d3 = runDay({ now: dayOf(3), news: [goodsB, goodsA], candidates: [candidateOf(goodsB), candidateOf(goodsA)], decisions: decided, previousFeed: d2.data });
  assertEqual([d3.data.items.find((item) => item.key === "news:90001").queue, describeDailyNotice(d3.notice)], ["verified", ""], "3日目：判断を書くと確認済み。何も変わらなければ知らせない");
  // 4日目：公式が題を訂正 → 確認済みでも「訂正が必要」に戻して知らせる
  const goodsAFixed = { ...goodsA, title: "春のグッズ 発売【延期】" };
  const d4 = runDay({ now: dayOf(4), news: [goodsB, goodsAFixed], candidates: [candidateOf(goodsB), candidateOf(goodsAFixed)], decisions: decided, previousFeed: d3.data });
  const fixedItem = d4.data.items.find((item) => item.key === "news:90001");
  const notice4 = describeDailyNotice(d4.notice);
  assertEqual([fixedItem.queue, Boolean(fixedItem.changedAt), d4.notice.recheckItems.map((item) => item.key), notice4.includes("公式の内容が変わったもの（確認済み・登録済みの再確認）1件")], ["needs-fix", true, ["news:90001"], true], "4日目：確認済みのあとで公式の題が変わった → 訂正が必要・再確認の知らせ");
  const d4b = runDay({ now: dayOf(5), news: [goodsB, goodsAFixed], candidates: [candidateOf(goodsB), candidateOf(goodsAFixed)], decisions: decided, previousFeed: d4.data });
  assertEqual([d4b.data.items.find((item) => item.key === "news:90001").queue, d4b.notice.recheckItems.length], ["needs-fix", 0], "5日目：直すまで「訂正が必要」のまま。同じことを毎日は知らせない");
  // 6日目：確かめ直して decidedOn を新しくする → 確認済みに戻る
  const d5 = runDay({ now: dayOf(6), news: [goodsB, goodsAFixed], candidates: [candidateOf(goodsB), candidateOf(goodsAFixed)], decisions: { schema: 1, decisions: [{ key: "news:90001", state: "verified", decidedOn: "2027-03-16" }] }, previousFeed: d4b.data });
  assertEqual(d5.data.items.find((item) => item.key === "news:90001").queue, "verified", "6日目：確かめ直して decidedOn を書き換えると確認済みに戻る");
  // needs-fix を人が書いたとき
  const d5b = runDay({ now: dayOf(6), news: [goodsB, goodsAFixed], candidates: [candidateOf(goodsB), candidateOf(goodsAFixed)], decisions: { schema: 1, decisions: [{ key: "news:90002", state: "needs-fix" }] }, previousFeed: d4b.data });
  assertEqual([d5b.data.items.find((item) => item.key === "news:90002").queue, d5b.data.items.find((item) => item.key === "news:90002").review], ["needs-fix", "pending"], "人が needs-fix（図鑑の訂正が必要）と書いた項目は「訂正が必要」・確認待ち");

  // 7日目：未確認のお知らせが公式の一覧から外れた（古くなった）→ 判断まで残す。アプリの最近追加・公演の選択には出さない
  const goodsC = newsItem(90003, "秋のグッズ 発売", "2027-03-20", "2027-03-20T18:30:00.000Z");
  const d6 = runDay({ now: dayOf(12), news: [goodsC], candidates: [candidateOf(goodsC)], decisions: { schema: 1, decisions: [{ key: "news:90001", state: "verified", decidedOn: "2027-03-16" }] }, previousFeed: d5.data });
  const kept = d6.data.items.find((item) => item.key === "news:90002");
  assertEqual([kept?.queue, kept?.retained?.reason, d6.data.items.some((item) => item.key === "news:90001"), d6.data.resolved], ["unreviewed", "aged-out", false, []], "未確認のお知らせは公式の一覧から外れても残す（確認済みのものは残さない）");
  assertEqual(validateAutoFeed(d6.data, { now: dayOf(12) }).ok, true, "残した項目があっても形の検査に通る");
  // 図鑑に登録された（出典が固定データに入った）→ 自動で片づいた（判断の行は要らない）
  const d7 = runDay({ now: dayOf(13), news: [goodsC], candidates: [candidateOf(goodsC)], previousFeed: d6.data, registeredNumbers: new Set(["90002"]) });
  assertEqual([d7.data.items.some((item) => item.key === "news:90002"), d7.data.resolved.find((entry) => entry.key === "news:90002")?.how], [false, "registered-auto"], "図鑑に登録された（出典の番号が固定データに入った）ら、自動で「片づいた」に");

  // ---- 図鑑に登録済みのお知らせの題の見張り ----
  const registered = newsItem(80001, "＝LOVE 春ツアー 開催決定", "2027-03-01");
  const w1 = buildRegisteredNewsWatch({ newsData: newsData([registered], "x"), registeredNumbers: new Set(["80001"]), now: dayOf(0) });
  assertEqual([w1.watch.length, w1.items.length], [1, 0], "見張り：登録済みのお知らせの題を覚える（初日は点検なし）");
  const w2 = buildRegisteredNewsWatch({ newsData: newsData([{ ...registered, title: "【公演中止】＝LOVE 春ツアー 開催決定" }], "x"), registeredNumbers: new Set(["80001"]), previousWatch: w1.watch, now: dayOf(1) });
  assertEqual([w2.items.map((item) => item.key), w2.items[0].title.includes("前は「＝LOVE 春ツアー 開催決定」"), w2.items[0].source.url], [["check:source-changed:news-80001"], true, registered.url], "見張り：公式で題が変わったら点検（前と今の題・出典）");
  const ack = new Map([["check:source-changed:news-80001", { state: "verified", decidedOn: japanDateOf(dayOf(2)) }]]);
  const w3 = buildRegisteredNewsWatch({ newsData: newsData([{ ...registered, title: "【公演中止】＝LOVE 春ツアー 開催決定" }], "x"), registeredNumbers: new Set(["80001"]), previousWatch: w2.watch, decisions: ack, now: dayOf(2) });
  assertEqual([w3.items.length, w3.watch[0].baseHash === w3.watch[0].hash], [0, true], "見張り：確かめた（verified・変化より後の日付）ら、今の題を新しい基準に");
  const oldAck = new Map([["check:source-changed:news-80001", { state: "verified", decidedOn: "2027-01-01" }]]);
  assertEqual(buildRegisteredNewsWatch({ newsData: newsData([{ ...registered, title: "【公演中止】＝LOVE 春ツアー 開催決定" }], "x"), registeredNumbers: new Set(["80001"]), previousWatch: w2.watch, decisions: oldAck, now: dayOf(2) }).items.length, 1, "見張り：変化より前の日付の判断では片づけない（前の変化の判断を使い回さない）");
  // 索引を通して：点検は新しく見つけたものとして知らせる
  const r1 = runDay({ now: dayOf(0), news: [registered], candidates: [], registeredNumbers: new Set(["80001"]), previousFeed: d1.data });
  const r2 = runDay({ now: dayOf(1), news: [{ ...registered, title: "【公演中止】＝LOVE 春ツアー 開催決定" }], candidates: [], registeredNumbers: new Set(["80001"]), previousFeed: r1.data });
  assertEqual([r2.notice.newItems.map((item) => item.key), r2.data.items.find((item) => item.kind === "check")?.queue], [["check:source-changed:news-80001"], "unreviewed"], "見張り：毎日の Issue で新しい点検として知らせる");

  // ---- ライブ履歴の「開催予定」と公式 SCHEDULE ----
  const liveEvents = [{ id: "live-spring-dome", title: "＝LOVE 春のドーム", status: "announced", startDate: "2027-05-01", endDate: "2027-05-02", venues: [] }, { id: "live-summer", title: "＝LOVE 夏", status: "announced", startDate: "2027-07-01", endDate: "2027-07-01", venues: [] }, { id: "live-far", title: "遠い先", status: "announced", startDate: "2027-12-01", endDate: "2027-12-01", venues: [] }];
  const okChecks = buildLiveScheduleChecks({ calendarData: calendarData([calendarEvent(1, "2027-05-01", "＝LOVE 春のドーム DAY1"), calendarEvent(2, "2027-05-02", "＝LOVE 春のドーム DAY2"), calendarEvent(3, "2027-07-01", "＝LOVE 夏")]), liveEvents, today: "2027-03-10" });
  assertEqual(okChecks, [], "公式 SCHEDULE と合っていれば点検なし（予定表をまだ読んでいない月の公演も点検しない）");
  const ngChecks = buildLiveScheduleChecks({ calendarData: calendarData([calendarEvent(1, "2027-05-01", "【公演中止】＝LOVE 春のドーム DAY1", { status: "cancelled" }), calendarEvent(2, "2027-05-02", "＝LOVE 春のドーム DAY2")]), liveEvents, today: "2027-03-10" });
  assertEqual(ngChecks.map((item) => [item.key, item.title.includes("中止"), item.title.includes("見当たらない")]), [["check:live-schedule:live-spring-dome", true, false], ["check:live-schedule:live-summer", false, true]], "公式 SCHEDULE で中止の印・その日のライブが見当たらない → 点検（ライブ履歴は書き換えない）");

  // ---- 状況（health）：判断のファイルの壊れた行・未確認の急な消え方 ----
  const many = [1, 2, 3, 4, 5, 6].map((n) => newsItem(70000 + n, `グッズ ${n} 発売`, "2027-03-08"));
  const v1 = runDay({ now: dayOf(0), news: many, candidates: many.map((item) => candidateOf(item)) });
  const v2 = runDay({ now: dayOf(1), news: [many[0]], candidates: [candidateOf(many[0])], previousFeed: v1.data, decisions: { schema: 1, decisions: [{ key: "news:1", state: "ok" }] } });
  assertEqual([v2.data.health.ok, v2.data.health.alerts.some((alert) => alert.includes("1件目")), v2.data.health.alerts.some((alert) => alert.includes("5 件、理由なく"))], [false, true, true], "状況：判断のファイルの壊れた行（何件目か）・未確認が理由なく5件以上消えた（形の変化の疑い）を知らせる");
  assertEqual(v2.data.items.filter((item) => item.retained?.reason === "missing-from-source").length, 5, "消えた未確認は判断まで残す（読み取りが直れば元に戻る）");

  // ---- 確認待ちの一覧（毎日書き直す Issue） ----
  const list1 = describeQueueList(d6.data, { now: dayOf(12) });
  const list1Again = describeQueueList(JSON.parse(JSON.stringify(d6.data)), { now: dayOf(12) });
  assertEqual([list1.includes(`## ${LIST_ISSUE_TITLE}`), list1.includes("## 未確認（2件）"), list1.includes("### お知らせ（グッズ）（2件）"), list1.includes("公式の一覧から外れた（古くなった）・判断まで残しています"), list1.match(/review-list-key:\w+/)[0] === list1Again.match(/review-list-key:\w+/)[0]], [true, true, true, true, true], "一覧：状態ごと・種類ごとに全部。残した理由。中身が同じなら同じ印（書き直さない）");
  const list2 = describeQueueList(d7.data, { now: dayOf(13) });
  assertEqual([list2.includes("## 自動で片づいたもの"), list2.includes("【news:90002】図鑑に登録された"), list2.match(/review-list-key:\w+/)[0] === list1.match(/review-list-key:\w+/)[0]], [true, true, false], "一覧：自動で片づいたもの（図鑑に登録された）。中身が変われば印も変わる（書き直す）");
  const mvFeed = { items: [{ key: "mv:abcdefghijk", kind: "mv", title: "ひみつの題", date: "2027-03-01", state: "published", review: "auto", queue: "unreviewed", memberIds: [], songIds: [], detail: { videoId: "abcdefghijk" }, source: { url: "https://www.youtube.com/watch?v=abcdefghijk" }, links: [] }], rejectedKeys: [] };
  assertEqual([describeQueueList(mvFeed).includes("ひみつの題"), describeDailyNotice({ newItems: mvFeed.items, recheckItems: [], changedItems: [], undecided: mvFeed.items }).includes("ひみつの題")], [false, false], "Issue：MV は YouTube の題を書かない（動画の ID だけ）");

  // ---- アプリへの影響：残した項目は「最近追加」・公演の選択に出さない（v438 のアプリ） ----
  const liveFeed = runDay({ now: dayOf(0), news: [], candidates: [], calendar: calendarData([calendarEvent(11, "2027-03-05", "＝LOVE 春のワンマンライブ")]) });
  const liveGone = runDay({ now: dayOf(1), news: [], candidates: [], calendar: calendarData([calendarEvent(12, "2027-04-05", "＝LOVE 別のワンマンライブ")]), previousFeed: liveFeed.data });
  const goneLive = liveGone.data.items.find((item) => item.retained?.reason === "missing-from-source");
  const snapshot = snapshotFromAutoFeed(liveGone.data, { now: dayOf(1) });
  assertEqual([Boolean(goneLive), getRecentAutoItems({ now: dayOf(1) }, snapshot).some((item) => item.key === goneLive?.key), listLiveChoices({ now: dayOf(1), liveEvents: [], feedSnapshot: snapshot }).some((choice) => choice.title === goneLive?.title)], [true, false, false], "公式の予定表から消えたライブ：確認待ちには残すが、最近追加・フォトスタジオの公演には出さない");
}

export async function runReviewQueueSourceTests() {
  const core = await (await fetch("./scripts/candidates/reviewQueueCore.mjs", { cache: "no-store" })).text();
  const code = core.replace(/\/\/.*$/gm, "");
  assertEqual([/fetch\(|XMLHttpRequest|child_process|eval\(|new Function/.test(code), /writeFile|appendFile/.test(code)], [false, false], "確認待ちの管理：外へアクセスしない・外の文字をコードとして動かさない・ファイルに書かない（書くのは find-candidates.mjs だけ）");
  // 【v438】登録済みの映像作品（setlists.js の LIVE_VIDEO_PRODUCTS）を、公式 DISCOGRAPHY の確認待ちに残さない
  const refreshNews = await (await fetch("./scripts/news/refresh-news.mjs", { cache: "no-store" })).text();
  const { knownDiscographyIdsFrom } = await import("../js/officialNewsCore.js");
  const { LIVE_VIDEO_PRODUCTS } = await import("../js/data/setlists.js");
  const known = knownDiscographyIdsFrom({ liveVideos: LIVE_VIDEO_PRODUCTS });
  assertEqual([refreshNews.includes("liveVideos: LIVE_VIDEO_PRODUCTS"), [150, 151, 152].every((id) => known.has(id))], [true, true], "最新情報の手順：映像作品の図鑑（setlists.js）にある公式の作品ページ（例 150〜152）も「アプリにある」とみなす");
}

export async function runOfficialChannelTests() {
  // ＝LOVE 公式チャンネル（@equallove_）：最新50本の ID・題・公開日だけ（新しい MV を見つけるため）。取れない日は7日以内の前のもの
  const { buildYoutubePublishedData } = await import("../js/youtubeRefreshCore.js");
  const now = new Date("2027-03-10T03:00:00.000Z");
  const fetched = (officialChannel) => ({ meta: { fetchedAt: "2027-03-10T02:00:00.000Z", channelVideoCount: 0 }, videos: [], shortsIds: [], liveIds: [], playlists: [], officialChannel });
  const ok = buildYoutubePublishedData({ fetched: fetched({ channelId: "UCv7VutirxDn3RWIJXI68n_A", fetchedAt: "2027-03-10T02:00:00.000Z", videos: [{ id: "abcdefghijk", title: "＝LOVE『見本』MV", publishedAt: "2027-03-09T10:00:00Z" }, { id: "short", title: "x", publishedAt: "2027-03-09T10:00:00Z" }], error: null }), now, verifiedJudgments: [], inferredJudgments: [] });
  assertEqual([ok.data.officialChannel.videos, ok.data.officialChannel.label, ok.data.videos.length], [[{ id: "abcdefghijk", title: "＝LOVE『見本』MV", publishedAt: "2027-03-09" }], "＝LOVE（イコールラブ）公式チャンネル", 0], "公式チャンネル：ID・題・公開日（日本時間の日付）だけ。出演図鑑（videos）には混ぜない");
  const failed = buildYoutubePublishedData({ fetched: fetched({ channelId: "UCv7VutirxDn3RWIJXI68n_A", fetchedAt: null, videos: null, error: "playlistItems が 403 quotaExceeded" }), previous: ok.data, now: new Date("2027-03-12T03:00:00.000Z"), verifiedJudgments: [], inferredJudgments: [] });
  assertEqual([failed.data.officialChannel?.fetchedAt, failed.report.officialChannelError.includes("403")], ["2027-03-10T02:00:00.000Z", true], "公式チャンネル：取れなかった日は前のもの（取得日時のまま）を引き継ぎ、理由を記録に出す（出演図鑑の公開は止めない）");
  const tooOld = buildYoutubePublishedData({ fetched: fetched({ fetchedAt: null, videos: null, error: "x" }), previous: ok.data, now: new Date("2027-03-20T03:00:00.000Z"), verifiedJudgments: [], inferredJudgments: [] });
  assertEqual("officialChannel" in tooOld.data, false, "公式チャンネル：前のものは7日までしか引き継がない");
  const fetchScript = await (await fetch("./scripts/youtube/fetch-youtube.mjs", { cache: "no-store" })).text();
  assertEqual([fetchScript.includes('OFFICIAL_MV_CHANNEL_ID = "UCv7VutirxDn3RWIJXI68n_A"'), (fetchScript.match(/playlistId: `UU\$\{channelId\.slice\(2\)\}`, maxResults: 50/g) ?? []).length], [true, 1], "公式チャンネル：＝LOVE 公式サイトがリンクしているチャンネルだけ・1日1回 playlistItems 1ページ（1ユニット）");
  const findScript = await (await fetch("./scripts/candidates/find-candidates.mjs", { cache: "no-store" })).text();
  assertEqual(findScript.includes("officialChannelVideosOf(youtubeRaw)"), true, "確認待ちの索引：新しい MV を探すときだけ公式チャンネルの動画も見る");
}

export async function runReviewQueueSoloTests() {
  // 個人の活動に登録済みのソロ公演は、ライブの確認待ちにしない（自動で片づいた・隠す印）
  const solo = [{ id: "x-solo", status: "single", title: "2nd Solo concert ～ Serenade For You ～", startDate: "2027-03-05", endDate: "2027-03-05" }];
  const calendar = calendarData([calendarEvent(21, "2027-03-05", "＝LOVE 見本 2nd Solo concert ～ Serenade For You ～埼玉県・見本ホール"), calendarEvent(22, "2027-03-06", "＝LOVE 春のワンマンライブ")]);
  const day0 = runDay({ now: dayOf(0), news: [], candidates: [], calendar });
  const day1 = runDay({ now: dayOf(1), news: [], candidates: [], calendar, previousFeed: day0.data, memberActivities: solo });
  const soloKey = day0.data.items.find((item) => item.title.includes("Solo"))?.key;
  assertEqual([Boolean(soloKey), day1.data.items.some((item) => item.key === soloKey), day1.data.hiddenKeys.includes(soloKey), day1.data.resolved.find((entry) => entry.key === soloKey)?.how, day1.data.items.some((item) => item.retained)], [true, false, true, "registered-auto", false], "ソロ公演：個人の活動に登録済みなら確認待ちから外し、自動で片づいた（図鑑に登録された）に。判断まで残す項目にもしない");
}

function japanDateOf(date) {
  return new Date(date.getTime() + 9 * 36e5).toISOString().slice(0, 10);
}
