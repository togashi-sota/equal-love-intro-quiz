// 予定を「スマホの標準カレンダー」に入れるためのファイル（.ics・iCalendar／RFC 5545）を、端末の中だけで作る（2026-12-07 v443 home-cal 新設）。
// 本人の依頼：スマホの標準カレンダーへの予定追加。選んだ予定だけをまとめて追加。無料で、利用者が押したときだけ。
//
// 【決まり】
// - 通信しない・外のサービスを使わない（Google カレンダーの URL などに予定を送らない）。ファイルを作って端末に渡すだけ
// - 時刻は日本時間の公式の表記から、UTC（末尾 Z）に直して書く（TZID と VTIMEZONE を書かなくてよく、どの端末でも同じ時刻になる）
//   深夜の「25:00」は翌日の 1:00（日本時間）＝ 前日の 16:00Z
// - 時刻が無い（時間未定・終日）予定は「終日」（DTSTART;VALUE=DATE と翌日の DTEND）。時刻を作らない
// - 終わりの時刻が無い予定は DTEND を書かない（RFC 5545 3.6.1：終わりは始まりと同じ時刻＝長さを作らない）
// - 中止・延期の予定は入れない（理由を返す）。確認待ち・公式の予定表に見当たらない予定は「仮」（STATUS:TENTATIVE）
// - UID は「公式の予定の番号＋日付」から作る（同じ予定を2回入れても同じ UID。対応するカレンダーでは二重になりにくい）
// - 1行は 75 オクテット（UTF-8 のバイト数）で折り返す。日本語の文字の途中では切らない。改行は CRLF
// DOM に触れない（テストから使う）。ファイルを端末に渡すのは deliverIcsFile（押したときだけ）。
import { EVENT_STATUS, actualStartOf, addDays } from "./calendarCore.js";
import { memberChips } from "./calendarViews.js";

export const ICS_PRODID = "-//EqualLoveIntroQuiz//Calendar v443//JA";
export const ICS_UID_DOMAIN = "equallove-intro-quiz.calendar";
export const ICS_MAX_EVENTS = 200; // まとめて追加の上限（端末のカレンダーに一度に大量に入れない）
const CRLF = "\r\n";

// 理由（入れなかった予定）
export const ICS_SKIP = Object.freeze({
  CANCELLED: "cancelled",
  POSTPONED: "postponed",
  INVALID: "invalid",
});

// ---- 文字の決まり（RFC 5545 3.3.11） ----
// 「\」「;」「,」と改行をエスケープ。制御文字は消す
export function escapeIcsText(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function utf8Length(char) {
  const code = char.codePointAt(0);
  if (code <= 0x7f) return 1;
  if (code <= 0x7ff) return 2;
  if (code <= 0xffff) return 3;
  return 4;
}

// 1行を 75 オクテットごとに折り返す（続きの行の頭は空白1つ。RFC 5545 3.1）。文字（コードポイント）の途中では切らない
export function foldIcsLine(line) {
  const parts = [];
  let current = "";
  let bytes = 0;
  for (const char of String(line)) {
    const size = utf8Length(char);
    const limit = parts.length ? 74 : 75; // 続きの行は頭の空白1つぶん短く
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function compactDate(date) {
  return String(date).replace(/-/g, "");
}

// 日本時間の日付「YYYY-MM-DD」と「HH:MM」（24 以上もある）→ UTC の「YYYYMMDDTHHMMSSZ」。読めなければ null
export function jstToUtcStamp(date, hhmm) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? "")) || !/^\d{2}:\d{2}$/.test(String(hhmm ?? ""))) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = hhmm.split(":").map(Number);
  if (hours > 47 || minutes > 59) return null;
  const time = Date.UTC(year, month - 1, day, hours - 9, minutes, 0);
  if (!Number.isFinite(time)) return null;
  const d = new Date(time);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00Z`;
}

export function utcStampOf(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

// UID：公式の予定の番号（id）と日付。同じ予定・同じ日なら、いつ作っても同じ
export function icsUidOf(event, date) {
  const id = String(event?.id ?? event?.sourceId ?? "event").replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 80);
  return `${id}-${compactDate(date)}@${ICS_UID_DOMAIN}`;
}

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// 時刻の決め方：{ allDay, start, end }（start・end は ICS の値）
export function icsTimeOf(event, date) {
  const start = event?.time?.start ?? null;
  if (!start || !/^\d{2}:\d{2}$/.test(start)) {
    return { allDay: true, start: compactDate(date), end: compactDate(addDays(date, 1)) };
  }
  const startStamp = jstToUtcStamp(date, start);
  if (!startStamp) return { allDay: true, start: compactDate(date), end: compactDate(addDays(date, 1)) };
  let endStamp = null;
  const end = event.time?.end ?? null;
  if (end && /^\d{2}:\d{2}$/.test(end)) {
    // 終わりが始まり以前（「23:30〜0:30」と書かれた）なら翌日の時刻
    const endDate = minutesOf(end) <= minutesOf(start) ? addDays(date, 1) : date;
    endStamp = jstToUtcStamp(endDate, end);
  }
  return { allDay: false, start: startStamp, end: endStamp };
}

// 説明文（公式の表記をそのまま。深夜は実際の日時も）
function descriptionOf(event, date) {
  const lines = [];
  const label = event.time?.label ?? null;
  if (event.time?.start) {
    const start = event.time.start;
    let text = `公式の時刻：${label ?? start}`;
    if (Number(start.slice(0, 2)) >= 24) {
      const actual = actualStartOf(date, start);
      if (actual) {
        const [, m, d] = actual.date.split("-").map(Number);
        text += `（実際は${m}月${d}日 ${Number(actual.time.slice(0, 2))}:${actual.time.slice(3)}〜。日本時間）`;
      }
    }
    lines.push(text);
    if (!event.time.end) lines.push("終わりの時刻は公式の予定に書かれていません。");
  } else {
    lines.push(label ? `公式の時刻：${label}（時刻が決まっていないため終日の予定にしました）` : "公式の予定に時刻の記載がないため、終日の予定にしました。");
  }
  if (event.detail?.station) lines.push(`放送・配信：${event.detail.station}`);
  const members = memberChips(event).map((chip) => chip.name);
  if (event.detail?.performers) lines.push(`出演：${event.detail.performers}`);
  else if (members.length) lines.push(`出演：${members.join("、")}`);
  if (event.status === EVENT_STATUS.CHANGED) lines.push("公式の予定表で日時が変わったことがあります。");
  if (event.status === EVENT_STATUS.PENDING) lines.push("公式の表示に食い違いがあるため、確認待ちの予定です。");
  if (event.missing) lines.push("公式の予定表から見えなくなった予定です（中止とは限りません）。");
  if (isHttpsUrl(event.url)) lines.push(`公式：${event.url}`);
  lines.push("＝LOVEクイズ（ファンが作った非公式アプリ）で作成。時刻・出演は変わることがあります。最新は公式サイトで確かめてください。");
  return lines.join("\n");
}

function isHttpsUrl(url) {
  return typeof url === "string" && /^https:\/\/[^\s"<>]+$/.test(url);
}

// 1件（1日ぶん）→ { lines } ／ { skip: 理由 }
export function buildVevent(event, date, { now = new Date() } = {}) {
  if (!event || !/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? "")) || !String(event.title ?? "").trim()) return { skip: ICS_SKIP.INVALID };
  if (event.status === EVENT_STATUS.CANCELLED) return { skip: ICS_SKIP.CANCELLED };
  if (event.status === EVENT_STATUS.POSTPONED) return { skip: ICS_SKIP.POSTPONED };
  const time = icsTimeOf(event, date);
  const lines = ["BEGIN:VEVENT", `UID:${icsUidOf(event, date)}`, `DTSTAMP:${utcStampOf(now)}`];
  if (time.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${time.start}`, `DTEND;VALUE=DATE:${time.end}`);
  } else {
    lines.push(`DTSTART:${time.start}`);
    if (time.end) lines.push(`DTEND:${time.end}`);
  }
  // SEQUENCE：日時の変わった回数（同じ UID の新しい版だと分かるように）
  const changes = (event.history ?? []).filter((entry) => entry.field === "dates" || entry.field === "time").length;
  lines.push(`SEQUENCE:${changes}`);
  lines.push(`SUMMARY:${escapeIcsText(String(event.title).trim())}`);
  if (event.detail?.venue) lines.push(`LOCATION:${escapeIcsText(event.detail.venue)}`);
  lines.push(`DESCRIPTION:${escapeIcsText(descriptionOf(event, date))}`);
  if (isHttpsUrl(event.url)) lines.push(`URL:${event.url}`);
  const tentative = event.status === EVENT_STATUS.PENDING || event.missing;
  lines.push(`STATUS:${tentative ? "TENTATIVE" : "CONFIRMED"}`);
  lines.push(`TRANSP:${time.allDay ? "TRANSPARENT" : "OPAQUE"}`);
  lines.push("END:VEVENT");
  return { lines };
}

// 予定の一覧 [{ event, date }] → { text, added, skipped: [{ event, date, reason }] }。added が 0 なら text は null
export function buildIcsCalendar(items, { now = new Date(), name = "＝LOVE の予定" } = {}) {
  const seen = new Set();
  const body = [];
  const skipped = [];
  let added = 0;
  for (const item of items ?? []) {
    const key = `${item?.event?.id}|${item?.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (added >= ICS_MAX_EVENTS) {
      skipped.push({ ...item, reason: "limit" });
      continue;
    }
    const result = buildVevent(item?.event, item?.date, { now });
    if (result.skip) {
      skipped.push({ ...item, reason: result.skip });
      continue;
    }
    body.push(...result.lines);
    added += 1;
  }
  if (!added) return { text: null, added: 0, skipped };
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${ICS_PRODID}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(name)}`,
    ...body,
    "END:VCALENDAR",
  ];
  return { text: lines.map(foldIcsLine).join(CRLF) + CRLF, added, skipped };
}

export function icsFileName(items, { prefix = "equal-love" } = {}) {
  const dates = (items ?? []).map((item) => item?.date).filter(Boolean).sort();
  if (!dates.length) return `${prefix}.ics`;
  if (dates.length === 1) return `${prefix}-${compactDate(dates[0])}.ics`;
  return `${prefix}-${compactDate(dates[0])}-${dates.length}items.ics`;
}

// 入れなかった理由の文（画面に出す）
export function icsSkipText(skipped) {
  const count = (reason) => skipped.filter((item) => item.reason === reason).length;
  const parts = [];
  if (count(ICS_SKIP.CANCELLED)) parts.push(`中止の予定 ${count(ICS_SKIP.CANCELLED)}件`);
  if (count(ICS_SKIP.POSTPONED)) parts.push(`延期の予定 ${count(ICS_SKIP.POSTPONED)}件`);
  if (count("limit")) parts.push(`上限（${ICS_MAX_EVENTS}件）を超えた ${count("limit")}件`);
  if (count(ICS_SKIP.INVALID)) parts.push(`日付の読めない予定 ${count(ICS_SKIP.INVALID)}件`);
  return parts.length ? `${parts.join("・")}は入れていません。` : "";
}

// 端末に渡す（押したときだけ）。ファイルを作ってダウンロード（iPhone の Safari は「ダウンロード」→ ファイルを開くと「カレンダーに追加」。実機で確認が必要）
export function deliverIcsFile(text, fileName, { doc = globalThis.document, url = globalThis.URL } = {}) {
  if (!text || !doc?.createElement || typeof url?.createObjectURL !== "function") return { method: "failed" };
  try {
    const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
    const href = url.createObjectURL(blob);
    const anchor = doc.createElement("a");
    anchor.href = href;
    anchor.download = fileName;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    doc.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // すぐに消すと、端末によってはダウンロードが始まらないため少し待つ
    setTimeout(() => url.revokeObjectURL?.(href), 60 * 1000);
    return { method: "downloaded", fileName };
  } catch {
    return { method: "failed" };
  }
}

export function icsResultText(result, { added = 0, skippedText = "" } = {}) {
  if (result.method !== "downloaded") return "ファイルを作れませんでした。もう一度試してください。";
  return `${added}件の予定のファイル（${result.fileName}）を作りました。開くと、スマホのカレンダーに追加できます（追加するかは、カレンダーの画面で選べます）。${skippedText}`;
}
