// 【2026-12-07 v441 photo-perf-video】写真・動画の保存と読み込みの層の性能の直し（画面は変えない）のテスト。
// ・作品の一覧の控え（IndexedDB の保存先だけ）：2回目は読み直さない・書いたら・読んでいる途中に書かれたら捨てる・写しを返す・時間で捨てる
// ・まとめて追加：動画の目印の一覧は最初に1回だけ読む（動画1本ごとに全部の動画を読まない）・同じ動画を二重に入れない
// ・バックアップを戻す前の確かめ：今ある作品・写真・動画を1件ずつ聞かない（結果は今までと同じ）
// 写真・動画はテストの中で作る小さな Blob だけ。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, openIndexedDbStudioBackend, WORKS_CACHE_MS } from "../js/photoStudioStore.js";
import { importFilesToAlbum } from "../js/photoStudioImport.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups } from "../js/photoStudioZipBackup.js";

const jpeg = (n) => new Blob([new Uint8Array([0xff, 0xd8, n & 255, (n >> 8) & 255, 0xff, 0xd9])], { type: "image/jpeg" });
const photoImages = (n) => ({ blob: jpeg(n), thumb: jpeg(n + 1), width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-perf441-${String(n).padStart(6, "0")}` });

// 数を数える保存先（persistent：true＝端末に残る保存先のふり）
function countingBackend({ persistent = true, delay = 0 } = {}) {
  const inner = createMemoryStudioBackend();
  const counts = { getAll: {}, get: 0 };
  let hold = null;
  const backend = {
    ...inner,
    persistent,
    counts,
    holdNextGetAll() {
      let release;
      hold = new Promise((resolve) => (release = resolve));
      return () => release();
    },
    async getAll(store) {
      counts.getAll[store] = (counts.getAll[store] ?? 0) + 1;
      const result = await inner.getAll(store);
      if (hold) {
        const waiting = hold;
        hold = null;
        await waiting;
      }
      if (delay) await new Promise((r) => setTimeout(r, delay));
      return result;
    },
    async get(store, key) {
      counts.get += 1;
      return inner.get(store, key);
    },
    write: (ops) => inner.write(ops),
  };
  return backend;
}

async function runCacheTests() {
  console.log("--- v441 作品の一覧の控え ---");
  const backend = countingBackend();
  const store = createPhotoStudioStore(backend, { probeStorage: null });
  await store.addPlainPhoto({ takenAt: "2026-12-01", albumId: "live" }, photoImages(1));
  const first = await store.listWorks();
  const second = await store.listWorks();
  assertEqual([first.length, second.length, backend.counts.getAll.works], [1, 1, 1], "2回目は読み直さない（控えを使う）");
  second[0].favorite = true;
  second.push({ workId: "x" });
  const third = await store.listWorks();
  assertEqual([third.length, third[0].favorite === true], [1, false], "返すのは写し（呼んだ側が変えても控えは変わらない）");
  await store.addPlainPhoto({ takenAt: "2026-12-02", albumId: "live" }, photoImages(3));
  const afterAdd = await store.listWorks();
  assertEqual([afterAdd.length, backend.counts.getAll.works], [2, 2], "保存したら控えを捨てて読み直す（新しい作品が必ず出る）");
  await store.updateWorks([afterAdd[0].workId], { favorite: true });
  assertEqual((await store.listWorks()).find((work) => work.workId === afterAdd[0].workId).favorite, true, "変えたら（お気に入りなど）すぐ反映");
  await store.removeWork(afterAdd[0].workId);
  assertEqual((await store.listWorks()).length, 1, "消したらすぐ反映");
  // 読んでいる途中に書かれた：その読んだ結果は控えにしない
  const release = backend.holdNextGetAll();
  store.forgetCachedWorks();
  const reading = store.listWorks();
  await new Promise((r) => setTimeout(r, 10));
  await store.addPlainPhoto({ takenAt: "2026-12-03", albumId: "live" }, photoImages(5));
  release();
  const stale = await reading;
  const fresh = await store.listWorks();
  assertEqual([stale.length <= 2, fresh.length], [true, 2], "読んでいる途中に保存されたら、その結果は控えにしない（次は新しい一覧）");
  // 時間で捨てる
  const realNow = Date.now;
  const before = backend.counts.getAll.works;
  try {
    Date.now = () => realNow() + WORKS_CACHE_MS + 1000;
    await store.listWorks();
  } finally {
    Date.now = realNow;
  }
  assertEqual(backend.counts.getAll.works, before + 1, `控えは ${WORKS_CACHE_MS / 1000}秒で捨てる（ほかのタブで変わったかもしれないため）`);
  // 画面が隠れたら捨てる（IndexedDB の保存先：visibilitychange）
  await store.listWorks();
  const count = backend.counts.getAll.works;
  document.dispatchEvent(new Event("visibilitychange"));
  await store.listWorks();
  assertEqual(backend.counts.getAll.works, count + 1, "画面が隠れた・戻ったら読み直す");
  // メモリーの保存先（アプリを開いている間だけ）は今までどおり毎回読む
  const memory = countingBackend({ persistent: false });
  const memoryStore = createPhotoStudioStore(memory, { probeStorage: null });
  await memoryStore.listWorks();
  await memoryStore.listWorks();
  assertEqual(memory.counts.getAll.works, 2, "メモリーの保存先では控えを使わない（今までどおり）");
  // 本物の IndexedDB でも：保存 → 一覧にすぐ出る
  const dbName = `perf441-${Date.now()}`;
  const idb = await openIndexedDbStudioBackend({ dbName });
  if (idb) {
    const real = createPhotoStudioStore(idb);
    await real.listWorks();
    await real.addPlainPhoto({ takenAt: "2026-12-04", albumId: "live" }, photoImages(7));
    const listed = await real.listWorks();
    assertEqual([listed.length, (await real.listWorks()).length], [1, 1], "IndexedDB：保存した作品が、控えがあってもすぐ出る");
    idb.close();
    indexedDB.deleteDatabase(dbName);
  }
}

async function runImportTests() {
  console.log("--- v441 まとめて追加：動画の目印は1回だけ読む ---");
  const backend = countingBackend({ persistent: false });
  const store = createPhotoStudioStore(backend, { probeStorage: null });
  let findCalls = 0;
  const original = store.findVideoByFingerprint;
  store.findVideoByFingerprint = async (...args) => {
    findCalls += 1;
    return original(...args);
  };
  const video = (name, mark) => Object.assign(new File([new Uint8Array(64)], name, { type: "video/mp4" }), { __mark: mark });
  const saveVideo = async (file, st, base, { fingerprint }) => (await st.addVideoWork({ ...base, kind: "video", plain: true, duration: 3 }, { blob: file, type: "video/mp4", width: 64, height: 36, duration: 3, fingerprint }, { thumb: jpeg(9), thumbWidth: 40, thumbHeight: 30 })).work;
  const files = [video("a.mp4", "v-a"), video("b.mp4", "v-b"), video("a2.mp4", "v-a"), video("c.mp4", "v-c")];
  const r1 = await importFilesToAlbum(files, store, {}, { saveVideo, fingerprint: async (file) => file.__mark, storage: null });
  assertEqual([r1.saved.length, r1.skipped.length, findCalls, backend.counts.getAll.videos], [3, 1, 0, 1], "4本（うち1本は同じ）：3本を保存・同じものは足さない・保存してある動画を読むのは最初の1回だけ");
  const r2 = await importFilesToAlbum(files, store, {}, { saveVideo, fingerprint: async (file) => file.__mark, storage: null });
  assertEqual([r2.saved.length, r2.skipped.length, backend.counts.getAll.videos], [0, 4, 2], "もう一度選んでも二重に入らない（読むのはその回の最初の1回）");
  const photosOnly = await importFilesToAlbum([], store, {}, { storage: null });
  assertEqual([photosOnly.saved.length, backend.counts.getAll.videos], [0, 2], "動画を選んでいないときは、動画の一覧を読まない");
}

async function runZipInspectTests() {
  console.log("--- v441 バックアップを戻す前の確かめ ---");
  const backend = countingBackend({ persistent: false });
  const store = createPhotoStudioStore(backend, { probeStorage: null });
  for (let i = 0; i < 6; i += 1) await store.addPlainPhoto({ takenAt: "2026-12-01", albumId: "live" }, photoImages(100 + i * 2));
  await store.addVideoWork({ kind: "video", plain: true, duration: 2, albumId: "live" }, { blob: new Blob([new Uint8Array(128)], { type: "video/mp4" }), type: "video/mp4", width: 64, height: 36, duration: 2, fingerprint: "v-zip" }, { thumb: jpeg(1), thumbWidth: 40, thumbHeight: 30 });
  const plan = await planZipBackup(store);
  assertEqual([plan.works, plan.photos, plan.videos, plan.parts.length], [7, 6, 1, 1], "中身の数（使われている写真・動画）");
  const zip = new File([await buildZipPart(plan, 0)], "b.zip", { type: "application/zip" });
  const gets = backend.counts.get;
  const same = await inspectZipBackups([zip], store);
  assertEqual([same.newWorks, same.existingWorks, same.newBytes, backend.counts.get - gets], [0, 7, 0, 0], "同じ端末へ：全部すでにある・足す量 0（1件ずつ聞かない）");
  const emptyBackend = countingBackend({ persistent: false });
  const empty = createPhotoStudioStore(emptyBackend, { probeStorage: null });
  const fresh = await inspectZipBackups([zip], empty);
  assertEqual([fresh.newWorks, fresh.existingWorks, fresh.newBytes > 0], [7, 0, true], "空の端末へ：全部が新しい");
  const restored = await restoreZipBackups(fresh, empty);
  assertEqual([restored.worksAdded, restored.photosAdded, restored.videosAdded, restored.failed.length, (await empty.listWorks()).length], [7, 6, 1, 0, 7], "戻すと全部入る（今までと同じ結果）");
  // 古い形の保存先（一覧を読めない）でも今までどおり
  const legacy = { getWork: async () => null, findPhotoByHash: async () => null, getVideo: async () => null };
  const old = await inspectZipBackups([zip], legacy);
  assertEqual([old.newWorks, old.ok], [7, true], "一覧を読めない保存先では、今までどおり1件ずつ確かめる");
}

export async function runPhotoPerfV441Tests() {
  console.log("=== v441 写真・動画の保存と読み込みの性能 ===");
  await runCacheTests();
  await runImportTests();
  await runZipInspectTests();
}
