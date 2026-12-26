// 自動取得の情報の索引（js/autoFeedCore.js・js/autoFeedKeys.js・js/autoFeedData.js）と、
// 「アプリに最近追加された情報」の自動の欄・確認日（js/appUpdatesPanel.js）・ワークフローのテスト（2026-12-04 v437 新設）。
// 見本のデータは自分で作ったもの（本物の公式サイト・YouTube のデータは使わない。取得の部分は仮のデータ）
import {
  AUTO_FEED_KINDS,
  ITEM_STATE,
  REVIEW,
  buildAutoFeed,
  buildFreshnessChecks,
  buildLiveItems,
  buildMvItems,
  buildReleaseItems,
  describeAutoFeedForIssue,
  describeAutoFeedSummary,
  describeStatusAlertsForIssue,
  interpretAutoFeed,
  readReviewDecisions,
  sourceAlerts,
  stateLabelOf,
  validateAutoFeed,
} from "../js/autoFeedCore.js";
import { autoLiveKey, autoMvKey, autoReleaseKey, isAutoFeedKey, isAutoFeedKeyHidden, setAutoFeedHiddenKeys } from "../js/autoFeedKeys.js";
import { AUTO_FEED_STATE, getAutoFeedItems, getRecentAutoItems, getSourceFreshness, listLiveChoices, loadAutoFeedData, setAutoFeedSnapshotForTest, snapshotFromAutoFeed, getAutoFeedSnapshot } from "../js/autoFeedData.js";
import { buildAutoLiveSection, buildAutoMvSection, liveGroupKey } from "../js/autoLiveMv.js";
import { buildAutoReleaseSection } from "../js/autoReleaseSection.js";
import { buildAutoUpdatesSection, buildFreshnessLine, initAppUpdatesPanel, targetForFeedLink, AUTO_UPDATES_HEADING } from "../js/appUpdatesPanel.js";
import { CALENDAR_STATE } from "../js/calendarData.js";
import { OFFICIAL_NEWS_STATE } from "../js/officialNewsData.js";
import { YOUTUBE_DATA_STATE } from "../js/youtubeAppearanceData.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SONGS } from "../js/data/songs.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const NOW = new Date("2027-03-10T03:00:00.000Z"); // 日本時間 2027-03-10 12:00
const TODAY = "2027-03-10";

// ---- 仮のデータ（形は本物と同じ） ----
const newsItem = (number, title, publishedOn, extra = {}) => ({
  id: `equal-love-news-${number}`,
  title,
  publishedOn,
  category: "media",
  memberIds: [],
  scope: "unknown",
  otherGroups: [],
  flags: [],
  url: `https://equal-love.jp/news/detail/${number}`,
  source: "equal-love.jp NEWS",
  fetchedAt: "2027-03-09T18:30:00.000Z",
  lastSeenAt: "2027-03-09T18:30:00.000Z",
  ...extra,
});
function makeNewsData({ fetchedAt = "2027-03-09T18:30:00.000Z", candidates = [] } = {}) {
  return {
    schema: 1,
    fetchedAt,
    lastAttempt: { at: fetchedAt, ok: true, error: null, consecutiveFailures: 0, discographyError: null, discographyCount: 30 },
    items: [newsItem(90001, "＝LOVE 全国ツアー2027 開催決定", "2027-03-01")],
    candidates,
  };
}
const discoCandidate = (sourceId, title, releaseOn, extra = {}) => ({
  kind: "discography",
  sourceId,
  title,
  workKind: "CD",
  releaseOn,
  url: `https://equal-love.jp/discography/detail/${sourceId}/`,
  firstSeenAt: "2027-03-01T00:00:00.000Z",
  lastSeenAt: "2027-03-09T18:30:00.000Z",
  review: "auto",
  details: "詳細未発表",
  ...extra,
});
const liveEvent = (sourceId, date, title, extra = {}) => ({ id: `els-${sourceId}`, sourceId, dates: [date], title, siteCategory: "live-event", category: "live", memberIds: [], scope: "unknown", otherGroups: [], time: null, detail: null, status: "scheduled", missing: false, history: [], url: `https://equal-love.jp/schedule/detail/${sourceId}`, firstSeenAt: "2027-03-01T00:00:00.000Z", updatedAt: "2027-03-01T00:00:00.000Z", detailFetchedAt: null, pendingReason: null, ...extra });
const calendarData = (events, fetchedAt = "2027-03-09T18:31:00.000Z") => ({ schema: 1, source: "equal-love.jp SCHEDULE", fetchedAt, lastAttempt: { at: fetchedAt, ok: true, error: null }, coverage: { from: "2027-02", to: "2027-07" }, months: { "2027-03": fetchedAt }, events });
const video = (id, title, publishedAt, extra = {}) => ({ id, title, publishedAt, kind: "video", status: "group-only", privacy: "public", memberIds: [], footageMemberIds: [], ...extra });
const youtubeData = (videos, fetchedAt = "2027-03-09T18:29:00.000Z") => ({ schema: 1, source: "YouTube Data API v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * 864e5).toISOString(), videos });

export async function runAutoFeedTests() {
  // ---- 印 ----
  assertEqual([isAutoFeedKey("news:12508"), isAutoFeedKey("release:123"), isAutoFeedKey(autoLiveKey("テストツアー")), isAutoFeedKey(autoMvKey("abcdefghijk")), isAutoFeedKey("bad key"), isAutoFeedKey("x:1")], [true, true, true, true, false, false], "索引：印の形（news・release・live・mv・song・check だけ）");
  assertEqual(autoLiveKey(liveGroupKey("＝LOVE 全国ツアー2027「テストツアー」大阪公演")) === autoLiveKey(liveGroupKey("＝LOVE 全国ツアー2027「テストツアー」東京公演（DAY2）")), true, "索引：同じツアーの会場違いは同じ印（日がたっても変わらない）");

  // ---- 人の判断のファイル ----
  const decisions = readReviewDecisions({ schema: 1, decisions: [{ key: "news:1", state: "registered", decidedOn: "2027-03-01" }, { key: "bad", state: "rejected" }, { key: "news:2", state: "maybe" }, { key: "news:3", state: "on-hold", decidedOn: "3月1日" }] });
  assertEqual([decisions.map.size, decisions.map.get("news:1")?.state, decisions.errors.length], [1, "registered", 3], "判断のファイル：壊れた行（印の形・state・日付）は使わず理由を返し、正しい行は使う");
  assertEqual(readReviewDecisions(null).errors, [], "判断のファイル：無ければ何もしない");
  const repoDecisions = JSON.parse(await fetchText("./data/review/decisions.json"));
  assertEqual([readReviewDecisions(repoDecisions).errors, Array.isArray(repoDecisions.decisions), repoDecisions.note.includes("公開サイトにも載る")], [[], true, true], "判断のファイル：リポジトリの data/review/decisions.json は正しい形で、公開されることを書いている");

  // ---- 作品と曲：音源の準備とは別（playable: false）。知っている曲・off vocal は曲にしない。ライブ映像は CD に出さない ----
  const knownSong = SONGS[0];
  const releaseNews = makeNewsData({
    candidates: [
      discoCandidate(7001, "22nd Single「テストの曲」[通常盤]", "2027-04-01", { contents: { typeLabel: "通常盤", fetchedAt: "2027-03-09T18:30:00.000Z", discs: [{ disc: null, tracks: [{ no: 1, title: "テストの曲" }, { no: 2, title: knownSong.title }, { no: 3, title: "テストの曲 (off vocal ver.)" }] }] } }),
      discoCandidate(7002, "22nd Single「テストの曲」[初回限定盤]", "2027-04-01", { contents: { typeLabel: "初回限定盤", fetchedAt: "2027-03-09T18:30:00.000Z", discs: [{ disc: null, tracks: [{ no: 1, title: "テストの曲" }] }] } }),
      discoCandidate(7003, "LIVE 映像", "2027-01-01", { workKind: "Blu-ray" }),
      discoCandidate(7004, "配信シングル「詳細未発表」", null),
    ],
  });
  const releaseItems = buildReleaseItems({ newsData: releaseNews, songs: SONGS, today: TODAY });
  const songs = releaseItems.filter((item) => item.kind === "song");
  assertEqual(releaseItems.filter((item) => item.kind === "release").map((item) => [item.key, item.state]), [["release:7001", "announced"], ["release:7002", "announced"], ["release:7004", "unannounced"]], "作品：公式の作品（ライブ映像は除く）。発売日前は「発売予定」、日付が無ければ「詳細未発表」");
  assertEqual(songs.map((item) => [item.title, item.playable, item.readiness, item.detail.releaseKeys]), [["テストの曲", false, { info: true, audio: false, lyrics: false, calls: false }, ["release:7001", "release:7002"]]], "曲：新しい曲は1曲にまとめ、遊べるようにしない（音源・歌詞・コールの準備は別）。知っている曲・off vocal は入れない");

  // ---- ライブ：ライブ履歴に無い公演。状態（開催予定・開催日を過ぎた・中止）・行き先 ----
  const liveItems = buildLiveItems({
    calendarData: calendarData([liveEvent(9001, "2027-03-01", "＝LOVE 全国ツアー2027「テストツアー」大阪公演", { detail: { venue: "大阪城ホール" } }), liveEvent(9002, "2027-03-20", "＝LOVE 全国ツアー2027「テストツアー」東京公演"), liveEvent(9004, "2027-04-01", "＝LOVE 10周年記念コンサート【公演中止】"), liveEvent(9005, "2027-03-02", "＝LOVE 春のワンマンライブ")]),
    liveEvents: [],
    today: TODAY,
  });
  const liveTag = (title) => (title.includes("テストツアー") ? "tour" : title.includes("10周年") ? "10th" : "spring");
  assertEqual(liveItems.map((item) => [liveTag(item.title), item.state]).sort(), [["10th", "cancelled"], ["spring", "past-unconfirmed"], ["tour", "upcoming"]], "ライブ：開催予定／開催日を過ぎた（記録の確認待ち）／中止。「開催済み」は自動で言わない");
  const tourItem = liveItems.find((item) => item.dates.length === 2);
  assertEqual([tourItem.endDate, tourItem.detail.venues, tourItem.links.map((entry) => entry.screen)], ["2027-03-20", ["大阪城ホール"], ["liveHistory", "calendar"]], "ライブ：ツアーは1件・最後の日・会場（公式の詳細に書かれたものだけ）・ライブ履歴とカレンダーへ");

  // ---- MV：撮影地は作らない。YouTube の30日の決まり ----
  const knownMvId = /[?&]v=([\w-]{11})/.exec(SONGS.find((song) => song.youtubeUrl)?.youtubeUrl ?? "")?.[1];
  const yt = youtubeData([video("newMvVideo1", `＝LOVE『${knownSong.title}』MV`, "2027-03-05"), video("teaserVideo", "＝LOVE『新曲』MV ティザー", "2027-03-04"), ...(knownMvId ? [video(knownMvId, "既にある MV", "2020-01-01")] : [])]);
  const mvItems = buildMvItems({ youtubeData: yt, songs: SONGS, mvLedger: SEICHI_MV_LEDGER, now: NOW });
  assertEqual(mvItems.map((item) => [item.key, item.songIds, item.detail.location.status, Boolean(item.expiresAt)]), [["mv:newMvVideo1", [knownSong.id], "調査中", true]], "MV：アプリに無い MV だけ（ティザー・既にある MV は除く）。曲名が合えば曲につなぐ。撮影地は調査中・期限を持つ");
  assertEqual(buildMvItems({ youtubeData: youtubeData([video("newMvVideo1", "＝LOVE『x』MV", "2027-03-05")], "2027-01-01T00:00:00.000Z"), songs: SONGS, now: NOW }), [], "MV：30日を過ぎた YouTube のデータからは作らない");

  // ---- 更新漏れの点検 ----
  const checks = buildFreshnessChecks({
    liveEvents: [{ id: "live-a", title: "過ぎた公演", status: "announced", startDate: "2027-03-01", endDate: "2027-03-02" }, { id: "live-b", title: "これから", status: "announced", startDate: "2027-04-01", endDate: "2027-04-01" }, { id: "live-c", title: "済み", status: "held", startDate: "2027-01-01", endDate: "2027-01-01" }],
    memberActivities: [{ id: "act-a", memberId: "oba-hana", title: "始まった番組", status: "upcoming", startDate: "2027-03-01" }, { id: "act-b", memberId: "oba-hana", title: "まだ", status: "upcoming", startDate: "2027-05-01" }],
    upcomingRelease: { title: "発売予定の作品", releaseDate: "2027-03-01" },
    today: TODAY,
  });
  assertEqual(checks.map((item) => [item.key, item.review, item.state]), [["check:live-past:live-a", "pending", "needs-update"], ["check:activity-started:act-a", "pending", "needs-update"], ["check:upcoming-release-past:current", "pending", "needs-update"]], "点検：開催日を過ぎた「開催予定」・開始日を過ぎた「開始予定」・発売日を過ぎた「発売予定」を確認待ちにする（固定データは書き換えない）");

  // ---- 索引を組み立てる：判断・台帳・引き継ぎ・ありえない日付 ----
  const newsCandidates = [{ id: "candidate-equal-love-news-90002", newsId: "equal-love-news-90002", title: "野口衣織 ブランドアンバサダー就任", publishedOn: "2027-03-08", url: "https://equal-love.jp/news/detail/90002", memberIds: ["noguchi-iori"], kinds: ["role"], suggestedFile: "js/data/commercials.js（CM・広告・企業コラボ）", fetchedAt: "2027-03-09T18:30:00.000Z" }];
  const baseInput = {
    newsData: releaseNews,
    calendarData: calendarData([liveEvent(9001, "2027-03-01", "＝LOVE 全国ツアー2027「テストツアー」大阪公演"), liveEvent(9002, "2027-03-20", "＝LOVE 全国ツアー2027「テストツアー」東京公演"), liveEvent(9006, "2099-01-01", "＝LOVE 未来すぎるワンマンライブ")]),
    youtubeData: yt,
    youtubeAction: "publish-fresh",
    newsCandidates,
    newsKindLabels: { role: "役目・出演" },
    fixed: { songs: SONGS, liveEvents: [], mvLedger: SEICHI_MV_LEDGER, memberActivities: [], upcomingRelease: null },
    now: NOW,
  };
  const first = buildAutoFeed({ ...baseInput, previousFeed: null });
  assertEqual(validateAutoFeed(first.data, { now: NOW }), { ok: true, errors: [] }, "索引：組み立てた索引は形の検査に通る");
  assertEqual([first.report.baseline, first.report.newItems.length, first.report.undecided.length > 0, describeAutoFeedForIssue(first.report).includes("前の記録が読めなかったので、今回は件数だけ")], [true, 0, true, true], "索引：前の索引が読めない日は「新しい」と言わず、件数だけ知らせる（Issue があふれない）");
  assertEqual(first.data.items.some((item) => item.title.includes("未来すぎる")) || !first.report.warnings.some((warning) => warning.includes("ありえない日付")), false, "索引：3年より先などありえない日付の項目は入れず、注意に書く");
  assertEqual(first.data.ledger.every((entry) => Object.keys(entry).sort().join() === "firstSeenAt,key,lastSeenAt"), true, "索引：台帳は印と日時だけ（題を持たない＝YouTube の題を30日より長く残さない）");
  const newsFeedItem = first.data.items.find((item) => item.kind === "news");
  assertEqual([newsFeedItem.key, newsFeedItem.review, newsFeedItem.memberIds, newsFeedItem.links[0]?.params?.memberId, newsFeedItem.todo.includes("commercials.js")], ["news:90002", "pending", ["noguchi-iori"], "noguchi-iori", true], "索引：公式のお知らせは確認待ち。メンバーのページへ。どの図鑑に足すかの目安");

  // 2日目：新しく見つけたものだけ。判断（却下・登録済み・保留）を当てる
  const next = new Date(NOW.getTime() + 864e5);
  const tourKey = first.data.items.find((item) => item.kind === "live").key;
  const second = buildAutoFeed({
    ...baseInput,
    now: next,
    newsCandidates: [...newsCandidates, { ...newsCandidates[0], id: "candidate-equal-love-news-90003", newsId: "equal-love-news-90003", title: "大場花菜 新番組 レギュラー決定", url: "https://equal-love.jp/news/detail/90003", memberIds: ["oba-hana"], publishedOn: "2027-03-10" }],
    decisionsJson: { schema: 1, decisions: [{ key: tourKey, state: "rejected" }, { key: "release:7001", state: "registered" }, { key: "news:90002", state: "on-hold" }] },
    previousFeed: first.data,
  });
  assertEqual(second.report.newItems.map((item) => item.key), ["news:90003"], "索引 2日目：前の日に見つけたものは「新しい」に入れない（毎日の Issue に同じものを並べない）");
  assertEqual([second.data.items.some((item) => item.key === tourKey), second.data.rejectedKeys, second.data.hiddenKeys.includes("release:7001"), second.data.items.find((item) => item.key === "news:90002")?.review], [false, [tourKey], true, "on-hold"], "索引 2日目：却下は外し、登録済みはアプリの自動の欄から隠す。保留は残すが知らせない");
  assertEqual(second.data.items.find((item) => item.key === "release:7002")?.firstSeenAt, first.data.items.find((item) => item.key === "release:7002")?.firstSeenAt, "索引 2日目：初めて見つけた日時を引き継ぐ");
  const issue = describeAutoFeedForIssue(second.report, { runUrl: "https://example.invalid/run" });
  assertEqual([issue.includes("新しく見つけたもの 1件"), issue.includes("【news:90003】"), issue.includes("news:90002"), /auto-feed-key:[0-9a-f]{8}/.test(issue)], [true, true, false, true], "Issue：新しい確認待ちだけ・印つき（人が decisions.json に写せる）・同じ知らせを重ねない印");
  assertEqual(describeAutoFeedForIssue({ newItems: [], undecided: [], baseline: false }), "", "Issue：新しいものが無ければ何も足さない");

  // 3日目：最新情報とカレンダーが読めない日 → その項目だけ前から引き継ぐ。YouTube が無い日の MV は期限内だけ
  const third = buildAutoFeed({ ...baseInput, now: new Date(next.getTime() + 864e5), newsData: null, calendarData: { broken: true }, youtubeData: null, youtubeAction: "keep-live", newsCandidates: [], previousFeed: second.data });
  const kindsOf = (feed) => [...new Set(feed.items.map((item) => `${item.kind}${item.carriedOver ? "(引継ぎ)" : ""}`))].sort();
  assertEqual(kindsOf(third.data), ["mv(引継ぎ)", "news(引継ぎ)", "release(引継ぎ)", "song(引継ぎ)"], "索引 3日目：読めなかった情報源の項目は前の索引から引き継ぐ（MV は期限内だけ）");
  assertEqual(third.data.items.find((item) => item.key === "news:90002")?.review, "pending", "索引 3日目：引き継いだ項目にも、その日の判断のファイルで当て直す（前の判断を持ち越さない）");
  assertEqual([third.data.sources.news.ok, third.data.sources.news.lastSuccessAt, third.data.sources.youtube.consecutiveFailures], [false, releaseNews.fetchedAt, 1], "情報源の状況：失敗した日も、最後に取得できた日時を残し、続けて失敗した回数を数える");
  const expiredLater = buildAutoFeed({ ...baseInput, now: new Date("2027-04-20T00:00:00.000Z"), youtubeData: null, youtubeAction: "keep-live", previousFeed: { ...second.data, generatedAt: "2027-04-19T00:00:00.000Z" } });
  assertEqual(expiredLater.data.items.some((item) => item.kind === "mv"), false, "索引：期限（YouTube の30日）を過ぎた MV は引き継がない");

  // ---- 知らせ：止まっている情報源・前の実行から日が空いた ----
  const alerts = sourceAlerts({ sources: { news: { label: "公式サイトの NEWS", lastSuccessAt: "2027-03-06T00:00:00.000Z", consecutiveFailures: 4, error: "HTTP 503" }, youtube: { label: "公式 YouTube", lastSuccessAt: "2027-03-09T00:00:00.000Z", consecutiveFailures: 3, error: "x" }, calendar: { label: "公式サイトの SCHEDULE", lastSuccessAt: "2027-03-10T00:00:00.000Z", consecutiveFailures: 0 } }, previousFeed: { generatedAt: "2027-03-07T00:00:00.000Z" }, now: NOW });
  assertEqual([alerts.length, alerts[0].includes("4 日"), alerts[1].includes("3 回続けて"), alerts[2].includes("時間あいた")], [3, true, true, true], "状況：最後の成功が古い・続けて失敗・前の実行から日が空いた（定期実行の遅れ）を知らせる");
  const statusA = describeStatusAlertsForIssue({ alerts: ["公式サイトの NEWS：最後に取得できてから 4 日"] });
  const statusB = describeStatusAlertsForIssue({ alerts: ["公式サイトの NEWS：最後に取得できてから 5 日"] });
  assertEqual([statusA.includes("dry_run"), statusA.match(/status-key:\w+/)[0] === statusB.match(/status-key:\w+/)[0], describeStatusAlertsForIssue({ alerts: [] })], [true, true, ""], "状況の Issue：手で動かす方法を書く。日数が変わっただけなら同じ知らせ（重ねない）");
  assertEqual(describeAutoFeedSummary({ data: { sources: {} }, report: { undecided: [{ key: "mv:abcdefghijk", kind: "mv", title: "ひみつの題", detail: { videoId: "abcdefghijk" }, source: {} }], newItems: [] } }).includes("ひみつの題"), false, "実行の記録：MV の題（YouTube のデータ）は書かない（動画の ID だけ）");

  // ---- 形の検査：遊べる曲・題つきの台帳・知らない行き先は通さない ----
  const good = first.data;
  const mutate = (change) => {
    const copy = JSON.parse(JSON.stringify(good));
    change(copy);
    return validateAutoFeed(copy, { now: NOW }).ok;
  };
  assertEqual([
    mutate((copy) => (copy.items.find((item) => item.kind === "song").playable = true)),
    mutate((copy) => (copy.ledger[0].title = "x")),
    mutate((copy) => (copy.items[0].links = [{ type: "open", screen: "nowhere", params: {} }])),
    mutate((copy) => (copy.items[0].description = "本文")),
    mutate((copy) => copy.items.push({ ...copy.items[0] })),
  ], [false, false, false, false, false], "形の検査：自動の曲を遊べるようにしない・台帳に題を入れない・知らない画面へ行かない・本文を持たない・印を重ねない");

  // ---- アプリ：読み込み・今日の日付で状態を言い直す・期限切れの MV を外す・隠す印 ----
  const later = new Date("2027-04-10T03:00:00.000Z");
  const interpreted = interpretAutoFeed(second.data, { now: later });
  assertEqual([interpreted.items.find((item) => item.key === "release:7002")?.state, interpreted.items.some((item) => item.kind === "mv")], ["released", false], "アプリ：今日の日付で状態を言い直す（発売日を過ぎた）。30日を過ぎた MV は出さない");
  const snap = snapshotFromAutoFeed(second.data, { now: next });
  assertEqual([snap.state, isAutoFeedKeyHidden("release:7001"), isAutoFeedKeyHidden(tourKey), isAutoFeedKeyHidden("release:7002")], [AUTO_FEED_STATE.READY, true, true, false], "アプリ：読み込むと、登録済み・却下の印を隠す一覧に入れる");
  assertEqual([getAutoFeedItems({ kind: "news", memberId: "oba-hana" }, snap).map((item) => item.key), getAutoFeedItems({ kind: "release", reviews: [REVIEW.REGISTERED] }, snap).map((item) => item.key)], [["news:90003"], ["release:7001"]], "質問AI へ：種類・メンバー・確かさで絞れる");
  // 隠す印は、今までの自動の欄（CD 図鑑・ライブ履歴・MV 図鑑）にも効く
  const releaseSection = buildAutoReleaseSection({ state: OFFICIAL_NEWS_STATE.READY, fetchedAt: releaseNews.fetchedAt, candidates: releaseNews.candidates });
  assertEqual([...releaseSection.querySelectorAll("[data-source-id]")].map((card) => card.dataset.sourceId), ["7002", "7004"], "CD 図鑑の自動の欄：図鑑に登録済み（判断のファイル）の作品は出さない");
  const liveSection = buildAutoLiveSection({ state: CALENDAR_STATE.READY, events: [liveEvent(9001, "2027-03-01", "＝LOVE 全国ツアー2027「テストツアー」大阪公演"), liveEvent(9005, "2027-03-02", "＝LOVE 春のワンマンライブ")], fetchedAt: "2027-03-09T18:31:00.000Z" }, [], TODAY);
  assertEqual(liveSection.querySelectorAll(".auto-feed-card").length, 1, "ライブ履歴の自動の欄：却下（判断のファイル）の公演は出さない");
  setAutoFeedHiddenKeys([autoMvKey("newMvVideo1")]);
  assertEqual(buildAutoMvSection({ state: YOUTUBE_DATA_STATE.READY, videos: yt.videos, data: yt }, SONGS, SEICHI_MV_LEDGER), null, "MV 図鑑の自動の欄：却下・登録済みの MV は出さない");
  setAutoFeedHiddenKeys([]);

  // ---- 推しフォトスタジオの公演の選択：確かめ済み＋自動取得（liveId は日がたっても変わらない）。中止は出さない ----
  const choices = listLiveChoices({ now: NOW, liveEvents: LIVE_EVENTS, feedSnapshot: snapshotFromAutoFeed(first.data, { now: NOW }) });
  const autoChoices = choices.filter((choice) => choice.review === "auto");
  assertEqual([choices.filter((choice) => choice.review === "verified").length, autoChoices.length, autoChoices.every((choice) => choice.liveId.startsWith("auto-") && choice.label.includes("公式の予定から"))], [LIVE_EVENTS.length, 1, true], "フォトスタジオへ：ライブ履歴の全部と、自動取得の公演（印つきの liveId・見分けの文字）");
  const fromCalendar = listLiveChoices({ now: NOW, liveEvents: [], feedSnapshot: { state: AUTO_FEED_STATE.MISSING, items: [] }, calendarSnapshot: { state: CALENDAR_STATE.READY, events: [liveEvent(9001, "2027-03-01", "＝LOVE 全国ツアー2027「テストツアー」大阪公演"), liveEvent(9004, "2027-04-01", "＝LOVE 10周年記念コンサート【公演中止】")] } });
  assertEqual([fromCalendar.length, fromCalendar[0]?.liveId, fromCalendar[0]?.venue], [1, autoChoices[0]?.liveId, null], "フォトスタジオへ：索引が無い日もカレンダーから同じ印で作る（中止の公演は出さない）");
  setAutoFeedHiddenKeys([]);

  // ---- 「アプリに最近追加された情報」：自動の欄・確認日・行き先 ----
  const recent = getRecentAutoItems({ now: next }, snap);
  assertEqual([recent.length > 0, recent.every((item) => ["release", "song", "live", "mv"].includes(item.kind)), recent.some((item) => item.key === "release:7001")], [true, true, false], "最近追加：自動の欄は作品・曲・ライブ・MV だけ（お知らせ・点検は出さない）。登録済みは出さない");
  const opened = [];
  const section = buildAutoUpdatesSection(recent, (target) => opened.push(target), next);
  assertEqual([section.querySelector("h3").textContent, section.textContent.includes("人が確かめる前の情報です"), section.textContent.includes("自動で見つけた日")], [AUTO_UPDATES_HEADING, true, true], "最近追加：自動の欄は見出し・確認前であること・見つけた日を書く");
  const songRow = section.querySelector("[data-feed-key^='song:']");
  assertEqual([Boolean(songRow), songRow?.textContent.includes("音源の準備はまだ（クイズには出ません）"), songRow?.querySelector("[data-song-id], .play-button, audio")], [true, true, null], "最近追加：自動で見つけた曲は「音源の準備はまだ」と書き、再生・クイズのボタンを出さない");
  section.querySelector(".app-update-link").click();
  assertEqual(opened.length === 1 && ["discography", "liveHub", "feature", "song", "calendar"].includes(opened[0].kind), true, "最近追加：自動の欄のボタンで関係する画面へ");
  assertEqual([targetForFeedLink({ screen: "cd" }).tab, targetForFeedLink({ screen: "liveHistory" }).view, targetForFeedLink({ screen: "mvBook" }).action.selector, targetForFeedLink({ screen: "member", params: {} }), targetForFeedLink({ screen: "nowhere" })], ["works", "history", "#seichi-home-mv", null, null], "最近追加：索引の行き先を、今ある画面の開き方に直す（無い行き先はボタンにしない）");
  const freshness = getSourceFreshness({ now: next }, snap);
  const line = buildFreshnessLine(freshness, next);
  assertEqual([line.textContent.startsWith("情報の確認："), line.textContent.includes("公式 YouTube"), line.querySelector(".app-updates-freshness-warn")], [true, true, null], "最近追加：情報の確認日（公式サイト・公式 YouTube）。止まっていなければ注意は出さない");
  const staleLine = buildFreshnessLine([{ name: "news", label: "公式サイトの NEWS", lastSuccessOn: "2027-03-01", stale: true }], next);
  assertEqual(staleLine.textContent.includes("自動の確認が止まっています"), true, "最近追加：止まっている情報源があれば、そう書く");
  const html = await fetchText("./index.html");
  assertEqual(html.includes('id="seichi-home-mv"') && html.includes('id="official-news-home-link"'), true, "最近追加：MV 図鑑・公式の最新情報の入口が実在する");
  // ダイアログ：開くたびに自動の欄を作り直す
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  const targets = [];
  let feedItems = [];
  initAppUpdatesPanel({ entryButton: entry, dialog, openTarget: (target) => targets.push(target), feed: { getSnapshot: () => ({ state: AUTO_FEED_STATE.READY }), load: () => {}, recent: () => feedItems, freshness: () => freshness }, now: () => next });
  assertEqual(dialog.querySelector("[data-auto-updates]"), null, "最近追加：自動の項目が無ければ欄を出さない");
  feedItems = recent;
  document.body.appendChild(dialog); // showModal は画面の中のダイアログでだけ動く
  entry.click();
  assertEqual([Boolean(dialog.querySelector("[data-auto-updates]")), Boolean(dialog.querySelector(".app-updates-freshness")), dialog.textContent.includes("公式の NEWS ではありません")], [true, true, true], "最近追加：開くと自動の欄と確認日が出る（公式の NEWS とは分けたまま）");
  dialog.querySelector(".app-updates-news-link").click();
  assertEqual(targets.at(-1), { kind: "feature", action: { type: "click", selector: "#official-news-home-link" } }, "最近追加：公式の最新情報（NEWS）へのボタン");
  dialog.close?.();
  dialog.remove();
  // 読み込み：無いときは MISSING（ほかの画面は止めない）
  setAutoFeedSnapshotForTest(null);
  await loadAutoFeedData({ fetchImpl: async () => ({ ok: false, status: 404 }), force: true });
  assertEqual(getAutoFeedSnapshot().state, AUTO_FEED_STATE.MISSING, "アプリ：索引が無いときは「まだ無い」（ほかの画面は今までどおり）");
  await loadAutoFeedData({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ schema: 99 }) }), force: true });
  assertEqual([getAutoFeedSnapshot().state, getAutoFeedItems()], [AUTO_FEED_STATE.INVALID, []], "アプリ：形が正しくない索引は何も出さない");
  setAutoFeedSnapshotForTest(null);
  assertEqual(stateLabelOf({ kind: "live", state: ITEM_STATE.PAST_UNCONFIRMED }).includes("開催済み"), false, "状態の言葉：自動では「開催済み」と言い切らない");
  assertEqual(Object.keys(AUTO_FEED_KINDS), ["release", "song", "live", "mv", "news", "check"], "索引の種類：作品・曲・ライブ・MV・公式のお知らせ・更新漏れの点検");

  // ---- ワークフロー・公開の約束 ----
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const stepOf = (name) => {
    const start = workflow.indexOf(`- name: ${name}`);
    return start < 0 ? "" : workflow.slice(start, workflow.indexOf("- name:", start + 10));
  };
  const candidatesStep = stepOf("確認待ちの候補を探し、自動取得の索引を作る");
  assertEqual([candidatesStep.includes("id: candidates"), candidatesStep.includes("continue-on-error: true"), candidatesStep.includes("if: always()"), candidatesStep.includes("--feed-out data/auto-feed.json"), candidatesStep.includes("--decisions data/review/decisions.json"), candidatesStep.includes("YOUTUBE_ACTION: ${{ steps.youtube.outputs.action }}") && candidatesStep.includes('--youtube-action "$YOUTUBE_ACTION"')], [true, true, true, true, true, true], "ワークフロー：索引の手順は独立・失敗してもほかを止めない・人の判断と YouTube の結果を渡す");
  assertEqual(workflow.indexOf("id: calendar_keep") < workflow.indexOf("id: candidates") && workflow.indexOf("id: youtube_keep") < workflow.indexOf("id: candidates") && workflow.indexOf("id: candidates") < workflow.indexOf("id: publish"), true, "ワークフロー：索引はカレンダー・YouTube の入れ直しのあと、公開の判断の前");
  const keepStep = stepOf("自動取得の索引が無いときは、前の索引を入れ直す");
  assertEqual([keepStep.includes("validateAutoFeed"), keepStep.includes('rm -f "$OUT"')], [true, true], "ワークフロー：索引が作れない日は公開中の索引を入れ直す（形が正しいときだけ）");
  assertEqual(workflow.includes("grep -v '^!! data/auto-feed.json$'"), true, "ワークフロー：git に入れないファイルの確かめに索引を足した（ほかのファイルは増やさない）");
  assertEqual([workflow.includes("dry_run:"), workflow.includes("DRY_RUN: ${{ inputs.dry_run }}") && workflow.includes('[ "$DRY_RUN" = "true" ]')], [true, true], "ワークフロー：確かめるだけの手動実行（dry_run）は公開しない");
  const statusStep = stepOf("知らせる（Issue・自動更新の状況）");
  assertEqual([statusStep.includes("STATUS_ALERT: ${{ steps.candidates.outputs.status_alert }}") && statusStep.includes("回復しました"), statusStep.includes("status-key"), statusStep.includes("continue-on-error: true")], [true, true, true], "ワークフロー：自動更新の状況は別の題の Issue。同じ中身なら重ねない");
  assertEqual(stepOf("知らせる（Issue・＝LOVE 最新情報）").includes("auto-feed-key"), true, "ワークフロー：最新情報の Issue も、確認待ちだけで前と同じなら重ねない");
  // 【v438】長く安全に動かすための約束（GitHub Docs「Secure use reference」「Events that trigger workflows」）
  const jobOf = (name) => {
    const start = workflow.indexOf(`\n  ${name}:\n`);
    if (start < 0) return "";
    const next = workflow.slice(start + 3).search(/\n  [a-z]+:\n/);
    return next < 0 ? workflow.slice(start) : workflow.slice(start, start + 3 + next);
  };
  const runBlocks = [...workflow.matchAll(/run: \|\n([\s\S]*?)(?=\n      - name:|\n  [a-z]+:\n|$)/g)].map((match) => match[1]);
  assertEqual(runBlocks.length > 10 && runBlocks.every((block) => !block.includes("${{")), true, "ワークフロー v438：run の中に ${{ }} を直接書かない（値は環境変数で渡す）");
  assertEqual([/^permissions:\n  contents: read\n\njobs:/m.test(workflow), /permissions:\n      contents: read\n    outputs:/.test(jobOf("gate")), /permissions:\n      contents: read\n      issues: write\n/.test(jobOf("build")), /permissions:\n      pages: write\n      id-token: write\n/.test(jobOf("deploy")), jobOf("build").includes("pages: write") || jobOf("build").includes("id-token")], [true, true, true, true, false], "ワークフロー v438：権限は仕事ごとに最小（全体は読むだけ・gate は読むだけ〈v444：判定のスクリプトを取るため〉・build は Issue だけ・Pages の権限は deploy だけ）");
  assertEqual([jobOf("build").includes("persist-credentials: false"), jobOf("deploy").includes("actions/configure-pages@"), jobOf("build").includes("configure-pages")], [true, true, false], "ワークフロー v438：checkout は認証情報を残さない。Pages の設定は deploy の仕事で");
  assertEqual([jobOf("gate").includes('[ "$EVENT_NAME" != "schedule" ]') && jobOf("gate").includes("node scripts/candidates/gate-check.mjs") && jobOf("gate").includes('|| echo "skip=false" >> "$GITHUB_OUTPUT"'), jobOf("build").includes("needs: gate") && jobOf("build").includes("!cancelled() && needs.gate.outputs.skip != 'true'")], [true, true], "ワークフロー v438→v444：定期実行は、情報源ごとの判定（gate-check）で全部新しく正常な日だけ何もしない（判定が落ちても更新は止めない）");
  assertEqual([workflow.includes("--search"), (workflow.match(/select\(\.title == \\"\$TITLE\\"\)/g) ?? []).length], [false, 5], "ワークフロー v438：Issue は題の完全一致で探す（検索を使わない）");
  const listStep = stepOf("知らせる（Issue・確認待ちの一覧を書き直す）");
  assertEqual([listStep.includes("gh issue edit"), listStep.includes("review-list-key"), listStep.includes("gh issue comment")], [true, true, false], "ワークフロー v438：確認待ちの一覧は本文を書き直す（同じ中身なら書かない・コメントを増やさない）");
  assertEqual([stepOf("確認待ちの候補を探し、自動取得の索引を作る").includes("vars.AUTO_FEED != 'off'"), stepOf("自動取得の索引が無いときは、前の索引を入れ直す").includes('"$AUTO_FEED_SWITCH" = "off"'), listStep.includes("vars.AUTO_UPDATE_NOTIFY != 'off'"), statusStep.includes("feed-not-written")], [true, true, true, true], "ワークフロー v438：リポジトリの変数で止められる（AUTO_FEED・AUTO_UPDATE_NOTIFY）。索引の手順が落ちた日も知らせる");
  // 【v439】知らせ（Issue）が書けない日でも公開は止めない：gh issue を使う手順は、すべて continue-on-error（手元の手順の検査 gh_down で、v438 の候補は公開が止まった）
  // 【v463 audit11】公開前のデータ点検の知らせ（知らせる（Issue・公開前のデータ点検））を足して6つ（意図した変更）
  const ghSteps = workflow.split("\n      - name: ").slice(1).filter((step) => step.includes("gh issue"));
  assertEqual([ghSteps.length, ghSteps.filter((step) => !step.includes("continue-on-error: true")).map((step) => step.split("\n")[0])], [6, []], "ワークフロー v439→v463：Issue を書く手順（6つ）は、失敗しても公開を止めない（continue-on-error）");
  // 【v439】どの仕事にも時間の上限がある（止まった通信で6時間〈既定〉の無料枠を使わない）
  const archiveWorkflow = await fetchText("./.github/workflows/calendar-archive.yml");
  assertEqual([...["gate", "build", "deploy"].map((name) => /timeout-minutes: \d+/.test(jobOf(name))), /\n  archive:\n[\s\S]*timeout-minutes: \d+/.test(archiveWorkflow)],[true, true, true, true], "ワークフロー v439：どの仕事にも timeout-minutes（カレンダーの記録の仕事も）");
  // 【v442】予備の定期実行：毎時0分を避けた2つの時刻。gate があるので、先に動いた方が更新すれば、あとの方は何もしない
  const crons = [...workflow.matchAll(/- cron: "([^"]+)"/g)].map((match) => match[1]);
  assertEqual([crons, crons.every((cron) => !/^0 /.test(cron))], [["23 18 * * *", "47 21 * * *"], true], "ワークフロー v442：定期実行は 03:23 JST と予備の 06:47 JST（毎時0分を避ける）");
  assertEqual([jobOf("gate").includes("CRON_SPEC: ${{ github.event.schedule }}"), jobOf("gate").includes('>> "$GITHUB_STEP_SUMMARY" 2>/dev/null || true')], [true, true], "ワークフロー v442：定期実行の遅れを実行のまとめに残す（失敗しても gate の判断は変えない）");
  // 【v442】アクションは完全な SHA で固定し、行の後ろに版の名前（tag の付け替えに左右されない）。GitHub 自身のアクションだけ
  const usesLines = [...workflow.matchAll(/uses: (\S+)(.*)/g), ...archiveWorkflow.matchAll(/uses: (\S+)(.*)/g)];
  // 【v466 wf13】期限の日に最後に正常に公開した版をアップロードする upload-pages-artifact と、公開物の控えを残す upload-artifact の2か所を足して13か所
  //   （2段目が v465 のままの版では11か所）。どちらも GitHub 自身のアクションを完全な SHA で固定すること（決まりは同じ）
  const withSafeCopy = workflow.includes("id: safecopy_restore");
  // 【v467 wf14】戻しの試しだけの仕事（safecopy_test）の checkout・setup-node の2か所を足して15か所（2段目が v466 のままの版では13か所）
  const withRestoreTest = /^ {2}safecopy_test:\s*$/m.test(workflow);
  assertEqual(
    [usesLines.length, usesLines.filter((match) => !/^actions\/[a-z-]+@[0-9a-f]{40}$/.test(match[1]) || !/^ # v\d+\.\d+\.\d+$/.test(match[2])).map((match) => match[0])],
    [(withSafeCopy ? 13 : 11) + (withRestoreTest ? 2 : 0), []],
    "ワークフロー v442：アクション（9か所＋v444 の gate の checkout＋v461 の聖地の候補のレビュー用ファイルで11か所。v466 は控えの2か所を足して13か所）は GitHub 自身のものを完全な SHA で固定し、版の名前を書く"
  );
  // 【v442】聖地の候補はまとめに並べるだけ（聖地のデータ・公開・Issue には書かない）
  const seichiStep = stepOf("聖地の候補をまとめに並べる（確認待ち・公開しない）");
  // 【v461 wf10】まとめ版（seichiAutoCandidates）は候補の JSON を作るので --out を使う。書いてよいのは $RUNNER_TEMP の下だけ
  const seichiOuts = [...seichiStep.matchAll(/--(?:out|markdown) (\S+)/g)].map((match) => match[1]);
  assertEqual(
    [seichiStep.includes("continue-on-error: true"), seichiStep.includes("GITHUB_STEP_SUMMARY"), /gh issue|js\/data/.test(seichiStep), seichiStep.includes('DIR="$RUNNER_TEMP/seichi-candidates"'), seichiOuts.length > 0 && seichiOuts.every((target) => target.startsWith('"$DIR/'))],
    [true, true, false, true, true],
    "ワークフロー v442→v461：聖地の候補は実行のまとめと $RUNNER_TEMP にだけ（データ・Issue・公開に書かない）"
  );
  const gitignore = await fetchText("./.gitignore");
  assertEqual(gitignore.includes("\ndata/auto-feed.json"), true, "索引は git に入れない（毎日作る）");
  const sw = await fetchText("./sw.js");
  assertEqual([["./js/autoFeedKeys.js", "./js/autoFeedCore.js", "./js/autoFeedData.js"].every((file) => sw.includes(`"${file}"`)), /auto-feed\\\.json/.test(sw)], [true, true], "Service Worker：新しい部品を事前に入れ、索引は network-first");
  const main = await fetchText("./js/main.js");
  assertEqual(main.includes("loadAutoFeedData();"), true, "起動のときに索引を読む（隠す印を先に入れるため）");
}
