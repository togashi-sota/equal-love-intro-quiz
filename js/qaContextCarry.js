// 【2026-12-07新設・v441】質問AI：会話の続きの「指す言葉・省略」を、前の答えに出た名前に置きかえて1回だけ聞き直す
// （js/qaEngine.js の answerQuestion から使う。DOM に触れない）
//
// いつ使うか（全部を満たすときだけ）：
//   1. 会話の2ターン目以降で、質問に指す言葉（その曲・その子・その県・そこ・そのライブ…）があるか、短い省略の疑問（「何県？」）である
//   2. 最初の答えが「見つけられない・答える仕組みが無い・指す先の聞き返し」か、聞かれた答えの種類（県・人・日付・場所・曲）が答えの文に無い
//   3. 指す先が1つに決まる（種類の合う名前が出てくるいちばん新しいターンで、名前が1つだけ）。
//      前のターンが聞き返し（返事はエンジンの聞き返しの仕組みに任せる）・答えられなかったとき、指す言葉が2つ以上のときは使わない
// 確かめ：置きかえた文は会話が無くても意味が決まるはずなので、会話の外でも聞き、同じ答えのときだけ使う（会話の状態に引きずられた答えを捨てる）。
// 会話の状態：聞き直す前に戻す。聞き直しても良くならなければ、最初の答えと状態に戻す。答えたときは「〜と読んで答えています」と注を付ける。
// 名前の表は、質問AI がもう読み込んでいるデータ（メンバー・曲・ライブ・セトリ・聖地の軽い索引）から、初めて使うときに1回だけ作る（新しいデータは足さない）。
// 【プライバシー】覚えるのは、この画面の会話の中で答えに出た名前だけ（端末のメモリーだけ・保存しない・外に送らない）。
// 研究の記録：C:\EqualLove-ai-lab\v441\qa-research\NOTES.md（独立の新しい評価集と封印集で、回帰・新しい誤答 0 を確かめた）

import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { createQaConversation } from "./qaConversation.js";

const PREFECTURES = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");

// 名前の表（初めて使うときに作る）。{ type: member|song|live|venue|spot|pref, label, id, key, pref? }
let lexicon = null;
function getLexicon() {
  if (lexicon) return lexicon;
  const entries = [];
  for (const member of MEMBERS) entries.push({ type: "member", label: member.name, id: member.id, key: member.name });
  // 曲名は短い言葉と重なりやすいので、答えの書き方どおり「」付きで探す
  for (const song of SONGS) if (song.title && song.title.length >= 2) entries.push({ type: "song", label: song.title, id: song.id, key: `「${song.title}」` });
  const venues = new Map();
  for (const live of LIVE_EVENTS) {
    entries.push({ type: "live", label: live.title, id: live.id, key: live.title });
    for (const venue of live.venues ?? []) if (venue.name) venues.set(venue.name.replace(/（.*?）/g, ""), venue.name);
  }
  for (const performance of SETLIST_PERFORMANCES) if (performance.venue) venues.set(performance.venue, performance.venue);
  for (const [name, id] of venues) if (name.length >= 3) entries.push({ type: "venue", label: name, id, key: name });
  for (const spot of SEICHI_SEARCH_SPOTS) {
    const name = String(spot[1] ?? "").replace(/（.*?）/g, "");
    if (name.length >= 3) entries.push({ type: "spot", label: name, id: spot[0], key: name, pref: spot[2] });
  }
  for (const prefecture of PREFECTURES) entries.push({ type: "pref", label: prefecture, id: prefecture, key: prefecture });
  lexicon = entries;
  return lexicon;
}

// 文の中に出てくる名前（出てくる順。長い名前の中に入っている短い名前は外す）
export function findQaEntities(text) {
  const source = String(text ?? "");
  const found = [];
  for (const entry of getLexicon()) {
    const position = source.indexOf(entry.key);
    if (position >= 0) found.push({ ...entry, pos: position, len: entry.key.length });
  }
  found.sort((a, b) => a.pos - b.pos || b.len - a.len);
  return found.filter((entity, index) => !found.some((other, otherIndex) => otherIndex !== index && other.pos <= entity.pos && other.pos + other.len >= entity.pos + entity.len && other.len > entity.len));
}

// 指す言葉 → 指す先の種類
const DEMONSTRATIVES = [
  [/(その|この|あの|同じ)(曲|歌|楽曲|表題曲|ユニット曲|MV)/, ["song"]],
  [/(その|この|あの)(子|人|メンバー|方)|彼女|その年上のメンバー|その年下のメンバー/, ["member"]],
  [/(その|同じ|この)(県|都道府県|府|都)/, ["pref"]],
  [/(その|この|同じ)(会場|場所|施設|スポット)|そこ/, ["venue", "spot"]],
  [/(その|この|同じ|あの)(ライブ|公演|ツアー|コンサート|初日|2日目|最終日)/, ["live"]],
];

// 聞いている答えの種類（分からなければ null）
export function expectedAnswerType(question) {
  const text = String(question ?? "");
  if (/何県|どこの県|都道府県|何都道府県|どの県/.test(text)) return "pref";
  if (/(誰|だれ|センター|中心に立|真ん中|メンバーは)/.test(text)) return "member";
  if (/(いつ|何年|何月|何日|日付|日にち)/.test(text)) return "date";
  if (/(ロケ地|撮影|どこで撮|どんな場所|どこ)/.test(text)) return "place";
  if (/(何曲目|曲は|曲って|歌った|1曲目|ラスト|最後)/.test(text)) return "song";
  return null;
}

// 答えの文に、聞かれた種類の答えがあるか
function answerHasType(answer, type) {
  const text = [answer.text, ...(answer.details ?? [])].join(" ");
  if (type === "date") return /\d{4}年\d{1,2}月|\d{1,2}月\d{1,2}日/.test(text);
  const entities = findQaEntities(text);
  if (type === "place") return entities.some((entity) => ["pref", "venue", "spot"].includes(entity.type));
  if (type === "member") return entities.some((entity) => entity.type === "member") || (answer.answerMemberIds?.length ?? 0) > 0;
  if (type === "song") return entities.some((entity) => entity.type === "song");
  if (type === "pref") return entities.some((entity) => entity.type === "pref");
  return true;
}

const isFailedAnswer = (answer) => answer.status === "unknown" || (answer.status === "notFound" && answer.intent === "droppedCondition") || (answer.status === "candidates" && /ambiguousReference/.test(answer.intent ?? ""));

function uniqueEntities(list) {
  const seen = new Set();
  return list.filter((entity) => (seen.has(entity.type + entity.label) ? false : seen.add(entity.type + entity.label)));
}

// 指す先を、新しいターンから探す（種類の合う名前が出るいちばん新しいターンで、1つに決まるときだけ）
function pickReferent(history, types) {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const turn = history[index];
    if (types.includes("pref")) {
      const places = [...turn.idEntities, ...turn.answerEntities, ...turn.questionEntities].filter((entity) => ["pref", "spot", "venue"].includes(entity.type));
      if (!places.length) continue;
      const prefectures = uniqueEntities(places.map((entity) => (entity.type === "pref" ? entity : entity.type === "spot" && entity.pref ? { type: "pref", label: entity.pref } : null)).filter(Boolean));
      // 会場は県が分からないので、会場が出てきたターンでは決めない
      if (places.some((entity) => entity.type === "venue") || prefectures.length !== 1) return null;
      return prefectures[0];
    }
    for (const group of [turn.idEntities, turn.answerEntities, turn.questionEntities]) {
      const hits = uniqueEntities(group.filter((entity) => types.includes(entity.type)));
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) return null;
    }
  }
  return null;
}

// 置きかえた質問を作る（作れなければ null）
export function rewriteWithContext(question, history) {
  const last = history[history.length - 1];
  if (!last || last.status === "candidates" || last.status === "unknown") return null;
  if (DEMONSTRATIVES.filter(([pattern]) => pattern.test(question)).length > 1 || (question.match(/その|同じ/g) ?? []).length > 1) return null;
  for (const [pattern, types] of DEMONSTRATIVES) {
    const match = question.match(pattern);
    if (!match) continue;
    const referent = pickReferent(history, types);
    if (!referent) return null;
    const label = referent.type === "song" ? `「${referent.label}」` : referent.label;
    const phrase = match[0];
    let replacement = label;
    if (/MV$/.test(phrase)) replacement = `${label}のMV`;
    else if (/(初日|2日目|最終日)$/.test(phrase)) replacement = `${label}の${phrase.match(/(初日|2日目|最終日)$/)[1]}`;
    return question.replace(phrase, replacement);
  }
  // 省略（短い疑問）：「何県？」→ 直前の答えの名前を前に付ける
  const bare = question.replace(/^(じゃあ|で、|それで|ちなみに)[、,\s]*/, "").replace(/[？?！!。\s]+$/, "");
  // 疑問の言葉があるときだけ（「今日の天気は？」「その次は？」のような、名前を付けると意味が変わる短い文は置きかえない）
  if (bare.length <= 6 && /(何|いつ|誰|だれ|どこ|どれ|いくつ)/.test(bare)) {
    const want = expectedAnswerType(bare) === "pref" ? ["spot", "venue", "member"] : ["member", "song", "live", "spot", "venue"];
    const referent = pickReferent(history.slice(-1), want);
    if (!referent) return null;
    const label = referent.type === "song" ? `「${referent.label}」` : referent.label;
    return `${label}は${bare}？`;
  }
  return null;
}

// 会話ごとの「答えに出た名前」の記録（会話のオブジェクトをかぎにする。会話の中身には足さない）
const histories = new WeakMap();
function rememberTurn(conversation, question, answer) {
  if (!conversation) return;
  const history = histories.get(conversation) ?? [];
  const idEntities = [];
  const lex = getLexicon();
  if (answer.answerSongId) { const entity = lex.find((entry) => entry.type === "song" && entry.id === answer.answerSongId); if (entity) idEntities.push(entity); }
  for (const id of answer.answerMemberIds ?? (answer.answerMemberId ? [answer.answerMemberId] : [])) { const entity = lex.find((entry) => entry.type === "member" && entry.id === id); if (entity) idEntities.push(entity); }
  history.push({
    status: answer.status,
    idEntities,
    answerEntities: findQaEntities([answer.text, ...(answer.details ?? []).slice(0, 3)].join(" ")),
    questionEntities: findQaEntities(question),
  });
  // 古いターンは使わない（6ターン分だけ）
  if (history.length > 6) history.shift();
  histories.set(conversation, history);
}

function snapshot(conversation) {
  try {
    return structuredClone(conversation);
  } catch (error) {
    return undefined;
  }
}
function restore(conversation, saved) {
  if (!conversation || !saved) return;
  for (const key of Object.keys(conversation)) delete conversation[key];
  Object.assign(conversation, structuredClone(saved));
}

// answer：ふつうに答える関数（言い換えの聞き直しを含む）
export function answerWithContextCarry(answer, text, options = {}) {
  const conversation = options.conversation ?? null;
  const history = conversation ? histories.get(conversation) ?? [] : [];
  const before = conversation && history.length ? snapshot(conversation) : undefined;
  const first = answer(text, options);
  if (!conversation || !history.length || before === undefined) {
    rememberTurn(conversation, text, first);
    return first;
  }
  const question = String(text ?? "").normalize("NFKC");
  const rewritten = rewriteWithContext(question, history);
  const type = expectedAnswerType(question);
  // 【v441 fix-qa V-06】アプリの使い方の答え（appGuide…）は、前の答えの名前で聞き直さない（使い方の質問は前の人・曲の話ではない）
  const needsRetry = rewritten && !/^appGuide/.test(first.intent ?? "") && (isFailedAnswer(first) || (first.status === "answer" && type && !answerHasType(first, type)));
  if (!needsRetry) {
    rememberTurn(conversation, text, first);
    return first;
  }
  const afterFirst = snapshot(conversation);
  restore(conversation, before);
  const second = answer(rewritten, options);
  const outside = answer(rewritten, { ...options, conversation: createQaConversation() });
  const same = outside.status === second.status && outside.text === second.text;
  const good = same && ((second.status === "answer" && (!type || answerHasType(second, type))) || (second.status === "candidates" && first.status !== "answer" && !/ambiguousReference/.test(second.intent ?? "")));
  if (good) {
    const note = `「${rewritten}」と読んで答えています。`;
    const result = { ...second, question: String(text ?? ""), contextRewrite: rewritten, contextNote: [second.contextNote, note].filter(Boolean).join(" ") };
    rememberTurn(conversation, text, result);
    return result;
  }
  restore(conversation, afterFirst);
  rememberTurn(conversation, text, first);
  return first;
}
