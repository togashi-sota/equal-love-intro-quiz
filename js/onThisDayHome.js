// ホームの「今日はイコラブの何の日？」の1行と、全部を見るシート（2026-12-23 v460 otd9・本人の依頼 4）。
//
// 【置き場所（NOTES の4案の比較で決めた）】イントロクイズの箱のすぐ下の［プレイ履歴］［遊び方・機能ガイド］の行に、横いっぱいで足す（上の段「N年前の今日」、下の段に題）。
//   イントロクイズの［この設定でスタート］より下なので、スタートの位置は変わらない（計測：SE 320・375、iPhone 13、文字 100%・120% で 0px）。
//   ホームの上の「今日の予定」の1行（js/calendarHome.js）は今日・これからの予定。こちらは過去の同じ日の出来事（役目を分ける）。
// 【出すとき・出さないとき】日本時間の今日の月日に、去年までの出来事（行われたもの）が1件以上あるか、
//   今年の今日の公式の分（発売・公演・公開・放送。アプリのデータにあるもの）があるときだけ出す。どちらも無い日は何も出さない（埋めない）。
// 【軽さ】出来事のデータ（js/onThisDayData.js と、起動では読まれない seichiMvLedger.js。合わせて約49KB）は、
//   ホームの最初の表示が終わってから（requestAnimationFrame → setTimeout。Safari には requestIdleCallback が無い）import() で読む。
// 【見ている途中で動かさない】（js/calendarHome.js の v442 M4 と同じ決まり）ホームを見ている間に1行が出る・消える・中身が変わると、
//   下のゲームの一覧が約50px動く。だから読み終えたときホームが見えていれば、その場では変えずに覚えておき、
//   次にホームを開いたとき（ほかの画面から戻る・アプリを開き直す）に出す。最初の読み込みも同じ（最初の表示の後に読むので、初回は次に開いたとき）。
//   戻ったときに1行が出た／消えた高さは takeHomeOnThisDayLayoutShift() で main.js に渡し、覚えていたスクロールの位置に足す。
// 【通知・ログインの報酬・毎日の挑戦は付けない】（本人の依頼 4）
import { formatOtdDate, jstDateParts, OTD_STATUS, pickTodayEvent, todayTitleOf } from "./onThisDay.js";

let elements = null;
let options = {};
let dataModule = null;
let loading = null;
let renderedIso = null;
let sheetDate = null; // シートで見ている日（{ month, day }）。null＝今日

const STATUS_BADGE = {
  [OTD_STATUS.PLANNED]: "予定",
  [OTD_STATUS.POSTPONED]: "延期",
  [OTD_STATUS.CANCELLED]: "中止",
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function now() {
  return typeof options.now === "function" ? options.now() : new Date();
}

function loadData() {
  if (dataModule) return Promise.resolve(dataModule);
  if (!loading) {
    loading = (options.loadData ?? (() => import("./onThisDayData.js")))()
      .then((module) => {
        dataModule = module;
        return module;
      })
      .catch(() => {
        loading = null; // 読めなかったときは、次に描くときにもう一度だけ試す（1行は出さないまま）
        return null;
      });
  }
  return loading;
}

// ホームの1行の文（DOM に触れない。テストから呼ぶ）
// 【v460 otd9 追加・本人の例】今年の今日の公式の分（発売・公演・公開・放送）があれば、それを先に「今日」として出す
// （過去の出来事が0件の日でも出す）。「発売された」とは言わず「…の発売日」と書く。過去の出来事は「ほかN件」に数える
export function describeHomeOnThisDay(result) {
  const todayEvent = pickTodayEvent(result?.today);
  const representative = result?.representative ?? null;
  const pastCount = result?.past?.length ?? 0;
  if (todayEvent) {
    const title = todayTitleOf(todayEvent);
    const more = pastCount + (result.today.length - 1);
    return {
      visible: true,
      mode: "today",
      when: "今日",
      title,
      more: more > 0 ? `ほか${more}件` : "",
      label: `今日はイコラブの何の日？ 今日、${title}${more > 0 ? `、ほか${more}件` : ""}。一覧を開く`,
    };
  }
  if (!representative) return { visible: false };
  const more = pastCount - 1;
  return {
    visible: true,
    mode: "past",
    when: representative.yearsAgoLabel,
    title: representative.title,
    more: more > 0 ? `ほか${more}件` : "",
    label: `今日はイコラブの何の日？ ${representative.yearsAgoLabel}、${representative.title}${more > 0 ? `、ほか${more}件` : ""}。一覧を開く`,
  };
}

// 読み終えた後の、今日の1行の中身（データが無ければ null）
function computeView() {
  if (!dataModule) return null;
  const today = jstDateParts(now());
  const result = dataModule.eventsOnDay(today.month, today.day, { year: today.year, now: now() });
  return { iso: today.iso, ...describeHomeOnThisDay(result) };
}

// ホームが今、画面に出ているか（js/calendarHome.js の defaultHomeOnScreen と同じ見方）
function defaultHomeOnScreen() {
  try {
    if (globalThis.document?.visibilityState === "hidden") return false;
    return Boolean(elements?.line?.closest?.(".screen")?.classList.contains("is-active"));
  } catch {
    return false;
  }
}

function isHomeOnScreen() {
  return typeof options.isHomeOnScreen === "function" ? options.isHomeOnScreen() : defaultHomeOnScreen();
}

// 今の1行と違う見え方になるか（出る・消える・文が変わる＝高さが変わりうる）
function changesLine(view) {
  const line = elements.line;
  if (line.hidden !== !view.visible) return true;
  if (!view.visible) return false;
  return elements.when.textContent !== view.when || elements.title.textContent !== view.title || elements.more.textContent !== view.more;
}

function measureLine() {
  const line = elements.line;
  const doc = globalThis.document;
  const shown = !line.hidden;
  const top = shown && typeof line.getBoundingClientRect === "function" ? line.getBoundingClientRect().top + (globalThis.scrollY || 0) : null;
  return { top, docHeight: doc?.documentElement?.scrollHeight ?? 0 };
}

let pendingView = null;
let lastLayoutShift = null;

// 1行を描く（DOM を変える）。trackShift：ホームへ戻った瞬間の描き直しで、高さの差と場所を覚える
function applyView(view, { trackShift = false } = {}) {
  pendingView = null;
  renderedIso = view.iso;
  const before = trackShift ? measureLine() : null;
  elements.line.hidden = !view.visible;
  if (view.visible) {
    elements.when.textContent = view.when;
    elements.title.textContent = view.title;
    elements.more.textContent = view.more;
    elements.line.dataset.mode = view.mode;
    elements.line.setAttribute("aria-label", view.label);
  }
  if (before) {
    const after = measureLine();
    const delta = after.docHeight - before.docHeight;
    const top = before.top ?? after.top;
    if (delta !== 0 && top !== null) lastLayoutShift = { top, delta };
  }
}

// 読み終えたとき：ホームが見えていて見え方が変わるなら、次にホームを開くときまで待たせる
function showOrHold(view) {
  if (!view || !elements?.line) return;
  if (isHomeOnScreen() && changesLine(view)) {
    pendingView = view;
    renderedIso = view.iso;
    return;
  }
  applyView(view);
}

// ホームへ戻ったときの高さの差を1回だけ渡す（{ top, delta } または null）。main.js の navigateWithScrollMemory が使う
export function takeHomeOnThisDayLayoutShift() {
  const shift = lastLayoutShift;
  lastLayoutShift = null;
  return shift;
}

// テスト用：待たせている1行があるか
export function hasPendingHomeOnThisDayForTest() {
  return pendingView !== null;
}

// ---- シート ----

function shiftDay({ month, day }, delta, year) {
  // うるう年の暦で動かす（2月29日も見られるように）。year は表示の基準の年
  const base = new Date(Date.UTC(2024, month - 1, day));
  base.setUTCDate(base.getUTCDate() + delta);
  return { month: base.getUTCMonth() + 1, day: base.getUTCDate(), year };
}

function buildEventRow(event, { onOpen }) {
  const row = el(event.target ? "button" : "div", "otd-row");
  if (event.target) {
    row.type = "button";
    row.addEventListener("click", () => onOpen(event.target));
  }
  const head = el("span", "otd-row-head");
  head.append(el("b", "otd-row-ago", event.yearsAgoLabel));
  head.append(el("span", "otd-row-date", formatOtdDate(event.date)));
  row.append(head);
  const kind = el("span", "otd-row-kind", event.detail ? `${event.kindLabel}・${event.detail}` : event.kindLabel);
  kind.dataset.kind = event.kind;
  const titleLine = el("span", "otd-row-title");
  titleLine.append(kind, document.createTextNode(event.title));
  if (STATUS_BADGE[event.status]) titleLine.append(el("span", `otd-row-status is-${event.status}`, STATUS_BADGE[event.status]));
  row.append(titleLine);
  if (event.note) row.append(el("span", "otd-row-note", event.note));
  if (event.target) row.append(el("span", "otd-row-chevron", "›"));
  return row;
}

// 今日の予定（カレンダー）の件数。ホームの控え（js/calendarHome.js）を読むだけ。分からなければ null
async function todayCalendarCount() {
  try {
    const calendarHome = await import("./calendarHome.js");
    const view = calendarHome.describeHomeCalendar(calendarHome.readHomeDigest(), now());
    if (!view.visible) return null;
    return view.mode === "today" ? Number(view.badge || 0) || 0 : 0;
  } catch {
    return null;
  }
}

// 【v460 otd9 レビュー S2】描き直しの途中で［次の日］などを押すと、前の回と次の回が混ざらないよう、回ごとの番号を持つ。
// 中身は外の箱（fragment）に作り、待ち（await）のあとで番号が変わっていたらやめる。最後にまとめて入れ替える
let sheetRenderToken = 0;

async function renderSheet() {
  const dialog = elements?.dialog;
  if (!dialog) return;
  const token = ++sheetRenderToken;
  const module = await loadData();
  if (token !== sheetRenderToken) return;
  const today = jstDateParts(now());
  const target = sheetDate ?? { month: today.month, day: today.day };
  const isToday = target.month === today.month && target.day === today.day;
  const result = module ? module.eventsOnDay(target.month, target.day, { year: today.year, now: now() }) : { today: [], past: [] };

  const box = document.createDocumentFragment();
  const headBar = el("div", "otd-head");
  const heading = el("h2", "otd-title", isToday ? "今日はイコラブの何の日？" : `${target.month}月${target.day}日はイコラブの何の日？`);
  heading.id = "otd-dialog-title";
  const close = el("button", "otd-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "閉じる");
  close.addEventListener("click", () => closeSheet());
  headBar.append(heading, close);
  box.append(headBar);

  // 日付と、前の日・次の日
  const dateBar = el("div", "otd-datebar");
  const prev = el("button", "otd-day-button", "‹ 前の日");
  prev.type = "button";
  const next = el("button", "otd-day-button", "次の日 ›");
  next.type = "button";
  const label = el("p", "otd-date", isToday ? `${formatOtdDate(today.iso)}（日本時間）` : `${target.month}月${target.day}日`);
  prev.addEventListener("click", () => {
    sheetDate = shiftDay(target, -1, today.year);
    renderSheet();
  });
  next.addEventListener("click", () => {
    sheetDate = shiftDay(target, 1, today.year);
    renderSheet();
  });
  dateBar.append(prev, label, next);
  box.append(dateBar);
  if (!isToday) {
    const back = el("button", "otd-back-today", "今日に戻る");
    back.type = "button";
    back.addEventListener("click", () => {
      sheetDate = null;
      renderSheet();
    });
    box.append(back);
  }

  const onOpen = (openTarget) => {
    closeSheet();
    options.onOpenTarget?.(openTarget);
  };

  // 今日の予定：アプリのデータにある今年の今日の分（発売日など）と、カレンダーへの入口（同じ予定はここに写さない）
  if (isToday) {
    const section = el("section", "otd-section otd-section--today");
    section.append(el("h3", "otd-section-title", "今日の予定"));
    result.today.forEach((event) => section.append(buildEventRow({ ...event, title: todayTitleOf(event), yearsAgoLabel: "今日" }, { onOpen })));
    const count = await todayCalendarCount();
    if (token !== sheetRenderToken) return;
    const calendar = el("button", "otd-calendar-link", count ? `カレンダーで今日の予定を見る（${count}件） ›` : "カレンダーで今日の予定を見る ›");
    calendar.type = "button";
    calendar.addEventListener("click", () => onOpen({ kind: "calendar", date: today.iso, view: "week" }));
    section.append(calendar);
    box.append(section);
  }

  const pastSection = el("section", "otd-section");
  pastSection.append(el("h3", "otd-section-title", "過去の同じ日"));
  if (result.past.length) {
    const list = el("div", "otd-list");
    result.past.forEach((event) => list.append(buildEventRow(event, { onOpen })));
    pastSection.append(list);
  } else {
    pastSection.append(el("p", "otd-empty", "この日の出来事は、アプリのデータにはまだありません。"));
  }
  box.append(pastSection);
  box.append(
    el(
      "p",
      "otd-note",
      "アプリの中のデータ（曲・作品・ライブ・MV・＝LOVEの歩み・メンバー）から、年・月・日まで分かる出来事だけを出しています。発売日・公開日・開催日・発表日は分けて書いています。予定は、行われたことをデータで確かめるまで過去の出来事に入れません。"
    )
  );
  if (token !== sheetRenderToken) return;
  dialog.replaceChildren(box);
}

export async function openOnThisDaySheet({ month = null, day = null } = {}) {
  const dialog = elements?.dialog;
  if (!dialog) return;
  sheetDate = Number.isInteger(month) && Number.isInteger(day) ? { month, day } : null;
  await renderSheet();
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else dialog.setAttribute("open", "");
  dialog.scrollTop = 0;
}

export function closeSheet() {
  const dialog = elements?.dialog;
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

// 最初の表示の後に読み始める（requestAnimationFrame で1枚描いてから、さらに少し待つ）
const LOAD_DELAY_MS = 1200;
function scheduleFirstLoad() {
  const delay = Number.isFinite(options.loadDelayMs) ? options.loadDelayMs : LOAD_DELAY_MS;
  return new Promise((resolve) => {
    const start = () => {
      loadData().then(() => {
        showOrHold(computeView());
        resolve();
      });
    };
    const later = () => setTimeout(start, delay);
    if (typeof globalThis.requestAnimationFrame === "function") globalThis.requestAnimationFrame(later);
    else later();
  });
}

// elements：{ line, when, title, more, dialog }。
// opts：{ onOpenTarget(target), onClickSound(), now(), loadData(), isHomeOnScreen(), loadDelayMs }
// 戻り値：最初の読み込みが終わったら解決する Promise（テスト用。アプリは待たない）
export function initHomeOnThisDay(homeElements, opts = {}) {
  elements = homeElements;
  options = opts;
  renderedIso = null;
  pendingView = null;
  lastLayoutShift = null;
  elements.line?.addEventListener("click", () => {
    options.onClickSound?.();
    openOnThisDaySheet();
  });
  // 背景（::backdrop）を押したら閉じる（箱の余白を押したときは閉じない：押した位置が箱の外かで見る）
  elements.dialog?.addEventListener("click", (event) => {
    if (event.target !== elements.dialog) return;
    const rect = elements.dialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) closeSheet();
  });
  return scheduleFirstLoad();
}

// ホームへ戻ったとき・アプリを開き直したとき（main.js から）：待たせていた1行を出す。日本時間の日付が変わっていたら描き直す。
// データをまだ読んでいなければ何もしない（読み終えたときに、見え方に合わせて出す）。options.trackShift は戻った瞬間の高さの差を覚える
export function refreshHomeOnThisDay({ trackShift = false } = {}) {
  lastLayoutShift = null;
  if (!elements?.line || !dataModule) return;
  const iso = jstDateParts(now()).iso;
  if (pendingView && pendingView.iso === iso) {
    applyView(pendingView, { trackShift });
    return;
  }
  if (pendingView || renderedIso !== iso) applyView(computeView(), { trackShift });
}
