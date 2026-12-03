// 全体検索の聖地の索引（js/data/seichiSearchSummary.js）の1行を作る計算（2026-12-03 UX v2）。DOM に触れない。
// tools/seichi/build-search-summary.mjs（ファイルを作る）と tests（ファイルの中身がデータと同じか確かめる）の両方で使う。
// 起動時には読まない（全体検索が読むのは、できあがった js/data/seichiSearchSummary.js だけ）。
import { SEICHI_CATEGORY_LABELS } from "./seichiSchema.js";

// index：js/seichiModel.js の buildSeichiIndex の結果（画面に出してよい場所だけが入っている）
// 戻り値：[[spotId, name, prefecture, city, categoryLabel, songIds, memberIds], ...]（データの並び順）
export function buildSeichiSearchRows(index) {
  return index.entries.map((entry) => [
    entry.id,
    entry.spot.name,
    entry.spot.prefecture,
    entry.spot.city ?? "",
    SEICHI_CATEGORY_LABELS[entry.spot.category] ?? "",
    [...entry.songIds].sort(),
    [...entry.memberIds].sort(),
  ]);
}
