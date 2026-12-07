// 質問AI × 週間・月間カレンダー（2026-12-07 v442 新設・home-calendar）。DOM に触れない小さな部品。
// 質問AI の本体（js/qaEngine.js）は別の担当が作業中のため、予定の質問の中身（js/qaCalendar.js）からだけ呼ぶ。
// - 答えの［カレンダーで見る］を、聞かれた期間に合う見え方で開く（今日・明日・今週・土曜日 → 週間／今月・来月 → 月間一覧）
// - 「推しメンの予定」：アプリに登録した推しメン（最推し → 推しメンの順）で絞る。登録が無ければそのことを答える
// - 予定のデータは、カレンダーと同じ js/calendarData.js のものだけ（質問AI 用の別のデータは作らない）
import { addDays } from "./calendarCore.js";
import { matchesKind } from "./calendarViews.js";

const OSHI_WORDS = /推し(メン)?|最推し|おし(メン|めん)/;
let oshiProvider = () => [];

// main.js から：推しメンの id の一覧を返す関数（最推しが先頭）
export function setScheduleOshiProvider(provider) {
  oshiProvider = typeof provider === "function" ? provider : () => [];
}

export function scheduleOshiIds() {
  try {
    return [...new Set((oshiProvider() ?? []).filter(Boolean))];
  } catch {
    return [];
  }
}

// 「推しメンの予定」「推しの出演」：メンバーの名前が無い質問だけ
export function asksOshiSchedule(rawText, memberId = null) {
  return !memberId && OSHI_WORDS.test(String(rawText ?? "").normalize("NFKC"));
}

function dayDiff(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

// 期間 → カレンダーの見え方。1日〜7日（週の中）は週間、それより長い（月・年）は月間一覧
export function scheduleViewForRange(range) {
  if (!range?.from || !range?.to) return "week";
  return dayDiff(range.from, range.to) <= 6 ? "week" : "list";
}

// 前の版の分類（質問の言葉から決めた tv・live など）→ カレンダーの種類の絞り込みの候補（先にあるものから試す）
// 「ライブ・イベント」（live）は、カレンダーでは「ライブ」（公演らしい題名）と「イベント・お話し会」に分かれる
const KIND_CANDIDATES = Object.freeze({
  tv: ["tv"],
  radio: ["radio"],
  live: ["live", "event"],
  meet: ["event"],
  release: ["release"],
  birthday: ["celebration"],
  anniversary: ["celebration"],
  media: ["other"],
  other: ["other"],
});

// 【2026-12-07 v442 fix-home H1】答えた予定が「必ず見える」種類の絞り込みを選ぶ。
// 答えた予定が全部その種類に入るときだけ絞る。1件でも外れる（例：「次のイベント」で舞台挨拶付き上映会＝イベント）なら絞らない（"all"）
export function scheduleFilterKind(category, events = []) {
  const candidates = KIND_CANDIDATES[category] ?? [];
  const list = (events ?? []).filter(Boolean);
  if (!candidates.length || !list.length) return "all";
  return candidates.find((kind) => list.every((event) => matchesKind(event, kind))) ?? "all";
}

// 答えの［カレンダーで見る］の行き先（main.js の openSearchTarget → openCalendar）
// date：開く日（期間の中）／range：聞かれた期間／category：前の版の分類（tv・radio など）／memberId・oshi
// events：答えに出した予定（この予定が見える絞り込みで開く。無ければ種類は絞らない）
// filterKind・member は必ず入れる（前に開いたときの絞り込みが残って、答えた予定が隠れないように）
export function scheduleCalendarTarget({ date, range = null, category = null, memberId = null, oshi = false, events = [] } = {}) {
  const view = range ? scheduleViewForRange(range) : "week";
  // 月間一覧は「その月」を開く：期間の初めの日（1日）より、答えの最初の予定の日の方が、同じ月なら目的の所に近い
  const target = date ?? range?.from ?? null;
  return {
    kind: "calendar",
    date: target,
    view,
    memberId: oshi ? null : memberId ?? null,
    member: oshi ? "oshi" : memberId ? null : "all",
    category: category ?? null,
    filterKind: scheduleFilterKind(category, events),
  };
}

// 週の範囲の文（「今週（12/7〜12/13）」のような説明に使う）
export function weekBounds(today) {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -weekday);
  return { from, to: addDays(from, 6) };
}
