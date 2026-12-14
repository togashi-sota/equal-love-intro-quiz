// 【2026-12-06新設・v440】イコラブ専用の写真・動画アルバムのテスト。
// 移行（古い作品の記録・1つの作品を複数のアルバムに＝複製しない）・まとめて追加（大量・分割・途中で閉じた・重複・動画の重複・大きい動画・画質・空きの見積もり）・
// 一覧の切り替え（すべて・写真・動画・お気に入り・アルバム別・日ごと・3列／2列・見えている所だけ並べる）・アルバムの管理（作る・名前・並び・まとめて入れる・外す・移す・消す）・
// 全画面（拡大・日付の区別）・ホームの帯・ライブ／聖地からのアルバム・memoryPlayer の約束・バックアップの往復（ZIP）を確かめる。
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先（本物の作品には触れない）。localStorage の記録は外して始めて最後に戻す。
import {
  createPhotoStudioStore,
  createMemoryStudioBackend,
  sanitizeWorkMeta,
  sanitizePhotoRecordMeta,
  workInAlbum,
  changeWorkAlbums,
  DEFAULT_ALBUMS,
} from "../js/photoStudioStore.js";
import {
  importFilesToAlbum,
  importResultText,
  readUnfinishedImport,
  clearUnfinishedImport,
  estimateImport,
  videoFingerprint,
  loadImportQuality,
  saveImportQuality,
  PHOTO_QUALITY,
  IMPORT_MAX_FILES,
  IMPORT_SESSION_KEY,
  IMPORT_QUALITY_KEY,
} from "../js/photoStudioImport.js";
import { groupWorks, workDaySource, matchesKind, closeWorkViewer, openWorkViewer, playerItemsFromWorks, probeMemoryPlayer, resetMemoryPlayerProbeForTest, ALBUM_PAGE, ALBUM_COLS_KEY } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups } from "../js/photoStudioZipBackup.js";
import { processPhotoFile } from "../js/seichiPhotoImage.js";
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
const KEYS = [IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY, ALBUM_COLS_KEY, "equalLovePhotoStudio.firstTipSeen.v1"];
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
const memoryStorage = () => {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
};
let seq = 0;
const plainFields = (fields = {}) => fields;
async function addPlain(store, fields = {}, color = "#ff6699") {
  seq += 1;
  const blob = await imageBlob(40, 30, color);
  return (await store.addPlainPhoto(plainFields(fields), { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-v440-${String(seq).padStart(6, "0")}` })).work;
}

// ---- 移行：古い作品の記録・複数のアルバム（複製しない） ----
async function runMigrationTests() {
  console.log("--- v440 移行：古い記録を読む・複数のアルバム ---");
  // v439 までの作品（alsoAlbumIds が無い）をそのまま入れた保存先
  const backend = createMemoryStudioBackend();
  const thumb = await imageBlob(20, 20);
  const photo = await imageBlob(40, 30);
  await backend.write([
    { store: "photos", put: { photoId: "ph-old1", hash: "s-old00001", blob: photo, thumb, width: 40, height: 30, thumbWidth: 20, thumbHeight: 15, size: photo.size, source: "device", createdAt: 10, type: "image/jpeg" } },
    { store: "works", put: { workId: "w-old1", kind: "plain", photoIds: ["ph-old1"], settings: {}, title: "古い写真", albumId: "live", favorite: true, memo: "メモ", takenAt: "2024-09-07T18:00", createdAt: 10, updatedAt: 10, thumb } },
    { store: "albums", put: { albumId: "a-old", name: "古いアルバム", order: 5000, createdAt: 5 } },
  ]);
  const store = createPhotoStudioStore(backend);
  const old = (await store.listWorks())[0];
  const meta = sanitizeWorkMeta(old);
  assertEqual([meta.albumId, meta.alsoAlbumIds, meta.title, meta.favorite, meta.takenAt], ["live", [], "古い写真", true, "2024-09-07T18:00"], "移行：古い作品は alsoAlbumIds が無い＝空として読む（ほかは今までどおり）");
  assertEqual(sanitizePhotoRecordMeta({ photoId: "ph-old1", hash: "s-old00001", width: 40 }).originalWidth, 0, "移行：古い写真の記録は元の大きさ 0（分からない）");
  // 複数のアルバムへ（複製しない）
  const photosBefore = (await store.listPhotos()).length;
  await store.updateWorks(["w-old1"], { addAlbum: "a-old" });
  let work = await store.getWork("w-old1");
  assertEqual([work.albumId, work.alsoAlbumIds, workInAlbum(work, "live"), workInAlbum(work, "a-old"), (await store.listPhotos()).length, (await store.listWorks()).length], ["live", ["a-old"], true, true, photosBefore, 1], "複数のアルバム：入れても写真・作品は増えない（記録に書くだけ）");
  await store.updateWorks(["w-old1"], { addAlbum: "live" });
  assertEqual((await store.getWork("w-old1")).alsoAlbumIds, ["a-old"], "複数のアルバム：主なアルバムと同じものは足さない");
  assertEqual([await store.countWorksInAlbum("a-old"), await store.countWorksInAlbum("live")], [1, 1], "複数のアルバム：どちらのアルバムでも数える");
  // 主なアルバムから外す → ほかのアルバムが主に
  await store.updateWorks(["w-old1"], { removeAlbum: "live" });
  work = await store.getWork("w-old1");
  assertEqual([work.albumId, work.alsoAlbumIds], ["a-old", []], "外す：主なアルバムから外すと、ほかのアルバムが主になる");
  await store.updateWorks(["w-old1"], { removeAlbum: "a-old" });
  assertEqual((await store.getWork("w-old1")).albumId, "other", "外す：どこにも無くなったら「その他」（消さない）");
  // 移す（見ているアルバムから）
  await store.updateWorks(["w-old1"], { addAlbum: "goods" });
  await store.updateWorks(["w-old1"], { moveAlbum: { from: "goods", to: "seichi" } });
  work = await store.getWork("w-old1");
  assertEqual([workInAlbum(work, "goods"), workInAlbum(work, "seichi"), workInAlbum(work, "other")], [false, true, true], "移す：見ているアルバムから外して、移す先に入れる（ほかのアルバムはそのまま）");
  // 主なアルバムを変える（今までの「へ移す」）
  await store.updateWorks(["w-old1"], { albumId: "event" });
  work = await store.getWork("w-old1");
  assertEqual([work.albumId, work.alsoAlbumIds.includes("event")], ["event", false], "移す（すべてから）：主なアルバムを変える");
  assertEqual(changeWorkAlbums({ albumId: "live", alsoAlbumIds: ["goods"] }, { move: { from: "goods", to: "seichi" } }), { albumId: "live", alsoAlbumIds: ["seichi"] }, "changeWorkAlbums：ほかのアルバムからの移動");
  // アルバムを消す：ほかのアルバムにも入っている作品はそのまま、どこにも無い作品は「その他」へ
  const custom = await store.addAlbum("ツアーファイナル");
  assertEqual((await store.addAlbum("ツアーファイナル")).albumId, custom.albumId, "アルバム：同じ名前は増やさない（ライブ履歴から何度開いても1つ）");
  const a = await addPlain(store, { albumId: custom.albumId });
  const b = await addPlain(store, { albumId: "live" });
  await store.updateWorks([b.workId], { addAlbum: custom.albumId });
  const moved = await store.deleteAlbum(custom.albumId);
  assertEqual([moved, (await store.getWork(a.workId)).albumId, (await store.getWork(b.workId)).albumId, (await store.getWork(b.workId)).alsoAlbumIds, (await store.listWorks()).length], [1, "other", "live", [], 3], "アルバムを消す：作品は消さない（ほかのアルバムに残る・無ければ「その他」）");
  // 並べ替え（初めからあるアルバムも）
  const mine = await store.addAlbum("推しの誕生日");
  await store.reorderAlbums([mine.albumId, "seichi"]);
  const ordered = (await store.listAlbums()).map((album) => album.albumId);
  assertEqual([ordered[0], ordered[1], ordered.length], [mine.albumId, "seichi", DEFAULT_ALBUMS.length + 2], "並べ替え：選んだ順が先頭・ほかは今までの順");
  await store.renameAlbum("live", "ライブ参戦");
  assertEqual((await store.listAlbums()).find((album) => album.albumId === "live")?.name, "ライブ参戦", "並べ替えたあとも名前を変えられる");
  // 古い版のアプリのように alsoAlbumIds を知らないまま書き直しても、主なアルバム・写真は残る
  const raw = await backend.get("works", b.workId);
  const { alsoAlbumIds, ...legacy } = raw;
  await backend.write([{ store: "works", put: legacy }]);
  assertEqual([(await store.getWork(b.workId)).albumId, (await store.listPhotos()).length >= 3], ["live", true], "古い版で直された記録も読める（データは消えない）");
  // 保存の量
  const usage = await store.usageSummary();
  assertEqual([usage.photos, usage.videos, usage.photoBytes > 0], [3, 0, true], "保存の量：件数・大きさ（中身は読まない）");
}

// ---- まとめて追加：大量・分割・途中で閉じた・重複・動画・画質・見積もり ----
async function runImportTests() {
  console.log("--- v440 まとめて追加 ---");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const blob = await imageBlob(40, 30);
  const images = { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, originalWidth: 4032, originalHeight: 3024 };
  const storage = memoryStorage();
  const files = Array.from({ length: 60 }, (_, i) => new File([new Uint8Array([i, 1, 2])], `IMG_${i}.jpg`, { type: "image/jpeg" }));
  const sessions = [];
  let processing = 0;
  let maxProcessing = 0;
  let options = null;
  const result = await importFilesToAlbum(files, store, {}, {
    storage,
    quality: "high",
    yieldEvery: 10,
    readDate: async (file) => ({ date: "2026-12-06", takenAt: `2026-12-06T1${Number(file.name.match(/\d+/)[0]) % 10}:00` }),
    hash: async (file) => `s-${file.name.replace(/\D/g, "").padStart(8, "0")}`,
    processPhoto: async (file, opts) => {
      options = opts;
      processing += 1;
      maxProcessing = Math.max(maxProcessing, processing);
      await wait(1);
      processing -= 1;
      if (storage.map.has(IMPORT_SESSION_KEY)) sessions.push(JSON.parse(storage.map.get(IMPORT_SESSION_KEY)).done);
      return images;
    },
  });
  assertEqual([result.saved.length, maxProcessing, options.maxEdge, options.quality, options.thumbEdge], [60, 1, PHOTO_QUALITY.high.maxEdge, PHOTO_QUALITY.high.quality, 480], "60枚：1枚ずつ（同時に描き直すのは1枚）・画質優先の大きさで");
  assertEqual([sessions.includes(0), sessions.includes(30), storage.map.has(IMPORT_SESSION_KEY)], [true, true, false], "60枚：10件ごとに何件目まで進んだかを覚え、終わったら消す");
  const photo = (await store.listPhotos())[0];
  assertEqual([photo.originalWidth, photo.quality], [4032, "high"], "元の写真の大きさと画質を写真の記録に残す");
  // 途中で閉じた（記録が残ったまま）→ 次に開いたときに知らせる・もう一度で重複しない
  storage.setItem(IMPORT_SESSION_KEY, JSON.stringify({ startedAt: Date.now(), total: 60, done: 23, saved: 22 }));
  assertEqual(readUnfinishedImport(storage), { total: 60, done: 23, saved: 22, startedAt: JSON.parse(storage.getItem(IMPORT_SESSION_KEY)).startedAt }, "途中で閉じた：何件目まで進んだかを読める");
  assertEqual(readUnfinishedImport(storage, Date.now() + 8 * 86400000), null, "途中で閉じた：7日より古い記録は出さない");
  clearUnfinishedImport(storage);
  const again = await importFilesToAlbum(files, store, {}, { storage, readDate: async () => null, hash: async (file) => `s-${file.name.replace(/\D/g, "").padStart(8, "0")}`, processPhoto: async () => images });
  assertEqual([again.saved.length, again.skipped.length, (await store.listWorks()).length], [0, 60, 60], "もう一度同じ60枚を選んでも増えない（まだ入っていない分だけ）");
  // 上限を超えた分
  const many = Array.from({ length: IMPORT_MAX_FILES + 3 }, (_, i) => new File([new Uint8Array([i % 250, 9])], `m${i}.jpg`, { type: "image/jpeg" }));
  const big = await importFilesToAlbum(many, createPhotoStudioStore(createMemoryStudioBackend()), {}, { storage, readDate: async () => null, hash: async (file) => `s-m${file.name.replace(/\D/g, "").padStart(7, "0")}`, processPhoto: async () => images });
  assertEqual([big.total, big.over, importResultText(big).includes("二重には入りません")], [IMPORT_MAX_FILES, 3, true], `一度に ${IMPORT_MAX_FILES}件まで（残りはもう一度選ぶ・重複しない）`);
  // 動画：同じ動画を二重に足さない・大きすぎる動画は飛ばして続ける・本当の容量不足で止める
  const vstore = createPhotoStudioStore(createMemoryStudioBackend());
  const videoFile = new File([new Uint8Array(3000).fill(7)], "MOV_1.mov", { type: "video/quicktime" });
  const otherVideo = new File([new Uint8Array(3000).fill(8)], "MOV_2.mov", { type: "video/quicktime" });
  const saveVideo = async (file, st, base, { fingerprint }) => (await st.addVideoWork({ ...base, kind: "video", plain: true }, { blob: file, type: file.type, width: 10, height: 10, duration: 3, fingerprint }, { thumb: blob, thumbWidth: 40, thumbHeight: 30 })).work;
  const mixed = [videoFile, new File([new Uint8Array([5, 5])], "p.jpg", { type: "image/jpeg" }), videoFile];
  const first = await importFilesToAlbum(mixed, vstore, {}, { storage, saveVideo, readDate: async () => null, hash: async () => "s-p0000001", processPhoto: async () => images });
  assertEqual([first.saved.length, first.skipped.length, (await vstore.listVideos()).length], [2, 1, 1], "写真と動画の混在：同じ動画は二重に足さない（目印で見分ける）");
  const fp1 = await videoFingerprint(videoFile);
  assertEqual([fp1 === (await videoFingerprint(videoFile)), fp1 === (await videoFingerprint(otherVideo)), fp1.startsWith("v-")], [true, false, true], "動画の目印：同じ中身は同じ・違う中身は違う");
  const tooLarge = async () => {
    throw Object.assign(new Error("big"), { name: "PhotoStudioStoreError", code: "video-too-large" });
  };
  const skipped = await importFilesToAlbum([otherVideo, new File([new Uint8Array([6, 6])], "q.jpg", { type: "image/jpeg" })], vstore, {}, { storage, saveVideo: tooLarge, readDate: async () => null, hash: async () => "s-q0000001", processPhoto: async () => images });
  assertEqual([skipped.saved.length, skipped.failed.length, skipped.stopped, skipped.failed[0].reason.includes("大きすぎる")], [1, 1, false, true], "大きすぎる動画はその1本だけ飛ばし、ほかは続けて保存");
  // 見積もり
  const nav = (quota, usage) => ({ storage: { estimate: async () => ({ quota, usage }) } });
  const photos10 = Array.from({ length: 10 }, (_, i) => new File([new Uint8Array(10)], `e${i}.jpg`, { type: "image/jpeg" }));
  Object.defineProperty(photos10[0], "size", { value: 4 * 1048576 });
  const videoBig = new File([new Uint8Array(10)], "big.mp4", { type: "video/mp4" });
  Object.defineProperty(videoBig, "size", { value: 300 * 1048576 });
  assertEqual((await estimateImport(photos10, { nav: nav(1000 * 1048576, 100 * 1048576) })).verdict, "ok", "見積もり：空きが十分なら ok");
  assertEqual((await estimateImport([...photos10, videoBig], { nav: nav(400 * 1048576, 100 * 1048576) })).verdict, "tight", "見積もり：動画の大きさで足りなければ tight");
  assertEqual((await estimateImport(photos10, { nav: {} })).verdict, "unknown", "見積もり：取れないときは unknown（止めない）");
  // 画質の記録
  saveImportQuality("saver", storage);
  assertEqual(loadImportQuality(storage), "saver", "画質：変えたときだけ覚える");
  saveImportQuality("normal", storage);
  assertEqual([loadImportQuality(storage), storage.map.has(IMPORT_QUALITY_KEY)], ["normal", false], "画質：ふつうに戻すと記録を消す");
  // 本物の描き直し：画質ごとの大きさ・撮影データなし
  const source = new File([await imageBlob(3000, 2000, "#aa3366")], "big.jpg", { type: "image/jpeg" });
  const normal = await processPhotoFile(source, { maxEdge: PHOTO_QUALITY.normal.maxEdge, quality: PHOTO_QUALITY.normal.quality, thumbEdge: 480 });
  const saver = await processPhotoFile(source, { maxEdge: PHOTO_QUALITY.saver.maxEdge, quality: PHOTO_QUALITY.saver.quality });
  assertEqual([normal.width, normal.originalWidth, Math.max(normal.thumbWidth, normal.thumbHeight), saver.width], [2048, 3000, 480, 1440], "画質：ふつう 2048・容量節約 1440・一覧の縮小 480・元の大きさを返す");
}

// ---- 一覧・アルバムの管理・全画面・ホーム・ライブから（画面） ----
async function runScreenTests() {
  console.log("--- v440 アルバムの画面 ---");
  const restore = stashKeys();
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const screens = [];
  let listener = null;
  const ctx = { elements, store, navigate: (name) => { screens.push(name); listener?.(name); }, onScreenChange: (fn) => (listener = fn) };
  initPhotoStudioScreen(ctx);
  const q = (selector) => elements.content.querySelector(selector);
  const qa = (selector) => [...elements.content.querySelectorAll(selector)];
  const tiles = () => qa("#ps-album-grid .ps-work-tile");
  // 【v441】アルバムは［アルバム］→ カードで開く。「すべて」へは［すべてを見る］（または種類の「すべて」）
  const openCard = (id) => {
    q('#ps-album-kinds [data-kind="albums"]').click();
    q(`#ps-album-cards [data-album="${id}"]`).click();
  };
  const toAll = () => {
    // 【v442 V-01】アルバムの中は［‹ 戻り先］で出る（「すべてを見る」は無くした）→ アルバムの一覧なら［すべて］
    const back = q("#ps-album-back");
    if (back && !back.closest("[hidden]")) back.click();
    if (q('#ps-album-kinds [data-kind="albums"]')?.getAttribute("aria-checked") === "true") q('#ps-album-kinds [data-kind="all"]').click();
  };
  try {
    // ホーム：アルバムの帯が見本より上・まとめて追加
    openPhotoStudioScreen("top", {}, { from: "start" });
    // 【v441】アルバム（まとめて追加つき）がいちばん上。大きな見本はホームに出さず「飾る」の画面へ。飾る・撮るの入口はそのまま
    const homeAlbum = q("#ps-hub-keep");
    assertEqual([Boolean(homeAlbum), Boolean(q("#ps-showcase")), q("#ps-home-add-files")?.multiple, Boolean(q("#ps-hub-decorate")), Boolean(q("#ps-take-photo")), qa("#ps-home-album-open").length], [true, false, true, true, true, 1], "ホーム：アルバム（まとめて追加つき）がいちばん上・大きな見本はホームに出さない（飾る・撮るの入口はある。アルバムの入口は1つ）");
    // ホームの［まとめて追加］→ 選ぶだけで追加 → すぐ「今回追加」の一覧
    const addHome = q("#ps-home-add-files");
    const transfer = new DataTransfer();
    for (let i = 0; i < 3; i += 1) transfer.items.add(new File([await imageBlob(60 + i, 40, ["#ff0000", "#00ff00", "#0000ff"][i])], `h${i}.jpg`, { type: "image/jpeg" }));
    addHome.files = transfer.files;
    addHome.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-album-message .is-ok"), 15000);
    assertEqual([getPhotoStudioUiStateForTest().stack, (await store.listWorks()).length, q("#ps-album-grid")?.dataset.filter, tiles().length, Boolean(q("#ps-import-go"))], [["top", "album"], 3, "just-added", 3, false], "まとめて追加：選ぶ → そのまま追加（押すボタン・入力なし）→ すぐ「今回追加」の一覧");
    assertEqual(Boolean(q("#ps-import-info")), true, "まとめて追加：あとから公演名・タグを入れられる（任意）");
    goBackInPhotoStudio();
    // 種類・アルバム・お気に入り・列
    const fav = await addPlain(store, { favorite: true, albumId: "goods", takenAt: "2025-09-07T18:00" });
    const plainSaved = await addPlain(store, { albumId: "live" }); // 撮影日なし（保存した日）
    const thumb = await imageBlob(40, 30, "#222222");
    const video = (await store.addVideoWork({ kind: "video", plain: true, albumId: "live", takenAt: "2025-09-07T19:00" }, { blob: new Blob([new Uint8Array(100)], { type: "video/mp4" }), type: "video/mp4", width: 10, height: 10, duration: 75 }, { thumb, thumbWidth: 40, thumbHeight: 30 })).work;
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => tiles().length === 6);
    assertEqual(q('#ps-album-kinds [data-kind="all"]')?.getAttribute("aria-checked"), "true", "一覧：はじめは「すべて」");
    q('#ps-album-kinds [data-kind="video"]').click();
    assertEqual([tiles().length, tiles()[0]?.dataset.workId, tiles()[0]?.querySelector(".ps-video-badge")?.textContent, Boolean(tiles()[0]?.querySelector(".ps-video-badge svg"))], [1, video.workId, "1:15", true], "一覧：動画だけ（再生の印と長さ）");
    q('#ps-album-kinds [data-kind="photo"]').click();
    assertEqual(tiles().length, 5, "一覧：写真だけ");
    q('#ps-album-kinds [data-kind="all"]').click();
    openCard("fav");
    assertEqual(tiles().map((tile) => tile.dataset.workId), [fav.workId], "一覧：お気に入りだけ（v441：アルバムの一覧の「お気に入り」）");
    toAll();
    openCard("live");
    assertEqual(tiles().length, 2, "一覧：アルバム別");
    toAll();
    assertEqual([tiles().some((tile) => tile.querySelector(".ps-work-caption")), elements.content.querySelectorAll("#ps-album-grid video").length], [false, 0], "一覧：カードに長い文字を付けない・一覧では動画を読まない");
    // 日ごと：撮影日と保存日を分ける
    // 【v440 uxfix R-11】日ごと：年の見出しの中に日のまとまり（data-group は日のまとまりに付く。保存した日の年は分ける）
    const sections = qa("#ps-album-grid [data-group]");
    assertEqual([sections.some((section) => section.dataset.group.startsWith("ys:") && section.textContent.includes("追加した日") /* 【v451 photo】言葉を「追加した日」にそろえた */), sections.some((section) => section.dataset.group === "d:2025-09-07")], [true, true], "一覧：日ごと（撮影日と保存した日を分ける）");
    assertEqual([workDaySource({ takenAt: "2025-01-01T10:00" }), workDaySource({ date: "2025-01-02" }), workDaySource({ createdAt: 1 })], ["taken", "user", "saved"], "日付の出どころ");
    assertEqual([matchesKind({ kind: "video" }, "photo"), matchesKind({ kind: "frame" }, "photo"), matchesKind({ favorite: true }, "fav")], [false, true, true], "種類の見分け");
    // 3列 → 2列（覚える）
    assertEqual(q("#ps-album-grid").dataset.cols, "3", "一覧：3列が基本");
    q("#ps-album-cols").click();
    assertEqual([q("#ps-album-grid").dataset.cols, localStorage.getItem(ALBUM_COLS_KEY)], ["2", "2"], "一覧：2列にも切り替え（覚える）");
    q("#ps-album-cols").click();
    // 選ぶ → アルバムにも入れる（複製しない）→ 外す
    const custom = await store.addAlbum("国立競技場");
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => tiles().length === 6);
    q("#ps-album-select-toggle").click();
    tiles().slice(0, 2).forEach((tile) => tile.click());
    const chosen = tiles().slice(0, 2).map((tile) => tile.dataset.workId);
    const photosBefore = (await store.listPhotos()).length;
    q("#ps-select-add-album").click();
    q(`#ps-sheet-albums [data-album="${custom.albumId}"]`).click();
    await waitFor(() => q("#ps-album-message .is-ok"));
    const afterAdd = await Promise.all(chosen.map((id) => store.getWork(id)));
    assertEqual([afterAdd.every((work) => workInAlbum(work, custom.albumId)), (await store.listPhotos()).length, (await store.listWorks()).length], [true, photosBefore, 6], "まとめて分類：アルバムにも入れる（写真・作品は複製しない）");
    toAll();
    openCard(custom.albumId);
    assertEqual(tiles().length, 2, "まとめて分類：入れたアルバムに出る");
    q("#ps-album-select-toggle").click();
    tiles()[0].click();
    q("#ps-select-more-open").click();
    q("#ps-select-remove").click();
    await waitFor(() => q("#ps-album-message .is-ok")?.textContent.includes("外しました"));
    assertEqual([tiles().length, (await store.listWorks()).length], [1, 6], "外す：アルバムから外すだけ（消さない）");
    // まとめて情報（あとから・任意）
    toAll();
    q("#ps-album-select-toggle").click();
    q("#ps-select-all").click();
    q("#ps-select-more-open").click();
    q("#ps-select-info").click();
    q("#ps-batch-event").value = "ツアーファイナル";
    q("#ps-batch-tags").value = "国立";
    q("#ps-batch-apply").click();
    await waitFor(() => q("#ps-album-message .is-ok")?.textContent.includes("情報を入れました"));
    assertEqual((await store.listWorks()).every((work) => work.eventName === "ツアーファイナル" && work.tags.includes("国立")), true, "まとめて情報：公演名・タグを全部に（任意）");
    // アルバムの管理：作る・並べ替え
    // 【v441】［アルバム］→［新しいアルバム］：欄はカードのすぐ下に開く。作ったら、すぐ入れる写真を選ぶ状態に
    q('#ps-album-kinds [data-kind="albums"]').click();
    q("#ps-album-new-open").click();
    await waitFor(() => q("#ps-album-manager"));
    assertEqual([q("#ps-album-new-open").nextElementSibling?.id, q("#ps-album-manage").nextElementSibling?.id], ["ps-album-manage", "ps-album-cards"], "管理：作る欄は［＋ 新しいアルバム］のすぐ下（アルバムの一覧の上）に開く（画面の外に開かない）");
    q("#ps-album-new-name").value = "推しの誕生日";
    q("#ps-album-new-add").click();
    await waitFor(() => q("#ps-select-fill"));
    assertEqual([q("#ps-select-count")?.textContent, q("#ps-select-fill")?.disabled, q("#ps-album-grid")?.dataset.filter, tiles().length > 0], ["「推しの誕生日」に入れたい写真・動画を押してください", true, "all", true], "管理：作ったら「すべて」の一覧で、入れる写真を選ぶ状態から");
    tiles()[0].click();
    q("#ps-select-fill").click();
    await waitFor(() => q("#ps-album-message .is-ok")?.textContent.includes("推しの誕生日"));
    const birthday = (await store.listAlbums()).find((album) => album.name === "推しの誕生日");
    assertEqual([(await store.listWorks()).filter((work) => workInAlbum(work, birthday?.albumId)).length, q("#ps-album-grid")?.dataset.filter], [1, birthday?.albumId], "管理：選んで［「推しの誕生日」に入れる］→ そのアルバムを開く");
    toAll();
    q('#ps-album-kinds [data-kind="albums"]').click();
    q("#ps-album-new-open").click();
    await waitFor(() => q("#ps-album-manage-list"));
    const rows = () => qa("#ps-album-manage-list .ps-album-row").map((row) => row.dataset.albumId);
    const lastId = rows().at(-1);
    qa("#ps-album-manage-list .ps-album-row").at(-1).querySelector('[data-move="up"]').click();
    await waitFor(() => rows().at(-2) === lastId);
    assertEqual([rows().at(-2), (await store.listAlbums()).map((album) => album.albumId).at(-2)], [lastId, lastId], "管理：並べ替え（↑）");
    // 全画面：日付の区別・拡大・飾る
    toAll();
    await waitFor(() => tiles().length > 0);
    const plainTile = tiles().find((tile) => tile.dataset.workId === plainSaved.workId);
    plainTile.click();
    await waitFor(() => document.getElementById("ps-viewer"));
    assertEqual([document.getElementById("ps-viewer-dates").textContent.includes("追加した日") /* 【v451 photo】「保存日」→「追加した日」 */, document.getElementById("ps-viewer-dates").textContent.includes("撮影日"), document.getElementById("ps-viewer-decorate").hidden], [true, false, false], "全画面：撮影日が無い写真は保存日だけ・そのまま保存した写真は［この写真を飾る］");
    closeWorkViewer();
    const viewer = openWorkViewer([fav, plainSaved], 0, { store, push: () => {}, renderWorkImage: async () => null });
    await waitFor(() => document.getElementById("ps-viewer-dates"));
    assertEqual(document.getElementById("ps-viewer-dates").textContent.includes("撮影日 2025年9月7日"), true, "全画面：撮影日を出す");
    viewer.zoomTo(2.5);
    assertEqual([viewer.getZoom(), document.getElementById("ps-viewer-media").classList.contains("is-zoomed")], [2.5, true], "全画面：拡大できる");
    viewer.go(1);
    assertEqual(viewer.getZoom(), 1, "全画面：次へ進むと拡大を戻す");
    closeWorkViewer();
    // ライブ履歴から：その公演のアルバム（［戻る］で呼んだ画面へ）
    const liveWork = await addPlain(store, { eventName: "テスト公演 2026", liveId: "live-test", albumId: "live" });
    openPhotoStudioScreen("album", { live: { liveId: "live-test", title: "テスト公演 2026", date: "2026-01-01", venue: "テスト会場" } }, { from: "liveHistory" });
    await waitFor(() => tiles().length === 1);
    assertEqual([getPhotoStudioUiStateForTest().stack, tiles()[0].dataset.workId, q("#ps-album-grid")?.dataset.filter, Boolean(q("#ps-album-focus"))], [["album"], liveWork.workId, "focus", true], "ライブ履歴から：その公演の写真だけ・公演名を入れて追加できると案内");
    const liveAdd = q("#ps-album-add-files");
    const liveTransfer = new DataTransfer();
    liveTransfer.items.add(new File([await imageBlob(50, 40, "#123456")], "live.jpg", { type: "image/jpeg" }));
    liveAdd.files = liveTransfer.files;
    liveAdd.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-album-message .is-ok"), 15000);
    const added = (await store.listWorks()).find((work) => work.workId !== liveWork.workId && work.liveId === "live-test");
    assertEqual([added?.eventName, added?.placeName, added?.albumId], ["テスト公演 2026", "テスト会場", "live"], "ライブ履歴から：追加すると公演名・会場が入る");
    // 【v442 V-01】追加の直後は「今回追加」：［戻る］で「この公演」へ → もう一度［戻る］で呼んだ画面へ
    assertEqual(q("#ps-album-back")?.textContent, "‹ この公演", "ライブ履歴から：追加の直後の［‹ この公演］");
    goBackInPhotoStudio();
    assertEqual(q("#ps-album-grid")?.dataset.filter, "focus", "ライブ履歴から：今回追加 →［戻る］→ この公演の写真");
    goBackInPhotoStudio();
    assertEqual(screens.at(-1), "liveHistory", "ライブ履歴から：［戻る］で呼んだ画面へ");
  } finally {
    closeWorkViewer();
    document.getElementById("ps-select-delete-confirm")?.remove();
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
    restore();
  }
}

// ---- 大量（1,000件）：並べるのは見える所の近くだけ・縮小画像は読みすぎない ----
async function runLargeListTests() {
  console.log("--- v440 大量の一覧 ---");
  const restore = stashKeys();
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:0;top:0;width:390px;height:600px;overflow:auto;opacity:0;pointer-events:none";
  document.body.append(elements.screen);
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  const thumb = await imageBlob(48, 48, "#cc6699");
  const ops = [];
  for (let i = 0; i < 1000; i += 1) {
    const day = new Date(Date.UTC(2026, 0, 1) + Math.floor(i / 7) * 86400000).toISOString().slice(0, 10);
    ops.push({ store: "photos", put: { photoId: `ph-big${i}`, hash: `s-big${String(i).padStart(6, "0")}`, blob: thumb, thumb, width: 48, height: 48, size: thumb.size, source: "device", createdAt: 1000 + i, type: "image/jpeg" } });
    ops.push({ store: "works", put: { ...sanitizeWorkMeta({ workId: `w-big${i}`, kind: "plain", photoIds: [`ph-big${i}`], takenAt: day, createdAt: 1000 + i, updatedAt: 1000 + i }), thumb } });
  }
  await backend.write(ops);
  const created = [];
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = (blob) => {
    const url = realCreate.call(URL, blob);
    created.push(url);
    return url;
  };
  const ctx = { elements, store, navigate: () => {}, onScreenChange: () => {} };
  initPhotoStudioScreen(ctx);
  try {
    const start = performance.now();
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => elements.content.querySelectorAll("#ps-album-grid .ps-work-tile").length > 0, 15000);
    const ms = performance.now() - start;
    await wait(200);
    const shown = elements.content.querySelectorAll("#ps-album-grid .ps-work-tile").length;
    assertEqual([shown <= ALBUM_PAGE + 7, shown > 0, created.length < 400], [true, true, true], `1,000件：はじめに並べるのは ${ALBUM_PAGE}件ほど（${shown}件）・縮小画像を全部は読まない（${created.length}件）`);
    console.log(`1,000件のアルバムを開くまで ${Math.round(ms)}ms・並べた ${shown}件・読んだ縮小画像 ${created.length}件`);
    assertEqual(ms < 5000, true, "1,000件：5秒以内に開く");
  } finally {
    URL.createObjectURL = realCreate;
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
    restore();
  }
}

// ---- memoryPlayer の約束（「再生」担当）：無ければボタンを出さない・あれば約束の形で呼ぶ ----
async function runPlayerContractTests() {
  console.log("--- v440 memoryPlayer の約束 ---");
  resetMemoryPlayerProbeForTest();
  assertEqual(await probeMemoryPlayer(async () => { throw new Error("404"); }), null, "memoryPlayer が無い：null（ボタンを出さない）");
  resetMemoryPlayerProbeForTest();
  const calls = [];
  const fake = { openMemoryPlayer: (args) => calls.push(args) };
  assertEqual(await probeMemoryPlayer(async () => fake), fake, "memoryPlayer がある：使う");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const photo = await addPlain(store, { title: "写真A", takenAt: "2025-09-07T10:00" });
  const thumb = await imageBlob(40, 30, "#111111");
  const videoBlob = new Blob([new Uint8Array(64)], { type: "video/mp4" });
  const video = (await store.addVideoWork({ kind: "video", plain: true }, { blob: videoBlob, type: "video/mp4", width: 10, height: 10, duration: 5 }, { thumb, thumbWidth: 40, thumbHeight: 30 })).work;
  const items = playerItemsFromWorks([photo, video], { store, renderWorkImage: async () => null });
  assertEqual(items.map((item) => [item.id, item.kind, typeof item.loadBlob, typeof item.loadThumb, item.date]), [[photo.workId, "photo", "function", "function", "2025-09-07"], [video.workId, "video", "function", "function", items[1].date]], "約束の形：{ id, kind, loadBlob, loadThumb, date, title }");
  assertEqual([(await items[0].loadBlob()) instanceof Blob, (await items[1].loadBlob())?.size], [true, 64], "loadBlob：呼んだときに写真・動画を読む");
  resetMemoryPlayerProbeForTest();
}

// ---- バックアップの往復（ZIP）：アルバム・お気に入り・タイトル・メモ・撮影日・作品の設定・聖地との関連 ----
async function runBackupRoundTripTests() {
  console.log("--- v440 バックアップの往復 ---");
  const source = createPhotoStudioStore(createMemoryStudioBackend());
  const custom = await source.addAlbum("東京ドーム");
  await source.renameAlbum("goods", "グッズ（自分の）");
  await source.reorderAlbums([custom.albumId, "seichi"]);
  const a = await addPlain(source, { albumId: custom.albumId, favorite: true, title: "開演前", memo: "席から", takenAt: "2025-12-24T17:30", seichiSpotId: "tokyo-dome", placeName: "東京ドーム", tags: ["ドーム"], memberIds: ["m-test"] });
  await source.updateWorks([a.workId], { addAlbum: "live" });
  const thumb = await imageBlob(40, 30, "#444444");
  const vid = (await source.addVideoWork({ kind: "video", plain: true, albumId: "live", title: "アンコール" }, { blob: new Blob([new Uint8Array(500).fill(3)], { type: "video/mp4" }), type: "video/mp4", width: 10, height: 10, duration: 12, fingerprint: "v-test-fp" }, { thumb, thumbWidth: 40, thumbHeight: 30 })).work;
  const plan = await planZipBackup(source, { partLimit: 2000 });
  const parts = [];
  for (let i = 0; i < plan.parts.length; i += 1) parts.push(new File([await buildZipPart(plan, i)], `part${i + 1}.zip`, { type: "application/zip" }));
  const target = createPhotoStudioStore(createMemoryStudioBackend());
  const inspected = await inspectZipBackups(parts, target);
  const result = await restoreZipBackups(inspected, target);
  const back = await target.getWork(a.workId);
  assertEqual([back.albumId, back.alsoAlbumIds, back.favorite, back.title, back.memo, back.takenAt, back.seichiSpotId, back.placeName, back.tags, back.memberIds], [custom.albumId, ["live"], true, "開演前", "席から", "2025-12-24T17:30", "tokyo-dome", "東京ドーム", ["ドーム"], ["m-test"]], "往復：アルバム（複数）・お気に入り・タイトル・メモ・撮影日・聖地との関連・タグ・推しメン");
  const albums = await target.listAlbums();
  assertEqual([albums[0].albumId, albums.find((album) => album.albumId === "goods")?.name, albums.some((album) => album.name === "東京ドーム")], [custom.albumId, "グッズ（自分の）", true], "往復：作ったアルバム・初めからあるアルバムの名前と並び");
  assertEqual([(await target.getVideo(vid.videoId))?.fingerprint, (await target.getVideo(vid.videoId))?.blob.size, result.failed.length, parts.length >= 2], ["v-test-fp", 500, 0, true], "往復：動画（目印も）・分けたファイルでも戻る");
  const again = await restoreZipBackups(await inspectZipBackups(parts, target), target);
  assertEqual([again.worksAdded, (await target.listWorks()).length], [0, 2], "往復：もう一度戻しても増えない");
  // 戻す先でもう名前を変えていたら上書きしない
  const mine = createPhotoStudioStore(createMemoryStudioBackend());
  await mine.renameAlbum("goods", "わたしのグッズ");
  await restoreZipBackups(await inspectZipBackups(parts, mine), mine);
  assertEqual((await mine.listAlbums()).find((album) => album.albumId === "goods")?.name, "わたしのグッズ", "往復：この端末で変えた名前は上書きしない");
}

export async function runPhotoStudioV440Tests() {
  await runMigrationTests();
  await runImportTests();
  await runPlayerContractTests();
  await runBackupRoundTripTests();
  await runScreenTests();
  await runLargeListTests();
}
