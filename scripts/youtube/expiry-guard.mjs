// YouTube のデータの期限の守り（2026-12-24 v463 ytp11 新設）。.github/workflows/deploy-pages.yml の手順「YouTube のデータの期限の守り」から呼ぶ。
// 判断は scripts/youtube/expiryGuard.mjs（テストあり）。ここは読む・書くだけ。
//
// 使い方（ワークフローの値は文字のまま渡す）：
//   node scripts/youtube/expiry-guard.mjs --site <公開中のサイト> --event <github.event_name> --dry-run <true|false|空> --remove <true|false|空>
//     --publish-deploy <steps.publish.outputs.deploy> --stale <true|false> --news-block <..> --calendar-block <..> --audit-block <..> --audit-status <..>
//     （--audit-status は v465 audit12：公開前の点検の分け方。incomplete＝点検できていない だけの回は、27日以上の自動の強制を許す）
//     [--report <Issue の本文のファイル（足す）>]
// すること：
//   1. 公開中の3つのファイル（出演図鑑・再生回数・索引）を読み、YouTube のデータの取得からの日数を見る（中身は表示しない）
//   2. この回の公開物（手元の data/ の3つ）から、取得から27日以上のデータを外す（手動の指示なら全部外す）。新しい数字・題は作らない
//   3. GITHUB_OUTPUT に force（外した公開を強制する）・alert（知らせる）・mode を書く。Summary に数と日数の1行。知らせるときは Issue の本文に足す
// 書くのは data/youtube-appearances.json・data/official-video-stats.json・data/auto-feed.json（消す・項目を抜くだけ）と、--report のファイルだけ。
// 失敗しても終了コード 1 で終わるだけ（ワークフローの側が「強制しない・知らせる」に倒す）。
import { readFile, writeFile, rm, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readPreviousJson, cacheBustedUrl } from "../lib/previousData.mjs";
import { EXPIRY_GUARD_FILES, decideExpiryGuard, describePublished, planLocalCleanup, shouldRestorePublishedAppearances, describeGuardSummary, describeGuardForIssue } from "./expiryGuard.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const { validateAutoFeed } = await import(pathToFileURL(path.join(REPO, "js/autoFeedCore.js")).href);
const { validateOfficialVideoStats } = await import(pathToFileURL(path.join(REPO, "js/officialVideos.js")).href);
const { validateYoutubePublishedData, isYoutubeDataExpired } = await import(pathToFileURL(path.join(REPO, "js/youtubeAppearanceData.js")).href);

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] ?? "" : "";
}
const site = argValue("--site");
const reportFile = argValue("--report");
const now = new Date();

async function setOutput(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

// 1) 公開中のファイル（キャッシュを通さない URL で1回。やり直しは1回まで。中身は表示しない）
async function readPublished(relative) {
  if (!site) return { state: "unreadable", data: null };
  const url = cacheBustedUrl(`${site}/${relative}`, now.getTime());
  const read = await readPreviousJson(url, { cacheBust: false, timeoutMs: 20000, retry: { retries: 1, baseDelayMs: 3000, maxWaitMs: 10000 } });
  return { state: read.state, data: read.data };
}
const publishedRead = {};
for (const [kind, relative] of Object.entries(EXPIRY_GUARD_FILES)) publishedRead[kind] = await readPublished(relative);
const published = describePublished(publishedRead, now);

const decision = decideExpiryGuard({
  event: argValue("--event"),
  dryRun: argValue("--dry-run"),
  removeRequested: argValue("--remove"),
  publishDeploy: argValue("--publish-deploy"),
  stale: argValue("--stale"),
  newsBlock: argValue("--news-block"),
  calendarBlock: argValue("--calendar-block"),
  auditBlock: argValue("--audit-block"),
  auditStatus: argValue("--audit-status"),
  published,
});

// 2) この回の公開物を決まりに合わせる（公開する回・強制する回だけ。公開しない回は手元のファイルに触れない）
let plan = null;
let restored = false;
if (decision.deploy || decision.force) {
  const readLocal = async (relative) => {
    const file = path.join(REPO, relative);
    if (!existsSync(file)) return null;
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      return { broken: true };
    }
  };
  const local = {};
  for (const [kind, relative] of Object.entries(EXPIRY_GUARD_FILES)) local[kind] = await readLocal(relative);
  const fileOf = (kind) => path.join(REPO, EXPIRY_GUARD_FILES[kind]);
  // 強制した回で手元に出演図鑑が無い（YouTube の取得に失敗して「前のまま」と決めた回）→ 公開中の分が27日未満なら入れ直す（題は表示しない）
  const candidate = publishedRead.appearances?.data;
  if (shouldRestorePublishedAppearances({ decision, localAppearances: local.appearances, publishedRead: publishedRead.appearances, now }) && !isYoutubeDataExpired(candidate, now) && validateYoutubePublishedData(candidate, { now }).ok) {
    await writeFile(fileOf("appearances"), JSON.stringify(candidate), "utf8");
    local.appearances = candidate;
    restored = true;
  }
  plan = planLocalCleanup(local, { now, mode: decision.mode });
  if (plan.appearances.action === "remove") await rm(fileOf("appearances"), { force: true });
  if (plan.stats.action === "remove") await rm(fileOf("stats"), { force: true });
  if (plan.stats.action === "trim") {
    // 抜いたあとも、アプリの検査に通る形か確かめる（通らなければファイルごと外す＝アプリは「準備中」）
    if (validateOfficialVideoStats(plan.stats.data, { now }).ok) await writeFile(fileOf("stats"), JSON.stringify(plan.stats.data), "utf8");
    else {
      await rm(fileOf("stats"), { force: true });
      plan.stats = { ...plan.stats, action: "remove" };
    }
  }
  if (plan.feed.action === "strip") {
    // 索引は公式サイトの項目も持つので、ファイルごとは外さない。形が崩れたときだけ外す（次の実行で作り直す）
    if (validateAutoFeed(plan.feed.data, { now }).ok) await writeFile(fileOf("feed"), JSON.stringify(plan.feed.data), "utf8");
    else await rm(fileOf("feed"), { force: true });
  }
}

const summary = describeGuardSummary({ decision, published, plan, restored });
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`, "utf8");
const issueText = describeGuardForIssue({ decision, published, runUrl: process.env.RUN_URL ?? "" });
if (issueText && reportFile) await appendFile(reportFile, issueText, "utf8");
await setOutput({ force: decision.force ? "true" : "false", alert: decision.alert ? "true" : "false", mode: decision.mode, deploy: decision.deploy || decision.force ? "true" : "false" });
