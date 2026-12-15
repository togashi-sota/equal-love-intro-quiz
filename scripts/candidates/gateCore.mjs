// 定期実行の gate の判定（2026-12-08 v444 ops・本番には未適用の候補）
//
// 前の候補（v438〜v443）：公開中の auto-feed.json の作成時刻（generatedAt）が12時間以内なら、定期実行は何もしない。
// 問題：YouTube だけ取れて NEWS・カレンダーが失敗した日も、索引（auto-feed.json）は新しく作られて公開される。
//       そのため「索引が新しい＝今日は更新済み」と判断し、予備の定期実行（06:47 JST）まで止めてしまい、失敗した情報源を取り直す機会が無くなる。
// この判定：情報源ごと（NEWS・DISCOGRAPHY・カレンダー・YouTube）に「最後の成功が12時間以内・今回の取得が成功・データに異常が無い」を全部見る。
//          どれか1つでも古い・失敗・異常・読めない なら「止めない（動かす）」。止めるのは全部が新しく正常だと分かったときだけ。
//
// 入力は公開中のファイル（auto-feed.json・official-news.json・official-schedule.json・youtube-appearances.json）を読んだもの。
// 読めなかったファイルは null を渡す（＝分からない → 動かす）。ブラウザ（tests.html）でも Node でも動く（Node の部品は使わない）。

export const GATE_FRESH_HOURS = 12;

// 情報源（auto-feed.json の sources の名前）
export const GATE_SOURCES = Object.freeze(["news", "discography", "calendar", "youtube"]);

// 件数の下限（公開中のデータがこれより少なければ「異常」として動かす）。
// 2026-12-08 の公開中のデータ：NEWS 100件・カレンダー 5,812件・YouTube 312本。下限はその約3分の1以下にした。
// 取得の手順自体にも「前より急に減ったら公開しない」の検査がある（NEWS 0.9・YouTube 0.8・DISCOGRAPHY 0.5）。ここは、それをすり抜けた場合の二重の守り
export const GATE_MIN_COUNTS = Object.freeze({ newsItems: 30, calendarEvents: 1000, youtubeVideos: 100 });

const HOUR = 36e5;

function ageHours(iso, nowMs) {
  const t = Date.parse(iso ?? "");
  if (Number.isNaN(t)) return null;
  return (nowMs - t) / HOUR;
}

// 【v452 ops・長期の模擬で見つけた穴】「12時間以内」だけだと、前の日の夜（push・手動の実行）のデータで、
// 次の朝の定期実行（03:23・予備の 06:47）が両方止まり、その日の更新が丸1日遅れる。
// また、朝の1回目が「公開しない」で終わったときも、前の夜のデータが新しく見えて予備の実行まで止まり、取り返せない。
// そこで「新しい」は、12時間以内に加えて「今日（日本時間）の 03:00 より後に取ったもの」とする（定期の最初の時刻 03:23 の少し前）。
export const GATE_DAY_START_JST_HOUR = 3;
export function gateDayStartMs(nowMs) {
  const jst = new Date(nowMs + 9 * HOUR);
  let start = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate(), GATE_DAY_START_JST_HOUR) - 9 * HOUR;
  if (start > nowMs) start -= 24 * HOUR; // 日本時間の 0〜3時は、前の日の 03:00 から
  return start;
}

function isFresh(iso, nowMs, hours = GATE_FRESH_HOURS) {
  const age = ageHours(iso, nowMs);
  if (age === null || age < -0.25 || age >= hours) return false; // 時計の小さなずれ（15分）は許す
  return Date.parse(iso) >= gateDayStartMs(nowMs);
}

// 日本時間の「今月」「来月」（YYYY-MM）
export function jstMonths(nowMs) {
  const jst = new Date(nowMs + 9 * HOUR);
  const y = jst.getUTCFullYear();
  const m = jst.getUTCMonth() + 1;
  const next = m === 12 ? [y + 1, 1] : [y, m + 1];
  const key = (yy, mm) => `${yy}-${String(mm).padStart(2, "0")}`;
  return { current: key(y, m), next: key(next[0], next[1]) };
}

function eventDates(event) {
  return Array.isArray(event?.dates) ? event.dates : Array.isArray(event?.d) ? event.d : [];
}

// 判定。返り値：{ skip, reasons（動かす理由。空なら止める）, checks（見たものの一覧） }
export function decideGate({ eventName, feed = null, news = null, calendar = null, youtube = null, now = new Date() } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const reasons = [];
  const checks = [];
  const fail = (text) => reasons.push(text);
  const ok = (text) => checks.push(text);

  if (eventName !== "schedule") {
    return { skip: false, reasons: [`合図が定期実行ではない（${eventName || "不明"}）：いつも動かす`], checks };
  }

  // 1. 索引そのもの
  if (!feed || typeof feed !== "object") fail("自動取得の索引（auto-feed.json）が読めない");
  else if (!isFresh(feed.generatedAt, nowMs)) fail(`自動取得の索引が古い（作成 ${feed.generatedAt ?? "不明"}）`);
  else ok(`索引は ${ageHours(feed.generatedAt, nowMs).toFixed(1)} 時間前に作られた`);

  // 2. 情報源ごとの状態（索引の sources）
  const sources = feed && typeof feed.sources === "object" && feed.sources ? feed.sources : null;
  for (const name of GATE_SOURCES) {
    const source = sources?.[name];
    const label = source?.label ?? name;
    if (!source) { fail(`${label}：索引に状態が無い`); continue; }
    if (source.ok !== true) { fail(`${label}：前回の取得が失敗（${source.error ?? "理由不明"}）`); continue; }
    if (Number(source.consecutiveFailures) > 0) { fail(`${label}：失敗が ${source.consecutiveFailures} 回続いている`); continue; }
    if (!isFresh(source.lastSuccessAt, nowMs)) { fail(`${label}：最後の成功が古い（${source.lastSuccessAt ?? "まだ無い"}）`); continue; }
    ok(`${label}：成功 ${ageHours(source.lastSuccessAt, nowMs).toFixed(1)} 時間前`);
  }

  // 3. 公開中のデータそのもの（索引と別に確かめる。索引だけ新しく、データが前のまま入れ直されていることがある）
  if (!news || typeof news !== "object") fail("公式 NEWS のデータ（official-news.json）が読めない");
  else {
    if (!isFresh(news.fetchedAt, nowMs)) fail(`公式 NEWS のデータが古い（取得 ${news.fetchedAt ?? "不明"}）`);
    if (news.lastAttempt && news.lastAttempt.ok === false) fail(`公式 NEWS：最後の取得が失敗（${news.lastAttempt.error ?? "理由不明"}）`);
    if (news.lastAttempt?.discographyError) fail(`公式 DISCOGRAPHY：${news.lastAttempt.discographyError}`);
    const count = Array.isArray(news.items) ? news.items.length : 0;
    if (count < GATE_MIN_COUNTS.newsItems) fail(`公式 NEWS の件数が少なすぎる（${count}件・下限 ${GATE_MIN_COUNTS.newsItems}）`);
    else ok(`NEWS ${count}件`);
  }

  if (!calendar || typeof calendar !== "object") fail("カレンダーのデータ（official-schedule.json）が読めない");
  else {
    if (!isFresh(calendar.fetchedAt, nowMs)) fail(`カレンダーのデータが古い（取得 ${calendar.fetchedAt ?? "不明"}）`);
    if (calendar.lastAttempt && calendar.lastAttempt.ok === false) fail(`カレンダー：最後の取得が失敗（${calendar.lastAttempt.error ?? "理由不明"}）`);
    const events = Array.isArray(calendar.events) ? calendar.events : [];
    if (events.length < GATE_MIN_COUNTS.calendarEvents) fail(`カレンダーの予定の数が少なすぎる（${events.length}件・下限 ${GATE_MIN_COUNTS.calendarEvents}）`);
    const { current, next } = jstMonths(nowMs);
    const monthStamp = calendar.months?.[current];
    if (!isFresh(monthStamp, nowMs)) fail(`カレンダー：今月（${current}）の取得が古い（${monthStamp ?? "無い"}）`);
    const near = events.filter((event) => eventDates(event).some((date) => String(date).startsWith(current) || String(date).startsWith(next))).length;
    if (near === 0) fail(`カレンダー：今月と来月（${current}・${next}）の予定が0件（取得の異常の疑い）`);
    else ok(`カレンダー ${events.length}件（今月・来月 ${near}件）`);
  }

  if (!youtube || typeof youtube !== "object") fail("YouTube のデータ（youtube-appearances.json）が読めない");
  else {
    if (!isFresh(youtube.fetchedAt, nowMs)) fail(`YouTube のデータが古い（取得 ${youtube.fetchedAt ?? "不明"}）`);
    const count = Array.isArray(youtube.videos) ? youtube.videos.length : 0;
    if (count < GATE_MIN_COUNTS.youtubeVideos) fail(`YouTube の動画の数が少なすぎる（${count}本・下限 ${GATE_MIN_COUNTS.youtubeVideos}）`);
    else ok(`YouTube ${count}本`);
  }

  return { skip: reasons.length === 0, reasons, checks };
}

// 実行のまとめ（Summary）に書く文
export function describeGate(result) {
  const lines = [];
  if (result.skip) lines.push("gate：すべての情報源が12時間以内に正常に取得できているので、この定期実行は何もしない");
  else lines.push("gate：更新を動かす。理由：");
  result.reasons.forEach((reason) => lines.push(`- ${reason}`));
  if (result.checks.length) lines.push(`（確かめたもの：${result.checks.join("／")}）`);
  return lines.join("\n");
}
