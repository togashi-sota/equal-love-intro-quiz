// 新曲の反映漏れを、1曲ずつ（または全曲）コマンドで確かめる（2026-12-17 v456 song5 新設。npm の部品は使わない）。
//
// 使い方（リポジトリの一番上で。詳しくは tools/song-add/README.md）：
//   node tools/song-add/check-new-song.mjs <曲id> [<曲id> ...]   … その曲が、どこに反映されていて、どこが漏れているか
//   node tools/song-add/check-new-song.mjs --all                 … 今の全曲（漏れのある曲だけ詳しく出す）
//   オプション：
//     --local=<フォルダ>  … 個人アーカイブ（assets/audio/local・assets/lyrics/local・data-packs/*/manifest.json）がある
//                           リポジトリの場所。音源・歌詞のファイルがあるか、配布用データの manifest に入っているかも確かめる
//                           （ファイルの名前と manifest の songIds だけを見る。音源・歌詞の中身は読まない）
//     --base=<git の版>   … 前の版（例：master）と曲の一覧を比べ、SONGS_DATA_VERSION の上げ忘れを確かめる
//     --today=YYYY-MM-DD  … 発売前かどうかの判定の日（省略時は日本時間の今日）
//     --json              … 結果を JSON で出す
//     --verbose           … --all のときも全曲の全部の項目を出す
// 終了コード：漏れ（missing）が1件でもあれば 1。
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAppSongContext, checkSongAddition, checkReleaseLevel, formatSongCheck } from "./songAddCheck.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const songIds = args.filter((arg) => !arg.startsWith("--"));
const checkAll = args.includes("--all");
const asJson = args.includes("--json");
const verbose = args.includes("--verbose");
const today = option("today") ?? new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

if (!checkAll && songIds.length === 0) {
  console.log("使い方：node tools/song-add/check-new-song.mjs <曲id> [--local=<個人アーカイブのあるリポジトリ>] [--base=master]\n　　　　node tools/song-add/check-new-song.mjs --all");
  process.exit(2);
}

const ctx = await loadAppSongContext();

// 個人アーカイブ（git に入らない音源・歌詞・配布用データ）。ファイルの名前と manifest の songIds だけを読む
const localRoot = option("local");
if (localRoot) {
  const listIds = async (dir, suffix) => {
    if (!existsSync(dir)) return null;
    return new Set((await readdir(dir)).filter((name) => name.endsWith(suffix)).map((name) => name.slice(0, -suffix.length)));
  };
  const packsDir = path.join(localRoot, "data-packs");
  const packs = [];
  if (existsSync(packsDir)) {
    for (const entry of await readdir(packsDir, { withFileTypes: true })) {
      const manifestPath = path.join(packsDir, entry.name, "manifest.json");
      if (!entry.isDirectory() || !existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
        packs.push({ name: `data-packs/${entry.name}`, packKind: manifest.packKind ?? null, songIds: Array.isArray(manifest.songIds) ? manifest.songIds : [] });
      } catch {
        packs.push({ name: `data-packs/${entry.name}（manifest を読めない）`, packKind: null, songIds: [] });
      }
    }
  }
  ctx.local = {
    audioIds: await listIds(path.join(localRoot, "assets/audio/local"), ".mp3"),
    lyricsIds: await listIds(path.join(localRoot, "assets/lyrics/local"), "-timing.json"),
    packs,
  };
  if (!ctx.local.audioIds) delete ctx.local.audioIds;
  if (!ctx.local.lyricsIds) delete ctx.local.lyricsIds;
}

// 前の版の曲の一覧（git show で songs.js を読み、曲 ID と SONGS_DATA_VERSION だけを取り出す）
const baseRef = option("base");
if (baseRef) {
  try {
    const text = execFileSync("git", ["-c", "gc.auto=0", "show", `${baseRef}:js/data/songs.js`], { cwd: REPO, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    const songsBlock = text.slice(text.indexOf("export const SONGS = ["));
    ctx.base = {
      ref: baseRef,
      songIds: [...songsBlock.matchAll(/^ {4}id: "([^"]+)"/gm)].map((match) => match[1]),
      songsDataVersion: Number(/export const SONGS_DATA_VERSION = (\d+)/.exec(text)?.[1]),
    };
  } catch (error) {
    console.error(`前の版 ${baseRef} の songs.js を読めませんでした：${error.message.split("\n")[0]}`);
  }
}

const targets = checkAll ? ctx.songs.map((song) => song.id) : songIds;
const reports = targets.map((id) => checkSongAddition(id, ctx, { today }));
const release = checkReleaseLevel(ctx);
const missingCount = reports.reduce((sum, report) => sum + report.missing.length, 0) + release.filter((entry) => entry.status === "missing").length;

if (asJson) {
  console.log(JSON.stringify({ today, local: Boolean(localRoot), base: ctx.base ?? null, reports, release }, null, 1));
} else {
  console.log(`新曲の反映の点検（今日＝${today}${localRoot ? `・個人アーカイブ＝${localRoot}` : "・個人アーカイブは見ていない"}）`);
  if (checkAll) {
    const ok = reports.filter((report) => report.ok);
    console.log(`全 ${reports.length} 曲：漏れなし ${ok.length} 曲・漏れあり ${reports.length - ok.length} 曲`);
    // 確認（warn）の内訳：どの項目で何曲か
    const warnCounts = new Map();
    reports.forEach((report) => report.warns.forEach((entry) => warnCounts.set(`${entry.area}/${entry.key}`, (warnCounts.get(`${entry.area}/${entry.key}`) ?? 0) + 1)));
    if (warnCounts.size) console.log(`確認の内訳：${[...warnCounts].map(([key, count]) => `${key} ${count}曲`).join("・")}`);
    reports.filter((report) => verbose || !report.ok).forEach((report) => console.log(formatSongCheck(report)));
  } else {
    reports.forEach((report) => console.log(formatSongCheck(report)));
  }
  console.log("■ アプリ全体で1回だけ確かめること");
  release.forEach((entry) => console.log(`  [${{ ok: "OK  ", missing: "漏れ", warn: "確認", info: "参考" }[entry.status]}] ${entry.area}（${entry.need}）：${entry.message}`));
  console.log(missingCount ? `→ 漏れ ${missingCount} 件。上の「漏れ」を直してから、もう一度流す。` : "→ 漏れなし。最後に tools/song-add/README.md の 7〜9（テスト・公開・実機）へ。");
}
process.exitCode = missingCount > 0 ? 1 : 0;
