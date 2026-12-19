// ホームの［カレンダー］（v449 polish で「今週の予定」から改名）のカードの小さな数と、「今日の予定」の1行（2026-12-07 v442 新設・home-calendar）。
//
// 【通信と速さ】カレンダーのデータ（data/official-schedule.json）は約1.2MB（通信は gzip で約120KB）。
// 起動のたびに読まないよう、前後2週間ぶんだけの小さな控え（数KB）を localStorage に置き、起動したときはそれだけで1行を出す。
// 控えを作り直すのは：カレンダー・質問AI でデータを読んだとき（追加の通信なし）と、
// 控えが無い・古い（6時間より前）・期間が足りないときに、ホームが暇になってから1回だけ（requestIdleCallback。起動の表示は待たせない）。
// 同じデータは js/calendarData.js が1回だけ読む（2回目からは読み直さない）。
//
// 【誤解させない】データが分からないとき（初めて・読めない・オフラインで控えも無い）は1行を出さない（「予定なし」と言わない）。
// 更新が止まっているとき（8日以上）は、カードの小さな字で「11/24時点」のように、いつの時点の予定かを出す（【v442 fix-home M5】前は「更新停止中」）。
import { CALENDAR_STATE, calendarAgeDays, getCalendarSnapshot, loadCalendarData, onCalendarDataChange } from "./calendarData.js";
import { CALENDAR_STALE_DAYS } from "./calendarCore.js";
import { japanToday, withGeneratedEvents } from "./calendarModel.js";
import { setHomeInfoMetaText } from "./homeInfoMeta.js";
import { buildHomeDigest, homeTodayLine, isDigestUsable, kindLabel, shortDateJa, staleScheduleText } from "./calendarViews.js";

export const HOME_DIGEST_KEY = "equalLoveIntroQuiz.calendarHomeDigest.v1";
export const HOME_DIGEST_REFRESH_MS = 6 * 60 * 60 * 1000;
const IDLE_DELAY_MS = 4000;

let elements = null;
let nowProvider = () => new Date();
let storage = null;
let onOpen = null;
let unsubscribe = null;
let refreshTimer = null;
let isHomeOnScreen = defaultHomeOnScreen;
let pendingDigest = null;

// ホームが今、画面に出ているか（出ている間は、1行を後から出し入れして下を押し下げない）
function defaultHomeOnScreen() {
  try {
    if (globalThis.document?.visibilityState === "hidden") return false;
    return Boolean(elements?.line?.closest?.(".screen")?.classList.contains("is-active"));
  } catch {
    return false;
  }
}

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
  // 【2026-12-08 v444 data-safety】今ある控えより古いデータ（読めずに土台へ戻った・オフラインの古い写し）では、控えを上書きしない
  // （前は 503 のあと、12/8 の控え「今週8件」を 11/24 の土台の「次 12/19 …」で上書きしていた）
  const current = readHomeDigest(store);
  if (current && isDigestUsable(current, today) && Date.parse(current.fetchedAt ?? "") > Date.parse(snapshot.fetchedAt ?? "")) return null;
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
  // 【v444 data-safety】控えを作ったときは新しくても、その後に読めない日が続いたら（取得から8日以上）古いとして扱う
  const age = calendarAgeDays(digest.fetchedAt, now);
  const stale = digest.state === CALENDAR_STATE.STALE || (age !== null && age >= CALENDAR_STALE_DAYS);
  const sub = stale ? staleScheduleText(digest.fetchedAt).short : line.todayCount > 0 ? `今日${line.todayCount}件` : `今週${line.weekCount}件`;
  const badge = line.todayCount > 0 ? String(line.todayCount) : "";
  // 【v444 data-safety】古いデータでは「今日の予定はありません」「次 12/19 …」と言い切らない（その後に発表された予定が抜けている）。
  // 1行は今日の予定があるときだけ出し、無いときはカードの「11/24時点」だけにする
  if (stale && line.mode !== "today") return { visible: false, badge: "", sub };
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

// live：データを読み終えたときなど「画面を見ている途中」の描き直し。
// 【2026-12-07 v442 fix-home M4】ホームが出ている間に1行が出る／消える（高さ約48px が変わる）ときは、その場では変えず、
// 次にホームを開いたとき（ほかの画面から戻る・アプリを開き直す）に出す。押そうとしたイントロクイズなどの位置がずれないように。
// カードの小さな字（「週間・月間」→「11/24時点」など）も同じときにそろえて変える（途中で字が変わらないように）
export function renderHomeCalendar(digest = readHomeDigest(), { live = false } = {}) {
  if (!elements) return;
  const view = describeHomeCalendar(digest, nowProvider());
  if (live && elements.line && view.visible === elements.line.hidden && isHomeOnScreen()) {
    pendingDigest = digest;
    return;
  }
  pendingDigest = null;
  const { line, tag, time, title, more, badge, sub } = elements;
  // 【2026-12-19 v458 ui8】言葉の境目で2行に折れるように（「今週／13件」「11/24／時点」。js/homeInfoMeta.js）
  if (sub) setHomeInfoMetaText(sub, view.sub);
  if (badge) {
    badge.textContent = view.badge;
    badge.hidden = !view.badge;
  }
  if (elements.entry) elements.entry.setAttribute("aria-label", `＝LOVEカレンダー${view.visible ? `：${view.sub}` : ""}`);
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
  isHomeOnScreen = typeof options.isHomeOnScreen === "function" ? options.isHomeOnScreen : defaultHomeOnScreen;
  pendingDigest = null;
  unsubscribe?.();
  // カレンダー・質問AI がデータを読んだら、控えを作り直して1行を描き直す（ホームのために通信を増やさない）
  unsubscribe = onCalendarDataChange((snapshot) => {
    const digest = updateHomeDigestFromSnapshot(snapshot);
    if (digest) renderHomeCalendar(digest, { live: true });
  });
  elements.line?.addEventListener("click", () => onOpen?.(elements.line.dataset.date || null));
  renderHomeCalendar();
  if (options.autoRefresh !== false) scheduleIdleRefresh();
}

// 日付が変わったとき・ホームへ戻ったとき（main.js から）：描き直し、必要なら控えを作り直す
// （待たせていた1行は、ここで出す。画面が切り替わる時なので、見ている途中のずれにならない）
// 【v449 polish】options.trackShift：ホームへ戻った瞬間（main.js の画面の切り替え）に1行が出た／消えたとき、
// その高さの差と場所を覚える（takeHomeCalendarLayoutShift）。main.js の navigateWithScrollMemory が、覚えていたスクロールの位置に足す。
// 前は、ホームの下の方（設定・データの箱など）から戻ると、上に1行（約48px）が入ったぶん表示が下へずれていた（SE・iPhone 13 で約70px）
export function refreshHomeCalendar(options = {}) {
  lastLayoutShift = null;
  const line = options.trackShift ? elements?.line ?? null : null;
  const before = line ? measureHomeLayout(line) : null;
  renderHomeCalendar(pendingDigest ?? readHomeDigest());
  if (line && before) {
    const after = measureHomeLayout(line);
    const delta = after.docHeight - before.docHeight;
    const top = after.lineTop ?? before.lineTop;
    if (before.lineShown !== after.lineShown && delta !== 0 && top !== null) lastLayoutShift = { top, delta };
  }
  scheduleIdleRefresh();
}

// 1行の見え方と、ページ全体の高さ・1行の上端（ページの上からの位置）。document が無い所（テストの一部）では測らない
function measureHomeLayout(line) {
  const doc = globalThis.document;
  if (!doc?.documentElement) return { lineShown: !line.hidden, docHeight: 0, lineTop: null };
  const shown = !line.hidden;
  const lineTop = shown && typeof line.getBoundingClientRect === "function" ? line.getBoundingClientRect().top + (globalThis.scrollY || 0) : null;
  return { lineShown: shown, docHeight: doc.documentElement.scrollHeight, lineTop };
}

let lastLayoutShift = null;
// ホームへ戻ったときの高さの差を1回だけ渡す（{ top, delta } または null）
export function takeHomeCalendarLayoutShift() {
  const shift = lastLayoutShift;
  lastLayoutShift = null;
  return shift;
}

// テスト用：待たせている控えがあるか
export function hasPendingHomeCalendarForTest() {
  return pendingDigest !== null;
}
