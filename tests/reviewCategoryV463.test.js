// 確認待ちの分け方（主要／その他／グッズ。js/reviewCategory.js）と、それを使う3か所のテスト（2026-12-24 v463 queue11 新設）。
// 確かめること：
//   1. 分け方の表（種類・お知らせの話題・点検の種類ごと）と、迷うもの（グッズとライブの両方など）を主要に倒すこと
//   2. グッズが消えない（分けても合計が同じ。Issue・知らせ・画面のどこにも全部の印が出る）
//   3. 主要が先に出る（Issue の一覧・毎日の知らせ・実行の記録・管理者の画面）
//   4. 古い形の索引（v437：queue なし・topics なし・topicLabels だけ）でも動く
//   5. 印の安定（毎日の知らせの auto-feed-key は今までと同じ計算・一覧の review-list-key は同じ中身なら同じ）
// 見本のデータは自分で作ったもの（本物の公式サイト・YouTube のデータは使わない）。
// runReviewCategoryV463Tests は DOM を使わない（node でも流せる）。画面は runReviewCategoryV463PanelTests
import {
  CHECK_TYPE_CATEGORY,
  NEWS_TOPIC_BY_LABEL,
  NEWS_TOPIC_CATEGORY,
  REVIEW_CATEGORY_ORDER,
  countByReviewCategory,
  describeCategoryCounts,
  reviewCategoryOf,
  sortByReviewCategory,
  splitByReviewCategory,
} from "../js/reviewCategory.js";
import { describeAutoFeedSummary } from "../js/autoFeedCore.js";
import { shortKey } from "../js/autoFeedKeys.js";
import { CANDIDATE_RULES } from "../scripts/candidates/candidatesCore.mjs";
import { GOODS_NOTICE_LEAD, LIST_ISSUE_TITLE, describeDailyNotice, describeQueueList, noticeKeyOf } from "../scripts/candidates/reviewQueueCore.mjs";
import { assertEqual } from "./test-utils.js";

const AT = "2027-03-09T18:30:00.000Z";
const NOW = new Date("2027-03-10T03:00:00.000Z");
const item = (key, kind, title, extra = {}) => ({ key, kind, title, date: "2027-03-08", state: "announced", review: kind === "news" || kind === "check" ? "pending" : "auto", queue: "unreviewed", memberIds: [], songIds: [], detail: {}, source: { label: "見本", url: `https://equal-love.jp/news/detail/${key.replace(/\D/g, "") || 1}` }, fetchedAt: AT, todo: "確かめる", links: [], firstSeenAt: AT, lastSeenAt: AT, hash: shortKey(key), ...extra });
const news = (number, topics, title, extra = {}) => item(`news:${number}`, "news", title, { detail: { topics, topicLabels: topics.map((topic) => CANDIDATE_RULES.find((rule) => rule.kind === topic)?.label ?? topic) }, ...extra });
const goods = (number, title = `見本グッズ ${number} 発売`) => news(number, ["goods"], title);

async function readText(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

// 公開中の索引と同じ内訳の見本（2026-12-24 の公開中の索引：主要 7・グッズ 11。題はすべて作りもの）
export function sampleFeedLikeProduction() {
  const items = [
    item("live:9a8b7c6d", "live", "見本の音楽番組", { state: "upcoming", source: { label: "SCHEDULE", url: "https://equal-love.jp/schedule/detail/1" } }),
    item("check:live-video-date:live-sample", "check", "見本の公演の映像の発売日を迎えた", { state: "needs-update", source: { label: "アプリ", url: null } }),
    item("check:live-video-released:video-sample", "check", "見本の映像の発売日を迎えた", { state: "needs-update", source: { label: "アプリ", url: null } }),
    news(91001, ["milestone"], "【出演情報】見本の歌番組に初出場決定"),
    news(91002, ["live"], "見本のコンサート音源 キャンペーン実施決定"),
    news(91003, ["role"], "【出演情報】見本のドラマに見本役で出演決定"),
    news(91004, ["role"], "【出演情報】見本のアニメに見本役で出演決定"),
  ];
  for (let index = 0; index < 11; index += 1) items.push(goods(92001 + index));
  return { schema: 1, note: "見本", generatedAt: AT, generatedOn: "2027-03-10", sources: {}, items, hiddenKeys: [], rejectedKeys: [], ledger: [], health: { ok: true, alerts: [] }, resolved: [{ key: "live:1a2b3c4d", how: "registered-auto", at: AT }] };
}

export async function runReviewCategoryV463Tests() {
  // ---- 1. 分け方の表 ----
  const table = [
    [item("release:7001", "release", "見本の作品"), "main"],
    [item("song:1a2b3c4d", "song", "見本の曲"), "main"],
    [item("live:1a2b3c4d", "live", "見本のライブ"), "main"],
    [item("mv:abcdefghijk", "mv", "見本の MV"), "main"],
    ...["live", "release", "role", "member", "milestone", "video", "setlist", "overseas"].map((topic) => [news(93000, [topic], "見本のお知らせ"), "main"]),
    [goods(93100), "goods"],
    ...["live-past", "live-schedule", "live-video-released", "live-video-date", "upcoming-release-past", "activity-started", "source-changed"].map((type) => [item(`check:${type}:x`, "check", "見本の点検"), "main"]),
    ...["history-past", "anniversary-past", "seichi-before-phrase"].map((type) => [item(`check:${type}:x`, "check", "見本の点検"), "other"]),
  ];
  assertEqual(table.map(([entry]) => reviewCategoryOf(entry)), table.map(([, category]) => category), "分け方の表：作品・曲・ライブ・MV・主な話題のお知らせ・図鑑の点検は主要、グッズのお知らせはグッズ、年表・周年・聖地の文言の点検はその他");
  assertEqual(REVIEW_CATEGORY_ORDER, ["main", "other", "goods"], "並べる順：主要 → その他 → グッズ（グッズはいつも最後）");

  // 毎日の候補探しの決まり（CANDIDATE_RULES）を足したら、ここにも分け方を書く（書き忘れると、そのお知らせは「その他」に入る）
  assertEqual(CANDIDATE_RULES.map((rule) => [rule.kind, Boolean(NEWS_TOPIC_CATEGORY[rule.kind]), NEWS_TOPIC_BY_LABEL[rule.label]]), CANDIDATE_RULES.map((rule) => [rule.kind, true, rule.kind]), "分け方の表：お知らせの話題（候補探しの決まり）は全部分け方がある・古い形の名前（topicLabels）からも同じ話題に戻せる");
  // 点検の種類：索引を作る2つのファイルで使っている種類は、全部表にある
  const sources = await Promise.all(["./js/autoFeedCore.js", "./scripts/candidates/reviewQueueCore.mjs"].map(readText));
  const checkTypes = [...new Set(sources.flatMap((text) => [...text.matchAll(/autoCheckKey\("([a-z0-9-]+)"/g)].map((match) => match[1])))].sort();
  assertEqual([checkTypes.length >= 10, checkTypes.filter((type) => !CHECK_TYPE_CATEGORY[type])], [true, []], "分け方の表：索引を作るコードの点検の種類（autoCheckKey）は全部、表に分け方がある");
  assertEqual(reviewCategoryOf(item("check:new-kind-later:x", "check", "これから足す点検")), "main", "分け方：表に無い新しい点検は主要（図鑑の誤りの疑いなので、畳まない側）");

  // ---- 迷うもの：主要が埋もれない側に倒す ----
  assertEqual(
    [
      reviewCategoryOf(news(94001, ["goods", "live"], "見本ライブ 開催決定 グッズ販売")),
      reviewCategoryOf(news(94002, ["release", "goods"], "見本シングル発売記念グッズ 発売")),
      reviewCategoryOf(news(94003, ["goods", "role"], "見本 アンバサダー就任 記念グッズ 発売")),
      reviewCategoryOf(news(94004, ["goods", "overseas"], "見本の海外公演 グッズ 販売")),
    ],
    ["main", "main", "main", "main"],
    "迷うもの：グッズと、ライブ・作品・出演・海外の活動の話題を両方持つお知らせは主要"
  );
  assertEqual(
    [
      reviewCategoryOf(goods(94011, "見本ツアー 追加公演 決定！グッズ販売のお知らせ")),
      reviewCategoryOf(goods(94012, "【公演中止】見本ライブ グッズ通販のお知らせ")),
      reviewCategoryOf(goods(94013, "見本ドーム公演 チケット・グッズ販売のお知らせ")),
      reviewCategoryOf(goods(94014, "見本 ライブ 開催 決定 グッズ 販売")),
      reviewCategoryOf(goods(94015, "見本ドーム公演 プレミアムチケットグッズのお知らせ")),
      reviewCategoryOf(goods(94016, "見本ドーム公演 グッズ事前販売 追加受付のお知らせ")),
      reviewCategoryOf(goods(94017, "見本 Official Fan Light 発売決定‼")),
      reviewCategoryOf(goods(94018, "見本 2nd Solo concert ～見本～ グッズ通販サイトでの販売のお知らせ")),
    ],
    ["main", "main", "main", "main", "goods", "goods", "goods", "goods"],
    "迷うもの：話題がグッズだけでも、題に公演そのものの発表・中止・延期・チケットの言葉があれば主要（チケットに付くグッズ・追加受付・ファンライト・公演のグッズ通販はグッズのまま）"
  );
  assertEqual(
    [reviewCategoryOf(news(94021, ["goods", "something-new"], "見本")), reviewCategoryOf(news(94022, ["something-new"], "見本")), reviewCategoryOf(item("news:94023", "news", "見本グッズ 発売")), reviewCategoryOf(item("other:1", "unknown-kind", "見本")), reviewCategoryOf(null)],
    ["other", "other", "other", "other", "other"],
    "分からないもの：新しい話題・話題の無いお知らせ・知らない種類はグッズにしない（畳まずに「その他」に出す）"
  );
  // MV は題を読まない（YouTube のデータの題は分け方にも使わない）
  const mv = item("mv:abcdefghijk", "mv", "x", { detail: { videoId: "abcdefghijk" } });
  let titleRead = false;
  Object.defineProperty(mv, "title", { get() { titleRead = true; return "グッズ 発売"; } });
  assertEqual([reviewCategoryOf(mv), titleRead], ["main", false], "MV：題を読まずに主要にする");

  // ---- 4. 古い形の索引（topics が無く topicLabels だけ・detail が無い） ----
  const oldGoods = item("news:95001", "news", "見本グッズ 発売", { detail: { topicLabels: ["グッズ"] } });
  const oldRole = item("news:95002", "news", "見本 出演決定", { detail: { topicLabels: ["役目・出演"] } });
  const oldNoDetail = { key: "news:95003", kind: "news", title: "見本" };
  assertEqual([reviewCategoryOf(oldGoods), reviewCategoryOf(oldRole), reviewCategoryOf(oldNoDetail)], ["goods", "main", "other"], "古い形：topicLabels だけでも分けられる・detail が無くても壊れない（その他）");

  // ---- 2. 合計が同じ・並びを変えない ----
  const feed = sampleFeedLikeProduction();
  const split = splitByReviewCategory(feed.items);
  assertEqual([countByReviewCategory(feed.items), split.main.length + split.other.length + split.goods.length, feed.items.length], [{ main: 7, other: 0, goods: 11 }, 18, 18], "合計が同じ：公開中の索引と同じ内訳の見本で 主要 7・その他 0・グッズ 11（合計 18）");
  assertEqual([sortByReviewCategory(feed.items).map((entry) => entry.key), split.goods.map((entry) => entry.key)], [[...split.main, ...split.other, ...split.goods].map((entry) => entry.key), feed.items.filter((entry) => entry.key.startsWith("news:92")).map((entry) => entry.key)], "並べ替え：主要が先。同じ分け方の中は元の順のまま");
  assertEqual(describeCategoryCounts(feed.items), "主要 7件・その他 0件・グッズ 11件", "件数の言い方：主要が先");

  // ---- 3. 確認待ちの一覧の Issue ----
  feed.items.push(item("check:history-past:x", "check", "年表の見本の日付を過ぎた", { state: "needs-update", source: { label: "アプリ", url: null } }));
  feed.items.push(goods(92100, "見本グッズ 保留の分"));
  feed.items[feed.items.length - 1].queue = "on-hold";
  feed.items.push(news(91010, ["live"], "見本ライブ 開催決定（訂正が必要）", { queue: "needs-fix", changedAt: AT }));
  const list = describeQueueList(feed, { now: NOW });
  const at = (text) => list.indexOf(text);
  const countLine = list.split("\n").find((line) => line.startsWith("数："));
  assertEqual(
    countLine,
    "数：主要（ライブ・新曲・出演など） 8件（未確認 7・訂正が必要 1・保留 0）／その他 1件（未確認 1・訂正が必要 0・保留 0）／グッズ 12件（未確認 11・訂正が必要 0・保留 1）",
    "一覧：最初の「数：」の行で主要を先に、その他・グッズを別の数で（状態ごとの内訳も）"
  );
  assertEqual(list.includes("全体の数：未確認 19・訂正が必要 1・保留 1・確認済み 0・登録済み 0・却下 0"), true, "一覧：全体の6つの状態の数も今まで通り出す（ごまかさない）");
  const mainAt = at("## 主要（ライブ・新曲・出演など）（8件）");
  const otherAt = at("## その他（1件）");
  const resolvedAt = at("## 自動で片づいたもの");
  const goodsAt = at("## グッズ（12件）");
  const detailsAt = at("<details>");
  assertEqual([mainAt > 0, mainAt < otherAt, otherAt < resolvedAt, resolvedAt < goodsAt, goodsAt < detailsAt, list.lastIndexOf("</details>") > list.lastIndexOf("【news:92100】")], [true, true, true, true, true, true], "一覧：主要 → その他 → 自動で片づいたもの → グッズ（最後の節・畳んだ欄の中）の順");
  assertEqual([at("### 訂正が必要（1件）") > mainAt && at("### 訂正が必要（1件）") < at("### 未確認（7件）"), list.includes("#### お知らせ（グッズ）（11件）"), list.includes("### 保留（1件）")], [true, true, true], "一覧：分け方の中は 訂正が必要 → 未確認 → 保留、その下を種類でまとめる");
  const allKeys = feed.items.map((entry) => entry.key);
  assertEqual(allKeys.filter((key) => !list.includes(`【${key}】`)), [], "一覧：グッズも含めて全部の印が本文にある（消さない）");
  assertEqual([(list.match(/<details>/g) ?? []).length, (list.match(/<\/details>/g) ?? []).length], [1, 1], "一覧：畳んだ欄の印は開きと閉じが1つずつ");
  // 印の安定：同じ中身なら同じ印・並び順が変わっても同じ・分け方が変われば変わる
  const keyOf = (text) => /review-list-key:([0-9a-f]+)/.exec(text)?.[1];
  const reversed = { ...feed, items: [...feed.items].reverse() };
  const moved = JSON.parse(JSON.stringify(feed));
  moved.items.find((entry) => entry.key === "news:92001").detail = { topics: ["goods", "live"], topicLabels: ["グッズ", "ライブ・公演"] };
  assertEqual([keyOf(list) === keyOf(describeQueueList(JSON.parse(JSON.stringify(feed)), { now: new Date("2027-03-11T03:00:00Z") })), keyOf(list) === keyOf(describeQueueList(reversed, { now: NOW })), keyOf(list) === keyOf(describeQueueList(moved, { now: NOW }))], [true, true, false], "一覧の印：同じ中身なら日付・並びが違っても同じ（書き直さない）。分け方が変われば変わる（書き直す）");
  // 主要が0件の日：見出しは出して「ありません」。グッズは最後
  const onlyGoods = describeQueueList({ items: [goods(96001), goods(96002)], rejectedKeys: [] }, { now: NOW });
  assertEqual([onlyGoods.includes("## 主要（ライブ・新曲・出演など）（0件）"), onlyGoods.includes("主要の確認待ちはありません。"), onlyGoods.includes("## その他"), onlyGoods.indexOf("主要の確認待ちはありません。") < onlyGoods.indexOf("## グッズ（2件）")], [true, true, false, true], "一覧：主要が0件の日は「ありません」と書く（その他は無ければ出さない）");
  // 長すぎるとき：主要は残り、切れたグッズの畳んだ欄は閉じる
  const huge = { items: [news(97001, ["live"], "見本ライブ"), ...Array.from({ length: 400 }, (_, index) => goods(97100 + index, `見本グッズ ${index} ${"長い題".repeat(30)}`))], rejectedKeys: [] };
  const hugeList = describeQueueList(huge, { now: NOW });
  assertEqual([hugeList.length < 61000, hugeList.includes("【news:97001】"), (hugeList.match(/<details>/g) ?? []).length === (hugeList.match(/<\/details>/g) ?? []).length, hugeList.includes("数：主要（ライブ・新曲・出演など） 1件"), hugeList.includes("グッズ 400件")], [true, true, true, true, true], "一覧：長すぎて途中で切るときも主要は先に残り、数は本当の数、畳んだ欄は閉じる");

  // ---- 3. 毎日の知らせ ----
  const fresh = sampleFeedLikeProduction().items;
  const notice = { newItems: fresh, recheckItems: [], changedItems: [], undecided: fresh, baseline: false };
  const text = describeDailyNotice(notice);
  const leadAt = text.indexOf(GOODS_NOTICE_LEAD(11));
  assertEqual(
    [text.includes("## 確認待ち：新しく見つけたもの 18件（主要 7件・その他 0件・グッズ 11件）"), leadAt > 0, text.indexOf("【news:91004】") < leadAt, text.indexOf("<details>") > leadAt, text.indexOf("【news:92001】") > text.indexOf("<details>"), text.indexOf("【news:92011】") < text.indexOf("</details>")],
    [true, true, true, true, true, true],
    "毎日の知らせ：主要は今まで通り1件ずつ先に、グッズは「グッズのお知らせ 11件（一覧の Issue の最後にあります）」の1行と畳んだ一覧"
  );
  assertEqual([fresh.map((entry) => entry.key).filter((key) => !text.includes(`【${key}】`)), text.includes(`まだ判断していないもの：主要 7件・その他 0件・グッズ 11件（合計 18件）`), text.includes(LIST_ISSUE_TITLE)], [[], true, true], "毎日の知らせ：グッズも全部の印がある（消さない）・合計も出す・一覧の場所を書く");
  // 知らせを出すかどうかは今までと同じ：グッズだけの日も出す・新しいものが無い日は出さない
  const goodsOnly = { newItems: [goods(98001)], recheckItems: [], changedItems: [], undecided: [goods(98001)], baseline: false };
  assertEqual([describeDailyNotice(goodsOnly).includes(GOODS_NOTICE_LEAD(1)), describeDailyNotice({ newItems: [], recheckItems: [], changedItems: [], undecided: fresh, baseline: false })], [true, ""], "毎日の知らせ：出す条件は変えない（グッズだけの日も今まで通り出す・新しいものが無い日は出さない）");
  // 重ねない印：今までと同じ計算（新しいもの n:・再確認 r:・変化 c: の印から）。並び順では変わらない
  const legacyKey = (value) => shortKey([...value.newItems.map((entry) => `n:${entry.key}`), ...value.recheckItems.map((entry) => `r:${entry.key}:${entry.hash}`), ...value.changedItems.map((entry) => `c:${entry.key}:${entry.hash}`)].sort().join("|"));
  const shuffled = { ...notice, newItems: sortByReviewCategory([...fresh].reverse()) };
  assertEqual([noticeKeyOf(notice) === legacyKey(notice), noticeKeyOf(shuffled) === noticeKeyOf(notice), text.includes(`auto-feed-key:${legacyKey(notice)}`)], [true, true, true], "毎日の知らせの印（auto-feed-key）：計算は v462 と同じ・並び順では変わらない");
  // 再確認・内容が変わったもの：主要が先、グッズは畳む
  const recheck = { newItems: [], recheckItems: [goods(98101), news(98102, ["role"], "見本 出演決定")], changedItems: [goods(98103)], undecided: [], baseline: false };
  const recheckText = describeDailyNotice(recheck);
  assertEqual([recheckText.indexOf("【news:98102】") < recheckText.indexOf("【news:98101】"), (recheckText.match(/<details>/g) ?? []).length, recheckText.includes("【news:98103】")], [true, 2, true], "毎日の知らせ：再確認・内容が変わったものも主要が先、グッズは畳む（全部の印がある）");
  // 前の記録が読めない日：件数だけ（内訳も）
  const baselineText = describeDailyNotice({ newItems: [], recheckItems: [], changedItems: [], undecided: fresh, baseline: true });
  assertEqual([baselineText.includes("前の記録が読めなかったので、今回は件数だけ"), baselineText.includes("主要 7件・その他 0件・グッズ 11件")], [true, true], "毎日の知らせ：前の記録が読めない日は件数だけ（主要が先の内訳つき）");
  // MV の題は書かない（分け方を足しても今まで通り）
  const mvItem = item("mv:abcdefghijk", "mv", "ひみつの題", { state: "published", detail: { videoId: "abcdefghijk" }, source: { label: "YouTube", url: "https://www.youtube.com/watch?v=abcdefghijk" } });
  assertEqual([describeDailyNotice({ newItems: [mvItem, goods(98201)], recheckItems: [], changedItems: [], undecided: [mvItem] }).includes("ひみつの題"), describeQueueList({ items: [mvItem], rejectedKeys: [] }).includes("ひみつの題")], [false, false], "Issue：MV は YouTube の題を書かない（分けた後も）");

  // ---- 3. 実行の記録の Summary ----
  const summaryText = describeAutoFeedSummary({ data: { sources: {} }, report: { undecided: [...fresh].reverse(), newItems: [] } });
  assertEqual([summaryText.includes("判断待ち 18件（主要 7件・その他 0件・グッズ 11件。新しく見つけたもの 0件）"), summaryText.indexOf("【news:91003】") < summaryText.indexOf("【news:92011】")], [true, true], "実行の記録の Summary：判断待ちの内訳（主要が先）と、主要を先に並べた一覧");

  // ---- 手順・置き場所 ----
  const [findScript, sw, tests] = await Promise.all(["./scripts/candidates/find-candidates.mjs", "./sw.js", "./tests.html"].map(readText));
  assertEqual([findScript.includes("describeCategoryCounts(notice.undecided)"), sw.includes('"./js/reviewCategory.js"'), tests.includes("./tests/reviewCategoryV463.test.js")], [true, true, true], "置き場所：手順の記録にも内訳・Service Worker の一覧・テストの一覧に登録");
  const core = (await readText("./js/reviewCategory.js")).replace(/\/\/.*$/gm, "");
  assertEqual([/fetch\(|localStorage|indexedDB|document\.|import /.test(core), /\?\?=|\.at\(|\(\?<[=!]/.test(core)], [false, false], "分け方のファイル：外へアクセスしない・何も保存しない・ほかを読み込まない純粋な関数。起動のときに読むので古い Safari で動かない書き方を使わない");
}

export async function runReviewCategoryV463PanelTests() {
  const { buildAutoUpdateStatusContent, summarizeAutoUpdateStatus, badgeTextOf, initAutoUpdateStatusPanel } = await import("../js/autoUpdateStatusPanel.js");
  const { snapshotFromAutoFeed } = await import("../js/autoFeedData.js");
  const feed = sampleFeedLikeProduction();
  feed.items.push(item("release:7001", "release", "見本の作品（確認済み）", { queue: "verified", review: "verified" }));
  feed.items.push(goods(92200, "見本グッズ（確認済み）"));
  feed.items[feed.items.length - 1].queue = "verified";
  const summary = summarizeAutoUpdateStatus(snapshotFromAutoFeed(feed, { now: NOW }), { now: NOW });
  assertEqual([summary.pendingByCategory, summary.counts.unreviewed, badgeTextOf(summary)], [{ main: 7, other: 0, goods: 11 }, 18, "未確認 主要 7件／全 18件"], "管理者の画面：判断待ちの分け方ごとの数（主要 7・グッズ 11）と札（主要を先に、全体の数も）");
  const content = buildAutoUpdateStatusContent(summary, { now: () => NOW });
  const blocks = [...content.querySelectorAll(".auto-status-category")].map((node) => [node.dataset.category, node.tagName, node.tagName === "DETAILS" ? node.open : null]);
  assertEqual(blocks, [["main", "SECTION", null], ["goods", "DETAILS", false]], "管理者の画面：主要（開いて並べる）→ グッズ（閉じた欄）。その他は0件なので出さない");
  assertEqual([content.querySelector(".auto-status-split").textContent, content.querySelector(".auto-status-counts").textContent], ["判断待ち：主要 7件・その他 0件・グッズ 11件", "全体：未確認 18・訂正が必要 0・保留 0・確認済み 2・登録済み 0・却下 0"], "管理者の画面：判断待ちは主要が先、全体の6つの状態の数も今まで通り");
  const rowKeys = [...content.querySelectorAll("[data-feed-key]")].map((node) => node.dataset.feedKey);
  assertEqual([rowKeys.length, feed.items.filter((entry) => !rowKeys.includes(entry.key)).map((entry) => entry.key)], [feed.items.length, []], "管理者の画面：グッズも含めて全部の行がある（消さない）");
  const firstGoods = rowKeys.indexOf("news:92001");
  assertEqual([rowKeys.slice(0, 7).every((key) => !key.startsWith("news:92")), firstGoods > rowKeys.indexOf("news:91004"), content.querySelector('[data-category="goods"] [data-feed-key="news:92011"]') !== null], [true, true, true], "管理者の画面：主要の行が先、グッズの行は畳んだ欄の中");
  const verified = content.querySelector('.auto-status-group[data-queue="verified"]');
  assertEqual([verified?.open, [...(verified?.querySelectorAll("[data-feed-key]") ?? [])].map((node) => node.dataset.feedKey)], [false, ["release:7001", "news:92200"]], "管理者の画面：確認済みは今まで通り閉じた欄（中は主要が先）");
  // 古い形（v437：queue・topics が無い。topicLabels だけ）でも分けられる
  const old = sampleFeedLikeProduction();
  old.items.forEach((entry) => {
    delete entry.queue;
    if (entry.detail?.topics) delete entry.detail.topics;
  });
  delete old.health;
  delete old.resolved;
  const oldSummary = summarizeAutoUpdateStatus(snapshotFromAutoFeed(old, { now: NOW }), { now: NOW });
  const oldContent = buildAutoUpdateStatusContent(oldSummary, { now: () => NOW });
  assertEqual([oldSummary.pendingByCategory, oldContent.querySelectorAll("[data-feed-key]").length, oldContent.querySelector('[data-category="goods"]')?.open], [{ main: 7, other: 0, goods: 11 }, 18, false], "管理者の画面：古い形の索引（queue・topics なし）でも同じに分けて出す");
  // 主要が0件の日：主要の欄に「ありません」
  const goodsOnly = buildAutoUpdateStatusContent(summarizeAutoUpdateStatus(snapshotFromAutoFeed({ ...feed, items: [goods(99001)] }, { now: NOW }), { now: NOW }), { now: () => NOW });
  assertEqual([goodsOnly.querySelector('[data-category="main"] .auto-status-category-empty')?.textContent, Boolean(goodsOnly.querySelector('[data-category="goods"]'))], ["主要の確認待ちはありません", true], "管理者の画面：主要が0件の日も主要の欄を出して「ありません」");
  // 札（欄の初期化から）
  const container = document.createElement("details");
  const snap = snapshotFromAutoFeed(feed, { now: NOW });
  initAutoUpdateStatusPanel({ container, feed: { getSnapshot: () => snap, load: async () => snap }, now: () => NOW });
  assertEqual(container.querySelector(".auto-status-badge").textContent, "未確認 主要 7件／全 18件", "欄の札：主要を先に・全体の数も");
  // 見た目：押せる所は 44px 以上（CSS の決まり）
  const css = await readText("./css/appUpdates.css");
  // その選び方（selector）がそのまま書かれている決まり（{ } の中）を全部見る（いくつかの選び方をまとめた決まりも含む）
  const rulesOf = (selector) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((match) => match[1].split(",").map((part) => part.trim()).includes(selector)).map((match) => match[2]);
  const targets = [".auto-status-summary", ".auto-status-choice-select", ".auto-status-group-summary", ".auto-status-copy", ".auto-status-category-summary", ".auto-status-source", ".auto-status-decisions-link"];
  assertEqual(targets.map((selector) => rulesOf(selector).some((body) => body.includes("min-height: 44px"))), targets.map(() => true), "見た目：管理者の画面の押せる所は 44px 以上（v462 までは 40px）");
}
