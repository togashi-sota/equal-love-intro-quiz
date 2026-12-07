// 推しフォトスタジオ v438 のテスト（2026-12-05）：⑧ 用途で決める始まりのデザイン・用途ごとの記録／保存後の動線／まとめて追加の確かめ／保存容量
import { assertEqual } from "./test-utils.js";
import {
  recommendDesigns,
  designUseOf,
  loadDesignMemory,
  rememberDesign,
  forgetDesign,
  saveLastDesign,
  albumForSettings,
  DESIGN_MEMORY_KEY,
  LAST_DESIGN_KEY,
} from "../js/photoStudioDesigns.js";
import { defaultFrameSettings } from "../js/photoFrameModel.js";
import { importFilesToAlbum, importResultText } from "../js/photoStudioImport.js";
import { createPhotoStudioStore, createMemoryStudioBackend, studioStoreErrorText } from "../js/photoStudioStore.js";
import { crc32Update, crc32OfBlob, buildStoredZip, readStoredZip, planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups } from "../js/photoStudioZipBackup.js";
import { summarizeMemories, groupWorks } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";
import { describeStorageUsage, persistenceText, formatSize, collectStorageUsage } from "../js/storageUsage.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

function runDesignTests() {
  console.log("--- v438 ⑧ 用途で決める始まりのデザイン ---");
  const first = (context) => recommendDesigns(context)[0].frameId;
  assertEqual(
    [first({}), first({ tone: { dark: true } }), first({ tone: { bright: true } }), first({ template: "seichi-card", source: "seichi" }), first({ source: "live" }), first({ source: "goods" }), first({ source: "member" }), first({ collage: true })],
    ["pink", "pink", "pink", "seichi", "live", "goods", "oshicard", "matome"],
    "始まり：ふつうの写真は汎用のピンク（明るさで変えない）・聖地巡礼・ライブ・グッズ・推しメン・まとめは用途のデザイン",
  );
  assertEqual(recommendDesigns({ tone: { dark: true } })[1].frameId, "stage", "暗い写真は2番目に汎用のステージライト（チケットにしない）");
  assertEqual([designUseOf("", "device"), designUseOf("live-card", "qa"), designUseOf("matome", "device"), designUseOf("matome", "device", { collage: true })], ["free", "live", "free", "matome"], "用途の決め方");
  // 用途ごとの記録：ふつうの写真で選んだフィルムは、ライブ・聖地巡礼に効かない
  const storage = memoryStorage();
  rememberDesign({ ...defaultFrameSettings("film"), ratio: "4:5" }, "free", storage);
  const memory = loadDesignMemory(storage);
  assertEqual([recommendDesigns({ memory })[0], first({ memory, template: "live-card" }), first({ memory, template: "seichi-card", source: "seichi" })], [{ frameId: "film", badge: "前回" }, "live", "seichi"], "記録はその用途だけ（ふつうの写真＝前回のフィルム、ライブ・聖地巡礼は用途のデザイン）");
  // ふつうの写真でライブ参戦記念を選んだ → ライブの用途に入る（ふつうの写真の始まりは変えない）
  rememberDesign(defaultFrameSettings("live"), "free", storage);
  const after = loadDesignMemory(storage);
  assertEqual([after.free.frameId, after.live.frameId], ["film", "live"], "用途のデザインはその用途の記録へ（ふつうの写真の記録は変えない）");
  forgetDesign("free", storage);
  assertEqual([loadDesignMemory(storage).free, loadDesignMemory(storage).live?.frameId, first({ memory: loadDesignMemory(storage) })], [undefined, "live", "pink"], "用途ごとに忘れる（ほかの用途は残る）");
  forgetDesign("", storage);
  assertEqual(JSON.parse(storage.getItem(DESIGN_MEMORY_KEY)), {}, "全部忘れる");
  // v437 の記録は読むだけ・消さない（用途の無い汎用の記録は使わない）
  const old = memoryStorage();
  saveLastDesign({ ...defaultFrameSettings("stage"), ratio: "1:1" }, old, "live");
  assertEqual([loadDesignMemory(old).live?.frameId, loadDesignMemory(old).live?.ratio, old.getItem(LAST_DESIGN_KEY) !== null], ["stage", "1:1", true], "v437 の記録（ライブの用途でステージライト）を移す・元の記録は消さない");
  const oldNoUse = memoryStorage();
  saveLastDesign(defaultFrameSettings("film"), oldNoUse);
  assertEqual(Object.keys(loadDesignMemory(oldNoUse)), [], "用途の無い前の記録（汎用のデザイン）は使わない");
  const broken = memoryStorage();
  broken.setItem(DESIGN_MEMORY_KEY, "{oops");
  assertEqual(loadDesignMemory(broken), {}, "壊れた記録は使わない");
  // アルバム：ふつうの写真で汎用のデザイン → その他（v437 はライブ）
  assertEqual([albumForSettings(defaultFrameSettings("pink"), { use: "free" }), albumForSettings(defaultFrameSettings("film"), { use: "live" }), albumForSettings(defaultFrameSettings("goods"), { use: "free" })], ["other", "live", "goods"], "アルバムはデザイン → 用途で決める");
}

async function runImportVerifyTests() {
  console.log("--- v438 まとめて追加：確かめてから数える ---");
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
  const images = { blob, thumb: blob, width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 };
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  // 書いたのに読めない保存先（壊れた端末のまね）：成功に数えない
  const lying = { ...store, getWork: async () => null };
  let n = 0;
  const files = [new File([new Uint8Array([9, n])], "a.jpg", { type: "image/jpeg" }), new File([new Uint8Array([8])], "b.jpg", { type: "image/jpeg" })];
  const opts = { processPhoto: async () => images, readDate: async () => null, hash: async () => `s-${(n += 1).toString().padStart(6, "0")}` };
  const bad = await importFilesToAlbum(files, lying, {}, opts);
  assertEqual([bad.saved.length, bad.failed.length, bad.failed[0].reason === studioStoreErrorText({ code: "verify" }), bad.failed[0].file === files[0]], [0, 2, true, true], "読み直して確かめられなければ失敗に数える（ファイルを持っていて、もう一度試せる）");
  assertEqual(importResultText(bad).startsWith("保存できた写真・動画はありません"), true, "0件のときに「保存しました」と言わない");
  const good = await importFilesToAlbum(files, store, {}, opts);
  assertEqual([good.saved.length, importResultText(good).startsWith("2件を思い出アルバムに保存しました")], [2, true], "保存できた数だけ言う");
}

async function runStorageTests() {
  console.log("--- v438 保存容量 ---");
  assertEqual([formatSize(512), formatSize(2048), formatSize(5 * 1024 * 1024), formatSize(3 * 1024 ** 3)], ["512B", "2KB", "5.0MB", "3.0GB"], "容量の書き方");
  const usage = await collectStorageUsage({ nav: { storage: { estimate: async () => ({ usage: 30 * 1024 ** 2, quota: 1024 ** 3 }), persisted: async () => false, persist: async () => true } }, idb: null });
  assertEqual([usage.supported, usage.free, usage.persisted, usage.persistSupported], [true, 1024 ** 3 - 30 * 1024 ** 2, false, true], "estimate・persisted を読む（データベースが無ければ内訳は数えない）");
  const lines = describeStorageUsage({ ...usage, parts: { studioPhotos: { bytes: 10 * 1024 ** 2, count: 4 }, studioVideos: { bytes: 0, count: 0 } } });
  assertEqual([lines.find((l) => l.key === "studioPhotos").text.includes("10.0MB（4枚）"), lines.find((l) => l.key === "studioVideos").text.endsWith("なし"), lines.some((l) => l.key === "other")], [true, true, true], "内訳の行（写真・動画・そのほか）");
  assertEqual([persistenceText({ persistSupported: true, persisted: true }).includes("端末の設定でサイトのデータを消したとき"), persistenceText({ persistSupported: false, persisted: null }).includes("バックアップ")], [true, true], "保護が有効でも消える場合を書く・対応していなければバックアップへ");
  const none = await collectStorageUsage({ nav: {}, idb: null });
  assertEqual([none.supported, describeStorageUsage(none)[0].text.includes("見積もれません")], [false, true], "estimate が無いブラウザ");
  // 無いデータベースを作らない
  if (globalThis.indexedDB?.databases) {
    const before = (await indexedDB.databases()).map((d) => d.name);
    const fakeIdb = { open: (name) => indexedDB.open(`${name}-v438-test-never`) };
    await collectStorageUsage({ nav: {}, idb: fakeIdb });
    const after = (await indexedDB.databases()).map((d) => d.name);
    assertEqual(after.filter((name) => !before.includes(name) && name.endsWith("-v438-test-never")), [], "無いデータベースは作らない（開いたら取り消す）");
  }
}

async function runZipBackupTests() {
  console.log("--- v438 動画も入るバックアップ（.zip） ---");
  const digits = new TextEncoder().encode("123456789");
  assertEqual([crc32Update(0, digits).toString(16), (await crc32OfBlob(new Blob([digits]))).toString(16)], ["cbf43926", "cbf43926"], "CRC-32（決まりの値）・少しずつ読んでも同じ");
  const zipBlob = await buildStoredZip([{ name: "a.txt", blob: new Blob(["あいう"]) }, { name: "dir/b.bin", blob: new Blob([new Uint8Array([1, 2, 3, 4])]) }]);
  const read = await readStoredZip(zipBlob);
  assertEqual([read.size, await read.get("a.txt").text(), (await read.get("dir/b.bin").arrayBuffer()).byteLength], [2, "あいう", 4], "ZIP を作って、目次から中身を切り出せる");
  assertEqual(await readStoredZip(new Blob(["not a zip"])), null, "ZIP でなければ読まない");
  // 写真の作品2つ＋動画の作品1つ
  const src = createPhotoStudioStore(createMemoryStudioBackend());
  const jpeg = (n) => new Blob([new Uint8Array(1000 + n).fill(n)], { type: "image/jpeg" });
  const add = (n) => src.addWork({ title: `作品${n}`, albumId: "live" }, [{ blob: jpeg(n), thumb: jpeg(n + 50), width: 10, height: 10, hash: `s-zip-${String(n).padStart(4, "0")}` }], { thumb: jpeg(n + 90), thumbWidth: 10, thumbHeight: 10 });
  await add(1);
  await add(2);
  await src.addVideoWork({ title: "動画", albumId: "live", duration: 3 }, { blob: new Blob([new Uint8Array(5000).fill(7)], { type: "video/mp4" }), type: "video/mp4", width: 320, height: 180, duration: 3, poster: jpeg(9) }, { thumb: jpeg(8), thumbWidth: 10, thumbHeight: 10 });
  const plan = await planZipBackup(src);
  assertEqual([plan.works, plan.photos, plan.videos, plan.parts.length], [3, 2, 1, 1], "中身の一覧（作品・写真・動画）");
  const small = await planZipBackup(src, { partLimit: 3000 });
  assertEqual([small.parts.length >= 2, small.parts.every((part) => part.works.length >= 1)], [true, true], "大きいときは分ける（どのファイルも作品を持つ）");
  const files = [];
  for (let i = 0; i < small.parts.length; i += 1) files.push(new File([await buildZipPart(small, i)], `part${i + 1}.zip`, { type: "application/zip" }));
  const dest = createPhotoStudioStore(createMemoryStudioBackend());
  const inspected = await inspectZipBackups(files, dest);
  assertEqual([inspected.ok, inspected.newWorks, inspected.existingWorks, inspected.newBytes > 5000], [true, 3, 0, true], "戻す前の確認：新しく足す数・必要な空き");
  const result = await restoreZipBackups(inspected, dest);
  const works = await dest.listWorks();
  const video = works.find((work) => work.kind === "video");
  assertEqual([result.worksAdded, result.photosAdded, result.videosAdded, result.failed.length, (await dest.getVideo(video?.videoId))?.size], [3, 2, 1, 0, 5000], "写真・動画・作品が戻る（動画の大きさも同じ）");
  const again = await restoreZipBackups(await inspectZipBackups(files, dest), dest);
  assertEqual([again.worksAdded, again.photosAdded, again.videosAdded, (await dest.listWorks()).length], [0, 0, 0, 3], "もう一度戻しても増えない（やり直せる）");
  // 1つ目のファイルだけ：その中の作品だけ戻る（それだけで戻せる）
  const partial = createPhotoStudioStore(createMemoryStudioBackend());
  const one = await restoreZipBackups(await inspectZipBackups([files[0]], partial), partial);
  assertEqual([one.failed.length, one.worksAdded === small.parts[0].works.length], [0, true], "分けたファイルは1つだけでも戻せる");
  const wrong = await inspectZipBackups([new File([zipBlob], "x.zip")], dest);
  assertEqual([wrong.ok, wrong.errors.length], [false, 1], "ほかの ZIP は戻さない（理由を出す）");
}

function runAlbumRecapTests() {
  console.log("--- v438 アルバムの中のふり返り ---");
  const w = (id, extra) => ({ workId: id, kind: "frame", createdAt: 1, updatedAt: 1, photoIds: ["p"], ...extra });
  const works = [
    w("w1", { liveId: "live-a", date: "2025-03-01" }),
    w("w2", { liveId: "live-a", date: "2025-03-01" }),
    w("w3", { eventName: "ツアー", date: "2026-01-02", memberIds: ["m1", "m2"] }),
    w("w4", { date: "2026-02-02", albumId: "goods" }), // 公演の情報なし：写真の日付があっても公演に数えない
  ];
  const sum = summarizeMemories(works, { seichiVisits: [{ spotId: "a" }, { spotId: "a" }, { spotId: "b" }] });
  assertEqual([sum.lives, sum.seichiSpots, sum.oshiWorks, sum.goods, sum.years], [2, 2, 1, 1, 2], "数：公演は選んだ・名前を入れた作品だけ（日付からは決めない）・聖地は［行った］の場所・推しメン・グッズ・年");
  assertEqual(groupWorks(works, "year").map((g) => [g.title, g.works.length]), [["2026年", 2], ["2025年", 2]], "年ごと");
  const byMember = groupWorks(works, "member", { memberName: (id) => ({ m1: "A", m2: "B" })[id] });
  assertEqual(byMember.map((g) => g.title), ["A", "B", "推しメンの指定なし"], "推しメンごと（2人の作品は両方に・指定なしは最後）");
}

async function imageBlob(width, height, color) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}
async function waitFor(check, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 30));
  }
  return false;
}
function pickFiles(input, files) {
  const transfer = new DataTransfer();
  files.forEach((file) => transfer.items.add(file));
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

async function runSaveFlowTests() {
  console.log("--- v438 保存後の動線（画面） ---");
  const saved = {};
  ["equalLovePhotoStudio.designMemory.v2", "equalLovePhotoStudio.lastDesign.v1", "equalLovePhotoStudio.firstTipSeen.v1"].forEach((key) => {
    saved[key] = localStorage.getItem(key);
    localStorage.removeItem(key);
  });
  const elements = { screen: document.createElement("section"), title: document.createElement("h2"), content: document.createElement("div") };
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  const screens = [];
  let listener = null;
  const seichiBlob = await imageBlob(300, 400, "#3366cc");
  const ctx = {
    elements,
    store,
    navigate: (name) => {
      screens.push(name);
      listener?.(name);
    },
    onScreenChange: (fn) => (listener = fn),
    loadSeichiPhotoStore: async () => ({ getSharedSeichiPhotoStore: async () => ({ get: async (id) => ({ photoId: id, spotId: "spot-test", date: "2025-08-01", blob: seichiBlob, thumb: seichiBlob, thumbWidth: 300, thumbHeight: 400 }) }) }),
  };
  initPhotoStudioScreen(ctx);
  const q = (selector) => elements.content.querySelector(selector);
  try {
    // 質問AI から：入力済みで開く → 写真 → 保存 → 完了の欄 →［質問AIに戻る］
    openPhotoStudioScreen("create", { source: "qa", template: "live-card", fields: { liveTitle: "テスト公演" } }, { from: "qa" });
    assertEqual(elements.title.textContent, "ライブの思い出を残す", "呼んだ所から：見出しは用途の言葉");
    pickFiles(q("#ps-create-pick"), [new File([await imageBlob(800, 600, "#ff00aa")], "a.jpg", { type: "image/jpeg" })]);
    await waitFor(() => q("#ps-editor-canvas"));
    assertEqual([q("#ps-save-album")?.textContent.includes("アルバムに保存"), q("#ps-save-album")?.textContent.includes("アプリの中"), q("#ps-export")?.textContent.includes("スマホに保存")], [true, true, true], "帯：保存先が分かる（アルバム＝アプリの中／スマホに保存）");
    // 連続で押しても1件だけ
    q("#ps-save-album").click();
    q("#ps-save-album").click();
    q("#ps-save-album").click();
    await waitFor(() => q("#ps-saved"));
    assertEqual([(await store.listWorks()).length, Boolean(q("#ps-saved-thumb")), q("#ps-saved-explain")?.textContent.includes("このアプリの中")], [1, true, true], "連続で押しても1件・完了の欄に作品の絵と保存先");
    assertEqual(q("#ps-saved-home")?.textContent, "質問AIに戻る", "質問AI から来たときは「質問AIに戻る」");
    q("#ps-saved-home").click();
    assertEqual([screens.at(-1), getPhotoStudioUiStateForTest().stack.length], ["qa", 0], "［質問AIに戻る］で呼んだ画面へ");
    // 聖地巡礼の写真から（読むだけ）
    openPhotoStudioScreen("create", { source: "seichi", template: "seichi-card", photo: { kind: "seichi-photo", id: "p-1" } }, { from: "seichiPhoto" });
    await waitFor(() => q("#ps-editor-canvas"));
    assertEqual(getPhotoStudioUiStateForTest().editor.getSettings().frameId, "seichi", "聖地巡礼の写真は聖地巡礼の記念から");
    q("#ps-save-album").click();
    await waitFor(() => q("#ps-saved"));
    assertEqual(q("#ps-saved-home")?.textContent, "聖地巡礼の写真に戻る", "聖地の写真から来たときは「聖地巡礼の写真に戻る」");
    // 保存した作品を開く →［戻る］でアルバム（「いま保存」の印）
    const workId = getPhotoStudioUiStateForTest().workId;
    q("#ps-saved-open-work").click();
    await waitFor(() => q("#ps-work-delete"));
    assertEqual([getPhotoStudioUiStateForTest().stack.slice(-2), getPhotoStudioUiStateForTest().args.workId], [["album", "work"], workId], "［保存した作品を見る］でその作品を直接開く");
    goBackInPhotoStudio();
    await waitFor(() => q(".ps-work-tile.is-new"));
    assertEqual(q(".ps-work-tile.is-new")?.dataset.workId, workId, "戻るとアルバム（保存した作品に印）");
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    // 失敗したら「保存しました」と出さない → もう一度で保存できる（作っていた作品はそのまま）
    openPhotoStudioScreen("decorateHome", {}, { from: "start" }); // 【v441】［写真・動画を選んで飾る］は「飾る」の画面
    pickFiles(q("#ps-pick-photo"), [new File([await imageBlob(640, 480, "#00aa66")], "b.jpg", { type: "image/jpeg" })]);
    await waitFor(() => q("#ps-editor-canvas"));
    const before = (await store.listWorks()).length;
    backend.failWrites = 1;
    q("#ps-save-album").click();
    await waitFor(() => q("#ps-save-bar-status.is-error"));
    assertEqual([Boolean(q("#ps-saved")), (await store.listWorks()).length, Boolean(q("#ps-editor-canvas")), q("#ps-save-album").disabled], [false, before, true, false], "失敗：「保存しました」を出さない・作品はそのまま・もう一度押せる");
    q("#ps-save-album").click();
    await waitFor(() => q("#ps-saved"));
    assertEqual([(await store.listWorks()).length, q("#ps-saved-home")?.textContent], [before + 1, "思い出の写真・動画のホームへ"], "もう一度で保存できる・トップから来たときは「思い出の写真・動画のホームへ」（v442 の名前）");
    // ［編集に戻る］→ 帯は「保存済み ✓」→ 押すと完了の欄をもう一度（新しい作品は作らない）
    q("#ps-saved-close").click();
    assertEqual(q("#ps-save-album").textContent.includes("保存済み"), true, "保存済みの印");
    q("#ps-save-album").click();
    await waitFor(() => q("#ps-saved"));
    assertEqual((await store.listWorks()).length, before + 1, "保存済みで押しても作品は増えない（完了の欄をもう一度）");
  } finally {
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
    Object.entries(saved).forEach(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)));
  }
}

export async function runPhotoStudioV438Tests() {
  runDesignTests();
  runAlbumRecapTests();
  await runImportVerifyTests();
  await runStorageTests();
  await runZipBackupTests();
  await runSaveFlowTests();
}
