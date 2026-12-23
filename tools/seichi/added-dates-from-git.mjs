// 聖地の場所・登場の「アプリのデータに入った日（addedOn）と版（addedIn）」を git の履歴から調べるツール（開発者向け・2026-12-23 v461 seichi10 新設）。
// アプリの画面からは使わない。結果は判断の表（tools/seichi/apply-edits.mjs の形）として書き出すだけで、データは直さない。
//
// 【なぜ git の履歴か】
//   聖地のデータには「足した日」の項目が無かった。今回の日付を古い場所に入れると、足した日の捏造になる（本人の決まり）。
//   ただし、場所・登場の id がいつ初めてデータに入ったかは、git の履歴で確かに分かる。分かるものだけを入れる。
// 【数え方】
//   ・HEAD から最初の親だけをたどる（--first-parent）。枝の途中の作業のコミットではなく、本線（統合の流れ）に入ったコミットで数える
//   ・js/data/seichiSpots.js の各版で、行頭が4つの空白の "spotId"（場所の id）を集め、初めて現れたコミットの日（日本時間）を addedOn にする
//     （登場は js/data/seichiAppearances.js の "appearanceId"）
//   ・version は、そのコミットを含む最初の公開のタグ（vNNN-public-… か vNNN-before-…＝vNNN の公開の版）の vNNN。
//     まだ公開のタグが無いコミットは --current-version の値（今の公開の版。統合の取りまとめ役が公開したもの）
//   ・本線に入る前に一度消えた id・名前が変わった id は、今のデータにある id だけを見る（消えた id は数えない）
//   ・addedIn は初めて公開された版（vNNN）。addedOn と組で入れる（同じ日に2つの版が出ることがあるので、日付だけでは版が決まらない）
//   ・addedOn は「アプリのデータに入った日」。公式の発表の日・メンバーが訪れた日・公開の日ではない（1日ずれることがある）
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/added-dates-from-git.mjs --out <判断の表.json> [--current-version v460] [--only-missing]
//     --only-missing … addedOn がまだ無い場所・登場だけを書く（すでにあるものは変えない）
//   書き出したら：node tools/seichi/apply-edits.mjs --edits <判断の表.json> --check → --check を外して書き直す
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const argValue = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
};
const git = (...args) => execFileSync("git", ["-c", "gc.auto=0", ...args], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const SPOT_FILE = "js/data/seichiSpots.js";
const APPEARANCE_FILE = "js/data/seichiAppearances.js";
const SPOT_ID = /^ {4}"spotId": "([^"]+)"/gm;
const APPEARANCE_ID = /^ {4}"appearanceId": "([^"]+)"/gm;

// 本線のコミット（古い順）：[{ hash, date（日本時間の YYYY-MM-DD） }]
export function firstParentCommits() {
  const lines = git("log", "HEAD", "--first-parent", "--reverse", "--format=%H %cI", "--", SPOT_FILE, APPEARANCE_FILE).trim().split("\n").filter(Boolean);
  return lines.map((line) => {
    const [hash, iso] = line.split(" ");
    // コミットの時刻を日本時間（UTC+9）の日付にする（コミットした端末の時差に左右されない）
    const date = new Date(Date.parse(iso) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return { hash, date };
  });
}

function idsAt(hash, file, pattern) {
  let text = "";
  try {
    text = git("show", `${hash}:${file}`);
  } catch {
    return new Set(); // その版にはまだファイルが無い
  }
  return new Set([...text.matchAll(pattern)].map((match) => match[1]));
}

// そのコミットを含む、いちばん古い公開の版（vNNN）。無ければ null
const versionCache = new Map();
function publicVersionOf(hash) {
  if (versionCache.has(hash)) return versionCache.get(hash);
  const versions = git("tag", "--contains", hash)
    .split("\n")
    .map((tag) => /^v(\d+)-(?:public|before)-/.exec(tag.trim()))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  const version = versions.length > 0 ? `v${Math.min(...versions)}` : null;
  versionCache.set(hash, version);
  return version;
}

// id → { addedOn, version, commit }（今のデータにある id だけ）
export function firstSeenDates({ currentSpotIds, currentAppearanceIds, currentVersion }) {
  const spots = new Map();
  const appearances = new Map();
  for (const commit of firstParentCommits()) {
    const mark = (map, ids, current) =>
      ids.forEach((id) => {
        if (!current.has(id) || map.has(id)) return;
        map.set(id, { addedOn: commit.date, version: publicVersionOf(commit.hash) ?? currentVersion, commit: commit.hash.slice(0, 8) });
      });
    mark(spots, idsAt(commit.hash, SPOT_FILE, SPOT_ID), currentSpotIds);
    mark(appearances, idsAt(commit.hash, APPEARANCE_FILE, APPEARANCE_ID), currentAppearanceIds);
  }
  return { spots, appearances };
}

const isMain = pathToFileURL(process.argv[1] ?? "").href === import.meta.url;
if (isMain) {
  const out = argValue("--out");
  if (!out) {
    console.error("止めました：--out <判断の表.json> を指定してください");
    process.exit(1);
  }
  const currentVersion = argValue("--current-version") ?? /CACHE_VERSION = "(v\d+)"/.exec(fs.readFileSync(path.join(REPO, "sw.js"), "utf8"))?.[1] ?? null;
  const onlyMissing = process.argv.includes("--only-missing");
  const { SEICHI_SPOTS } = await import(pathToFileURL(path.join(REPO, SPOT_FILE)).href);
  const { SEICHI_APPEARANCES } = await import(pathToFileURL(path.join(REPO, APPEARANCE_FILE)).href);
  const { spots, appearances } = firstSeenDates({
    currentSpotIds: new Set(SEICHI_SPOTS.map((spot) => spot.spotId)),
    currentAppearanceIds: new Set(SEICHI_APPEARANCES.map((item) => item.appearanceId)),
    currentVersion,
  });
  const why = (info) => `git の本線で初めて入ったコミット ${info.commit}（${info.addedOn}・${info.version}）`;
  const edits = {
    note: "場所・登場の addedOn（アプリのデータに入った日）を git の履歴から入れる（v461 seichi10）",
    spots: SEICHI_SPOTS.filter((spot) => spots.has(spot.spotId) && !(onlyMissing && spot.addedOn)).map((spot) => ({ spotId: spot.spotId, set: { addedOn: spots.get(spot.spotId).addedOn, addedIn: spots.get(spot.spotId).version }, why: why(spots.get(spot.spotId)) })),
    appearances: SEICHI_APPEARANCES.filter((item) => appearances.has(item.appearanceId) && !(onlyMissing && item.addedOn)).map((item) => ({ appearanceId: item.appearanceId, set: { addedOn: appearances.get(item.appearanceId).addedOn, addedIn: appearances.get(item.appearanceId).version }, why: why(appearances.get(item.appearanceId)) })),
  };
  // 版ごとの数（NOTES・確かめ用）
  const tally = {};
  [...spots.values(), ...appearances.values()].forEach((info) => {
    const key = `${info.addedOn} ${info.version}`;
    tally[key] = (tally[key] ?? 0) + 1;
  });
  edits.summary = { spots: edits.spots.length, appearances: edits.appearances.length, notFound: { spots: SEICHI_SPOTS.length - spots.size, appearances: SEICHI_APPEARANCES.length - appearances.size }, byDate: tally };
  fs.writeFileSync(path.resolve(process.cwd(), out), `${JSON.stringify(edits, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(edits.summary, null, 2));
}
