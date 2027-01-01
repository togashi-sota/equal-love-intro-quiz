// 聖地巡礼モードの「計算」を担当するファイル（2026-12-03新設）。DOM に触れない（テストしやすくするため）。
//
// 担当すること：
// ・スポットと登場（作品）をつないだ「索引」を作る（未確認〈unverified〉は入れない＝通常の地図・一覧に出さない）
// ・検索（スポット名・都道府県・地域・曲名〈表記ゆれ・愛称〉・メンバー名〈愛称〉・作品名・分類）と絞り込み・並べ替え
// ・メンバー別の6つの区分（js/seichiSchema.js の SEICHI_SECTIONS）
// ・距離の計算と表示、GPS チェックインの判定（位置は受け取って計算するだけ。保存しない）
// ・Google マップの URL（API キー不要のリンク方式）・公式動画の再生位置つきリンク
//
// 検索の文字の正規化は、全体検索・歌詞検索と同じ js/searchNormalize.js を使う（質問AI〈qa*.js〉は使わない・変えない）。
import { normalizeSearchText } from "./searchNormalize.js";
import {
  SEICHI_PUBLIC_STATUSES,
  SEICHI_SECTIONS,
  appearanceInSection,
  SEICHI_CATEGORY_LABELS,
  SEICHI_KIND_LABELS,
  SEICHI_GROUP_LABELS,
  SEICHI_STATUS_LABELS,
  PREFECTURES,
  REGIONS,
  regionOfPrefecture,
  distanceMeters,
  isYoutubeVideoUrl,
  postsOfAppearance,
  SEICHI_SNS_PLATFORM_FILTERS,
  SEICHI_SNS_PLATFORM_FILTER_LABELS,
  seichiPlaceRoles,
  heldSpotInfo,
} from "./seichiSchema.js";
// 【v437 海外】海外の場所（国内と同じデータ・同じ画面に入る。CONTRACTS D）
import { isOverseasSpot, isWideAreaSpot, countryNameOf, countryOf, overseasSearchTerms, isInsideBounds, SEICHI_COUNTRIES, SEICHI_DOMESTIC_COUNTRY, SEICHI_PLACE_LEVEL_LABELS } from "./seichiOverseas.js";

export { distanceMeters };

// グループの呼び方（検索だけに使う。完全一致）
const GROUP_SEARCH_ALIASES = {
  "equal-love": ["＝LOVE", "イコラブ", "イコールラブ", "equallove", "=love"],
  "not-equal-me": ["≠ME", "ノイミー", "ノットイコールミー", "notequalme"],
  "nearly-equal-joy": ["≒JOY", "ニアジョイ", "ニアリーイコールジョイ", "nearlyequaljoy"],
};

const norm = (text) => normalizeSearchText(text ?? "");

// 検索語を空白（半角・全角）で区切り、正規化する。空の語は捨てる
export function splitSearchTokens(query) {
  return String(query ?? "")
    .split(/[\s　]+/)
    .map(norm)
    .filter((token) => token.length > 0);
}

// ---- 索引 ----

// メンバーの検索語：名前・読みは部分一致、愛称は完全一致（短い愛称が別の人に当たりすぎないように。曲の別名と同じ考え方）
function buildMemberTerms(member, profile) {
  const partial = [member.name, member.reading].filter(Boolean).map(norm);
  const exact = (profile?.nicknames ?? []).map((nickname) => norm(nickname.text)).filter(Boolean);
  return { partial, exact };
}

// 曲の検索語：曲名・読みは部分一致、別名（searchAliases）は完全一致（js/songSearch.js と同じ決まり）
function buildSongTerms(song) {
  const partial = [song.title, song.searchReading].filter(Boolean).map(norm);
  const exact = (song.searchAliases ?? [])
    .flatMap((alias) => (typeof alias === "string" ? [alias] : [alias.text, alias.reading]))
    .filter(Boolean)
    .map(norm);
  return { partial, exact };
}

// 【v440 SNS】投稿の場所ごとの検索の言葉（部分一致）。X は1文字なので、ここではなく完全一致で足す
const SNS_PLATFORM_SEARCH_WORDS = {
  instagram: ["Instagram", "インスタグラム", "インスタ"],
  x: ["Twitter", "ツイッター", "ツイート"],
  tiktok: ["TikTok", "ティックトック", "ティクトク"], // 【v442 tiktok-sns】
  blog: ["ブログ"],
};

// data：{ spots, appearances, songs, members, profiles, lives, today, held }（songs 以下は無くても動く）
//   today：日本時間の今日（YYYY-MM-DD）。場所の種類の「これからの予定」に使う（省略すると今の時刻から）
// 戻り値：{ entries（画面に出してよいスポット）, byId, hiddenCount, heldById, members, songsById, membersById, livesById }
//   heldById：【v463 seichi11】一覧から外した場所（held＝js/data/seichiHeldSpots.js の表。データに残った公開でない場所も）の名前と説明だけ
//   （js/seichiSchema.js heldSpotInfo）。すでに「行った」「行きたい」に入れた人の記録の画面で、場所の名前を出すために使う（地図・一覧・検索には出さない）
export function buildSeichiIndex({ spots = [], appearances = [], songs = [], members = [], profiles = [], lives = [], today = null, held = [] } = {}) {
  const todayText = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const membersById = new Map(members.map((member) => [member.id, member]));
  const livesById = new Map(lives.map((live) => [live.id, live]));
  const profileByMember = new Map(profiles.map((profile) => [profile.memberId, profile]));
  const memberTerms = new Map(members.map((member) => [member.id, buildMemberTerms(member, profileByMember.get(member.id))]));
  const songTerms = new Map(songs.map((song) => [song.id, buildSongTerms(song)]));

  const appearancesBySpot = new Map();
  appearances.forEach((item) => {
    if (!item || !SEICHI_PUBLIC_STATUSES.includes(item.status)) return; // 未確認の登場は出さない
    if (!appearancesBySpot.has(item.spotId)) appearancesBySpot.set(item.spotId, []);
    appearancesBySpot.get(item.spotId).push(item);
  });

  const entries = [];
  const heldById = new Map();
  let hiddenCount = 0;
  spots.forEach((spot) => {
    if (!spot || !SEICHI_PUBLIC_STATUSES.includes(spot.status)) {
      hiddenCount += 1;
      const held = heldSpotInfo(spot);
      if (held) heldById.set(held.spotId, held);
      return;
    }
    // 登場は新しい順（日付の無いものは後ろ）
    const spotAppearances = [...(appearancesBySpot.get(spot.spotId) ?? [])].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
    const memberIds = new Set(spotAppearances.flatMap((item) => item.memberIds ?? []));
    const songIds = new Set(spotAppearances.flatMap((item) => item.songIds ?? []));
    const kinds = new Set(spotAppearances.map((item) => item.kind));
    // 【v440 SNS】この場所の登場に付いた投稿の場所（instagram・x・blog など。post と posts の両方）
    const platforms = new Set(spotAppearances.flatMap((item) => postsOfAppearance(item).map((post) => post.platform)));
    // 地図にピンを出すか：位置が分かっていて、訪問をおすすめしない場所（no-visit：結婚式場・会員制の施設・学校の構内など、
    // 一般の人が自由に入れるとは限らない場所）ではないとき（2026-12-03 本人の方針：訪問を促すピン・行き方を出さない。作品との関係は残す）
    const located = spot.visit !== "no-visit" && spot.precision !== "unknown" && Number.isFinite(spot.lat) && Number.isFinite(spot.lng);
    const region = regionOfPrefecture(spot.prefecture);
    // 【v437 海外】海外の場所：国（コード・日本語の名前）。広い範囲の情報（島・都市・国まで）は地図にピンを出さない（located は false のまま）
    const overseas = isOverseasSpot(spot);
    const country = overseas ? spot.country : null;
    const countryName = overseas ? countryNameOf(spot) : null;

    // 部分一致で探す文字（正規化済み）
    const partial = [
      spot.name,
      spot.prefecture,
      spot.city,
      spot.address,
      region,
      SEICHI_CATEGORY_LABELS[spot.category],
      ...spot.groups.map((group) => SEICHI_GROUP_LABELS[group]),
      ...spotAppearances.flatMap((item) => [item.title, item.scene, SEICHI_KIND_LABELS[item.kind], item.post?.author, livesById.get(item.liveId)?.title]),
      ...SEICHI_SECTIONS.filter((section) => sectionMatches(section, spot, spotAppearances)).map((section) => section.label),
      // 【v444 filters】区分の名前を「MV・写真集の撮影地」に変えたので、前の名前（MV撮影地）でも見つかるように
      ...(SEICHI_SECTIONS.some((section) => section.id === "mv" && sectionMatches(section, spot, spotAppearances)) ? ["MV撮影地"] : []),
      // 【v437 海外】国名・現地の名前・「海外」でも見つかる（国内の場所の検索の言葉は変えない）
      // 【v439】英語の都市名・国名（Taipei・Seoul・Cebu・USA など）も（js/seichiOverseas.js の overseasSearchTerms）
      ...(overseas ? ["海外", countryName, spot.localName, ...overseasSearchTerms(spot)] : []),
      // 【v440 SNS】投稿の場所の名前（Instagram・インスタ・Twitter・ブログ）でも見つかる。1文字の「X」は下の完全一致だけ
      ...[...platforms].flatMap((platform) => SNS_PLATFORM_SEARCH_WORDS[platform] ?? []),
    ]
      .filter(Boolean)
      .map(norm);
    const exact = spot.groups.flatMap((group) => (GROUP_SEARCH_ALIASES[group] ?? []).map(norm));
    if (platforms.has("x")) exact.push(norm("X"));
    [...memberIds].forEach((id) => {
      const terms = memberTerms.get(id);
      if (terms) {
        partial.push(...terms.partial);
        exact.push(...terms.exact);
      }
    });
    [...songIds].forEach((id) => {
      const terms = songTerms.get(id);
      if (terms) {
        partial.push(...terms.partial);
        exact.push(...terms.exact);
      }
    });

    entries.push({
      id: spot.spotId,
      spot,
      appearances: spotAppearances,
      memberIds,
      songIds,
      kinds,
      platforms,
      located,
      region,
      overseas,
      country,
      countryName,
      wideArea: isWideAreaSpot(spot),
      latestDate: spotAppearances.find((item) => item.date)?.date ?? null,
      // 【v461 seichi10】いちばん新しく「アプリのデータに入った日」（場所か登場の addedOn の新しい方。無ければ null＝日付を作らない）
      latestAddedOn: latestAddedOnOf(spot, spotAppearances),
      // 同じ日に2つの版が出たとき（例：12/23 の v460 と v461）に新しい版を先にするための版の番号（無ければ 0）
      latestAddedIn: latestAddedInOf(spot, spotAppearances),
      // 【v463 seichi11】何の場所か（訪れた場所・撮影地・ライブ・イベントの会場・これからの予定・コラボ・展示の会場）。1つの場所に2つ以上もある
      roles: seichiPlaceRoles(spot, spotAppearances, { today: todayText, livesById }),
      search: { partial, exact: new Set(exact) },
    });
  });

  // 外した場所の表（公開の場所と同じ spotId の行は使わない＝一覧に戻した場所は一覧の方を出す）
  const shownIds = new Set(entries.map((entry) => entry.id));
  (Array.isArray(held) ? held : []).forEach((row) => {
    const info = heldSpotInfo(row);
    if (info && !shownIds.has(info.spotId) && !heldById.has(info.spotId)) heldById.set(info.spotId, info);
  });

  return {
    entries,
    byId: new Map(entries.map((entry) => [entry.id, entry])),
    hiddenCount,
    heldById,
    members,
    songsById,
    membersById,
    livesById,
  };
}

// 【v461 seichi10】場所と、その場所の登場の addedOn（アプリのデータに入った日・YYYY-MM-DD）のうち新しい方。どれにも無ければ null
export function latestAddedOnOf(spot, appearances = []) {
  // 古い Safari（15.4 より前）にも合わせて .at() を使わない（v461 統合）
  const days = [spot?.addedOn, ...appearances.map((item) => item?.addedOn)]
    .filter((value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort();
  return days.length ? days[days.length - 1] : null;
}

// 【v461 seichi10】場所と登場の addedIn（vNNN）のうち新しい版の番号。無ければ 0
export function latestAddedInOf(spot, appearances = []) {
  return Math.max(0, ...[spot?.addedIn, ...appearances.map((item) => item?.addedIn)].map((value) => Number(/^v(\d+)$/.exec(String(value ?? ""))?.[1] ?? 0)));
}

// その区分に入るか（appearances を絞ってから呼ぶと「そのメンバーの」区分になる）
function sectionMatches(section, spot, appearances) {
  // 【v438 E1】撮影協力だけ・取材の訪問だけの登場は「MV撮影地」に入れない（appearanceInSection）
  if (section.kinds.length > 0 && appearances.some((item) => appearanceInSection(section, item))) return true;
  return section.categories.includes(spot.category);
}

// メンバーに関係する登場だけ（includeGroupWide：メンバーの指定が無い〈グループ全体の〉登場も入れるか）
export function appearancesForMember(entry, memberId, includeGroupWide = false) {
  if (!memberId) return entry.appearances;
  return entry.appearances.filter((item) => (item.memberIds ?? []).includes(memberId) || (includeGroupWide && (item.memberIds ?? []).length === 0));
}

// スポットが入る区分の id（memberId があれば、そのメンバーの登場だけで決める。関係が無ければ空）
export function sectionIdsOf(entry, memberId = null, includeGroupWide = false) {
  const relevant = appearancesForMember(entry, memberId, includeGroupWide);
  if (memberId && relevant.length === 0) return [];
  return SEICHI_SECTIONS.filter((section) => sectionMatches(section, entry.spot, relevant)).map((section) => section.id);
}

// 【v440 SNS】その場所に、選んだ SNS（instagram・x・【v442】tiktok）の投稿があるか（memberId があれば、そのメンバーの登場だけで見る）
// 【v440 R-15】「投稿のリンクがある」場所だけにする。前は投稿の URL が無い（報道の記事でだけ確かめた）場所も入り、
//   ［Instagram］で絞っても［Instagram の投稿を見る］が無い場所があった（Instagram 13 か所中 5・X 22 か所中 3）。
//   URL の無い場所は［すべての SNS］に出る（詳細には「投稿の URL は確認できませんでした」と出す。v443）
export function entryHasSnsPlatform(entry, platform, memberId = null, includeGroupWide = false) {
  if (!platform || platform === "all") return true;
  return appearancesForMember(entry, memberId, includeGroupWide).some((item) => postsOfAppearance(item).some((post) => post.platform === platform && Boolean(post.url)));
}

// 【v442 seichi-features】選べる SNS（instagram・x・…）のどれかの投稿（リンクあり）があるか。SNS の種類を足しても［すべての SNS］がそれぞれ以上になる
export function entryHasAnySnsPlatform(entry, memberId = null, includeGroupWide = false) {
  return SEICHI_SNS_PLATFORM_FILTERS.some((platform) => platform !== "all" && entryHasSnsPlatform(entry, platform, memberId, includeGroupWide));
}

// 【v442 seichi-features】その場所が、選んだ SNS の一覧に出た理由になる登場（その SNS の投稿のリンクがある登場）。無ければ空
export function snsPlatformAppearances(entry, platform, memberId = null, includeGroupWide = false) {
  if (!platform || platform === "all") return [];
  return appearancesForMember(entry, memberId, includeGroupWide).filter((item) => postsOfAppearance(item).some((post) => post.platform === platform && Boolean(post.url)));
}

// 【v440 SNS】SNS の投稿へのリンクの件数。【v447 seichi】区分とは別の条件にしたので、今の条件（区分を含む）のまま、SNS の条件だけを変えて数える
//   all … 今の条件の場所（SNS の条件なし）／instagram・x・tiktok … そのうち、その SNS の投稿へのリンクがある場所／linked … どれかの SNS の投稿へのリンクがある場所
export function snsPlatformCounts(index, filters = DEFAULT_SEICHI_FILTERS, state = null) {
  const base = { ...DEFAULT_SEICHI_FILTERS, ...filters, snsPlatform: "all", snsPlatforms: [] };
  const platforms = SEICHI_SNS_PLATFORM_FILTERS.filter((platform) => platform !== "all");
  return {
    ...Object.fromEntries(SEICHI_SNS_PLATFORM_FILTERS.map((platform) => [platform, filterSeichiEntries(index, { ...base, snsPlatforms: platform === "all" ? [] : [platform] }, state).length])),
    linked: filterSeichiEntries(index, { ...base, snsPlatforms: platforms }, state).length,
  };
}

// 【v444 filters】選んでいる区分（配列。空＝すべて）。新しい形 sections と、前の形 section（"mv" などの1つ・"all"）の両方を読む
export function selectedSeichiSections(filters) {
  const ids = SEICHI_SECTIONS.map((section) => section.id);
  const raw = Array.isArray(filters?.sections) && filters.sections.length > 0 ? filters.sections : filters?.section && filters.section !== "all" ? [filters.section] : [];
  return ids.filter((id) => raw.includes(id)); // 決まった順・重複なし・知らない値は捨てる
}

// 【v444 filters】選んでいる SNS（配列。空＝指定なし）。前の形 snsPlatform も読む
// 【v447 seichi】区分とは別の条件にした（どの区分を選んでいても効く。区分と「かつ」）。前は本人SNS・訪問地を選んでいるときだけ効き、
//   ライブ会場の公式 TikTok・MV の公式 Instagram・番組の公式 X の投稿があるだけの場所（47 か所）まで「本人SNS・訪問地」に入っていた
//   （本人の指示 2026-12-14：公式の活動の会場と、本人の SNS の訪問地の分類を混同しない）
export function selectedSeichiSnsPlatforms(filters) {
  const allowed = SEICHI_SNS_PLATFORM_FILTERS.filter((platform) => platform !== "all");
  const raw = Array.isArray(filters?.snsPlatforms) && filters.snsPlatforms.length > 0 ? filters.snsPlatforms : filters?.snsPlatform && filters.snsPlatform !== "all" ? [filters.snsPlatform] : [];
  return allowed.filter((platform) => raw.includes(platform));
}

// 【v444 filters】その場所が、選んだ区分のどれかに当たるか（同じ分類の中は「または」）
// 【v447 seichi】本人SNS・訪問地も、ほかの区分と同じに「その区分の登場（本人の SNS・ブログ・取材の記事）がある場所」だけ。
//   SNS の投稿へのリンクの条件は entryMatchesSnsPlatforms（区分とは別）
function entryInSelectedSections(entry, f, sections) {
  if (sections.length === 0) return true;
  const own = sectionIdsOf(entry, f.memberId || null, f.includeGroupWide);
  return sections.some((id) => own.includes(id));
}

// 【v447 seichi】選んだ SNS のどれかの投稿へのリンクがある場所か（公式・本人・お店などの投稿。区分は問わない）。選んでいなければ全部 true
function entryMatchesSnsPlatforms(entry, f, platforms) {
  if (platforms.length === 0) return true;
  return platforms.some((platform) => entryHasSnsPlatform(entry, platform, f.memberId || null, f.includeGroupWide));
}

// ---- 検索・絞り込み・並べ替え ----

// 1つの語が当たるか：部分一致の文字のどれかに含まれる、または完全一致の語と同じ
function tokenMatches(entry, token) {
  if (entry.search.exact.has(token)) return true;
  return entry.search.partial.some((text) => text.includes(token));
}

export function matchesQuery(entry, query) {
  const tokens = Array.isArray(query) ? query : splitSearchTokens(query);
  return tokens.every((token) => tokenMatches(entry, token));
}

// 絞り込みの初期値
export const DEFAULT_SEICHI_FILTERS = Object.freeze({
  query: "",
  section: "all", // all ／ SEICHI_SECTIONS の id
  memberId: "", // "" ＝ 全員
  includeGroupWide: false,
  prefecture: "", // "" ＝ 全国
  region: "",
  state: "all", // all ／ wish（行きたい）／ visited（巡礼済み）／ unvisited（未訪問）
  status: "all", // all ／ confirmed ／ fan-probable
  sort: "north", // north（北から）／ new（新しい作品から）／ added（【v461】最近追加した順）／ near（近い順：origin が要る）
  // 【2026-12-03 UX v2】「作品から探す」で選んだ作品（workKeyOf の値）。保存はしない（その場の絞り込みだけ）
  workKey: "",
  // 【2026-12-03 UX v2】MV 図鑑の「この作品の撮影地を地図で見る」：決まった場所だけ（spotIds）と、その説明（帯に出す）。保存はしない
  spotIds: Object.freeze([]),
  spotSetLabel: "",
  // 【v437 海外】国内・海外（all ／ domestic ／ overseas）と、海外の国（ISO の2文字。"" ＝ すべての国）。保存はしない
  scope: "all",
  country: "",
  // 【v440 SNS】投稿の場所（all ／ instagram ／ x ／【v442】tiktok）。【v447】区分とは別の条件（どの区分でも効く）。保存はしない
  //   【v444】前の形（1つだけ）。読むだけ。新しい画面は snsPlatforms に書く
  snsPlatform: "all",
  // 【v444 filters】区分の複数選択（空＝すべて）。同じ分類の中は「または」、ほかの条件とは「かつ」。section（前の形）も読む
  sections: Object.freeze([]),
  // 【v444 filters】SNS の投稿へのリンクで絞る（複数選択・空＝指定なし。【v447】区分とは別の条件で「かつ」）
  snsPlatforms: Object.freeze([]),
});

// 作品（登場）のまとまりの鍵：groupByWork と同じ考え方（ライブは公演の id、それ以外は種類と題名）
export function workKeyOf(item) {
  return `${item.kind}|${item.liveId ?? item.title}`;
}

// 保存された絞り込み（localStorage など）が壊れていても、使える値だけを取り出す
export function sanitizeSeichiFilters(raw, { memberIds = [] } = {}) {
  const value = raw && typeof raw === "object" ? raw : {};
  const pick = (key, allowed) => (allowed.includes(value[key]) ? value[key] : DEFAULT_SEICHI_FILTERS[key]);
  return {
    query: typeof value.query === "string" ? value.query.slice(0, 100) : "",
    // 【v444 filters】区分は配列の sections に入れる（前の形 section："mv" なども読んで移す）。section は "all" に
    section: "all",
    sections: selectedSeichiSections(value),
    memberId: memberIds.includes(value.memberId) ? value.memberId : "",
    includeGroupWide: value.includeGroupWide === true,
    prefecture: PREFECTURES.includes(value.prefecture) ? value.prefecture : "",
    region: REGIONS.includes(value.region) ? value.region : "",
    state: pick("state", ["all", "wish", "visited", "unvisited"]),
    status: pick("status", ["all", "confirmed", "fan-probable"]),
    // 近い順は、現在地をその場で取ったときだけ（保存しない）。保存された値からは戻さない
    sort: pick("sort", ["north", "new", "added"]),
    // 作品・場所の組の絞り込みは保存された値からは戻さない（開き直したら、いつも全部から）
    workKey: "",
    spotIds: [],
    spotSetLabel: "",
    // 【v437 海外】国内・海外の絞り込みも、保存された値からは戻さない（開いたら、いつも「すべて」から）
    scope: "all",
    country: "",
    snsPlatform: "all",
    snsPlatforms: [],
  };
}

// state：{ isWished(spotId), isVisited(spotId) }（js/seichiStore.js）。origin：{ lat, lng }（近い順のときだけ。保存しない）
export function filterSeichiEntries(index, filters = DEFAULT_SEICHI_FILTERS, state = null, origin = null) {
  const f = { ...DEFAULT_SEICHI_FILTERS, ...filters };
  const tokens = splitSearchTokens(f.query);
  const spotSet = Array.isArray(f.spotIds) && f.spotIds.length > 0 ? new Set(f.spotIds) : null;
  const sections = selectedSeichiSections(f);
  const platforms = selectedSeichiSnsPlatforms(f);
  const results = index.entries.filter((entry) => {
    if (f.status !== "all" && entry.spot.status !== f.status) return false;
    if (f.prefecture && entry.spot.prefecture !== f.prefecture) return false;
    if (f.region && entry.region !== f.region) return false;
    if (f.memberId && appearancesForMember(entry, f.memberId, f.includeGroupWide).length === 0) return false;
    // 【v444 filters】区分は複数選べる（同じ分類の中は「または」）。本人SNS・訪問地は、SNS を選べば「その SNS の投稿へのリンクがある場所」
    //   （v440 の［Instagram］・v442 の［すべての SNS］＝区分の場所＋どれかの SNS の投稿リンクがある場所、の考え方はそのまま）
    if (!entryInSelectedSections(entry, f, sections)) return false;
    if (!entryMatchesSnsPlatforms(entry, f, platforms)) return false;
    if (f.state === "wish" && !state?.isWished(entry.id)) return false;
    if (f.state === "visited" && !state?.isVisited(entry.id)) return false;
    if (f.state === "unvisited" && state?.isVisited(entry.id)) return false;
    if (f.workKey && !entry.appearances.some((item) => workKeyOf(item) === f.workKey)) return false;
    if (spotSet && !spotSet.has(entry.id)) return false;
    // 【v437 海外】国内・海外・国
    if (f.scope === "domestic" && entry.overseas) return false;
    if ((f.scope === "overseas" || f.country) && !entry.overseas) return false;
    if (f.country && entry.country !== f.country) return false;
    return tokens.length === 0 || matchesQuery(entry, tokens);
  });
  return sortSeichiEntries(results, f.sort, origin);
}

const PREFECTURE_ORDER = new Map(PREFECTURES.map((name, index) => [name, index]));

// 【v445 ui】並べかえの比べ方は1つの Intl.Collator("ja") を使い回す（localeCompare(x, "ja") と同じ順。
//   一覧のチップを押すたびに 500 か所あまりを並べかえるので、比べるたびに比べ方を作る localeCompare は WebKit で重かった）
const JA_COLLATOR = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator("ja") : null;
function compareJa(a, b) {
  return JA_COLLATOR ? JA_COLLATOR.compare(a, b) : String(a).localeCompare(String(b), "ja");
}

// 【v437 海外】北から順：国内（都道府県の順）のあとに海外（国名の順）
function areaOrderCompare(a, b) {
  const overseasA = isOverseasSpot(a.spot);
  const overseasB = isOverseasSpot(b.spot);
  if (overseasA !== overseasB) return overseasA ? 1 : -1;
  if (overseasA) return compareJa(countryNameOf(a.spot), countryNameOf(b.spot));
  return (PREFECTURE_ORDER.get(a.spot.prefecture) ?? 99) - (PREFECTURE_ORDER.get(b.spot.prefecture) ?? 99);
}

export function sortSeichiEntries(entries, sort = "north", origin = null) {
  const byNorth = (a, b) => areaOrderCompare(a, b) || compareJa(a.spot.name, b.spot.name);
  const list = [...entries];
  if (sort === "near" && origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    // 位置の分からないスポットは後ろ（北から順）
    const distance = (entry) => (entry.located ? distanceMeters(origin, entry.spot) : Infinity);
    return list.sort((a, b) => distance(a) - distance(b) || byNorth(a, b));
  }
  if (sort === "new") {
    return list.sort((a, b) => String(b.latestDate ?? "").localeCompare(String(a.latestDate ?? "")) || byNorth(a, b));
  }
  // 【v461 seichi10】最近追加した順：場所か登場が新しくアプリのデータに入った日の新しい順。日付の無い場所は後ろ（北から）
  if (sort === "added") {
    return list.sort((a, b) => String(b.latestAddedOn ?? "").localeCompare(String(a.latestAddedOn ?? "")) || (b.latestAddedIn ?? 0) - (a.latestAddedIn ?? 0) || byNorth(a, b));
  }
  return list.sort(byNorth);
}

// ---- まとめ方（都道府県別・作品別） ----

// 都道府県別：[{ key, label, entries }]（北から順）
// 【v437 海外】海外の場所は国ごと（「海外・フランス（2）」）に、国内のあとに並べる
export function groupByPrefecture(entries) {
  const groups = new Map();
  entries.forEach((entry) => {
    const key = entry.overseas ? `country:${entry.country}` : entry.spot.prefecture;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  });
  return [...groups.entries()]
    .sort((a, b) => areaOrderCompare(a[1][0], b[1][0]))
    .map(([key, list]) => ({ key, label: list[0].overseas ? `海外・${list[0].countryName}（${list.length}）` : `${key}（${list.length}）`, entries: list }));
}

// 作品別：登場（作品）ごと。1つのスポットが複数の作品に入ることがある。新しい作品から
export function groupByWork(entries) {
  const groups = new Map();
  entries.forEach((entry) => {
    entry.appearances.forEach((item) => {
      const key = workKeyOf(item);
      if (!groups.has(key)) groups.set(key, { key, kind: item.kind, title: item.title, date: item.date ?? null, entries: [] });
      const group = groups.get(key);
      if (!group.entries.includes(entry)) group.entries.push(entry);
      if (item.date && (!group.date || item.date > group.date)) group.date = item.date;
    });
  });
  return [...groups.values()]
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.title.localeCompare(b.title, "ja"))
    .map((group) => ({ ...group, label: `${SEICHI_KIND_LABELS[group.kind] ?? ""}｜${group.title}` }));
}

// ---- メンバー別 ----

// 選べるメンバー：現役（出席番号順）→ 卒業メンバー。count は、そのメンバーの名前が登場に書かれているスポットの数（グループ全体は数えない）
export function listSeichiMembers(index) {
  const active = index.members.filter((member) => member.status === "active").sort((a, b) => (a.attendanceNumber ?? 99) - (b.attendanceNumber ?? 99));
  const graduated = index.members.filter((member) => member.status !== "active");
  return [...active, ...graduated].map((member) => ({
    id: member.id,
    name: member.name,
    graduated: member.status !== "active",
    color: member.memberColor?.hex ?? null,
    count: index.entries.filter((entry) => entry.memberIds.has(member.id)).length,
  }));
}

// メンバーの6つの区分：[{ id, label, items: [{ entry, appearances }] }]（区分は必ず6つ全部返す。空の区分は items が空）
export function buildMemberSections(index, memberId, { includeGroupWide = false, entries = null } = {}) {
  const pool = entries ?? index.entries;
  return SEICHI_SECTIONS.map((section) => {
    const items = [];
    pool.forEach((entry) => {
      const relevant = appearancesForMember(entry, memberId, includeGroupWide);
      if (relevant.length === 0) return;
      if (!sectionMatches(section, entry.spot, relevant)) return;
      // 区分に合う登場だけを添える（分類で入った「飲食店・観光地」は、関係する登場を全部）
      const shown = section.kinds.length > 0 && relevant.some((item) => appearanceInSection(section, item)) ? relevant.filter((item) => appearanceInSection(section, item)) : relevant;
      items.push({ entry, appearances: shown });
    });
    return { id: section.id, label: section.label, items: sortSeichiEntries(items.map((item) => item.entry)).map((entry) => items.find((item) => item.entry === entry)) };
  });
}

// ---- 表示用の小さな関数 ----

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 1000) return `約${Math.max(10, Math.round(meters / 10) * 10)}m`;
  if (meters < 100000) return `約${(meters / 1000).toFixed(1)}km`;
  return `約${Math.round(meters / 1000)}km`;
}

// 動画の再生位置の表示（83 → "1:23"、3723 → "1:02:03"）
export function formatVideoTime(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// 公式動画のリンク：再生位置（timeSeconds）が確かめてあり、YouTube の動画のときだけ t= を付ける。それ以外は元の URL のまま
export function buildOfficialVideoUrl(url, timeSeconds) {
  if (typeof url !== "string" || url === "") return null;
  if (!Number.isInteger(timeSeconds) || timeSeconds < 0 || !isYoutubeVideoUrl(url)) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("t", `${timeSeconds}s`);
    return parsed.toString();
  } catch {
    return url;
  }
}

export function statusLabel(status) {
  return SEICHI_STATUS_LABELS[status] ?? "";
}

// ---- Google マップ（API キー不要の URL。https://developers.google.com/maps/documentation/urls/get-started） ----
// 移動時間・経路はアプリでは出さない（Google マップに任せる）。

export const TRAVEL_MODES = [
  { id: "walking", label: "徒歩" },
  { id: "transit", label: "電車・バス" },
  { id: "driving", label: "車" },
];

// Google マップに渡す場所：施設の代表地点で住所があれば「名前＋住所」（施設の案内が出る）、それ以外は座標。
// 位置の詳細が不明・訪問をおすすめしない場所は null（リンクを出さない）
export function googleMapsPlaceOf(spot) {
  if (!spot || spot.visit === "no-visit") return null;
  if (spot.precision === "unknown" || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return null;
  // 【v437 海外】海外の施設は現地の正式名称で探す（Google マップが日本語の名前を知らないことがあるため）
  if (spot.precision === "facility" && spot.address) return `${isOverseasSpot(spot) && spot.localName ? spot.localName : spot.name} ${spot.address}`;
  return `${spot.lat},${spot.lng}`;
}

export function buildGoogleMapsSearchUrl(spot) {
  const place = googleMapsPlaceOf(spot);
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null;
}

// 行き方：出発地は書かない（Google マップがその場の現在地を使う。アプリは現在地を渡さない）
export function buildGoogleMapsDirectionsUrl(spot, travelMode = "transit") {
  const place = googleMapsPlaceOf(spot);
  if (!place) return null;
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "transit";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}&travelmode=${mode}`;
}

// 巡礼ルートのまとめた経路：1か所目を出発地・最後を目的地・間を経由地にする。
// 経由地はスマホの Google マップでは3か所まで（https://developers.google.com/maps/documentation/urls/get-started の waypoints）なので、
// 5か所を超えるときと、電車・バス（経由地が使えない）のときは null（区間ごとのリンクを使う）
export const ROUTE_MAX_SPOTS_FOR_ONE_LINK = 5;
export function buildGoogleMapsRouteUrl(spots, travelMode = "walking") {
  const places = spots.map(googleMapsPlaceOf);
  if (places.length < 2 || places.some((place) => !place)) return null;
  if (places.length > ROUTE_MAX_SPOTS_FOR_ONE_LINK || travelMode === "transit") return null;
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "walking";
  const origin = places[0];
  const destination = places[places.length - 1];
  const waypoints = places.slice(1, -1);
  let url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=${mode}`;
  if (waypoints.length > 0) url += `&waypoints=${waypoints.map(encodeURIComponent).join("%7C")}`;
  return url;
}

// 区間ごと（1→2、2→3 …）の行き方
export function buildGoogleMapsLegUrls(spots, travelMode = "transit") {
  const mode = TRAVEL_MODES.some((item) => item.id === travelMode) ? travelMode : "transit";
  const legs = [];
  for (let i = 0; i < spots.length - 1; i += 1) {
    const from = googleMapsPlaceOf(spots[i]);
    const to = googleMapsPlaceOf(spots[i + 1]);
    legs.push({
      from: spots[i],
      to: spots[i + 1],
      url: from && to ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=${mode}` : null,
    });
  }
  return legs;
}

// ---- GPS チェックイン（位置は受け取って計算するだけ。保存も共有もしない） ----

// これより誤差が大きい位置では判定しない（屋内・電波の弱い所など）
export const CHECKIN_MAX_ACCURACY_METERS = 300;
// 誤差の分だけ広げる上限（誤差が大きいほど「近い」と判定しやすくなりすぎないように）
const CHECKIN_ACCURACY_ALLOWANCE_MAX = 150;
// 広い場所（会場・観光地など）は、代表地点から入口・外周まで離れていることがあるので広げる
const WIDE_CATEGORIES = new Set(["live-venue", "event-venue", "sightseeing", "exhibition", "onsen", "facility"]);

// チェックインできる距離（メートル）：位置の精度とスポットの種類から決める
export function checkInRadiusMeters(spot) {
  const base = spot.precision === "exact" ? 100 : spot.precision === "area" ? 250 : 300;
  return WIDE_CATEGORIES.has(spot.category) ? base + 200 : base;
}

// position：{ lat, lng, accuracy }（Geolocation API の coords から受け取る）
// 戻り値の result：
//   no-location … このスポットは位置の詳細が不明（GPS では確かめられない）
//   inaccurate  … 位置の誤差が大きく、確かめられなかった
//   ok          … 近くにいる（チェックインできる）
//   far         … 離れている
export function judgeCheckIn(spot, position) {
  if (!spot || spot.precision === "unknown" || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return { result: "no-location" };
  const accuracy = Number.isFinite(position?.accuracy) ? position.accuracy : Infinity;
  if (!Number.isFinite(position?.lat) || !Number.isFinite(position?.lng) || accuracy > CHECKIN_MAX_ACCURACY_METERS) {
    return { result: "inaccurate", accuracy };
  }
  const distance = distanceMeters(position, spot);
  const radius = checkInRadiusMeters(spot);
  const allowed = radius + Math.min(accuracy, CHECKIN_ACCURACY_ALLOWANCE_MAX);
  return { result: distance <= allowed ? "ok" : "far", distance, accuracy, radius, allowed };
}

// ======================================================================
// 【2026-12-03 UX v2】画面を分かりやすくするための計算（DOM に触れない）
// ======================================================================

// ---- YouTube の動画のサムネイル ----
// 画像はアプリに入れず、表示するときに YouTube の公式のサムネイルの URL（img.youtube.com）を参照するだけ（js/youtubeThumbnail.js と同じ方針）。
// 動画 ID は、データの url（https://www.youtube.com/watch?v=… の形）からだけ取り出す。推測で作らない・ほかの形の URL からは作らない。
const YOUTUBE_WATCH_HOSTS = new Set(["www.youtube.com", "youtube.com", "m.youtube.com"]);
const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

export function youtubeVideoIdOf(url) {
  if (typeof url !== "string" || url === "") return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !YOUTUBE_WATCH_HOSTS.has(parsed.hostname) || parsed.pathname !== "/watch") return null;
    const id = parsed.searchParams.get("v");
    return id && YOUTUBE_VIDEO_ID_PATTERN.test(id) ? id : null;
  } catch {
    return null;
  }
}

// mqdefault：320×180（16:9・黒い帯なし。一覧の小さな絵）。大きく出す所（詳細のいちばん上など）は hqdefault：480×360
// （上下の黒い帯は、16:9 の枠に object-fit: cover で入れて見えなくする。320px の画像を無理に引き伸ばさないため）
export function youtubeThumbnailUrl(videoId, quality = "mq") {
  if (!YOUTUBE_VIDEO_ID_PATTERN.test(videoId ?? "")) return null;
  return `https://img.youtube.com/vi/${videoId}/${quality === "hq" ? "hqdefault" : "mqdefault"}.jpg`;
}

// 一覧のカード・詳細のいちばん上に出す「この場所が出てくる動画」を1つ選ぶ。
// 順番：再生位置まで確かめた MV → MV → YouTube の企画動画 → そのほか（番組・ラジオの公式動画など）。同じ順位なら新しいもの。
// 戻り値：{ appearance, videoId, url（再生位置つき） } ／ 動画が無ければ null
const VIDEO_KIND_RANK = { mv: 0, youtube: 1 };
export function spotVideosOf(entry) {
  return entry.appearances
    .map((appearance) => ({ appearance, videoId: youtubeVideoIdOf(appearance.url) }))
    .filter((item) => item.videoId)
    .sort((a, b) => {
      const rank = (item) => (item.appearance.kind === "mv" && Number.isInteger(item.appearance.timeSeconds) ? -1 : VIDEO_KIND_RANK[item.appearance.kind] ?? 2);
      return rank(a) - rank(b) || String(b.appearance.date ?? "").localeCompare(String(a.appearance.date ?? ""));
    })
    .map((item) => ({ ...item, url: buildOfficialVideoUrl(item.appearance.url, item.appearance.timeSeconds) }));
}

export function pickSpotVideo(entry) {
  return spotVideosOf(entry)[0] ?? null;
}

// ---- 絞り込みの状態（「絞り込み中：72 / 177か所」と、何で絞っているか） ----

export function isSeichiFilterActive(filters) {
  const f = { ...DEFAULT_SEICHI_FILTERS, ...filters };
  // 【v447 seichi】SNS の投稿へのリンクの条件も（区分とは別の条件になったので、区分なしで TikTok だけでも絞り込み中）
  return Boolean(String(f.query).trim() || selectedSeichiSections(f).length > 0 || selectedSeichiSnsPlatforms(f).length > 0 || f.memberId || f.prefecture || f.region || f.state !== "all" || f.status !== "all" || f.workKey || (Array.isArray(f.spotIds) && f.spotIds.length > 0) || (f.scope && f.scope !== "all") || f.country);
}

// 【v474 seichi 本人の依頼 §8】条件を「外しただけ」の変化か（地図の位置を保つかどうかに使う）。
//   previous・next：絞り込みの条件（ui.filters の形）。並べ方（sort）は地図の範囲に関係しないので比べない。
//   どの項目も「前と同じ」か「初めの値（DEFAULT_SEICHI_FILTERS）に戻った」で、少なくとも1つが戻ったときだけ true。
//   例：「仙台」→ 検索語を消す・メンバーを外す・［条件をすべて外す］は true。条件を足した・別の語に変えた・区分を1つ減らした（まだ選んでいる）は false
export function isSeichiFilterRemovalOnly(previous, next) {
  if (!previous || !next) return false;
  const before = { ...DEFAULT_SEICHI_FILTERS, ...previous };
  const after = { ...DEFAULT_SEICHI_FILTERS, ...next };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  let removed = false;
  for (const key of Object.keys(DEFAULT_SEICHI_FILTERS)) {
    if (key === "sort") continue;
    // 検索語は前後の空白を見ない（isSeichiFilterActive と同じ）
    const a = key === "query" ? String(before.query ?? "").trim() : before[key];
    const b = key === "query" ? String(after.query ?? "").trim() : after[key];
    if (same(a, b)) continue;
    if (same(b, DEFAULT_SEICHI_FILTERS[key])) {
      removed = true;
      continue;
    }
    return false;
  }
  return removed;
}

const STATE_FILTER_LABELS = { wish: "行きたい場所", visited: "行った場所", unvisited: "まだ行っていない場所" };
const STATUS_FILTER_LABELS = { confirmed: "確認済みだけ", "fan-probable": "推定だけ" };

// 絞り込みの条件を、人が読める短い言葉の一覧にする（例：["「野口衣織」", "ライブ・イベント", "関東"]）
export function describeSeichiFilters(filters, index = null) {
  const f = { ...DEFAULT_SEICHI_FILTERS, ...filters };
  const labels = [];
  const query = String(f.query).trim();
  if (query) labels.push(`「${query.length > 24 ? `${query.slice(0, 24)}…` : query}」`);
  if (f.workKey) {
    const title = workTitleOf(index, f.workKey);
    labels.push(title ? `作品：${title}` : "作品");
  }
  if (Array.isArray(f.spotIds) && f.spotIds.length > 0) labels.push(f.spotSetLabel || `選んだ ${f.spotIds.length}か所`);
  if (f.memberId) {
    const name = index?.membersById?.get(f.memberId)?.name;
    labels.push(name ? `メンバー：${name}` : "メンバー");
  }
  // 【v444 filters】複数の区分は1つの札に「または」でつなぐ（同じ分類の中は「または」であることが読んで分かるように）
  const sections = selectedSeichiSections(f);
  const platforms = selectedSeichiSnsPlatforms(f);
  const platformText = platforms.length > 0 ? `${platforms.map((platform) => SEICHI_SNS_PLATFORM_FILTER_LABELS[platform] ?? "").join("・")} の投稿` : "";
  // 【v447 seichi】SNS の投稿は区分とは別の条件（かつ）になったので、いつも別の札（v446 verify の（ ）付けは要らなくなった）
  if (sections.length > 0) labels.push(sections.map((id) => SEICHI_SECTIONS.find((section) => section.id === id)?.label ?? "").join(" または "));
  if (platformText) labels.push(platformText);
  // 【v437 海外】国内・海外・国
  if (f.country) labels.push(`海外：${countryLabelOf(index, f.country)}`);
  else if (f.scope === "overseas") labels.push("海外");
  else if (f.scope === "domestic") labels.push("国内");
  if (f.region) labels.push(f.region);
  if (f.prefecture) labels.push(f.prefecture);
  if (f.state !== "all") labels.push(STATE_FILTER_LABELS[f.state] ?? "");
  if (f.status !== "all") labels.push(STATUS_FILTER_LABELS[f.status] ?? "");
  return labels.filter(Boolean);
}

// 国のコード → 日本語の名前（データの countryName → 表の名前 → コード）
function countryLabelOf(index, code) {
  const entry = index?.entries?.find((item) => item.country === code);
  return entry?.countryName ?? countryOf(code)?.name ?? code;
}

function workTitleOf(index, workKey) {
  if (!index) return "";
  for (const entry of index.entries) {
    const found = entry.appearances.find((item) => workKeyOf(item) === workKey);
    if (found) return found.liveId ? index.livesById.get(found.liveId)?.title ?? found.title : found.title;
  }
  return "";
}

// ---- 作品から探す ----
// 種類ごとのまとまり（タブ）。MV ／ ライブ・イベント ／ 番組・YouTube ／ そのほか
export const SEICHI_WORK_SHELVES = [
  { id: "mv", label: "MV", kinds: ["mv"] },
  { id: "live", label: "ライブ・イベント", kinds: ["live", "event"] },
  { id: "media", label: "番組・YouTube", kinds: ["youtube", "tv", "radio", "drama"] },
  { id: "other", label: "雑誌・SNS・コラボ", kinds: ["magazine", "sns", "collab", "ad", "exhibition"] },
];

// 戻り値：[{ id, label, works: [{ key, kind, title, date, videoId, url, timeSeconds, count }] }]（作品は新しい順。同じ日付なら題名順）
export function buildWorkShelves(index) {
  const works = new Map();
  index.entries.forEach((entry) => {
    entry.appearances.forEach((item) => {
      const key = workKeyOf(item);
      if (!works.has(key)) {
        const live = item.liveId ? index.livesById.get(item.liveId) : null;
        works.set(key, { key, kind: item.kind, title: live?.title ?? item.title, date: item.date ?? null, videoId: null, url: null, timeSeconds: null, spotIds: new Set() });
      }
      const work = works.get(key);
      work.spotIds.add(entry.id);
      if (item.date && (!work.date || item.date > work.date)) work.date = item.date;
      const videoId = youtubeVideoIdOf(item.url);
      if (videoId && !work.videoId) {
        work.videoId = videoId;
        work.url = item.url;
      }
    });
  });
  const list = [...works.values()]
    .map(({ spotIds, ...work }) => ({ ...work, count: spotIds.size }))
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.title.localeCompare(b.title, "ja"));
  return SEICHI_WORK_SHELVES.map((shelf) => ({ id: shelf.id, label: shelf.label, works: list.filter((work) => shelf.kinds.includes(work.kind)) }));
}

// ---- 検索の例（モードのトップの「例」のチップ。押すと検索欄に入る） ----
export const SEICHI_SEARCH_EXAMPLES = ["野口衣織", "絶対アイドル辞めないで", "横浜アリーナ", "那須", "MV"];

// ---- 初回の使い方（図解）を見たか（端末に覚える。キーは既存の equalLoveSeichi.* にそろえる） ----
export const SEICHI_GUIDE_SEEN_KEY = "equalLoveSeichi.guide.v1";

export function readSeichiGuideSeen(storage) {
  try {
    return storage?.getItem(SEICHI_GUIDE_SEEN_KEY) === "seen";
  } catch {
    // 読めない端末（プライベートブラウズなど）では「見た」ことにする（毎回出してじゃまにならないように。［使い方］からいつでも見られる）
    return true;
  }
}

export function markSeichiGuideSeen(storage) {
  try {
    storage?.setItem(SEICHI_GUIDE_SEEN_KEY, "seen");
    return true;
  } catch {
    return false;
  }
}

// ---- マイ巡礼の数（行きたい・行った・訪問の記録）。画面に出してよい場所だけを数える ----
export function countMyRecords(index, store) {
  const wish = store.wishedSpotIds().filter((id) => index.byId.has(id)).length;
  const visited = store.visitedSpotIds().filter((id) => index.byId.has(id)).length;
  const visits = store.allVisits().filter((visit) => index.byId.has(visit.spotId)).length;
  return { wish, visited, visits };
}

// ---- 【2026-12-03 UX v2 第3段階】場面から探す（再現） ----
// 参考の場面（公式の YouTube の動画、または元の投稿）がある登場を、場面として並べる。
// 絞り込みは、データで正直に分かることだけ：場面の時刻が分かる（timeSeconds）・一般に訪問できる（visit: ok）・種類・確認済み／推定・地域・
// 難しさ（出演記録の recreate.difficulty がある場面だけ）
export const SEICHI_SCENE_KIND_GROUPS = [
  { id: "mv", label: "MV", kinds: ["mv"] },
  { id: "live", label: "ライブ", kinds: ["live", "event"] },
  { id: "tv", label: "番組", kinds: ["tv", "radio", "drama"] },
  { id: "sns", label: "SNS", kinds: ["sns"] },
  { id: "visit", label: "訪問地（YouTube など）", kinds: ["youtube", "collab", "ad", "magazine", "exhibition"] },
];
export const DEFAULT_SCENE_FILTERS = Object.freeze({ timeOnly: false, visitOk: false, kind: "all", status: "all", region: "", difficulty: "all" });

// 【v437 仕上げ】訪問をおすすめしない場所（visit: no-visit。学校の構内・結婚式場など）。
// 詳細の注意は「訪問・撮影はしないでください」なので、その場所へ行って撮ることを促すもの（場面の再現・参考写真と比べる・
// 写真を撮る・行きたい・撮り方の案内）は出さない。作品の情報・公式の動画を見ることはよい
export function isNoVisitSpot(spot) {
  return spot?.visit === "no-visit";
}

// 【v437 仕上げ】その場所で「同じ場面を撮る（再現する）」を案内できるか。訪問をおすすめしない場所と、
// 国・地域・都市・島までしか分からない場所（広い範囲の情報。地図のピンなし＝撮る位置が決まらない）は案内しない
// （［再現する］・撮り方の案内・「場面を再現する」の一覧に出さない。作品の情報・参考の動画・比べる・写真の保存はよい）
export function canRecreateAtSpot(spot) {
  return Boolean(spot) && !isNoVisitSpot(spot) && !isWideAreaSpot(spot);
}

// 【v442 tiktok-sns】「場面を再現する」の参考にする投稿の URL。TikTok の投稿（公演・出演のお礼の短い動画。舞台裏・会場の中が多い）は、
//   訪れた人が同じ場面を撮れる案内ではないので使わない（詳細の［TikTok の投稿を見る］のリンクは出る）。それ以外は今までどおり post の URL
export function recreatePostUrlOf(appearance) {
  const post = appearance?.post;
  if (!post?.url || post.platform === "tiktok") return null;
  return post.url;
}

export function buildSceneList(index) {
  const scenes = [];
  index.entries.forEach((entry) => {
    // 訪問をおすすめしない場所・広い範囲しか分からない場所の場面は「場面を再現する」に並べない（場所のページ・MV 図鑑では作品の情報として見られる）
    if (!canRecreateAtSpot(entry.spot)) return;
    entry.appearances.forEach((appearance) => {
      const videoId = youtubeVideoIdOf(appearance.url);
      const postUrl = recreatePostUrlOf(appearance); // 【v442】TikTok の投稿は場面の参考にしない
      if (!videoId && !postUrl) return;
      scenes.push({
        key: `${entry.id}|${appearance.appearanceId}`,
        entry,
        appearance,
        videoId,
        videoUrl: videoId ? buildOfficialVideoUrl(appearance.url, appearance.timeSeconds) : null,
        postUrl,
        hasTime: Number.isInteger(appearance.timeSeconds),
        probable: appearance.status === "fan-probable" || entry.spot.status === "fan-probable",
        kindGroup: SEICHI_SCENE_KIND_GROUPS.find((group) => group.kinds.includes(appearance.kind))?.id ?? "visit",
        difficulty: [1, 2, 3].includes(appearance.recreate?.difficulty) ? appearance.recreate.difficulty : null,
      });
    });
  });
  // 時刻が分かる場面 → 新しい作品 の順（同じなら場所の北から）
  return scenes.sort((a, b) => Number(b.hasTime) - Number(a.hasTime) || String(b.appearance.date ?? "").localeCompare(String(a.appearance.date ?? "")));
}

export function filterScenes(scenes, filters = DEFAULT_SCENE_FILTERS) {
  const f = { ...DEFAULT_SCENE_FILTERS, ...filters };
  return scenes.filter((scene) => {
    if (f.timeOnly && !scene.hasTime) return false;
    if (f.visitOk && (scene.entry.spot.visit !== "ok" || !scene.entry.located)) return false;
    if (f.kind !== "all" && scene.kindGroup !== f.kind) return false;
    if (f.status === "confirmed" && scene.probable) return false;
    if (f.status === "fan-probable" && !scene.probable) return false;
    if (f.region && scene.entry.region !== f.region) return false;
    if (f.difficulty !== "all" && String(scene.difficulty) !== String(f.difficulty)) return false;
    return true;
  });
}

// ---- 【第4段階】使い方の図に使う、実在の見本（1か所にまとめる。データが変わっても、ここを直すだけ） ----
// 本物の画像は、アプリで今も使っているものだけ：公式 YouTube の MV のサムネイル（データの url から）と、OpenStreetMap の地図。
// 見本の条件：確認済み（登場もスポットも confirmed）・MV・再生位置が確かめてある・地図にピンが出せる・一般に訪問できる。
// 下の id が条件に合わなくなったら、条件に合う最初の MV を使う（それも無ければ null＝使い方は今のイラスト）
export const SEICHI_GUIDE_SAMPLE_APPEARANCE_ID = "nasu-highland-park--nakanaori-shu-cream";

export function pickGuideSample(index, preferredId = SEICHI_GUIDE_SAMPLE_APPEARANCE_ID) {
  const candidates = [];
  index.entries.forEach((entry) => {
    entry.appearances.forEach((appearance) => {
      const videoId = youtubeVideoIdOf(appearance.url);
      if (appearance.kind !== "mv" || !videoId || !Number.isInteger(appearance.timeSeconds)) return;
      if (appearance.status !== "confirmed" || entry.spot.status !== "confirmed" || !entry.located || entry.spot.visit !== "ok") return;
      candidates.push({ entry, appearance, videoId });
    });
  });
  const chosen = candidates.find((item) => item.appearance.appearanceId === preferredId) ?? candidates[0];
  if (!chosen) return null;
  const { entry, appearance, videoId } = chosen;
  return {
    appearanceId: appearance.appearanceId,
    spotId: entry.id,
    videoId,
    title: appearance.title,
    spotName: entry.spot.name,
    place: `${entry.spot.prefecture}${entry.spot.city ?? ""}`,
    timeLabel: formatVideoTime(appearance.timeSeconds),
    lat: entry.spot.lat,
    lng: entry.spot.lng,
  };
}

// OpenStreetMap の地図の画像（タイル）の位置：見せたい点を真ん中にした w×h の枠に入るタイル（多くて4枚）。DOM に触れない
export function osmTilesAround(lat, lng, zoom, width, height) {
  const size = 256 * 2 ** zoom;
  const px = ((lng + 180) / 360) * size;
  const rad = (lat * Math.PI) / 180;
  const py = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size;
  const left = px - width / 2;
  const top = py - height / 2;
  const tiles = [];
  for (let tx = Math.floor(left / 256); tx <= Math.floor((left + width - 1) / 256); tx += 1) {
    for (let ty = Math.floor(top / 256); ty <= Math.floor((top + height - 1) / 256); ty += 1) {
      tiles.push({ x: tx, y: ty, z: zoom, left: tx * 256 - left, top: ty * 256 - top });
    }
  }
  return tiles;
}

// ---- 【v3】場面の短い名前（MV 図鑑のシーン一覧・再現の流れ）。番号ではなく名前で呼ぶ ----
// 1. 出演記録の sceneTitle（確かめて付けた名前） 2. 場面の説明（scene）の短い形 3. 「場面（0:18 付近）」 4. 「場面」
export function sceneTitleOf(appearance) {
  const title = typeof appearance?.sceneTitle === "string" ? appearance.sceneTitle.trim() : "";
  if (title) return title;
  const scene = String(appearance?.scene ?? "")
    .replace(/、?とされる$/, "")
    .replace(/(場面|シーン)が(ある|あります)$/, "$1")
    .trim();
  if (scene) return scene.length > 24 ? `${scene.slice(0, 23)}…` : scene;
  if (Number.isInteger(appearance?.timeSeconds)) return `場面（${formatVideoTime(appearance.timeSeconds)} 付近）`;
  return "場面";
}

// 【v437】地図にピンを出さない場所の数（位置の詳細が分からない・訪問をおすすめしない）。重なり（両方）は「訪問をおすすめしない」に数える。
// unknownOnly ＋ noVisit ＝ total。位置の詳細が分からない場所の全部（データの集計の「位置不明」）は unknownOnly ＋ noVisitUnknown
// 【v437 海外】広い範囲の情報（島・都市・国まで分かる場所）は「位置の詳細が分からない」と分けて wideArea に数える。
// 足し算：unknownOnly ＋ wideArea ＋ noVisit ＝ total（海外の場所が無いときは wideArea が 0 で、今までの数と同じ）
export function countNotOnMap(entries) {
  const noVisit = entries.filter((entry) => entry.spot.visit === "no-visit");
  const wideArea = entries.filter((entry) => !entry.located && entry.spot.visit !== "no-visit" && isWideAreaSpot(entry.spot));
  const unknownOnly = entries.filter((entry) => !entry.located && entry.spot.visit !== "no-visit" && !isWideAreaSpot(entry.spot));
  const noVisitUnknown = noVisit.filter((entry) => entry.spot.precision === "unknown" || !Number.isFinite(entry.spot.lat) || !Number.isFinite(entry.spot.lng));
  return {
    total: noVisit.length + unknownOnly.length + wideArea.length,
    unknownOnly: unknownOnly.length,
    wideArea: wideArea.length,
    wideAreaOverseas: wideArea.filter((entry) => entry.overseas).length,
    noVisit: noVisit.length,
    noVisitUnknown: noVisitUnknown.length,
    unknownAll: unknownOnly.length + wideArea.length + noVisitUnknown.length,
  };
}

// 【v437 海外】国内と海外の数（地図にピンがある数も）。overseasCountries：海外の国ごとの数（多い順。同じ数なら名前の順）
export function countByScope(entries) {
  const domestic = entries.filter((entry) => !entry.overseas);
  const overseas = entries.filter((entry) => entry.overseas);
  const countries = new Map();
  overseas.forEach((entry) => {
    const item = countries.get(entry.country) ?? { code: entry.country, name: entry.countryName, count: 0, located: 0 };
    item.count += 1;
    if (entry.located) item.located += 1;
    countries.set(entry.country, item);
  });
  return {
    domestic: domestic.length,
    overseas: overseas.length,
    domesticLocated: domestic.filter((entry) => entry.located).length,
    overseasLocated: overseas.filter((entry) => entry.located).length,
    overseasCountries: [...countries.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja")),
  };
}

// 位置の言い方（詳細の「位置：」）。広い範囲の情報は「島まで分かっています（地図にピンは出していません）」
export function placeLevelText(spot) {
  if (!isWideAreaSpot(spot)) return "";
  return `広い範囲の情報（${SEICHI_PLACE_LEVEL_LABELS[spot.placeLevel]}まで分かっています。地図にピンは出していません）`;
}

// ======================================================================
// 【v437】マイ巡礼の「ふり返り」（好きな深さで使う）：地域・都道府県ごと／作品（MV）ごとの、行った数と全体。行った日の並び。
// 訪問をおすすめしない場所（visit: no-visit）は数に入れない（行くことを目標にしない）。
// ======================================================================

function isVisitable(entry) {
  return entry.spot.visit !== "no-visit";
}

// 地域ごと（北から）→ その中の都道府県ごと。visited は「行った記録がある場所の数」（同じ場所に何回行っても1）
// 【v437 海外】海外の場所は、地域「海外」の中で国ごと（prefecture の欄に国名、country に国のコード）。海外の場所が無ければ出さない
export function buildRegionProgress(index, store) {
  const regions = [...REGIONS, "海外"].map((region) => ({ region, total: 0, visited: 0, prefectures: new Map() }));
  const byRegion = new Map(regions.map((item) => [item.region, item]));
  index.entries.filter(isVisitable).forEach((entry) => {
    if (entry.overseas) {
      const overseas = byRegion.get("海外");
      const visited = store.isVisited(entry.id);
      overseas.total += 1;
      if (visited) overseas.visited += 1;
      const country = overseas.prefectures.get(entry.country) ?? { prefecture: entry.countryName, country: entry.country, total: 0, visited: 0 };
      country.total += 1;
      if (visited) country.visited += 1;
      overseas.prefectures.set(entry.country, country);
      return;
    }
    const region = byRegion.get(entry.region);
    if (!region) return;
    const visited = store.isVisited(entry.id);
    region.total += 1;
    if (visited) region.visited += 1;
    const prefecture = region.prefectures.get(entry.spot.prefecture) ?? { prefecture: entry.spot.prefecture, total: 0, visited: 0 };
    prefecture.total += 1;
    if (visited) prefecture.visited += 1;
    region.prefectures.set(entry.spot.prefecture, prefecture);
  });
  return regions
    .filter((item) => item.total > 0)
    .map((item) => ({
      region: item.region,
      total: item.total,
      visited: item.visited,
      prefectures:
        item.region === "海外"
          ? [...item.prefectures.values()].sort((a, b) => b.total - a.total || a.prefecture.localeCompare(b.prefecture, "ja"))
          : PREFECTURES.filter((name) => item.prefectures.has(name)).map((name) => item.prefectures.get(name)),
    }));
}

// 作品ごと（既定は MV）。行った数の多い順 → 場所の多い順 → 新しい順
export function buildWorkProgress(index, store, { kinds = ["mv"] } = {}) {
  const works = new Map();
  index.entries.filter(isVisitable).forEach((entry) => {
    const seen = new Set();
    entry.appearances.forEach((item) => {
      if (!kinds.includes(item.kind)) return;
      const key = workKeyOf(item);
      if (seen.has(key)) return;
      seen.add(key);
      const work = works.get(key) ?? { key, title: item.title, kind: item.kind, date: item.date ?? null, spotIds: [], visited: 0 };
      work.spotIds.push(entry.id);
      if (store.isVisited(entry.id)) work.visited += 1;
      if (item.date && (!work.date || item.date > work.date)) work.date = item.date;
      works.set(key, work);
    });
  });
  return [...works.values()]
    .map((work) => ({ ...work, total: work.spotIds.length }))
    .sort((a, b) => b.visited - a.visited || b.total - a.total || String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.title.localeCompare(b.title, "ja"));
}

// 行った日の並び（新しい順）を月ごとに。データに無い場所の記録は出さない
export function buildVisitTimeline(index, store) {
  const months = new Map();
  store.allVisits().forEach((visit) => {
    const entry = index.byId.get(visit.spotId);
    if (!entry || !/^\d{4}-\d{2}-\d{2}$/.test(String(visit.date))) return;
    const month = visit.date.slice(0, 7);
    if (!months.has(month)) months.set(month, { month, label: `${Number(month.slice(0, 4))}年${Number(month.slice(5, 7))}月`, items: [] });
    months.get(month).items.push({ visit, entry });
  });
  return [...months.values()].sort((a, b) => b.month.localeCompare(a.month));
}

// 近くの場所（現在地から近い順）。地図にピンを出す場所（位置が分かる・訪問をおすすめしない場所ではない）だけ
export function nearestVisitableEntries(index, origin, limit = 10) {
  if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng)) return [];
  return index.entries
    .filter((entry) => entry.located && isVisitable(entry))
    .map((entry) => ({ entry, distance: distanceMeters(origin, entry.spot) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

// ======================================================================
// 【v438】近くの聖地の一覧（本人の iPhone の意見＋ChatGPT の追加指示 3：現在地から近い順・写真つき・地図を出さなくても使える）
// ・距離は2点の直線距離（distanceMeters＝ハバーサインの式。道のりではない）。端末の中で計算し、どこにも送らない
// ・位置の分からない場所・島や国までしか分からない場所（located が false）には距離を付けない（架空の距離を作らない）＝一覧に入れない
// ・訪問をおすすめしない場所（visit: no-visit）は、近くの聖地として出さない（訪問を促さない）
// ・ほかの条件（区分・メンバー・地域・確認状態・自分の記録・国内／海外）は、一覧・地図と同じ ui.filters をそのまま使う
// ======================================================================
export const NEAR_DISTANCE_CHOICES_KM = [0, 1, 5, 10, 30, 100]; // 0 ＝ 指定なし（全部を近い順）

// base：{ lat, lng }（現在地、または選んだ登録済みの場所）。戻り値：{ items: [{ entry, distance }], matched, notLocated, noVisit }
//   matched：条件に合った場所の数（距離の範囲の前）／notLocated：位置が分からない・広い範囲だけで一覧に入れなかった数／noVisit：訪問をおすすめしないので入れなかった数
// 【v439】戻り値に足したもの：
//   baseCountry … 基準の場所がある国（"JP"・"KR" など。分からなければ null）。nearBaseCountry の結果
//   wideNearby  … 基準の国の「広い範囲の情報」（島・都市・国までしか分からない海外の場所）。距離は付けない。
//                 【なぜ】ソウル・セブにいる人の一覧で、明洞・セブ島などが「位置が分からない」として数だけになり、
//                 次が 500km 先の日本の場所だった（v438 の点検）。架空の距離は付けず、「この国の、位置が細かく分からない場所」として別に出す
//   nearestDistance … いちばん近い場所までの直線距離（m。一覧が空なら null）。遠いときの一言に使う
export function buildNearList(index, base, { filters = DEFAULT_SEICHI_FILTERS, state = null, maxKm = 0, visitOkOnly = false } = {}) {
  const empty = { items: [], matched: 0, notLocated: 0, noVisit: 0, wideNearby: [], baseCountry: null, nearestDistance: null };
  if (!index || !base || !Number.isFinite(base.lat) || !Number.isFinite(base.lng)) return empty;
  const matched = filterSeichiEntries(index, { ...filters, sort: "north" }, state, null);
  const result = { items: [], matched: matched.length, notLocated: 0, noVisit: 0, wideNearby: [], baseCountry: null, nearestDistance: null };
  const limit = Number(maxKm) > 0 ? Number(maxKm) * 1000 : Infinity;
  const wide = [];
  matched.forEach((entry) => {
    if (entry.spot.visit === "no-visit") {
      result.noVisit += 1;
      return;
    }
    if (!entry.located) {
      result.notLocated += 1;
      if (entry.overseas && entry.wideArea && (!visitOkOnly || entry.spot.visit === "ok")) wide.push(entry);
      return;
    }
    if (visitOkOnly && entry.spot.visit !== "ok") return;
    const distance = distanceMeters(base, entry.spot);
    if (distance > limit) return;
    result.items.push({ entry, distance });
  });
  result.items.sort((a, b) => a.distance - b.distance || a.entry.spot.name.localeCompare(b.entry.spot.name, "ja"));
  result.nearestDistance = result.items[0]?.distance ?? null;
  // 国は、距離の範囲で絞る前の場所でも決める（「5km 以内」にしても、いる国は同じ）
  result.baseCountry = nearBaseCountry(index, base);
  if (result.baseCountry && result.baseCountry !== SEICHI_DOMESTIC_COUNTRY) {
    result.wideNearby = wide.filter((entry) => entry.country === result.baseCountry).sort((a, b) => WIDE_LEVEL_ORDER.indexOf(a.spot.placeLevel) - WIDE_LEVEL_ORDER.indexOf(b.spot.placeLevel) || a.spot.name.localeCompare(b.spot.name, "ja"));
  }
  return result;
}

// 広い範囲の情報の並び：狭い範囲（島・都市）から、国まで（「韓国のどこか」は最後）
const WIDE_LEVEL_ORDER = ["island", "city", "region", "country"];
// いちばん近い登録済みの場所が、この距離より近ければ、その場所の国にいるとみなす
export const NEAR_COUNTRY_BY_SPOT_METERS = 300 * 1000;

// 基準の場所（現在地など）がある国を、端末の中だけで決める（外の地名検索サービスは使わない）。
//   1. 300km 以内に位置の分かる場所があれば、いちばん近い場所の国（日本の場所なら "JP"）
//   2. 無ければ、国の表（js/seichiOverseas.js の SEICHI_COUNTRIES）の範囲に入る国のうち、いちばん狭い範囲の国
//      （国の範囲は四角なので重なる：ソウルは韓国と中国の両方に入る → 狭い韓国）
//   3. どれにも入らなければ null
export function nearBaseCountry(index, base) {
  if (!base || !Number.isFinite(base.lat) || !Number.isFinite(base.lng)) return null;
  let nearest = null;
  (index?.entries ?? []).forEach((entry) => {
    if (!entry.located) return;
    const distance = distanceMeters(base, entry.spot);
    if (!nearest || distance < nearest.distance) nearest = { entry, distance };
  });
  if (nearest && nearest.distance <= NEAR_COUNTRY_BY_SPOT_METERS) return nearest.entry.country ?? SEICHI_DOMESTIC_COUNTRY;
  const area = ([[south, west], [north, east]]) => (north - south) * (east - west);
  const inside = SEICHI_COUNTRIES.map((country) => ({ country, boxes: [country.bounds, ...(country.extraBounds ?? [])].filter((box) => isInsideBounds(base.lat, base.lng, box)) }))
    .filter((item) => item.boxes.length > 0)
    .sort((a, b) => Math.min(...a.boxes.map(area)) - Math.min(...b.boxes.map(area)));
  return inside[0]?.country.code ?? null;
}

// 近くの聖地の「基準の場所」を、登録済みの場所の名前・住所・都道府県から探す（位置情報を使えないときの代わり）。
// 地図にピンを出す場所（位置が分かる・訪問をおすすめしない場所ではない）だけ。名前の先頭に当たるものを先に。
// 駅名・住所の検索は外部の地名検索サービスが要るため使わない（費用・送信・規約）。駅の名前が入った登録済みの場所（「〜駅」など）は当たる
export function findNearBaseSpots(index, query, limit = 6) {
  const tokens = splitSearchTokens(query);
  if (!index || tokens.length === 0) return [];
  return index.entries
    .filter((entry) => entry.located && entry.spot.visit !== "no-visit")
    .map((entry) => {
      const name = norm(entry.spot.name);
      const text = [name, norm(entry.spot.address), norm(entry.spot.city), norm(entry.spot.prefecture), norm(entry.spot.localName), norm(entry.countryName), ...overseasSearchTerms(entry.spot).map(norm)].join(" "); // 【v439】Taipei・Seoul なども
      if (!tokens.every((token) => text.includes(token))) return null;
      return { entry, rank: name.startsWith(tokens[0]) ? 0 : name.includes(tokens[0]) ? 1 : 2 };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.entry.spot.name.length - b.entry.spot.name.length || a.entry.spot.name.localeCompare(b.entry.spot.name, "ja"))
    .slice(0, limit)
    .map((item) => item.entry);
}

// 【v438】地域から探す：地域（北から）→ 都道府県ごとの場所の数、海外は国ごと。一覧の絞り込み（都道府県・地域・国）と同じ数になるよう、全部の場所を数える
export function buildAreaCounts(index) {
  const regions = REGIONS.map((region) => ({ region, total: 0, prefectures: new Map() }));
  const byRegion = new Map(regions.map((item) => [item.region, item]));
  const countries = new Map();
  (index?.entries ?? []).forEach((entry) => {
    if (entry.overseas) {
      const country = countries.get(entry.country) ?? { code: entry.country, name: entry.countryName ?? entry.country, total: 0 };
      country.total += 1;
      countries.set(entry.country, country);
      return;
    }
    const region = byRegion.get(entry.region);
    if (!region) return;
    region.total += 1;
    region.prefectures.set(entry.spot.prefecture, (region.prefectures.get(entry.spot.prefecture) ?? 0) + 1);
  });
  return {
    regions: regions
      .filter((item) => item.total > 0)
      .map((item) => ({ region: item.region, total: item.total, prefectures: PREFECTURES.filter((name) => item.prefectures.has(name)).map((name) => ({ name, total: item.prefectures.get(name) })) })),
    countries: [...countries.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "ja")),
  };
}
