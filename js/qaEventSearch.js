// 質問AI：予定の「名前」で探す（2026-12-02新設・本人の依頼 R13「東京ドームいつ？」）。
// 「東京ドームいつ？」「紅白いつ？」「さいたまスーパーアリーナの公演」のように、会場・番組の名前と「いつ」だけの短い質問に、
// ＝LOVEカレンダー（公式 SCHEDULE）から答える。DOM に触れない。js/qaEngine.js が detectEventQuery → answerEventQuery の順に呼ぶ。
//
// 【しくみ】
//  1. 質問を、質問AIと同じ形にそろえる（カタカナ→ひらがな・全角半角・記号を消す。js/qaText.js）
//  2. 会場・番組の読み方・英語表記の小さな辞書（下の EVENT_ALIASES）に当たれば、それを探す名前にする
//  3. 当たらなければ、「いつ」「の」「公演」「教えて」などの聞き方の言葉で区切り、残った一番長いかたまりを名前にする
//     （「いつ」などの聞き方の言葉があるときだけ。似ているだけの別の名前にはつなげない＝部分一致だけ）
//  4. カレンダーの予定のタイトル（同じ形にそろえたもの）に、その名前が入っている予定を探す
//  5. 先の予定があれば先の予定、無ければ過去の予定を「これまでの」と分かるように答える。年・月の指定があればその期間だけ
// 【答えないもの】曲・メンバー・作品の名前が入った質問（それぞれの答え方に任せる）、≠ME・≒JOY だけの予定
import { CALENDAR_STATE, getCalendarSnapshot } from "./calendarData.js";
import { describeTime, formatDateJa, resolveDateRange } from "./calendarModel.js";
import { EVENT_STATUS } from "./calendarCore.js";
import { normalizeQuestion, normalizeTerm } from "./qaText.js";

const OFFICIAL_SCHEDULE_URL = "https://equal-love.jp/schedule/";
const MAX_LINES = 6;

// 会場・番組の読み方・英語表記（質問の書き方 → タイトルの中の書き方）。漢字の名前そのものは、辞書が無くても 3. で探せる
export const EVENT_ALIASES = [
  { label: "東京ドーム", ask: ["東京ドーム", "とうきょうドーム", "とうきょうどーむ", "TOKYO DOME", "東京DOME"], match: ["東京ドーム", "TOKYO DOME"], notFollowedBy: ["シティ"] },
  { label: "名古屋のドーム（バンテリンドーム ナゴヤ）", ask: ["名古屋ドーム", "名古屋のドーム", "なごやドーム", "ナゴヤドーム", "バンテリンドーム", "NAGOYA DOME", "DOME LIVE in NAGOYA"], match: ["バンテリンドーム", "ナゴヤドーム", "in NAGOYA"] },
  { label: "国立競技場", ask: ["国立競技場", "国立", "こくりつ"], match: ["国立競技場", "国立"] },
  { label: "日本武道館", ask: ["日本武道館", "武道館", "ぶどうかん"], match: ["武道館"] },
  { label: "さいたまスーパーアリーナ", ask: ["さいたまスーパーアリーナ", "SSA", "たまアリ"], match: ["さいたまスーパーアリーナ"] },
  { label: "横浜アリーナ", ask: ["横浜アリーナ", "横アリ", "よこはまアリーナ"], match: ["横浜アリーナ"] },
  { label: "大阪城ホール", ask: ["大阪城ホール", "城ホール", "おおさかじょうホール"], match: ["大阪城ホール"] },
  { label: "NHK紅白歌合戦", ask: ["紅白歌合戦", "紅白", "こうはく"], match: ["紅白"] },
  { label: "FNS歌謡祭", ask: ["FNS歌謡祭", "FNS", "ふぁんす"], match: ["FNS"] },
];

// 聞き方の言葉（これがあるときだけ、辞書に無い名前でも探す）
const WHEN_CUE = /いつ|何日|なんにち|日程|日にち|何曜日|なんようび|開催|予定|スケジュール|公演|ライブ|らいぶ|コンサート|ツアー|イベント|出る|出演|行く/;
// 区切りにする言葉（長いものから）。この言葉で区切った残りから、一番長いかたまりを名前にする
const SEPARATORS = normalizeList([
  "いつやるの", "いつやる", "いつある", "いつですか", "いつ", "何日ある", "何日", "なんにち", "何曜日", "なんようび", "日程", "日にち", "開催日", "開催", "予定", "スケジュール",
  "教えてください", "教えて", "知りたい", "ですか", "でしょうか", "ますか", "あります", "ある", "やるの", "やる", "って", "ってる",
  "公演", "ライブ", "コンサート", "ツアー", "イベント", "出演", "出る", "行く日", "行く", "会場",
  // 種類の言葉は名前にしない（「今月のテレビ出演は？」の「テレビ」を予定の名前と取り違えない）
  "テレビ", "ラジオ", "番組", "雑誌", "リリース", "発売", "誕生日", "記念日", "握手会", "お話し会", "メディア", "みんな", "メンバー", "グループ",
  "次の", "次回", "今後の", "今後", "これから", "最近", "一番近い", "直近",
  "何", "なに", "誰", "デビュー", "結成",
]);
// かたまりの前後の端の助詞
const PARTICLE_EDGES = /^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g;
const DATE_PATTERN = /(\d{4})年|(\d{1,2})月(\d{1,2})日|(\d{1,2})月|今年|来年|去年|昨年|今月|来月|先月|今週|来週|先週|今日|明日|昨日|本日/g;

function normalizeList(list) {
  return [...new Set(list.map((text) => normalizeTerm(text)).filter(Boolean))].sort((a, b) => b.length - a.length);
}

const ALIASES = EVENT_ALIASES.map((alias) => ({
  ...alias,
  askNorm: normalizeList(alias.ask),
  matchNorm: normalizeList(alias.match),
  notFollowedNorm: normalizeList(alias.notFollowedBy ?? []),
}));

// 予定のタイトルを、質問と同じ形にそろえる（グループ名は消さない。同じ配列なら作り直さない）
const titleCache = new WeakMap();
function normalizedTitlesOf(events) {
  if (titleCache.has(events)) return titleCache.get(events);
  const map = new Map(events.map((event) => [event, normalizeTerm(event.title)]));
  titleCache.set(events, map);
  return map;
}

function containsWord(title, word, notFollowedBy = []) {
  let index = title.indexOf(word);
  while (index !== -1) {
    const after = title.slice(index + word.length);
    if (!notFollowedBy.some((tail) => after.startsWith(tail))) return true;
    index = title.indexOf(word, index + 1);
  }
  return false;
}

// 辞書に無い名前：聞き方の言葉・日付・助詞で区切って、一番長いかたまり
export function residualTarget(normalized) {
  let text = normalized.replace(/\d{4}年|\d{1,2}月\d{1,2}日|\d{1,2}月/g, " ");
  ["今年", "来年", "去年", "昨年", "今月", "来月", "先月", "今週", "来週", "先週", "今日", "明日", "昨日", "本日"].forEach((word) => (text = text.split(normalizeTerm(word)).join(" ")));
  SEPARATORS.forEach((word) => (text = text.split(word).join(" ")));
  // 【2026-12-02】1文字の助詞（は・の・が…）は、言葉の途中では切らず、かたまりの前後の端からだけ取り除く
  const chunks = text.split(/\s+/).map((chunk) => chunk.replace(PARTICLE_EDGES, "")).filter(Boolean);
  const best = chunks.sort((a, b) => b.length - a.length)[0] ?? "";
  const kanaOnly = /^[ぁ-んー]+$/.test(best);
  // かなだけの短いかたまり（「どれ」など）は名前にしない。漢字・英字は2文字から
  if (!best || (kanaOnly ? best.length < 3 : best.length < 2)) return null;
  return best;
}

// 質問から「予定の名前」を取り出す。取り出せなければ null（ほかの答え方に任せる）
// context：{ hasEntity（曲・メンバー・作品の名前がある）}
export function detectEventQuery(rawText, today, { hasEntity = false } = {}) {
  if (hasEntity) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const normalized = normalizeQuestion(raw);
  if (!normalized) return null;
  const alias = ALIASES.find((entry) => entry.askNorm.some((word) => normalized.includes(word)));
  const range = resolveDateRange(raw.replace(DATE_PATTERN, (whole) => whole), today);
  const liveWords = /ライブ|らいぶ|公演|コンサート|ツアー|ドーム|どーむ|DOME/i.test(raw);
  if (alias) return { label: alias.label, words: alias.matchNorm, notFollowedBy: alias.notFollowedNorm, range, liveWords, fromAlias: true };
  if (!WHEN_CUE.test(raw)) return null;
  const target = residualTarget(normalized);
  if (!target) return null;
  return { label: null, target, words: [target], notFollowedBy: [], range, liveWords, fromAlias: false };
}

// ≠ME・≒JOY だけの予定（＝LOVE が出ない）
function isOtherGroupOnly(event) {
  return /※\s*[≠≒]/.test(event.title) && !/[=＝]\s*LOVE/i.test(event.title.split("※").pop() ?? "") && !(event.memberIds ?? []).length;
}

// 名前に当たる予定（中止・見当たらない予定は除く）。戻り値：[{ event, date }]（日付の早い順）
export function findEventsByName(events, query) {
  const titles = normalizedTitlesOf(events);
  const list = [];
  for (const event of events) {
    if (event.missing || event.status === EVENT_STATUS.CANCELLED) continue;
    if (isOtherGroupOnly(event)) continue;
    const title = titles.get(event);
    if (!query.words.some((word) => containsWord(title, word, query.notFollowedBy))) continue;
    for (const date of event.dates) {
      if (query.range && (date < query.range.from || date > query.range.to)) continue;
      list.push({ event, date });
    }
  }
  return list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.event.sourceId - b.event.sourceId));
}

function lineOf({ event, date }, withYear) {
  const time = describeTime(event, date);
  return `${formatDateJa(date, { withYear })} ${event.title}${time ? `／${time}` : ""}`;
}

// 戻り値：{ status, intent, text, details, evidence, links } または null（カレンダーを読めていない・名前が無い）
export function answerEventQuery(query, today) {
  const snapshot = getCalendarSnapshot();
  if (snapshot.state !== CALENDAR_STATE.READY && snapshot.state !== CALENDAR_STATE.STALE) {
    return {
      status: "notFound",
      intent: "eventByName",
      text: "＝LOVEカレンダーのデータを読み込めていないため、予定を確かめられません。",
      details: ["予定は、＝LOVE 公式サイトの SCHEDULE で確かめてください。"],
      evidence: [],
      links: [{ label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
    };
  }
  let found = findEventsByName(snapshot.events, query);
  // ライブの言葉があれば、ライブ・イベントの予定を先に（同じ会場のテレビ番組などを混ぜない）
  if (query.liveWords) {
    const lives = found.filter(({ event }) => event.category === "live");
    if (lives.length) found = lives;
  }
  const name = query.label ?? query.target;
  const evidence = [{ label: "＝LOVE 公式サイトの SCHEDULE（カレンダーの自動取得）", checkedAt: snapshot.fetchedAt ? snapshot.fetchedAt.slice(0, 10) : null, urls: [OFFICIAL_SCHEDULE_URL] }];
  const calendarLink = (date) => ({ label: "カレンダーで見る", target: { kind: "calendar", date } });
  if (!found.length) {
    // 辞書に無い名前で何も見つからない → この質問の型ではない（ほかの答え方・候補に任せる）
    if (!query.fromAlias) return null;
    return {
      status: "notFound",
      intent: "eventByName",
      text: `現在収録されている公式予定では、${name}の予定は確認できません。`,
      details: ["まだ発表されていない予定は入っていません。"],
      evidence,
      links: [{ label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
    };
  }
  const future = query.range ? found : found.filter(({ date }) => date >= today);
  if (future.length) {
    const dates = [...new Set(future.map(({ date }) => date))];
    const shown = dates.slice(0, 4).map((date, index) => formatDateJa(date, { withYear: index === 0 })).join("・");
    const lead = query.range ? `${query.range.label}の${name}の予定は` : `${name}の予定は`;
    return {
      status: "answer",
      intent: "eventByName",
      text: `${lead}、${shown}${dates.length > 4 ? `ほか（全${dates.length}日）` : ""}です。`,
      details: future.slice(0, MAX_LINES).map((item) => lineOf(item, true)),
      evidence,
      links: [calendarLink(future[0].date), { label: "公式の予定を開く", url: future[0].event.url }],
    };
  }
  // 先の予定が無い → これまでの予定（新しい順）
  const past = found.slice().reverse();
  return {
    status: "answer",
    intent: "eventByName",
    text: `今後の${name}の予定は、収録されている公式予定にはありません。これまでの予定は、${formatDateJa(past[0].date, { withYear: true })}${past.length > 1 ? `ほか（全${past.length}件）` : ""}です。`,
    details: past.slice(0, MAX_LINES).map((item) => lineOf(item, true)),
    evidence,
    links: [calendarLink(past[0].date), { label: "公式の予定を開く", url: past[0].event.url }],
  };
}
