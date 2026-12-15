// 【2026-12-15 v452】歌詞クイズの手作業の一覧（js/data/lyricsUniquenessManualList.js）の点検。
// 歌詞パックを更新したとき（行を足した・消した・文を直した）に、一覧の行番号と照合値がずれていないかを確かめる。
//
// 使い方（開発用の PC で。歌詞は読むだけで、どこにも書き出さない）：
//   node tools/lyrics-uniqueness/check-manual-fingerprints.mjs <歌詞のフォルダ（<曲ID>-timing.json が並ぶ所）>
// 出すもの：曲ID・行番号・判定だけ（歌詞本文・照合値の計算元は出さない）。
//   OK        … 書いた行番号の行の照合値が一致（いつもの状態）
//   MOVED     … 行番号の行は一致せず、同じ曲の別の行で一致（行がずれた。アプリは正しく外すが、一覧の行番号を直す）
//   NOT_FOUND … どこにも一致しない（文が直された・消えた。アプリは書いた行番号の行を外す。一覧を見直す）
//   NO_LYRICS … 歌詞ファイルが無い
// 一覧の全行が OK でなければ、終わりの状態を 1 にする（警告）。

import fs from "node:fs";
import path from "node:path";
import { computeManualLineFingerprint } from "../../js/lyricsQuestionUniqueness.js";
import {
  LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS,
  LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS,
} from "../../js/data/lyricsUniquenessManualList.js";

const lyricsDir = process.argv[2];
if (!lyricsDir) {
  console.error("使い方: node tools/lyrics-uniqueness/check-manual-fingerprints.mjs <歌詞のフォルダ>");
  process.exit(2);
}

const counts = { OK: 0, MOVED: 0, NOT_FOUND: 0, NO_LYRICS: 0, NO_FINGERPRINT: 0 };
for (const [songId, lineNumbers] of Object.entries(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS)) {
  const file = path.join(lyricsDir, `${songId}-timing.json`);
  const lines = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).lines ?? [] : null;
  for (const lineNumber of lineNumbers) {
    const expected = LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS[songId]?.[lineNumber];
    let status;
    if (!expected) status = "NO_FINGERPRINT";
    else if (!lines) status = "NO_LYRICS";
    else {
      const current = lines.find((line) => line.line === lineNumber);
      if (current && computeManualLineFingerprint(songId, current.text) === expected) status = "OK";
      else {
        const moved = lines.filter((line) => computeManualLineFingerprint(songId, line.text) === expected).map((line) => line.line);
        status = moved.length > 0 ? "MOVED" : "NOT_FOUND";
        if (moved.length > 0) console.log(`${status} ${songId}#${lineNumber} → 一致した行 ${moved.join(",")}`);
      }
    }
    counts[status] += 1;
    if (status !== "OK" && status !== "MOVED") console.log(`${status} ${songId}#${lineNumber}`);
  }
}
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`手作業の一覧 ${total}行：`, JSON.stringify(counts));
if (counts.OK !== total) {
  console.log("警告：一覧の行番号・照合値の見直しが要ります（js/data/lyricsUniquenessManualList.js）。");
  process.exit(1);
}
