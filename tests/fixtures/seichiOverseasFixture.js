// 【v437 海外】テストだけで使う「海外の場所」の仮のデータ（本物のデータではありません）。
// 本物の海外の聖地は、調査担当の下書き → 独立の検証役 → 取り込み（tools/seichi/merge-overseas.mjs）の順で js/data に入る。
// それまでは、仕組み（データの決まり・画面・地図・質問AI）をこの仮のデータで確かめる。
// 名前は「テスト用」と分かるようにしている。座標は国の範囲の確かめ・地図の移動の確かめのための、だいたいの値（現地で確かめた値ではない）。
// 曲の id（natsumatope・be-selfish）は songs.js に実在するもの（検証の「実在する id」を通すため）。登場の中身は仮のもの。
const TEST_SOURCE = [{ label: "テスト用の仮の出典", url: "https://example.com/test-overseas" }];
const base = {
  groups: ["equal-love"],
  status: "confirmed",
  evidence: "テスト用の仮のデータ（本物の根拠ではない）",
  visit: "ok",
  cautions: ["テスト用の仮のデータです"],
  closed: null,
  sources: TEST_SOURCE,
  lastChecked: "2026-12-05",
};

export const OVERSEAS_TEST_SPOTS = [
  {
    ...base,
    spotId: "test-overseas-paris-expo",
    name: "テスト用：パリ・ノール・ヴィルパント見本市会場",
    localName: "Parc des Expositions de Paris-Nord Villepinte (test)",
    country: "FR",
    countryName: "フランス",
    prefecture: null,
    city: "ヴィルパント（パリ近郊）",
    address: null,
    placeLevel: "facility",
    lat: 48.97,
    lng: 2.52,
    precision: "facility",
    category: "event-venue",
    confirmScope: "held-at",
  },
  {
    ...base,
    spotId: "test-overseas-paris-park",
    name: "テスト用：パリの公園",
    localName: "Parc de test, Paris",
    country: "FR",
    countryName: "フランス",
    prefecture: null,
    city: "パリ",
    address: null,
    placeLevel: "facility",
    lat: 48.86,
    lng: 2.29,
    precision: "facility",
    category: "sightseeing",
    confirmScope: "visited",
  },
  {
    ...base,
    spotId: "test-overseas-cebu",
    name: "テスト用：セブ島",
    localName: "Cebu Island (test)",
    country: "PH",
    countryName: "フィリピン",
    prefecture: null,
    city: "セブ島",
    address: null,
    placeLevel: "island",
    lat: null,
    lng: null,
    precision: "unknown",
    category: "mv-location",
    confirmScope: "filmed-in-area",
  },
  {
    ...base,
    spotId: "test-overseas-seoul",
    name: "テスト用：ソウル",
    localName: "Seoul (test)",
    country: "KR",
    countryName: "韓国",
    prefecture: null,
    city: "ソウル",
    address: null,
    placeLevel: "city",
    lat: null,
    lng: null,
    precision: "unknown",
    category: "mv-location",
    confirmScope: "filmed-in-area",
  },
  {
    ...base,
    spotId: "test-overseas-la-hall",
    name: "テスト用：ロサンゼルスのホール",
    localName: "Test Hall, Los Angeles",
    country: "US",
    countryName: "アメリカ",
    prefecture: null,
    city: "ロサンゼルス",
    address: null,
    placeLevel: "facility",
    lat: 34.04,
    lng: -118.27,
    precision: "facility",
    category: "live-venue",
    confirmScope: "held-at",
  },
];

const app = (fields) => ({ date: null, songIds: [], memberIds: [], liveId: null, url: null, timeSeconds: null, scene: null, shotHint: null, status: "confirmed", evidence: "テスト用の仮のデータ", sources: TEST_SOURCE, ...fields });

export const OVERSEAS_TEST_APPEARANCES = [
  app({ appearanceId: "test-overseas-paris-expo--event", spotId: "test-overseas-paris-expo", kind: "event", title: "テスト用の海外イベント", date: "2018-07-05" }),
  app({ appearanceId: "test-overseas-paris-park--youtube", spotId: "test-overseas-paris-park", kind: "youtube", title: "テスト用の海外の動画", date: "2018-07-06" }),
  app({ appearanceId: "test-overseas-cebu--mv", spotId: "test-overseas-cebu", kind: "mv", title: "テスト用の MV（セブ島）", date: "2023-06-19", songIds: ["natsumatope"] }),
  app({ appearanceId: "test-overseas-seoul--mv", spotId: "test-overseas-seoul", kind: "mv", title: "テスト用の MV（ソウル）", date: "2022-08-25", songIds: ["be-selfish"] }),
  app({ appearanceId: "test-overseas-la-hall--live", spotId: "test-overseas-la-hall", kind: "live", title: "テスト用の海外公演", date: "2019-07-06" }),
];

// 本物のデータ（国内）に、仮の海外の場所を足したもの
export function withOverseasFixture(spots, appearances) {
  return { spots: [...spots, ...OVERSEAS_TEST_SPOTS], appearances: [...appearances, ...OVERSEAS_TEST_APPEARANCES] };
}
