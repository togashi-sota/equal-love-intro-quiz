// 【2026-12-07 v443 home-cal】カレンダーの追加：気になる予定（☆）・スマホのカレンダーに追加（.ics）・画像の文字・背の低いスマホのホームの余白。
// 期待する値は、テストの中のダミーの予定を人が読んで書いたもの（判定のロジックから作らない）。公式サイトには繋がない。
// .ics の時刻は日本時間 → UTC を手で計算した値（例：11/24 の「24:45」＝ 11/25 0:45 JST ＝ 11/24 15:45Z）。
import { assertEqual } from "./test-utils.js";
import {
  ICS_MAX_EVENTS,
  ICS_SKIP,
  buildIcsCalendar,
  buildVevent,
  deliverIcsFile,
  escapeIcsText,
  foldIcsLine,
  icsFileName,
  icsSkipText,
  icsUidOf,
  jstToUtcStamp,
  utcStampOf,
} from "../js/calendarIcs.js";
import {
  CALENDAR_FAVORITES_KEY,
  CALENDAR_FAVORITES_MAX,
  favoriteKeySet,
  loadCalendarFavorites,
  setCalendarFavoritesStorageForTest,
  toggleCalendarFavorite,
  upcomingFavoriteItems,
} from "../js/calendarFavorites.js";
import { buildAgenda } from "../js/calendarViews.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { initCalendarScreen, openCalendar, resetCalendarScreenStateForTest } from "../js/calendarScreen.js";
import { IMAGE_TEXT, KIND_COLORS } from "../js/calendarImage.js";

// 日本時間 2026-12-07（月）12:00
const NOW = new Date("2026-12-07T03:00:00.000Z");
const TODAY = "2026-12-07";

let nextId = 43000;
function ev({ date, dates = null, title, category = "tv", time = null, station = null, venue = null, memberIds = [], scope = null, status = "scheduled", history = [], missing = false, url = undefined }) {
  nextId += 1;
  return {
    id: `els-${nextId}`,
    sourceId: nextId,
    dates: dates ?? [date],
    title,
    siteCategory: category === "tv" || category === "radio" || category === "media" ? "media" : category === "live" ? "live-event" : category,
    category,
    memberIds,
    scope: scope ?? (memberIds.length ? "members" : "unknown"),
    otherGroups: [],
    time,
    detail: station || venue ? { ...(station ? { station } : {}), ...(venue ? { venue } : {}) } : null,
    status,
    missing,
    history,
    url: url === undefined ? `https://equal-love.jp/schedule/detail/${nextId}` : url,
  };
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

const utf8Bytes = (text) => new TextEncoder().encode(text).length;

const LATE = ev({ date: "2026-11-24", title: "フジテレビ・FODプレミアム「キミはもっと＝LOVEを愛せるか!!!」※＝LOVE", time: { label: "24:45〜25:15", start: "24:45", end: "25:15" }, station: "フジテレビ(関東ローカル)", scope: "group" });
const GOLDEN = ev({ date: "2026-12-12", title: "日本テレビ系「1億人の大質問!?笑ってコラえて！」※齋藤樹愛羅", time: { label: "19:56〜20:54", start: "19:56", end: "20:54" }, station: "日本テレビ系", memberIds: ["saito-kiara"] });
const RADIO = ev({ date: "2026-12-07", title: "ニッポン放送「＝LOVEのイコラブ」", category: "radio" });
const CROSS = ev({ date: "2026-12-12", title: "テスト「23時半から翌0時半」", time: { label: "23:30〜0:30", start: "23:30", end: "00:30" } });
const OPEN_END = ev({ date: "2026-12-10", title: "テスト「開演だけ」", category: "live", time: { label: "開場17:00／開演18:00", start: "18:00", end: null }, venue: "東京ドーム" });
const NYE = ev({ date: "2026-12-31", title: "テスト「年越し 25:00」", time: { label: "25:00〜25:30", start: "25:00", end: "25:30" } });
const CANCELLED = ev({ date: "2026-12-09", title: "【中止】テスト お渡し会", category: "meet", status: "cancelled" });
const POSTPONED = ev({ date: "2026-12-09", title: "【延期】テスト イベント", category: "meet", status: "postponed" });
const PENDING = ev({ date: "2026-12-11", title: "テスト 確認待ち", status: "pending" });
const CHANGED = ev({ date: "2026-12-11", title: "テスト 日時変更", status: "changed", time: { label: "20:00〜20:30", start: "20:00", end: "20:30" }, history: [{ field: "time" }, { field: "title" }] });
const PAST = ev({ date: "2026-12-01", title: "テスト 過ぎた予定", time: { label: "20:00〜", start: "20:00", end: null } });
const TOUR = ev({ dates: ["2026-12-08", "2026-12-13"], title: "テスト ツアー（2日）", category: "live" });
const ODD = ev({ date: "2026-12-08", title: "記号, セミコロン; 逆斜線\\ と\n改行", url: "javascript:alert(1)" });

function runIcsTests() {
  // ---- 文字の決まり ----
  assertEqual(escapeIcsText("a,b;c\\d\ne"), "a\\,b\\;c\\\\d\\ne", "ICS：カンマ・セミコロン・逆斜線・改行をエスケープ（RFC 5545 3.3.11）");
  const long = `SUMMARY:${"＝LOVE の長い題名".repeat(12)}`;
  const folded = foldIcsLine(long);
  const pieces = folded.split("\r\n");
  assertEqual(
    [pieces.length > 1, pieces.every((piece) => utf8Bytes(piece) <= 75), pieces.slice(1).every((piece) => piece.startsWith(" ")), pieces.map((piece, i) => (i ? piece.slice(1) : piece)).join("") === long],
    [true, true, true, true],
    "ICS：75 オクテットで折り返し、続きの行は空白で始まり、つなぐと元に戻る（日本語の字の途中で切らない）"
  );
  assertEqual(foldIcsLine("BEGIN:VEVENT"), "BEGIN:VEVENT", "ICS：短い行は折り返さない");

  // ---- 日本時間 → UTC ----
  assertEqual(
    [jstToUtcStamp("2026-12-12", "19:56"), jstToUtcStamp("2026-11-24", "24:45"), jstToUtcStamp("2026-12-31", "25:00"), jstToUtcStamp("2027-01-01", "08:00"), jstToUtcStamp("2028-02-29", "09:00")],
    ["20261212T105600Z", "20261124T154500Z", "20261231T160000Z", "20261231T230000Z", "20280229T000000Z"],
    "ICS：日本時間 → UTC（19:56＝10:56Z／深夜 24:45＝翌 0:45 JST＝15:45Z／大みそかの 25:00＝元日 1:00 JST＝12/31 16:00Z／元日の朝 8:00＝前の年の 23:00Z／うるう日）"
  );
  assertEqual([jstToUtcStamp("2026-12-12", "時間未定"), jstToUtcStamp("12/12", "19:00"), jstToUtcStamp("2026-12-12", "19:75")], [null, null, null], "ICS：読めない日付・時刻は null（時刻を作らない）");
  assertEqual(utcStampOf(NOW), "20261207T030000Z", "ICS：DTSTAMP は UTC の形");

  // ---- 1件 ----
  const lateLines = buildVevent(LATE, "2026-11-24", { now: NOW }).lines;
  assertEqual(
    [lateLines.includes("DTSTART:20261124T154500Z"), lateLines.includes("DTEND:20261124T161500Z"), lateLines.some((line) => line.includes("実際は11月25日 0:45〜")), lateLines.includes("STATUS:CONFIRMED")],
    [true, true, true, true],
    "ICS：深夜 24:45〜25:15 は 11/25 0:45〜1:15（日本時間）＝ 15:45Z〜16:15Z。説明に「実際は11月25日 0:45〜」"
  );
  const radioLines = buildVevent(RADIO, "2026-12-07", { now: NOW }).lines;
  assertEqual(
    [radioLines.includes("DTSTART;VALUE=DATE:20261207"), radioLines.includes("DTEND;VALUE=DATE:20261208"), radioLines.some((line) => /^DTSTART:/.test(line)), radioLines.includes("TRANSP:TRANSPARENT")],
    [true, true, false, true],
    "ICS：時刻が無い予定は終日（翌日の DTEND）。00:00 などの時刻を作らない"
  );
  const crossLines = buildVevent(CROSS, "2026-12-12", { now: NOW }).lines;
  assertEqual([crossLines.includes("DTSTART:20261212T143000Z"), crossLines.includes("DTEND:20261212T153000Z")], [true, true], "ICS：「23:30〜0:30」の終わりは翌日の 0:30（日本時間）");
  const openLines = buildVevent(OPEN_END, "2026-12-10", { now: NOW }).lines;
  assertEqual(
    [openLines.includes("DTSTART:20261210T090000Z"), openLines.some((line) => line.startsWith("DTEND")), openLines.includes("LOCATION:東京ドーム"), openLines.some((line) => line.includes("終わりの時刻は公式の予定に書かれていません"))],
    [true, false, true, true],
    "ICS：終わりの時刻が無い（開演 18:00）は DTEND を書かない（長さを作らない）。会場は LOCATION"
  );
  const nyeLines = buildVevent(NYE, "2026-12-31", { now: NOW }).lines;
  assertEqual([nyeLines.includes("DTSTART:20261231T160000Z"), nyeLines.includes("DTEND:20261231T163000Z")], [true, true], "ICS：年をまたぐ深夜（12/31 の 25:00）は 1/1 1:00 JST");

  assertEqual([buildVevent(CANCELLED, "2026-12-09").skip, buildVevent(POSTPONED, "2026-12-09").skip], [ICS_SKIP.CANCELLED, ICS_SKIP.POSTPONED], "ICS：中止・延期の予定は入れない（理由を返す）");
  assertEqual(buildVevent(PENDING, "2026-12-11", { now: NOW }).lines.includes("STATUS:TENTATIVE"), true, "ICS：確認待ちは「仮」（TENTATIVE）");
  const changedLines = buildVevent(CHANGED, "2026-12-11", { now: NOW }).lines;
  assertEqual([changedLines.includes("SEQUENCE:1"), changedLines.some((line) => line.includes("日時が変わったことがあります"))], [true, true], "ICS：日時が変わった予定は SEQUENCE（変わった回数）と説明の一言");
  assertEqual(buildVevent({ ...GOLDEN, missing: true }, "2026-12-12", { now: NOW }).lines.includes("STATUS:TENTATIVE"), true, "ICS：公式の予定表に見当たらない予定は「仮」");

  // UID：いつ作っても同じ・日付で別
  const uidA = buildVevent(GOLDEN, "2026-12-12", { now: NOW }).lines.find((line) => line.startsWith("UID:"));
  const uidB = buildVevent(GOLDEN, "2026-12-12", { now: new Date("2027-01-01T00:00:00Z") }).lines.find((line) => line.startsWith("UID:"));
  assertEqual([uidA === uidB, uidA, icsUidOf(TOUR, "2026-12-08") === icsUidOf(TOUR, "2026-12-13")], [true, `UID:${GOLDEN.id}-20261212@equallove-intro-quiz.calendar`, false], "ICS：UID は予定の番号＋日付で決まる（作った時刻で変わらない。ツアーの別の日は別）");

  const oddLines = buildVevent(ODD, "2026-12-08", { now: NOW }).lines;
  assertEqual(
    [oddLines.includes("SUMMARY:記号\\, セミコロン\\; 逆斜線\\\\ と\\n改行"), oddLines.some((line) => line.startsWith("URL:")), oddLines.join("").includes("javascript:")],
    [true, false, false],
    "ICS：題名はエスケープ。https 以外の URL は入れない"
  );

  // ---- まとめて ----
  const built = buildIcsCalendar(
    [
      { event: GOLDEN, date: "2026-12-12" },
      { event: GOLDEN, date: "2026-12-12" },
      { event: LATE, date: "2026-11-24" },
      { event: CANCELLED, date: "2026-12-09" },
      { event: TOUR, date: "2026-12-08" },
      { event: TOUR, date: "2026-12-13" },
    ],
    { now: NOW }
  );
  const text = built.text;
  const physical = text.split("\r\n");
  assertEqual(
    [
      text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:"),
      text.endsWith("END:VCALENDAR\r\n"),
      /[^\r]\n/.test(text),
      physical.every((line) => utf8Bytes(line) <= 75),
      (text.match(/BEGIN:VEVENT/g) ?? []).length,
      (text.match(/END:VEVENT/g) ?? []).length,
      built.added,
      built.skipped.map((item) => item.reason),
    ],
    [true, true, false, true, 4, 4, 4, ["cancelled"]],
    "ICS：まとめて（同じ予定は1回・中止は入れない・ツアーの2日は2件）。CRLF だけ・どの行も 75 オクテット以下・BEGIN と END の数が合う"
  );
  assertEqual(icsSkipText(built.skipped), "中止の予定 1件は入れていません。", "ICS：入れなかった理由の文");
  assertEqual(buildIcsCalendar([{ event: CANCELLED, date: "2026-12-09" }]).text, null, "ICS：入れる予定が無ければファイルを作らない");
  assertEqual([icsFileName([{ date: "2026-12-12" }]), icsFileName([{ date: "2026-12-12" }, { date: "2026-12-08" }])], ["equal-love-20261212.ics", "equal-love-20261208-2items.ics"], "ICS：ファイル名");
  const many = Array.from({ length: ICS_MAX_EVENTS + 3 }, (_, index) => ({ event: { ...GOLDEN, id: `many-${index}` }, date: "2026-12-12" }));
  const capped = buildIcsCalendar(many, { now: NOW });
  assertEqual([capped.added, capped.skipped.length], [ICS_MAX_EVENTS, 3], "ICS：一度に入れるのは上限まで");

  // ---- 端末に渡す（押したときだけ。ここではダミーの document・URL） ----
  const made = [];
  const fakeDoc = {
    body: { appendChild: (node) => made.push(node) },
    createElement: () => ({ click() { this.clicked = true; }, remove() { this.removed = true; }, style: {} }),
  };
  let blobType = null;
  const fakeUrl = { createObjectURL: (blob) => ((blobType = blob.type), "blob:test"), revokeObjectURL: () => {} };
  const delivered = deliverIcsFile(text, "equal-love.ics", { doc: fakeDoc, url: fakeUrl });
  assertEqual([delivered.method, blobType, made[0]?.download, made[0]?.clicked, made[0]?.removed], ["downloaded", "text/calendar;charset=utf-8", "equal-love.ics", true, true], "ICS：text/calendar のファイルを作ってダウンロード（通信しない）");
  assertEqual(deliverIcsFile(null, "x.ics", { doc: fakeDoc, url: fakeUrl }).method, "failed", "ICS：中身が無ければ渡さない");
}

function runFavoriteTests() {
  const other = { "equalLoveIntroQuiz.oshiMembers": '{"favoriteMemberIds":["a"]}', "equalLoveIntroQuiz.calendarHomeDigest.v1": "{}" };
  const store = memoryStorage(other);
  setCalendarFavoritesStorageForTest(store);
  assertEqual(loadCalendarFavorites(), [], "☆：初めは空");
  const added = toggleCalendarFavorite(GOLDEN, "2026-12-12", { now: NOW, today: TODAY });
  toggleCalendarFavorite(TOUR, "2026-12-13", { now: NOW, today: TODAY });
  toggleCalendarFavorite(PAST, "2026-12-01", { now: NOW, today: TODAY });
  assertEqual([added, [...favoriteKeySet()].sort()], [{ ok: true, favorite: true }, [`${GOLDEN.id}|2026-12-12`, `${PAST.id}|2026-12-01`, `${TOUR.id}|2026-12-13`].sort()], "☆：予定の番号＋日付で覚える（ツアーは選んだ日だけ）");
  assertEqual([store.map.get("equalLoveIntroQuiz.oshiMembers"), store.map.get("equalLoveIntroQuiz.calendarHomeDigest.v1"), store.map.size], [other["equalLoveIntroQuiz.oshiMembers"], "{}", 3], "☆：ほかのデータ（推しメン・ホームの控え）に触れない。増えたキーは1つだけ");
  const upcoming = upcomingFavoriteItems([GOLDEN, TOUR, PAST], { today: TODAY });
  assertEqual([upcoming.items.map((item) => item.date), upcoming.missing], [["2026-12-12", "2026-12-13"], 0], "☆：今日から後の分だけ、日付の順に（過ぎた予定は入れない）");
  assertEqual(upcomingFavoriteItems([TOUR], { today: TODAY }).missing, 1, "☆：公式の予定から消えた分は数えるだけ（作らない）");
  const removed = toggleCalendarFavorite(GOLDEN, "2026-12-12", { now: NOW, today: TODAY });
  assertEqual([removed.favorite, favoriteKeySet().has(`${GOLDEN.id}|2026-12-12`)], [false, false], "☆：もう一度押すと外れる");
  const agenda = buildAgenda([GOLDEN, TOUR, RADIO], { from: "2026-12-07", to: "2026-12-13", today: TODAY, now: NOW, filter: { favoriteKeys: favoriteKeySet() } });
  assertEqual(agenda.flatMap((day) => day.items.map((item) => `${item.date} ${item.event.title}`)), ["2026-12-13 テスト ツアー（2日）"], "☆：「気になる予定」の絞り込みは選んだ日だけ（ツアーの 12/8 は出ない）");

  // 壊れた中身
  setCalendarFavoritesStorageForTest(memoryStorage({ [CALENDAR_FAVORITES_KEY]: "{壊れている" }));
  assertEqual(loadCalendarFavorites(), [], "☆：壊れた中身は空として読む（例外にしない）");
  // 保存できない端末
  setCalendarFavoritesStorageForTest({ getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } });
  assertEqual(toggleCalendarFavorite(GOLDEN, "2026-12-12", { now: NOW }), { ok: false, favorite: false }, "☆：保存できないときは ok:false（画面で知らせる）");
  // 上限
  const full = memoryStorage({
    [CALENDAR_FAVORITES_KEY]: JSON.stringify({ v: 1, items: Array.from({ length: CALENDAR_FAVORITES_MAX }, (_, index) => ({ id: `old-${index}`, d: index === 0 ? "2020-01-01" : "2027-06-01", t: "x" })) }),
  });
  setCalendarFavoritesStorageForTest(full);
  toggleCalendarFavorite(GOLDEN, "2026-12-12", { now: NOW, today: TODAY });
  const afterFull = loadCalendarFavorites();
  assertEqual([afterFull.length, afterFull.some((item) => item.id === "old-0"), afterFull.some((item) => item.id === GOLDEN.id)], [CALENDAR_FAVORITES_MAX, false, true], "☆：上限を超えたら、過ぎた古い予定から外す");
  setCalendarFavoritesStorageForTest(null);
}

function runScreenTests() {
  const store = memoryStorage();
  setCalendarFavoritesStorageForTest(store);
  const events = [GOLDEN, RADIO, CANCELLED, TOUR, PAST];
  setCalendarSnapshotForTest({ state: "ready", events, months: { "2026-12": "2026-12-07T00:00:00Z" }, fetchedAt: "2026-12-07T00:22:00.000Z", lastAttempt: { ok: true }, ageDays: 0, source: "published", error: null });
  const container = document.createElement("div");
  document.body.appendChild(container);
  initCalendarScreen({ container }, { now: () => NOW, getOshiIds: () => [] });
  resetCalendarScreenStateForTest();
  openCalendar({ view: "week", kind: "all", member: "all" });
  const kinds = [...container.querySelectorAll(".cal-kind-select option")].map((option) => option.value);
  assertEqual(kinds.slice(0, 3), ["all", "favorite", "tv"], "画面：種類の選択の2つ目に「★ 気になる予定」（新しい欄は作らない）");
  assertEqual([container.querySelector(".cal-fav-button"), container.querySelector(".cal-ics-batch")], [null, null], "画面：一覧の行には☆・追加のボタンを出さない（開いたときだけ）。☆が無ければまとめて追加も出さない");

  const openItem = (title) => {
    const head = [...container.querySelectorAll(".cal-item-main")].find((node) => node.textContent.includes(title));
    head.click(); // 押すと描き直す（DOM が新しくなる）ので、もう一度探す
    return [...container.querySelectorAll(".cal-item")].find((node) => node.querySelector(".cal-item-main")?.textContent.includes(title));
  };
  let item = openItem("笑ってコラえて");
  assertEqual([Boolean(item.querySelector(".cal-fav-button")), item.querySelector(".cal-fav-button")?.getAttribute("aria-pressed"), Boolean(item.querySelector(".cal-ics-button"))], [true, "false", true], "画面：開いた予定に［☆ 気になる］［スマホのカレンダーに追加］");
  item.querySelector(".cal-fav-button").click();
  item = [...container.querySelectorAll(".cal-item")].find((node) => node.textContent.includes("笑ってコラえて"));
  assertEqual(
    [item.querySelector(".cal-fav-button")?.getAttribute("aria-pressed"), item.querySelector(".cal-item-fav")?.textContent, JSON.parse(store.getItem(CALENDAR_FAVORITES_KEY)).items.length],
    ["true", "★", 1],
    "画面：☆を押すと登録され、一覧の題名に★の印"
  );
  assertEqual(container.querySelector(".cal-ics-batch")?.textContent, "★ 気になる予定（1件）をスマホのカレンダーに追加", "画面：☆を付けた予定をまとめて追加するボタン（件数つき）");

  const cancelled = openItem("中止");
  assertEqual([Boolean(cancelled.querySelector(".cal-ics-button")), cancelled.querySelector(".cal-event-action-note")?.textContent], [false, "中止の予定は、スマホのカレンダーに追加できません。"], "画面：中止の予定は追加のボタンを出さず、理由を1行で");

  const select = container.querySelector(".cal-kind-select");
  select.value = "favorite";
  select.dispatchEvent(new Event("change"));
  const titles = [...container.querySelectorAll(".cal-item-title")].map((node) => node.textContent);
  assertEqual([titles.length, titles[0]?.includes("笑ってコラえて"), container.querySelector(".cal-filter-active-text")?.textContent], [1, true, "絞り込み中：★ 気になる予定"], "画面：「★ 気になる予定」で絞ると☆の予定だけ");

  setCalendarFavoritesStorageForTest(memoryStorage());
  openCalendar({ view: "week", kind: "favorite" });
  assertEqual(container.querySelector(".cal-empty")?.textContent.startsWith("気になる予定はまだありません。"), true, "画面：☆が1つも無いときは付け方の案内");
  assertEqual(container.querySelector(".cal-save-image"), null, "画面：期間に予定が無いときは［画像で保存］を出さない（中身の無い画像を作らない）");
  openCalendar({ view: "week", kind: "all" });
  assertEqual(Boolean(container.querySelector(".cal-save-image")), true, "画面：予定がある週は［画像で保存］を出す");

  openCalendar({ view: "week", date: "2026-12-01", kind: "all" });
  const past = openItem("過ぎた予定");
  assertEqual([Boolean(past.querySelector(".cal-fav-button")), Boolean(past.querySelector(".cal-ics-button"))], [true, false], "画面：過ぎた予定には追加のボタンを出さない（☆は付けられる）");
  container.remove();
  setCalendarFavoritesStorageForTest(null);
  setCalendarSnapshotForTest(null);
  resetCalendarScreenStateForTest();
}

function contrastWithWhite(hex) {
  const channel = (value) => {
    const c = parseInt(value, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map(channel);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05);
}

async function runImageAndHomeTests() {
  assertEqual(
    [IMAGE_TEXT.title >= 40, IMAGE_TEXT.meta >= 30, IMAGE_TEXT.footerSmall >= 26, IMAGE_TEXT.titleLine / IMAGE_TEXT.title >= 1.3],
    [true, true, true, true],
    "画像：題名 40px・放送局と出演 30px・注記 26px 以上（幅 1080px。前は 34・24・22）。題名の行の高さは 1.3 倍以上"
  );
  const weak = Object.entries(KIND_COLORS).filter(([, color]) => contrastWithWhite(color) < 4.5).map(([key]) => key);
  assertEqual(weak, [], "画像：種類の札（白い字）の色は、白とのコントラスト 4.5 以上");

  const css = await (await fetch("./css/homeInfo.css", { cache: "no-store" })).text();
  const block = /@media \(max-width: 459px\) and \(max-height: 820px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  assertEqual([block.length > 0, /font-size|min-height|height:/.test(block)], [true, false], "ホーム：背の低いスマホは余白だけを詰める（文字の大きさ・押せる所の高さは変えない）");
  const calCss = await (await fetch("./css/calendar.css", { cache: "no-store" })).text();
  const sizeOf = (selector) => Number(new RegExp(`\\n${selector.replace(/[.]/g, "\\.")}[^{]*\\{[^}]*?min-height: (\\d+)px`).exec(calCss)?.[1]);
  assertEqual(sizeOf(".cal-fav-button") >= 44, true, "画面：☆・追加のボタンの押せる高さは 44px 以上");
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  assertEqual([sw.includes("./js/calendarIcs.js"), sw.includes("./js/calendarFavorites.js")], [true, true], "オフライン：新しいファイルを sw.js の一覧に入れた");
}

export async function runCalendarV443Tests() {
  runIcsTests();
  runFavoriteTests();
  runScreenTests();
  await runImageAndHomeTests();
}
