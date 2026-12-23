// 聖地の確認待ちの候補を、毎日の自動更新の「実行のまとめ（Summary）」に出す形にする（2026-12-23 v461 wf10 新設）。
// 候補を作るのは scripts/candidates/seichiAutoCandidates.mjs（中身は seichi の係の持ち分。ここは呼び出したあとの形を整えるだけ）。
//
// 【なぜ分けるか】YouTube Data API で取ったデータ（動画の題・公開日）は、YouTube API サービスの開発者ポリシー III.E.4.d で
//   30日を超えて保存できない。Summary は実行の記録として最長90日残る（リポジトリの設定による）ので、
//   YouTube のデータから作った候補（新しい MV・ロケらしい動画）は、Summary には「件数」だけを書く。
//   題と根拠のリンクは、7日で消えるレビュー用のファイル（Actions の成果物 review-candidates）にだけ入れる。
// 【確定しない】聖地のデータ（js/data/seichi*.js）には書かない。公開もしない。人が確かめてから足す（tools/seichi の手順）。
//
// 使い方：
//   node scripts/candidates/seichi-candidates-summary.mjs --in <seichiAutoCandidates の --out の JSON> --summary <Summary に足す .md>
import { describeSeichiAutoCandidates, SEICHI_AUTO_KIND_LABELS } from "./seichiAutoCandidates.mjs";

// YouTube Data API のデータから作る候補の種類（Summary に題を書かない）
export const YOUTUBE_API_CANDIDATE_KINDS = Object.freeze(["mv", "youtube"]);

// Summary 用：YouTube の候補を外し、外した件数を種類ごとに返す
export function splitSeichiCandidatesForSummary(result) {
  const candidates = Array.isArray(result?.candidates) ? result.candidates : [];
  const withheld = {};
  YOUTUBE_API_CANDIDATE_KINDS.forEach((kind) => (withheld[kind] = candidates.filter((row) => row?.kind === kind).length));
  const kept = candidates.filter((row) => !YOUTUBE_API_CANDIDATE_KINDS.includes(row?.kind));
  return { summaryResult: { ...result, candidates: kept }, withheld };
}

// Summary に書く Markdown。YouTube の候補の見出しは「○件（題はレビュー用のファイル）」にする
export function describeSeichiCandidatesSummary(result, { artifactName = "review-candidates", retentionDays = 7 } = {}) {
  const { summaryResult, withheld } = splitSeichiCandidatesForSummary(result);
  let text = describeSeichiAutoCandidates(summaryResult);
  const notes = [];
  YOUTUBE_API_CANDIDATE_KINDS.forEach((kind) => {
    const label = SEICHI_AUTO_KIND_LABELS[kind] ?? kind;
    const count = withheld[kind];
    const heading = `### ${label}：0件`;
    const replaced = `### ${label}：${count}件（YouTube のデータなので、題はここに書かない）`;
    if (count > 0 && text.includes(heading)) text = text.replace(heading, replaced);
    if (count > 0) notes.push(`${label} ${count}件`);
  });
  // 入力の行の「YouTube 取得の日時」は API のデータの日時ではなく、取得した時刻なので残してよい
  const footer = notes.length
    ? `\n> YouTube のデータから作った候補（${notes.join("・")}）の題と根拠は、この実行の成果物「${artifactName}」（${retentionDays}日で消える）にあります。YouTube API の決まりで、30日より長く残る実行の記録には書きません。\n`
    : "";
  return `${text}${footer}`;
}

const isMain = typeof process !== "undefined" && (await import("node:url")).pathToFileURL(process.argv[1] ?? "").href === import.meta.url;
if (isMain) {
  const { readFile, appendFile } = await import("node:fs/promises");
  const arg = (name) => {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : null;
  };
  const input = arg("--in");
  const summary = arg("--summary");
  if (!input || !summary) throw new Error("--in と --summary が要る");
  const result = JSON.parse(await readFile(input, "utf8"));
  await appendFile(summary, describeSeichiCandidatesSummary(result), "utf8");
  const { withheld } = splitSeichiCandidatesForSummary(result);
  console.log(`Summary に書いた（YouTube の候補は件数だけ：${JSON.stringify(withheld)}）`);
}
