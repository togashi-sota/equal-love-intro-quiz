// 質問AI R31：会話の「枠」で、長い会話の指す言葉を名前に置きかえる（2026-12-07 v443 qa-r31 新設）。DOM に触れない。
//
// 今までの会話の仕組み（js/qaConversation.js・qaDialog.js・qaRefs.js・qaContextCarry.js）は、中の層の答え方ごとに
// 「話題」「前の答え」「参照のターン（6〜8ターン）」を持つ。7ターンの会話で、話題を2回変えたあとに
// 「最初に聞いた人」「さっきの2曲」に戻ったり、「あ、ごめん、15thのほう」と言い直したりすると、どの層も指す先を決められなかった。
//
// ここでは、答えの仕組みとは別に、会話全体を1つの「枠」で持つ（新しい方式）：
//   ターンごとに「質問に出た人・曲・作品・ライブ」「答えに出た人・曲・作品・ライブ（並び順）」「1問として読める質問の文」を残す（最大16ターン）。
// 次の質問に指す言葉（最初に聞いた〜・さっきの〜・その人・その2人・その曲・言い直し・「じゃあ14thは？」）があり、
// 枠で指す先がちょうど1つに決まるときだけ、名前に置きかえた「1問として読める質問」を作る。
// 答えるのは今までの仕組み（qaEngine.js）。置きかえた質問の答えを使うのは、今までの答えが答えになっていない・指す先と違う人や曲を答えたときだけ。
//
// 【プライバシー】枠は会話（画面を開いている間のメモリー）の中だけに置く。保存しない・外に送らない。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { makeResultSet } from "./qaResultSet.js";

const MAX_FRAME_TURNS = 16;

// ---- 名前の表 ----
// 字の揺れ（髙/高・齋/斎/齊）と空白・記号をそろえる
export function normalizeSlotText(text) {
  return String(text ?? "").normalize("NFKC").replace(/髙/g, "高").replace(/[齋齊斉]/g, "斎").replace(/[\s　「」『』"“”'’]/g, "").toLowerCase();
}
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));

// 名字の読み（名の読みを取り出すため）
const SURNAME_READINGS = { 大谷: "おおたに", 大場: "おおば", 音嶋: "おとしま", 齋藤: "さいとう", 齊藤: "さいとう", 佐々木: "ささき", 髙松: "たかまつ", 瀧脇: "たきわき", 野口: "のぐち", 諸橋: "もろはし", 山本: "やまもと", 佐竹: "さたけ" };
function surnameOf(name) {
  return name.startsWith("佐々木") ? name.slice(0, 3) : name.slice(0, 2);
}
// メンバーの呼び方：フルネーム・読み・名（下の名前）。名字は同じ名字が2人いる（斎藤）ので、1人に決まる名字だけ
const MEMBER_TERMS = (() => {
  const terms = [];
  const surnameCount = new Map();
  for (const member of MEMBERS) { const s = normalizeSlotText(surnameOf(member.name)); surnameCount.set(s, (surnameCount.get(s) ?? 0) + 1); }
  for (const member of MEMBERS) {
    const full = normalizeSlotText(member.name);
    const surname = normalizeSlotText(surnameOf(member.name));
    const given = full.slice(surname.length);
    terms.push({ id: member.id, term: full });
    if (member.reading) terms.push({ id: member.id, term: normalizeSlotText(member.reading) });
    // 音声入力のひらがなの名（「あんなの出身」）：3文字以上の名の読みだけ（「はな」「さな」は言葉の一部と取り違えやすい）
    const surnameReading = SURNAME_READINGS[surnameOf(member.name)];
    const givenReading = surnameReading && member.reading?.startsWith(surnameReading) ? member.reading.slice(surnameReading.length) : null;
    if (givenReading && givenReading.length >= 3) terms.push({ id: member.id, term: normalizeSlotText(givenReading) });
    if (given.length >= 2) terms.push({ id: member.id, term: given });
    if (surnameCount.get(surname) === 1) terms.push({ id: member.id, term: surname, surname: true });
  }
  return terms.sort((a, b) => b.term.length - a.term.length);
})();
// 曲名（3文字以上。「＝LOVE」はグループ名と同じなので除く）
const SONG_TERMS = SONGS.map((song) => ({ id: song.id, term: normalizeSlotText(song.title) }))
  .filter((entry) => entry.term.length >= 3 && !/^=?love$/.test(entry.term))
  .sort((a, b) => b.term.length - a.term.length);

// 文の中の名前を、出てきた順に拾う（長い名前を先に取り、取った場所は空ける）
function scanEntities(rawText) {
  let text = normalizeSlotText(rawText);
  const hits = [];
  const take = (list, type) => {
    for (const entry of list) {
      let at = text.indexOf(entry.term);
      while (at >= 0) {
        // 名字だけ・名だけは、あとに「さん・ちゃん・の・って・は・が・と・、」が続くときだけ（言葉の一部を名前と取り違えない）
        if (entry.surname || entry.term.length <= 2) {
          const next = text.slice(at + entry.term.length, at + entry.term.length + 3);
          if (!/^(さん|ちゃん|の|って|は|が|と|、|,|も|より|$)/.test(next)) { at = text.indexOf(entry.term, at + 1); continue; }
        }
        hits.push({ type, id: entry.id, at });
        text = text.slice(0, at) + "\u0000".repeat(entry.term.length) + text.slice(at + entry.term.length);
        at = text.indexOf(entry.term, at + entry.term.length);
      }
    }
  };
  take(SONG_TERMS, "song");
  take(MEMBER_TERMS, "member");
  for (const match of text.matchAll(/(\d{1,2})(st|nd|rd|th)(シングル)?/gi)) hits.push({ type: "work", id: `single-${String(match[1]).padStart(2, "0")}`, at: match.index });
  hits.sort((a, b) => a.at - b.at);
  const out = { member: [], song: [], work: [], live: [] };
  for (const hit of hits) if (!out[hit.type].includes(hit.id)) out[hit.type].push(hit.id);
  return out;
}

export function slotNameOf(type, id) {
  if (type === "member") return MEMBER_BY_ID.get(id)?.name ?? null;
  if (type === "song") { const title = SONG_BY_ID.get(id)?.title; return title ? `「${title}」` : null; }
  if (type === "work") { const n = Number(/single-(\d+)/.exec(id)?.[1]); return n ? `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}シングル` : null; }
  if (type === "live") return LIVE_BY_ID.get(id)?.title ?? null;
  return null;
}
function joinNames(type, ids) {
  const names = ids.map((id) => slotNameOf(type, id)).filter(Boolean);
  return names.length === ids.length ? names.join("と") : null;
}

// ---- 枠 ----
function ensureFrame(conversation) {
  if (!conversation) return null;
  if (!conversation.slotFrame) conversation.slotFrame = { turns: [] };
  return conversation.slotFrame;
}

// 答えに出た人・曲・作品・ライブ（答えの参照＋本文の名前の順）
function answerEntities(answer, conversation, markRef) {
  const out = { member: [], song: [], work: [], live: [] };
  const add = (type, id) => { if (out[type] && id && !out[type].includes(id)) out[type].push(id); };
  const textHits = scanEntities(`${answer?.text ?? ""} ${(answer?.details ?? []).slice(0, 12).join(" ")}`);
  // 本文の順を先に（「1番目」「古いほう」は本文の並び）
  for (const type of ["member", "song"]) textHits[type].forEach((id) => add(type, id));
  const ref = conversation?.refTurns?.[0];
  if (ref && ref !== markRef && answer?.status === "answer") {
    for (const r of ref.primary ?? []) {
      if (r.type === "member" || r.type === "song" || r.type === "work" || r.type === "live") add(r.type, r.id);
    }
  }
  (answer?.answerMemberIds ?? []).forEach((id) => add("member", id));
  add("song", answer?.answerSongId);
  add("work", answer?.subjectWorkId);
  add("live", answer?.selectedLiveId);
  return out;
}

export function recordSlotTurn(conversation, { question, resolvedQuestion, answer, markRef }) {
  const frame = ensureFrame(conversation);
  if (!frame) return;
  const asked = scanEntities(resolvedQuestion ?? question);
  const own = scanEntities(question);
  frame.turns.push({
    q: String(question ?? ""),
    rq: String(resolvedQuestion ?? answer?.effectiveQuestion ?? question ?? ""),
    status: answer?.status ?? null,
    intent: answer?.intent ?? null,
    asked,
    own,
    answered: answerEntities(answer, conversation, markRef),
  });
  if (frame.turns.length > MAX_FRAME_TURNS) frame.turns.shift();
}

// ---- 指す言葉 ----
const TYPE_WORDS = [
  [/^(人|子|メンバー|方)$/, "member"],
  [/^(曲|歌|楽曲|ソロ曲|ユニット曲|表題曲|全員曲)$/, "song"],
  [/^(シングル|CD)$/, "work"],
  [/^(ライブ|ツアー|公演|コンサート)$/, "live"],
];
const typeOfWord = (word) => TYPE_WORDS.find(([re]) => re.test(word))?.[1] ?? null;

// 指す先の候補の一覧（そのターンの、その種類の名前）。質問に出たものを先に見るか、答えに出たものを先に見るか
// 質問に名前が出ていればそれ（そのターンの話題）、無ければ答えに出た名前。数（「2曲」）が合わなければもう片方
function turnEntities(turn, type, _preferAsked, count = null) {
  const asked = turn.own[type].length ? turn.own[type] : turn.asked[type];
  const answered = turn.status === "answer" ? turn.answered[type] : [];
  if (asked.length && (!count || asked.length === count)) return asked;
  if (answered.length && (!count || answered.length === count)) return answered;
  return asked.length ? asked : answered;
}

// 「最初に聞いた人」「さっきの東京出身の2人」「さっきの全員曲」
const BACKREF = /(?:(?:一番|いちばん)?最初に(?:聞いた|話した|出てきた|出た|聞いてた)|さっき(?:聞いた|話した|出てきた|出た)?)(?:の)?(.{0,12}?)(2|3)?(?:つの)?(人|子|メンバー|曲|歌|楽曲|ソロ曲|ユニット曲|表題曲|全員曲|シングル|CD|ライブ|ツアー|公演|コンサート)(たち)?/;

function resolveBackref(raw, turns) {
  const match = BACKREF.exec(raw.replace(/ふたり|二人/g, "2人").replace(/二曲/g, "2曲").replace(/三人/g, "3人"));
  if (!match) return null;
  let type = typeOfWord(match[3]);
  const count = match[2] ? Number(match[2]) : null;
  if (!type) return null;
  const first = /最初/.test(match[0]);
  // 指す言葉の間に区切り（、）や、同じ種類の名前があれば、利用者が名前を言っている（「最初に聞いた大谷さんと、その人」）ので使わない
  if (/[、,。]/.test(match[1] ?? "")) return null;
  if (scanEntities(match[1] ?? "")[type]?.length) return null;
  const descriptor = normalizeSlotText(String(match[1] ?? "").replace(/^(の|に)|の$/g, "")).replace(/(の|で|が)$/, "");
  // 今のターンより前（並びは古い順）
  // 「さっきの〜」は直前のターンより前を先に見る（直前を指すなら「その」を使うことが多い）。前に無ければ直前
  const pool = turns.slice(0, turns.length);
  const order = first ? pool : [...pool.slice(0, -1).reverse(), ...pool.slice(-1)];
  const fits = (turn) => {
    const ids = turnEntities(turn, type, first, count);
    return ids.length && (!count || ids.length === count) && (count || ids.length === 1 || type !== "member" || first);
  };
  let chosen = null;
  if (descriptor && descriptor.length >= 2) {
    const words = descriptor.split(/の|で|が|に/).filter((w) => w.length >= 2);
    chosen = order.find((turn) => fits(turn) && words.every((word) => normalizeSlotText(`${turn.q} ${turn.rq}`).includes(word.replace(/出身$/, ""))));
    // 「さっきの全員曲」「最初に聞いた中止のイベント」：言葉が質問に無ければ、答えの本文で探す
  }
  // 説明の言葉（「東京出身の」「監督の」）があるのに、どのターンにも当たらなければ決めない
  if (!chosen && descriptor && descriptor.length >= 2) return null;
  if (!chosen) chosen = order.find(fits);
  if (!chosen) return null;
  // 「最初に聞いた〜」：会話の最初のターンが答えられず（確かめる・見つからない）、その種類の名前を持たないなら、指す先を決めない（あとのターンの別のものと取り違えない）
  if (first && chosen !== turns[0] && turns[0].status !== "answer" && !turnEntities(turns[0], type, true).length) return null;
  let ids = turnEntities(chosen, type, first, count);
  if (first && !count && ids.length > 1 && type !== "member") ids = ids.slice(0, 1);
  if (first && !count && type === "member" && ids.length > 1) {
    // 「最初に聞いた人」：質問に出た人が1人ならその人。答えの人が複数で、最初の質問に人が出ていなければ決めない
    if (chosen.own.member.length === 1) ids = chosen.own.member;
    else if (!/センター/.test(match[1] ?? "")) return null;
  }
  const name = joinNames(type, ids);
  if (!name) return null;
  return { kind: "backref", type, ids, phrase: match[0], name };
}

// 「その人」「その2人」「その曲」「その2曲」（直前のターン）
const PRONOUNS = [
  { re: /その[^、,。\s中うちで]{1,6}?(2|二|3|三)人|(その|この|あの)(2|二|ふた|3|三)(人|り)|そのふたり|その二人|その2人|その(人|子)たち|2人とも|ふたりとも|^(ふたり|2人|二人)(?=を|の|は|って|と|で|、|,)/, type: "member", plural: true },
  { re: /その(人(?!気)|子|方(?!法|向|面)|メンバー)|彼女(?!たち|ら)|この(人(?!気)|子)/, type: "member" },
  { re: /その(2|二)曲|その(2|二)つの曲/, type: "song", plural: true },
  { re: /その曲|この曲|その歌(?!詞)|その楽曲/, type: "song" },
];
function resolvePronoun(raw, turns) {
  const last = turns.at(-1);
  if (!last) return null;
  // 「そのシングル」「同じシングル」：直前の作品、無ければ直前の曲（1曲）が入っている作品
  const workRef = /(その曲と)?同じ(シングル|CD)|その(シングル|CD)/.exec(raw);
  if (workRef) {
    let ids = last.status === "answer" && last.answered.work.length === 1 ? last.answered.work : last.own.work.length === 1 ? last.own.work : null;
    if (!ids) {
      const songs = last.status === "answer" && last.answered.song.length === 1 ? last.answered.song : last.own.song.length === 1 ? last.own.song : [];
      const workId = songs.length === 1 ? SONG_BY_ID.get(songs[0])?.workId : null;
      ids = workId && /^single-\d+$/.test(workId) ? [workId] : null;
    }
    const name = ids ? slotNameOf("work", ids[0]) : null;
    if (name) return { kind: "pronoun", type: "work", ids, phrase: workRef[0], name };
  }
  for (const pronoun of PRONOUNS) {
    const match = pronoun.re.exec(raw);
    if (!match) continue;
    // 直前の答えの名前を先に。無ければ直前の質問の名前
    const answered = last.status === "answer" ? last.answered[pronoun.type] : [];
    const asked = last.own[pronoun.type].length ? last.own[pronoun.type] : last.asked[pronoun.type];
    let ids = null;
    // 「2人のどっちか」「どちらか」：どちらを指すか決まっていない（確かめるのが正しい）
    if (pronoun.plural && /どっちか|どちらか|どれか|どっちの|どちらの/.test(raw)) return null;
    if (pronoun.plural) {
      const count = /(2|二|ふた)(人|り|曲|つ)|ふたり|2人とも|ふたりとも/.test(match[0]) ? 2 : /(3|三)(人|曲|つ)/.test(match[0]) ? 3 : null;
      ids = answered.length >= 2 ? answered : asked.length >= 2 ? asked : null;
      if (ids && count && ids.length !== count) return null;
    }
    else ids = answered.length === 1 ? answered : (!answered.length && asked.length === 1) ? asked : null;
    if (!ids) return null;
    const name = joinNames(pronoun.type, ids);
    return name ? { kind: "pronoun", type: pronoun.type, ids, phrase: match[0], name } : null;
  }
  return null;
}

// 反対の言葉（「ごめん、低いほうだった」）
const ANTONYMS = [["高い", "低い"], ["年上", "年下"], ["新しい", "古い"], ["最初", "最後"], ["早い", "遅い"], ["多い", "少ない"], ["1日目", "2日目"]];
// 言い直し：「あ、ごめん、大場さんじゃなくて大谷さん」「聞きたかったのは15thのほう」「ごめん、低いほうだった」
const CORRECTION_LEAD = /^(あ|あっ|いや|ごめん|ごめんなさい|すみません|違う|ちがう|間違えた|まちがえた)[、,\s!！]*/;
function resolveCorrection(raw, turns) {
  const last = [...turns].reverse().find((turn) => turn.rq);
  if (!last) return null;
  const text = raw.normalize("NFKC").trim();
  const hasLead = CORRECTION_LEAD.test(text) || /(じゃなくて|ではなくて|聞きたかったのは|のほうだった|の方だった)/.test(text);
  if (!hasLead) return null;
  // 「…だった。その人の誕生日は？」のように後ろに別の質問が続くものは扱わない
  if (/[。？?]\s*\S{3,}/.test(text.replace(/[。？?！!]+\s*$/, ""))) return null;
  const now = scanEntities(text);
  const prevAsked = scanEntities(last.rq);
  // A じゃなくて B
  const swap = /(.+?)(じゃなくて|ではなくて)(.+)$/.exec(text);
  for (const type of ["member", "song", "work"]) {
    const newIds = now[type];
    if (!newIds.length) continue;
    const target = swap ? scanEntities(swap[3])[type][0] : newIds.at(-1);
    if (!target) continue;
    const old = (swap ? scanEntities(swap[1])[type][0] : null) ?? prevAsked[type][0];
    if (!old || old === target) continue;
    const rq = replaceEntity(last.rq, type, old, target);
    if (rq && rq !== last.rq) return { kind: "correction", type, ids: [target], phrase: text, name: slotNameOf(type, target), rewritten: rq };
  }
  // 反対の言葉
  for (const [a, b] of ANTONYMS) {
    const wantB = text.includes(b) && last.rq.includes(a);
    const wantA = text.includes(a) && last.rq.includes(b);
    if (wantB || wantA) {
      const rq = wantB ? last.rq.replace(a, b) : last.rq.replace(b, a);
      return { kind: "correction", type: "word", ids: [], phrase: text, name: wantB ? b : a, rewritten: rq };
    }
  }
  return null;
}

// 文の中の名前（id）の書き方を探して、別の名前に置きかえる
function replaceEntity(text, type, oldId, newId) {
  const newName = slotNameOf(type, newId);
  if (!newName) return null;
  const candidates = [];
  if (type === "member") { const m = MEMBER_BY_ID.get(oldId); if (m) candidates.push(m.name, m.reading, m.name.slice(surnameOf(m.name).length), surnameOf(m.name)); }
  if (type === "song") { const s = SONG_BY_ID.get(oldId); if (s) candidates.push(`「${s.title}」`, s.title); }
  if (type === "work") { const n = Number(/single-(\d+)/.exec(oldId)?.[1]); if (n) candidates.push(slotNameOf("work", oldId), `${n}th`, `${n}st`, `${n}nd`, `${n}rd`); }
  const source = String(text).normalize("NFKC");
  for (const name of candidates) {
    if (!name) continue;
    const variants = [name, name.replace(/高/g, "髙"), name.replace(/髙/g, "高")];
    for (const v of variants) if (source.includes(v)) return source.replace(v, newName);
  }
  return null;
}

// 【v445】条件の入れかえ（js/qaCondEdit.js）から使う：文の中の人・曲・作品の名前を拾う／前の質問の同じ種類の名前を入れかえる
export function scanSlotEntities(rawText) {
  return scanEntities(rawText);
}
// 文の中の人・曲・作品の名前を取り除いた残り（正規化した文）
export function stripSlotEntities(rawText) {
  let text = normalizeSlotText(rawText);
  for (const entry of [...SONG_TERMS, ...MEMBER_TERMS]) {
    if (entry.surname || entry.term.length <= 2) continue;
    text = text.split(entry.term).join(" ");
  }
  return text.replace(/\d{1,2}(st|nd|rd|th)(シングル)?/gi, " ");
}
export function swapSlotEntity(previousQuestion, type, newId, oldIdWanted = null) {
  const oldId = oldIdWanted ?? scanEntities(previousQuestion)[type]?.[0];
  if (oldIdWanted && !scanEntities(previousQuestion)[type]?.includes(oldIdWanted)) return null;
  if (!oldId || oldId === newId) return null;
  return replaceEntity(previousQuestion, type, oldId, newId);
}

// 「じゃあ14thは？」「15thのほうは？」：前の質問の名前だけを入れかえる
const BARE_SWAP = /^(じゃあ|じゃ|では|なら|それなら|あと|あとは|次は|つぎは)?[、,\s]*(.{2,24}?)(さん|ちゃん)?(は|の方は|のほうは|だと|なら|も)[？?。]*$/;
function resolveBareSwap(raw, turns) {
  const last = turns.at(-1);
  if (!last?.rq) return null;
  const match = BARE_SWAP.exec(raw.normalize("NFKC").trim());
  if (!match) return null;
  const now = scanEntities(match[2]);
  // 「じゃあ14thは？」のように、名前だけの質問に限る（「ナツマトペのMVの監督は？」は名前のほかに聞くことがある）
  let restText = normalizeSlotText(match[2]);
  for (const entry of [...SONG_TERMS, ...MEMBER_TERMS]) restText = restText.split(entry.term).join("");
  restText = restText.replace(/\d{1,2}(st|nd|rd|th)(シングル)?/gi, "").replace(/^(の|って)|(の)?(ほう|方)$/g, "");
  if (restText.length > 1) return null;
  const prev = scanEntities(last.rq);
  for (const type of ["work", "song", "member"]) {
    if (now[type].length !== 1) continue;
    const target = now[type][0];
    // 同じ種類の名前があればそれを、無ければ前の質問の「主な名前」（曲→作品のように種類が違っても）を入れかえる
    let rq = prev[type][0] && prev[type][0] !== target ? replaceEntity(last.rq, type, prev[type][0], target) : null;
    if (!rq) {
      for (const otherType of ["song", "work", "member"]) {
        if (otherType === type || prev[otherType].length !== 1) continue;
        const replaced = replaceEntityWithText(last.rq, otherType, prev[otherType][0], slotNameOf(type, target));
        if (replaced) { rq = replaced; break; }
      }
    }
    if (rq && rq !== last.rq) return { kind: "swap", type, ids: [target], phrase: match[0], name: slotNameOf(type, target), rewritten: rq };
  }
  return null;
}
function replaceEntityWithText(text, type, oldId, newText) {
  if (!newText) return null;
  const marker = "\u0001";
  const fake = { member: MEMBER_BY_ID.get(oldId), song: SONG_BY_ID.get(oldId) }[type];
  const names = type === "song" && fake ? [`「${fake.title}」`, fake.title] : type === "member" && fake ? [fake.name] : type === "work" ? [slotNameOf("work", oldId)] : [];
  const source = String(text).normalize("NFKC");
  for (const name of names) if (name && source.includes(name)) return source.replace(name, marker).replace(marker, newText);
  return null;
}

// 質問を1問として読める形にする。戻り値 null／{ kind, type, ids, name, rewritten }
export function resolveSlotQuestion(rawText, conversation) {
  const turns = conversation?.slotFrame?.turns ?? [];
  if (!turns.length) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const correction = resolveCorrection(raw, turns);
  if (correction) return correction;
  const back = resolveBackref(raw, turns);
  if (back) {
    let rewritten = raw.replace(/ふたり|二人/g, "2人").replace(/二曲/g, "2曲").replace(/三人/g, "3人").replace(back.phrase, back.name);
    // 「最初に聞いた人と、血液型は同じ？」：比べる相手が書かれていなければ、直前の話題の人（1人）を相手にする
    if (back.type === "member" && back.ids.length === 1 && /と[、,]?.*(同じ|どっち|どちら|比べ|違う|年上|年下)/.test(rewritten) && scanEntities(rewritten).member.length === 1) {
      const last = turns.at(-1);
      const other = last.status === "answer" && last.answered.member.length === 1 ? last.answered.member[0] : last.own.member.length === 1 ? last.own.member[0] : null;
      if (other && other !== back.ids[0]) {
        rewritten = rewritten.replace(`${back.name}と`, `${back.name}と${slotNameOf("member", other)}`).replace(/と[、,]/, "、");
        return { ...back, ids: [...back.ids, other], requireAll: true, rewritten };
      }
    }
    return { ...back, rewritten };
  }
  const pronoun = resolvePronoun(raw, turns);
  if (pronoun) return { ...pronoun, rewritten: raw.replace(pronoun.phrase, pronoun.name) };
  const swap = resolveBareSwap(raw, turns);
  if (swap) return swap;
  return null;
}

// 今までの答えが、枠で決めた指す先に答えているか（指す先の名前が答えに出ているか）
export function answerMentionsSlot(answer, slot) {
  if (!slot?.ids?.length || slot.type === "word") return false;
  const text = normalizeSlotText(`${answer?.text ?? ""} ${(answer?.details ?? []).join(" ")}`);
  // 一覧（2人・2曲）を指したときは、答えはその中の1つを選ぶことが多いので、1つでも出ていればよい（比べる相手を足したときは全部）
  const check = slot.ids.length >= 2 && !slot.requireAll ? "some" : "every";
  return slot.ids[check]((id) => {
    const name = slotNameOf(slot.type, id);
    if (!name) return false;
    if (text.includes(normalizeSlotText(name.replace(/[「」]/g, "")))) return true;
    // 作品は、表題曲の名前で答えることが多い
    if (slot.type === "work") return SONGS.some((song) => song.workId === id && song.category === "表題曲" && text.includes(normalizeSlotText(song.title)));
    return false;
  });
}

// 会話の状態の写し（置きかえた質問を、もとの会話を汚さずに試すため）
export function cloneConversationState(conversation) {
  try { return structuredClone(conversation); } catch { return null; }
}
export function restoreConversationState(conversation, snapshot) {
  for (const key of Object.keys(conversation)) delete conversation[key];
  Object.assign(conversation, snapshot);
}

const PREF_READINGS = [["ほっかいどう", "北海道"], ["あおもり", "青森"], ["いわて", "岩手"], ["みやぎ", "宮城"], ["あきた", "秋田"], ["やまがた", "山形"], ["ふくしま", "福島"], ["いばらき", "茨城"], ["とちぎ", "栃木"], ["ぐんま", "群馬"], ["さいたま", "埼玉"], ["ちば", "千葉"], ["とうきょう", "東京"], ["かながわ", "神奈川"], ["にいがた", "新潟"], ["とやま", "富山"], ["いしかわ", "石川"], ["ふくい", "福井"], ["やまなし", "山梨"], ["ながの", "長野"], ["ぎふ", "岐阜"], ["しずおか", "静岡"], ["あいち", "愛知"], ["みえ", "三重"], ["しが", "滋賀"], ["きょうと", "京都"], ["おおさか", "大阪"], ["ひょうご", "兵庫"], ["なら", "奈良"], ["わかやま", "和歌山"], ["とっとり", "鳥取"], ["しまね", "島根"], ["おかやま", "岡山"], ["ひろしま", "広島"], ["やまぐち", "山口"], ["とくしま", "徳島"], ["かがわ", "香川"], ["えひめ", "愛媛"], ["こうち", "高知"], ["ふくおか", "福岡"], ["さが", "佐賀"], ["ながさき", "長崎"], ["くまもと", "熊本"], ["おおいた", "大分"], ["みやざき", "宮崎"], ["かごしま", "鹿児島"], ["おきなわ", "沖縄"]]
  // 短い読み（2文字）は言葉の一部と取り違えやすいので、あとに「しゅっしん・出身・けん・県・ふ・府」が続くときだけ
  ;
const PREF_KANJI = new Map(PREF_READINGS);
const PREF_PATTERN = new RegExp(PREF_READINGS.map(([r]) => (r.length <= 2 ? `${r}(?=しゅっしん|出身|けん|県|ふ|府)` : r)).join("|"), "g");
// ---- 言い方をそろえる（音声入力のひらがな・言い換え）：今までの答えが答えになっていないときだけ試す ----
const CANON = [
  [/生まれ故郷|ふるさと|故郷|しゅっしんち|しゅっしん/g, "出身"],
  [/生まれ(は|た)?(の)?(は)?何年何月何日|生年月日|うまれたひ|生まれた日|たんじょうび/g, "誕生日"],
  [/しんちょう/g, "身長"],
  [/けつえきがた|けつえき(?=の|が|は)/g, "血液型"],
  [/めんばー/g, "メンバー"],
  [/せがたかい/g, "背が高い"],
  [/せがひくい/g, "背が低い"],
  [/としうえ/g, "年上"],
  [/としした/g, "年下"],
  [/真ん中に立つ(のは|人は|メンバーは|の)?|真ん中(にいる|の)(のは|人は|人)?/g, "センターは"],
  [/おなじ/g, "同じ"],
  [/しんぐる/g, "シングル"], [/あるばむ/g, "アルバム"], [/ひょうだいきょく/g, "表題曲"], [/せんたー/g, "センター"], [/らいぶ/g, "ライブ"], [/こんさーと/g, "コンサート"],
  [/つあー/g, "ツアー"], [/かいじょう/g, "会場"], [/はつばいび|はつばいび/g, "発売日"], [/はつばい/g, "発売"], [/さいしん/g, "最新"], [/めんばーからー|めんからー/g, "メンバーカラー"],
  [/せいざ/g, "星座"], [/ねんれい/g, "年齢"], [/なんさい/g, "何歳"], [/なんがた/g, "何型"], [/ぶどうかん/g, "武道館"], [/とうきょうどーむ/g, "東京ドーム"],
  [/(いち|に|さん|よん|ご|ろく|なな|はち|きゅう)しゅうねん/g, (m, n) => `${{ いち: 1, に: 2, さん: 3, よん: 4, ご: 5, ろく: 6, なな: 7, はち: 8, きゅう: 9 }[n]}周年`],
  [/しゅうねん/g, "周年"],
  [PREF_PATTERN, (m) => PREF_KANJI.get(m) ?? m],
  [/だれ(?=$|が|[？?])/g, "誰"],
  // 【v445 qa】音声入力の続きの言い方（「そのひとのたんじょうびは」「さいしょにきいたひと」「そのらいぶのさいごのきょく」）
  [/(^|[、,\s]|ちなみに|じゃあ)(その|この|あの)ひと/g, "$1$2人"],
  [/さいしょに(きいた|聞いた)/g, "最初に聞いた"], [/さいしょ(の|に)/g, "最初$1"], [/さいご(の|に)/g, "最後$1"],
  [/(の|最後|最初)きょく(?=は|って|の|を|$)/g, "$1曲"],
  [/なんがつなんにち/g, "何月何日"], [/なんにち/g, "何日"], [/なんきょく/g, "何曲"],
  [/(に|が)でた(の|ライブ|曲)/g, "$1出た$2"],
  [/はなしを?かえて[、,]?|はなしかわるけど[、,]?|はなしはかわるけど[、,]?/g, "話を変えて、"],
  [/ろっくいんじゃぱん(ふぇすてぃばる)?/g, "ROCK IN JAPAN FESTIVAL"],
];
// ひらがなのメンバーの名前（読み・3文字以上の名の読み）→ 漢字の名前（あとに助詞・敬称が続くときだけ）
const HIRAGANA_MEMBER = MEMBER_TERMS.filter((entry) => /^[ぁ-ん]{3,}$/.test(entry.term));
export function canonicalizeQuestion(rawText) {
  let text = String(rawText ?? "").normalize("NFKC");
  for (const entry of HIRAGANA_MEMBER) {
    // 前が漢字・カタカナのとき（「齊藤なぎさ」の「なぎさ」）は置きかえない（古い iPhone のため後読みの正規表現は使わない）
    text = text.replace(new RegExp(`(^|[^一-鿿々ァ-ヶ])${entry.term}(?=の|は|が|って|ちゃん|さん|と|より|も|$)`, "g"), (m, head) => `${head}${MEMBER_BY_ID.get(entry.id).name}`);
  }
  for (const [re, to] of CANON) text = text.replace(re, to);
  return text;
}

// 「同じ血液型の人って誰？」のように、比べる相手の名前が無い「同じ」：直前の話題の人（1人）を足す
export function resolveSameCarry(rawText, conversation) {
  const turns = conversation?.slotFrame?.turns ?? [];
  const last = turns.at(-1);
  if (!last) return null;
  const text = canonicalizeQuestion(rawText);
  if (!/同じ/.test(text) || /と同じ/.test(text)) return null;
  const own = scanEntities(text);
  if (own.member.length || own.song.length || own.work.length) return null;
  const ids = (last.status === "answer" && last.answered.member.length === 1) ? last.answered.member : last.asked.member.length === 1 ? last.asked.member : null;
  if (!ids) return null;
  const name = slotNameOf("member", ids[0]);
  return { kind: "carry", type: "member", ids, name, rewritten: text.replace(/同じ/, `${name}と同じ`) };
}

// ---- 前の答えの一覧を、条件で絞る（「その中でセンターが佐々木さんの曲は？」「そのうち2023年のは？」）----
const LIST_POINT = /その中|そのなか|そのうち|その(\d+|[二三])(曲|人)(の)?(うち|中)|この中|このうち|それを|それらの/;
const SONG_CATEGORY = /(表題曲|全員曲|ユニット曲|ソロ曲|カップリング)/;
function songYear(song) { return Number(String(song?.releaseDate ?? "").slice(0, 4)) || null; }
export function answerSlotListFilter(rawText, conversation) {
  const turns = conversation?.slotFrame?.turns ?? [];
  const last = turns.at(-1);
  const text = canonicalizeQuestion(rawText).replace(/[\s　]/g, "");
  if (!last || last.status !== "answer" || !LIST_POINT.test(text)) return null;
  const songIds = last.answered.song;
  if (songIds.length < 2 || /人|メンバー|誰|だれ/.test(text.replace(/センター(が|は)?[^、,。？?]*?(さん|ちゃん)?(の|が)/, ""))) return null;
  // 聞いていることが「どれか」だけ（ほかの値を聞く質問は扱わない）
  if (/発売日|いつ|撮影|MV|出身|誕生日|何回|何曲目|歌詞|セトリ/.test(text)) return null;
  const conditions = [];
  const named = scanEntities(text);
  if (named.member.length && /センター/.test(text)) {
    const names = named.member.map((id) => MEMBER_BY_ID.get(id)?.name);
    conditions.push({ label: `センターが${names.join("・")}`, test: (song) => names.every((name) => (song.center ?? []).some((c) => normalizeSlotText(c) === normalizeSlotText(name))) });
  }
  const year = /(20\d\d)年/.exec(text);
  if (year) {
    const y = Number(year[1]);
    const after = /以降|から(?!.*まで)|より(後|あと)/.test(text);
    const before = /以前|まで|より前/.test(text);
    conditions.push({ label: `${y}年${after ? "以降" : before ? "以前" : ""}に発売`, test: (song) => { const v = songYear(song); return v != null && (after ? v >= y : before ? v <= y : v === y); } });
  }
  const category = SONG_CATEGORY.exec(text);
  if (category) conditions.push({ label: category[1], test: (song) => (category[1] === "カップリング" ? song.category !== "表題曲" : song.category === category[1]) });
  if (!conditions.length) return null;
  // 条件として読めなかった言葉が残っていたら答えない（条件を落として答えない）
  const rest = text.replace(LIST_POINT, "").replace(/センター(が|は|の)?/g, "").replace(/(20\d\d)年(以降|以前|から|まで)?/g, "").replace(SONG_CATEGORY, "")
    .replace(new RegExp(named.member.map((id) => [MEMBER_BY_ID.get(id).name, MEMBER_BY_ID.get(id).name.slice(surnameOf(MEMBER_BY_ID.get(id).name).length), surnameOf(MEMBER_BY_ID.get(id).name), MEMBER_BY_ID.get(id).reading].join("|")).join("|") || "\u0000", "g"), "")
    .replace(/[、,。？?！!]|さん|ちゃん|で|の|は|が|に|を|と|って|だけ|曲|歌|ほう|方|もの|やつ|どれ|どっち|何|なに|ある|あった|出た|発売|された|した|絞ると|絞って|限ると|教えて|ですか|だった|入ってる|なの|か|も/g, "");
  if (rest.length > 2) return null;
  const songs = songIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
  if (songs.length !== songIds.length) return null;
  const hits = songs.filter((song) => conditions.every((c) => c.test(song)));
  const label = conditions.map((c) => c.label).join("・");
  const titles = hits.map((song) => `「${song.title}」`);
  return {
    status: hits.length ? "answer" : "notFound",
    intent: "slotListFilter",
    text: hits.length ? `前の答えの${songs.length}曲のうち、${label}の曲は${titles.join("・")}です。` : `前の答えの${songs.length}曲には、${label}の曲はありません。`,
    details: hits.map((song) => `「${song.title}」：${song.releaseDate ?? "発売日なし"}・${song.category ?? ""}・センター ${(song.center ?? []).join("・") || "登録なし"}`),
    evidence: [{ label: "楽曲データ（作品・発売日・センター）", checkedAt: null, urls: [] }],
    answerSongId: hits.length === 1 ? hits[0].id : null,
    resultSet: hits.length >= 2 ? makeResultSet("song", label, hits.map((song) => ({ type: "song", id: song.id, songId: song.id, label: song.title })), "given") : null,
    sources: hits.map((song) => ({ file: "js/data/songs.js", key: song.id })),
    links: [],
    candidates: [],
    related: [],
    note: null,
  };
}

// ---- 「その人より背が高い人」「野口衣織より年上のメンバー」：1人と比べて、当てはまるメンバーを全部（今のメンバー） ----
const COMPARATIVE = [
  { re: /より(も)?(背|身長)(が|の)?(高い|大きい)/, key: "heightCm", dir: 1, label: "背が高い", show: (m) => `${m.heightCm}cm` },
  { re: /より(も)?(背|身長)(が|の)?(低い|小さい)/, key: "heightCm", dir: -1, label: "背が低い", show: (m) => `${m.heightCm}cm` },
  { re: /より(も)?(年上|年齢が上|先に生まれ|早く生まれ)/, key: "birthday", dir: -1, label: "年上", show: (m) => `${m.birthday}生まれ` },
  { re: /より(も)?(年下|年齢が下|後に生まれ|あとに生まれ|若い)/, key: "birthday", dir: 1, label: "年下", show: (m) => `${m.birthday}生まれ` },
];
export function answerSlotComparative(rawText) {
  const text = canonicalizeQuestion(rawText).replace(/[\s　]/g, "");
  const rule = COMPARATIVE.find((entry) => entry.re.test(text));
  if (!rule) return null;
  // 「何人」「何cm」「いちばん」などほかのことを聞く質問・曲の質問は扱わない
  if (/何人|何センチ|何cm|いちばん|一番|曲|シングル|卒業/.test(text)) return null;
  const before = text.slice(0, text.search(rule.re));
  const named = scanEntities(before).member;
  if (named.length !== 1 || scanEntities(text).member.length !== 1) return null;
  const base = MEMBER_BY_ID.get(named[0]);
  if (!base?.[rule.key]) return null;
  const pool = MEMBERS.filter((member) => member.status === "active" && member.id !== base.id && member[rule.key]);
  const hits = pool.filter((member) => (rule.key === "heightCm" ? (member.heightCm - base.heightCm) * rule.dir > 0 : (member.birthday < base.birthday ? -1 : member.birthday > base.birthday ? 1 : 0) * rule.dir > 0));
  const names = hits.map((member) => member.name);
  return {
    status: "answer",
    intent: "slotComparative",
    text: hits.length ? `今のメンバーで${base.name}（${rule.show(base)}）より${rule.label}のは、${names.join("・")}です。` : `今のメンバーで${base.name}（${rule.show(base)}）より${rule.label}人はいません。`,
    details: hits.map((member) => `${member.name}：${rule.show(member)}`),
    evidence: [{ label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] }],
    answerMemberIds: hits.map((member) => member.id),
    answerMemberId: hits.length === 1 ? hits[0].id : null,
    resultSet: hits.length >= 2 ? makeResultSet("member", `${base.name}より${rule.label}`, hits.map((member) => ({ type: "member", id: member.id, label: member.name })), "given") : null,
    sources: [{ file: "js/data/members.js", key: base.id }, ...hits.map((member) => ({ file: "js/data/members.js", key: member.id }))],
    links: [],
    candidates: [],
    related: [],
    note: null,
  };
}
