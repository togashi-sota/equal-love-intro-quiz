// 【2026-12-15 v451 photo】写真・動画・端末内データの安定性（実際のライブで使う想定）
// 1. 動画の撮影日時：MP4・MOV の入れ物（moov → mvhd）の作った時刻を読む。読めなければ空（保存した日を撮影日にしない）
// 2. 撮影日の分からない写真・動画だけの日には、その日の公演を候補に出さない。日付の分かる写真と混ざっていたら、分かる写真だけに付ける。
//    再生の画面・思い出動画にも、保存した日を撮影日として出さない
// 3. 本物の IndexedDB：1件の書き込みの容量不足（要求の error）を「容量不足」として受け取り、まとめて追加をそこで止める（保存できた分・前からある分は残る）
// 4. ライブの日の流れ：写真60枚＋動画3本（DAY1・深夜・DAY2・別の日・撮影日時なし）を一気に追加 → 日ごとのまとまり・候補・深夜の候補
// 5. 追加の途中でアプリが閉じられた（処理が返ってこない）→ 保存できた分は全部読める・進み具合が残る・もう一度選ぶと残りだけ入る
// 6. バックアップ（ZIP）と復元：撮影日時・公演・動画が戻る・2回戻しても増えない・今あるものを消さない
// 写真・動画はテストの中で作る小さな絵と、中身のない試験用の動画 Blob だけ（本物の写真・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { readVideoTakenDate, mvhdCreationTime, localTakenFromTime, readPhotoTakenDate } from "../js/photoExif.js";
import { importFilesToAlbum, readUnfinishedImport, importRetryFiles } from "../js/photoStudioImport.js";
import { createPhotoStudioStore, createMemoryStudioBackend, openIndexedDbStudioBackend } from "../js/photoStudioStore.js";
import * as memoriesModule from "../js/photoMemories.js";
import { memoryGroups, groupsNeedingLive, liveCandidatesForDay, isDatedWork, lateNightCandidates } from "../js/photoMemories.js";
import { liveSuggestCard, memoryTitle, homeSections, SAVED_DAY_NOTE } from "../js/photoStudioHome.js";
import { playerItemsFromWorks, formatDayHeading } from "../js/photoStudioAlbum.js";
import { renderMemoryHead } from "../js/photoMemoryPage.js";
import { initialDesignSettings, workFieldsFromSettings } from "../js/photoStudioDesigns.js";
import { probeBlobStorage, isStorageUnavailable } from "../js/storageProbe.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups } from "../js/photoStudioZipBackup.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES } from "../js/data/setlists.js";

const DATA = { performances: SETLIST_PERFORMANCES, unverified: UNVERIFIED_SETLIST_PERFORMANCES, events: LIVE_EVENTS, solo: [] };
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- 試験用の入れ物（MP4 の箱）を作る ----
function box(type, ...parts) {
  const body = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(8 + body);
  new DataView(out.buffer).setUint32(0, 8 + body);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  let at = 8;
  parts.forEach((part) => {
    out.set(part, at);
    at += part.length;
  });
  return out;
}
const MP4_EPOCH = 2082844800;
function mvhd(utcMs, version = 0) {
  const seconds = utcMs === 0 ? 0 : Math.floor(utcMs / 1000) + MP4_EPOCH;
  const body = new Uint8Array(version === 1 ? 112 : 100);
  const view = new DataView(body.buffer);
  body[0] = version;
  if (version === 1) {
    view.setUint32(4, Math.floor(seconds / 2 ** 32));
    view.setUint32(8, seconds % 2 ** 32);
  } else view.setUint32(4, seconds);
  return box("mvhd", body);
}
// moov を後ろに置く（iPhone の MOV と同じ並び）。mdatBytes：中身の大きさ
function fakeMp4(utcMs, { version = 0, moovFirst = false, mdatBytes = 2048, type = "video/mp4", name = "clip.mp4", extraBefore = null } = {}) {
  const ftyp = box("ftyp", new Uint8Array([0x69, 0x73, 0x6f, 0x6d, 0, 0, 2, 0]));
  const mdat = box("mdat", new Uint8Array(mdatBytes).map((_, i) => (i * 7 + (utcMs % 251)) & 255));
  const moov = box("moov", ...(extraBefore ? [extraBefore] : []), mvhd(utcMs, version), box("trak", new Uint8Array(16)));
  const parts = moovFirst ? [ftyp, moov, mdat] : [ftyp, mdat, moov];
  return new File(parts, name, { type });
}
const localMs = (y, m, d, hh, mm) => new Date(y, m - 1, d, hh, mm).getTime();

// ---- 試験用の写真（小さな絵＋撮影日時の EXIF） ----
let photoSerial = 0;
async function canvasJpeg(hue) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = `hsl(${hue % 360},70%,55%)`;
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = "#fff";
  ctx.fillRect(4 + (hue % 40), 4, 10, 10); // 1枚ずつ違う絵（同じ写真として飛ばされないように）
  ctx.fillRect(4, 30, (hue * 3) % 56, 6);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  return new Uint8Array(await blob.arrayBuffer());
}
// JPEG の先頭に EXIF（DateTimeOriginal だけ）を入れる
function withExif(jpeg, when) {
  const tiff = new Uint8Array(64);
  const view = new DataView(tiff.buffer);
  tiff.set([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0]);
  view.setUint16(8, 1, true);
  view.setUint16(10, 0x8769, true);
  view.setUint16(12, 4, true);
  view.setUint32(14, 1, true);
  view.setUint32(18, 26, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 0x9003, true);
  view.setUint16(30, 2, true);
  view.setUint32(32, 20, true);
  view.setUint32(36, 44, true);
  tiff.set([...`${when}\u0000`].map((c) => c.charCodeAt(0)), 44);
  const app1 = new Uint8Array(4 + 6 + tiff.length);
  app1.set([0xff, 0xe1, ((app1.length - 2) >> 8) & 255, (app1.length - 2) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  app1.set(tiff, 10);
  const out = new Uint8Array(jpeg.length + app1.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(app1, 2);
  out.set(jpeg.subarray(2), 2 + app1.length);
  return out;
}
async function photoFile(name, when = null) {
  photoSerial += 1;
  const jpeg = await canvasJpeg(photoSerial * 29);
  return new File([when ? withExif(jpeg, when) : jpeg], name, { type: "image/jpeg" });
}

// 動画は中身を描かない試験用の保存（saveVideoAsIs の代わり。受け取った値をそのまま作品にする）
function fakeSaveVideo(seen = []) {
  return async (file, store, base, { fingerprint }) => {
    seen.push({ name: file.name, date: base.date, takenAt: base.takenAt });
    const thumb = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
    const { work } = await store.addVideoWork({ ...base, kind: "video", plain: true, duration: 3 }, { blob: file, type: file.type, width: 320, height: 240, duration: 3, fingerprint }, { thumb, thumbWidth: 32, thumbHeight: 24 });
    return work;
  };
}
function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

// ---- 1. 動画の撮影日時 ----
async function runVideoDateTests() {
  console.log("--- v451 photo：動画の撮影日時（MP4・MOV の作った時刻。読めなければ空） ----");
  const day1 = localMs(2026, 10, 15, 19, 10);
  assertEqual(await readVideoTakenDate(fakeMp4(day1)), { date: "2026-10-15", takenAt: "2026-10-15T19:10" }, "moov が後ろ（iPhone の MOV の並び）でも読める・この端末の時間帯の日時");
  assertEqual(await readVideoTakenDate(fakeMp4(day1, { moovFirst: true })), { date: "2026-10-15", takenAt: "2026-10-15T19:10" }, "moov が前でも読める");
  assertEqual(await readVideoTakenDate(fakeMp4(day1, { version: 1 })), { date: "2026-10-15", takenAt: "2026-10-15T19:10" }, "mvhd の版1（64ビットの時刻）も読める");
  assertEqual(await readVideoTakenDate(fakeMp4(day1, { extraBefore: box("udta", new Uint8Array(40)) })), { date: "2026-10-15", takenAt: "2026-10-15T19:10" }, "mvhd の前に別の箱があっても読める");
  assertEqual(await readVideoTakenDate(fakeMp4(localMs(2026, 10, 16, 0, 40), { type: "video/quicktime", name: "IMG_0001.MOV" })), { date: "2026-10-16", takenAt: "2026-10-16T00:40" }, "深夜（0:40）の動画は、その日の 0:40（前の日にはしない。候補で聞く）");
  assertEqual(await readVideoTakenDate(fakeMp4(0)), null, "作った時刻が 0（書いていない）→ 分からない（保存した日にしない）");
  assertEqual(await readVideoTakenDate(fakeMp4(Date.UTC(1995, 0, 1))), null, "2000年より前（時計が合っていない機器）→ 分からない");
  assertEqual(await readVideoTakenDate(fakeMp4(Date.now() + 10 * 86400000)), null, "10日先の時刻 → 分からない");
  // 【レビュー#3】読み込む今から10分以内の時刻は、写真ピッカーが変換した時刻（＝追加した時刻）かもしれない → 分からない
  {
    const now = localMs(2026, 12, 15, 20, 0);
    assertEqual(await readVideoTakenDate(fakeMp4(now - 60 * 1000), { now }), null, "1分前の時刻（変換した時刻かもしれない）→ 分からない");
    assertEqual(await readVideoTakenDate(fakeMp4(now - 9 * 60 * 1000), { now }), null, "9分前 → 分からない");
    assertEqual(await readVideoTakenDate(fakeMp4(now + 60 * 60 * 1000), { now }), null, "1時間先（時計のずれ）→ 分からない");
    assertEqual(await readVideoTakenDate(fakeMp4(now - 11 * 60 * 1000), { now }), { date: "2026-12-15", takenAt: "2026-12-15T19:49" }, "11分前 → 撮影日時として使う");
  }
  assertEqual(await readVideoTakenDate(new File([new Uint8Array(300)], "x.mp4", { type: "video/mp4" })), null, "MP4 でない中身 → 分からない（例外にしない）");
  assertEqual(await readVideoTakenDate(new File([fakeMp4(day1).slice(0, 40)], "cut.mp4", { type: "video/mp4" })), null, "途中で切れた動画 → 分からない");
  assertEqual(await readVideoTakenDate(null), null, "ファイルが無い → 分からない");
  // 大きな mdat（大きさだけ。中身は読まない）：箱の頭だけをたどる
  let reads = 0;
  const big = fakeMp4(day1, { mdatBytes: 3 * 1024 * 1024 });
  const spy = { size: big.size, type: big.type, slice: (a, b) => { reads += 1; return big.slice(a, b); } };
  assertEqual((await readVideoTakenDate(spy))?.takenAt, "2026-10-15T19:10", "3MB の動画：読める");
  assertEqual(reads <= 5, true, `3MB の動画：小さな読み込み ${reads}回だけ（丸ごと読まない）`);
  assertEqual(mvhdCreationTime(new Uint8Array(8)), null, "mvhd が短すぎる → null");
  assertEqual(localTakenFromTime(Number.NaN), null, "おかしな時刻 → null");
  // 写真の読み取りは今までどおり（動画には使わない）
  assertEqual(await readPhotoTakenDate(fakeMp4(day1)), null, "写真の EXIF 読み取りは動画では null（今までどおり）");

  // 取り込み：動画にも撮影日時が入る。読めなければ空（保存した日ではない）・公演のページからは公演の日
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const seen = [];
  const files = [fakeMp4(day1, { name: "a.mp4" }), fakeMp4(0, { name: "b.mp4", mdatBytes: 3000 })];
  const result = await importFilesToAlbum(files, store, {}, { saveVideo: fakeSaveVideo(seen), storage: memoryStorage() });
  assertEqual(result.saved.length, 2, "動画2本を保存");
  assertEqual(seen, [{ name: "a.mp4", date: "2026-10-15", takenAt: "2026-10-15T19:10" }, { name: "b.mp4", date: "", takenAt: "" }], "撮影日時のある動画は撮影日・無い動画は空（保存した日を撮影日にしない）");
  const works = await store.listWorks();
  assertEqual(works.map((work) => [work.kind, work.takenAt, work.date]).sort(), [["video", "", ""], ["video", "2026-10-15T19:10", "2026-10-15"]], "作品に撮影日時が入る（無い動画は空のまま）");
  const seen2 = [];
  const store2 = createPhotoStudioStore(createMemoryStudioBackend());
  await importFilesToAlbum([fakeMp4(0, { name: "c.mp4", mdatBytes: 3100 }), fakeMp4(localMs(2026, 10, 15, 20, 0), { name: "d.mp4", mdatBytes: 3200 })], store2, { albumId: "live", eventName: "公演X", liveId: "live-x", fallbackDate: "2026-10-16" }, { saveVideo: fakeSaveVideo(seen2), storage: memoryStorage() });
  assertEqual(seen2.map((item) => item.date), ["2026-10-16", "2026-10-15"], "公演のページから：撮影日時の無い動画は公演の日・ある動画は撮影日（写真と同じ順）");
}

// ---- 2. 撮影日の分からない写真・動画の候補 ----
async function runUndatedSuggestTests() {
  console.log("--- v451 photo：撮影日の分からない写真・動画だけの日には公演を候補に出さない ----");
  const day = "2026-10-16";
  assertEqual(liveCandidatesForDay(day, DATA).length > 0, true, `前提：${day} にはアプリの公演がある`);
  const savedOn = (y, m, d, h = 21) => new Date(y, m - 1, d, h, 0).getTime();
  const dated0 = () => [{ workId: "x1", kind: "plain", takenAt: "2026-10-16T18:00", date: "2026-10-16", createdAt: savedOn(2026, 10, 16), photoIds: ["x"] }];
  // ライブの次の日（DAY2 の日）に、DAY1 のスクショ（撮影日時なし）と撮影日時の無い動画を入れた
  const undated = [
    { workId: "u1", kind: "plain", date: "", takenAt: "", createdAt: savedOn(2026, 10, 16), photoIds: ["a1"] },
    { workId: "u2", kind: "video", date: "", takenAt: "", createdAt: savedOn(2026, 10, 16), videoId: "v1" },
  ];
  const groups = memoryGroups(undated);
  assertEqual(groups.map((group) => [group.day, group.dated]), [[day, 0]], "まとまりは保存した日・日付の分かる作品は0");
  assertEqual(groupsNeedingLive(groups, DATA), [], "撮影日の分からないものだけの日：その日の公演（DAY2）を候補に出さない");
  assertEqual(isDatedWork(undated[0]), false, "isDatedWork：日付なし → false");
  const titles = homeSections("day", groups, undated).map((section) => section.title);
  assertEqual(titles, [`${memoryTitle({ day })}・${SAVED_DAY_NOTE}`], `ホームの見出し：日付は切らずに、追加した日と分かる言葉を後ろに（${titles[0]}）`);
  assertEqual(homeSections("day", memoryGroups(dated0()), dated0()).map((section) => section.title), [memoryTitle({ day })], "日付の分かる日の見出しは今までどおり");
  // 日付の分かる写真と混ざった日：候補は出す。付けるのは日付の分かる写真だけ
  const dated = [
    { workId: "d1", kind: "plain", takenAt: "2026-10-16T18:30", date: "2026-10-16", createdAt: savedOn(2026, 10, 16), photoIds: ["b1"] },
    { workId: "d2", kind: "plain", takenAt: "2026-10-16T19:00", date: "2026-10-16", createdAt: savedOn(2026, 10, 16), photoIds: ["b2"] },
  ];
  const mixed = memoryGroups([...dated, ...undated]);
  assertEqual([mixed[0].dated, mixed[0].works.length], [2, 4], "混ざった日：日付の分かる作品 2 / 全部 4");
  const need = groupsNeedingLive(mixed, DATA)[0];
  assertEqual(Boolean(need) && need.candidates.length > 0, true, "混ざった日：日付の分かる写真があるので候補は出す");
  const calls = [];
  const card = liveSuggestCard({ group: need.group, candidates: [need.candidates[0]] }, { api: { updateWorks: async (ids, fields) => calls.push([ids, fields.liveId]) }, memoriesModule, after: () => {} });
  document.body.append(card);
  card.querySelector("#ps-live-suggest-link").click();
  await wait(0);
  assertEqual(calls.map(([ids]) => ids), [["d1", "d2"]], "［思い出にする］：日付の分かる2件だけに付ける（撮影日の分からない2件は付けない）");
  assertEqual(card.textContent.includes("の2件は"), true, "文の件数も付ける数（2件）");
  assertEqual(card.textContent.includes("撮影日の分からない2件は入れません"), true, "入れない件数を説明に書く");
  // ホームでは説明（.ps-note）が畳まれ、題の行は2行で切れる → 入れない件数は題の外の1行に出す（SE で見えなかった）
  const undatedLineEl = card.querySelector("#ps-live-suggest-undated");
  assertEqual(Boolean(undatedLineEl) && undatedLineEl.textContent, "撮影日の分からない2件は入れません", "入れない件数は、畳まれない1行に出す");
  assertEqual(Boolean(undatedLineEl?.closest(".ps-live-suggest-title, .ps-note")), false, "その1行は、2行で切れる題・畳まれる説明の中に入れない");
  card.remove();
  // 全部が日付の分かる日：今までどおり全部に付ける
  const calls2 = [];
  const plain = memoryGroups(dated);
  const need2 = groupsNeedingLive(plain, DATA)[0];
  const card2 = liveSuggestCard({ group: need2.group, candidates: [need2.candidates[0]] }, { api: { updateWorks: async (ids) => calls2.push(ids) }, memoriesModule, after: () => {} });
  document.body.append(card2);
  card2.querySelector("#ps-live-suggest-link").click();
  await wait(0);
  assertEqual(calls2, [["d1", "d2"]], "全部が日付の分かる日：今までどおり全部に付ける");
  assertEqual(card2.textContent.includes("撮影日の分からない"), false, "全部が日付の分かる日：説明は今までどおり");
  assertEqual(card2.querySelector("#ps-live-suggest-undated"), null, "全部が日付の分かる日：入れない件数の行は出さない");
  assertEqual(card2.textContent.includes("null"), false, "行が無いときに「null」の字が出ない");
  card2.remove();
  // 古い形のまとまり（dated が無い。前の版の計算・テストの値）は今までどおり
  const oldShape = { ...plain[0] };
  delete oldShape.dated;
  assertEqual(groupsNeedingLive([oldShape], DATA).length, 1, "dated の無いまとまり（古い形）は今までどおり候補を出す");
  // 再生・思い出動画に渡す日付：撮影日の分からない作品には出さない（保存した日を撮影日に見せない）
  const items = playerItemsFromWorks([...undated, ...dated, { workId: "m1", kind: "plain", date: "2026-10-20", takenAt: "", createdAt: savedOn(2026, 12, 1), photoIds: ["m"] }], { store: {} });
  assertEqual(items.map((item) => item.date), ["", "", "2026-10-16", "2026-10-16", "2026-10-20"], "再生の日付：撮影日の分からない作品は空・撮影日／自分で入れた日はそのまま");
  // 深夜の候補は撮影日時のある写真だけ（撮影日時の無いものは深夜にしない＝今までどおり）
  const lateUndated = memoryGroups([{ workId: "n1", kind: "plain", date: "", takenAt: "", createdAt: new Date(2026, 9, 16, 1, 0).getTime(), photoIds: ["c1"] }]);
  assertEqual(lateNightCandidates(lateUndated[0], lateUndated, DATA), [], "撮影日時の無い写真を 1:00 に入れても、深夜の候補にしない");
}

// ---- 3. 本物の IndexedDB：1件の書き込みの容量不足 ----
async function runIndexedDbQuotaTests() {
  console.log("--- v451 photo：本物の IndexedDB で、書き込みの容量不足を受け取って止める ----");
  // IndexedDB に写真（Blob）を入れられない環境（プライベートブラウズ・試験用の使い捨ての WebKit など）では飛ばす
  const probe = globalThis.indexedDB ? await probeBlobStorage().catch(() => "unknown") : "no-indexeddb";
  if (!globalThis.indexedDB || isStorageUnavailable(probe)) {
    assertEqual(true, true, `IndexedDB に写真を入れられない環境（${probe}）：飛ばす`);
    return;
  }
  const dbName = `equalLovePhotoStudio-test-v451-${Date.now()}`;
  const backend = await openIndexedDbStudioBackend({ dbName });
  const store = createPhotoStudioStore(backend, { probeStorage: async () => "ok" });
  const storage = memoryStorage();
  // 前からある写真（容量不足のあとも残ること）
  const first = await importFilesToAlbum([await photoFile("old1.jpg", "2026:10:01 12:00:00"), await photoFile("old2.jpg")], store, {}, { storage });
  assertEqual(first.saved.length, 2, "前からある写真 2枚");
  // 新しい写真の4回目の put から（3枚を保存した後）、要求ごとに失敗させる（ConstraintError を起こし、その要求の error を容量不足に見せる）。
  // ＝Safari などで容量不足が「要求の失敗」として届く形のまね（このとき transaction.error はまだ空）
  const proto = IDBObjectStore.prototype;
  const originalPut = proto.put;
  const errorDesc = Object.getOwnPropertyDescriptor(IDBRequest.prototype, "error");
  let puts = 0;
  proto.put = function patchedPut(value, ...rest) {
    if (this.name === "photos") puts += 1;
    if (this.name === "photos" && puts >= 4) {
      // 同じまとまりの中で、同じ鍵を put → add（add の要求だけが ConstraintError で失敗する）
      originalPut.call(this, { ...value, photoId: "dup-key-for-test" });
      return this.add({ ...value, photoId: "dup-key-for-test" }, ...rest);
    }
    return originalPut.call(this, value, ...rest);
  };
  Object.defineProperty(IDBRequest.prototype, "error", {
    configurable: true,
    get() {
      const error = errorDesc.get.call(this);
      return error?.name === "ConstraintError" ? new DOMException("試験：容量が足りない", "QuotaExceededError") : error;
    },
  });
  let result;
  try {
    const files = [];
    for (let i = 0; i < 8; i += 1) files.push(await photoFile(`new${i}.jpg`, `2026:10:15 19:${String(10 + i).padStart(2, "0")}:00`));
    result = await importFilesToAlbum(files, store, {}, { storage });
  } finally {
    proto.put = originalPut;
    Object.defineProperty(IDBRequest.prototype, "error", errorDesc);
  }
  assertEqual(result.quotaStopped, true, "要求の容量不足 → 容量不足として止まる（次の写真へ進み続けない）");
  assertEqual(result.failed.map((item) => item.code), ["quota"], "失敗は1件だけ（容量不足）");
  assertEqual(result.saved.length, 3, "止まる前に保存できた 3枚");
  assertEqual(result.notTried.length, 4, "まだ試していない 4枚（［残りを追加］で選び直せる）");
  const works = await store.listWorks();
  assertEqual(works.length, 5, "前からある 2枚＋保存できた 3枚（途中の1枚は入っていない）");
  const readable = await Promise.all(works.map(async (work) => Boolean((await store.getPhoto(work.photoIds[0]))?.blob?.size)));
  assertEqual(readable.every(Boolean), true, "残っている作品はどれも写真が読める（途中までの写真・作品が無い）");
  assertEqual((await store.listPhotos()).some((photo) => photo.photoId === "dup-key-for-test"), false, "失敗した書き込みのまとまりは何も残らない");
  assertEqual(readUnfinishedImport(storage), null, "最後まで進んだ（止めた）ので、途中の記録は消える");
  backend.close?.();
  await new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(dbName);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

// ---- 4・5. ライブの日の流れ（60枚＋動画）と、途中で閉じた場合 ----
async function runLiveDayImportTests() {
  console.log("--- v451 photo：写真60枚と動画3本を一気に追加（DAY1・深夜・DAY2・別の日・撮影日時なし）・途中で閉じた場合 ----");
  const files = [];
  for (let i = 0; i < 25; i += 1) files.push(await photoFile(`d1-${i}.jpg`, `2026:10:15 ${18 + Math.floor(i / 10)}:${String((i * 6) % 60).padStart(2, "0")}:00`));
  for (let i = 0; i < 5; i += 1) files.push(await photoFile(`late-${i}.jpg`, `2026:10:16 0${Math.floor(i / 3)}:${String(10 + i * 9).padStart(2, "0")}:00`));
  for (let i = 0; i < 20; i += 1) files.push(await photoFile(`d2-${i}.jpg`, `2026:10:16 ${18 + Math.floor(i / 10)}:${String((i * 5) % 60).padStart(2, "0")}:00`));
  for (let i = 0; i < 6; i += 1) files.push(await photoFile(`nov-${i}.jpg`, `2026:11:03 14:${String(i * 7).padStart(2, "0")}:00`));
  for (let i = 0; i < 4; i += 1) files.push(await photoFile(`noexif-${i}.jpg`));
  files.splice(10, 0, fakeMp4(localMs(2026, 10, 15, 19, 30), { name: "d1.mov", type: "video/quicktime" }));
  files.splice(40, 0, fakeMp4(localMs(2026, 10, 16, 19, 30), { name: "d2.mp4", mdatBytes: 2500 }));
  files.push(fakeMp4(0, { name: "nodate.mp4", mdatBytes: 2600 }));
  assertEqual([files.length, files.filter((file) => file.type.startsWith("video/")).length], [63, 3], "写真60枚＋動画3本");

  // 5. 途中で閉じた：31枚目の写真の描き直しが返ってこない（アプリが閉じられた）。その前に写真30枚＋動画1本が保存済み
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  const storage = memoryStorage();
  const { processPhotoFile } = await import("../js/seichiPhotoImage.js");
  let count = 0;
  const hang = (file, options) => {
    count += 1;
    return count === 31 ? new Promise(() => {}) : processPhotoFile(file, options);
  };
  const closed = importFilesToAlbum(files, store, {}, { storage, processPhoto: hang, overlap: false, saveVideo: fakeSaveVideo(), fileTimeoutMs: 600000 });
  await waitUntil(async () => (await store.listWorks()).length >= 31, 30000);
  await wait(300);
  await wait(50);
  const unfinished = readUnfinishedImport(storage);
  assertEqual(Boolean(unfinished) && unfinished.total === 63 && unfinished.saved === 31, true, `途中の記録が残る（${JSON.stringify(unfinished)}）`);
  const halfway = await store.listWorks();
  const intact = await Promise.all(halfway.map(async (work) => (work.kind === "video" ? Boolean((await store.getVideo(work.videoId))?.blob) : Boolean((await store.getPhoto(work.photoIds[0]))?.blob))));
  assertEqual([halfway.length, intact.every(Boolean)], [31, true], "閉じた時点の作品 31件は、どれも写真・動画が読める（半分だけの作品が無い）");
  void closed; // この取り込みは返ってこない（アプリが閉じられたまね）

  // もう一度全部を選ぶ：残りだけが入る（同じ写真・動画は二重に入らない）
  const again = await importFilesToAlbum(files, store, {}, { storage, saveVideo: fakeSaveVideo() });
  const works = await store.listWorks();
  assertEqual([again.saved.length, again.skipped.length, again.failed.length], [32, 31, 0], "もう一度：残り 32件だけ保存・31件は「すでにある」");
  assertEqual([works.length, (await store.listPhotos()).length, (await store.listVideos()).length], [63, 60, 3], "全部で作品 63・写真 60・動画 3（重複なし）");
  assertEqual(readUnfinishedImport(storage), null, "最後まで進んだので途中の記録は消える");
  // ［残りをもう一度］：このブラウザで読めない HEIC は入れない（もう一度でも同じ失敗）。ほかの失敗・まだ試していない分は入れる
  const heic = new File([new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 1, 2, 3, 4])], "IMG_0001.HEIC", { type: "" });
  const retryCheck = await importFilesToAlbum([heic, files[0]], createPhotoStudioStore(createMemoryStudioBackend()), {}, { storage: memoryStorage(), processPhoto: async (file, options) => (file === heic ? Promise.reject(Object.assign(new Error("heic"), { name: "SeichiPhotoError", code: "heic" })) : processPhotoFile(file, options)) });
  assertEqual([retryCheck.saved.length, retryCheck.failed.map((item) => item.code)], [1, ["heic"]], "HEIC は読めなかった（理由つき）・ほかは保存");
  assertEqual(importRetryFiles(retryCheck).length, 0, "読めない HEIC は［もう一度］に入れない");
  assertEqual(importRetryFiles({ failed: [{ index: 0, code: "timeout", file: heic }], notTried: [{ index: 1, file: files[1] }] }).length, 2, "時間切れ・まだ試していない分は今までどおり［もう一度］に入る");

  // 日ごとのまとまり
  const groups = memoryGroups(works);
  const byDay = Object.fromEntries(groups.map((group) => [group.day, [group.works.length, group.dated]]));
  assertEqual(byDay["2026-10-15"], [26, 26], "10/15（DAY1）：写真25＋動画1、全部日付あり");
  assertEqual(byDay["2026-10-16"], [26, 26], "10/16：深夜5＋DAY2 20＋動画1、全部日付あり");
  assertEqual(byDay["2026-11-03"], [6, 6], "11/3（別の日）：6枚");
  const savedDay = groups.find((group) => group.dated === 0);
  assertEqual(Boolean(savedDay) && savedDay.works.length === 5, true, "撮影日時なし（写真4＋動画1）は「保存した日」のまとまり（別の日と混ざらない）");
  assertEqual(savedDay.works.every((work) => !work.takenAt && !work.date), true, "撮影日時なしの作品に、保存した日を撮影日として入れていない");
  // 候補：DAY1 の日・DAY2 の日（＋深夜は前の日の DAY1）・保存した日には出さない
  const needs = groupsNeedingLive(groups, DATA);
  const needDays = needs.map((item) => item.group.day);
  assertEqual(needDays.includes("2026-10-15") && needDays.includes("2026-10-16"), true, "DAY1・DAY2 の日に公演の候補");
  assertEqual(needDays.includes(savedDay.day), false, "保存した日（撮影日時なし）には候補を出さない");
  const late = needs.find((item) => item.group.day === "2026-10-16").candidates.filter((candidate) => candidate.lateNight);
  assertEqual(late.length > 0 && late[0].lateCount === 5, true, "10/16 の深夜 5枚には、前の日（DAY1）の公演を別の候補で聞く（勝手に付けない）");
  assertEqual(works.filter((work) => work.liveId || work.eventName).length, 0, "候補を出しても作品は変わらない（押すまで公演を付けない）");
}
async function waitUntil(check, timeout) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) return true;
    await wait(20);
  }
  return false;
}

// ---- 6. バックアップと復元 ----
async function runBackupTests() {
  console.log("--- v451 photo：バックアップ（ZIP）と復元（撮影日時・公演・動画が戻る・2回でも増えない・今あるものを消さない） ----");
  const source = createPhotoStudioStore(createMemoryStudioBackend());
  const storage = memoryStorage();
  const files = [await photoFile("b1.jpg", "2026:10:15 19:00:00"), await photoFile("b2.jpg", "2026:10:16 00:30:00"), await photoFile("b3.jpg"), fakeMp4(localMs(2026, 10, 15, 20, 0), { name: "bv.mp4", mdatBytes: 4000 })];
  await importFilesToAlbum(files, source, { albumId: "live", eventName: "公演X DAY1", liveId: "live-x", placeName: "会場X", fallbackDate: "2026-10-15" }, { storage, saveVideo: fakeSaveVideo() });
  const before = (await source.listWorks()).map((work) => ({ kind: work.kind, date: work.date, takenAt: work.takenAt, liveId: work.liveId, eventName: work.eventName, placeName: work.placeName, albumId: work.albumId })).sort((a, b) => (a.takenAt + a.kind < b.takenAt + b.kind ? -1 : 1));
  const plan = await planZipBackup(source);
  assertEqual([plan.works, plan.photos, plan.videos, plan.parts.length], [4, 3, 1, 1], "バックアップの中身：作品4・写真3・動画1（1つのファイル）");
  const zip = await buildZipPart(plan, 0);
  const zipFile = new File([zip.blob ?? zip], "backup.zip", { type: "application/zip" });
  // 戻す先には、前からある別の写真が1枚ある
  const target = createPhotoStudioStore(createMemoryStudioBackend());
  await importFilesToAlbum([await photoFile("keep.jpg", "2026:12:01 10:00:00")], target, {}, { storage: memoryStorage() });
  const inspected = await inspectZipBackups([zipFile], target);
  const restored = await restoreZipBackups(inspected, target);
  assertEqual([restored.worksAdded, restored.photosAdded, restored.videosAdded, restored.failed.length], [4, 3, 1, 0], "復元：作品4・写真3・動画1 を足した");
  const after = (await target.listWorks()).filter((work) => work.liveId === "live-x").map((work) => ({ kind: work.kind, date: work.date, takenAt: work.takenAt, liveId: work.liveId, eventName: work.eventName, placeName: work.placeName, albumId: work.albumId })).sort((a, b) => (a.takenAt + a.kind < b.takenAt + b.kind ? -1 : 1));
  assertEqual(after, before, "撮影日時・日付・公演・会場・アルバムがそのまま戻る（撮影日時の無い写真は空のまま）");
  assertEqual((await target.listWorks()).length, 5, "前からある写真も残る（消さない・上書きしない）");
  const videoBack = await target.getVideo((await target.listWorks()).find((work) => work.kind === "video").videoId);
  assertEqual(videoBack.blob.size, files[3].size, "動画は元の大きさのまま戻る");
  const twice = await restoreZipBackups(await inspectZipBackups([zipFile], target), target);
  assertEqual([twice.worksAdded, twice.photosAdded, twice.videosAdded, (await target.listWorks()).length], [0, 0, 0, 5], "同じバックアップをもう一度戻しても増えない");
}

export async function runPhoto6V451Tests() {
  console.log("=== v451 photo：写真・動画・端末内データの安定性 ===");
  await runVideoDateTests();
  await runUndatedSuggestTests();
  await runIndexedDbQuotaTests();
  await runLiveDayImportTests();
  await runBackupTests();
  await runReviewFixTests();
}

// ---- レビューの指摘（#2 聖地巡礼の写真・#4 飾りの日付・#5 見出し） ----
async function runReviewFixTests() {
  console.log("--- v451 photo：レビューの指摘 ----");
  const day = "2026-10-16";
  const savedOn = new Date(2026, 9, 16, 21, 0).getTime();
  // #2 日付の分かる作品が聖地巡礼の写真（virtual）だけの日：付けられる作品が0件 → 候補を出さない・カードも作らない
  const seichi = { workId: "seichi:1", kind: "plain", virtual: "seichi", date: day, takenAt: "", createdAt: savedOn, photoIds: ["s1"] };
  const undated = { workId: "u9", kind: "plain", date: "", takenAt: "", createdAt: savedOn, photoIds: ["u9"] };
  const groups = memoryGroups([seichi, undated]);
  assertEqual(groups[0].dated, 1, "#2 前提：聖地巡礼の写真は日付の分かる作品に数える（見出しは今まで通り）");
  assertEqual(groupsNeedingLive(groups, DATA).length, 0, "#2 日付の分かる作品が聖地巡礼の写真だけの日には、公演の候補を出さない");
  assertEqual(groupsNeedingLive(memoryGroups([seichi]), DATA).length, 0, "#2 聖地巡礼の写真だけの日にも候補を出さない");
  const fakeCandidate = liveCandidatesForDay(day, DATA)[0];
  assertEqual(liveSuggestCard({ group: groups[0], candidates: [fakeCandidate] }, { api: { updateWorks: async () => {} }, memoriesModule, after: () => {} }), null, "#2 付けられる作品が0件ならカードを作らない（null）");
  const plainDated = { workId: "p1", kind: "plain", date: day, takenAt: `${day}T18:00`, createdAt: savedOn, photoIds: ["p1"] };
  assertEqual(groupsNeedingLive(memoryGroups([seichi, plainDated]), DATA).length, 1, "#2 ふつうの日付の分かる写真があれば今まで通り候補を出す");

  // #4 撮影日の分からない写真の飾り：今日の日付を入れない（日付なしで保存）
  const settings = initialDesignSettings("simple", { date: "" });
  assertEqual([settings.text.date, workFieldsFromSettings(settings).date], ["", ""], "#4 日付なしで始めると、飾りにも作品にも日付が入らない");
  assertEqual(workFieldsFromSettings(initialDesignSettings("simple", { date: day })).date, day, "#4 撮影日があれば今まで通りその日");
  const screenText = await (await fetch(new URL("../js/photoStudioScreen.js", import.meta.url))).text();
  assertEqual(/session\.taken\?\.date \|\| today\(\)|text\.date \|\| today\(\)|session\.work\?\.date \|\| today\(\)/.test(screenText), false, "#4 飾り・動画の飾りの保存で、撮影日が無いときに今日の日付を入れない");

  // #5 日の思い出のページ：撮影日の分からない作品だけの日は「・追加した日」（ホームの見出しとそろえる）
  const head = (list) => {
    const slot = document.createElement("div");
    renderMemoryHead(slot, { focus: { type: "day", id: day, title: formatDayHeading(day) }, works: () => list, api: { push: () => {} }, openPlayer: () => false, playerItems: () => [], loadPlayer: () => Promise.resolve(null), suggestCard: null, showFavorites: () => {}, orderedWorks: () => list });
    return slot.querySelector("#ps-memory-title")?.textContent ?? "";
  };
  assertEqual(head([undated]), `${formatDayHeading(day)}・追加した日`, "#5 撮影日の分からない作品だけの日の見出しは「・追加した日」");
  assertEqual(head([undated, plainDated]), formatDayHeading(day), "#5 日付の分かる作品がある日は今まで通り");
}
