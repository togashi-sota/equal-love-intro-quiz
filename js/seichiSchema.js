// 聖地巡礼モードの「データの決まり」と「データの検証」を担当するファイル（2026-12-03新設）。
//
// 聖地のデータは2つのファイルに分けている（場所と作品の関係を分け、同じ場所を何件も作らないため）：
//   js/data/seichiSpots.js       … 場所（スポット）。1つの場所は1件だけ
//   js/data/seichiAppearances.js … 作品の中の登場（MV・番組・SNS の投稿・ライブなど）。1つの場所に何件でもつなげる
//
// このファイルは DOM に触れない（画面・テスト・開発者向けの検証ツール tools/seichi/validate.mjs の全部から使うため）。
// 決まった値（分類・確認状態など）はここにだけ書く。画面の言葉（日本語の名前）もここに置く。
// 【v437 海外】海外の場所の項目（country・countryName・city・localName・placeLevel）の決まりは js/seichiOverseas.js（CONTRACTS D）
import {
  SEICHI_PLACE_LEVELS,
  SEICHI_WIDE_PLACE_LEVELS,
  COUNTRY_CODE_PATTERN,
  SEICHI_DOMESTIC_COUNTRY,
  isOverseasSpot,
  countryOf,
  isPointInCountry,
} from "./seichiOverseas.js";

// ---- 決まった値 ----

// 位置の精度。unknown の場所は地図にピンを出さない（推測で座標を作らないため）
export const SEICHI_PRECISIONS = ["facility", "area", "exact", "unknown"];
export const SEICHI_PRECISION_LABELS = {
  facility: "施設の代表地点",
  area: "撮影エリア",
  exact: "撮影位置まで確認済み",
  unknown: "位置の詳細は不明",
};

// スポットの分類（場所そのものの種類）
export const SEICHI_CATEGORIES = [
  "mv-location",
  "youtube-location",
  "tv-location",
  "sns-place",
  "restaurant",
  "cafe",
  "shop",
  "sightseeing",
  "onsen",
  "facility",
  "live-venue",
  "event-venue",
  "shooting-location",
  "collab-shop",
  "exhibition",
  "other",
];
export const SEICHI_CATEGORY_LABELS = {
  "mv-location": "MV撮影地",
  "youtube-location": "YouTubeロケ地",
  "tv-location": "番組ロケ地",
  "sns-place": "SNSに登場した場所",
  restaurant: "飲食店",
  cafe: "カフェ",
  shop: "お店",
  sightseeing: "観光地",
  onsen: "温泉",
  facility: "施設",
  "live-venue": "ライブ会場",
  "event-venue": "イベント会場",
  "shooting-location": "撮影地",
  "collab-shop": "コラボ店舗",
  exhibition: "展示会場",
  other: "その他",
};

// 関連するグループ（＝LOVE が主役。≠ME・≒JOY だけの場所は入れない）
export const SEICHI_GROUPS = ["equal-love", "not-equal-me", "nearly-equal-joy"];
export const SEICHI_GROUP_LABELS = { "equal-love": "＝LOVE", "not-equal-me": "≠ME", "nearly-equal-joy": "≒JOY" };

// 確認状態（本人の追加指示 2026-12-03 夜）
//   confirmed    … A 確認済み（公式発表・本人による施設名の公表・施設側の撮影実績など、直接の根拠がある）
//   fan-probable … B ファン調査で有力（公開の映像・写真・現地の情報などから一致が強いが、公式の確認は無い）
//   unverified   … C 未確認（内部の調査候補。通常の地図・一覧には出さない）
export const SEICHI_STATUSES = ["confirmed", "fan-probable", "unverified"];
export const SEICHI_STATUS_LABELS = {
  confirmed: "確認済み",
  "fan-probable": "ファン調査による推定",
  unverified: "未確認",
};
// 画面に出してよい確認状態（unverified は出さない）
export const SEICHI_PUBLIC_STATUSES = ["confirmed", "fan-probable"];

// 何を確かめたか（2026-12-03 公開前の再点検で追加。「確認済み」が何を確かめたものかを分けて見せる）
//   held-at            … ライブ・イベントがその会場で行われたことを確認
//   filmed-at-facility … MV・番組・動画がその施設で撮影されたことを確認（施設の中のどこか・カメラの位置までは分からない）
//   filmed-in-area     … そのエリア（周辺）で撮影されたことを確認（店・立ち位置までは分からない）
//   visited            … メンバーが訪れた・投稿したことを確認
//   featured           … 番組・雑誌・コラボで取り上げられた・関係があることを確認（その場で撮影・訪問したとは限らない）
//   shot-position      … カメラの位置・場面まで確認（今は 0 件）
//   fan-estimate       … ファン調査による推定（公式の確認なし）
export const SEICHI_CONFIRM_SCOPES = ["held-at", "filmed-at-facility", "filmed-in-area", "visited", "featured", "shot-position", "fan-estimate"];
export const SEICHI_CONFIRM_SCOPE_LABELS = {
  "held-at": "ライブ・イベントの会場",
  "filmed-at-facility": "撮影した施設",
  "filmed-in-area": "撮影したエリア",
  visited: "メンバーが訪れた場所",
  featured: "取り上げられた場所",
  "shot-position": "撮影位置まで確認",
  "fan-estimate": "ファン調査による推定",
};
// 詳細に出す「確かめられていること」と「まだ確かめられていないこと」
export const SEICHI_CONFIRM_SCOPE_TEXTS = {
  "held-at": { known: "この会場でライブ・イベントが行われたことは、公式の情報で確かめています。", unknown: "" },
  "filmed-at-facility": { known: "この施設で撮影されたことは、公式・施設などの情報で確かめています。", unknown: "施設の中のどこで撮ったか（カメラの位置）までは確かめていません。" },
  "filmed-in-area": { known: "この周辺で撮影されたことは、公式などの情報で確かめています。", unknown: "どの店・どの立ち位置で撮ったかまでは確かめていません。" },
  visited: { known: "メンバーがここを訪れたことは、本人の投稿・番組などで確かめています。", unknown: "" },
  featured: { known: "番組・雑誌・コラボなどで取り上げられたことを確かめています。", unknown: "メンバーがこの場所で撮影した・訪れたとは限りません。" },
  "shot-position": { known: "撮影の場面・位置まで確かめています。", unknown: "" },
  "fan-estimate": { known: "ファンの調査で有力とされている場所です。", unknown: "公式の確認はありません。違う場所の可能性もあります。" },
};

// 訪問できるか
export const SEICHI_VISITS = ["ok", "outside-only", "no-visit"];
export const SEICHI_VISIT_LABELS = {
  ok: "一般に訪問できます",
  "outside-only": "外から見るだけにしてください",
  "no-visit": "訪問はおすすめしません",
};

// 閉店・移転など（null は営業中・現存）
export const SEICHI_CLOSED_STATES = [null, "closed", "moved"];
export const SEICHI_CLOSED_LABELS = { closed: "閉店・閉館しています", moved: "移転しています" };

// 登場の種類（作品・投稿の種類）
export const SEICHI_KINDS = ["mv", "youtube", "tv", "drama", "radio", "sns", "live", "event", "magazine", "ad", "collab", "exhibition"];
export const SEICHI_KIND_LABELS = {
  mv: "MV",
  youtube: "YouTube",
  tv: "テレビ番組",
  drama: "ドラマ",
  radio: "ラジオ",
  sns: "SNS の投稿",
  live: "ライブ",
  event: "イベント",
  magazine: "雑誌",
  ad: "広告",
  collab: "コラボ",
  exhibition: "展示",
};

// SNS の投稿の場所（本文・写真は写さない。URL・投稿者・日付・見られたかだけ）
export const SEICHI_POST_PLATFORMS = ["x", "instagram", "youtube", "tiktok", "blog", "other"];
export const SEICHI_POST_PLATFORM_LABELS = { x: "X", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", blog: "ブログ", other: "その他" };

// 6つの区分（メンバー別の検索・一覧の絞り込みで使う。本人の追加指示 2026-12-03 夜の「4. メンバー別の聖地検索」）
//   kinds      … その種類の登場があれば、この区分に入る
//   categories … スポットの分類がこれなら、この区分に入る
// 1つのスポットが2つ以上の区分に入ることがある（例：SNS に出たカフェ → 本人SNS・訪問地／飲食店・観光地の両方）
export const SEICHI_SECTIONS = [
// 【v437】雑誌（kind: magazine）は「MV撮影地」から「本人SNS・訪問地」へ移した。今のデータの雑誌の登場（国内 7件・海外 1件）は、
//   どれも取材・訪問の記事（SUUMOタウン・つなぐ旅・ゴルフの連載・上海ディズニーの取材）で、撮影地ではないため（海外の検証役の指摘 VERIFY.md 8-7）。
//   本人の指示（REQUEST_ADDENDUM_1）は6つの区分の名前だけで、種類の振り分けは取りまとめ役が決めたもの
  { id: "mv", label: "MV撮影地", kinds: ["mv", "ad", "drama"], categories: [] },
  { id: "media", label: "番組・YouTubeロケ地", kinds: ["tv", "youtube", "radio"], categories: [] },
  { id: "sns", label: "本人SNS・訪問地", kinds: ["sns", "magazine"], categories: [] },
  { id: "food", label: "飲食店・観光地", kinds: [], categories: ["restaurant", "cafe", "shop", "sightseeing", "onsen"] },
  { id: "live", label: "ライブ・イベント", kinds: ["live", "event"], categories: [] },
  { id: "collab", label: "コラボ・展示", kinds: ["collab", "exhibition"], categories: [] },
];

// 都道府県（北から順。地域の名前もここで決める）
export const PREFECTURE_REGIONS = [
  ["北海道", "北海道"],
  ["青森県", "東北"], ["岩手県", "東北"], ["宮城県", "東北"], ["秋田県", "東北"], ["山形県", "東北"], ["福島県", "東北"],
  ["茨城県", "関東"], ["栃木県", "関東"], ["群馬県", "関東"], ["埼玉県", "関東"], ["千葉県", "関東"], ["東京都", "関東"], ["神奈川県", "関東"],
  ["新潟県", "中部"], ["富山県", "中部"], ["石川県", "中部"], ["福井県", "中部"], ["山梨県", "中部"], ["長野県", "中部"], ["岐阜県", "中部"], ["静岡県", "中部"], ["愛知県", "中部"],
  ["三重県", "近畿"], ["滋賀県", "近畿"], ["京都府", "近畿"], ["大阪府", "近畿"], ["兵庫県", "近畿"], ["奈良県", "近畿"], ["和歌山県", "近畿"],
  ["鳥取県", "中国"], ["島根県", "中国"], ["岡山県", "中国"], ["広島県", "中国"], ["山口県", "中国"],
  ["徳島県", "四国"], ["香川県", "四国"], ["愛媛県", "四国"], ["高知県", "四国"],
  ["福岡県", "九州・沖縄"], ["佐賀県", "九州・沖縄"], ["長崎県", "九州・沖縄"], ["熊本県", "九州・沖縄"], ["大分県", "九州・沖縄"], ["宮崎県", "九州・沖縄"], ["鹿児島県", "九州・沖縄"], ["沖縄県", "九州・沖縄"],
];
export const PREFECTURES = PREFECTURE_REGIONS.map(([name]) => name);
export const REGIONS = ["北海道", "東北", "関東", "中部", "近畿", "中国", "四国", "九州・沖縄"];
const REGION_OF_PREFECTURE = new Map(PREFECTURE_REGIONS);

// 都道府県 → 地域（日本の外・未知は null）
export function regionOfPrefecture(prefecture) {
  return REGION_OF_PREFECTURE.get(prefecture) ?? null;
}

// 他サイト（聖地巡礼のまとめサイトなど）。候補を見つけるための参考だけ。
// 確認済み（confirmed）の根拠には、ここ以外の情報源（公式・本人の投稿・施設の公式など）が少なくとも1つ要る
export const SEICHI_FAN_SITE_HOSTS = ["tripledatemap.com"];

// 掲載してはいけない場所に近い言葉（見つかったら人の目で確かめるよう警告する。自動で落とすことはしない）
export const SEICHI_REVIEW_WORDS = ["自宅", "実家", "宿泊先", "住居", "住宅街", "マンション", "学校", "社宅", "寮"];

// ---- 形の確認に使う小さな関数 ----

export const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const APPEARANCE_ID_PATTERN = /^[a-z0-9]+(?:-{1,2}[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateText(text) {
  if (typeof text !== "string" || !DATE_PATTERN.test(text)) return false;
  const [y, m, d] = text.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// https の URL か（http・javascript: などは使わない）
export function isHttpsUrl(text) {
  if (typeof text !== "string") return false;
  try {
    return new URL(text).protocol === "https:";
  } catch {
    return false;
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isFanSiteUrl(url) {
  const host = hostOf(url);
  return SEICHI_FAN_SITE_HOSTS.some((fan) => host === fan || host.endsWith(`.${fan}`));
}

// 【2026-12-03 UX v2 第3段階】出演記録の任意の recreate（場面を再現するヒント）の形：
//   recreate: { timeOfDay: "day" | "night" | null, standHint: string | null, frameHint: string | null, difficulty: 1 | 2 | 3 | null }
//   timeOfDay：昼の場面か夜の場面か／standHint：立ち位置／frameHint：画面に入れるとよい物／difficulty：難しさ（1 かんたん〜3 むずかしい）。
//   公式の映像・現地で確かめたことだけを書く（推測で入れない）。無い項目は null。知らない項目は書かない
export const SEICHI_RECREATE_KEYS = ["timeOfDay", "standHint", "frameHint", "difficulty"];
export const SEICHI_RECREATE_TIME_LABELS = { day: "昼の場面", night: "夜の場面" };
// 【v3】やさしい言葉と印（1 行きやすい／2 条件あり／3 むずかしい）
export const SEICHI_RECREATE_DIFFICULTY_LABELS = { 1: "行きやすい", 2: "条件あり", 3: "むずかしい" };
export const SEICHI_RECREATE_DIFFICULTY_MARKS = { 1: "●○○", 2: "●●○", 3: "●●●" };
// 【v3】出演記録の任意の sceneTitle（場面の短い名前。例：「ダイナーで歌う」）。40文字まで
export const SEICHI_SCENE_TITLE_MAX = 40;
export function validateRecreate(recreate) {
  if (typeof recreate !== "object" || Array.isArray(recreate)) return ["形が { timeOfDay, standHint, frameHint, difficulty } ではありません"];
  const errors = [];
  Object.keys(recreate).filter((key) => !SEICHI_RECREATE_KEYS.includes(key)).forEach((key) => errors.push(`知らない項目「${key}」があります`));
  if (![undefined, null, "day", "night"].includes(recreate.timeOfDay)) errors.push("timeOfDay は day ／ night ／ null にしてください");
  ["standHint", "frameHint"].forEach((key) => {
    const value = recreate[key];
    if (value !== undefined && value !== null && (typeof value !== "string" || value.trim() === "" || value.length > 120)) errors.push(`${key} は120文字までの文か null にしてください`);
  });
  if (![undefined, null, 1, 2, 3].includes(recreate.difficulty)) errors.push("difficulty は 1 ／ 2 ／ 3 ／ null にしてください");
  return errors;
}

// YouTube の動画の URL か（再生位置 t= を付けてよいのはこれだけ）
export function isYoutubeVideoUrl(url) {
  const host = hostOf(url);
  if (host === "youtu.be") return true;
  if (host === "youtube.com" || host === "m.youtube.com") {
    try {
      const parsed = new URL(url);
      return parsed.pathname === "/watch" ? Boolean(parsed.searchParams.get("v")) : /^\/(?:shorts|live)\/[\w-]+/.test(parsed.pathname);
    } catch {
      return false;
    }
  }
  return false;
}

// 小数点以下の桁数（座標の細かさの目安）
function decimalPlaces(value) {
  const text = String(value);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

// 2点の距離（メートル）。地球を球として計算（ハバーサインの式）。チェックイン・近い順・重複の確認に使う
export function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// 日本のだいたいの範囲（座標の打ち間違い〈緯度と経度の逆など〉を見つけるため）
const JAPAN_BOUNDS = { minLat: 20, maxLat: 46, minLng: 122, maxLng: 154 };

// http か https の URL か（情報源のリンクだけに使う。javascript: などは使わない）
export function isWebUrl(text) {
  if (typeof text !== "string") return false;
  try {
    const protocol = new URL(text).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

// 情報源の確認。戻り値：{ errors, warnings }
// 【2026-12-03 調査データの取り込み】施設の公式サイトに https が無い（http だけの）ものがあるため、情報源の URL は http も受け付け、
// 警告にする（リンクを開くだけで、アプリの中にそのページを読み込まないため）。javascript: などの URL はエラーのまま。
function sourcesProblems(sources, where, { required }) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(sources)) {
    errors.push(`${where}：sources は配列にしてください`);
    return { errors, warnings };
  }
  if (required && sources.length === 0) errors.push(`${where}：情報源（sources）が1つもありません`);
  sources.forEach((source, index) => {
    if (!source || typeof source !== "object") {
      errors.push(`${where}：sources[${index}] が { label, url } の形ではありません`);
      return;
    }
    if (typeof source.label !== "string" || source.label.trim() === "") errors.push(`${where}：sources[${index}] の label が空です`);
    if (!isWebUrl(source.url)) errors.push(`${where}：sources[${index}] の url が https の URL ではありません（${source.url}）`);
    else if (!isHttpsUrl(source.url)) warnings.push(`${where}：sources[${index}] の url が http です（${source.url}）。https で開けるなら https にしてください`);
  });
  return { errors, warnings };
}

function pushProblems(target, problems) {
  target.errors.push(...problems.errors);
  target.warnings.push(...problems.warnings);
}

// 【v437 海外】所在地の項目（国内：prefecture。海外：country・countryName・city・localName・placeLevel）。戻り値：{ errors, warnings }
// 国内（country が無い・"JP"）は今までどおり prefecture が必須（海外の項目は省略してよい。古いデータの形もそのまま通る）。
// 海外は prefecture が null、country・countryName・localName・placeLevel が必須（CONTRACTS D）
function placeFieldProblems(spot, where) {
  const errors = [];
  const warnings = [];
  const hasCountry = spot.country !== undefined && spot.country !== null;
  if (hasCountry && (typeof spot.country !== "string" || !COUNTRY_CODE_PATTERN.test(spot.country))) {
    errors.push(`${where}：country は ISO 3166-1 の英大文字2文字にしてください（例：FR。日本は "JP" または省略）`);
    return { errors, warnings };
  }
  if (spot.placeLevel !== undefined && spot.placeLevel !== null && !SEICHI_PLACE_LEVELS.includes(spot.placeLevel)) {
    errors.push(`${where}：placeLevel「${spot.placeLevel}」は決まった値（${SEICHI_PLACE_LEVELS.join("／")}）ではありません`);
  }
  const optionalText = (key) => {
    const value = spot[key];
    if (value !== undefined && value !== null && (typeof value !== "string" || value.trim() === "")) errors.push(`${where}：${key} は空でない文字か null にしてください`);
  };
  optionalText("localName");
  optionalText("countryName");
  if (!isOverseasSpot(spot)) {
    if (!PREFECTURES.includes(spot.prefecture)) errors.push(`${where}：prefecture「${spot.prefecture}」は都道府県の名前ではありません（例：東京都。海外の場所なら country・countryName を入れ、prefecture は null に）`);
    return { errors, warnings };
  }
  if (spot.prefecture !== null) errors.push(`${where}：海外の場所（country: ${spot.country}）は prefecture を null にしてください`);
  if (typeof spot.countryName !== "string" || spot.countryName.trim() === "") errors.push(`${where}：海外の場所には countryName（日本語の国名。例：フランス）が要ります`);
  if (typeof spot.localName !== "string" || spot.localName.trim() === "") errors.push(`${where}：海外の場所には localName（現地の正式名称。英語・現地語）が要ります`);
  if (!SEICHI_PLACE_LEVELS.includes(spot.placeLevel)) errors.push(`${where}：海外の場所には placeLevel（${SEICHI_PLACE_LEVELS.join("／")}）が要ります`);
  const known = countryOf(spot.country);
  if (!known) warnings.push(`${where}：country「${spot.country}」は画面の国の表（js/seichiOverseas.js の SEICHI_COUNTRIES）にありません。地図をその国の範囲へ動かせないので、表に足してください`);
  else if (typeof spot.countryName === "string" && spot.countryName.trim() && spot.countryName !== known.name) warnings.push(`${where}：countryName「${spot.countryName}」が表の名前「${known.name}」と違います（絞り込みの国の名前がそろうよう、どちらかに合わせてください）`);
  return { errors, warnings };
}

// ---- データ全体の検証 ----
// spots・appearances：データの配列。
// known：つなぎ先の id（songs.js・members.js・liveHistory.js）。省略した種類は確かめない。
// 戻り値：{ errors: [文], warnings: [文], stats }。errors が1つでもあれば、そのデータは使わない（公開しない）。
export function validateSeichiData(spots, appearances, known = {}) {
  const errors = [];
  const warnings = [];
  const songIds = known.songIds ? new Set(known.songIds) : null;
  const memberIds = known.memberIds ? new Set(known.memberIds) : null;
  const liveIds = known.liveIds ? new Set(known.liveIds) : null;

  if (!Array.isArray(spots)) return { errors: ["SEICHI_SPOTS が配列ではありません"], warnings, stats: null };
  if (!Array.isArray(appearances)) return { errors: ["SEICHI_APPEARANCES が配列ではありません"], warnings, stats: null };

  const spotById = new Map();
  const nameKeys = new Map();
  spots.forEach((spot, index) => {
    const where = `スポット[${index}]${spot?.spotId ? `（${spot.spotId}）` : ""}`;
    if (!spot || typeof spot !== "object") {
      errors.push(`${where}：オブジェクトではありません`);
      return;
    }
    // id
    if (typeof spot.spotId !== "string" || !SPOT_ID_PATTERN.test(spot.spotId)) errors.push(`${where}：spotId は英小文字・数字・ハイフンだけにしてください`);
    else if (spotById.has(spot.spotId)) errors.push(`${where}：spotId「${spot.spotId}」が重複しています`);
    else spotById.set(spot.spotId, spot);
    // 名前・場所
    // 【v437 海外】海外の場所（country が JP 以外）は、都道府県の代わりに国で見分ける（CONTRACTS D）
    const overseas = isOverseasSpot(spot);
    if (typeof spot.name !== "string" || spot.name.trim() === "") errors.push(`${where}：name（スポット名）が空です`);
    else {
      const key = `${spot.name.replace(/\s/g, "")}|${overseas ? `country:${spot.country}` : spot.prefecture ?? ""}`;
      if (nameKeys.has(key)) errors.push(`${where}：同じ名前・同じ${overseas ? "国" : "都道府県"}のスポットが「${nameKeys.get(key)}」にもあります（1つの場所は1件にして、登場を appearances に足してください）`);
      else nameKeys.set(key, spot.spotId);
    }
    pushProblems({ errors, warnings }, placeFieldProblems(spot, where));
    if (spot.city !== null && spot.city !== undefined && typeof spot.city !== "string") errors.push(`${where}：city は文字か null にしてください`);
    if (spot.address !== null && spot.address !== undefined && typeof spot.address !== "string") errors.push(`${where}：address は文字か null にしてください`);
    // 決まった値
    if (!SEICHI_PRECISIONS.includes(spot.precision)) errors.push(`${where}：precision「${spot.precision}」は決まった値（${SEICHI_PRECISIONS.join("／")}）ではありません`);
    if (!SEICHI_CATEGORIES.includes(spot.category)) errors.push(`${where}：category「${spot.category}」は決まった値ではありません`);
    if (!SEICHI_STATUSES.includes(spot.status)) errors.push(`${where}：status「${spot.status}」は決まった値（${SEICHI_STATUSES.join("／")}）ではありません`);
    if (!SEICHI_VISITS.includes(spot.visit)) errors.push(`${where}：visit「${spot.visit}」は決まった値（${SEICHI_VISITS.join("／")}）ではありません`);
    if (!SEICHI_CLOSED_STATES.includes(spot.closed ?? null)) errors.push(`${where}：closed は null・"closed"・"moved" のどれかにしてください`);
    // 何を確かめたか（画面に出す場所には必須。推定は fan-estimate、確認済みは fan-estimate 以外）
    if (SEICHI_PUBLIC_STATUSES.includes(spot.status)) {
      if (!SEICHI_CONFIRM_SCOPES.includes(spot.confirmScope)) errors.push(`${where}：confirmScope（何を確かめたか）「${spot.confirmScope}」は決まった値（${SEICHI_CONFIRM_SCOPES.join("／")}）ではありません`);
      else if ((spot.status === "fan-probable") !== (spot.confirmScope === "fan-estimate")) errors.push(`${where}：ファン調査の推定（B）の confirmScope は fan-estimate、確認済み（A）は fan-estimate 以外にしてください`);
    }
    if (spot.secondaryScopes !== undefined && (!Array.isArray(spot.secondaryScopes) || spot.secondaryScopes.some((scope) => !SEICHI_CONFIRM_SCOPES.includes(scope)))) {
      errors.push(`${where}：secondaryScopes は confirmScope と同じ決まった値の配列にしてください`);
    }
    if (!Array.isArray(spot.groups) || spot.groups.length === 0 || spot.groups.some((group) => !SEICHI_GROUPS.includes(group))) {
      errors.push(`${where}：groups は ${SEICHI_GROUPS.join("／")} の配列にしてください`);
    } else if (!spot.groups.includes("equal-love")) {
      errors.push(`${where}：＝LOVE と関係のない場所（≠ME・≒JOY だけ）は載せません（groups に equal-love がありません）`);
    }
    // 座標：unknown 以外は数字が必須。範囲と細かさを確かめる
    const hasCoords = typeof spot.lat === "number" && typeof spot.lng === "number" && Number.isFinite(spot.lat) && Number.isFinite(spot.lng);
    // 【v437 海外】広い範囲の情報（島・都市・国・地域まで）は、中心に点を作らない：lat・lng は null、precision は unknown
    if (SEICHI_WIDE_PLACE_LEVELS.includes(spot.placeLevel) && ((spot.lat !== null && spot.lat !== undefined) || (spot.lng !== null && spot.lng !== undefined))) {
      errors.push(`${where}：placeLevel が ${spot.placeLevel}（広い範囲しか分からない）のときは、lat・lng を null にしてください（中心に点を作らない）`);
    } else if (SEICHI_WIDE_PLACE_LEVELS.includes(spot.placeLevel) && spot.precision !== "unknown") {
      errors.push(`${where}：placeLevel が ${spot.placeLevel}（広い範囲しか分からない）のときは、precision を unknown にしてください（地図にピンを出さない）`);
    } else if (spot.precision !== "unknown") {
      if (!hasCoords) errors.push(`${where}：lat・lng が数字ではありません（位置が分からないときは precision を unknown に）`);
      else if (overseas && (Math.abs(spot.lat) > 90 || Math.abs(spot.lng) > 180)) {
        errors.push(`${where}：座標（${spot.lat}, ${spot.lng}）が緯度・経度の範囲の外です`);
      } else if (overseas && isPointInCountry(spot.country, spot.lat, spot.lng) === false) {
        errors.push(`${where}：座標（${spot.lat}, ${spot.lng}）が ${spot.countryName ?? spot.country} の範囲の外です（緯度と経度が逆になっていないか確かめてください）`);
      } else if (!overseas && (spot.lat < JAPAN_BOUNDS.minLat || spot.lat > JAPAN_BOUNDS.maxLat || spot.lng < JAPAN_BOUNDS.minLng || spot.lng > JAPAN_BOUNDS.maxLng)) {
        errors.push(`${where}：座標（${spot.lat}, ${spot.lng}）が日本の範囲の外です（緯度と経度が逆になっていないか確かめてください。海外の場所なら country・countryName を入れてください）`);
      } else if (spot.precision !== "exact" && (decimalPlaces(spot.lat) > 5 || decimalPlaces(spot.lng) > 5)) {
        warnings.push(`${where}：precision が ${spot.precision} なのに座標が細かすぎます（小数6桁以上）。推測で精密な座標を作っていないか確かめてください`);
      }
    } else if (spot.lat !== null && spot.lat !== undefined) {
      warnings.push(`${where}：precision が unknown なので座標は使いません（lat・lng は null にしてください）`);
    }
    // 根拠
    const isPublic = SEICHI_PUBLIC_STATUSES.includes(spot.status);
    if (isPublic && (typeof spot.evidence !== "string" || spot.evidence.trim() === "")) errors.push(`${where}：確認済み・ファン調査の推定には evidence（根拠）が要ります`);
    pushProblems({ errors, warnings }, sourcesProblems(spot.sources, where, { required: isPublic }));
    if (spot.status === "confirmed" && Array.isArray(spot.sources) && spot.sources.length > 0 && spot.sources.every((source) => isFanSiteUrl(source?.url))) {
      errors.push(`${where}：確認済みの根拠が他サイト（まとめサイト）だけです。公式・本人の投稿・施設の公式などで確かめてください`);
    }
    if (spot.status === "fan-probable") {
      if (spot.visit === "no-visit") errors.push(`${where}：ファン調査の推定（B）は、訪問が安全な一般公開の場所だけにしてください（visit が no-visit）`);
      if (!Array.isArray(spot.cautions) || spot.cautions.length === 0) warnings.push(`${where}：ファン調査の推定（B）には注意書き（cautions）を添えてください`);
    }
    if (spot.visit === "no-visit" && (spot.precision === "exact" || (spot.address && /\d/.test(spot.address)))) {
      errors.push(`${where}：訪問をおすすめしない場所は、所在地を細かく出さないでください（precision exact・番地入りの address は不可）`);
    }
    if (!Array.isArray(spot.cautions)) errors.push(`${where}：cautions は配列にしてください（無ければ []）`);
    if (!isValidDateText(spot.lastChecked)) errors.push(`${where}：lastChecked は YYYY-MM-DD の日付にしてください`);
    const reviewText = `${spot.name ?? ""} ${spot.address ?? ""} ${spot.evidence ?? ""}`;
    const reviewWord = SEICHI_REVIEW_WORDS.find((word) => reviewText.includes(word));
    if (reviewWord) warnings.push(`${where}：「${reviewWord}」という言葉があります。自宅・学校・住宅街など、掲載してはいけない場所でないか人の目で確かめてください`);
  });

  // 近すぎる2つのスポット（同じ場所を2件にしていないか）
  const located = spots.filter((spot) => spot && spot.precision !== "unknown" && typeof spot.lat === "number" && typeof spot.lng === "number");
  for (let i = 0; i < located.length; i += 1) {
    for (let j = i + 1; j < located.length; j += 1) {
      const meters = distanceMeters(located[i], located[j]);
      if (meters < 30) warnings.push(`スポット「${located[i].spotId}」と「${located[j].spotId}」が ${Math.round(meters)}m しか離れていません（同じ場所なら1件にまとめてください）`);
    }
  }

  // 登場
  const appearanceIds = new Set();
  const appearanceCountBySpot = new Map();
  appearances.forEach((item, index) => {
    const where = `登場[${index}]${item?.appearanceId ? `（${item.appearanceId}）` : ""}`;
    if (!item || typeof item !== "object") {
      errors.push(`${where}：オブジェクトではありません`);
      return;
    }
    if (typeof item.appearanceId !== "string" || !APPEARANCE_ID_PATTERN.test(item.appearanceId)) errors.push(`${where}：appearanceId は英小文字・数字・ハイフンだけにしてください`);
    else if (appearanceIds.has(item.appearanceId)) errors.push(`${where}：appearanceId「${item.appearanceId}」が重複しています`);
    else appearanceIds.add(item.appearanceId);
    const spot = spotById.get(item.spotId);
    if (!spot) errors.push(`${where}：spotId「${item.spotId}」のスポットがありません`);
    else appearanceCountBySpot.set(item.spotId, (appearanceCountBySpot.get(item.spotId) ?? 0) + 1);
    if (!SEICHI_KINDS.includes(item.kind)) errors.push(`${where}：kind「${item.kind}」は決まった値（${SEICHI_KINDS.join("／")}）ではありません`);
    if (typeof item.title !== "string" || item.title.trim() === "") errors.push(`${where}：title が空です`);
    if (item.date !== null && item.date !== undefined && !isValidDateText(item.date)) errors.push(`${where}：date は YYYY-MM-DD か null にしてください`);
    if (!Array.isArray(item.songIds)) errors.push(`${where}：songIds は配列にしてください（無ければ []）`);
    else if (songIds) item.songIds.filter((id) => !songIds.has(id)).forEach((id) => errors.push(`${where}：songIds の「${id}」は songs.js にありません`));
    if (!Array.isArray(item.memberIds)) errors.push(`${where}：memberIds は配列にしてください（無ければ []）`);
    else if (memberIds) item.memberIds.filter((id) => !memberIds.has(id)).forEach((id) => errors.push(`${where}：memberIds の「${id}」は members.js にありません`));
    if (item.liveId !== null && item.liveId !== undefined && liveIds && !liveIds.has(item.liveId)) errors.push(`${where}：liveId「${item.liveId}」は liveHistory.js にありません`);
    if (item.url !== null && item.url !== undefined && !isHttpsUrl(item.url)) errors.push(`${where}：url が https の URL ではありません`);
    if (item.timeSeconds !== null && item.timeSeconds !== undefined) {
      if (!Number.isInteger(item.timeSeconds) || item.timeSeconds < 0) errors.push(`${where}：timeSeconds は 0 以上の整数（秒）か null にしてください`);
      else if (!isYoutubeVideoUrl(item.url)) errors.push(`${where}：timeSeconds を付けられるのは YouTube の動画の url だけです`);
    }
    // 【2026-12-03 UX v2 第3段階】任意の recreate（場面を再現するヒント）。確かめたことだけを書く（推測で入れない）
    if (item.recreate !== null && item.recreate !== undefined) errors.push(...validateRecreate(item.recreate).map((message) => `${where}：recreate の ${message}`));
    // 【v3】任意の sceneTitle（場面の短い名前）
    if (item.sceneTitle !== null && item.sceneTitle !== undefined && (typeof item.sceneTitle !== "string" || item.sceneTitle.trim() === "" || item.sceneTitle.length > SEICHI_SCENE_TITLE_MAX)) errors.push(`${where}：sceneTitle は${SEICHI_SCENE_TITLE_MAX}文字までの文か null にしてください`);
    if (!SEICHI_STATUSES.includes(item.status)) errors.push(`${where}：status「${item.status}」は決まった値ではありません`);
    const isPublic = SEICHI_PUBLIC_STATUSES.includes(item.status);
    if (isPublic && (typeof item.evidence !== "string" || item.evidence.trim() === "")) errors.push(`${where}：確認済み・ファン調査の推定には evidence（根拠）が要ります`);
    pushProblems({ errors, warnings }, sourcesProblems(item.sources, where, { required: isPublic }));
    if (item.status === "confirmed" && spot && spot.status === "unverified") warnings.push(`${where}：登場は確認済みなのに、スポットが未確認（unverified）です`);
    // SNS の投稿：kind が sns なら post が要る（本文・写真は持たない）。
    // 【2026-12-03 調査データの取り込み】番組・コラボなどの登場でも、根拠が本人の投稿のときは post を付けてよい（同じ決まりで確かめる）。
    // 投稿を開けなかった（ログインが要る・消えた）ときは accessible: false。そのときだけ url: null（URL が見つからない）を認める
    const post = item.post;
    if (item.kind === "sns" && (!post || typeof post !== "object")) {
      errors.push(`${where}：SNS の登場には post（url・author・postedAt・platform・accessible）が要ります`);
    } else if (post !== undefined && post !== null) {
      if (typeof post !== "object") errors.push(`${where}：post は { url, author, postedAt, platform, accessible } の形にしてください`);
      else {
        if (post.url === null && post.accessible === false) {
          // 開けなかった投稿で URL も分からない：リンクを出さない（画面では「今は見られない」と出す）
        } else if (!isHttpsUrl(post.url)) errors.push(`${where}：post.url が https の URL ではありません（開けなかった投稿で URL が分からないときだけ、accessible: false と url: null にできます）`);
        if (typeof post.author !== "string" || post.author.trim() === "") errors.push(`${where}：post.author（投稿者）が空です`);
        if (post.postedAt !== null && post.postedAt !== undefined && !isValidDateText(post.postedAt)) errors.push(`${where}：post.postedAt は YYYY-MM-DD か null にしてください`);
        if (!SEICHI_POST_PLATFORMS.includes(post.platform)) errors.push(`${where}：post.platform は ${SEICHI_POST_PLATFORMS.join("／")} のどれかにしてください`);
        if (typeof post.accessible !== "boolean") errors.push(`${where}：post.accessible は true か false にしてください`);
        if ("text" in post || "body" in post || "image" in post || "images" in post) errors.push(`${where}：投稿の本文・画像は写さないでください（post に text・image などを入れない）`);
      }
    }
  });
  spots.forEach((spot) => {
    if (spot?.spotId && SEICHI_PUBLIC_STATUSES.includes(spot.status) && !appearanceCountBySpot.has(spot.spotId)) {
      warnings.push(`スポット「${spot.spotId}」につながる登場（appearances）が1件もありません`);
    }
  });

  return { errors, warnings, stats: buildSeichiStats(spots, appearances) };
}

// 件数のまとめ（検証ツールの出力・最終報告に使う）
export function buildSeichiStats(spots, appearances) {
  const count = (list, key) => list.reduce((map, item) => map.set(key(item), (map.get(key(item)) ?? 0) + 1), new Map());
  const toObject = (map) => Object.fromEntries([...map.entries()].sort((a, b) => b[1] - a[1]));
  const safeSpots = spots.filter((spot) => spot && typeof spot === "object");
  const safeAppearances = appearances.filter((item) => item && typeof item === "object");
  return {
    spots: safeSpots.length,
    appearances: safeAppearances.length,
    spotsByStatus: toObject(count(safeSpots, (spot) => spot.status)),
    spotsByCategory: toObject(count(safeSpots, (spot) => spot.category)),
    // 【v437 海外】海外の場所は地域「海外」、都道府県の代わりに国で数える。国内と海外を分けた数も出す
    spotsByRegion: toObject(count(safeSpots, (spot) => (isOverseasSpot(spot) ? "海外" : regionOfPrefecture(spot.prefecture) ?? "不明"))),
    spotsByPrefecture: toObject(count(safeSpots.filter((spot) => !isOverseasSpot(spot)), (spot) => spot.prefecture)),
    spotsByScope: { domestic: safeSpots.filter((spot) => !isOverseasSpot(spot)).length, overseas: safeSpots.filter((spot) => isOverseasSpot(spot)).length },
    spotsByCountry: toObject(count(safeSpots.filter((spot) => isOverseasSpot(spot)), (spot) => spot.country)),
    appearancesByKind: toObject(count(safeAppearances, (item) => item.kind)),
    appearancesByStatus: toObject(count(safeAppearances, (item) => item.status)),
  };
}
