// 【2026-12-03新設】聖地巡礼モード：データの形と検証（js/seichiSchema.js の validateSeichiData）のテスト。
// アプリのデータ（js/data/seichiSpots.js・seichiAppearances.js）がエラー0件であること、
// 検証が「載せてはいけないデータ」をきちんと見つけることを、テストの中で作った小さなデータで確かめる。
import { SEICHI_SPOTS, SEICHI_DATA_CHECKED_AT, SEICHI_DATA_IS_SAMPLE } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_MV_LEDGER, SEICHI_MV_LEDGER_CHECKED_AT } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import {
  validateSeichiData,
  buildSeichiStats,
  isHttpsUrl,
  isYoutubeVideoUrl,
  isValidDateText,
  regionOfPrefecture,
  distanceMeters,
  SEICHI_SECTIONS,
  SEICHI_STATUSES,
  SEICHI_KINDS,
  SEICHI_CATEGORIES,
  PREFECTURES,
  SEICHI_EVIDENCE_KINDS,
  appearanceEvidenceLabel,
  appearanceInSection,
  isFilmingAppearance,
  formatSeichiDate,
  isValidSeichiDate,
  isUpcomingAppearance,
  facilityStateLabel,
  facilityStateLabels,
} from "../js/seichiSchema.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };

// テスト用の正しいスポット・登場（ここから1か所ずつ壊して確かめる）
export function sampleSpot(overrides = {}) {
  const spot = {
    spotId: "test-spot",
    name: "テストの場所",
    prefecture: "東京都",
    city: "千代田区",
    address: "東京都千代田区テスト1-1",
    lat: 35.68,
    lng: 139.76,
    precision: "facility",
    category: "cafe",
    groups: ["equal-love"],
    status: "confirmed",
    evidence: "テストの根拠",
    visit: "ok",
    cautions: [],
    closed: null,
    sources: [{ label: "公式", url: "https://equal-love.jp/" }],
    lastChecked: "2026-12-03",
    ...overrides,
  };
  // 何を確かめたか（2026-12-03 追加）：指定が無ければ、推定は fan-estimate、確認済みは「撮影した施設」
  if (!("confirmScope" in overrides)) spot.confirmScope = spot.status === "fan-probable" ? "fan-estimate" : "filmed-at-facility";
  return spot;
}

export function sampleAppearance(overrides = {}) {
  return {
    appearanceId: "test-spot--a",
    spotId: "test-spot",
    kind: "mv",
    title: "テストの MV",
    date: "2026-01-01",
    songIds: [],
    memberIds: [],
    liveId: null,
    url: "https://www.youtube.com/watch?v=abc",
    timeSeconds: null,
    scene: "テストの場面",
    shotHint: null,
    status: "confirmed",
    evidence: "テストの根拠",
    sources: [{ label: "公式", url: "https://equal-love.jp/" }],
    ...overrides,
  };
}

const errorsOf = (spots, appearances) => validateSeichiData(spots, appearances, KNOWN).errors;
const hasError = (spots, appearances, word) => errorsOf(spots, appearances).some((message) => message.includes(word));
const hasWarning = (spots, appearances, word) => validateSeichiData(spots, appearances, KNOWN).warnings.some((message) => message.includes(word));

function runAppDataTests() {
  console.log("--- 聖地巡礼：アプリのデータ ---");
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN);
  assertEqual(result.errors, [], "アプリの聖地データ：エラー0件（js/data/seichiSpots.js・seichiAppearances.js）");
  // 【2026-12-03 調査データに差し替え】警告は、人が確かめたものだけ（新しい警告が出たら、このテストが知らせる）：
  //   安積歴史博物館（元は旧制中学の校舎。今は一般公開の博物館。調査記録で確認済み）／情報源が http だけの施設の公式サイト3件
  const reviewedWarnings = [
    "（asaka-history-museum）：「学校」",
    // v2（2026-12-03 検証役）：MV の撮影を町の観光協会が告知した閉校済みの学校。visit: no-visit・座標なし・番地なしで、作品との関係だけを書く
    "（former-tsunoshima-schools）：「学校」",
    // v4（2026-12-04 検証役）：MV の撮影を学校の公式ブログが告知した中学校・高校。no-visit・座標なし・市までで、校内の場所は書かない
    "（koei-veritas-school）：「学校」",
    // v5（2026-12-05 検証役）：MV の撮影地を市のフィルムコミッションが公表した学校法人の敷地（閉校した短期大学の校舎）。no-visit・座標なし・市までで、作品との関係だけを書く
    "（kato-gakuen-gotemba-campus）：「学校」",
    // v441 seichi-sns：みらい館大明は廃校を活かした区の生涯学習・地域の施設（一般に利用できる）。今の学校ではない。注意書きに「外から見るのが基本」
    "（miraikan-taimei）：「学校」",
    "（mori-no-hall-21）：sources[1] の url が http",
    "（balconiwa-sendagaya）：sources[1] の url が http",
    "（drum-logos-fukuoka）：sources[0] の url が http",
    // v440 SNS：渋谷モディ（HMV&BOOKS SHIBUYA）とタワーレコード渋谷店は 29m だが別の建物（国土地理院で番地まで別）。まとめない
    "「shibuya-modi」と「tower-records-shibuya」が 29m",
    // v442 seichi-research：目切坂は中目黒の名の知られた公道の坂（雑誌のグラビアの撮影地）。番地は書かず「住宅街の公道なので静かに」の意味で書いた言葉
    "（mekiri-zaka）：「住宅街」",
    // v442：TOKYO DREAM PARK の根拠の文の「住居表示」（住所の書き方の説明。住宅ではない）
    "（tokyo-dream-park）：「住居」",
    // v442：うんこミュージアム TOKYO はダイバーシティ東京 プラザの中の施設（同じ建物の中の別の施設）。cafe kuil はほしいも神社の境内の店
    "「diver-city-tokyo-plaza」と「unko-museum-tokyo」が 0m",
    "「hoshiimo-jinja」と「cafe-kuil-ajigaura」が 0m",
    // v443 seichi-research：新宿バルト9 とシナモロールカフェ 新宿店は同じビル（新宿三丁目イーストビル＝新宿マルイ アネックス）の別の施設。まとめない
    "「cinnamoroll-cafe-shinjuku」と「shinjuku-wald-9」が 0m",
    // v450 seichi 第2回：豊砂公園はイオンモール幕張新都心の隣の公園。住所の検索が街区までしか返さないので同じ座標（precision: area）。別の場所なのでまとめない
    "「aeon-mall-makuhari-shintoshin」と「toyosuna-park」が 0m",
    // v450 seichi 第2回：新宿駅の改札内（エキナカ）の2店（鴨to葱・羅家）は同じ駅の中の別の店。ルミネtheよしもと（ルミネ新宿2）とは別の施設。まとめない
    "「lumine-the-yoshimoto」と「kamo-to-negi-eato-lumine-shinjuku」が 9m",
    "「lumine-the-yoshimoto」と「rake-tokyo-butaman-eato-lumine-shinjuku」が 9m",
    "「kamo-to-negi-eato-lumine-shinjuku」と「rake-tokyo-butaman-eato-lumine-shinjuku」が 0m",
  ];
  assertEqual(result.warnings.filter((message) => !reviewedWarnings.some((known) => message.includes(known))), [], "アプリの聖地データ：警告は、人が確かめたものだけ（学校の言葉5件・http の情報源3件）");
  assertEqual(SEICHI_SPOTS.length > 0 && SEICHI_APPEARANCES.length >= SEICHI_SPOTS.length, true, "スポットと登場が1件以上ある（どのスポットにも登場がある）");
  assertEqual(isValidDateText(SEICHI_DATA_CHECKED_AT), true, "データの確認日は YYYY-MM-DD");
  assertEqual(SEICHI_DATA_IS_SAMPLE, false, "見本のデータではない（調査担当のデータに差し替えた）");
  assertEqual(SEICHI_SPOTS.filter((spot) => spot.status === "unverified").length, 0, "アプリのデータに未確認（unverified）の場所を入れない（調査記録に残す）");
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.status === "unverified").length, 0, "アプリのデータに未確認（unverified）の登場を入れない");
  // 1つの場所に複数の登場（パシフィコ横浜：3周年・齊藤なぎさ卒業コンサートなど）＝ 場所を分けない
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.spotId === "pacifico-yokohama-national-convention-hall").length >= 2, true, "同じ場所が複数の公演に出る → 場所は1件・登場が複数");
  // 位置の詳細が不明な場所は座標を持たない（地図にピンを出さない・一覧には出す）
  const unknownSpots = SEICHI_SPOTS.filter((spot) => spot.precision === "unknown");
  assertEqual([unknownSpots.length > 0, unknownSpots.every((spot) => spot.lat === null && spot.lng === null)], [true, true], "位置の詳細が不明な場所は lat・lng が null");
  // 再生位置（timeSeconds）は確かめたものだけ（調査では1件も確かめていない＝全部 null）
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.timeSeconds !== null && item.timeSeconds !== undefined).every((item) => Number.isInteger(item.timeSeconds)), true, "再生位置は確かめた整数か null");
  // 公式の写真・画像の URL を入れない
  assertEqual(JSON.stringify([SEICHI_SPOTS, SEICHI_APPEARANCES]).match(/https?:[^"]*\.(?:jpe?g|png|webp|gif|heic)(?:\?|")/gi), null, "聖地のデータに画像の URL を入れない");
  const stats = buildSeichiStats(SEICHI_SPOTS, SEICHI_APPEARANCES);
  assertEqual([stats.spots, stats.appearances], [SEICHI_SPOTS.length, SEICHI_APPEARANCES.length], "件数のまとめ（検証ツール・最終報告に使う）");
}

function runSchemaHelperTests() {
  console.log("--- 聖地巡礼：決まった値・小さな関数 ---");
  assertEqual(SEICHI_STATUSES, ["confirmed", "fan-probable", "unverified"], "確認状態は3つ（A 確認済み／B ファン調査で有力／C 未確認）");
  assertEqual(["drama", "radio", "sns", "collab", "exhibition"].every((kind) => SEICHI_KINDS.includes(kind)), true, "登場の種類：ドラマ・ラジオ・SNS・コラボ・展示（追加の指示）");
  assertEqual(["cafe", "sightseeing", "onsen", "collab-shop", "exhibition"].every((category) => SEICHI_CATEGORIES.includes(category)), true, "スポットの分類：カフェ・観光地・温泉・コラボ店舗・展示会場（追加の指示）");
  assertEqual(SEICHI_SECTIONS.map((section) => section.label), ["MV・写真集の撮影地", "番組・YouTubeロケ地", "本人SNS・訪問地", "飲食店・観光地", "ライブ・イベント", "コラボ・展示"], "メンバー別の6つの区分（画面の言葉）");
  assertEqual(SEICHI_SECTIONS.map((section) => [section.id, section.kinds, section.categories]), [
    // 【v441 seichi-sns】写真集（photobook）は撮影地なので「MV撮影地」、CD の特典映像（bonus-video）は「番組・YouTubeロケ地」へ
    ["mv", ["mv", "ad", "drama", "photobook"], []],
    ["media", ["tv", "youtube", "radio", "bonus-video"], []],
    ["sns", ["sns", "magazine"], []], // 【v437】雑誌（取材・訪問の記事）は訪問地へ
    ["food", [], ["restaurant", "cafe", "shop", "sightseeing", "onsen"]],
    ["live", ["live", "event"], []],
    ["collab", ["collab", "exhibition"], []],
  ], "6つの区分の中身（追加の指示どおり）");
  assertEqual(PREFECTURES.length, 47, "都道府県は47");
  assertEqual([regionOfPrefecture("神奈川県"), regionOfPrefecture("沖縄県"), regionOfPrefecture("東京")], ["関東", "九州・沖縄", null], "都道府県 → 地域");
  assertEqual([isHttpsUrl("https://equal-love.jp/"), isHttpsUrl("http://example.com/"), isHttpsUrl("javascript:alert(1)"), isHttpsUrl("")], [true, false, false, false], "https の URL だけを使う");
  assertEqual(
    [isYoutubeVideoUrl("https://www.youtube.com/watch?v=abc"), isYoutubeVideoUrl("https://youtu.be/abc"), isYoutubeVideoUrl("https://www.youtube.com/@equal_love"), isYoutubeVideoUrl("https://equal-love.jp/")],
    [true, true, false, false],
    "再生位置を付けてよいのは YouTube の動画の URL だけ",
  );
  assertEqual([isValidDateText("2026-02-29"), isValidDateText("2028-02-29"), isValidDateText("2026/12/03")], [false, true, false], "日付の形（うるう年も確かめる）");
  // 距離：日本武道館（35.693, 139.75）→ 東京ドーム（35.706, 139.752）はおよそ1.45km
  const meters = distanceMeters({ lat: 35.693, lng: 139.75 }, { lat: 35.706, lng: 139.752 });
  assertEqual(meters > 1400 && meters < 1500, true, `距離の計算（約1.45km：${Math.round(meters)}m）`);
  // 東京駅（35.6812, 139.7671）→ 新大阪駅（34.7334, 135.5001）はおよそ400km
  const far = distanceMeters({ lat: 35.6812, lng: 139.7671 }, { lat: 34.7334, lng: 135.5001 });
  assertEqual(far > 395000 && far < 405000, true, `距離の計算（約400km：${Math.round(far / 1000)}km）`);
}

function runValidationTests() {
  console.log("--- 聖地巡礼：検証が見つけること ---");
  const ok = [sampleSpot()];
  const okAppearances = [sampleAppearance()];
  assertEqual(errorsOf(ok, okAppearances), [], "正しい見本はエラー0件");
  // 重複
  assertEqual(hasError([sampleSpot(), sampleSpot()], okAppearances, "重複"), true, "spotId の重複");
  assertEqual(hasError([sampleSpot(), sampleSpot({ spotId: "test-spot-2" })], okAppearances, "同じ名前・同じ都道府県"), true, "同じ名前・同じ都道府県の二重登録");
  assertEqual(hasWarning([sampleSpot(), sampleSpot({ spotId: "test-spot-2", name: "別の名前", lat: 35.6801, lng: 139.7601 })], okAppearances, "しか離れていません"), true, "30m 以内の2つのスポットは警告（同じ場所の二重登録の疑い）");
  assertEqual(hasError(ok, [sampleAppearance(), sampleAppearance()], "重複"), true, "appearanceId の重複");
  assertEqual(hasError([sampleSpot({ spotId: "Test_Spot" })], [], "spotId"), true, "spotId の形（英小文字・数字・ハイフン）");
  // 座標
  assertEqual(hasError([sampleSpot({ lat: 139.76, lng: 35.68 })], okAppearances, "日本の範囲の外"), true, "緯度と経度が逆（日本の範囲の外）");
  assertEqual(hasError([sampleSpot({ lat: null, lng: null })], okAppearances, "数字ではありません"), true, "precision が unknown 以外なのに座標が無い");
  assertEqual(errorsOf([sampleSpot({ precision: "unknown", lat: null, lng: null })], okAppearances), [], "位置の詳細が不明（unknown）なら座標は無くてよい");
  assertEqual(hasWarning([sampleSpot({ lat: 35.6812345, lng: 139.7654321 })], okAppearances, "細かすぎます"), true, "施設の代表地点なのに座標が細かすぎる（推測で精密な座標を作らない）");
  // 決まった値
  assertEqual(hasError([sampleSpot({ status: "probable" })], okAppearances, "status"), true, "古い値 probable は使わない（fan-probable に読み替え）");
  assertEqual(hasError([sampleSpot({ category: "home" })], okAppearances, "category"), true, "分類は決まった値だけ");
  assertEqual(hasError([sampleSpot({ prefecture: "東京" })], okAppearances, "都道府県の名前ではありません"), true, "都道府県は正式な名前（東京都）");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "photo" })], "kind"), true, "登場の種類は決まった値だけ");
  // ＝LOVE が主役
  assertEqual(hasError([sampleSpot({ groups: ["not-equal-me"] })], okAppearances, "＝LOVE と関係のない場所"), true, "≠ME だけの場所は載せない");
  assertEqual(errorsOf([sampleSpot({ groups: ["equal-love", "not-equal-me"] })], okAppearances), [], "＝LOVE と ≠ME の共通の場所はよい");
  // 根拠・出典
  assertEqual(hasError([sampleSpot({ evidence: "" })], okAppearances, "evidence"), true, "確認済みには根拠が要る");
  assertEqual(hasError([sampleSpot({ sources: [] })], okAppearances, "情報源"), true, "確認済みには情報源が要る");
  assertEqual(hasError([sampleSpot({ sources: [{ label: "x", url: "javascript:alert(1)" }] })], okAppearances, "https"), true, "情報源の URL は http(s) だけ（javascript: などはエラー）");
  assertEqual([hasError([sampleSpot({ sources: [{ label: "x", url: "http://example.com/" }] })], okAppearances, "https"), hasWarning([sampleSpot({ sources: [{ label: "x", url: "http://example.com/" }] })], okAppearances, "http です")], [false, true], "情報源が http だけ（施設の公式サイトに https が無い）のときは警告（リンクを開くだけのため）");
  assertEqual(hasError([sampleSpot({ sources: [{ label: "まとめ", url: "https://tripledatemap.com/xxx" }] })], okAppearances, "まとめサイト"), true, "確認済みの根拠がまとめサイトだけはだめ");
  assertEqual(errorsOf([sampleSpot({ status: "fan-probable", cautions: ["推定"], sources: [{ label: "まとめ", url: "https://tripledatemap.com/xxx" }] })], okAppearances), [], "ファン調査の推定は、まとめサイトの情報も根拠にできる（照合したうえで）");
  // ファン調査の推定・訪問
  assertEqual(hasError([sampleSpot({ status: "fan-probable", visit: "no-visit", cautions: ["x"] })], okAppearances, "訪問が安全な一般公開の場所"), true, "ファン調査の推定は一般公開の安全な場所だけ");
  assertEqual(hasWarning([sampleSpot({ status: "fan-probable" })], okAppearances, "注意書き"), true, "ファン調査の推定には注意書きを添える（警告）");
  assertEqual(hasError([sampleSpot({ visit: "no-visit", precision: "exact" })], okAppearances, "所在地を細かく出さない"), true, "訪問をおすすめしない場所は、撮影位置まで出さない");
  assertEqual(hasError([sampleSpot({ visit: "no-visit" })], okAppearances, "所在地を細かく出さない"), true, "訪問をおすすめしない場所は、番地まで出さない");
  assertEqual(hasWarning([sampleSpot({ name: "メンバーの自宅の近く" })], okAppearances, "自宅"), true, "「自宅」などの言葉は人の目で確かめる（警告）");
  // つなぎ先
  assertEqual(hasError(ok, [sampleAppearance({ spotId: "nowhere" })], "スポットがありません"), true, "登場の spotId が無いスポット");
  assertEqual(hasError(ok, [sampleAppearance({ memberIds: ["nobody"] })], "members.js にありません"), true, "memberIds は members.js の id");
  assertEqual(hasError(ok, [sampleAppearance({ songIds: ["no-song"] })], "songs.js にありません"), true, "songIds は songs.js の id");
  assertEqual(hasError(ok, [sampleAppearance({ liveId: "no-live" })], "liveHistory.js にありません"), true, "liveId は liveHistory.js の id");
  assertEqual(errorsOf(ok, [sampleAppearance({ memberIds: ["noguchi-iori"], songIds: [SONGS[0].id] })]), [], "実在のメンバー・曲はよい");
  // 再生位置
  assertEqual(errorsOf(ok, [sampleAppearance({ timeSeconds: 83 })]), [], "YouTube の動画には再生位置（秒）を付けられる");
  assertEqual(hasError(ok, [sampleAppearance({ timeSeconds: 83, url: "https://equal-love.jp/" })], "YouTube の動画"), true, "YouTube 以外に再生位置は付けない");
  assertEqual(hasError(ok, [sampleAppearance({ timeSeconds: 1.5 })], "整数"), true, "再生位置は整数の秒");
  // SNS の投稿
  const post = { url: "https://x.com/equal_love_12/status/1", author: "＝LOVE 公式", postedAt: "2026-01-02", platform: "x", accessible: true };
  assertEqual(errorsOf(ok, [sampleAppearance({ kind: "sns", url: null, post })]), [], "SNS の登場：post（URL・投稿者・日付・場所・見られたか）");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns" })], "post"), true, "SNS の登場には post が要る");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns", post: { ...post, platform: "mixi" } })], "platform"), true, "post.platform は決まった値");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns", post: { ...post, accessible: "yes" } })], "accessible"), true, "post.accessible は true／false");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns", post: { ...post, text: "投稿の本文" } })], "本文・画像は写さない"), true, "投稿の本文・画像は写さない");
  // 【2026-12-03 調査データに差し替え】開けなかった投稿（ログインが要る）で URL も分からないときだけ url: null を認める
  assertEqual(errorsOf(ok, [sampleAppearance({ kind: "sns", url: null, post: { ...post, url: null, accessible: false } })]), [], "開けなかった投稿（accessible: false）は post.url を null にできる");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns", url: null, post: { ...post, url: null, accessible: true } })], "post.url"), true, "開けた投稿は post.url（https）が要る");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "sns", url: null, post: { ...post, url: "http://x.com/a", accessible: false } })], "post.url"), true, "post.url を書くなら https");
  assertEqual([errorsOf(ok, [sampleAppearance({ kind: "tv", post })]), validateSeichiData(ok, [sampleAppearance({ kind: "tv", post })], KNOWN).warnings], [[], []], "番組・コラボなどの登場にも、根拠の投稿（post）を付けられる");
  assertEqual(hasError(ok, [sampleAppearance({ kind: "collab", post: { ...post, image: "a.jpg" } })], "本文・画像は写さない"), true, "SNS 以外の登場の post も同じ決まりで確かめる");
  // 壊れた入力でも落ちない
  assertEqual(validateSeichiData(null, []).errors.length, 1, "配列でない入力はエラーとして返す（例外で止まらない）");
  assertEqual(validateSeichiData([null, 1], [undefined]).errors.length >= 3, true, "中身が壊れていてもエラーとして返す");
}

// 【2026-12-03 公開前の直し】何を確かめたか（confirmScope）と、公開前の再点検の結果
function runConfirmScopeTests() {
  console.log("--- 聖地巡礼：何を確かめたか（confirmScope） ---");
  const app = [sampleAppearance()];
  assertEqual(hasError([sampleSpot({ confirmScope: undefined })], app, "confirmScope"), true, "画面に出す場所には confirmScope（何を確かめたか）が要る");
  assertEqual(hasError([sampleSpot({ confirmScope: "held-at", status: "fan-probable", cautions: ["公式の確認はありません"] })], [sampleAppearance({ status: "fan-probable" })], "fan-estimate"), true, "推定（B）なのに確認済みの範囲を付けたらエラー");
  assertEqual(hasError([sampleSpot({ confirmScope: "fan-estimate" })], app, "fan-estimate"), true, "確認済み（A）なのに推定の範囲を付けたらエラー");
  assertEqual(hasError([sampleSpot({ secondaryScopes: ["held-at", "nanika"] })], app, "secondaryScopes"), true, "secondaryScopes も決まった値だけ");
  assertEqual(errorsOf([sampleSpot({ confirmScope: "held-at", secondaryScopes: ["filmed-in-area"] })], app), [], "決まった値ならよい");
  const scopes = new Set(SEICHI_SPOTS.map((spot) => spot.confirmScope));
  assertEqual([SEICHI_SPOTS.every((spot) => spot.confirmScope), scopes.has("shot-position"), SEICHI_SPOTS.filter((spot) => spot.status === "fan-probable").every((spot) => spot.confirmScope === "fan-estimate")], [true, false, true], "アプリのデータ：全部の場所に confirmScope。撮影位置まで確かめた場所は無い（0件）。推定はすべて fan-estimate");
  // 再点検の結果が入っている（http の情報源が無い・C に下げた場所が無い・付け替えた場所）
  const allUrls = [...SEICHI_SPOTS.flatMap((spot) => spot.sources), ...SEICHI_APPEARANCES.flatMap((item) => item.sources ?? [])].map((source) => source.url ?? "");
  assertEqual(allUrls.filter((url) => url.startsWith("http://")), [], "情報源はすべて https（http だけのページは置き換えた）");
  const ids = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  assertEqual([ids.has("haimuru-musashikoyama"), ids.has("ohori-soma-yaki-haruyama-gama"), ids.has("tougei-no-mori-obori")], [false, false, true], "再点検：根拠が弱い場所は外し（はいむる）、移転した窯元は今の施設（陶芸の杜おおぼり）に付け替えた");
  // 本人の方針（2026-12-03 夕方）：結婚式場・会員制の施設・学校の構内など、一般の人が自由に入れるとは限らない施設は no-visit（ピン・行き方を出さない）
  const noVisitIds = SEICHI_SPOTS.filter((spot) => spot.visit === "no-visit").map((spot) => spot.spotId).sort();
  // v2（2026-12-03 検証役）：MV の撮影地の大学のキャンパス・閉校した学校・宿泊施設（ホテル）を足した。v4（2026-12-04）：大学 2（日大理工・KAIT広場）と中学校・高校 1 を足した（作品との関係だけを書き、ピン・番地を出さない）
  // v5（2026-12-05）：学校法人の敷地 1（加藤学園 御殿場キャンパス。閉校した短期大学の校舎）を足した（同じく作品との関係だけ）
  assertEqual(noVisitIds, ["anniversaire-omiya", "asaka-history-museum", "former-tsunoshima-schools", "hotel-nishinagato-resort", "kait-hiroba", "kato-gakuen-gotemba-campus", "koei-veritas-school", "koshigaya-golf-club", "nihon-univ-cst-funabashi-campus", "royal-chester-maebashi", "showa-womens-university-hitomi-memorial-hall", "yamanashi-eiwa-university"], "訪問をおすすめしない場所（no-visit）：結婚式場2・ゴルフ場・休館中で高校の敷地の博物館・大学の構内のホール・大学のキャンパス3・閉校した学校・中学校高校・学校法人の敷地（閉校した短大の校舎）・ホテル");
  const indexForVisit = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
  assertEqual(noVisitIds.map((id) => indexForVisit.byId.get(id)?.located), noVisitIds.map(() => false), "no-visit の場所は地図にピンを出さない（座標があっても）");
  // MV の再生位置：公式の動画を見て確かめたものだけ（2026-12-03）。MV・YouTube 以外には付けない・動画の URL がある
  const timed = SEICHI_APPEARANCES.filter((item) => item.timeSeconds !== null);
  assertEqual([timed.length >= 20, timed.every((item) => ["mv", "youtube"].includes(item.kind) && Number.isInteger(item.timeSeconds) && item.timeSeconds >= 0 && /youtube\.com\/watch\?v=/.test(item.url ?? ""))], [true, true], "再生位置は MV・YouTube の登場だけ・整数の秒・公式の動画の URL がある");
}

// MV の台帳（js/data/seichiMvLedger.js。v2 の検証役が作った・画面の担当と形を約束している）
function runMvLedgerTests() {
  console.log("--- 聖地巡礼：MV の台帳 ---");
  assertEqual(isValidDateText(SEICHI_MV_LEDGER_CHECKED_AT), true, "台帳の確認日は YYYY-MM-DD");
  assertEqual(SEICHI_MV_LEDGER.map((item) => item.songId), SONGS.map((song) => song.id), "台帳は songs.js の全曲（同じ順・重複なし。≠ME の曲は入れない）");
  const keys = JSON.stringify(["songId", "mv", "videoUrl", "publishedAt", "locationResearch", "checkedAt", "note"]);
  assertEqual(SEICHI_MV_LEDGER.filter((item) => JSON.stringify(Object.keys(item)) !== keys).map((item) => item.songId), [], "1件の形は約束どおり（足すフィールドは無し）");
  assertEqual(SEICHI_MV_LEDGER.filter((item) => !["official", "none", "unknown"].includes(item.mv) || !["found", "partial", "not-found", "not-applicable"].includes(item.locationResearch) || !isValidDateText(item.checkedAt)).map((item) => item.songId), [], "mv・locationResearch は決まった値、checkedAt は日付");
  assertEqual(SEICHI_MV_LEDGER.filter((item) => item.mv === "official" ? !(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(item.videoUrl ?? "") && isValidDateText(item.publishedAt ?? "")) : (item.videoUrl !== null || item.publishedAt !== null)).map((item) => item.songId), [], "公式 MV があれば YouTube の URL と公開日、無ければどちらも null");
  const songsWithMvPlace = new Set(SEICHI_APPEARANCES.filter((item) => item.kind === "mv").flatMap((item) => item.songIds ?? []));
  assertEqual(SEICHI_MV_LEDGER.filter((item) => ["found", "partial"].includes(item.locationResearch) !== songsWithMvPlace.has(item.songId)).map((item) => item.songId), [], "撮影地が found／partial の曲 ＝ アプリのデータに MV の登場がある曲（台帳とデータが食い違わない）");
  // 【v437 海外】ナツマトペの注（検証役の版・107字：4つの島と空港の撮影協力）を入れたので、上限を 80 → 120字に（一覧では40字で切り、全部は MV の画面で出す）
  assertEqual(SEICHI_MV_LEDGER.filter((item) => item.note !== null && (typeof item.note !== "string" || item.note.length > 120 || /https?:/.test(item.note))).map((item) => item.songId), [], "note は利用者に見せる短い文（120字まで・URL を入れない）");
}

export async function runSeichiDataTests() {
  runAppDataTests();
  runMvLedgerTests();
  runSchemaHelperTests();
  runValidationTests();
  runConfirmScopeTests();
  runV438AccuracyTests();
}

// 【v438 CONTRACTS E1〜E3】根拠の種類・日付の精度・施設の今の状態
function runV438AccuracyTests() {
  console.log("--- 聖地巡礼：v438 データの正確さ（E1〜E3） ---");
  const src = [{ label: "公式", url: "https://example.jp/" }];
  // 古いデータ（新しい項目なし）もそのまま通る
  assertEqual(errorsOf([sampleSpot()], [sampleAppearance()]), [], "E1〜E3 の項目が無い古い形のデータもエラー0件");
  // E1
  assertEqual(errorsOf([sampleSpot()], [sampleAppearance({ evidenceKind: "official-statement" })]), [], "evidenceKind（決まった値）を付けてもエラー0件");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ evidenceKind: "rumor" })], "evidenceKind"), true, "決まっていない evidenceKind はエラー");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ evidenceKind: "fan-research" })], "fan-research"), true, "確認済み（A）の根拠をファンの調査にしない");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ status: "fan-probable", evidenceKind: "official-statement" })], "fan-research"), true, "推定（B）の根拠は fan-research");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ kind: "mv", evidenceKind: "interview" })], "interview"), true, "取材記事で訪れただけの登場を MV の種類にしない");
  assertEqual(hasError([sampleSpot({ category: "mv-location", confirmScope: "filmed-at-facility" })], [sampleAppearance({ evidenceKind: "credit-only" })], "MV撮影地"), true, "撮影協力だけの場所を「MV撮影地」の分類にしない");
  assertEqual(hasError([sampleSpot({ category: "facility", confirmScope: "filmed-at-facility" })], [sampleAppearance({ evidenceKind: "credit-only" })], "撮影協力の欄だけ"), true, "撮影協力だけの場所の confirmScope を「撮影した施設」にしない");
  assertEqual(errorsOf([sampleSpot({ category: "facility", confirmScope: "featured" })], [sampleAppearance({ evidenceKind: "credit-only" })]), [], "撮影協力だけの場所は施設・featured ならエラー0件");
  assertEqual(appearanceEvidenceLabel({ evidenceKind: "credit-only" })?.label, "撮影協力に名前あり（撮影場所かは未確認）", "credit-only の札");
  assertEqual(appearanceEvidenceLabel({ evidenceKind: "interview" })?.label, "取材記事で訪問", "interview の札");
  assertEqual(appearanceEvidenceLabel({}), null, "evidenceKind が無い古いデータは札なし");
  const mvSection = SEICHI_SECTIONS.find((section) => section.id === "mv");
  assertEqual([appearanceInSection(mvSection, { kind: "mv", evidenceKind: "credit-only" }), appearanceInSection(mvSection, { kind: "mv", evidenceKind: "on-screen" }), appearanceInSection(mvSection, { kind: "mv" })], [false, true, true], "撮影協力だけの MV の登場は「MV撮影地」の区分に入れない（古いデータは今までどおり）");
  assertEqual([isFilmingAppearance({ kind: "mv", evidenceKind: "credit-only" }), isFilmingAppearance({ kind: "mv", evidenceKind: "official-statement" }), isFilmingAppearance({ kind: "magazine", evidenceKind: "interview" })], [false, true, false], "撮影地と言ってよいかの判定");
  // E2
  assertEqual([isValidSeichiDate("2018-07", "month"), isValidSeichiDate("2018-13", "month"), isValidSeichiDate("2018", "year"), isValidSeichiDate("2018-07", "day")], [true, false, true, false], "日付の精度ごとの形");
  assertEqual(errorsOf([sampleSpot()], [sampleAppearance({ date: "2018-07", datePrecision: "month" })]), [], "月までの日付（2018-07・month）はエラー0件");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ date: "2018-07" })], "date"), true, "精度が day のまま 2018-07 はエラー");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ date: "2018-07-05", datePrecision: "month" })], "date"), true, "month なのに日まで書いた日付はエラー");
  assertEqual(hasError([sampleSpot()], [sampleAppearance({ dateEstimated: "yes" })], "dateEstimated"), true, "dateEstimated は true・false");
  assertEqual(
    [formatSeichiDate("2018-07-05"), formatSeichiDate({ date: "2018-07", datePrecision: "month" }), formatSeichiDate({ date: "2018", datePrecision: "year" }), formatSeichiDate({ date: "2018-07-05", dateEstimated: true }), formatSeichiDate("2018-07"), formatSeichiDate("bad"), formatSeichiDate(null)],
    ["2018年7月5日", "2018年7月", "2018年", "2018年7月5日ごろ（推定）", "2018年7月", "", ""],
    "日付の表示（月まで・年まで・推定・形が違えば空）",
  );
  assertEqual([formatSeichiDate("2027-01-19", { today: "2026-12-05" }), formatSeichiDate("2025-01-19", { today: "2026-12-05" })], ["2027年1月19日（予定）", "2025年1月19日"], "これからの公演の日付に（予定）を付ける");
  assertEqual([isUpcomingAppearance({ date: "2027-01-19" }, "2026-12-05"), isUpcomingAppearance({ date: "2018-07" }, "2026-12-05"), isUpcomingAppearance({ date: null }, "2026-12-05")], [true, false, false], "まだ開催前の登場か");
  // E3
  const closed = sampleSpot({ closed: "closed", facilityState: { status: "closed", since: "2023-07", sameViewPossible: false, sources: src } });
  assertEqual(errorsOf([closed], [sampleAppearance()]), [], "facilityState（閉館・出典あり）はエラー0件");
  assertEqual(facilityStateLabels(closed), ["閉館（2023年7月）", "今は同じ構図で撮れません"], "閉館の札");
  assertEqual(facilityStateLabel(sampleSpot({ facilityState: { status: "renamed", currentName: "Kanadevia Hall", since: "2025-04-01", sources: src } })), "今の名前：Kanadevia Hall", "改名の札");
  assertEqual(facilityStateLabel(sampleSpot({ facilityState: { status: "temporarily-closed", since: "2025-10", sources: src } })), "休館中（2025年10月から）", "休館中の札");
  assertEqual([facilityStateLabel(sampleSpot()), facilityStateLabel(sampleSpot({ facilityState: { status: "open" } }))], ["", ""], "状態が無い・営業中は札なし");
  assertEqual(hasError([sampleSpot({ facilityState: { status: "closed" } })], [sampleAppearance()], "情報源"), true, "閉館などには最新の公式の出典（sources）が要る");
  assertEqual(hasError([sampleSpot({ facilityState: { status: "renamed", sources: src } })], [sampleAppearance()], "currentName"), true, "改名には今の名前が要る");
  assertEqual(hasError([sampleSpot({ facilityState: { status: "gone", sources: [] } })], [sampleAppearance()], "facilityState.status"), true, "決まっていない状態はエラー");
  assertEqual(hasWarning([sampleSpot({ facilityState: { status: "closed", sources: src } })], [sampleAppearance()], "closed"), true, "古い項目 closed と食い違えば警告");
  // アプリのデータ
  const spotOf = (id) => SEICHI_SPOTS.find((spot) => spot.spotId === id);
  assertEqual(SEICHI_APPEARANCES.filter((item) => !SEICHI_EVIDENCE_KINDS.includes(item.evidenceKind)).map((item) => item.appearanceId), [], "アプリのデータ：全部の登場に evidenceKind");
  assertEqual(["mactan-cebu-international-airport", "sugbo-mercado"].map((id) => [spotOf(id)?.category, spotOf(id)?.confirmScope]), [["facility", "featured"], ["sightseeing", "featured"]], "撮影協力だけの場所（空港・Sugbo Mercado）は「MV撮影地」でも「撮影した施設」でもない");
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.evidenceKind === "credit-only").every((item) => item.timeSeconds === null), true, "撮影協力だけの登場に再生位置を付けない（場面がそこと確かめていない）");
  assertEqual([spotOf("sugbo-mercado")?.lat, spotOf("sugbo-mercado")?.facilityState?.status], [null, "moved"], "Sugbo Mercado：今の区画の座標は確かめていないので座標なし・移転");
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.spotId === "nalusuan-island").length === 2 && spotOf("nalusuan-island").lat === null, true, "ナルスアン島：ピンを出さない（島全体の登場と、推定の地点の登場を分ける）");
  assertEqual(SEICHI_APPEARANCES.filter((item) => ["eiffel-tower--france-trip-2018", "paris-city--seine-2018"].includes(item.appearanceId)).map((item) => [item.date, item.datePrecision]), [["2018-07", "month"], ["2018-07", "month"]], "エッフェル塔・セーヌ川の日付は月まで（2018年7月）");
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.kind === "magazine" && item.evidenceKind !== "interview").map((item) => item.appearanceId), [], "雑誌・取材記事の登場は interview（撮影地にしない）");
  assertEqual(["zepp-tokyo", "nakano-sunplaza", "hibiya-open-air-concert-hall", "aichi-prefectural-gymnasium", "tokyo-dome-city-hall"].map((id) => spotOf(id)?.facilityState?.status), ["closed", "closed", "temporarily-closed", "closed", "renamed"], "主な閉館・休館・改名の会場に facilityState");
}
