// 質問AI：グループ・作品の事実（舞台・声優の作品の種類の出演者・グループの冠ラジオ／冠番組・姉妹グループ）（2026-12-02・R17 新設。qaEngine.js から分けた）。DOM に触れない。
// 戻り値は答えの形（status・intent・text・details・evidence…）。当てはまらなければ null。qaEngine.js の result() で包んで返す。
import { MEMBERS } from "./data/members.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { GROUP_ACTIVITIES as GROUP_ACTIVITIES_FOR_QA } from "./data/groupActivities.js";
import { SISTER_GROUPS } from "./data/sisterGroups.js";
import { splitAfterMaru } from "./qaText.js";

const QA_STATUS = Object.freeze({ ANSWER: "answer", NOT_FOUND: "notFound" });
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const nameOf = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? null;
const result = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const notFound = (intent, text, fields = {}) => result(QA_STATUS.NOT_FOUND, intent, { text, ...fields });
const evidence = (label, { checkedAt = null, urls = [] } = {}) => ({ label, checkedAt, urls: (urls ?? []).filter(Boolean).slice(0, 4) });
const formatQaDate = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : m ? `${y}年${m}月` : y ? `${y}年` : "";
};
const firstSentence = (text) => splitAfterMaru(String(text ?? ""))[0]; // 後読みを使わない（古い iPhone 対応）

// 【R17】舞台・声優の作品の種類（朗読劇・ミュージカル・舞台・TVアニメ・ゲーム・吹き替え）に出たことがあるメンバー
const PRODUCTION_KINDS = [[/朗読劇/, "朗読劇", "stage"], [/ミュージカル/, "ミュージカル", "stage"], [/舞台/, "舞台", "stage"], [/劇場アニメ|アニメ映画/, "劇場アニメ", "voice"], [/TVアニメ|テレビアニメ/, "TVアニメ", "voice"], [/ゲーム/, "ゲーム", "voice"], [/吹き?替え/, "日本語吹替", "voice"]];
export function answerProductionCast(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  if (parsed.memberIds.length || parsed.songIds.length) return null;
  // 【R17】人の名前の無い「2018年にやった舞台は？」：その年の作品（出演者と役も）
  const yearOnly = /(20\d{2})年(に|の)?(やった|上演|公演|出演した|あった)?(舞台|ミュージカル|朗読劇)(は|って|を)/.exec(raw);
  if (yearOnly) {
    const works = STAGE_PRODUCTIONS.filter((work) => String(work.sortKey ?? "").startsWith(yearOnly[1]) && (yearOnly[4] === "舞台" || String(work.category ?? "").includes(yearOnly[4])));
    if (!works.length) return notFound("productionsInYear", `${yearOnly[1]}年の${yearOnly[4]}の出演は、アプリに登録されていません。`, { reason: "noData" });
    return result(QA_STATUS.ANSWER, "productionsInYear", { text: `${yearOnly[1]}年の${yearOnly[4]}は、${works.map((work) => `「${work.title}」`).join("・")}です（舞台の出演記録）。`, details: works.map((work) => `「${work.title}」${work.period ? `（${work.period}）` : ""}：${(work.casts ?? []).map((cast) => `${nameOf(cast.memberId)}${cast.role ? `（${cast.role}）` : ""}`).join("・")}`), refs: works.map((work) => ({ type: "stage", id: work.id })), resultSet: { type: "activity", label: `${yearOnly[1]}年の${yearOnly[4]}`, order: "asc", items: works.map((work) => ({ type: "activity", id: work.id, label: work.title, date: String(work.sortKey ?? "").slice(0, 10), search: `${work.title} ${work.period ?? ""}`.toLowerCase() })) }, evidence: [evidence("舞台・声優の出演記録")] });
  }
  if (!/(に|で)(出た|出てる|出ている|出演した|出演している|出たことがある|出演したことがある)(こと(が|の)?ある)?(メンバー|人|子)|(出た|出演した)(メンバー|人|子)|(で|の)声優を(した|している|してる)(メンバー|人|子)/.test(raw)) return null;
  const kind = PRODUCTION_KINDS.find(([pattern]) => pattern.test(raw));
  if (!kind) return null;
  const pool = kind[2] === "stage" ? STAGE_PRODUCTIONS : VOICE_APPEARANCES;
  // 期間（「2024年以降」「2023年」）：作品の並びの日付（sortKey）で
  const period = /(20\d{2})年(以降|以前|から|まで)?/.exec(raw);
  const inPeriod = (work) => !period || (period[2] && /以降|から/.test(period[2]) ? String(work.sortKey) >= `${period[1]}-01-01` : period[2] ? String(work.sortKey) <= `${period[1]}-12-31` : String(work.sortKey).startsWith(period[1]));
  const works = pool.filter((work) => (String(work.category ?? "").includes(kind[1]) || (kind[1] === "舞台" && kind[2] === "stage")) && inPeriod(work));
  const ids = [...new Set(works.flatMap((work) => (work.casts ?? []).map((cast) => cast.memberId)))].filter((id) => MEMBER_BY_ID.has(id));
  if (!ids.length) return notFound("productionCast", `${kind[1]}に出たメンバーは、アプリに登録されていません。`, { reason: "noData" });
  return result(QA_STATUS.ANSWER, "productionCast", {
    text: `${period ? `${period[0]}の` : ""}${kind[1]}に出たことがあるメンバーは、${ids.map(nameOf).join("・")}です（舞台・声優の出演記録・登録上）。`,
    details: works.slice(0, 8).map((work) => `${work.yearLabel ?? ""}「${work.title}」：${(work.casts ?? []).map((cast) => `${nameOf(cast.memberId)}${cast.role ? `（${cast.role}）` : ""}`).join("・")}`),
    answerMemberIds: ids,
    refs: works.map((work) => ({ type: kind[2], id: work.id })),
    evidence: [evidence("舞台・声優の出演記録")],
  });
}
// 【R17】グループの冠ラジオ・冠番組（groupActivities.js）
export function answerGroupPrograms(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  if (parsed.memberIds.length || parsed.songIds.length) return null;
  const kind = /冠ラジオ|ラジオ番組|レギュラーラジオ/.test(raw) ? "radio" : /冠番組|冠バラエティ/.test(raw) ? "tv" : null;
  if (!kind || !/＝LOVE|=LOVE|イコラブ|グループ|冠/.test(raw)) return null;
  const year = /(20\d{2})年(に)?(始ま|スタート|開始|から)/.exec(raw)?.[1] ?? null;
  const ongoing = /今も|今の|現在|続いて|やってる/.test(raw);
  const withGroup = /≠ME|ノイミー/.test(raw) ? "≠ME" : /≒JOY|ニアジョイ/.test(raw) ? "≒JOY" : null;
  let list = GROUP_ACTIVITIES_FOR_QA.filter((activity) => activity.type === kind && (!year || String(activity.startDate ?? "").startsWith(year)) && (!ongoing || activity.status === "ongoing") && (!withGroup || `${activity.title} ${activity.description ?? ""}`.includes(withGroup)));
  const what = `${year ? `${year}年に始まった` : ongoing ? "今も続いている" : ""}${withGroup ? `${withGroup}と一緒の` : ""}＝LOVE の冠${kind === "radio" ? "ラジオ" : "番組"}`;
  if (!list.length) return notFound("groupPrograms", `${what}は、アプリに登録されていません。`, { reason: "noData", evidence: [evidence("グループの活動の記録")] });
  list = list.sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  return result(QA_STATUS.ANSWER, "groupPrograms", {
    handled: withGroup ? ["otherGroup"] : [],
    text: `${what}は、${list.map((activity) => `「${activity.title}」`).join("・")}です。`,
    details: list.map((activity) => `「${activity.title}」：${activity.startDate ? `${formatQaDate(activity.startDate)}〜` : ""}${activity.endDate ? formatQaDate(activity.endDate) : activity.status === "ongoing" ? "（続いています）" : ""}${activity.description ? `　${firstSentence(activity.description)}` : ""}`),
    refs: list.map((activity) => ({ type: "activity", id: activity.id })),
    evidence: [evidence("グループの活動の記録", { urls: list.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 2) })],
  });
}

// 【R17】姉妹グループ（js/data/sisterGroups.js。グループの紹介ページと同じデータ）
const SISTER_WORDS = [[/≠ME|ノイミー|のいみー|ノットイコールミー/i, "not-equal-me"], [/≒JOY|ニアジョイ|にあじょい|ニアリーイコールジョイ/i, "nearly-equal-joy"]];
export function answerSisterGroups(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  let ids = SISTER_WORDS.filter(([pattern]) => pattern.test(raw)).map(([, id]) => id);
  // 順番の言葉（データの説明の「2番目」「3番目」）
  if (!ids.length && /(次に|2番目|二番目)(に)?(手がけ|プロデュース|でき)/.test(raw)) ids = ["not-equal-me"];
  if (!ids.length && /(3番目|三番目|一番新しい|新しくできた|最後にでき)/.test(raw) && /グループ|方|ほう/.test(raw)) ids = ["nearly-equal-joy"];
  const asksList = /プロデュース(して|する|してる)?(る|してる)?(ほかの|他の)?グループ|姉妹グループ|ほかに(何|なに)(が|の)?グループ|グループ(って)?ほかに|それぞれ.*(グループ名|発表)/.test(raw);
  if (!ids.length && !asksList) return null;
  if (parsed.memberIds.length || parsed.songIds.length) return null;
  const evidenceList = [evidence("＝LOVE の紹介（姉妹グループ）", { urls: SISTER_GROUPS.flatMap((group) => group.sourceUrls ?? []).slice(0, 2) })];
  if (!ids.length) {
    return result(QA_STATUS.ANSWER, "sisterGroups", { handled: ["otherGroup", "announced"], text: `指原莉乃がプロデュースしているのは、＝LOVE のほかに${SISTER_GROUPS.map((group) => group.name).join("・")}です（登録上）。`, details: SISTER_GROUPS.map((group) => `${group.name}（${group.reading}）：${group.description}`), refs: SISTER_GROUPS.map((group) => ({ type: "group", id: group.id })), evidence: evidenceList });
  }
  if (ids.length !== 1) return null;
  const group = SISTER_GROUPS.find((entry) => entry.id === ids[0]);
  if (!group) return null;
  if (/リーダー/.test(raw)) {
    if (!group.leader) return notFound("sisterGroups", `${group.name}のリーダーは、アプリに登録されていません。`, { reason: "noData", handled: ["otherGroup"] });
    return result(QA_STATUS.ANSWER, "sisterGroups", { handled: ["otherGroup"], text: `${group.name}のリーダーは${group.leader}です（登録上）。`, refs: [{ type: "group", id: group.id }], evidence: evidenceList });
  }
  if (/どんな|とは|って何|ってなに|紹介|何番目|いつ|発表/.test(raw) && !/メンバー|センター|曲|CD|ライブ/.test(raw)) {
    return result(QA_STATUS.ANSWER, "sisterGroups", { handled: ["otherGroup", "announced"], text: `${group.name}（${group.reading}）は、${group.description}`, refs: [{ type: "group", id: group.id }], evidence: evidenceList });
  }
  return null;
}
