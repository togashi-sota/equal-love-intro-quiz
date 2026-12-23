// 質問AI：ライブ（公演）のまとまりと、選んだライブについての続きの質問（2026-12-02新設・R16 本人の依頼
// 「2024年のライブ → その中で横浜 → 2日目 → 最後の曲 → その曲のセンター」のような会話）。DOM に触れない。
//
// 【しくみ】
//  1. ライブの記録（js/data/liveHistory.js）・曲順の記録（js/data/setlists.js の SETLIST_PERFORMANCES）・
//     曲順を確かめられなかった公演（UNVERIFIED_SETLIST_PERFORMANCES）・ライブの映像商品（LIVE_VIDEO_PRODUCTS）を、
//     「1つのライブ（show）」にまとめる（データは書き写さず、元のデータを指す）
//  2. 「Kアリーナ横浜でやったライブ」「2023年のさいたまのライブ」に、当てはまるライブの一覧で答える（1つなら、それを選んだことにする）
//  3. 選んだライブへの続きの質問（「2日目は？」「アンコールで何やった？」「本編のラストは？」「Blu-rayになってる？」）に答える
// 【決まり】
//  - 曲順が登録されていない日・部（「1日目」「昼公演」）を聞かれたら、ほかの日の曲順で代わりに答えない（「登録されていない」と言う）
//  - 曲順を確かめられなかった公演は、その理由（ファンの資料でしか確認できない など）を書く
//  - まだ開催していない公演の曲順・まだ発表されていない映像の収録曲は、予想しない
import { videoReleaseWord } from "./qaReleaseWords.js"; // 【v460 qa9】発売日のあとの言葉は日付で（今日を含む）
import { LIVE_EVENTS, LIVE_STATUS } from "./data/liveHistory.js";
import { SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS, SETLIST_RESEARCHED_AT } from "./data/setlists.js";
import { normalizeTerm } from "./qaText.js";
import { findEventAlias, containsWord, LIVE_CONTEXT_WORDS, isMemberNameChunk } from "./qaEventSearch.js";

const fmt = (dateText) => {
  const [year, month, day] = String(dateText ?? "").split("-").map(Number);
  return day ? `${year}年${month}月${day}日` : "";
};
// 題名の「（…公演）」「～会場～」より前（同じツアー・コンサートかを比べる）
const baseTitle = (title) => normalizeTerm(String(title ?? "").replace(/[（(].*$/, "").replace(/[～〜].*$/, ""));
const PLACE_IN_TITLE = /[（(]([^）)]*?)公演[）)]/;

// ---- ライブのまとまりを作る ----
function buildShows() {
  const shows = LIVE_EVENTS.filter((event) => event.status !== "cancelled").map((event) => ({
    key: event.id,
    liveId: event.id,
    title: event.title,
    startDate: event.startDate,
    endDate: event.endDate ?? event.startDate,
    type: event.type,
    status: event.status,
    isAnniversary: Boolean(event.isAnniversary),
    isGraduation: Boolean(event.isGraduation),
    venues: (event.venues ?? []).filter((venue) => venue.name).map((venue) => ({ name: venue.name, city: venue.city ?? "", date: venue.date ?? null })),
    perfs: [],
    unverified: [],
  }));
  const byKey = new Map(shows.map((show) => [show.key, show]));
  // 曲順の記録：ライブの記録のカードにつながっていればそこへ。無ければ、題名の頭が同じカードへ。それも無ければ、新しいまとまり
  SETLIST_PERFORMANCES.forEach((perf) => {
    let show = perf.liveId ? byKey.get(perf.liveId) : null;
    if (!show) show = shows.find((entry) => entry.liveId && baseTitle(entry.title) === baseTitle(perf.title) && baseTitle(perf.title).length >= 8) ?? shows.find((entry) => !entry.liveId && entry.title === perf.title);
    if (!show) {
      show = { key: `perf:${perf.id}`, liveId: null, title: perf.title, startDate: perf.date, endDate: perf.date, type: perf.kind === "festival" ? "festival" : "solo", status: LIVE_STATUS.HELD, isAnniversary: false, isGraduation: false, venues: [], perfs: [], unverified: [] };
      shows.push(show);
      byKey.set(show.key, show);
    }
    show.perfs.push(perf);
    if (perf.date < show.startDate) show.startDate = perf.date;
    if (perf.date > show.endDate) show.endDate = perf.date;
    // 同じ会場の書き方の違い（「Kアリーナ横浜（2DAYS）」と「Kアリーナ横浜」）は重ねない
    if (perf.venue && !show.venues.some((venue) => venue.name.includes(perf.venue) || perf.venue.includes(venue.name.replace(/[（(].*$/, "")))) show.venues.push({ name: perf.venue, city: "", date: perf.date });
  });
  // 曲順を確かめられなかった公演：同じ題名のまとまりへ。「（愛知公演）」のように場所が付いていれば、題名にその場所があるカードへ
  UNVERIFIED_SETLIST_PERFORMANCES.forEach((entry) => {
    const place = PLACE_IN_TITLE.exec(entry.title)?.[1] ?? null;
    let show = shows.find((candidate) => candidate.title === entry.title) ?? shows.find((candidate) => candidate.perfs.some((perf) => perf.title === entry.title));
    if (!show && place) show = shows.find((candidate) => candidate.liveId && baseTitle(candidate.title) === baseTitle(entry.title) && candidate.title.includes(place));
    if (!show) {
      show = { key: `unv:${normalizeTerm(entry.title)}`, liveId: null, title: entry.title, startDate: entry.date, endDate: entry.date, type: "tour", status: LIVE_STATUS.HELD, isAnniversary: /ANNIVERSARY|周年/i.test(entry.title), isGraduation: false, venues: place ? [{ name: `${place}公演`, city: place, date: entry.date }] : [], perfs: [], unverified: [] };
      shows.push(show);
      byKey.set(show.key, show);
    }
    show.unverified.push(entry);
    if (entry.date < show.startDate) show.startDate = entry.date;
    if (entry.date > show.endDate) show.endDate = entry.date;
  });
  shows.forEach((show) => {
    show.perfs.sort((a, b) => a.date.localeCompare(b.date));
    show.unverified.sort((a, b) => a.date.localeCompare(b.date));
    const perfIds = new Set(show.perfs.map((perf) => perf.id));
    show.videos = LIVE_VIDEO_PRODUCTS.filter((product) => (product.coverage ?? []).some((entry) => perfIds.has(entry.performanceId)));
    // 探すための文字：題名・会場・都市・日付の年・周年（「7周年」）・卒業・フェス・ツアー
    const anniversary = /(\d{1,2})(ST|ND|RD|TH)\s*ANNIVERSARY/i.exec(show.title)?.[1];
    const years = [...new Set([show.startDate, show.endDate, ...show.perfs.map((perf) => perf.date), ...show.unverified.map((entry) => entry.date)].map((date) => String(date).slice(0, 4)))];
    show.search = normalizeTerm([
      show.title,
      ...show.venues.map((venue) => `${venue.name} ${venue.city}`),
      ...show.perfs.map((perf) => `${perf.venue ?? ""} ${perf.title}`),
      ...years.map((year) => `${year}年`),
      anniversary ? `${anniversary}周年` : "",
      show.isGraduation ? "卒業 卒コン 卒業コンサート" : "",
      show.type === "festival" ? "フェス" : "",
      show.type === "tour" ? "ツアー" : "",
    ].join(" "));
  });
  return shows.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export const LIVE_SHOWS = buildShows();
const SHOW_BY_KEY = new Map(LIVE_SHOWS.map((show) => [show.key, show]));
const SHOW_BY_PERF = new Map(LIVE_SHOWS.flatMap((show) => show.perfs.map((perf) => [perf.id, show])));

// 【v450 polish2】ライブが開催済みか（日付で決める）。初日が今日より前なら開催済み。開催の当日は、終演前かもしれないので開催前の扱い
export function isShowStarted(show, today) {
  return Boolean(show?.startDate) && show.startDate < today;
}

// 【v450 polish2】「一番最近のライブのセトリは？」「前回のライブのセトリは？」：ライブの名前が無く、曲順を聞いているときに、
// 開催済みでいちばん新しいライブ（フェスへの出演も含む）に決める。曲順を聞いていない・名前があるときは null（今までの答え方に任せる）。
// 戻り値：null ／ { show, phrase（質問の中の「一番最近のライブ」の部分）, text（その部分をライブの名前に置きかえた質問）, note }
const LATEST_LIVE_PHRASE = /(一番最近|いちばん最近|最近|この前|この間|前回|最新|直近の過去|最後)の?(ライブ|公演|コンサート|ステージ)/;
const SETLIST_ASK = /セトリ|セットリスト|曲順|何曲目|[0-9]+曲目|一曲目|最初の曲|最後の曲|ラストの曲|何歌った|何を歌った|なに歌った|歌った曲|披露した曲|やった曲|アンコール/;
export function readLatestLiveSetlist(rawText, today) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const phrase = LATEST_LIVE_PHRASE.exec(raw);
  if (!phrase || !SETLIST_ASK.test(raw.slice(phrase.index + phrase[0].length)) || /[0-9]{4}年|今年|去年|昨年/.test(raw)) return null;
  // ほかにライブの名前・会場・種類（「前回の横浜スタジアムのライブ」「最後の卒コン」）があれば、今までの答え方に任せる
  if (matchLiveShowsFree(raw.replace(phrase[0], " "), {}).shows.length) return null;
  // 開催済みかどうかは、データの status ではなく日付で決める（status が「発表済み」のまま日程が過ぎた公演も入れる・ライブ一覧の「日程終了」と同じ）。
  // 開催の当日は、終演前かもしれないので入れない（その日の公演は、次の日から開催済み）
  const held = LIVE_SHOWS.filter((show) => isShowStarted(show, today));
  const show = held.reduce((latest, candidate) => (!latest || candidate.startDate >= latest.startDate ? candidate : latest), null);
  if (!show) return null;
  const name = show.title.replace(/[「」『』]/g, " ").replace(/\s+/g, " ").trim();
  const range = show.endDate !== show.startDate ? `${fmt(show.startDate)}〜${fmt(show.endDate)}` : fmt(show.startDate);
  // フェスへの出演がいちばん新しいときは、＝LOVE 単独のライブでいちばん新しいものも添える（「最近のライブ」でどちらを思い浮かべるかは人による）
  const ownLatest = show.type === "festival" ? held.filter((candidate) => candidate.type !== "festival" && candidate.perfs.length).at(-1) ?? null : null;
  // 注記は短く（答えの前に出るため）。単独ライブの名前は details（答えの下）に回す
  // 【v460 qa9】日付で選んだ公演なので「開催済み」とは言わない（開催を確かめた held かは見ていない）
  const note = `開催日を過ぎたいちばん新しい公演「${show.title}」（${range}）として答えています。`;
  const detail = ownLatest ? `フェスへの出演も含めています。＝LOVE 単独のライブでいちばん新しいのは「${ownLatest.title}」です。` : null;
  return { show, ownLatest, phrase: phrase[0], text: `${raw.slice(0, phrase.index)}${name}${raw.slice(phrase.index + phrase[0].length)}`, note, detail };
}

export function liveShowByKey(key) {
  return SHOW_BY_KEY.get(key) ?? null;
}
export function liveShowOfPerformance(perfId) {
  return SHOW_BY_PERF.get(perfId) ?? null;
}

// 結果の集まり（js/qaResultSet.js）の項目。ライブの記録のカードは liveId を id にする（ほかの答えの一覧と同じ）
export function liveShowItems(shows) {
  return shows.map((show) => ({
    type: "live",
    id: show.key,
    label: show.title,
    date: show.startDate,
    endDate: show.endDate,
    venue: show.venues.map((venue) => venue.name).slice(0, 3).join("・"),
    search: show.search,
  }));
}

// ---- 質問からライブを探す ----
const SHORT_NAMES = [
  [/横すた|はますた/g, "横浜すたじあむ"],
  [/けーありーな|kあり(?!ーな)/g, "kありーな"],
  [/たまあり|ssa/g, "さいたますーぱーありーな"],
  [/よこあり/g, "横浜ありーな"],
  [/tif/g, "tokyoidolfestival"],
  [/ろっきん|rij/g, "rockinjapan"],
  [/らきふぇす/g, "luckyfes"],
  [/すたーふぇす/g, "starふぇす"],
  [/卒こん/g, "卒業こんさーと"],
];
// 探す言葉にしない言葉（聞き方・ライブの種類の言葉）
const STOP = ["でやったライブ", "でやったのは", "でやった", "やったライブ", "あったライブ", "のライブ", "ライブ", "公演", "コンサート", "ツアー", "フェス", "ステージ", "教えて", "おしえて", "知りたい", "見たい", "って", "どれ", "どこ", "何", "なに", "ある", "あった", "やった", "出た", "の", "は", "で", "が", "を", "に", "と", "も", "？", "?", "一覧", "全部", "ぜんぶ", "どんな", "回った", "まわった", "行った", "決まってる", "いつ", "今年", "去年", "昨年", "一昨年", "会場", "ホール", "アリーナ", "劇場", "公園", "特設", "初めて", "はじめて", "最初", "ソロ"];
// 【R18】「センターの曲」の「センター」（曲のセンター）は、会場の名前（「さいたま市文化センター」）の手がかりにしない
STOP.push("センターの曲", "センターを務めた", "センターをした", "センターの", "センター曲", "センター");
const STOP_NORM = [...new Set(STOP.map((word) => normalizeTerm(word)).filter(Boolean))].sort((a, b) => b.length - a.length);
// 聞き方の言葉だけ（ライブの種類・会場の言葉は残す）
const QUESTION_STOP = ["教えて", "おしえて", "知りたい", "見たい", "って", "どれ", "どこ", "何", "なに", "ある", "あった", "やった", "出た", "でやった", "の", "は", "で", "が", "を", "に", "と", "も", "？", "?", "一覧", "全部", "ぜんぶ", "どんな", "回った", "まわった", "行った", "決まってる", "いつ", "今年", "去年", "昨年", "一昨年", "映像", "ぶるーれい", "セトリ", "セットリスト"];
QUESTION_STOP.push("センターの曲", "センター曲");
const QUESTION_STOP_NORM = [...new Set(QUESTION_STOP.map((word) => normalizeTerm(word)).filter(Boolean))].sort((a, b) => b.length - a.length);

function expandShortNames(normalized) {
  let text = normalized;
  SHORT_NAMES.forEach(([pattern, full]) => (text = text.replace(pattern, full)));
  return text;
}

// 地名（都道府県・公演の多い都市）。ツアーの中の公演を地名で選ぶ（「8周年ツアーの沖縄公演」）
const PLACE_NAMES = ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川", "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄", "横浜", "名古屋", "札幌", "仙台", "神戸", "幕張", "有明", "代々木", "渋谷", "品川", "さいたま"];

// 質問の言葉に当たるライブ。year：年で絞る。memberNames：卒業コンサートのメンバー
// 戻り値：{ shows, terms（会場・地名として使った言葉。公演の日を会場で絞るのに使う）}
// 【R18】確かめる流れで選んだライブ（元の質問をもう一度答える間だけ、そのライブに決める）
let boundShowKey = null;
let boundPerfId = null;
// key：ライブのまとまり／perfId：その中の公演（「2日目のほう」を選んだとき）
export function setBoundShow(key, perfId = null) {
  boundShowKey = key ?? null;
  boundPerfId = perfId ?? null;
}

// 【R26】言葉が、相手の文の中の言葉（2文字以上・1つは3文字以上・2〜3個）に左から切り分けられるか（「代々木第一体育館」と「国立代々木競技場 第一体育館」）
function coveredByPieces(chunk, search) {
  const used = [];
  for (let at = 0; at < chunk.length;) {
    let length = Math.min(chunk.length - at, 16);
    while (length >= 2 && !search.includes(chunk.slice(at, at + length))) length -= 1;
    if (length < 2) return false;
    used.push(chunk.slice(at, at + length));
    at += length;
  }
  return used.length >= 2 && used.length <= 3 && used.some((piece) => piece.length >= 3);
}

export function matchLiveShows(rawText, options = {}) {
  // 【R18】頭のつなぎの言葉（「じゃあ、」「ちなみに」「話変わるけど」）は、ライブの名前を探す言葉にしない
  const cleaned = String(rawText ?? "").normalize("NFKC").replace(/^(じゃあ|じゃ|では|それじゃあ|ちなみに|ところで|話は変わるけど|話変わるけど|話変わって|あと)[、,\s]*/, "");
  const found = matchLiveShowsFree(cleaned, options);
  if (!boundShowKey) return found;
  const bound = liveShowByKey(boundShowKey);
  return bound ? { ...found, shows: [bound] } : found;
}

// 「センター」（立ち位置の言葉）だけのかたまりか。会場の名前の一部（〜センター）と区別する
const POSITION_WORD_CHUNKS = new Set([normalizeTerm("センター"), normalizeTerm("Wセンター"), normalizeTerm("ダブルセンター")]);
function isPositionWordChunk(chunk) {
  return POSITION_WORD_CHUNKS.has(chunk);
}

function matchLiveShowsFree(rawText, { year = null, memberNames = [] } = {}) {
  // グループ名（「イコラブ」「＝LOVE」）は、ライブの名前の手がかりにしない（題名に「イコラブ」が入ったツアーに当てない）
  const raw = String(rawText ?? "").normalize("NFKC").replace(/イコラブ|いこらぶ|イコールラブ|[=＝]\s*LOVE(?!\s*(STADIUM|DOME|in|ARENA|全国|アリーナ|\d))/gi, " ");
  let normalized = expandShortNames(normalizeTerm(raw));
  let list = LIVE_SHOWS.slice();
  let matched = false;
  const terms = [];
  // 探すのに使った言葉（残りの言葉＝ライブを探す以外の条件があるかを見るため）
  const consumed = [...memberNames.map((name) => normalizeTerm(name))];
  // 卒業コンサート：メンバーの名前 ＋ 卒業
  if (/卒業|卒コン/.test(raw) && memberNames.length) {
    list = list.filter((show) => show.isGraduation && memberNames.some((name) => show.title.includes(name)));
    matched = true;
  }
  // フェス：フェスへの出演
  let broadMatch = false;
  if (!matched && /フェス|fes/i.test(raw) && !/すたーふぇす|starふぇす|luckyfes|らっきーふぇす/.test(normalized)) {
    list = list.filter((show) => show.type === "festival");
    matched = true;
    broadMatch = true;
  }
  // 周年：「7周年」
  const anniversary = /(\d{1,2})周年/.exec(raw)?.[1];
  if (!matched && anniversary) {
    list = list.filter((show) => show.search.includes(normalizeTerm(`${anniversary}周年`)));
    matched = true;
    broadMatch = true;
  }
  if (anniversary) consumed.push(normalizeTerm(`${anniversary}周年`), normalizeTerm(`${anniversary}周年記念`));
  if (!matched) {
    const alias = findEventAlias(normalized);
    if (alias) {
      list = list.filter((show) => alias.matchNorm.some((word) => containsWord(show.search, word, alias.notFollowedNorm)));
      terms.push(...alias.matchNorm);
      consumed.push(...alias.askNorm, ...alias.matchNorm);
      matched = true;
    } else {
      const base = normalized.replace(/(20\d{2})年?/g, " ").replace(/\d+月/g, " ").replace(/day\d|\d日目|最終日|初日|ふぁいなる|あんこーる|\d+曲目|昼公演|夜公演|昼|夜/g, " ");
      // 【2026-12-15 v450 data】ライブの言葉が無い質問では、メンバーの名前だけで公演に当てない（qaEventSearch.js の LIVE_CONTEXT_WORDS）
      const nameOnly = !LIVE_CONTEXT_WORDS.test(raw);
      const toChunks = (text) => text.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).filter((chunk) => chunk.length >= 2 && !/^[ぁ-ん]{2}$/.test(chunk))
        .filter((chunk) => !nameOnly || !isMemberNameChunk(chunk))
        // 【2026-12-15 v452 data】「センター」だけのかたまりは、会場の名前（「さいたま市文化センター」）に当てない
        //   （「野口衣織がセンターで歌った曲は？」を佐竹のん乃卒業コンサートのセトリで答えていた）
        .filter((chunk) => !isPositionWordChunk(chunk));
      // 1回目：聞き方の言葉だけを外す（「アリーナツアー」のような、種類の言葉を含む名前をそのまま探す）。4文字以上のかたまりだけ
      let rest1 = base;
      QUESTION_STOP_NORM.forEach((word) => (rest1 = rest1.split(word).join(" ")));
      const long = toChunks(rest1).filter((chunk) => chunk.length >= 4).sort((a, b) => b.length - a.length);
      let hit = long.find((chunk) => list.some((show) => show.search.includes(chunk)));
      // 2回目：種類の言葉（ライブ・ツアー・会場など）も外す
      if (!hit) {
        let rest = base;
        STOP_NORM.forEach((word) => (rest = rest.split(word).join(" ")));
        // 手がかりになるかたまりだけ（漢字2文字以上・カタカナや英数字3文字以上）。「好き」「娘」のような普通の言葉で題名に当てない
        const strongEnough = (chunk) => (chunk.match(/[一-龯々]/g) ?? []).length >= 2 || /[ァ-ヶーa-z0-9ぁ-ん]{3,}/.test(chunk) && /[a-z0-9]|[ァ-ヶ]{2,}|ー/.test(chunk);
        hit = toChunks(rest).filter(strongEnough).sort((a, b) => b.length - a.length).find((chunk) => list.some((show) => show.search.includes(chunk)));
        // 【R26】3回目：言い方の順・間の言葉が違う会場の名前（「代々木第一体育館」→「国立代々木競技場 第一体育館」）：
        // かたまりを、ライブの名前・会場の中にある言葉（2文字以上・1つは3文字以上）に左から切り分けて、全部が同じライブに入っていれば当たり
        if (!hit) {
          for (const chunk of toChunks(rest).filter((entry) => entry.length >= 5 && (entry.match(/[一-龯々ァ-ヶ]/g) ?? []).length >= 4).sort((a, b) => b.length - a.length)) {
            const covered = list.filter((show) => coveredByPieces(chunk, show.search));
            if (covered.length) {
              list = covered;
              terms.push(chunk);
              matched = true;
              break;
            }
          }
        }
      }
      if (hit) {
        list = list.filter((show) => show.search.includes(hit));
        terms.push(hit);
        matched = true;
      }
    }
  }
  // 【R17】周年・フェスで選んだあと、ほかの手がかり（「IGアリーナ」「ROCK IN JAPAN」「2026」）があれば、さらに絞る
  if (matched && broadMatch && list.length >= 2) {
    const yearWord = /(?:^|\D)(20\d{2})(?!\d|年)/.exec(raw)?.[1]; // 古い iPhone のため後読みを使わない（グループだけを使う）
    if (yearWord && list.some((show) => show.search.includes(yearWord)) && !list.every((show) => show.search.includes(yearWord))) list = list.filter((show) => show.search.includes(yearWord));
    // 会場の名前がそのまま質問にある（「IGアリーナ公演」）
    const byVenue = list.filter((show) => (show.venues ?? []).some((venue) => venue.name && normalized.includes(normalizeTerm(venue.name))));
    if (byVenue.length && byVenue.length < list.length) {
      list = byVenue;
      terms.push(...new Set(byVenue.flatMap((show) => show.venues.filter((venue) => normalized.includes(normalizeTerm(venue.name))).map((venue) => normalizeTerm(venue.name)))));
    }
    let rest = normalized.replace(/(20\d{2})年?/g, " ").replace(/\d+月/g, " ");
    [...consumed, ...terms].filter(Boolean).forEach((word) => (rest = rest.split(word).join(" ")));
    STOP_NORM.forEach((word) => (rest = rest.split(word).join(" ")));
    const chunks = rest.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).filter((chunk) => chunk.length >= 3 && /[a-z0-9]|[ァ-ヶ]{2,}|ー|[一-龯々]{2,}/.test(chunk)).sort((a, b) => b.length - a.length);
    for (const chunk of chunks) {
      const narrowed = list.filter((show) => show.search.includes(chunk));
      if (narrowed.length && narrowed.length < list.length) {
        list = narrowed;
        terms.push(chunk);
        break;
      }
    }
    // 【v450 seichi】英字だけの名前（「SANRIO」）が、選んだどのフェスの名前・会場にも無いときは、年だけで別のフェス
    //   （「SANRIO FES 2025」→ LuckyFes'25）に決めない。記録に無いフェスを聞かれたときは、当たらなかったことにする
    const unexplained = chunks.filter((chunk) => /^[a-z]{4,}$/.test(chunk) && !terms.includes(chunk) && !list.some((show) => show.search.includes(chunk)));
    if (unexplained.length) list = [];
  }
  // 地名で、ツアーの中の公演を選ぶ（地名に当たるライブが無ければ、地名の条件を捨てずに「無い」）
  // 会場の別名（「名古屋ドーム」）で使った地名は、もう一度は使わない
  // 【R18】地名が、もっと長い名前の一部（「京都橘高校」の「京都」）のときは、地名にしない（ライブの名前・会場にその長い形があるときだけ地名）
  const partOfLongerName = (place) => {
    const at = raw.indexOf(place);
    const tail = /^[一-龯々]+/.exec(raw.slice(at + place.length))?.[0];
    return Boolean(tail) && !list.some((show) => show.search.includes(normalizeTerm(`${place}${tail}`)));
  };
  const places = PLACE_NAMES.filter((place) => raw.includes(place) && !partOfLongerName(place) && ![...terms, ...consumed].some((term) => term.includes(normalizeTerm(place))));
  if (matched && places.length) {
    list = list.filter((show) => places.every((place) => show.search.includes(normalizeTerm(place))));
    terms.push(...places.map((place) => normalizeTerm(place)));
  }
  if (year) {
    list = list.filter((show) => show.search.includes(normalizeTerm(`${year}年`)));
    matched = true;
  }
  // 残りの言葉：探すのに使った言葉・年月日・聞き方の言葉を除いた残り（「映像化されてる」「初披露された曲」など、ほかの条件）
  let residual = normalized;
  [...consumed, ...terms].filter(Boolean).sort((a, b) => b.length - a.length).forEach((word) => (residual = residual.split(word).join(" ")));
  residual = residual.replace(/(20\d{2})年?|\d+月|\d+日|day\d|\d日目|最終日|初日|卒業こんさーと|卒業|卒こん|ふぇす|fes|ぜんぶ|全部|一覧|みせて|見せて|おしえて|教えて|しりたい|知りたい|みたい|見たい|あったっけ|やったっけ|やってた|ってどれ|どれ|どこ|回った|まわった|やった|あった|行われた|おこなわれた|開催された|開催|出た|でた|出演した|ある|あります|ですか|何回|何度|何件|何本|何公演|した|やってる|だったっけ|だっけ|っけ|だった|周年|最初|初めて|はじめて|初の|最後|この前|前回|最近|直近|一番新しい|最新|いちばん新しい|一番|いちばん|なに|何|w+$/g, " ");
  // 【R17】名前を聞く言い方・「立った」「やった」は、ほかの条件ではない（「と」などで分ける前に外す）
  residual = residual.replace(/名前|なまえ|たいとる|タイトル|なんだっけ|何だっけ|だっけ|立った|立って|立つ|行われた|開催された|開催/g, " ");
  STOP_NORM.forEach((word) => (residual = residual.split(word).join(" ")));
  residual = residual.replace(/(^|\s)なん(?=\s|$)/g, " ");
  residual = residual.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへかや]+|[はのがをにでもとへかや]+$/g, "")).filter((chunk) => chunk.length >= 2).join(" ");
  return { shows: matched ? list : [], terms, residual };
}

// ---- 選んだライブへの続きの質問 ----
// 日・部の言葉。{ kind: "day", n } ／ { kind: "part", word } ／ { kind: "last" } ／ { kind: "first" }
export function dayAsked(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const day = /DAY\s*([12])|([12一二])日目/i.exec(raw);
  if (day) return { kind: "day", n: Number({ 一: 1, 二: 2 }[day[2]] ?? day[1] ?? day[2]) };
  if (/昼公演|昼の部|昼の公演|1部|一部|第1部/.test(raw)) return { kind: "part", word: "昼" };
  if (/夜公演|夜の部|夜の公演|2部|二部|第2部/.test(raw)) return { kind: "part", word: "夜" };
  if (/最終日|千秋楽/.test(raw)) return { kind: "last" };
  if (/初日/.test(raw)) return { kind: "first" };
  return null;
}

function matchesDay(label, date, day, allDates) {
  const text = String(label ?? "");
  if (day.kind === "day") return new RegExp(`DAY\\s*${day.n}`, "i").test(text) || (!/DAY/i.test(text) && allDates.length === 2 && allDates[day.n - 1] === date);
  if (day.kind === "part") return day.word === "昼" ? /昼|1部|第1部/.test(text) : /夜|2部|第2部/.test(text);
  if (day.kind === "last") return date === allDates.at(-1);
  if (day.kind === "first") return date === allDates[0];
  return false;
}

// 選んだライブの公演（曲順の記録）を、日・部と会場で絞る。
// 戻り値：{ perfs, missing（聞かれた日の曲順が無い）, unverified（その日が「確かめられなかった公演」なら、その記録）, day }
export function selectShowPerformances(show, rawText, { venueTerms = [], lastPerfId = null } = {}) {
  // 【R18】確かめる流れで選んだ公演
  if (boundPerfId && show.perfs.some((perf) => perf.id === boundPerfId)) return { perfs: show.perfs.filter((perf) => perf.id === boundPerfId), missing: false, unverified: [], day: null };
  let perfs = show.perfs.slice();
  let unverified = show.unverified.slice();
  if (venueTerms.length) {
    const venueText = (perf) => normalizeTerm(`${perf.venue ?? ""} ${perf.title}`);
    // 【R26】言い方の順・間の言葉が違う会場の名前も、同じ会場とみなす（「代々木第一体育館」）
    const textOf = (perf) => `${venueText(perf)} ${venueTerms.filter((term) => term.length >= 5 && coveredByPieces(term, venueText(perf))).join(" ")}`;
    // 【R18】ライブの名前の言葉（全部の公演に当たる）は絞り込みに使わず、会場の言葉（一部の公演に当たる）で絞る（「Timeless Talesの代々木2日目」）
    const narrowing = venueTerms.filter((term) => { const n = perfs.filter((perf) => textOf(perf).includes(term)).length; return n > 0 && n < perfs.length; });
    const byVenue = narrowing.length ? perfs.filter((perf) => narrowing.every((term) => textOf(perf).includes(term))) : perfs.filter((perf) => venueTerms.some((term) => textOf(perf).includes(term)));
    if (byVenue.length) perfs = byVenue;
  }
  // 月（「2025年2月のさいたま」）：その月の公演だけ
  const month = /(\d{1,2})月/.exec(String(rawText ?? "").normalize("NFKC"))?.[1];
  if (month) {
    const inMonth = (date) => Number(String(date).slice(5, 7)) === Number(month);
    if (perfs.some((perf) => inMonth(perf.date)) || unverified.some((entry) => inMonth(entry.date))) {
      perfs = perfs.filter((perf) => inMonth(perf.date));
      unverified = unverified.filter((entry) => inMonth(entry.date));
    }
  }
  const day = dayAsked(rawText);
  if (day) {
    const allDates = [...new Set([...perfs.map((perf) => perf.date), ...unverified.map((entry) => entry.date)])].sort();
    const onDay = perfs.filter((perf) => matchesDay(perf.dayLabel, perf.date, day, allDates));
    const unverifiedOnDay = unverified.filter((entry) => matchesDay(entry.dayLabel, entry.date, day, allDates));
    // 単日の公演（日の名前が無い1公演だけ）なら、「1日目」は、その公演のこと
    if (!onDay.length && perfs.length === 1 && !perfs[0].dayLabel && !unverified.length && (day.kind !== "day" || day.n === 1)) return { perfs, missing: false, unverified: [], day };
    return { perfs: onDay, missing: !onDay.length, unverified: unverifiedOnDay, day };
  }
  // 日を言わないとき：直前に答えた公演がこのライブのものなら、その公演（「その日の1曲目」「アンコールは？」）
  if (lastPerfId && perfs.some((perf) => perf.id === lastPerfId)) perfs = perfs.filter((perf) => perf.id === lastPerfId);
  return { perfs, missing: false, unverified: [], day: null };
}

// 曲順が無いときの「確認できない」の文
export function describeMissingSetlist(show, selection, today) {
  const dayText = selection.day ? (selection.day.kind === "day" ? `${selection.day.n}日目` : selection.day.kind === "part" ? `${selection.day.word}公演` : selection.day.kind === "last" ? "最終日" : "初日") : "";
  const registered = show.perfs.map((perf) => `${perf.dayLabel ?? "公演"}（${fmt(perf.date)}）`);
  // 【v450 polish2】開催前かどうかは日付で決める（status が「発表済み」のまま日程が過ぎた公演を「まだ開催されていない」と言わない）。当日はまだ開催前の扱い
  if (!isShowStarted(show, today)) {
    return { reason: "notYet", text: `「${show.title}」はまだ開催されていない公演（${fmt(show.startDate)}〜）なので、曲順はありません。`, details: ["開催前の曲順は予想しません。"] };
  }
  if (selection.unverified?.length) {
    const entry = selection.unverified[0];
    return { reason: "noData", text: `「${show.title}」の${dayText || entry.dayLabel || ""}（${fmt(entry.date)}）の曲順は、アプリに登録されていません。`, details: [`理由：${entry.reason}（公式・報道で確かめられた曲順だけを登録しています）。`, registered.length ? `曲順が登録されているのは：${registered.join("・")}` : null].filter(Boolean) };
  }
  if (selection.missing && registered.length) {
    return { reason: "noData", text: `「${show.title}」の${dayText}の曲順は、アプリに登録されていません。`, details: [`曲順が登録されているのは：${registered.join("・")}（ほかの日の曲順で代わりに答えません）`] };
  }
  const unverifiedAll = show.unverified[0];
  return { reason: "noData", text: `「${show.title}」の曲順は、アプリに登録されていません。`, details: [unverifiedAll ? `理由：${unverifiedAll.reason}（公式・報道で確かめられた曲順だけを登録しています）。` : `曲順は、公式・報道で確かめられた${SETLIST_PERFORMANCES.length}公演だけを登録しています。`] };
}

// 選んだライブの映像商品（Blu-ray・DVD）
const VIDEO_ASK = /Blu-?ray|ブルーレイ|DVD|円盤|映像化|映像商品|映像になって|映像出|映像って|の映像|映像は/i;
export function asksShowVideo(rawText) {
  return VIDEO_ASK.test(String(rawText ?? "").normalize("NFKC"));
}

export function answerShowVideos(show, rawText, today) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const evidence = [{ label: "ライブの映像商品（公式のディスコグラフィー・商品ページ）", checkedAt: SETLIST_RESEARCHED_AT, urls: show.videos.map((product) => product.sourceUrl).filter(Boolean).slice(0, 2) }];
  if (!show.videos.length) {
    return { status: "notFound", intent: "showVideo", reason: "noData", text: `「${show.title}」の映像商品（Blu-ray・DVD）は、アプリに登録されていません（発表されていないか、まだ調べていません）。`, details: ["新しい発表は、公式サイトを確かめてください。"], evidence, links: [] };
  }
  const product = show.videos[0];
  const asksSongs = /どの曲|何の曲|収録曲|何が入|何入って|曲.*入って/.test(raw);
  if (asksSongs) {
    const songIds = (product.coverage ?? []).flatMap((entry) => entry.songIds ?? []);
    if (!songIds.length) return { status: "notFound", intent: "showVideoSongs", reason: "noData", text: `「${product.title}」の収録曲は、アプリに登録されていません。`, details: [product.note ?? "収録曲は発表されていません。", "公演のセットリストを、収録曲の代わりには答えません。"], evidence, links: [] };
  }
  const days = Math.round((Date.parse(`${product.releaseDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  const countdown = /あと何日|まで何日|何日後/.test(raw) && days >= 0 ? `発売まで、あと${days}日です（${fmt(today)}から数えて）。` : "";
  return {
    status: "answer",
    intent: "showVideo",
    text: `「${show.title}」の映像商品は、「${product.title}」（${fmt(product.releaseDate)}${videoReleaseWord(product, today)}）です。${countdown}`,
    details: [product.productCodes ? `商品：${product.productCodes}` : null, product.note ? `補足：${product.note}` : null, ...show.videos.slice(1).map((other) => `ほかに：「${other.title}」（${fmt(other.releaseDate)}）`)].filter(Boolean),
    subjectDate: product.releaseDate,
    evidence,
    links: [],
  };
}

// 選んだライブの紹介（一覧から1つに決まったとき）
export function describeShow(show, today) {
  const dates = show.startDate === show.endDate ? fmt(show.startDate) : `${fmt(show.startDate)}〜${fmt(show.endDate)}`;
  const venues = show.venues.map((venue) => venue.name).slice(0, 4).join("・");
  const setlistDays = show.perfs.map((perf) => `${perf.dayLabel ?? "公演"}（${fmt(perf.date)}）`);
  return {
    text: `「${show.title}」（${dates}${venues ? `・${venues}` : ""}）${show.startDate > today ? "は、これから開催の予定です" : "です"}。`,
    details: [
      setlistDays.length ? `曲順の記録：${setlistDays.join("・")}` : "曲順の記録：なし",
      show.unverified.length ? `曲順を確かめられなかった日：${show.unverified.slice(0, 4).map((entry) => `${entry.dayLabel ?? ""}（${fmt(entry.date)}）`).join("・")}${show.unverified.length > 4 ? " ほか" : ""}` : null,
      show.videos.length ? `映像商品：${show.videos.map((product) => `「${product.title}」（${fmt(product.releaseDate)}）`).join("・")}` : null,
    ].filter(Boolean),
  };
}
