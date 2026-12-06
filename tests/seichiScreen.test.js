// 【2026-12-03新設】聖地巡礼モード：画面（js/seichiScreen.js）と、ホームの入口・Service Worker・main.js の配線のテスト。
// 画面のテストは、テストのページの中に見えない入れ物を作って動かす（本物の localStorage・位置情報・共有は使わない）。
// 地図のタブは開かない（テストでは地図の画像〈OpenStreetMap〉を読み込まない）。
import { initSeichiScreen, openSeichi, openSeichiShared, openSpot, listSeichiSpotIds, getSeichiUiStateForTest, positionErrorText } from "../js/seichiScreen.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { registerSeichiPhotoFeature, resetSeichiPhotoFeatureForTest, notifySeichiPhotosChanged } from "../js/seichiPhotoHooks.js";
import { OSM_TILE_URL, OSM_ATTRIBUTION, LEAFLET_SCRIPT_URL, MARKERCLUSTER_SCRIPT_URL } from "../js/seichiMap.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function runWiringTests() {
  console.log("--- 聖地巡礼：ホームの入口・画面・Service Worker の配線 ---");
  const html = await fetchText("index.html");
  const doc = new DOMParser().parseFromString(html, "text/html");
  const link = doc.getElementById("seichi-home-link");
  // 【2026-12-03 UX v2】本人の依頼：「曲を聴く」のような主役の入口。楽曲のカードの下に独立した「聖地巡礼」のカード（前の「出かける」の小さな入口は移した）
  assertEqual(
    [link?.closest(".home-card")?.id, link?.querySelector("b")?.textContent, doc.querySelectorAll("#seichi-home-link").length, Boolean(doc.getElementById("home-know-group-go")), link?.querySelectorAll("img").length, Boolean(link?.querySelector("svg.home-seichi-map"))],
    ["home-card-seichi", "聖地巡礼する", 1, false, 0, true],
    "ホーム：独立した「聖地巡礼」のカードに主役の［聖地巡礼する］（入口は1つだけ・絵は SVG で画像ファイルを使わない）"
  );
  const cards = [...doc.querySelectorAll("#start-screen .home-card")].map((card) => card.id);
  assertEqual(cards.indexOf("home-card-seichi") === cards.indexOf("home-card-music") + 1, true, "ホーム：聖地巡礼のカードは楽曲のカードのすぐ後ろ（ほかの機能を押し下げすぎない）");
  assertEqual(Boolean(doc.querySelector('#home-category-nav [data-home-jump="home-card-seichi"]')), true, "ホームの目次に「聖地巡礼」");
  assertEqual([Boolean(doc.getElementById("seichi-help-button")), doc.getElementById("seichi-title")?.textContent], [true, "聖地巡礼する"], "モードの上に［使い方］・名前は「聖地巡礼する」");
  assertEqual(["seichi-screen", "seichi-spot-screen", "seichi-route-screen"].map((id) => Boolean(doc.getElementById(id)?.querySelector(".back-link"))), [true, true, true], "3つの画面に［戻る］（端末の戻る・浮く戻るも同じボタンを使う）");
  assertEqual(Boolean(doc.querySelector('link[href="css/seichi.css"]')), true, "CSS を読み込む");
  assertEqual(doc.querySelectorAll('script[src*="leaflet"], link[href*="leaflet"]').length, 0, "地図のライブラリは起動時に読み込まない（地図を開いたときだけ）");
  const screens = await fetchText("js/screens.js");
  assertEqual(["seichi:", "seichiSpot:", "seichiRoute:"].every((key) => screens.includes(key)), true, "js/screens.js に3つの画面");
  const main = await fetchText("js/main.js");
  // 【2026-12-03 公開前の直し】main.js は小さな入口（js/seichiEntry.js）だけを読む。画面・データは開いたときに読み込む
  assertEqual([main.includes('from "./seichiEntry.js"'), main.includes("initSeichiEntry({"), /from "\.\/(seichiScreen|seichiShare|seichiPhotoEntry|data\/seichiSpots|data\/seichiAppearances)\.js"/.test(main)], [true, true, false], "main.js：入口だけを読み込む（聖地のデータ・画面は起動時に読まない＝iPhone で軽く）");
  const sw = await fetchText("sw.js");
  assertEqual([Number(/const CACHE_VERSION = "v(\d+)";/.exec(sw)?.[1]) > 422, sw.includes("CACHE_LOCAL_DEV_SUFFIX"), sw.includes("const CACHE_NAME = `equal-love-intro-quiz-${CACHE_VERSION}`;")], [true, false, true], "Service Worker（公開候補）：公開中の v422 より新しい番号・キャッシュの名前は番号だけ（ローカル確認用の印を残さない）");
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  const needed = ["./js/seichiRecreateHelp.js", "./js/seichiOverlayCamera.js", "./js/seichiArt.js", "./js/seichiGuide.js", "./js/seichiMvCatalog.js", "./js/data/seichiMvLedger.js", "./js/data/seichiSearchSummary.js", "./js/seichiSearchSummaryModel.js", "./css/seichi.css", "./js/seichiEntry.js", "./js/data/seichiSummary.js", "./js/seichiSchema.js", "./js/seichiModel.js", "./js/seichiStore.js", "./js/seichiShare.js", "./js/seichiMap.js", "./js/seichiScreen.js", "./js/seichiPhotoHooks.js", "./js/seichiCandidate.js", "./js/data/seichiSpots.js", "./js/data/seichiAppearances.js", "./vendor/leaflet-1.9.4/leaflet.js", "./vendor/leaflet.markercluster-1.5.3/leaflet.markercluster.js"];
  assertEqual(needed.filter((file) => !shell.includes(`"${file}"`)), [], "新しいファイルは APP_SHELL_FILES に（オフラインでも一覧・詳細・記録が使える）");
  assertEqual([shell.includes("openstreetmap"), /openstreetmap\\\.org\)\$/.test(sw)], [false, true], "地図の画像は Service Worker に保存しない（tile.openstreetmap.org は素通し）");
  assertEqual([OSM_TILE_URL, OSM_ATTRIBUTION.includes("OpenStreetMap</a> contributors")], ["https://tile.openstreetmap.org/{z}/{x}/{y}.png", true], "地図：OpenStreetMap の公共タイル・クレジット表記");
  const [leafletHead, clusterHead] = await Promise.all([fetchText(LEAFLET_SCRIPT_URL), fetchText(MARKERCLUSTER_SCRIPT_URL)]);
  assertEqual([leafletHead.includes("Leaflet 1.9.4"), clusterHead.includes("MarkerClusterGroup")], [true, true], "地図のライブラリはリポジトリの中（vendor/）にある（CDN に頼らない）");
  const licenses = await Promise.all(["vendor/leaflet-1.9.4/LICENSE", "vendor/leaflet.markercluster-1.5.3/MIT-LICENCE.txt"].map(fetchText));
  assertEqual([licenses[0].includes("BSD"), /MIT|Permission is hereby granted/.test(licenses[1])], [true, true], "ライセンスの文を残す");
  // 写真・公式の画像をアプリに入れない（聖地のデータに画像の URL が無い）
  const data = await fetchText("js/data/seichiSpots.js") + (await fetchText("js/data/seichiAppearances.js"));
  assertEqual(/\.(jpe?g|png|webp|gif|heic)\b/i.test(data), false, "聖地のデータに画像のファイル・URL を入れない（公式写真を無断で収録しない）");
}

// にせものの位置情報：coords を返す／error を返す
function fakeGeolocation(result) {
  return {
    calls: 0,
    getCurrentPosition(success, failure) {
      this.calls += 1;
      setTimeout(() => (result.error ? failure(result.error) : success({ coords: result.coords })), 0);
    },
  };
}

async function runScreenTests() {
  console.log("--- 聖地巡礼：画面の動き（テストのページの中） ---");
  const root = document.createElement("div");
  root.hidden = true;
  root.id = "seichi-test-root";
  const main = document.createElement("div");
  const spotBox = document.createElement("div");
  const routeBox = document.createElement("div");
  const back = document.createElement("button");
  root.append(main, spotBox, routeBox, back);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const navigations = [];
  const listeners = [];
  const store = createSeichiStore(createMemoryStorage());
  const storage = createMemoryStorage();
  storage.setItem("equalLoveSeichi.tab.v1", "list"); // 地図のタブを開かない
  let geolocation = fakeGeolocation({ coords: { latitude: 35.693, longitude: 139.75, accuracy: 15 } });
  let copied = null;
  const callbacks = {
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store,
    storage,
    get geolocation() {
      return geolocation;
    },
    navigatorRef: { clipboard: { writeText: async (text) => { copied = text; } } },
    mapsEnabled: false,
    guideEnabled: false, // 使い方の図は別のテスト（tests/seichiUxV2.test.js）で確かめる
  };
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back }, callbacks);
  try {
    assertEqual(listSeichiSpotIds().length, SEICHI_SPOTS.length, "画面に出す場所の数（データの検証を通った確認済み・推定だけ）");
    openSeichi({ returnScreen: "start" });
    // 【2026-12-03 UX v2】タブは3つ（さがす・地図・マイ巡礼）。前に見たタブは覚えず、いつも「さがす」のトップから
    assertEqual(
      [navigations.at(-1), getSeichiUiStateForTest().tab, getSeichiUiStateForTest().view, [...main.querySelectorAll("[role=tab]")].map((tab) => tab.textContent)],
      ["seichi", "search", "hub", ["さがす", "地図", "マイ巡礼"]],
      "トップ：3つのタブ（さがす・地図・マイ巡礼）。開いたら「さがす」のトップ"
    );
    assertEqual(
      [Boolean(main.querySelector("#seichi-search-input")), main.querySelectorAll(".seichi-example-chip").length, Boolean(main.querySelector("#seichi-mv-hero")), [...main.querySelectorAll(".seichi-tile")].map((tile) => tile.dataset.tile), Boolean(main.querySelector("#seichi-record-strip"))],
      [true, 5, true, ["mvbook", "members", "areas", "all"], true],
      "トップ：検索欄・例のチップ・【v438】4つの探し方（MV・作品から／メンバーから／地域から／すべての聖地。地図・マイ巡礼はタブと記録の帯にあるのでタイルにしない）・自分の記録の帯"
    );
    assertEqual([Boolean(main.querySelector("#seichi-hub-near")), Boolean(main.querySelector('[data-tile="scenes"]'))], [true, true], "【v438】トップ：［近くの聖地を探す］（いちばん目立つ）と、小さな［動画の場面を再現する］");
    main.querySelector("#seichi-show-all").click();
    // 【第2段階】一覧は60か所ずつ（スポットが増えても重くしない）。［もっと見る］で全部
    assertEqual([main.querySelectorAll("#seichi-results .seichi-card").length, Boolean(main.querySelector("#seichi-results-more"))], [Math.min(60, SEICHI_SPOTS.length), SEICHI_SPOTS.length > 60], "［すべての聖地を一覧で見る］：はじめは60か所・［もっと見る］");
    const showAllCards = () => {
      for (let i = 0; i < 20 && main.querySelector("#seichi-results-more"); i += 1) main.querySelector("#seichi-results-more").click();
    };
    showAllCards();
    assertEqual(main.querySelectorAll("#seichi-results .seichi-card").length, SEICHI_SPOTS.length, "［もっと見る］で全部の場所のカード");
    assertEqual(main.textContent.includes("null"), false, "画面に「null」などの文字が出ない");
    const search = main.querySelector("#seichi-search-input");
    search.value = "なぎさ";
    search.dispatchEvent(new Event("input"));
    // 【2026-12-03 調査データに差し替え】見本の8か所では「なぎさ」で1か所だけだったが、本当のデータでは MV・ライブなど複数の場所に当たる。
    // 当たった場所がどれも齊藤なぎさの登場がある場所で、卒業コンサートの会場を含むことを確かめる
    const nagisaSpots = new Set(SEICHI_APPEARANCES.filter((item) => item.memberIds.includes("saito-nagisa")).map((item) => item.spotId));
    const foundIds = [...main.querySelectorAll("#seichi-results [data-spot-id]")].map((element) => element.dataset.spotId);
    assertEqual([foundIds.includes("pacifico-yokohama-national-convention-hall"), foundIds.length > 1, foundIds.every((id) => nagisaSpots.has(id))], [true, true, true], "検索：メンバーの名前（ひらがな・名前だけ）で、そのメンバーの場所（卒業コンサートの会場を含む）");
    assertEqual([main.querySelector('[data-filter-banner="list"]')?.textContent.includes(`${foundIds.length} / ${SEICHI_SPOTS.length}か所`), main.querySelector('[data-filter-banner="list"]')?.textContent.includes("「なぎさ」")], [true, true], "絞り込み中の帯：「絞り込み中 N / 177か所」と、何で絞っているか");
    search.value = "";
    search.dispatchEvent(new Event("input"));
    assertEqual([getSeichiUiStateForTest().view, main.querySelectorAll("#seichi-results .seichi-card").length], ["results", Math.min(60, SEICHI_SPOTS.length)], "「すべての聖地」から検索して言葉を消したら、すべての一覧に戻る（はじめの60か所から）");
    showAllCards();
    // ♡ 行きたい
    main.querySelector('[data-spot-id="tokyo-dome"] .seichi-wish-toggle').click();
    assertEqual([store.isWished("tokyo-dome"), main.querySelector('[data-spot-id="tokyo-dome"] .seichi-wish-toggle').getAttribute("aria-pressed")], [true, "true"], "一覧の［♡］で行きたい場所に入れる（すぐ描き直す）");
    // メンバーから探す（前の「メンバー別」のタブ。6つの区分は今までどおり）
    back.click(); // 一覧 → さがすのトップ
    assertEqual(getSeichiUiStateForTest().view, "hub", "［戻る］は1つ上へ（一覧 → さがすのトップ）");
    main.querySelector('[data-tile="members"]').click();
    assertEqual(main.querySelectorAll(".seichi-member-chip").length, 12, "メンバーから探す：現役・卒業メンバーを選べる");
    main.querySelector('.seichi-member-chip[data-member-id="saito-nagisa"]').click();
    const sections = [...main.querySelectorAll(".seichi-member-section")];
    const emptyLine = main.querySelector("#seichi-member-empty-sections")?.textContent ?? "";
    // 【v441 seichi-sns】2017〜2020 の発売記念イベントの会場（公式サイトのニュースで確認。当時は齊藤なぎさも出演）を足したので、
    //   数を固定せず「データで齊藤なぎさのライブ・イベントの登場がある場所の数」と、卒業コンサートの会場・大分のイベントが入っていることを確かめる
    const liveCards = [...(sections.find((section) => section.dataset.sectionId === "live")?.querySelectorAll(".seichi-card") ?? [])].map((card) => card.dataset.spotId);
    const nagisaLiveSpots = new Set(SEICHI_APPEARANCES.filter((item) => item.memberIds.includes("saito-nagisa") && ["live", "event"].includes(item.kind)).map((item) => item.spotId));
    assertEqual(
      [sections.length + Number(main.querySelector("#seichi-member-empty-sections")?.dataset.emptyCount ?? 0), liveCards.length === nagisaLiveSpots.size, liveCards.includes("pacifico-yokohama-national-convention-hall"), liveCards.includes("amu-plaza-oita"), getSeichiUiStateForTest().filters.memberId],
      // 【v440 SNS】アミュプラザおおいたの「大分サイダー」お披露目イベント（2019-03-31。PR TIMES と公式で確認）
      [6, true, true, true, "saito-nagisa"],
      "メンバー：6つの区分（場所のある区分を並べ、無い区分は1行に）。齊藤なぎさのライブ・イベントに卒業コンサートの会場と大分のイベント。地図にも同じ絞り込み"
    );
    back.click();
    back.click();
    assertEqual([getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.memberId], ["hub", ""], "［戻る］でメンバーを選ぶ画面 → トップ（絞り込みは外れる）");
    // マイ巡礼（写真の入口は「準備中」）・0件のときの案内
    main.querySelector('[data-seichi-tab="my"]').click();
    const albumButton = main.querySelector('[data-photo-entry="openAlbum"]');
    assertEqual([albumButton?.disabled, albumButton?.textContent.includes("準備中")], [true, true], "思い出アルバムは、つなぎ口に登録されるまで「準備中」で押せない");
    assertEqual(
      [...main.querySelectorAll(".seichi-my-head .seichi-my-title")].map((title) => title.firstChild.textContent),
      ["行きたい場所", "近くの聖地", "行った場所", "思い出の記録", "巡礼のふり返り", "巡礼アルバム", "巡礼ルート", "バックアップ"],
      "マイ巡礼：行きたい場所・行った場所・思い出アルバム・巡礼ルート・バックアップ（それぞれ一言の説明）"
    );
    assertEqual(Boolean(main.querySelector("#seichi-my-visited .seichi-my-empty")), true, "行った場所が0件：次にすることの案内");
    back.click();
    assertEqual(getSeichiUiStateForTest().tab, "search", "マイ巡礼で［戻る］→ さがすへ");

    // スポットの詳細
    openSpot("nippon-budokan", { from: "seichi" });
    assertEqual([navigations.at(-1), spotBox.querySelector("#seichi-spot-title")?.textContent], ["seichiSpot", "日本武道館"], "詳細：名前が最初に見える");
    const headings = [...spotBox.querySelectorAll(".seichi-section-title")].map((element) => element.textContent.replace(/（.*）/, ""));
    assertEqual(headings, ["関係する作品・メンバー", "この場所で何があったか", "地図と行き方", "自分の記録", "根拠・確認の範囲・注意"], "詳細の順番（UX v2）：作品・メンバー → 何があったか → 地図と行き方 → 自分の記録 → 根拠（折りたたみ）。【v437 仕上げ】参考写真と比べるは上の入口の1つだけ");
    assertEqual(
      [...spotBox.querySelectorAll("#seichi-spot-actions .seichi-action-label")].map((label) => label.textContent),
      ["行きたい", "行った", "写真を撮る・保存", "行き方"],
      "詳細：すぐ押せる操作の列（行きたい・行った・写真を撮る・保存・行き方）は名前のすぐ下"
    );
    const order = [...spotBox.children].map((element) => element.id || element.className);
    assertEqual(order.indexOf("seichi-spot-actions") < order.findIndex((name) => String(name).includes("seichi-spot-section")), true, "操作の列は、作品・地図などの区切りより前（スクロールしないで押せる）");
    assertEqual(spotBox.querySelector("#seichi-spot-info")?.tagName, "DETAILS", "根拠・確認の範囲・注意は折りたたみ");
    const gmaps = [...spotBox.querySelectorAll('a[href^="https://www.google.com/maps/"]')].map((element) => element.href);
    assertEqual([gmaps.length, gmaps.every((url) => !url.includes("key=")), gmaps.filter((url) => url.includes("travelmode=")).length], [4, true, 3], "Google マップ：場所を見る＋行き方（徒歩・電車・車）。API キーは使わない");
    assertEqual([...spotBox.querySelectorAll('a[target="_blank"]')].every((element) => element.rel.includes("noopener")), true, "外のリンクは新しいタブ・元のページを渡さない");
    assertEqual(spotBox.querySelector("#seichi-spot-compare-quick")?.disabled, true, "写真再現は「準備中」で押せない（【v437 仕上げ】入口は上の［参考の写真と並べて比べる］の1つ）");
    // 【2026-12-03 公開前の直し】何を確かめたか：ライブの会場（武道館）は「会場」、撮影の場所は「位置までは確かめていない」と出す
    assertEqual([spotBox.querySelector(".seichi-badge--scope")?.textContent, spotBox.querySelector(".seichi-scope-known")?.textContent.includes("ライブ・イベントが行われた")], ["ライブ・イベントの会場", true], "詳細：確認済みが何を確かめたものか（ライブの会場）を札と文で出す");
    const filmed = SEICHI_SPOTS.find((spot) => spot.confirmScope === "filmed-at-facility" && !spot.secondaryScopes);
    openSpot(filmed.spotId, { from: "seichi" });
    assertEqual([spotBox.querySelector(".seichi-badge--scope")?.textContent, spotBox.querySelector(".seichi-scope-unknown")?.textContent.includes("カメラの位置")], ["撮影した施設", true], "撮影した施設：施設の中のどこで撮ったか（カメラの位置）までは確かめていない、と出す（施設名だけで場面まで確定扱いにしない）");
    // MV の再生位置：確かめた場面だけ「N:NN 付近」と出し、公式の動画のその時刻へ（&t=）
    const timedItem = SEICHI_APPEARANCES.find((item) => item.kind === "mv" && Number.isInteger(item.timeSeconds));
    openSpot(timedItem.spotId, { from: "seichi" });
    const card = spotBox.querySelector(`[data-appearance-id="${timedItem.appearanceId}"]`);
    const timeLine = card?.querySelector(".seichi-appearance-time")?.textContent ?? "";
    const link = [...(card?.querySelectorAll("a") ?? [])].find((element) => element.textContent.includes("公式の動画を見る"));
    assertEqual([/^この場所が映るのは \d+:\d\d 付近です/.test(timeLine), link?.href.includes(`t=${timedItem.timeSeconds}s`), link?.textContent.includes("付近から")], [true, true, true], "MV の再生位置：「この場所が映るのは N:NN 付近」と出し、公式の動画のその時刻へ移るリンク");
    const untimed = SEICHI_APPEARANCES.find((item) => item.kind === "mv" && item.timeSeconds === null);
    openSpot(untimed.spotId, { from: "seichi" });
    const card2 = spotBox.querySelector(`[data-appearance-id="${untimed.appearanceId}"]`);
    assertEqual([Boolean(card2?.querySelector(".seichi-appearance-time")), [...(card2?.querySelectorAll("a") ?? [])].some((element) => element.href.includes("t="))], [false, false], "確かめていない MV は時刻を出さず、ふつうのリンクだけ（推測の時刻を作らない）");
    // 【2026-12-03 本人の方針】一般の人が自由に入れるとは限らない施設（no-visit）：作品との関係は出し、地図のピン・行き方・住所の番地・GPS は出さない
    const noVisit = SEICHI_SPOTS.find((spot) => spot.visit === "no-visit");
    openSpot(noVisit.spotId, { from: "seichi" });
    spotBox.querySelector("#seichi-spot-visit-toggle").click(); // 記録の欄を開く（GPS のボタンを確かめる）
    assertEqual([spotBox.querySelector("#seichi-spot-directions")?.disabled, spotBox.querySelector("#seichi-spot-directions")?.textContent], [true, "行き方なし"], "訪問をおすすめしない場所：［行き方］は押せない");
    assertEqual(
      [spotBox.querySelectorAll('a[href^="https://www.google.com/maps/"]').length, spotBox.querySelector("#seichi-checkin-gps")?.disabled, spotBox.querySelector(".seichi-banner--warn")?.textContent.includes("自由に入れるとは限らない"), spotBox.querySelectorAll(".seichi-appearance").length > 0],
      [0, true, true, true],
      "訪問をおすすめしない場所：Google マップの行き方・GPS の記録を出さず、理由を出す。作品との関係（登場）は出す"
    );
    const probable = SEICHI_SPOTS.find((spot) => spot.status === "fan-probable");
    openSpot(probable.spotId, { from: "seichi" });
    assertEqual([Boolean(spotBox.querySelector(".seichi-badge--scope")), spotBox.querySelector(".seichi-scope-unknown")?.textContent.includes("公式の確認はありません")], [false, true], "推定：「確認済み」の札は出さず、公式の確認が無いことを出す");
    openSpot("nippon-budokan", { from: "seichi" });
    assertEqual(spotBox.textContent.includes("移動時間") && !/\d+\s*分/.test(spotBox.querySelector(".seichi-gmaps")?.textContent ?? ""), true, "移動時間はアプリで出さない（Google マップに任せる）");

    // 【v437】［✓ 行った］を押すだけで「今日行った」と記録（写真・メモは要らない）。すぐ下に取り消す・日付とメモを変える・GPS・別の日
    assertEqual(spotBox.querySelector("#seichi-visit-panel")?.hidden, true, "記録の欄は、はじめは閉じている");
    spotBox.querySelector("#seichi-spot-visit-toggle").click();
    assertEqual(
      [store.visitsOf("nippon-budokan").length, store.visitsOf("nippon-budokan")[0]?.method, spotBox.querySelector("#seichi-checkin-message")?.textContent.includes("行ったことを記録しました"), Boolean(spotBox.querySelector("#seichi-visit-undo")), spotBox.querySelector("#seichi-visit-more")?.open, Boolean(spotBox.querySelector("#seichi-checkin-gps"))],
      [1, "manual", true, true, false, true],
      "［✓ 行った］1回で今日の記録。取り消せる。GPS・別の日は閉じた欄の中（したい人だけ）"
    );
    spotBox.querySelector("#seichi-visit-undo").click();
    assertEqual([store.visitsOf("nippon-budokan").length, spotBox.querySelector("#seichi-visit-panel")?.hidden, spotBox.querySelector("#seichi-visit-more")?.open, Boolean(spotBox.querySelector("#seichi-visit-add"))], [0, false, true, true], "取り消す：記録が消え、日付を選んで記録する欄・GPS が開く");
    // GPS チェックイン：近い（武道館の代表地点）
    spotBox.querySelector("#seichi-checkin-gps").click();
    await wait(30);
    const gpsVisits = store.visitsOf("nippon-budokan");
    assertEqual([gpsVisits.length, gpsVisits[0]?.method, spotBox.querySelector("#seichi-checkin-message")?.textContent.includes("位置は保存していません"), spotBox.querySelector("#seichi-spot-visit-toggle")?.textContent], [1, "gps", true, "行った（1回）"], "GPS：近くにいれば行った場所に記録（位置は保存しない）。ボタンに回数");
    assertEqual(JSON.stringify(store.snapshot()).includes("35.693"), false, "記録に現在地が入らない");
    // 同じ日にもう一度
    spotBox.querySelector("#seichi-checkin-gps").click();
    await wait(30);
    assertEqual(store.visitsOf("nippon-budokan").length, 1, "同じ日の GPS の記録は1つだけ");
    // 遠い
    geolocation = fakeGeolocation({ coords: { latitude: 34.7, longitude: 135.5, accuracy: 20 } });
    spotBox.querySelector("#seichi-checkin-gps").click();
    await wait(30);
    assertEqual([store.visitsOf("nippon-budokan").length, spotBox.querySelector("#seichi-checkin-message")?.textContent.includes("離れているため")], [1, true], "GPS：範囲外ならチェックインしない（手動を案内）");
    // 誤差が大きい
    geolocation = fakeGeolocation({ coords: { latitude: 35.693, longitude: 139.75, accuracy: 2000 } });
    spotBox.querySelector("#seichi-checkin-gps").click();
    await wait(30);
    assertEqual(spotBox.querySelector("#seichi-checkin-message")?.textContent.includes("誤差が大きく"), true, "GPS：精度が足りなければ「確かめられなかった」");
    // 拒否
    geolocation = fakeGeolocation({ error: { code: 1 } });
    spotBox.querySelector("#seichi-checkin-gps").click();
    await wait(30);
    assertEqual([spotBox.querySelector("#seichi-checkin-message")?.textContent, store.visitsOf("nippon-budokan").length], [positionErrorText({ code: 1 }), 1], "GPS：拒否されたら案内（手動で記録できる）");
    // 位置情報が無いブラウザ
    geolocation = null;
    const original = navigator.geolocation;
    if (!original) {
      spotBox.querySelector("#seichi-checkin-gps").click();
      await wait(30);
      assertEqual(spotBox.querySelector("#seichi-checkin-message")?.textContent.includes("位置情報を使えません"), true, "GPS：位置情報が無いブラウザでも落ちない");
    }
    geolocation = fakeGeolocation({ coords: { latitude: 35.693, longitude: 139.75, accuracy: 15 } });
    // 手動の記録
    spotBox.querySelector("#seichi-visit-date").value = "2025-12-24";
    spotBox.querySelector("#seichi-visit-memo").value = "メモ：友達と";
    spotBox.querySelector("#seichi-visit-add").click();
    assertEqual([store.visitsOf("nippon-budokan").length, store.visitsOf("nippon-budokan").at(-1).method, store.visitsOf("nippon-budokan").at(-1).memo], [2, "manual", "メモ：友達と"], "手動で巡礼済みにする（位置情報を使わない）・複数回は別の記録");
    assertEqual(spotBox.querySelectorAll(".seichi-visit").length, 2, "訪問の記録の一覧");
    // 削除は確かめてから
    const manualItem = [...spotBox.querySelectorAll(".seichi-visit")].find((item) => item.textContent.includes("友達と"));
    [...manualItem.querySelectorAll("button")].find((button) => button.textContent === "削除").click();
    assertEqual([manualItem.textContent.includes("元に戻せません"), store.visitsOf("nippon-budokan").length], [true, 2], "削除：先に確かめる（まだ消さない）");
    [...manualItem.querySelectorAll("button")].find((button) => button.textContent === "削除する").click();
    assertEqual(store.visitsOf("nippon-budokan").length, 1, "削除：確かめたあとで消す");

    // 共有：内容を確かめてから。共有の画面が無いブラウザではコピー
    spotBox.querySelector("#seichi-spot-share").click();
    const preview = spotBox.querySelector(".seichi-share-preview")?.textContent ?? "";
    assertEqual([preview.includes("?seichi=spot:nippon-budokan"), preview.includes("友達と"), copied], [true, false, null], "共有：先に内容（文・リンク）を見せる。まだ何も送らない。メモは入らない");
    [...spotBox.querySelectorAll(".seichi-share-confirm button")].find((button) => button.textContent === "共有する").click();
    await wait(10);
    assertEqual([copied?.includes("?seichi=spot:nippon-budokan"), spotBox.querySelector(".seichi-share-confirm [role=status]")?.textContent.includes("コピーしました")], [true, true], "共有：Web Share API が無いブラウザでは、文とリンクをコピー");

    // つなぎ口に写真再現を登録すると押せる
    let comparedSpot = null;
    registerSeichiPhotoFeature({ openCompare: ({ spotId }) => (comparedSpot = spotId) });
    spotBox.querySelector("#seichi-spot-compare-quick").click();
    assertEqual([spotBox.querySelector("#seichi-spot-compare-quick")?.disabled, comparedSpot], [false, "nippon-budokan"], "参考写真と比べる：登録されたら押せる（スポットの id を渡す）");
    // 【UX v2】写真を撮る・保存する（比べるとは別の操作）
    let savedSpot = null;
    registerSeichiPhotoFeature({ openCompare: () => {}, openSave: ({ spotId }) => (savedSpot = spotId) });
    spotBox.querySelector("#seichi-spot-save-photo").click();
    assertEqual([spotBox.querySelector("#seichi-spot-save-photo")?.disabled, savedSpot], [false, "nippon-budokan"], "写真を撮る・保存する：比べるとは別のボタン（スポットの id を渡す）");
    // 【2026-12-03 第2段階】この場所の自分の写真の枚数（写真が増えた・消えたら数え直す）
    let photoCount = 2;
    registerSeichiPhotoFeature({ openCompare: () => {}, countPhotos: async () => photoCount });
    await wait(10);
    assertEqual(spotBox.querySelector("#seichi-spot-photo-count")?.textContent, "この場所の自分の写真：2枚", "詳細：この場所の自分の写真の枚数");
    photoCount = 0;
    notifySeichiPhotosChanged();
    await wait(10);
    assertEqual(spotBox.querySelector("#seichi-spot-photo-count")?.hidden, true, "写真が消えたら数え直す（0枚なら出さない）");
    resetSeichiPhotoFeatureForTest();

    // 共有リンクで開く：ルート
    openSeichiShared({ type: "route", spotIds: ["yokohama-stadium", "nippon-budokan"], unknownCount: 1 });
    assertEqual([navigations.at(-1), [...routeBox.querySelectorAll(".seichi-route-name b")].map((element) => element.textContent)], ["seichiRoute", ["横浜スタジアム", "日本武道館"]], "共有されたルート：順番どおりの一覧");
    assertEqual(routeBox.textContent.includes("1か所は、このアプリの版では見つかりませんでした"), true, "知らない場所の数を伝える");
    assertEqual(routeBox.querySelectorAll(".seichi-icon-button").length, 0, "共有されたルートは並べ替え・削除のボタンを出さない（見るだけ）");
    [...routeBox.querySelectorAll("button")].find((button) => button.textContent === "自分のルートとして保存").click();
    assertEqual([store.routes().length, store.routes()[0].spotIds], [1, ["yokohama-stadium", "nippon-budokan"]], "共有されたルートを自分のルートとして保存");
    // 並べ替え・保存
    routeBox.querySelector('.seichi-icon-button[aria-label="横浜スタジアムを1つ後ろへ"]').click();
    [...routeBox.querySelectorAll("button")].find((button) => button.id === "seichi-route-save").click();
    assertEqual(store.routes()[0].spotIds, ["nippon-budokan", "yokohama-stadium"], "ルートの並べ替え・保存");
    // 共有リンクで開く：スポット
    openSeichiShared({ type: "spot", spotIds: ["tokyo-dome"], unknownCount: 0 });
    assertEqual([navigations.at(-1), spotBox.querySelector("#seichi-spot-title")?.textContent], ["seichiSpot", "東京ドーム"], "共有されたスポット：詳細を直接開く");
    // モードを出たら現在地を忘れる
    callbacks.navigate("start");
    assertEqual(getSeichiUiStateForTest().origin, null, "モードを出たら現在地を忘れる");
  } finally {
    root.remove();
    resetSeichiPhotoFeatureForTest();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

export async function runSeichiScreenTests() {
  await runWiringTests();
  await runScreenTests();
}
