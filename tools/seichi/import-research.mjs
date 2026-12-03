// 調査担当のデータをアプリのデータに入れるツール（開発者向け・2026-12-03新設）。アプリの画面からは使わない。
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/import-research.mjs
//       … C:\EqualLove-seichi-research\data\seichiSpots.js・seichiAppearances.js を読み、
//         js/data/seichiSpots.js・js/data/seichiAppearances.js を書き直す
//   node tools/seichi/import-research.mjs --spots <ファイル> --appearances <ファイル>
//       … 別の場所の調査データ（.js のモジュールか .json）を使う
//   --check を付けると、書き直さずに結果（件数・入れないもの・エラー）だけを出す
//
// やること（中身は tools/seichi/convertResearch.js）：
//   未確認（C）のスポット・登場を入れない → 残りは項目を1つも落とさずに写す → アプリの検証（js/seichiSchema.js）を通す
//   → エラーが無ければ書き出す（エラーがあれば書き出さず、終了コード 1）
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { convertResearchSeichiData } from "./convertResearch.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const DEFAULT_RESEARCH = "C:/EqualLove-seichi-research/data";
const importRepo = (relative) => import(pathToFileURL(path.join(REPO, relative)).href);

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function loadModuleOrJson(file, exportNames) {
  const absolute = path.resolve(process.cwd(), file);
  if (absolute.endsWith(".json")) {
    // JSON は配列そのもの（1つ目の名前の配列として扱う）か、{ SEICHI_SPOTS: [...], SEICHI_DATA_CHECKED_AT: "..." } の形
    const data = JSON.parse(await readFile(absolute, "utf8"));
    return Object.fromEntries(exportNames.map((name, index) => [name, Array.isArray(data) ? (index === 0 ? data : undefined) : data?.[name]]));
  }
  return import(pathToFileURL(absolute).href);
}

const spotsFile = argValue("--spots") ?? `${DEFAULT_RESEARCH}/seichiSpots.js`;
const appearancesFile = argValue("--appearances") ?? `${DEFAULT_RESEARCH}/seichiAppearances.js`;
const checkOnly = process.argv.includes("--check");

const spotModule = await loadModuleOrJson(spotsFile, ["SEICHI_SPOTS", "SEICHI_DATA_CHECKED_AT"]);
const appearanceModule = await loadModuleOrJson(appearancesFile, ["SEICHI_APPEARANCES"]);
const checkedAt = spotModule.SEICHI_DATA_CHECKED_AT;
const converted = convertResearchSeichiData(spotModule.SEICHI_SPOTS, appearanceModule.SEICHI_APPEARANCES);

const schema = await importRepo("js/seichiSchema.js");
const { SONGS } = await importRepo("js/data/songs.js");
const { MEMBERS } = await importRepo("js/data/members.js");
const { LIVE_EVENTS } = await importRepo("js/data/liveHistory.js");
const result = schema.validateSeichiData(converted.spots, converted.appearances, {
  songIds: SONGS.map((song) => song.id),
  memberIds: MEMBERS.map((member) => member.id),
  liveIds: LIVE_EVENTS.map((live) => live.id),
});

console.log(`調査データ：${spotsFile} ／ ${appearancesFile}（確認日 ${checkedAt}）`);
console.log(`入れる：スポット ${converted.spots.length} 件・登場 ${converted.appearances.length} 件`);
console.log(`入れない（未確認 C）：スポット ${converted.excluded.spots.length} 件・登場 ${converted.excluded.appearances.length} 件`);
converted.excluded.spots.forEach((spot) => console.log(`  - スポット ${spot.spotId}（${spot.name}）`));
converted.excluded.appearances.forEach((item) => console.log(`  - 登場 ${item.appearanceId}（${item.reason}）`));
if (converted.unknownKeys.length > 0) {
  console.log(`知らない項目 ${converted.unknownKeys.length} 件（落とさずに写した。人が確かめる）`);
  converted.unknownKeys.forEach((text) => console.log(`  ? ${text}`));
}
console.log(`検証：エラー ${result.errors.length} 件・警告 ${result.warnings.length} 件`);
result.errors.forEach((message) => console.log(`  ✗ ${message}`));
result.warnings.forEach((message) => console.log(`  △ ${message}`));
if (result.errors.length > 0 || !schema.isValidDateText(checkedAt)) {
  console.log("\n→ エラーがあるため、アプリのデータは書き直していません");
  process.exit(1);
}
if (checkOnly) {
  console.log("\n→ --check のため書き直していません");
  process.exit(0);
}

const stats = result.stats;
const spotsHeader = `// 聖地巡礼モードの「場所（スポット）」のデータ。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】
//   元：調査担当のデータ（C:\\EqualLove-seichi-research\\data\\seichiSpots.js。調査の記録・情報源・未確認の候補は同じフォルダの RESEARCH_LOG.md）
//   直すときは調査のデータを直し、node tools/seichi/import-research.mjs で作り直す（検証 js/seichiSchema.js を通らなければ書き出さない）
// データの形・決まった値の意味は js/seichiSchema.js、作品の中の登場は js/data/seichiAppearances.js。
//
// 【変換でしたこと】未確認（C：unverified）のスポット ${converted.excluded.spots.length} 件と、その登場・未確認の登場（合わせて ${converted.excluded.appearances.length} 件）を入れていない
//   （内部の調査候補。地図・一覧に出さないだけでなく、公開するファイルにも入れない）。ほかの項目は1つも落とさずにそのまま写した。
// 【件数】スポット ${stats.spots} 件（確認済み ${stats.spotsByStatus.confirmed ?? 0}・ファン調査による推定 ${stats.spotsByStatus["fan-probable"] ?? 0}）／
//   位置の詳細が不明（地図にピンを出さない・一覧には出す）${converted.spots.filter((spot) => spot.precision === "unknown").length} 件
//
// 【決まり】
// - 1つの場所は1件だけ。複数の作品に出るときは、seichiAppearances.js に登場を足す
// - 推測で精密な座標を作らない。位置が分からなければ precision: "unknown"・lat/lng: null（地図にピンを出さない）
// - 自宅・非公開の生活の場所・宿泊先・私有部分・立入禁止・非公開のスタジオの中・学校・住宅街などは載せない
// - 他サイトの文・写真・座標をそのまま写さない。evidence は自分の言葉で短く。公式の写真・MV の画像の URL は入れない
export const SEICHI_DATA_CHECKED_AT = ${JSON.stringify(checkedAt)};

// 見本のデータであることの印（調査担当のデータに差し替えたので false）
export const SEICHI_DATA_IS_SAMPLE = false;

export const SEICHI_SPOTS = ${JSON.stringify(converted.spots, null, 2)};
`;
const appearancesHeader = `// 聖地巡礼モードの「作品の中の登場」のデータ（spotId で js/data/seichiSpots.js の場所につなぐ）。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】
//   元：調査担当のデータ（C:\\EqualLove-seichi-research\\data\\seichiAppearances.js）
// 決まった値の意味は js/seichiSchema.js。
//
// 【件数】登場 ${stats.appearances} 件（${Object.entries(stats.appearancesByKind).map(([kind, count]) => `${kind} ${count}`).join("・")}）
//
// 【決まり】
// - songIds は js/data/songs.js、memberIds は js/data/members.js、liveId は js/data/liveHistory.js の id（無ければ [] ／ null）
//   memberIds が空 [] の登場は「グループ全体」（メンバー別の検索では「グループ全体の場所も表示」を選んだときだけ出す）
// - timeSeconds（動画の再生位置）は、公式の動画の画面を見て、参照の写真と一致を確かめたときだけ数を入れる。推測で作らない（確かめ方：C:\EqualLove-seichi-research\MV_TIMES_LOG.md）
// - SNS の投稿は post: { url, author, postedAt, platform, accessible } を付ける。本文・写真は写さない。
//   ログインが要るなどで投稿を開けなかったときは accessible: false（URL が分からなければ url: null）
// - scene・shotHint・evidence は自分の言葉で短く（他サイトの文を写さない）
export const SEICHI_APPEARANCES = ${JSON.stringify(converted.appearances, null, 2)};
`;
// 【2026-12-03 公開前の直し】ホームの札に出す件数だけのファイル（起動時はこれだけを読み、データ本体は開いたときに読む）
const summaryText = `// 聖地巡礼モードの件数だけのファイル（ホームの［聖地巡礼］の札「N か所」に使う。起動時に読むのはこれだけ）。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】データ本体は js/data/seichiSpots.js（開いたときに読み込む）。
// 画面に出す場所（確認済み・ファン調査による推定）の数。tests/seichiEntry.test.js で、データ本体から数えた数と同じことを確かめる。
export const SEICHI_SHOWN_SPOT_COUNT = ${converted.spots.length};
`;
await writeFile(path.join(REPO, "js/data/seichiSummary.js"), summaryText, "utf8");
await writeFile(path.join(REPO, "js/data/seichiSpots.js"), spotsHeader, "utf8");
await writeFile(path.join(REPO, "js/data/seichiAppearances.js"), appearancesHeader, "utf8");
console.log("\n→ js/data/seichiSpots.js・js/data/seichiAppearances.js・js/data/seichiSummary.js を書き直しました。node tools/seichi/validate.mjs と tests.html で確かめてください");
