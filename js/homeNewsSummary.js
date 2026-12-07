// ホームのカード「最新情報」の小さな1行（2026-12-07 v442 新設・home-calendar）。DOM に触れない。
// 本人の依頼：「公式の新しいお知らせ」と書いただけでなく、開いてみたくなる短い一言に（ホームでは記事を並べない）。
// 優先：今日の発表 → 推しメンの話題 → 新しいライブ → 新曲・発売 → 公式NEWS。数は「直近7日」（officialNewsScreen.js の isRecentNews）。
// 公式の NEWS だけを数える（アプリのお知らせ＝ベルとは別のまま）。
import { isRecentNews } from "./officialNewsScreen.js";
import { staleScheduleText } from "./calendarViews.js";

function japanToday(now) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const RELEASE_TITLE = /シングル|アルバム|新曲|リリース|発売|配信開始|MV/;

// state：officialNewsData の状態（ready・stale・loading・idle・missing・error・invalid）
export function describeNewsHome(snapshot, { now = new Date(), oshiIds = [] } = {}) {
  const state = snapshot?.state;
  // 【v442 fix-home M5】止まっているときは「11/24時点」（いつの時点の情報か。カレンダーのカードと同じ言い方。前は「更新停止中」）
  if (state === "stale") return { sub: staleScheduleText(snapshot.fetchedAt).short, badge: "" };
  // 【v442 fix-home H2】読めない・まだ取得していないときは、そう書く（前は「公式サイトへ」。押すとアプリの中の画面が開くので食い違っていた。
  // 開いた画面に「公式サイトの NEWS を開く」がある）
  if (state === "missing") return { sub: "まだ取得なし", badge: "" };
  if (state !== "ready") return { sub: state === "loading" || state === "idle" || !state ? "公式NEWS" : "読み込めず", badge: "" };
  const recent = (snapshot.items ?? []).filter((item) => isRecentNews(item, now));
  const badge = recent.length ? `新着${recent.length}` : "";
  const today = japanToday(now);
  const todayCount = recent.filter((item) => item.publishedOn === today).length;
  if (todayCount) return { sub: `今日の発表${todayCount}件`, badge };
  const oshi = recent.filter((item) => (item.memberIds ?? []).some((id) => oshiIds.includes(id))).length;
  if (oshi) return { sub: `推しの話題${oshi}件`, badge };
  if (recent.some((item) => item.category === "live-event")) return { sub: "ライブ情報あり", badge };
  if (recent.some((item) => item.category === "release" || RELEASE_TITLE.test(item.title ?? ""))) return { sub: "新曲・発売の話題", badge };
  return { sub: "公式NEWS", badge };
}
