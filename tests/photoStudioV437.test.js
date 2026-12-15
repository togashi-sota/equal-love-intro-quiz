// 【2026-12-04新設・v437】推しフォトスタジオの作り直しのテスト。
// 用途のデザイン（ライブ参戦記念・推しメンカード・聖地巡礼の記念・グッズの記録・推し活まとめ）・おすすめ・前回のデザイン・
// 撮影日（EXIF。位置情報は読まない）・そのまま保存とまとめて追加・アルバムの振り返り・全画面・まとめて整理・
// トップ（3つの操作）・CONTRACTS A（入力済みで開く）を確かめる。
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先（本物の作品には触れない）。localStorage の記録は外して始めて最後に戻す。
import { FRAMES, PURPOSE_FRAME_IDS, defaultFrameSettings, sanitizeFrameSettings, switchFrame, cardLines, cardBandHeight, computeFrameLayout, frameMargins } from "../js/photoFrameModel.js";
import { renderFramePreview } from "../js/photoFrameRender.js";
import { createFrameEditor, applyMembersToSettings, liveEventsOnDate, textFieldSpec } from "../js/photoFrameEditor.js";
import {
  recommendDesigns,
  initialDesignSettings,
  loadLastDesign,
  saveLastDesign,
  clearLastDesign,
  frameIdForTemplate,
  albumForSettings,
  workFieldsFromSettings,
  analyzePhotoTone,
  applyFields,
} from "../js/photoStudioDesigns.js";
import { parseExifDateTime, readExifDateFromBytes, readPhotoTakenDate } from "../js/photoExif.js";
import { createPhotoStudioStore, createMemoryStudioBackend, sanitizeWorkMeta, cleanTags } from "../js/photoStudioStore.js";
import { importFilesToAlbum, importResultText, isVideoFile } from "../js/photoStudioImport.js";
import { groupWorks, matchesQuery, workDay, closeWorkViewer } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest, normalizeOpen, FIRST_TIP_KEY } from "../js/photoStudioScreen.js";
import { SHOWCASE, showcaseSettings, listSamples, creditsBlock } from "../js/photoStudioSamples.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

function solidImage(width, height, color = "#3366cc") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return { source: canvas, width, height };
}

async function imageBlob(width, height, color = "#3366cc") {
  const { source } = solidImage(width, height, color);
  return new Promise((resolve) => source.toBlob(resolve, "image/jpeg", 0.9));
}

function pixelAt(canvas, x, y) {
  const data = canvas.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return [data[0], data[1], data[2]];
}

// 撮影日時（と、読んではいけない位置情報の区切り）を入れた JPEG の先頭を作る
function exifJpegBytes(dateText, { bigEndian = false, ifd0Date = "2020:01:02 03:04:05" } = {}) {
  const tiff = new Uint8Array(160);
  const view = new DataView(tiff.buffer);
  const little = !bigEndian;
  tiff.set(bigEndian ? [0x4d, 0x4d] : [0x49, 0x49], 0);
  view.setUint16(2, 42, little);
  view.setUint32(4, 8, little);
  const entry = (at, tag, type, count, value) => {
    view.setUint16(at, tag, little);
    view.setUint16(at + 2, type, little);
    view.setUint32(at + 4, count, little);
    view.setUint32(at + 8, value, little);
  };
  // IFD0（8）：日時・Exif の区切り・GPS の区切り（GPS の区切りは、わざと範囲の外を指す＝読んだら壊れる）
  view.setUint16(8, 3, little);
  entry(10, 0x0132, 2, 20, 110);
  entry(22, 0x8769, 4, 1, 50);
  entry(34, 0x8825, 4, 1, 99999);
  view.setUint32(46, 0, little);
  // Exif IFD（50）：撮影日時
  view.setUint16(50, 1, little);
  entry(52, 0x9003, 2, 20, 130);
  view.setUint32(64, 0, little);
  const ascii = (text, at) => [...text].forEach((char, index) => (tiff[at + index] = char.charCodeAt(0)));
  ascii(ifd0Date, 110);
  ascii(dateText, 130);
  const app1Length = 2 + 6 + tiff.length;
  const bytes = new Uint8Array(4 + app1Length + 6);
  bytes.set([0xff, 0xd8, 0xff, 0xe1, app1Length >> 8, app1Length & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0], 0);
  bytes.set(tiff, 12);
  bytes.set([0xff, 0xda, 0, 2, 0xff, 0xd9], 4 + app1Length);
  return bytes;
}

// localStorage の記録（前回のデザイン・初めての案内・前回のアルバム）を外して始め、最後に戻す
const STUDIO_KEYS = ["equalLovePhotoStudio.lastDesign.v1", FIRST_TIP_KEY, "equalLovePhotoStudio.lastAlbum.v1"];
function stashKeys() {
  const saved = {};
  STUDIO_KEYS.forEach((key) => {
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

function fakeStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

// ---- 用途のデザイン（決まりと描画） ----
async function runPurposeDesignTests() {
  assertEqual(PURPOSE_FRAME_IDS, ["live", "oshicard", "seichi", "goods", "matome"], "v437 デザイン：用途のデザインは5種類");
  // 空の欄は出さない（見出しだけ）・入れた欄だけ出す
  const empty = defaultFrameSettings("live", { date: "" });
  assertEqual(cardLines(empty).map((line) => line.role), ["label"], "v437 デザイン：ライブ参戦記念は、何も入れなくても完成（見出しだけ）");
  const filled = { ...defaultFrameSettings("live", { date: "2026-12-04" }), text: { ...defaultFrameSettings("live").text, title: "ツアー", place: "アリーナ", date: "2026-12-04", member: "推し", note: "最高" } };
  assertEqual(cardLines(filled).map((line) => line.text), ["LIVE MEMORIES", "ツアー", "アリーナ　2026.12.04", "推し 推し", "最高"], "v437 デザイン：公演名・会場と参戦日・推しメン・感想の行");
  assertEqual(cardBandHeight(cardLines(filled)) > cardBandHeight(cardLines(empty)), true, "v437 デザイン：文字が多いと文字の欄が広がる（写真には重ねない）");
  // 描画：どの用途のデザインも、写真の真ん中に飾りをかけない・まわりに飾りがある（縦・横・文字あり／なし）
  const portrait = solidImage(600, 800);
  const landscape = solidImage(800, 450);
  for (const frameId of PURPOSE_FRAME_IDS) {
    for (const [name, image] of [["縦", portrait], ["横", landscape]]) {
      for (const settings of [defaultFrameSettings(frameId, { date: "" }), { ...defaultFrameSettings(frameId, { date: "2026-12-04" }), text: { ...defaultFrameSettings(frameId).text, title: "タイトル", sub: "ひとこと", place: "会場", member: "推し", note: "メモ", date: "2026-12-04" } }]) {
        const canvas = document.createElement("canvas");
        const layout = renderFramePreview(canvas, settings, image, { maxLong: 500 });
        const k = canvas.width / layout.width;
        const center = pixelAt(canvas, (layout.slot.x + layout.slot.w / 2) * k, (layout.slot.y + layout.slot.h / 2) * k);
        const blue = Math.abs(center[0] - 0x33) < 14 && Math.abs(center[1] - 0x66) < 14 && Math.abs(center[2] - 0xcc) < 14;
        assertEqual(blue, true, `v437 描画：${frameId}（${name}・${settings.text.title ? "文字あり" : "文字なし"}）：写真の真ん中に飾りがかからない`);
        assertEqual(Math.abs(layout.slot.w / layout.slot.h - image.width / image.height) < 0.01, true, `v437 描画：${frameId}（${name}）：写真を勝手に切らない（窓は写真と同じ比率）`);
      }
    }
  }
  // 推しメンカード：複数のメンバーの色（palette）を覚える・おかしな色は捨てる
  const multi = sanitizeFrameSettings({ ...defaultFrameSettings("oshicard"), palette: ["#ff0000", "red", "#00ff00"], memberIds: ["a-b", "a-b", "BAD ID"] });
  assertEqual([multi.palette, multi.memberIds], [["#ff0000", "#00ff00"], ["a-b"]], "v437 デザイン：推しの色の並び・メンバーの id を正しい形に");
  // 古い作品の設定（v436）も、そのまま読める
  const old = sanitizeFrameSettings({ v: 1, frameId: "pink", ratio: "4:5", text: { show: true, title: "前の作品", date: "2026-12-01", pos: "top" } });
  assertEqual([old.frameId, old.ratio, old.text.title, old.text.pos, old.text.place, old.palette], ["pink", "4:5", "前の作品", "top", "", []], "v437 デザイン：v436 までの設定はそのまま読める（足した欄は空）");
  // 用途のデザインは文字の位置が決まっている。ふつうのフレームへ戻すと「下」
  const toLive = switchFrame({ ...defaultFrameSettings("pink"), text: { ...defaultFrameSettings("pink").text, title: "推し", pos: "over" } }, "live");
  assertEqual([toLive.text.pos, toLive.text.title, switchFrame(toLive, "film").text.pos], ["bottom", "推し", "bottom"], "v437 デザイン：デザインを変えても文字は引き継ぐ（位置はデザインの決まり）");
  assertEqual(frameMargins(defaultFrameSettings("matome")).textSide, "top", "v437 デザイン：推し活まとめは見出しが上");
}

// ---- おすすめ・前回のデザイン・推しの初期値・呼んだ所の文字 ----
function runDesignChoiceTests() {
  const all = recommendDesigns({});
  assertEqual([all.length, new Set(all.map((item) => item.frameId)).size, all.some((item) => item.frameId === "matome")], [10, 10, false], "v437 おすすめ：1枚の写真では「推し活まとめ」以外を1回ずつ並べる");
  assertEqual(all.filter((item) => item.badge === "おすすめ").length, 3, "v437 おすすめ：おすすめの印は3つ");
  assertEqual(recommendDesigns({ template: "seichi-card" })[0], { frameId: "seichi", badge: "おすすめ" }, "v437 おすすめ：呼んだ所が決めたデザインが最初");
  assertEqual(recommendDesigns({ source: "seichi", last: { frameId: "film" } }).slice(0, 2).map((item) => item.frameId), ["seichi", "card"], "v438 おすすめ：聖地巡礼の写真は「聖地巡礼の記念」→ 汎用のおすすめ（用途の無い記録は使わない）");
  assertEqual(recommendDesigns({ last: { frameId: "card", use: "free" } })[0], { frameId: "card", badge: "前回" }, "v437 おすすめ：毎日使う人は前回のデザインから（印つき。【v437 仕上げ】同じ用途〈ここでは決まった形の無い飾り方〉のとき）");
  assertEqual(recommendDesigns({ tone: { dark: true } }).slice(0, 2).map((item) => item.frameId), ["pink", "stage"], "v438 おすすめ：暗い写真でもチケットにしない（汎用のピンク → ステージライト）");
  assertEqual(recommendDesigns({ tone: { bright: true } })[0].frameId, "pink", "v438 おすすめ：明るい写真も推しメンカードにしない（汎用のピンク）");
  assertEqual(recommendDesigns({ collage: true })[0].frameId, "matome", "v437 おすすめ：2〜4枚は推し活まとめ");
  const tone = analyzePhotoTone(solidImage(40, 40, "#101010"));
  assertEqual([tone.dark, analyzePhotoTone(solidImage(40, 40, "#f8f8f8")).bright], [true, true], "v437 おすすめ：写真の明るさを測る");
  // 前回のデザイン（この端末だけ。写真・文字は覚えない）
  const storage = fakeStorage();
  saveLastDesign({ ...defaultFrameSettings("stage"), ratio: "9:16", color: "#123456", text: { ...defaultFrameSettings("stage").text, title: "覚えない" } }, storage);
  assertEqual(loadLastDesign(storage), { frameId: "stage", ratio: "9:16", color: "#123456", use: "" }, "v437 前回：デザイン・比率・変えた色だけを覚える（文字は覚えない。用途を渡さなければ用途なし）");
  assertEqual(storage.getItem("equalLovePhotoStudio.lastDesign.v1").includes("覚えない"), false, "v437 前回：文字は保存しない");
  clearLastDesign(storage);
  assertEqual(loadLastDesign(storage), null, "v437 前回：［前回のデザインを使わない］で忘れる");
  storage.setItem("equalLovePhotoStudio.lastDesign.v1", "{壊れた");
  assertEqual(loadLastDesign(storage), null, "v437 前回：壊れた記録は使わない");
  // 推しの色と名前・呼んだ所の文字
  const oshi = { id: "test-member", name: "テスト推し", color: "#abcdef" };
  const live = initialDesignSettings("live", { date: "2026-12-04", oshi, fields: { liveTitle: "テスト公演", venue: "テスト会場", liveId: "live-test" } });
  assertEqual([live.color, live.text.member, live.text.title, live.text.place, live.text.date, live.ref.liveId], ["#abcdef", "テスト推し", "テスト公演", "テスト会場", "2026-12-04", "live-test"], "v437 初期値：推しの色・名前と、呼んだ所の公演名・会場");
  const seichi = initialDesignSettings("seichi", { date: "2026-12-04", oshi, fields: { placeName: "テストの海", workTitle: "テスト曲", date: "2025-08-01", spotId: "spot-test" } });
  assertEqual([seichi.text.title, seichi.text.sub, seichi.text.date, seichi.text.member, seichi.ref.spotId], ["テストの海", "テスト曲", "2025-08-01", "", "spot-test"], "v437 初期値：聖地巡礼は場所・作品・訪問日（推しの名前は入れない）");
  const box = initialDesignSettings("oshicard", { fields: { memberIds: ["a-1", "b-2"] }, members: [{ id: "a-1", name: "A", color: "#111111" }, { id: "b-2", name: "B", color: "#222222" }] });
  assertEqual([box.palette, box.text.member], [["#111111", "#222222"], "A・B"], "v437 初期値：渡されたメンバーが複数なら、色を並べる");
  assertEqual(applyFields(defaultFrameSettings("pink"), { title: "  " }).text.title, "", "v437 初期値：空白だけの文字は入れない");
  assertEqual(initialDesignSettings("pink", { last: { frameId: "pink", ratio: "1:1", color: "#00ff00" } }).ratio, "1:1", "v437 初期値：前回と同じデザインなら比率も前回のまま");
  assertEqual([frameIdForTemplate("live-card"), frameIdForTemplate("goods-card"), frameIdForTemplate("nope")], ["live", "goods", ""], "v437 CONTRACTS A：template の名前");
  // 保存するときのアルバム・作品の情報
  assertEqual([albumForSettings(defaultFrameSettings("live")), albumForSettings(defaultFrameSettings("goods")), albumForSettings(defaultFrameSettings("pink"), { source: "seichi" }), albumForSettings(defaultFrameSettings("pink"), { fallback: "other" })], ["live", "goods", "seichi", "other"], "v437 保存：アルバムはデザイン・場面で決まる");
  assertEqual(workFieldsFromSettings(live), { date: "2026-12-04", eventName: "テスト公演", placeName: "テスト会場", liveId: "live-test", memberIds: ["test-member"] }, "v437 保存：デザインの文字から、公演名・会場・日付を作品の情報に写す（あとで探せる）");
}

// ---- 撮影日（EXIF）：日時だけを読む。位置情報は読まない ----
async function runExifTests() {
  assertEqual(parseExifDateTime("2026:12:04 18:30:05"), { date: "2026-12-04", takenAt: "2026-12-04T18:30" }, "v437 撮影日：EXIF の日時の形");
  assertEqual([parseExifDateTime("0000:00:00 00:00:00"), parseExifDateTime("2026:02:30 10:00:00"), parseExifDateTime("壊れた")], [null, null, null], "v437 撮影日：おかしな日時は使わない");
  assertEqual(readExifDateFromBytes(exifJpegBytes("2025:09:07 17:45:00")), { date: "2025-09-07", takenAt: "2025-09-07T17:45" }, "v437 撮影日：撮影日時（DateTimeOriginal）を読む（GPS の区切りがおかしくても読まない＝止まらない）");
  assertEqual(readExifDateFromBytes(exifJpegBytes("2024:01:15 09:00:00", { bigEndian: true })), { date: "2024-01-15", takenAt: "2024-01-15T09:00" }, "v437 撮影日：MM（ビッグエンディアン）も読める");
  // 【v452 photo2・本人の指示 §11「撮影日・作成日を混同しない」】ファイルの日時（IFD0 の DateTime＝書き換えた日時）は撮影日にしない（前の期待：2020-01-02）
  assertEqual(readExifDateFromBytes(exifJpegBytes("0000:00:00 00:00:00")), null, "v437→v452 撮影日：撮影日時が無ければ「分からない」（ファイルの日時 DateTime は撮影日にしない）");
  assertEqual([readExifDateFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), readExifDateFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))], [null, null], "v437 撮影日：JPEG でない・EXIF が無いときは null");
  const file = new File([exifJpegBytes("2023:10:18 18:00:00")], "a.jpg", { type: "image/jpeg" });
  assertEqual(await readPhotoTakenDate(file), { date: "2023-10-18", takenAt: "2023-10-18T18:00" }, "v437 撮影日：選んだファイルから読む");
  assertEqual(await readPhotoTakenDate(new File(["x"], "a.png", { type: "image/png" })), null, "v437 撮影日：PNG は読まない（止めない）");
  const exifSource = (await (await fetch("./js/photoExif.js")).text()).replace(/\/\/.*$/gm, "");
  assertEqual(/0x8825|GPSLatitude|latitude/i.test(exifSource), false, "v437 撮影日：位置情報（GPS）を読む処理が無い");
}

// ---- 保存：そのまま保存・タグ・まとめて変える／消す・古い作品 ----
async function runStoreTests() {
  let time = 5_000_000;
  const store = createPhotoStudioStore(createMemoryStudioBackend(), { now: () => (time += 1000) });
  const photo = async (color, hash) => ({ blob: await imageBlob(120, 90, color), thumb: await imageBlob(32, 24, color), width: 120, height: 90, thumbWidth: 32, thumbHeight: 24, hash });
  const a = (await store.addPlainPhoto({ albumId: "live", date: "2025-01-01", takenAt: "2025-01-01T10:00", tags: "#遠征 グッズ 遠征" }, await photo("#ff0000", "s-plain0001"))).work;
  assertEqual([a.kind, a.plain, a.tags, a.takenAt, a.thumbWidth], ["plain", true, ["遠征", "グッズ"], "2025-01-01T10:00", 32], "v437 保存：そのまま保存（フレームなし・タグ・撮影日）");
  const empty = (await store.addPlainPhoto({}, await photo("#00ff00", "s-plain0002"))).work;
  assertEqual([empty.title, empty.eventName, empty.date, empty.albumId, empty.tags], ["", "", "", "other", []], "v437 保存：全部空欄でも保存できる");
  const c = (await store.addPlainPhoto({ albumId: "event" }, await photo("#0000ff", "s-plain0003"))).work;
  assertEqual(await store.updateWorks([a.workId, empty.workId, "w-nai"], { albumId: "goods", favorite: true, addTags: "推し" }), 2, "v437 保存：まとめて変える（無い作品は飛ばす）");
  const moved = await store.getWork(a.workId);
  assertEqual([moved.albumId, moved.favorite, moved.tags, (await store.getWork(c.workId)).albumId], ["goods", true, ["遠征", "グッズ", "推し"], "event"], "v437 保存：まとめてアルバムへ移す・お気に入り・タグを足す");
  const story = await store.saveStory({ title: "日", items: [{ workId: a.workId }, { workId: c.workId }] });
  const removed = await store.removeWorks([a.workId, c.workId]);
  assertEqual([removed.removed, (await store.listWorks()).length, (await store.listPhotos()).length, (await store.getStory(story.storyId)).items.length], [2, 1, 1, 0], "v437 保存：まとめて消す（使われない写真も消え、ストーリーから外れる）");
  // 古い作品（v436 まで）も読める・新しい欄は空
  const oldMeta = sanitizeWorkMeta({ workId: "w-old-0001", kind: "frame", photoIds: ["ph-old-0001"], settings: { frameId: "pink" }, title: "前の作品", createdAt: 10 });
  assertEqual([oldMeta.kind, oldMeta.placeName, oldMeta.tags, oldMeta.takenAt, oldMeta.plain, oldMeta.settings.frameId], ["frame", "", [], "", false, "pink"], "v437 保存：古い作品はそのまま読める（足した欄は空）");
  assertEqual(sanitizeWorkMeta({ workId: "w-x-0001", kind: "plain", photoIds: ["ph-x-0001"], takenAt: "2026-13-99" })?.takenAt, "", "v437 保存：おかしな撮影日は空に");
  assertEqual(cleanTags(["a".repeat(30), "", "b", "b", ...Array(20).fill("c").map((x, i) => `${x}${i}`)]).length, 10, "v437 保存：タグは10個まで・同じものは1つ");
}

// ---- まとめて追加（1枚ずつ順に。失敗してもほかは続ける・同じ写真は足さない） ----
async function runImportTests() {
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const files = [new File(["a"], "1.jpg", { type: "image/jpeg" }), new File(["b"], "2.jpg", { type: "image/jpeg" }), new File(["c"], "3.jpg", { type: "image/jpeg" }), new File(["a"], "4.jpg", { type: "image/jpeg" })];
  const dates = { "1.jpg": { date: "2025-09-07", takenAt: "2025-09-07T17:00" }, "2.jpg": null, "3.jpg": { date: "2025-09-08", takenAt: "2025-09-08T12:00" } };
  let processing = 0;
  let maxProcessing = 0;
  const progress = [];
  const processPhoto = async (file) => {
    processing += 1;
    maxProcessing = Math.max(maxProcessing, processing);
    await wait(5);
    processing -= 1;
    if (file.name === "3.jpg") throw Object.assign(new Error("decode"), { code: "decode" });
    return { blob: await imageBlob(40, 30), thumb: await imageBlob(20, 15), width: 40, height: 30, thumbWidth: 20, thumbHeight: 15 };
  };
  const result = await importFilesToAlbum(files, store, { albumId: "live", eventName: "テスト公演", tags: "遠征" }, {
    processPhoto,
    readDate: async (file) => dates[file.name] ?? null,
    hash: async (file) => `s-${(await file.text()).charCodeAt(0).toString(16).padStart(8, "0")}`,
    onProgress: (step) => progress.push(step.done),
  });
  const works = await store.listWorks();
  assertEqual([result.saved.length, result.failed.length, result.skipped.length, maxProcessing], [2, 1, 1, 2], "v437 まとめて追加：同時に処理するのは2枚まで（v443 から次の1枚を重ねて処理）。1枚が失敗してもほかは保存・同じ写真は足さない");
  assertEqual(works.map((work) => [work.date, work.eventName, work.albumId, work.tags.join(",")]).sort(), [["", "テスト公演", "live", "遠征"], ["2025-09-07", "テスト公演", "live", "遠征"]], "v437 まとめて追加：撮影日は写真ごと（同じ日を全部に入れない）・まとめた情報は全部に");
  assertEqual([progress[0], progress.at(-1)], [0, 4], "v437 まとめて追加：進み具合を知らせる");
  assertEqual(importResultText(result).includes("1件は保存できませんでした"), true, "v437 まとめて追加：失敗した数を知らせる");
  // 容量が足りなくなったら止める（保存できた分は残る）
  const backend = createMemoryStudioBackend();
  const small = createPhotoStudioStore(backend);
  let calls = 0;
  // この偽物は「2回目の処理」で容量不足にする。重ねる処理では2回目が1枚目の保存より前に来るため、ここは1枚ずつ（overlap: false）で確かめる。
  // 重ねる処理のときの容量不足は tests/photoTechV443.test.js で確かめている（容量不足は保存のときに起き、保存は1枚ずつ順のまま）。
  const stopped = await importFilesToAlbum(files.slice(0, 3), small, {}, {
    overlap: false,
    processPhoto: async () => {
      calls += 1;
      if (calls === 2) backend.failWrites = 1;
      return { blob: await imageBlob(40, 30), thumb: await imageBlob(20, 15), width: 40, height: 30, thumbWidth: 20, thumbHeight: 15 };
    },
    readDate: async () => null,
    hash: async () => "",
  });
  assertEqual([stopped.saved.length, stopped.failed.length, stopped.stopped, (await small.listWorks()).length], [1, 1, true, 1], "v437 まとめて追加：容量不足で止める（保存できた分は残る）");
  assertEqual([isVideoFile({ type: "video/mp4" }), isVideoFile({ type: "", name: "a.MOV" }), isVideoFile({ type: "image/jpeg" })], [true, true, false], "v437 まとめて追加：動画の見分け");
}

// ---- アルバムの振り返り・探す ----
function runAlbumHelperTests() {
  const work = (id, fields) => ({ workId: id, updatedAt: Number(id.slice(2)), createdAt: new Date(2026, 0, 1).getTime(), tags: [], ...fields });
  const works = [
    work("w-1", { date: "2025-09-07", eventName: "ツアーA", tags: ["遠征"] }),
    work("w-2", { date: "", takenAt: "2025-09-08T10:00", eventName: "ツアーA" }),
    work("w-3", { date: "2025-10-01", placeName: "海辺" }),
    work("w-4", { date: "" }),
  ];
  assertEqual([workDay(works[0]), workDay(works[1]), workDay(works[3])], ["2025-09-07", "2025-09-08", "2026-01-01"], "v437 アルバム：日付 → 撮影日 → 保存した日");
  assertEqual(groupWorks(works, "month").map((group) => [group.title, group.works.length]), [["2026年1月", 1], ["2025年10月", 1], ["2025年9月", 2]], "v437 アルバム：月ごと（新しい月が上）");
  assertEqual(groupWorks(works, "event").map((group) => group.title), ["ツアーA", "公演・イベントの名前なし"], "v437 アルバム：公演ごと（名前なしは最後）");
  assertEqual(groupWorks(works, "place")[0].title, "海辺", "v437 アルバム：場所ごと");
  assertEqual([matchesQuery(works[0], "#遠征"), matchesQuery(works[0], "ツアー 遠征"), matchesQuery(works[2], "ツアー")], [true, true, false], "v437 アルバム：タグ・公演名で探す（言葉はすべて含むもの）");
}

// ---- 編集の画面：文字の欄・推しメン・プレビューを押す・最初に戻す ----
async function runEditorTests() {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;width:390px;opacity:0;pointer-events:none";
  document.body.append(host);
  let resetCalls = 0;
  const editor = createFrameEditor(solidImage(800, 600), {
    idPrefix: "t437",
    settings: defaultFrameSettings("live", { date: "2024-09-07" }),
    designs: [{ frameId: "live", badge: "おすすめ" }, { frameId: "pink", badge: "前回" }, { frameId: "film", badge: "" }],
    onReset: () => {
      resetCalls += 1;
      return defaultFrameSettings("pink", { date: "2024-09-07" });
    },
  });
  host.append(editor.element);
  editor.renderNowForTest();
  assertEqual([...editor.element.querySelectorAll(".pfe-frame")].map((button) => button.dataset.frame), ["live", "pink", "film"], "v437 編集：デザインの並びは呼んだ側が決める");
  assertEqual([...editor.element.querySelectorAll(".pfe-frame-badge")].map((badge) => badge.textContent), ["おすすめ", "前回"], "v437 編集：おすすめ・前回の印");
  assertEqual([editor.element.querySelector("#t437-text").hidden, editor.element.querySelector("#t437-more").hidden], [true, true], "v437 編集：文字の欄も細かい設定も最初は閉じている");
  assertEqual(editor.element.querySelector("#t437-text-toggle").textContent.includes("公演・日付を入れる"), true, "v437 編集：ライブ参戦記念は［公演・日付を入れる］");
  // プレビューの文字の欄を押すと、文字の欄が開く
  const canvas = editor.element.querySelector("#t437-canvas");
  const rect = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rect.left + rect.width * 0.3, clientY: rect.top + rect.height * 0.93 }));
  assertEqual(editor.element.querySelector("#t437-text").hidden, false, "v437 編集：プレビューの文字の所を押すと、文字の欄が開く");
  const fieldIds = [...editor.element.querySelectorAll("#t437-text input, #t437-text textarea, #t437-text select")].map((input) => input.id);
  assertEqual(["t437-live-pick", "t437-text-title", "t437-text-place", "t437-text-date", "t437-text-note"].every((id) => fieldIds.includes(id)), true, "v437 編集：公演から選ぶ・公演名・会場・参戦日・感想の欄");
  const title = editor.element.querySelector("#t437-text-title");
  title.value = "ツアーファイナル";
  title.dispatchEvent(new Event("input"));
  assertEqual(editor.getSettings().text.title, "ツアーファイナル", "v437 編集：公演名を入れるとすぐ変わる");
  // 写真の所を押すと［もっと調整］（写真の位置・大きさ）
  canvas.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rect.left + rect.width * 0.5, clientY: rect.top + rect.height * 0.35 }));
  assertEqual([editor.element.querySelector("#t437-more").hidden, Boolean(editor.element.querySelector("#t437-crop-section"))], [false, true], "v437 編集：写真の所を押すと「写真の位置・大きさ」を開く");
  assertEqual([...editor.element.querySelectorAll("#t437-ratio [role=radio] b")].map((b) => b.textContent), ["元の比率", "ストーリー", "投稿", "正方形", "横長"], "v437 編集：比率は用途で選ぶ");
  editor.element.querySelector('#t437-ratio [data-value="9:16"]').click();
  assertEqual(editor.getSettings().ratio, "9:16", "v437 編集：ストーリー（9:16）にするとすぐ変わる");
  editor.element.querySelector("#t437-reset").click();
  assertEqual([resetCalls, editor.getSettings().frameId, editor.getSettings().ratio], [1, "pink", "original"], "v437 編集：［最初の設定に戻す］");
  editor.undo();
  assertEqual(editor.getSettings().ratio, "9:16", "v437 編集：戻したあとも［戻す］で元に戻せる");
  // 推しメン：複数を選ぶと色が並ぶ・全員で箱推し
  const members = [{ id: "m-a", name: "A", color: "#ff0000" }, { id: "m-b", name: "B", color: "#00ff00" }, { id: "m-c", name: "C", color: "#0000ff" }];
  const two = applyMembersToSettings(defaultFrameSettings("oshicard"), members.slice(0, 2), members);
  const everyone = applyMembersToSettings(defaultFrameSettings("oshicard"), members, members);
  assertEqual([two.palette, two.text.member, two.memberId, everyone.text.member], [["#ff0000", "#00ff00"], "A・B", "m-a", "箱推し"], "v437 編集：複数のメンバー・箱推し");
  assertEqual(textFieldSpec("seichi").fields.map(([key]) => key), ["title", "sub", "date", "note"], "v437 編集：聖地巡礼の記念は場所・曲や作品・訪問日・メモ");
  // その日の公演（押すと入る。参加したと勝手に記録しない）
  const events = [{ id: "e1", startDate: "2024-09-07", endDate: "2024-09-08", venues: [{ name: "会場", date: "2024-09-07" }] }, { id: "e2", startDate: "2025-01-01", endDate: "2025-01-01", venues: [] }];
  assertEqual([liveEventsOnDate(events, "2024-09-08").map((event) => event.id), liveEventsOnDate(events, "2024-10-01").length, liveEventsOnDate(events, "").length], [["e1"], 0, 0], "v437 編集：その日にあった公演を見つける");
  editor.destroy();
  host.remove();
}

// ---- 画面：トップ・CONTRACTS A・全画面・まとめて整理 ----
async function runScreenTests() {
  const restore = stashKeys();
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const screens = [];
  let listener = null;
  let seichiWrites = 0;
  const seichiBlob = await imageBlob(300, 400, "#3366cc");
  const ctx = {
    elements,
    store,
    navigate: (name) => {
      screens.push(name);
      listener?.(name);
    },
    onScreenChange: (fn) => (listener = fn),
    loadSeichiPhotoStore: async () => ({
      getSharedSeichiPhotoStore: async () => ({
        get: async (id) => (id === "p-seichi-1" ? { photoId: id, spotId: "spot-test", date: "2025-08-01", blob: seichiBlob, thumb: seichiBlob, thumbWidth: 300, thumbHeight: 400 } : null),
        list: async () => [],
        add: () => {
          seichiWrites += 1;
          throw new Error("書いてはいけない");
        },
      }),
    }),
  };
  initPhotoStudioScreen(ctx);
  try {
    // トップ（【v441】「残す・飾る・楽しむ」）：入口は アルバム・追加・飾る・再生。大きな完成例は「飾る」の画面へ（毎回画面の半分を取らない）
    openPhotoStudioScreen("top", {}, { from: "start" });
    assertEqual([elements.content.querySelector("#ps-take-photo")?.getAttribute("capture"), Boolean(elements.content.querySelector("#ps-home-album-open")), elements.content.querySelectorAll("#ps-open-album").length, Boolean(elements.content.querySelector("#ps-showcase")), Boolean(elements.content.querySelector("#ps-concept")?.textContent.includes("残して・飾って・楽しむ"))], ["environment", true, 0, false, true], "v437→v441 トップ：写真を撮る・思い出アルバム（入口は1つ）・コンセプト。完成例はトップに出さない");
    // 初めての人への案内：v441 は空のときの説明（保存のしかた・再生できるようになること）。案内の箱は出さない
    await waitFor(() => elements.content.querySelector("#ps-hub-play-empty"), 3000);
    assertEqual([Boolean(elements.content.querySelector("#ps-hub-keep-empty")), Boolean(elements.content.querySelector("#ps-first-tip"))], [true, false], "v437→v441 トップ：初めての人には、入口の中に短い説明（案内の箱は出さない）");
    openPhotoStudioScreen("decorateHome", {}, { from: "start" });
    const pick = elements.content.querySelector("#ps-pick-photo");
    assertEqual([pick.type, pick.multiple, /image\//.test(pick.accept), Boolean(elements.content.querySelector("#ps-decorate-from-album")), Boolean(elements.content.querySelector("#ps-decorate-take-photo"))], ["file", true, true, true, true], "v437→v441 飾る：①写真・動画を選んで飾る（複数可）②アルバムから選ぶ ③写真を撮る");
    assertEqual(elements.content.querySelectorAll("#ps-showcase .ps-showcase-slide").length, SHOWCASE.length, "v437→v441 飾る：完成例を横に並べる");
    await waitFor(() => elements.content.querySelector('#ps-showcase .ps-showcase-slide[data-ready="1"]'));
    assertEqual(elements.content.querySelector('#ps-showcase .ps-showcase-slide[data-ready="1"] canvas').width > 300, true, "v437→v441 飾る：完成例は大きく描く");

    // CONTRACTS A：ライブの情報から「ライブ参戦記念」を入力済みで開く → 写真を選ぶ → すぐ完成 → ［保存］1回 → ［戻る］で呼んだ画面へ
    assertEqual(normalizeOpen("create", { source: "evil", template: "nope", photo: { kind: "x" }, fields: null }), { mode: "create", args: { source: "home", template: null, fields: {}, photo: null } }, "v437 CONTRACTS A：おかしな値は使わない");
    openPhotoStudioScreen("create", { source: "live", template: "live-card", fields: { liveTitle: "テスト公演", venue: "テスト会場", date: "2024-09-07", liveId: "live-test" } }, { from: "liveHistory" });
    assertEqual([getPhotoStudioUiStateForTest().stack, elements.title.textContent], [["create"], "ライブの思い出を残す"], "v437 CONTRACTS A：写真を選ぶ画面（スタジオのトップを下に置かない）");
    const createInput = elements.content.querySelector("#ps-create-pick");
    const transfer = new DataTransfer();
    transfer.items.add(new File([await imageBlob(900, 600, "#202020")], "live.jpg", { type: "image/jpeg" }));
    createInput.files = transfer.files;
    createInput.dispatchEvent(new Event("change"));
    await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
    const settings = getPhotoStudioUiStateForTest().editor.getSettings();
    assertEqual([settings.frameId, settings.text.title, settings.text.place, settings.text.date, settings.ref.liveId], ["live", "テスト公演", "テスト会場", "2024-09-07", "live-test"], "v437 CONTRACTS A：選んだらすぐ、入力済みのライブ参戦記念");
    assertEqual(elements.content.querySelector("#ps-editor > .ps-save-bar #ps-save-album") !== null, true, "v437 編集：［保存］は編集の画面の下に貼り付く帯の中");
    elements.content.querySelector("#ps-save-album").click();
    await waitFor(() => elements.content.querySelector("#ps-saved"));
    const saved = (await store.listWorks())[0];
    assertEqual([saved.eventName, saved.placeName, saved.date, saved.albumId, saved.liveId], ["テスト公演", "テスト会場", "2024-09-07", "live", "live-test"], "v437 CONTRACTS A：［保存］1回で、公演名・会場・日付も作品の情報に（あとで探せる）");
    // 【v438】［戻る］は、まず保存の完了の欄を閉じる（編集の画面に戻る）→ もう一度で呼んだ画面へ
    goBackInPhotoStudio();
    assertEqual([elements.content.querySelector("#ps-saved"), getPhotoStudioUiStateForTest().stack.at(-1)], [null, "decorate"], "v438 保存：［戻る］はまず完了の欄を閉じる");
    goBackInPhotoStudio();
    assertEqual([screens.at(-1), getPhotoStudioUiStateForTest().stack.length], ["liveHistory", 0], "v437 CONTRACTS A：［戻る］で呼んだ画面へ帰る");

    // CONTRACTS A：聖地巡礼の写真（読むだけ）→ 聖地巡礼の記念をすぐ出す
    openPhotoStudioScreen("create", { source: "seichi", template: "seichi-card", photo: { kind: "seichi-photo", id: "p-seichi-1" }, fields: { placeName: "テストの海", workTitle: "テスト曲" } }, { from: "seichiSpot" });
    await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
    const seichi = getPhotoStudioUiStateForTest().editor.getSettings();
    assertEqual([seichi.frameId, seichi.text.title, seichi.text.sub, seichi.text.date, seichi.ref.spotId, seichiWrites], ["seichi", "テストの海", "テスト曲", "2025-08-01", "spot-test", 0], "v437 CONTRACTS A：聖地巡礼の写真は読むだけで、場所・作品・訪問日の入った記念カード");
    goBackInPhotoStudio({ force: true });
    assertEqual(screens.at(-1), "seichiSpot", "v437 CONTRACTS A：聖地から開いたら聖地へ戻る");
    // 古い呼び方もそのまま
    openPhotoStudioScreen("album", {}, { from: "start" });
    assertEqual(getPhotoStudioUiStateForTest().stack, ["top", "album"], "v437 CONTRACTS A：古い呼び方（album など）も今までどおり");

    // アルバム：全画面で見る（前後へ・お気に入り・［戻る］で閉じる）
    const add = async (color, hash, fields) => (await store.addPlainPhoto(fields, { blob: await imageBlob(200, 150, color), thumb: await imageBlob(40, 30, color), width: 200, height: 150, thumbWidth: 40, thumbHeight: 30, hash })).work;
    await add("#ff0000", "s-v437-0001", { date: "2025-09-07", eventName: "ツアーB" });
    await add("#00ff00", "s-v437-0002", { date: "2025-09-08" });
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => elements.content.querySelectorAll("#ps-album-grid .ps-work-tile").length === 3);
    elements.content.querySelector("#ps-album-grid .ps-work-tile").click();
    await waitFor(() => document.getElementById("ps-viewer"));
    assertEqual(document.getElementById("ps-viewer-count").textContent, "1 / 3", "v437 全画面：押した写真から");
    document.getElementById("ps-viewer-next").click();
    assertEqual(document.getElementById("ps-viewer-count").textContent, "2 / 3", "v437 全画面：次へ");
    const before = document.getElementById("ps-viewer-media").dataset.workId;
    document.getElementById("ps-viewer-fav").click();
    await waitFor(async () => false, 100);
    assertEqual((await store.getWork(before)).favorite, true, "v437 全画面：お気に入りにできる");
    goBackInPhotoStudio();
    assertEqual([document.getElementById("ps-viewer"), getPhotoStudioUiStateForTest().stack.at(-1)], [null, "album"], "v437 全画面：［戻る］はまず全画面を閉じる");

    // まとめて整理：選ぶ → アルバムへ移す → 消す（確かめてから）
    elements.content.querySelector("#ps-album-select-toggle").click();
    const tiles = [...elements.content.querySelectorAll("#ps-album-grid .ps-work-tile")];
    tiles[0].click();
    tiles[1].click();
    assertEqual(elements.content.querySelector("#ps-select-count").textContent, "2件を選んでいます", "v437 整理：選んだ数");
    // 【v441】移すは［その他］の中
    elements.content.querySelector("#ps-select-more-open").click();
    elements.content.querySelector("#ps-select-move-open").click();
    elements.content.querySelector("#ps-select-album").value = "goods";
    elements.content.querySelector("#ps-select-move").click();
    await waitFor(() => elements.content.querySelector("#ps-album-message .is-ok"));
    assertEqual((await store.listWorks()).filter((work) => work.albumId === "goods").length, 2, "v437 整理：まとめてアルバムへ移す");
    elements.content.querySelector("#ps-album-select-toggle").click();
    [...elements.content.querySelectorAll("#ps-album-grid .ps-work-tile")].slice(0, 2).forEach((tile) => tile.click());
    elements.content.querySelector("#ps-select-delete").click();
    assertEqual([(await store.listWorks()).length, Boolean(document.getElementById("ps-select-delete-confirm"))], [3, true], "v437 整理：消す前に確かめる");
    document.getElementById("ps-select-delete-yes").click();
    await waitFor(() => elements.content.querySelector("#ps-album-message .is-ok")?.textContent.includes("消しました"));
    assertEqual((await store.listWorks()).length, 1, "v437 整理：確かめてから、まとめて消す");

    // そのまま保存した写真の画面：［この写真を飾る］は新しい作品（そのままの写真は残る）
    const plain = (await store.listWorks()).find((work) => work.kind === "plain") ?? (await add("#0000ff", "s-v437-0003", {}));
    openPhotoStudioScreen("work", { workId: plain.workId }, { from: "photoStudio" });
    await waitFor(() => elements.content.querySelector("#ps-work-decorate"));
    elements.content.querySelector("#ps-work-decorate").click();
    await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
    elements.content.querySelector("#ps-save-album").click();
    await waitFor(() => elements.content.querySelector("#ps-saved"));
    const after = await store.listWorks();
    assertEqual([after.some((work) => work.workId === plain.workId), after.filter((work) => work.kind === "frame").length >= 1, (await store.listPhotos()).length], [true, true, after.reduce((set, work) => new Set([...set, ...work.photoIds]), new Set()).size], "v437 そのまま保存：飾ると新しい作品（元のそのままの写真は残る・写真は二重に持たない）");
  } finally {
    closeWorkViewer();
    document.getElementById("ps-select-delete-confirm")?.remove();
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
    restore();
  }
}

// ---- 見本の写真（完成例）・出典 ----
async function runShowcaseTests() {
  const files = new Set(listSamples().map((item) => item.file.split("/").pop()));
  assertEqual(SHOWCASE.every((item) => item.photos.every((name) => files.has(name))), true, "v437 完成例：使う写真はどれもアプリの中の見本（出典つき）");
  assertEqual(listSamples().every((item) => /^(CC0|Public domain)/.test(item.license)), true, "v437 完成例：見本の写真は CC0・パブリックドメインだけ");
  const credits = creditsBlock().textContent;
  assertEqual(["Yvette de Wit", "Raphael Schaller", "tak1701d", "縮小・フレームを付けて表示"].every((text) => credits.includes(text)), true, "v437 完成例：足した写真の作者・改変（縮小）を出典に書く");
  const oshi = { id: "x-y", name: "テスト推し", color: "#00aaff" };
  const live = showcaseSettings(SHOWCASE[0], { oshi });
  assertEqual([live.text.member, live.color], ["テスト推し", "#00aaff"], "v437 完成例：推しメンを登録していれば、その人の名前と色で見せる");
  assertEqual(showcaseSettings(SHOWCASE[1], { oshi: null }).text.member, "わたしの推し", "v437 完成例：推しメンが無くても完成した形で見せる");
  const layout = computeFrameLayout(live, { width: 720, height: 480 });
  assertEqual(layout.textBox !== null, true, "v437 完成例：文字の欄がある");
}

export async function runPhotoStudioV437Tests() {
  await runPurposeDesignTests();
  runDesignChoiceTests();
  await runExifTests();
  await runStoreTests();
  await runImportTests();
  runAlbumHelperTests();
  await runEditorTests();
  await runScreenTests();
  await runShowcaseTests();
}
