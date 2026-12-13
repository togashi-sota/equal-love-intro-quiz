// 【2026-12-06新設・v439】質問AI：言い換えを標準の言い方に直して、1回だけ聞き直す（js/qaEngine.js の answerQuestion から使う）
// いつ使うか：最初の答えが「見つけられない（unknown）」か「その部分に答える仕組みが無い（droppedCondition）」のときだけ。
//   答えが出た質問・断った質問・聞き返した質問は何も変えない（いま正しく答えている質問を失わないため）。
// 何をするか：「いちばん最近出た」→「最新の」、「ロケ地」→「撮影地」、「前に立ってる」→「センター」のような、
//   日本語の一般的な言い換え（同じ意味の言葉・最上級・序数・聞き方の言い回し）を表で置きかえて、もう一度聞く。
//   特定の問題の文に合わせた行は入れない（新しく作った独立の評価集で確かめた：C:\EqualLove-ai-lab\v439\qa\NOTES.md）。
// 会話の状態：聞き直す前に、最初の失敗が変えた会話の状態を元に戻す。聞き直しても答えが出なければ、最初の答えと状態に戻す。
// 聞き直して答えたときは「〜と読んで答えています」と注を付ける（利用者が読み違いに気づけるように）。

import { QA_KANA_WORDS } from "./data/qaKanaWords.js";

// 【v446 qa2】全部ひらがなの質問（音声入力など）の言葉を、ふだんの書き方に直す（質問の半分以上がひらがなのときだけ）
const KANA_WORDS = QA_KANA_WORDS.slice().sort((a, b) => b[0].length - a[0].length);
export function normalizeKanaQuestion(text) {
  const raw = String(text ?? "");
  const chars = raw.replace(/[\s　、。？?！!]/g, "");
  const kana = (chars.match(/[ぁ-ゖー]/g) ?? []).length;
  if (!chars.length || kana / chars.length < 0.5) return raw;
  let out = raw;
  for (const [kanaWord, written] of KANA_WORDS) out = out.split(kanaWord).join(written);
  return out;
}

// [正規表現, 置きかえ]。上から順に当てる。
export const QA_PARAPHRASE_RULES = [
  // 聞き方の言い回し（意味を持たない部分）
  [/(って|は)?(誰|だれ)になる(の)?/g, "は誰"],
  [/って(なんて|何て)(名前|いう|言う)(の)?/g, "は何"],
  [/(について|のこと)?を?(知りたい|教えてほしい|教えて欲しい)(んだけど|です)?/g, "は？"],
  [/(だった)?っけ/g, ""],
  [/ちょっと別の話(だけど)?[。、,]?\s*/g, "話を変えて、"],
  // 最上級・序数
  [/(いちばん|一番|最も|もっとも)/g, "一番"],
  // 【v446 qa2】「一番昔に」→「一番古く」、「〇曲あるなら・〇曲の中で」→「その中で」
  [/一番昔(に|の)?/g, "一番古い"],
  [/^([0-9]+|[二三四五六七八九十])(曲|人|つ|作)(ある(なら|けど|うち)|の(中|うち)で?)[、,\s]*/g, "その中で"],
  [/一番(最近|新しく)(に)?(出た|発売された|リリースされた)?/g, "最新の"],
  [/(年齢が一番上|一番年上|一番年齢が上|年齢がいちばん高い|一番年齢が高い)/g, "最年長"],
  [/(年齢が一番下|一番年下|一番年齢が下|一番若い)/g, "最年少"],
  // 【v446 qa2】背の高さ：「身長が一番高い」「一番のっぽ」「背が一番高い」→「一番背が高い」
  [/(身長|背)が一番(高|低)/g, "一番背が$2"],
  [/一番(身長|背丈)が(高|低)/g, "一番背が$2"],
  [/一番のっぽ(な|の)?/g, "一番背が高い"],
  // 【v446 qa2】初めて出た：「初登場」「初出演」→「初めて出た」
  [/(に)?(初登場|初出演)(の日付|の日)?(って|は)/g, "に初めて出たのは"],
  [/(に)?(初登場|初出演)(した|して)?/g, "に初めて出た"],
  [/デビュー(記念日|した日)/g, "デビュー日"],
  // 【v446 qa2】アルバム：「フルアルバム」は「アルバム」。「最初の・初めてのアルバム」は「1stアルバム」
  [/フルアルバム/g, "アルバム"],
  [/(最初|初めて|はじめて)の(アルバム|シングル)/g, "1st$2"],
  [/メジャーデビュー/g, "デビュー"],
  [/ファースト/g, "1st"],
  [/セカンド/g, "2nd"],
  [/サード/g, "3rd"],
  [/デビュー(当時|時|の時|したとき)の?/g, "1stシングルの"],
  [/(卒業で一番早かった|一番早く卒業した|最初の卒業)(のは)?(誰の卒業|人)?/g, "最初に卒業したメンバーは"],
  // 同じ意味の言葉（センター・撮影地・ファンの呼び名・血液型・都道府県・海外・曲名）
  [/(前に立って(る|いる)|真ん中(に立って(る|いる)|を(担当して(る|いる)|やって(る|いる)))|立ち位置で真ん中(は|を)?(誰が)?(担当して(る|いる)|やって(る|いる))?)/g, "センター"],
  [/(ロケ地|撮影場所|撮影したところ|撮影された場所|撮った場所|撮影されたところ)/g, "撮影地"],
  [/MVの場所/g, "MVの撮影地"],
  [/(日本以外|国外|外国)(で)?/g, "海外で"],
  [/(推して(る|いる)人(たち)?|ファンの人(たち)?)の(呼び名|呼び方|名前)/g, "ファンの呼び名"],
  [/ファンには?(どんな|何て|なんて)?(呼び名|呼び方)が?(ついて(る|いる)|ある)/g, "ファンの呼び名は"],
  [/何型/g, "血液型は"],
  [/何県/g, "何都道府県"],
  [/が(出てくる|映って(る|いる)|出て(る|いる)|使われて(る|いる))MV/g, "が撮影地のMV"],
  [/の曲名(は|って)(何|なに)?/g, "はどの曲"],
];

// 言い換えを標準の言い方に直す（直すところが無ければ、元の文をそのまま返す）
export function normalizeQaParaphrase(text) {
  let out = normalizeKanaQuestion(text);
  for (const [pattern, replacement] of QA_PARAPHRASE_RULES) out = out.replace(pattern, replacement);
  return out.replace(/(は)+/g, "は").replace(/？+/g, "？").replace(/は？は？/g, "は？").trim();
}

// 聞き直してよい答えか（最初の答えが「見つけられない」か「その部分に答える仕組みが無い」）
export function shouldRetryWithParaphrase(answer) {
  if (!answer) return false;
  if (answer.status === "unknown") return true;
  return answer.status === "notFound" && answer.intent === "droppedCondition";
}

// 会話の状態の写し（写せないときは null：そのときは聞き直さない）
function snapshot(conversation) {
  if (!conversation) return null;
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

// answerCore：言い換えを使わずに答える関数（js/qaEngine.js の中の本体）
export function answerWithParaphraseRetry(answerCore, text, options = {}) {
  const conversation = options.conversation ?? null;
  const before = snapshot(conversation);
  const first = answerCore(text, options);
  if (!shouldRetryWithParaphrase(first) || before === undefined) return first;
  const rewritten = normalizeQaParaphrase(text);
  if (!rewritten || rewritten === String(text ?? "").trim()) return first;
  const afterFirst = snapshot(conversation);
  if (afterFirst === undefined) return first;
  restore(conversation, before);
  const second = answerCore(rewritten, options);
  if (second.status === "answer" || second.status === "candidates") {
    const note = `「${rewritten}」と読んで答えています。`;
    return { ...second, question: String(text ?? ""), paraphrased: rewritten, contextNote: [second.contextNote, note].filter(Boolean).join(" ") };
  }
  restore(conversation, afterFirst);
  return first;
}
