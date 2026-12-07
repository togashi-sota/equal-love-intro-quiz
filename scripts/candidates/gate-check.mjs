// 定期実行の gate（ワークフローの gate の仕事から呼ぶ。2026-12-08 v444 ops・本番には未適用の候補）
// 使い方：node scripts/candidates/gate-check.mjs --event schedule --site https://togashi-sota.github.io/equal-love-intro-quiz
// - 公開中の4つのファイルを読んで gateCore.decideGate で判定し、GITHUB_OUTPUT に skip=true|false を書く。
// - どこかで失敗したら（読めない・壊れている・このスクリプト自体の失敗）、skip=false（動かす）。止めるのは「全部正常」と分かったときだけ。
// - 読むのは自分の公開サイトだけ（公式サイト・YouTube には行かない）。一時的な失敗は fetchRetry で最大2回やり直す。
import { appendFile } from "node:fs/promises";
import { decideGate, describeGate } from "./gateCore.mjs";
import { fetchWithRetry } from "../lib/fetchRetry.mjs";

const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const eventName = argValue("--event") ?? process.env.EVENT_NAME ?? "";
const site = (argValue("--site") ?? "https://togashi-sota.github.io/equal-love-intro-quiz").replace(/\/$/, "");
// gate は早く終わってほしいので、待ちは短め（5秒→10秒）
const RETRY = { retries: 2, baseDelayMs: Number(process.env.GATE_RETRY_BASE_MS ?? 5000), maxWaitMs: 30000 };

async function output(skip, text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${text}\n`, "utf8").catch(() => {});
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `skip=${skip ? "true" : "false"}\n`, "utf8");
}

async function readJson(name) {
  try {
    const { response } = await fetchWithRetry(`${site}/data/${name}`, () => ({ headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) }), RETRY);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

try {
  if (eventName !== "schedule") {
    await output(false, `gate：合図が定期実行ではない（${eventName || "不明"}）ので、いつも動かす`);
  } else {
    const [feed, news, calendar, youtube] = await Promise.all(["auto-feed.json", "official-news.json", "official-schedule.json", "youtube-appearances.json"].map(readJson));
    const result = decideGate({ eventName, feed, news, calendar, youtube, now: new Date() });
    await output(result.skip, describeGate(result));
  }
} catch (error) {
  await output(false, `gate：判定の途中で失敗したので、止めずに動かす（${error?.message ?? error}）`);
}
