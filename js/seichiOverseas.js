// 聖地巡礼の「海外の場所」の決まりと計算（2026-12-05 v437 新設。CONTRACTS D）。DOM に触れない。
//
// 海外専用の画面・データのファイルは作らない。海外の場所も、国内と同じ js/data/seichiSpots.js・seichiAppearances.js に入れる。
// 国内の場所は今のまま（country が無い・または "JP"）。海外の場所だけ、次の項目を持つ：
//   country（ISO 3166-1 alpha-2。例 "FR"）・countryName（日本語の国名）・city（都市・島など。分からなければ null）・
//   localName（現地の正式名称）・prefecture: null・placeLevel（どこまで分かっているか）
// placeLevel が country・region・city・island（広い範囲しか分からない）のときは lat・lng を null にする（中心に点を作らない）。
//
// このファイルを使う所：js/seichiSchema.js（データの検証）・js/seichiModel.js（索引・絞り込み）・js/seichiScreen.js（画面・地図）・
// js/seichiShare.js（共有の文）・js/qaSeichiOverseas.js（質問AI）・scripts/candidates/candidatesCore.mjs（自動更新の確認待ち）。
// 旅行の予約・航空券・ホテル・為替などの機能は作らない（場所と作品の関係を見るだけ）。

// 日本（国内）。country が無い・null・"JP" のスポットは国内
export const SEICHI_DOMESTIC_COUNTRY = "JP";

// どこまで分かっているか
//   country … 国まで／region … 州・地方まで／city … 都市まで／island … 島まで（ここまでの4つは「広い範囲の情報」：地図にピンを出さない）
//   facility … 施設まで（施設の代表地点）／exact … 撮影位置まで
export const SEICHI_PLACE_LEVELS = ["country", "region", "city", "island", "facility", "exact"];
export const SEICHI_WIDE_PLACE_LEVELS = ["country", "region", "city", "island"];
export const SEICHI_PLACE_LEVEL_LABELS = { country: "国", region: "地域", city: "都市", island: "島", facility: "施設", exact: "撮影位置" };
// 広い範囲の情報の「〜の中のどこかは分かっていません」
const WIDE_UNKNOWN_TEXTS = {
  country: "国の中のどこかは分かっていません",
  region: "地域の中のどこかは分かっていません",
  city: "都市の中のどこかは分かっていません",
  island: "島の中のどこかは分かっていません",
};

// ---- 国・地域の小さな表（画面の地図の表示範囲・名前の読み取りに使う。スポットとしては作らない） ----
// bounds：地図を動かす範囲 [[南, 西], [北, 東]]（だいたいの範囲。国の主な部分）
// extraBounds：座標の確かめ（打ち間違いの発見）だけに使う、離れた島など（地図はここまで広げない）
// aliases：国を指すほかの言い方（質問AI・自動更新の確認待ちで国を読み取る）。cities：主な都市（同じく読み取りだけ。データには入れない）
// 表に無い国のスポットも使える（地図は、その国のピンの範囲へ動く。検証では警告を出す）
export const SEICHI_COUNTRIES = Object.freeze([
  { code: "KR", name: "韓国", aliases: ["大韓民国", "KOREA", "SOUTH KOREA"], cities: ["ソウル", "釜山", "仁川", "済州", "SEOUL", "BUSAN"], bounds: [[33.0, 124.5], [38.7, 131.0]] },
  { code: "TW", name: "台湾", aliases: ["TAIWAN"], cities: ["台北", "高雄", "TAIPEI"], bounds: [[21.8, 119.3], [25.4, 122.1]] },
  { code: "CN", name: "中国", aliases: ["中華人民共和国", "CHINA"], cities: ["上海", "北京", "広州", "深圳", "成都", "SHANGHAI", "BEIJING"], bounds: [[18.1, 73.5], [53.6, 134.8]] },
  { code: "HK", name: "香港", aliases: ["HONG KONG", "HONGKONG"], cities: [], bounds: [[22.15, 113.83], [22.57, 114.45]] },
  { code: "MO", name: "マカオ", aliases: ["澳門", "MACAU", "MACAO"], cities: [], bounds: [[22.1, 113.52], [22.22, 113.6]] },
  { code: "TH", name: "タイ", aliases: ["THAILAND"], cities: ["バンコク", "BANGKOK", "プーケット", "チェンマイ"], bounds: [[5.6, 97.3], [20.5, 105.7]] },
  { code: "SG", name: "シンガポール", aliases: ["SINGAPORE"], cities: [], bounds: [[1.15, 103.6], [1.48, 104.1]] },
  { code: "MY", name: "マレーシア", aliases: ["MALAYSIA"], cities: ["クアラルンプール", "KUALA LUMPUR"], bounds: [[0.85, 99.6], [7.4, 119.3]] },
  { code: "ID", name: "インドネシア", aliases: ["INDONESIA"], cities: ["ジャカルタ", "バリ島", "JAKARTA"], bounds: [[-11.0, 95.0], [6.1, 141.1]] },
  { code: "PH", name: "フィリピン", aliases: ["PHILIPPINES"], cities: ["マニラ", "セブ", "セブ島", "MANILA", "CEBU"], bounds: [[4.6, 116.9], [21.2, 126.6]] },
  { code: "VN", name: "ベトナム", aliases: ["VIETNAM", "VIET NAM"], cities: ["ハノイ", "ホーチミン", "ダナン", "HANOI"], bounds: [[8.4, 102.1], [23.4, 109.5]] },
  {
    code: "US",
    name: "アメリカ",
    aliases: ["アメリカ合衆国", "米国", "USA", "UNITED STATES"],
    cities: ["ロサンゼルス", "ニューヨーク", "サンフランシスコ", "シアトル", "ラスベガス", "ハワイ", "ホノルル", "LOS ANGELES", "NEW YORK"],
    bounds: [[24.4, -125.0], [49.4, -66.9]],
    extraBounds: [[[18.9, -160.3], [22.3, -154.8]], [[51.2, -179.9], [71.4, -129.9]]],
  },
  { code: "GU", name: "グアム", aliases: ["GUAM"], cities: [], bounds: [[13.2, 144.6], [13.7, 145.0]] },
  { code: "CA", name: "カナダ", aliases: ["CANADA"], cities: ["バンクーバー", "トロント", "VANCOUVER", "TORONTO"], bounds: [[41.7, -141.0], [60.0, -52.6]], extraBounds: [[[60.0, -141.0], [83.1, -60.0]]] },
  { code: "FR", name: "フランス", aliases: ["FRANCE"], cities: ["パリ", "PARIS"], bounds: [[41.3, -5.2], [51.1, 9.6]] },
  { code: "GB", name: "イギリス", aliases: ["英国", "UK", "UNITED KINGDOM"], cities: ["ロンドン", "LONDON"], bounds: [[49.9, -8.2], [60.9, 1.8]] },
  { code: "DE", name: "ドイツ", aliases: ["GERMANY"], cities: ["ベルリン", "ミュンヘン", "BERLIN"], bounds: [[47.3, 5.9], [55.1, 15.0]] },
  { code: "IT", name: "イタリア", aliases: ["ITALY"], cities: ["ローマ", "ミラノ", "ROME", "MILAN"], bounds: [[35.5, 6.6], [47.1, 18.5]] },
  { code: "ES", name: "スペイン", aliases: ["SPAIN"], cities: ["マドリード", "バルセロナ", "MADRID", "BARCELONA"], bounds: [[35.9, -9.4], [43.8, 4.3]], extraBounds: [[[27.6, -18.2], [29.5, -13.4]]] },
  { code: "AU", name: "オーストラリア", aliases: ["AUSTRALIA"], cities: ["シドニー", "メルボルン", "SYDNEY", "MELBOURNE"], bounds: [[-43.7, 113.1], [-10.6, 153.7]] },
  { code: "NZ", name: "ニュージーランド", aliases: ["NEW ZEALAND"], cities: ["オークランド", "AUCKLAND"], bounds: [[-47.3, 166.4], [-34.4, 178.6]] },
]);
const COUNTRY_BY_CODE = new Map(SEICHI_COUNTRIES.map((country) => [country.code, country]));
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;

export function countryOf(code) {
  return COUNTRY_BY_CODE.get(code) ?? null;
}

// ---- スポット1つについての小さな関数 ----

// 海外の場所か（country があり、日本ではない）
export function isOverseasSpot(spot) {
  return Boolean(spot) && typeof spot.country === "string" && spot.country !== "" && spot.country !== SEICHI_DOMESTIC_COUNTRY;
}

// 広い範囲の情報か（島・都市・国・地域までしか分からない）
export function isWideAreaSpot(spot) {
  return Boolean(spot) && SEICHI_WIDE_PLACE_LEVELS.includes(spot.placeLevel);
}

// 国名（日本語）。データの countryName → 表の名前 → コードの順
export function countryNameOf(spot) {
  if (!isOverseasSpot(spot)) return "日本";
  return (typeof spot.countryName === "string" && spot.countryName.trim()) || countryOf(spot.country)?.name || spot.country;
}

// 都道府県（国内）か国名（海外）。一覧のまとまり・共有の文の「（〜）」に使う
export function spotAreaName(spot) {
  if (!spot) return "";
  return isOverseasSpot(spot) ? countryNameOf(spot) : spot.prefecture ?? "";
}

// 所在地の短い文：国内「東京都渋谷区」（今までどおり）／海外「フランス・ヴィルパント（パリ近郊）」
export function spotPlaceText(spot) {
  if (!spot) return "";
  if (!isOverseasSpot(spot)) return `${spot.prefecture ?? ""}${spot.city ?? ""}`;
  const country = countryNameOf(spot);
  return spot.city ? `${country}・${spot.city}` : country;
}

// 広い範囲の情報の言い方の頭（撮影地・会場・場所）。kinds：その場所の登場の種類（mv・live など）
const SHOOTING_CATEGORIES = new Set(["mv-location", "shooting-location", "photobook-location", "tv-location", "youtube-location"]);
const SHOOTING_KINDS = new Set(["mv", "youtube", "tv", "drama", "ad"]); // 雑誌（取材・訪問の記事）は撮影ではない
const VENUE_CATEGORIES = new Set(["live-venue", "event-venue", "exhibition"]);
export function wideAreaPrefix(spot, kinds = []) {
  const list = [...kinds];
  if (SHOOTING_CATEGORIES.has(spot?.category) || list.some((kind) => SHOOTING_KINDS.has(kind))) return "撮影地";
  if (VENUE_CATEGORIES.has(spot?.category) || list.some((kind) => kind === "live" || kind === "event")) return "会場";
  return "場所";
}

// 「撮影地：セブ島（フィリピン）※島の中のどこかは分かっていません」。広い範囲の情報でなければ空文字
export function wideAreaText(spot, kinds = []) {
  if (!isWideAreaSpot(spot)) return "";
  const area = spotAreaName(spot);
  // 島・地域・都市は、その場所そのものの名前（「セブ島」「明洞」「パリ」。「（市内）」などの添え書きは外す）。city は州・市などの住所の欄なので使わない
  const ownName = String(spot.name ?? "").replace(/（[^）]*）/g, "").trim();
  const place = spot.placeLevel === "country" ? area : ownName || spot.city || area;
  const where = place && area && place !== area ? `${place}（${area}）` : place || area;
  return `${wideAreaPrefix(spot, kinds)}：${where}※${WIDE_UNKNOWN_TEXTS[spot.placeLevel]}`;
}

// ---- 【v439】海外の場所の検索の言葉（英語・現地の読み） ----
// 【なぜ】海外の場所は日本語の名前・現地の名前（localName）・国名で探せたが、英語の都市名・国名で探すと抜けがあった
//   （v438 の点検：「Taipei」で台北の2か所のうち1か所、「Seoul」で明洞が出ない、「Cebu」でセブの6か所のうち3か所、
//    「Kaohsiung」「Eiffel Tower」は0か所。全体検索〈ホームの検索〉では「Taiwan」「France」「USA」「Philippines」も0件）。
// 住所の欄（city）・名前に入っている都市・島の日本語から、英語・現地の読みを足す（データの中身は変えない。検索のときだけ使う）。
// [日本語（名前・city・localName のどこかに入っていれば）, 足す言葉]
const OVERSEAS_PLACE_SEARCH_WORDS = Object.freeze([
  ["台北", ["TAIPEI", "タイペイ"]],
  ["信義", ["XINYI"]],
  ["高雄", ["KAOHSIUNG", "カオシュン"]],
  ["ソウル", ["SEOUL", "서울"]],
  ["明洞", ["ミョンドン", "MYEONGDONG"]],
  ["河南市", ["HANAM", "하남"]],
  ["京畿道", ["GYEONGGI"]],
  ["上海", ["SHANGHAI", "シャンハイ"]],
  ["浦東", ["PUDONG"]],
  ["普陀", ["PUTUO"]],
  ["パリ", ["PARIS"]],
  ["ヴィルパント", ["VILLEPINTE"]],
  ["エッフェル", ["EIFFEL TOWER"]],
  ["ヒューストン", ["HOUSTON"]],
  ["テキサス", ["TEXAS"]],
  ["セブ", ["CEBU"]],
  ["マクタン", ["MACTAN", "CEBU"]], // マクタン島はセブ州（セブの都市圏）
  ["ラプラプ", ["LAPU-LAPU", "LAPULAPU"]],
  ["コルドバ", ["CORDOVA"]],
]);
// 国の、検索のときだけ足す言い方（国の表の aliases は質問AI の読み取りにも使うので、ここには検索だけの言葉）
const COUNTRY_SEARCH_WORDS = Object.freeze({
  US: ["AMERICA", "UNITED STATES OF AMERICA"],
  KR: ["한국"],
  TW: ["臺灣"],
});

// 海外の場所を探すときに足す言葉（国の名前・ほかの言い方・英語の都市名など）。国内の場所は空の配列
export function overseasSearchTerms(spot) {
  if (!isOverseasSpot(spot)) return [];
  const country = countryOf(spot.country);
  const text = [spot.name, spot.city, spot.localName].filter(Boolean).join(" ");
  const words = [countryNameOf(spot), ...(country?.aliases ?? []), ...(COUNTRY_SEARCH_WORDS[spot.country] ?? [])];
  OVERSEAS_PLACE_SEARCH_WORDS.forEach(([japanese, extra]) => {
    if (text.includes(japanese)) words.push(...extra);
  });
  return [...new Set(words.filter(Boolean))];
}

export function wideAreaUnknownText(spot) {
  return WIDE_UNKNOWN_TEXTS[spot?.placeLevel] ?? "";
}

// ---- 地図の範囲 ----

// 範囲 [[南, 西], [北, 東]] の中か（margin：度。打ち間違いの確かめには少し広めに）
export function isInsideBounds(lat, lng, bounds, margin = 0) {
  if (!Array.isArray(bounds) || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const [[south, west], [north, east]] = bounds;
  return lat >= south - margin && lat <= north + margin && lng >= west - margin && lng <= east + margin;
}

// 座標がその国の範囲の中か。表に無い国は null（確かめられない）
export function isPointInCountry(code, lat, lng, margin = 0.5) {
  const country = countryOf(code);
  if (!country) return null;
  return [country.bounds, ...(country.extraBounds ?? [])].some((bounds) => isInsideBounds(lat, lng, bounds, margin));
}

// いくつかの範囲・点をまとめた範囲（点は [lat, lng]）。何も無ければ null
export function unionBounds(items) {
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  const addPoint = (lat, lng) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  };
  (items ?? []).forEach((item) => {
    if (!Array.isArray(item)) return;
    if (Array.isArray(item[0])) {
      addPoint(item[0][0], item[0][1]);
      addPoint(item[1]?.[0], item[1]?.[1]);
    } else addPoint(item[0], item[1]);
  });
  return Number.isFinite(south) ? [[south, west], [north, east]] : null;
}

// 地図を動かす範囲（海外を選んだとき・国を選んだときだけ使う）。
// ・国を選んだ：その国の表の範囲（ピンが無くても動く）。ピンのある場所（表の範囲の外の島など）が入るように広げる
// ・「海外」（国を選ばない）：海外のピンがあれば、そのピンが全部入る範囲（国の表の範囲をまとめると、スマホの幅では
//   アメリカからアジアまで入らず、ピンが画面の外に出てしまうため）。ピンが無ければ（広い範囲の情報だけ）、その国々の表の範囲
// 何も無ければ null（呼び出し側が世界の広い範囲に）
export function overseasViewBounds(entries, country = "") {
  const overseas = (entries ?? []).filter((entry) => isOverseasSpot(entry.spot) && (!country || entry.spot.country === country));
  const points = overseas.filter((entry) => entry.located).map((entry) => [entry.spot.lat, entry.spot.lng]);
  if (!country && points.length > 0) return unionBounds(points);
  const codes = country ? [country] : [...new Set(overseas.map((entry) => entry.spot.country))];
  const boxes = codes.map((code) => countryOf(code)?.bounds).filter(Boolean);
  return unionBounds([...boxes, ...points]);
}

// 海外の場所が無いときに「海外」を選んだときの広い範囲（日本の周り〜アジア・太平洋）
export const SEICHI_WORLD_VIEW = Object.freeze({ center: [25, 135], zoom: 2 });

// ---- 名前の読み取り（質問AI・自動更新の確認待ち） ----

const KATAKANA = /[ァ-ヺー゙-゜]/; // カタカナと長音（中黒「・」は入れない＝区切り）
const LATIN = /[A-Za-z]/;
const KANJI = /[一-龯々]/;
// 国内の言葉の一部として出てくるもの（「中国地方」「中国・四国」「中国新聞」「中国語」など）は、国としては読まない
const NOT_COUNTRY_AFTER = /^(地方|地区|・四国|四国|語|料理|茶|風|新聞|放送|電力|銀行|自動車道|山地|山脈)/;

// term が text の index の位置で「1つの言葉」として出ているか（カタカナ・英字の言葉の途中を拾わない：「タイトル」の「タイ」など）
function isWholeWordAt(text, term, index) {
  const before = index > 0 ? text[index - 1] : "";
  const after = text[index + term.length] ?? "";
  const first = term[0];
  const last = term[term.length - 1];
  if (KATAKANA.test(first) && KATAKANA.test(before)) return false;
  if (KATAKANA.test(last) && KATAKANA.test(after)) return false;
  if (LATIN.test(first) && LATIN.test(before)) return false;
  if (LATIN.test(last) && LATIN.test(after)) return false;
  // 漢字2文字の言葉は、前が漢字なら別の言葉の一部（「舞台北海道」の「台北」・「舞台湾岸」の「台湾」）
  if (term.length <= 2 && KANJI.test(first) && KANJI.test(before)) return false;
  if (NOT_COUNTRY_AFTER.test(text.slice(index + term.length))) return false;
  return true;
}

// 国を指す言葉の表（国名・ほかの言い方・主な都市）。extra：データから作った言葉（{ term, code }。都市・現地の名前など）
export function buildCountryTerms(extra = []) {
  const terms = [];
  SEICHI_COUNTRIES.forEach((country) => {
    [country.name, ...country.aliases].forEach((term) => terms.push({ term, code: country.code, kind: "country" }));
    country.cities.forEach((term) => terms.push({ term, code: country.code, kind: "city" }));
  });
  extra.forEach((item) => {
    if (item?.term && item.term.length >= 2 && COUNTRY_CODE_PATTERN.test(item.code ?? "")) terms.push({ term: item.term, code: item.code, kind: item.kind ?? "place" });
  });
  // 長い言葉から（「セブ島」を「セブ」より先に）
  return terms
    .map((item) => ({ ...item, term: String(item.term).normalize("NFKC").toUpperCase() }))
    .sort((a, b) => b.term.length - a.term.length);
}

// 文の中の国・都市の言葉を探す。戻り値：[{ code, term, kind, index }]（同じ国は1回。文の頭から）
export function findCountryMentions(text, terms = buildCountryTerms()) {
  const source = String(text ?? "").normalize("NFKC").toUpperCase();
  const found = [];
  const covered = [];
  terms.forEach((item) => {
    let from = 0;
    for (let index = source.indexOf(item.term, from); index >= 0; index = source.indexOf(item.term, from)) {
      from = index + 1;
      const end = index + item.term.length;
      if (covered.some(([start, stop]) => index < stop && end > start)) continue; // もっと長い言葉の一部
      if (!isWholeWordAt(source, item.term, index)) continue;
      covered.push([index, end]);
      found.push({ code: item.code, term: item.term, kind: item.kind, index });
    }
  });
  const seen = new Set();
  return found
    .sort((a, b) => a.index - b.index)
    .filter((item) => (seen.has(item.code) ? false : seen.add(item.code)));
}
