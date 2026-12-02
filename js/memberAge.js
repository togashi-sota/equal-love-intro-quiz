// メンバーの年齢（2026-12-02新設・本人の依頼 R13）。生年月日から、その日の年齢を計算する（年齢は保存しない）。
// 個人ページ（js/membersScreen.js）・質問AI（js/qaEngine.js）・カレンダーの誕生日（js/calendarModel.js）が同じ計算を使う。
//
// 【決まり】
// - 日付は日本時間の「YYYY-MM-DD」の文字で比べる（端末の時間帯で1日ずれないように）
// - 誕生日の当日に1歳増える（前日はまだ前の年齢）
// - 2月29日生まれ：うるう年でない年は3月1日に1歳増える（日本の「年齢計算ニ関スル法律」の考え方と同じ結果）
// - 生年月日が無い・形が正しくない・未来の日付 → null（適当な年齢を出さない）
// DOM に触れるのは refreshAgeElements だけ（ページを開いたまま日付が変わったときの更新）。

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(text) {
  const match = DATE_PATTERN.exec(String(text ?? ""));
  if (!match) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text;
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// 日本時間の今日（YYYY-MM-DD）
export function japanTodayIso(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// その年に1歳増える日（2月29日生まれは、うるう年でない年は3月1日）
export function birthdayInYear(birthday, year) {
  if (!isValidIsoDate(birthday)) return null;
  const [, month, day] = birthday.split("-").map(Number);
  if (month === 2 && day === 29 && !isLeapYear(year)) return `${year}-03-01`;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// today（YYYY-MM-DD・日本時間）の時点の年齢。分からなければ null
export function computeAge(birthday, today) {
  if (!isValidIsoDate(birthday) || !isValidIsoDate(today) || today < birthday) return null;
  const birthYear = Number(birthday.slice(0, 4));
  const year = Number(today.slice(0, 4));
  return year - birthYear - (today < birthdayInYear(birthday, year) ? 1 : 0);
}

export function formatAge(age) {
  return Number.isInteger(age) && age >= 0 ? `${age}歳` : null;
}

// 画面の [data-age-birthday] の要素を、今日の年齢に書き直す（ページを開いたまま誕生日を迎えたとき用）
export function refreshAgeElements(root, today) {
  if (!root?.querySelectorAll) return 0;
  let changed = 0;
  root.querySelectorAll("[data-age-birthday]").forEach((element) => {
    const text = formatAge(computeAge(element.dataset.ageBirthday, today));
    if (text && element.textContent !== text) {
      element.textContent = text;
      changed += 1;
    }
  });
  return changed;
}

// 日付が変わったら書き直す（1分ごとに日付だけを比べる軽い確認＋アプリに戻ったとき）。止める関数を返す
export function startAgeAutoRefresh(root, { now = () => new Date(), intervalMs = 60000 } = {}) {
  let lastDay = japanTodayIso(now());
  const check = () => {
    const today = japanTodayIso(now());
    if (today === lastDay) return;
    lastDay = today;
    refreshAgeElements(root, today);
  };
  const timer = setInterval(check, intervalMs);
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      lastDay = "";
      check();
    }
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
