// 質問AI × ＝LOVEカレンダー（2026-11-24新設）。「今週の予定は？」「来月のライブは？」「野口衣織の今後の予定は？」
// 「2026年11月に何があった？」「次のコンサートはいつ？」に、カレンダーのデータ（公式 SCHEDULE）だけで答える。
// 日付は日本時間（js/calendarModel.js の resolveDateRange）。未発表の予定を推測しない・収録していない期間は「収録できていない」と言う。
// DOM に触れない。js/qaEngine.js が detectCalendarQuestion → answerCalendarQuestion の順に呼ぶ。
import { CALENDAR_STATE, getCalendarSnapshot } from "./calendarData.js";
import { categoryLabel, describeTime, findEvents, formatDateJa, formatMonthJa, memberName, resolveDateRange, uncoveredMonths, withGeneratedEvents } from "./calendarModel.js";
import { EVENT_STATUS } from "./calendarCore.js";
import { staleScheduleText } from "./calendarViews.js";
import { makeResultSet, eventItems, eventRefs } from "./qaResultSet.js";
// 【2026-12-07 v442 home-calendar】週間・月間一覧で開く・推しメンの予定（小さな部品。ここからだけ呼ぶ）
import { asksOshiSchedule, scheduleCalendarTarget, scheduleOshiIds } from "./qaScheduleLink.js";

const OFFICIAL_SCHEDULE_URL = "https://equal-love.jp/schedule/";
const MAX_LINES = 8;

// 予定の種類の言葉 → カレンダーの分類
const KIND_WORDS = [
  { category: "live", pattern: /ライブ|公演|コンサート|ツアー|フェス|イベント/ },
  { category: "meet", pattern: /お話し会|おはなし会|握手会|サイン会|ミーグリ/ },
  { category: "radio", pattern: /ラジオ/ },
  { category: "tv", pattern: /テレビ|TV|番組/ },
  { category: "release", pattern: /リリース|発売|CD|シングル|アルバム/ },
  { category: "birthday", pattern: /誕生日|生まれ/ },
  { category: "anniversary", pattern: /記念日|周年|結成日|デビュー日/ },
  { category: "media", pattern: /雑誌/ },
];
// 【2026-12-02】かなの日付の言葉は、前にかなが続くとき（「とうきょう」）は数えない
// 【2026-12-03 古い iPhone 対応】後読みをやめ、前の1文字を (?:^|[^ぁ-んァ-ン]) で確かめる（.test() だけに使うので結果は同じ）
const RELATIVE = /今日|(?:^|[^ぁ-んァ-ン])きょう|本日|明日|(?:^|[^ぁ-んァ-ン])あした|明後日|(?:^|[^ぁ-んァ-ン])あさって|昨日|(?:^|[^ぁ-んァ-ン])きのう|今週|来週|先週|再来週|今月|来月|先月|週末|土日|大晦日|大みそか|元日|元旦|正月|クリスマス|バレンタイン|[月火水木金土日]曜/;
// 【2026-12-02】「今日」「来週」だけでは予定の質問と決めない（「今日の天気は？」に予定を答えない）。予定・出来事を聞く言葉があるときだけ
const ACTIVITY_CUE = /ある|何して|なにして|何をして|何の日|なんの日|出る|出演|やる|何か|なにか|教えて/;
// 【2026-12-02】「ライブ」「公演」「コンサート」は、舞台挨拶・上映会などの「イベント」より、本当のライブを先に答える
const CONCERT_WORDS = /ライブ|らいぶ|公演|コンサート|ツアー/;
const CONCERT_TITLE = /ライブ|LIVE|コンサート|公演|ツアー|TOUR|DOME|ドーム|アリーナ|ARENA|フェス|FES|音楽祭|CONCERT/i;
const YEAR_WORDS = /今年|去年|昨年|来年/;
// 「○○は今何をしている？」「加入前は何をしていた？」「○○のテレビ出演は？」は今までの型（個人の活動・テレビ出演）に任せる。
// 「何をしていた」は「2025年8月は何をしていた？」のように年月があるときだけ（下の monthSpecific）
const SCHEDULE_WORDS = /予定|スケジュール|何があ|なにがあ/;
const FUTURE_WORDS = /今後|これから|この先|予定/;
const NEXT_WORDS = /次の|次回の|今度の|直近の|一番近い|次に|今度/;
// 【R14】「この前誕生日だったのは誰？」「前回のライブは？」：今日より前で一番新しい予定
const LAST_WORDS = /この前|前回|この間|直近の過去|最後に|一番最近/;
// 【2026-12-02 R14】2人以上のメンバーが「一緒に」出る予定（「大場花菜と山本杏奈が一緒に出る番組は？」）
const TOGETHER_WORDS = /一緒|いっしょ|両方|2人で|ふたりで|二人で|共演|揃って|そろって|みんなで/;

// 【2026-12-02 R14】質問の中の予定の種類（会話の続き「その前にライブある？」で使う）。無ければ null
export function calendarKindOf(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return KIND_WORDS.find((entry) => entry.pattern.test(raw))?.category ?? null;
}

// 質問がカレンダーで答える型か。答えないときは null（ほかの型に任せる）
// context：{ memberId, hasNews, hasSong }
export function detectCalendarQuestion(rawText, today, { memberId = null, memberIds = [], hasNews = false, hasSong = false } = {}) {
  if (hasSong) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const kind = KIND_WORDS.find((entry) => entry.pattern.test(raw))?.category ?? null;
  const relative = (RELATIVE.test(raw) && (Boolean(kind) || SCHEDULE_WORDS.test(raw) || ACTIVITY_CUE.test(raw))) || (YEAR_WORDS.test(raw) && Boolean(kind));
  const scheduleWord = SCHEDULE_WORDS.test(raw);
  // 【R14】「野口衣織の次の出演は？」：種類の言葉が無くても、出演・予定を聞いていれば次の予定
  const next = NEXT_WORDS.test(raw) && (Boolean(kind) || /出演|出る|予定|仕事|イベント/.test(raw));
  const range = resolveDateRange(raw, today);
  const monthSpecific = /\d{1,2}月/.test(raw);
  // 「最新情報」「発表」は NEWS の型（予定の言葉が無いとき）
  if (hasNews && !scheduleWord) return null;
  // 「野口衣織の誕生日は？」（範囲も予定の言葉も無い）はメンバーの型に任せる
  // 【2026-12-02】「今後のライブ教えて」のように、今後・これから＋種類の言葉も予定の質問
  const together = memberIds.length >= 2 && TOGETHER_WORDS.test(raw) && (Boolean(kind) || /出る|出演|予定/.test(raw));
  const last = LAST_WORDS.test(raw) && Boolean(kind) && !/\d{1,2}月/.test(raw);
  const routed = together || last || relative || next || (FUTURE_WORDS.test(raw) && Boolean(kind)) || (scheduleWord && (range || memberId || kind || FUTURE_WORDS.test(raw))) || (monthSpecific && range && (kind || /何があ|なにがあ|何して|なにして|何をして/.test(raw) || ACTIVITY_CUE.test(raw)));
  if (!routed) return null;
  const concert = kind === "live" && CONCERT_WORDS.test(raw);
  const ids = memberIds.length >= 2 ? memberIds : [];
  // 【v442】「推しメンの予定」：登録した推しメン（最推しが先頭）で答える。登録が無ければ answer の側でそのことを言う
  if (asksOshiSchedule(raw, memberId)) {
    const oshi = scheduleOshiIds();
    const base = range ? { mode: "range", range } : next ? { mode: "next" } : { mode: "future" };
    return { ...base, kind, memberId: oshi[0] ?? null, memberIds: [], concert, oshi: true, oshiMissing: oshi.length === 0 };
  }
  if (last) return { mode: "last", kind, memberId, memberIds: ids, concert };
  if (next) return { mode: "next", kind, memberId, memberIds: ids, concert };
  if (range) return { mode: "range", kind, memberId, memberIds: ids, range, concert };
  return { mode: "future", kind, memberId, memberIds: ids, concert };
}

function evidenceOf(snapshot) {
  const checkedAt = snapshot.fetchedAt ? snapshot.fetchedAt.slice(0, 10) : null;
  return { label: "＝LOVE 公式サイトの SCHEDULE（カレンダーの自動取得）", checkedAt, urls: [OFFICIAL_SCHEDULE_URL] };
}

// 「ライブ」「公演」「コンサート」と聞かれたら、タイトルがライブらしい予定を先に（無ければ全部のライブ・イベント）
function preferConcerts(found, question) {
  if (!question.concert) return found;
  const concerts = found.filter(({ event }) => CONCERT_TITLE.test(event.title));
  return concerts.length ? concerts : found;
}

// 【R14】期間の答えで、ライブ（公演）を聞かれたのにライブらしい予定が無いときの答え（ほかのイベントは参考に出す）
function noConcertAnswer(found, question, label, snapshot, links) {
  if (!question.concert || !found.length || found.some(({ event }) => CONCERT_TITLE.test(event.title))) return null;
  return {
    status: "answer",
    intent: "calendar",
    text: `収録されている公式予定では、${label}にライブ（公演・ツアーなど）の予定はありません。「ライブ・イベント」に分類された予定は${found.length}件あります。`,
    details: found.slice(0, 4).map(lineOf),
    evidence: [evidenceOf(snapshot)],
    links,
  };
}

function lineOf({ event, date }) {
  const time = describeTime(event, date);
  const status = event.status === EVENT_STATUS.CANCELLED ? "【中止】" : event.status === EVENT_STATUS.POSTPONED ? "【延期】" : "";
  return `${formatDateJa(date)} ${categoryLabel(event.category)}：${status}${event.title}${time ? `／${time}` : ""}`;
}

function subjectOf(question) {
  const who = question.memberIds?.length >= 2 ? `${question.memberIds.map(memberName).join("と")}が一緒に出る` : question.oshi && question.memberId ? `推しメン（${memberName(question.memberId)}）の` : question.memberId ? `${memberName(question.memberId)}の` : "";
  const what = question.kind ? categoryLabel(question.kind) : "予定";
  return { who, what };
}

// 【2026-12-02 R14】2人以上を聞かれたら、その全員が出演者に入っている予定だけ
function withAllMembers(found, question) {
  if (!(question.memberIds?.length >= 2)) return found;
  return found.filter(({ event }) => question.memberIds.every((id) => (event.memberIds ?? []).includes(id)));
}

// 戻り値：{ status: "answer" | "notFound", intent, text, details, evidence, links }
export function answerCalendarQuestion(question, today) {
  const snapshot = getCalendarSnapshot();
  const intent = "calendar";
  if (snapshot.state !== CALENDAR_STATE.READY && snapshot.state !== CALENDAR_STATE.STALE) {
    return {
      status: "notFound",
      intent,
      text: "＝LOVEカレンダーのデータを読み込めていないため、予定は確認できません。",
      details: ["予定が無いという意味ではありません。予定は、＝LOVE 公式サイトの SCHEDULE で確かめてください。"],
      evidence: [evidenceOf(snapshot)],
      links: [{ label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
    };
  }
  const filter = { category: question.kind ?? "all", member: question.memberId ?? "all" };
  const { who, what } = subjectOf(question);
  // 【v442 fix-home M5】カレンダー・ホームと同じ言い方（「12月7日時点の予定です。その後に発表された予定は…」）
  const staleNote = snapshot.state === CALENDAR_STATE.STALE ? [staleScheduleText(snapshot.fetchedAt).long] : [];
  // 【2026-12-08 v444 data-safety】毎日のデータを読めず、収録済みの土台で答えるとき：「予定が無い」と読ませない
  if (snapshot.fallback) staleNote.unshift("最新の予定を取得できなかったため、収録済みの予定で答えています（予定が無いという意味ではありません）。");
  // 【v442】週間・月間一覧で開く（聞かれた期間に合わせる。js/qaScheduleLink.js）
  // 【v442 fix-home H1】答えた予定（found の event）を渡し、その予定が隠れない種類の絞り込みで開く
  const calendarLink = (date, shown = []) => ({ label: "カレンダーで見る", target: scheduleCalendarTarget({ date, range: question.mode === "range" ? question.range : null, category: question.kind ?? null, memberId: question.memberId ?? null, oshi: Boolean(question.oshi) && !question.oshiMissing, events: shown.map((item) => item.event) }) });
  if (question.oshiMissing) {
    return {
      status: "notFound",
      intent,
      text: "推しメンがまだ登録されていないため、推しメンの予定はしぼれません。",
      details: ["ホームのプロフィールの「推しメンを登録しよう」から登録できます。", "メンバーの名前で聞くこともできます（例：「今週の野口衣織の予定は？」）。"],
      evidence: [evidenceOf(snapshot)],
      links: [calendarLink(today)],
    };
  }

  if (question.mode === "last") {
    const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
    const found = withAllMembers(preferConcerts(findEvents(withGeneratedEvents(snapshot.events, today), { from: yearAgo, to: today, filter, includeCancelled: false }), question), question).filter(({ date }) => date < today);
    if (!found.length) {
      return { status: "notFound", intent, text: `収録されている公式予定では、この1年の${who}${what}は見つかりませんでした。`, details: staleNote, evidence: [evidenceOf(snapshot)], links: [calendarLink(today)] };
    }
    const latest = found.at(-1);
    return {
      status: "answer",
      intent,
      refs: eventRefs([latest]),
      subjectDate: latest.date,
      subjectLabel: latest.event.title.replace(/^[「『](.*)[」』]$/, "$1"),
      text: `${who}この前の${what}は、${formatDateJa(latest.date, { withYear: true })}の${/^[「『]/.test(latest.event.title) ? latest.event.title : `「${latest.event.title}」`}です。`,
      details: [...found.slice(-4, -1).reverse().map(lineOf), ...staleNote],
      evidence: [evidenceOf(snapshot)],
      links: [calendarLink(latest.date, [latest]), { label: "公式の予定を開く", url: latest.event.url }],
    };
  }
  if (question.mode === "next" || question.mode === "future") {
    const found = withAllMembers(preferConcerts(findEvents(withGeneratedEvents(snapshot.events, today), { from: today, filter, includeCancelled: question.mode === "future" }), question), question);
    if (!found.length) {
      return {
        status: "notFound",
        intent,
        text: `現在収録されている公式予定では、${who}これからの${what}は確認できません。`,
        details: ["まだ発表されていない予定は入っていません。", ...staleNote],
        evidence: [evidenceOf(snapshot)],
        links: [calendarLink(today), { label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
      };
    }
    if (question.mode === "next") {
      const first = found[0];
      return {
        status: "answer",
        intent,
        refs: eventRefs([first]),
        subjectDate: first.date,
        subjectLabel: first.event.title.replace(/^[「『](.*)[」』]$/, "$1"),
        subjectMemberId: question.memberId ?? null,
        subjectKindOfEvent: question.kind ?? null,
        text: `${who}次の${what}は、${formatDateJa(first.date, { withYear: true })}の${/^[「『]/.test(first.event.title) ? first.event.title : `「${first.event.title}」`}です。`,
        details: [describeTime(first.event, first.date) ? `時間：${describeTime(first.event, first.date)}` : null, ...found.slice(1, 4).map(lineOf), ...staleNote].filter(Boolean),
        evidence: [evidenceOf(snapshot)],
        links: [calendarLink(first.date, [first]), { label: "公式の予定を開く", url: first.event.url }],
      };
    }
    return {
      status: "answer",
      intent,
      resultSet: makeResultSet("event", `${who}これからの${what}`, eventItems(found), "asc"),
      text: `${who}これからの${what}は、収録されている公式予定で${found.length}件です。`,
      details: [...found.slice(0, MAX_LINES).map(lineOf), ...(found.length > MAX_LINES ? [`ほか${found.length - MAX_LINES}件（カレンダーで見られます）`] : []), ...staleNote],
      evidence: [evidenceOf(snapshot)],
      links: [calendarLink(found[0].date, found)],
    };
  }

  const { from, to, label } = question.range;
  const missing = uncoveredMonths(snapshot.months, from, to);
  const found = withAllMembers(preferConcerts(findEvents(withGeneratedEvents(snapshot.events, today), { from, to, filter }), question), question);
  const coverageNote = missing.length ? [`${missing.slice(0, 3).map(formatMonthJa).join("・")}${missing.length > 3 ? "など" : ""}の公式情報は、まだ収録できていません。`] : [];
  if (!found.length) {
    return {
      status: "notFound",
      intent,
      text: `現在収録されている公式予定では、${label}の${who}${what}は確認できません。`,
      details: [...coverageNote, to >= today ? "まだ発表されていない予定は入っていません。" : null, ...staleNote].filter(Boolean),
      evidence: [evidenceOf(snapshot)],
      links: [calendarLink(from), { label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
    };
  }
  const noConcert = noConcertAnswer(found, question, label, snapshot, [calendarLink(found[0].date, found)]);
  if (noConcert) noConcert.range = { from, to, kind: question.kind, memberId: question.memberId };
  if (noConcert) return noConcert;
  return {
    status: "answer",
    intent,
    // 【R14】期間の名前がすでに日付のとき（「1月19日」）は、かっこの日付を重ねない
    text: `${label}${label.includes(formatDateJa(from)) ? "" : `（${formatDateJa(from)}${from === to ? "" : `〜${formatDateJa(to)}`}）`}の${who}${what}は、収録されている公式予定で${found.length}件です。`,
    details: [...found.slice(0, MAX_LINES).map(lineOf), ...(found.length > MAX_LINES ? [`ほか${found.length - MAX_LINES}件（カレンダーで見られます）`] : []), ...coverageNote, ...staleNote],
    evidence: [evidenceOf(snapshot)],
    links: [calendarLink(found[0].date, found)],
    range: { from, to, kind: question.kind, memberId: question.memberId },
    resultSet: makeResultSet("event", `${label}の${who}${what}`, eventItems(found), "asc"),
  };
}
