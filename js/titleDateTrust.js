// 【v475b sync】称号の取得日を「信頼できる記録」かどうかで選ぶ部品（2027-01-02 新設。本人の依頼 v475b §1【取得日】）。
//
// 【決まり（本人の指示）】
//   ・既存の正しい取得日は変えない（最優先）
//   ・同じ称号に信頼できる取得日が2つあれば、早い方
//   ・信頼できる取得日が片方だけなら、そちら
//   ・明らかにおかしい未来の日付を、根拠なく「今」の日付にして本当の取得日として保存しない
//     （v475 の試作は「今」に丸めていた。それをやめた）
//   ・どちらも信頼できないときは、今ある値をそのまま残す（端末の値、無ければもう片方の元の値）。日付を作らない・消さない。
//     その称号の画面の表示は「取得済み」（js/achievementList.js が、先の日付を日付として出さない）。
// 【「信頼できる取得日」】
//   ・日付として読める文字列
//   ・TITLE_DATE_FLOOR_ISO（2026-08-01）より前ではない（称号の仕組みより前の日付は、端末の時計が大きく遅れていた記録とみなす）
//   ・今の時刻＋10分より後ではない（時計が進んでいた端末の、未来の日付は信頼しない）。
//     今の時刻は、分かればサーバーの時刻（Firebase の .info/serverTimeOffset から求めた値）、分からなければ端末の時計。
// このファイルは Firebase・DOM・localStorage に触れない（tests/syncV475b.test.js から直接確かめる）。
// 保存の形（achievements の unlockedAtById）は変えない。古いデータもそのまま読める。

export const TITLE_DATE_FLOOR_ISO = "2026-08-01T00:00:00.000Z";
export const TITLE_DATE_FUTURE_TOLERANCE_MS = 10 * 60 * 1000;

export function isTrustedTitleDate(iso, { serverNowMs = null } = {}) {
  if (typeof iso !== "string") return false;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return false;
  if (time < Date.parse(TITLE_DATE_FLOOR_ISO)) return false;
  const now = Number.isFinite(serverNowMs) ? serverNowMs : Date.now();
  return time <= now + TITLE_DATE_FUTURE_TOLERANCE_MS;
}

// 同じ称号の2つの取得日から、残す日を選ぶ（純粋関数）。
//   keptIso … 今残っている側（端末）の値／otherIso … もう片方（バックアップ）の値。どちらも無ければ null
//   両方信頼できる → 早い方／片方だけ → 信頼できる方／どちらも信頼できない → keptIso（無ければ otherIso の元の値）
export function chooseTitleDate(keptIso, otherIso, options = {}) {
  const keptOk = isTrustedTitleDate(keptIso, options);
  const otherOk = isTrustedTitleDate(otherIso, options);
  if (keptOk && otherOk) return Date.parse(otherIso) < Date.parse(keptIso) ? otherIso : keptIso;
  if (keptOk) return keptIso;
  if (otherOk) return otherIso;
  if (typeof keptIso === "string") return keptIso;
  return typeof otherIso === "string" ? otherIso : null;
}
