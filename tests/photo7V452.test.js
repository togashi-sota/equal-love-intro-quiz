// 【2026-12-15 v452 photo2】写真・動画機能の仕上げ（本人の指示 §11）
// 1. 撮影日：iPhone の動画の撮影時刻（com.apple.quicktime.creationdate）を mvhd より先に使う。
//    IFD0 の DateTime（ファイルを書き換えた日時）は撮影日にしない（撮影日・作成日・追加日を混同しない）
// 2. 公演の候補（「10月16日の写真が9件、そのうち6件が公演候補」）：入らない作品の理由を出す（撮影日が分からない・聖地巡礼の写真）。
//    前の日の公演（深夜の写真）の候補があるとき、その日の公演には深夜の写真を付けない
// 3. 途中で閉じたときの「保存した数」：保存先の作品で確かめ直す（記録が1件少なかった）。時間切れの1件があとから保存を終えたら「保存した」に数え直す
// 写真・動画はテストの中で作る小さな絵と、試験用の動画の入れ物（箱）だけ（本物の写真・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { readVideoTakenDate, readExifDateFromBytes, parseQuickTimeDate, quickTimeMetaValue } from "../js/photoExif.js";
import { importFilesToAlbum, readUnfinishedImport, readUnfinishedImportChecked, importResultText } from "../js/photoStudioImport.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import * as memoriesModule from "../js/photoMemories.js";
import { memoryGroups, groupsNeedingLive } from "../js/photoMemories.js";
import { liveSuggestCard } from "../js/photoStudioHome.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES } from "../js/data/setlists.js";

const DATA = { performances: SETLIST_PERFORMANCES, unverified: UNVERIFIED_SETLIST_PERFORMANCES, events: LIVE_EVENTS, solo: [] };
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const DAY2_LIVE = "live-9th-anniversary-premium-concert";

// ---- 試験用の動画の入れ物（MP4・MOV の箱） ----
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
const u32 = (value) => {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value);
  return out;
};
const text = (value) => new TextEncoder().encode(value);
function mvhd(utcMs) {
  const body = new Uint8Array(100);
  new DataView(body.buffer).setUint32(4, utcMs ? Math.floor(utcMs / 1000) + 2082844800 : 0);
  return box("mvhd", body);
}
// iPhone の形の meta（hdlr mdta・keys・ilst）。iso：ISO の meta（版・印の4バイトつき）
function qtMeta(entries, { iso = false } = {}) {
  const hdlr = box("hdlr", new Uint8Array(4), new Uint8Array(4), text("mdta"), new Uint8Array(13));
  const keys = box("keys", new Uint8Array(4), u32(entries.length), ...entries.map(([key]) => box("mdta", text(key))));
  const ilst = box("ilst", ...entries.map(([, value], index) => box(String.fromCharCode(0, 0, 0, index + 1), box("data", u32(1), u32(0), text(value)))));
  return box("meta", ...(iso ? [new Uint8Array(4)] : []), hdlr, keys, ilst);
}
function fakeVideo({ mvhdMs = 0, meta = null, metaInUdta = false, name = "clip.mov", type = "video/quicktime", traks = 1, trakBytes = 3000 } = {}) {
  const ftyp = box("ftyp", text("qt  "), new Uint8Array(4));
  const mdat = box("mdat", new Uint8Array(4096).map((_, i) => (i * 13 + mvhdMs) & 255));
  const parts = [mvhd(mvhdMs), ...Array.from({ length: traks }, () => box("trak", new Uint8Array(trakBytes)))];
  if (meta) parts.push(metaInUdta ? box("udta", meta) : meta);
  return new File([ftyp, mdat, box("moov", ...parts)], name, { type });
}

// ---- 試験用の写真（小さな絵＋EXIF の日時） ----
let serial = 0;
async function canvasJpeg() {
  serial += 1;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = `hsl(${(serial * 37) % 360},70%,55%)`;
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = "#fff";
  ctx.fillRect(serial % 50, 4, 10, 10);
  ctx.fillRect(4, 30, (serial * 7) % 56, 6);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  return new Uint8Array(await blob.arrayBuffer());
}
// IFD0 の DateTime と Exif の DateTimeOriginal を、あるものだけ入れる
function exifBytes({ original = "", modified = "" } = {}) {
  const tiff = new Uint8Array(120);
  const view = new DataView(tiff.buffer);
  tiff.set([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0]);
  const ifd0 = [modified ? [0x0132, 2, 20, 80] : null, original ? [0x8769, 4, 1, 50] : null].filter(Boolean);
  view.setUint16(8, ifd0.length, true);
  ifd0.forEach(([tag, kind, count, value], index) => {
    const at = 10 + index * 12;
    view.setUint16(at, tag, true);
    view.setUint16(at + 2, kind, true);
    view.setUint32(at + 4, count, true);
    view.setUint32(at + 8, value, true);
  });
  view.setUint16(50, 1, true);
  view.setUint16(52, 0x9003, true);
  view.setUint16(54, 2, true);
  view.setUint32(56, 20, true);
  view.setUint32(60, 100, true);
  [...modified].forEach((c, i) => (tiff[80 + i] = c.charCodeAt(0)));
  [...original].forEach((c, i) => (tiff[100 + i] = c.charCodeAt(0)));
  return tiff;
}
async function photoFile(name, exif = null) {
  const jpeg = await canvasJpeg();
  if (!exif) return new File([jpeg], name, { type: "image/jpeg" });
  const tiff = exifBytes(exif);
  const app1 = new Uint8Array(10 + tiff.length);
  app1.set([0xff, 0xe1, ((app1.length - 2) >> 8) & 255, (app1.length - 2) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  app1.set(tiff, 10);
  return new File([jpeg.subarray(0, 2), app1, jpeg.subarray(2)], name, { type: "image/jpeg" });
}
function memoryStorage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

// ---- 1. 撮影日 ----
async function runTakenDateTests() {
  console.log("--- v452 photo2：撮影日（iPhone の動画の撮影時刻・ファイルの日時を撮影日にしない） ----");
  const now = Date.parse("2026-12-15T03:00:00Z");
  const justNow = now - 60000; // 写真ピッカーが変換した時刻（＝追加の直前）のまね
  const creation = [["com.apple.quicktime.make", "Apple"], ["com.apple.quicktime.creationdate", "2026-10-16T19:20:00+0900"]];
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: justNow, meta: qtMeta(creation) }), { now }), { date: "2026-10-16", takenAt: "2026-10-16T19:20" }, "iPhone の動画：mvhd が変換の時刻（10分以内）でも、撮影時刻（creationdate）で撮影日が分かる");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: justNow, meta: qtMeta(creation, { iso: true }), metaInUdta: true }), { now }), { date: "2026-10-16", takenAt: "2026-10-16T19:20" }, "udta の中の meta（ISO の形）でも読める");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: Date.parse("2026-10-16T07:30:00Z"), meta: qtMeta([["com.apple.quicktime.creationdate", "2026-10-15T23:30:00-0800"]]) }), { now }), { date: "2026-10-15", takenAt: "2026-10-15T23:30" }, "海外で撮った動画：撮った場所の時刻の日（この端末の時間帯で1日ずれない）");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: justNow }), { now }), null, "creationdate が無く mvhd が10分以内：今まで通り「分からない」");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: Date.parse("2026-10-16T10:20:00Z"), meta: qtMeta([["com.apple.quicktime.creationdate", "2026-12-15T11:59:00+0900"]]) }), { now }), null, "creationdate も10分以内なら「分からない」（撮ってすぐ入れた動画も今まで通り）");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: Date.parse("2026-10-16T10:20:00Z"), meta: qtMeta([["com.apple.quicktime.creationdate", "おかしな値"]]) }), { now }), { date: "2026-10-16", takenAt: "2026-10-16T19:20" }, "creationdate が読めなければ mvhd（UTC → この端末の時間帯）");
  assertEqual(await readVideoTakenDate(fakeVideo({ mvhdMs: 0, meta: qtMeta([["com.apple.quicktime.make", "Apple"]]) }), { now }), null, "どちらも無い：分からない");
  // 読み込みの量：trak（大きな表）の中身は読まない（長い動画では trak が数 MB になり、meta はその後ろにある）
  const big = fakeVideo({ mvhdMs: Date.parse("2026-10-16T10:20:00Z"), meta: qtMeta(creation), traks: 4, trakBytes: 400000 });
  let reads = 0;
  let bytesRead = 0;
  const spy = { size: big.size, type: big.type, slice: (a, b) => { reads += 1; bytesRead += Math.min(b, big.size) - a; return big.slice(a, b); } };
  assertEqual((await readVideoTakenDate(spy, { now }))?.date, "2026-10-16", "trak が大きくても（1.6MB）、後ろの meta まで読める");
  assertEqual(reads <= 10 && bytesRead < 100 * 1024, true, `読み込み ${reads}回・${Math.round(bytesRead / 1024)}KB だけ（動画 ${Math.round(big.size / 1024)}KB を丸ごと読まない）`);
  assertEqual([parseQuickTimeDate("2026-10-16T19:20:00+09:00")?.wall.takenAt, parseQuickTimeDate("2026-10-16T19:20:00Z")?.time, parseQuickTimeDate("2026-02-30T10:00:00+0900")], ["2026-10-16T19:20", Date.parse("2026-10-16T19:20:00Z"), null], "creationdate の読み方（コロン入りの時差・Z・ありえない日）");
  assertEqual(quickTimeMetaValue(new Uint8Array(4), "com.apple.quicktime.creationdate"), "", "壊れた meta：空（止まらない）");

  // 写真：DateTimeOriginal はそのまま。IFD0 の DateTime（ファイルを書き換えた日時）だけの写真は「分からない」
  const bytes = async (exif) => new Uint8Array(await (await photoFile("x.jpg", exif)).arrayBuffer());
  assertEqual(readExifDateFromBytes(await bytes({ original: "2026:10:16 19:05:00", modified: "2026:12:01 21:00:00" })), { date: "2026-10-16", takenAt: "2026-10-16T19:05" }, "編集して保存し直した写真：撮影日時（DTO）を使う（書き換えた日時ではない）");
  assertEqual(readExifDateFromBytes(await bytes({ modified: "2026:12:01 21:00:00" })), null, "書き換えた日時（DateTime）だけの写真：撮影日は「分からない」（前：12/01 を撮影日にした）");
}

// ---- 2. 公演の候補（9件のうち6件） ----
function sample() {
  let n = 0;
  const importedAt = new Date(2026, 11, 15, 10, 0).getTime();
  const w = (fields) => ({ workId: `w${(n += 1)}`, kind: "plain", photoIds: [`p${n}`], createdAt: importedAt + n, updatedAt: importedAt + n, date: "", takenAt: "", eventName: "", liveId: "", ...fields });
  return {
    evening: (k) => w({ date: "2026-10-16", takenAt: `2026-10-16T19:${String(10 + k).padStart(2, "0")}` }),
    late: (k) => w({ date: "2026-10-16", takenAt: `2026-10-16T0${k % 3}:${String(10 + k).padStart(2, "0")}` }),
    day1: (k) => w({ date: "2026-10-15", takenAt: `2026-10-15T19:${String(10 + k).padStart(2, "0")}` }),
    undatedOn: (time) => w({ createdAt: time + (n += 1) }),
    seichi: () => w({ workId: `seichi-photo:s${(n += 1)}`, virtual: "seichi", date: "2026-10-16", photoIds: [] }),
    undatedNow: () => w({ kind: "video" }),
  };
}
function cardFor(works, updates = []) {
  const need = groupsNeedingLive(memoryGroups(works), DATA)[0] ?? null;
  const card = need ? liveSuggestCard(need, { api: { updateWorks: async (ids, fields) => updates.push({ ids, fields }) }, memoriesModule, after: () => {} }) : null;
  return { need, card, text: card ? card.textContent.replace(/\s+/g, " ") : "" };
}
const range = (count, make) => Array.from({ length: count }, (_, k) => make(k));

async function runNineSixTests() {
  console.log("--- v452 photo2：「10月16日の写真が9件、そのうち6件が公演候補」の再現と説明 ----");
  // A：撮影日の分からない3件が「追加した日」で 10/16 に並ぶ（10/16 に追加したときだけ）→ 6件に付ける・3件は入れないと出す
  let s = sample();
  const a = cardFor([...range(6, s.evening), ...range(3, () => s.undatedOn(new Date(2026, 9, 16, 21, 0).getTime()))]);
  assertEqual([a.need?.group.works.length, a.card?.querySelector(".ps-live-suggest-lead")?.textContent, a.card?.querySelector(".ps-live-suggest-undated")?.textContent], [9, "10/16（金）の6件は", "撮影日の分からない3件は入れません"], "A 撮影日の分からない3件：6件に付け、入れない3件を1行で出す（前から）");
  // B：聖地巡礼の写真3件 → 前は「6件」とだけ出て理由が無かった
  s = sample();
  const b = cardFor([...range(6, s.evening), ...range(3, s.seichi)]);
  assertEqual([b.need?.group.works.length, b.need?.group.dated, b.card?.querySelector(".ps-live-suggest-lead")?.textContent, b.card?.querySelector(".ps-live-suggest-undated")?.textContent], [9, 9, "10/16（金）の6件は", "聖地巡礼の写真3件は入れません"], "B 聖地巡礼の写真3件：入れない理由を1行で出す（前は理由なし）");
  assertEqual(/聖地巡礼の写真には公演を付けません/.test(b.text), true, "B 説明の文にも理由");
  // C：深夜6件（DAY1 の帰り）＋夜3件（DAY2）→ 候補は DAY2 と「前の日：DAY1（深夜の6件）」。DAY2 は夜の3件だけに付ける
  s = sample();
  const lateWorks = range(6, s.late);
  const eveningWorks = range(3, s.evening);
  const updates = [];
  const c = cardFor([...lateWorks, ...eveningWorks, ...range(4, s.day1)], updates);
  const buttons = [...(c.card?.querySelectorAll(".ps-live-suggest-buttons .ps-button") ?? [])].map((button) => button.textContent);
  assertEqual(buttons.length, 2, "C 候補は2つ（その日の DAY2・前の日の DAY1）");
  assertEqual([/DAY2.*5時以降の3件$/.test(buttons[0]), /^前の日：.*DAY1（深夜の6件）$/.test(buttons[1])], [true, true], `C ボタンに何件に付けるか（${buttons.join(" ／ ")}）`);
  c.card.querySelector(`#ps-live-suggest-link`).click();
  await wait(0);
  assertEqual([updates[0]?.ids.slice().sort(), updates[0]?.fields.liveId], [eveningWorks.map((work) => work.workId).sort(), DAY2_LIVE], "C ［DAY2］は夜の3件だけに付ける（前：深夜の6件〈10/16 の 0〜2時〉まで DAY2 に付いた）");
  const c2 = cardFor([...lateWorks, ...eveningWorks], (updates.length = 0, updates));
  c2.card.querySelector(`#ps-live-suggest-link-1`).click();
  await wait(0);
  assertEqual([updates[0]?.ids.length, updates[0]?.fields.lateNightDate], [6, "2026-10-15"], "C ［前の日：DAY1］は深夜の6件だけ（日を前の日に。撮影日時は変えない）");
  // D：深夜だけの日（夜の写真なし）→ その日の公演（夕方から）は出さず、前の日の候補だけ
  s = sample();
  const d = cardFor(range(6, s.late));
  assertEqual([d.card?.classList.contains("is-late"), d.card?.querySelectorAll(".ps-live-suggest-buttons .ps-button").length], [true, 1], "D 深夜の写真だけの日：前の日の候補だけ（その日の DAY2 は出さない）");
  // E：撮影日の分からない動画（変換された時刻）は「追加した日」に → 10/16 は6件だけ（9件にならない）
  s = sample();
  const e = cardFor([...range(6, s.evening), ...range(3, s.undatedNow)]);
  assertEqual([e.need?.group.day, e.need?.group.works.length], ["2026-10-16", 6], "E 撮影日の分からない動画は 10/16 に入らない（追加した日のまとまりで、公演の候補は出さない）");
  assertEqual(memoryGroups([...range(6, s.evening), ...range(3, s.undatedNow)]).find((group) => group.dated === 0)?.works.length, 3, "E 追加した日のまとまり（撮影日不明 3件）");
  // 押すまで付けない：カードを作っただけでは何も変わらない
  const untouched = [];
  s = sample();
  cardFor([...range(6, s.late), ...range(3, s.evening)], untouched);
  assertEqual(untouched.length, 0, "カードを出しただけでは作品は変えない（押すまで付けない＝行ったとは決めない）");
}

// ---- 3. 途中で閉じたときの保存件数 ----
async function runSavedCountTests() {
  console.log("--- v452 photo2：途中で閉じたときの「保存した数」 ----");
  const files = [];
  for (let i = 0; i < 6; i += 1) files.push(await photoFile(`c${i}.jpg`, { original: `2026:10:16 19:${String(10 + i).padStart(2, "0")}:00` }));
  // 4枚目：保存（IndexedDB への書き込み）は終わったが、読み直して確かめる所でアプリが閉じられた
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend);
  let gets = 0;
  const closing = { ...store, getWork: (workId) => { gets += 1; return gets === 4 ? new Promise(() => {}) : store.getWork(workId); } };
  const storage = memoryStorage();
  void importFilesToAlbum(files, closing, {}, { storage, overlap: false });
  for (let i = 0; i < 400 && (await store.listWorks()).length < 4; i += 1) await wait(20);
  await wait(100);
  const raw = readUnfinishedImport(storage);
  const works = await store.listWorks();
  assertEqual([works.length, raw?.saved], [4, 3], "前提（前の不具合）：保存は4件・記録は3件（読み直しの間に閉じた）");
  const checked = await readUnfinishedImportChecked(store, { store: storage });
  assertEqual([checked?.saved, checked?.done, checked?.total], [4, 4, 6], "保存先で確かめ直すと 4件（画面の「N件を保存しました」が実際と一致）");
  // 別の操作の作品（飾った写真・追加の前に入っていた写真）は数えない
  const before = { ...raw, startedAt: raw.startedAt + 10 ** 9 };
  const storage2 = memoryStorage();
  storage2.setItem("equalLovePhotoStudio.importSession.v1", JSON.stringify(before));
  assertEqual((await readUnfinishedImportChecked(store, { store: storage2, now: before.startedAt + 1000 }))?.saved, 3, "追加を始める前に作られた作品は数えない（記録の数より少なくはしない）");
  assertEqual((await readUnfinishedImportChecked({ listWorks: async () => { throw new Error("x"); } }, { store: storage }))?.saved, 3, "保存先が読めないときは記録のまま");
  assertEqual(await readUnfinishedImportChecked(store, { store: memoryStorage() }), null, "途中の記録が無ければ null");

  // 時間切れにした1件が、あとから保存を終えた → 「保存した」に数え直す（「保存できませんでした」にしない）
  const slowStore = createPhotoStudioStore(createMemoryStudioBackend());
  const { processPhotoFile } = await import("../js/seichiPhotoImage.js");
  let calls = 0;
  const slow = async (file, options) => {
    calls += 1;
    const images = await processPhotoFile(file, options);
    if (calls === 2) await wait(250);
    return images;
  };
  const storage3 = memoryStorage();
  const result = await importFilesToAlbum(files.slice(0, 3), slowStore, {}, { storage: storage3, processPhoto: slow, overlap: false, fileTimeoutMs: 120, lateWaitMs: 2000 });
  const saved = await slowStore.listWorks();
  assertEqual([saved.length, result.saved.length, result.failed.length], [3, 3, 0], `時間切れの1件があとで保存された：保存 3・できなかった 0（${importResultText(result)}）`);
  await wait(50);
  assertEqual(readUnfinishedImport(storage3), null, "終わったあとに途中の記録を作り直さない");
}

// ---- 4. 作品の数の上限：止める（同じ失敗を重ねない） ----
async function runFullStopTests() {
  console.log("--- v452 photo2：作品の数の上限に達したら止める ----");
  const files = [];
  for (let i = 0; i < 5; i += 1) files.push(await photoFile(`f${i}.jpg`));
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  let adds = 0;
  const full = { ...store, addPlainPhoto: async (...args) => { adds += 1; if (adds >= 3) { const { PhotoStudioStoreError } = await import("../js/photoStudioStore.js"); throw new PhotoStudioStoreError("full", "多すぎる"); } return store.addPlainPhoto(...args); } };
  const result = await importFilesToAlbum(files, full, {}, { storage: memoryStorage(), overlap: false });
  assertEqual([result.saved.length, result.failed.length, result.notTried.length, result.fullStopped, adds], [2, 1, 2, true, 3], "上限に達したら止める：保存 2・できなかった 1・まだ試していない 2（前：残り全部で同じ失敗）");
  assertEqual(/上限に達したので止めました/.test(importResultText(result)), true, "結果の文で理由を言う");
}

export async function runPhoto7V452Tests() {
  console.log("=== v452 photo2：写真・動画機能の仕上げ ===");
  await runTakenDateTests();
  await runNineSixTests();
  await runSavedCountTests();
  await runFullStopTests();
}
