// 質問AI：小さな記録（CM・個人の活動・グループの活動・できごと・プロフィールの文・番組のレギュラー）を、言葉の索引で探して答える（2026-12-07 v442 qa-r30 新設）。DOM に触れない。
//
// ねらい：「データにはあるのに見つけられない」質問（「ミスドの福袋のCMって誰が出てたっけ」「諸橋沙夏が地元で連載しているコラムは何という新聞？」）。
// 作り：記録1件（プロフィールは1文）を1つの文書にして、質問の中の言葉（カタカナ・漢字・英数字のまとまり）がどの文書に入っているかを数える。
//       めずらしい言葉（その言葉が入る文書が少ない）ほど重く数え、いちばん合う文書を答える（軽い全文検索＋順位付け）。
// 使うとき：今までの答え方が答えられなかった（見つからない・条件を確かめる仕組みが無い）か、CM の一覧の新しいものだけを答えたとき（js/qaEngine.js）。
// 【誤答を防ぐ決まり】
//   ・めずらしい言葉（入る文書が3つ以下）がその文書に1つ以上合う。合った言葉の重みの合計が決まった値以上。2番目の文書と差がある（3つまでの同点は全部出す）。
//   ・質問にある中身の言葉で、どの記録にも無いもの（「2期」「ゲスト」）があれば答えない（似た記録はあるが聞かれたことは無い、の取り違えを防ぐ）。
//   ・答えは記録の文をそのまま見せる（推測で言いかえない）。出典は記録のファイルと id。
import { COMMERCIALS } from "./data/commercials.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { TV_VARIETY_REGULARS } from "./data/tvVariety.js";
import { MEMBERS } from "./data/members.js";

const MEMBER_NAME = new Map(MEMBERS.map((member) => [member.id, member.name]));
const foldKana = (text) => String(text ?? "").replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
const norm = (text) => foldKana(String(text ?? "").normalize("NFKC")).replace(/[\s　]/g, "");
// よく使われる略し方（一般のお店・ブランドの呼び方だけ。記録の名前に直してから探す）
const ALIASES = [
  [/マック(?!ス)|マクド(?!ナ)/g, "マクドナルド"],
  [/ミスド/g, "ミスタードーナツ"],
  [/スタバ/g, "スターバックス"],
  [/ファミマ/g, "ファミリーマート"],
  [/セブイレ|セブン(?!-|ティーン|ス)/g, "セブン-イレブン"],
  [/ホットペッパー(?!ビューティー|グルメ)/g, "ホットペッパー"],
];
const formatDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y ? `${y}年${m ? `${m}月` : ""}${d ? `${d}日` : ""}` : "";
};
const memberNames = (ids) => (ids ?? []).map((id) => MEMBER_NAME.get(id)).filter(Boolean);
const period = (start, end) => (start ? `${formatDate(start)}${end ? `〜${formatDate(end)}` : "〜"}` : "");

let DOCS = null;
function buildDocs() {
  const docs = [];
  COMMERCIALS.forEach((row) => {
    const who = row.isGroup ? "＝LOVE（グループ）" : memberNames(row.memberIds).join("・");
    docs.push({ file: "js/data/commercials.js", key: row.id, text: `${row.brand} ${row.title} ${row.kind} ${row.description ?? ""}`, show: `「${row.title}」（${[formatDate(row.date), row.kind, who].filter(Boolean).join("・")}）：${row.description ?? ""}`, memberIds: row.memberIds ?? [] });
  });
  MEMBER_ACTIVITIES.forEach((row) => {
    const who = memberNames([row.memberId, ...(row.relatedMemberIds ?? [])]).join("・");
    docs.push({ file: "js/data/memberActivities.js", key: row.id, text: `${row.title} ${row.description ?? ""}`, show: `${who}「${row.title}」（${period(row.startDate, row.endDate)}）：${row.description ?? ""}`, memberIds: [row.memberId] });
  });
  GROUP_ACTIVITIES.forEach((row) => docs.push({ file: "js/data/groupActivities.js", key: row.id, text: `${row.title} ${row.description ?? ""}`, show: `「${row.title}」（${period(row.startDate, row.endDate)}）：${row.description ?? ""}`, memberIds: [] }));
  HISTORY_EVENTS.forEach((row, index) => docs.push({ file: "js/data/historyEvents.js", key: row.date ?? String(index), text: `${row.title} ${row.description ?? ""}`, show: `${formatDate(row.date)}「${row.title}」：${row.description ?? ""}`, memberIds: [] }));
  TV_VARIETY_REGULARS.forEach((row) => docs.push({ file: "js/data/tvVariety.js", key: row.program, text: `${row.program} ${row.kind ?? ""}`, show: `「${row.program}」（${row.kind ?? "レギュラー"}・${memberNames(row.memberIds).join("・")}・${period(row.firstDate, row.lastDate)}）`, memberIds: row.memberIds ?? [] }));
  MEMBER_PROFILES.forEach((profile) => {
    const name = MEMBER_NAME.get(profile.memberId) ?? "";
    Object.values(profile).forEach((field) => {
      const text = typeof field === "string" ? field : typeof field?.text === "string" ? field.text : null;
      if (!text) return;
      text.replace(/。/g, "。\n").split("\n").map((sentence) => sentence.trim()).filter((sentence) => sentence.length >= 8).forEach((sentence) => docs.push({ file: "js/data/memberProfiles.js", key: profile.memberId, text: sentence, show: `${name}：${sentence.replace(/\|/g, "")}`, memberIds: [profile.memberId] }));
    });
  });
  docs.forEach((doc) => (doc.norm = norm(doc.text)));
  return docs;
}

// 質問の中の言葉（カタカナ・漢字・英数字のまとまり）。どこにでも出る言葉は外す
const STOP = new Set(["メンバー", "イコラブ", "LOVE", "ノイミー", "ニアジョイ", "グループ", "シングル", "アルバム", "ライブ", "何年", "何月", "何日", "何人", "誰", "何", "今", "最初", "初", "一番", "全部", "教", "名前", "出", "時", "人", "本当", "記録", "情報", "番組", "テレビ", "ダレ", "ナン", "イツ", "ドコ", "ドレ", "ナニ"]);
function wordsOf(question) {
  // まとまりは元の文から取る（ひらがなの送りがなをカタカナに混ぜない）。そのあとでカタカナにそろえる
  const text = String(question ?? "").normalize("NFKC").replace(/[\s　]/g, "");
  const runs = text.match(/[ァ-ヶー]{2,}|[一-龠々〆ヵヶ]{2,}|[A-Za-z0-9][A-Za-z0-9.\-]+/g) ?? [];
  return [...new Set(runs.map((run) => norm(run).replace(/^ー+|ー+$/g, "")).filter((run) => run.length >= 2 && !STOP.has(run) && !/^\d+$/.test(run)))];
}

// 曲・ライブ・プロフィールの数値など、ほかの答え方の領分の言葉（これがある質問は記録の文から探さない。記録に偶然出る言葉で取り違えるため）
// おすすめ・好みを聞く質問（記録の事実ではない）は、記録の文から探さない
const OPINION = /おすすめ|オススメ|お勧め|お薦め|好き(な|です)|おいしい|美味しい|どこがいい|どれがいい|どう思う|教えてほしい店/;
const OTHER_DOMAIN = /曲|歌|ライブ|公演|コンサート|セトリ|セットリスト|ツアー|アルバム|シングル|ユニット|センター|誕生日|生まれ|年齢|歳|身長|血液型|出身|加入|卒業|ドーム|アリーナ|スタジアム|武道館|会場|発売|リリース|MV|歌詞|何人|最年長|最年少|同い年|日付/;
// 会話の続き（指す言葉・短い省略）は、記録の文から探さない
const FOLLOW_UP = /^(じゃあ|じゃ|では|なら)|の(やつ|ほう|方)[？?]?$|中で|の中|除いて|除く|以外|じゃない|その|それ|そこ|そっち|この|あの|さっき|前の|2人|二人|どっち|どちら|ほう[？?]?$|にしたら|に変え|じゃなくて|やっぱり/;
// 名前らしい言葉（記録に1〜2件しか無い、4文字以上のカタカナ・英字か3文字以上の漢字）
const isProperWord = (entry) => entry.df >= 1 && entry.df <= 2 && (/^[ァ-ヶー]{4,}$/.test(entry.word) || /^[A-Za-z][A-Za-z0-9.\-]{2,}$/.test(entry.word) || /^[一-龠々]{3,}$/.test(entry.word));

// 質問に合う記録（なければ null）。{ docs（1〜3件）, matched（合った言葉）}
export function searchRecords(rawText) {
  if (!DOCS) DOCS = buildDocs();
  const plain = String(rawText ?? "").normalize("NFKC");
  if (OTHER_DOMAIN.test(plain) || OPINION.test(plain) || FOLLOW_UP.test(plain) || plain.replace(/[\s　？?！!。、]/g, "").length < 10) return null;
  let question = String(rawText ?? "").normalize("NFKC");
  ALIASES.forEach(([re, to]) => (question = question.replace(re, to)));
  const words = wordsOf(question);
  if (!words.length) return null;
  const N = DOCS.length;
  // 言葉ごとに、入っている文書の数（長い言葉が無ければ、3文字の切れ端でも探す）
  const info = words.map((word) => {
    let pieces = [word];
    let hits = DOCS.filter((doc) => doc.norm.includes(word));
    if (!hits.length && word.length >= 5) {
      pieces = [];
      for (let i = 0; i + 3 <= word.length; i += 1) pieces.push(word.slice(i, i + 3));
      hits = DOCS.filter((doc) => pieces.filter((piece) => doc.norm.includes(piece)).length >= Math.ceil(pieces.length * 0.6));
    }
    return { word, hits: new Set(hits), df: hits.length, idf: hits.length ? Math.log(1 + N / hits.length) : 0 };
  });
  // 中身の言葉で、どの記録にも無いもの（漢字2文字以上・カタカナ3文字以上）があれば答えない
  const missing = info.filter((entry) => !entry.df && (/^[一-龠々]{3,}$/.test(entry.word) || /^[ァ-ヶー]{3,}$/.test(entry.word) || /^[A-Za-z]{3,}$/.test(entry.word)));
  if (missing.length) return null;
  const scored = DOCS.map((doc) => {
    const matched = info.filter((entry) => entry.hits.has(doc));
    return { doc, matched, score: matched.reduce((sum, entry) => sum + entry.idf * Math.min(entry.word.length, 6), 0), rare: matched.some((entry) => entry.df <= 3 && entry.word.length >= 3) };
  }).filter((row) => row.rare && row.matched.length).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const top = scored[0];
  if (top.score < 12) return null;
  if (!top.matched.some(isProperWord)) return null;
  // 質問の言葉の重みのうち、いちばん合う記録が持っている割合（聞かれたことの一部しか記録に無いときは答えない）
  const weightOf = (entry) => (entry.df ? entry.idf : Math.log(1 + N)) * Math.min(entry.word.length, 6);
  const total = info.reduce((sum, entry) => sum + weightOf(entry), 0);
  if (top.score / total < 0.75) return null;
  const tied = scored.filter((row) => row.score >= top.score - 0.01);
  if (tied.length > 3) return null;
  const next = scored[tied.length];
  if (next && next.score > top.score * 0.8) return null;
  return { docs: tied.map((row) => row.doc), matched: top.matched.map((entry) => entry.word) };
}

const EVIDENCE = { label: "アプリに登録された記録（CM・個人の活動・グループの活動・できごと・プロフィール）の文", checkedAt: null, urls: [] };
// 答えの形。今までの答えの形（js/qaEngine.js の result）と同じ項目
export function answerRecordSearch(rawText) {
  const found = searchRecords(rawText);
  if (!found) return null;
  const lines = found.docs.map((doc) => doc.show.length > 160 ? `${doc.show.slice(0, 159)}…` : doc.show);
  const memberIds = [...new Set(found.docs.flatMap((doc) => doc.memberIds))];
  return {
    status: "answer",
    intent: "recordSearch",
    text: `登録されている記録では、${lines.join(" ／ ")}`,
    details: [`「${found.matched.join("」「")}」が合う記録を探しました（記録の文をそのまま出しています）。`],
    evidence: [EVIDENCE],
    sources: found.docs.map((doc) => ({ file: doc.file, key: doc.key })),
    sourceRecords: found.docs.map((doc) => ({ file: doc.file, key: doc.key })),
    answerMemberIds: memberIds.length ? memberIds : undefined,
    links: [],
    candidates: [],
    related: [],
    note: null,
  };
}
