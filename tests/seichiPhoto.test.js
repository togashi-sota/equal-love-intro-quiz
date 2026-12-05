// 【2026-12-03新設・第2段階】聖地巡礼モード：写真再現・巡礼アルバム・写真の共有・バックアップと復元のテスト。
// 画像は、テストの中で canvas に描いた見本（図形と文字だけ）を使う。実在の写真・公式の写真は使わない。
// 撮影データ（EXIF）は、テストの中で作った「位置情報らしい文字」を入れた区切り（APP1）で確かめる。
// 本物の IndexedDB は、テスト用の別の名前のデータベースで確かめ、最後に消す（アプリの写真には触れない）。
// 共有・ダウンロードは、にせものの navigator で確かめる（本当には送らない・保存しない）。
import {
  fitWithin,
  checkImageFile,
  decodeImage,
  processPhotoFile,
  listJpegSegments,
  hasJpegMetadata,
  stripJpegMetadata,
  isCleanJpeg,
  formatBytes,
  SeichiPhotoError,
  STORE_MAX_EDGE,
  THUMB_MAX_EDGE,
} from "../js/seichiPhotoImage.js";
import {
  createSeichiPhotoStore,
  createMemoryPhotoBackend,
  openIndexedDbPhotoBackend,
  sanitizePhotoMeta,
  PHOTO_PRESENCE_KEY as STORE_PRESENCE_KEY,
  PHOTO_MEMO_MAX_LENGTH,
} from "../js/seichiPhotoStore.js";
import { buildBackupBlob, readBackupFile, previewBackupFile, restoreBackupFile, backupFileName, BACKUP_FORMAT } from "../js/seichiPhotoBackup.js";
import { buildPhotoShareText, preparePhotoShareFile, sharePhotoFile, canShareFile, SHARE_PHOTO_FILE_NAME } from "../js/seichiPhotoShare.js";
import { initSeichiPhotoEntry, countSeichiPhotos, openPhotoMode, PHOTO_PRESENCE_KEY as ENTRY_PRESENCE_KEY } from "../js/seichiPhotoEntry.js";
import { initSeichiPhotoScreen, openSeichiPhoto, goBackInSeichiPhoto, getSeichiPhotoUiStateForTest } from "../js/seichiPhotoScreen.js";
import { hasSeichiPhotoFeature, getSeichiPhotoFeature, resetSeichiPhotoFeatureForTest, onSeichiPhotosChanged } from "../js/seichiPhotoHooks.js";
import { createSeichiStore, createMemoryStorage } from "../js/seichiStore.js";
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
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

// ---- テスト用の画像（canvas に図形と文字を描くだけ） ----
async function makeDummyImage(width, height, { type = "image/jpeg", hue = 330, label = "TEST" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${hue}, 80%, 85%)`);
  gradient.addColorStop(1, `hsl(${(hue + 60) % 360}, 70%, 60%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "rgba(255,255,255,0.8)";
  context.fillRect(width * 0.1, height * 0.55, width * 0.8, height * 0.08);
  context.fillStyle = "#4a2e42";
  context.font = `${Math.round(height / 8)}px sans-serif`;
  context.fillText(label, width * 0.1, height * 0.4);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
  canvas.width = 0;
  return blob;
}

// テスト用の「撮影データ」：位置情報らしい文字を入れた Exif（APP1）と、コメント（COM）を、JPEG の先頭の後ろに入れる
const FAKE_GPS_TEXT = "GPS 35.6895N 139.6917E 2026:12:03 10:00:00 iPhone";
function exifSegment() {
  const text = new TextEncoder().encode(FAKE_GPS_TEXT);
  // "Exif\0\0" ＋ TIFF の見出し（MM・42・最初の IFD は 8 バイト目）＋ 項目0個の IFD ＋ 次の IFD なし ＋ 位置情報らしい文字
  const payload = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, ...text]);
  const length = payload.length + 2;
  return new Uint8Array([0xff, 0xe1, length >> 8, length & 0xff, ...payload]);
}
function commentSegment() {
  const text = new TextEncoder().encode("location: secret");
  const length = text.length + 2;
  return new Uint8Array([0xff, 0xfe, length >> 8, length & 0xff, ...text]);
}
async function withFakeExif(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const exif = exifSegment();
  const comment = commentSegment();
  const out = new Uint8Array(bytes.length + exif.length + comment.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(exif, 2);
  out.set(comment, 2 + exif.length);
  out.set(bytes.subarray(2), 2 + exif.length + comment.length);
  return new Blob([out], { type: "image/jpeg" });
}
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());
const containsText = (bytes, text) => new TextDecoder("latin1").decode(bytes).includes(text);

// ======================================================================
async function runImageTests() {
  console.log("--- 聖地巡礼（写真）：画像の処理・撮影データを消す ---");
  assertEqual([fitWithin(4032, 3024, 2048), fitWithin(1000, 3000, 320), fitWithin(800, 600, 2048)], [{ width: 2048, height: 1536 }, { width: 107, height: 320 }, { width: 800, height: 600 }], "長い辺を上限までに小さくする（縦横比はそのまま・大きくはしない）");
  assertEqual(
    [checkImageFile(new File(["a"], "memo.txt", { type: "text/plain" })).code, checkImageFile(new File([], "a.jpg", { type: "image/jpeg" })).code, checkImageFile({ size: 70 * 1024 * 1024, type: "image/jpeg" }).code, checkImageFile(new File(["x"], "IMG_0001.HEIC", { type: "" })).heic],
    ["not-image", "decode", "too-large", true],
    "読む前の確認：画像でない・空・大きすぎる（60MB 超）・HEIC（名前で分かる）",
  );

  const plain = await makeDummyImage(3000, 1500, { label: "SEICHI" });
  const tagged = await withFakeExif(plain);
  const taggedBytes = await bytesOf(tagged);
  assertEqual([hasJpegMetadata(taggedBytes), containsText(taggedBytes, "35.6895"), listJpegSegments(taggedBytes).some((segment) => segment.label === "Exif")], [true, true, true], "（前提）テスト用の画像に撮影データ（Exif の位置情報らしい文字・コメント）が入っている");
  const stripped = stripJpegMetadata(taggedBytes);
  assertEqual([hasJpegMetadata(stripped), containsText(stripped, "35.6895"), containsText(stripped, "location: secret"), stripped.length < taggedBytes.length], [false, false, false, true], "区切りの取り除き：Exif（APP1）・コメント（COM）を取り除く");
  assertEqual(listJpegSegments(stripped).some((segment) => segment.label === "APP0"), true, "JFIF（APP0）の基本の情報は残す");
  const decodedStripped = await decodeImage(new Blob([stripped], { type: "image/jpeg" }));
  assertEqual([decodedStripped.width, decodedStripped.height], [3000, 1500], "取り除いたあとも画像として読める");
  decodedStripped.release();

  const processed = await processPhotoFile(new File([tagged], "IMG_0001.JPG", { type: "image/jpeg" }));
  const mainBytes = await bytesOf(processed.blob);
  const thumbBytes = await bytesOf(processed.thumb);
  assertEqual([processed.width, processed.height, processed.thumbWidth, processed.thumbHeight], [STORE_MAX_EDGE, 1024, THUMB_MAX_EDGE, 160], "保存用は長い辺 2048px、一覧用は 320px に小さくする");
  assertEqual([hasJpegMetadata(mainBytes), hasJpegMetadata(thumbBytes), containsText(mainBytes, "35.6895"), containsText(thumbBytes, "35.6895"), await isCleanJpeg(processed.blob)], [false, false, false, false, true], "描き直した写真には撮影データ（位置情報など）が入らない");
  assertEqual([processed.blob.type, processed.thumb.size < processed.blob.size], ["image/jpeg", true], "保存用・一覧用とも JPEG（一覧用の方が小さい）");

  const png = await makeDummyImage(640, 960, { type: "image/png", hue: 200 });
  const fromPng = await processPhotoFile(new File([png], "screenshot.png", { type: "image/png" }));
  assertEqual([fromPng.width, fromPng.height, fromPng.blob.type], [640, 960, "image/jpeg"], "PNG（縦長）も読める（小さい画像は大きくしない・JPEG にする）");

  let error = null;
  try {
    await processPhotoFile(new File([new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 5])], "broken.jpg", { type: "image/jpeg" }));
  } catch (caught) {
    error = caught;
  }
  assertEqual([error instanceof SeichiPhotoError, error?.code], [true, "decode"], "壊れた画像は分かりやすい案内（decode）にする（アプリは落ちない）");
  assertEqual([formatBytes(1500), formatBytes(2.5 * 1024 * 1024)], ["約1KB", "約2.5MB"], "大きさの表示");
}

// ======================================================================
async function makeImages(width = 800, height = 600, hue = 330) {
  return processPhotoFile(new File([await makeDummyImage(width, height, { hue })], "dummy.jpg", { type: "image/jpeg" }));
}

async function runStoreTests() {
  console.log("--- 聖地巡礼（写真）：写真の保存（この端末の中だけ） ---");
  const presence = createMemoryStorage();
  let notified = 0;
  const unsubscribe = onSeichiPhotosChanged(() => (notified += 1));
  let time = 1_700_000_000_000;
  const store = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: presence, now: () => (time += 1000) });
  const images = await makeImages();
  assertEqual([await store.count("nippon-budokan"), presence.getItem(STORE_PRESENCE_KEY)], [0, null], "初めは0枚・「写真がある」の印も無い");
  const first = await store.add({ spotId: "nippon-budokan", visitId: "v-abc123", date: "2026-05-01", memo: "1回目", lat: 35.69, lng: 139.75, fileName: "IMG_0001.JPG" }, images);
  const second = await store.add({ spotId: "nippon-budokan", visitId: null, date: "2026-06-01", memo: "あ".repeat(PHOTO_MEMO_MAX_LENGTH + 20) }, images);
  await store.add({ spotId: "tokyo-dome", visitId: null, date: "2026-04-01", memo: "" }, images);
  assertEqual([await store.count("nippon-budokan"), await store.countAll(), presence.getItem(STORE_PRESENCE_KEY), notified >= 3], [2, 3, "1", true], "保存すると数が増え、「写真がある」の印を書き、変化を知らせる");
  assertEqual(["lat" in first, "lng" in first, "fileName" in first, first.type, first.visitId], [false, false, false, "image/jpeg", "v-abc123"], "位置情報・元のファイル名は保存しない（訪問の記録とは visitId でつなぐ）");
  assertEqual(second.memo.length, PHOTO_MEMO_MAX_LENGTH, `メモは${PHOTO_MEMO_MAX_LENGTH}文字まで`);
  assertEqual((await store.list({ spotId: "nippon-budokan" })).map((photo) => photo.photoId), [second.photoId, first.photoId], "場所ごとの一覧（新しい訪問日から）");
  const updated = await store.update(first.photoId, { date: "2026-05-02", memo: "直したメモ", visitId: null });
  assertEqual([updated.date, updated.memo, updated.visitId], ["2026-05-02", "直したメモ", null], "日付・メモ・つなぎを直す");
  const replaced = await store.replaceImage(first.photoId, await makeImages(600, 900, 120));
  assertEqual([replaced.width, replaced.height, replaced.memo, replaced.photoId], [600, 900, "直したメモ", first.photoId], "写真を入れ替える（メモ・id はそのまま）");
  assertEqual(await store.addRestored({ ...sanitizePhotoMeta(first), memo: "上書きしようとした" }, images), "skipped", "復元：同じ写真（photoId）は足さない");
  assertEqual((await store.get(first.photoId)).memo, "直したメモ", "復元で今の写真を上書きしない");
  let invalid = null;
  try {
    await store.add({ spotId: "BAD ID", date: "2026-01-01" }, images);
  } catch (error) {
    invalid = error.code;
  }
  assertEqual(invalid, "invalid", "形の正しくない写真は保存しない");
  for (const photo of await store.list()) await store.remove(photo.photoId);
  assertEqual([await store.countAll(), presence.getItem(STORE_PRESENCE_KEY)], [0, null], "全部消すと「写真がある」の印も消す");

  // 容量がいっぱい（QuotaExceededError）
  const fullBackend = createMemoryPhotoBackend();
  fullBackend.put = async () => {
    throw new DOMException("いっぱい", "QuotaExceededError");
  };
  const fullStore = createSeichiPhotoStore(fullBackend, { presenceStorage: createMemoryStorage() });
  let quota = null;
  try {
    await fullStore.add({ spotId: "tokyo-dome", date: "2026-01-01" }, images);
  } catch (error) {
    quota = error.code;
  }
  assertEqual([quota, await fullStore.countAll()], ["quota", 0], "容量がいっぱいなら quota の案内（途中の写真を残さない）");
  unsubscribe();

  // 本物の IndexedDB（テスト用の別の名前。最後に消す）
  const dbName = `equalLoveSeichiPhotos-test-${Date.now().toString(36)}`;
  const backend = await openIndexedDbPhotoBackend({ dbName });
  assertEqual(Boolean(backend?.persistent), true, "IndexedDB を開ける（テスト用のデータベース）");
  if (backend) {
    const idbStore = createSeichiPhotoStore(backend, { presenceStorage: createMemoryStorage() });
    const saved = await idbStore.add({ spotId: "yokohama-stadium", visitId: null, date: "2026-07-07", memo: "IndexedDB" }, images);
    const again = await idbStore.get(saved.photoId);
    assertEqual([await idbStore.count("yokohama-stadium"), again.memo, again.blob instanceof Blob, again.blob.size === images.blob.size], [1, "IndexedDB", true, true], "IndexedDB に保存して読み直せる（画像は Blob のまま）");
    await idbStore.remove(saved.photoId);
    assertEqual(await idbStore.countAll(), 0, "IndexedDB から消せる");
    backend.close();
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(dbName);
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });
  }
}

// ======================================================================
async function runBackupTests() {
  console.log("--- 聖地巡礼（写真）：バックアップと復元（上書きしない） ---");
  assertEqual(/^equal-love-seichi-backup-\d{8}\.json$/.test(backupFileName(new Date("2026-12-03T00:00:00Z"))), true, "ファイル名は日付だけ（名前・場所を入れない）");
  // 端末A：記録と写真
  let time = 1_700_000_000_000;
  const recordsA = createSeichiStore(createMemoryStorage(), { now: () => (time += 1000) });
  recordsA.setWished("tokyo-dome", true);
  const visit1 = recordsA.addVisit("nippon-budokan", { date: "2026-05-01", memo: "日本語のメモ：武道館に行った🎤" });
  recordsA.addVisit("tokyo-dome", { date: "2026-06-01", method: "gps" });
  recordsA.saveRoute({ name: "東京めぐり", spotIds: ["nippon-budokan", "tokyo-dome"] });
  const photosA = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const photo1 = await photosA.add({ spotId: "nippon-budokan", visitId: visit1.visitId, date: "2026-05-01", memo: "写真1のメモ" }, await makeImages(800, 600, 330));
  const photo2 = await photosA.add({ spotId: "tokyo-dome", visitId: null, date: "2026-06-01", memo: "写真2" }, await makeImages(600, 800, 30));
  const built = await buildBackupBlob({ records: recordsA.snapshot(), photos: await photosA.list(), now: new Date("2026-12-03T01:00:00Z") });
  const text = await built.blob.text();
  const parsed = JSON.parse(text);
  assertEqual([parsed.format, parsed.version, parsed.photos.length, parsed.records.visits.length, built.photoCount], [BACKUP_FORMAT, 1, 2, 2, 2], "ファイル全体が正しい JSON（記録と写真2枚）");
  assertEqual([text.split("\n").length >= 4, /"lat"|"lng"|latitude/.test(text)], [true, false], "写真は1枚ずつ1行（少しずつ読める）・位置情報は入らない");

  // 端末B：同じ訪問の記録（メモが違う）と、同じ写真（メモが違う）がすでにある
  const recordsB = createSeichiStore(createMemoryStorage());
  recordsB.mergeFrom({ visits: [{ ...visit1, memo: "端末Bのメモ" }] });
  const photosB = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  await photosB.addRestored({ ...sanitizePhotoMeta(photo1), memo: "端末Bの写真のメモ" }, await makeImages(320, 240, 90));
  const file = new File([built.blob], "backup.json", { type: "application/json" });
  // 少しずつ読む（日本語の文字・絵文字の途中で切れても読めるよう、わざと小さく切る）
  const preview = await previewBackupFile(file, { seichiStore: recordsB, existingPhotoIds: new Set([photo1.photoId]), chunkBytes: 97 });
  assertEqual([preview.visits, preview.duplicateVisits, preview.wish, preview.routes, preview.photos, preview.duplicatePhotos, preview.invalidPhotos], [2, 1, 1, 1, 2, 1, 0], "復元の前の確認：件数と、この端末との重なり");
  const beforeCount = await photosB.countAll();
  const result = await restoreBackupFile(file, { seichiStore: recordsB, photoStore: photosB, makeImages: (blob) => processPhotoFile(blob), chunkBytes: 131 });
  assertEqual([result.records.added.visits, result.records.skipped.visits, result.records.added.wish, result.records.added.routes, result.photos.added, result.photos.skipped, result.photos.failed, result.photos.stopped], [1, 1, 1, 1, 1, 1, 0, null], "復元：足すだけ（同じ記録・写真は飛ばす）");
  assertEqual([recordsB.visitsOf("nippon-budokan").find((visit) => visit.visitId === visit1.visitId).memo, (await photosB.get(photo1.photoId)).memo], ["端末Bのメモ", "端末Bの写真のメモ"], "復元で今の端末の記録・写真を上書きしない");
  const restored2 = await photosB.get(photo2.photoId);
  assertEqual([await photosB.countAll(), beforeCount, restored2.memo, restored2.thumb instanceof Blob, restored2.width, restored2.height], [2, 1, "写真2", true, 600, 800], "足した写真は一覧用の画像も作り直す（日付・メモはそのまま）");
  assertEqual(recordsB.visitsOf("nippon-budokan").length, 1, "（念のため）同じ訪問を2つにしない");
  // 文字の途中で切れても、日本語・絵文字のメモが壊れない
  const recordsC = createSeichiStore(createMemoryStorage());
  await restoreBackupFile(file, { seichiStore: recordsC, photoStore: createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() }), makeImages: (blob) => processPhotoFile(blob), chunkBytes: 5 });
  assertEqual(recordsC.visitsOf("nippon-budokan")[0]?.memo, "日本語のメモ：武道館に行った🎤", "小さく切って読んでも、日本語・絵文字のメモが壊れない");

  // 1行ずつの形でない（ほかの道具で整形した）ファイルも、丸ごと読める
  const reformatted = new File([JSON.stringify(parsed, null, 1)], "pretty.json", { type: "application/json" });
  const whole = await readBackupFile(reformatted);
  assertEqual([whole.photoCount, whole.records.visits.length], [2, 2], "整形し直したファイルも読める（丸ごと JSON として読む）");

  // 壊れたファイル：何も書かない
  const recordsD = createSeichiStore(createMemoryStorage());
  const photosD = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const broken = new File([text.slice(0, Math.floor(text.length * 0.6))], "broken.json", { type: "application/json" });
  let brokenCode = null;
  try {
    await restoreBackupFile(broken, { seichiStore: recordsD, photoStore: photosD, makeImages: (blob) => processPhotoFile(blob) });
  } catch (error) {
    brokenCode = error.code;
  }
  assertEqual([brokenCode, recordsD.allVisits().length, await photosD.countAll()], ["broken", 0, 0], "途中で切れたファイルは読まない（記録も写真も足さない）");
  const notBackup = async (content) => {
    try {
      await readBackupFile(new File([content], "x.json"));
      return null;
    } catch (error) {
      return error.code;
    }
  };
  assertEqual([await notBackup('{"a":1}'), await notBackup("ただの文字"), await notBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 99, records: {}, photos: [] }))], ["not-backup", "not-backup", "version"], "聖地巡礼のバックアップでない・新しい版のファイルは読まない");
  const badPhoto = text.replace(/"data":"[A-Za-z0-9+/=]{8}/, '"data":"!!!!!!!!');
  const badResult = await readBackupFile(new File([badPhoto], "bad.json"));
  assertEqual([badResult.photoCount, badResult.invalidPhotos], [1, 1], "形の正しくない写真の行は足さない（数だけ知らせる）");

  // 容量が足りなくなったら止める（足した分は残る・今ある写真は消えない）
  const fullBackend = createMemoryPhotoBackend();
  const photosE = createSeichiPhotoStore(fullBackend, { presenceStorage: createMemoryStorage() });
  const keep = await photosE.add({ spotId: "zepp-tokyo", date: "2025-01-01", memo: "前からある写真" }, await makeImages(200, 200, 10));
  fullBackend.put = async () => {
    throw new DOMException("いっぱい", "QuotaExceededError");
  };
  const quotaResult = await restoreBackupFile(file, { seichiStore: createSeichiStore(createMemoryStorage()), photoStore: photosE, makeImages: (blob) => processPhotoFile(blob) });
  assertEqual([quotaResult.photos.stopped, quotaResult.photos.added, (await photosE.get(keep.photoId))?.memo], ["quota", 0, "前からある写真"], "復元の途中で容量が足りなくなったら止める（今ある写真は消えない）");
}

// ======================================================================
async function runShareTests() {
  console.log("--- 聖地巡礼（写真）：写真の共有（撮影データを消す・先に内容を見せる） ---");
  assertEqual(buildPhotoShareText({ spotName: "日本武道館", url: "https://x.test/?seichi=spot:nippon-budokan", memo: "メモ" }), "", "文は初めは空（場所・メモは選んだときだけ）");
  assertEqual(buildPhotoShareText({ spotName: "日本武道館", url: "https://x.test/?seichi=spot:nippon-budokan", memo: "メモ", includeSpot: true }), "＝LOVE の聖地「日本武道館」で撮った写真\nhttps://x.test/?seichi=spot:nippon-budokan", "スポットの名前と共有リンクを選んだとき（メモは入らない）");
  assertEqual(buildPhotoShareText({ memo: " 楽しかった ", includeMemo: true }), "楽しかった", "メモを選んだときだけメモが入る");
  const tagged = await withFakeExif(await makeDummyImage(1200, 900));
  const prepared = await preparePhotoShareFile(tagged);
  const bytes = await bytesOf(prepared.file);
  assertEqual([prepared.file.name, prepared.file.type, prepared.clean, hasJpegMetadata(bytes), containsText(bytes, "35.6895")], [SHARE_PHOTO_FILE_NAME, "image/jpeg", true, false, false], "共有する画像：描き直した JPEG（撮影データ・位置情報なし。ファイル名に日付・場所を入れない）");
  const calls = [];
  const nav = { canShare: (data) => Array.isArray(data.files), share: async (data) => calls.push(data) };
  assertEqual([canShareFile(prepared.file, nav), (await sharePhotoFile({ file: prepared.file, text: "" }, nav)).method, "text" in calls[0], calls[0].files[0].name], [true, "shared", false, SHARE_PHOTO_FILE_NAME], "Web Share（ファイルつき）：文が空なら文を付けない");
  const cancelNav = { canShare: () => true, share: async () => { throw new DOMException("やめた", "AbortError"); } };
  assertEqual((await sharePhotoFile({ file: prepared.file }, cancelNav)).method, "cancelled", "共有の画面でやめたら「やめた」");
  assertEqual((await sharePhotoFile({ file: prepared.file }, { share: async () => {} })).method, "unsupported", "ファイルの共有が使えないブラウザは「使えない」（画像を保存する方へ）");
}

// ======================================================================
// 画面（テストのページの中の見えない入れ物で動かす）
function fakeSpot(spotId) {
  if (spotId !== "nippon-budokan") return null;
  return {
    spotId,
    name: "日本武道館",
    place: "東京都千代田区",
    status: "confirmed",
    works: [
      { appearanceId: "a1", kind: "mv", kindLabel: "MV", title: "テストの MV（再生位置なし）", videoUrl: "https://www.youtube.com/watch?v=abc", timeLabel: "", postUrl: null },
      { appearanceId: "a2", kind: "youtube", kindLabel: "YouTube", title: "テストの動画（再生位置あり）", videoUrl: "https://www.youtube.com/watch?v=def&t=83s", timeLabel: "1:23", postUrl: null },
      { appearanceId: "a3", kind: "live", kindLabel: "ライブ", title: "テストのライブ", videoUrl: null, timeLabel: "", postUrl: null },
    ],
    memberNames: ["テストの人"],
  };
}

function setFileInput(input, file) {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

function pointer(type, target, x, y, id = 1) {
  target.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: "touch", isPrimary: id === 1 }));
}

async function runScreenTests() {
  console.log("--- 聖地巡礼（写真）：写真再現・アルバム・共有・バックアップの画面 ---");
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  const title = document.createElement("h2");
  const backButton = document.createElement("button");
  root.append(title, content, backButton);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const navigations = [];
  const listeners = [];
  const shared = [];
  const seichiStore = createSeichiStore(createMemoryStorage());
  const photoStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const ctx = {
    elements: { content, title, backButton },
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: fakeSpot,
    openSpot: () => {},
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore,
    photoStore,
    navigatorRef: { canShare: (data) => Array.isArray(data.files), share: async (data) => shared.push(data), storage: { estimate: async () => ({ usage: 5 * 1024 * 1024, quota: 500 * 1024 * 1024 }) } },
  };
  try {
    document.body.dataset.screen = "seichiSpot";
    initSeichiPhotoScreen(ctx);
    openSeichiPhoto("compare", { spotId: "nippon-budokan", spotName: "日本武道館" }, { from: "seichiSpot" });
    assertEqual([navigations.at(-1), title.textContent, getSeichiPhotoUiStateForTest().mode], ["seichiPhoto", "参考写真と比べる", "compare"], "参考写真と比べる（前の写真再現）を開く");
    assertEqual(content.querySelectorAll("img").length, 0, "写真を選ぶまで、画像は1枚も出さない（公式の写真・MV の画面を出さない）");
    const links = [...content.querySelectorAll(".seichi-photo-ref-list a")];
    assertEqual([links.length, links[0].textContent.includes("場面の時刻は確かめていません"), links[0].href.includes("t="), links[1].textContent.includes("（1:23 付近から）")], [2, true, false, true], "場面の確かめ方：公式の動画へのリンクだけ（再生位置は確かめたときだけ）");

    // 自分の写真（撮影データ入り）を選ぶ
    setFileInput(content.querySelector("#seichi-cmp-mine-file"), new File([await withFakeExif(await makeDummyImage(1600, 1200, { label: "MINE" }))], "IMG_0002.JPG", { type: "image/jpeg" }));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasMine);
    // 【v437】自分の写真を選ぶと、右の大きな枠に出て、［マイ巡礼に保存］（1回で）と［フォトスタジオで飾る］が出る
    // 【v438 軽く】［詳しく比べる］が閉じている間は、その中の写真（img）を作らない（同じ写真を見えない所でデコードしない）
    assertEqual([getSeichiPhotoUiStateForTest().compare.hasMine, Boolean(content.querySelector('[data-frame="mine"] img')), Boolean(content.querySelector('[data-layer="mine"] img')), Boolean(content.querySelector("#seichi-cmp-save-quick")), Boolean(content.querySelector("#seichi-cmp-frame"))], [true, true, false, true, true], "自分の写真を選ぶと、右の枠に出て、保存・飾るのボタンが出る（閉じた［詳しく比べる］の中には写真を作らない）");
    // 比べる写真（端末から）
    setFileInput(content.querySelector("#seichi-cmp-ref-file"), new File([await makeDummyImage(1200, 1600, { label: "REF", hue: 200 })], "ref.png", { type: "image/jpeg" }));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasRef);
    assertEqual([getSeichiPhotoUiStateForTest().compare.refSource, content.querySelector("#seichi-cmp-ref-status").textContent.includes("保存しません")], ["device", true], "比べる写真を端末から選ぶ（この画面の中だけ・保存しない）");
    // 【v437】［詳しく比べる］の中：左右 → スライダー → 重ねる（最初はスライダー。左右は上の大きな枠で見られるため）
    assertEqual([getSeichiPhotoUiStateForTest().compare.layout, content.querySelector("#seichi-cmp-more")?.open], ["slider", false], "詳しく比べるは最初は閉じていて、比べ方はスライダーから");
    // 【v438】［詳しく比べる］を開くと、中に2枚の写真が出る
    content.querySelector("#seichi-cmp-more").open = true;
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.moreOpen && content.querySelector('[data-layer="mine"] img'));
    assertEqual([Boolean(content.querySelector('[data-layer="mine"] img')), Boolean(content.querySelector('[data-layer="ref"] img'))], [true, true], "［詳しく比べる］を開くと、中に2枚の写真を作る");
    content.querySelector('[data-layout="side"]').click();
    assertEqual(content.querySelectorAll("#seichi-cmp-stage .seichi-cmp-pane").length, 2, "左右：2枚を並べる");
    assertEqual(content.querySelector("#seichi-cmp-stage")?.hasAttribute("data-floating-back-avoid"), true, "比べる場所には、浮く［戻る］を重ねない印（指の操作・写真を隠さない）");
    content.querySelector('[data-layout="slider"]').click();
    const slider = content.querySelector("#seichi-cmp-slider");
    slider.value = "30";
    slider.dispatchEvent(new Event("input"));
    assertEqual([content.querySelector("#seichi-cmp-top").style.clipPath, content.querySelector("#seichi-cmp-handle").style.left], ["inset(0px 0px 0px 30%)", "30%"], "スライダー：境界の位置を変えられる");
    content.querySelector('[data-layout="overlay"]').click();
    const opacity = content.querySelector("#seichi-cmp-opacity");
    opacity.value = "25";
    opacity.dispatchEvent(new Event("input"));
    assertEqual(content.querySelector("#seichi-cmp-top").style.opacity, "0.25", "重ねる：自分の写真の濃さ（透明度）を変えられる");
    // 回す・指で動かす・2本の指で広げる・元に戻す
    content.querySelector('[data-action="rotate"]').click();
    const pane = content.querySelector('[data-pane="both"]');
    pointer("pointerdown", pane, 100, 100);
    pointer("pointermove", pane, 130, 90);
    pointer("pointerup", pane, 130, 90);
    let t = getSeichiPhotoUiStateForTest().compare.transforms.ref;
    assertEqual([t.rotate, t.x, t.y], [90, 30, -10], "比べる写真を回す（90度）・指でなぞって動かす");
    pointer("pointerdown", pane, 100, 100, 1);
    pointer("pointerdown", pane, 200, 100, 2);
    pointer("pointermove", pane, 300, 100, 2);
    pointer("pointerup", pane, 300, 100, 2);
    pointer("pointerup", pane, 100, 100, 1);
    t = getSeichiPhotoUiStateForTest().compare.transforms.ref;
    assertEqual(Math.round(t.scale * 100) / 100, 2, "2本の指で広げると大きくなる（タッチ操作）");
    content.querySelector('[data-target="mine"]').click();
    content.querySelector('[aria-label="大きくする"]').click();
    assertEqual(Math.round(getSeichiPhotoUiStateForTest().compare.transforms.mine.scale * 100) / 100, 1.2, "動かす写真を自分の写真に切り替えて、ボタンで大きくする");
    content.querySelector('[data-action="reset"]').click();
    const reset = getSeichiPhotoUiStateForTest().compare;
    assertEqual([reset.transforms.ref, reset.transforms.mine, reset.opacity], [{ x: 0, y: 0, scale: 1, rotate: 0 }, { x: 0, y: 0, scale: 1, rotate: 0 }, 50], "元に戻す");
    content.querySelector("#seichi-cmp-grid-toggle").click();
    assertEqual(content.querySelector("#seichi-cmp-stage").classList.contains("has-grid"), true, "グリッド線を出せる（構図を合わせる助け）");

    // 自分の写真だけを保存（比べる写真は保存しない）。細かく残したい人：［日付・メモを書いて保存］で、「この日の訪問として新しく記録する」
    content.querySelector("#seichi-cmp-save-detail").click();
    content.querySelector("#seichi-photo-save-date").value = "2026-05-05";
    content.querySelector("#seichi-photo-save-visit").value = "new";
    content.querySelector("#seichi-photo-save-memo").value = "同じ場所で撮った";
    content.querySelector("#seichi-photo-save-button").click();
    await waitFor(() => content.querySelector("#seichi-cmp-save-message"));
    const savedPhotos = await photoStore.list();
    const visits = seichiStore.visitsOf("nippon-budokan");
    assertEqual([savedPhotos.length, savedPhotos[0]?.memo, savedPhotos[0]?.date, savedPhotos[0]?.width, savedPhotos[0]?.height, visits.length, savedPhotos[0]?.visitId === visits[0]?.visitId], [1, "同じ場所で撮った", "2026-05-05", 1600, 1200, 1, true], "保存するのは自分の写真だけ（比べる写真は保存しない）。新しい訪問の記録とつなぐ");
    assertEqual(await isCleanJpeg(savedPhotos[0].blob), true, "保存した写真に撮影データ（位置情報など）が無い");

    // 自分の写真の共有：先に内容を見せる
    content.querySelector("#seichi-cmp-share").click();
    await waitFor(() => content.querySelector("#seichi-photo-share-go"));
    assertEqual(
      [Boolean(content.querySelector("#seichi-photo-share-image")), content.querySelector("#seichi-photo-share-text").textContent, content.querySelector("#seichi-photo-share-clean").textContent.includes("入っていません"), content.querySelector("#seichi-photo-share-excluded").textContent.includes("位置情報"), content.querySelector("#seichi-photo-share-excluded").textContent.includes("比べた写真"), shared.length],
      [true, "（文は入りません。写真だけを共有します）", true, true, true, 0],
      "共有の確認：画像・文（初めは空）・撮影データなし・入らないもの（位置情報・比べた写真）を見せる。まだ送らない",
    );
    content.querySelector("#seichi-photo-share-spot").click();
    assertEqual([content.querySelector("#seichi-photo-share-text").textContent.includes("日本武道館"), content.querySelector("#seichi-photo-share-text").textContent.includes("?seichi=spot:nippon-budokan"), content.querySelector("#seichi-photo-share-text").textContent.includes("同じ場所で撮った")], [true, true, false], "スポットの名前を選ぶと、名前と共有リンクが入る（メモは入らない）");
    content.querySelector("#seichi-photo-share-go").click();
    await waitFor(() => shared.length > 0);
    const sharedFile = shared[0]?.files?.[0];
    assertEqual([shared.length, sharedFile?.name, await isCleanJpeg(sharedFile), shared[0]?.files.length], [1, SHARE_PHOTO_FILE_NAME, true, 1], "［共有する］で、自分の写真1枚だけ（撮影データなし）を共有する");

    // 戻る → 開いた画面（詳細）へ。比べる写真は忘れる
    goBackInSeichiPhoto();
    assertEqual([navigations.at(-1), getSeichiPhotoUiStateForTest().compare, getSeichiPhotoUiStateForTest().urlCount], ["seichiSpot", null, 0], "［戻る］で開いた画面へ。比べる写真・画像の URL を手放す");

    // アルバム
    openSeichiPhoto("album", { spotId: null }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-album-count"));
    assertEqual([title.textContent, content.querySelector("#seichi-album-count").textContent, content.querySelectorAll(".seichi-album-thumb").length, content.textContent.includes("約5.0MB")], ["巡礼アルバム", "写真 1枚（1か所）", 1, true], "巡礼アルバム：場所ごとの写真（一覧用の小さな画像）・容量の目安");
    content.querySelector(".seichi-album-thumb").click();
    await waitFor(() => content.querySelector("#seichi-viewer-image"));
    assertEqual([getSeichiPhotoUiStateForTest().mode, content.textContent.includes("同じ場所で撮った"), content.textContent.includes("巡礼の記録（2026年5月5日")], ["viewer", true, true], "写真を押すと大きく見る（メモ・つないだ訪問の記録）");
    // 日付・メモを直す
    content.querySelector("#seichi-viewer-edit").click();
    content.querySelector('#seichi-viewer-edit-slot textarea').value = "直したメモ";
    [...content.querySelectorAll("#seichi-viewer-edit-slot button")].find((button) => button.textContent === "保存").click();
    await waitFor(() => content.textContent.includes("直したメモ") && content.querySelector("#seichi-viewer-image"));
    assertEqual((await photoStore.list())[0].memo, "直したメモ", "写真のメモを直す");
    // 削除：先に確かめる
    content.querySelector("#seichi-viewer-delete").click();
    assertEqual([content.textContent.includes("元に戻せません"), await photoStore.countAll()], [true, 1], "削除：先に確かめる（まだ消さない）");
    content.querySelector("#seichi-viewer-delete-confirm").click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "album" && content.querySelector(".seichi-empty"));
    assertEqual([await photoStore.countAll(), getSeichiPhotoUiStateForTest().mode, Boolean(content.querySelector(".seichi-empty"))], [0, "album", true], "削除を確かめたら消して、アルバムへ戻る");

    // バックアップの画面
    openSeichiPhoto("backup", {}, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-backup-summary"));
    assertEqual([title.textContent, content.querySelector("#seichi-backup-summary").textContent.startsWith("入るもの：訪問の記録 1件"), content.textContent.includes("Firebase")], ["バックアップ・復元", true, true], "バックアップの画面：入るものを先に見せる（Firebase のバックアップとは別）");
    content.querySelector("#seichi-backup-make").click();
    await waitFor(() => content.querySelector("#seichi-backup-download"));
    assertEqual([Boolean(content.querySelector("#seichi-backup-download")), content.querySelector("#seichi-backup-export-status").textContent.includes("ファイルを作りました")], [true, true], "ファイルを作ってから、保存のボタンを出す（押したときに保存する）");
    // 壊れたファイルを選ぶ → 何も変えない
    setFileInput(content.querySelector("#seichi-backup-file"), new File(["こわれた"], "broken.json", { type: "application/json" }));
    await waitFor(() => content.querySelector("#seichi-backup-restore-error"));
    assertEqual([content.querySelector("#seichi-backup-restore-error")?.textContent.includes("今の記録は変わっていません"), seichiStore.allVisits().length], [true, 1], "壊れたファイルは読まず、今の記録はそのまま");

    // 画面を出たら、選んだ写真を忘れる
    openSeichiPhoto("compare", { spotId: "nippon-budokan" }, { from: "seichiSpot" });
    setFileInput(content.querySelector("#seichi-cmp-ref-file"), new File([await makeDummyImage(300, 300)], "ref.jpg", { type: "image/jpeg" }));
    await waitFor(() => getSeichiPhotoUiStateForTest().compare?.hasRef);
    ctx.navigate("start");
    assertEqual([getSeichiPhotoUiStateForTest().compare, getSeichiPhotoUiStateForTest().urlCount, await photoStore.countAll()], [null, 0, 0], "ほかの画面へ移ったら、比べる写真を忘れる（保存もしない）");
  } finally {
    root.remove();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }
}

// ======================================================================
async function runEntryAndWiringTests() {
  console.log("--- 聖地巡礼（写真）：入口（使うときだけ読み込む）・配線 ---");
  assertEqual(ENTRY_PRESENCE_KEY, STORE_PRESENCE_KEY, "「写真がある」の印の名前は、入口と保存の両方で同じ");
  resetSeichiPhotoFeatureForTest();
  const storage = createMemoryStorage();
  let counted = 0;
  const loaded = [];
  const navigations = [];
  const fakeModule = {
    initSeichiPhotoScreen: () => loaded.push("init"),
    openSeichiPhoto: (mode, args, options) => loaded.push([mode, args?.spotId ?? null, options.from]),
    goBackInSeichiPhoto: () => loaded.push("back"),
  };
  const content = document.createElement("div");
  const backButton = document.createElement("button");
  const previousScreen = document.body.dataset.screen;
  let failLoad = false;
  try {
    initSeichiPhotoEntry({
      elements: { content, backButton },
      navigate: (name) => navigations.push(name),
      storage,
      photoStore: { count: async () => (counted += 1) },
      loadScreen: async () => {
        if (failLoad) throw new Error("通信できない");
        return fakeModule;
      },
    });
    assertEqual(["openCompare", "openAlbum", "countPhotos", "openBackup"].map(hasSeichiPhotoFeature), [true, true, true, true], "入口を登録すると、写真再現・アルバム・バックアップが「準備中」でなくなる");
    assertEqual([await countSeichiPhotos("nippon-budokan"), counted], [0, 0], "写真を保存したことが無い端末では、写真の仕組みを読み込まずに 0 枚");
    storage.setItem(ENTRY_PRESENCE_KEY, "1");
    assertEqual([await countSeichiPhotos("nippon-budokan"), counted], [1, 1], "写真がある端末では数える");
    failLoad = true;
    document.body.dataset.screen = "seichiSpot";
    assertEqual(await openPhotoMode("compare", { spotId: "nippon-budokan" }), false, "読み込めなかったときは false（アプリは落ちない）");
    assertEqual([navigations.at(-1), content.textContent.includes("読み込めませんでした")], ["seichiPhoto", true], "読み込めなかったときは案内を出す（保存した写真は消えていないと伝える）");
    backButton.click();
    assertEqual(navigations.at(-1), "seichiSpot", "そのときの［戻る］は開いた画面へ");
    failLoad = false;
    document.body.dataset.screen = "seichiSpot";
    await getSeichiPhotoFeature().openCompare({ spotId: "nippon-budokan", spotName: "日本武道館" });
    assertEqual(loaded, ["init", ["compare", "nippon-budokan", "seichiSpot"]], "写真再現を押したときに初めて画面のモジュールを読み込み、開いた画面を［戻る］の行き先として渡す");
    backButton.click();
    assertEqual(loaded.at(-1), "back", "読み込んだあとの［戻る］は、写真の画面の中で1つ前へ");
  } finally {
    resetSeichiPhotoFeatureForTest();
    if (previousScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = previousScreen;
  }

  const main = await fetchText("js/main.js");
  // 【2026-12-03 公開前の直し】写真の入口も、聖地巡礼の入口（js/seichiEntry.js）が開いたときに読み込んで準備する
  const entry = await fetchText("js/seichiEntry.js");
  assertEqual([/from "\.\/seichiPhoto(Entry|Screen|Store|Image|Backup|Share)\.js"/.test(main), entry.includes('import("./seichiPhotoEntry.js")'), entry.includes("initSeichiPhotoEntry({")], [false, true, true], "main.js は写真の仕組みを読まない。聖地巡礼を開いたときに入口（seichiPhotoEntry）を読み、本体は写真を開いたときに読む（iPhone で軽く）");
  const html = await fetchText("index.html");
  const doc = new DOMParser().parseFromString(html, "text/html");
  assertEqual([Boolean(doc.querySelector("#seichi-photo-screen .back-link")), Boolean(doc.getElementById("seichi-photo-content")), Boolean(doc.getElementById("seichi-photo-title"))], [true, true, true], "写真の画面（［戻る］・中身・題）");
  assertEqual((await fetchText("js/screens.js")).includes('seichiPhoto: document.getElementById("seichi-photo-screen")'), true, "js/screens.js に写真の画面");
  const sw = await fetchText("sw.js");
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  const needed = ["./js/seichiPhotoEntry.js", "./js/seichiPhotoScreen.js", "./js/seichiPhotoStore.js", "./js/seichiPhotoImage.js", "./js/seichiPhotoBackup.js", "./js/seichiPhotoShare.js"];
  assertEqual(needed.filter((file) => !shell.includes(`"${file}"`)), [], "写真の新しいファイルは APP_SHELL_FILES に（オフラインでもアルバム・比べるを開ける）");
  assertEqual([/const CACHE_VERSION = "v(\d+)";/.test(sw) && Number(/const CACHE_VERSION = "v(\d+)";/.exec(sw)[1]) > 422, sw.includes("CACHE_LOCAL_DEV_SUFFIX")], [true, false], "Service Worker：公開中の v422 より新しい番号・ローカル確認用の印は残さない（公開候補）");
  const photoSources = (await Promise.all(["js/seichiPhotoScreen.js", "js/seichiPhotoStore.js", "js/seichiPhotoImage.js", "js/seichiPhotoBackup.js", "js/seichiPhotoShare.js", "js/seichiPhotoEntry.js"].map(fetchText))).join("\n");
  assertEqual([/gstatic\.com|firebasejs|firebaseClient|backupSync|from "\.\/firebase/i.test(photoSources), /fetch\(|XMLHttpRequest|sendBeacon|geolocation/.test(photoSources), /\.innerHTML\s*=/.test(photoSources)], [false, false, false], "写真の仕組みは、どこへも送らない（Firebase・fetch・位置情報を使わない）・データを innerHTML に入れない");
}

export async function runSeichiPhotoTests() {
  await runImageTests();
  await runStoreTests();
  await runBackupTests();
  await runShareTests();
  await runScreenTests();
  await runEntryAndWiringTests();
}
