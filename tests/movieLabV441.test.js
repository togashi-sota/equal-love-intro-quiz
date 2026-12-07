// 【2026-12-07 v441 photo-perf-video】思い出ムービーの試験画面（js/movieLab.js）と入口（js/photoStudioLab.js）のテスト。
// 試験用の絵（色の四角と番号）と合成の音だけを使う（実在の写真・動画・楽曲は使わない）。
// 確かめること：入口は試験中の切り替えを入れたときだけ・?studiolab=movie-test・この端末でできることの表・チェックリストを覚える・
// 実際に MP4 を作って長さを測る（WebCodecs がある環境だけ）・閉じたら片づく・アプリのデータ（写真・アルバム）に触れない
import { assertEqual } from "./test-utils.js";
import { applyMovieLabUrlParam, initMovieLabToggle, isMovieLabEnabled } from "../js/photoStudioLab.js";
import { openMovieLab, closeMovieLab, collectCapabilities, browserName, loadChecklist, MOVIE_LAB_CHECKLIST, MOVIE_LAB_CHECKLIST_KEY, MOVIE_LAB_TESTS, runLabTest, probeMovie, makeToneVideo, recordWithMediaRecorder } from "../js/movieLab.js";
import { checkMovieSupport } from "../js/photoStudioMovieExport.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

async function runEntryTests() {
  console.log("--- v441 試験画面の入口 ---");
  const storage = memoryStorage();
  const replaced = [];
  const hist = { replaceState: (_a, _b, url) => replaced.push(url) };
  // 【v442】movie-test は切り替えを残さなくなったので、先に ?studiolab=movie で切り替えを入れてから試す
  applyMovieLabUrlParam({ search: "?studiolab=movie", pathname: "/app/", hash: "" }, { replaceState() {} }, storage);
  assertEqual(applyMovieLabUrlParam({ search: "?studiolab=movie-test&x=1", pathname: "/app/", hash: "" }, hist, storage), true, "?studiolab=movie-test を読む");
  assertEqual([isMovieLabEnabled(storage), replaced[0]], [true, "/app/?x=1"], "試験中の機能（?studiolab=movie で入れたもの）はそのまま・URL から studiolab だけ消す");
  const doc = document.implementation.createHTMLDocument("lab");
  doc.body.innerHTML = '<input id="photo-studio-lab-toggle" type="checkbox"><button id="movie-lab-open" hidden></button>';
  let opened = 0;
  const load = async () => ({ openMovieLab: () => (opened += 1) });
  initMovieLabToggle(doc, storage, { load });
  const button = doc.getElementById("movie-lab-open");
  assertEqual([doc.getElementById("photo-studio-lab-toggle").checked, button.hidden], [true, false], "切り替えが入っているときだけ［試験画面］を出す");
  await new Promise((r) => setTimeout(r, 1400));
  assertEqual(opened, 1, "?studiolab=movie-test のときは、起動のあとに試験画面を開く（1回だけ）");
  button.click();
  await new Promise((r) => setTimeout(r, 30));
  assertEqual(opened, 2, "［試験画面］を押すと開く");
  const toggle = doc.getElementById("photo-studio-lab-toggle");
  toggle.checked = false;
  toggle.dispatchEvent(new Event("change"));
  assertEqual([button.hidden, isMovieLabEnabled(storage)], [true, false], "切り替えを外すと［試験画面］も隠れる");
  const plain = memoryStorage();
  const doc2 = document.implementation.createHTMLDocument("lab2");
  doc2.body.innerHTML = '<input id="photo-studio-lab-toggle" type="checkbox"><button id="movie-lab-open" hidden></button>';
  initMovieLabToggle(doc2, plain, { load });
  await new Promise((r) => setTimeout(r, 1400));
  assertEqual([doc2.getElementById("movie-lab-open").hidden, opened], [true, 2], "ふつうの利用者（切り替えなし）には出さない・勝手に開かない");
}

async function runCapabilityTests() {
  console.log("--- v441 この端末でできること ---");
  const rows = await collectCapabilities();
  const ids = rows.map((row) => row.id);
  assertEqual(["video-encoder", "audio-encoder", "media-recorder", "canvas-stream", "share-video", "storage", "browser"].every((id) => ids.includes(id)), true, "映像・音・録る方式・共有・空き・ブラウザを調べる");
  const bare = await collectCapabilities({ navigator: {}, File, HTMLCanvasElement: undefined, HTMLVideoElement: undefined, matchMedia: () => ({ matches: false }) });
  const pick = (list, id) => list.find((row) => row.id === id)?.ok;
  assertEqual([pick(bare, "video-encoder"), pick(bare, "audio-encoder"), pick(bare, "media-recorder"), pick(bare, "share-video")], [false, false, false, false], "何も無い端末：×と出す（例外にしない）");
  assertEqual(
    [browserName("Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"), browserName("Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36"), browserName("x Edg/158.0")],
    ["iPhone / iPad（iOS 26.1・Safari 26.1）", "Android・Chrome 131", "Edge 158"],
    "ブラウザの名前と版だけを出す（端末の細かい情報は出さない）",
  );
}

async function runScreenTests() {
  console.log("--- v441 試験画面 ---");
  const storage = memoryStorage();
  const before = await indexedDB.databases?.().catch(() => null);
  const lab = openMovieLab({ storage });
  await lab.ready;
  const overlay = document.getElementById("movie-lab");
  assertEqual(
    [Boolean(overlay), document.querySelectorAll("#movie-lab-caps tr").length > 6, document.querySelectorAll("#movie-lab-checklist li").length, document.querySelectorAll(".movie-lab-test").length],
    [true, true, MOVIE_LAB_CHECKLIST.length, MOVIE_LAB_TESTS.length],
    "開くと、できることの表・試す（6つ）・チェックリストが出る",
  );
  assertEqual(/楽曲|アプリの楽曲/.test(overlay.textContent) && /あなたの写真・動画・アルバムは使いません/.test(overlay.textContent), true, "利用者の写真を使わない・楽曲を入れないことを書いている");
  assertEqual(/SNS|投稿/.test(overlay.textContent), false, "外部への共有を勧めない");
  document.getElementById("movie-lab-check-open").click();
  assertEqual(loadChecklist(storage), { open: true }, "チェックリストの印をこの端末に覚える");
  assertEqual(JSON.parse(storage.getItem(MOVIE_LAB_CHECKLIST_KEY)).open, true, "覚えるのは印だけ");
  lab.close();
  assertEqual(document.getElementById("movie-lab"), null, "閉じると消える");
  const after = await indexedDB.databases?.().catch(() => null);
  assertEqual(before && after ? after.length === before.length : true, true, "アプリのデータ（IndexedDB）を作らない・変えない");
}

async function runBuildTests() {
  console.log("--- v441 試験画面：実際に作る ---");
  const support = await checkMovieSupport();
  if (!support.ok) {
    console.log("（この環境には WebCodecs の H.264 が無いので、作る試験は飛ばします）");
    const lab = openMovieLab({ storage: memoryStorage() });
    await lab.ready;
    await lab.run("wc-photos");
    assertEqual(/使えません/.test(document.getElementById("movie-lab-status").textContent), true, "使えない端末：「この端末では使えません」と出す（落ちない）");
    lab.close();
    return;
  }
  const photos = await runLabTest("wc-photos");
  const probe = await probeMovie(photos.blob);
  assertEqual([photos.blob.type, Math.abs(probe.duration - 10) < 0.2, probe.width, probe.height], ["video/mp4", true, 720, 1280], `写真だけ（WebCodecs）：10秒の MP4（実際 ${probe.duration}秒・${Math.round(photos.ms)}ms）`);
  const tone = await makeToneVideo({ seconds: 2 });
  const toneProbe = await probeMovie(tone.blob);
  assertEqual(Math.abs(toneProbe.duration - 2) < 0.2, true, `合成の音つき動画（音 ${tone.audio ? "あり" : "なし"}・${toneProbe.duration}秒）`);
  const mixed = await runLabTest("mixed");
  const mixedProbe = await probeMovie(mixed.blob);
  assertEqual([Math.abs(mixedProbe.duration - mixed.expected) < 0.25, mixed.expected >= 9], [true, true], `写真と動画を混ぜる：予定 ${mixed.expected}秒・実際 ${mixedProbe.duration}秒・音 ${mixed.audio ? "あり" : "なし"}`);
  // 画面から：作る → 結果の行・プレビュー・保存ボタン
  const lab = openMovieLab({ storage: memoryStorage() });
  await lab.ready;
  await lab.run("styled");
  assertEqual(
    [lab.results.length, lab.results[0].ok, Boolean(document.getElementById("movie-lab-preview")), Boolean(document.getElementById("movie-lab-save")), document.querySelectorAll("#movie-lab-log li").length],
    [1, true, true, true, 1],
    "画面から作ると：結果の行・プレビュー・［端末に保存］が出る（保存は押したときだけ）",
  );
  assertEqual(/null/.test(document.getElementById("movie-lab-preview").parentElement.textContent), false, "プレビューの下に「null」という文字が出ない");
  lab.close();
  // MediaRecorder（録る方式）：実時間で 1秒。ヘッドレスでは空になる環境があるので、落ちないことだけを見る
  try {
    const recorded = await recordWithMediaRecorder({ count: 2, secondsEach: 0.5 });
    assertEqual([recorded.expected, recorded.blob instanceof Blob], [1, true], `録る方式：1秒録る（${recorded.mimeType}・${recorded.blob.size}バイト）`);
  } catch (error) {
    assertEqual(error.code, "no-recorder", "録る方式が無い端末：理由つきで止まる");
  }
  closeMovieLab();
}

export async function runMovieLabV441Tests() {
  console.log("=== v441 思い出ムービーの試験画面 ===");
  await runEntryTests();
  await runCapabilityTests();
  await runScreenTests();
  await runBuildTests();
}
