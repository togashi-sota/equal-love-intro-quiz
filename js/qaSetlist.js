// 質問AI：セットリスト（曲順）とライブでの披露（2026-12-02新設・R14 本人の依頼「情報源を横断する」）。DOM に触れない。
// 「横浜スタジアムのセトリ」「9th のセトリ教えて」「呪って呪ってを最後にライブで歌ったのは？」に、
// ライブの曲順のデータ（js/data/setlists.js。公式・報道で曲順を確かめた公演だけ）から答える。
// 【答え方の決まり】
//  - 曲順が登録されている公演だけで答え、「登録されている○公演の中で」と範囲を必ず書く（すべての公演ではない）
//  - ファンの資料にしか無い行（referenceOnly）は、披露の回数・最後の披露に数えない
//  - まだ開催されていない公演（東京ドームなど）は「開催前なので曲順はありません」と言う（予想しない）
// 戻り値：{ status, intent, text, details, evidence, links, candidates? } または null（この型の質問ではない）
import { videoReleaseWord } from "./qaReleaseWords.js"; // 【v460 qa9】発売日のあとの言葉は日付で（今日を含む）
import { SETLIST_PERFORMANCES, SETLIST_SECTION_LABELS, SETLIST_RESEARCHED_AT, LIVE_VIDEO_PRODUCTS } from "./data/setlists.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { normalizeQuestion, normalizeTerm } from "./qaText.js";
import { findEventAlias, containsWord, shortAsciiWordOk, LIVE_CONTEXT_WORDS, isMemberNameChunk } from "./qaEventSearch.js";
import { makeResultSet, setlistSongItems, performanceItems, songItems } from "./qaResultSet.js";
import { SONGS } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { MEMBERS as MEMBERS_FOR_SETLIST } from "./data/members.js";
import { matchLiveShows, liveShowOfPerformance, selectShowPerformances, describeMissingSetlist, dayAsked } from "./qaLiveShows.js";
import { extractSongConstraints } from "./qaSongFilter.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
// 【R16】公演から、ライブのまとまり（js/qaLiveShows.js）の名前。会話で「選んだライブ」として覚える
const showKeyOf = (perf) => liveShowOfPerformance(perf.id)?.key ?? null;

// 会話の続き（「2日目は？」）で使う：公演の名前だけ（日の名前を除く）
export function setlistPerformanceTitle(perfId) {
  return SETLIST_PERFORMANCES.find((entry) => entry.id === perfId)?.title ?? null;
}

// 会話の続き（「アンコールは？」）で使う：公演の id から、聞き直す文の頭
export function setlistPerformanceLabel(perfId) {
  const perf = SETLIST_PERFORMANCES.find((entry) => entry.id === perfId);
  return perf ? `${perf.title} ${perf.dayLabel ?? ""}`.trim() : null;
}

const SETLIST_WORDS = /セトリ|アンコール|一発目|1発目|何曲目|何曲(歌|やっ|披露)|ユニットで|メドレー|セットリスト|曲順|何歌った|何を歌った|なに歌った|歌った曲|披露した曲|やった曲|何の曲|どんな曲(を|やった|歌った)|\d+曲目|一曲目|最初の曲|最後の曲|ラストの曲|ラストソング|オープニング曲/;
// 【R14】「1曲目は？」「最後の曲は？」：曲順の何番目か
function positionAsked(raw) {
  const number = /(\d+)曲目/.exec(raw)?.[1] ?? (/一曲目|最初の曲|オープニング曲|一発目|1発目|最初にやった|最初に歌った|最初に披露|1曲目/.test(raw) ? "1" : null);
  if (number) return { kind: "order", order: Number(number) };
  if (/最後の曲|ラストの曲|ラストソング|最後に(歌|やっ|披露|演)|ラストに(歌|やっ)|締めの曲|〆の曲|(の|は)(ラスト|最後)(は|って|の曲|[？?]|$)/.test(raw)) return { kind: "last" };
  return null;
}
// 【2026-12-15 v452 data】「歌った」「やった」だけでは、ライブのことを聞いているとは決めない（「野口衣織がセンターで歌った曲は？」は曲のセンターの質問）。
// メンバーの名前を公演の名前のかたまりとして使うのは、ライブ・公演・卒業などの言葉があるときだけ
const SUNG_ONLY_WORDS = /歌った|やった/g;
const POSITION_CHUNK = normalizeTerm("センター");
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
// 【R22】日ごとに確かめる候補の名前：「（公演名） DAY1（2026年4月18日）」（日の名前と日付を並べて、どちらの日か読みやすく）
const dayCandidateLabel = (day) => (day.dayLabel ? `${day.title} ${day.dayLabel}（${formatDate(day.date)}）` : `${perfLabel(day)}（${formatDate(day.date)}）`);
const normalizedPerf = new Map(SETLIST_PERFORMANCES.map((perf) => [perf, normalizeTerm(`${perf.title} ${perf.venue ?? ""}`)]));

function counted(perf) {
  return perf.items.filter((item) => !item.referenceOnly);
}

// 【R14】公演の略称（「TIF2024」「ロッキン」）
const SHORT_NAMES = [
  // 【R15】会場の略称・周年（「横スタ」「国立」「5周年」→ データの書き方）
  [/横すた|はますた/g, "横浜すたじあむ"],
  [/(\d{1,2})周年/g, (whole, n) => `${n}${Number(n) === 1 ? "st" : Number(n) === 2 ? "nd" : Number(n) === 3 ? "rd" : "th"}anniversary`],
  [/tif/g, "tokyoidolfestival"],
  [/ろっきん|rij/g, "rockinjapan"],
  [/らきふぇす/g, "luckyfes"],
  [/すたーふぇす/g, "starふぇす"],
];

// 【R21】公演の略称を、データの書き方に言いかえる（確かめた候補への返事「ロッキンのやつ」を、候補の名前と比べるため）。
// normalized は normalizeTerm を通した文字
export function expandLiveShortNames(normalized) {
  let text = String(normalized ?? "");
  SHORT_NAMES.forEach(([pattern, full]) => (text = text.replace(pattern, full)));
  return text;
}

// 地名（都道府県の名前・公演の多い都市）。地名で公演を絞るときに使う
const PLACE_NAMES = ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川", "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄", "横浜", "名古屋", "札幌", "仙台", "神戸", "幕張", "有明", "代々木", "渋谷", "品川"];

// 質問の言葉に当たる公演（名前・会場・年・日付）
function matchPerformances(raw, normalized, year) {
  // 【R15】周年は「2周年」（日本語の題名）と「2nd anniversary」（英語の題名）の両方で探す
  const first = matchPerformancesOnce(raw, normalized, year, true);
  if (first.list.length || !/周年/.test(raw)) return first;
  return matchPerformancesOnce(raw, normalized, year, false);
}

function matchPerformancesOnce(raw, normalized, year, convertAnniversary) {
  SHORT_NAMES.forEach(([pattern, full]) => {
    if (!convertAnniversary && String(pattern).includes("周年")) return;
    normalized = normalized.replace(pattern, full);
  });
  let rest = normalized;
  STOP_WORDS.forEach((word) => (rest = rest.split(word).join(" ")));
  // 【R15】日・部分・曲順の言葉と、年の数字は名前のかたまりから外す（「ロッキン2026で一発目」「アリーナツアー最終日のWアンコール」）
  rest = rest.replace(/(20\d{2})年?/g, " ").replace(/day\d|\d日目|最終日|初日|ふぁいなる|wあんこーる|だぶるあんこーる|あんこーる|おーぷにんぐ|\d+曲目|一曲目|一発目|最初|最後|らすと|ゆにっと|めどれー|会場|どこ/g, " ");
  // 【2026-12-15 v450 data】ライブの言葉が無い質問では、メンバーの名前だけで公演（卒業コンサートの題名）に当てない
  //   （「齊藤なぎさのセンター曲は何曲？」を卒業コンサートで歌った曲の数で答えていた）
  const chunks = rest.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).filter((chunk) => chunk.length >= 2 && !/^\d{4}年?$/.test(chunk))
    .filter((chunk) => LIVE_CONTEXT_WORDS.test(raw.replace(SUNG_ONLY_WORDS, " ")) || !isMemberNameChunk(chunk))
    // 【2026-12-15 v452 data】「センター」だけのかたまりは、会場の名前（「さいたま市文化センター」）に当てない
    .filter((chunk) => chunk !== POSITION_CHUNK);
  const alias = findEventAlias(normalized);
  let list = SETLIST_PERFORMANCES.slice();
  // 【R15】「フェス」：フェスへの出演（kind: festival）だけ。年があれば、その年のフェスを全部
  if (/フェス|fes/i.test(raw) && !alias) {
    list = list.filter((perf) => perf.kind === "festival");
    if (year) list = list.filter((perf) => perf.date.startsWith(String(year)));
    return { list, alias: null, chunks: [] };
  }
  // 【R15】英字の語（「8th」「ANNIVERSARY」「TOUR」）は1語ずつ、全部が公演の名前に入っているか（くっつけて比べない）
  const latinWords = (raw.match(/[A-Za-z0-9]{2,}/g) ?? []).map((word) => word.toLowerCase()).filter((word) => !/^(20\d{2}|day\d?|\d+)$/.test(word));
  if (!alias && latinWords.length >= 2) {
    const hits = list.filter((perf) => latinWords.every((word) => normalizedPerf.get(perf).includes(word)));
    if (hits.length) {
      // 地名（都道府県・よく出る都市）で絞る。地名を言われて当たる公演が無ければ「登録されていない」（地名の条件を捨てない）
      const places = (raw.match(/[一-龯]{2,4}/g) ?? []).map((word) => word.replace(/公演|曲目|会場|最終日|初日|日目|県|府|都$/g, "")).filter((word) => PLACE_NAMES.includes(word));
      const narrowed = hits.filter((perf) => places.some((word) => normalizedPerf.get(perf).includes(normalizeTerm(word))));
      list = places.length ? narrowed : hits;
      if (year) list = list.filter((perf) => perf.date.startsWith(String(year)));
      return { list: narrowDays(list, raw), alias: null, chunks: latinWords };
    }
  }
  if (alias) list = list.filter((perf) => alias.matchNorm.some((word) => containsWord(normalizedPerf.get(perf), word, alias.notFollowedNorm) && shortAsciiWordOk(`${perf.title} ${perf.venue ?? ""}`, word)));
  else if (chunks.length) {
    // かたまりのどれかが、公演の名前か会場に入っているもの（長いかたまりを優先）
    // 【R15】英数字を含むかたまり（「1stanniversary」「tokyoidolfestival」）は一番はっきりした手がかり。あれば、それだけで探す
    // （助詞を端から取った切れ端「いべん」が、会場名「イベントホール」に当たるのを防ぐ）
    const strong = chunks.filter((chunk) => /[a-z0-9]{3,}|\d+周年/.test(chunk));
    // 漢字だけの2文字（「横浜」「愛知」）は地名として使う
    const sorted = (strong.length ? strong : chunks.filter((chunk) => chunk.length >= 3 || /^[一-龯]{2}$/.test(chunk))).sort((a, b) => b.length - a.length);
    const hit = sorted.find((chunk) => list.some((perf) => normalizedPerf.get(perf).includes(chunk)));
    if (!hit) return { list: [], alias, chunks };
    list = list.filter((perf) => normalizedPerf.get(perf).includes(hit));
  } else if (!year) return { list: [], alias, chunks };
  if (year) list = list.filter((perf) => perf.date.startsWith(String(year)));
  return { list: narrowDays(list, raw), alias, chunks };
}

// 日（DAY1・2日目・最終日・初日）で絞る
// 【R16】聞かれた日の曲順が登録されていなければ、ほかの日で代わりに答えない（空にする。「IGアリーナの1日目」に DAY2 を答えない）
function narrowDays(input, raw) {
  let list = input;
  const dayMatch = /DAY\s*([12])|([12一二])日目/i.exec(raw);
  if (dayMatch) {
    const day = { 一: "1", 二: "2" }[dayMatch[2]] ?? dayMatch[1] ?? dayMatch[2];
    const narrowed = list.filter((perf) => (perf.dayLabel ?? "").includes(`DAY${day}`));
    if (narrowed.length) list = narrowed;
    else if (list.some((perf) => /DAY\d/i.test(perf.dayLabel ?? ""))) return [];
  }
  const part = /昼公演|昼の部/.test(raw) ? /昼|1部/ : /夜公演|夜の部/.test(raw) ? /夜|2部/ : null;
  if (part && list.some((perf) => perf.dayLabel)) {
    const narrowed = list.filter((perf) => part.test(perf.dayLabel ?? ""));
    if (!narrowed.length) return [];
    list = narrowed;
  }
  // 【R15】最終日・初日：同じ公演の中で日付の一番遅い／早い日
  if (list.length > 1 && /最終日|ファイナル|千秋楽/.test(raw)) list = [list.slice().sort((a, b) => b.date.localeCompare(a.date))[0]];
  else if (list.length > 1 && /初日/.test(raw)) list = [list.slice().sort((a, b) => a.date.localeCompare(b.date))[0]];
  return list;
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

function answerSetlistOf(raw, normalized, year, today, memberNames = []) {
  // 【R16】ライブのまとまりが1つに決まるときは、そのライブの公演から（日・部・月・会場で絞る。無い日は「登録されていない」）
  const { shows, terms } = matchLiveShows(raw, { year, memberNames });
  if (shows.length === 1) {
    const show = shows[0];
    const selection = selectShowPerformances(show, raw, { venueTerms: terms });
    if (!selection.perfs.length) {
      const missing = describeMissingSetlist(show, selection, today);
      return { status: "notFound", intent: "setlist", reason: missing.reason, text: missing.text, details: missing.details, evidence: [evidence()], links: show.liveId ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: show.liveId } }] : [], selectedLiveId: show.key };
    }
    // 【R16】そのライブで歌った曲を、曲の条件（初披露・センター・何枚目のシングル・種類・≠ME のカバー）で絞る
    // 【R26】「アンコールで歌われた曲のうち」「本編で歌った曲の中で」：絞る前に、その区分の曲だけにする
    const sectionWanted = /(Wアンコール|ダブルアンコール)(で|の中|中|に|では)(歌|披露|やっ)/.test(raw) ? "double-encore" : /アンコール(で|の中|中|に|では)(歌|披露|やっ)/.test(raw) ? "encore" : /本編(で|の中|中|に|では)(歌|披露|やっ)/.test(raw) ? "main" : null;
    const sectionPerfs = sectionWanted ? selection.perfs.map((perf) => ({ ...perf, items: perf.items.filter((item) => item.order <= 0 || item.section === sectionWanted) })) : null;
    const filtered = (sectionPerfs && sectionPerfs.every((perf) => perf.items.some((item) => item.order > 0)) ? answerShowSongFilter(show, sectionPerfs, raw, memberNames) : null) ?? answerShowSongFilter(show, selection.perfs, raw, memberNames);
    if (filtered) return filtered;
    return answerSetlistForPerformances(selection.perfs, raw, today);
  }
  // 【R16】ライブが2〜6つに当たる（「卒コンのセトリ」）：曲順のあるライブを候補にする（ほかの手がかりで1つに決めない）
  // 【R26】曲順の無いライブ（ツアーのほかの会場）がまざって7つ以上になっても、曲順のあるライブが2〜6つなら候補にする（「8周年記念ツアーの1曲目」）
  const withPerfsAll = shows.filter((show) => show.perfs.length);
  // 日の言葉（初日・最終日・N日目）があるときは、曲順の無いライブ（ツアーの初日の会場など）を指しているかもしれないので広げない
  const dayWord = /初日|最終日|千秋楽|ファイナル|[0-9]日目|DAY\s*[0-9]/i.test(raw);
  if (shows.length >= 2 && (shows.length <= 6 || (withPerfsAll.length <= 6 && shows.length <= 12 && !dayWord)) && !year) {
    const withPerfs = withPerfsAll;
    if (withPerfs.length >= 2) {
      return {
        status: "candidates",
        intent: "setlist",
        text: `当てはまるライブが${withPerfs.length}つあります。どれのことですか？`,
        details: [],
        // 【R18】選んだら、元の質問（raw）をそのライブに決めてもう一度答える（bind）
        // 【R26】会場の名前が題名に無いときは、候補に会場も書く（「IGアリーナのほう」「2番目に出てきた会場」で選べるように）
        // 会場の言葉でライブを選んだときは、その会場の公演の日を書く（ツアーの初日ではなく）
        candidates: withPerfs.map((show) => {
          const atVenue = terms.length ? selectShowPerformances(show, raw, { venueTerms: terms }).perfs : [];
          const shown = atVenue.length && atVenue.length < show.perfs.length ? atVenue : show.perfs;
          return { show, shown, venues: [...new Set(shown.map((perf) => perf.venue).filter((venue) => venue && !show.title.includes(venue)))].slice(0, 2), date: shown === show.perfs ? show.startDate : shown[0].date };
        }).map(({ show, venues, date }) => ({ label: `${show.title}（${venues.map((venue) => `${venue}・`).join("")}${formatDate(date)}）`, question: `${show.title.replace(/[「」『』]/g, " ")}のセトリ`.replace(/\s+/g, " "), rerun: raw, bind: { type: "live", id: show.key }, date: show.startDate, dates: [...new Set([show.startDate, show.endDate, ...show.perfs.map((perf) => perf.date)].filter(Boolean))] })),
        evidence: [evidence()],
        links: [],
      };
    }
  }
  // 【R16】年のライブで、その部分（Wアンコールなど）があった公演（「2025年のライブでダブルアンコールがあった公演はどれ」）
  const sectionInYear = /Wアンコール|ダブルアンコール/.test(raw) ? "double-encore" : /アンコール/.test(raw) ? "encore" : null;
  if (year && sectionInYear && /(あった|ある|やった)(公演|ライブ)|公演はどれ|どの公演|ライブはどれ/.test(raw)) {
    const inYear = SETLIST_PERFORMANCES.filter((perf) => perf.date.startsWith(String(year)));
    const withSection = inYear.filter((perf) => perf.items.some((item) => item.section === sectionInYear && item.order > 0));
    const label = SETLIST_SECTION_LABELS[sectionInYear];
    if (!withSection.length) return { status: "notFound", intent: "setlistSectionInYear", reason: "noData", text: `曲順が登録されている${year}年の${inYear.length}公演には、${label}の記録がありません。`, details: [], evidence: [evidence()], links: [] };
    return {
      status: "answer",
      intent: "setlistSectionInYear",
      text: `曲順が登録されている${year}年の${inYear.length}公演のうち、${label}があったのは${withSection.length}公演です。`,
      details: [...withSection.map((perf) => `${formatDate(perf.date)}：${perfLabel(perf)}（${perf.items.filter((item) => item.section === sectionInYear && item.order > 0).map((item) => `「${item.title}」`).join("・")}）`)],
      resultSet: makeResultSet("performance", `${year}年の${label}があった公演`, performanceItems(withSection), "asc"),
      evidence: [evidence()],
      links: [],
    };
  }
  const { list, alias, chunks } = matchPerformances(raw, normalized, year);
  if (!list.length) {
    // 曲順は無いが、ライブの記録にある公演（これからの公演など）
    const words = alias?.matchNorm ?? [];
    const upcoming = LIVE_EVENTS.filter((event) => event.startDate >= today && words.some((word) => containsWord(normalizeTerm(`${event.title} ${(event.venues ?? []).map((venue) => venue.name).join(" ")}`), word, alias?.notFollowedNorm ?? [])));
    if (upcoming.length) {
      return { status: "notFound", intent: "setlist", reason: "notYet", text: `「${upcoming[0].title}」はまだ開催されていない公演（${formatDate(upcoming[0].startDate)}〜）なので、セットリストはありません。`, details: ["開催前の曲順は予想しません。"], evidence: [evidence()], links: [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: upcoming[0].id } }] };
    }
    // 【R15】公演の名前らしいかたまり（3文字以上）があって曲順を聞いているのに当たらない → 登録されていない（予定の答えにしない）
    if (!alias && !year && !chunks.some((chunk) => chunk.length >= 3)) return null;
    return { status: "notFound", intent: "setlist", reason: "noData", text: "その公演のセットリストは、アプリに登録されていません。", details: [`曲順は、公式・報道で確かめられた${SETLIST_PERFORMANCES.length}公演だけを登録しています。`], evidence: [evidence()], links: [{ label: "セトリのページを見る", target: { kind: "liveHub", view: "history" } }] };
  }
  return answerSetlistForPerformances(list, raw, today);
}

// 【R16】曲の初披露：曲順が登録されている公演の中で、その曲をいちばん早く歌った公演
const firstPerfOfSong = new Map();
SETLIST_PERFORMANCES.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((perf) => counted(perf).forEach((item) => {
  if (item.songId && !firstPerfOfSong.has(item.songId)) firstPerfOfSong.set(item.songId, perf.id);
}));
const SINGLE_WORKS = CD_BONUS_WORKS.filter((work) => work.kind === "single");

// 【R16】選んだライブで歌った曲を、曲の条件で絞る。条件の言葉が無ければ null（ふつうのセトリの答えにする）
// 【R18】そのライブで歌った曲を、曲の条件（qaSongFilter と同じ読み方：発売の時期・種類・ソロ曲など）で絞る
// 人の条件（センター・歌う人）は、ほかの絞り方（answerShowSongFilter）に任せる。条件が読めなければ null
function genericSongFilter(show, perfs, raw) {
  if (!/曲/.test(raw) || /誰|だれ|メンバー|人は/.test(raw)) return null;
  const { constraints } = extractSongConstraints(raw, TODAY_FOR_FILTER(), []);
  // 年は、ライブを決めるのに使った年（「2023年の武道館」）なら発売の条件にしない。「2023年に発売された」「以降」のときだけ
  const releaseAsked = /((?:19|20)\d{2})年(に)?(出た|発売|リリース)|年(以降|以前|より前|より後)|今年(出た|発売)|去年(出た|発売)/.test(raw);
  const usable = constraints.filter((constraint) => ["solo"].includes(constraint.key) || (releaseAsked && ["release", "releaseRelative"].includes(constraint.key)));
  if (!usable.length) return null;
  const rows = [];
  perfs.forEach((perf) => counted(perf).filter((item) => item.order > 0).forEach((item) => {
    const song = item.songId ? SONGS.find((entry) => entry.id === item.songId) : null;
    if (song && usable.every((constraint) => constraint.test(song)) && !rows.some((row) => row.song.id === song.id)) rows.push({ perf, item, song });
  }));
  const label = usable.map((constraint) => constraint.label).join("・");
  const scope = `${show.title}（曲順が登録されている${perfs.length}公演${perfs.length > 1 ? `：${perfs.map((perf) => perf.dayLabel ?? formatDate(perf.date)).join("・")}` : ""}）`;
  if (!rows.length) return { status: "notFound", intent: "setlistSongFilter", reason: "noData", selectedLiveId: show.key, text: `${scope}で歌った曲に、「${label}」の曲はありません。`, details: [], evidence: [evidence()], links: [] };
  return {
    status: "answer",
    intent: "setlistSongFilter",
    selectedLiveId: show.key,
    text: `${scope}で歌った曲のうち、「${label}」の曲は${rows.length}曲です：${rows.map((row) => `「${row.song.title}」`).join("・")}。`,
    details: rows.map((row) => `${perfLabel(row.perf)} ${row.item.order}曲目「${row.song.title}」（${formatDate(row.song.releaseDate)}）`),
    resultSet: makeResultSet("song", `${show.title}の「${label}」の曲`, rows.map((row) => songItemOf(row.song.id, row.song.title)), "given"),
    answerSongId: rows.length === 1 ? rows[0].song.id : null,
    checks: usable.map((constraint) => `条件：${constraint.label}`),
    evidence: [evidence()],
    links: [],
  };
}
let filterToday = null;
const TODAY_FOR_FILTER = () => filterToday ?? new Date().toISOString().slice(0, 10);
export function setSetlistFilterToday(today) {
  filterToday = today ?? null;
}

// 【R18】文の中の曲の名前（長い名前から。「＝LOVE」は「」付きのときだけ）
function songInText(raw) {
  const text = normalizeTerm(raw);
  return SONGS.filter((song) => song.id !== "love" || /[「『]\s*[=＝]\s*LOVE\s*[」』]/i.test(raw)).filter((song) => normalizeTerm(song.title).length >= 2 && text.includes(normalizeTerm(song.title))).sort((a, b) => b.title.length - a.title.length)[0] ?? null;
}

// 【R18】一覧の曲の項目：曲のデータ（センター・発売日）を持たせる（次の「そのうちセンターが〜」で絞れるように）
function songItemOf(songId, title, date = null) {
  const song = songId ? SONGS.find((entry) => entry.id === songId) : null;
  if (song) return { ...songItems([song])[0], songId: song.id };
  return { type: "song", id: songId ?? title, songId: songId ?? null, label: title, date, search: normalizeTerm(title), memberIds: [], center: [] };
}

// 【R27】そのライブでの、ある1曲の歌われ方（「その曲、1日目は何回歌ってた？」「それは9周年の何日目？」「9周年でアイカツハッピーエンドは歌った？」）
// 選んだ公演ごとに、曲順の記録でその曲が何回・何曲目に出るかを数える。テレビの回数ではない。
export const SONG_IN_SHOW_ASK = {
  test(rawText) {
    const raw = String(rawText ?? "").normalize("NFKC").trim();
    // 人・曲順・曲数・ほかの曲を聞く質問は、それぞれの答え方に任せる
    if (/誰|だれ|センター|曲目|番目|何曲|曲数|どの曲|何を|何の曲|なんの曲|最後|最初|ラスト|オープニング|アンコール|本編|締め|一発目|トップ|セトリ|セットリスト|曲順/.test(raw)) return false;
    if (/何回|何度/.test(raw) && !/何回目|何度目/.test(raw)) return true;
    if (/何日目|どの日|どっちの日|どちらの日|何日(に|に歌|にやっ|に披露)|(歌|やっ|披露し)(った|た)(の|日)(は|って)?(何日|いつ)/.test(raw)) return true;
    return /(歌|披露|やっ|演奏)(った|た|われた|されて(い)?た|てた|ってた|って(い)?る|われて(い)?る)(の)?(か|っけ)?[？?]*$|入って(る|た|いる|いた)(の)?(か|っけ)?[？?]*$/.test(raw);
  },
};
export function answerSongInShow(show, perfs, raw) {
  const target = songInText(raw);
  if (!target || !perfs.length) return null;
  const rows = perfs.map((perf) => ({ perf, orders: counted(perf).filter((item) => item.order > 0 && item.songId === target.id).map((item) => item.order) }));
  const sung = rows.filter((row) => row.orders.length);
  const dayNumber = (perf) => (show.perfs.length >= 2 ? show.perfs.indexOf(perf) + 1 : 0);
  const dayName = (perf) => `${dayNumber(perf) ? `${dayNumber(perf)}日目・` : ""}${perf.dayLabel ? `${perf.dayLabel}・` : ""}${formatDate(perf.date)}`;
  const scope = `${show.title}（曲順が登録されている${perfs.length}公演${perfs.length < show.perfs.length ? "・聞かれた日" : ""}）`;
  const base = { selectedLiveId: show.key, answerSongId: target.id, evidence: [evidence()] };
  if (!sung.length) return { ...base, status: "answer", intent: "songInShow", text: `${scope}の曲順の記録では、「${target.title}」は歌われていません（0回）。`, details: rows.map((row) => `${dayName(row.perf)}：歌われていない`) };
  const lines = rows.map((row) => `${dayName(row.perf)}：${row.orders.length ? `${row.orders.length}回（${row.orders.map((order) => `${order}曲目`).join("・")}）` : "歌われていない"}`);
  const asksDay = /何日目|どの日|どっちの日|どちらの日|いつの公演|どの公演|何日|いつ/.test(raw) && !/何回|何度/.test(raw);
  const text = asksDay
    ? `${show.title}で「${target.title}」が歌われたのは、${sung.map((row) => dayName(row.perf)).join("・")}です（${sung.map((row) => `${row.orders.map((order) => `${order}曲目`).join("・")}`).join("／")}）。`
    : `${scope}で、「${target.title}」は${rows.length === 1 ? "" : "合わせて"}${sung.reduce((sum, row) => sum + row.orders.length, 0)}回歌われています（${lines.join("、")}）。`;
  // 日を聞かれたときは、歌われた日だけを詳しくに書く（歌われていない日の日付を答えの中に並べない）
  return { ...base, status: "answer", intent: "songInShow", subjectPerfId: sung.length === 1 ? sung[0].perf.id : undefined, answerDate: sung.length === 1 ? sung[0].perf.date : undefined, text, details: asksDay ? [] : lines };
}

export function answerShowSongFilter(show, perfs, raw, memberNames = []) {
  // 【R18】「5周年コンサートだと、ヒロインズは何曲目だった？」：そのライブの公演での、その曲の曲順
  if (/何曲目|何番目/.test(raw)) {
    const target = songInText(raw);
    if (target) {
      const rows = perfs.map((perf) => ({ perf, items: counted(perf).filter((item) => item.order > 0 && item.songId === target.id) }));
      const found = rows.filter((row) => row.items.length);
      const scope = `${show.title}（曲順が登録されている${perfs.length}公演）`;
      if (!found.length) return { status: "notFound", intent: "setlistSongOrder", reason: "noData", selectedLiveId: show.key, answerSongId: target.id, text: `${scope}の曲順の記録に、「${target.title}」はありません。`, details: [], evidence: [evidence()], links: [] };
      return { status: "answer", intent: "setlistSongOrder", selectedLiveId: show.key, answerSongId: target.id, subjectPerfId: found.length === 1 ? found[0].perf.id : undefined, text: `${scope}で、「${target.title}」は${found.map((row) => `${perfs.length > 1 ? `${row.perf.dayLabel ?? formatDate(row.perf.date)}は` : ""}${row.items.map((item) => `${item.order}曲目${item.section !== "main" ? `（${SETLIST_SECTION_LABELS[item.section] ?? item.section}）` : ""}`).join("と")}`).join("・")}です。`, details: rows.filter((row) => !row.items.length).map((row) => `${row.perf.dayLabel ?? formatDate(row.perf.date)}：歌っていない`), evidence: [evidence()], links: [] };
    }
  }
  // 【R18】「2回歌った曲」：1つの公演の中で2回以上歌った曲（曲順の記録）
  if (/(2|二|ふた)(回|度)(以上)?(歌|披露|やっ)|(2|二)回目/.test(raw) && /曲/.test(raw)) {
    const rows = perfs.map((perf) => {
      const count = new Map();
      counted(perf).filter((item) => item.order > 0).forEach((item) => {
        const key = item.songId ?? normalizeTerm(item.title);
        count.set(key, { title: item.title, songId: item.songId ?? null, n: (count.get(key)?.n ?? 0) + 1 });
      });
      return { perf, songs: [...count.values()].filter((entry) => entry.n >= 2) };
    });
    const all = rows.flatMap((row) => row.songs);
    const scope = `${show.title}（曲順が登録されている${perfs.length}公演）`;
    if (!all.length) return { status: "notFound", intent: "setlistRepeat", reason: "noData", selectedLiveId: show.key, text: `${scope}の曲順の記録には、1つの公演で2回以上歌った曲はありません。`, details: [], evidence: [evidence()], links: [] };
    const uniq = [...new Map(all.map((entry) => [entry.songId ?? entry.title, entry])).values()];
    return { status: "answer", intent: "setlistRepeat", selectedLiveId: show.key, text: `${scope}で、1つの公演の中で2回以上歌った曲は${uniq.map((entry) => `「${entry.title}」`).join("・")}です。`, details: rows.filter((row) => row.songs.length).map((row) => `${perfLabel(row.perf)}：${row.songs.map((entry) => `「${entry.title}」${entry.n}回`).join("・")}`), resultSet: makeResultSet("song", `${show.title}で2回以上歌った曲`, uniq.map((entry) => songItemOf(entry.songId, entry.title)), "given"), answerSongId: uniq.length === 1 ? uniq[0].songId : null, evidence: [evidence()], links: [] };
  }
  // 【R18】「京都橘高校吹奏楽部と一緒にやった曲」：曲順の記録の注記に、その相手の名前がある曲
  const partner = /([^\s、。,？?「」]{2,24}?)(と|と一緒に|とのコラボで|と共演して)(一緒に|共演|コラボ)?(して|した|やった|歌った|披露した|演奏した)?(曲|の曲)/.exec(raw);
  // ライブ・日の言葉より前は相手の名前ではない（「国立競技場公演の1日目に京都橘高校吹奏楽部と」→「京都橘高校吹奏楽部」）
  const partnerWord = partner && /一緒|共演|コラボ/.test(raw) ? partner[1].replace(/^.*(公演|ライブ|コンサート|ツアー|フェス|日目|DAY\s*\d|初日|最終日)(の|で|に|では)?/i, "").replace(/^(ライブで|コンサートで|公演で|1日目に|2日目に|DAY\d(に|で)?)/i, "") : null;
  if (partnerWord && partnerWord.length >= 2 && !memberNames.some((name) => partnerWord.includes(name))) {
    const key = normalizeTerm(partnerWord);
    const rows = perfs.flatMap((perf) => counted(perf).filter((item) => item.order > 0 && normalizeTerm(item.note ?? "").includes(key)).map((item) => ({ perf, item })));
    const scope = `${show.title}（曲順が登録されている${perfs.length}公演）`;
    if (!rows.length) return { status: "notFound", intent: "setlistPartner", reason: "noData", selectedLiveId: show.key, text: `${scope}の曲順の記録には、「${partnerWord}」と一緒にやった曲の注記はありません。`, details: [], evidence: [evidence()], links: [] };
    const uniq = [...new Map(rows.map((row) => [row.item.songId ?? row.item.title, row])).values()];
    return { status: "answer", intent: "setlistPartner", selectedLiveId: show.key, subjectPerfId: perfs.length === 1 ? perfs[0].id : undefined, text: `${scope}で「${partnerWord}」と一緒にやった曲は、${uniq.map((row) => `「${row.item.title}」`).join("・")}です（曲順の記録の注記）。`, details: rows.map((row) => `${perfLabel(row.perf)} ${row.item.order}曲目「${row.item.title}」：${row.item.note}`), resultSet: makeResultSet("song", `${show.title}で${partnerWord}と一緒にやった曲`, uniq.map((row) => songItemOf(row.item.songId, row.item.title)), "given"), answerSongId: uniq.length === 1 ? uniq[0].item.songId ?? null : null, evidence: [evidence()], links: [] };
  }
  // 【R18】2つの日を比べる：「DAY1では歌ったけどDAY2では歌わなかった曲」「DAY1とDAY2の両方で歌われた曲（何曲）」
  const dayWords = [...raw.matchAll(/DAY\s*(\d)|(\d)日目/gi)].map((m) => Number(m[1] ?? m[2]));
  const dayPerf = (n) => show.perfs.filter((perf) => /DAY\s*(\d)/i.exec(perf.dayLabel ?? "")?.[1] == n || (show.perfs.length >= 2 && show.perfs.indexOf(perf) === n - 1 && !perf.dayLabel))[0];
  if (dayWords.length >= 2 && show.perfs.length >= 2 && /(歌|披露|やっ)/.test(raw)) {
    const [a, b] = [dayPerf(dayWords[0]), dayPerf(dayWords[1])];
    if (a && b && a.id !== b.id) {
      const keyOf = (item) => item.songId ?? normalizeTerm(item.title);
      const setOf = (perf) => new Map(counted(perf).filter((item) => item.order > 0).map((item) => [keyOf(item), item]));
      const [sa, sb] = [setOf(a), setOf(b)];
      const both = /両方|どちらも|2日とも|両日/.test(raw);
      const rows = both ? [...sa.entries()].filter(([key]) => sb.has(key)).map(([, item]) => item) : [...sa.entries()].filter(([key]) => !sb.has(key)).map(([, item]) => item);
      const label = both ? `${a.dayLabel ?? "1日目"}と${b.dayLabel ?? "2日目"}の両方で歌った曲` : `${a.dayLabel ?? "1日目"}では歌って、${b.dayLabel ?? "2日目"}では歌わなかった曲`;
      return { status: "answer", intent: "setlistDayCompare", selectedLiveId: show.key, text: `${show.title}の${label}は、${rows.length}曲です${rows.length && rows.length <= 12 ? `：${rows.map((item) => `「${item.title}」`).join("・")}` : ""}。`, details: [`曲順の記録で比べました（Overture は数えない）。`], resultSet: rows.length ? makeResultSet("song", `${show.title}の${label}`, rows.map((item) => songItemOf(item.songId, item.title)), "given") : null, evidence: [evidence()], links: [] };
    }
  }
  // 【R18】「2日目だけで歌われた曲」：選んだ日の曲から、同じライブのほかの日（曲順が登録されている公演）でも歌った曲を除く
  if (/だけ|しか/.test(raw) && /(歌|披露|やっ|演奏|曲)/.test(raw) && !/アンコール|本編|オープニング|最後|何曲目|曲目/.test(raw) && perfs.length === 1 && show.perfs.length >= 2 && /(DAY\s*\d|\d日目|初日|最終日|千秋楽|昼|夜|[1１一二2２]部)/i.test(raw)) {
    const songKey = (item) => item.songId ?? normalizeTerm(item.title);
    const others = show.perfs.filter((perf) => perf.id !== perfs[0].id);
    const sung = new Set(others.flatMap((perf) => counted(perf).filter((item) => item.order > 0).map(songKey)));
    const seen = new Set();
    const rows = counted(perfs[0]).filter((item) => item.order > 0 && !sung.has(songKey(item)) && !seen.has(songKey(item)) && seen.add(songKey(item)));
    const day = perfs[0].dayLabel ?? formatDate(perfs[0].date);
    const otherLabel = others.map((perf) => perf.dayLabel ?? formatDate(perf.date)).join("・");
    if (!rows.length) return { status: "answer", intent: "setlistDayOnly", selectedLiveId: show.key, subjectPerfId: perfs[0].id, text: `${show.title}の${day}だけで歌われた曲はありません（${otherLabel}でもすべて歌われています・曲順の記録）。`, details: [], resultSet: null, evidence: [evidence()], links: [] };
    return {
      status: "answer",
      intent: "setlistDayOnly",
      selectedLiveId: show.key,
      subjectPerfId: perfs[0].id,
      text: `${show.title}の${day}だけで歌われた曲（${otherLabel}では歌っていない曲）は、${rows.length}曲です：${rows.map((item) => `「${item.title}」`).join("・")}。`,
      details: rows.map((item) => `${day} ${item.order}曲目：「${item.title}」`),
      resultSet: makeResultSet("song", `${show.title}の${day}だけの曲`, rows.map((item) => songItemOf(item.songId, item.title, perfs[0].date)), "given"),
      answerSongId: rows.length === 1 ? rows[0].songId ?? null : null,
      evidence: [evidence()],
      links: [],
      checks: [`${otherLabel}の曲順と比べた`],
    };
  }
  const generic = genericSongFilter(show, perfs, raw);
  if (generic) return generic;
  const asksFirst = /初披露|初めて(歌|披露|やっ)|はじめて(歌|披露|やっ)/.test(raw);
  // 【2026-12-15 v452 data】卒業コンサートの題名に入っている人（「佐竹のん乃卒業コンサートで野口衣織がセンターの曲」の佐竹のん乃）は、ライブを選ぶための名前。センターの条件に入れない
  const namesForCenter = memberNames.length > 1 ? memberNames.filter((name) => !show.title.includes(name)) : memberNames;
  const centerNames = /センター/.test(raw) && !/センターは誰|センター誰|誰がセンター|センターって誰/.test(raw) ? namesForCenter : [];
  const workNumber = Number(/(\d{1,2})(st|nd|rd|th|枚目)\s*シングル/i.exec(raw)?.[1] ?? 0) || null;
  const single = workNumber ? SINGLE_WORKS.find((work) => work.number === workNumber) : null;
  const category = /表題曲/.test(raw) ? "表題曲" : /ユニット曲/.test(raw) ? "ユニット曲" : null;
  const otherGroup = /≠ME|≒JOY|ノイミー|ニアジョイ|AKB48|SKE48|NMB48|HKT48|NGT48|乃木坂46|欅坂46|櫻坂46|日向坂46|モーニング娘/i.exec(raw)?.[0] ?? null;
  // ソロで歌ったメンバー（「5周年のコンサートでソロ曲を歌ったメンバーは？」）：その日の歌唱の注記で
  const asksSolo = /ソロ/.test(raw) && /誰|メンバー|人/.test(raw);
  if (asksSolo) {
    const rows = [];
    perfs.forEach((perf) => counted(perf).filter((item) => item.order > 0).forEach((item) => {
      const note = (item.note ?? "").replace(/（.*?）/g, "");
      const soloSinger = /ソロ[：:]\s*([^、・,\s]+)/.exec(note)?.[1] ?? /^([^、・,\s]+?)ソロ/.exec(note)?.[1] ?? (/^歌唱：/.test(note) && !/[、・,]/.test(note) ? note.replace(/^歌唱：/, "") : null);
      if (soloSinger) rows.push({ perf, item, singer: soloSinger });
    }));
    const scope = `${show.title}（曲順が登録されている${perfs.length}公演）`;
    if (!rows.length) return { status: "notFound", intent: "setlistSolo", reason: "noData", selectedLiveId: show.key, text: `${scope}の曲順の記録には、ソロで歌った記録がありません。`, details: [], evidence: [evidence()], links: [] };
    return { status: "answer", intent: "setlistSolo", selectedLiveId: show.key, text: `${scope}でソロで歌ったのは、${[...new Set(rows.map((row) => row.singer))].join("・")}です。`, details: rows.map((row) => `${row.perf.dayLabel ?? formatDate(row.perf.date)} ${row.item.order}曲目「${row.item.title}」：${row.singer}`), evidence: [evidence()], links: [] };
  }
  if (!asksFirst && !centerNames.length && !single && !category && !otherGroup) return null;
  const perfIds = new Set(perfs.map((perf) => perf.id));
  const rows = [];
  // 【v450 decide・本人の判断】「ユニット曲」にソロ曲（歌唱メンバーが1人の曲）は含めない。除いたソロ曲は答えの終わりに名前だけ添える
  const soloExcluded = category === "ユニット曲" && !/ソロ/.test(raw);
  const soloLeftOut = [];
  perfs.forEach((perf) => counted(perf).filter((item) => item.order > 0).forEach((item) => {
    const song = item.songId ? SONG_BY_ID.get(item.songId) : null;
    if (otherGroup) {
      // ほかのグループの曲（カバー）：曲順の行の注記か、題名の「（オリジナル：AKB48）」に、そのグループの名前があるもの
      const groupPattern = new RegExp(otherGroup.replace(/ノイミー/, "≠ME").replace(/ニアジョイ/, "≒JOY").replace(/[≠≒]/g, (c) => `\\${c}`), "i");
      if (!groupPattern.test(`${item.note ?? ""} ${item.title}`)) return;
    } else if (!song) return;
    if (asksFirst && (!song || !perfIds.has(firstPerfOfSong.get(song.id)))) return;
    if (centerNames.length && !centerNames.every((name) => (song?.center ?? []).includes(name))) return;
    if (single && song?.workId !== single.workId) return;
    if (category && song?.category !== category) return;
    if (rows.some((row) => (row.song?.id ?? row.item.title) === (song?.id ?? item.title))) return;
    if (soloExcluded && (song?.members ?? []).length === 1) {
      if (!soloLeftOut.some((left) => left.song.id === song.id)) soloLeftOut.push({ song, item });
      return;
    }
    rows.push({ perf, item, song });
  }));
  const conditions = [asksFirst ? "初披露" : null, centerNames.length ? `センター ${centerNames.join("・")}` : null, single ? `${workNumber}枚目のシングル「${single.title}」の曲` : null, category, otherGroup ? `${otherGroup}の曲（カバー）` : null].filter(Boolean);
  const scope = `${show.title}（曲順が登録されている${perfs.length}公演${perfs.length > 1 ? `：${perfs.map((perf) => perf.dayLabel ?? formatDate(perf.date)).join("・")}` : ""}）`;
  const handled = [asksFirst ? "firstPerformance" : null, otherGroup ? "otherGroup" : null].filter(Boolean);
  // 初披露の注記がある曲だけを答えるとき（noted）は、除いたソロ曲も注記のある曲だけを書く
  const notedFirst = asksFirst && rows.some((row) => /初披露/.test(row.item.note ?? ""));
  const soloShown = soloLeftOut.filter((left) => !notedFirst || /初披露/.test(left.item.note ?? ""));
  const soloNote = soloShown.length ? `ソロ曲の${soloShown.map((left) => `「${left.song.title}」`).join("・")}は、ユニット曲に数えていません。` : "";
  if (!rows.length) return { status: "notFound", intent: "setlistSongFilter", reason: "noData", handled, selectedLiveId: show.key, text: `${scope}で、「${conditions.join("・")}」に当てはまる曲の記録はありません。${soloNote}`, details: asksFirst ? ["初披露は、曲順が登録されている公演の中でいちばん早い披露で判断しています（登録の無い公演で先に歌った可能性があります）。"] : [], evidence: [evidence()], links: [], checks: conditions.map((entry) => `条件：${entry}`) };
  const showCenter = /センター/.test(raw);
  // センターのプロフィール（「初披露された曲のセンターの出身地は？」）
  const centerAttr = /センター.{0,4}(出身|地元)/.test(raw) ? "birthplace" : /センター.{0,4}(誕生日)/.test(raw) ? "birthday" : /センター.{0,4}(血液型)/.test(raw) ? "bloodType" : null;
  const named = (list) => list.map((row) => `「${row.item.title}」${showCenter && row.song?.center?.length ? `（センター ${row.song.center.join("・")}）` : ""}`).join("・");
  // 初披露：曲順の記録に「初披露」と書かれた曲（公式・報道）を先に。ほかは「登録の公演の中で最初の披露」と分けて書く（推し量りを確定のように言わない）
  const noted = asksFirst ? rows.filter((row) => /初披露/.test(row.item.note ?? "")) : [];
  const inferred = asksFirst && noted.length ? rows.filter((row) => !noted.includes(row)) : [];
  const main = noted.length ? noted : rows;
  return {
    status: "answer",
    intent: "setlistSongFilter",
    handled,
    selectedLiveId: show.key,
    text: noted.length
      ? `${scope}で初披露された${category === "ユニット曲" ? "ユニット曲" : "曲"}は、曲順の記録の注記（公式・報道）では${noted.length}曲です：${named(noted)}。${soloNote}`
      : `${scope}で、「${conditions.join("・")}」に当てはまる曲は${rows.length}曲です${asksFirst ? "（曲順が登録されている公演の中で、ここが最初の披露）" : ""}：${named(rows)}。${soloNote}`,
    details: [...(centerAttr ? main.flatMap((row) => (row.song?.center ?? []).map((name) => MEMBERS_FOR_SETLIST.find((member) => member.name === name)).filter(Boolean).map((member) => `「${row.item.title}」のセンター ${member.name}：${centerAttr === "birthplace" ? `${member.birthplace ?? "登録なし"}出身` : centerAttr === "birthday" ? member.birthday ?? "登録なし" : member.bloodType ?? "登録なし"}`)) : []), ...main.slice(0, 10).map((row) => `${row.perf.dayLabel ?? formatDate(row.perf.date)} ${row.item.order}曲目：「${row.item.title}」${row.item.note ? `（${row.item.note}）` : ""}`), inferred.length ? `このほか、曲順が登録されている公演の中ではここが最初の披露（初披露の注記なし）：${inferred.map((row) => `「${row.item.title}」`).join("・")}` : null, asksFirst && !noted.length ? "初披露は、曲順が登録されている公演の中でいちばん早い披露で判断しています（登録の無い公演で先に歌った可能性があります）。" : null].filter(Boolean),
    // 【R18】答えの一覧は答えの曲だけ（「このほか」の補足の曲は入れない。次の「その中で」にも使わない）
    resultSet: makeResultSet("song", `${show.title}の「${conditions.join("・")}」の曲`, main.filter((row) => row.song).map((row) => ({ type: "song", id: row.song.id, label: row.song.title, date: row.song.releaseDate, search: normalizeTerm(`${row.song.title} ${(row.song.center ?? []).join(" ")}`), memberIds: [], center: row.song.center ?? [], songId: row.song.id })), "given"),
    // 答えの中心の曲が1曲なら、その曲を「前の答えの曲」にする（「その曲のセンターって？」）
    answerSongId: main.length === 1 ? main[0].song?.id ?? null : null,
    evidence: [evidence()],
    links: [],
    checks: conditions.map((entry) => `条件：${entry}`),
  };
}

// 曲の補足（センター・その日の歌唱）。「7曲目は誰センター？」「それ誰が歌ったの？」
function songNote(item) {
  const song = item.songId ? SONG_BY_ID.get(item.songId) : null;
  const center = song?.center?.length ? `センター：${song.center.join("・")}` : null;
  return [center, item.note ? `この日：${item.note}` : null].filter(Boolean).join("／");
}

// 【R16】公演（1つ以上）が決まったあとの答え（全曲・部分・何曲目・ユニット）。会話の続き（選んだライブ）からも使う
export function answerSetlistForPerformances(list, raw, today) {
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
  const selectedLiveId = showKeyOf(perf);
  const others = list.slice(1);
  const songs = counted(perf).filter((item) => item.order > 0);
  // 【R15】「ユニットでやった曲」「メドレー」：その形の曲だけ
  const formAsked = /ユニット|ソロで/.test(raw) ? "unit" : /メドレー/.test(raw) ? "medley" : null;
  const soloOnly = formAsked === "unit" && /ソロ/.test(raw) && !/ユニット/.test(raw);
  if (formAsked) {
    // 【R18】「ソロで歌われた曲」：注記の歌った人が1人（注記が無ければ、曲の歌唱メンバーが1人）の曲だけ
    const items = perf.items.filter((item) => item.form === formAsked && item.order > 0 && !item.referenceOnly).filter((item) => !soloOnly || (item.note ? singersInNote(item.note).length === 1 : (SONGS.find((song) => song.id === item.songId)?.members ?? []).length === 1));
    return {
      status: items.length ? "answer" : "notFound",
      intent: "setlistForm",
      subjectPerfId: perf.id,
      selectedLiveId,
      resultSet: items.length ? makeResultSet("song", `${perfLabel(perf)}の${formAsked === "unit" ? "ユニット・ソロ" : "メドレー"}の曲`, setlistSongItems({ ...perf, items }), "given") : null,
      text: items.length ? `${perfLabel(perf)}（${formatDate(perf.date)}）で${formAsked === "unit" ? "ユニット・ソロ" : "メドレー"}として披露した曲は、${items.map((item) => `「${item.title}」`).join("・")}です。` : `${perfLabel(perf)}の曲順には、${formAsked === "unit" ? "ユニット・ソロ" : "メドレー"}の記録がありません。`,
      details: items.filter((item) => item.note).map((item) => `「${item.title}」：${item.note}`),
      evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
      links: [],
    };
  }
  // 【R14】「アンコールは？」「本編は？」：その部分の曲だけ
  // 【R18】「アンコールはWアンコールも入れて何曲？」：アンコールと Wアンコールを合わせる
  const withDouble = /(Wアンコール|ダブルアンコール)(も|を)?(入れ|含め|込み|合わせ)/.test(raw);
  const sectionAsked = withDouble ? "encore" : /Wアンコール|ダブルアンコール/.test(raw) ? "double-encore" : /アンコール/.test(raw) ? "encore" : /本編/.test(raw) ? "main" : /オープニング/.test(raw) && !/曲/.test(raw) ? "opening" : null;
  const inSectionOf = (day) => day.items.filter((item) => (item.section === sectionAsked || (withDouble && item.section === "double-encore")) && item.order > 0);
  // 【R18】「アンコールで何曲歌った？」：その日の部分の曲数
  if (sectionAsked && /何曲/.test(raw) && (!others.length || /DAY|日目|最終日|初日/i.test(raw))) {
    const items = inSectionOf(perf);
    if (items.length) return { status: "answer", intent: "setlistSectionCount", handled: withDouble ? ["negation"] : [], subjectPerfId: perf.id, selectedLiveId, text: `${perfLabel(perf)}（${formatDate(perf.date)}）の${SETLIST_SECTION_LABELS[sectionAsked]}${withDouble ? "（Wアンコールを含む）" : ""}は${items.length}曲です：${items.map((item) => `「${item.title}」`).join("・")}。`, resultSet: makeResultSet("song", `${perfLabel(perf)}の${SETLIST_SECTION_LABELS[sectionAsked]}`, songItems(items.map((item) => SONGS.find((song) => song.id === item.songId)).filter(Boolean)), "given"), details: [], evidence: [evidence()], links: [] };
  }
  // 【R18】「2日間で、どっちの日もアンコールで歌われた曲は？」：全部の日のその部分に入っている曲
  if (sectionAsked && others.length && /(どっちの日も|どちらの日も|両方の日|両日|2日間とも|2日とも|二日とも)/.test(raw)) {
    const days = [perf, ...others];
    const lists = days.map((day) => inSectionOf(day).map((item) => item.songId ?? item.title));
    const common = (inSectionOf(days[0])).filter((item) => lists.every((list) => list.includes(item.songId ?? item.title)));
    return { status: common.length ? "answer" : "notFound", intent: "setlistSectionCommon", reason: common.length ? undefined : "noData", handled: ["both"], selectedLiveId, text: common.length ? `${perf.title}で、${days.length}日とも${SETLIST_SECTION_LABELS[sectionAsked]}で歌われた曲は、${common.map((item) => `「${item.title}」`).join("・")}です。` : `${perf.title}で、${days.length}日とも${SETLIST_SECTION_LABELS[sectionAsked]}で歌われた曲は、曲順の記録にはありません。`, details: days.map((day) => `${day.dayLabel ?? formatDate(day.date)}：${inSectionOf(day).map((item) => `「${item.title}」`).join("・") || "記録なし"}`), evidence: [evidence()], links: [] };
  }
  const position = positionAsked(raw);
  // 【v445】「8曲目と9曲目を歌ったメンバーは？」：2つ以上の曲順をまとめて答える（歌った人を聞いたら、ユニット・ソロの歌唱メンバーも）
  const orders = [...new Set([...String(raw).normalize("NFKC").matchAll(/(\d+)曲目/g)].map((m) => Number(m[1])))];
  if (orders.length >= 2 && !sectionAsked && !others.length) {
    const rows = orders.map((order) => perf.items.find((entry) => entry.order === order));
    if (rows.every(Boolean)) {
      const asksWho = /誰|だれ|メンバー|歌った人|歌ってる人|歌っている人/.test(raw);
      // その日に歌った人は、曲順の記録の「歌唱：〜」「ソロ：〜」を優先（ソロ曲の交換などで曲の登録と違う日がある）。無ければ曲の歌唱メンバー
      const singersOf = (row) => {
        const noted = /(?:歌唱|ソロ)：([^（(]+)/.exec(row.note ?? "")?.[1]?.split(/[、・,]/).map((name) => name.trim()).filter((name) => MEMBERS_FOR_SETLIST.some((member) => member.name === name)) ?? [];
        if (noted.length) return noted;
        return row.songId ? SONG_BY_ID.get(row.songId)?.members ?? [] : [];
      };
      const names = [...new Set(rows.flatMap(singersOf))];
      const members = names.map((name) => MEMBERS_FOR_SETLIST.find((member) => member.name === name)).filter(Boolean);
      const lines = rows.map((row) => `${row.order}曲目「${row.title}」${asksWho ? `（${singersOf(row).length ? singersOf(row).join("・") : "歌唱メンバーの登録なし（全員曲など）"}）` : ""}`);
      return {
        status: "answer",
        intent: "setlistPosition",
        subjectPerfId: perf.id,
        selectedLiveId,
        text: `${perfLabel(perf)}（${formatDate(perf.date)}）の${lines.join("・")}です。${asksWho && members.length ? `この日の歌唱は${members.map((member) => member.name).join("・")}です。` : ""}`,
        resultSet: asksWho && members.length ? makeResultSet("member", `${perfLabel(perf)}の${orders.join("・")}曲目を歌ったメンバー`, members.map((member) => ({ type: "member", id: member.id, label: member.name, date: member.birthday, search: normalizeTerm(member.name), memberIds: [member.id] })), "given")
          : makeResultSet("song", `${perfLabel(perf)}の${orders.join("・")}曲目`, setlistSongItems({ ...perf, items: rows }), "given"),
        details: asksWho ? [] : rows.map((row) => songNote(row)).filter(Boolean),
        evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
        links: [{ label: `「${perfLabel(perf)}」のセットリストを見る`, target: { kind: "liveHub", view: "setlistDetail", liveId: perf.liveId ?? null, performanceId: perf.id } }],
      };
    }
  }
  // 【R16】部分の中の何曲目・最後（「アンコールの1曲目」「本編のラスト」）：その部分の中で数える
  if (sectionAsked && position && !others.length) {
    const inSection = perf.items.filter((item) => item.section === sectionAsked && item.order > 0);
    const item = position.kind === "last" ? inSection.at(-1) : inSection[position.order - 1];
    if (!item) return { status: "notFound", intent: "setlistPosition", reason: "noData", subjectPerfId: perf.id, selectedLiveId, text: `${perfLabel(perf)}の曲順には、${SETLIST_SECTION_LABELS[sectionAsked]}の${position.kind === "last" ? "最後" : `${position.order}曲目`}の記録がありません。`, details: [], evidence: [evidence()], links: [] };
    const note = songNote(item);
    return {
      status: "answer",
      intent: "setlistPosition",
      subjectPerfId: perf.id,
      selectedLiveId,
      answerSongId: item.songId ?? null,
      setlistItem: { perfId: perf.id, order: item.order },
      text: `${perfLabel(perf)}（${formatDate(perf.date)}）の${SETLIST_SECTION_LABELS[sectionAsked]}の${position.kind === "last" ? "最後の曲" : `${position.order}曲目`}は「${item.title}」です（全体の${item.order}曲目）${item.referenceOnly ? "（ファンの資料のみ）" : ""}。`,
      details: [note || null].filter(Boolean),
      evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
      links: [],
    };
  }
  if (sectionAsked && others.length && !/DAY|日目|最終日|初日/i.test(raw)) {
    const rowsByDay = [perf, ...others].map((day) => ({ day, items: day.items.filter((item) => item.section === sectionAsked && item.order > 0) }));
    // 【R18】日によってその部分の曲が違うなら、どの日か確かめる（「国立競技場のライブ、アンコールで何歌った？」）。全部の日で同じなら、まとめて答える
    const keyOf = (row) => row.items.map((item) => item.songId ?? item.title).join("|");
    const withItems = rowsByDay.filter((row) => row.items.length);
    const bothDays = /両方|どっちの日も|どちらの日も|両日|2日間とも|2日とも|二日とも|どっちも|どちらも|だけ|しか|違い|ちがい|比べ/.test(raw);
    if (!bothDays && withItems.length >= 2 && new Set(withItems.map(keyOf)).size >= 2 && /何|どの曲|どんな曲|教えて|は[？?]?$/.test(raw)) {
      return {
        status: "candidates",
        intent: "setlistSection",
        selectedLiveId,
        text: `${perf.title}は、曲順が登録されている公演が${rowsByDay.length}つあり、${SETLIST_SECTION_LABELS[sectionAsked]}の曲が公演によって違います。どの公演のことですか？`,
        details: [],
        candidates: rowsByDay.map(({ day }) => ({ label: dayCandidateLabel(day), question: `${day.title} ${day.dayLabel ?? ""}の${SETLIST_SECTION_LABELS[sectionAsked]}`.replace(/\s+/g, " "), rerun: raw, bind: { type: "perf", id: day.id }, date: day.date })),
        evidence: [evidence()],
        links: [],
      };
    }
    return {
      status: rowsByDay.some((row) => row.items.length) ? "answer" : "notFound",
      intent: "setlistSection",
      subjectPerfId: perf.id,
      selectedLiveId,
      text: `${perf.title}の${SETLIST_SECTION_LABELS[sectionAsked]}です（曲順が登録されている${rowsByDay.length}日分）。`,
      details: rowsByDay.map(({ day, items }) => `${day.dayLabel ?? formatDate(day.date)}（${formatDate(day.date)}）：${items.length ? items.map((item) => `「${item.title}」`).join("・") : "記録なし"}`),
      evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
      links: [],
    };
  }
  if (sectionAsked) {
    const items = perf.items.filter((item) => item.section === sectionAsked && item.order > 0);
    return {
      status: items.length ? "answer" : "notFound",
      intent: "setlistSection",
      subjectPerfId: perf.id,
      selectedLiveId,
      // 1曲だけなら、その曲を「前の答えの曲」にする（「それって何のシングル？」）
      answerSongId: items.length === 1 ? items[0].songId ?? null : null,
      setlistItem: items.length === 1 ? { perfId: perf.id, order: items[0].order } : null,
      resultSet: items.length > 1 ? makeResultSet("song", `${perfLabel(perf)}の${SETLIST_SECTION_LABELS[sectionAsked]}の曲`, setlistSongItems({ ...perf, items }), "given") : null,
      text: items.length ? `${perfLabel(perf)}（${formatDate(perf.date)}）の${SETLIST_SECTION_LABELS[sectionAsked]}は、${items.map((item) => `「${item.title}」`).join("・")}です。` : `${perfLabel(perf)}の曲順には、${SETLIST_SECTION_LABELS[sectionAsked]}の記録がありません。`,
      details: [],
      evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
      links: [],
    };
  }
  if (position && others.length && !sectionAsked) {
    // 【R18】日（部）を言わない「何曲目」：公演ごとに曲が違えば、どの日かを確かめる（同じなら、そのまま答えて全部の日で同じと書く）
    const pickItem = (day) => (position.kind === "last" ? day.items.filter((entry) => entry.order > 0).at(-1) : day.items.find((entry) => entry.order === position.order));
    const byDay = [perf, ...others].map((day) => ({ day, item: pickItem(day) }));
    const titles = new Set(byDay.map((row) => row.item?.title ?? "（記録なし）"));
    if (titles.size > 1) {
      return {
        status: "candidates",
        intent: "setlistPosition",
        text: `${perf.title}は、曲順が登録されている公演が${byDay.length}つあり、${position.kind === "last" ? "最後の曲" : `${position.order}曲目`}が公演によって違います。どの公演のことですか？`,
        details: [],
        candidates: byDay.map(({ day }) => ({ label: dayCandidateLabel(day), question: `${day.title} ${day.dayLabel ?? ""}の${position.kind === "last" ? "最後の曲" : `${position.order}曲目`}`.replace(/\s+/g, " "), rerun: raw, bind: { type: "perf", id: day.id }, date: day.date })),
        evidence: [evidence()],
        links: [],
      };
    }
  }
  if (position) {
    // 【R26】最後の曲は、公式・報道で確かめられた曲順の最後（ファンの資料にしか無い行は答えにせず、詳しくに書く）
    const lastAny = position.kind === "last" ? perf.items.filter((entry) => entry.order > 0).at(-1) : null;
    const item = position.kind === "last" ? (perf.items.filter((entry) => entry.order > 0 && !entry.referenceOnly).at(-1) ?? lastAny) : perf.items.find((entry) => entry.order === position.order);
    const referenceAfter = position.kind === "last" && lastAny?.referenceOnly && item && item !== lastAny ? lastAny : null;
    if (item) {
      const note = songNote(item);
      return {
        status: "answer",
        intent: "setlistPosition",
        subjectPerfId: perf.id,
        selectedLiveId,
        answerSongId: item.songId ?? null,
        setlistItem: { perfId: perf.id, order: item.order },
        text: `${perfLabel(perf)}（${formatDate(perf.date)}）の${position.kind === "last" ? "最後の曲" : `${position.order}曲目`}は「${item.title}」です${item.referenceOnly ? "（ファンの資料のみ）" : ""}${/センター|誰が|だれが/.test(raw) && note ? `（${note}）` : ""}。`,
        // 【R24】1曲を聞いた答えには、曲順の全体（本編の全部の曲）を並べない（答えの曲が埋もれる）。全体は［セットリストを見る］で開ける
        details: [referenceAfter ? `※ファンの資料では、このあとに「${referenceAfter.title}」（${referenceAfter.order}曲目）があります（公式・報道では確かめられていない行です）。` : null, note || null].filter(Boolean),
        coverage: setlistLines(perf).slice(0, 1),
        candidates: others.map((other) => ({ label: `${perfLabel(other)}のセトリ`, question: `${other.title} ${other.dayLabel ?? ""}のセトリ`.replace(/\s+/g, " ") })),
        evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
        links: [{ label: `「${perfLabel(perf)}」のセットリストを見る`, target: { kind: "liveHub", view: "setlistDetail", liveId: perf.liveId ?? null, performanceId: perf.id } }],
      };
    }
  }
  // 【R18】セトリそのものを聞いていない質問（「〜で何て名前で披露された？」「誰が歌った？」「だけ」「以外」）に、セトリ全体を出さない
  // 日・部だけの短い続き（「2日目は？」「じゃあ1日目は？」）は、その日のセトリを聞いている
  const shortDay = normalizeTerm(raw).length <= 12 && !/誰|いつ|どこ|何て|なんて|何回/.test(raw);
  const asksWholeList = shortDay || /セトリ|セットリスト|曲順|演目|全曲|全部の曲|(何|なに)を?(歌|やっ|披露)|歌った曲|やった曲|披露した曲|何曲/.test(raw);
  // 【R18】「Overtureを除くと何曲？」：Overture は、もともと曲の数に入れていない（除く条件として扱える）
  const overtureExcluded = /(Overture|オーバーチュア|序曲)(を|は)?(除|抜)/i.test(raw);
  const specific = /名前で|タイトルで|何て|なんて|誰が|だれが|誰と|何回|何度|だけ|以外|除|初めて|一緒|共演|コラボ|理由|なぜ|どうして/.test(raw.replace(/(Overture|オーバーチュア|序曲)(を|は)?(除(くと|いて|いた|く)|抜(くと|いて|き))/gi, " "));
  if (!asksWholeList || specific) {
    return { status: "notFound", intent: "droppedCondition", reason: "partialCondition", subjectPerfId: perf.id, selectedLiveId, text: `${perfLabel(perf)}（${formatDate(perf.date)}）について、聞かれたこと（${raw.replace(/[？?]$/, "").slice(0, 30)}）を確かめる仕組みが無いため、セットリスト全体では答えません。`, details: [`セットリストを見るときは「${perf.title}のセトリ」と聞いてください。`], evidence: [evidence()], links: [] };
  }
  return {
    status: "answer",
    intent: "setlist",
    subjectPerfId: perf.id,
    selectedLiveId,
    resultSet: makeResultSet("song", `${perfLabel(perf)}の曲`, setlistSongItems(perf), "given"),
    handled: overtureExcluded ? ["negation"] : [],
    text: `${perfLabel(perf)}（${formatDate(perf.date)}${perf.venue ? `・${perf.venue}` : ""}）のセットリストは${songs.length}曲です${overtureExcluded || perf.items.some((item) => item.order === 0) ? "（Overture は数えていません）" : ""}。`,
    details: [...setlistLines(perf), ...(perf.dayNote ? [`補足：${perf.dayNote}`] : [])],
    candidates: others.map((other) => ({ label: `${perfLabel(other)}のセトリ`, question: `${other.title} ${other.dayLabel ?? ""}のセトリ`.replace(/\s+/g, " ") })),
    evidence: [{ ...evidence(), urls: (perf.sources ?? []).map((source) => source.url).slice(0, 2) }],
    links: perf.liveId ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: perf.liveId } }] : [],
  };
}

function answerSongPerformances(song, raw) {
  // 【R16】「アンコールで歌ったライブ」：その部分で歌った公演だけ（部分の条件を捨てない）
  const section = /Wアンコール|ダブルアンコール/.test(raw) ? ["double-encore"] : /アンコール/.test(raw) ? ["encore", "double-encore"] : /本編/.test(raw) ? ["main"] : null;
  const hits = SETLIST_PERFORMANCES.filter((perf) => counted(perf).some((item) => item.songId === song.id && (!section || section.includes(item.section)))).sort((a, b) => a.date.localeCompare(b.date));
  const scope = `セットリストが登録されている${SETLIST_PERFORMANCES.length}公演の中で${section ? `（${section[0] === "main" ? "本編" : section.length === 1 ? "Wアンコール" : "アンコール"}で歌ったもの）` : ""}`;
  if (!hits.length) {
    // 【R18】曲順の記録に無くても、曲の説明に初披露の記録（日付と場所）があれば、それを答える（「宝物はグリーン」：初ソロコンサートで披露）
    const firstSentence = !section && /初めて|はじめて|初披露|最初/.test(raw) ? (String(song.description ?? "").match(/[^。]*。|[^。]+$/g) ?? []).find((part) => /披露/.test(part) && /\d{4}年\d{1,2}月\d{1,2}日/.test(part)) : null;
    if (firstSentence) {
      const date = /(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(firstSentence);
      const iso = date ? `${date[1]}-${date[2].padStart(2, "0")}-${date[3].padStart(2, "0")}` : null;
      // その日の、歌った人の個人活動の記録（ソロコンサートなど）があれば、参照にする（「その会場は？」）
      const singerIds = (song.members ?? []).map((name) => MEMBERS_FOR_SETLIST.find((member) => member.name === name)?.id).filter(Boolean);
      // 【v463 info11】歌の無い個人イベント（memberEvent。サイン会・トークなど）は、曲を披露した公演として指さない
      const activity = iso ? MEMBER_ACTIVITIES.find((entry) => entry.startDate === iso && singerIds.includes(entry.memberId) && !entry.memberEvent) : null;
      // 会場を聞かれたら、その公演の記録の会場の文を先に書く
      const venueSentence = activity && /会場|どこ/.test(raw) ? (String(activity.description ?? "").match(/[^。]*。|[^。]+$/g) ?? []).find((part) => /で開|会場|ホール|ボール|劇場|アリーナ|スタジアム|センター|ドーム/.test(part)) : null;
      return { status: "answer", intent: "songPerformances", handled: ["firstPerformance"], answerSongId: song.id, text: `${venueSentence ? `会場は、「${activity.title}」の記録によると「${venueSentence.trim()}」です。` : ""}「${song.title}」は、${firstSentence.trim()}（曲の説明より。曲順の記録には無い公演です）${activity && !venueSentence ? `その公演は「${activity.title}」です。` : ""}`, refs: [...(iso ? [{ type: "date", id: iso }] : []), ...(activity ? [{ type: "activity", id: activity.id }] : [])], details: [], evidence: [{ label: "楽曲のデータ（曲の説明）", checkedAt: null, urls: [] }], links: [] };
    }
    return { status: "notFound", intent: "songPerformances", reason: "noData", text: `${scope}は、「${song.title}」を披露した記録はありません。`, details: ["登録の無い公演で披露している可能性はあります（すべての公演の曲順は登録していません）。"], evidence: [evidence()], links: [] };
  }
  const first = hits[0];
  const last = hits.at(-1);
  const asksFirst = /初めて|最初|初披露|はじめて/.test(raw);
  const asksCount = /何回|回数|何度/.test(raw);
  const lead = asksFirst
    ? `${scope}、「${song.title}」を初めて披露したのは${formatDate(first.date)}の${perfLabel(first)}${first.venue ? `（${first.venue}）` : ""}です。`
    : asksCount
      ? `${scope}、「${song.title}」は${hits.length}公演で披露されています（${hits.length}回）。`
      : `${scope}、「${song.title}」を最後に披露したのは${formatDate(last.date)}の${perfLabel(last)}です。`;
  // 【R18】1つの公演を答えたとき（初めて・最後）：その公演を選んだことにする（次の「その日の〜」「そのライブの〜」）
  const pickedPerf = asksCount ? null : asksFirst ? first : last;
  return {
    status: "answer",
    intent: "songPerformances",
    subjectPerfId: pickedPerf?.id ?? null,
    selectedLiveId: pickedPerf ? liveShowOfPerformance(pickedPerf.id)?.key ?? null : undefined,
    resultSet: makeResultSet("performance", `「${song.title}」を披露した公演`, performanceItems(hits), "asc"),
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
  // 【R17】「Blu-rayに入る曲は？」：映像商品の収録曲は登録していない（発売前は未発表）。ライブの曲順を代わりに答えない
  if (/(入る|入っている|入ってる|収録(される|されている|曲)?)(曲|内容)|どの曲|何曲入|収録曲/.test(raw)) {
    const { shows } = matchLiveShows(raw.replace(/Blu-?ray|ブルーレイ|DVD|円盤|映像商品|ライブ映像|映像/gi, " "), {});
    const products = shows.length === 1 ? shows[0].videos : [];
    if (products.length) {
      const upcoming = products.some((product) => product.releaseDate > today);
      return { status: "notFound", intent: "liveVideoTracks", reason: upcoming ? "notYet" : "noData", text: `「${products[0].title}」の映像商品に入る曲（収録内容）は、アプリに登録されていません${upcoming ? `（${formatDate(products[0].releaseDate)}発売予定・収録曲はまだ発表されていない可能性があります）` : ""}。`, details: ["ライブの曲順と、映像に入る曲は同じとは限りません。公式の発表を確かめてください。"], evidence: [evidence()] };
    }
  }
  let list = LIVE_VIDEO_PRODUCTS.slice().sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  // 【R16】ライブの名前・会場・周年（「9周年ライブのBlu-ray」「アリーナツアー2024の映像」）：そのライブの映像商品だけ。無ければ「登録されていない」
  const { shows } = matchLiveShows(raw.replace(/Blu-?ray|ブルーレイ|DVD|円盤|映像商品|ライブ映像|映像/gi, " "), {});
  if (shows.length && shows.length <= 3) {
    const products = [...new Set(shows.flatMap((show) => show.videos))].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
    const showName = shows.length === 1 ? `「${shows[0].title}」` : "そのライブ";
    if (!products.length) return { status: "notFound", intent: "liveVideos", reason: "noData", text: `${showName}の映像商品（Blu-ray・DVD）は、アプリに登録されていません（発表されていないか、まだ登録していません）。`, details: ["ほかのライブの映像の発売日を、代わりには答えません。新しい発表は公式サイトを確かめてください。"], evidence: [evidence()], links: [], selectedLiveId: shows.length === 1 ? shows[0].key : undefined };
    list = products;
  }
  // 期間（「2026年4月から今までに発売された」）
  const period = /(20\d{2})年/.test(raw) && /から|以降|まで|今まで/.test(raw) ? periodOf(raw, today) : null;
  if (period) list = list.filter((product) => product.releaseDate >= period.from && product.releaseDate <= period.to);
  if (/発売された|出た|発売済|もう出/.test(raw) && !/出る|予定/.test(raw)) list = list.filter((product) => product.releaseDate <= today);
  // あと何日（1作に決まるとき）
  if (/あと何日|まで何日|何日後/.test(raw) && list.length >= 1) {
    const upcoming = list.filter((product) => product.releaseDate >= today);
    if (upcoming.length === 1) {
      const product = upcoming[0];
      const days = Math.round((Date.parse(`${product.releaseDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
      return { status: "answer", intent: "countdown", text: `「${product.title}」の映像商品の発売（${formatDate(product.releaseDate)}）まで、あと${days}日です（${formatDate(today)}から数えて）。`, details: [product.productCodes ? `商品：${product.productCodes}` : null].filter(Boolean), evidence: [{ label: "ライブの映像商品（公式のディスコグラフィー・商品ページ）", checkedAt: SETLIST_RESEARCHED_AT, urls: [product.sourceUrl].filter(Boolean) }], links: [] };
    }
  }
  if (shows.length || period) {
    if (!list.length) return { status: "notFound", intent: "liveVideos", reason: "noData", text: `${period ? `${period.label}に` : ""}当てはまるライブの映像商品（Blu-ray・DVD）は、アプリに登録されていません。`, details: [], evidence: [evidence()], links: [] };
    return {
      status: "answer",
      intent: "liveVideos",
      text: `${period ? `${period.label}に発売された（発売予定を含む）` : ""}ライブの映像商品は、登録上${list.length}作です：${list.map((product) => `「${product.title}」（${formatDate(product.releaseDate)}${videoReleaseWord(product, today)}）`).join("・")}。`,
      details: list.map((product) => `${formatDate(product.releaseDate)}${videoReleaseWord(product, today)}：${product.title}${product.note ? `（${product.note}）` : ""}`),
      evidence: [{ label: "ライブの映像商品（公式のディスコグラフィー・商品ページ）", checkedAt: SETLIST_RESEARCHED_AT, urls: list.map((product) => product.sourceUrl).filter(Boolean).slice(0, 2) }],
      links: [],
      selectedLiveId: shows.length === 1 ? shows[0].key : undefined,
    };
  }
  // 【R14】公演の名前・会場の言葉（「武道館公演のBlu-ray」）があれば、その商品だけ
  const normalized = normalizeQuestion(raw, { removeGroupName: false });
  const alias = findEventAlias(normalized);
  const words = alias ? alias.matchNorm : normalized.split(/blu-?ray|ぶるーれい|dvd|映像商品|円盤|らいぶ|公演|こんさーと|の|って|は|出てる|ある|発売|教えて|今年|去年|来年|\d{4}年/).filter((chunk) => chunk.length >= 2);
  // 【R15】会場の名前（「国立」）は、ライブの記録の会場から公演を見つけて、その公演の名前で映像商品を探す
  const venueLives = alias ? LIVE_EVENTS.filter((event) => (event.venues ?? []).some((venue) => alias.matchNorm.some((word) => containsWord(normalizeTerm(venue.name), word, alias.notFollowedNorm)))) : [];
  const liveTitleWords = venueLives.map((event) => normalizeTerm(event.title.replace(/^＝LOVE\s*/, "")).slice(0, 14));
  const named = list.filter((product) => words.some((word) => normalizeTerm(product.title).includes(word)) || liveTitleWords.some((word) => normalizeTerm(product.title).includes(word)));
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
    details: shown.map((product) => `${formatDate(product.releaseDate)}${videoReleaseWord(product, today)}：${product.title}`),
    evidence: [{ label: "ライブの映像商品（公式のディスコグラフィー・商品ページ）", checkedAt: SETLIST_RESEARCHED_AT, urls: shown.map((product) => product.sourceUrl).filter(Boolean).slice(0, 2) }],
    links: [],
  };
}

// 期間（js/qaConditions.js の extractQaPeriod と同じ考え。循環を避けるため、ここでは年月と「から・まで」だけ）
function periodOf(raw, today) {
  const ym = /(20\d{2})年\s*(\d{1,2})?月?/.exec(raw);
  if (!ym) return null;
  const from = `${ym[1]}-${ym[2] ? String(Number(ym[2])).padStart(2, "0") : "01"}-01`;
  const untilNow = /今まで|今日まで|現在まで/.test(raw);
  if (/から|以降/.test(raw)) return { from, to: untilNow ? today : "9999-12-31", label: `${ym[1]}年${ym[2] ? `${Number(ym[2])}月` : ""}${untilNow ? "から今日まで" : "以降"}` };
  return null;
}

// 【R18】曲順の記録の注記から、その日に歌った人（メンバー）を取り出す
// 「歌唱：大谷映美里（シナモンと共演）」「メンバーセレクト楽曲：佐々木舞香が歌唱（髙松瞳のソロ曲。PR TIMES）」「佐々木舞香（野口衣織のソロ曲を交換して歌唱）」
export function singersInNote(note) {
  const text = String(note ?? "").normalize("NFKC");
  if (!text) return [];
  return MEMBERS_FOR_SETLIST.filter((member) => {
    const at = text.indexOf(member.name);
    if (at < 0) return false;
    // 「〜のソロ曲」「〜の曲」「〜と交換」：持ち主・相手で、その日に歌った人ではない
    return !new RegExp(`${member.name}(さん)?(の(ソロ曲|曲|楽曲|パート)|と(交換|入れ替))`).test(text);
  }).map((member) => member.id);
}

// 【R18】ソロ曲を、持ち主ではないメンバーがライブで歌った記録（「6周年のDAY1で、野口衣織のソロ曲を代わりに歌ったのは誰？」「さっきのソロ曲、ライブで別のメンバーが歌ったことある？」）
// 曲順の記録の注記に、その日に歌った人として持ち主以外のメンバーの名前があるものだけ。注記が無い・歌唱メンバーが未確認の公演は数えない
export function answerSoloCovers(songs, perfs) {
  const solos = songs.filter((song) => (song.members ?? []).length === 1);
  if (!solos.length) return null;
  const nameOf = (id) => MEMBERS_FOR_SETLIST.find((member) => member.id === id)?.name ?? id;
  const rows = perfs.flatMap((perf) => perf.items.filter((item) => solos.some((song) => song.id === item.songId)).map((item) => {
    const song = solos.find((entry) => entry.id === item.songId);
    const singers = singersInNote(item.note).map(nameOf).filter((name) => name !== song.members[0]);
    return { perf, item, song, singers };
  })).filter((row) => row.singers.length).sort((a, b) => String(a.perf.date).localeCompare(String(b.perf.date)));
  const what = solos.map((song) => `${song.members[0]}のソロ曲「${song.title}」`).join("・");
  if (!rows.length) return { status: "notFound", intent: "soloCover", reason: "noData", handled: ["negation"], text: `曲順が登録されている公演の記録では、${what}を${solos[0].members[0]}以外のメンバーが歌った記録はありません。`, details: ["歌った人は、曲順の記録の注記に書かれている公演だけで調べています。"] };
  const singerNames = [...new Set(rows.flatMap((row) => row.singers))];
  return {
    status: "answer",
    intent: "soloCover",
    handled: ["negation"],
    text: `${what}を${solos[0].members[0]}の代わりに歌ったのは、${rows.map((row) => `${formatDate(row.perf.date)}の${perfLabel(row.perf)}で${row.singers.join("・")}`).join("、")}です（曲順の記録の注記から）。`,
    details: rows.map((row) => `${perfLabel(row.perf)} ${row.item.order}曲目「${row.item.title}」：${row.item.note}`).slice(0, 4),
    answerMemberIds: MEMBERS_FOR_SETLIST.filter((member) => singerNames.includes(member.name)).map((member) => member.id),
    subjectPerfId: rows.length === 1 ? rows[0].perf.id : undefined,
    selectedLiveId: rows.length === 1 ? liveShowOfPerformance(rows[0].perf.id)?.key : undefined,
    answerDate: rows.length === 1 ? rows[0].perf.date : undefined,
    refs: rows.map((row) => ({ type: "performance", id: row.perf.id })),
    evidence: [{ label: "ライブのセットリスト（曲順の記録の注記）", checkedAt: SETLIST_RESEARCHED_AT ?? null, urls: [] }],
  };
}

// 入口。parsed：js/qaEngine.js の parseQuestion の結果
export function answerSetlistQuestion(parsed, today, { song = null, year = null, memberNames = [] } = {}) {
  const raw = parsed.raw.normalize("NFKC");
  if (!song && VIDEO_WORDS.test(raw) && /ライブ|コンサート|公演/.test(raw) && !/特典/.test(raw)) return answerLiveVideos(year ?? parsed.year, raw, today);
  // 【R16】「ライブ映像」「（ライブの名前）の映像」の発売（CD の特典映像・MV ではない）
  if (!song && !/特典|MV|ミュージックビデオ|メイキング|CD/.test(raw) && (/ライブ映像|ライブの映像/.test(raw) || (/映像/.test(raw) && /いつ|発売|出た|出る|なって|ある/.test(raw) && matchLiveShows(raw.replace(/映像/g, " "), {}).shows.length))) return answerLiveVideos(year ?? parsed.year, raw, today);
  // 【R14】「次に出るライブ映像は？」：これから発売のライブの映像商品（CD の特典映像ではない）
  if (!song && /ライブ映像/.test(raw) && /次に出る|次の|これから|発売予定|今度出る|出る予定/.test(raw) && !/特典|CD/.test(raw)) return answerLiveVideos(null, `${raw} 発売予定`, today);
  // 【R16】ライブ × 曲 ×「誰が歌った」（「Kアリ1日目で24/7を歌ったメンバーは？」）：その日の歌唱の注記
  // 【R18】曲の名前の中の「歌」（「君と私の歌」）は、歌ったかどうかの言葉にしない
  if (song && /誰|メンバー|歌ったの|歌った人/.test(raw) && /歌|披露/.test(raw.split(song.title).join(" "))) {
    const { shows, terms } = matchLiveShows(raw.replace(new RegExp(song.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), " "), { year });
    if (shows.length === 1) {
      const selection = selectShowPerformances(shows[0], raw, { venueTerms: terms });
      const rows = selection.perfs.flatMap((perf) => perf.items.filter((item) => item.songId === song.id && item.order > 0).map((item) => ({ perf, item })));
      if (!rows.length) return { status: "notFound", intent: "setlistSinger", reason: "noData", text: `「${shows[0].title}」の曲順の記録に、「${song.title}」はありません。`, details: [], evidence: [evidence()], links: [], selectedLiveId: shows[0].key };
      // 【R18】日によって歌った人が違うのに日を言っていなければ、どの日かを確かめる
      const byPerf = selection.perfs.length >= 2 && !dayAsked(raw) ? rows.map((row) => ({ row, ids: singersInNote(row.item.note).join("・") })) : [];
      if (byPerf.length >= 2 && new Set(byPerf.map((entry) => entry.ids)).size > 1) {
        return { status: "candidates", intent: "setlistSinger", text: `「${shows[0].title}」では、日によって「${song.title}」を歌った人が違います。どの公演のことですか？`, details: [], candidates: byPerf.map(({ row }) => ({ label: `${perfLabel(row.perf)}（${formatDate(row.perf.date)}）`, question: `${row.perf.title} ${row.perf.dayLabel ?? ""}で${song.title}を歌ったのは誰`.replace(/\s+/g, " "), rerun: raw, bind: { type: "perf", id: row.perf.id }, date: row.perf.date })), evidence: [evidence()], links: [] };
      }
      // 【R17】注記に名前がある人を、答えの人として会話に覚える（「2人の誕生日は？」）【R18】ソロ曲の持ち主（「〜のソロ曲」）は歌った人に入れない
      const singerIds = [...new Set(rows.flatMap((row) => singersInNote(row.item.note)))];
      return { status: "answer", intent: "setlistSinger", selectedLiveId: shows[0].key, answerSongId: song.id, answerMemberIds: singerIds, text: rows.map((row) => `${perfLabel(row.perf)}の「${song.title}」（${row.item.order}曲目）は、${row.item.note ? row.item.note.replace(/^歌唱：/, "") : `この日の歌唱の記録はありません（曲の歌唱メンバーの登録：${(song.members ?? []).join("・") || "なし"}）`}`).join("。") + "。", details: [], evidence: [evidence()], links: [] };
    }
  }
  // 【R16】曲の初披露（「ラストノートしか知らないって初めて歌ったのいつ？」）：曲順が登録されている公演の中でいちばん早い披露
  if (song && /初披露|初めて(歌|披露|やっ)|はじめて(歌|披露|やっ)|最初に(出てくる|出る|登場|歌|披露)/.test(raw) && !matchLiveShows(raw, { year }).shows.length) return answerSongPerformances(song, `${raw} 初めて`);
  // 【R16】ライブが1つに決まる質問の「何曲？」「初披露された曲」「歌われた曲」「曲やった？」も、曲順の質問
  const showWords = /何曲|初披露|歌われた|披露された|カバー|(やった|歌った|披露した).{0,12}曲|曲(を)?(やった|歌った|披露)/.test(raw);
  if (SETLIST_WORDS.test(raw) || (showWords && matchLiveShows(raw, { year: year ?? parsed.year, memberNames }).shows.length === 1)) {
    const normalized = normalizeQuestion(raw, { removeGroupName: false });
    const answer = answerSetlistOf(raw, normalized, parsed.year, today, memberNames);
    if (answer && (answer.status !== "notFound" || !song)) return answer;
  }
  if (song && PERFORMED_WORDS.test(raw) && /ライブ|コンサート|公演|披露|セトリ/.test(raw)) return answerSongPerformances(song, raw);
  return null;
}
