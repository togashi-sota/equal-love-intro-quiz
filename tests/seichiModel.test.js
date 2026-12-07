// 【2026-12-03新設】聖地巡礼モード：検索・絞り込み・メンバー別の6区分・距離・Google マップの URL・GPS チェックインの判定（js/seichiModel.js）のテスト。
// テストの中で作った架空のスポット（実在の場所ではない）と、アプリの本物の曲・メンバー（表記ゆれ・愛称の確認のため）を使う。
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import {
  buildSeichiIndex,
  filterSeichiEntries,
  matchesQuery,
  splitSearchTokens,
  sectionIdsOf,
  buildMemberSections,
  listSeichiMembers,
  groupByPrefecture,
  groupByWork,
  sanitizeSeichiFilters,
  formatDistance,
  formatVideoTime,
  buildOfficialVideoUrl,
  buildGoogleMapsSearchUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsRouteUrl,
  buildGoogleMapsLegUrls,
  checkInRadiusMeters,
  judgeCheckIn,
  distanceMeters,
} from "../js/seichiModel.js";
import { validateSeichiData } from "../js/seichiSchema.js";
import { sampleSpot, sampleAppearance } from "./seichiData.test.js";
import { assertEqual } from "./test-utils.js";

const post = (author) => ({ url: "https://x.com/test/status/1", author, postedAt: "2026-01-02", platform: "x", accessible: true });

// 架空のデータ（検証も通る形）
export const FIXTURE_SPOTS = [
  sampleSpot({ spotId: "cafe-a", name: "テストカフェ 渋谷", prefecture: "東京都", city: "渋谷区", address: "東京都渋谷区テスト1-1", lat: 35.66, lng: 139.7, category: "cafe" }),
  sampleSpot({ spotId: "onsen-b", name: "テスト温泉", prefecture: "静岡県", city: "熱海市", address: null, lat: 35.1, lng: 139.07, category: "onsen", status: "fan-probable", cautions: ["公式の確認はありません"] }),
  sampleSpot({ spotId: "venue-c", name: "テストアリーナ", prefecture: "神奈川県", city: "横浜市", address: "神奈川県横浜市テスト2-2", lat: 35.45, lng: 139.63, category: "live-venue" }),
  sampleSpot({ spotId: "studio-d", name: "テスト商店街", prefecture: "大阪府", city: "大阪市", address: null, lat: null, lng: null, precision: "unknown", category: "tv-location" }),
  sampleSpot({ spotId: "hidden-e", name: "ひみつの候補", prefecture: "東京都", city: "港区", address: null, lat: 35.65, lng: 139.74, category: "mv-location", status: "unverified", evidence: "", sources: [] }),
  sampleSpot({ spotId: "collab-f", name: "テストコラボカフェ", prefecture: "東京都", city: "豊島区", address: "東京都豊島区テスト3-3", lat: 35.73, lng: 139.71, category: "collab-shop", groups: ["equal-love", "not-equal-me"] }),
  sampleSpot({ spotId: "park-g", name: "テスト公園", prefecture: "北海道", city: "札幌市", address: null, lat: 43.06, lng: 141.35, precision: "area", category: "sightseeing" }),
];
export const FIXTURE_APPEARANCES = [
  sampleAppearance({ appearanceId: "cafe-a--sns", spotId: "cafe-a", kind: "sns", title: "野口衣織の投稿", url: null, memberIds: ["noguchi-iori"], post: post("野口衣織"), date: "2026-02-01" }),
  sampleAppearance({ appearanceId: "cafe-a--mv", spotId: "cafe-a", kind: "mv", title: "＝LOVE のテスト MV", songIds: ["love"], memberIds: ["noguchi-iori", "oba-hana"], date: "2025-05-01", timeSeconds: 83 }),
  sampleAppearance({ appearanceId: "onsen-b--sns", spotId: "onsen-b", kind: "sns", title: "温泉の投稿", url: null, memberIds: ["noguchi-iori"], post: post("野口衣織"), status: "fan-probable", date: "2026-03-01" }),
  sampleAppearance({ appearanceId: "venue-c--live", spotId: "venue-c", kind: "live", title: "テストのライブ", url: "https://equal-love.jp/", memberIds: [], liveId: LIVE_EVENTS[0].id, date: "2024-01-01" }),
  sampleAppearance({ appearanceId: "studio-d--tv", spotId: "studio-d", kind: "tv", title: "テストの番組", url: "https://equal-love.jp/", memberIds: ["oba-hana"], date: "2023-01-01" }),
  sampleAppearance({ appearanceId: "hidden-e--mv", spotId: "hidden-e", kind: "mv", title: "未確認の MV", memberIds: ["noguchi-iori"], status: "unverified", evidence: "", sources: [] }),
  sampleAppearance({ appearanceId: "collab-f--collab", spotId: "collab-f", kind: "collab", title: "テストのコラボカフェ", url: "https://equal-love.jp/", memberIds: [], date: "2025-08-01" }),
  sampleAppearance({ appearanceId: "park-g--youtube", spotId: "park-g", kind: "youtube", title: "テストの YouTube", songIds: ["bokura-no-seifuku-christmas"], memberIds: ["oba-hana"], date: "2022-01-01" }),
];

export function buildFixtureIndex() {
  return buildSeichiIndex({ spots: FIXTURE_SPOTS, appearances: FIXTURE_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
}

const ids = (entries) => entries.map((entry) => entry.id);
const fakeState = (wish = [], visited = []) => ({ isWished: (id) => wish.includes(id), isVisited: (id) => visited.includes(id) });

function runIndexTests(index) {
  console.log("--- 聖地巡礼：索引 ---");
  const check = validateSeichiData(FIXTURE_SPOTS, FIXTURE_APPEARANCES, { songIds: SONGS.map((s) => s.id), memberIds: MEMBERS.map((m) => m.id), liveIds: LIVE_EVENTS.map((l) => l.id) });
  assertEqual(check.errors, [], "テストのデータは検証を通る（前提）");
  assertEqual([index.entries.length, index.hiddenCount, index.byId.has("hidden-e")], [6, 1, false], "未確認（unverified）のスポットは索引に入れない（通常の地図・一覧に出さない）");
  assertEqual(index.entries.flatMap((entry) => entry.appearances.map((item) => item.appearanceId)).includes("hidden-e--mv"), false, "未確認の登場も出さない");
  assertEqual(index.byId.get("cafe-a").appearances.map((item) => item.appearanceId), ["cafe-a--sns", "cafe-a--mv"], "1つのスポットに複数の登場（新しい順）");
  assertEqual([index.byId.get("studio-d").located, index.byId.get("cafe-a").located], [false, true], "位置の詳細が不明な場所は located: false（地図にピンを出さない）");
}

function runSearchTests(index) {
  console.log("--- 聖地巡礼：検索 ---");
  const search = (query) => ids(filterSeichiEntries(index, { query }));
  assertEqual(splitSearchTokens("  横浜　ライブ "), ["横浜", "らいぶ"], "検索語は空白（全角も）で区切り、カタカナはひらがなにそろえる");
  assertEqual(search("テストカフェ"), ["cafe-a"], "スポット名（部分一致）");
  assertEqual(search("てすとかふぇ渋谷"), ["cafe-a"], "名前の中の空白は無視して比べる（「テストカフェ 渋谷」）");
  assertEqual(search("てすとかふぇ 渋谷"), ["cafe-a"], "ひらがなでも・2つの語の組み合わせ（AND）でも探せる");
  assertEqual(search("静岡"), ["onsen-b"], "都道府県（「県」なしでも）");
  assertEqual(search("北海道"), ["park-g"], "地域・都道府県");
  assertEqual(search("関東").sort(), ["cafe-a", "collab-f", "venue-c"].sort(), "地域の名前（関東）");
  assertEqual(search("国歌"), ["cafe-a"], "曲の愛称（songs.js の searchAliases：国歌 → ＝LOVE）");
  assertEqual(search("こっか"), ["cafe-a"], "曲の愛称の読み（こっか）");
  assertEqual(search("僕クリ"), ["park-g"], "曲の愛称（僕クリ）");
  assertEqual(search("ぼくらのせいふく"), ["park-g"], "曲名の読み（部分一致）");
  assertEqual(search("国"), [], "曲の愛称は完全一致だけ（「国」では当たらない。曲名検索と同じ決まり）");
  assertEqual(search("野口衣織").sort(), ["cafe-a", "onsen-b"], "メンバーの名前（未確認の場所は出ない）");
  assertEqual(search("野口").sort(), ["cafe-a", "onsen-b"], "メンバーの名字だけ");
  assertEqual(search("いーちゃん").sort(), ["cafe-a", "onsen-b"], "メンバーの愛称（memberProfiles.js の nicknames）");
  assertEqual(search("はなまる").sort(), ["cafe-a", "park-g", "studio-d"].sort(), "大場花菜の愛称（はなまる）");
  assertEqual(search("温泉"), ["onsen-b"], "分類の名前（温泉）");
  assertEqual(search("MV撮影地"), ["cafe-a"], "区分の前の名前（MV撮影地）でも見つかる");
  assertEqual(search("写真集の撮影地"), ["cafe-a"], "区分の名前（MV・写真集の撮影地）");
  assertEqual(search("ライブ"), ["venue-c"], "登場の種類（ライブ）");
  assertEqual(search("イコラブ").length, 6, "グループの呼び方（イコラブ）は全部の場所に当たる");
  assertEqual(search("ノイミー"), ["collab-f"], "≠ME との共通の場所は「ノイミー」でも探せる");
  assertEqual(search("ひみつ"), [], "未確認の場所は検索にも出ない");
  assertEqual(search(""), ids(filterSeichiEntries(index, {})), "空の検索語は全部");
  assertEqual(matchesQuery(index.byId.get("cafe-a"), "野口 国歌"), true, "メンバーと曲の組み合わせ");
}

function runFilterTests(index) {
  console.log("--- 聖地巡礼：絞り込み・並べ替え・まとめ方 ---");
  const filter = (filters, state = null, origin = null) => ids(filterSeichiEntries(index, filters, state, origin));
  assertEqual(filter({ section: "mv" }), ["cafe-a"], "区分：MV撮影地");
  assertEqual(filter({ section: "media" }).sort(), ["park-g", "studio-d"], "区分：番組・YouTubeロケ地");
  assertEqual(filter({ section: "sns" }).sort(), ["cafe-a", "onsen-b"], "区分：本人SNS・訪問地");
  assertEqual(filter({ section: "food" }).sort(), ["cafe-a", "onsen-b", "park-g"], "区分：飲食店・観光地（分類がカフェ・温泉・観光地）");
  assertEqual(filter({ section: "live" }), ["venue-c"], "区分：ライブ・イベント");
  assertEqual(filter({ section: "collab" }), ["collab-f"], "区分：コラボ・展示");
  assertEqual(filter({ memberId: "oba-hana" }).sort(), ["cafe-a", "park-g", "studio-d"], "メンバー：その人の名前がある登場の場所");
  assertEqual(filter({ memberId: "oba-hana", includeGroupWide: true }).sort(), ["cafe-a", "collab-f", "park-g", "studio-d", "venue-c"], "メンバー＋グループ全体の場所");
  assertEqual(filter({ memberId: "oba-hana", section: "sns" }), [], "メンバー×区分：大場花菜の SNS の場所は無い（野口衣織の投稿だけの場所は出さない）");
  assertEqual(filter({ memberId: "noguchi-iori", section: "food" }).sort(), ["cafe-a", "onsen-b"], "メンバー×区分：野口衣織の飲食店・観光地");
  assertEqual(filter({ prefecture: "東京都" }).sort(), ["cafe-a", "collab-f"], "都道府県");
  assertEqual(filter({ region: "関東", section: "collab" }), ["collab-f"], "地域×区分");
  assertEqual(filter({ status: "fan-probable" }), ["onsen-b"], "確認状態：ファン調査による推定だけ");
  assertEqual(filter({ status: "confirmed" }).includes("onsen-b"), false, "確認状態：確認済みだけ");
  const state = fakeState(["venue-c", "park-g"], ["park-g", "cafe-a"]);
  assertEqual(filter({ state: "wish" }, state).sort(), ["park-g", "venue-c"], "状態：行きたい");
  assertEqual(filter({ state: "visited" }, state).sort(), ["cafe-a", "park-g"], "状態：巡礼済み");
  assertEqual(filter({ state: "unvisited" }, state).sort(), ["collab-f", "onsen-b", "studio-d", "venue-c"], "状態：未訪問");
  assertEqual(filter({ state: "wish", section: "food", query: "公園" }, state), ["park-g"], "組み合わせ：行きたい×飲食店・観光地×検索語");
  assertEqual(filter({}), ["park-g", "cafe-a", "collab-f", "venue-c", "onsen-b", "studio-d"], "並び：北から（都道府県の順・同じ県は名前の順）");
  assertEqual(filter({ sort: "new" }).slice(0, 3), ["onsen-b", "cafe-a", "collab-f"], "並び：新しい作品から");
  // 近い順：横浜（35.45, 139.63）から
  assertEqual(filter({ sort: "near" }, null, { lat: 35.45, lng: 139.63 }), ["venue-c", "cafe-a", "collab-f", "onsen-b", "park-g", "studio-d"], "並び：現在地から近い順（位置不明は最後）");
  assertEqual(filter({ sort: "near" }), filter({}), "現在地が無いときの近い順は、北から");
  // まとめ方
  const byPref = groupByPrefecture(filterSeichiEntries(index, {}));
  assertEqual(byPref.map((group) => group.key), ["北海道", "東京都", "神奈川県", "静岡県", "大阪府"], "都道府県別（北から）");
  const byWork = groupByWork(filterSeichiEntries(index, {}));
  assertEqual(byWork.length, 7, "作品別：登場ごと（1つの場所が2つの作品に入る）");
  assertEqual(byWork[0].label, "SNS の投稿｜温泉の投稿", "作品別：新しい作品から・種類つき");
  // 保存された絞り込みの読み直し
  assertEqual(sanitizeSeichiFilters({ section: "food", memberId: "nobody", state: "bad", sort: "near", prefecture: "東京都", query: 5 }, { memberIds: ["noguchi-iori"] }), {
    query: "", section: "all", sections: ["food"], memberId: "", includeGroupWide: false, prefecture: "東京都", region: "", state: "all", status: "all", sort: "north", workKey: "", spotIds: [], spotSetLabel: "", // 【UX v2】作品・場所の組は保存から戻さない
    scope: "all", country: "", // 【v437 海外】国内・海外の絞り込みも保存から戻さない
    snsPlatform: "all", snsPlatforms: [], // 【v440 SNS】Instagram・X の絞り込みも保存から戻さない（【v444】前の形 section："food" は sections へ移す）
  }, "保存された絞り込み：使えない値は初期値に（近い順は戻さない＝位置を前提にしない）");
  assertEqual(sanitizeSeichiFilters("壊れた"), sanitizeSeichiFilters({}), "壊れた保存でも初期値");
}

function runMemberTests(index) {
  console.log("--- 聖地巡礼：メンバー別（6つの区分） ---");
  const sections = buildMemberSections(index, "noguchi-iori");
  assertEqual(sections.map((section) => section.label), ["MV・写真集の撮影地", "番組・YouTubeロケ地", "本人SNS・訪問地", "飲食店・観光地", "ライブ・イベント", "コラボ・展示"], "6つの区分を必ず全部返す");
  assertEqual(sections.map((section) => section.items.map((item) => item.entry.id)), [["cafe-a"], [], ["cafe-a", "onsen-b"], ["cafe-a", "onsen-b"], [], []], "野口衣織：MV・本人SNS・飲食店観光地（温泉・カフェ）。未確認の MV は出ない");
  const snsItem = sections[2].items.find((item) => item.entry.id === "cafe-a");
  assertEqual(snsItem.appearances.map((item) => item.kind), ["sns"], "区分には、その区分の登場だけを添える（SNS の区分に MV は並べない）");
  const withGroup = buildMemberSections(index, "noguchi-iori", { includeGroupWide: true });
  assertEqual([withGroup[4].items.map((item) => item.entry.id), withGroup[5].items.map((item) => item.entry.id)], [["venue-c"], ["collab-f"]], "グループ全体の場所も表示：ライブ・コラボが入る");
  assertEqual(buildMemberSections(index, "satake-nonno").every((section) => section.items.length === 0), true, "登録が無いメンバーは全部の区分が空（場所を作らない）");
  const members = listSeichiMembers(index);
  assertEqual([members[0].id, members.find((member) => member.id === "noguchi-iori")?.count, members.find((member) => member.id === "saito-nagisa")?.graduated], ["otani-emiri", 2, true], "メンバーの一覧：現役（出席番号順）→ 卒業。数は名前が書かれた場所だけ");
  assertEqual(sectionIdsOf(index.byId.get("cafe-a")), ["mv", "sns", "food"], "1つの場所が複数の区分に入る");
  assertEqual(sectionIdsOf(index.byId.get("venue-c"), "noguchi-iori"), [], "メンバーに関係の無い場所は、そのメンバーの区分に入らない");
}

function runFormatAndLinkTests(index) {
  console.log("--- 聖地巡礼：表示・Google マップ・公式動画 ---");
  assertEqual([formatDistance(4), formatDistance(347), formatDistance(1234), formatDistance(234567), formatDistance(NaN)], ["約10m", "約350m", "約1.2km", "約235km", ""], "距離の表示");
  assertEqual([formatVideoTime(83), formatVideoTime(3723), formatVideoTime(0), formatVideoTime(null)], ["1:23", "1:02:03", "0:00", ""], "再生位置の表示");
  assertEqual(buildOfficialVideoUrl("https://www.youtube.com/watch?v=abc", 83), "https://www.youtube.com/watch?v=abc&t=83s", "公式動画：再生位置が確かめてあれば t= を付ける");
  assertEqual(buildOfficialVideoUrl("https://youtu.be/abc", 5), "https://youtu.be/abc?t=5s", "公式動画（短い URL）にも t=");
  assertEqual(buildOfficialVideoUrl("https://www.youtube.com/watch?v=abc", null), "https://www.youtube.com/watch?v=abc", "再生位置が無ければ、そのまま（時間を作らない）");
  assertEqual(buildOfficialVideoUrl("https://equal-love.jp/news/1", 83), "https://equal-love.jp/news/1", "YouTube 以外には付けない");
  const cafe = index.byId.get("cafe-a").spot;
  const park = index.byId.get("park-g").spot;
  const studio = index.byId.get("studio-d").spot;
  assertEqual(buildGoogleMapsSearchUrl(cafe), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("テストカフェ 渋谷 東京都渋谷区テスト1-1")}`, "Google マップ：施設は名前＋住所で探す（API キー不要の URL）");
  assertEqual(buildGoogleMapsSearchUrl(park), "https://www.google.com/maps/search/?api=1&query=43.06%2C141.35", "撮影エリアは座標で");
  assertEqual([buildGoogleMapsSearchUrl(studio), buildGoogleMapsDirectionsUrl(studio)], [null, null], "位置の詳細が不明ならリンクを出さない");
  assertEqual(buildGoogleMapsSearchUrl({ ...cafe, visit: "no-visit" }), null, "訪問をおすすめしない場所はリンクを出さない");
  const directions = ["walking", "transit", "driving"].map((mode) => buildGoogleMapsDirectionsUrl(park, mode));
  assertEqual(directions, ["walking", "transit", "driving"].map((mode) => `https://www.google.com/maps/dir/?api=1&destination=43.06%2C141.35&travelmode=${mode}`), "行き方：徒歩・電車・車を選べる（出発地は渡さない＝現在地をアプリから送らない）");
  assertEqual(directions.every((url) => !/key=|origin=/.test(url)), true, "行き方の URL に API キー・出発地が入らない");
  assertEqual(buildGoogleMapsDirectionsUrl(park, "flying").endsWith("travelmode=transit"), true, "知らない移動手段は電車・バスに");
  const venue = index.byId.get("venue-c").spot;
  const collab = index.byId.get("collab-f").spot;
  const route = buildGoogleMapsRouteUrl([cafe, venue, collab], "walking");
  assertEqual(route.startsWith("https://www.google.com/maps/dir/?api=1&origin=") && route.includes("&waypoints=") && route.includes("travelmode=walking"), true, "巡礼ルート：順番どおり（出発・経由・目的地）");
  assertEqual(buildGoogleMapsRouteUrl([cafe, venue, collab], "transit"), null, "電車・バスはまとめた経路にしない（区間ごと）");
  assertEqual(buildGoogleMapsRouteUrl([cafe, venue, collab, park, cafe, venue], "walking"), null, "6か所以上はまとめた経路にしない（スマホの経由地は3か所まで）");
  assertEqual(buildGoogleMapsRouteUrl([cafe, studio], "walking"), null, "位置不明の場所を含むときはまとめない");
  const legs = buildGoogleMapsLegUrls([cafe, studio, venue], "transit");
  assertEqual([legs.length, Boolean(legs[0].url), Boolean(legs[1].url)], [2, false, false], "区間ごとのリンク（位置不明の区間はリンクなし）");
}

function runCheckInTests(index) {
  console.log("--- 聖地巡礼：GPS チェックインの判定 ---");
  const venue = index.byId.get("venue-c").spot; // ライブ会場・施設の代表地点
  const park = index.byId.get("park-g").spot; // 観光地・撮影エリア
  const cafe = index.byId.get("cafe-a").spot; // カフェ・施設
  assertEqual([checkInRadiusMeters(venue), checkInRadiusMeters(park), checkInRadiusMeters(cafe), checkInRadiusMeters({ precision: "exact", category: "cafe" })], [500, 450, 300, 100], "距離の基準：位置の精度と場所の広さで決める");
  const at = (spot, dLatMeters, accuracy) => ({ lat: spot.lat + dLatMeters / 111320, lng: spot.lng, accuracy });
  const near = judgeCheckIn(cafe, at(cafe, 120, 20));
  assertEqual([near.result, Math.round(near.distance / 10) * 10], ["ok", 120], "範囲内（120m・誤差20m）→ チェックインできる");
  assertEqual(judgeCheckIn(cafe, at(cafe, 1000, 20)).result, "far", "範囲外（1km）→ できない");
  assertEqual(judgeCheckIn(cafe, at(cafe, 400, 120)).result, "ok", "誤差の分だけ広げる（400m・誤差120m → 300＋120 以内）");
  assertEqual(judgeCheckIn(cafe, at(cafe, 500, 280)).result, "far", "誤差で広げるのは150mまで（500m・誤差280m → 450m を超える）");
  assertEqual(judgeCheckIn(cafe, at(cafe, 50, 800)).result, "inaccurate", "誤差が大きすぎる（800m）→ 確かめられなかった（近くでもチェックインにしない）");
  assertEqual(judgeCheckIn(cafe, { lat: NaN, lng: 1, accuracy: 10 }).result, "inaccurate", "位置が読めない → 確かめられなかった");
  assertEqual(judgeCheckIn(index.byId.get("studio-d").spot, at(cafe, 0, 10)).result, "no-location", "位置の詳細が不明な場所は GPS では確かめない");
  assertEqual(judgeCheckIn(venue, at(venue, 520, 30)).result, "ok", "広い会場は500m＋誤差まで（520m・誤差30m）");
  assertEqual(judgeCheckIn(venue, at(venue, 650, 30)).result, "far", "広い会場でも 530m を超えたら範囲外");
  assertEqual(Math.round(distanceMeters(cafe, at(cafe, 120, 0))), 120, "距離の計算（前提）");
}

export async function runSeichiModelTests() {
  const index = buildFixtureIndex();
  runIndexTests(index);
  runSearchTests(index);
  runFilterTests(index);
  runMemberTests(index);
  runFormatAndLinkTests(index);
  runCheckInTests(index);
}
