// 【R25】質問AI：名詞を飾る節を、記録で先に解いてから聞き直す（2段・3段の質問）（2026-12-05 新設）。DOM に触れない。
// R24 の残る弱点「2段以上の名詞を飾る節を記録で解く部品が無い」への一般的な部品。
//   「国立競技場ライブ1日目の一番最後の曲でセンターだった人って、どこの出身？」
//     → 節「国立競技場ライブ1日目の一番最後の曲」を1問として聞く（曲が1つに決まる）→「「＝LOVE」でセンターだった人って、どこの出身？」
//     → 節「「＝LOVE」でセンターだった人」を1問として聞く（人が1人に決まる）→「髙松瞳って、どこの出身？」
//   「ナツマトペが出た年の全国ツアーで、追加公演をやった会場は？」→ 節「ナツマトペが出た」の年 → 「2023年の全国ツアーで、追加公演をやった会場は？」
// 節の種類（年・曲・シングル・人・ライブ・日）ごとに、節を1問として聞き、答えが1つ（1年・1曲・1人・1公演・1日）に決まったときだけ置きかえる。
// 節を聞く・置きかえた質問を答えるのは、ふつうの質問の答え方（ask）。答えの言葉の表を足して点を上げる部品ではない。
// 【決まり】どの段でも1つに決まらなければ使わない。置きかえは3段まで。最後の答えが「答え」でなければ使わない。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
const MAX_DEPTH = 3;
// 弱い答え（文字で探しただけ・紹介だけ・答えが決まらない）は、節の答えに使わない
const WEAK_INTENTS = new Set(["memberTextSearch", "songSummary", "memberProfile", "memberIntro", "unknown", "appNavigation", "related", "groupIntro"]);

// 節の終わりの名詞（節の種類）。名詞の前には、節を作る言い方（〜た・〜る・〜てる・最後の・N曲目の・初めて）が要る
const PIVOTS = [
  { kind: "year", re: /年(に|の|で|、|,)/g, noun: "年" },
  { kind: "song", re: /(表題曲|曲)(で|の|が|は|って|を|、|,)/g },
  { kind: "work", re: /(シングル|アルバム|CD)(の|で|が|は|って|、|,)/g },
  { kind: "member", re: /(人|子|メンバー)(が|の|は|って|で|、|,)/g },
  { kind: "live", re: /(公演|ライブ|コンサート)(で|の|が|は|って|、|,)/g },
  { kind: "date", re: /日(に|の|で|、|,)/g },
];
const CLAUSE_MARK = /(た|る|てる|ている|ていた|だった|やってた|してた|になった|立った|出た|一番最後の|最後の|最初の|ラストの|\d+曲目の|\d+番目の|初めての|はじめての|初の|一番年上の|一番年下の|最年長の|最年少の|一番背が高い|一番新しい|いちばん新しい|一番古い)$/;

export function findClausePivots(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const found = [];
  PIVOTS.forEach((pivot) => {
    pivot.re.lastIndex = 0;
    let m;
    while ((m = pivot.re.exec(raw))) {
      const noun = m[1] && pivot.kind !== "year" && pivot.kind !== "date" ? m[1] : pivot.kind === "year" ? "年" : pivot.kind === "date" ? "日" : m[1];
      const nounStart = m.index;
      const nounEnd = m.index + noun.length;
      const before = raw.slice(0, nounStart).replace(/[のが]$/, (x) => x);
      // 節を作る言い方が名詞のすぐ前にあるか（「出た年」「入ってるシングル」「最後の曲」）
      const head = raw.slice(Math.max(0, nounStart - 12), nounStart);
      if (!CLAUSE_MARK.test(head.replace(/の$/, "の")) && !CLAUSE_MARK.test(head)) continue;
      // 節の中身が短すぎる（「初めてのライブ」＝聞く人の初めてかもしれない）ものは、記録で解く節にしない
      if (before.length < 6) continue;
      found.push({ kind: pivot.kind, noun, prefix: raw.slice(0, nounEnd), particle: m[m.length - 1], rest: raw.slice(m.index + m[0].length) });
    }
  });
  return found.sort((a, b) => a.prefix.length - b.prefix.length);
}

const YEAR_OF = (answer) => {
  const iso = answer.answerDate ?? answer.subjectDate ?? null;
  if (iso && /^\d{4}-/.test(iso)) return Number(iso.slice(0, 4));
  const years = [...new Set([...String(answer.text ?? "").matchAll(/(\d{4})年\d{1,2}月\d{1,2}日/g)].map((m) => Number(m[1])))];
  return years.length === 1 ? years[0] : null;
};
const ONE = (list) => (Array.isArray(list) && new Set(list).size === 1 ? list[0] : null);
// 節の答えから、1つに決まった記録と、置きかえる言葉（question：節の質問。答えの本文から人を読むとき、質問にある名前は数えない）
function entityOf(kind, answer, question = "") {
  if (!answer || answer.status !== "answer" || WEAK_INTENTS.has(answer.intent)) return null;
  if (kind === "year") {
    const year = YEAR_OF(answer);
    return year ? { text: `${year}年`, key: String(year) } : null;
  }
  if (kind === "date") {
    const iso = answer.answerDate ?? answer.subjectDate ?? null;
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split("-").map(Number);
    return { text: `${y}年${m}月${d}日`, key: iso };
  }
  if (kind === "member") {
    let id = answer.answerMemberId ?? answer.pickedMemberId ?? ONE(answer.answerMemberIds) ?? (answer.resultSet?.type === "member" && answer.resultSet.items.length === 1 ? answer.resultSet.items[0].id : null);
    // 答えの構造に人が無いとき（「5曲目は「〇〇」です（センター：△△）」）：本文に出てくるメンバーが1人だけなら、その人（質問にある名前は除く）
    if (!id && !(answer.answerMemberIds ?? []).length) {
      const named = MEMBERS.filter((member) => String(answer.text ?? "").includes(member.name) && !String(question).normalize("NFKC").includes(member.name));
      if (named.length === 1) id = named[0].id;
    }
    const member = id ? MEMBER_BY_ID.get(id) : null;
    return member ? { text: member.name, key: member.name } : null;
  }
  if (kind === "song") {
    const id = answer.answerSongId ?? (answer.resultSet && ["song", "setlistSong"].includes(answer.resultSet.type) && answer.resultSet.items.length === 1 ? answer.resultSet.items[0].songId ?? answer.resultSet.items[0].id : null) ?? (answer.pickedItem?.type === "song" ? answer.pickedItem.songId ?? answer.pickedItem.id : null);
    const song = id ? SONG_BY_ID.get(id) : null;
    return song ? { text: `「${song.title}」`, key: song.title } : null;
  }
  if (kind === "work") {
    const workId = answer.subjectWorkId ?? (answer.answerSongId ? SONG_BY_ID.get(answer.answerSongId)?.workId : null);
    const work = workId ? WORK_BY_ID.get(workId) : null;
    const m = /^(single|album)-(\d+)$/.exec(workId ?? "");
    return work && m ? { text: `${Number(m[2])}枚目の${m[1] === "album" ? "アルバム" : "シングル"}`, key: work.title } : null;
  }
  if (kind === "live") {
    const titles = [...String(answer.text ?? "").matchAll(/「([^」]{6,80})」/g)].map((m) => m[1]);
    const title = answer.liveEventTitle ?? (new Set(titles).size === 1 ? titles[0] : null);
    return title && /LOVE|ライブ|コンサート|ツアー|公演|FESTIVAL|フェス/i.test(title) ? { text: `「${title}」`, key: title } : null;
  }
  return null;
}
// 節を1問として聞く言い方
function clauseQuestion(pivot) {
  const p = pivot.prefix.replace(/[、,\s]+$/, "");
  if (pivot.kind === "year") return `${p.replace(/年$/, "").replace(/(の|が)$/, "")}のはいつ？`;
  if (pivot.kind === "date") return `${p.replace(/日$/, "")}のはいつ？`;
  if (pivot.kind === "member") return `${p}は誰？`;
  return `${p}は？`;
}
const PARTICLE_OUT = { "、": "の", ",": "の" };

// 最後に聞いていることの種類：いちばん後ろの節の後ろの言葉から。後ろが「全部」「は？」だけなら、その節の名詞（「〜に出た表題曲を全部」は曲）
const KIND_OF_NOUN = { song: "song", work: "song", member: "person", live: "place", year: "date", date: "date" };
export function askedKindOfPivots(pivots) {
  const last = pivots[pivots.length - 1];
  if (!last) return null;
  const byTail = askedKindOfTail(last.rest);
  if (byTail) return byTail;
  return /^[^、。]{0,8}$/.test(String(last.rest).replace(/(全部|全て|すべて|教えて|知りたい|ある|何|は|って|を|の|か|？|\?|、|。|\s)/g, "")) ? KIND_OF_NOUN[last.kind] ?? null : null;
}
// 最後に聞いていること（いちばん後ろの節の後ろ）の種類
export function askedKindOfTail(tail) {
  const t = String(tail ?? "");
  if (/出身|どこの(県|都道府県)|何県|会場|どこで|どこ|場所|球場/.test(t)) return "place";
  if (/誰|だれ|どの子|どのメンバー/.test(t)) return "person";
  if (/何回|何曲|何人|いくつ|何か所|何本|何枚(?!目)/.test(t)) return "count";
  if (/いつ|何年|何月|何日|日付/.test(t)) return "date";
  if (/曲|表題曲|シングル/.test(t)) return "song";
  return null;
}
const PREFECTURE = /北海道|青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|東京|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|京都|大阪|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄/;
const VENUE = /ホール|アリーナ|ドーム|スタジアム|会館|武道館|競技場|体育館|センター|球場|劇場|メッセ|館/;
// 答えが、最後に聞いていることの種類を「質問に無い新しい値として」持っているか（質問にある会場名・人の名前を、答えの値と数えない）
export function providesKind(answer, kind, question = "", tail = "") {
  if (!answer || answer.status !== "answer") return false;
  const q = String(question ?? "").normalize("NFKC");
  const text = [answer.text, ...(answer.details ?? [])].join("\n");
  const fresh = (pattern) => [...text.matchAll(new RegExp(pattern.source, "g"))].some((m) => !q.includes(m[0]));
  if (kind === "place") {
    if (/出身|何県|どこの県|都道府県/.test(tail)) return /出身/.test(text) && fresh(new RegExp(`(${PREFECTURE.source})(都|道|府|県)?`));
    return fresh(new RegExp(`[^\\s、。「」（）]{2,16}(${VENUE.source})`)) || fresh(new RegExp(`(${PREFECTURE.source})(都|道|府|県)`));
  }
  if (kind === "person") return MEMBERS.some((member) => text.includes(member.name) && !q.includes(member.name));
  if (kind === "count") return /\d+\s*(回|曲|人|か所|本|枚|件|つ)/.test(text);
  if (kind === "date") return fresh(/\d{4}年\d{1,2}月\d{1,2}日|\d{1,2}月\d{1,2}日/);
  if (kind === "song") return [...text.matchAll(/「([^」]+)」/g)].some((m) => SONGS.some((song) => song.title === m[1]) && !q.includes(m[1]));
  return true;
}

// 戻り値：{ answer, steps: [{ clause, entity }], note } ／ null
// ask(question, depth)：ふつうの質問として答える関数（会話なし）
export function resolveClauseChain(rawText, ask, depth = 0) {
  if (depth >= MAX_DEPTH) return null;
  const pivots = findClausePivots(rawText);
  for (const pivot of pivots) {
    if (!pivot.rest || pivot.rest.length < 2) continue;
    const clause = clauseQuestion(pivot);
    const inner = ask(clause, depth + 1);
    const entity = entityOf(pivot.kind, inner, clause);
    if (!entity) continue;
    const particle = PARTICLE_OUT[pivot.particle] ?? pivot.particle;
    // 年のあとに月が続く（「その年の12月に出た」）ときは「2017年12月に出た」とつなぐ
    const rest = pivot.kind === "year" ? pivot.rest.replace(/^[、,\s]*/, "") : pivot.rest;
    const join = pivot.kind === "year" ? (/^\d{1,2}月/.test(rest) ? "" : /^(に|で)$/.test(pivot.particle) ? pivot.particle : "の") : particle;
    const rewritten = `${entity.text}${join}${rest}`;
    const answer = ask(rewritten, depth + 1);
    const tailKind = askedKindOfTail(pivot.rest);
    if (answer?.status === "answer" && !WEAK_INTENTS.has(answer.intent) && (!tailKind || providesKind(answer, tailKind, rewritten, pivot.rest))) {
      return { answer, steps: [{ clause: pivot.prefix, entity: entity.text }], entityKey: entity.key, rewritten, note: `「${pivot.prefix}」は${entity.text}なので、「${rewritten}」として答えています。` };
    }
    // 置きかえた質問にも節が残っていれば、もう1段
    const deeper = resolveClauseChain(rewritten, ask, depth + 1);
    if (deeper) return { ...deeper, steps: [{ clause: pivot.prefix, entity: entity.text }, ...deeper.steps], entityKey: entity.key, note: `「${pivot.prefix}」は${entity.text}。${deeper.note}` };
  }
  return null;
}
