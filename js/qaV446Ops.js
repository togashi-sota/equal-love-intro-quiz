// 質問AI v446 qa2：今までの答え方が読み取れなかった質問に、共通の部品で答える（2026-12-14 新設）。DOM に触れない。
//
// ここで受け持つ型（どれもデータにあることだけを答える。無いものは推測しない）：
//   1. 場所 → 都道府県・会場（「IGアリーナって何県？」「LuckyFes'25ってどこでやってた？」「そこって何県？」）
//      聖地のデータ（js/data/seichiSpots.js の prefecture・city）と、ライブの記録・曲順のデータの会場（venue）から。
//      「そこ」「その会場」「その球場」などは、前の答えの文に出た場所（1つに決まるときだけ）を指す。
//   2. 曲名の条件＋聞きたいこと（「タイトルに『夏』の字がある曲、センターは誰？」「『ラブ』で始まる曲、センターはそれぞれ誰？」）
//      曲名に入っている・で始まる・で終わる言葉と、表題曲・ユニット曲などの種類で曲を選び、聞きたいことを1曲ずつ答える。
//   3. 前の答えの一覧（曲・人 2〜8件）への、名前を言わない聞き方（「センターは誰？」「それぞれいつ出た？」「誰のソロ？」）
//   4. 売上の一番（「一番売れたシングル」「売上トップ」）：オリコン推定累積売上のシングルの中の順位（js/data/cdSales.js）
//   5. 誕生日が近い順（「次に誕生日が来る現役メンバー」「いちばん最近誕生日だった人」）：メンバーのデータの誕生日
// 聞きたいことの答え（センター・発売日など）は、今までの答え方に1曲・1人ずつ聞き直して作る（答え方を二重に持たない）。
// 後ろ読みの正規表現は使わない（古い iPhone の Safari）。
import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
// 聖地の場所は、すでに読み込まれている小さな索引（名前・都道府県・市区町村）を使う（データ本体 826KB は読まない。iPhone で軽く）
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { CD_SALES_SINGLES, ORICON_CUMULATIVE_ORDER_SOURCE } from "./data/cdSales.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { matchLiveShows } from "./qaLiveShows.js";
import { normalizeTerm } from "./qaText.js";
import { makeResultSet, songItems, memberItems } from "./qaResultSet.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";

const NOTE = "アプリに登録された情報だけで答えています。登録に無いことは、実際に無かったという意味ではありません。";
const nfkc = (text) => String(text ?? "").normalize("NFKC");
const fmtDate = (dateText) => {
  const [year, month, day] = String(dateText ?? "").split("-").map(Number);
  return day ? `${year}年${month}月${day}日` : "";
};
function answerOf(intent, fields) {
  return { status: "answer", intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], note: NOTE, ...fields };
}
function notFoundOf(intent, text, fields = {}) {
  return { status: "notFound", intent, text, details: [], evidence: [], links: [], candidates: [], related: [], note: NOTE, ...fields };
}

// ===== 1. 場所 → 都道府県・会場 =====
// 名前のかっこの中（別名）とかっこの外を、それぞれ探す言葉にする。「〜周辺」「〜など」は外す
const stripTail = (text) => String(text ?? "").replace(/(周辺|付近|一帯|の沿線|沿線|など)$/, "");
const placeKey = (text) => normalizeTerm(stripTail(nfkc(text).replace(/[（(][^）)]*[）)]/g, "").trim()));
// 場所の名前として弱すぎる言葉（ふつうの言葉と取り違える）
const WEAK_PLACE = /^(公園|駅|海|川|山|島|橋|学校|神社|お寺|ホテル|カフェ|スタジオ|ホール|会場|東京|大阪|名古屋|横浜|京都|福岡|札幌)$/;
let placeIndex = null;
function buildPlaceIndex() {
  const entries = [];
  SEICHI_SEARCH_SPOTS.forEach(([spotId, name, prefecture, city]) => {
    const spot = { spotId, name, prefecture, city };
    if (!spot.prefecture) return;
    const keys = new Set([placeKey(spot.name)]);
    const inner = /[（(]([^）)]+)[）)]/.exec(nfkc(spot.name))?.[1];
    if (inner && !/など|閉館|旧|のたもと|周辺/.test(inner)) keys.add(normalizeTerm(inner));
    [...keys].filter((key) => key.length >= 3 && !WEAK_PLACE.test(key)).forEach((key) => entries.push({ key, name: spot.name.replace(/[（(](閉館)[）)]/, ""), prefecture: spot.prefecture, city: spot.city ?? null, spotId: spot.spotId }));
  });
  // 長い名前から当てる（「東京ドームシティ」を「東京ドーム」より先に）
  entries.sort((a, b) => b.key.length - a.key.length);
  return entries;
}
function places() {
  if (!placeIndex) placeIndex = buildPlaceIndex();
  return placeIndex;
}
// 文の中の場所（聖地のデータにある名前）。重なる短い名前は除く
export function findPlacesInText(text) {
  const hay = normalizeTerm(nfkc(text));
  const found = [];
  let rest = hay;
  places().forEach((entry) => {
    if (!rest.includes(entry.key)) return;
    if (found.some((other) => other.spotId === entry.spotId)) return;
    found.push(entry);
    rest = rest.split(entry.key).join("\u0000");
  });
  return found;
}
// 質問の主語（「ロックハート城って何県？」の「ロックハート城」）を名前に含む場所（1つに決まるときだけ）。
// 聖地のデータの名前が長いとき（「大理石村ロックハート城」）にも当たるように
export function findPlaceBySubject(text) {
  const head = nfkc(text).replace(/^(じゃあ|では|ちなみに|あと|ねえ|ところで)[、,\s]*/, "").split(/って|は(?!ー)|が|の(場所|住所|所在地|都道府県)|ってどこ|[、,？?]/)[0];
  const key = normalizeTerm(head ?? "");
  if (key.length < 4 || WEAK_PLACE.test(key)) return null;
  const hits = [...new Map(places().filter((entry) => entry.key.includes(key)).map((entry) => [entry.spotId, entry])).values()];
  return hits.length === 1 ? hits[0] : null;
}
// 会場の名前（ライブの記録・曲順のデータの venue）を、聖地のデータの場所にする
function placeOfVenue(venueName) {
  const key = placeKey(venueName);
  if (key.length < 3) return null;
  return places().find((entry) => entry.key === key) ?? places().find((entry) => key.includes(entry.key) && entry.key.length >= 4) ?? places().find((entry) => entry.key.includes(key) && key.length >= 4) ?? null;
}
const ASK_PREF = /何県|何都道府県|どこの県|どの県|どこの都道府県|どの都道府県|都道府県(で|は|って|を)|都道府県$|県はどこ|県にある|何府|何道/;
const ASK_CITY = /何区|何市|どこの区|どこの市|市区町村|何町/;
const ASK_VENUE = /会場|どこで(やっ|あっ|開|行われ|開催)|どこでやる|どこである|開催(地|場所)|(やった|開かれた|あった)場所/;
// 指す言葉（「そこ」「その会場」「その球場」…）
const PLACE_POINTER = /^(じゃあ|では|ちなみに|あと|で)?[、,\s]*(そこ|それ|あそこ|その(会場|球場|場所|美術館|博物館|資料館|駅|公園|海浜公園|遊園地|海水浴場|ドーム|アリーナ|スタジアム|ホール|島|橋|お店|店|施設|神社|お寺|ホテル|ビーチ|学校|劇場|スタジオ|建物|ロケ地|撮影地|聖地))/;
export function readPlaceAsk(rawText) {
  const raw = nfkc(rawText).trim();
  const pref = ASK_PREF.test(raw);
  const city = !pref && ASK_CITY.test(raw);
  const venue = !pref && !city && ASK_VENUE.test(raw);
  if (!pref && !city && !venue) return null;
  // ほかのことも一緒に聞いている（「〜の出身のメンバー」「〜にある聖地」「1曲目」）ときは、ここで答えない
  if (/出身|生まれ|メンバー(は|って|っている|いる)|聖地(は|で|って|が|の数|いくつ)|何か所|いくつ|曲目|セトリ|歌った|撮影され|撮った(曲|MV)|MVは|何曲|何人|誰|いつ|何日|何時|チケット|行き方|アクセス|近く/.test(raw.replace(/何県|何区|何市/g, ""))) return null;
  return { pref, city, venue, pointer: PLACE_POINTER.test(raw) };
}
function placeLine(place, ask) {
  if (ask.city) return place.city ? `「${place.name}」は${place.prefecture}${place.city}にあります。` : `「${place.name}」は${place.prefecture}にあります（市区町村は登録されていません）。`;
  return `「${place.name}」は${place.prefecture}${place.city ? `（${place.city}）` : ""}にあります。`;
}
// ライブ・フェスの名前 → 会場（1つに決まるときだけ）
function venueOfShowQuestion(rawText) {
  const found = matchLiveShows(rawText);
  const shows = found?.shows ?? [];
  if (!shows.length || shows.length > 3) return null;
  const venueNames = [...new Set(shows.flatMap((show) => [...(show.perfs ?? []).map((perf) => perf.venue), ...(show.venues ?? []).map((venue) => venue.name)]).filter(Boolean).map((name) => nfkc(name)))];
  // 同じ会場の書き方の違い（「横浜スタジアム（ファイナル）」と「横浜スタジアム」）は1つにまとめる
  const distinct = [];
  venueNames.forEach((name) => {
    const key = placeKey(name);
    if (!distinct.some((other) => placeKey(other) === key || placeKey(other).includes(key) || key.includes(placeKey(other)))) distinct.push(name);
  });
  if (shows.length !== 1 || distinct.length !== 1) return null;
  const show = shows[0];
  return { show, venue: distinct[0], perfId: show.perfs?.[0]?.id ?? null, liveId: show.liveId ?? null };
}
const baseShowTitle = (title) => nfkc(title).replace(/[（(](初日|1日目|2日目|DAY\s*\d)[）)]$/i, "");
export function answerPlaceAsk(rawText, { previousText = null } = {}) {
  const ask = readPlaceAsk(rawText);
  if (!ask) return null;
  const raw = nfkc(rawText);
  // 指す言葉：前の答えの文に出た場所（1つに決まるときだけ）
  if (ask.pointer) {
    if (!previousText || ask.venue) return null;
    const list = findPlacesInText(previousText);
    const kind = PLACE_POINTER.exec(raw)?.[3] ?? null;
    const typed = kind && list.length > 1 ? list.filter((place) => place.name.includes(kind) || (kind === "球場" && /スタジアム|球場|ドーム/.test(place.name))) : list;
    if (typed.length !== 1) return null;
    const place = typed[0];
    return answerOf("placePrefecture", { text: placeLine(place, ask), answerPlace: place, contextNote: `「${PLACE_POINTER.exec(raw)[2]}」は、前の答えの「${place.name}」として答えています。`, evidence: [{ label: "聖地巡礼の記録（場所の都道府県・市区町村）", checkedAt: null, urls: [] }], sourceRecords: [{ file: "js/data/seichiSpots.js", key: place.spotId }] });
  }
  // ライブ・フェスの名前（「LuckyFes'25」「ロッキン2026」「9周年のライブ」）→ 会場
  // ライブの名前は、質問の中に書かれているときだけ（会話で選んでいるライブには当てない）
  const show = /ライブ|公演|コンサート|フェス|ツアー|周年|ロッキン|ROCK IN|Fes|FES|ドーム|アリーナ|スタジアム|武道館|TIF|IDOL|卒コン/i.test(raw) ? venueOfShowQuestion(raw) : null;
  const namedFull = findPlacesInText(raw.replace(/[？?]$/, ""));
  const bySubject = namedFull.length ? null : findPlaceBySubject(raw);
  const named = namedFull.length ? namedFull : bySubject ? [bySubject] : [];
  const liveWords = /ライブ|公演|コンサート|フェス|ツアー|周年|ロッキン|ROCK IN|出た(とき|時)|やった(とき|時)/i.test(raw);
  // 場所の名前をそのまま聞いた（「IGアリーナって何県？」）：ライブの言葉が無ければ、場所として答える
  if ((ask.pref || ask.city) && named.length === 1 && !liveWords) {
    const place = named[0];
    return answerOf("placePrefecture", { text: placeLine(place, ask), answerPlace: place, evidence: [{ label: "聖地巡礼の記録（場所の都道府県・市区町村）", checkedAt: null, urls: [] }], sourceRecords: [{ file: "js/data/seichiSpots.js", key: place.spotId }] });
  }
  if (show) {
    const place = placeOfVenue(show.venue);
    const title = baseShowTitle(show.show.title);
    const records = [show.perfId ? { file: "js/data/setlists.js", key: show.perfId } : null, show.liveId ? { file: "js/data/liveHistory.js", key: show.liveId } : null, place ? { file: "js/data/seichiSpots.js", key: place.spotId } : null].filter(Boolean);
    if ((ask.pref || ask.city) && !place) return null;
    const venueText = nfkc(show.venue);
    const where = place ? `${place.prefecture}${place.city ? `${place.city}` : ""}` : null;
    const text = ask.pref ? `${title}の会場は${venueText}で、${place.prefecture}${place.city ? `（${place.city}）` : ""}にあります。` : ask.city ? `${title}の会場は${venueText}で、${where}にあります。` : `${title}の会場は${venueText}です${where ? `（${where}）` : ""}。`;
    return answerOf("showVenue", { text, answerPlace: place, subjectPerfId: show.perfId, evidence: [{ label: "ライブの記録・セットリスト（会場）", checkedAt: null, urls: [] }, ...(place ? [{ label: "聖地巡礼の記録（場所の都道府県）", checkedAt: null, urls: [] }] : [])], sourceRecords: records });
  }
  // 場所の名前（聖地のデータにある名前）→ 都道府県
  if ((ask.pref || ask.city) && named.length === 1) {
    const place = named[0];
    return answerOf("placePrefecture", { text: placeLine(place, ask), answerPlace: place, evidence: [{ label: "聖地巡礼の記録（場所の都道府県・市区町村）", checkedAt: null, urls: [] }], sourceRecords: [{ file: "js/data/seichiSpots.js", key: place.spotId }] });
  }
  return null;
}

// ===== 2. 曲名の条件 =====
const QO = "[『「\"']";
const QC = "[』」\"']";
const TITLE_RULES = [
  { mode: "start", re: new RegExp(`(タイトル|曲名|題名|名前)?(が|は)?[、,\\s]*${QO}([^』」"']{1,12})${QC}(から|で)(始ま|はじま)(る|って(る|いる))`) },
  { mode: "end", re: new RegExp(`(タイトル|曲名|題名|名前)?(が|は)?[、,\\s]*${QO}([^』」"']{1,12})${QC}で(終わ|おわ)(る|って(る|いる))`) },
  { mode: "contains", re: new RegExp(`(タイトル|曲名|題名)(に|で|の中に)?[、,\\s]*${QO}([^』」"']{1,12})${QC}(の字|という字|って字|の文字|という文字|って文字|という言葉|って言葉|の言葉)?(が|の)?(入って|入る|含まれ|つい|付い|ある)`) },
  { mode: "contains", re: new RegExp(`()()${QO}([^』」"']{1,12})${QC}(の字|という字|って字|の文字|という言葉|って言葉)?(って|が|の)?(入って|入る|含まれ|つい|付い)(る|てる|ている|た)?(曲名|タイトル|題名)`) },
];
const SONG_NOUN = /^(の)?(表題曲|全員曲|ユニット曲|ソロ曲|カップリング曲|カップリング|配信限定曲|配信限定シングル|配信曲|シングル|曲名の曲|タイトルの曲|曲)/;
export function readTitleCondition(rawText) {
  const raw = nfkc(rawText).trim();
  for (const rule of TITLE_RULES) {
    const match = rule.re.exec(raw);
    if (!match) continue;
    const term = match[3];
    // 条件のあと：曲の言葉（「曲」「表題曲」…）まで。その先が聞きたいこと
    let after = raw.slice(match.index + match[0].length).replace(/^(る|いる|てる|ている|た|の)?/, "");
    after = after.replace(/^(曲名|タイトル|題名)(の)?/, "");
    const noun = SONG_NOUN.exec(after);
    if (!noun && !/^(曲名|タイトル)/.test(raw.slice(match.index))) continue;
    const head = `${raw.slice(0, match.index)}${noun ? noun[0] : ""}`;
    const rest = (noun ? after.slice(noun[0].length) : after).replace(/^(って|は|が|で|を|の)?[、,\s]*/, "").replace(/^(あれ|それ|これ|その曲|それら)(って|は|の)?[、,\s]*/, "").trim();
    return { term, mode: rule.mode, head: `${head}`, rest, nounWord: noun?.[2] ?? "曲" };
  }
  return null;
}
function songsOfCondition(cond) {
  const key = normalizeTerm(cond.term);
  if (!key) return [];
  let songs = SONGS.filter((song) => {
    const title = normalizeTerm(song.title);
    return cond.mode === "start" ? title.startsWith(key) : cond.mode === "end" ? title.endsWith(key) : title.includes(key);
  });
  const word = cond.nounWord;
  const head = cond.head;
  if (/表題曲/.test(word) || /表題曲/.test(head)) songs = songs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
  else if (/全員曲/.test(word)) songs = songs.filter((song) => song.category === CATEGORY.GROUP_SONG);
  else if (/ユニット曲/.test(word)) songs = songs.filter((song) => song.category === CATEGORY.UNIT_SONG);
  else if (/ソロ曲/.test(word)) songs = songs.filter((song) => (song.members ?? []).length === 1);
  else if (/カップリング/.test(word)) songs = songs.filter((song) => song.category !== CATEGORY.TITLE_TRACK && song.category !== CATEGORY.SPECIAL);
  else if (/配信/.test(word)) songs = songs.filter((song) => /配信/.test(song.single ?? ""));
  else if (/シングル/.test(word)) songs = songs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
  return songs.slice().sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
}
const MODE_WORD = { start: "で始まる", end: "で終わる", contains: "が入っている" };
const KIND_LABEL = (word) => (/表題曲|シングル/.test(word) ? "表題曲" : /全員曲/.test(word) ? "全員曲" : /ユニット曲/.test(word) ? "ユニット曲" : /ソロ曲/.test(word) ? "ソロ曲" : /カップリング/.test(word) ? "カップリング曲" : /配信/.test(word) ? "配信限定の曲" : "曲");
export function titleConditionList(cond) {
  const songs = songsOfCondition(cond);
  const label = `曲名${cond.mode === "contains" ? "に" : "が"}「${cond.term}」${MODE_WORD[cond.mode]}${KIND_LABEL(cond.nounWord)}`;
  if (!songs.length) return notFoundOf("titleCondition", `${label}は、アプリに登録されていません。`, { reason: "noData", evidence: [{ label: "楽曲データ", checkedAt: null, urls: [] }], sourceRecords: [{ file: "js/data/songs.js", key: null }] });
  return answerOf("titleCondition", {
    text: `${label}は、${songs.map((song) => `「${song.title}」`).join("・")}です。`,
    resultSet: makeResultSet("song", label, songItems(songs), "asc"),
    answerSongId: songs.length === 1 ? songs[0].id : null,
    evidence: [{ label: "楽曲データ", checkedAt: null, urls: [] }],
    sourceRecords: songs.slice(0, 6).map((song) => ({ file: "js/data/songs.js", key: song.id })),
  });
}

// ===== 3. 一覧の1件ずつに聞く =====
// 名前を言わない聞き方の頭（疑問の言葉・動き）なら「〇〇は〜」、名詞なら「〇〇の〜」
const ASK_HEAD = /^(いつ|誰|だれ|何|なに|なん|どこ|どう|どの|どんな|どれ|ど[っち]|何年|何月|発売され|出た|リリース|歌って|歌った|作っ|書い)/;
export function questionForItem(name, rest) {
  const clean = rest.replace(/^(それぞれ|各曲|1曲ずつ|一曲ずつ|1人ずつ|一人ずつ|全部)(の|は|って|、)?[、,\s]*/, "").replace(/(を)?それぞれ(教えて)?/, "").trim();
  if (!clean) return null;
  return ASK_HEAD.test(clean) ? `${name}は${clean}` : `${name}の${clean}`;
}
// 前の一覧への、名前を言わない「聞きたいこと」だけの質問か（絞る・比べる・選ぶ言葉があれば違う）
const LIST_OP_WORDS = /中で|なかで|うち|だけ|以外|除|抜い|絞|並べ|順|一番|いちばん|最も|どっち|どちら|多い|少ない|早い|遅い|新しい|古い|比べ|違い|共通|両方|同じ|ほか|他に|何曲|何人|何件|いくつ|全部で|合計|番目|最初|最後|残り|もう[1一]|もう片方|変え|じゃなくて|ではなく|以降|以前|より/;
const ATTR_WORDS = /センター|発売|リリース|出た|配信|MV|撮影|ロケ|歌唱|歌って|歌う|ソロ|ユニット|収録|作詞|作曲|編曲|振付|誕生日|出身|身長|血液型|メンバーカラー|年齢|何歳|いつ|誰|だれ|どこ|何年/;
export function readEachAsk(rawText, set) {
  if (!set || !["song", "member", "work"].includes(set.type) || set.items.length < 2 || set.items.length > 8) return null;
  const raw = nfkc(rawText).trim().replace(/^(じゃあ|では|あと|で|それで)[、,\s]*/, "");
  if (raw.length > 30 || !ATTR_WORDS.test(raw) || LIST_OP_WORDS.test(raw)) return null;
  // 「その曲の〜」「それぞれ〜」「〜はそれぞれ」・名前を言わない短い質問だけ
  const rest = raw.replace(/^(その|この|それらの|それぞれの|挙がった|今の)?(\d+|[二三四五六七八])?(曲|人|子|メンバー|作品)?(の|は|って)?[、,\s]*/, "");
  if (!rest || rest.length < 2) return null;
  return { rest };
}
export function answerEachItems(set, rest, ask) {
  const items = set.items.map((entry) => {
    if (set.type === "song") {
      const song = SONGS.find((candidate) => candidate.id === (entry.songId ?? entry.id));
      return song ? { id: song.id, name: `「${song.title}」` } : null;
    }
    // 作品（シングル）は、その表題曲として聞く（「センターは？」「いつ出た？」）
    if (set.type === "work") {
      const title = SONGS.find((candidate) => candidate.workId === entry.id && candidate.category === CATEGORY.TITLE_TRACK);
      return title ? { id: title.id, name: `「${title.title}」` } : null;
    }
    const member = MEMBERS.find((candidate) => candidate.id === entry.id);
    return member ? { id: member.id, name: member.name } : null;
  }).filter(Boolean);
  if (items.length < 1) return null;
  const answers = [];
  for (const item of items) {
    const question = questionForItem(item.name, rest);
    if (!question) return null;
    const one = ask(question);
    if (!one || !["answer", "notFound"].includes(one.status) || one.intent === "unknown") return null;
    // 1件の質問が別の人・曲の答えになった（名前を読み違えた）ときは使わない
    answers.push({ item, one });
  }
  if (!answers.some(({ one }) => one.status === "answer")) return null;
  const memberIds = [...new Set(answers.flatMap(({ one }) => one.answerMemberIds ?? (one.answerMemberId ? [one.answerMemberId] : [])))];
  const sourceRecords = answers.flatMap(({ one }) => one.sources ?? []).slice(0, 8);
  const evidence = [];
  answers.forEach(({ one }) => (one.evidence ?? []).forEach((ev) => { if (!evidence.some((other) => other.label === ev.label)) evidence.push(ev); }));
  return answerOf(answers[0].one.intent ?? "resultEach", {
    text: answers.map(({ one }) => String(one.text ?? "").trim()).join(" "),
    details: [],
    resultSet: set,
    answerMemberIds: memberIds.length ? memberIds : undefined,
    evidence,
    sourceRecords,
    contextNote: `前の答えの一覧（${set.label}）の${answers.length}件について、1件ずつ答えています。`,
  });
}

// ===== 4. 売上の一番 =====
const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
export function answerSalesTop(rawText) {
  const raw = nfkc(rawText);
  if (!/売れ|売上|売り上げ|セールス/.test(raw) || !/一番|いちばん|最も|トップ|1番|一位|1位|No\.?1|ナンバーワン/i.test(raw)) return null;
  if (/初週|ビルボード|Billboard|オリコン.*(週間|初週)|アルバム|グッズ|メンバー|誰|曲順|ライブ|公演|年/i.test(raw)) return null;
  if (/「|『/.test(raw)) return null;
  const rows = CD_SALES_SINGLES.filter((row) => Number.isFinite(row.oriconCumulativeOrder)).slice().sort((a, b) => a.oriconCumulativeOrder - b.oriconCumulativeOrder);
  const top = rows[0];
  const work = top ? WORK_BY_ID.get(top.workId) : null;
  if (!work) return null;
  const title = SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK);
  const second = rows[1] ? WORK_BY_ID.get(rows[1].workId) : null;
  const firstWeekTop = CD_SALES_SINGLES.filter((row) => row.billboardFirstWeek?.copies).slice().sort((a, b) => b.billboardFirstWeek.copies - a.billboardFirstWeek.copies)[0];
  const asOf = fmtDate(ORICON_CUMULATIVE_ORDER_SOURCE.asOf);
  const label = (entry) => `${cdBonusWorkLabel(entry)}「${entry.title}」`;
  const details = [second ? `2番目：${label(second)}` : null, firstWeekTop?.workId === work.workId ? `Billboard JAPAN の初週売上でも、${label(work)}がいちばん多い（${firstWeekTop.billboardFirstWeek.copies.toLocaleString("ja-JP")}枚）です。` : null, "累積の枚数はアプリに登録されていません（順位だけ）。"].filter(Boolean);
  return answerOf("salesTopCumulative", {
    text: `シングルでいちばん売れているのは、${label(work)}です（オリコンの推定累積売上の、シングルの中の順位。${asOf}時点）。`,
    details,
    subjectWorkId: work.workId,
    answerSongId: title?.id ?? null,
    evidence: [{ label: "CD の売上・チャート（オリコンの推定累積売上の順位）", checkedAt: ORICON_CUMULATIVE_ORDER_SOURCE.asOf, urls: [ORICON_CUMULATIVE_ORDER_SOURCE.url] }],
    sourceRecords: [{ file: "js/data/cdSales.js", key: work.workId }],
  });
}

// ===== 5. 誕生日が近い順 =====
function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);
}
function nextBirthday(birthday, today, direction) {
  const [, month, day] = birthday.split("-");
  const year = Number(today.slice(0, 4));
  const candidates = [year - 1, year, year + 1].map((y) => `${y}-${month}-${day}`);
  return direction === "next" ? candidates.find((date) => date >= today) : candidates.slice().reverse().find((date) => date < today);
}
export function answerBirthdayNearest(rawText, today) {
  const raw = nfkc(rawText);
  if (!/誕生日|生まれた日|バースデー/.test(raw)) return null;
  const recent = /(最近|直近|この前|こないだ|前回|いちばん最後|一番最後)/.test(raw) && /(だった|迎えた|来た|過ぎた|あった|した)/.test(raw);
  const next = !recent && /(近い|近く|次|もうすぐ|控え|これから|迎える|来る|くる|早く来)/.test(raw);
  if (!recent && !next) return null;
  // 前の答えの人の誕生日・日数の計算（「その人、次の誕生日まで何日？」）は、今までの答え方に任せる
  if (/何日|あと(何|\d+日|[一二三四五六七八九十]+日)|まで|何歳|その人|その子|この人|彼女|その2人|その二人|それぞれ/.test(raw)) return null;
  if (!/誰|だれ|メンバー|人|子|どの/.test(raw)) return null;
  const includeGraduated = /卒業/.test(raw);
  const pool = MEMBERS.filter((member) => member.birthday && (includeGraduated || member.status === "active"));
  const rows = pool.map((member) => ({ member, date: nextBirthday(member.birthday, today, recent ? "recent" : "next") })).filter((row) => row.date);
  rows.sort((a, b) => (recent ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  const best = rows[0];
  if (!best) return null;
  const tied = rows.filter((row) => row.date === best.date);
  const age = Number(best.date.slice(0, 4)) - Number(best.member.birthday.slice(0, 4));
  const names = tied.map((row) => row.member.name).join("・");
  const [, month, day] = best.date.split("-").map(Number);
  const gap = Math.abs(daysBetween(today, best.date));
  const text = recent
    ? `${includeGraduated ? "" : "今のメンバーで"}いちばん最近誕生日だったのは、${names}です（${month}月${day}日・${gap}日前に${tied.length === 1 ? `${age}歳になりました` : "誕生日でした"}）。`
    : `${includeGraduated ? "" : "今のメンバーで"}次に誕生日が来るのは、${names}です（${fmtDate(best.date)}・${gap === 0 ? "今日" : `あと${gap}日`}${tied.length === 1 ? `・${age}歳` : ""}）。`;
  return answerOf("birthdayNearest", {
    text,
    details: rows.slice(tied.length, tied.length + 2).map((row) => `${recent ? "その前" : "その次"}：${row.member.name}（${Number(row.date.slice(5, 7))}月${Number(row.date.slice(8, 10))}日）`),
    answerMemberIds: tied.map((row) => row.member.id),
    answerMemberId: tied.length === 1 ? best.member.id : null,
    resultSet: tied.length >= 2 ? makeResultSet("member", "誕生日が同じメンバー", memberItems(tied.map((row) => row.member))) : null,
    evidence: [{ label: "メンバーのデータ（生年月日）", checkedAt: null, urls: [] }],
    sourceRecords: tied.map((row) => ({ file: "js/data/members.js", key: row.member.id })),
  });
}

// ===== 6. 前の答えの文に出た曲・人を一覧として読む =====
// 前の答えが一覧の形（resultSet）を残さなかった答え（「Venue101で歌った曲は「A」・「B」…」）のあとの「その中で一番古いのは？」：
// 答えの文の「」の中の曲名（曲のデータの曲名と同じもの）・メンバーの名前を一覧にして、今までの一覧の答え方で答え直す
const LIST_REF = /その中|そのなか|そのうち|この中|このうち|その([0-9]+|[二三四五六七八九十])(曲|つ|人|作)|挙げ|挙が|並んだ|出てきた曲|一覧|それら/;
const SONG_BY_TITLE = new Map(SONGS.map((song) => [normalizeTerm(song.title), song]));
export function listFromAnswerText(text) {
  const raw = nfkc(text);
  const songs = [];
  for (const match of raw.matchAll(/「([^「」]{1,40})」/g)) {
    const song = SONG_BY_TITLE.get(normalizeTerm(match[1]));
    if (song && !songs.includes(song)) songs.push(song);
  }
  if (songs.length >= 2 && songs.length <= 12) return makeResultSet("song", "前の答えに出た曲", songItems(songs), "given");
  if (songs.length) return null;
  const members = MEMBERS.filter((member) => raw.includes(member.name));
  if (members.length >= 2 && members.length <= 12) return makeResultSet("member", "前の答えに出たメンバー", memberItems(members), "given");
  return null;
}

// ===== 7. 前のターンの一覧に戻る（「さっきの4曲で一番新しいのは？」「最初に聞いた3人のうち〜」）=====
// 会話の中で答えた一覧（曲・人・公演…）を覚えておき、「さっきの」「最初に聞いた」＋一覧の言葉（〇曲・〇人・言葉）で指された一覧を
// 「その中で〜」として、今までの一覧の答え方で答え直す。指す一覧が1つに決まらなければ使わない。
const BACK_REF = /^(じゃあ|では|で|あと|それと)?[、,\s]*(さっき|最初に聞いた|最初に出てきた|最初に出た|最初の|一番最初の|前に聞いた|はじめに聞いた)(の)?([^、,？?]{0,24}?)(で|の中で|のなかで|のうち|の中から|に戻って|に戻ると|の話に戻って)[、,\s]*/;
const COUNT_WORD = /([0-9]+|[二三四五六七八九十])(曲|人|つ|作|枚|公演|件)/;
const kanjiCount = (text) => (/^[0-9]+$/.test(text) ? Number(text) : "二三四五六七八九十".indexOf(text) + 2);
export function readBackRefList(rawText) {
  const raw = nfkc(rawText).trim();
  const match = BACK_REF.exec(raw);
  if (!match) return null;
  const rest = raw.slice(match.index + match[0].length).trim();
  if (rest.length < 2) return null;
  const descriptor = match[4] ?? "";
  const count = COUNT_WORD.exec(descriptor);
  return { first: /最初|はじめ/.test(match[2]), count: count ? kanjiCount(count[1]) : null, words: descriptor.replace(COUNT_WORD, "").split(/[のとで・、\s]/).map((word) => normalizeTerm(word)).filter((word) => word.length >= 2), rest };
}
// history：[{ q, set, turn }]（古い順）。previousSet：すぐ前のターンの一覧（それなら「その中で」で今までの答え方が答えるので選ばない）
export function pickBackRefSet(ref, history, previousSet) {
  // 数（「さっきの4曲」「最初に聞いた3人」）を言ったときだけ（言葉だけでは、指す一覧を取り違えやすい：回帰で確かめた）
  if (!ref.count) return null;
  let list = (history ?? []).filter((entry) => entry.set?.items?.length >= 2);
  if (ref.count) list = list.filter((entry) => entry.set.items.length === ref.count);
  if (ref.words.length) list = list.filter((entry) => ref.words.every((word) => normalizeTerm(`${entry.q} ${entry.set.label}`).includes(word)));
  if (!list.length) return null;
  const chosen = ref.first ? list[0] : list[list.length - 1];
  // 数・言葉で絞れなかったのに候補が3つ以上あるときは、どれか決められない
  if (!ref.count && !ref.words.length && list.length >= 3 && !ref.first) return null;
  if (previousSet && chosen.set === previousSet) return null;
  return chosen;
}

// ===== 入口：今までの答えが読み取れなかったときだけ呼ぶ =====
// ctx：{ today, previousText（前の答えの文。答えだったときだけ）, previousSet（前の答えの一覧）, ask(question)（名前を入れた1問を、会話の写しで聞く）, askList(listAnswer, question)（一覧を答えたことにした会話の写しで聞く） }
const TOPIC_LEAD = /^(話は変わ(る|って)(けど|が)?|話変わ(る|って)(けど)?|話を変えて|全然(関係ない|違う話)(んだ)?けど|まったく別の話(だ)?けど|ところで|ちなみに|別件(だ)?けど)[、,\s]*/;
export function answerV446Fallback(rawText, ctx) {
  const raw = nfkc(rawText).trim();
  // 「ちなみに」「ところで」は話の続きにも使う（「ちなみにその球場って何県？」）ので、前の答えは消さない
  const shifted = TOPIC_LEAD.test(raw) && !/^(ちなみに|ところで)/.test(raw);
  const text = raw.replace(TOPIC_LEAD, "");
  const previousText = shifted ? null : ctx.previousText ?? null;
  const place = answerPlaceAsk(text, { previousText });
  if (place) return place;
  const sales = answerSalesTop(text);
  if (sales) return sales;
  const birthday = answerBirthdayNearest(text, ctx.today);
  if (birthday) return birthday;
  const cond = readTitleCondition(text);
  if (cond) {
    const list = titleConditionList(cond);
    if (list.status !== "answer" || !cond.rest || /^(は|って)?[、,\s]*(どれ|何|なに|ある|あります|教えて|全部|挙げて|一覧)?(か|の)?(教えて)?[？?。]*$/.test(cond.rest)) return list;
    if (list.resultSet.items.length > 6) return { ...list, details: [`曲が${list.resultSet.items.length}曲あるので、まず一覧を出しました。曲を選んで聞き直してください。`] };
    const each = answerEachItems(list.resultSet, cond.rest, ctx.ask);
    if (!each) return null;
    return { ...each, text: `${list.text} ${each.text}`, contextNote: `${list.resultSet.label}（${list.resultSet.items.length}曲）について、1曲ずつ答えています。`, sourceRecords: [...(list.sourceRecords ?? []), ...(each.sourceRecords ?? [])].slice(0, 8) };
  }
  if (!shifted && ctx.previousSet) {
    const eachAsk = readEachAsk(text, ctx.previousSet);
    if (eachAsk) return answerEachItems(ctx.previousSet, eachAsk.rest, ctx.ask);
  }
  // 前の答えが一覧の形を残さなかった：答えの文の曲・人を一覧にして聞き直す
  // 歌った・披露した日（番組・ライブの出来事）で選ぶ質問は、曲の発売日の並びでは答えられないので使わない
  if (!shifted && !ctx.previousSet && previousText && LIST_REF.test(text) && !/歌っ|歌わ|披露|やった|演奏|出演|放送/.test(text) && ctx.askWithSet) {
    const set = listFromAnswerText(previousText);
    if (set) {
      const again = ctx.askWithSet(set, rawText);
      if (again && again.answer.status === "answer" && again.answer.intent !== "unknown") return { ...again.answer, trialState: again.trial, contextNote: [again.answer.contextNote, `前の答えに出た${set.type === "song" ? "曲" : "メンバー"}（${set.items.length}${set.type === "song" ? "曲" : "人"}）の中で答えています。`].filter(Boolean).join(" ") };
      const eachAsk = readEachAsk(text, set);
      if (eachAsk) return answerEachItems(set, eachAsk.rest, ctx.ask);
    }
  }
  return null;
}
