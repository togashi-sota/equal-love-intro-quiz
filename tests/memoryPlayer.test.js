// 思い出の再生（js/memoryPlayer.js）と試験中の思い出動画（js/memoryMovie.js）のテスト（2026-12-06 v440）。
// 写真・動画は、テストの中で canvas に描いた色の四角と、canvas を MediaRecorder で録った短い動画だけを使う（実在の写真・動画は使わない）。
// 確かめること：並べ方・設定の記憶・見せる直前に読む（先読みは次の1件だけ）・次へ／前へ／一時停止・自動で進む・最後・くり返し・
// 画面が消えたら止める・読めないものを飛ばす・閉じたら Object URL をすべて解放してもとのボタンに戻る・ストーリーからも使える・
// 思い出動画は既定では出さない・おすすめの構成・実際に MP4 を作って長さを測る（WebCodecs がある環境だけ）
import { assertEqual } from "./test-utils.js";
import {
  openMemoryPlayer,
  closeMemoryPlayer,
  memoryPlayerStats,
  loadPlayerSettings,
  savePlayerSettings,
  selectItems,
  makeOrder,
  moveInOrder,
  formatClock,
  itemLabel,
  MEMORY_PLAYER_SETTINGS_KEY,
  DEFAULT_PLAYER_SETTINGS,
} from "../js/memoryPlayer.js";
import { planComposition, compositionSummary, dateRangeText, openMemoryMovie, sourcesFromComposition, DEFAULT_MOVIE_OPTIONS, renderTitleCard, MOVIE_STYLES } from "../js/memoryMovie.js";
import { planMovie, buildMovie, checkMovieSupport, STORY_MOVIE_SIZE } from "../js/photoStudioMovieExport.js";
import { loadVideoBlob } from "../js/photoStudioVideo.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

async function waitFor(check, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
}

async function colorBlob(color, width = 320, height = 240) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

// 読んだ回数を数える写真・動画
function countingItem(id, kind, blob, extra = {}) {
  const item = {
    id,
    kind,
    loads: 0,
    loadBlob: async () => {
      item.loads += 1;
      if (blob instanceof Error) throw blob;
      return blob;
    },
    ...extra,
  };
  return item;
}

let sampleVideoPromise = null;
function sampleVideo() {
  if (!sampleVideoPromise) {
    sampleVideoPromise = (async () => {
      // 1. WebCodecs がある環境：この端末の中で1秒の MP4 を作る（色の四角）。2. 無ければ MediaRecorder。3. どちらも作れなければ null（動画のテストを飛ばす）
      try {
        if ((await checkMovieSupport({ width: 320, height: 180 })).ok) {
          const picture = { kind: "photo", seconds: 1, label: "見本", render: async () => {
            const canvas = document.createElement("canvas");
            canvas.width = 320;
            canvas.height = 180;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#7dd3f0";
            ctx.fillRect(0, 0, 320, 180);
            return canvas;
          } };
          const made = await buildMovie([picture], { width: 320, height: 180, withAudio: false });
          if (made.blob.size > 0) return made.blob;
        }
      } catch {
        // 次の方法
      }
      if (typeof MediaRecorder !== "function" || typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
      try {
        const { makeSampleVideo } = await import("../tools/photo-frames/sampleVideo.js");
        const recorded = await makeSampleVideo({ seconds: 1, width: 320, height: 180 });
        return recorded.size > 0 ? recorded : null;
      } catch {
        return null;
      }
    })();
  }
  return sampleVideoPromise;
}

function runPureTests() {
  console.log("--- v440 思い出の再生：並べ方・設定 ---");
  const storage = memoryStorage();
  assertEqual(loadPlayerSettings(storage), { ...DEFAULT_PLAYER_SETTINGS }, "設定：はじめは既定（写真5秒・順番どおり・くり返さない・音あり）");
  savePlayerSettings({ photoSeconds: 8, shuffle: true, loop: true, muted: true, volume: 0.4 }, storage);
  assertEqual(loadPlayerSettings(storage), { photoSeconds: 8, shuffle: true, loop: true, muted: true, volume: 0.4 }, "設定：前回の設定を覚える");
  storage.setItem(MEMORY_PLAYER_SETTINGS_KEY, JSON.stringify({ photoSeconds: 7, shuffle: "yes", volume: 9 }));
  assertEqual(loadPlayerSettings(storage), { ...DEFAULT_PLAYER_SETTINGS }, "設定：おかしな値は既定に戻す");
  storage.setItem(MEMORY_PLAYER_SETTINGS_KEY, "{壊れた");
  assertEqual(loadPlayerSettings(storage).photoSeconds, 5, "設定：壊れた値でも例外にしない");
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  savePlayerSettings({ photoSeconds: 3 }, broken);
  assertEqual(loadPlayerSettings(broken).photoSeconds, 5, "設定：保存できない環境でも例外にしない");

  const p = (id) => ({ id, kind: "photo", loadBlob: () => null });
  const v = (id) => ({ id, kind: "video", loadBlob: () => null });
  const items = [p("a"), v("b"), p("c"), v("d"), { id: "bad", kind: "photo" }, null];
  assertEqual(selectItems(items, "slideshow").list.map((item) => item.id), ["a", "c"], "写真のスライドショー：写真だけ");
  assertEqual(selectItems(items, "videos").list.map((item) => item.id), ["b", "d"], "動画を続けて：動画だけ");
  assertEqual(selectItems(items, "mixed").list.map((item) => item.id), ["a", "b", "c", "d"], "混ぜる：写真と動画を順番に（読めないものは除く）");
  assertEqual(selectItems(items, "slideshow", 1).start, 1, "最初に見せるもの：動画を指したときは、その後ろの写真から");
  assertEqual(selectItems(items, "videos", 3).start, 1, "最初に見せるもの：選んだ動画から");
  assertEqual(selectItems(items, "videos", 99).start, 0, "最初に見せるもの：範囲の外なら先頭");
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const shuffled = makeOrder(8, { shuffle: true, first: 5, random });
  assertEqual([shuffled[0], [...shuffled].sort((x, y) => x - y)], [5, [0, 1, 2, 3, 4, 5, 6, 7]], "ランダム：今のものを先頭に、全部を1回ずつ");
  assertEqual(makeOrder(4), [0, 1, 2, 3], "順番どおり");
  assertEqual(moveInOrder([0, 1, 2, 3], 3, 1), [0, 3, 1, 2], "順番の入れかえ");
  assertEqual(moveInOrder([0, 1], 0, 5), [0, 1], "順番の入れかえ：範囲の外は変えない");
  assertEqual([formatClock(0), formatClock(65.9), formatClock(NaN)], ["0:00", "1:05", "0:00"], "時間の表示");
  assertEqual(itemLabel({ kind: "video", date: "2026-11-14T10:00" }, 2), "3. 動画（2026年11月14日）", "順番の一覧の名前（日付つき）");
}

async function runSlideshowTests() {
  console.log("--- v440 写真のスライドショー ---");
  const storage = memoryStorage();
  const blobs = await Promise.all(["#ff4f96", "#3366cc", "#33aa66", "#ffaa00"].map((color) => colorBlob(color)));
  const items = blobs.map((blob, i) => countingItem(`p${i}`, "photo", blob, { title: `写真${i + 1}`, date: "2026-11-14" }));
  const origin = document.createElement("button");
  origin.textContent = "スライドショー";
  document.body.append(origin);
  origin.focus();
  const before = memoryPlayerStats().liveObjectUrls;
  const player = openMemoryPlayer({ items, mode: "slideshow", title: "テストのアルバム", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-slide img.mp-photo"));
  await new Promise((r) => setTimeout(r, 60));
  assertEqual(
    [Boolean(document.querySelector("#mp-player")), document.getElementById("mp-count").textContent, player.getState().playing, document.getElementById("mp-sheet").hidden],
    [true, "1 / 4", true, true],
    "開いたらすぐ始まる（細かい設定は閉じている）",
  );
  assertEqual(items.map((item) => item.loads), [1, 1, 0, 0], "見せる直前に読む：今の1枚と次の1枚だけ（全部を先に読まない）");
  assertEqual(document.querySelectorAll("#mp-bars .mp-bar").length, 4, "進み具合の線（4件）");
  document.getElementById("mp-next").click();
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 4");
  assertEqual([document.getElementById("mp-count").textContent, items[1].loads], ["2 / 4", 1], "次へ（先読みしたものを使う＝読み直さない）");
  document.getElementById("mp-prev").click();
  await waitFor(() => document.getElementById("mp-count").textContent === "1 / 4");
  assertEqual(document.getElementById("mp-count").textContent, "1 / 4", "前へ");
  document.getElementById("mp-play").click();
  assertEqual([player.getState().playing, document.getElementById("mp-play").getAttribute("aria-label")], [false, "再開"], "一時停止");
  document.getElementById("mp-play").click();
  assertEqual(player.getState().playing, true, "再開");
  // スワイプ（左へ）で次へ
  const stage = document.getElementById("mp-stage");
  stage.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 300, clientY: 300 }));
  stage.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 150, clientY: 310 }));
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 4");
  assertEqual(document.getElementById("mp-count").textContent, "2 / 4", "左へスワイプで次へ");
  stage.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 100, clientY: 300 }));
  stage.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 260, clientY: 300 }));
  await waitFor(() => document.getElementById("mp-count").textContent === "1 / 4");
  assertEqual(document.getElementById("mp-count").textContent, "1 / 4", "右へスワイプで前へ");
  // 細かい設定：表示時間・ランダム・くり返し（覚える）
  document.getElementById("mp-settings").click();
  assertEqual([document.getElementById("mp-sheet").hidden, document.querySelectorAll("#mp-order li").length], [false, 4], "設定を開く（順番の一覧）");
  document.getElementById("mp-seconds-3").click();
  document.getElementById("mp-loop").click();
  assertEqual([loadPlayerSettings(storage).photoSeconds, loadPlayerSettings(storage).loop, document.getElementById("mp-seconds-3").getAttribute("aria-pressed")], [3, true, "true"], "表示時間・くり返しを変える（次に開いたときも同じ）");
  document.getElementById("mp-shuffle").click();
  const state = player.getState();
  assertEqual([state.order[state.pos], [...state.order].sort(), loadPlayerSettings(storage).shuffle], [0, [0, 1, 2, 3], true], "ランダム：今の写真はそのまま、残りを混ぜる");
  document.getElementById("mp-shuffle").click();
  assertEqual(player.getState().order, [0, 1, 2, 3], "ランダムをやめると、元の順に戻る");
  document.querySelector("#mp-order li:nth-child(3) .mp-order-name").click();
  await waitFor(() => document.getElementById("mp-count").textContent === "3 / 4");
  assertEqual(document.getElementById("mp-count").textContent, "3 / 4", "順番の一覧から押すと、そこへ");
  document.getElementById("mp-sheet-close").click();
  assertEqual(document.getElementById("mp-sheet").hidden, true, "設定を閉じる");
  // 画面が消えたら止める（戻っても勝手に再開しない）
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  delete document.visibilityState;
  assertEqual(player.getState().playing, false, "画面が消えた・ほかのアプリに移ったら止める");
  document.dispatchEvent(new Event("visibilitychange"));
  assertEqual(player.getState().playing, false, "戻っても勝手に再開しない");
  // 閉じる：Object URL をすべて解放・もとのボタンへ
  player.close();
  assertEqual(
    [document.getElementById("mp-player"), memoryPlayerStats().liveObjectUrls - before, memoryPlayerStats().open, document.activeElement === origin],
    [null, 0, false, true],
    "閉じる：画面を消し、Object URL をすべて解放し、押したボタンに戻る",
  );
  origin.remove();
}

async function runAutoAdvanceTests() {
  console.log("--- v440 自動で進む・最後・くり返し・読めないもの ---");
  const storage = memoryStorage();
  const blobs = await Promise.all(["#ff0000", "#00ff00"].map((color) => colorBlob(color)));
  const items = [countingItem("a", "photo", blobs[0], { seconds: 0.2 }), countingItem("bad", "photo", new Error("消えた写真"), { seconds: 0.2 }), countingItem("b", "photo", blobs[1], { seconds: 0.2 })];
  const player = openMemoryPlayer({ items, mode: "slideshow", storage, labEnabled: false });
  await waitFor(() => document.getElementById("mp-message"));
  assertEqual(document.getElementById("mp-message")?.textContent.includes("この写真を読み込めませんでした"), true, "読めない写真：理由を出す（v475b：「この写真を読み込めませんでした」。動画と同じ言い方）");
  await waitFor(() => document.getElementById("mp-end"), 8000);
  assertEqual([Boolean(document.getElementById("mp-end")), player.getState().playing, player.getState().urls], [true, false, 0], "自動で次へ進み（読めないものは飛ばす）、最後まで見たら止まる（Object URL を残さない）");
  document.getElementById("mp-replay").click();
  await waitFor(() => document.getElementById("mp-count").textContent === "1 / 3" && document.querySelector("#mp-slide img"));
  assertEqual(player.getState().playing, true, "もう一度見る");
  player.close();
  savePlayerSettings({ ...DEFAULT_PLAYER_SETTINGS, loop: true }, storage);
  const looping = openMemoryPlayer({ items: [items[0], items[2]], mode: "slideshow", storage, labEnabled: false });
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 2");
  await waitFor(() => document.getElementById("mp-count").textContent === "1 / 2");
  assertEqual([document.getElementById("mp-count").textContent, Boolean(document.getElementById("mp-end"))], ["1 / 2", false], "くり返し：最後の次は最初へ");
  looping.close();
  const empty = openMemoryPlayer({ items: [countingItem("v", "video", blobs[0])], mode: "slideshow", storage, labEnabled: false });
  assertEqual(document.getElementById("mp-message")?.textContent, "見せられる写真がありません。", "写真が無いとき（空の画面にしない）");
  empty.close();
  assertEqual(memoryPlayerStats().liveObjectUrls, 0, "Object URL がすべて解放されている");
}

async function runVideoTests() {
  console.log("--- v440 動画の連続再生 ---");
  const blob = await sampleVideo();
  if (!blob) {
    assertEqual(true, true, "動画の連続再生：この環境では見本の動画を作れないので飛ばす");
    return;
  }
  const storage = memoryStorage();
  savePlayerSettings({ ...DEFAULT_PLAYER_SETTINGS, muted: true }, storage);
  const thumb = await colorBlob("#222222", 32, 18);
  const items = [0, 1, 2].map((i) => countingItem(`v${i}`, "video", blob, { title: `動画${i + 1}`, loadThumb: async () => thumb }));
  const player = openMemoryPlayer({ items, mode: "videos", storage, labEnabled: false });
  await waitFor(() => document.querySelector("#mp-video")?.getAttribute("src"));
  const video = document.getElementById("mp-video");
  assertEqual(
    [video.playsInline, video.hasAttribute("playsinline"), video.controls, items.map((item) => item.loads)],
    [true, true, false, [1, 1, 0]],
    "動画：playsinline・自前の操作・再生する直前に読む（次の1本だけ先読み）",
  );
  assertEqual(document.getElementById("mp-seek-row").hidden, false, "動画：再生位置と音の操作を出す");
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 3", 8000);
  assertEqual([document.getElementById("mp-count").textContent, document.getElementById("mp-video") === video], ["2 / 3", true], "動画が終わったら次の動画へ（同じ <video> を使い回す＝iPhone で続けて再生できる）");
  document.getElementById("mp-play").click();
  assertEqual([player.getState().playing, video.paused], [false, true], "動画：一時停止");
  document.getElementById("mp-mute").click();
  assertEqual([video.muted, loadPlayerSettings(storage).muted], [false, false], "動画：音を出す（覚える）");
  // シーク
  await waitFor(() => Number.isFinite(video.duration) && video.duration > 0);
  const seek = document.getElementById("mp-seek");
  seek.value = String(Math.min(0.5, video.duration / 2));
  seek.dispatchEvent(new Event("input"));
  assertEqual(Math.abs(video.currentTime - Number(seek.value)) < 0.2, true, "動画：シーク（つまみで再生位置を変える）");
  // 順番の変更：3本目を先頭へ
  document.getElementById("mp-settings").click();
  assertEqual([document.getElementById("mp-sheet").textContent.includes("null"), Boolean(document.getElementById("mp-seconds-3"))], [false, false], "動画だけの設定：写真の時間は出さない・余計な字（null）を出さない");
  document.querySelector("#mp-order li:nth-child(3) .mp-order-move[aria-label='前へ']").click();
  document.querySelector("#mp-order li:nth-child(2) .mp-order-move[aria-label='前へ']").click();
  assertEqual([player.getState().order, player.getState().pos, document.getElementById("mp-count").textContent], [[2, 0, 1], 2, "3 / 3"], "動画：順番を変える（今の動画はそのまま再生）");
  const urlsBefore = memoryPlayerStats().liveObjectUrls;
  player.close();
  assertEqual([memoryPlayerStats().liveObjectUrls, urlsBefore > 0, video.getAttribute("src")], [0, true, null], "動画：閉じたら Object URL（動画・サムネイル）をすべて解放");
  // 読めない動画：飛ばす
  const broken = [countingItem("x", "video", new Blob([new Uint8Array(64)], { type: "video/mp4" })), countingItem("ok", "video", blob)];
  const second = openMemoryPlayer({ items: broken, mode: "videos", storage, labEnabled: false });
  await waitFor(() => document.getElementById("mp-message"), 8000);
  assertEqual(document.getElementById("mp-message")?.textContent.includes("再生できませんでした") || document.getElementById("mp-message")?.textContent.includes("読み込めませんでした"), true, "動画：再生できない動画は理由を出して飛ばす");
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 2", 8000);
  assertEqual(document.getElementById("mp-count").textContent, "2 / 2", "動画：次の動画へ進む");
  second.close();
  // 混ぜる：写真→動画
  const photo = countingItem("p", "photo", await colorBlob("#ff4f96"), { seconds: 0.2 });
  const mixed = openMemoryPlayer({ items: [photo, countingItem("v", "video", blob)], mode: "mixed", storage, labEnabled: false });
  await waitFor(() => document.getElementById("mp-count").textContent === "2 / 2" && document.querySelector("#mp-slide video"), 8000);
  assertEqual([Boolean(document.querySelector("#mp-slide video")), document.getElementById("mp-seek-row").hidden], [true, false], "混ぜる：写真のあと動画を再生");
  mixed.close();
  assertEqual(memoryPlayerStats().liveObjectUrls, 0, "混ぜる：閉じたら Object URL をすべて解放");
}

async function runMovieTests() {
  console.log("--- v440 思い出動画（試験中） ---");
  const items = [
    { id: "a", kind: "photo", date: "2026-11-14", loadBlob: () => colorBlob("#ff4f96", 400, 600) },
    { id: "b", kind: "photo", date: "2026-11-15", loadBlob: () => colorBlob("#3366cc", 600, 400) },
    { id: "c", kind: "video", date: "2026-11-15", loadBlob: async () => (await sampleVideo()) ?? new Blob([]) },
  ];
  const plan = planComposition(items, DEFAULT_MOVIE_OPTIONS);
  assertEqual([plan.steps.map((step) => step.type), plan.photos, plan.videos, plan.estimate], [["title", "photo", "photo", "video"], 2, 1, 2.5 + 3 + 3 + 10], "おすすめの構成：タイトル → 写真（各3秒）→ 動画（10秒まで）");
  assertEqual(compositionSummary(plan, DEFAULT_MOVIE_OPTIONS).startsWith("タイトル → 写真2枚（各3秒） → 動画1本（各10秒まで）"), true, "構成の説明");
  assertEqual([dateRangeText(items), dateRangeText([items[0]]), dateRangeText([{ kind: "photo" }])], ["2026/11/14〜2026/11/15", "2026/11/14", ""], "日付の幅");
  assertEqual(planMovie([{ kind: "video", duration: 30, limit: 10 }, { kind: "video", duration: 4, limit: 10 }]).segments.map((s) => s.duration), [10, 4], "動画は上限の秒数まで（短い動画はそのまま）");
  const card = renderTitleCard("とても長いタイトルの思い出のライブの日々をまとめた動画", "2026/11/14", MOVIE_STYLES.soft);
  assertEqual([card.width, card.height], [720, 1280], "タイトルの画面（縦長 720×1280）");

  // 入口：既定では出さない（試験中の切り替えを入れた端末だけ）
  const storage = memoryStorage();
  const hidden = openMemoryPlayer({ items, mode: "mixed", storage });
  document.getElementById("mp-settings").click();
  assertEqual(Boolean(document.getElementById("mp-movie")), false, "思い出動画：既定では出さない");
  hidden.close();
  storage.setItem("photoStudioLab.movie", "on");
  const shown = openMemoryPlayer({ items, mode: "mixed", storage });
  document.getElementById("mp-settings").click();
  assertEqual(Boolean(document.getElementById("mp-movie")), true, "思い出動画：試験中の切り替えを入れた端末だけ出す");
  document.getElementById("mp-movie").click();
  await waitFor(() => document.getElementById("mm-movie"));
  // 【v447 movie2】開いたらすぐ、書き出せる端末かを確かめる（試しの書き出しは初めての1回だけ・数秒）。使えない端末には選ぶ画面を出さない
  await waitFor(() => document.getElementById("mm-pick")?.isConnected || document.getElementById("mm-unsupported"), 60000);
  if (document.getElementById("mm-unsupported")) {
    assertEqual([document.getElementById("mp-player"), Boolean(document.getElementById("mm-pick")?.isConnected), Boolean(document.getElementById("mm-slideshow")), document.getElementById("mm-unsupported").textContent.includes("写真と動画の再生・スライドショーは使えます")], [null, false, true, true], "思い出動画（書き出しが使えない環境）：選ぶ画面を出さず、［スライドショーで見る］");
    document.getElementById("mm-slideshow").click();
    await waitFor(() => document.getElementById("mp-player"));
    assertEqual([Boolean(document.getElementById("mp-player")), document.getElementById("mm-movie")], [true, null], "［スライドショーで見る］：思い出動画の画面を閉じて、同じ写真・動画を再生する");
    shown.close?.();
    document.querySelector("#mp-player #mp-close")?.click();
    document.getElementById("mp-player")?.remove();
    return;
  }
  assertEqual([document.getElementById("mp-player"), Boolean(document.getElementById("mm-movie")), document.getElementById("mm-details").open], [null, true, false], "思い出動画：再生を閉じて開く（細かい設定は閉じている）");
  assertEqual(document.querySelectorAll("#mm-pick input:checked").length, 3, "選ぶ：はじめは全部");
  document.querySelectorAll("#mm-pick input").forEach((box) => {
    box.checked = false;
    box.dispatchEvent(new Event("change"));
  });
  assertEqual([document.getElementById("mm-preview").disabled, document.getElementById("mm-make").disabled], [true, true], "何も選ばないと作れない");
  const first = document.querySelector("#mm-pick input");
  first.checked = true;
  first.dispatchEvent(new Event("change"));
  document.getElementById("mm-preview").click();
  await waitFor(() => document.querySelector("#mm-preview-slide canvas"));
  assertEqual([Boolean(document.querySelector("#mm-preview-player")), document.getElementById("mm-preview-count").textContent], [true, "1 / 2"], "プレビュー：おすすめの構成（タイトル→写真）を同じ再生の画面で見る");
  document.getElementById("mm-preview-close").click();
  assertEqual([document.getElementById("mm-preview-player"), Boolean(document.getElementById("mm-movie"))], [null, true], "プレビューを閉じると、思い出動画の画面に戻る");
  document.getElementById("mm-close").click();
  assertEqual(document.getElementById("mm-movie"), null, "思い出動画の画面を閉じる");

  // 実際に作る（WebCodecs がある環境だけ）
  const support = await checkMovieSupport(STORY_MOVIE_SIZE);
  const video = await sampleVideo();
  if (!support.ok || !video) {
    assertEqual(true, true, "思い出動画：この環境では動画を作れないので、作るところは飛ばす");
    return;
  }
  const options = { ...DEFAULT_MOVIE_OPTIONS, photoSeconds: 1, videoLimit: 0.5 };
  const movePlan = planComposition(items, { ...options, titleCard: true });
  movePlan.steps[0].seconds = 1;
  const sources = await sourcesFromComposition(movePlan, options, "テスト");
  const movie = await buildMovie(sources, { width: 720, height: 1280, withAudio: false, loadVideo: (blob) => loadVideoBlob(blob) });
  const check = document.createElement("video");
  const url = URL.createObjectURL(movie.blob);
  check.muted = true;
  check.src = url;
  await new Promise((resolve) => {
    check.onloadedmetadata = resolve;
    check.onerror = resolve;
    setTimeout(resolve, 8000);
  });
  const real = Math.round(check.duration * 10) / 10;
  URL.revokeObjectURL(url);
  assertEqual([movie.blob.type, Math.abs(real - 3.5) < 0.15, check.videoWidth, check.videoHeight, movie.skipped], ["video/mp4", true, 720, 1280, []], `思い出動画：タイトル1秒＋写真1秒×2＋動画0.5秒＝3.5秒の MP4 を作れる（実際 ${real}秒）`);
}

export async function runMemoryPlayerTests() {
  console.log("=== v440 思い出の再生・思い出動画 ===");
  runPureTests();
  await runSlideshowTests();
  await runAutoAdvanceTests();
  await runVideoTests();
  await runMovieTests();
  closeMemoryPlayer();
}
