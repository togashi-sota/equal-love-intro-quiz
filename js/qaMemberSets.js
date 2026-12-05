// 【R25】質問AI：記録（CM・企業コラボ・個人活動・声優・舞台）で人を集める集合（2026-12-05 新設）。DOM に触れない。
//  - 和：「AOKIのキャンペーンキャラクターか、アサヒのチューハイ開発か、どっちかに入ってるメンバー」
//  - 積：「ソフトバンクのCMにも、アサヒの開発にも参加してるメンバー」
//  - 差：「アサヒのチューハイ開発のメンバーのうち、AOKIのキャラクターには入ってない人」
//  - 絞る：「舞台のけものフレンズに出てたメンバーのうち、もう卒業してる人」「〜のうち、今もいる人」
//  - 1つ：「始球式をやったことがあるメンバー」「地元の大使をやってるメンバー」（ふつうの答えが文字で探しただけの弱い答えのときに使う）
// 1つずつの「記録の言い方」は、記録の索引（js/qaRecords.js）で記録に決める。どれか1つでも決まらなければ答えない（条件の一部だけで答えない）。
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { findRecordsInText, qaRecords } from "./qaRecords.js";
import { makeResultSet, memberItems } from "./qaResultSet.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const nameOf = (id) => MEMBER_BY_ID.get(id)?.name ?? id;
const ASKS_MEMBERS = /メンバー|誰|だれ|人|子|全員/;
const NOT_IN = /(に|には|では|で)?(入って|出て|参加して|選ばれて|出演して|起用されて)(い)?(ない|なくて|ません)|(入って|参加して|出て)ない|以外|じゃない/;
const KIND_HINTS = [
  [/舞台|ミュージカル|朗読劇/, (record) => record.type === "stage"],
  [/アニメ|声優|声で|声を|声の/, (record) => record.type === "voice"],
  [/CM|キャンペーン|広告|キャラクター|コラボ|開発|モデル/i, (record) => record.type === "commercial"],
];
// 記録の言い方 → 人（決まらなければ null）
function membersOfPhrase(phrase) {
  let hits = findRecordsInText(phrase, { minScore: 3, minCoverage: 0.6 });
  if (!hits.length) return null;
  const top = hits[0].score;
  hits = hits.filter((hit) => hit.score === top);
  const hinted = hits.filter((hit) => KIND_HINTS.some(([pattern, fits]) => pattern.test(phrase) && fits(hit.record)));
  if (hinted.length) hits = hinted;
  const records = hits.map((hit) => hit.record);
  // グループ全体の記録（人が決まらない）は使わない
  if (records.some((record) => !record.memberIds)) return null;
  const ids = [...new Set(records.flatMap((record) => record.memberIds))];
  if (!ids.length) return null;
  return { ids, records, label: records.length === 1 ? records[0].title : `${records[0].title} など` };
}
// 種類の言葉だけの記録（「始球式」「大使」）：個人活動の名前・種類で集める
const ACTIVITY_KINDS = [
  { pattern: /始球式|ファーストピッチ|セレモニアルピッチ/, test: (record) => /始球式|ファーストピッチ|セレモニアルピッチ/.test(record.text), label: "始球式" },
  { pattern: /大使|アンバサダー/, test: (record) => record.kind === "ambassador", label: "大使・アンバサダー" },
];
function membersOfActivityKind(text) {
  const kind = ACTIVITY_KINDS.find((entry) => entry.pattern.test(text));
  if (!kind) return null;
  let records = qaRecords().filter((record) => record.type === "activity" && kind.test(record));
  // 「地元の」：その人の出身の都道府県が、記録（名前・説明）に書かれているものだけ
  if (/地元|出身地の|ふるさと|故郷/.test(text)) {
    records = records.filter((record) => record.memberIds.some((id) => {
      const place = MEMBER_BY_ID.get(id)?.birthplace;
      return place && (record.text.includes(place) || record.text.includes(place.replace(/[都府県]$/, "")));
    }));
  }
  const ids = [...new Set(records.flatMap((record) => record.memberIds))];
  return ids.length ? { ids, records, label: kind.label } : null;
}

const base = { status: "answer", evidence: [{ label: "CM・企業コラボ・個人活動・舞台・声優の記録", checkedAt: null, urls: [] }], handled: ["memberSet"] };
const sourcesOf = (...groups) => groups.flatMap((group) => group.records).slice(0, 10).map((record) => ({ file: record.file, key: record.id }));
const listText = (ids) => ids.map((id) => `${nameOf(id)}${MEMBER_BY_ID.get(id)?.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・");
// 詳しくには、答えでない人の名前を並べない（記録の名前だけ）
// 使った記録は refs にも残す（次の「どこの球場？」「それはいつ？」が、その記録を指せるように）
const REF_TYPE = { activity: "activity", groupActivity: "activity", commercial: "commercial", voice: "voice", stage: "stage" };
// 【R27】答えの人たちを一覧（resultSet）にもする（次の「その中で2001年以降に生まれた人は？」で絞れるように）
const answerOf = (intent, ids, text, groups) => ({ ...base, intent, text, answerMemberIds: ids, answerCount: ids.length, resultSet: ids.length >= 2 ? makeResultSet("member", `${groups.map((group) => group.label).join("・")}のメンバー`, memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given") : null, details: groups.flatMap((group) => group.records).slice(0, 6).map((record) => `使った記録：${record.title}`), refs: [...ids.map((id) => ({ type: "member", id })), ...groups.flatMap((group) => group.records).slice(0, 8).map((record) => ({ type: REF_TYPE[record.type] ?? record.type, id: record.id }))], sourceRecords: sourcesOf(...groups) });
// 最後の「〜しているメンバーは？」の部分が、人を聞く言い方だけか（「〜メンバーで一番背が高いのは」「〜をした球場は」は、ほかのことを聞いている）
const MEMBER_TAIL = /^(に|で|を|の|が|も)?[、,\s]*(参加|入って|入った|出て|出た|選ばれ|出演|声で出て|起用|就任|担当|務め|やって|やった|した|して)?[^、。？?]{0,10}?(メンバー|人|子|方)(たち)?(を|は|って|が)?(全員|全部|みんな)?(誰|だれ)?(と誰)?(か)?(教えて|知りたい|いる|いますか|挙げて)?(\?|？|。)?$/;
// 1つの記録の言い方に、ほかの条件（年・日付・場所・一番・前の話）が入っていないか
const EXTRA_CONDITION = /\d|年|月|日|球場|場所|一番|最も|何|いつ|どこ|出身|中で|うち|その|この|さっき|前の|同じ|以外|じゃない|ない|背|年上|年下|色|曲/;

// 【R27】言い方の順番・助詞・読点が違っても読める集合の読み方（今までの決まった形で読めなかったときに使う）。
//  文の最後の「（〜した）メンバーは？・人は？・誰？」を外し、のこりを「集合の言葉（両方・どちらか・けど〜ない・のうち〜も）」と
//  読点・「と」「か」で2つの記録の言い方に分ける。どちらの言い方も記録に決まるときだけ答える（決まらなければ null）。
const WHO_TAIL = /(メンバー|人|子)(たち)?(って|は|を|が)?[、,\s]*(誰|だれ)?(ですか|なの|かな|だっけ|教えて|を教えて)?[？?！!]*$|(?:のは|って)[、,\s]*(誰|だれ)[？?！!]*$/;
const PREDICATE = /(には|に|では|で|にも|でも|も)?[、,\s]*(声で|声を|MCを|MCで|キャラクターに|役で)?(参加し|出演し|出|入|選ばれ|起用され|担当し|務め|やっ|声を担当し|演じ)(て(い)?る|てた|ていた|て(い)?て|た|たことがある|たことのある|てる)?$/;
const trimOperand = (text) => String(text ?? "").replace(/^[、,\s]+|[、,\s]+$/g, "").replace(PREDICATE, "").replace(/(には|に|では|で|にも|でも|も|の|は|が|を)$/, "").replace(/(\d+|[二三四五六七八九])人$/, "").trim();
// 2つの言い方に分ける：読点（「Aと、B」「Aか、B」）を先に。読点が無いときだけ「と」「か」で（「とくべチューハイ」の「と」で切らないように、ちょうど2つになるときだけ）
function splitTwo(text, joint) {
  const clean = (parts) => parts.map((part) => part.trim().replace(new RegExp(`${joint}$`), "").trim()).filter((part) => part.length >= 2);
  const byComma = clean(text.split(/[、,]\s*/));
  if (byComma.length === 2) return byComma;
  if (byComma.length > 2) return null;
  const byJoint = clean(text.split(joint));
  return byJoint.length === 2 ? byJoint : null;
}
function readLooseMemberSet(raw) {
  const tail = WHO_TAIL.exec(raw);
  if (!tail) return null;
  const body = raw.slice(0, tail.index).trim();
  if (body.length < 6) return null;
  // 差：「A には入ってるけど、B には出てない」「A に出てて B に出てない」
  // 「Aに出てて、Bには出てない」（て形でつなぐ）も差
  const diff = /^(.+?)(?:けど|けれど|けれども|のに|が)[、,\s]*(.+?)(?:には|に|では|で)?[、,\s]*(?:入って|出て|参加して|選ばれて|出演して|起用されて|声を担当して)(?:い)?(?:ない|なかった|ません)(?:けど)?$/.exec(body)
    ?? /^(.+?(?:入って|出て|参加して|選ばれて|出演して|起用されて|声を担当して|やって)(?:い)?(?:て|る|た))[、,]\s*(.+?)(?:には|に|では|で)?[、,\s]*(?:入って|出て|参加して|選ばれて|出演して|起用されて|声を担当して|やって)(?:い)?(?:ない|なかった|ません)$/.exec(body);
  if (diff) return { op: "diff", parts: [diff[1], diff[2]] };
  // 積（のうち〜も）：「A 5人のうち、B にも出た」
  const within = /^(.+?)(?:の)?(?:メンバー|人たち)?(?:のうち|の中で|の中から|のなかで)[、,\s]*(.+?)(?:にも|でも|も)[、,\s]*(?:出|入|参加|選ばれ|起用|出演|声)/.exec(body);
  if (within) return { op: "and", parts: [within[1], within[2]] };
  // 積：「A と（、）B（、）両方に」「A と B、どっちにも」
  const both = /^(.+?)(?:の|、|,)?[、,\s]*(?:両方|両方とも|どちらにも|どっちにも|どちらも|どっちも|2つとも|二つとも)/.exec(body);
  if (both) {
    const parts = splitTwo(both[1], "と");
    if (parts) return { op: "and", parts };
  }
  // 和：「A か（、）B（、）どっちかで」「A か B のどちらか」
  const either = /^(.+?)(?:の|、|,)?[、,\s]*(?:どっちか|どちらか|いずれか|片方)/.exec(body);
  if (either) {
    const parts = splitTwo(either[1], "か");
    if (parts) return { op: "or", parts };
  }
  return null;
}
function answerLooseMemberSet(raw) {
  const read = readLooseMemberSet(raw);
  if (!read) return null;
  const groups = read.parts.map((part) => membersOfPhrase(trimOperand(part)));
  if (groups.some((group) => !group)) return null;
  // 同じ記録を2回指していたら、集合の質問ではない
  if (groups[0].records.some((record) => groups[1].records.includes(record))) return null;
  const [a, b] = groups;
  if (read.op === "diff") {
    const ids = a.ids.filter((id) => !b.ids.includes(id));
    return answerOf("memberSetDiff", ids, ids.length ? `「${a.label}」に入っていて、「${b.label}」には入っていないのは${listText(ids)}です。` : `「${a.label}」のメンバーは、全員「${b.label}」にも入っています。`, groups);
  }
  if (read.op === "and") {
    const ids = a.ids.filter((id) => b.ids.includes(id));
    return answerOf("memberSetIntersection", ids, ids.length ? `「${a.label}」と「${b.label}」の両方に入っているのは、${listText(ids)}です。` : `「${a.label}」と「${b.label}」の両方に入っている人は、登録上いません。`, groups);
  }
  const ids = [...new Set([...a.ids, ...b.ids])];
  return answerOf("memberSetUnion", ids, `「${a.label}」か「${b.label}」のどちらかに入っているのは、${listText(ids)}です（${ids.length}人）。`, groups);
}

// 戻り値：答えの形 ／ null
export function answerMemberSetQuestion(rawText, options = {}) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  if (!ASKS_MEMBERS.test(raw)) return null;
  const strict = answerMemberSetStrict(raw, options);
  if (strict || options.allowSingle) return strict;
  return answerLooseMemberSet(raw);
}

function answerMemberSetStrict(raw, { allowSingle = false } = {}) {
  // 差・絞る：「A のメンバーのうち、B」
  const within = /^(.{3,40}?)(の)?(メンバー|人|人たち|子)?(のうち|の中で|の中から|のなかで|のなか)[、,\s]*(.{2,40})$/.exec(raw);
  if (within) {
    const left = membersOfPhrase(within[1]) ?? membersOfActivityKind(within[1]);
    if (!left) return null;
    const right = within[5];
    if (!/^(もう|今も|現役|今の)?[^、。？?]{0,24}(卒業|いる|現役|メンバー|人|子|入って|参加して|出て|選ばれて)/.test(right) || /一番|最も|何|いつ|どこ|年上|年下|背|曲|出身/.test(right)) return null;
    if (/卒業(して|した|済)|もう(いない|卒業)|元メンバー|やめた|脱退/.test(right)) {
      const ids = left.ids.filter((id) => MEMBER_BY_ID.get(id)?.status === MEMBER_STATUS.GRADUATED);
      return answerOf("memberSetFilter", ids, ids.length ? `「${left.label}」のメンバーのうち、卒業しているのは${listText(ids)}です。` : `「${left.label}」のメンバーに、卒業したメンバーはいません（登録上）。`, [left]);
    }
    if (/今も(いる|グループ|イコラブ|＝LOVE|=LOVE)|現役|今のメンバー|卒業して(い)?ない/.test(right)) {
      const ids = left.ids.filter((id) => MEMBER_BY_ID.get(id)?.status === MEMBER_STATUS.ACTIVE);
      return answerOf("memberSetFilter", ids, `「${left.label}」のメンバーのうち、今のメンバーは${ids.length ? listText(ids) : "いません"}です。`, [left]);
    }
    if (NOT_IN.test(right)) {
      const rightPhrase = right.replace(NOT_IN, " ").replace(/(人|メンバー|子)(は|って)?[？?]?$/, "");
      const other = membersOfPhrase(rightPhrase);
      if (!other) return null;
      const ids = left.ids.filter((id) => !other.ids.includes(id));
      return answerOf("memberSetDiff", ids, ids.length ? `「${left.label}」のメンバーのうち、「${other.label}」に入っていないのは${listText(ids)}です。` : `「${left.label}」のメンバーは、全員「${other.label}」にも入っています。`, [left, other]);
    }
    return null;
  }
  // 積：「A と B の両方に」「A と B のどちらにも」
  const both = /^(.{2,40}?)と[、,\s]*(.{2,40}?)の(両方|どちらにも|どっちにも|どちらも|どっちも)(に|で|を)?[、,\s]*(.*)$/.exec(raw);
  if (both && MEMBER_TAIL.test(both[5] ?? "")) {
    const groups = [both[1], both[2]].map((part) => membersOfPhrase(part));
    if (groups.some((group) => !group)) return null;
    const ids = groups[0].ids.filter((id) => groups[1].ids.includes(id));
    return answerOf("memberSetIntersection", ids, ids.length ? `「${groups[0].label}」と「${groups[1].label}」の両方に入っているのは、${listText(ids)}です。` : `「${groups[0].label}」と「${groups[1].label}」の両方に入っているメンバーはいません（登録上）。`, groups);
  }
  // 和：「A か、B か、どっちか」「A か B のどちらか」「『A』か『B』のどっちか」
  const orText = raw.replace(/([』」])か(?=[『「])/g, "$1か、").replace(/([』」])の(どっちか|どちらか|いずれか)/g, "$1か、$2");
  const orParts = orText.split(/か[、,\s]+|かの?(?=どっちか|どちらか|いずれか)/).map((part) => part.trim()).filter(Boolean);
  const isOr = /どっちか|どちらか|いずれか|片方/.test(orText) || /か[、,\s]+/.test(orText);
  if (isOr && orParts.length >= 3 && /どっちか|どちらか|いずれか/.test(orParts[orParts.length - 1]) && MEMBER_TAIL.test(orParts[orParts.length - 1].replace(/^(の)?(どっちか|どちらか|いずれか)(一方|片方)?/, ""))) {
    const groups = orParts.slice(0, -1).map((part) => membersOfPhrase(part));
    if (groups.length < 2 || groups.some((group) => !group)) return null;
    const ids = [...new Set(groups.flatMap((group) => group.ids))];
    return answerOf("memberSetUnion", ids, `${groups.map((group) => `「${group.label}」`).join("か")}のどちらかに入っているのは、${listText(ids)}です（${ids.length}人）。`, groups);
  }
  // 積：「A にも、B にも」「A も B も」
  const andParts = raw.split(/にも[、,\s]*/).map((part) => part.trim()).filter(Boolean);
  if (andParts.length >= 3 && MEMBER_TAIL.test(andParts[andParts.length - 1])) {
    const groups = andParts.slice(0, -1).map((part) => membersOfPhrase(part));
    if (groups.some((group) => !group)) return null;
    const ids = groups.reduce((acc, group) => acc.filter((id) => group.ids.includes(id)), groups[0].ids);
    return answerOf("memberSetIntersection", ids, ids.length ? `${groups.map((group) => `「${group.label}」`).join("にも")}にも入っているのは、${listText(ids)}です。` : `${groups.map((group) => `「${group.label}」`).join("と")}の両方に入っているメンバーはいません（登録上）。`, groups);
  }
  // 1つ：記録の名前（「AOKIのキャンペーンキャラクターに選ばれたメンバー」）・種類の言葉（始球式・大使）で集める
  if (allowSingle) {
    // 【R26】「とちぎ未来大使を務めてるメンバー」「〜に任命されたメンバー」も記録の名前の言い方
    const ofRecord = /^(.{3,40}?)(に|で|の|を)(選ばれた|選ばれてる|出てる|出てた|出た|出演した|出演してる|参加した|参加してる|入ってる|入った|起用された|就任した|やってる|やった|担当した|担当してる|務めてる|務めている|務めた|任命された|しているの|してる)?(メンバー|人|子)(は|って|を|が)?(誰|だれ|全員|教えて|いる)?/.exec(raw);
    // 質問の全体が「（記録）に入っているメンバーは？」の形で、記録の言い方にほかの条件が無いときだけ
    const whole = ofRecord && MEMBER_TAIL.test(raw.slice(ofRecord.index + ofRecord[1].length)) && !EXTRA_CONDITION.test(ofRecord[1]);
    const named = whole ? membersOfPhrase(ofRecord[1]) : null;
    if (named && named.records.length === 1) return answerOf("memberSetRecord", named.ids, `「${named.label}」に入っているのは、${listText(named.ids)}です（${named.ids.length}人・登録上）。`, [named]);
    const kindMatch = /^(.{0,30}?)(始球式|ファーストピッチ|セレモニアルピッチ|大使|アンバサダー)(を|に|の|で)?/.exec(raw);
    const kindWhole = kindMatch && !EXTRA_CONDITION.test(kindMatch[1].replace(/地元の|プロ野球の|観光とか|PRの|ＰＲの|(野球場|球場|スタジアム)の(マウンド)?(で|に)?|マウンド(で|に|から)?/g, "")) && MEMBER_TAIL.test(raw.slice(kindMatch.index + kindMatch[0].length).replace(/^(を|に|の)?(やった|やってる|した|している|してる|務めた|務めてる|担当した|任命された|就任した)?(こと(が|の)?ある)?/, ""));
    const single = kindWhole ? membersOfActivityKind(raw) : null;
    if (single) return answerOf("memberSetActivity", single.ids, `${single.records.map((record) => `「${record.title}」`).slice(0, 6).join("・")}の記録があるのは、${listText(single.ids)}です（個人活動の記録・${single.ids.length}人）。`, [single]);
  }
  return null;
}

// 【R27】名前を挙げた2〜4人が「一緒に・2人で・そろって」出た記録（「莉沙と衣織が2人でWebモデルやったブランド」「大谷・佐々木・野口の3人そろって出てるCM」）：
// 全員が入っている記録を探し、種類の言葉（CM・モデル・番組・舞台・アニメ）で絞る。「N人で」と人数を言ったら、ちょうどその人数の記録を先に使う
const JOINT_WORD = /一緒|いっしょ|[2-4２-４二三四]人(で|そろって|揃って|とも)|ふたりで|そろって|揃って|共演|ともに|2人とも|二人とも/;
const JOINT_KINDS = [
  [/CM|コマーシャル|広告|キャンペーン/i, (record) => record.type === "commercial"],
  [/モデル/, (record) => /モデル/.test(`${record.title} ${record.raw?.kind ?? ""} ${record.raw?.description ?? ""} ${record.raw?.role ?? ""}`)],
  [/舞台|ミュージカル|朗読劇/, (record) => record.type === "stage"],
  [/アニメ|声優|声で|声の/, (record) => record.type === "voice"],
  [/番組|ラジオ|テレビ|レギュラー/, (record) => record.type === "activity" && /番組|ラジオ|テレビ|TV|レギュラー|MC/i.test(`${record.title} ${record.raw?.kind ?? ""} ${record.raw?.category ?? ""}`)],
];
export function answerJointRecords(rawText, memberIds) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (memberIds.length < 2 || memberIds.length > 4 || !JOINT_WORD.test(raw)) return null;
  if (!/何|どこ|どれ|ある|教えて|って[？?]?$|は[？?]?$/.test(raw)) return null;
  const kind = JOINT_KINDS.find(([pattern]) => pattern.test(raw));
  if (!kind && !/仕事|活動|記録|ブランド|企業|会社/.test(raw)) return null;
  // 2人の CM・舞台・アニメは、今までの読み方（2つの質問に分けて両方に共通するもの）に任せる（種類の絞り方がくわしい）
  if (memberIds.length === 2 && kind && !/モデル|番組|ラジオ|テレビ|レギュラー/.test(kind[0].source.split("|")[0])) return null;
  let records = qaRecords().filter((record) => record.memberIds && memberIds.every((id) => record.memberIds.includes(id)));
  if (kind) records = records.filter((record) => kind[1](record));
  if (!records.length) return null;
  const stated = /([2-4２-４二三四])人(で|そろって|揃って|とも)/.exec(raw)?.[1];
  const count = stated ? Number(String(stated).normalize("NFKC").replace(/[二三四]/, (c) => "二三四".indexOf(c) + 2)) : null;
  if (count === memberIds.length && records.some((record) => record.memberIds.length === count)) records = records.filter((record) => record.memberIds.length === count);
  const names = memberIds.map(nameOf).join("・");
  const titles = [...new Set(records.map((record) => record.title))].slice(0, 6);
  return { ...base, intent: "memberJointRecords", text: `${names}が一緒に出ている記録は、${titles.map((title) => `「${title}」`).join("・")}です。`, details: records.slice(0, 6).map((record) => `${record.title}（${record.memberIds.map(nameOf).join("・")}）`), refs: records.slice(0, 6).map((record) => ({ type: REF_TYPE[record.type] ?? "activity", id: record.id })), sourceRecords: sourcesOf({ records }) };
}

