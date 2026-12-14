// 質問AI：アプリのデータにあるのに、答え方が無かった事実（2026-12-02新設・R17 本人の依頼「既存データをもっと活用する」）。DOM に触れない。
// 1つの関数が1つの種類の質問を受け持つ。当てはまらなければ null（ほかの答え方に任せる）。データに無いことは推測しない。
//  - 個人活動の任期・終わるまでの日数（「さいたま観光大使の任期が終わるまで、あと何日？」）
//  - 期間の中で誕生日だったメンバーの年齢（「先週誕生日だったメンバーは何歳になった？」）
//  - ツアーの公演数（年表の「全18公演」の記載）
//  - ライブの日ごとの曲の違い（「1日目にあって2日目になかった曲」）
//  - グループ・曲の数（結成したときの人数・卒業のあとの人数・表題曲の数）
//  - 登録していない数（SNS のフォロワー数など）は、はっきり「登録していない」と答える
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { ANNIVERSARY_EVENTS } from "./data/anniversaryHistory.js";
import { computeAge } from "./memberAge.js";
import { resolveDateRange } from "./calendarModel.js";
import { matchLiveShows, LIVE_SHOWS, describeShow } from "./qaLiveShows.js";
import { normalizeTerm, splitAfterMaru } from "./qaText.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { scheduleOf } from "./qaRefs.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { COMMERCIALS } from "./data/commercials.js";
import { makeResultSet, songItems } from "./qaResultSet.js";
import { SONG_RECORDS } from "./data/cdSales.js";

const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : m ? `${y}年${m}月` : y ? `${y}年` : "";
};
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const source = (label) => ({ label, checkedAt: null, urls: [] });
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

export function answerMoreFacts(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  return answerUnregisteredCounts(raw)
    ?? answerShowAttendance(raw)
    ?? answerShowAnnouncements(raw)
    ?? answerActivityCountdown(parsed, raw, today)
    ?? answerBirthdaysInRange(parsed, raw, today)
    ?? answerTourShowCount(raw)
    ?? answerDayDifference(raw)
    ?? answerGroupCounts(parsed, raw)
    ?? answerMemberStats(parsed, raw, today)
    ?? answerGraduationOrder(parsed, raw)
    ?? answerFirstStage(raw)
    ?? answerActivitySchedule(parsed, raw)
    ?? answerOtherGroupWorks(raw)
    ?? answerSameAttributeAs(parsed, raw)
    ?? answerSongRepeats(parsed, raw)
    ?? answerSongPositionOnDate(parsed, raw)
    ?? answerTourStartEnd(raw)
    ?? answerFirstOneMan(raw)
    ?? answerBrandRepeats(parsed, raw)
    ?? answerMemberYoutubeChannel(parsed, raw)
    ?? answerReleaseDays(parsed, raw, today)
    ?? answerBirthdayDays(parsed, raw, today)
    ?? answerGroupDays(raw, today)
    ?? answerNextBirthdayDays(parsed, raw, today)
    ?? answerStreamingRecord(parsed, raw)
    ?? answerCouplingSongs(parsed, raw)
    ?? answerShowWeekday(raw);
}

// SNS のフォロワー数・登録者数・再生回数は登録していない（ほかの記録を代わりに出さない）
function answerUnregisteredCounts(raw) {
  if (!/フォロワー|登録者数|チャンネル登録者|再生回数|再生数|いいね(の)?数/.test(raw)) return null;
  if (/出演図鑑|何本|動画の数/.test(raw)) return null;
  return make("notFound", "unregisteredCount", { reason: "noData", text: "SNS のフォロワー数・登録者数・再生回数などの数は、アプリに登録していません（変わり続ける数のため）。", details: ["公式の SNS・YouTube のページで確かめてください。"] });
}

// ライブの日の年表の文（動員・発表）。ライブの期間の日付の、年表（記念日の記録・出来事）の文
function historyTextsOfShow(show) {
  const from = show.startDate;
  const to = show.endDate ?? show.startDate;
  return ANNIVERSARY_EVENTS.filter((entry) => entry.date && entry.date >= from && entry.date <= to).map((entry) => ({ title: entry.title, text: entry.description ?? "" }));
}
const sentencesWith = (text, pattern) => splitAfterMaru(String(text ?? "")).filter((sentence) => pattern.test(sentence)).map((sentence) => sentence.trim());

// 動員（「横浜スタジアム公演には何人来た？」）：年表に動員の記載があるときだけ。会場の収容人数（キャパ）は登録していない
function answerShowAttendance(raw) {
  if (!/何人(来|入|集|動員|が来|見に)|動員(数|した)?|観客(数)?|来場者|お客さん(は|何人)/.test(raw) || /キャパ|収容/.test(raw)) return null;
  const { shows } = matchLiveShows(raw.replace(/何人(来|入|集|動員|が来|見に)[^？?]*|動員(数|した)?|観客(数)?|来場者|お客さん/g, " "));
  if (shows.length !== 1) return null;
  const lines = historyTextsOfShow(shows[0]).flatMap((entry) => sentencesWith(entry.text, /動員|人が来場|人を集め/));
  if (!lines.length) return null;
  return make("answer", "showAttendance", { text: `「${shows[0].title}」の動員は、年表に「${lines[0]}」と記載されています。`, details: lines.slice(1, 3), selectedLiveId: shows[0].key, evidence: [source("＝LOVE の年表（記念日の記録）")] });
}

// ライブで発表されたこと（「その公演で発表されたことは？」）：ライブの日の年表の、発表の文
function answerShowAnnouncements(raw) {
  // 「何が発表された？」と聞いているときだけ（「〜が発表されたのはどのライブ？」は別の答え方）
  // 【R18】「東京ドーム公演が発表されたライブの会場は？」：発表があったライブを聞いている（別の答え方）
  const liveInContext = /(その|この)(ライブ|公演|コンサート)|公演中|ライブ中|ライブで|コンサートで/.test(raw);
  if (!/発表(された|されたこと|があった|したこと)|何が発表/.test(raw) || /どのライブ|どの公演|どこで|いつ|どのコンサート/.test(raw) || (!liveInContext && /発表(された|があった|した)(ライブ|公演|コンサート)/.test(raw))) return null;
  const { shows } = matchLiveShows(raw.replace(/発表(された|されたこと|があった|したこと)?|何が|こと/g, " "));
  if (shows.length !== 1) return null;
  const lines = historyTextsOfShow(shows[0]).flatMap((entry) => sentencesWith(`${entry.title}。${entry.text}`, /発表/));
  if (!lines.length) return make("notFound", "showAnnouncements", { reason: "noData", handled: ["announced"], text: `「${shows[0].title}」で発表されたことは、年表に登録されていません。`, selectedLiveId: shows[0].key });
  return make("answer", "showAnnouncements", { handled: ["announced"], text: `「${shows[0].title}」では、年表によると次のことが発表されました：${lines.slice(0, 3).join("")}`, selectedLiveId: shows[0].key, evidence: [source("＝LOVE の年表（記念日の記録）")] });
}

// 個人活動の終わり（任期）まで、あと何日（終わりの日が登録されているときだけ）
function answerActivityCountdown(parsed, raw, today) {
  if (!/あと何日|まで何日|何日後|残り何日/.test(raw) || !/任期|終わる|終了|満了/.test(raw)) return null;
  const memberIds = parsed.memberIds;
  const pool = [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES].filter((activity) => !memberIds.length || memberIds.includes(activity.memberId) || (activity.relatedMemberIds ?? []).some((id) => memberIds.includes(id)));
  const text = normalizeTerm(raw);
  const hits = pool.filter((activity) => {
    const core = normalizeTerm(String(activity.title).replace(/[「」『』（）()]/g, " ").split(/\s+/).find((word) => word.length >= 3) ?? "");
    return core.length >= 3 && text.includes(core);
  });
  if (hits.length !== 1) return null;
  const activity = hits[0];
  if (!activity.endDate) return make("notFound", "activityCountdown", { reason: "noData", text: `「${activity.title}」の終わりの日は、アプリに登録されていません。`, evidence: [source("個人活動の記録")] });
  const days = daysBetween(today, activity.endDate);
  if (days < 0) return make("answer", "activityCountdown", { text: `「${activity.title}」は${fmt(activity.endDate)}に終わっています。`, evidence: [source("個人活動の記録")] });
  return make("answer", "activityCountdown", { handled: ["countdown"], text: `「${activity.title}」の終わり（${fmt(activity.endDate)}）まで、あと${days}日です（${fmt(today)}から数えて）。`, refs: [{ type: "activity", id: activity.id }], evidence: [source("個人活動の記録（任期の終わりの日）")] });
}

// 期間の中で誕生日だったメンバー（「先週誕生日だったメンバーは何歳になった？」）
function answerBirthdaysInRange(parsed, raw, today) {
  if (!/誕生日/.test(raw) || !/(先週|今週|来週|先月|今月|来月)/.test(raw) || parsed.memberIds.length) return null;
  if (!/誰|メンバー|何歳|人/.test(raw)) return null;
  const range = resolveDateRange(raw, today);
  if (!range?.from || !range?.to) return null;
  const years = [...new Set([range.from.slice(0, 4), range.to.slice(0, 4)])];
  const hits = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday).flatMap((member) => years.map((year) => ({ member, date: `${year}${member.birthday.slice(4)}` }))).filter(({ date }) => date >= range.from && date <= range.to).sort((a, b) => a.date.localeCompare(b.date));
  // 「何人？」と人数を聞かれたら、0人でも答えにする（メンバーの誕生日は全員分が登録されているため）
  const asksCount = /何人|人数/.test(raw);
  if (!hits.length && asksCount) return make("answer", "birthdaysInRange", { handled: ["birthdayOnDate"], text: `${range.label}が誕生日の今のメンバーは、0人です（いません）。`, answerCount: 0, evidence: [source("メンバーのデータ（誕生日）")] });
  if (!hits.length) return make("notFound", "birthdaysInRange", { reason: "noData", text: `${range.label}に誕生日のメンバーはいません（今のメンバー）。`, evidence: [source("メンバーのデータ（誕生日）")] });
  return make("answer", "birthdaysInRange", {
    handled: ["ageAtDate", "birthdayOnDate"],
    text: (asksCount ? `${range.label}が誕生日の今のメンバーは、${hits.length}人です。` : "") + hits.map(({ member, date }) => `${member.name}は${fmt(date)}の誕生日で${computeAge(member.birthday, date)}歳に${date <= today ? "なりました" : "なります"}。`).join(""),
    answerMemberIds: hits.map(({ member }) => member.id),
    evidence: [source("メンバーのデータ（誕生日）")],
  });
}

// ツアーの公演数（年表の記載「全18公演」）
function answerTourShowCount(raw) {
  if (!/何公演|公演数|全部で何/.test(raw) || !/ツアー/.test(raw)) return null;
  const anniversary = /(\d{1,2})周年/.exec(raw)?.[1];
  const words = (raw.match(/[A-Za-z]{3,}|[ァ-ヶー]{3,}/g) ?? []).filter((word) => !/ツアー|ライブ/.test(word)).map(normalizeTerm);
  const hits = ANNIVERSARY_EVENTS.filter((entry) => /全\s*\d+\s*公演/.test(`${entry.title} ${entry.description ?? ""}`) && /ツアー|TOUR/i.test(`${entry.title} ${entry.description ?? ""}`)).filter((entry) => {
    const text = normalizeTerm(`${entry.title} ${entry.description ?? ""}`);
    return (anniversary ? text.includes(normalizeTerm(`${anniversary}周年`)) || text.includes(normalizeTerm(`${anniversary}th`)) : true) && words.every((word) => text.includes(word));
  });
  if (hits.length !== 1) return null;
  const count = /全\s*(\d+)\s*公演/.exec(`${hits[0].title} ${hits[0].description ?? ""}`)[1];
  return make("answer", "tourShowCount", { text: `そのツアーは全${count}公演です（年表の「${hits[0].title.replace(/[「」]/g, "")}」の記載）。`, details: [hits[0].description ?? ""].filter(Boolean).map((text) => text.slice(0, 120)), evidence: [source("＝LOVE の年表（記念日の記録）")] });
}

// ライブの日ごとの曲の違い（「6周年コンサートで、1日目にあって2日目になかった曲は？」）
function answerDayDifference(raw) {
  const pattern = /(1日目|初日|DAY\s*1)(に|には|で)(あって|やって|歌って)(.{0,6}?)(2日目|DAY\s*2|最終日)(に|には|で)(は)?(なかった|ない|やらなかった|歌わなかった)/i;
  const reverse = /(2日目|DAY\s*2|最終日)(に|には|で)(あって|やって|歌って)(.{0,6}?)(1日目|初日|DAY\s*1)(に|には|で)(は)?(なかった|ない|やらなかった|歌わなかった)/i;
  const match = pattern.exec(raw) ?? reverse.exec(raw);
  if (!match) return null;
  const { shows } = matchLiveShows(raw.replace(match[0], " "));
  if (shows.length !== 1) return null;
  const show = shows[0];
  const perfs = show.perfs.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (perfs.length < 2 || show.unverified.length) return make("notFound", "dayDifference", { reason: "noData", text: `「${show.title}」は、2日とも曲順が登録されていないため、日ごとの違いを確かめられません。`, evidence: [source("ライブのセットリスト（曲順の記録）")] });
  const firstIsBase = pattern.test(raw);
  const [base, other] = firstIsBase ? [perfs[0], perfs.at(-1)] : [perfs.at(-1), perfs[0]];
  const songsOf = (perf) => perf.items.filter((item) => item.order > 0 && !item.referenceOnly);
  const otherIds = new Set(songsOf(other).map((item) => item.songId ?? item.title));
  const only = songsOf(base).filter((item) => !otherIds.has(item.songId ?? item.title));
  const label = (perf) => `${perf.dayLabel ?? fmt(perf.date)}（${fmt(perf.date)}）`;
  if (!only.length) return make("answer", "dayDifference", { text: `「${show.title}」で、${label(base)}にあって${label(other)}になかった曲はありません（曲順の記録）。`, evidence: [source("ライブのセットリスト（曲順の記録）")] });
  return make("answer", "dayDifference", {
    text: `「${show.title}」で、${label(base)}にあって${label(other)}になかった曲は、${only.map((item) => `「${item.title}」`).join("・")}です（曲順の記録）。`,
    details: only.map((item) => `${label(base)} ${item.order}曲目：${item.title}`),
    resultSet: null,
    answerSongId: only.length === 1 ? only[0].songId ?? null : null,
    selectedLiveId: show.key,
    evidence: [source("ライブのセットリスト（曲順の記録）")],
  });
}

// メンバーの数の計算（平均年齢・一番年上と一番年下の差・ある日の年齢・誕生日の月・誕生日の曜日・1年で一番早い誕生日）
const DEBUT_DATE = CD_BONUS_WORKS.find((work) => work.workId === "single-01")?.releaseDate ?? null;
const FORMED_DATE = "2017-04-29";
const weekdayOf = (date) => "日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()];
function answerMemberStats(parsed, raw, today) {
  const active = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday);
  const evidence = [source("メンバーのデータ（生年月日）から計算")];
  if (/平均年齢|年齢の平均/.test(raw) && !parsed.memberIds.length) {
    const ages = active.map((member) => computeAge(member.birthday, today));
    const mean = Math.round((ages.reduce((sum, age) => sum + age, 0) / ages.length) * 10) / 10;
    return make("answer", "memberStats", { text: `今のメンバー${ages.length}人の平均年齢は${mean}歳です（${fmt(today)}の年齢で計算）。`, details: active.map((member) => `${member.name}：${computeAge(member.birthday, today)}歳`), evidence });
  }
  if (/(一番|いちばん|最)年上/.test(raw) && /(一番|いちばん|最)年下/.test(raw) && /何歳差|歳差|差/.test(raw)) {
    const sorted = active.slice().sort((a, b) => a.birthday.localeCompare(b.birthday));
    const [older, younger] = [sorted[0], sorted.at(-1)];
    const gap = computeAge(older.birthday, today) - computeAge(younger.birthday, today);
    return make("answer", "memberStats", { handled: ["ageDiff"], text: `今のメンバーで一番年上の${older.name}（${computeAge(older.birthday, today)}歳）と一番年下の${younger.name}（${computeAge(younger.birthday, today)}歳）は、今${gap}歳差です。`, answerMemberIds: [older.id, younger.id], evidence });
  }
  // 「デビューした日、齋藤樹愛羅は何歳だった？」
  const atEvent = /デビュー(した|の)(日|とき|時)/.test(raw) ? { date: DEBUT_DATE, label: "デビューした日" } : /結成(した|の)(日|とき|時)/.test(raw) ? { date: FORMED_DATE, label: "結成した日" } : null;
  if (atEvent?.date && parsed.memberIds.length === 1 && /何歳/.test(raw)) {
    const member = MEMBERS.find((entry) => entry.id === parsed.memberIds[0]);
    const age = computeAge(member?.birthday, atEvent.date);
    if (Number.isInteger(age)) return make("answer", "memberStats", { handled: ["ageAtDate"], text: `${atEvent.label}（${fmt(atEvent.date)}）、${member.name}は${age}歳でした。`, answerMemberId: member.id, evidence });
  }
  // 「2027年1月に誕生日を迎えるメンバーは何人？」
  // 【R18】「1月か2月が誕生日」のように月が2つ以上なら、ここでは答えない（2つの月の答え方に任せる）
  const month = /(\d{1,2})月(か|と|または|や|、)\s*(\d{1,2})月/.test(raw) ? null : /(?:(20\d{2})年)?\s*(\d{1,2})月(に|が)?(誕生日|生まれ)/.exec(raw);
  if (month && /誕生日を迎える|誕生日が来る|誕生日の|誕生日なのは|生まれの/.test(raw) && /何人|誰|メンバー/.test(raw) && !parsed.memberIds.length && !/年生まれ/.test(raw)) {
    const hits = active.filter((member) => Number(member.birthday.slice(5, 7)) === Number(month[2]));
    return make("answer", "memberStats", { text: `${month[1] ? `${month[1]}年` : ""}${Number(month[2])}月に誕生日を迎える今のメンバーは${hits.length}人${hits.length ? `：${hits.map((member) => `${member.name}（${Number(member.birthday.slice(5, 7))}月${Number(member.birthday.slice(8))}日）`).join("・")}` : ""}です。`, answerMemberIds: hits.map((member) => member.id), evidence });
  }
  // 「大谷映美里の来年の誕生日は何曜日？」
  if (parsed.memberIds.length === 1 && /誕生日/.test(raw) && /何曜|曜日/.test(raw)) {
    const member = MEMBERS.find((entry) => entry.id === parsed.memberIds[0]);
    if (!member?.birthday) return null;
    const year = /(20\d{2})年/.exec(raw)?.[1] ?? (/来年/.test(raw) ? Number(today.slice(0, 4)) + 1 : /去年/.test(raw) ? Number(today.slice(0, 4)) - 1 : /今年/.test(raw) ? Number(today.slice(0, 4)) : null);
    const date = year ? `${year}${member.birthday.slice(4)}` : (`${today.slice(0, 4)}${member.birthday.slice(4)}` >= today ? `${today.slice(0, 4)}${member.birthday.slice(4)}` : `${Number(today.slice(0, 4)) + 1}${member.birthday.slice(4)}`);
    return make("answer", "memberStats", { handled: ["birthdayOnDate"], text: `${member.name}の${year ? `${year}年の` : "次の"}誕生日（${fmt(date)}）は${weekdayOf(date)}曜日です。`, answerMemberId: member.id, refs: [{ type: "date", id: date }], evidence });
  }
  // 「1年の中で、いちばん早い時期に誕生日が来るメンバーは？」
  if (/1年の中で|一年の中で|年の初め|カレンダーで/.test(raw) && /誕生日/.test(raw) && /早い|遅い/.test(raw)) {
    const sorted = active.slice().sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)));
    const pick = /遅い/.test(raw) ? sorted.at(-1) : sorted[0];
    return make("answer", "memberStats", { text: `1年の中で${/遅い/.test(raw) ? "いちばん遅い" : "いちばん早い"}時期に誕生日が来る今のメンバーは、${pick.name}（${Number(pick.birthday.slice(5, 7))}月${Number(pick.birthday.slice(8))}日）です。`, answerMemberId: pick.id, evidence });
  }
  return null;
}

// 卒業の順番（「最初に卒業したのは？」「グループから最初に旅立ったメンバー」「3人目の卒業メンバー」）
function answerGraduationOrder(parsed, raw) {
  if (!/卒業|旅立|抜けた|脱退/.test(raw) || parsed.memberIds.length) return null;
  const graduated = MEMBERS.filter((member) => member.graduationDate).sort((a, b) => a.graduationDate.localeCompare(b.graduationDate));
  const ordinal = /(\d+|一|二|三|四|五)人目/.exec(raw)?.[1];
  const n = ordinal ? Number({ 一: 1, 二: 2, 三: 3, 四: 4, 五: 5 }[ordinal] ?? ordinal) : /最初|初めて|はじめて|一番(最初|先)/.test(raw) ? 1 : /最後|一番最近|最新|直近/.test(raw) ? graduated.length : null;
  if (!n) return null;
  if (n > graduated.length) return make("notFound", "graduationOrder", { reason: "noData", text: `＝LOVE を卒業したメンバーは、登録上${graduated.length}人（${graduated.map((member) => member.name).join("・")}）です。${n}人目の卒業メンバーはいません。`, evidence: [source("メンバーのデータ（卒業の日）")] });
  const member = graduated[n - 1];
  return make("answer", "graduationOrder", { text: `＝LOVE で${n === 1 ? "最初" : `${n}人目`}に卒業したのは${member.name}（${fmt(member.graduationDate)}）です。`, answerMemberId: member.id, evidence: [source("メンバーのデータ（卒業の日）")] });
}

// 初めてお客さんの前に立ったイベント（年表の「初ステージ」）
function answerFirstStage(raw) {
  if (!/初めて|はじめて|最初に|初の/.test(raw) || !/お客さん|観客|人前|パフォーマンス|ステージ/.test(raw) || /ソロ|武道館|ドーム|アリーナ|ツアー/.test(raw)) return null;
  const hits = [...ANNIVERSARY_EVENTS, ...HISTORY_EVENTS].filter((entry) => /初ステージ|初めて観客の前|初めてのステージ/.test(`${entry.title} ${entry.description ?? ""}`)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!hits.length) return null;
  return make("answer", "firstStage", { text: `メンバーとして初めてお客さんの前に立ったのは、${fmt(hits[0].date)}の「${hits[0].title}」です（年表の記載：${String(hits[0].description ?? "").slice(0, 60)}）。`, evidence: [source("＝LOVE の年表")] });
}

// 番組の放送の曜日（「イコラフ 放送 何曜」）：個人活動・グループの活動の記録の名前が質問にあるとき
function answerActivitySchedule(parsed, raw) {
  if (!/何曜|曜日|何時/.test(raw) || parsed.songIds.length) return null;
  const text = normalizeTerm(raw);
  const hits = [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES].filter((activity) => {
    const words = String(activity.title).replace(/[「」『』（）()]/g, " ").split(/[\s　の・]+/).map(normalizeTerm).filter((word) => word.length >= 3 && !/^(=|＝)?love$|^presents$/.test(word));
    return words.some((word) => text.includes(word));
  });
  if (hits.length !== 1) return null;
  const schedule = scheduleOf(hits[0]);
  if (!schedule) return make("notFound", "activitySchedule", { reason: "noData", text: `「${hits[0].title}」の放送の曜日・時間は、アプリに登録されていません。`, refs: [{ type: "activity", id: hits[0].id }] });
  return make("answer", "activitySchedule", { text: `「${hits[0].title}」は、${schedule.phrase}${schedule.late}です。`, refs: [{ type: "activity", id: hits[0].id }], evidence: [source("個人活動・グループの活動の記録")] });
}

// 「瀧脇笙古と身長が同じメンバーは？」：その人を除いて、同じ値のメンバー
const SAME_FIELDS = [[/身長/, "heightCm", (v) => `${v}cm`], [/血液型/, "bloodType", (v) => v], [/出身/, "birthplace", (v) => v], [/星座/, "zodiacSign", (v) => v], [/メンバーカラー|メンカラ/, "memberColorName", (v) => v]];
function answerSameAttributeAs(parsed, raw) {
  if (parsed.memberIds.length !== 1 || !/と(同じ|おなじ)|が同じ|が一緒/.test(raw) || !/メンバー|人|誰|子/.test(raw)) return null;
  const field = SAME_FIELDS.find(([pattern]) => pattern.test(raw));
  if (!field) return null;
  const valueOf = (member) => (field[1] === "memberColorName" ? member.memberColor?.name : member[field[1]]);
  const base = MEMBERS.find((member) => member.id === parsed.memberIds[0]);
  const value = valueOf(base);
  if (value === undefined || value === null) return null;
  const same = MEMBERS.filter((member) => member.id !== base.id && valueOf(member) === value);
  // 0人も答え（メンバーのデータは全員分ある。出身地は卒業メンバーの登録が無いので、そのことを書く）
  if (!same.length) return make("answer", "sameAttributeAs", { text: `${base.name}と同じ（${field[2](value)}）メンバーは、ほかにいません（0人・登録上）。`, answerCount: 0, details: MEMBERS.some((member) => member.id !== base.id && (valueOf(member) === undefined || valueOf(member) === null)) ? ["登録が無いメンバー（卒業メンバーなど）は比べていません。"] : [], evidence: [source("メンバーのデータ")] });
  return make("answer", "sameAttributeAs", { text: `${base.name}と同じ（${field[2](value)}）メンバーは、${same.map((member) => `${member.name}${member.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}です（${base.name}を除く）。`, answerMemberIds: same.map((member) => member.id), evidence: [source("メンバーのデータ")] });
}

// 「1回の公演で「とくべチュ、して」を3回歌ったのはどのライブ？」：曲順の記録で、同じ曲を N 回以上歌った公演
function answerSongRepeats(parsed, raw) {
  const times = /(\d+|二|三)回(以上)?(も)?(歌|披露|やっ)/.exec(raw);
  if (!times || parsed.songIds.length !== 1 || !/1回の(公演|ライブ)|一回の(公演|ライブ)|同じ(公演|ライブ)|1公演で|一つの公演/.test(raw)) return null;
  const n = Number({ 二: 2, 三: 3 }[times[1]] ?? times[1]);
  const songId = parsed.songIds[0];
  const hits = SETLIST_PERFORMANCES.map((perf) => ({ perf, count: perf.items.filter((item) => item.songId === songId && item.order > 0 && !item.referenceOnly).length })).filter((entry) => entry.count >= n);
  if (!hits.length) return make("notFound", "songRepeats", { reason: "noData", text: `曲順が登録されている公演で、同じ曲を${n}回以上歌った公演はありません。` });
  return make("answer", "songRepeats", { text: `1回の公演で${n}回以上歌ったのは、${hits.map(({ perf, count }) => `${fmt(perf.date)}の${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}${perf.venue ? `・${perf.venue}` : ""}（${count}回）`).join("／")}です（曲順の記録）。`, evidence: [source("ライブのセットリスト（曲順の記録）")] });
}

// 「2021年1月17日の日本武道館公演で「CAMEO」は何曲目？」：日付の公演の曲順で、その曲の位置
function answerSongPositionOnDate(parsed, raw) {
  const date = /(20\d{2})年\s*(\d{1,2})月\s*(\d{1,2})日/.exec(raw);
  if (!date || parsed.songIds.length !== 1 || !/何曲目|何番目/.test(raw)) return null;
  const iso = `${date[1]}-${String(date[2]).padStart(2, "0")}-${String(date[3]).padStart(2, "0")}`;
  const perfs = SETLIST_PERFORMANCES.filter((perf) => perf.date === iso);
  if (!perfs.length) return make("notFound", "songPosition", { reason: "noData", text: `${fmt(iso)}の公演の曲順は、アプリに登録されていません。` });
  const rows = perfs.flatMap((perf) => perf.items.filter((item) => item.songId === parsed.songIds[0] && item.order > 0).map((item) => ({ perf, item })));
  if (!rows.length) return make("notFound", "songPosition", { reason: "noData", text: `${fmt(iso)}の公演の曲順の記録に、その曲はありません。` });
  return make("answer", "songPosition", { text: rows.map(({ perf, item }) => `${fmt(iso)}の${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}で、「${item.title}」は${item.order}曲目です。`).join(""), answerSongId: parsed.songIds[0], evidence: [source("ライブのセットリスト（曲順の記録）")] });
}

// 「8周年ツアーはどこから始まった？」「ファイナルの会場は？」：ツアーの会場を日付の順に並べて、最初と最後
function answerTourStartEnd(raw) {
  const start = /どこから始まった|初日の会場|最初の会場|最初の公演(は|地)|スタートの会場/.test(raw);
  const end = /ファイナルの会場|最終公演の会場|最後の会場|どこで終わった|千秋楽の会場/.test(raw);
  if (!start && !end) return null;
  const { shows } = matchLiveShows(raw.replace(/どこから始まった|初日|最初|ファイナル|最終公演|最後|千秋楽|の会場|会場|スタート|どこで終わった/g, " "));
  if (!shows.length || shows.length > 12) return null;
  const venues = shows.flatMap((show) => (show.venues ?? []).filter((venue) => venue.date).map((venue) => ({ show, venue }))).sort((a, b) => a.venue.date.localeCompare(b.venue.date));
  if (!venues.length) return null;
  const pick = start ? venues[0] : venues.at(-1);
  // ライブの記録の会場名が「広島公演」のような地名だけのときは、年表の文（「広島サンプラザホールで開幕」）も書く
  const historyLine = ANNIVERSARY_EVENTS.filter((entry) => entry.date === pick.venue.date).flatMap((entry) => sentencesWith(entry.description, /開幕|千秋楽|ファイナル|ホール|アリーナ|スタジアム|ドーム/))[0] ?? null;
  return make("answer", "tourStartEnd", { text: `${start ? "初日（最初の公演）" : "最後の公演"}の会場は${pick.venue.name}（${fmt(pick.venue.date)}・「${pick.show.title}」）です（ライブの記録）。${historyLine ? `年表には「${historyLine}」とあります。` : ""}`, selectedLiveId: pick.show.key, venueTerms: [normalizeTerm(pick.venue.name)], evidence: [source("ライブの記録")] });
}

// 「初めての単独コンサートは？」：フェスではない（単独の）ライブで、いちばん古いもの（ライブの記録の中で）
function answerFirstOneMan(raw) {
  if (!/(初めて|はじめて|最初|初)の?(単独|ワンマン)(コンサート|ライブ|公演)?|初(単独|ワンマン)/.test(raw)) return null;
  // 年表に「初の単独コンサート」の記載があれば、その文を先に（ライブの記録に無い公演もある）
  const noted = [...ANNIVERSARY_EVENTS, ...HISTORY_EVENTS].filter((entry) => /初の単独(コンサート|公演|ライブ)|1stコンサート|初単独/.test(`${entry.title} ${entry.description ?? ""}`)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (noted.length) return make("answer", "firstOneMan", { text: `初めての単独コンサートは、${fmt(noted[0].date)}の「${noted[0].title}」です（年表の記載：${String(noted[0].description ?? "").slice(0, 80)}）。`, evidence: [source("＝LOVE の年表")] });
  const shows = LIVE_SHOWS.filter((show) => show.type !== "festival" && show.startDate).sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (!shows.length) return null;
  const first = shows[0];
  const described = describeShow(first, "2026-12-02");
  return make("answer", "firstOneMan", { text: `（アプリに登録されているライブの中で）最初の単独のライブは、${described.text}`, details: described.details, selectedLiveId: first.key, evidence: [source("ライブの記録")] });
}

// 「ソフトバンクのCMに少なくとも2回出ているメンバーは？」：その企業の CM の記録で、個人で出た回数
function answerBrandRepeats(parsed, raw) {
  const times = /(少なくとも|最低)?\s*(\d+|二|三)回(以上)?(出て|出た|出演)/.exec(raw);
  if (!times || !/CM/.test(raw) || parsed.memberIds.length) return null;
  const brands = [...new Set(COMMERCIALS.map((cm) => String(cm.brand).replace(/「.*$/, "").replace(/^日本/, "").trim()))].filter((brand) => brand.length >= 2 && normalizeTerm(raw).includes(normalizeTerm(brand)));
  if (brands.length !== 1) return null;
  const n = Number({ 二: 2, 三: 3 }[times[2]] ?? times[2]);
  const atLeast = Boolean(times[1] || times[3]);
  const list = COMMERCIALS.filter((cm) => normalizeTerm(cm.brand).includes(normalizeTerm(brands[0])) && (cm.memberIds ?? []).length);
  const counts = MEMBERS.map((member) => ({ member, count: list.filter((cm) => cm.memberIds.includes(member.id)).length })).filter((entry) => entry.count && (atLeast ? entry.count >= n : entry.count === n));
  if (!counts.length) return make("notFound", "brandRepeats", { reason: "noData", handled: ["commercial"], text: `${brands[0]}の CM に個人で${n}回${atLeast ? "以上" : ""}出ているメンバーは、登録上いません。` });
  return make("answer", "brandRepeats", { handled: ["commercial"], text: `${brands[0]}の CM に個人で${n}回${atLeast ? "以上" : ""}出ているのは、${counts.map(({ member, count }) => `${member.name}（${count}回）`).join("・")}です（CM・企業コラボの記録）。`, answerMemberIds: counts.map(({ member }) => member.id), refs: list.map((cm) => ({ type: "commercial", id: cm.id })), evidence: [source("CM・企業コラボの記録")] });
}

// 「音嶋莉沙 個人YouTube」：メンバーの個人の YouTube チャンネル（個人活動の記録）
function answerMemberYoutubeChannel(parsed, raw) {
  if (parsed.memberIds.length !== 1 || !/個人(の)?\s*(YouTube|ユーチューブ)|YouTube\s*チャンネル|ユーチューブ\s*チャンネル/i.test(raw) || /動画|何本|出演/.test(raw)) return null;
  const memberId = parsed.memberIds[0];
  const channels = MEMBER_ACTIVITIES.filter((activity) => activity.type === "youtube" && (activity.memberId === memberId || (activity.relatedMemberIds ?? []).includes(memberId)));
  const name = MEMBERS.find((member) => member.id === memberId)?.name;
  if (!channels.length) return make("notFound", "memberYoutubeChannel", { reason: "noData", text: `${name}の個人の YouTube チャンネルは、アプリに登録されていません。` });
  return make("answer", "memberYoutubeChannel", { text: `${name}の YouTube チャンネルは、${channels.map((activity) => `「${activity.title}」${activity.relatedMemberIds?.length ? `（${[activity.memberId, ...activity.relatedMemberIds].map((id) => MEMBERS.find((member) => member.id === id)?.name).filter(Boolean).join("・")}）` : ""}`).join("・")}です（個人活動の記録）。`, refs: channels.map((activity) => ({ type: "activity", id: activity.id })), evidence: [source("個人活動の記録")] });
}

// 「劇薬中毒の発売日から今日で何日たった？」：曲・CD の発売日からの日数
function answerReleaseDays(parsed, raw, today) {
  if (!/発売(日)?から|リリースから|出てから/.test(raw) || !/何日/.test(raw) || (!parsed.songIds.length && !parsed.workIds.length)) return null;
  const song = SONGS.find((entry) => entry.id === parsed.songIds[0]);
  const work = CD_BONUS_WORKS.find((entry) => entry.workId === (parsed.workIds[0] ?? song?.workId));
  const date = work?.releaseDate ?? song?.releaseDate;
  if (!date) return null;
  const days = daysBetween(date, today);
  return make("answer", "releaseDays", { handled: ["countdown"], text: `「${work?.title ?? song.title}」の発売日（${fmt(date)}）から、今日（${fmt(today)}）で${days}日たちました。`, evidence: [source("CD のデータ（発売日）から計算")] });
}

// 【R18】「野口衣織の次の誕生日まであと何日？」：その人の次の誕生日までの日数
function answerBirthdayDays(parsed, raw, today) {
  if (parsed.memberIds.length !== 1 || !/誕生日まで(あと)?何日|誕生日(は|って)?あと何日|誕生日まで(あと)?(何日|どれくらい)/.test(raw)) return null;
  const member = MEMBERS.find((entry) => entry.id === parsed.memberIds[0]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(member?.birthday ?? "")) return null;
  const thisYear = `${today.slice(0, 4)}${member.birthday.slice(4)}`;
  const next = thisYear >= today ? thisYear : `${Number(today.slice(0, 4)) + 1}${member.birthday.slice(4)}`;
  const days = daysBetween(today, next);
  return make("answer", "birthdayDays", { handled: ["countdown"], text: days === 0 ? `今日（${fmt(today)}）が${member.name}の誕生日です。` : `${member.name}の次の誕生日（${fmt(next)}）まで、あと${days}日です（今日は${fmt(today)}）。`, answerMemberId: member.id, evidence: [source("メンバーのデータ（誕生日）から計算")] });
}

// 【R18】「デビューした日から今日で何日たった？」「結成から何日？」：デビュー（1stシングルの発売日）・結成の日からの日数
function answerGroupDays(raw, today) {
  if (!/何日/.test(raw) || !/(デビュー|結成)(した日|して|の日)?から/.test(raw)) return null;
  const debut = CD_BONUS_WORKS.find((work) => work.workId === "single-01")?.releaseDate;
  const formation = HISTORY_EVENTS.find((event) => event.title.includes("グループ名") && /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? ""))?.date;
  const isDebut = /デビュー(した日|して|の日)?から/.test(raw);
  const base = isDebut ? debut : formation;
  if (!base) return null;
  // 【R18】「結成した日から2周年記念コンサートまで何日？」：「まで」の先がライブなら、その日まで（今日までにしない）
  const until = /から(.{2,40}?)まで/.exec(raw);
  if (until && !/今日|今|現在/.test(until[1])) {
    const { shows } = matchLiveShows(until[1]);
    if (shows.length !== 1 || !shows[0].startDate) return null;
    const end = shows[0].startDate;
    const span = daysBetween(base, end);
    return make("answer", "groupDays", { handled: ["countdown"], text: `＝LOVE の${isDebut ? "デビュー（1stシングルの発売日）" : "結成"}（${fmt(base)}）から「${shows[0].title}」（${fmt(end)}）まで、${span.toLocaleString("ja-JP")}日です。`, selectedLiveId: shows[0].key, evidence: [source("＝LOVE の年表・ライブの記録")] });
  }
  const days = daysBetween(base, today);
  return make("answer", "groupDays", { handled: ["countdown"], text: `＝LOVE の${isDebut ? "デビュー（1stシングルの発売日）" : "結成"}（${fmt(base)}）から、今日（${fmt(today)}）で${days.toLocaleString("ja-JP")}日たちました。`, evidence: [source(isDebut ? "CD のデータ（1stシングルの発売日）から計算" : "年表（結成）から計算")] });
}

// 「次に誕生日が来るメンバーは誰？あと何日？」
function answerNextBirthdayDays(parsed, raw, today) {
  if (!/次に誕生日|次の誕生日(が来る|のメンバー)/.test(raw) || !/あと何日|何日後/.test(raw) || parsed.memberIds.length) return null;
  const next = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday).map((member) => {
    const thisYear = `${today.slice(0, 4)}${member.birthday.slice(4)}`;
    const date = thisYear >= today ? thisYear : `${Number(today.slice(0, 4)) + 1}${member.birthday.slice(4)}`;
    return { member, date };
  }).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return null;
  return make("answer", "nextBirthdayDays", { handled: ["countdown"], text: `次に誕生日が来るのは${next.member.name}（${fmt(next.date)}）で、あと${daysBetween(today, next.date)}日です。`, answerMemberId: next.member.id, evidence: [source("メンバーのデータ（誕生日）から計算")] });
}

// 「とくべチュのストリーミングって何回までいった？」：日本レコード協会のストリーミング認定（曲のデータの記録）
function answerStreamingRecord(parsed, raw) {
  if (!/ストリーミング|再生(回数|数)|配信の(認定|記録)/.test(raw) || parsed.songIds.length !== 1) return null;
  const records = SONG_RECORDS.filter((row) => row.songId === parsed.songIds[0] && /streaming/.test(row.kind ?? ""));
  const title = SONGS.find((song) => song.id === parsed.songIds[0])?.title;
  if (!records.length) return make("notFound", "streamingRecord", { reason: "noData", text: `「${title}」のストリーミングの認定の記録は、アプリに登録されていません（再生回数そのものは登録していません）。` });
  return make("answer", "streamingRecord", { text: `「${title}」のストリーミングは、日本レコード協会の認定で${records.map((row) => `${row.level}（${row.yearMonth}）`).join("・")}です（再生回数そのものではなく、認定の段階）。`, evidence: [source("CD売上・チャート記録（日本レコード協会の認定）")] });
}

// 「ナツマトペのカップリングって何が入ってる？」：そのシングルの、表題曲ではない曲
function answerCouplingSongs(parsed, raw) {
  if (!/カップリング/.test(raw) || (!parsed.songIds.length && !parsed.workIds.length) || /センター|誰|歌って|Type|タイプ/i.test(raw)) return null;
  const song = SONGS.find((entry) => entry.id === parsed.songIds[0]);
  const workId = parsed.workIds[0] ?? song?.workId;
  const work = CD_BONUS_WORKS.find((entry) => entry.workId === workId);
  if (!work) return null;
  const songs = SONGS.filter((entry) => entry.workId === workId && entry.category !== CATEGORY.TITLE_TRACK && entry.category !== CATEGORY.SPECIAL);
  if (!songs.length) return make("notFound", "couplingSongs", { reason: "noData", text: `「${work.title}」のカップリング曲は、アプリに登録されていません。` });
  return make("answer", "couplingSongs", { resultSet: makeResultSet("song", `「${work.title}」のカップリング曲`, songItems(songs), "given"), text: `「${work.title}」のカップリング曲（表題曲ではない曲）は、${songs.map((entry) => `「${entry.title}」`).join("・")}です。`, details: songs.map((entry) => `「${entry.title}」：${entry.category}${(entry.center ?? []).length ? `・センター ${entry.center.join("・")}` : ""}`), answerSongId: songs.length === 1 ? songs[0].id : null, evidence: [source("楽曲のデータ")] });
}

// 「8周年ツアーの横浜スタジアム公演は何曜日だった？」：ライブの記録の公演の日の曜日（会場で絞る）
function answerShowWeekday(raw) {
  if (!/何曜|曜日/.test(raw) || !/公演|ライブ|コンサート|ツアー/.test(raw)) return null;
  const { shows, terms } = matchLiveShows(raw.replace(/何曜(日)?|曜日|だった|でした/g, " "));
  if (shows.length !== 1) return null;
  const dates = [...new Set([...shows[0].venues.filter((venue) => !terms.length || terms.some((term) => normalizeTerm(venue.name).includes(term))).map((venue) => venue.date), ...shows[0].perfs.map((perf) => perf.date)].filter(Boolean))].sort();
  if (!dates.length) return null;
  return make("answer", "showWeekday", { text: `「${shows[0].title}」は、${dates.map((date) => `${fmt(date)}（${weekdayOf(date)}曜日）`).join("・")}です（ライブの記録）。`, selectedLiveId: shows[0].key, evidence: [source("ライブの記録")] });
}

// ほかのグループの作品（「AKB48の最新シングル」）：このアプリは＝LOVE の情報だけ
function answerOtherGroupWorks(raw) {
  if (!/AKB48|乃木坂|日向坂|櫻坂|欅坂|SKE48|NMB48|HKT48|モーニング娘/.test(raw) || !/シングル|新曲|アルバム|メンバー|センター|ライブ/.test(raw)) return null;
  return make("notFound", "otherGroupWorks", { reason: "noData", text: "ほかのグループの作品・メンバーの情報は、アプリに登録していません（＝LOVE の情報だけを扱っています）。" });
}

// グループ・曲の数（結成したときの人数・卒業のあとの人数・表題曲の数）
function answerGroupCounts(parsed, raw) {
  if (/結成(した)?(とき|時|当時)|結成メンバー|最初のメンバー/.test(raw) && /何人/.test(raw) && GROUP_INFO.foundingMemberCount) {
    return make("answer", "foundingCount", { text: `結成したときの＝LOVE のメンバーは${GROUP_INFO.foundingMemberCount}人です。`, evidence: [source("＝LOVE の紹介（結成）")] });
  }
  // 「齊藤なぎさが卒業したあと、グループは何人になった？」：卒業の日のあとに、＝LOVE にいたメンバーの数
  if (parsed.memberIds.length === 1 && /卒業(した)?(あと|後)/.test(raw) && /何人/.test(raw)) {
    const member = MEMBERS.find((entry) => entry.id === parsed.memberIds[0]);
    if (!member?.graduationDate) return null;
    const after = member.graduationDate;
    const remaining = MEMBERS.filter((entry) => entry.joinDate && entry.joinDate <= after && entry.id !== member.id && (!entry.graduationDate || entry.graduationDate > after));
    return make("answer", "membersAfterGraduation", { text: `${member.name}が卒業した（${fmt(after)}）あと、＝LOVE は${remaining.length}人になりました（メンバーの加入日・卒業日から数えて）。`, details: [remaining.map((entry) => entry.name).join("・")], answerMemberIds: [member.id], evidence: [source("メンバーのデータ（加入・卒業の日）")] });
  }
  const category = /表題曲/.test(raw) ? CATEGORY.TITLE_TRACK : /全員曲/.test(raw) ? CATEGORY.GROUP_SONG : /ユニット曲/.test(raw) ? CATEGORY.UNIT_SONG : null;
  if (category && /何曲|いくつ|全部で/.test(raw) && !parsed.memberIds.length && !parsed.songIds.length && !/年|センター|ライブ|公演|歌った|披露|シングル(の|に)/.test(raw)) {
    const list = SONGS.filter((song) => song.category === category).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
    // 【v450 decide・本人の判断】ソロ曲はユニット曲に数えない（データでは同じ「ユニット曲」の種類なので、歌唱メンバーの人数で分ける）。
    // 一覧はユニット曲とソロ曲の両方を持ち、題に2つの数を書く（答えの文と同じ。「そのうちソロ曲はどれ？」で絞れるように）。
    // guarded：質問の「ユニット曲」の条件で、一覧からソロ曲をもう一度除かない（答えの文の2つの数と一覧を合わせる）
    // 人数などの条件（「ちょうど2人で歌う」「〇〇が参加」）がある質問は、数の答えにしない：
    // ソロ曲を除いたユニット曲の一覧を返し、残りの条件は答えの後の絞り込み（refineListAnswer）に任せる
    const unitWithConditions = category === CATEGORY.UNIT_SONG && /人|以上|以下|ちょうど|ソロ|参加|入って|歌って|歌う|歌唱/.test(raw.replace(/何人/g, ""));
    if (unitWithConditions) {
      const units = list.filter((song) => (song.members ?? []).length !== 1);
      return make("answer", "songCount", { text: `アプリに入っているユニット曲（2人以上で歌う曲）は${units.length}曲です。`, resultSet: makeResultSet("song", "ユニット曲（ソロ曲を除く）", songItems(units), "asc"), evidence: [source("楽曲のデータ")] });
    }
    if (category === CATEGORY.UNIT_SONG) {
      const solo = list.filter((song) => (song.members ?? []).length === 1);
      const units = list.filter((song) => (song.members ?? []).length !== 1);
      return make("answer", "songCount", { text: `アプリに入っているユニット曲（2人以上で歌う曲）は${units.length}曲です。ほかにソロ曲が${solo.length}曲あります（ソロ曲はユニット曲に数えていません）。`, details: [`ソロ曲：${solo.map((song) => `「${song.title}」`).join("・")}`], resultSet: makeResultSet("song", `ユニット曲（${units.length}曲）とソロ曲（${solo.length}曲）`, songItems(list), "asc"), evidence: [source("楽曲のデータ")], guarded: true });
    }
    // 【R18】一覧も持つ（「そのうちソロ曲はどれ？」で絞れるように）
    return make("answer", "songCount", { text: `アプリに入っている${category}は${list.length}曲です。`, resultSet: makeResultSet("song", category, songItems(list), "asc"), evidence: [source("楽曲のデータ")] });
  }
  return null;
}
