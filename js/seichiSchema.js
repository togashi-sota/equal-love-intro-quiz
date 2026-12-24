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
  "photobook-location",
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
  // 【v442】写真集・雑誌のグラビアの撮影地（本人の決定 2026-12-07：MV の撮影地とはデータで分けて持つ。利用者向けの区分「MV撮影地」ではまとめて絞り込める）
  "photobook-location": "写真集撮影地",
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
// 【v445 seichi】訪問の条件（省略可）。visit が ok でも、予約した人しか入れない場所（完全予約制の観光農園・体験施設など）は
//   「一般に訪問できます」と出すと誤解されるので、訪問の行の言い方を変える。visit の 3 つの値（絞り込み・質問AI の表）は変えない。
//   reservation … 施設の公式の案内で、予約なしでは入れない（完全予約制・予約のツアーだけ）と確かめた場所
export const SEICHI_VISIT_CONDITIONS = ["reservation"];
export const SEICHI_VISIT_CONDITION_LABELS = {
  reservation: "予約した人だけ入れます（予約なしでは入れません）",
};
// 画面の「訪問：」の行に出す言葉（条件があればそちらを優先）
export function seichiVisitLabel(spot) {
  if (spot?.visit === "ok" && SEICHI_VISIT_CONDITION_LABELS[spot?.visitCondition]) return SEICHI_VISIT_CONDITION_LABELS[spot.visitCondition];
  return SEICHI_VISIT_LABELS[spot?.visit] ?? "";
}

// 閉店・移転など（null は営業中・現存）
export const SEICHI_CLOSED_STATES = [null, "closed", "moved"];
export const SEICHI_CLOSED_LABELS = { closed: "閉店・閉館しています", moved: "移転しています" };

// 登場の種類（作品・投稿の種類）
// 【v441】photobook（写真集・グラビアの撮影地）を足した（本人の追加指示 2026-12-07b：写真集の撮影地もファン調査の推定で載せる）。
//   雑誌（magazine）は取材・訪問の記事（v437 の決まり）なので、写真集の撮影地は別の種類にした。区分は MV撮影地（mv）に入れる
//   bonus-video（CD の特典映像：社員旅行など）も足した。区分は番組・YouTubeロケ地（media）
export const SEICHI_KINDS = ["mv", "youtube", "tv", "drama", "radio", "sns", "live", "event", "magazine", "ad", "collab", "exhibition", "photobook", "bonus-video"];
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
  // 【v442 seichi-features・seichi-research から】雑誌のグラビアの撮影地も入っているので「写真集・グラビア」
  photobook: "写真集・グラビア",
  "bonus-video": "CD の特典映像",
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
// 【v438 CONTRACTS E1】excludeEvidence：この根拠の種類の登場は、その区分に入れない（撮影協力の欄に名前があるだけ・取材記事で訪れただけの場所を「MV撮影地」と断定しない）
  { id: "mv", label: "MV・写真集の撮影地", kinds: ["mv", "ad", "drama", "photobook"], categories: [], excludeEvidence: ["credit-only", "interview"] },
  { id: "media", label: "番組・YouTubeロケ地", kinds: ["tv", "youtube", "radio", "bonus-video"], categories: [] },
  { id: "sns", label: "本人SNS・訪問地", kinds: ["sns", "magazine"], categories: [] },
  { id: "food", label: "飲食店・観光地", kinds: [], categories: ["restaurant", "cafe", "shop", "sightseeing", "onsen"] },
  { id: "live", label: "ライブ・イベント", kinds: ["live", "event"], categories: [] },
  { id: "collab", label: "コラボ・展示", kinds: ["collab", "exhibition"], categories: [] },
];

// 登場が区分に入るか（種類が合い、除く根拠の種類でない）。js/seichiModel.js の区分の計算から使う
export function appearanceInSection(section, item) {
  if (!section || !item || !section.kinds.includes(item.kind)) return false;
  return !(section.excludeEvidence ?? []).includes(item.evidenceKind);
}

// ---- 【v438 CONTRACTS E1〜E3】根拠の種類・日付の精度・施設の今の状態（すべて省略可。無ければ今までどおり） ----

// E1. 登場の根拠の種類（evidenceKind）。1件に1つ＝いちばん直接の根拠
//   on-screen          … 公式の映像・写真で、その場所だと確かめた（看板・字幕・ほかに無い建物など）
//   official-statement … 公式の発表・説明欄・公式の撮影実績の一覧・施設や自治体の公式に場所の名前がある
//   credit-only        … MV などの「撮影協力」の欄に名前があるだけ（そこで撮影したかは断定しない）
//   interview          … 取材記事・インタビューで訪れたと分かった（撮影地ではない）
//   member-post        … メンバー本人の公式 SNS・ブログ
//   fan-research       … ファンの調査（推定）
export const SEICHI_EVIDENCE_KINDS = ["on-screen", "official-statement", "credit-only", "interview", "member-post", "fan-research"];
// 画面の札（短く）
export const SEICHI_EVIDENCE_KIND_LABELS = {
  "on-screen": "公式の映像で確認",
  "official-statement": "公式の発表",
  "credit-only": "撮影協力に名前あり（撮影場所かは未確認）",
  interview: "取材記事で訪問",
  "member-post": "本人の SNS・ブログ",
  "fan-research": "ファンの調査（推定）",
};
// 札の色の目安（画面の担当が使う。強い根拠＝ok、注意して読むもの＝caution）
export const SEICHI_EVIDENCE_KIND_TONES = {
  "on-screen": "ok",
  "official-statement": "ok",
  "credit-only": "caution",
  interview: "caution",
  "member-post": "ok",
  "fan-research": "caution",
};
// 「MV撮影地」と断定してはいけない根拠の種類
export const SEICHI_NOT_FILMING_EVIDENCE = ["credit-only", "interview"];

// 登場の根拠の札。{ kind, label, tone } か、evidenceKind が無い（古いデータ）なら null
export function appearanceEvidenceLabel(appearance) {
  const kind = appearance?.evidenceKind;
  if (!SEICHI_EVIDENCE_KINDS.includes(kind)) return null;
  return { kind, label: SEICHI_EVIDENCE_KIND_LABELS[kind], tone: SEICHI_EVIDENCE_KIND_TONES[kind] };
}

// その登場を「撮影地」と言ってよいか（MV・番組などの種類で、撮影協力だけ・取材の訪問だけでない）
export function isFilmingAppearance(appearance) {
  if (!appearance || !["mv", "ad", "drama", "youtube", "tv", "photobook", "bonus-video"].includes(appearance.kind)) return false;
  return !SEICHI_NOT_FILMING_EVIDENCE.includes(appearance.evidenceKind);
}

// E2. 日付の精度（datePrecision）：day（既定。YYYY-MM-DD）／month（YYYY-MM）／year（YYYY）。推定の日付は dateEstimated: true
export const SEICHI_DATE_PRECISIONS = ["day", "month", "year"];
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;
const YEAR_PATTERN = /^\d{4}$/;

// 精度に合った日付の文字か（precision を省略すると day）
export function isValidSeichiDate(text, precision = "day") {
  if (precision === "day" || precision === undefined || precision === null) return isValidDateText(text);
  if (precision === "month") {
    const match = typeof text === "string" ? MONTH_PATTERN.exec(text) : null;
    return Boolean(match) && Number(match[2]) >= 1 && Number(match[2]) <= 12;
  }
  if (precision === "year") return typeof text === "string" && YEAR_PATTERN.test(text);
  return false;
}

// 日付の表示：「2018年7月5日」「2018年7月」「2018年」。推定なら「2018年7月ごろ（推定）」。
// 引数は登場のオブジェクト（{ date, datePrecision, dateEstimated }）か、日付の文字。
// options.today（YYYY-MM-DD）を渡すと、それより後の日付に「（予定）」を付ける（まだ開催前の公演を開催済みのように見せない）。
// 形が合わない日付は ""（画面に「NaN」を出さない）
export function formatSeichiDate(itemOrDate, options = {}) {
  const item = typeof itemOrDate === "string" ? { date: itemOrDate } : itemOrDate ?? {};
  const date = item.date;
  if (!date || typeof date !== "string") return "";
  const precision = item.datePrecision ?? (MONTH_PATTERN.test(date) ? "month" : YEAR_PATTERN.test(date) ? "year" : "day");
  if (!isValidSeichiDate(date, precision)) return "";
  const [y, m, d] = date.split("-").map(Number);
  let text = precision === "year" ? `${y}年` : precision === "month" ? `${y}年${m}月` : `${y}年${m}月${d}日`;
  if (item.dateEstimated === true) text += "ごろ（推定）";
  if (typeof options.today === "string" && isValidDateText(options.today) && precision === "day" && date > options.today) text += "（予定）";
  return text;
}

// まだ開催前（today より後の日付）の登場か
export function isUpcomingAppearance(appearance, today) {
  const date = appearance?.date;
  if (typeof date !== "string" || typeof today !== "string") return false;
  return date.slice(0, today.length) > today.slice(0, date.length);
}

// E3. 施設の今の状態（facilityState）。＝LOVE がいたときと比べて、今どうなっているか
//   open（変わらず営業中）／renamed（名前が変わった）／closed（閉館・閉店）／temporarily-closed（改修などで休館中。v438 で足した値）／
//   rebuilt（建て替え済み）／demolished（取り壊し）／moved（移転）
export const SEICHI_FACILITY_STATUSES = ["open", "renamed", "closed", "temporarily-closed", "rebuilt", "demolished", "moved"];
export const SEICHI_FACILITY_STATUS_LABELS = {
  open: "営業中",
  renamed: "名前が変わりました",
  closed: "閉館",
  "temporarily-closed": "休館中",
  rebuilt: "建て替え済み",
  demolished: "取り壊し済み",
  moved: "移転",
};
const FACILITY_STATE_KEYS = ["status", "currentName", "since", "reopen", "sameViewPossible", "note", "sources"];
const PARTIAL_DATE_PATTERN = /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/;
const precisionOfPartial = (text) => (YEAR_PATTERN.test(text) ? "year" : MONTH_PATTERN.test(text) ? "month" : "day");

// 「2025年4月1日から」のような日付の文字（YYYY・YYYY-MM・YYYY-MM-DD）
function partialDateText(text) {
  return formatSeichiDate({ date: text, datePrecision: precisionOfPartial(text) });
}

// 施設の今の状態の札（短い言葉の配列）。例：["閉館（2023年7月2日）", "今は同じ構図で撮れません"]・["今の名前：Kanadevia Hall"]。
// open で注意が無いとき・facilityState が無いときは []
export function facilityStateLabels(spot) {
  const state = spot?.facilityState;
  if (!state || typeof state !== "object" || !SEICHI_FACILITY_STATUSES.includes(state.status)) return [];
  const labels = [];
  const since = typeof state.since === "string" && PARTIAL_DATE_PATTERN.test(state.since) ? partialDateText(state.since) : "";
  if (state.status === "renamed") labels.push(state.currentName ? `今の名前：${state.currentName}` : "名前が変わりました");
  else if (state.status === "temporarily-closed") {
    const reopen = typeof state.reopen === "string" && PARTIAL_DATE_PATTERN.test(state.reopen) ? partialDateText(state.reopen) : "";
    labels.push(`休館中${since ? `（${since}から` : ""}${since && reopen ? `・再開は${reopen}の予定）` : since ? "）" : reopen ? `（再開は${reopen}の予定）` : ""}`);
  } else if (state.status !== "open") labels.push(`${SEICHI_FACILITY_STATUS_LABELS[state.status]}${since ? `（${since}）` : ""}`);
  if (state.status !== "renamed" && state.currentName) labels.push(`今の名前：${state.currentName}`);
  if (state.sameViewPossible === false) labels.push("今は同じ構図で撮れません");
  return labels;
}

// 一覧のカードに出す1つの札（いちばん大事なもの）。無ければ ""
export function facilityStateLabel(spot) {
  return facilityStateLabels(spot)[0] ?? "";
}

// facilityState の形の確認（validateSeichiData から使う）。戻り値：{ errors, warnings }
function facilityStateProblems(spot, where) {
  const errors = [];
  const warnings = [];
  const state = spot.facilityState;
  if (state === undefined || state === null) return { errors, warnings };
  if (typeof state !== "object" || Array.isArray(state)) return { errors: [`${where}：facilityState は { status, currentName, since, sameViewPossible, note, sources } の形にしてください`], warnings };
  Object.keys(state).filter((key) => !FACILITY_STATE_KEYS.includes(key)).forEach((key) => errors.push(`${where}：facilityState に知らない項目「${key}」があります`));
  if (!SEICHI_FACILITY_STATUSES.includes(state.status)) errors.push(`${where}：facilityState.status「${state.status}」は決まった値（${SEICHI_FACILITY_STATUSES.join("／")}）ではありません`);
  ["since", "reopen"].forEach((key) => {
    const value = state[key];
    if (value !== undefined && value !== null && (typeof value !== "string" || !PARTIAL_DATE_PATTERN.test(value) || !isValidSeichiDate(value, precisionOfPartial(value)))) errors.push(`${where}：facilityState.${key} は YYYY・YYYY-MM・YYYY-MM-DD のどれかにしてください`);
  });
  ["currentName", "note"].forEach((key) => {
    const value = state[key];
    if (value !== undefined && value !== null && (typeof value !== "string" || value.trim() === "")) errors.push(`${where}：facilityState.${key} は空でない文字か null にしてください`);
  });
  if (state.status === "renamed" && !(typeof state.currentName === "string" && state.currentName.trim())) errors.push(`${where}：名前が変わった（renamed）ときは facilityState.currentName（今の名前）が要ります`);
  if (state.sameViewPossible !== undefined && state.sameViewPossible !== null && typeof state.sameViewPossible !== "boolean") errors.push(`${where}：facilityState.sameViewPossible は true・false か省略にしてください`);
  // 最新の公式情報で確かめた出典（open 以外は必須）
  if (state.status !== "open" || state.sources !== undefined) {
    const problems = sourcesProblems(state.sources ?? [], `${where} の facilityState`, { required: state.status !== "open" });
    errors.push(...problems.errors);
    warnings.push(...problems.warnings);
  }
  // 古い項目 closed（閉店・閉館／移転）と食い違わないか
  if (["closed", "demolished"].includes(state.status) && spot.closed !== "closed") warnings.push(`${where}：facilityState が ${state.status} なのに closed が "closed" ではありません`);
  if (state.status === "moved" && spot.closed !== "moved") warnings.push(`${where}：facilityState が moved なのに closed が "moved" ではありません`);
  if (["open", "renamed", "temporarily-closed"].includes(state.status) && spot.closed) warnings.push(`${where}：facilityState が ${state.status} なのに closed が「${spot.closed}」です`);
  return { errors, warnings };
}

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

// 【v441】情報源の種類（任意。sources[].kind）。古いデータには無い（無ければ今までどおり label と url だけ）。
//   公式か・施設か・報道か・ファンの調査か を、詳細の「根拠」で区別するため（本人の追加指示 2026-12-07b：ファン調査の推定も載せる）
//   ファンの調査（fan-…・matome）だけを根拠に「確認済み」にしない（validateSeichiData で確かめる）
export const SEICHI_SOURCE_KINDS = ["official", "member", "facility", "organizer", "company", "municipality", "tourism", "tv", "magazine", "press", "fan-x", "fan-instagram", "fan-youtube", "fan-tiktok", "fan-blog", "fan-note", "fan-site", "matome", "map", "other"];
export const SEICHI_SOURCE_KIND_LABELS = {
  official: "公式",
  member: "本人の発信",
  facility: "施設の公式",
  organizer: "主催者",
  company: "企業の公式",
  municipality: "自治体",
  tourism: "観光協会",
  tv: "番組の公式",
  magazine: "雑誌・出版社",
  press: "報道",
  "fan-x": "ファンの X",
  "fan-instagram": "ファンの Instagram",
  "fan-youtube": "ファンの YouTube",
  "fan-tiktok": "ファンの TikTok",
  "fan-blog": "ファンのブログ",
  "fan-note": "ファンの note",
  "fan-site": "ファンのサイト",
  matome: "まとめ記事",
  map: "地図・位置",
  other: "その他",
};
export const isFanSourceKind = (kind) => kind === "matome" || (typeof kind === "string" && kind.startsWith("fan-"));

// 掲載してはいけない場所に近い言葉（見つかったら人の目で確かめるよう警告する。自動で落とすことはしない）
export const SEICHI_REVIEW_WORDS = ["自宅", "実家", "宿泊先", "住居", "住宅街", "マンション", "学校", "社宅", "寮"];

// ---- 形の確認に使う小さな関数 ----

export const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const APPEARANCE_ID_PATTERN = /^[a-z0-9]+(?:-{1,2}[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// 【v461 seichi10】アプリのデータに入った日（addedOn・YYYY-MM-DD）と、初めて公開された版（addedIn・vNNN）。
//   どちらも省略できる（日付の分からない古い記録に日付を作らない）。書くときは組で書く。
//   値の出どころ：git の本線の履歴（tools/seichi/added-dates-from-git.mjs）か、その回に足した人。公式の発表の日・訪問の日ではない
export const SEICHI_ADDED_IN_PATTERN = /^v\d+$/;
function addedProblems(item, where) {
  const errors = [];
  const hasOn = item.addedOn !== undefined && item.addedOn !== null;
  const hasIn = item.addedIn !== undefined && item.addedIn !== null;
  if (hasOn && !isValidDateText(item.addedOn)) errors.push(`${where}：addedOn は YYYY-MM-DD の日付にしてください`);
  if (hasIn && !(typeof item.addedIn === "string" && SEICHI_ADDED_IN_PATTERN.test(item.addedIn))) errors.push(`${where}：addedIn は v460 のような版の名前にしてください`);
  if (hasOn !== hasIn) errors.push(`${where}：addedOn と addedIn は組で書いてください（片方だけにしない）`);
  return errors;
}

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
    if (source.kind !== undefined && !SEICHI_SOURCE_KINDS.includes(source.kind)) errors.push(`${where}：sources[${index}] の kind「${source.kind}」は決まった値（${SEICHI_SOURCE_KINDS.join("／")}）ではありません`);
  });
  return { errors, warnings };
}

// 【v441】情報源が1つ以上あり、全部に kind が付いていて、全部ファンの調査か（kind の無い古い情報源が1つでもあれば false）
function fanOnlySources(sources) {
  return Array.isArray(sources) && sources.length > 0 && sources.every((source) => isFanSourceKind(source?.kind));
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
// 【v440 SNS】投稿（post・posts の1件）の形の問題（文の配列。空なら問題なし）
function postProblems(post, where) {
  const problems = [];
  if (!post || typeof post !== "object") return [`${where}：post は { url, author, postedAt, platform, accessible } の形にしてください`];
  if (post.url === null && post.accessible === false) {
    // 開けなかった投稿で URL も分からない：リンクを出さない（画面では「今は見られない」と出す）
  } else if (!isHttpsUrl(post.url)) problems.push(`${where}：post.url が https の URL ではありません（開けなかった投稿で URL が分からないときだけ、accessible: false と url: null にできます）`);
  if (typeof post.author !== "string" || post.author.trim() === "") problems.push(`${where}：post.author（投稿者）が空です`);
  if (post.postedAt !== null && post.postedAt !== undefined && !isValidDateText(post.postedAt)) problems.push(`${where}：post.postedAt は YYYY-MM-DD か null にしてください`);
  if (!SEICHI_POST_PLATFORMS.includes(post.platform)) problems.push(`${where}：post.platform は ${SEICHI_POST_PLATFORMS.join("／")} のどれかにしてください`);
  if (typeof post.accessible !== "boolean") problems.push(`${where}：post.accessible は true か false にしてください`);
  if ("text" in post || "body" in post || "image" in post || "images" in post) problems.push(`${where}：投稿の本文・画像は写さないでください（post に text・image などを入れない）`);
  return problems;
}

// 【v440 SNS】登場の投稿をすべて（post ＋ posts。古い形〈post だけ〉も読める）。壊れた値は外す
export function postsOfAppearance(item) {
  const list = [item?.post, ...(Array.isArray(item?.posts) ? item.posts : [])];
  return list.filter((post) => post && typeof post === "object" && SEICHI_POST_PLATFORMS.includes(post.platform));
}

// 【v440 SNS】「SNS から探す」の中の投稿の場所の絞り込み（Instagram・X を別々に）
// 【v442 tiktok-sns】TikTok を足した（本人の依頼「既存の SNS 絞り込みに［すべて］［Instagram］［X］［TikTok］」）。
//   公式・本人・施設の公開の投稿へのリンク（post・posts の platform: "tiktok"）がある場所だけが入る。埋め込み・動画やサムネイルの保存はしない
export const SEICHI_SNS_PLATFORM_FILTERS = ["all", "instagram", "x", "tiktok"];
export const SEICHI_SNS_PLATFORM_FILTER_LABELS = { all: "すべての SNS", instagram: "Instagram", x: "X", tiktok: "TikTok" };

// 【v442】宿泊施設の扱い（本人の決定 2026-12-07「宿泊先は聖地に載せない。公式に公開された撮影施設とは区別する」）
//   宿泊先（メンバーが泊まった場所・番組や写真集で泊まった宿）は載せない。利用者の端末の記録（行った・行きたい・写真）は消さない（データに無い場所は画面に出ないだけ）。
//   名前が宿泊施設に見える場所を載せるときは、lodgingUse で「何として載せるか」を書く：
//     filming-facility … 公式（観光協会・施設・＝LOVE 公式など）が撮影地として公表した施設（確認済みだけ）
//     venue            … ホテルの中のホール・会場（ライブ・イベントの会場として載せる）
//     outdoor-area     … 名前に宿泊施設の言葉があるが、撮影したのは誰でも入れる屋外（沢・浜など）。宿の敷地には入らない
export const SEICHI_LODGING_USES = ["filming-facility", "venue", "outdoor-area"];
export const SEICHI_LODGING_NAME_PATTERN = /ホテル|旅館|民宿|ペンション|コテージ|ゲストハウス|ホステル|ヴィラ|villa|hotel|リゾートホテル|resort hotel|キャンプ場|グランピング|seven x seven|温泉[^（(]{0,8}[園荘]|の宿$/i;
// 宿泊先として載せないと決めた場所（調査の台帳の ID。データに入れようとすると検証で止める）
export const SEICHI_EXCLUDED_LODGING_SPOT_IDS = ["seven-x-seven-ishigaki", "matsuno-onsen-suikoen", "okuma-private-beach-resort", "kawaguchiko-country-cottage-ban", "okunikko-konishi-hotel", "mahoroba-mines-miura", "marriott-marquis-houston", "hotel-jal-city-toyama", "bluewater-maribago"];
// 名前の主な部分（かっこの前）が宿泊施設に見えるか
export function looksLikeLodging(spot) {
  const main = String(spot?.name ?? "").split(/[（(]/)[0];
  return SEICHI_LODGING_NAME_PATTERN.test(main);
}
function lodgingProblems(spot, where) {
  const errors = [];
  const warnings = [];
  if (SEICHI_EXCLUDED_LODGING_SPOT_IDS.includes(spot.spotId)) errors.push(`${where}：宿泊先として載せないと決めた場所です（本人の決定 2026-12-07）`);
  if (spot.lodgingUse !== undefined && !SEICHI_LODGING_USES.includes(spot.lodgingUse)) errors.push(`${where}：lodgingUse は ${SEICHI_LODGING_USES.join("／")} のどれかにしてください`);
  if (looksLikeLodging(spot) && spot.lodgingUse === undefined) errors.push(`${where}：名前が宿泊施設に見えます。宿泊先は載せません。撮影地・会場として載せるなら lodgingUse を書いてください`);
  if (spot.lodgingUse === "filming-facility" && spot.status !== "confirmed") errors.push(`${where}：宿泊施設を撮影地として載せるのは、公式が公表した確認済みの場所だけです（lodgingUse: filming-facility）`);
  return { errors, warnings };
}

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
    if (spot.visitCondition !== undefined && spot.visitCondition !== null) {
      if (!SEICHI_VISIT_CONDITIONS.includes(spot.visitCondition)) errors.push(`${where}：visitCondition「${spot.visitCondition}」は決まった値（${SEICHI_VISIT_CONDITIONS.join("／")}）か省略にしてください`);
      else if (spot.visit !== "ok") errors.push(`${where}：visitCondition は visit が ok の場所だけに付けてください（今：${spot.visit}）`);
      else if (spot.visitCondition === "reservation" && !(spot.cautions ?? []).some((text) => /予約/.test(text))) errors.push(`${where}：予約制（visitCondition: reservation）の場所は、注意書き（cautions）に予約のことを書いてください`);
    }
    if (!SEICHI_CLOSED_STATES.includes(spot.closed ?? null)) errors.push(`${where}：closed は null・"closed"・"moved" のどれかにしてください`);
    // 【v438 E3】施設の今の状態（省略可）
    pushProblems({ errors, warnings }, facilityStateProblems(spot, where));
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
    if (spot.status === "confirmed" && fanOnlySources(spot.sources)) errors.push(`${where}：確認済みの根拠が全部ファンの調査（sources の kind が fan-… か matome）です。ファン調査の推定（fan-probable）にしてください`);
    if (spot.status === "fan-probable") {
      if (spot.visit === "no-visit") errors.push(`${where}：ファン調査の推定（B）は、訪問が安全な一般公開の場所だけにしてください（visit が no-visit）`);
      if (!Array.isArray(spot.cautions) || spot.cautions.length === 0) warnings.push(`${where}：ファン調査の推定（B）には注意書き（cautions）を添えてください`);
    }
    if (spot.visit === "no-visit" && (spot.precision === "exact" || (spot.address && /\d/.test(spot.address)))) {
      errors.push(`${where}：訪問をおすすめしない場所は、所在地を細かく出さないでください（precision exact・番地入りの address は不可）`);
    }
    if (!Array.isArray(spot.cautions)) errors.push(`${where}：cautions は配列にしてください（無ければ []）`);
    if (!isValidDateText(spot.lastChecked)) errors.push(`${where}：lastChecked は YYYY-MM-DD の日付にしてください`);
    errors.push(...addedProblems(spot, where));
    // 【v463 seichi11】推定の「不確かな理由」（uncertainty）。省略可
    pushProblems({ errors, warnings }, estimateFieldProblems(spot, where));
    // 【v442】宿泊先は載せない（本人の決定 2026-12-07）。名前が宿泊施設に見える場所は、lodgingUse（何として載せるか）が要る
    pushProblems({ errors, warnings }, lodgingProblems(spot, where));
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
    errors.push(...addedProblems(item, where));
    // 【v438 E2】日付の精度（省略＝day）。month は YYYY-MM、year は YYYY。推定の日付は dateEstimated: true
    if (item.datePrecision !== undefined && item.datePrecision !== null && !SEICHI_DATE_PRECISIONS.includes(item.datePrecision)) errors.push(`${where}：datePrecision は ${SEICHI_DATE_PRECISIONS.join("／")} のどれかにしてください`);
    else if (item.date !== null && item.date !== undefined && !isValidSeichiDate(item.date, item.datePrecision ?? "day")) errors.push(`${where}：date は ${item.datePrecision === "month" ? "YYYY-MM" : item.datePrecision === "year" ? "YYYY" : "YYYY-MM-DD"} か null にしてください（datePrecision: ${item.datePrecision ?? "day"}）`);
    if (item.dateEstimated !== undefined && item.dateEstimated !== null && typeof item.dateEstimated !== "boolean") errors.push(`${where}：dateEstimated は true・false か省略にしてください`);
    if ((item.dateEstimated === true || (item.datePrecision && item.datePrecision !== "day")) && (item.date === null || item.date === undefined)) errors.push(`${where}：日付が無いのに datePrecision・dateEstimated があります`);
    // 【v438 E1】根拠の種類（省略可）。ファン調査の推定（B）は fan-research、確認済み（A）は fan-research 以外。
    // 撮影協力だけ・取材の訪問だけの根拠で、MV・広告・ドラマの「撮影地」として載せない
    if (item.evidenceKind !== undefined && item.evidenceKind !== null) {
      if (!SEICHI_EVIDENCE_KINDS.includes(item.evidenceKind)) errors.push(`${where}：evidenceKind「${item.evidenceKind}」は決まった値（${SEICHI_EVIDENCE_KINDS.join("／")}）ではありません`);
      else {
        if (item.status === "confirmed" && item.evidenceKind === "fan-research") errors.push(`${where}：確認済み（A）の登場の根拠が fan-research（ファンの調査）です`);
        if (item.status === "fan-probable" && !["fan-research", "credit-only"].includes(item.evidenceKind)) errors.push(`${where}：ファン調査の推定（B）の登場の evidenceKind は fan-research（撮影協力だけなら credit-only）にしてください`);
        if (item.evidenceKind === "interview" && ["mv", "ad", "drama"].includes(item.kind)) errors.push(`${where}：取材記事で訪れただけ（interview）の登場を、MV・広告・ドラマの種類にしないでください`);
        if (item.evidenceKind === "member-post" && !item.post && !(item.sources ?? []).length) warnings.push(`${where}：本人の SNS・ブログ（member-post）の根拠なのに post・sources がありません`);
      }
    }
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
    if (item.status === "confirmed" && fanOnlySources(item.sources)) errors.push(`${where}：確認済みの登場の根拠が全部ファンの調査（sources の kind が fan-… か matome）です。ファン調査の推定（fan-probable）にしてください`);
    if (item.status === "confirmed" && spot && spot.status === "unverified") warnings.push(`${where}：登場は確認済みなのに、スポットが未確認（unverified）です`);
    // SNS の投稿：kind が sns なら post が要る（本文・写真は持たない）。
    // 【2026-12-03 調査データの取り込み】番組・コラボなどの登場でも、根拠が本人の投稿のときは post を付けてよい（同じ決まりで確かめる）。
    // 投稿を開けなかった（ログインが要る・消えた）ときは accessible: false。そのときだけ url: null（URL が見つからない）を認める
    const post = item.post;
    if (item.kind === "sns" && (!post || typeof post !== "object")) {
      errors.push(`${where}：SNS の登場には post（url・author・postedAt・platform・accessible）が要ります`);
    } else if (post !== undefined && post !== null) {
      postProblems(post, where).forEach((text) => errors.push(text));
    }
    // 【v440 SNS】同じ出来事のほかの投稿（例：Instagram と X の両方）。post と同じ形の配列。古いデータには無い（無ければ今までどおり）
    if (item.posts !== undefined) {
      if (!Array.isArray(item.posts)) errors.push(`${where}：posts は投稿（post と同じ形）の配列にしてください`);
      else {
        if (!post) errors.push(`${where}：posts があるときは、1件目の投稿を post に入れてください`);
        const seen = new Set(post?.url ? [post.url] : []);
        item.posts.forEach((extra, i) => {
          postProblems(extra, `${where} posts[${i}]`).forEach((text) => errors.push(text));
          if (extra?.url && seen.has(extra.url)) errors.push(`${where} posts[${i}]：同じ投稿の URL が重なっています`);
          if (extra?.url) seen.add(extra.url);
        });
      }
    }
  });
  spots.forEach((spot) => {
    if (spot?.spotId && SEICHI_PUBLIC_STATUSES.includes(spot.status) && !appearanceCountBySpot.has(spot.spotId)) {
      warnings.push(`スポット「${spot.spotId}」につながる登場（appearances）が1件もありません`);
    }
    // 【v438 E1】場所の分類・確かめた範囲が、登場の根拠と食い違わないか（根拠の種類が付いた登場だけで判断する）
    const linked = appearances.filter((item) => item && item.spotId === spot?.spotId);
    if (spot?.spotId && linked.length > 0 && linked.every((item) => SEICHI_NOT_FILMING_EVIDENCE.includes(item.evidenceKind))) {
      if (spot.category === "mv-location") errors.push(`スポット「${spot.spotId}」：登場が撮影協力だけ・取材の訪問だけなのに、分類が「MV撮影地」（mv-location）です`);
      if (linked.every((item) => item.evidenceKind === "credit-only") && ["filmed-at-facility", "filmed-in-area", "shot-position"].includes(spot.confirmScope)) {
        errors.push(`スポット「${spot.spotId}」：根拠が撮影協力の欄だけなのに、confirmScope が「${spot.confirmScope}」（撮影したことを確認）です`);
      }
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
    // 【v438】根拠の種類・日付の精度・施設の今の状態
    appearancesByEvidenceKind: toObject(count(safeAppearances, (item) => item.evidenceKind ?? "(なし)")),
    appearancesByDatePrecision: toObject(count(safeAppearances.filter((item) => item.date), (item) => `${item.datePrecision ?? "day"}${item.dateEstimated ? "・推定" : ""}`)),
    spotsByFacilityState: toObject(count(safeSpots.filter((spot) => spot.facilityState), (spot) => spot.facilityState.status)),
  };
}

// ======================================================================
// 【v463 seichi11】場所の種類（何の場所か）・推定の説明・一覧から外した場所（本人の依頼 2026-12-24【5】）
// ======================================================================
// 本人の依頼：「実際にメンバーが訪れた場所・MV などの撮影場所・開催済みのライブ会場・今後の開催予定・期間限定のコラボ施設」を
//   地図・一覧・詳しい画面で区別する。コラボ店舗を「メンバー本人が訪れた場所」と誤解されないようにする。
// データの形は変えない（今ある項目 kind・date・endDate・confirmScope・secondaryScopes・evidenceKind から決める。新しい項目は要らない）。
// 1つの場所が2つ以上に当てはまるときは全部を返す（並びは SEICHI_PLACE_ROLES の順＝誤解されやすい「予定・コラボ」を先に）。
//
//   upcoming … これからの予定：live・event・collab・exhibition・tv・radio の登場で、日付が今日より後か、期間の途中のもの
//   collab   … コラボ・展示の会場：collab・exhibition の登場（メンバーの来訪の記録ではない）
//   venue    … ライブ・イベントの会場：live・event の登場で、日付を過ぎたもの（中止・延期と記録された公演は数えない）
//   filming  … MV などの撮影地：mv・drama・ad・photobook の登場（撮影協力の欄に名前があるだけのものも、札で分けて出す）
//   visit    … メンバーが訪れた場所：番組・動画のロケ（tv・youtube・radio・bonus-video）・本人の投稿（sns）・取材の記事（magazine）、
//              または場所の確認の範囲が visited（本人の訪問を公式の記録で確かめた）
//   featured … 取り上げられた場所：上のどれにも当たらない場所（番組・記事で名前が出ただけ・思い出の場所として名前を挙げた など）
// 場所の確認の範囲が「取り上げられた（featured）」だけの場所は、番組・イベントの登場があっても「訪れた」「会場」と言わない
//   （例：栃木県の公式の投稿で店名を紹介しただけの店・委嘱式の取材で名前を挙げた公園）
export const SEICHI_PLACE_ROLES = ["upcoming", "collab", "venue", "filming", "visit", "featured"];
export const SEICHI_PLACE_ROLE_LABELS = {
  upcoming: "これからの予定",
  collab: "コラボ・展示の会場",
  venue: "ライブ・イベントの会場",
  filming: "MV などの撮影地",
  visit: "メンバーが訪れた場所",
  featured: "取り上げられた場所",
};
// カード・地図の札（短く）。upcoming は登場の種類と時期で言い方を変える（seichiPlaceRoleShort）
export const SEICHI_PLACE_ROLE_SHORT = {
  upcoming: "開催予定",
  collab: "コラボ・展示",
  venue: "ライブ・イベント会場",
  filming: "撮影地",
  visit: "訪れた場所",
  featured: "取り上げられた場所",
};
// 地図のピンの中の1文字（色だけに頼らない。地図の下の凡例と同じ字）。featured は印なし（今までの白い丸）
export const SEICHI_PLACE_ROLE_MARKS = { upcoming: "予", collab: "コ", venue: "会", filming: "撮", visit: "訪", featured: "" };
// 詳しい画面の1行の説明（どの種類にも、何を確かめたか・何を確かめていないかを書く）
export const SEICHI_PLACE_ROLE_TEXTS = {
  upcoming: "これから行われる予定の催し・期間中の企画です。日程・内容は公式の発表で確かめてください。",
  collab: "コラボ・展示の会場です（メンバーの来訪の記録ではありません）。",
  venue: "ライブ・イベントが行われた会場です。",
  filming: "MV・ドラマ・写真集などの撮影に使われた場所です。",
  visit: "番組・動画のロケ、本人の投稿・取材などで、メンバーが訪れた場所です。",
  featured: "番組・記事・コラボなどで名前が出た場所です。メンバーがここを訪れた・撮影したとは限りません。",
};
const ROLE_FILMING_KINDS = ["mv", "drama", "ad", "photobook"];
const ROLE_VISIT_KINDS = ["sns", "magazine", "tv", "youtube", "radio", "bonus-video"];
const ROLE_EVENT_KINDS = ["live", "event"];
const ROLE_COLLAB_KINDS = ["collab", "exhibition"];
// 日付が今日より後なら「これからの予定」に入る種類（MV・動画の公開日は予定と言わない）
const ROLE_SCHEDULED_KINDS = ["live", "event", "collab", "exhibition", "tv", "radio"];
// 「取り上げられた」だけかを見るときに、メンバーがその場にいたことを表す確認の範囲
const PRESENT_SCOPES = ["visited", "held-at", "filmed-at-facility", "filmed-in-area", "shot-position", "fan-estimate"];

function scopesOfSpot(spot) {
  return new Set([spot?.confirmScope, ...(Array.isArray(spot?.secondaryScopes) ? spot.secondaryScopes : [])].filter(Boolean));
}

// 登場の時期（today は日本時間の YYYY-MM-DD）。upcoming（今日より後）／ongoing（初日〜終わりの日の間）／past／unknown（日付なし）
//   月・年までの日付は、その月・年が今日より後なら upcoming、同じ月・年なら unknown（予定とも過ぎたとも言わない）
export function appearancePhase(item, today) {
  const date = typeof item?.date === "string" ? item.date : "";
  if (!date || typeof today !== "string" || !isValidDateText(today)) return "unknown";
  if (!DATE_PATTERN.test(date)) {
    const head = today.slice(0, date.length);
    if (date > head) return "upcoming";
    return date === head ? "unknown" : "past";
  }
  const end = typeof item.endDate === "string" && DATE_PATTERN.test(item.endDate) && item.endDate >= date ? item.endDate : date;
  if (today < date) return "upcoming";
  if (today <= end) return "ongoing";
  return "past";
}

// その場所の種類の一覧。appearances は画面に出してよい登場（その場所の分）。
// options：{ today（日本時間 YYYY-MM-DD・必須に近い。無ければ予定を判断しない）, livesById（ライブ履歴。中止・延期の公演を会場に数えない） }
// 返す値：[{ id, label, short, mark, count, estimated, items: [登場], phase（upcoming のとき：upcoming／ongoing）, scheduleWord（開催／出演） }]
export function seichiPlaceRoles(spot, appearances = [], { today = null, livesById = null } = {}) {
  if (!spot) return [];
  const scopes = scopesOfSpot(spot);
  const featuredOnly = scopes.has("featured") && !PRESENT_SCOPES.some((scope) => scopes.has(scope));
  const roles = new Map();
  const add = (id, item = null) => {
    if (!roles.has(id)) roles.set(id, { id, items: [] });
    if (item) roles.get(id).items.push(item);
  };
  (Array.isArray(appearances) ? appearances : []).forEach((item) => {
    if (!item || typeof item !== "object") return;
    const liveStatus = item.liveId && livesById?.get ? livesById.get(item.liveId)?.status : null;
    if (liveStatus === "cancelled" || liveStatus === "postponed") return;
    const phase = appearancePhase(item, today);
    const scheduled = ROLE_SCHEDULED_KINDS.includes(item.kind) && (phase === "upcoming" || phase === "ongoing");
    if (scheduled) add("upcoming", item);
    if (ROLE_COLLAB_KINDS.includes(item.kind)) add("collab", item);
    else if (ROLE_FILMING_KINDS.includes(item.kind)) add("filming", item);
    else if (ROLE_EVENT_KINDS.includes(item.kind)) {
      if (!scheduled) add(featuredOnly ? "featured" : "venue", item);
    } else if (ROLE_VISIT_KINDS.includes(item.kind)) {
      if (!scheduled) add(featuredOnly ? "featured" : "visit", item);
    }
  });
  // 本人の訪問を公式の記録で確かめた場所（confirmScope・secondaryScopes の visited）。コラボの店でも、この記録があるときだけ「訪れた」
  if (scopes.has("visited")) add("visit");
  // 登場が無い・どれにも当たらない場所は、確認の範囲から決める
  if (roles.size === 0) {
    if (scopes.has("held-at")) add("venue");
    else if (scopes.has("filmed-at-facility") || scopes.has("filmed-in-area") || scopes.has("shot-position")) add("filming");
    else add("featured");
  }
  const fanItem = (item) => item?.evidenceKind === "fan-research" || item?.status === "fan-probable";
  return SEICHI_PLACE_ROLES.filter((id) => roles.has(id)).map((id) => {
    const { items } = roles.get(id);
    // 推定：場所そのものが推定か、その種類を支える登場がみなファンの調査（訪問の記録 visited は確認済みの場所なら推定でない）
    //   登場があればその登場で決める（例：場所は推定でも、公式の発表のあるコラボは推定と言わない）。登場が無ければ場所の確認状態で
    const fromVisitedScope = id === "visit" && scopes.has("visited") && spot.status === "confirmed";
    const estimated = fromVisitedScope ? false : items.length > 0 ? items.every(fanItem) : spot.status === "fan-probable";
    const role = { id, label: SEICHI_PLACE_ROLE_LABELS[id], short: SEICHI_PLACE_ROLE_SHORT[id], mark: SEICHI_PLACE_ROLE_MARKS[id], count: items.length, estimated, items };
    if (id === "upcoming") {
      role.phase = items.some((item) => appearancePhase(item, today) === "ongoing") ? "ongoing" : "upcoming";
      role.scheduleWord = items.every((item) => item.kind === "tv" || item.kind === "radio") ? "出演" : "開催";
      role.short = role.phase === "ongoing" ? `${role.scheduleWord === "出演" ? "放送" : "開催"}期間中` : `${role.scheduleWord}予定`;
    }
    return role;
  });
}

// 本人が訪れたことを公式の記録で確かめた場所か（コラボの会場に「訪れた」と出してよいか）
export function hasOfficialVisit(roles) {
  return (Array.isArray(roles) ? roles : []).some((role) => role.id === "visit" && !role.estimated);
}

// ---- 推定の説明：根拠・不確かな理由・場所の精度（推定の 180 か所すべてに同じ形で出す） ----
// 今ある項目から出す：根拠＝evidence（と情報源の種類）、場所の精度＝precision・placeLevel。
// 不確かな理由は、書いてある場所（uncertainty・省略可）はそれを、無い場所は情報源の種類から短い文を作る（無理に中身を作らない）
export const SEICHI_ESTIMATE_PRECISION_LABELS = {
  exact: "撮影の位置まで",
  facility: "建物・施設まで（建物の中のどこかは分かりません）",
  area: "周辺まで（どの店・どの立ち位置かは分かりません）",
  unknown: "おおよそ（地図にピンを出していません）",
};
export const SEICHI_ESTIMATE_PRECISION_SHORT = { exact: "撮影の位置まで", facility: "建物まで", area: "周辺まで", unknown: "おおよそ" };
export const SEICHI_UNCERTAINTY_MAX = 140;
export const SEICHI_HELD_NOTE_MAX = 120;

// 場所の精度の段階（exact・facility・area・unknown）。広い範囲（島・都市・国）は unknown（おおよそ）
export function estimatePrecisionLevel(spot) {
  if (SEICHI_WIDE_PLACE_LEVELS.includes(spot?.placeLevel)) return "unknown";
  return SEICHI_PRECISIONS.includes(spot?.precision) ? spot.precision : "unknown";
}

// 推定の場所の説明。推定（fan-probable）でなければ null
//   { basis（根拠の文）, uncertainty（不確かな理由）, uncertaintyFrom（"data"＝データに書いた／"derived"＝情報源から作った）,
//     precision（段階）, precisionLabel（長い言い方）, precisionShort（短い言い方） }
export function seichiEstimateInfo(spot) {
  if (!spot || spot.status !== "fan-probable") return null;
  const precision = estimatePrecisionLevel(spot);
  const written = typeof spot.uncertainty === "string" && spot.uncertainty.trim() ? spot.uncertainty.trim() : "";
  const sources = Array.isArray(spot.sources) ? spot.sources : [];
  const fanOnly = sources.length > 0 && sources.every((source) => isFanSourceKind(source?.kind) || isFanSiteUrl(source?.url));
  const derived = fanOnly
    ? "公式の発表・説明欄にこの場所の名前は無く、ファンの調査だけをもとにしています。違う場所の可能性があります。"
    : "公式の情報で、この場所だと確かめられていません（場所を決めたのはファンの調査です）。違う場所の可能性があります。";
  return {
    basis: typeof spot.evidence === "string" ? spot.evidence : "",
    uncertainty: written || derived,
    uncertaintyFrom: written ? "data" : "derived",
    precision,
    precisionLabel: SEICHI_ESTIMATE_PRECISION_LABELS[precision],
    precisionShort: SEICHI_ESTIMATE_PRECISION_SHORT[precision],
  };
}

// uncertainty（推定の不確かな理由）の形
function estimateFieldProblems(spot, where) {
  const errors = [];
  const warnings = [];
  if (spot.uncertainty !== undefined) {
    if (typeof spot.uncertainty !== "string" || spot.uncertainty.trim() === "" || [...spot.uncertainty].length > SEICHI_UNCERTAINTY_MAX) errors.push(`${where}：uncertainty（不確かな理由）は ${SEICHI_UNCERTAINTY_MAX} 字までの文にしてください`);
    else if (spot.status !== "fan-probable") warnings.push(`${where}：uncertainty（不確かな理由）は推定（fan-probable）の場所に書く項目です`);
  }
  return { errors, warnings };
}

// ---- 一覧から外した場所（確認候補に戻した場所。js/data/seichiHeldSpots.js） ----
// アプリのデータ（seichiSpots.js）からは外し、記録の画面に出す名前・都道府県・短い説明だけを持つ（地図・行き方・根拠は出さない）。
//   すでに「行った」「行きたい」に入れた人の記録を壊さないため（spotId は変えない）。元の記録は tools/seichi/held-spots.json
export const SEICHI_HELD_DEFAULT_NOTE = "確認のため、今は聖地の一覧から外しています。行った・行きたいの記録は消していません。";
// 外した場所の表の1行（または、公開でない状態の場所）→ { spotId, name, prefecture, note }。公開の場所・読めない行は null
export function heldSpotInfo(row) {
  if (!row || typeof row.spotId !== "string" || !SPOT_ID_PATTERN.test(row.spotId) || SEICHI_PUBLIC_STATUSES.includes(row.status)) return null;
  const note = typeof row.note === "string" && row.note.trim() ? row.note.trim() : "";
  return {
    spotId: row.spotId,
    name: typeof row.name === "string" && row.name.trim() ? row.name : row.spotId,
    prefecture: typeof row.prefecture === "string" ? row.prefecture : "",
    note: note || SEICHI_HELD_DEFAULT_NOTE,
  };
}
// 外した場所の表の検証：spotId の形・重なり・公開の場所と重ならない（戻したのに行を消し忘れた）・名前・note（120 字まで）・外した日と版
export function validateSeichiHeldSpots(rows, spots = []) {
  const errors = [];
  if (!Array.isArray(rows)) return { errors: ["SEICHI_HELD_SPOTS が配列ではありません"] };
  const spotIds = new Set((Array.isArray(spots) ? spots : []).map((spot) => spot?.spotId));
  const seen = new Set();
  rows.forEach((row, index) => {
    const where = `外した場所[${index}]${row?.spotId ? `（${row.spotId}）` : ""}`;
    if (!row || typeof row !== "object") {
      errors.push(`${where}：オブジェクトではありません`);
      return;
    }
    if (typeof row.spotId !== "string" || !SPOT_ID_PATTERN.test(row.spotId)) errors.push(`${where}：spotId は英小文字・数字・ハイフンだけにしてください`);
    else if (seen.has(row.spotId)) errors.push(`${where}：spotId が重なっています`);
    else if (spotIds.has(row.spotId)) errors.push(`${where}：この場所は聖地のデータ（seichiSpots.js）にあります。一覧に戻したなら、この行を消してください`);
    seen.add(row.spotId);
    if (typeof row.name !== "string" || row.name.trim() === "") errors.push(`${where}：name（記録の画面に出す名前）が要ります`);
    if (typeof row.note !== "string" || row.note.trim() === "" || [...row.note].length > SEICHI_HELD_NOTE_MAX) errors.push(`${where}：note（外した理由）は ${SEICHI_HELD_NOTE_MAX} 字までの文にしてください`);
    if (!isValidDateText(row.heldOn)) errors.push(`${where}：heldOn（外した日）は YYYY-MM-DD にしてください`);
    if (typeof row.heldIn !== "string" || !/^v\d+$/.test(row.heldIn)) errors.push(`${where}：heldIn（外した版）は v463 の形にしてください`);
  });
  return { errors };
}
