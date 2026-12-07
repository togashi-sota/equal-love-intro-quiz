// ＝LOVEカレンダーの「気になる予定」（☆）。端末の中だけに置く（2026-12-07 v443 home-cal 新設）。
// 本人の依頼：気になる予定のお気に入り登録・選んだ予定だけをスマホのカレンダーに追加。
//
// 【決まり】
// - 置き場所は localStorage の新しいキー1つだけ（ほかのデータに触れない）
// - 【2026-12-08 v444 data-safety】バックアップ・引き継ぎに入れる（本人の依頼：機種変更・復元のあとも残す）。
//   自動のクラウド保存・引き継ぎコードの中身（js/backupSync.js）に、この端末の☆を1つの値として入れる。
//   戻すときは上書きせず、今の☆と「足し合わせる」（mergeCalendarFavoriteTexts。同じ予定＋日付は1件）
// - 【v444】日程が変わった予定：公式の予定の番号が同じで、日付が1つだけの予定に変わっていたら、新しい日付の☆として扱う
//   （保存してある日付は書き換えない＝元に戻ったときもそのまま。resolveCalendarFavorites）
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

// 【v444】日程の変わった☆か：同じ番号の予定が、別の日1つだけになっている
function movedTo(item, event) {
  const dates = Array.isArray(event?.dates) ? event.dates : [];
  return dates.length === 1 && !dates.includes(item.d) ? dates[0] : null;
}

// 選ぶ／外す。戻り値 { ok, favorite }（ok=false は保存できなかった。そのときは前のまま）
export function toggleCalendarFavorite(event, date, { now = new Date(), today = null } = {}) {
  const items = loadCalendarFavorites();
  const key = favoriteKeyOf(event.id, date);
  // 【v444】日程が変わって新しい日付で★に見えている☆も、同じ☆として外せるように
  const matches = (item) => favoriteKeyOf(item.id, item.d) === key || (item.id === String(event.id) && movedTo(item, event) === date);
  const index = items.findIndex(matches);
  let next;
  if (index >= 0) {
    next = items.filter((item) => !matches(item));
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
  const seen = new Set();
  for (const item of items) {
    const event = byId.get(item.id);
    const date = event && (event.dates ?? []).includes(item.d) ? item.d : movedTo(item, event);
    if (today && (date ?? item.d) < today) continue;
    if (!event || !date) {
      missing += 1;
      continue;
    }
    if (seen.has(favoriteKeyOf(item.id, date))) continue; // 日程変更で同じ予定＋日付になった☆は1件
    seen.add(favoriteKeyOf(item.id, date));
    list.push({ event, date });
  }
  list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.event.time?.start ?? "99").localeCompare(String(b.event.time?.start ?? "99"))));
  return { items: list, missing };
}

// 【v444】☆を今の公式の予定に合わせて読む（保存は変えない）。
// 戻り値 { keys: Set（画面の★・絞り込みに使う「番号|日付」）, moved: [{ id, t, from, to }], missing: [{ id, t, d }] }
// ・そのままある → そのまま／日程が変わった（同じ番号・日付が1つ）→ 新しい日付で★／見当たらない → missing（消さない。題名の控えで知らせる）
// ・中止・延期の予定は、公式の予定表に残っている限りそのまま★（一覧に「中止」「延期」の札が出る。.ics には入れない＝前から）
export function resolveCalendarFavorites(events, { items = loadCalendarFavorites(), today = null } = {}) {
  const byId = new Map((events ?? []).map((event) => [String(event.id), event]));
  const keys = new Set();
  const moved = [];
  const missing = [];
  for (const item of items) {
    const event = byId.get(item.id);
    if (event && (event.dates ?? []).includes(item.d)) {
      keys.add(favoriteKeyOf(item.id, item.d));
      continue;
    }
    const to = movedTo(item, event);
    if (to) {
      keys.add(favoriteKeyOf(item.id, to));
      moved.push({ id: item.id, t: item.t || event.title || "", from: item.d, to });
      continue;
    }
    if (!today || item.d >= today) missing.push({ id: item.id, t: item.t, d: item.d });
  }
  return { keys, moved, missing };
}

// ---- 【v444 data-safety】バックアップ・引き継ぎ ----
// 保存してある形の文字列（{"v":1,"items":[…]}）どうしを足し合わせる。同じ「番号|日付」は1件（今の端末の方を残す）。
// 読めない・壊れた方は無いものとして扱う（今の☆を壊さない）。上限を超えたら、過ぎた古いものから外す（toggle と同じ）。
// 戻り値：保存する文字列（足すものが無ければ current のまま）
export function mergeCalendarFavoriteTexts(currentText, incomingText, { today = null } = {}) {
  const parse = (text) => {
    try {
      return text ? sanitize(JSON.parse(text)) : [];
    } catch {
      return [];
    }
  };
  const current = parse(currentText);
  const incoming = parse(incomingText);
  const keys = new Set(current.map((item) => favoriteKeyOf(item.id, item.d)));
  const added = incoming.filter((item) => {
    const key = favoriteKeyOf(item.id, item.d);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
  if (!added.length && currentText) return { text: currentText, added: 0 };
  let next = [...current, ...added];
  if (next.length > CALENDAR_FAVORITES_MAX) {
    const sorted = [...next].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const removable = sorted.filter((item) => !today || item.d < today);
    const drop = new Set((removable.length ? removable : sorted).slice(0, next.length - CALENDAR_FAVORITES_MAX).map((item) => favoriteKeyOf(item.id, item.d)));
    next = next.filter((item) => !drop.has(favoriteKeyOf(item.id, item.d)));
  }
  return { text: JSON.stringify({ v: 1, items: next }), added: added.length };
}

// ☆が変わったことを、ほかの部品（自動のクラウド保存など）に知らせる
export function notifyCalendarFavoritesChanged() {
  listeners.forEach((listener) => listener());
}

export function onCalendarFavoritesChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// テスト用：置き場所を差し替える（null で元に戻す）
export function setCalendarFavoritesStorageForTest(store) {
  storageOverride = store;
}
