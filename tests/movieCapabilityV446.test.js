// 【v446 movie】「動画を作る」が、この端末で本当に使えるかの判定（js/movieCapability.js）と、作り方の選び方（buildMovieAuto）のテスト。
// 試験用の合成の絵と音だけを使う（実在の写真・動画・楽曲は使わない）。
// 確かめること：
//   ・判定の目安（コマ落ち・長さ・向き・音ずれ・やめる・再生）・覚えた結果（版・ブラウザが変わったらやり直す・落ちた印）
//   ・Mediabunny が失敗したら、今までの方式は「正しく作れると確かめたとき」だけ使う。どちらもだめなら書き出しだけ止める
//   ・メモリー不足・やめたときは作り直さない。使えない端末でもほかの機能（写真・アルバム・スライドショー）は読み込める
//   ・曲（アプリの音源）を動画に入れる道が無い。ライセンスの表示（MPL-2.0 のソースの入手先）
//   ・実際に作る（WebCodecs がある環境だけ）：試しの書き出しで両方の作り方が正しく作れる・メモリー不足のまね
import { assertEqual } from "./test-utils.js";
import {
  PHOTO_MOVIE_CHECK_KEY,
  MOVIE_CHECK_VERSION,
  MOVIE_CHECK_MAX_AGE_MS,
  CHECK_SIZE,
  readMovieCheck,
  forgetMovieCheck,
  movieCheckStamp,
  ensureMovieChecks,
  pickMovieEngine,
  judgeMovieCheck,
  checkSummaryLines,
  movieResourceGuide,
  runEngineCheck,
  inspectContainer,
  inspectPlayback,
  quickMovieCapabilities,
  makeCheckClip,
} from "../js/movieCapability.js";
import { buildMovieAuto, openMovieExportPanel, movieErrorText, isMemoryError, asMovieError, MovieExportError, STORY_MOVIE_SIZE } from "../js/photoStudioMovieExport.js";

// 触った名前を数える保存場所（ほかの名前を読まないことを確かめる）
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const touched = new Set();
  return {
    touched,
    getItem: (key) => (touched.add(key), map.has(key) ? map.get(key) : null),
    setItem: (key, value) => (touched.add(key), map.set(key, String(value))),
    removeItem: (key) => (touched.add(key), map.delete(key)),
    get raw() {
      return map;
    },
  };
}

const ENV = { navigator: { userAgent: "TestBrowser/1.0" } };
const GOOD_FEATURES = { photo: true, video: true, mix: true, orientation: true, frames: true, length: true, audio: true, audioSync: true, cancel: true, playback: true };
const okRow = (audio = true) => ({ ok: true, audio, features: GOOD_FEATURES, reasons: [], at: Date.now() });
const ngRow = (reason = "check-failed", reasons = ["コマが抜ける（40/60コマ）"]) => ({ ok: false, audio: false, reason, features: {}, reasons, at: Date.now() });

// よい測定（試しの書き出しが正しくできたとき）
function goodMeasures() {
  const red = { r: 224, g: 0, b: 0 };
  const blue = { r: 0, g: 0, b: 224 };
  const green = { r: 0, g: 192, b: 64 };
  return {
    playback: { playable: true, advanced: true, width: 360, height: 640, duration: 2.0, photo: { center: green, left: green, right: green, top: green, bottom: green }, clip: { center: red, left: blue, right: red, top: blue, bottom: blue } },
    container: { videoTrack: true, packets: 60, duration: 2.0, width: 360, height: 640, audioTrack: true },
    beep: { onset: 1.41, peak: 0.5 },
    cancel: { ok: true, ms: 40 },
    audioExpected: true,
  };
}

function runJudgeTests() {
  console.log("--- v446 movie：試しの書き出しの判定 ---");
  const good = judgeMovieCheck(goodMeasures());
  assertEqual([good.ok, good.audio, good.reasons], [true, true, []], "よい結果：使える・音も入れられる");
  const drop = goodMeasures();
  drop.container.packets = 54;
  const dropped = judgeMovieCheck(drop);
  assertEqual([dropped.ok, dropped.features.frames, dropped.reasons.some((text) => text.includes("54/60"))], [false, false, true], "コマ落ち（54/60 = 90%）は使えない（v444 の「抜け ≤5% まで」より厳しい 95%）");
  const fewDrop = goodMeasures();
  fewDrop.container.packets = 58;
  assertEqual(judgeMovieCheck(fewDrop).ok, true, "2コマ抜け（各区切りのはじめのコマが入らない今までの方式）は使える");
  const rotated = goodMeasures();
  rotated.playback.clip = { ...rotated.playback.clip, left: { r: 0, g: 0, b: 0 }, right: { r: 0, g: 0, b: 0 }, top: { r: 224, g: 0, b: 0 }, bottom: { r: 0, g: 0, b: 224 } };
  const wrongTurn = judgeMovieCheck(rotated);
  assertEqual([wrongTurn.ok, wrongTurn.features.video, wrongTurn.features.orientation], [false, true, false], "縦向きの動画を回さずに入れた（上下が赤と青）→ 向きが違うので使えない");
  const late = goodMeasures();
  late.beep.onset = 1.55;
  const lateAudio = judgeMovieCheck(late);
  assertEqual([lateAudio.ok, lateAudio.audio, lateAudio.features.audioSync], [true, false, false], "音ずれ（+150ms）：映像は使える・音は入れない");
  const noAudio = goodMeasures();
  noAudio.audioExpected = false;
  noAudio.beep = null;
  assertEqual([judgeMovieCheck(noAudio).ok, judgeMovieCheck(noAudio).audio], [true, false], "音を作れない端末：映像だけ使える");
  const slow = goodMeasures();
  slow.cancel = { ok: true, ms: 6000 };
  assertEqual([judgeMovieCheck(slow).ok, judgeMovieCheck(slow).features.cancel], [false, false], "やめてから 6秒止まらない → 使えない");
  const bitSlow = goodMeasures();
  bitSlow.cancel = { ok: true, ms: 3000 };
  assertEqual([judgeMovieCheck(bitSlow).ok, judgeMovieCheck(bitSlow).features.cancel], [true, false], "やめてから 3秒（混んだ端末）：使えるが、結果の行に × を出す");
  const never = goodMeasures();
  never.cancel = { ok: false, ms: null };
  assertEqual(judgeMovieCheck(never).ok, false, "やめても最後まで作ってしまう → 使えない");
  const longer = goodMeasures();
  longer.container.duration = 2.4;
  assertEqual([judgeMovieCheck(longer).ok, judgeMovieCheck(longer).features.length], [false, false], "長さが 0.4秒ずれる → 使えない");
  const unplayable = goodMeasures();
  unplayable.playback = { playable: false };
  assertEqual([judgeMovieCheck(unplayable).ok, judgeMovieCheck(unplayable).features.playback], [false, false], "できた動画を再生できない → 使えない");
  const noReader = goodMeasures();
  noReader.container = null;
  assertEqual([judgeMovieCheck(noReader).ok, judgeMovieCheck(noReader).features.frames], [true, null], "入れ物を読む部品が無いとき：コマの数は「分からない」（再生と長さで判定）");
  const noPhoto = goodMeasures();
  noPhoto.playback.photo.center = { r: 26, g: 11, b: 36 };
  assertEqual(judgeMovieCheck(noPhoto).features.photo, false, "写真の区切りが背景の色だけ → 写真が入っていない");
  const lines = checkSummaryLines({ engines: { mediabunny: { ...okRow(), features: good.features }, current: ngRow("crashed") } });
  assertEqual([lines.length, lines[0].includes("Mediabunny") && lines[0].includes("使える"), lines[0].includes("コマ落ちなし○"), lines[1].includes("途中で止まった")], [2, true, true, true], "画面の短い行（作り方ごと・機能ごとに ○×）");
}

function runRecordTests() {
  console.log("--- v446 movie：結果を端末に覚える（版が変わったらやり直す） ---");
  const now = 1_800_000_000_000;
  const stamp = movieCheckStamp(ENV);
  assertEqual([stamp.startsWith(`${MOVIE_CHECK_VERSION}|`), stamp.includes("1.66.5"), stamp.includes("5.2.2"), stamp.includes("TestBrowser/1.0")], [true, true, true, true], "印：確かめ方の版・部品の版・ブラウザ");
  const saved = (extra = {}) => JSON.stringify({ stamp, at: now - 1000, engines: { mediabunny: okRow() }, ...extra });
  assertEqual(Boolean(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: saved() }), ENV, now).engines.mediabunny?.ok), true, "同じ版・同じブラウザ：覚えた結果を使う");
  const otherBrowser = { navigator: { userAgent: "TestBrowser/2.0" } };
  assertEqual(Object.keys(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: saved() }), otherBrowser, now).engines), [], "ブラウザが新しくなった：やり直す");
  assertEqual(Object.keys(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: JSON.stringify({ stamp: stamp.replace(/^\d+/, "0"), at: now, engines: { mediabunny: okRow() } }) }), ENV, now).engines), [], "確かめ方の版が違う：やり直す");
  assertEqual(Object.keys(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: saved({ at: now - MOVIE_CHECK_MAX_AGE_MS - 1 }) }), ENV, now).engines), [], "30日たった：やり直す");
  assertEqual(Object.keys(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: "{壊れた" }), ENV, now).engines), [], "壊れた値：やり直す（例外を出さない）");
  const crashed = readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: saved({ running: "current", runningAt: now - 5000 }) }), ENV, now);
  assertEqual([crashed.engines.mediabunny.ok, crashed.engines.current.ok, crashed.engines.current.reason], [true, false, "crashed"], "試しの書き出しの途中で落ちた印 → その作り方は使えない（同じことをくり返さない）");
  const storage = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: saved(), "introQuiz.history.v1": "[1,2,3]" });
  forgetMovieCheck(storage);
  assertEqual([storage.raw.has(PHOTO_MOVIE_CHECK_KEY), storage.raw.get("introQuiz.history.v1"), [...storage.touched]], [false, "[1,2,3]", [PHOTO_MOVIE_CHECK_KEY]], "［もう一度確かめる］：この1つの値だけを消す（ほかの名前を読まない）");
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => { throw new Error("denied"); } };
  assertEqual(Object.keys(readMovieCheck(broken, ENV, now).engines), [], "保存できない端末でも例外を出さない");
}

async function runEnsureTests() {
  console.log("--- v446 movie：確かめる順と、覚えた結果の使い方 ---");
  const storage = memoryStorage({ "photoStudioLab.movie": "on" });
  const calls = [];
  let markerDuringRun = null;
  const run = async (engine) => {
    calls.push(engine);
    markerDuringRun = JSON.parse(storage.raw.get(PHOTO_MOVIE_CHECK_KEY)).running;
    return { ok: true, audio: true, features: GOOD_FEATURES, reasons: [] };
  };
  const first = await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage, run });
  assertEqual([calls, markerDuringRun, first.engines.mediabunny.ok, "current" in first.engines], [["mediabunny"], "mediabunny", true, false], "初めて：Mediabunny だけ確かめる（使えたので、今までの方式は確かめない）・確かめている間は「途中」の印");
  assertEqual(JSON.parse(storage.raw.get(PHOTO_MOVIE_CHECK_KEY)).running, undefined, "確かめ終わったら「途中」の印を消す");
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage, run });
  assertEqual(calls.length, 1, "2回目：覚えた結果を使う（試しの書き出しをしない）");
  assertEqual([...storage.touched].sort(), [PHOTO_MOVIE_CHECK_KEY], "触る localStorage の名前は1つだけ");
  const storage2 = memoryStorage();
  const calls2 = [];
  const rec2 = await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage: storage2, run: async (engine) => (calls2.push(engine), engine === "mediabunny" ? { ok: false, reason: "check-failed", reasons: ["コマが抜ける"] } : { ok: true, audio: false, features: {} }) });
  assertEqual([calls2, rec2.engines.mediabunny.ok, rec2.engines.current.ok], [["mediabunny", "current"], false, true], "Mediabunny が使えない → 今までの方式を確かめる");

  console.log("--- v446 movie：作り方を選ぶ ---");
  assertEqual(pickMovieEngine({ engines: { mediabunny: okRow(true) } }), { primary: "mediabunny", audio: true, reason: null }, "Mediabunny が正しく作れる → Mediabunny");
  assertEqual(pickMovieEngine({ engines: { mediabunny: ngRow(), current: okRow(false) } }).primary, "current", "Mediabunny がだめ・今までの方式は正しく作れる → 今までの方式");
  const none = pickMovieEngine({ engines: { mediabunny: ngRow(), current: ngRow() } });
  assertEqual([none.primary, none.reason.includes("コマが抜ける")], [null, true], "どちらもだめ → 作らない（短い理由）");
  assertEqual(pickMovieEngine({ engines: { mediabunny: okRow(), current: ngRow() } }, { forceCurrent: true }).primary, null, "?engine=current でも、今までの方式が正しく作れないなら作らない");
  assertEqual(pickMovieEngine({ engines: { current: ngRow("crashed") } }, { forceCurrent: true }).reason.includes("メモリー"), true, "落ちた印のときの理由");
}

// buildMovieAuto のための作り方の代わり
function fakeCapability(engines) {
  const record = { stamp: "x", at: Date.now(), engines: { ...engines } };
  const checks = [];
  return {
    checks,
    ensureMovieChecks: async (order, { firstOk = true } = {}) => {
      checks.push([...order, firstOk]);
      return { ...record, engines: { ...record.engines } };
    },
    pickMovieEngine,
  };
}

async function runAutoTests() {
  console.log("--- v446 movie：Mediabunny が失敗したときの代わり（確かめたときだけ） ---");
  const made = (engine) => async (sources, options) => ({ blob: new Blob(["x"]), duration: 1, audio: Boolean(options.withAudio), frames: 30, skipped: [], clipped: false, by: engine });
  const fail = (error) => async () => {
    throw error;
  };
  const env = { location: { search: "" } };
  const used = [];
  const track = (engine, fn) => async (...args) => (used.push(engine), fn(...args));
  let movie = await buildMovieAuto([], { env, withAudio: true, capability: fakeCapability({ mediabunny: okRow(true) }), engines: { mediabunny: track("mediabunny", made("mediabunny")), current: track("current", made("current")) } });
  assertEqual([movie.engine, movie.audio, used], ["mediabunny", true, ["mediabunny"]], "Mediabunny が正しく作れる：Mediabunny で作る");
  used.length = 0;
  movie = await buildMovieAuto([], { env, withAudio: true, capability: fakeCapability({ mediabunny: okRow(false) }), engines: { mediabunny: made("mediabunny"), current: made("current") } });
  assertEqual(movie.audio, false, "音が正しく入ると確かめていない作り方では、音を入れない");
  const verified = fakeCapability({ mediabunny: okRow(), current: okRow() });
  movie = await buildMovieAuto([], { env, capability: verified, engines: { mediabunny: track("mediabunny", fail(new MovieExportError("encode", "x"))), current: track("current", made("current")) } });
  assertEqual([movie.engine, movie.fellBack, used], ["current", true, ["mediabunny", "current"]], "Mediabunny が途中で失敗・今までの方式は確かめ済み → 今までの方式で作り直す（そう知らせる）");
  used.length = 0;
  let code = "";
  try {
    await buildMovieAuto([], { env, capability: fakeCapability({ mediabunny: okRow(), current: ngRow() }), engines: { mediabunny: track("mediabunny", fail(new MovieExportError("encode", "x"))), current: track("current", made("current")) } });
  } catch (error) {
    code = error.code;
  }
  assertEqual([code, used], ["encode", ["mediabunny"]], "今までの方式が正しく作れないと分かっている → 代わりに使わない（失敗を知らせる）");
  for (const [error, expected, label] of [
    [new MovieExportError("aborted"), "aborted", "やめた"],
    [new DOMException("simulated", "QuotaExceededError"), "memory", "メモリー不足（QuotaExceededError）"],
    [new RangeError("Array buffer allocation failed"), "memory", "メモリー不足（RangeError）"],
    [new MovieExportError("timeout"), "timeout", "時間切れ"],
  ]) {
    used.length = 0;
    code = "";
    try {
      await buildMovieAuto([], { env, capability: fakeCapability({ mediabunny: okRow(), current: okRow() }), engines: { mediabunny: track("mediabunny", fail(error)), current: track("current", made("current")) } });
    } catch (thrown) {
      code = thrown.code;
    }
    assertEqual([code, used], [expected, ["mediabunny"]], `${label}：作り直さない（同じ失敗をくり返さない）`);
  }
  used.length = 0;
  code = "";
  let message = "";
  try {
    await buildMovieAuto([], { env, capability: fakeCapability({ mediabunny: ngRow(), current: ngRow() }), engines: { mediabunny: track("mediabunny", made("mediabunny")), current: track("current", made("current")) } });
  } catch (thrown) {
    code = thrown.code;
    message = movieErrorText(thrown);
  }
  assertEqual([code, used, message.includes("ほかの機能はそのまま")], ["unverified", [], true], "どちらも正しく作れない：作らない・ほかの機能はそのまま使えると知らせる");
  const forced = fakeCapability({ mediabunny: okRow(), current: okRow() });
  movie = await buildMovieAuto([], { env: { location: { search: "?engine=current" } }, capability: forced, engines: { mediabunny: made("mediabunny"), current: made("current") } });
  assertEqual([movie.engine, forced.checks[0].slice(0, -1)], ["current", ["current"]], "?engine=current：今までの方式だけを確かめて使う");
  assertEqual([isMemoryError(new DOMException("x", "QuotaExceededError")), isMemoryError(new Error("decode failed")), asMovieError(new Error("Out of memory")).code, movieErrorText({ code: "memory" }).includes("短く")], [true, false, "memory", true], "メモリー不足の見分けと文");
}

// 画面：部品はある（H.264 を作れる）が、試しの書き出しでどちらもだめな端末
function fakeEncoderEnv() {
  const VideoEncoder = Object.assign(function () {}, { isConfigSupported: async () => ({ supported: true }) });
  return { VideoEncoder, VideoFrame: function () {}, location: { search: "" }, navigator: {} };
}

async function runPanelTests() {
  console.log("--- v446 movie：作る画面（使えない端末・使える端末・試験中の表示） ---");
  const slot = document.createElement("div");
  document.body.append(slot);
  const panelCapability = (engines) => ({ ...fakeCapability(engines), forgetMovieCheck: () => {}, movieResourceGuide: async () => ({ bytes: 1, warnings: [] }), checkSummaryLines, ENGINE_LABELS: { mediabunny: "Mediabunny 1.66.5", current: "今までの方式" }, MUXER_VERSION: "5.2.2" });
  let result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, env: fakeEncoderEnv(), capability: panelCapability({ mediabunny: ngRow(), current: ngRow() }), getSources: async () => [] });
  assertEqual(
    [result.supported, Boolean(slot.querySelector("#ps-movie-unsupported")), Boolean(slot.querySelector("#ps-movie-make")), Boolean(slot.querySelector("#ps-movie-recheck")), slot.textContent.includes("コマが抜ける"), slot.textContent.includes("写真と動画の再生・スライドショーは使えます")],
    [false, true, false, true, true, true],
    "どちらも正しく作れない端末：［動画を作る］を出さない・短い理由・［もう一度確かめる］・再生とスライドショーは使える（【v447】文を本人の指示の文に変更）",
  );
  assertEqual(Boolean(slot.querySelector("#ps-movie-check summary")), true, "確かめた結果はたたんで出す");
  result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, hasVideo: true, env: { ...fakeEncoderEnv(), AudioEncoder: Object.assign(function () {}, { isConfigSupported: async () => ({ supported: true }) }), AudioData: function () {}, OfflineAudioContext: function () {} }, capability: panelCapability({ mediabunny: okRow(false) }), getSources: async () => [] });
  const audio = slot.querySelector("#ps-movie-audio");
  assertEqual(
    [result.supported, Boolean(slot.querySelector("#ps-movie-make")), slot.querySelector("#ps-movie-lab-note")?.textContent.includes("試験中の機能"), /iPhone で(使え|動き)ます/.test(slot.textContent), audio?.disabled, slot.querySelector("#ps-movie-check:not([open])") !== null, slot.querySelector("#ps-movie-licenses")?.getAttribute("href")],
    [true, true, true, false, true, true, "THIRD_PARTY_NOTICES.txt"],
    "使える端末：［動画を作る］・試験中の表示（動くと言い切らない）・音が正しく入ると確かめていなければ音の欄は押せない・結果はたたむ・ライセンスへのリンク",
  );
  result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, hasVideo: false, env: fakeEncoderEnv(), capability: panelCapability({ mediabunny: okRow(true) }), getSources: async () => [] });
  assertEqual([result.supported, slot.querySelector("#ps-movie-panel").textContent.includes("null"), Boolean(slot.querySelector("#ps-movie-audio"))], [true, false, false], "写真だけ（音の欄なし）：「null」の字を出さない（v439 からの表示の誤りの直し）");
  slot.remove();
}

async function fetchText(path) {
  return (await fetch(new URL(path, import.meta.url).href)).text();
}

// 静的・動的な import をたどる（js/ の中だけ）
async function importGraph(starts) {
  const seen = new Set();
  const queue = [...starts];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = await fetchText(`../js/${file}`).catch(() => "");
    for (const match of text.matchAll(/(?:from\s+|import\s*\(\s*)["']\.\/([^"']+\.js)["']/g)) queue.push(match[1]);
  }
  return seen;
}

async function runIsolationTests() {
  console.log("--- v446 movie：ほかの機能は書き出しに頼らない・曲を動画に入れる道が無い ---");
  for (const file of ["photoStudioScreen.js", "photoStudioAlbum.js", "photoStudioStory.js", "memoryPlayer.js", "memoryMovie.js", "photoMemoryPage.js", "photoStudioHome.js"]) {
    const text = await fetchText(`../js/${file}`);
    assertEqual(/^import[^;]*from\s+["']\.\/(photoStudioMovieExport|photoStudioMovieExportMb|movieCapability)\.js["']/m.test(text), false, `${file}：書き出しの部品を最初から読まない（押したときだけ）＝使えない端末でもほかの機能は普通に読み込める`);
  }
  const graph = await importGraph(["photoStudioMovieExport.js", "photoStudioMovieExportMb.js", "movieCapability.js", "memoryMovie.js"]);
  const music = [...graph].filter((file) => /^(audio|audioStorage|audioPlatform|audioPreview|photoMusic|availableSongs|favoriteSongs|data\/songs)\.js$/.test(file));
  assertEqual(music, [], `動画を作る部品（${graph.size}個のファイル）は、曲の音源を読む部品を1つも読まない`);
  const exportText = await fetchText("../js/photoStudioMovieExport.js");
  const mbText = await fetchText("../js/photoStudioMovieExportMb.js");
  assertEqual([/decodeAudioData\(await item\.blob\.arrayBuffer\(\)\)/.test(exportText), /item\.opened\?\.audio/.test(mbText)], [true, true], "動画に入る音は、利用者が選んだ動画の音だけ（今までの方式も Mediabunny も）");
  const memoryPage = await fetchText("../js/photoMemoryPage.js");
  assertEqual([memoryPage.includes("曲を付けた動画の書き出し・共有はしません"), /photoStudioMovieExport|movieCapability/.test(memoryPage)], [true, false], "曲を流しながら写真を見る画面は、アプリの中で聴くだけ（書き出しの部品を読まない）");
}

async function runLicenseTests() {
  console.log("--- v446 movie：ライセンスの表示 ---");
  const notices = await fetchText("../THIRD_PARTY_NOTICES.txt");
  assertEqual(
    [notices.includes("MPL-2.0"), notices.includes("https://github.com/Vanilagy/mediabunny"), notices.includes("v1.66.5"), notices.includes("vendor/mediabunny-1.66.5/mediabunny-lab.min.mjs"), notices.includes("vendor/mediabunny-1.66.5/LICENSE"), notices.includes("mp4-muxer 5.2.2"), notices.includes("MIT")],
    [true, true, true, true, true, true, true],
    "部品の表示：Mediabunny（MPL-2.0・元のソースの入手先・対象のファイル・全文の場所）・mp4-muxer（MIT）",
  );
  const [mpl, mit] = await Promise.all([fetchText("../vendor/mediabunny-1.66.5/LICENSE"), fetchText("../vendor/mp4-muxer-5.2.2/LICENSE")]);
  assertEqual([mpl.includes("Mozilla Public License Version 2.0"), mit.includes("MIT License")], [true, true], "ライセンスの全文を一緒に配っている");
  const [index, sw] = await Promise.all([fetchText("../index.html"), fetchText("../sw.js")]);
  assertEqual([/id="third-party-notices-link" href="THIRD_PARTY_NOTICES\.txt"/.test(index), sw.includes('"./THIRD_PARTY_NOTICES.txt"'), sw.includes('"./js/movieCapability.js"')], [true, true, true], "データ管理からも開ける・オフラインでも読める（sw.js の一覧）");
}

// 実際に作る（WebCodecs の H.264 がある環境だけ。Chromium のエミュレーションなど）
async function runRealTests() {
  console.log("--- v446 movie：実際に試しの書き出しをする（WebCodecs がある環境だけ） ---");
  const quick = await quickMovieCapabilities();
  if (!quick.encoder) {
    console.log(`（この環境には WebCodecs の H.264 が無いので、作るテストは飛ばす：${quick.reason}）`);
    const storage = memoryStorage();
    const record = await ensureMovieChecks(["mediabunny", "current"], { storage });
    const choice = pickMovieEngine(record);
    assertEqual([choice.primary, record.engines.mediabunny?.ok, record.engines.current?.ok], [null, false, false], "WebCodecs が無い端末：どちらの作り方も使えない（書き出しだけ止める）");
    return;
  }
  const report = {};
  for (const engine of ["mediabunny", "current"]) {
    const result = await runEngineCheck(engine);
    report[engine] = result;
    console.log(`  ${engine}: ok=${result.ok} audio=${result.audio} ${JSON.stringify(result.measures)} ${result.reasons.join("／")} ${result.ms}ms`);
    assertEqual([result.ok, result.features.photo, result.features.video, result.features.orientation, result.features.length, result.features.cancel, result.features.playback], [true, true, true, true, true, true, true], `${engine}：試しの書き出しで正しく作れる（写真・動画・向き・長さ・やめる・再生）`);
  }
  globalThis.__movieCheckReport = report;
  // 判定が本当に見分けられるか：回転の情報が無い素材（横長のまま）を「縦向きの動画」として確かめると、向きが違うと分かる
  const flat = await makeCheckClip(globalThis, { rotation: 0 });
  const flatResult = await runEngineCheck("mediabunny", { clip: flat });
  assertEqual([flatResult.ok, flatResult.features.orientation], [false, false], "回転していない素材では「向きが違う」と判定する（判定の物差しが働いている）");
  const broken = new Blob([new Uint8Array(200)], { type: "video/mp4" });
  const [container, playback] = await Promise.all([inspectContainer(broken), inspectPlayback(broken)]);
  assertEqual([container.videoTrack, playback.playable], [false, false], "壊れた動画：読み直しで「映像なし・再生できない」と分かる");
  const guide = await movieResourceGuide({ ...STORY_MOVIE_SIZE, seconds: 120 }, { navigator: { deviceMemory: 2, storage: { estimate: async () => ({ quota: 50 * 1048576, usage: 0 }) } } });
  assertEqual([guide.bytes > 40 * 1048576 && guide.bytes < 70 * 1048576, guide.warnings.length], [true, 2], `目安：2分で約${Math.round(guide.bytes / 1048576)}MB・メモリーが少ない／空きが少ないときは知らせる`);

  console.log("--- v446 movie：メモリー不足のまね（書き出しの途中で QuotaExceededError） ---");
  const Original = globalThis.VideoEncoder;
  let encoded = 0;
  class FailingEncoder extends Original {
    encode(frame, options) {
      encoded += 1;
      if (encoded > 10) throw new DOMException("simulated", "QuotaExceededError");
      return super.encode(frame, options);
    }
  }
  const photo = { kind: "photo", label: "絵", seconds: 2, render: async () => Object.assign(document.createElement("canvas"), { width: 360, height: 640 }) };
  const storage = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: JSON.stringify({ stamp: movieCheckStamp(), at: Date.now(), engines: { mediabunny: okRow(false), current: okRow(false) } }) });
  let code = "";
  globalThis.VideoEncoder = FailingEncoder;
  try {
    await buildMovieAuto([photo], { ...CHECK_SIZE, withAudio: false, storage });
  } catch (error) {
    code = error.code;
  } finally {
    globalThis.VideoEncoder = Original;
  }
  assertEqual([code, movieErrorText({ code }).includes("メモリー")], ["memory", true], "メモリー不足：落ちずに案内を出す（作り直さない）");
  const again = await buildMovieAuto([photo], { ...CHECK_SIZE, withAudio: false, storage });
  assertEqual([again.engine, Math.abs(again.duration - 2) < 0.01], ["mediabunny", true], "続けてもう一度作れる");
}

export async function runMovieCapabilityV446Tests() {
  runJudgeTests();
  runRecordTests();
  await runEnsureTests();
  await runAutoTests();
  await runPanelTests();
  await runIsolationTests();
  await runLicenseTests();
  await runRealTests();
}
