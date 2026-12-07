// 【2026-12-07 v442 movie-lab】思い出ムービーの試験画面の拡張と、切り離した試験のページ（movie-lab.html）のテスト。
// 試験用の絵（色の四角と番号）と合成の音だけを使う（実在の写真・動画・楽曲は使わない）。
// 確かめること：
//   ・?studiolab=movie-test はその1回だけ開く（切り替えを残さない）。リンクは切り替えを入れたときだけ出す
//   ・切り離した試験のページは main.js・Firebase を読まない。読み込む部品にも IndexedDB を開く処理・外への通信が無い
//   ・途中で落ちたときの印・結果の記録は movieLab.* だけ。［試験の記録を消す］はほかの保存項目に触れない
//   ・判定（OK／確認／NG）・失敗のわけの言葉・自分で選んだファイルの扱い（保存しない・数の上限）
//   ・実際に作る：画質・途中でやめる・動画どうしをつなぐ・長い動画（縮めて）・自分のファイル（WebCodecs がある環境だけ）
import { assertEqual } from "./test-utils.js";
import { applyMovieLabUrlParam, initMovieLabToggle, isMovieLabEnabled, MOVIE_LAB_PAGE } from "../js/photoStudioLab.js";
import {
  openMovieLab,
  closeMovieLab,
  runLabTest,
  probeMovie,
  judgeLabResult,
  errorWords,
  itemsFromFiles,
  markRunning,
  takeInterruptedRun,
  saveResults,
  loadSavedResults,
  clearLabRecords,
  appDataFootprint,
  resultLine,
  labPicture,
  makeToneVideo,
  MOVIE_LAB_TESTS,
  MOVIE_LAB_CHECKLIST,
  MOVIE_LAB_RUNNING_KEY,
  MOVIE_LAB_RESULTS_KEY,
  MOVIE_LAB_FILE_LIMIT,
} from "../js/movieLab.js";
import { startMovieLabPage } from "../js/movieLabPage.js";
import { checkMovieSupport } from "../js/photoStudioMovieExport.js";

// localStorage と同じ形（length・key も持つ）
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
    map,
  };
}

async function runEntryTests() {
  console.log("--- v442 入口：movie-test は1回だけ・リンクは切り替えを入れたときだけ ---");
  const storage = memoryStorage();
  const replaced = [];
  assertEqual(applyMovieLabUrlParam({ search: "?studiolab=movie-test", pathname: "/app/", hash: "#x" }, { replaceState: (_a, _b, url) => replaced.push(url) }, storage), true, "?studiolab=movie-test を読む");
  assertEqual([isMovieLabEnabled(storage), storage.map.size, replaced[0]], [false, 0, "/app/#x"], "movie-test は切り替えを残さない（人から受け取ったリンクで開いても、ふだんの画面に試験中の機能が出続けない）・URL から消す");
  const doc = document.implementation.createHTMLDocument("lab");
  doc.body.innerHTML = '<input id="photo-studio-lab-toggle" type="checkbox"><button id="movie-lab-open" hidden></button><a id="movie-lab-page-link" href="movie-lab.html" hidden></a>';
  let opened = 0;
  initMovieLabToggle(doc, storage, { load: async () => ({ openMovieLab: () => (opened += 1) }) });
  await new Promise((r) => setTimeout(r, 1400));
  assertEqual([opened, doc.getElementById("movie-lab-open").hidden, doc.getElementById("movie-lab-page-link").hidden], [1, true, true], "movie-test：試験画面は1回開く・データ管理の入口とリンクは出さないまま");
  const toggle = doc.getElementById("photo-studio-lab-toggle");
  toggle.checked = true;
  toggle.dispatchEvent(new Event("change"));
  assertEqual([doc.getElementById("movie-lab-page-link").hidden, isMovieLabEnabled(storage)], [false, true], "切り替えを入れると、切り離した試験のページへのリンクも出る");
  applyMovieLabUrlParam({ search: "?studiolab=off", pathname: "/", hash: "" }, { replaceState() {} }, storage);
  assertEqual(isMovieLabEnabled(storage), false, "?studiolab=off で消える");
  assertEqual(MOVIE_LAB_PAGE, "movie-lab.html", "試験のページの名前");
}

// 読み込む部品をたどる（import 文と import("...")）。戻り値：{ path: 本文 }
async function moduleGraph(entry) {
  const seen = new Map();
  const queue = [new URL(entry, location.href).href];
  while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    const text = await (await fetch(url)).text();
    seen.set(url, text);
    const specs = [...text.matchAll(/(?:import\s[^"'`;]*?from\s*|import\s*\(\s*|^import\s*)["']([^"']+)["']/gm)].map((m) => m[1]);
    specs.filter((spec) => spec.startsWith(".")).forEach((spec) => queue.push(new URL(spec, url).href));
    // MUXER_URL のように定数で書いた読み込み
    [...text.matchAll(/["'](\.\.\/vendor\/[^"']+\.mjs)["']/g)].forEach((m) => queue.push(new URL(m[1], url).href));
  }
  return seen;
}

async function runIsolationTests() {
  console.log("--- v442 切り離した試験のページ：通信・保存データに触れない ---");
  // 説明のコメントは除いて、実際に読むものだけを見る
  const html = (await (await fetch("./movie-lab.html")).text()).replace(/<!--[\s\S]*?-->/g, "");
  assertEqual(
    [/main\.js/.test(html), /firebase/i.test(html), /js\/movieLabPage\.js/.test(html), /noindex/.test(html), /https?:\/\//.test(html)],
    [false, false, true, true, false],
    "movie-lab.html：アプリ本体（main.js）・Firebase を読まない・外のアドレスを読まない・検索に出さない",
  );
  const graph = await moduleGraph("./js/movieLabPage.js");
  const files = [...graph.keys()].map((url) => url.replace(/^.*?\/(js|vendor)\//, "$1/"));
  const bad = [...graph.entries()].filter(([, text]) => /firebase|indexedDB\.open|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(text.replace(/\/\/.*$/gm, ""))).map(([url]) => url.replace(/^.*\//, ""));
  assertEqual([files.includes("js/movieLab.js"), files.some((f) => /vendor\/mp4-muxer/.test(f)), files.some((f) => /main\.js|firebase|photoStudioStore/.test(f)), bad], [true, true, false, []], `試験のページが読む部品（${files.length}個）に Firebase・IndexedDB を開く処理・外への通信が無い`);
  // ページとして開く：［×］はアプリへ戻る
  const host = document.createElement("div");
  host.id = "movie-lab-root";
  document.body.append(host);
  const navigated = [];
  const lab = startMovieLabPage(document, { navigate: (url) => navigated.push(url) });
  await lab.ready;
  const page = document.getElementById("movie-lab");
  assertEqual([page.parentElement === host, page.classList.contains("is-page"), page.classList.contains("modal-overlay"), page.getAttribute("role")], [true, true, false, "main"], "ページとして開く（重ねた画面ではない）");
  assertEqual(/クイズ・フレンド・ランキングの通信も、アプリに保存した写真・動画・アルバム・履歴も読み込みません/.test(page.textContent), true, "切り離していることを画面に書いている");
  document.getElementById("movie-lab-close").click();
  assertEqual([navigated, document.getElementById("movie-lab")], [["./"], null], "［×］でアプリへ戻る");
  host.remove();
}

async function runRecordTests() {
  console.log("--- v442 途中で落ちたときの印・結果の記録 ---");
  const storage = memoryStorage({ "equalLoveIntroQuiz.history": "[1,2]", "photoStudioLab.movie": "on", "movieLab.checklist.v1": '{"open":true}' });
  markRunning({ id: "long60", label: "長い動画（1分）" }, storage, 1000);
  assertEqual(JSON.parse(storage.getItem(MOVIE_LAB_RUNNING_KEY)).id, "long60", "作る前に「今どの試験か」を残す");
  const row = takeInterruptedRun(storage);
  assertEqual([row.verdict, row.test, storage.getItem(MOVIE_LAB_RUNNING_KEY), takeInterruptedRun(storage)], ["NG", "長い動画（1分）", null, null], "次に開いたとき：途中で閉じた試験を NG の行にして、印は消す（2回は数えない）");
  saveResults(Array.from({ length: 50 }, (_, i) => ({ test: `t${i}`, ok: true })), storage);
  assertEqual([loadSavedResults(storage).length, loadSavedResults(storage)[0].test], [40, "t10"], "結果は新しい 40 行まで");
  storage.setItem(MOVIE_LAB_RESULTS_KEY, "{壊れた");
  assertEqual(loadSavedResults(storage), [], "壊れた記録でも落ちない");
  const before = await appDataFootprint(storage, null);
  const removed = clearLabRecords(storage);
  assertEqual(
    [removed.sort(), storage.getItem("equalLoveIntroQuiz.history"), storage.getItem("photoStudioLab.movie"), before.keys, (await appDataFootprint(storage, null)).keys],
    [["movieLab.checklist.v1", "movieLab.results.v1"], "[1,2]", "on", 2, 2],
    "［試験の記録を消す］は movieLab.* だけ（アプリの履歴・切り替えはそのまま）",
  );
  // 画面：前回落ちた印があれば、開いたときに知らせる
  const crashed = memoryStorage();
  markRunning({ id: "concat", label: "動画どうしをつなぐ" }, crashed);
  const lab = openMovieLab({ storage: crashed });
  await lab.ready;
  assertEqual(
    [/「動画どうしをつなぐ」の途中で画面が閉じました/.test(document.getElementById("movie-lab-interrupted")?.textContent ?? ""), lab.previous.length, document.querySelectorAll("#movie-lab-previous-list li").length, crashed.getItem(MOVIE_LAB_RUNNING_KEY)],
    [true, 1, 1, null],
    "前回途中で閉じた試験を画面の上に出し、前の結果に NG で残す",
  );
  assertEqual(
    [document.querySelectorAll(".movie-lab-test").length, Boolean(document.getElementById("movie-lab-run-all")), document.querySelectorAll("#movie-lab-checklist li").length, document.getElementById("movie-lab-one-by-one").open, document.getElementById("movie-lab-own").open],
    [MOVIE_LAB_TESTS.length, true, MOVIE_LAB_CHECKLIST.length, false, false],
    "主な操作は［全部を順番に試す］1つ。1つずつ・自分のファイルはたたんでおく",
  );
  assertEqual(/SNS|投稿/.test(document.getElementById("movie-lab").textContent), false, "外部への共有を勧めない");
  document.getElementById("movie-lab-clear").click();
  assertEqual([lab.previous.length, crashed.length], [0, 0], "画面の［試験の記録を消す］");
  lab.close();
}

async function runJudgeTests() {
  console.log("--- v442 判定・わけの言葉・選んだファイル ---");
  const ok = { ok: true, method: "WebCodecs", expected: 10, duration: 10.03, audio: false };
  assertEqual(judgeLabResult("wc-photos", ok).verdict, "OK", "長さが 0.25秒以内なら OK");
  assertEqual(judgeLabResult("wc-photos", { ...ok, duration: 10.6 }).verdict, "NG", "WebCodecs で長さがずれたら NG");
  assertEqual(judgeLabResult("mr-photos", { ...ok, method: "MediaRecorder（video/mp4）", duration: 11.2 }).verdict, "確認", "録る方式は長さがずれても「確認」（ずれやすい方式）");
  assertEqual(judgeLabResult("tone", { ...ok, expected: 6, duration: 6 }).verdict, "確認", "音つきの試験で音が入らない（AAC を作れない端末）は「確認」");
  assertEqual(/目と耳で/.test(judgeLabResult("tone", { ...ok, expected: 6, duration: 6, audio: true }).reason), true, "目と耳で確かめることを書く");
  assertEqual(
    [judgeLabResult("quality", { ...ok, quality: { ok: true, min: 41, average: 44 } }).verdict, judgeLabResult("quality", { ...ok, quality: { ok: true, min: 27, average: 30 } }).verdict, judgeLabResult("quality", { ...ok, quality: { ok: true, min: 20, average: 22 } }).verdict],
    ["OK", "確認", "NG"],
    "画質：30dB 以上 OK・25〜30 確認・25 未満 NG",
  );
  assertEqual([judgeLabResult("cancel", { cancelled: true, stopMs: 300 }).verdict, judgeLabResult("cancel", { cancelled: true, stopMs: 5000 }).verdict, judgeLabResult("cancel", { cancelled: false }).verdict], ["OK", "NG", "確認"], "途中でやめる：2秒以内に止まれば OK");
  assertEqual(judgeLabResult("wc-photos", { ok: false, error: "no-webcodecs" }).reason, "動画を作る仕組み（WebCodecs）が無い（no-webcodecs）", "失敗のわけを言葉にする（記号も残す）");
  assertEqual(errorWords("stalled: x").startsWith("途中で止まった"), true, "止まった");
  assertEqual(/9\.02秒/.test(resultLine({ test: "t", ok: true, verdict: "OK", method: "WebCodecs", expected: 9.024, duration: 9.03, size: 1048576, video: "720×1280", ms: 1000 })), true, "予定の長さは小数2けたまで");
  const file = (name, type) => new File([new Uint8Array(4)], name, { type, lastModified: new Date(2026, 10, 14, 12).getTime() });
  const items = itemsFromFiles([file("a.jpg", "image/jpeg"), file("b.mp4", "video/mp4"), file("c.txt", "text/plain"), file("d.heic", "")]);
  assertEqual(items.map((item) => [item.kind, item.date]), [["photo", "2026-11-14"], ["video", "2026-11-14"]], "選んだファイル：写真・動画だけ・日付はファイルの日付");
  assertEqual(itemsFromFiles(Array.from({ length: 40 }, (_, i) => file(`${i}.jpg`, "image/jpeg"))).length, MOVIE_LAB_FILE_LIMIT, `選べるのは ${MOVIE_LAB_FILE_LIMIT} 個まで（メモリーを守る）`);
  assertEqual((await items[0].loadBlob()).name, "a.jpg", "選んだファイルはそのまま読むだけ（どこにも保存しない）");
}

async function runBuildTests() {
  console.log("--- v442 実際に作る（画質・途中でやめる・つなぐ・長い・自分のファイル） ---");
  const support = await checkMovieSupport();
  if (!support.ok) {
    console.log("（この環境には WebCodecs の H.264 が無いので、作る試験は飛ばします）");
    const lab = openMovieLab({ storage: memoryStorage() });
    await lab.ready;
    const rows = await lab.runTests(["wc-photos", "cancel"]);
    assertEqual([rows.map((row) => row.verdict), /動画を作る仕組み（WebCodecs・MediaRecorder）がありません|NG/.test(document.getElementById("movie-lab-status").textContent)], [["NG", "NG"], true], "使えない端末：NG と理由を出して最後まで進む（落ちない）");
    lab.close();
    return;
  }
  const quality = await runLabTest("quality");
  assertEqual([quality.quality.ok, quality.quality.min >= 30, quality.quality.scores.length], [true, true, 5], `画質：元の絵との差（平均 ${quality.quality.average}dB・最低 ${quality.quality.min}dB）`);
  const cancel = await runLabTest("cancel", { scale: 0.4 });
  assertEqual([cancel.cancelled, cancel.stopMs !== null && cancel.stopMs < 2000, cancel.blob], [true, true, null], `途中でやめる：${cancel.stopMs}ms で止まる・動画を残さない`);
  const outer = new AbortController();
  const stopped = runLabTest("long60", { signal: outer.signal, scale: 0.5 }).catch((error) => error);
  setTimeout(() => outer.abort(), 400);
  assertEqual((await stopped)?.code, "aborted", "画面の［やめる］で長い動画も止まる");
  const concat = await runLabTest("concat");
  const concatProbe = await probeMovie(concat.blob);
  assertEqual([Math.abs(concatProbe.duration - 9) < 0.3, concat.skipped.length, concat.audio === Boolean(support.audioCodec)], [true, 0, true], `動画どうしをつなぐ：3本×3秒＝${concatProbe.duration}秒（音 ${concat.audio ? "あり" : "なし"}・${Math.round(concat.ms / 100) / 10}秒かかった）`);
  const long = await runLabTest("long60", { scale: 0.1 });
  const longProbe = await probeMovie(long.blob);
  assertEqual(Math.abs(longProbe.duration - 6) < 0.25, true, `長い動画（縮めて 6秒）：${longProbe.duration}秒`);
  // 自分のファイル（ここでは試験の絵と合成の動画を File にしたもの）
  const jpeg = await new Promise((resolve) => labPicture(0, { width: 600, height: 800 }).toBlob(resolve, "image/jpeg", 0.85));
  const tone = await makeToneVideo({ seconds: 2 });
  const files = [new File([jpeg], "p.jpg", { type: "image/jpeg" }), new File([tone.blob], "v.mp4", { type: "video/mp4" })];
  const own = await runLabTest("files", { files });
  const ownProbe = await probeMovie(own.blob);
  assertEqual([ownProbe.playable, Math.abs(ownProbe.duration - own.expected) < 0.3, own.expected > 6], [true, true, true], `自分の写真・動画で試す：タイトル＋写真＋動画＝${ownProbe.duration}秒`);
  let empty = null;
  try {
    await runLabTest("files", { files: [] });
  } catch (error) {
    empty = error.code;
  }
  assertEqual(empty, "empty", "何も選ばないときは作らない");
  // 画面から：［全部を順番に試す］と同じ流れ（2つだけ）→ 判定の表・アプリのデータの数は変わらない
  const storage = memoryStorage({ "equalLoveIntroQuiz.history": "[]" });
  const lab = openMovieLab({ storage });
  await lab.ready;
  const rows = await lab.runTests(["wc-photos", "cancel"]);
  assertEqual(
    [rows.map((row) => row.verdict), document.querySelectorAll("#movie-lab-judge tr").length, document.getElementById("movie-lab-judge-table").hidden, /変わっていません/.test(document.getElementById("movie-lab-footprint").textContent), storage.getItem(MOVIE_LAB_RUNNING_KEY), loadSavedResults(storage).length],
    [["OK", "OK"], 2, false, true, null, 2],
    "画面から続けて試す：判定の表・アプリのデータは変わらない・終われば「今どの試験か」の印は消え、結果は残る",
  );
  lab.close();
  closeMovieLab();
}

export async function runMovieLabV442Tests() {
  console.log("=== v442 movie-lab：試験画面の拡張・切り離した試験のページ ===");
  await runEntryTests();
  await runIsolationTests();
  await runRecordTests();
  await runJudgeTests();
  await runBuildTests();
}
