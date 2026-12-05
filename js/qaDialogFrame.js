// 質問AI：会話の状態から、指す言葉を具体的な名前に置きかえる（R21・2026-12-03新設）。DOM に触れない。
//
// 会話の状態（js/qaDialog.js の conversation.dialog.turns：答えた1ターンずつの構造）を使って、
// 前の答えを指す言い方を、具体的な名前に置きかえた「1問として読める質問」を作る。答えるのは今の単発の仕組み（qaEngine.js）。
//   1. 並びの位置で指す（「最初に挙げた方の〜」「2番目に名前が出た人の〜」「上に書いてある方の曲で〜」）
//      → 前の答えの本文に名前が出た順で、その位置の1つ
//   2. 言い直し（「やっぱり1日目にして」「あ、2021年の方だった」「さっきの色の話、樹愛羅のほうも」）
//      → 前の質問（または話題の言葉が入った前の質問）の、同じ種類の値（日目・部・年・人）を入れかえる
// どちらも、指す先がちょうど1つに決まるときだけ置きかえる（決まらなければ null＝今までの答え方）。推測で会話を続けない。
import { normalizeTerm } from "./qaText.js";

// ---- 1. 並びの位置 ----
// 「並べて見せたもの」を指す動詞（「最初に出た曲」＝発売が一番早い、とは区別する）
const LISTED = "(挙げた|あげた|挙げてくれた|挙がった|あがった|書いた|書いてくれた|書いてある|書いてあった|書いてた|名前が出た|名前の出た|名前が出てきた|出てきた|出てた|出してくれた|表示された|並んだ|並んでる|言った|言ってた|教えてくれた)";
const POSITION_WORDS = [
  [/^(最初|1番目|一番目|1つ目|ひとつ目|一つ目|1個目|先|上)$/, 0],
  [/^(2番目|二番目|2つ目|ふたつ目|二つ目|2個目)$/, 1],
  [/^(3番目|三番目|3つ目|みっつ目|三つ目|3個目)$/, 2],
  [/^(4番目|四番目|4つ目|よっつ目|四つ目)$/, 3],
  [/^(最後|後|あと|下)$/, -1],
];
const ORDINAL_REF = new RegExp(`(その中で|そのうち|その中の|さっきの)?[、,\\s]*(最初|1番目|一番目|1つ目|ひとつ目|一つ目|1個目|2番目|二番目|2つ目|ふたつ目|二つ目|2個目|3番目|三番目|3つ目|三つ目|3個目|4番目|四番目|4つ目|四つ目|最後|先|後|あと|上|下)(?:に?${LISTED}|の(?=ほう|方))(方|ほう|人|子|メンバー|曲|作品|シングル|CD|公演|ライブ|もの|やつ)?(の|で|は|が|って)?[、,\\s]*`);

// 前の答えの本文で名前が出た順（names：{ id, name } の一覧）
function orderedByText(text, names) {
  return names.map((entry) => ({ ...entry, at: text.indexOf(entry.name) })).filter((entry) => entry.at >= 0).sort((a, b) => a.at - b.at);
}

// 戻り値：null／{ text（置きかえた質問）, note, picked: { id, name, kind } }
export function resolveOrdinalReference(rawText, conversation, tools) {
  const turns = conversation?.dialog?.turns ?? [];
  const last = turns[0];
  if (!last || last.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = ORDINAL_REF.exec(raw);
  if (!match) return null;
  const position = POSITION_WORDS.find(([pattern]) => pattern.test(match[2]))?.[1];
  if (position === undefined) return null;
  // 【R23】動詞の無い形（「上のほう」「2つ目のほう」）は、位置の言葉が文の頭か区切りのあとにあるときだけ（「年下の方」の「下の方」は位置ではない）
  if (!match[3]) {
    const posIndex = match.index + match[0].indexOf(match[2]);
    if (!/(^|その|この|、|,|\s|うち|中で)$/.test(raw.slice(0, posIndex))) return null;
  }
  // 指す種類：言葉（「人」「曲」）→ 前の答えの種類
  const noun = match[4] ?? "";
  // 「下に書いてある日のほう」のように、知らない名詞が続くときは指す種類が決まらないので使わない
  if (!noun && !match[5] && /^[^のでがはをにと、,？?]/.test(raw.slice(match.index + match[0].length))) return null;
  const kind = /人|子|メンバー/.test(noun) ? "members" : /曲/.test(noun) ? "songs" : /作品|シングル|CD/.test(noun) ? "works" : /公演|ライブ/.test(noun) ? "lives" : null;
  const kinds = kind ? [kind] : ["songs", "members", "works"];
  const text = String(last.answerText ?? "");
  for (const k of kinds) {
    const ids = k === last.frame?.list?.kind ? last.frame.list.ids : last.frame?.byKind?.[k] ?? [];
    if (ids.length < 2) continue;
    const names = ids.map((id) => ({ id, name: tools.nameOf(k, id) })).filter((entry) => entry.name);
    // 本文に名前が出た順（出ていなければ、一覧の順）
    const ordered = orderedByText(text, names);
    const list = ordered.length === names.length ? ordered : names;
    if (list.length < 2) continue;
    const picked = position === -1 ? list.at(-1) : list[position];
    if (!picked) return null;
    const label = k === "songs" ? `「${picked.name}」` : picked.name;
    const rest = raw.slice(match.index + match[0].length);
    const head = raw.slice(0, match.index).replace(/^(じゃあ|では|あと)[、,\s]*/, "");
    const joint = /^(が|は|の|って|を|に|で|と)/.test(rest) ? "" : match[5] === "で" || match[5] === "は" || match[5] === "が" ? match[5] : "の";
    return { text: `${head}${label}${joint}${rest}`, note: `前の答えで${position === -1 ? "最後" : `${position + 1}番目`}に出た「${picked.name}」について答えています。`, picked: { ...picked, kind: k } };
  }
  return null;
}

// ---- 2. 言い直し（同じ種類の値を入れかえて、前の質問をもう一度） ----
const RETRY_LEAD = /^((やっぱり|やっぱ|あ、|あっ|ごめん|ごめんなさい|いや|そうじゃなくて|じゃなくて|そっちじゃなくて|違う|ちがう|違った)[、,\s]*)+/;
const RETRY_TAIL = /(にして(ください)?|のほうにして|の方にして|のほうだった|の方だった|だった|のほうで|の方で|でお願い|のほうも(教えて|知りたい)?|の方も(教えて|知りたい)?|も教えて|も知りたい|のほうは|の方は|(のほう|の方)(を)?(見せて|教えて|知りたい|お願い))[。！!？?]*$/;
// 値の種類と読み方
const SLOT_TYPES = [
  { type: "day", re: /(DAY\s*\d|\d日目|初日|最終日|千秋楽)/i },
  { type: "part", re: /(第?[12１２]部|昼公演|夜公演|昼の部|夜の部)/ },
  { type: "year", re: /(20\d{2})年|去年|今年|昨年|おととし/ },
];

export function resolveSlotRetry(rawText, conversation, tools) {
  const turns = conversation?.dialog?.turns ?? [];
  if (!turns.length) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const hasLead = RETRY_LEAD.test(raw);
  const hasTail = RETRY_TAIL.test(raw);
  if (!hasLead && !hasTail) return null;
  let core = raw.replace(RETRY_LEAD, "").replace(RETRY_TAIL, "").trim();
  // 話題の言葉（「さっきの色の話、」「さっきの有明の、」）：その言葉が入った前の質問を探す
  const topic = /^(さっきの|前の)(.{1,10}?)(の話|のこと|の件)?[、,\s]+/.exec(core);
  if (topic) core = core.slice(topic[0].length);
  if (!core || core.length > 16) return null;
  const memberIds = tools.parseQuestion(core).memberIds ?? [];
  const slot = SLOT_TYPES.map((entry) => ({ ...entry, value: entry.re.exec(core)?.[0] })).find((entry) => entry.value) ?? (memberIds.length === 1 ? { type: "member", value: memberIds[0] } : null);
  if (!slot) return null;
  // 置きかえた値のほかに、選ぶ言葉以外の言葉が残っていれば言い直しではない（「1日目のアンコールの曲は？」は新しい質問）
  // 人のときは、人の名前のほかに名前（曲・CD など）が無く、短い言い方（「樹愛羅ちゃんのほう」）だけ
  if (slot.type === "member") {
    if (tools.otherEntityCount(core) > 0 || core.replace(/(ちゃん|さん|くん|の|ほう|方|で|は|も)/g, "").length > 8) return null;
  } else if (core.replace(slot.value, "").replace(/(の|ほう|方|で|は|も|を|が|って)/g, "").trim().length > 2) return null;
  const topicWord = topic ? topic[2].replace(/(色|カラー)$/, "$1") : null;
  // 前の答えが2日分（2公演分）をまとめて答えていて、前の質問に日・部が無いとき：前の質問に日・部を足して聞き直す（「初日のほうを見せて」）
  const latest = turns[0];
  const latestQuestion = String(latest?.effectiveQuestion ?? latest?.question ?? "").normalize("NFKC");
  if ((slot.type === "day" || slot.type === "part") && latest?.status === "answer" && !SLOT_TYPES.find((entry) => entry.type === slot.type).re.test(latestQuestion) && /(\d)日分|公演によって|曲順が登録されている(\d)公演|DAY1.*DAY2|昼.*夜|1部.*2部/.test(String(latest.answerText ?? "")) && latestQuestion.length >= 8) {
    return { text: `${latestQuestion.replace(/[？?。]$/, "")} ${slot.value}`, note: `前の質問（${latestQuestion}）を「${slot.value}」に決めて答えています。` };
  }
  for (const turn of turns.slice(0, 5)) {
    const question = String(turn.effectiveQuestion ?? turn.question ?? "").normalize("NFKC");
    // 前の質問が、それだけで読める質問のときだけ（「新しい方の武道館（2023年）で」のような返事の切れ端は入れかえない）
    if (question.length < 8 || /(で|のほう|の方|ほう|方)[。！!]?$/.test(question)) continue;
    if (topicWord && !question.includes(topicWord) && !String(turn.question ?? "").includes(topicWord) && !(topicWord === "色" && /カラー|色/.test(question))) continue;
    if (slot.type === "member") {
      const ids = tools.parseQuestion(question).memberIds ?? [];
      if (ids.length !== 1 || ids[0] === slot.value) continue;
      const replaced = tools.replaceMember(question, ids[0], slot.value);
      if (!replaced || replaced === question) continue;
      return { text: replaced, note: `前の質問（${question}）の人を${tools.nameOf("members", slot.value)}に変えて答えています。` };
    }
    const old = SLOT_TYPES.find((entry) => entry.type === slot.type).re.exec(question)?.[0];
    if (!old || old === slot.value) continue;
    return { text: question.replace(old, slot.value), note: `前の質問（${question}）の「${old}」を「${slot.value}」に変えて答えています。` };
  }
  return null;
}

// ---- 3. 「もう1人」「もう片方」（集合の「A以外」）：答えの2人のうち、会話で先に出た人を除いた1人 ----
// answerIds：答えに出た人（2人のときだけ使う）／mentionedIds：今の質問・前の質問に出た人
// 戻り値：null／{ id（残った1人）, excluded（除いた人） }
const OTHER_ONE = /もう(1|一|ひと)(人|り)|もう片方|もう一方|もう片割れ|相方|相棒|ペアの(相手|もう)/;
export function pickOtherOne(rawText, answerIds, mentionedIds) {
  if (!OTHER_ONE.test(String(rawText ?? "").normalize("NFKC"))) return null;
  const ids = [...new Set(answerIds)];
  if (ids.length !== 2) return null;
  const known = ids.filter((id) => mentionedIds.includes(id));
  if (known.length !== 1) return null;
  return { id: ids.find((id) => id !== known[0]), excluded: known[0] };
}

// ---- 4. 前の答えの2つから、性質で1つを選ぶ（「年下の方のファンの名前は？」「先に卒業したほうは？」「その2枚で初週が多かったのはどっち？」） ----
// 比べる性質は js/qaCompare.js の表（年上・年下・背・卒業の前後・発売の前後・初週売上）。前の答えにちょうど2つ（人・曲・CD）があるときだけ。
// 戻り値：null／{ answer（選んだ答え。続きの質問が無いとき）} ／{ text（選んだ名前で聞き直す質問）, note }
const CHOSEN_LEAD = /^(じゃあ|では|で)?[、,\s]*(その(2|二|ふた)(人|り|曲|枚|作|つ)(で|の(うち|中で)|だと)?[、,\s]*)?(.{1,14}?)(のほう|の方|ほう|方|のは|の(子|人|メンバー|曲|シングル))(の(子|人|メンバー|曲))?(は|が|の|って|で)?[、,\s]*(.*)$/;
const KIND_OF_FRAME = { members: "member", songs: "song", works: "work" };
export function resolvePickByProperty(rawText, conversation, tools) {
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/[？?。]+$/, "");
  // 並べる質問（「背の高いほうから順番に」）は選ぶ質問ではない
  if (/順番|順に|順で|並べ/.test(raw)) return null;
  const lead = CHOSEN_LEAD.exec(raw);
  // テレビ・ライブで歌った回数の比べは、一覧の中で数える今までの決まりに任せる
  // （【R23】今までの決まりで答えられなかったとき（tools.allowCounts）だけ、回数も性質の表で比べる）
  if (!lead || !tools.readCompareAttribute(lead[7]) || (!tools.allowCounts && ["tvMore", "liveMore"].includes(tools.readCompareAttribute(lead[7])?.key))) return null;
  const parsedRaw = tools.parseQuestion(raw);
  if (parsedRaw.memberIds.length || parsedRaw.songIds.length) return null;
  // 「そのうち年上の方」の「そのうち」は、選ぶ言葉ではない
  const word = lead[7].replace(/^(その|この)(うち|中で|なか)[、,\s]*/, "");
  const rest = String(lead[13] ?? "").replace(/^(どっち|どちら)(の方|のほう)?(か)?$/, "").trim();
  const byKind = turn.frame?.byKind ?? {};
  const order = /人|子|メンバー|卒業|年上|年下|背/.test(raw) ? ["members", "songs", "works"] : /曲/.test(raw) ? ["songs", "works", "members"] : /枚|作|シングル|CD|初週|売上/.test(raw) ? ["works", "songs", "members"] : ["members", "songs", "works"];
  for (const frameKind of order) {
    const kind = KIND_OF_FRAME[frameKind];
    let ids = [...new Set(byKind[frameKind] ?? [])];
    // 前の答えが2人を比べて1人を選んだ答え（「年上はどっち？」）なら、前の質問に出た2人
    if (frameKind === "members" && ids.length < 2) {
      const asked = tools.parseQuestion(turn.effectiveQuestion ?? turn.question ?? "").memberIds ?? [];
      const context = [...ids, ...(turn.frame?.context?.members ?? [])];
      if (asked.length === 2) ids = asked;
      else if (new Set(context).size === 2) ids = [...new Set(context)];
    }
    // 【R22】前の答えが2曲を比べて1曲を選んだ答え（「リリースが早かったのはどっち？」）なら、比べた2曲（前の質問の2曲か、その前の一覧の2曲）
    if (frameKind === "songs" && ids.length === 1 && turn.intent === "compareTwo") {
      const asked = [...new Set(tools.parseQuestion(turn.effectiveQuestion ?? turn.question ?? "").songIds ?? [])];
      const before = [...new Set(conversation.dialog.turns[1]?.frame?.byKind?.songs ?? [])];
      if (asked.length === 2 && asked.includes(ids[0])) ids = asked;
      else if (before.length === 2 && before.includes(ids[0])) ids = before;
    }
    let compareKind = kind;
    // CD の性質（初週の売上）で、一覧が曲なら、その曲の入っている CD で比べる
    if (kind === "song" && ids.length === 2 && !tools.readCompareAttribute(word, "song") && tools.readCompareAttribute(word, "work")) {
      ids = [...new Set(ids.map((id) => tools.workOfSong(id)).filter(Boolean))];
      compareKind = "work";
    }
    if (ids.length !== 2 || !tools.readCompareAttribute(word, compareKind)) continue;
    // 名前の引けない id（データに無いもの）は比べない
    if (ids.some((id) => !tools.validId(compareKind, id))) continue;
    let chosen = tools.compareTwo(compareKind, ids, word, tools.today, `前の答えの${ids.map((id) => tools.label(compareKind, id)).join("と")}を比べています。`);
    if (!chosen) return null;
    // 【R23】曲の一覧を CD の性質で比べたときは、選んだ CD に入っている前の答えの曲を、答えの曲にする（次の「それの MV」が指せるように）
    if (compareKind === "work" && kind === "song" && chosen.subjectWorkId && !chosen.answerSongId) {
      const songIds = [...new Set(byKind.songs ?? [])].filter((id) => tools.workOfSong(id) === chosen.subjectWorkId);
      if (songIds.length === 1) chosen = { ...chosen, answerSongId: songIds[0] };
    }
    if (chosen.status !== "answer" || !rest || /^(誰|だれ|どれ|どっち|どちら|何)$/.test(rest)) return { answer: chosen };
    const id = chosen.answerMemberId ?? chosen.answerSongId ?? chosen.subjectWorkId;
    if (!id) return null;
    const name = tools.label(compareKind, id);
    const particle = lead[12] === "が" ? "が" : lead[12] === "で" ? "で" : lead[12] === "は" ? "は、" : "の";
    return { text: `${name}${particle}${rest}`, note: `前の答えの${ids.map((entry) => tools.label(compareKind, entry)).join("・")}のうち、${word}${lead[8]}は${name}なので、${name}について答えています。` };
  }
  return null;
}

// ---- 4b.【R23】前の答えの一覧（曲・CD・人）を、性質の順に並べ替える（「その3曲をリリースが新しいほうから並べて」） ----
// 比べる性質は js/qaCompare.js の表。一覧の全部の値がそろうときだけ。戻り値：null／{ kind, ids（並べた順）, attribute }
const SORT_LIST = /^(じゃあ|では|で)?[、,\s]*(その|この|それら|それぞれ|さっきの)?(\d|[二三四五六七八九]|ふた|みっ)?(人|り|曲|つ|枚|作)?(の曲|たち)?(を|は)?[、,\s]*(.{1,18}?)(?:(の|な)?(順番|順)(に|で)?|から)[、,\s]*(並べ(て|替えて|かえて|直して|ると|たら)?|教えて|ソートして|して)?(ください)?$/;
export function resolveSortList(rawText, conversation, tools) {
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/[？?。！!]+$/, "");
  const match = SORT_LIST.exec(raw);
  if (!match || !(match[2] || match[3])) return null;
  const parsedRaw = tools.parseQuestion(raw);
  if (parsedRaw.memberIds.length || parsedRaw.songIds.length) return null;
  const word = match[7].replace(/(のほう|の方|ほう|方)(から|が)?$/, "").replace(/から$/, "");
  const order = /人|り/.test(match[4] ?? "") ? ["members"] : /曲/.test(match[4] ?? "") ? ["songs"] : /枚|作/.test(match[4] ?? "") ? ["works"] : ["songs", "works", "members"];
  for (const frameKind of order) {
    const kind = KIND_OF_FRAME[frameKind];
    const ids = [...new Set(turn.frame?.list?.kind === frameKind ? turn.frame.list.ids : turn.frame?.byKind?.[frameKind] ?? [])];
    const attribute = tools.readCompareAttribute(word, kind);
    if (ids.length < 2 || !attribute) continue;
    const values = ids.map((id) => ({ id, value: attribute.value(id, tools.today) }));
    if (values.some((entry) => entry.value === null)) return null;
    const sorted = values.slice().sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    if (attribute.pick === "max") sorted.reverse();
    return { kind, ids: sorted.map((entry) => entry.id), attribute, shown: sorted.map((entry) => `${tools.label(kind, entry.id)}（${attribute.show(entry.value)}）`) };
  }
  return null;
}

// ---- 5. 前の答えの一覧から「一番〜の」を選んで、続けて聞く（「その中で一番新しい曲を歌ってる人の身長は？」） ----
// 比べる性質は js/qaCompare.js の表。一覧（2つ以上）の全部の値がそろい、1つに決まるときだけ
const SUPERLATIVE_LEAD = /^(じゃあ|では)?[、,\s]*(その中で|そのうち|この中で|その中の|その中から|並んだ中で)?[、,\s]*(一番|いちばん|最も|もっとも)(新しい|古い|最近の|最近出た|早く出た|先に出た|最初に出た|年上の|年下の|若い|背が高い|背の高い|背が低い|背の低い)(曲|シングル|作品|CD|人|子|メンバー|の)(を|の|が|は|って|で)?[、,\s]*(.{2,})$/;
export function resolveSuperlativeThenAsk(rawText, conversation, tools) {
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/[？?。]+$/, "");
  const match = SUPERLATIVE_LEAD.exec(raw);
  if (!match || /^(誰|だれ|どれ|何|なに|どっち)$/.test(match[8])) return null;
  const noun = match[5];
  const frameKind = /人|子|メンバー/.test(noun) || /年上|年下|若い|背/.test(match[4]) ? "members" : /シングル|作品|CD/.test(noun) ? "works" : "songs";
  const kind = KIND_OF_FRAME[frameKind];
  const ids = [...new Set(turn.frame?.list?.kind === frameKind ? turn.frame.list.ids : turn.frame?.byKind?.[frameKind] ?? [])];
  const attribute = tools.readCompareAttribute(`${match[4].replace(/の$/, "")}`, kind);
  if (ids.length < 2 || !attribute) return null;
  const values = ids.map((id) => ({ id, value: attribute.value(id, tools.today) }));
  if (values.some((entry) => entry.value === null)) return null;
  const sorted = values.slice().sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
  const best = attribute.pick === "max" ? sorted.at(-1) : sorted[0];
  const tie = values.filter((entry) => entry.value === best.value).length > 1;
  if (tie) return null;
  const name = tools.label(kind, best.id);
  const particle = match[6] && match[6] !== "は" ? match[6] : "の";
  return { text: `${name}${particle}${match[7]}`, note: `前の答えの一覧（${ids.length}件）で${match[3]}${match[4]}${noun === "の" ? "もの" : noun}は${name}なので、${name}について答えています。`, picked: { id: best.id, kind: frameKind } };
}

// ---- 6. 1問として読めなかった続きの質問（「Billboard JAPAN Hot 100では何位？」「その日に歌った曲は？」）を、前の答えの対象で書きかえる ----
// 前の答え（すぐ前のターン）の対象を種類ごとに1つずつ取り、指す言葉（その日・そのシングル・その曲・その人・そのライブ）を名前に置きかえる。
// 指す言葉が無い短い質問は、前の答えの対象を頭に付ける（「劇薬中毒の Billboard JAPAN Hot 100では何位？」）。
// 戻り値：書きかえた質問の候補（先に試すものから）。どれも答えにならなければ使わない（呼ぶ側が確かめる）
const ANAPHORS = [
  { kind: "date", re: /(その|この|同じ)(日|日付)(の|に|で|は)?/ },
  { kind: "works", re: /(その|この|あの)(シングル|CD|作品|アルバム)/ },
  { kind: "lives", re: /(その|この|あの)(ライブ|公演|コンサート|ツアー)/ },
  { kind: "songs", re: /(その|この|あの)(曲|歌)|それ(?!ぞれ)(が|は|を|の|って)?/ },
  { kind: "members", re: /(その|この|あの)(人|子|メンバー|方)/ },
];
export function rewriteWithPreviousSubject(rawText, conversation, tools) {
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer") return [];
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/^(じゃあ|では|ちなみに|あと|で)[、,\s]*/, "");
  if (raw.length > 40) return [];
  const byKind = turn.frame?.byKind ?? {};
  // 答えの対象（答えの id）。無ければ、前の質問に名前で書いた対象（「劇薬中毒っていつ出た？」の劇薬中毒）
  const asked = tools.entitiesOf(turn.effectiveQuestion ?? turn.question ?? "");
  const one = (kind) => {
    const ids = [...new Set(byKind[kind] ?? [])];
    if (ids.length) return ids.length === 1 ? ids[0] : null;
    const fromQuestion = [...new Set(asked[kind] ?? [])];
    return fromQuestion.length === 1 ? fromQuestion[0] : null;
  };
  const names = {
    date: turn.answerDate ? tools.jpDate(turn.answerDate) : null,
    works: one("works") ? tools.nameOf("works", one("works")) : one("songs") ? tools.workTitleOfSong(one("songs")) : null,
    lives: one("lives") ? tools.liveTitle(one("lives")) : null,
    songs: one("songs") ? `「${tools.nameOf("songs", one("songs"))}」` : null,
    members: one("members") ? tools.nameOf("members", one("members")) : null,
  };
  const anaphor = ANAPHORS.map((entry) => ({ ...entry, match: entry.re.exec(raw) })).find((entry) => entry.match);
  if (anaphor) {
    const name = names[anaphor.kind];
    if (!name) return [];
    const particle = anaphor.match[3] ?? "";
    const rewritten = raw.replace(anaphor.match[0], `${name}${particle}`);
    // 名前に置きかえたあとに聞くことが残っていなければ使わない（「その日付は？」→「2023年3月5日は？」は聞き直しにならない）
    return rewritten.replace(name, "").replace(/^(の|は|が|を|に|で|って)?/, "").replace(/[？?。]$/, "").length >= 3 ? [rewritten] : [];
  }
  // 指す言葉が無い：人・曲・CD の名前が無い短い質問だけ、前の答えの対象を頭に付ける（対象の種類は前の答えの種類から）。
  // 読めない指す言葉（「その放送日」「そのキャラ」）や、今日・今のこと（「今日の天気は？」）は付けない
  // 付けるのは、曲・CD にしか無い性質（チャートの順位・初週の売上・認定）を聞く質問だけ（人の性質は、ほかの言葉と取り違えやすいので付けない）
  if (raw.length > 30 || tools.hasEntity(raw) || /その|この|あの|それ|これ|あれ|さっき|今日|今|いま|天気/.test(raw)) return [];
  if (!/初週|売上|売り上げ|何位|最高位|Hot ?100|オリコン|ビルボード|Billboard|認定|プラチナ|ゴールド|ミリオン/i.test(raw)) return [];
  return ["songs", "works"].map((kind) => names[kind]).filter(Boolean).slice(0, 1).map((name) => `${name}の${raw}`);
}

// ---- 7. 前の一覧の1つずつに同じことを聞く（「その2曲のセンターは？」「その3人の出身地は？」） ----
// 書いた数が前の答えの一覧の数と合うときだけ（合わなければ別の一覧のことなので使わない）。「〜のうち」「〜の中で」は選ぶ質問なので除く
const EACH_LEAD = /^(じゃあ|では)?[、,\s]*(その|この|それらの|それぞれの)((\d|二|三|四|五|六)(曲|人|作品|作|枚|つ))?(の)(?!うち|中|なか)[、,\s]*(.{2,})$/;
const COUNT = { 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
export function resolveEachOfList(rawText, conversation, tools) {
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = EACH_LEAD.exec(raw);
  if (!match || (!match[3] && match[2] !== "それぞれの")) return null;
  const count = match[4] ? COUNT[match[4]] ?? Number(match[4]) : null;
  const noun = match[5] ?? "";
  const frameKind = /人/.test(noun) ? "members" : /曲/.test(noun) ? "songs" : /作品|作|枚/.test(noun) ? "works" : turn.frame?.list?.kind ?? turn.frame?.kind;
  const ids = [...new Set(turn.frame?.list?.kind === frameKind ? turn.frame.list.ids : turn.frame?.byKind?.[frameKind] ?? [])];
  if (ids.length < 2 || ids.length > 6 || (count && ids.length !== count)) return null;
  const rest = match[7].replace(/[？?]$/, "");
  // 【R26】「その3曲のセンターの中で、一番年上なのは？」：1つずつ答えるのではなく、集めた人の中から選ぶ質問（会話の続きの選び方に任せる）
  if (/(の中で|のうち|の中から|で|だと)[、,\s]*.*(年上|年下|若い|お姉さん|生まれ|背が|背の|一番|いちばん|どっち|どちら)/.test(rest) && /センター|メンバー|歌って|人/.test(rest)) return null;
  const items = ids.map((id) => {
    const name = tools.nameOf(frameKind, id);
    return name ? { id, type: frameKind === "songs" ? "song" : frameKind === "members" ? "member" : "work", name: frameKind === "songs" ? `「${name}」` : name, text: `${frameKind === "songs" ? `「${name}」` : name}の${rest}？` } : null;
  });
  if (items.some((item) => !item)) return null;
  return { items, note: `前の答えの${items.map((item) => item.name).join("・")}について、1つずつ答えています。` };
}

// ---- 8. 前の答えの公演の一覧から、日（初日・最終日・2日目）で1つを選んで続けて聞く（「初日のほう、ラストに歌った曲は？」） ----
// 【R26】「横浜の2日目、オープニングの曲は？」：日の前に場所の言葉があれば、一覧の公演をその言葉で絞ってから日で選ぶ
const DAY_PICK = /^(じゃあ|では)?[、,\s]*(?:([^\s、,のでは]{1,10})の)?(初日|最終日|千秋楽|(\d)日目|DAY\s*(\d))(のほう|の方|の公演)?(の|で|は|、)?[、,\s]*(.{2,})$/i;
export function resolvePerformancePick(rawText, conversation, tools) {
  const set = conversation?.lastResultSet;
  const turn = conversation?.dialog?.turns?.[0];
  if (!turn || turn.status !== "answer" || set?.type !== "performance" || set.items.length < 2 || set.items.length > 6) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = DAY_PICK.exec(raw);
  if (!match) return null;
  const place = match[2] ? normalizeTerm(match[2]) : null;
  const inPlace = place ? set.items.filter((item) => String(item.search ?? "").includes(place)) : set.items;
  if (place && (!inPlace.length || inPlace.length === set.items.length && set.items.length > 2)) return null;
  const sorted = inPlace.slice().sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")));
  const n = Number(match[4] ?? match[5] ?? 0);
  const picked = /初日/.test(match[3]) ? sorted[0] : /最終日|千秋楽/.test(match[3]) ? sorted.at(-1) : n >= 1 ? sorted[n - 1] : null;
  if (!picked) return null;
  const label = tools.performanceTitle(picked.id);
  if (!label) return null;
  return { text: `${label}の${match[8]}`, note: `前の答えの公演（${sorted.length}件）のうち、${match[2] ? `${match[2]}の` : ""}${match[3]}の「${label}」について答えています。`, picked: { id: picked.id, kind: "performances" } };
}
