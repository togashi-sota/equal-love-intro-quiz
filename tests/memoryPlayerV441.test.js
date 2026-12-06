// 【2026-12-07 v441 photo-perf-video】思い出の再生（js/memoryPlayer.js）に足したもののテスト：
// 再生位置の記憶（［前回の続きから］・動画の秒）・お気に入りだけ・逆の順・多い並び（2,000件）の設定の一覧。
// 写真はテストの中で canvas に描いた色の四角だけ（実在の写真は使わない）。今までの呼び方（items・mode・startIndex・title）はそのまま。
import { assertEqual } from "./test-utils.js";
import { openMemoryPlayer, closeMemoryPlayer, memoryPlayerStats, playlistKey, loadResumePoint, saveResumePoint, MEMORY_PLAYER_RESUME_KEY } from "../js/memoryPlayer.js";
import { playerItemsFromWorks } from "../js/photoStudioAlbum.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

async function waitFor(check, timeout = 6000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
}

async function colorBlob(color) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 64, 48);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
}

const count = () => document.getElementById("mp-count")?.textContent ?? "";

function runPureTests() {
  console.log("--- v441 再生位置の記憶（並びの目印・覚える・忘れる） ---");
  const p = (id) => ({ id, kind: "photo" });
  const a = playlistKey([p("a"), p("b")], "slideshow");
  assertEqual([typeof a, a === playlistKey([p("a"), p("b")], "slideshow"), a === playlistKey([p("b"), p("a")], "slideshow"), a === playlistKey([p("a"), p("b")], "mixed")], ["string", true, false, false], "並びの目印：同じ並び・同じ見方なら同じ。順番や見方が違えば別");
  assertEqual([playlistKey([p("a"), { kind: "photo" }]), playlistKey([]), playlistKey(null)], [null, null, null], "id の無いものが入っている・空の並びは覚えない");
  const storage = memoryStorage();
  saveResumePoint("k1", { itemId: "b", time: 12.34 }, storage, 1000);
  assertEqual(loadResumePoint("k1", storage, 2000), { key: "k1", itemId: "b", time: 12.3, at: 1000 }, "覚えた位置を読める（動画の秒は 0.1秒まで）");
  assertEqual(loadResumePoint("k1", storage, 1000 + 61 * 24 * 3600 * 1000), null, "60日より古い位置は使わない");
  saveResumePoint("k1", null, storage, 3000);
  assertEqual([loadResumePoint("k1", storage, 3000), storage.getItem(MEMORY_PLAYER_RESUME_KEY)], [null, null], "忘れる（最後まで見た・最初から見た）");
  for (let i = 0; i < 20; i += 1) saveResumePoint(`k${i}`, { itemId: "x", time: 0 }, storage, 5000 + i);
  assertEqual([JSON.parse(storage.getItem(MEMORY_PLAYER_RESUME_KEY)).length, loadResumePoint("k19", storage, 6000)?.itemId, loadResumePoint("k0", storage, 6000)], [12, "x", null], "覚えるのは新しい 12件まで（古いものから忘れる）");
  storage.setItem(MEMORY_PLAYER_RESUME_KEY, "{壊れた");
  assertEqual(loadResumePoint("k1", storage), null, "壊れた値でも例外にしない");
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
  saveResumePoint("k1", { itemId: "a" }, broken);
  assertEqual(loadResumePoint("k1", broken), null, "保存できない環境でも例外にしない");
  // アルバムから渡す並びに「お気に入り」の印が入る（中身は読まない）
  const items = playerItemsFromWorks([{ workId: "w1", kind: "plain", favorite: true, photoIds: ["p1"] }, { workId: "w2", kind: "video", videoId: "v1" }], { store: {} });
  assertEqual(items.map((item) => [item.id, item.kind, item.favorite]), [["w1", "photo", true], ["w2", "video", false]], "アルバムの並び：お気に入りの印を渡す");
}

async function runResumeTests() {
  console.log("--- v441 前回の続きから ---");
  const storage = memoryStorage();
  const blobs = await Promise.all(["#f49", "#36c", "#3a6", "#fa0", "#90c"].map(colorBlob));
  const items = blobs.map((blob, i) => ({ id: `r${i}`, kind: "photo", loadBlob: async () => blob, title: `写真${i + 1}` }));
  const before = memoryPlayerStats().liveObjectUrls;
  let player = openMemoryPlayer({ items, mode: "slideshow", title: "続き", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  assertEqual(document.getElementById("mp-resume").hidden, true, "初めて開いたときは［前回の続きから］を出さない");
  document.getElementById("mp-next").click();
  await waitFor(() => count() === "2 / 5");
  document.getElementById("mp-next").click();
  await waitFor(() => count() === "3 / 5");
  player.close();
  assertEqual(loadResumePoint(playlistKey(items, "slideshow"), storage)?.itemId, "r2", "閉じたときの位置を覚える（3件目）");
  player = openMemoryPlayer({ items, mode: "slideshow", title: "続き", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  const button = document.getElementById("mp-resume");
  assertEqual([count(), button.hidden, button.textContent], ["1 / 5", false, "前回の続きから（3/5）"], "次に開くと、最初から始まり［前回の続きから（3/5）］を出す（勝手には飛ばない）");
  button.click();
  await waitFor(() => count() === "3 / 5");
  assertEqual([count(), button.hidden], ["3 / 5", true], "押すと3件目へ（ボタンは消える）");
  player.close();
  // 指定の写真から開いたときは出さない
  player = openMemoryPlayer({ items, mode: "slideshow", startIndex: 1, storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  assertEqual([count(), document.getElementById("mp-resume").hidden], ["2 / 5", true], "写真を押して開いたとき（startIndex）は、その写真から・［続きから］は出さない");
  player.close();
  // 何か操作したら消える
  saveResumePoint(playlistKey(items, "slideshow"), { itemId: "r3", time: 0 }, storage);
  player = openMemoryPlayer({ items, mode: "slideshow", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  document.getElementById("mp-next").click();
  assertEqual(document.getElementById("mp-resume").hidden, true, "次へなど操作をしたら［続きから］は消える");
  // 最後まで見たら忘れる
  document.getElementById("mp-settings").click();
  document.querySelector("#mp-order li:nth-child(5) .mp-order-name").click();
  await waitFor(() => count() === "5 / 5");
  document.getElementById("mp-next").click();
  await waitFor(() => document.getElementById("mp-end"));
  assertEqual([Boolean(document.getElementById("mp-end")), loadResumePoint(playlistKey(items, "slideshow"), storage)], [true, null], "最後まで見たら位置を忘れる");
  player.close();
  // resume: false なら覚えない
  player = openMemoryPlayer({ items, mode: "slideshow", storage: memoryStorage(), resume: false, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  assertEqual(player.getState().listKey, null, "resume: false なら覚えない（ストーリーのプレビューなど）");
  player.close();
  assertEqual(memoryPlayerStats().liveObjectUrls - before, 0, "閉じたら Object URL はすべて解放");
}

async function runFavoriteReverseTests() {
  console.log("--- v441 お気に入りだけ・逆の順 ---");
  const storage = memoryStorage();
  const blob = await colorBlob("#c2255c");
  const items = Array.from({ length: 6 }, (_, i) => ({ id: `f${i}`, kind: "photo", loadBlob: async () => blob, favorite: i % 2 === 1 }));
  const player = openMemoryPlayer({ items, mode: "slideshow", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  document.getElementById("mp-settings").click();
  const fav = document.getElementById("mp-favorites");
  assertEqual([Boolean(fav), fav?.parentElement.textContent.includes("3件")], [true, true], "お気に入りが混ざっているときだけ「お気に入り（♡）だけ見る（3件）」を出す");
  fav.click();
  await waitFor(() => count() === "1 / 3");
  assertEqual([count(), player.getState().order, player.getState().itemId, document.querySelectorAll("#mp-bars .mp-bar").length], ["1 / 3", [1, 3, 5], "f1", 3], "お気に入りだけ：3件に絞る（今のものがお気に入りでなければ、お気に入りの最初へ）");
  document.getElementById("mp-reverse").click();
  assertEqual([player.getState().order, player.getState().itemId, count()], [[5, 3, 1], "f1", "3 / 3"], "逆の順：今のものはそのまま、並びを逆に");
  fav.click();
  assertEqual([player.getState().order, player.getState().itemId, count()], [[5, 4, 3, 2, 1, 0], "f1", "5 / 6"], "お気に入りだけをやめる：全部に戻る（逆の順のまま・今のものはそのまま）");
  assertEqual(JSON.parse(storage.getItem("memoryPlayer.settings") ?? "{}").reverse, undefined, "逆の順・お気に入りだけは覚えない（この再生の間だけ）");
  player.close();
  // お気に入りが全部・ひとつも無いときは出さない
  const none = openMemoryPlayer({ items: items.map((item) => ({ ...item, favorite: false })), mode: "slideshow", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  document.getElementById("mp-settings").click();
  assertEqual(Boolean(document.getElementById("mp-favorites")), false, "お気に入りが無いときは出さない");
  none.close();
}

async function runLargeListTests() {
  console.log("--- v441 多い並び（2,000件） ---");
  const blob = await colorBlob("#36c");
  const items = Array.from({ length: 2000 }, (_, i) => ({ id: `l${i}`, kind: "photo", loadBlob: async () => blob }));
  const t0 = performance.now();
  const player = openMemoryPlayer({ items, mode: "slideshow", storage: memoryStorage(), labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  const openMs = performance.now() - t0;
  const t1 = performance.now();
  document.getElementById("mp-settings").click();
  const sheetMs = performance.now() - t1;
  assertEqual([document.querySelectorAll("#mp-order li").length, document.getElementById("mp-order-note").hidden, document.querySelectorAll("#mp-bars .mp-bar").length], [200, false, 1], "2,000件：順番の一覧は今の前後 200件だけ・進み具合の線は1本");
  document.querySelector("#mp-order li:nth-child(150) .mp-order-name").click();
  await waitFor(() => count() === "150 / 2000");
  const list = document.getElementById("mp-order");
  assertEqual([count(), list.start, list.querySelector("[aria-current='true'] .mp-order-name")?.textContent.startsWith("150.")], ["150 / 2000", 100, true], "先へ進むと一覧も今の前後に動く（番号もそろう）");
  assertEqual([openMs < 3000, sheetMs < 1500], [true, true], `2,000件でもすぐ開く（開く ${Math.round(openMs)}ms・設定 ${Math.round(sheetMs)}ms）`);
  player.close();
}

export async function runMemoryPlayerV441Tests() {
  console.log("=== v441 思い出の再生（続きから・お気に入りだけ・逆の順・多い並び） ===");
  runPureTests();
  await runResumeTests();
  await runFavoriteReverseTests();
  await runLargeListTests();
  closeMemoryPlayer();
}
