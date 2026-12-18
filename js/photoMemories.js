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

// 【v451 photo】日付の分かる作品か（自分で入れた日・撮影日がある）。無い作品の日は「保存した日」で、撮影した日とは限らない
export function isDatedWork(work) {
  return /^\d{4}-\d{2}-\d{2}$/.test(work?.date ?? "") || /^\d{4}-\d{2}-\d{2}/.test(work?.takenAt ?? "");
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
        // 【v451 photo】日付の分かる作品の数。0＝全部が「保存した日」だけ（撮影日の分からない写真・動画）
        dated: list.filter(isDatedWork).length,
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

// ---- 【v448 photo4】深夜の写真（0時〜朝5時前）：前の日の公演の帰りかもしれない ----
// ・勝手に前の日の公演に付けない。前の日の公演を「候補」に出し、本人が押したときだけ付ける。
// ・撮影日時（takenAt）は変えない。付けたときは、前からある「自分で入れた日（date）」に前の日を入れる（思い出・ライブの思い出・
//   年間のまとめで、前の日の公演の写真として並ぶように）。外したときは、そうして入れた日だけを空に戻す（撮影日の日に戻る）。
// ・「深夜」は 0:00〜4:59。理由：公演は遅くても 21〜22時に終わり、帰り道・終電後・打ち上げの写真は日付が変わってからになる。
//   始発（多くの路線で 5時ごろ）より後は「次の日」の行動として扱う。候補を出すだけなので、広めにしても勝手に変わることはない。
export const LATE_NIGHT_END_HOUR = 5;
export function previousDay(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) - 1));
  return date.toISOString().slice(0, 10);
}
// 撮影日時が 0:00〜4:59 か（時刻の分からない写真・保存した日だけの写真は false）
export function isLateNightTaken(takenAt) {
  const match = /^\d{4}-\d{2}-\d{2}T(\d{2}):\d{2}/.exec(takenAt ?? "");
  return Boolean(match) && Number(match[1]) < LATE_NIGHT_END_HOUR;
}
// 深夜の写真で、撮影日の日に並んでいるもの（日が空、または取り込みで入った撮影日と同じ。自分で別の日を入れた写真は除く）
export function isLateNightWork(work) {
  if (!work || work.virtual || !isLateNightTaken(work.takenAt)) return false;
  const date = work.date ?? "";
  return !/^\d{4}-\d{2}-\d{2}$/.test(date) || date === String(work.takenAt).slice(0, 10);
}
// 前の日の公演に付けたときに作品へ入れる「日」（撮影日の前の日。それ以外なら ""＝入れない）
export function lateNightDateFor(work, targetDay) {
  if (!isLateNightWork(work)) return "";
  return previousDay(String(work.takenAt).slice(0, 10)) === targetDay ? targetDay : "";
}
// 前の日の公演に付けて「日」を入れた作品か（外すときに、撮影日の日へ戻す）
export function isLateNightMoved(work) {
  return Boolean(work) && /^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "") && isLateNightTaken(work.takenAt) && previousDay(String(work.takenAt).slice(0, 10)) === work.date;
}
// その日のまとまりの深夜の写真（公演がまだ付いていないもの）に出す「前の日の公演」の候補。
// 前の日の写真をもう公演に付けていれば、その公演を先に。ほかは前の日のライブ履歴・セトリの公演（日付と会場まで分かるもの）
export function lateNightCandidates(group, groups = [], data = {}) {
  const late = (group?.works ?? []).filter((work) => isLateNightWork(work) && !work.liveId && !(work.eventName || "").trim() && work.workId);
  if (late.length === 0) return [];
  const prev = previousDay(group.day);
  if (!prev) return [];
  const list = [];
  const prevLive = (groups ?? []).find((item) => item.day === prev)?.live;
  if (prevLive) list.push({ liveId: prevLive.liveId || "", performanceId: "", title: prevLive.title, venue: prevLive.venue || "", date: prev, dayLabel: "", exact: true });
  for (const candidate of liveCandidatesForDay(prev, data)) {
    if (!candidate.exact) continue;
    const name = workLiveTitle(candidate);
    if (list.some((item) => workLiveTitle(item) === name)) continue;
    list.push(candidate);
  }
  return list.map((candidate) => ({ ...candidate, key: `late:${candidate.key || candidate.title}|${prev}`, lateNight: true, lateIds: late.map((work) => work.workId), lateCount: late.length }));
}

// ---- 【v448 photo4】同じ日の別の部（昼・夜、1部・2部）を混ぜないための小さな部品 ----
// 公演名の後ろの「部」の名前（同じ日に2つ以上あるときだけ workLiveTitle が付ける）。DAY1・DAY2 は日が違うので入れない
const PART_SUFFIX = /^(.*\S)\s+(昼公演|夜公演|昼の部|夜の部|第?[1-9１-９]部(?:（[^）]{1,6}）)?)$/;
export function splitLivePart(title) {
  const text = String(title ?? "").trim();
  const match = PART_SUFFIX.exec(text);
  return match ? { base: match[1], part: match[2] } : { base: text, part: "" };
}
// 2つの公演名が「同じ公演の、別の部」か（例：「… 昼公演」と「… 夜公演」）。片方に部が無い（前の版で付けた名前）ときは false
export function differentLivePart(a, b) {
  const x = splitLivePart(a);
  const y = splitLivePart(b);
  return Boolean(x.part && y.part && x.base === y.base && x.part !== y.part);
}
function normTitle(text) {
  return String(text ?? "").normalize("NFKC").replace(/[＝=\s"「」『』～〜]/g, "").toLowerCase();
}
// セトリを確かめられていない公演（setlists.js の UNVERIFIED_SETLIST_PERFORMANCES）を、ライブ履歴の公演に結ぶ。
// liveId があればそれ。無ければ「同じ名前（「（」の前まで）」で、日付が公演の期間の中にあるときだけ（推測で別の公演に結ばない）
export function eventForShow(show, events = []) {
  if (!show?.date) return null;
  if (show.liveId) return (events ?? []).find((event) => event?.id === show.liveId) ?? null;
  const base = normTitle(String(show.title || "").split("（")[0]);
  if (!base) return null;
  return (
    (events ?? []).find((event) => event?.startDate && event.endDate && event.startDate <= show.date && show.date <= event.endDate && normTitle(String(event.title || "").split("（")[0]) === base) ?? null
  );
}
function eventVenueFor(event, day) {
  const venues = event?.venues ?? [];
  const exact = venues.find((item) => item?.date === day);
  if (exact) return cleanVenue(exact.name);
  return venues.length === 1 ? cleanVenue(venues[0].name) : "";
}
// その日の、ライブ履歴の公演に結べる「セトリの確かめられていない部」（候補・選ぶ画面に足す。セトリは出さない）
export function unverifiedShowsForDay(day, data = {}) {
  const out = [];
  for (const show of data.unverified ?? []) {
    if (show?.date !== day) continue;
    const event = eventForShow(show, data.events);
    if (!event || event.status === "cancelled") continue;
    out.push({ liveId: event.id, performanceId: "", title: event.title, venue: eventVenueFor(event, day), date: day, dayLabel: show.dayLabel || "", exact: true, unverified: true });
  }
  return out;
}

// ---- 【v449 photo5】メンバーのソロ公演も候補に（前：カレンダーの予定からしか出なかった＝カレンダーを読めないと出ず、名前に会場が混ざった） ----
// もとのデータは個人の活動（memberActivities.js の soloConcert。liveSetlistStats.js の listMemberSoloConcerts）。ライブ履歴には入れない決まりのまま。
// 公演名はソロ公演のセトリ（setlists.js の MEMBER_SOLO_SETLISTS）の正式な名前があればそれ、無ければ「メンバー名 活動の名前」。
// 写真に入れるのは名前・会場だけ（liveId は入れない＝＝LOVE のライブ履歴の公演とは混ぜない）。候補を出すだけで、行ったとは決めない
// concerts：listMemberSoloConcerts の形（activityId・memberName・title・date・endDate・venue・upcoming）
export function soloShowList(concerts = [], soloSetlists = []) {
  const official = new Map((soloSetlists ?? []).map((entry) => [entry?.activityId, entry?.title]));
  return (concerts ?? [])
    .filter((concert) => concert && /^\d{4}-\d{2}-\d{2}$/.test(concert.date ?? "") && !concert.upcoming)
    .map((concert) => {
      const name = String(concert.memberName || "");
      const base = String(concert.title || "");
      const title = official.get(concert.activityId) || (name && !base.includes(name) ? `${name} ${base}` : base);
      return { activityId: concert.activityId || "", title: title.trim(), venue: String(concert.venue || ""), date: concert.date, endDate: /^\d{4}-\d{2}-\d{2}$/.test(concert.endDate ?? "") ? concert.endDate : concert.date };
    })
    .filter((show) => show.title);
}
export function soloShowsForDay(day, data = {}) {
  const out = [];
  for (const show of data.solo ?? []) {
    if (!show?.date || day < show.date || day > (show.endDate || show.date)) continue;
    out.push({ liveId: "", performanceId: "", title: show.title, venue: show.date === day || show.endDate === day ? show.venue : "", date: day, dayLabel: "", exact: show.date === day || show.endDate === day, solo: true, soloId: show.activityId || "" });
  }
  return out;
}
// ソロ公演の一覧を読む（使うときだけ。読めなければ空＝今までどおりの候補だけ）
export async function loadSoloShows({ today = localDay(Date.now()) } = {}) {
  try {
    const [stats, setlists] = await Promise.all([import("./liveSetlistStats.js"), import("./data/setlists.js")]);
    return soloShowList(stats.listMemberSoloConcerts({ today }), setlists.MEMBER_SOLO_SETLISTS ?? []);
  } catch {
    return [];
  }
}

// 【v449 photo5】同じ日の候補の並び：＝LOVE の公演（同じ公演の部は 昼→夜・1部→2部・DAY1→DAY2 の順）→ ソロ公演 → 公式の予定 → 前の日（深夜）。
// 同じ種類の中では、もとの順（セトリのある公演が先）を保つ（前：2025-02-02 は「夜・昼」、03-08 は「昼・夜」と日によって逆だった）
export function livePartRank(item) {
  const text = String(item?.dayLabel || splitLivePart(item?.title).part || "").normalize("NFKC");
  if (/昼/.test(text)) return 1;
  if (/夜/.test(text)) return 2;
  const number = /(?:第|DAY\s*)?([1-9])(?:部|日目)?/i.exec(text);
  return number ? Number(number[1]) : 0;
}
function sourceRank(item) {
  return item?.lateNight ? 3 : item?.calendar ? 2 : item?.solo ? 1 : 0;
}
export function orderSameDay(items) {
  const firstIndex = new Map();
  const baseOf = (item) => `${sourceRank(item)}|${item.liveId || splitLivePart(item.title).base}|${item.date}`;
  items.forEach((item, index) => {
    if (!firstIndex.has(baseOf(item))) firstIndex.set(baseOf(item), index);
  });
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => sourceRank(a.item) - sourceRank(b.item) || firstIndex.get(baseOf(a.item)) - firstIndex.get(baseOf(b.item)) || livePartRank(a.item) - livePartRank(b.item) || a.index - b.index)
    .map(({ item }) => item);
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
  // 【v448 photo4】セトリは無いが日付と部（昼・夜など）が分かっている公演も候補に（前：2025-02-02 は夜公演だけが候補になり、
  // 昼公演に行った人の写真にも夜公演のセトリが付いた／＝LOVE×LIVE の 5/22 は候補が1つも出なかった）
  for (const show of unverifiedShowsForDay(day, data)) {
    if (out.some((item) => item.liveId === show.liveId && item.dayLabel === show.dayLabel)) continue;
    push(show);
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
  // 【v449 photo5】メンバーのソロ公演（＝LOVE の公演の後ろ）
  soloShowsForDay(day, data).forEach(push);
  return orderSameDay(markSameDayShows(out));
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
  // 【v448 photo4】同じ公演の id でも、同じ日の別の部（「… 昼公演」と「… 夜公演」）は入れない
  const byLive = (Boolean(focus.id && work.liveId === focus.id) && !differentLivePart(eventName, focus.title)) || Boolean(focus.title && (eventName === focus.title || eventName.startsWith(`${focus.title} `)));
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
    return (Boolean(current.liveId && work.liveId === current.liveId) && !differentLivePart(eventName, current.title)) || Boolean(current.title && eventName === current.title);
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
// 【v448 photo4】深夜（0時〜5時前）の写真があり前の日に公演があれば、その公演も候補の後ろに（lateNight：深夜の写真だけに付ける）。
// その日にもう公演が付いていても、深夜の写真がまだ付いていなければ、前の日の候補だけを出す
export function groupsNeedingLive(groups, data, dismissed = new Set()) {
  return (groups ?? [])
    .filter((group) => !dismissed.has(group.day))
    .map((group) => {
      const late = lateNightCandidates(group, groups, data);
      if (group.live) return { group, candidates: late };
      // 【v451 photo】撮影日の分からない写真・動画だけの日（保存した日でまとまっている）には、その日の公演を候補に出さない
      // （ライブの次の日にスクショや撮影日時の無い動画を入れると、入れた日の別の公演〈DAY2 など〉が出ていた。自分で［公演を選ぶ］なら付けられる）
      if (group.dated === 0) return { group, candidates: [] };
      // 【v451 photo・レビュー#2】聖地巡礼の写真（virtual）は公演を付けない。日付の分かる作品が聖地巡礼の写真だけの日は、付けられる作品が0件なので候補を出さない
      if (Number.isFinite(group.dated) && !(group.works ?? []).some((work) => !work.virtual && isDatedWork(work))) return { group, candidates: [] };
      const app = liveCandidatesForDay(group.day, data);
      const calendar = data?.calendar ? calendarCandidatesForDay(group.day, data.calendar, { hasAppLive: app.length > 0 }) : [];
      return { group, candidates: [...app, ...calendar, ...late] };
    })
    .filter((item) => item.candidates.length > 0);
}

// 候補を出すのに使うデータを読む（使うときだけ）。カレンダーは withCalendar のときだけ読み、読めなければアプリのデータだけで出す
// 戻り値：{ performances, events, calendar（配列か null） }
export async function loadSuggestData({ withCalendar = true, loadCalendar = defaultCalendarLoader } = {}) {
  const [setlists, history] = await Promise.all([import("./data/setlists.js"), import("./data/liveHistory.js")]);
  const data = { performances: setlists.SETLIST_PERFORMANCES, unverified: setlists.UNVERIFIED_SETLIST_PERFORMANCES ?? [], events: history.LIVE_EVENTS, solo: await loadSoloShows(), calendar: null };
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
  // 【v448 photo4】公演名に部（「… 昼公演」）が入っていれば、別の部のセトリは使わない（前：昼公演のページに夜公演のセトリが出た）
  const part = splitLivePart(title).part;
  const byDay = list.filter((perf) => (liveId ? perf.liveId === liveId : titleOf(perf)) && date && perf.date === date && !(part && perf.dayLabel && perf.dayLabel !== part));
  if (byDay.length === 1) return byDay[0];
  if (byDay.length > 1) {
    // 同じ日に2つ（昼・夜など）：【v447 photo3】公演名に「1部」などが入っていれば、その公演。無ければどちらか決めない
    const exact = byDay.filter((perf) => perf.dayLabel && `${perf.title} ${perf.dayLabel}` === title);
    return exact.length === 1 ? exact[0] : null;
  }
  return null;
}

// 【v450 decide・本人の判断】ソロ公演の思い出のページ：確かめたソロ公演のセトリ（setlists.js の MEMBER_SOLO_SETLISTS）があれば出す。
// 無ければ推測で作らない（null）。ソロ公演の写真は liveId を持たない（＝LOVE のライブ履歴と混ぜない）ので、日付＋名前で結ぶ：
//   ・同じ日で、公演名が同じ（記号・空白・全角半角の違いは無視）
//   ・または同じ日で、公演名にそのメンバーの名前と「ソロ」（Solo）が入っている（カレンダーの予定から付けた名前など）
// 同じ日に2つ以上当てはまるときは決めない（null）。memberNameOf(memberId) はメンバーの名前を返す関数
export function soloSetlistFor({ liveId = "", date = "", title = "" } = {}, soloSetlists = [], memberNameOf = () => "") {
  if (liveId || !date || !title) return null;
  const want = normTitle(title);
  const sameDay = (soloSetlists ?? []).filter((entry) => entry?.date === date && Array.isArray(entry.items) && entry.items.length);
  const exact = sameDay.filter((entry) => normTitle(entry.title) === want);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const named = sameDay.filter((entry) => {
    const name = memberNameOf(entry.memberId);
    return name && want.includes(normTitle(name)) && /ソロ|solo/i.test(String(title).normalize("NFKC"));
  });
  return named.length === 1 ? named[0] : null;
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
// 【v455 merge4】感想の控え（held）：別の端末の文・バックアップで置き換わる前の文を、同じ公演の記録の中に3つまで残す。
//   形：{ note, updatedAt, held: [{ note, updatedAt, heldAt, reason }] }。古い版のアプリは note と updatedAt だけ読む（held は無視される）。
//   reason："replaced"（バックアップのあとで直した文に置き換えた前の文）／"other"（この端末の方が新しいので入れなかった別の端末の文）／
//           "swapped"（控えの文に入れ替えたときの、それまでの文）／"deleted"（自分で全部消した文。古いバックアップを戻しても、消した文を戻さないための印にもなる）
export const LIVE_NOTE_HELD_MAX = 3;
// 今より1日より先の時刻は、時計が進みすぎた端末の値として信じない（favoriteSongsLog と同じ考え）
const NOTE_FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

function cleanHeld(list) {
  return (Array.isArray(list) ? list : [])
    .filter((item) => typeof item?.note === "string" && item.note.trim())
    .map((item) => ({ note: item.note.slice(0, NOTE_MAX), updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : 0, heldAt: Number.isFinite(item.heldAt) ? item.heldAt : 0, reason: ["replaced", "other", "swapped", "deleted"].includes(item.reason) ? item.reason : "other" }));
}

// 控えに1つ足す（同じ文は重ねない・新しい方から3つ）。今の文と同じ文は控えにしない
function pushHeld(held, entry, currentNote) {
  if (!entry?.note?.trim() || entry.note === currentNote) return cleanHeld(held);
  const rest = cleanHeld(held).filter((item) => item.note !== entry.note);
  return [entry, ...rest].sort((a, b) => b.heldAt - a.heldAt).slice(0, LIVE_NOTE_HELD_MAX);
}

export function readLiveNoteHeld(key, storage = globalThis.localStorage) {
  try {
    const all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null");
    return cleanHeld(all?.[key]?.held);
  } catch {
    return [];
  }
}

// 戻り値：true＝保存できた／false＝保存できなかった（空き不足など。前の値は変えない）
// 【v455 merge4】options.keepPrevious：控えの文に入れ替えるとき true（それまでの文を控えに残す＝もう一度入れ替えられる）。
//   控え（held）は、ふだんの書き直しでも消さない。文を全部消したときも、控えがあれば記録は残す（note は空）
export function writeLiveNote(key, note, storage = globalThis.localStorage, { keepPrevious = false, now = Date.now() } = {}) {
  let all = {};
  try {
    all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null") ?? {};
    if (typeof all !== "object" || Array.isArray(all)) all = {};
  } catch {
    all = {};
  }
  const text = String(note ?? "").slice(0, NOTE_MAX);
  const before = all[key];
  let held = cleanHeld(before?.held);
  if (keepPrevious && typeof before?.note === "string" && before.note.trim()) held = pushHeld(held, { note: before.note, updatedAt: Number.isFinite(before.updatedAt) ? before.updatedAt : 0, heldAt: now, reason: "swapped" }, text);
  // 全部消したとき：消した文を控えに残す（前は記録ごと消えたので、古いバックアップを戻すと消した感想が戻っていた）
  if (!text.trim() && typeof before?.note === "string" && before.note.trim()) held = pushHeld(held, { note: before.note, updatedAt: Number.isFinite(before.updatedAt) ? before.updatedAt : 0, heldAt: now, reason: "deleted" }, text);
  held = held.filter((item) => item.note !== text);
  if (text.trim()) all[key] = { note: text, updatedAt: now, ...(held.length ? { held } : {}) };
  else if (held.length) all[key] = { note: "", updatedAt: now, held };
  else delete all[key];
  try {
    storage?.setItem(LIVE_NOTES_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// 【v455 merge4】バックアップの感想1件を、この端末の感想とどう合わせるか（純粋関数）。
//   戻り値：{ action: "add" | "replace" | "hold-incoming" | "same", record（書く記録。same のときは null） }
//   ・この端末に無い（空）→ add（今までどおり）
//   ・同じ文、または控えにもう同じ文がある → same
//   ・バックアップの方があとで直した文（時刻が新しく、しかも今より1日より先ではない）→ replace（この端末の文は控えへ）
//   ・同じ時刻なのに文が違う・バックアップの時刻が当てにならない（今より1日より先）→ hold-incoming（この端末の文のまま、バックアップの文を控えへ）
//   ・【v457 merge7】この端末の時刻が今より1日より先 → hold-incoming（どちらが新しいか決められない）
//   ・この端末の方がはっきり新しい（古いバックアップを後から戻した）→ same（この端末の文のまま。前の版の文で控えを埋めない）
//   決められないときはどちらの文も消えない。置き換えたときは前の文が控えに残る
export function planLiveNoteMerge(local, incoming, now = Date.now()) {
  const incNote = typeof incoming?.note === "string" ? incoming.note.slice(0, NOTE_MAX) : "";
  if (!incNote.trim()) return { action: "same", record: null };
  const incAt = Number.isFinite(incoming?.updatedAt) ? incoming.updatedAt : 0;
  const localNote = typeof local?.note === "string" ? local.note : "";
  const held = cleanHeld(local?.held);
  if (!localNote.trim()) {
    if (held.some((item) => item.note === incNote)) return { action: "same", record: null }; // 自分で消した文の控えと同じ＝消したまま
    return { action: "add", record: { note: incNote, updatedAt: incAt, ...(held.length ? { held } : {}) } };
  }
  if (localNote === incNote || held.some((item) => item.note === incNote)) return { action: "same", record: null };
  const localAt = Number.isFinite(local?.updatedAt) ? local.updatedAt : 0;
  const trustedIncoming = incAt > 0 && incAt <= now + NOTE_FUTURE_TOLERANCE_MS;
  if (trustedIncoming && incAt > localAt) {
    return { action: "replace", record: { note: incNote, updatedAt: incAt, held: pushHeld(held, { note: localNote, updatedAt: localAt, heldAt: now, reason: "replaced" }, incNote) } };
  }
  // 【v457 merge7・v455 レビュー R-3】この端末の時刻が今より1日より先（時計が進んでいたときに書いた）なら、はっきり新しいとは言えない → 下の hold-incoming（相手の文を控えへ）
  if (trustedIncoming && incAt < localAt && localAt <= now + NOTE_FUTURE_TOLERANCE_MS) return { action: "same", record: null };
  return { action: "hold-incoming", record: { ...local, note: localNote, updatedAt: localAt, held: pushHeld(held, { note: incNote, updatedAt: incAt, heldAt: now, reason: "other" }, localNote) } };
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
// 戻り値：足した・新しくした感想の数（数え方は前と同じく「この端末の感想が変わった数」。控えに入れただけの文は数えない）
// 【v455 merge4】前は「この端末に無い感想だけ足す」だったので、別の端末であとで直した感想が入らなかった（同じ公演の感想が両方にあると、ずっと端末の文）。
//   今は planLiveNoteMerge で、あとで直した方を使い、もう片方の文は控え（held）に残す
export function mergeLiveNotes(incoming, storage = globalThis.localStorage, { now = Date.now() } = {}) {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return 0;
  let all;
  try {
    all = JSON.parse(storage?.getItem(LIVE_NOTES_KEY) ?? "null") ?? {};
    if (typeof all !== "object" || Array.isArray(all)) return 0; // 壊れた値があるときは触らない
  } catch {
    return 0;
  }
  let changed = 0;
  let touched = false;
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof key !== "string" || key.length > 140 || !/\|/.test(key) || typeof value?.note !== "string" || !value.note.trim()) continue;
    const plan = planLiveNoteMerge(all[key], value, now);
    if (plan.action === "same") continue;
    all[key] = plan.record;
    touched = true;
    if (plan.action === "add" || plan.action === "replace") changed += 1;
  }
  if (!touched) return 0;
  try {
    storage?.setItem(LIVE_NOTES_KEY, JSON.stringify(all));
    return changed;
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


// 【v448 photo4】その日の、同じ公演の部の数（セトリのある部＋セトリの確かめられていない部）。
// 前の版で部の名前なしで付けた写真のページでは、セトリが「どの部のものか」を見出しに出すのに使う
export function livePartsOnDay({ liveId = "", date = "" } = {}, data = {}) {
  if (!liveId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const labels = new Set();
  for (const perf of data.performances ?? []) if (perf?.liveId === liveId && perf.date === date) labels.add(perf.dayLabel || "");
  for (const show of unverifiedShowsForDay(date, data)) if (show.liveId === liveId) labels.add(show.dayLabel || "");
  return [...labels];
}

// 【v449 photo5】複数日の公演の「DAY1」「DAY2」など（ライブの思い出のカードで日付の横に出す）。
// 同じ公演（liveId）の同じ日の部の名前が DAY〇／〇日目 のときだけ。公演名にもう入っているとき・id や日付が分からないときは ""
export function liveDayTag({ liveId = "", date = "", title = "" } = {}, performances = []) {
  if (!liveId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const labels = [...new Set((performances ?? []).filter((perf) => perf?.liveId === liveId && perf.date === date && perf.dayLabel).map((perf) => String(perf.dayLabel)))];
  const day = labels.find((label) => /^(DAY\s*\d+|\d+日目)$/i.test(label.trim()));
  return day && !String(title).includes(day) ? day.trim() : "";
}
