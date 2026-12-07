// ＝LOVEカレンダーの「気になる予定」（☆）。端末の中だけに置く（2026-12-07 v443 home-cal 新設）。
// 本人の依頼：気になる予定のお気に入り登録・選んだ予定だけをスマホのカレンダーに追加。
//
// 【決まり】
// - 置き場所は localStorage の新しいキー1つだけ（ほかのデータに触れない・送らない。バックアップ・Firebase には入れない）
// - 1件は「公式の予定の番号（id）＋日付」。同じ予定の別の日（ツアーの各公演）は別々に選べる
// - 題名と日付の控え（t・d）も置く（公式の予定表から消えたときでも、何を選んでいたか分かるように）
// - 読めない・壊れた中身は、空として読む（壊れた値を消さない。次に書くときに新しい形で置き直す）
// - 上限 500 件。超えたら、日付の古い（過ぎた）ものから外す
export const CALENDAR_FAVORITES_KEY = "equalLoveIntroQuiz.calendarFavorites.v1";
export const CALENDAR_FAVORITES_MAX = 500;

let storageOverride = null;
const listeners = new Set();

function storage() {
  if (storageOverride) return storageOverride;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function favoriteKeyOf(eventId, date) {
  return `${eventId}|${date}`;
}

function sanitize(raw) {
  if (!raw || raw.v !== 1 || !Array.isArray(raw.items)) return [];
  return raw.items
    .filter((item) => item && typeof item.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(String(item.d ?? "")))
    .map((item) => ({ id: item.id.slice(0, 80), d: item.d, t: String(item.t ?? "").slice(0, 120), at: typeof item.at === "string" ? item.at : null }));
}

export function loadCalendarFavorites() {
  try {
    const text = storage()?.getItem(CALENDAR_FAVORITES_KEY);
    if (!text) return [];
    return sanitize(JSON.parse(text));
  } catch {
    return [];
  }
}

function save(items) {
  try {
    storage()?.setItem(CALENDAR_FAVORITES_KEY, JSON.stringify({ v: 1, items }));
    return true;
  } catch {
    return false; // 容量・プライベートブラウズなど。画面で「保存できませんでした」と出す
  }
}

export function favoriteKeySet(items = loadCalendarFavorites()) {
  return new Set(items.map((item) => favoriteKeyOf(item.id, item.d)));
}

export function isCalendarFavorite(eventId, date) {
  return favoriteKeySet().has(favoriteKeyOf(eventId, date));
}

// 選ぶ／外す。戻り値 { ok, favorite }（ok=false は保存できなかった。そのときは前のまま）
export function toggleCalendarFavorite(event, date, { now = new Date(), today = null } = {}) {
  const items = loadCalendarFavorites();
  const key = favoriteKeyOf(event.id, date);
  const index = items.findIndex((item) => favoriteKeyOf(item.id, item.d) === key);
  let next;
  if (index >= 0) {
    next = items.filter((_, i) => i !== index);
  } else {
    next = [...items, { id: String(event.id), d: date, t: String(event.title ?? "").slice(0, 120), at: now.toISOString() }];
    if (next.length > CALENDAR_FAVORITES_MAX) {
      // 過ぎた予定の古いものから外す（無ければ一番古いもの）
      const sorted = [...next].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
      const removable = sorted.filter((item) => !today || item.d < today);
      const drop = new Set((removable.length ? removable : sorted).slice(0, next.length - CALENDAR_FAVORITES_MAX).map((item) => favoriteKeyOf(item.id, item.d)));
      next = next.filter((item) => !drop.has(favoriteKeyOf(item.id, item.d)));
    }
  }
  if (!save(next)) return { ok: false, favorite: index >= 0 };
  listeners.forEach((listener) => listener());
  return { ok: true, favorite: index < 0 };
}

// 選んだ予定のうち、今日から後のもの（公式のデータにまだあるもの）を [{ event, date }] に。missing：データに見当たらない件数
export function upcomingFavoriteItems(events, { today, items = loadCalendarFavorites() } = {}) {
  const byId = new Map((events ?? []).map((event) => [String(event.id), event]));
  const list = [];
  let missing = 0;
  for (const item of items) {
    if (today && item.d < today) continue;
    const event = byId.get(item.id);
    if (!event || !(event.dates ?? []).includes(item.d)) {
      missing += 1;
      continue;
    }
    list.push({ event, date: item.d });
  }
  list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.event.time?.start ?? "99").localeCompare(String(b.event.time?.start ?? "99"))));
  return { items: list, missing };
}

export function onCalendarFavoritesChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// テスト用：置き場所を差し替える（null で元に戻す）
export function setCalendarFavoritesStorageForTest(store) {
  storageOverride = store;
}
