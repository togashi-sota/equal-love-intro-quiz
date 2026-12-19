// 【2026-12-19 v458 photo8・本人の依頼 2】写真のホーム：全部の読み込みの途中（先に描いた新しい 120件）での操作と、描き直したあとの表示。
// 確かめた記録：C:\EqualLove-ai-lab\v458\photo8\NOTES.md（合成の 1k・3k・10k 件、Chromium と WebKit の画面で確かめた表）。
// ・途中で写真を開ける（開いた一覧は先に描いた分）。途中の数は「読み込み中」と分かる形だけ（最後の数に見せない）
// ・聖地巡礼の写真があるときは、全部の数にまだ入っていないので、途中は数を出さない（直し：v458 photo8）
// ・途中で消えた・増えた作品：描き直したあとに、重複・消えたもの（幽霊）・抜けが無い。件数は全部の一覧と同じ
// ・途中で画面を離れたら、あとから届いた読み込みで描かない
// 写真はテストの中で作る小さな Blob だけ（DOM が要るのでブラウザで流す）。
import { assertEqual } from "./test-utils.js";
import { renderPhotoHome, HOME_GRID_MAX } from "../js/photoStudioHome.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jpeg = (n) => new Blob([new Uint8Array([0xff, 0xd8, n & 255, (n >> 8) & 255, 0xff, 0xd9])], { type: "image/jpeg" });
function work(i, extra = {}) {
  const day = `2026-11-${String(1 + (i % 20)).padStart(2, "0")}`;
  return { workId: `w-test458-${String(i).padStart(5, "0")}`, kind: i % 10 === 9 ? "video" : "plain", takenAt: `${day}T19:00`, date: day, createdAt: 1000 + i, updatedAt: 1000 + i, thumb: jpeg(i), ...extra };
}
function fakeApi({ preview, all, current = () => true, viewer = () => {} }) {
  return {
    videoEnabled: true, storyEnabled: false, nav: {}, isCurrent: current, push: () => {}, aboutStudio: () => null,
    loadAllWorks: all, loadPreviewWorks: preview, listAlbums: async () => [], hasSeichiPhotos: () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    openViewer: viewer, openPlayer: () => {}, startFromFiles: () => {}, updateWorks: async (ids) => ids.length, loadCalendar: async () => null,
    pickInput: (label, { id }) => { const box = document.createElement("label"); const inner = document.createElement("input"); inner.id = id; box.append(inner, label); return box; },
  };
}
async function until(fn, ms = 3000) {
  for (let t = 0; t < ms && !fn(); t += 20) await sleep(20);
  return fn();
}
const tileIds = (box) => [...box.querySelectorAll("#ps-hub-strip .ps-hub-thumb")].map((b) => b.dataset.workId);
async function withBox(fn) {
  const box = document.createElement("div");
  document.body.append(box);
  try {
    await fn(box);
  } finally {
    box.remove();
  }
}

export async function runPhotoMidLoadV458Tests() {
  console.log("--- v458 photo8 写真のホーム：読み込みの途中の操作と描き直し ---");
  const full = Array.from({ length: 700 }, (_, i) => work(i)).reverse(); // 新しい順
  const recent = full.slice(0, 120);

  // ① 途中で写真を開く：開く一覧は先に描いた分（並びの位置が合う）。全部を読んだあとは全部の一覧
  await withBox(async (box) => {
    let releaseFull;
    const gate = new Promise((resolve) => (releaseFull = resolve));
    const opened = [];
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700 }), all: () => gate.then(() => full), viewer: (list, index) => opened.push({ list, index }) }));
    await until(() => box.querySelector("#ps-hub-keep[data-preview] .ps-hub-thumb"));
    const third = box.querySelectorAll("#ps-hub-strip .ps-hub-thumb")[2];
    third.click();
    const first = opened[0];
    assertEqual([first?.list.length <= recent.length, first?.list[first.index]?.workId], [true, third.dataset.workId], "[v458 photo8] 読み込みの途中でも写真を開ける（押した写真が開く・一覧は先に描いた分）");
    releaseFull();
    await until(() => !box.querySelector("#ps-hub-keep[data-preview]"));
    box.querySelectorAll("#ps-hub-strip .ps-hub-thumb")[2].click();
    assertEqual([opened[1]?.list.length, opened[1]?.list[opened[1].index]?.workId], [700, box.querySelectorAll("#ps-hub-strip .ps-hub-thumb")[2].dataset.workId], "[v458 photo8] 全部を読んだあとは、全部の一覧で開く");
  });

  // ② 聖地巡礼の写真があるとき（全部の数にまだ入っていない）：途中は数を出さない → 全部を読んだら数つき
  await withBox(async (box) => {
    let releaseFull;
    const gate = new Promise((resolve) => (releaseFull = resolve));
    const seichi = [work(900, { workId: "w-seichi-a", virtual: true }), work(901, { workId: "w-seichi-b", virtual: true })];
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700, seichiLater: true }), all: () => gate.then(() => [...seichi, ...full]) }));
    await until(() => box.querySelector("#ps-hub-keep[data-preview] .ps-hub-thumb"));
    assertEqual([box.querySelector("#ps-home-album-count")?.textContent, box.querySelector("#ps-hub-more b")?.textContent], ["読み込み中", "すべてを見る"], "[v458 photo8] 聖地巡礼の写真がまだ数に入っていない途中は、数を出さない");
    releaseFull();
    await until(() => !box.querySelector("#ps-hub-keep[data-preview]"));
    assertEqual(box.querySelector("#ps-hub-more b")?.textContent, "すべて（702件）を見る", "[v458 photo8] 全部を読んだら、聖地巡礼の写真も入った数");
  });

  // ③ 途中で消えた・増えた作品（ほかの画面で消した・足した）：描き直したあとに重複・幽霊・抜けが無い。件数は全部の一覧と同じ
  await withBox(async (box) => {
    let releaseFull;
    const gate = new Promise((resolve) => (releaseFull = resolve));
    const removed = new Set([recent[0].workId, recent[1].workId, recent[5].workId]);
    const added = [work(800), work(801)].reverse();
    const after = [...added, ...full.filter((w) => !removed.has(w.workId))];
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700 }), all: () => gate.then(() => after) }));
    await until(() => box.querySelector("#ps-hub-keep[data-preview] .ps-hub-thumb"));
    assertEqual(tileIds(box).includes(recent[0].workId), true, "[v458 photo8] 途中：消える前の作品が先に描かれている（試験の前提）");
    releaseFull();
    await until(() => !box.querySelector("#ps-hub-keep[data-preview]"));
    const ids = tileIds(box);
    assertEqual([ids.length, new Set(ids).size, ids.some((id) => removed.has(id)), added.every((w) => ids.includes(w.workId))], [HOME_GRID_MAX, HOME_GRID_MAX, false, true], "[v458 photo8] 描き直したあと：60件・重複なし・消えたものは無い・増えたものはある");
    const videos = after.filter((w) => w.kind === "video").length;
    assertEqual([box.querySelector("#ps-home-album-count")?.textContent, box.querySelector("#ps-hub-more b")?.textContent], [`写真 ${after.length - videos}・動画 ${videos}`, `すべて（${after.length}件）を見る`], "[v458 photo8] 描き直したあとの件数は、全部の一覧と同じ（途中の数は残らない）");
    assertEqual([box.querySelectorAll("#ps-hub-strip").length, box.querySelectorAll("#ps-hub-keep").length, box.querySelectorAll("#ps-home-add-files").length], [1, 1, 1], "[v458 photo8] 一覧・ホーム・［追加］は1つずつ");
  });

  // ④ 途中で写真／動画を押せない → 全部を読んだら押せて、動画だけ・［すべて（動画の数）］
  await withBox(async (box) => {
    let releaseFull;
    const gate = new Promise((resolve) => (releaseFull = resolve));
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700 }), all: () => gate.then(() => full) }));
    await until(() => box.querySelector("#ps-hub-keep[data-preview] .ps-hub-thumb"));
    const videoButton = box.querySelector('#ps-home-kinds [data-kind="video"]');
    videoButton.click();
    assertEqual([videoButton.disabled, tileIds(box).length], [true, HOME_GRID_MAX], "[v458 photo8] 途中は切り替えを押しても一覧は変わらない（押せない）");
    releaseFull();
    await until(() => !box.querySelector("#ps-hub-keep[data-preview]"));
    box.querySelector('#ps-home-kinds [data-kind="video"]').click();
    const tiles = [...box.querySelectorAll("#ps-hub-strip .ps-hub-thumb")];
    assertEqual([tiles.length, tiles.every((b) => b.querySelector(".ps-hub-thumb-video")), box.querySelector("#ps-hub-more b")?.textContent], [HOME_GRID_MAX, true, "すべて（70件）を見る"], "[v458 photo8] 全部を読んだら動画だけ・数は動画の数");
  });

  // ⑤ 途中で画面を離れた（アルバム・ゲームのホームへ）：あとから届いた全部の読み込みでは描かない
  await withBox(async (box) => {
    let releaseFull;
    const gate = new Promise((resolve) => (releaseFull = resolve));
    let current = true;
    renderPhotoHome(box, fakeApi({ preview: async () => ({ works: recent, total: 700 }), all: () => gate.then(() => full), current: () => current }));
    await until(() => box.querySelector("#ps-hub-keep[data-preview] .ps-hub-thumb"));
    current = false;
    releaseFull();
    await sleep(120);
    assertEqual([Boolean(box.querySelector("#ps-hub-keep[data-preview]")), box.querySelectorAll("#ps-hub-play-buttons button").length], [true, 0], "[v458 photo8] 離れたあとに届いた読み込みでは描き直さない（前の画面に書かない）");
  });
}
