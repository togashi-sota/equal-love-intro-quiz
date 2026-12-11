// 【R24】公演の曲順を「関係の表」として持つ（R23 の次の一手）：公演 → 区分（本編・アンコール・Wアンコール）→ 位置 → 曲・形（ユニット・メドレー）・注記。
//
// 1) 公演を選ぶ（resolvePerformances）：質問の言葉を「特徴」（公演の名前・周年・会場・フェス・卒業コンサート・年・日付）に分け、
//    全部の特徴に合う公演だけを残す（1つでも合わなければ外す。特徴が1つも無ければ選ばない）。そのあと日・部（1日目・2部・夜の部・最終日）で絞る。
// 2) 位置の関係（readSetlistRelation）：「アンコール前の本編の最後」「アンコールの頭」「ダンストラックが明けて最初」「メドレーが終わってすぐ」
//    「ユニットのブロックで何曲」「オープニングとラストが同じ」「アンコールは何曲で最後は」。
// 3) 公演どうしの集合（readPerformanceSetOp）：「1部ではやったのに2部から外れた曲」「DAY2には無くて DAY1 にだけ」「両方のセトリに入っていた曲」「曲数が多かったのは」。
// 答えるのは、質問の関係と公演を全部読めたときだけ（読めなければ null。今までの答え方に任せる）。
import { SETLIST_PERFORMANCES, SETLIST_SECTION_LABELS } from "./data/setlists.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { makeResultSet, songItems, performanceItems } from "./qaResultSet.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const formatDate = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${y}年${m}月${d}日（${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）`;
};
const perfLabel = (perf) => `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`;
const EVIDENCE = { label: "ライブのセットリスト（公式・報道で曲順を確かめた公演）", checkedAt: null, urls: [] };

// ---- 表：公演の1行ずつ（Overture・ファンの資料だけの行は数えない）----
export function setlistRows(perf) {
  const items = perf.items.filter((item) => !item.referenceOnly && item.order > 0).sort((a, b) => a.order - b.order);
  // 「N曲目とM曲目の間にダンストラック」（公演の注記）
  const danceGap = /(\d+)曲目と(\d+)曲目の間にダンストラック/.exec(perf.dayNote ?? "");
  const isTrack = (item) => !item.songId && /dance\s*track|ダンストラック|^SE[\s.]/i.test(item.title ?? "");
  return items.map((item, index) => ({
    perfId: perf.id,
    // 曲ではない行（ダンストラック・SE）。曲数・位置の答えには数えない
    isSong: !isTrack(item),
    order: item.order,
    index,
    section: item.section,
    form: item.form ?? "normal",
    songId: item.songId ?? null,
    title: item.title,
    note: item.note ?? "",
    cover: !item.songId && /カバー/.test(item.note ?? ""),
    afterDanceTrack: /直前に「?SE DANCE TRACK|ダンストラック(の)?(あと|後|明け)/.test(item.note ?? "") || (danceGap ? item.order === Number(danceGap[2]) : false) || (index > 0 && isTrack(items[index - 1]) && /dance\s*track|ダンストラック/i.test(items[index - 1].title)),
  })).filter((row) => row.isSong);
}

// ---- 1. 公演を選ぶ ----
const n = (text) => String(text ?? "").normalize("NFKC");
// 会場（質問の言い方 → 公演の会場の書き方）。「国立」は国立競技場（「国立代々木」「国立大ホール」は別）
const VENUES = [
  [/日本武道館|武道館/, /日本武道館/],
  [/横浜スタジアム|ハマスタ|横スタ|はますた|よこすた/i, /横浜スタジアム/],
  [/国立競技場|MUFGスタジアム|国立(?!代々木|大ホール)/, /国立競技場/],
  [/代々木/, /代々木/],
  [/Kアリーナ|Kアリ/i, /Kアリーナ/],
  [/さいたまスーパーアリーナ|スーパーアリーナ|SSA|たまアリ/i, /さいたまスーパーアリーナ/],
  [/さいたま市文化センター/, /さいたま市文化センター/],
  [/パシフィコ/, /パシフィコ/],
  [/人見記念講堂|昭和女子/, /人見記念講堂/],
  [/中野サンプラザ|サンプラザ/, /中野サンプラザ/],
  [/TOKYO DOME CITY HALL|TDC|ドームシティ/i, /TOKYO DOME CITY HALL/],
  [/横浜アリーナ|横アリ/, /横浜アリーナ/],
  [/幕張/, /幕張/],
  [/LINE CUBE|ラインキューブ/i, /LINE CUBE/],
  [/有明アリーナ|有明/, /有明アリーナ/],
  [/IGアリーナ|IG ARENA/i, /IGアリーナ/],
  [/TOYOTA ARENA|トヨタアリーナ/i, /TOYOTA ARENA/],
  [/ひたち海浜|ひたちなか/, /ひたち海浜/],
  [/蘇我/, /蘇我/],
  [/ぴあアリーナ/, /ぴあアリーナ/],
  [/お台場|青海|HOT STAGE/i, /お台場|HOT STAGE/],
];
// 公演の名前（ツアー名・フェス名）
const NAMES = [
  [/Today is your Trigger/i, /Today is your Trigger/i],
  [/Beyond\s*["“]?\s*KYUN|ビヨンドキュン|ビヨキュン/i, /Beyond/],
  [/全部、?内緒。?(ツアー|の?ツアー|全国ツアー)/, /全部、内緒/],
  [/Timeless Tales|タイムレステイルズ/i, /Timeless Tales/i],
  [/Tell me what/i, /Tell me what/i],
  [/You all are|My ideal|WINTER TOUR|ウィンターツアー/i, /You all are/i],
  [/初めまして、?＝?LOVEです|1stコンサート|ファーストコンサート/i, /1stコンサート/],
  [/君のいる世界/, /君のいる世界/],
  [/どう考えても/, /どう考えても/],
  [/夏祭り/, /夏祭り/],
  [/TIF|TOKYO IDOL FESTIVAL|アイドルフェス/i, /TOKYO IDOL FESTIVAL/],
  [/ROCK IN JAPAN|ロッキン|RIJF/i, /ROCK IN JAPAN/],
  [/LuckyFes|ラッキーフェス|ラキフェス/i, /LuckyFes/i],
  [/STARフェス|スターフェス/i, /STARフェス/],
  [/アリーナツアー|ARENA TOUR/i, /アリーナツアー|ARENA TOUR/i],
  [/全国ツアー/, /全国ツアー/],
  [/スタジアムライブ|STADIUM LIVE/i, /STADIUM LIVE/i],
];
const ORDINAL_SUFFIX = (k) => (k === 1 ? "st" : k === 2 ? "nd" : k === 3 ? "rd" : "th");
function anniversaryOf(perf) {
  const m = /(\d+)(st|nd|rd|th) ANNIVERSARY/i.exec(perf.title) ?? /デビュー(\d+)周年/.exec(perf.title);
  return m ? Number(m[1]) : null;
}

// 質問の特徴
export function readPerformanceFeatures(rawText, { memberIds = [] } = {}) {
  const text = n(rawText);
  const features = [];
  VENUES.forEach(([q, p]) => q.test(text) && features.push({ kind: "venue", test: (perf) => p.test(perf.venue ?? "") }));
  NAMES.forEach(([q, p]) => q.test(text) && features.push({ kind: "name", test: (perf) => p.test(perf.title) }));
  const anniv = /(\d{1,2})周年|(\d{1,2})(st|nd|rd|th)\s*ANNIVERSARY/i.exec(text);
  if (anniv) {
    const k = Number(anniv[1] ?? anniv[2]);
    features.push({ kind: "anniversary", test: (perf) => anniversaryOf(perf) === k });
  }
  if (/卒業(コンサート|公演|ライブ)|卒コン/.test(text)) {
    const names = memberIds.map((id) => MEMBER_BY_ID.get(id)?.name).filter(Boolean);
    features.push({ kind: "graduation", test: (perf) => /卒業コンサート/.test(perf.title) && (!names.length || names.some((name) => perf.title.includes(name))) });
  }
  // 年（「2024年」「TIF2024」「LuckyFes'25」）・月・日付
  const year = /(20[12]\d)/.exec(text)?.[1] ?? (/'(\d{2})(?!\d)/.exec(text) ? `20${/'(\d{2})(?!\d)/.exec(text)[1]}` : null);
  if (year) features.push({ kind: "year", test: (perf) => perf.date.startsWith(year) });
  const date = /(\d{1,2})月(\d{1,2})日/.exec(text);
  if (date) features.push({ kind: "date", test: (perf) => Number(perf.date.slice(5, 7)) === Number(date[1]) && Number(perf.date.slice(8, 10)) === Number(date[2]) });
  else {
    const month = /(?:^|[^\d])(\d{1,2})月(?!\d*日)/.exec(text);
    if (month && year) features.push({ kind: "month", test: (perf) => Number(perf.date.slice(5, 7)) === Number(month[1]) });
  }
  if (/フェス|fes/i.test(text) && !features.some((feature) => feature.kind === "name")) features.push({ kind: "festival", test: (perf) => perf.kind === "festival" });
  return features;
}

// 日・部の言い方
const DAY_FIRST = /DAY\s*1|1日目|一日目|初日|1部|一部|第1部|昼(の部|公演)/i;
const DAY_SECOND = /DAY\s*2|2日目|二日目|2部|二部|第2部|夜(の部|公演)?|最終日|千秋楽|ファイナル/i;
export function readDay(rawText) {
  const text = n(rawText).replace(/ツアーファイナル|TOUR FINAL/gi, "");
  if (DAY_FIRST.test(text) && !DAY_SECOND.test(text)) return "first";
  if (DAY_SECOND.test(text) && !DAY_FIRST.test(text)) return /最終日|千秋楽|ファイナル/.test(text) ? "last" : "second";
  return null;
}
// 読み残し：公演の特徴・日・関係・集合の言葉と、つなぎの言葉を外して、意味のある言葉が残れば「全部は読めていない」（答えない）
const FILLER = /(セットリスト|セトリ|曲目|曲順|曲名|曲数|オリジナル曲|曲|歌われた|歌った|歌って|うたった|やった|やって|披露された|披露した|披露|演奏|公演|ライブ|コンサート|ステージ|ツアー|周年|記念|追加|初日|最終日|ファイナル|DAY\s*\d|\d日目|[一二]日目|\d部|[一二]部|第\d部|昼|夜|の部|全部|全曲|リストアップ|挙げて|教えて|知りたい|ください|どれ|どっち|どちら|何|なに|なん|だった|でした|ですか|ある|あった|あって|あの|その|この|日|時|とき|本当|ほんと|だって|って|けど|のに|から|まで|には|では|でも|にも|とも|だけ|限定|のみ|残る|残り|抜き|抜いて|除く|除いて|除くと|外れた|無くて|なくて|無い|ない|なかった|両方|両日|片方|共通|入って|入っていた|いた|いる|もの|やつ|の|は|が|を|に|で|と|も|へ|や|か|ね|よ|な|して|て|・|方|ほう|？|\?|、|。|,|!|！|「|」|『|』|（|）|\(|\)|\s)/g;
// 公演の名前・会場に出てくる言葉（「TOKYO」「横浜」「第一体育館」「ヨコハマ」）と地名は、公演を指す言葉として外す
// カタカナと漢字の境目で分ける（「ヨコハマ夏祭り」→「ヨコハマ」「夏祭り」）。古い iPhone の Safari のため、後ろを見る正規表現は使わない
function splitScriptBoundary(word) {
  const kind = (ch) => (/[ァ-ヶー]/.test(ch) ? "k" : /[一-龠]/.test(ch) ? "h" : "o");
  const parts = [];
  let current = "";
  for (const ch of word) {
    const last = current ? current[current.length - 1] : "";
    if (current && ((kind(last) === "k" && kind(ch) === "h") || (kind(last) === "h" && kind(ch) === "k"))) {
      parts.push(current);
      current = "";
    }
    current += ch;
  }
  if (current) parts.push(current);
  return parts;
}
const PERF_WORDS = [...new Set(SETLIST_PERFORMANCES.flatMap((perf) => n(`${perf.title} ${perf.venue ?? ""}`).split(/[\s「」『』""（）()・〜～!！?？、。,.:：\-♡]+/)).flatMap((word) => [word, ...splitScriptBoundary(word)]).filter((word) => word.length >= 2 && !/^(センター|ホール|大ホール|ライブ|コンサート|ツアー|公演|LOVE|＝LOVE|=LOVE|曲|最終|初日|DAY\d|夜|昼)$/i.test(word)))].sort((a, b) => b.length - a.length);
const PLACE_WORDS = /北海道|青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|東京|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|京都|大阪|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄|横浜|ヨコハマ|名古屋|札幌|仙台|神戸|さいたま|渋谷|お台場|第一体育館|体育館|アリーナ|ホール|会場/g;
function leftoverOf(rawText, consumed = []) {
  let text = n(rawText);
  // メンバーの名前は、卒業コンサートを指すときだけ外す（「髙松瞳がセンターの曲」は読み残し）
  if (/卒業|卒コン/.test(text)) MEMBERS.forEach((member) => (text = text.split(member.name).join(" ")));
  PERF_WORDS.forEach((word) => (text = text.split(word).join(" ")));
  text = text.replace(PLACE_WORDS, " ");
  [...VENUES.map(([q]) => q), ...NAMES.map(([q]) => q), /(\d{1,2})周年|(\d{1,2})(st|nd|rd|th)\s*ANNIVERSARY/gi, /20[12]\d年?|'\d{2}|\d{1,2}月(\d{1,2}日)?/g, /卒業(コンサート|公演|ライブ)|卒コン/g, /PREMIUM|CONCERT|TOUR|LIVE|FINAL/gi, ...consumed]
    .forEach((pattern) => (text = text.replace(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`), " ")));
  return text.replace(FILLER, "").trim();
}

function dayKindOf(perf, group) {
  const label = n(perf.dayLabel ?? "");
  if (/DAY1|1部|昼|初日/i.test(label)) return "first";
  if (/DAY2|2部|夜/i.test(label)) return "second";
  const dates = [...new Set(group.map((p) => p.date))].sort();
  if (dates.length > 1) return perf.date === dates[0] ? "first" : "second";
  return null;
}

// 質問に当たる公演。戻り値：{ perfs（日で絞ったあと）, all（日で絞る前）, day, missingDay } ／ null（特徴が無い・どれにも合わない）
export function resolvePerformances(rawText, { memberIds = [] } = {}) {
  const features = readPerformanceFeatures(rawText, { memberIds });
  if (!features.length) return null;
  const all = SETLIST_PERFORMANCES.filter((perf) => perf.completeness === "full" && features.every((feature) => feature.test(perf))).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  if (!all.length) return null;
  const day = readDay(rawText);
  if (!day) return { perfs: all, all, day: null, missingDay: false };
  // 日・部は、同じ公演（同じライブ）の中で選ぶ
  const groups = new Map();
  all.forEach((perf) => {
    const key = perf.liveId ?? `${perf.title}|${perf.venue}`;
    groups.set(key, [...(groups.get(key) ?? []), perf]);
  });
  const picked = [];
  let missingDay = false;
  groups.forEach((group) => {
    let hit = group.filter((perf) => dayKindOf(perf, group) === (day === "last" ? "second" : day));
    if (day === "last" && !hit.length) hit = [group[group.length - 1]];
    if (hit.length) picked.push(...hit);
    else missingDay = true;
  });
  return { perfs: picked, all, day, missingDay: missingDay && !picked.length };
}

// ---- 2. 位置の関係 ----
// 「Wアンコール」「ダブルアンコール」を先に別の字にしてから「アンコール」を読む
const encoreText = (text) => n(text).replace(/Wアンコール|ダブルアンコール|ダブルアンコ/g, "＃W");
const FIRST_WORDS = "最初|1曲目|一曲目|1発目|一発目|頭|幕開け|トップ|始まり|口火";
const LAST_WORDS = "最後|ラスト|締め|しめ|締めくくり|締めくくった|トリ|一番最後";
export function readSetlistRelation(rawText) {
  const text = encoreText(rawText);
  // アンコールは何曲で、最後は何（数と最後の曲）
  if (/アンコール(は|って)?(全部で)?何曲/.test(text) && new RegExp(`(${LAST_WORDS})(は|の曲)`).test(text)) return { kind: "countAndLast", section: "encore", label: "アンコールの曲数と最後の曲" };
  // オープニング（1曲目）とラストが同じ
  if (/(オープニング|1曲目|一曲目|最初)(の曲)?と(ラスト|最後|締め)(の曲)?(が|は)?(同じ|一緒)/.test(text)) return { kind: "firstEqualsLast", label: "1曲目と最後の曲" };
  // アンコール前の本編の最後・本編の締め
  if (new RegExp(`アンコール(に入る|が始まる|の)?(前|手前)の?(本編の?)?(${LAST_WORDS}|曲)|本編(の|を)?(${LAST_WORDS})`).test(text)) return { kind: "edge", section: "main", which: "last", label: "アンコール前の本編の最後" };
  if (new RegExp(`本編(の|が)?(${FIRST_WORDS})`).test(text)) return { kind: "edge", section: "main", which: "first", label: "本編の最初" };
  // アンコールの頭・幕開け・1発目（「アンコールの1曲目」「最後」は今までの答え方で答えられるので、言い方の揺れだけここで読む）
  if (/アンコール(に入って|が始まって|明け)?(の)?(頭|幕開け|1発目|一発目|トップ|始まり|口火)|アンコール(の)?頭/.test(text)) return { kind: "edge", section: "encore", which: "first", label: "アンコールの最初" };
  if (/＃W(の)?(頭|幕開け|1発目|一発目|トップ)/.test(text)) return { kind: "edge", section: "double-encore", which: "first", label: "Wアンコールの最初" };
  // ブロックの直後（ダンストラック・メドレー・ユニット）
  if (/(ダンストラック|DANCE TRACK|ダンス(の)?パート)(が|の)?(明け|終わ|あと|後|次|直後)/i.test(text)) return { kind: "afterDanceTrack", label: "ダンストラックのあと最初" };
  if (/メドレー(が|の)?(明け|終わ|あと|後|次|直後)/.test(text)) return { kind: "afterBlock", form: "medley", label: "メドレーのあと最初" };
  if (/(ユニット|ソロ)(曲)?(の)?(コーナー|ブロック)(が|の)?(明け|終わ|あと|後|次|直後)/.test(text)) return { kind: "afterBlock", form: "unit", label: "ユニットのブロックのあと最初" };
  // ユニット・ソロのブロックの曲数
  if (/(ユニット|ソロ)(や|と|・)?(ソロ|ユニット)?(曲)?(の)?(ブロック|コーナー|パート)(では|で|は)?(合わせて|全部で)?何曲/.test(text)) return { kind: "blockCount", form: "unit", label: "ユニット・ソロのブロックの曲数" };
  return null;
}

// 1つの公演で関係を読む。戻り値：{ songId, title, row, text, count } ／ null（その公演に当てはまる行が無い）
function relationOn(perf, relation) {
  const rows = setlistRows(perf);
  if (!rows.length) return null;
  if (relation.kind === "edge") {
    const inSection = rows.filter((row) => row.section === relation.section);
    const row = relation.which === "first" ? inSection[0] : inSection[inSection.length - 1];
    return row ? { row } : null;
  }
  if (relation.kind === "afterDanceTrack") {
    const hits = rows.filter((row) => row.afterDanceTrack);
    return hits.length === 1 ? { row: hits[0] } : null;
  }
  if (relation.kind === "afterBlock") {
    const lastIndex = rows.map((row) => row.form === relation.form).lastIndexOf(true);
    if (lastIndex < 0) return null;
    // ブロックは続いた行のかたまり。かたまりが2つ以上あれば決めない
    const blocks = rows.filter((row, i) => row.form === relation.form && (i === 0 || rows[i - 1].form !== relation.form)).length;
    const next = rows[lastIndex + 1];
    return blocks === 1 && next ? { row: next } : null;
  }
  if (relation.kind === "blockCount") {
    const block = rows.filter((row) => row.form === relation.form);
    return block.length ? { count: block.length, rows: block } : null;
  }
  if (relation.kind === "firstEqualsLast") {
    const first = rows[0];
    const last = rows[rows.length - 1];
    return { first, last, same: Boolean(first.songId && first.songId === last.songId) || first.title === last.title };
  }
  if (relation.kind === "countAndLast") {
    const inSection = rows.filter((row) => row.section === relation.section);
    return inSection.length ? { count: inSection.length, row: inSection[inSection.length - 1] } : null;
  }
  return null;
}

const quote = (row) => `「${row.title}」`;
const positionNote = (row) => `全体の${row.order}曲目・${SETLIST_SECTION_LABELS[row.section] ?? row.section}`;
const setlistLink = (perf) => ({ label: `「${perfLabel(perf)}」のセットリストを見る`, target: perf.liveId ? { kind: "liveHub", view: "setlistDetail", liveId: perf.liveId, performanceId: perf.id } : { kind: "liveHub", view: "setlistDetail", performanceId: perf.id } });

function answerOne(perf, relation, outcome) {
  const base = { status: "answer", subjectPerfId: perf.id, selectedLiveId: perf.liveId ?? `perf:${perf.id}`, evidence: [EVIDENCE], links: [setlistLink(perf)], handled: ["setlistRelation"] };
  const where = `${perfLabel(perf)}（${formatDate(perf.date)}）`;
  if (relation.kind === "blockCount") {
    return { ...base, intent: "setlistBlockCount", text: `${where}のユニット・ソロのブロックは${outcome.count}曲です：${outcome.rows.map(quote).join("・")}。`, resultSet: makeResultSet("song", `${perfLabel(perf)}のユニット・ソロのブロック`, songItems(outcome.rows.map((row) => SONG_BY_ID.get(row.songId)).filter(Boolean)), "given"), details: [] };
  }
  if (relation.kind === "firstEqualsLast") {
    const { first, last, same } = outcome;
    return { ...base, intent: "setlistFirstLast", answerSongId: same ? first.songId : null, setlistItem: same ? { perfId: perf.id, order: first.order } : null, text: same ? `本当です。${where}は、1曲目もラストの曲も${quote(first)}でした（${first.order}曲目と${last.order}曲目）。` : `${where}の1曲目は${quote(first)}、最後の曲は${quote(last)}で、同じ曲ではありません。`, details: [] };
  }
  if (relation.kind === "countAndLast") {
    const { count, row } = outcome;
    return { ...base, intent: "setlistSectionCount", answerSongId: row.songId, setlistItem: { perfId: perf.id, order: row.order }, text: `${where}の${SETLIST_SECTION_LABELS[relation.section]}は${count}曲で、最後は${quote(row)}です（${positionNote(row)}）。`, details: [] };
  }
  const { row } = outcome;
  return { ...base, intent: "setlistPosition", answerSongId: row.songId, setlistItem: { perfId: perf.id, order: row.order }, text: `${where}の${relation.label}の曲は${quote(row)}です（${positionNote(row)}）。`, details: row.cover ? ["カバー曲です（アプリの曲のデータにはありません）。"] : [] };
}

// 関係の質問に答える。conversationPerfId：会話の前の答えの公演（「その日のアンコールの頭は？」）
const RELATION_WORDS = [/アンコール|Wアンコール|ダブルアンコール|本編|オープニング|1曲目|一曲目|ラスト|最後|最初|締め(くくった|くくり)?|しめ|頭|幕開け|1発目|一発目|トップ|始まり|口火|トリ|入る前|前の|手前|始まる前|同じ|一緒|ダンストラック|DANCE TRACK|ダンス(の)?パート|メドレー|ユニット|ソロ|カバー|コーナー|ブロック|パート|明け(て)?|終わ(って|った)|すぐ|直後|あと|後|次|合わせて|全部で|何曲|最初に|始まった|入って|に入って/gi];
export const relationLeftover = (rawText) => leftoverOf(rawText, RELATION_WORDS);
export const setOpLeftover = (rawText) => leftoverOf(rawText, SET_WORDS);
export function answerSetlistRelation(rawText, { memberIds = [], conversationPerfId = null } = {}) {
  const relation = readSetlistRelation(rawText);
  if (!relation) return null;
  // 関係と公演のほかに聞いていること（センター・歌った人・発売日など）があれば答えない
  if (leftoverOf(rawText, RELATION_WORDS).length) return null;
  let resolved = resolvePerformances(rawText, { memberIds });
  if (!resolved && conversationPerfId) {
    const perf = SETLIST_PERFORMANCES.find((item) => item.id === conversationPerfId);
    if (perf) resolved = { perfs: [perf], all: [perf], day: null, missingDay: false };
  }
  if (!resolved || resolved.missingDay || !resolved.perfs.length) return null;
  // 【R26】言葉で2つ以上の公演に当たっても、会話の前の公演（「そのツアーの代々木で」）がその中にあれば、その公演に決める
  if (resolved.perfs.length > 1 && conversationPerfId && resolved.perfs.some((perf) => perf.id === conversationPerfId)) resolved = { ...resolved, perfs: resolved.perfs.filter((perf) => perf.id === conversationPerfId) };
  const outcomes = resolved.perfs.map((perf) => ({ perf, outcome: relationOn(perf, relation) }));
  if (outcomes.some((entry) => !entry.outcome)) return null;
  if (outcomes.length === 1) return answerOne(outcomes[0].perf, relation, outcomes[0].outcome);
  // 2つ以上の公演：どれでも同じ答え（同じ曲）なら答える。違えば今までの答え方（確かめる）に任せる
  const keys = outcomes.map(({ outcome }) => outcome.row?.songId ?? outcome.row?.title ?? (outcome.count != null ? `n${outcome.count}` : outcome.same));
  if (new Set(keys).size === 1 && relation.kind !== "blockCount") {
    const answer = answerOne(outcomes[0].perf, relation, outcomes[0].outcome);
    // 会話の状態は、今までの「どの候補でも同じ」の答えと同じく、最初の公演を選んだものとして残す
    return { ...answer, text: `${answer.text.replace(/^.*?）の/, `${outcomes[0].perf.title}の`)}（曲順が登録されている${outcomes.length}公演とも同じです）`, details: outcomes.map(({ perf }) => `${perfLabel(perf)}（${formatDate(perf.date)}）`) };
  }
  return null;
}

// ---- 3. 公演どうしの集合（同じライブの日どうし・2つのライブ）----
const NEG_AFTER = /^[^、。,]{0,22}?(無|な(か|く|い)|外れ|除|抜|以外|やって(い)?な|歌って(い)?な|入って(い)?な)/;
// 日・部の言葉の位置と、その言葉のすぐあとが否定か
function dayMentions(text) {
  const re = /DAY\s*([12])|([12一二])日目|初日|([12一二])部|昼(の部|公演)?|夜(の部|公演)?|最終日/gi;
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    const word = m[0];
    const kind = /DAY\s*1|1日目|一日目|初日|1部|一部|昼/i.test(word) ? "first" : "second";
    const after = text.slice(m.index + word.length);
    out.push({ kind, at: m.index, word, negative: NEG_AFTER.test(after.split(/(DAY\s*[12]|[12一二]日目|初日|[12一二]部|最終日)/i)[0]) });
  }
  return out;
}
// 【R27】集合の言い方の言いかえ（「〜にしか歌わなかった」＝だけ、「どっちの日も」＝両日、「どちらか片方の日にしか」＝片方の日だけ）
function setOpWords(text) {
  return n(text)
    .replace(/(どちらか|どっちか)?(一方|片方)の日(に|で)?しか(歌わ|やら|やって|披露され|披露し|歌われ|演奏され|演奏し)な(かった|い)/g, "片方の日だけ歌った")
    .replace(/(に|で)?しか(歌わ|やら|やって|披露され|披露し|歌われ|演奏され|演奏し)な(かった|い)/g, "だけ歌った")
    .replace(/(どっち|どちら)の日(にも|でも|も)|両方の日(に|で)?(も)?|[2二]日(間)?とも|[2二]日(間)?(両方|共通)(で)?/g, "両日とも")
    // 【v445】「2回の武道館で、どっちでも歌った曲」「代々木の2公演で、どちらでも歌われた曲」：2つの公演の両方
    .replace(/(どっちでも|どちらでも|どっちにも|どちらにも|両方(で|とも|に))(?=.*曲)/g, (word, _m, _p, offset, whole) => (/(2|二|両)(回|つ|公演)/.test(whole.slice(0, offset)) ? "両方の公演で" : word))
    // 「2日間で、片方の日だけ」「2日間、両日とも」：日数の言葉は公演を選ぶ言葉ではない
    .replace(/(の)?([2二]日間)(で|の中で|のうち|の)?(?=[、,\s]*.*(片方の日だけ|両日とも))/g, " ");
}
export function readPerformanceSetOp(rawText) {
  const text = setOpWords(rawText);
  // 区分（アンコール・Wアンコール・本編・ユニットコーナー）を指した集合は、ここでは読まない（区分の中だけか、公演全体かが決まらない）
  // 「本編・アンコールのどちらにも無い」（公演全体）は読む
  const wholeShow = /本編(・|と|や|も)アンコール|アンコール(・|と|や|も)本編/.test(text);
  if (!wholeShow && /アンコール|本編|コーナー|ブロック|オープニング|1曲目|最後/.test(text)) return null;
  if (/曲数|何曲(多|少|違)/.test(text) && /(多|少|差|違)/.test(text) && /(1日目|DAY\s*1|初日|1部).*(2日目|DAY\s*2|2部)|(2日目|DAY\s*2|2部).*(1日目|DAY\s*1|初日|1部)|両日|2日間/i.test(text)) return { op: "countCompare" };
  if (!/曲|セトリ|セットリスト/.test(text)) return null;
  if (/両日(とも)?|2日間とも|二日間とも|どちらの日(にも|でも)|両方の(日|公演|セトリ)(で|に)/.test(text) && !/片方/.test(text)) return { op: "both" };
  if (/片方の日だけ|どちらか(一方|片方)の日だけ/.test(text)) return { op: "xor" };
  const days = dayMentions(text);
  if (days.length === 2 && days[0].kind !== days[1].kind) {
    const pos = days.find((day) => !day.negative);
    const neg = days.find((day) => day.negative);
    if (pos && neg) return { op: "only", keep: pos.kind, drop: neg.kind };
  }
  // 「初日限定」「2日目だけ」：片方の日だけ書かれている
  if (days.length === 1 && /だけ|限定|のみ/.test(text.slice(days[0].at, days[0].at + days[0].word.length + 8)) && !days[0].negative) return { op: "only", keep: days[0].kind, drop: days[0].kind === "first" ? "second" : "first" };
  return null;
}

// 2つのライブ（「2021年1月の武道館と、2023年3月の武道館追加公演（夜）、両方のセトリに入っていた曲」）
function splitTwoLives(text) {
  const m = /^(.+?)(と、|と,|とで|、)(.+?)(、|で)?(両方|どちらにも|どっちにも|どちらでも)/.exec(text);
  return m ? [m[1], m[3]] : null;
}

function songKey(row) {
  return row.songId ?? `title:${row.title}`;
}
function listText(rows) {
  return rows.map(quote).join("・");
}

const SET_WORDS = [/本編(・|と|や|も)アンコール|アンコール(・|と|や|も)本編/g, /ユニット曲|ユニットの曲|表題曲|全員曲|どちらの日(にも|でも)?|両日とも|片方の日だけ|2日間とも|二日間とも|どちらにも|どっちにも|どちらでも|両方の(日|公演|セトリ)|多かった|多い|少なかった|少ない|差|違い|違う|同じ/g, /(2|二|両)(回|つ|公演)(の)?|両方の公演で|何曲|いくつ/g];
export function answerPerformanceSetOp(rawText, { memberIds = [] } = {}) {
  const text = setOpWords(rawText);
  const setOp = readPerformanceSetOp(text);
  if (!setOp) return null;
  if (leftoverOf(text, SET_WORDS).length) return null;
  let a = null;
  let b = null;
  const two = setOp.op === "both" ? splitTwoLives(text) : null;
  if (two) {
    const first = resolvePerformances(two[0], { memberIds });
    const second = resolvePerformances(two[1], { memberIds });
    if (first?.perfs.length === 1 && second?.perfs.length === 1 && first.perfs[0].id !== second.perfs[0].id) [a, b] = [first.perfs[0], second.perfs[0]];
  }
  if (!a) {
    // 同じライブの2つの日（日の言葉を外して公演を選ぶ）
    const withoutDays = text.replace(/DAY\s*[12]|[12一二]日目|初日|[12一二]部|昼(の部|公演)?|夜(の部|公演)?|最終日/gi, " ");
    const resolved = resolvePerformances(withoutDays, { memberIds });
    if (!resolved) return null;
    const groups = new Map();
    resolved.all.forEach((perf) => {
      const key = perf.liveId ?? perf.title;
      groups.set(key, [...(groups.get(key) ?? []), perf]);
    });
    // 【v445】別々のライブの、ちょうど2つの公演（「2回の武道館で、両方の公演で歌った曲」）
    const twoLives = setOp.op === "both" && groups.size === 2 && [...groups.values()].every((list) => list.length === 1) && /(2|二|両)(回|つ|公演)/.test(text);
    if (twoLives) [a, b] = [...groups.values()].map((list) => list[0]);
    else {
      if (groups.size !== 1) return null;
      const group = [...groups.values()][0];
      if (group.length !== 2) return null;
      const firstPerf = group.find((perf) => dayKindOf(perf, group) === "first");
      const secondPerf = group.find((perf) => dayKindOf(perf, group) === "second");
      if (!firstPerf || !secondPerf) return null;
      if (setOp.op === "only") [a, b] = setOp.keep === "first" ? [firstPerf, secondPerf] : [secondPerf, firstPerf];
      else [a, b] = [firstPerf, secondPerf];
    }
  }
  // 曲の種類の条件（「ユニット曲を挙げて」「表題曲だけ」）：曲のデータの種類で絞る（カバー曲は種類が無いので外す）
  const category = /ユニット曲|ユニットの曲/.test(text) ? "ユニット曲" : /表題曲/.test(text) ? "表題曲" : /全員曲/.test(text) ? "全員曲" : null;
  const ofCategory = (rows) => (category ? rows.filter((row) => SONG_BY_ID.get(row.songId)?.category === category) : rows);
  const rowsA = ofCategory(setlistRows(a));
  const rowsB = setlistRows(b);
  const keysA = new Set(rowsA.map(songKey));
  const keysB = new Set(rowsB.map(songKey));
  const uniq = (rows) => rows.filter((row, i) => rows.findIndex((other) => songKey(other) === songKey(row)) === i);
  const base = { status: "answer", evidence: [EVIDENCE], links: [setlistLink(a), setlistLink(b)].slice(0, 2), handled: ["setlistRelation", "negation", "both"], selectedLiveId: a.liveId && a.liveId === b.liveId ? a.liveId : undefined };
  const labelA = `${perfLabel(a)}（${formatDate(a.date)}）`;
  const labelB = `${perfLabel(b)}（${formatDate(b.date)}）`;
  const makeSongSet = (rows, label) => makeResultSet("song", label, songItems(rows.map((row) => SONG_BY_ID.get(row.songId)).filter(Boolean)), "given");
  if (setOp.op === "countCompare") {
    if (category) return null;
    const ca = rowsA.length;
    const cb = rowsB.length;
    const text2 = ca === cb ? `${labelA}と${labelB}は、どちらも${ca}曲で、曲数は同じです（Overture は数えていません）。` : `${ca > cb ? labelA : labelB}のほうが多く、${Math.max(ca, cb)}曲です（もう1日は${Math.min(ca, cb)}曲・差は${Math.abs(ca - cb)}曲。Overture は数えていません）。`;
    return { ...base, intent: "setlistDayCompare", text: text2, details: [`${labelA}：${ca}曲`, `${labelB}：${cb}曲`] };
  }
  if (setOp.op === "both") {
    const rows = uniq(rowsA.filter((row) => keysB.has(songKey(row))));
    return { ...base, intent: "setlistBoth", text: rows.length ? `${labelA}と${labelB}の両方で歌われた曲は、${rows.length}曲です：${listText(rows)}。` : `${labelA}と${labelB}の両方で歌われた曲は、曲順の記録にはありません。`, resultSet: rows.length ? makeSongSet(rows, "両方の公演で歌われた曲") : null, details: [] };
  }
  if (setOp.op === "xor") {
    const onlyA = uniq(rowsA.filter((row) => !keysB.has(songKey(row))));
    const onlyB = uniq(rowsB.filter((row) => !keysA.has(songKey(row))));
    return { ...base, intent: "setlistDayOnly", text: `片方の日だけで歌われた曲は、${labelA}だけ：${onlyA.length ? listText(onlyA) : "なし"}、${labelB}だけ：${onlyB.length ? listText(onlyB) : "なし"}です。`, resultSet: makeSongSet([...onlyA, ...onlyB], "片方の日だけの曲"), details: [] };
  }
  // only：A にあって B に無い
  const rows = uniq(rowsA.filter((row) => !keysB.has(songKey(row))));
  return { ...base, intent: "setlistDayOnly", subjectPerfId: a.id, text: rows.length ? `${labelA}で歌って、${labelB}では歌わなかった曲は、${rows.length}曲です：${listText(rows)}。` : `${labelA}で歌った曲は、${labelB}でも全部歌われています（${labelA}だけの曲はありません）。`, resultSet: rows.length ? makeSongSet(rows, `${perfLabel(a)}だけの曲`) : null, details: [] };
}

// ---- 4. 曲順が記録されている公演の一覧（「2024年に行われた公演で、曲順まで記録されているもの」）----
// 公演（1日・1部ごと）の一覧として答える（会話の中で「その中からKアリーナのだけ」「9月8日の方は」と続けられるように）
export function answerPerformanceList(rawText) {
  const text = n(rawText);
  if (!/(曲順|セトリ|セットリスト)(まで|が|の)?(記録|登録|分かって|わかって|残って)/.test(text) || !/(公演|ライブ|ステージ)/.test(text)) return null;
  // 曲を聞いている質問（「〜の曲はどれ」「セトリの記録が10公演以上ある曲」）は公演の一覧ではない
  if (/何曲目|最後|最初|アンコール|センター|誰|歌った曲|披露した曲/.test(text) || /曲/.test(text.replace(/曲順/g, ""))) return null;
  const year = /(20[12]\d)年/.exec(text)?.[1] ?? null;
  // フェスの出演も公演に入れる（「フェス」とあればフェスだけ、「単独・ワンマン」とあればフェスを除く）
  const single = /フェス/.test(text) ? (perf) => perf.kind === "festival" : () => true;
  const oneMan = /単独|ワンマン/.test(text) ? (perf) => perf.kind !== "festival" : () => true;
  const perfs = SETLIST_PERFORMANCES.filter((perf) => perf.completeness === "full" && (!year || perf.date.startsWith(year)) && single(perf) && oneMan(perf)).sort((a, b) => a.date.localeCompare(b.date));
  if (!year && perfs.length > 12) return null;
  const scope = `${year ? `${year}年の` : ""}${/単独|ワンマン/.test(text) ? "単独の" : ""}公演`;
  if (!perfs.length) return { status: "notFound", intent: "setlistPerformanceList", reason: "noData", text: `${scope}で、曲順が記録されているものはありません（アプリに登録されている曲順の記録）。`, details: [], evidence: [EVIDENCE] };
  return {
    status: "answer",
    intent: "setlistPerformanceList",
    text: `${scope}で曲順が記録されているのは${perfs.length}公演です：${perfs.map((perf) => `${formatDate(perf.date)}「${perfLabel(perf)}」（${perf.venue}）`).join("・")}。`,
    details: [],
    resultSet: makeResultSet("performance", `${scope}（曲順の記録あり）`, performanceItems(perfs), "asc"),
    evidence: [EVIDENCE],
    handled: ["setlistRelation"],
  };
}

// ---- 【R26】曲 → その曲が決まった位置（1曲目・最後・アンコールの1曲目・N曲目）だった公演（関係の表を逆に引く） ----
// 「青春サブリミナルがオープニングだった公演ってどれ？」「スタート！が最後の曲だった公演は？」。曲が1つ・位置の言い方・公演を聞く言い方がそろったときだけ
const ASKS_PERFS = /(公演|ライブ|コンサート|ステージ|日)(って|は|を)?(どれ|どこ|いつ|何|なに|教えて|全部|[？?]|$)|だった(公演|ライブ|コンサート|ステージ)|(公演|ライブ)(が|って)(ある|あった)/;
function readPositionOfSong(text) {
  if (/(アンコール|Wアンコール|ダブルアンコール)(の)?(1曲目|一曲目|最初|頭|幕開け)/.test(text)) return { section: /W|ダブル/.test(text) ? "double-encore" : "encore", which: "first", label: /W|ダブル/.test(text) ? "Wアンコールの1曲目" : "アンコールの1曲目" };
  if (/(アンコール)(の)?(最後|ラスト|締め)/.test(text)) return { section: "encore", which: "last", label: "アンコールの最後" };
  if (/本編(の)?(最後|ラスト|締め)/.test(text)) return { section: "main", which: "last", label: "本編の最後" };
  if (/(^|[^0-9])1曲目|一曲目|オープニング|幕開け|トップバッター/.test(text)) return { order: 1, label: "1曲目" };
  const nth = /([0-9]{1,2})曲目/.exec(text);
  if (nth) return { order: Number(nth[1]), label: `${nth[1]}曲目` };
  if (/最後の曲|ラストの曲|ラスト(だった|を飾った|に)|締め(の曲|くくった|だった)|最後(だった|に歌った|を飾った)/.test(text)) return { which: "lastAll", label: "最後の曲" };
  return null;
}
export function answerSongPositionPerformances(rawText, { songIds = [] } = {}) {
  const text = n(rawText);
  if (songIds.length !== 1 || !ASKS_PERFS.test(text) || /何曲目|何番目/.test(text)) return null;
  const position = readPositionOfSong(text);
  if (!position) return null;
  const song = SONG_BY_ID.get(songIds[0]);
  if (!song) return null;
  const hits = [];
  SETLIST_PERFORMANCES.forEach((perf) => {
    const rows = setlistRows(perf);
    if (!rows.length) return;
    let row = null;
    if (position.order) row = rows.find((entry) => entry.order === position.order) ?? null;
    else if (position.which === "lastAll") row = rows[rows.length - 1];
    else {
      const inSection = rows.filter((entry) => entry.section === position.section);
      row = position.which === "first" ? inSection[0] : inSection[inSection.length - 1];
    }
    if (row && row.songId === song.id) hits.push({ perf, row });
  });
  const base = { evidence: [EVIDENCE], handled: ["setlistRelation"], answerSongId: song.id, links: [] };
  if (!hits.length) return { ...base, status: "notFound", intent: "setlistSongPosition", reason: "noData", text: `曲順が登録されている${SETLIST_PERFORMANCES.length}公演の中に、「${song.title}」が${position.label}だった公演はありません。`, details: [] };
  return {
    ...base,
    status: "answer",
    intent: "setlistSongPosition",
    text: `「${song.title}」が${position.label}だった公演は、${hits.length}公演です：${hits.map(({ perf }) => `${formatDate(perf.date)}「${perfLabel(perf)}」`).join("・")}。`,
    details: hits.map(({ perf, row }) => `${formatDate(perf.date)}：${perfLabel(perf)}（${perf.venue ?? ""}・全体の${row.order}曲目）`),
    resultSet: makeResultSet("performance", `「${song.title}」が${position.label}だった公演`, performanceItems(hits.map(({ perf }) => perf)), "asc"),
    subjectPerfId: hits.length === 1 ? hits[0].perf.id : null,
  };
}

// ---- 5. 2つの公演のセットリストを比べる（2026-12-08 v444 新設）----
// 「横浜スタジアムと武道館のセトリを比べて」「AとBのセトリの違いは？」「（前の答えの公演のあとで）9周年のDAY2と比べて」
// 両方で歌った曲・片方だけの曲・曲数を、曲順の記録から数える。公演が1つに決まらない（同じライブに2日ある・日の指定が無い）ときは、どの日かを聞き返す。
// 「同じ曲から始まった？」「違う、2日目のほう」のような1点の質問・言い直しは比べない（比べることをはっきり言ったときだけ）
const COMPARE_WORDS = /比べ|比較|くらべ|違い|ちがい|差分|共通点|共通の曲|どう違う|何が違う|なにが違う/;
export function readSetlistCompare(rawText, { afterSetlist = false } = {}) {
  const text = n(rawText);
  if (!COMPARE_WORDS.test(text)) return false;
  // 前の答えが公演のセトリなら「9周年のDAY2と比べて」だけでよい
  if (!afterSetlist && !/セトリ|セットリスト|曲順|歌った曲|やった曲|披露した曲|曲目|公演|ライブ|コンサート/.test(text)) return false;
  return true;
}
// 1つの公演を決める。戻り値：{ perf } ／ { group }（日が決まらない）／ null
function pickOnePerformance(rawText, memberIds) {
  const resolved = resolvePerformances(rawText, { memberIds });
  if (!resolved?.perfs.length) return null;
  if (resolved.perfs.length === 1) return { perf: resolved.perfs[0] };
  const keys = new Set(resolved.perfs.map((perf) => perf.liveId ?? `${perf.title}|${perf.venue}`));
  if (keys.size === 1 && resolved.perfs.length <= 4) return { group: resolved.perfs };
  return null;
}
function compareCandidates(group, otherLabel) {
  return group.map((perf) => ({ label: perfLabel(perf), sublabel: formatDate(perf.date), question: `${perfLabel(perf)}と${otherLabel}のセトリを比べて` }));
}
export function answerSetlistCompare(rawText, { memberIds = [], conversationPerfId = null } = {}) {
  if (!readSetlistCompare(rawText, { afterSetlist: Boolean(conversationPerfId) })) return null;
  const text = n(rawText).replace(/(の)?(セトリ|セットリスト|曲順|曲目)(を|の|と|は|で)?/g, "の").replace(/の+/g, "の");
  let pair = null;
  // 「AとBの」：「と」で2つに分け、両方が公演を指すところを探す（会場や名前の中の「と」で分けないように、全部の「と」を試す）
  const positions = [...text.matchAll(/と(?!も)|、|vs|VS/g)].map((m) => [m.index, m[0].length]);
  for (const [at, len] of positions) {
    const left = text.slice(0, at);
    const right = text.slice(at + len);
    const a = pickOnePerformance(left, memberIds);
    let b = a ? pickOnePerformance(right, memberIds) : null;
    // 「8周年のDAY1とDAY2」：右が日だけなら、左の公演の別の日
    if (a && !b && readDay(right)) b = pickOnePerformance(`${left.replace(/DAY\s*[12]|[12一二]日目|初日|[12一二]部|昼(の部|公演)?|夜(の部|公演)?|最終日/gi, " ")} ${right}`, memberIds);
    if (a && b) {
      pair = [a, b, left, right];
      break;
    }
  }
  // 前の答えの公演と比べる（「9周年のDAY2と比べて」）
  if (!pair && conversationPerfId) {
    const prev = SETLIST_PERFORMANCES.find((perf) => perf.id === conversationPerfId);
    let other = pickOnePerformance(text, memberIds);
    // 「DAY2と比べて」「2日目と比べると？」：前の答えの公演と同じライブの、別の日
    const day = readDay(text);
    if (prev && !other && day) {
      const group = SETLIST_PERFORMANCES.filter((perf) => perf.completeness === "full" && (prev.liveId ? perf.liveId === prev.liveId : perf.title === prev.title));
      const hit = group.filter((perf) => perf.id !== prev.id && dayKindOf(perf, group) === (day === "last" ? "second" : day));
      if (hit.length === 1) other = { perf: hit[0] };
    }
    if (prev && other) pair = [{ perf: prev }, other, perfLabel(prev), text];
  }
  if (!pair) return null;
  const [a, b] = pair;
  // 同じライブの2日を、日の指定なしで比べる（「9周年のセトリの違い」）：その2日を比べる
  if (a.group && b.group && a.group[0].id === b.group[0].id) return null;
  if (a.group || b.group) {
    const which = a.group ? a : b;
    const other = a.group ? b : a;
    if (other.group) return null;
    return {
      status: "candidates",
      intent: "setlistCompare",
      text: `「${which.group[0].title}」は${which.group.length}つの公演（日・部）があります。どの公演と比べますか？`,
      details: [],
      candidates: compareCandidates(which.group, perfLabel(other.perf)),
      evidence: [EVIDENCE],
      links: [],
      handled: ["setlistCompare"],
    };
  }
  const pa = a.perf;
  const pb = b.perf;
  if (pa.id === pb.id) return null;
  const rowsA = setlistRows(pa);
  const rowsB = setlistRows(pb);
  const keysA = new Set(rowsA.map(songKey));
  const keysB = new Set(rowsB.map(songKey));
  const uniq = (rows) => rows.filter((row, i) => rows.findIndex((other) => songKey(other) === songKey(row)) === i);
  const both = uniq(rowsA.filter((row) => keysB.has(songKey(row))));
  const onlyA = uniq(rowsA.filter((row) => !keysB.has(songKey(row))));
  const onlyB = uniq(rowsB.filter((row) => !keysA.has(songKey(row))));
  // 同じライブの2日なら、ライブの名前は1回だけにして日（DAY1・DAY2）で呼ぶ（長い名前をくり返さない）
  const sameShow = pa.title === pb.title && pa.dayLabel && pb.dayLabel;
  const shortA = sameShow ? pa.dayLabel : perfLabel(pa);
  const shortB = sameShow ? pb.dayLabel : perfLabel(pb);
  const labelA = `${shortA}（${formatDate(pa.date)}）`;
  const labelB = `${shortB}（${formatDate(pb.date)}）`;
  const firstA = rowsA[0]?.title;
  const firstB = rowsB[0]?.title;
  const lines = [
    `曲数：${labelA} ${rowsA.length}曲・${labelB} ${rowsB.length}曲（Overture は数えていません）`,
    `両方で歌った曲（${both.length}曲）：${both.length ? listText(both) : "なし"}`,
    `${shortA}だけ（${onlyA.length}曲）：${onlyA.length ? listText(onlyA) : "なし"}`,
    `${shortB}だけ（${onlyB.length}曲）：${onlyB.length ? listText(onlyB) : "なし"}`,
  ];
  // 同じ曲を2回歌った公演は、曲数と「だけの曲」の数が合わないので、そう書く
  if (uniq(rowsA).length !== rowsA.length || uniq(rowsB).length !== rowsB.length) lines.push("同じ曲を2回歌ったものは、両方・片方の数では1曲と数えています。");
  if (firstA && firstB) lines.push(firstA === firstB ? `1曲目はどちらも「${firstA}」です。` : `1曲目：${shortA}は「${firstA}」、${shortB}は「${firstB}」。`);
  return {
    status: "answer",
    intent: "setlistCompare",
    text: `${sameShow ? `${pa.title}の` : ""}${labelA}と${labelB}のセットリストを比べると、両方で歌った曲は${both.length}曲、${shortA}だけの曲は${onlyA.length}曲、${shortB}だけの曲は${onlyB.length}曲です。`,
    details: lines,
    resultSet: both.length ? makeResultSet("song", "両方の公演で歌われた曲", songItems(both.map((row) => SONG_BY_ID.get(row.songId)).filter(Boolean)), "given") : null,
    subjectPerfId: pb.id,
    evidence: [EVIDENCE],
    links: [setlistLink(pa), setlistLink(pb)],
    handled: ["setlistRelation", "setlistCompare"],
  };
}

// ---- 6. 片方の公演・日だけの曲（2026-12-08 v444）----
// 「7周年の2日目には歌われて1日目には無かった曲」「Kアリーナの7周年、初日はやったのに2日目ではやらなかった曲」
// 「ロッキン2026ではやったけどSTARフェスではやらなかった曲」：打ち消しの言葉が付いた側を除く
const ONLY_NEG_AFTER = /^[^、。,]{0,10}?(無かった|なかった|ない|やらなかった|歌わなかった|歌われなかった|入ってなかった|入っていなかった|入ってない|披露されなかった|しなかった)/;
const ONLY_DAY_WORD = /DAY\s*[12]|[12一二]日目|初日|[12一二]部|最終日/gi;
function dayKindOfWord(word) {
  return /DAY\s*1|1日目|一日目|初日|1部|一部/i.test(word) ? "first" : "second";
}
export function answerSetlistOnly(rawText, { memberIds = [], conversationPerfId = null } = {}) {
  const text = n(rawText);
  if (!/曲/.test(text) || !ONLY_NEG_AFTER.source || !/(無かった|なかった|ない|やらなかった|歌わなかった|歌われなかった|入ってなかった|入っていなかった|入ってない|披露されなかった)/.test(text)) return null;
  let keep = null;
  let drop = null;
  // 同じライブの2つの日
  const days = [...text.matchAll(ONLY_DAY_WORD)].map((m) => ({ kind: dayKindOfWord(m[0]), at: m.index, word: m[0], negative: ONLY_NEG_AFTER.test(text.slice(m.index + m[0].length)) }));
  if (days.length === 2 && days[0].kind !== days[1].kind && days.filter((day) => day.negative).length === 1) {
    const resolved = resolvePerformances(text.replace(ONLY_DAY_WORD, " "), { memberIds });
    if (!resolved) return null;
    const groups = new Map();
    resolved.all.forEach((perf) => groups.set(perf.liveId ?? perf.title, [...(groups.get(perf.liveId ?? perf.title) ?? []), perf]));
    if (groups.size !== 1) return null;
    const group = [...groups.values()][0];
    const pos = days.find((day) => !day.negative);
    keep = group.find((perf) => dayKindOf(perf, group) === pos.kind) ?? null;
    drop = group.find((perf) => dayKindOf(perf, group) !== pos.kind) ?? null;
  } else if (!days.length && conversationPerfId && /(その|この|あの)(日|公演|ステージ)/.test(text) && /もう(1|一|ひと)(日|公演)|もう片方|もう一方|ほかの日|他の日|別の日|反対の日/.test(text)) {
    // 【v445】「その日だけで歌われて、もう1日では歌われなかった曲は？」：前の答えの公演と、同じライブのもう1つの公演
    const prev = SETLIST_PERFORMANCES.find((perf) => perf.id === conversationPerfId);
    const group = prev ? SETLIST_PERFORMANCES.filter((perf) => perf.completeness === "full" && (prev.liveId ? perf.liveId === prev.liveId : perf.title === prev.title)) : [];
    if (group.length !== 2 || !group.includes(prev)) return null;
    keep = prev;
    drop = group.find((perf) => perf !== prev);
  } else if (!days.length) {
    // 2つの公演（「AではやったけどBではやらなかった」）
    const m = /^(.+?)(では|で)(やった|歌った|歌われた|披露した|披露された|あった|入っていた|入ってた)(けど|のに|が|、)+(.+)$/.exec(text);
    if (!m) return null;
    const a = resolvePerformances(m[1], { memberIds });
    const b = resolvePerformances(m[5], { memberIds });
    if (a?.perfs.length !== 1 || b?.perfs.length !== 1 || !ONLY_NEG_AFTER.test(m[5].replace(/^.*?(では|で)/, ""))) return null;
    [keep, drop] = [a.perfs[0], b.perfs[0]];
  }
  if (!keep || !drop || keep.id === drop.id) return null;
  const keysDrop = new Set(setlistRows(drop).map(songKey));
  const rows = setlistRows(keep).filter((row, i, all) => !keysDrop.has(songKey(row)) && all.findIndex((other) => songKey(other) === songKey(row)) === i);
  const labelKeep = `${perfLabel(keep)}（${formatDate(keep.date)}）`;
  const labelDrop = `${perfLabel(drop)}（${formatDate(drop.date)}）`;
  return {
    status: "answer",
    intent: "setlistDayOnly",
    subjectPerfId: keep.id,
    text: rows.length ? `${labelKeep}で歌って、${labelDrop}では歌わなかった曲は、${rows.length}曲です：${listText(rows)}。` : `${labelKeep}で歌った曲は、${labelDrop}でも全部歌われています。`,
    details: [],
    resultSet: rows.length ? makeResultSet("song", `${perfLabel(keep)}だけの曲`, songItems(rows.map((row) => SONG_BY_ID.get(row.songId)).filter(Boolean)), "given") : null,
    evidence: [EVIDENCE],
    links: [setlistLink(keep), setlistLink(drop)],
    handled: ["setlistRelation", "negation"],
  };
}

// ---- 7. 何日もあるライブの「セトリ全部」を、日を言わずに聞いたとき：どの日かを聞き返す（2026-12-08 v444）----
// 今までは1日目を黙って答えていた。日・部ごとに曲順が違うので、どの日かを選んでもらう（押すとその日のセトリ）
export function clarifySetlistDay(rawText, { memberIds = [] } = {}) {
  const text = n(rawText);
  if (readDay(text) || DAY_FIRST.test(text) || DAY_SECOND.test(text) || COMPARE_WORDS.test(text) || /\d{1,2}月\d{1,2}日|両日|2日間|二日間|どっちも|どちらも|両方/.test(text)) return null;
  // 1曲だけを聞く質問（「アンコール1曲目は？」「最後の曲は？」）は聞き返さない（どの日も同じことが多い・今までどおり）
  if (/\d+曲目|[一二三四五六七八九十]曲目|何曲目|最初|最後|ラスト|1発目|一発目|締め|トップ/.test(text)) return null;
  const resolved = resolvePerformances(text, { memberIds });
  if (!resolved || resolved.perfs.length < 2 || resolved.perfs.length > 4) return null;
  const keys = new Set(resolved.perfs.map((perf) => perf.liveId ?? perf.title));
  if (keys.size !== 1) return null;
  const head = /アンコール/.test(text) ? "のアンコール" : "のセトリ";
  return {
    status: "candidates",
    intent: "setlistDayClarify",
    text: `「${resolved.perfs[0].title}」は${resolved.perfs.length}つの公演（日・部）があり、曲順はそれぞれ登録されています。どの公演ですか？`,
    details: [],
    candidates: resolved.perfs.map((perf) => ({ label: perf.dayLabel ? `${perf.dayLabel}（${formatDate(perf.date)}）` : formatDate(perf.date), sublabel: perf.venue ?? "", question: `${perf.title}の${perf.dayLabel ?? formatDate(perf.date)}${head}は？` })),
    evidence: [EVIDENCE],
    links: [],
    handled: ["setlistDayClarify"],
  };
}
