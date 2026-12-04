// 【2026-12-03新設・R20、R21 で R20 のブランチからそのまま持ってきた】質問AI：1つの質問で2つを聞く（「ひとみんの出身とメンバーカラー教えて」「〜の、最初と最後の曲は？」）。DOM に触れない。
//
// 【しくみ】聞くことの言葉の表（ASK_NOUNS）にある2つが「と」でつながっていれば、
//   共通の前の部分（「ひとみんの」）と後ろ（「の曲は？」）を付けて2つの質問に分ける。呼ぶ側（qaEngine.js）が1つずつ答えて、
//   両方答えられたときだけ「答え」にする（片方だけなら、答えられなかった方をはっきり書く）。表に無い言葉どうしは分けない。
// 【R24】曲の「配信日・リリース日・MV の公開日」、メンバーの「メンカラ」も
const ASK_NOUNS = ["出身地", "出身", "地元", "メンバーカラー", "メンカラ", "誕生日", "身長", "血液型", "年齢", "星座", "加入日", "ニックネーム", "愛称", "趣味", "特技", "最初", "最後", "1曲目", "会場", "発売日", "配信日", "リリース日", "MV公開日", "MVの公開日", "センター"];
const NOUN_RE = ASK_NOUNS.slice().sort((a, b) => b.length - a.length).join("|");
const PAIR = new RegExp(`^(.*?)(${NOUN_RE})と(${NOUN_RE})(の曲)?(を|は|って|も)?[、,\s]*(両方|どっちも|どちらも|2つとも|二つとも|ふたつとも)?(を|は)?[、,\s]*(教えて|おしえて|知りたい|は)?[？?]?$`);

// 分けた2つの質問（分けられなければ null）
export function splitMultiAsk(rawText) {
  const text = String(rawText ?? "").normalize("NFKC").trim();
  const match = PAIR.exec(text);
  if (!match || match[2] === match[3]) return null;
  const head = match[1].replace(/[、,\s]+$/, "");
  if (head.length < 2) return null;
  const tail = match[4] ? "の曲は？" : "は？";
  const lead = /の$/.test(head) ? head : `${head}の`;
  return [`${lead}${match[2]}${tail}`, `${lead}${match[3]}${tail}`];
}
