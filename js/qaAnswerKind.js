// 【2026-12-03新設・R20、R21 で R20 のブランチからそのまま持ってきた】質問AI：求められた答えの種類と、返す答えの種類が合っているかを確かめる。DOM に触れない。
//
// 【なぜ】「どこの都市？」に日付だけ、「何を歌う？」に放送日、「何回歌った？」にライブの名前……のように、
//   聞かれた種類と違う答えを、正しい答えのように見せないため（R20 本人の依頼「求められた答えの種類と返す答えの種類の一致を検証する」）。
//
// 【しくみ】2つの表で比べる（聞き方ごとに答え方を足していく正規表現の山にしない）。
//   1. 求める種類（ASK_KINDS）：質問の「聞いていること」の言葉から、種類を読む（曜日・何番目・日数・年齢・数・役・人・曲・日付）。
//      1つの質問で2つ以上聞いていれば（「名前といつから」「誰で、何歳」）、全部を求める種類にする。
//   2. 答えが持つ種類（readProvidedKinds）：答えの構造（答えの人・曲・一覧の種類）と、答えの本文の値（日付・数・曜日・年齢）から読む。
//   求める種類のうち、答えが持っていない種類があれば「食い違い」として返す（呼ぶ側は、答えを確定しない）。
//   さらに「いつ」の質問は、何の日か（加入・誕生・卒業・発売・始まり）を比べる（「いつから売られた？」に加入日を答えない）。
//
// 【確かめ方を弱くしている所】人（誰）は、メンバー以外の人（作詞・共演・プロデューサーなど）を聞くことがあるので、
//   メンバー以外の人を聞く言葉があれば確かめない。名前・場所は答えの書き方が広いので、ここでは確かめない（取り違えのほうが多いため）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";

// ---- 1. 求める種類（質問の言葉）----
// before：その種類の言葉の前に来てはいけない言葉（「今いくつ」は年齢、「身長いくつ」は数ではない など）
const ASK_KINDS = [
  { kind: "weekday", label: "曜日", re: /何曜|なんようび|なん曜/ },
  { kind: "ordinal", label: "何番目", re: /何曲目|何番目|何枚目|何作目|第何回|何回目/ },
  { kind: "days", label: "日数", re: /何日(たった|経った|経過|になる|間|あいた|空いた|在籍)|あと何日|まで何日|今日で何日/ },
  { kind: "age", label: "年齢", re: /何歳|何さい|なんさい|(今|いま)(は)?いくつ/ },
  // 【R26】「何人かいたよね」「何曲か」は数を聞いていない
  { kind: "count", label: "数", re: /何人(?!組|か)|何曲(?!目|か)|何回(?!目)|何件|何枚(?!目)|何本|何作(?!目)|何公演|何組|何年分|何か所|何ヶ所/ },
  { kind: "role", label: "役", re: /何役|役名|何の役|どんな役/ },
  // 人：「誰」のほか、聞いていることが人の言葉で終わる質問（「〜のセンターは？」「〜した歌唱メンバーは？」）
  { kind: "person", label: "人（誰）", re: /誰|だれ|どのメンバー|どの子|(センター|歌唱メンバー)(は|って)?[？?]?$/ },
  { kind: "song", label: "曲", re: /何の曲|どの曲|何を歌|なにを歌|何歌|なに歌|何を披露|曲名|何て曲|なんて曲/ },
  { kind: "date", label: "日付", re: /いつ|何年何月|日付|日にち/ },
];

// メンバー以外の人を聞く言葉（作詞・共演・プロデューサー・ほかのグループ など）。あれば「人」は確かめない
const NON_MEMBER_PERSON = /作詞|作曲|編曲|振付|振り付け|プロデュー|共演|ゲスト|監督|俳優|相手|コラボ|≠ME|≒JOY|ノイミー|ニアジョイ|名付け|つけた|付けた|作った|手がけ|手掛け|演じた|声優|キャラ|役者|司会|MC|アーティスト|芸人|歌手|選手|撮った|撮影した/;

// 「いつ」の質問の、何の日か（答え方が決まった日しか答えないもの）
const DATE_EVENTS = [
  { key: "join", label: "加入", re: /加入|入った|入り|メンバーになった/, intents: ["memberJoinDate"] },
  { key: "birth", label: "誕生", re: /誕生日|生まれ|バースデー/, intents: ["memberBirthday"] },
  { key: "graduation", label: "卒業", re: /卒業/, intents: ["memberGraduation"] },
  { key: "release", label: "発売", re: /発売|リリース|出た|配信|売られ|販売|売り出/, intents: ["releaseDate"] },
  { key: "start", label: "始まり", re: /始ま|スタート|開始|始め/, intents: [] },
];

// 質問から、求める種類を読む（名前の言葉は除いた文で読む：曲名「何度目の青空か？」などで間違えない）
export function readAskedKinds(rawText, { names = [] } = {}) {
  let text = String(rawText ?? "").normalize("NFKC");
  names.filter(Boolean).forEach((name) => (text = text.split(String(name).normalize("NFKC")).join(" ")));
  const kinds = [];
  for (const entry of ASK_KINDS) {
    if (!entry.re.test(text)) continue;
    if (entry.kind === "person" && NON_MEMBER_PERSON.test(text)) continue;
    // 「何日たった」（日数）や「今いくつ」（年齢）と読めたら、同じ言葉を「日付」「数」とは読まない
    if (entry.kind === "date" && kinds.some((kind) => kind.kind === "days")) continue;
    kinds.push({ kind: entry.kind, label: entry.label });
  }
  return kinds;
}

// ---- 2. 答えが持つ種類（構造と値）----
const MEMBER_NAMES = MEMBERS.map((member) => member.name);
// 曲の題名（本文に出てくれば「曲」を持つ）。「＝LOVE」はグループ名と同じ字なので、かっこで囲んだときだけ
const SONG_TITLES = SONGS.map((song) => song.title.normalize("NFKC")).filter((title) => title.length >= 2 && title !== "=LOVE");
// CD（シングル・アルバム）の題名
const WORK_TITLES = CD_BONUS_WORKS.map((work) => String(work.title ?? "").normalize("NFKC")).filter((title) => title.length >= 2);
const VALUE_KINDS = [
  ["weekday", /[月火水木金土日]曜|[（(][月火水木金土日][)）]/],
  // 何番目：「3曲目」「第67回」「18thシングル」のほか、番号を振った一覧（セットリストの「1. 曲名／2. 曲名」）
  ["ordinal", /\d+\s*(曲目|番目|枚目|作目|回目|位)|第\s*\d+\s*回|\d+(st|nd|rd|th)(シングル|アルバム)|(^|[:/：／\s])\d+\.\s*\S/m],
  ["days", /(あと|で|から|まで|は|間)\s*[\d,]+\s*日|[\d,]+\s*日(間|目|後|前|です|でした|たち|経|になり|あき|あい|空い)/],
  ["age", /\d+\s*歳/],
  ["count", /[\d,.]+\s*(万|千)?\s*(人|曲|回|件|枚|本|作|公演|組|年分|か所|ヶ所|つ|名)/],
  ["date", /\d{4}年|\d{1,2}月\d{1,2}日|\d{1,2}月/],
];

export function readProvidedKinds(answer) {
  const kinds = new Set();
  if (!answer) return kinds;
  const text = [answer.text, ...(answer.details ?? [])].join("\n").normalize("NFKC");
  VALUE_KINDS.forEach(([kind, re]) => { if (re.test(text)) kinds.add(kind); });
  // 人：答えの構造（答えの人）か、本文のメンバーの名前
  const memberIds = [...(answer.answerMemberIds ?? []), answer.answerMemberId, answer.pickedMemberId].filter(Boolean);
  if (memberIds.length || answer.resultSet?.type === "member" || MEMBER_NAMES.some((name) => text.includes(name)) || /全員/.test(text)) kinds.add("person");
  // 曲：答えの構造（答えの曲・曲の一覧・選んだ曲）か、本文の曲の題名
  const songStructure = answer.answerSongId || ["song", "setlistSong"].includes(answer.resultSet?.type) || answer.pickedItem?.type === "song" || answer.setlistItem;
  if (songStructure || SONG_TITLES.some((title) => text.includes(title)) || /[「『]\s*=\s*LOVE\s*[」』]/.test(text)) kinds.add("song");
  // 役：役の名前を答える言い方
  if (/[^\s、。：「」]役(?!割|員|職|に立|者)|役(名)?(は|の名前は|で|として|：)|演じた|演じている/.test(text)) kinds.add("role");
  // 【v457 qa7】1行ずつ「作品（役名）」で書いた出演の一覧（js/qaEngine.js の answerWorks が providesRoles を付ける）
  if (answer.providesRoles) kinds.add("role");
  // CD：題名が書かれていれば、何枚目かは決まる（「手遅れcaution」＝3枚目のシングル）
  if (WORK_TITLES.some((title) => text.includes(`「${title}」`))) kinds.add("work");
  return kinds;
}

// ---- 3. 比べる ----
// 答えが求める種類を持っていなければ { key, label } を返す（合っていれば null）
export function findAnswerKindMismatch(rawText, answer, { names = [] } = {}) {
  if (!answer || answer.status !== "answer" || /^result/.test(answer.intent ?? "")) return null;
  const asked = readAskedKinds(rawText, { names });
  const provided = readProvidedKinds(answer);
  // 「何枚目」「何作目」は、CD の題名を答えていれば足りる
  const missing = asked.filter((entry) => !provided.has(entry.kind) && !(entry.kind === "ordinal" && provided.has("work") && /何枚目|何作目/.test(String(rawText ?? ""))));
  if (missing.length) return { key: `kind:${missing[0].kind}`, label: missing.map((entry) => entry.label).join("・") };
  // 「いつ」の質問：何の日かが、答え方の日と違う（「いつから売られた？」に加入日）
  if (asked.some((entry) => entry.kind === "date")) {
    const raw = String(rawText ?? "").normalize("NFKC");
    const answerEvent = DATE_EVENTS.find((event) => event.intents.includes(answer.intent));
    const askedEvents = DATE_EVENTS.filter((event) => event.re.test(raw));
    if (answerEvent && askedEvents.length && !askedEvents.includes(answerEvent)) return { key: "kind:dateOf", label: `${askedEvents[0].label}の日` };
  }
  return null;
}
