// 聖地巡礼モードの「共有リンク」を担当するファイル（2026-12-03新設）。DOM に触れない（navigator は引数で受け取る）。
//
// サーバー不要・無料の共有だけ。リンクに入れるのは、公開済みのスポットの id だけ
// （名前・訪問日・メモ・写真・現在地・ルートの名前など、本人が書いた文字や個人の記録は URL に入れない）。
//   スポット：     ?seichi=spot:<spotId>
//   巡礼ルート：   ?seichi=route:<spotId>,<spotId>,…   （順番どおり）
//   巡礼記録の一覧：?seichi=list:<spotId>,<spotId>,…    （本人が選んだ場所だけ）
// 開いた側は、アプリに入っている聖地のデータからスポットを探して表示する（知らない id は数だけ伝えて無視する）。
import { ROUTE_MAX_SPOTS } from "./seichiStore.js";
import { spotPlaceText, spotAreaName } from "./seichiOverseas.js";

export const SEICHI_SHARE_PARAM = "seichi";
export const SEICHI_SHARE_TYPES = ["spot", "route", "list"];
export const SHARE_LIST_MAX_SPOTS = 50;
const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const maxSpotsOf = (type) => (type === "spot" ? 1 : type === "route" ? ROUTE_MAX_SPOTS : SHARE_LIST_MAX_SPOTS);

// baseUrl：アプリの URL（location.origin + location.pathname。検索の引数・# は付けない）
export function buildSeichiShareUrl(baseUrl, type, spotIds) {
  if (!SEICHI_SHARE_TYPES.includes(type)) return null;
  const ids = [...new Set((spotIds ?? []).filter((id) => typeof id === "string" && SPOT_ID_PATTERN.test(id)))].slice(0, maxSpotsOf(type));
  if (ids.length === 0) return null;
  let base;
  try {
    const parsed = new URL(baseUrl);
    base = `${parsed.origin}${parsed.pathname}`;
  } catch {
    return null;
  }
  // id は英小文字・数字・ハイフンだけなので、そのまま書いても URL として正しい
  return `${base}?${SEICHI_SHARE_PARAM}=${type}:${ids.join(",")}`;
}

// ?seichi= の値を読む。knownSpotIds：アプリのデータにある（公開してよい）スポットの id
// 戻り値：{ type, spotIds（知っている id だけ・順番どおり）, unknownCount } ／ 読めなければ null
export function parseSeichiShareValue(value, knownSpotIds) {
  if (typeof value !== "string") return null;
  const match = /^(spot|route|list):([a-z0-9,-]{1,4000})$/.exec(value.trim());
  if (!match) return null;
  const type = match[1];
  const known = knownSpotIds instanceof Set ? knownSpotIds : new Set(knownSpotIds ?? []);
  const requested = [...new Set(match[2].split(",").filter((id) => SPOT_ID_PATTERN.test(id)))].slice(0, maxSpotsOf(type));
  if (requested.length === 0) return null;
  const spotIds = requested.filter((id) => known.has(id));
  return { type, spotIds, unknownCount: requested.length - spotIds.length };
}

// 開いた URL（location.href）から読む
export function readSeichiShareFromUrl(href, knownSpotIds) {
  try {
    return parseSeichiShareValue(new URL(href).searchParams.get(SEICHI_SHARE_PARAM), knownSpotIds);
  } catch {
    return null;
  }
}

// 読み終えた共有の引数を URL から消した文字（再読み込みで同じ画面を何度も開かないように。history.replaceState に渡す）
export function urlWithoutSeichiShare(href) {
  try {
    const parsed = new URL(href);
    parsed.searchParams.delete(SEICHI_SHARE_PARAM);
    const rest = parsed.searchParams.toString();
    return `${parsed.pathname}${rest ? `?${rest}` : ""}${parsed.hash}`;
  } catch {
    return null;
  }
}

// ---- 共有する文 ----
// 文に入れるのは、公開のデータ（スポット名・都道府県）と、本人が選んだときだけ訪問日。メモ・写真・現在地は入れない。

// 【v437 海外】海外の場所は「（フランス・ヴィルパント）」「（フランス）」（国内は今までどおり都道府県）
export function buildSpotShareText(spot) {
  return `＝LOVE の聖地「${spot.name}」（${spotPlaceText(spot)}）`;
}

export function buildRouteShareText(spots) {
  const names = spots.map((spot, index) => `${index + 1}. ${spot.name}（${spotAreaName(spot)}）`);
  return [`＝LOVE 聖地巡礼ルート（${spots.length}か所）`, ...names].join("\n");
}

// items：[{ spot, dates: ["YYYY-MM-DD", …] }]。includeDates が true のときだけ訪問日を入れる（初期は false）
export function buildRecordShareText(items, { includeDates = false } = {}) {
  const lines = items.map(({ spot, dates = [] }) => {
    const dateText = includeDates && dates.length > 0 ? ` … ${[...dates].sort().map((date) => date.replace(/-/g, "/")).join("、")}` : "";
    return `・${spot.name}（${spotAreaName(spot)}）${dateText}`;
  });
  return [`＝LOVE の聖地を巡りました（${items.length}か所）`, ...lines].join("\n");
}

// ---- 共有する・コピーする ----
// nav：navigator（テストではにせもの）。payload：{ title, text, url }
// 戻り値の method：
//   shared    … 端末の共有（Web Share API）で送った
//   cancelled … 共有の画面を閉じた（何も送っていない）
//   copied    … 共有が無いので、文とリンクをコピーした
//   manual    … 共有もコピーもできない（画面にリンクを出して、手でコピーしてもらう）
export async function shareOrCopy(payload, nav = globalThis.navigator) {
  const text = `${payload.text}\n${payload.url}`;
  if (nav && typeof nav.share === "function") {
    const data = { title: payload.title, text: payload.text, url: payload.url };
    const canShare = typeof nav.canShare === "function" ? safeCanShare(nav, data) : true;
    if (canShare) {
      try {
        await nav.share(data);
        return { method: "shared" };
      } catch (error) {
        if (error?.name === "AbortError") return { method: "cancelled" };
        // 共有に失敗したときは、コピーへ進む
      }
    }
  }
  if (nav?.clipboard && typeof nav.clipboard.writeText === "function") {
    try {
      await nav.clipboard.writeText(text);
      return { method: "copied" };
    } catch {
      // コピーも許可されていないときは手で
    }
  }
  return { method: "manual", text };
}

function safeCanShare(nav, data) {
  try {
    return nav.canShare(data);
  } catch {
    return false;
  }
}
