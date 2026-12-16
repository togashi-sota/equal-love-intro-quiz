// 【v451 ops・N1 の手元の検証】模擬のサーバーが返す「公式サイト」「前に公開したデータ」を作る（本番では使わない）。
//
// - 最新情報（NEWS）：ダミーの記事（題は「【検証】ダミーのお知らせ 番号」）。前に公開したデータは 110件、今日の公式の一覧は新着2件＋その前の記事。
//   公式の一覧は5ページ（50件）までしか読まないので、前のデータにしか無い古い記事（約60件）が「失われていないか」を見る目印になる。
// - カレンダー：git の土台（data/calendar/official-schedule-seed.json）に、検証用のダミーの予定を足したものを「公開中のデータ」「記録の枝」にする。
//   ダミーの予定の一部は、毎日読む月（今月の1か月前〜4か月先）より前の月に置く＝土台にも今日の公式にも無い（公開中・記録の枝にしか無い）。
// - YouTube：ダミーの動画（id は dummyVid000 の形）20本を前のデータ、21本を今日の取得結果にする。
// どれも作り物で、歌詞・ヒント・実在の個人の情報は入れない（カレンダーの土台はリポジトリにある公開の予定の事実データ）。
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function loadCores(repo) {
  const load = (relative) => import(pathToFileURL(path.join(repo, relative)).href);
  return {
    news: await load("js/officialNewsCore.js"),
    newsData: await load("js/officialNewsData.js"),
    members: await load("js/data/members.js"),
    calendar: await load("js/calendarCore.js"),
    youtube: await load("js/youtubeRefreshCore.js"),
    youtubeData: await load("js/youtubeAppearanceData.js"),
  };
}

const escapeHtml = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// ---- 最新情報（NEWS） ----
// 記事：新しい順。番号が大きいほど新しい。1日に1件
function newsArticle(id, publishedOn) {
  return { id, publishedOn, title: `【検証】ダミーのお知らせ ${id}`, catClass: "cat7", catLabel: "メディア" };
}

export function renderNewsPage(articles, pageNumber, hasNext) {
  const items = articles.map((article) => {
    const [y, m, d] = article.publishedOn.split("-");
    return `<li><a href="/news/detail/${article.id}" class="clearfix"><div class="text"><p class="date"><span class="${article.catClass}">${article.catLabel}</span>${y}.${m}.${d}</p><p class="tit">${escapeHtml(article.title)}</p></div></a></li>`;
  });
  const next = hasNext ? `<div id="next"><a href="/news/?page=${pageNumber + 1}">次へ</a></div>` : "";
  return `<!-- 検証用のダミー -->\n<ul class="infoList">\n${items.join("\n")}\n</ul>\n${next}\n`;
}

// 公式の一覧（1ページ10件・最大 maxPages ページ）
export function renderNewsSite(articles, maxPages = 5) {
  const pages = {};
  for (let page = 1; page <= maxPages; page += 1) {
    const slice = articles.slice((page - 1) * 10, page * 10);
    pages[page] = renderNewsPage(slice, page, page < maxPages && articles.length > page * 10);
  }
  return pages;
}

export function makeNewsFixtures(cores, { now, previousCount = 110, newCount = 2, firstId = 30001 }) {
  const today = Date.parse(`${isoDay(now.getTime() + 9 * 60 * 60 * 1000)}T00:00:00Z`);
  // 前のデータの記事：番号 firstId〜（新しいものほど日付が新しい）。いちばん新しいのが「昨日」
  const previousArticles = Array.from({ length: previousCount }, (_, index) => {
    const id = firstId + previousCount - 1 - index;
    return newsArticle(id, isoDay(today - (index + 1) * DAY_MS));
  });
  const newArticles = Array.from({ length: newCount }, (_, index) => newsArticle(firstId + previousCount + newCount - 1 - index, isoDay(today)));
  const todayArticles = [...newArticles, ...previousArticles];
  // 前のデータ：昨日、全部の記事を読めたとして組み立てる（アプリの検査に通る形）
  const yesterday = new Date(now.getTime() - DAY_MS);
  const memberIds = new Set(cores.members.MEMBERS.map((member) => member.id));
  const fetchedRaw = previousArticles.flatMap((article) => cores.news.parseNewsListHtml(renderNewsPage([article], 1, false)).items);
  const built = cores.news.buildOfficialNewsData({ fetchedRaw, previous: null, discographyItems: null, discographyError: "検証用（作品は読まない）", now: yesterday, pagesRead: 11 });
  const shape = cores.newsData.validateOfficialNewsData(built.data, { now, memberIds });
  if (!shape.ok) throw new Error(`検証用の前のデータが形の検査に通らない：${shape.errors.slice(0, 3).join("／")}`);
  return {
    previous: built.data,
    previousIds: built.data.items.map((item) => item.id),
    todayPages: renderNewsSite(todayArticles),
    newIds: newArticles.map((article) => article.id),
  };
}

// ---- カレンダー ----
export function renderMonthPage(cores, monthKey, events) {
  const [year, month] = monthKey.split("-").map(Number);
  const last = cores.calendar.daysInMonth(year, month);
  const byDay = new Map();
  for (const event of events) {
    for (const date of event.dates.filter((value) => value.startsWith(monthKey))) {
      const day = Number(date.slice(8, 10));
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(event);
    }
  }
  const cells = [];
  for (let day = 1; day <= last; day += 1) {
    const entries = (byDay.get(day) ?? []).map((event) => {
      const category = cores.calendar.SITE_CATEGORIES.find((item) => item.key === event.siteCategory) ?? cores.calendar.SITE_CATEGORIES.at(-1);
      return `<div class="live03 ${category.siteClass}"><a href="/schedule/detail/${event.sourceId}"><div><span class="cat"> ${category.siteLabel}</span><br><span class="tit">${escapeHtml(event.title)}</span></div></a></div>`;
    });
    cells.push(`<div class="cell">\n<span class="date">${day}</span>\n${entries.join("\n")}\n</div>`);
  }
  return `<!-- 検証用 -->\n<ul class="calendarHeader clearfix"><li><span class="year">${year}</span>\n<span class="month">${String(month).padStart(2, "0")}</span></li></ul>\n<div class="calendar"><div class="calendarBody">\n<div class="week">\n${cells.join("\n")}\n</div>\n</div></div>\n`;
}

function monthItems(events, monthKey) {
  return events.filter((event) => !event.missing).flatMap((event) => event.dates.filter((date) => date.startsWith(monthKey)).map((date) => ({ sourceId: event.sourceId, date, siteCategory: event.siteCategory, unknownCategory: null, title: event.title })));
}

export function makeCalendarFixtures(cores, { repo, now }) {
  const c = cores.calendar;
  const seed = c.fromStoredCalendarData(JSON.parse(readFileSync(path.join(repo, c.CALENDAR_SEED_PATH), "utf8")));
  const window = c.monthsToRefresh(now);
  const oldMonth = c.addMonths(window[0], -1); // 毎日は読まない月（前の月）
  const laterMonth = window[3];
  const dummy = (sourceId, date) => ({ sourceId, dates: [date], siteCategory: "media", title: `【検証】ダミーの予定 ${sourceId}` });
  // 公開中・記録の枝にだけある予定：前の月に20件（今日の公式では読まない月）・3か月先に10件（今日の公式にも出る）
  const extraOld = Array.from({ length: 20 }, (_, index) => dummy(990001 + index, `${oldMonth}-${String((index % 27) + 1).padStart(2, "0")}`));
  const extraLater = Array.from({ length: 10 }, (_, index) => dummy(990101 + index, `${laterMonth}-${String((index % 27) + 1).padStart(2, "0")}`));
  const yesterday = new Date(now.getTime() - DAY_MS);
  const months = [oldMonth, ...window];
  const seedAndExtra = [...seed.events, ...extraOld, ...extraLater];
  const fetchedMonths = months.map((key) => ({ ok: true, monthKey: key, items: monthItems(seedAndExtra, key), problems: [] }));
  const live = c.buildCalendarData({ previous: seed, fetchedMonths, now: yesterday }).data;
  const shape = c.validateCalendarData(live);
  if (!shape.ok) throw new Error(`検証用のカレンダーが形の検査に通らない：${shape.errors.slice(0, 3).join("／")}`);
  // 今日の公式サイト：公開中の予定（見当たらない印の無いもの）＋新しい予定1件（2か月先）
  const newEvent = dummy(990201, `${window[2]}-15`);
  const todayEvents = [...live.events.filter((event) => !event.missing), newEvent];
  const monthPages = Object.fromEntries(window.map((key) => [key, renderMonthPage(cores, key, todayEvents)]));
  const emptyMonthPages = Object.fromEntries(window.map((key) => [key, renderMonthPage(cores, key, [])]));
  // 作った月のページが、アプリの読み方で同じ件数に読めるか（模擬が正しいかの確かめ）
  for (const key of window) {
    const parsed = c.parseScheduleMonthHtml(monthPages[key], key);
    if (!parsed.ok || parsed.items.length !== monthItems(todayEvents, key).length) throw new Error(`検証用の月のページ ${key} が正しく読めない（${parsed.error ?? parsed.items.length}）`);
  }
  const stored = c.toStoredCalendarData(live);
  return {
    seedCount: seed.events.length,
    live: stored,
    liveIds: live.events.filter((event) => !event.missing).map((event) => event.id),
    extraOldIds: live.events.filter((event) => extraOld.some((item) => item.sourceId === event.sourceId)).map((event) => event.id),
    monthPages,
    emptyMonthPages,
    window,
  };
}

// ---- YouTube ----
function rawVideo(index) {
  return { id: `dummyVid${String(index).padStart(3, "0")}`, title: `【検証】ダミー動画 ${index}`, description: "ダミー", publishedAt: "2024-01-01T09:00:00Z", duration: "PT10M", privacyStatus: "public", liveStreaming: null };
}

export function makeYoutubeFixtures(cores, { now }) {
  const yesterday = new Date(now.getTime() - DAY_MS);
  const fetched = (count, at) => ({ meta: { fetchedAt: at.toISOString(), channelVideoCount: count }, videos: Array.from({ length: count }, (_, index) => rawVideo(index)), shortsIds: [], liveIds: [], playlists: [] });
  const previous = cores.youtube.buildYoutubePublishedData({ fetched: fetched(20, yesterday), verifiedJudgments: [], previous: null, now: yesterday }).data;
  const today = fetched(21, new Date(now.getTime() - 60 * 1000));
  return {
    previous,
    previousCount: previous.videos.length,
    raw: { videos: { meta: today.meta, videos: today.videos }, playlists: { shortsIds: [], liveIds: [], playlists: [] } },
  };
}
