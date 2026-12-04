// 聖地の「場所そのものの写真」のデータ（2026-12-04 v437 新設。形は C:\EqualLove-ai-lab\v437\CONTRACTS.md の B）。
// 中身は写真の調査担当が入れる（いまは空）。画面（js/seichiPlacePhoto.js・js/seichiScreen.js）は、ここに入った写真を
// カード・地図のプレビュー・場所の詳細に出し、詳細では出典（作者・ライセンス・元のページ・改変）を出す。
//
// 1件の形：
// {
//   spotId: "makuhari-messe",                                // js/data/seichiSpots.js の spotId
//   file: "assets/seichi-photos/makuhari-messe.webp",        // 縮小済み（長い辺 640px 程度・1枚 60KB 以内が目安）。リポジトリの中の相対パスだけ
//   width: 640, height: 427,
//   alt: "幕張メッセの外観",                                   // 何が写っているか（短く）
//   author: "…",                                              // Commons の作者表記
//   license: "CC BY-SA 4.0",                                  // CC0 / Public domain / CC BY x.x / CC BY-SA x.x
//   licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
//   sourceTitle: "File:….jpg",
//   sourceUrl: "https://commons.wikimedia.org/wiki/File:….jpg",
//   changes: "縮小・切り抜き",                                 // 改変した内容（BY・BY-SA の表示に使う）
//   subject: "exterior" | "interior" | "landmark" | "station" | "area",
//   verifiedBy: "researcher" | "verifier",                    // 独立の検証役が確かめたら verifier
// }
//
// 【守ること】
// ・画像は Service Worker の事前キャッシュに入れない（画面を開いても 260 か所を一度に読まない。カードの画像は遅延読み込み）。
// ・形に合わない行は画面に出さない（js/seichiPlacePhoto.js の normalizeSpotPhotos が外す。テストで形を確かめる）。
// ・公式の写真・MV の画面・SNS の画像は入れない（自由なライセンスの、場所そのものの写真だけ）。
export const SEICHI_SPOT_PHOTOS_CHECKED_ON = "2026-12-04";
export const SEICHI_SPOT_PHOTOS = [];
