// 質問AI：関連する登録情報（2026-12-02新設・R15 本人の依頼）。DOM に触れない。
// 答えを確定できなかったとき（読み取れない・登録に無い）だけ、質問に近い「登録されている情報」を最大3件、答えとは別の欄で見せる。
// 【しくみ】モデルを使わず、文字の2文字ずつの重なり（バイグラム）で比べる（e5-small の研究で、意味検索の点では正誤を分けられなかったため）。
// 【決まり】
//  - 答えにはしない（画面では「関連する登録情報（答えではありません）」として、答えと分けて出す）
//  - 質問の中身の言葉（聞き方の言葉を除いたもの）の 7割以上が重なり、重なりが4つ以上のときだけ出す。弱い候補は出さない
//  - 推定の情報（YouTube の推定の出演など）は候補に入れない。個人情報・推測の質問には出さない（呼ぶ側で止める）
// 比べる相手（すべて既存のデータから、初めて使うときに作る。書き写さない）：
//   メンバーのプロフィール（基本・趣味・特技）・個人活動・曲・ライブ・セトリの公演・ライブ映像商品・グループの紹介・カレンダーの予定
import { videoReleaseWord } from "./qaReleaseWords.js"; // 【v460 qa9】発売日のあとの言葉は日付で（今日を含む）
import { MEMBERS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { SONGS } from "./data/songs.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS } from "./data/setlists.js";
import { getCalendarSnapshot } from "./calendarData.js";
import { normalizeTerm, normalizePhrases } from "./qaText.js";

const MIN_COVERAGE = 0.7;
const MIN_SHARED = 4;
// 聞き方の言葉（重なりに数えない）
const ASK_WORDS = normalizePhrases(["おすすめ", "オススメ", "教えて", "知りたい", "について", "って何", "ってなに", "なんだっけ", "だっけ", "ですか", "でしょうか", "いつ", "どこ", "誰", "だれ", "何", "なに", "ある", "いる", "した", "して", "やった", "見たい", "の", "は", "が", "を", "に", "で", "と", "も", "か", "って", "？", "?"]).sort((a, b) => b.length - a.length);

const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : "";
};
const gramsOf = (text) => {
  const grams = new Set();
  for (let index = 0; index < text.length - 1; index += 1) grams.add(text.slice(index, index + 2));
  return grams;
};

let docs = null;
let docsCalendarSize = -1;
function buildDocs() {
  const snapshot = getCalendarSnapshot();
  const events = snapshot?.events ?? [];
  if (docs && docsCalendarSize === events.length) return docs;
  const list = [];
  // target：アプリの中の開く先／url：公式の情報（アプリに開くページが無いとき）
  const add = (kind, text, target = null, url = null) => {
    const norm = normalizeTerm(text);
    if (norm.length >= 4) list.push({ kind, text, target, url, grams: gramsOf(norm) });
  };
  const profileOf = (id) => MEMBER_PROFILES.find((profile) => profile.memberId === id);
  MEMBERS.forEach((member) => {
    const target = { kind: "member", memberId: member.id };
    const profile = profileOf(member.id);
    const nick = (profile?.nicknames ?? []).map((entry) => entry.text).join("・");
    add("メンバー", `${member.name}${nick ? `（${nick}）` : ""}：${[member.birthplace && `${member.birthplace}出身`, member.memberColor && `メンバーカラー ${member.memberColor.name}`, member.bloodType, member.zodiacSign].filter(Boolean).join("・")}`, target);
    [["hobbies", "趣味"], ["skills", "特技"], ["favoriteThings", "好きなもの"]].forEach(([key, label]) => {
      const items = profile?.[key]?.items ?? [];
      if (items.length) add("メンバー", `${member.name}の${label}：${items.join("・")}`, target);
    });
  });
  MEMBER_ACTIVITIES.forEach((activity) => add("個人活動", `${activity.title}${activity.startDate ? `（${fmt(activity.startDate)}〜）` : ""}`, activity.memberId ? { kind: "member", memberId: activity.memberId } : null));
  SONGS.forEach((song) => add("曲", `「${song.title}」（${song.single}・${fmt(song.releaseDate)}）`, { kind: "song", songId: song.id }));
  LIVE_EVENTS.forEach((event) => add("ライブ", `${event.title}（${fmt(event.startDate)}・${(event.venues ?? []).map((venue) => venue.name).join("・")}）`, { kind: "liveHub", view: "history", liveId: event.id }));
  SETLIST_PERFORMANCES.forEach((perf) => add("セトリ", `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}のセットリスト（${fmt(perf.date)}）`, perf.liveId ? { kind: "liveHub", view: "history", liveId: perf.liveId } : null));
  LIVE_VIDEO_PRODUCTS.forEach((product) => add("ライブ映像", `${product.title}（${fmt(product.releaseDate)}${videoReleaseWord(product)}）`, null, product.sourceUrl ?? null));
  events.forEach((event) => !event.missing && add("予定", `${fmt(event.dates[0])}：${event.title}`, { kind: "calendar", date: event.dates[0] }));
  docs = list;
  docsCalendarSize = events.length;
  return docs;
}

// 質問の中身の言葉（聞き方の言葉を除いた正規化の文）
// 2文字以上の聞き方の言葉は取り除き、1文字の助詞は言葉のかたまりの端からだけ取る（「はんばーがー」の「は」「が」を消さない）
function contentOf(rawText) {
  let text = normalizeTerm(String(rawText ?? ""));
  ASK_WORDS.filter((word) => word.length >= 2).forEach((word) => (text = text.split(word).join(" ")));
  return text.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).join("");
}

// 戻り値：[{ kind, text, target }]（最大 limit 件）。弱い候補しか無ければ []
// 検索方式の比較の実験用（C:\EqualLove-ai-lab）。登録の情報の一覧と、質問の中身の言葉の取り出し方を、同じものにするため
export function relatedDocsForExperiment() {
  return buildDocs();
}
export { contentOf as relatedContentForExperiment };

let gramIndex = null;
let gramIndexDocs = null;
function gramIndexOf(allDocs) {
  if (gramIndexDocs === allDocs && gramIndex) return gramIndex;
  gramIndex = new Map();
  allDocs.forEach((doc, docIndex) => doc.grams.forEach((gram) => {
    const list = gramIndex.get(gram);
    if (list) list.push(docIndex);
    else gramIndex.set(gram, [docIndex]);
  }));
  gramIndexDocs = allDocs;
  return gramIndex;
}
// 【v445】同じ文を何度も探す（言い換えの聞き直しのたびに呼ばれる）ので、結果を覚えておく（登録の一覧が変わったら作り直す）
const RELATED_CACHE = new Map();
let relatedCacheDocs = null;
export function findRelatedInfo(rawText, limit = 3) {
  const currentDocs = buildDocs();
  if (relatedCacheDocs !== currentDocs) { RELATED_CACHE.clear(); relatedCacheDocs = currentDocs; }
  const cacheKey = `${limit}\u0001${String(rawText ?? "")}`;
  if (!RELATED_CACHE.has(cacheKey)) {
    if (RELATED_CACHE.size >= 1000) RELATED_CACHE.clear();
    RELATED_CACHE.set(cacheKey, findRelatedInfoUncached(rawText, limit));
  }
  return RELATED_CACHE.get(cacheKey).map((item) => ({ ...item }));
}
function findRelatedInfoUncached(rawText, limit) {
  const content = contentOf(rawText);
  if (content.length < 3) return [];
  const query = gramsOf(content);
  if (query.size < MIN_SHARED) return [];
  const scored = [];
  // 【v445】2文字の言葉ごとに、それを持つ登録の番号の一覧（索引）を引いて数える（全部の登録を毎回見ない。数え方と並びは今までと同じ）
  const allDocs = buildDocs();
  const index = gramIndexOf(allDocs);
  const sharedCount = new Map();
  query.forEach((gram) => (index.get(gram) ?? []).forEach((docIndex) => sharedCount.set(docIndex, (sharedCount.get(docIndex) ?? 0) + 1)));
  [...sharedCount.keys()].sort((a, b) => a - b).forEach((docIndex) => {
    const shared = sharedCount.get(docIndex);
    if (shared < MIN_SHARED) return;
    const coverage = shared / query.size;
    if (coverage >= MIN_COVERAGE) scored.push({ doc: allDocs[docIndex], coverage, shared });
  });
  scored.sort((a, b) => b.coverage - a.coverage || b.shared - a.shared || a.doc.text.length - b.doc.text.length);
  const seen = new Set();
  return scored.filter(({ doc }) => !seen.has(doc.text) && seen.add(doc.text)).slice(0, limit).map(({ doc }) => ({ kind: doc.kind, text: doc.text, target: doc.target, url: doc.url }));
}
