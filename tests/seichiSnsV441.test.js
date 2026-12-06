// 【2026-12-07 v441】聖地の掲載基準の見直し（SNS・公式情報・ファン調査）のテスト
// 記録：C:\EqualLove-ai-lab\v441\seichi-sns\NOTES.md
// ・私的な外出の近況投稿（ディズニー・市川市動植物園・群馬サファリパークの Instagram・昭和記念公園の Instagram・新江ノ島水族館の X）を公開データから外した。
//   公開作品（本人の YouTube の回）・公式コラボの登場は残す
// ・外した場所の利用者の記録（行きたい・行った・ルート・聖地の写真・フォトスタジオの作品）は、端末から消えない・読み込みで落ちない
// ・情報源の種類（sources[].kind・任意）：決まった値だけ。ファンの調査だけを根拠に「確認済み」にしない
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { validateSeichiData, SEICHI_SOURCE_KINDS, isFanSourceKind } from "../js/seichiSchema.js";
import { buildSeichiIndex, countMyRecords, buildVisitTimeline } from "../js/seichiModel.js";
import { createSeichiStore, createMemoryStorage, SEICHI_STORAGE_KEY, sanitizeSeichiState } from "../js/seichiStore.js";
import { sanitizePhotoMeta } from "../js/seichiPhotoStore.js";
import { sanitizeWorkMeta } from "../js/photoStudioStore.js";
import { buildDayRecords } from "../js/seichiPersonalSection.js";
import { assertEqual } from "./test-utils.js";

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
// v440 R-18 と v441 で公開データから外した場所（利用者の端末の記録に残っているかもしれない）
const REMOVED_SPOT_IDS = ["kinunoyu", "meiji-jingu-stadium", "tokyo-disney-resort", "ichikawa-zoo"];
const REMOVED_APPEARANCE_IDS = [
  "tokyo-disney-resort--takamatsu-birthday-2024",
  "tokyo-disney-resort--anmai-insta-2026",
  "tokyo-disney-resort--noguchi-insta-2026",
  "tokyo-disney-resort--morohashi-insta-2025",
  "tokyo-disney-resort--takiwaki-insta-2026",
  "gunma-safari-park--otani-insta-2026",
  "showa-kinen-park--otani-insta-2026",
  "ichikawa-zoo--takamatsu-x-2026",
  "enoshima-aquarium--noguchi-x-2019",
  "kinunoyu--noguchi-insta-2025",
  "meiji-jingu-stadium--takiwaki-x-2026",
];

function runCriteriaTests() {
  console.log("--- v441 掲載基準：私的な外出の近況投稿を外し、公開作品・公式活動は残す ---");
  const leftSpots = REMOVED_SPOT_IDS.filter((id) => SEICHI_SPOTS.some((spot) => spot.spotId === id) || SEICHI_SEARCH_SPOTS.some((row) => row[0] === id) || SEICHI_SPOT_PHOTOS.some((photo) => photo.spotId === id));
  assertEqual(leftSpots, [], "外した場所（きぬの湯・神宮球場・ディズニー・市川市動植物園）が、データ・軽い索引・場所の写真に残っていない");
  assertEqual(REMOVED_APPEARANCE_IDS.filter((id) => SEICHI_APPEARANCES.some((item) => item.appearanceId === id)), [], "外した登場（休日・誕生日・連休の近況投稿）が残っていない");
  // 公開作品・公式活動の登場は残る
  const kept = ["gunma-safari-park--mirinya-yt-2026", "showa-kinen-park--mirinya-picnic-2026", "enoshima-aquarium--kurage-no-soudan-2019"];
  assertEqual(kept.filter((id) => SEICHI_APPEARANCES.some((item) => item.appearanceId === id)), kept, "本人の YouTube の回（公開作品）・公式コラボの登場は残る");
  const showa = SEICHI_SPOTS.find((spot) => spot.spotId === "showa-kinen-park");
  assertEqual([showa?.status, showa?.confirmScope], ["fan-probable", "fan-estimate"], "昭和記念公園は、残る登場がファン調査の推定だけなので、場所も推定");
  const enoshima = SEICHI_SPOTS.find((spot) => spot.spotId === "enoshima-aquarium");
  assertEqual([enoshima?.confirmScope, (enoshima?.sources ?? []).some((source) => /x\.com/.test(source.url))], ["featured", false], "新江ノ島水族館は公式コラボの場所（私的な外出の X を根拠に残さない）");
  // 「SNS」の登場は、公式の告知・公式の遠征・取材など（私的な外出の近況投稿でない）。言葉で見張る
  const privateWords = /休日|オフの日|誕生日|夏休み|プライベート|家族|帰省|実家|地元の|行きつけ|通っている|宿泊|ひとり旅|一人旅/;
  const snsHits = SEICHI_APPEARANCES.filter((item) => item.kind === "sns" && privateWords.test(`${item.title ?? ""} ${item.scene ?? ""} ${item.sceneTitle ?? ""}`)).map((item) => item.appearanceId);
  assertEqual(snsHits, [], "SNS の登場の説明に、休日・誕生日・家族・帰省・行きつけなどの言葉が無い");
  const memberSns = SEICHI_APPEARANCES.filter((item) => item.kind === "sns" && item.evidenceKind === "member-post" && item.post && item.post.url === null).map((item) => item.appearanceId);
  assertEqual(memberSns, [], "本人の SNS の登場は、投稿そのものを確かめたものだけ（投稿の URL が無い近況投稿は載せない）");
}

function runUserDataTests() {
  console.log("--- v441 外した場所の利用者の記録（行きたい・行った・ルート・写真）を消さない ---");
  const storage = createMemoryStorage();
  const saved = {
    version: 1,
    wish: { "tokyo-disney-resort": 1700000000000, "ichikawa-zoo": 1700000000001, kinunoyu: 1700000000002, "makuhari-event-hall": 1700000000003 },
    visits: [
      { visitId: "v-old-disney", spotId: "tokyo-disney-resort", date: "2026-07-24", method: "manual", memo: "思い出", createdAt: 1700000000000 },
      { visitId: "v-old-zoo1", spotId: "ichikawa-zoo", date: "2026-04-06", method: "gps", memo: "", createdAt: 1700000000001 },
      { visitId: "v-makuhari", spotId: "makuhari-event-hall", date: "2026-11-01", method: "manual", memo: "", createdAt: 1700000000002 },
    ],
    routes: [{ routeId: "r-old-route", name: "前のルート", spotIds: ["tokyo-disney-resort", "makuhari-event-hall", "ichikawa-zoo"], createdAt: 1700000000000, updatedAt: 1700000000000 }],
  };
  storage.setItem(SEICHI_STORAGE_KEY, JSON.stringify(saved));
  const store = createSeichiStore(storage, { now: () => 1800000000000, random: () => 0.5 });
  const snap = store.snapshot();
  assertEqual([Object.keys(snap.wish).length, snap.visits.length, snap.routes[0]?.spotIds.length], [4, 3, 3], "読み込み：データに無い場所の行きたい・行った・ルートも、そのまま読める（捨てない）");
  // 別の操作で保存し直しても、外した場所の記録は残る
  store.setWished("makuhari-messe-mall", true);
  store.addVisit("makuhari-event-hall", { date: "2026-12-01" });
  const after = sanitizeSeichiState(storage.getItem(SEICHI_STORAGE_KEY));
  assertEqual(
    [after.wish["tokyo-disney-resort"], after.wish["ichikawa-zoo"], after.wish.kinunoyu, after.visits.filter((visit) => ["tokyo-disney-resort", "ichikawa-zoo"].includes(visit.spotId)).length, after.routes[0].spotIds],
    [1700000000000, 1700000000001, 1700000000002, 2, ["tokyo-disney-resort", "makuhari-event-hall", "ichikawa-zoo"]],
    "保存し直しても：外した場所の行きたい・訪問の記録・ルートの中の場所が端末に残る（バックアップにも入る）",
  );
  // 画面の数は、今のデータにある場所だけ（落ちない）
  const counts = countMyRecords(INDEX, store);
  assertEqual(counts, { wish: 2, visited: 1, visits: 2 }, "マイ巡礼の数：今のデータにある場所だけを数える（外した場所で落ちない）");
  assertEqual(buildVisitTimeline(INDEX, store).flatMap((month) => month.items.map((item) => item.entry.id)).sort(), ["makuhari-event-hall", "makuhari-event-hall"], "行った日の並び：データに無い場所の記録は出さない（消してはいない）");
  // 聖地の写真（IndexedDB の記録）：データに無い場所の写真も形として正しく、日ごとのふり返りに名前つきで出る
  const photo = sanitizePhotoMeta({ photoId: "p-old-disney", spotId: "tokyo-disney-resort", visitId: "v-old-disney", date: "2026-07-24", memo: "パーク", createdAt: 1700000000000 });
  assertEqual([photo?.spotId, photo?.visitId, photo?.memo], ["tokyo-disney-resort", "v-old-disney", "パーク"], "聖地の写真：データから外した場所の写真も、記録として読める（捨てない）");
  const days = buildDayRecords({ visits: store.allVisits(), entriesById: INDEX.byId, memories: [], photos: [photo] });
  const item = days.flatMap((day) => day.items).find((row) => row.spotId === "tokyo-disney-resort");
  assertEqual([item?.name, item?.photos.length], ["このアプリの版に無い場所", 1], "マイ巡礼の日ごとのふり返り：外した場所の写真は「このアプリの版に無い場所」として出る（写真は見られる）");
  // フォトスタジオ（思い出アルバム）に写した聖地の写真：場所の id が残っていても作品は読める
  const work = sanitizeWorkMeta({ workId: "w-old-disney", kind: "plain", photoIds: ["ph-1"], albumId: "seichi", seichiSpotId: "tokyo-disney-resort", placeName: "東京ディズニーリゾート", createdAt: 1700000000000 });
  assertEqual([work?.seichiSpotId, work?.placeName], ["tokyo-disney-resort", "東京ディズニーリゾート"], "思い出アルバムの聖地の作品：場所の id と名前はそのまま（データから外しても作品は消えない）");
}

function runSourceKindTests() {
  console.log("--- v441 情報源の種類（sources[].kind・任意）とファン調査の推定 ---");
  assertEqual([isFanSourceKind("fan-blog"), isFanSourceKind("matome"), isFanSourceKind("official"), isFanSourceKind(undefined)], [true, true, false, false], "ファンの調査の種類：fan-… と matome");
  const base = (status, kinds) => ({
    spotId: "test-spot",
    name: "テストの公園",
    prefecture: "東京都",
    city: "港区",
    address: null,
    lat: 35.65,
    lng: 139.74,
    precision: "facility",
    category: "sightseeing",
    groups: ["equal-love"],
    status,
    confirmScope: status === "fan-probable" ? "fan-estimate" : "filmed-at-facility",
    evidence: "テスト",
    visit: "ok",
    cautions: ["テスト"],
    closed: null,
    sources: kinds.map((kind, i) => ({ label: `情報源${i}`, url: `https://example.com/${i}`, ...(kind ? { kind } : {}) })),
    lastChecked: "2026-12-07",
  });
  const appearance = (status, kinds) => ({
    appearanceId: "test-spot--work",
    spotId: "test-spot",
    kind: "magazine",
    title: "テストの写真集",
    date: null,
    songIds: [],
    memberIds: [],
    liveId: null,
    status,
    evidence: "テスト",
    evidenceKind: status === "fan-probable" ? "fan-research" : "official-statement",
    sources: kinds.map((kind, i) => ({ label: `情報源${i}`, url: `https://example.com/a${i}`, ...(kind ? { kind } : {}) })),
  });
  const errorsOf = (spot, item) => validateSeichiData([spot], [item]).errors;
  assertEqual(errorsOf(base("fan-probable", ["fan-blog", "fan-note"]), appearance("fan-probable", ["fan-blog"])), [], "ファンの調査だけの根拠で「ファン調査の推定」は通る");
  assertEqual(errorsOf(base("confirmed", ["fan-blog"]), appearance("confirmed", ["official"])).some((text) => text.includes("全部ファンの調査")), true, "ファンの調査だけの根拠で「確認済み」の場所は止まる");
  assertEqual(errorsOf(base("confirmed", ["official"]), appearance("confirmed", ["fan-x", "matome"])).some((text) => text.includes("全部ファンの調査")), true, "ファンの調査だけの根拠で「確認済み」の登場は止まる");
  assertEqual(errorsOf(base("confirmed", ["official", "fan-blog"]), appearance("confirmed", [undefined])), [], "公式とファンの両方・種類の無い古い情報源は今までどおり通る");
  assertEqual(errorsOf(base("confirmed", ["sns-rumor"]), appearance("confirmed", ["official"])).some((text) => text.includes("kind「sns-rumor」")), true, "決まっていない種類は止まる");
  // 本物のデータ：kind は決まった値だけ・確認済みの根拠がファンだけのものは無い
  const all = [...SEICHI_SPOTS, ...SEICHI_APPEARANCES].flatMap((item) => item.sources ?? []);
  assertEqual(all.filter((source) => source.kind !== undefined && !SEICHI_SOURCE_KINDS.includes(source.kind)).length, 0, "本物のデータ：情報源の種類は決まった値だけ");
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) });
  assertEqual(result.errors, [], "本物のデータ：検証のエラーが無い");
}

function runFanDataTests() {
  console.log("--- v441 ファン調査・公式情報の取り込み（fan-research-1/2・調査 A〜D） ---");
  const added = SEICHI_APPEARANCES.filter((item) => /--(fr[12]-\d{4}|track-[a-d]-\d{3})$/.test(item.appearanceId));
  assertEqual(added.length >= 150, true, `取り込んだ登場が 150 件以上ある（${added.length}）`);
  const spotIds = new Set(added.map((item) => item.spotId));
  const spots = SEICHI_SPOTS.filter((spot) => spotIds.has(spot.spotId) && spot.lastChecked === "2026-12-07");
  // ファン調査の推定：登場の根拠は fan-research、情報源にファンの投稿・記事そのものの URL（トップページでない）
  const fan = added.filter((item) => item.status === "fan-probable");
  assertEqual(fan.every((item) => item.evidenceKind === "fan-research" && item.sources.length > 0 && item.sources.every((source) => /^https:\/\/[^/]+\/.+/.test(source.url) && SEICHI_SOURCE_KINDS.includes(source.kind))), true, "推定の登場：根拠の種類は fan-research・情報源は個別のページの URL で、種類（公式・ファン・施設）が付いている");
  assertEqual(added.filter((item) => item.status === "confirmed").every((item) => item.sources.some((source) => !isFanSourceKind(source.kind))), true, "確認済みの登場：公式・施設・本人などの情報源が少なくとも1つある");
  // 新しい場所：地図で点を確かめられる（座標あり）・訪問できる・推定は注意書きつき
  const newSpots = spots.filter((spot) => !SEICHI_APPEARANCES.some((item) => item.spotId === spot.spotId && !/--(fr[12]-\d{4}|track-[a-d]-\d{3})$/.test(item.appearanceId)));
  assertEqual(newSpots.length >= 100, true, `新しい場所が 100 か所以上（${newSpots.length}）`);
  assertEqual(newSpots.filter((spot) => typeof spot.lat !== "number" || spot.precision === "unknown").map((spot) => spot.spotId), [], "新しい場所は座標がある（地区の代表点だけ・座標なしの候補は調査中のまま）");
  assertEqual(newSpots.filter((spot) => spot.visit !== "ok").map((spot) => spot.spotId), [], "新しい場所は一般に訪問できる場所");
  assertEqual(newSpots.filter((spot) => spot.status === "fan-probable" && !spot.cautions.some((text) => text.includes("推定"))).map((spot) => spot.spotId), [], "推定の場所には「ファンの調査による推定」の注意書き");
  // 私生活・宿泊先・閉店に当たる名前が無い
  const banned = /旅館|ホテル|ゲストハウス|コテージ|民宿|キャンプ場|自宅|実家|閉店|閉園/;
  assertEqual(newSpots.filter((spot) => banned.test(`${spot.name} ${spot.evidence}`)).map((spot) => spot.spotId), [], "新しい場所に宿泊先・自宅・閉店の場所が無い");
  assertEqual(["seven-x-seven-ishigaki", "kasugatei-kanda", "costco-kawasaki", "inaseya-sangenjaya", "hirokiya-roppongi", "nosoko-dake"].map((id) => SEICHI_SPOTS.some((spot) => spot.spotId === id)), [false, false, false, false, false, true], "宿泊先・日常の行きつけと読める店・はしご酒の並びは載せない（公式のロケ地の野底岳は載せる）");
  // 写真集・特典映像の種類と区分
  assertEqual([added.some((item) => item.kind === "photobook"), added.some((item) => item.kind === "bonus-video")], [true, true], "写真集（photobook）・CD の特典映像（bonus-video）の登場がある");
  // ファンの X の投稿へのリンク：SNS の絞り込みに出る（post.platform）
  const withX = added.filter((item) => [item.post, ...(item.posts ?? [])].some((post) => post?.platform === "x"));
  assertEqual(withX.length > 0 && withX.every((item) => /^https:\/\/(x|twitter)\.com\/[^/]+\/status\/\d+/.test(item.post.url)), true, `X の投稿 URL が分かった登場は post に X の投稿の個別 URL（${withX.length}件）`);
  // MV の推定の登場は関連メンバーを付けない（場面とメンバーの対応が確かめにくい）
  assertEqual(added.filter((item) => item.kind === "mv" && item.status === "fan-probable" && item.memberIds.length > 0).map((item) => item.appearanceId), [], "MV のファン調査の推定は、関連メンバーを付けない（取りまとめ役の判断）");
}

export async function runSeichiSnsV441Tests() {
  runCriteriaTests();
  runUserDataTests();
  runSourceKindTests();
  runFanDataTests();
}
