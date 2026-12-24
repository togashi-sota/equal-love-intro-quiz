// 聖地の「最近追加した場所・登場」の控え（js/data/seichiRecentAdditions.js）を、聖地のデータの addedOn・addedIn から作り直すツール
// （開発者向け・2026-12-23 v461 seichi10 新設）。アプリの画面からは使わない。
//
// 【なぜ作るか】
//   v460 では控えを人が手で書いていた（qa9）。v461 から、場所・登場そのものに addedOn（アプリのデータに入った日）と
//   addedIn（初めて公開された版）を持たせたので、同じことを2か所に手で書かない（データが元、控えはそこから作る写し）。
//   控えは、質問AI が聖地のデータ本体（大きい）を読まずに「最近追加された聖地は？」に答えるためのもの。
// 【作り方】
//   ・addedIn（版）ごとにまとめ、新しい版から RECENT_GROUPS 回分だけ書く
//   ・spotIds：その版で新しく入った場所。appearances：その版で、すでにあった場所に足した登場（新しい場所の登場は spotIds で数える）
//   ・addedOn・addedIn の無い場所・登場は入れない（日付を作らない）
//   ・【v463】一覧から外した場所（status: unverified）とその登場は入れない
//   ・期間限定のコラボ・これから開催の予定・メンバーが行った場所を混ぜないように、場所ごとの「何の場所か」（placeType）を添える
//     collab＝期間限定のコラボ・展示（メンバーの来場とは限らない）／upcoming＝これから開催の予定（まだ開催していない）／
//     other＝それ以外（ライブ・撮影・番組など、記録のある出来事）。日付は「今日」ではなく addedOn の日で決める（作り直すまで変わらない）
//
// 使い方（リポジトリの一番上で）：
//   node tools/seichi/build-recent-additions.mjs [--check]
//     --check … 書き直さずに、今のファイルと同じかだけを見る（違えば終了コード 1）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const OUT = path.join(REPO, "js/data/seichiRecentAdditions.js");
export const RECENT_GROUPS = 4;

// 版ごとの一言（人が書く。無い版は数から作る）
const NOTES = {
  v461: "東京ドーム公演の開催記念コラボの残りの施設（三井アウトレットパーク・ステラタウン・ラブラ万代・トレッサ横浜）と東京ドームシティのコラボ、公式 YouTube・MV のロケ地（ファンの調査による推定）など。v461 seichi10 の追加調査",
  v460: "東京ドーム公演の開催記念コラボの会場（三井アウトレットパーク・ららぽーと）など。v460 seichi9 の追加調査",
};

const versionNumber = (version) => Number(String(version).replace(/^v/, ""));

// 場所が「何の場所か」：その版で足した登場（無ければ場所の登場全部）から決める
export function placeTypeOf(spot, appearances, asOf) {
  const list = appearances.length > 0 ? appearances : [];
  if (list.length > 0 && list.every((item) => item.kind === "collab" || item.kind === "exhibition")) return "collab";
  if (list.length > 0 && list.every((item) => typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && item.date > asOf)) return "upcoming";
  if (spot?.category === "collab-shop" && list.length === 0) return "collab";
  return "other";
}

// 【v463 seichi11】画面に出す場所・登場（確認済み・推定）だけを使う。一覧から外した場所（status: unverified）を
//   質問AI が「最近追加された聖地」として答えないように（spotId はデータに残っているが、一覧・地図・検索には出していない）
const PUBLIC_STATUSES = ["confirmed", "fan-probable"];
export function buildRecentAdditions({ spots: allSpots, appearances: allAppearances, groups = RECENT_GROUPS }) {
  const spots = allSpots.filter((spot) => PUBLIC_STATUSES.includes(spot?.status));
  const publicSpotIds = new Set(spots.map((spot) => spot.spotId));
  const appearances = allAppearances.filter((item) => PUBLIC_STATUSES.includes(item?.status) && publicSpotIds.has(item.spotId));
  const spotById = new Map(spots.map((spot) => [spot.spotId, spot]));
  const versions = [...new Set([...spots, ...appearances].map((item) => item.addedIn).filter(Boolean))].sort((a, b) => versionNumber(b) - versionNumber(a)).slice(0, groups);
  return versions.map((version) => {
    const newSpots = spots.filter((spot) => spot.addedIn === version);
    const newSpotIds = new Set(newSpots.map((spot) => spot.spotId));
    const added = appearances.filter((item) => item.addedIn === version);
    const onExisting = added.filter((item) => !newSpotIds.has(item.spotId));
    const addedOn = [...newSpots, ...added].map((item) => item.addedOn).filter(Boolean).sort().at(-1) ?? null;
    const placeTypes = {};
    newSpots.forEach((spot) => {
      placeTypes[spot.spotId] = placeTypeOf(spot, added.filter((item) => item.spotId === spot.spotId), addedOn);
    });
    onExisting.forEach((item) => {
      placeTypes[item.spotId] ??= placeTypeOf(spotById.get(item.spotId), onExisting.filter((other) => other.spotId === item.spotId), addedOn);
    });
    return {
      version,
      addedOn,
      note: NOTES[version] ?? `新しい場所 ${newSpots.length}か所・すでにある場所に足した登場 ${onExisting.length}件`,
      spotIds: newSpots.map((spot) => spot.spotId),
      appearances: onExisting.map((item) => ({ id: item.appearanceId, spotId: item.spotId, title: item.title })),
      placeTypes,
    };
  });
}

const literal = (value, indent = "") => {
  if (Array.isArray(value)) {
    if (value.length === 0) return "Object.freeze([])";
    return `Object.freeze([\n${value.map((item) => `${indent}  ${literal(item, `${indent}  `)},`).join("\n")}\n${indent}])`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) return "Object.freeze({})";
    // 登場の行は1行に（読みやすさ）
    if ("id" in value && "title" in value) return `Object.freeze({ ${entries.map(([key, item]) => `${key}: ${JSON.stringify(item)}`).join(", ")} })`;
    return `Object.freeze({\n${entries.map(([key, item]) => `${indent}  ${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${literal(item, `${indent}  `)},`).join("\n")}\n${indent}})`;
  }
  return JSON.stringify(value);
};

export function renderRecentAdditions(groups) {
  return `// 聖地巡礼に「最近足した場所・登場」の控え（2026-12-23 v460 qa9 新設。v461 seichi10 から tools/seichi/build-recent-additions.mjs が作る。手で直さない）。
//
// 【何のためか】
// 質問AI の「最近追加された聖地は？」に答えるため（聖地のデータ本体を読まずに答える。軽さのため）。
// 【元のデータ】場所（js/data/seichiSpots.js）・登場（js/data/seichiAppearances.js）の addedOn・addedIn。
//   - addedOn は「アプリのデータに入った日」（本線に入った日・日本時間）。公式の発表の日・メンバーが訪れた日・公開の日ではない。
//   - addedIn はその場所・登場が初めて公開された版。v460 より前の分は git の本線の履歴（tools/seichi/added-dates-from-git.mjs）で調べた。
//   - addedOn・addedIn の無いものは入れない（足した日を推測で作らない）。
// 【形】新しい版が先頭。spotIds はその版で新しく入った場所、appearances はすでにあった場所に足した登場（題は質問AI 用の写し）。
//   placeTypes：場所ごとに collab（期間限定のコラボ・展示。メンバーの来場とは限らない）／upcoming（これから開催の予定）／other（それ以外）。
//   期間限定のコラボ・これからの会場を「メンバーが訪れた聖地」と言わないために使う。
// 【作り直し方】データを直したら：node tools/seichi/build-recent-additions.mjs（tests/seichiV461.test.js がデータと同じかを確かめる）
export const SEICHI_RECENT_ADDITIONS = ${literal(groups)};
`;
}

const isMain = pathToFileURL(process.argv[1] ?? "").href === import.meta.url;
if (isMain) {
  const { SEICHI_SPOTS } = await import(pathToFileURL(path.join(REPO, "js/data/seichiSpots.js")).href);
  const { SEICHI_APPEARANCES } = await import(pathToFileURL(path.join(REPO, "js/data/seichiAppearances.js")).href);
  const text = renderRecentAdditions(buildRecentAdditions({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES }));
  if (process.argv.includes("--check")) {
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === text;
    console.log(same ? "控えはデータと同じです" : "控えがデータと違います（node tools/seichi/build-recent-additions.mjs で作り直してください）");
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, text, "utf8");
  console.log(`書き直しました：${path.relative(REPO, OUT)}（${text.length} 文字）`);
}
