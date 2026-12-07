// 「＝LOVEカレンダー」の週間・月間一覧と、ホームの「今日の予定」の決まり（2026-12-07 v442 新設・home-calendar）。
// DOM に触れない（画面 js/calendarScreen.js・ホーム js/calendarHome.js・質問AI・画像保存・テストから使う）。
//
// 【決まり】
// - 日付は日本時間の「YYYY-MM-DD」の文字。週は月曜〜日曜（今までのカレンダーと同じ）
// - 予定は公式の放送日・開催日（公式の表記）の日に並べる。深夜（24:45 など）は公式の日のまま、
//   「実際は翌日 0:45」を添える。終わったか・放送中かは実際の日時で決める
// - 時刻が無い予定に時刻を作らない（「時間未定」）。終わった・放送中は、正確な時刻があるときだけ
// - 「放送・配信の時間が過ぎた」と「イベントが開催された」を混同しない：ライブ・イベントには「終わった」を付けない
// - 種類（テレビ・ラジオ・配信・ライブ・イベント…）は、公式のカテゴリと、タイトル・放送局の「媒体の名前」から決める。
//   出演メンバーは公式に名前が書いてあるときだけ（推測で付けない。calendarCore.js の memberIds・scope）
// - 同じ予定の重なり：公式の予定表に「見当たらない」印の予定と、同じ日・同じタイトルの予定があれば、印の方を一覧に出さない
import { MEMBERS } from "./data/members.js";
import { EVENT_STATUS, actualStartOf, addDays, addMonths, daysInMonth, parseMonthKey, weekdayOf } from "./calendarCore.js";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));

// ---- 表示の種類（色とアイコンは css/calendar.css の [data-kind]） ----
export const DISPLAY_KINDS = Object.freeze([
  { key: "tv", label: "テレビ", icon: "tv" },
  { key: "radio", label: "ラジオ", icon: "radio" },
  { key: "stream", label: "配信", icon: "stream" },
  { key: "live", label: "ライブ", icon: "live" },
  { key: "event", label: "イベント", icon: "event" },
  { key: "release", label: "発売", icon: "release" },
  { key: "media", label: "雑誌・Web", icon: "media" },
  { key: "birthday", label: "誕生日", icon: "birthday" },
  { key: "anniversary", label: "記念日", icon: "anniversary" },
  { key: "other", label: "その他", icon: "other" },
]);
const KIND_BY_KEY = new Map(DISPLAY_KINDS.map((kind) => [kind.key, kind]));

// 絞り込み（種類）。誕生日・記念日は1つにまとめる。「その他」は雑誌・Web とその他
export const KIND_FILTERS = Object.freeze([
  { key: "all", label: "すべての種類" },
  { key: "tv", label: "テレビ" },
  { key: "radio", label: "ラジオ" },
  { key: "stream", label: "配信" },
  { key: "live", label: "ライブ" },
  { key: "event", label: "イベント・お話し会" },
  { key: "release", label: "発売" },
  { key: "celebration", label: "誕生日・記念日" },
  { key: "other", label: "雑誌・Web・その他" },
]);
const KIND_FILTER_KEYS = new Set(KIND_FILTERS.map((filter) => filter.key));

export function kindLabel(key) {
  return KIND_BY_KEY.get(key)?.label ?? "その他";
}

// 媒体の名前（「日本テレビ系「…」」の「」の前・【放送局】の値）が配信のサービスか
const STREAM_SOURCE = /YouTube|SHOWROOM|TELASA|ABEMA|ニコニコ|niconico|U-NEXT|Lemino|Hulu|Netflix|Prime\s*Video|Amazon|FOD|TVer|ツイキャス|TwitCasting|TikTok|Instagram|LINE\s*LIVE|Spotify|Podcast|ポッドキャスト|Voicy|配信/i;
// テレビ局の名前（配信の名前が一緒に書いてあっても、テレビ局が先ならテレビ）
const TV_SOURCE = /テレビ|TV|NHK|日テレ|フジ|TBS|テレ朝|テレ東|BS|CS|MX|AT-X|地上波|放送/i;
// ライブ（公演）らしいタイトル（qaCalendar.js の CONCERT_TITLE と同じ考え方。表示の分け方だけに使う）
const CONCERT_TITLE = /ライブ|LIVE|コンサート|公演|ツアー|TOUR|DOME|ドーム|アリーナ|ARENA|フェス|FES|Festival|音楽祭|CONCERT/i;

function mediaSourceOf(event) {
  const station = String(event.detail?.station ?? "").normalize("NFKC");
  if (station) return station;
  const title = String(event.title ?? "").normalize("NFKC");
  const head = /^([^「『【]{1,30})[「『]/.exec(title)?.[1] ?? "";
  return head.trim();
}

export function displayKindOf(event) {
  if (event?.displayKind && KIND_BY_KEY.has(event.displayKind)) return event.displayKind;
  const category = event?.category;
  if (category === "radio") return "radio";
  if (category === "birthday") return "birthday";
  if (category === "anniversary") return "anniversary";
  if (category === "release") return "release";
  if (category === "meet") return "event";
  if (category === "live") return CONCERT_TITLE.test(String(event.title ?? "").normalize("NFKC")) ? "live" : "event";
  if (category === "tv" || category === "media") {
    const source = mediaSourceOf(event);
    if (source && STREAM_SOURCE.test(source) && !(TV_SOURCE.test(source) && source.search(TV_SOURCE) < source.search(STREAM_SOURCE))) return "stream";
    if (category === "tv") return "tv";
    return "media";
  }
  return "other";
}

export function matchesKind(event, kind = "all") {
  if (!kind || kind === "all" || !KIND_FILTER_KEYS.has(kind)) return true;
  const display = displayKindOf(event);
  if (kind === "celebration") return display === "birthday" || display === "anniversary";
  if (kind === "other") return display === "media" || display === "other";
  return display === kind;
}

// メンバーの絞り込み："all"／"group"（※＝LOVE）／"oshi"（推しメンの名前がある予定）／"oshi-group"（推しメン＋グループ全体）／メンバーの id
// 名前が書かれていない予定は、どのメンバーの予定にもしない（推測しない）
export function matchesMember(event, member = "all", oshiIds = []) {
  if (!member || member === "all") return true;
  const ids = event.memberIds ?? [];
  if (member === "group") return event.scope === "group";
  if (member === "oshi") return oshiIds.some((id) => ids.includes(id));
  if (member === "oshi-group") return event.scope === "group" || oshiIds.some((id) => ids.includes(id));
  return ids.includes(member);
}

export function matchesViewFilter(event, { kind = "all", member = "all", oshiIds = [] } = {}) {
  return matchesKind(event, kind) && matchesMember(event, member, oshiIds);
}

export function isFilterActive({ kind = "all", member = "all" } = {}) {
  return (kind && kind !== "all") || (member && member !== "all");
}

// ---- 期間 ----
export function mondayOf(date) {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

export function weekRange(anchorDate) {
  const from = mondayOf(anchorDate);
  return { from, to: addDays(from, 6) };
}

export function monthRangeOf(anchorDate) {
  const key = String(anchorDate).slice(0, 7);
  const { year, month } = parseMonthKey(key);
  return { from: `${key}-01`, to: `${key}-${String(daysInMonth(year, month)).padStart(2, "0")}` };
}

export function shiftWeek(anchorDate, delta) {
  return addDays(mondayOf(anchorDate), delta * 7);
}

// 月を動かす：今月なら今日、ほかの月は1日を基準の日にする
export function shiftMonth(anchorDate, delta, today) {
  const key = addMonths(String(anchorDate).slice(0, 7), delta);
  return key === String(today).slice(0, 7) ? today : `${key}-01`;
}

export function datesBetween(from, to) {
  const list = [];
  for (let date = from; date <= to && list.length < 400; date = addDays(date, 1)) list.push(date);
  return list;
}

export function weekdayJa(date) {
  return WEEKDAYS[weekdayOf(date)];
}

// 「12/7（月）」
export function shortDateJa(date) {
  const [, month, day] = String(date).split("-").map(Number);
  return `${month}/${day}（${weekdayJa(date)}）`;
}

// 週の見出し：「12/7（月）〜12/13（日）」。年が今年でなければ年も、年をまたぐ週は両方に年
export function weekLabel(from, to, today) {
  const thisYear = String(today).slice(0, 4);
  const crossYear = from.slice(0, 4) !== to.slice(0, 4);
  const withYear = (date) => (crossYear || date.slice(0, 4) !== thisYear ? `${date.slice(0, 4)}年` : "");
  return `${withYear(from)}${shortDateJa(from)}〜${crossYear ? withYear(to) : ""}${shortDateJa(to)}`;
}

// ---- 時刻（日本時間） ----
// 日本時間の今：{ date: "YYYY-MM-DD", minutes: 0〜1439 }
export function japanNow(now = new Date()) {
  const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return { date: shifted.toISOString().slice(0, 10), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}

function minutesOf(hhmm) {
  if (!/^\d{2}:\d{2}$/.test(String(hhmm ?? ""))) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// 公式の日付と「25:00」→ 比べられる数（その日の0時からの分。翌日の1時＝ 25*60）
function absoluteMinutes(date, hhmm, baseDate) {
  const minutes = minutesOf(hhmm);
  if (minutes === null) return null;
  const dayDiff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${baseDate}T00:00:00Z`)) / 86400000);
  return dayDiff * 1440 + minutes;
}

// 「25:00」→「1:00」（翌日の表記）
function clockOf(hhmm) {
  const minutes = minutesOf(hhmm);
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60) % 24;
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

// 時刻の表示：{ start: "19:56", end: "20:54" ／ null, lateNight: "翌 1:00〜1:30" ／ null, undecided: 時刻が無い }
export function timeParts(event, date) {
  const time = event.time;
  const start = time?.start ?? null;
  const end = time?.end ?? null;
  if (!start) return { start: null, end: null, lateNight: null, undecided: true, label: time?.label ?? null };
  let lateNight = null;
  if (Number(start.slice(0, 2)) >= 24) {
    const actual = actualStartOf(date, start);
    const [, month, day] = actual.date.split("-").map(Number);
    lateNight = `実際は${month}/${day} ${clockOf(start)}〜${end ? clockOf(end) : ""}`;
  }
  return { start, end, lateNight, undecided: false, label: time?.label ?? null };
}

// 放送・配信の時間：終わった・放送中・これから。ライブ・イベント・発売などは null（開催されたかは分からないため）
const BROADCAST_KINDS = new Set(["tv", "radio", "stream"]);
export function broadcastPhase(event, date, now = new Date()) {
  const kind = displayKindOf(event);
  if (!BROADCAST_KINDS.has(kind)) return null;
  if (event.status === EVENT_STATUS.CANCELLED || event.status === EVENT_STATUS.POSTPONED) return null;
  const start = event.time?.start;
  if (!start) return null;
  const current = japanNow(now);
  const nowAbs = absoluteMinutes(current.date, `${String(Math.floor(current.minutes / 60)).padStart(2, "0")}:${String(current.minutes % 60).padStart(2, "0")}`, date);
  const startAbs = absoluteMinutes(date, start, date);
  const endAbs = event.time?.end ? absoluteMinutes(date, event.time.end, date) : null;
  if (nowAbs < startAbs) return "upcoming";
  if (endAbs !== null && endAbs > startAbs) return nowAbs < endAbs ? "onAir" : "ended";
  return "started"; // 終わりの時刻が無い：始まったことだけ分かる
}

export function phaseLabel(phase, kind) {
  const word = kind === "stream" ? "配信" : "放送";
  if (phase === "onAir") return `${word}中`;
  if (phase === "ended") return `${word}時間終了`;
  if (phase === "started") return `${word}開始時刻を過ぎました`;
  return null;
}

// ---- メンバー ----
// [{ id, name, color }]（公式に名前があるときだけ）。グループ全体は { group: true }
export function memberChips(event) {
  if (event.scope === "group") return [{ id: "group", name: "＝LOVE", color: null, group: true }];
  return (event.memberIds ?? []).map((id) => {
    const member = MEMBER_BY_ID.get(id);
    return { id, name: member?.name ?? id, color: member?.memberColor?.hex ?? null, group: false };
  });
}

// ---- 一覧を作る ----
function normalizeTitle(title) {
  return String(title ?? "").normalize("NFKC").replace(/[\s　]+/g, "");
}

// 期間の予定を日ごとに。includeEmpty：予定の無い日も並べる（週間）。
// 戻り値：[{ date, isToday, isPast, items: [{ event, date, kind, time, phase }] }]
export function buildAgenda(events, { from, to, filter = {}, today, now = new Date(), includeEmpty = false, includeMissingDuplicates = false } = {}) {
  const byDate = new Map();
  for (const event of events ?? []) {
    for (const date of event.dates ?? []) {
      if (date < from || date > to) continue;
      if (!matchesViewFilter(event, filter)) continue;
      // 【v443 home-cal】「気になる予定」（☆）だけ：予定の番号＋日付で選ぶ（js/calendarFavorites.js）
      if (filter.favoriteKeys && !filter.favoriteKeys.has(`${event.id}|${date}`)) continue;
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date).push(event);
    }
  }
  const days = [];
  const dates = includeEmpty ? datesBetween(from, to) : [...byDate.keys()].sort();
  for (const date of dates) {
    let list = byDate.get(date) ?? [];
    if (!includeMissingDuplicates) {
      const present = new Set(list.filter((event) => !event.missing).map((event) => normalizeTitle(event.title)));
      list = list.filter((event) => !event.missing || !present.has(normalizeTitle(event.title)));
    }
    const items = list
      .map((event) => ({ event, date, kind: displayKindOf(event), time: timeParts(event, date), phase: broadcastPhase(event, date, now) }))
      .sort(compareItems);
    if (!items.length && !includeEmpty) continue;
    days.push({ date, isToday: date === today, isPast: date < today, items });
  }
  return days;
}

const KIND_ORDER = new Map(DISPLAY_KINDS.map((kind, index) => [kind.key, index]));
function compareItems(a, b) {
  // 時刻のある予定を時刻の順に（「25:00」は「23:00」の後）、時刻の無い予定は後ろ（誕生日・記念日は先頭）
  const special = (item) => (item.kind === "birthday" || item.kind === "anniversary" ? 0 : 1);
  if (special(a) !== special(b)) return special(a) - special(b);
  const ta = a.time.start ?? "99:99";
  const tb = b.time.start ?? "99:99";
  if (ta !== tb) return ta < tb ? -1 : 1;
  const order = (KIND_ORDER.get(a.kind) ?? 99) - (KIND_ORDER.get(b.kind) ?? 99);
  return order || (a.event.sourceId ?? 0) - (b.event.sourceId ?? 0);
}

export function agendaCount(days) {
  return days.reduce((sum, day) => sum + day.items.length, 0);
}

// ---- ホーム：今日の予定の1行 ----
// 小さな控え（localStorage に置く形）。大きなデータ（約1.2MB）を起動のたびに読まないため、
// カレンダー・質問AI でデータを読んだとき（と、ホームが暇なとき1日に数回まで）に、前後2週間ぶんだけを作って置く。
export const HOME_DIGEST_DAYS_BEFORE = 1;
export const HOME_DIGEST_DAYS_AFTER = 13;
export const HOME_DIGEST_VERSION = 1;

export function buildHomeDigest(events, { today, fetchedAt = null, state = null, savedAt = new Date().toISOString() } = {}) {
  const from = addDays(today, -HOME_DIGEST_DAYS_BEFORE);
  const to = addDays(today, HOME_DIGEST_DAYS_AFTER);
  const days = buildAgenda(events, { from, to, today, includeEmpty: false });
  const list = [];
  for (const day of days) {
    for (const item of day.items) {
      const event = item.event;
      list.push({
        d: day.date,
        t: String(event.title).slice(0, 120),
        k: item.kind,
        s: event.time?.start ?? null,
        e: event.time?.end ?? null,
        st: event.status && event.status !== EVENT_STATUS.SCHEDULED ? event.status : undefined,
        m: event.memberIds?.length ? event.memberIds.slice(0, 12) : undefined,
        g: event.scope === "group" ? 1 : undefined,
      });
      if (list.length >= 120) break;
    }
  }
  return { v: HOME_DIGEST_VERSION, from, to, fetchedAt, state, savedAt, events: list };
}

// 控えを、画面で使う予定の形に戻す（buildAgenda にそのまま渡せる）
export function digestEvents(digest) {
  return (digest?.events ?? []).map((raw, index) => ({
    id: `digest-${index}`,
    sourceId: index,
    dates: [raw.d],
    title: raw.t,
    category: "other",
    displayKind: raw.k,
    memberIds: raw.m ?? [],
    scope: raw.g ? "group" : raw.m?.length ? "members" : "unknown",
    time: raw.s ? { start: raw.s, end: raw.e ?? null, label: null } : null,
    status: raw.st ?? EVENT_STATUS.SCHEDULED,
    missing: false,
  }));
}

export function isDigestUsable(digest, today) {
  return Boolean(digest && digest.v === HOME_DIGEST_VERSION && Array.isArray(digest.events) && digest.from <= today && digest.to >= addDays(today, 6));
}

// ホームの1行：今日の予定（まだ終わっていないものを先に）。今日が無ければ次の予定（2週間以内）
// 戻り値：{ mode: "today" | "next" | "none", primary: item, more: 件数, todayCount, weekCount } ／ null（控えが無い＝分からない）
export function homeTodayLine(digest, { today, now = new Date() } = {}) {
  if (!isDigestUsable(digest, today)) return null;
  const events = digestEvents(digest);
  const todayItems = buildAgenda(events, { from: today, to: today, today, now })[0]?.items ?? [];
  // きのうの深夜の番組（24時以降）で、実際の時刻が今日・まだ終わっていないもの
  const lateItems = (buildAgenda(events, { from: addDays(today, -1), to: addDays(today, -1), today, now })[0]?.items ?? []).filter(
    (item) => item.time.start && Number(item.time.start.slice(0, 2)) >= 24 && item.phase !== "ended" && item.phase !== "started"
  );
  const week = weekRange(today);
  const weekCount = agendaCount(buildAgenda(events, { from: week.from, to: week.to, today, now }));
  const all = [...lateItems, ...todayItems].filter((item) => item.event.status !== EVENT_STATUS.CANCELLED);
  if (all.length) {
    const pending = all.filter((item) => item.phase !== "ended");
    const primary = pending.find((item) => item.kind !== "birthday" && item.kind !== "anniversary") ?? pending[0] ?? all[0];
    return { mode: "today", primary, more: all.length - 1, todayCount: todayItems.length, weekCount };
  }
  const upcoming = buildAgenda(events, { from: addDays(today, 1), to: digest.to, today, now }).flatMap((day) => day.items).filter((item) => item.event.status !== EVENT_STATUS.CANCELLED);
  if (upcoming.length) return { mode: "next", primary: upcoming[0], more: 0, todayCount: 0, weekCount };
  return { mode: "none", primary: null, more: 0, todayCount: 0, weekCount };
}

// ---- 【2026-12-07 v442 fix-home M5】予定のデータが古いときの言い方（ホーム・カレンダー・質問AI・画像で同じ言葉） ----
// 前は「更新停止中」（ホーム）・「毎日の自動取得のデータがまだ無いため…」（カレンダー）・「自動の更新が止まっているため…」（質問AI）と
// ばらばらで、「更新停止中」は「アプリが壊れている？」と読めた。いつの時点の予定かを言う形にそろえる。
// fetchedAt：公式サイトから取得した日時（ISO）。日本時間の月日で言う
export function scheduleAsOfDate(fetchedAt) {
  const time = Date.parse(fetchedAt ?? "");
  if (!Number.isFinite(time)) return null;
  const date = new Date(time + 9 * 60 * 60 * 1000);
  return { month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function staleScheduleText(fetchedAt) {
  const asOf = scheduleAsOfDate(fetchedAt);
  return {
    // ホームのカードの小さな字（6文字ほど）
    short: asOf ? `${asOf.month}/${asOf.day}時点` : "公式で確認",
    // カレンダーの黄色の注意・質問AI の注意・画像の注記
    long: `${asOf ? `${asOf.month}月${asOf.day}日時点の予定です。` : "いつの時点の予定か分かりません。"}その後に発表された予定は入っていないことがあります。最新は公式サイトで確かめてください。`,
  };
}

// 【v442 fix-home M5】期間（週・月）に予定が無いとき、その後で一番近い予定（絞り込みに合うもの・中止を除く）。無ければ null
export function nextAgendaItemAfter(events, { after, filter = {}, today, now = new Date(), limitDays = 400 } = {}) {
  if (!after) return null;
  const days = buildAgenda(events, { from: addDays(after, 1), to: addDays(after, limitDays), filter, today, now });
  for (const day of days) {
    const item = day.items.find((entry) => entry.event.status !== EVENT_STATUS.CANCELLED);
    if (item) return item;
  }
  return null;
}
