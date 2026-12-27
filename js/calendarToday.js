// 「＝LOVEカレンダー」を開いたとき、今日の予定とこれからの予定をすぐ見られるようにする決まり（2026-12-27 v470・本人の依頼）。
// DOM に触れない（画面 js/calendarScreen.js とテスト tests/calendarV470.test.js から使う）。日付はすべて日本時間の「YYYY-MM-DD」の文字。
//
// 【採った案（NOTES の比較）】案A「今日より前の日を1行に折りたたむ」＋ 週の終わりに「次の週へ」の入口。
//   - 折りたたむのは「今日を含む期間」（今週の週間・今月の月間一覧）だけ。過去の週・未来の週・ほかの月はいつも通り全部出す。
//   - 月曜（月の1日）は、前の日が無いので何も折りたたまない。
//   - 今日の予定は、終わったテレビ・ラジオも含めて全部出す（同じ日の活動なので勝手に隠さない。本人の依頼 2）。
//   - きのうの深夜（24:00 以降の公式表記）の番組で、まだ終わっていないもの（実際は今日の 0:55 など）がある日は、折りたたまない
//     （公式の日付はきのうでも、実際の放送は今日。折りたたむと「今の番組」が見えなくなるため）。
//   - 折りたたみは画面の見せ方だけ。元の予定は消さない（画像で保存は、いつも通り週・月の全部を描く）。
import { addDays, actualStartOf } from "./calendarCore.js";
import { buildAgenda, agendaCount, shortDateJa, weekRange } from "./calendarViews.js";

// 「12/21」（曜日なし。折りたたみの1行は短く）
function monthDay(date) {
  const [, month, day] = String(date).split("-").map(Number);
  return `${month}/${day}`;
}

// その日に「きのうの深夜の番組で、まだ終わっていないもの」があるか（実際の放送日が今日以降・放送が終わっていない）
export function hasPendingLateNight(day, today) {
  return (day?.items ?? []).some((item) => {
    const start = item.time?.start;
    if (!start || Number(start.slice(0, 2)) < 24) return false;
    if (item.phase === "ended") return false;
    return actualStartOf(day.date, start).date >= today;
  });
}

// 期間（週・月）の日の並び（buildAgenda の戻り値）を、「折りたたむ前の日」と「出す日」に分ける。
// 戻り値：{ fold: 折りたたむか, pastDays, shownDays, pastCount（折りたたんだ予定の件数）, from, to（折りたたむ日の範囲）, label }
//   fold が false のときは shownDays に全部の日が入る（いつも通り）
export function splitPastDays(days, { today, from, to }) {
  const list = days ?? [];
  const none = { fold: false, pastDays: [], shownDays: list, pastCount: 0, from: null, to: null, label: "" };
  if (!today || !from || !to || today < from || today > to || today === from) return none;
  // 折りたたむ最後の日：きのう。ただし、きのうに「まだ終わっていない深夜の番組」があれば、きのうは出す（おととい まで折りたたむ）
  const yesterday = addDays(today, -1);
  const yesterdayDay = list.find((day) => day.date === yesterday);
  const foldTo = yesterdayDay && hasPendingLateNight(yesterdayDay, today) ? addDays(today, -2) : yesterday;
  if (foldTo < from) return none;
  const pastDays = list.filter((day) => day.date <= foldTo);
  const shownDays = list.filter((day) => day.date > foldTo);
  const pastCount = agendaCount(pastDays);
  const range = from === foldTo ? monthDay(from) : `${monthDay(from)}〜${monthDay(foldTo)}`;
  return { fold: true, pastDays, shownDays, pastCount, from, to: foldTo, label: `${range} の過去の予定（${pastCount}件）` };
}

// 今日の日が並びに無ければ入れる（絞り込み中の週間・月間一覧は「予定のある日」だけなので、今日の行が消えてしまう）
export function withTodayDay(days, { today, from, to }) {
  const list = [...(days ?? [])];
  if (!today || today < from || today > to || list.some((day) => day.date === today)) return list;
  list.push({ date: today, isToday: true, isPast: false, items: [] });
  return list.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// 今日の日に予定が無いときの一言（絞り込み中は「この条件に合う」を付ける。予定が無かったと言い切らない言い方は、ほかの0件と同じ）
export function todayEmptyText({ filtered = false } = {}) {
  return filtered ? "今日は、この条件に合う予定はありません" : "今日の予定はありません";
}

// 週の終わりの「次の週へ」の入口（本人の依頼：日曜は今日の予定しか見えないので、明日以降の予定への入口を）。
// 戻り値：{ from, to, count, title, sub, ariaLabel }。title は、今週の日曜（今日が週の最後の日）だけ「明日以降の予定を見る」
export function nextWeekJump(events, { anchor, today, filter = {}, now = new Date() }) {
  const current = weekRange(anchor);
  const from = addDays(current.from, 7);
  const to = addDays(from, 6);
  const count = agendaCount(buildAgenda(events, { from, to, filter, today, now }));
  const sundayToday = today === current.to;
  const title = sundayToday ? "明日以降の予定を見る" : "次の週の予定を見る";
  const sub = `${shortDateJa(from)}〜${shortDateJa(to)}・${count}件`;
  return { from, to, count, title, sub, ariaLabel: `${title}（${sub}）` };
}

// ---- 今日はイコラブの何の日？の小さなカード（カレンダーの上） ----
// result：js/onThisDayData.js の eventsOnDay(month, day, { year, now }) の戻り値（今日の月日）。読めなかったときは null。
// 戻り値：{ mode: "past" | "today" | "none" | "unknown", when, title, date（"2023年12月27日"）, more, videoId, action, ariaLabel }
//   - past：去年までの同じ日の出来事（行われたもの）。代表の1件だけ。残りは「ほかN件」で、シートで全部見る
//   - today：今年の今日の公式の分（発売日・開催日など。js/onThisDay.js の todayTitleOf で「…の発売日」と言う）
//   - none：アプリの記録に、この日の出来事が無い（「何も無かった」とは言わない）
//   - unknown：まだ読めていない・読めなかった（記録が無いとも言わない）
// 記念日を作らない：データにある出来事だけを出す。
export function otdCardModel(result, { month, day, todayTitleOf = (event) => event.title, pickTodayEvent = () => null } = {}) {
  const dateHead = `${month}月${day}日`;
  if (!result) return { mode: "unknown", head: dateHead, when: "", title: `${dateHead}の過去の出来事を調べられます`, date: "", more: "", videoId: null, action: "開く ›", ariaLabel: `今日はイコラブの何の日？ ${dateHead}。開く` };
  const past = result.past ?? [];
  const representative = result.representative ?? null;
  const todayEvent = pickTodayEvent(result.today);
  if (representative) {
    const moreCount = past.length - 1 + (todayEvent ? 1 : 0);
    const more = moreCount > 0 ? `ほか${moreCount}件` : "";
    const [y, m, d] = String(representative.date).split("-").map(Number);
    const date = `${y}年${m}月${d}日`; // 出来事の本当の日付（2月29日の出来事を平年の2月28日に出すときも、本当の日付を書く）
    return {
      mode: "past",
      head: dateHead,
      when: representative.yearsAgoLabel,
      title: representative.title,
      date,
      year: y, // カードには年だけ添える（「5年前の今日（2021年）」。月日は今日と同じなので、狭い画面で題を長く見せる）
      more,
      videoId: representative.kind === "publish" && representative.videoId ? representative.videoId : null,
      action: "すべて見る ›",
      ariaLabel: `今日はイコラブの何の日？ ${representative.yearsAgoLabel}（${date}）、${representative.title}${more ? `、${more}` : ""}。過去の出来事をすべて見る`,
    };
  }
  if (todayEvent) {
    const title = todayTitleOf(todayEvent);
    return { mode: "today", head: dateHead, when: "今日", title, date: "", more: "", videoId: null, action: "すべて見る ›", ariaLabel: `今日はイコラブの何の日？ 今日、${title}。すべて見る` };
  }
  return {
    mode: "none",
    head: dateHead,
    when: "",
    title: "この日の出来事は、まだアプリにありません",
    date: "",
    more: "",
    videoId: null,
    action: "ほかの日を見る ›",
    ariaLabel: `今日はイコラブの何の日？ ${dateHead}の出来事は、まだアプリにありません。ほかの日を見る`,
  };
}
