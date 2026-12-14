// 質問AI：前の答えの一覧を引き継ぐ会話（2026-12-02新設・R16 本人の依頼「前の回答の一覧を引き継ぐ会話」）。DOM に触れない。
// 「2024年のライブ教えて」→「その中で横浜のやつは？」→「2日目は？」→「最後に歌った曲は？」のように、
// 前の答えで見せた一覧（結果の集まり）に対して、絞り込み・並べ替え・1つ選ぶ・数える、を行う。
//
// 【しくみ】
//  1. 一覧で答えた答えには resultSet（{ type, label, items }）を付ける。項目は既存のデータの id を持つ（データを書き写さない）
//  2. 次の質問が一覧を指しているか（「その中で」「新しい順」「一番上」「何件」）を detectResultOp で調べる
//  3. applyResultOp で、一覧に操作をして、残った項目を答える。1つに決まったら、その項目を「選んだもの」として会話に覚える
// 【決まり】
//  - 一覧を指していない質問（新しい名前・別の種類の言葉がある）には使わない（前の一覧に引きずられない）
//  - 絞り込みの言葉に当たる項目が無ければ「この一覧には無い」と言う（一覧の外を推測しない）
//  - 「一番上」などで選ぶときは、今の並び順のとおりに選ぶ（並び順は答えに書く）
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { normalizeTerm } from "./qaText.js";
import { categoryLabel, describeTime } from "./calendarModel.js";

const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : m ? `${y}年${m}月` : y ? `${y}年` : "";
};
const MEMBER_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member.id]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));

// ---- 項目を作る（既存のデータから。表示の名前・日付・探すための文字・つながり） ----
function item(type, id, label, date, searchText, extra = {}) {
  return { type, id, label, date: date ?? null, search: normalizeTerm(`${label} ${searchText ?? ""}`), ...extra };
}

// 【R26】ライブの種類の言葉（「フェスは外して」「単独のだけ」で絞れるように）
const LIVE_TYPE_WORDS = { festival: "フェス フェスティバル", solo: "単独 ワンマン", tour: "ツアー 単独 ワンマン" };
const LIVE_BY_ID = new Map(LIVE_EVENTS.map((event) => [event.id, event]));
export function liveItems(events) {
  return events.map((event) => item("live", event.id, event.title, event.startDate, `${(event.venues ?? []).map((venue) => `${venue.name} ${venue.city ?? ""}`).join(" ")} ${LIVE_TYPE_WORDS[event.type] ?? ""} ${event.isAnniversary ? "周年 周年記念 アニバーサリー" : ""} ${event.isGraduation ? "卒業コンサート 卒コン" : ""}`, { endDate: event.endDate ?? null, venue: (event.venues ?? []).map((venue) => venue.name).join("・") }));
}

// 【R16】曲の種類の言葉（「表題曲だけ」「ユニット曲はどれ？」「ソロの曲」「ダブルセンターなのは？」で絞れるように）
function songTags(song) {
  if (!song) return "";
  const tags = [song.category ?? ""];
  if (song.category !== "表題曲" && song.category !== "特別収録曲") tags.push("カップリング");
  if (song.category === "ユニット曲") tags.push("ユニット");
  if ((song.members ?? []).length === 1) tags.push("ソロ");
  if ((song.center ?? []).length === 2) tags.push("ダブルセンター Wセンター");
  return tags.join(" ");
}

export function songItems(songs) {
  return songs.map((song) => item("song", song.id, song.title, song.releaseDate, `${(song.center ?? []).join(" ")} ${song.single ?? ""} ${songTags(song)}`, { memberIds: (song.center ?? []).map((name) => MEMBER_BY_NAME.get(name)).filter(Boolean), center: song.center ?? [], singerIds: (song.members ?? []).map((name) => MEMBER_BY_NAME.get(name)).filter(Boolean) }));
}

export function memberItems(members) {
  // 【R26】今の状態の言葉（「今もグループにいる人」「卒業した人」で絞れるように）
  return members.map((member) => item("member", member.id, member.name, member.birthday, `${member.birthplace ?? ""} ${member.memberColor?.name ?? ""} ${member.bloodType ?? ""} ${member.status === "graduated" ? "卒業 卒業メンバー 元メンバー" : "現役 今のメンバー"}`, { memberIds: [member.id] }));
}

export function eventItems(found) {
  return found.map(({ event, date }) => item("event", `${event.sourceId ?? event.title}@${date}`, event.title, date, `${event.category ?? ""} ${event.category ? categoryLabel(event.category) : ""}`, { memberIds: event.memberIds ?? [], category: event.category ?? null, url: event.url ?? null, time: describeTime(event, date) || event.time || null }));
}

// 【R17】予定の参照（会話の続き「その日」「何時から」「何歌った」に使う）
export function eventRefs(found) {
  return found.map(({ event, date }) => ({ type: "event", id: `${event.sourceId ?? event.title}@${date}`, data: { date, title: event.title, memberIds: event.memberIds ?? [], category: event.category ?? null, time: describeTime(event, date) || event.time || null } }));
}

export function videoItems(videos) {
  return videos.map((video) => item("video", video.id, video.title, String(video.publishedAt).slice(0, 10), video.kind ?? "", { memberIds: video.memberIds ?? [], status: video.status }));
}

export function performanceItems(perfs) {
  // 【R26】公演の種類（フェス・単独）と、ライブの記録の都市（「東京以外」「フェスは外して」で絞れるように）
  return perfs.map((perf) => {
    const live = perf.liveId ? LIVE_BY_ID.get(perf.liveId) : null;
    const city = (live?.venues ?? []).find((venue) => venue.date === perf.date)?.city ?? (live?.venues ?? [])[0]?.city ?? "";
    const kindWords = perf.kind === "festival" || live?.type === "festival" ? LIVE_TYPE_WORDS.festival : LIVE_TYPE_WORDS[live?.type] ?? LIVE_TYPE_WORDS.solo;
    return item("performance", perf.id, `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`, perf.date, `${perf.venue ?? ""} ${city} ${kindWords}`, { liveId: perf.liveId ?? null });
  });
}

export function workItems(works, labelOf) {
  return works.map((work) => {
    // 表題曲のセンター（「ダブルセンターなのはどれ？」）
    const title = SONGS.find((song) => song.workId === work.workId && song.category === "表題曲");
    return item("work", work.workId, `${labelOf(work)}「${work.title}」`, work.releaseDate, `${work.title} ${(title?.center ?? []).join(" ")} ${(title?.center ?? []).length === 2 ? "ダブルセンター Wセンター" : ""}`);
  });
}

// 放送局の略称（「日テレの番組」）
const STATION_ALIASES = [[/日本テレビ/, "日テレ"], [/テレビ朝日/, "テレ朝"], [/フジテレビ/, "フジ"], [/テレビ東京/, "テレ東"], [/TBS/, "TBS"], [/NHK/, "NHK"]];
export function tvItems(rows) {
  return rows.map((row) => item("tv", `${row.date}|${row.program}`, row.program, row.date, `${row.station ?? ""} ${STATION_ALIASES.filter(([pattern]) => pattern.test(row.station ?? "")).map(([, alias]) => alias).join(" ")}`, { station: row.station ?? null }));
}

// 【R16】舞台・声優の出演作・CM
export function stageItems(works, memberId) {
  return works.map((work) => item("activity", work.id ?? work.title, work.title, String(work.sortKey ?? "").slice(0, 10) || null, `${work.yearLabel ?? ""} ${(work.casts ?? []).find((cast) => cast.memberId === memberId)?.role ?? ""}`));
}
// 企業名の略称（「マックのCM」）
const BRAND_ALIASES = [[/マクドナルド/, "マック マクド"], [/ソフトバンク/, "SoftBank"], [/セブン-イレブン|セブンイレブン/, "セブン"], [/ファミリーマート/, "ファミマ"], [/ケンタッキー/, "ケンタ"]];
export function commercialItems(list, dateOf, memberIdsOf) {
  return list.map((cm) => item("commercial", cm.id, `${cm.brand}${cm.title ? (/[「」]/.test(cm.title) ? ` ${cm.title}` : `「${cm.title}」`) : ""}`, dateOf(cm) || null, `${cm.brand} ${cm.title ?? ""} ${cm.kind ?? ""} ${cm.coStars ?? ""} ${BRAND_ALIASES.filter(([pattern]) => pattern.test(cm.brand ?? "")).map(([, alias]) => alias).join(" ")}`, { memberIds: memberIdsOf(cm) }));
}

export function setlistSongItems(perf) {
  const songs = new Map(SONGS.map((song) => [song.id, song]));
  return perf.items.filter((entry) => entry.order > 0 && !entry.referenceOnly).map((entry) => {
    const song = entry.songId ? songs.get(entry.songId) : null;
    // その日の歌唱の注記があれば、ソロかどうかは注記で決める（曲の元の歌唱メンバーではない）
    const noteText = (entry.note ?? "").replace(/（.*?）/g, "");
    const soloToday = entry.note ? /ソロ/.test(entry.note) || (/^歌唱：/.test(noteText) && !/[、・,]/.test(noteText)) : (song?.members ?? []).length === 1;
    const tags = songTags(song).replace("ソロ", "");
    return item("song", entry.songId ?? `${perf.id}#${entry.order}`, entry.title, song?.releaseDate ?? null, `${(song?.center ?? []).join(" ")} ${entry.section} ${entry.form === "unit" ? "ユニット" : ""} ${entry.note ?? ""} ${tags} ${soloToday ? "ソロ" : ""}`, { memberIds: (song?.center ?? []).map((name) => MEMBER_BY_NAME.get(name)).filter(Boolean), center: song?.center ?? [], order: entry.order, songId: entry.songId ?? null });
  });
}

// 結果の集まり。label：何の一覧か（「2024年のライブ」）。order：今の並び（"asc"＝古い順・"desc"＝新しい順・"given"＝答えに出した順）
export function makeResultSet(type, label, items, order = "given") {
  return { type, label, items, order };
}

// ---- 一覧を指す質問か ----
// 【R18】「その3曲で」「その2つのうち」も一覧を指す
// 【R21】「さらに〜に絞って」「並んだ曲の中で」も前の一覧を指す言葉
const REF_WORDS = /その中|そのうち|この中|中から|中で|それらの|その一覧|一覧の|そこから|そっから|その([0-9]+|[二三四五六七八九十])(曲|人|件|作|つ|本|公演|回|枚)(で|の中|のうち|から)|^(じゃあ|では)?[、,\s]*さらに/;
const SORT_DESC = /新しい順|新しいもの順|最近の順|降順/;
const SORT_ASC = /古い順|昔の順|日付順|時系列|昇順|順番に/;
const COUNT_WORDS = /何件|何個|いくつ|何曲|何回|何人|何本|何公演|何作|全部で/;
// 1つ選ぶ言葉 → どれを選ぶか
const PICKS = [
  [/一番上|いちばん上|一つ目|1つ目|1番目|一番目|先頭/, "first"],
  [/一番下|いちばん下|最後の(?!曲)|末尾/, "last"],
  // 【R27】過去の形（「一番早かった」「いちばん新しかった」）・「一番遅い」も同じ
  [/一番新しい|いちばん新しい|一番新しく|いちばん新しく|(一番|いちばん)新しかった|(一番|いちばん)遅(い|かった)|最新の|最近の(?!順)|一番最近|いちばん最近|直近|新しい方|新しいほう|後に出た方|あとに出た方|新しいの(は|って)|新しいもの(は|って)|新しいやつ/, "newest"],
  [/一番古い|いちばん古い|一番古く|いちばん古く|(一番|いちばん)(古|早)かった|最初に出た|一番昔|一番早い|いちばん早い|一番早く|いちばん早く|一番最初|古い方|古いほう|一番前に出た|いちばん前に出た|先に出た方|初めての|はじめての|最初の(?!曲)|古いの(は|って)|古いもの(は|って)|古いやつ/, "oldest"],
];
const NTH = /(\d+)番目|上から(\d+)つ目|(\d+)つ目/;
// 一覧の種類と、質問の中の種類の言葉が合わないときは、一覧を指していない（「一番新しいシングルは？」を、ライブの一覧から選ばない）
const TYPE_WORDS = { live: /ライブ|公演|コンサート|ツアー/, song: /曲|歌/, member: /メンバー|人|子/, event: /予定|イベント|番組|ライブ/, video: /動画|ビデオ/, performance: /公演|日|ライブ/, work: /シングル|アルバム|CD|作品/, tv: /番組|テレビ|出演/ };
const OTHER_KIND_WORDS = /シングル|アルバム|CD|曲|ライブ|公演|動画|番組|テレビ|ラジオ|メンバー|予定/g;

// 絞り込みの言葉にしない言葉
const STOP = ["その中で", "その中の", "その中", "そのうち", "この中", "中から", "中で", "それらの", "その一覧", "一覧", "そこから", "そっから", "やつ", "もの", "のほう", "の方", "ほう", "のは", "のって", "って", "だけ", "のみ", "教えて", "おしえて", "知りたい", "見せて", "ある", "あった", "どれ", "どの", "何", "なに", "は", "の", "が", "を", "に", "で", "も", "と", "か", "？", "?", "公演", "ライブ", "コンサート", "曲", "動画", "予定", "番組", "メンバー", "にして", "して", "並べて", "並べ替えて", "なのは", "なの", "出てるの", "出てる", "歌った", "やった", "披露した", "セトリ", "セットリスト", "では", "一番", "いちばん", "放送された", "放送されたの", "放送した", "放送の", "放送", "されたの", "された", "出たのは", "出たの", "出た", "発売された", "リリースされた", "発売の", "リリースの", "除くと", "除いて", "除いた", "除く", "除き", "抜きで", "抜いて", "以外で", "以外", "会場だったのは", "会場だった", "会場でやったのは", "会場でやった", "でやったのは", "でやった", "の会場", "会場", "抜き出して", "抜き出す", "抜き出し", "取り出して", "絞って", "絞り込んで", "絞ると", "限ると", "限って", "限定すると", "挙げて", "選んで", "だけにすると", "さらに", "発売が", "共演したのは", "共演した", "共演している", "共演してる", "共演",
  // 【R26】一覧の操作の言葉（取り出す・選ぶ・なっている）と、聞く言葉（どっち・誰）は、絞り込みの言葉にしない
  "ピックアップして", "ピックアップ", "抜き出して", "抜き出す", "取り出す", "選び出して", "拾って", "残して", "になってるやつ", "になってる", "になっている", "なってる", "なっている", "務めてるの", "務めてる", "務めている", "務めた", "一緒に", "いっしょに", "どっち", "どちら", "誰", "だれ", "入ってから", "に入って", "だけで", "のだけ", "ものだけ", "やつだけ",
  // 「相方」「もう1人」は、選んだ曲のもう1人のセンター（答え方で選ぶ）なので、絞り込みの言葉にしない
  "相方", "相棒", "もう1人", "もう一人", "もうひとり", "もう片方", "片割れ",
  // 「発売が2025年だったのは」「どの番組だった」の「だった」
  "だったのは", "だったの", "だった",
  // 「除いたら何が残る」の「残る」も操作の言葉
  "何が残る", "残るのは", "残った", "残る", "除いたら", "外したら", "抜いたら",
  // 【v445 qa】選んだものの日付を聞く言葉（「その中で古いほうの公開日は？」）は、絞り込みの言葉にしない（選んだ答えに日付を書く）
  "センターをした", "センターをやった", "センターをやってる", "センターをやっている", "センターしてる", "センターだった", "センターを務めた", "でセンターを", "をした",
  "の公開日は", "公開日", "の発売日は", "発売日", "の放送日は", "放送日", "の日付は", "日付"];
const STOP_NORM = [...new Set(STOP.map((word) => normalizeTerm(word)).filter(Boolean))].sort((a, b) => b.length - a.length);

function filterTerms(raw) {
  // 並べる・選ぶ・数える言葉は、絞り込みの言葉にしない
  let text = String(raw ?? "").normalize("NFKC");
  [SORT_DESC, SORT_ASC, COUNT_WORDS, NTH, ...PICKS.map(([pattern]) => pattern)].forEach((pattern) => (text = text.replace(new RegExp(pattern.source, "g"), " ")));
  // 「その3曲で」「その2人のうち」は、一覧を指す言葉（絞り込みの言葉にしない）
  text = text.replace(/その([0-9]+|[二三四五六七八九十])(曲|人|件|作|つ|本|公演|回|枚)(で|の中|のうち|から)?/g, " ");
  // 【R26】「15曲の中から」「3人のうち」（その が無い言い方）も一覧を指す言葉
  text = text.replace(/([0-9]+|[二三四五六七八九十])(曲|人|件|作|つ|本|公演)(の中|のうち)(から|で)?/g, " ");
  let rest = normalizeTerm(text).replace(/新しい順|古い順|日付順|一番上|一番新しい|一番古い|\d+番目|何件|何個|いくつ|何曲|何回|何人|何本/g, " ");
  // 【R16】1文字のひらがな（助詞「に」「と」など）は、言葉の中を切らない（「ゆにっと」を「ゆ」「っと」にしない）。かたまりの端だけ取る
  STOP_NORM.filter((word) => !/^[ぁ-ん]$/.test(word)).forEach((word) => (rest = rest.split(word).join(" ")));
  // 2文字のひらがな（助詞のかけら）は使わない。ただし質問にカタカナで書かれた言葉（「ソロ」）は使う
  const katakanaOf = (chunk) => chunk.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
  const original = String(raw ?? "").normalize("NFKC");
  // 端の助詞を取る（カタカナで書かれた言葉の「ト」などは取らない）
  rest = rest.split(/\s+/).map((chunk) => (original.includes(katakanaOf(chunk)) ? chunk : chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, ""))).join(" ");
  return rest.split(/\s+/).filter((chunk) => chunk.length >= 2 && (!/^[ぁ-んー]{1,2}$/.test(chunk) || original.includes(katakanaOf(chunk))));
}

// 質問が、前の一覧への操作か。操作でなければ null
// context：{ memberIds（質問の中のメンバー）, year（質問の中の年） }
export function detectResultOp(rawText, resultSet, { memberIds: memberIdsInput = [], year: yearInput = null, hasOtherEntity = false, memberTerms = [] } = {}) {
  let memberIds = memberIdsInput.slice();
  if (!resultSet?.items?.length) return null;
  let raw = String(rawText ?? "").normalize("NFKC");
  // 【R26】人の名前の書き方（愛称・下の名前「いおり」）は、人の条件として読むので、言葉の絞り込みにしない
  const memberTermWords = memberIds.length ? memberTerms.map((term) => normalizeTerm(term)).filter((term) => term.length >= 2) : [];
  // 年月（「2026年9月だけにして」）：その月の項目
  // 【R17】日付の比べ方（「2025年以降」「2024年より前」）：言葉の絞り込みには使わず、日付で絞る
  // 【R26】年代（「2020年代に入ってから」「2010年代の」）：その10年の間
  const decade = /((?:19|20)\d)0年代(に入って(から)?|以降|に)?/.exec(raw);
  const dateCmp = decade ? null : /(20\d{2})年\s*(?:(\d{1,2})月)?\s*(以降|以前|より前|より後|から|まで)(に)?/.exec(raw);
  const dateCompare = decade ? { year: `${decade[1]}0`, month: null, op: /以降|入って/.test(decade[2] ?? "") ? "以降" : "年代", label: `${decade[1]}0年代${/以降|入って/.test(decade[2] ?? "") ? "以降" : ""}` } : dateCmp ? { year: dateCmp[1], month: dateCmp[2] ? String(Number(dateCmp[2])).padStart(2, "0") : null, op: dateCmp[3], label: dateCmp[0].replace(/に$/, "") } : null;
  if (decade) raw = raw.replace(decade[0], " ");
  if (dateCmp) {
    // 【R26】「2019年までに出た曲以外」：日付の比べ方そのものを除く（逆の比べ方にする）
    const after = raw.slice(dateCmp.index + dateCmp[0].length);
    const negated = /^\s*(に)?(出た|発売された|発売した|リリースされた|発売の|リリースの)?(曲|もの|やつ|の)?(は|を)?(以外|除いて|除く|除き|抜いて|外して|じゃない)/.exec(after);
    if (negated && dateCompare) {
      const inverse = { 以降: "より前", から: "より前", 以前: "より後", まで: "より後", より前: "以降", より後: "以前" }[dateCompare.op];
      if (inverse) {
        dateCompare.op = inverse;
        dateCompare.label = `${dateCompare.year}年${dateCompare.month ? `${Number(dateCompare.month)}月` : ""}${inverse}`;
        dateCompare.negated = true;
        raw = `${raw.slice(0, dateCmp.index)} ${after.slice(negated[0].length)}`;
      } else raw = raw.replace(dateCmp[0], " ");
    } else raw = raw.replace(dateCmp[0], " ");
  }
  // 【R26】除く言葉（「フェスは外して」「東京以外でやった」「〜は抜いて」）：その言葉が入った項目を除く（言葉の絞り込みの逆）。
  // 曲の種類・センター・人の否定は、曲の条件（構造）で読むので、ここでは言葉だけ（applyResultOp で、構造の否定が無いときだけ使う）
  const negTerms = [];
  raw = raw.replace(/([^\s、,。？?！!]{1,24}?)(?:は|を)?(?:除いて|除く|除き|除いた|除外して|除外|以外(?:で|の|は)?|抜きで|抜いて|抜いた|抜くと|除くと|外して|外した|外すと|はずして)/g, (whole, head) => {
    const chunks = head.replace(/[「」『』"]/g, "").split(/その中から|その中で|そのうち|この中で|中から|から|の|が|は|を|で|に/).map((chunk) => chunk.trim()).filter(Boolean);
    const generic = /^(曲|もの|やつ|人|メンバー|公演|ライブ|項目)$/;
    const word = [...chunks].reverse().find((chunk) => !generic.test(chunk));
    // 曲の種類・センター・人の名前の否定は、今までの読み方（構造の条件）に任せる（ここでは外さない）
    if (!word || normalizeTerm(word).length < 2 || /センター|表題曲|全員曲|ユニット曲|ソロ|カップリング|アルバム|配信|全員/.test(word) || MEMBERS.some((member) => word.includes(member.name) || member.name.includes(word))) return whole;
    negTerms.push(word);
    return ` ${head.slice(0, head.lastIndexOf(word))} `;
  });
  // 【R27】人の一覧の日付は誕生日：年・日付の比べ方は「生まれ」と言ったときだけ（「そのうち2025年にやったのは？」は記録の年で、誕生日ではない）
  if (resultSet.type === "member" && (dateCompare || yearInput || /(19|20)\d{2}年/.test(raw)) && !/生まれ|誕生|年生|年上|年下/.test(raw)) return null;
  const yearMonth = /(20\d{2})年\s*(\d{1,2})月/.exec(raw);
  const month = yearMonth ? `${yearMonth[1]}-${String(Number(yearMonth[2])).padStart(2, "0")}` : null;
  const year = month || dateCompare ? null : yearInput;
  // 【R26】「今もグループにいる」「もうグループにいない」：メンバーの一覧では、今の状態の言葉（現役・卒業）にそろえる
  if (resultSet.type === "member") raw = raw.replace(/今も(グループ|＝LOVE|=LOVE|イコラブ)?(に)?(い|残って)(る|います)(メンバー|人|子)?/g, " 現役 ").replace(/もう(グループ|＝LOVE|=LOVE|イコラブ)?(に)?(いない|残っていない)(メンバー|人|子)?|卒業(した|して(い)?る)(メンバー|人|子)?/g, " 卒業 ");
  // 【R26】「野口衣織と諸橋沙夏以外は」：名前のあとの「以外・除いて」は、その人を除く（言葉の絞り込みにしない）
  const negMemberIds = memberIds.length && /(以外|を除いて|は除いて|を除く|を抜いて|は抜いて|を外して|は外して|じゃない)/.test(raw) && memberTerms.length && memberTerms.every((term) => { const at = normalizeTerm(raw).indexOf(normalizeTerm(term)); const mark = /(以外|除いて|除く|抜いて|外して|じゃない)/.exec(raw); return at >= 0 && mark && at < normalizeTerm(raw.slice(0, mark.index)).length; }) ? memberIds.slice() : [];
  if (negMemberIds.length) {
    memberIds = [];
    raw = raw.replace(/(以外|を除いて|は除いて|を除く|を抜いて|は抜いて|を外して|は外して|じゃない)/g, " ");
  }
  const ref = REF_WORDS.test(raw);
  const sort = SORT_DESC.test(raw) ? "desc" : SORT_ASC.test(raw) ? "asc" : null;
  // 【R18】「その中で最初に歌った曲」：一覧を指す言葉があるときだけ、並びの最初・最後を選ぶ（一覧を指さない「最後に歌った曲は？」は曲順の質問）
  let pickEntry = PICKS.find(([pattern]) => pattern.test(raw)) ?? (ref && /最初に(歌|やっ|披露)/.test(raw) ? [null, "first"] : ref && /最後に(歌|やっ|披露)/.test(raw) ? [null, "last"] : undefined);
  // 【R27】人の一覧の日付は誕生日：「一番最初にしたのは誰」「一番最近の人」は誕生日の順ではない（生まれ・年上・年下と言ったときだけ誕生日で選ぶ）
  if (resultSet.type === "member" && pickEntry && ["newest", "oldest"].includes(pickEntry[1]) && !/生まれ|誕生|年上|年下|若い|年長|年少/.test(raw)) return null;
  const nth = NTH.exec(raw);
  // 数える言葉は、一覧の種類に合うときだけ（公演の一覧に「何人入った？」は数えない）
  const unitOk = { member: /何人|何件|いくつ|全部で/, song: /何曲|何件|いくつ|全部で/, performance: /何回|何公演|何件|いくつ|全部で/, live: /何回|何件|何公演|いくつ|全部で/, video: /何本|何件|いくつ|全部で/ }[resultSet.type];
  const count = COUNT_WORDS.test(raw) && (!unitOk || unitOk.test(raw));
  // 別の種類の言葉（ライブの一覧なのに「シングル」）があれば、一覧を指していない
  const kinds = raw.match(OTHER_KIND_WORDS) ?? [];
  const typeWord = TYPE_WORDS[resultSet.type];
  const kindMismatch = kinds.length > 0 && !kinds.some((word) => typeWord?.test(word));
  if (kindMismatch && !ref) return null;
  // 「その中で」が無いときは、短い質問（言い直しの無い操作だけ）に限る
  const short = normalizeTerm(raw).length <= 14;
  // 【R16】「その中で」が無くても、短い言葉だけの質問で、一覧の項目に当たるものがあれば絞り込み（「代々木のは？」「2022年のほう」「表題曲だけにして」）
  // 当たる項目が無ければ、一覧の操作にしない（新しい質問として答える）
  if (dateCompare && (ref || normalizeTerm(raw).length <= 14)) return { ref: true, sort, pick: nth ? { index: Number(nth[1] ?? nth[2] ?? nth[3]) - 1 } : pickEntry ? { which: pickEntry[1] } : null, count, terms: [], shown: {}, memberIds, year: null, month: null, centerCount: null, dateCompare, negTerms: negTerms.map((word) => normalizeTerm(word)), negShown: negTerms, negMemberIds };
  if (!ref && !sort && !pickEntry && !nth && !count && normalizeTerm(raw).length <= 16 && !/いつ|誰|だれ|何歳|どこ|何時|何日|なぜ|どうして/.test(raw) && !/その曲|この曲|その歌|その人|この人|その子|それ|これ|その日|そのとき|その時/.test(raw)) {
    const implicitTerms = filterTerms(raw).filter((term) => !/^\d{4}年?$/.test(term) && !/^\d{4}年\d{1,2}月$/.test(term));
    if (implicitTerms.length || year || month) {
      const hits = resultSet.items.filter((entry) => implicitTerms.every((term) => entry.search.includes(term)) && (!year || String(entry.date ?? "").startsWith(String(year))) && (!month || String(entry.date ?? "").startsWith(month)));
      // 一覧が1件だけのときは、その1件に当たれば、それを選んだことにする（「中野サンプラザのほう」）
      if (hits.length && (hits.length < resultSet.items.length || resultSet.items.length === 1)) return { ref: false, implicit: true, sort: null, pick: null, count: false, terms: implicitTerms, shown: Object.fromEntries(implicitTerms.map((term) => {
        const katakana = term.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
        return [term, raw.includes(katakana) ? katakana : term];
      })), memberIds, year, month };
    }
    return null;
  }
  if (!ref && !(short && (sort || pickEntry || nth || (count && !hasOtherEntity)))) return null;
  if (hasOtherEntity && !ref) return null;
  // 【R21】「Wセンターじゃないのは？」も、センターが1人の曲（否定）
  const centerCount = /センターが?(1人|一人|ひとり|単独)|(1人|一人|ひとり)(だけ)?(が|で)センター|ソロセンター|(Wセンター|ダブルセンター)(の曲)?(は|を)?(除|以外|抜)|(Wセンター|ダブルセンター)(じゃない|ではない|でない)/.test(raw) ? 1 : /センターが?(2人|二人|ふたり)|Wセンター|ダブルセンター/.test(raw) && resultSet.type === "song" ? 2 : null;
  // 【R18】1つ選んで、その項目のこと（センター・発売日など）を聞くときは、聞いていることの言葉を絞り込みに使わない
  // 【R27】選んだ項目について聞いていること（「は何の番組？」「は何年の作品？」「はいつ？」）も、絞り込みの言葉にしない
  const pickRaw = pickEntry || nth ? raw.replace(/最初に(歌|やっ|披露し)(った|た)?|最後に(歌|やっ|披露し)(った|た)?/g, " ").replace(/(の)?(センター|発売日|何枚目|歌唱メンバー|カップリング|収録曲)(は|って|を|が)?(誰|だれ|いつ|何)?[？?]?$/, " ").replace(/(は|って)(何の|なんの|何て|どの|どこの|何年の|何月の)[^、。？?]{0,8}[？?]?$|(は|って)(何年|何月何日|何日|いつ|どこ|何)(の)?(作品|番組|こと)?(だっけ|なの|ですか)?[？?]?$/, " ") : raw;
  const terms = (ref ? filterTerms(pickRaw.replace(/(Wセンター|ダブルセンター|表題曲|全員曲|ユニット曲|ソロ曲|ソロ|アルバム|配信限定)(の曲)?(は|を)?(除くと|除いて|除いた|除く|除外|以外|抜くと|抜いて|抜き)/g, " ").replace(/(ちょうど)?([0-9]+|[一二三四五]|ふた|ひと)人(だけ)?(で|の)?(歌う|歌って(い)?る|歌唱|組)?/g, " ").replace(/センターが?(1人|一人|ひとり|2人|二人|ふたり|単独)/g, " ")).filter((term) => !/^\d{4}年\d{1,2}月$/.test(term)) : []).filter((term) => !memberTermWords.some((word) => word.includes(term) || term.includes(word)));
  // 【R27】人の一覧で、どの人にも当たらない言葉（「時期」「球場」）は、人の性質ではない（一覧の操作にしない。記録の続きなどほかの読み方に任せる）
  if (resultSet.type === "member" && terms.length && !pickEntry && !nth && !sort && !count && terms.some((term) => !resultSet.items.some((entry) => entry.search.includes(term)))) return null;
  // 答えに書くときは、質問に書かれた形（カタカナ）で（探すときはひらがなにそろえている）
  const shown = Object.fromEntries(terms.map((term) => {
    const katakana = term.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
    return [term, raw.includes(katakana) ? katakana : term];
  }));
  return { ref, sort, pick: nth ? { index: Number(nth[1] ?? nth[2] ?? nth[3]) - 1 } : pickEntry ? { which: pickEntry[1] } : null, count, terms, shown, memberIds, year, month, centerCount, dateCompare, negTerms: negTerms.map((word) => normalizeTerm(word)), negShown: negTerms, memberRole: /センター/.test(raw) ? "center" : /歌|参加|入って|一緒/.test(raw) ? "singer" : null, negMemberIds };
}

function byDate(items, dir) {
  return items.slice().sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")) * (dir === "desc" ? -1 : 1));
}

// 操作をする。戻り値：{ items, order, applied（したことの説明）, picked（1つ選んだ項目）, empty（絞り込みで何も残らない） }
export function applyResultOp(resultSet, op) {
  let items = resultSet.items.slice();
  let order = resultSet.order;
  const applied = [];
  // 絞り込み：メンバー・年・言葉（全部の条件に合う項目だけ）
  if (op.memberIds.length) {
    // 【R26】「〜も一緒に歌ってる」「〜が参加してる」：曲の一覧は歌唱メンバーで見る（センターの言葉があればセンター）
    items = items.filter((entry) => op.memberIds.every((id) => (op.memberRole === "singer" && entry.singerIds ? entry.singerIds.includes(id) : (entry.memberIds ?? []).includes(id)) || ((op.memberRole !== "singer" || !entry.singerIds) && entry.search.includes(normalizeTerm(MEMBERS.find((member) => member.id === id)?.name ?? "~")))));
    applied.push(`メンバー（${op.memberIds.map((id) => MEMBERS.find((member) => member.id === id)?.name).join("・")}）`);
  }
  // 【R26】名前を挙げた人を除く（「野口衣織と諸橋沙夏以外」）
  if (op.negMemberIds?.length) {
    items = items.filter((entry) => !op.negMemberIds.some((id) => (entry.memberIds ?? []).includes(id)));
    applied.push(`${op.negMemberIds.map((id) => MEMBERS.find((member) => member.id === id)?.name).join("・")}を除く`);
  }
  // 【R18】曲の条件（構造）：一覧の曲の記録に当てる
  if (op.songConstraints?.length) {
    items = items.filter((entry) => {
      const song = SONG_BY_ID.get(entry.songId ?? entry.id);
      return Boolean(song) && op.songConstraints.every((constraint) => constraint.test(song));
    });
    applied.push(op.songConstraints.map((constraint) => constraint.label).join("・"));
  }
  if (op.year) {
    items = items.filter((entry) => String(entry.date ?? "").startsWith(String(op.year)));
    applied.push(`${op.year}年`);
  }
  if (op.dateCompare) {
    const { year, month, op: how } = op.dateCompare;
    const start = `${year}-${month ?? "01"}-01`;
    const end = `${year}-${month ?? "12"}-31`;
    const decadeEnd = `${String(Number(year) + 9)}-12-31`;
    const test = { 以降: (d) => d >= start, から: (d) => d >= start, 以前: (d) => d <= end, まで: (d) => d <= end, より前: (d) => d < start, より後: (d) => d > end, 年代: (d) => d >= start && d <= decadeEnd }[how];
    items = items.filter((entry) => entry.date && test(String(entry.date)));
    applied.push(op.dateCompare.label);
  }
  // センターが1人・2人（「その中でセンターが1人の曲は？」）
  if (op.centerCount) {
    items = items.filter((entry) => (entry.center ?? []).length === op.centerCount && !(entry.center ?? []).includes("全員"));
    // 【v449 qa2】曲の条件の札が同じことを言っているとき（「Wセンターを除く（センターが1人）」）は重ねて書かない
    if (!applied.some((label) => label.includes(`センターが${op.centerCount}人`))) applied.push(`センターが${op.centerCount}人`);
  }
  if (op.month) {
    items = items.filter((entry) => String(entry.date ?? "").startsWith(op.month));
    applied.push(`${op.month.slice(0, 4)}年${Number(op.month.slice(5, 7))}月`);
  }
  // 【R26】除く言葉：その言葉が入った項目を除く（曲の条件に否定が無いときだけ。曲の種類・センターの否定は構造で読んでいる）
  const negTerms = (op.negTerms ?? []).filter((term) => !(op.songConstraints ?? []).some((constraint) => constraint.op === "ne") && !(op.terms ?? []).includes(term));
  if (negTerms.length) {
    items = items.filter((entry) => !negTerms.some((term) => entry.search.includes(term)));
    applied.push(`「${(op.negShown ?? negTerms).join("・")}」を除く`);
  }
  const terms = op.terms.filter((term) => !/^\d{4}年?$/.test(term) && !op.memberIds.some((id) => normalizeTerm(MEMBERS.find((member) => member.id === id)?.name ?? "").includes(term) || term.includes(normalizeTerm(MEMBERS.find((member) => member.id === id)?.name ?? "~"))));
  if (terms.length) {
    items = items.filter((entry) => terms.every((term) => entry.search.includes(term)));
    applied.push(`「${terms.map((term) => op.shown?.[term] ?? term).join("・")}」`);
  }
  if (!items.length) return { items, order, applied, picked: null, empty: true };
  if (op.sort) {
    items = byDate(items, op.sort);
    order = op.sort;
    applied.push(op.sort === "desc" ? "新しい順" : "古い順");
  }
  let picked = null;
  if (op.pick) {
    if (op.pick.which === "newest") picked = byDate(items, "desc")[0];
    else if (op.pick.which === "oldest") picked = byDate(items, "asc")[0];
    else if (op.pick.which === "first") picked = items[0];
    else if (op.pick.which === "last") picked = items.at(-1);
    else if (Number.isInteger(op.pick.index)) picked = items[op.pick.index] ?? null;
    applied.push(op.pick.which === "newest" ? "一番新しいもの" : op.pick.which === "oldest" ? "一番古いもの" : op.pick.which === "first" ? `今の並び（${order === "desc" ? "新しい順" : order === "asc" ? "古い順" : "答えに出した順"}）の一番上` : op.pick.which === "last" ? "今の並びの一番下" : `今の並びの${(op.pick.index ?? 0) + 1}番目`);
  } else if (items.length === 1 && (terms.length || op.memberIds.length || op.year || op.songConstraints?.length)) picked = items[0];
  return { items, order, applied, picked, empty: false };
}

export const RESULT_TYPE_LABELS = { live: "ライブ", song: "曲", member: "メンバー", event: "予定", video: "動画", performance: "公演", work: "作品", tv: "テレビ出演", activity: "出演作", commercial: "CM・企業コラボ" };

export function itemLine(entry, index) {
  const date = entry.date ? `${fmt(entry.date)}${entry.endDate && entry.endDate !== entry.date ? `〜${fmt(entry.endDate)}` : ""}` : "";
  return `${index + 1}. ${entry.label}${date ? `（${date}${entry.venue ? `・${entry.venue}` : ""}）` : entry.venue ? `（${entry.venue}）` : ""}`;
}

export { fmt as formatResultDate };
