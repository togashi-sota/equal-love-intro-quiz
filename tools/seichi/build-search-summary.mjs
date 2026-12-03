// 起動時に読む聖地巡礼の小さなファイル2つを、データから作り直す（2026-12-03 UX v2）。データを足した・直したら必ず動かす：
//   node tools/seichi/build-search-summary.mjs
//   ・js/data/seichiSearchSummary.js … 全体検索（ホームの検索）で聖地巡礼の場所も見つかるようにする小さな索引
//   ・js/data/seichiSummary.js       … ホームの札の数（N か所）
// 書き出す先：js/data/seichiSearchSummary.js（起動時に全体検索が読む。場所の名前・都道府県・市区町村・種類の名前・関係する曲とメンバーの id だけ）。
// 聖地のデータ本体（js/data/seichiSpots.js・seichiAppearances.js。合わせて約 440KB）は、今までどおり聖地巡礼を開いたときだけ読む。
// データを直したら、このスクリプトを動かし直す（tests/seichiUxV2.test.js が、データから作った中身と同じかを確かめる）。
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = (file) => import(pathToFileURL(path.join(REPO, file)).href);

const { SEICHI_SPOTS } = await load("js/data/seichiSpots.js");
const { SEICHI_APPEARANCES } = await load("js/data/seichiAppearances.js");
const { SONGS } = await load("js/data/songs.js");
const { MEMBERS } = await load("js/data/members.js");
const { MEMBER_PROFILES } = await load("js/data/memberProfiles.js");
const { LIVE_EVENTS } = await load("js/data/liveHistory.js");
const { buildSeichiIndex } = await load("js/seichiModel.js");
const { buildSeichiSearchRows } = await load("js/seichiSearchSummaryModel.js");

const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const rows = buildSeichiSearchRows(index);
const body = rows.map((row) => `  ${JSON.stringify(row)},`).join("\n");
const text = `// 全体検索で聖地巡礼の場所を見つけるための小さな索引（2026-12-03 UX v2）。
// 【このファイルは tools/seichi/build-search-summary.mjs が作る。手で直さない】
// 1行＝1か所：[spotId, 場所の名前, 都道府県, 市区町村, 場所の種類の名前, 関係する曲の id, 関係するメンバーの id]
// 画面に出してよい場所（確認済み・ファン調査による推定）だけ。聖地のデータ本体は聖地巡礼を開いたときだけ読む。
export const SEICHI_SEARCH_SPOTS = [
${body}
];
`;
await writeFile(path.join(REPO, "js/data/seichiSearchSummary.js"), text, "utf8");
console.log(`js/data/seichiSearchSummary.js：${rows.length}か所・${Buffer.byteLength(text)} バイト`);

// 【第2段階】ホームの札の数（js/data/seichiSummary.js）も、同じデータから作り直す（tools/seichi/import-research.mjs と同じ形の文）。
// 調査担当がデータファイル（seichiSpots.js・seichiAppearances.js）を直接直したときも、このスクリプト1つで起動時に読む2つのファイルがそろう。
const summaryText = `// 聖地巡礼モードの件数だけのファイル（ホームの［聖地巡礼］の札「N か所」に使う。起動時に読むのはこれだけ）。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】データ本体は js/data/seichiSpots.js（開いたときに読み込む）。
// 画面に出す場所（確認済み・ファン調査による推定）の数。tests/seichiEntry.test.js で、データ本体から数えた数と同じことを確かめる。
export const SEICHI_SHOWN_SPOT_COUNT = ${index.entries.length};
`;
await writeFile(path.join(REPO, "js/data/seichiSummary.js"), summaryText, "utf8");
console.log(`js/data/seichiSummary.js：SEICHI_SHOWN_SPOT_COUNT = ${index.entries.length}`);
