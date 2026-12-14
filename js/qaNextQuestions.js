// 質問AI：答えのあとの「関連する質問」（2026-12-08 v444 qa 新設）。DOM に触れない。
//
// 答えの種類（曲の一覧・1曲・メンバーの一覧・セトリ・聖地・予定）ごとの一般的な決まりで、続けて聞けそうな質問の候補を作り、
// 実際にその質問で答えてみて「答えが出たもの」だけを返す（答えられない質問を出さない）。
// 試すときは会話の写し（structuredClone）を使い、今の会話は変えない。質問の例に合わせた個別の答えは持たない。
import { answerQuestion, QA_STATUS } from "./qaEngine.js";
import { cloneConversationState } from "./qaSlotFrame.js";
import { SONGS } from "./data/songs.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s？?。、「」]/g, "").replace(/の/g, "");
const isOrdered = (set) => /^date-/.test(String(set?.order ?? ""));
const SEICHI_INTENT = /^seichi|^mvPlace$/;
const CALENDAR_INTENT = /^(calendar|eventByName|anniversaryCount)$/;

function songTitle(id) {
  return SONG_BY_ID.get(id)?.title ?? null;
}

// 【v448 age】身長の一覧で絞り込みの候補にする区切り（一覧の人を2つに分けるきりのよい値。160cm を先に）
function heightThreshold(answer) {
  const values = (answer.display?.rows ?? []).map((row) => row.values?.value).filter((value) => Number.isFinite(value));
  return [160, 155, 165, 150].find((limit) => values.some((value) => value >= limit) && values.some((value) => value < limit)) ?? null;
}

// 答え → 候補の質問（多めに作る。答えられるかは verifyNextQuestions で確かめる）
export function proposeNextQuestions(answer) {
  if (!answer || answer.status !== QA_STATUS.ANSWER) return [];
  const out = [];
  const set = answer.resultSet ?? null;
  const items = set?.items ?? [];
  // 0) セトリ：同じライブの別の日と比べる・最後の曲（曲の一覧の決まりより先。セトリの曲を発売順には並べない）
  const perf = answer.subjectPerfId ? SETLIST_PERFORMANCES.find((entry) => entry.id === answer.subjectPerfId) : null;
  const isSetlist = Boolean(perf && /^setlist/.test(answer.intent ?? ""));
  if (isSetlist) {
    const sibling = SETLIST_PERFORMANCES.find((entry) => entry.id !== perf.id && entry.completeness === "full" && perf.liveId && entry.liveId === perf.liveId && entry.dayLabel);
    if (sibling && answer.intent !== "setlistCompare") out.push(`${String(sibling.dayLabel).replace(/（.*$/, "")}と比べて`);
    if (answer.intent === "setlist") out.push("最後の曲は？");
  }
  // 1) 曲の一覧：発売順に並べる・いちばん新しい年で絞る・新しい曲の MV の撮影地
  if (set?.type === "song" && items.length >= 2 && !isSetlist) {
    if (!isOrdered(set)) out.push("発売順に並べて");
    const years = [...new Set(items.map((item) => String(item.date ?? "").slice(0, 4)).filter((year) => /^\d{4}$/.test(year)))].sort();
    if (years.length >= 2) out.push(`その中で${years[years.length - 1]}年の曲は？`);
    // 【v447 ui】1曲の MV の撮影地は、答えに曲名が全部出る短い一覧（3曲まで）のときだけ。
    // 長い一覧の中の1曲（答えの最初の数曲に入っていない曲）を急に出すと、今の答えと合わない質問に見える
    const newest = items.length <= 3 ? [...items].filter((item) => item.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] : null;
    if (newest) out.push(`${newest.label.replace(/^「(.*)」$/, "$1")}のMVの撮影地は？`);
  }
  // 2) 1曲の答え：MV の撮影地・センター・最後にライブで歌った日
  const songId = answer.answerSongId ?? (answer.subjectKind === "song" && items.length <= 1 ? items[0]?.id : null);
  const title = (songId ? songTitle(songId) : null) ?? (["song", "work"].includes(answer.subjectKind) ? SONGS.find((song) => song.title === answer.subjectName)?.title ?? null : null);
  if (title) out.push(`${title}のMVの撮影地は？`, `${title}のセンターは？`, `${title}を最後にライブで歌ったのは？`);
  // 3) メンバーの一覧：その中で年上・背が高い
  // 【v447 struct】数値の項目の並べかえ（身長順・年齢順）：逆の順・平均・卒業メンバーも含めて（同じ項目のまま続けて聞ける）
  // 【v448 age】答えの件数では決めず、役に立つかで出す（本人の指示 A-2：10人の身長順でも「逆の順は？」「平均は？」「160cm以上は？」「卒業メンバーも含めて」）。
  //   「平均は？」「卒業メンバーも含めて」は前の読みを受け継ぐ言い方（対象・項目がそのまま）。絞り込みは「その中で」＝今の一覧の人から絞る。
  //   答えられるかは verifyNextQuestions で実際に聞いて確かめる（答えられないもの・今と同じ答えになるものは出さない）
  const metricFrame = answer.metricFrame ?? null;
  if (metricFrame && ["memberMetricOrder", "memberBirthdayUpcoming"].includes(answer.intent)) {
    const metric = metricFrame.metric;
    if (answer.intent === "memberMetricOrder") {
      out.push("逆の順は？");
      if (["height", "age", "birthdate"].includes(metric)) out.push("平均は？");
      const threshold = metric === "height" && !(metricFrame.filters ?? []).length ? heightThreshold(answer) : null;
      if (threshold) out.push(`その中で${threshold}cm以上は？`);
      if (["age", "birthdate", "birthday"].includes(metric)) out.push("誕生日が近い順は？");
    } else out.push("年齢順に並べて");
    if (!metricFrame.ref && !metricFrame.namedIds && metricFrame.scope !== "all" && metricFrame.scope !== "graduated") out.push("卒業メンバーも含めて");
    else if (metricFrame.scope === "all" && !metricFrame.ref) out.push("今のメンバーだけで");
  } else if (set?.type === "member" && items.length >= 2) out.push(...(answer.intent === "memberOrder" ? [] : ["その中で一番年上は？"]), "その中で一番背が高いのは？");
  // 4) ライブ・公演・予定の一覧：新しい順に
  if (["live", "performance", "event"].includes(set?.type) && items.length >= 2 && !isOrdered(set)) out.push("新しい順に並べて");
  // 6) 聖地：国・県で絞る・おすすめ・海外
  if (SEICHI_INTENT.test(answer.intent ?? "") || (answer.intent === "appNavigation" && /聖地/.test(answer.text ?? ""))) {
    const country = /^([^：（(]{2,8})：/.exec(String(answer.details?.[0] ?? ""))?.[1];
    if (answer.intent === "seichiOverseas" && country && !String(answer.question ?? "").includes(country)) out.push(`その中で${country}は？`);
    out.push("初めて聖地巡礼するならどこがおすすめ？", "海外で撮影されたMVは？");
  }
  // 7) 予定：次のライブ・今月のテレビ
  if (CALENDAR_INTENT.test(answer.intent ?? "")) out.push("次のライブはいつ？", "今月のテレビ出演は？");
  return out;
}

// 候補を実際に聞いてみて、答えが出たものだけを最大 max 個返す。asked：今聞いた質問（同じものは出さない）。exclude：ほかの欄にもう出ている質問
// 【v446 qa2】current：今の答え。今の質問を読み取った文（effectiveQuestion）と同じ候補、答えてみると今の答えと同じ文になる候補は出さない
//   （「その曲のMVの撮影地は？」のあとに「仲直りシュークリームのMVの撮影地は？」を出さない）
const sameText = (a, b) => norm(a).replace(/[（）()・、。]/g, "") === norm(b).replace(/[（）()・、。]/g, "");
export function verifyNextQuestions(candidates, conversation, { today, device, asked = "", exclude = [], max = 3, current = null } = {}) {
  const seen = new Set([norm(asked), ...exclude.map(norm), ...(current?.effectiveQuestion ? [norm(current.effectiveQuestion)] : [])]);
  const out = [];
  for (const question of candidates) {
    if (out.length >= max) break;
    const key = norm(question);
    if (seen.has(key)) continue;
    seen.add(key);
    const trial = conversation ? cloneConversationState(conversation) : null;
    let again;
    try {
      again = answerQuestion(question, { today, device, conversation: trial ?? undefined });
    } catch {
      continue;
    }
    if (again?.status !== QA_STATUS.ANSWER || again.intent === "unknown") continue;
    if (current?.status === QA_STATUS.ANSWER && current.text && sameText(again.text, current.text)) continue;
    out.push(question);
  }
  return out;
}

// まとめ：答えのあとに出す関連する質問（答えられることを確かめたもの）
// 【v448 age】数値の並べかえの答えは、続けて聞く候補を4つまで（逆・平均・絞り込み・卒業も含めて）
export const QA_NEXT_MAX_METRIC = 4;
export function nextQuestionsMaxFor(answer) {
  return answer?.metricFrame && ["memberMetricOrder", "memberBirthdayUpcoming"].includes(answer.intent) ? QA_NEXT_MAX_METRIC : 3;
}
export function nextQuestionsFor(answer, conversation, options = {}) {
  return verifyNextQuestions(proposeNextQuestions(answer), conversation, { max: nextQuestionsMaxFor(answer), ...options, asked: answer?.question ?? "", current: answer ?? null });
}
