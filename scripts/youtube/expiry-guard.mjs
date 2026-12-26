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
//   【v466 wf13】
//   - restore（この回の版は出せないので、最後に正常に公開した版の控えから外した公開を試す＝scripts/youtube/safe-copy.mjs restore）・
//     days_left（公開中の YouTube のデータの期限〈取得から30日〉まで、いちばん近いもので あと何日。無ければ空）も書く
//   - この回の版を公開する回（deploy・force）は、公開の直前に、公開物の YouTube のデータが本物の取得の形か確かめる
//     （tools/data-check/fakeDataChecks.mjs の checkPublishedApiData。撮影用・架空の印・知らない動画 ID・おかしな日時は外す。外したら知らせる）
//   - アプリの検査（js/ の validate*）は、この回の版を公開する回だけ読む（この回の版の js/data が壊れている日〈点検が止めた日〉でも、判断と restore の出力まで届くように）
// 書くのは data/youtube-appearances.json・data/official-video-stats.json・data/auto-feed.json（消す・項目を抜くだけ）と、--report のファイルだけ。
// 失敗しても終了コード 1 で終わるだけ（ワークフローの側が「強制しない・知らせる」に倒す）。
import { readFile, writeFile, rm, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readPreviousJson, cacheBustedUrl } from "../lib/previousData.mjs";
import { EXPIRY_GUARD_FILES, decideExpiryGuard, describePublished, planLocalCleanup, shouldRestorePublishedAppearances, describeGuardSummary, describeGuardForIssue } from "./expiryGuard.mjs";
import { daysLeftOf } from "./safeCopyCore.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const importRepo = (file) => import(pathToFileURL(path.join(REPO, file)).href);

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
// 【v466 wf13】公開の直前の、YouTube のデータの本物の確かめで外したもの（数と理由だけ。題・再生回数は書かない）
const fakeRemoved = [];
if (decision.deploy || decision.force) {
  // この回の版を公開する回だけ、アプリの検査を読む（v465 までは最初に読んでいた）
  const { validateAutoFeed } = await importRepo("js/autoFeedCore.js");
  const { validateOfficialVideoStats, listAllOfficialVideos } = await importRepo("js/officialVideos.js");
  const { validateYoutubePublishedData, isYoutubeDataExpired } = await importRepo("js/youtubeAppearanceData.js");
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

  // 3) 【v466 wf13】公開の直前に、公開物の YouTube のデータが本物の取得の形か確かめる（撮影用・架空のデータが本番に混ざらない）。
  //    外すだけ（新しい数字・題は作らない）。出演図鑑・再生回数は、印が本物でなければファイルごと外す（アプリは「準備中」）。
  //    再生回数の知らない動画 ID・おかしな日時の数字と、索引の YouTube でない・日時のおかしい MV の項目は、その項目だけ外す
  const fake = await importRepo("tools/data-check/fakeDataChecks.mjs").catch(() => null);
  if (!fake?.checkPublishedApiData) {
    fakeRemoved.push("YouTube のデータの本物の確かめの道具（tools/data-check/fakeDataChecks.mjs）が読めない（確かめずに公開する）");
  } else {
    const current = {};
    for (const [kind, relative] of Object.entries(EXPIRY_GUARD_FILES)) current[kind] = await readLocal(relative);
    if (current.appearances) {
      const checked = fake.checkPublishedApiData("appearances", current.appearances, { now });
      if (!checked.ok) {
        await rm(fileOf("appearances"), { force: true });
        fakeRemoved.push(`出演図鑑をファイルごと外した（${checked.errors.slice(0, 2).join("・")}）`);
      }
    }
    if (current.stats) {
      const checked = fake.checkPublishedApiData("stats", current.stats, { now, knownVideoIds: listAllOfficialVideos().map((video) => video.id) });
      if (!checked.ok) {
        await rm(fileOf("stats"), { force: true });
        fakeRemoved.push(`再生回数をファイルごと外した（${checked.errors.slice(0, 2).join("・")}）`);
      } else if (checked.dropIds.length) {
        const videos = Object.fromEntries(Object.entries(current.stats.videos).filter(([id]) => !checked.dropIds.includes(id)));
        const times = Object.values(videos).map((entry) => Date.parse(entry.fetchedAt));
        const data = times.length ? { ...current.stats, videos, fetchedAt: new Date(Math.max(...times)).toISOString(), expiresAt: new Date(Math.min(...times) + 30 * 24 * 60 * 60 * 1000).toISOString() } : null;
        if (data && validateOfficialVideoStats(data, { now }).ok) {
          await writeFile(fileOf("stats"), JSON.stringify(data), "utf8");
          fakeRemoved.push(`再生回数の ${checked.dropIds.length}本を外した（アプリが知らない動画 ID・日時がおかしい。動画 ID：${checked.dropIds.slice(0, 5).join(", ")}${checked.dropIds.length > 5 ? " ほか" : ""}）`);
        } else {
          await rm(fileOf("stats"), { force: true });
          fakeRemoved.push(`再生回数をファイルごと外した（${checked.dropIds.length}本を外すと形が崩れる）`);
        }
      }
    }
    if (current.feed && !current.feed.broken) {
      const checked = fake.checkPublishedApiData("feed", current.feed, { now });
      if (checked.dropKeys.length) {
        const data = { ...current.feed, items: current.feed.items.filter((item) => item?.kind !== "mv" || !checked.dropKeys.includes(String(item?.key ?? ""))) };
        if (validateAutoFeed(data, { now }).ok) await writeFile(fileOf("feed"), JSON.stringify(data), "utf8");
        else await rm(fileOf("feed"), { force: true });
        fakeRemoved.push(`索引の MV の項目 ${checked.dropKeys.length}件を外した（YouTube の動画でない・日時がおかしい）`);
      }
    }
  }
}

const fakeLine = fakeRemoved.length ? `。公開の直前の YouTube のデータの本物の確かめ：${fakeRemoved.join("／")}` : "";
const summary = `${describeGuardSummary({ decision, published, plan, restored })}${fakeLine}`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`, "utf8");
let issueText = describeGuardForIssue({ decision, published, runUrl: process.env.RUN_URL ?? "" });
if (fakeRemoved.length) {
  issueText += ["", "## 公開物の YouTube のデータに、本物の取得の形でないものがありました（外して公開します）", "", ...fakeRemoved.map((line) => `- ${line}`),
    "- 撮影・試験の架空のデータが data/ に残っていないか、前の公開物（公開中のサイト）に混ざっていないかを確かめてください（tools/data-check/README.md の「架空のデータ」）。", ""].join("\n");
}
if (issueText && reportFile) await appendFile(reportFile, issueText, "utf8");
const daysLeft = daysLeftOf(published);
await setOutput({
  force: decision.force ? "true" : "false",
  restore: decision.restore ? "true" : "false",
  alert: decision.alert || fakeRemoved.length ? "true" : "false",
  mode: decision.mode,
  deploy: decision.deploy || decision.force ? "true" : "false",
  days_left: daysLeft === null ? "" : String(daysLeft),
});
