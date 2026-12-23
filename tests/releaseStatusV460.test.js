// 【2026-12-23 v460 auto9】日付で変わる表示（js/releaseStatus.js）と、ライブ映像の詳細の不具合の回帰テスト。
// 本人のスクショ（2026-12-23）：STADIUM LIVE「Beyond "KYUN"♡」の映像で
//   ①発売日の当日・後に「2026年12月23日発売（発売済みかはデータ未更新）」と出ていた
//   ②詳細の「形態別の違い・収録について」に「公式の収録内容（公式 NEWS 12483）」が2行出ていた（DAY1・DAY2 の注記を両方並べていた）
// 決まり：日付の前は「予定」、当日は「本日〜」、後は日付だけ（「発売済み」「開催済み」とは言わない）。延期・中止はデータにあるときだけ。
import {
  todayInJapan,
  parseStatusDate,
  formatStatusRange,
  describeDateStatus,
  describeVideoReleaseStatus,
  describeLiveEventStatus,
  describeLiveVideoStatus,
  describeStatusForQa,
  DATE_PHASE,
} from "../js/releaseStatus.js";
import { describeVideoRelease } from "../js/liveSetlistStats.js";
import { buildVideoCard, collectVideoDetailNotes } from "../js/setlistView.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { HISTORY_EVENTS } from "../js/data/historyEvents.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { describeLiveStatus, describeLiveVideo } from "../js/appSearchIndex.js";
import { formatMagazineDate } from "../js/magazinesSection.js";
import { formatCommercialDate } from "../js/commercialsSection.js";
import { buildFreshnessChecks } from "../js/autoFeedCore.js";
import { assertEqual } from "./test-utils.js";

const STADIUM_ID = "video-stadium-beyond-kyun";
const NOTE_12483 = "公式の収録内容（公式 NEWS 12483）";
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

function runJstBoundaryTests() {
  console.log("--- 日付の状態：日本時間の境目 ---");
  // 日本時間 2026-12-22 23:59:59 ＝ UTC 14:59:59。00:00 ＝ UTC 15:00
  assertEqual(todayInJapan(new Date("2026-12-22T14:59:59Z")), "2026-12-22", "A: 日本時間 23:59:59 はまだ前の日");
  assertEqual(todayInJapan(new Date("2026-12-22T15:00:00Z")), "2026-12-23", "A: 日本時間 00:00 で日付が変わる（UTC では前の日の 15時）");
  assertEqual(todayInJapan(new Date("2026-12-23T14:59:59Z")), "2026-12-23", "A: 日本時間 12/23 23:59:59 は当日");
  assertEqual(todayInJapan(new Date("2026-12-31T15:00:00Z")), "2027-01-01", "A: 年をまたぐ境目（日本時間の元日 0時）");
  const video = { releaseDate: "2026-12-23", status: "upcoming" };
  const at = (iso) => describeVideoReleaseStatus(video, todayInJapan(new Date(iso))).text;
  assertEqual(
    [at("2026-12-22T14:59:59Z"), at("2026-12-22T15:00:00Z"), at("2026-12-23T14:59:59Z"), at("2026-12-23T15:00:00Z")],
    ["2026年12月23日発売予定", "本日発売（2026年12月23日）", "本日発売（2026年12月23日）", "2026年12月23日発売"],
    "A: 発売日の前日 23:59 は「発売予定」、当日 0:00〜23:59 は「本日発売」、翌日 0:00 から日付だけ"
  );
}

function runPhaseTests() {
  console.log("--- 日付の状態：前・当日・後・延期・中止・日付なし ---");
  const release = (today) => describeDateStatus({ date: "2026-12-23", kind: "release" }, today);
  assertEqual([release("2026-12-22").phase, release("2026-12-23").phase, release("2026-12-24").phase], [DATE_PHASE.UPCOMING, DATE_PHASE.TODAY, DATE_PHASE.PAST], "B: 前・当日・後の3つ");
  assertEqual([release("2026-12-22").label, release("2026-12-23").label, release("2026-12-24").label], ["発売予定", "本日発売", ""], "B: 札は「発売予定」「本日発売」、後は札なし");
  assertEqual(["発売済み", "販売中", "データ未更新"].some((word) => release("2030-01-01").text.includes(word) || release("2030-01-01").sentence.includes(word)), false, "B: 日付を過ぎても「発売済み」「販売中」と言い切らない");
  // 種類ごとの言葉
  assertEqual(
    ["event", "publish", "broadcast", "stream", "start"].map((kind) => describeDateStatus({ date: "2027-01-19", kind }, "2027-01-19").label),
    ["本日開催", "本日公開", "本日放送", "本日配信", "本日開始"],
    "B: 開催・公開・放送・配信・開始も同じ考え方"
  );
  // 複数日の催し（初日・途中・最終日・後）
  const tour = (today) => describeDateStatus({ date: "2027-03-01", endDate: "2027-03-03", kind: "event" }, today);
  assertEqual(
    [tour("2027-02-28").label, tour("2027-03-01").label, tour("2027-03-02").label, tour("2027-03-03").label, tour("2027-03-04").text],
    ["開催予定", "本日開催", "開催期間中", "本日開催", "2027年3月1日〜3日開催"],
    "B: 複数日の催し：初日・最終日は「本日開催」、途中は「開催期間中」、後は期間だけ"
  );
  assertEqual(formatStatusRange("2026-12-31", "2027-01-01"), "2026年12月31日〜2027年1月1日", "B: 年をまたぐ期間の書き方");
  // 月までの日付
  const month = (today) => describeDateStatus({ date: "2027-02", kind: "release" }, today);
  assertEqual([month("2027-01-31").text, month("2027-02-15").text, month("2027-03-01").text], ["2027年2月発売予定", "2027年2月発売予定（日にちは未登録）", "2027年2月発売"], "B: 月までの日付は、その月のあいだ「予定」のまま（どの日か分からない）");
  // 日付が無い・読めない
  assertEqual([describeDateStatus({ date: null }, "2026-12-23").phase, describeDateStatus({ date: "未定" }, "2026-12-23").text, parseStatusDate("2026/12/23")], [DATE_PHASE.UNKNOWN, "発売日は未登録", null], "C: 日付が無い・読めないときは日付を作らない");
  // 延期・中止（日付より先に見る）
  const postponed = describeDateStatus({ date: "2026-12-23", kind: "event", status: "postponed", announcement: { text: "公式 NEWS 99999（見本）", url: "https://example.invalid/99999" }, newDate: "2027-02-01" }, "2026-12-24");
  assertEqual([postponed.phase, postponed.label, postponed.text, postponed.announcement.url], [DATE_PHASE.POSTPONED, "開催延期", "2026年12月23日の開催は延期（新しい日付：2027年2月1日）（公式の発表：公式 NEWS 99999（見本））", "https://example.invalid/99999"], "D: 延期は「延期」と公式の発表・新しい日付");
  const cancelled = describeVideoReleaseStatus({ releaseDate: "2027-01-10", status: "cancelled" }, "2026-12-23");
  assertEqual([cancelled.phase, cancelled.label, cancelled.isUpcoming], [DATE_PHASE.CANCELLED, "発売中止", false], "D: 中止は日付の前でも「発売予定」と言わない");
  assertEqual(describeDateStatus({ date: "2026-12-23", status: "postponed", announcement: { url: "javascript:alert(1)" } }, "2026-12-01").announcement, null, "D: 公式の発表のリンクは https だけ");
  // 質問AI 向けの文
  const qa = describeStatusForQa("「Beyond \"KYUN\"♡」の映像", { date: "2026-12-23", kind: "release" }, "2026-12-24");
  assertEqual([qa.label, qa.answer], ["", "「Beyond \"KYUN\"♡」の映像は、2026年12月23日発売です（発売日を過ぎています）。"], "E: 質問AI 用の文は日付を過ぎても「発売済み」と言わない");
  assertEqual(describeStatusForQa("映像", { date: "2026-12-23" }, "2026-12-23").answer, "映像は、今日（2026年12月23日（水））が発売日です。", "E: 質問AI 用：当日は「今日が発売日」");
}

function runStadiumVideoTests() {
  console.log("--- ライブ映像：STADIUM LIVE（本人のスクショの不具合） ---");
  const stadium = LIVE_VIDEO_PRODUCTS.find((video) => video.id === STADIUM_ID);
  assertEqual(
    [describeVideoRelease(stadium, "2026-12-22"), describeVideoRelease(stadium, "2026-12-23"), describeVideoRelease(stadium, "2026-12-24")],
    ["2026年12月23日発売予定", "本日発売（2026年12月23日）", "2026年12月23日発売"],
    "F: STADIUM LIVE の映像の発売日の言い方（前日・当日・翌日）。データを直さなくても日付で変わる"
  );
  assertEqual(LIVE_VIDEO_PRODUCTS.every((video) => !describeVideoRelease(video, "2030-01-01").includes("データ未更新")), true, "F: どの映像も「（発売済みかはデータ未更新）」と出さない");
  // 重なりの原因：DAY1・DAY2 の coverage に同じ注記がある
  assertEqual(stadium.coverage.filter((cover) => cover.note === NOTE_12483).length, 2, "F: （原因の確認）DAY1・DAY2 の両方に同じ注記がある");
  assertEqual(collectVideoDetailNotes(stadium).filter((text) => text === NOTE_12483).length, 1, "F: 詳細に出す注記では同じ文を1回だけにする");
  assertEqual(LIVE_VIDEO_PRODUCTS.every((video) => new Set(collectVideoDetailNotes(video)).size === collectVideoDetailNotes(video).length), true, "F: どの映像も、注記に同じ文を重ねない");
  const timeless = LIVE_VIDEO_PRODUCTS.find((video) => video.id === "video-timeless-tales-2025");
  if (timeless) assertEqual(collectVideoDetailNotes(timeless).filter((text) => /^\d{4}年\d{1,2}月\d{1,2}日/.test(text)).length >= 2, true, "F: 公演ごとに違う注記は、どの公演のものか分かるよう日付を頭に付ける");
  // 画面（カード）：当日と翌日
  for (const [today, tag] of [["2026-12-22", "発売予定"], ["2026-12-23", "本日発売"], ["2026-12-24", null]]) {
    const card = buildVideoCard(stadium, { today });
    const tags = [...card.querySelectorAll(".live-video-tag")].map((node) => node.textContent);
    assertEqual(tag ? tags.includes(tag) : !tags.some((text) => /発売予定|本日発売/.test(text)), true, `F: カードの札（${today}）：${tag ?? "札なし"}`);
    const more = card.querySelector("details.live-video-more");
    more.open = true;
    more.dispatchEvent(new Event("toggle"));
    const text = card.textContent;
    assertEqual([text.includes("データ未更新"), text.split(NOTE_12483).length - 1], [false, 1], `F: 詳細（${today}）：「データ未更新」を出さない・「${NOTE_12483}」は1回だけ`);
  }
}

function runLiveAndSearchTests() {
  console.log("--- ライブ履歴・検索・雑誌・CM も同じ部品 ---");
  const stadiumLive = LIVE_EVENTS.find((event) => event.id === "live-stadium-beyond-kyun");
  assertEqual(
    [describeLiveVideo(stadiumLive, "2026-12-22"), describeLiveVideo(stadiumLive, "2026-12-23"), describeLiveVideo(stadiumLive, "2026-12-24")],
    ["映像化決定（2026年12月23日発売予定）", "映像化決定（本日発売：2026年12月23日）", "映像化決定（発売日：2026年12月23日）"],
    "G: 検索のライブの映像化の言い方（前・当日・後）"
  );
  assertEqual(describeLiveVideoStatus({ videoReleaseDate: null }), null, "G: 映像の発売日が無いライブは何も言わない");
  assertEqual((stadiumLive.productLinks ?? []).some((link) => /予定/.test(link.label)), false, "G: ライブ履歴の商品リンクの題に「予定」を書かない（日付を過ぎると古くなる）");
  const announced = { status: "announced", startDate: "2027-01-19", endDate: "2027-01-20" };
  assertEqual(
    [describeLiveStatus(announced, "2027-01-18"), describeLiveStatus(announced, "2027-01-19"), describeLiveStatus(announced, "2027-01-21"), describeLiveStatus({ ...announced, status: "held" }, "2027-01-21"), describeLiveStatus({ ...announced, status: "cancelled" }, "2027-01-10")],
    ["開催予定", "本日開催", "日程終了", "開催済み", "開催中止"],
    "G: ライブの状態：前・当日・後（日程終了）・人が確かめた held だけ「開催済み」・中止"
  );
  assertEqual(describeLiveEventStatus({ status: "held", startDate: "2026-06-20" }, "2026-12-23").confirmedHeld, true, "G: held は確かめた印を返す");
  assertEqual([formatMagazineDate("2026-12-23", "2026-12-22"), formatMagazineDate("2026-12-23", "2026-12-23"), formatMagazineDate("2026-12-23", "2026-12-24")], ["2026年12月23日発売予定", "本日発売（2026年12月23日）", "2026年12月23日発売"], "G: 雑誌も同じ言い方（当日は「本日発売」）");
  assertEqual([formatCommercialDate("2026-12-23", "2026-12-22"), formatCommercialDate("2026-12-23", "2026-12-23"), formatCommercialDate("2026-12-23", "2026-12-24")], ["2026年12月23日開始予定", "本日開始（2026年12月23日）", "2026年12月23日"], "G: CM も同じ考え方（後は日付だけ）");
}

function runFreshnessCheckTests() {
  console.log("--- 自動の点検：日付を迎えた「予定」のデータを知らせる（固定データは書き換えない） ---");
  const videos = [
    { id: "video-x", title: "見本の映像", status: "upcoming", releaseDate: "2026-12-23" },
    { id: "video-y", title: "まだの映像", status: "upcoming", releaseDate: "2026-12-24" },
    { id: "video-z", title: "済みの映像", status: "released", releaseDate: "2026-01-01" },
  ];
  const events = [
    { id: "live-x", title: "見本のライブ", status: "held", startDate: "2026-06-20", videoReleaseDate: "2026-12-23", blurayReleased: false },
    { id: "live-y", title: "映像あり", status: "held", startDate: "2026-01-01", videoReleaseDate: "2026-06-01", blurayReleased: true },
  ];
  const history = [{ date: "2026-12-20", status: "scheduled", title: "見本の予定（開催予定）" }, { date: "2026-12-30", status: "scheduled", title: "これから" }];
  const anniversary = [{ id: "anv-x", date: "2026-12-20", endDate: "2026-12-21", status: "announced", title: "見本の周年" }, { id: "anv-y", date: "2026-12-20", status: "held", title: "済み" }];
  const before = buildFreshnessChecks({ liveVideos: videos, liveEvents: events, historyEvents: history, anniversaryEvents: anniversary, today: "2026-12-22" });
  const onDay = buildFreshnessChecks({ liveVideos: videos, liveEvents: events, historyEvents: history, anniversaryEvents: anniversary, today: "2026-12-23" });
  assertEqual(before.map((item) => item.key.split(":")[1]).sort(), ["anniversary-past", "history-past"], "H: 前日はライブ映像を知らせない（年表・周年の過ぎた予定だけ）");
  assertEqual(onDay.filter((item) => /^check:live-video/.test(item.key)).map((item) => item.key), ["check:live-video-released:video-x", "check:live-video-date:live-x"], "H: 発売日の当日から「status を直す」点検を出す（発売済みの映像・映像ありのライブは出さない）");
  assertEqual(onDay.every((item) => item.review === "pending" && item.state === "needs-update" && /^check:[a-z-]+:[A-Za-z0-9_.-]+$/.test(item.key)), true, "H: 点検は確認待ち・更新漏れの疑い・印の形が正しい");
  assertEqual([videos[0].status, events[0].blurayReleased], ["upcoming", false], "H: 点検しても固定データは書き換えない");
  // 本物のデータ：STADIUM LIVE の映像は 12/23 に点検に入る
  const real = buildFreshnessChecks({ liveVideos: LIVE_VIDEO_PRODUCTS, liveEvents: LIVE_EVENTS, historyEvents: HISTORY_EVENTS, anniversaryEvents: ANNIVERSARY_EVENTS, today: "2026-12-23" });
  assertEqual(real.some((item) => item.key === `check:live-video-released:${STADIUM_ID}`), true, "H: 本物のデータで、STADIUM LIVE の映像が当日の点検に入る");
}

async function runSourceTests() {
  console.log("--- 登録・書き方 ---");
  const [sw, tests, setlistView, liveHub] = await Promise.all(["./sw.js", "./tests.html", "./js/setlistView.js", "./js/liveHubScreen.js"].map(fetchText));
  assertEqual([sw.includes('"./js/releaseStatus.js"'), tests.includes("releaseStatusV460.test.js")], [true, true], "I: 新しい部品は sw.js の一覧に、テストは tests.html に登録");
  assertEqual([setlistView.includes("データ未更新"), /toLocaleDateString\("sv-SE"/.test(setlistView), /toLocaleDateString\("sv-SE"/.test(liveHub)], [false, false, false], "I: 映像・ライブの画面は、今日の日付を共通の部品で決める（画面ごとに別の計算をしない）");
}

export async function runReleaseStatusV460Tests() {
  console.log("===== 【v460 auto9】日付で変わる表示・ライブ映像の詳細の重なり =====");
  runJstBoundaryTests();
  runPhaseTests();
  runStadiumVideoTests();
  runLiveAndSearchTests();
  runFreshnessCheckTests();
  await runSourceTests();
}
