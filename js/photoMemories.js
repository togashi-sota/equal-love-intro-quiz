// 【v444 photo】思い出のまとまり（日ごと・公演ごと）と、同じ日の公式公演の「候補」・ライブの思い出ページ・年間のまとめ。
// 画面を持たない（計算だけ）。写真の中身・位置情報は読まない。外へ何も送らない。
// ・まとまりは「撮影日（無ければ自分で入れた日・保存した日）」でつくる（workDay と同じ決め方）。
// ・公演の候補は、アプリの中のライブ履歴（js/data/liveHistory.js）とセトリ（js/data/setlists.js）の「日付」だけで探す。
//   「行った」とは決めない。利用者が［この公演の思い出にする］を押したときだけ、作品に公演名・公演の id・会場を入れる。
// ・作品（work）の形は変えない（前からある eventName・liveId・placeName を使う）。断った候補は localStorage に日付だけ覚える。

export const LIVE_SUGGEST_KEY = "equalLovePhoto.liveSuggest.v1"; // { dismissed: ["2026-10-15", …] }
export const LIVE_NOTES_KEY = "equalLovePhoto.liveNotes.v1"; // { "<liveId>|<日付>": { note, updatedAt } }
const NOTE_MAX = 600;
const DISMISSED_MAX = 400;

function localDay(time) {
  const date = new Date(time || 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// 作品の日：自分で入れた日 → 撮影日 → 保存した日（photoStudioAlbum.js の workDay と同じ順）
export function memoryDay(work) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(work?.date ?? "")) return work.date;
  if (/^\d{4}-\d{2}-\d{2}/.test(work?.takenAt ?? "")) return work.takenAt.slice(0, 10);
  return localDay(work?.createdAt);
}

// 日ごとのまとまり（新しい日から）。公演が入った作品があれば、そのまとまりの公演とする（いちばん多いもの）
export function memoryGroups(works) {
  const byDay = new Map();
  for (const work of works ?? []) {
    const day = memoryDay(work);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(work);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([day, list]) => {
      const lives = new Map();
      list.forEach((work) => {
        const key = work.liveId || (work.eventName || "").trim();
        if (key) lives.set(key, { count: (lives.get(key)?.count ?? 0) + 1, liveId: work.liveId || "", title: (work.eventName || "").trim(), venue: work.placeName || "" });
      });
      const live = [...lives.values()].sort((a, b) => b.count - a.count)[0] ?? null;
      const spots = new Set(list.map((work) => work.seichiSpotId).filter(Boolean));
      return {
        day,
        works: list,
        photos: list.filter((work) => work.kind !== "video").length,
        videos: list.filter((work) => work.kind === "video").length,
        live, // { liveId, title, venue } か null
        linkedCount: live ? live.count : 0,
        seichiSpots: spots.size,
        newest: Math.max(...list.map((work) => work.createdAt || 0)),
      };
    });
}

// 「最近の思い出」に出すまとまり：いちばん新しく追加したまとまり（撮影日が古い写真を今日入れても、それを出す）
export function latestMemory(groups) {
  if (!Array.isArray(groups) || groups.length === 0) return null;
  return [...groups].sort((a, b) => b.newest - a.newest || (a.day < b.day ? 1 : -1))[0];
}

// ---- 公演の候補 ----
// data：{ performances: SETLIST_PERFORMANCES, events: LIVE_EVENTS }（テストでは小さな配列を渡す）
// 戻り値：[{ key, liveId, performanceId, title, venue, date, dayLabel, exact }]。exact＝その日の公演と会場まで分かる
export function liveCandidatesForDay(day, data = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) return [];
  const out = [];
  const seen = new Set();
  const push = (item) => {
    const key = `${item.liveId || item.title}|${item.date}|${item.venue}${item.dayLabel ? `|${item.dayLabel}` : ""}`; // 【v447 photo3】同じ日の1部・2部を両方残す
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...item, key });
  };
  for (const perf of data.performances ?? []) {
    if (perf?.date === day) push({ liveId: perf.liveId || "", performanceId: perf.id || "", title: perf.title || "", venue: perf.venue || "", date: day, dayLabel: perf.dayLabel || "", exact: true });
  }
  for (const event of data.events ?? []) {
    if (!event || event.status === "cancelled") continue;
    const venue = (event.venues ?? []).find((item) => item?.date === day);
    if (venue) {
      if (!out.some((item) => item.liveId && item.liveId === event.id)) push({ liveId: event.id, performanceId: "", title: event.title, venue: cleanVenue(venue.name), date: day, dayLabel: "", exact: true });
      continue;
    }
    // ツアーなど、期間の中の日（会場はデータに無い）＝「期間中」の候補。行ったかどうか・どの会場かは利用者が決める
    if (event.startDate && event.endDate && event.startDate < day && day < event.endDate && event.status !== "announced") {
      if (!out.some((item) => item.liveId === event.id)) push({ liveId: event.id, performanceId: "", title: event.title, venue: "", date: day, dayLabel: "", exact: false });
    }
  }
  return markSameDayShows(out);
}

// 【v447 photo3】同じ日に同じ公演が2つ（1部・2部、昼・夜）あるときの印（sameDay）。写真に入れる公演名に「1部」などを付けて分ける
// （前：どちらを選んでも同じ公演名・同じ id になり、1部の写真と2部の写真を分けられなかった）
export function markSameDayShows(items) {
  const keyOf = (item) => `${item.liveId || item.title}|${item.date}`;
  const labels = new Map();
  for (const item of items) if (item.dayLabel) labels.set(keyOf(item), (labels.get(keyOf(item)) ?? 0) + 1);
  return items.map((item) => (item.dayLabel && labels.get(keyOf(item)) > 1 ? { ...item, sameDay: true } : item));
}
// 写真に入れる公演名（同じ日に2つあるときだけ「1部」などを後ろに付ける）
export function workLiveTitle(candidate) {
  const title = String(candidate?.title || "");
  return candidate?.sameDay && candidate.dayLabel ? `${title} ${candidate.dayLabel}` : title;
}

// 【v447 photo3】ライブの思い出・「この公演」の一覧に入る作品か。日付（focus.date）が分かれば、その日の作品だけ
// （focus.strictDay === false のとき＝ライブ履歴の［この公演のアルバム］から開いたときは、日でしぼらない＝前と同じ。
//   撮影日の無い写真を前の版で公演のページから入れると、保存した日になっているため）
// （前：同じ公演の id の作品を日付を見ずに全部入れたため、DAY1 のページに DAY2〈別の日〉の写真も入り、
//   ［公演を変える・外す］で別の日の写真まで変わった）。公演名は、同じ日の2公演を分けた名前（「… 1部」）にも合う
export function workInLiveFocus(work, focus) {
  if (!work || !focus) return false;
  const eventName = (work.eventName || "").trim();
  const byLive = Boolean(focus.id && work.liveId === focus.id) || Boolean(focus.title && (eventName === focus.title || eventName.startsWith(`${focus.title} `)));
  if (!byLive) return false;
  return focus.strictDay === false || !/^\d{4}-\d{2}-\d{2}$/.test(focus.date || "") || memoryDay(work) === focus.date;
}

// 【v447 photo3】［公演を選ぶ］で変える作品：その日（day が分かれば）の作品のうち、
// 公演が付いていないもの・今の公演（current）が付いているものだけ。別の公演を付けた作品はそのまま（kept に数える）。
// 戻り値：{ ids, photos, videos, kept }
export function liveLinkTargets(works, { day = "", current = null } = {}) {
  const sameLive = (work) => {
    if (!current) return false;
    const eventName = (work.eventName || "").trim();
    return Boolean(current.liveId && work.liveId === current.liveId) || Boolean(current.title && eventName === current.title);
  };
  const out = { ids: [], photos: 0, videos: 0, kept: 0 };
  for (const work of works ?? []) {
    if (!work?.workId || work.virtual) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && memoryDay(work) !== day) continue;
    const linked = Boolean(work.liveId || (work.eventName || "").trim());
    if (linked && !sameLive(work)) {
      out.kept += 1;
      continue;
    }
    out.ids.push(work.workId);
    if (work.kind === "video") out.videos += 1;
    else out.photos += 1;
  }
  return out;
}

// 【v445 photo】カレンダー（公式の予定）の小さなイベントも候補に入れる（ライブ・フェス出演・お話し会・握手会などの「会場へ行けるもの」だけ）。
// ・テレビ・ラジオ・雑誌・発売日・誕生日・オンラインの会・受付・延期・中止・見当たらなくなった予定は入れない（行ける場所の予定ではない／誤解されやすい）。
// ・ライブ履歴・セトリに同じ日の公演があるときは、カレンダーの「ライブ」は重ねない（同じ公演が2つ出ないように。お話し会などは残す）。
// ・公演の id（liveId）は入れない（ライブ履歴の公演ではないため）。名前だけ入れる。会場は予定の名前の中にあるだけなので分けない。
// ・「行った」とは決めない（押したときだけ、写真に名前を入れる）。calendarEvents：calendarCore.js の expandEvent の形（dates・title・category・status・missing）
export const CALENDAR_SUGGEST_KINDS = Object.freeze(["live", "meet"]);
const CALENDAR_SKIP_WORDS = /オンライン|配信|受付|応募|抽選|申込|発売日|販売|延期|中止|見合わせ/;
export function calendarCandidatesForDay(day, calendarEvents = [], { hasAppLive = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) return [];
  const out = [];
  const seen = new Set();
  for (const event of calendarEvents ?? []) {
    if (!event || !Array.isArray(event.dates) || !event.dates.includes(day)) continue;
    if (!CALENDAR_SUGGEST_KINDS.includes(event.category)) continue;
    if (hasAppLive && event.category === "live") continue;
    if (event.missing || ["postponed", "cancelled", "pending"].includes(event.status)) continue;
    const title = calendarTitle(event.title);
    if (!title || CALENDAR_SKIP_WORDS.test(event.title)) continue;
    if (seen.has(title)) continue;
    seen.add(title);
    out.push({ key: `cal:${event.id || title}|${day}`, liveId: "", performanceId: "", title, venue: "", date: day, dayLabel: "", exact: false, calendar: true });
  }
  return out;
}

// 予定の名前を、写真に入れる名前に（前後の空白・【…】の札を取る。長すぎるときは切る＝作品の公演名は60文字まで）
export function calendarTitle(title) {
  return String(title ?? "")
    .replace(/^\s*【[^】]{1,12}】\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

function cleanVenue(name) {
  return String(name || "").replace(/（(初日|ファイナル|追加公演)）$/, "");
}

// 候補を出すまとまり：公演がまだ入っていない・断っていない・候補がある。新しい日から
// 【v445】data.calendar（カレンダーの予定の配列）があれば、その日の小さなイベントも後ろに足す（アプリのライブ履歴・セトリの公演が先）
export function groupsNeedingLive(groups, data, dismissed = new Set()) {
  return (groups ?? [])
    .filter((group) => !group.live && !dismissed.has(group.day))
    .map((group) => {
      const app = liveCandidatesForDay(group.day, data);
      const calendar = data?.calendar ? calendarCandidatesForDay(group.day, data.calendar, { hasAppLive: app.length > 0 }) : [];
      return { group, candidates: [...app, ...calendar] };
    })
    .filter((item) => item.candidates.length > 0);
}

// 候補を出すのに使うデータを読む（使うときだけ）。カレンダーは withCalendar のときだけ読み、読めなければアプリのデータだけで出す
// 戻り値：{ performances, events, calendar（配列か null） }
export async function loadSuggestData({ withCalendar = true, loadCalendar = defaultCalendarLoader } = {}) {
  const [setlists, history] = await Promise.all([import("./data/setlists.js"), import("./data/liveHistory.js")]);
  const data = { performances: setlists.SETLIST_PERFORMANCES, events: history.LIVE_EVENTS, calendar: null };
  if (withCalendar) {
    try {
      data.calendar = await loadCalendar();
    } catch {
      data.calendar = null;
    }
  }
  return data;
}
async function defaultCalendarLoader() {
  const module = await import("./calendarData.js");
  const snapshot = await module.loadCalendarData();
  return Array.isArray(snapshot?.events) && snapshot.events.length > 0 ? snapshot.events : null;
}

// カレンダーを読む必要があるか（毎回 1MB ほどのカレンダーを読まないように）：
// ライブ履歴・セトリの公演の候補（セトリ付きの思い出になる＝いちばん役に立つ）を先に出す。それが1つも無く、
// 公演がまだ入っていない・断っていない日があるときだけ読む。公式の予定は 2017 年から
export function needsCalendarForSuggest(groups, data, dismissed = new Set()) {
  if (groupsNeedingLive(groups, { ...data, calendar: null }, dismissed).length > 0) return false;
  return (groups ?? []).some((group) => !group.live && !dismissed.has(group.day) && group.day >= "2017-01-01");
}

// 断った日（localStorage）。読めない・壊れているときは空
export function readDismissed(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(LIVE_SUGGEST_KEY) ?? "null");
    return new Set(Array.isArray(value?.dismissed) ? value.dismissed.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)) : []);
  } catch {
    return new Set();
  }
}
export function dismissDay(day, storage = globalThis.localStorage) {
  const set = readDismissed(storage);
  set.add(day);
  try {
    storage?.setItem(LIVE_SUGGEST_KEY, JSON.stringify({ dismissed: [...set].slice(-DISMISSED_MAX) }));
    return true;
  } catch {
    return false; // 空きが無い：次に開いたときにもう一度出るだけ（データは壊さない）
  }
}

// 公演にまとめるときに作品へ入れる値（作品の形は前からあるもの）
export function liveFieldsFor(candidate) {
  return { eventName: workLiveTitle(candidate).slice(0, 60), liveId: /^[a-z0-9-]{1,80}$/.test(candidate?.liveId ?? "") ? candidate.liveId : "", placeName: String(candidate?.venue || "").slice(0, 60), addAlbum: "live" };
}

// ---- ライブの思い出ページ ----
// その公演（id・日付）のセトリ。日付が合う公演を優先。無ければ同じ liveId のもの（日付の違う日のセトリは出さない＝推測しない）
export function setlistFor({ liveId = "", date = "", title = "" } = {}, performances = []) {
  const list = performances ?? [];
  const titleOf = (perf) => perf.title === title || (perf.dayLabel && `${perf.title} ${perf.dayLabel}` === title);
  const byDay = list.filter((perf) => (liveId ? perf.liveId === liveId : titleOf(perf)) && date && perf.date === date);
  if (byDay.length === 1) return byDay[0];
  if (byDay.length > 1) {
    // 同じ日に2つ（昼・夜など）：【v447 photo3】公演名に「1部」などが入っていれば、その公演。無ければどちらか決めない
    const exact = byDay.filter((perf) => perf.dayLabel && `${perf.title} ${perf.dayLabel}` === title);
    return exact.length === 1 ? exact[0] : null;
  }
  return null;
}

export function noteKey(liveId, title, date) {
  return `${liveId || String(title || "").slice(0, 40)}|${date || ""}`;
}
export function readLiveNote(key, storage = globalThis.localStorage) {
  try {
    const all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null");
    return typeof all?.[key]?.note === "string" ? all[key].note : "";
  } catch {
    return "";
  }
}
// 戻り値：true＝保存できた／false＝保存できなかった（空き不足など。前の値は変えない）
export function writeLiveNote(key, note, storage = globalThis.localStorage) {
  let all = {};
  try {
    all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null") ?? {};
    if (typeof all !== "object" || Array.isArray(all)) all = {};
  } catch {
    all = {};
  }
  const text = String(note ?? "").slice(0, NOTE_MAX);
  if (text.trim()) all[key] = { note: text, updatedAt: Date.now() };
  else delete all[key];
  try {
    storage?.setItem(LIVE_NOTES_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// 【v447 photo3】感想・メモをバックアップ（写真の ZIP）に入れる・戻す（前：どのバックアップにも入っていなかった＝機種変更で消えた）。
// 読むとき：形の正しいものだけ（{ key: { note, updatedAt } }）。戻すとき：この端末に無い公演の感想だけ足す（書いてある感想は上書きしない）
export function exportLiveNotes(storage = globalThis.localStorage) {
  const out = {};
  try {
    const all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null");
    if (!all || typeof all !== "object" || Array.isArray(all)) return out;
    for (const [key, value] of Object.entries(all)) {
      if (typeof key === "string" && key.length <= 140 && typeof value?.note === "string" && value.note.trim()) out[key] = { note: value.note.slice(0, NOTE_MAX), updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : 0 };
    }
  } catch {
    // 読めないときは空（壊れた値は消さない）
  }
  return out;
}
export function mergeLiveNotes(incoming, storage = globalThis.localStorage) {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return 0;
  let all;
  try {
    all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null") ?? {};
    if (typeof all !== "object" || Array.isArray(all)) return 0; // 壊れた値があるときは触らない
  } catch {
    return 0;
  }
  let added = 0;
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof key !== "string" || key.length > 140 || !/\|/.test(key) || typeof value?.note !== "string" || !value.note.trim()) continue;
    if (typeof all[key]?.note === "string" && all[key].note.trim()) continue;
    all[key] = { note: value.note.slice(0, NOTE_MAX), updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : 0 };
    added += 1;
  }
  if (added === 0) return 0;
  try {
    storage?.setItem(LIVE_NOTES_KEY, JSON.stringify(all));
    return added;
  } catch {
    return 0;
  }
}

// ---- 年間のまとめ（本人の記録だけから） ----
// works：思い出アルバムの作品（聖地の写真も入る）。performances：セトリ（公演にまとめた日のセトリの曲を数える）
export function yearSummary(works, year, performances = []) {
  const y = String(year);
  const list = (works ?? []).filter((work) => memoryDay(work).startsWith(`${y}-`));
  const groups = memoryGroups(list);
  const lives = groups.filter((group) => group.live);
  const songs = new Map();
  let livesWithSetlist = 0;
  for (const group of lives) {
    const perf = setlistFor({ liveId: group.live.liveId, title: group.live.title, date: group.day }, performances);
    if (!perf) continue;
    livesWithSetlist += 1;
    (perf.items ?? []).forEach((item) => {
      if (!item?.songId || item.songId === "overture" || item.referenceOnly) return;
      songs.set(item.songId, (songs.get(item.songId) ?? 0) + 1);
    });
  }
  return {
    year: y,
    photos: list.filter((work) => work.kind !== "video").length,
    videos: list.filter((work) => work.kind === "video").length,
    days: groups.length,
    lives: lives.length,
    livesWithSetlist,
    seichiSpots: new Set(list.map((work) => work.seichiSpotId).filter(Boolean)).size,
    songs: [...songs.entries()].sort((a, b) => b[1] - a[1]).map(([songId, count]) => ({ songId, count })),
  };
}

// 【v445】いちばん新しい「公演の候補」を1つ（ホーム・保存の直後・日の思い出で同じ決め方）。無ければ null
// カレンダーは必要なときだけ読む（needsCalendarForSuggest）。読めない・オフラインならアプリのデータだけ
export async function firstLiveSuggestion(groups, { dismissed = readDismissed(), loadCalendar = defaultCalendarLoader } = {}) {
  let data = await loadSuggestData({ withCalendar: false });
  if (needsCalendarForSuggest(groups, data, dismissed)) {
    try {
      data = { ...data, calendar: await loadCalendar() };
    } catch {
      // カレンダーが読めない：アプリのデータだけ
    }
  }
  return groupsNeedingLive(groups, data, dismissed)[0] ?? null;
}

// ---- 【v445】年間のまとめの画面で使う計算（画面は js/photoYearReview.js） ----
// 写真・動画のある年（新しい年から）
export function yearsWithMemories(works) {
  return [...new Set((works ?? []).map((work) => memoryDay(work).slice(0, 4)).filter((year) => /^\d{4}$/.test(year)))].sort().reverse();
}
// ホームの入口に出す年：いちばん新しい、写真・動画のある年（無ければ ""）
export function defaultReviewYear(works) {
  return yearsWithMemories(works)[0] ?? "";
}
// 月ごとの数（1月〜12月の12個）。{ photos, videos, total }
export function monthCounts(works, year) {
  const months = Array.from({ length: 12 }, () => ({ photos: 0, videos: 0, total: 0 }));
  for (const work of works ?? []) {
    const day = memoryDay(work);
    if (!day.startsWith(`${year}-`)) continue;
    const month = Number(day.slice(5, 7)) - 1;
    if (!(month >= 0 && month < 12)) continue;
    months[month].total += 1;
    if (work.kind === "video") months[month].videos += 1;
    else months[month].photos += 1;
  }
  return months;
}
// その年の見どころ：最初の日・最後の日の思い出、ライブの思い出（古い順）、お気に入り（新しい順）、いちばん多かった月
export function yearHighlights(works, year) {
  const list = (works ?? []).filter((work) => memoryDay(work).startsWith(`${year}-`));
  const groups = memoryGroups(list); // 新しい日から
  const months = monthCounts(list, year);
  const max = Math.max(0, ...months.map((month) => month.total));
  return {
    works: list,
    first: groups.at(-1) ?? null,
    last: groups[0] ?? null,
    lives: groups.filter((group) => group.live).reverse(),
    favorites: list.filter((work) => work.favorite === true),
    busiestMonth: max > 0 ? months.findIndex((month) => month.total === max) + 1 : 0,
    months,
  };
}

