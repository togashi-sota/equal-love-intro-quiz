// 全体検索の聖地の索引（js/data/seichiSearchSummary.js）の1行を作る計算（2026-12-03 UX v2）。DOM に触れない。
// tools/seichi/build-search-summary.mjs（ファイルを作る）と tests（ファイルの中身がデータと同じか確かめる）の両方で使う。
// 起動時には読まない（全体検索が読むのは、できあがった js/data/seichiSearchSummary.js だけ）。
import { SEICHI_CATEGORY_LABELS } from "./seichiSchema.js";
import { isOverseasSpot, countryNameOf, overseasSearchTerms } from "./seichiOverseas.js";

// index：js/seichiModel.js の buildSeichiIndex の結果（画面に出してよい場所だけが入っている）
// 戻り値：[[spotId, name, prefecture, city, categoryLabel, songIds, memberIds], ...]（データの並び順）
// 【v437 海外】海外の場所の行だけ：3つ目に国名（都道府県の代わり）、8つ目に { country, localName, placeLevel, works, terms }。
//   works：[[種類, 題名, 日付 or null], …]（質問AI が「海外で撮影した MV」「海外のライブ」を答えるため。画面に出してよい登場だけ・最大6件）
//   国内の行は今までどおり7つ（このファイルの大きさ・全体検索の動きは変わらない）
export const OVERSEAS_WORKS_MAX = 6;
export function buildSeichiSearchRows(index) {
  return index.entries.map((entry) => {
    const overseas = isOverseasSpot(entry.spot);
    const row = [
      entry.id,
      entry.spot.name,
      overseas ? countryNameOf(entry.spot) : entry.spot.prefecture,
      entry.spot.city ?? "",
      SEICHI_CATEGORY_LABELS[entry.spot.category] ?? "",
      [...entry.songIds].sort(),
      [...entry.memberIds].sort(),
    ];
    if (overseas) {
      row.push({
        country: entry.spot.country,
        localName: entry.spot.localName ?? null,
        placeLevel: entry.spot.placeLevel ?? null,
        // 【v438 E1】4つ目は根拠の種類（撮影協力だけ・取材の訪問だけを、質問AI が撮影地と断定しないため。無ければ省く）
        works: entry.appearances.slice(0, OVERSEAS_WORKS_MAX).map((item) => (item.evidenceKind ? [item.kind, item.title, item.date ?? null, item.evidenceKind] : [item.kind, item.title, item.date ?? null])),
        // 【v439】全体検索で、英語の国名・都市名（Taiwan・USA・Taipei・Cebu など）でも見つかるように（js/seichiOverseas.js の overseasSearchTerms）
        terms: overseasSearchTerms(entry.spot),
      });
    }
    return row;
  });
}
