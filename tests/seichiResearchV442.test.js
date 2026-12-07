// 【2026-12-07 v442】聖地の追加調査（調査中の候補の見直し・未調査の情報源）・宿泊先を載せない・写真集の撮影地の分類のテスト
// 記録：C:\EqualLove-ai-lab\v442\seichi-research\NOTES.md
// ・宿泊先（seven x seven 石垣など）は載せない（本人の決定 2026-12-07）。名前が宿泊施設に見える場所は lodgingUse（撮影施設・会場・屋外）が要る
// ・MV の撮影地と写真集の撮影地はデータで分ける（場所の分類 photobook-location）。利用者向けの区分「MV撮影地」ではまとめて絞り込める
// ・取り込んだ場所：座標・根拠・注意書きがあり、確認済みは公式などの根拠を持つ。閉店・宿泊・私生活の候補は入っていない
// ・外した場所の利用者の記録は消えない
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import {
  validateSeichiData,
  SEICHI_CATEGORIES,
  SEICHI_CATEGORY_LABELS,
  SEICHI_SECTIONS,
  SEICHI_LODGING_USES,
  SEICHI_EXCLUDED_LODGING_SPOT_IDS,
  looksLikeLodging,
  isFanSourceKind,
} from "../js/seichiSchema.js";
import { buildSeichiIndex, countMyRecords } from "../js/seichiModel.js";
import { createSeichiStore, createMemoryStorage, SEICHI_STORAGE_KEY, sanitizeSeichiState } from "../js/seichiStore.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const NEW_APPEARANCES = SEICHI_APPEARANCES.filter((item) => item.appearanceId.includes("--v442-"));
const spotOf = (spotId) => SEICHI_SPOTS.find((spot) => spot.spotId === spotId);
const clone = (value) => JSON.parse(JSON.stringify(value));

function runLodgingTests() {
  // 宿泊先として載せないと決めた場所はデータに無い
  assertEqual(SEICHI_EXCLUDED_LODGING_SPOT_IDS.filter((id) => spotOf(id)), [], "宿泊先として載せないと決めた場所（seven x seven 石垣など）はデータに無い");
  assertEqual(SEICHI_EXCLUDED_LODGING_SPOT_IDS.includes("seven-x-seven-ishigaki"), true, "seven x seven 石垣は載せない一覧にある");
  assertEqual(SEICHI_SPOTS.some((spot) => /seven x seven/i.test(spot.name)), false, "seven x seven の名前の場所が無い");
  // 名前が宿泊施設に見える場所は、何として載せるかが書いてある
  const lodgingLike = SEICHI_SPOTS.filter(looksLikeLodging);
  assertEqual(lodgingLike.every((spot) => SEICHI_LODGING_USES.includes(spot.lodgingUse)), true, "名前が宿泊施設に見える場所は lodgingUse がある");
  assertEqual(lodgingLike.map((spot) => spot.spotId).sort(), ["hotel-nishinagato-resort", "kotakizawa-campground", "shinagawa-stellar-ball"], "宿泊施設に見える名前の場所は3か所（MV のロケ地として公表されたホテル・ホテルの中のホール・MV の沢があるキャンプ場）");
  assertEqual(spotOf("hotel-nishinagato-resort")?.lodgingUse, "filming-facility", "観光協会が MV のロケ地と公表したホテルは撮影施設として区別");
  assertEqual(spotOf("hotel-nishinagato-resort")?.visit, "no-visit", "撮影施設のホテルは訪問を勧めない（今までどおり）");
  assertEqual([looksLikeLodging({ name: "ラフォーレ原宿" }), looksLikeLodging({ name: "上海ディズニーリゾート" }), looksLikeLodging({ name: "太田尻海岸（うのしまヴィラ前の浜）" })], [false, false, false], "原宿・テーマパークのリゾート・かっこの中の宿の名前は宿泊施設と見なさない");
  assertEqual([looksLikeLodging({ name: "seven x seven 石垣" }), looksLikeLodging({ name: "奥日光小西ホテル" }), looksLikeLodging({ name: "松乃温泉 水香園" }), looksLikeLodging({ name: "河口湖カントリーコテージBan" })], [true, true, true, true], "宿泊施設の名前は見分ける");

  // 検証で止まる：宿泊先を足そうとしたとき・lodgingUse が無いとき・推定の撮影施設
  const base = { spots: clone(SEICHI_SPOTS), appearances: clone(SEICHI_APPEARANCES) };
  const sample = clone(spotOf("nexus-farm-okuma"));
  const tryAdd = (patch) => {
    const spot = { ...sample, ...patch };
    const appearance = { ...clone(SEICHI_APPEARANCES.find((item) => item.spotId === "nexus-farm-okuma")), appearanceId: `${spot.spotId}--test`, spotId: spot.spotId };
    return validateSeichiData([...base.spots, spot], [...base.appearances, appearance], KNOWN).errors.filter((text) => text.includes(spot.spotId));
  };
  assertEqual(tryAdd({ spotId: "seven-x-seven-ishigaki", name: "テスト用の場所 A", lat: 24.33, lng: 124.16 }).some((text) => text.includes("宿泊先")), true, "宿泊先の一覧の ID は検証で止まる");
  assertEqual(tryAdd({ spotId: "test-hotel", name: "テストホテル", lat: 24.33, lng: 124.16 }).some((text) => text.includes("宿泊施設に見えます")), true, "宿泊施設の名前で lodgingUse が無いと止まる");
  assertEqual(tryAdd({ spotId: "test-hotel", name: "テストホテル", lat: 24.33, lng: 124.16, lodgingUse: "filming-facility", status: "fan-probable", confirmScope: "fan-estimate" }).some((text) => text.includes("確認済みの場所だけ")), true, "推定の宿泊施設を撮影施設として載せると止まる");
  assertEqual(tryAdd({ spotId: "test-hall", name: "テストホテル ホール", lat: 24.33, lng: 124.16, lodgingUse: "venue" }), [], "ホテルの中の会場は lodgingUse: venue で載せられる");
  assertEqual(tryAdd({ spotId: "test-hall", name: "テスト会場", lat: 24.33, lng: 124.16, lodgingUse: "stay" }).some((text) => text.includes("lodgingUse は")), true, "lodgingUse は決まった値だけ");
}

function runPhotobookCategoryTests() {
  assertEqual([SEICHI_CATEGORIES.includes("photobook-location"), SEICHI_CATEGORY_LABELS["photobook-location"]], [true, "写真集撮影地"], "写真集撮影地の分類がある");
  const kindsOf = (spotId) => [...new Set(SEICHI_APPEARANCES.filter((item) => item.spotId === spotId).map((item) => item.kind))];
  const photobookOnly = SEICHI_SPOTS.filter((spot) => kindsOf(spot.spotId).join() === "photobook");
  assertEqual(photobookOnly.length >= 15, true, `登場が写真集だけの場所が15か所以上（${photobookOnly.length}）`);
  assertEqual(photobookOnly.every((spot) => spot.category === "photobook-location"), true, "登場が写真集だけの場所の分類は写真集撮影地（MV撮影地と分ける）");
  assertEqual(SEICHI_SPOTS.filter((spot) => spot.category === "mv-location").every((spot) => !kindsOf(spot.spotId).includes("photobook") || kindsOf(spot.spotId).includes("mv")), true, "MV撮影地の分類の場所に、写真集だけの場所が無い");
  assertEqual(SEICHI_SPOTS.filter((spot) => spot.category === "photobook-location").every((spot) => !kindsOf(spot.spotId).includes("mv")), true, "写真集撮影地の分類の場所に MV の登場が無い");
  // 利用者向けの区分は今までどおり「MV撮影地」で写真集もまとめて絞り込める
  const mvSection = SEICHI_SECTIONS.find((section) => section.id === "mv");
  assertEqual(mvSection.kinds.includes("photobook") && mvSection.kinds.includes("mv"), true, "区分「MV撮影地」は MV と写真集をまとめて絞り込める");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  assertEqual(Boolean(index), true, "新しい分類でも索引が作れる");
  // 同じ雑誌の登場の重複を1件にした
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.spotId === "sakuta-beach" && /週刊プレイボーイ 2017/.test(item.title)).length, 1, "作田海水浴場の週プレ 2017 No.38 の登場は1件");
}

function runImportedDataTests() {
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN);
  assertEqual(result.errors, [], "聖地のデータの検証にエラーが無い");
  assertEqual(SEICHI_SEARCH_SPOTS.length, SEICHI_SPOTS.filter((spot) => spot.status !== "unverified").length, "検索の要約の件数がデータと同じ");
  assertEqual(NEW_APPEARANCES.length >= 65, true, `v442 で足した登場が65件以上（${NEW_APPEARANCES.length}）`);
  const newSpots = [...new Set(NEW_APPEARANCES.map((item) => item.spotId))].map(spotOf).filter((spot) => spot.lastChecked === "2026-12-07" && NEW_APPEARANCES.some((item) => item.spotId === spot.spotId) && SEICHI_APPEARANCES.filter((item) => item.spotId === spot.spotId).every((item) => item.appearanceId.includes("--v442-")));
  assertEqual(newSpots.length >= 50, true, `v442 の新しい場所が50か所以上（${newSpots.length}）`);
  assertEqual(newSpots.every((spot) => typeof spot.lat === "number" && typeof spot.lng === "number"), true, "新しい場所はどれも座標がある");
  assertEqual(newSpots.every((spot) => spot.visit === "ok" && spot.closed === null), true, "新しい場所は営業中の公開スポット");
  assertEqual(newSpots.every((spot) => !looksLikeLodging(spot)), true, "新しい場所に宿泊施設が無い");
  assertEqual(newSpots.filter((spot) => spot.status === "fan-probable").every((spot) => spot.cautions.some((text) => text.includes("推定"))), true, "推定の新しい場所には「推定」の注意書きがある");
  assertEqual(NEW_APPEARANCES.filter((item) => item.status === "confirmed").every((item) => item.sources.some((source) => source.kind && !isFanSourceKind(source.kind))), true, "確認済みの新しい登場は公式などの根拠を持つ");
  assertEqual(NEW_APPEARANCES.filter((item) => item.status === "fan-probable").every((item) => item.evidenceKind === "fan-research"), true, "推定の新しい登場の根拠の種類はファンの調査");
  assertEqual(NEW_APPEARANCES.filter((item) => item.kind === "mv" && item.status === "fan-probable").every((item) => item.memberIds.length === 0), true, "MV のファン調査の推定にはメンバーを付けない");
  assertEqual(NEW_APPEARANCES.every((item) => item.sources.every((source) => /^https:\/\//.test(source.url) && !/msearch\.gsi\.go\.jp/.test(source.url))), true, "根拠は https の個別のページ（住所検索の URL は入れない）");
  // 載せないと決めた候補が入っていない
  const names = SEICHI_SPOTS.map((spot) => spot.name).join("\n");
  ["水香園", "オクマ プライベートビーチ", "コテージBan", "小西ホテル", "マホロバ", "Marriott", "JALシティ", "マリバゴ", "ノースサファリ", "マリーナホップ", "としまえん", "喫茶ロマン", "新千歳空港"].forEach((word) => assertEqual(names.includes(word), false, `載せない候補「${word}」が無い`));
  // 大谷の個人チャンネルの仕事の合間の観光（沖縄 Vlog）は載せない
  assertEqual(SEICHI_APPEARANCES.some((item) => item.url === "https://www.youtube.com/watch?v=GZg8nO3EZ4E"), false, "仕事の合間の観光の Vlog の登場が無い");
  // 閉館した場所の印
  const rera = spotOf("chitose-outlet-mall-rera");
  assertEqual([rera?.closed, rera?.facilityState?.status, rera?.visit], ["closed", "closed", "outside-only"], "千歳アウトレットモール・レラは閉館の印");
  // 番組公式で確かめたヒルナンデスの登場は確認済み
  const hirunan = SEICHI_APPEARANCES.filter((item) => item.title.includes("ヒルナンデス"));
  assertEqual(hirunan.filter((item) => item.status !== "confirmed").map((item) => item.appearanceId), ["asahiro-nou--v442-r87-0044"], "ヒルナンデスの登場は番組公式の本文で確かめて確認済み（あさひ楼だけはまとめサイトの推定）");
  // 画面に出る根拠の文に、調査の内部のメモ（版・取りまとめ・既存の spot・調査の ID）が無い
  const INTERNAL = /v4\d\d|取りまとめ|既存の spot|担当へ|fr[12]-\d|track_|articles\.js|oEmbed/;
  assertEqual([...SEICHI_SPOTS.map((spot) => [spot.spotId, spot.evidence]), ...SEICHI_APPEARANCES.map((item) => [item.appearanceId, item.evidence])].filter(([, text]) => INTERNAL.test(text ?? "")).map(([id]) => id), [], "根拠の文に調査の内部のメモが無い");
  // 海外の場所の項目
  const buc = spotOf("buc-ees-texas-city");
  assertEqual([buc?.country, buc?.prefecture, buc?.placeLevel], ["US", null, "facility"], "海外の場所は国の項目で持つ");
}

function runUserDataTests() {
  // 宿泊先として載せない場所の記録が端末に残っていても、消さない・読み込みで落ちない（データに無い場所は画面に出ないだけ）
  const storage = createMemoryStorage();
  storage.setItem(SEICHI_STORAGE_KEY, JSON.stringify({
    version: 1,
    wish: { "seven-x-seven-ishigaki": 1700000000000, "nexus-farm-okuma": 1700000000001 },
    visits: [{ visitId: "v-lodging", spotId: "seven-x-seven-ishigaki", date: "2026-04-20", method: "manual", memo: "", createdAt: 1700000000000 }],
    routes: [],
  }));
  const store = createSeichiStore(storage, { now: () => 1800000000000, random: () => 0.5 });
  const snap = store.snapshot();
  assertEqual([Boolean(snap.wish["seven-x-seven-ishigaki"]), snap.visits.length], [true, 1], "宿泊先の行きたい・行った記録はそのまま読める（捨てない）");
  store.setWished("nexus-farm-okuma", false);
  assertEqual(sanitizeSeichiState(storage.getItem(SEICHI_STORAGE_KEY)).visits.some((visit) => visit.spotId === "seven-x-seven-ishigaki"), true, "保存し直しても宿泊先の記録は端末から消えない");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  assertEqual([index.byId.has?.("seven-x-seven-ishigaki") ?? Boolean(index.byId["seven-x-seven-ishigaki"]), countMyRecords(index, store).visits], [false, 0], "宿泊先は画面に出ない・数えない（落ちない）");
}

export async function runSeichiResearchV442Tests() {
  console.log("--- v442 聖地の追加調査・宿泊先・写真集の分類 ---");
  runLodgingTests();
  runPhotobookCategoryTests();
  runImportedDataTests();
  runUserDataTests();
}
