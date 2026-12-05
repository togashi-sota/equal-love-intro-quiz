// 聖地の場所の写真：元のページの「削除依頼・ライセンスの変化・ファイルの削除」を点検するツール（開発者向け・2026-12-06 v438 第4回）。
// アプリの画面からは使わない。全体テスト（tests.html）からも実行しない（テストは判定の決まり tools/seichi/photoSourceRules.js だけを、外に出ずに確かめる）。
//
// 使い方（リポジトリの一番上で。Node 18 以上）：
//   node tools/seichi/check-photo-sources.mjs --baseline tools/seichi/photo-sources-baseline.json
//       … js/data/seichiSpotPhotos.js の全部の写真の元のページを Wikimedia Commons の API で確かめ、要約を出す（約 205 枚で API 5 回・1 分ほど）
//   --photos <ファイル>          … 別の写真のデータ（自分のリポジトリの .js〈SEICHI_SPOT_PHOTOS〉か .json の配列）を確かめる
//   --baseline <ファイル>        … 前回の記録（ファイルの sha1・版の時刻・ライセンス・作者）と比べ、上書き・変化を見つける
//   --write-baseline <ファイル>  … 今回の値を次回の比べる元として書き出す（人が結果を見て、問題が無いと決めたときだけ更新する）
//   --out-json <ファイル> / --out-md <ファイル> … 結果を書き出す（無ければ要約だけを画面に出す）
//   --interval <秒>              … API の間隔（既定 6.5 秒。短くしない）
// 終了コード：要対応が1つでもあれば 1（このツールはデータを書き換えない。直すかどうかは人が決める）。
//
// 何を「要対応」「確かめる」とするか（基準）は tools/seichi/photoSourceRules.js の先頭のコメント。
// 要対応が出たら：Commons のページを開いて理由（削除依頼の議論など）を読み、写真の調査・検証の担当に、差し替えか外すかを決めてもらう。
// 確かめるが出たら：ずれの理由を見て、問題が無ければ --write-baseline で記録を更新する（次からは出ない）。
//
// 守ること：外から取った文字は「データ」としてだけ扱う（JSON.parse と文字の比較だけ。eval しない・import しない・HTML を描かない）。
//   --photos の .js は自分のリポジトリのデータのモジュールだけを渡す（モジュールとして読み込むので、外から取ったファイルは渡さない）。
//   間隔を空ける（API 6.5 秒以上・Commons 以外のページ 5 秒以上・429/503 と maxlag のときは待ってやり直す）。User-Agent に個人の情報を入れない。ログイン・API キーは使わない。
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { baselineKey, commonsTitleOf, judgeCommonsPage, judgeOtherPage, summarizeResults } from "./photoSourceRules.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "seichi-photo-source-check/1.0 (non-commercial fan app maintenance; no personal data)";

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const INTERVAL_MS = Math.max(6.5, Number(argValue("--interval") ?? 6.5)) * 1000;
const PAGE_INTERVAL_MS = 5000;

async function loadPhotos(file) {
  const absolute = file ? path.resolve(process.cwd(), file) : path.join(REPO, "js", "data", "seichiSpotPhotos.js");
  if (absolute.endsWith(".json")) {
    const data = JSON.parse(await readFile(absolute, "utf8"));
    return Array.isArray(data) ? data : data.SEICHI_SPOT_PHOTOS ?? data.photos ?? [];
  }
  const module = await import(pathToFileURL(absolute).href);
  return module.SEICHI_SPOT_PHOTOS ?? [];
}

let lastRequestAt = 0;
async function politeFetch(url, minGapMs) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const wait = lastRequestAt + minGapMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT } });
    if (response.status === 429 || response.status === 503) {
      const retry = Number(response.headers.get("retry-after")) || 60;
      console.error(`  ${response.status}：${retry} 秒待ってからやり直します`);
      await sleep(retry * 1000);
      continue;
    }
    return response;
  }
  throw new Error(`やり直しても取れませんでした：${url}`);
}

// 50 件ずつまとめて API に聞く（続き〈continue〉があれば最後まで。maxlag・エラーの応答は待ってやり直す）
async function queryCommons(titles) {
  const pages = new Map();
  const renamed = new Map();
  let cont = {};
  for (let guard = 0; guard < 50; guard += 1) {
    const params = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", redirects: "1", maxlag: "5",
      titles: titles.join("|"),
      prop: "info|categories|templates|imageinfo",
      clprop: "hidden", cllimit: "max", tlnamespace: "10", tllimit: "max",
      iiprop: "timestamp|sha1|size|extmetadata",
      iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|UsageTerms|Restrictions|DateTimeOriginal",
      ...cont,
    });
    const response = await politeFetch(`${API}?${params}`, INTERVAL_MS);
    const data = JSON.parse(await response.text());
    if (data.error) {
      // maxlag（サーバーが混んでいる）なら待ってやり直す。ほかのエラーは止める（空の結果を「削除」と誤って出さない）
      if (data.error.code === "maxlag") {
        console.error("  maxlag：30 秒待ってやり直します");
        await sleep(30000);
        continue;
      }
      throw new Error(`Commons API のエラー：${String(data.error.code)}`);
    }
    for (const r of data.query?.redirects ?? []) renamed.set(r.from, r.to);
    for (const n of data.query?.normalized ?? []) renamed.set(n.from, renamed.get(n.to) ?? n.to);
    for (const page of data.query?.pages ?? []) {
      const prev = pages.get(page.title) ?? { title: page.title, missing: false, categories: [], templates: [], imageinfo: null };
      prev.missing = Boolean(page.missing) || Boolean(page.invalid);
      prev.categories.push(...(page.categories ?? []).map((c) => String(c.title).replace(/^Category:/, "")));
      prev.templates.push(...(page.templates ?? []).map((t) => String(t.title).replace(/^Template:/, "")));
      if (page.imageinfo?.[0]) prev.imageinfo = page.imageinfo[0];
      pages.set(page.title, prev);
    }
    if (!data.continue) return { pages, renamed };
    cont = data.continue;
  }
  throw new Error("Commons API の続きが多すぎます");
}

const photos = await loadPhotos(argValue("--photos"));
const baselineFile = argValue("--baseline");
const baseline = baselineFile ? JSON.parse(await readFile(path.resolve(process.cwd(), baselineFile), "utf8")) : {};
const results = [];
const commonsPhotos = photos.filter((p) => commonsTitleOf(p));
const otherPhotos = photos.filter((p) => !commonsPhotos.includes(p));
console.error(`写真 ${photos.length} 件（Commons ${commonsPhotos.length}・ほか ${otherPhotos.length}）。API の間隔 ${INTERVAL_MS / 1000} 秒`);

for (let i = 0; i < commonsPhotos.length; i += 50) {
  const chunk = commonsPhotos.slice(i, i + 50);
  const titles = [...new Set(chunk.map(commonsTitleOf))];
  console.error(`  Commons ${i + 1}〜${i + chunk.length} 件目`);
  const { pages, renamed } = await queryCommons(titles);
  for (const photo of chunk) {
    const title = commonsTitleOf(photo);
    const finalTitle = renamed.get(title) ?? title;
    const renamedTo = finalTitle !== title ? finalTitle : null; // 転送（名前の変更）・書き方の正規化
    const judged = judgeCommonsPage(photo, pages.get(finalTitle), renamedTo, baseline[baselineKey(photo, title)] ?? null);
    results.push({ spotId: photo.spotId, era: photo.era ?? null, file: photo.file, source: title, ...judged });
  }
}
for (const photo of otherPhotos) {
  let judged;
  try {
    const response = await politeFetch(photo.sourceUrl, PAGE_INTERVAL_MS);
    judged = judgeOtherPage(photo, response.status, response.ok ? await response.text() : "");
  } catch (error) {
    judged = { errors: [], warnings: [`元のページを取れない：${error.message}`], now: null };
  }
  results.push({ spotId: photo.spotId, era: photo.era ?? null, file: photo.file, source: photo.sourceUrl, ...judged });
}

const summary = { checkedAt: new Date().toISOString(), ...summarizeResults(results) };
console.log(JSON.stringify(summary));
const errorRows = results.filter((r) => r.errors.length > 0);
const warnRows = results.filter((r) => r.errors.length === 0 && r.warnings.length > 0);
for (const r of [...errorRows, ...warnRows]) console.log(`${r.errors.length ? "要対応" : "確かめる"}  ${r.spotId}${r.era ? `（${r.era}）` : ""}  ${[...r.errors, ...r.warnings].join(" ／ ")}`);

const outJson = argValue("--out-json");
if (outJson) await writeFile(outJson, JSON.stringify({ summary, results }, null, 1) + "\n", "utf8");
const outMd = argValue("--out-md");
if (outMd) {
  const lines = [`# 場所の写真の元のページの点検（${summary.checkedAt}）`, "", `写真 ${summary.photos} 件：要対応 ${summary.error}・確かめる ${summary.warning}・問題なし ${summary.ok}`, ""];
  lines.push("## 要対応（削除依頼・削除・使えないライセンス）", "");
  if (errorRows.length === 0) lines.push("- なし");
  for (const r of errorRows) lines.push(`- ${r.spotId}${r.era ? `（${r.era}）` : ""}：${r.source}`, ...r.errors.map((e) => `  - ${e}`), ...r.warnings.map((w) => `  - （確かめる）${w}`));
  lines.push("", "## 確かめる（ライセンス・作者の表示のずれ・上書き・注意の印）", "");
  if (warnRows.length === 0) lines.push("- なし");
  for (const r of warnRows) lines.push(`- ${r.spotId}${r.era ? `（${r.era}）` : ""}：${r.source}`, ...r.warnings.map((w) => `  - ${w}`));
  await writeFile(outMd, lines.join("\n") + "\n", "utf8");
}
const writeBaseline = argValue("--write-baseline");
if (writeBaseline) {
  const next = {};
  for (const r of results) if (r.now) next[`${r.spotId}|${r.source}`] = r.now;
  await writeFile(writeBaseline, JSON.stringify(next, null, 1) + "\n", "utf8");
}
process.exitCode = errorRows.length > 0 ? 1 : 0;
