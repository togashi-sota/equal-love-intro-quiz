// 「久しぶりに戻った利用者」へのお知らせ（js/appUpdatesPanel.js・js/data/appNews.js）のテスト（2026-12-23 v461 otd10・本人の依頼 8）
// 確かめること：新しいポップアップ・通知は作らない（ダイアログの中の小さな欄と、今あるベルの新着の数だけ）／
// 前回の利用の日は端末の中（localStorage）だけ・日本時間の日付だけ／古い記録（既読の形）を壊さない／
// 久しぶりでない人・初めての人には出さない／言い方（「前回の利用」と「前にお知らせを見たあと」を分ける）／
// フレンドの「最後に確かめた時刻」と「オフラインになった時刻」を混ぜない言い方（js/presencePayloads.js）
import {
  APP_NEWS_HEADING,
  APP_NEWS_SEEN_KEY,
  APP_VISIT_KEY,
  RETURN_GAP_DAYS,
  RETURN_SHOW_DAYS,
  initAppUpdatesPanel,
  newsSinceBaseline,
  readAppVisit,
  readSeenNewsIds,
  recordAppVisit,
  returnBaseline,
  returningHeadingOf,
  unseenNewsIds,
} from "../js/appUpdatesPanel.js";
import { APP_NEWS } from "../js/data/appNews.js";
import { buildPresenceDisplay } from "../js/presencePayloads.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { map, getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

// 日本時間のその日の正午
const jst = (iso) => new Date(`${iso}T03:00:00Z`);

const SAMPLE = [
  { id: "r-new", date: "2026-12-23", icon: "🎬", title: "動画の図鑑", lead: "1", details: ["d"] },
  { id: "r-mid", date: "2026-12-08", icon: "⭐", title: "気になる予定", lead: "2", details: ["d"] },
  { id: "r-oct", date: "2026-10-20", icon: "📍", title: "十月の機能", lead: "3", details: ["d"] },
  { id: "r-old", date: "2026-09-01", icon: "🤖", title: "九月の機能", lead: "4", details: ["d"] },
];

function runVisitRecordTests() {
  // 1日に1回だけ書く・久しぶりなら前の日を残す
  const storage = memoryStorage();
  const first = recordAppVisit({ now: jst("2026-10-01"), storage });
  assertEqual([first.firstDay, first.lastUseDay, first.returnBaseDay], ["2026-10-01", "2026-10-01", null], "久しぶり：初めて記録した日（前の利用の日は無い）");
  recordAppVisit({ now: jst("2026-10-05"), storage });
  assertEqual([readAppVisit(storage).lastUseDay, readAppVisit(storage).returnBaseDay], ["2026-10-05", null], `久しぶり：${RETURN_GAP_DAYS}日より短いあいだは、久しぶりとしない`);
  const back = recordAppVisit({ now: jst("2026-12-23"), storage });
  assertEqual([back.lastUseDay, back.returnBaseDay, back.returnedOn, back.firstDay], ["2026-12-23", "2026-10-05", "2026-12-23", "2026-10-01"], "久しぶり：あいだがあいて戻ったら、前回の利用の日（10/5）を残す");
  // 端末の時計が戻っても、記録を前へ戻さない
  recordAppVisit({ now: jst("2026-12-01"), storage });
  assertEqual(readAppVisit(storage).lastUseDay, "2026-12-23", "久しぶり：端末の時計が戻っても記録は戻さない");
  // 日本時間の日付（UTC 14:59 はまだ前の日、15:00 で次の日）
  const tz = memoryStorage();
  recordAppVisit({ now: new Date("2026-12-22T14:59:00Z"), storage: tz });
  assertEqual(readAppVisit(tz).lastUseDay, "2026-12-22", "久しぶり：日本時間 23:59 はその日");
  recordAppVisit({ now: new Date("2026-12-22T15:00:00Z"), storage: tz });
  assertEqual(readAppVisit(tz).lastUseDay, "2026-12-23", "久しぶり：日本時間 0:00 で次の日");
  // 中身は日付だけ（id・名前・時刻・位置などは書かない）
  const saved = JSON.parse(storage.getItem(APP_VISIT_KEY));
  assertEqual(Object.keys(saved).sort(), ["firstDay", "lastUseDay", "returnBaseDay", "returnedOn", "v"], "久しぶり：端末に書くのは日付だけ");
  // 壊れた記録・使えないストレージでも止まらない
  assertEqual(readAppVisit(memoryStorage({ [APP_VISIT_KEY]: "{壊れた" })), null, "久しぶり：壊れた記録は「記録なし」");
  assertEqual(readAppVisit(memoryStorage({ [APP_VISIT_KEY]: JSON.stringify({ v: 1, lastUseDay: "12/23" }) })), null, "久しぶり：形の違う日付は使わない");
  const blocked = { getItem: () => null, setItem: () => { throw new Error("full"); } };
  assertEqual(recordAppVisit({ now: jst("2026-12-23"), storage: blocked }).lastUseDay, "2026-12-23", "久しぶり：保存できないブラウザでも止まらない");
  // 既読の記録（v441 の形）は変えない
  const withSeen = memoryStorage({ [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["r-old"] }) });
  recordAppVisit({ now: jst("2026-12-23"), storage: withSeen });
  assertEqual(withSeen.getItem(APP_NEWS_SEEN_KEY), JSON.stringify({ v: 1, seen: ["r-old"] }), "久しぶり：既読の記録（前からある形）には触らない");
}

function runBaselineTests() {
  // 前回の利用の日（10/5）から増えたもの：まだ見ていない 10/20・12/8・12/23（9/1 は前からある）
  const storage = memoryStorage({ [APP_VISIT_KEY]: JSON.stringify({ v: 1, firstDay: "2026-09-01", lastUseDay: "2026-10-05" }) });
  recordAppVisit({ now: jst("2026-12-23"), storage });
  const since = newsSinceBaseline(SAMPLE, { now: jst("2026-12-23"), storage });
  assertEqual([since.baseline, since.items.map((item) => item.id)], [{ day: "2026-10-05", source: "visit" }, ["r-new", "r-mid", "r-oct"]], "久しぶり：前回の利用の日より後のお知らせ（新しい順）");
  assertEqual(returningHeadingOf(since.baseline), "前回の利用（2026年10月5日）から増えた機能", "久しぶり：見出しは「前回の利用（日付）から増えた機能」");
  // 新着の数：30日以内（12/8・12/23）に加えて、前回より後の 10/20 も数える
  assertEqual(unseenNewsIds(SAMPLE, { now: jst("2026-12-23"), storage }), ["r-new", "r-mid", "r-oct"], "久しぶり：ベルの新着の数に、前回の利用より後のお知らせも入れる");
  // 見たお知らせは出さない
  storage.setItem(APP_NEWS_SEEN_KEY, JSON.stringify({ v: 1, seen: ["r-mid"] }));
  assertEqual(newsSinceBaseline(SAMPLE, { now: jst("2026-12-23"), storage }).items.map((item) => item.id), ["r-new", "r-oct"], "久しぶり：もう見たお知らせは出さない");
  // 戻ってから RETURN_SHOW_DAYS 日を過ぎたら出さない（ずっと出し続けない）
  const later = memoryStorage({ [APP_VISIT_KEY]: JSON.stringify({ v: 1, firstDay: "2026-09-01", lastUseDay: "2026-12-23", returnBaseDay: "2026-10-05", returnedOn: "2026-12-23" }) });
  assertEqual(returnBaseline(SAMPLE, { now: jst("2027-01-22"), storage: later })?.source, "visit", `久しぶり：戻ってから${RETURN_SHOW_DAYS}日までは出す`);
  assertEqual(returnBaseline(SAMPLE, { now: jst("2027-01-23"), storage: later }), null, `久しぶり：戻ってから${RETURN_SHOW_DAYS}日を過ぎたら出さない`);
  // 毎日・毎週使っている人には出さない
  const regular = memoryStorage({ [APP_VISIT_KEY]: JSON.stringify({ v: 1, firstDay: "2026-09-01", lastUseDay: "2026-12-20" }), [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["r-old"] }) });
  recordAppVisit({ now: jst("2026-12-23"), storage: regular });
  assertEqual(returnBaseline(SAMPLE, { now: jst("2026-12-23"), storage: regular }), null, "久しぶり：あいだが短い人には「前回から」の欄を出さない");
  // 初めての人（記録も既読も無い）には出さない
  const fresh = memoryStorage();
  recordAppVisit({ now: jst("2026-12-23"), storage: fresh });
  assertEqual([returnBaseline(SAMPLE, { now: jst("2026-12-23"), storage: fresh }), unseenNewsIds(SAMPLE, { now: jst("2026-12-23"), storage: fresh })], [null, ["r-new", "r-mid"]], "久しぶり：初めての人には出さない（新着は今までどおり30日以内だけ）");
  // この版より前の利用の記録が無い人：既読のいちばん新しいお知らせ（9/1）を手がかりに、言い方を変える
  const oldUser = memoryStorage({ [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["r-old"] }) });
  recordAppVisit({ now: jst("2026-12-23"), storage: oldUser });
  const fallback = newsSinceBaseline(SAMPLE, { now: jst("2026-12-23"), storage: oldUser });
  assertEqual([fallback.baseline, fallback.items.map((item) => item.id), returningHeadingOf(fallback.baseline)], [{ day: "2026-09-01", source: "seen" }, ["r-new", "r-mid", "r-oct"], "前にお知らせを見たあとに増えた機能"], "久しぶり：利用の記録が無い人は、既読の日から（「前回の利用」とは言わない）");
  // 既読の日が新しい（14日より前ではない）なら出さない
  const recentSeen = memoryStorage({ [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["r-mid"] }) });
  recordAppVisit({ now: jst("2026-12-15"), storage: recentSeen });
  assertEqual(returnBaseline(SAMPLE, { now: jst("2026-12-15"), storage: recentSeen }), null, "久しぶり：最近お知らせを見た人には出さない");
}

async function runDialogTests() {
  const storage = memoryStorage({ [APP_VISIT_KEY]: JSON.stringify({ v: 1, firstDay: "2026-09-01", lastUseDay: "2026-10-05" }), [APP_NEWS_SEEN_KEY]: JSON.stringify({ v: 1, seen: ["r-old"] }) });
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  document.body.appendChild(dialog);
  const before = document.querySelectorAll("dialog").length;
  try {
    initAppUpdatesPanel({
      entryButton: entry,
      dialog,
      openTarget: () => {},
      news: SAMPLE,
      updates: [{ id: "u1", version: "v461", date: "2026-12-23", title: "t", description: "d", links: [] }, { id: "u0", version: "v400", date: "2026-09-02", title: "t0", description: "d0", links: [] }],
      storage,
      feed: { getSnapshot: () => ({ state: "ready" }), load: () => {}, recent: () => [], freshness: () => [] },
      now: () => jst("2026-12-23"),
    });
    assertEqual([dialog.open, document.querySelectorAll("dialog").length - before, entry.querySelector(".app-news-badge")?.textContent], [false, 0, "新着 3"], "久しぶり：ポップアップで開かない・新しいダイアログを作らない（ベルの新着の数だけ）");
    entry.click();
    const section = dialog.querySelector(".app-news-returning");
    assertEqual(
      [section?.querySelector("h3")?.textContent, [...section.querySelectorAll(".app-news-returning-link")].map((button) => button.dataset.newsId), dialog.querySelector(".app-news-heading")?.textContent],
      ["前回の利用（2026年10月5日）から増えた機能（3件）", ["r-new", "r-mid", "r-oct"], APP_NEWS_HEADING],
      "久しぶり：ダイアログの中に「前回の利用から増えた機能」と「新しく追加された主な機能」"
    );
    assertEqual(Boolean(section.compareDocumentPosition(dialog.querySelector(".app-news-item--welcome")) & Node.DOCUMENT_POSITION_FOLLOWING), true, "久しぶり：欄は「はじめての方へ」より上");
    assertEqual(dialog.querySelector(".app-updates-history-count")?.textContent, "2件・前回から 1件", "久しぶり：詳しい更新の履歴にも「前回から N件」");
    // 押すと、下のそのお知らせ（もっと前のものでも）を開く
    section.querySelector('[data-news-id="r-oct"]').click();
    const target = dialog.querySelector('.app-news-list [data-news-id="r-oct"]');
    assertEqual([target?.open, target?.hidden], [true, false], "久しぶり：欄の見出しを押すと、そのお知らせが開く");
    assertEqual(["r-new", "r-mid", "r-oct"].every((id) => readSeenNewsIds(storage).has(id)), true, "久しぶり：開いたら見たことにする（前からの既読の仕組み）");
    dialog.close();
    entry.click();
    assertEqual([dialog.querySelector(".app-news-returning"), Boolean(dialog.querySelector(".app-news-heading"))], [null, true], "久しぶり：2回目に開くと、もう欄は出さない（見出しは残る）");
    dialog.close();
  } finally {
    dialog.remove();
  }
  // 本物のデータ：お知らせの id が重ならない・新しい機能が入っている・行き先がホームに実在する
  const html = await fetchText("./index.html");
  const ids = APP_NEWS.map((item) => item.id);
  assertEqual(new Set(ids).size, ids.length, "お知らせ：id が重ならない");
  assertEqual(["news-official-videos", "news-on-this-day", "news-setlist-practice", "news-calendar-favorites"].every((id) => ids.includes(id)), true, "お知らせ：12/08〜12/23 の主な機能が入っている");
  const added = APP_NEWS.filter((item) => item.id.startsWith("news-") && ["news-official-videos", "news-on-this-day", "news-setlist-practice", "news-calendar-favorites"].includes(item.id));
  assertEqual(added.every((item) => html.includes(`id="${item.action.target.action.selector.replace(/^#/, "")}"`)), true, "お知らせ：足した4件の行き先はホームから押せる実在の入口");
}

// 【本人の依頼 8】フレンドの時刻：「最後に確かめた時刻」を「オフラインになった時刻」と読めないようにする
function runPresenceWordingTests() {
  const now = Date.parse("2026-12-23T03:00:00Z");
  const offline = buildPresenceDisplay({ lastSeen: now - 36 * 60 * 1000 }, now);
  assertEqual([offline.state, offline.shortText], ["offline", "36分前"], "フレンド：オフラインのカードは今までどおり「36分前」");
  assertEqual([offline.detailText.includes("確かめられた"), offline.detailText.includes("アプリを開いていた"), offline.detailText.includes("閉じた時刻とは")], [true, false, true], "フレンド：説明は「最後にオンラインを確かめられたのは…」（閉じた時刻・オフラインになった時刻とは言わない）");
  const zombie = buildPresenceDisplay({ connections: { a: true }, lastSeen: now - 36 * 60 * 1000 }, now);
  assertEqual([zombie.state, zombie.detailText.startsWith("最後に確かめられたのは36分前")], ["unknown", true], "フレンド：通信不明も「最後に確かめられたのは」（v460 のまま）");
}

export async function runAppNewsReturningTests() {
  runVisitRecordTests();
  runBaselineTests();
  await runDialogTests();
  runPresenceWordingTests();
}
