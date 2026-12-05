// 【v437 海外の聖地】質問AI：海外の聖地・海外で撮影した MV・海外のライブを、確かめたデータで答える部品（2026-12-05新設）。DOM に触れない。
//   「イコラブの海外の聖地は？」「ナツマトペはどこで撮影した？」「韓国で撮影したMVは？」
//   「イコラブは海外ライブをしたことがある？」「アメリカではどこでライブをした？」
//
// 【しくみ】決まった文に合わせる分岐ではなく、質問の「意味」で答える：
//   ・どこ（国・地域）：「海外・外国」の言葉、または国名・都市名（js/seichiOverseas.js の表 ＋ 聖地のデータから作った国名・都市名・現地の名前）
//   ・何について：ライブ・イベント／撮影（MV・ロケ）／聖地・場所（どれも言葉の種類で読む）
//   ・聞き方：どこ？／あるか？／一覧
// 【根拠にするデータ】（推測で答えない。データに無いことは「分かっていません」と答える）
//   ・聖地のデータの海外の場所：全体検索の小さな索引 js/data/seichiSearchSummary.js の海外の行（8つ目に { country, localName, placeLevel, works }）。
//     起動時にもう読んでいるファイル。聖地のデータ本体（約 440KB）は読まない
//   ・ライブ履歴（js/data/liveHistory.js）：会場の名前・都市に国名・海外の都市があるもの
//   ・MV の台帳（js/data/seichiMvLedger.js）の注（「海外（韓国）で撮影された MV」）：聖地のデータに海外の撮影地がまだ無い曲のとき
// 【案内（CONTRACTS C の actions）】聖地の場所（seichiSpot）・聖地のさがす（seichiSearch：area に「海外」か国名）・MV 図鑑（mvBook）。
//   js/qaActions.js の isValidQaAction で確かめられたものだけ（最大2つ）。
// 【R25 と合わせるとき】ここは新しいファイルだけ。つなぎは js/qaEngine.js の decide の中の数行（answerSeichiOverseas を呼ぶ）と、
//   js/qaActions.js の seichiSearch の area の確かめの1行（isOverseasArea）だけ。
// 【古い iPhone】後ろを見る正規表現は使わない。
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { SONGS } from "./data/songs.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { MEMBERS } from "./data/members.js";
import { buildCountryTerms, findCountryMentions, countryOf, SEICHI_PLACE_LEVEL_LABELS } from "./seichiOverseas.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_NAME = new Map(MEMBERS.map((member) => [member.id, member.name]));
const MV_LEDGER_BY_SONG = new Map(SEICHI_MV_LEDGER.map((entry) => [entry.songId, entry]));

// ---- データ（海外の行）。テストでは仮の行に差し替える ----
let overrideRows = null;
let cache = null;

// 索引の1行 → 海外の場所（海外の行だけ。国内の行は null）
function rowToPlace(row) {
  const extra = row?.[7];
  if (!extra || typeof extra !== "object" || typeof extra.country !== "string") return null;
  return {
    spotId: row[0],
    name: row[1],
    countryName: row[2],
    city: row[3] || "",
    categoryLabel: row[4] || "",
    songIds: row[5] ?? [],
    memberIds: row[6] ?? [],
    country: extra.country,
    localName: extra.localName ?? null,
    placeLevel: extra.placeLevel ?? null,
    works: (extra.works ?? []).map(([kind, title, date, evidenceKind]) => ({ kind, title, date: date ?? null, evidenceKind: evidenceKind ?? null })),
  };
}

function data() {
  if (cache) return cache;
  const rows = overrideRows ?? SEICHI_SEARCH_SPOTS;
  const places = rows.map(rowToPlace).filter(Boolean);
  const domesticRows = rows.filter((row) => !rowToPlace(row));
  // 国・都市・現地の名前を読むための言葉（表 ＋ データから作ったもの）
  const extra = [];
  places.forEach((place) => {
    extra.push({ term: place.countryName, code: place.country, kind: "country" });
    const city = String(place.city ?? "").replace(/（[^）]*）/g, "").trim();
    if (city) extra.push({ term: city, code: place.country, kind: "city" });
    // 「ヴィルパント（パリ近郊）」の「パリ」
    for (const match of String(place.city ?? "").matchAll(/（([^）]+?)(近郊|周辺|郊外)?）/g)) extra.push({ term: match[1], code: place.country, kind: "city" });
    if (place.localName && place.localName.length >= 4) extra.push({ term: place.localName, code: place.country, kind: "place" });
  });
  cache = { places, domesticRows, terms: buildCountryTerms(extra) };
  return cache;
}

export function setOverseasSeichiRowsForTest(rows) {
  overrideRows = rows ?? null;
  cache = null;
}

// 「海外」（area）・国名・国のコードで、聖地のさがすを開けるか（js/qaActions.js の isValidQaAction から使う）
export function countOverseasSpots(area) {
  const { places } = data();
  if (area === "海外") return places.length;
  return places.filter((place) => place.countryName === area || place.country === area).length;
}
export function isOverseasArea(area) {
  return typeof area === "string" && area !== "" && countOverseasSpots(area) > 0;
}

// ---- 質問を読む ----
const OVERSEAS_WORD = /海外|外国|国外/;
// 「出演」だけではライブと読まない（ドラマ・番組の出演と分けるため）
const LIVE_WORD = /ライブ|公演|コンサート|ツアー|フェス|イベント|ステージ/;
const SHOOT_WORD = /撮影|撮った|撮って|撮り|撮る|ロケ/;
const MV_WORD = /MV|ミュージックビデオ|PV/i;
const PLACE_WORD = /聖地|巡礼|ゆかり|場所|スポット|どこ|どの(国|都市|街|町)|行った|訪れ|訪問/;
const EVER_WORD = /こと(が|は|って)?(ある|あります|ない|あった)|ある[？?]?$|あるの|ありますか|あった[？?]?$|したの[？?]?$|やったの[？?]?$/;
// 自分の旅行・予約・お金の話は答えない（旅行の予約・航空券・為替の機能は作らない）
const TRAVEL_WORD = /航空券|飛行機|フライト|ホテル|宿|予約|為替|両替|円安|円高|ビザ|パスポート|ツアー代|旅費/;

function readQuestion(raw) {
  const { terms } = data();
  const mentions = findCountryMentions(raw, terms);
  return {
    overseas: OVERSEAS_WORD.test(raw),
    codes: [...new Set(mentions.map((item) => item.code))],
    live: LIVE_WORD.test(raw),
    shoot: SHOOT_WORD.test(raw) || MV_WORD.test(raw),
    mv: MV_WORD.test(raw),
    place: PLACE_WORD.test(raw),
    ever: EVER_WORD.test(raw),
    travel: TRAVEL_WORD.test(raw),
  };
}

// ---- 答えの部品 ----
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const dateText = (iso) => {
  if (!iso) return "";
  const [year, month, day] = String(iso).split("-").map(Number);
  return `${year}年${month}月${day}日`;
};
const SEICHI_EVIDENCE = { label: "聖地巡礼のデータ（海外の場所。確認済み・ファン調査による推定のもの）", checkedAt: null, urls: [] };
const LIVE_EVIDENCE = { label: "ライブ履歴（アプリに登録されている公演）", checkedAt: null, urls: [] };
const LEDGER_EVIDENCE = { label: "MV の台帳（公式 YouTube の MV と撮影地の調べ）", checkedAt: null, urls: [] };
const WIDE_UNKNOWN = { country: "国の中のどこかは分かっていません", region: "地域の中のどこかは分かっていません", city: "都市の中のどこかは分かっていません", island: "島の中のどこかは分かっていません" };

// 場所の言い方：「テスト用：ロサンゼルスのホール（アメリカ・ロサンゼルス）」／広い範囲：「セブ島（フィリピン。島の中のどこかは分かっていません）」
function placeLine(place) {
  const where = [place.countryName, place.city].filter(Boolean).join("・");
  if (WIDE_UNKNOWN[place.placeLevel]) {
    // 島・地域・都市はその場所そのものの名前（「セブ島」。city は「セブ州」などの住所の欄なので使わない）
    const area = place.placeLevel === "country" ? place.countryName : String(place.name).replace(/（[^）]*）/g, "").trim() || place.city;
    return `${area}（${area === place.countryName ? "" : `${place.countryName}。`}${WIDE_UNKNOWN[place.placeLevel]}）`;
  }
  // 【v438 E1】撮影協力の欄に名前があるだけの場所は、撮影地と断定しない
  const creditOnly = place.works.length > 0 && place.works.every((work) => work.evidenceKind === "credit-only");
  return `${place.name}（${where}${creditOnly ? "。撮影協力の欄に名前があるだけで、そこで撮影したかは確かめられていません" : ""}）`;
}
// いくつかの場所を1つの文に：同じ国・同じ広さ（島など）の広い範囲の場所はまとめる
//   「セブ島・マクタン島・ナルスアン島・カオハガン島（フィリピン。どれも島の中のどこかは分かっていません）・マクタン・セブ国際空港（フィリピン・ラプラプ市（マクタン島））」
function placesLine(places) {
  const groups = new Map();
  const parts = [];
  places.forEach((place) => {
    if (!WIDE_UNKNOWN[place.placeLevel] || place.placeLevel === "country") return parts.push({ place });
    const key = `${place.country}|${place.placeLevel}`;
    if (!groups.has(key)) parts.push({ key, list: groups.set(key, []).get(key) });
    groups.get(key).push(place);
  });
  return parts
    .map((part) => {
      if (part.place) return placeLine(part.place);
      if (part.list.length === 1) return placeLine(part.list[0]);
      const first = part.list[0];
      const names = part.list.map((place) => String(place.name).replace(/（[^）]*）/g, "").trim());
      return `${names.join("・")}（${first.countryName}。どれも${WIDE_UNKNOWN[first.placeLevel]}）`;
    })
    .join("・");
}
const countryLabel = (codes) => codes.map((code) => data().places.find((place) => place.country === code)?.countryName ?? countryOf(code)?.name ?? code).join("・");
const isLiveVenue = (place) => /ライブ会場|イベント会場|展示会場/.test(place.categoryLabel) || place.works.some((work) => work.kind === "live" || work.kind === "event");
const isShootPlace = (place, mvOnly) => (mvOnly ? place.works.some((work) => work.kind === "mv") : /MV撮影地|撮影地|ロケ地/.test(place.categoryLabel) || place.works.some((work) => ["mv", "youtube", "tv", "drama", "ad"].includes(work.kind))); // 雑誌（取材・訪問の記事）は撮影に数えない

// 案内：場所が1つならその場所、2つ以上なら聖地のさがす（海外・国）。MV の曲が1曲なら MV 図鑑
function placeActions(places, codes) {
  const actions = [];
  if (places.length === 1) actions.push({ type: "open", screen: "seichiSpot", params: { spotId: places[0].spotId }, label: `聖地「${places[0].name}」を開く` });
  else if (places.length > 1) {
    // 聞かれた国が1つ、または答えの場所がみな同じ国（ナツマトペ＝フィリピン）なら、その国の一覧へ
    const countries = [...new Set(places.map((place) => place.country))];
    const area = codes.length === 1 ? countryLabel(codes) : countries.length === 1 ? countryLabel(countries) : "海外";
    actions.push({ type: "open", screen: "seichiSearch", params: { area }, label: `${area}の聖地をさがす` });
  }
  return actions;
}
function mvAction(songId) {
  const song = SONG_BY_ID.get(songId);
  if (!song?.workId || MV_LEDGER_BY_SONG.get(songId)?.mv !== "official") return null;
  return { type: "open", screen: "mvBook", params: { songId, workId: song.workId }, label: `MV図鑑で「${song.title}」を見る` };
}

// ライブ履歴の中の海外の公演（会場・都市に国名・海外の都市があるもの）
function overseasLives(codes) {
  const { terms } = data();
  return LIVE_EVENTS.flatMap((live) =>
    (live.venues ?? [])
      .map((venue) => ({ live, venue, found: findCountryMentions(`${venue.name ?? ""} ${venue.city ?? ""}`, terms) }))
      .filter((item) => item.found.length > 0 && (!codes.length || item.found.some((found) => codes.includes(found.code)))),
  );
}

// MV の台帳の注で海外とある曲（聖地のデータにまだ撮影地が無いときの根拠）
function ledgerOverseasSongs(codes) {
  const names = codes.map((code) => countryLabel([code]));
  return SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official" && /海外|外国/.test(String(entry.note ?? "")) && (!names.length || names.some((name) => String(entry.note).includes(name))))
    .map((entry) => ({ entry, song: SONG_BY_ID.get(entry.songId) }))
    .filter((item) => item.song);
}

// ---- 答える ----
// parsed：js/qaEngine.js の parseQuestion の結果（raw・songIds・memberIds を使う）。当てはまらなければ null（今までの答え方に任せる）
export function answerSeichiOverseas(parsed) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  if (!raw) return null;
  const q = readQuestion(raw);
  const songIds = [...new Set(parsed?.songIds ?? [])];
  const memberIds = [...new Set(parsed?.memberIds ?? [])];
  const aboutAbroad = q.overseas || q.codes.length > 0;
  const { places, domesticRows } = data();

  // 1. 曲の撮影地（「ナツマトペはどこで撮影した？」）：その曲に海外の撮影地（聖地のデータ）があるときだけ。国内だけの曲は今までの答え方
  if (songIds.length === 1 && q.shoot && (q.place || q.overseas || q.codes.length)) {
    const songId = songIds[0];
    const abroad = places.filter((place) => place.songIds.includes(songId) && isShootPlace(place, false));
    const song = SONG_BY_ID.get(songId);
    if (!abroad.length) {
      // 聖地のデータにまだ海外の撮影地が無い曲：MV の台帳の注が「海外（…）で撮影」のときだけ、その注で答える。ほかは今までの答え方
      const ledger = MV_LEDGER_BY_SONG.get(songId);
      const note = String(ledger?.note ?? "");
      if (!song || ledger?.mv !== "official" || !/海外|外国/.test(note)) return null;
      const where = /（([^）]+)）/.exec(note.slice(note.search(/海外|外国/)))?.[1] ?? "";
      const askedOther = q.codes.length > 0 && !q.codes.some((code) => note.includes(countryLabel([code])));
      const yes = q.overseas || q.codes.length ? (askedOther ? "いいえ、" : "はい、") : "";
      return make("answer", "mvPlace", {
        text: `${yes}「${song.title}」の MV は、海外${where ? `（${where}）` : ""}で撮影された MV です（MV の台帳による。聖地巡礼のデータには、詳しい撮影地はまだ登録されていません）。`,
        answerSongId: songId,
        handled: ["mvShooting"],
        evidence: [LEDGER_EVIDENCE],
        details: [note.replace(/（国内の聖地の対象外）/, "")],
        actions: [mvAction(songId)].filter(Boolean),
      });
    }
    const home = domesticRows.filter((row) => (row[5] ?? []).includes(songId) && row[4] !== "ライブ会場").map((row) => `${row[1]}（${row[2]}${row[3] ? ` ${row[3]}` : ""}）`);
    const asked = q.codes.length ? abroad.filter((place) => q.codes.includes(place.country)) : abroad;
    const yes = q.ever || /撮った[？?]?$|撮影した[？?]?$/.test(raw) ? (q.codes.length && !asked.length ? "いいえ、" : q.overseas || q.codes.length ? "はい、" : "") : "";
    const shown = asked.length ? asked : abroad;
    const text = `${yes}「${song.title}」の${q.mv || songIsMv(songId) ? " MV の" : ""}撮影地（聖地巡礼のデータ）は、海外の${placesLine(shown)}です${home.length ? `（国内：${home.slice(0, 4).join("・")}${home.length > 4 ? " ほか" : ""}）` : ""}。`;
    const actions = [...placeActions(shown, []), mvAction(songId)].filter(Boolean).slice(0, 2);
    return make("answer", "mvPlace", { text, answerSongId: songId, handled: ["mvShooting"], evidence: [SEICHI_EVIDENCE], details: shown.map((place) => `${placeLine(place)}${place.localName ? `：${place.localName}` : ""}`), actions });
  }
  if (!aboutAbroad || q.travel) return null;
  const pool = places.filter((place) => (!q.codes.length || q.codes.includes(place.country)) && (!memberIds.length || memberIds.some((id) => place.memberIds.includes(id))) && (!songIds.length || songIds.some((id) => place.songIds.includes(id))));
  const where = q.codes.length ? countryLabel(q.codes) : "海外";
  // メンバー・曲で絞ったとき（「野口衣織の海外の聖地」）は、その条件も答えの文に書く
  const about = [...memberIds.map((id) => MEMBER_NAME.get(id)), ...songIds.map((id) => (SONG_BY_ID.get(id) ? `「${SONG_BY_ID.get(id).title}」` : null))].filter(Boolean).join("・");
  const aboutText = about ? `${about}に関係する` : "";

  // 2. ライブ・イベント（「海外ライブをしたことがある？」「アメリカではどこでライブをした？」）
  if (q.live && !q.mv) {
    const venues = pool.filter(isLiveVenue);
    const lives = memberIds.length || songIds.length ? [] : overseasLives(q.codes);
    if (!venues.length && !lives.length) {
      return make("notFound", "seichiOverseasLive", {
        reason: "noData",
        text: `アプリに登録されているライブの記録（ライブ履歴）と聖地巡礼のデータには、${aboutText}${where}でのライブ・イベントの記録はありません。${where}でライブをしたことがあるかどうかは、分かっていません。`,
        evidence: [LIVE_EVIDENCE, SEICHI_EVIDENCE],
      });
    }
    const items = [
      ...venues.map((place) => {
        const works = place.works.filter((work) => work.kind === "live" || work.kind === "event");
        return `${placeLine(place)}${works.length ? `：${works.map((work) => `${work.title}${work.date ? `（${dateText(work.date)}）` : ""}`).join("・")}` : ""}`;
      }),
      ...lives.map(({ live, venue }) => `${venue.name ?? ""}（${venue.city ?? ""}）：${live.title}${venue.date ? `（${dateText(venue.date)}）` : ""}`),
    ];
    const lead = q.ever ? "はい。" : "";
    return make("answer", "seichiOverseasLive", {
      text: `${lead}${where}でのライブ・イベントは、アプリのデータでは${items.length}件です：${items.join("／")}。`,
      details: ["アプリのデータ（ライブ履歴・聖地巡礼のデータ）に登録されているものだけです。ほかにあるかどうかは分かっていません。"],
      evidence: [venues.length ? SEICHI_EVIDENCE : null, lives.length ? LIVE_EVIDENCE : null].filter(Boolean),
      actions: placeActions(venues, q.codes),
    });
  }

  // 3. 撮影（「韓国で撮影したMVは？」「海外で撮影されたMVは？」）
  if (q.shoot) {
    const shot = pool.filter((place) => isShootPlace(place, q.mv));
    const fromData = [...new Set(shot.flatMap((place) => place.songIds))].filter((id) => SONG_BY_ID.has(id));
    // 聖地のデータに無い曲は、MV の台帳の注で補う（台帳は確かめた注だけ）
    const fromLedger = q.mv && !memberIds.length ? ledgerOverseasSongs(q.codes).filter((item) => !fromData.includes(item.song.id)) : [];
    const songs = [...fromData, ...fromLedger.map((item) => item.song.id)];
    if (!songs.length && !shot.length) {
      return make("notFound", "mvPlace", { reason: "noData", handled: ["mvShooting"], text: `${aboutText}${where}で撮影した${q.mv ? " MV" : "作品"}は、アプリのデータ（聖地巡礼のデータ・MV の台帳）には登録されていません（分かっていません）。`, evidence: [SEICHI_EVIDENCE, LEDGER_EVIDENCE] });
    }
    const details = [
      ...shot.map((place) => `${placeLine(place)}：${place.works.filter((work) => (q.mv ? work.kind === "mv" : true)).map((work) => work.title).join("・") || place.categoryLabel}`),
      ...fromLedger.map((item) => `「${item.song.title}」：${String(item.entry.note).replace(/（国内の聖地の対象外）/, "")}（MV の台帳）`),
    ];
    const titles = songs.map((id) => `「${SONG_BY_ID.get(id).title}」`);
    const text = titles.length
      ? `${where}で撮影された${q.mv ? " MV の曲" : "曲"}は、${titles.join("・")}です（${fromData.length ? "聖地巡礼のデータ" : ""}${fromData.length && fromLedger.length ? "・" : ""}${fromLedger.length ? "MV の台帳" : ""}による）。`
      : `${where}の撮影地は、${placesLine(shot)}です（聖地巡礼のデータ）。`;
    const actions = [...placeActions(shot, q.codes), songs.length === 1 ? mvAction(songs[0]) : null].filter(Boolean).slice(0, 2);
    return make("answer", "mvPlace", { text, details, mvSongIds: songs, listLabel: `${where}で撮影された MV の曲`, handled: ["mvShooting"], evidence: [fromData.length ? SEICHI_EVIDENCE : null, fromLedger.length ? LEDGER_EVIDENCE : null].filter(Boolean), actions });
  }

  // 4. 聖地・場所（「イコラブの海外の聖地は？」「フランスの聖地はある？」「海外に行ったことある？」）。
  //    「あるか」だけ（「韓国の歌番組に出たことある？」）では聖地の話と読まない
  if (q.place) {
    if (!pool.length) {
      const ledger = q.codes.length ? ledgerOverseasSongs(q.codes) : ledgerOverseasSongs([]);
      return make("notFound", "seichiOverseas", {
        reason: "noData",
        text: `聖地巡礼のデータには、${aboutText}${where}の場所はまだ登録されていません（分かっていません）。`,
        details: ledger.length ? [`参考：MV の台帳では、${ledger.map((item) => `「${item.song.title}」（${String(item.entry.note).replace(/（国内の聖地の対象外）/, "").replace(/で撮影された MV です$/, "")}）`).join("・")}が海外で撮影された MV です。`] : [],
        evidence: [SEICHI_EVIDENCE],
      });
    }
    const byCountry = new Map();
    pool.forEach((place) => byCountry.set(place.countryName, [...(byCountry.get(place.countryName) ?? []), place]));
    const lead = q.ever ? "はい。" : "";
    const namesOf = (name, list) => list.map((place) => (WIDE_UNKNOWN[place.placeLevel] ? placeLine(place).replace(`（${name}。`, "（") : place.name)).join("・");
    // 国が1つ（「フランスの聖地は？」など）なら国名をくり返さない
    const parts = byCountry.size === 1 ? [namesOf(...[...byCountry.entries()][0])] : [...byCountry.entries()].map(([name, list]) => `${name}（${namesOf(name, list)}）`);
    return make("answer", "seichiOverseas", {
      // 多いとき（9か所以上）は、文には国ごとの数だけ（スマホで長くなりすぎないように）。名前は「詳しく」に国ごとに
      text: pool.length > 8 ? `${lead}${aboutText}${where}の聖地は${pool.length}か所です（${[...byCountry.entries()].sort((a, b) => b[1].length - a[1].length).map(([name, list]) => `${name} ${list.length}`).join("・")}）。` : `${lead}${aboutText}${where}の聖地は${pool.length}か所です：${parts.join("・")}。`,
      details: pool.length > 8 ? [...byCountry.entries()].map(([name, list]) => `${name}：${namesOf(name, list)}`) : pool.map((place) => `${placeLine(place)}${place.localName ? `：${place.localName}` : ""}${place.placeLevel && SEICHI_PLACE_LEVEL_LABELS[place.placeLevel] && WIDE_UNKNOWN[place.placeLevel] ? `（${SEICHI_PLACE_LEVEL_LABELS[place.placeLevel]}まで分かっている場所）` : ""}`),
      evidence: [SEICHI_EVIDENCE],
      actions: placeActions(pool, q.codes),
    });
  }
  return null;
}

function songIsMv(songId) {
  return MV_LEDGER_BY_SONG.get(songId)?.mv === "official";
}
