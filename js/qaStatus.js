// 【R25】質問AI：状態を聞く質問（2026-12-05 新設）。DOM に触れない。
// 「もう終わった？」「今も続いてる？」「もう発売されてる？」「放送始まってる？」「公式に発表された場所？」「確定してる情報？」のように、
// 記録の「状態」を聞く質問に、状態の言葉（開催予定／開催済み／発売予定／発売済み／継続中／終了／放送予定／確認済み／推定）を答えの文の頭に置いて答える。
// 状態は、記録の日付と今日の日付・記録の status（活動・聖地の登場）から決める。ふつうの答え（日付・名前だけ）で、聞かれた「状態」を落とさないため。
// 【決まり】どの記録の話かが1つに決まるときだけ答える（決まらなければ null を返し、今までの答え方に任せる）。
import { SONGS } from "./data/songs.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { normalizeTerm } from "./qaText.js";
import { bestRecords, resolveLiveEvents, videoOfLive, qaRecords } from "./qaRecords.js";
import { SPOTS_OF_SONG } from "./qaSeichiAsk.js";
import { DATE_PHASE, describeDateStatus, describeLiveEventStatus, describeStatusForQa } from "./releaseStatus.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const dateText = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日` : String(iso ?? "");
};
const dateWithDay = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${dateText(iso)}（${WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()]}）` : dateText(iso);
};
const rangeText = (from, to) => (from && to && from !== to ? `${dateText(from)}〜${dateText(to)}` : dateText(from ?? to));

// ---- 状態を聞く言い方 ----
const TIME_ASK = /もう(終わ|おわ|やっ|開催|発売|出(た|て)|買え|放送|始ま|はじま|配信|公開|発表|済)|まだ(続|つづ|やって|見られ|買え|出て|発売|開催|放送|間に合|やる|キャンペーン|これから|先)|今も(やって|続|つづ|担当|務め|して)|続いて(る|いる|ます)|つづいて(る|いる)|終わっ(た|ちゃった|て)|終了(した|して)|継続|開催済|発売済|これから(やる|開催|発売)|始まって(る|いる)|放送中|キャンペーン中|現在も|(\d{1,2}月|今月|来月|今年)も(続|やって|担当)|もう(済|すん)/;
const CERTAIN_ASK = /公式(に|で|が)?(発表|確認|認め|発信)|確定(して|情報|な|した|なの)|推定|ファンの(推測|予想|まとめ|考察)|確か(な|なの)(情報|場所|の)?|裏付け|公認|確認(済|され)/;
// 状態ではない「もう〜」（卒業・年齢・人数）
const NOT_STATUS = /卒業|何歳|年齢|何人|何曲|何回|何日|いつから|何年/;
// ライブ・映像・活動そのものではなく、その周りのもの（チケット・抽選・グッズ・セトリ・出演者・配信など）の状態を聞いている質問は、
// ライブ・活動の状態で答えない（「東京ドームのチケットってもう発売されてる？」に「開催予定です」と答えない）
const OTHER_OBJECT = /チケット|抽選|申し?込|応募|予約|受付|先行|グッズ|物販|セトリ|セットリスト|曲順|出演者|ゲスト|座席|アーカイブ|見逃し|配信チケット|続報|詳細(は|って)|日程(は|って)|会場(は|って)|発売日(は|って)|特典|オリコン|ランキング|順位|視聴|再生|フォロワー|登録者/;
// 「AのBってもう〜」の B（状態を聞いている物）。状態の言い方の前の、最後の言葉
function statusTarget(text) {
  const m = /(って|は|が|も|、|,)?\s*(もう|まだ|今も|現在も|今でも|ずっと|続いて|終わっ|終了|継続|開催済|発売済|これから|始まって|放送中|キャンペーン中|\d{1,2}月も|今月も|来月も|今年も)/.exec(text);
  const before = (m ? text.slice(0, m.index) : text).replace(/(って|は|も|、|,|\s|今年|今月|今日|今|って)+$/, "");
  const chunk = before.split(/の|、|,|と|が/).map((piece) => piece.trim()).filter(Boolean).pop() ?? "";
  return chunk;
}

// 状態の言い方が、その文の述語（聞いていること）になっているか。「9周年でもうやった曲は？」の「もうやった」は曲を飾る言い方で、状態の質問ではない
const NOUN_HEAD_AFTER = /^[^？?。！!]*?(曲|メンバー|人|子|もの|やつ|作品|場所|日|番組|CM|ライブ|公演)(は|って|を|が|、|で|の中|の数|って何)|^[^？?。！!]*?(は|って)(誰|だれ|どれ|何|なに|いつ|どこ)/;
function isPredicate(text, pattern) {
  const m = pattern.exec(text);
  if (!m) return false;
  const rest = text.slice(m.index + m[0].length);
  return !NOUN_HEAD_AFTER.test(rest);
}
export function readStatusAsk(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  if (CERTAIN_ASK.test(text) && /MV|ミュージックビデオ|ロケ地|撮影|撮った|撮られ|聖地|ロケ/i.test(text)) return { kind: "certainty" };
  if (NOT_STATUS.test(text)) return null;
  if (isPredicate(text, TIME_ASK)) return { kind: "time" };
  return null;
}

// ---- 1つずつの記録の状態 ----
// 【v460 qa9】状態の言い方は js/releaseStatus.js にそろえる（本人の決まり 2026-12-23）：
//   「開催済み」は、人が公式の記録で確かめた held のときだけ。「発売済み」は、データが released（ライブ履歴なら blurayReleased）のときだけ。
//   日付を過ぎただけのときは、日付だけを言う（例：「2026年12月23日発売です（発売日を過ぎています）」）。延期・中止はデータに書かれたときだけ
function liveStatus(event, today) {
  const start = event.startDate;
  const end = event.endDate ?? event.startDate;
  const venue = (event.venues ?? []).map((v) => v.name).filter(Boolean).join("・");
  const when = `${start && end && start !== end ? `${dateWithDay(start)}〜${dateWithDay(end)}` : dateWithDay(start)}${venue ? `・${venue}` : ""}`;
  const status = describeLiveEventStatus(event, today);
  const name = `「${event.title}」`;
  if (status.phase === DATE_PHASE.POSTPONED || status.phase === DATE_PHASE.CANCELLED) return { label: status.label, text: `${name}は、${status.sentence}` };
  if (status.isUpcoming) return { label: "開催予定", text: `${name}は開催予定です（${when}。まだ開催されていません）。` };
  if (status.phase === DATE_PHASE.TODAY) return { label: "本日開催", text: `${name}は、今日が開催日です（${when}）。` };
  if (status.phase === DATE_PHASE.ONGOING) return { label: "開催期間中", text: `${name}は、今日が開催期間の途中です（${when}）。` };
  if (status.isPast && status.confirmedHeld) return { label: "開催済み", text: `${name}は開催済みです（${when}）。` };
  if (status.isPast) return { label: "開催日を過ぎています", text: `${name}は${status.dateText}開催です（開催日を過ぎています。開催の記録はまだアプリで確かめていません）。` };
  return null;
}
// 映像商品：video は setlists.js の LIVE_VIDEO_PRODUCTS（status：released／upcoming）か、ライブ履歴の videoReleaseDate から作った形（status なし）。
// 発売を確かめた印：映像商品の status が released、またはライブ履歴の blurayReleased が true
function videoStatus(video, event, today) {
  const name = event?.title ?? video.title;
  const confirmed = video.status === "released" || (video.status === undefined && event?.blurayReleased === true);
  const qa = describeStatusForQa(`「${name}」の映像`, { date: video.releaseDate, kind: "release", status: video.status, announcement: video.statusAnnouncement, newDate: video.newReleaseDate }, today);
  if (qa.isUpcoming) return { label: "発売予定", text: `「${name}」の映像は発売予定です（${dateWithDay(video.releaseDate)}発売予定。まだ発売されていません）。` };
  if (qa.isPast && confirmed) return { label: "発売済み", text: `「${name}」の映像は発売済みです（${dateWithDay(video.releaseDate)}発売）。` };
  if (qa.isPast) return { label: "発売日を過ぎています", text: qa.answer };
  return { label: qa.label, text: qa.answer };
}
function activityStatus(record, today) {
  const { title, startDate: start, endDate: end, status } = record;
  const name = `「${title}」`;
  const ended = end && end < today;
  if (status === "limited") return ended ? { label: "終了", text: `${name}は終了しています（${rangeText(start, end)}の期間限定）。` } : { label: "継続中", text: `${name}は継続中です（期間限定・${dateText(end)}まで）。` };
  if (status === "ongoing") return ended ? { label: "終了", text: `${name}は終了しています（${rangeText(start, end)}）。` } : { label: "継続中", text: `${name}は継続中です（${start ? `${dateText(start)}から` : ""}${end ? `・任期は${dateText(end)}まで` : ""}。登録上、今も続いています）。` };
  if (status === "ended" || status === "past") return { label: "終了", text: end || status === "past" ? `${name}は終了しています（${rangeText(start, end ?? start)}）。` : `${name}は終了しています（${dateText(start)}から。終わった日は登録されていません）。` };
  // 1回きりの公演：開催を確かめた印がデータに無いので、日付を過ぎても「終了・開催済み」とは言わない（日付だけ）
  if (status === "single") {
    if (!start) return null;
    const state = describeDateStatus({ date: start, kind: "event" }, today);
    if (state.isUpcoming) return { label: "開催予定", text: `${name}は開催予定です（${dateText(start)}）。` };
    if (state.isToday) return { label: "本日開催", text: `${name}は、今日が開催日です（${dateText(start)}）。` };
    return { label: "開催日を過ぎています", text: `${name}は${dateText(start)}開催です（開催日を過ぎています）。` };
  }
  if (status === "upcoming" && start && start > today) return { label: "開始予定", text: `${name}は開始予定です（${dateText(start)}から）。` };
  return null;
}
function commercialStatus(record, today) {
  const cm = record.raw;
  const name = `「${cm.brand}」の${cm.kind ?? "CM"}（${cm.title}）`;
  if (cm.endDate && cm.endDate < today) return { label: "終了", text: `${name}は終了しています（${rangeText(cm.date, cm.endDate)}）。` };
  if (cm.currentRole) return { label: "継続中", text: `${name}は継続中です（${dateText(cm.date)}から。登録上、今も担当しています）。` };
  if (cm.endDate) return { label: "継続中", text: `${name}は継続中です（${dateText(cm.endDate)}まで）。` };
  return null;
}
// 舞台の期間（「2018年2月15日〜18日」「2023年3月27日〜4月2日」「2021年11月7日・8日」）の最後の日
function periodEnd(period) {
  const m = /(\d{4})年(\d{1,2})月(\d{1,2})日(?:[〜～・](?:(\d{1,2})月)?(\d{1,2})日)?/.exec(String(period ?? ""));
  if (!m) return null;
  const month = Number(m[4] ?? m[2]);
  const day = Number(m[5] ?? m[3]);
  return `${m[1]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
function workStatus(record, today) {
  const work = record.raw;
  const isStage = record.type === "stage";
  const verb = isStage ? "上演" : /アニメ|ドラマ|番組/.test(work.category ?? "") ? "放送" : "公開";
  if (/予定/.test(work.yearLabel ?? "") && (!work.sortKey || work.sortKey > today)) return { label: `${verb}予定`, text: `「${work.title}」（${work.category}）は${verb}予定です（${work.yearLabel}。まだ${verb}されていません）。` };
  if (/予定/.test(work.yearLabel ?? "")) return null;
  // 終わった日が分かる（舞台の期間）か、始まってから半年以上たっているときだけ「済み」（放送・上演の途中かもしれないときは決めない）
  const end = periodEnd(work.period);
  if (end && end < today) return { label: `${verb}済み`, text: `「${work.title}」（${work.category}）は${verb}済みです（${work.period}）。` };
  if (!end && work.sortKey && work.sortKey < today && daysBetween(work.sortKey, today) > 180) return { label: `${verb}済み`, text: `「${work.title}」（${work.category}）は${verb}済みです（${work.yearLabel ?? dateText(work.sortKey)}）。` };
  return null;
}
function songStatus(song, today) {
  if (!song.releaseDate) return null;
  if (song.releaseDate > today) return { label: "発売予定", text: `「${song.title}」は発売予定です（${dateWithDay(song.releaseDate)}発売予定）。` };
  // 【v460 qa9】曲のデータには「発売を確かめた」印が無いので、日付を過ぎたら日付だけを言う（当日は「今日が発売日」）
  if (song.releaseDate === today) return { label: "本日発売", text: `「${song.title}」は、今日（${dateWithDay(song.releaseDate)}）が発売日です。` };
  return { label: "発売日を過ぎています", text: `「${song.title}」は${dateWithDay(song.releaseDate)}発売です（発売日を過ぎています）。` };
}

// ---- 聖地（MV の撮影地）の確かさ ----
// 聖地のデータ本体（大きい）は読まない。全体検索用の小さな索引（場所と曲）と、MV の台帳の注記（曲ごとの確かさ）を使う
const LEDGER_BY_SONG = new Map(SEICHI_MV_LEDGER.map((row) => [row.songId, row]));
export function mvLocationCertainty(songId) {
  const note = LEDGER_BY_SONG.get(songId)?.note ?? "";
  if (/確かめた場所と.*推定の場所/.test(note)) return { label: "一部確認済み", note };
  if (/推定/.test(note)) return { label: "推定", note };
  if (/確かめた撮影地/.test(note)) return { label: "確認済み", note };
  return null;
}
function seichiCertainty(rawText, songId) {
  const spots = SPOTS_OF_SONG.get(songId) ?? [];
  const certainty = mvLocationCertainty(songId);
  if (!spots.length || !certainty) return null;
  // 場所の名前・市町村が質問にあれば、その場所を挙げる
  const question = normalizeTerm(rawText);
  const wordsOf = (spot) => [...String(spot.name).split(/[\s（）()・、〜～]+/), ...(String(spot.city).match(/[^市区町村郡]+[市区町村郡]?/g) ?? [])].map((word) => normalizeTerm(word.replace(/(市|区|町|村|郡)$/, ""))).filter((word) => word.length >= 2);
  const named = spots.filter((spot) => wordsOf(spot).some((word) => question.includes(word)));
  // 公式の場所と推定の場所がまざる曲は、場所ごとの確かさをここでは決められない（小さな索引に場所ごとの確かさが無い）：答えない
  if (certainty.label === "一部確認済み") return null;
  const picked = named.length ? named : spots;
  const song = SONG_BY_ID.get(songId);
  const where = picked.length === 1 ? picked[0].name : `${picked.length}か所（${picked.map((spot) => spot.name).join("・")}）`;
  const text = certainty.label === "一部確認済み"
    ? `「${song.title}」の MV の撮影地（${where}）は、公式の情報で確認済みの場所と、ファンの調査による推定の場所があります。`
    : `「${song.title}」の MV の撮影地として登録されている${where}は、${certainty.label}の情報です（${certainty.note}）。`;
  return { label: certainty.label, text, details: picked.map((spot) => `${spot.name}（${spot.prefecture}${spot.city}）`), songId, spotIds: picked.map((spot) => spot.spotId) };
}

// ---- 記録の種類の言葉・状態をまとめる ----
const KIND_HINTS = [
  [/舞台|ミュージカル|朗読劇|上演/, (record) => record.type === "stage"],
  [/アニメ/, (record) => record.type === "voice" && /アニメ/.test(record.kind ?? "")],
  [/ゲーム/, (record) => record.type === "voice" && /ゲーム/.test(record.kind ?? "")],
  [/CM|キャンペーン|広告|企画|コラボ|モデル/i, (record) => record.type === "commercial"],
  [/大使|MC|司会|レギュラー|ラジオ|連載|YouTube|チャンネル|番組|プレゼンター/i, (record) => record.type === "activity" || record.type === "groupActivity"],
  // 【v466 info13】ドラマ：個人の活動の種類 drama（前は TV で代用。題に「（ドラマ）」がある記録も）
  [/ドラマ/, (record) => record.type === "activity" && (record.kind === "drama" || /ドラマ/.test(record.title ?? ""))],
];
function kindFits(record, text) {
  const hints = KIND_HINTS.filter(([pattern]) => pattern.test(text));
  return hints.length > 0 && hints.some(([, fits]) => fits(record));
}
const TYPE_WORDS = [[/YouTube|ユーチューブ|チャンネル/i, "youtube"], [/ラジオ/, "radio"], [/SHOWROOM|ショールーム/i, "showroom"], [/大使|アンバサダー/, "ambassador"], [/モデル/, "model"], [/ドラマ/, "drama"]];
function activitiesByTypeWord(memberId, text) {
  const type = TYPE_WORDS.find(([pattern]) => pattern.test(text))?.[1];
  if (!type) return [];
  const list = qaRecords().filter((record) => record.type === "activity" && record.kind === type && (record.memberIds ?? []).includes(memberId));
  return list.length === 1 ? list : [];
}
function recordState(record, today) {
  if (record.type === "activity" || record.type === "groupActivity") return activityStatus(record, today);
  if (record.type === "commercial") return commercialStatus(record, today);
  return workStatus(record, today);
}
// 2つ以上の記録：状態が同じならまとめて、違えば1つずつ
function mergeStates(states) {
  if (states.length === 1) return states[0].state;
  const labels = [...new Set(states.map((entry) => entry.state.label))];
  if (labels.length === 1) return { label: labels[0], text: `どれも${labels[0]}です：${states.map((entry) => entry.state.text.replace(/。$/, "")).join("／")}。` };
  return { label: labels.join("・"), text: states.map((entry) => entry.state.text).join(" ") };
}
// 【R25】ふつうの答えが使った記録（個人活動・CM・声優・舞台）の状態の文（状態を聞く質問で、答えの頭に足す）。決められなければ null
const RECORD_BY_KEY = new Map();
export function statusLeadForRefs(refs, today, rawText = "") {
  const ask = readStatusAsk(rawText);
  if (!ask || ask.kind !== "time" || OTHER_OBJECT.test(String(rawText).normalize("NFKC"))) return null;
  if (!RECORD_BY_KEY.size) qaRecords().forEach((record) => RECORD_BY_KEY.set(`${record.type === "groupActivity" ? "activity" : record.type}:${record.id}`, record));
  const records = [...new Map((refs ?? []).map((ref) => RECORD_BY_KEY.get(`${ref?.type}:${ref?.id}`)).filter(Boolean).map((record) => [record.id, record])).values()];
  // 答えが使った記録が1つのときだけ（2つ以上の記録を挙げた答えに、ほかの記録の状態をまぜない）
  if (records.length !== 1) return null;
  return recordState(records[0], today);
}

// ---- 答え ----
const VIDEO_WORD = /映像|Blu-?ray|ブルーレイ|DVD|BD|円盤|映像化/i;
const VIDEO_HEAD = /(映像|Blu-?ray|ブルーレイ|DVD|BD|円盤|映像化|映像商品)$/i;
const LIVE_HEAD = /(ライブ|公演|コンサート|ツアー|フェス|卒コン|ステージ|ドーム|スタジアム|アリーナ|武道館|ファイナル|周年|DAY\s*\d|日目)$/i;
const LIVE_WORD = /ライブ|公演|コンサート|ツアー|ドーム|フェス|周年|卒コン|卒業コンサート|スタジアム|アリーナ|武道館/;
const SONG_RELEASE_WORD = /発売|リリース|配信|出(た|て)/;
// 戻り値：答えの形（status・intent・text・details・statusLabel・参照）／ null
export function answerStatusQuestion(rawText, { today, memberIds = [], songIds = [] } = {}) {
  const ask = readStatusAsk(rawText);
  if (!ask) return null;
  const text = String(rawText ?? "").normalize("NFKC");
  const make = (state, extra = {}) => ({ status: "answer", intent: "recordStatus", text: state.text, details: state.details ?? [], statusLabel: state.label, evidence: [{ label: extra.evidenceLabel ?? "アプリに登録されている記録の日付と状態（今日の日付と比べた）", checkedAt: null, urls: [] }], handled: ["status"], ...extra });
  // ① MV の撮影地の確かさ
  if (/MV|ミュージックビデオ|ロケ地|撮影|撮った|撮られ|聖地|ロケ/i.test(text) && songIds.length === 1) {
    const state = seichiCertainty(text, songIds[0]);
    if (state && (ask.kind === "certainty" || /公式|確定|推定/.test(text))) return make(state, { answerSongId: state.songId, refs: state.spotIds.map((id) => ({ type: "spot", id })), evidenceLabel: "聖地巡礼の記録（MV の撮影地と、その確かさ）", sourceRecords: [...state.spotIds.map((id) => ({ file: "js/data/seichiAppearances.js", key: `${id}--${state.songId}` })), { file: "js/data/seichiMvLedger.js", key: state.songId }] });
    return null;
  }
  if (ask.kind !== "time") return null;
  if (OTHER_OBJECT.test(text)) return null;
  // CD（N枚目のシングル・アルバム）の発売の状態は、ここでは答えない（作品の番号の答え方に任せる）
  if (/\d+\s*(枚目|作目|th|st|nd|rd)|[一二三四五六七八九十]+枚目|シングル|アルバム|CD/i.test(text) && !VIDEO_WORD.test(text)) return null;
  // ② ライブの映像商品
  const lives = resolveLiveEvents(text, { memberIds });
  // 状態を聞いている物（「〜の映像って」「〜のライブって」の最後の名詞）。「ライブで歌う曲ってもう出てる？」は曲のことで、ライブの状態ではない
  const target = statusTarget(text);
  if (VIDEO_HEAD.test(target) && lives?.events.length === 1) {
    const event = lives.events[0];
    const video = videoOfLive(event);
    if (video) return make(videoStatus(video, event, today), { selectedLiveId: undefined, liveEventId: event.id, sourceRecords: [{ file: "js/data/setlists.js", key: `LIVE_VIDEO_PRODUCTS ${video.id}` }, { file: "js/data/liveHistory.js", key: event.id }] });
    if (event.videoReleaseDate) return make(videoStatus({ releaseDate: event.videoReleaseDate, title: event.title }, event, today), { liveEventId: event.id, sourceRecords: [{ file: "js/data/liveHistory.js", key: event.id }] });
    return null;
  }
  // ③ ライブ（開催予定・開催済み）
  if (lives?.events.length === 1 && !VIDEO_WORD.test(target) && (LIVE_HEAD.test(target) || (!/[ぁ-んァ-ヶ一-龠]{1,}(曲|人|子|メンバー|グッズ|もの)$/.test(target) && resolveLiveEvents(target, { memberIds })?.events.length === 1 && !/曲|人|メンバー/.test(target)))) {
    const event = lives.events[0];
    return make(liveStatus(event, today), { liveEventId: event.id, sourceRecords: [{ file: "js/data/liveHistory.js", key: event.id }] });
  }
  // ④ 活動・CM・声優・舞台の記録（種類の言葉があれば、その種類の記録に絞る。人＋種類だけの質問は、その人のその種類の活動）
  let records = [...new Map(bestRecords(text, { memberIds, minScore: 3, minCoverage: 0.6 }).map((record) => [record.id, record])).values()];
  const hinted = records.filter((record) => kindFits(record, text));
  if (hinted.length) records = hinted;
  if (!records.length && memberIds.length === 1) records = activitiesByTypeWord(memberIds[0], text);
  const states = records.map((record) => ({ record, state: recordState(record, today) }));
  if (states.length && states.length <= 3 && states.every((entry) => entry.state)) {
    const merged = mergeStates(states);
    return make(merged, { answerMemberIds: states.length === 1 && states[0].record.memberIds?.length ? states[0].record.memberIds : undefined, sourceRecords: states.map(({ record }) => ({ file: record.file, key: record.id })), refs: states.map(({ record }) => ({ type: record.type === "groupActivity" ? "activity" : record.type, id: record.id })) });
  }
  if (records.length) return null;
  // ⑤ 曲の発売
  // 曲の名前が質問にそのまま書かれているときだけ（読み違えた曲の発売で答えない）。「N枚目のシングル」は曲ではなく作品の番号なので使わない
  if (songIds.length === 1 && SONG_RELEASE_WORD.test(text) && !LIVE_WORD.test(text) && !/\d+\s*(枚目|th|st|nd|rd)|次の|新曲|新しい/i.test(text) && SONG_BY_ID.get(songIds[0]) && normalizeTerm(text).includes(normalizeTerm(SONG_BY_ID.get(songIds[0]).title))) {
    const song = SONG_BY_ID.get(songIds[0]);
    const state = song ? songStatus(song, today) : null;
    if (state) return make(state, { answerSongId: song.id, sourceRecords: [{ file: "js/data/songs.js", key: song.id }] });
  }
  return null;
}
