// 歌詞クイズの事前計算一覧（js/data/lyricsAmbiguityIndex.js）を、端末に入る歌詞データから作り直す道具。
// （2026-12-15 v450 新設。2026-10-28 の tools/feature-research/.../analyze.mjs --write-index の後継。
//  判定はアプリ本体の js/lyricsQuestionUniqueness.js をそのまま使うので、アプリと判定がずれない。）
//
// 使い方（worktree のルートで）:
//   node tools/lyrics-uniqueness/build-ambiguity-index.mjs <歌詞の -timing.json があるフォルダ> [--check]
//   --check … 書き出さず、今の一覧と同じかどうかだけを表示する（歌詞を差し替えたあとの確認用）
//
// 【重要・著作権】このファイルにも、書き出す一覧にも、歌詞本文は書かない。曲ID・内容ハッシュ・
// 行数・行番号だけ。歌詞のフォルダは git の外（本人の端末）にあり、読むだけで変更しない。
//
// 【一覧に載せる行】別の曲と「完全一致」「部分一致」「ほぼ同じ（端の1〜2文字違い）」「長音『ー』だけ違う」になる行。
// 端末に歌詞が無い曲との重複を補うためのもの（オンライン対戦は出題範囲の曲どうししか比べないため、
// 範囲外の曲との重複はこの一覧が頼り）。内容ハッシュが一致する端末だけで使われるので、歌詞が
// 修正されると自動的に使われなくなる（古い一覧で関係ない行を消すことはない）。
// 【作り直したら】js/lyricsQuizBattleCompatibility.js の一覧のハッシュ（tablesSignature）が変わり、
// 古い一覧の端末とは同じ部屋で対戦を始めない（アプリの更新を案内する）。

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const lyricsDir = process.argv[2];
const CHECK_ONLY = process.argv.includes("--check");
if (!lyricsDir || !fs.existsSync(lyricsDir)) {
  console.error("歌詞のフォルダを指定してください（例：assets/lyrics/local）");
  process.exit(1);
}

const importApp = (relativePath) => import(pathToFileURL(path.join(ROOT, relativePath)).href);
const { SONGS } = await importApp("js/data/songs.js");
const { computeLyricsContentHash } = await importApp("js/lyricsSegmentEngine.js");
const { isLyricsQuizEligibleSong } = await importApp("js/lyricsQuizQuestionBuilder.js");
const { buildUniquenessCorpus, computeAmbiguousLinesForSong, AMBIGUITY_REASON, LYRICS_UNIQUENESS_RULES_VERSION } =
  await importApp("js/lyricsQuestionUniqueness.js");
const { LYRICS_AMBIGUITY_INDEX } = await importApp("js/data/lyricsAmbiguityIndex.js");

// アプリの取り込み（js/lyricsStorage.js の normalizeLyricsData）と同じく、4項目だけにする。
function readTimingLines(songId) {
  const filePath = path.join(lyricsDir, `${songId}-timing.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return (raw.lines ?? []).map((line) => ({ line: line.line, text: line.text, start: line.start, end: line.end }));
}

const entries = [];
const missing = [];
for (const song of SONGS.filter(isLyricsQuizEligibleSong)) {
  const lines = readTimingLines(song.id);
  if (lines && lines.length > 0) entries.push({ song, lines });
  else missing.push(song.id);
}

const CROSS_SONG_REASONS = new Set([
  AMBIGUITY_REASON.CROSS_SONG_EXACT,
  AMBIGUITY_REASON.CROSS_SONG_SUBSTRING,
  AMBIGUITY_REASON.CROSS_SONG_NEAR,
  AMBIGUITY_REASON.CROSS_SONG_LONG_VOWEL,
]);
const corpus = buildUniquenessCorpus(entries);
const songs = {};
for (const entry of [...entries].sort((a, b) => (a.song.id < b.song.id ? -1 : 1))) {
  // 古い一覧・手作業の一覧は使わず、歌詞どうしの比較だけで決める。
  const reasons = computeAmbiguousLinesForSong(entry, corpus, { ambiguityIndex: { songs: {} }, manualExclusions: {} });
  const ambiguousLines = [...reasons].filter(([, reason]) => CROSS_SONG_REASONS.has(reason)).map(([lineNumber]) => lineNumber);
  songs[entry.song.id] = {
    contentHash: computeLyricsContentHash(entry.lines),
    lineCount: entry.lines.length,
    ambiguousLines: [...new Set(ambiguousLines)].sort((a, b) => a - b),
  };
}

const changed = Object.keys({ ...songs, ...LYRICS_AMBIGUITY_INDEX.songs }).filter(
  (songId) => JSON.stringify(songs[songId]) !== JSON.stringify(LYRICS_AMBIGUITY_INDEX.songs[songId])
);
const lineTotal = Object.values(songs).reduce((sum, data) => sum + data.ambiguousLines.length, 0);
console.log(`対象 ${entries.length}曲（歌詞なし ${missing.length}曲${missing.length ? `：${missing.join(",")}` : ""}）／一覧の行 ${lineTotal}行／今の一覧と違う曲 ${changed.length}曲`);
if (changed.length) console.log(`違う曲：${changed.join(",")}`);
if (CHECK_ONLY) process.exit(0);

// 改行は今の一覧のファイルに合わせる（作り直したときに、変わっていない行まで差分にならないように）。
const INDEX_PATH = path.join(ROOT, "js/data/lyricsAmbiguityIndex.js");
const NEWLINE = fs.existsSync(INDEX_PATH) && fs.readFileSync(INDEX_PATH, "utf8").includes("\r\n") ? "\r\n" : "\n";
const body = [
  "// 自動生成ファイル（手で編集しない）。生成元：tools/lyrics-uniqueness/build-ambiguity-index.mjs",
  "// 歌詞クイズの「別の曲にも出てくる行」の事前計算一覧（js/lyricsQuestionUniqueness.jsが使う）。",
  "// 【重要・著作権】歌詞本文は含まない。曲ID・内容ハッシュ（FNV-1a 32bit、js/lyricsSegmentEngine.jsの",
  "// computeLyricsContentHash）・行数・除外する行番号だけ。端末の歌詞と内容ハッシュが一致する曲だけに使われる。",
  "// 載せる行：別の曲と完全一致・部分一致・ほぼ同じ（端の1〜2文字違い）・長音「ー」だけ違う行。",
  "// 【再生成したら】一覧のハッシュが変わるため、古い一覧の端末とは対戦を始めない（js/lyricsQuizBattleCompatibility.js）。",
  `// 生成日: ${new Date().toLocaleDateString("sv-SE")} / 対象: ${entries.length}曲`,
  "export const LYRICS_AMBIGUITY_INDEX = Object.freeze({",
  `  rulesVersion: ${LYRICS_UNIQUENESS_RULES_VERSION},`,
  "  songs: {",
  ...Object.entries(songs).map(([id, data]) => `    ${JSON.stringify(id)}: ${JSON.stringify(data)},`),
  "  },",
  "});",
  "",
].join(NEWLINE);
fs.writeFileSync(INDEX_PATH, body);
console.log("js/data/lyricsAmbiguityIndex.js を書き出しました");
