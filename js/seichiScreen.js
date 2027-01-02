// 聖地巡礼モードの画面を担当するファイル（2026-12-03新設・同日 UX v2 で作り直し）。
//
// 画面は3つ（index.html・js/screens.js）：
//   seichi      … モードのトップ。タブ：さがす（MV・作品から／メンバーから／場所の名前で）／地図／マイ巡礼
//   seichiSpot  … スポットの詳細（名前と絵 → すぐ押せる操作 → 作品・メンバー → 何があったか → 地図と行き方 → 参考写真と比べる → 自分の記録 → 根拠）
//   seichiRoute … 巡礼ルート（自分のルートの編集）／共有リンクで開いたルート・一覧
// 計算は js/seichiModel.js、記録の保存は js/seichiStore.js、共有リンクは js/seichiShare.js、地図は js/seichiMap.js。
// 画面の移動（navigateWithScrollMemory）・効果音は main.js から受け取る（同じ処理を二重に書かない）。
//
// 【守ること】
// ・位置情報は、本人がボタン（現在地／近い順／近くの聖地／GPS チェックイン）を押したとき、ホームなどから新しく開いて条件なしで地図を出したとき（v437 の本人の指示。v473 から、条件を外したときは含めない）、
//   近くの聖地の一覧を見ている間にアプリへ戻ったとき（v439。許可済みのときだけ）に取る。保存しない・共有しない。モードを出たら忘れる
// ・未確認（unverified）のスポット・登場は出さない。ファン調査の推定（fan-probable）は、そうと分かるように出す
// ・写真再現・巡礼アルバムは、つなぎ口（js/seichiPhotoHooks.js）に登録されるまで「準備中」で押せない
// ・データの文字は textContent で入れる（innerHTML にデータを入れない）
import { describeScheduledTitle, hasBeforePhrase, rewriteBeforePhrases, todayInJapan as todayInJapanForStatus, formatStatusRange, formatStatusDate } from "./releaseStatus.js";
import { SEICHI_SPOTS, SEICHI_DATA_CHECKED_AT, SEICHI_DATA_IS_SAMPLE } from "./data/seichiSpots.js";
import { SEICHI_HELD_SPOTS } from "./data/seichiHeldSpots.js"; // 【v463 seichi11】一覧から外した場所（記録の画面の名前だけ）
import { SEICHI_APPEARANCES } from "./data/seichiAppearances.js";
import { SONGS } from "./data/songs.js";
import { DISCOGRAPHY, sortSongsByTrackList } from "./data/discography.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { createInfoReportEntry } from "./infoReportPanel.js"; // 【v451 report】「この情報が違うかも」
// 【2026-12-04追加】新しい MV（撮影地は調査中）：公式 YouTube のデータから自動で見つけたもの（撮影地は作らない）
import { buildAutoMvSection } from "./autoLiveMv.js";
import { getYoutubeAppearanceSnapshot } from "./youtubeAppearanceData.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import {
  validateSeichiData,
  SEICHI_SECTIONS,
  SEICHI_CATEGORY_LABELS,
  SEICHI_KIND_LABELS,
  SEICHI_STATUS_LABELS,
  SEICHI_CONFIRM_SCOPE_LABELS,
  SEICHI_CONFIRM_SCOPE_TEXTS,
  // 【v438 CONTRACTS E1〜E3】根拠の種類・日付の精度・施設の今の状態の札
  appearanceEvidenceLabel,
  formatSeichiDate,
  facilityStateLabel,
  facilityStateLabels,
  SEICHI_VISIT_LABELS,
  // 【v445 seichi】予約制の場所は訪問の行の言い方を変える
  seichiVisitLabel,
  SEICHI_CLOSED_LABELS,
  SEICHI_PRECISION_LABELS,
  SEICHI_POST_PLATFORM_LABELS,
  // 【v440 SNS】Instagram・X の投稿（post ＋ posts）と絞り込み
  postsOfAppearance,
  SEICHI_SNS_PLATFORM_FILTERS,
  SEICHI_SNS_PLATFORM_FILTER_LABELS,
  SEICHI_GROUP_LABELS,
  SEICHI_KINDS,
  PREFECTURES,
  REGIONS,
  // 【v463 seichi11】何の場所か（場所の種類）・推定の説明（根拠・不確かな理由・場所の精度）
  SEICHI_PLACE_ROLES,
  SEICHI_PLACE_ROLE_LABELS,
  SEICHI_PLACE_ROLE_MARKS,
  SEICHI_PLACE_ROLE_TEXTS,
  hasOfficialVisit,
  seichiEstimateInfo,
} from "./seichiSchema.js";
import {
  buildSeichiIndex,
  filterSeichiEntries,
  sanitizeSeichiFilters,
  DEFAULT_SEICHI_FILTERS,
  groupByPrefecture,
  groupByWork,
  listSeichiMembers,
  buildMemberSections,
  formatDistance,
  formatVideoTime,
  buildOfficialVideoUrl,
  buildGoogleMapsSearchUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsRouteUrl,
  buildGoogleMapsLegUrls,
  TRAVEL_MODES,
  ROUTE_MAX_SPOTS_FOR_ONE_LINK,
  judgeCheckIn,
  distanceMeters,
  workKeyOf,
  isSeichiFilterActive,
  isSeichiFilterRemovalOnly,
  describeSeichiFilters,
  buildWorkShelves,
  pickSpotVideo,
  spotVideosOf,
  youtubeVideoIdOf,
  countMyRecords,
  SEICHI_SEARCH_EXAMPLES,
  buildSceneList,
  filterScenes,
  SEICHI_SCENE_KIND_GROUPS,
  DEFAULT_SCENE_FILTERS,
  isNoVisitSpot,
  canRecreateAtSpot,
  pickGuideSample,
  sceneTitleOf,
  countNotOnMap,
  buildRegionProgress,
  buildWorkProgress,
  nearestVisitableEntries,
  countByScope,
  placeLevelText,
  buildNearList,
  findNearBaseSpots,
  buildAreaCounts,
  NEAR_DISTANCE_CHOICES_KM,
  snsPlatformCounts,
  selectedSeichiSections,
  selectedSeichiSnsPlatforms,
  recreatePostUrlOf,
  snsPlatformAppearances,
} from "./seichiModel.js";
// 【v437 海外】海外の場所（国内と同じ画面に入る。CONTRACTS D）：所在地の言い方・広い範囲の情報・地図の範囲
import { isOverseasSpot, spotPlaceText, spotAreaName, wideAreaText, overseasViewBounds, countryOf, SEICHI_WORLD_VIEW, SEICHI_COUNTRIES, SEICHI_PLACE_LEVEL_LABELS } from "./seichiOverseas.js";
import { SEICHI_RECREATE_TIPS } from "./seichiOverlayCamera.js";
import { recreateGuideBox, recreateTipsBox } from "./seichiRecreateHelp.js";
import { buildMvCatalog, filterMvCatalog, workLocationSpotIds, locationStateText, MV_STATUS_FILTERS, MV_WORK_TYPE_FILTERS } from "./seichiMvCatalog.js";
import { iconSvg, artElement, artOfCategory, artOfKind, videoThumbElement, noPhotoElement, RELATED_VIDEO_BADGE, RELATED_VIDEO_TITLE } from "./seichiArt.js";
import { canLoadYoutubeMedia } from "./youtubeConsentState.js";
import { captureScrollAnchor, restoreScrollAnchor, holdScrollPosition, releaseScrollHold } from "./scrollKeep.js";
import { spotPhotoOf, spotPhotoAltOf, spotPhotoElement, spotPhotoCreditElement, spotPhotoCreditText, spotPhotoSceneBadge, spotPhotoCoverageBadge } from "./seichiPlacePhoto.js";
// 【v438 CONTRACTS E】確かさ（撮影協力・取材記事など）・日付の精度・場所の今の状態・写真の時期の札の文字
import { evidenceLabel, isUncertainFilming, appearanceDateText, facilityBadgeText, facilityStateInfo, photoEraBadge } from "./seichiEvidenceView.js";
import { maybeShowSeichiGuide, showSeichiGuide } from "./seichiGuide.js";
import { getSharedSeichiStore, todayInJapan, ROUTE_MAX_SPOTS, ROUTE_NAME_MAX_LENGTH, MEMO_MAX_LENGTH } from "./seichiStore.js";
import { buildSeichiShareUrl, buildSpotShareText, buildRouteShareText, buildRecordShareText, shareOrCopy, SHARE_LIST_MAX_SPOTS } from "./seichiShare.js";
import { loadLeaflet, createSeichiMap } from "./seichiMap.js";
import { getSeichiPhotoFeature, hasSeichiPhotoFeature, onSeichiPhotoFeatureChange, onSeichiPhotosChanged } from "./seichiPhotoHooks.js";
import { buildSeichiCandidate, buildCandidateFile, buildCandidateReportText, candidateFileName, loadCandidates, saveCandidates, CANDIDATES_MAX, candidateDuplicateAdvice } from "./seichiCandidate.js";
// 【2026-12-05 v438】自分だけの記録（写真だけの記録・自分だけの聖地）：マイ巡礼の「思い出の記録」と、ふり返りの「日付・写真」
import { getSharedPersonalStore } from "./seichiPersonalStore.js";
import { buildPersonalSection, drawDayTimeline } from "./seichiPersonalSection.js";
import { moreLabel } from "./moreLabel.js"; // 【v440 R-16】［もっと見る］の文をそろえる
import { queryPermissionState, permissionSettingsHint, PERMISSION_STATE } from "./permissionMemory.js"; // 【v441】位置の許可の状態（裏で確かめるだけ）
// 【v442】おまかせ（今日のおすすめ・推しメン・まだ行っていない・写真が充実・地域・曲）。選び方は質問AI と共通（js/seichiPick.js）
import { OMAKASE_THEMES, OMAKASE_THEME_IDS, omakaseSpotOf, omakaseSongOptions, omakaseRegionOptions, pickOmakase, todaySeed } from "./seichiOmakase.js";
import { getFavoriteMemberIds, getMostOshiMemberId } from "./oshiMembers.js";
// 【v470】巡礼プランナー・新着聖地（別の画面 seichiPlanner。索引・記録・詳細を開く・共有の確認はこのファイルから渡す）
import { initSeichiPlannerScreen, openSeichiPlanner, renderSeichiPlanner } from "./seichiPlannerScreen.js";
// 【v471 resume】巡礼中の進み具合（未完了のプランがあるときだけ、入口に「巡礼の続き」カード）
import { resumeCardInfo, savedPlannerPlans, plannerRouteState, loadPlannerRun } from "./seichiPlannerRun.js";
import { findCandidateDuplicates } from "./seichiCandidate.js";

// seichiPhoto（写真再現・巡礼アルバム・バックアップ。js/seichiPhotoScreen.js）もモードの中（出入りで現在地を忘れない）
// 【v470】seichiPlanner（巡礼プランナー・新着聖地。js/seichiPlannerScreen.js）もモードの中
const SEICHI_SCREENS = new Set(["seichi", "seichiSpot", "seichiRoute", "seichiPhoto", "seichiPlanner"]);
// 【2026-12-03 UX v2】タブは3つ（前の「一覧」「メンバー別」は「さがす」の中へ。機能は消していない）。
// 前に見たタブは覚えない（開いたら、いつも「さがす」のトップ＝次に何を押せばよいか分かる画面から）
const TABS = [
  { id: "search", label: "さがす", icon: "search" },
  { id: "map", label: "地図", icon: "map" },
  { id: "my", label: "マイ巡礼", icon: "journal" },
];

// ---- 小さな DOM の部品 ----

// h("div", { class: "x", text: "…", onclick }, 子ども…)。文字はいつも textContent（データを HTML として読まない）
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === false) return;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else if (key === "hidden") element.hidden = true;
    else if (value === true) element.setAttribute(key, "");
    else element.setAttribute(key, String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return element;
}

// 【v440 R-08】施設名を「語のまとまり」で折る：前は名前のどこでも折れて「マツダスタ／ジアム」「耕三寺博／物館」になっていた。
// Intl.Segmenter（日本語の単語）で切れ目を探し、まとまりごとに折らない箱（white-space: nowrap の span）に入れ、間に <wbr>（ここで折ってよい印）を入れる。
// word-break: keep-all は使わない（WebKit〈Windows 版〉のエミュレーションで、かっこの後ろで折れたうえに同じ字が2行に描かれた）。
// 長いまとまり（PHRASE_MAX_CHARS 字より長い）は箱に入れず、今までどおり中でも折れるようにする（画面からはみ出さないように）。
// 1字だけのまとまり（「市」「寺」「ダ」）・閉じかっこ・長音の前、開きかっこの後ろでは折らない（「広島／市」「（／」にしない）。
// Segmenter の無い古い端末では、今までどおりの文字（どこでも折れる）を返す
const PHRASE_NO_BREAK_BEFORE = /^[）」』】〕\)\]、。，．・ーァィゥェォッャュョヮヵヶぁぃぅぇぉっゃゅょゎ々〜～]/;
const PHRASE_NO_BREAK_AFTER = /[（「『【〔\(\[]$/;
const PHRASE_MAX_CHARS = 12;
let phraseSegmenter;
// 【v445 ui】同じ名前の区切りは覚えておく（一覧を作り直すたびに同じ施設名を Intl.Segmenter で切り直していた。WebKit で重い）。
//   覚えるのは文字と区切りだけ（利用者のデータではない）。数が増えすぎたら全部忘れる
const PHRASE_CACHE = new Map();
const PHRASE_CACHE_MAX = 3000;
export function phraseParts(text, { maxChars = PHRASE_MAX_CHARS } = {}) {
  const value = String(text ?? "");
  const cacheKey = `${maxChars}\u0000${value}`;
  const cached = PHRASE_CACHE.get(cacheKey);
  if (cached !== undefined) return cached === null ? null : [...cached];
  const parts = phrasePartsUncached(value, maxChars);
  if (PHRASE_CACHE.size >= PHRASE_CACHE_MAX) PHRASE_CACHE.clear();
  PHRASE_CACHE.set(cacheKey, parts === null ? null : Object.freeze([...parts]));
  return parts;
}
function phrasePartsUncached(value, maxChars) {
  if (phraseSegmenter === undefined) {
    try {
      phraseSegmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
    } catch {
      phraseSegmenter = null;
    }
  }
  if (!phraseSegmenter || !value) return null;
  const segments = [...phraseSegmenter.segment(value)].map((item) => item.segment);
  const parts = [];
  let chunk = "";
  segments.forEach((segment, index) => {
    const previous = segments[index - 1];
    const breakHere =
      index > 0 &&
      // 1字だけのまとまり（「お」好み村・「し」まなみ）は、後ろに付ける
      [...chunk.trim()].length > 1 &&
      segment.trim() !== "" &&
      // 空白の後ろは折ってよい（「MAZDA Zoom-Zoom ／スタジアム広島」）。空白の後ろなら1字のまとまりでも区切る
      (previous.trim() === "" || [...segment].length > 1) &&
      !PHRASE_NO_BREAK_BEFORE.test(segment) &&
      !PHRASE_NO_BREAK_AFTER.test(previous) &&
      // 英字・数字の語の中（「Zoom-Zoom」「books&café」）では折らない（英字は空白で折れる）
      !(/[\p{Script=Latin}\d&'’.\-]$/u.test(previous) && /^[\p{Script=Latin}\d]/u.test(segment));
    const opening = index > 0 && /^[（「『【〔\(]/.test(segment) && !PHRASE_NO_BREAK_AFTER.test(previous);
    if ((breakHere || opening) && chunk) {
      parts.push(chunk);
      chunk = "";
    }
    chunk += segment;
  });
  if (chunk) parts.push(chunk);
  // かっこの中が短いとき（PHRASE_MAX_CHARS 字まで）は、かっこごと1つのまとまりにする（「（マツダ／スタジアム）」にしない）
  const merged = [];
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (/^[（「『【〔\(]/.test(part) && !/[）」』】〕\)]$/.test(part)) {
      const end = parts.findIndex((item, at) => at > index && /[）」』】〕\)]$/.test(item));
      const group = end > index ? parts.slice(index, end + 1).join("") : "";
      if (group && [...group].length <= maxChars) {
        merged.push(group);
        index = end;
        continue;
      }
    }
    merged.push(part);
  }
  return merged;
}
// maxChars：折らない箱に入れるまとまりの長さの上限（一覧のカードは文字の列が狭いので短め。長いまとまりは箱に入れず、中で折れる）
function phrased(tag, className, text, { maxChars = PHRASE_MAX_CHARS } = {}) {
  const parts = phraseParts(text, { maxChars });
  if (!parts) return h(tag, { class: className, text });
  const element = h(tag, { class: `${className} is-phrased` });
  parts.forEach((part, index) => {
    if (index > 0) element.append(document.createElement("wbr"));
    element.append([...part].length <= maxChars ? h("span", { class: "seichi-nobreak", text: part }) : document.createTextNode(part));
  });
  return element;
}

// いちばん上から見せる（新しい一覧・新しい基準の近くの聖地など、上から出すのが自然なとき）。
// 【v440 R-04】詳細から戻った直後の位置の見張り（holdScrollPosition）は、ここで外す（わざと上へ移すのを戻さない）
function scrollToTopNow() {
  releaseScrollHold();
  window.scrollTo(0, 0);
}

// 子どもを足す（null・false は飛ばす。条件つきの部品をそのまま渡せるように）
function put(parent, ...children) {
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child);
  });
}

// 【v440】［もっと見る］：今の一覧（DOM）はそのまま、次の分だけボタンの前に足す。
// 前は数を増やして一覧をまるごと作り直していて、iPhone（WebKit）では見ていた位置からいちばん上へ飛んだ（js/scrollKeep.js の説明）。
// 足す範囲は「今出している数〜」なので、連打しても同じものは2回出ない。最後まで出したらボタンを消し、
// 読み上げ・キーボードの位置は足した最初の項目へ（画面は動かさない）。
// options：{ id, className, items（全部）, shown（今出している数）, pageSize, unit（「か所」など）, renderItem(item, index), onShown(新しい数),
//   insert(ボタン, 足す要素たち, 前の数, 新しい数)（足す所を変えたいとき）, label(残りの数)（文言を変えたいとき）, sound（押した音） }
function moreButton({ id, className = "seichi-button seichi-button--ghost seichi-results-more", items, shown, pageSize, unit, renderItem, onShown, insert = null, label = null, sound = false }) {
  if (items.length <= shown) return null;
  let count = shown;
  const text = (n) => (label ? label(items.length - n) : moreLabel(items.length - n, unit));
  const button = h("button", { class: className, type: "button", id, text: text(count) });
  button.addEventListener("click", () => {
    if (sound) ui.callbacks.playClickSound?.();
    const next = Math.min(items.length, count + pageSize);
    const added = items.slice(count, next).map((item, offset) => renderItem(item, count + offset)).filter(Boolean);
    if (insert) insert(button, added, count, next);
    else button.before(...added);
    count = next;
    onShown(count);
    if (count >= items.length) {
      const first = added.find((element) => element.matches?.("button, a, [tabindex]")) ?? added[0]?.querySelector?.("button, a, [tabindex]");
      button.remove();
      first?.focus({ preventScroll: true });
    } else {
      button.textContent = text(count);
    }
  });
  return button;
}

// 外のページへのリンク（新しいタブ。元のページへ情報を渡さない）
function externalLink(url, text, className = "seichi-ext-link") {
  return h("a", { class: className, href: url, target: "_blank", rel: "noopener noreferrer" }, text, h("span", { class: "seichi-ext-mark", "aria-hidden": "true", text: "↗" }));
}

function badge(text, kind = "") {
  return h("span", { class: `seichi-badge${kind ? ` seichi-badge--${kind}` : ""}`, text });
}

function statusBadge(status) {
  if (status === "fan-probable") return badge("ファン調査による推定", "probable");
  if (status === "confirmed") return badge("確認済み", "confirmed");
  return null;
}

// ---- 【v463 seichi11】場所の種類（何の場所か）の札と説明（本人の依頼 2026-12-24【5】） ----
// 種類は js/seichiSchema.js seichiPlaceRoles が索引を作るときに決める（entry.roles。データの形は変えない）。
// 一覧のカードでは、場所の分類（category）と同じことを言う種類は札にしない（「MV撮影地」の場所に「撮影地」を重ねない）。
// 分類の字で言えていない種類（飲食店の「メンバーが訪れた」・ライブ会場の「コラボ・展示」・日付で決まる「開催予定」など）だけを札にする
const CATEGORY_SAME_ROLE = {
  "mv-location": "filming",
  "shooting-location": "filming",
  "photobook-location": "filming",
  "live-venue": "venue",
  "event-venue": "venue",
  "collab-shop": "collab",
  exhibition: "collab",
  "youtube-location": "visit",
  "tv-location": "visit",
  "sns-place": "visit",
};
// 札の短い言い方（「訪れた場所」は利用者の［✓ 行った］と取り違えないように「メンバーが訪れた」と書く）
const ROLE_BADGE_TEXT = { visit: "メンバーが訪れた", filming: "撮影地", venue: "ライブ・イベント会場", collab: "コラボ・展示", featured: "取り上げられた場所" };
export function roleBadgeText(role) {
  return role?.id === "upcoming" ? role.short : ROLE_BADGE_TEXT[role?.id] ?? "";
}
function roleBadge(role) {
  return h("span", { class: `seichi-badge seichi-badge--role seichi-badge--role-${role.id}`, dataset: { role: role.id }, text: roleBadgeText(role) });
}
// カードの札（分類と同じ種類は除く・2つまで）。roles は entry.roles
export function cardRoleList(entry, { max = 2 } = {}) {
  const same = CATEGORY_SAME_ROLE[entry?.spot?.category];
  return (entry?.roles ?? []).filter((role) => role.id !== same).slice(0, max);
}
function cardRoleBadges(entry, options) {
  return cardRoleList(entry, options).map(roleBadge);
}
// 地図のピンの種類（いちばん前の種類＝予定・コラボを先に。featured は印なし）
export function pinRoleOf(entry) {
  const role = (entry?.roles ?? [])[0];
  return role && SEICHI_PLACE_ROLE_MARKS[role.id] ? role.id : "";
}
// 日付の範囲の文（「2027年1月8日〜1月20日」。1日だけなら「2027年1月10日」）
function roleDateText(items) {
  const dated = (items ?? []).filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(String(item.date ?? "")));
  if (dated.length === 0) return "";
  const first = dated.map((item) => item.date).sort()[0];
  const last = dated.map((item) => (/^\d{4}-\d{2}-\d{2}$/.test(String(item.endDate ?? "")) ? item.endDate : item.date)).sort().pop();
  return first === last ? formatStatusDate(first) : formatStatusRange(first, last);
}
// 詳しい画面の1行の説明（種類ごと。推定・撮影協力だけ・本人の訪問の記録のあるコラボは言い方を変える）
export function placeRoleText(role, roles = []) {
  const base = SEICHI_PLACE_ROLE_TEXTS[role.id] ?? "";
  const estimated = role.estimated ? "（場所はファンの調査による推定です）" : "";
  if (role.id === "upcoming") {
    const date = roleDateText(role.items);
    const when = role.phase === "ongoing" ? `${date ? `${date}。` : ""}今は期間中です。` : `${date ? `${date}（予定）。` : ""}`;
    return `${when}${role.scheduleWord === "出演" ? "これから出演する予定の番組です。日程・内容は公式の発表で確かめてください。" : base}`;
  }
  if (role.id === "collab") {
    const ends = (role.items ?? []).map((item) => item.endDate).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ""))).sort();
    const period = ends.length ? `期間限定（${formatStatusDate(ends[ends.length - 1])}まで）。` : "";
    // 本人の訪問を公式の記録で確かめた場所だけ「訪れた」と言う（コラボの会場というだけでは言わない）
    return hasOfficialVisit(roles)
      ? `${period}コラボ・展示の会場です。メンバーが訪れたことは、別の公式の記録で確かめています（下の「この場所で何があったか」）。`
      : `${period}${base}`;
  }
  if (role.id === "filming" && role.items.length > 0 && role.items.every(isUncertainFilming)) return "撮影協力の欄・取材の記事に名前があります（ここで撮影したかは確かめていません）。";
  return `${base}${estimated}`;
}
function placeRolesBlock(entry) {
  const roles = entry.roles ?? [];
  if (roles.length === 0) return null;
  return h(
    "div",
    { class: "seichi-spot-roles", id: "seichi-spot-roles", role: "group", "aria-label": "この場所の種類" },
    h("p", { class: "seichi-spot-roles-title", text: roles.length > 1 ? `この場所の種類（${roles.length}つ）` : "この場所の種類" }),
    h("ul", { class: "seichi-spot-role-list" }, roles.map((role) => h("li", { class: "seichi-spot-role", dataset: { role: role.id } }, h("span", { class: `seichi-badge seichi-badge--role seichi-badge--role-${role.id}`, text: SEICHI_PLACE_ROLE_LABELS[role.id] }), h("span", { class: "seichi-spot-role-text", text: placeRoleText(role, roles) })))),
  );
}
// 推定の場所の説明（根拠・不確かな理由・場所の精度）の3行。推定でなければ []
function estimateLines(spot, { lead = true } = {}) {
  const info = seichiEstimateInfo(spot);
  if (!info) return [];
  return [
    lead ? h("p", { class: "seichi-estimate-line", dataset: { estimate: "basis" } }, h("b", { text: "根拠：" }), info.basis) : null,
    h("p", { class: "seichi-estimate-line", dataset: { estimate: "uncertainty" } }, h("b", { text: "不確かな理由：" }), info.uncertainty),
    h("p", { class: "seichi-estimate-line", dataset: { estimate: "precision" } }, h("b", { text: "場所の精度：" }), info.precisionLabel),
  ].filter(Boolean);
}

// 【2026-12-03 公開前の直し】「確かめられていること」「まだ確かめられていないこと」（js/seichiSchema.js の SEICHI_CONFIRM_SCOPE_TEXTS）。
// 施設の名前が正しいだけで、撮影の場面・位置まで確かめたと誤解されないようにする
function confirmScopeLines(spot) {
  const scopes = [spot.confirmScope, ...(spot.secondaryScopes ?? [])].filter((scope, index, all) => SEICHI_CONFIRM_SCOPE_TEXTS[scope] && all.indexOf(scope) === index);
  const known = scopes.map((scope) => SEICHI_CONFIRM_SCOPE_TEXTS[scope].known).filter(Boolean);
  const unknown = [...new Set(scopes.map((scope) => SEICHI_CONFIRM_SCOPE_TEXTS[scope].unknown).filter(Boolean))];
  if (spot.precision !== "exact" && !scopes.includes("shot-position") && scopes.some((scope) => scope.startsWith("filmed") || scope === "fan-estimate")) {
    const text = "地図の位置は施設・エリアの代表の地点で、撮影した場所そのものではありません。";
    if (!unknown.includes(text)) unknown.push(text);
  }
  return [
    known.length ? h("p", { class: "seichi-scope-known" }, h("b", { text: "確かめられていること：" }), known.join("")) : null,
    unknown.length ? h("p", { class: "seichi-scope-unknown" }, h("b", { text: "まだ確かめられていないこと：" }), unknown.join("")) : null,
  ];
}

// 【v438 E2】「2018-07」（月まで）・「2018」（年まで）も読める（NaN を出さない）
function formatDate(date) {
  return formatSeichiDate(date);
}

// 所在地：国内「東京都渋谷区」（今までどおり）／海外「フランス・ヴィルパント（パリ近郊）」
function placeText(spot) {
  return spotPlaceText(spot);
}

// ---- 状態（この起動の間だけ。位置はここにしか持たない） ----

const ui = {
  ready: false,
  dataProblem: null,
  index: null,
  store: null,
  callbacks: null,
  elements: null,
  returnScreen: "start",
  tab: "search",
  view: "hub", // さがすの中の見え方（hub ／ results ／ members ／ member ／ works ／ work ／ mvWork）
  showAll: false, // 「すべての聖地を一覧で見る」を押した（条件が無くても結果の一覧を出す）
  viewScroll: {}, // 見え方ごとのスクロールの位置（1つ上へ戻ったときに戻す）
  worksShelf: "mvbook", // MV・作品から探すの、たな（mvbook ／ live ／ media ／ other）
  mvCatalog: null,
  mv: { query: "", status: "all", type: "all", order: "release", shown: 8 }, // MV 図鑑の検索・絞り込み（戻っても保つ）
  mvWorkId: null,
  mvSongId: null, // 【v3】MV（曲）のシーン一覧で見ている曲
  // 【v440 R-05】曲のシーン一覧をどこから開いたか（"works"＝MV 図鑑の一覧から／"mvWork"＝作品のページから）。
  //   ［戻る］は来た所へ戻す（前は一覧から開いても、開いていない作品のページへ行き、一覧へは［戻る］がもう1回要った）。
  //   親の作品へは、画面の中の「〈【作品】…へ」で行ける
  mvSongFrom: "mvWork",
  // 【v437 総点検】ほかの画面（質問AI の案内・最近追加された情報など）から開いた見え方（mvSong ／ mvWork ／ works ／ results）。
  // その見え方のまま［戻る］を押したら、モードの中を1つずつ上がらずに1回で元の画面へ（openSpotFromOutside と同じ）。見え方が変わったら忘れる
  outsideView: null,
  outsideTab: null, // 【v438 UX 直し I-06】ホームの［マイ巡礼］から直接来た（［戻る］1回でホームへ）
  scenes: { ...DEFAULT_SCENE_FILTERS, shown: 20 }, // 【第3段階】場面から探すの絞り込み（戻っても保つ）。【v438】最初は20場面（4G でサムネイルを一度に読みすぎない）
  resultsShown: 60, // 一覧に出しているカードの数（RESULTS_PAGE_SIZE ずつ増える。条件が変わったら戻す）
  workMeta: null,
  moreFiltersOpen: false,
  nearMessage: "",
  mapCluster: null, // 地図の数字のまとまりを押したときの、その中の場所
  mapClusterCenter: null, // 【v437】押したまとまりの位置（一覧を、そこから近い順に並べる）
  mapClusterTotal: 0, // 【v437】押したときの地図の数字（あとで絞り込みが変わって減っても、押した数字と一覧の数の違いを伝える）
  mapClusterShown: 12, // 【v437】まとまりの一覧に出しているカードの数（［もっと見る］で増える。詳細から戻っても保つ）
  mapFittedKey: null,
  mapManualView: 0, // 【v475 seichi】［日本全体］を押した回数（待っている現在地が、押したあとに地図を動かさないように比べる）
  visitPanelOpen: false,
  visitEditId: null, // 【v437】押すだけで記録した行った記録の、日付・メモを直している記録
  myMoreOpen: false,
  myReturnScroll: null, // 【v437】マイ巡礼から一覧を開いたとき、［戻る］で戻る位置（null ならマイ巡礼から来ていない）
  reviewView: null, // 【v437】ふり返りの見方（region ／ work ／ date）。【v437 仕上げ】最初は閉じる（null＝行った数の帯だけ）
  personal: null, // 【v438】自分だけの記録（js/seichiPersonalStore.js）
  dayView: { filter: "all" }, // 【v438】ふり返り → 日付・写真 の切り替え（すべて／公開の聖地／自分だけの記録）
  memoryView: { kind: "all", shown: 5 }, // 【v438】思い出の記録の一覧の切り替え
  reviewWorksShown: 8,
  nearList: null, // 【v437】マイ巡礼の「近くの聖地」（現在地を押したときだけ。モードを出たら忘れる）
  // 【v438】近くの聖地の一覧（さがすの見え方 near）。base：距離をはかる基準（現在地 here、または選んだ登録済みの場所 spot）。
  // メモリーの中だけ（localStorage・IndexedDB に書かない・外へ送らない）。モードを出たら忘れる（forgetPosition）
  near: { base: null, status: "idle", message: "", shown: 20, maxKm: 0, visitOkOnly: false, pickQuery: "", chooserOpen: false, filtersOpen: false },
  resultsFrom: null, // 【v438】一覧（results）をどこから開いたか（"areas"：地域から探す → ［戻る］で地域の一覧へ）
  mapFromNear: false, // 【v438】近くの聖地の一覧から地図へ来た（地図の上に［近い順の一覧へ］を出す）
  mapNearShowAll: false, // 【v438 UX 直し I-04】近くの一覧から来た地図で［すべての聖地を地図に出す］を押した
  pendingNearFit: null, // 【v438】近くの聖地の一覧から地図へ：基準の場所と近い場所が入るように動かす
  nearMyMessage: "",
  guideOpen: false,
  filters: { ...DEFAULT_SEICHI_FILTERS },
  groupBy: "none", // none ／ prefecture ／ work
  origin: null, // 近い順・地図の現在地（押したときだけ。保存しない）
  originMessage: "",
  memberId: "",
  memberIncludeGroupWide: false,
  map: null,
  mapStartPosition: null, // 【v437】地図を開いたときの現在地（地図を動かす・印を出すだけ。保存しない。モードを出たら忘れる）
  mapStartToken: 0,
  // 【v473 back 本人の依頼 §8】「開いたときは現在地から」（v437）を使ってよいか。ホームなどから新しく開いた（openSeichi の reset・モードを出た）ときだけ true。
  //   その開き方で最初に地図の位置を決めたら false（条件を外した・別の地域を見たあとの描き直しでは、現在地へ戻さない。日本の表示まで）
  mapAutoStartPending: true,
  mapStartReason: "",
  mapState: "idle", // idle ／ loading ／ ready ／ error
  mapSelectedId: null,
  pendingFocusSpotId: null,
  spotId: null,
  spotReturnScreen: "seichi",
  // 【v470 係G1】詳細から［戻る］で元の状態へ（端末の中のメモリーだけ。保存しない・送らない）
  //   spotMapView：地図から詳細を開いた直前の地図の中心・ズーム（{ lat, lng, zoom }）。［戻る］でそのまま戻す
  //   pendingMapRestore：［戻る］で聖地の地図へ戻るとき、次の描き直しで戻す地図の位置（描き直したら消す）
  //   spotStack：詳細 → 写真の画面など → 別の詳細 と進んだときの、前の詳細（{ spotId, returnScreen, mapView, scrollY }）。［戻る］で通った順に戻る
  //   spotListAnchor：一覧（さがす・近くの聖地・まとまりの一覧など）から開いたカードの位置（戻ったらそのカードを同じ高さへ）
  //   mapOriginCentered：（v470）地図をその現在地（ui.origin）の位置へ動かし済みか。【v471 resume】では使わない（下の pendingOriginCenter に変えた）
  //   pendingOriginCenter：【v471 resume】利用者が「現在地のまわりを地図で見る」操作をした（マイ巡礼の近くの聖地の［地図で見る］）。
  //     次の地図の描き直しで1回だけ、その現在地へ動かす（v470 の「現在地を取ったあと最初の1回は動かす」はやめた。本人の依頼 §7：ボタンのときだけ）
  spotMapView: null,
  spotListAnchor: null,
  pendingMapRestore: null,
  spotStack: [],
  spotPendingPop: false,
  photoFromDetail: false,
  lastScreen: null,
  mapOriginCentered: null,
  pendingOriginCenter: null,
  checkInMessage: null,
  route: null, // { mode: "edit"|"shared", routeId, name, spotIds, sharedType, unknownCount }
  routeMap: null,
  routeMapState: "idle",
  routeTravelMode: "walking",
  shareBox: null, // 共有の確認を出している所
  recordShare: null, // { selected: Set, includeDates }
  candidates: [],
  candidateMessage: "",
  // 【v442】おまかせ。theme・region・songId：選んだ条件／picks：いま出している場所の id／shown：［ほかの場所］で出した場所（同じ場所をすぐ出さない）／
  // hubPickId：さがすのトップの「今日のおすすめ」（［ほかの場所］を押すまでは日付の種で決まる）。メモリーの中だけ（保存しない）
  omakase: { theme: "today", region: "", songId: "", picks: null, shown: [], hubPickId: null, hubShown: [] },
  omakaseSpots: null,
};

// ---- 初期化 ----

// elements：{ mainContainer, spotContainer, routeContainer, mainBackButton, spotBackButton, routeBackButton }
// callbacks：{ navigate(screenName), playClickSound(), playBackSound(), onScreenChange(listener),
//   テスト用（省略するとブラウザの本物）：store（記録）, storage（絞り込み・タブ・候補を覚える所）, geolocation, navigatorRef,
//   mapsEnabled（false で地図を読み込まない） }
// 【v460 auto9】聖地の登場（ライブなど）の題の「（〜予定）」と、場面の説明の「まだ開催前の…」を日付で言い直した写しを作る。
// 日付は登場の date、最終日はつながるライブ（liveHistory.js）の endDate。日付が無い登場・「予定」の無い題はそのまま
export function withScheduledAppearanceTitles(appearances, today = todayInJapanForStatus()) {
  const liveById = new Map(LIVE_EVENTS.map((live) => [live.id, live]));
  return (appearances ?? []).map((appearance) => {
    const hasTitleSuffix = /予定）$/.test(String(appearance?.title ?? ""));
    const hasScenePhrase = hasBeforePhrase(appearance?.scene);
    if (!hasTitleSuffix && !hasScenePhrase) return appearance;
    const live = appearance.liveId ? liveById.get(appearance.liveId) : null;
    const when = { date: appearance.date ?? null, endDate: live?.endDate ?? appearance.endDate ?? null }; // 【v460 統合】期間のある登場（コラボなど）は登場の endDate も使う（期間中に「日程を過ぎました」と言わない）
    const title = hasTitleSuffix ? describeScheduledTitle(appearance.title, when, today).fullTitle : appearance.title;
    // 【v460 レビュー #4】場面の説明の「まだ開催前の発表済み公演」「（…の予定）」も、日付を過ぎたら言い直す（データは変えない）
    const scene = hasScenePhrase ? rewriteBeforePhrases(appearance.scene, { ...when, kind: "event" }, today) : appearance.scene;
    return title === appearance.title && scene === appearance.scene ? appearance : { ...appearance, title, scene };
  });
}

export function initSeichiScreen(elements, callbacks) {
  ui.elements = elements;
  ui.callbacks = callbacks;
  ui.store = callbacks.store ?? getSharedSeichiStore();
  ui.personal = callbacks.personalStore ?? getSharedPersonalStore();

  // データを確かめてから使う（エラーがあれば何も出さず、そのことを伝える。壊れたデータを訪問先として見せない）
  // 【v437 海外】テストだけ：callbacks.seichiData（{ spots, appearances }）で、仮のデータ（海外の場所を足したもの）を使える
  const spotsData = callbacks.seichiData?.spots ?? SEICHI_SPOTS;
  const appearancesData = callbacks.seichiData?.appearances ?? SEICHI_APPEARANCES;
  const check = validateSeichiData(spotsData, appearancesData, {
    songIds: SONGS.map((song) => song.id),
    memberIds: MEMBERS.map((member) => member.id),
    liveIds: LIVE_EVENTS.map((live) => live.id),
  });
  if (check.errors.length > 0) {
    ui.dataProblem = check.errors;
    console.error("[聖地巡礼] データにエラーがあるため表示しません", check.errors);
    ui.index = buildSeichiIndex({});
  } else {
    // 【v460 auto9】題に固定で書かれた「（開催予定）」を、画面に出すときだけ日付で言い直す（データは変えない。js/releaseStatus.js）
    // 【v463 seichi11】held：一覧から外した場所の名前（前に［行きたい］［✓ 行った］に入れた人の記録に名前を出す）
    ui.index = buildSeichiIndex({ spots: spotsData, appearances: withScheduledAppearanceTitles(appearancesData), songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS, held: callbacks.seichiData?.held ?? SEICHI_HELD_SPOTS });
  }
  // 【v437 海外】海外の場所が1つでもあるときだけ、［すべて・国内・海外］を出す（無ければ画面は今までと同じ）
  ui.hasOverseas = ui.index.entries.some((entry) => entry.overseas);
  // 【v437】地図を開いたときの現在地は、初めは持たない（メモリーだけ・モードを出たら忘れる）
  ui.mapStartPosition = null;
  ui.mapStartToken += 1;

  // 【UX v2】保存された絞り込みは読まない（開いたら、いつも全部の場所から。知らないうちに絞られている状態を作らない）
  ui.filters = { ...DEFAULT_SEICHI_FILTERS };
  ui.tab = "search";
  ui.view = "hub";
  ui.candidates = loadCandidates(safeStorage());
  ui.mvCatalog = null;
  ui.sceneList = null;

  // ［戻る］（端末の戻る・浮く［戻る］も同じボタン）：モードの中で1つ上へ。いちばん上ならホームなどへ
  elements.mainBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    if (goUpInMain()) return;
    callbacks.navigate(ui.returnScreen);
  });
  // ［使い方］（図解のガイド）
  (elements.helpButton ?? document.getElementById("seichi-help-button"))?.addEventListener("click", () => {
    callbacks.playClickSound?.();
    openGuide();
  });
  elements.spotBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    // 【v470 係G1】詳細 → 別の詳細 と進んだときは、前の詳細へ（通った順に戻る）
    if (ui.spotReturnScreen === "seichiSpot" && backToPreviousSpot()) return;
    // 写真の画面などから開いた詳細：その画面へ戻り、その画面からさらに戻ったときに前の詳細を出す（onScreenChange の seichiSpot）
    ui.spotPendingPop = ui.spotStack.length > 0 && ui.spotReturnScreen !== "seichi";
    // 地図から開いた詳細：戻ったら、開く直前の地図の中心・ズーム・選んだピンのまま（現在地を取り直さない。依頼の A）
    ui.pendingMapRestore = ui.spotReturnScreen === "seichi" && ui.tab === "map" && ui.spotMapView ? { ...ui.spotMapView } : null;
    if (ui.spotReturnScreen === "seichi") ui.spotStack = [];
    callbacks.navigate(ui.spotReturnScreen);
    // 【v470 係G1】一覧へ戻ったら、開いたカードの位置に合わせる（数字の位置との差だけ動かす）
    const anchor = ui.spotListAnchor;
    ui.spotListAnchor = null;
    if (ui.spotReturnScreen === "seichi") alignOpenedCard(anchor);
    // 【v440 R-04】一覧へ戻った直後の短い間、戻した位置を見張る（js/scrollKeep.js の holdScrollPosition の説明）
    if (ui.spotReturnScreen === "seichi" && document.body.dataset.screen === "seichi") {
      const { tab, view } = ui;
      holdScrollPosition(window.scrollY, {
        shouldHold: () => document.body.dataset.screen === "seichi" && ui.tab === tab && ui.view === view,
        onRestore: ({ from, to }) => {
          ui.scrollHoldRestores = (ui.scrollHoldRestores ?? 0) + 1;
          console.info(`[聖地巡礼] 詳細から戻った直後に位置が変わったので戻しました（${Math.round(from)} → ${Math.round(to)}）`);
        },
      });
    }
  });
  // 【v439】アプリに戻ってきたとき、近くの聖地の一覧を見ていたら、現在地が変わったかをそっと確かめる（recheckNearQuietly の説明）
  if (!nearVisibilityListening && typeof document !== "undefined") {
    nearVisibilityListening = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && document.body.dataset.screen === "seichi" && ui.tab === "search" && ui.view === "near") recheckNearQuietly();
    });
  }
  elements.routeBackButton?.addEventListener("click", () => {
    callbacks.playBackSound?.();
    callbacks.navigate("seichi");
    renderMain();
  });

  ui.store.onChange(() => {
    if (!ui.ready) return;
    const screen = document.body.dataset.screen;
    if (screen === "seichi") renderActivePanel();
    if (screen === "seichiSpot") renderSpotRecords();
  });
  // 【v438】自分だけの記録が変わった：マイ巡礼を開いているときだけ描き直す（写真の画面から戻ったときは、戻ったときに描き直す）
  ui.personal.onChange(() => {
    if (ui.ready && document.body.dataset.screen === "seichi" && ui.tab === "my") renderActivePanel();
  });
  onSeichiPhotoFeatureChange(() => {
    if (!ui.ready) return;
    if (document.body.dataset.screen === "seichi") renderActivePanel();
    if (document.body.dataset.screen === "seichiSpot" && ui.spotId) renderSpotDetail(ui.spotId);
  });
  // 写真が増えた・消えた：詳細の「この場所の自分の写真：N枚」を数え直す（写真の画面にいる間も、戻ったときのために直しておく）
  onSeichiPhotosChanged(() => {
    if (ui.ready && ui.spotId) refreshSpotPhotoCount(ui.spotId);
  });
  // モードを出たら、位置（近い順・地図の現在地）を忘れる
  callbacks.onScreenChange?.((screenName) => {
    // 【v470 係G1】どの画面から来たか（写真の画面を詳細から開いたか。詳細 → 写真 → 別の詳細 の［戻る］の順に使う）
    const previousScreen = ui.lastScreen;
    ui.lastScreen = screenName;
    if (screenName === "seichiPhoto" && previousScreen !== "seichiPhoto") {
      ui.photoFromDetail = previousScreen === "seichiSpot";
      ui.spotScrollBeforePhoto = ui.photoFromDetail ? window.scrollY : 0;
    }
    if (screenName === "seichiSpot" && ui.spotPendingPop) {
      ui.spotPendingPop = false;
      if (previousScreen !== "seichiSpot") popSpotStack();
    } else if (screenName !== "seichiSpot" && screenName !== "seichiPhoto") {
      // 詳細・写真の画面の外へ出たら、詳細の通り道は終わり
      ui.spotPendingPop = false;
      ui.spotStack = [];
    }
    if (SEICHI_SCREENS.has(screenName)) {
      // トップへ戻ったとき：詳細で変えた「行きたい」などを描き直す（地図は、まだなら作る・大きさを測り直す）
      if (screenName === "seichi" && ui.ready) {
        renderActivePanel();
        if (ui.tab === "map") requestAnimationFrame(() => {
          ui.map?.refreshSize();
          // 【v470 係G1】画面が隠れていた間に地図の大きさが 0 と測られ（iPhone の画面の大きさの変化など）、出した直後に中心がずれたときは、戻した位置へもう一度
          reapplyRestoredMapView();
        });
      }
      if (screenName === "seichiSpot" && ui.ready && ui.spotId) renderSpotRecords();
      if (screenName === "seichiRoute") requestAnimationFrame(() => ui.routeMap?.refreshSize());
      if (screenName === "seichiSpot" && ui.ready && ui.spotId) refreshSpotPhotoCount(ui.spotId);
      return;
    }
    forgetPosition();
    releaseMyThumbUrls();
    ui.spotMapView = null;
    ui.pendingMapRestore = null;
  });

  buildMainSkeleton();
  initPlanner(elements, callbacks);
  ui.ready = true;
}

// 【v470】巡礼プランナー・新着聖地の画面を準備する。画面の入れ物が無い（古いテストなど）ときは何もしない
function initPlanner(elements, callbacks) {
  const container = elements.plannerContainer ?? document.getElementById("seichi-planner-content");
  ui.plannerReady = Boolean(container);
  if (!container) return;
  initSeichiPlannerScreen(
    { container, backButton: elements.plannerBackButton ?? document.getElementById("seichi-planner-back-button"), title: elements.plannerTitle ?? document.getElementById("seichi-planner-title") },
    {
      h,
      put,
      getIndex: () => ui.index,
      store: ui.store,
      storage: safeStorage,
      navigate: (name) => ui.callbacks.navigate(name),
      playClickSound: () => ui.callbacks.playClickSound?.(),
      playBackSound: () => ui.callbacks.playBackSound?.(),
      onScreenChange: callbacks.onScreenChange,
      // 現在地は［現在地から］を押したときだけ（同じ取り方・同じ断られたときの文。保存しない）
      requestPosition: () => requestPositionOnce({ highAccuracy: true, timeout: 15000, maximumAge: 0 }),
      mapsEnabled,
      today: () => callbacks.today?.() ?? todayInJapan(),
      now: () => callbacks.now?.() ?? Date.now(),
      openSpot: (spotId) => openSpot(spotId, { from: "seichiPlanner" }),
      openCandidateForm,
      backToSeichi: ({ tab = null } = {}) => {
        ui.callbacks.navigate("seichi");
        if (tab === "my") ui.tab = "my";
        else {
          ui.tab = "search";
          ui.view = "hub";
        }
        renderMain();
      },
      showShareConfirm,
      appBaseUrl,
      oshiIds: () => {
        const ids = callbacks.oshiIds ? callbacks.oshiIds() : [getMostOshiMemberId(), ...getFavoriteMemberIds()];
        return [...new Set(ids.filter(Boolean))];
      },
    },
  );
}

// 【v470】新着聖地などから「投稿の URL で候補を送る」：マイ巡礼の「そのほか」の候補の欄を開いて、URL の欄へ
export function openCandidateForm() {
  ui.myMoreOpen = true;
  ui.candidateOpen = true;
  ui.tab = "my";
  ui.callbacks.navigate("seichi");
  renderMain();
  const input = document.getElementById("seichi-candidate-url");
  input?.scrollIntoView?.({ block: "center" });
  input?.focus({ preventScroll: true });
  return Boolean(input);
}

// 【v470】マイ巡礼・聖地のトップ・質問AI などから巡礼プランナーを開く
export function openPlanner(options = {}) {
  if (!ui.plannerReady) return false;
  return openSeichiPlanner(options);
}

// 絞り込み・タブ・候補を覚える場所（テストではにせもの〈callbacks.storage〉を使う）
function safeStorage() {
  if (ui.callbacks?.storage) return ui.callbacks.storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// 使い方（図解のガイド）を出す。閉じたあと：［はじめる］なら検索欄へ、［マイ巡礼を見る］ならマイ巡礼へ
function openGuide({ firstTime = false } = {}) {
  const options = {
    storage: safeStorage(),
    playClickSound: ui.callbacks.playClickSound,
    // 【第4段階】使い方の図に、本物の MV のサムネイルと OpenStreetMap の地図（見本は pickGuideSample で1か所にまとめてある）
    sample: pickGuideSample(ui.index),
    realImages: ui.callbacks.guideRealImages !== false,
    onFinish: (action) => {
      ui.guideOpen = false;
      if (action === "my") switchTab("my", { sound: false });
      else if (action === "map") switchTab("map", { sound: false });
      else if (action === "scenes") setSearchView("scenes");
      // 【v438 UX 直し I-05】1枚目の［近くの聖地を探す］：近くの聖地の一覧へ（現在地は押したこの時に1回だけ使う）
      else if (action === "near") {
        ui.tab = "search";
        renderMain();
        openNearView();
      } else if (action === "start") {
        if (ui.tab !== "search" || ui.view !== "hub") {
          ui.tab = "search";
          ui.view = "hub";
          renderMain();
        }
        document.getElementById("seichi-search-input")?.focus({ preventScroll: true });
      }
    },
  };
  ui.guideOpen = true;
  if (firstTime) {
    if (!maybeShowSeichiGuide(options)) ui.guideOpen = false;
  } else showSeichiGuide(options);
}

function forgetPosition() {
  ui.origin = null;
  ui.mapStartPosition = null; // 【v437】地図を開いたときの現在地（メモリーだけ）も忘れる
  ui.mapStartToken = (ui.mapStartToken ?? 0) + 1; // 取りに行っている途中の結果は使わない
  ui.originMessage = "";
  ui.nearList = null; // 【v437】マイ巡礼の「近くの聖地」も忘れる
  ui.nearMyMessage = "";
  // 【v438】近くの聖地の一覧の基準（現在地・選んだ場所）も忘れる（距離の範囲など、位置ではない設定は残す）
  ui.near = { ...ui.near, base: null, status: "idle", message: "", chooserOpen: false, pickQuery: "" };
  ui.pendingNearFit = null;
  ui.pendingOriginCenter = null;
  ui.mapAutoStartPending = true; // 【v473 back】モードを出たので、次に開いたときは「新しく開いた」
  if (ui.filters.sort === "near") ui.filters.sort = "north";
  ui.map?.clearUserPosition();
}

// ---- 入口 ----

// ホーム・共有リンクから開く。returnScreen：［戻る］の行き先
// reset：最初の画面（さがすのトップ・条件なし）から始める（ホームから開いたとき）。
// view："works"（MV・作品から探す。ホームの［MV から探す］）
export function openSeichi({ returnScreen = "start", tab = null, view = null, reset = true } = {}) {
  if (returnScreen && !SEICHI_SCREENS.has(returnScreen)) ui.returnScreen = returnScreen;
  if (reset) {
    ui.filters = { ...DEFAULT_SEICHI_FILTERS };
    ui.view = "hub";
    ui.tab = "search";
    ui.showAll = false;
    ui.viewScroll = {};
    ui.mapCluster = null;
    ui.mapClusterCenter = null;
    ui.mapClusterShown = MAP_CLUSTER_PAGE_SIZE;
    ui.mapSelectedId = null;
    ui.mapFittedKey = null;
    ui.pendingFocusSpotId = null; // 【v437】前に頼んだ「地図でこの場所へ」が残っていると、開いたときに現在地へ動かせないため
    ui.mapAutoStartPending = true; // 【v473 back】新しく開いた：最初の地図は「開いたときは現在地から」（v437）
    ui.nearMessage = "";
    ui.myReturnScroll = null;
    ui.outsideView = null;
    ui.outsideTab = null;
    ui.reviewView = null; // 【v437 仕上げ】開き直したら、ふり返りはまた帯だけ（モードの中では開いた見方を覚える）
    ui.dayView = { filter: "all" };
    ui.memoryView = { kind: "all", shown: 5 };
    ui.omakase = { theme: "today", region: "", songId: "", picks: null, shown: [], hubPickId: null, hubShown: [] };
  }
  if (tab && TABS.some((item) => item.id === tab)) ui.tab = tab;
  if (view === "works") {
    ui.tab = "search";
    ui.view = "works";
    ui.worksShelf = "mvbook";
  }
  // 【v438】ホームの［近くの聖地］から：近くの聖地の一覧を直接開く（現在地を1回だけ使う。断られたら代わりの探し方）
  const openNear = view === "near";
  if (openNear) {
    ui.tab = "search";
    ui.view = "near";
  }
  // 【v438 UX 直し I-06】ホームの小さな入口（近くの聖地・MV から探す・マイ巡礼）から直接来たときは、［戻る］1回でホームへ
  //   （前は見たことのない「さがす」のトップへ行き、ホームへはもう1回［戻る］が要った）。中で別の見え方へ進んだら、今までどおり1つ上へ
  const direct = Boolean(view === "near" || view === "works" || tab === "my");
  if (direct) {
    if (ui.tab === "search") ui.outsideView = ui.view;
    else ui.outsideTab = ui.tab;
  }
  ui.callbacks.navigate("seichi");
  scrollToTopNow();
  renderMain();
  if (openNear && !ui.near.base) startNearLocate();
  // 初めて開いたときだけ、使い方の図を出す（テストでは callbacks.guideEnabled: false で出さない）
  // 【v438 UX 直し I-05】目的の画面へ直接来たとき（近くの聖地・MV から探す・マイ巡礼）は出さない（一覧が出た直後にかぶっていた）。
  //   使い方は上の［使い方］でいつでも開ける。聖地巡礼のトップ（［聖地巡礼する］）から初めて入ったときに出す
  if (ui.callbacks.guideEnabled !== false && !direct) openGuide({ firstTime: true });
}

// 共有リンク（js/seichiShare.js の readSeichiShareFromUrl の結果）を開く
export function openSeichiShared(shared, { returnScreen = "start" } = {}) {
  if (!shared) return false;
  ui.returnScreen = returnScreen;
  if (shared.type === "spot") {
    if (shared.spotIds.length === 0) {
      openSeichi({ returnScreen });
      showMainNotice("共有されたスポットは、このアプリの版では見つかりませんでした（アプリを新しくすると見られることがあります）。");
      return true;
    }
    renderMain();
    openSpot(shared.spotIds[0], { from: "seichi" });
    return true;
  }
  ui.route = { mode: "shared", routeId: null, name: "", spotIds: shared.spotIds, sharedType: shared.type, unknownCount: shared.unknownCount };
  renderMain();
  ui.callbacks.navigate("seichiRoute");
  scrollToTopNow();
  renderRoute();
  return true;
}

export function listSeichiSpotIds() {
  return ui.index ? ui.index.entries.map((entry) => entry.id) : [];
}

// 写真の画面（js/seichiPhotoScreen.js）に渡すスポットのまとめ（画面に出してよい場所だけ。無ければ null）。
// works：作品ごとの名前と、公式の動画・投稿へのリンク（再生位置は確かめてあるときだけ timeLabel）
export function getSeichiSpotSummary(spotId) {
  const entry = ui.index?.byId.get(spotId);
  // 【v463 seichi11】一覧から外した場所：名前と都道府県だけ（作品・場面の再現は出さない）
  const held = entry ? null : ui.index?.heldById?.get(spotId);
  if (held) return { spotId: held.spotId, name: held.name, place: held.prefecture, status: "unverified", held: true, heldNote: held.note, visit: "outside-only", recreatable: false, works: [], memberNames: [] };
  if (!entry) return null;
  const spot = entry.spot;
  return {
    spotId: spot.spotId,
    name: spot.name,
    place: placeText(spot),
    status: spot.status,
    visit: spot.visit, // 【v437 仕上げ】写真の画面で、訪問をおすすめしない場所の比べる・再現を出さないため
    recreatable: canRecreateAtSpot(spot), // 【v437 仕上げ】場面の再現を案内できるか（広い範囲しか分からない場所は案内しない）
    works: entry.appearances.map((item) => {
      const isVideo = (item.kind === "mv" || item.kind === "youtube") && Boolean(item.url);
      return {
        appearanceId: item.appearanceId,
        kind: item.kind,
        kindLabel: SEICHI_KIND_LABELS[item.kind] ?? "",
        title: item.title,
        date: item.date ?? null,
        videoUrl: isVideo ? buildOfficialVideoUrl(item.url, item.timeSeconds) : null,
        timeLabel: isVideo && Number.isInteger(item.timeSeconds) ? formatVideoTime(item.timeSeconds) : "",
        postUrl: item.post?.url ?? null,
        scene: item.scene ?? "",
        sceneTitle: item.sceneTitle ?? null,
        recreate: item.recreate ?? null,
      };
    }),
    memberNames: [...entry.memberIds].map((id) => ui.index.membersById.get(id)?.name).filter(Boolean),
  };
}

// ---- 位置（押したときだけ） ----

function geolocationOf() {
  return ui.callbacks.geolocation ?? (typeof navigator !== "undefined" ? navigator.geolocation : null);
}

// 1回だけ現在地を取る。戻り値：{ lat, lng, accuracy }。失敗したら { error: 文 }
function requestPositionOnce({ highAccuracy = true, timeout = 15000, maximumAge = 0 } = {}) {
  const geolocation = geolocationOf();
  if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
    return Promise.resolve({ error: "この端末・ブラウザでは位置情報を使えません。手動で記録・検索できます。" });
  }
  return new Promise((resolve) => {
    try {
      geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
        (error) => resolve({ error: positionErrorText(error), code: error?.code ?? 0 }),
        { enableHighAccuracy: highAccuracy, timeout, maximumAge },
      );
    } catch {
      resolve({ error: "現在地を取得できませんでした。手動で記録・検索できます。" });
    }
  });
}

export function positionErrorText(error) {
  if (error?.code === 1) return "位置情報の利用が許可されていません。端末やブラウザの設定で許可するか、手動で記録・検索してください。";
  if (error?.code === 3) return "時間内に現在地を取得できませんでした。屋外で少し待ってから、もう一度お試しください。";
  return "現在地を取得できませんでした（電波・端末の設定を確かめてください）。手動でも記録・検索できます。";
}

// ======================================================================
// モードのトップ（2026-12-03 UX v2 で作り直し）
// ======================================================================
// 【なぜ作り直したか（本人の実機の感想）】開いたら使いづらい・どこに何があるか分からない・文字だけでしょぼい・
// 一覧の絞り込み（72か所）が地図に残っていて、知らないうちに 177→72 に絞られていると誤解しやすい。
// 【今の形】タブは3つ：さがす／地図／マイ巡礼（前の「一覧」「メンバー別」は「さがす」の中へ）。
//   さがす … いちばん上に大きな検索欄と例のチップ。その下に4つの入口（地図から・メンバーから・作品から・マイ巡礼）と自分の記録の帯。
//            何かを入れる・選ぶと結果（件数と「絞り込み中：N / 177か所［条件を解除］」）に変わる。
//   地図   … さがすの絞り込みをそのまま使う（使っているときは、上に目立つ帯で出す）
//   マイ巡礼 … 行きたい場所・近くの聖地・行った場所・巡礼のふり返り・巡礼アルバム・巡礼ルート・バックアップ（0件のときは次にすることの案内とボタン）
// 画面の［戻る］（端末の戻る・浮く［戻る］も同じボタン）は「1つ上へ」：地図・マイ巡礼 → さがす、結果・メンバー・作品 → さがすのトップ、トップ → ホーム。

// さがすのタブの中の見え方
//   hub     … トップ（検索欄・例・4つの入口・記録の帯）
//   results … 検索・絞り込みの結果（カードの一覧）
//   members … メンバーを選ぶ
//   member  … 選んだメンバーの聖地（6つの区分）
//   works   … MV・作品から探す（MV 図鑑〈シングル・アルバムの順〉／ライブ・イベント／番組・YouTube／雑誌・SNS・コラボ）
//   work    … 選んだ作品（ライブ・番組など）に出てくる場所
//   mvWork  … MV 図鑑で選んだシングル・アルバム（曲ごとの MV・公式の動画と撮影地）
//   scenes  … 【第3段階】場面から探す（再現）：公式の動画・投稿がある場面の一覧
//   mvSong  … 【v3】MV（曲）のシーン一覧（どの場面がどの場所か → 地図・再現・公式の動画）
//   near    … 【v438】近くの聖地（現在地・選んだ場所から近い順。直線距離。地図を読み込まない）
//   areas   … 【v438】地域から探す（地域 → 都道府県・海外の国 → 一覧）
const SEARCH_VIEWS = new Set(["hub", "results", "members", "member", "works", "work", "mvWork", "mvSong", "scenes", "near", "areas", "omakase"]);
const NEAR_PAGE_SIZE = 20; // 【v438】近くの聖地：最初の20か所＋［もっと見る］（画像は遅延読み込み）
// 【v439】近くの聖地の言葉の決まり
const NEAR_FAR_METERS = 100 * 1000; // いちばん近い場所がこれより遠いと「近くに登録が無い」の一言
const NEAR_ROUGH_ACCURACY_METERS = 1000; // 誤差がこれより大きいと「近い順は目安」
const NEAR_WIDE_CLOSED_WITHIN_METERS = 30 * 1000; // 30km 以内に3か所以上あれば、広い範囲の情報は閉じておく
export const NEAR_MAP_TILE_NOTE = "［地図で見る］を押すと、地図の画像（OpenStreetMap）を、表示する範囲の分だけ取り寄せます。現在地の数字そのものは送りませんが、現在地の周りを表示すると、その周りの画像を取り寄せることになります。一覧だけなら、地図の画像は取り寄せません。";
// 【v438 軽く】1回に出す場面の数 40 → 20（1場面に YouTube のサムネイル1枚。開いた直後に読む画像を半分に。［もっと見る］で次の20）
const SCENES_PAGE_SIZE = 20;
// 一覧に1回で出すカードの数（スポットが数百か所になっても、1回に作る部品を抑える。［もっと見る］で次へ）
const RESULTS_PAGE_SIZE = 60;
// 【v437】地図の数字のまとまりの一覧：最初に出すカードの数（多いときは［もっと見る］。ページのふつうのスクロールで見る）
const MAP_CLUSTER_PAGE_SIZE = 12;

function buildMainSkeleton() {
  const container = ui.elements.mainContainer;
  container.replaceChildren();
  // 【v441】SE（320px）で「探し／て、記録しよう」「記録し／よう」と語の途中で折れたので、決めたまとまりの間だけで折る（文字は前と同じ）
  const lead = h("p", { class: "seichi-lead" });
  ["＝LOVE の", "思い出の場所を", "探して、", "記録しよう"].forEach((part, index) => {
    if (index > 0) lead.append(document.createElement("wbr"));
    lead.append(h("span", { class: "seichi-nobreak", text: part }));
  });
  const notice = h("p", { class: "seichi-notice", id: "seichi-main-notice", role: "status", hidden: true });
  const problem = ui.dataProblem ? h("p", { class: "seichi-notice seichi-notice--warn", text: "聖地のデータに問題が見つかったため、いまは表示していません。アプリを新しくしてから、もう一度開いてください。" }) : null;

  const tablist = h("div", { class: "seichi-tabs", role: "tablist", "aria-label": "聖地巡礼の表示" });
  TABS.forEach((tab) => {
    put(
      tablist,
      h(
        "button",
        {
          class: "seichi-tab",
          type: "button",
          role: "tab",
          id: `seichi-tab-${tab.id}`,
          "aria-controls": `seichi-panel-${tab.id}`,
          dataset: { seichiTab: tab.id },
          onclick: () => {
            ui.myReturnScroll = null; // タブで移ったら「マイ巡礼へ戻る」は忘れる
            switchTab(tab.id);
          },
        },
        iconSvg(tab.icon, "seichi-tab-icon"),
        h("span", { class: "seichi-tab-label", text: tab.label }),
      ),
    );
  });
  // 矢印キーでタブを移る
  tablist.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = TABS.findIndex((tab) => tab.id === ui.tab);
    const next = TABS[(index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    switchTab(next.id);
    container.querySelector(`[data-seichi-tab="${next.id}"]`)?.focus();
  });

  const panels = TABS.map((tab) => h("div", { class: "seichi-panel", role: "tabpanel", id: `seichi-panel-${tab.id}`, "aria-labelledby": `seichi-tab-${tab.id}`, dataset: { seichiPanel: tab.id } }));
  put(container, lead, problem, notice, tablist, ...panels);
  buildSearchPanel(panels[0]);
  buildMapPanel(panels[1]);
}

// トップの上の知らせ（共有リンクが読めなかったときなど。js/seichiEntry.js からも使う）
export function showMainNotice(text) {
  const notice = document.getElementById("seichi-main-notice");
  if (!notice) return;
  notice.textContent = text;
  notice.hidden = !text;
}

// 【v438】一覧（近くの聖地・検索の結果）↔ 地図：さがすへ戻ったら、同じ一覧の同じ位置へ（条件・並びは ui.filters・ui.near のまま）
// 【v440】近くの聖地・検索の結果に加え、MV 図鑑・メンバー・地域・場面などほかの見え方も、地図・マイ巡礼から戻ったら同じ位置へ
//   （前は MV 図鑑を下まで見てから［地図］→［さがす］で、いちばん上に戻った）。
//   ただし、離れている間に見え方が変わった（地図から別の一覧を開いた）ときは上から
const KEEP_SCROLL_VIEWS = new Set(["near", "results"]);
function switchTab(tabId, { sound = true } = {}) {
  if (ui.tab !== tabId && sound) ui.callbacks.playClickSound?.();
  if (ui.tab === "search" && tabId !== "search") {
    ui.viewScroll[ui.view] = window.scrollY;
    ui.leftSearchView = ui.view;
  }
  const sameView = KEEP_SCROLL_VIEWS.has(ui.view) || ui.leftSearchView === ui.view;
  const back = ui.tab !== "search" && tabId === "search" && sameView ? ui.viewScroll[ui.view] ?? 0 : 0;
  // 【v438 UX 直し I-04】近くの聖地の一覧から地図へ（［地図で見る］でも上のタブ［地図］でも）：地図も一覧と同じ場所だけ（条件・距離の範囲を保つ）
  if (tabId === "map" && ui.tab === "search" && ui.view === "near" && ui.near.base) prepareMapFromNear();
  if (tabId !== "map") ui.mapFromNear = false;
  ui.tab = tabId;
  renderMain();
  window.scrollTo(0, back);
}

export function renderMain() {
  if (!ui.ready) return;
  const container = ui.elements.mainContainer;
  container.querySelectorAll("[data-seichi-tab]").forEach((button) => {
    const selected = button.dataset.seichiTab === ui.tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  container.querySelectorAll("[data-seichi-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.seichiPanel !== ui.tab;
  });
  renderActivePanel();
}

function renderActivePanel() {
  if (ui.tab === "map") renderMapPanel();
  else if (ui.tab === "my") renderMyPanel();
  else renderSearchBody();
}

function panelOf(tabId) {
  return ui.elements.mainContainer.querySelector(`[data-seichi-panel="${tabId}"]`);
}

// 一覧と地図で共通の絞り込みの結果
function currentResults() {
  return filterSeichiEntries(ui.index, ui.filters, ui.store, ui.origin);
}

function filtersAreActive() {
  return isSeichiFilterActive(ui.filters);
}

// 画面の［戻る］：モードの中で「1つ上へ」。上が無ければ false（呼び出し側がホームなどへ戻す）
function goUpInMain() {
  if (ui.guideOpen) return false;
  // 【v437 総点検】ほかの画面から開いた見え方のままなら、1回で元の画面へ（false を返すと returnScreen へ移る）
  if (ui.outsideView && ui.tab === "search" && ui.view === ui.outsideView) {
    ui.outsideView = null;
    return false;
  }
  // 【v438 UX 直し I-06】ホームの［マイ巡礼］から来て、マイ巡礼のままなら、1回でホームへ
  if (ui.outsideTab && ui.tab === ui.outsideTab) {
    ui.outsideTab = null;
    return false;
  }
  // 【v437】マイ巡礼（ふり返りの都道府県・作品・まだ行っていない場所）から開いた一覧は、［戻る］でマイ巡礼の同じ位置へ
  if (ui.tab === "search" && ui.myReturnScroll !== null && (ui.view === "results" || ui.view === "work")) {
    const y = ui.myReturnScroll;
    ui.myReturnScroll = null;
    resetFilters({ render: false });
    ui.view = "hub";
    ui.showAll = false;
    switchTab("my", { sound: false });
    window.scrollTo(0, y);
    return true;
  }
  if (ui.tab !== "search") {
    switchTab("search", { sound: false });
    return true;
  }
  if (ui.view === "member") {
    setSearchView("members", { restore: true });
    return true;
  }
  if (ui.view === "mvSong") {
    setSearchView(ui.mvSongFrom === "works" ? "works" : "mvWork", { restore: true });
    return true;
  }
  if (ui.view === "work" || ui.view === "mvWork") {
    setSearchView("works", { restore: true });
    return true;
  }
  // 【v438】地域から探す → 一覧：［戻る］で地域の一覧へ
  if (ui.view === "results" && ui.resultsFrom === "areas") {
    resetFilters({ render: false });
    setSearchView("areas", { restore: true });
    return true;
  }
  if (ui.view !== "hub") {
    resetFilters({ render: false });
    setSearchView("hub", { restore: true });
    return true;
  }
  return false;
}

// さがすの見え方を変える。restore：1つ上へ戻るとき、前にその見え方で見ていた位置（スクロール）へ戻す
function setSearchView(view, { restore = false } = {}) {
  // 【v437 総点検】ほかの画面から開いた見え方から別の見え方へ移ったら、ふつうの［戻る］（1つずつ上へ）に戻す
  if (ui.outsideView && view !== ui.outsideView) ui.outsideView = null;
  if (ui.tab === "search") ui.viewScroll[ui.view] = window.scrollY;
  if (!restore) ui.resultsShown = RESULTS_PAGE_SIZE;
  ui.view = SEARCH_VIEWS.has(view) ? view : "hub";
  if (ui.view === "hub") ui.showAll = false;
  // 【v437】一覧・作品以外へ移ったら「［戻る］でマイ巡礼へ」は忘れる（あとで別の一覧を開いたとき、古い戻り先を使わない）
  if (ui.view !== "results" && ui.view !== "work") ui.myReturnScroll = null;
  if (ui.view !== "results") ui.resultsFrom = null;
  if (ui.view === "members" || ui.view === "works") {
    // 選び直す画面では、前に選んだメンバー・作品の絞り込みを外す（知らないうちに絞られたままにしない）
    ui.filters.memberId = "";
    ui.filters.workKey = "";
    ui.filters.spotIds = [];
    ui.filters.spotSetLabel = "";
    ui.filters.includeGroupWide = false;
  }
  if (ui.tab !== "search") ui.tab = "search";
  renderMain();
  window.scrollTo(0, restore ? ui.viewScroll[ui.view] ?? 0 : 0);
}

// ---- 絞り込み中の帯（一覧・地図で同じもの）。知らないうちに絞られている状態を作らない ----
function filterBanner({ where = "list" } = {}) {
  const total = ui.index.entries.length;
  const results = currentResults();
  if (!filtersAreActive()) {
    return h("div", { class: "seichi-filter-banner is-all", role: "status", dataset: { filterBanner: where } }, h("p", { class: "seichi-filter-banner-count" }, h("b", { text: `${total}か所` }), "　", h("span", { class: "seichi-phrase", text: "すべての聖地を表示しています" })));
  }
  const labels = describeSeichiFilters(ui.filters, ui.index);
  return h(
    "div",
    { class: "seichi-filter-banner", role: "status", dataset: { filterBanner: where } },
    h("p", { class: "seichi-filter-banner-count" }, h("span", { class: "seichi-filter-banner-label", text: "絞り込み中" }), h("b", { text: `${results.length}` }), ` / ${total}か所`),
    labels.length ? h("p", { class: "seichi-filter-banner-conditions" }, labels.map((label) => h("span", { class: "seichi-filter-chip", text: noBreakOr(label) }))) : null,
    h("button", {
      class: "seichi-button seichi-button--small seichi-button--ghost seichi-filter-clear",
      type: "button",
      id: where === "map" ? "seichi-map-clear-filters" : "seichi-clear-filters",
      text: "条件を解除",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        resetFilters({ render: false });
        // 条件を外したら、すべての場所を出す（さがすでは「すべての聖地」の一覧、地図ではすべてのピン）
        if (ui.tab === "search") {
          ui.view = "results";
          ui.showAll = true;
        }
        renderMain();
      },
    }),
  );
}

// 【v444 filters】「または」の途中（また｜は）で折れないように、字の間に折らない印（U+2060）を入れる（見た目の字は同じ）
// 【v446 verify】「本人SNS」も途中（本｜人SNS）で折れないように（SE で「MV・写真集の撮影地 または 本人SNS・訪問地（X の投稿）」のとき）
function noBreakOr(label) {
  return String(label).replace(/ または /g, " ま⁠た⁠は ").replace(/本人SNS/g, "本⁠人⁠SNS");
}

function resetFilters({ render = true } = {}) {
  const keepNear = ui.filters.sort === "near" && ui.origin;
  ui.filters = { ...DEFAULT_SEICHI_FILTERS, sort: keepNear ? "near" : "north" };
  ui.groupBy = "none";
  const input = document.getElementById("seichi-search-input");
  if (input) input.value = "";
  if (render) renderActivePanel();
}

// ======================================================================
// さがす
// ======================================================================

function buildSearchPanel(panel) {
  const input = h("input", {
    id: "seichi-search-input",
    class: "seichi-search-input",
    type: "search",
    // 【v441】SE では「…メンバーで探」で切れていた。「探す」は横の虫めがねで分かるので、欄には何で探せるかだけ
    placeholder: "場所・曲名・メンバー",
    "aria-label": "聖地を検索（場所の名前・曲名・メンバー名・ライブ名など）",
    autocomplete: "off",
    enterkeyhint: "search",
    value: ui.filters.query,
  });
  input.addEventListener("input", () => {
    ui.filters.query = input.value;
    ui.resultsShown = RESULTS_PAGE_SIZE;
    if (input.value.trim() && (ui.view === "hub" || ui.view === "members" || ui.view === "works")) {
      ui.view = "results";
    }
    renderSearchBody();
  });
  // 「検索」キー：キーボードを閉じて結果を見やすく
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  const clear = h(
    "button",
    {
      class: "seichi-search-clear",
      type: "button",
      id: "seichi-search-clear",
      "aria-label": "検索の言葉を消す",
      onclick: () => {
        ui.filters.query = "";
        input.value = "";
        renderSearchBody();
        input.focus();
      },
    },
    iconSvg("close"),
  );
  const field = h("div", { class: "seichi-search-field" }, iconSvg("search", "seichi-search-icon"), input, clear);
  const examples = h("div", { class: "seichi-examples", id: "seichi-examples" }, h("span", { class: "seichi-examples-label", text: "例：" }));
  SEICHI_SEARCH_EXAMPLES.forEach((word) => {
    put(
      examples,
      h("button", {
        class: "seichi-example-chip",
        type: "button",
        dataset: { example: word },
        text: word,
        onclick: () => {
          ui.callbacks.playClickSound?.();
          ui.filters = { ...DEFAULT_SEICHI_FILTERS, query: word };
          input.value = word;
          ui.view = "results";
          renderSearchBody();
          scrollToTopNow();
        },
      }),
    );
  });
  // 【v438】浮く［戻る］（js/floatingBack.js）を検索欄の上に重ねない（本人の iPhone：少し下げると［戻る］が検索欄に重なった）。
  // 印の付いた所に札がかかる間は札を出さない今の仕組みを使う（共通の［戻る］の作りの直しは別の担当）
  put(panel, h("div", { class: "seichi-search-box" }, field, examples), h("div", { class: "seichi-search-body", id: "seichi-search-body" }));
}

function renderSearchBody() {
  const panel = panelOf("search");
  const body = document.getElementById("seichi-search-body");
  if (!panel || !body || panel.hidden) return;
  const input = document.getElementById("seichi-search-input");
  if (input && input.value !== ui.filters.query) input.value = ui.filters.query;
  // 結果の画面で、条件が何も無く「すべて見る」でもなければ、トップに戻す（検索の言葉を消したときなど）
  if (ui.view === "results" && !filtersAreActive() && !ui.showAll) ui.view = "hub";
  const clear = document.getElementById("seichi-search-clear");
  if (clear) clear.hidden = !ui.filters.query;
  const examples = document.getElementById("seichi-examples");
  if (examples) examples.hidden = ui.view !== "hub";
  // MV・作品から探すの中では、MV 図鑑の中の検索欄を使う（上の場所の検索欄は隠す。2つの検索欄を同時に見せない）
  const searchBox = panel.querySelector(".seichi-search-box");
  // 【v438】近くの聖地・地域から探すも、上の検索欄を隠す（近くの聖地には基準の場所を選ぶ欄がある。2つの入力欄を同時に見せない）
  if (searchBox) searchBox.hidden = ["works", "mvWork", "mvSong", "work", "scenes", "near", "areas", "omakase"].includes(ui.view);
  panel.dataset.view = ui.view;
  // 【v440】同じ見え方のまま作り直すとき（♡・絞り込み・詳細から戻ったときなど）は、見ていたカードを同じ位置に保つ
  //   （iPhone の WebKit は、見えている要素が入れ替わるとスクロール位置を保たず上へ飛ぶ。js/scrollKeep.js）。
  //   見え方が変わるとき（別の一覧へ移る）は保たない＝呼び出し側が上から出す・前の位置へ戻す
  const view = ui.view;
  const anchor = body.dataset.renderedView === view && body.childElementCount > 0 ? captureScrollAnchor(body) : null;
  body.replaceChildren();
  body.dataset.renderedView = view;
  drawSearchView(body);
  // 描く途中で別の見え方へ移った（作品が見つからず一覧へ戻したなど）ときは、移った先の位置のままにする
  if (ui.view === view && body.dataset.renderedView === view) restoreScrollAnchor(anchor);
}

function drawSearchView(body) {
  if (ui.view === "members") renderMembersView(body);
  else if (ui.view === "member") renderMemberView(body);
  else if (ui.view === "works") renderWorksView(body);
  else if (ui.view === "work") renderWorkView(body);
  else if (ui.view === "mvWork") renderMvWorkView(body);
  else if (ui.view === "mvSong") renderMvSongView(body);
  else if (ui.view === "scenes") renderScenesView(body);
  else if (ui.view === "near") renderNearView(body);
  else if (ui.view === "areas") renderAreasView(body);
  else if (ui.view === "results") renderResultsView(body);
  else if (ui.view === "omakase") renderOmakaseView(body);
  else renderHubView(body);
}

// 1つ上へ戻る小さなボタン（画面の中。左上の［戻る］と同じ動き）
function upLink(text, onClick) {
  return h("button", { class: "seichi-up-link", type: "button", onclick: () => { ui.callbacks.playBackSound?.(); onClick(); } }, iconSvg("back", "seichi-up-icon"), h("span", { text }));
}

// ---- トップ ----
// 【v438 本人の iPhone の意見・ChatGPT の追加指示 2】いちばん使うのは「現在地から近い聖地を、写真つきの一覧で見る」。
//   ［近くの聖地を探す］を検索欄のすぐ下に、いちばん目立つ形で（スクロールしなくても見える）。
//   探し方は4つの同じ大きさのタイル（MV・作品から／メンバーから／地域から／すべての聖地）。
//   同じ所へ行く入口を重ねない：前の［地図から探す］は上のタブ［地図］と、［マイ巡礼］はタブと「自分の記録」の帯と同じだったのでタイルをやめた。
//   ［場面を再現する］は大きな入口から小さな1行に（場面の一覧と絞り込みは残す。場所の詳細・MV 図鑑の場面からも再現できる）。
//   前のいちばん目立つ［MV・作品から探す］（YouTube のサムネイル3枚）は、ほかと同じタイルに（開いた直後に読む画像を減らす）。
function renderHubView(body) {
  const total = ui.index.entries.length;
  const near = h(
    "button",
    { class: "seichi-near-hero", type: "button", id: "seichi-hub-near", dataset: { tile: "near" }, onclick: () => { ui.callbacks.playClickSound?.(); openNearView(); } },
    h("span", { class: "seichi-near-hero-icon", "aria-hidden": "true" }, iconSvg("locate", "seichi-near-hero-svg")),
    h("span", { class: "seichi-near-hero-text" }, h("b", { text: "近くの聖地を探す" }), h("small", { text: "現在地から近い順に、写真つきで" })),
    iconSvg("chevron", "seichi-chevron-icon seichi-near-hero-chevron"),
  );
  const tiles = h("div", { class: "seichi-tiles", role: "group", "aria-label": "探し方を選ぶ" });
  const tile = (id, icon, title, sub, onClick, extra = {}) =>
    h(
      "button",
      { class: `seichi-tile seichi-tile--${id}`, type: "button", dataset: { tile: id }, ...extra, onclick: () => { ui.callbacks.playClickSound?.(); onClick(); } },
      h("span", { class: "seichi-tile-art" }, iconSvg(icon, "seichi-tile-icon")),
      h("span", { class: "seichi-tile-text" }, h("b", { text: title }), h("small", { text: sub })),
    );
  const overseas = ui.hasOverseas ? `・うち海外 ${countByScope(ui.index.entries).overseas}` : "";
  put(
    tiles,
    tile("mvbook", "play", "MV・作品から", `撮影地のある曲 ${mvCatalog().locatedSongCount}`, openMvBook, { id: "seichi-mv-hero" }),
    tile("members", "people", "メンバーから", "推しのゆかりの場所", () => setSearchView("members")),
    tile("areas", "map", "地域から", ui.hasOverseas ? "都道府県・海外" : "都道府県から", () => setSearchView("areas")),
    tile(
      "all",
      "list",
      "すべての聖地",
      `${total}か所${overseas}`,
      () => {
        ui.showAll = true;
        ui.view = "results";
        renderSearchBody();
        scrollToTopNow();
      },
      { id: "seichi-show-all" },
    ),
  );
  const scenes = h(
    "button",
    { class: "seichi-hub-link", type: "button", id: "seichi-hub-scenes", dataset: { tile: "scenes" }, onclick: () => { ui.callbacks.playClickSound?.(); setSearchView("scenes"); } },
    iconSvg("camera", "seichi-hub-link-icon"),
    h("span", { class: "seichi-hub-link-text" }, h("b", { text: "動画の場面を再現する" }), h("small", { text: `同じ場所・同じ構図で撮る（${sceneList().length}場面）` })),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
  // 【v438 統合】アプリに載っていない場所でも写真を残せる入口（写真だけ残す・自由に比べる・自分だけの聖地）。
  //   ホームは［近くの聖地を探す］をいちばん目立たせたいので、場所を取らない1行（押すと3つを選ぶ画面）。マイ巡礼の中には3つの入口がそのままある
  //   見た目は［動画の場面を再現する］と同じ1行。写真の仕組みが読めるまでは押せない（読めたら onSeichiPhotoFeatureChange で描き直す）
  const photoFeature = getSeichiPhotoFeature();
  const memoryReady = typeof photoFeature?.openMemory === "function";
  const memory = h(
    "button",
    { class: "seichi-hub-link", type: "button", id: "seichi-hub-memory", dataset: { tile: "memory" }, disabled: !memoryReady, onclick: () => { ui.callbacks.playClickSound?.(); photoFeature.openMemory("memory-start"); } },
    iconSvg("photo", "seichi-hub-link-icon"),
    h("span", { class: "seichi-hub-link-text" }, h("b", { text: "思い出を残す" }), h("small", { text: memoryReady ? "載っていない場所でも、写真だけ・自分だけの聖地" : "準備中" })),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
  put(body, near, plannerEntries(), tiles, hubOmakase(), scenes, memory, recordStrip(), aboutDetails());
}

// 【v470】［近くの聖地を探す］のすぐ下：巡礼プランナー（大きめの入口1つ）と新着聖地（小さな1行）。
// 今の入口の順番・動きは変えない（間に足すだけ）。プランナーの画面が無いとき（入れ物の無いテストなど）は出さない
function plannerEntries() {
  if (!ui.plannerReady) return null;
  const planner = h(
    "button",
    { class: "seichi-planner-hero", type: "button", id: "seichi-hub-planner", dataset: { tile: "planner" }, onclick: () => { ui.callbacks.playClickSound?.(); openPlanner({ view: "form" }); } },
    h("span", { class: "seichi-planner-hero-icon", "aria-hidden": "true" }, iconSvg("route", "seichi-planner-hero-svg")),
    h("span", { class: "seichi-planner-hero-text" }, h("b", { text: "巡礼プランナー" }), h("small", { text: "時間と場所から、回る順番を作る" })),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
  const feed = h(
    "button",
    { class: "seichi-hub-link seichi-hub-link--new", type: "button", id: "seichi-hub-new", dataset: { tile: "new" }, onclick: () => { ui.callbacks.playClickSound?.(); openPlanner({ view: "feed" }); } },
    iconSvg("sparkle", "seichi-hub-link-icon"),
    h("span", { class: "seichi-hub-link-text" }, h("b", { text: "新着聖地" }), h("small", { text: "最近登録した場所・最近の投稿" })),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
  return h("div", { class: "seichi-planner-entries" }, resumeCard(), planner, feed, savedPlansLink());
}

// 【v473 planner 本人の依頼 §7】「未開始のプランは『保存したプラン』として見られれば十分」「巡礼を開始した未完了のプランは『続きから』と区別」。
//   保存したプラン（プランナーで作って保存したもの。巡礼の途中のプランは上のカードに出るので数えない＝同じプランを2か所に出さない）があるときだけ、
//   新着聖地の下に1行（［近くの聖地を探す］・巡礼プランナー・新着聖地の位置は変えない。無いときは何も出さない）。押すと保存したプランの一覧（プランナーの画面の中）
function savedPlansLink() {
  const { items } = savedPlannerPlans({ routes: ui.store.routes(), storage: safeStorage(), isKnownSpot: (id) => ui.index.byId.has(id) });
  if (items.length === 0) return null;
  return h(
    "button",
    { class: "seichi-hub-link seichi-hub-link--saved", type: "button", id: "seichi-hub-saved", dataset: { entry: "saved-plans", count: String(items.length) }, onclick: () => { ui.callbacks.playClickSound?.(); openPlanner({ view: "saved" }); } },
    iconSvg("route", "seichi-hub-link-icon"),
    h("span", { class: "seichi-hub-link-text" }, h("b", { text: "保存したプラン" }), h("small", { id: "seichi-hub-saved-count", text: `${items.length}件・開くと巡礼を始められます` })),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
}

// 前の日以前に始めたプランだけ「・12月27日に開始」を付ける（何日も前の巡礼が残っていると分かるように。今日始めたものは付けない）
function resumeStartedText(startedAt) {
  if (!Number.isFinite(startedAt) || startedAt <= 0) return "";
  const started = todayInJapan(new Date(startedAt));
  const today = ui.callbacks.today?.() ?? todayInJapan();
  if (started >= today) return "";
  return `・${Number(started.slice(5, 7))}月${Number(started.slice(8, 10))}日に開始`;
}

// 【v471 resume 本人の依頼 §6】未完了の巡礼プラン（巡礼中で、まだ行っていない・飛ばしていない場所が残っている）があるときだけ、
//   巡礼プランナーの入口のすぐ上に小さなカード：プラン名・行った件数／全体の件数・［巡礼の続きを見る］（巡礼中の画面をすぐ開く）。
//   未完了が無い（始めていない・全部回った・［巡礼を終える］を押した・プランを消した）ときは何も出さない（場所を取らない）。
//   読むのは端末の進み具合（場所の id と時刻だけ。js/seichiPlannerRun.js）と保存したプランの名前だけ。現在地は使わない
function resumeCard() {
  const info = resumeCardInfo({ storage: safeStorage(), getRoute: (routeId) => ui.store.getRoute(routeId), isKnownSpot: (id) => ui.index.byId.has(id) });
  if (!info) return null;
  return h(
    "section",
    { class: "seichi-resume-card", id: "seichi-hub-resume", dataset: { routeId: info.routeId }, "aria-label": "巡礼の続き" },
    h("p", { class: "seichi-resume-label", text: "巡礼の途中のプラン" }),
    h("p", { class: "seichi-resume-name", id: "seichi-hub-resume-name", text: info.name }),
    h("p", { class: "seichi-resume-count", id: "seichi-hub-resume-count", text: `行った ${info.done}／${info.total}か所${info.skipped > 0 ? `（飛ばした ${info.skipped}か所）` : ""}${resumeStartedText(info.startedAt)}` }),
    h("button", {
      class: "seichi-button seichi-resume-button",
      type: "button",
      id: "seichi-hub-resume-open",
      text: "巡礼の続きを見る",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        openPlanner({ routeId: info.routeId, from: "resume" });
      },
    }),
  );
}

// ======================================================================
// 【v442】おまかせ（本人の依頼 6章「おまかせ聖地紹介」）
// ======================================================================
// さがすのトップ：「今日のおすすめ」1か所（その日のあいだは同じ。［ほかの場所］で毎回ちがう場所）＋［条件を選んでおまかせ］。
// 条件の画面（見え方 omakase）：テーマ（おまかせ・推しメン・まだ行っていない・写真が充実）×地域×曲で3か所。［ほかの3か所］で選び直す。
// 選び方は js/seichiOmakase.js → js/seichiPick.js（質問AI のおすすめと同じ点と選び方）。
// 推しメン・行きたい・行った記録はこの端末の中から読んで使うだけ（保存しない・外へ送らない）。現在地は使わない。

// 場所の写真の充実度（0：場所の写真なし／1：写真あり／2：＝LOVE の場面の場所に近い写真あり）
function omakasePhotoLevel(spotId) {
  const photo = spotPhotoOf(spotId);
  if (!photo) return 0;
  return photo.sceneMatch ? 2 : 1;
}

function omakaseSpots() {
  if (!ui.omakaseSpots || ui.omakaseSpots.index !== ui.index) {
    ui.omakaseSpots = { index: ui.index, list: ui.index.entries.map((entry) => omakaseSpotOf(entry, omakasePhotoLevel)) };
  }
  return ui.omakaseSpots.list;
}

// この端末の推しメン（最推しを先に）・行きたい・行った記録（読むだけ。読めなければ空）
function omakaseDevice() {
  let oshiIds = [];
  try {
    oshiIds = [getMostOshiMemberId(), ...getFavoriteMemberIds()].filter((id, index, list) => id && ui.index.membersById.has(id) && list.indexOf(id) === index);
  } catch {
    oshiIds = [];
  }
  return { oshiIds, wish: new Set(ui.store.wishedSpotIds()), visited: new Set(ui.store.visitedSpotIds()) };
}

function omakaseMemberName(id) {
  return ui.index.membersById.get(id)?.name ?? "";
}

function omakaseRandom() {
  return typeof ui.callbacks?.random === "function" ? ui.callbacks.random : Math.random;
}

// さがすのトップの「今日のおすすめ」（1か所）。選んだ場所は覚える（♡ を押して点が変わっても入れ替わらない）
function hubOmakasePick({ next = false } = {}) {
  const spots = omakaseSpots();
  const device = omakaseDevice();
  const state = ui.omakase;
  if (!next && state.hubPickId && ui.index.byId.has(state.hubPickId)) {
    const spot = spots.find((item) => item.spotId === state.hubPickId);
    if (spot) return { spot, result: pickOmakase([spot], { device, memberName: omakaseMemberName, count: 1 }) };
  }
  const random = next ? omakaseRandom() : todaySeed(todayInJapan());
  const result = pickOmakase(spots, { theme: "today", device, exclude: next ? state.hubShown : [], random, count: 1, memberName: omakaseMemberName });
  const pick = result.picks[0] ?? null;
  if (!pick) return null;
  state.hubPickId = pick.spot.spotId;
  state.hubShown = [...new Set([...state.hubShown, pick.spot.spotId])].slice(-30);
  return { spot: pick.spot, result };
}

// 「・」の後ろだけで折る（SE で「まだ行って／いない」と語の途中で折れないように。字は同じ）
function dotPhrased(tag, text) {
  const element = h(tag, {});
  splitAfterDot(text).forEach((part, index) => {
    if (index > 0) element.append(document.createElement("wbr"));
    element.append(h("span", { class: "seichi-nobreak", text: part }));
  });
  return element;
}

function omakaseReasonLine(reason, id = null) {
  return h("p", { class: "seichi-omakase-reason", id, text: reason });
}

function hubOmakase() {
  const picked = hubOmakasePick();
  if (!picked) return null;
  const box = h("section", { class: "seichi-omakase-hub", id: "seichi-omakase-hub", "aria-labelledby": "seichi-omakase-hub-title" });
  const draw = (now) => {
    if (!now) return;
    const reason = now.result.picks[0]?.reason ?? "";
    box.replaceChildren(
      h(
        "div",
        { class: "seichi-omakase-head" },
        h("h3", { class: "seichi-omakase-title", id: "seichi-omakase-hub-title", text: "今日のおすすめ" }),
        h("button", {
          class: "seichi-text-button seichi-omakase-next",
          type: "button",
          id: "seichi-omakase-hub-next",
          text: "ほかの場所",
          "aria-label": "ほかのおすすめの場所にする",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            draw(hubOmakasePick({ next: true }));
          },
        }),
      ),
      spotCard(now.spot.entry),
      omakaseReasonLine(reason, "seichi-omakase-hub-reason"),
      h(
        "button",
        {
          class: "seichi-omakase-more",
          type: "button",
          id: "seichi-omakase-open",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.omakase.picks = null;
            setSearchView("omakase");
          },
        },
        h("span", { class: "seichi-omakase-more-text" }, h("b", { text: "条件を選んでおまかせ" }), dotPhrased("small", "推しメン・まだ行っていない・写真・地域・曲")),
        iconSvg("chevron", "seichi-chevron-icon"),
      ),
    );
  };
  draw(picked);
  return box;
}

function renderOmakaseView(body) {
  const state = ui.omakase;
  if (!OMAKASE_THEME_IDS.has(state.theme)) state.theme = "today";
  const spots = omakaseSpots();
  const device = omakaseDevice();
  const regions = omakaseRegionOptions(spots, REGIONS);
  if (state.region && !regions.includes(state.region)) state.region = "";
  const songs = omakaseSongOptions(spots, SONGS);
  if (state.songId && !songs.some((song) => song.id === state.songId)) state.songId = "";
  const choose = ({ next = false } = {}) => {
    const exclude = next ? state.shown : [];
    const result = pickOmakase(spots, { theme: state.theme, region: state.region, songId: state.songId || null, device, exclude, random: omakaseRandom(), count: 3, memberName: omakaseMemberName });
    state.picks = result;
    const ids = result.picks.map((pick) => pick.spot.spotId);
    state.shown = next ? [...new Set([...state.shown, ...ids])] : ids;
    // 全部出し終えたら最初から（同じ場所が続かないように、いま出した分だけ覚える）
    if (result.poolCount > 0 && state.shown.length >= result.poolCount) state.shown = ids;
  };
  const redraw = () => {
    choose();
    renderSearchBody();
  };
  if (!state.picks) choose();
  const themeChips = h(
    "div",
    { class: "seichi-chips seichi-omakase-themes", role: "group", "aria-label": "おまかせのテーマ", id: "seichi-omakase-themes" },
    OMAKASE_THEMES.map((theme) =>
      h("button", {
        class: "seichi-chip",
        type: "button",
        dataset: { omakaseTheme: theme.id },
        "aria-pressed": String(state.theme === theme.id),
        text: theme.id === "oshi" && device.oshiIds.length ? `推しメン（${omakaseMemberName(device.oshiIds[0])}${device.oshiIds.length > 1 ? " ほか" : ""}）` : theme.label,
        onclick: () => {
          ui.callbacks.playClickSound?.();
          state.theme = theme.id;
          redraw();
        },
      }),
    ),
  );
  const fields = h(
    "div",
    { class: "seichi-field-grid seichi-omakase-fields" },
    selectField("seichi-omakase-region", "地域", [["", "全国"], ...regions.map((name) => [name, name])], state.region, (value) => {
      state.region = value;
      redraw();
    }),
    selectField("seichi-omakase-song", "曲", [["", "すべての曲"], ...songs.map((song) => [song.id, song.title])], state.songId, (value) => {
      state.songId = value;
      redraw();
    }),
  );
  put(
    body,
    upLink("さがすのトップへ", () => setSearchView("hub", { restore: true })),
    h("h3", { class: "seichi-omakase-view-title", id: "seichi-omakase-view-title", text: "おまかせで選ぶ" }),
    themeChips,
    fields,
  );
  const result = state.picks;
  const list = h("div", { class: "seichi-results seichi-omakase-list", id: "seichi-omakase-list" });
  put(body, list);
  if (!result || result.picks.length === 0) {
    const empty = result?.empty;
    put(
      list,
      h(
        "div",
        { class: "seichi-empty-box", id: "seichi-omakase-empty", dataset: { empty: empty ?? "none" } },
        h("p", {
          class: "seichi-empty",
          text: empty === "oshi-unset" ? "推しメンがまだ登録されていません。" : empty === "all-visited" ? "この条件の場所には、全部行った記録があります。" : "この条件に合う場所はありません。",
        }),
        h("p", {
          class: "seichi-note",
          text:
            empty === "oshi-unset"
              ? "推しメンは、ホームのいちばん上の推しの名前（未登録なら「推しメンを登録しよう」）から登録できます。登録しなくても、［メンバーから］でメンバーを選んで探せます。"
              : "地域・曲を「全国」「すべての曲」に戻すと見つかることがあります（訪問をおすすめしない場所・閉店した場所は、おまかせに出しません）。",
        }),
        empty === "oshi-unset"
          ? h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-omakase-to-members", text: "メンバーから探す", onclick: () => { ui.callbacks.playClickSound?.(); setSearchView("members"); } })
          : null,
      ),
    );
    return;
  }
  result.picks.forEach((pick) => put(list, h("div", { class: "seichi-omakase-item", dataset: { spotId: pick.spot.spotId } }, spotCard(pick.spot.entry), omakaseReasonLine(pick.reason))));
  const only = result.poolCount <= result.picks.length;
  put(
    body,
    h(
      "div",
      { class: "seichi-omakase-actions" },
      h(
        "button",
        {
          class: "seichi-button seichi-button--small seichi-button--ghost",
          type: "button",
          id: "seichi-omakase-next",
          disabled: only,
          onclick: () => {
            ui.callbacks.playClickSound?.();
            choose({ next: true });
            renderSearchBody();
            document.getElementById("seichi-omakase-themes")?.scrollIntoView?.({ block: "start" });
          },
        },
        only ? `この条件は${result.poolCount}か所だけです` : "ほかの3か所",
      ),
    ),
    h("p", {
      class: "seichi-note seichi-omakase-how",
      id: "seichi-omakase-how",
      text: `${result.poolCount}か所から選んでいます。確認済みの場所・♡ 行きたいの場所${device.oshiIds.length ? "・推しメンゆかりの場所" : ""}を少し優先し、行った場所は後回しにします（推定の場所も入ります。質問AI の「おすすめの聖地は？」と同じ選び方）。${result.usedDevice.length ? `この端末の${result.usedDevice.join("・")}を使いました（外へ送っていません）。` : ""}`,
    }),
  );
}

// 自分の記録の小さな帯（行きたい N・行った N・写真 N。押すとマイ巡礼へ）
function recordStrip() {
  const counts = countMyRecords(ui.index, ui.store);
  const photoCount = h("b", { class: "seichi-strip-photos", text: "0" });
  refreshTotalPhotoCount(photoCount);
  return h(
    "button",
    { class: "seichi-record-strip", type: "button", id: "seichi-record-strip", "aria-label": `マイ巡礼を開く（行きたい ${counts.wish}・行った ${counts.visited}）`, onclick: () => { ui.callbacks.playClickSound?.(); switchTab("my", { sound: false }); } },
    h("span", { class: "seichi-strip-title", text: "自分の記録" }),
    h("span", { class: "seichi-strip-item" }, iconSvg("heart", "seichi-strip-icon"), "行きたい", h("b", { text: String(counts.wish) })),
    h("span", { class: "seichi-strip-item" }, iconSvg("checkCircle", "seichi-strip-icon"), "行った", h("b", { text: String(counts.visited) })),
    h("span", { class: "seichi-strip-item" }, iconSvg("photo", "seichi-strip-icon"), "写真", photoCount),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
}

// 写真の全部の枚数（写真の仕組みが無い・読めないときは 0 のまま）
function refreshTotalPhotoCount(element) {
  const photo = getSeichiPhotoFeature();
  if (typeof photo?.countAllPhotos !== "function") return;
  Promise.resolve(photo.countAllPhotos())
    .then((count) => {
      element.textContent = String(Number.isInteger(count) ? count : 0);
    })
    .catch(() => {});
}

function aboutDetails() {
  const total = ui.index.entries.length;
  const confirmed = ui.index.entries.filter((entry) => entry.spot.status === "confirmed").length;
  return h(
    "details",
    { class: "seichi-about" },
    h("summary", { text: "このモードとデータについて" }),
    SEICHI_DATA_IS_SAMPLE ? h("p", { class: "seichi-about-sample", text: "いまは見本のデータ（公式に発表されたライブ会場）だけが入っています。" }) : null,
    // 【v437】地図に出す数と出さない数（データの集計の「位置不明」と同じ数え方の数も書く。NOTES の 2）
    (() => {
      const counts = countNotOnMap(ui.index.entries);
      // 【v437 海外】海外の場所があるときは、国内・海外の数と、広い範囲の情報（島・都市・国まで）の数も書く（足し算が合うように）
      const scope = countByScope(ui.index.entries);
      const located = total - counts.total;
      const scopeText = ui.hasOverseas ? `（国内 ${scope.domesticLocated}・海外 ${scope.overseasLocated}）` : "";
      const wideText = counts.wideArea > 0 ? `、島・都市・国までしか分からない広い範囲の情報 ${counts.wideArea}か所` : "";
      const unknownText = counts.wideArea > 0 ? `位置の詳細が分からない ${counts.unknownOnly + counts.noVisitUnknown}か所` : `位置の詳細が分からない ${counts.unknownAll}か所`;
      return h("p", { id: "seichi-about-map-count", text: `地図にピンがあるのは ${located}か所${scopeText}です。${unknownText}${counts.noVisitUnknown > 0 ? `（うち ${counts.noVisitUnknown}か所は、一般の人が自由に入れるとは限らない場所）` : ""}${wideText}と、一般の人が自由に入れるとは限らない場所（計 ${counts.noVisit}か所）は、地図に出さず、一覧だけに載せています。` });
    })(),
    h("p", { text: `${total}か所（確認済み ${confirmed}・ファン調査による推定 ${total - confirmed}）。「確認済み」は公式の発表・本人の投稿・施設の公式の情報など、直接の根拠がある場所です。「ファン調査による推定」は、公開の映像や写真から一致が強いものの、公式の確認がない場所です（根拠と注意書きを添えています）。確かめられない場所は載せていません。` }),
    h("p", { text: "絵について：場所の写真（「写真」の札）は、自由に使えるライセンスの写真です（作者・ライセンス・元のページは、それぞれの場所の詳細に書いています）。写真が無い場所は、その場所が出てくる公式の動画（MV・公式動画）のサムネイル（「関連動画」の札。YouTube の機能に同意したときだけ YouTube から表示し、アプリには保存しません。この場所の写真ではなく、その場所が写っているとは限りません）か、「写真なし」の印です。画像を読み込めなかったときは、点線の枠で「写真を読み込めません」（場所の写真）・「画像を読み込めません」（関連動画）と出します。作品を選んでいるときは、その作品の動画だけを使い、別の動画の画像は出しません。X などの投稿は、押したときに元の投稿を開くだけです。" }),
    h("p", { text: "SNS に出た場所の決まり：公開の投稿・公式の発表で、本人・公式・施設が場所の名前を出した、だれでも行ける場所だけを載せます（Instagram・X は［本人SNS・訪問地］で分けて見られます）。自宅・宿泊先・生活圏・最近の行動につながる場所は載せません。投稿から自動で増えることはなく、「候補 → 確認 → 掲載」の順に人が確かめてから載せます。" }),
    // 【v441 ファン参加】知っている聖地を伝える入口（控えめに、このモードの説明の中に）
    h(
      "p",
      { class: "seichi-about-report" },
      "載っていない聖地を知っていたら：",
      h("button", {
        class: "seichi-text-button",
        type: "button",
        id: "seichi-about-report",
        text: "報告用の文を作る",
        onclick: () => {
          ui.callbacks.playClickSound?.();
          ui.candidateOpen = true;
          ui.myMoreOpen = true;
          switchTab("my", { sound: false });
          document.getElementById("seichi-candidate-details")?.scrollIntoView?.({ block: "start" });
        },
      }),
      "（場所・メンバー・作品・記事や投稿の URL を書いた文をコピーして、自分で送ります。アプリから自動で送ったり、すぐに載ったりはしません）",
    ),
    h("p", { text: "地図は OpenStreetMap、行き方は Google マップ（リンクを開くだけ）を使います。移動時間はアプリでは出しません。" }),
    // 【v463 seichi11】pp11（プライバシーポリシーの係）の指摘：前は「押したときだけ1回使う」と書いていたが、地図を条件なしで開いたときも
    //   現在地を聞く（v437 の本人の指示。startMapFromCurrentLocation）・近くの聖地の一覧を見ている間はアプリに戻ったときに確かめ直す（v439・許可済みのときだけ。
    //   recheckNearQuietly）。動きは変えず、説明を動きに合わせた。位置は ui の中だけ（保存しない・送らない・ログに出さない）。
    //   Google マップのリンクは場所の名前・座標だけで、現在地は入れない（buildGoogleMapsDirectionsUrl）。地図の画像は見ている範囲の分を OpenStreetMap に頼む
    h("p", { id: "seichi-about-location", text: "位置情報は、地図を開いたとき（条件を付けずに開いたとき。近くの聖地を出すため）と、［現在地を表示］［近い順］［近くの聖地を探す］［GPS で確かめる］を押したときに使います（端末で許可したときだけ）。近くの聖地の一覧を開いている間は、アプリに戻ったときに位置が変わったかを確かめることがあります（許可済みのときだけ）。位置は保存せず、どこにも送りません。ただし地図の画像（OpenStreetMap）は表示している範囲の分を取り寄せるので、現在地の周りを表示すると、その周りの画像を取り寄せます。行きたい場所・行った記録・写真・ルートはこの端末だけに保存します（サーバーには送りません）。" }),
    h("p", { text: "訪問するときは、営業中のお店での長い撮影や、ほかの人が写る撮影は控え、私有地・立入禁止の場所には入らないでください。" }),
    h("p", { class: "seichi-about-date", text: `データの確認日：${formatDate(SEICHI_DATA_CHECKED_AT)}` }),
  );
}

// ---- 検索・絞り込みの結果 ----
function renderResultsView(body) {
  const results = currentResults();
  const fromAreas = ui.resultsFrom === "areas";
  put(
    body,
    upLink(fromAreas ? "地域の一覧へ" : "さがすのトップへ", () => {
      resetFilters({ render: false });
      setSearchView(fromAreas ? "areas" : "hub", { restore: true });
    }),
    filterBanner({ where: "list" }),
  );

  // 区分のチップ（横に流れる。【v444 filters】複数選択）
  const chips = sectionChips(() => {
    ui.resultsShown = RESULTS_PAGE_SIZE;
    renderSearchBody();
  });
  const more = h(
    "details",
    { class: "seichi-more-filters", id: "seichi-more-filters" },
    h("summary", { text: "さらに絞り込む・並べ替え" }),
    // 【v447 seichi】SNS の投稿へのリンクの絞り込みは、区分（本人SNS・訪問地）の下からここへ移した（区分とは別の条件）
    snsPlatformChips(),
    h("div", { class: "seichi-field-grid", id: "seichi-field-grid" }),
    h(
      "div",
      { class: "seichi-near-row" },
      h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-near-button", onclick: onNearSort }, iconSvg("locate", "seichi-button-icon"), "現在地から近い順にする"),
      h("p", { class: "seichi-inline-message", id: "seichi-near-message", role: "status", hidden: !ui.nearMessage, text: ui.nearMessage ?? "" }),
    ),
  );
  if (ui.moreFiltersOpen || selectedSeichiSnsPlatforms(ui.filters).length > 0) more.open = true;
  more.addEventListener("toggle", () => {
    ui.moreFiltersOpen = more.open;
  });
  const located = results.filter((entry) => entry.located).length;
  const toMap = h(
    "button",
    { class: "seichi-button seichi-button--small seichi-button--ghost seichi-to-map", type: "button", id: "seichi-results-to-map", disabled: located === 0, onclick: () => switchTab("map") },
    iconSvg("map", "seichi-button-icon"),
    `地図で見る（${located}か所）`,
  );
  put(body, scopeChips({ where: "list" }), chips, h("div", { class: "seichi-result-tools" }, more, toMap));
  renderFilterFields();

  // 【v461 seichi10】最近追加した順のときは、日付の意味を1行で（訪れた日・発表の日と取り違えない）
  if (ui.filters.sort === "added") put(body, h("p", { class: "seichi-note seichi-added-note", text: "「追加」の日は、この聖地巡礼に場所・作品を載せた日です。メンバーが訪れた日・公式の発表の日ではありません。" }));
  const list = h("div", { class: "seichi-results", id: "seichi-results" });
  put(body, list);
  if (results.length === 0) {
    put(
      list,
      h(
        "div",
        { class: "seichi-empty-box" },
        h("p", { class: "seichi-empty", text: ui.index.entries.length === 0 ? "まだ聖地が登録されていません。" : "条件に合う場所はありません。" }),
        h("p", { class: "seichi-note", text: "言葉を短くする（例：「横浜」）・別の言い方にする・条件を解除すると見つかることがあります。" }),
      ),
    );
    return;
  }
  if (ui.groupBy === "prefecture" || ui.groupBy === "work") {
    const groups = ui.groupBy === "prefecture" ? groupByPrefecture(results) : groupByWork(results);
    groups.forEach((group) => {
      put(list, h("h3", { class: "seichi-group-title", text: ui.groupBy === "work" ? `${group.label}（${group.entries.length}）` : group.label }));
      group.entries.forEach((entry) => put(list, spotCard(entry)));
    });
    put(list, visualNote(list));
    return;
  }
  results.slice(0, ui.resultsShown).forEach((entry) => put(list, spotCard(entry)));
  // 【v440】［もっと見る］は今の一覧の後ろに足す（作り直さない。iPhone で上へ飛ばない）
  const note = keptVisualNote(list);
  put(list, moreButton({ id: "seichi-results-more", items: results, shown: ui.resultsShown, pageSize: RESULTS_PAGE_SIZE, unit: "か所", renderItem: (entry) => spotCard(entry), onShown: (count) => { ui.resultsShown = count; note.refresh(); } }));
  put(list, note.element);
}

// ---- 【v444 filters】区分のチップ（複数選択）。一覧と近くの聖地で同じもの ----
// 押すとピンク（aria-pressed=true）、もう一度押すと外れる。何も選んでいない＝［すべて］がピンク（押すと全部外す）。
// 同じ分類の中は「または」（MV・写真集の撮影地 と 番組・YouTubeロケ地 を選ぶと、どちらかに当たる場所）。ほかの条件とは「かつ」
export function toggleSeichiSection(filters, id) {
  const now = selectedSeichiSections(filters);
  const next = id === "all" ? [] : now.includes(id) ? now.filter((item) => item !== id) : [...now, id];
  // 【v447 seichi】SNS の投稿の絞り込みは区分とは別の条件になったので、区分を変えても残す（帯に札が出て、［×］で外せる）
  return { ...filters, section: "all", sections: next, snsPlatform: "all", snsPlatforms: selectedSeichiSnsPlatforms(filters) };
}

function sectionChips(onChange, { id = "seichi-section-chips" } = {}) {
  const selected = selectedSeichiSections(ui.filters);
  const chips = h("div", { class: "seichi-chips seichi-chips--scroll seichi-section-chips", role: "group", "aria-label": "種類で絞り込む（複数選べます）", id });
  // 【v445 ui】［すべて］→［すべての種類］：すぐ上の国内・海外の［すべて］と同じ字が2つ並び、どちらの「すべて」か分からなかった（v444 filters の残り）
  [["all", "すべての種類"], ...SEICHI_SECTIONS.map((section) => [section.id, section.label])].forEach(([sectionId, label]) => {
    const pressed = sectionId === "all" ? selected.length === 0 : selected.includes(sectionId);
    put(
      chips,
      h("button", {
        class: "seichi-chip",
        type: "button",
        dataset: { section: sectionId },
        "aria-pressed": String(pressed),
        text: label,
        onclick: () => {
          ui.callbacks.playClickSound?.();
          ui.filters = toggleSeichiSection(ui.filters, sectionId);
          onChange();
        },
      }),
    );
  });
  return chips;
}

// ---- 【v437 海外】国内・海外の絞り込み（一覧と地図で同じもの）。海外の場所が無ければ出さない ----
// ［すべて］［国内 N］［海外 N］。海外を選んだら、その下に国（件数つき）：［すべての国 N］［フランス 2］…
// 件数は、ほかの条件（言葉・区分・メンバーなど）で絞った結果の中の数（国内・海外の条件だけを外して数える）
function setScope(scope, country = "") {
  ui.filters.scope = scope;
  ui.filters.country = scope === "overseas" ? country : "";
  // 海外を選んだら、都道府県・地域の条件は外す（海外の場所には当たらないため）
  if (scope === "overseas") {
    ui.filters.prefecture = "";
    ui.filters.region = "";
  }
  ui.resultsShown = RESULTS_PAGE_SIZE;
  ui.mapCluster = null;
  ui.mapSelectedId = null;
}

function scopeChips({ where = "list" } = {}) {
  if (!ui.hasOverseas) return null;
  const pool = filterSeichiEntries(ui.index, { ...ui.filters, scope: "all", country: "" }, ui.store, ui.origin);
  const counts = countByScope(pool);
  const scope = ui.filters.country ? "overseas" : ui.filters.scope;
  const chip = (id, label, count, pressed, onClick, extra = {}) =>
    h(
      "button",
      { class: "seichi-chip seichi-scope-chip", type: "button", "aria-pressed": String(pressed), dataset: extra, onclick: () => { ui.callbacks.playClickSound?.(); onClick(); } },
      label,
      count === null ? null : h("span", { class: "seichi-scope-count", text: String(count) }),
    );
  const rerender = () => {
    if (where === "map") renderMapPanel();
    else renderSearchBody();
  };
  const row = h(
    "div",
    { class: "seichi-chips seichi-scope-chips", role: "group", "aria-label": "国内・海外で絞り込む", id: `seichi-scope-${where}` },
    chip("all", "すべて", null, scope === "all", () => { setScope("all"); rerender(); }, { scope: "all" }),
    chip("domestic", "国内", counts.domestic, scope === "domestic", () => { setScope("domestic"); rerender(); }, { scope: "domestic" }),
    chip("overseas", "海外", counts.overseas, scope === "overseas", () => { setScope("overseas"); rerender(); }, { scope: "overseas" }),
  );
  if (scope !== "overseas") return h("div", { class: "seichi-scope-box" }, row);
  const countries = h(
    "div",
    { class: "seichi-chips seichi-chips--scroll seichi-country-chips", role: "group", "aria-label": "国・地域で絞り込む", id: `seichi-country-${where}` },
    chip("country-all", "すべての国", counts.overseas, !ui.filters.country, () => { setScope("overseas"); rerender(); }, { country: "" }),
    counts.overseasCountries.map((item) => chip(`country-${item.code}`, item.name, item.count, ui.filters.country === item.code, () => { setScope("overseas", item.code); rerender(); }, { country: item.code })),
  );
  return h("div", { class: "seichi-scope-box" }, row, countries);
}

function selectField(id, label, options, value, onChange) {
  const select = h("select", { id, class: "seichi-select", onchange: (event) => onChange(event.target.value) });
  options.forEach(([optionValue, text]) => {
    const option = h("option", { value: optionValue, text });
    if (optionValue === value) option.selected = true;
    put(select, option);
  });
  return h("label", { class: "seichi-field", for: id }, h("span", { class: "seichi-field-label", text: label }), select);
}

function renderFilterFields() {
  const grid = document.getElementById("seichi-field-grid");
  if (!grid) return;
  const f = ui.filters;
  const update = (key) => (value) => {
    ui.filters[key] = value;
    if (key === "region" && value) ui.filters.prefecture = "";
    if (key === "prefecture" && value) ui.filters.region = "";
    // 【v437 海外】都道府県・地域を選んだら、海外の絞り込みは外す（国内の場所だけに当たる条件のため）
    if ((key === "region" || key === "prefecture") && value && (ui.filters.scope === "overseas" || ui.filters.country)) setScope("all");
    renderSearchBody();
  };
  const usedPrefectures = PREFECTURES.filter((name) => ui.index.entries.some((entry) => entry.spot.prefecture === name));
  const members = listSeichiMembers(ui.index);
  grid.replaceChildren(
    // 【v442】推しメン（この端末の設定）を先頭に「（推しメン）」を付けて（推しメンの絞り込みを別に作らず、今の選択肢で選びやすく）
    selectField("seichi-filter-member", "メンバー", [["", "全員"], ...oshiFirstMembers(members).map((member) => [member.id, `${member.name}${member.graduated ? "（卒業）" : ""}${member.oshi ? "（推しメン）" : ""}`])], f.memberId, update("memberId")),
    selectField("seichi-filter-region", "地域", [["", "全国"], ...REGIONS.map((name) => [name, name])], f.region, update("region")),
    selectField("seichi-filter-prefecture", "都道府県", [["", "すべて"], ...usedPrefectures.map((name) => [name, name])], f.prefecture, update("prefecture")),
    selectField("seichi-filter-state", "自分の記録", [["all", "すべて"], ["wish", "行きたい場所"], ["visited", "行った場所"], ["unvisited", "まだ行っていない場所"]], f.state, update("state")),
    selectField("seichi-filter-status", "確認状態", [["all", "すべて"], ["confirmed", "確認済みだけ"], ["fan-probable", "ファン調査による推定だけ"]], f.status, update("status")),
    selectField("seichi-filter-group", "まとめ方", [["none", "まとめない"], ["prefecture", ui.hasOverseas ? "都道府県別（海外は国別）" : "都道府県別"], ["work", "作品別"]], ui.groupBy, (value) => {
      ui.groupBy = value;
      renderSearchBody();
    }),
    // 【v461 seichi10】「最近追加した順」（最近追加された聖地の一覧。新しい入口は作らず、今の並びの選択肢に足す）
    selectField("seichi-filter-sort", "並び", [["north", "北から"], ["new", "新しい作品から"], ["added", "最近追加した順"], ...(ui.origin ? [["near", "現在地から近い順"]] : [])], f.sort, update("sort")),
  );
  if (f.memberId) {
    put(
      grid,
      h(
        "label",
        { class: "seichi-check" },
        h("input", {
          type: "checkbox",
          id: "seichi-filter-groupwide",
          checked: f.includeGroupWide,
          onchange: (event) => {
            ui.filters.includeGroupWide = event.target.checked;
            renderSearchBody();
          },
        }),
        "グループ全体の場所（メンバーの指定がない登録）も入れる",
      ),
    );
  }
}

// 推しメン（この端末の設定。最推しが先）を前に並べ、印を付ける（読めなければ今までどおりの順）
function oshiFirstMembers(members) {
  const oshiIds = omakaseDevice().oshiIds;
  if (oshiIds.length === 0) return members;
  const oshi = oshiIds.map((id) => members.find((member) => member.id === id)).filter(Boolean).map((member) => ({ ...member, oshi: true }));
  return [...oshi, ...members.filter((member) => !oshiIds.includes(member.id))];
}

async function onNearSort() {
  ui.callbacks.playClickSound?.();
  const message = document.getElementById("seichi-near-message");
  const show = (text) => {
    ui.nearMessage = text;
    if (!message) return;
    message.hidden = !text;
    message.textContent = text;
  };
  show("現在地を確かめています…（1回だけ使い、保存しません）");
  const position = await requestPositionOnce({ highAccuracy: false });
  if (position.error) {
    show(position.error);
    return;
  }
  ui.origin = position;
  ui.filters.sort = "near";
  ui.nearMessage = `現在地から近い順に並べました（誤差 ${formatDistance(position.accuracy)}）。位置は保存していません。`;
  renderSearchBody();
}

// ---- メンバーから探す ----
function renderMembersView(body) {
  const members = listSeichiMembers(ui.index);
  put(body, upLink("さがすのトップへ", () => setSearchView("hub", { restore: true })), h("h3", { class: "seichi-view-title" }, iconSvg("people", "seichi-view-icon"), "メンバーから探す"), h("p", { class: "seichi-panel-lead", text: "メンバーを選ぶと、そのメンバーに関係する場所を、MV・番組・ライブなどに分けて見られます。" }));
  const grid = h("div", { class: "seichi-member-grid", role: "group", "aria-label": "メンバーを選ぶ" });
  members.forEach((member) => {
    put(
      grid,
      h(
        "button",
        {
          class: `seichi-member-chip${member.graduated ? " is-graduated" : ""}`,
          type: "button",
          dataset: { memberId: member.id },
          style: member.color ? `--member-color:${member.color}` : null,
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.filters = { ...DEFAULT_SEICHI_FILTERS, memberId: member.id };
            setSearchView("member");
          },
        },
        h("i", { class: "seichi-member-dot", "aria-hidden": "true" }),
        h("span", { class: "seichi-member-name", text: member.name }),
        // 【v440】一覧の件数に「・卒業」は付けない（卒業はメンバーの画面の説明で分かる。全12人を同じ形のカードにする）
        h("small", { class: "seichi-member-count", text: `${member.count}か所` }),
      ),
    );
  });
  put(body, grid, h("p", { class: "seichi-note", text: "確かめられた場所だけを載せています。自宅・宿泊先など、公開されていない生活の場所は載せません。" }));
}

function renderMemberView(body) {
  const members = listSeichiMembers(ui.index);
  const member = members.find((item) => item.id === ui.filters.memberId);
  if (!member) {
    setSearchView("members");
    return;
  }
  put(
    body,
    upLink("メンバーを選び直す", () => setSearchView("members", { restore: true })),
    h(
      "div",
      { class: "seichi-member-hero", style: member.color ? `--member-color:${member.color}` : null },
      h("i", { class: "seichi-member-dot seichi-member-dot--large", "aria-hidden": "true" }),
      h("div", {}, h("h3", { class: "seichi-member-title", text: `${member.name}の聖地` }), h("p", { class: "seichi-note" }, "本人が出ている MV・番組・投稿などで、", h("span", { class: "seichi-keep-together", text: `${member.count}か所` }), member.graduated ? "（卒業メンバー）" : "")),
    ),
    filterBanner({ where: "list" }),
    h(
      "label",
      { class: "seichi-check" },
      h("input", {
        type: "checkbox",
        id: "seichi-member-groupwide",
        checked: ui.filters.includeGroupWide,
        onchange: (event) => {
          ui.filters.includeGroupWide = event.target.checked;
          renderSearchBody();
        },
      }),
      "グループ全体の場所（ライブ会場など、メンバーの指定がない登録）も表示する",
    ),
  );
  const located = currentResults().filter((entry) => entry.located).length;
  put(body, h("button", { class: "seichi-button seichi-button--small seichi-button--ghost seichi-to-map", type: "button", disabled: located === 0, onclick: () => switchTab("map") }, iconSvg("map", "seichi-button-icon"), `地図で見る（${located}か所）`));
  const sectionsBox = h("div", { class: "seichi-member-sections", id: "seichi-member-sections" });
  // 6つの区分。場所のある区分から並べ、場所の無い区分は下に1行でまとめる（「0か所」の箱が続いて長くならないように）
  const sections = buildMemberSections(ui.index, member.id, { includeGroupWide: ui.filters.includeGroupWide });
  const jump = h("div", { class: "seichi-chips seichi-chips--scroll", role: "group", "aria-label": "区分へ移る" });
  sections.filter((section) => section.items.length > 0).forEach((section) => {
    put(jump, h("button", { class: "seichi-chip", type: "button", text: `${section.label}（${section.items.length}）`, onclick: () => document.getElementById(`seichi-member-section-${section.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }) }));
  });
  if (jump.childElementCount > 1) put(sectionsBox, jump);
  sections.forEach((section) => {
    const box = h("section", { class: `seichi-member-section${section.items.length === 0 ? " is-empty" : ""}`, id: `seichi-member-section-${section.id}`, dataset: { sectionId: section.id }, "aria-label": section.label });
    put(box, h("h4", { class: "seichi-member-section-title" }, section.label, h("small", { text: `${section.items.length}か所` })));
    section.items.forEach((item) => put(box, spotCard(item.entry, { appearances: item.appearances })));
    if (section.items.length > 0) put(sectionsBox, box);
  });
  const empty = sections.filter((section) => section.items.length === 0);
  if (empty.length > 0) put(sectionsBox, h("p", { class: "seichi-member-section-empty", id: "seichi-member-empty-sections", dataset: { emptyCount: String(empty.length) }, text: `まだ登録の無い区分：${empty.map((section) => section.label).join("・")}` }));
  put(body, sectionsBox);
}

// ---- 作品から探す ----
function renderWorksView(body) {
  // MV 図鑑（シングル・アルバムの順）＋ 登場の種類ごとのたな（ライブ・番組…）。MV の登場は MV 図鑑にあるので、たなから外す
  const shelves = buildWorkShelves(ui.index).filter((shelf) => shelf.id !== "mv");
  if (ui.worksShelf !== "mvbook" && !shelves.some((shelf) => shelf.id === ui.worksShelf)) ui.worksShelf = "mvbook";
  put(body, upLink("さがすのトップへ", () => setSearchView("hub", { restore: true })), h("h3", { class: "seichi-view-title" }, iconSvg("film", "seichi-view-icon"), "MV・作品から探す"));
  const tabs = h("div", { class: "seichi-chips seichi-chips--scroll seichi-shelf-tabs", role: "group", "aria-label": "作品の種類", id: "seichi-work-shelves" });
  put(tabs, h("button", { class: "seichi-chip", type: "button", dataset: { shelf: "mvbook" }, "aria-pressed": String(ui.worksShelf === "mvbook"), text: "MV（シングル・アルバム）", onclick: () => { ui.worksShelf = "mvbook"; renderSearchBody(); } }));
  shelves.forEach((shelf) => {
    put(tabs, h("button", { class: "seichi-chip", type: "button", dataset: { shelf: shelf.id }, "aria-pressed": String(shelf.id === ui.worksShelf), text: `${shelf.label}（${shelf.works.length}）`, onclick: () => { ui.worksShelf = shelf.id; renderSearchBody(); } }));
  });
  put(body, tabs);
  if (ui.worksShelf === "mvbook") {
    renderMvBook(body);
    return;
  }
  put(body, h("p", { class: "seichi-panel-lead", text: "作品を選ぶと、その作品に出てくる場所が並びます。" }));
  const shelf = shelves.find((item) => item.id === ui.worksShelf);
  const list = h("div", { class: "seichi-work-list", id: "seichi-work-list" });
  (shelf?.works ?? []).forEach((work) => {
    put(
      list,
      h(
        "button",
        {
          // 【v444 filters】動画の無い作品（テレビ番組・ラジオ・雑誌など）は is-novideo（大きな濃い色の絵をやめ、情報中心の行に）
          class: `seichi-work-row${work.videoId ? "" : " is-novideo"}`,
          type: "button",
          dataset: { workKey: work.key },
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.filters = { ...DEFAULT_SEICHI_FILTERS, workKey: work.key };
            ui.workMeta = work;
            setSearchView("work");
          },
        },
        h("span", { class: "seichi-work-visual" }, work.videoId ? videoThumbElement(work.videoId, { fallback: artOfKind(work.kind), size: "row", badge: "動画" }) : artElement(artOfKind(work.kind), "row")),
        h(
          "span",
          { class: "seichi-work-text" },
          h("b", { text: work.title }),
          h("small", { text: `${SEICHI_KIND_LABELS[work.kind] ?? ""}${work.date ? `・${formatDate(work.date)}` : ""}` }),
          h("span", { class: "seichi-work-count", text: `${work.count}か所` }),
        ),
        iconSvg("chevron", "seichi-chevron-icon"),
      ),
    );
  });
  if ((shelf?.works ?? []).length === 0) put(list, h("p", { class: "seichi-empty", text: "この種類の作品は、まだありません。" }));
  put(body, list);
  if (shelf?.works.some((work) => work.videoId)) put(body, h("p", { class: "seichi-note", text: "サムネイルは YouTube の公式の動画の画像です（この場所が写っているとは限りません）。" }));
}

// 【v444 filters】動画の無い作品（テレビ番組・ラジオなど）のいちばん上。前は横いっぱいの濃い色の大きな絵（iPhone 13 で 314×177px のテレビの絵）。
// 場所の詳細の「写真はまだありません」（v442 seichi-photos で3案から採用）と同じ、小さな種類の印＋短い1行の帯にする（名前と場所の一覧がすぐ上に来る）
function noVideoWorkHero(kind) {
  return h(
    "span",
    { class: "seichi-work-hero-visual is-novideo", dataset: { visual: "no-video" } },
    artElement(artOfKind(kind), "mini"),
    h("span", { class: "seichi-spot-nophoto-text" }, h("b", { text: "公式の動画はありません" }), h("span", { text: "この作品に出てくる場所は下の一覧に" })),
  );
}

function renderWorkView(body) {
  const shelves = buildWorkShelves(ui.index);
  const work = shelves.flatMap((shelf) => shelf.works).find((item) => item.key === ui.filters.workKey);
  if (!work) {
    setSearchView("works");
    return;
  }
  const head = h(
    "div",
    { class: "seichi-work-hero" },
    work.videoId
      ? h("a", { class: "seichi-work-hero-visual", href: buildOfficialVideoUrl(work.url, null), target: "_blank", rel: "noopener noreferrer", "aria-label": `${work.title}を YouTube で見る` }, videoThumbElement(work.videoId, { fallback: artOfKind(work.kind), size: "hero", badge: "YouTube" }))
      : noVideoWorkHero(work.kind),
    h(
      "div",
      { class: "seichi-work-hero-text" },
      h("p", { class: "seichi-work-hero-kind" }, badge(SEICHI_KIND_LABELS[work.kind] ?? "", "kind"), work.date ? h("span", { text: formatDate(work.date) }) : null),
      h("h3", { class: "seichi-view-title seichi-view-title--work", text: work.title }),
      work.videoId ? h("p", { class: "seichi-note", text: "サムネイルは動画の画像です。この場所が写っているとは限りません。" }) : null,
    ),
  );
  put(body, upLink("作品を選び直す", () => setSearchView("works", { restore: true })), head, filterBanner({ where: "list" }));
  const results = currentResults();
  const located = results.filter((entry) => entry.located).length;
  put(body, h("button", { class: "seichi-button seichi-button--small seichi-button--ghost seichi-to-map", type: "button", disabled: located === 0, onclick: () => switchTab("map") }, iconSvg("map", "seichi-button-icon"), `地図で見る（${located}か所）`));
  const list = h("div", { class: "seichi-results", id: "seichi-results" });
  results.forEach((entry) => put(list, spotCard(entry, { appearances: entry.appearances.filter((item) => workKeyOf(item) === work.key) })));
  put(body, list, visualNote(list));
}

// ======================================================================
// 【第3段階】場面から探す（再現）
// ======================================================================
function sceneList() {
  if (!ui.sceneList) ui.sceneList = buildSceneList(ui.index);
  return ui.sceneList;
}

function openRecreate(scene) {
  ui.callbacks.playClickSound?.();
  const photo = getSeichiPhotoFeature();
  if (typeof photo?.openCompare === "function") photo.openCompare({ spotId: scene.entry.id, spotName: scene.entry.spot.name, appearanceId: scene.appearance.appearanceId });
  else openSpot(scene.entry.id, { from: "seichi" });
}

function sceneRow(scene) {
  const { entry, appearance } = scene;
  return h(
    "article",
    { class: "seichi-scene-row", dataset: { sceneKey: scene.key } },
    h(
      "button",
      { class: "seichi-scene-open", type: "button", onclick: () => openRecreate(scene), "aria-label": `${appearance.title}（${entry.spot.name}）の場面を再現する` },
      h("span", { class: "seichi-card-visual" }, scene.videoId ? videoThumbElement(scene.videoId, { fallback: artOfKind(appearance.kind), size: "card", badge: "動画" }) : artElement(artOfKind(appearance.kind), "card")),
      h(
        "span",
        { class: "seichi-card-body" },
        h("span", { class: "seichi-card-works", text: `${SEICHI_KIND_LABELS[appearance.kind] ?? ""}｜${appearance.title}` }),
        h("b", { class: "seichi-scene-title", text: sceneTitleOf(appearance) }),
        h("span", { class: "seichi-card-name", text: entry.spot.name }),
        appearance.scene ? h("span", { class: "seichi-card-scene", text: appearance.scene }) : null,
        h(
          "span",
          { class: "seichi-card-badges" },
          scene.hasTime ? badge(`${formatVideoTime(appearance.timeSeconds)} 付近`, "time") : null,
          scene.probable ? badge("推定", "probable") : badge("確認済み", "confirmed"),
          entry.spot.visit !== "ok" ? badge(entry.spot.visit === "no-visit" ? "訪問しない場所" : "外から見るだけ", "muted") : null,
          entry.spot.visit === "ok" && entry.spot.visitCondition === "reservation" ? badge("予約制", "muted") : null,
        ),
      ),
    ),
    h("button", { class: "seichi-text-button seichi-scene-spot", type: "button", text: "場所のページ", onclick: () => openSpot(entry.id, { from: "seichi" }) }),
  );
}

function renderScenesView(body) {
  const all = sceneList();
  const f = ui.scenes;
  const results = filterScenes(all, f);
  const hasDifficulty = all.some((scene) => scene.difficulty);
  const setFilter = (key, value) => {
    ui.scenes = { ...ui.scenes, [key]: value, shown: SCENES_PAGE_SIZE };
    renderSearchBody();
  };
  const toggle = (key, label) => h("button", { class: "seichi-chip", type: "button", "aria-pressed": String(Boolean(f[key])), dataset: { sceneToggle: key }, text: label, onclick: () => setFilter(key, !f[key]) });
  const select = (id, label, options, key) => {
    const element = h("select", { id, class: "seichi-select seichi-scene-select", "aria-label": label, onchange: (event) => setFilter(key, event.target.value) });
    options.forEach(([value, text]) => {
      const option = h("option", { value, text });
      if (String(f[key]) === String(value)) option.selected = true;
      put(element, option);
    });
    return element;
  };
  const active = f.timeOnly || f.visitOk || f.kind !== "all" || f.status !== "all" || f.region || f.difficulty !== "all";
  put(
    body,
    upLink("さがすのトップへ", () => setSearchView("hub", { restore: true })),
    h("h3", { class: "seichi-view-title" }, iconSvg("camera", "seichi-view-icon"), "場面を再現する"),
    h("p", { class: "seichi-panel-lead seichi-mv-lead", text: "公式の動画・投稿の場面を、同じ場所・同じ構図で撮ってみよう。場面を押すと、再現の流れ（参考の場面 → 撮る → 比べる → 保存）へ。" }),
    h(
      "div",
      { class: "seichi-scene-filters", id: "seichi-scene-filters" },
      h("div", { class: "seichi-chips seichi-chips--scroll" }, toggle("timeOnly", "場面の時刻が分かる"), toggle("visitOk", "一般に訪問できる")),
      h(
        "div",
        { class: "seichi-scene-selects" },
        select("seichi-scene-kind", "種類", [["all", "種類：すべて"], ...SEICHI_SCENE_KIND_GROUPS.map((group) => [group.id, group.label])], "kind"),
        select("seichi-scene-status", "確認状態", [["all", "確認：すべて"], ["confirmed", "確認済み"], ["fan-probable", "推定"]], "status"),
        select("seichi-scene-region", "地域", [["", "地域：全国"], ...REGIONS.map((name) => [name, name])], "region"),
        hasDifficulty ? select("seichi-scene-difficulty", "難しさ", [["all", "難しさ：すべて"], ["1", "かんたん"], ["2", "ふつう"], ["3", "むずかしい"]], "difficulty") : null,
      ),
    ),
    h(
      "p",
      { class: "seichi-mv-count", id: "seichi-scene-count", role: "status" },
      active ? h("span", { class: "seichi-filter-banner-label", text: "絞り込み中" }) : null,
      h("b", { text: `${results.length}場面` }),
      active ? ` / 全${all.length}場面` : "（公式の動画・投稿がある場面）",
      active ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-scene-clear", text: "条件を解除", onclick: () => { ui.scenes = { ...DEFAULT_SCENE_FILTERS, shown: SCENES_PAGE_SIZE }; renderSearchBody(); } }) : null,
    ),
  );
  const list = h("div", { class: "seichi-results", id: "seichi-scene-list" });
  results.slice(0, f.shown).forEach((scene) => put(list, sceneRow(scene)));
  if (results.length === 0) put(list, h("p", { class: "seichi-empty", text: "当てはまる場面はありません。条件を解除してください。" }));
  // 【v440】［もっと見る］は今の一覧の後ろに足す（作り直さない。iPhone で上へ飛ばない）
  put(list, moreButton({ id: "seichi-scene-more", items: results, shown: f.shown, pageSize: SCENES_PAGE_SIZE, unit: "場面", renderItem: (scene) => sceneRow(scene), onShown: (count) => { ui.scenes = { ...ui.scenes, shown: count }; } }));
  put(
    body,
    list,
    recreateTipsBox({ id: "seichi-scene-tips" }),
    h("p", { class: "seichi-note", text: "サムネイルは YouTube の公式の動画の画像です（この場所が写っているとは限りません）。参考の場面の画像は、アプリに保存しません。" }),
  );
}

// ======================================================================
// 【v438】近くの聖地（現在地・選んだ場所から近い順の、写真つきの一覧。地図を出さなくても使える）
// ・開いたら現在地を1回だけ取る（［近くの聖地を探す］を押した＝現在地を使う意図。端末の確認が出る）。常に追いかけない・保存しない・送らない
// ・取れない・断られた・時間切れ：代わりに「登録済みの場所の名前から選ぶ」「地域・都道府県から探す（距離なし）」
// ・距離は直線（「直線 約1.2km」）。位置が分からない・島や国までしか分からない場所には距離を付けない（一覧に入れない）。訪問をおすすめしない場所は出さない
// ・絞り込み（距離の範囲・区分・地域・メンバー・確認状態・自分の記録・訪問できるか）は閉じた中。区分などは一覧・地図と同じ条件（ui.filters）
// ・最初は20か所＋［もっと見る］。画像は遅延読み込み。地図のライブラリ・地図の画像は読み込まない（［地図で見る］を押したときだけ）
// ======================================================================

function openNearView() {
  setSearchView("near");
  if (!ui.near.base) startNearLocate();
}

// 現在地を1回だけ取って、近い順の基準にする（ui.origin にも入れる＝ほかの一覧の距離・地図の現在地の印と同じ位置）
async function startNearLocate() {
  const token = (ui.nearLocateToken = (ui.nearLocateToken ?? 0) + 1);
  // 【v439】取り直しの間も今の一覧は消さない（前は一覧が消えて文だけになり、取れたら一覧が戻る＝画面がちらついた）
  ui.near = { ...ui.near, status: "locating", message: "現在地を確かめています…（並べ替えに1回だけ使い、保存・送信しません）", permissionHint: "", chooserOpen: false, moved: null };
  if (ui.view === "near") renderSearchBody();
  const position = await requestPositionOnce({ highAccuracy: false, timeout: 12000, maximumAge: 60000 });
  if (token !== ui.nearLocateToken) return;
  if (position.error) {
    // 断られた・取れないとき：代わりの探し方（下の欄）へ案内する
    // 【v441】断られたときは、端末ごとに許可し直す方法を短く（iPhone・Android・その他）
    // 【v442 U-17】断られたときの文は2行ほどに。許可し直す手順（iPhone は4段）は［許可し直すには］の折りたたみの中へ（前は6行で［現在地から探す］が下に押された）。許可の扱いは変えない
    const denied = position.code === 1;
    const message = denied ? "位置情報が許可されていないため、現在地を使えません。下で場所を選ぶと、その近くを近い順に出します。" : `${position.error.replace(/手動で(記録・)?検索してください。?|手動でも記録・検索できます。?/, "")}下で場所を選んでも探せます。`;
    const permissionHint = denied ? permissionSettingsHint("geolocation").replace(/^許可し直すには：/, "") : "";
    ui.near = { ...ui.near, status: "error", message, permissionHint, chooserOpen: true };
  } else {
    ui.origin = { lat: position.lat, lng: position.lng, accuracy: position.accuracy };
    ui.near = { ...ui.near, base: hereBase(position), status: "idle", message: "", permissionHint: "", shown: NEAR_PAGE_SIZE, chooserOpen: false, moved: null, checkedAt: Date.now() };
  }
  if (document.body.dataset.screen === "seichi" && ui.tab === "search" && ui.view === "near") {
    renderSearchBody();
    scrollToTopNow();
  }
}

// 現在地の基準（at：取れた時刻。メモリの中だけ。端末に保存しない）
function hereBase(position) {
  return { kind: "here", lat: position.lat, lng: position.lng, accuracy: position.accuracy, label: "現在地", at: Date.now() };
}

// ---- 【v439】移動したときの距離の更新 ----
// 【決めたこと】位置を見続ける（watchPosition）はしない：電池を使い続け、歩くたびに一覧の順番が入れ替わって読みにくい（ちらつき）。
//   代わりに、次のときだけ1回確かめる（精度は低め＝Wi-Fi・基地局でよい・60秒以内の位置なら取り直さない）：
//   ・アプリに戻ってきたとき（ほかのアプリを使ってから戻る・画面を消してから戻る）
//   ・場所の詳細などから一覧へ戻ったとき
//   どちらも、前に確かめてから2分以上たったときだけ。
//   位置が NEAR_MOVED_METERS（誤差のほうが大きければ誤差）より動いていたら、一覧は並べ替えず、上に
//   「現在地が約 1.2km 変わりました［この位置で並べ直す］」を出す（読んでいる途中で順番が変わらない）。押したら並べ直す。
//   取れなかったときは何も出さない（前の一覧のまま。［更新］でいつでも取り直せる）。
let nearVisibilityListening = false;
const NEAR_RECHECK_MS = 2 * 60 * 1000;
const NEAR_MOVED_METERS = 150;

function shouldRecheckNear() {
  const near = ui.near;
  return Boolean(near.base?.kind === "here" && near.status !== "locating" && !near.rechecking && Date.now() - (near.checkedAt ?? near.base.at ?? 0) >= NEAR_RECHECK_MS);
}

// テストからも呼ぶ（戻り値で、確かめたか・動いたかが分かる）
export async function recheckNearQuietly() {
  if (!shouldRecheckNear()) return { checked: false };
  const token = ui.nearLocateToken ?? 0;
  ui.near.rechecking = true;
  // 【v441】押していないときに OS の許可画面を出さない：位置の許可が「許可済み」と分かるとき（または確かめられない古い環境）だけ確かめる。
  //   iPhone のホーム画面のアプリ・Safari の許可の期限が切れたあとなど、「未定（prompt）」に戻っているときに位置を求めると、
  //   アプリに戻っただけで許可の画面が出てしまう（前の v439 の動き）。そのときは何もしない（［更新］でいつでも取り直せる）
  const permission = await geolocationPermissionState();
  if (permission === PERMISSION_STATE.PROMPT || permission === PERMISSION_STATE.DENIED) {
    ui.near.rechecking = false;
    ui.near.checkedAt = Date.now();
    return { checked: false, skipped: permission };
  }
  const position = await requestPositionOnce({ highAccuracy: false, timeout: 10000, maximumAge: 60000 });
  ui.near.rechecking = false;
  ui.near.checkedAt = Date.now();
  // 「〇分前の位置」の文だけ今の時刻に合わせる（一覧は描き直さない）
  const accuracyLine = document.querySelector("#seichi-near-base .seichi-near-accuracy");
  if (accuracyLine && ui.near.base?.kind === "here") accuracyLine.textContent = nearAccuracyText(ui.near.base);
  // 途中で［更新］・場所を選び直した・基準が現在地でなくなったときは使わない
  if (token !== (ui.nearLocateToken ?? 0) || ui.near.base?.kind !== "here" || position.error) return { checked: true, moved: false };
  const distance = distanceMeters(ui.near.base, position);
  if (distance < Math.max(NEAR_MOVED_METERS, Number(position.accuracy) || 0)) return { checked: true, moved: false, distance };
  ui.near.moved = { lat: position.lat, lng: position.lng, accuracy: position.accuracy, distance };
  // 一覧はそのまま。帯だけを今の画面に差し込む（全部を描き直さない）
  const holder = document.getElementById("seichi-near-moved-slot");
  if (holder) holder.replaceChildren(nearMovedBanner());
  return { checked: true, moved: true, distance };
}

// 【v441】位置の許可の状態（画面は出さない）。テストで偽の位置（callbacks.geolocation）を渡したときは、callbacks.permissions が無ければ
//   確かめない（"unknown"＝今までどおり）。本物の位置のときは navigator.permissions で確かめる
function geolocationPermissionState() {
  const nav = ui.callbacks.permissions ? { permissions: ui.callbacks.permissions } : ui.callbacks.geolocation ? null : typeof navigator !== "undefined" ? navigator : null;
  if (!nav) return Promise.resolve(PERMISSION_STATE.UNKNOWN);
  return queryPermissionState("geolocation", { nav });
}

function nearMovedBanner() {
  const moved = ui.near.moved;
  if (!moved) return null;
  return h(
    "div",
    { class: "seichi-near-moved", id: "seichi-near-moved", role: "status" },
    h("span", { text: `現在地が約 ${formatDistance(moved.distance).replace(/^約\s*/, "")} 変わりました。` }),
    h("button", {
      class: "seichi-text-button",
      type: "button",
      id: "seichi-near-moved-apply",
      text: "この位置で並べ直す",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        ui.nearLocateToken = (ui.nearLocateToken ?? 0) + 1;
        ui.origin = { lat: moved.lat, lng: moved.lng, accuracy: moved.accuracy };
        ui.near = { ...ui.near, base: hereBase(moved), moved: null, shown: NEAR_PAGE_SIZE, checkedAt: Date.now() };
        renderSearchBody();
        scrollToTopNow();
      },
    }),
  );
}

function nearAccuracyText(base) {
  return `${nearAgeText(base)}${Number.isFinite(base.accuracy) ? `誤差 ${formatDistance(base.accuracy)}・` : ""}現在地は保存・送信しません`;
}

// 何分前に取った現在地か（1分未満は出さない）
function nearAgeText(base) {
  if (base?.kind !== "here" || !Number.isFinite(base.at)) return "";
  const minutes = Math.floor((Date.now() - base.at) / 60000);
  return minutes >= 1 ? `${minutes}分前の位置・` : "";
}

// 登録済みの場所を基準にする（位置情報を使えないとき・行く予定の場所の近くを見たいとき）
function setNearBaseSpot(entry) {
  ui.callbacks.playClickSound?.();
  ui.nearLocateToken = (ui.nearLocateToken ?? 0) + 1; // 取りに行っている途中の現在地は使わない
  ui.near = { ...ui.near, base: { kind: "spot", lat: entry.spot.lat, lng: entry.spot.lng, label: entry.spot.name, spotId: entry.id }, status: "idle", message: "", shown: NEAR_PAGE_SIZE, chooserOpen: false, pickQuery: "", moved: null };
  renderSearchBody();
  scrollToTopNow();
}

function nearActiveFilterCount() {
  const f = ui.filters;
  return [selectedSeichiSections(f).length > 0, selectedSeichiSnsPlatforms(f).length > 0, f.memberId, f.region, f.prefecture, f.state !== "all", f.status !== "all", f.scope !== "all" || f.country, ui.near.maxKm > 0, ui.near.visitOkOnly].filter(Boolean).length;
}

// 基準の場所を選ぶ（現在地／登録済みの場所の名前から／地域から）
function nearChooser() {
  const input = h("input", {
    id: "seichi-near-pick",
    class: "seichi-search-input seichi-near-pick-input",
    type: "search",
    placeholder: "例：東京ドーム・幕張・海浜幕張",
    "aria-label": "基準にする場所（登録済みの聖地の名前・地名）",
    autocomplete: "off",
    enterkeyhint: "search",
    value: ui.near.pickQuery,
  });
  const results = h("div", { class: "seichi-near-pick-results", id: "seichi-near-pick-results", role: "list" });
  const drawPicks = () => {
    results.replaceChildren();
    const query = ui.near.pickQuery.trim();
    if (!query) return;
    const found = findNearBaseSpots(ui.index, query, 6);
    if (found.length === 0) {
      put(results, h("p", { class: "seichi-note", text: "登録済みの場所に見つかりませんでした。近くにある会場・観光地の名前でも探せます（駅名・住所の検索は外部のサービスが必要なため、使っていません）。" }));
      return;
    }
    found.forEach((entry) =>
      put(
        results,
        h(
          "button",
          { class: "seichi-near-pick-item", type: "button", role: "listitem", dataset: { spotId: entry.id }, onclick: () => setNearBaseSpot(entry) },
          iconSvg("pin", "seichi-strip-icon"),
          h("span", { class: "seichi-near-pick-name", text: entry.spot.name }),
          h("small", { text: placeText(entry.spot) }),
        ),
      ),
    );
  };
  input.addEventListener("input", () => {
    ui.near.pickQuery = input.value;
    drawPicks();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  drawPicks();
  return h(
    "div",
    { class: "seichi-near-chooser", id: "seichi-near-chooser" },
    h("button", { class: "seichi-button seichi-near-here", type: "button", id: "seichi-near-here", onclick: () => { ui.callbacks.playClickSound?.(); startNearLocate(); } }, iconSvg("locate", "seichi-button-icon"), "現在地から探す"),
    h("p", { class: "seichi-near-or", text: "または、場所を選んでその近くを見る" }),
    h("div", { class: "seichi-search-field seichi-near-pick-field" }, iconSvg("search", "seichi-search-icon"), input),
    results,
    h("button", { class: "seichi-text-button seichi-near-areas", type: "button", id: "seichi-near-areas", onclick: () => { ui.callbacks.playClickSound?.(); setSearchView("areas"); } }, "地域・都道府県から探す（距離は出しません）"),
  );
}

// 閉じた「絞り込み」の中身（必要な人だけ）
function nearFilterFields() {
  const f = ui.filters;
  const rerender = () => {
    ui.near.shown = NEAR_PAGE_SIZE;
    renderSearchBody();
  };
  const setFilter = (key) => (value) => {
    ui.filters[key] = value;
    if (key === "region" && value) ui.filters.prefecture = "";
    if (key === "prefecture" && value) ui.filters.region = "";
    if ((key === "region" || key === "prefecture") && value && (ui.filters.scope === "overseas" || ui.filters.country)) setScope("all");
    rerender();
  };
  const usedPrefectures = PREFECTURES.filter((name) => ui.index.entries.some((entry) => entry.spot.prefecture === name));
  const members = listSeichiMembers(ui.index);
  return h(
    "div",
    { class: "seichi-field-grid", id: "seichi-near-fields" },
    selectField("seichi-near-distance", "距離（直線）", NEAR_DISTANCE_CHOICES_KM.map((km) => [String(km), km === 0 ? "指定なし" : `${km}km 以内`]), String(ui.near.maxKm), (value) => { ui.near.maxKm = Number(value) || 0; rerender(); }),
    // 【v444 filters】種類は複数選べるチップ（一覧と同じ）
    h("div", { class: "seichi-field seichi-field--wide", id: "seichi-near-section" }, h("span", { class: "seichi-field-label", text: "種類（複数選べます）" }), sectionChips(rerender, { id: "seichi-near-section-chips" })),
    // 【v447 seichi】SNS の投稿へのリンクの条件は区分とは別になったので、近くの聖地でも見えて外せるようにする（一覧で選んだ条件が見えないまま効かないように）。
    //   件数は全体の数で近くの一覧の数と合わないので出さない
    h("div", { class: "seichi-field seichi-field--wide", id: "seichi-near-sns" }, h("span", { class: "seichi-field-label", text: "SNS の投稿へのリンク（公式・本人・お店など）" }), snsPlatformChips({ lead: false, counts: false, id: "seichi-near-sns-platform-chips" })),
    ui.hasOverseas ? selectField("seichi-near-scope", "国内・海外", [["all", "すべて"], ["domestic", "国内"], ["overseas", "海外"]], f.country ? "overseas" : f.scope, (value) => { setScope(value); rerender(); }) : null,
    selectField("seichi-near-region", "地域", [["", "全国"], ...REGIONS.map((name) => [name, name])], f.region, setFilter("region")),
    selectField("seichi-near-prefecture", "都道府県", [["", "すべて"], ...usedPrefectures.map((name) => [name, name])], f.prefecture, setFilter("prefecture")),
    selectField("seichi-near-member", "メンバー", [["", "全員"], ...members.map((member) => [member.id, `${member.name}${member.graduated ? "（卒業）" : ""}`])], f.memberId, setFilter("memberId")),
    selectField("seichi-near-confirm", "確認状態", [["all", "すべて"], ["confirmed", "確認済みだけ"], ["fan-probable", "ファン調査による推定だけ"]], f.status, setFilter("status")),
    selectField("seichi-near-state", "自分の記録", [["all", "すべて"], ["wish", "行きたい場所"], ["unvisited", "まだ行っていない場所"], ["visited", "行った場所"]], f.state, setFilter("state")),
    selectField("seichi-near-visit", "訪問", [["all", "すべて（外から見るだけの場所も）"], ["ok", "一般に訪問できる場所だけ"]], ui.near.visitOkOnly ? "ok" : "all", (value) => { ui.near.visitOkOnly = value === "ok"; rerender(); }),
  );
}

// 【v438 UX 直し I-04】近くの聖地の一覧に出ている場所（地図にも同じ場所だけを出す）
function nearListNow() {
  return buildNearList(ui.index, ui.near.base, { filters: ui.filters, state: ui.store, maxKm: ui.near.maxKm, visitOkOnly: ui.near.visitOkOnly });
}

function prepareMapFromNear() {
  const list = nearListNow();
  ui.pendingNearFit = { base: ui.near.base, spotIds: list.items.slice(0, Math.min(Math.max(ui.near.shown, 5), 30)).map((item) => item.entry.id) };
  ui.mapCluster = null;
  ui.mapSelectedId = null;
  ui.mapFromNear = true;
  ui.mapNearShowAll = false;
}

function renderNearView(body) {
  const near = ui.near;
  const base = near.base;
  put(
    body,
    // 【v438 UX 直し I-06】画面の［戻る］と並んで「戻る」が2つに見えたので、行き先（ほかの探し方＝さがすのトップ）が分かる言葉に
    upLink("ほかの探し方（MV・メンバー・地域）", () => {
      resetFilters({ render: false });
      ui.outsideView = null;
      setSearchView("hub", { restore: true });
    }),
    h("h3", { class: "seichi-view-title" }, iconSvg("locate", "seichi-view-icon"), "近くの聖地"),
  );
  // 基準の行：「現在地から近い順（直線距離）」［現在地を取り直す］［場所を変える］／「〇〇から近い順」［現在地から探す］［場所を変える］
  const baseLine = h("div", { class: "seichi-near-base", id: "seichi-near-base", role: "status" });
  if (base) {
    put(
      baseLine,
      h("p", { class: "seichi-near-base-text" }, iconSvg(base.kind === "here" ? "locate" : "pin", "seichi-strip-icon"), h("b", { text: base.kind === "here" ? "現在地" : base.label }), h("span", { text: "から近い順（直線距離）" })),
      h(
        "div",
        { class: "seichi-near-base-actions" },
        h("button", { class: "seichi-text-button", type: "button", id: "seichi-near-refresh", text: base.kind === "here" ? "更新" : "現在地から探す", "aria-label": base.kind === "here" ? "現在地を取り直す" : null, onclick: () => { ui.callbacks.playClickSound?.(); startNearLocate(); } }),
        h("button", { class: "seichi-text-button", type: "button", id: "seichi-near-change", text: near.chooserOpen ? "場所を選ぶのをやめる" : "場所を変える", onclick: () => { ui.callbacks.playClickSound?.(); ui.near.chooserOpen = !ui.near.chooserOpen; renderSearchBody(); } }),
      ),
    );
    if (base.kind === "here") put(baseLine, h("p", { class: "seichi-note seichi-near-accuracy", text: nearAccuracyText(base) }));
    // 【v439】誤差が大きい（Wi-Fi・基地局だけの位置など）ときは、近い順が目安だと分かるように
    if (base.kind === "here" && Number(base.accuracy) > NEAR_ROUGH_ACCURACY_METERS) put(baseLine, h("p", { class: "seichi-note seichi-near-rough", id: "seichi-near-rough", text: `位置の誤差が大きいため（${formatDistance(base.accuracy)}）、近い順は目安です。屋外で［更新］を押すと、より正確になることがあります。` }));
  }
  put(body, baseLine);
  // 【v439】移動したときの帯（recheckNearQuietly が差し込む所）
  put(body, h("div", { id: "seichi-near-moved-slot" }, nearMovedBanner()));
  if (near.status === "locating") {
    put(body, h("p", { class: "seichi-inline-message seichi-near-message", id: "seichi-near-status", role: "status", text: near.message }));
    // 取り直しのときは、今の一覧をそのまま見せる（初めて取るときは、まだ一覧が無い）
    if (!base) return;
  } else if (shouldRecheckNear()) {
    // 場所の詳細などから戻ってきた：前に確かめてから時間がたっていれば、そっと確かめる（一覧は並べ替えない）
    recheckNearQuietly();
  }
  if (near.message) put(body, h("p", { class: "seichi-inline-message seichi-near-message is-warn", id: "seichi-near-status", role: "status", text: near.message }));
  if (near.message && near.permissionHint) {
    put(body, h("details", { class: "seichi-near-permission-help", id: "seichi-near-permission-help" }, h("summary", { text: "許可し直すには" }), h("p", { text: near.permissionHint })));
  }
  if (!base || near.chooserOpen) {
    put(body, nearChooser());
    if (!base) {
      put(body, h("p", { class: "seichi-note", text: "現在地は、近い順に並べるのに1回だけ使います。端末に保存せず、どこにも送りません。" }));
      return;
    }
  }

  const list = buildNearList(ui.index, base, { filters: ui.filters, state: ui.store, maxKm: near.maxKm, visitOkOnly: near.visitOkOnly });
  const active = nearActiveFilterCount();
  const more = h("details", { class: "seichi-more-filters seichi-near-filters", id: "seichi-near-filters" }, h("summary", { text: active ? `絞り込み（${active}）` : "絞り込み", title: "距離・種類・地域・メンバーなど" }), nearFilterFields());
  if (near.filtersOpen) more.open = true;
  more.addEventListener("toggle", () => {
    ui.near.filtersOpen = more.open;
  });
  const toMap = h(
    "button",
    {
      class: "seichi-button seichi-button--small seichi-button--ghost seichi-to-map",
      type: "button",
      id: "seichi-near-to-map",
      disabled: list.items.length === 0,
      // 地図：同じ条件（ui.filters・距離の範囲）のまま、基準の場所と近い場所が入るように動かす。［さがす］へ戻ると同じ一覧の同じ位置
      onclick: () => switchTab("map"),
    },
    iconSvg("map", "seichi-button-icon"),
    "地図で見る",
  );
  put(
    body,
    h("div", { class: "seichi-result-tools seichi-near-tools" }, more, toMap),
    h(
      "p",
      { class: "seichi-mv-count", id: "seichi-near-count", role: "status" },
      active ? h("span", { class: "seichi-filter-banner-label", text: "絞り込み中" }) : null,
      h("b", { text: `${list.items.length}か所` }),
      // 【v438 UX 直し I-18】全体の数（トップの数）と違う理由を、数の横に短く。くわしくは一覧の下の注意書き
      near.maxKm > 0 ? `（直線 ${near.maxKm}km 以内）` : active ? "" : h("span", { class: "seichi-near-count-scope", text: `（全 ${list.matched}か所のうち、位置が分かり訪問できる場所）` }),
      active
        ? h("button", {
            class: "seichi-text-button",
            type: "button",
            id: "seichi-near-clear",
            text: "条件を解除",
            onclick: () => {
              resetFilters({ render: false });
              ui.near = { ...ui.near, maxKm: 0, visitOkOnly: false, shown: NEAR_PAGE_SIZE };
              renderSearchBody();
            },
          })
        : null,
    ),
  );
  // 【v439】いちばん近い場所が遠い（海外・離島など）ときは、一覧の前に一言（国内を優先しているのではなく、近くに登録が無いと分かるように）
  if (list.nearestDistance !== null && list.nearestDistance > NEAR_FAR_METERS && near.maxKm === 0) {
    put(body, h("p", { class: "seichi-note seichi-near-far", id: "seichi-near-far", text: `直線 ${NEAR_FAR_METERS / 1000}km 以内に、登録された場所はありません。いちばん近い場所は直線 ${formatDistance(list.nearestDistance)} です（国内・海外を分けずに、近い順に並べています）。` }));
  }
  const listBox = h("div", { class: "seichi-results seichi-near-list", id: "seichi-near-list" });
  put(body, listBox);
  // 【v439】この国の広い範囲の情報は、100km 以内の場所のすぐ後ろ（遠い国の場所より前）に入れる
  //   （セブ：空港 10km → セブ島・マクタン島など → 台湾 1,421km の順。位置の分かる近い場所を押し下げない）
  const wideBox = nearWideBox(list);
  const wideAt = Math.min(near.shown, list.items.filter((item) => item.distance <= NEAR_FAR_METERS).length);
  if (list.items.length === 0) {
    put(listBox, wideBox);
    put(listBox, h("div", { class: "seichi-empty-box" }, h("p", { class: "seichi-empty", text: near.maxKm > 0 ? `直線 ${near.maxKm}km 以内に、条件に合う場所はありません。` : "条件に合う場所はありません。" }), h("p", { class: "seichi-note", text: "距離の範囲を広げるか、条件を解除してください。" })));
  } else {
    const nearCard = (item) => spotCard(item.entry, { distanceText: base.kind === "spot" && item.entry.id === base.spotId ? "基準にした場所" : `直線 ${formatDistance(item.distance)}`, lean: true });
    const within = list.items.filter((item) => item.distance <= NEAR_FAR_METERS).length;
    list.items.slice(0, near.shown).forEach((item, i) => {
      if (i === wideAt) put(listBox, wideBox);
      put(listBox, nearCard(item));
    });
    if (wideAt >= Math.min(near.shown, list.items.length)) put(listBox, wideBox);
    const note = keptVisualNote(listBox);
    // 【v440】［もっと見る］は今の一覧の後ろに足す（作り直さない）。「この国の広い範囲」の箱は、100km 以内の場所のすぐ後ろへ動かす
    put(
      listBox,
      moreButton({
        id: "seichi-near-more",
        items: list.items,
        shown: near.shown,
        pageSize: NEAR_PAGE_SIZE,
        unit: "か所",
        renderItem: nearCard,
        onShown: (count) => { ui.near.shown = count; note.refresh(); },
        insert: (button, added, from, to) => {
          if (!wideBox) return button.before(...added);
          const nextWideAt = Math.min(to, within);
          added.forEach((card, offset) => {
            if (from + offset === nextWideAt && nextWideAt > from) button.before(wideBox);
            button.before(card);
          });
          if (nextWideAt >= to) button.before(wideBox);
        },
      }),
    );
    // 【v438 UX 直し I-04】一覧の下にも［地図で見る］：上まで戻らずに地図へ（戻ったら、今見ていた位置）
    put(listBox, h("button", { class: "seichi-button seichi-button--small seichi-button--ghost seichi-to-map seichi-near-to-map-bottom", type: "button", id: "seichi-near-to-map-bottom", onclick: () => switchTab("map") }, iconSvg("map", "seichi-button-icon"), "この一覧を地図で見る"));
    put(listBox, note.element);
  }
  // 上の「この国の、位置が細かく分からない場所」に出した分は、出していない数から除く
  const notLocatedOther = list.notLocated - list.wideNearby.length;
  const skipped = [notLocatedOther > 0 ? `位置の詳細が分からない・国や島までしか分からない場所 ${notLocatedOther}か所` : "", list.noVisit > 0 ? `訪問をおすすめしない場所 ${list.noVisit}か所` : ""].filter(Boolean);
  put(
    body,
    h("p", { class: "seichi-note seichi-near-note", id: "seichi-near-note", text: `距離は2点を結んだ直線の距離です（道のりではありません。行き方は場所の詳細から Google マップで）。${skipped.length ? `${skipped.join("と、")}は、この一覧に出していません（［すべての聖地］で見られます）。` : ""}` }),
    // 【v439】地図の画像の通信と「現在地を送らない」の違い（同じことに見えて分かりにくい、という指摘）
    base.kind === "here" ? h("p", { class: "seichi-note seichi-near-map-note", id: "seichi-near-map-note", text: NEAR_MAP_TILE_NOTE }) : null,
  );
}

// 【v439】近くの聖地：基準の国の「広い範囲の情報」（島・都市・国までしか分からない海外の場所）。距離は付けない
function nearWideBox(list) {
  if (!list.wideNearby.length) return null;
  const countryName = list.wideNearby[0].countryName ?? countryOf(list.baseCountry)?.name ?? list.baseCountry;
  const box = h(
    "details",
    { class: "seichi-near-wide", id: "seichi-near-wide" },
    h("summary", { text: `${countryName}の、位置が細かく分からない場所 ${list.wideNearby.length}か所（距離なし）` }),
    h("p", { class: "seichi-note", text: "島・都市・国までしか分かっていない場所です。その中のどこかが分からないので、距離は出していません。" }),
    h("div", { class: "seichi-results seichi-near-wide-list" }, ...list.wideNearby.map((entry) => spotCard(entry, { distanceText: SEICHI_PLACE_LEVEL_LABELS[entry.spot.placeLevel] ? `${SEICHI_PLACE_LEVEL_LABELS[entry.spot.placeLevel]}まで分かる` : "", lean: true }))),
  );
  // 近くに場所が少ない（30km 以内に3か所未満）ときは開いておく。近くに場所が多いときは閉じて、近い順の一覧を先に
  const nearCount = list.items.filter((item) => item.distance <= NEAR_WIDE_CLOSED_WITHIN_METERS).length;
  box.open = ui.near.wideOpen ?? nearCount < 3;
  box.addEventListener("toggle", () => {
    ui.near.wideOpen = box.open;
  });
  return box;
}

// ---- 【v438】地域から探す（地域 → 都道府県・海外の国 → その場所の一覧〈北から〉） ----
function openAreaResults({ region = "", prefecture = "", country = "", overseas = false } = {}) {
  ui.callbacks.playClickSound?.();
  resetFilters({ render: false });
  if (overseas || country) setScope("overseas", country);
  ui.filters.region = region;
  ui.filters.prefecture = prefecture;
  ui.viewScroll.areas = window.scrollY;
  ui.view = "results";
  ui.resultsFrom = "areas";
  ui.resultsShown = RESULTS_PAGE_SIZE;
  renderSearchBody();
  scrollToTopNow();
}

function renderAreasView(body) {
  const counts = buildAreaCounts(ui.index);
  put(
    body,
    upLink("さがすのトップへ", () => setSearchView("hub", { restore: true })),
    h("h3", { class: "seichi-view-title" }, iconSvg("map", "seichi-view-icon"), "地域から探す"),
    h("p", { class: "seichi-panel-lead", text: "都道府県を押すと、その場所の聖地の一覧（北から）。今いる所から近い順は［近くの聖地を探す］で。" }),
  );
  const box = h("div", { class: "seichi-areas", id: "seichi-areas" });
  const section = (name, total, onHead, chips) =>
    h(
      "section",
      { class: "seichi-area", dataset: { region: name } },
      h("button", { class: "seichi-area-head", type: "button", dataset: { areaRegion: name }, onclick: onHead }, h("b", { text: name }), h("span", { class: "seichi-area-count", text: `${total}か所` }), iconSvg("chevron", "seichi-chevron-icon")),
      h("div", { class: "seichi-area-prefs" }, chips),
    );
  counts.regions.forEach((region) => {
    put(
      box,
      section(
        region.region,
        region.total,
        () => openAreaResults({ region: region.region }),
        region.prefectures.map((item) => h("button", { class: "seichi-chip seichi-area-pref", type: "button", dataset: { areaPrefecture: item.name }, onclick: () => openAreaResults({ prefecture: item.name }) }, item.name, h("span", { class: "seichi-scope-count", text: String(item.total) }))),
      ),
    );
  });
  if (counts.countries.length > 0) {
    const overseasTotal = counts.countries.reduce((sum, item) => sum + item.total, 0);
    put(
      box,
      section(
        "海外",
        overseasTotal,
        () => openAreaResults({ overseas: true }),
        counts.countries.map((item) => h("button", { class: "seichi-chip seichi-area-pref", type: "button", dataset: { areaCountry: item.code }, onclick: () => openAreaResults({ country: item.code }) }, item.name, h("span", { class: "seichi-scope-count", text: String(item.total) }))),
      ),
    );
  }
  put(body, box);
}

// ======================================================================
// スポットのカード（一覧・地図・メンバー・作品・マイ巡礼で共通）
// ======================================================================
// 絵（その場所が出てくる公式の YouTube 動画のサムネイル、無ければ場所の種類の絵）・名前・地域・関係する作品（2つまで＋ほか N）・
// メンバー（メンバーカラーの小さな印）・確認済み／推定の札・♡（行きたい）。押すと詳細。
// 【v437】絵の優先（CONTRACTS B）：① この場所の写真 ② 関係する公式の動画のサムネイル ③ 場所の種類の絵。
// appearances（作品・メンバーを選んでいるときの、その登場だけ）を渡すと、②はその登場の動画からだけ選ぶ。
// 選んだ作品が SNS の投稿などで動画が無いときは、別の作品の動画のサムネイルを出さない（その作品の画像のように見えてしまうため。
// 本人のスクリーンショット 7abfefd3：Instagram の投稿を選ぶと、USJ のカードに別の動画「ユニ春ライブ2024」のサムネイルが出ていた）
// 【v473 planner 本人の依頼 §7】③ は「写真なし」の印（種類の小さな印＋文字）。前の種類の色の絵は、写真の代わりの画像にも見えたため。
//   ② の動画のサムネイルが読めない・YouTube に同意していないときも「写真なし」（前は種類の色の絵）
// 【v474 seichi 本人の依頼 §6】本人の答え：写真が無くても関連する公式動画があればサムネイルを使ってよい。ただし次の4つを見た目で分ける。
//   ① 施設の写真（「写真」などの札。seichiPlacePhoto.js）② 関連動画のサムネイル（「関連動画」の札・説明の title）
//   ③ 写真が登録されていない（「写真なし」。YouTube に同意する前もこれ＝YouTube の画像は読まない）
//   ④ 読み込めなかった画像（点線の枠。写真は「写真を読み込めません」（v475b。前は「写真を読めません」）、関連動画のサムネイルは「画像を読み込めません」（v474 は「画像を読めません」）。v473 までは動画が読めないと ③ と同じだった）
function spotVisual(entry, size = "card", { appearances = null } = {}) {
  const fallback = artOfCategory(entry.spot.category);
  const photo = spotPhotoOf(entry.spot.spotId);
  if (photo) return spotPhotoElement(photo, { size, fallback, badgeText: widePhotoBadge(entry) });
  const video = pickSpotVideo(appearances ? { ...entry, appearances } : entry);
  if (!video) return noPhotoElement(fallback, size);
  const thumb = videoThumbElement(video.videoId, {
    fallback,
    size,
    badge: RELATED_VIDEO_BADGE,
    fallbackElement: (reason) => noPhotoElement(fallback, size, { reason: reason === "error" ? "video-unavailable" : "none" }),
  });
  // 同意の前（画像を読まない）は「写真なし」の印がそのまま返る。そのときは動画の札・説明を付けない
  if (thumb.classList.contains("is-nophoto")) return thumb;
  thumb.dataset.visual = "video-thumb";
  thumb.title = RELATED_VIDEO_TITLE;
  return thumb;
}

// 【v442 seichi-photos】写真も公式の動画も無い場所の詳細のいちばん上。
// 前は横いっぱいの大きな色の絵（イベント会場は黄色・高さ 150〜220px）で、本人から「大きな黄色い代わりのイラストではなく、写真なしでも自然で見やすく」と依頼。
// 小さな種類の印（一覧のカードと同じ淡い色）＋「写真はまだありません」の短い帯にする（種類の名前はすぐ下の札にあるので繰り返さない）（高さ 約56px。名前がすぐ上に来る）。
// 3案（A 帯・B 小さな札だけ・C 点線の枠）を SE・13・Android で比べて A を採用（記録 C:\EqualLove-ai-lab\v442\seichi-photos\NOTES.md）
// 【v473 planner】reason "unavailable"：写真はあるが読み込めない（電波が無いなど）。前は横いっぱいの種類の色の絵になっていた
// 【v474 seichi 本人の依頼 §6】video-unavailable：写真は無く、関連動画のサムネイルを読み込めなかった（前は「写真はまだありません」と同じ帯で、読めなかったことが分からなかった）
const NO_PHOTO_HERO_TEXTS = {
  none: ["写真はまだありません", "自由に使える写真が見つかっていない場所です"],
  unavailable: ["写真を読み込めませんでした", "電波の状態などで、この場所の写真を表示できません"],
  // 【v475b seichi 本人の依頼 §5】2行目は写真のときと同じ「電波の状態などで、」の形に揃えた（読点を足しただけ。1行目と同じ言葉は繰り返さない）
  "video-unavailable": ["関連動画の画像を読み込めませんでした", "電波の状態などで、表示できません（この場所の写真はまだありません）"],
};
const NO_PHOTO_HERO_VISUALS = { none: "no-photo", unavailable: "photo-unavailable", "video-unavailable": "video-unavailable" };
function noPhotoHero(spot, { reason = "none" } = {}) {
  const [title, sub] = NO_PHOTO_HERO_TEXTS[reason] ?? NO_PHOTO_HERO_TEXTS.none;
  return h(
    "span",
    { class: "seichi-spot-hero-visual is-nophoto", dataset: { visual: NO_PHOTO_HERO_VISUALS[reason] ?? NO_PHOTO_HERO_VISUALS.none } },
    artElement(artOfCategory(spot.category), "mini"),
    h("span", { class: "seichi-spot-nophoto-text" }, h("b", { text: title }), h("span", { text: sub })),
  );
}

// 【v437 海外】島・都市・国・地域までしか分からない場所の写真：札を「島の写真」などに（撮影の場面の写真と誤解されないように）。ほかは null（ふつうの「写真」）
function widePhotoBadge(entry) {
  return entry?.wideArea ? `${SEICHI_PLACE_LEVEL_LABELS[entry.spot.placeLevel] ?? "場所"}の写真` : null;
}

// 作品で絞り込んでいるとき（ui.filters.workKey）は、その作品の登場だけ（カードの作品の行・絵に使う）。絞り込んでいなければ null
function contextAppearances(entry) {
  // 【v442 seichi-features】SNS の種類（TikTok など）で絞っているときは、その SNS の投稿がある登場を代表にする（なぜ一覧に出たかが作品の行で分かる）
  if (selectedSnsPlatforms().length > 0 && !ui.filters?.workKey) {
    const posted = postedAppearancesOf(entry);
    if (posted.length > 0) return posted;
  }
  if (!ui.filters?.workKey) return null;
  const matched = entry.appearances.filter((item) => workKeyOf(item) === ui.filters.workKey);
  return matched.length > 0 ? matched : null;
}

// 【v442 seichi-features】一覧を SNS の種類で絞っているときの、その種類。【v444 filters】複数選べるので配列（絞っていなければ空）
function selectedSnsPlatforms() {
  return ui.filters ? selectedSeichiSnsPlatforms(ui.filters) : [];
}
function postedAppearancesOf(entry) {
  const posted = selectedSnsPlatforms().flatMap((platform) => snsPlatformAppearances(entry, platform, ui.filters.memberId || null, ui.filters.includeGroupWide));
  return [...new Set(posted)];
}

// 一覧の下の短い説明：札の意味（「写真」＝場所の写真／「動画」＝公式の動画のサムネイル）。その一覧に出ているものだけ書く
function visualNote(container) {
  const hasPhoto = Boolean(container.querySelector('[data-visual="spot-photo"]:not([data-wide]):not([data-scene])'));
  const hasWidePhoto = Boolean(container.querySelector('[data-visual="spot-photo"][data-wide]'));
  // 【v437・CONTRACTS B2】＝LOVE がいた場所（場面・公演）に近い写真
  const hasScenePhoto = Boolean(container.querySelector('[data-visual="spot-photo"][data-scene]'));
  const hasVideo = Boolean(container.querySelector('[data-visual="video-thumb"]'));
  if (!hasPhoto && !hasWidePhoto && !hasScenePhoto && !hasVideo) return null;
  const parts = [];
  if (hasPhoto) parts.push("「写真」＝この場所の写真（作者・ライセンスは場所の詳細に）");
  if (hasScenePhoto) parts.push("「場面の場所の写真」など＝＝LOVE の場面・公演があった場所（の近く）の写真（同じ時の写真ではありません）");
  if (hasWidePhoto) parts.push("「島の写真」など＝島・地域そのものの写真（撮影の場面ではありません）");
  // 【v474 seichi】札の名前を「関連動画」に（施設の写真と誤解させない。本人の依頼 §6）
  if (hasVideo) parts.push("「関連動画」＝この場所が出てくる公式の動画のサムネイル（この場所の写真ではありません）");
  return h("p", { class: "seichi-note seichi-visual-note", text: `絵の札：${parts.join("／")}` });
}

// 【v440】［もっと見る］で足したあとも「絵の札」の説明を合わせる（説明の要素は作り直さず、文だけ直す）
function keptVisualNote(container) {
  const element = h("p", { class: "seichi-note seichi-visual-note", hidden: true });
  const refresh = () => {
    const fresh = visualNote(container);
    element.hidden = !fresh;
    element.textContent = fresh ? fresh.textContent : "";
  };
  refresh();
  return { element, refresh };
}

function worksLine(appearances) {
  if (appearances.length === 0) return "";
  // 【v438 E1】撮影協力の欄に名前があるだけ・取材記事で訪れただけの登場は、「MV」と書いても撮影地と断定しない（「MV（撮影協力）」）
  const titles = [...new Set(appearances.map((item) => `${appearanceKindText(item)}｜${item.title}${Number.isInteger(item.timeSeconds) ? `（${formatVideoTime(item.timeSeconds)} 付近）` : ""}`))];
  const shown = titles.slice(0, 2).join(" ／ ");
  return titles.length > 2 ? `${shown} ほか${titles.length - 2}` : shown;
}

function appearanceKindText(item) {
  return `${SEICHI_KIND_LABELS[item.kind] ?? ""}${item.evidenceKind === "credit-only" ? "（撮影協力）" : item.evidenceKind === "interview" ? "（取材記事）" : ""}`;
}

// 【v441 本人の iPhone】一覧のカードの作品の行は「代表の1つ」＋「ほか N件」。
// 前は2つの題名と動画の時刻（「MV｜＝LOVE「モラトリアム」MV ／ MV｜＝…」）を2行で切っていて、どちらも途中で「…」になった。
// 代表（いちばん上の登場）だけを書き、残りは数だけ（全部・時刻は場所の詳細に）。題名が長いときだけ2行で切る（全文は title）
function representativeWork(appearances) {
  if (appearances.length === 0) return null;
  const first = appearances[0];
  // 種類（MV・ライブ…）は場所の種類の札と重なるので書かない。撮影協力だけ・取材記事だけの登場は、撮影地と誤解されないように書く
  const text = isUncertainFilming(first) || first.evidenceKind === "credit-only" || first.evidenceKind === "interview" ? `${appearanceKindText(first)}｜${first.title}` : first.title;
  const others = new Set(appearances.map((item) => `${item.kind}|${item.title}`)).size - 1;
  return h(
    "span",
    { class: "seichi-card-works", title: worksLine(appearances) },
    // 「ほかN件」は右に寄せる浮き（float）なので先に置く。作品名の箱を grid・flex の中に置くと、WebKit が2行で切る箱（-webkit-box）を
    // 字の幅より狭く折った（1行目が半分空く）ため。読み上げは題名を先にしたいので、aria-hidden にして題名の後ろに隠し文字で同じことを読む
    others > 0 ? h("span", { class: "seichi-card-works-more", "aria-hidden": "true", text: `ほか${others}件` }) : null,
    h("span", { class: "seichi-card-works-title", text }),
    others > 0 ? h("span", { class: "visually-hidden", text: `（ほか${others}件）` }) : null,
  );
}

// 【v441】名前の後ろのかっこ（別名・場所の補足：「（日比谷野音）」「（海浜幕張駅〜幕張メッセの遊歩道・歩道橋）」）は、
// 一覧では名前のすぐ後ろに小さな字で。文字は1字も変えない（textContent は正式名称のまま・詳細にも同じ名前）。
// データに一覧用の短い名前の欄は無いので、名前を機械的に縮めることはしない（表示の工夫だけ）
export function cardNameParts(name) {
  const value = String(name ?? "");
  const match = /^(.*[^\s（(])(\s*[（(][^（()）]+[）)])$/u.exec(value);
  if (!match || [...match[1]].length < 2) return { main: value, sub: "" };
  return { main: match[1], sub: match[2] };
}

function cardNameElement(name, { compact = false } = {}) {
  const { main, sub } = cardNameParts(name);
  const element = h("span", { class: "seichi-card-name", title: compact ? name : null });
  // 文字の列は SE で 約170px（1行 11字ほど）。8字までのまとまりだけを折らない箱に入れる（はみ出さない）
  put(element, phrased("span", "seichi-card-name-main", main, { maxChars: 8 }), sub ? phrased("small", "seichi-card-name-sub", sub, { maxChars: 8 }) : null);
  return element;
}

// lean：【v438】近くの聖地の一覧用（写真・名前・所在地・距離・作品の行・札だけ。場面の説明・メンバーの行は出さない＝詰め込みすぎない）
function spotCard(entry, { appearances = null, compact = false, distanceText = null, lean = false } = {}) {
  const spot = entry.spot;
  const context = appearances ?? contextAppearances(entry);
  const shown = context ?? entry.appearances;
  const visited = ui.store.isVisited(spot.spotId);
  const wished = ui.store.isWished(spot.spotId);
  // 【v438】近くの聖地の一覧は、基準（現在地・選んだ場所）からの直線距離を渡す（「直線 約1.2km」）
  const distance = distanceText ?? (ui.origin && entry.located ? formatDistance(distanceMeters(ui.origin, spot)) : "");
  // 【v437 仕上げ】訪問をおすすめしない場所には「行きたい」を出さない（前に入れていた場所は、外せるように出す）
  const showWish = !(isNoVisitSpot(spot) && !wished);
  const open = h(
    "button",
    { class: "seichi-card-open", type: "button", onclick: () => openSpot(spot.spotId, { from: document.body.dataset.screen === "seichiRoute" ? "seichiRoute" : "seichi" }) },
    h("span", { class: "seichi-card-visual" }, spotVisual(entry, "card", { appearances: context })),
    h(
      "span",
      { class: "seichi-card-body" },
      // 小さいカード（地図のまとまり・マイ巡礼）は名前を2行まで（長い名前は「…」。全部は title と詳細で見られる）
      cardNameElement(spot.name, { compact }),
      h(
        "span",
        { class: "seichi-card-meta" },
        // 【v441】近くの聖地では距離がいちばん大事なので先頭に
        distance ? h("span", { class: "seichi-card-distance", text: distance }) : null,
        // 【v461 seichi10】最近追加した順のときだけ、アプリのデータに入った日（「12/23 追加」）。日付の無い場所には出さない
        !distance && ui.filters.sort === "added" && entry.latestAddedOn ? h("span", { class: "seichi-card-distance seichi-card-added", text: addedLabel(entry.latestAddedOn) }) : null,
        h("span", { class: "seichi-card-place", text: placeText(spot) }),
      ),
      representativeWork(shown),
      h(
        "span",
        { class: "seichi-card-badges" },
        // 【v441】場所の種類は札の行の先頭に（所在地の行を1行にする）
        h("span", { class: "seichi-card-category", text: SEICHI_CATEGORY_LABELS[spot.category] }),
        // 【v463 seichi11】何の場所か（分類の字で言えていない種類だけ・2つまで。例：飲食店の「メンバーが訪れた」・コラボの「開催予定」）
        ...cardRoleBadges(entry),
        // 【v442 seichi-features】SNS の種類で絞った一覧では、その SNS の投稿があることを札で（「TikTok の投稿」）
        // 【v444 filters】複数の SNS を選んでいるときは、その場所にある分だけ（「X・TikTok の投稿」）
        snsBadge(entry),
        spot.status === "fan-probable" ? badge("推定", "probable") : badge("確認済み", "confirmed"),
        // 【v438 E3】今の状態（facilityState）があればそれを、無ければ今までの closed
        facilityBadgeText(spot) ? badge(facilityBadgeText(spot), "closed") : spot.closed ? badge(spot.closed === "closed" ? "閉店・閉館" : "移転", "closed") : null,
        // 【v438 E1】出ている登場がみな撮影協力だけ・取材記事だけのとき
        shown.length > 0 && shown.every(isUncertainFilming) ? badge(evidenceLabel(shown[0], { short: true }), "muted") : null,
        visited ? badge("✓ 行った", "visited") : null,
        spot.visit === "no-visit" ? badge("地図に出さない場所", "muted") : entry.wideArea ? badge("広い範囲", "muted") : !entry.located ? badge("位置不明", "muted") : null,
        // 【v438 §4 安全に訪問】外から見るだけの場所（敷地・店内に入らない）は一覧でも分かるように
        spot.visit === "outside-only" ? badge("外から見るだけ", "muted") : null,
      ),
    ),
  );
  const wishButton = !showWish ? null : h(
    "button",
    {
      class: `seichi-wish-toggle${wished ? " is-on" : ""}`,
      type: "button",
      "aria-pressed": String(wished),
      "aria-label": wished ? `${spot.name}を行きたい場所から外す` : `${spot.name}を行きたい場所に入れる`,
      title: wished ? "行きたい場所から外す" : "行きたい場所に入れる",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        ui.store.setWished(spot.spotId, !ui.store.isWished(spot.spotId));
      },
    },
    iconSvg(wished ? "heartFill" : "heart", "seichi-wish-icon"),
    h("span", { class: "seichi-wish-label", text: wished ? "行きたい" : "行きたい" }),
  );
  return h("div", { class: `seichi-card${visited ? " is-visited" : ""}${compact ? " is-compact" : ""}${lean ? " is-lean" : ""}`, dataset: { spotId: spot.spotId } }, open, wishButton);
}

// 【v461 seichi10】「2026-12-23」→「12/23 追加」（今年でなければ「2025/12/23 追加」）。日本時間の今年で決める
function addedLabel(date) {
  const [year, month, day] = String(date).split("-").map(Number);
  const thisYear = Number(new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 4));
  return `${year === thisYear ? "" : `${year}/`}${month}/${day} 追加`;
}

function snsBadge(entry) {
  const has = selectedSnsPlatforms().filter((platform) => snsPlatformAppearances(entry, platform, ui.filters.memberId || null, ui.filters.includeGroupWide).length > 0);
  return has.length > 0 ? badge(`${has.map((platform) => SEICHI_SNS_PLATFORM_FILTER_LABELS[platform]).join("・")} の投稿`, "sns") : null;
}

// ======================================================================
// 地図
// ======================================================================

// 【2026-12-25 v465 info12】ピンの見方（開け閉めできる・初めは閉じる）。上の2行の凡例は名前だけなので、
//   色の意味（推定は押すと根拠・不確かな理由が出る）・字ごとの説明・字の無い白い丸・いちばん前の字だけ出す決まり・紫・数字の丸をここに書く。
//   地図は狭くしない（地図の下に置き、閉じているときは1行）
const legendPin = (className) => h("span", { class: `seichi-pin-wrap ${className}`.trim(), "aria-hidden": "true" }, h("span", { class: "seichi-pin" }));
function mapLegendHelp() {
  const markedRoles = SEICHI_PLACE_ROLES.filter((id) => SEICHI_PLACE_ROLE_MARKS[id]);
  const order = markedRoles.map((id) => SEICHI_PLACE_ROLE_MARKS[id]).join("→");
  const row = (pin, title, text) => h("li", { class: "seichi-map-legend-help-row" }, pin, h("span", { class: "seichi-map-legend-help-text" }, h("b", { text: title }), text));
  return h(
    "details",
    { class: "seichi-map-legend-help", id: "seichi-map-legend-help" },
    h("summary", { text: "ピンの見方（色・中の字の意味）" }),
    h("p", { class: "seichi-map-legend-help-title", text: "ピンの色" }),
    h(
      "ul",
      { class: "seichi-map-legend-help-list", id: "seichi-map-legend-help-colors" },
      row(legendPin(""), "確認済み：", "公式の発表・メンバー本人の投稿・施設の公式などで、場所を確かめています。"),
      row(legendPin("is-probable"), "推定：", "ファンの調査などによる場所です（公式の確認はありません）。ピンを押して［詳しく見る］を開くと、根拠と、不確かな理由が出ます。"),
      row(legendPin("is-selected"), "紫の大きいピン：", "いま選んでいる場所です（地図の下に説明が出ます）。"),
      row(h("span", { class: "seichi-map-legend-help-pair", "aria-hidden": "true" }, legendPin("is-wish"), legendPin("is-visited")), "行きたい（♥）・行った（✓）：", "自分で入れた印です。中の字の代わりに出ます。"),
    ),
    h("p", { class: "seichi-map-legend-help-title", text: "ピンの中の字（何の場所か）" }),
    h(
      "ul",
      { class: "seichi-map-legend-help-list", id: "seichi-map-legend-help-roles" },
      markedRoles.map((id) => row(legendPin(`is-role-${id}`), `${SEICHI_PLACE_ROLE_LABELS[id]}：`, SEICHI_PLACE_ROLE_TEXTS[id])),
      row(legendPin(""), `中が白い点（字なし）＝${SEICHI_PLACE_ROLE_LABELS.featured}：`, SEICHI_PLACE_ROLE_TEXTS.featured),
    ),
    h("p", { class: "seichi-map-legend-help-note", id: "seichi-map-legend-help-order", text: `種類が2つ以上ある場所は、${order} の順で、いちばん前の字だけをピンに出します。ピンを押すと、全部の種類が出ます。` }),
    h("p", { class: "seichi-map-legend-help-note", text: "数字の丸は、近くの場所のまとまりです。押すと、中の場所の一覧が出ます。" }),
  );
}

function buildMapPanel(panel) {
  put(
    panel,
    h("div", { class: "seichi-map-banner-slot", id: "seichi-map-banner" }),
    h(
      "div",
      { class: "seichi-map-toolbar" },
      h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-map-locate", onclick: onMapLocate }, iconSvg("locate", "seichi-button-icon"), "現在地を表示"),
      h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-map-search", onclick: () => { ui.callbacks.playClickSound?.(); switchTab("search", { sound: false }); document.getElementById("seichi-search-input")?.focus({ preventScroll: true }); } }, iconSvg("search", "seichi-button-icon"), "検索・絞り込み"),
    ),
    h("p", { class: "seichi-inline-message", id: "seichi-map-locate-message", role: "status", hidden: true }),
    // 【v437 海外】［すべて・国内・海外］（海外の場所があるときだけ）と、ピンのある場所の国内・海外の数
    h("div", { class: "seichi-map-scope-slot", id: "seichi-map-scope-slot" }),
    h(
      "div",
      // 浮く［戻る］を地図の上（拡大・縮小のボタン）に重ねない（js/floatingBack.js の data-floating-back-avoid）
      { class: "seichi-map-frame", "data-floating-back-avoid": "" },
      h("div", { class: "seichi-map", id: "seichi-map", role: "application", "aria-label": "聖地の地図（ピンを押すと場所の説明）" }),
      h("div", { class: "seichi-map-overlay", id: "seichi-map-overlay", role: "status" }),
    ),
    // 【v437】ピンの意味（行きたい＝♥・行った＝✓。色だけに頼らない）
    h(
      "ul",
      { class: "seichi-map-legend", id: "seichi-map-legend", "aria-label": "ピンの意味" },
      [
        ["", "確認済み"],
        ["is-probable", "推定"],
        ["is-wish", "行きたい"],
        ["is-visited", "行った"],
      ].map(([state, label]) => h("li", {}, h("span", { class: `seichi-pin-wrap ${state}`.trim(), "aria-hidden": "true" }, h("span", { class: "seichi-pin" })), label)),
    ),
    // 【v463 seichi11】ピンの中の字＝何の場所か（いちばん前の種類。押すと全部の種類が下に出る）
    h(
      "ul",
      { class: "seichi-map-legend seichi-map-legend--roles", id: "seichi-map-legend-roles", "aria-label": "ピンの中の字の意味" },
      SEICHI_PLACE_ROLES.filter((id) => SEICHI_PLACE_ROLE_MARKS[id]).map((id) => h("li", {}, h("span", { class: `seichi-pin-wrap is-role-${id}`, "aria-hidden": "true" }, h("span", { class: "seichi-pin" })), SEICHI_PLACE_ROLE_LABELS[id])),
    ),
    mapLegendHelp(),
    h("div", { class: "seichi-map-selected", id: "seichi-map-selected", "aria-live": "polite" }),
    h("div", { class: "seichi-map-unknown", id: "seichi-map-unknown", hidden: true }),
    // 【v439】地図の画像の通信と、現在地を送らないことの違い
    h("p", { class: "seichi-map-credit-note", text: "地図：© OpenStreetMap contributors（地図の右下）。地図の画像は、表示している範囲の分だけ OpenStreetMap から取り寄せます（現在地の数字は送りません。現在地の周りを表示すると、その周りの画像を取り寄せます）。地図が表示できないときも、［さがす］から全部の場所を見られます。" }),
  );
}

async function renderMapPanel() {
  const fromNear = Boolean(ui.mapFromNear && ui.near.base && !ui.mapNearShowAll);
  // 【v438 UX 直し I-04】近くの聖地の一覧から来たときは、一覧と同じ場所だけ（前は「284か所 すべての聖地を表示しています」になった）
  const nearList = fromNear ? nearListNow() : null;
  const results = fromNear ? nearList.items.map((item) => item.entry) : currentResults();
  const bannerSlot = document.getElementById("seichi-map-banner");
  if (bannerSlot) {
    bannerSlot.replaceChildren(fromNear ? nearMapBanner(nearList) : filterBanner({ where: "map" }));
    // 【v438】近くの聖地の一覧から来たとき：同じ条件・同じ位置の一覧へ戻る（1回で）
    if (ui.mapFromNear && ui.near.base) {
      bannerSlot.prepend(
        h("button", { class: "seichi-button seichi-button--small seichi-button--ghost seichi-map-back-near", type: "button", id: "seichi-map-back-near", onclick: () => switchTab("search") }, iconSvg("list", "seichi-button-icon"), `近くの聖地の一覧へ（${ui.near.base.kind === "here" ? "現在地" : ui.near.base.label}から近い順）`),
      );
    }
  }
  const scopeSlot = document.getElementById("seichi-map-scope-slot");
  if (scopeSlot && fromNear) {
    // 【v438 UX 直し I-04】近くの一覧から来た地図：［すべて・国内・海外］（全部の場所の数）は出さない。国内・海外は一覧の絞り込みと上の帯の条件
    scopeSlot.replaceChildren();
  } else if (scopeSlot) {
    const scopeCounts = countByScope(results);
    // 【v441 fix-photo V-16】上の札の数（国内 435・海外 23）とピンの数が違う理由を、同じ行で言う（前：理由が地図のずっと下にしか無かった）
    const noPin = countNotOnMap(results).total;
    scopeSlot.replaceChildren();
    put(
      scopeSlot,
      scopeChips({ where: "map" }),
      ui.hasOverseas
        ? h(
            "p",
            { class: "seichi-map-scope-count", id: "seichi-map-scope-count" },
            "地図のピン：",
            h("b", { text: `国内 ${scopeCounts.domesticLocated}か所` }),
            "・",
            h("b", { text: `海外 ${scopeCounts.overseasLocated}か所` }),
            noPin > 0 ? h("span", { class: "seichi-map-scope-nopin", id: "seichi-map-scope-nopin", text: `（残りの ${noPin}か所は、位置が分からないなどの理由でピンなし。一覧と地図の下の説明にあります）` }) : null,
          )
        : null,
    );
  }
  const unknownNote = document.getElementById("seichi-map-unknown");
  if (unknownNote && fromNear) {
    // 近くの一覧は、位置の分からない場所・訪問をおすすめしない場所を初めから入れない（一覧の下の説明と同じ）
    unknownNote.hidden = true;
    unknownNote.replaceChildren();
  } else if (unknownNote) {
    // 【v437】前は「位置の詳細が分からない 14か所」「自由に入れるとは限らない 11か所」を別々の文で書き、
    // データの集計の「位置不明 20」（訪問をおすすめしない場所 6か所を含む）と数が合わないように見えた。
    // 今は合計（地図にピンが無い場所）を先に書き、内訳が足し算で合うようにする（NOTES の 2）
    const counts = countNotOnMap(results);
    unknownNote.hidden = counts.total === 0;
    unknownNote.replaceChildren();
    if (counts.total > 0) {
      put(
        unknownNote,
        h("p", { class: "seichi-map-unknown-title" }, h("b", { text: `地図にピンを出していない場所：${counts.total}か所` }), "（どれも［さがす］の一覧で見られます）"),
        h(
          "ul",
          { class: "seichi-map-unknown-list" },
          counts.unknownOnly > 0 ? h("li", { text: `位置の詳細が分からない ${counts.unknownOnly}か所` }) : null,
          // 【v437 海外】島・都市・国までしか分からない場所（中心に点を作らない）
          counts.wideArea > 0 ? h("li", { text: `島・都市・国までしか分からない（広い範囲の情報）${counts.wideArea}か所${counts.wideAreaOverseas > 0 && counts.wideAreaOverseas < counts.wideArea ? `（うち海外 ${counts.wideAreaOverseas}か所）` : counts.wideAreaOverseas > 0 ? "（海外）" : ""}` }) : null,
          counts.noVisit > 0 ? h("li", { text: `一般の人が自由に入れるとは限らない ${counts.noVisit}か所${counts.noVisitUnknown > 0 ? `（うち ${counts.noVisitUnknown}か所は位置も分からない）` : ""}` }) : null,
        ),
      );
    }
  }
  // 選んでいたピン・まとまりが、今の絞り込みに無ければ外す
  const visibleIds = new Set(results.map((entry) => entry.id));
  if (ui.mapSelectedId && !visibleIds.has(ui.mapSelectedId) && !ui.pendingFocusSpotId) ui.mapSelectedId = null;
  if (ui.mapCluster) ui.mapCluster = ui.mapCluster.filter((id) => visibleIds.has(id));
  renderMapSelected();
  await ensureMainMap();
  if (ui.map && ui.mapState === "ready") {
    ui.map.refreshSize();
    ui.map.setSpots(results, { stateOf: (spotId) => (ui.store.isVisited(spotId) ? "visited" : ui.store.isWished(spotId) ? "wish" : ""), roleOf: pinRoleOf });
    const key = JSON.stringify({ ...ui.filters, sort: "" });
    // 【v470 係G1】この描き直しで地図の位置を決めたか（詳細の［アプリの地図で見る］・詳細から戻ったとき）。決めたときは現在地へ動かさない
    let placed = false;
    const restore = ui.pendingMapRestore;
    ui.pendingMapRestore = null;
    // 【v473 back 本人の依頼 §8】この描き直しが「新しく開いてから最初に地図の位置を決める」ときか（下のどれかの枝で位置を決めたら使い切る）
    const freshOpen = ui.mapAutoStartPending;
    if (ui.pendingNearFit || ui.pendingFocusSpotId || (restore && ui.mapFittedKey === key) || ui.mapFittedKey !== key) ui.mapAutoStartPending = false;
    if (ui.pendingNearFit) {
      // 【v438】近くの聖地の一覧から：基準の場所と、近い順の上から8か所が入るように（同じ条件のピンは全部出ている）
      const { base, spotIds } = ui.pendingNearFit;
      ui.pendingNearFit = null;
      const nearest = spotIds.slice(0, 8).map((id) => ui.index.byId.get(id)).filter(Boolean);
      ui.map.fitToSpots([{ located: true, spot: { lat: base.lat, lng: base.lng } }, ...nearest], { animate: false });
      ui.mapFittedKey = key;
    } else if (ui.pendingFocusSpotId) {
      const spotId = ui.pendingFocusSpotId;
      ui.pendingFocusSpotId = null;
      ui.mapSelectedId = spotId;
      ui.mapCluster = null;
      if (!ui.map.focusSpot(spotId)) ui.map.fitToSpots(results);
      renderMapSelected();
      ui.mapFittedKey = key;
      placed = true;
    } else if (restore && ui.mapFittedKey === key) {
      // 【v470 係G1】詳細から［戻る］：開く直前の中心・ズームへ動きなしで戻す（日本・現在地を一瞬も出さない）。条件は詳細へ行く前と同じなので合わせ直さない
      restoreMapView(restore);
      placed = true;
    } else if (ui.mapFittedKey !== key && isSeichiFilterRemovalOnly(parseFittedFilters(ui.mapFittedKey), ui.filters)) {
      // 【v474 seichi 本人の依頼 §8】条件を外しただけ（検索語を消した・メンバーを外した・［条件をすべて外す］など）：
      //   日本の全体にも現在地にも戻さず、利用者が最後に見ていた地図の中心・ズームのまま（ピンだけ増える）。
      //   v473 までは日本の全体（v472 までは現在地）へ合わせ直していた。条件を足した・変えたときは今までどおり下の枝で合わせる
      ui.mapFittedKey = key;
    } else if (ui.mapFittedKey !== key) {
      // 絞り込みが変わったら、その場所が全部見えるように動かす（【v437 海外】海外を選んだときだけ国・地域の範囲へ）
      const fitted = fitMapToResults(results);
      ui.mapFittedKey = key;
      // 【v437 本人の指示】条件なしで開いたときは、日本を出してから現在地へ（取れなければ日本のまま）
      // 【v473 back 本人の依頼 §8】「開いたとき」＝ホームなどから新しく開いて最初に地図を出したときだけ。
      //   v471 までは、条件を外したとき（「仙台」で探して検索語を消した・絞り込みを外した）にも現在地へ戻していた（現在地を一度取っていれば、すぐ千葉へ）。
      //   今は日本の表示まで（現在地の印は出す）。現在地へは［現在地を表示］で動く
      // 【v474 seichi】条件を外しただけのときは上の枝（地図を動かさない）に入るので、ここに来るのは
      //   新しく開いて最初に地図を出したとき・条件を足した／変えたとき・前の条件が分からない（地図を作り直した）ときだけ
      if (freshOpen && fitted?.mode === "domestic" && !filtersAreActive()) ui.mapStartPromise = startMapFromCurrentLocation();
    }
    if (ui.mapSelectedId) ui.map.setSelected(ui.mapSelectedId);
    // 【v470 係G1 不具合の原因】前は ui.origin（［現在地を表示］・近くの聖地・近い順で取った現在地）があると、描き直すたびに
    //   地図を現在地へ動かしていた（showUserPosition の center の初めの値は true）。詳細から［戻る］・［行きたい］を押した・写真の機能が変わった、
    //   のどれでも描き直すので、仙台を見ていても千葉の現在地へ戻った（2026-12-28 本人の iPhone）。
    //   今は、その現在地を取ったあとの最初の1回だけ（タブを地図へ移したときなど。今までの動き）現在地へ動かし、あとは印だけ。
    //   この描き直しで位置を決めた（詳細から戻った・［アプリの地図で見る］）ときは、最初の1回でも動かさない
    // 【v471 resume 本人の依頼 §7】v470 では「その現在地を取ったあと最初の1回」は動かしていた（近い順・近くの聖地で現在地を取ったあと、
    //   地図のタブへ移ったときなど）。本人は「現在地を表示する操作をしたときだけ」を望んでいるので、今は印だけを出し、
    //   動かすのは ①［現在地を表示］（onMapLocate）②マイ巡礼の近くの聖地の［地図で見る］（pendingOriginCenter）③開いたときの現在地（v437・新しく開いたとき）だけ。
    //   この描き直しで位置を決めた（詳細から戻った・［アプリの地図で見る］）ときは、②でも動かさない
    if (ui.origin) {
      const center = !placed && ui.pendingOriginCenter === ui.origin;
      ui.pendingOriginCenter = null;
      ui.map.showUserPosition(ui.origin, { center });
      ui.mapOriginCentered = center ? ui.origin : ui.mapOriginCentered;
    } else if (ui.mapStartPosition) ui.map.showUserPosition(ui.mapStartPosition, { center: false });
  }
}

// 【v474 seichi】前に地図を合わせたときの条件（mapFittedKey は条件の JSON）。まだ合わせていない・読めないときは null
function parseFittedFilters(fittedKey) {
  if (typeof fittedKey !== "string") return null;
  try {
    const parsed = JSON.parse(fittedKey);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

// 【v438 UX 直し I-04】近くの聖地の一覧から来た地図の帯：何を出しているか（一覧と同じ数・同じ条件）と、全部を出すボタン
function nearMapBanner(list) {
  const base = ui.near.base;
  const labels = [...describeSeichiFilters(ui.filters, ui.index), ui.near.maxKm > 0 ? `直線 ${ui.near.maxKm}km 以内` : "", ui.near.visitOkOnly ? "一般に訪問できる場所だけ" : ""].filter(Boolean);
  return h(
    "div",
    { class: "seichi-filter-banner is-near", role: "status", dataset: { filterBanner: "map-near" }, id: "seichi-map-near-banner" },
    h("p", { class: "seichi-filter-banner-count" }, h("b", { text: `${list.items.length}か所` }), `　近くの聖地の一覧と同じ場所（${base.kind === "here" ? "現在地" : base.label}から近い順）`),
    labels.length ? h("p", { class: "seichi-filter-banner-conditions" }, labels.map((label) => h("span", { class: "seichi-filter-chip", text: noBreakOr(label) }))) : null,
    h("button", {
      class: "seichi-text-button seichi-map-show-all",
      type: "button",
      id: "seichi-map-show-all",
      text: "すべての聖地を地図に出す",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        ui.mapNearShowAll = true; // ［近くの聖地の一覧へ］は残す
        renderMapPanel();
      },
    }),
  );
}

// 【v437 海外】地図をどこへ動かすか：
//  ・海外を選んだ・国を選んだ：その国・地域の範囲（js/seichiOverseas.js の表）。ピンが無くても範囲へ動くだけ。海外の場所が無ければ広い範囲
//  ・それ以外（初め・国内・すべて）：今までどおり日本の場所のピンが全部見えるように（海外のピンは入れない＝開いたときは日本）。
//    条件に合う国内の場所が無く、海外の場所だけ（「パリ」で探したなど）のときは、その海外のピンへ
// 戻り値：{ mode: "overseas" | "domestic" | "overseas-results" }（テスト用）
function fitMapToResults(results) {
  if (!ui.map) return null;
  const overseasMode = ui.filters.scope === "overseas" || Boolean(ui.filters.country);
  if (overseasMode) {
    const bounds = overseasViewBounds(results, ui.filters.country) ?? overseasViewBounds(ui.index.entries, ui.filters.country) ?? (ui.filters.country ? countryOf(ui.filters.country)?.bounds ?? null : null);
    // 国を選んだときは国の範囲、「海外」はピンの範囲（1か所だけでも寄りすぎないよう、引いた所まで）
    if (bounds) ui.map.fitToBounds(bounds, { maxZoom: ui.filters.country ? 12 : 5 });
    else ui.map.setWideView(SEICHI_WORLD_VIEW.center, SEICHI_WORLD_VIEW.zoom);
    return { mode: "overseas", bounds };
  }
  const domestic = results.filter((entry) => !entry.overseas);
  const overseasLocated = results.filter((entry) => entry.overseas && entry.located);
  if (!domestic.some((entry) => entry.located) && overseasLocated.length > 0) {
    ui.map.fitToSpots(overseasLocated);
    return { mode: "overseas-results" };
  }
  // 条件なし（開いたとき）は、このあと現在地へ動かすので、日本の表示は動きなしですぐ出す
  ui.map.fitToSpots(domestic, { animate: filtersAreActive() });
  return { mode: "domestic" };
}

// ---- 【v437 本人の指示 2026-12-05】地図を開いたときは現在地から ----
// ・条件なしで地図を開いたとき（このモードで初めて地図を出したとき・条件を外したとき）だけ。詳細の［アプリの地図で見る］・絞り込み・海外の国を選んだときは、そちらを優先
// ・位置の許可がすでにある（granted）ならすぐ取る。まだ聞いていなければ、ここで端末の確認が出る（本人の明示の依頼）。断られた（denied）なら聞かない
// ・まず日本（今までの表示）を出しておき、現在地が取れたらそこへ動かす。断られた・取れない・時間切れ（MAP_START_DEADLINE_MS）なら日本のまま
// ・取れる前に利用者が地図を動かした・ピンを押したときは、地図を動かさない（現在地の印だけ出す）
// ・現在地は、この地図を動かすのと印を出すのにだけ使う（ui.mapStartPosition。メモリーの中だけ。モードを出たら忘れる）。
//   保存しない（localStorage・IndexedDB に書かない）・外へ送らない・ログに出さない。一覧の距離・近い順（ui.origin）には使わない
const MAP_START_DEADLINE_MS = 8000;
const MAP_START_ZOOM = 12;

function permissionsOf() {
  if (ui.callbacks?.permissions !== undefined) return ui.callbacks.permissions;
  return typeof navigator !== "undefined" ? navigator.permissions ?? null : null;
}

// 地図の初めの位置に使う現在地。戻り値：{ position: { lat, lng, accuracy } | null, reason: "ok" | "denied" | "unavailable" | "error" | "timeout" }
export async function requestMapStartPosition({ deadlineMs = MAP_START_DEADLINE_MS } = {}) {
  const geolocation = geolocationOf();
  if (!geolocation || typeof geolocation.getCurrentPosition !== "function") return { position: null, reason: "unavailable" };
  try {
    const status = await permissionsOf()?.query?.({ name: "geolocation" });
    if (status?.state === "denied") return { position: null, reason: "denied" };
  } catch {
    // permissions が使えない端末（古いブラウザ）：そのまま現在地を聞く（端末が許可を確かめる）
  }
  let timer = null;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ position: null, reason: "timeout" }), deadlineMs);
  });
  const asked = requestPositionOnce({ highAccuracy: false, timeout: deadlineMs, maximumAge: 300000 }).then((result) =>
    result.error ? { position: null, reason: result.code === 1 ? "denied" : result.code === 3 ? "timeout" : "error" } : { position: result, reason: "ok" },
  );
  const result = await Promise.race([asked, deadline]);
  clearTimeout(timer);
  return result;
}

// 【v471 resume】地図の中心・ズーム（にせものの地図で getCenter が無いときは null＝比べない）
function currentMapViewSafe() {
  try {
    const center = ui.map?.getCenter?.();
    const zoom = ui.map?.getZoom?.();
    return center && Number.isFinite(center.lat) && Number.isFinite(zoom) ? { lat: center.lat, lng: center.lng, zoom } : null;
  } catch {
    return null;
  }
}
// 同じ位置か。地図の大きさを測り直したとき（invalidateSize）の半ピクセルほどのずれは同じとみなす（そのズームで約3ピクセル以内）。
// どちらかが分からなければ同じとみなす（今までの動き）
function sameMapView(a, b) {
  if (!a || !b) return true;
  const tolerance = (360 / (256 * 2 ** a.zoom)) * 3;
  return a.zoom === b.zoom && Math.abs(a.lat - b.lat) < tolerance && Math.abs(a.lng - b.lng) < tolerance;
}

async function startMapFromCurrentLocation() {
  if (!ui.map) return null;
  const token = (ui.mapStartToken = (ui.mapStartToken ?? 0) + 1);
  let moved = false;
  const stop = ui.map.onUserInteract?.(() => {
    moved = true;
  });
  // 【v471 resume】取りに行く前の地図の位置（中心・ズーム）。遅れて届いたときに、利用者が検索・タブ・ボタンなど
  //   地図の外の操作で位置を変えていたら（指の操作は onUserInteract で分かるが、それ以外は分からなかった）動かさない
  const viewBefore = currentMapViewSafe();
  const manualBefore = ui.mapManualView ?? 0; // 【v475 seichi】待っている間に［日本全体］を押したら動かさない
  const known = ui.origin ?? ui.mapStartPosition;
  const result = known ? { position: known, reason: "ok" } : await requestMapStartPosition();
  stop?.();
  if (token !== ui.mapStartToken || !ui.map) return { ...result, applied: false };
  if (!known && !sameMapView(viewBefore, currentMapViewSafe())) moved = true;
  ui.mapStartReason = result.reason;
  if (!result.position) return { ...result, applied: false };
  ui.mapStartPosition = { lat: result.position.lat, lng: result.position.lng, accuracy: result.position.accuracy };
  // 地図の画面を出たまま・利用者が先に動かした・場所を選んだ・条件を付けた：動かさない（印だけ）
  const stillDefault = document.body.dataset.screen === "seichi" && ui.tab === "map" && !moved && (ui.mapManualView ?? 0) === manualBefore && !ui.mapSelectedId && !ui.mapCluster && !ui.pendingFocusSpotId && !filtersAreActive();
  ui.map.showUserPosition(ui.mapStartPosition, { center: stillDefault, zoom: MAP_START_ZOOM });
  if (stillDefault) {
    const message = document.getElementById("seichi-map-locate-message");
    if (message) {
      message.hidden = false;
      message.textContent = "現在地の周りを表示しています（位置は保存しません）。";
    }
  }
  return { ...result, applied: stillDefault };
}

function setMapOverlay(text, { retry = false } = {}) {
  const overlay = document.getElementById("seichi-map-overlay");
  if (!overlay) return;
  overlay.hidden = !text;
  overlay.replaceChildren();
  if (!text) return;
  put(overlay, h("p", { text }));
  if (retry) {
    put(
      overlay,
      h(
        "div",
        { class: "seichi-map-overlay-actions" },
        h("button", { class: "seichi-button seichi-button--small", type: "button", text: "もう一度読み込む", onclick: () => { ui.mapState = "idle"; renderMapPanel(); } }),
        h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", text: "一覧で見る", onclick: () => { ui.showAll = true; ui.view = "results"; switchTab("search"); } }),
      ),
    );
  }
}

// テストでは地図（ライブラリ・地図の画像）を読み込まない（callbacks.mapsEnabled: false）
const mapsEnabled = () => ui.callbacks?.mapsEnabled !== false;

async function ensureMainMap() {
  if (!mapsEnabled()) return;
  // トップの画面が見えていないとき（共有リンクで詳細を直接開いたときなど）は、地図を読み込まない
  if (document.body.dataset.screen !== "seichi") return;
  if (ui.mapState === "ready" || ui.mapState === "loading") return;
  const container = document.getElementById("seichi-map");
  if (!container || panelOf("map")?.hidden) return;
  ui.mapState = "loading";
  setMapOverlay("地図を読み込んでいます…");
  try {
    const L = await loadLeaflet();
    if (!ui.map) {
      ui.map = createSeichiMap(L, container, {
        onSelectSpot: (spotId) => {
          ui.mapSelectedId = spotId;
          ui.mapCluster = null;
          ui.map.setSelected(spotId);
          renderMapSelected({ reveal: true });
        },
        // 数字のまとまりを押したとき：地図は広がり（markercluster）、下にその近くの場所の一覧を出す（重なって押せないピンも選べる）
        onSelectCluster: (spotIds, center) => {
          selectMapCluster(spotIds, center);
          ui.map.setSelected(null);
        },
        onTileProblem: (kind) => {
          if (kind === "tile-error") setMapOverlay("地図の画像を読み込めませんでした（通信を確かめてください）。ピン・一覧はそのまま使えます。", { retry: false });
          else setMapOverlay("");
        },
      });
      // 【v475 seichi 本人の依頼 §3】「日本全体」：押したときだけ日本の全体へ（条件・選んだピン・現在地はそのまま。現在地は取らない）
      ui.map.addCornerButton?.({ id: "seichi-map-japan", text: "日本全体", label: MAP_JAPAN_BUTTON_LABEL, onClick: onMapJapanView });
    }
    ui.mapState = "ready";
    setMapOverlay("");
    ui.mapFittedKey = null;
  } catch (error) {
    ui.mapState = "error";
    console.warn("[聖地巡礼] 地図を準備できませんでした", error);
    setMapOverlay("地図を表示できませんでした（通信がないか、読み込みに失敗しました）。一覧からはいつでも見られます。", { retry: true });
  }
}

// 【v437】数字のまとまりを押したとき（地図から・テストから）。押した数字（total）と位置（center）を覚え、一覧は最初の12か所から
function selectMapCluster(spotIds, center = null) {
  ui.mapCluster = [...spotIds];
  ui.mapClusterCenter = center;
  ui.mapClusterTotal = spotIds.length;
  ui.mapClusterShown = MAP_CLUSTER_PAGE_SIZE;
  ui.mapSelectedId = null;
  renderMapSelected({ reveal: true });
}

// まとまりの中の場所を、近い順に（現在地を押していれば現在地から、無ければ押したまとまりの位置から）。同じ距離は名前の順
function sortedClusterEntries() {
  const entries = ui.mapCluster.map((id) => ui.index.byId.get(id)).filter(Boolean);
  const base = ui.origin ?? ui.mapClusterCenter;
  if (!base) return entries;
  const distanceOf = (entry) => (entry.located ? distanceMeters(base, entry.spot) : Infinity);
  return entries
    .map((entry) => ({ entry, distance: distanceOf(entry) }))
    .sort((a, b) => a.distance - b.distance || a.entry.spot.name.localeCompare(b.entry.spot.name, "ja"))
    .map((item) => item.entry);
}

// まとまりの一覧（2026-12-04 v437 で作り直し）。
// 前の作り：上限の高さ（60vh）のある flex の箱の中に最大30枚を入れ、カードが縮んで潰れていた（原因は NOTES の 1-2）。
// 今の作り：入れ子のスクロールをやめ、ページのふつうの縦スクロールで見る。最初は12か所＋［もっと見る（あと N か所）］。
// 地図の数字（押した丸）と、一覧の数の意味をそろえて見せる（押すと地図は広がって丸が分かれるため、一覧は「押した丸の中の場所」だと書く）
function mapClusterBox() {
  const entries = sortedClusterEntries();
  const shown = Math.min(entries.length, ui.mapClusterShown);
  const total = ui.mapClusterTotal || entries.length;
  const sortedBy = ui.origin ? "現在地から近い順" : ui.mapClusterCenter ? "押した丸の位置から近い順" : "";
  const list = h("div", { class: "seichi-map-cluster-list", id: "seichi-map-cluster-list" }, entries.slice(0, shown).map((entry) => spotCard(entry, { compact: true })));
  const note = keptVisualNote(list);
  return h(
    "div",
    { class: "seichi-map-cluster", id: "seichi-map-cluster" },
    h(
      "div",
      // 見出しの上には浮く［戻る］を重ねない（js/floatingBack.js。見出しが札の位置から外れればまた出る）
      { class: "seichi-map-preview-head", "data-floating-back-avoid": "" },
      h(
        "div",
        { class: "seichi-map-cluster-head-text" },
        h("p", { class: "seichi-map-cluster-title", id: "seichi-map-cluster-title", text: `押した丸の中の ${entries.length}か所` }),
        h(
          "p",
          { class: "seichi-map-cluster-sub", id: "seichi-map-cluster-sub" },
          // 押した数字と今の数が違う（あとで絞り込みを変えた）ときは、そのことも書く
          total !== entries.length ? `押した丸は ${total}か所。今の条件に合う ${entries.length}か所を出しています。` : `地図は広がって丸が分かれます。ここには押した丸（${total}）の場所を並べています。`,
          sortedBy ? `（${sortedBy}）` : "",
        ),
      ),
      closePreviewButton(),
    ),
    entries.length === 0 ? h("p", { class: "seichi-empty", text: "今の条件に合う場所はありません。" }) : list,
    // 【v440】［もっと見る］はこの一覧の後ろに足す（地図の下の一覧を作り直さない。iPhone で上へ飛ばない）
    entries.length === 0
      ? null
      : moreButton({
          id: "seichi-map-cluster-more",
          className: "seichi-button seichi-button--ghost seichi-map-cluster-more",
          items: entries,
          shown,
          pageSize: MAP_CLUSTER_PAGE_SIZE,
          label: (left) => moreLabel(left, "か所"),
          renderItem: (entry) => spotCard(entry, { compact: true }),
          onShown: (count) => { ui.mapClusterShown = count; note.refresh(); },
          insert: (button, added) => list.append(...added),
          sound: true,
        }),
    note.element,
  );
}

// ピンのプレビュー（絵・名前・地域・作品1つ・札・［詳しく］［♡］）／まとまりの一覧
function renderMapSelected({ reveal = false } = {}) {
  const box = document.getElementById("seichi-map-selected");
  if (!box) return;
  box.replaceChildren();
  if (ui.mapCluster && ui.mapCluster.length > 0) {
    put(box, mapClusterBox());
  } else {
    const entry = ui.mapSelectedId ? ui.index.byId.get(ui.mapSelectedId) : null;
    if (!entry) {
      put(box, h("p", { class: "seichi-map-hint" }, iconSvg("pin", "seichi-hint-icon"), "ピンを押すと、ここに場所が出ます。数字の丸は近くの場所のまとまりです（押すと広がり、下に一覧が出ます）。"));
      return;
    }
    put(box, mapPreview(entry));
  }
  // まとまりの一覧は長いので、見出しと1枚目のカードが見える所まで（地図は上に少し残る）。ピンのプレビューは箱ごと
  if (reveal) (box.querySelector("#seichi-map-cluster-list .seichi-card") ?? box).scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

function closePreviewButton() {
  return h(
    "button",
    {
      class: "seichi-icon-button seichi-map-preview-close",
      type: "button",
      "aria-label": "閉じる",
      onclick: () => {
        ui.mapSelectedId = null;
        ui.mapCluster = null;
        ui.mapClusterCenter = null;
        ui.mapClusterShown = MAP_CLUSTER_PAGE_SIZE;
        ui.map?.setSelected(null);
        renderMapSelected();
      },
    },
    iconSvg("close"),
  );
}

function mapPreview(entry) {
  const spot = entry.spot;
  const wished = ui.store.isWished(spot.spotId);
  const first = entry.appearances[0];
  return h(
    "div",
    { class: "seichi-map-preview", dataset: { spotId: spot.spotId } },
    h("span", { class: "seichi-map-preview-visual" }, spotVisual(entry, "preview", { appearances: contextAppearances(entry) })),
    h(
      "div",
      { class: "seichi-map-preview-body" },
      h("div", { class: "seichi-map-preview-head" }, h("p", { class: "seichi-map-preview-name", text: spot.name }), closePreviewButton()),
      h("p", { class: "seichi-map-preview-place", text: `${placeText(spot)}・${SEICHI_CATEGORY_LABELS[spot.category]}` }),
      // 【v437】場所の写真の出典（短く。全部は詳細に）
      spotPhotoOf(spot.spotId) ? h("p", { class: "seichi-map-preview-credit", text: spotPhotoCreditText(spotPhotoOf(spot.spotId)) }) : null,
      first ? h("p", { class: "seichi-map-preview-work", text: worksLine([first]) + (entry.appearances.length > 1 ? ` ほか${entry.appearances.length - 1}` : "") }) : null,
      // 【v438 E3】今の状態（閉館・建て替え済みなど）を短く
      facilityBadgeText(spot) ? h("p", { class: "seichi-map-preview-facility", text: `今は：${facilityBadgeText(spot)}` }) : null,
      // 【v463 seichi11】何の場所か（種類はすべて。地図のピンの字と同じ順）を確かさの札と同じ行に。推定なら場所の精度（「推定」の札はすぐ前）
      h("p", { class: "seichi-card-badges seichi-map-preview-roles" }, ...(entry.roles ?? []).map(roleBadge), spot.status === "fan-probable" ? badge("推定", "probable") : badge("確認済み", "confirmed"), ui.store.isVisited(spot.spotId) ? badge("✓ 行った", "visited") : null),
      seichiEstimateInfo(spot) ? h("p", { class: "seichi-map-preview-estimate", text: `場所の精度：${seichiEstimateInfo(spot).precisionShort}（ファンの調査）` }) : null,
      h(
        "div",
        { class: "seichi-map-preview-actions" },
        h("button", { class: "seichi-button seichi-button--small", type: "button", id: "seichi-map-preview-open", onclick: () => openSpot(spot.spotId, { from: "seichi" }) }, "詳しく見る"),
        h(
          "button",
          {
            class: `seichi-button seichi-button--small seichi-button--ghost seichi-wish-button${wished ? " is-on" : ""}`,
            type: "button",
            "aria-pressed": String(wished),
            onclick: () => {
              ui.callbacks.playClickSound?.();
              ui.store.setWished(spot.spotId, !ui.store.isWished(spot.spotId));
            },
          },
          iconSvg(wished ? "heartFill" : "heart", "seichi-button-icon"),
          "行きたい",
        ),
      ),
    ),
  );
}

// 【v475 seichi 本人の依頼 §3】地図の［日本全体］（地図の左上、［＋］［−］の下）。
//   v474 から、条件を外しても地図は見ていた位置のまま（日本の全体へ戻さない）になったので、広い範囲を見直したいときに自分で押す。
//   ・地図だけを動かす：条件（検索語・絞り込み・国内／海外）・選んだピン・まとまりの一覧は変えない
//   ・現在地は取らない・使わない（押しても位置の確認は出ない）。待っている現在地（開いたとき・［現在地を表示］）が
//     あとから届いても、地図は日本の全体のまま（印だけ出す）
//   ・日本の全体＝国内の聖地のピンが全部入る範囲（ホームから開いた最初の地図の「日本」の表示と同じ決め方。条件で絞っていても、全国の範囲）
export const MAP_JAPAN_BUTTON_LABEL = "日本の全体を見る（地図だけを動かします。条件と現在地の表示はそのまま）";
export const MAP_JAPAN_MESSAGE = "日本の全体を表示しています（条件はそのままです）。";
export function onMapJapanView() {
  if (!ui.map || ui.mapState !== "ready") return false;
  ui.callbacks.playClickSound?.();
  ui.mapManualView = (ui.mapManualView ?? 0) + 1;
  ui.mapAutoStartPending = false;
  ui.pendingOriginCenter = null;
  const domestic = (ui.index?.entries ?? []).filter((entry) => !entry.overseas && entry.located);
  if (typeof ui.map.showJapanWide === "function") ui.map.showJapanWide(domestic);
  else ui.map.fitToSpots(domestic, { animate: false });
  // 地図の上の「現在地の周りを表示しています」などが出ていたら、今の表示に合う文に差し替える。
  //   出ていないときは出さない（文の行が増えると、押した指の下で地図が下へずれるため）
  const message = document.getElementById("seichi-map-locate-message");
  if (message && !message.hidden) message.textContent = MAP_JAPAN_MESSAGE;
  return true;
}

async function onMapLocate() {
  ui.callbacks.playClickSound?.();
  const message = document.getElementById("seichi-map-locate-message");
  const show = (text) => {
    if (!message) return;
    message.hidden = !text;
    message.textContent = text;
  };
  show("現在地を確かめています…（1回だけ使い、保存しません）");
  // 【v471 resume】押してから届くまでの間に、利用者が地図を動かした・ピンを選んだ・詳細などへ移った・もう一度押したときは、
  //   届いても地図を動かさない（印だけ）。例：押したあと、待たずに仙台へ動かした → 届いても千葉へ戻らない
  const token = (ui.mapLocateToken = (ui.mapLocateToken ?? 0) + 1);
  ui.mapStartToken = (ui.mapStartToken ?? 0) + 1; // 開いたときの現在地（取りに行っている途中）は使わない
  const startToken = ui.mapStartToken;
  const viewBefore = currentMapViewSafe();
  const selectedBefore = ui.mapSelectedId;
  const manualBefore = ui.mapManualView ?? 0; // 【v475 seichi】待っている間に［日本全体］を押したら動かさない
  let moved = false;
  const stop = ui.map?.onUserInteract?.(() => {
    moved = true;
  });
  const position = await requestPositionOnce({ highAccuracy: false, timeout: 15000 });
  stop?.();
  if (token !== ui.mapLocateToken) return; // もう一度押した：あとの方だけ使う
  if (position.error) {
    show(position.error);
    return;
  }
  ui.origin = position;
  const stillHere = document.body.dataset.screen === "seichi" && ui.tab === "map" && !moved && startToken === ui.mapStartToken && (ui.mapManualView ?? 0) === manualBefore && ui.mapSelectedId === selectedBefore && sameMapView(viewBefore, currentMapViewSafe());
  if (!stillHere) {
    ui.map?.showUserPosition(position, { center: false });
    show(`現在地の印を出しました（誤差 ${formatDistance(position.accuracy)}）。待っている間に地図を動かしたため、地図はそのままです。もう一度押すと現在地へ動きます。位置は保存していません。`);
    return;
  }
  show(`現在地を表示しました（誤差 ${formatDistance(position.accuracy)}）。位置は保存していません。`);
  // 【v470 係G1】利用者が押したとき（依頼の D）だけ、現在地へ動かす
  ui.mapStartToken = (ui.mapStartToken ?? 0) + 1;
  ui.mapAutoStartPending = false; // 【v473 back】自分で現在地を出した。このあと条件を外しても、開いたときの現在地は使わない
  ui.map?.showUserPosition(position);
  ui.mapOriginCentered = position;
}

// ======================================================================
// マイ巡礼
// ======================================================================
// それぞれの役目が、説明を読まなくても分かるように：見出しのすぐ下に一言（何が入るか）。0件のときは次にすることの案内とボタン。

function mySection({ id, icon, title, role, count }) {
  return h(
    "section",
    { class: `seichi-my-section seichi-my-section--${id}`, id: `seichi-my-${id}`, "aria-labelledby": `seichi-my-${id}-title` },
    h(
      "div",
      { class: "seichi-my-head" },
      h("span", { class: `seichi-my-badge seichi-my-badge--${id}` }, iconSvg(icon, "seichi-my-icon")),
      h("div", { class: "seichi-my-head-text" }, h("h3", { class: "seichi-my-title", id: `seichi-my-${id}-title` }, title, count === null || count === undefined ? null : h("small", { class: "seichi-my-count", text: `${count}` })), h("p", { class: "seichi-my-role", text: role })),
    ),
  );
}

// 【v463 seichi11】一覧から外した場所の記録（行きたい・行った）。無ければ null
export function heldRecordIds(index = ui.index, store = ui.store) {
  const held = index?.heldById;
  if (!held || held.size === 0 || !store) return [];
  return [...new Set([...store.wishedSpotIds(), ...store.visitedSpotIds()])].filter((id) => held.has(id));
}
function heldRecordsSection() {
  const ids = heldRecordIds();
  if (ids.length === 0) return null;
  const box = mySection({ id: "held", icon: "flag", title: "一覧から外した場所の記録", role: "前に［行きたい］［✓ 行った］に入れた場所で、確認のため今は一覧に出していない場所", count: ids.length });
  put(box, h("ul", { class: "seichi-held-list", id: "seichi-held-list" }, ids.map((id) => heldRecordItem(ui.index.heldById.get(id)))));
  return box;
}
function heldRecordItem(held) {
  const visits = ui.store.visitsOf(held.spotId);
  const wished = ui.store.isWished(held.spotId);
  return h(
    "li",
    { class: "seichi-held-item", dataset: { spotId: held.spotId } },
    h("p", { class: "seichi-held-name", text: held.name }),
    h("p", { class: "seichi-held-line", text: [visits.length ? `行った記録：${visits.length}回（最後は ${formatDate(visits[0]?.date)}）` : "", wished ? "行きたい場所に入っています" : ""].filter(Boolean).join("・") }),
    h("p", { class: "seichi-held-line", text: held.note }),
    // 行きたいを外すのは本人が押したときだけ（自動では外さない）
    wished
      ? h("button", {
          class: "seichi-text-button",
          type: "button",
          text: "行きたい場所から外す",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.store.setWished(held.spotId, false);
          },
        })
      : null,
  );
}

function emptyGuide(text, buttonText, onClick, id) {
  return h("div", { class: "seichi-my-empty" }, h("p", { text }), buttonText ? h("button", { class: "seichi-button seichi-button--small", type: "button", id, onclick: () => { ui.callbacks.playClickSound?.(); onClick(); } }, buttonText) : null);
}

// マイ巡礼の新しい写真の画像の URL（描き直すとき・モードを出るときに手放す）
function releaseMyThumbUrls() {
  (ui.myThumbUrls ?? []).forEach((url) => URL.revokeObjectURL(url));
  ui.myThumbUrls = [];
}

// 【v437】マイ巡礼から一覧・作品を開く（［戻る］でマイ巡礼の同じ位置へ帰れるように覚える）
function openFromMy(filters, view, workMeta = null) {
  ui.callbacks.playClickSound?.();
  const y = window.scrollY;
  ui.filters = filters;
  if (workMeta) ui.workMeta = workMeta;
  ui.showAll = view === "results";
  setSearchView(view);
  ui.myReturnScroll = y;
}

// 行った数／全体の棒（数は文字でも出す。色だけに頼らない）
function progressBar(visited, total) {
  const percent = total > 0 ? Math.round((visited / total) * 100) : 0;
  return h("span", { class: "seichi-progress", "aria-hidden": "true" }, h("span", { class: "seichi-progress-fill", style: `width:${percent}%` }));
}

function reviewCount(visited, total) {
  return h("span", { class: "seichi-review-count" }, h("b", { text: String(visited) }), ` / ${total}`);
}

// ふり返り：地域・作品（MV）・日付と写真。見方を切り替えても、この中だけ描き直す（ページの位置を動かさない）
// 【v437 仕上げ】最初は「行った場所 N / 全体」の帯だけ（マイ巡礼が長くならないように）。地域・作品・日付ごとは、押したときだけ開く。
// もう一度押すと閉じる。開いた見方は、モードの中で覚えておく（一覧から［戻る］で帰ったときも同じ見方）
function reviewSection() {
  const box = mySection({ id: "review", icon: "flag", title: "巡礼のふり返り", role: "行った場所の数。地域・作品・日付ごとは、押すと開きます", count: null });
  const regions = buildRegionProgress(ui.index, ui.store);
  const total = regions.reduce((sum, item) => sum + item.total, 0);
  const visited = regions.reduce((sum, item) => sum + item.visited, 0);
  const summary = h("p", { class: "seichi-review-summary", id: "seichi-review-summary" }, h("span", { text: "行った場所" }), progressBar(visited, total), reviewCount(visited, total));
  const tabs = h("div", { class: "seichi-chips seichi-review-tabs", role: "group", "aria-label": "ふり返りの見方", id: "seichi-review-tabs" });
  const body = h("div", { class: "seichi-review-body", id: "seichi-review-body" });
  const draw = () => {
    tabs.replaceChildren(
      ...[
        ["region", "地域ごと"],
        ["work", "作品（MV）"],
        ["date", "日付・写真"],
      ].map(([id, label]) =>
        h("button", {
          class: "seichi-chip",
          type: "button",
          dataset: { review: id },
          "aria-pressed": String(ui.reviewView === id),
          "aria-expanded": String(ui.reviewView === id),
          "aria-controls": "seichi-review-body",
          text: label,
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.reviewView = ui.reviewView === id ? null : id;
            draw();
          },
        }),
      ),
    );
    body.replaceChildren();
    body.hidden = !ui.reviewView;
    if (ui.reviewView === "work") drawReviewWorks(body, draw);
    else if (ui.reviewView === "date") drawReviewTimeline(body);
    else if (ui.reviewView === "region") drawReviewRegions(body, regions);
  };
  draw();
  // 【v438 UX 直し I-18】何の数か：訪問をおすすめしない場所は「行く」対象ではないので数えない（全体の数との違いを言葉で）
  const allCount = ui.index.entries.length;
  const scope = h("p", { class: "seichi-note seichi-review-scope", id: "seichi-review-scope", text: allCount > total ? `訪問できる ${total}か所のうち（全 ${allCount}か所から、訪問をおすすめしない ${allCount - total}か所を除く）` : `全 ${total}か所のうち` });
  put(box, summary, scope, tabs, body);
  return box;
}

function drawReviewRegions(body, regions = buildRegionProgress(ui.index, ui.store)) {
  put(
    body,
    h(
      "div",
      { class: "seichi-review-list", id: "seichi-review-regions" },
      regions.map((region) =>
        h(
          "details",
          { class: "seichi-review-region", dataset: { region: region.region } },
          h("summary", { class: "seichi-review-row" }, h("span", { class: "seichi-review-name", text: region.region }), progressBar(region.visited, region.total), reviewCount(region.visited, region.total)),
          h(
            "div",
            { class: "seichi-review-prefs" },
            region.prefectures.map((pref) =>
              h(
                "button",
                {
                  class: "seichi-review-row seichi-review-pref",
                  type: "button",
                  dataset: { prefecture: pref.prefecture },
                  "aria-label": `${pref.prefecture}の聖地を見る（${pref.total}か所のうち ${pref.visited}か所に行った）`,
                  // 【v437 海外】海外のまとまりの中は国ごと（その国の一覧）
                  onclick: () => openFromMy(pref.country ? { ...DEFAULT_SEICHI_FILTERS, scope: "overseas", country: pref.country } : { ...DEFAULT_SEICHI_FILTERS, prefecture: pref.prefecture }, "results"),
                },
                h("span", { class: "seichi-review-name", text: pref.prefecture }),
                progressBar(pref.visited, pref.total),
                reviewCount(pref.visited, pref.total),
              ),
            ),
          ),
        ),
      ),
    ),
    h("p", { class: "seichi-note", text: `一般の人が自由に入れるとは限らない場所は数えていません。地域を押すと都道府県${regions.some((region) => region.region === "海外") ? "（海外は国）" : ""}、都道府県を押すとその聖地の一覧です。` }),
  );
}

function drawReviewWorks(body, redraw) {
  const works = buildWorkProgress(ui.index, ui.store, { kinds: ["mv"] });
  if (works.length === 0) {
    put(body, h("p", { class: "seichi-my-empty-line", text: "撮影地の分かっている MV は、まだありません。" }));
    return;
  }
  const shown = works.slice(0, ui.reviewWorksShown);
  const shelves = buildWorkShelves(ui.index);
  const metaOf = (key) => shelves.flatMap((shelf) => shelf.works).find((work) => work.key === key) ?? null;
  const row = (work) =>
    h(
      "button",
      {
        class: "seichi-review-row seichi-review-work",
        type: "button",
        dataset: { workKey: work.key },
        "aria-label": `${work.title}の撮影地を見る（${work.total}か所のうち ${work.visited}か所に行った）`,
        onclick: () => openFromMy({ ...DEFAULT_SEICHI_FILTERS, workKey: work.key }, "work", metaOf(work.key)),
      },
      h("span", { class: "seichi-review-name", text: work.title }),
      progressBar(work.visited, work.total),
      reviewCount(work.visited, work.total),
    );
  const list = h("div", { class: "seichi-review-list", id: "seichi-review-works" }, shown.map(row));
  // 【v440】［もっと見る］は一覧の後ろに足す（ふり返り全体を作り直さない。iPhone で上へ飛ばない）
  put(
    body,
    list,
    moreButton({ id: "seichi-review-works-more", className: "seichi-text-button", items: works, shown: shown.length, pageSize: 8, unit: "作品", renderItem: row, onShown: (count) => { ui.reviewWorksShown = count; }, insert: (button, added) => list.append(...added) }),
  );
}

// 日付・写真：【v438】公開の聖地の訪問・写真と、自分だけの記録（写真だけの記録・自分だけの聖地）を、日ごとにまとめる
// （月 → 日。［すべて］［公開の聖地］［自分だけの記録］で切り替え。中身は js/seichiPersonalSection.js の drawDayTimeline）。
// 「行った場所 N / 全体」の数は公開の聖地だけ（自分だけの記録は足さない）
function drawReviewTimeline(body) {
  const token = ui.myRenderToken;
  drawDayTimeline(body, {
    index: ui.index,
    store: ui.store,
    personalStore: ui.personal,
    feature: getSeichiPhotoFeature(),
    openSpot: (spotId) => openSpot(spotId, { from: "seichi" }),
    trackUrl: (url) => {
      ui.myThumbUrls = ui.myThumbUrls ?? [];
      ui.myThumbUrls.push(url);
    },
    isCurrent: () => token === ui.myRenderToken,
    view: ui.dayView,
    playClickSound: ui.callbacks.playClickSound,
  });
}

// 近くの聖地：［現在地の近くを見る］を押したときだけ現在地を1回使う（保存しない。モードを出たら忘れる）
function nearSection() {
  const box = mySection({ id: "near", icon: "locate", title: "近くの聖地", role: "今いる所から近い順に10か所（自由に入れるとは限らない場所は出さない）", count: null });
  const message = h("p", { class: "seichi-inline-message", id: "seichi-my-near-message", role: "status", hidden: !ui.nearMyMessage, text: ui.nearMyMessage });
  const list = h("div", { class: "seichi-results", id: "seichi-my-near-list" });
  const drawList = () => {
    list.replaceChildren();
    (ui.nearList ?? []).forEach(({ entry }) => put(list, spotCard(entry, { compact: true })));
  };
  drawList();
  put(
    box,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h(
        "button",
        {
          class: "seichi-button seichi-button--small seichi-button--ghost",
          type: "button",
          id: "seichi-my-near-button",
          onclick: async () => {
            ui.callbacks.playClickSound?.();
            message.hidden = false;
            message.className = "seichi-inline-message";
            message.textContent = "現在地を確かめています…（1回だけ使い、保存しません）";
            const position = await requestPositionOnce({ highAccuracy: false });
            if (position.error) {
              ui.nearMyMessage = position.error;
              message.className = "seichi-inline-message is-warn";
              message.textContent = position.error;
              return;
            }
            ui.origin = position;
            ui.nearList = nearestVisitableEntries(ui.index, position, 10);
            ui.nearMyMessage = ui.nearList.length > 0 ? `現在地から近い順です（誤差 ${formatDistance(position.accuracy)}）。位置は保存していません。` : "近くに聖地が見つかりませんでした。";
            renderMyPanel();
          },
        },
        iconSvg("locate", "seichi-button-icon"),
        ui.nearList ? "もう一度、現在地から探す" : "現在地の近くを見る",
      ),
      ui.nearList?.length
        ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-my-near-map", text: "地図で見る", onclick: () => { ui.myReturnScroll = null; ui.pendingOriginCenter = ui.origin; switchTab("map"); } })
        : null,
    ),
    message,
    list,
  );
  return box;
}

// 【v442】推しフォトスタジオの思い出アルバムを「聖地巡礼」のアルバムで開く（読み込めないときは、ふり返りの「日付・写真」を開く）
async function openMemoryAlbumSeichi() {
  try {
    const entry = typeof ui.callbacks?.openPhotoStudio === "function" ? { openPhotoStudio: ui.callbacks.openPhotoStudio } : await import("./photoStudioEntry.js");
    const opened = await entry.openPhotoStudio("album", { albumId: "seichi" });
    if (opened !== false) return;
  } catch (error) {
    console.warn("[聖地巡礼] 思い出アルバムを開けませんでした", error);
  }
  ui.reviewView = "date";
  renderMyPanel();
  document.getElementById("seichi-my-review")?.scrollIntoView?.({ block: "start" });
}

function renderMyPanel() {
  const panel = panelOf("my");
  if (!panel) return;
  // 【v440】マイ巡礼を開いたまま描き直すとき（行きたい・行った・写真が変わったなど）は、見ていた所を同じ位置に保つ（js/scrollKeep.js）
  const anchor = !panel.hidden && panel.childElementCount > 0 ? captureScrollAnchor(panel) : null;
  panel.replaceChildren();
  drawMyPanel(panel);
  if (ui.tab === "my") restoreScrollAnchor(anchor);
}

function drawMyPanel(panel) {
  // 写真の小さな画像の URL を手放し、描き直しの番号を進める（前の描画の読み込みが、あとから混ざらないように）
  releaseMyThumbUrls();
  ui.myRenderToken = (ui.myRenderToken ?? 0) + 1;
  const wished = ui.store.wishedSpotIds().map((id) => ui.index.byId.get(id)).filter(Boolean);
  // 行った場所は、最後に行った日の新しい順
  const lastVisit = (entry) => ui.store.visitsOf(entry.id)[0]?.date ?? "";
  const visited = ui.store.visitedSpotIds().map((id) => ui.index.byId.get(id)).filter(Boolean).sort((a, b) => lastVisit(b).localeCompare(lastVisit(a)));
  const unvisitedCount = ui.index.entries.filter((entry) => !ui.store.isVisited(entry.id)).length;
  const photo = getSeichiPhotoFeature();

  // 3つの数（押すとその所へ）
  const photoCount = h("b", { text: "0" });
  refreshTotalPhotoCount(photoCount);
  const jump = (id) => () => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" });
  put(
    panel,
    h(
      "div",
      { class: "seichi-my-stats", role: "group", "aria-label": "自分の記録の数" },
      h("button", { class: "seichi-stat seichi-stat--wish", type: "button", onclick: jump("seichi-my-wish") }, iconSvg("heart", "seichi-stat-icon"), h("b", { text: String(wished.length) }), h("small", { text: "行きたい" })),
      h("button", { class: "seichi-stat seichi-stat--visited", type: "button", onclick: jump("seichi-my-visited") }, iconSvg("checkCircle", "seichi-stat-icon"), h("b", { text: String(visited.length) }), h("small", { text: "行った" })),
      h("button", { class: "seichi-stat seichi-stat--photo", type: "button", onclick: jump("seichi-my-album") }, iconSvg("photo", "seichi-stat-icon"), photoCount, h("small", { text: "写真" })),
    ),
  );
  if (!ui.store.lastSaveOk()) put(panel, h("p", { class: "seichi-notice seichi-notice--warn", text: "この端末に記録を保存できませんでした（容量がいっぱい・プライベートブラウズなど）。アプリを閉じると消える場合があります。" }));

  // 行きたい場所
  const wishBox = mySection({ id: "wish", icon: "heart", title: "行きたい場所", role: "♡ を押して保存した場所", count: wished.length });
  if (wished.length === 0) put(wishBox, emptyGuide("まず気になる聖地を探して、［♡ 行きたい］を押してみよう。", "聖地を探す", () => { switchTab("search", { sound: false }); document.getElementById("seichi-search-input")?.focus({ preventScroll: true }); }, "seichi-my-wish-empty"));
  wished.forEach((entry) => put(wishBox, spotCard(entry, { compact: true })));
  if (wished.length >= 1) {
    put(wishBox, h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", onclick: () => openRouteEditor(null, { initialSpotIds: wished.slice(0, ROUTE_MAX_SPOTS).map((entry) => entry.id) }) }, iconSvg("route", "seichi-button-icon"), "行きたい場所から巡礼ルートを作る"));
  }
  put(panel, wishBox);

  // 【v437】近くの聖地（現在地は押したときだけ1回使う・保存しない。訪問をおすすめしない場所は出さない）
  put(panel, nearSection());

  // 行った場所
  const visitedBox = mySection({ id: "visited", icon: "checkCircle", title: "行った場所", role: "［✓ 行った］で記録した場所と訪問日", count: visited.length });
  if (visited.length === 0) put(visitedBox, emptyGuide("聖地に行ったら、その場所の［✓ 行った］を押すと、訪問日といっしょにここに並びます。", null));
  visited.forEach((entry) => {
    const visits = ui.store.visitsOf(entry.id);
    put(visitedBox, spotCard(entry, { compact: true }), h("p", { class: "seichi-my-visit-line", text: `最後に行った日：${formatDate(visits[0]?.date)}（${visits.length}回）` }));
  });
  put(
    visitedBox,
    h("button", {
      class: "seichi-text-button",
      type: "button",
      text: `まだ行っていない場所を見る（${unvisitedCount}か所）`,
      onclick: () => openFromMy({ ...DEFAULT_SEICHI_FILTERS, state: "unvisited" }, "results"),
    }),
  );
  put(panel, visitedBox);

  // 【v463 seichi11】一覧から外した場所（確認候補に戻した場所）を［行きたい］［✓ 行った］に入れていた人には、名前と記録をここに出す
  //   （前は一覧から消えるだけで、記録があることも分からなかった。記録は消さない・spotId は変えない）
  const heldBox = heldRecordsSection();
  if (heldBox) put(panel, heldBox);

  // 【v438】思い出の記録：「思い出を残す」（写真だけ残す・参考写真と比べる・自分だけの聖地を登録）と、自分だけの記録の一覧
  put(
    panel,
    buildPersonalSection({
      personalStore: ui.personal,
      feature: photo,
      trackUrl: (url) => {
        ui.myThumbUrls = ui.myThumbUrls ?? [];
        ui.myThumbUrls.push(url);
      },
      isCurrent: ((token) => () => token === ui.myRenderToken)(ui.myRenderToken),
      playClickSound: ui.callbacks.playClickSound,
      view: ui.memoryView,
      // ［日ごとにふり返る］：ふり返りの「日付・写真」を開いて、そこまで動かす
      openDayReview: () => {
        ui.reviewView = "date";
        renderMyPanel();
        document.getElementById("seichi-my-review")?.scrollIntoView({ block: "start", behavior: "smooth" });
      },
    }),
  );

  // 巡礼アルバム（自分の写真）
  // 【v437】ふり返り（地域・作品・日付と写真）
  put(panel, reviewSection());

  // 【v437】名前を「巡礼アルバム」に（推しフォトスタジオの「思い出アルバム」と同じ名前で、別の物なのに同じに見えていた）
  const albumBox = mySection({ id: "album", icon: "photo", title: "巡礼アルバム", role: "聖地で撮った自分の写真（この端末の中だけ）", count: null });
  const albumAvailable = hasSeichiPhotoFeature("openAlbum");
  const albumCount = h("span", { class: "seichi-my-album-count", id: "seichi-my-album-count" });
  put(
    albumBox,
    h(
      "div",
      { class: "seichi-my-album-row" },
      albumCount,
      h(
        "button",
        { class: "seichi-button seichi-button--small", type: "button", id: "seichi-my-open-album", disabled: !albumAvailable, dataset: { photoEntry: "openAlbum" }, onclick: albumAvailable ? () => photo.openAlbum({ spotId: null }) : null },
        iconSvg("photo", "seichi-button-icon"),
        albumAvailable ? "アルバムを開く" : "アルバム（準備中）",
      ),
    ),
    h("p", { class: "seichi-note", text: "写真は、場所のページの［写真を撮る・保存］か、上の「思い出を残す」から保存します。保存した写真はここに並びます。" }),
    // 【v442】聖地の写真は、推しフォトスタジオの思い出アルバムの「聖地巡礼」にも入っている（写さずに並べるだけ）。
    //   年・月で並べる・スライドショーで見るのは思い出アルバムの機能を使う（聖地の中に同じ機能を作らない）。開く入口だけ
    h("button", {
      class: "seichi-text-button seichi-my-memory-album",
      type: "button",
      id: "seichi-my-memory-album",
      text: "思い出アルバムの「聖地巡礼」で見る（年・月ごと・スライドショー）",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        openMemoryAlbumSeichi();
      },
    }),
  );
  if (typeof photo?.countAllPhotos === "function") {
    Promise.resolve(photo.countAllPhotos())
      .then((count) => {
        albumCount.textContent = count > 0 ? `写真 ${count}枚` : "まだ写真はありません";
      })
      .catch(() => {});
  } else albumCount.textContent = "";
  // 新しい写真を小さく4枚まで（押すと、その場所のアルバム）。画像の URL は描き直すたびに手放す
  const recentRow = h("div", { class: "seichi-my-recent", id: "seichi-my-recent", hidden: true });
  albumBox.insertBefore(recentRow, albumBox.querySelector(".seichi-note"));
  if (typeof photo?.listRecentPhotos === "function") {
    const token = ui.myRenderToken;
    Promise.resolve(photo.listRecentPhotos(4))
      .then((photos) => {
        if (token !== ui.myRenderToken || !Array.isArray(photos) || photos.length === 0) return;
        photos.forEach((item) => {
          if (!(item.thumb instanceof Blob)) return;
          const url = URL.createObjectURL(item.thumb);
          ui.myThumbUrls.push(url);
          const spotName = ui.index.byId.get(item.spotId)?.spot.name ?? "";
          // 【v438】自分だけの記録の写真は、その記録を開く
          const openThis = item.memoryId && !item.spotId && typeof photo.openMemory === "function" ? () => photo.openMemory("memory", { memoryId: item.memoryId }) : () => photo.openAlbum?.({ spotId: item.spotId });
          put(recentRow, h("button", { class: "seichi-my-recent-thumb", type: "button", "aria-label": `${spotName || "自分だけの記録"}の写真（${formatDate(item.date)}）を見る`, onclick: openThis }, h("img", { src: url, alt: "" })));
        });
        recentRow.hidden = recentRow.childElementCount === 0;
      })
      .catch(() => {});
  }
  put(panel, albumBox);

  // 巡礼ルート
  const routes = ui.store.routes();
  const runNow = loadPlannerRun(safeStorage());
  const routeBox = mySection({ id: "route", icon: "route", title: "巡礼ルート", role: "行きたい場所をまとめて、回る順番を計画", count: routes.length });
  if (routes.length === 0) put(routeBox, h("p", { class: "seichi-my-empty-line", text: "1日で回る場所を順番に並べて、Google マップで行き方を調べられます。" }));
  routes.forEach((route) => {
    const names = route.spotIds.map((id) => ui.index.byId.get(id)?.spot.name).filter(Boolean);
    // 【v470】プランナーで作ったルート（plan 欄がある）は、プランナーで開く（時間・滞在・巡礼中の続き）
    const isPlan = Boolean(route.plan) && ui.plannerReady;
    // 【v473 planner】巡礼の途中のプラン（聖地巡礼のトップの「巡礼の途中のプラン」と同じもの）は札を「巡礼の途中」にして、保存しただけのプランと見分けられるように
    const planState = isPlan ? plannerRouteState(route.routeId, runNow, { isKnownSpot: (id) => ui.index.byId.has(id) }) : null;
    const badgeText = planState === "running" ? "巡礼の途中" : planState === "finished" ? "全部回りました" : "プラン";
    put(
      routeBox,
      h(
        "button",
        { class: "seichi-my-row", type: "button", dataset: { routeId: route.routeId, plan: isPlan ? "true" : null }, onclick: () => (isPlan ? openPlanner({ routeId: route.routeId }) : openRouteEditor(route.routeId)) },
        h("span", { class: "seichi-my-row-text" }, h("b", { text: route.name }, isPlan ? h("span", { class: `seichi-badge seichi-badge--time seichi-route-plan-badge${planState === "running" ? " is-running" : ""}`, dataset: { planState }, text: badgeText }) : null), h("small", { text: names.length > 0 ? `${names.length}か所：${names.slice(0, 3).join(" → ")}${names.length > 3 ? " …" : ""}` : "場所がまだありません" })),
        iconSvg("chevron", "seichi-chevron-icon"),
      ),
    );
  });
  put(routeBox, h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", onclick: () => openRouteEditor(null, { initialSpotIds: [] }) }, iconSvg("plus", "seichi-button-icon"), "新しい巡礼ルートを作る"));
  put(panel, routeBox);

  // バックアップ（写真の保存とは別。ふつうに写真を保存するだけなら使わなくてよい）
  const backupBox = mySection({ id: "backup", icon: "shield", title: "バックアップ", role: "写真と記録をファイルに保存して守る（機種変更・データが消えたときのため）", count: null });
  const backupAvailable = hasSeichiPhotoFeature("openBackup");
  put(
    backupBox,
    h(
      "button",
      { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-my-open-backup", disabled: !backupAvailable, dataset: { photoEntry: "openBackup" }, onclick: backupAvailable ? () => photo.openBackup() : null },
      iconSvg("shield", "seichi-button-icon"),
      backupAvailable ? "バックアップ・復元を開く" : "バックアップ（準備中）",
    ),
    h("p", { class: "seichi-note", text: "写真をアルバムに保存するだけなら、ここは使わなくて大丈夫です。" }),
  );
  put(panel, backupBox);

  // そのほか（共有・候補）
  const more = h("details", { class: "seichi-my-more", id: "seichi-my-more" }, h("summary", { text: "そのほか（巡った場所の共有・聖地の情報を伝える）" }));
  if (ui.myMoreOpen) more.open = true;
  more.addEventListener("toggle", () => {
    ui.myMoreOpen = more.open;
  });
  put(more, buildRecordShareSection(visited), buildCandidateSection());
  put(panel, more);

  put(panel, h("p", { class: "seichi-note", text: "行きたい場所・行った記録・写真・自分だけの記録・ルート・候補は、この端末だけに保存しています（サーバーには送りません）。ブラウザのサイトデータを消すと消えます。" }));
}


// ======================================================================
// MV・作品から探す（MV 図鑑）（2026-12-03 UX v2・本人の追加の依頼）
// ======================================================================
// 1st シングルから作品の順に、曲ごとの MV（公式の動画）と撮影地をつなぐ。計算は js/seichiMvCatalog.js。
// 流れ：MV 図鑑 → 作品 → 撮影地（スポットの詳細）→ 公式の動画／地図。戻ったら検索の言葉・絞り込み・スクロールの位置を保つ。

const MV_PAGE_SIZE = 8; // 1回に出す作品の数（台帳・データが増えても重くしない）

function mvCatalog() {
  if (!ui.mvCatalog) {
    ui.mvCatalog = buildMvCatalog({
      songs: SONGS,
      discography: DISCOGRAPHY,
      index: ui.index,
      ledger: ui.callbacks?.mvLedger ?? SEICHI_MV_LEDGER, // テストでは台帳の見本を渡せる
      profiles: MEMBER_PROFILES,
      sortSongs: (songs, work) => sortSongsByTrackList(songs, work.trackList),
    });
  }
  return ui.mvCatalog;
}

function openMvBook() {
  ui.worksShelf = "mvbook";
  setSearchView("works");
}

function videoKindBadge(row) {
  if (row.video?.kind === "mv") return badge("MV", "mv");
  if (row.video?.kind === "video") return badge("公式の動画", "video");
  return null;
}

// 撮影地の小さなリンク（→ 那須ハイランドパーク（MV 0:18 付近）［推定］）
function mvLocationLink(row, location) {
  return h(
    "button",
    { class: "seichi-mv-loc", type: "button", dataset: { spotId: location.spotId }, onclick: () => openSpot(location.spotId, { from: "seichi" }) },
    h("span", { class: "seichi-mv-loc-arrow", "aria-hidden": "true", text: "→" }),
    phrased("span", "seichi-mv-loc-name", location.entry.spot.name),
    // 【v440 R-08】名前と時刻の札の間で折れるように（前は時刻の札が名前の最後の数文字を連れて次の行へ行った）
    location.entry.wideArea || location.timeLabel ? h("wbr") : null,
    // 【v437 海外】島・都市・国までしか分からない撮影地は「（国まで）」などと添える（施設まで分かっているように見せない）
    location.entry.wideArea ? h("small", { class: "seichi-mv-loc-level", text: `（${SEICHI_PLACE_LEVEL_LABELS[location.entry.spot.placeLevel] ?? "場所"}まで）` }) : null,
    location.timeLabel ? h("small", { class: "seichi-mv-loc-time", text: `（${row.video?.kind === "mv" ? "MV " : ""}${location.timeLabel} 付近）` }) : null,
    location.status === "probable" ? badge("推定", "probable") : null,
    // 【v438 E1】撮影協力の欄に名前があるだけの場所は、撮影地と断定しない
    location.appearance?.evidenceKind === "credit-only" ? badge("撮影協力", "muted") : null,
  );
}

function openMvSong(workId, songId) {
  ui.callbacks.playClickSound?.();
  ui.mvSongFrom = ui.view === "works" ? "works" : "mvWork";
  ui.mvWorkId = workId;
  ui.mvSongId = songId;
  setSearchView("mvSong");
}

// 【v440】「確認日：2026年12月3日」の日付を途中で折らない（「…12月3／日」にしない）。日付の所だけ折り返さない span にする
function keepDateTogether(text) {
  return String(text)
    .split(/(確認日：\d{4}年\d{1,2}月\d{1,2}日)/)
    .filter(Boolean)
    .map((part) => (/^確認日：/.test(part) ? h("span", { class: "seichi-keep-together", text: part }) : part));
}

// 調べた状況（MV の調査の状況。台帳の note・確かめた日）。撮影地がまだの曲で出す
function researchStatus(row, { full = false } = {}) {
  const parts = [];
  if (row.locations.length === 0) parts.push(locationStateText(row));
  // 【v440】台帳の注が状態の言葉で始まるとき（「MV はありません（…）」）は、状態の言葉を重ねない（「MV はありません　MV はありません（…）」にしない）
  if (row.ledger?.note && parts[0] && row.ledger.note.startsWith(parts[0])) parts.shift();
  if (row.ledger?.note) parts.push(full ? row.ledger.note : row.ledger.note.length > 40 ? `${row.ledger.note.slice(0, 39)}…` : row.ledger.note);
  if (full && row.ledger?.checkedAt) parts.push(`確認日：${formatDate(row.ledger.checkedAt)}`);
  return parts.filter(Boolean).join("　");
}

function mvSongLine(row, workId) {
  const sceneCount = row.locations.length;
  return h(
    "li",
    { class: "seichi-mv-song", dataset: { songId: row.songId } },
    h(
      "button",
      { class: "seichi-mv-song-head seichi-mv-song-open", type: "button", onclick: () => openMvSong(workId, row.songId) },
      h("span", { class: "seichi-mv-song-dot", "aria-hidden": "true", text: "・" }),
      h("b", { class: "seichi-mv-song-title", text: row.title }),
      videoKindBadge(row),
      h("small", { class: `seichi-mv-song-scenes${sceneCount ? "" : " is-none"}`, text: sceneCount ? `${sceneCount}場面` : "撮影地まだ" }),
      iconSvg("chevron", "seichi-chevron-icon"),
    ),
    row.locations.length > 0
      ? h("div", { class: "seichi-mv-locs" }, row.locations.map((location) => mvLocationLink(row, location)))
      : h("p", { class: "seichi-mv-none", text: researchStatus(row) }),
    // 【v437 海外】撮影地がどれも国・島などの広い範囲だけ（Be Selfish：韓国＝国まで）のときは、台帳の注（「都市・スタジオは公表されていません」）も出す
    row.locations.length > 0 && row.locations.every((location) => location.entry.wideArea) && row.ledger?.note ? h("p", { class: "seichi-mv-none seichi-mv-wide-note", text: row.ledger.note }) : null,
  );
}

// 作品の画面の MV（曲）の行
function mvSongRow(work, row) {
  const sceneCount = row.locations.length;
  return h(
    "button",
    { class: "seichi-work-row seichi-mv-song-row", type: "button", dataset: { songId: row.songId }, onclick: () => openMvSong(work.workId, row.songId) },
    h("span", { class: "seichi-mv-song-thumb" }, row.video ? videoThumbElement(row.video.videoId, { fallback: artOfKind("mv"), size: "row", badge: row.video.kind === "mv" ? "MV" : "動画" }) : artElement(artOfKind("mv"), "row")),
    h(
      "span",
      { class: "seichi-work-text" },
      h("small", {}, row.category, " ", videoKindBadge(row)),
      h("b", { text: row.title }),
      h("span", { class: `seichi-work-count${sceneCount ? "" : " is-none"}`, text: sceneCount ? `${sceneCount}場面・${new Set(row.locations.map((item) => item.spotId)).size}か所` : researchStatus(row) || "撮影地はまだ確認できていません" }),
    ),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
}

// 【v3】MV（曲）のシーン一覧：どの場面がどの場所か → 場所のページ・地図・この場面を再現する・公式の動画
function sceneCard(row, location) {
  const { entry, appearance } = location;
  const photo = getSeichiPhotoFeature();
  const canRecreate = typeof photo?.openCompare === "function";
  // 【v437 仕上げ】訪問をおすすめしない場所：［再現する］・撮り方の案内を出さず、札で分かるように（場所・動画はそのまま）。
  // 広い範囲しか分からない場所（国・地域・都市・島まで）も、撮る位置を案内できないので［再現する］・撮り方の案内を出さない
  const noVisit = isNoVisitSpot(entry.spot);
  const recreatable = canRecreateAtSpot(entry.spot);
  return h(
    "article",
    { class: "seichi-scene-card", dataset: { appearanceId: appearance.appearanceId } },
    h(
      "div",
      { class: "seichi-scene-card-main" },
      h("span", { class: "seichi-card-visual" }, row.video ? videoThumbElement(row.video.videoId, { fallback: artOfKind("mv"), size: "card", badge: location.timeLabel ? `${location.timeLabel}〜` : "動画" }) : artElement(artOfKind("mv"), "card")),
      h(
        "span",
        { class: "seichi-card-body" },
        h("b", { class: "seichi-scene-title", text: sceneTitleOf(appearance) }),
        h("span", { class: "seichi-scene-place" }, iconSvg("pin", "seichi-strip-icon"), entry.spot.name),
        h("span", { class: "seichi-card-meta" }, h("span", { text: placeText(entry.spot) }), location.timeLabel ? h("span", { class: "seichi-card-distance", text: `${location.timeLabel} 付近` }) : null),
        entry.wideArea ? h("span", { class: "seichi-scene-wide", text: wideAreaText(entry.spot, [...entry.kinds]) }) : null,
        h("span", { class: "seichi-card-badges" }, location.status === "probable" ? badge("推定", "probable") : badge("確認済み", "confirmed"), isUncertainFilming(appearance) ? badge(evidenceLabel(appearance), "muted") : null, facilityBadgeText(entry.spot) ? badge(facilityBadgeText(entry.spot), "closed") : null, entry.wideArea ? badge("広い範囲", "muted") : null, noVisit ? badge("訪問しない場所", "muted") : null),
      ),
    ),
    recreatable ? recreateGuideBox(appearance.recreate) : null,
    h(
      "div",
      { class: "seichi-scene-actions" },
      h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", onclick: () => openSpot(entry.id, { from: "seichi" }) }, iconSvg("pin", "seichi-button-icon"), "場所"),
      h(
        "button",
        {
          class: "seichi-button seichi-button--small seichi-button--ghost",
          type: "button",
          disabled: !entry.located,
          onclick: () => {
            ui.callbacks.playClickSound?.();
            ui.filters = { ...DEFAULT_SEICHI_FILTERS, spotIds: [entry.id], spotSetLabel: `${row.title}：${sceneTitleOf(appearance)}` };
            ui.pendingFocusSpotId = entry.id;
            ui.mapSelectedId = entry.id;
            ui.mapCluster = null;
            switchTab("map", { sound: false });
          },
        },
        iconSvg("map", "seichi-button-icon"),
        "地図",
      ),
      !recreatable
        ? null
        : h(
            "button",
            { class: "seichi-button seichi-button--small", type: "button", disabled: !canRecreate, dataset: { recreateAppearance: appearance.appearanceId }, onclick: canRecreate ? () => photo.openCompare({ spotId: entry.id, spotName: entry.spot.name, appearanceId: appearance.appearanceId }) : null },
            iconSvg("camera", "seichi-button-icon"),
            "再現する",
          ),
      location.videoUrl ? externalLink(location.videoUrl, location.timeLabel ? `動画 ${location.timeLabel}〜` : "動画", "seichi-button seichi-button--small seichi-button--link") : null,
    ),
  );
}

function renderMvSongView(body) {
  const catalog = mvCatalog();
  const work = catalog.works.find((item) => item.workId === ui.mvWorkId);
  const row = work?.songs.find((item) => item.songId === ui.mvSongId);
  if (!work || !row) {
    setSearchView(work ? "mvWork" : "works");
    return;
  }
  put(
    body,
    upLink(`【${work.label}】${work.title}へ`, () => setSearchView("mvWork", { restore: true })),
    h(
      "div",
      { class: "seichi-work-hero" },
      row.video
        ? h("a", { class: "seichi-work-hero-visual", href: row.video.url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${row.title}の${row.video.kind === "mv" ? "MV" : "公式の動画"}を YouTube で見る` }, videoThumbElement(row.video.videoId, { fallback: artOfKind("mv"), size: "hero", badge: "YouTube" }))
        : noVideoWorkHero("mv"),
      h(
        "div",
        { class: "seichi-work-hero-text" },
        h("p", { class: "seichi-work-hero-kind" }, badge(work.label, "kind"), h("span", { text: row.category }), videoKindBadge(row)),
        h("h3", { class: "seichi-view-title seichi-view-title--work", id: "seichi-mv-song-title", text: row.title }),
        h("p", { class: "seichi-note", text: row.locations.length ? `${row.locations.length}場面・${new Set(row.locations.map((item) => item.spotId)).size}か所` : "撮影地はまだ確認できていません" }),
      ),
    ),
  );
  // 調べた状況（台帳）。撮影地がまだの曲、または台帳にメモがある曲
  if (row.locations.length === 0 || row.ledger?.note) {
    put(body, h("div", { class: "seichi-research-status", id: "seichi-research-status" }, h("p", { class: "seichi-research-status-title", text: "MV の調査の状況" }), h("p", {}, ...keepDateTogether(researchStatus(row, { full: true }) || "まだ調べていません"))));
  }
  if (row.locations.length > 0) {
    put(body, h("h4", { class: "seichi-subhead", text: "シーン（場面と撮影地）" }));
    const list = h("div", { class: "seichi-scene-cards", id: "seichi-mv-scenes" });
    row.locations.forEach((location) => put(list, sceneCard(row, location)));
    put(body, list);
  }
  put(body, h("p", { class: "seichi-note", text: "サムネイルは YouTube の公式の動画の画像です（この場所が写っているとは限りません）。「動画」は確かめた時刻から開きます。" }));
}

function mvWorkCard(work) {
  const lead = work.songs.find((row) => row.category === "表題曲" && row.video) ?? work.songs.find((row) => row.video);
  const spotCount = workLocationSpotIds(work).length;
  return h(
    "article",
    { class: "seichi-mv-work", dataset: { workId: work.workId } },
    h(
      "button",
      {
        class: "seichi-mv-work-head",
        type: "button",
        onclick: () => {
          ui.callbacks.playClickSound?.();
          ui.mvWorkId = work.workId;
          setSearchView("mvWork");
        },
      },
      h("span", { class: "seichi-mv-work-visual" }, lead ? videoThumbElement(lead.video.videoId, { fallback: artOfKind("mv"), size: "row", badge: lead.video.kind === "mv" ? "MV" : "動画" }) : artElement(artOfKind("mv"), "row")),
      h(
        "span",
        { class: "seichi-mv-work-text" },
        h("small", { class: "seichi-mv-work-label", text: `【${work.label}】${work.releaseDate ? formatDate(work.releaseDate) : ""}` }),
        h("b", { class: "seichi-mv-work-title", text: work.title }),
        h("small", { class: `seichi-mv-work-count${spotCount ? "" : " is-none"}`, text: spotCount ? `撮影地 ${spotCount}か所` : "撮影地はまだ確認できていません" }),
      ),
      iconSvg("chevron", "seichi-chevron-icon"),
    ),
    h("ul", { class: "seichi-mv-songs" }, work.songs.map((row) => mvSongLine(row, work.workId))),
  );
}

function renderMvBook(body) {
  const catalog = mvCatalog();
  const state = ui.mv;
  const input = h("input", {
    id: "seichi-mv-search",
    class: "seichi-search-input",
    type: "search",
    placeholder: "作品番号・曲名・メンバー・場所・年",
    "aria-label": "MV・作品を絞り込む（作品番号〈17th〉・曲名・メンバー・撮影地・都道府県・公開年）",
    autocomplete: "off",
    enterkeyhint: "search",
    value: state.query,
  });
  const listBox = h("div", { class: "seichi-mv-list", id: "seichi-mv-list" });
  const countLine = h("p", { class: "seichi-mv-count", id: "seichi-mv-count", role: "status" });
  const renderList = () => {
    const works = filterMvCatalog(catalog, state);
    const songCount = works.reduce((sum, work) => sum + work.songs.length, 0);
    const active = Boolean(state.query.trim()) || state.status !== "all" || state.type !== "all";
    countLine.replaceChildren();
    put(
      countLine,
      active ? h("span", { class: "seichi-filter-banner-label", text: "絞り込み中" }) : null,
      h("b", { text: `${works.length}作品・${songCount}曲` }),
      active ? ` / 全${catalog.works.length}作品` : `（撮影地の分かっている曲 ${catalog.locatedSongCount}曲）`,
      active ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-mv-clear", text: "条件を解除", onclick: () => { ui.mv = { ...ui.mv, query: "", status: "all", type: "all", shown: MV_PAGE_SIZE }; renderSearchBody(); } }) : null,
    );
    listBox.replaceChildren();
    if (works.length === 0) {
      put(listBox, h("div", { class: "seichi-empty-box" }, h("p", { class: "seichi-empty", text: "当てはまる曲はありません。" }), h("p", { class: "seichi-note", text: "言葉を短くする（例：「17th」「那須」）か、条件を解除してください。" })));
      return;
    }
    works.slice(0, state.shown).forEach((work) => put(listBox, mvWorkCard(work)));
    // 【v440 本人の iPhone】［もっと見る］で一番上へ戻った：前は数を増やして renderList() で一覧をまるごと作り直していた。
    //   今の一覧（開いていた所・検索の言葉・チップ）はそのまま、次の作品だけ後ろに足す
    put(listBox, moreButton({ id: "seichi-mv-more", className: "seichi-button seichi-button--ghost seichi-mv-more", items: works, shown: state.shown, pageSize: MV_PAGE_SIZE, unit: "作品", renderItem: (work) => mvWorkCard(work), onShown: (count) => { state.shown = count; } }));
  };
  input.addEventListener("input", () => {
    state.query = input.value;
    state.shown = MV_PAGE_SIZE;
    renderList();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  const chipRow = (id, label, options, key) => {
    const row = h("div", { class: "seichi-chips seichi-chips--scroll seichi-mv-status-chips", role: "group", "aria-label": label, id });
    options.forEach(([value, text]) => {
      put(
        row,
        h("button", {
          class: "seichi-chip",
          type: "button",
          "aria-pressed": String(state[key] === value),
          dataset: { value },
          text,
          onclick: () => {
            state[key] = value;
            state.shown = MV_PAGE_SIZE;
            renderSearchBody();
          },
        }),
      );
    });
    return row;
  };
  // 作品の種類は選ぶ欄（▾）にして、撮影地の状態のチップと1段にまとめる（検索欄と結果が早く見えるように）
  const typeSelect = h("select", { id: "seichi-mv-type", class: "seichi-select seichi-mv-type", "aria-label": "作品の種類", onchange: (event) => { state.type = event.target.value; state.shown = MV_PAGE_SIZE; renderSearchBody(); } });
  MV_WORK_TYPE_FILTERS.forEach(([value, text]) => {
    const option = h("option", { value, text: value === "all" ? "種類：すべて" : text });
    if (state.type === value) option.selected = true;
    put(typeSelect, option);
  });
  put(
    body,
    h("p", { class: "seichi-panel-lead seichi-mv-lead", text: "1st シングルから順に、MV（公式の動画）と撮影地。撮影地を押すとその場所へ。" }),
    buildAutoMvSection(ui.callbacks?.youtubeSnapshot ?? getYoutubeAppearanceSnapshot(), SONGS, ui.callbacks?.mvLedger ?? SEICHI_MV_LEDGER),
    h("div", { class: "seichi-search-field seichi-search-field--mv" }, iconSvg("search", "seichi-search-icon"), input),
    h("div", { class: "seichi-mv-filters" }, chipRow("seichi-mv-status", "撮影地の状態", MV_STATUS_FILTERS, "status"), typeSelect),
    countLine,
    listBox,
    h("p", { class: "seichi-note", text: "「MV」は、撮影地の調べで公式の MV と確かめた曲です。ほかの曲の動画は「公式の動画」（振り付け動画などのことがあります）。サムネイルは YouTube の公式の動画の画像で、撮影地が写っているとは限りません。" }),
  );
  renderList();
}

function renderMvWorkView(body) {
  const catalog = mvCatalog();
  const work = catalog.works.find((item) => item.workId === ui.mvWorkId);
  if (!work) {
    setSearchView("works");
    return;
  }
  const lead = work.songs.find((row) => row.category === "表題曲" && row.video) ?? work.songs.find((row) => row.video);
  const spotIds = workLocationSpotIds(work);
  const located = spotIds.filter((id) => ui.index.byId.get(id)?.located).length;
  put(
    body,
    upLink("MV・作品の一覧へ", () => setSearchView("works", { restore: true })),
    h(
      "div",
      { class: "seichi-work-hero" },
      lead
        ? h("a", { class: "seichi-work-hero-visual", href: lead.video.url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${lead.title}の${lead.video.kind === "mv" ? "MV" : "公式の動画"}を YouTube で見る` }, videoThumbElement(lead.video.videoId, { fallback: artOfKind("mv"), size: "hero", badge: "YouTube" }))
        : noVideoWorkHero("mv"),
      h(
        "div",
        { class: "seichi-work-hero-text" },
        h("p", { class: "seichi-work-hero-kind" }, badge(work.label, "kind"), work.releaseDate ? h("span", { text: formatDate(work.releaseDate) }) : null),
        h("h3", { class: "seichi-view-title seichi-view-title--work", text: work.title }),
        h("p", { class: "seichi-note", text: spotIds.length ? `撮影地 ${spotIds.length}か所` : "撮影地はまだ確認できていません" }),
      ),
    ),
    h(
      "button",
      {
        class: "seichi-button seichi-button--small seichi-to-map",
        type: "button",
        id: "seichi-mv-work-map",
        disabled: located === 0,
        onclick: () => {
          ui.callbacks.playClickSound?.();
          ui.filters = { ...DEFAULT_SEICHI_FILTERS, spotIds, spotSetLabel: `【${work.label}】${work.title}の撮影地` };
          ui.mapFittedKey = null;
          switchTab("map", { sound: false });
        },
      },
      iconSvg("map", "seichi-button-icon"),
      located ? `この作品の撮影地を地図で見る（${located}か所）` : "地図に出せる撮影地はありません",
    ),
  );
  // 【v3】MV（曲）の一覧：作品 → MV（曲）→ シーン → 撮影地。押すと、その MV のシーン一覧
  put(body, h("p", { class: "seichi-subhead", text: "MV（曲）を選ぶと、どの場面がどこで撮られたかが分かります" }));
  const songList = h("div", { class: "seichi-mv-song-list", id: "seichi-mv-song-list" });
  work.songs.forEach((row) => put(songList, mvSongRow(work, row)));
  put(body, songList);
  put(body, h("p", { class: "seichi-note", text: "サムネイルは YouTube の公式の動画の画像です（撮影地が写っているとは限りません）。押すと YouTube の公式の動画を開きます。" }));
}

// ---- 巡礼記録の共有（本人が選んだ場所だけ。訪問日は選んだときだけ文に入れる。メモ・写真は入れない） ----

function buildRecordShareSection(visited) {
  const box = h("section", { class: "seichi-my-section", "aria-label": "巡礼記録の共有" }, h("h3", { class: "seichi-my-title", text: "巡った場所を共有する" }));
  if (visited.length === 0) {
    put(box, h("p", { class: "seichi-empty", text: "巡礼済みの場所ができると、選んで共有できます。" }));
    return box;
  }
  if (!ui.recordShare) ui.recordShare = { selected: new Set(), includeDates: false };
  const state = ui.recordShare;
  // 巡礼済みでなくなった場所は外す
  [...state.selected].forEach((id) => {
    if (!visited.some((entry) => entry.id === id)) state.selected.delete(id);
  });
  put(box, h("p", { class: "seichi-panel-lead", text: "共有する場所を選んでください（最初はどれも選んでいません）。リンクに入るのは場所の id だけです。" }));
  const list = h("div", { class: "seichi-check-list" });
  visited.slice(0, SHARE_LIST_MAX_SPOTS).forEach((entry) => {
    put(list, 
      h(
        "label",
        { class: "seichi-check" },
        h("input", {
          type: "checkbox",
          dataset: { shareSpot: entry.id },
          checked: state.selected.has(entry.id),
          onchange: (event) => {
            if (event.target.checked) state.selected.add(entry.id);
            else state.selected.delete(entry.id);
            renderMyPanel();
          },
        }),
        `${entry.spot.name}（${spotAreaName(entry.spot)}）`,
      ),
    );
  });
  put(box, 
    list,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", { class: "seichi-text-button", type: "button", text: "全部選ぶ", onclick: () => { visited.slice(0, SHARE_LIST_MAX_SPOTS).forEach((entry) => state.selected.add(entry.id)); renderMyPanel(); } }),
      h("button", { class: "seichi-text-button", type: "button", text: "選ぶのをやめる", onclick: () => { state.selected.clear(); renderMyPanel(); } }),
    ),
    h(
      "label",
      { class: "seichi-check" },
      h("input", { type: "checkbox", id: "seichi-share-dates", checked: state.includeDates, onchange: (event) => { state.includeDates = event.target.checked; renderMyPanel(); } }),
      "訪問日を文に入れる（リンクには入りません）",
    ),
  );
  const selectedEntries = visited.filter((entry) => state.selected.has(entry.id));
  const shareBox = h("div", { class: "seichi-share-slot", id: "seichi-record-share-slot" });
  put(box, 
    h("button", {
      class: "seichi-button",
      type: "button",
      disabled: selectedEntries.length === 0,
      text: selectedEntries.length === 0 ? "共有する場所を選んでください" : `選んだ ${selectedEntries.length}か所の共有の内容を確かめる`,
      onclick: () => {
        const items = selectedEntries.map((entry) => ({ spot: entry.spot, dates: ui.store.visitsOf(entry.id).map((visit) => visit.date) }));
        showShareConfirm(shareBox, {
          title: "＝LOVE 聖地巡礼",
          text: buildRecordShareText(items, { includeDates: state.includeDates }),
          url: buildSeichiShareUrl(appBaseUrl(), "list", selectedEntries.map((entry) => entry.id)),
          contents: ["選んだ場所の名前・都道府県", state.includeDates ? "訪問日（文だけ）" : null, "アプリのリンク（場所の id だけ）"].filter(Boolean),
          excluded: [state.includeDates ? null : "訪問日", "メモ", "写真", "現在地"].filter(Boolean),
        });
      },
    }),
    shareBox,
  );
  return box;
}

// ---- 新しい聖地の候補（端末で作ってファイルに書き出す。アプリのデータには入らない） ----

function buildCandidateSection() {
  const box = h("section", { class: "seichi-my-section", "aria-label": "新しい聖地の候補" });
  const details = h("details", { class: "seichi-candidate", id: "seichi-candidate-details" }, h("summary", { text: "載っていない聖地を伝える（報告用の文・候補）" }));
  if (ui.candidateOpen) details.open = true;
  details.addEventListener("toggle", () => {
    ui.candidateOpen = details.open;
  });
  const url = h("input", { id: "seichi-candidate-url", class: "seichi-input", type: "url", inputmode: "url", placeholder: "https://…", autocomplete: "off" });
  const name = h("input", { id: "seichi-candidate-name", class: "seichi-input", type: "text", maxlength: "80", placeholder: "例：○○カフェ 渋谷店", autocomplete: "off" });
  const prefecture = h("select", { id: "seichi-candidate-prefecture", class: "seichi-select" }, h("option", { value: "", text: "分からない" }), ...PREFECTURES.map((item) => h("option", { value: item, text: item })));
  const kind = h("select", { id: "seichi-candidate-kind", class: "seichi-select" }, h("option", { value: "", text: "分からない" }), ...SEICHI_KINDS.map((item) => h("option", { value: item, text: SEICHI_KIND_LABELS[item] })));
  const member = h("select", { id: "seichi-candidate-member", class: "seichi-select" }, h("option", { value: "", text: "分からない・グループ" }), ...MEMBERS.map((item) => h("option", { value: item.id, text: item.name })));
  const memo = h("textarea", { id: "seichi-candidate-memo", class: "seichi-textarea", rows: "3", maxlength: "500", placeholder: "どの場面か・どうして分かったか（自宅や私的な場所は書かないでください）" });
  // 【v441 ファン参加】作品・企画の名前（任意）
  const work = h("input", { id: "seichi-candidate-work", class: "seichi-input", type: "text", maxlength: "120", placeholder: "例：「○○」MV・写真集・番組の名前", autocomplete: "off" });
  const readInput = () =>
    buildSeichiCandidate(
      // 【v471 news】もう載っているかもしれない場所（重なりの知らせに出したもの）も候補に添える（管理者が「登場として足す」か決める）
      { sourceUrl: url.value, placeName: name.value, prefecture: prefecture.value, kind: kind.value, memberIds: member.value ? [member.value] : [], memo: memo.value, workTitle: work.value, sameSpotIds: findCandidateDuplicates({ sourceUrl: url.value, placeName: name.value }, ui.index.entries).map((item) => item.spotId) },
      { memberIds: MEMBERS.map((item) => item.id) },
    );
  const message = h("p", { class: "seichi-inline-message", role: "status", hidden: !ui.candidateMessage, text: ui.candidateMessage });
  // 【v470】登録済みの場所との重複の確かめ（URL・名前）。入れるたびに確かめて、見つかったら知らせる（保存は止めない）
  const dupBox = h("div", { class: "seichi-candidate-dup", id: "seichi-candidate-dup", role: "status", hidden: true });
  const checkDuplicates = () => {
    const found = findCandidateDuplicates({ sourceUrl: url.value, placeName: name.value }, ui.index.entries);
    dupBox.replaceChildren();
    dupBox.hidden = found.length === 0;
    if (found.length === 0) return;
    put(
      dupBox,
      h("p", { class: "seichi-candidate-dup-lead", text: found.some((item) => item.reason === "url") ? "同じ投稿・動画の URL の場所が、もう登録されています：" : "同じ名前の場所が、もう登録されているかもしれません：" }),
      ...found.map((item) => h("button", { class: "seichi-text-button", type: "button", dataset: { dupSpot: item.spotId, dupReason: item.reason }, text: `${item.name}（${item.reason === "url" ? "同じ URL" : "似た名前"}）`, onclick: () => openSpot(item.spotId, { from: "seichi" }) })),
      // 【v471 news】同じ施設の新しい投稿は、場所を重ねずに登場として足す（js/seichiCandidate.js の決まりの文）
      h("p", { class: "seichi-note", dataset: { dupAction: candidateDuplicateAdvice(found).action }, text: candidateDuplicateAdvice(found).text }),
    );
  };
  url.addEventListener("input", checkDuplicates);
  name.addEventListener("input", checkDuplicates);
  put(details, 
    h("p", { class: "seichi-panel-lead", text: "見つけた場所を「候補」として、この端末に保存し、ファイルで管理者（本人）へ送れます。候補はアプリに自動では載りません（確かめてから追加します）。現在地・写真は入りません。" }),
    h("label", { class: "seichi-field", for: url.id }, h("span", { class: "seichi-field-label", text: "元の投稿・動画の URL（必須）" }), url),
    h("label", { class: "seichi-field", for: name.id }, h("span", { class: "seichi-field-label", text: "場所の名前（必須）" }), name),
    dupBox,
    h("div", { class: "seichi-field-grid" },
      h("label", { class: "seichi-field", for: prefecture.id }, h("span", { class: "seichi-field-label", text: "都道府県" }), prefecture),
      h("label", { class: "seichi-field", for: kind.id }, h("span", { class: "seichi-field-label", text: "元の種類" }), kind),
      h("label", { class: "seichi-field", for: member.id }, h("span", { class: "seichi-field-label", text: "メンバー" }), member),
    ),
    h("label", { class: "seichi-field", for: work.id }, h("span", { class: "seichi-field-label", text: "作品・企画（分かれば）" }), work),
    h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "補足" }), memo),
    // 【v441 ファン参加】いちばん手軽な伝え方：報告用の文をコピーして、自分で管理者へ送る（アプリはどこへも送らない）
    h("button", {
      class: "seichi-button seichi-button--ghost",
      type: "button",
      id: "seichi-candidate-copy",
      text: "報告用の文をコピー",
      onclick: async () => {
        ui.callbacks.playClickSound?.();
        const result = readInput();
        if (result.errors) {
          message.hidden = false;
          message.textContent = result.errors.join("／");
          return;
        }
        const text = buildCandidateReportText(result.candidate, { memberNames: Object.fromEntries(MEMBERS.map((item) => [item.id, item.name])), kindLabels: SEICHI_KIND_LABELS, spotNames: Object.fromEntries((result.candidate.sameSpotIds ?? []).map((id) => [id, ui.index.byId.get(id)?.spot.name ?? id])) });
        const copied = await copyText(text);
        message.hidden = false;
        message.textContent = copied ? "報告用の文をコピーしました。LINE・メールなどに貼って、管理者へ送ってください（アプリからは送っていません）。" : "コピーできませんでした。下の文を長押しして選んでください。";
        if (!copied) {
          details.querySelector("#seichi-candidate-copy-text")?.remove();
          put(details, h("textarea", { id: "seichi-candidate-copy-text", class: "seichi-textarea", rows: "8", readonly: true, text }));
        }
      },
    }),
    h("button", {
      class: "seichi-button",
      type: "button",
      text: "候補として保存",
      onclick: () => {
        const result = readInput();
        if (result.errors) {
          ui.candidateMessage = result.errors.join("／");
        } else if (ui.candidates.length >= CANDIDATES_MAX) {
          ui.candidateMessage = `候補は${CANDIDATES_MAX}件までです。書き出してから、古い候補を消してください。`;
        } else {
          ui.candidates = [result.candidate, ...ui.candidates];
          ui.candidateMessage = saveCandidates(ui.candidates, safeStorage()) ? "候補を保存しました（この端末だけ）。" : "保存できませんでした（容量など）。書き出しはできます。";
        }
        ui.candidateOpen = true;
        renderMyPanel();
      },
    }),
    message,
  );
  if (ui.candidates.length > 0) {
    const list = h("ul", { class: "seichi-candidate-list" });
    ui.candidates.forEach((candidate) => {
      put(list, 
        h(
          "li",
          { class: "seichi-candidate-item" },
          h("span", { class: "seichi-candidate-text" }, h("b", { text: candidate.placeName }), h("small", { text: `${candidate.prefecture ?? "都道府県不明"}・${candidate.createdAt ?? ""}` })),
          h("button", {
            class: "seichi-text-button",
            type: "button",
            text: "消す",
            "aria-label": `候補「${candidate.placeName}」を消す`,
            onclick: () => {
              ui.candidates = ui.candidates.filter((item) => item.candidateId !== candidate.candidateId);
              saveCandidates(ui.candidates, safeStorage());
              ui.candidateMessage = "候補を消しました。";
              ui.candidateOpen = true;
              renderMyPanel();
            },
          }),
        ),
      );
    });
    put(details, 
      h("h4", { class: "seichi-candidate-title", text: `保存した候補（${ui.candidates.length}）` }),
      list,
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "候補をファイルに書き出す・送る", onclick: () => exportCandidates() }),
    );
  }
  put(box, details);
  return box;
}

// 文をクリップボードへ（できなければ false）
async function copyText(text) {
  try {
    const clipboard = (ui.callbacks.navigatorRef ?? navigator)?.clipboard;
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch {
    // 権限がない・非対応：下の textarea で手で選んでもらう
  }
  return false;
}

async function exportCandidates() {
  ui.callbacks.playClickSound?.();
  const text = buildCandidateFile(ui.candidates);
  const fileName = candidateFileName();
  const nav = ui.callbacks.navigatorRef ?? navigator;
  try {
    if (typeof File === "function" && typeof nav.canShare === "function") {
      const file = new File([text], fileName, { type: "application/json" });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: "聖地の候補" });
        ui.candidateMessage = "候補のファイルを共有しました。";
        ui.candidateOpen = true;
        renderMyPanel();
        return;
      }
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
  }
  // 共有できないときは、ファイルとして保存する
  const blob = new Blob([text], { type: "application/json" });
  const link = h("a", { href: URL.createObjectURL(blob), download: fileName });
  put(document.body, link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  ui.candidateMessage = `「${fileName}」を保存しました。管理者に送ってください。`;
  ui.candidateOpen = true;
  renderMyPanel();
}

// ---- 共有の確認（本人が内容を見てから共有する） ----

function appBaseUrl() {
  return `${location.origin}${location.pathname}`;
}

// slot：確認を出す場所。payload：{ title, text, url, contents: [入るもの], excluded: [入らないもの] }
function showShareConfirm(slot, payload) {
  ui.callbacks.playClickSound?.();
  slot.replaceChildren();
  if (!payload.url) {
    put(slot, h("p", { class: "seichi-inline-message", text: "共有できる場所がありません。" }));
    return;
  }
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true });
  const manual = h("textarea", { class: "seichi-textarea seichi-share-manual", rows: "4", readonly: true, hidden: true, "aria-label": "共有する文とリンク（長押しでコピー）" });
  const box = h(
    "div",
    { class: "seichi-share-confirm", role: "group", "aria-label": "共有する内容の確認" },
    h("p", { class: "seichi-share-heading", text: "共有する内容を確かめてください" }),
    h("pre", { class: "seichi-share-preview", text: `${payload.text}\n${payload.url}` }),
    h("p", { class: "seichi-share-meta", text: `入るもの：${payload.contents.join("・")}` }),
    payload.excluded?.length ? h("p", { class: "seichi-share-meta", text: `入らないもの：${payload.excluded.join("・")}` }) : null,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", {
        class: "seichi-button",
        type: "button",
        text: "共有する",
        onclick: async () => {
          const result = await shareOrCopy(payload, ui.callbacks.navigatorRef ?? navigator);
          status.hidden = false;
          if (result.method === "shared") status.textContent = "共有しました。";
          else if (result.method === "cancelled") status.textContent = "共有をやめました（何も送っていません）。";
          else if (result.method === "copied") status.textContent = "この端末では共有の画面が使えないため、文とリンクをコピーしました。LINE などに貼り付けてください。";
          else {
            status.textContent = "共有・コピーができませんでした。下の文を長押ししてコピーしてください。";
            manual.hidden = false;
            manual.value = result.text;
            manual.focus();
            manual.select();
          }
        },
      }),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => slot.replaceChildren() }),
    ),
    status,
    manual,
  );
  put(slot, box);
  box.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ======================================================================
// スポットの詳細（2026-12-03 UX v2 で順番を見直し）
// ======================================================================
// ① 場所の名前と絵（動画のサムネイル／種類の絵）・地域・札
// ② すぐ押せる操作の列：♡ 行きたい／✓ 行った／写真を撮る・保存する／行き方（スクロールしないで見える所に）
// ③ この場所が出てくる動画・メンバー（サムネイルつき・確かめた再生位置）
// ④ この場所で何があったか（作品ごと。⑤ 公式の動画・投稿へのリンクもここに）
// ⑥ 地図と行き方 ⑦ 参考写真と比べる ⑧ 自分の記録（行った日・写真）⑨ 根拠・確認の範囲・注意（折りたたみ）

// ---- 【v470 係G1】詳細から［戻る］で、元の画面・元の位置へ ----
// 区別（本人の依頼 §4）：A 詳細から戻る＝ここで戻す／B ホームなどから新しく開く＝openSeichi の初めの表示（現在地から）／
//   C 条件の解除＝初めの状態／D ［現在地を表示］＝現在地へ（onMapLocate）／E 詳細の［アプリの地図で見る］など新しい条件＝そちらを優先（pendingFocusSpotId）
// 地図の中心・ズームはメモリーの中だけ（保存しない・送らない）。現在地の数字は覚えない（地図の中心は、利用者が見ていた場所）

// 今の聖地の地図の中心・ズーム（地図を見ていないときは null）
function currentMapView() {
  if (document.body?.dataset.screen !== "seichi" || ui.tab !== "map" || !ui.map || ui.mapState !== "ready") return null;
  const center = ui.map.getCenter?.();
  const zoom = ui.map.getZoom?.();
  if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng) || !Number.isFinite(zoom)) return null;
  return { lat: center.lat, lng: center.lng, zoom };
}

// 覚えていた地図の位置へ、動きなしですぐ戻す（一瞬ほかの場所を出さない）。戻したら、あとから来る現在地の結果では動かさない
function restoreMapView(view) {
  if (!ui.map || !view) return false;
  ui.mapStartToken = (ui.mapStartToken ?? 0) + 1;
  ui.map.setViewNow?.(view, view.zoom);
  ui.mapRestoredView = { ...view };
  ui.mapRestoreCount = (ui.mapRestoreCount ?? 0) + 1;
  return true;
}

// 地図の大きさを測り直したあとに中心がずれていたら、戻した位置へもう一度（1回だけ）
function reapplyRestoredMapView() {
  const view = ui.mapRestoredView;
  ui.mapRestoredView = null;
  if (!view || !ui.map || document.body?.dataset.screen !== "seichi" || ui.tab !== "map") return;
  const center = ui.map.getCenter?.();
  if (!center) return;
  if (Math.abs(center.lat - view.lat) > 1e-5 || Math.abs(center.lng - view.lng) > 1e-5 || ui.map.getZoom?.() !== view.zoom) ui.map.setViewNow?.(view, view.zoom);
}

// 一覧から詳細を開くときの、そのカードの文書の上からの位置と、そのときのスクロール（{ spotId, docTop, scrollY, tab, view }）。カードが見えていなければ null
function captureOpenedCard(spotId) {
  if (document.body?.dataset.screen !== "seichi") return null;
  const card = openedCardOf(spotId);
  return card ? { spotId, docTop: documentTopOf(card), scrollY: window.scrollY, tab: ui.tab, view: ui.view } : null;
}

// 要素の文書の上からの位置（offsetTop を親へたどって足す）。画面を移るときの出だしの動き（css の screenEnter：少し小さい→元の大きさ）の
// 途中でも変わらない（getBoundingClientRect は動きの拡大縮小を含むので、戻った直後に測ると 100px 以上ずれた：WebKit・iPhone 15 で確認）
function documentTopOf(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

// 今のタブの中で、その場所のカード（画面に見えているもの）
function openedCardOf(spotId) {
  const panel = panelOf(ui.tab);
  if (!panel || panel.hidden) return null;
  const height = window.innerHeight || 0;
  return [...panel.querySelectorAll(`.seichi-card[data-spot-id="${CSS.escape(spotId)}"]`)].find((card) => {
    const rect = card.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > 0 && rect.top < height;
  }) ?? null;
}

// 一覧へ戻ったあと：アプリの共通の仕組みが数字の位置（scrollY）へ戻したうえで、開いたカードが同じ高さに来るように合わせる
// （上の画像・帯があとから入って高さが変わっても、開いた項目の所へ戻る。カードが無ければ数字の位置のまま）
function alignOpenedCard(anchor) {
  if (!anchor || document.body.dataset.screen !== "seichi" || ui.tab !== anchor.tab || ui.view !== anchor.view) return 0;
  const panel = panelOf(ui.tab);
  const card = [...(panel?.querySelectorAll(`.seichi-card[data-spot-id="${CSS.escape(anchor.spotId)}"]`) ?? [])].find((item) => item.offsetHeight > 0);
  if (!card) return 0;
  // 開いたときと同じ「画面の上からの高さ」に来る位置（カードの上にある物の高さが変わった分だけ、開いたときのスクロールからずらす）
  const target = Math.max(0, anchor.scrollY + documentTopOf(card) - anchor.docTop);
  const delta = target - window.scrollY;
  if (Math.abs(delta) >= 1) window.scrollTo(0, target);
  return delta;
}

// 詳細 → 別の詳細 の［戻る］：前の詳細を出す（同じ画面のまま）。前が無ければ false
function backToPreviousSpot() {
  if (ui.spotStack.length === 0) return false;
  popSpotStack();
  return true;
}

function popSpotStack() {
  const previous = ui.spotStack.pop();
  if (!previous) return;
  ui.spotReturnScreen = previous.returnScreen;
  ui.spotMapView = previous.mapView ?? null;
  if (ui.spotId !== previous.spotId || !ui.elements.spotContainer?.childElementCount) renderSpotDetail(previous.spotId);
  const y = previous.scrollY ?? 0;
  // 画面を移る途中（写真の画面から戻ってきたとき）は、アプリの共通の位置の戻し（js/main.js）が終わってから合わせる
  const apply = () => {
    if (document.body.dataset.screen !== "seichiSpot" || ui.spotId !== previous.spotId) return;
    window.scrollTo(0, y);
    // 写真の画像などがあとから入って高さが変わっても、短い間は戻した位置を見張る
    if (y > 0) holdScrollPosition(y, { shouldHold: () => document.body.dataset.screen === "seichiSpot" && ui.spotId === previous.spotId });
  };
  apply();
  queueMicrotask(apply);
}

export function openSpot(spotId, { from = "seichi" } = {}) {
  const entry = ui.index.byId.get(spotId);
  // 【v463 seichi11】一覧から外した場所（写真・共有のリンクなどから来たとき）は、名前と外した理由・自分の記録だけの詳しい画面を開く
  if (!entry && !ui.index.heldById?.has(spotId)) return false;
  ui.callbacks.playClickSound?.();
  // 【v470 係G1】詳細の中から（または詳細から開いた写真の画面から）別の詳細へ進むときは、今の詳細を覚えておく（［戻る］で通った順に戻る）
  const screenNow = document.body?.dataset.screen;
  const fromDetail = Boolean(ui.spotId) && (screenNow === "seichiSpot" || (screenNow === "seichiPhoto" && ui.photoFromDetail));
  if (fromDetail) {
    ui.spotStack.push({ spotId: ui.spotId, returnScreen: ui.spotReturnScreen, mapView: ui.spotMapView, scrollY: screenNow === "seichiSpot" ? window.scrollY : ui.spotScrollBeforePhoto ?? 0 });
    ui.spotReturnScreen = screenNow;
  } else {
    ui.spotStack = [];
    ui.spotReturnScreen = SEICHI_SCREENS.has(from) && from !== "seichiSpot" ? from : "seichi";
    // 地図から開くとき：直前の地図の中心・ズームを覚える（ピン・まとまりの選択・絞り込み・タブは ui にそのまま残る）。
    // 取りに行っている途中の「開いたときの現在地」は、戻ったあとに地図を動かさないよう無効にする（mapStartToken）
    ui.spotMapView = ui.spotReturnScreen === "seichi" ? currentMapView() : null;
    if (ui.spotMapView) ui.mapStartToken = (ui.mapStartToken ?? 0) + 1;
    // 一覧（さがす・近くの聖地・まとまりの一覧・マイ巡礼）から開くとき：開いたカードが画面のどこにあったか（戻ったら同じ所へ）
    ui.spotListAnchor = ui.spotReturnScreen === "seichi" ? captureOpenedCard(spotId) : null;
  }
  ui.checkInMessage = null;
  ui.visitPanelOpen = false;
  ui.visitEditId = null;
  renderSpotDetail(spotId);
  ui.callbacks.navigate("seichiSpot");
  scrollToTopNow();
  document.getElementById("seichi-spot-title")?.focus({ preventScroll: true });
  return true;
}

// 【UX v2】アプリのほかの画面（全体検索など）から、その場所の詳細を開く。［戻る］はその画面へ
export function openSpotFromOutside(spotId, { returnScreen = "start" } = {}) {
  if (!ui.index?.byId.has(spotId) && !ui.index?.heldById?.has(spotId)) return false;
  if (returnScreen && !SEICHI_SCREENS.has(returnScreen)) ui.returnScreen = returnScreen;
  renderMain();
  openSpot(spotId, { from: "seichi" });
  ui.spotReturnScreen = returnScreen && !SEICHI_SCREENS.has(returnScreen) ? returnScreen : "seichi";
  return true;
}

// 【質問AI R24】質問AI の案内（CONTRACTS C の mvBook）から、MV 図鑑のその曲（曲が無ければその作品）を開く。［戻る］で元の画面へ。
// 開けなければ false（MV 図鑑のトップのまま）
export function openMvFromOutside({ songId = null, workId = null } = {}, { returnScreen = "start" } = {}) {
  openSeichi({ returnScreen, view: "works" });
  // 【v437 総点検】見つからないときの MV 図鑑のトップ（works）でも、［戻る］1回で元の画面へ
  ui.outsideView = "works";
  const catalog = mvCatalog();
  const work = (workId ? catalog.works.find((item) => item.workId === workId) : null) ?? (songId ? catalog.works.find((item) => item.songs.some((row) => row.songId === songId)) : null);
  if (!work) return false;
  ui.mvWorkId = work.workId;
  if (songId && work.songs.some((row) => row.songId === songId)) {
    ui.mvSongId = songId;
    ui.mvSongFrom = "mvWork";
    setSearchView("mvSong");
  } else setSearchView("mvWork");
  ui.outsideView = ui.view;
  return true;
}

// 【質問AI R24】質問AI の案内（CONTRACTS C の seichiSearch）から、聖地のさがすを言葉（query）か地域（area：都道府県・地方）で絞って開く
export function openSearchFromOutside({ query = "", area = "", memberId = "" } = {}, { returnScreen = "start" } = {}) {
  openSeichi({ returnScreen });
  const filters = { ...DEFAULT_SEICHI_FILTERS };
  if (query) filters.query = String(query);
  if (memberId && ui.index?.membersById?.has(memberId)) filters.memberId = memberId;
  if (PREFECTURES.includes(area)) filters.prefecture = area;
  else if (REGIONS.includes(area)) filters.region = area;
  else if (area) {
    // 【v437 海外】area：「海外」・国名（フランス）・国のコード（FR）。データにその国の場所があるときだけ絞る
    const overseas = ui.index?.entries.filter((entry) => entry.overseas) ?? [];
    const code = /^[A-Z]{2}$/.test(area) ? area : overseas.find((entry) => entry.countryName === area)?.country ?? SEICHI_COUNTRIES.find((item) => item.name === area)?.code ?? "";
    if (area === "海外" && overseas.length > 0) filters.scope = "overseas";
    else if (code && overseas.some((entry) => entry.country === code)) {
      filters.scope = "overseas";
      filters.country = code;
    }
  }
  ui.filters = filters;
  ui.view = "results";
  ui.outsideView = "results";
  renderMain();
  scrollToTopNow();
  return Boolean(filters.query || filters.prefecture || filters.region || filters.memberId || filters.scope !== "all");
}

function memberChip(member) {
  return h("span", { class: "seichi-chip seichi-chip--static seichi-chip--member", style: member.memberColor?.hex ? `--member-color:${member.memberColor.hex}` : null }, h("i", { class: "seichi-chip-dot", "aria-hidden": "true" }), member.name);
}

function relatedChips(entry) {
  const memberChips = [...entry.memberIds].map((id) => ui.index.membersById.get(id)).filter(Boolean).map(memberChip);
  const songChips = [...entry.songIds].map((id) => ui.index.songsById.get(id)).filter(Boolean).map((song) => h("span", { class: "seichi-chip seichi-chip--static seichi-chip--song", text: `♪ ${song.title}` }));
  const groupChips = entry.spot.groups.map((group) => h("span", { class: "seichi-chip seichi-chip--static seichi-chip--group", text: SEICHI_GROUP_LABELS[group] }));
  return { memberChips, songChips, groupChips };
}

// 「この場所が出てくる動画」のカード（サムネイルを押すと公式の動画。確かめた再生位置があれば、その時刻から）
function videoCard({ appearance, videoId, url }) {
  const timeLabel = Number.isInteger(appearance.timeSeconds) ? formatVideoTime(appearance.timeSeconds) : "";
  return h(
    "a",
    { class: "seichi-video-card", href: url, target: "_blank", rel: "noopener noreferrer", dataset: { videoAppearanceId: appearance.appearanceId } },
    h("span", { class: "seichi-video-card-visual" }, videoThumbElement(videoId, { fallback: artOfKind(appearance.kind), size: "video", badge: "YouTube" }), timeLabel ? h("span", { class: "seichi-video-time", text: `${timeLabel} 付近から` }) : null),
    h("span", { class: "seichi-video-card-text" }, h("small", { text: SEICHI_KIND_LABELS[appearance.kind] ?? "" }), h("b", { text: appearance.title })),
  );
}

function appearanceCard(item) {
  const timeLabel = Number.isInteger(item.timeSeconds) ? formatVideoTime(item.timeSeconds) : "";
  const videoUrl = buildOfficialVideoUrl(item.url, item.timeSeconds);
  const live = item.liveId ? ui.index.livesById.get(item.liveId) : null;
  const isVideo = item.kind === "mv" || item.kind === "youtube" || Boolean(youtubeVideoIdOf(item.url));
  const linkText = isVideo ? (timeLabel ? `公式の動画を見る（${timeLabel} 付近から）` : "公式の動画を見る") : item.kind === "sns" ? null : "公式のページを見る";
  // 根拠の投稿（SNS の登場のほか、番組・コラボなどでも本人の投稿が根拠のときに付く）。埋め込みはしない（押したときだけ元の投稿を開く）
  // 【v440 SNS】post ＋ posts（Instagram と X の両方など）。古い形（post だけ）も同じに読む
  const posts = postsOfAppearance(item);
  const post = posts[0] ?? null;
  const platform = post ? SEICHI_POST_PLATFORM_LABELS[post.platform] ?? "" : "";
  return h(
    "article",
    { class: "seichi-appearance", dataset: { appearanceId: item.appearanceId } },
    h(
      "div",
      { class: "seichi-appearance-head" },
      artElement(artOfKind(item.kind), "mini"),
      h(
        "div",
        { class: "seichi-appearance-head-text" },
        // 【v438 E1・E2】根拠の種類の札（撮影協力に名前あり〈撮影場所かは未確認〉・取材記事で訪問 など）と、精度どおりの日付（2018年7月・ごろ〈推定〉）
        h("p", { class: "seichi-appearance-kind" }, badge(SEICHI_KIND_LABELS[item.kind], "kind"), item.date ? h("span", { class: "seichi-appearance-date", text: appearanceDateText(item) }) : null, item.status === "fan-probable" ? badge("推定", "probable") : null, evidenceLabel(item) && item.evidenceKind !== "fan-research" ? badge(evidenceLabel(item), isUncertainFilming(item) ? "muted" : "scope") : null),
        h("h4", { class: "seichi-appearance-title", text: item.title }),
      ),
    ),
    item.scene ? h("p", { class: "seichi-appearance-scene", text: item.scene }) : null,
    // 【2026-12-03】再生位置は、公式の動画の画面を見て確かめた場面だけ（推測の時刻は入れない）
    timeLabel ? h("p", { class: "seichi-appearance-time", text: `この場所が映るのは ${timeLabel} 付近です（公式の動画で確かめた場面）` }) : null,
    h(
      "div",
      { class: "seichi-appearance-links" },
      videoUrl && linkText ? externalLink(videoUrl, linkText) : null,
      ...postLinks(posts),
    ),
    noPostLinkNote(posts),
    item.sceneTitle ? h("p", { class: "seichi-appearance-scene-title", text: `場面：${item.sceneTitle}` }) : null,
    recreateButton(item),
    // 【v437 仕上げ】訪問をおすすめしない場所・広い範囲しか分からない場所には、撮り方の案内も出さない
    canRecreateAtSpot(ui.index.byId.get(item.spotId)?.spot) ? recreateGuideBox(item.recreate) : null,
    appearanceMore(item, { live, posts }),
  );
}

// 【v440 R-15】投稿の URL が無い（報道・取材の記事でだけ確かめた）とき：ボタンが無い理由を1行で（「投稿を見る」を探させない）
// 【v443】「ありません」は投稿が無いようにも読めるので「確認できませんでした」に（見つけられなかっただけで、存在しないとは言えない）
function noPostLinkNote(posts) {
  const missing = [...new Set(posts.filter((post) => !post.url && post.platform !== "blog").map((post) => SEICHI_POST_PLATFORM_LABELS[post.platform]).filter(Boolean))];
  if (missing.length === 0) return null;
  return h("p", { class: "seichi-note seichi-post-missing", text: `${missing.join("・")} の投稿の URL は確認できませんでした（下の「詳しく見る」の根拠の記事で確かめた内容です）。` });
}

// 【v440 SNS】投稿のリンク：［Instagram の投稿を見る］［X の投稿を見る］【v442】［TikTok の投稿を見る］（外のサイト・新しいタブ。埋め込みはしない。
//   TikTok の埋め込みのプレイヤーは開くだけで tiktok.com の通信・Cookie が起きるため使わない）。
// 同じ SNS の投稿が2件以上なら「（2）」のように番号を付ける。URL の無い投稿（開けなかった投稿）はリンクを出さない
function postLinks(posts) {
  const withUrl = posts.filter((post) => post.url);
  const totals = withUrl.reduce((map, post) => map.set(post.platform, (map.get(post.platform) ?? 0) + 1), new Map());
  const seen = new Map();
  return withUrl.map((post) => {
    const n = (seen.get(post.platform) ?? 0) + 1;
    seen.set(post.platform, n);
    const label = post.platform === "blog" ? "ブログを見る" : (SEICHI_POST_PLATFORM_LABELS[post.platform] ? `${SEICHI_POST_PLATFORM_LABELS[post.platform]} の投稿を見る` : "元の投稿を見る");
    return h(
      "a",
      { class: "seichi-ext-link seichi-post-link", href: post.url, target: "_blank", rel: "noopener noreferrer", dataset: { postPlatform: post.platform } },
      iconSvg("chat", "seichi-post-icon"),
      totals.get(post.platform) > 1 ? `${label}（${n}）` : label,
      h("span", { class: "seichi-ext-mark", "aria-hidden": "true", text: "↗" }),
    );
  });
}

// 【v440 SNS】「本人SNS・訪問地」を選んでいるときだけ出す、SNS の種類のチップ。
// 【v444 filters】複数選択に。［すべての SNS］は無くした（何も選ばない＝本人SNS・訪問地の全体）。
//   本人SNS・訪問地には、雑誌の取材記事だけ・投稿の URL が確かめられない場所も入る（v444 の 528か所で 71 のうち 19）。
//   ［Instagram 9］などは「その SNS の投稿へのリンクがある場所」の数なので、足しても全体にならない。それが分かるように、
//   見出しを「投稿へのリンクで絞る」にし、全体のうちリンクのある数を1行で書く
function snsPlatformChips({ lead = true, counts: withCounts = true, id = "seichi-sns-platform-chips" } = {}) {
  const counts = snsPlatformCounts(ui.index, ui.filters, ui.store);
  const selected = selectedSnsPlatforms();
  const box = h("div", { class: "seichi-chips seichi-chips--scroll seichi-sns-platform-chips", role: "group", "aria-label": "SNS の投稿へのリンクで絞り込む（複数選べます）", id });
  SEICHI_SNS_PLATFORM_FILTERS.filter((platform) => platform !== "all").forEach((platform) => {
    put(
      box,
      h(
        "button",
        {
          class: "seichi-chip",
          type: "button",
          dataset: { snsPlatform: platform },
          "aria-pressed": String(selected.includes(platform)),
          // 【v447 seichi】今の条件で 0 か所の SNS は、選んでいなければ押せない（押しても空の一覧になるだけ。選んでいれば外せるように押せる）
          disabled: withCounts && counts[platform] === 0 && !selected.includes(platform),
          onclick: () => {
            ui.callbacks.playClickSound?.();
            const next = selected.includes(platform) ? selected.filter((item) => item !== platform) : [...selected, platform];
            ui.filters = { ...ui.filters, snsPlatform: "all", snsPlatforms: next };
            ui.resultsShown = RESULTS_PAGE_SIZE;
            if (ui.near) ui.near.shown = NEAR_PAGE_SIZE;
            renderSearchBody();
          },
        },
        // 【v442 seichi-features】名前と件数は別々に折らない（狭い画面では件数だけ次の行へ）
        h("span", { class: "seichi-sns-platform-name", text: SEICHI_SNS_PLATFORM_FILTER_LABELS[platform] }),
        withCounts ? h("span", { class: "seichi-sns-platform-count", text: `（${counts[platform]}）` }) : null,
      ),
    );
  });
  if (!lead) return box;
  return h(
    "div",
    { class: "seichi-sns-platform-box", id: "seichi-sns-platform-box" },
    // 【v447 seichi】公式（＝LOVE・観光協会・お店など）の投稿も入るので、本人の SNS の訪問地だけではないことを書く
    h("p", { class: "seichi-sns-platform-lead", id: "seichi-sns-platform-lead" }, h("b", { text: "SNS の投稿へのリンクで絞る" }), h("span", { text: `（公式・本人・お店などの投稿。今の条件の ${counts.all}か所のうち ${counts.linked}か所）` })),
    box,
  );
}

// 【第3段階】この場面を再現する（公式の動画・元の投稿がある場面だけ）。押すと写真の画面の「再現の流れ」
function recreateButton(item) {
  if (!youtubeVideoIdOf(item.url) && !recreatePostUrlOf(item)) return null; // 【v442】TikTok の投稿（公演のお礼など）だけでは出さない
  // 【v437 仕上げ】訪問をおすすめしない場所（学校など）では、その場所での撮影を促さない（公式の動画のリンクは上に残る）。
  // 国・地域・都市・島までしか分からない場所も、同じ場面を撮る位置を案内できないので出さない
  if (!canRecreateAtSpot(ui.index.byId.get(item.spotId)?.spot)) return null;
  const ready = hasSeichiPhotoFeature("openCompare");
  const spotName = ui.index.byId.get(item.spotId)?.spot.name ?? "";
  return h(
    "button",
    {
      class: "seichi-button seichi-button--small seichi-recreate-button",
      type: "button",
      dataset: { recreateAppearance: item.appearanceId },
      disabled: !ready,
      onclick: ready ? () => getSeichiPhotoFeature()?.openCompare?.({ spotId: item.spotId, spotName, appearanceId: item.appearanceId }) : null,
    },
    iconSvg("camera", "seichi-button-icon"),
    ready ? "この場面を再現する" : "この場面を再現する（準備中）",
  );
}

// 登場の「詳しく見る」（撮影位置のヒント・メンバー・曲・公演・投稿・推定の根拠）。何も無ければ出さない
function appearanceMore(item, { live, posts = [] }) {
  const lines = [
    item.shotHint ? h("p", { class: "seichi-appearance-hint" }, h("b", { text: "撮影位置のヒント：" }), item.shotHint) : null,
    [...(item.memberIds ?? [])].length > 0
      ? h("p", { class: "seichi-appearance-members", text: `メンバー：${item.memberIds.map((id) => ui.index.membersById.get(id)?.name).filter(Boolean).join("・")}` })
      : null,
    (item.songIds ?? []).length > 0 ? h("p", { class: "seichi-appearance-members", text: `曲：${item.songIds.map((id) => ui.index.songsById.get(id)?.title).filter(Boolean).join("・")}` }) : null,
    live && live.title !== item.title ? h("p", { class: "seichi-appearance-members", text: `公演：${live.title}` }) : null,
    // 【v440 SNS】投稿が2件以上（Instagram と X など）なら、それぞれ1行
    ...posts.map((post) =>
      h(
        "p",
        { class: "seichi-appearance-post" },
        `投稿：${post.author}（${SEICHI_POST_PLATFORM_LABELS[post.platform] ?? ""}${post.postedAt ? `・${formatDate(post.postedAt)}` : ""}）`,
        post.accessible ? null : h("small", { text: "（今は見られない・ログインが要る場合があります）" }),
      ),
    ),
    item.status === "fan-probable" && item.evidence ? h("p", { class: "seichi-appearance-evidence", text: `推定の根拠：${item.evidence}` }) : null,
  ].filter(Boolean);
  if (lines.length === 0) return null;
  return h("details", { class: "seichi-appearance-more" }, h("summary", { text: "詳しく見る（メンバー・根拠など）" }), lines);
}

// 【v437 海外】詳細の見出しの下：現地の正式名称・広い範囲の情報。国内の場所では何も出さない（今までと同じ見た目）。
// 国と都市は、見出しのすぐ下の所在地（「フランス・ヴィルパント（パリ近郊）」）に出ている（同じことを2回書かない）
function overseasPlaceBlock(entry) {
  const spot = entry.spot;
  const wide = wideAreaText(spot, [...entry.kinds]);
  if (!isOverseasSpot(spot) && !wide) return null;
  return h(
    "div",
    { class: "seichi-spot-overseas", id: "seichi-spot-overseas" },
    isOverseasSpot(spot) && spot.localName ? h("p", { class: "seichi-spot-local-name", id: "seichi-spot-local-name" }, h("b", { text: "現地の名前：" }), h("span", { lang: "", text: spot.localName })) : null,
    wide ? h("p", { class: "seichi-spot-wide", id: "seichi-spot-wide", role: "note" }, wide) : null,
  );
}

// 【v438 E4】詳細の写真の［当時の姿］［今の姿］の切り替え（写真と出典を入れ替えるだけ。画面は描き直さない）
function eraSwitch(primary, alt, fallback, entry, onFallback = null) {
  const photos = [primary, alt].sort((a, b) => (a.era === "then" ? -1 : b.era === "then" ? 1 : 0));
  const row = h("div", { class: "seichi-era-switch", id: "seichi-era-switch", role: "group", "aria-label": "写真の時期" });
  const show = (photo) => {
    const head = row.parentElement;
    head?.querySelector(".seichi-spot-hero-visual.is-photo")?.replaceChildren(spotPhotoElement(photo, { size: "hero", fallback, badgeText: widePhotoBadge(entry), onFallback }));
    head?.querySelector("#seichi-spot-photo-credit")?.replaceWith(spotPhotoCreditElement(photo, { id: "seichi-spot-photo-credit" }));
    row.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.era === photo.era)));
  };
  photos.forEach((photo) => put(row, h("button", { class: "seichi-chip", type: "button", dataset: { era: photo.era }, "aria-pressed": String(photo === primary), text: photo.era === "then" ? "当時の姿" : "今の姿", title: photoEraBadge(photo), onclick: () => { ui.callbacks.playClickSound?.(); show(photo); } })));
  return row;
}

function actionButton({ id, icon, label, onClick, disabled = false, extraClass = "" }) {
  return h("button", { class: `seichi-action${extraClass ? ` ${extraClass}` : ""}`, type: "button", id, disabled, "aria-disabled": disabled ? "true" : null, onclick: disabled ? null : onClick }, iconSvg(icon, "seichi-action-icon"), actionLabel(label));
}

// 「・」の後ろで分ける（「写真を撮る・保存」→「写真を撮る・」「保存」）。古い iPhone の Safari は後読みの正規表現を読めないので使わない
function splitAfterDot(text) {
  return String(text)
    .split("・")
    .map((part, index, list) => (index < list.length - 1 ? `${part}・` : part))
    .filter((part) => part !== "");
}

// 【v442】ボタンの字を語の途中で折らない（iPhone 13 で「写真／を撮／る・／保存」と4行に折れていた → 「写真を撮る・／保存」）
function actionLabel(label) {
  const parts = splitAfterDot(label);
  if (parts.length < 2) return h("span", { class: "seichi-action-label", text: label });
  const element = h("span", { class: "seichi-action-label is-phrased" });
  parts.forEach((part, index) => {
    if (index > 0) element.append(document.createElement("wbr"));
    element.append(h("span", { class: "seichi-nobreak", text: part }));
  });
  return element;
}

// 【v441 ファン調査の聖地】情報源の種類（公式／施設／ファンの調査…）と最後に確かめた日を、詳細の上の方に短く1行で。
// 公式の聖地もファンの調査の聖地も同じ一覧に出すので、どちらの根拠かをすぐ見分けられるように（全文は下の「根拠・確認の範囲・注意」）。
// 情報源の種類はデータの sources[].kind（無ければ type）を読む。種類の値は seichi-sns の SEICHI_SOURCE_KINDS（seichiSchema.js）に合わせ、
// ファン調査の台帳の書き方（fan_x・news）も読めるようにする。欄が無い・知らない値のときは、確認状態だけから書く（崩れない）
// 1行に出すのは大まかな4つのまとまりだけ（細かい種類は下の情報源の一覧に1件ずつ付ける）
export const SEICHI_SOURCE_GROUPS = [
  { label: "公式", kinds: ["official", "member", "organizer", "company", "tv"] },
  { label: "施設・自治体", kinds: ["facility", "municipality", "tourism"] },
  { label: "報道・雑誌", kinds: ["press", "magazine", "media", "news"] },
  { label: "ファンの調査", kinds: ["fan", "matome"] },
];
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
  media: "報道・雑誌",
  news: "報道",
  fan: "ファンの調査",
  "fan-x": "ファンの X",
  "fan-instagram": "ファンの Instagram",
  "fan-youtube": "ファンの YouTube",
  "fan-tiktok": "ファンの TikTok",
  "fan-blog": "ファンのブログ",
  "fan-note": "ファンの note",
  "fan-site": "ファンのサイト",
  matome: "まとめ記事",
};
// fan_x（台帳の書き方）→ fan-x。文字でない値は null
export function sourceKindOf(source) {
  const raw = source?.kind ?? source?.type;
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim().replace(/_/g, "-") : null;
}
function sourceGroupLabel(kind) {
  if (!kind) return null;
  if (kind.startsWith("fan-")) return "ファンの調査";
  return SEICHI_SOURCE_GROUPS.find((group) => group.kinds.includes(kind))?.label ?? null;
}
export function spotBasisText(spot) {
  const found = new Set((Array.isArray(spot?.sources) ? spot.sources : []).map((source) => sourceGroupLabel(sourceKindOf(source))).filter(Boolean));
  const labels = SEICHI_SOURCE_GROUPS.map((group) => group.label).filter((label) => found.has(label));
  if (spot?.status === "fan-probable") {
    if (!labels.includes("ファンの調査")) labels.push("ファンの調査");
    return `${labels.join("・")}（公式の確認はありません）`;
  }
  return labels.join("・");
}
// 下の「根拠・確認の範囲・注意」を開いて、情報源の一覧まで動かす
function openSpotSources() {
  const info = document.getElementById("seichi-spot-info");
  if (!info) return;
  info.open = true;
  const target = document.getElementById("seichi-spot-sources") ?? info;
  target.scrollIntoView({ block: "start", behavior: "smooth" });
}
function spotBasisLine(spot) {
  const text = spotBasisText(spot);
  const date = spot.lastChecked ? formatDate(spot.lastChecked) : "";
  const cautionCount = Array.isArray(spot.cautions) ? spot.cautions.length : 0;
  const hasSources = Array.isArray(spot.sources) && spot.sources.length > 0;
  if (!text && !date && !hasSources) return null;
  return h(
    "p",
    { class: "seichi-spot-basis", id: "seichi-spot-basis" },
    text ? h("span", {}, h("b", { text: "根拠：" }), text) : null,
    date ? h("span", { class: "seichi-spot-basis-date", text: `最終確認 ${date}` }) : null,
    hasSources
      ? h("button", {
          class: "seichi-spot-basis-link",
          id: "seichi-spot-basis-link",
          type: "button",
          text: cautionCount > 0 ? `情報源と注意（${cautionCount}件）を見る` : "情報源を見る",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            openSpotSources();
          },
        })
      : null,
  );
}

// 【v442】詳細の上の「ひと目で分かる」3行（本人の依頼 6章「聖地の情報をもっと分かりやすく」）：
//   作品：何の作品・企画の場所か（代表の1つ＋ほか N件。全部はすぐ下の「この場所で何があったか」）
//   メンバー：だれのゆかりか（3人まで＋ほか N人。指定が無ければグループ全体）
//   写真：上の写真が何の写真か（施設の外観・場面の場所に近い写真・島や地域の写真・公式の動画のサムネイル・写真なし）
// 確認済みか推定かは、すぐ上の札と下の「根拠」の行（今までどおり）。データの文字は textContent で入れる
const SPOT_PHOTO_SUBJECT_TEXT = { exterior: "外観", interior: "中の様子", landmark: "目印", station: "最寄りの駅", area: "あたりの様子" };
const SUMMARY_KIND_SUFFIX = { mv: "の撮影地", drama: "の撮影地", ad: "の撮影地", photobook: "の撮影地", live: "の会場", event: "の会場", exhibition: "の会場", collab: "のコラボ", tv: "のロケ地", youtube: "のロケ地", "bonus-video": "のロケ地", radio: "", sns: "（投稿）", magazine: "（雑誌）" };
export function spotSummaryWorkText(appearances) {
  const list = Array.isArray(appearances) ? appearances : [];
  if (list.length === 0) return "";
  const first = list.find((item) => item.kind === "mv" && item.evidenceKind !== "credit-only" && item.evidenceKind !== "interview") ?? list[0];
  const kind = SEICHI_KIND_LABELS[first.kind] ?? "";
  const uncertain = first.evidenceKind === "credit-only" ? "（撮影協力の欄に名前）" : first.evidenceKind === "interview" ? "（取材記事）" : "";
  const suffix = uncertain || (SUMMARY_KIND_SUFFIX[first.kind] ?? "");
  const year = /^\d{4}/.test(String(first.date ?? "")) ? `（${String(first.date).slice(0, 4)}年）` : "";
  const others = new Set(list.map((item) => `${item.kind}|${item.title}`)).size - 1;
  // 題名にもう「」や種類（MV など）が入っているとき（「＝LOVE「青春"サブリミナル"」MV」）は、かっこ・種類を重ねない
  // 長い題名は30字で「…」（全部はすぐ下の「この場所で何があったか」）
  const fullTitle = String(first.title ?? "");
  const title = [...fullTitle].length > 30 ? `${[...fullTitle].slice(0, 29).join("")}…` : fullTitle;
  // 【v463 seichi11 提案 E】題名に種類の言葉（「コラボカフェ」の「コラボ」など）があれば、前に種類を重ねない
  const named = /[「『]/.test(title) ? `${kind && !title.includes(kind) ? `${kind} ` : ""}${title}` : kind && title.includes(kind) ? `「${title}」` : `${kind}「${title}」`;
  // 後ろの言葉が種類の言葉と同じ（「のコラボ」）で、前にもう「コラボ」が入っていれば付けない（前は「コラボ「東京ドーム公演 開催記念」のコラボ」と2回出た）。
  //   「の会場」「の撮影地」などは題名に同じ字があっても付ける（「（特設会場）」の会場 は意味が変わるので外さない）
  const suffixWord = suffix.replace(/^の/, "");
  const finalSuffix = !uncertain && suffixWord && suffixWord === kind && named.includes(suffixWord) ? "" : suffix;
  return `${named}${finalSuffix}${year}${others > 0 ? ` ほか${others}件` : ""}`;
}
export function spotSummaryMemberText(memberIds, membersById) {
  const members = [...(memberIds ?? [])].map((id) => membersById?.get(id)).filter(Boolean);
  if (members.length === 0) return "グループ全体（メンバーの指定なし）";
  const names = members.slice(0, 3).map((member) => `${member.name}${member.status === "graduated" ? "（卒業）" : ""}`);
  return `${names.join("・")}${members.length > 3 ? ` ほか${members.length - 3}人` : ""}`;
}
export function spotSummaryPhotoText({ photo = null, wideArea = false, placeLevelLabel = "場所", video = false } = {}) {
  if (photo) {
    if (wideArea) return `${placeLevelLabel}そのものの写真（撮影の場面ではありません）`;
    const scene = spotPhotoSceneBadge(photo);
    if (scene) return `${scene}（＝LOVE と同じ時の写真ではありません）`;
    const building = spotPhotoCoverageBadge(photo);
    if (building) return `${building}の写真（場面・お店の場所そのものではありません）`;
    return `この場所の${SPOT_PHOTO_SUBJECT_TEXT[photo.subject] ?? "様子"}の写真（＝LOVE の場面の写真ではありません）`;
  }
  if (video) return "場所の写真はまだありません（上は関連動画＝公式の動画のサムネイル）";
  return "場所の写真はまだありません";
}
// 詳細の上の絵が読めなかったときの「写真」の行（replaceHero）
const SPOT_SUMMARY_FAILED_TEXTS = {
  unavailable: "場所の写真を読み込めませんでした（電波の状態など）",
  "video-unavailable": "場所の写真はまだありません（関連動画の画像も読み込めませんでした）",
};
// 【v451 report・本人の指示 §9】「この情報が違うかも」に出す項目（場所のデータの公開の項目だけ）。
// 入れない：現在地・座標・巡礼の記録（行った日・メモ）・自分の写真
export function spotReportFields(entry, membersById = ui.index?.membersById) {
  const spot = entry?.spot;
  if (!spot) return [];
  const sourceLabels = (Array.isArray(spot.sources) ? spot.sources : []).map((source) => source?.label).filter(Boolean).slice(0, 3).join("／");
  return [
    { key: "name", label: "場所の名前", value: spot.name },
    { key: "place", label: "場所", value: placeText(spot) },
    { key: "category", label: "種類", value: SEICHI_CATEGORY_LABELS[spot.category] },
    { key: "status", label: "確認の状態", value: spot.evidence ? `${SEICHI_STATUS_LABELS[spot.status] ?? ""}（${spot.evidence}）` : SEICHI_STATUS_LABELS[spot.status] },
    { key: "visit", label: "訪問", value: seichiVisitLabel(spot) },
    { key: "work", label: "作品", value: spotSummaryWorkText(entry.appearances) },
    { key: "member", label: "メンバー", value: spotSummaryMemberText(entry.memberIds, membersById) },
    { key: "sources", label: "情報源", value: sourceLabels },
    { key: "lastChecked", label: "最終確認日", value: spot.lastChecked ? formatDate(spot.lastChecked) : "" },
  ].filter((item) => item.value);
}

function spotSummary(entry, { placePhoto, hasVideo }) {
  const rows = [
    ["作品", spotSummaryWorkText(entry.appearances), "work"],
    ["メンバー", spotSummaryMemberText(entry.memberIds, ui.index.membersById), "member"],
    // 場面に近い写真・施設全体の写真・広い範囲の写真は、写真のすぐ下の説明にもう書いてあるので、ここには出さない（同じことを2回書かない）
    placePhoto && (placePhoto.sceneMatch || placePhoto.coverage === "building" || entry.wideArea) ? ["", "", "photo"] : ["写真", spotSummaryPhotoText({ photo: placePhoto, wideArea: entry.wideArea, placeLevelLabel: SEICHI_PLACE_LEVEL_LABELS[entry.spot.placeLevel] ?? "場所", video: hasVideo }), "photo"],
  ].filter(([, text]) => text);
  return h(
    "dl",
    { class: "seichi-spot-summary", id: "seichi-spot-summary" },
    rows.map(([label, text, key]) => h("div", { class: "seichi-spot-summary-row", dataset: { summary: key } }, h("dt", { text: label }), h("dd", { text }))),
  );
}

export function renderSpotDetail(spotId) {
  const container = ui.elements.spotContainer;
  const entry = ui.index.byId.get(spotId);
  container.replaceChildren();
  ui.spotId = spotId;
  if (!entry) {
    // 【v463 seichi11】一覧から外した場所（共有のリンク・写真の画面から来たとき）：名前と説明・自分の記録の数だけ（地図・行き方・根拠は出さない）
    const held = ui.index.heldById?.get(spotId);
    if (held) {
      const visits = ui.store.visitsOf(spotId);
      put(
        container,
        h("h2", { class: "seichi-spot-title", id: "seichi-spot-title", tabindex: "-1", text: held.name }),
        h("div", { class: "seichi-banner seichi-banner--warn", role: "note", id: "seichi-spot-held" }, h("b", { text: "今は聖地の一覧に出していない場所です" }), h("p", { text: held.note })),
        visits.length || ui.store.isWished(spotId) ? h("p", { class: "seichi-note", text: [visits.length ? `あなたの行った記録：${visits.length}回（最後は ${formatDate(visits[0]?.date)}）` : "", ui.store.isWished(spotId) ? "行きたい場所に入っています（マイ巡礼の「一覧から外した場所の記録」から外せます）" : ""].filter(Boolean).join("。") }) : null,
      );
      return;
    }
    put(container, h("p", { class: "seichi-empty", text: "この場所は見つかりませんでした。" }));
    return;
  }
  const spot = entry.spot;
  const photo = getSeichiPhotoFeature();
  const videos = spotVideosOf(entry);
  const canGo = Boolean(buildGoogleMapsSearchUrl(spot));
  // 【v437 仕上げ】訪問をおすすめしない場所：行きたい・写真を撮る・比べる・再現する を出さない（行った記録・作品の情報・動画はそのまま）
  const noVisit = isNoVisitSpot(spot);

  // ① 名前と絵
  const shareSlot = h("div", { class: "seichi-share-slot" });
  // 【v437】① この場所の写真があれば、それを大きく（出典はすぐ下に）。無ければ ② 動画のサムネイル ③ 種類の絵（CONTRACTS B）
  const placePhoto = spotPhotoOf(spot.spotId);
  // 【v438 E4】当時の姿と今の姿の2枚があれば、写真の下に［当時の姿］［今の姿］（最初は ＝LOVE の場面に近い方）
  const altPhoto = spotPhotoAltOf(spot.spotId);
  // 【v473 planner】動画のサムネイルを出すのは、YouTube に同意していて画像を読めるときだけ。
  //   前は同意の前でも動画の形（横いっぱいの種類の色の絵）と「公式の動画のサムネイルです」の説明が出ていた（絵と説明が合っていなかった）
  const heroVideo = !placePhoto && canLoadYoutubeMedia() ? videos[0] ?? null : null;
  // 写真・動画のサムネイルが読めなかったとき：v442 の帯の形に差し替え、その写真・動画の説明（出典・時期の切り替え・説明の文）を外す
  const replaceHero = (reason) => {
    heroVisual.replaceWith(noPhotoHero(spot, { reason }));
    ["seichi-spot-photo-credit", "seichi-spot-photo-wide-note", "seichi-era-switch", "seichi-spot-hero-caption"].forEach((id) => document.getElementById(id)?.remove());
    const summaryPhoto = document.querySelector('#seichi-spot-summary [data-summary="photo"] dd');
    if (summaryPhoto) summaryPhoto.textContent = SPOT_SUMMARY_FAILED_TEXTS[reason] ?? spotSummaryPhotoText({});
  };
  const heroVisual = placePhoto
    ? h(
        "span",
        { class: "seichi-spot-hero-visual is-photo" },
        spotPhotoElement(placePhoto, { size: "hero", fallback: artOfCategory(spot.category), badgeText: widePhotoBadge(entry), onFallback: () => replaceHero("unavailable") }),
      )
    : heroVideo
    ? h(
        "a",
        { class: "seichi-spot-hero-visual is-video", href: heroVideo.url, target: "_blank", rel: "noopener noreferrer", "aria-label": `この場所が出てくる動画「${heroVideo.appearance.title}」を YouTube で見る` },
        videoThumbElement(heroVideo.videoId, {
          fallback: artOfCategory(spot.category),
          size: "hero",
          // 【v474 seichi 本人の依頼 §6】札は一覧のカードと同じ「関連動画」（前は「YouTube」。押すと YouTube で開くことは下の説明と読み上げの名前にある）
          badge: RELATED_VIDEO_BADGE,
          // 電波が無いなどでサムネイルが読めないときは「関連動画の画像を読み込めませんでした」の帯にする（「動画のサムネイルです」の説明も外す）。
          //   【v474】前は「写真はまだありません」の帯で、読めなかったことが分からなかった
          onFallback: () => replaceHero("video-unavailable"),
        }),
      )
    : noPhotoHero(spot);
  const header = h(
    "header",
    { class: "seichi-spot-head" },
    heroVisual,
    placePhoto && altPhoto ? eraSwitch(placePhoto, altPhoto, artOfCategory(spot.category), entry, () => replaceHero("unavailable")) : null,
    placePhoto ? spotPhotoCreditElement(placePhoto, { id: "seichi-spot-photo-credit" }) : null,
    // 【v437 海外】広い範囲の場所の写真は、その島・地域そのものの写真で、撮影の場面ではないことを書く
    placePhoto && entry.wideArea
      ? h("p", { class: "seichi-spot-photo-wide-note", id: "seichi-spot-photo-wide-note", text: `${SEICHI_PLACE_LEVEL_LABELS[spot.placeLevel] ?? "場所"}そのものの写真です。撮影の場面の写真ではありません（${SEICHI_PLACE_LEVEL_LABELS[spot.placeLevel] ?? "場所"}の中のどこで撮影したかは分かっていません）。` })
      : null,
    heroVideo ? h("p", { class: "seichi-spot-hero-caption", id: "seichi-spot-hero-caption", text: "関連動画：この場所が出てくる公式の動画のサムネイルです（この場所の写真ではありません）。押すと YouTube で開きます。" }) : null,
    h(
      "div",
      { class: "seichi-spot-title-row" },
      h("h2", { class: "seichi-spot-title", id: "seichi-spot-title", tabindex: "-1", text: spot.name }),
      h(
        "button",
        {
          class: "seichi-icon-button seichi-spot-share",
          type: "button",
          id: "seichi-spot-share",
          "aria-label": "この場所を共有する",
          title: "共有",
          onclick: () =>
            showShareConfirm(shareSlot, {
              title: "＝LOVE 聖地巡礼",
              text: buildSpotShareText(spot),
              url: buildSeichiShareUrl(appBaseUrl(), "spot", [spot.spotId]),
              contents: ["場所の名前・都道府県", "アプリのリンク（場所の id だけ）"],
              excluded: ["巡礼の記録", "メモ", "写真", "現在地"],
            }),
        },
        iconSvg("share"),
      ),
    ),
    h(
      "p",
      { class: "seichi-spot-place" },
      h("span", { text: placeText(spot) }),
      badge(SEICHI_CATEGORY_LABELS[spot.category], "category"),
      statusBadge(spot.status),
      // 【2026-12-03 公開前の直し】確認済みが「何を」確かめたものか（ライブの会場／撮影した施設／訪れた場所 など）
      spot.status === "confirmed" && SEICHI_CONFIRM_SCOPE_LABELS[spot.confirmScope] ? badge(SEICHI_CONFIRM_SCOPE_LABELS[spot.confirmScope], "scope") : null,
    ),
    // 【v442】何の作品・どのメンバー・何の写真か（初見でも分かるように。3行）
    spotSummary(entry, { placePhoto, hasVideo: Boolean(heroVideo) }),
    // 【v463 seichi11】何の場所か（訪れた場所・撮影地・ライブ・イベントの会場・これからの予定・コラボ・展示の会場）。2つ以上なら全部
    placeRolesBlock(entry),
    // 【v437 海外】海外の場所：現地の正式名称（日本語の名前の下）。島・都市・国までしか分からない場所は「広い範囲の情報」と書く
    overseasPlaceBlock(entry),
    // 【UX v2】確かめた範囲（撮影した施設など）は上の札、訪問できる範囲はこの1行（撮影の場面と訪問できる範囲を分ける。詳しくは下の「根拠・確認の範囲・注意」）
    h("p", { class: "seichi-spot-scope", id: "seichi-spot-scope" }, h("span", {}, h("b", { text: "訪問：" }), seichiVisitLabel(spot))),
    spotBasisLine(spot),
  );

  // ② すぐ押せる操作
  const actions = h(
    "div",
    // 浮く［戻る］を操作の列に重ねない（押したいボタンを隠さない）
    { class: `seichi-spot-actions${noVisit ? " is-no-visit" : ""}`, id: "seichi-spot-actions", role: "group", "aria-label": "この場所でできること", "data-floating-back-avoid": "" },
    // 訪問をおすすめしない場所は［行きたい］を出さない（前に入れていたら、外せるように出す）
    noVisit && !ui.store.isWished(spot.spotId) ? null : actionButton({ id: "seichi-spot-wish", icon: "heart", label: "行きたい", onClick: () => { ui.callbacks.playClickSound?.(); ui.store.setWished(spot.spotId, !ui.store.isWished(spot.spotId)); } }),
    actionButton({
      id: "seichi-spot-visit-toggle",
      icon: "checkCircle",
      label: "行った",
      onClick: () => {
        ui.callbacks.playClickSound?.();
        // 【v437】まだ行った記録が無い場所は、押すだけで「今日行った」と記録する（写真・メモ・日付の入力は要らない。すぐ取り消せる）。
        // 日付・メモを細かく書く・GPS で確かめる・別の日を足す は、すぐ下の欄で（したい人だけ）。
        // 訪問をおすすめしない場所は自動で記録しない（欄を開くだけ。日付を選べば記録はできる）
        const visits = ui.store.visitsOf(spot.spotId);
        if (visits.length === 0 && spot.visit !== "no-visit") {
          const visit = ui.store.addVisit(spot.spotId, { date: todayInJapan(), method: "manual" });
          ui.checkInMessage = visit
            ? { kind: "ok", text: `今日（${formatDate(visit.date)}）行ったことを記録しました。マイ巡礼の「行った場所」に入りました。`, undoVisitId: visit.visitId }
            : { kind: "warn", text: "記録を保存できませんでした（容量がいっぱいなど）。もう一度お試しください。" };
          ui.visitEditId = null;
          ui.visitPanelOpen = true;
        } else {
          ui.visitPanelOpen = !ui.visitPanelOpen;
        }
        renderSpotRecords();
        if (ui.visitPanelOpen) document.getElementById("seichi-visit-panel")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      },
    }),
    noVisit
      ? null
      : actionButton({
          id: "seichi-spot-save-photo",
          icon: "camera",
          label: "写真を撮る・保存",
          disabled: !hasSeichiPhotoFeature("openSave"),
          onClick: () => photo?.openSave?.({ spotId: spot.spotId, spotName: spot.name }),
        }),
    actionButton({
      id: "seichi-spot-directions",
      icon: "route",
      label: canGo ? "行き方" : "行き方なし",
      disabled: !canGo,
      onClick: () => {
        ui.callbacks.playClickSound?.();
        document.getElementById("seichi-spot-map-section")?.scrollIntoView({ block: "start", behavior: "smooth" });
      },
    }),
  );
  // 「比べる」の入口（保存とは別の操作）。【v437 仕上げ】詳細の中ではここだけ（下に同じボタンを2回置かない）。
  // 訪問をおすすめしない場所では出さない
  const compareReady = hasSeichiPhotoFeature("openCompare");
  const compareQuick = noVisit ? null : h(
    "button",
    { class: "seichi-compare-quick", type: "button", id: "seichi-spot-compare-quick", disabled: !compareReady, onclick: compareReady ? () => photo.openCompare({ spotId: spot.spotId, spotName: spot.name }) : null },
    iconSvg("compare", "seichi-button-icon"),
    compareReady ? "参考の写真と並べて比べる" : "参考の写真と比べる（準備中）",
    iconSvg("chevron", "seichi-chevron-icon"),
  );
  // ✓ 行った：押すと、すぐ下に記録の欄（GPS で確かめる・日付を選んで記録）が開く
  const visitPanel = h("div", { class: "seichi-visit-panel", id: "seichi-visit-panel", hidden: true });

  const banners = [];
  if (spot.status === "fan-probable") {
    banners.push(
      h(
        "div",
        { class: "seichi-banner seichi-banner--probable", role: "note" },
        h("b", { text: "ファンの調査による推定・公式の確認はありません" }),
        // 【v463 seichi11】根拠・不確かな理由・場所の精度（推定の 180 か所すべてに同じ形。不確かな理由が書かれていない場所は情報源の種類から短い文）
        ...estimateLines(spot),
        h("p", { text: "違っている場合があります。現地では施設の決まりに従い、無理に探さないでください。" }),
      ),
    );
  }
  // 【v438 E3】今の状態（閉館・今の名前・建て替え済み・今は同じ構図で撮れない）。最新の公式情報の出典つき。無ければ今までの closed
  const facility = facilityStateInfo(spot);
  if (facility) {
    banners.push(
      h(
        "div",
        { class: "seichi-banner seichi-banner--closed", role: "note", id: "seichi-spot-facility" },
        h("b", { text: facility.title }),
        facility.lines.map((line) => h("p", { text: line })),
        facility.sources.length ? h("p", { class: "seichi-note" }, "確かめた情報：", facility.sources.map((source) => externalLink(source.url, source.label))) : null,
      ),
    );
  } else if (spot.closed) banners.push(h("div", { class: "seichi-banner seichi-banner--closed", role: "note" }, h("b", { text: SEICHI_CLOSED_LABELS[spot.closed] }), h("p", { text: "今は当時の様子を見られないことがあります。" })));
  if (spot.visit !== "ok") banners.push(h("div", { class: "seichi-banner seichi-banner--warn", role: "note" }, h("b", { text: SEICHI_VISIT_LABELS[spot.visit] }), spot.visit === "no-visit" ? h("p", { text: "一般の人が自由に入れるとは限らない場所です。作品との関係だけを載せていて、地図のピン・行き方・GPS の記録は出していません。訪問・撮影はしないでください。" }) : h("p", { text: "敷地や店内には入らず、周りの人の迷惑にならないようにしてください。" })));
  // 【v445 seichi】予約制の場所：一般に入れる場所と誤解されないように、訪問できない場所と同じ注意の帯で出す
  else if (spot.visitCondition === "reservation") banners.push(h("div", { class: "seichi-banner seichi-banner--warn", role: "note", id: "seichi-spot-reservation" }, h("b", { text: seichiVisitLabel(spot) }), h("p", { text: "予約・営業日は施設の公式の案内で確かめてください。予約なしで敷地・店内に入らないでください。" })));

  // ③ この場所が出てくる動画・メンバー
  const { memberChips, songChips, groupChips } = relatedChips(entry);
  const related = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-related-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-related-title", text: "関係する作品・メンバー" }),
    videos.length > 0
      ? h(
          "div",
          { class: "seichi-video-strip-wrap" },
          h("p", { class: "seichi-subhead", text: `この場所が出てくる動画（${videos.length}）` }),
          h("div", { class: "seichi-video-strip" }, videos.map(videoCard)),
          h("p", { class: "seichi-note seichi-video-note", text: "サムネイルは YouTube の公式の動画の画像です。この場所が写っているとは限りません（場所が映る時刻は、確かめたものだけ「付近から」と出します）。" }),
        )
      : null,
    h("div", { class: "seichi-chip-row" }, groupChips, memberChips, songChips),
  );

  // ④ この場所で何があったか（⑤ 公式の動画・投稿へのリンクも、それぞれの中に）
  const scenes = h(
    "section",
    { class: "seichi-spot-section", "aria-labelledby": "seichi-spot-scenes-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-scenes-title", text: `この場所で何があったか（${entry.appearances.length}）` }),
    entry.appearances.length === 0 ? h("p", { class: "seichi-empty", text: "確かめられた登場はまだありません。" }) : entry.appearances.map(appearanceCard),
  );

  // ⑥ 地図と行き方
  const searchUrl = buildGoogleMapsSearchUrl(spot);
  const mapSection = h(
    "section",
    { class: "seichi-spot-section", id: "seichi-spot-map-section", "aria-labelledby": "seichi-spot-map-title" },
    h("h3", { class: "seichi-section-title", id: "seichi-spot-map-title", text: "地図と行き方" }),
    spot.address && spot.visit !== "no-visit" ? h("p", { class: "seichi-spot-address", text: spot.address }) : null,
    h("p", { class: "seichi-spot-precision", text: entry.wideArea ? `位置：${placeLevelText(spot)}` : `位置：${SEICHI_PRECISION_LABELS[spot.precision]}${spot.precision === "facility" ? "（撮影位置・入口とは限りません）" : ""}` }),
    searchUrl
      ? h(
          "div",
          { class: "seichi-gmaps" },
          h("p", { class: "seichi-gmaps-label", text: "ここへ行く（Google マップで経路を調べる）" }),
          h("div", { class: "seichi-gmaps-modes" }, TRAVEL_MODES.map((mode) => externalLink(buildGoogleMapsDirectionsUrl(spot, mode.id), mode.label, "seichi-mode-link"))),
          externalLink(searchUrl, "Google マップで場所を見る", "seichi-button seichi-button--link seichi-button--small"),
          h("p", { class: "seichi-note", text: "経路・移動時間は Google マップで確かめてください（アプリでは出しません）。現在地はアプリから渡しません。" }),
        )
      : h("p", { class: "seichi-note", text: spot.visit === "no-visit" ? "訪問をおすすめしない場所のため、行き方は出していません。" : entry.wideArea ? "広い範囲しか分からないため、地図のピン・行き方は出していません（中心に点を作りません）。" : "位置の詳細が分からないため、地図・行き方は出していません。" }),
    entry.located
      ? h(
          "button",
          {
            class: "seichi-button seichi-button--ghost seichi-button--small",
            type: "button",
            onclick: () => {
              ui.callbacks.playClickSound?.();
              ui.tab = "map";
              ui.pendingFocusSpotId = spot.spotId;
              ui.mapSelectedId = spot.spotId;
              ui.mapCluster = null;
              // 【v470 係G1】新しい条件（依頼の E）：詳細から戻ったときの地図の位置・詳細の通り道より、この場所を優先
              ui.pendingMapRestore = null;
              ui.spotStack = [];
              if (!currentResults().some((item) => item.id === spot.spotId)) resetFilters({ render: false });
              ui.callbacks.navigate("seichi");
              scrollToTopNow();
              renderMain();
            },
          },
          iconSvg("map", "seichi-button-icon"),
          "アプリの地図で見る",
        )
      : null,
  );

  // ⑦ 参考写真と比べる：【v437 仕上げ】上の［参考の写真と並べて比べる］と同じだったので、下の欄はやめた（入口は上の1つ）

  // ⑧ 自分の記録（行った日・写真）
  const records = h("section", { class: "seichi-spot-section", id: "seichi-spot-records", "aria-labelledby": "seichi-spot-records-title" });

  // ⑨ 根拠・確認の範囲・注意（折りたたみ）
  const info = h(
    "details",
    { class: "seichi-spot-section seichi-spot-info", id: "seichi-spot-info" },
    h("summary", { class: "seichi-section-title", id: "seichi-spot-info-title", text: "根拠・確認の範囲・注意" }),
    h("p", {}, h("b", { text: "確認状態：" }), `${SEICHI_STATUS_LABELS[spot.status]}（${spot.evidence}）`),
    // 【v463 seichi11】推定の場所は、不確かな理由と場所の精度もここに（根拠は上の行）
    ...estimateLines(spot, { lead: false }),
    ...confirmScopeLines(spot),
    h("p", {}, h("b", { text: "訪問：" }), seichiVisitLabel(spot)),
    Array.isArray(spot.cautions) && spot.cautions.length > 0 ? h("ul", { class: "seichi-cautions" }, spot.cautions.map((text) => h("li", { text }))) : null,
    h(
      "ul",
      { class: "seichi-cautions seichi-cautions--common" },
      h("li", { text: "営業中のお店では、撮影のための長い滞在や、お店の人・ほかのお客さんが写る撮影をしないでください。" }),
      h("li", { text: "私有地・立入禁止の場所には入らず、近くに住む人の迷惑にならないようにしてください。" }),
    ),
    h("p", { class: "seichi-sources-title", id: "seichi-spot-sources", text: "情報源" }),
    h("ul", { class: "seichi-sources" }, (Array.isArray(spot.sources) ? spot.sources : []).map((source) => h("li", {}, SEICHI_SOURCE_KIND_LABELS[sourceKindOf(source)] ? h("span", { class: "seichi-source-kind", text: SEICHI_SOURCE_KIND_LABELS[sourceKindOf(source)] }) : null, externalLink(source.url, source.label)))),
    spot.lastChecked ? h("p", { class: "seichi-note", text: `最終確認日：${formatDate(spot.lastChecked)}` }) : null,
  );
  // 【v451 report】根拠の欄のいちばん下に小さく「この情報が違うかも」（場所の公開の情報だけ。現在地・記録・写真は入らない）
  info.appendChild(createInfoReportEntry({ screenName: "聖地巡礼（場所のページ）", subjectLabel: `場所「${spot.name}」`, subjectId: spot.spotId, getFields: () => spotReportFields(entry) }));

  put(container, header, actions, compareQuick, visitPanel, shareSlot, ...banners, related, scenes, mapSection, records, info);
  renderSpotRecords();
  refreshSpotPhotoCount(spot.spotId);
}

// 詳細の「この場所の自分の写真：N枚」（0枚なら「まだありません」）
function refreshSpotPhotoCount(spotId) {
  const photo = getSeichiPhotoFeature();
  if (typeof photo?.countPhotos !== "function") return;
  Promise.resolve(photo.countPhotos(spotId))
    .then((count) => {
      const element = ui.elements?.spotContainer?.querySelector("#seichi-spot-photo-count");
      if (!element || ui.spotId !== spotId) return;
      element.hidden = !(Number.isInteger(count) && count > 0);
      element.textContent = element.hidden ? "" : `この場所の自分の写真：${count}枚`;
    })
    .catch(() => {});
}

// ［✓ 行った］の欄（GPS で確かめる・日付を選んで記録する）。位置は保存しない
function buildVisitPanel(entry) {
  const spot = entry.spot;
  const gpsAvailable = entry.located && spot.visit !== "no-visit";
  const message = ui.checkInMessage;
  const date = h("input", { type: "date", id: "seichi-visit-date", class: "seichi-input seichi-input--date", value: todayInJapan(), max: todayInJapan() });
  const memo = h("textarea", { id: "seichi-visit-memo", class: "seichi-textarea", rows: "2", maxlength: String(MEMO_MAX_LENGTH), placeholder: "メモ（この端末だけ。共有には入りません）" });
  // 【v437】押すだけで記録した直後：取り消す・日付とメモを変える（その記録を直す）
  const justAdded = message?.undoVisitId ? ui.store.visitsOf(spot.spotId).find((visit) => visit.visitId === message.undoVisitId) ?? null : null;
  const quickParts = justAdded
    ? [
        h(
          "div",
          { class: "seichi-inline-actions seichi-visit-quick-actions", id: "seichi-visit-just-added" },
          h("button", {
            class: "seichi-text-button",
            type: "button",
            id: "seichi-visit-undo",
            text: "取り消す",
            onclick: () => {
              ui.callbacks.playClickSound?.();
              ui.store.removeVisit(justAdded.visitId);
              ui.checkInMessage = { kind: "ok", text: "記録を取り消しました。" };
              ui.visitEditId = null;
              renderSpotRecords();
            },
          }),
          h("button", { class: "seichi-text-button", type: "button", id: "seichi-visit-edit-new", "aria-expanded": String(ui.visitEditId === justAdded.visitId), text: "日付・メモを変える", onclick: () => { ui.visitEditId = ui.visitEditId === justAdded.visitId ? null : justAdded.visitId; renderSpotRecords(); } }),
        ),
        ui.visitEditId === justAdded.visitId ? visitEditForm(justAdded) : null,
      ]
    : [];
  const ways = h(
    "details",
    { class: "seichi-visit-more", id: "seichi-visit-more" },
    h("summary", { text: justAdded ? "別の日も記録する・GPS で確かめる" : "行った日を記録する（日付・メモ・GPS）" }),
  );
  put(ways, visitWaysParts(entry, date, memo, gpsAvailable));
  if (!justAdded) ways.open = true;
  return [
    message ? h("p", { class: `seichi-inline-message${message.kind === "ok" ? " is-ok" : " is-warn"}`, role: "status", id: "seichi-checkin-message", text: message.text }) : null,
    ...quickParts,
    ways,
  ];
}

// 押すだけで記録した行った記録の、日付とメモを直す欄
function visitEditForm(visit) {
  const date = h("input", { type: "date", id: "seichi-visit-edit-date", class: "seichi-input seichi-input--date", value: visit.date, max: todayInJapan(), "aria-label": "行った日" });
  const memo = h("textarea", { id: "seichi-visit-edit-memo", class: "seichi-textarea", rows: "2", maxlength: String(MEMO_MAX_LENGTH), placeholder: "メモ（なくてもよい。この端末だけ）", "aria-label": "メモ" });
  memo.value = visit.memo ?? "";
  return h(
    "div",
    { class: "seichi-manual seichi-visit-edit", id: "seichi-visit-edit" },
    h("label", { class: "seichi-field", for: date.id }, h("span", { class: "seichi-field-label", text: "行った日" }), date),
    h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "メモ（なくてもよい）" }), memo),
    h("button", {
      class: "seichi-button seichi-button--small",
      type: "button",
      id: "seichi-visit-edit-save",
      text: "保存",
      onclick: () => {
        ui.callbacks.playClickSound?.();
        ui.store.updateVisit(visit.visitId, { date: date.value || visit.date, memo: memo.value });
        ui.checkInMessage = { kind: "ok", text: `${formatDate(date.value || visit.date)}に行った記録に直しました。` };
        ui.visitEditId = null;
        renderSpotRecords();
      },
    }),
  );
}

// 別の日・メモつき・GPS の記録の欄（buildVisitPanel の「行った日を記録する」の中身）
function visitWaysParts(entry, date, memo, gpsAvailable) {
  const spot = entry.spot;
  return [
    h(
      "div",
      { class: "seichi-manual" },
      h("div", { class: "seichi-visit-row" }, h("label", { class: "seichi-field", for: date.id }, h("span", { class: "seichi-field-label", text: "行った日" }), date)),
      h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "メモ（なくてもよい）" }), memo),
      h(
        "button",
        {
          class: "seichi-button",
          type: "button",
          id: "seichi-visit-add",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            const visit = ui.store.addVisit(spot.spotId, { date: date.value, method: "manual", memo: memo.value });
            ui.checkInMessage = visit ? { kind: "ok", text: `${formatDate(visit.date)}に行ったことを記録しました（マイ巡礼の「行った場所」に入りました）。` } : { kind: "warn", text: "記録を保存できませんでした（容量がいっぱいなど）。もう一度お試しください。" };
            renderSpotRecords();
          },
        },
        iconSvg("check", "seichi-button-icon"),
        "この日に行ったことを記録する",
      ),
    ),
    h(
      "div",
      { class: "seichi-checkin" },
      h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", id: "seichi-checkin-gps", disabled: !gpsAvailable, onclick: () => onGpsCheckIn(spot) }, iconSvg("locate", "seichi-button-icon"), "今ここにいる（GPS で確かめて記録）"),
      h("p", { class: "seichi-note", text: gpsAvailable ? "押したときだけ現在地を1回使い、近くにいるかを確かめます。位置は保存しません。GPS は訪問の証明ではありません。" : "この場所は位置の詳細が分からない（または訪問をおすすめしない）ため、GPS では確かめられません。日付を選んで記録できます。" }),
    ),
  ];
}

// 詳細の「行きたい」「行った」のボタンと、記録の欄（記録が変わるたびに、ここだけ描き直す）
function renderSpotRecords() {
  const entry = ui.index.byId.get(ui.spotId);
  if (!entry) return;
  const spot = entry.spot;
  const visits = ui.store.visitsOf(spot.spotId);
  const wishButton = document.getElementById("seichi-spot-wish");
  if (wishButton) {
    const wished = ui.store.isWished(spot.spotId);
    wishButton.replaceChildren(iconSvg(wished ? "heartFill" : "heart", "seichi-action-icon"), h("span", { class: "seichi-action-label", text: wished ? "行きたい ✓" : "行きたい" }));
    wishButton.setAttribute("aria-pressed", String(wished));
    wishButton.setAttribute("aria-label", wished ? "行きたい場所に入っています（押すと外す）" : "行きたい場所に入れる");
    wishButton.classList.toggle("is-on", wished);
  }
  const visitButton = document.getElementById("seichi-spot-visit-toggle");
  if (visitButton) {
    visitButton.replaceChildren(iconSvg("checkCircle", "seichi-action-icon"), h("span", { class: "seichi-action-label", text: visits.length > 0 ? `行った（${visits.length}回）` : "行った" }));
    visitButton.classList.toggle("is-on", visits.length > 0);
    visitButton.setAttribute("aria-expanded", String(Boolean(ui.visitPanelOpen)));
    visitButton.setAttribute("aria-controls", "seichi-visit-panel");
  }
  const panel = document.getElementById("seichi-visit-panel");
  if (panel) {
    panel.hidden = !ui.visitPanelOpen;
    panel.replaceChildren(...(ui.visitPanelOpen ? buildVisitPanel(entry).filter(Boolean) : []));
  }

  const section = document.getElementById("seichi-spot-records");
  if (!section) return;
  section.replaceChildren();
  const photo = getSeichiPhotoFeature();
  put(
    section,
    h("h3", { class: "seichi-section-title", id: "seichi-spot-records-title", text: "自分の記録（行った日・写真）" }),
    h("p", { class: "seichi-subhead", text: visits.length > 0 ? `行った記録（${visits.length}回）` : "行った記録" }),
  );
  if (visits.length > 0) {
    const list = h("ul", { class: "seichi-visit-list" });
    visits.forEach((visit) => put(list, visitItem(visit)));
    put(section, list);
  } else {
    // 訪問をおすすめしない場所では「行ったら」と促さない
    put(section, h("p", { class: "seichi-my-empty-line", text: isNoVisitSpot(spot) ? "まだありません。" : "まだありません。行ったら、上の［✓ 行った］で記録できます。" }));
  }
  put(
    section,
    h("p", { class: "seichi-subhead", text: "自分の写真" }),
    h("p", { class: "seichi-photo-count", id: "seichi-spot-photo-count", hidden: true }),
    h(
      "div",
      { class: "seichi-inline-actions" },
      // 【v437 仕上げ】［写真を撮る・保存する］は上の操作の列（［写真を撮る・保存］）と同じなので、ここには置かない
      hasSeichiPhotoFeature("openAlbum") ? h("button", { class: "seichi-button seichi-button--small seichi-button--ghost", type: "button", id: "seichi-spot-album", onclick: () => photo.openAlbum({ spotId: spot.spotId }) }, iconSvg("photo", "seichi-button-icon"), "この場所のアルバム") : null,
    ),
    h("p", { class: "seichi-note", text: "写真はこの端末のアプリの中だけに保存します（サーバーには送りません）。" }),
  );
  refreshSpotPhotoCount(spot.spotId);
}

function visitItem(visit) {
  const item = h("li", { class: "seichi-visit", dataset: { visitId: visit.visitId } });
  const render = (mode = "view") => {
    item.replaceChildren();
    if (mode === "edit") {
      const date = h("input", { type: "date", class: "seichi-input seichi-input--date", value: visit.date, max: todayInJapan(), "aria-label": "訪問日" });
      const memo = h("textarea", { class: "seichi-textarea", rows: "2", maxlength: String(MEMO_MAX_LENGTH), "aria-label": "メモ" });
      memo.value = visit.memo;
      put(
        item,
        date,
        memo,
        h(
          "div",
          { class: "seichi-inline-actions" },
          h("button", { class: "seichi-button seichi-button--small", type: "button", text: "保存", onclick: () => ui.store.updateVisit(visit.visitId, { date: date.value, memo: memo.value }) }),
          h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => render() }),
        ),
      );
      return;
    }
    if (mode === "confirm-delete") {
      put(
        item,
        h("p", { class: "seichi-visit-confirm", text: `${formatDate(visit.date)}の記録を削除しますか？（元に戻せません。写真は消えません）` }),
        h(
          "div",
          { class: "seichi-inline-actions" },
          h("button", { class: "seichi-button seichi-button--small seichi-button--danger", type: "button", text: "削除する", onclick: () => ui.store.removeVisit(visit.visitId) }),
          h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => render() }),
        ),
      );
      return;
    }
    put(
      item,
      h("p", { class: "seichi-visit-line" }, h("b", { text: formatDate(visit.date) }), badge(visit.method === "gps" ? "GPS で確認" : "手動", visit.method === "gps" ? "gps" : "muted")),
      visit.memo ? h("p", { class: "seichi-visit-memo", text: visit.memo }) : null,
      h(
        "div",
        { class: "seichi-inline-actions" },
        h("button", { class: "seichi-text-button", type: "button", text: "編集", onclick: () => render("edit") }),
        h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "削除", onclick: () => render("confirm-delete") }),
      ),
    );
  };
  render();
  return item;
}

async function onGpsCheckIn(spot) {
  ui.callbacks.playClickSound?.();
  const button = document.getElementById("seichi-checkin-gps");
  if (button) {
    button.disabled = true;
    button.textContent = "現在地を確かめています…";
  }
  const position = await requestPositionOnce({ highAccuracy: true, timeout: 20000 });
  if (position.error) {
    ui.checkInMessage = { kind: "warn", text: position.error };
    renderSpotRecords();
    return;
  }
  const judge = judgeCheckIn(spot, position);
  // 位置（position）はここで使い終わり、どこにも保存しない
  if (judge.result === "ok") {
    const today = todayInJapan();
    const already = ui.store.visitsOf(spot.spotId).some((visit) => visit.date === today && visit.method === "gps");
    if (already) {
      ui.checkInMessage = { kind: "ok", text: `近くにいることを確かめました（${formatDistance(judge.distance)}）。今日の GPS の記録はすでにあります。` };
    } else {
      const visit = ui.store.addVisit(spot.spotId, { date: today, method: "gps" });
      ui.checkInMessage = visit
        ? { kind: "ok", text: `近くにいることを確かめ、行った場所に記録しました（スポットまで${formatDistance(judge.distance)}・誤差${formatDistance(judge.accuracy)}）。位置は保存していません。` }
        : { kind: "warn", text: "記録を保存できませんでした（容量がいっぱいなど）。" };
    }
  } else if (judge.result === "far") {
    ui.checkInMessage = { kind: "warn", text: `スポットから${formatDistance(judge.distance)}離れているため、GPS では記録しませんでした（${formatDistance(judge.allowed)}以内で確かめます）。現地に着いてから、もう一度お試しください。日付を選んで記録することもできます。` };
  } else if (judge.result === "inaccurate") {
    ui.checkInMessage = { kind: "warn", text: `位置の誤差が大きく（${Number.isFinite(judge.accuracy) ? formatDistance(judge.accuracy) : "不明"}）、正しく確かめられませんでした。屋外で少し待ってからもう一度お試しいただくか、日付を選んで記録してください。` };
  } else {
    ui.checkInMessage = { kind: "warn", text: "この場所は位置の詳細が分からないため、GPS では確かめられません。日付を選んで記録してください。" };
  }
  renderSpotRecords();
}


// ---- 巡礼ルート ----

function openRouteEditor(routeId, { initialSpotIds = [] } = {}) {
  ui.callbacks.playClickSound?.();
  const saved = routeId ? ui.store.getRoute(routeId) : null;
  ui.route = saved
    ? { mode: "edit", routeId: saved.routeId, name: saved.name, spotIds: saved.spotIds.filter((id) => ui.index.byId.has(id)), dirty: false }
    : { mode: "edit", routeId: null, name: "", spotIds: initialSpotIds.filter((id) => ui.index.byId.has(id)), dirty: initialSpotIds.length > 0 };
  ui.routeMessage = "";
  ui.callbacks.navigate("seichiRoute");
  scrollToTopNow();
  renderRoute();
}

function moveRouteSpot(index, delta) {
  const list = ui.route.spotIds;
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target], list[index]];
  ui.route.dirty = true;
  renderRoute();
}

export function renderRoute() {
  const container = ui.elements.routeContainer;
  container.replaceChildren();
  const route = ui.route;
  if (!route) return;
  const entries = route.spotIds.map((id) => ui.index.byId.get(id)).filter(Boolean);
  const title = document.getElementById("seichi-route-title");
  const isShared = route.mode === "shared";
  if (title) title.textContent = isShared ? (route.sharedType === "list" ? "共有された聖地" : "共有された巡礼ルート") : "巡礼ルート";

  if (isShared) {
    put(container, 
      h("p", { class: "seichi-panel-lead", text: route.sharedType === "list" ? "友達が共有した、巡った聖地の一覧です。" : "友達が共有した巡礼ルートです（番号の順に巡ります）。" }),
      route.unknownCount > 0 ? h("p", { class: "seichi-notice", text: `${route.unknownCount}か所は、このアプリの版では見つかりませんでした（アプリを新しくすると見られることがあります）。` }) : null,
    );
    if (entries.length === 0) {
      put(container, h("p", { class: "seichi-empty", text: "表示できる場所がありません。" }));
      return;
    }
  } else {
    const name = h("input", { id: "seichi-route-name", class: "seichi-input", type: "text", maxlength: String(ROUTE_NAME_MAX_LENGTH), placeholder: "ルートの名前（例：横浜の聖地めぐり）", value: route.name });
    name.addEventListener("input", () => {
      route.name = name.value;
      route.dirty = true;
    });
    put(container, h("label", { class: "seichi-field", for: name.id }, h("span", { class: "seichi-field-label", text: "ルートの名前（この端末だけ。共有のリンクには入りません）" }), name));
  }

  // 順番の一覧
  const list = h("ol", { class: "seichi-route-list" });
  entries.forEach((entry, index) => {
    put(list, 
      h(
        "li",
        { class: "seichi-route-item", dataset: { spotId: entry.id } },
        h("span", { class: "seichi-route-number", "aria-hidden": "true", text: String(index + 1) }),
        h("button", { class: "seichi-route-name", type: "button", onclick: () => openSpot(entry.id, { from: "seichiRoute" }) }, h("b", { text: entry.spot.name }), h("small", { text: placeText(entry.spot) })),
        isShared
          ? null
          : h(
              "span",
              { class: "seichi-route-controls" },
              h("button", { class: "seichi-icon-button", type: "button", disabled: index === 0, "aria-label": `${entry.spot.name}を1つ前へ`, text: "↑", onclick: () => moveRouteSpot(index, -1) }),
              h("button", { class: "seichi-icon-button", type: "button", disabled: index === entries.length - 1, "aria-label": `${entry.spot.name}を1つ後ろへ`, text: "↓", onclick: () => moveRouteSpot(index, 1) }),
              h("button", { class: "seichi-icon-button seichi-icon-button--danger", type: "button", "aria-label": `${entry.spot.name}をルートから外す`, text: "✕", onclick: () => { route.spotIds.splice(index, 1); route.dirty = true; renderRoute(); } }),
            ),
      ),
    );
  });
  if (entries.length === 0) put(list, h("li", { class: "seichi-empty", text: "下の「行きたい場所から足す」から場所を選んでください。" }));
  put(container, list);

  // 地図（番号の順に線でつなぐ。道順ではない）
  put(container, 
    h(
      "div",
      { class: "seichi-map-frame seichi-map-frame--route" },
      h("div", { class: "seichi-map seichi-map--route", id: "seichi-route-map", role: "application", "aria-label": "巡礼ルートの地図（番号の順）" }),
      h("div", { class: "seichi-map-overlay", id: "seichi-route-map-overlay", role: "status", hidden: true }),
    ),
    h("p", { class: "seichi-note", text: "地図の点線は巡る順番を示すだけで、実際の道順ではありません。" }),
  );

  // Google マップ
  const mode = ui.routeTravelMode;
  const routeSpots = entries.map((entry) => entry.spot);
  const oneLink = buildGoogleMapsRouteUrl(routeSpots, mode);
  const legs = buildGoogleMapsLegUrls(routeSpots, mode);
  const modeGroup = h("div", { class: "seichi-chips", role: "group", "aria-label": "移動の手段" });
  TRAVEL_MODES.forEach((item) => {
    put(modeGroup, h("button", { class: "seichi-chip", type: "button", "aria-pressed": String(item.id === mode), text: item.label, onclick: () => { ui.routeTravelMode = item.id; renderRoute(); } }));
  });
  const gmaps = h("section", { class: "seichi-spot-section", "aria-label": "Google マップで行き方を調べる" }, h("h3", { class: "seichi-section-title", text: "Google マップで行き方を調べる" }), modeGroup);
  if (entries.length >= 2) {
    if (oneLink) put(gmaps, externalLink(oneLink, `全部の順番で開く（${TRAVEL_MODES.find((item) => item.id === mode)?.label}）`, "seichi-button seichi-button--link"));
    else put(gmaps, h("p", { class: "seichi-note", text: mode === "transit" ? "電車・バスでは、区間ごとに開いてください（まとめた経路は Google マップが対応していません）。" : `${ROUTE_MAX_SPOTS_FOR_ONE_LINK}か所を超えるため、区間ごとに開いてください。` }));
    const legList = h("ol", { class: "seichi-leg-list" });
    legs.forEach((leg, index) => put(legList, h("li", {}, leg.url ? externalLink(leg.url, `${index + 1} → ${index + 2}：${leg.from.name} → ${leg.to.name}`) : h("span", { text: `${index + 1} → ${index + 2}：位置の詳細が分からないため開けません` }))));
    put(gmaps, legList);
  } else if (entries.length === 1) {
    const single = buildGoogleMapsDirectionsUrl(routeSpots[0], mode);
    put(gmaps, single ? externalLink(single, `${routeSpots[0].name}への行き方`, "seichi-button seichi-button--link") : h("p", { class: "seichi-note", text: "位置の詳細が分からないため、行き方は出していません。" }));
  }
  put(gmaps, h("p", { class: "seichi-note", text: "経路・移動時間は Google マップで確かめてください（アプリでは出しません）。" }));
  put(container, gmaps);

  // 共有・保存
  const shareSlot = h("div", { class: "seichi-share-slot" });
  const message = h("p", { class: "seichi-inline-message", role: "status", hidden: !ui.routeMessage, text: ui.routeMessage ?? "" });
  if (isShared) {
    put(container, 
      h(
        "div",
        { class: "seichi-inline-actions seichi-route-actions" },
        h("button", {
          class: "seichi-button",
          type: "button",
          text: "全部を行きたい場所に入れる",
          onclick: () => {
            // 【v437 仕上げ】訪問をおすすめしない場所は「行きたい」に入れない
            const visitable = entries.filter((entry) => !isNoVisitSpot(entry.spot));
            visitable.forEach((entry) => {
              if (!ui.store.isWished(entry.id)) ui.store.setWished(entry.id, true);
            });
            const skipped = entries.length - visitable.length;
            ui.routeMessage = `${visitable.length}か所を行きたい場所に入れました。${skipped > 0 ? `（訪問をおすすめしない ${skipped}か所は入れていません）` : ""}`;
            renderRoute();
          },
        }),
        route.sharedType === "route"
          ? h("button", {
              class: "seichi-button seichi-button--ghost",
              type: "button",
              text: "自分のルートとして保存",
              onclick: () => {
                const saved = ui.store.saveRoute({ name: "共有された巡礼ルート", spotIds: route.spotIds });
                if (saved) {
                  ui.route = { mode: "edit", routeId: saved.routeId, name: saved.name, spotIds: [...saved.spotIds], dirty: false };
                  ui.routeMessage = "自分のルートとして保存しました（名前は変えられます）。";
                } else ui.routeMessage = "保存できませんでした（ルートの数・容量の上限）。";
                renderRoute();
              },
            })
          : null,
      ),
      message,
    );
  } else {
    put(container, 
      h(
        "div",
        { class: "seichi-inline-actions seichi-route-actions" },
        h("button", {
          class: "seichi-button",
          type: "button",
          id: "seichi-route-save",
          text: "保存",
          onclick: () => {
            ui.callbacks.playClickSound?.();
            const saved = ui.store.saveRoute({ routeId: route.routeId, name: route.name, spotIds: route.spotIds });
            if (saved) {
              route.routeId = saved.routeId;
              route.name = saved.name;
              route.dirty = false;
              ui.routeMessage = "ルートを保存しました（この端末だけ）。";
            } else ui.routeMessage = "保存できませんでした（ルートの数・容量の上限）。";
            renderRoute();
          },
        }),
        h("button", {
          class: "seichi-button seichi-button--ghost",
          type: "button",
          disabled: entries.length === 0,
          text: "共有",
          onclick: () =>
            showShareConfirm(shareSlot, {
              title: "＝LOVE 聖地巡礼ルート",
              text: buildRouteShareText(routeSpots),
              url: buildSeichiShareUrl(appBaseUrl(), "route", route.spotIds),
              contents: ["場所の名前・都道府県と順番", "アプリのリンク（場所の id だけ）"],
              excluded: ["ルートの名前", "巡礼の記録", "メモ", "写真", "現在地"],
            }),
        }),
      ),
      message,
      shareSlot,
    );

    // 行きたい場所から足す
    // 【v437 仕上げ】訪問をおすすめしない場所は、巡るルートに足さない
    const candidates = ui.store.wishedSpotIds().filter((id) => ui.index.byId.has(id) && !route.spotIds.includes(id) && !isNoVisitSpot(ui.index.byId.get(id).spot));
    const addBox = h("section", { class: "seichi-spot-section", "aria-label": "行きたい場所から足す" }, h("h3", { class: "seichi-section-title", text: "行きたい場所から足す" }));
    if (route.spotIds.length >= ROUTE_MAX_SPOTS) put(addBox, h("p", { class: "seichi-note", text: `1つのルートは${ROUTE_MAX_SPOTS}か所までです。` }));
    else if (candidates.length === 0) put(addBox, h("p", { class: "seichi-empty", text: "足せる「行きたい場所」がありません。一覧の［♡］で入れてください。" }));
    candidates.forEach((id) => {
      const entry = ui.index.byId.get(id);
      put(addBox, 
        h(
          "button",
          { class: "seichi-my-row", type: "button", disabled: route.spotIds.length >= ROUTE_MAX_SPOTS, onclick: () => { route.spotIds.push(id); route.dirty = true; renderRoute(); } },
          h("span", { class: "seichi-my-row-text" }, h("b", { text: entry.spot.name }), h("small", { text: placeText(entry.spot) })),
          h("span", { class: "seichi-plus", "aria-hidden": "true", text: "＋" }),
        ),
      );
    });
    put(container, addBox);

    if (route.routeId) {
      const deleteSlot = h("div", { class: "seichi-delete-slot" });
      const askDelete = () => {
        deleteSlot.replaceChildren(
          h("p", { class: "seichi-visit-confirm", text: `「${route.name || "巡礼ルート"}」を削除しますか？（元に戻せません。巡礼の記録は消えません）` }),
          h(
            "div",
            { class: "seichi-inline-actions" },
            h("button", { class: "seichi-button seichi-button--small seichi-button--danger", type: "button", text: "削除する", onclick: () => { ui.store.deleteRoute(route.routeId); ui.route = null; ui.callbacks.navigate("seichi"); ui.tab = "my"; renderMain(); } }),
            h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => deleteSlot.replaceChildren(deleteButton) }),
          ),
        );
      };
      const deleteButton = h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "このルートを削除", onclick: askDelete });
      put(deleteSlot, deleteButton);
      put(container, deleteSlot);
    }
    if (route.dirty && !ui.routeMessage) {
      message.hidden = false;
      message.textContent = "まだ保存していない変更があります。";
    }
  }

  renderRouteMap(entries);
}

async function renderRouteMap(entries) {
  const container = document.getElementById("seichi-route-map");
  const overlay = document.getElementById("seichi-route-map-overlay");
  if (!container) return;
  const located = entries.filter((entry) => entry.located);
  if (located.length === 0 || !mapsEnabled()) {
    container.parentElement.hidden = true;
    return;
  }
  try {
    if (overlay) {
      overlay.hidden = false;
      overlay.textContent = "地図を読み込んでいます…";
    }
    const L = await loadLeaflet();
    // ルートの画面は描き直すたびに地図の入れ物が新しくなるので、地図も作り直す
    if (ui.routeMap) ui.routeMap.destroy();
    ui.routeMap = createSeichiMap(L, container, {
      onSelectSpot: (spotId) => openSpot(spotId, { from: "seichiRoute" }),
      onTileProblem: (kind) => {
        if (!overlay) return;
        overlay.hidden = kind !== "tile-error";
        overlay.textContent = kind === "tile-error" ? "地図の画像を読み込めませんでした（通信を確かめてください）。上の一覧はそのまま使えます。" : "";
      },
    });
    ui.routeMap.showRoute(entries);
    if (overlay) overlay.hidden = true;
  } catch {
    if (overlay) {
      overlay.hidden = false;
      overlay.textContent = "地図を表示できませんでした（通信がないか、読み込みに失敗しました）。上の一覧はそのまま使えます。";
    }
  }
}

// ---- テスト用 ----
// 【v437】地図（Leaflet）を読み込まないテストで、数字のまとまりを押したときと同じ一覧を出す
export function selectMapClusterForTest(spotIds, center = null) {
  selectMapCluster(spotIds, center);
}

// 【v440 uxfix-nav】テストだけ：前のテストが残した MV 図鑑の検索・表示数と、使い方の開いた印を初めの形に戻す
// （全体のテストの順番によって［もっと見る］が無い・［戻る］が効かないことがあったため）
export function resetMvBookForTest() {
  ui.mv = { query: "", status: "all", type: "all", order: "release", shown: MV_PAGE_SIZE };
  ui.guideOpen = false;
}

// 【v446 統合】テストだけ：ほかのテストが残した「さらに絞り込む」の開き・SNS の条件を初めの状態に戻す
//   （全体テストは1つのページで続けて流すので、前のテストの画面の状態が次のテストに残った）
export function resetSeichiFilterUiForTest() {
  ui.moreFiltersOpen = false;
  ui.filters = { ...ui.filters, snsPlatform: "all", snsPlatforms: [] };
}

export function getSeichiUiStateForTest() {
  return { tab: ui.tab, view: ui.view, filters: { ...ui.filters }, origin: ui.origin, mapCluster: ui.mapCluster ? [...ui.mapCluster] : null, mapClusterShown: ui.mapClusterShown, spotId: ui.spotId, route: ui.route ? { ...ui.route } : null, dataProblem: ui.dataProblem, mapStartPosition: ui.mapStartPosition, mapStartReason: ui.mapStartReason };
}

// 【v437 海外】テストだけ：にせものの地図（呼ばれた動きを記録する）で、地図をどこへ動かすかを確かめる（本物の地図はテストでは読み込まない）
export async function runMapViewForTest(fakeMap, { start = false } = {}) {
  const previous = ui.map;
  ui.map = fakeMap;
  try {
    const fitted = fitMapToResults(currentResults());
    const started = start && fitted?.mode === "domestic" && !filtersAreActive() ? await startMapFromCurrentLocation() : null;
    return { fitted, started };
  } finally {
    ui.map = previous;
  }
}

// 【v470 係G1】テストだけ：にせものの地図を「準備できた地図」として置く（本物の地図はテストでは読み込まない）。null で外す
export function setMapForTest(fakeMap) {
  ui.map = fakeMap;
  ui.mapState = fakeMap ? "ready" : "idle";
  ui.mapFittedKey = null;
}

// 【v470 係G1】テストだけ：地図のピンを押したのと同じ（js/seichiMap.js の onSelectSpot と同じ動き）
export function selectMapSpotForTest(spotId) {
  ui.mapSelectedId = spotId;
  ui.mapCluster = null;
  ui.map?.setSelected(spotId);
  renderMapSelected({ reveal: false });
}

// 【v470 係G1】テストだけ：地図の描き直しが終わるのを待つ（renderMapPanel は地図の準備を待つため非同期）
export function renderMapPanelForTest() {
  return renderMapPanel();
}

// 【v470 係G1】テストだけ：詳細の通り道・戻す地図の位置
export function getSeichiBackStateForTest() {
  return { spotStack: ui.spotStack.map((item) => item.spotId), spotReturnScreen: ui.spotReturnScreen, spotMapView: ui.spotMapView ? { ...ui.spotMapView } : null, mapRestoreCount: ui.mapRestoreCount ?? 0, spotId: ui.spotId };
}
