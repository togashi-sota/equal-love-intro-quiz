// 聖地巡礼のデータの検証ツール（開発者向け・2026-12-03新設）。アプリの画面からは使わない。
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/validate.mjs
//       … アプリのデータ（js/data/seichiSpots.js・js/data/seichiAppearances.js）を確かめる
//   node tools/seichi/validate.mjs --spots <ファイル> --appearances <ファイル>
//       … 調査担当の下書き（.json か、同じ形の .js のモジュール）を確かめる（アプリへ入れる前に）
//   --json を付けると、結果を JSON で出す（ほかのツールから読むため）
//
// 確かめること（中身は js/seichiSchema.js の validateSeichiData）：
//   spotId・appearanceId の形と重複／同じ名前・30m 以内の近すぎるスポット（同じ場所の二重登録）／座標が日本の範囲か・細かすぎないか／
//   決まった値（分類・確認状態・訪問できるか など）／出典の URL（https）・根拠／確認済みの根拠がまとめサイトだけでないか／
//   掲載してはいけない場所に近い言葉（自宅・学校 など）／appearance の spotId・songIds・memberIds・liveId が実在するか／
//   SNS の投稿の post の形（本文・画像を写していないか）／timeSeconds を付けてよい URL か
//
// errors が1つでもあれば終了コード 1（そのデータはアプリに入れない）。warnings は人の目で確かめる所。
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const importRepo = (relative) => import(pathToFileURL(path.join(REPO, relative)).href);

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

// .json はそのまま読む。.js / .mjs はモジュールとして読み、配列の書き出し（SEICHI_SPOTS など）を探す
async function loadList(file, exportName) {
  const absolute = path.resolve(process.cwd(), file);
  if (absolute.endsWith(".json")) {
    const data = JSON.parse(await readFile(absolute, "utf8"));
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[exportName])) return data[exportName];
    throw new Error(`${file} に配列（または ${exportName} の配列）がありません`);
  }
  const module = await import(pathToFileURL(absolute).href);
  if (Array.isArray(module[exportName])) return module[exportName];
  throw new Error(`${file} に ${exportName} の書き出しがありません`);
}

const schema = await importRepo("js/seichiSchema.js");
const { SONGS } = await importRepo("js/data/songs.js");
const { MEMBERS } = await importRepo("js/data/members.js");
const { LIVE_EVENTS } = await importRepo("js/data/liveHistory.js");

const spotsFile = argValue("--spots");
const appearancesFile = argValue("--appearances");
const spots = spotsFile ? await loadList(spotsFile, "SEICHI_SPOTS") : (await importRepo("js/data/seichiSpots.js")).SEICHI_SPOTS;
const appearances = appearancesFile ? await loadList(appearancesFile, "SEICHI_APPEARANCES") : (await importRepo("js/data/seichiAppearances.js")).SEICHI_APPEARANCES;

const result = schema.validateSeichiData(spots, appearances, {
  songIds: SONGS.map((song) => song.id),
  memberIds: MEMBERS.map((member) => member.id),
  liveIds: LIVE_EVENTS.map((live) => live.id),
});
// 未確認（C）の候補はアプリのデータに入れず、調査記録に残す（通常の地図・一覧には出さないが、ファイルを読めば見えてしまうため）
const unverifiedCount = spots.filter((spot) => spot?.status === "unverified").length;
if (!spotsFile && unverifiedCount > 0) {
  result.warnings.push(`アプリのデータに未確認（unverified）のスポットが ${unverifiedCount} 件あります。調査記録に残し、アプリのデータには入れないことをおすすめします`);
}
// 【v474 data】テレビの収録・生放送だけで登録した会場（ホール・劇場など。登場が全部 kind "tv"）は、観覧の募集に当たった人しか中に入れないことが多い。
//   「一般に訪問できます」（visit: ok・条件なし）になっていたら、人の目で確かめる（中に入れない会場は outside-only、一般の人が近づけないスタジオは
//   no-visit にする。no-visit の場所はおすすめの巡礼プラン・自動で作るプラン・おまかせに入らない：js/seichiPlanner.js の HARD_REASONS、js/seichiOmakase.js）
{
  const kindsBySpot = new Map();
  appearances.forEach((appearance) => {
    if (!kindsBySpot.has(appearance?.spotId)) kindsBySpot.set(appearance?.spotId, new Set());
    kindsBySpot.get(appearance?.spotId).add(appearance?.kind);
  });
  const broadcastOnlyOpen = spots.filter((spot) => {
    const kinds = kindsBySpot.get(spot?.spotId);
    return ["event-venue", "live-venue"].includes(spot?.category) && kinds?.size === 1 && kinds.has("tv") && spot?.visit === "ok" && !spot?.visitCondition;
  });
  if (broadcastOnlyOpen.length > 0) {
    result.warnings.push(`テレビの収録・生放送だけの会場なのに「一般に訪問できます」の場所が ${broadcastOnlyOpen.length} 件：${broadcastOnlyOpen.map((spot) => spot.spotId).join("・")}（中に入れるか確かめ、入れなければ outside-only、近づけないスタジオは no-visit に）`);
  }
}
// 【v463 seichi11】一覧から外した場所の表（js/data/seichiHeldSpots.js：記録の画面に出す名前だけ。元の記録は tools/seichi/held-spots.json）
if (!spotsFile) {
  const { SEICHI_HELD_SPOTS } = await importRepo("js/data/seichiHeldSpots.js");
  const held = schema.validateSeichiHeldSpots(SEICHI_HELD_SPOTS, spots);
  result.errors.push(...held.errors);
  console.log(`一覧から外した場所（記録の名前だけ・js/data/seichiHeldSpots.js）：${SEICHI_HELD_SPOTS.length} 件`);
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const label = spotsFile ? `${spotsFile} ／ ${appearancesFile ?? "(アプリの登場データ)"}` : "アプリのデータ（js/data/seichiSpots.js・seichiAppearances.js）";
  console.log(`聖地データの検証：${label}`);
  console.log(`スポット ${result.stats?.spots ?? 0} 件・登場 ${result.stats?.appearances ?? 0} 件`);
  if (result.stats) {
    console.log(`  確認状態（スポット）：${JSON.stringify(result.stats.spotsByStatus)}`);
    console.log(`  分類：${JSON.stringify(result.stats.spotsByCategory)}`);
    console.log(`  地域：${JSON.stringify(result.stats.spotsByRegion)}`);
    console.log(`  登場の種類：${JSON.stringify(result.stats.appearancesByKind)}`);
  }
  console.log(`\nエラー ${result.errors.length} 件`);
  result.errors.forEach((message) => console.log(`  ✗ ${message}`));
  console.log(`警告 ${result.warnings.length} 件（人の目で確かめる所）`);
  result.warnings.forEach((message) => console.log(`  △ ${message}`));
  console.log(result.errors.length === 0 ? "\n→ アプリに入れてよい形です（警告は確かめてください）" : "\n→ エラーを直すまでアプリに入れないでください");
}
process.exitCode = result.errors.length === 0 ? 0 : 1;
