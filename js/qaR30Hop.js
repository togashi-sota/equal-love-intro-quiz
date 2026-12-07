// 質問AI R30：答えの人について、質問の最後で聞かれたプロフィールの値を足す（関係を1段のばす）（2026-12-07 v442 qa-r30 新設）。DOM に触れない。
//
// 例：「『虹の素』を歌っている2人は、それぞれどこの出身？」→ 今までの答え方は「歌っているのは佐々木舞香・野口衣織」で止まっていた。
//     答えの人（answerMemberIds）が決まっていて、質問の最後が「出身・誕生日・身長・血液型・メンバーカラー」を聞いていて、
//     答えの文にその値が無いときだけ、データ（members.js）の値を足す。答えの人が決まっていない・値が無い人がいるときは足さない。
import { MEMBERS } from "./data/members.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const formatDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : null;
};
// 質問の最後で聞いている値（「〜の出身は？」「〜はそれぞれどこの出身？」「〜の誕生日っていつ？」）
const ATTRIBUTES = [
  { re: /(出身|出身地|出身県|地元|生まれた(県|ところ|場所))(は|って|を|が)?(どこ|何県|なに県)?[？?。]*$|どこ(の)?(出身|生まれ)[？?。]*$|何県(の)?出身[？?。]*$/, label: "出身", value: (m) => m.birthplace },
  { re: /(誕生日|生年月日)(は|って)?(いつ|何日)?[？?。]*$|いつ生まれ[？?。]*$/, label: "誕生日", value: (m) => formatDate(m.birthday) },
  { re: /(身長|背の高さ)(は|って)?(何cm|何センチ|いくつ|どれくらい)?[？?。]*$/, label: "身長", value: (m) => (m.heightCm ? `${m.heightCm}cm` : null) },
  { re: /血液型(は|って)?(何型|なに型)?[？?。]*$/, label: "血液型", value: (m) => m.bloodType },
  { re: /(メンバーカラー|担当カラー|担当色)(は|って)?(何色|なに色)?[？?。]*$/, label: "メンバーカラー", value: (m) => m.memberColor?.name },
];
// すでにこの値を答える答え方（足さない）
const ATTRIBUTE_INTENTS = /^(memberBirthplace|memberBirthday|memberHeight|memberBloodType|memberColor|memberAttributes|memberProfile|listCompare|compareTwo)$/;

export function extendAnswerWithMemberAttribute(rawText, answer) {
  if (!answer || answer.status !== "answer" || ATTRIBUTE_INTENTS.test(answer.intent ?? "")) return null;
  const text = String(rawText ?? "").normalize("NFKC").trim();
  const attribute = ATTRIBUTES.find((entry) => entry.re.test(text));
  if (!attribute) return null;
  const ids = answer.answerMemberIds?.length ? answer.answerMemberIds : answer.answerMemberId ? [answer.answerMemberId] : [];
  if (!ids.length || ids.length > 6) return null;
  const members = ids.map((id) => MEMBER_BY_ID.get(id));
  if (members.some((member) => !member || !attribute.value(member))) return null;
  const values = members.map((member) => attribute.value(member));
  // 答えの文にもう値が全部あれば、足さない
  if (values.every((value) => String(answer.text ?? "").includes(value))) return null;
  const added = members.length === 1 ? `${members[0].name}の${attribute.label}は${values[0]}です。` : `${attribute.label}は、${members.map((member, index) => `${member.name}が${values[index]}`).join("、")}です。`;
  return {
    ...answer,
    intent: "memberHop",
    text: `${String(answer.text ?? "").trim()} ${added}`,
    details: [...(answer.details ?? []), `「${attribute.label}」は、答えの人のプロフィール（メンバーのデータ）から足しています。`],
    evidence: [...(answer.evidence ?? []), { label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] }],
    sources: [...(answer.sources ?? []), ...ids.map((id) => ({ file: "js/data/members.js", key: id }))],
    hopFrom: answer.intent,
  };
}
