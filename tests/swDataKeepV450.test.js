// 【v450 movie・自動更新の安全】過去の NEWS・カレンダーが、公開側の一時的な失敗で端末から消えないことを確かめる（2026-12-15）。
// sw.js の officialNewsDataNetworkFirst を、偽の箱（caches）と偽の通信（fetch）で動かす（本物の Service Worker・本番には触れない）。
// 確かめること：
//   ・ふつうの 200 は箱に入れて返す（今までどおり）
//   ・503・通信できない：箱の写しを返す（v444 の決まり。今までどおり）
//   ・200 でも、壊れた JSON・記事0件・予定0件：箱の写しを上書きせずに返す（写しが無ければ届いたものを返す＝アプリが「読めない」と出す）
//   ・最新情報・カレンダーの 404：箱の写しを消さずに返す（その回の公開にファイルが入らなかっただけのことがある）
//   ・自動取得の索引（auto-feed.json）の 404：今までどおり箱からも消す（AUTO_FEED=off で外す決まり）
//   ・YouTube のデータ（30日ルール）の 404：今までどおり箱からも消す（変えていない）
import { assertEqual } from "./test-utils.js";

const BASE = "https://example.test/equal-love-intro-quiz/";

function fakeCaches() {
  const boxes = new Map();
  return {
    boxes,
    async open(name) {
      if (!boxes.has(name)) boxes.set(name, new Map());
      const box = boxes.get(name);
      return {
        match: async (request) => box.get(request.url)?.clone() ?? undefined,
        put: async (request, response) => void box.set(request.url, response),
        delete: async (request) => box.delete(request.url),
      };
    },
  };
}

async function loadServiceWorker(fetchImpl, caches) {
  const text = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const self = { addEventListener() {}, skipWaiting() {}, clients: { claim() {} } };
  // sw.js の関数だけを取り出す（install・activate・fetch の登録は偽の self が受け流す）
  // 前の版の sw.js でも止まらないように、返すのは前からある2つの関数だけ
  return new Function("self", "caches", "fetch", `${text}\nreturn { officialNewsDataNetworkFirst, youtubeDataNetworkFirst };`)(self, caches, fetchImpl);
}

const json = (value, status = 200) => new Response(typeof value === "string" ? value : JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const NEWS_GOOD = { schema: 1, fetchedAt: "2026-12-14T00:00:00Z", items: [{ id: "equal-love-news-1" }, { id: "equal-love-news-2" }] };
const SCHEDULE_GOOD = { schema: 1, compact: 1, fetchedAt: "2026-12-14T00:00:00Z", events: [{ id: "els-1" }] };

async function bodyOf(response) {
  try {
    return await response.clone().json();
  } catch {
    return "(読めない)";
  }
}

export async function runSwDataKeepV450Tests() {
  console.log("--- v450 自動更新の安全：過去の NEWS・カレンダーを、公開側の一時的な失敗で端末から消さない（sw.js） ---");
  let next = () => json(NEWS_GOOD);
  const caches = fakeCaches();
  const sw = await loadServiceWorker(async () => next(), caches);
  const news = new Request(`${BASE}data/official-news.json`);
  const schedule = new Request(`${BASE}data/official-schedule.json`);
  const feed = new Request(`${BASE}data/auto-feed.json`);
  const youtube = new Request(`${BASE}data/youtube-appearances.json`);

  let response = await sw.officialNewsDataNetworkFirst(news);
  assertEqual([response.status, (await bodyOf(response)).items.length], [200, 2], "ふつうの 200：そのまま返し、箱に入れる");

  const cases = [
    ["503", () => json({ error: "x" }, 503)],
    ["通信できない", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["壊れた JSON（200）", () => json("{壊れた")],
    ["空の本文（200）", () => json("")],
    ["記事0件（200）", () => json({ ...NEWS_GOOD, items: [] })],
    ["items が無い（200）", () => json({ schema: 1 })],
    ["404（その回の公開に入らなかった）", () => json("Not Found", 404)],
  ];
  for (const [label, make] of cases) {
    next = make;
    response = await sw.officialNewsDataNetworkFirst(news);
    assertEqual([response.status, (await bodyOf(response)).items?.length], [200, 2], `最新情報：${label} → 前に読めた写し（2件）を返す`);
  }
  next = () => json(NEWS_GOOD);
  response = await sw.officialNewsDataNetworkFirst(news);
  assertEqual((await bodyOf(response)).items.length, 2, "そのあと正しいデータが届けば、それを使う（写しは上書きされていなかった）");
  next = () => json({ ...NEWS_GOOD, items: [...NEWS_GOOD.items, { id: "equal-love-news-3" }] });
  await sw.officialNewsDataNetworkFirst(news);
  next = () => json("{壊れた");
  response = await sw.officialNewsDataNetworkFirst(news);
  assertEqual((await bodyOf(response)).items.length, 3, "新しい正しいデータ（3件）は箱に入り、次の失敗ではそれを返す");

  // 箱に何も無いとき：今までどおり届いたものを返す（アプリが「読めない」「まだ無い」と出す）
  const empty = await loadServiceWorker(async () => json({ ...NEWS_GOOD, items: [] }), fakeCaches());
  response = await empty.officialNewsDataNetworkFirst(news);
  assertEqual([response.status, (await bodyOf(response)).items.length], [200, 0], "写しが無い端末：0件のデータでも、届いたものをそのまま返す（アプリが判断する）");
  const missing = await loadServiceWorker(async () => json("Not Found", 404), fakeCaches());
  response = await missing.officialNewsDataNetworkFirst(news);
  assertEqual(response.status, 404, "写しが無い端末の 404：そのまま返す（アプリは「まだ取得できていない」）");

  // カレンダー：予定0件・404 で写しを守る
  next = () => json(SCHEDULE_GOOD);
  await sw.officialNewsDataNetworkFirst(schedule);
  for (const [label, make] of [["予定0件（200）", () => json({ ...SCHEDULE_GOOD, events: [] })], ["404", () => json("Not Found", 404)], ["壊れた JSON", () => json("<html>")]]) {
    next = make;
    response = await sw.officialNewsDataNetworkFirst(schedule);
    assertEqual([response.status, (await bodyOf(response)).events?.length], [200, 1], `カレンダー：${label} → 前に読めた写しを返す`);
  }

  // 自動取得の索引：中身は見ない（壊れた 200 も今までどおり上書きして返す）・404 は箱から消す（外す決まりを守る）
  next = () => json({ schema: 1, items: [{ id: "f1" }] });
  await sw.officialNewsDataNetworkFirst(feed);
  next = () => json("{壊れた");
  response = await sw.officialNewsDataNetworkFirst(feed);
  assertEqual(await bodyOf(response), "(読めない)", "自動取得の索引の壊れた 200：今までどおり届いたものを返す（前の写しで隠さない）");
  next = () => Promise.reject(new TypeError("offline"));
  response = await sw.officialNewsDataNetworkFirst(feed);
  assertEqual(await bodyOf(response), "(読めない)", "自動取得の索引：壊れた 200 で箱も今までどおり上書きされている");
  next = () => json({ schema: 1, items: [] });
  await sw.officialNewsDataNetworkFirst(feed);
  next = () => json("Not Found", 404);
  response = await sw.officialNewsDataNetworkFirst(feed);
  const feedBox = caches.boxes.get("equal-love-official-news-data");
  assertEqual([response.status, feedBox.has(feed.url)], [404, false], "自動取得の索引の 404：今までどおり箱からも消す（AUTO_FEED=off で外せる）");

  // YouTube（30日ルール）：404 は今までどおり箱からも消す
  next = () => json({ schema: 1, videos: [{ id: "a" }] });
  await sw.youtubeDataNetworkFirst(youtube);
  next = () => json("Not Found", 404);
  response = await sw.youtubeDataNetworkFirst(youtube);
  assertEqual([response.status, caches.boxes.get("equal-love-youtube-data").has(youtube.url)], [404, false], "YouTube のデータの 404：今までどおり箱からも消す（30日ルール・変えていない）");
}
