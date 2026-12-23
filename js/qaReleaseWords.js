// 質問AI：映像商品などの「発売日のあとの言葉」を、日付で決める小さな部品（2026-12-23 v460 qa9 新設）。DOM に触れない。
// 共通の部品 js/releaseStatus.js の describeVideoReleaseStatus を使い、答えの文の「（2026年12月23日〇〇）」の〇〇だけを返す。
//   日付の前：「発売予定」／当日：「発売（今日が発売日）」／後：「発売」（「発売済み」とは言わない）／延期・中止：データに書かれたときだけ
import { describeVideoReleaseStatus, DATE_PHASE, todayInJapan } from "./releaseStatus.js";

export function videoReleaseWord(product, today = todayInJapan()) {
  const status = describeVideoReleaseStatus(product, today);
  if (status.phase === DATE_PHASE.POSTPONED) return "発売の予定（延期）";
  if (status.phase === DATE_PHASE.CANCELLED) return "発売の予定（中止）";
  if (status.isUpcoming) return "発売予定";
  if (status.isToday) return "発売（今日が発売日）";
  return "発売";
}
