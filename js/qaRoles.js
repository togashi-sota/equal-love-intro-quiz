// 質問AI：舞台・声優の役（2026-12-03新設・R18）。DOM に触れない。
//   - 「舞台『けものフレンズ』でツチノコ役だったのは？」「メギド72でネフィリムの声をやってるのは？」：役の名前 → 演じた人
//   - 「齊藤なぎさが駅メモのゲームで演じたキャラは？」：人 ＋ 作品 → 役の名前
// データ：js/data/memberStageVoice.js（STAGE_PRODUCTIONS・VOICE_APPEARANCES の casts）。登録に無い役は推測しない。
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { MEMBERS } from "./data/members.js";
import { normalizeTerm } from "./qaText.js";

const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const EVIDENCE = { label: "舞台・声優の出演記録（役名）", checkedAt: null, urls: [] };
const RECORDS = [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES];
const nameOf = (id) => MEMBERS.find((member) => member.id === id)?.name ?? null;
// 作品の名前の、質問で探す形（「」『』や副題を外した短い形も）
const titleKeys = (record) => {
  const title = String(record.title ?? "");
  const inner = [...title.matchAll(/[「『（(]([^」』）)]+)[」』）)]/g)].map((m) => m[1]);
  const head = title.replace(/[（(].*$/, "").replace(/^.*×＝LOVE\s*/, "");
  return [...new Set([title, head, ...inner, ...(record.aliases ?? [])].map((text) => normalizeTerm(text)).filter((key) => key.length >= 2))];
};
const ASKS_ROLE = /役|キャラ|声(を|の)?(やって|担当|演じ)|演じ/;

// 質問の文に出てくる作品（長い名前から）
function recordsIn(raw) {
  const text = normalizeTerm(raw);
  const hits = RECORDS.map((record) => ({ record, key: titleKeys(record).filter((key) => text.includes(key)).sort((a, b) => b.length - a.length)[0] })).filter((entry) => entry.key);
  if (!hits.length) return [];
  const longest = Math.max(...hits.map((entry) => entry.key.length));
  return hits.filter((entry) => entry.key.length === longest).map((entry) => entry.record);
}

export function answerRoleQuestion(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  if (!ASKS_ROLE.test(raw)) return null;
  const records = recordsIn(raw);
  if (!records.length) return null;
  // 人 ＋ 作品 → 役
  if (parsed.memberIds.length === 1) {
    const memberId = parsed.memberIds[0];
    const rows = records.flatMap((record) => (record.casts ?? []).filter((cast) => cast.memberId === memberId).map((cast) => ({ record, cast })));
    if (!rows.length) return make("notFound", "memberRole", { reason: "noData", text: `${nameOf(memberId)}が「${records[0].title}」で演じた役は、出演の記録に登録されていません。`, evidence: [EVIDENCE] });
    return make("answer", "memberRole", { text: `${nameOf(memberId)}が${rows.map((row) => `「${row.record.title}」（${row.record.yearLabel ?? ""}）で演じた役は「${row.cast.role}」`).join("、")}です。`, answerMemberId: memberId, details: rows.map((row) => row.record.period ?? row.record.description ?? "").filter(Boolean).slice(0, 2), evidence: [EVIDENCE] });
  }
  if (parsed.memberIds.length) return null;
  // 役の名前 → 人（作品の名前を外した残りに、役の名前がある）
  const rest = normalizeTerm(raw);
  const rows = records.flatMap((record) => (record.casts ?? []).filter((cast) => cast.role && normalizeTerm(cast.role).length >= 2 && rest.includes(normalizeTerm(cast.role))).map((cast) => ({ record, cast })));
  if (!rows.length) return null;
  const ids = [...new Set(rows.map((row) => row.cast.memberId))];
  return make("answer", "roleMember", { text: `${rows.map((row) => `「${row.record.title}」で「${row.cast.role}」を演じたのは${nameOf(row.cast.memberId)}`).join("、")}です。`, answerMemberIds: ids, answerMemberId: ids.length === 1 ? ids[0] : null, evidence: [EVIDENCE] });
}
