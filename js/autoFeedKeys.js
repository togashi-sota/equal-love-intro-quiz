// 自動取得の情報の「印（キー）」と、人の判断で隠すものの一覧（2026-12-04 v437 新設・自動更新の担当）。
//
// ・自動で見つけた1件ごとに、日がたっても変わらない印を付ける（毎日の Issue で同じものを何度も並べないため・人の判断を結びつけるため）。
//     作品（公式の DISCOGRAPHY）：release:<公式の作品の番号>
//     ライブ（公式の SCHEDULE）　：live:<公演名から作った短い印>
//     MV（公式 YouTube）　　　　：mv:<動画の ID>
//     最新情報（公式の NEWS）　　：news:<公式の記事の番号>
//     曲（作品ページの収録曲）　　：song:<曲名から作った短い印>
//     更新漏れの点検　　　　　　：check:<点検の種類>:<データの id>
// ・人の判断（data/review/decisions.json）で「図鑑に登録した」「却下（誤検出）」になったものは、アプリの自動の欄に出さない。
//   その一覧は js/autoFeedData.js が data/auto-feed.json を読んだときに setAutoFeedHiddenKeys で入れる。
// ・ほかのファイルを読み込まない小さな部品にしている（autoLiveMv.js・autoReleaseSection.js から読んでも、読み込みが輪にならないように）。

// 短い印（FNV-1a。js/calendarCore.js の noticeKey と同じ計算。ここに置くのは、読み込みを輪にしないため）
export function shortKey(text) {
  let hash = 0x811c9dc5;
  for (const char of String(text)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export const autoReleaseKey = (sourceId) => `release:${sourceId}`;
export const autoMvKey = (videoId) => `mv:${videoId}`;
export const autoNewsKey = (number) => `news:${number}`;
// ライブ：js/autoLiveMv.js の liveGroupKey（「」の中の公演名など）から作る
export const autoLiveKey = (groupKey) => `live:${shortKey(groupKey)}`;
// 曲：曲名の照合のかぎ（js/officialNewsCore.js の releaseTitleKey）から作る
export const autoSongKey = (titleKey) => `song:${shortKey(titleKey)}`;
export const autoCheckKey = (checkKind, id) => `check:${checkKind}:${id}`;

// 印の形（人が decisions.json に写すときの間違いを見つける）
export const AUTO_FEED_KEY_PATTERN = /^(release|mv|news|live|song|check):[A-Za-z0-9:_.-]{1,120}$/;
export function isAutoFeedKey(key) {
  return AUTO_FEED_KEY_PATTERN.test(String(key ?? ""));
}

// ---- 人の判断で隠すもの（図鑑に登録した・却下） ----
let hiddenKeys = new Set();

export function setAutoFeedHiddenKeys(keys) {
  hiddenKeys = new Set((keys ?? []).filter(isAutoFeedKey));
}

export function isAutoFeedKeyHidden(key) {
  return hiddenKeys.has(key);
}
