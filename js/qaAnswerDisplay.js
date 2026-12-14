// 質問AI v447：答えの「形」のデータ（display）を、今ある一覧の答えにも付ける（2026-12-14 新設・struct 係）。DOM に触れない。
//
// COMMON_RULES §8 の約束：display = { type: "single"|"ranking"|"table"|"list"|"steps", title?, columns?, rows, bar?, note? }
//   描くのは画面の係（js/qaGuide*.js）。display が無い答えは今までどおり文で描く。文（text）はそのまま残す。
// ここで付けるもの（無理のない範囲。全部を表にしない）：
//   - セトリ（曲順つきの一覧。本編・アンコールの区切り）
//   - 予定（日付・時間・出演者）
//   - 聖地の一覧（場所の名前・市区町村。spotId で詳しくへ）
//   - メンバーの一覧・曲の一覧（3件以上のとき。曲は答えの詳しくにある説明を添える）
//   - メンバーの比べ（2人以上の名前と身長・年齢）は js/qaMemberMetric.js の compareDisplayFor
// 1つの答え・数・聞き返し・見つからない答えには付けない（文で十分）。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { quoteTitle } from "./titleQuote.js";
import { centerListDisplay, addCenterTagsToSongList } from "./qaCenterFacts.js";

const MEMBER_NAME = new Map(MEMBERS.map((member) => [member.id, member.name]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
// 【v448 age】曲名を「」で囲む。正式な曲名に「」がある曲（「君と私の歌」）は重ねない
const WEEK = ["日", "月", "火", "水", "木", "金", "土"];
const jpDay = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${m}月${d}日（${WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）`;
};
const jpDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};
const MAX_ROWS = 40;

// セトリ：詳しくの「本編：1. 曲／2. 曲」「アンコール：23. 曲」から、曲順ごとの区切りを読む
function setlistSections(details) {
  const sections = new Map();
  (details ?? []).forEach((line) => {
    const match = /^([^：]{1,12})：(.*)$/.exec(String(line));
    if (!match) return;
    for (const entry of match[2].matchAll(/(\d+)\.\s/g)) sections.set(Number(entry[1]), match[1]);
  });
  return sections;
}

function setlistDisplay(answer) {
  const items = answer.resultSet.items;
  const sections = setlistSections(answer.details);
  let previousSection = null;
  const rows = items.map((item) => {
    const section = sections.get(item.order) ?? null;
    const row = { rank: item.order, name: item.label, ...(item.songId ? { songId: item.songId } : {}) };
    if (section && section !== previousSection && previousSection !== null) row.note = section;
    previousSection = section ?? previousSection;
    return row;
  });
  return { type: "list", numbered: true, title: answer.resultSet.label?.replace(/の曲$/, "のセットリスト") ?? "セットリスト", rows, note: sections.size ? "曲順（本編・アンコールの区切りは右の注記）" : undefined };
}

function eventDisplay(answer) {
  const rows = answer.resultSet.items.slice(0, MAX_ROWS).map((item) => ({
    name: item.label,
    values: { date: jpDay(item.date), time: item.time ?? "", members: (item.memberIds ?? []).map((id) => MEMBER_NAME.get(id)).filter(Boolean).join("・") || "グループ" },
    ...(item.url ? { href: item.url } : {}),
  }));
  return { type: "list", title: answer.resultSet.label ?? "予定", columns: [{ key: "date", label: "日付" }, { key: "time", label: "時間" }, { key: "members", label: "出演者" }], rows, note: answer.resultSet.items.length > MAX_ROWS ? `ほか${answer.resultSet.items.length - MAX_ROWS}件` : undefined };
}

// 聖地：詳しくの「場所の名前（都道府県市区町村）」と spotIds は同じ順（js/qaSeichiAsk.js）
function seichiDisplay(answer) {
  const details = answer.details ?? [];
  const ids = answer.spotIds ?? [];
  if (!details.length || details.length > ids.length) return null;
  const rows = details.map((line, index) => {
    // 【v447 ui】おすすめの形「名前（場所）：説明」も、名前と注記（場所・説明）に分ける
    const full = String(line);
    const colon = full.indexOf("）：");
    const text = colon > 0 ? full.slice(0, colon + 1) : full;
    const tail = colon > 0 ? full.slice(colon + 2) : "";
    const cut = text.lastIndexOf("（");
    const name = cut > 0 && text.endsWith("）") ? text.slice(0, cut) : text;
    const place = cut > 0 && text.endsWith("）") ? text.slice(cut + 1, -1) : "";
    const note = [place, tail].filter(Boolean).join("・") || undefined;
    return { name, ...(note ? { note } : {}), spotId: ids[index] };
  });
  return { type: "list", title: "聖地の一覧", rows, note: ids.length > rows.length ? `全部で${ids.length}か所（ここには${rows.length}か所）。全部は聖地巡礼の画面で見られます。` : undefined };
}

function memberListDisplay(answer) {
  const rows = answer.resultSet.items.slice(0, MAX_ROWS).map((item) => ({ name: item.label, memberId: item.id }));
  return { type: "list", title: answer.resultSet.label ?? "メンバー", rows };
}

function songListDisplay(answer) {
  const details = (answer.details ?? []).map(String);
  const rows = answer.resultSet.items.slice(0, MAX_ROWS).map((item) => {
    const quoted = quoteTitle(item.label);
    const line = details.find((entry) => entry.startsWith(`${quoted}：`) || entry.startsWith(`「${item.label}」：`));
    // 【v448 age】発売日の注記には、収録作品（songs.js の single：「7thシングル「CAMEO」収録」）も添える（曲名・発売日・収録作品の時系列の一覧）
    const work = SONG_BY_ID.get(item.songId ?? item.id)?.single ?? "";
    const note = line ? line.slice(line.indexOf("：") + 1) : item.date ? `${jpDate(item.date)}発売${work ? `・${work}` : ""}` : undefined;
    // 【v448 center】正式な曲名に「」がある曲（「君と私の歌」）は、もう一度囲まない
    return { name: quoteTitle(item.label), ...(note ? { note } : {}), ...(item.songId ?? item.id ? { songId: item.songId ?? item.id } : {}) };
  });
  // 【v447 ui】文が「〜N曲です：「曲」・「曲」…」の形なら、画面の一番上は「〜N曲です。」だけ（曲名は下の一覧にある）
  const head = /^([^：]{4,80}です)：/.exec(String(answer.text ?? ""));
  return { type: "list", title: answer.resultSet.label ?? "曲", ...(head ? { lead: `${head[1]}。` } : {}), rows, note: answer.resultSet.items.length > MAX_ROWS ? `ほか${answer.resultSet.items.length - MAX_ROWS}曲` : undefined };
}

// 【v448 age】ライブの一覧：開催の順（古い順）に、日付・公演名・会場。順位は付けない。
// 一覧の行ではない詳しくの文（「公式 SCHEDULE で〜の予定は35件」など）は、一覧に置きかえると画面から消えるので注記に残す
function liveDisplay(answer) {
  const items = [...answer.resultSet.items].filter((item) => item.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (items.length < 2) return null;
  const period = (item) => {
    if (!item.endDate || item.endDate === item.date) return jpDate(item.date);
    const sameYear = item.endDate.slice(0, 4) === item.date.slice(0, 4);
    return `${jpDate(item.date)}〜${sameYear ? jpDate(item.endDate).replace(/^\d+年/, "") : jpDate(item.endDate)}`;
  };
  const rows = items.slice(0, MAX_ROWS).map((item) => ({ name: item.label, values: { date: period(item), venue: item.venue ?? "" } }));
  const labels = items.map((item) => item.label);
  const extra = (answer.details ?? []).map(String).filter((line) => !labels.some((label) => line.startsWith(label)));
  const notes = [...extra, ...(items.length > MAX_ROWS ? [`ほか${items.length - MAX_ROWS}件`] : [])];
  return { type: "list", title: `${answer.resultSet.label ?? "ライブ"}（開催の順）`, columns: [{ key: "date", label: "日付" }, { key: "venue", label: "会場" }], rows, ...(notes.length ? { note: notes.join(" ") } : {}) };
}

// 答えに display を付けた写しを返す（付けないときは、もとの答えをそのまま返す）
export function attachAnswerDisplay(answer) {
  if (!answer || answer.display || answer.status !== "answer") return answer;
  // 【v448 age】前の一覧から1つを選んだ答え（「その中で2020年の曲は？」→「君と私の歌」）は、前の一覧（resultSet）を持ったままなので、一覧を付けない
  if (answer.pickedItem) return answer;
  // 【v448 center】「〇〇がセンターの曲」の一覧は、センターの答えの画面（札・切り替えつき）にする
  let display = centerListDisplay(answer);
  if (display) return { ...answer, display };
  const set = answer.resultSet;
  if (set?.type === "song" && set.items?.length >= 2 && set.items.every((item) => Number.isFinite(item.order))) display = setlistDisplay(answer);
  else if (set?.type === "event" && set.items?.length >= 1) display = eventDisplay(answer);
  else if (!set && (answer.spotIds ?? []).length >= 2) display = seichiDisplay(answer);
  else if (set?.type === "member" && set.items?.length >= 3) display = memberListDisplay(answer);
  // 【v449 center2】センターで絞った一覧は、各曲に札と「センター：〇〇」。1〜2曲でも一覧の形にする
  //   （本人の実機：2曲だけの「単独センターの曲」が文だけになり、札とセンター名が無かった）
  else if (set?.type === "song" && (set.items?.length >= 3 || (set.items?.length >= 1 && /センター/.test(String(set.label ?? ""))))) display = addCenterTagsToSongList(songListDisplay(answer), answer);
  else if (set?.type === "live" && set.items?.length >= 2) display = liveDisplay(answer);
  return display ? { ...answer, display } : answer;
}
