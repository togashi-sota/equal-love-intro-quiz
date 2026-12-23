// 【R25】質問AI：記録の索引（2026-12-05 新設）。DOM に触れない。
// 個人活動・グループの活動・CM／企業コラボ・声優の出演・舞台・ライブ・ライブの映像商品を、同じ形（名前の言葉・人・日付・状態）に並べ、
// 質問の言葉から「どの記録の話か」を決める部品。状態の質問（qaStatus.js）・記録で人を集める集合（qaMemberSets.js）が使う。
// 【決まり】名前の言葉（題名・ブランド名・会場名の一部）が質問にそのまま入っている記録だけを選ぶ（似ているだけではつながない）。
//   一般的な言葉（キャンペーン・キャラクター・番組・CM など）だけが合ったときは選ばない。
import { MEMBERS } from "./data/members.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { COMMERCIALS } from "./data/commercials.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { LIVE_VIDEO_PRODUCTS } from "./data/setlists.js";
import { normalizeTerm } from "./qaText.js";

const MEMBER_IDS = new Set(MEMBERS.map((member) => member.id));

// 題名を言葉に分ける区切り
const SPLIT = /[\s「」『』（）()［］\[\]・、。！!？?：:／/〜～\-＝=♡×"“”【】＆&,，.．|｜]+/;
// 一般的な言葉（これだけでは記録を決めない）。正規化した形で比べる
const GENERIC_WORDS = [
  "キャンペーン", "キャンペーンキャラクター", "キャラクター", "イメージキャラクター", "アンバサダー", "テレビCM", "WebCM", "CM", "篇", "ほか", "公式", "情報", "発表",
  "メンバー", "出演", "番組", "ラジオ", "レギュラー", "開発", "担当", "就任", "新", "初", "コラボ", "企画", "LOVE", "イコラブ", "ノイミー", "ニアジョイ", "シングル", "アルバム",
  "ライブ", "コンサート", "公演", "ツアー", "PREMIUM", "CONCERT", "TOUR", "ANNIVERSARY", "FINAL", "in", "the", "of", "and", "Webモデル", "モデル", "プレゼンター", "マンスリー",
  "エンタメ", "パーソナリティ", "MC", "TVアニメ", "アニメ", "ゲーム", "舞台", "ミュージカル", "朗読劇", "映画", "ドラマ", "YouTube", "チャンネル", "毎週", "放送", "配信",
  "商品", "共同開発", "開発局", "スペシャル", "シリーズ", "メニュー", "レディース", "フレッシャーズ", "コレクション", "collection", "日本", "東京", "大阪", "全国",
  "テレビ", "てれび", "ドーム", "アリーナ", "スタジアム", "ホール", "会場", "グループ", "冠", "連載", "写真集", "大使", "観光大使",
].map((word) => normalizeTerm(word));
const GENERIC = new Set(GENERIC_WORDS);
export const isGeneric = (normalized) => !normalized || GENERIC.has(normalized) || GENERIC_WORDS.some((word) => word.length >= normalized.length && word.includes(normalized));
const hasKanji = (text) => /[一-龠々]/.test(text);

// メンバーの名前は記録を決める言葉にしない（人は memberIds で比べる）。「諸橋沙夏の『スナック沙夏』」→「スナック沙夏」
const MEMBER_NAME_PATTERN = new RegExp(`(${MEMBERS.map((member) => member.name.normalize("NFKC")).join("|")})(の|が|と)?`, "g");
function tokensOf(...texts) {
  const out = new Set();
  texts.filter(Boolean).forEach((text) => {
    String(text).normalize("NFKC").replace(MEMBER_NAME_PATTERN, " ").split(SPLIT).forEach((piece) => {
      const token = normalizeTerm(piece.replace(/^(＝|=)?LOVE(の)?/i, ""));
      if (!token || isGeneric(token)) return;
      if (token.length >= 3 || (token.length >= 2 && hasKanji(token))) out.add(token);
    });
  });
  return [...out];
}

// ---- 索引（最初に使うときに1回だけ作る） ----
let RECORDS = null;
const activityMembers = (activity) => [activity.memberId, ...(activity.relatedMemberIds ?? [])].filter((id) => MEMBER_IDS.has(id));
function buildRecords() {
  const list = [];
  MEMBER_ACTIVITIES.forEach((activity) => list.push({ type: "activity", id: activity.id, raw: activity, title: activity.title, file: "js/data/memberActivities.js", memberIds: activityMembers(activity), startDate: activity.startDate ?? null, endDate: activity.endDate ?? null, status: activity.status ?? null, kind: activity.type ?? null, text: `${activity.title} ${activity.description ?? ""}`, tokens: tokensOf(activity.title) }));
  GROUP_ACTIVITIES.forEach((activity) => list.push({ type: "groupActivity", id: activity.id, raw: activity, title: activity.title, file: "js/data/groupActivities.js", memberIds: null, startDate: activity.startDate ?? null, endDate: activity.endDate ?? null, status: activity.status ?? null, kind: activity.type ?? null, text: `${activity.title} ${activity.description ?? ""}`, tokens: tokensOf(activity.title) }));
  COMMERCIALS.forEach((cm) => list.push({ type: "commercial", id: cm.id, raw: cm, title: `${cm.brand} ${cm.title}`, file: "js/data/commercials.js", memberIds: cm.isGroup ? null : (cm.memberIds ?? []).filter((id) => MEMBER_IDS.has(id)), startDate: cm.date ?? null, endDate: cm.endDate ?? null, status: cm.currentRole ? "current" : cm.endDate ? "ended" : null, kind: cm.kind ?? null, text: `${cm.brand} ${cm.title} ${cm.kind ?? ""} ${cm.description ?? ""} ${cm.coStars ?? ""}`, tokens: tokensOf(cm.brand, cm.title) }));
  VOICE_APPEARANCES.forEach((work) => list.push({ type: "voice", id: work.id, raw: work, title: work.title, file: "js/data/memberStageVoice.js", memberIds: (work.casts ?? []).map((cast) => cast.memberId).filter((id) => MEMBER_IDS.has(id)), startDate: work.sortKey ?? null, endDate: null, status: /予定/.test(work.yearLabel ?? "") ? "upcoming" : null, kind: work.category ?? null, yearLabel: work.yearLabel ?? null, text: `${work.title} ${work.category ?? ""} ${(work.casts ?? []).map((cast) => cast.role ?? "").join(" ")}`, tokens: tokensOf(work.title) }));
  STAGE_PRODUCTIONS.forEach((work) => list.push({ type: "stage", id: work.id, raw: work, title: work.title, file: "js/data/memberStageVoice.js", memberIds: (work.casts ?? []).map((cast) => cast.memberId).filter((id) => MEMBER_IDS.has(id)), startDate: work.sortKey ?? null, endDate: null, status: /予定/.test(work.yearLabel ?? "") ? "upcoming" : null, kind: work.category ?? null, yearLabel: work.yearLabel ?? null, text: `${work.title} ${work.category ?? ""} ${work.period ?? ""} ${work.description ?? ""}`, tokens: tokensOf(work.title) }));
  return list;
}
export function qaRecords() {
  if (!RECORDS) RECORDS = buildRecords();
  return RECORDS;
}

// 言葉が質問に入っているか（入っている長さ）。①言葉がそのまま ②言葉の一部（4文字以上・一般的な言葉ではない）③言葉の頭（3文字以上）で質問の言葉が切れる
const BOUNDARY = /^(の|と|が|は|を|に|で|も|って|や|か|、|,|\s|$)/;
export function matchLength(token, question) {
  if (question.includes(token)) return token.length;
  let best = 0;
  for (let size = Math.min(token.length - 1, 12); size >= 4 && !best; size -= 1) {
    for (let start = 0; start + size <= token.length; start += 1) {
      const piece = token.slice(start, start + size);
      if (!isGeneric(piece) && question.includes(piece)) {
        best = size;
        break;
      }
    }
  }
  if (best) return best;
  for (let size = Math.min(token.length - 1, 6); size >= 3; size -= 1) {
    const head = token.slice(0, size);
    if (isGeneric(head)) continue;
    let index = question.indexOf(head);
    while (index >= 0) {
      if (BOUNDARY.test(question.slice(index + size))) return size;
      index = question.indexOf(head, index + 1);
    }
  }
  return 0;
}

// 質問に当たる記録。types：種類を絞る。memberIds：質問に出た人（その人の記録を優先）。戻り値：点の高い順（同じ点はまとめて）
// minCoverage：記録の名前の言葉のうち、質問に入っている割合の下限（1つの言葉で。0.6 なら名前の言葉の6割以上が質問にある記録だけ）
export function findRecordsInText(rawText, { types = null, memberIds = [], minScore = 3, minCoverage = 0 } = {}) {
  const question = normalizeTerm(String(rawText ?? ""));
  if (!question) return [];
  const scored = [];
  qaRecords().forEach((record) => {
    if (types && !types.includes(record.type)) return;
    let score = 0;
    let coverage = 0;
    const matched = [];
    record.tokens.forEach((token) => {
      const length = matchLength(token, question);
      if (length >= 3 || (length >= 2 && hasKanji(token) && token.length === length)) {
        score += length;
        coverage = Math.max(coverage, length / token.length);
        matched.push(token);
      }
    });
    if (!score || coverage < minCoverage) return;
    // 質問に出た人がいる記録は、その人の記録を優先（人の記録でない・人が違う記録は点を下げる）
    if (memberIds.length && record.memberIds) {
      if (memberIds.some((id) => record.memberIds.includes(id))) score += 2;
      else score -= 3;
    }
    if (score >= minScore) scored.push({ record, score, matched });
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}
// 一番点の高い記録（同じ点の記録が別の名前なら決めない）
export function bestRecords(rawText, options = {}) {
  const hits = findRecordsInText(rawText, options);
  if (!hits.length) return [];
  const top = hits[0].score;
  return hits.filter((hit) => hit.score === top).map((hit) => hit.record);
}

// ---- ライブ（LIVE_EVENTS）を質問の特徴で選ぶ ----
// 会場の言い方（質問の言葉 → 会場の名前・ライブの名前の手がかり）
const VENUE_ALIASES = [
  [/東京ドーム(?!シティ)|TOKYO DOME(?! CITY)/i, /東京ドーム|TOKYO DOME/i],
  [/名古屋|ナゴヤ|バンテリン/i, /ナゴヤ|NAGOYA/i],
  [/国立競技場|国立(?!代々木|大ホール)|MUFG|ビヨンドキュン|Beyond\s*["“]?\s*KYUN|ビヨキュン/i, /国立競技場|MUFG|Beyond/i],
  // 【v460 qa9】「スタジアム」「スタジアムライブ」だけの言い方は、＝LOVE STADIUM LIVE（国立競技場）。前に会場の名前が付く「横浜スタジアム」「マツダスタジアム」などは別（横浜スタジアムは下の行）
  [/(^|[^一-龠々ァ-ヶーA-Za-z0-9])スタジアム(?!.*(横浜|ハマスタ))|STADIUM\s*LIVE/i, /STADIUM LIVE/i],
  [/代々木/, /代々木/],
  [/武道館/, /武道館/],
  [/横浜スタジアム|ハマスタ|横スタ/, /横浜スタジアム/],
  [/横浜アリーナ|横アリ/, /横浜アリーナ/],
  [/Kアリーナ|Kアリ/i, /Kアリーナ/i],
  [/さいたまスーパーアリーナ|SSA|たまアリ/i, /さいたまスーパーアリーナ/],
  [/有明/, /有明/],
  [/IGアリーナ|IG ARENA/i, /IGアリーナ/i],
  [/TOYOTA ARENA|トヨタアリーナ/i, /TOYOTA ARENA/i],
  [/パシフィコ/, /パシフィコ/],
  [/中野サンプラザ/, /中野サンプラザ/],
];
const NAME_ALIASES = [
  [/Today is your Trigger/i, /Today is your Trigger/i],
  [/全部、?内緒。?(の)?(全国)?ツアー/, /全部、内緒/],
  [/Timeless Tales|タイムレステイルズ/i, /Timeless Tales/i],
  [/Tell me what/i, /Tell me what/i],
  [/You all are|My ideal|WINTER TOUR|ウィンターツアー|冬ツアー/i, /You all are/i],
  [/初めまして、?＝?LOVEです|1stコンサート|ファーストコンサート/i, /初めまして|1stコンサート/],
  [/どう考えても/, /どう考えても/],
  [/初ステージ|TIF\s*2017/i, /初ステージ/],
];
const liveText = (event) => `${event.title} ${(event.venues ?? []).map((venue) => venue.name).join(" ")}`;
function anniversaryOf(event) {
  const m = /(\d+)(st|nd|rd|th) ANNIVERSARY/i.exec(event.title) ?? /デビュー(\d+)周年/.exec(event.title);
  return m ? Number(m[1]) : null;
}
// 戻り値：{ events, features }（特徴が無い・どれにも合わないときは null）
export function resolveLiveEvents(rawText, { memberIds = [] } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  const features = [];
  VENUE_ALIASES.forEach(([q, p]) => q.test(text) && features.push({ kind: "venue", test: (event) => p.test(liveText(event)) }));
  NAME_ALIASES.forEach(([q, p]) => q.test(text) && features.push({ kind: "name", test: (event) => p.test(event.title) }));
  const anniv = /(\d{1,2})周年|(\d{1,2})(st|nd|rd|th)\s*(ANNIVERSARY|アニバーサリー)/i.exec(text);
  if (anniv && !/デビュー\d{1,2}周年の(日|記念日)/.test(text)) {
    const k = Number(anniv[1] ?? anniv[2]);
    features.push({ kind: "anniversary", test: (event) => anniversaryOf(event) === k });
  }
  if (/卒業(コンサート|公演|ライブ)|卒コン/.test(text)) {
    const names = memberIds.map((id) => MEMBERS.find((member) => member.id === id)?.name).filter(Boolean);
    features.push({ kind: "graduation", test: (event) => event.isGraduation === true && (!names.length || names.some((name) => event.title.includes(name))) });
  }
  if (/ツアーファイナル|TOUR FINAL|ファイナル/i.test(text) && features.length) features.push({ kind: "final", test: (event) => /FINAL|ファイナル/i.test(liveText(event)) });
  // 番号の無い「周年（記念）コンサート」「アニバーサリー」・「全国ツアー」「アリーナツアー」・「追加公演」（年など、ほかの特徴と組み合わせたときだけ）
  if (!anniv && /周年(記念)?(の)?(コンサート|ライブ|公演)|アニバーサリー|ANNIVERSARY/i.test(text)) features.push({ kind: "anniversaryAny", weak: true, test: (event) => event.isAnniversary === true || anniversaryOf(event) !== null });
  if (/全国ツアー/.test(text)) features.push({ kind: "tourName", weak: true, test: (event) => /全国ツアー/.test(event.title) });
  if (/アリーナツアー|ARENA TOUR/i.test(text)) features.push({ kind: "tourName", weak: true, test: (event) => /アリーナツアー|ARENA TOUR/i.test(event.title) });
  if (/追加公演/.test(text)) features.push({ kind: "extra", weak: true, test: (event) => /追加公演/.test(liveText(event)) });
  if (/横浜|ヨコハマ/.test(text) && !features.some((feature) => feature.kind === "venue")) features.push({ kind: "venue", test: (event) => /横浜|ヨコハマ/.test(liveText(event)) });
  const year = /(20[12]\d)年/.exec(text)?.[1];
  if (year && features.length) features.push({ kind: "year", test: (event) => String(event.startDate ?? "").startsWith(year) || String(event.endDate ?? "").startsWith(year) });
  // 弱い特徴（番号の無い周年・ツアーの種類・追加公演）だけでは選ばない（年などと一緒のときだけ）
  if (!features.length || features.every((feature) => feature.weak)) return null;
  const events = LIVE_EVENTS.filter((event) => features.every((feature) => feature.test(event)));
  return events.length ? { events, features } : null;
}

// ライブの映像商品（題名が同じ・ほぼ同じもの）
const videoKey = (title) => normalizeTerm(String(title ?? "").replace(/（[^）]*）$/, "").replace(/[＝=]?\s*LOVE/gi, ""));
export function videoOfLive(event) {
  if (!event) return null;
  const key = videoKey(event.title);
  return LIVE_VIDEO_PRODUCTS.find((video) => videoKey(video.title) === key) ?? LIVE_VIDEO_PRODUCTS.find((video) => key.length >= 8 && (videoKey(video.title).includes(key) || key.includes(videoKey(video.title)))) ?? null;
}

// 【R25】ライブの会場・日にちを聞く質問（「2022年の周年記念コンサートの会場はどこ？」「2023年の全国ツアーで、追加公演をやった会場は？」）：
// ライブの特徴（年・周年・ツアーの種類・追加公演・会場の言い方）で、ライブの記録が1つに決まるときだけ答える
const WEEKDAY = ["日", "月", "火", "水", "木", "金", "土"];
const dayText = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${y}年${m}月${d}日（${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）`;
};
export function answerLiveFact(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  const asksVenue = /会場|どこで(やった|やる|開催|した)|どこ(だった|でやった)/.test(text);
  const asksDate = /いつ(やった|やる|開催|だった|でした)?[？?]?$|日にち|何月何日/.test(text);
  if (!asksVenue && !asksDate) return null;
  // ライブのほかのこと（曲・セトリ・センター・メンバー・チケット・映像・数える日・発表・前後のライブ）を聞いていれば使わない
  if (/曲|セトリ|セットリスト|センター|メンバー|誰|チケット|映像|Blu-?ray|DVD|グッズ|ゲスト|何人|動員|開演|開場|何時|あと|まで|何日間|何日目|経っ|たった|発表|前に|次|曜日|迎え|その前|そのあと/i.test(text)) return null;
  const found = resolveLiveEvents(text);
  if (!found || found.events.length !== 1 || !found.features.some((feature) => feature.kind === "year" || feature.kind === "anniversary" || feature.kind === "name" || feature.kind === "venue")) return null;
  const event = found.events[0];
  const venues = (event.venues ?? []).map((venue) => venue.name).filter(Boolean);
  if (asksVenue && !venues.length) return null;
  const when = event.endDate && event.endDate !== event.startDate ? `${dayText(event.startDate)}〜${dayText(event.endDate)}` : dayText(event.startDate);
  const body = asksVenue ? `「${event.title}」の会場は、${venues.join("・")}です（${when}）。` : `「${event.title}」は、${when}です（${venues.join("・")}）。`;
  return { status: "answer", intent: "liveFact", text: body, liveEventId: event.id, liveEventTitle: event.title, evidence: [{ label: "ライブの記録", checkedAt: null, urls: [] }], sourceRecords: [{ file: "js/data/liveHistory.js", key: event.id }], handled: ["liveFact"] };
}
