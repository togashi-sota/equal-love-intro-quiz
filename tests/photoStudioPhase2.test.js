// 【2026-12-03新設・第2段階】推しフォトスタジオ：コラージュ・アルバムの整理・バックアップ・動画（動くフォトカード）・推し活ストーリー・見本の写真のテスト。
// 画像・動画は、テストの中で canvas に描いた色の四角と、canvas を MediaRecorder で録った短い動画だけを使う（実在の写真・動画は使わない）。
// 保存はメモリーの保存先（本物の IndexedDB は使わない）。共有・ダウンロードは呼ばない。
import {
  COLLAGE_TEMPLATES,
  templatesFor,
  sanitizeCollage,
  defaultCollageSettings,
  computeCollageLayout,
  placeInCell,
  containZoomInCell,
  cellAt,
  sanitizeFrameSettings,
  defaultFrameSettings,
} from "../js/photoFrameModel.js";
import { renderCollagePreview, exportCollageImage, renderFrameLayer } from "../js/photoFrameRender.js";
import { createFrameEditor } from "../js/photoFrameEditor.js";
import { createPhotoStudioStore, createMemoryStudioBackend, STUDIO_DB_VERSION, STUDIO_STORES } from "../js/photoStudioStore.js";
import { buildStudioBackupBlob, restoreStudioBackup, studioBackupErrorText, STUDIO_BACKUP_NOTE } from "../js/photoStudioBackup.js";
import {
  checkVideoFile,
  loadVideoBlob,
  capturePoster,
  grabFrameAsFile,
  estimateVideoSave,
  estimateText,
  formatDuration,
  bindPlaybackCoordinator,
  videoErrorText,
  VIDEO_SAVE_MAX_BYTES,
  VIDEO_EXPORT_NOTE,
} from "../js/photoStudioVideo.js";
import { registerPlaybackStopper } from "../js/playbackCoordinator.js";
import { openStoryPlayer } from "../js/photoStudioStory.js";
import { PHOTO_STUDIO_FEATURES } from "../js/photoStudioFeatures.js";
import { loadSamplePhoto, creditsBlock, listSamples } from "../js/photoStudioSamples.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";
import { hasJpegMetadata } from "../js/seichiPhotoImage.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(25);
  }
  return false;
}
function solid(width, height, color) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return { source: canvas, width, height };
}
async function solidBlob(width, height, color) {
  const { source } = solid(width, height, color);
  return new Promise((resolve) => source.toBlob(resolve, "image/jpeg", 0.9));
}
function pixel(canvas, x, y) {
  const d = canvas.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return [d[0], d[1], d[2]];
}
const near = (a, b, t = 30) => a.every((v, i) => Math.abs(v - b[i]) <= t);
const RED = [255, 0, 0];
const GREEN = [0, 200, 0];
const BLUE = [0, 0, 255];
const YELLOW = [255, 220, 0];

// ---- コラージュ ----
async function runCollageTests() {
  assertEqual(COLLAGE_TEMPLATES.map((t) => t.id), ["side2", "stack2", "big1small2", "grid4", "cheki"], "コラージュ：並べ方（左右・上下・大1＋小2・2×2・チェキ風）");
  assertEqual([templatesFor(2).map((t) => t.id), templatesFor(4).length], [["side2", "stack2", "cheki"], 5], "コラージュ：写真の枚数で使える並べ方");
  const fixed = sanitizeCollage({ template: "grid4", order: [2, 2, 9], crops: [{ zoom: 99 }] }, 3);
  assertEqual([fixed.template, fixed.order, fixed.crops[0].zoom, fixed.crops.length], ["big1small2", [2, 0, 1], 4, 3], "コラージュ：おかしな設定（枚数より多いマス・重なった順番）は直す");
  const settings = defaultCollageSettings(4, "simple");
  settings.collage.template = "grid4";
  const layout = computeCollageLayout(settings);
  const overlaps = layout.cells.some((a, i) => layout.cells.some((b, j) => i < j && a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01));
  const inside = layout.cells.every((c) => c.x >= layout.slot.x - 0.01 && c.y >= layout.slot.y - 0.01 && c.x + c.w <= layout.slot.x + layout.slot.w + 0.01 && c.y + c.h <= layout.slot.y + layout.slot.h + 0.01);
  assertEqual([layout.cells.length, overlaps, inside, Math.abs(layout.aspect - 1) < 0.01], [4, false, true, true], "コラージュ：2×2 のマスは重ならず、写真の窓の中");
  const cell = layout.cells[0];
  const cover = placeInCell(cell, { width: 400, height: 800 }, { zoom: 1 });
  assertEqual([cover.w >= cell.w - 0.01, cover.h >= cell.h - 0.01], [true, true], "コラージュ：マスは初めはいっぱい（すき間なし）");
  const fit = placeInCell(cell, { width: 400, height: 800 }, { zoom: containZoomInCell(cell, { width: 400, height: 800 }) });
  assertEqual([fit.h <= cell.h + 0.01, fit.w <= cell.w + 0.01], [true, true], "コラージュ：［全体を入れる］で写真の全部がマスに入る");
  assertEqual([cellAt(layout, cell.x + 1, cell.y + 1), cellAt(layout, -5, -5)], [0, -1], "コラージュ：押した所のマス");
  // 描く：マスごとに、その写真の色。入れかえると色が入れかわる
  const images = [solid(300, 400, "#ff0000"), solid(400, 300, "#00c800"), solid(300, 300, "#0000ff"), solid(300, 300, "#ffdc00")];
  const canvas = document.createElement("canvas");
  const drawn = renderCollagePreview(canvas, settings, images, { maxLong: 400 });
  const k = canvas.width / drawn.width;
  const centerColor = (c) => pixel(canvas, (c.x + c.w / 2) * k, (c.y + c.h / 2) * k);
  assertEqual(drawn.cells.map((c) => [RED, GREEN, BLUE, YELLOW].findIndex((color) => near(centerColor(c), color))), [0, 1, 2, 3], "コラージュ：マスごとに写真を描く（並べた順）");
  const swapped = sanitizeFrameSettings({ ...settings, collage: { ...settings.collage, order: [1, 0, 2, 3] } });
  const drawn2 = renderCollagePreview(canvas, swapped, images, { maxLong: 400 });
  assertEqual(near(centerColor(drawn2.cells[0]), GREEN), true, "コラージュ：写真の順番を入れかえられる");
  // チェキ風・大1＋小2 も描ける
  for (const template of ["cheki", "big1small2", "stack2", "side2"]) {
    const s = sanitizeFrameSettings({ ...defaultCollageSettings(template === "big1small2" ? 3 : 2, "pink"), collage: { template, count: template === "big1small2" ? 3 : 2 } });
    const c = document.createElement("canvas");
    const l = renderCollagePreview(c, s, images.slice(0, template === "big1small2" ? 3 : 2), { maxLong: 300 });
    assertEqual(l.cells.length === (template === "big1small2" ? 3 : 2) && c.width > 0, true, `コラージュ：${template} を描ける`);
  }
  // 書き出し：上限・撮影データなし
  const out = await exportCollageImage(images, settings, { format: "jpeg" });
  const bytes = new Uint8Array(await out.blob.arrayBuffer());
  assertEqual([Math.max(out.width, out.height) <= 2048, out.width * out.height <= 4_200_000, hasJpegMetadata(bytes)], [true, true, false], "コラージュ：書き出しは上限の中・撮影データなし");

  // 編集の画面（コラージュ）：並べ方・マスを選ぶ・入れかえ・取り消し
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(host);
  const editor = createFrameEditor(images[0], { photos: images.slice(0, 3), idPrefix: "t-col" });
  host.append(editor.element);
  editor.renderNowForTest();
  assertEqual([editor.isCollage(), editor.getSettings().collage.template, editor.element.querySelectorAll("#t-col-templates [role=radio]").length], [true, "big1small2", 4], "コラージュ編集：3枚なら大1＋小2 から。使える並べ方が出る");
  editor.element.querySelector('#t-col-templates [data-value="cheki"]').click();
  assertEqual(editor.getSettings().collage.template, "cheki", "コラージュ編集：並べ方を変える");
  editor.element.querySelector("#t-col-swap-next").click();
  assertEqual([editor.getSettings().collage.order, editor.getSelectedCell()], [[1, 0, 2], 1], "コラージュ編集：次のマスと入れかえる（選んだマスも一緒に動く）");
  editor.undo();
  assertEqual(editor.getSettings().collage.order, [0, 1, 2], "コラージュ編集：入れかえを取り消せる");
  editor.selectCell(2);
  editor.toggleMore(true);
  editor.element.querySelector("#t-col-fit-all").click();
  assertEqual(editor.getSettings().collage.crops[2].zoom < 1.001, true, "コラージュ編集：選んだマスの写真だけ［全体を入れる］");
  assertEqual(editor.getSettings().collage.crops[0].zoom, 1, "コラージュ編集：ほかのマスはそのまま");
  const exported = await editor.exportImage("png");
  assertEqual(exported.type, "image/png", "コラージュ編集：PNG で書き出せる");
  editor.destroy();
  host.remove();
}

// ---- 保存（版2）：動画・ストーリー・アルバムを消す ----
async function runStoreV2Tests() {
  assertEqual([STUDIO_DB_VERSION, STUDIO_STORES.includes("videos"), STUDIO_STORES.includes("stories")], [2, true, true], "保存：版2で動画・ストーリーを足した（写真・作品・アルバムの形はそのまま）");
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  const thumb = await solidBlob(40, 40, "#ff0000");
  const photo = { blob: await solidBlob(200, 150, "#00ff00"), thumb, width: 200, height: 150, thumbWidth: 40, thumbHeight: 30, hash: "s-photo0001" };
  const render = { thumb, thumbWidth: 40, thumbHeight: 40 };
  const custom = await store.addAlbum("推しの誕生日");
  const work = (await store.addWork({ settings: defaultFrameSettings("pink"), albumId: custom.albumId }, [photo], render)).work;
  const videoBlob = new Blob([new Uint8Array(4096)], { type: "video/mp4" });
  const videoWork = await store.addVideoWork({ settings: defaultFrameSettings("stage"), title: "動画", duration: 12.3 }, { blob: videoBlob, width: 640, height: 360, duration: 12.3, poster: thumb }, render);
  assertEqual([videoWork.work.kind, videoWork.work.photoIds.length, videoWork.work.duration, (await store.getVideo(videoWork.video.videoId)).size], ["video", 0, 12.3, 4096], "保存：動画の作品（動画は変換せずにそのまま）");
  const story = await store.saveStory({ title: "ライブの日", items: [{ workId: work.workId }, { workId: videoWork.work.workId }, { workId: "w-nai" }] });
  assertEqual([story.items.length, (await store.listStories()).length], [3, 1], "保存：ストーリー");
  const moved = await store.deleteAlbum(custom.albumId);
  assertEqual([moved, (await store.getWork(work.workId)).albumId, (await store.listAlbums()).some((a) => a.albumId === custom.albumId)], [1, "other", false], "保存：アルバムを消すと、中の作品は消さずに「その他」へ");
  let builtInCode = "";
  try {
    await store.deleteAlbum("live");
  } catch (error) {
    builtInCode = error.code;
  }
  assertEqual(builtInCode, "built-in", "保存：初めからあるアルバムは消せない");
  await store.removeWork(videoWork.work.workId);
  assertEqual([await store.getVideo(videoWork.video.videoId), (await store.getStory(story.storyId)).items.map((item) => item.workId)], [null, [work.workId, "w-nai"]], "保存：動画の作品を消すと、動画のコピーも消え、ストーリーから外れる");
  backend.failWrites = 1;
  let quota = "";
  try {
    await store.addVideoWork({ settings: {} }, { blob: videoBlob, width: 1, height: 1 }, render);
  } catch (error) {
    quota = error.code;
  }
  assertEqual([quota, (await store.listWorks()).length, (await store.listVideos()).length], ["quota", 1, 0], "保存：動画の容量不足は失敗と知らせ、何も残さない（今の作品は残る）");
}

// ---- バックアップと復元（写真入りの JSON。動画は入れない） ----
async function runBackupTests() {
  const source = createPhotoStudioStore(createMemoryStudioBackend());
  const thumb = await solidBlob(40, 40, "#ff0000");
  const render = { thumb, thumbWidth: 40, thumbHeight: 40 };
  const p1 = { blob: await solidBlob(200, 150, "#00ff00"), thumb, width: 200, height: 150, hash: "s-backup0001" };
  const p2 = { blob: await solidBlob(150, 200, "#0000ff"), thumb, width: 150, height: 200, hash: "s-backup0002" };
  await source.addAlbum("ドーム");
  const single = (await source.addWork({ settings: defaultFrameSettings("film"), title: "1枚", memo: "メモ" }, [p1], render)).work;
  const collage = (await source.addWork({ kind: "collage", settings: defaultCollageSettings(2, "pink"), title: "2枚" }, [p1, p2], render)).work;
  await source.addVideoWork({ settings: defaultFrameSettings("stage") }, { blob: new Blob([new Uint8Array(100)], { type: "video/mp4" }), width: 1, height: 1 }, render);
  await source.saveStory({ title: "日", items: [{ workId: single.workId }, { workId: collage.workId }] });
  const built = await buildStudioBackupBlob(source);
  const text = await built.blob.text();
  assertEqual([built.photoCount, built.workCount, built.videoWorks, text.includes('"videosIncluded":false'), text.includes(STUDIO_BACKUP_NOTE)], [2, 2, 1, true, true], "バックアップ：写真2枚・作品2件。動画は入れず、そのことを書く");
  assertEqual(JSON.parse(text).format, "equal-love-photo-studio-backup", "バックアップ：全体として正しい JSON");
  const file = new File([built.blob], "b.json", { type: "application/json" });
  const target = createPhotoStudioStore(createMemoryStudioBackend());
  const first = await restoreStudioBackup(file, target);
  assertEqual([first.photosAdded, first.worksAdded, first.albumsAdded, first.storiesAdded, first.videoWorksNotIncluded], [2, 2, 1, 1, 1], "復元：写真・作品・アルバム・ストーリーが戻る（動画は戻らないと知らせる）");
  const restored = await target.getWork(collage.workId);
  assertEqual([restored.kind, restored.settings.collage.template, (await target.getWork(single.workId)).memo], ["collage", "side2", "メモ"], "復元：コラージュの並び・メモも戻る");
  const again = await restoreStudioBackup(file, target);
  assertEqual([again.photosAdded, again.worksAdded, (await target.listWorks()).length, (await target.listPhotos()).length], [0, 0, 2, 2], "復元：2回戻しても重ねて作らない");
  // 同じ写真（ハッシュ）を別の id で持っている端末：写真は足さず、作品はその写真につなぐ
  const other = createPhotoStudioStore(createMemoryStudioBackend());
  const mine = (await other.addWork({ settings: {} }, [p1], render)).work;
  await restoreStudioBackup(file, other);
  assertEqual([(await other.listPhotos()).length, (await other.getWork(single.workId)).photoIds[0] === mine.photoIds[0]], [2, true], "復元：同じ写真はハッシュで見分けて二重に持たない");
  // 違うファイル・容量不足
  let code = "";
  try {
    await restoreStudioBackup(new File(['{"format":"equal-love-seichi-backup","version":1,"photos":[]}'], "s.json"), target);
  } catch (error) {
    code = error.code;
  }
  assertEqual([code, studioBackupErrorText({ code }).includes("聖地巡礼のバックアップは")], ["not-backup", true], "復元：聖地巡礼のバックアップは読まない（案内する）");
  const fullBackend = createMemoryStudioBackend();
  const full = createPhotoStudioStore(fullBackend);
  await full.addWork({ settings: {}, title: "前からある" }, [{ ...p2, hash: "s-keepme0001" }], render);
  fullBackend.failWrites = 99;
  let quotaCode = "";
  try {
    await restoreStudioBackup(file, full);
  } catch (error) {
    quotaCode = error.code;
  }
  fullBackend.failWrites = 0;
  assertEqual([quotaCode, (await full.listWorks()).map((w) => w.title)], ["quota", ["前からある"]], "復元：容量不足で止まっても、今の作品は消さない");
}

// ---- 動画 ----
async function makeVideo() {
  if (typeof MediaRecorder !== "function" || typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
  try {
    const { makeSampleVideo } = await import("../tools/photo-frames/sampleVideo.js");
    return await makeSampleVideo({ seconds: 1, width: 320, height: 180 });
  } catch {
    return null;
  }
}

async function runVideoTests() {
  assertEqual(
    [checkVideoFile({ size: 10, type: "image/jpeg" }).code, checkVideoFile({ size: 10, type: "", name: "a.mov" }).ok, checkVideoFile({ size: 3 * 1024 ** 3, type: "video/mp4" }).code, checkVideoFile({ size: 0, type: "video/mp4" }).code],
    ["not-video", true, "too-large", "not-video"],
    "動画：ファイルの確かめ（画像・大きすぎ・空）",
  );
  assertEqual([formatDuration(0), formatDuration(75.4)], ["0:00", "1:15"], "動画：長さの表示");
  const fakeNav = (quota, usage) => ({ storage: { estimate: async () => ({ quota, usage }) } });
  const MB = 1024 * 1024;
  assertEqual(
    [
      (await estimateVideoSave(20 * MB, fakeNav(10_000 * MB, 100 * MB))).verdict,
      (await estimateVideoSave(300 * MB, fakeNav(10_000 * MB, 100 * MB))).verdict,
      (await estimateVideoSave(50 * MB, fakeNav(200 * MB, 120 * MB))).verdict,
      (await estimateVideoSave(VIDEO_SAVE_MAX_BYTES + 1, fakeNav(10_000 * MB, 0))).verdict,
      (await estimateVideoSave(10 * MB, {})).verdict,
    ],
    ["ok", "large", "tight", "too-large", "unknown"],
    "動画：保存の前の見積もり（空きあり・大きい・空きが足りない・上限超え・見積もれない）",
  );
  assertEqual(estimateText({ verdict: "tight", size: 50 * MB, free: 80 * MB }).includes("保存しないことをおすすめ"), true, "動画：空きが足りないときは保存しないことをすすめる");
  assertEqual([VIDEO_EXPORT_NOTE.includes("まだできません"), videoErrorText({ code: "unsupported" }).includes("HEVC")], [true, true], "動画：書き出しは未対応と書く・再生できない形式の理由");

  // 音楽との競合：音の出る動画の再生でほかの音を止める。音を消した動画では止めない
  let stopped = 0;
  registerPlaybackStopper("photoStudioTestMusic", () => (stopped += 1));
  const fake = new EventTarget();
  Object.assign(fake, { paused: false, muted: true, volume: 1, pause() {} });
  const unbind = bindPlaybackCoordinator(fake);
  fake.dispatchEvent(new Event("play"));
  assertEqual(stopped, 0, "動画と音楽：音を消した動画では、ほかの音を止めない");
  fake.muted = false;
  fake.dispatchEvent(new Event("volumechange"));
  assertEqual(stopped, 1, "動画と音楽：音を出したら、ほかの音（連続再生など）を止める");
  unbind();
  registerPlaybackStopper("photoStudioTestMusic", () => {});

  // 本物の短い動画（canvas を録ったもの）：読み込み・見本の1コマ・1コマを写真に
  const blob = await makeVideo();
  // 録画できても中身が空のことがある（headless の画面の大きさの指定によって。2026-12-04 に見つけた）：そのときも飛ばす
  if (!blob || blob.size === 0) {
    assertEqual(true, true, "動画：この環境では見本の動画を作れない（確かめを飛ばす）");
    return;
  }
  const loaded = await loadVideoBlob(new File([blob], "test.webm", { type: blob.type }));
  assertEqual([loaded.width, loaded.height], [320, 180], "動画：端末の動画を読み込める（一時的な object URL）");
  const poster = await capturePoster(loaded.video);
  assertEqual(Boolean(poster && poster.width === 320 && poster.blob.size > 0), true, "動画：見本の1コマを作れる");
  const frame = await grabFrameAsFile(loaded.video);
  const frameBytes = new Uint8Array(await frame.arrayBuffer());
  assertEqual([frame.type, loaded.video.paused, hasJpegMetadata(frameBytes)], ["image/jpeg", true, false], "動画：一時停止した場面を写真にできる（撮影データなし）");
  loaded.release();
  let unsupported = "";
  try {
    await loadVideoBlob(new File([new Uint8Array(2048).fill(7)], "broken.mp4", { type: "video/mp4" }), { timeout: 5000 });
  } catch (error) {
    unsupported = error.code;
  }
  assertEqual(["unsupported", "timeout"].includes(unsupported), true, "動画：再生できない動画は、理由を出して止める");

  // 動くフォトカードの重ね方：背景（写真の窓は地の色）と前景（窓の真ん中は透明＝動画が見える）
  const back = document.createElement("canvas");
  const front = document.createElement("canvas");
  const media = { source: null, width: 320, height: 180 };
  const layout = renderFrameLayer(back, defaultFrameSettings("pink"), media, "back", { maxLong: 300 });
  renderFrameLayer(front, defaultFrameSettings("pink"), media, "front", { maxLong: 300 });
  const k = front.width / layout.width;
  const alpha = front.getContext("2d").getImageData(Math.round((layout.slot.x + layout.slot.w / 2) * k), Math.round((layout.slot.y + layout.slot.h / 2) * k), 1, 1).data[3];
  assertEqual(alpha, 0, "動くフォトカード：前景の飾りは動画の真ん中を隠さない（動画そのものは加工しない）");

  // 画面：動画を飾る（一時的）→ アルバムに保存（見積もり）→ 混合アルバム（自動再生しない）→ 容量不足
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  let listener = null;
  initPhotoStudioScreen({ elements, store, navigate: (name) => listener?.(name), onScreenChange: (fn) => (listener = fn) });
  openPhotoStudioScreen("top", {}, { from: "start" });
  // 【v437】動画は［写真・動画を選んで作る］から選ぶ（動画を選べるかは設定で決まる）
  assertEqual(elements.content.querySelector("#ps-pick-photo").getAttribute("accept").includes("video/") === PHOTO_STUDIO_FEATURES.video, true, "動画の画面：動画を選べるかは設定（js/photoStudioFeatures.js）で出す・隠す");
  const file = new File([blob], "live.webm", { type: blob.type });
  openPhotoStudioScreen("video", { file }, { from: "photoStudio" });
  await waitFor(() => elements.content.querySelector("#ps-video-editor-canvas"));
  assertEqual([Boolean(elements.content.querySelector("#ps-video-editor-video-box video")), elements.content.querySelector("#ps-video-state")?.textContent.includes("一時的")], [true, true], "動画の画面：動画をフレームの中で再生する（一時的と出す）");
  assertEqual((await store.listWorks()).length, 0, "動画の画面：選んだだけでは保存しない");
  goBackInPhotoStudio();
  assertEqual(Boolean(elements.content.querySelector("#ps-leave-confirm")), true, "動画の画面：保存していない動画から戻るときは確かめる");
  elements.content.querySelector("#ps-leave-stay").click();
  backend.failWrites = 1;
  elements.content.querySelector("#ps-video-save").click();
  await waitFor(() => elements.content.querySelector("#ps-video-save-panel"));
  assertEqual(Boolean(elements.content.querySelector("#ps-video-estimate")?.textContent), true, "動画の画面：保存の前に、大きさと空きの見積もりを出す");
  elements.content.querySelector("#ps-video-save-confirm").click();
  await waitFor(() => elements.content.querySelector("#ps-video-save-error"));
  assertEqual([Boolean(elements.content.querySelector("#ps-video-saved")), (await store.listVideos()).length, elements.content.querySelector("#ps-video-save-error").textContent.includes("保存されていません")], [false, 0, true], "動画の画面：保存に失敗したら「保存しました」と出さない");
  elements.content.querySelector("#ps-video-save-confirm").click();
  await waitFor(() => elements.content.querySelector("#ps-video-saved"));
  const works = await store.listWorks();
  assertEqual([works.length, works[0].kind, (await store.listVideos())[0].size === blob.size], [1, "video", true], "動画の画面：［保存する］で動画をそのまま保存（変換しない）");
  openPhotoStudioScreen("album", {}, { from: "photoStudio" });
  await waitFor(() => elements.content.querySelector(".ps-work-tile"));
  assertEqual([Boolean(elements.content.querySelector(".ps-work-tile .ps-video-badge")), elements.content.querySelectorAll(".ps-work-tile video").length], [true, 0], "混合アルバム：動画は再生マークと長さ。一覧では再生しない（video 要素を置かない）");
  // 【v437】押すと全画面：動画はその場で再生できる（自動再生しない）→［くわしく・飾る］で動くフォトカード
  elements.content.querySelector(".ps-work-tile").click();
  await waitFor(() => document.querySelector("#ps-viewer video"));
  assertEqual([Boolean(document.querySelector("#ps-viewer video")), document.querySelector("#ps-viewer video").autoplay, document.querySelector("#ps-viewer video").paused], [true, false, true], "混合アルバム：全画面で動画を再生できる（自動再生しない）");
  document.getElementById("ps-viewer-open").click();
  await waitFor(() => elements.content.querySelector("#ps-video-export-original"));
  assertEqual([getPhotoStudioUiStateForTest().stack.at(-1), Boolean(elements.content.querySelector("#ps-video-editor-video-box video"))], ["video", true], "混合アルバム：押すと動くフォトカード（再生は押したときだけ）");
  assertEqual(elements.content.querySelector("#ps-video-editor-video-box video").autoplay, false, "混合アルバム：自動再生しない");
  while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });

  // ストーリー：写真と動画を並べて、タップで次へ
  const thumb = await solidBlob(40, 40, "#ff0000");
  const photoWork = (await store.addWork({ settings: defaultFrameSettings("card"), title: "写真" }, [{ blob: await solidBlob(300, 400, "#3366cc"), thumb, width: 300, height: 400, hash: "s-story0001" }], { thumb, thumbWidth: 40, thumbHeight: 40 })).work;
  const story = await store.saveStory({ title: "ライブの日", items: [{ workId: photoWork.workId, seconds: 2 }, { workId: works[0].workId }] });
  const player = openStoryPlayer(story, { store, videoEnabled: true });
  await waitFor(() => document.querySelector("#ps-story-slide canvas"));
  assertEqual([Boolean(document.querySelector("#ps-story-slide canvas")), document.querySelectorAll(".ps-story-bar").length], [true, 2], "ストーリー：写真から順に見せる（進み具合の線）");
  document.getElementById("ps-story-next").click();
  await waitFor(() => document.querySelector("#ps-story-slide video"));
  assertEqual(Boolean(document.querySelector("#ps-story-slide video")), true, "ストーリー：タップで次へ（動画はフレームの中で再生）");
  player.close();
  assertEqual(document.getElementById("ps-story-player"), null, "ストーリー：閉じる");
  elements.screen.remove();
}

// ---- 見本の写真（無ければイラスト）・出典 ----
async function runSampleTests() {
  const fallback = await loadSamplePhoto(0, { samples: [{ file: "assets/samples/not-here.jpg", author: "x", license: "CC0", sourceUrl: "https://commons.wikimedia.org/" }], timeout: 3000 });
  assertEqual([fallback.sample, fallback.width > 0], [null, true], "見本：画像が読めないときはイラストに戻る");
  const outside = await loadSamplePhoto(0, { samples: [{ file: "https://example.com/a.jpg", author: "x", license: "CC0", sourceUrl: "" }] });
  assertEqual(outside.sample, null, "見本：アプリの外の画像は canvas に入れない（読まない）");
  const credits = creditsBlock([{ title: "会場", author: "作者A", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", sourceUrl: "https://commons.wikimedia.org/wiki/File:A.jpg" }]);
  assertEqual([credits.textContent.includes("作者A"), credits.textContent.includes("CC BY 4.0"), credits.querySelectorAll("a").length], [true, true, 2], "見本：出典（作者・ライセンス・元のページ）を出す");
  const samples = listSamples();
  assertEqual(samples.every((item) => /^assets\/samples\//.test(item.file) && item.author && item.license && /^https:\/\/commons\.wikimedia\.org\//.test(item.sourceUrl) && /^(CC0|CC BY|Public domain|PD)/i.test(item.license)), true, "見本：一覧はアプリの中の画像だけ・作者とライセンスと元のページがある（CC0・PD・CC BY だけ）");
  if (samples.length > 0) {
    const real = await loadSamplePhoto(0);
    assertEqual([Boolean(real.sample), real.width > 0, real.source instanceof HTMLImageElement], [true, true, true], "見本：アプリの中の本物の写真を読める");
    assertEqual(creditsBlock(samples).textContent.includes("フレームを付けて表示"), true, "見本：出典に「フレームを付けて表示」と書き添える");
  }
  for (const item of samples) {
    const response = await fetch(item.file, { cache: "no-store" });
    assertEqual(response.ok && Number(response.headers.get("content-length") || (await response.clone().blob()).size) <= 320 * 1024, true, `見本：${item.file} がある（300KB 前後まで）`);
  }
}

export async function runPhotoStudioPhase2Tests() {
  await runCollageTests();
  await runStoreV2Tests();
  await runBackupTests();
  await runVideoTests();
  await runSampleTests();
}
