// 【2026-12-18 v457 photo7】写真・動画が多いとき、写真のホームを最初に開く速さのテスト。
// 測った記録：C:\EqualLove-ai-lab\v457\photo7\NOTES.md（1,000〜10,000件・Chromium と WebKit）。
// ・保存先の getNewest：キーの大きい（＝新しく追加した）方から limit 件だけと、全部の数（全部の値は読まない）
// ・listRecentWorks：先に描く分。少ないとき・全部の一覧の控えが新しいとき・getNewest が無い保存先では null（今までどおり1回だけ描く）
// ・ホーム：先に新しい分で一覧を描き、全部を読んだら描き直す。全部の読み込みは先に描く分を読み終えてから頼む。縮小画像の URL は使い回す
// 写真はテストの中で作る小さな Blob だけ。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, openIndexedDbStudioBackend, STUDIO_WRITE_STAMP_KEY } from "../js/photoStudioStore.js";
import { renderPhotoHome, HOME_PREVIEW_LIMIT, HOME_PREVIEW_FROM, HOME_GRID_MAX, HOME_GROUP_KEY } from "../js/photoStudioHome.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jpeg = (n) => new Blob([new Uint8Array([0xff, 0xd8, n & 255, (n >> 8) & 255, 0xff, 0xd9])], { type: "image/jpeg" });
const photoImages = (n) => ({ blob: jpeg(n), thumb: jpeg(n + 1), width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-first457-${String(n).padStart(6, "0")}` });

// localStorage のふり
function fakeStorage() {
  const map = new Map();
  return { map, getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)) };
}
// 本物の IndexedDB の保存先のふり（dbName がある＝一覧の控えを使う）。getAll と getNewest の回数を数える
function idbLikeBackend() {
  const inner = createMemoryStudioBackend();
  const counts = { getAll: 0, getNewest: 0 };
  return {
    ...inner,
    persistent: true,
    dbName: "test-first457",
    counts,
    async getAll(store) {
      counts.getAll += 1;
      return inner.getAll(store);
    },
    async getNewest(store, limit, minTotal) {
      counts.getNewest += 1;
      return inner.getNewest(store, limit, minTotal);
    },
    write(ops) {
      return inner.write.call(this, ops);
    },
  };
}

// 時刻を1秒ずつ進める（作品の id は「w-時刻-乱数」なので、追加した順＝キーの順）
function clock(start = Date.parse("2026-12-01T10:00:00+09:00")) {
  let t = start;
  return () => (t += 1000);
}

async function runStoreTests() {
  console.log("--- v457 先に描く分（新しく追加した作品だけ）を読む ---");
  const backend = idbLikeBackend();
  const stamps = fakeStorage();
  const store = createPhotoStudioStore(backend, { now: clock(), probeStorage: null, stampStorage: stamps });
  const added = [];
  for (let i = 0; i < 8; i += 1) added.push((await store.addPlainPhoto({ takenAt: `2026-11-0${(i % 3) + 1}`, albumId: "live" }, photoImages(10 + i * 2))).work.workId);
  // 新しく追加した3件（キーの大きい方）。並びは listWorks と同じ（直した時刻の新しい順）
  const recent = await store.listRecentWorks(3);
  assertEqual([recent?.total, recent?.works.length], [8, 3], "新しい3件と、全部の数（8件）");
  assertEqual(recent.works.map((w) => w.workId), added.slice(-3).reverse(), "新しく追加した順（新しいものが先）");
  assertEqual(recent.works[0].thumb instanceof Blob, true, "縮小画像（Blob）も入っている（一覧にそのまま描ける）");
  recent.works[0].title = "書き換え";
  assertEqual((await store.getWork(added.at(-1))).title, "", "返した作品を呼んだ側が書き換えても、保存先は変わらない（写し）");
  assertEqual(await store.listRecentWorks(8), null, "全部が limit 件以下：null（全部読んでも速い・2回描かない）");
  assertEqual(await store.listRecentWorks(3, { minTotal: 9 }), null, "全部が minTotal 件より少ない：null（少ないときは今までどおり）");
  assertEqual((await backend.getNewest("works", 3, 9)).records, null, "minTotal より少ないときは値を読まない（records は null）");
  assertEqual(await store.listRecentWorks(0), null, "limit が 0：null");

  // 全部の一覧の控えが新しいとき：null（listWorks がすぐ返るので先に描く必要が無い）
  await store.listWorks();
  const before = backend.counts.getNewest;
  assertEqual([await store.listRecentWorks(3), backend.counts.getNewest - before], [null, 0], "全部の一覧の控えが新しいときは null（保存先も読まない）");
  // ほかの画面（タブ）が書いた＝控えが古い：先に描く分を読む
  stamps.setItem(STUDIO_WRITE_STAMP_KEY, "other-tab");
  assertEqual((await store.listRecentWorks(3))?.works.length, 3, "ほかの画面が書いたあと（控えが古い）は、先に描く分を読む");
  // 自分が追加した直後：控えに当ててあるので null
  await store.listWorks();
  await store.addPlainPhoto({ takenAt: "2026-11-05", albumId: "live" }, photoImages(90));
  assertEqual(await store.listRecentWorks(3), null, "自分が追加した直後（控えに当ててある）も null");

  // getNewest の無い保存先（前の形）：null
  const plain = createMemoryStudioBackend();
  delete plain.getNewest;
  const old = createPhotoStudioStore(plain, { now: clock(), probeStorage: null });
  for (let i = 0; i < 4; i += 1) await old.addPlainPhoto({ takenAt: "2026-11-01", albumId: "live" }, photoImages(200 + i * 2));
  assertEqual(await old.listRecentWorks(2), null, "getNewest が無い保存先では null（今までどおり全部を読む）");
}

// 本物の IndexedDB（試験用の別の DB）で getNewest を確かめる。終わったら DB を消す
async function runIndexedDbTests() {
  console.log("--- v457 IndexedDB の getNewest ---");
  if (!globalThis.indexedDB) {
    console.log("（IndexedDB が無い環境：飛ばす）");
    return;
  }
  const dbName = `equalLovePhotoStudioTest457-${Date.now()}`;
  const backend = await openIndexedDbStudioBackend({ dbName });
  try {
    assertEqual(await backend.getNewest("works", 5), { total: 0, records: [] }, "空のときは 0件");
    const ops = [];
    for (let i = 0; i < 30; i += 1) ops.push({ store: "works", put: { workId: `w-${(1700000000000 + i * 1000).toString(36)}-${String(i).padStart(6, "0")}`, createdAt: i, updatedAt: i, thumb: jpeg(i) } });
    await backend.write(ops);
    const result = await backend.getNewest("works", 5);
    assertEqual([result.total, result.records.map((r) => r.createdAt)], [30, [25, 26, 27, 28, 29]], "キーの大きい5件（追加した時刻の新しい5件）と全部の数");
    assertEqual(result.records[0].thumb instanceof Blob, true, "Blob もそのまま読める");
    assertEqual((await backend.getNewest("works", 50)).records.length, 30, "limit が全部より多いときは全部");
    assertEqual((await backend.getNewest("works", 5, 31)).records, null, "minTotal より少ないときは値を読まない");
  } finally {
    backend.close();
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(dbName);
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });
  }
}

// ホーム：先に描く分 → 全部を読んで描き直す
function work(i, extra = {}) {
  const day = `2026-11-${String(1 + (i % 20)).padStart(2, "0")}`;
  return { workId: `w-test457-${String(i).padStart(5, "0")}`, kind: i % 10 === 9 ? "video" : "plain", takenAt: `${day}T19:00`, date: day, createdAt: 1000 + i, updatedAt: 1000 + i, thumb: jpeg(i), ...extra };
}
function fakeApi({ preview, all }) {
  return {
    videoEnabled: true, storyEnabled: false, nav: {}, isCurrent: () => true, push: () => {}, aboutStudio: () => null,
    loadAllWorks: all, loadPreviewWorks: preview, listAlbums: async () => [], hasSeichiPhotos: async () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    openViewer: () => {}, openPlayer: () => {}, startFromFiles: () => {}, updateWorks: async (ids) => ids.length, loadCalendar: async () => null,
    pickInput: (label, { id }) => { const box = document.createElement("label"); const inner = document.createElement("input"); inner.id = id; box.append(inner, label); return box; },
  };
}
async function until(fn, ms = 3000) {
  for (let t = 0; t < ms && !fn(); t += 20) await sleep(20);
  return fn();
}

async function runHomeTests() {
  console.log("--- v457 ホーム：先に新しい分を描き、全部を読んだら描き直す ---");
  assertEqual([HOME_PREVIEW_LIMIT >= HOME_GRID_MAX, HOME_PREVIEW_FROM > HOME_PREVIEW_LIMIT], [true, true], "先に描く分は一覧（60件）より多く、少ないときは使わない");
  const full = Array.from({ length: 700 }, (_, i) => work(i)).reverse();
  const recent = full.slice(0, 120);
  let releaseFull;
  const fullGate = new Promise((resolve) => (releaseFull = resolve));
  const box = document.createElement("div");
  document.body.append(box);
  try {
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700 }), all: () => fullGate.then(() => full) }));
    await until(() => box.querySelector("#ps-hub-strip .ps-hub-thumb"));
    const keep = box.querySelector("#ps-hub-keep");
    assertEqual([keep?.dataset.preview, box.querySelector("#ps-hub-strip")?.getAttribute("aria-busy")], ["1", "true"], "先に描いた分：印（data-preview）と aria-busy");
    assertEqual(box.querySelector("#ps-home-album-count")?.textContent, "700件・読み込み中", "件数は全部の数と「読み込み中」（SE でも切れない短さ）");
    assertEqual(box.querySelector("#ps-hub-more b")?.textContent, "すべて（700件）を見る", "［すべて（N件）を見る］は全部の数");
    assertEqual(box.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length, HOME_GRID_MAX, "一覧は今までどおり60件まで");
    assertEqual([Boolean(box.querySelector("#ps-home-hero-card")), box.querySelector("#ps-home-memories")?.hidden, box.querySelectorAll("#ps-hub-play-buttons button").length], [true, true, 0], "先に描く分：最近の思い出は出す。全部が要るもの（思い出の列・再生のボタン）は出さない");
    const kindButtons = [...box.querySelectorAll("#ps-home-kinds .ps-kind-button")];
    assertEqual([box.querySelector("#ps-home-kinds")?.hidden, kindButtons.map((b) => b.textContent), kindButtons.every((b) => b.disabled)], [false, ["すべて", "写真", "動画"], true], "写真／動画の切り替えは、数なし・押せない形で場所だけ取る（あとで一覧が下へずれない）");
    releaseFull();
    await until(() => !keep.dataset.preview);
    assertEqual([keep.dataset.preview, box.querySelector("#ps-hub-strip")?.getAttribute("aria-busy")], [undefined, "false"], "全部を読んだら印を外す");
    assertEqual(box.querySelector("#ps-home-album-count")?.textContent, "写真 630・動画 70", "件数は写真・動画の数に");
    assertEqual([box.querySelector("#ps-home-kinds")?.hidden, box.querySelector('#ps-home-kinds [data-kind="video"]')?.textContent, box.querySelector('#ps-home-kinds [data-kind="video"]')?.disabled, box.querySelectorAll("#ps-hub-play-buttons button").length > 0, box.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length], [false, "動画 70", false, true, HOME_GRID_MAX], "全部を読んだら切り替え（数つき・押せる）・再生のボタンも出る（一覧は60件）");
    assertEqual(box.querySelectorAll("#ps-home-add-files").length, 1, "［追加］は1つだけ（2回描いても増えない）");
  } finally {
    box.remove();
  }

  // 全部の読み込みは、先に描く分の読み込みが終わってから頼む（同時に頼むと、少しの読み込みが全部の読み込みの後ろで待たされる）。
  // 縮小画像の URL は、同じ作品なら先に描いた分のものを使い回す（描き直しで画像を読み直さない）
  const savedGroup = localStorage.getItem(HOME_GROUP_KEY);
  const box5 = document.createElement("div");
  document.body.append(box5);
  try {
    let releasePreview;
    const previewGate = new Promise((resolve) => (releasePreview = resolve));
    let allCalls = 0;
    let urls = 0;
    const api = fakeApi({ preview: () => previewGate.then(() => ({ works: recent, total: 700 })), all: async () => { allCalls += 1; return full; } });
    api.objectUrl = () => `data:image/gif;base64,R0lGODlhAQABAAAAACw=#${(urls += 1)}`;
    renderPhotoHome(box5, api);
    await sleep(80);
    assertEqual(allCalls, 0, "先に描く分を読んでいる間は、全部の読み込み（途中で終わった追加の確かめも）を頼まない");
    releasePreview();
    await until(() => box5.querySelector("#ps-hub-keep[data-preview]") || box5.querySelector("#ps-hub-play-buttons button"));
    const srcOf = () => new Map([...box5.querySelectorAll("#ps-hub-strip .ps-hub-thumb")].map((b) => [b.dataset.workId, b.querySelector("img").getAttribute("src")]));
    const before = srcOf();
    await until(() => box5.querySelector("#ps-hub-play-buttons button"));
    const after = srcOf();
    const common = [...after].filter(([id]) => before.has(id));
    assertEqual([allCalls >= 1, before.size, common.length > 0, common.every(([id, src]) => before.get(id) === src)], [true, HOME_GRID_MAX, true, true], "描き直しても、両方に出る作品の縮小画像は同じ URL（作り直さない）");
    const urlsAfterFull = urls;
    const select = box5.querySelector("#ps-home-group");
    select.value = "recent";
    select.dispatchEvent(new Event("change"));
    assertEqual(urls - urlsAfterFull <= HOME_GRID_MAX, true, "まとめ方を変えても、もう作った URL は作り直さない");
  } finally {
    box5.remove();
    if (savedGroup === null) localStorage.removeItem(HOME_GROUP_KEY);
    else localStorage.setItem(HOME_GROUP_KEY, savedGroup);
  }

  // 先に描いたあと、全部を読んだら0件（その間にほかの画面で全部消した）：空のホームに
  const box3 = document.createElement("div");
  document.body.append(box3);
  try {
    let calls = 0;
    renderPhotoHome(box3, fakeApi({ preview: async () => (calls++ === 0 ? { works: recent, total: 700 } : null), all: () => sleep(150).then(() => []) }));
    await until(() => box3.querySelector("#ps-hub-play-empty"));
    assertEqual([Boolean(box3.querySelector("#ps-hub-play-empty")), box3.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length, box3.querySelector("#ps-hub-keep-empty")?.hidden], [true, 0, false], "全部が0件なら、先に描いた一覧を消して空のホームに");
  } finally {
    box3.remove();
  }

  // 先に描く分が null（少ない・控えがある）：今までどおり1回だけ
  const box4 = document.createElement("div");
  document.body.append(box4);
  try {
    const small = full.slice(0, 30);
    renderPhotoHome(box4, fakeApi({ preview: async () => null, all: async () => small }));
    await until(() => box4.querySelector("#ps-hub-play-buttons button"));
    assertEqual([box4.querySelector("#ps-hub-keep")?.dataset.preview, box4.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length], [undefined, 30], "先に描く分が無いときは、今までどおり全部で1回描く");
  } finally {
    box4.remove();
  }
}

export async function runPhotoFirstOpenV457Tests() {
  console.log("=== v457 写真のホームを最初に開く速さ ===");
  await runStoreTests();
  await runIndexedDbTests();
  await runHomeTests();
}
