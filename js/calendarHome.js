// ホームの「今週の予定」のカードの小さな数と、「今日の予定」の1行（2026-12-07 v442 新設・home-calendar）。
//
// 【通信と速さ】カレンダーのデータ（data/official-schedule.json）は約1.2MB（通信は gzip で約120KB）。
// 起動のたびに読まないよう、前後2週間ぶんだけの小さな控え（数KB）を localStorage に置き、起動したときはそれだけで1行を出す。
// 控えを作り直すのは：カレンダー・質問AI でデータを読んだとき（追加の通信なし）と、
// 控えが無い・古い（6時間より前）・期間が足りないときに、ホームが暇になってから1回だけ（requestIdleCallback。起動の表示は待たせない）。
// 同じデータは js/calendarData.js が1回だけ読む（2回目からは読み直さない）。
//
// 【誤解させない】データが分からないとき（初めて・読めない・オフラインで控えも無い）は1行を出さない（「予定なし」と言わない）。
// 更新が止まっているとき（8日以上）は、カードの小さな字で「更新停止中」と出す。
import { CALENDAR_STATE, getCalendarSnapshot, loadCalendarData, onCalendarDataChange } from "./calendarData.js";
import { japanToday, withGeneratedEvents } from "./calendarModel.js";
import { buildHomeDigest, homeTodayLine, isDigestUsable, kindLabel, shortDateJa } from "./calendarViews.js";

export const HOME_DIGEST_KEY = "equalLoveIntroQuiz.calendarHomeDigest.v1";
export const HOME_DIGEST_REFRESH_MS = 6 * 60 * 60 * 1000;
const IDLE_DELAY_MS = 4000;

let elements = null;
let nowProvider = () => new Date();
let storage = null;
let onOpen = null;
let unsubscribe = null;
let refreshTimer = null;

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readHomeDigest(store = storage ?? safeStorage()) {
  try {
    const raw = store?.getItem(HOME_DIGEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && Array.isArray(parsed.events) ? parsed : null;
  } catch {
    return null; // 壊れていたら「控えが無い」として扱う
  }
}

function writeHomeDigest(digest, store = storage ?? safeStorage()) {
  try {
    store?.setItem(HOME_DIGEST_KEY, JSON.stringify(digest));
  } catch {
    // 保存できないブラウザでも止まらない（毎回データを読む動きになるだけ）
  }
}

// データ（カレンダーの snapshot）から控えを作って置く。使えない状態のときは何もしない（前の控えを消さない）
export function updateHomeDigestFromSnapshot(snapshot, { now = nowProvider(), store = storage ?? safeStorage() } = {}) {
  if (!snapshot || (snapshot.state !== CALENDAR_STATE.READY && snapshot.state !== CALENDAR_STATE.STALE)) return null;
  const today = japanToday(now);
  const digest = buildHomeDigest(withGeneratedEvents(snapshot.events, today), { today, fetchedAt: snapshot.fetchedAt ?? null, state: snapshot.state, savedAt: now.toISOString() });
  writeHomeDigest(digest, store);
  return digest;
}

export function needsDigestRefresh(digest, now = new Date()) {
  const today = japanToday(now);
  if (!isDigestUsable(digest, today)) return true;
  const saved = Date.parse(digest.savedAt ?? "");
  return !Number.isFinite(saved) || now.getTime() - saved > HOME_DIGEST_REFRESH_MS;
}

// 1行の文と、カードの小さな数（DOM に触れない。テストから呼ぶ）
export function describeHomeCalendar(digest, now = new Date()) {
  const today = japanToday(now);
  const line = homeTodayLine(digest, { today, now });
  if (!line) return { visible: false, badge: "", sub: "週間・月間" };
  const stale = digest.state === CALENDAR_STATE.STALE;
  const sub = stale ? "更新停止中" : line.todayCount > 0 ? `今日${line.todayCount}件` : `今週${line.weekCount}件`;
  const badge = line.todayCount > 0 ? String(line.todayCount) : "";
  if (line.mode === "none") return { visible: true, mode: "none", tag: "今日", time: "", title: "今日の予定はありません", more: "週間を見る", badge, sub, date: today };
  const item = line.primary;
  const start = item.time.start;
  // きのうの深夜の番組（公式の表記「25:00」）は、今日の実際の時刻「1:00」で出す。今日の「25:00」は公式の表記のまま
  const late = start && Number(start.slice(0, 2)) >= 24 && item.date !== today;
  const time = start ? `${late ? `${Number(start.slice(0, 2)) - 24}:${start.slice(3)}` : start}〜` : "";
  if (line.mode === "today") {
    return {
      visible: true,
      mode: "today",
      tag: "今日",
      time,
      title: item.event.title,
      more: line.more > 0 ? `ほか${line.more}件` : "",
      badge,
      sub,
      date: today,
      kind: kindLabel(item.kind),
    };
  }
  return { visible: true, mode: "next", tag: `次 ${shortDateJa(item.date)}`, time, title: item.event.title, more: "", badge, sub, date: item.date, kind: kindLabel(item.kind) };
}

export function renderHomeCalendar(digest = readHomeDigest()) {
  if (!elements) return;
  const view = describeHomeCalendar(digest, nowProvider());
  const { line, tag, time, title, more, badge, sub } = elements;
  if (sub) sub.textContent = view.sub;
  if (badge) {
    badge.textContent = view.badge;
    badge.hidden = !view.badge;
  }
  if (elements.entry) elements.entry.setAttribute("aria-label", `今週の予定（＝LOVEカレンダー）${view.visible ? `：${view.sub}` : ""}`);
  if (!line) return;
  line.hidden = !view.visible;
  if (!view.visible) return;
  line.dataset.mode = view.mode;
  line.dataset.date = view.date;
  tag.textContent = view.tag;
  time.textContent = view.time;
  title.textContent = view.title;
  more.textContent = view.more;
  line.setAttribute("aria-label", `${view.tag} ${view.time} ${view.title}${view.more ? `、${view.more}` : ""}。週間の予定を開く`);
}

function scheduleIdleRefresh() {
  clearTimeout(refreshTimer);
  if (!needsDigestRefresh(readHomeDigest(), nowProvider())) return;
  refreshTimer = setTimeout(() => {
    const run = () => {
      const snapshot = getCalendarSnapshot();
      if (snapshot.state === CALENDAR_STATE.IDLE || snapshot.state === CALENDAR_STATE.ERROR) loadCalendarData();
      else updateHomeDigestFromSnapshot(snapshot);
    };
    if (typeof globalThis.requestIdleCallback === "function") globalThis.requestIdleCallback(run, { timeout: 4000 });
    else run();
  }, IDLE_DELAY_MS);
}

// elements：{ entry, sub, badge, line, tag, time, title, more }。options：{ now, storage, onOpen(date), autoRefresh }
export function initHomeCalendar(homeElements, options = {}) {
  elements = homeElements;
  nowProvider = options.now ?? (() => new Date());
  storage = options.storage ?? null;
  onOpen = options.onOpen ?? null;
  unsubscribe?.();
  // カレンダー・質問AI がデータを読んだら、控えを作り直して1行を描き直す（ホームのために通信を増やさない）
  unsubscribe = onCalendarDataChange((snapshot) => {
    const digest = updateHomeDigestFromSnapshot(snapshot);
    if (digest) renderHomeCalendar(digest);
  });
  elements.line?.addEventListener("click", () => onOpen?.(elements.line.dataset.date || null));
  renderHomeCalendar();
  if (options.autoRefresh !== false) scheduleIdleRefresh();
}

// 日付が変わったとき・ホームへ戻ったとき（main.js から）：描き直し、必要なら控えを作り直す
export function refreshHomeCalendar() {
  renderHomeCalendar();
  scheduleIdleRefresh();
}
