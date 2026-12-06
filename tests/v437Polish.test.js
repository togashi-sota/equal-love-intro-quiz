// 【2026-12-05 v437 仕上げ】総点検の提案 1〜9 の直しのテスト。
// 1 訪問をおすすめしない場所（visit: no-visit）で、その場所へ行って撮ることを促すもの（再現・比べる・撮る・行きたい・撮り方）を出さない。
//   国・地域・都市・島までしか分からない場所（広い範囲の情報）も、［再現する］・撮り方は出さない（取りまとめ役の補足）
// 2 「アプリに最近追加された情報」：最初は新しい3件＋［前の追加も見る］、公式サイトで見つかった情報は件数つきの閉じた欄
// 3 マイ巡礼の「巡礼のふり返り」：最初は「行った N / 全体」の帯だけ。地域・作品・日付は押したときだけ
// 4 聖地の詳細：［比べる］［写真を撮る・保存］は1回ずつ（上の操作の列）
// 5 場所の写真の作者の欄に URL を入れない
// 6 比べる →［フォトスタジオで飾る］→ 戻る：比べていた2枚が残る（メモリーの中だけ）
// 7 推しフォトスタジオの前回のデザイン：同じ用途のときだけ引き継ぐ
// 8 質問AI のトップの説明は1行（全文は閉じた中）
// 9 押す所の大きさ・768px でホームのメンバーの名前が切れない（CSS の決まり）
import { openSpot, openSeichi, openMvFromOutside, openSearchFromOutside, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { registerSeichiPhotoFeature } from "../js/seichiPhotoHooks.js";
import { buildSeichiIndex, buildSceneList, isNoVisitSpot, canRecreateAtSpot } from "../js/seichiModel.js";
import { isWideAreaSpot } from "../js/seichiOverseas.js";
import { initSeichiPhotoScreen, openSeichiPhoto, getSeichiPhotoUiStateForTest } from "../js/seichiPhotoScreen.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
import { closeOverlayCamera } from "../js/seichiOverlayCamera.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { initAppUpdatesPanel, buildAutoUpdatesSection, collapseOlderUpdates, buildAppUpdatesList, APP_UPDATES_INITIAL_COUNT } from "../js/appUpdatesPanel.js";
import { recommendDesigns, designUseOf, saveLastDesign, loadLastDesign, analyzePhotoTone } from "../js/photoStudioDesigns.js";
import { defaultFrameSettings } from "../js/photoFrameModel.js";
import { initQaScreen, openQaScreen, resetQaScreenForTest, QA_DISCLAIMER, QA_DISCLAIMER_SHORT } from "../js/qaScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

const NO_VISIT_ID = "kato-gakuen-gotemba-campus"; // ヒロインズ MV の学校（訪問・撮影はしないでください）
const NO_VISIT_IDS = SEICHI_SPOTS.filter((spot) => spot.visit === "no-visit").map((spot) => spot.spotId);
const fullPhotoFeature = (calls = []) => ({
  openCompare: (args) => calls.push(["compare", args]),
  openSave: (args) => calls.push(["save", args]),
  openAlbum: (args) => calls.push(["album", args]),
  countPhotos: async () => 0,
});
const buttonsWith = (root, pattern) => [...root.querySelectorAll("button, a")].filter((element) => pattern.test(element.textContent));

// ---- 1・4：聖地の詳細・MV 図鑑・場面の一覧・一覧のカード・巡礼ルート ----
async function runNoVisitScreenTests() {
  console.log("--- v437 仕上げ：訪問をおすすめしない場所で撮影・再現を促さない／詳細の比べる・撮るは1回ずつ ---");
  const screen = setupSeichiScreenForTest();
  const { main, spotBox, root, callbacks } = screen;
  const routeBox = root.children[2];
  try {
    registerSeichiPhotoFeature(fullPhotoFeature());
    openSeichi({ returnScreen: "start" });

    // 1. 加藤学園：撮る・比べる・再現・撮り方・行きたいを出さない。行った記録・作品の情報・公式の動画は出す
    openSpot(NO_VISIT_ID, { from: "seichi" });
    assertEqual(
      [
        Boolean(spotBox.querySelector("#seichi-spot-save-photo")),
        Boolean(spotBox.querySelector("#seichi-spot-compare-quick")),
        spotBox.querySelectorAll("[data-recreate-appearance], .seichi-recreate-button").length,
        spotBox.querySelectorAll(".seichi-recreate-guide").length,
        Boolean(spotBox.querySelector("#seichi-spot-wish")),
        buttonsWith(spotBox, /再現|比べる|写真を撮る/).length,
      ],
      [false, false, 0, 0, false, 0],
      "訪問をおすすめしない場所（加藤学園）：［写真を撮る・保存］［比べる］［この場面を再現する］・撮り方の案内・［行きたい］を出さない"
    );
    assertEqual(
      [
        Boolean(spotBox.querySelector("#seichi-spot-visit-toggle")),
        spotBox.querySelector(".seichi-spot-actions")?.classList.contains("is-no-visit"),
        spotBox.querySelectorAll(".seichi-appearance").length > 0,
        [...spotBox.querySelectorAll(".seichi-appearance a")].some((link) => link.textContent.includes("公式の動画を見る") && link.href.startsWith("https://www.youtube.com/")),
        spotBox.querySelector(".seichi-banner--warn")?.textContent.includes("訪問・撮影はしないでください"),
        spotBox.querySelector("#seichi-spot-records .seichi-my-empty-line")?.textContent,
      ],
      [true, true, true, true, true, "まだありません。"],
      "訪問をおすすめしない場所：行った記録・作品の情報・公式の動画・注意は出す（記録が無いとき「行ったら」と促さない）"
    );
    // 12か所すべてで同じ
    const leaks = NO_VISIT_IDS.filter((id) => {
      openSpot(id, { from: "seichi" });
      return spotBox.querySelector("#seichi-spot-save-photo, #seichi-spot-compare-quick, [data-recreate-appearance], .seichi-recreate-guide, #seichi-spot-wish") || buttonsWith(spotBox, /再現|比べる|写真を撮る/).length > 0;
    });
    assertEqual([NO_VISIT_IDS.length >= 12, leaks], [true, []], "訪問をおすすめしない場所のすべて（12か所）で、撮影・再現・行きたいのボタンを出さない");
    // 前に「行きたい」に入れていた場所は、外せるように［行きたい ✓］だけ出す
    callbacks.store.setWished(NO_VISIT_ID, true);
    openSpot(NO_VISIT_ID, { from: "seichi" });
    spotBox.querySelector("#seichi-spot-wish")?.click();
    assertEqual([callbacks.store.isWished(NO_VISIT_ID)], [false], "前に入れていた「行きたい」は外せる（データは勝手に消さない）");

    // 4. 一般の場所（小樽運河）：［比べる］［写真を撮る・保存］は上の1つずつ。再現と撮り方はそのまま
    openSpot("otaru-canal", { from: "seichi" });
    assertEqual(
      [
        buttonsWith(spotBox, /比べる/).map((element) => element.id),
        buttonsWith(spotBox, /写真を撮る/).map((element) => element.id),
        Boolean(spotBox.querySelector("#seichi-spot-compare")),
        Boolean(spotBox.querySelector("#seichi-records-save-photo")),
        Boolean(spotBox.querySelector("#seichi-spot-album")),
        spotBox.querySelectorAll("[data-recreate-appearance]").length > 0,
        Boolean(spotBox.querySelector("#seichi-spot-wish")),
      ],
      [["seichi-spot-compare-quick"], ["seichi-spot-save-photo"], false, false, true, true, true],
      "詳細の［比べる］［写真を撮る・保存］は上の1つずつ（下の欄の同じボタンは無い）。アルバム・再現・行きたいはそのまま"
    );

    // 1. MV 図鑑のヒロインズ：学校のシーンは［再現する］・撮り方なし・「訪問しない場所」の札。市民会館のシーンは［再現する］あり
    openMvFromOutside({ songId: "heroines" }, { returnScreen: "start" });
    const schoolCard = main.querySelector('.seichi-scene-card[data-appearance-id="kato-gakuen-gotemba-campus--heroines"]');
    const hallCard = [...main.querySelectorAll(".seichi-scene-card")].find((card) => card !== schoolCard);
    assertEqual(
      [Boolean(schoolCard), Boolean(schoolCard?.querySelector("[data-recreate-appearance]")), Boolean(schoolCard?.querySelector(".seichi-recreate-guide")), schoolCard?.textContent.includes("訪問しない場所"), Boolean(schoolCard?.querySelector("a.seichi-button--link")), Boolean(hallCard?.querySelector("[data-recreate-appearance]"))],
      [true, false, false, true, true, true],
      "MV 図鑑：訪問をおすすめしない場所のシーンは［再現する］・撮り方を出さず札を出す（動画は見られる）。ほかのシーンはそのまま"
    );

    // 1. 場面を再現する の一覧：訪問をおすすめしない場所の場面を並べない
    const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
    const scenes = buildSceneList(index);
    const noVisitScenes = SEICHI_APPEARANCES.filter((item) => NO_VISIT_IDS.includes(item.spotId) && (/youtube\.com|youtu\.be/.test(item.url ?? "") || item.post?.url)).length;
    assertEqual([scenes.some((scene) => isNoVisitSpot(scene.entry.spot)), noVisitScenes > 0, scenes.length > 150], [false, true, true], "「場面を再現する」の一覧に、訪問をおすすめしない場所の場面（公式の動画がある 11場面）を並べない");
    assertEqual([isNoVisitSpot({ visit: "no-visit" }), isNoVisitSpot({ visit: "outside-only" }), isNoVisitSpot(null)], [true, false, false], "isNoVisitSpot：no-visit だけ");
    assertEqual(
      [canRecreateAtSpot({ visit: "ok", placeLevel: "facility" }), canRecreateAtSpot({ visit: "ok" }), canRecreateAtSpot({ visit: "outside-only" }), canRecreateAtSpot({ visit: "no-visit" }), ["country", "region", "city", "island"].map((placeLevel) => canRecreateAtSpot({ visit: "ok", placeLevel })), canRecreateAtSpot(null)],
      [true, true, true, false, [false, false, false, false], false],
      "canRecreateAtSpot：訪問をおすすめしない場所と、国・地域・都市・島までしか分からない場所では、場面の再現を案内しない"
    );

    // 1（取りまとめ役の補足）：国・地域・都市・島までしか分からない場所（海外のセブ島など）でも［再現する］・撮り方を出さない
    const wideIds = SEICHI_SPOTS.filter((spot) => isWideAreaSpot(spot)).map((spot) => spot.spotId);
    assertEqual([wideIds.length > 0, scenes.some((scene) => isWideAreaSpot(scene.entry.spot))], [true, false], "「場面を再現する」の一覧に、広い範囲しか分からない場所の場面を並べない");
    const wideLeaks = wideIds.filter((id) => {
      openSpot(id, { from: "seichi" });
      return spotBox.querySelector("[data-recreate-appearance], .seichi-recreate-guide") || buttonsWith(spotBox, /再現/).length > 0;
    });
    assertEqual(wideLeaks, [], "広い範囲しか分からない場所の詳細：［この場面を再現する］・撮り方の案内を出さない");
    const cebu = wideIds.find((id) => id === "cebu-island") ?? wideIds[0];
    openSpot(cebu, { from: "seichi" });
    assertEqual(
      [Boolean(spotBox.querySelector("#seichi-spot-compare-quick")), Boolean(spotBox.querySelector("#seichi-spot-save-photo")), Boolean(spotBox.querySelector("#seichi-spot-wish")), spotBox.querySelectorAll(".seichi-appearance").length > 0],
      [true, true, true, true],
      "広い範囲しか分からない場所：比べる・写真を撮る・行きたい・作品の情報はそのまま（行くことはできる。撮る位置が決まらないだけ）"
    );
    const wideAppearance = SEICHI_APPEARANCES.find((item) => wideIds.includes(item.spotId) && item.kind === "mv" && item.songIds?.length);
    if (wideAppearance) {
      openMvFromOutside({ songId: wideAppearance.songIds[0] }, { returnScreen: "start" });
      const wideCards = [...main.querySelectorAll(".seichi-scene-card")].filter((element) => wideIds.includes(SEICHI_APPEARANCES.find((item) => item.appearanceId === element.dataset.appearanceId)?.spotId));
      assertEqual(
        [wideCards.length > 0, wideCards.some((element) => element.querySelector("[data-recreate-appearance], .seichi-recreate-guide")), wideCards.every((element) => element.querySelector(".seichi-button"))],
        [true, false, true],
        "MV 図鑑：広い範囲しか分からない場所のシーン（ナツマトペのセブ島など）にも［再現する］・撮り方を出さない（場所・動画のボタンはそのまま）"
      );
    }

    // 1. 一覧のカード：訪問をおすすめしない場所に♡（行きたい）を出さない
    openSearchFromOutside({ query: "加藤学園" }, { returnScreen: "start" });
    const card = main.querySelector(`.seichi-card[data-spot-id="${NO_VISIT_ID}"]`);
    assertEqual([Boolean(card), Boolean(card?.querySelector(".seichi-wish-toggle"))], [true, false], "一覧のカード：訪問をおすすめしない場所に［♡ 行きたい］を出さない");

    // 1. 巡礼ルート：「行きたい場所から足す」に訪問をおすすめしない場所を出さない
    callbacks.store.setWished(NO_VISIT_ID, true);
    callbacks.store.setWished("otaru-canal", true);
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="my"]').click();
    buttonsWith(main, /新しい巡礼ルートを作る/)[0]?.click();
    const addNames = [...routeBox.querySelectorAll(".seichi-my-row b")].map((element) => element.textContent);
    assertEqual([addNames.includes("小樽運河（中央橋付近）"), addNames.some((name) => name.includes("加藤学園"))], [true, false], "巡礼ルートの「行きたい場所から足す」：訪問をおすすめしない場所は出さない");
  } finally {
    screen.cleanup();
  }
}

// ---- 3：マイ巡礼のふり返り ----
async function runReviewCollapseTests() {
  console.log("--- v437 仕上げ：マイ巡礼のふり返りは最初は帯だけ ---");
  const screen = setupSeichiScreenForTest();
  const { main, callbacks } = screen;
  try {
    callbacks.store.addVisit("otaru-canal", { date: "2026-11-03" });
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="my"]').click();
    const body = () => main.querySelector("#seichi-review-body");
    const chip = (id) => main.querySelector(`#seichi-review-tabs [data-review="${id}"]`);
    assertEqual(
      [Boolean(main.querySelector("#seichi-review-summary")), main.querySelector("#seichi-review-summary")?.textContent.includes("1 / "), body()?.hidden, body()?.childElementCount, ["region", "work", "date"].map((id) => chip(id)?.getAttribute("aria-expanded"))],
      [true, true, true, 0, ["false", "false", "false"]],
      "ふり返り：最初は「行った場所 1 / 全体」の帯だけ（地域・作品・日付は閉じている）"
    );
    chip("region").click();
    assertEqual([body()?.hidden, Boolean(main.querySelector("#seichi-review-regions")), chip("region").getAttribute("aria-pressed"), main.querySelectorAll("#seichi-review-summary").length], [false, true, "true", 1], "［地域ごと］を押すと開く（帯は2回出さない）");
    chip("date").click();
    assertEqual([Boolean(main.querySelector("#seichi-review-timeline")), Boolean(main.querySelector("#seichi-review-regions"))], [true, false], "［日付・写真］に切り替える");
    chip("date").click();
    assertEqual([body()?.hidden, getSeichiUiStateForTest().tab], [true, "my"], "同じものをもう一度押すと閉じる");
  } finally {
    screen.cleanup();
  }
}

// ---- 1・6：写真の画面（比べる・保存）・フォトスタジオから戻ったとき ----
async function makeImage(width, height, hue) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = `hsl(${hue}, 70%, 70%)`;
  context.fillRect(0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  canvas.width = 0;
  return new File([blob], `photo-${width}x${height}.jpg`, { type: "image/jpeg" });
}

function setFile(input, file) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

function photoScreen({ visit = "ok", recreatable = true, studioEntry = null } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const navigate = (name) => {
    document.body.dataset.screen = name;
    listeners.forEach((listener) => listener(name));
  };
  const ctx = {
    elements: { content, title, backButton: document.createElement("button") },
    navigate,
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => ({ spotId, name: "テストの場所", place: "静岡県御殿場市", status: "confirmed", visit, recreatable, memberNames: [], works: [{ appearanceId: "a1", kind: "mv", kindLabel: "MV", title: "テストの MV", date: null, videoUrl: "https://www.youtube.com/watch?v=abc&t=10s", timeLabel: "0:10", postUrl: null, scene: "学校での場面", sceneTitle: "学校での場面", recreate: { timeOfDay: "day", standHint: null, frameHint: null, difficulty: 2 } }] }),
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore: createSeichiStore(createMemoryStorage()),
    photoStore: createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() }),
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    mediaDevices: null,
    loadPhotoStudioEntry: studioEntry ? async () => studioEntry : async () => ({}),
  };
  initSeichiPhotoScreen(ctx);
  return {
    content,
    navigate,
    cleanup: () => {
      closeOverlayCamera("test");
      document.getElementById("seichi-cmp-zoom")?.remove();
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function runPhotoScreenTests() {
  console.log("--- v437 仕上げ：写真の画面（訪問をおすすめしない場所・フォトスタジオから戻る） ---");
  // 1. ほかの所（古いリンク・質問AI など）から、訪問をおすすめしない場所の比べる・再現・保存を開いても、注意だけ
  const blocked = photoScreen({ visit: "no-visit" });
  try {
    openSeichiPhoto("compare", { spotId: NO_VISIT_ID, spotName: "加藤学園", appearanceId: "a1" }, { from: "seichiSpot" });
    const compareParts = [Boolean(blocked.content.querySelector("#seichi-photo-no-visit")), blocked.content.querySelectorAll(".seichi-cmp-frame, #seichi-recreate-steps, input[type=file]").length, getSeichiPhotoUiStateForTest().compare];
    openSeichiPhoto("save", { spotId: NO_VISIT_ID, spotName: "加藤学園" }, { from: "seichiSpot" });
    const saveParts = [Boolean(blocked.content.querySelector("#seichi-photo-no-visit")), blocked.content.querySelectorAll("input[type=file]").length];
    assertEqual([compareParts, saveParts], [[true, 0, null], [true, 0]], "写真の画面：訪問をおすすめしない場所では、比べる・場面の再現・撮って保存を出さず注意だけ");
  } finally {
    blocked.cleanup();
  }

  // 1（補足）：広い範囲しか分からない場所（recreatable: false）に「再現」で来ても、再現の流れは出さず、ふつうの比べるにする
  const wide = photoScreen({ recreatable: false });
  try {
    openSeichiPhoto("compare", { spotId: "cebu-island", spotName: "セブ島", appearanceId: "a1" }, { from: "seichiSpot" });
    assertEqual([Boolean(wide.content.querySelector("#seichi-recreate-steps")), wide.content.querySelectorAll(".seichi-cmp-frame").length, Boolean(wide.content.querySelector("#seichi-photo-no-visit"))], [false, 2, false], "写真の画面：広い範囲しか分からない場所では再現の流れ（撮る位置の案内）を出さず、参考写真と比べるだけ");
  } finally {
    wide.cleanup();
  }

  // 6. 比べる →［フォトスタジオで飾る］→［戻る］：2枚のまま（メモリーの中だけ）。ほかの画面へ移ったら忘れる
  let screen = null;
  const studio = {
    PHOTO_STUDIO_CREATE_READY: true,
    openPhotoStudio: async () => {
      screen.navigate("photoStudio");
      return true;
    },
  };
  screen = photoScreen({ studioEntry: studio });
  const { content, navigate } = screen;
  try {
    openSeichiPhoto("compare", { spotId: "otaru-canal", spotName: "小樽運河" }, { from: "seichiSpot" });
    setFile(content.querySelector("#seichi-cmp-ref-file"), await makeImage(600, 800, 200));
    await waitFor(() => content.querySelector('[data-frame="ref"] img'));
    setFile(content.querySelector("#seichi-cmp-mine-file"), await makeImage(600, 800, 330));
    await waitFor(() => content.querySelector('[data-frame="mine"] img') && content.querySelector("#seichi-cmp-frame"));
    content.querySelector("#seichi-cmp-frame").click();
    await waitFor(() => document.body.dataset.screen === "photoStudio");
    const inStudio = getSeichiPhotoUiStateForTest().compare;
    assertEqual([document.body.dataset.screen, inStudio?.hasRef, inStudio?.hasMine], ["photoStudio", true, true], "フォトスタジオへ行っている間、比べていた2枚はメモリーの中に残る");
    navigate("seichiPhoto"); // フォトスタジオの［戻る］
    await waitFor(() => content.querySelector('[data-frame="ref"] img') && content.querySelector('[data-frame="mine"] img'));
    const refImage = content.querySelector('[data-frame="ref"] img');
    await waitFor(() => refImage?.complete);
    assertEqual(
      [Boolean(refImage), Boolean(content.querySelector('[data-frame="mine"] img')), refImage?.naturalWidth > 0, Boolean(content.querySelector("#seichi-cmp-save-message"))],
      [true, true, true, true],
      "フォトスタジオから［戻る］：比べる画面は2枚のまま（画像も壊れていない）・「保存しました」もそのまま"
    );
    // フォトスタジオからほかの画面へ移ったら、今までどおり忘れる
    content.querySelector("#seichi-cmp-frame").click();
    await waitFor(() => document.body.dataset.screen === "photoStudio");
    navigate("start");
    assertEqual(getSeichiPhotoUiStateForTest().compare, null, "フォトスタジオからホームなどへ移ったら、比べていた写真を忘れる");
    // 飾らずにほかの画面へ（今までどおり）
    openSeichiPhoto("compare", { spotId: "otaru-canal", spotName: "小樽運河" }, { from: "seichiSpot" });
    setFile(content.querySelector("#seichi-cmp-ref-file"), await makeImage(600, 800, 120));
    await waitFor(() => content.querySelector('[data-frame="ref"] img'));
    navigate("photoStudio");
    assertEqual(getSeichiPhotoUiStateForTest().compare, null, "［フォトスタジオで飾る］を押さずに別の入口からフォトスタジオへ行ったときは、今までどおり忘れる");
  } finally {
    screen.cleanup();
  }
}

// ---- 5：場所の写真の作者 ----
function runSpotPhotoAuthorTests() {
  // 錦市場の「Photograph by Mike Peel (www.mikepeel.net).」は、作者が「この作者の行のとおりに表示して」と指定している（Commons の Permission）ので、そのまま
  const withUrl = SEICHI_SPOT_PHOTOS.filter((photo) => /https?:\/\//.test(photo.author ?? ""));
  assertEqual(withUrl.map((photo) => photo.spotId), [], "場所の写真：作者の欄に URL を入れない（作者のページへは出典の［元のページ］から）");
  const authorOf = (spotId) => SEICHI_SPOT_PHOTOS.find((photo) => photo.spotId === spotId)?.author;
  assertEqual([authorOf("otaru-canal"), authorOf("gunma-safari-park")], ["Chi ing（Flickr）", "diloz さん（Flickr）"], "場所の写真：Wikimedia Commons の作者表記の名前だけ（小樽運河・群馬サファリパーク）");
}

// ---- 2：アプリに最近追加された情報 ----
function sampleUpdate(index) {
  return { id: `test-${index}`, date: `2026-11-${String(20 - index).padStart(2, "0")}`, version: `v${430 - index}`, title: `テストの追加 ${index}`, description: "説明", links: [{ label: "開く", target: { kind: "member", memberId: "oba-hana" } }] };
}

function runAppUpdatesCollapseTests() {
  console.log("--- v437 仕上げ：最近追加された情報を短く ---");
  const updates = [0, 1, 2, 3, 4, 5].map(sampleUpdate);
  const visibleItems = (root) => [...root.querySelectorAll(".app-update")].filter((item) => !item.hidden && !item.closest("details:not([open])"));
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  const autoItems = [1, 2, 3, 4].map((n) => ({ key: `release:${n}`, kind: "release", title: `自動の作品 ${n}`, date: "2026-12-01", links: [] }));
  initAppUpdatesPanel({ entryButton: entry, dialog, openTarget: () => {}, updates, feed: { getSnapshot: () => ({ state: "ready" }), load: () => {}, recent: () => autoItems, freshness: () => [] }, now: () => new Date("2026-12-05T00:00:00Z") });
  document.body.appendChild(dialog);
  // 【v441】今までの「アプリに追加したもの」は、閉じた欄「詳しい更新の履歴」の中へ移った。開いてから数える
  const openHistory = () => {
    dialog.querySelector("details.app-updates-history").open = true;
  };
  try {
    entry.click();
    assertEqual(dialog.querySelector("details.app-updates-history")?.open, false, "v441：詳しい更新の履歴は、最初は閉じている");
    openHistory();
    const more = dialog.querySelector("#app-updates-more");
    const added = () => visibleItems(dialog).filter((item) => !item.closest(".app-updates-auto"));
    assertEqual(
      [APP_UPDATES_INITIAL_COUNT, added().map((item) => item.dataset.updateId), more?.textContent, more?.hidden],
      [3, ["test-0", "test-1", "test-2"], "前の追加も見る（3件）", false],
      "最近追加：最初は新しい3件だけ＋［前の追加も見る（3件）］"
    );
    const auto = dialog.querySelector("details.app-updates-auto");
    assertEqual([Boolean(auto), auto?.open, auto?.querySelector("summary")?.textContent.includes("確認前・4件"), auto?.querySelector("summary h3")?.textContent], [true, false, true, "公式サイトで見つかった新しい情報"], "公式サイトで見つかった新しい情報：最初は閉じて、見出しと件数（確認前・4件）だけ");
    more.click();
    assertEqual([added().length, more.hidden, more.getAttribute("aria-expanded")], [6, true, "true"], "［前の追加も見る］で残りも出る");
    dialog.close?.();
    entry.click();
    openHistory();
    assertEqual([added().length, dialog.querySelector("#app-updates-more")?.hidden], [3, false], "開き直すと、また新しい3件の短い形から");
  } finally {
    dialog.close?.();
    dialog.remove();
  }
  // 3件以下なら［前の追加も見る］は出さない
  const shortList = buildAppUpdatesList([0, 1].map(sampleUpdate), () => {});
  assertEqual(collapseOlderUpdates(shortList), null, "3件以下なら［前の追加も見る］は出さない");
  assertEqual(buildAutoUpdatesSection([], () => {}), null, "自動の項目が無ければ欄を出さない（今までどおり）");
}

// ---- 7：前回のデザイン ----
function memoryStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

function runDesignUseTests() {
  console.log("--- v437 仕上げ：前回のデザインは同じ用途のときだけ ---");
  assertEqual([designUseOf("live-card", "live"), designUseOf("live", "device"), designUseOf("", "seichi"), designUseOf("", "device"), designUseOf("", ""), designUseOf("matome", "device", { collage: true })], ["live", "live", "seichi", "free", "free", "matome"], "用途：テンプレートのデザイン → 写真の場面 → 決まった形の無い飾り方（free）");
  const mid = { brightness: 0.5, dark: false, bright: false };
  // ライブ参戦記念で保存 → トップの［写真を選ぶ］で景色の写真：チケットで始めない。前回は2番目に印つき
  const afterLive = recommendDesigns({ template: "", source: "device", tone: mid, last: { frameId: "live", use: "live" } });
  // 【v438 ⑧】用途が違う記録は使わない（ふつうの写真は汎用の「ピンク」から。ライブの記録はライブのときだけ）
  assertEqual([afterLive[0].frameId, afterLive.slice(0, 3).some((item) => item.badge === "前回")], ["pink", false], "前回（ライブ参戦記念）と用途が違う：ふつうの写真は汎用のピンクで始め、ライブの記録は出さない（v438 ⑧）");
  // 同じ用途（トップの［写真を選ぶ］どうし）なら前回で始める
  assertEqual(recommendDesigns({ source: "device", tone: mid, last: { frameId: "film", use: "free" } })[0], { frameId: "film", badge: "前回" }, "同じ用途なら前回のデザインで始める（毎日使う人）");
  // 前の形の記録（用途なし）は、始まりにしない（2番目）
  assertEqual(recommendDesigns({ source: "device", tone: { brightness: 0.7, dark: false, bright: true }, last: { frameId: "stage", use: "" } }).slice(0, 2).map((item) => item.frameId), ["pink", "card"], "用途の無い前の記録は使わない（v438 ⑧）");
  // 呼んだ所が決めたデザインは今までどおり先頭
  assertEqual(recommendDesigns({ template: "seichi-card", source: "seichi", last: { frameId: "live", use: "live" } }).slice(0, 2).map((item) => item.frameId), ["seichi", "card"], "聖地巡礼から：聖地巡礼の記念 → 汎用のおすすめ（ライブの記録は出さない。v438 ⑧）");
  // 中くらいの明るさ（昼の景色に多い）はチケットで始めない・暗い写真はライブ参戦記念・測れなければ今までどおり
  assertEqual([recommendDesigns({ tone: mid })[0].frameId, recommendDesigns({ tone: { brightness: 0.2, dark: true, bright: false } })[0].frameId, recommendDesigns({})[0].frameId], ["pink", "pink", "pink"], "おすすめ：写真の明るさでは始まりを変えない（ふつうの写真はピンク。v438 ⑧）");
  assertEqual(recommendDesigns({ tone: mid }).slice(0, 3).map((item) => item.badge), ["おすすめ", "おすすめ", "おすすめ"], "おすすめの印は3つのまま");
  // 暗いの境（0.36）：手元のライブ会場の写真（0.33 前後）は暗い
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 8;
  const context = canvas.getContext("2d");
  context.fillStyle = "#555555"; // 明るさ 0.333
  context.fillRect(0, 0, 8, 8);
  assertEqual(analyzePhotoTone({ source: canvas })?.dark, true, "明るさ 0.33 の写真（客席のライブ写真くらい）は「暗い」");
  // 記録：用途も覚える（写真・文字は覚えない）。前の形（用途なし）も読める
  const storage = memoryStorage();
  saveLastDesign(defaultFrameSettings("live"), storage, "live");
  assertEqual(loadLastDesign(storage)?.use, "live", "前回のデザインの記録に用途を足す");
  storage.setItem("equalLovePhotoStudio.lastDesign.v1", JSON.stringify({ frameId: "pink", ratio: "1:1", color: "" }));
  assertEqual(loadLastDesign(storage), { frameId: "pink", ratio: "1:1", color: "", use: "" }, "前の形の記録（用途なし）も読める（消さない）");
  storage.setItem("equalLovePhotoStudio.lastDesign.v1", JSON.stringify({ frameId: "pink", ratio: "1:1", color: "", use: "<script>" }));
  assertEqual(loadLastDesign(storage)?.use, "", "おかしな用途の値は使わない");
}

// ---- 8：質問AI のトップ ----
function runQaTopTests() {
  const box = document.createElement("div");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  try {
    resetQaScreenForTest();
    initQaScreen({ container: box }, { onOpenTarget: () => {} });
    openQaScreen();
    const about = box.querySelector("#qa-about");
    assertEqual(
      [about?.tagName, about?.open, about?.querySelector("summary .qa-about-short")?.textContent, about?.querySelector(".qa-disclaimer")?.textContent === QA_DISCLAIMER, box.firstElementChild === about, QA_DISCLAIMER_SHORT.includes("生成AIではありません")],
      ["DETAILS", false, QA_DISCLAIMER_SHORT, true, true, true],
      "質問AI のトップ：説明は1行（生成AIではない・質問は外に送らない）。全文は［くわしく］の閉じた中"
    );
  } finally {
    resetQaScreenForTest();
    box.remove();
  }
}

// ---- 9：押す所の大きさ・メンバーの名前（CSS の決まり） ----
async function runTapTargetCssTests() {
  const text = async (path) => (await fetch(path, { cache: "no-store" })).text();
  const [style, updates, members] = await Promise.all([text("./css/style.css"), text("./css/appUpdates.css"), text("./css/homeMembers.css")]);
  const rule = (css, selector) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  assertEqual(
    [
      /min-height:\s*40px/.test(rule(updates, ".home-app-updates-link")) && /margin:\s*-8px 0/.test(rule(updates, ".home-app-updates-link")),
      /min-height:\s*40px/.test(rule(updates, ".app-update-link")),
      /min-height:\s*40px/.test(rule(style, ".party-help-row .rules-link")) && /margin:\s*-8px 0/.test(rule(style, ".party-help-row .rules-link")),
      /min-height:\s*40px/.test(rule(style, ".custom-quiz-bulk-actions .single-group-bulk-button")),
      /inset:\s*-8px -3px/.test(rule(style, ".info-link-button::before")),
    ],
    [true, true, true, true, true],
    "押す所：ホームの［最近追加された情報］・ダイアログのボタン・［遊び方・ルール］・［全曲選択］［全曲解除］は約40px（外の余白で相殺）。「？」は押せる範囲を44px"
  );
  const seichiCss = await text("./css/seichi.css");
  assertEqual(/@media \(min-width: 360px\)\s*\{\s*\.seichi-scene-actions\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*\}\s*\.seichi-scene-actions > \*\s*\{[^}]*white-space:\s*nowrap;/.test(seichiCss), true, "MV 図鑑のシーンのボタン：360px 以上は中身の幅で分け合い、［再現する］を2行に折らない（入りきらなければ次の行）");
  assertEqual(/@container \(min-width: 36rem\) and \(max-width: 52\.99rem\)\s*\{[\s\S]*?\.home-member \.home-member-name\s*\{[^}]*font-size:\s*0\.9375rem/.test(members), true, "ホームのメンバー：5列の狭い幅（768〜959px）は名前を少し小さくして、5文字の名前も切れない");
}

export async function runV437PolishTests() {
  await runNoVisitScreenTests();
  await runReviewCollapseTests();
  await runPhotoScreenTests();
  runSpotPhotoAuthorTests();
  runAppUpdatesCollapseTests();
  runDesignUseTests();
  runQaTopTests();
  await runTapTargetCssTests();
}
