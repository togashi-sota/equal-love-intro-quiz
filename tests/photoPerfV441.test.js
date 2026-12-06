// 【2026-12-07 v441 photo-perf-video】写真・動画の保存と読み込みの層の性能の直し（画面は変えない）のテスト。
// （作品の一覧の控え＝キャッシュは試したが、開き直しが速くならなかったので入れていない。NOTES 参照）
// ・まとめて追加：動画の目印の一覧は最初に1回だけ読む（動画1本ごとに全部の動画を読まない）・同じ動画を二重に入れない
// ・バックアップを戻す前の確かめ：今ある作品・写真・動画を1件ずつ聞かない（結果は今までと同じ）
// 写真・動画はテストの中で作る小さな Blob だけ。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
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
  await runImportTests();
  await runZipInspectTests();
}
