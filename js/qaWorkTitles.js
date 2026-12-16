// 質問AI：作品名（アニメ・声優・舞台・主題歌のアニメ）の正式名・略称・表記の揺れを、共通の作品 ID に結び付ける（v455 qa4・本人の依頼 B）。DOM に触れない。
//
// 【なぜ必要か】
//   今までは「『クラスの大嫌いな女子と結婚することになった。』」のように、「。」まで付いた正式名と完全に同じときだけ作品だと分かった。
//   ファンは「クラ婚」「くらこん」「クラスの嫌いな女子と結婚するアニメ」のように、略称・かな・一部分・うろ覚えで聞く。
//   作品だと分からないと、作品名の中の「結婚」「嫌い」を推測の質問の言葉と取り違えたり、「くらこん役」と読んだりしていた。
//
// 【しくみ】
//   1. 作品の一覧（WORK_TITLES）：データ（js/data/memberStageVoice.js・js/data/groupInfo.js の animeSongs）から自動で作る。
//      同じ作品（声優の出演と主題歌のアニメ）は、正規化した名前が同じなら1つにまとめる（id は出演の記録の id）。
//      新しい作品は、データに足すだけでここにも入る（ここに作品名を書き足す必要はない）。
//   2. 別名（WORK_ALIASES）：公式または確かな出典のある略称だけを、出典の URL と確かめた日付つきで登録する。推測の略称は入れない。
//   3. 比べ方：大文字小文字・全角半角・カタカナとひらがな・記号（「。」『』、・！？ など）・空白の違いを無くした文字で比べる。
//      ・別名・読み・正式名（「劇場版」「舞台」「season2」などの共通の言葉を除いた名前も）が質問の中にそのまま入っていれば「確か」。
//      ・それ以外は、質問と作品名に共通する2文字以上のかたまりを順に拾い、作品名の何割に当たるかで「確か」「候補」を分ける
//        （一部分・言い換え・軽い入力ミス：「クラスの嫌いな女子と結婚する」「ゆうしゃパーティー…」）。
//   4. 1つに決まらないとき（同じくらい当たる作品が2つ以上・当たり方が弱い）は、決めつけずに候補を返す（画面で「この作品のことですか？」と聞き返す）。
//
// 【守ること】質問を外に送らない（端末の中だけ）。データに無い作品・役・話数は作らない。

import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { GROUP_INFO } from "./data/groupInfo.js";

// 公式・確かな出典のある別名。aliases：表記（かなの読みは自動で比べる）／readings：かなで書かれたときの読み
export const WORK_ALIASES = [
  {
    workId: "voice-kurakon-2025",
    aliases: ["クラ婚"],
    readings: ["くらこん"],
    // アニメ公式サイトの共有用ハッシュタグ「#クラ婚」。＝LOVE 公式の依頼文（本人が ChatGPT で公式情報を確かめた内容）にも「公式略称：クラ婚」
    sourceUrl: "https://kura-kon.com/",
    lastVerifiedDate: "2026-12-17",
  },
];

// 作品名に共通して付く言葉（これだけが当たっても、その作品だとは言えない）。比べる前の名前から外す（正規化した後の形＝カタカナはひらがなで書く）
const GENERIC_TITLE_PARTS = [
  /あにてれ×?=loveすてーじぷろじぇくと/g,
  /^(劇場版|劇場あにめ|音楽朗読劇|朗読劇|みゅーじかる|舞台|tvあにめ|てれびあにめ)/g,
  /(season\d+|第\d+期|日本語吹替版|日本語版|ぼいすどらま|しょーとあにめ|=loveこらぼ)/g,
];

// 1文字ずつ正規化する（位置を元の文に戻せるように、どの文字から来たかを残す）
// 外す文字：空白・句読点・かっこ・記号。カタカナはひらがなに、英字は小文字に
const DROP_CHAR = /[\s、。，．,.!！?？・･「」『』【】（）()［］\[\]〈〉《》“”"'’‘〜~～\-－―‐:：;；/／&＆*＊#＃♪☆★]/;
export function workKey(text) {
  const source = String(text ?? "").normalize("NFKC");
  let key = "";
  const map = [];
  [...source].forEach((char, index) => {
    if (DROP_CHAR.test(char)) return;
    let c = char.toLowerCase();
    const code = c.charCodeAt(0);
    if (code >= 0x30a1 && code <= 0x30f6) c = String.fromCharCode(code - 0x60);
    key += c;
    map.push(index);
  });
  return { key, map, source };
}

const coreKeyOf = (key) => GENERIC_TITLE_PARTS.reduce((text, pattern) => text.replace(pattern, ""), key);

// 作品の一覧（id・種類・正式名・比べる名前）
function buildWorkTitles() {
  const works = [];
  const byKey = new Map();
  const add = (id, kind, title, record) => {
    const full = workKey(title).key;
    if (full.length < 2) return;
    const existing = byKey.get(full);
    if (existing) {
      existing.kinds.add(kind);
      if (kind === "animeSong") existing.animeSong = record;
      return;
    }
    // 「マクドナルド「月見パイもち子」」のように「」の中が作品の名前なら、その中だけも名前にする（会社名・番組名だけでは当てない）
    const inner = /[「『(]([^」』)]{3,})[」』)]/.exec(String(title).normalize("NFKC"))?.[1];
    const innerKey = inner ? coreKeyOf(workKey(inner).key) : null;
    const keys = [...new Set([full, coreKeyOf(full), innerKey].filter(Boolean))].filter((key) => key.length >= 3);
    // 一部分・言い換えで比べる名前（「」の中があればそれだけ。共通の言葉を除いた名前）
    const partialKeys = innerKey && innerKey.length >= 3 ? [innerKey] : [coreKeyOf(full)].filter((key) => key.length >= 3);
    const work = { id, title, kinds: new Set([kind]), keys, partialKeys, aliasKeys: [], record: kind === "animeSong" ? null : record, animeSong: kind === "animeSong" ? record : null };
    works.push(work);
    byKey.set(full, work);
  };
  VOICE_APPEARANCES.forEach((work) => add(work.id, "voice", work.title, work));
  STAGE_PRODUCTIONS.forEach((work) => add(work.id, "stage", work.title, work));
  (GROUP_INFO.animeSongs ?? []).forEach((entry) => add(entry.id, "animeSong", entry.animeTitle, entry));
  WORK_ALIASES.forEach((alias) => {
    const work = works.find((entry) => entry.id === alias.workId);
    if (!work) return;
    work.aliasKeys = [...new Set([...alias.aliases, ...(alias.readings ?? [])].map((text) => workKey(text).key).filter((key) => key.length >= 3))];
    work.aliases = alias.aliases;
  });
  return works;
}
export const WORK_TITLES = buildWorkTitles();
export const WORK_TITLE_BY_ID = new Map(WORK_TITLES.map((work) => [work.id, work]));

// 質問と名前に共通するかたまり（2文字以上）を、長いものから順に拾う。ひらがな2文字だけのかたまり（「いな」「との」）は数えない
function commonPieces(questionKey, nameKey) {
  const pieces = [];
  const usedQ = new Array(questionKey.length).fill(false);
  const usedN = new Array(nameKey.length).fill(false);
  for (;;) {
    let best = null;
    for (let i = 0; i < questionKey.length; i += 1) {
      if (usedQ[i]) continue;
      for (let j = 0; j < nameKey.length; j += 1) {
        if (usedN[j]) continue;
        let length = 0;
        while (i + length < questionKey.length && j + length < nameKey.length && !usedQ[i + length] && !usedN[j + length] && questionKey[i + length] === nameKey[j + length]) length += 1;
        if (length >= 2 && (!best || length > best.length)) best = { i, j, length };
      }
    }
    if (!best) break;
    const text = questionKey.slice(best.i, best.i + best.length);
    for (let k = 0; k < best.length; k += 1) {
      usedQ[best.i + k] = true;
      usedN[best.j + k] = true;
    }
    if (best.length >= 3 || /[^ぁ-ゖー]/.test(text)) pieces.push(best);
  }
  return pieces;
}

// 1つの作品が、質問にどれだけ当たるか。{ score（0〜1）, exact, start, end（質問の正規化した文字の位置）}
// embedded(i, length)：質問のそのかたまりが、もっと長いカタカナの言葉の途中か（「ミュージックステーション」の「ステーション」は数えない）
// plainHiragana(i, length)：質問のそのかたまりが、元の文でひらがなだけで書かれているか
function scoreWork(work, questionKey, embedded, plainHiragana = () => false) {
  for (const key of [...work.aliasKeys, ...work.keys]) {
    const at = questionKey.indexOf(key);
    if (at >= 0) return { score: 1, exact: true, alias: work.aliasKeys.includes(key), start: at, end: at + key.length, longest: key.length, matched: key.length, hasKanji: true };
  }
  let bestScore = null;
  for (const key of work.partialKeys) {
    // 英字・数字だけの短いかたまり（「th」「day」）は、英語の言葉どうしでよく重なるので数えない
    const pieces = commonPieces(questionKey, key).filter((piece) => !embedded(piece.i, piece.length) && !(/^[a-z0-9]+$/.test(questionKey.slice(piece.i, piece.i + piece.length)) && piece.length < 6));
    if (!pieces.length) continue;
    const matched = pieces.reduce((sum, piece) => sum + piece.length, 0);
    const longest = Math.max(...pieces.map((piece) => piece.length));
    // 名前のうち当たった割合。短すぎるかたまりだけのとき（「結婚」だけ）は数えない
    if ((matched < 5 && !(matched >= 3 && pieces.some((piece) => piece.j === 0 && piece.length >= 3))) || longest < 3) continue;
    // ひらがなだけのかたまりしか当たっていない（「好きって、言えなかった」の「かったって」）なら、名前の一部とは見ない
    if (pieces.every((piece) => plainHiragana(piece.i, piece.length))) continue;
    const score = matched / key.length;
    const start = Math.min(...pieces.map((piece) => piece.i));
    const end = Math.max(...pieces.map((piece) => piece.i + piece.length));
    // かたまりが質問の中で離れすぎている（関係ない言葉どうし）なら数えない
    if (end - start > key.length * 1.6 + 4) continue;
    // 漢字を含む5文字以上のかたまり（「勇者パーティー」「草食ドラゴン」）があるか。ひらがな・カタカナだけ（「ことになった」）は弱い
    // 助詞で始まるかたまり（「と結婚する」）は、言い回しが同じなだけのことが多いので数えない
    const hasKanji = pieces.some((piece) => {
      const text = questionKey.slice(piece.i, piece.i + piece.length);
      return piece.length >= 5 && /[一-龯々]/.test(text) && !/^[とのがをにはでもや]/.test(text);
    });
    // 名前の頭から5文字以上（「勇者パーティー」）：名前の最初の部分で呼んでいる
    const prefix = pieces.some((piece) => piece.j === 0 && piece.length >= 5 && /[^ぁ-ゖー]/.test(key.slice(0, piece.length)));
    // 名前の頭の3〜4文字（「ガチャのアニメ」）：作品を聞く言葉があるときだけ、候補として聞き返す
    // （質問の側でカタカナ・漢字で書かれていること。ひらがなの「みんな」などは名前の頭と同じでも数えない）
    const shortPrefix = pieces.some((piece) => piece.j === 0 && piece.length >= 3 && !plainHiragana(piece.i, piece.length)) && WORK_WORD.test(questionKey);
    if (!bestScore || score > bestScore.score) bestScore = { score, exact: false, alias: false, start, end, longest, matched, hasKanji, prefix, shortPrefix };
  }
  return bestScore;
}

// 確かとみなす当たり方：名前の6割以上、または8文字以上続けて同じ、または10文字以上かつ4割以上、または名前の頭から5文字以上
const isStrong = (hit) => hit.exact || hit.score >= 0.6 || hit.longest >= 8 || (hit.matched >= 10 && hit.score >= 0.4) || hit.prefix;
// 候補として聞き返す当たり方：名前の4割以上、または漢字を含む5文字以上のかたまり
const isWeak = (hit) => (hit.score >= 0.4 && hit.matched >= 5) || hit.hasKanji || hit.shortPrefix;
const WORK_WORD = /あにめ|作品|げーむ|舞台|声優|主題歌|声|きゃら|役/;

// 質問の言葉から、どの種類の作品か（「舞台の」「ゲームの」「アニメの」）。同じくらい当たる作品を絞るのに使う
function kindHint(source) {
  if (/舞台|ミュージカル|朗読劇|ステージ/.test(source)) return (work) => work.kinds.has("stage");
  if (/ゲーム/.test(source)) return (work) => work.kinds.has("voice") && /ゲーム/.test(work.record?.category ?? "");
  if (/アニメ/.test(source)) return (work) => work.kinds.has("animeSong") || /アニメ/.test(work.record?.category ?? "");
  return null;
}

// グループ名など、どの作品名にも入りうる言葉（作品名の一部として数えない。位置がずれないように同じ長さの印に置きかえる）
const NOT_WORK_WORDS = /=love|≠me|≒joy|いこらぶ|のいみー|にあじょい/g;
const KATAKANA = /[ァ-ヺー]/;

// 質問の中の作品名を探す。
// 戻り値：null（作品名が無い）／{ multiple: true, works }（2つ以上の作品をはっきり挙げている＝今までの答え方に任せる）／
//   { work, span: { from, to }（元の文 NFKC の位置）, matchedText, how: "title"|"alias"|"partial" }／{ candidates: [work...], span, matchedText }
export function findWorkMention(text) {
  const normalized = workKey(text);
  const { map, source } = normalized;
  const key = normalized.key.replace(NOT_WORK_WORDS, (word) => "\u0000".repeat(word.length));
  if (key.length < 3) return null;
  const embedded = (i, length) => {
    const first = map[i];
    const last = map[i + length - 1];
    return (KATAKANA.test(source[first]) && first > 0 && KATAKANA.test(source[first - 1])) || (KATAKANA.test(source[last]) && last + 1 < source.length && KATAKANA.test(source[last + 1]));
  };
  const plainHiragana = (i, length) => /^[ぁ-ゖー]+$/.test(source.slice(map[i], map[i + length - 1] + 1));
  let hits = WORK_TITLES.map((work) => ({ work, hit: scoreWork(work, key, embedded, plainHiragana) })).filter((entry) => entry.hit && (isStrong(entry.hit) || isWeak(entry.hit)));
  if (!hits.length) return null;
  // 名前がそのまま入っている作品どうしで、ほかの名前の中に入っている短い名前（「けものフレンズ3」の中の「けものフレンズ」）は外す
  const exact = hits.filter((entry) => entry.hit.exact);
  hits = hits.filter((entry) => !(entry.hit.exact && exact.some((other) => other !== entry && other.hit.start <= entry.hit.start && other.hit.end >= entry.hit.end && other.hit.end - other.hit.start > entry.hit.end - entry.hit.start)));
  // 2つ以上の作品の名前を、別々の場所にはっきり書いている（「AとBの両方に出た人」）：1つに決めない（今までの答え方に任せる）
  const exactLeft = hits.filter((entry) => entry.hit.exact);
  if (exactLeft.some((a) => exactLeft.some((b) => a !== b && (a.hit.end <= b.hit.start || b.hit.end <= a.hit.start)))) return { multiple: true, works: exactLeft.map((entry) => entry.work) };
  hits.sort((a, b) => b.hit.score - a.hit.score || (b.hit.end - b.hit.start) - (a.hit.end - a.hit.start));
  // 種類の言葉があれば、その種類の作品を先に
  const hint = kindHint(source);
  if (hint && hits.some((entry) => hint(entry.work) && isStrong(entry.hit))) hits = [...hits.filter((entry) => hint(entry.work)), ...hits.filter((entry) => !hint(entry.work))];
  const top = hits[0];
  const toSpan = (hit) => {
    const from = map[hit.start];
    let to = map[hit.end - 1] + 1;
    // 名前の後ろの「。」は名前に含める（「…になった。の声優」）
    while (to < source.length && /[。」』）)]/.test(source[to])) to += 1;
    return { from, to };
  };
  // 同じくらい当たる作品がほかにもある（名前の8割以上が当たる別の作品）なら、決めつけない（種類の言葉で絞れたものは除く。別名で当たったときは別名を優先）
  const rivals = hits.filter((entry) => entry !== top && isStrong(entry.hit) && entry.hit.score >= Math.max(0.8, top.hit.score - 0.15) && !top.hit.alias && !(hint && hint(top.work) && !hint(entry.work)));
  const span = toSpan(top.hit);
  const matchedText = source.slice(span.from, span.to);
  if (isStrong(top.hit) && !rivals.length) return { work: top.work, span, matchedText, how: top.hit.alias ? "alias" : top.hit.exact ? "title" : "partial" };
  const candidates = [top, ...(isStrong(top.hit) ? rivals : hits.slice(1, 3).filter((entry) => isWeak(entry.hit)))].map((entry) => entry.work);
  return { candidates: [...new Set(candidates)].slice(0, 4), span, matchedText };
}

// 質問の中の作品名を、正式名（『』で囲む）に置きかえた文
export function replaceWorkMention(text, mention, work = mention.work) {
  const source = String(text ?? "").normalize("NFKC");
  // 置きかえる所のすぐ前後の『』「」は外して、二重に囲まない
  let { from, to } = mention.span;
  // 作品名の頭の漢字（「勇者」）を、かなで書いた部分（「ゆうしゃ」）が直前にあれば、それも置きかえる所に入れる
  //   直前のかなが文の頭（か区切り）から始まり、長さが抜けた漢字の3倍以下のときだけ
  const titleKey = workKey(work.title).key;
  const at = titleKey.indexOf(workKey(source.slice(from, to)).key);
  const missing = at > 0 ? titleKey.slice(0, at) : "";
  if (missing && /^\p{Script=Han}+$/u.test(missing)) {
    const before = /(^|[\s、。,.!！?？「『])([ぁ-ゖァ-ヺー]+)$/u.exec(source.slice(0, from));
    if (before && before[2].length <= missing.length * 3) from -= before[2].length;
  }
  if (from > 0 && /[『「]/.test(source[from - 1])) from -= 1;
  if (to < source.length && /[』」]/.test(source[to])) to += 1;
  return `${source.slice(0, from)}『${work.title}』${source.slice(to)}`;
}

// 推測・好みの言葉が、作品名の中の言葉だけで当たっているか（「私結婚しました」の「結婚」）。当たっていれば、その言葉を含む作品
export function worksContainingWord(word) {
  const key = workKey(word).key;
  if (key.length < 2) return [];
  return WORK_TITLES.filter((work) => work.keys.some((name) => name.includes(key)));
}
