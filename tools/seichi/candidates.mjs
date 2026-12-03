// 聖地の「候補」ファイルを確かめるツール（開発者向け・2026-12-03新設）。アプリの画面からは使わない。
//
// 本人や友達がアプリの「新しい聖地の候補を作る」で書き出したファイル（seichi-candidates-YYYY-MM-DD.json）を読み、
//   1. 形を確かめる（壊れた候補・知らない形は読まない）
//   2. すでにアプリにある聖地と、名前・元の URL が重なっていないかを見る
//   3. 確かめる人のためのチェックリストを出す
//   4. --out を付けると、調査の下書き（status: "unverified"・precision: "unknown" のスポットと登場の形）を書き出す
// 下書きは、アプリのデータ（js/data/）には絶対に自動で入れない。調査・確認（公式・本人の投稿・施設の公式などで照合）をして、
// 確認状態・座標・根拠・出典を人が書き入れ、node tools/seichi/validate.mjs で確かめてから、手で js/data/ に足す（候補発見と公開承認を分ける）。
//
// 使い方：node tools/seichi/candidates.mjs <候補のファイル> [--out <下書きの書き出し先 .json>]
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const importRepo = (relative) => import(pathToFileURL(path.join(REPO, relative)).href);

const { parseCandidateFile } = await importRepo("js/seichiCandidate.js");
const { SEICHI_SPOTS } = await importRepo("js/data/seichiSpots.js");
const { SEICHI_APPEARANCES } = await importRepo("js/data/seichiAppearances.js");
const { SEICHI_KIND_LABELS, SEICHI_REVIEW_WORDS, isFanSiteUrl } = await importRepo("js/seichiSchema.js");
const { normalizeSearchText } = await importRepo("js/searchNormalize.js");

const file = process.argv[2];
const outIndex = process.argv.indexOf("--out");
const outFile = outIndex >= 0 ? process.argv[outIndex + 1] : null;
if (!file || !existsSync(file)) {
  console.log("使い方：node tools/seichi/candidates.mjs <候補のファイル> [--out <下書き.json>]");
  process.exitCode = 1;
} else {
  const { candidates, problems } = parseCandidateFile(await readFile(file, "utf8"));
  console.log(`候補のファイル：${file}`);
  console.log(`読めた候補 ${candidates.length} 件・問題 ${problems.length} 件`);
  problems.forEach((problem) => console.log(`  ✗ ${problem}`));

  const nameKeys = new Map(SEICHI_SPOTS.map((spot) => [normalizeSearchText(spot.name), spot.spotId]));
  const knownUrls = new Map();
  SEICHI_APPEARANCES.forEach((item) => {
    [item.url, item.post?.url, ...(item.sources ?? []).map((source) => source.url)].filter(Boolean).forEach((url) => knownUrls.set(url, item.spotId));
  });

  const drafts = { SEICHI_SPOTS: [], SEICHI_APPEARANCES: [] };
  candidates.forEach((candidate, index) => {
    console.log(`\n[${index + 1}] ${candidate.placeName}（${candidate.prefecture ?? "都道府県不明"}）`);
    console.log(`    元：${candidate.sourceUrl}`);
    console.log(`    種類：${candidate.kind ? SEICHI_KIND_LABELS[candidate.kind] : "不明"}／メンバー：${candidate.memberIds.join("・") || "不明"}／作成：${candidate.createdAt ?? "?"}`);
    if (candidate.memo) console.log(`    メモ：${candidate.memo}`);
    const sameName = nameKeys.get(normalizeSearchText(candidate.placeName));
    if (sameName) console.log(`    △ 同じ名前のスポットがすでにあります：${sameName}（登場を足すだけでよいか確かめる）`);
    const sameUrl = knownUrls.get(candidate.sourceUrl);
    if (sameUrl) console.log(`    △ この元の URL はすでに「${sameUrl}」の登場・出典にあります`);
    if (isFanSiteUrl(candidate.sourceUrl)) console.log("    △ 元がまとめサイトです。公式・本人の投稿などの一次情報で確かめてください（写さない）");
    const word = SEICHI_REVIEW_WORDS.find((item) => `${candidate.placeName} ${candidate.memo}`.includes(item));
    if (word) console.log(`    ⚠ 「${word}」という言葉があります。自宅・学校・住宅街など、載せてはいけない場所でないか確かめる`);
    console.log("    確かめること：①元の投稿・動画を自分で見た ②一般に訪問できる公開の場所 ③私的な行動の追跡にならない ④A確認済み/Bファン調査で有力/C未確認 を決めた ⑤座標は推測で細かくしない");
    const spotId = `candidate-${index + 1}`;
    drafts.SEICHI_SPOTS.push({
      spotId,
      name: candidate.placeName,
      prefecture: candidate.prefecture,
      city: null,
      address: candidate.address,
      lat: null,
      lng: null,
      precision: "unknown",
      category: "other",
      groups: ["equal-love"],
      status: "unverified",
      evidence: "",
      visit: "ok",
      cautions: [],
      closed: null,
      sources: [],
      lastChecked: candidate.createdAt,
      candidateNote: { candidateId: candidate.candidateId, memo: candidate.memo },
    });
    drafts.SEICHI_APPEARANCES.push({
      appearanceId: `${spotId}--source`,
      spotId,
      kind: candidate.kind ?? "sns",
      title: "",
      date: null,
      songIds: [],
      memberIds: candidate.memberIds,
      liveId: null,
      url: candidate.kind === "sns" ? null : candidate.sourceUrl,
      timeSeconds: null,
      scene: "",
      shotHint: null,
      status: "unverified",
      evidence: "",
      sources: [],
      ...(candidate.kind === "sns" || !candidate.kind ? { post: { url: candidate.sourceUrl, author: "", postedAt: null, platform: "other", accessible: true } } : {}),
    });
  });

  if (outFile) {
    await writeFile(outFile, `${JSON.stringify(drafts, null, 2)}\n`, "utf8");
    console.log(`\n調査の下書きを書き出しました：${outFile}（アプリのデータではありません。確かめてから手で js/data/ に足す）`);
  }
  process.exitCode = problems.length > 0 && candidates.length === 0 ? 1 : 0;
}
