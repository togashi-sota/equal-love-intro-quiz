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
// Summary に題まで書いてよい種類（YouTube API を使わない情報源だけ：公式 NEWS・公式 SCHEDULE・リポジトリの聖地のデータ）。
// 【守り】ここに無い種類（seichiAutoCandidates に新しい種類が増えた・名前が変わった）は、題を書かず件数だけにする。
//   許可した物だけを出す形にしておけば、知らない種類の YouTube の題が Summary（90日残る）に漏れない
// 【v461 統合】seichi10 が足した3種類（past-schedule：聖地のデータの登場の題／watch：tools/seichi/candidate-watch.json の人が書いた控え／
//   data：聖地のデータの点検）は、どれもリポジトリのデータで YouTube API を使わないので、題を書いてよい種類に入れる
export const SUMMARY_TITLE_KINDS = Object.freeze(["live-venue", "live-schedule", "news-place", "recheck", "past-schedule", "watch", "data"]);

// Summary 用：題を書いてよい種類だけを残し、外した件数を種類ごとに返す
export function splitSeichiCandidatesForSummary(result) {
  const candidates = Array.isArray(result?.candidates) ? result.candidates : [];
  const withheld = {};
  YOUTUBE_API_CANDIDATE_KINDS.forEach((kind) => (withheld[kind] = 0));
  candidates.forEach((row) => {
    if (SUMMARY_TITLE_KINDS.includes(row?.kind)) return;
    const kind = String(row?.kind ?? "不明");
    withheld[kind] = (withheld[kind] ?? 0) + 1;
  });
  const kept = candidates.filter((row) => SUMMARY_TITLE_KINDS.includes(row?.kind));
  return { summaryResult: { ...result, candidates: kept }, withheld };
}

// Summary に書く Markdown。外した種類の見出しは「○件（題はレビュー用のファイル）」にする
export function describeSeichiCandidatesSummary(result, { artifactName = "review-candidates", retentionDays = 7 } = {}) {
  const { summaryResult, withheld } = splitSeichiCandidatesForSummary(result);
  let text = describeSeichiAutoCandidates(summaryResult);
  const notes = [];
  Object.entries(withheld).forEach(([kind, count]) => {
    if (count === 0) return;
    const label = SEICHI_AUTO_KIND_LABELS[kind] ?? kind;
    const heading = `### ${label}：0件`;
    const reason = YOUTUBE_API_CANDIDATE_KINDS.includes(kind) ? "YouTube のデータなので、題はここに書かない" : "新しい種類なので、題はここに書かない";
    if (text.includes(heading)) text = text.replace(heading, `### ${label}：${count}件（${reason}）`);
    notes.push(`${label} ${count}件`);
  });
  // 入力の行の「YouTube 取得の日時」は、こちらが取得した時刻（API のデータの中身ではない）なので残してよい
  const footer = notes.length
    ? `\n> 次の候補（${notes.join("・")}）の題と根拠は、この実行の成果物「${artifactName}」（${retentionDays}日で消える）にあります。YouTube API の決まりで、30日より長く残る実行の記録には YouTube のデータを書きません。\n`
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
