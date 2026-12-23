// ホームの「今日はイコラブの何の日？」の1行と、全部を見るシート（2026-12-23 v460 otd9・本人の依頼 4）。
//
// 【置き場所（NOTES の4案の比較で決めた）】イントロクイズの箱のすぐ下の［プレイ履歴］［遊び方・機能ガイド］の行に、横いっぱいで足す（上の段「N年前の今日」、下の段に題）。
//   イントロクイズの［この設定でスタート］より下なので、スタートの位置は変わらない（計測：SE 320・375、iPhone 13、文字 100%・120% で 0px）。
//   ホームの上の「今日の予定」の1行（js/calendarHome.js）は今日・これからの予定。こちらは過去の同じ日の出来事（役目を分ける）。
// 【出すとき・出さないとき】日本時間の今日の月日に、去年までの出来事（行われたもの）が1件以上あるか、
//   今年の今日の公式の分（発売・公演・公開・放送。アプリのデータにあるもの）があるときだけ出す。どちらも無い日は何も出さない（埋めない）。
// 【軽さ】出来事のデータ（js/onThisDayData.js）は、起動の表示のあとに import() で読む（ホームの最初の表示を待たせない）。
//   データの元（曲・ライブなど）は、ほかの画面がもう読んでいるものなので、通信はほとんど増えない。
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

async function renderLine() {
  if (!elements?.line) return;
  const module = await loadData();
  if (!module) return;
  const today = jstDateParts(now());
  const result = module.eventsOnDay(today.month, today.day, { year: today.year, now: now() });
  const view = describeHomeOnThisDay(result);
  renderedIso = today.iso;
  elements.line.hidden = !view.visible;
  if (!view.visible) return;
  elements.when.textContent = view.when;
  elements.title.textContent = view.title;
  elements.more.textContent = view.more;
  elements.line.dataset.mode = view.mode;
  elements.line.setAttribute("aria-label", view.label);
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

async function renderSheet() {
  const dialog = elements?.dialog;
  if (!dialog) return;
  const module = await loadData();
  const today = jstDateParts(now());
  const target = sheetDate ?? { month: today.month, day: today.day };
  const isToday = target.month === today.month && target.day === today.day;
  const result = module ? module.eventsOnDay(target.month, target.day, { year: today.year, now: now() }) : { today: [], past: [] };

  dialog.innerHTML = "";
  const headBar = el("div", "otd-head");
  const heading = el("h2", "otd-title", isToday ? "今日はイコラブの何の日？" : `${target.month}月${target.day}日はイコラブの何の日？`);
  heading.id = "otd-dialog-title";
  const close = el("button", "otd-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "閉じる");
  close.addEventListener("click", () => closeSheet());
  headBar.append(heading, close);
  dialog.append(headBar);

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
  dialog.append(dateBar);
  if (!isToday) {
    const back = el("button", "otd-back-today", "今日に戻る");
    back.type = "button";
    back.addEventListener("click", () => {
      sheetDate = null;
      renderSheet();
    });
    dialog.append(back);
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
    const calendar = el("button", "otd-calendar-link", count ? `カレンダーで今日の予定を見る（${count}件） ›` : "カレンダーで今日の予定を見る ›");
    calendar.type = "button";
    calendar.addEventListener("click", () => onOpen({ kind: "calendar", date: today.iso, view: "week" }));
    section.append(calendar);
    dialog.append(section);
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
  dialog.append(pastSection);
  dialog.append(
    el(
      "p",
      "otd-note",
      "アプリの中のデータ（曲・作品・ライブ・MV・＝LOVEの歩み・メンバー）から、年・月・日まで分かる出来事だけを出しています。発売日・公開日・開催日・発表日は分けて書いています。予定は、行われたことをデータで確かめるまで過去の出来事に入れません。"
    )
  );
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

// elements：{ line, when, title, more, dialog }。opts：{ onOpenTarget(target), onClickSound(), now(), loadData() }
export function initHomeOnThisDay(homeElements, opts = {}) {
  elements = homeElements;
  options = opts;
  renderedIso = null;
  elements.line?.addEventListener("click", () => {
    options.onClickSound?.();
    openOnThisDaySheet();
  });
  // 背景（::backdrop）を押したら閉じる（箱の余白を押したときは閉じない：押した位置が箱の外かで見る）
  elements.dialog?.addEventListener("click", (event) => {
    if (event.target !== elements.dialog) return;
    const box = elements.dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (outside) closeSheet();
  });
  return renderLine();
}

// ホームへ戻ったとき・アプリを開き直したとき：日本時間の日付が変わっていたら描き直す（同じ日なら何もしない）
export function refreshHomeOnThisDay() {
  if (!elements) return Promise.resolve();
  if (renderedIso === jstDateParts(now()).iso) return Promise.resolve();
  return renderLine();
}
