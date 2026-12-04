// 確認待ちの候補を探し、「自動取得の索引」（data/auto-feed.json）を作る手順（2026-12-04新設。v437 で索引・人の判断・台帳・状況を追加）。
// GitHub Actions の毎日の公開の中で、YouTube・最新情報・カレンダーの手順のあとに動く。
//
// 使い方：
//   node scripts/candidates/find-candidates.mjs --news-file data/official-news.json --out <候補の JSON>
//        [--calendar-file data/official-schedule.json] [--youtube-file data/youtube-appearances.json] [--youtube-action publish-fresh]
//        [--decisions data/review/decisions.json] [--previous-url <公開中の data/auto-feed.json> | --previous-file <ファイル>]
//        [--feed-out data/auto-feed.json] [--report <最新情報の Issue の本文>] [--status-report <自動更新の状況の Issue の本文>]
//
// ・公式サイト・YouTube へはアクセスしない（すでに取ってある data/*.json と、固定データ js/data/*.js、人の判断のファイルだけを読む）。
//   読みに行くのは、前に公開した索引（--previous-url。自分の公開サイト）だけ
// ・図鑑のデータ（js/data）には書かない。書くのは --out（公開しない場所）と --feed-out（公開する索引）と Issue の本文だけ
// ・新しく見つけた確認待ちは、最新情報の Issue に「新しく見つけたもの N件」として足す。一度知らせたものは、次の日から並べない（台帳）
// ・人の判断（data/review/decisions.json）：registered・verified・on-hold は知らせない。rejected は索引からも外す
// ・何が起きても終わりのコードは 0（ほかの更新を止めない）。結果は GITHUB_OUTPUT に
//   found（新しい確認待ちがあるか）・count・feed（索引を書いたか）・status_alert（止まっている情報源があるか）を書く

import { readFile, writeFile, appendFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { buildReviewCandidates, collectRegisteredNewsNumbers, CANDIDATE_RULES } from "./candidatesCore.mjs";
import { buildAutoFeed, describeAutoFeedForIssue, describeAutoFeedSummary, describeStatusAlertsForIssue, validateAutoFeed, AUTO_FEED_DATA_PATH, REVIEW_DECISIONS_PATH } from "../../js/autoFeedCore.js";
import { COMMERCIALS } from "../../js/data/commercials.js";
import { MEMBER_ACTIVITIES } from "../../js/data/memberActivities.js";
import { GROUP_ACTIVITIES } from "../../js/data/groupActivities.js";
// 【2026-12-04】グッズ図鑑に登録済みのお知らせも候補から外す（公式ショップは読まない：利用規約 第13条のため。DESIGN.md）
import { GOODS_ITEMS } from "../../js/data/goods.js";
// 【2026-12-04 第2版】ほかの図鑑・年表に登録済みのお知らせも候補から外す（ライブ履歴・映像商品・舞台と声の出演・テレビ出演・年表・CD 図鑑）
import { LIVE_EVENTS } from "../../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS } from "../../js/data/setlists.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "../../js/data/memberStageVoice.js";
import { TV_APPEARANCE_RECORDS } from "../../js/data/tvAppearances.js";
import { HISTORY_EVENTS } from "../../js/data/historyEvents.js";
import { ANNIVERSARY_EVENTS } from "../../js/data/anniversaryHistory.js";
import { DISCOGRAPHY } from "../../js/data/discography.js";
// 【2026-12-04 v437】索引に使う固定データ（読むだけ）
import { SONGS } from "../../js/data/songs.js";
import { SEICHI_MV_LEDGER } from "../../js/data/seichiMvLedger.js";
import { UPCOMING_RELEASE } from "../../js/data/upcomingRelease.js";
import { MEMBERS } from "../../js/data/members.js";

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function setOutput(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

// ファイルの JSON（無い・壊れている → null。理由は表示だけ）
async function readJsonFile(file, label) {
  if (!file || !existsSync(file)) return null;
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    console.log(`${label} が読めない（${error?.message ?? error}）`);
    return null;
  }
}

// 前に公開した索引（自分の公開サイト。20秒で切る。読めなければ null ＝ 今回は「新しい」を言わない）
async function loadPreviousFeed() {
  const previousFile = argValue("--previous-file");
  if (previousFile) return readJsonFile(previousFile, "前の索引");
  const previousUrl = argValue("--previous-url");
  if (!previousUrl) return null;
  try {
    const response = await fetch(previousUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    if (response.ok) return await response.json();
    console.log(`前の索引は無い（HTTP ${response.status}）`);
  } catch (error) {
    console.log(`前の索引は読めませんでした（${error?.name ?? "エラー"}）`);
  }
  return null;
}

const newsFile = argValue("--news-file") ?? "data/official-news.json";
const outFile = argValue("--out");
const reportFile = argValue("--report");
const statusReportFile = argValue("--status-report");
const feedOut = argValue("--feed-out");
const runUrl = process.env.RUN_URL ?? "";

try {
  const now = new Date();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const newsData = await readJsonFile(newsFile, "最新情報のデータ");
  const calendarData = await readJsonFile(argValue("--calendar-file"), "カレンダーのデータ");
  const youtubeData = await readJsonFile(argValue("--youtube-file"), "YouTube のデータ");
  const decisionsJson = await readJsonFile(argValue("--decisions") ?? REVIEW_DECISIONS_PATH, "人の判断のファイル");
  const previousFeed = await loadPreviousFeed();

  // 1) 最新情報の題から、確認待ちの候補（今までどおり。図鑑に登録済みのお知らせは外す）
  let newsCandidates = [];
  if (newsData) {
    const registeredNumbers = collectRegisteredNewsNumbers([
      COMMERCIALS, MEMBER_ACTIVITIES, GROUP_ACTIVITIES, GOODS_ITEMS,
      LIVE_EVENTS, SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS, STAGE_PRODUCTIONS, VOICE_APPEARANCES,
      TV_APPEARANCE_RECORDS, HISTORY_EVENTS, ANNIVERSARY_EVENTS, DISCOGRAPHY,
    ]);
    const result = buildReviewCandidates({ newsData, registeredNumbers, today });
    newsCandidates = result.candidates;
    if (outFile) await writeFile(outFile, `${JSON.stringify(result, null, 2)}\n`, "utf8");
    console.log(`最新情報の題からの候補 ${result.candidates.length}件`);
  } else {
    console.log("最新情報のデータが無いので、題からの候補は探さない（索引は前のものを引き継ぐ）");
  }

  // 2) 自動取得の索引（作品・曲・ライブ・MV・お知らせ・更新漏れの点検）に、人の判断と台帳を当てる
  const newsKindLabels = Object.fromEntries(CANDIDATE_RULES.map((rule) => [rule.kind, rule.label]));
  const { data, report } = buildAutoFeed({
    newsData,
    calendarData,
    youtubeData,
    youtubeAction: argValue("--youtube-action") || null,
    newsCandidates,
    newsKindLabels,
    fixed: { songs: SONGS, liveEvents: LIVE_EVENTS, mvLedger: SEICHI_MV_LEDGER, memberActivities: MEMBER_ACTIVITIES, upcomingRelease: UPCOMING_RELEASE },
    decisionsJson,
    previousFeed,
    now,
  });
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  data.items.forEach((item) => (item.memberIds = item.memberIds.filter((memberId) => memberIds.has(memberId))));
  report.warnings.forEach((warning) => console.log(`注意：${warning}`));
  console.log(`索引 ${data.items.length}件（判断待ち ${report.undecided.length}件・新しく見つけたもの ${report.newItems.length}件${report.baseline ? "・前の索引が無いので今回は件数だけ" : ""}）`);

  let wroteFeed = false;
  const check = validateAutoFeed(data, { now });
  if (!check.ok) console.log(`索引の形が正しくないので書かない：${check.errors.join("／")}`);
  else if (feedOut) {
    if (path.normalize(feedOut).replace(/\\/g, "/") !== AUTO_FEED_DATA_PATH) throw new Error("索引の書き出し先が決まりと違う");
    await mkdir(path.dirname(feedOut), { recursive: true });
    await writeFile(feedOut, JSON.stringify(data), "utf8");
    wroteFeed = true;
    console.log(`書き出し：${feedOut}`);
  }

  // 3) 知らせる：新しく見つけた確認待ち（最新情報の Issue）・止まっている情報源（自動更新の状況の Issue）
  const text = describeAutoFeedForIssue(report, { runUrl });
  if (text && reportFile) await appendFile(reportFile, text, "utf8");
  const statusText = describeStatusAlertsForIssue({ alerts: report.alerts, sources: data.sources, runUrl });
  if (statusText && statusReportFile) await writeFile(statusReportFile, statusText, "utf8");
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, describeAutoFeedSummary({ data, report }), "utf8");
  await setOutput({
    found: text && reportFile ? "true" : "false",
    count: String(report.newItems.length),
    feed: wroteFeed ? "true" : "false",
    status_alert: statusText && statusReportFile ? "true" : "false",
  });
} catch (error) {
  console.log(`候補・索引を作る途中で失敗しました（${error?.message ?? error}）。ほかの更新は続けます`);
  await setOutput({ found: "false", count: "0", feed: "false", status_alert: "false" });
}
