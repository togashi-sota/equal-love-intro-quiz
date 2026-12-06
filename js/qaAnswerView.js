// 「質問AI」の答えの見せ方を決める（2026-12-03新設・答えの画面を読みやすくする）。DOM に触れない。
// 答えを作るのはエンジン（js/qaEngine.js）。ここでは、エンジンが返した答え（text・details など）を変えずに、
// 画面のどこに出すか（まず見せる・たたむ）だけを決める。表示の側だけで完結させる（エンジンの答えの形はそのまま読む）。
//
// 【答えのカードの構成】（js/qaScreen.js が、この形をそのまま画面にする）
//   まず答え（lead）     ：答えの文の最初の1〜2文。短い質問には結論だけを先に見せる（太字は短く）
//   見える補足（sub）     ：答えの文の残りのうち、注意に当たる文（推定・公式ではない など）。たたまない
//   一覧（items）         ：答えの一覧・項目（details）。多いときは先頭の数件だけ見せ、残りは［すべて見る］にたたむ
//   見える注意（cautions）：details のうち、誤解につながる注意（公式の情報ではない・推定・確認できない・日付の基準・一部だけ など）。
//                          一覧が長くても、たたみの中に入れない（小さく、見える所に残す）
//   詳しく見る（more）    ：答えの文の残り（補足・背景）。押すと開く
//   ※ 根拠（読み取った条件・使った記録・情報源・かかった時間）は、qaScreen.js が answer から組む
//
// 【決まり】
//   ・エンジンが作った文・行は、どれも必ずどこかに出す（消さない。たたみの中に入れるのはよい）
//   ・注意（QA_CAUTION_PATTERNS に当たる文・行）は、たたみの中に入れない
//   ・答えの文をたたむのは、説明の答え（FOLDABLE_INTENTS）で、長い（100字を超える）ときだけ。
//     一覧・比べる・条件つき・何人かへの答え（「AはX。BはY。」）は、文を途中で切らない（答えが欠けて見えないように）
//   ・後ろを見る正規表現（(?<= (?<!）は使わない（iOS 15.4〜でも動くように：tools/compat/check-safari.cjs）

// 答えの文をたたんでよい答え方（説明の答え：言葉の意味・どんな人・ライブ初心者の質問）
export const QA_FOLDABLE_INTENTS = new Set(["glossary", "memberProfile", "liveBeginner"]);
// 【v441 答えを短く】最初の1文だけを答えとして見せ、残りの文（画面の場所・保存先・現在地の扱いなどの説明）は［詳しく見る］にたたむ答え方。
// 答えが answer.leadSentences（数）を持っていれば、その数の文だけを見せる（使い方の案内・聖地のおすすめ：js/qaAppGuide.js・js/qaSeichiGuide.js）。
// 推定・確認できない などの、答えの確かさにかかわる文は、たたまずに見せる（QA_KEEP_VISIBLE_PATTERN）
export const QA_SHORT_LEAD_INTENTS = new Set(["appNavigation", "seichiOverseas", "seichiNear"]);
// 【v441】一覧（details）を全部たたむ答え方（一覧が長く、答えの文だけで用が足りるもの：海外の聖地の国ごとの一覧・近くの聖地の一覧）
export const QA_COMPACT_LIST_INTENTS = new Set(["seichiOverseas", "seichiNear"]);
const QA_KEEP_VISIBLE_PATTERN = /推定|推測|可能性|かもしれません|確認できません|確かめられ(ません|ない)|分かりません|わかりません/;

export const QA_VIEW_LIMITS = Object.freeze({
  foldTextOver: 100, // 答えの文がこれより長いときだけ、たたむことを考える
  leadMinChars: 40, // まず答えは、この字数に届くまで文を足す（「〜の目安です。」だけで終わらないように）
  foldMinChars: 30, // たたむ文がこれより短ければ、たたまずに見せる（1回押す手間に見合わない）
  wholeBoldChars: 60, // まず答えがこの字数までなら、全部を太字にする。長いときは、最初の文（または最初の区切り）だけを太字に
  keyMinChars: 12, // 最初の文が長いときに太字にする「、」までの長さ（短すぎ・長すぎの区切りは使わない）
  keyMaxChars: 50,
  listVisible: 5, // 一覧は、先頭のこの数だけ見せる（これより2つ以上多いとき、残りをたたむ）
});

// 誤解につながる注意の言い方（当たる文・行は、たたまずに見せる）
export const QA_CAUTION_PATTERNS = [
  /公式の情報では(ありません|ない)/, // アプリが用意した説明で、公式ではない
  /推定|推測/, // 確かな記録ではない
  /確認できません|確かめられ(ません|ない)|確かめていません|分かりません|わかりません/,
  /可能性があります|かもしれません/,
  /時点|基準|として数え|数えていません|別に数え|含みません|含めていません|除いて|除きます/, // 日付・数え方の基準
  /^.{0,14}(発売日|日付|年齢|日数|回数|曲数|件数)は、/, // 「曲の発売日は、〜の発売日です」のような、値の意味の説明
  /一部|だけを(登録|数え|探)|だけで(答え|探)|していません/, // 一部しか確かめていない・探していない
  /公式.{0,16}(確認|確かめ)|案内で確認|確認してください/, // 公式の案内で確かめて
  /変わることがあります|ごとに違います/,
  /止まって|入っていない|未発表|まだ発表/,
  /ではありません/,
  /^※/,
];

export function isQaCautionText(text) {
  const value = String(text ?? "").trim();
  return Boolean(value) && QA_CAUTION_PATTERNS.some((pattern) => pattern.test(value));
}

// 一覧の1行らしいか（日付・番号・「見出し：」で始まる行）。注意の言葉を含んでも、一覧の並びから抜き出さない
// 「参考：」「注意：」「※」で始まる行は、一覧の行ではなく注意として扱う
const LIST_ROW_PATTERN = /^\s*(\d{4}年\d{1,2}月|\d{1,2}月\d{1,2}日|\d+[.．]\s|[^\s：、。「」（）]{1,20}：)/;
const NOTE_LABEL_PATTERN = /^\s*(参考|注意|※)/;
function looksLikeListRow(line) {
  return LIST_ROW_PATTERN.test(line) && !NOTE_LABEL_PATTERN.test(line);
}

const OPEN_BRACKETS = "「『（(【〔［";
const CLOSE_BRACKETS = "」』）)】〕］";

// 答えの文を「。」で文に分ける。かぎかっこ・丸かっこの中の「。」では分けない（曲名「いおはにほへと。」など）。
// 分けた文をつなぐと、元の文に戻る（空白も含めてそのまま。表示するときに前後の空白を取る）
export function splitAnswerSentences(text) {
  const value = String(text ?? "");
  const pieces = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (OPEN_BRACKETS.includes(char)) depth++;
    else if (CLOSE_BRACKETS.includes(char)) depth = Math.max(0, depth - 1);
    else if (char === "。" && depth === 0) {
      pieces.push(value.slice(start, index + 1));
      start = index + 1;
    }
  }
  if (start < value.length) pieces.push(value.slice(start));
  return pieces;
}

// まず答えの文を、本体と「（…）」の添え書きに分ける（添え書きは、画面で少し弱く見せる。文字はそのまま）。
// 返す形：[{ text, aside: true/false }]。つなぐと元の文に戻る。入れ子の（）も1つの添え書きにまとめる
export function splitLeadAsides(text) {
  const value = String(text ?? "");
  const segments = [];
  let depth = 0;
  let buffer = "";
  const flush = (aside) => {
    if (buffer) segments.push({ text: buffer, aside });
    buffer = "";
  };
  for (const char of value) {
    if (char === "（") {
      if (depth === 0) flush(false);
      depth++;
      buffer += char;
    } else if (char === "）" && depth > 0) {
      depth--;
      buffer += char;
      if (depth === 0) flush(true);
    } else buffer += char;
  }
  // 閉じていない「（」は、添え書きにしない（本体の文字として出す）
  flush(false);
  return segments;
}

// セットリストの行（「本編：1. 曲名／2. 曲名／…」「Wアンコール：28. 曲名」）を、見出しと曲の行に分ける。当たらなければ null
const SETLIST_LINE = /^([^：]{1,14})：(\d+\.\s.*)$/;
export function splitSetlistLine(line) {
  const match = SETLIST_LINE.exec(String(line ?? ""));
  if (!match) return null;
  const entries = match[2].split(/／(?=\d+\.\s)/).map((entry) => entry.trim()).filter(Boolean);
  if (!entries.length || !entries.every((entry) => /^\d+\.\s/.test(entry))) return null;
  return { section: match[1], entries };
}

// まず答えのうち、太字にする所（key）と、普通の太さで続ける所（rest）を分ける。つなぐと元の文に戻る。
//   短い（wholeBoldChars まで）→ 全部を太字
//   長い → 最初の文が短ければ、最初の文だけを太字。最初の文も長ければ、かっこの外の最初の「、」まで（keyMinChars〜keyMaxChars 字。「〜は、」の話題では切らない）
//   どれにも当たらない → 太字にしない（key は空。画面は全体を少し弱い太さで出す）
export function splitLeadKey(leadText) {
  const text = String(leadText ?? "");
  if (text.trim().length <= QA_VIEW_LIMITS.wholeBoldChars) return { key: text, rest: "" };
  const first = splitAnswerSentences(text)[0] ?? text;
  if (first.length < text.length && first.trim().length <= QA_VIEW_LIMITS.wholeBoldChars) return { key: first, rest: text.slice(first.length) };
  let depth = 0;
  const limit = Math.min(first.length, QA_VIEW_LIMITS.keyMaxChars);
  for (let index = 0; index < limit; index++) {
    const char = first[index];
    if (OPEN_BRACKETS.includes(char)) depth++;
    else if (CLOSE_BRACKETS.includes(char)) depth = Math.max(0, depth - 1);
    // 「〜は、」で切ると話題（「次のライブ・イベントは、」）だけが太字になり、答えが太字にならないので、そこでは切らない
    else if (char === "、" && depth === 0 && index + 1 >= QA_VIEW_LIMITS.keyMinChars && first[index - 1] !== "は") return { key: text.slice(0, index + 1), rest: text.slice(index + 1) };
  }
  return { key: "", rest: text };
}

// 答え（エンジンが返した形）から、見せ方を決める
//   返す形：{ lead: [文], leadKey, leadRest, sub: [文], more: [文], rows: [{ text, heading? }], visibleRows, hiddenCount, unit, cautions: [行] }
//   leadKey：まず答えのうち太字にする所。leadRest：その続き（普通の太さ）。leadKey + leadRest = lead をつないだ文
//   rows：一覧の行（セットリストは曲ごとの行に分け、見出しの行 heading: true をはさむ）
//   visibleRows：先頭から何行を見せるか（残りは［すべて見る］にたたむ）。見出しの行も数に入れて、行の位置で切る
export function buildQaAnswerView(answer) {
  const text = String(answer?.text ?? "");
  const sentences = splitAnswerSentences(text).map((sentence) => sentence.trim()).filter(Boolean);
  const lead = [];
  const sub = [];
  let more = [];
  const foldable = answer?.status === "answer" && QA_FOLDABLE_INTENTS.has(answer?.intent) && text.length > QA_VIEW_LIMITS.foldTextOver && sentences.length >= 2;
  const leadCount = Number.isInteger(answer?.leadSentences) && answer.leadSentences > 0 ? answer.leadSentences : QA_SHORT_LEAD_INTENTS.has(answer?.intent) ? 1 : null;
  if (leadCount && sentences.length > leadCount) {
    lead.push(...sentences.slice(0, leadCount));
    sentences.slice(leadCount).forEach((sentence) => (QA_KEEP_VISIBLE_PATTERN.test(sentence) ? sub : more).push(sentence));
  } else if (!foldable) lead.push(...sentences);
  else {
    let length = 0;
    sentences.forEach((sentence) => {
      if (lead.length && length >= QA_VIEW_LIMITS.leadMinChars) {
        // 注意に当たる文は、たたまずに見せる
        (isQaCautionText(sentence) ? sub : more).push(sentence);
        return;
      }
      lead.push(sentence);
      length += sentence.length;
    });
    // たたむ文が短ければ、たたまない
    if (more.join("").length < QA_VIEW_LIMITS.foldMinChars) {
      sub.push(...more);
      more = [];
    }
  }
  // details：一覧の行と、見える注意に分ける（どちらにも入らない行は無い）
  const rows = [];
  const cautions = [];
  let setlistSongs = 0;
  (answer?.details ?? []).filter((line) => line !== null && line !== undefined && String(line).trim()).forEach((raw) => {
    const line = String(raw).trim();
    const setlist = splitSetlistLine(line);
    if (setlist) {
      rows.push({ text: setlist.section, heading: true });
      setlist.entries.forEach((entry) => rows.push({ text: entry }));
      setlistSongs += setlist.entries.length;
      return;
    }
    if (isQaCautionText(line) && !looksLikeListRow(line)) cautions.push(line);
    else rows.push({ text: line });
  });
  const contentRows = rows.filter((row) => !row.heading).length;
  let visibleRows = rows.length;
  // 【v441】一覧を全部たたむ答え（答えの文に数と例があり、一覧は必要なときだけ開く）
  const compact = answer?.compactDetails === true || QA_COMPACT_LIST_INTENTS.has(answer?.intent);
  if (compact && contentRows > 0) visibleRows = 0;
  else if (contentRows > QA_VIEW_LIMITS.listVisible + 1) {
    // 先頭から、中身の行を listVisible 行まで見せる（見出しの行は、そのすぐ後ろの行と一緒に見せる）
    let shown = 0;
    visibleRows = 0;
    for (const row of rows) {
      if (!row.heading && shown >= QA_VIEW_LIMITS.listVisible) break;
      visibleRows++;
      if (!row.heading) shown++;
    }
    // 見せる最後が見出しの行なら、それもたたむ側へ
    while (visibleRows > 0 && rows[visibleRows - 1].heading) visibleRows--;
  }
  const { key: leadKey, rest: leadRest } = splitLeadKey(lead.join(""));
  return {
    lead,
    leadKey,
    leadRest,
    sub,
    more,
    rows,
    visibleRows,
    hiddenCount: rows.slice(visibleRows).filter((row) => !row.heading).length,
    unit: setlistSongs > 0 && setlistSongs === contentRows ? "曲" : "件",
    cautions,
    // 【v441】［詳しく見る］に入れる補足（答えの notes：画面の場所・保存先・選び方・行く前に確かめること）。答えの文とは別に持つ
    notes: (Array.isArray(answer?.notes) ? answer.notes : []).map((line) => String(line ?? "").trim()).filter(Boolean),
    // 【v441】この端末の設定・記録を使ったこと（推しメン・行った記録）。たたまずに小さく見せる
    deviceNote: typeof answer?.deviceNote === "string" && answer.deviceNote.trim() ? answer.deviceNote.trim() : null,
  };
}

// 見せ方に、答えの文と details の行が全部入っているか（テスト用。消した文・行があれば、その一覧を返す）
export function findMissingInView(answer, view) {
  // 答えの文：文ごとに、まず答え・見える補足・詳しく見る のどこかにあるか（注意の文は順番を変えて見せるので、順番は問わない）
  const shown = [...view.lead, ...view.sub, ...view.more];
  const missing = [];
  splitAnswerSentences(answer?.text).map((sentence) => sentence.trim()).filter(Boolean).forEach((sentence) => {
    const at = shown.indexOf(sentence);
    if (at < 0) missing.push(`text:${sentence}`);
    else shown.splice(at, 1);
  });
  if (String(view.leadKey ?? "") + String(view.leadRest ?? "") !== view.lead.join("")) missing.push("lead:太字と続きをつなぐと、まず答えに戻らない");
  const rowTexts = view.rows.map((row) => row.text);
  (answer?.details ?? []).filter((line) => line !== null && line !== undefined && String(line).trim()).forEach((raw) => {
    const line = String(raw).trim();
    if (view.cautions.includes(line) || rowTexts.includes(line)) return;
    const setlist = splitSetlistLine(line);
    if (setlist && rowTexts.includes(setlist.section) && setlist.entries.every((entry) => rowTexts.includes(entry))) return;
    missing.push(`details:${line}`);
  });
  return missing;
}

// 【R22】「この回答を報告用にコピー」の文：質問・答えの本文・読み取った条件の短い要約だけ（会話の履歴・ほかの質問は入れない）。
// 利用者が自分でボタンを押したときだけ、画面（js/qaScreen.js）がクリップボードに入れる。送信・保存はしない
const REPORT_LINE_LIMIT = 300;
const clip = (text, limit = REPORT_LINE_LIMIT) => {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
};
export function buildQaReportText(answer) {
  if (!answer) return "";
  const lines = ["【＝LOVE 質問AI の回答（報告用）】", `質問：${clip(answer.question, 200)}`, `答え：${clip(answer.text, 600)}`];
  const details = (answer.details ?? []).filter(Boolean).slice(0, 4);
  if (details.length) lines.push(`詳しく：${details.map((line) => clip(line, 120)).join("／")}`);
  if (answer.contextNote) lines.push(`注：${clip(answer.contextNote, 200)}`);
  const understood = [...(answer.understood ?? []), ...(answer.checks ?? []).map((entry) => String(entry).replace(/^条件：/, ""))].filter(Boolean);
  if (understood.length) lines.push(`読み取った条件：${clip(understood.join("／"), 200)}`);
  const basis = (answer.evidence ?? []).map((item) => item?.label).filter(Boolean).slice(0, 3);
  if (basis.length) lines.push(`情報源：${clip(basis.join("／"), 200)}`);
  lines.push(`答えの種類：${answer.status ?? "-"}／${answer.intent ?? "-"}${answer.trace?.route ? `／${answer.trace.route}` : ""}`);
  return lines.join("\n");
}
