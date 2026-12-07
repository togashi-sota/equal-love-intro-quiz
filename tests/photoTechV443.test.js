// 【2026-12-07 v443 photo-tech】写真のまとめて追加を速くした（次の1枚の描き直しを重ねる）ことと、
// localStorage の容量が足りないときに今あるデータが壊れないことのテスト。
// 写真はテストの中で作る小さな File だけ（本物の写真・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { importFilesToAlbum, PREFETCH_MAX_BYTES, IMPORT_SESSION_KEY, readUnfinishedImport } from "../js/photoStudioImport.js";
import { renderPhotoHome } from "../js/photoStudioHome.js";
import { writeRestoredEntries, isStorageQuotaError } from "../js/backupSync.js";

const jpeg = (n) => new Blob([new Uint8Array([0xff, 0xd8, n & 255, (n >> 8) & 255, 0xff, 0xd9])], { type: "image/jpeg" });
const photoFile = (n, size = 64) => {
  const bytes = new Uint8Array(size);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = n & 255;
  bytes[3] = (n >> 8) & 255;
  return new File([bytes], `p${n}.jpg`, { type: "image/jpeg" });
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 描き直しの代わり（同時にいくつ動いているかを数える）。fail：失敗させる名前 → 何回目まで失敗するか
function fakeProcess({ delay = 5, fail = {} } = {}) {
  const state = { running: 0, maxRunning: 0, calls: [] };
  const run = async (file) => {
    state.calls.push(file.name);
    state.running += 1;
    state.maxRunning = Math.max(state.maxRunning, state.running);
    try {
      await wait(delay);
      if (fail[file.name] > 0) {
        fail[file.name] -= 1;
        throw Object.assign(new Error("decode"), { code: "decode" });
      }
      const n = Number(file.name.replace(/\D/g, ""));
      return { blob: jpeg(n), thumb: jpeg(n + 1000), width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, originalWidth: 40, originalHeight: 30 };
    } finally {
      state.running -= 1;
    }
  };
  return { state, run };
}
const hashOf = async (file) => `s-v443-${file.name}`;
const newStore = () => createPhotoStudioStore(createMemoryStudioBackend(), { probeStorage: null });

async function runOverlapTests() {
  console.log("--- v443 まとめて追加：次の1枚の描き直しを重ねる ---");
  const files = Array.from({ length: 12 }, (_, i) => photoFile(i + 1));
  {
    const store = newStore();
    const fake = fakeProcess();
    const result = await importFilesToAlbum(files, store, {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null });
    assertEqual([result.saved.length, result.failed.length, fake.state.maxRunning, fake.state.calls.length], [12, 0, 2, 12], "12枚：全部保存・同時に描き直すのは多くても2枚・1枚につき1回だけ描き直す");
    const works = await store.listWorks();
    const order = result.saved.map((id) => works.find((work) => work.workId === id)?.photoIds?.length === 1);
    assertEqual(order.every(Boolean), true, "保存した作品はどれも写真1枚の作品として入っている");
    const photos = await store.listPhotos();
    const byId = new Map(photos.map((photo) => [photo.photoId, photo.hash]));
    const savedHashes = result.saved.map((id) => byId.get(works.find((work) => work.workId === id).photoIds[0]));
    assertEqual(savedHashes, files.map((file) => `s-v443-${file.name}`), "保存の順番は選んだ順のまま（重ねても入れ替わらない）");
    // 同じ12枚をもう一度：描き直さない
    const again = fakeProcess();
    const second = await importFilesToAlbum(files, store, {}, { processPhoto: again.run, hash: hashOf, readDate: async () => null, storage: null });
    assertEqual([second.saved.length, second.skipped.length, again.state.calls.length], [0, 12, 0], "もう一度選んだ同じ12枚：足さない・描き直しもしない（先回りでも描き直さない）");
  }
  {
    const store = newStore();
    const fake = fakeProcess();
    await importFilesToAlbum(files.slice(0, 6), store, {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null, overlap: false });
    assertEqual(fake.state.maxRunning, 1, "overlap: false のときは1枚ずつ（前の動き）");
    const high = fakeProcess();
    await importFilesToAlbum(files.slice(6), newStore(), {}, { processPhoto: high.run, hash: hashOf, readDate: async () => null, storage: null, quality: "high" });
    assertEqual(high.state.maxRunning, 1, "画質優先（長い辺 4096px）は重ねない（大きな画像を2枚持たない）");
  }
  {
    // 大きいファイルの前後は重ねない
    const big = [photoFile(1), photoFile(2, PREFETCH_MAX_BYTES + 16), photoFile(3), photoFile(4)];
    const fake = fakeProcess({ delay: 8 });
    const seen = [];
    const run = async (file) => {
      seen.push({ name: file.name, running: fake.state.running });
      return fake.run(file);
    };
    const result = await importFilesToAlbum(big, newStore(), {}, { processPhoto: run, hash: hashOf, readDate: async () => null, storage: null });
    const bigStart = seen.find((item) => item.name === "p2.jpg");
    assertEqual([result.saved.length, bigStart.running], [4, 0], "大きい写真（8MB 超）は、ほかの写真と重ねずに1枚だけで描き直す");
  }
  {
    // 重ねた描き直しが1回だけ失敗（メモリー不足のふり）→ 1枚でやり直して入る・その後は重ねない
    const fake = fakeProcess({ fail: { "p3.jpg": 1 } });
    const result = await importFilesToAlbum(files.slice(0, 8), newStore(), {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null });
    const afterRetry = fake.state.calls.slice(fake.state.calls.lastIndexOf("p3.jpg") + 1);
    assertEqual([result.saved.length, result.failed.length], [8, 0], "重ねたときだけの失敗は、1枚でやり直して保存できる（できなかったに数えない）");
    assertEqual(afterRetry.length >= 1 && fake.state.calls.filter((n) => n === "p3.jpg").length === 2, true, "やり直しは1回だけ");
  }
  {
    // 壊れたファイル（何度やっても読めない）：できなかったに数え、ほかは保存を続ける
    const fake = fakeProcess({ fail: { "p2.jpg": 9 } });
    const result = await importFilesToAlbum(files.slice(0, 6), newStore(), {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null });
    assertEqual([result.saved.length, result.failed.length, result.failed[0]?.name], [5, 1, "p2.jpg"], "壊れた写真は1件だけ「できなかった」・ほかの5件は保存");
  }
  {
    // 途中で止める：止めたあとの写真は保存しない（先に描き直していても）
    const store = newStore();
    const fake = fakeProcess();
    let calls = 0;
    const result = await importFilesToAlbum(files, store, {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null, shouldStop: () => (calls += 1) > 4 });
    await wait(30);
    assertEqual([result.stopped, result.saved.length, (await store.listWorks()).length, result.notTried.length], [true, 4, 4, 8], "4件目のあとで止める：保存は4件だけ（先回りで描き直した分は保存しない）・残り8件は「まだ試していない」");
  }
  {
    // 容量が足りなくなった：そこで止め、保存できた分は残す
    const backend = createMemoryStudioBackend();
    let writes = 0;
    const store = createPhotoStudioStore({ ...backend, write: async (ops) => { writes += 1; if (writes > 3) throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); return backend.write(ops); } }, { probeStorage: null });
    const fake = fakeProcess();
    const result = await importFilesToAlbum(files.slice(0, 8), store, {}, { processPhoto: fake.run, hash: hashOf, readDate: async () => null, storage: null });
    assertEqual([result.quotaStopped, result.saved.length, (await store.listWorks()).length, result.notTried.length], [true, 3, 3, 4], "容量不足：3件を保存して止める・4件目は失敗・残り4件はまだ試していない");
  }
}

// 容量に上限のある localStorage の代わり（文字数で数える。上限を超える書き込みは QuotaExceededError）
function cappedStorage(initial, cap) {
  const map = new Map(Object.entries(initial));
  const used = () => [...map].reduce((sum, [k, v]) => sum + k.length + v.length, 0);
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem(key, value) {
      const old = map.has(key) ? key.length + map.get(key).length : 0;
      if (used() - old + key.length + String(value).length > cap) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      map.set(key, String(value));
    },
    removeItem: (key) => map.delete(key),
  };
}

function runRestoreQuotaTests() {
  console.log("--- v443 引き継ぎ・復旧の書き戻し：空きが足りないときは書く前に戻す ---");
  const probe = cappedStorage({}, 1e9);
  writeRestoredEntries({ favoriteSongs: "[]" }, probe);
  const favKey = [...probe.map.keys()][0];
  const prefix = favKey.slice(0, -"favoriteSongs".length);
  const initial = { [`${prefix}favoriteSongs`]: JSON.stringify(["a", "b"]), [`${prefix}pickedSongs`]: JSON.stringify(["c"]), "equalLoveSeichi.v1": "{\"visits\":[1,2,3]}" };
  {
    const storage = cappedStorage(initial, 400);
    let error = null;
    try {
      writeRestoredEntries({ favoriteSongs: JSON.stringify(["x"]), achievements: JSON.stringify({ ids: ["t1"] }), pickedSongs: JSON.stringify(["y".repeat(600)]) }, storage);
    } catch (e) {
      error = e;
    }
    assertEqual(isStorageQuotaError(error), true, "途中で空きが足りなくなると、空き不足の失敗として知らせる");
    assertEqual(Object.fromEntries(storage.map), initial, "書き換えた途中のキー（お気に入り・称号）も、書く前の値に戻す（無かったキーは消す）・ほかのデータはそのまま");
  }
  {
    const storage = cappedStorage(initial, 1e6);
    writeRestoredEntries({ favoriteSongs: JSON.stringify(["x"]), achievements: "{}", skipped: 3 }, storage);
    assertEqual([storage.getItem(`${prefix}favoriteSongs`), storage.getItem(`${prefix}achievements`), storage.getItem(`${prefix}skipped`), storage.getItem(`${prefix}pickedSongs`)], ['["x"]', "{}", null, '["c"]'], "空きがあれば今までどおり：入っているキーだけを書き、入っていないキーには触れない・文字列でない値は飛ばす");
  }
  assertEqual([isStorageQuotaError({ name: "QuotaExceededError" }), isStorageQuotaError({ name: "NS_ERROR_DOM_QUOTA_REACHED" }), isStorageQuotaError({ code: 22 }), isStorageQuotaError(new Error("x")), isStorageQuotaError(null)], [true, true, true, false, false], "空き不足の見分け（ブラウザごとの名前）");
}

// 写真・動画のホーム（renderPhotoHome）に、途中で終わったまとめて追加の知らせが出るか。localStorage は試験の前の値に戻す
async function runHubUnfinishedTests() {
  console.log("--- v443 写真・動画のホーム：途中で閉じたまとめて追加の知らせ ---");
  const saved = localStorage.getItem(IMPORT_SESSION_KEY);
  const fakeApi = () => ({
    videoEnabled: true, storyEnabled: false, nav: {}, isCurrent: () => true, push: () => {}, aboutStudio: () => null,
    loadAllWorks: async () => [], listAlbums: async () => [], hasSeichiPhotos: async () => false,
    pickInput: (label, { id }) => { const input = document.createElement("label"); input.id = id; input.textContent = label; return input; },
  });
  const render = async () => {
    const box = document.createElement("div");
    renderPhotoHome(box, fakeApi());
    for (let i = 0; i < 20 && !box.querySelector("#ps-hub-unfinished"); i += 1) await wait(10);
    return box;
  };
  try {
    localStorage.setItem(IMPORT_SESSION_KEY, JSON.stringify({ startedAt: Date.now(), total: 20, done: 6, saved: 5 }));
    const box = await render();
    const notice = box.querySelector("#ps-hub-keep #ps-hub-unfinished");
    assertEqual(Boolean(notice) && /20件のうち 5件を保存/.test(notice.textContent) && /まだ入っていない分だけ/.test(notice.textContent), true, "途中で終わっていたら、思い出アルバムの箱の中に「20件のうち5件を保存・同じものを選ぶと残りだけ」を出す");
    notice.querySelector("#ps-hub-unfinished-close").click();
    assertEqual([box.querySelector("#ps-hub-unfinished"), readUnfinishedImport()], [null, null], "［閉じる］で知らせを消し、記録も消す");
    localStorage.removeItem(IMPORT_SESSION_KEY);
    const plain = await render();
    await wait(30);
    assertEqual(plain.querySelector("#ps-hub-unfinished"), null, "途中で終わったものが無いときは何も出さない");
  } finally {
    if (saved === null) localStorage.removeItem(IMPORT_SESSION_KEY);
    else localStorage.setItem(IMPORT_SESSION_KEY, saved);
  }
}

// Service Worker：Firebase の部品（gstatic の firebasejs）を自分の箱に入れる（電波が無くてもアプリの JS が動く）
async function runSwFirebaseSdkTests() {
  console.log("--- v443 Service Worker：Firebase の部品を箱に入れる（オフライン） ---");
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const client = await (await fetch("./js/firebaseClient.js", { cache: "no-store" })).text();
  const listed = [...sw.matchAll(/"(https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+)"/g)].map((m) => m[1]);
  const imported = [...new Set([...client.matchAll(/from "(https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+)"/g)].map((m) => m[1]))];
  assertEqual(imported.length > 0 && imported.every((url) => listed.includes(url)), true, "アプリが読む Firebase の部品（firebaseClient.js の import）は、全部 SW の FIREBASE_SDK_FILES にある（版も同じ）");
  const pattern = new RegExp(/FIREBASE_SDK_URL_PATTERN = \/(.+)\/;/.exec(sw)[1]);
  assertEqual([pattern.test("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js"), pattern.test("https://www.gstatic.com/firebasejs/10.7.1/x/../evil.js"), pattern.test("https://fonts.gstatic.com/firebasejs/10.7.1/a.js"), pattern.test("https://example-default-rtdb.firebaseio.com/.json")], [true, false, false, false], "箱に入れるのは www.gstatic.com/firebasejs/<版>/<名前>.js だけ（Firebase のサーバー・ほかの場所は入れない）");
  assertEqual(/key !== FIREBASE_SDK_CACHE_NAME/.test(sw.slice(sw.indexOf("function isOldAppCacheName"), sw.indexOf("function deleteOldAppCaches"))), true, "版の更新で Firebase の部品の箱は消さない");
  assertEqual(/\.then\(\(\) => precacheFirebaseSdk\(\)\)/.test(sw) && /async function precacheFirebaseSdk\(\) \{\s*try \{/.test(sw), true, "入れ替えのときに部品も入れておく（失敗しても入れ替えは止めない）");
}

export async function runPhotoTechV443Tests() {
  console.log("=== v443 photo-tech ===");
  await runOverlapTests();
  runRestoreQuotaTests();
  await runHubUnfinishedTests();
  await runSwFirebaseSdkTests();
}
