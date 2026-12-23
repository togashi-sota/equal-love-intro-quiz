// 日付で決まる「状態の言い方」をまとめた共通の部品（2026-12-23 v460 auto9 新設）。DOM・ネットには触れない。
//
// 【何のためか】
// 発売日・開催日・公開日が決まっているものは、アプリを公開し直さなくても、日本時間の今日の日付だけで言い方が変わるようにする。
//   日付の前 ：「2026年12月23日発売予定」（札は「発売予定」）
//   日付の当日：「本日発売（2026年12月23日）」（札は「本日発売」）
//   日付の後 ：「2026年12月23日発売」（札は無し。日付だけを言う）
//   延期・中止：データに status: "postponed"／"cancelled" があるときだけ「延期」「中止」と言い、公式の発表（announcement）を添える
// ライブ映像・CD・雑誌・ライブの予定・検索・質問AI が同じ部品を使うので、データを1か所直せば関係する画面がそろって変わる。
//
// 【決まり（本人の依頼 2026-12-23）】
// - 日付を過ぎたことは「販売された・開催された・配信された」の証拠ではない。日付の後は日付だけを言い、「発売済み」「開催済み」とは言わない。
//   （「開催済み」は人が公式の記録で確かめた固定データ〈liveHistory.js の held〉だけが言える。js/autoFeedCore.js と同じ決まり）
// - 日付が「2026-12」のように月までのときは、その月のあいだは「予定」のまま（その月のどの日か分からないため）。
// - 日付が無い・読めないときは、日付を作らない（phase: "unknown"）。
// - 今日の日付は必ず日本時間（端末の時計の地域に左右されない）。

// 動き（種類）ごとの言葉。verb は「発売」「開催」など、日付のあとに付ける言葉
export const DATE_STATUS_KINDS = Object.freeze({
  release: { verb: "発売" },
  event: { verb: "開催" },
  publish: { verb: "公開" },
  broadcast: { verb: "放送" },
  stream: { verb: "配信" },
  start: { verb: "開始" },
  appear: { verb: "出演" },
  stage: { verb: "上演" },
});

// 状態の種類（画面の札の色分け・テスト・質問AI が使う）
export const DATE_PHASE = Object.freeze({
  UPCOMING: "upcoming", // 日付の前（予定）
  TODAY: "today", // 当日（複数日の催しなら初日〜最終日のどれか）
  ONGOING: "ongoing", // 複数日の催しの途中（初日と最終日のあいだ）
  PAST: "past", // 日付の後（日付だけを言う）
  POSTPONED: "postponed", // 延期（データに書かれているときだけ）
  CANCELLED: "cancelled", // 中止（データに書かれているときだけ）
  UNKNOWN: "unknown", // 日付が無い・読めない
});

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

// 日本時間の今日（"YYYY-MM-DD"）。now を渡すとその時刻で決める（テスト用）
export function todayInJapan(now = new Date()) {
  // 日本は夏時間が無いので、UTC に9時間を足した日付が日本の日付になる（toLocaleDateString の地域設定に左右されない）
  const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

// 日付の文字を読む。"YYYY-MM-DD"（日まで）／"YYYY-MM"（月まで）／"YYYY"（年まで）。読めなければ null
//   first・last：その日付が表す最初の日と最後の日（"YYYY-MM-DD"）。月までなら月の1日と末日
export function parseStatusDate(value) {
  const text = String(value ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(text);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    return { precision: "day", first: iso, last: iso, year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  }
  m = /^(\d{4})-(\d{2})$/.exec(text);
  if (m) {
    const lastDay = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
    return { precision: "month", first: `${m[1]}-${m[2]}-01`, last: `${m[1]}-${m[2]}-${String(lastDay).padStart(2, "0")}`, year: Number(m[1]), month: Number(m[2]), day: null };
  }
  m = /^(\d{4})$/.exec(text);
  if (m) return { precision: "year", first: `${m[1]}-01-01`, last: `${m[1]}-12-31`, year: Number(m[1]), month: null, day: null };
  return null;
}

// 「2026年12月23日」「2026年12月」「2026年」。withWeekday で曜日を付ける（日までのときだけ）
export function formatStatusDate(value, { withWeekday = false } = {}) {
  const parsed = parseStatusDate(value);
  if (!parsed) return "";
  if (parsed.precision === "year") return `${parsed.year}年`;
  if (parsed.precision === "month") return `${parsed.year}年${parsed.month}月`;
  const base = `${parsed.year}年${parsed.month}月${parsed.day}日`;
  if (!withWeekday) return base;
  const weekday = WEEKDAYS[new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()];
  return `${base}（${weekday}）`;
}

// 期間の文字（同じ年・月なら後ろを短く）：「2026年6月20日〜21日」「2027年1月19日〜20日」「2026年12月31日〜2027年1月1日」
export function formatStatusRange(startValue, endValue) {
  const start = parseStatusDate(startValue);
  const end = parseStatusDate(endValue);
  if (!start) return formatStatusDate(endValue);
  if (!end || end.first === start.first || start.precision !== "day" || end.precision !== "day") return formatStatusDate(startValue);
  if (start.year !== end.year) return `${formatStatusDate(startValue)}〜${formatStatusDate(endValue)}`;
  if (start.month !== end.month) return `${formatStatusDate(startValue)}〜${end.month}月${end.day}日`;
  return `${formatStatusDate(startValue)}〜${end.day}日`;
}

// データの status を、延期・中止の印に読みかえる（データごとに書き方が少し違うので、ここでそろえる）
function readCancelState(status) {
  const text = String(status ?? "").toLowerCase();
  if (text === "postponed" || text === "延期") return DATE_PHASE.POSTPONED;
  if (text === "cancelled" || text === "canceled" || text === "中止") return DATE_PHASE.CANCELLED;
  return null;
}

// 人が確かめた「済み」の印（released／held）。このときは「予定」と言わない
function isConfirmedDone(status) {
  const text = String(status ?? "").toLowerCase();
  return text === "released" || text === "held";
}

// 公式の発表（延期・中止のとき）の形をそろえる：{ text, url }。無ければ null
function readAnnouncement(announcement) {
  if (!announcement) return null;
  if (typeof announcement === "string") return { text: announcement, url: null };
  const text = typeof announcement.text === "string" ? announcement.text : typeof announcement.note === "string" ? announcement.note : null;
  const url = typeof announcement.url === "string" && /^https:\/\//.test(announcement.url) ? announcement.url : null;
  return text || url ? { text, url } : null;
}

// 中心の関数。日付と今日から、状態・札・文を返す。
//   input.date      ：日付（"YYYY-MM-DD"／"YYYY-MM"／"YYYY"）。複数日の催しは初日
//   input.endDate   ：複数日の催しの最終日（任意）
//   input.kind      ：DATE_STATUS_KINDS の名前（release／event／publish／broadcast／stream／start）。既定は release
//   input.status    ：データの状態（"postponed"／"cancelled" のときだけ使う。それ以外は日付で決める）
//   input.announcement：延期・中止の公式の発表 { text, url }（任意）
//   input.newDate   ：延期後の日付（公式に発表されていれば。任意）
//   today           ：日本時間の今日（"YYYY-MM-DD"）。省略すると今の時刻から決める
// 返す値：
//   { phase, kind, verb, label（札。日付の後は ""）, text（画面の文）, dateText（日付の文だけ）,
//     isUpcoming, isToday, isPast, announcement, sentence（質問AI 向けの、主語の無い言い切りの文） }
export function describeDateStatus(input = {}, today = todayInJapan()) {
  const kind = DATE_STATUS_KINDS[input.kind] ? input.kind : "release";
  const { verb } = DATE_STATUS_KINDS[kind];
  const start = parseStatusDate(input.date);
  const end = parseStatusDate(input.endDate) ?? start;
  const dateText = start ? (input.endDate ? formatStatusRange(input.date, input.endDate) : formatStatusDate(input.date)) : "";
  const announcement = readAnnouncement(input.announcement);
  const base = { kind, verb, dateText, announcement, isUpcoming: false, isToday: false, isPast: false };

  // 延期・中止：日付より先に見る（中止になった公演を、日付を過ぎたからといって日付だけで言わない）
  const cancelState = readCancelState(input.status);
  if (cancelState) {
    const word = cancelState === DATE_PHASE.POSTPONED ? "延期" : "中止";
    const newDate = cancelState === DATE_PHASE.POSTPONED ? parseStatusDate(input.newDate) : null;
    const was = dateText ? `${dateText}の${verb}は` : `${verb}は`;
    const after = newDate ? `（新しい日付：${formatStatusDate(input.newDate)}）` : "";
    const source = announcement?.text ? `公式の発表：${announcement.text}` : "公式の発表による";
    return {
      ...base,
      phase: cancelState,
      label: `${verb}${word}`,
      text: `${was}${word}${after}（${source}）`,
      sentence: `${was}${word}になりました${after}（${source}）。`,
    };
  }

  if (!start) {
    return { ...base, phase: DATE_PHASE.UNKNOWN, label: "", text: `${verb}日は未登録`, sentence: `${verb}日はアプリに登録されていません。` };
  }

  // 【v460 レビュー S3】データで「発売済み」（released）・「開催済み」（held）と人が確かめたものは、どの日付の形でも「予定」と言わない
  //   （月までの日付「2027-03」で released のとき、その月のあいだ「発売予定」と出ていた）
  const confirmedDone = isConfirmedDone(input.status);
  // 日付の前：初日がまだ（月までの日付は、その月のあいだも「予定」）
  if (!confirmedDone && (today < start.first || (start.precision !== "day" && today <= end.last))) {
    const monthNote = start.precision !== "day" && today >= start.first ? `（日にちは未登録）` : "";
    return {
      ...base,
      phase: DATE_PHASE.UPCOMING,
      isUpcoming: true,
      label: `${verb}予定`,
      text: `${dateText}${verb}予定${monthNote}`,
      sentence: `${dateText}に${verb}予定です${monthNote}。`,
    };
  }
  // 当日（1日だけ）／複数日の催しの期間中
  // （月・年までの日付はどの日か分からないので「本日」「期間中」と言わない。ここへ来るのは released／held と確かめたものだけ）
  if (start.precision === "day" && today >= start.first && today <= end.last) {
    const singleDay = start.first === end.last;
    if (singleDay || today === start.first || today === end.last) {
      return {
        ...base,
        phase: DATE_PHASE.TODAY,
        isToday: true,
        label: `本日${verb}`,
        text: `本日${verb}（${dateText}）`,
        sentence: singleDay ? `今日（${formatStatusDate(input.date, { withWeekday: true })}）が${verb}日です。` : `今日は${verb}日（${dateText}）のうちの1日です。`,
      };
    }
    return {
      ...base,
      phase: DATE_PHASE.ONGOING,
      isToday: true,
      label: `${verb}期間中`,
      text: `${dateText}${verb}（${verb}期間中）`,
      sentence: `今日は${verb}期間（${dateText}）の途中です。`,
    };
  }
  // 日付の後：日付だけ。「発売済み」とは言わない
  return {
    ...base,
    phase: DATE_PHASE.PAST,
    isPast: true,
    label: "",
    text: `${dateText}${verb}`,
    sentence: `${dateText}${verb}です（${verb}日を過ぎています）。`,
  };
}

// ---- データの形ごとの入り口（同じ考え方を、データの項目名の違いだけ吸収して使う） ----

// ライブ映像（js/data/setlists.js の LIVE_VIDEO_PRODUCTS）：releaseDate・status（released／upcoming／postponed／cancelled）
//   statusAnnouncement：延期・中止のときの公式の発表 { text, url }（任意）
export function describeVideoReleaseStatus(video, today = todayInJapan()) {
  return describeDateStatus(
    { date: video?.releaseDate, kind: "release", status: video?.status, announcement: video?.statusAnnouncement, newDate: video?.newReleaseDate },
    today
  );
}

// ライブ（js/data/liveHistory.js の LIVE_EVENTS）：startDate・endDate・status（announced／held／postponed／cancelled）
//   held（人が公式の記録で確かめた）だけは「開催済み」と言ってよいので、別に印を返す（confirmedHeld）
export function describeLiveEventStatus(event, today = todayInJapan()) {
  const status = describeDateStatus(
    { date: event?.startDate, endDate: event?.endDate, kind: "event", status: event?.status, announcement: event?.statusAnnouncement, newDate: event?.newStartDate },
    today
  );
  return { ...status, confirmedHeld: event?.status === "held" };
}

// ライブの映像化（liveHistory.js の videoReleaseDate・blurayReleased）
export function describeLiveVideoStatus(event, today = todayInJapan()) {
  if (!event || typeof event.videoReleaseDate !== "string") return null;
  return describeDateStatus({ date: event.videoReleaseDate, kind: "release" }, today);
}

// 質問AI 用：主語つきの1文（例：「『Beyond "KYUN"♡』の映像は、2026年12月23日発売です（発売日を過ぎています）。」）
// 主語を name で受け取り、状態の札（label）と文（text）を返す。DOM に触れない
export function describeStatusForQa(name, input, today = todayInJapan()) {
  const status = describeDateStatus(input, today);
  const subject = name ? `${name}は、` : "";
  return { ...status, answer: `${subject}${status.sentence}` };
}

// ---- 題・期間の文に固定で書かれた「（〜予定）」を、日付で言い直す（2026-12-23 v460 auto9 追加） ----
// データの題（例：「初の東京ドーム公演（開催予定）」）は、質問AI・検索も読むのでそのまま残し、画面に出すときだけ言い直す。
//   日付の前：題は元のまま・札「開催予定」／当日：「（本日開催）」・札「本日開催」／複数日の途中：「（開催期間中）」
//   日付の後：「（日程を過ぎました・開催の記録は確認待ち）」・札「日程を過ぎました（開催の記録は確認待ち）」（開催されたとは言わない。pastScheduleText）
//   日付が無い・読めないとき：題を元のまま返す（札も付けない）
const SCHEDULED_TITLE_SUFFIX = /（([^（）]*?)予定）$/;
const VERB_TO_KIND = Object.freeze({ 開催: "event", 出演: "appear", 放送: "broadcast", 発売: "release", 公開: "publish", 配信: "stream", 開始: "start", 上演: "stage" });
// 【v460 レビュー #5】日程を過ぎた「予定」の言い方を、ここ1か所で決める（全画面で同じ文。本人が変えたいときはここだけ直す）。
//   開催・出演・放送など（催し）：「日程を過ぎました（開催の記録は確認待ち）」（動きの言葉は kind で変わる：出演・放送…）
//   発売・公開・配信（作品）：日付だけ（「2026年12月23日発売」。describeDateStatus の text）
//   どちらも、開催・発売されたとは言わない
export function pastScheduleText(kind = "event") {
  const verb = DATE_STATUS_KINDS[kind]?.verb ?? "開催";
  return `日程を過ぎました（${verb}の記録は確認待ち）`;
}
// 題の後ろに付けるとき（かっこを重ねない形）：「（日程を過ぎました・開催の記録は確認待ち）」
export function pastScheduleInline(kind = "event") {
  const verb = DATE_STATUS_KINDS[kind]?.verb ?? "開催";
  return `（日程を過ぎました・${verb}の記録は確認待ち）`;
}
export const OVERDUE_BADGE_TEXT = pastScheduleText("event");

function kindOfScheduleWord(word) {
  const match = /(開催|出演|放送|発売|公開|配信|開始|上演)$/.exec(String(word ?? ""));
  return match ? VERB_TO_KIND[match[1]] : "event";
}

// 返す値：{ title（題から「（〜予定）」を外したもの）, fullTitle（札を出せない所に使う、言い直した題）, badge（{ text, className }／null）, phase, hasSuffix }
export function describeScheduledTitle(title, { date = null, endDate = null } = {}, today = todayInJapan()) {
  const text = String(title ?? "");
  const suffix = SCHEDULED_TITLE_SUFFIX.exec(text);
  if (!suffix) return { title: text, fullTitle: text, badge: null, phase: null, hasSuffix: false };
  if (!parseStatusDate(date)) return { title: text, fullTitle: text, badge: null, phase: DATE_PHASE.UNKNOWN, hasSuffix: true };
  const base = text.slice(0, suffix.index);
  const word = suffix[1];
  const status = describeDateStatus({ date, endDate, kind: kindOfScheduleWord(word) }, today);
  if (status.isUpcoming) return { title: base, fullTitle: text, badge: { text: `${word}予定`, className: "is-scheduled" }, phase: status.phase, hasSuffix: true };
  if (status.isToday) return { title: base, fullTitle: `${base}（${status.label}）`, badge: { text: status.label, className: "is-today" }, phase: status.phase, hasSuffix: true };
  const kind = kindOfScheduleWord(word);
  return { title: base, fullTitle: `${base}${pastScheduleInline(kind)}`, badge: { text: pastScheduleText(kind), className: "is-overdue" }, phase: status.phase, hasSuffix: true };
}

// 期間の文（舞台・声の出演の yearLabel など）：「2027年1月7日から放送予定」「2027年4月放送予定」。
// 文の中の日付で言い直す（前は元のまま／当日「本日から放送（2027年1月7日）」／後「2027年1月7日から放送」）。形が合わなければ元のまま
const SCHEDULED_LABEL = /^(\d{4})年(\d{1,2})月(?:(\d{1,2})日)?(から)?(開催|出演|放送|発売|公開|配信|開始|上演)予定$/;
export function describeScheduledLabel(label, today = todayInJapan()) {
  const text = String(label ?? "");
  const m = SCHEDULED_LABEL.exec(text.trim());
  if (!m) return { text, phase: null };
  const iso = `${m[1]}-${m[2].padStart(2, "0")}${m[3] ? `-${m[3].padStart(2, "0")}` : ""}`;
  const verb = m[5];
  const status = describeDateStatus({ date: iso, kind: VERB_TO_KIND[verb] }, today);
  const from = m[4] ? "から" : "";
  if (status.isUpcoming) return { text, phase: status.phase };
  if (status.isToday) return { text: `本日${from}${verb}（${status.dateText}）`, phase: status.phase };
  return { text: `${status.dateText}${from}${verb}`, phase: status.phase };
}

// ---- 説明の文の「まだ開催前の…」「（…の予定）」を、日付で言い直す（v460 レビュー #4） ----
// 例：聖地の場面「初の東京ドーム単独公演（2027年1月19日・20日の予定）。まだ開催前の発表済み公演」
//   日付の前：元のまま／当日・期間中：「まだ…前…」を「本日開催」などに／後：「日程を過ぎました（開催の記録は確認待ち）」に。「（…の予定）」の「の予定」は外す
export const BEFORE_PHRASE = /まだ[^。、]*?前[^。]*/g;
export function hasBeforePhrase(text) {
  return /まだ[^。、]*?前/.test(String(text ?? "")) || /の予定）/.test(String(text ?? ""));
}
export function rewriteBeforePhrases(text, { date = null, endDate = null, kind = "event" } = {}, today = todayInJapan()) {
  const source = String(text ?? "");
  if (!hasBeforePhrase(source)) return source;
  const status = describeDateStatus({ date, endDate, kind }, today);
  if (status.phase === DATE_PHASE.UPCOMING || status.phase === DATE_PHASE.UNKNOWN) return source;
  const replacement = status.isToday ? status.label : pastScheduleText(kind);
  return source.replace(BEFORE_PHRASE, replacement).replace(/\s*の予定）/g, "）"); // 【v460 統合】「01-20 の予定）」の前の空白も外す
}
