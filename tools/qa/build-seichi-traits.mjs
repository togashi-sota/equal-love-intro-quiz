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

// 【2026-12-07 v442 qa-r30】聖地の情報の根拠（質問AI が「どうして聖地？」「情報の出どころは？」「確定？推定？」に答えるための小さな表）を
// js/data/qaSeichiFacts.js に書く。1件＝spotId: [根拠の文（最大 80 文字）, 情報源の種類（／区切り）]。座標だけの出典（Wikipedia・Wikidata・国土地理院）は数えない。
const SOURCE_KINDS = [
  [/(県|市|町|村|観光協会|観光局) ?公式 ?(X|Instagram|TikTok)/, () => "観光協会・自治体"],
  [/(イコノイジョイチャンネル|公式 YouTube|公式YouTube)/, () => "公式の YouTube・動画"],
  [/(つなぐ旅|番組|放送|テレビ)/, () => "テレビ番組"],
  [/(公式X|公式 X|公式Instagram|公式 Instagram|公式インスタ|公式TikTok|公式 TikTok|公式ブログ)/, (label) => (/＝LOVE 公式|イコラブ 公式/.test(label) ? "＝LOVE 公式の SNS" : "メンバー・関係者の公式 SNS")],
  [/(fan-x|ファンの X|ファンのX|ファンの投稿|ファンのInstagram|ファンの Instagram)/, () => "ファンの SNS の投稿"],
  [/(＝LOVE 公式|イコラブ 公式|equal-love\.jp|公式サイト（|公式 NEWS|特設サイト)/, () => "＝LOVE 公式サイト"],
  [/(YouTube|ユーチューブ)/, () => "公式の YouTube・動画"],
  [/(観光|観光協会|観光サイト|市役所|町役場|県庁|自治体|市 公式|町 公式|県 公式|復興庁)/, () => "観光協会・自治体"],
  [/(PR TIMES|新聞|民友|民報|NET|BARKS|Skream|ナタリー|ニュース|報道|号外|ORICON|オリコン|モデルプレス|WEB|Web|web|レポート|ナタリー|Mikiki|ASCII|THE FIRST TIMES|Pop'n'Roll|トラベルjp|記事|連載)/, () => "報道・ニュース"],
  [/(てゆーか|ロケ地|まとめ|ブログ|note|ファン|＠プレス|@プレス)/, () => "ファンのまとめ・ブログ"],
  [/(公式|お知らせ|アクセス|案内|撮影実績|店の|施設)/, () => "施設などの公式"],
];
const SKIP_SOURCE = /(Wikipedia|Wikidata|国土地理院|地理院|Google|OpenStreetMap)/i;
const sourceKinds = (spot) => [...new Set((spot.sources ?? []).filter((source) => !SKIP_SOURCE.test(source.label ?? "")).map((source) => {
  const label = `${source.label ?? ""} ${source.type ?? ""}`;
  const hit = SOURCE_KINDS.find(([re]) => re.test(label));
  return hit ? hit[1](label) : "そのほかの資料";
}))];
const shortText = (text) => {
  const plain = String(text ?? "").replace(/\s+/g, " ").trim();
  return plain.length > 80 ? `${plain.slice(0, 79)}…` : plain;
};
const facts = Object.fromEntries(SEICHI_SPOTS.filter((spot) => ["confirmed", "fan-probable"].includes(spot.status)).map((spot) => [spot.spotId, [shortText(spot.evidence), sourceKinds(spot).join("／")]]));
const factsBody = `// 質問AI が聖地の情報の根拠（どうして聖地か・情報の出どころ）に答えるための表（2026-12-07 v442 qa-r30 新設）。
// 【このファイルは tools/qa/build-seichi-traits.mjs が js/data/seichiSpots.js から作る。手で直さない】
// 1件＝spotId: [根拠の文（最大 80 文字）, 情報源の種類（／区切り）]。出典の URL は持たない（聖地巡礼の場所のページで見る）。
export const QA_SEICHI_FACTS = ${JSON.stringify(facts)};
`;
writeFileSync(path.join(root, "js/data/qaSeichiFacts.js"), factsBody);
console.log(`書きました：根拠 ${Object.keys(facts).length} か所（${Buffer.byteLength(factsBody)} バイト）`);
