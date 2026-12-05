// 【R25】質問AI：メンバー同士の共通点・違い（2026-12-05 新設）。DOM に触れない。
// 1) 「X と（性質）が同じ・一緒・かぶってる・まったく同じメンバーは？」：X を除いて、その性質の値が同じメンバー（性質が2つ以上なら全部同じ人）
// 2) 「A と B、（性質1）と（性質2）は（それぞれ）同じ？違う？」：2人の性質を1つずつ比べる（同じ・違う と、それぞれの値）
// 性質：血液型・出身（都道府県）・星座・身長・メンバーカラー・誕生月・誕生日（月日）・生まれ年（同い年）。値が登録されていない人は比べない。
// 【決まり】名前の人と性質と「同じ・違う」の言い方を全部読めたときだけ答える（読めなければ null。今までの答え方に任せる）。
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const ATTRIBUTES = [
  { key: "bloodType", label: "血液型", pattern: /血液型/, value: (m) => m.bloodType ?? null, show: (v) => v },
  { key: "birthplace", label: "出身", pattern: /出身|地元|生まれ(た)?(場所|県|都道府県|ところ)|出身地/, value: (m) => m.birthplace ?? null, show: (v) => `${v}出身` },
  { key: "zodiacSign", label: "星座", pattern: /星座|[おしみか]?[ひつおうふかしおさいやみう]{1,3}座/, value: (m) => m.zodiacSign ?? null, show: (v) => v },
  { key: "heightCm", label: "身長", pattern: /身長|背の高さ|背丈|(背|せ)(が|の)?(高さ|同じ|一緒)/, value: (m) => (Number.isFinite(m.heightCm) ? m.heightCm : null), show: (v) => `${v}cm` },
  { key: "memberColor", label: "メンバーカラー", pattern: /メンバーカラー|メンカラ|イメージカラー/, value: (m) => m.memberColor?.name ?? null, show: (v) => `メンバーカラー${v}` },
  { key: "birthMonth", label: "誕生月", pattern: /誕生月|生まれ月|(同じ|一緒の)月(に)?生まれ|生まれた月/, value: (m) => (m.birthday ? Number(m.birthday.slice(5, 7)) : null), show: (v) => `${v}月生まれ` },
  { key: "birthMonthDay", label: "誕生日", pattern: /誕生日/, value: (m) => (m.birthday ? m.birthday.slice(5) : null), show: (v) => `誕生日${Number(v.slice(0, 2))}月${Number(v.slice(3))}日` },
  { key: "birthYear", label: "生まれ年", pattern: /同い年|同じ年(に)?生まれ|生まれ(た)?年|同学年/, value: (m) => (m.birthday ? Number(m.birthday.slice(0, 4)) : null), show: (v) => `${v}年生まれ` },
];
// 「同じ」の言い方・「違う」の言い方
const SAME_WORD = /同じ|おなじ|おんなじ|一緒|いっしょ|かぶ(って|る|り)|被(って|る|り)|共通|そろって|揃って|一致|同い年/;
const DIFF_WORD = /違う|ちがう|別々|異なる|違い/;
const ASK_WHO = /誰|だれ|どの(子|人|メンバー)|メンバー(は|って|を|いる|を教えて)?|子(は|って)?[？?]?$|人(は|って)?[？?]?$|いる[？?]?|いますか/;

function attributesIn(text) {
  // 「誕生日」は「誕生月」「同い年」と重ねない（「誕生日が早い」は比べる質問で、ここでは扱わない）
  const found = ATTRIBUTES.filter((attribute) => attribute.pattern.test(text));
  return found.filter((attribute) => !(attribute.key === "birthMonthDay" && found.some((other) => other.key === "birthMonth" || other.key === "birthYear")));
}

// parsed：parseQuestion の結果（memberIds を使う）
// 読み残し：名前・性質・「同じ／違う」・人を聞く言葉・つなぎの言葉を外して、意味のある言葉が残れば答えない（ほかの条件を落とさない）
// 長い言い方を先に外してから、1文字のつなぎの言葉を外す（「かぶってる」の「か」を先に外さない）
const FILLER_PHRASES = /(それぞれ|今の|今いる|現役|現メンバー|メンバー|ほかに|他に|だけど|だよね|かな|なの|なん|ですか|です|ますか|まったく|全く|ぴったり|ちょうど|本当に|ほんとに|同じ|おなじ|おんなじ|一緒|いっしょ|かぶ(って|る|り)|被(って|る|り)|共通|そろって|揃って|一致|違う|ちがう|別々|異なる|違い|教えて|知りたい|って|とも|けど|いる|いた|ある|誰|だれ|どの|どう)/g;
const FILLER = /(の|は|が|と|も|で|か|に|を|子|人|る|？|\?|、|,|。|！|!|\s)/g;
function leftover(text, names, attributes) {
  let rest = text;
  names.filter(Boolean).sort((a, b) => b.length - a.length).forEach((name) => (rest = rest.split(name).join(" ")));
  attributes.forEach((attribute) => (rest = rest.replace(new RegExp(attribute.pattern.source, "g"), " ")));
  rest = rest.replace(/都道府県|県/g, " ");
  return rest.replace(FILLER_PHRASES, "").replace(FILLER, "").trim();
}
export function answerMemberCommon(rawText, { memberIds = [], names = [] } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  if (!SAME_WORD.test(text) && !DIFF_WORD.test(text)) return null;
  // 比べる質問（早い・高い・多い・年上）は、ここでは扱わない
  if (/早い|遅い|高い|低い|多い|少ない|年上|年下|どっちが|どちらが|何歳(差|離れ)|いくつ離れ/.test(text)) return null;
  const attributes = attributesIn(text);
  if (!attributes.length) return null;
  // 生まれ年（同い年・同じ年に生まれた）だけの質問は、今までの答え方（bornYearGroup・sameAge）に任せる
  if (attributes.every((attribute) => attribute.key === "birthYear")) return null;
  const memberNames = [...names, ...memberIds.map((id) => MEMBER_BY_ID.get(id)?.name)].filter(Boolean).map((name) => String(name).normalize("NFKC"));
  if (leftover(text, memberNames, attributes).length >= 2) return null;
  const ids = [...new Set(memberIds)].filter((id) => MEMBER_BY_ID.has(id));
  const activeOnly = /今の|今いる|現役|現メンバー|いまの/.test(text);
  const base = { status: "answer", evidence: [{ label: "メンバーのデータ（プロフィール）", checkedAt: null, urls: [] }], handled: ["memberCommon"] };

  // 2) 2人の性質を比べる
  if (ids.length === 2 && !ASK_WHO.test(text.replace(/メンバー(と|の)/g, ""))) {
    const [a, b] = ids.map((id) => MEMBER_BY_ID.get(id));
    const rows = attributes.map((attribute) => ({ attribute, va: attribute.value(a), vb: attribute.value(b) }));
    if (rows.some((row) => row.va === null || row.vb === null)) return null;
    const lines = rows.map(({ attribute, va, vb }) => (va === vb ? `${attribute.label}は、どちらも${attribute.show(va)}で同じです` : `${attribute.label}は違います（${a.name}は${attribute.show(va)}・${b.name}は${attribute.show(vb)}）`));
    return { ...base, intent: "memberCommonCompare", text: `${a.name}と${b.name}の${rows.map((row) => row.attribute.label).join("と")}：${lines.join("。")}。`, details: rows.map(({ attribute, va, vb }) => `${attribute.label}：${a.name} ${attribute.show(va)}／${b.name} ${attribute.show(vb)}`), answerMemberIds: ids, sourceRecords: ids.map((id) => ({ file: "js/data/members.js", key: id })) };
  }
  // 1) 1人と同じ性質のメンバー
  if (ids.length === 1 && SAME_WORD.test(text) && ASK_WHO.test(text)) {
    const subject = MEMBER_BY_ID.get(ids[0]);
    const values = attributes.map((attribute) => ({ attribute, value: attribute.value(subject) }));
    if (values.some((entry) => entry.value === null)) return null;
    const same = MEMBERS.filter((member) => member.id !== subject.id && (!activeOnly || member.status === MEMBER_STATUS.ACTIVE) && values.every(({ attribute, value }) => attribute.value(member) === value));
    const label = values.map(({ attribute, value }) => attribute.show(value)).join("・");
    if (!same.length) return { ...base, intent: "memberCommonSame", text: `${subject.name}と同じ（${label}）${activeOnly ? "今の" : ""}メンバーは、ほかにいません（0人・登録上）。`, answerCount: 0, answerMemberIds: [], details: ["値が登録されていないメンバー（卒業メンバーなど）は比べていません。"], sourceRecords: [{ file: "js/data/members.js", key: subject.id }] };
    return { ...base, intent: "memberCommonSame", text: `${subject.name}と同じ（${label}）メンバーは、${same.map((member) => `${member.name}${member.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}です（${subject.name}を除く）。`, answerMemberIds: same.map((member) => member.id), details: same.map((member) => `${member.name}：${values.map(({ attribute }) => attribute.show(attribute.value(member))).join("・")}`), sourceRecords: [subject, ...same].slice(0, 8).map((member) => ({ file: "js/data/members.js", key: member.id })) };
  }
  return null;
}

// 【R27】名前を挙げずに「同じ（性質）のメンバー同士は？」：今のメンバーを性質の値で分け、2人以上（「3人そろって」なら3人以上）いる組を全部答える
//  「身長がぴったり同じメンバー同士の組み合わせ」「誕生日が同じ月のメンバー同士」「2000年生まれでそろってる同い年組」「出身の都道府県がかぶってるメンバー」
const GROUP_WORD = /同士|どうし|組み合わせ|組(み)?|ペア|かぶって|被って|そろって|揃って|同じ|一緒|同い年/;
export function answerMemberGroups(rawText, { inDialog = false } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  // 「同士・組み合わせ・ペア・かぶってる・そろってる」のように、組を聞く言い方のときだけ（「同じ月に生まれたメンバーっている？」は会話の前の人と比べる質問のことがある）
  if (!/同士|どうし|組み合わせ|ペア|[^仕]組|かぶって|被って|そろって|揃って/.test(text) || !/メンバー|人|子|組|誰|だれ|同士|何年/.test(text)) return null;
  if (inDialog && !/同士|どうし|組み合わせ|ペア|組/.test(text)) return null;
  // 1人の人・ほかのグループの人・記録と比べる質問（「リーダーと血液型が同じ」「誰かの誕生日とかぶってる」「〜と一緒にラジオ」）は使わない
  if (/と(血液型|誕生日|出身|身長|星座|メンバーカラー|生まれ|同い年|同じ)|誰か|他に|ほかに|リーダー|≠ME|≒JOY|ノイミー|ニアジョイ|公演|ドーム|ラジオ|日と/.test(text)) return null;
  // 比べる・数える・ほかの記録の言葉があれば使わない（今までの答え方に任せる）
  if (/一番|いちばん|最も|より|どっち|どちら|曲|センター|ライブ|CM|番組|ユニット|シングル|卒業|加入|年上|年下|差/.test(text)) return null;
  const attributes = attributesIn(text.replace(/同い年/, "同い年 生まれ年")).filter((attribute) => attribute.key !== "birthMonthDay" || !/月/.test(text));
  // 「誕生日が同じ月」は誕生月
  const attribute = /誕生日[^、。？?]{0,4}同じ月|同じ月/.test(text) ? ATTRIBUTES.find((entry) => entry.key === "birthMonth") : attributes.length === 1 ? attributes[0] : null;
  if (!attribute) return null;
  const minSize = /([3３三])人(そろって|揃って|以上|も)/.test(text) ? 3 : 2;
  const year = /((?:19|20)\d{2})年(生まれ)?/.exec(text)?.[1];
  const pool = MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED && attribute.value(member) !== null && attribute.value(member) !== undefined);
  const groups = new Map();
  pool.forEach((member) => {
    const value = attribute.value(member);
    groups.set(value, [...(groups.get(value) ?? []), member]);
  });
  let hits = [...groups.entries()].filter(([, members]) => members.length >= minSize);
  if (year && attribute.key === "birthYear") hits = hits.filter(([value]) => String(value) === year);
  // 値を言ったとき（「O型同士」「1月生まれ同士」）は、その値の組だけ
  const valueSaid = hits.filter(([value]) => { const shown = attribute.show(value).replace(/出身$|生まれ$|^誕生日|^メンバーカラー/g, ""); return shown && text.includes(shown); });
  if (valueSaid.length) hits = valueSaid;
  if (!hits.length) return { status: "answer", intent: "memberGroups", text: `今のメンバーで、${attribute.label}が同じ人${minSize >= 3 ? "が3人以上いる組" : "の組"}はありません（登録上）。`, details: [], evidence: [{ label: "メンバーのプロフィール", checkedAt: null, urls: [] }], answerMemberIds: [], candidates: [], links: [], related: [] };
  hits.sort((a, b) => String(a[0]).localeCompare(String(b[0]), "ja", { numeric: true }));
  const ids = hits.flatMap(([, members]) => members.map((member) => member.id));
  return {
    status: "answer",
    intent: "memberGroups",
    text: `今のメンバーで${attribute.label}が同じなのは、${hits.map(([value, members]) => `${attribute.show(value)}の${members.map((member) => member.name).join("・")}`).join("、")}です。`,
    details: [`${attribute.label}が登録されている今のメンバー${pool.length}人で比べました。`],
    answerMemberIds: ids,
    refs: ids.map((id) => ({ type: "member", id })),
    evidence: [{ label: "メンバーのプロフィール", checkedAt: null, urls: [] }],
    candidates: [], links: [], related: [],
  };
}

