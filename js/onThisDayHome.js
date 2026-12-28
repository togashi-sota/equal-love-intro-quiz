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
import {
  clampOtdDate,
  describeSelectedOtdDate,
  formatOtdDate,
  jstDateParts,
  OTD_STATUS,
  otdDateRange,
  pickTodayEvent,
  shiftOtdDate,
  todayTitleOf,
} from "./onThisDay.js";

let elements = null;
let options = {};
let dataModule = null;
let loading = null;
let renderedIso = null;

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
// 【v461 otd10・本人の依頼 6】
//   ・日付を直接選べる（<input type="date">。範囲は去年の1月1日〜来年の12月31日：js/onThisDay.js の otdDateRange）。
//   ・［‹ 前の日］［次の日 ›］は本当の暦で動く（12月31日の次は来年の1月1日。2月29日はうるう年にだけある）。
//   ・［今日に戻る］は、今日でない日を見ているときだけ出す。
//   ・選んでいる日に合わせて見出しを変える：今日＝「今日の予定」、今日より後＝「2027年1月19日（来年）の予定」、
//     今日より前＝「2026年9月6日（今年）の出来事」。今日でない日に「今日の予定」「今日」とは書かない。
//     予定の札：今日・これからの日は「予定」、過ぎた日なのに行われた記録がまだ無いものは「記録の確認待ち」（行われたとは言わない）。
//   ・各出来事の下に、関係する曲・ライブの記録・公式動画（MV・公式動画図鑑）への小さな入口（あるものだけ。3つまで）。
//     公式動画があるかは、シートを開いたときに js/officialVideos.js を import() して確かめる（読めなければ入口を出さないだけ）。
// 【v466 mvx13・本人の依頼 2026-12-25b【2】B「MV 公開記念日」】
//   ・MV の公開日の出来事（日付は MV の台帳）の下は、小さな入口「公式動画」の代わりに、MV のサムネイルつきの［公式動画図鑑で MV を見る ›］。
//     押すとシートを閉じて、図鑑のその曲のその MV へ（図鑑の入口なので、初めてのときは YouTube の機能の同意を聞く）。再生はしない。
//   ・サムネイル（i.ytimg.com の画像）は、YouTube の機能に同意済みの端末だけ読む（js/youtubeConsent.js の hasYoutubeConsent。シートを開いたときに読む）。
//     同意の前は画像を読まず、「MV」と曲名の札だけ（同意の画面の「同意の前は YouTube から何も読み込まない」を、このシートでも守る）。

let sheetIso = null; // シートで見ている日（"YYYY-MM-DD"）。null＝今日（日本時間）
let videosModule = null;
let videosLoading = null;

// 【v466】YouTube の機能に同意済みか（サムネイルを読んでよいか）。読めないとき・分からないときは false（画像を読まない）
async function readYoutubeConsent() {
  try {
    if (typeof options.hasYoutubeConsent === "function") return Boolean(await options.hasYoutubeConsent());
    const consent = await import("./youtubeConsent.js");
    return Boolean(consent.hasYoutubeConsent());
  } catch {
    return false;
  }
}

function loadVideosModule() {
  if (videosModule) return Promise.resolve(videosModule);
  if (!videosLoading) {
    videosLoading = (options.loadVideos ?? (() => import("./officialVideos.js")))()
      .then((module) => {
        videosModule = module;
        return module;
      })
      .catch(() => {
        videosLoading = null;
        return null;
      });
  }
  return videosLoading;
}

const officialVideosTarget = (extra) => ({ kind: "feature", action: { type: "officialVideos", songId: null, tab: null, ...extra } });

// 出来事の下に出す小さな入口（DOM に触れない。テストから呼ぶ）。videos：js/officialVideos.js（読めていなければ null）
export function relatedLinksOf(event, videos = null) {
  const target = event?.target ?? {};
  const songId = event?.refs?.songIds?.[0] ?? null;
  const liveId = event?.refs?.liveIds?.[0] ?? null;
  const opensVideos = target.kind === "feature" && target.action?.type === "officialVideos";
  const links = [];
  if (songId && target.kind !== "song") links.push({ key: "song", label: "曲", target: { kind: "song", songId } });
  if (songId && !opensVideos && videos?.officialVideosForSong?.(songId)?.length) {
    // 【v466】MV の公開日の出来事（videoId あり）は、図鑑のその MV へ直接（サムネイルつきの入口。buildEventRow）
    if (event?.videoId) links.push({ key: "mv", label: "公式動画図鑑で MV を見る", videoId: event.videoId, target: officialVideosTarget({ songId, focusVideoId: event.videoId }) });
    else links.push({ key: "videos", label: "公式動画", target: officialVideosTarget({ songId }) });
  }
  if (liveId && target.kind !== "liveHub") links.push({ key: "live", label: "ライブの記録", target: { kind: "liveHub", view: "history", liveId } });
  if (liveId && videos?.officialVideosForLive?.(liveId)?.length) links.push({ key: "liveVideos", label: "公式映像", target: officialVideosTarget({ tab: "shows", liveId }) });
  return links.slice(0, 3);
}

// 予定の札（選んでいる日が今日より前なのに予定のままのものは「記録の確認待ち」）
export function statusBadgeOf(status, relation) {
  if (status === OTD_STATUS.PLANNED) return relation === "past" ? "記録の確認待ち" : "予定";
  return STATUS_BADGE[status] ?? null;
}

// 【v466】MV のサムネイル（同意済みのときだけ画像を読む。同意の前・読めないときは「MV」と曲名の札）
function buildMvThumb(videoId, title, { videos = null, consent = false } = {}) {
  const box = el("span", "otd-mv-thumb");
  box.setAttribute("aria-hidden", "true");
  const fallback = el("span", "otd-mv-thumb-fallback");
  fallback.append(el("b", null, "MV"), el("span", null, title));
  box.append(fallback);
  if (!consent) {
    box.classList.add("is-noconsent");
    return box;
  }
  const img = el("img", "otd-mv-thumb-img");
  img.alt = "";
  img.width = 320;
  img.height = 180;
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.dataset.videoId = videoId;
  // 動画が無いときに返る灰色の小さな画像（幅 120px）・読めないときは札のまま
  img.addEventListener("load", () => box.classList.add(img.naturalWidth > 120 ? "is-loaded" : "is-noimage"), { once: true });
  img.addEventListener("error", () => box.classList.add("is-noimage"), { once: true });
  img.src = typeof options.thumbnailUrl === "function" ? options.thumbnailUrl(videoId) : videos?.officialVideoThumbnailUrl?.(videoId) ?? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  box.append(img);
  return box;
}

// 【v466】MV の公開日の出来事の下の入口：サムネイル・「公式動画図鑑で MV を見る ›」（押す所は 44px 以上）
function buildMvLink(event, link, { onOpen, videos, consent }) {
  const button = el("button", "otd-row-mv");
  button.type = "button";
  button.dataset.link = link.key;
  button.dataset.videoId = link.videoId;
  button.setAttribute("aria-label", `${event.title}：${link.label}`);
  const songTitle = String(event.title).match(/「(.+)」/)?.[1] ?? event.title;
  button.append(buildMvThumb(link.videoId, songTitle, { videos, consent }), el("span", "otd-row-mv-text", `${link.label} ›`));
  button.addEventListener("click", () => onOpen(link.target));
  return button;
}

function buildEventRow(event, { onOpen, videos = null, consent = false, badge = STATUS_BADGE[event.status] ?? null }) {
  const item = el("div", "otd-item");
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
  if (badge) titleLine.append(el("span", `otd-row-status is-${event.status}`, badge));
  row.append(titleLine);
  if (event.note) row.append(el("span", "otd-row-note", event.note));
  if (event.target) row.append(el("span", "otd-row-chevron", "›"));
  item.append(row);
  const allLinks = relatedLinksOf(event, videos);
  allLinks.filter((link) => link.key === "mv").forEach((link) => item.append(buildMvLink(event, link, { onOpen, videos, consent })));
  const links = allLinks.filter((link) => link.key !== "mv");
  if (links.length) {
    const box = el("div", "otd-row-links");
    links.forEach((link) => {
      const chip = el("button", "otd-row-link", `${link.label} ›`);
      chip.type = "button";
      chip.dataset.link = link.key;
      chip.setAttribute("aria-label", `${event.title}：${link.label}を開く`);
      chip.addEventListener("click", () => onOpen(link.target));
      box.append(chip);
    });
    item.append(box);
  }
  return item;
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

// 選んでいる日の出来事（DOM に触れない。テストから呼ぶ）。
// 戻り値：{ iso, info（describeSelectedOtdDate）, dayRows（その年のその日）, past, later, isToday }
export function sheetModelOf(module, iso, nowDate) {
  const today = jstDateParts(nowDate);
  const info = describeSelectedOtdDate(iso, today.iso);
  const result = module ? module.eventsOnDay(info.month, info.day, { year: info.year, now: nowDate }) : { today: [], past: [], later: [] };
  const dayLabel = info.relation === "today" ? "今日" : `${info.yearWord}の${info.month}月${info.day}日`;
  const dayRows = (result.today ?? []).map((event) => ({
    ...event,
    title: info.relation === "past" && event.status === OTD_STATUS.DONE ? event.title : todayTitleOf(event),
    yearsAgoLabel: dayLabel,
    badge: statusBadgeOf(event.status, info.relation),
  }));
  return { iso, info, isToday: info.relation === "today", todayIso: today.iso, dayRows, past: result.past ?? [], later: result.later ?? [] };
}

// 「過去の同じ日」の見出し：今年の日＝「過去の同じ日」、来年の日＝「過去の同じ日（2026年まで）」、去年の日＝「2025年より前の同じ日」
export function pastHeadingOf(year, todayYear) {
  if (year === todayYear) return "過去の同じ日";
  if (year > todayYear) return `過去の同じ日（${todayYear}年まで）`;
  return `${year}年より前の同じ日`;
}

// 【v460 otd9 レビュー S2】描き直しの途中で［次の日］などを押すと、前の回と次の回が混ざらないよう、回ごとの番号を持つ。
// 中身は外の箱（fragment）に作り、待ち（await）のあとで番号が変わっていたらやめる。最後にまとめて入れ替える
let sheetRenderToken = 0;

function dayButton(label, disabled, onClick) {
  const button = el("button", "otd-day-button", label);
  button.type = "button";
  button.disabled = disabled;
  button.addEventListener("click", onClick);
  return button;
}

async function renderSheet({ focus = null } = {}) {
  const dialog = elements?.dialog;
  if (!dialog) return;
  const token = ++sheetRenderToken;
  const [module, videos, consent] = await Promise.all([loadData(), loadVideosModule(), readYoutubeConsent()]);
  if (token !== sheetRenderToken) return;
  const nowDate = now();
  const today = jstDateParts(nowDate);
  const range = otdDateRange(today.iso);
  const iso = clampOtdDate(sheetIso, today.iso) ?? today.iso;
  const model = sheetModelOf(module, iso, nowDate);
  const { info } = model;

  const box = document.createDocumentFragment();
  const headBar = el("div", "otd-head");
  const heading = el("h2", "otd-title", model.isToday ? "今日はイコラブの何の日？" : `${info.month}月${info.day}日はイコラブの何の日？`);
  heading.id = "otd-dialog-title";
  const close = el("button", "otd-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "閉じる");
  close.addEventListener("click", () => closeSheet());
  headBar.append(heading, close);
  box.append(headBar);

  const go = (nextIso, focusName) => {
    sheetIso = nextIso;
    renderSheet({ focus: focusName });
  };
  // 日付と、前の日・次の日（範囲の端では押せない）
  const dateBar = el("div", "otd-datebar");
  const prevIso = shiftOtdDate(iso, -1);
  const nextIso = shiftOtdDate(iso, 1);
  const prev = dayButton("‹ 前の日", prevIso < range.min, () => go(prevIso, "prev"));
  prev.dataset.nav = "prev";
  const next = dayButton("次の日 ›", nextIso > range.max, () => go(nextIso, "next"));
  next.dataset.nav = "next";
  const label = el("p", "otd-date", model.isToday ? `${formatOtdDate(iso)}（今日・日本時間）` : `${formatOtdDate(iso)}（${info.yearWord}）`);
  label.setAttribute("aria-live", "polite");
  dateBar.append(prev, label, next);
  box.append(dateBar);

  // 日付を選ぶ・今日に戻る
  const pickBar = el("div", "otd-pickbar");
  const pickLabel = el("label", "otd-pick");
  pickLabel.append(el("span", "otd-pick-text", "日付を選ぶ"));
  const input = el("input", "otd-pick-input");
  input.type = "date";
  input.min = range.min;
  input.max = range.max;
  input.value = iso;
  input.dataset.nav = "pick";
  input.addEventListener("change", () => {
    const picked = clampOtdDate(input.value, jstDateParts(now()).iso);
    if (picked && picked !== iso) go(picked, "pick");
    else input.value = iso; // 範囲の外・消した値は元の日に戻す
  });
  pickLabel.append(input);
  pickBar.append(pickLabel);
  if (!model.isToday) {
    const back = el("button", "otd-back-today", "今日に戻る");
    back.type = "button";
    back.dataset.nav = "today";
    back.addEventListener("click", () => go(null, "pick"));
    pickBar.append(back);
  }
  box.append(pickBar);

  // 【v471 back】行き先から［戻る］で帰ったら、このシートを同じ日・同じ位置で開き直せるように、閉じる前のシートの状態も渡す
  // （本人の依頼 §8「元のシートから詳細へ移ったときも、戻れば元のシートが開く」。main.js の originSheet の控え役が受ける）
  const onOpen = (openTarget) => {
    const sheet = { date: sheetIso, scrollTop: Math.round(dialog.scrollTop || 0) };
    closeSheet();
    options.onOpenTarget?.(openTarget, { sheet });
  };

  // 選んでいる日（その年）の出来事・予定と、カレンダーへの入口（同じ予定はここに写さない）
  const section = el("section", "otd-section otd-section--day");
  section.dataset.relation = info.relation;
  section.append(el("h3", "otd-section-title", info.sectionTitle));
  model.dayRows.forEach((event) => section.append(buildEventRow(event, { onOpen, videos, consent, badge: event.badge })));
  if (!model.dayRows.length && !model.isToday) {
    section.append(el("p", "otd-empty", info.relation === "future" ? "アプリのデータには、この日の予定はありません。公式の予定はカレンダーで見られます。" : "アプリのデータには、この日の出来事はありません。"));
  }
  const count = model.isToday ? await todayCalendarCount() : null;
  if (token !== sheetRenderToken) return;
  const calendarText = model.isToday ? (count ? `カレンダーで今日の予定を見る（${count}件） ›` : "カレンダーで今日の予定を見る ›") : `カレンダーで${info.month}月${info.day}日（${info.yearWord}）を見る ›`;
  const calendar = el("button", "otd-calendar-link", calendarText);
  calendar.type = "button";
  calendar.addEventListener("click", () => onOpen({ kind: "calendar", date: iso, view: "week" }));
  section.append(calendar);
  box.append(section);

  const pastSection = el("section", "otd-section otd-section--past");
  pastSection.append(el("h3", "otd-section-title", pastHeadingOf(info.year, Number(model.todayIso.slice(0, 4)))));
  if (model.past.length) {
    const list = el("div", "otd-list");
    model.past.forEach((event) => list.append(buildEventRow(event, { onOpen, videos, consent })));
    pastSection.append(list);
  } else {
    pastSection.append(el("p", "otd-empty", "この日の出来事は、アプリのデータにはまだありません。"));
  }
  box.append(pastSection);
  // 去年の日を選んだときだけ：その年より後（今年まで）の同じ日
  if (model.later.length) {
    const laterSection = el("section", "otd-section otd-section--later");
    laterSection.append(el("h3", "otd-section-title", `${info.year}年より後の同じ日`));
    const list = el("div", "otd-list");
    model.later.forEach((event) => list.append(buildEventRow(event, { onOpen, videos, consent })));
    laterSection.append(list);
    box.append(laterSection);
  }
  box.append(
    el(
      "p",
      "otd-note",
      "アプリの中のデータ（曲・作品・ライブ・MV・＝LOVEの歩み・メンバー・番組の初出演・公式が発表した MV の再生の節目）から、年・月・日まで分かる出来事だけを出しています。発売日・公開日・開催日・発表日は分けて書いています。再生の節目は公式が発表した日で、再生回数が届いた日時ではありません。予定は、行われたことをデータで確かめるまで過去の出来事に入れません。"
    )
  );
  if (token !== sheetRenderToken) return;
  dialog.replaceChildren(box);
  // 押したボタンに手元を戻す（キーボード・読み上げで続けて動かせるように。押せなくなったときは日付の欄へ）
  if (focus) {
    const selector = { prev: '[data-nav="prev"]', next: '[data-nav="next"]', pick: '[data-nav="pick"]' }[focus];
    const target = dialog.querySelector(selector);
    (target && !target.disabled ? target : dialog.querySelector('[data-nav="pick"]'))?.focus?.({ preventScroll: true });
  }
}

// 開く。date："YYYY-MM-DD"（その日）。month・day だけ（v460 の形）なら、日本時間の今年のその日。何も無ければ今日
export async function openOnThisDaySheet({ date = null, month = null, day = null } = {}) {
  const dialog = elements?.dialog;
  if (!dialog) return;
  const today = jstDateParts(now());
  if (typeof date === "string") sheetIso = clampOtdDate(date, today.iso);
  else if (Number.isInteger(month) && Number.isInteger(day)) sheetIso = clampOtdDate(`${today.year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`, today.iso);
  else sheetIso = null;
  await renderSheet();
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else dialog.setAttribute("open", "");
  dialog.scrollTop = 0;
}

// 【v471 back】行き先から［戻る］で帰ったとき：閉じる前と同じ日（null＝今日）・同じスクロールの位置でシートを開き直す。
// 中身は描き直す（出来事のデータは読み終えているので、すぐ入る）。描き終えてから位置を合わせる
export async function reopenOnThisDaySheet({ date = null, scrollTop = 0 } = {}) {
  const dialog = elements?.dialog;
  if (!dialog) return false;
  sheetIso = typeof date === "string" ? clampOtdDate(date, jstDateParts(now()).iso) : null;
  await renderSheet();
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else dialog.setAttribute("open", "");
  dialog.scrollTop = Number.isFinite(scrollTop) ? scrollTop : 0;
  return true;
}

// テスト用：シートが今見ている日
export function getOnThisDaySheetDateForTest() {
  return sheetIso;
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
// opts：{ onOpenTarget(target), onClickSound(), now(), loadData(), loadVideos(), isHomeOnScreen(), loadDelayMs,
//        【v466】テスト用：hasYoutubeConsent()（同意済みか。省略＝js/youtubeConsent.js を読む）・thumbnailUrl(videoId)（サムネイルの URL） }
// 戻り値：最初の読み込みが終わったら解決する Promise（テスト用。アプリは待たない）
export function initHomeOnThisDay(homeElements, opts = {}) {
  elements = homeElements;
  options = opts;
  renderedIso = null;
  pendingView = null;
  lastLayoutShift = null;
  sheetIso = null;
  dataModule = null; // データの読み込み（options.loadData）は init ごとに読み直す（テストで差し替える。アプリは1回だけ init）
  loading = null;
  videosModule = null;
  videosLoading = null;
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
