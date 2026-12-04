// 確認待ちの候補を探す手順（2026-12-04新設。GitHub Actions の毎日の公開の中で、最新情報の手順のあとに動く）。
//
// 使い方：
//   node scripts/candidates/find-candidates.mjs --news-file data/official-news.json --out <候補の JSON> [--report <Issue の本文ファイル>]
//
// ・外へはアクセスしない（すでに取ってある data/official-news.json だけを読む）
// ・候補の JSON は公開しない場所（$RUNNER_TEMP）に書く。図鑑のデータには入れない
// ・新しい候補があれば、＝LOVE 最新情報の Issue の本文に「新しい候補 N件」として足す
// ・何が起きても終わりのコードは 0（ほかの更新を止めない）。結果は GITHUB_OUTPUT に found（新しい候補があるか）・count を書く

import { readFile, writeFile, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { buildReviewCandidates, collectRegisteredNewsNumbers, describeCandidatesForIssue } from "./candidatesCore.mjs";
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

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function setOutput(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

const newsFile = argValue("--news-file") ?? "data/official-news.json";
const outFile = argValue("--out");
const reportFile = argValue("--report");

try {
  if (!existsSync(newsFile)) {
    console.log("最新情報のデータが無いので、候補は探さない");
    await setOutput({ found: "false", count: "0" });
  } else {
    const newsData = JSON.parse(await readFile(newsFile, "utf8"));
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
    const registeredNumbers = collectRegisteredNewsNumbers([
      COMMERCIALS, MEMBER_ACTIVITIES, GROUP_ACTIVITIES, GOODS_ITEMS,
      LIVE_EVENTS, SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS, STAGE_PRODUCTIONS, VOICE_APPEARANCES,
      TV_APPEARANCE_RECORDS, HISTORY_EVENTS, ANNIVERSARY_EVENTS, DISCOGRAPHY,
    ]);
    const result = buildReviewCandidates({ newsData, registeredNumbers, today });
    if (outFile) await writeFile(outFile, `${JSON.stringify(result, null, 2)}\n`, "utf8");
    const newCount = result.candidates.filter((candidate) => candidate.isNew).length;
    console.log(`候補 ${result.candidates.length}件（新しい候補 ${newCount}件）`);
    const text = describeCandidatesForIssue(result);
    if (text && reportFile) await appendFile(reportFile, text, "utf8");
    await setOutput({ found: newCount > 0 && Boolean(reportFile) ? "true" : "false", count: String(newCount) });
  }
} catch (error) {
  console.log(`候補を探す途中で失敗しました（${error?.message ?? error}）。ほかの更新は続けます`);
  await setOutput({ found: "false", count: "0" });
}
