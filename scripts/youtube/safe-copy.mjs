// 公開物の控え（YouTube API のデータを含まない）を作る・期限の日にその控えから公開物を作り直す（2026-12-26 v466 wf13 新設・本人の依頼【5】）。
// 判断は scripts/youtube/safeCopyCore.mjs（テストあり）。ここは読む・書く・取りに行くだけ。.github/workflows/deploy-pages.yml の2つの手順から呼ぶ。
//
// 使い方：
//   node scripts/youtube/safe-copy.mjs make --out <控えのフォルダ>
//     この回の公開物（リポジトリのフォルダ。dev・tests・tests.html・scripts と「.」で始まる名前は数えない）から、
//     git に入っていないファイル（最新情報・カレンダー・索引〈MV の項目を外す〉）と、全ファイルの指紋の一覧（manifest.json）を <控えのフォルダ> に書く。
//     出演図鑑・再生回数（YouTube API のデータ）は入れない。GITHUB_OUTPUT に ready=true|false
//   node scripts/youtube/safe-copy.mjs restore --site <公開中のサイト> --repo <owner/name> --mode <trim|remove-all> --site-out <公開物を作るフォルダ>
//     [--report <Issue の本文>] [--alert-on-success <true|false>（できたときも知らせるか。期限の守りの alert を渡す）]
//     1. GitHub の API で成果物 pages-safe-copy を新しい順に探す（成功した公開の実行のものだけ。GH_TOKEN が要る：actions: read）
//     2. 取り出して確かめる（manifest.json・指紋・API のデータが無い・ファイルの数・index.html と sw.js）
//     3. 控えのコミットを git から作り直し（一時の index を使う。リポジトリの index・作業のフォルダは変えない）、控えのファイルを置き、指紋が全部同じか確かめる
//     4. 公開中のサイトと同じ版か確かめる（index.html・sw.js・最新情報・カレンダー・索引〈MV の項目を外した形〉）
//     5. 公開中の YouTube のデータのうち、取得から27日未満の分だけを戻す（trim。remove-all は戻さない）。架空の印・知らない動画 ID は戻さない。
//        戻すデータの検査は、作り直した版（控えのコミット）の js/ の validate* で行う（公開されるのはその版のアプリ。この回の版の js/data が壊れていても動く）
//     控えは、この回にはもう一度残さない（控えのコミットとこの回のコミットが違うので、次の回の確かめに通らない。控えから戻す日が続くのは、
//     公開中の YouTube のデータが全部27日以上になって外れるまで＝控えを作った公開から およそ28日以内。控えは35日残る）
//     GITHUB_OUTPUT に ready=true|false・alert=true|false。Summary に数の1行。--report に結果の節（できなかったときは「手動の対応が要る」）
//   node scripts/youtube/safe-copy.mjs restore-test --site <公開中のサイト> --repo <owner/name>（v467 wf14）
//     戻しの試しだけ（公開しない）。いちばん新しい使える控えから restore と同じ道で作り直し（YouTube のデータは戻さない）、
//     控えの一覧の全ファイルを公開中のサイトと指紋で比べる。結果は Summary にだけ（数とパス）。GITHUB_OUTPUT に ok=true|false。戻せないときは終了コード 2
// 失敗しても終了コードは 0（ready=false）。思いがけない落ち方のときだけ 1（ワークフローの側が ready=false・alert=true を書く）。
// 鍵・トークンの値は表示しない・書かない。題・再生回数は表示しない（Summary・Issue は数だけ）。
import { readFile, writeFile, appendFile, mkdir, rm, readdir, mkdtemp, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fetchWithRetry } from "../lib/fetchRetry.mjs";
import { cacheBustedUrl } from "../lib/previousData.mjs";
import * as core from "./safeCopyCore.mjs";
import { EXPIRY_GUARD_FILES, describePublished, planLocalCleanup } from "./expiryGuard.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const importRepo = (file) => import(pathToFileURL(path.join(REPO, file)).href);
const args = process.argv.slice(2);
const command = args[0];
const argValue = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] ?? "" : "";
};
const now = new Date();
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const slash = (file) => file.replace(/\\/g, "/");
const firstLine = (problem) => String(problem?.message ?? problem).split("\n")[0].slice(0, 300);

async function setOutput(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}
async function summary(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${line}\n`, "utf8");
}

// 公開物に入るファイルの一覧と指紋（isPublishedPath のものだけ。除くフォルダには入らない）
async function listPublished(root) {
  const out = [];
  const walk = async (relative) => {
    const entries = await readdir(path.join(root, relative), { withFileTypes: true });
    for (const entry of entries) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (!core.isPublishedPath(child)) continue;
      if (entry.isDirectory()) await walk(child);
      else if (entry.isFile()) {
        const buffer = await readFile(path.join(root, child));
        out.push({ path: child, size: buffer.length, sha256: sha256(buffer) });
      }
    }
  };
  await walk("");
  return out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
const asMap = (list) => Object.fromEntries(list.map((file) => [file.path, { size: file.size, sha256: file.sha256 }]));
const git = (gitArgs, options = {}) => execFileSync("git", ["-c", "gc.auto=0", ...gitArgs], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], ...options });

// ---------------------------------------------------------------- make
async function make() {
  const out = argValue("--out");
  if (!out) throw new Error("--out が無い");
  const fail = async (reasons) => {
    await rm(out, { recursive: true, force: true });
    await summary(`公開物の控え（YouTube API のデータを含まない）は作らなかった：${reasons.slice(0, 3).join("／")}（この回の公開は続ける。前の控えは残る）`);
    await setOutput({ ready: "false" });
  };
  let tracked;
  try {
    tracked = new Set(git(["ls-files", "-z"]).split("\0").filter(Boolean));
  } catch (problem) {
    return fail([`git の一覧を読めない（${firstLine(problem)}）`]);
  }
  const sha = process.env.GITHUB_SHA || git(["rev-parse", "HEAD"]).trim();
  const publishFiles = await listPublished(REPO);
  // 控えに入れる形（索引は MV の項目を外す）
  const storedHashes = {};
  const storedBodies = {};
  let feedMvRemoved = 0;
  for (const file of core.SAFE_COPY_STORED_FILES) {
    const full = path.join(REPO, file);
    if (!existsSync(full)) continue;
    let body = await readFile(full);
    if (file === core.SAFE_COPY_FEED_FILE) {
      let feed;
      try {
        feed = JSON.parse(body.toString("utf8"));
      } catch {
        return fail(["索引（data/auto-feed.json）が JSON として読めない"]);
      }
      const stripped = core.stripFeedForSafeCopy(feed);
      feedMvRemoved = stripped.removed;
      body = Buffer.from(JSON.stringify(stripped.data), "utf8");
    }
    storedBodies[file] = body;
    storedHashes[file] = { size: body.length, sha256: sha256(body) };
  }
  const plan = core.planSafeCopy({ publishFiles, tracked, storedHashes, sha, runId: process.env.GITHUB_RUN_ID || "local", createdAt: now.toISOString(), feedMvRemoved });
  if (!plan.ok) return fail(plan.errors);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const file of plan.stored) {
    await mkdir(path.dirname(path.join(out, file)), { recursive: true });
    await writeFile(path.join(out, file), storedBodies[file]);
  }
  await writeFile(path.join(out, core.SAFE_COPY_MANIFEST), `${JSON.stringify(plan.manifest)}\n`, "utf8");
  const bytes = plan.stored.reduce((sum, file) => sum + storedBodies[file].length, 0);
  await summary(`公開物の控え（YouTube API のデータを含まない・${core.SAFE_COPY_RETENTION_DAYS}日残す）：公開物 ${plan.manifest.fileCount}ファイルの指紋と、git に無い ${plan.stored.length}ファイル（${Math.round(bytes / 1024)} KB。索引の MV の項目 ${feedMvRemoved}件を外した）。出演図鑑・再生回数は入れない`);
  await setOutput({ ready: "true" });
}

// ---------------------------------------------------------------- restore
const GITHUB_API = process.env.SAFE_COPY_GITHUB_API || "https://api.github.com";
const RETRY = Object.freeze({ retries: 1, baseDelayMs: 3000, maxWaitMs: 10000 });
async function githubApi(pathname, { binary = false } = {}) {
  const token = process.env.GH_TOKEN || "";
  if (!token) throw new Error("GH_TOKEN が無い（成果物を取り出すには actions: read の権限のトークンが要る）");
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  // 成果物の zip は「302 で一時的な URL（1分で切れる）へ移る」形（GitHub Docs「Download an artifact」）。
  // 移った先へトークンを送らないよう、移動は自分で行い、移った先はトークンなしで読む
  const { response } = await fetchWithRetry(`${GITHUB_API}${pathname}`, () => ({ headers, redirect: binary ? "manual" : "follow", signal: AbortSignal.timeout(60000) }), RETRY);
  if (binary && response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location) throw new Error(`GitHub の API が HTTP ${response.status} で、移る先が無い`);
    const moved = (await fetchWithRetry(location, () => ({ signal: AbortSignal.timeout(120000) }), RETRY)).response;
    if (!moved.ok) throw new Error(`成果物の zip を読めない（HTTP ${moved.status}）`);
    return Buffer.from(await moved.arrayBuffer());
  }
  if (!response.ok) throw new Error(`GitHub の API が HTTP ${response.status}（${pathname.split("?")[0]}）`);
  return binary ? Buffer.from(await response.arrayBuffer()) : response.json();
}

// 公開中のサイトのファイル（キャッシュを通さない URL。やり直しは1回まで）。戻り値：{ state, body }
async function readLive(site, relative) {
  try {
    const { response } = await fetchWithRetry(cacheBustedUrl(`${site}/${relative}`, now.getTime()), () => ({ signal: AbortSignal.timeout(30000) }), { retries: 1, baseDelayMs: 3000, maxWaitMs: 10000 });
    if (response.status === 404 || response.status === 410) return { state: "absent", body: null };
    if (!response.ok) return { state: "unreadable", body: null };
    return { state: "ok", body: Buffer.from(await response.arrayBuffer()) };
  } catch {
    return { state: "unreadable", body: null };
  }
}
const parseJson = (buffer) => {
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    return null;
  }
};

async function listFilesIn(root) {
  const out = [];
  const walk = async (relative) => {
    for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(child);
      else out.push(child);
    }
  };
  await walk("");
  return out;
}

// 1つの控えを試す。できれば { ok: true, manifest, counts }、だめなら { ok: false, reasons }
async function tryCandidate({ artifact, site, mode, siteOut, work, live, publishedRead }) {
  const reasons = [];
  const dir = path.join(work, `artifact-${artifact.id}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  // 2. 取り出す（zip。unzip で開く）
  let zipBody;
  try {
    zipBody = await githubApi(`/repos/${argValue("--repo")}/actions/artifacts/${artifact.id}/zip`, { binary: true });
  } catch (problem) {
    return { ok: false, reasons: [`控え（成果物 ${artifact.id}）を取り出せない：${firstLine(problem)}`] };
  }
  const zipFile = path.join(work, `artifact-${artifact.id}.zip`);
  await writeFile(zipFile, zipBody);
  try {
    execFileSync("unzip", ["-q", "-o", zipFile, "-d", dir], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (problem) {
    return { ok: false, reasons: [`控え（成果物 ${artifact.id}）の zip を開けない（壊れている）：${firstLine(problem)}`] };
  }
  const entries = await listFilesIn(dir);
  const manifest = existsSync(path.join(dir, core.SAFE_COPY_MANIFEST)) ? parseJson(await readFile(path.join(dir, core.SAFE_COPY_MANIFEST))) : null;
  const storedFiles = {};
  for (const file of Array.isArray(manifest?.stored) ? manifest.stored : []) {
    if (!core.SAFE_COPY_STORED_FILES.includes(file) || !existsSync(path.join(dir, file))) continue;
    const body = await readFile(path.join(dir, file));
    storedFiles[file] = { size: body.length, sha256: sha256(body), ...(file === core.SAFE_COPY_FEED_FILE ? { mvItems: core.countMvItems(parseJson(body)) } : {}) };
  }
  const verifyErrors = core.verifySafeCopy({ manifest, entries, storedFiles, now });
  if (verifyErrors.length) return { ok: false, reasons: verifyErrors.map((reason) => `控え（成果物 ${artifact.id}）：${reason}`) };
  if (manifest.sha !== artifact.workflow_run?.head_sha) return { ok: false, reasons: [`控え（成果物 ${artifact.id}）のコミットが実行のコミットと違う`] };
  // 4. 公開中のサイトと同じ版か（作り直す前に。違えば git の取り寄せもしない）
  const liveErrors = core.compareWithLive({ manifest, live });
  if (liveErrors.length) return { ok: false, reasons: liveErrors.map((reason) => `控え（成果物 ${artifact.id}・コミット ${manifest.sha.slice(0, 7)}）：${reason}`) };
  // 3. 控えのコミットを作り直す（一時の index。リポジトリの index・作業のフォルダは変えない）
  try {
    try {
      git(["cat-file", "-e", `${manifest.sha}^{commit}`]);
    } catch {
      git(["fetch", "--depth=1", "--no-tags", "origin", manifest.sha], { timeout: 180000 });
    }
    await rm(siteOut, { recursive: true, force: true });
    await mkdir(siteOut, { recursive: true });
    const env = { ...process.env, GIT_INDEX_FILE: path.join(work, "safe-copy-index") };
    git(["read-tree", manifest.sha], { env });
    git([`--work-tree=${siteOut}`, "checkout-index", "-a", "-f"], { env });
  } catch (problem) {
    return { ok: false, reasons: [`控えのコミット ${manifest.sha.slice(0, 7)} を git から作り直せない：${firstLine(problem)}`] };
  }
  // 公開しない場所（dev・tests・tests.html・scripts と「.」で始まる名前）と、git に入っていた YouTube のデータを消す
  for (const entry of await readdir(siteOut)) {
    if (!core.isPublishedPath(entry)) await rm(path.join(siteOut, entry), { recursive: true, force: true });
  }
  for (const file of core.SAFE_COPY_API_FILES) await rm(path.join(siteOut, file), { force: true });
  for (const file of manifest.stored) {
    await mkdir(path.dirname(path.join(siteOut, file)), { recursive: true });
    await cp(path.join(dir, file), path.join(siteOut, file));
  }
  const rebuilt = asMap(await listPublished(siteOut));
  const compared = core.compareFileLists(manifest.files, rebuilt);
  if (!compared.same) {
    return { ok: false, reasons: [`作り直した版が控えの指紋と違う（無い ${compared.missing.length}・余分 ${compared.extra.length}・違う ${compared.changed.length}。例 ${[...compared.missing, ...compared.extra, ...compared.changed].slice(0, 3).join("・")}）`] };
  }
  // 5. 公開中の YouTube のデータのうち、取得から27日未満の分だけを戻す（trim）。架空の印・知らない動画 ID は戻さない
  let counts = { appearances: "無し", stats: 0, mvItems: 0 };
  if (mode !== "remove-all") {
    try {
      // 本物の確かめはこの回の道具（依存の無い1つのファイル）。アプリの検査は作り直した版のもの（公開されるのはその版のアプリ）
      const fake = await importRepo("tools/data-check/fakeDataChecks.mjs");
      const importBuilt = (file) => import(pathToFileURL(path.join(siteOut, file)).href);
      const { validateYoutubePublishedData, isYoutubeDataExpired } = await importBuilt("js/youtubeAppearanceData.js");
      const { validateOfficialVideoStats, listAllOfficialVideos } = await importBuilt("js/officialVideos.js");
      const { validateAutoFeed } = await importBuilt("js/autoFeedCore.js");
      const local = {
        appearances: publishedRead.appearances.state === "ok" ? publishedRead.appearances.data : null,
        stats: publishedRead.stats.state === "ok" ? publishedRead.stats.data : null,
        feed: publishedRead.feed.state === "ok" ? publishedRead.feed.data : null,
      };
      const plan = planLocalCleanup(local, { now, mode: "trim" });
      if (plan.appearances.action === "keep" && !isYoutubeDataExpired(local.appearances, now) && validateYoutubePublishedData(local.appearances, { now }).ok && fake.checkPublishedApiData("appearances", local.appearances, { now }).ok) {
        await writeFile(path.join(siteOut, core.SAFE_COPY_API_FILES[0]), JSON.stringify(local.appearances), "utf8");
        counts.appearances = `${Array.isArray(local.appearances.videos) ? local.appearances.videos.length : 0}本`;
      }
      const statsData = plan.stats.action === "keep" ? local.stats : plan.stats.action === "trim" ? plan.stats.data : null;
      if (statsData) {
        const checked = fake.checkPublishedApiData("stats", statsData, { now, knownVideoIds: listAllOfficialVideos().map((video) => video.id) });
        if (checked.ok) {
          const videos = Object.fromEntries(Object.entries(statsData.videos ?? {}).filter(([id]) => !checked.dropIds.includes(id)));
          const times = Object.values(videos).map((entry) => Date.parse(entry.fetchedAt));
          const data = times.length ? { ...statsData, videos, fetchedAt: new Date(Math.max(...times)).toISOString(), expiresAt: new Date(Math.min(...times) + 30 * 24 * 60 * 60 * 1000).toISOString() } : null;
          if (data && validateOfficialVideoStats(data, { now }).ok) {
            await writeFile(path.join(siteOut, core.SAFE_COPY_API_FILES[1]), JSON.stringify(data), "utf8");
            counts.stats = Object.keys(videos).length;
          }
        }
      }
      // 索引：公開中の索引（27日以上の MV の項目を抜いたもの）。MV の項目を外した形が控えと同じことは、4 で確かめた
      const feedData = plan.feed.action === "strip" ? plan.feed.data : local.feed;
      if (feedData && core.countMvItems(feedData) > 0) {
        const checked = fake.checkPublishedApiData("feed", feedData, { now });
        const kept = { ...feedData, items: feedData.items.filter((item) => item?.kind !== "mv" || !checked.dropKeys.includes(String(item?.key ?? ""))) };
        if (core.countMvItems(kept) > 0 && validateAutoFeed(kept, { now }).ok) {
          await writeFile(path.join(siteOut, core.SAFE_COPY_FEED_FILE), JSON.stringify(kept), "utf8");
          counts.mvItems = core.countMvItems(kept);
        }
      }
    } catch (problem) {
      // 戻すデータを確かめられない（検査を読めない など）→ YouTube のデータは戻さない（全部外した版にする＝決まりの安全な側。アプリは「準備中」）
      for (const file of core.SAFE_COPY_API_FILES) await rm(path.join(siteOut, file), { force: true });
      if (manifest.stored.includes(core.SAFE_COPY_FEED_FILE)) await cp(path.join(dir, core.SAFE_COPY_FEED_FILE), path.join(siteOut, core.SAFE_COPY_FEED_FILE));
      else await rm(path.join(siteOut, core.SAFE_COPY_FEED_FILE), { force: true });
      counts = { appearances: "無し", stats: 0, mvItems: 0, note: `戻すデータを確かめられないので、YouTube のデータは全部外した（${firstLine(problem)}）` };
    }
  }
  // 最後の確かめ：index.html と sw.js がある・数が合う・公開しない場所が無い・戻した YouTube のデータは27日未満
  const finalFiles = await listPublished(siteOut);
  const finalPaths = finalFiles.map((file) => file.path);
  const added = finalPaths.filter((file) => !manifest.files[file]);
  if (!core.SAFE_COPY_REQUIRED_FILES.every((file) => finalPaths.includes(file))) reasons.push("作った版に index.html か sw.js が無い");
  if (added.some((file) => !core.SAFE_COPY_API_FILES.includes(file))) reasons.push(`作った版に、控えに無いファイルがある（${added.slice(0, 3).join("・")}）`);
  if (finalPaths.length !== manifest.fileCount + added.length) reasons.push("作った版のファイルの数が合わない");
  // YouTube のデータ（2つのファイルと索引）のほかは、控えの版と1バイトも違わない（ほかのプログラム・データは公開中のまま）
  const finalMap = asMap(finalFiles);
  const otherChanged = Object.keys(manifest.files).filter((file) => file !== core.SAFE_COPY_FEED_FILE && (!finalMap[file] || finalMap[file].sha256 !== manifest.files[file].sha256));
  if (otherChanged.length) reasons.push(`作った版で、YouTube のデータのほかのファイルが変わった・消えた（${otherChanged.slice(0, 3).join("・")}）`);
  const leftovers = (await readdir(siteOut)).filter((entry) => !core.isPublishedPath(entry));
  if (leftovers.length) reasons.push(`公開しない場所が残っている（${leftovers.join("・")}）`);
  const finalRead = {};
  for (const [kind, relative] of Object.entries(EXPIRY_GUARD_FILES)) {
    const full = path.join(siteOut, relative);
    finalRead[kind] = existsSync(full) ? { state: "ok", data: parseJson(await readFile(full)) } : { state: "absent", data: null };
  }
  const finalAges = describePublished(finalRead, now);
  if (Object.values(finalAges).some((info) => info.overLimit)) reasons.push("作った版に、取得から27日以上の YouTube のデータが残っている");
  if (mode === "remove-all" && Object.values(finalAges).some((info) => info.present)) reasons.push("全部外す指示なのに、YouTube のデータが残っている");
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, manifest, counts };
}

async function restore() {
  const site = argValue("--site");
  const repo = argValue("--repo");
  const mode = argValue("--mode") === "remove-all" ? "remove-all" : "trim";
  const siteOut = argValue("--site-out");
  const report = argValue("--report");
  if (!site || !repo || !siteOut) throw new Error("--site・--repo・--site-out が要る");
  const work = await mkdtemp(path.join(process.env.RUNNER_TEMP || os.tmpdir(), "safe-copy-"));
  const reasons = [];
  let result = null;
  // 公開中の YouTube のデータ（期限まであと何日か・27日未満の分を戻すため。中身は表示しない）
  const publishedRead = {};
  for (const [kind, relative] of Object.entries(EXPIRY_GUARD_FILES)) {
    const read = await readLive(site, relative);
    publishedRead[kind] = read.state === "ok" ? (parseJson(read.body) ? { state: "ok", data: parseJson(read.body), body: read.body } : { state: "unreadable", data: null }) : { state: read.state, data: null };
  }
  const published = describePublished(publishedRead, now);
  try {
    // 公開中のサイト（同じ版か確かめるためのファイル）
    const live = {};
    for (const file of [...core.SAFE_COPY_REQUIRED_FILES, "data/official-news.json", "data/official-schedule.json"]) {
      const read = await readLive(site, file);
      live[file] = read.state === "ok" ? { state: "ok", sha256: sha256(read.body), size: read.body.length } : { state: read.state };
    }
    const feedRead = publishedRead.feed;
    if (feedRead.state === "ok") {
      const body = Buffer.from(JSON.stringify(core.stripFeedForSafeCopy(feedRead.data).data), "utf8");
      live[core.SAFE_COPY_FEED_FILE] = { state: "ok", sha256: sha256(body), size: body.length };
    } else live[core.SAFE_COPY_FEED_FILE] = { state: feedRead.state };
    // 1. 控えの候補（成功した公開の実行のもの・新しい順）
    let listed = [];
    try {
      listed = (await githubApi(`/repos/${repo}/actions/artifacts?name=${core.SAFE_COPY_ARTIFACT}&per_page=30`))?.artifacts ?? [];
    } catch (problem) {
      reasons.push(`控えの一覧を読めない：${firstLine(problem)}`);
    }
    const runs = {};
    for (const artifact of [...listed].sort((a, b) => (Date.parse(b?.created_at ?? "") || 0) - (Date.parse(a?.created_at ?? "") || 0)).slice(0, core.SAFE_COPY_MAX_CANDIDATES * 3)) {
      const id = artifact?.workflow_run?.id;
      if (!id || runs[String(id)] || String(id) === String(process.env.GITHUB_RUN_ID ?? "")) continue;
      try {
        runs[String(id)] = await githubApi(`/repos/${repo}/actions/runs/${id}`);
      } catch {
        // 読めない実行は候補にしない（chooseSafeCopyCandidates が「実行の結果を読めない」で外す）
      }
    }
    const { candidates, rejected } = core.chooseSafeCopyCandidates({ artifacts: listed, runs, currentRunId: process.env.GITHUB_RUN_ID ?? "", now });
    if (!listed.length && !reasons.length) reasons.push(`控え（成果物 ${core.SAFE_COPY_ARTIFACT}）が1つも無い（v466 より前の公開だけ・${core.SAFE_COPY_RETENTION_DAYS}日を過ぎて消えた）`);
    if (listed.length && !candidates.length) reasons.push(`使える控えが無い（${rejected.slice(0, 3).map((entry) => `成果物 ${entry.id}：${entry.reason}`).join("／")}）`);
    for (const artifact of candidates) {
      const tried = await tryCandidate({ artifact, site, mode, siteOut, work, live, publishedRead });
      if (tried.ok) {
        result = tried;
        break;
      }
      reasons.push(...tried.reasons);
    }
    if (!result) await rm(siteOut, { recursive: true, force: true });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const ok = Boolean(result);
  await summary(core.describeRestoreSummary({ ok, manifest: result?.manifest, reasons, counts: result?.counts }));
  if (report) await appendFile(report, core.describeRestoreForIssue({ ok, manifest: result?.manifest, reasons, published, runUrl: process.env.RUN_URL ?? "", mode }), "utf8");
  // できなかったときは必ず知らせる。できたときは、期限の守りが「知らせる」と決めた回（自動で外した＝取得・公開が長く止まっている印）だけ。
  // 手動の remove_youtube_data だけの回は知らせない（本人が決めたこと。v463 と同じ）
  const alertOnSuccess = argValue("--alert-on-success") === "true";
  await setOutput({ ready: ok ? "true" : "false", alert: !ok || alertOnSuccess ? "true" : "false" });
}

// ---------------------------------------------------------------- restore-test（v467 wf14）
// 戻しの試しだけ（公開しない）。本人の依頼 v467【6】「控えが存在するだけでなく、実際に復元できることを試験する」ための手動の実行（入力 safecopy_test）。
// - いちばん新しい使える控えを restore と同じ道（tryCandidate）で取り出して作り直す。YouTube のデータは戻さない（remove-all。公開中の API のデータは読まない・書かない）
// - そのうえで、控えの一覧の全ファイルを公開中のサイトから読み、作り直した版と1つずつ指紋で比べる（索引は MV の項目を外した形で比べる）
// - 結果は Summary にだけ書く（数・パス・指紋の頭だけ）。Issue は書かない・公開しない・成果物を残さない。GITHUB_OUTPUT に ok=true|false
const LIVE_COMPARE_PARALLEL = 8;
async function restoreTest() {
  const site = argValue("--site");
  const repo = argValue("--repo");
  if (!site || !repo) throw new Error("--site・--repo が要る");
  const work = await mkdtemp(path.join(process.env.RUNNER_TEMP || os.tmpdir(), "safe-copy-test-"));
  const siteOut = path.join(work, "site");
  const reasons = [];
  let result = null;
  let compared = null;
  try {
    // 公開中のサイトの「同じ版か」の確かめに使うファイル（restore と同じ。索引は MV の項目を外した形の指紋だけを持つ）
    const live = {};
    for (const file of [...core.SAFE_COPY_REQUIRED_FILES, "data/official-news.json", "data/official-schedule.json"]) {
      const read = await readLive(site, file);
      live[file] = read.state === "ok" ? { state: "ok", sha256: sha256(read.body), size: read.body.length } : { state: read.state };
    }
    const feedRead = await readLive(site, core.SAFE_COPY_FEED_FILE);
    const feedData = feedRead.state === "ok" ? parseJson(feedRead.body) : null;
    if (feedData) {
      const body = Buffer.from(JSON.stringify(core.stripFeedForSafeCopy(feedData).data), "utf8");
      live[core.SAFE_COPY_FEED_FILE] = { state: "ok", sha256: sha256(body), size: body.length };
    } else live[core.SAFE_COPY_FEED_FILE] = { state: feedRead.state === "ok" ? "unreadable" : feedRead.state };
    let listed = [];
    try {
      listed = (await githubApi(`/repos/${repo}/actions/artifacts?name=${core.SAFE_COPY_ARTIFACT}&per_page=30`))?.artifacts ?? [];
    } catch (problem) {
      reasons.push(`控えの一覧を読めない：${firstLine(problem)}`);
    }
    const runs = {};
    for (const artifact of [...listed].sort((a, b) => (Date.parse(b?.created_at ?? "") || 0) - (Date.parse(a?.created_at ?? "") || 0)).slice(0, core.SAFE_COPY_MAX_CANDIDATES * 3)) {
      const id = artifact?.workflow_run?.id;
      if (!id || runs[String(id)] || String(id) === String(process.env.GITHUB_RUN_ID ?? "")) continue;
      try {
        runs[String(id)] = await githubApi(`/repos/${repo}/actions/runs/${id}`);
      } catch {
        // 読めない実行は候補にしない
      }
    }
    const { candidates, rejected } = core.chooseSafeCopyCandidates({ artifacts: listed, runs, currentRunId: process.env.GITHUB_RUN_ID ?? "", now });
    if (!listed.length && !reasons.length) reasons.push(`控え（成果物 ${core.SAFE_COPY_ARTIFACT}）が1つも無い`);
    if (listed.length && !candidates.length) reasons.push(`使える控えが無い（${rejected.slice(0, 3).map((entry) => `成果物 ${entry.id}：${entry.reason}`).join("／")}）`);
    for (const artifact of candidates) {
      const tried = await tryCandidate({ artifact, site, mode: "remove-all", siteOut, work, live, publishedRead: {} });
      if (tried.ok) {
        result = { ...tried, artifactId: artifact.id, artifactBytes: artifact.size_in_bytes, expiresAt: artifact.expires_at };
        break;
      }
      reasons.push(...tried.reasons);
    }
    // 全ファイルを公開中のサイトと比べる（YouTube のデータのファイルは控えの一覧に無いので比べない）
    if (result) {
      const files = Object.keys(result.manifest.files);
      compared = { same: 0, differ: [], absent: [], unreadable: [] };
      let next = 0;
      const worker = async () => {
        while (next < files.length) {
          const file = files[next];
          next += 1;
          const read = file === core.SAFE_COPY_FEED_FILE ? feedRead : await readLive(site, file);
          if (read.state === "absent") {
            compared.absent.push(file);
            continue;
          }
          if (read.state !== "ok") {
            compared.unreadable.push(file);
            continue;
          }
          const liveHash = file === core.SAFE_COPY_FEED_FILE ? live[file].sha256 : sha256(read.body);
          const builtHash = sha256(await readFile(path.join(siteOut, file)));
          if (liveHash === builtHash) compared.same += 1;
          else compared.differ.push(file);
        }
      };
      await Promise.all(Array.from({ length: LIVE_COMPARE_PARALLEL }, worker));
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const ok = Boolean(result) && compared && compared.same === Object.keys(result.manifest.files).length;
  await summary(core.describeRestoreTestSummary({ ok, manifest: result?.manifest, reasons, compared, artifact: result ? { id: result.artifactId, bytes: result.artifactBytes, expiresAt: result.expiresAt } : null }));
  await setOutput({ ok: ok ? "true" : "false" });
  // 戻せないときは、手動の実行が赤（失敗）で終わるようにする（Actions の画面で気づけるように）。公開・控えには何の影響も無い
  if (!ok) process.exitCode = 2;
}

try {
  if (command === "make") await make();
  else if (command === "restore") await restore();
  else if (command === "restore-test") await restoreTest();
  else throw new Error("make か restore か restore-test を指定する");
} catch (problem) {
  console.error(`公開物の控えの手順が途中で終わった：${firstLine(problem)}`);
  process.exitCode = 1;
}
