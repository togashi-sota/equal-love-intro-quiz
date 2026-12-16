// 【2026-12-17 v455 photo4】写真・動画が多いときの性能の直し（画面は変えない）のテスト。
// 測った記録：C:\EqualLove-ai-lab\v455\photo4\NOTES.md（1,000〜10,000件・Chromium と WebKit）。
// ・作品・写真・動画の一覧の控え（アプリを開いている間だけ）：同じ一覧を何度も読まない。書いたら・ほかの画面（タブ）が書いたら読み直す。
//   返す作品は写し（呼んだ側が書き換えても控えは変わらない）。localStorage が使えないときは控えない（今までどおり毎回読む）。
// ・バックアップ（ZIP）を作るときに、小さな写真を先に読み始めておく：できる ZIP は1バイトも変わらない。
// 写真・動画はテストの中で作る小さな Blob だけ。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, STUDIO_WRITE_STAMP_KEY } from "../js/photoStudioStore.js";
import { buildStoredZip, readStoredZip, planZipBackup, buildZipPart, ZIP_READ_AHEAD } from "../js/photoStudioZipBackup.js";
import { SEARCH_WAIT_FROM, SEARCH_WAIT_MS } from "../js/photoStudioAlbum.js";

const jpeg = (n) => new Blob([new Uint8Array([0xff, 0xd8, n & 255, (n >> 8) & 255, 0xff, 0xd9])], { type: "image/jpeg" });
const photoImages = (n) => ({ blob: jpeg(n), thumb: jpeg(n + 1), width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-perf455-${String(n).padStart(6, "0")}` });

// 本物の IndexedDB の保存先のふり（dbName がある＝控えを使う保存先）。getAll の回数を数える
function idbLikeBackend() {
  const inner = createMemoryStudioBackend();
  const counts = { works: 0, photos: 0, videos: 0, stories: 0, albums: 0 };
  let hold = null;
  return {
    ...inner,
    persistent: true,
    dbName: "test-perf455",
    counts,
    holdNextGetAll() {
      let release;
      hold = new Promise((resolve) => (release = resolve));
      return () => release();
    },
    async getAll(store) {
      counts[store] = (counts[store] ?? 0) + 1;
      const result = await inner.getAll(store);
      if (hold) {
        const waiting = hold;
        hold = null;
        await waiting;
      }
      return result;
    },
    write(ops) {
      return inner.write.call(this, ops);
    },
  };
}
// localStorage のふり（throwing：読むと失敗する＝プライベートブラウズなど）
function fakeStorage({ throwing = false } = {}) {
  const map = new Map();
  return {
    map,
    getItem(key) {
      if (throwing) throw new Error("denied");
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (throwing) throw new Error("denied");
      map.set(key, String(value));
    },
  };
}

async function runListCacheTests() {
  console.log("--- v455 一覧の控え（開いている間だけ） ---");
  const backend = idbLikeBackend();
  const stamps = fakeStorage();
  const store = createPhotoStudioStore(backend, { probeStorage: null, stampStorage: stamps });
  for (let i = 0; i < 5; i += 1) await store.addPlainPhoto({ takenAt: "2026-12-01", albumId: "live" }, photoImages(100 + i * 2));
  const before = backend.counts.works;
  await store.listPhotos();
  const photosBefore = backend.counts.photos;
  const a = await store.listWorks();
  const b = await store.listWorks();
  assertEqual([a.length, b.length, backend.counts.works - before], [5, 5, 1], "2回続けて一覧を読んでも、保存先から読むのは1回");
  assertEqual(a.map((w) => w.workId), b.map((w) => w.workId), "同じ並び（新しい順）");
  a[0].title = "書き換え";
  a.push({ workId: "w-fake" });
  const c = await store.listWorks();
  assertEqual([c.length, c[0].title], [5, ""], "返した一覧・作品を呼んだ側が書き換えても、控えは変わらない（写しを返す）");
  assertEqual(c[0].thumb instanceof Blob, true, "縮小画像（Blob）はそのまま返す");

  // 書いたら読み直す（このアプリの中の書き込み）
  await store.addPlainPhoto({ takenAt: "2026-12-02", albumId: "live" }, photoImages(200));
  const d = await store.listWorks();
  assertEqual([d.length, backend.counts.works - before], [6, 1], "このアプリが追加した分は控えに足す（6件・全部を読み直さない）");
  assertEqual(d.some((w) => w.takenAt === "2026-12-02"), true, "足した作品が一覧にある");
  await store.updateWork(d[0].workId, { title: "題" });
  assertEqual((await store.listWorks()).find((w) => w.workId === d[0].workId).title, "題", "直したあとは新しい題");
  await store.removeWorks([d[1].workId]);
  assertEqual((await store.listWorks()).length, 5, "消したあとは5件");
  assertEqual(stamps.map.has(STUDIO_WRITE_STAMP_KEY), true, "書いた印を localStorage に残す（ほかの画面に知らせる）");
  assertEqual(backend.counts.works - before, 1, "追加・題の直し・削除のあとも、作品の一覧は全部を読み直さない（自分の書き込みを控えに当てる）");
  // 当てた結果が、保存先を読み直した結果と同じ
  const fresh = (await backend.getAll("works")).map((w) => `${w.workId}:${w.title}`).sort();
  const cached = (await store.listWorks()).map((w) => `${w.workId}:${w.title}`).sort();
  assertEqual(cached, fresh, "控えに当てた一覧が、保存先を読み直した一覧と同じ（題・件数）");
  const freshPhotos = (await backend.getAll("photos")).map((p) => p.photoId).sort();
  assertEqual([(await store.listPhotos()).map((p) => p.photoId).sort(), backend.counts.photos - photosBefore], [freshPhotos, 1], "写真の一覧も控えに当てて同じ（足した写真がある・削除で使われなくなった写真は消えている・読み直さない）");

  // ほかの画面（タブ）が書いた：印が変わったら読み直す
  const n0 = backend.counts.works;
  await store.listWorks();
  await backend.write([{ store: "works", delete: (await store.listWorks())[0].workId }]); // 控えを通らない書き込み（ほかのタブのまね）
  stamps.setItem(STUDIO_WRITE_STAMP_KEY, "other-tab");
  const e = await store.listWorks();
  assertEqual([e.length, backend.counts.works - n0], [4, 1], "ほかの画面が書いた印があれば読み直す（印が同じ間は控えのまま＝読むのは印が変わった後の1回だけ）");

  // 読んでいる途中に書いた：その読み込みの結果は控えにしない
  const release = backend.holdNextGetAll();
  stamps.setItem(STUDIO_WRITE_STAMP_KEY, "force-reload");
  const reading = store.listWorks();
  await new Promise((r) => setTimeout(r, 0));
  await store.addPlainPhoto({ takenAt: "2026-12-03", albumId: "live" }, photoImages(300));
  release();
  await reading;
  assertEqual((await store.listWorks()).length, 5, "読んでいる途中に追加しても、次の一覧には追加した作品がある（古い結果を控えない）");

  // 書き込みが失敗しても、控えは捨てる（中途半端な状態を見せない）
  backend.failWrites = 1;
  let failed = false;
  try {
    await store.addPlainPhoto({ takenAt: "2026-12-04", albumId: "live" }, photoImages(400));
  } catch {
    failed = true;
  }
  const n1 = backend.counts.works;
  const f = await store.listWorks();
  assertEqual([failed, f.length, backend.counts.works - n1], [true, 5, 1], "書き込みに失敗したあとも読み直す（件数は変わらない）");

  // 同時に読む（ホームを開いた直後に何か所からか呼ばれる）：1回の読み込みを分け合う
  stamps.setItem(STUDIO_WRITE_STAMP_KEY, "same-time");
  const s0 = backend.counts.works;
  const [x1, x2, x3] = await Promise.all([store.listWorks(), store.listWorks(), store.listWorks()]);
  assertEqual([x1.length, x2.length, x3.length, backend.counts.works - s0, x1[0] === x2[0]], [5, 5, 5, 1, false], "同時に3か所から読んでも、保存先から読むのは1回（返すのはそれぞれ別の写し）");

  // 写真・動画の一覧も同じ控え
  const p0 = backend.counts.photos;
  await store.listPhotos();
  await store.listPhotos();
  assertEqual(backend.counts.photos - p0, 1, "写真の一覧も1回だけ読む");
  const v0 = backend.counts.videos;
  await store.listVideos();
  await store.listVideos();
  assertEqual(backend.counts.videos - v0, 1, "動画の一覧も1回だけ読む");

  // アルバムごとの数（アルバムの一覧で、アルバムの数だけ呼ばれる）
  const w0 = backend.counts.works;
  const albums = await store.listAlbums();
  for (const album of albums) await store.countWorksInAlbum(album.albumId);
  assertEqual(backend.counts.works - w0, 0, `アルバム ${albums.length}個の数を出しても、作品の一覧は読み直さない（控えのまま）`);
  assertEqual(await store.countWorksInAlbum("live"), 5, "アルバムの数は正しい");

  // localStorage が使えない：控えない（今までどおり毎回読む）
  const plain = idbLikeBackend();
  const noStamp = createPhotoStudioStore(plain, { probeStorage: null, stampStorage: fakeStorage({ throwing: true }) });
  await noStamp.addPlainPhoto({ takenAt: "2026-12-01" }, photoImages(500));
  const q0 = plain.counts.works;
  await noStamp.listWorks();
  await noStamp.listWorks();
  assertEqual([plain.counts.works - q0, (await noStamp.listWorks()).length], [2, 1], "localStorage が使えない環境では控えない（毎回読む）");

  // メモリーの保存先（テスト・IndexedDB が無い端末）は控えない＝今までと同じ
  const memory = createMemoryStudioBackend();
  let memoryReads = 0;
  const original = memory.getAll.bind(memory);
  memory.getAll = async (s) => {
    if (s === "works") memoryReads += 1;
    return original(s);
  };
  const memStore = createPhotoStudioStore(memory, { probeStorage: null, stampStorage: fakeStorage() });
  await memStore.listWorks();
  await memStore.listWorks();
  assertEqual(memoryReads, 2, "メモリーの保存先は控えない");
}

async function runZipReadAheadTests() {
  console.log("--- v455 バックアップ（ZIP）：小さな写真を先に読み始めても、中身は同じ ---");
  const big = new Uint8Array(3 * 1024 * 1024 + 17);
  for (let i = 0; i < big.length; i += 4099) big[i] = i & 255;
  const entries = [
    { name: "manifest.json", blob: new Blob(['{"a":1}'], { type: "application/json" }) },
    ...Array.from({ length: 23 }, (_, i) => ({ name: `photos/p${i}.jpg`, blob: jpeg(i * 7) })),
    { name: "photos/empty.jpg", blob: new Blob([]) },
    { name: "videos/big.mp4", blob: new Blob([big], { type: "video/mp4" }) },
    { name: "photos/after.jpg", blob: jpeg(999) },
  ];
  const now = new Date(2026, 11, 17, 4, 0, 0);
  const progress = [];
  const one = await buildStoredZip(entries, { now, readAhead: 1 });
  const many = await buildStoredZip(entries, { now, readAhead: ZIP_READ_AHEAD, onProgress: (p) => progress.push(p.done) });
  const same = async (x, y) => {
    const [a, b] = [new Uint8Array(await x.arrayBuffer()), new Uint8Array(await y.arrayBuffer())];
    return a.length === b.length && a.every((v, i) => v === b[i]);
  };
  assertEqual(await same(one, many), true, `先読み ${ZIP_READ_AHEAD}件でも、1件ずつ読んだときと同じ ZIP（1バイトも違わない）`);
  assertEqual([ZIP_READ_AHEAD >= 2, ZIP_READ_AHEAD <= 8], [true, true], "先読みの数は 2〜8（多くても 8件 × 2MB しか同時に持たない）");
  const total = entries.reduce((s, e) => s + e.blob.size, 0);
  assertEqual([progress.every((v, i) => i === 0 || v >= progress[i - 1]), progress.at(-1)], [true, total], "進み具合は減らず、最後は全部の大きさ");
  const map = await readStoredZip(new File([many], "t.zip"));
  assertEqual([map?.size, map ? (await map.get("videos/big.mp4").arrayBuffer()).byteLength : 0], [entries.length, big.length], "読み直すと全部のファイルがあり、大きな動画も同じ大きさ");

  // 読めない Blob が混ざる：今までどおり失敗として返す（途中までの ZIP を成功にしない）
  const broken = { size: 10, type: "image/jpeg", slice: () => broken, arrayBuffer: () => Promise.reject(new Error("unreadable")) };
  let error = null;
  try {
    await buildStoredZip([entries[1], { name: "photos/broken.jpg", blob: broken }, entries[2]], { now });
  } catch (e) {
    error = e?.message;
  }
  assertEqual(error, "unreadable", "読めない写真があれば失敗を返す（先読みでも同じ）");

  // アプリのバックアップの流れ（計画 → 1つ目の ZIP）でも同じ
  const store = createPhotoStudioStore(createMemoryStudioBackend(), { probeStorage: null });
  for (let i = 0; i < 12; i += 1) await store.addPlainPhoto({ takenAt: "2026-12-01", albumId: "live" }, photoImages(600 + i * 2));
  const plan = await planZipBackup(store);
  const z1 = await buildZipPart(plan, 0, { now, readAhead: 1 });
  const z6 = await buildZipPart(plan, 0, { now });
  assertEqual(await same(z1, z6), true, "作品 12件のバックアップも、先読みの有無で同じ ZIP");
}

// アルバムで探す：作品が多いときは打ち終わるまで待つ・変換中は描かない（少ないときの「すぐ描く」は photoStudio.test.js が確かめている）
async function runSearchWaitTests() {
  console.log("--- v455 アルバムで探す（作品が多いとき） ---");
  if (typeof document === "undefined") return;
  const { initPhotoStudioScreen, openPhotoStudioScreen } = await import("../js/photoStudioScreen.js");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (check, timeout = 8000) => {
    const t0 = Date.now();
    while (!check()) {
      if (Date.now() - t0 > timeout) return false;
      await sleep(20);
    }
    return true;
  };
  const backend = createMemoryStudioBackend();
  const n = SEARCH_WAIT_FROM + 10;
  const ops = [];
  for (let i = 0; i < n; i += 1) {
    const day = `2025-${String((i % 12) + 1).padStart(2, "0")}-10`;
    ops.push({ store: "photos", put: { photoId: `p-sw-${i}`, hash: `h-sw-${i}`, blob: jpeg(i), thumb: jpeg(i), width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, size: 6, createdAt: 1000 + i } });
    ops.push({ store: "works", put: { workId: `w-sw-${i}`, kind: "plain", plain: true, photoIds: [`p-sw-${i}`], date: day, takenAt: `${day}T10:00`, eventName: i === 7 ? "さがす試験の公演" : "", albumId: "other", createdAt: 1000 + i, updatedAt: 1000 + i, thumb: jpeg(i), thumbWidth: 40, thumbHeight: 30 } });
  }
  await backend.write(ops);
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button"), homeLink: document.createElement("button") };
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  initPhotoStudioScreen({ elements, store: createPhotoStudioStore(backend, { probeStorage: null }), navigate: () => {}, onScreenChange: () => {} });
  openPhotoStudioScreen("album", {}, { from: "photoStudio" });
  const opened = await waitFor(() => elements.content.querySelector("#ps-album-grid .ps-work-tile"));
  const tiles = () => elements.content.querySelectorAll("#ps-album-grid .ps-work-tile").length;
  const search = elements.content.querySelector("#ps-album-search");
  const first = tiles();
  search.value = "さがす試験";
  search.dispatchEvent(new Event("input"));
  const right = tiles();
  await sleep(SEARCH_WAIT_MS + 150);
  assertEqual([opened, first > 1, right, tiles()], [true, true, first, 1], `${n}件：打った直後はまだ描き直さず、${SEARCH_WAIT_MS}ms 後に1件になる`);
  // 変換中（isComposing）は描かない → 決まったら描く
  search.value = "";
  search.dispatchEvent(new Event("input"));
  await sleep(SEARCH_WAIT_MS + 150);
  const all = tiles();
  search.value = "さがす";
  search.dispatchEvent(new InputEvent("input", { isComposing: true }));
  await sleep(SEARCH_WAIT_MS + 150);
  const composing = tiles();
  search.dispatchEvent(new CompositionEvent("compositionend", { data: "さがす" }));
  assertEqual([all, composing, tiles()], [first, first, 1], "変換中は描き直さず、変換が決まったときにすぐ描く");
  // 続けて打つ：最後の1回だけ描く
  let draws = 0;
  const grid = elements.content.querySelector("#ps-album-grid");
  const observer = new MutationObserver(() => (draws += 1));
  observer.observe(grid, { childList: true });
  search.value = "";
  for (const text of ["2", "20", "202", "2025", "2025年", "2025年3", "2025年3月"]) {
    search.value = text;
    search.dispatchEvent(new Event("input"));
    await sleep(30);
  }
  await sleep(SEARCH_WAIT_MS + 150);
  observer.disconnect();
  const shownIds = [...elements.content.querySelectorAll("#ps-album-grid .ps-work-tile")].map((tile) => Number(tile.dataset.workId.slice(5)));
  assertEqual([draws <= 2, shownIds.length > 0, shownIds.every((i) => i % 12 === 2)], [true, true, true], "続けて打っても描き直しは最後の1回だけ（7文字で1〜2回）・3月の分に絞られる");
  elements.screen.remove();
}

export async function runPhotoPerfV455Tests() {
  console.log("=== v455 写真・動画が多いときの性能 ===");
  await runListCacheTests();
  await runZipReadAheadTests();
  await runSearchWaitTests();
}
