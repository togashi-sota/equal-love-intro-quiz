// 「＝LOVEカレンダー」の画面（2026-11-24新設）。
// 【2026-12-07 v442 home-calendar】3つの見え方を切り替える（本人の依頼：日付を1つずつ押さなくても、今週・今月の予定をまとめて見られるように）。
//   - 週間（初めの見え方）：月曜〜日曜の予定を、日付と時刻の順に。予定の無い日も1行で（今日の位置が分かるように）
//   - 月間一覧：その月の予定を日付と時刻の順に（予定のある日だけ。今日は予定が無くても印の行）
//   - カレンダー：今までの月のマス＋選んだ日の予定（日付を指定したい人・過去を調べる人のため。残す）
// 切り替えても「基準の日」（anchor）と絞り込みは保つ（週間→月間一覧：その週の月／月間→週間：今月なら今週、ほかの月は1日の週）。
// ホームから開いたときは毎回「週間・今週」から（いつも同じ所から始まる方が迷わない。前回の見え方を覚える案は採らなかった。NOTES の比較）。
// データは js/calendarData.js、決まりは js/calendarModel.js と js/calendarViews.js。外から来た文字は textContent でだけ入れる（HTML として入れない）。
import { CALENDAR_STATE, getCalendarSnapshot, loadCalendarData, onCalendarDataChange } from "./calendarData.js";
import { addDays, addMonths, parseMonthKey } from "./calendarCore.js";
import {
  buildMonthGrid,
  coverageOf,
  describeMembers,
  describeTime,
  eventAppLinks,
  eventBadges,
  formatDateJa,
  formatMonthJa,
  indexEventsByDate,
  isMonthCovered,
  japanToday,
  memberOptions,
  withGeneratedEvents,
} from "./calendarModel.js";
import {
  KIND_FILTERS,
  agendaCount,
  buildAgenda,
  displayKindOf,
  isFilterActive,
  kindLabel,
  matchesViewFilter,
  memberChips,
  monthRangeOf,
  nextAgendaItemAfter,
  phaseLabel,
  shiftMonth,
  shiftWeek,
  shortDateJa,
  staleScheduleText,
  weekLabel,
  weekRange,
} from "./calendarViews.js";
// 【2026-12-07 v443 home-cal】気になる予定（☆・端末の中だけ）と、スマホのカレンダーに追加（.ics を端末の中で作る）
import { favoriteKeyOf, loadCalendarFavorites, onCalendarFavoritesChange, resolveCalendarFavorites, toggleCalendarFavorite, upcomingFavoriteItems } from "./calendarFavorites.js";
// 【2026-12-27 v470・本人の依頼】開いたら今日の予定がすぐ見える（今日より前の日を折りたたむ・次の週への入口・上の「何の日？」のカード）
import { nextWeekJump, otdCardModel, splitPastDays, todayEmptyText, withTodayDay } from "./calendarToday.js";
import { jstDateParts, pickTodayEvent, todayTitleOf } from "./onThisDay.js";

// 【2026-11-26】見られる一番古い月。公式 SCHEDULE は 2017年9月からだが、結成（4月29日）などの記念日を見られるように 2017年1月から
const VIEW_EARLIEST_MONTH = "2017-01";
const OFFICIAL_SCHEDULE_URL = "https://equal-love.jp/schedule/";
const WEEK_HEAD = ["月", "火", "水", "木", "金", "土", "日"];
const MAX_DOTS = 4;
const MAX_MEMBER_CHIPS = 4;

export const CALENDAR_VIEWS = Object.freeze([
  { key: "week", label: "週間" },
  { key: "list", label: "月間一覧", parts: ["月間", "一覧"] }, // 【v458 ui8】parts＝文字を大きくして入らないときに折ってよい境目（「月間／一覧」）
  { key: "grid", label: "カレンダー" },
]);
const VIEW_KEYS = new Set(CALENDAR_VIEWS.map((view) => view.key));

// 種類の選択肢：公式の種類の前に「★ 気になる予定」（自分で☆を付けた予定だけ）を1つ足す（新しい選択の欄は作らない＝画面を複雑にしない）
export const FAVORITE_KIND = "favorite";
function kindOptions() {
  return [KIND_FILTERS[0], { key: FAVORITE_KIND, label: "★ 気になる予定" }, ...KIND_FILTERS.slice(1)];
}
function kindOptionLabel(key) {
  return kindOptions().find((filter) => filter.key === key)?.label ?? "";
}

// 質問AI・前の版の分類（calendarModel.js の CATEGORY_FILTERS のキー）→ 新しい種類の絞り込み
const LEGACY_CATEGORY_TO_KIND = Object.freeze({ tv: "tv", radio: "radio", live: "live", meet: "event", release: "release", birthday: "celebration", anniversary: "celebration", media: "other", other: "other" });

let elements = null;
let options = {};
let nowProvider = () => new Date();
let unsubscribe = null;
let unsubscribeFavorites = null;
// pastOpen：【v470】今日を含む期間で、折りたたんだ「今日より前の日」を開いているか（開いたとき・期間や見え方を変えたときは閉じた状態に戻す）
const state = { view: "week", anchor: null, selectedDate: null, kind: "all", member: "all", expanded: new Set(), pastOpen: false };

// 【v470】「今日はイコラブの何の日？」のカードの置き場所。"top"＝上の共通の所（見え方の切り替えの上。3つの見え方で同じ場所）／
// "agenda"＝週間・月間一覧の予定のすぐ上。NOTES の比較（今日の最初の予定までの距離は同じ。3つの見え方で同じ場所に出る "top" を採った）
export const OTD_CARD_PLACE = "top";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function button(className, text, onClick) {
  const node = el("button", className, text);
  node.type = "button";
  if (onClick) node.addEventListener("click", onClick);
  return node;
}

function today() {
  return japanToday(nowProvider());
}

function oshiIds() {
  try {
    return (options.getOshiIds?.() ?? []).filter(Boolean);
  } catch {
    return [];
  }
}

function currentFilter() {
  if (state.kind === FAVORITE_KIND) return { kind: "all", member: state.member, oshiIds: oshiIds(), favoriteKeys: favorites() };
  return { kind: state.kind, member: state.member, oshiIds: oshiIds() };
}

function formatUpdated(iso) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return null;
  const date = new Date(time + 9 * 60 * 60 * 1000);
  return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日 ${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

// 【v444 data-safety】古いデータのとき、その取得日（日本時間の日付）。新しいデータ・分からないときは null
export function asOfDateOf(snapshot) {
  if (!snapshot || !(snapshot.state === CALENDAR_STATE.STALE || snapshot.source === "seed" || snapshot.fallback)) return null;
  const time = Date.parse(snapshot.fetchedAt ?? "");
  return Number.isFinite(time) ? new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10) : null;
}

// 【v444 data-safety】読めなかったときの一言（最後に取得できた日時つき）。DOM に触れない（テストから呼ぶ）
export function fetchFailedText(snapshot) {
  const last = formatUpdated(snapshot?.lastGoodFetchedAt);
  return `最新の予定を取得できませんでした（通信できない・オフラインなど）。予定が無いという意味ではありません。${last ? `最後に取得できたのは ${last} です。` : ""}`;
}

// ---- 上の案内（最終更新・止まっているとき・読めないとき） ----
function renderStatus(snapshot) {
  const box = el("div", "cal-status");
  const lines = [];
  if (snapshot.state === CALENDAR_STATE.LOADING || snapshot.state === CALENDAR_STATE.IDLE) {
    lines.push(["予定を読み込んでいます…", false]);
  } else if (snapshot.state === CALENDAR_STATE.READY || snapshot.state === CALENDAR_STATE.STALE) {
    const updated = formatUpdated(snapshot.fetchedAt);
    // 【2026-12-08 v444 data-safety】毎日のデータを読めず、収録済みの土台（seed）に戻ったとき：取得できなかったことと、最後に取得できた日時を先に言う
    // （前は「11月24日時点の予定です」だけで、今週が0件のとき「予定が無い」と読めた。端末の控えに12/8のデータがあっても出なかった）
    if (snapshot.fallback) lines.push([fetchFailedText(snapshot), true]);
    lines.push([`${snapshot.fallback ? "いま出している予定" : "公式サイトから取得"}：${updated ?? "不明"}${snapshot.fallback ? " 時点" : ""}`, false]);
    // 【2026-12-07 v442・ux-review3 U-07】黄色い注意は1つにまとめる（収録済みの分だけのときに「更新が止まっています」を重ねない）
    // 【v442 fix-home M5】収録済みの分だけ（seed）・更新が止まっている、どちらも「○月○日時点の予定です。…」の1つの言い方（ホーム・質問AI と同じ）
    // 読めなかったとき（fallback）は上の2行で足りる（「○月○日時点の予定です」を重ねない。期間の一覧に「その後の予定は入っていないことがある」を出す）
    if (snapshot.fallback) {
      // 何も足さない
    } else if (snapshot.source === "seed" || snapshot.state === CALENDAR_STATE.STALE) lines.push([staleScheduleText(snapshot.fetchedAt).long, true]);
    else if (snapshot.lastAttempt && snapshot.lastAttempt.ok === false) lines.push(["最新情報を取得できませんでした。上の日時の時点の情報です。", true]);
  } else {
    lines.push([`${fetchFailedText(snapshot)}公式サイトの SCHEDULE を見てください。`, true]);
  }
  lines.forEach(([text, warn]) => box.appendChild(el("p", warn ? "cal-status-warn" : "cal-status-line", text)));
  if (snapshot.fallback || snapshot.state === CALENDAR_STATE.ERROR || snapshot.state === CALENDAR_STATE.MISSING || snapshot.state === CALENDAR_STATE.INVALID) {
    box.appendChild(button("cal-retry", "もう一度読み込む", () => loadCalendarData({ force: true })));
  }
  return box;
}

// ---- 見え方の切り替え ----
function renderViewSwitch() {
  const group = el("div", "cal-views");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "予定の見え方");
  CALENDAR_VIEWS.forEach((view) => {
    const node = button("cal-view-button", view.label, () => setView(view.key));
    // 【2026-12-19 v458 ui8】境目に <wbr>（字は同じ。css/calendar.css の keep-all で、言葉の途中では折らない）
    if (view.parts) node.replaceChildren(...view.parts.flatMap((part, index) => (index > 0 ? [document.createElement("wbr"), part] : [part])));
    node.dataset.view = view.key;
    node.setAttribute("aria-pressed", String(state.view === view.key));
    group.appendChild(node);
  });
  return group;
}

// ---- 期間の移動（週：前の週・次の週・今週／月：前の月・年月を選ぶ・次の月・今月） ----
function renderPeriodNav(coverage) {
  const nav = el("div", "cal-nav");
  const todayText = today();
  if (state.view === "week") {
    const { from, to } = weekRange(state.anchor);
    const prev = button("cal-nav-arrow", "‹", () => moveWeek(-1));
    prev.setAttribute("aria-label", "前の週");
    prev.disabled = from.slice(0, 7) < VIEW_EARLIEST_MONTH;
    const label = el("p", "cal-period-label", weekLabel(from, to, todayText));
    label.setAttribute("aria-live", "polite");
    const next = button("cal-nav-arrow", "›", () => moveWeek(1));
    next.setAttribute("aria-label", "次の週");
    const isThisWeek = todayText >= from && todayText <= to;
    const back = button("cal-today-button", "今週", () => {
      state.anchor = todayText;
      state.selectedDate = todayText;
      state.pastOpen = false; // 【v470】今週に戻ったら、今日がすぐ見える形（前の日は折りたたむ）に戻す
      state.expanded.clear();
      render();
    });
    back.disabled = isThisWeek;
    nav.append(prev, label, next, back);
    return nav;
  }
  const monthKey = state.anchor.slice(0, 7);
  const prev = button("cal-nav-arrow", "‹", () => moveMonth(-1));
  prev.setAttribute("aria-label", "前の月");
  prev.disabled = monthKey <= VIEW_EARLIEST_MONTH;
  const picker = el("div", "cal-month-picker");
  const { year, month } = parseMonthKey(monthKey);
  const lastYear = Math.max(Number((coverage?.to ?? monthKey).slice(0, 4)), Number(todayText.slice(0, 4)) + 1);
  // 【2026-12-07 v442・ux-review3 U-07】年と月の2つの選択をやめ、「2026年12月」の1つの選択に（狭い画面・WebKit で数字が「1:」と切れない）
  const monthSelect = el("select", "cal-select cal-month");
  monthSelect.setAttribute("aria-label", "年と月を選ぶ");
  for (let value = Number(VIEW_EARLIEST_MONTH.slice(0, 4)); value <= lastYear; value += 1) {
    for (let m = 1; m <= 12; m += 1) {
      const key = `${value}-${String(m).padStart(2, "0")}`;
      if (key < VIEW_EARLIEST_MONTH) continue;
      const option = el("option", null, `${value}年${m}月`);
      option.value = key;
      option.selected = value === year && m === month;
      monthSelect.appendChild(option);
    }
  }
  monthSelect.addEventListener("change", () => setMonth(monthSelect.value));
  picker.append(monthSelect);
  const next = button("cal-nav-arrow", "›", () => moveMonth(1));
  next.setAttribute("aria-label", "次の月");
  // 【v470】カレンダー（月のマス）では、このボタンで「今日」を選んで今日の予定へ進む（名前も「今日」。月間一覧は今までどおり「今月」）
  const back = button("cal-today-button", state.view === "grid" ? "今日" : "今月", () => {
    state.anchor = todayText;
    state.selectedDate = todayText;
    state.pastOpen = false;
    render();
    if (state.view === "grid") scrollIntoViewSafe(elements.container.querySelector(".cal-day"), { block: "nearest" });
  });
  back.disabled = monthKey === todayText.slice(0, 7) && (state.view !== "grid" || state.selectedDate === todayText);
  nav.append(prev, picker, next, back);
  return nav;
}

// ---- 絞り込み：種類とメンバーの2つの選択だけ（チップを常に大量に並べない）。絞り込み中は「すべてに戻す」 ----
function renderFilters() {
  const box = el("div", "cal-filters");
  const kindSelect = el("select", "cal-select cal-kind-select");
  kindSelect.setAttribute("aria-label", "種類で絞り込む");
  kindOptions().forEach((filter) => {
    const option = el("option", null, filter.label);
    option.value = filter.key;
    option.selected = filter.key === state.kind;
    kindSelect.appendChild(option);
  });
  kindSelect.addEventListener("change", () => {
    state.kind = kindSelect.value;
    render({ keepScroll: true });
  });
  const memberSelect = el("select", "cal-select cal-member");
  memberSelect.setAttribute("aria-label", "メンバーで絞り込む");
  const oshi = oshiIds();
  const base = memberOptions();
  const items = [base[0]];
  if (oshi.length) {
    items.push({ value: "oshi", label: "推しメンだけ" }, { value: "oshi-group", label: "推しメン＋グループ全体" });
  }
  items.push(...base.slice(1));
  // 推しメンを登録していないのに「推しメン」が選ばれている（質問AI から開いた等）→ すべてに戻す
  if ((state.member === "oshi" || state.member === "oshi-group") && !oshi.length) state.member = "all";
  items.forEach((item) => {
    const option = el("option", null, item.value === "all" ? "メンバー：すべて" : item.label);
    option.value = item.value;
    option.selected = item.value === state.member;
    memberSelect.appendChild(option);
  });
  memberSelect.addEventListener("change", () => {
    state.member = memberSelect.value;
    render({ keepScroll: true });
  });
  const row = el("div", "cal-filter-row");
  row.append(kindSelect, memberSelect);
  box.appendChild(row);
  // 【2026-12-07 v442 fix-home L3】推しメンが未登録だと「推しメンだけ」が選べない。そのことと登録の入口を小さく出す（押すとメンバー紹介）
  if (!oshi.length && typeof options.onRegisterOshi === "function") {
    box.appendChild(button("cal-oshi-hint", "推しメンを登録すると「推しメンだけ」で絞れます ›", () => options.onRegisterOshi()));
  }
  if (isFilterActive(state)) {
    const active = el("div", "cal-filter-active");
    const parts = [];
    if (state.kind !== "all") parts.push(kindOptionLabel(state.kind));
    if (state.member !== "all") parts.push(items.find((item) => item.value === state.member)?.label ?? "");
    active.appendChild(el("span", "cal-filter-active-text", `絞り込み中：${parts.filter(Boolean).join("・")}`));
    active.appendChild(
      button("cal-filter-reset", "すべての予定に戻す", () => {
        state.kind = "all";
        state.member = "all";
        render({ keepScroll: true });
      })
    );
    if (state.member === "oshi" || state.member === "oshi-group") {
      active.appendChild(el("p", "cal-filter-note", state.member === "oshi" ? "公式の予定に推しメンの名前があるものだけです（グループ全体の出演は入っていません）。" : "推しメンの名前がある予定と、グループ全体（※＝LOVE）の予定です。"));
    }
    box.appendChild(active);
  }
  return box;
}

// ---- 1件の予定（週間・月間一覧の行） ----
function renderTimeColumn(item) {
  const col = el("div", "cal-item-time");
  const { time } = item;
  if (time.undecided) {
    col.appendChild(el("span", "cal-item-time-undecided", item.kind === "birthday" || item.kind === "anniversary" || item.kind === "release" || item.kind === "media" ? "終日" : "時間未定"));
    return col;
  }
  col.appendChild(el("b", "cal-item-start", time.start));
  if (time.end) col.appendChild(el("span", "cal-item-end", `〜${time.end}`));
  else col.appendChild(el("span", "cal-item-end", "〜"));
  return col;
}

function renderMemberChips(event) {
  const chips = memberChips(event);
  if (!chips.length) return null;
  const box = el("span", "cal-mchips");
  chips.slice(0, MAX_MEMBER_CHIPS).forEach((chip) => {
    const node = el("span", chip.group ? "cal-mchip is-group" : "cal-mchip");
    const dot = el("span", "cal-mchip-dot");
    dot.setAttribute("aria-hidden", "true");
    if (chip.color) dot.style.background = chip.color;
    node.append(dot, el("span", null, chip.name));
    box.appendChild(node);
  });
  if (chips.length > MAX_MEMBER_CHIPS) box.appendChild(el("span", "cal-mchip is-more", `ほか${chips.length - MAX_MEMBER_CHIPS}人`));
  return box;
}

function itemKey(item) {
  return `${item.event.id}|${item.date}`;
}

function renderAgendaItem(item) {
  const event = item.event;
  const key = itemKey(item);
  const open = state.expanded.has(key);
  const wrap = el("article", "cal-item");
  wrap.dataset.kind = item.kind;
  if (item.phase) wrap.dataset.phase = item.phase;
  if (event.status && event.status !== "scheduled") wrap.dataset.status = event.status;
  const head = button("cal-item-main", null, () => {
    if (state.expanded.has(key)) state.expanded.delete(key);
    else state.expanded.add(key);
    render({ keepScroll: true });
  });
  head.setAttribute("aria-expanded", String(open));
  head.appendChild(renderTimeColumn(item));
  const body = el("div", "cal-item-body");
  const tags = el("div", "cal-item-tags");
  const kind = el("span", "cal-kind", kindLabel(item.kind));
  kind.dataset.kind = item.kind;
  tags.appendChild(kind);
  const phase = phaseLabel(item.phase, item.kind);
  if (phase) tags.appendChild(el("span", `cal-phase is-${item.phase}`, phase));
  eventBadges(event, today())
    .filter((badge) => badge.key !== "done")
    .forEach((badge) => tags.appendChild(el("span", `cal-badge is-${badge.key}`, badge.label)));
  body.appendChild(tags);
  const titleNode = el("p", "cal-item-title", event.title);
  if (favorites().has(favoriteKeyOf(event.id, item.date))) {
    const star = el("span", "cal-item-fav", "★");
    star.setAttribute("aria-label", "気になる予定");
    titleNode.prepend(star);
  }
  body.appendChild(titleNode);
  const meta = el("p", "cal-item-meta");
  if (item.time.lateNight) meta.appendChild(el("span", "cal-item-late", item.time.lateNight));
  if (event.detail?.station) meta.appendChild(el("span", "cal-item-station", event.detail.station));
  else if (event.detail?.venue) meta.appendChild(el("span", "cal-item-station", event.detail.venue));
  const chips = renderMemberChips(event);
  if (chips) meta.appendChild(chips);
  if (meta.childNodes.length) body.appendChild(meta);
  head.appendChild(body);
  head.appendChild(el("span", "cal-item-chevron", open ? "−" : "＋"));
  head.lastChild.setAttribute("aria-hidden", "true");
  wrap.appendChild(head);
  if (open) wrap.appendChild(renderEventCard(event, item.date, { compact: true }));
  return wrap;
}

function renderAgenda(view, { includeEmpty }) {
  const todayText = today();
  const { from, to } = state.view === "week" ? weekRange(state.anchor) : monthRangeOf(state.anchor);
  let days = buildAgenda(view.events, { from, to, filter: currentFilter(), today: todayText, now: nowProvider(), includeEmpty });
  const section = el("section", `cal-agenda cal-agenda--${state.view}`);
  section.setAttribute("aria-label", state.view === "week" ? "週間の予定" : "月間の予定一覧");
  const count = agendaCount(days);
  const missingMonths = [...new Set([from.slice(0, 7), to.slice(0, 7)])].filter((key) => !isMonthCovered(view.months, key));
  section.appendChild(el("p", "cal-agenda-count", `${count}件${isFilterActive(state) ? "（絞り込み中）" : ""}`));
  if (missingMonths.length) section.appendChild(el("p", "cal-empty", `${missingMonths.map(formatMonthJa).join("・")}の公式情報は、まだ収録できていません（予定が無かったという意味ではありません）。`));
  // 【2026-12-08 v444 data-safety】古いデータ（更新が止まった・土台に戻った）で、この期間がその日より後にかかるとき：0件を「予定なし」と読ませない
  const asOf = asOfDateOf(view);
  if (asOf && to > asOf) section.appendChild(el("p", "cal-empty cal-asof-note", `${formatDateJa(asOf)}より後に発表された予定は、ここに入っていないことがあります（予定が無いという意味ではありません）。`));
  // 月間一覧：今日がこの月にあるのに予定が無い日なら、今日の印の行を入れる。
  // 【v470】週間でも、絞り込み中（予定のある日だけ並べる）に今日の行が消えないように入れる（「今日は、この条件に合う予定はありません」を出す）
  if (state.kind !== FAVORITE_KIND || days.length) days = withTodayDay(days, { today: todayText, from, to });
  // 【v444 data-safety】気になる予定（☆）を見ているとき：日程が変わった☆・公式の予定表に見当たらない☆を、消さずに一言で知らせる
  if (state.kind === FAVORITE_KIND) {
    const { moved, missing } = resolvedFavorites();
    if (moved.length) section.appendChild(el("p", "cal-empty cal-fav-note", `日程が変わった気になる予定：${moved.slice(0, 3).map((item) => `${item.t}（${shortDateJa(item.from)}→${shortDateJa(item.to)}）`).join("、")}${moved.length > 3 ? ` ほか${moved.length - 3}件` : ""}`));
    if (missing.length) section.appendChild(el("p", "cal-empty cal-fav-note", `公式の予定表に見当たらない気になる予定：${missing.slice(0, 3).map((item) => `${item.t || "（題名なし）"}（${shortDateJa(item.d)}）`).join("、")}${missing.length > 3 ? ` ほか${missing.length - 3}件` : ""}。消えたとは限りません。公式サイトで確かめてください。`));
  }
  if (!days.length) {
    section.appendChild(el("p", "cal-empty", state.kind === FAVORITE_KIND && !loadCalendarFavorites().length ? "気になる予定はまだありません。予定を押して開き、［☆ 気になる］を押すと、ここに集まります。" : isFilterActive(state) ? "この条件に合う予定は、収録されている公式の予定にはありません。" : "この期間に収録されている公式の予定はありません。"));
  }
  // 【2026-12-07 v442 fix-home M5】この期間が0件なら、その後で一番近い予定へ1回で行ける案内（同じ絞り込みのまま）
  if (count === 0) {
    const next = nextAgendaItemAfter(view.events, { after: to, filter: currentFilter(), today: todayText, now: nowProvider() });
    if (next) {
      const jump = button("cal-next-jump", null, () => {
        state.anchor = next.date;
        state.selectedDate = next.date;
        state.expanded.clear();
        render();
        const target = elements.container.querySelector(`.cal-agenda-day[data-date="${next.date}"]`);
        if (target && typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "start" });
      });
      jump.appendChild(el("span", "cal-next-jump-tag", "次の予定"));
      jump.appendChild(el("span", "cal-next-jump-date", shortDateJa(next.date)));
      jump.appendChild(el("span", "cal-next-jump-title", next.event.title));
      jump.appendChild(el("span", "cal-next-jump-chevron", "›"));
      jump.lastChild.setAttribute("aria-hidden", "true");
      jump.setAttribute("aria-label", `次の予定：${shortDateJa(next.date)} ${next.event.title}。その${state.view === "week" ? "週" : "月"}を開く`);
      section.appendChild(jump);
    }
  }
  // 【v470・本人の依頼 1・2（案A）】今日を含む期間（今週・今月）では、今日より前の日を1行に折りたたむ（押すと開く）。
  // 今日の行と、これからの日はいつも通り。過去の週・未来の週・ほかの月は全部出す。元の予定は消さない（画像で保存は全部）
  const split = splitPastDays(days, { today: todayText, from, to });
  if (split.fold) {
    section.appendChild(renderPastToggle(split));
    if (state.pastOpen) split.pastDays.forEach((day) => section.appendChild(renderAgendaDay(day, view)));
  }
  split.shownDays.forEach((day) => section.appendChild(renderAgendaDay(day, view)));
  // 【v470】週の終わりに「次の週へ」の入口（日曜は「明日以降の予定を見る」）。前の週・次の週・今週のボタンはそのまま
  if (state.view === "week") section.appendChild(renderNextWeekJump(view));
  return section;
}

// 【v470】折りたたんだ「今日より前の日」の1行（押すと開く・もう一度押すと閉じる）。今日の何の日？（過去の同じ日の出来事）とは別のもの
function renderPastToggle(split) {
  const toggle = button("cal-past-toggle", null, () => {
    state.pastOpen = !state.pastOpen;
    render({ keepScroll: true });
  });
  toggle.setAttribute("aria-expanded", String(state.pastOpen));
  toggle.appendChild(el("span", "cal-past-toggle-text", state.pastOpen ? `${split.label.replace(/（\d+件）$/, "")}を閉じる` : split.label));
  const mark = el("span", "cal-past-toggle-mark", state.pastOpen ? "▲" : "▼");
  mark.setAttribute("aria-hidden", "true");
  toggle.appendChild(mark);
  return toggle;
}

// 【v470】週の終わりの「次の週へ」。押すと次の週の月曜から（画面は週の見出しの所へ戻す）
function renderNextWeekJump(view) {
  const jump = nextWeekJump(view.events, { anchor: state.anchor, today: today(), filter: currentFilter(), now: nowProvider() });
  const node = button("cal-week-next", null, () => {
    const todayText = today();
    state.anchor = todayText >= jump.from && todayText <= jump.to ? todayText : jump.from;
    state.selectedDate = state.anchor;
    state.pastOpen = false;
    state.expanded.clear();
    render();
    scrollIntoViewSafe(elements.container.querySelector(".cal-nav"), { block: "start" });
  });
  node.setAttribute("aria-label", jump.ariaLabel);
  const text = el("span", "cal-week-next-text");
  text.append(el("b", "cal-week-next-title", jump.title), el("span", "cal-week-next-sub", jump.sub));
  const chevron = el("span", "cal-week-next-chevron", "›");
  chevron.setAttribute("aria-hidden", "true");
  node.append(text, chevron);
  return node;
}

function scrollIntoViewSafe(node, opts) {
  if (node && typeof node.scrollIntoView === "function") node.scrollIntoView(opts);
}

// 1日ぶんの箱（週間・月間一覧）
function renderAgendaDay(day, view) {
  const block = el("section", "cal-agenda-day");
  block.dataset.date = day.date;
  if (day.isToday) block.classList.add("is-today");
  if (day.isPast) block.classList.add("is-past");
  const covered = isMonthCovered(view.months, day.date.slice(0, 7));
  if (!day.items.length && !(day.isToday && covered)) block.classList.add("is-empty"); // 今日の空の日は「今日の予定はありません」の1行があるので、小さな空の行にしない
  const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
  if (weekday === 6) block.classList.add("is-sat");
  if (weekday === 0) block.classList.add("is-sun");
  const head = el("h3", "cal-agenda-date");
  head.appendChild(el("span", "cal-agenda-date-text", shortDateJa(day.date)));
  if (day.isToday) head.appendChild(el("span", "cal-today-tag", "今日"));
  // 【v470】今日に予定が無いときは、小さな「予定なし」ではなく「今日の予定はありません」の1行（収録できていない月は今までどおり「未収録」）
  if (!day.items.length && !(day.isToday && covered)) head.appendChild(el("span", "cal-agenda-none", covered ? "予定なし" : "未収録"));
  block.appendChild(head);
  if (!day.items.length && day.isToday && covered) block.appendChild(el("p", "cal-today-empty", todayEmptyText({ filtered: isFilterActive(state) || state.kind === FAVORITE_KIND })));
  day.items.forEach((item) => block.appendChild(renderAgendaItem(item)));
  return block;
}

// ---- 月のカレンダー（今までの形） ----
function eventsOn(events, date) {
  const filter = currentFilter();
  return (indexEventsByDate(events).get(date) ?? []).filter((event) => matchesViewFilter(event, filter) && (!filter.favoriteKeys || filter.favoriteKeys.has(favoriteKeyOf(event.id, date))));
}

function renderGrid(view) {
  const grid = el("div", "cal-grid");
  const head = el("div", "cal-week cal-week-head");
  WEEK_HEAD.forEach((label, index) => head.appendChild(el("div", `cal-head-cell${index === 5 ? " is-sat" : index === 6 ? " is-sun" : ""}`, label)));
  grid.appendChild(head);
  const todayText = today();
  for (const week of buildMonthGrid(state.anchor.slice(0, 7))) {
    const row = el("div", "cal-week");
    week.forEach((cell, index) => {
      if (!cell.date) {
        row.appendChild(el("div", "cal-cell is-blank"));
        return;
      }
      const events = eventsOn(view.events, cell.date);
      const node = el("button", "cal-cell");
      node.type = "button";
      node.dataset.date = cell.date;
      if (index === 5) node.classList.add("is-sat");
      if (index === 6) node.classList.add("is-sun");
      if (cell.date === todayText) node.classList.add("is-today");
      if (cell.date < todayText) node.classList.add("is-past");
      if (events.length) node.classList.add("has-events");
      node.setAttribute("aria-pressed", String(cell.date === state.selectedDate));
      node.setAttribute("aria-label", `${formatDateJa(cell.date)}${cell.date === todayText ? "（今日）" : ""} 予定${events.length}件`);
      node.appendChild(el("span", "cal-day-number", String(cell.day)));
      if (events.length) {
        const dots = el("span", "cal-dots");
        dots.setAttribute("aria-hidden", "true");
        events.slice(0, MAX_DOTS).forEach((event) => {
          const dot = el("span", "cal-dot");
          dot.dataset.cat = event.category;
          dots.appendChild(dot);
        });
        if (events.length > MAX_DOTS) dots.appendChild(el("span", "cal-more", `+${events.length - MAX_DOTS}`));
        node.appendChild(dots);
        const count = el("span", "cal-count", `${events.length}件`);
        count.setAttribute("aria-hidden", "true");
        node.appendChild(count);
      }
      node.addEventListener("click", () => {
        state.selectedDate = cell.date;
        state.anchor = cell.date;
        render({ keepScroll: true });
        elements.container.querySelector(".cal-day")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      row.appendChild(node);
    });
    grid.appendChild(row);
  }
  return grid;
}

// ---- 予定の詳しい中身（カレンダーの日の一覧・週間の行を開いたとき） ----
function renderEventCard(event, date, { compact = false } = {}) {
  const card = el("article", compact ? "cal-event cal-event--inline" : "cal-event");
  card.dataset.cat = event.category;
  if (!compact) {
    const head = el("div", "cal-event-head");
    const kindKey = displayKindOf(event);
    const kind = el("span", "cal-kind", kindLabel(kindKey));
    kind.dataset.kind = kindKey;
    head.appendChild(kind);
    eventBadges(event, today()).forEach((badge) => head.appendChild(el("span", `cal-badge is-${badge.key}`, badge.label)));
    card.appendChild(head);
    card.appendChild(el("p", "cal-event-title", event.title));
  }
  const rows = [];
  const time = describeTime(event, date);
  if (time) rows.push(["時間", time]);
  else if (!compact) rows.push(["時間", "公式の予定に時刻の記載なし"]);
  if (event.detail?.station) rows.push(["放送・配信", event.detail.station]);
  if (event.detail?.venue) rows.push(["会場", event.detail.venue]);
  if (event.detail?.performers) rows.push(["出演", event.detail.performers]);
  else {
    const members = describeMembers(event);
    rows.push(["出演", members ?? "公式の予定に出演者の記載なし"]);
  }
  if (event.dates.length > 1) rows.push(["日程", event.dates.map((d) => formatDateJa(d)).join("・")]);
  if (rows.length) {
    const list = el("dl", "cal-event-info");
    rows.forEach(([label, value]) => list.append(el("dt", null, label), el("dd", null, value)));
    card.appendChild(list);
  }
  if (event.missing) card.appendChild(el("p", "cal-event-note", "公式の予定表から見えなくなりました（中止とは限りません）。公式サイトで確かめてください。"));
  if (event.pendingReason) card.appendChild(el("p", "cal-event-note", "公式の表示に食い違いがあるため、確認待ちです。日付は公式サイトで確かめてください。"));
  if (event.history?.some((entry) => entry.field === "dates" || entry.field === "time")) card.appendChild(el("p", "cal-event-note", "公式の予定表で日時が変わりました。最新の日時は公式サイトで確かめてください。"));
  if (event.note) card.appendChild(el("p", "cal-event-note cal-event-note--soft", event.note));
  const links = el("div", "cal-event-links");
  if (event.url) {
    const official = el("a", "cal-link-official", event.linkLabel ?? "公式サイトで見る");
    official.href = event.url;
    official.target = "_blank";
    official.rel = "noopener noreferrer";
    links.appendChild(official);
  }
  eventAppLinks(event).forEach((link) => links.appendChild(button("cal-link-app", link.label, () => options.onOpenTarget?.(link.target))));
  if (links.childNodes.length) card.appendChild(links);
  card.appendChild(renderEventActions(event, date));
  return card;
}

// 【v443 home-cal】予定を開いたときだけ出す2つ：［☆ 気になる］（端末に覚える）／［スマホのカレンダーに追加］（.ics を作る）。
// 一覧の行には出さない（一覧を複雑にしない）。中止・延期の予定は追加のボタンを出さず、理由を1行で。過ぎた予定（きのうより前）も出さない
function renderEventActions(event, date) {
  const box = el("div", "cal-event-actions");
  const key = favoriteKeyOf(event.id, date);
  const on = favorites().has(key);
  const status = el("p", "cal-event-action-status");
  status.setAttribute("aria-live", "polite");
  const fav = button(`cal-fav-button${on ? " is-on" : ""}`, on ? "★ 気になる（登録済み）" : "☆ 気になる", () => {
    const result = toggleCalendarFavorite(event, date, { now: nowProvider(), today: today() });
    if (!result.ok) {
      status.textContent = "この端末に保存できませんでした（容量・プライベートブラウズなど）。";
      return;
    }
    render({ keepScroll: true });
  });
  fav.setAttribute("aria-pressed", String(on));
  box.appendChild(fav);
  if (event.status === "cancelled" || event.status === "postponed") {
    box.appendChild(el("p", "cal-event-action-note", event.status === "cancelled" ? "中止の予定は、スマホのカレンダーに追加できません。" : "延期の予定は、新しい日時が決まってから追加してください。"));
  } else if (date >= addDays(today(), -1)) {
    box.appendChild(button("cal-ics-button", "スマホのカレンダーに追加", () => addToPhoneCalendar([{ event, date }], status)));
  }
  box.appendChild(status);
  return box;
}

// .ics を作って端末に渡す（押したときだけ部品を読む。通信しない）
async function addToPhoneCalendar(items, status) {
  try {
    const module = await import("./calendarIcs.js");
    const built = module.buildIcsCalendar(items, { now: nowProvider() });
    if (!built.added) {
      status.textContent = module.icsSkipText(built.skipped) || "追加できる予定がありません。";
      return;
    }
    const result = module.deliverIcsFile(built.text, module.icsFileName(items));
    status.textContent = module.icsResultText(result, { added: built.added, skippedText: module.icsSkipText(built.skipped) });
  } catch (error) {
    console.error(error);
    status.textContent = "ファイルを作れませんでした。もう一度試してください。";
  }
}

let favoritesCache = null;
let favoritesResolved = null;
// 【v444 data-safety】☆は今の公式の予定に合わせて読む（日程が変わった予定は新しい日付で★。js/calendarFavorites.js の resolveCalendarFavorites）
function resolvedFavorites() {
  if (!favoritesResolved) favoritesResolved = resolveCalendarFavorites(withGeneratedEvents(getCalendarSnapshot().events ?? [], today()), { today: today() });
  return favoritesResolved;
}
function favorites() {
  if (!favoritesCache) favoritesCache = resolvedFavorites().keys;
  return favoritesCache;
}

function renderDay(view) {
  const section = el("section", "cal-day");
  section.setAttribute("aria-live", "polite");
  const date = state.selectedDate;
  const monthKey = state.anchor.slice(0, 7);
  if (!date || !date.startsWith(monthKey)) {
    section.appendChild(el("p", "cal-empty", "日付を押すと、その日の予定が出ます。"));
    return section;
  }
  const heading = el("h3", "cal-day-title", formatDateJa(date, { withYear: true }));
  if (date === today()) heading.appendChild(el("span", "cal-today-tag", "今日"));
  section.appendChild(heading);
  // 【v470】今日の分は上の「何の日？」のカードにあるので、ほかの日を選んだときだけ小さな入口を出す
  const otdLink = date === today() && otdCardShown() ? null : renderOnThisDayLink(date);
  if (otdLink) section.appendChild(otdLink);
  const events = eventsOn(view.events, date);
  if (!isMonthCovered(view.months, monthKey)) {
    section.appendChild(el("p", "cal-empty", "この期間の公式情報は、まだ収録できていません（予定が無かったという意味ではありません）。"));
    events.forEach((event) => section.appendChild(renderEventCard(event, date)));
  } else if (!events.length) {
    section.appendChild(el("p", "cal-empty", isFilterActive(state) ? "この条件に合う予定は、収録されている公式の予定にはありません。" : "収録されている公式の予定はありません。"));
  } else {
    section.appendChild(el("p", "cal-day-count", `${events.length}件`));
    events.forEach((event) => section.appendChild(renderEventCard(event, date)));
  }
  return section;
}

// ---- 画像で保存（押したときだけ部品を読み込む。js/calendarImage.js） ----
function renderTools(view) {
  const box = el("div", "cal-tools");
  if (state.view === "grid") return box;
  // 【v443 home-cal】この期間に（絞り込みに合う）予定が無いときは、画像の保存を出さない（中身の無い画像を作らない。操作の確認で見つけた）
  const range = state.view === "week" ? weekRange(state.anchor) : monthRangeOf(state.anchor);
  const hasItems = agendaCount(buildAgenda(view.events, { ...range, filter: currentFilter(), today: today(), now: nowProvider(), includeEmpty: false })) > 0;
  const save = button("cal-save-image", state.view === "week" ? "この週の予定を画像で保存" : "この月の予定を画像で保存", async () => {
    save.disabled = true;
    try {
      const module = await import("./calendarImage.js");
      const { from, to, days } = imageAgendaOf(view);
      const memberItem = state.member === "all" ? null : state.member;
      await module.openCalendarImagePreview({
        days,
        from,
        to,
        view: state.view,
        today: today(),
        filterLabel: describeFilterForImage(memberItem),
        fetchedAt: view.fetchedAt,
        stale: view.state === CALENDAR_STATE.STALE,
      });
    } catch (error) {
      console.error(error);
      save.textContent = "画像を作れませんでした";
    } finally {
      save.disabled = false;
    }
  });
  if (hasItems) box.appendChild(save);
  // 【v443 home-cal】☆を付けた予定（今日から後）だけを、まとめてスマホのカレンダーに。☆が無いときは出さない
  const upcoming = upcomingFavoriteItems(view.events, { today: today() }).items.filter((item) => item.event.status !== "cancelled" && item.event.status !== "postponed");
  if (upcoming.length) {
    const status = el("p", "cal-event-action-status");
    status.setAttribute("aria-live", "polite");
    box.appendChild(button("cal-ics-batch", `★ 気になる予定（${upcoming.length}件）をスマホのカレンダーに追加`, () => addToPhoneCalendar(upcoming, status)));
    box.appendChild(status);
  }
  return box;
}

// 画像に描く予定：週・月の全部の日（画面で今日より前を折りたたんでいても、画像はいつも通り全部。【v470】本人の依頼 5）
function imageAgendaOf(view) {
  const { from, to } = state.view === "week" ? weekRange(state.anchor) : monthRangeOf(state.anchor);
  const days = buildAgenda(view.events, { from, to, filter: currentFilter(), today: today(), now: nowProvider(), includeEmpty: false });
  return { from, to, days };
}

function describeFilterForImage(member) {
  const parts = [];
  if (state.kind === FAVORITE_KIND) parts.push("気になる予定");
  else if (state.kind !== "all") parts.push(kindOptionLabel(state.kind));
  // 【v443 home-cal】推しメンの週間予定の画像：誰の予定かを名前で（3人まで）
  const names = oshiIds().map((id) => memberOptions().find((item) => item.value === id)?.label).filter(Boolean);
  const nameText = names.length ? `（${names.slice(0, 3).join("・")}${names.length > 3 ? ` ほか${names.length - 3}人` : ""}）` : "";
  if (member === "oshi") parts.push(`推しメン${nameText}`);
  else if (member === "oshi-group") parts.push(`推しメン${nameText}＋グループ全体`);
  else if (member === "group") parts.push("グループ全体");
  else if (member) parts.push(memberOptions().find((item) => item.value === member)?.label ?? "");
  return parts.filter(Boolean).join("・");
}

// 【v461 otd10・本人の依頼 6】「今日はイコラブの何の日？」の小さな入口（過去の同じ日の出来事。js/onThisDayHome.js のシートを開く）。
// カレンダー（月の表）で日を選んでいるときはその日、週間・月間一覧では下の出典の上に今日の分。
// ホームの1行は出来事のある日だけ出るので、出来事の無い日でも、ここから別の日を調べられる。options.openOnThisDay が無ければ出さない
function renderOnThisDayLink(date) {
  if (typeof options.openOnThisDay !== "function") return null;
  const isToday = date === today();
  const [, month, day] = date.split("-").map(Number);
  const link = button("cal-otd-link", isToday ? "今日はイコラブの何の日？ ›" : `${month}月${day}日はイコラブの何の日？ ›`, () => options.openOnThisDay(date));
  link.dataset.date = date;
  return link;
}

// ---- 【v470・本人の依頼 3・4】上の「今日はイコラブの何の日？」の小さなカード ----
// 過去の同じ日の出来事があれば1件だけ（「N年前の今日」＋題＋日付）と［過去の出来事をすべて見る ›］。無い日も、シートを開ける小さな入口として残す
// （「この日の出来事は、まだアプリにありません」と書き、「何も無かった」とは言わない。記念日を作らない）。カード全体が1つのボタン（押すとシート）。
// 出来事のデータ（js/onThisDayData.js）は import() で読む（ホームの何の日？が先に読んでいれば、すぐ入る。読めるまでは「開く」の形で、読めたら中身だけ入れ替える）。
// MV の公開日の出来事のときだけ小さなサムネイル。YouTube の機能に同意した端末だけ画像を読む（同意の前は画像の要素を作らない＝YouTube へ通信しない）。
let otdCache = { iso: null, result: null, consent: false, loaded: false };
let otdLoading = null;

function otdCardShown() {
  return typeof options.openOnThisDay === "function";
}

function loadOtdData() {
  const nowDate = nowProvider();
  const parts = jstDateParts(nowDate);
  if (otdCache.loaded && otdCache.iso === parts.iso) return Promise.resolve(otdCache);
  if (otdLoading?.iso === parts.iso) return otdLoading.promise;
  const loader = options.loadOnThisDayData ?? (() => import("./onThisDayData.js"));
  const consentReader = options.hasYoutubeConsent ?? (async () => (await import("./youtubeConsent.js")).hasYoutubeConsent());
  const promise = Promise.all([
    Promise.resolve().then(loader).catch(() => null),
    Promise.resolve().then(consentReader).catch(() => false),
  ]).then(([module, consent]) => {
    let result = null;
    try {
      result = module ? module.eventsOnDay(parts.month, parts.day, { year: parts.year, now: nowDate }) : null;
    } catch (error) {
      console.error(error);
    }
    otdCache = { iso: parts.iso, result, consent: Boolean(consent), loaded: Boolean(module) };
    otdLoading = null;
    return otdCache;
  });
  otdLoading = { iso: parts.iso, promise };
  return promise;
}

// カードの中身：上の段「今日はイコラブの何の日？ … すべて見る ›」、下の段「N年前の今日（日付）題・ほかN件」（2行まで）。
function fillOtdCard(card, model, consent) {
  card.dataset.mode = model.mode;
  card.setAttribute("aria-label", model.ariaLabel);
  const head = el("span", "cal-otd-card-head");
  head.append(el("b", "cal-otd-card-label", "今日はイコラブの何の日？"), el("span", "cal-otd-card-action", model.action));
  const body = el("span", "cal-otd-card-body");
  if (model.videoId) {
    const thumb = el("span", "cal-otd-card-thumb");
    thumb.setAttribute("aria-hidden", "true");
    if (consent) {
      const img = el("img", "cal-otd-card-img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => img.remove());
      img.src = typeof options.thumbnailUrl === "function" ? options.thumbnailUrl(model.videoId) : `https://i.ytimg.com/vi/${model.videoId}/mqdefault.jpg`;
      thumb.appendChild(img);
    } else {
      thumb.appendChild(el("span", "cal-otd-card-thumb-tag", "MV")); // 同意の前：画像を読まず「MV」の札だけ
    }
    body.appendChild(thumb);
  }
  const text = el("span", "cal-otd-card-text");
  if (model.when) text.appendChild(el("span", "cal-otd-card-when", model.year ? `${model.when}（${model.year}年）` : model.when));
  text.appendChild(el("span", "cal-otd-card-title", model.title));
  if (model.more) text.appendChild(el("span", "cal-otd-card-more", `・${model.more}`));
  body.appendChild(text);
  card.replaceChildren(head, body);
}

function renderOtdCard() {
  if (!otdCardShown()) return null;
  const parts = jstDateParts(nowProvider());
  const card = button("cal-otd-card", null, () => options.openOnThisDay(parts.iso));
  card.dataset.date = parts.iso;
  const modelOf = (cache) => otdCardModel(cache.loaded && cache.iso === parts.iso ? cache.result : null, { month: parts.month, day: parts.day, todayTitleOf, pickTodayEvent });
  fillOtdCard(card, modelOf(otdCache), otdCache.consent);
  if (!(otdCache.loaded && otdCache.iso === parts.iso)) {
    loadOtdData().then((cache) => {
      if (card.isConnected === false) return; // 描き直された後の古いカードには入れない
      fillOtdCard(card, modelOf(cache), cache.consent);
    });
  }
  return card;
}

function renderFooter() {
  const footer = el("div", "cal-footer");
  // 【v470】「今日はイコラブの何の日？」の入口は、上のカードへ移した（一番下まで送らないと見つからず、気づかない人がいたため。本人の依頼 3）
  footer.appendChild(el("p", null, "出典：＝LOVE 公式サイトの SCHEDULE（日付・種類・タイトル・時間・出演だけを、毎日自動で取得）。時刻・出演は変わることがあります。詳しい内容は公式サイトで見てください。メンバーの誕生日・＝LOVE の記念日は、アプリのメンバー情報と年表から出しています。"));
  const link = el("a", "cal-link-official", "公式サイトの SCHEDULE を開く");
  link.href = OFFICIAL_SCHEDULE_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  footer.appendChild(link);
  return footer;
}

export function renderCalendar({ keepScroll = false } = {}) {
  if (!elements?.container) return;
  const snapshot = getCalendarSnapshot();
  if (!state.anchor) state.anchor = today();
  if (!VIEW_KEYS.has(state.view)) state.view = "week";
  const scrollY = keepScroll ? window.scrollY : null;
  favoritesCache = null; // ☆の状態は描くたびに読み直す（ほかのタブで変わっていてもよいように）
  favoritesResolved = null;
  const container = elements.container;
  container.textContent = "";
  container.dataset.view = state.view;
  container.appendChild(renderStatus(snapshot));
  const otdCard = renderOtdCard();
  if (otdCard && OTD_CARD_PLACE === "top") container.appendChild(otdCard);
  container.appendChild(renderViewSwitch());
  container.appendChild(renderPeriodNav(coverageOf(snapshot.months)));
  container.appendChild(renderFilters());
  if (otdCard && OTD_CARD_PLACE !== "top") container.appendChild(otdCard);
  const usable = snapshot.state === CALENDAR_STATE.READY || snapshot.state === CALENDAR_STATE.STALE;
  // 【2026-11-26】メンバーの誕生日・＝LOVE の記念日（アプリのデータから）も出す
  const view = usable ? { ...snapshot, events: withGeneratedEvents(snapshot.events, today()) } : { ...snapshot, events: [], months: {} };
  if (state.view === "grid") {
    container.appendChild(renderGrid(view));
    if (usable && !isMonthCovered(snapshot.months, state.anchor.slice(0, 7))) container.appendChild(el("p", "cal-coverage-note", "この月の公式情報は、まだ収録できていません。"));
    if (usable) container.appendChild(renderDay(view));
  } else if (usable) {
    container.appendChild(renderAgenda(view, { includeEmpty: state.view === "week" && !isFilterActive(state) }) /* 絞り込み中は「予定なし」の日を並べない（第三者の模擬評価） */);
    container.appendChild(renderTools(view));
  }
  container.appendChild(renderFooter());
  if (scrollY !== null) window.scrollTo(0, scrollY);
}
const render = renderCalendar;

function setView(view) {
  if (!VIEW_KEYS.has(view) || view === state.view) return;
  state.view = view;
  state.pastOpen = false; // 【v470】見え方を変えたら、今日がすぐ見える形から
  // カレンダーへ：選んだ日を基準の日に（週間・月間で見ていた期間の中）
  if (view === "grid" && (!state.selectedDate || !state.selectedDate.startsWith(state.anchor.slice(0, 7)))) state.selectedDate = state.anchor;
  render({ keepScroll: true });
}

function setMonth(key) {
  const todayText = today();
  state.anchor = key === todayText.slice(0, 7) ? todayText : `${key}-01`;
  state.selectedDate = state.anchor;
  state.pastOpen = false;
  render({ keepScroll: true });
}

function moveMonth(delta) {
  const key = addMonths(state.anchor.slice(0, 7), delta);
  if (key < VIEW_EARLIEST_MONTH) return;
  state.anchor = shiftMonth(state.anchor, delta, today());
  state.selectedDate = state.anchor;
  state.pastOpen = false;
  render({ keepScroll: true });
}

function moveWeek(delta) {
  const next = shiftWeek(state.anchor, delta);
  if (next.slice(0, 7) < VIEW_EARLIEST_MONTH) return;
  const todayText = today();
  const { from, to } = weekRange(next);
  state.anchor = todayText >= from && todayText <= to ? todayText : next;
  state.selectedDate = state.anchor;
  state.pastOpen = false; // 【v470】今週に戻ってきたときも、今日より前は折りたたんだ形から
  state.expanded.clear();
  render({ keepScroll: true });
}

// 開く。options：{ date（その日を含む期間）, view（"week" | "list" | "grid"。無ければ週間）, memberId, category（前の版の分類）, kind, returnScreen }
// 絞り込みは、指定があればそれに。無ければ前のまま（画面を行き来しても絞り込みが勝手に戻らないように）。ホームの入口は view: "week" を渡す
export function openCalendar({ date = null, view = null, memberId = null, category = null, kind = null, member = null, returnScreen = null } = {}) {
  const target = date ?? today();
  state.anchor = target;
  state.selectedDate = target;
  state.view = VIEW_KEYS.has(view) ? view : date && !view ? "grid" : "week";
  state.expanded.clear();
  state.pastOpen = false;
  if (member) state.member = member;
  else if (memberId) state.member = memberId;
  if (kind) state.kind = kind;
  else if (category) state.kind = LEGACY_CATEGORY_TO_KIND[category] ?? "all";
  render();
  options.onShow?.({ returnScreen });
  loadCalendarData();
  scrollToTodayIfNeeded();
}

// 週間で今日の行が画面の下に隠れているとき、少しだけ動かして今日の行を見せる。
// 【2026-12-07 v442 fix-home M1】操作の部分（見え方の切り替え・週の見出しと ‹ ›・絞り込み）は画面の外に出さない。
// - 今日の行がすでに見えていれば動かさない（SE・横向きで、月曜の今日なのに操作が上に消えていた）
// - 動かすのは「今日の行の下端が画面の下に来る」だけの量。見え方の切り替えが上の［戻る］に隠れるほどなら動かさない
//   （上の取得日時・黄色の注意だけが上に流れる）
export const TODAY_ROW_MIN = 56; // 今日の見出しの行（日付・今日の印）の高さの目安
export const FLOATING_BACK = 72; // 上に浮かぶ［戻る］の高さ（css/calendar.css の scroll-margin-top と同じ）
export function todayScrollDelta({ todayTop, viewportHeight, controlsTop }) {
  if (!Number.isFinite(todayTop) || !Number.isFinite(viewportHeight)) return 0;
  const needed = Math.ceil(todayTop + TODAY_ROW_MIN + 8 - viewportHeight);
  if (needed <= 0) return 0;
  const room = Number.isFinite(controlsTop) ? Math.floor(controlsTop - FLOATING_BACK) : 0;
  return needed <= room ? needed : 0;
}

function scrollToTodayIfNeeded() {
  if (state.view !== "week") return;
  const node = elements?.container?.querySelector(".cal-agenda-day.is-today");
  if (!node || typeof node.getBoundingClientRect !== "function") return;
  const controls = elements.container.querySelector(".cal-views");
  const delta = todayScrollDelta({
    todayTop: node.getBoundingClientRect().top,
    viewportHeight: window.innerHeight || 800,
    controlsTop: controls?.getBoundingClientRect?.().top,
  });
  if (delta > 0) window.scrollTo(0, (window.scrollY || 0) + delta);
}

export function initCalendarScreen(screenElements, screenOptions = {}) {
  elements = screenElements;
  options = screenOptions;
  nowProvider = screenOptions.now ?? (() => new Date());
  unsubscribe?.();
  unsubscribeFavorites?.();
  unsubscribeFavorites = onCalendarFavoritesChange(() => {
    favoritesCache = null;
    favoritesResolved = null;
  });
  unsubscribe = onCalendarDataChange(() => {
    const first = !elements?.container?.querySelector(".cal-agenda, .cal-grid");
    render({ keepScroll: true });
    if (first) scrollToTodayIfNeeded();
  });
}

// 【v471 back・本人の依頼 §8 A・§9】「戻る」で元の見え方へ戻すための写し（main.js の控え役 "calendar"。js/backVisitStack.js）。
// 見え方・見ていた週や月・選んだ日・種類とメンバーの絞り込み・過去の予定の開閉・開いていた予定。どれも小さな値で、端末のメモリだけ（保存しない）。
// スクロールの位置は、ほかの画面と同じ仕組み（main.js の画面ごとの位置）で戻す
export function captureCalendarViewState() {
  return {
    view: state.view,
    anchor: state.anchor,
    selectedDate: state.selectedDate,
    kind: state.kind,
    member: state.member,
    pastOpen: state.pastOpen,
    expanded: [...state.expanded],
  };
}

function sameCalendarViewState(a, b) {
  return (
    a.view === b.view &&
    a.anchor === b.anchor &&
    a.selectedDate === b.selectedDate &&
    a.kind === b.kind &&
    a.member === b.member &&
    a.pastOpen === b.pastOpen &&
    a.expanded.length === b.expanded.length &&
    a.expanded.every((key, index) => key === b.expanded[index])
  );
}

// 写しへ戻す。今と同じなら何もしない（描き直さない＝ちらつかない・位置が動かない）。
// 違うときだけ描き直す。カレンダーが見えているときは、今の位置のまま描き直す（visible）
export function restoreCalendarViewState(snapshot, { visible = false } = {}) {
  if (!snapshot || !VIEW_KEYS.has(snapshot.view)) return false;
  if (sameCalendarViewState(captureCalendarViewState(), snapshot)) return false;
  Object.assign(state, {
    view: snapshot.view,
    anchor: snapshot.anchor,
    selectedDate: snapshot.selectedDate,
    kind: snapshot.kind,
    member: snapshot.member,
    pastOpen: snapshot.pastOpen,
  });
  state.expanded = new Set(snapshot.expanded);
  if (elements?.container?.isConnected !== false) render({ keepScroll: visible });
  return true;
}

export function getCalendarScreenStateForTest() {
  return { view: state.view, anchor: state.anchor, selectedDate: state.selectedDate, kind: state.kind, member: state.member, pastOpen: state.pastOpen };
}

// テスト用（v470）：今の見え方で［画像で保存］を押したときに画像へ渡す日の並び（画面の折りたたみに関係なく、期間の全部）
export function getImageAgendaForTest() {
  const snapshot = getCalendarSnapshot();
  const usable = snapshot.state === CALENDAR_STATE.READY || snapshot.state === CALENDAR_STATE.STALE;
  return imageAgendaOf({ ...snapshot, events: usable ? withGeneratedEvents(snapshot.events, today()) : [] });
}

// テスト用（v470）：何の日？のカードのデータの読み込みを待つ・覚えた分を消す
export function waitOtdCardForTest() {
  return loadOtdData();
}

// テスト用：状態を初めに戻す
export function resetCalendarScreenStateForTest() {
  Object.assign(state, { view: "week", anchor: null, selectedDate: null, kind: "all", member: "all", pastOpen: false });
  state.expanded.clear();
  otdCache = { iso: null, result: null, consent: false, loaded: false };
  otdLoading = null;
}

// テスト用（v458 ui8）：見え方の切り替えの3つのボタンだけを作る（文字を大きくしたときの幅・折り返しを測る。tests/largeTextV458.test.js）
export function renderCalendarViewSwitchForTest() {
  return renderViewSwitch();
}
