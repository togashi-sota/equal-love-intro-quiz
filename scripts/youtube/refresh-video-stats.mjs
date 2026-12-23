// 「MV・公式動画図鑑」の再生回数を YouTube Data API v3 で取り直し、data/official-video-stats.json を作る（2026-12-23 v460 mv9 新設）。
// GitHub Actions でも手元でも同じものを動かす。【本番のワークフローにはまだ入れていない】（入れ方の案：C:\EqualLove-ai-lab\v460\mv9\proposals\）
//
// 使い方：
//   node scripts/youtube/refresh-video-stats.mjs --previous-url <公開中の data/official-video-stats.json>   … 取り直す（約6ユニット）
//   追加：--previous-file <ファイル>（前のデータ）／--dry-run（書き出さない）／--force（前の取得から6時間たっていなくても取る）
//
// 使う API：videos.list（part=statistics,status,snippet。1回 1ユニット・50本まで）。図鑑の動画は約270本なので1回の更新で約6ユニット
//   （1日の無料の枠は 10,000 ユニット。今の YouTube 出演図鑑の更新は1回約86ユニット）。
// 書き出すのは data/official-video-stats.json だけ（git に入れない。.gitignore 済み）。ほかのファイルには触れない。
// API キーは環境変数 YOUTUBE_API_KEY（GitHub の Secrets から渡す）。手元では C:\EqualLove-tools\youtube_api_key.txt の1行目。
//   キーは表示しない。エラーの表示にも URL・キーを入れない。出力の JSON にもキーは入らない（checkVideoStatsOutput で確かめる）。
// GITHUB_OUTPUT に ok（書き出したか）・fresh（新しく取れた数）・kept（前の数字を残した数）・unavailable（返ってこなかった数）を書く。
// 取得に失敗しても終了コードは 0（ほかの更新・公開を止めない）。
import { writeFile, mkdir, appendFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fetchWithRetry } from "../lib/fetchRetry.mjs";
import { readPreviousJson, readPreviousText, OWN_SITE_RETRY } from "../lib/previousData.mjs";
import { loadYoutubeApiKey } from "./fetch-youtube.mjs";
import { buildVideoStats, checkVideoStatsOutput, isAllowedVideoStatsOutput, isRecentEnough, estimateUnits, VIDEO_STATS_OUTPUT } from "./videoStatsCore.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const { listAllOfficialVideos } = await import(pathToFileURL(path.join(REPO, "js/officialVideos.js")).href);

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}
const previousUrl = argValue("--previous-url");
const previousFile = argValue("--previous-file");
const dryRun = process.argv.includes("--dry-run");
const force = process.argv.includes("--force");
if (!isAllowedVideoStatsOutput(VIDEO_STATS_OUTPUT)) throw new Error("書き出し先が決まりと違う");
const outFile = path.join(REPO, VIDEO_STATS_OUTPUT);

async function setOutput(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

async function loadPrevious() {
  if (previousFile && existsSync(previousFile)) return readPreviousText(await readFile(previousFile, "utf8"));
  if (previousUrl) return readPreviousJson(previousUrl, { retry: OWN_SITE_RETRY, timeoutMs: 20000 });
  return { state: "absent", data: null };
}

// videos.list を50本ずつ。失敗したら null（理由を返す）。URL・キーは出さない
async function fetchItems(apiKey, ids) {
  const items = [];
  for (let start = 0; start < ids.length; start += 50) {
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "statistics,status,snippet");
    url.searchParams.set("id", ids.slice(start, start + 50).join(","));
    url.searchParams.set("maxResults", "50");
    url.searchParams.set("key", apiKey);
    let response;
    try {
      ({ response } = await fetchWithRetry(url, () => ({ headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) }), { retries: 2, baseDelayMs: 5000, maxWaitMs: 60000 }));
    } catch (error) {
      return { items: null, error: `通信の失敗（${error?.cause?.code ?? error?.name ?? "不明"}）` };
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return { items: null, error: `videos.list が ${response.status} ${body?.error?.errors?.[0]?.reason ?? ""}`.trim() };
    // 使うのは ID・公開状態・公開日・再生回数だけ（題名・説明・サムネイルは持たない）
    (body.items ?? []).forEach((item) =>
      items.push({ id: item.id, status: { privacyStatus: item.status?.privacyStatus ?? null }, snippet: { publishedAt: item.snippet?.publishedAt ?? null }, statistics: { viewCount: item.statistics?.viewCount ?? null } })
    );
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return { items, error: null };
}

const now = new Date();
const wantedIds = [...new Set(listAllOfficialVideos().map((video) => video.id))];
const previousRead = await loadPrevious();
const previous = previousRead?.data ?? null;
console.log(`前のデータ：${previousRead?.state ?? "absent"}`);

let items = null;
let fetchError = null;
if (!force && isRecentEnough(previous, now)) {
  fetchError = "前の取得から6時間たっていないので、API を呼ばずに前のデータを使う";
} else {
  const { key } = await loadYoutubeApiKey();
  if (!key) fetchError = "API キーが無い（Secrets の YOUTUBE_API_KEY）";
  else {
    console.log(`取りに行く動画：${wantedIds.length}本（約${estimateUnits(wantedIds.length)}ユニット）`);
    ({ items, error: fetchError } = await fetchItems(key, wantedIds));
  }
}
if (fetchError) console.log(`新しい数字は取らない：${fetchError}`);

const { data, report } = buildVideoStats({ wantedIds, items, previous, now, fetchError });
console.log(`結果：新しく取れた ${report.fresh}・前の数字を残した ${report.keptPrevious}・30日を過ぎて捨てた ${report.droppedExpired}・返ってこない ${report.unavailable}・数字なし ${report.hiddenCount}・限定公開（数えない） ${report.unlisted}`);
if (report.suspicious.length) console.log(`前より大きく減った（使わなかった）：${report.suspicious.map((entry) => entry.id).join(", ")}`);

let ok = false;
if (data) {
  const check = checkVideoStatsOutput(data, { now });
  if (!check.ok) console.log(`検査に通らないので書き出さない：${check.errors.join("／")}`);
  else if (dryRun) console.log("dry-run：書き出さない");
  else {
    await mkdir(path.dirname(outFile), { recursive: true });
    await writeFile(outFile, JSON.stringify(data), "utf8");
    ok = true;
    console.log(`書き出し：${VIDEO_STATS_OUTPUT}（${Object.keys(data.videos).length}本・最後の取得 ${data.fetchedAt}・期限 ${data.expiresAt}）`);
  }
} else {
  console.log("使える数字が1つも無いので、書き出さない（アプリは「再生回数は準備中」と出す）");
}
await setOutput({ ok: ok ? "true" : "false", fresh: report.fresh, kept: report.keptPrevious, unavailable: report.unavailable });
