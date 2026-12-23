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
import { eventRefs } from "./qaResultSet.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { MEMBERS } from "./data/members.js";

const OFFICIAL_SCHEDULE_URL = "https://equal-love.jp/schedule/";
const MAX_LINES = 6;

// 会場・番組の読み方・英語表記（質問の書き方 → タイトルの中の書き方）。漢字の名前そのものは、辞書が無くても 3. で探せる
export const EVENT_ALIASES = [
  { label: "東京ドーム", ask: ["東京ドーム", "とうきょうドーム", "とうきょうどーむ", "TOKYO DOME", "東京DOME"], match: ["東京ドーム", "TOKYO DOME"], notFollowedBy: ["シティ", "CITY"] },
  { label: "名古屋のドーム（バンテリンドーム ナゴヤ）", ask: ["名古屋ドーム", "名古屋のドーム", "なごやドーム", "ナゴヤドーム", "バンテリンドーム", "NAGOYA DOME", "DOME LIVE in NAGOYA"], match: ["バンテリンドーム", "ナゴヤドーム", "in NAGOYA"] },
  // 【R15】「国立」は国立競技場（MUFGスタジアム）。国立代々木競技場（代々木）・国立大ホールは含めない
  { label: "国立競技場", ask: ["国立競技場", "国立", "こくりつ"], match: ["国立競技場", "国立"], notFollowedBy: ["代々木", "大ホール", "美術館", "の美術館", "博物館", "の博物館", "大学", "の大学", "病院", "図書館", "劇場", "公園"] },
  // 【v460 qa9】＝LOVE STADIUM LIVE「Beyond "KYUN"♡」（国立競技場）の通称（「スタジアム公演」は「横浜スタジアム公演」と区別できないので入れない。「スタジアム」だけの言い方は js/qaRecords.js）
  { label: "STADIUM LIVE（国立競技場）", ask: ["STADIUM LIVE", "ビヨンドキュン", "ビヨキュン"], match: ["STADIUM LIVE", "Beyond"] },
  { label: "日本武道館", ask: ["日本武道館", "武道館", "ぶどうかん"], match: ["武道館"] },
  { label: "さいたまスーパーアリーナ", ask: ["さいたまスーパーアリーナ", "SSA", "たまアリ"], match: ["さいたまスーパーアリーナ"] },
  { label: "横浜アリーナ", ask: ["横浜アリーナ", "横アリ", "よこはまアリーナ"], match: ["横浜アリーナ"] },
  { label: "大阪城ホール", ask: ["大阪城ホール", "城ホール", "おおさかじょうホール"], match: ["大阪城ホール"] },
  { label: "NHK紅白歌合戦", ask: ["紅白歌合戦", "紅白", "こうはく"], match: ["紅白"] },
  { label: "FNS歌謡祭", ask: ["FNS歌謡祭", "FNS", "ふぁんす"], match: ["FNS"] },
];

// 聞き方の言葉（これがあるときだけ、辞書に無い名前でも探す）
// 【R15】「○○の次の放送」：番組名で探す（「次のテレビ」の答えにして番組名の条件を落とさない）
const WHEN_CUE = /いつ|何日|なんにち|あった|やった|行われた|開催された|放送|配信|オンエア|次回|次の|日程|日にち|何曜日|なんようび|開催|予定|スケジュール|公演|ライブ|らいぶ|コンサート|ツアー|イベント|出る|出演|行く/;
// 区切りにする言葉（長いものから）。この言葉で区切った残りから、一番長いかたまりを名前にする
const SEPARATORS = normalizeList([
  "いつやるの", "いつやる", "いつある", "いつですか", "いつ", "何日ある", "何日", "なんにち", "何曜日", "なんようび", "日程", "日にち", "開催日", "開催", "予定", "スケジュール",
  "教えてください", "教えて", "知りたい", "ですか", "でしょうか", "ますか", "あります", "ある", "やるの", "やる", "って", "ってる",
  "公演", "ライブ", "コンサート", "ツアー", "イベント", "出演", "出る", "行く日", "行く", "会場",
  // 種類の言葉は名前にしない（「今月のテレビ出演は？」の「テレビ」を予定の名前と取り違えない）
  "テレビ", "ラジオ", "番組", "雑誌", "リリース", "発売", "誕生日", "記念日", "握手会", "お話し会", "メディア", "みんな", "メンバー", "グループ",
  "次の", "次回", "今後の", "今後", "これから", "最近", "一番近い", "直近", "放送日", "放送", "配信", "オンエア",
  "何", "なに", "誰", "デビュー", "結成",
  // 【2026-12-02 R14】過去の言い方（「前に東京ドームでやったのいつ？」）
  "やったの", "やった", "あった", "行われた", "開催された", "したの", "した", "前回", "この前", "前に", "過去", "これまで", "最後に", "最後", "何か", "なにか",
]);
// 【2026-12-02 R14】過去の予定を聞く言い方（先の予定があっても、過去の予定から答える）
const PAST_CUE = /やった|あった|行われた|開催された|したの|した？|前回|この前|前に|過去|これまで|最後に|今まで/;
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

// 【2026-12-02 R14】短い英字の略称（「FNS」「SSA」）は、元の題名で単語として出てくるときだけ（「JFN Seasoning」の中の f・n・s に当てない）。
// 正規化すると空白が消えて、単語の区切りが分からなくなるため、元の題名（rawTitle）で確かめる
export function shortAsciiWordOk(rawTitle, word) {
  if (!/^[a-z0-9]{1,4}$/.test(word)) return true;
  // 後読み (?<!…) は古い iPhone（iOS 16.3 以前）の Safari で使えないため、前の1文字を (?:^|[^…]) で確かめる（.test() だけなので結果は同じ）
  return new RegExp(`(?:^|[^A-Za-z0-9])${word}(?![A-Za-z0-9])`, "i").test(String(rawTitle ?? "").normalize("NFKC"));
}

export function containsWord(title, word, notFollowedBy = []) {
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

// 【2026-12-02 R14】質問の中の会場・番組の名前（辞書）。後ろに続く言葉も確かめる（「東京ドームシティ」を東京ドームにしない）
export function findEventAlias(normalized) {
  return ALIASES.find((entry) => entry.askNorm.some((word) => containsWord(normalized, word, entry.notFollowedNorm))) ?? null;
}

// 質問から「予定の名前」を取り出す。取り出せなければ null（ほかの答え方に任せる）
// context：{ hasEntity（曲・メンバー・作品の名前がある）}
export function detectEventQuery(rawText, today, { hasEntity = false } = {}) {
  if (hasEntity) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const normalized = normalizeQuestion(raw);
  if (!normalized) return null;
  const alias = findEventAlias(normalized);
  const range = resolveDateRange(raw.replace(DATE_PATTERN, (whole) => whole), today);
  const liveWords = /ライブ|らいぶ|公演|コンサート|ツアー|ドーム|どーむ|DOME|CONCERT|LIVE|TOUR/i.test(raw);
  const pastOnly = PAST_CUE.test(raw) && !/次|今後|これから|予定/.test(raw);
  // 【R14】「次の武道館公演」：先の予定だけを聞いている（無ければ「確認できない」。過去の日付を答えにしない）
  const futureOnly = /次の|次回|今後|これから|今度の|予定/.test(raw) && !pastOnly;
  if (alias) return { label: alias.label, words: alias.matchNorm, notFollowedBy: alias.notFollowedNorm, range, liveWords, pastOnly, futureOnly, fromAlias: true };
  if (!WHEN_CUE.test(raw)) return null;
  // 【R15】「次の」「放送」「配信」だけがきっかけのとき、記念日・誕生日・ライブなどの種類の言葉があれば、カレンダーの答え方に任せる（「次の記念日」）
  const onlyNewCue = !/いつ|何日|なんにち|あった|やった|行われた|開催された|日程|日にち|何曜日|なんようび|開催|予定|スケジュール|公演|ライブ|らいぶ|コンサート|ツアー|イベント|出る|出演|行く/.test(raw);
  if (onlyNewCue && /記念日|周年|誕生日|生まれ|ライブ|イベント|リリース|発売|ラジオ|握手会|お話し会/.test(raw)) return null;
  const target = residualTarget(normalized);
  if (!target) return null;
  return { label: null, target, words: [target], notFollowedBy: [], range, liveWords, pastOnly, futureOnly, fromAlias: false };
}

// ライブの記録（js/data/liveHistory.js）で、会場の名前が当たる公演（カレンダーの同じ日の予定と重ねない）
function curatedLivesByVenue(query, found) {
  const takenDates = new Set(found.map(({ date }) => date));
  return LIVE_EVENTS.filter((event) => event.status !== "cancelled" && (event.venues ?? []).some((venue) => query.words.some((word) => containsWord(normalizeTerm(venue.name), word, query.notFollowedBy))))
    .filter((event) => !takenDates.has(event.startDate) && (!query.range || (event.startDate >= query.range.from && event.startDate <= query.range.to)))
    .map((event) => ({ event: { title: event.title, url: event.sourceUrls?.[0] ?? OFFICIAL_SCHEDULE_URL, dates: [event.startDate], category: "live", timeText: null }, date: event.startDate }));
}

// 予定の題名の中で、探した名前に当たる「」の部分（無ければ探した名前のまま）
function displayNameOf(found, target) {
  for (const { event } of found) {
    const part = (event.title.match(/[「『]([^」』]+)[」』]/g) ?? []).map((text) => text.slice(1, -1)).find((text) => normalizeTerm(text).includes(target));
    if (part) return part.length > 30 ? `${part.slice(0, 30)}…` : part;
  }
  // 【v445 qa】「」が無い題名（「＝LOVE 6th ANNIVERSARY PREMIUM CONCERT」）は、名前の当たる題名をそのまま（正規化した文字を見せない）
  const whole = found.map(({ event }) => event.title).find((title) => normalizeTerm(title).includes(target));
  if (whole) return whole.length > 40 ? `${whole.slice(0, 40)}…` : whole;
  return target;
}

// ≠ME・≒JOY だけの予定（＝LOVE が出ない）
export function isOtherGroupOnly(event) {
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
    if (!query.words.some((word) => containsWord(title, word, query.notFollowedBy) && shortAsciiWordOk(event.title, word))) continue;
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

// 【v449】カレンダーを読めていないときの答えの文。質問AIは、この答えのときだけ他の答え方（曲名の条件など）を試す
export const CALENDAR_UNAVAILABLE_TEXT = "＝LOVEカレンダーのデータを読み込めていないため、予定を確かめられません。";

// 戻り値：{ status, intent, text, details, evidence, links } または null（カレンダーを読めていない・名前が無い）
export function answerEventQuery(query, today) {
  const snapshot = getCalendarSnapshot();
  if (snapshot.state !== CALENDAR_STATE.READY && snapshot.state !== CALENDAR_STATE.STALE) {
    return {
      status: "notFound",
      intent: "eventByName",
      text: CALENDAR_UNAVAILABLE_TEXT,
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
    // 【R14】辞書に無い名前で、ライブの予定が1件も無い（「10周年ライブ」で別の10周年の企画を答えない）→ この型の質問にしない
    else if (!query.fromAlias) return null;
  }
  // 【R14】ライブの記録（会場の名前）にある公演も合わせる（カレンダーの名前に会場が書かれていない公演がある）
  const curated = curatedLivesByVenue(query, found);
  if (curated.length) found = [...found, ...curated].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // 見せる名前：辞書の名前、無ければ予定の題名の中の元の書き方（正規化した文字のままにしない）
  const name = query.label ?? displayNameOf(found, query.target);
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
  const future = query.range ? found : query.pastOnly ? [] : found.filter(({ date }) => date >= today);
  if (future.length) {
    const dates = [...new Set(future.map(({ date }) => date))];
    const shown = dates.slice(0, 4).map((date, index) => formatDateJa(date, { withYear: index === 0 })).join("・");
    const lead = query.range ? `${query.range.label}の${name}の予定は` : `${name}の予定は`;
    return {
      status: "answer",
      intent: "eventByName",
      refs: eventRefs(future.slice(0, 8)),
      subjectDate: future[0].date,
      subjectLabel: name,
      text: `${lead}、${shown}${dates.length > 4 ? `ほか（全${dates.length}日）` : ""}です。`,
      details: future.slice(0, MAX_LINES).map((item) => lineOf(item, true)),
      evidence,
      links: [calendarLink(future[0].date), { label: "公式の予定を開く", url: future[0].event.url }],
    };
  }
  // 先の予定が無い（または過去を聞かれた）→ これまでの予定（新しい順）
  const past = found.filter(({ date }) => date < today).reverse();
  if (!past.length) {
    return {
      status: "notFound",
      intent: "eventByName",
      text: `収録されている公式予定では、これまでの${name}の予定は見つかりませんでした。`,
      details: found.length ? [`これからの予定：${formatDateJa(found[0].date, { withYear: true })}`] : [],
      evidence,
      links: [calendarLink(found[0]?.date ?? today)],
    };
  }
  if (query.futureOnly && !query.range) {
    return {
      status: "notFound",
      intent: "eventByName",
      text: `現在収録されている公式予定では、今後の${name}の予定は確認できません。`,
      details: ["まだ発表されていない予定は入っていません。", `参考：これまでの予定で一番新しいのは ${formatDateJa(past[0].date, { withYear: true })} です。`],
      evidence,
      links: [{ label: "公式サイトの SCHEDULE を開く", url: OFFICIAL_SCHEDULE_URL }],
    };
  }
  if (query.pastOnly) {
    return {
      status: "answer",
      intent: "eventByName",
      refs: eventRefs(past.slice(0, 8)),
      subjectDate: past[0].date,
      subjectLabel: name,
      text: `これまでの${name}の予定で一番新しいのは、${formatDateJa(past[0].date, { withYear: true })}です${past.length > 1 ? `（全${past.length}件）` : ""}。`,
      details: [...past.slice(0, MAX_LINES).map((item) => lineOf(item, true)), ...(found.length > past.length ? [`これからの予定もあります（${formatDateJa(found.find(({ date }) => date >= today).date, { withYear: true })}〜）。`] : [])],
      evidence,
      links: [calendarLink(past[0].date), { label: "公式の予定を開く", url: past[0].event.url }],
    };
  }
  return {
    status: "answer",
    intent: "eventByName",
    refs: eventRefs(past.slice(0, 8)),
    subjectDate: past[0].date,
    subjectLabel: name,
    text: `今後の${name}の予定は、収録されている公式予定にはありません。これまでの予定は、${formatDateJa(past[0].date, { withYear: true })}${past.length > 1 ? `ほか（全${past.length}件）` : ""}です。`,
    details: past.slice(0, MAX_LINES).map((item) => lineOf(item, true)),
    evidence,
    links: [calendarLink(past[0].date), { label: "公式の予定を開く", url: past[0].event.url }],
  };
}

// 【2026-12-15 v450 data】ライブ・公演のことを聞いている言葉。これが無い質問では、メンバーの名前だけで公演（卒業コンサートの題名）に当てない
//   （「齊藤なぎさのセンター曲は何曲？」を、卒業コンサートで歌った曲の数で答えていた）。qaLiveShows.js と qaSetlist.js の両方が使う
export const LIVE_CONTEXT_WORDS = /ライブ|公演|コンサート|卒コン|卒業|セトリ|セットリスト|ツアー|TOUR|LIVE|フェス|イベント|披露|歌った|やった|曲目|アンコール|会場|ステージ|ワンマン/i;
const MEMBER_NAME_TERMS = MEMBERS.map((member) => normalizeTerm(member.name)).filter((name) => name.length >= 2);
// 名前のかたまり（normalizeTerm の形）がメンバーの名前か、その一部か（「佐竹」も当たる）
export function isMemberNameChunk(chunk) {
  return MEMBER_NAME_TERMS.some((name) => chunk.includes(name) || name.includes(chunk));
}
