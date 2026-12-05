// 【2026-12-03新設・第2段階】聖地巡礼モード：調査担当のデータをアプリのデータにする「変換」（tools/seichi/convertResearch.js）と、
// 差し替えたアプリのデータで「未確認（C）を出さない」「位置の詳細が不明な場所は一覧に出すが、地図にピンを出さない」ことのテスト。
// 地図は本物の Leaflet を使わず、にせものの L で js/seichiMap.js のピンの作り方を確かめる（地図の画像は読み込まない）。
import { convertResearchSeichiData, KNOWN_SPOT_KEYS, KNOWN_APPEARANCE_KEYS } from "../tools/seichi/convertResearch.js";
import { buildSeichiIndex, filterSeichiEntries } from "../js/seichiModel.js";
import { validateSeichiData } from "../js/seichiSchema.js";
import { createSeichiMap } from "../js/seichiMap.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { sampleSpot, sampleAppearance } from "./seichiData.test.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };

// 調査担当のデータの形（アプリと同じ項目）の小さな見本
function researchFixture() {
  const spots = [
    sampleSpot({ spotId: "a-confirmed", name: "確認済みの場所", status: "confirmed" }),
    sampleSpot({ spotId: "b-probable", name: "推定の場所", status: "fan-probable", cautions: ["公式の確認はありません"], lat: 35.7, lng: 139.8 }),
    sampleSpot({ spotId: "c-unverified", name: "未確認の候補", status: "unverified", lat: 35.71, lng: 139.81 }),
    sampleSpot({ spotId: "d-no-coords", name: "位置が分からない場所", precision: "unknown", lat: null, lng: null, address: null }),
  ];
  const appearances = [
    sampleAppearance({ appearanceId: "a-confirmed--mv", spotId: "a-confirmed" }),
    sampleAppearance({ appearanceId: "b-probable--mv", spotId: "b-probable", status: "fan-probable" }),
    sampleAppearance({ appearanceId: "b-probable--unverified", spotId: "b-probable", status: "unverified" }),
    sampleAppearance({ appearanceId: "c-unverified--mv", spotId: "c-unverified", status: "confirmed" }),
    sampleAppearance({ appearanceId: "d-no-coords--sns", spotId: "d-no-coords", kind: "sns", url: null, post: { url: null, author: "本人", postedAt: "2026-01-02", platform: "instagram", accessible: false } }),
  ];
  return { spots, appearances };
}

function runConvertTests() {
  console.log("--- 聖地巡礼：調査データの変換 ---");
  const { spots, appearances } = researchFixture();
  const before = JSON.stringify({ spots, appearances });
  const result = convertResearchSeichiData(spots, appearances);
  assertEqual(JSON.stringify({ spots, appearances }), before, "変換は元のデータを書き換えない");
  assertEqual(result.spots.map((spot) => spot.spotId), ["a-confirmed", "b-probable", "d-no-coords"], "未確認（C）のスポットは入れない（確認済み・推定・位置不明は入れる）");
  assertEqual(result.excluded.spots, [{ spotId: "c-unverified", name: "未確認の候補" }], "入れなかったスポットを知らせる");
  assertEqual(result.appearances.map((item) => item.appearanceId), ["a-confirmed--mv", "b-probable--mv", "d-no-coords--sns"], "未確認の登場・未確認のスポットの登場は入れない");
  assertEqual(result.excluded.appearances.map((item) => [item.appearanceId, item.reason]), [["b-probable--unverified", "未確認（C）の登場"], ["c-unverified--mv", "未確認（C）のスポットの登場"]], "入れなかった登場と理由を知らせる");
  assertEqual(result.spots[1], spots[1], "残すスポットは項目を1つも落とさない（status・precision・visit・cautions・sources など全部そのまま）");
  assertEqual(result.appearances[2], appearances[4], "残す登場も項目を落とさない（post〈開けなかった投稿〉もそのまま）");
  assertEqual(result.unknownKeys, [], "知っている項目だけなら、知らない項目の知らせは無い");
  const extra = convertResearchSeichiData([sampleSpot({ spotId: "x", note: "調査メモ" })], []);
  assertEqual([extra.spots[0].note, extra.unknownKeys.length], ["調査メモ", 1], "知らない項目も落とさずに写し、人が確かめるよう知らせる");
  assertEqual([KNOWN_SPOT_KEYS.includes("precision"), KNOWN_SPOT_KEYS.includes("visit"), KNOWN_APPEARANCE_KEYS.includes("post"), KNOWN_APPEARANCE_KEYS.includes("timeSeconds")], [true, true, true, true], "知っている項目の一覧（アプリのデータの形）");
  assertEqual(validateSeichiData(result.spots, result.appearances, KNOWN).errors, [], "変換したデータはアプリの検証を通る");
  let threw = false;
  try {
    convertResearchSeichiData(null, []);
  } catch {
    threw = true;
  }
  assertEqual(threw, true, "配列でない入力は止める（壊れたデータを書き出さない）");

  // 画面の索引：位置不明の場所は一覧に出すが located: false（ピンを出さない）
  const index = buildSeichiIndex({ spots: result.spots, appearances: result.appearances, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  assertEqual([index.entries.map((entry) => entry.id), index.byId.get("d-no-coords").located], [["a-confirmed", "b-probable", "d-no-coords"], false], "位置の詳細が不明な場所も一覧に出る（located: false）");
  // 変換の前のデータを直接渡しても、索引は未確認を出さない（二重の守り）
  const rawIndex = buildSeichiIndex({ spots, appearances, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  assertEqual([rawIndex.byId.has("c-unverified"), rawIndex.hiddenCount, rawIndex.byId.get("b-probable").appearances.map((item) => item.appearanceId)], [false, 1, ["b-probable--mv"]], "未確認のスポット・登場は、データに入っていても索引に入れない");
}

// にせものの Leaflet（ピンの数と場所だけを数える）
function fakeLeaflet() {
  const created = { markers: [] };
  const layer = () => ({ on() {}, addTo() { return this; } });
  const L = {
    // 【v437】地図の動きの終わり（moveend）を見るので on も持つ
    map: () => ({ setView() {}, addLayer() {}, fitBounds() {}, getZoom: () => 5, removeLayer() {}, invalidateSize() {}, remove() {}, on() {} }),
    tileLayer: () => layer(),
    markerClusterGroup: () => ({ layers: [], clearLayers() { this.layers = []; }, addLayer(marker) { this.layers.push(marker); } }),
    divIcon: (options) => options,
    marker: (latLng, options) => {
      const marker = { latLng, options, on() {}, setIcon() {}, getLatLng: () => latLng, addTo() { return this; } };
      created.markers.push(marker);
      return marker;
    },
    layerGroup: () => ({ addTo() { return this; } }),
    polyline: () => layer(),
  };
  return { L, created };
}

function runAppDataPinTests() {
  console.log("--- 聖地巡礼：差し替えたアプリのデータ（未確認なし・位置不明は一覧だけ） ---");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  const unknownIds = SEICHI_SPOTS.filter((spot) => spot.precision === "unknown").map((spot) => spot.spotId);
  assertEqual([index.entries.length, index.hiddenCount], [SEICHI_SPOTS.length, 0], "アプリのデータの全部の場所が一覧に出る（未確認は入っていない）");
  assertEqual(unknownIds.every((id) => index.byId.has(id) && index.byId.get(id).located === false), true, `位置の詳細が不明な場所（${unknownIds.length}か所）は一覧に出て、located: false`);
  const listed = filterSeichiEntries(index, {}).map((entry) => entry.id);
  assertEqual(unknownIds.every((id) => listed.includes(id)), true, "絞り込みなしの一覧に、位置不明の場所も入る");
  // 地図（js/seichiMap.js）：ピンは位置の分かる場所だけ
  const { L, created } = fakeLeaflet();
  const container = document.createElement("div");
  const map = createSeichiMap(L, container);
  map.setSpots(index.entries);
  const pinNames = new Set(created.markers.map((marker) => marker.options.title));
  assertEqual(created.markers.length, index.entries.filter((entry) => entry.located).length, "地図のピンは、位置の分かる場所の数だけ");
  assertEqual(unknownIds.some((id) => pinNames.has(index.byId.get(id).spot.name)), false, "位置の詳細が不明な場所にはピンを出さない");
  assertEqual(created.markers.every((marker) => Number.isFinite(marker.latLng[0]) && Number.isFinite(marker.latLng[1])), true, "ピンはどれも数の座標");
  // 推定（B）のピンは別の見た目
  const probableMarker = created.markers.find((marker) => index.entries.find((entry) => entry.spot.name === marker.options.title)?.spot.status === "fan-probable");
  assertEqual(Boolean(probableMarker?.options.icon.className.includes("is-probable")), true, "ファン調査の推定（B）のピンは別の色（is-probable）");
}

export async function runSeichiConvertTests() {
  runConvertTests();
  runAppDataPinTests();
}
