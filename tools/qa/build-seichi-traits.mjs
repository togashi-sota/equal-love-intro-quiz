// 質問AI の「聖地のおすすめ」に使う小さな表（js/data/qaSeichiTraits.js）を、聖地のデータ本体（js/data/seichiSpots.js）から作る（2026-12-07 v441 新設）。
// 使い方：node tools/qa/build-seichi-traits.mjs（リポジトリのいちばん上で）
// 聖地のデータ本体は大きい（約450KB）ので質問AI は読まない。おすすめに要る「確かさ・訪問できるか・閉館か」だけをここに写す。
// 聖地のデータが変わったら作り直す（tests/qaGuide.test.js が、本体と同じかを確かめる。本体に無い場所は「確かさ不明」として扱う）。
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = process.cwd();
const { SEICHI_SPOTS } = await import(pathToFileURL(path.join(root, "js/data/seichiSpots.js")).href);
const rows = SEICHI_SPOTS.filter((spot) => ["confirmed", "fan-probable"].includes(spot.status)).map((spot) => `${spot.spotId}:${spot.status === "confirmed" ? "c" : "f"}${spot.visit === "ok" ? "o" : spot.visit === "outside-only" ? "x" : "n"}${spot.closed ? "1" : "0"}`);
const body = `// 質問AI の聖地のおすすめに使う表（2026-12-07 v441 新設）。
// 【このファイルは tools/qa/build-seichi-traits.mjs が js/data/seichiSpots.js から作る。手で直さない】
// 1件＝"spotId:SVC"。S＝確かさ（c 確認済み・f ファン調査による推定）／V＝訪問（o 訪問できる・x 外から見るだけ・n 訪問をおすすめしない）／C＝閉館・移転（1）か。
// 聖地のデータ本体（大きい）を質問AI で読まないための写し。本体に無い場所は「確かさ不明」として扱う（おすすめで優先しない）。
export const QA_SEICHI_TRAITS_TEXT = ${JSON.stringify(rows.join(" "))};
`;
writeFileSync(path.join(root, "js/data/qaSeichiTraits.js"), body);
console.log(`書きました：${rows.length} か所`);
