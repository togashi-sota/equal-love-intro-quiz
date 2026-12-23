// 公式動画図鑑・MV メモリアルの確認候補を、人が読む文（Markdown）にする手順（2026-12-23 v461 mvdata10 新設）。
//
// 使い方：
//   node scripts/candidates/official-video-candidates.mjs --youtube-file data/youtube-appearances.json [--news-file data/official-news.json] [--out <Markdown>]
//
// ・通信しない（すでに取ってある data/*.json と js/data/*.js だけを読む）。図鑑・メモリアルのデータには書かない（確定しない）
// ・YouTube の題は data の取得から30日の期限の中でだけ使う（officialChannelVideosOf が期限を見る）
// ・何が起きても終わりのコードは 0（ほかの毎日の更新を止めない）。GITHUB_OUTPUT に found・videos・milestones を書く
// ・毎日のワークフローへのつなぎ方は v461\mvdata10\NOTES.md の「wf10 の係へ」（このファイルはワークフローを変えない）
import { readFile, writeFile, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { SONGS } from "../../js/data/songs.js";
import { MEMBERS } from "../../js/data/members.js";
import { MV_MILESTONES } from "../../js/data/mvMilestones.js";
import { officialChannelVideosOf } from "../../js/autoLiveMv.js";
import { listAllOfficialVideos, OFFICIAL_VIDEO_KINDS } from "../../js/officialVideos.js";
import { findOfficialVideoCandidates, findMilestoneAnnouncementCandidates, describeOfficialVideoCandidates } from "./officialVideoCandidates.mjs";

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function readJson(file) {
  if (!file || !existsSync(file)) return null;
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function setOutput(values) {
  if (!process.env.GITHUB_OUTPUT) return;
  await appendFile(process.env.GITHUB_OUTPUT, `${Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n")}\n`, "utf8");
}

try {
  const youtube = await readJson(argValue("--youtube-file"));
  const news = await readJson(argValue("--news-file"));
  const videos = officialChannelVideosOf(youtube).map((video) => ({ ...video, channel: "equallove" }));
  const knownIds = new Set(listAllOfficialVideos().map((video) => video.id));
  const videoCandidates = findOfficialVideoCandidates({ videos, knownIds, songs: SONGS, members: MEMBERS });
  const milestoneCandidates = findMilestoneAnnouncementCandidates({ newsItems: news?.items ?? [], videos, milestones: MV_MILESTONES, songs: SONGS });
  const kindLabels = Object.fromEntries(Object.entries(OFFICIAL_VIDEO_KINDS).map(([key, value]) => [key, value.label]));
  const text = describeOfficialVideoCandidates({ videoCandidates, milestoneCandidates, songs: SONGS, kindLabels });
  console.log(`公式動画の確認候補 ${videoCandidates.length}件・節目の発表の確認候補 ${milestoneCandidates.length}件（読んだ動画 ${videos.length}本・お知らせ ${news?.items?.length ?? 0}件）`);
  const out = argValue("--out");
  if (text && out) await writeFile(out, text, "utf8");
  await setOutput({ found: text ? "true" : "false", videos: String(videoCandidates.length), milestones: String(milestoneCandidates.length) });
} catch (error) {
  console.log(`公式動画の確認候補を作る途中で失敗しました（${error?.message ?? error}）。ほかの更新は続けます`);
  await setOutput({ found: "false", videos: "0", milestones: "0" });
}
