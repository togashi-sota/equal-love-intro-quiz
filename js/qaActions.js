// 【R24】質問AI のアプリ内の案内（CONTRACTS C）：答えに「この画面を開く」ボタン（actions）を足す。
//
// 形：actions: [{ type: "open", screen, params, label }]（最大2つ。画面には2つまで出す）
//   screen：song ／ call ／ mvBook ／ seichiSpot ／ seichiSearch ／ seichiPlanner ／ member ／ memberActivities ／ photoStudio ／ liveHistory ／ cd ／ calendar
//   params：{ songId?, workId?, spotId?, memberId?, liveId?, query?, area?, date?, template?, view? }
//   【v470】seichiPlanner（巡礼プランナー・新着聖地）の params は下の QA_PLANNER_PARAM_KEYS（条件を先に入れて開く。プランは利用者が［プランを作る］で作る）
//
// 決まり：
//  - 実在するデータ・実在する画面だけ。id はここで必ず確かめる（isValidQaAction）。知らない id・存在しない画面の案内は作らない。
//  - 案内は「質問が画面での操作を求めているとき」だけ（〜を覚えたい・見たい・残したい・どこで見られる など）。ふつうの質問の答えには足さない
//    （答えの画面をボタンだらけにしない）。答えが決まらなかった（確かめる・見つからない・断る）ときも足さない。
//  - 画面を開く処理は js/main.js の openSearchTarget（全体検索と同じ道）。ここは「どこを開くか」を決めるだけで、DOM に触れない。
import { SONGS } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { resolveLiveEvents } from "./qaRecords.js";
// 【v437 海外の聖地】area に「海外」・国名を使える（データにその国の場所があるときだけ）
import { isOverseasArea } from "./qaSeichiOverseas.js";
// 【v441】アプリの使い方の案内：機能の入口（appFeature）と遊び方・機能ガイドの項目（appGuide）。行き先は機能の索引（js/data/qaAppGuide.js）で確かめる
import { appGuideTarget, isKnownGuideSection } from "./qaAppGuide.js";

export const QA_ACTION_SCREENS = ["song", "call", "mvBook", "seichiSpot", "seichiSearch", "seichiPlanner", "member", "memberActivities", "photoStudio", "liveHistory", "cd", "calendar", "appFeature", "appGuide"];
export const QA_MAX_ACTIONS = 2;

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));
const WORK_IDS = new Set(CD_BONUS_WORKS.map((work) => work.workId));
const SPOT_BY_ID = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], { spotId: row[0], name: row[1], prefecture: row[2], city: row[3] ?? "", kind: row[4] ?? "", songIds: row[5] ?? [], memberIds: row[6] ?? [] }]));
const MEMBERS_WITH_ACTIVITIES = new Set(MEMBER_ACTIVITIES.map((activity) => activity.memberId));
// MV がある曲（MV の台帳で mv が official のもの）。MV 図鑑は作品（CD）ごとに曲を並べるので、CD の曲だけ
const MV_SONG_IDS = new Set(SEICHI_MV_LEDGER.filter((row) => row.mv === "official").map((row) => row.songId));
// 都道府県と地方（js/seichiSchema.js の PREFECTURE_REGIONS と同じ。聖地の大きなファイルを読まないため写している。テストで同じか確かめる）
export const QA_PREFECTURE_REGIONS = [
  ["北海道", "北海道"], ["青森県", "東北"], ["岩手県", "東北"], ["宮城県", "東北"], ["秋田県", "東北"], ["山形県", "東北"], ["福島県", "東北"],
  ["茨城県", "関東"], ["栃木県", "関東"], ["群馬県", "関東"], ["埼玉県", "関東"], ["千葉県", "関東"], ["東京都", "関東"], ["神奈川県", "関東"],
  ["新潟県", "中部"], ["富山県", "中部"], ["石川県", "中部"], ["福井県", "中部"], ["山梨県", "中部"], ["長野県", "中部"], ["岐阜県", "中部"], ["静岡県", "中部"], ["愛知県", "中部"],
  ["三重県", "近畿"], ["滋賀県", "近畿"], ["京都府", "近畿"], ["大阪府", "近畿"], ["兵庫県", "近畿"], ["奈良県", "近畿"], ["和歌山県", "近畿"],
  ["鳥取県", "中国"], ["島根県", "中国"], ["岡山県", "中国"], ["広島県", "中国"], ["山口県", "中国"],
  ["徳島県", "四国"], ["香川県", "四国"], ["愛媛県", "四国"], ["高知県", "四国"],
  ["福岡県", "九州・沖縄"], ["佐賀県", "九州・沖縄"], ["長崎県", "九州・沖縄"], ["熊本県", "九州・沖縄"], ["大分県", "九州・沖縄"], ["宮崎県", "九州・沖縄"], ["鹿児島県", "九州・沖縄"], ["沖縄県", "九州・沖縄"],
];
const PREFECTURES = QA_PREFECTURE_REGIONS.map(([name]) => name);
const REGIONS = ["北海道", "東北", "関東", "中部", "近畿", "中国", "四国", "九州・沖縄"];
const DATE_TEXT = /^\d{4}-\d{2}-\d{2}$/;

// ---- 【v470 係F】巡礼プランナー（screen seichiPlanner）の決まり ----
// ひな形・種類・情報源・移動の手段の id は js/seichiPlanner.js・js/seichiPlannerFacets.js と同じ（質問AI を軽くするため写している。
// 聖地の部品を読むと大きなデータも一緒に読むことになる。tests/qaSeichiPlannerV470.test.js で同じか確かめる）
export const QA_PLANNER_TEMPLATE_IDS = ["short-1h", "walk-2h", "half-day", "full-day", "oshi", "mv", "sns", "recent", "live-before"];
export const QA_PLANNER_KIND_IDS = ["mv", "youtube", "visited", "live", "event", "media", "collab", "exhibition"];
export const QA_PLANNER_SOURCE_IDS = ["x", "instagram", "youtube", "official", "media", "other"];
export const QA_PLANNER_MODE_IDS = ["walking", "transit", "driving"];
export const QA_PLANNER_FEED_SOURCES = ["all", "x", "instagram", "youtube", "mv", "other"];
export const QA_PLANNER_DAYS = [7, 30, 90];
export const QA_PLANNER_RADIUS_KM = [1, 2, 5];
// 受け取れる params（画面 js/seichiPlannerScreen.js の openSeichiPlanner の preset が受け取るものだけ）。
// 現在地（area の here）は質問AI からは使わない（現在地は画面で［現在地から］を押したときだけ）
export const QA_PLANNER_PARAM_KEYS = ["view", "template", "area", "minutes", "mode", "memberId", "songId", "kinds", "sources", "recentDays", "unvisited", "liveId", "feedSource", "feedDays", "feedBasis", "priority"];
// 【v471 planner】「何を優先するか」（js/seichiPlanner.js PLANNER_PRIORITIES の id。standard は書かない）
export const QA_PLANNER_PRIORITY_IDS = ["efficient", "relaxed", "oshi", "new", "unvisited"];
const QA_PLANNER_FEED_KEYS = new Set(["view", "feedSource", "feedDays", "feedBasis"]);
// おすすめエリア（データのまとまり）の id は聖地のデータから作るので、ここでは持たない。
// 質問AI がデータを読み込んだとき（js/qaSeichiPlanner.js）に、その時点のまとまりの id を教えてもらう（知らない id の案内は作らない）
let plannerClusterIds = new Set();
export function setQaPlannerClusterIds(ids) {
  plannerClusterIds = new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : []);
}
// 【v471 planner】おすすめエリア（巡礼のまとまり js/seichiPlannerZones.js）のうち、データから数えて画面に出すものの id。
// まとまりの数は聖地のデータで決まるので、質問AI がデータを読み込んだときに教えてもらう（それまでは使わない）
let plannerZoneIds = new Set();
export function setQaPlannerZoneIds(ids) {
  plannerZoneIds = new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : []);
}
const sameKeys = (object, keys) => object && typeof object === "object" && !Array.isArray(object) && Object.keys(object).every((key) => keys.includes(key));
function isValidPlannerArea(area) {
  if (!area || typeof area !== "object") return false;
  switch (area.type) {
    case "zone":
      return sameKeys(area, ["type", "id"]) && plannerZoneIds.has(area.id);
    case "cluster":
      return sameKeys(area, ["type", "id"]) && plannerClusterIds.has(area.id);
    case "prefecture":
      return sameKeys(area, ["type", "name"]) && PREFECTURES.includes(area.name) && (AREA_COUNTS.get(area.name) ?? 0) > 0;
    case "city":
      return sameKeys(area, ["type", "prefecture", "city"]) && [...SPOT_BY_ID.values()].some((spot) => spot.prefecture === area.prefecture && spot.city === area.city && area.city);
    case "near":
      return sameKeys(area, ["type", "spotId", "radiusKm"]) && SPOT_BY_ID.has(area.spotId) && QA_PLANNER_RADIUS_KM.includes(area.radiusKm);
    default:
      // here（現在地）・bounds（地図の範囲）・country は質問AI からは開かない
      return false;
  }
}
const isIdList = (list, allowed) => Array.isArray(list) && list.length > 0 && list.length <= allowed.length && list.every((id) => allowed.includes(id)) && new Set(list).size === list.length;
function isValidPlannerParams(p) {
  if (!sameKeys(p, QA_PLANNER_PARAM_KEYS)) return false;
  if (p.view != null && !["form", "feed"].includes(p.view)) return false;
  if (p.view === "feed") {
    if (!Object.keys(p).every((key) => QA_PLANNER_FEED_KEYS.has(key))) return false;
    if (p.feedSource != null && !QA_PLANNER_FEED_SOURCES.includes(p.feedSource)) return false;
    if (p.feedDays != null && !QA_PLANNER_DAYS.includes(p.feedDays)) return false;
    if (p.feedBasis != null && !["added", "posted"].includes(p.feedBasis)) return false;
    return true;
  }
  if (["feedSource", "feedDays", "feedBasis"].some((key) => p[key] != null)) return false;
  if (p.template != null && !QA_PLANNER_TEMPLATE_IDS.includes(p.template)) return false;
  // ライブは「ライブ前」のひな形のときだけ。発表済み（announced）の公演だけ（会場が聖地につながるかは画面がデータで確かめる）
  if (p.liveId != null && (p.template !== "live-before" || LIVE_BY_ID.get(p.liveId)?.status !== "announced")) return false;
  if (p.area != null && !isValidPlannerArea(p.area)) return false;
  if (p.minutes != null && !(Number.isInteger(p.minutes) && p.minutes >= 10 && p.minutes <= 1440 && p.minutes % 10 === 0)) return false;
  if (p.mode != null && !QA_PLANNER_MODE_IDS.includes(p.mode)) return false;
  if (p.kinds != null && !isIdList(p.kinds, QA_PLANNER_KIND_IDS)) return false;
  if (p.sources != null && !isIdList(p.sources, QA_PLANNER_SOURCE_IDS)) return false;
  if (p.recentDays != null && !QA_PLANNER_DAYS.includes(p.recentDays)) return false;
  if (p.unvisited != null && p.unvisited !== true) return false;
  if (p.priority != null && !QA_PLANNER_PRIORITY_IDS.includes(p.priority)) return false;
  // メンバー・曲は、聖地のデータにその人・曲の場所があるときだけ
  if (p.memberId != null && countSpots({ memberId: p.memberId }) === 0) return false;
  if (p.songId != null && ![...SPOT_BY_ID.values()].some((spot) => spot.songIds.includes(p.songId))) return false;
  return true;
}
const WORK_TITLE = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work.title]));
const workTitleOf = (workId) => WORK_TITLE.get(workId) ?? null;

// ---- 1. 質問が求めている画面（「どこを開くか」の言い方）----
// 「アンコール」の「コール」をコールと読まないよう、先に別の字に置きかえてから調べる
const callText = (text) => text.replace(/アンコール/g, "＿");
// strong：画面の名前そのもの（聖地・MV の撮影地・個人活動・フォトスタジオ）。「〜したい」が無くても案内する
// それ以外（コール・ライブの記録・CD・カレンダー・曲の一覧・プロフィール）は、画面での操作を求める言い方があるときだけ
// （「海とレモンティーのコール考えた人は？」のような、事実を聞く質問にボタンを付けない）
const NAV_WORDS = [
  { screen: "call", test: (text) => /コール(表)?|掛け声|かけ声|ＭＩＸ|MIX|ミックス|口上/.test(callText(text)) && !/コール(の|を)?(名前|数|件数|何件)|コール(を)?(考え|作)/.test(callText(text)) },
  { screen: "photoStudio", strong: true, test: (text) => /フォトスタジオ|推しフォト|思い出(を|に|として)?(残|形|記録|写真|飾|まとめ)|写真(を|に|で)?(飾|残|デコ|加工|フレーム|カード)|記念(の|に)?(写真|カード)|フレーム(を|で|に)|カード(を|に)(作|し|する)/.test(text) },
  { screen: "mvBook", strong: true, test: (text) => /MV図鑑|ＭＶ図鑑|MVの図鑑|(MV|ＭＶ|ミュージックビデオ).{0,12}(どこで撮|撮影(地|場所|した場所|された場所)|ロケ(地)?|場面|シーン|聖地)/.test(text) },
  { screen: "mvBook", test: (text) => /(MV|ＭＶ|ミュージックビデオ)(を|が|って)?(図鑑で)?(見|観|チェック)|(MV|ＭＶ).{0,6}図鑑/.test(text) },
  { screen: "seichiSearch", strong: true, test: (text) => /聖地|ロケ地|巡礼|撮影(地|場所)|ゆかりの(地|場所)/.test(text) },
  { screen: "memberActivities", strong: true, test: (text) => /個人(の)?活動|ソロ(の)?活動|個人(の)?仕事|個人(で|の)?お仕事|出演作(品)?(の)?(一覧|ページ)|(今|いま)?(やって(い)?る|の)活動(を|の)?(まとめ|一覧|全部)/.test(text) },
  { screen: "member", test: (text) => /プロフィール|個人ページ|メンバー(の)?ページ|(の|な)ページ(を|に|って|が)?(開|見|行)/.test(text) },
  { screen: "liveHistory", test: (text) => /ライブ(の)?(記録|履歴|歴史|一覧|ページ|詳しい情報|詳細)|公演(の)?(記録|ページ|詳しい情報|詳細)|セトリ|セットリスト|過去のライブ/.test(text) },
  { screen: "cd", test: (text) => /特典(映像)?|CD|ＣＤ|初回(限定)?盤|TYPE-?[A-D]|ジャケット|\d+\s*(枚目|st|nd|rd|th)(の)?(シングル|アルバム)/i.test(text) },
  { screen: "calendar", test: (text) => /カレンダー|スケジュール|予定/.test(text) },
  { screen: "song", test: (text) => /曲(の)?(一覧|ページ)|収録曲(の)?一覧/.test(text) },
];
// 画面での操作を求める言い方（〜したい・見られる・どこで見られる・開いて など）
const WANT_PATTERN = /たい(な|んだ|です|けど|の|[。！!？?、]|$)|たくて|て(ほしい|欲しい|みたい)|見せて|開いて|開ける|開きたい|見(られ|れ)(る|ます)|どこで(見|確認|チェック|でき|わかる|分かる)|どこから|どうやって|どの(画面|ページ)|アプリ(の|で)(どこ|どの)|案内して|連れてって|(ページ|画面|図鑑|一覧)(って|は|が)?(ある|あります)/;

export function readNavigationIntent(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  const want = WANT_PATTERN.test(text);
  const screens = NAV_WORDS.filter((entry) => (entry.strong || want) && entry.test(text)).map((entry) => entry.screen);
  // MV 図鑑を求めているときは、「撮影場所」を聖地のさがすとは読まない（同じものを2つ出さない）
  const unique = [...new Set(screens.includes("mvBook") ? screens.filter((screen) => screen !== "seichiSearch") : screens)];
  return { screens: unique, want };
}

// ---- 2. 確かめる（実在するデータ・実在する画面だけ）----
export function isValidQaAction(action) {
  if (!action || action.type !== "open" || !QA_ACTION_SCREENS.includes(action.screen)) return false;
  const p = action.params ?? {};
  if (p.date != null && !(DATE_TEXT.test(p.date) && !Number.isNaN(Date.parse(`${p.date}T00:00:00Z`)))) return false;
  if (p.memberId != null && !MEMBER_BY_ID.has(p.memberId)) return false;
  if (p.songId != null && !SONG_BY_ID.has(p.songId)) return false;
  if (p.liveId != null && !LIVE_BY_ID.has(p.liveId)) return false;
  if (p.workId != null && !WORK_IDS.has(p.workId)) return false;
  if (p.spotId != null && !SPOT_BY_ID.has(p.spotId)) return false;
  switch (action.screen) {
    case "song":
    case "call":
      return Boolean(p.songId);
    case "mvBook":
      return Boolean(p.songId && MV_SONG_IDS.has(p.songId) && SONG_BY_ID.get(p.songId)?.workId);
    case "seichiSpot":
      return Boolean(p.spotId);
    case "seichiPlanner":
      return isValidPlannerParams(p);
    case "seichiSearch":
      // 【v438 I-07】近くの聖地の一覧（near: true だけ。現在地は質問AI では使わない＝一覧の画面で利用者が許可したときだけ）
      if (p.near != null) return p.near === true && !p.query && !p.area && !p.memberId;
      return Boolean((p.area && (PREFECTURES.includes(p.area) || REGIONS.includes(p.area)) && countSpots({ area: p.area }) > 0) || isOverseasArea(p.area) || (p.query && countSpots({ query: p.query }) > 0) || (p.memberId && countSpots({ memberId: p.memberId }) > 0));
    case "member":
      return Boolean(p.memberId);
    case "memberActivities":
      // 個人ページがあるのは今のメンバーだけ（卒業したメンバーは一覧の中のカード）
      return Boolean(p.memberId && MEMBER_BY_ID.get(p.memberId)?.status === MEMBER_STATUS.ACTIVE && MEMBERS_WITH_ACTIVITIES.has(p.memberId));
    case "photoStudio":
      return true;
    case "liveHistory":
      return Boolean(p.liveId);
    case "cd":
      return Boolean(p.workId);
    case "calendar":
      return true;
    // 【v441】機能の入口：索引にある機能で、行き先（全体検索の機能・特別モード・ホームの入口）が今もあるものだけ
    case "appFeature":
      return Boolean(p.featureId && appGuideTarget(p.featureId));
    case "appGuide":
      return Boolean(p.sectionId && isKnownGuideSection(p.sectionId));
    default:
      return false;
  }
}

// 画面を開くときの行き先（js/main.js の openSearchTarget が受け取る形）。確かめられない案内は null
export function qaActionToTarget(action) {
  if (!isValidQaAction(action)) return null;
  const p = action.params ?? {};
  switch (action.screen) {
    case "song":
      return { kind: "song", songId: p.songId };
    case "call":
      return { kind: "call", songId: p.songId };
    case "mvBook":
      return { kind: "mvBook", songId: p.songId, workId: p.workId ?? SONG_BY_ID.get(p.songId)?.workId ?? null };
    case "seichiSpot":
      return { kind: "seichi", spotId: p.spotId };
    case "seichiPlanner": {
      // 【v470】巡礼プランナー（view form）・新着聖地（view feed）。条件は preset に写して渡す（画面が聖地のデータでもう一度確かめる）
      const { view = "form", ...rest } = p;
      return { kind: "seichiPlanner", view, preset: JSON.parse(JSON.stringify(rest)) };
    }
    case "seichiSearch":
      if (p.near === true) return { kind: "seichiSearch", near: true };
      return { kind: "seichiSearch", query: p.query ?? "", area: p.area ?? "", memberId: p.memberId ?? "" };
    case "member":
      return { kind: MEMBER_BY_ID.get(p.memberId)?.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId: p.memberId };
    case "memberActivities":
      return { kind: "member", memberId: p.memberId, focusSelector: '[data-member-section="activities"]' };
    case "photoStudio":
      return { kind: "photoStudio", args: photoStudioArgs(p) };
    case "liveHistory":
      return { kind: "liveHub", view: "history", liveId: p.liveId };
    case "cd":
      return p.view === "bonus" ? { kind: "cdBonus", workId: p.workId, typeId: null, videoId: null } : { kind: "work", workId: p.workId };
    case "calendar":
      return { kind: "calendar", date: p.date ?? null, memberId: p.memberId ?? null, category: null };
    case "appFeature":
      return appGuideTarget(p.featureId);
    case "appGuide":
      return { kind: "guide", sectionId: p.sectionId };
    default:
      return null;
  }
}

// フォトスタジオを「入力済み」で開くときの引数（CONTRACTS A）。利用者の写真は渡さない（質問AI は写真を持たない）
export function photoStudioArgs(params = {}) {
  const live = params.liveId ? LIVE_BY_ID.get(params.liveId) : null;
  const song = params.songId ? SONG_BY_ID.get(params.songId) : null;
  const fields = {};
  if (live) {
    fields.liveId = live.id;
    fields.liveTitle = live.title;
    if (live.venues?.[0]?.name) fields.venue = live.venues[0].name;
    if (live.startDate) fields.date = live.startDate;
    fields.title = live.title;
  }
  if (song) fields.songTitle = song.title;
  // 【R25】聖地の写真のカード：場所の名前と id を入れて開く（場所の写真は利用者のもの。ここでは渡さない）
  const spot = params.spotId ? SPOT_BY_ID.get(params.spotId) : null;
  if (spot) {
    fields.spotId = spot.spotId;
    fields.placeName = spot.name;
  }
  if (params.memberId && MEMBER_BY_ID.has(params.memberId)) fields.memberIds = [params.memberId];
  if (params.date && !fields.date) fields.date = params.date;
  const template = params.template ?? (live ? "live-card" : spot ? "seichi-card" : params.memberId ? "oshi-card" : null);
  return { source: "qa", template, photo: null, fields };
}

// ---- 3. 聖地の言葉・地域を読む ----
const normalize = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").toLowerCase();
const REGION_OF = new Map(QA_PREFECTURE_REGIONS);
const regionOf = (prefecture) => REGION_OF.get(prefecture) ?? null;
// 聖地の検索用の文字（名前・都道府県・市区町村）と、地域ごとの数は、最初に1回だけ作る（質問のたびに全部の聖地〈約260か所〉を作り直さない）
const SPOT_SEARCH_TEXT = new Map([...SPOT_BY_ID.values()].map((spot) => [spot.spotId, normalize(`${spot.name}${spot.prefecture}${spot.city}`)]));
const AREA_COUNTS = new Map();
SPOT_BY_ID.forEach((spot) => [spot.prefecture, regionOf(spot.prefecture)].filter(Boolean).forEach((area) => AREA_COUNTS.set(area, (AREA_COUNTS.get(area) ?? 0) + 1)));
function countSpots({ query = "", area = "", memberId = "" }) {
  if (area && !query && !memberId) return AREA_COUNTS.get(area) ?? 0;
  let count = 0;
  const q = normalize(query);
  for (const spot of SPOT_BY_ID.values()) {
    if (memberId && !spot.memberIds.includes(memberId)) continue;
    if (area && spot.prefecture !== area && regionOf(spot.prefecture) !== area) continue;
    if (q && !SPOT_SEARCH_TEXT.get(spot.spotId).includes(q)) continue;
    count += 1;
  }
  return count;
}

// 「幕張周辺の聖地」「横浜のロケ地」「千葉県の聖地」「関東の聖地」：場所の言葉を取り出す（聖地のデータに当てはまるものだけ）
// 都道府県・地方の言い方（最初に1回だけ作る）
// 【v438 I-07】今いる所の近く（場所の名前が無いときだけ使う）
const NEAR_HERE = /近く|近所|近場|この(辺|へん|あたり|辺り|周辺|付近)|周辺|付近|現在地|今いる(所|ところ|場所)|ここから/;
const PREFECTURE_PATTERNS = PREFECTURES.map((pref) => [pref, new RegExp(`${pref === "北海道" ? pref : pref.replace(/[都府県]$/, "")}(県|府|都)?(の|に|で|周辺|付近|近く|あたり|辺り|内|エリア)`)]);
const REGION_PATTERNS = REGIONS.map((region) => [region, new RegExp(`${region.replace(/・沖縄$/, "")}(地方)?(の|に|で|周辺|あたり|エリア)`)]);
export function readSeichiPlace(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  for (const [pref, pattern] of PREFECTURE_PATTERNS) {
    if ((text.includes(pref) || pattern.test(text)) && countSpots({ area: pref })) return { area: pref, label: pref };
  }
  for (const [region, pattern] of REGION_PATTERNS) {
    if (pattern.test(text) && countSpots({ area: region })) return { area: region, label: `${region}地方` };
  }
  // 【R25】「ロケ地の角島」「聖地の〇〇」（場所の言葉が後ろ）・「〇〇の近くにイコラブの聖地」（あいだに言葉がある）
  const after = /(ロケ地|聖地|撮影地)の([^\s、。,!?！？「」『』のにへをまで]{2,10})(に|へ|を|の|まで|って|は)/.exec(text);
  if (after && countSpots({ query: after[2] })) return { query: after[2], label: after[2] };
  const nearSpaced = /([^\s、。,!?！？「」『』の]{2,10})の?(周辺|付近|近く|あたり|辺り|エリア)(に|で|の)(イコラブ|＝LOVE|=LOVE)?の?(聖地|ロケ地)/.exec(text);
  if (nearSpaced && countSpots({ query: nearSpaced[1] })) return { query: nearSpaced[1], label: nearSpaced[1] };
  // 「〇〇周辺・付近・近く・あたり・の」＋聖地・ロケ地：その前の言葉（2〜10文字）で聖地の名前・市区町村を探す
  const near = /([^\s、。,!?！？「」『』]{2,10}?)(周辺|付近|近く|あたり|辺り|エリア)?(の|にある|で)?(聖地|ロケ地|撮影(地|場所)|巡礼)/.exec(text);
  if (near) {
    const word = near[1].replace(/^(この|その|あの|イコラブの|＝LOVEの|=LOVEの)/, "").replace(/(駅)$/, "");
    if (word.length >= 2 && !/^(MV|メンバー|ライブ|イコラブ|全部|近く|どこ|いろんな|色々|おすすめ)/.test(word) && countSpots({ query: word })) return { query: word, label: word };
  }
  return null;
}

// 聖地の名前が書かれていれば、その場所（1か所に決まるときだけ）
const SPOT_MAIN_NAMES = [...SPOT_BY_ID.values()].map((spot) => ({ spot, main: normalize(spot.name.replace(/（.*?）/g, "")) })).filter((entry) => entry.main.length >= 3);
// 【v460 qa9】括弧の中の別の名前（「TOKYO DREAM PARK（東京ドリームパーク・SGCホール有明）」の SGCホール有明、「MIYASHITA PARK（宮下公園）」の宮下公園）でも当てる。
// 当てるのは施設の名前らしいもの（施設を表す言葉で終わる・英字を含む）で、ほかの場所の名前・市町村・都道府県に出てこない（1か所に決まる）ものだけ。
// 「閉館」「市内」「1F」「ラーメン」「浅草」のような、状態・階・種類・地名の言葉は使わない
const SPOT_ALIAS_FACILITY = /(ホール|会館|公会堂|公園|アリーナ|ドーム|スタジアム|センター|展示場|競技場|野球場|球場|体育館|博物館|美術館|館|劇場|広場|ビル|タワー|テラス|モール|パーク|ランド|プラザ|野音|ハウス|STUDIO|スタジオ|寺|神社)$/i;
const SPOT_ALIAS_NOT = /閉館|閉店|^旧|市内|周辺|付近|あたり|辺り|など|^\d|\dF|\d階|^B\d|前$|沿線|参道|河川敷|店$/;
const SPOT_PLACE_WORDS = new Set([...SPOT_BY_ID.values()].flatMap((spot) => [spot.prefecture, spot.prefecture.replace(/[都府県]$/, ""), String(spot.city).replace(/(市|区|町|村|郡)$/, ""), spot.city]).filter(Boolean).map((word) => normalize(word)));
const SPOT_ALIAS_NAMES = (() => {
  const candidates = [];
  SPOT_BY_ID.forEach((spot) => {
    [...String(spot.name).matchAll(/（(.*?)）/g)].forEach((match) => {
      [match[1], ...match[1].split("・")].forEach((piece) => {
        const text = piece.trim();
        const main = normalize(text);
        if (!(SPOT_ALIAS_FACILITY.test(text) || /[A-Za-z]{3,}/.test(text)) || SPOT_ALIAS_NOT.test(text) || main.length < 4 || SPOT_PLACE_WORDS.has(main)) return;
        candidates.push({ spot, main });
      });
    });
  });
  // ほかの場所の名前（括弧の外・中）にも出てくる言葉は、1か所に決まらないので使わない
  return candidates.filter((entry) => ![...SPOT_BY_ID.values()].some((other) => other.spotId !== entry.spot.spotId && normalize(other.name).includes(entry.main)));
})();
export function readSeichiSpot(rawText) {
  const text = normalize(rawText);
  let hits = SPOT_MAIN_NAMES.filter((entry) => text.includes(entry.main)).map((entry) => entry.spot);
  // 括弧の外の名前で当たらないときだけ、括弧の中の別の名前で探す
  if (!hits.length) hits = [...new Set(SPOT_ALIAS_NAMES.filter((entry) => text.includes(entry.main)).map((entry) => entry.spot))];
  // 長い名前を優先（「横浜アリーナ」と「横浜」）
  hits.sort((a, b) => b.name.length - a.name.length);
  if (!hits.length) return null;
  const top = hits.filter((spot) => normalize(spot.name.replace(/（.*?）/g, "")) === normalize(hits[0].name.replace(/（.*?）/g, "")));
  return top.length === 1 ? top[0] : null;
}

// ---- 4. 答えと質問から案内を作る ----
const ANSWERED = "answer";
// 案内を足さない答え（私生活・予想・断る答え）
const NO_ACTION_INTENTS = new Set(["privacy", "speculation", "fanClub", "liveCapacity", "error", "unknown", "typo"]);
const one = (list) => (Array.isArray(list) && list.length === 1 ? list[0] : null);

// 答え（と質問・会話の前の状態）から、話している曲・人・ライブ・作品を1つに決める（2つ以上なら決めない）
export function entitiesOfAnswer(answer, { parsed = null, before = null, question = "" } = {}) {
  const byKind = answer?.frame?.byKind ?? {};
  const pointsSong = /(この|その|さっきの)曲/.test(question);
  const pointsLive = /(この|その|さっきの)(ライブ|公演|コンサート|ツアー|フェス)/.test(question);
  const pointsMember = /(この|その|さっきの)(人|子|メンバー)/.test(question);
  const songId = answer?.answerSongId ?? one(byKind.songs) ?? answer?.subjectSongId ?? one(parsed?.songIds) ?? (pointsSong ? before?.songId : null) ?? null;
  const memberId = answer?.answerMemberId ?? answer?.pickedMemberId ?? one(answer?.answerMemberIds) ?? one(byKind.members) ?? one(parsed?.memberIds) ?? (pointsMember ? before?.memberId : null) ?? null;
  const liveId = answer?.selectedLiveId ?? one(byKind.lives) ?? (pointsLive ? before?.liveId : null) ?? null;
  const linkWork = (answer?.links ?? []).map((link) => link.target?.workId).find(Boolean) ?? null;
  const workId = answer?.subjectWorkId ?? linkWork ?? one(byKind.works) ?? null;
  const date = answer?.answerDate ?? answer?.subjectDate ?? null;
  // 【R25】答えに無いときは、質問の言葉から決める：ライブ（特徴で1つに決まるもの）・CD（「21枚目のシングル」「1stアルバム」）・聖地（答えが挙げた1か所）
  const validLive = LIVE_BY_ID.has(liveId) ? liveId : null;
  const liveFromText = validLive ?? (LIVE_BY_ID.has(answer?.liveEventId) ? answer.liveEventId : null) ?? (() => { const found = resolveLiveEvents(question); return found?.events.length === 1 ? found.events[0].id : null; })();
  // 質問に CD の番号（「1stアルバム」）がはっきり書かれていれば、答えの CD より先に使う
  const workFromText = workIdOfText(question) ?? workId;
  const spotIds = Array.isArray(answer?.spotIds) ? answer.spotIds : [];
  const spotId = spotIds.length === 1 ? spotIds[0] : null;
  return { songId: SONG_BY_ID.has(songId) ? songId : null, memberId: MEMBER_BY_ID.has(memberId) ? memberId : null, liveId: LIVE_BY_ID.has(liveFromText) ? liveFromText : null, workId: WORK_IDS.has(workFromText) ? workFromText : null, date: typeof date === "string" && DATE_TEXT.test(date) ? date : null, spotId: SPOT_BY_ID.has(spotId) ? spotId : null, seichiQuery: answer?.seichiQuery ?? null, seichiArea: PREFECTURES.includes(answer?.seichiArea) ? answer.seichiArea : null };
}
// 「21枚目のシングル」「1stアルバム」「19枚目のCD」→ single-21 / album-01 / single-19（データにある作品だけ）
function workIdOfText(text) {
  const m = /(\d{1,2})\s*(?:枚目|st|nd|rd|th)(?:の)?(シングル|アルバム|CD)/i.exec(String(text ?? "").normalize("NFKC"));
  if (!m) return null;
  const id = `${/アルバム/.test(m[2]) ? "album" : "single"}-${String(Number(m[1])).padStart(2, "0")}`;
  return WORK_IDS.has(id) ? id : null;
}
// 次に来る誕生日（今日より後のいちばん近い日）
function nextBirthday(memberId, today) {
  const birthday = MEMBER_BY_ID.get(memberId)?.birthday;
  if (!birthday || !DATE_TEXT.test(today ?? "")) return null;
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${birthday.slice(5)}`;
  return thisYear >= today ? thisYear : `${year + 1}-${birthday.slice(5)}`;
}

function makeAction(screen, params, label) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== ""));
  return { type: "open", screen, params: clean, label };
}

const songTitle = (songId) => SONG_BY_ID.get(songId)?.title ?? "";
const memberName = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? "";
const liveTitle = (liveId) => LIVE_BY_ID.get(liveId)?.title ?? "";

// 画面ごとの案内を1つ作る（作れなければ null）
function actionFor(screen, entities, rawText, today = null) {
  const { songId, memberId, liveId, workId, date, spotId, seichiQuery, seichiArea } = entities;
  switch (screen) {
    case "call":
      return songId ? makeAction("call", { songId }, `「${songTitle(songId)}」のコール表を開く`) : null;
    case "mvBook":
      return songId && MV_SONG_IDS.has(songId) ? makeAction("mvBook", { songId, workId: SONG_BY_ID.get(songId)?.workId ?? null }, `MV図鑑で「${songTitle(songId)}」を見る`) : null;
    case "seichiSearch": {
      // 答えが聖地を1か所に決めていれば、その場所。「〇〇の近く」の答えなら、その言葉でさがす
      if (spotId && !/近く|周辺|付近|あたり|一覧|探|さが/.test(rawText)) return makeAction("seichiSpot", { spotId }, `聖地「${SPOT_BY_ID.get(spotId).name.replace(/（.*?）/g, "")}」を開く`);
      // 【v438 I-07】「東京の近く」：答えが都道府県で探したときは、その都道府県で絞る（名前に「東京」が入る千葉県の場所を出さない）
      if (seichiArea && countSpots({ area: seichiArea })) return makeAction("seichiSearch", { area: seichiArea }, `${seichiArea}の聖地をさがす`);
      if (seichiQuery && countSpots({ query: seichiQuery })) return makeAction("seichiSearch", { query: seichiQuery }, `「${seichiQuery}」の聖地をさがす`);
      const spot = readSeichiSpot(rawText);
      if (spot) return makeAction("seichiSpot", { spotId: spot.spotId }, `聖地「${spot.name.replace(/（.*?）/g, "")}」を開く`);
      const place = readSeichiPlace(rawText);
      if (place) return makeAction("seichiSearch", place.area ? { area: place.area } : { query: place.query }, `${place.label}の聖地をさがす`);
      // 【v438 I-07】場所の名前が無い「近くの聖地」「この辺のロケ地」：近くの聖地の一覧を開く案内（質問AI は現在地を使わない・送らない）
      if (NEAR_HERE.test(rawText)) return makeAction("seichiSearch", { near: true }, "近くの聖地の一覧を開く");
      // 曲の MV の撮影地を聞いているときは、MV 図鑑（その曲の場面と場所）
      if (songId && MV_SONG_IDS.has(songId)) return makeAction("mvBook", { songId, workId: SONG_BY_ID.get(songId)?.workId ?? null }, `MV図鑑で「${songTitle(songId)}」の撮影地を見る`);
      // メンバーのゆかりの聖地（「大場花菜の聖地」）：そのメンバーで絞ったさがす
      if (memberId && countSpots({ memberId })) return makeAction("seichiSearch", { memberId }, `${memberName(memberId)}の聖地をさがす`);
      return null;
    }
    case "memberActivities":
      return memberId ? makeAction("memberActivities", { memberId }, `${memberName(memberId)}の個人活動を見る`) : null;
    case "member":
      return memberId ? makeAction("member", { memberId }, `${memberName(memberId)}のページを開く`) : null;
    case "photoStudio": {
      // 聖地（ロケ地）の写真：その場所のカード（答えが1か所に決めたとき、または曲の撮影地が1か所のとき）
      const placeAsked = /ロケ地|聖地|撮影(地|場所)/.test(rawText);
      const songSpots = placeAsked && songId ? [...SPOT_BY_ID.values()].filter((spot) => spot.songIds.includes(songId)) : [];
      const cardSpot = placeAsked ? (spotId ?? (songSpots.length === 1 ? songSpots[0].spotId : null)) : null;
      if (cardSpot && !liveId) return makeAction("photoStudio", { spotId: cardSpot, template: "seichi-card" }, "フォトスタジオで聖地の写真をカードにする");
      return makeAction("photoStudio", { liveId, songId: liveId ? null : songId, memberId: liveId || songId ? null : memberId, template: liveId ? "live-card" : null }, liveId ? "フォトスタジオで思い出を残す" : "フォトスタジオを開く");
    }
    case "liveHistory":
      return liveId ? makeAction("liveHistory", { liveId }, `「${liveTitle(liveId)}」の記録を見る`) : null;
    case "cd": {
      const work = workId ?? (songId ? SONG_BY_ID.get(songId)?.workId : null);
      if (!work || !WORK_IDS.has(work)) return null;
      return makeAction("cd", { workId: work, view: /特典|TYPE|初回/.test(rawText) ? "bonus" : null }, /特典|TYPE|初回/.test(rawText) ? "特典映像図鑑で見る" : "CDのページを開く");
    }
    case "calendar": {
      // 誕生日をカレンダーで：次に来る誕生日の日。ライブ：その初日
      const birthday = memberId && /誕生日|バースデー/.test(rawText) ? nextBirthday(memberId, today) : null;
      const liveDate = !birthday && !date && liveId ? LIVE_BY_ID.get(liveId)?.startDate ?? null : null;
      return makeAction("calendar", { date: birthday ?? date ?? liveDate, memberId: birthday ? null : memberId }, "カレンダーで見る");
    }
    case "song":
      if (!songId && workId) return makeAction("cd", { workId }, "CDのページを開く");
      return songId ? makeAction("song", { songId }, `曲の一覧で「${songTitle(songId)}」を見る`) : null;
    default:
      return null;
  }
}

// 答えに足す案内（最大2つ）。質問が画面での操作を求めていないとき・答えが決まらなかったときは空
export function buildQaActions(answer, { question = "", parsed = null, before = null, today = null } = {}) {
  if (!answer || answer.status !== ANSWERED || NO_ACTION_INTENTS.has(answer.intent)) return [];
  // 案内の言葉と指す言葉（この曲・このライブ）は、聞かれたそのままの質問で読む（言い換え・続きの読み直しのあとの文では指す言葉が消える）
  const text = String(question || parsed?.raw || "").normalize("NFKC");
  const intent = readNavigationIntent(text);
  if (!intent.screens.length) return [];
  const entities = entitiesOfAnswer(answer, { parsed, before, question: text });
  const actions = [];
  for (const screen of intent.screens) {
    const action = actionFor(screen, entities, text, today);
    if (action && isValidQaAction(action) && !actions.some((item) => item.screen === action.screen && JSON.stringify(item.params) === JSON.stringify(action.params))) actions.push(action);
    if (actions.length >= QA_MAX_ACTIONS) break;
  }
  return actions;
}

// ---- 5. 画面の案内だけを求める質問（「Be Selfishのコールを覚えたい」「幕張周辺の聖地」）の答え ----
// ふつうの答えがその画面の中身に答えていないときだけ使う（qaEngine が呼ぶ）。答えを作れなければ null
// 画面ごとに、ふつうの答えがもう中身に答えている答えの種類（これなら答えはそのまま、案内だけ足す）
const ANSWER_COVERS = {
  mvBook: /^mv/,
  seichiSearch: /^mv(Place)?$|^seichi/,
  memberActivities: /^member(Activit|Radio|Drama|Tv|Commercials|Record)|activity|production|programCast|regulars/,
  member: /^member|^age|birthday|height|zodiac|bloodType/,
  liveHistory: /^setlist|^show|^live|songPerformances|firstLive|firstOneMan|graduationConcert|tourStartEnd|anniversaryLive/,
  cd: /bonus|^type|tracks|work|single|album|release|sales/,
  calendar: /calendar|^event|birthdays|dateEvents|activitySchedule|countdown/,
  song: /^song|center|release|work|unitSongs|tracks/,
};
// 【R25】案内のほかに事実も聞いている質問（「〜って聖地なの？ページ見たい」「〜のロケ地って公式に発表された場所なの？」）：
// 画面を求める言い方を外しても、聞きたいこと（何・どこ・いつ・誰・ある？・なの？）が残るか
const NAV_PHRASES = [
  WANT_PATTERN,
  /(ページ|画面|図鑑|一覧|記録|カレンダー|地図|コール表)(って|は|を|で|に|が)?(ある|あります|ありますか|見(たい|せて|られる|れる)|開(いて|きたい|ける)|行きたい)[？?]?/g,
  /どこで(見|確認|チェック|でき|わかる|分かる)[^、。？?]*/g,
];
const FACT_ASK = /何|なに|なん(て|の|で|曲|県|か所|人|回)|どこ|どれ|どっち|どちら|いつ|誰|だれ|いくつ|ある[？?]|あるの|あった[？?]|なの[？?]|なんだ|ですか|[るたい]の[？?]|って[？?]|か[？?]$|教えて|知りたい|(て(い)?る|た|る|い|だ|かな|っけ)[？?]\s*$/;
// 【R27】「その曲のMVの撮影場所は？」「公開日は？」：事実の名詞＋「は？」で終わる質問も、事実を聞いている
const FACT_NOUN_ASK = /(撮影場所|撮影地|ロケ地|場所|会場|日付|日にち|公開日|発売日|センター|出身|誕生日|血液型|身長)(は|って)[？?]*$/;
export function asksFactBeyondNavigation(rawText) {
  let text = String(rawText ?? "").normalize("NFKC");
  NAV_PHRASES.forEach((pattern) => (text = text.replace(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`), " ")));
  return FACT_ASK.test(text) || FACT_NOUN_ASK.test(text.trim());
}
export function answerNavigationRequest(question, base, { parsed = null, before = null, today = null } = {}) {
  const text = String(question || parsed?.raw || "").normalize("NFKC");
  const intent = readNavigationIntent(text);
  if (!intent.screens.length) return null;
  // 【R25】事実も聞いている質問で、ふつうの答えが答えを出しているときは、答えの文をそのまま残す（案内のボタンは buildQaActions で足す）
  if (base?.status === ANSWERED && base.intent !== "unknown" && asksFactBeyondNavigation(text)) return null;
  // 【R26】状態・確かさを答えた答え（「公式に発表された場所？」に「推定の情報です」）は、案内の文で置きかえない（案内のボタンは足す）
  if (base?.status === ANSWERED && /^(recordStatus|status)/.test(base.intent ?? "")) return null;
  if (base && NO_ACTION_INTENTS.has(base.intent) && base.intent !== "unknown" && base.intent !== "typo") return null;
  // 確かめる答え・「登録されていません」の答え（データが無いと伝える答え）は、そのまま（案内の文で置きかえない）
  // 【R25】ただし、条件を読めずに止めた答え（partialCondition：答えを出していない）は、案内で答えてよい
  if (base?.status === "candidates" || (base?.status === "notFound" && base.reason !== "partialCondition")) return null;
  const screen = intent.screens[0];
  if (base?.status === ANSWERED && ANSWER_COVERS[screen]?.test(base.intent ?? "")) return null;
  const entities = entitiesOfAnswer(base?.status === ANSWERED ? base : {}, { parsed, before, question: text });
  const action = actionFor(screen, entities, text, today);
  if (!action || !isValidQaAction(action)) return null;
  const lead = navigationText(action, text);
  if (!lead) return null;
  return { intent: "appNavigation", text: lead, actions: [action], screen: action.screen };
}

function navigationText(action, rawText) {
  const p = action.params;
  switch (action.screen) {
    case "call":
      return `「${songTitle(p.songId)}」のコールは、［ライブコール］のコール表で見られます（コール表のデータが無い端末では、曲のページが開きます）。`;
    case "mvBook":
      return `「${songTitle(p.songId)}」の MV は、聖地巡礼の［MV図鑑］で、場面と撮影地・公式の動画を見られます。`;
    case "seichiSpot": {
      const spot = SPOT_BY_ID.get(p.spotId);
      return `「${spot.name}」（${spot.prefecture}${spot.city}）は、聖地巡礼に登録されています。`;
    }
    case "seichiSearch": {
      // 【v441 答えを短く】最初の1文だけを見せ、写真・距離・現在地の扱いは［詳しく見る］へ（js/qaAnswerView.js の QA_SHORT_LEAD_INTENTS）
      if (p.near === true) return "近くの聖地は、［近くの聖地］の一覧で近い順に見られます。一覧は写真つきで、距離は直線です。現在地は、一覧の画面で許可したときだけ使います（質問AI は現在地を使いません・送りません）。";
      const count = countSpots({ query: p.query ?? "", area: p.area ?? "", memberId: p.memberId ?? "" });
      const where = p.area ? (REGIONS.includes(p.area) ? `${p.area}地方` : p.area) : p.query ? `「${p.query}」` : `${memberName(p.memberId)}ゆかり`;
      const names = [...SPOT_BY_ID.values()].filter((spot) => (!p.memberId || spot.memberIds.includes(p.memberId)) && (!p.area || spot.prefecture === p.area || regionOf(spot.prefecture) === p.area) && (!p.query || normalize(`${spot.name}${spot.prefecture}${spot.city}`).includes(normalize(p.query)))).slice(0, 3).map((spot) => spot.name.replace(/（.*?）/g, ""));
      return `${where}の聖地は、聖地巡礼に${count}か所あります（${names.join("・")}${count > 3 ? " など" : ""}）。`;
    }
    case "photoStudio":
      if (p.spotId && SPOT_BY_ID.get(p.spotId)) return `「${SPOT_BY_ID.get(p.spotId).name}」で撮った写真は、［推しフォトスタジオ］で場所の名前を入れたカードにできます（写真はこの端末の中だけに保存）。`;
      return p.liveId
        ? `「${liveTitle(p.liveId)}」の思い出は、［推しフォトスタジオ］で、写真にライブの名前と日付を入れて残せます（写真はこの端末の中だけに保存）。`
        : "写真を飾って思い出を残すときは、［推しフォトスタジオ］を使えます（写真はこの端末の中だけに保存）。";
    case "memberActivities":
      return `${memberName(p.memberId)}の個人活動は、メンバーの個人ページの「活動」で見られます。`;
    case "member":
      return `${memberName(p.memberId)}のプロフィールは、メンバーの個人ページで見られます。`;
    case "liveHistory": {
      // 案内の文にも、ライブの日にちと会場を入れる（案内の文で事実を落とさない）
      const live = LIVE_BY_ID.get(p.liveId);
      const fmt = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return `${y}年${m}月${d}日`; };
      const when = live?.startDate ? (live.endDate && live.endDate !== live.startDate ? `${fmt(live.startDate)}〜${fmt(live.endDate)}` : fmt(live.startDate)) : "";
      const where = (live?.venues ?? []).map((venue) => venue.name).filter(Boolean).join("・");
      // 【v450 polish2】画面の見出しの名前で案内する（ライブ一覧の中の「これからのライブ」の欄か、開催した年の欄）
      const year = String(live?.startDate ?? "").slice(0, 4);
      const place = live?.status === "announced" ? "「これからのライブ」の欄" : year ? `「${year}年」の欄` : "過去のライブ";
      return `「${liveTitle(p.liveId)}」（${[when, where].filter(Boolean).join("・")}）の記録（日程・会場・セットリスト）は、［ライブ履歴・セトリ］の「ライブ一覧」の${place}で見られます。`;
    }
    case "cd":
      return p.view === "bonus" ? "その CD の特典映像は、［CD・特典映像図鑑］で見られます。" : `${workTitleOf(p.workId) ? `「${workTitleOf(p.workId)}」` : "その CD"}の収録曲・発売日は、作品のページで見られます。`;
    case "calendar": {
      const [y, m, d] = String(p.date ?? "").split("-").map(Number);
      return p.date ? `${y}年${m}月${d}日の予定は、［＝LOVEカレンダー］で見られます。` : `予定は［＝LOVEカレンダー］で見られます。`;
    }
    case "song":
      return `「${songTitle(p.songId)}」は、収録曲の一覧で見られます。`;
    default:
      return null;
  }
}
