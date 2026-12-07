// 「アプリのお知らせ」（js/data/appNews.js・js/appUpdatesPanel.js）のテスト（2026-12-07 v441 新設）
// 一般の利用者向けに「新しく何ができるようになったか」を機能の単位で知らせる。既読（NEW・入口の新着）・
// 細かい更新は「詳しい更新の履歴」（閉じた欄）に残す・ポップアップで勝手に開かない、を確かめる。
import { APP_UPDATES } from "../js/data/appUpdates.js";
import { APP_NEWS, APP_NEWS_WELCOME } from "../js/data/appNews.js";
import {
  initAppUpdatesPanel,
  sortAppNews,
  formatNewsDate,
  isRecentNews,
  readSeenNewsIds,
  markNewsSeen,
  unseenNewsIds,
  APP_NEWS_SEEN_KEY,
  APP_NEWS_INITIAL_COUNT,
  APP_UPDATES_TITLE,
  PHOTO_STUDIO_NEWS_MODES,
} from "../js/appUpdatesPanel.js";
import * as photoStudioEntry from "../js/photoStudioEntry.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

export async function runAppNewsTests() {
  console.log("--- v441：アプリのお知らせ（機能の単位・既読・詳しい更新の履歴） ---");
  const html = await fetchText("./index.html");

  // ---- データ ----
  const all = [APP_NEWS_WELCOME, ...APP_NEWS];
  const ids = all.map((item) => item.id);
  assertEqual(new Set(ids).size, ids.length, "お知らせ：id が重ならない（既読の記録に使う）");
  APP_NEWS.forEach((item) => {
    assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(item.date) && Boolean(item.icon) && Boolean(item.lead) && (item.details ?? []).length > 0, true, `お知らせ：${item.id} は日付・アイコン・1行の説明・詳しい説明を持つ`);
  });
  all.forEach((item) => {
    assertEqual(item.title.length <= 20, true, `お知らせ：${item.id} の見出しは短い（20字まで）`);
    const text = [item.title, item.lead].join(" ");
    // 一般の利用者向け：版の番号・件数の増減を見出し・1行の説明に書かない
    assertEqual(/v\d{3}|\d+か所/.test(text), false, `お知らせ：${item.id} の見出しに版・件数を書かない`);
    // 公開していない機能（試験中の動画を作る・書き出し）は載せない
    assertEqual(/動画を作る|書き出し|試験中|ムービー/.test([text, ...(item.details ?? [])].join(" ")), false, `お知らせ：${item.id} に公開していない機能を書かない`);
    // 行き先は実在の入口だけ
    const target = item.action?.target;
    const ok =
      target?.kind === "feature"
        ? target.action?.type === "click" && html.includes(`id="${target.action.selector.replace(/^#/, "")}"`)
        : target?.kind === "photoStudioMode" && PHOTO_STUDIO_NEWS_MODES.includes(target.mode);
    assertEqual(ok, true, `お知らせ：${item.id} の［${item.action?.label}］は実在の入口へ行ける`);
  });
  assertEqual(photoStudioEntry.PHOTO_STUDIO_ALBUM_LINK_READY === true && typeof photoStudioEntry.openPhotoStudio === "function", true, "お知らせ：思い出アルバムはフォトスタジオの入口（openPhotoStudio の album）で開ける");
  const order = sortAppNews(APP_NEWS).map((item) => item.date);
  assertEqual(order.every((date, index) => index === 0 || order[index - 1] >= date), true, "お知らせ：新しい順に並ぶ");
  assertEqual([formatNewsDate({ date: "2026-12-07" }), formatNewsDate({ date: "2026-11-02", datePrecision: "month" })], ["2026年12月7日", "2026年11月"], "お知らせ：登場した日（日まで確かでないものは月まで）");
  ["news-seichi", "news-photo-studio", "news-memory-album", "news-qa-more"].forEach((id) => assertEqual(ids.includes(id), true, `お知らせ：${id} が載っている`));

  // ---- 「NEW」の期間：30日以内・未来の日付は印を付けない ----
  const now = new Date("2026-12-07T03:00:00Z");
  assertEqual([isRecentNews({ date: "2026-12-07" }, now), isRecentNews({ date: "2026-11-07" }, now), isRecentNews({ date: "2026-11-06" }, now), isRecentNews({ date: "2026-12-08" }, now)], [true, true, false, false], "お知らせ：「NEW」は登場から30日以内だけ");

  // ---- 既読の記録：壊れていても止まらない・id だけ・ほかのキーに触らない ----
  const broken = memoryStorage({ [APP_NEWS_SEEN_KEY]: "{壊れた", other: "そのまま" });
  assertEqual(readSeenNewsIds(broken).size, 0, "既読：壊れた記録は「何も見ていない」として読む");
  markNewsSeen(["a", "b"], broken);
  markNewsSeen(["b", "c"], broken);
  assertEqual([JSON.parse(broken.getItem(APP_NEWS_SEEN_KEY)).seen, broken.getItem("other")], [["a", "b", "c"], "そのまま"], "既読：id だけを重ねずに残す（ほかのデータは変えない）");
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  markNewsSeen(["x"], blocked);
  assertEqual(readSeenNewsIds(blocked).size, 0, "既読：保存できないブラウザでも止まらない");

  // ---- ダイアログ：入口の「新着」・開くと既読・ポップアップで勝手に開かない ----
  const sample = [
    { id: "n-new1", date: "2026-12-06", icon: "📍", title: "新しい1", lead: "説明1", details: ["詳しく1"], action: { label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } } },
    { id: "n-new2", date: "2026-12-05", icon: "🖼️", title: "新しい2", lead: "説明2", details: ["詳しく2"], action: { label: "アルバム", target: { kind: "photoStudioMode", mode: "album" } } },
    { id: "n-mid", date: "2026-12-01", icon: "📅", title: "まあ新しい", lead: "説明3", details: ["詳しく3"], action: { label: "開く", target: { kind: "feature", action: { type: "click", selector: "#calendar-home-link" } } } },
    { id: "n-old1", date: "2026-10-01", icon: "🤖", title: "古い1", lead: "説明4", details: ["詳しく4"] },
    { id: "n-old2", date: "2026-09-01", icon: "📰", title: "古い2", lead: "説明5", details: ["詳しく5"] },
  ];
  const storage = memoryStorage({ [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["n-mid"] }) });
  assertEqual(unseenNewsIds(sample, { now, storage }), ["n-new1", "n-new2"], "既読：見ていない・30日以内のお知らせだけが新着");
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  const targets = [];
  const photoModes = [];
  initAppUpdatesPanel({
    entryButton: entry,
    dialog,
    openTarget: (target) => targets.push(target),
    news: sample,
    storage,
    openPhotoMode: (mode) => photoModes.push(mode),
    feed: { getSnapshot: () => ({ state: "ready" }), load: () => {}, recent: () => [], freshness: () => [] },
    now: () => now,
  });
  const badge = () => entry.querySelector(".app-news-badge");
  assertEqual([badge()?.textContent, badge()?.hidden, dialog.open, entry.getAttribute("aria-label")], ["新着 2", false, false, `${APP_UPDATES_TITLE}（新着 2件）`], "入口：まだ見ていないお知らせの数を小さく出す（ポップアップでは開かない）");
  document.body.appendChild(dialog);
  try {
    entry.click();
    const items = () => [...dialog.querySelectorAll(".app-news-list > .app-news-item")];
    const visible = () => items().filter((item) => !item.hidden).map((item) => item.dataset.newsId);
    const newMarks = () => items().filter((item) => item.querySelector(".app-news-new")).map((item) => item.dataset.newsId);
    assertEqual(dialog.querySelector(".app-news-item--welcome")?.dataset.newsId, "welcome", "ダイアログ：いちばん上に「はじめての方へ」");
    assertEqual(
      [visible(), newMarks(), dialog.querySelector(".app-news-more")?.textContent],
      [sample.slice(0, APP_NEWS_INITIAL_COUNT).map((item) => item.id), ["n-new1", "n-new2"], "前のお知らせも見る（1件）"],
      "ダイアログ：新しい4件＋［前のお知らせも見る］・まだ見ていないものに NEW"
    );
    assertEqual([items().every((item) => !item.open), Boolean(items()[0].querySelector("summary .app-news-title")), Boolean(items()[0].querySelector("summary .app-news-lead"))], [true, true, true], "ダイアログ：閉じた形（見出しと1行の説明）。タップで詳しく");
    dialog.querySelector(".app-news-more").click();
    assertEqual(visible().length, sample.length, "ダイアログ：［前のお知らせも見る］で残りも出る");
    assertEqual([badge().hidden, readSeenNewsIds(storage).has("n-new1"), readSeenNewsIds(storage).has("n-new2")], [true, true, true], "既読：開いたら見たことにして、入口の新着を消す");
    const history = dialog.querySelector("details.app-updates-history");
    assertEqual(
      [Boolean(history), history?.open, history?.querySelectorAll(".app-update").length, history?.querySelector("summary")?.textContent.includes("詳しい更新の履歴")],
      [true, false, APP_UPDATES.length, true],
      "詳しい更新の履歴：今までの細かい記録を消さずに、閉じた欄に残す"
    );
    assertEqual(dialog.textContent.includes("公式の NEWS ではありません"), true, "ダイアログ：公式の NEWS とは別と書く");
    // 写真の機能は入口の単位で開く・ほかは全体検索と同じ行き先
    items()[1].open = true;
    items()[1].querySelector(".app-news-action").click();
    assertEqual([photoModes, targets.length, dialog.open], [["album"], 0, false], "お知らせ：思い出アルバムはフォトスタジオの入口で開き、ダイアログを閉じる");
    entry.click();
    assertEqual([newMarks().length, badge().hidden, visible().length], [0, true, APP_NEWS_INITIAL_COUNT], "既読：2回目に開くと NEW は出ない・また短い形から");
    items()[0].querySelector(".app-news-action").click();
    assertEqual(targets.at(-1)?.action?.selector, "#seichi-home-link", "お知らせ：［聖地巡礼を開く］はホームの入口と同じ行き先");
  } finally {
    dialog.close?.();
    dialog.remove();
  }

  // ---- 画面・オフライン ----
  // 【2026-12-07 v442】入口はプロフィールの横のベル。見える名前は短く「お知らせ」、読み上げは「アプリのお知らせ」（公式の NEWS と分ける）
  assertEqual(html.includes('aria-label="アプリのお知らせ"') && html.includes('<span class="app-news-entry-label home-bell-label">お知らせ</span>'), true, "入口：ホームの小さな入口の名前は「アプリのお知らせ」");
  const css = await fetchText("./css/appUpdates.css");
  assertEqual(css.includes(".app-news-badge[hidden]") && css.includes("min-height: 44px") && css.includes("@media (max-width: 340px)"), true, "お知らせ：押せる大きさ・320px の幅の手当て・隠した新着は出さない");
  const sw = await fetchText("./sw.js");
  assertEqual(sw.includes('"./js/data/appNews.js"'), true, "お知らせ：オフラインでも開けるよう Service Worker に入れる");
}
