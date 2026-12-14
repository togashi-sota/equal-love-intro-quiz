// 【v446 photo2】写真・動画に「公演・イベント」を自分で選んで付ける／外す（［ちがう］を押したあとでも、あとから）。
// ・選べるもの：ライブ履歴（js/data/liveHistory.js）・セトリ（js/data/setlists.js）の公演と、公式の予定（カレンダー）のライブ・お話し会など。
//   カレンダーの予定は photoMemories.js の calendarCandidatesForDay と同じ決まり（オンライン・配信・受付・延期・中止などは入れない）。
// ・撮影日から「行った」と決めない：利用者が選んだときだけ、作品に公演名・公演の id・会場を入れる（photoMemories.js の liveFieldsFor と同じ形）。
// ・作品の形は変えない（前からある eventName・liveId・placeName）。外すときは、その3つを空にして「ライブ」のアルバムから外すだけ（写真は消さない・複製しない）。
// ・入力は任意。探す欄に何も書かなくても、その日・近い日の公演が並ぶ。
import { h, setChildren } from "./photoDom.js";
import { calendarCandidatesForDay, liveFieldsFor, markSameDayShows, workLiveTitle, memoryDay, unverifiedShowsForDay, isLateNightWork, previousDay, CALENDAR_SUGGEST_KINDS, soloShowsForDay, orderSameDay, loadSoloShows } from "./photoMemories.js";

export const PICKER_NEAR_MAX = 8; // 探す語が無いときに並べる「近い日」の数
export const PICKER_SEARCH_MAX = 30; // 探したときに並べる数
const WEEK = "日月火水木金土";

function dayLabelOf(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  if (!match) return "";
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return `${y}年${m}月${d}日（${WEEK[new Date(y, m - 1, d).getDay()]}）`;
}
function dayNumber(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000 : NaN;
}
function cleanVenue(name) {
  return String(name || "").replace(/（(初日|ファイナル|追加公演)）$/, "");
}
// 探す語の正規化（全角・半角、＝と=、空白、大文字小文字を同じに）
export function normalizeQuery(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[＝=]/g, "=")
    .replace(/[\s・／/.\-年月日]/g, "");
}

// 選べる公演・イベントの全部（日付の新しい順）。data：{ performances, events, calendar（配列か null） }
// 1つの形：{ key, liveId, performanceId, title, venue, date, dayLabel, calendar, setlist }
export function allLiveChoices(data = {}) {
  const out = [];
  const seen = new Set();
  const push = (item) => {
    const key = `${item.liveId || item.title}|${item.date}|${item.dayLabel || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...item, key });
  };
  // 1. セトリのある公演（昼・夜など同じ日に2つあれば2つとも）
  for (const perf of data.performances ?? []) {
    if (!perf?.date || !perf.title) continue;
    push({ liveId: perf.liveId || "", performanceId: perf.id || "", title: perf.title, venue: perf.venue || "", date: perf.date, dayLabel: perf.dayLabel || "", calendar: false, setlist: true });
  }
  // 1b.【v448 photo4】セトリは無いが日付と部（昼・夜など）が分かる公演（ライブ履歴の公演に結べるものだけ）。同じ日の別の部を選べるように
  for (const date of new Set((data.unverified ?? []).map((show) => show?.date).filter(Boolean))) {
    unverifiedShowsForDay(date, data).forEach((show) => push({ ...show, calendar: false, setlist: false }));
  }
  const hasPerf = new Set(out.map((item) => `${item.liveId}|${item.date}`));
  // 2. ライブ履歴の会場ごとの日（セトリのある日は上で入れた）
  for (const event of data.events ?? []) {
    if (!event?.title || event.status === "cancelled" || event.status === "announced") continue;
    for (const venue of event.venues ?? []) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(venue?.date ?? "") || hasPerf.has(`${event.id}|${venue.date}`)) continue;
      push({ liveId: event.id, performanceId: "", title: event.title, venue: cleanVenue(venue.name), date: venue.date, dayLabel: "", calendar: false, setlist: false });
    }
  }
  // 2b.【v449 photo5】メンバーのソロ公演（photoMemories.js の soloShowsForDay。liveId は入れない）
  for (const show of data.solo ?? []) {
    for (const item of soloShowsForDay(show.date, { solo: [show] })) push({ ...item, calendar: false, setlist: false });
  }
  // 3. 公式の予定（ライブ・お話し会など、会場へ行けるもの）。ライブ履歴・ソロ公演に同じ日の公演があれば、カレンダーのライブは重ねない
  const appDays = new Set(out.map((item) => item.date));
  for (const event of data.calendar ?? []) {
    if (!event || !Array.isArray(event.dates) || !CALENDAR_SUGGEST_KINDS.includes(event.category)) continue;
    for (const date of event.dates) {
      calendarCandidatesForDay(date, [event], { hasAppLive: appDays.has(date) }).forEach((item) => push({ ...item, setlist: false }));
    }
  }
  // 日付の新しい順。同じ日の中は photoMemories.js の orderSameDay（＝LOVE の公演〈昼→夜・1部→2部〉→ ソロ公演 → 公式の予定）
  return orderSameDay(markSameDayShows(out)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// 並べる候補：{ sameDay：その日の公演、others：探す語があれば当てはまるもの／無ければ近い日の公演 }
export function pickerChoices(choices, { day = "", query = "", nearMax = PICKER_NEAR_MAX, searchMax = PICKER_SEARCH_MAX } = {}) {
  const q = normalizeQuery(query);
  const base = dayNumber(day);
  const sameDay = day ? choices.filter((item) => item.date === day) : [];
  if (q) {
    const hit = choices.filter((item) => normalizeQuery(`${item.title} ${item.venue} ${item.date} ${item.dayLabel} ${dayLabelOf(item.date)}`).includes(q));
    return { sameDay: sameDay.filter((item) => hit.includes(item)), others: hit.filter((item) => item.date !== day).slice(0, searchMax), searched: true };
  }
  const others = Number.isFinite(base)
    ? choices
        .filter((item) => item.date !== day && !item.calendar) // 近い日はアプリのデータの公演だけ（公式の予定は探したときに）
        .map((item) => ({ item, gap: Math.abs(dayNumber(item.date) - base) }))
        .sort((a, b) => a.gap - b.gap || (a.item.date < b.item.date ? 1 : -1))
        .slice(0, nearMax)
        .map(({ item }) => item)
    : choices.filter((item) => !item.calendar).slice(0, nearMax);
  return { sameDay, others, searched: false };
}

// 作品へ入れる値（付ける）。前の公演の値は消してから入れる（ライブ履歴の公演 → 公式の予定へ変えたとき、古い公演の id が残らないように）
export function linkFields(choice, current = null) {
  return { clearLive: true, clearPlace: current?.venue || "", ...liveFieldsFor(choice) };
}
// 作品から外す値（公演名・公演の id・その公演の会場の名前を空に。「ライブ」のアルバムから外す。写真は消さない）
// 【v448 photo4】restoreLateNight：深夜の写真を前の日の公演に付けたときに入れた日を、撮影日の日に戻す（撮影日時はもとから変えていない）
export function unlinkFields(current = null) {
  return { clearLive: true, clearPlace: current?.venue || "", removeAlbum: "live", restoreLateNight: true };
}
// 【v448 photo4】選ぶ画面の「前の日の公演（深夜の写真だけ）」：その日の深夜（0時〜5時前）の写真で、公演がまだ付いていないものの id
export function lateNightTargets(works, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) return [];
  return (works ?? []).filter((work) => work?.workId && memoryDay(work) === day && isLateNightWork(work) && !work.liveId && !(work.eventName || "").trim()).map((work) => work.workId);
}

// 【v447 photo3】選ぶ画面の上の1行（何件に付けるか）。ホームの「10/15（木）の50件」と同じ数え方（その日の作品＝写真と動画）。
// count：付ける数／day：その日（1日だけのとき）／days：付ける作品の日の数（選んだ写真がいくつかの日にまたがるとき）／kept：別の公演を付けたままにする数
// scope：日でなく「この公演」などのまとまり全部に付けるときの名前
export function pickerLeadText({ count = 0, day = "", days = 1, kept = 0, photos = null, videos = 0, scope = "" } = {}) {
  const what = videos > 0 && photos !== null ? `${count}件（写真 ${photos}・動画 ${videos}）` : `${count}件`;
  const where = day ? `${dayLabelOf(day)}の` : scope ? `${scope}の` : days > 1 ? `選んだ${days}日分の` : "";
  const keep = kept > 0 ? `別の公演を付けた${kept}件はそのままです。` : "";
  return `${where}${what}に付けます。${keep}行った公演だけ選んでください（あとで外せます）。`;
}

// 選んだ候補の表示名
export function choiceLabel(item) {
  return `${item.title}${item.dayLabel ? ` ${item.dayLabel}` : ""}`;
}
function choiceSub(item) {
  return [dayLabelOf(item.date), item.venue, item.calendar ? "公式の予定" : item.solo ? "ソロ公演" : item.setlist ? "セトリあり" : "ライブ履歴"].filter(Boolean).join("・");
}

// データを読む（使うときだけ）。カレンダーは読めなければ無しで（オフラインでもライブ履歴・セトリからは選べる）
async function defaultLoad() {
  const [setlists, history] = await Promise.all([import("./data/setlists.js"), import("./data/liveHistory.js")]);
  let calendar = null;
  try {
    const module = await import("./calendarData.js");
    const snapshot = await module.loadCalendarData();
    calendar = Array.isArray(snapshot?.events) ? snapshot.events : null;
  } catch {
    calendar = null;
  }
  return { performances: setlists.SETLIST_PERFORMANCES, unverified: setlists.UNVERIFIED_SETLIST_PERFORMANCES ?? [], events: history.LIVE_EVENTS, solo: await loadSoloShows(), calendar };
}

let openPicker = null;
export function closeLivePicker() {
  openPicker?.close();
}

// 選ぶ画面（下から出る小さな画面。端末の「戻る」・×・外側を押すと閉じる＝何も変えない）
// options：{ workIds（付ける作品の id）, day（その写真の日。無ければ ""）, current（今付いている { title, liveId, venue } か null）,
//            updateWorks(ids, fields) → Promise, onDone({ choice|null })（付けた・外したあと）, load（テスト用） }
// 【v447 photo3】works（任意：付ける作品そのもの）があれば、写真・動画の数と日の数を上の1行に出す。kept：別の公演のままにした数
export function openLivePicker({ workIds = [], works = null, kept = 0, day = "", scope = "", current = null, updateWorks, onDone, load = defaultLoad, doc = document } = {}) {
  closeLivePicker();
  const ids = [...new Set(workIds)].filter(Boolean);
  const chosenWorks = Array.isArray(works) ? works.filter((work) => ids.includes(work.workId)) : null;
  const days = chosenWorks ? new Set(chosenWorks.map(memoryDay)).size : 1;
  const videos = chosenWorks ? chosenWorks.filter((work) => work.kind === "video").length : 0;
  const status = h("p", { class: "ps-status", id: "ps-live-picker-status", role: "status", "aria-live": "polite" });
  const list = h("div", { class: "ps-live-picker-list", id: "ps-live-picker-list" }, h("p", { class: "ps-note", text: "読み込んでいます…" }));
  const search = h("input", { type: "search", id: "ps-live-picker-q", class: "ps-live-picker-q", placeholder: "公演名・会場・日付で探す", "aria-label": "公演・イベントを探す", enterkeyhint: "search" });
  const closeButton = h("button", { type: "button", class: "ps-live-picker-close", id: "ps-live-picker-close", "aria-label": "閉じる（変えない）", text: "×" });
  const currentRow = current?.title
    ? h(
        "div",
        { class: "ps-live-picker-current", id: "ps-live-picker-current" },
        h("span", {}, h("small", { text: "今の公演" }), h("b", { text: current.title })),
        h("button", { type: "button", class: "ps-text-button ps-text-button--danger", id: "ps-live-picker-unlink", text: "外す", onclick: () => apply(null) }),
      )
    : null;
  const box = h(
    "div",
    { class: "ps-live-picker-box" },
    h("div", { class: "ps-live-picker-head" }, h("b", { id: "ps-live-picker-title", text: current?.title ? "公演を変える・外す" : "公演・イベントを選ぶ" }), closeButton),
    h("p", { class: "ps-live-picker-lead", id: "ps-live-picker-lead", text: pickerLeadText({ count: ids.length, day, days, kept, photos: chosenWorks ? ids.length - videos : null, videos, scope }) }),
    currentRow,
    search,
    list,
    status,
  );
  const overlay = h("div", { class: "modal-overlay ps-live-picker", id: "ps-live-picker", role: "dialog", "aria-modal": "true", "aria-labelledby": "ps-live-picker-title" }, box);
  let closed = false;
  let busy = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    doc.removeEventListener("keydown", onKey);
    if (openPicker === handle) openPicker = null;
  };
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };
  // 【v448 photo4】その日の深夜の写真（公演が付いていないもの）。前の日の公演を選んだときは、この写真だけに付ける
  const lateIds = day && chosenWorks ? lateNightTargets(chosenWorks, day) : [];
  const prevDay = lateIds.length > 0 ? previousDay(day) : "";
  const apply = async (choice, { late = false } = {}) => {
    if (busy || ids.length === 0 || typeof updateWorks !== "function") return;
    busy = true;
    overlay.querySelectorAll("button").forEach((button) => (button.disabled = true));
    try {
      if (late) await updateWorks(lateIds, { ...linkFields(choice, null), lateNightDate: prevDay });
      else await updateWorks(ids, choice ? linkFields(choice, current) : unlinkFields(current));
      close();
      onDone?.({ choice, late });
    } catch {
      busy = false;
      overlay.querySelectorAll("button").forEach((button) => (button.disabled = false));
      status.className = "ps-status is-error";
      status.textContent = "変えられませんでした。もう一度お試しください（写真はそのままです）。";
    }
  };
  closeButton.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  doc.addEventListener("keydown", onKey);
  doc.body.append(overlay);
  const handle = { close, element: overlay };
  openPicker = handle;

  let choices = [];
  // 今付いている公演の印（同じ公演の別の日〈DAY1・DAY2〉に印が付かないように、日付が分かればその日だけ）
  const isCurrent = (item) => Boolean(current?.title) && (current.title === item.title || current.title === workLiveTitle(item)) && (!current.liveId || current.liveId === item.liveId) && (!day || item.date === day);
  const row = (item) =>
    h(
      "button",
      { type: "button", class: `ps-live-picker-item${isCurrent(item) ? " is-current" : ""}`, dataset: { key: item.key, date: item.date }, onclick: () => apply(item) },
      h("b", { text: choiceLabel(item) }),
      h("small", { text: choiceSub(item) }),
    );
  const draw = () => {
    const { sameDay, others, searched } = pickerChoices(choices, { day, query: search.value });
    const parts = [];
    if (sameDay.length > 0) parts.push(h("p", { class: "ps-live-picker-group", text: "この日の公演・イベント" }), sameDay.map(row));
    // 【v448 photo4】深夜の写真があれば、前の日の公演を「深夜の写真だけ」に付ける段（勝手には付けない。撮影日時は変えない）
    const prevChoices = prevDay && !searched ? choices.filter((item) => item.date === prevDay && !item.calendar) : [];
    if (prevChoices.length > 0) {
      parts.push(
        h("p", { class: "ps-live-picker-group", id: "ps-live-picker-late-head", text: `前の日の公演（深夜 0〜5時に撮った${lateIds.length}件だけ）` }),
        prevChoices.map((item) =>
          h("button", { type: "button", class: "ps-live-picker-item ps-live-picker-late", dataset: { key: item.key, date: item.date, late: "1" }, onclick: () => apply(item, { late: true }) }, h("b", { text: choiceLabel(item) }), h("small", { text: `${choiceSub(item)}・深夜の${lateIds.length}件を前の日の思い出に（撮影日時はそのまま）` })),
        ),
      );
    }
    const restOthers = searched ? others : others.filter((item) => !(prevDay && item.date === prevDay && !item.calendar)); // 前の日の公演は上の段だけに（同じ公演を2回並べない）
    if (restOthers.length > 0) parts.push(h("p", { class: "ps-live-picker-group", text: searched ? "見つかった公演・イベント" : "近い日の公演" }), restOthers.map(row));
    if (parts.length === 0) parts.push(h("p", { class: "ps-note", id: "ps-live-picker-none", text: searched ? "見つかりませんでした。ことばを短くしてみてください。" : "選べる公演がありません。" }));
    if (!searched) parts.push(h("p", { class: "ps-note ps-live-picker-hint", text: "公式の予定（お話し会など）は、上の欄で探すと出ます。" }));
    setChildren(list, parts);
  };
  search.addEventListener("input", () => {
    if (choices.length > 0) draw();
  });
  Promise.resolve()
    .then(() => load())
    .then((data) => {
      if (closed) return;
      choices = allLiveChoices(data);
      draw();
    })
    .catch(() => {
      if (closed) return;
      setChildren(list, h("p", { class: "ps-status is-error", text: "公演の一覧を読めませんでした。" }));
    });
  return handle;
}
