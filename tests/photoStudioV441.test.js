// 【2026-12-07新設・v441 photo-ux】写真のホーム・思い出アルバムの作り直しのテスト。
// ・ホーム：「残す（思い出アルバム）」「飾る」「楽しむ（再生）」の3つの入口。大きな見本はホームに出さず「飾る」の画面へ
// ・アルバム：ふだんは すべて・写真・動画・アルバム・追加（＋再生・選ぶ・探す・表示）だけ。選んだときだけ下の帯（アルバムに追加・お気に入り・再生・共有・消す・その他）
// ・聖地巡礼の写真：写さずに、お気に入り・アルバムに入れる（localStorage の印だけ。写真は聖地の保存のまま）
// ・アルバムの表紙・画質の説明（元の写真と完全に同じ品質とは限らない）・前の版のデータ（kind "fav"・alsoAlbumIds・表紙の無いアルバム）
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先。localStorage の記録は外して始めて最後に戻す。
import { createPhotoStudioStore, createMemoryStudioBackend, workInAlbum, DEFAULT_ALBUMS } from "../js/photoStudioStore.js";
import { QUALITY_NOTE, IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY } from "../js/photoStudioImport.js";
import { closeWorkViewer, ALBUM_COLS_KEY } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest, listSeichiAlbumWorks, seichiPhotoWork, readSeichiRefs, updateSeichiRefs, SEICHI_REFS_KEY } from "../js/photoStudioScreen.js";
import { PLAY_MODES, playableModes, worksForMode } from "../js/photoStudioHome.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) return true;
    await wait(20);
  }
  return false;
}
async function imageBlob(width, height, color = "#3366cc") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}
const SEICHI_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";
const KEYS = [IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY, ALBUM_COLS_KEY, SEICHI_PRESENCE_KEY, SEICHI_REFS_KEY, "equalLovePhotoStudio.firstTipSeen.v1"];
function stashKeys() {
  const saved = {};
  KEYS.forEach((key) => {
    try {
      saved[key] = localStorage.getItem(key);
      localStorage.removeItem(key);
    } catch {
      saved[key] = null;
    }
  });
  return () =>
    Object.entries(saved).forEach(([key, value]) => {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch {
        // そのまま
      }
    });
}
// メモリーだけの localStorage の代わり（updateSeichiRefs の部品のテスト）
function memoryStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}
let seq = 0;
async function addPlain(store, fields = {}, color = "#ff6699") {
  seq += 1;
  const blob = await imageBlob(40, 30, color);
  return (await store.addPlainPhoto(fields, { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-v441-${String(seq).padStart(6, "0")}` })).work;
}

// ---- 部品 ----
async function runPartsTests() {
  console.log("--- v441 写真のホーム・アルバム（部品） ----");
  const works = [
    { workId: "w3", kind: "video" },
    { workId: "w2", kind: "plain" },
    { workId: "w1", kind: "frame" },
  ];
  assertEqual(PLAY_MODES.map((item) => item.mode), ["slideshow", "videos", "mixed"], "再生の種類は memoryPlayer の mode と同じ3つ");
  assertEqual(playableModes(works).map((item) => [item.mode, item.count]), [["slideshow", 2], ["videos", 1], ["mixed", 3]], "写真と動画があれば3つとも出す（数つき）");
  assertEqual(playableModes(works.slice(1)).map((item) => item.mode), ["slideshow"], "写真だけなら、スライドショーだけ（動画の再生・まぜては出さない）");
  assertEqual(playableModes(works, { videoEnabled: false }).map((item) => item.mode), ["slideshow"], "動画の機能を切っているときは、スライドショーだけ");
  assertEqual([worksForMode(works, "slideshow").map((w) => w.workId), worksForMode(works, "videos").map((w) => w.workId), worksForMode(works, "mixed").map((w) => w.workId)], [["w2", "w1"], ["w3"], ["w1", "w2", "w3"]], "再生の並び：写真だけ／動画だけ／両方は撮った順（古い順）");
  assertEqual([QUALITY_NOTE.includes("元の写真と完全に同じ品質で保存されるとは限りません"), QUALITY_NOTE.includes("元の写真は、スマホの写真アプリにそのまま残ります")], [true, true], "画質の説明：元の写真と完全に同じ品質とは限らない・元の写真は残る");

  // 聖地巡礼の写真の印（写さずに、お気に入り・アルバム）
  const storage = memoryStorage();
  assertEqual(readSeichiRefs(storage), {}, "聖地の写真の印：初めは空");
  updateSeichiRefs(["sp-1", "sp-2"], { favorite: true }, storage);
  updateSeichiRefs(["sp-1"], { addAlbum: "live" }, storage);
  updateSeichiRefs(["sp-1"], { addAlbum: "seichi" }, storage);
  updateSeichiRefs(["../bad", 5], { favorite: true }, storage);
  assertEqual(readSeichiRefs(storage), { "sp-1": { fav: true, albums: ["live"] }, "sp-2": { fav: true } }, "お気に入り・アルバムの印だけを覚える（「聖地巡礼」は元から・おかしな id は覚えない）");
  updateSeichiRefs(["sp-2"], { favorite: false }, storage);
  updateSeichiRefs(["sp-1"], { removeAlbum: "live" }, storage);
  assertEqual(readSeichiRefs(storage), { "sp-1": { fav: true } }, "印を外すと消える（空になった写真は記録から消す）");
  storage.setItem(SEICHI_REFS_KEY, "{壊れた");
  assertEqual(readSeichiRefs(storage), {}, "壊れた記録でも止まらない（空として読む）");
  const blob = await imageBlob(48, 36, "#22aa66");
  const photo = { photoId: "sp-9", spotId: "mt-moiwa", date: "2026-08-03", blob, thumb: blob, createdAt: 5 };
  const plainWork = seichiPhotoWork(photo);
  const refWork = seichiPhotoWork(photo, { "sp-9": { fav: true, albums: ["live"] } });
  assertEqual([plainWork.favorite, workInAlbum(plainWork, "seichi"), workInAlbum(plainWork, "live"), refWork.favorite, workInAlbum(refWork, "seichi"), workInAlbum(refWork, "live")], [false, true, false, true, true, true], "聖地の写真：印があればお気に入り・ほかのアルバムにも並ぶ（「聖地巡礼」にもそのまま）");

  // アルバムの表紙（前の版はこの項目を知らない＝読んでも無視するだけ）
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const live = DEFAULT_ALBUMS.find((album) => album.albumId === "live") ?? DEFAULT_ALBUMS[0];
  const a = await addPlain(store, { albumId: live.albumId });
  await store.setAlbumCover(live.albumId, a.workId);
  const albums = await store.listAlbums();
  const covered = albums.find((album) => album.albumId === live.albumId);
  assertEqual([covered?.coverWorkId, covered?.name, albums.length >= DEFAULT_ALBUMS.length], [a.workId, live.name, true], "表紙を決めても、名前・ほかのアルバムはそのまま");
  let threw = false;
  try {
    await store.setAlbumCover(live.albumId, "<bad>");
  } catch {
    threw = true;
  }
  assertEqual(threw, true, "表紙の id がおかしいときは保存しない");
}

// ---- 画面 ----
function makeScreen(store, extra = {}) {
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  initPhotoStudioScreen({ elements, store, navigate: () => {}, onScreenChange: () => {}, ...extra });
  return { elements, q: (selector) => elements.content.querySelector(selector), qa: (selector) => [...elements.content.querySelectorAll(selector)] };
}
function closeScreen(elements) {
  closeWorkViewer();
  while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
  elements.screen.remove();
}
// 前のテストで絞ったままなら「すべて」に戻す（画面の状態はモジュールの中で続くため）
function showAll(q) {
  // 【v442 V-01】アルバムの中は［‹ 戻り先］で出る（「すべてを見る」は無くした）→ アルバムの一覧なら［すべて］
  const back = q("#ps-album-back");
  if (back && !back.closest("[hidden]")) back.click();
  if (q('#ps-album-kinds [data-kind="albums"]')?.getAttribute("aria-checked") === "true") q('#ps-album-kinds [data-kind="all"]').click();
}
// 見えているボタン・タブの数（hidden の中は数えない）
function visibleControls(root) {
  return [...root.querySelectorAll("button, label, [role=tab]")].filter((el) => !el.closest("[hidden]") && !el.closest(".ps-work-tile") && !el.closest(".ps-album-grid"));
}

async function runHomeAndAlbumScreenTests() {
  console.log("--- v441 写真のホーム・アルバム（画面） ----");
  const restore = stashKeys();
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q, qa } = makeScreen(store);
  try {
    // ホーム（空）：3つの入口・大きな見本はホームに出さない
    openPhotoStudioScreen("top", {}, { from: "start" });
    await waitFor(() => q("#ps-hub-play-empty"), 4000);
    assertEqual(
      [Boolean(q("#ps-home-album-open")), Boolean(q("#ps-home-add-files")), Boolean(q("#ps-hub-decorate")), Boolean(q("#ps-hub-play-open")), Boolean(q("#ps-open-backup")), Boolean(q("#ps-pick-photo")), q("#ps-concept")?.textContent],
      [true, true, true, true, true, false, "イコラブとの思い出を、残して・飾って・楽しむ"],
      "ホーム：残す（アルバム・追加）・飾る・再生・バックアップの入口があり、飾る写真選びはホームに出さない",
    );
    assertEqual([Boolean(q("#ps-hub-keep-empty")) && !q("#ps-hub-keep-empty").hidden, Boolean(q("#ps-hub-play-empty"))], [true, true], "ホーム（空）：保存のしかた・再生できるようになることを書く");
    // 飾る：見本と写真選びは「飾る」の画面
    q("#ps-hub-decorate").click();
    await waitFor(() => q("#ps-pick-photo"), 4000);
    assertEqual([Boolean(q("#ps-pick-photo")), Boolean(q("#ps-decorate-from-album")), getPhotoStudioUiStateForTest().stack.at(-1)], [true, true, "decorateHome"], "飾る：写真を選ぶ・アルバムから選ぶの入口がある");
    goBackInPhotoStudio({ force: true });

    // 写真を入れてからのホーム：数・小さな写真・すぐ再生
    for (let i = 0; i < 6; i += 1) await addPlain(store, { takenAt: `2026-10-0${i + 1}T10:00` }, ["#aa0000", "#00aa00", "#0000aa", "#aaaa00", "#00aaaa", "#aa00aa"][i]);
    openPhotoStudioScreen("top", {}, { from: "start" });
    await waitFor(() => q("#ps-hub-play-slideshow"), 4000);
    assertEqual([q("#ps-home-album-count")?.textContent.startsWith("写真 6"), qa("#ps-hub-strip .ps-hub-thumb[data-work-id]").length, q("#ps-hub-more b")?.textContent, Boolean(q("#ps-hub-play-slideshow")), Boolean(q("#ps-hub-play-videos"))], [true, 6, null, true, false], "ホーム：数・【v444】写真の一覧（60件まで全部。60件以下なら［すべて（N件）］は出さない）・写真だけならスライドショーだけ");

    // アルバム（ふだん）：操作は少なく、くわしい設定は押したときだけ
    q("#ps-home-album-open").click();
    await waitFor(() => q("#ps-album-tools"), 4000);
    showAll(q);
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 6);
    const tools = q("#ps-album-tools");
    assertEqual([...q("#ps-album-kinds").querySelectorAll("[data-kind]")].map((el) => el.dataset.kind), ["all", "photo", "video", "albums"], "アルバム：すべて・写真・動画・アルバム");
    assertEqual([Boolean(q("#ps-album-add")), Boolean(q("#ps-album-play-open")), Boolean(q("#ps-album-select-toggle")), q("#ps-album-play").hidden, q("#ps-album-viewpanel").hidden, q("#ps-select-bar")?.hidden ?? true], [true, true, true, true, true, true], "アルバム（ふだん）：追加・再生・選ぶ。再生の種類・並べ方・選んだときの帯は隠す");
    const normalCount = visibleControls(tools).length;
    assertEqual(normalCount <= 10, true, `アルバム（ふだん）の見えている操作は 10 以下（${normalCount}）`);
    q("#ps-album-play-open").click();
    assertEqual([q("#ps-album-play").hidden, Boolean(q("#ps-album-slideshow"))], [false, true], "［再生］を押すと再生の種類が出る");
    q("#ps-album-play-open").click();

    // 選ぶ：上に数・やめる・全部、下に固定の帯
    q("#ps-album-select-toggle").click();
    qa("#ps-album-grid .ps-work-tile").slice(0, 3).forEach((tile) => tile.click());
    assertEqual(
      [q("#ps-select-count")?.textContent, q("#ps-album-tools").hidden, q("#ps-select-bar").hidden, ["#ps-select-add-album", "#ps-select-fav", "#ps-select-play", "#ps-select-share", "#ps-select-delete", "#ps-select-more-open"].every((sel) => Boolean(q(sel)))],
      ["3件を選んでいます", true, false, true],
      "選ぶ：数を出し、ふだんの操作は隠し、下の帯にアルバムに追加・お気に入り・再生・共有・消す・その他",
    );
    q("#ps-select-add-album").click();
    await waitFor(() => q("#ps-sheet-albums"), 3000);
    assertEqual(Boolean(q("#ps-sheet-albums")), true, "［アルバムに追加］で、入れ先のアルバムを選ぶ");
    q("#ps-select-cancel").click();
    assertEqual([q("#ps-album-tools").hidden, q("#ps-select-bar")?.hidden ?? true, qa('#ps-album-grid .ps-work-tile[aria-pressed="true"]').length], [false, true, 0], "［やめる］で選ぶのを終えて、ふだんの操作に戻る");

    // お気に入り（選んで）→ 重複しない（作品の数はそのまま）
    q("#ps-album-select-toggle").click();
    qa("#ps-album-grid .ps-work-tile").slice(0, 2).forEach((tile) => tile.click());
    q("#ps-select-fav").click();
    await waitFor(async () => (await store.listWorks()).filter((work) => work.favorite).length === 2, 4000);
    assertEqual([(await store.listWorks()).filter((work) => work.favorite).length, (await store.listWorks()).length], [2, 6], "選んでお気に入り：写さずに印だけ（数は6のまま）");
    q("#ps-select-cancel")?.click();

    // アルバムの一覧：表紙つきのカード
    q('#ps-album-kinds [data-kind="albums"]').click();
    await waitFor(() => qa("#ps-album-cards .ps-album-card").length > 0, 4000);
    assertEqual(qa("#ps-album-cards .ps-album-card").length > 0, true, "アルバムの一覧：アルバムをカードで並べる");
  } finally {
    closeScreen(elements);
    restore();
  }
}

// 聖地巡礼の写真：選べる・お気に入り・アルバムに入れる（写さない）・消すときは聖地の写真を消さない
async function runSeichiIntegrationTests() {
  console.log("--- v441 聖地巡礼の写真（写さずに飾る・再生・アルバム） ----");
  const restore = stashKeys();
  const blob = await imageBlob(48, 36, "#22aa66");
  const photos = [
    { photoId: "sp-v441-1", spotId: "mt-moiwa", date: "2026-08-03", blob, thumb: blob, createdAt: 3 },
    { photoId: "sp-v441-2", spotId: "mt-moiwa", date: "2026-08-04", blob: await imageBlob(48, 36, "#aa2266"), thumb: blob, createdAt: 4 },
  ];
  const fakeSeichi = async () => ({ getSharedSeichiPhotoStore: async () => ({ list: async () => photos }) });
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  localStorage.setItem(SEICHI_PRESENCE_KEY, "1");
  const { elements, q, qa } = makeScreen(store, { loadSeichiPhotoStore: fakeSeichi });
  try {
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-album-tools"), 4000);
    showAll(q);
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 2);
    q("#ps-album-select-toggle").click();
    q('[data-work-id="seichi-photo:sp-v441-1"]').click();
    assertEqual([q("#ps-select-count")?.textContent, q('[data-work-id="seichi-photo:sp-v441-1"]').getAttribute("aria-disabled")], ["1件を選んでいます", null], "聖地の写真も選べる（再生・お気に入り・アルバムに入れるため）");
    q("#ps-select-fav").click();
    await waitFor(() => readSeichiRefs()["sp-v441-1"]?.fav === true, 3000);
    assertEqual([readSeichiRefs()["sp-v441-1"], (await store.listWorks()).length, (await store.listPhotos()).length], [{ fav: true }, 0, 0], "聖地の写真のお気に入り：印だけ（思い出アルバムへは写さない）");
    const listed = await listSeichiAlbumWorks(store, { loadStore: fakeSeichi });
    assertEqual(listed.find((work) => work.workId === "seichi-photo:sp-v441-1")?.favorite, true, "印は聖地の写真の一覧にも出る（お気に入りで絞れる）");
  } finally {
    closeScreen(elements);
    restore();
  }
}

// 前の版（v439・v440）の形のデータを読める
async function runOldDataTests() {
  console.log("--- v441 前の版のデータ ----");
  const restore = stashKeys();
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q, qa } = makeScreen(store);
  try {
    const live = DEFAULT_ALBUMS.find((album) => album.albumId === "live") ?? DEFAULT_ALBUMS[0];
    const a = await addPlain(store, { albumId: live.albumId, favorite: true, takenAt: "2026-05-01T10:00" });
    await addPlain(store, { takenAt: "2026-05-02T10:00" });
    // v439・v440 の「お気に入り」（作品の favorite）は、アルバムの一覧の「お気に入り」で絞れる
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-album-tools"), 4000);
    showAll(q);
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 2, 4000);
    q('#ps-album-kinds [data-kind="albums"]').click();
    await waitFor(() => q('#ps-album-cards .ps-album-card[data-album="fav"]'), 4000);
    q('#ps-album-cards .ps-album-card[data-album="fav"]').click();
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 1, 4000);
    assertEqual(qa("#ps-album-grid .ps-work-tile").map((tile) => tile.dataset.workId), [a.workId], "前の版のお気に入り：「お気に入り」のアルバムに出る");
    goBackInPhotoStudio({ force: true });
    // 表紙の無いアルバム（前の版のデータ）：いちばん新しい写真を表紙にする
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length > 0, 4000);
    q('#ps-album-kinds [data-kind="albums"]').click();
    await waitFor(() => q(`#ps-album-cards .ps-album-card[data-album="${live.albumId}"]`), 4000);
    assertEqual(Boolean(q(`#ps-album-cards .ps-album-card[data-album="${live.albumId}"] img`)), true, "表紙を決めていないアルバムも、中の写真を表紙に出す");
  } finally {
    closeScreen(elements);
    restore();
  }
}

export async function runPhotoStudioV441Tests() {
  await runPartsTests();
  await runHomeAndAlbumScreenTests();
  await runSeichiIntegrationTests();
  await runOldDataTests();
}
