// 【2026-12-03 UX v2】聖地巡礼モードの作り直しのテスト。
// ・検索（AND・絞り込みの状態の言葉）・YouTube のサムネイル（データの url からだけ・遅延読み込み・referrer を送らない・読めないときは種類の絵）
// ・MV・作品から探す（MV 図鑑：作品の順・MV と「公式の動画」の区別・撮影地・検索・台帳）
// ・初回の使い方（図解）・全体検索から聖地へ・Service Worker（サムネイルを保存しない）
// ・画面：トップ → MV 図鑑 → 作品 → 地図（絞り込み中の帯）・写真を撮る・保存するの流れ
// 本物の位置情報・共有・YouTube・地図の画像は使わない（画像の読み込みは、テストのページの外へは出さない）。
import {
  buildSeichiIndex,
  filterSeichiEntries,
  DEFAULT_SEICHI_FILTERS,
  youtubeVideoIdOf,
  youtubeThumbnailUrl,
  pickSpotVideo,
  spotVideosOf,
  isSeichiFilterActive,
  describeSeichiFilters,
  sanitizeSeichiFilters,
  workKeyOf,
  readSeichiGuideSeen,
  markSeichiGuideSeen,
  SEICHI_GUIDE_SEEN_KEY,
  SEICHI_SEARCH_EXAMPLES,
  countMyRecords,
  buildWorkShelves,
} from "../js/seichiModel.js";
import { buildMvCatalog, filterMvCatalog, normalizeMvLedger, ordinalOf, workLabelOf, workLocationSpotIds, locationStateText } from "../js/seichiMvCatalog.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { videoThumbElement, artElement, artOfCategory, SEICHI_CATEGORY_ART, SEICHI_KIND_ART } from "../js/seichiArt.js";
import { showSeichiGuide, maybeShowSeichiGuide, closeSeichiGuide, SEICHI_GUIDE_STEPS } from "../js/seichiGuide.js";
import { buildSeichiSearchRows } from "../js/seichiSearchSummaryModel.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { initSeichiScreen, openSeichi, openSpot, openSpotFromOutside, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { initSeichiEntry, resetSeichiEntryForTest } from "../js/seichiEntry.js";
import { initSeichiPhotoScreen, openSeichiPhoto } from "../js/seichiPhotoScreen.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { registerSeichiPhotoFeature, resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { DISCOGRAPHY, sortSongsByTrackList } from "../js/data/discography.js";
import { SEICHI_CATEGORIES, SEICHI_KINDS, validateRecreate, validateSeichiData } from "../js/seichiSchema.js";
import { buildSceneList, filterScenes, pickGuideSample, osmTilesAround, SEICHI_GUIDE_SAMPLE_APPEARANCE_ID, sceneTitleOf } from "../js/seichiModel.js";
import { recreateGuideLines, recreateGuideBox, recreateTipsBox } from "../js/seichiRecreateHelp.js";
import { openOverlayCamera, closeOverlayCamera, isOverlayCameraOpen, canUseOverlayCamera, SEICHI_RECREATE_TIPS } from "../js/seichiOverlayCamera.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const ids = (results) => results.map((entry) => entry.id);
const search = (query, extra = {}) => filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, query, ...extra });

function runModelTests() {
  console.log("--- 聖地巡礼 UX v2：検索・絞り込みの状態・サムネイル ---");
  // AND：言葉を足すと、どちらにも当たる場所だけ（意図しない場所が混ざらない）
  const iori = search("野口衣織");
  const ioriMv = search("野口衣織 MV");
  assertEqual([iori.length > ioriMv.length, ioriMv.every((entry) => iori.includes(entry)), ioriMv.length > 0], [true, true, true], "検索：言葉を足すと AND で絞られる（野口衣織 → 野口衣織 MV）");
  assertEqual(ids(search("いおり")), ids(iori), "検索：愛称（いおり）でも名前と同じ場所");
  // 【v441 seichi-sns】那須フィッシュランド（社員旅行の特典映像）などを足したので、数は固定せず「名前に那須がある場所は全部当たる」で確かめる
  const nasuNamed = SEICHI_SPOTS.filter((spot) => spot.name.includes("那須")).map((spot) => spot.spotId);
  const nasuFound = ids(search("那須"));
  assertEqual([nasuNamed.length >= 3 && nasuNamed.every((id) => nasuFound.includes(id)), search("横浜アリーナ").length > 0, search("絶対アイドル辞めないで").length > 0], [true, true, true], "検索：場所の名前・曲名（例のチップの言葉は、どれも1か所以上に当たる）");
  assertEqual(SEICHI_SEARCH_EXAMPLES.every((word) => search(word).length > 0), true, "例のチップ：どれも結果が0件にならない");
  assertEqual(search("那須 横浜アリーナ").length, 0, "検索：別々の場所の言葉を2つ入れると、両方に当たる場所だけ（0件）");

  // 絞り込みの状態（知らないうちに絞られている状態を作らない）
  assertEqual([isSeichiFilterActive(DEFAULT_SEICHI_FILTERS), isSeichiFilterActive({ query: " " }), isSeichiFilterActive({ query: "那須" }), isSeichiFilterActive({ memberId: "noguchi-iori" }), isSeichiFilterActive({ spotIds: ["tokyo-dome"] }), isSeichiFilterActive({ workKey: "mv|x" })], [false, false, true, true, true, true], "絞り込みが効いているか（空白だけの検索は効いていない）");
  assertEqual(describeSeichiFilters({ query: "那須", memberId: "noguchi-iori", region: "関東", state: "wish" }, index), ["「那須」", "メンバー：野口衣織", "関東", "行きたい場所"], "絞り込みの条件を人が読める言葉に");
  assertEqual(describeSeichiFilters({ spotIds: ["a", "b"], spotSetLabel: "【17th SINGLE】の撮影地" }, index), ["【17th SINGLE】の撮影地"], "MV 図鑑から地図へ：何の場所かの説明");
  assertEqual([sanitizeSeichiFilters({ workKey: "mv|x", spotIds: ["tokyo-dome"], query: "那須" }).workKey, sanitizeSeichiFilters({ spotIds: ["tokyo-dome"] }).spotIds], ["", []], "作品・場所の組の絞り込みは、保存された値から戻さない");
  const someWork = workKeyOf(SEICHI_APPEARANCES.find((item) => item.kind === "live"));
  assertEqual(filterSeichiEntries(index, { workKey: someWork }).every((entry) => entry.appearances.some((item) => workKeyOf(item) === someWork)), true, "作品の絞り込み：その作品の登場がある場所だけ");
  assertEqual(ids(filterSeichiEntries(index, { spotIds: ["tokyo-dome", "nippon-budokan", "no-such-spot"] })).sort(), ["nippon-budokan", "tokyo-dome"], "場所の組の絞り込み：知らない id は無視");

  // YouTube のサムネイル：データの url（youtube.com/watch?v=）からだけ。推測で作らない
  assertEqual(
    [
      youtubeVideoIdOf("https://www.youtube.com/watch?v=FbMXfjeUXXA"),
      youtubeVideoIdOf("https://www.youtube.com/watch?v=FbMXfjeUXXA&t=262s"),
      youtubeVideoIdOf("https://youtu.be/FbMXfjeUXXA"),
      youtubeVideoIdOf("https://www.youtube.com/shorts/FbMXfjeUXXA"),
      youtubeVideoIdOf("http://www.youtube.com/watch?v=FbMXfjeUXXA"),
      youtubeVideoIdOf("https://www.youtube.com/watch?v=short"),
      youtubeVideoIdOf("https://example.com/watch?v=FbMXfjeUXXA"),
      youtubeVideoIdOf(null),
    ],
    ["FbMXfjeUXXA", "FbMXfjeUXXA", null, null, null, null, null, null],
    "動画 ID：https の youtube.com/watch?v=（11文字）だけから取り出す"
  );
  assertEqual([youtubeThumbnailUrl("FbMXfjeUXXA"), youtubeThumbnailUrl("bad id")], ["https://img.youtube.com/vi/FbMXfjeUXXA/mqdefault.jpg", null], "サムネイルの URL：YouTube の公式のサムネイル（mqdefault）");
  const withVideo = index.entries.filter((entry) => pickSpotVideo(entry));
  assertEqual(withVideo.every((entry) => entry.appearances.some((item) => item.url === pickSpotVideo(entry).appearance.url && youtubeVideoIdOf(item.url) === pickSpotVideo(entry).videoId)), true, "場所の絵の動画：その場所の登場の url からだけ選ぶ");
  const timedMv = index.entries.find((entry) => entry.appearances.some((item) => item.kind === "mv" && Number.isInteger(item.timeSeconds)) && entry.appearances.filter((item) => youtubeVideoIdOf(item.url)).length > 1);
  if (timedMv) assertEqual([pickSpotVideo(timedMv).appearance.kind, Number.isInteger(pickSpotVideo(timedMv).appearance.timeSeconds)], ["mv", true], "場所の絵の動画：再生位置まで確かめた MV を先に");
  assertEqual(spotVideosOf(index.byId.get("nasu-highland-park") ?? index.entries[0]).every((video) => video.url.startsWith("https://www.youtube.com/watch?v=")), true, "詳細の動画の一覧：公式の動画の URL（再生位置つき）");
  assertEqual(index.entries.filter((entry) => !pickSpotVideo(entry)).length > 0, true, "動画の無い場所もある（その場所は種類の絵）");

  // 種類の絵：データにある分類・登場の種類すべてに絵がある
  assertEqual(SEICHI_CATEGORIES.filter((category) => !SEICHI_CATEGORY_ART[category]), [], "場所の種類すべてに絵（色・アイコン）");
  assertEqual(SEICHI_KINDS.filter((kind) => !SEICHI_KIND_ART[kind]), [], "登場の種類すべてに絵");
  const tones = new Set(["live-venue", "mv-location", "sightseeing", "facility", "shop", "restaurant", "event-venue", "collab-shop", "onsen", "cafe"].map((category) => artOfCategory(category).tone));
  assertEqual(tones.size, 10, "よく使う10の種類は、すべて違う色（同じピンクにしない）");

  // 初回の使い方を見たか（端末に覚える。読めない端末では毎回出さない）
  const storage = createMemoryStorage();
  assertEqual([readSeichiGuideSeen(storage), markSeichiGuideSeen(storage), readSeichiGuideSeen(storage), storage.getItem(SEICHI_GUIDE_SEEN_KEY), SEICHI_GUIDE_SEEN_KEY.startsWith("equalLoveSeichi.")], [false, true, true, "seen", true], "使い方を見たかを覚える（キーは equalLoveSeichi.〜）");
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assertEqual([readSeichiGuideSeen(broken), markSeichiGuideSeen(broken)], [true, false], "保存できない端末：読めないときは「見た」扱い（毎回出してじゃまにしない）・落ちない");

  const store = createSeichiStore(createMemoryStorage());
  store.setWished("tokyo-dome", true);
  store.setWished("no-such-spot", true);
  store.addVisit("nippon-budokan", { date: "2025-01-01" });
  assertEqual(countMyRecords(index, store), { wish: 1, visited: 1, visits: 1 }, "自分の記録の数（画面に出す場所だけを数える）");
  assertEqual(buildWorkShelves(index).map((shelf) => shelf.id), ["mv", "live", "media", "other"], "作品のたな（MV・ライブ・番組・そのほか）");
}

function runMvCatalogTests() {
  console.log("--- 聖地巡礼 UX v2：MV・作品から探す（MV 図鑑） ---");
  const catalog = buildMvCatalog({ songs: SONGS, discography: DISCOGRAPHY, index, ledger: SEICHI_MV_LEDGER, profiles: MEMBER_PROFILES, sortSongs: (songs, work) => sortSongsByTrackList(songs, work.trackList) });
  assertEqual([SEICHI_MV_LEDGER.length, catalog.works.length, catalog.songCount], [SONGS.length, DISCOGRAPHY.length, SONGS.length], "台帳は全曲ぶん（2026-12-03 の調べ）。作品・曲は全部（曲を消さない）");
  const kioku = catalog.works.flatMap((work) => work.songs).find((item) => item.title === "記憶のどこかで");
  assertEqual([kioku?.video?.kind ?? null, locationStateText(kioku)], ["video", "MV はありません"], "台帳で MV が無い曲（記憶のどこかで）は「MV はありません」（「スタジオなど」と出さない）");
  assertEqual([catalog.works[0].label, catalog.works[0].title, catalog.works[16].label, catalog.works[16].title], ["1st SINGLE", "＝LOVE", "17th SINGLE", "絶対アイドル辞めないで"], "1st シングルから作品の順。札は【17th SINGLE】の形");
  assertEqual([ordinalOf(1), ordinalOf(2), ordinalOf(3), ordinalOf(11), ordinalOf(12), ordinalOf(13), ordinalOf(21), ordinalOf(22)], ["1st", "2nd", "3rd", "11th", "12th", "13th", "21st", "22nd"], "番号の英語の書き方");
  assertEqual([workLabelOf("album-01", "album"), workLabelOf("digital-04", "digital")], ["1st ALBUM", "配信シングル"], "アルバム・配信の札");
  const w17 = catalog.works.find((work) => work.workId === "single-17");
  const row = (title) => w17.songs.find((item) => item.title === title);
  assertEqual(
    [
      row("仲直りシュークリーム").video?.kind,
      row("仲直りシュークリーム").locations.map((item) => [item.entry.spot.name, item.timeLabel, item.status]),
      row("海とレモンティー").locations.map((item) => item.status),
      row("絶対アイドル辞めないで").video?.kind,
      row("絶対アイドル辞めないで").locations.length,
      locationStateText(row("絶対アイドル辞めないで")),
    ],
    ["mv", [["那須ハイランドパーク", "0:18", "confirmed"]], ["probable"], "mv", 0, "撮影地は調べましたが、見つかっていません"],
    "17th：仲直りシュークリーム（MV）→ 那須ハイランドパーク 0:18・海とレモンティー（推定）・表題曲は撮影地が無くても消さず、台帳どおり「調べましたが、見つかっていません」"
  );
  // MV と呼ぶのは、撮影地の調べで MV と確かめた曲だけ（ほかは「公式の動画」）
  // 台帳が無い場合（読み込めないときなど）の決まりは、空の台帳で作った図鑑で確かめる
  const catalogWithoutLedger = buildMvCatalog({ songs: SONGS, discography: DISCOGRAPHY, index, ledger: [], profiles: MEMBER_PROFILES, sortSongs: (songs, work) => sortSongsByTrackList(songs, work.trackList) });
  const mvRows = catalogWithoutLedger.works.flatMap((work) => work.songs).filter((item) => item.video?.kind === "mv");
  assertEqual(mvRows.every((item) => item.locations.some((location) => location.appearance.kind === "mv")), true, "台帳が無いうちは、MV の撮影地の登場がある曲だけを「MV」と呼ぶ");
  assertEqual(catalog.works.flatMap((work) => work.songs).filter((item) => item.locations.length > 0).every((item) => item.locations.every((location) => location.appearance.kind === "mv" && location.appearance.songIds.includes(item.songId))), true, "撮影地：kind が mv で、その曲が songIds に入っている登場だけ");
  const allSpotIds = catalog.works.flatMap((work) => work.songs.flatMap((item) => item.locations.map((location) => location.spotId)));
  assertEqual(new Set(workLocationSpotIds(w17)).size, workLocationSpotIds(w17).length, "同じ場所は作品の中で1つ（地図で見るとき）");
  assertEqual(allSpotIds.every((id) => index.byId.has(id)), true, "撮影地は画面に出してよい場所だけ");

  const found = (query, extra = {}) => filterMvCatalog(catalog, { query, ...extra }).flatMap((work) => work.songs.map((item) => item.title));
  assertEqual(found("17th"), ["絶対アイドル辞めないで", "仲直りシュークリーム", "海とレモンティー"], "検索：作品番号（17th）");
  assertEqual(found("内緒話"), ["内緒バナシ"], "検索：曲の別名（内緒話 → 内緒バナシ）");
  assertEqual([found("イコールラブ").includes("＝LOVE"), found("イコラブ").includes("＝LOVE"), found("イコラブ").length > 1], [true, true, true], "検索：イコラブ・イコールラブで曲「＝LOVE」も（当たる曲は全部出す。1曲に決めつけない）");
  assertEqual([found("いおり").length > 0, found("いおり").every((title) => found("野口衣織").includes(title))], [true, true], "検索：メンバーの愛称（いおり）");
  assertEqual(found("那須"), ["仲直りシュークリーム"], "検索：撮影地の名前");
  assertEqual(found("17th 那須"), ["仲直りシュークリーム"], "検索：AND（17th と 那須）");
  assertEqual(filterMvCatalog(catalog, { query: "2024" }).every((work) => work.releaseDate?.startsWith("2024") || work.songs.every((item) => (item.releaseDate ?? "").startsWith("2024"))), true, "検索：公開年（2024）");
  assertEqual([found("", { status: "unknown" }).length === catalog.songCount - catalog.locatedSongCount, found("", { status: "probable" }).includes("海とレモンティー"), found("", { status: "unknown" }).includes("仲直りシュークリーム")], [true, true, false], "絞り込み：確認済み／推定／撮影地はまだ");
  assertEqual(filterMvCatalog(catalog, { type: "album" }).map((work) => work.workId), ["album-01"], "絞り込み：アルバムだけ");

  // 台帳：その曲の記録があれば台帳のとおり（形の違う行・知らない曲は使わない）
  const ledger = [
    { songId: "zettai-idol-yamenaide", mv: "official", videoUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedAt: "2024-07-01", locationResearch: "not-applicable", checkedAt: "2026-12-03", note: "スタジオでの撮影" },
    { songId: "nakanaori-shu-cream", mv: "none", videoUrl: null, publishedAt: null, locationResearch: "found", checkedAt: "2026-12-03", note: null },
    { songId: "no-such-song", mv: "official", videoUrl: null, publishedAt: null, locationResearch: "found", checkedAt: "2026-12-03", note: null },
    { songId: "umi-to-lemon-tea", mv: "maybe", videoUrl: null, publishedAt: null, locationResearch: "found", checkedAt: "2026-12-03", note: null },
  ];
  const songIdOf = (title) => SONGS.find((song) => song.title === title)?.id;
  ledger[0].songId = songIdOf("絶対アイドル辞めないで");
  ledger[1].songId = songIdOf("仲直りシュークリーム");
  ledger[3].songId = songIdOf("海とレモンティー");
  const map = normalizeMvLedger(ledger, SONGS.map((song) => song.id));
  assertEqual([map.size, map.has("no-such-song"), map.has(ledger[3].songId)], [2, false, false], "台帳：知らない曲・形の違う値の行は使わない");
  const withLedger = buildMvCatalog({ songs: SONGS, discography: DISCOGRAPHY, index, ledger, profiles: MEMBER_PROFILES });
  const w17b = withLedger.works.find((work) => work.workId === "single-17");
  const rowB = (title) => w17b.songs.find((item) => item.title === title);
  assertEqual(
    [rowB("絶対アイドル辞めないで").video?.kind, rowB("絶対アイドル辞めないで").video?.videoId, locationStateText(rowB("絶対アイドル辞めないで")), rowB("仲直りシュークリーム").video?.kind, rowB("仲直りシュークリーム").locations.length],
    ["mv", "AAAAAAAAAAA", "実際の撮影地の対象外（スタジオ・アニメなど）", "video", 1],
    "台帳があれば台帳のとおり（MV あり・撮影地の対象外／MV なし＝公式の動画と呼ぶ。撮影地のデータは消さない）"
  );
}

async function runFileAndSearchTests() {
  console.log("--- 聖地巡礼 UX v2：全体検索・Service Worker・遅延読み込み ---");
  assertEqual(JSON.stringify(SEICHI_SEARCH_SPOTS), JSON.stringify(buildSeichiSearchRows(index)), "全体検索の小さな索引は、データから作った中身と同じ（データを直したら tools/seichi/build-search-summary.mjs）");
  const entries = buildAppSearchEntries({});
  const top = (query, category = "all") => searchAppEntries(entries, query, category);
  const keysOf = (result) => result.results.map((item) => item.entry.key);
  assertEqual(["聖地", "巡礼", "ロケ地", "聖地巡礼"].every((query) => keysOf(top(query)).includes("feature:feature-seichi")), true, "全体検索：「聖地」「巡礼」「ロケ地」で聖地巡礼の機能");
  const nasu = SEICHI_SPOTS.find((spot) => spot.name === "那須ハイランドパーク");
  assertEqual([keysOf(top("那須ハイランドパーク")).includes(`seichi:${nasu.spotId}`), keysOf(top("仲直りシュークリーム")).includes(`seichi:${nasu.spotId}`)], [true, true], "全体検索：場所の名前・曲名から聖地へ");
  const seichiEntry = entries.find((entry) => entry.key === `seichi:${nasu.spotId}`);
  assertEqual([seichiEntry.category, seichiEntry.action.target], ["seichi", { kind: "seichi", spotId: nasu.spotId }], "全体検索：押すとその場所のページ");

  const main = await fetchText("js/main.js");
  const appSearch = await fetchText("js/appSearchIndex.js");
  assertEqual([/from "\.\/(seichiScreen|seichiMvCatalog|data\/seichiSpots|data\/seichiAppearances)\.js"/.test(main + appSearch), appSearch.includes('from "./data/seichiSearchSummary.js"')], [false, true], "起動時に聖地のデータ本体（約 440KB）・画面を読まない（全体検索は小さな索引だけ）");
  const sw = await fetchText("sw.js");
  const patternSource = /const SW_PASS_THROUGH_HOST_PATTERN = (\/.+\/);/.exec(sw)?.[1];
  const functionStart = sw.indexOf("function shouldPassThroughRequest(url)");
  const functionBody = sw.slice(functionStart, sw.indexOf("\n}\n", functionStart) + 2);
  // eslint-disable-next-line no-new-func
  const pass = new Function(`const SW_PASS_THROUGH_HOST_PATTERN = ${patternSource}; ${functionBody}; return shouldPassThroughRequest;`)();
  assertEqual(["https://img.youtube.com/vi/FbMXfjeUXXA/mqdefault.jpg", "https://www.youtube.com/watch?v=x", "https://notimg.youtube.com.example/x.jpg", "https://tile.openstreetmap.org/1/1/1.png"].map(pass), [true, false, false, true], "Service Worker：YouTube のサムネイル（img.youtube.com）は素通し（アプリに保存しない）");
  const sources = (await Promise.all(["js/seichiArt.js", "js/seichiGuide.js", "js/seichiMvCatalog.js", "js/seichiScreen.js"].map(fetchText))).join("\n");
  assertEqual([/platform\.twitter\.com/.test(sources), /fetch\(|XMLHttpRequest|sendBeacon/.test(sources), /\(\?<[=!]/.test(sources)], [false, false, false], "X の埋め込みを使わない・外へ送らない・古い iPhone で動かない正規表現（後ろを見る書き方）を使わない");
}

async function runArtTests() {
  console.log("--- 聖地巡礼 UX v2：サムネイルと種類の絵 ---");
  // 【v467 pp14】同意の前は YouTube の画像を読まない（tests/youtubeConsentV467.test.js）。ここは同意のあとの形を確かめる
  const thumb = videoThumbElement("FbMXfjeUXXA", { fallback: artOfCategory("sightseeing"), badge: "動画", canLoadMedia: () => true });
  const img = thumb.querySelector("img");
  assertEqual(
    [img.getAttribute("src") ?? img.src, img.loading, img.referrerPolicy, img.alt, thumb.querySelector(".seichi-thumb-badge")?.textContent],
    ["https://img.youtube.com/vi/FbMXfjeUXXA/mqdefault.jpg", "lazy", "no-referrer", "", "動画"],
    "サムネイル：公式の URL・遅延読み込み・referrer を送らない・小さな「動画」の札"
  );
  // 読めないとき（電波が無いなど）：種類の絵に差し替える（テストではページの外へ出さない：src を付ける前に error を起こす）
  const box = document.createElement("div");
  box.append(thumb);
  let fellBack = false;
  const thumb2 = videoThumbElement("FbMXfjeUXXA", { fallback: artOfCategory("cafe"), onFallback: () => (fellBack = true), canLoadMedia: () => true });
  box.append(thumb2);
  thumb2.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual([fellBack, box.querySelectorAll(".seichi-art--cafe").length, box.querySelectorAll("img").length >= 1], [true, 1, true], "サムネイルが読めないとき：種類の絵（カフェ）に変わる");
  thumb.querySelector("img").removeAttribute("src");
  assertEqual([videoThumbElement("bad", { fallback: artOfCategory("onsen") }).className.includes("seichi-art--onsen"), artElement(artOfCategory("live-venue")).querySelector("svg") !== null], [true, true], "動画 ID が正しくなければ、はじめから種類の絵（オリジナルの SVG）");
}

async function runGuideTests() {
  console.log("--- 聖地巡礼 UX v2：初回の使い方（図解） ---");
  const storage = createMemoryStorage();
  const finished = [];
  assertEqual(SEICHI_GUIDE_STEPS.length, 4, "使い方は4つの図");
  assertEqual(maybeShowSeichiGuide({ storage, onFinish: (action) => finished.push(action) }), true, "初めてなら出す");
  const overlay = document.getElementById("seichi-guide");
  try {
    assertEqual([overlay?.classList.contains("modal-overlay"), overlay?.getAttribute("role"), overlay?.querySelector("#seichi-guide-close")?.id.endsWith("-close"), overlay?.querySelectorAll("svg").length > 1, Boolean(overlay?.querySelector("#seichi-guide-skip"))], [true, "dialog", true, true, true], "共通のモーダルの形（端末の「戻る」で閉じる・浮く［戻る］を出さない）・図・スキップ");
    overlay.querySelector("#seichi-guide-next").click();
    assertEqual([overlay.querySelector(".seichi-guide-title").textContent, Boolean(overlay.querySelector("#seichi-guide-prev"))], [SEICHI_GUIDE_STEPS[1].title, true], "次へ・戻る");
    overlay.querySelector("#seichi-guide-prev").click();
    assertEqual(overlay.querySelector(".seichi-guide-title").textContent, SEICHI_GUIDE_STEPS[0].title, "戻る");
    overlay.querySelector("#seichi-guide-next").click();
    overlay.querySelector("#seichi-guide-next").click();
    overlay.querySelector("#seichi-guide-next").click();
    assertEqual([Boolean(overlay.querySelector("#seichi-guide-start")), Boolean(overlay.querySelector("#seichi-guide-my"))], [true, true], "最後：［はじめる］と［マイ巡礼を見る］");
    overlay.querySelector("#seichi-guide-start").click();
    assertEqual([document.getElementById("seichi-guide"), finished, readSeichiGuideSeen(storage)], [null, ["start"], true], "［はじめる］で閉じて、見たことを覚える");
    assertEqual(maybeShowSeichiGuide({ storage, onFinish: () => {} }), false, "2回目からは出さない");
    showSeichiGuide({ storage, onFinish: (action) => finished.push(action) });
    document.getElementById("seichi-guide-close").click();
    assertEqual([document.getElementById("seichi-guide"), finished.at(-1)], [null, "close"], "［使い方］からいつでも出せる・閉じられる");
  } finally {
    closeSeichiGuide("replace");
    document.getElementById("seichi-guide")?.remove();
  }
}

async function runScreenFlowTests() {
  console.log("--- 聖地巡礼 UX v2：トップ → MV 図鑑 → 作品 → 地図・全体検索から詳細 ---");
  const root = document.createElement("div");
  root.hidden = true;
  const main = document.createElement("div");
  const spotBox = document.createElement("div");
  const routeBox = document.createElement("div");
  const back = document.createElement("button");
  const spotBack = document.createElement("button");
  root.append(main, spotBox, routeBox, back, spotBack);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const navigations = [];
  const listeners = [];
  const callbacks = {
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: createSeichiStore(createMemoryStorage()),
    storage: createMemoryStorage(),
    mapsEnabled: false,
    guideEnabled: false,
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack }, callbacks);
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-mv-hero").click();
    assertEqual([getSeichiUiStateForTest().view, main.querySelector(".seichi-search-box")?.hidden, main.querySelectorAll(".seichi-mv-work").length], ["works", true, 8], "MV・作品から探す：MV 図鑑（はじめは8作品ずつ。上の検索欄は隠して、図鑑の検索欄を使う）");
    assertEqual(main.querySelector(".seichi-mv-work .seichi-mv-work-label")?.textContent.startsWith("【1st SINGLE】"), true, "1st シングルから");
    main.querySelector("#seichi-mv-more").click();
    assertEqual(main.querySelectorAll(".seichi-mv-work").length, 16, "［もっと見る］で次の8作品");
    const mvSearch = main.querySelector("#seichi-mv-search");
    mvSearch.value = "17th";
    mvSearch.dispatchEvent(new Event("input"));
    assertEqual([main.querySelectorAll(".seichi-mv-work").length, main.querySelector(".seichi-mv-work-title")?.textContent, main.querySelector("#seichi-mv-count")?.textContent.includes("null")], [1, "絶対アイドル辞めないで", false], "図鑑の検索：17th");
    assertEqual([...main.querySelectorAll(".seichi-mv-song .seichi-mv-none")].map((element) => element.textContent.startsWith("撮影地は調べましたが、見つかっていません")), [true], "撮影地の無い曲も消さない（台帳どおりの言い方＋調べた状況）");
    main.querySelector(".seichi-mv-work-head").click();
    // 【v3】作品 → MV（曲）の一覧 → シーン一覧
    assertEqual([getSeichiUiStateForTest().view, main.querySelectorAll(".seichi-mv-song-row").length], ["mvWork", 3], "作品を開く：MV（曲）の一覧");
    const songWithScenes = [...main.querySelectorAll(".seichi-mv-song-row")].find((element) => !element.querySelector(".seichi-work-count.is-none"));
    songWithScenes.click();
    const sceneCards = [...main.querySelectorAll("#seichi-mv-scenes .seichi-scene-card")];
    assertEqual(
      [getSeichiUiStateForTest().view, sceneCards.length > 0, sceneCards.every((card) => card.querySelector(".seichi-scene-title")?.textContent && card.querySelector(".seichi-scene-place")?.textContent), sceneCards.every((card) => card.querySelectorAll(".seichi-scene-actions .seichi-button").length >= 3)],
      ["mvSong", true, true, true],
      "MV（曲）を開く：シーン一覧（場面の名前・撮影地・場所／地図／再現する／動画）"
    );
    back.click();
    assertEqual(getSeichiUiStateForTest().view, "mvWork", "［戻る］でシーン一覧 → MV（曲）の一覧");
    main.querySelector("#seichi-mv-work-map").click();
    const state = getSeichiUiStateForTest();
    assertEqual([state.tab, state.filters.spotIds.length, main.querySelector('[data-filter-banner="map"]')?.textContent.includes("絞り込み中"), main.querySelector('[data-filter-banner="map"]')?.textContent.includes("17th SINGLE")], ["map", 2, true, true], "この作品の撮影地を地図で：地図の上に「絞り込み中 2 / 177か所・何の場所か」");
    back.click();
    assertEqual([getSeichiUiStateForTest().tab, getSeichiUiStateForTest().view], ["search", "mvWork"], "地図で［戻る］→ さがす（見ていた作品のまま）");
    back.click();
    assertEqual([getSeichiUiStateForTest().view, main.querySelector("#seichi-mv-search")?.value, main.querySelectorAll(".seichi-mv-work").length], ["works", "17th", 1], "［戻る］で MV 図鑑へ：検索の言葉が残る");
    back.click();
    assertEqual([getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.spotIds.length], ["hub", 0], "［戻る］でトップへ（場所の組の絞り込みは外れる）");
    // カード：左に絵、右に文（名前・作品・場面・確認状態）
    main.querySelector("#seichi-show-all").click();
    const card = main.querySelector("#seichi-results .seichi-card");
    assertEqual([Boolean(card.querySelector(".seichi-card-visual .seichi-thumb, .seichi-card-visual .seichi-art, .seichi-card-visual .seichi-spot-photo")), Boolean(card.querySelector(".seichi-card-name")), Boolean(card.querySelector(".seichi-card-badges .seichi-badge--confirmed, .seichi-card-badges .seichi-badge--probable"))], [true, true, true], "カード：左に絵、右に名前・確認状態");
    assertEqual(main.querySelectorAll("#seichi-results .seichi-card-visual img").length > 0 && [...main.querySelectorAll("#seichi-results .seichi-card-visual img")].every((image) => image.loading === "lazy"), true, "一覧のサムネイルは遅延読み込み");
    // 全体検索から詳細を開き、［戻る］で検索の画面へ
    callbacks.navigate("appSearch");
    assertEqual(openSpotFromOutside("nippon-budokan", { returnScreen: "appSearch" }), true, "全体検索から場所の詳細を開く");
    assertEqual(navigations.at(-1), "seichiSpot", "詳細を開いた");
    spotBack.click();
    assertEqual(navigations.at(-1), "appSearch", "詳細の［戻る］で全体検索へ");
  } finally {
    root.remove();
    resetSeichiPhotoFeatureForTest();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

async function makeDummyJpeg() {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const context = canvas.getContext("2d");
  context.fillStyle = "#9ad0ff";
  context.fillRect(0, 0, 640, 480);
  context.fillStyle = "#7aa36b";
  context.fillRect(0, 340, 640, 140);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return new File([blob], "dummy.jpg", { type: "image/jpeg" });
}

function setFileInput(input, file) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

async function runSaveFlowTests() {
  console.log("--- 聖地巡礼 UX v2：写真を撮る・保存する ---");
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  const backButton = document.createElement("button");
  root.append(title, content, backButton);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const seichiStore = createSeichiStore(createMemoryStorage());
  let failNext = false;
  const realStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const photoStore = {
    ...realStore,
    add: async (meta, images) => {
      if (failNext) {
        failNext = false;
        const error = new Error("quota");
        error.name = "QuotaExceededError";
        throw error;
      }
      return realStore.add(meta, images);
    },
  };
  const ctx = {
    elements: { content, title, backButton },
    navigate: (name) => {
      document.body.dataset.screen = name;
    },
    onScreenChange: () => {},
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => (spotId === "nippon-budokan" ? { spotId, name: "日本武道館", place: "東京都千代田区", status: "confirmed", works: [], memberNames: [] } : null),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore,
    photoStore,
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1024, quota: 1024 * 1024 }) } },
  };
  try {
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("save", { spotId: "nippon-budokan", spotName: "日本武道館" }, { from: "seichiSpot" });
    assertEqual(
      [title.textContent, content.querySelector("#seichi-save-where")?.textContent.includes("この端末のアプリの中だけ"), content.querySelector("#seichi-save-where")?.textContent.includes("サーバーには送りません"), Boolean(content.querySelector("#seichi-save-camera")), content.querySelector("#seichi-save-camera")?.getAttribute("capture"), Boolean(content.querySelector("#seichi-save-file")), content.querySelectorAll("img").length],
      ["写真を撮る・保存する", true, true, true, "environment", true, 0],
      "保存の流れ：保存先の説明（端末の中だけ・送らない）→［カメラで撮る］［写真を選ぶ］（まだ画像は無い）"
    );
    setFileInput(content.querySelector("#seichi-save-file"), await makeDummyJpeg());
    assertEqual(await waitFor(() => content.querySelector("#seichi-save-preview")), true, "選んだ写真を見せる");
    // 保存に失敗したら成功に見せない
    failNext = true;
    content.querySelector("#seichi-photo-save-button").click();
    await waitFor(() => content.querySelector(".seichi-photo-save .is-warn"));
    assertEqual([Boolean(content.querySelector("#seichi-save-done")), content.querySelector("#seichi-photo-save-button")?.disabled, (await realStore.list()).length], [false, false, 0], "保存に失敗：成功に見せず、もう一度押せる");
    content.querySelector("#seichi-photo-save-button").click();
    assertEqual(await waitFor(() => content.querySelector("#seichi-save-done")), true, "保存できた：「アルバムに保存しました」");
    assertEqual(
      [(await realStore.list()).length, Boolean(content.querySelector("#seichi-save-open-album")), Boolean(content.querySelector("#seichi-save-compare")), Boolean(content.querySelector("#seichi-save-to-device")), Boolean(content.querySelector("#seichi-save-another"))],
      [1, true, true, true, true],
      "保存のあと：アルバムを見る・参考写真と比べる・端末の写真にも保存・もう1枚"
    );
    content.querySelector("#seichi-save-open-album").click();
    await waitFor(() => content.querySelector("#seichi-album-count"));
    assertEqual([title.textContent, content.querySelector("#seichi-album-count")?.textContent.startsWith("写真 1枚")], ["この場所のアルバム", true], "［アルバムを見る］で、保存した写真が見える");
  } finally {
    root.remove();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

// 【第2段階】ホームの主役カードの下の小さな入口（MV から探す・マイ巡礼）・詳細の［比べる］の入口・MV 図鑑の絞り込み1段・台帳どおりの表示
async function runPhase2Tests() {
  console.log("--- 聖地巡礼 UX v2 第2段階：小さな入口・比べるの入口・絞り込み1段・台帳 ---");
  const html = await fetchText("index.html");
  const doc = new DOMParser().parseFromString(html, "text/html");
  const card = doc.getElementById("home-card-seichi");
  assertEqual([Boolean(card?.querySelector("#seichi-home-mv")), Boolean(card?.querySelector("#seichi-home-my")), card?.querySelectorAll("img").length, Boolean(card?.querySelector("#seichi-home-link .home-seichi-text + svg.home-seichi-map"))], [true, true, 0, true], "ホーム：主役のボタン（文の右に絵）・下に［MV から探す］［マイ巡礼］");
  const homeCss = await fetchText("css/homeRenewal.css");
  assertEqual([/\.home-seichi-hero \{[^}]*#ffdcec/.test(homeCss), /\.home-seichi-map \{[^}]*flex: none;/.test(homeCss)], [true, true], "ホーム：淡いピンク〜ラベンダー〜空色・絵は決まった幅（文に重ねない）");

  // 入口：小さな入口から、MV 図鑑・マイ巡礼を直接開く（画面はにせもの）
  resetSeichiEntryForTest();
  const opened = [];
  const homeMv = document.createElement("button");
  const homeMy = document.createElement("button");
  initSeichiEntry({
    elements: { mainContainer: document.createElement("div"), homeMvLink: homeMv, homeMyLink: homeMy },
    photoElements: {},
    navigate: () => {},
    currentScreen: () => "start",
    location: { href: "https://example.test/app/index.html" },
    history: { replaceState: () => {}, state: null },
    loadModules: async () => [
      { initSeichiScreen: () => {}, openSeichi: (options) => opened.push([options.tab, options.view]), getSeichiSpotSummary: () => null, openSpot: () => {}, listSeichiSpotIds: () => [] },
      { initSeichiPhotoEntry: () => {} },
      { readSeichiShareFromUrl: () => null },
    ],
  });
  homeMv.click();
  await wait(10);
  homeMy.click();
  await wait(10);
  assertEqual(opened, [[null, "works"], ["my", null]], "ホームの［MV から探す］は MV 図鑑、［マイ巡礼］はマイ巡礼を直接開く");
  resetSeichiEntryForTest();

  // 画面：詳細の［比べる］の入口・札と重ならない訪問の1行・MV 図鑑の絞り込み1段・台帳どおり
  const root = document.createElement("div");
  root.hidden = true;
  const main = document.createElement("div");
  const spotBox = document.createElement("div");
  const back = document.createElement("button");
  root.append(main, spotBox, back);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const songIdOf = (title) => SONGS.find((song) => song.title === title)?.id;
  const ledger = [
    { songId: songIdOf("絶対アイドル辞めないで"), mv: "official", videoUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedAt: "2024-07-01", locationResearch: "not-applicable", checkedAt: "2026-12-03", note: "テストのメモ：スタジオでの撮影" },
    { songId: songIdOf("仲直りシュークリーム"), mv: "none", videoUrl: null, publishedAt: null, locationResearch: "found", checkedAt: "2026-12-03", note: null },
    { songId: songIdOf("海とレモンティー"), mv: "official", videoUrl: null, publishedAt: null, locationResearch: "partial", checkedAt: "2026-12-03", note: null },
  ];
  const callbacks = {
    navigate: (name) => {
      document.body.dataset.screen = name;
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: () => {},
    store: createSeichiStore(createMemoryStorage()),
    storage: createMemoryStorage(),
    mapsEnabled: false,
    guideEnabled: false,
    mvLedger: ledger,
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: document.createElement("div"), mainBackButton: back }, callbacks);
  try {
    openSpot("nippon-budokan", { from: "seichi" });
    assertEqual([Boolean(spotBox.querySelector("#seichi-spot-compare-quick")), spotBox.querySelector("#seichi-spot-compare-quick")?.disabled, spotBox.querySelector("#seichi-spot-scope")?.textContent.includes("確認："), spotBox.querySelector("#seichi-spot-scope")?.textContent.startsWith("訪問：")], [true, true, false, true], "詳細：4つのボタンの下に［比べる］の入口（登録されるまで押せない）。札と同じ「確認：」は出さず、訪問の1行だけ");
    let compared = null;
    registerSeichiPhotoFeature({ openCompare: ({ spotId }) => (compared = spotId) });
    spotBox.querySelector("#seichi-spot-compare-quick").click();
    assertEqual(compared, "nippon-budokan", "［参考の写真と並べて比べる］で比べる画面（保存とは別）");
    resetSeichiPhotoFeatureForTest();

    openSeichi({ returnScreen: "start", view: "works" });
    assertEqual([getSeichiUiStateForTest().view, main.querySelector("#seichi-mv-type")?.tagName, main.querySelectorAll("#seichi-mv-status .seichi-chip").length, main.querySelectorAll(".seichi-mv-filters").length], ["works", "SELECT", 4, 1], "MV 図鑑：絞り込みは1段（撮影地の状態のチップ＋種類の選ぶ欄）");
    const search = main.querySelector("#seichi-mv-search");
    search.value = "17th";
    search.dispatchEvent(new Event("input"));
    const songLine = (title) => [...main.querySelectorAll(".seichi-mv-song")].find((element) => element.querySelector(".seichi-mv-song-title")?.textContent === title);
    assertEqual(
      [songLine("絶対アイドル辞めないで")?.querySelector(".seichi-badge--mv")?.textContent, songLine("絶対アイドル辞めないで")?.querySelector(".seichi-mv-none")?.textContent.startsWith("実際の撮影地の対象外（スタジオ・アニメなど）"), songLine("仲直りシュークリーム")?.querySelector(".seichi-badge--video")?.textContent, songLine("仲直りシュークリーム")?.querySelectorAll(".seichi-mv-loc").length],
      ["MV", true, "公式の動画", 1],
      "台帳どおり：MV／公式の動画の呼び分け・撮影地の対象外。撮影地のデータは消さない"
    );
    main.querySelector(".seichi-mv-work-head").click();
    [...main.querySelectorAll(".seichi-mv-song-row")].find((element) => element.textContent.includes("絶対アイドル辞めないで")).click();
    assertEqual([main.querySelector("#seichi-research-status")?.textContent.includes("テストのメモ：スタジオでの撮影"), main.querySelector('.seichi-work-hero a[href*="AAAAAAAAAAA"]') !== null], [true, true], "MV（曲）のページ：MV の調査の状況（台帳のメモ）と、台帳の MV の URL");
  } finally {
    root.remove();
    resetSeichiPhotoFeatureForTest();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

// 【第2段階】データが増えても重くならないか（スポット 300・登場 500 のにせもののデータで測る）
function runScaleTests() {
  console.log("--- 聖地巡礼 UX v2 第2段階：データが増えたとき（300か所・登場500件） ---");
  const spots = [];
  const appearances = [];
  for (let i = 0; spots.length < 300; i += 1) {
    const base = SEICHI_SPOTS[i % SEICHI_SPOTS.length];
    spots.push({ ...base, spotId: `${base.spotId}-x${Math.floor(i / SEICHI_SPOTS.length)}` });
  }
  for (let i = 0; appearances.length < 500; i += 1) {
    const base = SEICHI_APPEARANCES[i % SEICHI_APPEARANCES.length];
    const copy = Math.floor(i / SEICHI_APPEARANCES.length);
    const spotId = `${base.spotId}-x${copy % 2}`;
    if (!spots.some((spot) => spot.spotId === spotId)) continue;
    appearances.push({ ...base, appearanceId: `${base.appearanceId}-x${copy}`, spotId });
  }
  const t0 = performance.now();
  const bigIndex = buildSeichiIndex({ spots, appearances, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  const t1 = performance.now();
  ["野口衣織", "MV", "横浜", "那須 MV", "ライブ 東京", "いおり"].forEach((query) => filterSeichiEntries(bigIndex, { query }));
  const t2 = performance.now();
  const catalog = buildMvCatalog({ songs: SONGS, discography: DISCOGRAPHY, index: bigIndex, ledger: [], profiles: MEMBER_PROFILES });
  filterMvCatalog(catalog, { query: "17th" });
  const t3 = performance.now();
  const rows = buildSeichiSearchRows(bigIndex);
  const t4 = performance.now();
  console.log(`  300か所・登場${appearances.length}件：索引 ${Math.round(t1 - t0)}ms・検索6回 ${Math.round(t2 - t1)}ms・MV 図鑑 ${Math.round(t3 - t2)}ms・全体検索の索引 ${Math.round(t4 - t3)}ms`);
  assertEqual([bigIndex.entries.length, appearances.length, rows.length], [300, 500, 300], "にせもののデータ：300か所・登場500件");
  assertEqual([t1 - t0 < 800, t2 - t1 < 400, t3 - t2 < 400, t4 - t3 < 200], [true, true, true, true], "300か所・登場500件でも、索引・検索・MV 図鑑・全体検索の索引は短い時間で作れる（PC の目安）");
  assertEqual(catalog.works.flatMap((work) => work.songs).every((row) => new Set(row.locations.map((item) => item.spotId)).size === row.locations.length), true, "データが増えても、同じ曲の撮影地は1つの場所に1回");
}

// ======================================================================
// 【第3段階】この場面を再現する・重ねて撮るカメラ・場面から探す・recreate の決まり
// ======================================================================
function runRecreateDataTests() {
  console.log("--- 聖地巡礼 UX v2 第3段階：recreate の決まり・場面から探す ---");
  assertEqual(
    [validateRecreate({ timeOfDay: "night", standHint: "そりの正面", frameHint: null, difficulty: 2 }).length, validateRecreate({}).length, validateRecreate({ timeOfDay: "noon" }).length, validateRecreate({ difficulty: 5 }).length, validateRecreate({ standHint: "" }).length, validateRecreate({ season: "冬" }).length, validateRecreate([]).length],
    [0, 0, 1, 1, 1, 1, 1],
    "recreate の形：timeOfDay は day/night/null・難しさは 1〜3/null・ヒントは120文字までの文・知らない項目は書かない"
  );
  const broken = SEICHI_APPEARANCES.slice(0, 1).map((item) => ({ ...item, recreate: { timeOfDay: "noon" } }));
  const spotIds = new Set(broken.map((item) => item.spotId));
  const result = validateSeichiData(SEICHI_SPOTS.filter((spot) => spotIds.has(spot.spotId)), broken, {});
  assertEqual(result.errors.some((message) => message.includes("recreate")), true, "データの検査：recreate の形が違えばエラー（tools/seichi/validate.mjs でも同じ検査）");
  // 【v3】検証役が確かめた表（scene_guides.json）から入れた recreate は、どれも決まった形（推測の項目・知らない項目が無い）
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.recreate).every((item) => validateRecreate(item.recreate).length === 0), true, "データの recreate は、どれも決まった形（tools/seichi/apply-scene-guides.mjs で検査して入れる）");

  const scenes = buildSceneList(index);
  assertEqual([scenes.length > 50, scenes.every((scene) => scene.videoId || scene.postUrl), scenes.every((scene) => !scene.videoId || scene.videoUrl.startsWith("https://www.youtube.com/watch?v="))], [true, true, true], "場面から探す：公式の動画・元の投稿がある場面だけ");
  const timed = filterScenes(scenes, { timeOnly: true });
  assertEqual([timed.length, timed.every((scene) => Number.isInteger(scene.appearance.timeSeconds)), scenes[0].hasTime], [SEICHI_APPEARANCES.filter((item) => Number.isInteger(item.timeSeconds) && index.byId.has(item.spotId) && index.byId.get(item.spotId).spot.visit !== "no-visit").length, true, true], "場面の時刻が分かる（timeSeconds あり）で絞れる・時刻の分かる場面を先に（【v437 仕上げ】訪問をおすすめしない場所の場面は並べない）");
  assertEqual(filterScenes(scenes, { visitOk: true }).every((scene) => scene.entry.spot.visit === "ok" && scene.entry.located), true, "一般に訪問できる（visit: ok）で絞れる");
  assertEqual([filterScenes(scenes, { kind: "mv" }).every((scene) => scene.appearance.kind === "mv"), filterScenes(scenes, { status: "fan-probable" }).every((scene) => scene.probable), filterScenes(scenes, { region: "関東" }).every((scene) => scene.entry.region === "関東")], [true, true, true], "種類・確認状態・地域で絞れる");
  assertEqual(scenes.filter((scene) => scene.difficulty).length, scenes.filter((scene) => [1, 2, 3].includes(scene.appearance.recreate?.difficulty)).length, "難しさ（行きやすさ）は、データに書いてある場面だけ");
  assertEqual(SEICHI_RECREATE_TIPS.length >= 6, true, "撮り方のコツ（共通）");
}

// テスト用のカメラ：赤一色の canvas の映像（本物のカメラは使わない）
function fakeCamera(color = "#ff0000") {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  const paint = () => {
    context.fillStyle = color;
    context.fillRect(0, 0, 160, 120);
  };
  paint();
  const timer = setInterval(paint, 50);
  const calls = [];
  let stream = null;
  return {
    calls,
    get stream() {
      return stream;
    },
    mediaDevices: {
      getUserMedia: async (constraints) => {
        calls.push(constraints);
        stream = canvas.captureStream(20);
        return stream;
      },
    },
    stop: () => clearInterval(timer),
  };
}

async function centerColor(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  const [r, g, b] = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data;
  return { r, g, b };
}

async function blueImageUrl() {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  context.fillStyle = "#0000ff";
  context.fillRect(0, 0, 160, 120);
  return canvas.toDataURL("image/png");
}

async function runOverlayCameraTests() {
  console.log("--- 聖地巡礼 UX v2 第3段階：参考の場面を重ねたカメラ（偽の getUserMedia） ---");
  assertEqual([canUseOverlayCamera(undefined), canUseOverlayCamera({}), canUseOverlayCamera({ getUserMedia: () => {} })], [false, false, true], "使えるかの判定");
  // 使えない環境・拒否：開かずに案内（呼び出し側は標準のカメラへ）
  let fallback = "";
  assertEqual([await openOverlayCamera({ mediaDevices: undefined, onFallback: (message) => (fallback = message) }), fallback.includes("標準のカメラ"), isOverlayCameraOpen()], [false, true, false], "getUserMedia が無い：開かず、標準のカメラへの案内");
  const denied = { getUserMedia: async () => { const error = new Error("denied"); error.name = "NotAllowedError"; throw error; } };
  assertEqual([await openOverlayCamera({ mediaDevices: denied, onFallback: (message) => (fallback = message) }), fallback.includes("許可されていません"), document.getElementById("seichi-camera")], [false, true, null], "許可されなかった：開かず、理由と標準のカメラへの案内");

  // 撮る：カメラの映像だけ（参考の場面〈青〉は入らない）・撮ったらトラックを止める
  const camera = fakeCamera("#ff0000");
  try {
    let captured = null;
    const ok = await openOverlayCamera({ refUrl: await blueImageUrl(), mediaDevices: camera.mediaDevices, onCapture: (file) => (captured = file) });
    const overlay = document.getElementById("seichi-camera");
    assertEqual([ok, camera.calls[0]?.audio, Boolean(camera.calls[0]?.video), overlay?.classList.contains("modal-overlay"), Boolean(overlay?.querySelector(".seichi-camera-ref")), Boolean(overlay?.querySelector(".seichi-camera-grid")), Boolean(overlay?.querySelector("#seichi-camera-opacity")), overlay?.querySelector("#seichi-camera-close")?.id.endsWith("-close")], [true, false, true, true, true, true, true, true], "重ねて撮るカメラ：映像だけ（音声なし）・参考の場面を半透明で・3分割の線・濃さ・閉じる（端末の戻るでも閉じる）");
    overlay.querySelector("#seichi-camera-opacity").value = "80";
    overlay.querySelector("#seichi-camera-opacity").dispatchEvent(new Event("input"));
    assertEqual(overlay.querySelector(".seichi-camera-ref").style.opacity, "0.8", "重ねる濃さを変えられる");
    const track = camera.stream.getTracks()[0];
    await waitFor(() => overlay.querySelector(".seichi-camera-video")?.videoWidth > 0, 6000); // テストの映像が流れ始めるまで
    overlay.querySelector("#seichi-camera-shoot").click();
    await waitFor(() => captured, 6000);
    const color = captured ? await centerColor(captured) : { r: 0, g: 0, b: 255 };
    assertEqual([Boolean(captured), color.r > 200 && color.b < 60, track.readyState, document.getElementById("seichi-camera"), isOverlayCameraOpen()], [true, true, "ended", null, false], "撮った写真はカメラの映像だけ（参考の場面は入らない）・撮ったらカメラを止める");
    // 閉じる・画面を離れる（pagehide）でも止める
    await openOverlayCamera({ mediaDevices: camera.mediaDevices });
    const track2 = camera.stream.getTracks()[0];
    document.getElementById("seichi-camera-close").click();
    await openOverlayCamera({ mediaDevices: camera.mediaDevices });
    const track3 = camera.stream.getTracks()[0];
    window.dispatchEvent(new Event("pagehide"));
    assertEqual([track2.readyState, track3.readyState, isOverlayCameraOpen()], ["ended", "ended", false], "［閉じる］・画面が隠れたとき（pagehide）もカメラを止める");
  } finally {
    closeOverlayCamera("test");
    camera.stop();
  }
}

async function runRecreateFlowTests() {
  console.log("--- 聖地巡礼 UX v2 第3段階：この場面を再現する（写真の画面） ---");
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const realStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const camera = fakeCamera("#ff0000");
  const listeners = [];
  let mediaDevices = { getUserMedia: async () => { const error = new Error("denied"); error.name = "NotAllowedError"; throw error; } };
  const ctx = {
    elements: { content, title, backButton: document.createElement("button") },
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => ({ spotId, name: "日本武道館", place: "東京都千代田区", status: "confirmed", memberNames: [], works: [{ appearanceId: "a2", kind: "tv", kindLabel: "テレビ番組", title: "テストの歌番組", date: null, videoUrl: "https://www.youtube.com/watch?v=def&t=83s", timeLabel: "1:23", postUrl: null, scene: "そりの前で歌う場面", recreate: null }] }),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore: createSeichiStore(createMemoryStorage()),
    photoStore: realStore,
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    get mediaDevices() {
      return mediaDevices;
    },
  };
  try {
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("compare", { spotId: "nippon-budokan", spotName: "日本武道館", appearanceId: "a2" }, { from: "seichiSpot" });
    const steps = [...content.querySelectorAll(".seichi-recreate-step-title")].map((element) => element.textContent.replace(/^\d/, ""));
    const videoLink = [...content.querySelectorAll("#seichi-recreate-steps a")].find((element) => element.textContent.includes("この場面を見る"));
    assertEqual(
      [title.textContent, steps, videoLink?.textContent.includes("1:23 付近"), videoLink?.href.includes("t=83s"), Boolean(content.querySelector("#seichi-cmp-ref-file")), Boolean(content.querySelector("#seichi-recreate-camera")), Boolean(content.querySelector("#seichi-cmp-mine-camera")), Boolean(content.querySelector("#seichi-recreate-tips")), content.querySelectorAll(".seichi-cmp-layouts .seichi-chip").length, content.querySelectorAll("img").length],
      ["この場面を再現する", ["参考の場面を用意する", "参考の場面を選ぶ", "同じ構図で撮る", "比べる", "自分の写真をアルバムに保存"], true, true, true, true, true, true, 3, 0],
      "この場面を再現する：①公式の動画（1:23 付近）②参考の場面を選ぶ ③重ねて撮る／標準のカメラ ④左右・スライダー・重ねる ⑤保存・撮り方のコツ（はじめは画像なし）"
    );
    // 拒否：重ねるカメラは開かず、理由と標準のカメラ（ファイルの選択）が残る
    content.querySelector("#seichi-recreate-camera").click();
    await waitFor(() => content.querySelector("#seichi-recreate-camera-message"));
    assertEqual([content.querySelector("#seichi-recreate-camera-message")?.textContent.includes("許可されていません"), Boolean(content.querySelector("#seichi-cmp-mine-camera")), document.getElementById("seichi-camera")], [true, true, null], "カメラを拒否：案内を出し、標準のカメラで撮れる");
    // 参考の場面（青）を選んで、重ねるカメラ（赤）で撮る → 保存するのは自分の写真（赤）だけ
    const blue = await (await fetch(await blueImageUrl())).blob();
    const refInput = content.querySelector("#seichi-cmp-ref-file");
    const transfer = new DataTransfer();
    transfer.items.add(new File([blue], "screenshot.png", { type: "image/png" }));
    refInput.files = transfer.files;
    refInput.dispatchEvent(new Event("change"));
    await waitFor(() => content.querySelector("#seichi-cmp-ref-status")?.textContent.includes("端末から選んだ写真"));
    mediaDevices = camera.mediaDevices;
    content.querySelector("#seichi-recreate-camera").click();
    await waitFor(() => document.getElementById("seichi-camera-shoot"));
    assertEqual(Boolean(document.querySelector("#seichi-camera .seichi-camera-ref")), true, "選んだ参考の場面を、カメラに重ねる");
    await waitFor(() => document.querySelector(".seichi-camera-video")?.videoWidth > 0, 6000); // テストの映像が流れ始めるまで
    document.getElementById("seichi-camera-shoot").click();
    // 【v437】撮ったら［マイ巡礼に保存］を1回押すだけ
    await waitFor(() => content.querySelector("#seichi-cmp-save-quick"), 8000);
    content.querySelector("#seichi-cmp-save-quick").click();
    await waitFor(() => content.querySelector("#seichi-cmp-save-message"), 8000);
    const saved = await realStore.list();
    const color = saved[0] ? await centerColor(saved[0].blob) : { r: 0, g: 0, b: 255 };
    assertEqual([saved.length, color.r > 200 && color.b < 60, isOverlayCameraOpen()], [1, true, false], "保存されるのはカメラの写真だけ（参考の場面〈青〉は入らない）・カメラは止まっている");
    // 画面を離れたら、カメラ・参考の場面を手放す
    content.querySelector("#seichi-recreate-camera").click();
    await waitFor(() => document.getElementById("seichi-camera"));
    const track = camera.stream.getTracks()[0];
    ctx.navigate("seichiSpot");
    assertEqual([track.readyState, isOverlayCameraOpen()], ["ended", false], "写真の画面を離れたら、カメラを止める");
  } finally {
    closeOverlayCamera("test");
    camera.stop();
    root.remove();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

// 【第4段階】使い方の図の本物の画像（MV のサムネイル・OpenStreetMap）。テストでは外へ出ない画像に差し替える
async function runGuideRealImageTests() {
  console.log("--- 聖地巡礼 UX v2 第4段階：使い方の図の本物の画像 ---");
  const sample = pickGuideSample(index);
  assertEqual(
    [sample?.appearanceId, sample?.timeLabel, sample?.spotName, SEICHI_APPEARANCES.find((item) => item.appearanceId === sample?.appearanceId)?.status, SEICHI_SPOTS.find((spot) => spot.spotId === sample?.spotId)?.status],
    [SEICHI_GUIDE_SAMPLE_APPEARANCE_ID, "0:18", "那須ハイランドパーク", "confirmed", "confirmed"],
    "見本：確認済み・再生位置のある MV（仲直りシュークリーム → 那須ハイランドパーク 0:18）。1か所（SEICHI_GUIDE_SAMPLE_APPEARANCE_ID）にまとめてある"
  );
  assertEqual(pickGuideSample(index, "no-such-appearance")?.appearanceId !== undefined, true, "見本の id がデータから消えても、条件に合う別の MV を使う");
  assertEqual(osmTilesAround(37.064, 139.9648, 14, 240, 110).length <= 4, true, "地図の画像は数枚だけ（多くて4枚）");
  const pixel = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
  const made = [];
  const options = (bad) => ({
    storage: createMemoryStorage(),
    sample,
    thumbUrl: (videoId) => (made.push(`thumb:${videoId}`), bad ? "data:image/png;base64,broken" : pixel),
    tileUrl: (tile) => (made.push(`tile:${tile.z}`), pixel),
    onFinish: () => {},
  });
  try {
    showSeichiGuide(options(false));
    const art = document.querySelector("#seichi-guide .seichi-guide-art");
    const imgs = [...art.querySelectorAll("img")];
    // 【v438 UX 直し I-05】1枚目は本文と同じ「近くの聖地を探す → 場所を選ぶ ＋ ほかの探し方」。地図の画像は2枚目（行く）だけ（1枚目を軽く）
    assertEqual(
      [art.dataset.realImages, imgs.length >= 1, imgs.filter((img) => img.classList.contains("seichi-guide-real-img")).every((img) => img.referrerPolicy === "no-referrer"), art.textContent.includes("近くの聖地を探す"), art.textContent.includes("MV を選ぶ"), made.includes(`thumb:${sample.videoId}`), made.some((item) => item.startsWith("tile:"))],
      ["true", true, true, true, false, true, false],
      "1枚目：［近くの聖地を探す］→ 場所のカード（本物の MV のサムネイル・referrer を送らない）。本文と合う（「MV を選ぶ」の図ではない）・地図の画像はまだ読まない"
    );
    assertEqual([art.textContent.includes("那須ハイランドパーク"), art.textContent.includes("0:18")], [true, true], "場所のカードに名前と時刻");
    document.getElementById("seichi-guide-next").click();
    const art2 = document.querySelector("#seichi-guide .seichi-guide-art");
    assertEqual(
      [art2.querySelector(".seichi-guide-osm-credit")?.textContent, art2.querySelector(".seichi-guide-osm-credit")?.href, made.some((item) => item.startsWith("tile:"))],
      ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", true],
      "2枚目（行く）：OpenStreetMap の地図とピン・出典を出す（開いたときに初めて地図の画像を読む）"
    );
    closeSeichiGuide("replace");
    showSeichiGuide(options(true));
    await waitFor(() => document.querySelector("#seichi-guide .seichi-guide-art")?.dataset.realImages === "fallback", 3000);
    const fallback = document.querySelector("#seichi-guide .seichi-guide-art");
    assertEqual([fallback?.dataset.realImages, fallback?.querySelectorAll("img").length, Boolean(fallback?.querySelector("svg"))], ["fallback", 0, true], "読み込めないとき（電波が無いなど）：今のイラストに戻す（壊れた画像を出さない）");
    closeSeichiGuide("replace");
    showSeichiGuide({ storage: createMemoryStorage(), sample, realImages: false, onFinish: () => {} });
    assertEqual(document.querySelectorAll("#seichi-guide img").length, 0, "本物の画像を使わない設定ではイラスト");
  } finally {
    closeSeichiGuide("replace");
    document.getElementById("seichi-guide")?.remove();
  }
  const sources = await fetchText("js/seichiGuide.js");
  assertEqual([/fetch\(|caches\.|indexedDB|localStorage\.setItem/.test(sources)], [false], "使い方の図の画像は保存しない（Service Worker は img.youtube.com・tile.openstreetmap.org を素通し）");
}

// ======================================================================
// 【v3】場面の名前（sceneTitle）・撮り方（確かめた情報／一般的な助言）・比べる操作
// ======================================================================
async function runV3Tests() {
  console.log("--- 聖地巡礼 v3：場面の名前・撮り方・比べる操作 ---");
  assertEqual(
    [sceneTitleOf({ sceneTitle: " ダイナーで歌う ", scene: "長い説明" }), sceneTitleOf({ scene: "海辺で踊る場面がある、とされる" }), sceneTitleOf({ scene: "", timeSeconds: 18 }), sceneTitleOf({})],
    ["ダイナーで歌う", "海辺で踊る場面", "場面（0:18 付近）", "場面"],
    "場面の名前：sceneTitle → 説明の短い形 → 「場面（0:18 付近）」（番号では呼ばない）"
  );
  const broken = SEICHI_APPEARANCES.slice(0, 1).map((item) => ({ ...item, sceneTitle: "あ".repeat(41) }));
  const spotIds = new Set(broken.map((item) => item.spotId));
  assertEqual(validateSeichiData(SEICHI_SPOTS.filter((spot) => spotIds.has(spot.spotId)), broken, {}).errors.some((message) => message.includes("sceneTitle")), true, "データの検査：sceneTitle は40文字まで");
  assertEqual(
    [recreateGuideLines(null).length, recreateGuideLines({ timeOfDay: "night", standHint: "そりの正面", frameHint: null, difficulty: 2 }).map((line) => `${line.label}:${line.text}`)],
    [0, ["時間帯:夜の場面", "立ち位置:そりの正面", "行きやすさ:●●○ 条件あり"]],
    "確かめた撮り方：ある項目だけ・行きやすさはやさしい言葉と印（1 行きやすい／2 条件あり／3 むずかしい）"
  );
  const guide = recreateGuideBox({ timeOfDay: "day", standHint: null, frameHint: "観覧車", difficulty: 1 });
  const tips = recreateTipsBox();
  assertEqual([recreateGuideBox(null), guide.querySelector(".seichi-recreate-guide-title")?.textContent, tips.querySelector("summary")?.textContent, guide.textContent.includes("●○○ 行きやすい")], [null, "この場面の撮り方（確かめた情報）", "撮り方のコツ（一般的な助言）", true], "「確かめた情報」と「一般的な助言」を見出しで分ける。recreate が無い場面には出さない");

  // 再現の流れ：撮る前の短い図・動かす写真の切りかえ・角度と位置の細かい調整
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const ctx = {
    elements: { content, title, backButton: document.createElement("button") },
    navigate: (name) => {
      document.body.dataset.screen = name;
    },
    onScreenChange: () => {},
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => ({ spotId, name: "日本武道館", place: "東京都千代田区", status: "confirmed", memberNames: [], works: [{ appearanceId: "a2", kind: "mv", kindLabel: "MV", title: "テストの MV", date: null, videoUrl: "https://www.youtube.com/watch?v=badvideoid0&t=18s", timeLabel: "0:18", postUrl: null, scene: "", sceneTitle: "そりの前で歌う", recreate: { timeOfDay: "night", standHint: null, frameHint: null, difficulty: 3 } }] }),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore: createSeichiStore(createMemoryStorage()),
    photoStore: createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() }),
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    mediaDevices: undefined,
  };
  try {
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("compare", { spotId: "nippon-budokan", appearanceId: "a2" }, { from: "seichiSpot" });
    assertEqual(
      [content.querySelector(".seichi-recreate-scene-title")?.textContent, Boolean(content.querySelector("#seichi-recreate-hints .seichi-recreate-guide-title")), content.querySelector("#seichi-recreate-hints")?.textContent.includes("●●● むずかしい"), Boolean(content.querySelector("#seichi-recreate-steps .seichi-howto")), content.querySelector("#seichi-recreate-tips summary")?.textContent],
      ["場面：そりの前で歌う", true, true, true, "撮り方のコツ（一般的な助言）"],
      "再現の流れ：場面の名前・この場面の撮り方（確かめた情報）・撮る前の短い図・撮り方のコツ（一般的な助言）"
    );
    const targets = [...content.querySelectorAll(".seichi-cmp-target .seichi-chip")].map((chip) => chip.textContent);
    const actions = [...content.querySelectorAll("#seichi-cmp-controls [data-action]")].map((button) => button.dataset.action);
    assertEqual([targets, ["rotate", "rotate-left", "rotate-right", "nudge", "reset"].every((action) => actions.includes(action))], [["参考を動かす", "自分を動かす"], true], "比べる：「参考を動かす／自分の写真を動かす」の切りかえ・90度と2度の回転・矢印で位置合わせ・元に戻す");
  } finally {
    root.remove();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

export async function runSeichiUxV2Tests() {
  runModelTests();
  runMvCatalogTests();
  await runFileAndSearchTests();
  await runArtTests();
  await runGuideTests();
  await runScreenFlowTests();
  await runSaveFlowTests();
  await runPhase2Tests();
  runScaleTests();
  runRecreateDataTests();
  await runOverlayCameraTests();
  await runRecreateFlowTests();
  await runGuideRealImageTests();
  await runV3Tests();
}
