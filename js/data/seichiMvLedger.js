// 聖地巡礼モード「MV・作品から探す（MV 図鑑）」の台帳（2026-12-03 UX v2 新設）。
// 【中身は別の調査担当が入れる。いまは空】空の間は、画面が今のデータ（js/data/songs.js の youtubeUrl と、
//   js/data/seichiAppearances.js の kind: "mv" の登場）から「撮影地あり／撮影地はまだ確認できていません」を出す
//   （js/seichiMvCatalog.js の buildMvCatalog）。台帳にその曲の記録があれば、台帳の内容を優先する。
//
// 【1件の形】（songId 1つにつき1件まで。知らない songId・形の違う値の行は、画面では使わない〈normalizeMvLedger〉）
//   {
//     songId: "zettai-idol-yamenaide",           // js/data/songs.js の id
//     mv: "official" | "none" | "unknown",       // 公式の MV があるか（none：MV は無い。曲の動画は振り付け動画など）
//     videoUrl: "https://www.youtube.com/watch?v=…" | null,  // 公式の MV の URL（mv が official のとき。無ければ songs.js の youtubeUrl を使う）
//     publishedAt: "YYYY-MM-DD" | null,          // MV の公開日
//     locationResearch: "found" | "partial" | "not-found" | "not-applicable",
//                                                // 撮影地の調べ：見つかった／一部だけ／調べたが見つからない／対象外（スタジオ・CG など）
//     checkedAt: "YYYY-MM-DD",                   // 確かめた日
//     note: string | null,                       // 短いメモ（自分の言葉で。ほかのサイトの文を写さない）
//   }
// 【決まり】推測で mv: "official" にしない。撮影地そのもの（場所・登場）は今までどおり seichiSpots.js・seichiAppearances.js に入れる。
export const SEICHI_MV_LEDGER = [];
