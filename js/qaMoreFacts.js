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
import { matchLiveShows } from "./qaLiveShows.js";
import { normalizeTerm } from "./qaText.js";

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
    ?? answerGroupCounts(parsed, raw);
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
const sentencesWith = (text, pattern) => String(text ?? "").split(/(?<=。)/).filter((sentence) => pattern.test(sentence)).map((sentence) => sentence.trim());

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
  if (!/発表(された|されたこと|があった|したこと)|何が発表/.test(raw) || /どのライブ|どの公演|どこで|いつ|どのコンサート/.test(raw)) return null;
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
  const hits = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday).flatMap((member) => years.map((year) => ({ member, date: `${year}${member.birthday.slice(4)}` }))).filter(({ date }) => date >= range.from && date <= range.to);
  if (!hits.length) return make("notFound", "birthdaysInRange", { reason: "noData", text: `${range.label}に誕生日のメンバーはいません（今のメンバー）。`, evidence: [source("メンバーのデータ（誕生日）")] });
  return make("answer", "birthdaysInRange", {
    handled: ["ageAtDate", "birthdayOnDate"],
    text: hits.map(({ member, date }) => `${member.name}は${fmt(date)}の誕生日で${computeAge(member.birthday, date)}歳に${date <= today ? "なりました" : "なります"}。`).join(""),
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
    const count = SONGS.filter((song) => song.category === category).length;
    return make("answer", "songCount", { text: `アプリに入っている${category}は${count}曲です。`, evidence: [source("楽曲のデータ")] });
  }
  return null;
}
