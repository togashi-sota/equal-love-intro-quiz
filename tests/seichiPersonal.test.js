// 【2026-12-05 v438】聖地巡礼の「自分だけの記録」（写真だけ残す・自由に写真を比べる・自分だけの聖地）のテスト。
// ・記録の保存（js/seichiPersonalStore.js）：必須の入力なし・形の確かめ・保存できないときは成功に見せない・別のキー（古い版の記録を壊さない）
// ・写真の保存（js/seichiPhotoStore.js）：memoryId 付きの写真（spotId なし）・古い形はそのまま・関連付け（写真を複製しない）
// ・バックアップ（js/seichiPhotoBackup.js）：自分だけの記録も入る・古いファイルも読める・足すだけ
// ・画面（js/seichiMemoryScreen.js・js/seichiPhotoScreen.js）：A 写真だけ残す／B 自由に比べる／C 自分だけの聖地／詳細・関連付け・削除・位置
// ・マイ巡礼（js/seichiPersonalSection.js）：入口・一覧・日ごとのふり返り。公開の聖地の数に足さない
// ・公開データとの区別：質問AI・Firebase のバックアップが読まない・通信しない
// 本物の位置情報・地図の画像・Firebase は使わない（位置はにせもの・地図はにせものの Leaflet）。
import {
  createPersonalStore,
  sanitizeMemory,
  sanitizePersonalState,
  mergePersonalStates,
  sanitizeLocation,
  memoryDisplayName,
  makeMemoryId,
  isMemoryId,
  PERSONAL_STORAGE_KEY,
  UNNAMED_MEMORY_NAME,
  MEMORY_NAME_MAX,
} from "../js/seichiPersonalStore.js";
import { createSeichiPhotoStore, createMemoryPhotoBackend, sanitizePhotoMeta, isPhotoMemoryId } from "../js/seichiPhotoStore.js";
import { createSeichiStore, createMemoryStorage, todayInJapan, SEICHI_STORAGE_KEY, sanitizeSeichiState } from "../js/seichiStore.js";
import { buildBackupBlob, readBackupFile, previewBackupFile, restoreBackupFile } from "../js/seichiPhotoBackup.js";
import { processPhotoFile } from "../js/seichiPhotoImage.js";
import { initSeichiPhotoScreen, openSeichiPhoto, goBackInSeichiPhoto, getSeichiPhotoUiStateForTest } from "../js/seichiPhotoScreen.js";
import { buildMemoryEntryCard, buildDayRecords, buildPersonalSection, dayLabel } from "../js/seichiPersonalSection.js";
import { registerSeichiPhotoFeature, resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { initSeichiScreen, openSeichi, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { closeOverlayCamera } from "../js/seichiOverlayCamera.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { isBackupWorthyLogicalKey } from "../js/backupSync.js";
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

// ---- 写真を作る（canvas の JPEG。exifDate を渡すと、撮影日時〈と、読んではいけない GPS の区切り〉を入れる） ----
async function makeImage(width = 600, height = 800, hue = 330, { exifDate = null } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = `hsl(${hue}, 70%, 70%)`;
  context.fillRect(0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  canvas.width = 0;
  let bytes = new Uint8Array(await blob.arrayBuffer());
  if (exifDate) bytes = withExif(bytes, exifDate);
  return new File([bytes], `photo-${width}x${height}.jpg`, { type: "image/jpeg" });
}

// JPEG の先頭（SOI）の後ろに、撮影日時の入った APP1（Exif）を入れる。GPS の区切り（0x8825）も入れておく（読んだら壊れる場所を指す）
function withExif(jpeg, dateText) {
  const tiff = new Uint8Array(160);
  const view = new DataView(tiff.buffer);
  tiff.set([0x49, 0x49], 0);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  const entry = (at, tag, type, count, value) => {
    view.setUint16(at, tag, true);
    view.setUint16(at + 2, type, true);
    view.setUint32(at + 4, count, true);
    view.setUint32(at + 8, value, true);
  };
  view.setUint16(8, 2, true);
  entry(10, 0x8769, 4, 1, 50);
  entry(22, 0x8825, 4, 1, 99999);
  view.setUint32(34, 0, true);
  view.setUint16(50, 1, true);
  entry(52, 0x9003, 2, 20, 130);
  view.setUint32(64, 0, true);
  [...dateText].forEach((char, i) => (tiff[130 + i] = char.charCodeAt(0)));
  const length = 2 + 6 + tiff.length;
  const app1 = new Uint8Array(4 + 6 + tiff.length);
  app1.set([0xff, 0xe1, length >> 8, length & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0], 0);
  app1.set(tiff, 10);
  const out = new Uint8Array(jpeg.length + app1.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(app1, 2);
  out.set(jpeg.subarray(2), 2 + app1.length);
  return out;
}

function setFiles(input, files) {
  const transfer = new DataTransfer();
  files.forEach((file) => transfer.items.add(file));
  input.files = transfer.files;
  input.dispatchEvent(new Event("change"));
}

// 保存に失敗する localStorage（容量がいっぱいの代わり）
function failingStorage() {
  return { getItem: () => null, setItem: () => { throw new DOMException("full", "QuotaExceededError"); }, removeItem: () => {} };
}

function duplicateIds(root) {
  const counts = new Map();
  root.querySelectorAll("[id]").forEach((element) => counts.set(element.id, (counts.get(element.id) ?? 0) + 1));
  return [...counts].filter(([, count]) => count > 1).map(([id]) => id);
}

// ======================================================================
// 1. 記録の保存
// ======================================================================
function runStoreTests() {
  console.log("--- v438 自分だけの記録：記録の保存 ---");
  let time = 1_800_000_000_000;
  const storage = createMemoryStorage();
  const store = createPersonalStore(storage, { now: () => (time += 1000) });
  const empty = store.add({});
  assertEqual(
    [Boolean(empty), empty.kind, empty.name, empty.visitDate, empty.location, empty.linkedSpotId, memoryDisplayName(empty), isMemoryId(empty.memoryId)],
    [true, "photo", "", null, null, null, UNNAMED_MEMORY_NAME, true],
    "必須の入力なし：何も入れなくても記録できる（名前が無ければ「名前未設定の思い出」）"
  );
  const place = store.add({ kind: "place", name: `  ${"あ".repeat(60)}  `, visitDate: "2026-12-01", songIds: ["love", "love", "BAD ID"], memberIds: ["otani-emiri"], workTitle: "テストの MV", memo: "メモ\u0007", favorite: true, location: { lat: 35.123456789, lng: 139.987654321, how: "map" } });
  assertEqual(
    [place.kind, place.name.length, place.visitDate, place.songIds, place.memberIds, place.memo, place.favorite, place.location.lat, place.location.lng, place.location.how],
    ["place", MEMORY_NAME_MAX, "2026-12-01", ["love"], ["otani-emiri"], "メモ", true, 35.12346, 139.98765, "map"],
    "形を確かめて残す：名前は40字まで・同じ曲は1つ・おかしな id は捨てる・位置は小数5桁"
  );
  assertEqual([sanitizeLocation({ lat: 0, lng: 0 }), sanitizeLocation({ lat: 91, lng: 0 }), sanitizeLocation({ lat: "x", lng: 1 }), sanitizeMemory({ memoryId: "p-123" }), sanitizeMemory({ memoryId: "m-ab" })], [null, null, null, null, null], "おかしな位置・id は使わない（0,0 は位置として扱わない）");
  assertEqual([store.list().map((item) => item.memoryId), store.list({ kind: "place" }).length, store.list({ favorite: true }).length], [[empty.memoryId, place.memoryId], 1, 1], "一覧：新しい日の順（訪問日 → 無ければ登録した日）・種類・お気に入りで絞れる");
  const updated = store.update(empty.memoryId, { name: "駅前のカフェ", kind: "place", memoryId: "m-hijack-0000", createdAt: 5 });
  assertEqual([updated.name, updated.kind, updated.memoryId, updated.createdAt === empty.createdAt, updated.updatedAt > empty.updatedAt], ["駅前のカフェ", "place", empty.memoryId, true, true], "直す：名前・種類だけ変わる（id・登録した時刻は変えられない）");
  assertEqual([store.setFavorite(empty.memoryId, true).favorite, store.setLocation(empty.memoryId, { lat: 35.6, lng: 139.7, how: "current" }).location.how, store.setLocation(empty.memoryId, null).location], [true, "current", null], "お気に入り・位置（本人が決めたときだけ・消せる）");
  assertEqual([store.link(empty.memoryId, "makuhari-messe").linkedSpotId, store.link(empty.memoryId, "BAD ID"), store.get(empty.memoryId).linkedSpotId, store.link(empty.memoryId, null).linkedSpotId], ["makuhari-messe", null, "makuhari-messe", null], "公開の聖地に関連付ける・おかしな id は受け付けない・外せる");
  // 保存の場所：公開の聖地の記録（equalLoveSeichi.v1）とは別のキー
  assertEqual([Boolean(storage.getItem(PERSONAL_STORAGE_KEY)), storage.getItem(SEICHI_STORAGE_KEY)], [true, null], "別のキー（equalLoveSeichi.personal.v1）に保存。公開の聖地の記録には書かない");
  // 古い版のアプリが公開の聖地の記録を読み直しても、自分だけの記録は消えない（別のキーなので触らない）
  const seichiStorage = createMemoryStorage();
  seichiStorage.setItem(PERSONAL_STORAGE_KEY, storage.getItem(PERSONAL_STORAGE_KEY));
  const seichi = createSeichiStore(seichiStorage);
  seichi.addVisit("makuhari-messe", { date: "2026-12-01" });
  assertEqual(sanitizePersonalState(seichiStorage.getItem(PERSONAL_STORAGE_KEY)).memories.length, 2, "公開の聖地の記録を書いても（古い版の動きと同じ）、自分だけの記録はそのまま");
  // 保存できない（容量がいっぱい）：成功に見せない・画面の記録も前のまま
  const broken = createPersonalStore(failingStorage());
  assertEqual([broken.add({ name: "x" }), broken.count(), broken.lastSaveOk()], [null, 0, false], "保存できないときは null（成功に見せない）・記録は増えない");
  // 削除・読み直し
  assertEqual([store.remove(place.memoryId), store.remove(place.memoryId), createPersonalStore(storage).count()], [true, false, 1], "削除：1回だけ・読み直しても消えたまま");
  // 足すだけのまとめ（バックアップの復元）
  const merged = mergePersonalStates({ memories: [{ memoryId: "m-aaaa", name: "今の端末" }] }, { memories: [{ memoryId: "m-aaaa", name: "ファイル" }, { memoryId: "m-bbbb", name: "新しい" }, { memoryId: "bad" }] });
  assertEqual([merged.added, merged.skipped, merged.state.memories.map((item) => item.name)], [1, 1, ["今の端末", "新しい"]], "復元のまとめ：同じ id は今の端末の方を残す・壊れた記録は捨てる");
  assertEqual([isMemoryId(makeMemoryId()), isPhotoMemoryId(makeMemoryId()), isPhotoMemoryId("m-abc"), isMemoryId("m-abc")], [true, true, false, false], "写真の保存と記録で、id の決まりが同じ");
}

// ======================================================================
// 2. 写真の保存（memoryId 付きの写真・古い形・関連付け）
// ======================================================================
async function runPhotoStoreTests() {
  console.log("--- v438 自分だけの記録：写真の保存 ---");
  const oldPhoto = { photoId: "p-old-0001", spotId: "makuhari-messe", visitId: null, date: "2026-11-03", memo: "", createdAt: 5, updatedAt: 5, width: 10, height: 10, thumbWidth: 5, thumbHeight: 5, size: 3, type: "image/jpeg" };
  assertEqual(Object.keys(sanitizePhotoMeta(oldPhoto)), ["photoId", "spotId", "visitId", "date", "memo", "createdAt", "updatedAt", "width", "height", "thumbWidth", "thumbHeight", "size", "type"], "古い形の写真（公開の聖地の写真）は今までと同じ項目のまま（memoryId を足さない）");
  const personal = sanitizePhotoMeta({ ...oldPhoto, photoId: "p-new-0001", spotId: null, memoryId: "m-test-0001", dateFrom: "photo", lat: 35.6, lng: 139.7, gps: "x" });
  assertEqual([personal?.spotId, personal?.memoryId, personal?.dateFrom, "lat" in (personal ?? {}), "gps" in (personal ?? {})], [null, "m-test-0001", "photo", false, false], "自分だけの記録の写真：spotId なし・memoryId あり。位置などの知らない項目は持たない");
  assertEqual([sanitizePhotoMeta({ ...oldPhoto, spotId: null }), sanitizePhotoMeta({ ...oldPhoto, spotId: null, memoryId: "m-ab" })], [null, null], "公開の聖地も自分だけの記録も無い写真は、形が正しくない");

  const store = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const images = await processPhotoFile(await makeImage(400, 300, 20));
  const spotPhoto = await store.add({ spotId: "makuhari-messe", visitId: null, date: "2026-11-03", memo: "" }, images);
  const memoryPhoto = await store.add({ spotId: null, memoryId: "m-test-0001", visitId: null, date: "2026-12-01", dateFrom: "photo", memo: "" }, images);
  assertEqual([(await store.list()).length, (await store.list({ memoryId: "m-test-0001" })).map((item) => item.photoId), await store.count("makuhari-messe")], [2, [memoryPhoto.photoId], 1], "一覧：自分だけの記録の写真だけを選べる。公開の聖地の写真の数には入らない");
  assertEqual(await store.relinkMemory("m-test-0001", "makuhari-messe"), 1, "関連付け：その記録の写真だけ spotId をそろえる");
  assertEqual([await store.count("makuhari-messe"), (await store.get(memoryPhoto.photoId)).memoryId, (await store.get(spotPhoto.photoId)).memoryId, (await store.list()).length], [2, "m-test-0001", undefined, 2], "関連付けても写真は複製しない（2枚のまま）・その場所のアルバムにも並ぶ");
  await store.relinkMemory("m-test-0001", null);
  assertEqual([await store.count("makuhari-messe"), (await store.get(memoryPhoto.photoId)).spotId, (await store.get(spotPhoto.photoId)).spotId], [1, null, "makuhari-messe"], "関連付けを外す：もともと公開の聖地で撮った写真は変えない");
  await store.update(memoryPhoto.photoId, { date: "2026-11-30" });
  assertEqual([(await store.get(memoryPhoto.photoId)).date, (await store.get(memoryPhoto.photoId)).dateFrom], ["2026-11-30", "user"], "撮影日を直す：どこから決めた日か（dateFrom）も「自分で直した」に");
  await store.relinkMemory("m-test-0001", "makuhari-messe");
  assertEqual([await store.detachMemory("m-test-0001"), (await store.get(memoryPhoto.photoId)).memoryId, (await store.get(memoryPhoto.photoId)).spotId], [1, undefined, "makuhari-messe"], "記録だけ消すとき：写真は公開の聖地の写真として残す（memoryId を外す）");
}

// ======================================================================
// 3. バックアップ
// ======================================================================
async function runBackupTests() {
  console.log("--- v438 自分だけの記録：バックアップと復元 ---");
  const seichiA = createSeichiStore(createMemoryStorage());
  const personalA = createPersonalStore(createMemoryStorage());
  const photosA = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  seichiA.addVisit("makuhari-messe", { date: "2026-11-03" });
  const memory = personalA.add({ kind: "place", name: "駅前のカフェ", favorite: true, location: { lat: 35.6, lng: 139.7, how: "map" } });
  const images = await processPhotoFile(await makeImage(300, 300, 200));
  await photosA.add({ spotId: "makuhari-messe", visitId: null, date: "2026-11-03", memo: "" }, images);
  await photosA.add({ spotId: null, memoryId: memory.memoryId, visitId: null, date: "2026-12-01", dateFrom: "photo", memo: "カフェの前" }, images);
  const built = await buildBackupBlob({ records: seichiA.snapshot(), personal: personalA.snapshot(), photos: await photosA.list() });
  const text = await built.blob.text();
  const header = JSON.parse(text.split("\n")[0].replace(/,"photos":\[$/, "}"));
  assertEqual([header.version, header.personal.memories.length, header.records.visits.length, built.photoCount, text.includes('"memoryId"'), text.includes("139.7")], [1, 1, 1, 2, true, true], "バックアップ：自分だけの記録（位置も本人が決めたもの）と、その写真が入る。版は 1 のまま（項目を足しただけ）");
  const file = new File([built.blob], "backup.json", { type: "application/json" });
  const read = await readBackupFile(file);
  assertEqual([read.personal.memories[0].name, read.photoCount, read.invalidPhotos], ["駅前のカフェ", 2, 0], "読む：自分だけの記録と写真（自分だけの写真も形が正しい）");
  // 別の端末に戻す
  const seichiB = createSeichiStore(createMemoryStorage());
  const personalB = createPersonalStore(createMemoryStorage());
  const photosB = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const preview = await previewBackupFile(file, { seichiStore: seichiB, personalStore: personalB });
  assertEqual([preview.memories, preview.duplicateMemories, preview.photos], [1, 0, 2], "復元の前の確認：自分だけの記録の数も出る");
  const restored = await restoreBackupFile(file, { seichiStore: seichiB, personalStore: personalB, photoStore: photosB, makeImages: (blob) => processPhotoFile(blob) });
  const restoredPhoto = (await photosB.list({ memoryId: memory.memoryId }))[0];
  assertEqual([restored.personal.added, restored.photos.added, personalB.get(memory.memoryId)?.name, restoredPhoto?.spotId, restoredPhoto?.dateFrom, restoredPhoto?.memo], [1, 2, "駅前のカフェ", null, "photo", "カフェの前"], "復元：記録と写真がつながったまま戻る");
  const again = await restoreBackupFile(file, { seichiStore: seichiB, personalStore: personalB, photoStore: photosB, makeImages: (blob) => processPhotoFile(blob) });
  assertEqual([again.personal.added, again.personal.skipped, again.photos.added, again.photos.skipped, personalB.count(), (await photosB.list()).length], [0, 1, 0, 2, 1, 2], "もう一度戻しても増えない（足すだけ・上書きしない）");
  // 古い形のファイル（personal が無い）も今までどおり読める
  const oldBuilt = await buildBackupBlob({ records: seichiA.snapshot(), photos: (await photosA.list()).filter((photo) => photo.spotId) });
  const oldText = await oldBuilt.blob.text();
  const oldRead = await readBackupFile(new File([oldBuilt.blob], "old.json"));
  assertEqual([oldText.includes('"personal"'), oldText.includes("memoryId"), oldRead.personal.memories.length, oldRead.photoCount], [false, false, 0, 1], "personal を渡さないと今までと同じファイル・古いファイルも読める");
  // 古い版のアプリ（v437）と同じ確かめ方で：公開の聖地の写真は読める・自分だけの写真は「形が正しくない」と数えて足さない（壊れない）
  const lines = text.trim().split("\n").slice(1, -1).map((line) => JSON.parse(line.replace(/,$/, "")));
  const v437Valid = (item) => /^[a-z0-9-]{4,64}$/.test(item.photoId) && typeof item.spotId === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.spotId);
  assertEqual([lines.length, lines.filter(v437Valid).length, sanitizeSeichiState(header.records).visits.length], [2, 1, 1], "古い版で読むと：訪問の記録と公開の聖地の写真は戻せる・自分だけの写真だけ飛ばす");
}

// ======================================================================
// 4. 画面（写真の画面の中）
// ======================================================================
const SPOTS = {
  "makuhari-messe": { spotId: "makuhari-messe", name: "幕張メッセ", place: "千葉県千葉市美浜区", status: "confirmed", visit: "public", memberNames: [], works: [] },
  "tokyo-dome": { spotId: "tokyo-dome", name: "東京ドーム", place: "東京都文京区", status: "confirmed", visit: "public", memberNames: [], works: [] },
  "some-school": { spotId: "some-school", name: "幕張の学校", place: "千葉県", status: "confirmed", visit: "no-visit", memberNames: [], works: [] },
};

function photoScreenForTest({ studioEntry = null, geolocation = null } = {}) {
  const root = document.createElement("div");
  root.hidden = true;
  const content = document.createElement("div");
  content.className = "seichi-content";
  const title = document.createElement("h2");
  root.append(title, content);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const navigations = [];
  const seichiStore = createSeichiStore(createMemoryStorage());
  const personalStore = createPersonalStore(createMemoryStorage());
  const photoStore = createSeichiPhotoStore(createMemoryPhotoBackend(), { presenceStorage: createMemoryStorage() });
  const opened = [];
  const ctx = {
    elements: { content, title, backButton: document.createElement("button") },
    navigate: (name) => {
      navigations.push(name);
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    onScreenChange: (listener) => listeners.push(listener),
    playClickSound: () => {},
    playBackSound: () => {},
    getSpot: (spotId) => SPOTS[spotId] ?? null,
    listSpotIds: () => Object.keys(SPOTS),
    openSpot: (spotId) => opened.push(spotId),
    appBaseUrl: () => "https://example.github.io/app/index.html",
    seichiStore,
    personalStore,
    photoStore,
    navigatorRef: { canShare: () => false, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    mediaDevices: null,
    geolocation,
    loadPhotoStudioEntry: studioEntry ? async () => studioEntry : async () => ({}),
    loadMapModule: async () => ({ loadLeaflet: async () => fakeLeaflet() }),
  };
  initSeichiPhotoScreen(ctx);
  return {
    content,
    title,
    seichiStore,
    personalStore,
    photoStore,
    ctx,
    navigations,
    opened,
    cleanup: () => {
      closeOverlayCamera("test");
      document.getElementById("seichi-cmp-zoom")?.remove();
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

// 地図の部品（Leaflet）のにせもの：地図を押したことにできる
let lastFakeMap = null;
function fakeLeaflet() {
  const marker = (latlng) => ({ latlng, addTo() { return this; }, setLatLng(next) { this.latlng = next; } });
  return {
    map: () => {
      const handlers = {};
      lastFakeMap = {
        setView() { return this; },
        on(name, fn) { handlers[name] = fn; },
        invalidateSize() {},
        click(lat, lng) { handlers.click?.({ latlng: { lat, lng } }); },
      };
      return lastFakeMap;
    },
    tileLayer: () => ({ addTo() { return this; } }),
    circleMarker: (latlng) => marker(latlng),
  };
}

async function runPhotoOnlyTests() {
  console.log("--- v438 A 写真だけ残す ---");
  const opened = [];
  const studio = { PHOTO_STUDIO_CREATE_READY: true, openPhotoStudio: async (mode, args) => { opened.push({ mode, args }); return true; } };
  const screen = photoScreenForTest({ studioEntry: studio });
  const { content, personalStore, photoStore } = screen;
  try {
    // 3つの入口の画面 → 写真だけ残す（選んだらすぐ保存）
    openSeichiPhoto("memory-start", {}, { from: "seichi" });
    assertEqual([content.querySelectorAll(".seichi-memory-choice").length, Boolean(content.querySelector("input#seichi-memory-start-photo[type=file][multiple]")), content.querySelector("#seichi-memory-start-photo")?.hasAttribute("capture"), screen.title.textContent], [3, true, false, "思い出を残す"], "3つの入口（写真だけ残す・参考写真と比べる・自分だけの聖地を登録）。写真は撮る・選ぶを端末が聞く（capture なし）・複数選べる");
    const today = todayInJapan();
    setFiles(content.querySelector("#seichi-memory-start-photo"), [await makeImage(600, 800, 10, { exifDate: "2026:11:03 10:20:30" }), await makeImage(800, 600, 50)]);
    await waitFor(() => content.querySelector("#seichi-memory-done"));
    const memories = personalStore.list();
    const photos = await photoStore.list();
    assertEqual(
      [memories.length, memories[0]?.kind, memories[0]?.name, photos.length, photos.every((photo) => photo.spotId === null && photo.memoryId === memories[0]?.memoryId), photos.map((photo) => [photo.date, photo.dateFrom]).sort()],
      [1, "photo", "", 2, true, [["2026-11-03", "photo"], [today, "saved"]].sort()],
      "選んだ2枚を、入力なしで1つの「写真だけの記録」に保存。撮影日は写真の撮影日時から（無ければ保存した日）"
    );
    assertEqual([content.querySelector("#seichi-memory-done-text")?.textContent.includes("2枚を保存しました"), content.querySelector("#seichi-memory-where")?.textContent.includes("「写真」アプリには入っていません"), getSeichiPhotoUiStateForTest().stackDepth, getSeichiPhotoUiStateForTest().mode], [true, true, 1, "memory-photo"], "保存しました・枚数・保存先（スマホの写真アプリには入っていない）を出す。3つの入口の画面は置き換える（［戻る］で開いた画面へ）");
    // 写真1枚 → 戻る：もう一度保存しない
    await waitFor(() => content.querySelectorAll("#seichi-memory-photo-thumbs .seichi-memory-thumb").length === 2);
    content.querySelector("#seichi-memory-photo-thumbs .seichi-memory-thumb").click();
    await waitFor(() => content.querySelector("#seichi-viewer-image"));
    assertEqual([Boolean(content.querySelector("#seichi-viewer-taken")), Boolean(content.querySelector("#seichi-viewer-saved")), Boolean(content.querySelector("#seichi-photo-open-memory")), Boolean(content.querySelector("#seichi-viewer-studio"))], [true, true, true, true], "写真1枚：撮影日と保存日を分けて出す・その思い出へ・フォトスタジオへ");
    goBackInSeichiPhoto();
    await waitFor(() => content.querySelector("#seichi-memory-done"));
    assertEqual([(await photoStore.list()).length, personalStore.count()], [2, 1], "［戻る］で戻って描き直しても、もう一度保存しない");
    // フォトスタジオへ（CONTRACTS A：写真の id で渡す・複製しない）
    content.querySelector("#seichi-memory-studio").click();
    await waitFor(() => opened.length === 1);
    assertEqual([opened[0]?.mode, opened[0]?.args.photo.kind, photos.some((photo) => photo.photoId === opened[0]?.args.photo.id), opened[0]?.args.source, (await photoStore.list()).length], ["create", "seichi-photo", true, "seichi", 2], "フォトスタジオを入力済みで開く（写真は id で渡す・複製しない）");
    // 写真を足す（同じ記録に）
    setFiles(content.querySelector("#seichi-memory-add-more"), [await makeImage(300, 300, 90)]);
    await waitFor(() => content.querySelector("#seichi-memory-done-text")?.textContent.includes("1枚を保存しました"));
    assertEqual([personalStore.count(), (await photoStore.list({ memoryId: memories[0].memoryId })).length], [1, 3], "［写真を足す］：同じ記録に足す（新しい記録を作らない）");
    // 一部が読めない
    setFiles(content.querySelector("#seichi-memory-add-more"), [new File(["これは写真ではない"], "note.txt", { type: "text/plain" }), await makeImage(200, 200, 120)]);
    await waitFor(() => content.querySelector("#seichi-memory-done-text")?.textContent.includes("1枚を保存しました"));
    assertEqual([content.querySelector("#seichi-memory-done-text")?.textContent.includes("2枚のうち 1枚"), content.querySelector("#seichi-memory-done-text")?.textContent.includes("保存できなかった写真：1枚")], [true, true], "一部が読めないとき：成功した枚数と失敗した枚数を出す");
    assertEqual(duplicateIds(content), [], "同じ id が2つ無い（写真だけ残す）");
  } finally {
    screen.cleanup();
  }
  // 1枚も保存できない：空の記録を残さない・成功に見せない
  const failing = photoScreenForTest();
  try {
    openSeichiPhoto("memory-photo", { files: [new File(["x"], "a.txt", { type: "text/plain" })] }, { from: "seichi" });
    await waitFor(() => failing.content.querySelector("#seichi-memory-photo-error"));
    assertEqual([failing.personalStore.count(), Boolean(failing.content.querySelector("#seichi-memory-done")), Boolean(failing.content.querySelector("#seichi-memory-photo-retry"))], [0, false, true], "1枚も保存できない：空の記録を残さず、成功と出さない。［写真を選び直す］");
  } finally {
    failing.cleanup();
  }
}

async function runFreeCompareTests() {
  console.log("--- v438 B 自由に写真を比べる（今の比べる画面をそのまま使う） ---");
  const opened = [];
  const studio = { PHOTO_STUDIO_CREATE_READY: true, openPhotoStudio: async (mode, args) => { opened.push({ mode, args }); return true; } };
  const screen = photoScreenForTest({ studioEntry: studio });
  const { content, personalStore, photoStore } = screen;
  try {
    openSeichiPhoto("compare", { free: true }, { from: "seichi" });
    assertEqual(
      [Boolean(content.querySelector("#seichi-cmp-board")), Boolean(content.querySelector("#seichi-cmp-free-lead")), content.textContent.includes("このアプリの版に無い場所"), Boolean(content.querySelector("#seichi-cmp-refs")), getSeichiPhotoUiStateForTest().compare.free],
      [true, true, false, false, true],
      "登録済みの聖地を選ばずに、同じ比べる画面（左＝参考写真・右＝自分の写真）。「このアプリの版に無い場所」と出さない"
    );
    const setFile = (input, file) => setFiles(input, [file]);
    setFile(content.querySelector("#seichi-cmp-ref-file"), await makeImage(600, 800, 200));
    await waitFor(() => content.querySelector('[data-frame="ref"] img'));
    setFile(content.querySelector("#seichi-cmp-mine-file"), await makeImage(600, 800, 330, { exifDate: "2026:10:10 09:00:00" }));
    await waitFor(() => content.querySelector("#seichi-cmp-save-quick"));
    assertEqual([Boolean(content.querySelector("#seichi-cmp-save-detail")), personalStore.count(), (await photoStore.list()).length], [false, 0, 0], "選んだだけでは保存しない。入力の欄（日付・メモ）は出さない（入力なしで保存できる）");
    content.querySelector("#seichi-cmp-save-quick").click();
    content.querySelector("#seichi-cmp-save-quick")?.click(); // 2回押しても1回だけ
    await waitFor(() => content.querySelector("#seichi-cmp-save-message"));
    const photos = await photoStore.list();
    assertEqual(
      [personalStore.count(), personalStore.list()[0]?.kind, photos.length, photos[0]?.spotId, photos[0]?.memoryId === personalStore.list()[0]?.memoryId, photos[0]?.date, photos[0]?.dateFrom, content.querySelector("#seichi-cmp-save-message")?.textContent.includes("写真だけの記録")],
      [1, "photo", 1, null, true, "2026-10-10", "photo", true],
      "［マイ巡礼に保存］：自分の写真だけを「写真だけの記録」に（参考写真は保存しない）。2回押しても1枚"
    );
    assertEqual([Boolean(content.querySelector("#seichi-cmp-open-memory")), Boolean(content.querySelector("#seichi-cmp-memory-details"))], [true, true], "保存のあと：この思い出を見る・名前・日付などを書く（任意）");
    content.querySelector("#seichi-cmp-frame").click();
    await waitFor(() => opened.length === 1);
    assertEqual([opened[0]?.args.photo.id, (await photoStore.list()).length], [photos[0].photoId, 1], "フォトスタジオで飾る：保存した写真の id（2枚目を作らない）");
    // 思い出の詳細から比べる：同じ記録に入る
    content.querySelector("#seichi-cmp-open-memory").click();
    await waitFor(() => content.querySelector("#seichi-memory-detail-compare"));
    content.querySelector("#seichi-memory-detail-compare").click();
    await waitFor(() => content.querySelector("#seichi-cmp-board"));
    assertEqual([getSeichiPhotoUiStateForTest().compare.memoryId, Boolean(content.querySelector("#seichi-photo-memory-head"))], [personalStore.list()[0].memoryId, true], "思い出の詳細から比べる：その記録の見出し・保存するとその記録に入る");
  } finally {
    screen.cleanup();
  }
}

// 写真を保存できない（容量がいっぱい）とき：自由に比べる の保存は成功と出さず、空の記録も残さない
async function runFreeCompareFailureTests() {
  const screen = photoScreenForTest();
  const { content, personalStore, photoStore } = screen;
  photoStore.add = async () => {
    throw Object.assign(new Error("full"), { name: "SeichiPhotoStoreError", code: "quota" });
  };
  try {
    openSeichiPhoto("compare", { free: true }, { from: "seichi" });
    setFiles(content.querySelector("#seichi-cmp-mine-file"), [await makeImage(600, 800, 330)]);
    await waitFor(() => content.querySelector("#seichi-cmp-save-quick"));
    content.querySelector("#seichi-cmp-save-quick").click();
    await waitFor(() => content.querySelector("#seichi-cmp-save-error"));
    assertEqual([Boolean(content.querySelector("#seichi-cmp-save-message")), content.querySelector("#seichi-cmp-save-error")?.textContent.includes("容量"), personalStore.count(), Boolean(content.querySelector("#seichi-cmp-save-quick"))], [false, true, 0, true], "自由に比べる：保存できないときは理由を出し、成功と出さない・空の記録を残さない・もう一度押せる");
  } finally {
    screen.cleanup();
  }
}

async function runPlaceTests() {
  console.log("--- v438 C 自分だけの聖地を登録・詳細・直す・位置 ---");
  let geoCalls = 0;
  let allowGeo = true;
  const geolocation = {
    getCurrentPosition: (success, failure) => {
      geoCalls += 1;
      setTimeout(() => (allowGeo ? success({ coords: { latitude: 35.648, longitude: 140.035, accuracy: 20 } }) : failure({ code: 1 })), 0);
    },
  };
  const screen = photoScreenForTest({ geolocation });
  const { content, personalStore, photoStore } = screen;
  try {
    // 何も入れずに［登録する］
    openSeichiPhoto("memory-new", {}, { from: "seichi" });
    assertEqual([content.querySelector("#seichi-memory-more")?.open, Boolean(content.querySelector("#seichi-memory-name")), content.querySelector("#seichi-memory-form-pick")?.hasAttribute("capture"), geoCalls], [false, true, false, 0], "登録の画面：最初は写真と名前だけ（詳しくは閉じる）。位置は押すまで使わない");
    content.querySelector("#seichi-memory-submit").click();
    await waitFor(() => content.querySelector("#seichi-memory-head"));
    const first = personalStore.list()[0];
    assertEqual([personalStore.count(), first.kind, content.querySelector("#seichi-memory-name-title")?.textContent, content.querySelector("#seichi-memory-kind-badge")?.textContent, content.querySelector("#seichi-memory-private")?.textContent.includes("質問AI には出ません"), getSeichiPhotoUiStateForTest().stackDepth], [1, "place", UNNAMED_MEMORY_NAME, "自分だけの聖地", true, 1], "何も入れなくても登録できる：「名前未設定の思い出」・自分だけの記録と明示。登録の画面は詳細に置き換える");
    // 写真・名前・詳しく（曲・メンバー・作品・メモ・お気に入り・位置）
    openSeichiPhoto("memory-new", {}, { from: "seichi" });
    setFiles(content.querySelector("#seichi-memory-form-pick"), [await makeImage(500, 500, 30, { exifDate: "2026:09:20 12:00:00" })]);
    await waitFor(() => content.querySelectorAll("#seichi-memory-form-photos .seichi-memory-thumb").length === 1);
    content.querySelector("#seichi-memory-name").value = "MV に出てきたカフェ";
    content.querySelector("#seichi-memory-name").dispatchEvent(new Event("input"));
    content.querySelector("#seichi-memory-more").open = true;
    content.querySelector("#seichi-memory-visit-date").value = "2026-09-20";
    content.querySelector("#seichi-memory-visit-date").dispatchEvent(new Event("change"));
    const select = content.querySelector("#seichi-memory-song-select");
    select.value = select.options[1].value;
    select.dispatchEvent(new Event("change"));
    content.querySelector('#seichi-memory-members [data-member-id="otani-emiri"]').click();
    content.querySelector("#seichi-memory-work").value = "テストの MV";
    content.querySelector("#seichi-memory-work").dispatchEvent(new Event("input"));
    content.querySelector("#seichi-memory-memo").value = "窓ぎわの席";
    content.querySelector("#seichi-memory-memo").dispatchEvent(new Event("input"));
    content.querySelector("#seichi-memory-favorite").click();
    content.querySelector("#seichi-memory-location-here").click();
    await waitFor(() => content.querySelector("#seichi-memory-location-text")?.textContent.startsWith("設定済み"));
    assertEqual([geoCalls, personalStore.count()], [1, 1], "［今いる場所にする］を押したときだけ現在地を1回使う（登録するまで記録は増えない）");
    content.querySelector("#seichi-memory-submit").click();
    await waitFor(() => content.querySelector("#seichi-memory-flash"));
    const cafe = personalStore.list().find((memory) => memory.name === "MV に出てきたカフェ");
    const cafePhotos = await photoStore.list({ memoryId: cafe?.memoryId });
    assertEqual(
      [cafe?.kind, cafe?.visitDate, cafe?.songIds.length, cafe?.memberIds, cafe?.workTitle, cafe?.memo, cafe?.favorite, cafe?.location?.how, Math.round((cafe?.location?.lat ?? 0) * 1000) / 1000, cafePhotos.length, cafePhotos[0]?.date, cafePhotos[0]?.dateFrom],
      ["place", "2026-09-20", 1, ["otani-emiri"], "テストの MV", "窓ぎわの席", true, "current", 35.648, 1, "2026-09-20", "photo"],
      "名前・訪問日・曲・メンバー・作品・メモ・お気に入り・位置（押したときだけ）・写真を残せる"
    );
    const infoText = content.querySelector("#seichi-memory-info")?.textContent ?? "";
    assertEqual([infoText.includes("訪問日2026年9月20日"), infoText.includes("撮影日2026年9月20日（写真の撮影日時から）"), infoText.includes("保存日"), content.querySelector("#seichi-memory-fav")?.getAttribute("aria-pressed")], [true, true, true, "true"], "詳細：訪問日・撮影日・保存日を分けて出す・お気に入り");
    // 写真に位置情報は入っていない（保存した写真の項目）
    assertEqual(Object.keys(cafePhotos[0]).filter((key) => /lat|lng|gps|location/i.test(key)), [], "写真の記録に位置情報は無い（写真の位置情報は読まない）");
    // お気に入りを外す
    content.querySelector("#seichi-memory-fav").click();
    assertEqual(personalStore.get(cafe.memoryId).favorite, false, "★ を押すとお気に入りを外す");
    // 直す：名前を変える・位置を消す・種類
    await waitFor(() => content.querySelector("#seichi-memory-edit"));
    content.querySelector("#seichi-memory-edit").click();
    assertEqual([content.querySelector("#seichi-memory-more")?.open, content.querySelector("#seichi-memory-name")?.value, Boolean(content.querySelector("#seichi-memory-kind-place:checked"))], [true, "MV に出てきたカフェ", true], "直す画面：入っている値・詳しくは開いている・種類を選べる");
    content.querySelector("#seichi-memory-name").value = "駅前のカフェ";
    content.querySelector("#seichi-memory-name").dispatchEvent(new Event("input"));
    content.querySelector("#seichi-memory-location-clear").click();
    assertEqual(personalStore.get(cafe.memoryId).location, null, "［位置を消す］：すぐ消える");
    // 位置を断ったとき：何も保存しない
    allowGeo = false;
    content.querySelector("#seichi-memory-location-here").click();
    await waitFor(() => content.querySelector("#seichi-memory-location-status")?.textContent.includes("許可されていません"));
    assertEqual(personalStore.get(cafe.memoryId).location, null, "位置情報を断ったとき：案内だけ・位置は保存しない");
    // 地図で決める（にせものの地図を押す）
    content.querySelector("#seichi-memory-location-map").click();
    await waitFor(() => lastFakeMap && content.querySelector("#seichi-memory-map-save"));
    assertEqual(content.querySelector("#seichi-memory-map-save").disabled, true, "地図：押すまで［この位置にする］は押せない");
    lastFakeMap.click(34.7, 135.5);
    content.querySelector("#seichi-memory-map-save").click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "memory-edit");
    assertEqual([personalStore.get(cafe.memoryId).location?.how, personalStore.get(cafe.memoryId).location?.lat], ["map", 34.7], "地図で決めた位置を保存して、直す画面へ戻る");
    content.querySelector("#seichi-memory-submit").click();
    await waitFor(() => getSeichiPhotoUiStateForTest().mode === "memory" && content.querySelector("#seichi-memory-flash"));
    assertEqual([personalStore.get(cafe.memoryId).name, content.querySelector("#seichi-memory-name-title")?.textContent], ["駅前のカフェ", "駅前のカフェ"], "［保存する］で詳細へ戻る・新しい名前");
    assertEqual(duplicateIds(content), [], "同じ id が2つ無い（詳細）");
  } finally {
    screen.cleanup();
  }
}

async function runLinkDeleteTests() {
  console.log("--- v438 関連付け・削除（別のアルバムの写真が知らないうちに消えない） ---");
  const screen = photoScreenForTest();
  const { content, personalStore, photoStore, seichiStore } = screen;
  try {
    const memory = personalStore.add({ kind: "place", name: "メッセの近く", visitDate: "2026-11-03" });
    const images = await processPhotoFile(await makeImage(400, 400, 60));
    await photoStore.add({ spotId: null, memoryId: memory.memoryId, visitId: null, date: "2026-11-03", dateFrom: "photo", memo: "" }, images);
    await photoStore.add({ spotId: null, memoryId: memory.memoryId, visitId: null, date: "2026-11-03", dateFrom: "photo", memo: "" }, images);
    // フォトスタジオの作品（別のデータベース。写真の中身は作品と一緒に別に保存される）
    const studio = createPhotoStudioStore(createMemoryStudioBackend());
    const first = (await photoStore.list({ memoryId: memory.memoryId }))[0];
    await studio.addWork({ kind: "frame", title: "作品", albumId: "seichi" }, [{ blob: first.blob, thumb: first.thumb, width: first.width, height: first.height, hash: "h-1", source: "seichi" }], { thumb: first.thumb, thumbWidth: 10, thumbHeight: 10 });

    openSeichiPhoto("memory", { memoryId: memory.memoryId }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-memory-link"));
    content.querySelector("#seichi-memory-link").click();
    const search = content.querySelector("#seichi-memory-link-search");
    search.value = "幕張";
    search.dispatchEvent(new Event("input"));
    assertEqual([...content.querySelectorAll("#seichi-memory-link-list [data-spot-id]")].map((row) => row.dataset.spotId), ["makuhari-messe"], "名前で探す：訪問をおすすめしない場所（学校など）は候補に出さない");
    content.querySelector('#seichi-memory-link-list [data-spot-id="makuhari-messe"]').click();
    await waitFor(() => content.querySelector("#seichi-memory-link-go"));
    assertEqual(content.querySelector("#seichi-memory-link-visit")?.checked, true, "関連付けの確認：その日の「行った」も付ける（外せる）");
    content.querySelector("#seichi-memory-link-go").click();
    await waitFor(() => content.querySelector("#seichi-memory-flash"));
    assertEqual(
      [personalStore.get(memory.memoryId).linkedSpotId, await photoStore.count("makuhari-messe"), (await photoStore.list()).length, seichiStore.visitsOf("makuhari-messe").map((visit) => visit.date), content.querySelector("#seichi-memory-flash")?.textContent.includes("「幕張メッセ」に関連付けました")],
      ["makuhari-messe", 2, 2, ["2026-11-03"], true],
      "関連付け：写真はその場所のアルバムにも並ぶ（複製しない・2枚のまま）・行った記録も付く"
    );
    // 巡礼アルバムのその場所に並ぶ
    openSeichiPhoto("album", { spotId: "makuhari-messe" }, { from: "seichi" });
    await waitFor(() => content.querySelectorAll(".seichi-album-thumb").length === 2);
    assertEqual(content.querySelectorAll(".seichi-album-thumb").length, 2, "その場所の巡礼アルバムに並ぶ");
    // 記録だけ削除 → 写真はその場所のアルバムに残る
    openSeichiPhoto("memory", { memoryId: memory.memoryId }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-memory-delete"));
    content.querySelector("#seichi-memory-delete").click();
    assertEqual([Boolean(content.querySelector("#seichi-memory-delete-keep")), Boolean(content.querySelector("#seichi-memory-delete-all")), content.querySelector("#seichi-memory-delete-confirm")?.textContent.includes("フォトスタジオで作った作品（思い出アルバム）は、ここで消しても残ります")], [true, true, true], "削除の確認：写真をどうするか選べる・フォトスタジオの作品は残ると書く");
    content.querySelector("#seichi-memory-delete-keep").click();
    await waitFor(() => personalStore.count() === 0);
    const kept = await photoStore.list();
    assertEqual([personalStore.count(), kept.length, kept.every((photo) => photo.spotId === "makuhari-messe" && !photo.memoryId), (await studio.listWorks()).length], [0, 2, true, 1], "記録だけ削除：写真 2枚は「幕張メッセ」の巡礼アルバムに残る・フォトスタジオの作品も残る");

    // 関連付けていない自分だけの聖地：写真は残して場所の登録だけ消す → 写真だけの記録
    const place = personalStore.add({ kind: "place", name: "消す場所", memo: "メモ", location: { lat: 35, lng: 139, how: "map" } });
    await photoStore.add({ spotId: null, memoryId: place.memoryId, visitId: null, date: "2026-11-04", dateFrom: "saved", memo: "" }, images);
    openSeichiPhoto("memory", { memoryId: place.memoryId }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-memory-delete"));
    content.querySelector("#seichi-memory-delete").click();
    content.querySelector("#seichi-memory-delete-keep").click();
    await waitFor(() => content.querySelector("#seichi-memory-flash"));
    const asPhoto = personalStore.get(place.memoryId);
    assertEqual([asPhoto?.kind, asPhoto?.name, asPhoto?.memo, asPhoto?.location, (await photoStore.list({ memoryId: place.memoryId })).length], ["photo", "", "", null, 1], "写真は残して場所の登録だけ消す：名前・メモ・位置を消して「写真だけの記録」に（写真は残る）");
    // 写真だけの記録を削除：その記録の写真だけ消える（関連付けた写真・ほかの写真は残る）
    content.querySelector("#seichi-memory-delete").click();
    content.querySelector("#seichi-memory-delete-all").click();
    await waitFor(() => !personalStore.get(place.memoryId));
    assertEqual([(await photoStore.list()).length, (await photoStore.list({ memoryId: place.memoryId })).length], [2, 0], "写真だけの記録を削除：その記録の写真だけ消える（ほかのアルバムの写真は残る）");
    assertEqual(duplicateIds(content), [], "同じ id が2つ無い（関連付け・削除）");
  } finally {
    screen.cleanup();
  }
}

async function runAlbumBackupScreenTests() {
  console.log("--- v438 巡礼アルバム・その日の写真・バックアップの画面 ---");
  const screen = photoScreenForTest();
  const { content, personalStore, photoStore, seichiStore } = screen;
  try {
    const images = await processPhotoFile(await makeImage(300, 300, 300));
    const memory = personalStore.add({ kind: "photo" });
    await photoStore.add({ spotId: null, memoryId: memory.memoryId, visitId: null, date: "2026-12-01", dateFrom: "photo", memo: "" }, images);
    await photoStore.add({ spotId: "makuhari-messe", visitId: null, date: "2026-12-01", memo: "" }, images);
    await photoStore.add({ spotId: "tokyo-dome", visitId: null, date: "2026-11-20", memo: "" }, images);
    seichiStore.addVisit("makuhari-messe", { date: "2026-12-01" });
    openSeichiPhoto("album", { spotId: null }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-album-count"));
    assertEqual([content.querySelector("#seichi-album-count")?.textContent, Boolean(content.querySelector(`.seichi-album-group--memory[data-memory-id="${memory.memoryId}"]`)), content.querySelector(".seichi-album-group--memory .seichi-memory-kind")?.textContent, content.textContent.includes("このアプリの版に無い場所")], ["写真 3枚（2か所・自分だけの記録 1件）", true, "写真だけの記録", false], "巡礼アルバム：自分だけの記録は札で分けて並ぶ（公開の聖地の数は 2か所のまま）");
    openSeichiPhoto("album", { spotId: null, date: "2026-12-01" }, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-album-count"));
    assertEqual([screen.title.textContent, content.querySelector("#seichi-album-count")?.textContent], ["12月1日の写真", "写真 2枚（1か所・自分だけの記録 1件）"], "その日の写真：公開の聖地と自分だけの記録をまとめて");
    openSeichiPhoto("backup", {}, { from: "seichi" });
    await waitFor(() => content.querySelector("#seichi-backup-summary"));
    assertEqual(content.querySelector("#seichi-backup-summary")?.textContent.includes("自分だけの記録 1件"), true, "バックアップの画面：自分だけの記録も入ると出す");
  } finally {
    screen.cleanup();
  }
}

// ======================================================================
// 5. マイ巡礼（入口・一覧・日ごとのふり返り）
// ======================================================================
function runSectionUnitTests() {
  console.log("--- v438 マイ巡礼：入口の部品・日ごとのまとめ ---");
  const calls = [];
  const feature = { openMemory: (mode, args) => calls.push([mode, args]) };
  const card = buildMemoryEntryCard({ feature, idPrefix: "t-entry" });
  assertEqual([card.querySelector("#t-entry-title")?.textContent, [...card.querySelectorAll(".seichi-memory-entry-row b")].map((b) => b.textContent), Boolean(card.querySelector("#t-entry-photo input[type=file][multiple]"))], ["思い出を残す", ["写真だけ残す", "参考写真と比べる", "自分だけの聖地を登録"], true], "入口の部品（画面の案と同じ3つ）");
  card.querySelector("#t-entry-compare").click();
  card.querySelector("#t-entry-place").click();
  assertEqual(calls.map(([mode]) => mode), ["compare", "memory-new"], "押すと：自由に比べる・自分だけの聖地の登録");
  const tile = buildMemoryEntryCard({ feature, variant: "tile", idPrefix: "t-tile" });
  tile.click();
  assertEqual(calls.at(-1)[0], "memory-start", "1つのボタンの形：押すと3つの入口の画面");
  const disabled = buildMemoryEntryCard({ feature: null, idPrefix: "t-off" });
  assertEqual([disabled.querySelector("#t-off-compare").disabled, disabled.querySelector("#t-off-photo-input").disabled], [true, true], "写真の機能が無いときは押せない（準備中）");

  const entriesById = new Map([["makuhari-messe", { spot: { name: "幕張メッセ" } }], ["tokyo-dome", { spot: { name: "東京ドーム" } }]]);
  const memories = [
    { memoryId: "m-aaaa-0001", kind: "place", name: "カフェ", visitDate: "2026-12-01", memo: "", favorite: true, createdAt: 1 },
    { memoryId: "m-aaaa-0002", kind: "photo", name: "", visitDate: null, memo: "", favorite: false, createdAt: Date.UTC(2026, 11, 5, 3) },
  ];
  const photos = [
    { photoId: "p1", spotId: "makuhari-messe", date: "2026-12-01" },
    { photoId: "p2", spotId: null, memoryId: "m-aaaa-0002", date: "2026-11-30", dateFrom: "photo" },
    { photoId: "p3", spotId: "tokyo-dome", date: "2026-11-20" },
    { photoId: "p4", spotId: null, memoryId: "m-lost-0001", date: "2026-11-01", dateFrom: "saved" },
  ];
  const days = buildDayRecords({ visits: [{ visitId: "v1", spotId: "makuhari-messe", date: "2026-12-01", memo: "初めて" }], entriesById, memories, photos });
  assertEqual(
    days.map((day) => [day.date, day.items.map((item) => `${item.type}:${item.name}:${item.photos.length}`)]),
    [
      ["2026-12-01", ["spot:幕張メッセ:1", "memory:カフェ:0"]],
      ["2026-11-30", [`memory:${UNNAMED_MEMORY_NAME}:1`]],
      ["2026-11-20", ["spot:東京ドーム:1"]],
      ["2026-11-01", [`memory:${UNNAMED_MEMORY_NAME}:1`]],
    ],
    "日ごとのまとめ：同じ日の公開の聖地（訪問・写真）と自分だけの記録。写真だけの記録は写真の撮影日の日に。記録の無い写真も消さずに出す"
  );
  assertEqual(dayLabel("2026-12-05"), "12月5日（土）", "日付の書き方（曜日つき）");
}

function seichiScreenForTest({ personalStore, feature }) {
  const root = document.createElement("div");
  root.hidden = true;
  const main = document.createElement("div");
  main.className = "seichi-content";
  const spotBox = document.createElement("div");
  const routeBox = document.createElement("div");
  const back = document.createElement("button");
  const spotBack = document.createElement("button");
  root.append(main, spotBox, routeBox, back, spotBack);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  const listeners = [];
  const callbacks = {
    navigate: (name) => {
      document.body.dataset.screen = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    store: createSeichiStore(createMemoryStorage()),
    personalStore,
    storage: createMemoryStorage(),
    mapsEnabled: false,
    guideEnabled: false,
  };
  resetSeichiPhotoFeatureForTest();
  if (feature) registerSeichiPhotoFeature(feature);
  initSeichiScreen({ mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack }, callbacks);
  return {
    main,
    callbacks,
    cleanup: () => {
      resetSeichiPhotoFeatureForTest();
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function runMyPilgrimageTests() {
  console.log("--- v438 マイ巡礼：思い出の記録・日ごとのふり返り（公開の聖地の数に足さない） ---");
  const personalStore = createPersonalStore(createMemoryStorage());
  const thumb = (await processPhotoFile(await makeImage(200, 200, 10))).thumb;
  const today = todayInJapan();
  const calls = [];
  const photoList = [];
  const feature = {
    openMemory: (mode, args) => calls.push([mode, args]),
    openAlbum: () => {},
    countAllPhotos: async () => photoList.length,
    listRecentPhotos: async () => photoList,
  };
  const screen = seichiScreenForTest({ personalStore, feature });
  const { main, callbacks } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="my"]').click();
    const section = () => main.querySelector("#seichi-my-memories");
    assertEqual([Boolean(section()), section()?.previousElementSibling?.id, section()?.querySelectorAll(".seichi-memory-entry-row").length, section()?.querySelector(".seichi-my-empty-line")?.textContent.includes("写真だけでも残せます"), Boolean(main.querySelector("#seichi-my-memory-filter"))], [true, "seichi-my-visited", 3, true, false], "マイ巡礼：「思い出の記録」は「行った場所」の次。入口3つ・0件の案内（切り替えは記録があるときだけ）");
    const totalBefore = main.querySelector("#seichi-review-summary")?.textContent;
    main.querySelector('[data-seichi-tab="search"]').click();
    const allBefore = main.querySelector("#seichi-show-all")?.textContent;
    main.querySelector('[data-seichi-tab="my"]').click();
    // 記録を足す（自分だけの聖地 2・写真だけ 1）
    const cafe = personalStore.add({ kind: "place", name: "カフェ", visitDate: today, favorite: true });
    personalStore.add({ kind: "place", name: "公園" });
    const only = personalStore.add({ kind: "photo" });
    photoList.push({ photoId: "p-1", spotId: null, memoryId: only.memoryId, date: today, dateFrom: "photo", thumb }, { photoId: "p-2", spotId: null, memoryId: cafe.memoryId, date: today, dateFrom: "photo", thumb });
    // 描き直し（記録が変わったら描き直す）
    callbacks.store.addVisit("makuhari-event-hall", { date: today });
    await waitFor(() => main.querySelectorAll("#seichi-my-memory-list .seichi-memory-row").length === 3 && !main.querySelector("#seichi-my-today")?.hidden);
    assertEqual(
      [main.querySelectorAll("#seichi-my-memory-list .seichi-memory-row").length, [...main.querySelectorAll("#seichi-my-memory-filter .seichi-chip")].map((chip) => chip.textContent), main.querySelector("#seichi-my-today")?.textContent.includes("撮った写真 2枚")],
      [3, ["すべて 3", "自分だけの聖地 2", "写真だけ 1", "★ 1"], true],
      "一覧と切り替え（すべて・自分だけの聖地・写真だけ・★）・今日の写真の数"
    );
    main.querySelector('#seichi-my-memory-filter [data-memory-kind="photo"]').click();
    assertEqual([...main.querySelectorAll("#seichi-my-memory-list .seichi-memory-row")].map((row) => row.dataset.memoryId), [only.memoryId], "［写真だけ］に切り替える");
    main.querySelector("#seichi-my-memory-list .seichi-memory-row").click();
    main.querySelector("#seichi-my-today").click();
    assertEqual(calls.slice(-2), [["memory", { memoryId: only.memoryId }], ["album", { date: today }]], "押すと：その記録の詳細・今日の写真をまとめて");
    // 公開の聖地の数に足さない
    assertEqual(main.querySelector("#seichi-review-summary")?.textContent.replace(/\d+ \//, "N /"), totalBefore.replace(/\d+ \//, "N /"), "ふり返りの「行った場所 N / 全体」の全体の数は変わらない（自分だけの記録は足さない）");
    assertEqual(main.querySelector("#seichi-review-summary")?.textContent.includes("1 /"), true, "行った場所の数は公開の聖地の訪問だけ（1）");
    // 日ごとにふり返る → ふり返りの日付・写真
    main.querySelector("#seichi-my-day-review").click();
    await waitFor(() => main.querySelector(`#seichi-review-timeline .seichi-review-day[data-date="${today}"] .seichi-review-visit.is-personal`));
    const dayBlock = main.querySelector(`#seichi-review-timeline .seichi-review-day[data-date="${today}"]`);
    assertEqual(
      [Boolean(dayBlock?.querySelector('.seichi-review-visit[data-spot-id="makuhari-event-hall"]')), dayBlock?.querySelectorAll(".seichi-review-visit.is-personal").length, dayBlock?.querySelector(".seichi-review-visit-date")?.textContent.endsWith("・今日")],
      [true, 3, true],
      "日ごとのふり返り：同じ日の公開の聖地の訪問と、自分だけの記録をまとめて"
    );
    main.querySelector('#seichi-day-filter [data-day-filter="public"]').click();
    assertEqual(main.querySelectorAll("#seichi-review-timeline .seichi-review-visit.is-personal").length, 0, "［公開の聖地］に切り替える");
    main.querySelector('#seichi-day-filter [data-day-filter="personal"]').click();
    assertEqual([main.querySelectorAll('#seichi-review-timeline .seichi-review-visit[data-spot-id]').length, main.querySelectorAll("#seichi-review-timeline .seichi-review-visit.is-personal").length >= 2], [0, true], "［自分だけの記録］に切り替える");
    // さがす（公開の聖地）の一覧の数は変わらない・自分だけの記録は出ない
    main.querySelector('[data-seichi-tab="search"]').click();
    assertEqual([getSeichiUiStateForTest().tab, main.querySelector("#seichi-show-all")?.textContent === allBefore, Boolean(allBefore)], ["search", true, true], "さがすの「すべての聖地（N か所）」の数は変わらない（自分だけの記録を足さない）");
    main.querySelector("#seichi-show-all")?.click();
    assertEqual(main.querySelectorAll("#seichi-results [data-memory-id]").length, 0, "公開の聖地の一覧に自分だけの記録は出ない");
    assertEqual(duplicateIds(main), [], "同じ id が2つ無い（マイ巡礼）");
  } finally {
    screen.cleanup();
  }
}

// ======================================================================
// 6. 公開データとの区別（質問AI・Firebase・通信）
// ======================================================================
async function runPrivacyTests() {
  console.log("--- v438 自分だけの記録：公開データとの区別 ---");
  // 質問AI のファイル（sw.js の一覧にある js/qa*.js すべて）が、自分だけの記録・自分の写真を読まないこと
  const swText = await (await fetch("sw.js")).text();
  const qaFiles = [...new Set([...swText.matchAll(/"\.\/(js\/qa[A-Za-z0-9]*\.js)"/g)].map((match) => match[1]))];
  const sources = await Promise.all(qaFiles.map(async (file) => {
    const response = await fetch(file);
    return response.ok ? response.text() : "";
  }));
  assertEqual([qaFiles.length > 10, sources.map((text, i) => (text && /seichiPersonal|seichiMemoryScreen|equalLoveSeichi\.personal|seichiPhotoStore|equalLoveSeichiPhotos/.test(text) ? qaFiles[i] : null)).filter(Boolean)], [true, []], "質問AI は自分だけの記録・自分の写真を読まない（確認済みの聖地として答えない）");
  const personalFiles = ["js/seichiPersonalStore.js", "js/seichiPersonalSection.js", "js/seichiMemoryScreen.js"];
  // コメント（// の行）は除いて、実際のコードだけを見る
  const personalSources = await Promise.all(personalFiles.map(async (file) => (await fetch(file)).text().then((text) => text.split(String.fromCharCode(10)).filter((line) => !line.trim().startsWith("//")).join(String.fromCharCode(10)))));
  assertEqual(personalSources.map((text, i) => (/\bfetch\(|XMLHttpRequest|sendBeacon|firebase|WebSocket/i.test(text) ? personalFiles[i] : null)).filter(Boolean), [], "自分だけの記録のファイルは通信しない（Firebase にも送らない）");
  assertEqual([isBackupWorthyLogicalKey(PERSONAL_STORAGE_KEY), PERSONAL_STORAGE_KEY.startsWith("equalLoveIntroQuiz.")], [false, false], "アプリのバックアップ（Firebase）の対象のキーではない");
  const sw = await (await fetch("sw.js")).text();
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  assertEqual(personalFiles.filter((file) => !shell.includes(`"./${file}"`)), [], "新しいファイルは sw.js の一覧に入っている（電波が無くても開ける）");
}

export async function runSeichiPersonalTests() {
  runStoreTests();
  await runPhotoStoreTests();
  await runBackupTests();
  await runPhotoOnlyTests();
  await runFreeCompareTests();
  await runFreeCompareFailureTests();
  await runPlaceTests();
  await runLinkDeleteTests();
  await runAlbumBackupScreenTests();
  runSectionUnitTests();
  await runMyPilgrimageTests();
  await runPrivacyTests();
}
