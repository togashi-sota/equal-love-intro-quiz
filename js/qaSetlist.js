// 質問AI：セットリスト（曲順）とライブでの披露（2026-12-02新設・R14 本人の依頼「情報源を横断する」）。DOM に触れない。
// 「横浜スタジアムのセトリ」「9th のセトリ教えて」「呪って呪ってを最後にライブで歌ったのは？」に、
// ライブの曲順のデータ（js/data/setlists.js。公式・報道で曲順を確かめた公演だけ）から答える。
// 【答え方の決まり】
//  - 曲順が登録されている公演だけで答え、「登録されている○公演の中で」と範囲を必ず書く（すべての公演ではない）
//  - ファンの資料にしか無い行（referenceOnly）は、披露の回数・最後の披露に数えない
//  - まだ開催されていない公演（東京ドームなど）は「開催前なので曲順はありません」と言う（予想しない）
// 戻り値：{ status, intent, text, details, evidence, links, candidates? } または null（この型の質問ではない）
import { SETLIST_PERFORMANCES, SETLIST_SECTION_LABELS, SETLIST_RESEARCHED_AT, LIVE_VIDEO_PRODUCTS } from "./data/setlists.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { normalizeQuestion, normalizeTerm } from "./qaText.js";
import { findEventAlias, containsWord, shortAsciiWordOk } from "./qaEventSearch.js";

// 会話の続き（「アンコールは？」）で使う：公演の id から、聞き直す文の頭
export function setlistPerformanceLabel(perfId) {
  const perf = SETLIST_PERFORMANCES.find((entry) => entry.id === perfId);
  return perf ? `${perf.title} ${perf.dayLabel ?? ""}`.trim() : null;
}

const SETLIST_WORDS = /セトリ|アンコール|セットリスト|曲順|何歌った|何を歌った|なに歌った|歌った曲|披露した曲|やった曲|何の曲|どんな曲(を|やった|歌った)|\d+曲目|一曲目|最初の曲|最後の曲|ラストの曲|ラストソング|オープニング曲/;
// 【R14】「1曲目は？」「最後の曲は？」：曲順の何番目か
function positionAsked(raw) {
  const number = /(\d+)曲目/.exec(raw)?.[1] ?? (/一曲目|最初の曲|オープニング曲/.test(raw) ? "1" : null);
  if (number) return { kind: "order", order: Number(number) };
  if (/最後の曲|ラストの曲|ラストソング/.test(raw)) return { kind: "last" };
  return null;
}
const PERFORMED_WORDS = /ライブで|ライブでは|コンサートで|公演で|最後に(歌|披露|やっ)|初めて(歌|披露|やっ)|何回(歌|披露|やっ)|披露|歌った|やった/;
const SECTION_ORDER = ["opening", "main", "encore", "double-encore"];
// 公演を探すときに外す言葉
const STOP_WORDS = ["セトリ", "セットリスト", "曲順", "何歌った", "何を歌った", "歌った曲", "披露した曲", "やった曲", "教えて", "知りたい", "見たい", "の", "は", "って", "ライブ", "公演", "コンサート", "全部", "一覧", "何", "なに", "曲", "どんな", "やった", "歌った"].map((word) => normalizeTerm(word)).sort((a, b) => b.length - a.length);

const evidence = () => ({ label: `ライブのセットリスト（公式・報道で曲順を確かめた${SETLIST_PERFORMANCES.length}公演。${SETLIST_RESEARCHED_AT}調査）`, checkedAt: SETLIST_RESEARCHED_AT, urls: [] });
const formatDate = (dateText) => {
  const [year, month, day] = dateText.split("-").map(Number);
  return `${year}年${month}月${day}日`;
};
const perfLabel = (perf) => `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`;
const normalizedPerf = new Map(SETLIST_PERFORMANCES.map((perf) => [perf, normalizeTerm(`${perf.title} ${perf.venue ?? ""}`)]));

function counted(perf) {
  return perf.items.filter((item) => !item.referenceOnly);
}

// 【R14】公演の略称（「TIF2024」「ロッキン」）
const SHORT_NAMES = [
  [/tif/g, "tokyoidolfestival"],
  [/ろっきん|rij/g, "rockinjapan"],
  [/らきふぇす/g, "luckyfes"],
  [/すたーふぇす/g, "starふぇす"],
];

// 質問の言葉に当たる公演（名前・会場・年・日付）
function matchPerformances(raw, normalized, year) {
  SHORT_NAMES.forEach(([pattern, full]) => (normalized = normalized.replace(pattern, full)));
  let rest = normalized;
  STOP_WORDS.forEach((word) => (rest = rest.split(word).join(" ")));
  const chunks = rest.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).filter((chunk) => chunk.length >= 2 && !/^\d{4}年?$/.test(chunk));
  const alias = findEventAlias(normalized);
  let list = SETLIST_PERFORMANCES.slice();
  if (alias) list = list.filter((perf) => alias.matchNorm.some((word) => containsWord(normalizedPerf.get(perf), word, alias.notFollowedNorm) && shortAsciiWordOk(`${perf.title} ${perf.venue ?? ""}`, word)));
  else if (chunks.length) {
    // かたまりのどれかが、公演の名前か会場に入っているもの（長いかたまりを優先）
    const sorted = chunks.sort((a, b) => b.length - a.length);
    const hit = sorted.find((chunk) => list.some((perf) => normalizedPerf.get(perf).includes(chunk)));
    if (!hit) return { list: [], alias, chunks };
    list = list.filter((perf) => normalizedPerf.get(perf).includes(hit));
  } else if (!year) return { list: [], alias, chunks };
  if (year) list = list.filter((perf) => perf.date.startsWith(String(year)));
  const dayMatch = /DAY\s*([12])|([12])日目/i.exec(raw);
  if (dayMatch && list.length > 1) {
    const day = dayMatch[1] ?? dayMatch[2];
    const narrowed = list.filter((perf) => (perf.dayLabel ?? "").includes(`DAY${day}`));
    if (narrowed.length) list = narrowed;
  }
  return { list, alias, chunks };
}

function setlistLines(perf) {
  const lines = [];
  SECTION_ORDER.forEach((section) => {
    const items = perf.items.filter((item) => item.section === section && item.order > 0);
    if (!items.length) return;
    lines.push(`${SETLIST_SECTION_LABELS[section] ?? section}：${items.map((item) => `${item.order}. ${item.title}${item.referenceOnly ? "（ファンの資料のみ）" : ""}`).join("／")}`);
  });
  return lines;
}

function answerSetlistOf(raw, normalized, year, today) {
  const { list, alias } = matchPerformances(raw, normalized, year);
  if (!list.length) {
    // 曲順は無いが、ライブの記録にある公演（これからの公演など）
    const words = alias?.matchNorm ?? [];
    const upcoming = LIVE_EVENTS.filter((event) => event.startDate >= today && words.some((word) => containsWord(normalizeTerm(`${event.title} ${(event.venues ?? []).map((venue) => venue.name).join(" ")}`), word, alias?.notFollowedNorm ?? [])));
    if (upcoming.length) {
      return { status: "notFound", intent: "setlist", reason: "notYet", text: `「${upcoming[0].title}」はまだ開催されていない公演（${formatDate(upcoming[0].startDate)}〜）なので、セットリストはありません。`, details: ["開催前の曲順は予想しません。"], evidence: [evidence()], links: [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: upcoming[0].id } }] };
    }
    if (!alias && !year) return null;
    return { status: "notFound", intent: "setlist", reason: "noData", text: "その公演のセットリストは、アプリに登録されていません。", details: [`曲順は、公式・報道で確かめられた${SETLIST_PERFORMANCES.length}公演だけを登録しています。`], evidence: [evidence()], links: [{ label: "セトリのページを見る", target: { kind: "liveHub", view: "history" } }] };
  }
  const lives = [...new Set(list.map((perf) => perf.title))];
  if (lives.length > 1) {
    return {
      status: "candidates",
      intent: "setlist",
      text: "セットリストが登録されている公演がいくつか当てはまります。どれのことですか？",
      details: [],
      candidates: list.slice(0, 6).map((perf) => ({ label: `${perfLabel(perf)}・${formatDate(perf.date)}`, question: `${perf.title} ${perf.dayLabel ?? ""}のセトリ`.replace(/\s+/g, " ") })),
      evidence: [evidence()],
      links: [],
    };
  }
  const perf = list[0];
  const others = list.slice(1);
  const songs = counted(perf).filter((item) => item.order > 0);
  // 【R14】「アンコールは？」「本編は？」：その部分の曲だけ
  const sectionAsked = /Wアンコール|ダブルアンコール/.test(raw) ? "double-encore" : /アンコール/.test(raw) ? "encore" : /オープニング/.test(raw) && !/曲/.test(raw) ? "opening" : null;
  if (sectionAsked) {
    const items = perf.items.filter((item) => item.section === sectionAsked && item.order > 0);
    return {
      status: items.length ? "answer" : "notFound",
      intent: "setlistSection",
      subjectPerfId: perf.id,
      text: items.length ? `${perfLabel(perf)}（${formatDate(perf.date)}）の${SETLIST_SECTION_LABELS[sectionAsked]}は、${items.map((item) => `「${item.title}」`).join("・")}です。` : `${perfLabel(perf)}の曲順には、${SETLIST_SECTION_LABELS[sectionAsked]}の記録がありません。`,
      details: [],
      evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
      links: [],
    };
  }
  const position = positionAsked(raw);
  if (position) {
    const item = position.kind === "last" ? perf.items.filter((entry) => entry.order > 0).at(-1) : perf.items.find((entry) => entry.order === position.order);
    if (item) {
      return {
        status: "answer",
        intent: "setlistPosition",
        text: `${perfLabel(perf)}（${formatDate(perf.date)}）の${position.kind === "last" ? "最後の曲" : `${position.order}曲目`}は「${item.title}」です${item.referenceOnly ? "（ファンの資料のみ）" : ""}。`,
        details: setlistLines(perf).slice(0, 1),
        candidates: others.map((other) => ({ label: `${perfLabel(other)}のセトリ`, question: `${other.title} ${other.dayLabel ?? ""}のセトリ`.replace(/\s+/g, " ") })),
        evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
        links: [],
      };
    }
  }
  return {
    status: "answer",
    intent: "setlist",
    subjectPerfId: perf.id,
    text: `${perfLabel(perf)}（${formatDate(perf.date)}${perf.venue ? `・${perf.venue}` : ""}）のセットリストは${songs.length}曲です。`,
    details: [...setlistLines(perf), ...(perf.dayNote ? [`補足：${perf.dayNote}`] : [])],
    candidates: others.map((other) => ({ label: `${perfLabel(other)}のセトリ`, question: `${other.title} ${other.dayLabel ?? ""}のセトリ`.replace(/\s+/g, " ") })),
    evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
    links: perf.liveId ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: perf.liveId } }] : [],
  };
}

function answerSongPerformances(song, raw) {
  const hits = SETLIST_PERFORMANCES.filter((perf) => counted(perf).some((item) => item.songId === song.id)).sort((a, b) => a.date.localeCompare(b.date));
  const scope = `セットリストが登録されている${SETLIST_PERFORMANCES.length}公演の中で`;
  if (!hits.length) {
    return { status: "notFound", intent: "songPerformances", reason: "noData", text: `${scope}は、「${song.title}」を披露した記録はありません。`, details: ["登録の無い公演で披露している可能性はあります（すべての公演の曲順は登録していません）。"], evidence: [evidence()], links: [] };
  }
  const first = hits[0];
  const last = hits.at(-1);
  const asksFirst = /初めて|最初/.test(raw);
  const asksCount = /何回|回数/.test(raw);
  const lead = asksFirst
    ? `${scope}、「${song.title}」を初めて披露したのは${formatDate(first.date)}の${perfLabel(first)}です。`
    : asksCount
      ? `${scope}、「${song.title}」は${hits.length}公演で披露されています。`
      : `${scope}、「${song.title}」を最後に披露したのは${formatDate(last.date)}の${perfLabel(last)}です。`;
  return {
    status: "answer",
    intent: "songPerformances",
    text: lead,
    details: [`披露の記録：${hits.length}公演（最初 ${formatDate(first.date)}・最後 ${formatDate(last.date)}）`, ...hits.slice(-4).reverse().map((perf) => `${formatDate(perf.date)}：${perfLabel(perf)}`)],
    evidence: [evidence()],
    links: [],
  };
}

// ---- ライブの映像商品（Blu-ray・DVD）。「今年発売のライブのBlu-rayある？」 ----
const VIDEO_WORDS = /Blu-?ray|ブルーレイ|DVD|映像商品|円盤|ライブ映像の商品/i;

function answerLiveVideos(year, raw, today) {
  const upcomingOnly = /今後|これから|次の|予定|発売予定/.test(raw);
  let list = LIVE_VIDEO_PRODUCTS.slice().sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  // 【R14】公演の名前・会場の言葉（「武道館公演のBlu-ray」）があれば、その商品だけ
  const normalized = normalizeQuestion(raw, { removeGroupName: false });
  const alias = findEventAlias(normalized);
  const words = alias ? alias.matchNorm : normalized.split(/blu-?ray|ぶるーれい|dvd|映像商品|円盤|らいぶ|公演|こんさーと|の|って|は|出てる|ある|発売|教えて|今年|去年|来年|\d{4}年/).filter((chunk) => chunk.length >= 2);
  const named = list.filter((product) => words.some((word) => normalizeTerm(product.title).includes(word)));
  if (words.length && named.length) list = named;
  else if (alias) return { status: "notFound", intent: "liveVideos", reason: "noData", text: `${alias.label}の公演のライブ映像商品（Blu-ray・DVD）は、アプリに登録されていません。`, details: [], evidence: [evidence()], links: [] };
  if (year) list = list.filter((product) => product.releaseDate.startsWith(String(year)));
  if (upcomingOnly) list = list.filter((product) => product.releaseDate >= today);
  const scope = year ? `${year}年に発売${year > Number(today.slice(0, 4)) ? "予定" : ""}の` : upcomingOnly ? "これから発売の" : "";
  if (!list.length) return { status: "notFound", intent: "liveVideos", reason: "noData", text: `${scope}ライブの映像商品（Blu-ray・DVD）は、アプリに登録されていません。`, details: ["新しい発表は、公式サイトを確かめてください。"], evidence: [evidence()], links: [] };
  const shown = year || upcomingOnly ? list : list.slice(-6).reverse();
  return {
    status: "answer",
    intent: "liveVideos",
    text: `${scope}ライブの映像商品（Blu-ray・DVD）は、登録上${list.length}作です${!year && !upcomingOnly ? "（新しい順に6作まで）" : ""}。`,
    details: shown.map((product) => `${formatDate(product.releaseDate)}${product.releaseDate > today ? "発売予定" : "発売"}：${product.title}`),
    evidence: [{ label: "ライブの映像商品（公式のディスコグラフィー・商品ページ）", checkedAt: SETLIST_RESEARCHED_AT, urls: shown.map((product) => product.sourceUrl).filter(Boolean).slice(0, 2) }],
    links: [],
  };
}

// 入口。parsed：js/qaEngine.js の parseQuestion の結果
export function answerSetlistQuestion(parsed, today, { song = null, year = null } = {}) {
  const raw = parsed.raw.normalize("NFKC");
  if (!song && VIDEO_WORDS.test(raw) && /ライブ|コンサート|公演/.test(raw) && !/特典/.test(raw)) return answerLiveVideos(year ?? parsed.year, raw, today);
  // 【R14】「次に出るライブ映像は？」：これから発売のライブの映像商品（CD の特典映像ではない）
  if (!song && /ライブ映像/.test(raw) && /次に出る|次の|これから|発売予定|今度出る|出る予定/.test(raw) && !/特典|CD/.test(raw)) return answerLiveVideos(null, `${raw} 発売予定`, today);
  // 公演の曲順を聞いている（「5th ANNIVERSARYの1曲目」）ときは、曲名（Overture など）が入っていても公演の答えを先に
  if (SETLIST_WORDS.test(raw)) {
    const normalized = normalizeQuestion(raw, { removeGroupName: false });
    const answer = answerSetlistOf(raw, normalized, parsed.year, today);
    if (answer && (answer.status !== "notFound" || !song)) return answer;
  }
  if (song && PERFORMED_WORDS.test(raw) && /ライブ|コンサート|公演|披露|セトリ/.test(raw)) return answerSongPerformances(song, raw);
  return null;
}
