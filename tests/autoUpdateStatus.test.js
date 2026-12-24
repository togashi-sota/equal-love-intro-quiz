// 自動更新の状況・確認待ちの一覧（管理者向け。js/autoUpdateStatusPanel.js）と、索引の確認待ちの状態（queue）の読み方のテスト（2026-12-05 v438 新設）。
// 見本の索引は自分で作ったもの（形は本番の v437・v438 と同じ。本物の公式サイト・YouTube のデータは使わない）
import { QUEUE_LABELS, QUEUE_STATE, deriveQueueState, interpretAutoFeed, validateAutoFeed } from "../js/autoFeedCore.js";
import { AUTO_FEED_STATE, getAutoFeedItems, getRecentAutoItems, listLiveChoices, snapshotFromAutoFeed } from "../js/autoFeedData.js";
import { AUTO_STATUS_TITLE, DECISION_CHOICES, buildAutoUpdateStatusContent, decisionLineFor, formatJapanTime, initAutoUpdateStatusPanel, summarizeAutoUpdateStatus } from "../js/autoUpdateStatusPanel.js";
import { buildAutoLiveSection, buildAutoMvSection, matchesSoloRecord, officialChannelVideosOf, soloLiveRecordsFrom } from "../js/autoLiveMv.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const NOW = new Date("2027-03-10T03:00:00.000Z"); // 日本時間 12:00
const source = (label, lastSuccessAt, extra = {}) => ({ label, ok: true, lastSuccessAt, lastAttemptAt: lastSuccessAt, consecutiveFailures: 0, error: null, ...extra });
const item = (key, kind, title, extra = {}) => ({ key, kind, title, date: "2027-03-08", state: "announced", review: kind === "news" || kind === "check" ? "pending" : "auto", memberIds: [], songIds: [], detail: {}, source: { label: "＝LOVE 公式サイト NEWS", url: `https://equal-love.jp/news/detail/${key.replace(/\D/g, "") || 1}` }, fetchedAt: "2027-03-09T18:30:00.000Z", todo: "確かめる", links: [], firstSeenAt: "2027-03-09T18:30:00.000Z", lastSeenAt: "2027-03-09T18:30:00.000Z", ...extra });

// v437 の形（queue・health が無い。判断は decision と review にだけある）
function v437Feed({ generatedAt = "2027-03-09T18:31:00.000Z", sources } = {}) {
  return {
    schema: 1,
    note: "見本",
    generatedAt,
    generatedOn: "2027-03-10",
    sources: sources ?? {
      news: source("公式サイトの NEWS", "2027-03-09T18:30:00.000Z"),
      discography: source("公式サイトの DISCOGRAPHY", "2027-03-09T18:30:00.000Z"),
      calendar: source("公式サイトの SCHEDULE", "2027-03-09T18:30:00.000Z"),
      youtube: source("公式 YouTube", "2027-03-09T18:29:00.000Z"),
    },
    items: [
      item("news:90001", "news", "生写真セット 発売"),
      item("news:90002", "news", "アンバサダー就任", { review: "on-hold", decision: { state: "on-hold", decidedOn: "2027-03-09" } }),
      item("release:7001", "release", "22nd Single", { review: "verified", decision: { state: "verified", decidedOn: "2027-03-09" } }),
      item("mv:abcdefghijk", "mv", "ひみつの題（YouTube）", { date: "2027-03-05", state: "published", detail: { videoId: "abcdefghijk" }, source: { label: "＝LOVE 公式 YouTube", url: "https://www.youtube.com/watch?v=abcdefghijk" }, expiresAt: "2027-04-01T00:00:00.000Z" }),
      item("check:activity-started:act-a", "check", "「番組」の開始日を過ぎた", { date: "2027-03-01", state: "needs-update", source: { label: "アプリの個人活動", url: null } }),
    ],
    hiddenKeys: ["live:1a2b3c4d"],
    rejectedKeys: ["live:1a2b3c4d"],
    ledger: [{ key: "news:90001", firstSeenAt: "2027-03-09T18:30:00.000Z", lastSeenAt: "2027-03-09T18:30:00.000Z" }],
  };
}

export async function runAutoUpdateStatusTests() {
  // ---- 確認待ちの状態（queue）：v437 の形からも言い直せる ----
  assertEqual(
    [deriveQueueState({ review: "pending" }), deriveQueueState({ review: "auto" }), deriveQueueState({ decision: { state: "on-hold" } }), deriveQueueState({ review: "registered" }), deriveQueueState({ queue: "needs-fix", review: "verified" }), deriveQueueState({ queue: "rejected" })],
    ["unreviewed", "unreviewed", "on-hold", "registered", "needs-fix", "unreviewed"],
    "確認待ちの状態：queue があればそれ。無ければ判断から（判断なし＝未確認）。却下は items に入らない値なので使わない"
  );
  assertEqual(Object.keys(QUEUE_LABELS), ["unreviewed", "needs-fix", "on-hold", "verified", "registered", "rejected"], "確認待ちの状態：未確認・訂正が必要・保留・確認済み・登録済み・却下の6つ");
  const feed = v437Feed();
  assertEqual(validateAutoFeed(feed, { now: NOW }).ok, true, "形の検査：v437 の形（queue・health なし）はそのまま通る");
  const withQueue = JSON.parse(JSON.stringify(feed));
  withQueue.items[0].queue = "needs-fix";
  withQueue.health = { ok: false, alerts: ["公式サイトの NEWS：3 回続けて取得できていない"] };
  withQueue.resolved = [{ key: "news:80000", how: "registered-auto", at: "2027-03-09T18:31:00.000Z" }];
  assertEqual(validateAutoFeed(withQueue, { now: NOW }).ok, true, "形の検査：v438 の形（queue・health・resolved）も通る");
  const badQueue = JSON.parse(JSON.stringify(feed));
  badQueue.items[0].queue = "rejected";
  assertEqual(validateAutoFeed(badQueue, { now: NOW }).ok, false, "形の検査：却下（rejected）・知らない queue の項目は items に入れない");
  const interpreted = interpretAutoFeed(withQueue, { now: NOW });
  assertEqual([interpreted.health.alerts.length, interpreted.rejectedKeys, interpreted.resolved[0].how], [1, ["live:1a2b3c4d"], "registered-auto"], "アプリの読み込み：状況（health）・却下の印・自動で片づいたもの（resolved）を渡す");
  assertEqual([interpretAutoFeed(feed, { now: NOW }).health, interpretAutoFeed({ schema: 9 }, { now: NOW }).rejectedKeys], [null, []], "アプリの読み込み：v437 の形・壊れた索引でも空で返す（画面を壊さない）");

  // ---- 要約：v437 の形 ----
  const snap = snapshotFromAutoFeed(feed, { now: NOW });
  const summary = summarizeAutoUpdateStatus(snap, { now: NOW });
  assertEqual(
    [summary.available, summary.counts.unreviewed, summary.counts["on-hold"], summary.counts.verified, summary.counts.registered, summary.counts.rejected, summary.alerts],
    [true, 3, 1, 1, 0, 1, []],
    "要約（v437 の形）：未確認3（お知らせ・MV・点検）・保留1・確認済み1・却下1。止まっている情報源なし"
  );
  assertEqual(summary.groups.unreviewed.map((entry) => entry.key)[0], "news:90001", "要約：同じ状態の中は新しい日付から");
  // 情報源が止まっている・索引が古い（v437 の形でも、この画面で気づける）
  const staleSnap = snapshotFromAutoFeed(v437Feed({ generatedAt: "2027-03-07T18:31:00.000Z", sources: { news: source("公式サイトの NEWS", "2027-03-05T00:00:00.000Z", { ok: false, consecutiveFailures: 4, error: "HTTP 503" }), youtube: source("公式 YouTube", "2027-03-09T18:29:00.000Z") } }), { now: NOW });
  const staleSummary = summarizeAutoUpdateStatus(staleSnap, { now: NOW });
  assertEqual([staleSummary.alerts.some((alert) => alert.includes("時間止まっています")), staleSummary.alerts.some((alert) => alert.includes("公式サイトの NEWS：4回続けて失敗（HTTP 503）")), staleSummary.sources.find((entry) => entry.name === "news").stopped, staleSummary.sources.find((entry) => entry.name === "youtube").stopped], [true, true, true, false], "要約：2日以上更新が無い・情報源が続けて失敗 → 知らせる（ほかの情報源は止まっていない）");
  // v438 の形：毎日の手順が書いた知らせを使い、queue のとおりに分ける
  const v438Summary = summarizeAutoUpdateStatus(snapshotFromAutoFeed(withQueue, { now: NOW }), { now: NOW });
  assertEqual([v438Summary.alerts, v438Summary.counts["needs-fix"], v438Summary.counts.unreviewed, v438Summary.resolved.length], [["公式サイトの NEWS：3 回続けて取得できていない"], 1, 2, 1], "要約（v438 の形）：毎日の手順の知らせ・訂正が必要・自動で片づいたもの");
  assertEqual(summarizeAutoUpdateStatus({ state: AUTO_FEED_STATE.MISSING, items: [] }, { now: NOW }).available, false, "要約：索引が無いときは「未取得」（画面は壊さない）");
  const resolvedBox = buildAutoUpdateStatusContent(v438Summary, { now: () => NOW }).querySelector('[data-queue="resolved"]');
  assertEqual([Boolean(resolvedBox), resolvedBox?.open, resolvedBox?.textContent.includes("news:80000 図鑑に登録された")], [true, false, true], "画面：自動で片づいたもの（閉じた欄・理由つき）");

  // ---- 画面（DOM） ----
  const content = buildAutoUpdateStatusContent(summary, { now: () => NOW });
  assertEqual(
    [content.querySelector(".auto-status-last").textContent.includes(formatJapanTime(feed.generatedAt)), content.querySelectorAll(".auto-status-source-row").length, content.querySelector(".auto-status-ok")?.textContent, content.querySelector(".auto-status-counts").textContent.startsWith("全体：未確認 3・訂正が必要 0・保留 1・確認済み 1・登録済み 0・却下 1")],
    [true, 4, "止まっている情報源はありません", true],
    "画面：最後の自動更新の時刻・情報源ごと・問題なしの一言・6つの状態の数（【v463 queue11】上に分け方ごとの判断待ちの行が増えたので「全体：」を付けた）"
  );
  assertEqual(formatJapanTime("2027-03-09T18:31:00.000Z"), "3月10日 03:31", "画面：時刻は日本時間");
  // 【v463 queue11】判断の要る状態（未確認・訂正が必要・保留）は分け方（主要 → その他 → グッズ）ごとの欄の中に入った。
  //   見本：MV・点検＝主要、話題の無いお知らせ 2件＝その他（未確認1・保留1）、作品＝確認済み
  const groups = [...content.querySelectorAll(".auto-status-group")].map((group) => [group.dataset.category ?? null, group.dataset.queue, group.open]);
  assertEqual(groups, [["main", "unreviewed", true], ["other", "unreviewed", true], ["other", "on-hold", false], [null, "verified", false]], "画面：未確認（と訂正が必要）は開いて並べ、保留・確認済みは閉じた欄（主要の欄が先）");
  assertEqual([content.textContent.includes("ひみつの題"), content.textContent.includes("abcdefghijk")], [true, true], "画面：アプリの中では MV の題も出す（索引の期限の間だけ。Issue・記録には書かない）・印も出す");
  assertEqual([...content.querySelectorAll('[data-queue="unreviewed"] .auto-status-subgroup')].map((node) => node.textContent), ["MV（1件）", "図鑑の更新漏れの点検（1件）", "お知らせ（その他）（1件）"], "画面：同じ状態の中を種類でまとめる（【v463 queue11】主要〈MV・点検〉の欄が先、その他のお知らせが後）");
  const select = content.querySelector(".auto-status-choice-select");
  assertEqual([...select.options].map((option) => option.value), [...DECISION_CHOICES], "画面：コピーする判断は 登録済み・確認済み・保留・却下・訂正が必要 から選ぶ");
  assertEqual(decisionLineFor("news:90001", "verified", NOW), '{ "key": "news:90001", "state": "verified", "decidedOn": "2027-03-10" },', "判断の1行：decisions.json にそのまま貼れる形（日付は日本時間の今日）");
  select.value = "on-hold";
  content.querySelector('[data-feed-key="news:90001"] .auto-status-copy').click();
  const copied = content.querySelector(".auto-status-copied");
  for (let wait = 0; wait < 30 && copied.hidden; wait += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  assertEqual([copied.hidden, copied.textContent.includes('"key": "news:90001", "state": "on-hold"')], [false, true], "画面：［判断の行をコピー］で選んだ判断の1行を出す（コピーできない端末でも文字で見せる）");
  const links = [...content.querySelectorAll("a")].map((link) => [link.className, link.target, link.rel]);
  assertEqual(links.every(([, target, rel]) => target === "_blank" && rel.includes("noopener")), true, "画面：出典・GitHub へのリンクは新しいタブ（noopener）");
  assertEqual(content.querySelector('[data-feed-key="check:activity-started:act-a"] .auto-status-source'), null, "画面：出典の無い点検にはリンクを出さない");
  const empty = buildAutoUpdateStatusContent(summarizeAutoUpdateStatus({ state: AUTO_FEED_STATE.MISSING }, { now: NOW }));
  assertEqual(empty.textContent.includes("まだありません"), true, "画面：索引が無いときはそう書く");

  // 欄の初期化：入口を押すたびに作り直す・読み込み前は読みに行く
  const container = document.createElement("details");
  const openButton = document.createElement("button");
  let current = { state: AUTO_FEED_STATE.IDLE, items: [] };
  let loads = 0;
  const panel = initAutoUpdateStatusPanel({ container, openButton, feed: { getSnapshot: () => current, load: async () => { loads += 1; current = snap; return snap; } }, now: () => NOW });
  assertEqual([container.querySelector(".auto-status-heading").textContent, container.querySelector(".auto-status-badge").textContent], [AUTO_STATUS_TITLE, "未取得"], "欄：最初は見出しと「未取得」");
  openButton.click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assertEqual([loads, container.querySelector(".auto-status-badge").textContent, Boolean(container.querySelector(".auto-status-counts"))], [1, "未確認 主要 2件／全 3件", true], "欄：管理画面を開くと索引を読み、件数の札を出す（【v463 queue11】主要を先に・全体の数も）");
  current = staleSnap;
  panel.render();
  assertEqual([container.querySelector(".auto-status-badge").textContent.startsWith("注意"), container.querySelector(".auto-status-badge").classList.contains("is-alert")], [true, true], "欄：止まっている情報源があれば札は「注意」");

  // ---- 判断まで残している項目（v438 の索引の retained）は、利用者向けの欄に出さない ----
  const retainedFeed = JSON.parse(JSON.stringify(feed));
  retainedFeed.items.push(
    item("live:2b3c4d5e", "live", "＝LOVE 消えたワンマンライブ", { date: "2027-03-20", dates: ["2027-03-20"], endDate: "2027-03-20", state: "upcoming", review: "auto", firstSeenAt: "2027-03-09T18:30:00.000Z", detail: { venues: [] }, source: { label: "＝LOVE 公式サイト SCHEDULE", url: "https://equal-love.jp/schedule/detail/1" }, retained: { reason: "missing-from-source", since: "2027-03-09T18:31:00.000Z" } }),
    item("live:3c4d5e6f", "live", "＝LOVE 昔のワンマンライブ", { date: "2026-12-01", dates: ["2026-12-01"], endDate: "2026-12-01", state: "past-unconfirmed", review: "auto", detail: { venues: [] }, source: { label: "＝LOVE 公式サイト SCHEDULE", url: "https://equal-love.jp/schedule/detail/2" }, retained: { reason: "aged-out", since: "2027-03-09T18:31:00.000Z" } })
  );
  const retainedSnap = snapshotFromAutoFeed(retainedFeed, { now: NOW });
  const recentKeys = getRecentAutoItems({ now: NOW }, retainedSnap).map((entry) => entry.key);
  const choices = listLiveChoices({ now: NOW, liveEvents: [], feedSnapshot: retainedSnap }).map((choice) => choice.title);
  assertEqual(
    [recentKeys.includes("live:2b3c4d5e"), choices.includes("＝LOVE 消えたワンマンライブ"), choices.includes("＝LOVE 昔のワンマンライブ"), getAutoFeedItems({ kind: "live" }, retainedSnap).map((entry) => entry.key), getAutoFeedItems({ kind: "live", includeVanished: true }, retainedSnap).length, summarizeAutoUpdateStatus(retainedSnap, { now: NOW }).counts.unreviewed],
    [false, false, true, ["live:3c4d5e6f"], 2, 5],
    "判断まで残している項目：公式で見当たらなくなった公演は最近追加・公演の選択・質問AI には出さない（古くなっただけの公演は選べる）。管理者の一覧には全部出す"
  );

  // ---- 個人の活動に登録済みのソロ公演（例：諸橋沙夏 2nd Solo concert）は「ライブ履歴に無い公演」として出し続けない ----
  const solo = soloLiveRecordsFrom([{ id: "x-solo", status: "single", title: "2nd Solo concert ～ Serenade For You ～", startDate: "2027-03-05", endDate: "2027-03-05" }, { id: "x-reg", status: "ongoing", title: "レギュラー番組の題", startDate: "2027-03-05" }]);
  const soloTitle = "＝LOVE 見本 2nd Solo concert ～ Serenade For You ～埼玉県・見本ホール";
  assertEqual([solo.length, matchesSoloRecord(soloTitle, ["2027-03-05"], solo), matchesSoloRecord(soloTitle, ["2027-03-06"], solo), matchesSoloRecord("＝LOVE ワンマンライブ", ["2027-03-05"], solo)], [1, true, false, false], "ソロ公演：個人の活動（1回きり）と同じ日・同じ公演名なら登録済みとみなす（日付・題が違えばみなさない）");
  const soloSection = buildAutoLiveSection({ state: "ready", fetchedAt: "2027-03-09T18:31:00.000Z", events: [{ id: "e1", sourceId: 1, dates: ["2027-03-05"], title: soloTitle, category: "live", status: "scheduled", url: "https://equal-love.jp/schedule/detail/1" }, { id: "e2", sourceId: 2, dates: ["2027-03-06"], title: "＝LOVE 春のワンマンライブ", category: "live", status: "scheduled", url: "https://equal-love.jp/schedule/detail/2" }] }, [], "2027-03-10", solo);
  assertEqual([...(soloSection?.querySelectorAll(".auto-feed-title") ?? [])].map((node) => node.textContent), ["＝LOVE 春のワンマンライブ"], "ライブ履歴の自動の欄：個人の活動に登録済みのソロ公演は出さない");
  const pastFeed = JSON.parse(JSON.stringify(feed));
  pastFeed.items.push(item("live:4d5e6f70", "live", "＝LOVE 過ぎたワンマンライブ", { date: "2027-03-01", dates: ["2027-03-01"], endDate: "2027-03-01", state: "past-unconfirmed", review: "auto", detail: { venues: [] }, source: { label: "＝LOVE 公式サイト SCHEDULE", url: "https://equal-love.jp/schedule/detail/3" } }));
  const pastSnap = snapshotFromAutoFeed(pastFeed, { now: NOW });
  assertEqual([getRecentAutoItems({ now: NOW }, pastSnap).some((entry) => entry.key === "live:4d5e6f70"), listLiveChoices({ now: NOW, liveEvents: [], feedSnapshot: pastSnap }).some((choice) => choice.title === "＝LOVE 過ぎたワンマンライブ")], [false, true], "最近追加：開催日を過ぎた公演（記録の確認待ち）は「新しい情報」に出さない（フォトスタジオの公演には選べる）");

  // ---- ＝LOVE 公式チャンネル（@equallove_）の新しい動画からも MV を見つける（v438 の YouTube のデータの officialChannel。無ければ今までどおり） ----
  const officialData = { officialChannel: { channelId: "UCv7VutirxDn3RWIJXI68n_A", fetchedAt: new Date(Date.now() - 864e5).toISOString(), videos: [{ id: "newOfficia1", title: "＝LOVE『見本の新曲』MV", publishedAt: "2027-03-08" }, { id: "teaserOffic", title: "＝LOVE『見本の新曲』MV Teaser", publishedAt: "2027-03-07" }, { id: "bad", title: "壊れた", publishedAt: "x" }] } };
  assertEqual(officialChannelVideosOf(officialData).map((video) => video.id), ["newOfficia1", "teaserOffic"], "公式チャンネルの動画：ID・題・公開日の形が正しいものだけ読む");
  const mvSection = buildAutoMvSection({ state: "ready", videos: [], data: officialData }, [], []);
  assertEqual([...(mvSection?.querySelectorAll("[data-video-id], .auto-feed-title") ?? [])].map((node) => node.textContent).filter(Boolean).some((text) => text.includes("見本の新曲")) && !mvSection.textContent.includes("Teaser"), true, "MV 図鑑の自動の欄：＝LOVE 公式チャンネルの新しい MV も出す（ティザーは出さない）");
  assertEqual([buildAutoMvSection({ state: "ready", videos: [], data: {} }, [], []), officialChannelVideosOf(null)], [null, []], "公式チャンネルのデータが無い（v437 の形）ときは今までどおり");
  assertEqual(officialChannelVideosOf({ officialChannel: { ...officialData.officialChannel, fetchedAt: new Date(Date.now() - 31 * 864e5).toISOString() } }).length, 0, "公式チャンネルの動画：取得から30日を過ぎたものは使わない（YouTube の決まり）");

  // ---- 置き場所：バックアップ管理（管理者用）の画面の中だけ・起動のときに用意 ----
  const [html, main, sw, css] = await Promise.all(["./index.html", "./js/main.js", "./sw.js", "./css/appUpdates.css"].map(fetchText));
  const adminStart = html.indexOf('<section id="admin-backup-screen"');
  const adminEnd = html.indexOf("</section>", adminStart);
  const at = html.indexOf('id="admin-auto-update-section"');
  assertEqual([adminStart > 0 && at > adminStart && at < adminEnd, (html.match(/id="admin-auto-update-section"/g) ?? []).length], [true, 1], "置き場所：管理者用のバックアップ管理の画面の中に1つだけ（一般の利用者には出ない）");
  assertEqual([main.includes('initAutoUpdateStatusPanel({ container: document.getElementById("admin-auto-update-section"), openButton: adminBackupLinkButtonElement })'), sw.includes('"./js/autoUpdateStatusPanel.js"'), css.includes(".admin-auto-update-section")], [true, true, true], "起動のときに用意・Service Worker の一覧・見た目");
  const panelSource = await fetchText("./js/autoUpdateStatusPanel.js");
  assertEqual([/firebase|backupAdmin|fetch\(/i.test(panelSource.replace(/\/\/.*$/gm, "")), panelSource.includes("innerHTML")], [false, false], "安全：この欄は Firebase・ネットに触れない（索引は autoFeedData が読む）。外の文字は textContent で入れる");
}
