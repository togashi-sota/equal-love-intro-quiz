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
  describeScheduledTitle,
  describeScheduledLabel,
  OVERDUE_BADGE_TEXT,
  pastScheduleText,
  rewriteBeforePhrases,
  hasBeforePhrase,
} from "../js/releaseStatus.js";
import { findVideosForLive } from "../js/liveSetlistStats.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { describeTimelineStatus } from "../js/discographyScreen.js";
import { withScheduledAppearanceTitles } from "../js/seichiScreen.js";
import { buildStageVoiceCard } from "../js/memberStageVoiceSection.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "../js/data/memberStageVoice.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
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
// 【2026-12-25 v465 info12】STADIUM LIVE の映像は、公式 DISCOGRAPHY（153〜157 の RELEASE 2026.12.23）で発売を確かめて
//   setlists.js を released・liveHistory.js を blurayReleased: true にした。日付で変わる言い方（発売前・当日・後で印が無いとき）は、
//   発売前の写し（見本：映像を upcoming・ライブ履歴の印を false に戻したもの）で今まで通り確かめる
const preReleaseVideo = (video) => (video.id === STADIUM_ID ? { ...video, status: "upcoming" } : video);
const preReleaseLive = (event) => (event.id === "live-stadium-beyond-kyun" ? { ...event, blurayReleased: false } : event);
const PRE_RELEASE_VIDEOS = LIVE_VIDEO_PRODUCTS.map(preReleaseVideo);
const PRE_RELEASE_LIVES = LIVE_EVENTS.map(preReleaseLive);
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
  const released = LIVE_VIDEO_PRODUCTS.find((video) => video.id === STADIUM_ID);
  const stadium = preReleaseVideo(released);
  assertEqual(
    [describeVideoRelease(stadium, "2026-12-22"), describeVideoRelease(stadium, "2026-12-23"), describeVideoRelease(stadium, "2026-12-24")],
    ["2026年12月23日発売予定", "本日発売（2026年12月23日）", "2026年12月23日発売"],
    "F: STADIUM LIVE の映像の発売日の言い方（前日・当日・翌日）。データを直さなくても日付で変わる（見本：発売前のデータ）"
  );
  assertEqual([released.status, describeVideoRelease(released, "2026-12-25")], ["released", "2026年12月23日発売"], "F: 今のデータ（v465 で released）は「2026年12月23日発売」");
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
  const stadiumLiveNow = LIVE_EVENTS.find((event) => event.id === "live-stadium-beyond-kyun");
  const stadiumLive = preReleaseLive(stadiumLiveNow);
  assertEqual(
    [describeLiveVideo(stadiumLive, "2026-12-22"), describeLiveVideo(stadiumLive, "2026-12-23"), describeLiveVideo(stadiumLive, "2026-12-24")],
    ["映像化決定（2026年12月23日発売予定）", "映像化決定（本日発売：2026年12月23日）", "映像化決定（発売日：2026年12月23日）"],
    "G: 検索のライブの映像化の言い方（前・当日・後。見本：発売の印が無いとき）"
  );
  assertEqual(describeLiveVideo(stadiumLiveNow, "2026-12-25"), "映像作品あり（Blu-ray／DVD）", "G: 今のデータ（v465 で blurayReleased: true）は「映像作品あり」");
  assertEqual(describeLiveVideoStatus({ videoReleaseDate: null }), null, "G: 映像の発売日が無いライブは何も言わない");
  assertEqual((stadiumLive.productLinks ?? []).some((link) => /予定/.test(link.label)), false, "G: ライブ履歴の商品リンクの題に「予定」を書かない（日付を過ぎると古くなる）");
  const announced = { status: "announced", startDate: "2027-01-19", endDate: "2027-01-20" };
  assertEqual(
    [describeLiveStatus(announced, "2027-01-18"), describeLiveStatus(announced, "2027-01-19"), describeLiveStatus(announced, "2027-01-21"), describeLiveStatus({ ...announced, status: "held" }, "2027-01-21"), describeLiveStatus({ ...announced, status: "cancelled" }, "2027-01-10")],
    ["開催予定", "本日開催", "日程を過ぎました（開催の記録は確認待ち）", "開催済み", "開催中止"],
    "G: ライブの状態：前・当日・後（日程を過ぎました）・人が確かめた held だけ「開催済み」・中止"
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
  // 本物のデータ（発売前の写し）：STADIUM LIVE の映像は 12/23 に点検に入る
  const real = buildFreshnessChecks({ liveVideos: PRE_RELEASE_VIDEOS, liveEvents: PRE_RELEASE_LIVES, historyEvents: HISTORY_EVENTS, anniversaryEvents: ANNIVERSARY_EVENTS, today: "2026-12-23" });
  assertEqual(real.some((item) => item.key === `check:live-video-released:${STADIUM_ID}`), true, "H: 本物のデータ（発売前の写し）で、STADIUM LIVE の映像が当日の点検に入る");
  // 【v465 info12】点検の知らせを受けて公式で確かめ、データを直したので、今のデータではもう出ない（「図鑑が直った」で片づく）
  const fixed = buildFreshnessChecks({ liveVideos: LIVE_VIDEO_PRODUCTS, liveEvents: LIVE_EVENTS, historyEvents: HISTORY_EVENTS, anniversaryEvents: ANNIVERSARY_EVENTS, today: "2026-12-25" });
  assertEqual(fixed.filter((item) => item.key.includes("beyond-kyun")).map((item) => item.key), [], "H: データを直したあとは、STADIUM LIVE の点検（映像・ライブ履歴）を出さない");
}


// ---- B2：映像の発売日が setlists.js（LIVE_VIDEO_PRODUCTS）と liveHistory.js（videoReleaseDate・blurayReleased・productLinks）でずれていないか ----
// 同じ映像の発売日が2か所にあるので、片方だけ直したときに見つける（全部の映像・全部のライブ）
export function findVideoDateMismatches(liveEvents, videos, performances) {
  const problems = [];
  const liveOfVideo = new Map(videos.map((video) => [video.id, new Set(video.coverage.map((cover) => performances.find((p) => p.id === cover.performanceId)?.liveId).filter(Boolean))]));
  videos.forEach((video) => {
    if ((liveOfVideo.get(video.id) ?? new Set()).size === 0) problems.push(`${video.id}：ライブ履歴の公演につながっていない`);
  });
  liveEvents.forEach((event) => {
    const list = findVideosForLive(event.id, { videos, performances });
    const dates = list.map((video) => video.releaseDate);
    if (typeof event.videoReleaseDate === "string") {
      if (list.length === 0) problems.push(`${event.id}：videoReleaseDate（${event.videoReleaseDate}）があるのに映像商品が無い`);
      else if (!dates.includes(event.videoReleaseDate)) problems.push(`${event.id}：videoReleaseDate ${event.videoReleaseDate} が映像の発売日（${dates.join("・")}）と違う`);
      list.filter((video) => video.status === "upcoming" && video.releaseDate !== event.videoReleaseDate).forEach((video) => problems.push(`${event.id}：発売予定の映像 ${video.id}（${video.releaseDate}）と videoReleaseDate が違う`));
    } else {
      list.filter((video) => video.status === "upcoming").forEach((video) => problems.push(`${event.id}：発売予定の映像 ${video.id} があるのに videoReleaseDate が無い`));
    }
    if (event.blurayReleased) list.filter((video) => video.status === "upcoming").forEach((video) => problems.push(`${event.id}：blurayReleased なのに映像 ${video.id} は発売予定`));
    if (!event.blurayReleased && list.some((video) => video.status === "released")) problems.push(`${event.id}：発売済みの映像があるのに blurayReleased が false`);
    (event.productLinks ?? []).forEach((link) => {
      const m = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(link.label ?? "");
      if (!m) return;
      const iso = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
      if (!dates.includes(iso) && iso !== event.videoReleaseDate) problems.push(`${event.id}：商品リンクの題の日付 ${iso} が映像の発売日と違う`);
    });
  });
  return problems;
}

function runVideoDateConsistencyTests() {
  console.log("--- B2：映像の発売日（setlists.js と liveHistory.js）のずれ ---");
  assertEqual(findVideoDateMismatches(LIVE_EVENTS, LIVE_VIDEO_PRODUCTS, SETLIST_PERFORMANCES), [], "J: 全部の映像・ライブで、発売日・発売の状態・商品リンクの日付がそろっている");
  // 見本：片方だけ直したときに見つける
  const stadium = LIVE_VIDEO_PRODUCTS.find((video) => video.id === STADIUM_ID);
  // 【v465 info12】見本は発売前の写し（映像 upcoming・ライブ履歴の印 false）から作る
  assertEqual(findVideoDateMismatches(PRE_RELEASE_LIVES, PRE_RELEASE_VIDEOS, SETLIST_PERFORMANCES), [], "J: （見本の元）発売前の写しも、そろっている");
  const shifted = PRE_RELEASE_VIDEOS.map((video) => (video.id === STADIUM_ID ? { ...video, releaseDate: "2026-12-30" } : video));
  assertEqual(findVideoDateMismatches(PRE_RELEASE_LIVES, shifted, SETLIST_PERFORMANCES).length >= 2, true, "J: （見本）映像の発売日だけ直すと、ずれを見つける");
  const releasedOnly = PRE_RELEASE_VIDEOS.map((video) => (video.id === STADIUM_ID ? { ...video, status: "released" } : video));
  assertEqual(findVideoDateMismatches(PRE_RELEASE_LIVES, releasedOnly, SETLIST_PERFORMANCES).some((text) => text.includes("blurayReleased が false")), true, "J: （見本）映像を released にしたのにライブ履歴を直し忘れたら見つける");
  const liveOnly = LIVE_EVENTS.map((event) => (event.id === "live-stadium-beyond-kyun" ? { ...event, blurayReleased: false } : event));
  assertEqual(findVideoDateMismatches(liveOnly, LIVE_VIDEO_PRODUCTS, SETLIST_PERFORMANCES).some((text) => text.includes("blurayReleased が false")), true, "J: （見本）今のデータでライブ履歴の印だけ外したら見つける");
  const eventsShifted = LIVE_EVENTS.map((event) => (event.id === "live-stadium-beyond-kyun" ? { ...event, videoReleaseDate: "2027-01-01" } : event));
  assertEqual(findVideoDateMismatches(eventsShifted, LIVE_VIDEO_PRODUCTS, SETLIST_PERFORMANCES).some((text) => text.includes("videoReleaseDate 2027-01-01")), true, `J: （見本）ライブ履歴の日付だけ直したら見つける（${stadium.releaseDate}）`);
}

// ---- B3：題・期間の文に固定で書かれた「（〜予定）」を、日付で言い直す（聖地・舞台と声の出演・年表・周年） ----
function runScheduledTitleTests() {
  console.log("--- B3：題の「（〜予定）」を日付で言い直す ---");
  const dome = (today) => describeScheduledTitle("初の東京ドーム公演（開催予定）", { date: "2027-01-19", endDate: "2027-01-20" }, today);
  assertEqual(
    [dome("2027-01-18"), dome("2027-01-19").fullTitle, dome("2027-01-20").badge.text, dome("2027-01-21").fullTitle, dome("2027-01-21").badge.text],
    [{ title: "初の東京ドーム公演", fullTitle: "初の東京ドーム公演（開催予定）", badge: { text: "開催予定", className: "is-scheduled" }, phase: "upcoming", hasSuffix: true }, "初の東京ドーム公演（本日開催）", "本日開催", "初の東京ドーム公演（日程を過ぎました・開催の記録は確認待ち）", OVERDUE_BADGE_TEXT],
    "K: 前は元の題と「開催予定」、当日は「本日開催」、後は「日程を過ぎました（開催の記録は確認待ち）」（開催されたとは言わない）"
  );
  assertEqual(describeScheduledTitle("NHK紅白歌合戦に初出場（出演予定）", { date: "2026-12-31" }, "2026-12-31").badge.text, "本日出演", "K: 「出演予定」は当日「本日出演」");
  assertEqual(describeScheduledTitle("何かの公演（開催予定）", { date: null }, "2030-01-01"), { title: "何かの公演（開催予定）", fullTitle: "何かの公演（開催予定）", badge: null, phase: "unknown", hasSuffix: true }, "K: 日付が無いときは題をそのまま");
  assertEqual(describeScheduledTitle("ふつうの題", { date: "2020-01-01" }, "2030-01-01").fullTitle, "ふつうの題", "K: 「予定」の無い題は変えない");
  // 期間の文（舞台・声の出演）
  assertEqual(
    ["2027-01-06", "2027-01-07", "2027-01-08"].map((today) => describeScheduledLabel("2027年1月7日から放送予定", today).text),
    ["2027年1月7日から放送予定", "本日から放送（2027年1月7日）", "2027年1月7日から放送"],
    "K: 「から放送予定」：前・当日・後"
  );
  assertEqual(["2027-03-31", "2027-04-15", "2027-05-01"].map((today) => describeScheduledLabel("2027年4月放送予定", today).text), ["2027年4月放送予定", "2027年4月放送予定", "2027年4月放送"], "K: 月までの「放送予定」はその月のあいだ予定のまま");
  assertEqual([describeScheduledLabel("2023年", "2030-01-01").text, describeScheduledLabel("2026年放送予定（時期未定）", "2030-01-01").text], ["2023年", "2026年放送予定（時期未定）"], "K: 形の合わない期間の文はそのまま");
  // 年表（discographyScreen）
  const scheduled = HISTORY_EVENTS.find((event) => event.status === "scheduled" && event.date === "2027-01-19");
  assertEqual([describeTimelineStatus(scheduled, "2027-01-19").badge.text, describeTimelineStatus(scheduled, "2027-01-21").badge.text, describeTimelineStatus(scheduled, "2027-01-21").title.includes("予定")], ["本日開催", OVERDUE_BADGE_TEXT, false], "K: 年表：当日は「本日開催」、後は「日程を過ぎました」。題から「（開催予定）」を外す");
  // 聖地（データは変えず、画面の写しだけ）
  const before = SEICHI_APPEARANCES.filter((item) => /予定）$/.test(item.title)).map((item) => item.title);
  const shown = withScheduledAppearanceTitles(SEICHI_APPEARANCES, "2027-03-01").filter((item) => before.includes(SEICHI_APPEARANCES.find((raw) => raw.appearanceId === item.appearanceId)?.title));
  assertEqual(shown.length > 0 && shown.every((item) => item.title.endsWith("（日程を過ぎました・開催の記録は確認待ち）")), true, "K: 聖地：日付を過ぎたライブの題を言い直す");
  assertEqual(SEICHI_APPEARANCES.filter((item) => /予定）$/.test(item.title)).map((item) => item.title), before, "K: 聖地：データの題は変えない（写しだけ）");
  const domeSeichi = withScheduledAppearanceTitles(SEICHI_APPEARANCES, "2027-01-20").find((item) => item.appearanceId === "tokyo-dome--tokyo-dome-2027");
  if (domeSeichi) assertEqual(domeSeichi.title.endsWith("（本日開催）"), true, "K: 聖地：2日目もライブ履歴の最終日を使って「本日開催」");
  assertEqual(withScheduledAppearanceTitles(SEICHI_APPEARANCES, "2026-12-23").filter((item) => /予定）$/.test(item.title)).length, before.length, "K: 聖地：日付の前は元の題のまま");
  // 舞台・声の出演のカード
  const gacha = VOICE_APPEARANCES.find((work) => work.id === "voice-gacha-2027");
  if (gacha) {
    const card = buildStageVoiceCard({ work: gacha, cast: gacha.casts[0] }, gacha.casts[0].memberId, "voice");
    const yearText = card.querySelector(".stage-voice-year")?.textContent ?? "";
    assertEqual(yearText, describeScheduledLabel(gacha.yearLabel).text, "K: 舞台・声の出演のカードは、期間の文を日付で言い直して出す");
  }
  const datedScheduled = [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES].filter((work) => /^\d{4}年\d{1,2}月.*予定$/.test(work.yearLabel ?? ""));
  assertEqual([datedScheduled.length > 0, datedScheduled.filter((work) => describeScheduledLabel(work.yearLabel, "2099-01-01").text.endsWith("予定")).map((work) => work.id)], [true, []], "K: 日付で始まる「〜予定」の期間の文は、すべて日付で言い直せる（ずっと先には「予定」と言わない）");
}


// ---- v460 レビューの直し（#5 言い方を1つに・#4 「まだ開催前」・S3 月までの日付の released） ----
async function runReviewFixTests() {
  console.log("--- レビューの直し（#5・#4・S3） ---");
  // #5
  assertEqual([OVERDUE_BADGE_TEXT, pastScheduleText("event"), pastScheduleText("appear"), pastScheduleText("broadcast")], ["日程を過ぎました（開催の記録は確認待ち）", "日程を過ぎました（開催の記録は確認待ち）", "日程を過ぎました（出演の記録は確認待ち）", "日程を過ぎました（放送の記録は確認待ち）"], "L: #5 日程を過ぎた予定の言い方は1つ（releaseStatus.js の pastScheduleText）。開催されたとは言わない");
  const announced = { status: "announced", startDate: "2027-01-19", endDate: "2027-01-20" };
  assertEqual([describeLiveStatus(announced, "2027-01-21"), describeScheduledTitle("見本（開催予定）", { date: "2027-01-19" }, "2027-01-21").badge.text, describeTimelineStatus(HISTORY_EVENTS.find((event) => event.date === "2027-01-19"), "2027-01-21").badge.text], Array(3).fill(OVERDUE_BADGE_TEXT), "L: #5 検索・題・年表で同じ文");
  const sources = await Promise.all(["./js/liveHubScreen.js", "./js/appSearchIndex.js", "./js/anniversaryScreen.js", "./js/discographyScreen.js", "./js/seichiScreen.js"].map(fetchText));
  assertEqual(sources.map((text) => /"日程終了"|"予定日を過ぎました/.test(text)), [false, false, false, false, false], "L: #5 画面のファイルに古い言い方（日程終了・予定日を過ぎました）を直接書いていない");
  assertEqual(describeVideoReleaseStatus({ releaseDate: "2026-12-23", status: "upcoming" }, "2026-12-24").text, "2026年12月23日発売", "L: #5 発売は今までどおり日付だけ");
  // #4
  const scene = "初の東京ドーム単独公演（2027年1月19日・20日の予定）。まだ開催前の発表済み公演";
  const when = { date: "2027-01-19", endDate: "2027-01-20" };
  assertEqual(
    [rewriteBeforePhrases(scene, when, "2027-01-18"), rewriteBeforePhrases(scene, when, "2027-01-20"), rewriteBeforePhrases(scene, when, "2027-01-21"), rewriteBeforePhrases(scene, { date: null }, "2030-01-01")],
    [scene, "初の東京ドーム単独公演（2027年1月19日・20日）。本日開催", "初の東京ドーム単独公演（2027年1月19日・20日）。日程を過ぎました（開催の記録は確認待ち）", scene],
    "M: #4 「まだ開催前の…」「（…の予定）」：前はそのまま、当日は「本日開催」、後は「日程を過ぎました」。日付が無ければそのまま"
  );
  assertEqual([hasBeforePhrase("まだ発売前の作品"), hasBeforePhrase("2026年の公演")], [true, false], "M: #4 「まだ…前」の見つけ方");
  const domeRaw = SEICHI_APPEARANCES.find((item) => item.appearanceId === "tokyo-dome--tokyo-dome-2027");
  if (domeRaw) {
    const domeShown = withScheduledAppearanceTitles(SEICHI_APPEARANCES, "2027-01-21").find((item) => item.appearanceId === domeRaw.appearanceId);
    assertEqual([/まだ[^。]*前/.test(domeShown.scene), /まだ[^。]*前/.test(domeRaw.scene), domeShown.scene.includes(OVERDUE_BADGE_TEXT)], [false, true, true], "M: #4 聖地の画面の写しでは場面の説明も言い直す（データはそのまま）");
  }
  const seichiChecks = (today) => buildFreshnessChecks({ liveEvents: LIVE_EVENTS, seichiAppearances: SEICHI_APPEARANCES, today }).filter((item) => item.key.startsWith("check:seichi-before-phrase:")).map((item) => item.key);
  // 【v460 統合】東京ドームの登場だけで見る（seichi9 が足した紅白 12/31 などは 1/20 には日付を過ぎているので、知らせが出るのが正しい）
  const domeKey = "check:seichi-before-phrase:tokyo-dome--tokyo-dome-2027";
  assertEqual([seichiChecks("2026-12-23").length, seichiChecks("2027-01-21").includes(domeKey), seichiChecks("2027-01-20").includes(domeKey)], [0, true, false], "M: #4 毎日の点検：ライブの最終日を過ぎたら、聖地の題・説明の「予定」「まだ開催前」を知らせる（前日・最終日は出さない）");
  // 【v460 統合】期間のある登場（東京ドーム開催記念コラボ 2027-01-08〜01-20、endDate あり）：期間中は言い直さず、最終日の次の日から知らせる
  const collab = SEICHI_APPEARANCES.filter((item) => String(item.appearanceId).endsWith("--tokyo-dome-collab-2027"));
  const collabShown = (today) => withScheduledAppearanceTitles(collab, today).map((item) => item.scene);
  const collabKeys = (today) => seichiChecks(today).filter((key) => key.includes("collab")).length;
  assertEqual(
    [collab.length > 0 && collab.every((item) => item.endDate === "2027-01-20"), collabShown("2027-01-09").every((scene) => !scene.includes(OVERDUE_BADGE_TEXT) && !/予定|\s）/.test(scene) && scene.includes("2027-01-08〜01-20）")), collabShown("2027-01-21").every((scene) => !/予定/.test(scene) && scene.includes("2027-01-08〜01-20）")), collabKeys("2027-01-20"), collabKeys("2027-01-21") === collab.length],
    [true, true, true, 0, true],
    "M: 期間のある聖地の登場は、期間中（1/9・最終日 1/20）は「日程を過ぎました」と言わず・知らせない（説明は日付だけ）。1/21 から知らせる"
  );
  // S3
  const monthReleased = { releaseDate: "2027-03", status: "released" };
  assertEqual(["2027-02-10", "2027-03-10", "2027-04-01"].map((today) => describeVideoReleaseStatus(monthReleased, today).text), ["2027年3月発売", "2027年3月発売", "2027年3月発売"], "N: S3 月までの日付でも released なら「予定」と言わない（その月のあいだも・期間中とも言わない）");
  assertEqual(describeVideoReleaseStatus({ releaseDate: "2027-03", status: "upcoming" }, "2027-03-10").text, "2027年3月発売予定（日にちは未登録）", "N: S3 upcoming の月までの日付は今までどおり予定");
  assertEqual(describeVideoReleaseStatus({ releaseDate: "2026-12-23", status: "released" }, "2026-12-23").text, "本日発売（2026年12月23日）", "N: S3 日までの日付の当日は released でも「本日発売」");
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
  runVideoDateConsistencyTests();
  runScheduledTitleTests();
  await runReviewFixTests();
  await runSourceTests();
}
