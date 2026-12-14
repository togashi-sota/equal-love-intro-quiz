// 【v447 movie2】動画の書き出しの「対応の判定を入口で」のテスト（js/movieCapability.js の preflightMovieExport ほか）。
// 試験用の合成の値・偽の部品だけを使う（実在の写真・動画・楽曲は使わない。本物の localStorage に書かない）。
// 確かめること：
//   ・入口で判定（写真を選ぶ前）：軽い検査で使えない端末は、試しの書き出しをせずに「この端末では動画の書き出しは使えません…」
//   ・覚えた結果の確かめ直し：OS とブラウザの版（UA の版の部分）・アプリの版・軽い検査の印（設定）・一時的な失敗（回数の上限つき）
//   ・保存の形 format 2：古い形（v446）も読める・新しい形にも古い形の印を入れる（前の版のアプリでも読める）・保存できない端末でも動く
//   ・今までの方式は写真だけに限る（動画を入れるときは代わりにも使わない）
//   ・思い出動画の画面：判定が終わるまで選ぶ画面を出さない・使えない端末は［スライドショーで見る］・写真だけの端末は動画を選べない
import { assertEqual } from "./test-utils.js";
import {
  PHOTO_MOVIE_CHECK_KEY,
  MOVIE_CHECK_FORMAT,
  movieCheckStamp,
  readMovieCheck,
  ensureMovieChecks,
  needsRecheck,
  pickMovieEngineFor,
  preflightMovieExport,
  uaVersionPart,
  uaVersionSignature,
  getAppVersion,
  quickFingerprint,
  changedEnvParts,
  forgetMovieCheck,
  MOVIE_UNSUPPORTED_TEXT,
  PHOTO_ONLY_REASON,
  pickMovieEngine,
  checkSummaryLines,
} from "../js/movieCapability.js";
import { buildMovieAuto, openMovieExportPanel, MovieExportError, STORY_MOVIE_SIZE } from "../js/photoStudioMovieExport.js";
import { openMemoryMovie } from "../js/memoryMovie.js";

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

async function waitFor(check, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return false;
}

const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const IPHONE_UA_NEXT = IPHONE_UA.replace("Version/26.0", "Version/26.1");
const ENV = { navigator: { userAgent: IPHONE_UA } };
const GOOD = { photo: true, video: true, mix: true, orientation: true, frames: true, length: true, audio: true, audioSync: true, cancel: true, playback: true };
const okResult = (audio = true) => ({ ok: true, audio, features: GOOD, reasons: [] });
const QUICK_OK = Object.freeze({ encoder: true, reason: null, codec: "avc1.640028", audioCodec: "mp4a.40.2", decoder: true, videoDecode: true, hevcDecode: true, audioDecode: true, canvas2d: true, offscreen: true });

function runSignatureTests() {
  console.log("--- v447 movie2：OS・ブラウザの版の印（UA の版の部分） ---");
  const part = uaVersionPart(IPHONE_UA);
  assertEqual([part.includes("iPhone OS 18_6"), part.includes("Version/26.0"), part.includes("Safari/604.1"), part.includes("KHTML")], [true, true, true, false], "iPhone の UA から、OS の版・ブラウザの版だけを取り出す");
  assertEqual(uaVersionPart("Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36").includes("Android 14"), true, "Android の版");
  assertEqual(uaVersionPart(IPHONE_UA) === uaVersionPart(IPHONE_UA_NEXT), false, "Safari が 26.0 → 26.1 になると印が変わる");
  assertEqual([quickFingerprint(QUICK_OK), quickFingerprint({ ...QUICK_OK, codec: "avc1.42E01F" }) === quickFingerprint(QUICK_OK)], ["avc1.640028|mp4a.40.2|vd|ad|hevc|oc", false], "軽い検査の印（使える H.264 の種類などが変わると変わる）");
  // 【v448 photo4】本人の指示でアプリの版は比べなくなった（前：["app"]）。変わった項目だけを返すことは ua で確かめる
  assertEqual(changedEnvParts({ check: 1, mb: "a", mux: "b", ua: "u", app: "v445" }, { check: 1, mb: "a", mux: "b", ua: "u2", app: "v447" }), ["ua"], "変わった項目だけを返す（アプリの版は比べない）");
  assertEqual(changedEnvParts({ check: 1, mb: "a", mux: "b", ua: "u" }, { check: 1, mb: "a", mux: "b", ua: "u" }), [], "分からない項目（アプリの版を渡さない）は比べない");
}

async function runSignatureAsyncTests() {
  const sig = await uaVersionSignature({ navigator: { userAgent: "X/1.0", userAgentData: { platform: "Android", getHighEntropyValues: async () => ({ platform: "Android", platformVersion: "15.0.0", fullVersionList: [{ brand: "Chromium", version: "131.0.6778.2" }] }) } } });
  assertEqual([sig.includes("X/1.0"), sig.includes("15.0.0"), sig.includes("Chromium/131.0.6778.2")], [true, true, true], "Chrome 系は userAgentData の OS の版・詳しい版も使う（UA が固定されていても OS の更新が分かる）");
  const slow = await uaVersionSignature({ navigator: { userAgent: "X/1.0", userAgentData: { getHighEntropyValues: () => new Promise(() => {}) } } }, { timeoutMs: 30 });
  assertEqual(slow, "X/1.0", "userAgentData が答えないときは UA だけ（待ち続けない）");
  const thrown = await uaVersionSignature({ navigator: { userAgent: "X/1.0", userAgentData: { getHighEntropyValues: async () => { throw new Error("denied"); } } } });
  assertEqual(thrown, "X/1.0", "userAgentData が断っても UA だけで続ける");
  assertEqual(await getAppVersion({ navigator: {} }), "", "Service Worker が無い：アプリの版は「分からない」（\"\"）");
  const controller = {
    postMessage: (message, [port]) => {
      if (message?.type === "getAppVersion") setTimeout(() => port.postMessage({ version: "v447" }), 5);
    },
  };
  assertEqual(await getAppVersion({ navigator: { serviceWorker: { controller } } }), "v447", "アプリの版は Service Worker の CACHE_VERSION（データ管理の「アプリの版」と同じ聞き方）");
}

async function runRecordTests() {
  console.log("--- v447 movie2：覚えた結果と、確かめ直し ---");
  let clock = 1_800_000_000_000;
  const now = () => clock;
  const runs = [];
  const run = (result) => async (engine) => (runs.push(engine), typeof result === "function" ? result(engine) : result);
  const context = { app: "v447", ua: uaVersionPart(IPHONE_UA), quick: quickFingerprint(QUICK_OK) };
  const storage = memoryStorage({ "introQuiz.history.v1": "[1]" });
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage, run: run(okResult()), now, context });
  const saved = JSON.parse(storage.raw.get(PHOTO_MOVIE_CHECK_KEY));
  assertEqual([saved.format, saved.env.app, saved.env.ua.includes("Version/26.0"), saved.stamp, runs], [MOVIE_CHECK_FORMAT, "v447", true, movieCheckStamp(ENV), ["mediabunny"]], "新しい形（format 2）：アプリの版・OS とブラウザの版・軽い検査の印を覚える。古い形の印（stamp）も入れる");
  // 前の版のアプリ（v446）の読み方：stamp が同じなら使う → 戻しても読める
  assertEqual(saved.stamp === movieCheckStamp(ENV) && saved.engines.mediabunny.ok === true, true, "前の版のアプリ（v446）の読み方でも、同じ結果として読める");
  runs.length = 0;
  await ensureMovieChecks(["mediabunny", "current"], { env: ENV, storage, run: run(okResult()), now, context });
  assertEqual(runs, [], "同じ端末・同じ版：試しの書き出しをしない");
  for (const [label, changedContext, env] of [
    ["軽い検査の印が変わった（ブラウザの設定・OS の更新で、使える部品が変わった）", { ...context, quick: quickFingerprint({ ...QUICK_OK, audioCodec: null }) }, ENV],
    ["Safari の版が変わった（26.0 → 26.1）", { ...context, ua: uaVersionPart(IPHONE_UA_NEXT) }, { navigator: { userAgent: IPHONE_UA_NEXT } }],
  ]) {
    runs.length = 0;
    const copy = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: storage.raw.get(PHOTO_MOVIE_CHECK_KEY) });
    const record = await ensureMovieChecks(["mediabunny", "current"], { env, storage: copy, run: run(okResult()), now, context: changedContext });
    assertEqual([runs, record.changed.length > 0], [["mediabunny"], true], `${label}：確かめ直す`);
  }
  assertEqual(storage.raw.get("introQuiz.history.v1"), "[1]", "ほかの名前の値はそのまま");

  console.log("--- v447 movie2：古い形（v446）を読む ---");
  const legacy = JSON.stringify({ stamp: movieCheckStamp(ENV), at: clock - 1000, engines: { mediabunny: okResult() } });
  const legacyRecord = readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: legacy }), ENV, clock, { ua: context.ua });
  assertEqual(Boolean(legacyRecord.engines.mediabunny?.ok), true, "古い形：同じ印なら、その結果を使う（例外を出さない）");
  const legacyWithApp = readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: legacy }), ENV, clock, context);
  // 【v448 photo4】本人の指示：アプリの版では確かめ直さない（前：[[], ["app"]]）
  assertEqual([Object.keys(legacyWithApp.engines), legacyWithApp.changed], [["mediabunny"], []], "古い形：今のアプリの版が分かっても、同じ印ならその結果を使う（アプリの更新だけでは確かめ直さない）");
  const legacyOtherUa = readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: legacy }), { navigator: { userAgent: IPHONE_UA_NEXT } }, clock, {});
  assertEqual(Object.keys(legacyOtherUa.engines), [], "古い形：ブラウザが変わっていれば確かめ直す");
  assertEqual(Object.keys(readMovieCheck(memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: JSON.stringify({ format: 2, env: null, at: clock, engines: {} }) }), ENV, clock, context).engines), [], "形の壊れた新しい形：例外を出さない");

  console.log("--- v447 movie2：一時的な失敗は、次に開いたときに確かめ直す（回数に上限） ---");
  for (const reason of ["timeout", "hidden", "error", "memory"]) {
    const s = memoryStorage();
    runs.length = 0;
    let record = await ensureMovieChecks(["mediabunny"], { env: ENV, storage: s, run: run({ ok: false, reason, reasons: ["x"] }), now, context });
    assertEqual([record.engines.mediabunny.transient, record.engines.mediabunny.attempts, needsRecheck(record.engines.mediabunny)], [true, 1, true], `${reason}：一時的な失敗として覚える（まだ確かめ直せる）`);
    record = await ensureMovieChecks(["mediabunny"], { env: ENV, storage: s, run: run({ ok: false, reason, reasons: ["x"] }), now, context });
    record = await ensureMovieChecks(["mediabunny"], { env: ENV, storage: s, run: run({ ok: false, reason, reasons: ["x"] }), now, context });
    await ensureMovieChecks(["mediabunny"], { env: ENV, storage: s, run: run({ ok: false, reason, reasons: ["x"] }), now, context });
    assertEqual([runs.length, record.engines.mediabunny.attempts, needsRecheck(record.engines.mediabunny)], [3, 3, false], `${reason}：3回続けて失敗したら、それ以上は自動で確かめない（［もう一度確かめる］で消せる）`);
    const recovered = memoryStorage();
    await ensureMovieChecks(["mediabunny"], { env: ENV, storage: recovered, run: run({ ok: false, reason, reasons: ["x"] }), now, context });
    const ok = await ensureMovieChecks(["mediabunny"], { env: ENV, storage: recovered, run: run(okResult()), now, context });
    assertEqual([ok.engines.mediabunny.ok, "transient" in ok.engines.mediabunny], [true, false], `${reason}：次に確かめて通れば、使える（一時的な失敗の印は残らない）`);
  }
  const definite = memoryStorage();
  runs.length = 0;
  await ensureMovieChecks(["mediabunny"], { env: ENV, storage: definite, run: run({ ok: false, reason: "check-failed", features: { frames: false }, reasons: ["コマが抜ける（40/60コマ）"] }), now, context });
  await ensureMovieChecks(["mediabunny"], { env: ENV, storage: definite, run: run(okResult()), now, context });
  assertEqual(runs, ["mediabunny"], "測って使えないと分かった（コマ落ちなど）：版が変わるまで確かめ直さない");

  console.log("--- v447 movie2：試しの書き出しの途中で落ちた ---");
  const crash = memoryStorage();
  // 1回目：確かめている途中の印を残したまま（落ちたまね）
  ensureMovieChecks(["mediabunny"], { env: ENV, storage: crash, run: () => new Promise(() => {}), now, context });
  await new Promise((resolve) => setTimeout(resolve, 20));
  const marker = JSON.parse(crash.raw.get(PHOTO_MOVIE_CHECK_KEY));
  assertEqual(marker.running, "mediabunny", "確かめている間は「途中」の印");
  const afterCrash = readMovieCheck(crash, ENV, clock, context);
  assertEqual([afterCrash.engines.mediabunny.reason, afterCrash.engines.mediabunny.transient, afterCrash.engines.mediabunny.attempts, needsRecheck(afterCrash.engines.mediabunny)], ["crashed", true, 1, true], "落ちた（1回目）：アプリから離れた・一時的なメモリー不足のこともあるので、次に開いたときに1回だけ確かめ直す");
  // 2回目も落ちる
  const crash2 = memoryStorage({ [PHOTO_MOVIE_CHECK_KEY]: JSON.stringify({ ...marker, engines: { mediabunny: afterCrash.engines.mediabunny } }) });
  const twice = readMovieCheck(crash2, ENV, clock, context);
  assertEqual([twice.engines.mediabunny.attempts, needsRecheck(twice.engines.mediabunny), pickMovieEngine(twice).reason.includes("メモリー")], [2, false, true], "2回続けて落ちた：もう自動で確かめない（同じことで何度も落とさない）・メモリーの可能性を知らせる");

  console.log("--- v447 movie2：保存できない端末（容量がいっぱい・プライベート） ---");
  const full = { getItem: () => null, setItem: () => { throw new DOMException("simulated", "QuotaExceededError"); }, removeItem: () => {} };
  runs.length = 0;
  await ensureMovieChecks(["mediabunny"], { env: ENV, storage: full, run: run(okResult()), now, context });
  const again = await ensureMovieChecks(["mediabunny"], { env: ENV, storage: full, run: run(okResult()), now, context });
  assertEqual([runs, again.engines.mediabunny.ok], [["mediabunny"], true], "保存できなくても例外を出さず、この画面を開いている間は結果を覚える（何度も試しの書き出しをしない）");
  forgetMovieCheck(full);
  await ensureMovieChecks(["mediabunny"], { env: ENV, storage: full, run: run(okResult()), now, context });
  assertEqual(runs.length, 2, "［もう一度確かめる］は、その控えも消す");
  clock += 1;
}

async function runPickTests() {
  console.log("--- v447 movie2：今までの方式は写真だけに限る ---");
  const onlyCurrent = { engines: { mediabunny: { ok: false, reason: "check-failed", reasons: ["コマが抜ける"] }, current: { ok: true, audio: true } } };
  assertEqual(pickMovieEngineFor(onlyCurrent, { hasVideo: false }), { primary: "current", audio: false, reason: null, photoOnly: true }, "Mediabunny がだめ・今までの方式は通った：写真だけなら作れる（音は入れない＝写真だけなので音が無い）");
  assertEqual(pickMovieEngineFor(onlyCurrent, { hasVideo: true }), { primary: null, audio: false, photoOnly: true, reason: PHOTO_ONLY_REASON }, "同じ端末で動画を入れる：作らない（コマが抜けることがあるため）");
  assertEqual(pickMovieEngineFor(onlyCurrent, { hasVideo: null }).photoOnly, true, "入口（まだ選んでいない）：写真だけなら作れる、と知らせる");
  assertEqual(pickMovieEngineFor({ engines: { mediabunny: { ok: true, audio: true } } }, { hasVideo: true }).primary, "mediabunny", "Mediabunny が使える：動画も入れられる");
  const made = (engine) => async (sources, options) => ({ blob: new Blob(["x"]), duration: 1, audio: Boolean(options.withAudio), frames: 30, skipped: [], clipped: false, by: engine });
  const capability = (engines) => ({ ensureMovieChecks: async () => ({ engines: { ...engines } }), pickMovieEngine, pickMovieEngineFor });
  const env = { location: { search: "" } };
  const video = [{ kind: "photo" }, { kind: "video" }];
  let code = "";
  const used = [];
  try {
    await buildMovieAuto(video, { env, capability: capability({ mediabunny: { ok: true, audio: true }, current: { ok: true, audio: true } }), engines: { mediabunny: async () => { used.push("mediabunny"); throw new MovieExportError("encode", "x"); }, current: async (...args) => (used.push("current"), made("current")(...args)) } });
  } catch (error) {
    code = error.code;
  }
  assertEqual([code, used], ["encode", ["mediabunny"]], "動画を入れる書き出しで Mediabunny が失敗：今までの方式で作り直さない（コマ落ちのある動画を渡さない）");
  used.length = 0;
  const movie = await buildMovieAuto([{ kind: "photo" }], { env, capability: capability({ mediabunny: { ok: true, audio: true }, current: { ok: true, audio: true } }), engines: { mediabunny: async () => { used.push("mediabunny"); throw new MovieExportError("encode", "x"); }, current: async (...args) => (used.push("current"), made("current")(...args)) } });
  assertEqual([movie.engine, movie.fellBack, used], ["current", true, ["mediabunny", "current"]], "写真だけの書き出し：確かめ済みなら今までの方式で作り直す（写真だけは正しく作れると測った）");
  code = "";
  try {
    await buildMovieAuto(video, { env, capability: capability({ mediabunny: { ok: false, reason: "check-failed" }, current: { ok: true, audio: true } }), engines: { mediabunny: made("mediabunny"), current: made("current") } });
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "unverified", "今までの方式しか使えない端末で動画を入れる：作らない（書き出しだけ止める）");
}

async function runPreflightTests() {
  console.log("--- v447 movie2：入口の判定（軽い検査 → 必要なときだけ試しの書き出し） ---");
  const runs = [];
  const run = async (engine) => (runs.push(engine), okResult());
  let started = performance.now();
  const none = await preflightMovieExport({ env: { navigator: {}, location: { search: "" } }, storage: memoryStorage(), run });
  const ms = performance.now() - started;
  assertEqual([none.ok, none.code, none.reason.includes("WebCodecs"), none.recheckable, runs, ms < 500], [false, "no-webcodecs", true, false, [], true], "WebCodecs が無い端末：すぐ（試しの書き出しをせずに）使えないと分かる");
  const noH264 = { navigator: {}, location: { search: "" }, VideoEncoder: Object.assign(function () {}, { isConfigSupported: async () => ({ supported: false }) }), VideoFrame: function () {} };
  const h264 = await preflightMovieExport({ env: noH264, storage: memoryStorage(), run });
  assertEqual([h264.ok, h264.code, runs], [false, "no-h264", []], "H.264 を作れない端末：試しの書き出しをしない");
  const storage = memoryStorage();
  const statuses = [];
  const first = await preflightMovieExport({ env: ENV, storage, run, quick: QUICK_OK, appVersion: "v447", uaSignature: "u1", onStatus: (engine) => statuses.push(engine) });
  assertEqual([first.ok, first.primary, first.audio, first.ran, runs, statuses], [true, "mediabunny", true, true, ["mediabunny"], ["mediabunny"]], "初めて：軽い検査が通ったら、試しの書き出しを1回（Mediabunny が通れば今までの方式は確かめない）");
  const second = await preflightMovieExport({ env: ENV, storage, run, quick: QUICK_OK, appVersion: "v447", uaSignature: "u1" });
  assertEqual([second.ok, second.ran, runs.length], [true, false, 1], "2回目：覚えた結果を使う（試しの書き出しをしない）");
  const updated = await preflightMovieExport({ env: ENV, storage, run, quick: QUICK_OK, appVersion: "v448", uaSignature: "u1" });
  // 【v448 photo4】本人の指示：アプリの更新だけでは確かめ直さない（前：[true, true, 2]）。ブラウザ・OS の更新では確かめ直す
  assertEqual([updated.ok, updated.ran, runs.length], [true, false, 1], "アプリが更新された（だけ）：確かめ直さない");
  const browserUpdated = await preflightMovieExport({ env: ENV, storage, run, quick: QUICK_OK, appVersion: "v448", uaSignature: "u2" });
  assertEqual([browserUpdated.ok, browserUpdated.ran, runs.length], [true, true, 2], "ブラウザ・OS が更新された：確かめ直す");
  const noAac = await preflightMovieExport({ env: ENV, storage: memoryStorage(), run, quick: { ...QUICK_OK, audioCodec: null }, appVersion: "v447", uaSignature: "u1" });
  assertEqual([noAac.ok, noAac.audio], [true, false], "音（AAC）を作れない端末：映像だけ作れる");
  const failing = await preflightMovieExport({ env: ENV, storage: memoryStorage(), run: async () => ({ ok: false, reason: "check-failed", reasons: ["コマが抜ける（40/60コマ）"] }), quick: QUICK_OK, appVersion: "v447", uaSignature: "u1" });
  assertEqual([failing.ok, failing.recheckable, failing.reason.includes("コマが抜ける")], [false, true, true], "試しの書き出しでどちらもだめ：使えない（短い理由・［もう一度確かめる］できる）");
  started = performance.now();
  const real = await preflightMovieExport({ storage: memoryStorage(), run: async () => okResult(), appVersion: "v447" });
  console.log(`（この環境の軽い検査：encoder=${real.quick.encoder} codec=${real.quick.codec} aac=${real.quick.audioCodec} avc 復号=${real.quick.videoDecode} hevc 復号=${real.quick.hevcDecode} aac 復号=${real.quick.audioDecode} OffscreenCanvas=${real.quick.offscreen}・${Math.round(performance.now() - started)}ms）`);
  assertEqual(typeof real.ok, "boolean", "この環境の本物の部品で、軽い検査が例外なく終わる");
  assertEqual(checkSummaryLines(first.record).length, 1, "確かめた結果の行（たたんだ欄に出す）");
}

async function runPanelTests() {
  console.log("--- v447 movie2：作る画面（入口で済んだ判定を使う・使えない端末の案内） ---");
  const slot = document.createElement("div");
  document.body.append(slot);
  let clicked = 0;
  const unsupported = { ok: false, primary: null, audio: false, photoOnly: false, code: "no-webcodecs", reason: "動画を作る仕組み（WebCodecs）がありません。", recheckable: false, quick: { encoder: false }, record: null };
  let result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, env: {}, preflight: unsupported, alternatives: [{ label: "▶ ストーリーを見る", onClick: () => (clicked += 1) }], getSources: async () => [] });
  assertEqual(
    [result.supported, slot.querySelector("#ps-movie-unsupported")?.textContent, slot.querySelector("#ps-movie-unsupported-reason")?.textContent.includes("WebCodecs"), Boolean(slot.querySelector("#ps-movie-make")), Boolean(slot.querySelector("#ps-movie-recheck")), slot.querySelector("#ps-movie-alt-0")?.textContent],
    [false, MOVIE_UNSUPPORTED_TEXT, true, false, false, "▶ ストーリーを見る"],
    "使えない端末：本人の指示の文・短い理由・作るボタンなし・部品が無い端末は［もう一度確かめる］を出さない・再生のボタン",
  );
  slot.querySelector("#ps-movie-alt-0").click();
  assertEqual(clicked, 1, "再生のボタンを押すと、再生を開く（書き出しの代わり）");
  const ready = { ok: true, primary: "current", audio: false, photoOnly: true, reason: PHOTO_ONLY_REASON, recheckable: false, quick: QUICK_OK, record: { engines: { current: { ok: true, features: GOOD } } } };
  const capability = { MOVIE_UNSUPPORTED_TEXT, movieResourceGuide: async () => ({ bytes: 1, warnings: [] }), checkSummaryLines, ENGINE_LABELS: { mediabunny: "Mediabunny 1.66.5", current: "今までの方式" }, MUXER_VERSION: "5.2.2", ensureMovieChecks: async () => { throw new Error("入口で済んだのに、もう一度確かめた"); } };
  result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, env: {}, preflight: ready, capability, getSources: async () => [] });
  assertEqual([result.supported, Boolean(slot.querySelector("#ps-movie-make")), slot.querySelector("#ps-movie-photo-only")?.textContent], [true, true, PHOTO_ONLY_REASON], "入口で済んだ判定をそのまま使う（もう一度確かめない）・写真だけの端末はそう知らせる");
  slot.remove();
}

const fakeItems = () => [
  { id: "p1", kind: "photo", label: "写真1", date: "2026-11-14", loadBlob: async () => new Blob(["x"], { type: "image/png" }) },
  { id: "v1", kind: "video", label: "動画1", date: "2026-11-14", loadBlob: async () => new Blob(["x"], { type: "video/mp4" }) },
  { id: "p2", kind: "photo", label: "写真2", date: "2026-11-15", loadBlob: async () => new Blob(["x"], { type: "image/png" }) },
];

async function runMemoryMovieTests() {
  console.log("--- v447 movie2：思い出動画の画面（開いてすぐ判定・選ぶ前に分かる） ---");
  let release;
  const pending = new Promise((resolve) => (release = resolve));
  let handle = openMemoryMovie({ items: fakeItems(), storage: memoryStorage(), checkMovie: () => pending });
  assertEqual([Boolean(document.getElementById("mm-check")), Boolean(document.getElementById("mm-pick")?.isConnected), Boolean(document.getElementById("mm-make"))], [true, false, false], "確かめている間：選ぶ画面・［完成させる］を出さない（設定してから使えないと分かることがない）");
  release({ ok: false, reason: "動画を作る仕組み（WebCodecs）がありません。", recheckable: false });
  await waitFor(() => document.getElementById("mm-unsupported"));
  assertEqual(
    [document.getElementById("mm-unsupported")?.textContent, Boolean(document.getElementById("mm-pick")?.isConnected), Boolean(document.getElementById("mm-slideshow")), Boolean(document.getElementById("mm-recheck")), document.getElementById("mm-unsupported-reason")?.textContent.includes("WebCodecs")],
    [MOVIE_UNSUPPORTED_TEXT, false, true, false, true],
    "使えない端末：選ぶ前に「この端末では動画の書き出しは使えません。写真と動画の再生・スライドショーは使えます。」・［スライドショーで見る］・理由",
  );
  document.getElementById("mm-slideshow").click();
  await waitFor(() => document.getElementById("mp-player"));
  assertEqual([Boolean(document.getElementById("mp-player")), document.getElementById("mm-movie"), document.getElementById("mp-count")?.textContent], [true, null, "1 / 3"], "［スライドショーで見る］：思い出動画の画面を閉じて、同じ3件を再生する");
  document.getElementById("mp-close")?.click();
  await waitFor(() => !document.getElementById("mp-player"));

  handle = openMemoryMovie({ items: fakeItems(), storage: memoryStorage(), checkMovie: async () => ({ ok: false, reason: "この端末では、正しい動画を作れませんでした（コマが抜ける）。", recheckable: true }) });
  await waitFor(() => document.getElementById("mm-unsupported"));
  assertEqual(Boolean(document.getElementById("mm-recheck")), true, "試しの書き出しで使えなかった端末：［もう一度確かめる］");
  handle.close();

  handle = openMemoryMovie({ items: fakeItems(), storage: memoryStorage(), checkMovie: async () => ({ ok: true, primary: "current", photoOnly: true, reason: PHOTO_ONLY_REASON, audio: false, quick: QUICK_OK, record: { engines: {} } }) });
  await waitFor(() => document.getElementById("mm-pick")?.isConnected);
  assertEqual([document.querySelectorAll("#mm-pick input").length, Boolean(document.getElementById("mm-photo-only")), document.getElementById("mm-make").disabled], [2, true, false], "写真だけなら作れる端末：動画は選べない（そう知らせる）・写真2枚で作れる");
  handle.close();

  handle = openMemoryMovie({ items: fakeItems().filter((item) => item.kind === "video"), storage: memoryStorage(), checkMovie: async () => ({ ok: true, primary: "current", photoOnly: true, reason: PHOTO_ONLY_REASON, audio: false, quick: QUICK_OK, record: { engines: {} } }) });
  await waitFor(() => document.getElementById("mm-unsupported"));
  assertEqual([Boolean(document.getElementById("mm-unsupported")), document.getElementById("mm-unsupported-reason")?.textContent.includes("動画だけ")], [true, true], "写真だけの端末で、動画だけを選んで開いた：作れないと最初に知らせる");
  handle.close();

  handle = openMemoryMovie({ items: fakeItems(), storage: memoryStorage(), checkMovie: async () => ({ ok: true, primary: "mediabunny", photoOnly: false, audio: true, quick: QUICK_OK, record: { engines: {} } }) });
  await waitFor(() => document.getElementById("mm-pick")?.isConnected);
  assertEqual([document.querySelectorAll("#mm-pick input:checked").length, Boolean(document.getElementById("mm-photo-only")), Boolean(document.getElementById("mm-details"))], [3, false, true], "使える端末：今までどおり（全部選んだ状態・くわしく決める）");
  handle.close();

  handle = openMemoryMovie({ items: fakeItems(), storage: memoryStorage(), checkMovie: async () => { throw new Error("boom"); } });
  await waitFor(() => document.getElementById("mm-unsupported"));
  assertEqual([Boolean(document.getElementById("mm-unsupported")), Boolean(document.getElementById("mm-recheck"))], [true, true], "判定そのものが例外：使えない扱い（もう一度確かめられる）・画面は壊れない");
  handle.close();
}

async function runStaticTests() {
  console.log("--- v447 movie2：入口・登録 ---");
  const text = async (path) => (await fetch(new URL(path, import.meta.url).href)).text();
  const [album, story, screen, sw, testsHtml] = await Promise.all([text("../js/photoStudioAlbum.js"), text("../js/photoStudioStory.js"), text("../js/photoStudioScreen.js"), text("../sw.js"), text("../tests.html")]);
  assertEqual([/alternatives:/.test(album), /alternatives:/.test(story), /alternatives:/.test(screen)], [true, true, true], "アルバム・ストーリー・フレーム付きの動画の入口も、使えない端末には再生のボタンを出す");
  assertEqual([sw.includes('"./js/movieCapability.js"'), sw.includes('"./js/serviceWorkerUpdateCheck.js"'), testsHtml.includes("movieCapabilityV447.test.js")], [true, true, true], "判定の部品（新しく読む serviceWorkerUpdateCheck.js も）は sw.js の一覧にある＝オフラインでも判定できる・テストは tests.html に登録（sw.js はテストのファイルを配らない）");
}

export async function runMovieCapabilityV447Tests() {
  runSignatureTests();
  await runSignatureAsyncTests();
  await runRecordTests();
  await runPickTests();
  await runPreflightTests();
  await runPanelTests();
  await runMemoryMovieTests();
  await runStaticTests();
}
