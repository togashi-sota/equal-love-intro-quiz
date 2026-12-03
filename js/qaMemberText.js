// 質問AI：メンバーの登録された文を言葉で探す（2026-12-02新設・R15 本人の依頼「言い換え」「データを使いこなす」）。DOM に触れない。
// 「料理が得意なメンバー」「競艇にハマってるメンバー」「諸橋沙夏ってダンスで何かできる？」「しょこのフルマラソン」に、
// 個人ページと同じ登録の文（紹介文・加入前の活動・加入のきっかけ・趣味・特技・好きなもの・個人活動）から答える。
// 【決まり】
//  - 答えは、登録されている文をそのまま引用する（言い換えたり、文に無いことを足したりしない）
//  - 探す言葉は、質問の中の具体的な言葉（2文字以上の漢字・カタカナ・英字、3文字以上のひらがな）だけ。「好き」「メンバー」のような
//    よくある言葉では探さない
//  - 言い換えは小さな表（下の SYNONYMS）だけ。表に無い言い換えは推測しない
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { normalizeTerm } from "./qaText.js";
import { extractQaPeriod } from "./qaConditions.js";

// 質問の言葉 → 登録の文に出てくる言葉
const SYNONYMS = [
  [/麺類|めんるい/, ["ラーメン", "つけ麺", "うどん", "そば", "麺"]],
  [/競艇|ボート/, ["ボートレース", "競艇"]],
  [/バーガー/, ["ハンバーガー"]],
  [/漫画を描|マンガを描|まんがを描|漫画家/, ["漫画", "マンガ", "コミック"]],
  [/ハマスタ/, ["ベイスターズ"]],
  [/フルマラソン|マラソン/, ["マラソン"]],
  [/小さい頃|子どもの頃|子供の頃|幼い頃/, ["幼い頃", "幼少", "小学"]],
  [/PR役|PR大使|観光大使|大使/, ["大使", "アンバサダー"]],
  [/ソロコン|ソロコンサート|ソロライブ|ソロで(コンサート|ライブ)/, ["Solo concert", "ソロコンサート", "ソロライブ"]],
  [/MC/, ["MC"]],
  [/ゲーム/, ["ゲーム"]],
  [/料理/, ["料理"]],
  [/お菓子作り|スイーツ作り/, ["お菓子"]],
  [/ダンス/, ["ダンス"]],
  [/野球/, ["野球", "ファイターズ", "ベイスターズ", "ホークス"]],
  [/サッカー/, ["サッカー", "Jリーグ"]],
  [/アニメ/, ["アニメ"]],
  [/写真集/, ["写真集"]],
  [/YouTube|youtube|Youtube|ユーチューブ|ようつべ/, ["YouTube", "チャンネル"]],
];
// 探す言葉にしない、よくある言葉
const GENERIC = new Set(["2人", "二人", "ふたり", "1人", "一人", "ひとり", "3人", "みんな", "センター", "シングル", "曲", "ライブ", "動画", "予定", "番組", "テレビ", "CD", "誕生日", "歌", "出演", "次", "なる", "思う", "メンバー", "好き", "得意", "大好き", "誰", "人", "子", "教えて", "知りたい", "何", "いる", "ある", "して", "もの", "こと", "ずっと", "続けて", "きた", "最近", "今", "昔", "個人", "活動", "やってる", "やった", "ハマって", "一番", "いちばん", "本", "出した"].map((word) => normalizeTerm(word)));

const PROFILE_BY_ID = new Map(MEMBER_PROFILES.map((profile) => [profile.memberId, profile]));
let texts = null;
// メンバーごとの登録の文（文の単位）
function memberTexts() {
  if (texts) return texts;
  texts = MEMBERS.map((member) => {
    const profile = PROFILE_BY_ID.get(member.id);
    const rows = [];
    const addSentences = (label, text) => String(text ?? "").split("。").map((part) => part.trim()).filter((part) => part.length >= 6).forEach((part) => rows.push({ label, text: `${part}。` }));
    addSentences("紹介", profile?.introduction?.text);
    addSentences("加入前の活動", profile?.preDebutActivity?.text);
    addSentences("加入のきっかけ", profile?.auditionMotivation?.text);
    addSentences("エピソード", profile?.episodeNote?.text);
    [["hobbies", "趣味"], ["skills", "特技"], ["favoriteThings", "好きなもの"], ["qualifications", "資格"]].forEach(([key, label]) => (profile?.[key]?.items ?? []).forEach((item) => rows.push({ label, text: item })));
    MEMBER_ACTIVITIES.filter((activity) => activity.memberId === member.id || (activity.relatedMemberIds ?? []).includes(member.id)).forEach((activity) => rows.push({ label: "個人活動", activityId: activity.id, memberIds: [activity.memberId, ...(activity.relatedMemberIds ?? [])], startDate: activity.startDate ?? null, endDate: activity.endDate ?? null, text: `${activity.title}${activity.description ? `：${String(activity.description).slice(0, 110)}` : ""}` }));
    return { member, rows: rows.map((row) => ({ ...row, norm: normalizeTerm(row.text) })) };
  });
  return texts;
}

// 質問から、探す言葉（言い換えの表で広げる）
export function searchWordsOf(rawText, removeTerms = []) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const words = [];
  SYNONYMS.forEach(([pattern, list]) => pattern.test(raw) && words.push(...list.map((word) => normalizeTerm(word))));
  let rest = normalizeTerm(raw);
  removeTerms.forEach((term) => (rest = rest.split(term).join(" ")));
  rest.split(/[\sのはがをにでもとへかや、。？?！!って]+/).forEach((chunk) => {
    // 年・月・日だけのかたまり（「2025年」）は探す言葉にしない（その年の日付がある別の文に当たってしまう）
    if (GENERIC.has(chunk) || /^(\d{4}年?|\d{1,2}月|\d{1,2}日|今年|去年|来年)$/.test(chunk)) return;
    const specific = /[一-龯ァ-ヶa-z0-9]{2,}/.test(chunk) || (chunk.length >= 4 && /^[ぁ-んー]+$/.test(chunk));
    if (specific && chunk.length <= 12) words.push(chunk);
  });
  return [...new Set(words)].filter((word) => word.length >= 2 && !GENERIC.has(word));
}

function quote(row) {
  const text = row.text.length > 130 ? `${row.text.slice(0, 130)}…` : row.text;
  return `${row.label}：${text}`;
}

// メンバーを決めずに探す（「料理が得意なメンバー」）。当たる文があるメンバーを返す
export function searchMembersByText(rawText, { activeOnly = true, today = null } = {}) {
  const words = searchWordsOf(rawText);
  if (!words.length) return null;
  // メンバーを決めずに探すときは、言い換えの表の言葉か、3文字以上の言葉だけ（短い言葉は多くの人に当たってしまう）
  const synonymWords = new Set(SYNONYMS.filter(([pattern]) => pattern.test(String(rawText ?? "").normalize("NFKC"))).flatMap(([, list]) => list.map((word) => normalizeTerm(word))));
  for (const word of words.filter((entry) => synonymWords.has(entry) || entry.length >= 3)) {
    const raw = String(rawText ?? "").normalize("NFKC");
    const hits = memberTexts().filter(({ member }) => !activeOnly || member.status === MEMBER_STATUS.ACTIVE).map(({ member, rows }) => ({ member, rows: rows.filter((row) => row.norm.includes(word) && matchesTimeCondition(row, raw, today)) })).filter((hit) => hit.rows.length);
    // 当たりすぎる言葉（今のメンバーの半分以上）は、具体的でないので使わない
    if (hits.length && hits.length <= 5) return { word, hits };
  }
  return null;
}

// メンバーを決めて探す（「諸橋沙夏ってダンスで何かできる？」）
// withAll：2人以上を聞かれたとき、その全員が関わる個人活動の文だけを探す（1人分の文で答えない）
// 文の日付（個人活動の始まり・終わり、文の中の「2026年11月14日」「2023年」）
function rowDates(row) {
  const dates = [row.startDate, row.endDate].filter(Boolean);
  for (const match of String(row.text).matchAll(/(20\d{2})年(?:(\d{1,2})月(?:(\d{1,2})日)?)?/g)) {
    dates.push(`${match[1]}-${String(match[2] ?? 1).padStart(2, "0")}-${String(match[3] ?? 1).padStart(2, "0")}`);
  }
  return dates;
}

// 【R15】質問の期間（年・月・今年）や「次の」「今後」を、引用する文の日付と照らす（条件を無視して関係する文だけで答えない）
function matchesTimeCondition(row, raw, today) {
  const period = today ? extractQaPeriod(raw, today) : null;
  const dates = rowDates(row);
  const inRange = (date, range) => date >= range.from && date <= range.to;
  if (period && !dates.some((date) => inRange(date, period) || (period.otherRange && inRange(date, period.otherRange)))) return false;
  // 記録・タイムを聞かれたら、時間や記録が書かれている文だけ（「マラソン」という言葉があるだけの文で答えない）
  if (/記録|タイム|何時間|何分|自己ベスト|ベスト/.test(raw) && !/\d+時間|\d+分|\d+秒|記録|ベスト/.test(row.text)) return false;
  if (today && /次の|次回|今後|これから|今度の|予定|決まって|出る予定/.test(raw) && !dates.some((date) => date >= today)) return false;
  return true;
}

export function searchMemberText(memberId, rawText, removeTerms = [], { withAll = [], today = null } = {}) {
  const entry = memberTexts().find(({ member }) => member.id === memberId);
  if (!entry) return null;
  const together = withAll.length >= 2;
  const words = searchWordsOf(rawText, removeTerms);
  // 当たった言葉ごとの文を全部集める（言い換えの表の言葉どうしで、別の文に当たることがある）
  // 1人の中で探すときは、当たった数で捨てない。質問の言葉に多く当たる文・個人活動の文を上に
  const LABEL_ORDER = ["個人活動", "特技", "趣味", "好きなもの", "資格", "紹介", "エピソード", "加入前の活動", "加入のきっかけ"];
  let rows = entry.rows
    .map((row) => ({ row, score: words.filter((word) => row.norm.includes(word)).length }))
    .filter((item) => item.score > 0 && (!together || withAll.every((id) => (item.row.memberIds ?? []).includes(id))) && matchesTimeCondition(item.row, String(rawText ?? "").normalize("NFKC"), today))
    .sort((a, b) => b.score - a.score || LABEL_ORDER.indexOf(a.row.label) - LABEL_ORDER.indexOf(b.row.label))
    .map((item) => item.row);
  if (!rows.length) return null;
  // 【R15】「初めて」「1回目」／「2回目」を聞かれたら、その回の文を先に（当たる文があればそれだけ）
  const raw = String(rawText ?? "").normalize("NFKC");
  const ordinal = /初めて|はじめて|最初|1回目|一回目|初の/.test(raw) ? /初|1st|1回目|一回目|最初/ : /2回目|二回目|2度目/.test(raw) ? /2nd|2回目|二回目/ : null;
  if (ordinal) {
    const preferred = rows.filter((row) => ordinal.test(row.text));
    if (preferred.length) rows = preferred;
  }
  // 【R15】質問の年・回数（「東京マラソン2027」「3rdソロコンサート」「3回目」）は、引用する文に同じ年・回数があるときだけ答える（別の年・別の回を引用しない）
  // 年は「2027」、回数は「3rd・3回目・3度目」の形で確かめる（「3日目」のような別の数え方とは区別する）
  const years = [...raw.matchAll(/(20\d{2})/g)].map((match) => match[1]);
  const ordinals = [...raw.matchAll(/(\d+)(?:st|nd|rd|th)(?![a-z])|(\d+)回目|(\d+)度目/gi)].map((match) => match[1] ?? match[2] ?? match[3]);
  if (years.length || ordinals.length) {
    // 後読み (?<!…) は古い iPhone（iOS 16.3 以前）の Safari で使えないため、前の1文字を (?:^|\D) で確かめる（.test() だけなので結果は同じ）
    const ordinalOk = (text, n) => new RegExp(`(?:^|\\D)${n}(st|nd|rd|th)|(?:^|\\D)${n}回目|(?:^|\\D)${n}度目`, "i").test(text) || (n === "1" && /初の|初めて|最初/.test(text));
    rows = rows.filter((row) => years.every((y) => row.text.includes(y)) && ordinals.every((n) => ordinalOk(row.text, n)));
    if (!rows.length) return null;
  }
  return { word: words[0], rows: rows.slice(0, 4) };
}

export function answerMembersByText(rawText, { today = null } = {}) {
  const found = searchMembersByText(rawText, { today });
  if (!found) return null;
  return {
    status: "answer",
    intent: "memberTextSearch",
    // 【R17】答えの人（会話の続き・2段の質問で使う）
    answerMemberIds: found.hits.map(({ member }) => member.id),
    refs: [...new Set(found.hits.flatMap(({ rows }) => rows.slice(0, 2).map((row) => row.activityId).filter(Boolean)))].map((id) => ({ type: "activity", id })),
    text: `登録されているメンバーの情報で当てはまるのは、${found.hits.map(({ member }) => member.name).join("・")}です（登録の文から探しました）。`,
    details: found.hits.flatMap(({ member, rows }) => rows.slice(0, 2).map((row) => `${member.name}／${quote(row)}`)),
    evidence: [{ label: "メンバーのプロフィール・個人活動（個人ページと同じ登録の文）", checkedAt: null, urls: [] }],
    links: found.hits.slice(0, 3).map(({ member }) => ({ label: `${member.name}の個人ページ`, target: { kind: "member", memberId: member.id } })),
  };
}

export function answerMemberText(memberId, rawText, removeTerms = [], { withAll = [], today = null } = {}) {
  const found = searchMemberText(memberId, rawText, removeTerms, { withAll, today });
  if (!found) return null;
  const member = MEMBERS.find((entry) => entry.id === memberId);
  const together = withAll.length >= 2;
  return {
    status: "answer",
    intent: "memberTextSearch",
    coversAllMembers: together,
    refs: [...new Set(found.rows.slice(0, 3).map((row) => row.activityId).filter(Boolean))].map((id) => ({ type: "activity", id })),
    text: together ? `${withAll.map((id) => MEMBERS.find((entry) => entry.id === id)?.name).join("と")}がそろって関わる登録の情報では、次のように書かれています。` : `${member.name}の登録の情報では、次のように書かれています。`,
    details: found.rows.slice(0, 3).map(quote),
    evidence: [{ label: "メンバーのプロフィール・個人活動（個人ページと同じ登録の文）", checkedAt: null, urls: [] }],
    links: [{ label: `${member.name}の個人ページ`, target: { kind: member.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId } }],
  };
}
