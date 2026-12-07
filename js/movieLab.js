// 思い出ムービーの「試験画面」（2026-12-07 v441 新設・v442 で拡張・試験中。ふつうの利用者には出さない）。
//
// 目的：iPhone の実機で「写真・動画を1本の動画にする」がどこまでできるかを、アプリに保存した写真を使わずに安全に確かめる。
//   ・この端末でできること（WebCodecs・MediaRecorder・共有シートなど）を、開いたときに自動で調べて表にする（選ばせない）。
//   ・試験用の絵（色の四角と番号）と、合成の音（ピーという音。楽曲ではない）だけで、短い動画を作って長さ・大きさ・時間・画質を測る。
//   ・【v442】［全部を順番に試す］：押すだけで、自動で判定できる試験を順に動かし、○×と理由を表にする（目と耳で見る所は「確認」）。
//   ・【v442】途中で画面が落ちた（再読み込みされた）ときに分かるよう、「今どの試験をしているか」と結果だけをこの端末に残す（movieLab.* の印だけ）。
//   ・【v442】自分の写真・動画で試す：ここで選んだファイルはこの画面の中だけで使い、アプリにもどこにも保存しない・送らない。
//   ・できた動画はこの画面の中で再生できる。［端末に保存］は押したときだけ（共有シート／ダウンロード）。SNS などへの共有は勧めない。
// 入口：設定・データ管理 →［個別に読み込む］→「フォトスタジオの試験中の機能を出す」にチェック →［思い出ムービーの試験画面］、
//       URL の ?studiolab=movie-test（js/photoStudioLab.js）、
//       【v442】アプリ本体と切り離した試験のページ movie-lab.html（js/movieLabPage.js。クイズ・フレンドの通信もアプリのデータも読まない）。
// どこへも送らない（Firebase を含む）。アプリのデータ（写真・動画・アルバム・音源・履歴）には触れない。覚えるのは movieLab.* の印だけ（localStorage）。
import { buildMovie, checkMovieSupport, STORY_MOVIE_SIZE, MUXER_URL, MOVIE_MAX_SECONDS, movieErrorText } from "./photoStudioMovieExport.js";
import { planComposition, sourcesFromComposition, DEFAULT_MOVIE_OPTIONS } from "./memoryMovie.js";
import { loadVideoBlob } from "./photoStudioVideo.js";
// 【研究・v443】Mediabunny で作る試作（research/v443-mediabunny だけ。?engine=mediabunny のときだけ使う。ライブラリ本体は押したときに読む）
import { buildMovieMb, removeWorkFile, MEDIABUNNY_VERSION } from "./photoStudioMovieExportMb.js";

// 作り方：current＝今の方式（WebCodecs＋mp4-muxer、動画は再生しながら）／mediabunny＝研究中の方式
export function labEngineFrom(search = globalThis.location?.search ?? "") {
  return new URLSearchParams(search).get("engine") === "mediabunny" ? "mediabunny" : "current";
}
export const engineLabel = (engine) => (engine === "mediabunny" ? `Mediabunny ${MEDIABUNNY_VERSION}（研究中）` : "今の方式（mp4-muxer 5.2.2）");
import { deliverImage, isAppleTouchDevice } from "./photoExport.js";

export const MOVIE_LAB_CHECKLIST_KEY = "movieLab.checklist.v1";
// 【v442】途中で落ちたときに分かるための印・結果（どちらも試験の記録だけ。アプリのデータではない）
export const MOVIE_LAB_RUNNING_KEY = "movieLab.running.v1";
export const MOVIE_LAB_RESULTS_KEY = "movieLab.results.v1";
export const MOVIE_LAB_KEY_PREFIX = "movieLab.";
const MAX_SAVED_RESULTS = 40;
export const MOVIE_LAB_FILE_LIMIT = 30; // 自分の写真・動画で試すときの数の上限（メモリーを守る）
const STYLE_ID = "movie-lab-css";
const OVERLAY_ID = "movie-lab";

// 本人が実機で確かめる項目（画面と NOTES の両方に同じものを出す）
export const MOVIE_LAB_CHECKLIST = Object.freeze([
  { id: "open", text: "この画面が開けた（Safari と、ホーム画面に追加したアプリの両方で）" },
  { id: "table", text: "「この端末でできること」の表を見た（○×をスクリーンショットで残す）" },
  { id: "run-all", text: "［全部を順番に試す］を押して最後まで進み、判定の表が出た（スクリーンショットで残す）" },
  { id: "wc-photos", text: "［写真だけ（WebCodecs）］で 10秒の動画ができ、下のプレビューで最後まで再生できた" },
  { id: "save", text: "できた動画を［端末に保存］→ 共有シートの「ビデオを保存」→ 写真アプリに入った" },
  { id: "mr-photos", text: "［写真だけ（MediaRecorder）］でも動画ができた（長さのずれを見る）" },
  { id: "tone", text: "［音つきの動画］で、ピーという音が聞こえた（音を出して再生）" },
  { id: "concat", text: "［動画どうしをつなぐ］で、3本の音の高さが順に変わって聞こえ、映像が止まらなかった" },
  { id: "mixed", text: "［写真と動画を混ぜる］で、動画の部分が動いていて、途中で止まらなかった" },
  { id: "styled", text: "［タイトル・日付・フレーム・切り替え］で、文字とフチが読め、写真がふわっと切り替わった" },
  { id: "long", text: "［長い動画（1分）］ができ、作るのにかかった時間を見た（任意：［2分］も）" },
  { id: "background", text: "作っている途中でホームへ戻る → 戻ったとき「途中で止まりました」などと出て、アプリは落ちなかった" },
  { id: "own", text: "［自分の写真・動画で試す］で数枚選んで作り、保存できた（選んだものはアプリに入らない）（任意）" },
  { id: "heat", text: "作っている間・作った後に、端末が熱くなりすぎない・ほかの画面（クイズ・音楽）が重くならない" },
]);

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readJson(storage, key, fallback) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? "null");
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // 覚えられないだけ（プライベートブラウズなど）
  }
}

export function loadChecklist(storage = defaultStorage()) {
  const saved = readJson(storage, MOVIE_LAB_CHECKLIST_KEY, {});
  return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
}

function saveChecklist(state, storage = defaultStorage()) {
  writeJson(storage, MOVIE_LAB_CHECKLIST_KEY, state);
}

// 【v442】結果の記録（この端末だけ・最大 40 行）。アプリのデータとは別の印（movieLab.*）
export function loadSavedResults(storage = defaultStorage()) {
  const saved = readJson(storage, MOVIE_LAB_RESULTS_KEY, []);
  return Array.isArray(saved) ? saved.filter((row) => row && typeof row === "object") : [];
}

export function saveResults(rows, storage = defaultStorage()) {
  writeJson(storage, MOVIE_LAB_RESULTS_KEY, rows.slice(-MAX_SAVED_RESULTS));
}

// 【v442】「今この試験をしています」の印。試験が終われば消す。開いたときに残っていれば、前回は途中で画面が閉じた（落ちた）
export function markRunning(test, storage = defaultStorage(), now = Date.now()) {
  writeJson(storage, MOVIE_LAB_RUNNING_KEY, { id: test.id, label: test.label, at: now });
}

export function clearRunning(storage = defaultStorage()) {
  try {
    storage?.removeItem(MOVIE_LAB_RUNNING_KEY);
  } catch {
    // そのまま
  }
}

// 前回途中で終わった試験があれば、結果の行にして返す（印は消す）。無ければ null
export function takeInterruptedRun(storage = defaultStorage()) {
  const running = readJson(storage, MOVIE_LAB_RUNNING_KEY, null);
  if (!running || typeof running !== "object") return null;
  clearRunning(storage);
  return { test: String(running.label ?? running.id ?? "?"), id: String(running.id ?? ""), ok: false, verdict: "NG", reason: "途中で画面が閉じた・再読み込みされた（メモリー不足で落ちた可能性）", at: Number(running.at) || null };
}

// 【v442】試験の記録だけを消す（movieLab.* で始まる印。アプリのデータ・切り替えには触れない）
export function clearLabRecords(storage = defaultStorage()) {
  const removed = [];
  try {
    const keys = [];
    for (let i = 0; i < (storage?.length ?? 0); i += 1) keys.push(storage.key(i));
    keys.filter((key) => typeof key === "string" && key.startsWith(MOVIE_LAB_KEY_PREFIX)).forEach((key) => {
      storage.removeItem(key);
      removed.push(key);
    });
  } catch {
    // 消せないだけ
  }
  return removed;
}

// ---- この端末でできること（開いたときに自動で調べる。何も作らない・送らない） ----
// 戻り値：[{ id, label, ok（true / false / null＝分からない）, detail }]
export async function collectCapabilities(env = globalThis) {
  const rows = [];
  const add = (id, label, ok, detail = "") => rows.push({ id, label, ok, detail });
  const nav = env.navigator ?? {};
  const support = await checkMovieSupport(STORY_MOVIE_SIZE, env).catch(() => ({ ok: false, codec: null, audioCodec: null }));
  add("video-encoder", "映像を作る（WebCodecs VideoEncoder・H.264 720×1280）", support.ok, support.ok ? support.codec : typeof env.VideoEncoder === "function" ? "H.264 を作れない" : "VideoEncoder が無い");
  add("audio-encoder", "音を作る（WebCodecs AudioEncoder・AAC）", Boolean(support.audioCodec), support.audioCodec ?? (typeof env.AudioEncoder === "function" ? "AAC を作れない" : "AudioEncoder が無い"));
  add("video-decoder", "動画を読む（WebCodecs VideoDecoder）", typeof env.VideoDecoder === "function", typeof env.VideoDecoder === "function" ? (labEngineFrom(env.location?.search ?? "") === "mediabunny" ? "あり（Mediabunny で動画を再生せずに読むのに使う）" : "あり（今の方式では使っていない）") : "無い");
  const recorder = typeof env.MediaRecorder === "function";
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].filter((type) => {
    try {
      return recorder && env.MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
  add("media-recorder", "画面の絵を録る（MediaRecorder）", recorder && types.length > 0, recorder ? types.join("・") || "対応する形式が無い" : "MediaRecorder が無い");
  const canvasStream = typeof env.HTMLCanvasElement?.prototype?.captureStream === "function";
  add("canvas-stream", "絵を動画の元にする（canvas.captureStream）", canvasStream, canvasStream ? "あり" : "無い");
  const rvfc = typeof env.HTMLVideoElement?.prototype?.requestVideoFrameCallback === "function";
  add("video-frame-callback", "動画のコマの時刻を知る（requestVideoFrameCallback）", rvfc, rvfc ? "あり（動画をつなぐときの長さが正確）" : "無い（少し不正確な方法で代わりにする）");
  add("offline-audio", "動画の音を取り出す（OfflineAudioContext）", typeof env.OfflineAudioContext === "function", "");
  let shareFiles = null;
  try {
    shareFiles = typeof nav.canShare === "function" ? nav.canShare({ files: [new env.File([new Uint8Array(8)], "check.mp4", { type: "video/mp4" })] }) : false;
  } catch {
    shareFiles = false;
  }
  add("share-video", "共有シートで動画を渡す（写真アプリへ保存）", shareFiles, shareFiles ? "あり" : "無い（ダウンロードになる）");
  try {
    const estimate = await nav.storage?.estimate?.();
    const free = estimate && Number.isFinite(estimate.quota) ? Math.max(0, estimate.quota - (estimate.usage ?? 0)) : null;
    add("storage", "このアプリが使える空き（目安）", free === null ? null : free > 300 * 1048576, free === null ? "分からない" : `${Math.round(free / 1048576)}MB`);
  } catch {
    add("storage", "このアプリが使える空き（目安）", null, "分からない");
  }
  add("memory", "端末のメモリー（目安・Chrome 系だけ）", null, Number(nav.deviceMemory) > 0 ? `${nav.deviceMemory}GB 以上` : "分からない（iPhone の Safari は教えない）");
  const standalone = env.matchMedia?.("(display-mode: standalone)")?.matches || nav.standalone === true;
  add("mode", "開き方", null, standalone ? "ホーム画面のアプリ" : "ブラウザ");
  add("browser", "ブラウザ", null, browserName(String(nav.userAgent ?? "")));
  return rows;
}

// ブラウザの名前と版だけ（端末の細かい情報は出さない）
export function browserName(ua) {
  const ios = ua.match(/OS (\d+)_(\d+)/);
  const safari = ua.match(/Version\/(\d+(?:\.\d+)?)/);
  if (/iPhone|iPad|iPod/.test(ua)) return `iPhone / iPad（iOS ${ios ? `${ios[1]}.${ios[2]}` : "?"}${safari ? `・Safari ${safari[1]}` : ""}）`;
  const edge = ua.match(/Edg\/(\d+)/);
  if (edge) return `Edge ${edge[1]}`;
  const chrome = ua.match(/Chrome\/(\d+)/);
  if (chrome) return `${/Android/.test(ua) ? "Android・" : ""}Chrome ${chrome[1]}`;
  if (safari) return `Safari ${safari[1]}`;
  return "そのほか";
}

// ---- 試験用の絵・音（利用者のデータは使わない） ----
const COLORS = ["#ff4f96", "#7a5cff", "#21b6a8", "#ffb020", "#3d8bfd", "#e8590c"];
export function labPicture(index, { width = 720, height = 1280, label = "試験の絵", detail = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, COLORS[index % COLORS.length]);
  gradient.addColorStop(1, "#1a0b24");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  if (detail) {
    // 【v442】画質の試験：細かい市松模様と小さな字（圧縮で崩れやすい所）
    const cell = Math.max(4, Math.round(width / 90));
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let y = 0; y < height * 0.25; y += cell) for (let x = (y / cell) % 2 === 0 ? 0 : cell; x < width; x += cell * 2) ctx.fillRect(x, y, cell, cell);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `600 ${Math.round(width * 0.03)}px sans-serif`;
    for (let line = 0; line < 6; line += 1) ctx.fillText(`小さな字の試験 ${index + 1}-${line + 1} 2026/12/07 ＝LOVE`, width * 0.06, height * 0.75 + line * width * 0.045);
  }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${Math.round(width * 0.32)}px sans-serif`;
  ctx.fillText(String(index + 1), width / 2, height / 2);
  ctx.font = `700 ${Math.round(width * 0.05)}px sans-serif`;
  ctx.fillText(label, width / 2, height / 2 + width * 0.25);
  return canvas;
}

function canvasBlob(canvas, type = "image/jpeg") {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), type, 0.9));
}

// 合成の音つき動画（色が変わる絵＋ピーという音。楽曲ではない）を WebCodecs で作る。動画をつなぐ・音を取り出す試験の元にする
export async function makeToneVideo({ seconds = 3, width = 640, height = 360, frequency = 660, hueStart = 0, env = globalThis } = {}) {
  const support = await checkMovieSupport({ width, height }, env);
  if (!support.ok) throw Object.assign(new Error("no-webcodecs"), { code: support.reason });
  const { Muxer, ArrayBufferTarget } = await import(MUXER_URL);
  const rate = 48000;
  const withAudio = Boolean(support.audioCodec);
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width, height, frameRate: 30 }, ...(withAudio ? { audio: { codec: "aac", sampleRate: rate, numberOfChannels: 1 } } : {}), fastStart: "in-memory" });
  let failure = null;
  const video = new env.VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (error) => (failure = error) });
  video.configure({ codec: support.codec, width, height, bitrate: 1_000_000, framerate: 30, avc: { format: "avc" } });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const frames = Math.round(seconds * 30);
  for (let i = 0; i < frames; i += 1) {
    ctx.fillStyle = `hsl(${(hueStart + i * 6) % 360}, 70%, 55%)`;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${Math.round(height * 0.3)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${(i / 30).toFixed(1)}s`, width / 2, height / 2);
    const frame = new env.VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / 30), duration: Math.round(1e6 / 30) });
    video.encode(frame, { keyFrame: i % 60 === 0 });
    frame.close();
    while (video.encodeQueueSize > 6 && !failure) await new Promise((resolve) => setTimeout(resolve, 4));
  }
  await video.flush();
  video.close();
  if (withAudio) {
    const audio = new env.AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (error) => (failure = error) });
    audio.configure({ codec: support.audioCodec, sampleRate: rate, numberOfChannels: 1, bitrate: 96000 });
    const block = 1024;
    const totalSamples = Math.round(seconds * rate);
    for (let start = 0; start < totalSamples; start += block) {
      const length = Math.min(block, totalSamples - start);
      const data = new Float32Array(length);
      for (let i = 0; i < length; i += 1) data[i] = 0.2 * Math.sin((2 * Math.PI * frequency * (start + i)) / rate);
      const chunk = new env.AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: length, numberOfChannels: 1, timestamp: Math.round((start * 1e6) / rate), data });
      audio.encode(chunk);
      chunk.close();
    }
    await audio.flush();
    audio.close();
  }
  if (failure) throw failure;
  muxer.finalize();
  return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), audio: withAudio };
}

function waitEvent(target, name, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    target.addEventListener(
      name,
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
    target.addEventListener(
      "error",
      () => {
        clearTimeout(timer);
        reject(new Error("unplayable"));
      },
      { once: true },
    );
  });
}

// できた動画の本当の長さ（<video> で読む。WebM の長さが分からないときは最後へ動かして知る）
export async function probeMovie(blob) {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  const url = URL.createObjectURL(blob);
  try {
    video.src = url;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error("unplayable"));
      setTimeout(() => reject(new Error("timeout")), 10000);
    });
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e7;
      await new Promise((resolve) => {
        video.ontimeupdate = resolve;
        setTimeout(resolve, 3000);
      });
    }
    return { duration: Number.isFinite(video.duration) ? Math.round(video.duration * 100) / 100 : null, width: video.videoWidth, height: video.videoHeight, playable: true };
  } catch (error) {
    return { duration: null, width: 0, height: 0, playable: false, reason: error.message };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

// 【v442】画質：できた動画の決まった時刻のコマを読み、元の絵と比べる（PSNR・dB。大きいほど元に近い。30dB 以上ならふつうに見て差が分かりにくい目安）
// points：[{ time（秒）, picture（canvas） }]。比べるのは縮めた絵（180×320）なので、細かい所の崩れは少し甘く出る
export async function measureQuality(blob, points, { width = 180, height = 320 } = {}) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(blob);
  const made = document.createElement("canvas");
  const source = document.createElement("canvas");
  made.width = source.width = width;
  made.height = source.height = height;
  const madeCtx = made.getContext("2d", { willReadFrequently: true });
  const sourceCtx = source.getContext("2d", { willReadFrequently: true });
  const scores = [];
  try {
    video.src = url;
    await waitEvent(video, "loadeddata", 10000);
    for (const point of points) {
      video.currentTime = point.time;
      await waitEvent(video, "seeked", 8000);
      await new Promise((resolve) => setTimeout(resolve, 60));
      madeCtx.drawImage(video, 0, 0, width, height);
      sourceCtx.drawImage(point.picture, 0, 0, width, height);
      const a = madeCtx.getImageData(0, 0, width, height).data;
      const b = sourceCtx.getImageData(0, 0, width, height).data;
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) {
        const dr = a[i] - b[i];
        const dg = a[i + 1] - b[i + 1];
        const db = a[i + 2] - b[i + 2];
        sum += dr * dr + dg * dg + db * db;
      }
      const mse = sum / ((a.length / 4) * 3);
      scores.push(mse === 0 ? 99 : Math.round(10 * Math.log10((255 * 255) / mse) * 10) / 10);
    }
  } catch (error) {
    return { ok: false, reason: error.message, scores };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
    made.width = made.height = source.width = source.height = 0;
  }
  return { ok: scores.length > 0, scores, min: Math.min(...scores), average: Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10 };
}

// MediaRecorder：canvas に絵を描きながら、実際の時間で録る（写真だけ。tone=true なら合成の音も録る）
export async function recordWithMediaRecorder({ count = 5, secondsEach = 2, width = 720, height = 1280, tone = false, signal = null, env = globalThis } = {}) {
  if (typeof env.MediaRecorder !== "function" || typeof env.HTMLCanvasElement?.prototype?.captureStream !== "function") throw Object.assign(new Error("no-recorder"), { code: "no-recorder" });
  const mimeType = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((type) => env.MediaRecorder.isTypeSupported(type)) ?? "";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const pictures = Array.from({ length: count }, (_, i) => labPicture(i, { width, height, label: "MediaRecorder" }));
  ctx.drawImage(pictures[0], 0, 0);
  const stream = canvas.captureStream(30);
  let audioContext = null;
  if (tone && typeof env.AudioContext === "function") {
    audioContext = new env.AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    gain.gain.value = 0.15;
    const destination = audioContext.createMediaStreamDestination();
    oscillator.frequency.value = 660;
    oscillator.connect(gain).connect(destination);
    oscillator.start();
    destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  }
  const recorder = new env.MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 3_000_000 } : undefined);
  const chunks = [];
  recorder.ondataavailable = (event) => event.data?.size && chunks.push(event.data);
  const stopped = new Promise((resolve) => (recorder.onstop = resolve));
  const started = performance.now();
  recorder.start(1000);
  const total = count * secondsEach * 1000;
  await new Promise((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - started;
      if (elapsed >= total || signal?.aborted) return resolve();
      ctx.drawImage(pictures[Math.min(count - 1, Math.floor(elapsed / (secondsEach * 1000)))], 0, 0);
      // 毎コマ少し描き足す（止まった絵だと、コマを出さないブラウザがある）
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(0, height - 12, (width * elapsed) / total, 12);
      requestAnimationFrame(tick);
    };
    tick();
  });
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  audioContext?.close?.();
  pictures.forEach((picture) => {
    picture.width = 0;
    picture.height = 0;
  });
  if (signal?.aborted) throw Object.assign(new Error("aborted"), { code: "aborted" });
  return { blob: new Blob(chunks, { type: (mimeType || chunks[0]?.type || "video/webm").split(";")[0] }), mimeType: mimeType || chunks[0]?.type || "", expected: total / 1000, ms: Math.round(performance.now() - started) };
}

// 写真だけの材料（試験の絵 count 枚 × secondsEach 秒）
function labPhotoSources(count, secondsEach, { detail = false, label = "試験の絵" } = {}) {
  return Array.from({ length: count }, (_, i) => ({ kind: "photo", label: `絵${i + 1}`, seconds: secondsEach, render: async () => labPicture(i, { detail, label }) }));
}

function dateOf(file) {
  const time = Number(file?.lastModified);
  if (!Number.isFinite(time) || time <= 0) return "";
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// 【v442】自分で選んだファイル（この画面の中だけで使う・保存しない）を思い出動画の材料の形にする
export function itemsFromFiles(files) {
  return Array.from(files ?? [])
    .filter((file) => /^(image|video)\//.test(file?.type ?? ""))
    .slice(0, MOVIE_LAB_FILE_LIMIT)
    .map((file, i) => ({ id: `lab-file-${i}`, kind: file.type.startsWith("video/") ? "video" : "photo", title: `選んだ${file.type.startsWith("video/") ? "動画" : "写真"} ${i + 1}`, date: dateOf(file), loadBlob: async () => file }));
}

// 試験のとおりに作る（画面と同じ処理。テストからも呼ぶ）。戻り値：{ blob, expected, ms, method, audio, heapMB?, note?, quality?, stopMs? }
// options.files：［自分の写真・動画で試す］のファイル（kind "files" のとき）。options.scale：長さを縮める（テスト用。1 = 画面と同じ）
export async function runLabTest(kind, { signal = null, onProgress = () => {}, env = globalThis, files = null, scale = 1, engine = "current" } = {}) {
  const mb = engine === "mediabunny";
  const build = (sources, options) => (mb ? buildMovieMb(sources, options) : buildMovie(sources, options));
  const started = performance.now();
  const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
  let heapMax = heap();
  const progress = (value) => {
    const h = heap();
    if (h !== null && h > heapMax) heapMax = h;
    onProgress(value);
  };
  const photoItem = (i) => ({ id: `lab-${i}`, kind: "photo", title: `試験の絵 ${i + 1}`, date: "2026-12-07", loadBlob: () => canvasBlob(labPicture(i, { width: 1080, height: 1440, label: "試験の絵" })) });
  const finish = async (made, extra = {}) => ({ ...made, ms: Math.round(performance.now() - started), heapMB: heapMax, method: extra.method ?? (mb ? `Mediabunny（WebCodecs・${made.target === "opfs" ? "作業用ファイルに少しずつ" : "メモリー"}）` : "WebCodecs"), engine, ...extra });
  const story = (sources, withAudio = false, extra = {}) =>
    build(sources, { ...STORY_MOVIE_SIZE, withAudio, signal, loadVideo: (blob) => loadVideoBlob(blob), onProgress: ({ done, total }) => progress(total ? done / total : 0), env, ...extra });
  if (kind === "wc-photos") {
    const movie = await story(labPhotoSources(5, 2));
    return finish({ blob: movie.blob, expected: movie.duration, audio: false });
  }
  if (kind === "quality") {
    const count = 5;
    const movie = await story(labPhotoSources(count, 2, { detail: true }));
    const pictures = Array.from({ length: count }, (_, i) => labPicture(i, { detail: true }));
    const quality = await measureQuality(
      movie.blob,
      pictures.map((picture, i) => ({ time: i * 2 + 1, picture })),
    );
    pictures.forEach((picture) => (picture.width = picture.height = 0));
    return finish({ blob: movie.blob, expected: movie.duration, audio: false, quality });
  }
  if (kind === "long120-opfs") {
    // 【研究】2分を、端末の中の作業用ファイル（OPFS）へ少しずつ書く（Mediabunny だけ）。メモリーを抑えられるか
    if (!mb) throw Object.assign(new Error("mediabunny-only"), { code: "mediabunny-only" });
    if (typeof env.FileSystemFileHandle === "undefined" || !("createWritable" in env.FileSystemFileHandle.prototype)) throw Object.assign(new Error("no-opfs"), { code: "no-opfs" });
    const seconds = MOVIE_MAX_SECONDS * scale;
    const count = Math.max(1, Math.round(seconds / 2));
    const movie = await story(labPhotoSources(count, seconds / count, { label: "長い動画の試験" }), false, { target: "opfs" });
    const result = await finish({ blob: movie.blob, expected: movie.duration, audio: false, target: "opfs" });
    // 作業用ファイルはこの試験のためだけ：確かめたら消す（File は消す前に中身を写しておく＝プレビュー用）
    result.blob = new Blob([await movie.blob.arrayBuffer()], { type: "video/mp4" });
    await removeWorkFile(env);
    return result;
  }
  if (kind === "long60" || kind === "long120") {
    const seconds = (kind === "long60" ? 60 : MOVIE_MAX_SECONDS) * scale;
    const count = Math.max(1, Math.round(seconds / 2));
    const movie = await story(labPhotoSources(count, seconds / count, { label: "長い動画の試験" }));
    return finish({ blob: movie.blob, expected: movie.duration, audio: false });
  }
  if (kind === "cancel") {
    // 長い動画（1分）を作り始め、1.5秒後に「やめる」と同じことをする → どれだけ早く止まるか
    const inner = new AbortController();
    const forward = () => inner.abort();
    signal?.addEventListener?.("abort", forward, { once: true });
    const abortAfter = 1500 * scale;
    let abortedAt = null;
    const timer = setTimeout(() => {
      abortedAt = performance.now();
      inner.abort();
    }, abortAfter);
    try {
      await build(labPhotoSources(30, 2), { ...STORY_MOVIE_SIZE, withAudio: false, signal: inner.signal, onProgress: ({ done, total }) => progress(total ? done / total : 0), env });
      return finish({ blob: null, expected: null, audio: false, stopMs: null, cancelled: false }, { note: "1.5秒で止める前に作り終わりました（とても速い端末）。" });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (error?.code !== "aborted") throw error;
      return finish({ blob: null, expected: null, audio: false, cancelled: true, stopMs: abortedAt === null ? null : Math.round(performance.now() - abortedAt) });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", forward);
    }
  }
  if (kind === "mr-photos" || kind === "mr-tone") {
    const recorded = await recordWithMediaRecorder({ count: 5, secondsEach: 2, tone: kind === "mr-tone", signal, env });
    return finish({ blob: recorded.blob, expected: recorded.expected, audio: kind === "mr-tone" }, { method: `MediaRecorder（${recorded.mimeType || "形式不明"}）` });
  }
  if (kind === "tone") {
    const tone = await makeToneVideo({ seconds: 6, env });
    return finish({ blob: tone.blob, expected: 6, audio: tone.audio }, { note: tone.audio ? "" : "この端末では音（AAC）を作れないため、映像だけです。" });
  }
  if (kind === "concat") {
    // 動画どうしをつなぐ：合成の動画 3本（音の高さ 440・660・880Hz、色も違う）を順に
    const parts = [];
    for (const [i, frequency] of [440, 660, 880].entries()) parts.push(await makeToneVideo({ seconds: 3, frequency, hueStart: i * 120, env }));
    const items = parts.map((part, i) => ({ id: `lab-v${i}`, kind: "video", title: `合成の動画 ${i + 1}`, date: "2026-12-07", loadBlob: async () => part.blob }));
    const options = { ...DEFAULT_MOVIE_OPTIONS, style: "simple", titleCard: false, showDate: false, fade: false, videoLimit: 0 };
    const sources = await sourcesFromComposition(planComposition(items, options), options, "");
    const movie = await story(sources, true);
    return finish({ blob: movie.blob, expected: movie.duration, audio: movie.audio, skipped: movie.skipped }, { note: parts.some((part) => !part.audio) ? "この端末では音（AAC）を作れないため、映像だけです。" : "" });
  }
  if (kind === "mixed" || kind === "styled") {
    const tone = await makeToneVideo({ seconds: 4, env });
    const items = [photoItem(0), { id: "lab-v", kind: "video", title: "合成の動画", date: "2026-12-07", loadBlob: async () => tone.blob }, photoItem(1), photoItem(2)];
    const options = kind === "styled" ? { ...DEFAULT_MOVIE_OPTIONS, style: "live", photoSeconds: 2, videoLimit: 0 } : { ...DEFAULT_MOVIE_OPTIONS, style: "simple", titleCard: false, showDate: false, fade: false, photoSeconds: 2, videoLimit: 0 };
    const plan = planComposition(items, options);
    const sources = await sourcesFromComposition(plan, options, kind === "styled" ? "試験のタイトル（思い出ムービー）" : "");
    const movie = await story(sources, true);
    return finish({ blob: movie.blob, expected: movie.duration, audio: movie.audio, skipped: movie.skipped });
  }
  if (kind === "files") {
    const items = itemsFromFiles(files);
    if (items.length === 0) throw Object.assign(new Error("empty"), { code: "empty" });
    const options = { ...DEFAULT_MOVIE_OPTIONS };
    const sources = await sourcesFromComposition(planComposition(items, options), options, "自分の写真・動画の試験");
    const movie = await story(sources, true);
    return finish({ blob: movie.blob, expected: movie.duration, audio: movie.audio, skipped: movie.skipped }, { note: movie.skipped.length ? `読めなかった動画：${movie.skipped.length}本（この端末で再生できない形式の可能性）` : "" });
  }
  throw new Error(`unknown test ${kind}`);
}

// auto：［全部を順番に試す］に入れる（重い 2分・録る方式＋音は入れない）。listen / look：目と耳で確かめること
export const MOVIE_LAB_TESTS = Object.freeze([
  { id: "wc-photos", label: "写真だけ（WebCodecs）", note: "試験の絵5枚×2秒＝10秒。いちばん基本の作り方", auto: true },
  { id: "quality", label: "画質を測る", note: "細かい模様と小さな字の絵5枚。元の絵とどれだけ近いかを数字（dB）で", auto: true },
  { id: "tone", label: "音つきの動画", note: "合成のピーという音（楽曲ではない）つき 6秒。音を作れるかを見る", auto: true, listen: "ピーという音が聞こえるか" },
  { id: "concat", label: "動画どうしをつなぐ", note: "合成の動画3本（音の高さが違う）を1本に。9秒", auto: true, listen: "音の高さが3回変わるか・映像が止まらないか" },
  { id: "mixed", label: "写真と動画を混ぜる", note: "絵＋合成の動画（音つき）＋絵2枚。動画をつなぐ・音を取り出す", auto: true, look: "動画の部分が動いているか" },
  { id: "styled", label: "タイトル・日付・フレーム・切り替え", note: "思い出動画と同じ描き方（ライブの夜のフチ・タイトル・日付・ふわっと切り替え）", auto: true, look: "文字とフチが読めるか・ふわっと切り替わるか" },
  { id: "cancel", label: "途中でやめる", note: "1分の動画を作り始め、1.5秒後にやめる。すぐ止まるか", auto: true },
  { id: "long60", label: "長い動画（1分）", note: "試験の絵30枚×2秒。時間とメモリー", auto: true },
  { id: "mr-photos", label: "写真だけ（MediaRecorder）", note: "同じ10秒を「録る」方式で。10秒かかる・長さがずれることがある", auto: true },
  { id: "long120", label: "長い動画（2分・いちばん長い）", note: "試験の絵60枚×2秒。重いので［全部］には入れていません" },
  { id: "long120-opfs", label: "長い動画（2分）を作業用ファイルへ（研究）", note: "Mediabunny のときだけ。端末の中の作業用ファイルに少しずつ書いて、メモリーを抑える。終わったら消す" },
  { id: "mr-tone", label: "録る方式＋音（MediaRecorder）", note: "合成の音を一緒に録る。音と絵がずれないか", listen: "音と絵がずれないか" },
]);

// 【v442】失敗のわけを短い言葉に（判定の表に出す。元の記号も括弧で残す＝取りまとめ役が調べやすい）
const ERROR_WORDS = Object.freeze({
  "no-webcodecs": "動画を作る仕組み（WebCodecs）が無い",
  "no-h264": "H.264 の動画を作れない",
  "no-recorder": "録る仕組み（MediaRecorder）が無い",
  aborted: "やめた",
  stalled: "途中で止まった（アプリから離れた・動画を読めない）",
  "video-read": "動画を読み込めない",
  empty: "動画にできるものが無い",
  muxer: "MP4 を組み立てる部品を読めない",
  encode: "作る途中で失敗（メモリー不足の可能性）",
});
export function errorWords(error) {
  const code = String(error ?? "").split(":")[0].trim();
  return ERROR_WORDS[code] ? `${ERROR_WORDS[code]}（${code}）` : String(error ?? "");
}

// 【v442】自動で分かる所の判定。verdict：OK（期待どおり）／確認（動いたが目・耳か数字を見てほしい）／NG（できなかった）
export function judgeLabResult(testId, row) {
  const test = MOVIE_LAB_TESTS.find((item) => item.id === testId) ?? { id: testId };
  if (testId === "cancel") {
    if (row.error) return { verdict: "NG", reason: errorWords(row.error) };
    if (row.cancelled === false) return { verdict: "確認", reason: "止める前に作り終わった" };
    return row.stopMs !== null && row.stopMs <= 2000 ? { verdict: "OK", reason: `${row.stopMs}ms で止まった` } : { verdict: "NG", reason: `止まるまで ${row.stopMs ?? "?"}ms（2秒より遅い）` };
  }
  if (row.error) return { verdict: "NG", reason: errorWords(row.error) };
  if (!row.ok) return { verdict: "NG", reason: "できた動画をこの端末で再生できない" };
  const drift = Number.isFinite(row.duration) && Number.isFinite(row.expected) ? Math.abs(row.duration - row.expected) : null;
  const notes = [];
  let verdict = "OK";
  if (String(row.method ?? "").startsWith("MediaRecorder")) {
    if (drift === null || drift > 0.5) {
      verdict = "確認";
      notes.push(`長さが ${drift === null ? "分からない" : `${Math.round(drift * 100) / 100}秒ずれた`}`);
    }
  } else if (drift === null || drift > 0.25) {
    verdict = "NG";
    notes.push(`長さが ${drift === null ? "分からない" : `${Math.round(drift * 100) / 100}秒ずれた`}`);
  }
  if (testId === "quality") {
    const q = row.quality;
    if (!q?.ok) {
      verdict = "NG";
      notes.push(`画質を測れなかった（${q?.reason ?? "?"}）`);
    } else {
      notes.push(`画質 平均 ${q.average}dB・最低 ${q.min}dB`);
      if (q.min < 25) verdict = "NG";
      else if (q.min < 30 && verdict === "OK") verdict = "確認";
    }
  }
  if (["tone", "concat", "mixed", "styled", "mr-tone", "files"].includes(testId) && !row.audio) {
    if (verdict === "OK") verdict = "確認";
    notes.push("音が入っていない（この端末は音を作れない・取り出せない）");
  }
  if (row.skipped?.length) {
    verdict = verdict === "OK" ? "確認" : verdict;
    notes.push(`入らなかった動画 ${row.skipped.length}本`);
  }
  if (test.listen || test.look) notes.push(`目と耳で：${[test.look, test.listen].filter(Boolean).join("・")}`);
  return { verdict, reason: notes.join("・") || "長さ・再生とも予定どおり" };
}

// ---- 画面 ----
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  });
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

function ensureStyles(doc = document) {
  if (doc.getElementById(STYLE_ID)) return;
  const link = doc.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = new URL("../css/movieLab.css", import.meta.url).href;
  doc.head.append(link);
}

const mark = (ok) => (ok === true ? "○" : ok === false ? "×" : "—");
const mb = (bytes) => `${Math.round((bytes / 1048576) * 10) / 10}MB`;

// 【v442】アプリのデータに触れていないかの目安（localStorage の movieLab.* 以外の項目の数・IndexedDB の数）
export async function appDataFootprint(storage = defaultStorage(), idb = globalThis.indexedDB) {
  let keys = null;
  try {
    keys = 0;
    for (let i = 0; i < (storage?.length ?? 0); i += 1) if (!String(storage.key(i)).startsWith(MOVIE_LAB_KEY_PREFIX)) keys += 1;
  } catch {
    keys = null;
  }
  let databases = null;
  try {
    databases = typeof idb?.databases === "function" ? (await idb.databases()).length : null;
  } catch {
    databases = null;
  }
  return { keys, databases };
}

// 結果の1行（コピーにも画面にも使う）
export function resultLine(row) {
  const head = `[${row.verdict ?? (row.ok ? "OK" : "NG")}] ${row.test}`;
  if (row.cancelled !== undefined) return `${head}：途中でやめる・${row.cancelled ? `止まるまで ${row.stopMs ?? "?"}ms` : "止める前に終わった"}${row.heapMB ? `・JS ${row.heapMB}MB` : ""}${row.reason ? `（${row.reason}）` : ""}`;
  if (row.duration === undefined) return `${head}：${row.reason ?? row.error ?? ""}`;
  const parts = [
    row.method,
    `長さ ${row.duration ?? "?"}秒（予定 ${Number.isFinite(row.expected) ? Math.round(row.expected * 100) / 100 : "?"}秒）`,
    mb(row.size),
    row.video,
    `作るのに ${Math.round(row.ms / 100) / 10}秒`,
    row.heapMB ? `JS ${row.heapMB}MB` : "",
    row.audio ? "音あり" : "",
    row.quality?.ok ? `画質 ${row.quality.average}dB（最低 ${row.quality.min}）` : "",
    row.saved ? `保存：${row.saved}` : "",
    row.hidden ? "途中でアプリから離れた" : "",
  ].filter(Boolean);
  return `${head}：${parts.join("・")}${row.reason ? `（${row.reason}）` : ""}`;
}

let current = null;
export function closeMovieLab() {
  current?.close();
}

// mode："overlay"（アプリの中の重ねた画面）／"page"（movie-lab.html。閉じるとアプリへ戻る）
export function openMovieLab({ storage = defaultStorage(), env = globalThis, mode = "overlay", parent = null, onClose = null, engine = labEngineFrom() } = {}) {
  current?.close();
  ensureStyles();
  const results = [];
  const previous = loadSavedResults(storage);
  const interrupted = takeInterruptedRun(storage);
  if (interrupted) {
    previous.push(interrupted);
    saveResults(previous, storage);
  }
  let capabilities = [];
  let made = null; // { url, blob }
  let controller = null;
  let footprintBefore = null;
  const capsBody = el("tbody", { id: "movie-lab-caps" }, el("tr", {}, el("td", { colspan: "3", text: "調べています…" })));
  const status = el("p", { class: "movie-lab-status", id: "movie-lab-status", role: "status", "aria-live": "polite" });
  const resultBox = el("div", { class: "movie-lab-result", id: "movie-lab-result" });
  const logList = el("ul", { class: "movie-lab-log", id: "movie-lab-log" });
  const judgeBody = el("tbody", { id: "movie-lab-judge" });
  const judgeTable = el("table", { class: "movie-lab-table movie-lab-judge", id: "movie-lab-judge-table", hidden: true }, el("thead", {}, el("tr", {}, el("th", { text: "試験" }), el("th", { text: "判定" }), el("th", { text: "わけ" }))), judgeBody);
  const cancel = el("button", { type: "button", class: "secondary-button", id: "movie-lab-cancel", hidden: true, text: "やめる", onclick: () => controller?.abort() });
  const runAll = el("button", { type: "button", class: "primary-button", id: "movie-lab-run-all", text: "全部を順番に試す（2〜5分ほど）", onclick: () => runSequence(MOVIE_LAB_TESTS.filter((test) => test.auto)) });
  const buttons = MOVIE_LAB_TESTS.map((test) =>
    el("button", { type: "button", class: "movie-lab-test", id: `movie-lab-run-${test.id}`, onclick: () => runSequence([test]) }, el("b", { text: test.label }), el("small", { text: test.note })),
  );
  const fileInput = el("input", { type: "file", id: "movie-lab-files", accept: "image/*,video/*", multiple: true, class: "movie-lab-file" });
  const fileButton = el("button", { type: "button", class: "secondary-button", id: "movie-lab-run-files", text: "選んだもので作る", disabled: true });
  fileInput.addEventListener("change", () => (fileButton.disabled = !fileInput.files?.length));
  fileButton.addEventListener("click", () => runSequence([{ id: "files", label: "自分の写真・動画で試す" }], { files: Array.from(fileInput.files ?? []) }));
  const allButtons = [runAll, ...buttons, fileButton];
  const checks = loadChecklist(storage);
  const checklist = el(
    "ol",
    { class: "movie-lab-checklist", id: "movie-lab-checklist" },
    MOVIE_LAB_CHECKLIST.map((item) => {
      const box = el("input", { type: "checkbox", id: `movie-lab-check-${item.id}` });
      box.checked = checks[item.id] === true;
      box.addEventListener("change", () => {
        checks[item.id] = box.checked;
        saveChecklist(checks, storage);
      });
      return el("li", {}, el("label", {}, box, el("span", { text: item.text })));
    }),
  );
  const copyStatus = el("span", { class: "movie-lab-copied", id: "movie-lab-copy-status", role: "status" });
  const previousBox = el("div", { id: "movie-lab-previous" });
  const footprintText = el("p", { class: "movie-lab-note", id: "movie-lab-footprint" });
  let hiddenDuringRun = false;
  const onVisibility = () => {
    if (controller && document.visibilityState === "hidden") hiddenDuringRun = true;
  };
  const close = () => {
    controller?.abort();
    if (made?.url) URL.revokeObjectURL(made.url);
    made = null;
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisibility);
    if (current === handle) current = null;
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key === "Escape" && mode === "overlay") close();
  };
  const isPage = mode === "page";
  const lead = isPage
    ? "アプリ本体とは切り離した試験のページです。クイズ・フレンド・ランキングの通信も、アプリに保存した写真・動画・アルバム・履歴も読み込みません。試験用の絵と合成の音だけで短い動画を作り、この端末でどこまでできるかを確かめます。どこへも送りません。"
    : "試験中の機能です（ふつうの画面には出していません）。試験用の絵と合成の音だけで短い動画を作り、この端末でどこまでできるかを確かめます。アプリに保存したあなたの写真・動画・アルバムは使いません・変えません。どこへも送りません。";
  const overlay = el(
    "div",
    { class: isPage ? "movie-lab is-page" : "modal-overlay movie-lab", id: OVERLAY_ID, role: isPage ? "main" : "dialog", "aria-modal": isPage ? null : "true", "aria-label": "思い出ムービーの試験画面" },
    el(
      "div",
      { class: "movie-lab-panel" },
      el(
        "div",
        { class: "movie-lab-head" },
        el("h2", { text: engine === "mediabunny" ? "思い出ムービーの試験画面（Mediabunny・研究）" : "思い出ムービーの試験画面" }),
        el("button", { type: "button", class: "movie-lab-close", id: "movie-lab-close", "aria-label": isPage ? "アプリへ戻る" : "閉じる", text: "×", onclick: () => close() }),
      ),
      el("p", { class: "movie-lab-lead", text: lead }),
      interrupted ? el("p", { class: "movie-lab-status is-error", id: "movie-lab-interrupted", text: `前回、「${interrupted.test}」の途中で画面が閉じました（メモリー不足で落ちた可能性があります）。結果に NG として残しました。` }) : null,
      el("p", { class: "movie-lab-note", id: "movie-lab-engine", text: `作り方：${engineLabel(engine)}。` }, el("a", { href: engine === "mediabunny" ? "?engine=current" : "?engine=mediabunny", id: "movie-lab-engine-switch", text: engine === "mediabunny" ? "今の方式に切り替える" : "Mediabunny（研究）に切り替える" })),
      el("h3", { text: "1. 試す" }),
      el("p", { class: "movie-lab-note", text: "まず［全部を順番に試す］を押して、終わるまでこの画面を開いたままにしてください。1つずつ試すこともできます。" }),
      el("div", { class: "movie-lab-actions" }, runAll, cancel),
      status,
      judgeTable,
      resultBox,
      el("details", { class: "movie-lab-more", id: "movie-lab-one-by-one" }, el("summary", { text: "1つずつ試す（保存の確認・2分の動画・録る方式＋音）" }), el("div", { class: "movie-lab-tests" }, buttons)),
      el(
        "details",
        { class: "movie-lab-more", id: "movie-lab-own" },
        el("summary", { text: "自分の写真・動画で試す（任意）" }),
        el("p", { class: "movie-lab-note", text: `ここで選んだ写真・動画は、この画面の中だけで使います。アプリ（思い出アルバムなど）には入れません・保存しません・どこへも送りません。最大 ${MOVIE_LAB_FILE_LIMIT} 個・できる動画は最大 ${MOVIE_MAX_SECONDS / 60} 分。アプリの楽曲は入れません。` }),
        el("div", { class: "movie-lab-actions" }, fileInput, fileButton),
      ),
      el("h3", { text: "2. この端末でできること（開いたときに自動で調べました）" }),
      el("table", { class: "movie-lab-table" }, el("thead", {}, el("tr", {}, el("th", { text: "できること" }), el("th", { text: "" }), el("th", { text: "くわしく" }))), capsBody),
      el("h3", { text: "3. 結果（この端末にだけ残します）" }),
      logList,
      previousBox,
      footprintText,
      el(
        "div",
        { class: "movie-lab-actions" },
        el("button", { type: "button", class: "secondary-button", id: "movie-lab-copy", text: "結果の文字をコピー（動画は含みません）", onclick: () => copyResults() }),
        el("button", { type: "button", class: "secondary-button", id: "movie-lab-clear", text: "試験の記録を消す", onclick: () => clearRecords() }),
        copyStatus,
      ),
      el("h3", { text: "4. 実機で確かめること（チェックはこの端末にだけ残ります）" }),
      checklist,
      el(
        "p",
        { class: "movie-lab-note", text: "作った動画は自動ではアルバムに入りません。アプリの楽曲は動画に入れません。アルバムの写真で試すとき（アプリの中）：推しフォトスタジオ → 思い出アルバム →［▶ スライドショー］など → 右上の［設定］→「この写真・動画で思い出動画を作る（試験中）」（アルバムは読むだけで、変えません）。" },
      ),
    ),
  );
  if (!isPage) overlay.style.zIndex = "96";

  function showMade(out, row) {
    if (made?.url) URL.revokeObjectURL(made.url);
    made = null;
    if (!out.blob) return resultBox.replaceChildren();
    const url = URL.createObjectURL(out.blob);
    made = { url, blob: out.blob };
    const preview = el("video", { class: "movie-lab-preview", id: "movie-lab-preview", controls: true, playsinline: true, preload: "metadata", src: url });
    preview.playsInline = true;
    const saveStatus = el("p", { class: "movie-lab-note", id: "movie-lab-save-status", role: "status" });
    const save = el("button", { type: "button", class: "primary-button", id: "movie-lab-save", text: isAppleTouchDevice() ? "端末に保存（共有シート →「ビデオを保存」）" : "端末に保存（ダウンロード）" });
    save.addEventListener("click", async () => {
      save.disabled = true;
      const extension = /webm/.test(out.blob.type) ? "webm" : "mp4";
      const delivered = await deliverImage(out.blob, { fileName: `equal-love-movie-test-${Date.now().toString(36)}.${extension}` });
      save.disabled = false;
      row.saved = delivered.method;
      saveResults([...previous, ...results], storage);
      saveStatus.textContent =
        delivered.method === "shared"
          ? "共有シートでの操作が終わりました。「ビデオを保存」を選んだときは写真アプリに入っています（写真アプリで確かめてください）。"
          : delivered.method === "cancelled"
            ? "共有シートを閉じました（保存していません）。"
            : delivered.method === "downloaded"
              ? `ダウンロードを始めました（${delivered.fileName}）。`
              : "保存できませんでした。";
      renderLog();
    });
    // replaceChildren は null を「null」という文字にしてしまうので、無いものは外してから入れる
    resultBox.replaceChildren(...[el("p", { class: "movie-lab-note", text: `いちばん最後に作った動画：${row.test}` }), preview, out.note ? el("p", { class: "movie-lab-note", text: out.note }) : null, el("div", { class: "movie-lab-actions" }, save), saveStatus].filter(Boolean));
  }

  async function runOne(test, extra = {}) {
    controller = new AbortController();
    hiddenDuringRun = false;
    markRunning(test, storage);
    const label = test.label;
    const base = { test: engine === "mediabunny" ? `${label}［Mediabunny］` : label, id: test.id, at: Date.now(), engine };
    try {
      const out = await runLabTest(test.id, {
        engine,
        ...extra,
        signal: controller.signal,
        env,
        onProgress: (value) => {
          status.textContent = `「${label}」を作っています… ${Math.min(99, Math.floor(value * 100))}%（この画面を開いたままにしてください）`;
        },
      });
      let row;
      if (out.blob) {
        const probe = await probeMovie(out.blob);
        row = { ...base, ok: probe.playable && out.blob.size > 0, method: out.method, expected: out.expected, duration: probe.duration, size: out.blob.size, ms: out.ms, heapMB: out.heapMB, audio: out.audio, type: out.blob.type, video: `${probe.width}×${probe.height}`, quality: out.quality, skipped: out.skipped };
      } else row = { ...base, ok: out.cancelled !== false, cancelled: out.cancelled, stopMs: out.stopMs, ms: out.ms, heapMB: out.heapMB };
      if (hiddenDuringRun) row.hidden = true;
      Object.assign(row, judgeLabResult(test.id, row));
      results.push(row);
      showMade(out, row);
      return row;
    } catch (error) {
      const code = error?.code || error?.name || "error";
      const message = String(error?.message ?? error).slice(0, 120);
      // 同じ言葉が2回並ばないように（例「no-webcodecs: no-webcodecs」）
      const row = { ...base, ok: false, error: message && message !== code ? `${code}: ${message}` : code, userText: error?.code === "aborted" ? "やめました。" : error?.code === "no-recorder" ? "この端末では MediaRecorder（録る方式）が使えません。" : movieErrorText(error) };
      if (hiddenDuringRun) row.hidden = true;
      Object.assign(row, judgeLabResult(test.id, row));
      if (error?.code === "aborted") row.verdict = "—";
      results.push(row);
      return row;
    } finally {
      clearRunning(storage);
      saveResults([...previous, ...results], storage);
      controller = null;
    }
  }

  async function runSequence(tests, extra = {}) {
    if (controller) return [];
    allButtons.forEach((button) => (button.disabled = true));
    cancel.hidden = false;
    status.className = "movie-lab-status";
    footprintBefore = await appDataFootprint(storage, env.indexedDB);
    const rows = [];
    let stoppedByUser = false;
    for (const [index, test] of tests.entries()) {
      status.textContent = `${tests.length > 1 ? `${index + 1}/${tests.length} ` : ""}「${test.label}」を作っています…（この画面を開いたままにしてください）`;
      const row = await runOne(test, extra);
      rows.push(row);
      if (tests.length > 1) renderJudge(rows);
      renderLog();
      if (row.error && /aborted/.test(row.error)) {
        stoppedByUser = true;
        break;
      }
    }
    const footprintAfter = await appDataFootprint(storage, env.indexedDB);
    const same = footprintBefore.keys === footprintAfter.keys && footprintBefore.databases === footprintAfter.databases;
    footprintText.textContent = `アプリのデータ：${same ? "変わっていません" : "数が変わりました（別の画面の動きの可能性。取りまとめ役へ知らせてください）"}（この画面以外の保存項目 ${footprintBefore.keys ?? "?"}→${footprintAfter.keys ?? "?"}・データベース ${footprintBefore.databases ?? "?"}→${footprintAfter.databases ?? "?"}）`;
    const last = rows.at(-1);
    if (tests.length === 1 && last) {
      status.className = `movie-lab-status ${last.verdict === "NG" ? "is-error" : "is-ok"}`;
      status.textContent = last.error ? last.userText : last.cancelled !== undefined ? resultLine(last) : `できました：${last.duration ?? "?"}秒（予定 ${Math.round(last.expected * 100) / 100}秒）・${mb(last.size)}・作るのに ${Math.round(last.ms / 100) / 10}秒${last.audio ? "・音あり" : ""}（判定 ${last.verdict}）`;
    } else {
      const ng = rows.filter((row) => row.verdict === "NG").length;
      status.className = `movie-lab-status ${ng ? "is-error" : "is-ok"}`;
      const unsupported = rows.length > 0 && rows.every((row) => /no-webcodecs|no-h264|no-recorder/.test(row.error ?? ""));
      status.textContent = stoppedByUser ? "途中でやめました。" : unsupported ? "この端末（ブラウザ）には、動画を作る仕組み（WebCodecs・MediaRecorder）がありません。表の「この端末でできること」をスクリーンショットで残してください。" : `全部終わりました：OK ${rows.filter((row) => row.verdict === "OK").length}・確認 ${rows.filter((row) => row.verdict === "確認").length}・NG ${ng}。表の「目と耳で」の所は、下のプレビューや1つずつ試して確かめてください。`;
    }
    allButtons.forEach((button) => (button.disabled = false));
    fileButton.disabled = !fileInput.files?.length;
    cancel.hidden = true;
    return rows;
  }

  function renderJudge(rows) {
    judgeTable.hidden = false;
    judgeBody.replaceChildren(...rows.map((row) => el("tr", { "data-test": row.id }, el("td", { text: row.test }), el("td", { class: `movie-lab-verdict is-${row.verdict === "OK" ? "yes" : row.verdict === "NG" ? "no" : "info"}`, text: row.verdict }), el("td", { text: row.reason ?? "" }))));
  }

  function resultLines() {
    return [`思い出ムービーの試験（${new Date().toLocaleString("ja-JP")}・${isPage ? "切り離した試験のページ" : "アプリの中"}）`, ...capabilities.map((row) => `${mark(row.ok)} ${row.label}${row.detail ? `：${row.detail}` : ""}`), ...results.map(resultLine), footprintText.textContent].filter(Boolean);
  }
  function renderLog() {
    logList.replaceChildren(...(results.length ? results.map((row) => el("li", { text: resultLine(row) })) : [el("li", { text: "まだ何も作っていません（この画面を開いてから）。" })]));
  }
  function renderPrevious() {
    previousBox.replaceChildren(
      ...(previous.length
        ? [el("details", { class: "movie-lab-more", id: "movie-lab-previous-list" }, el("summary", { text: `前に開いたときの結果（${previous.length}件）` }), el("ul", { class: "movie-lab-log" }, previous.map((row) => el("li", { text: `${row.at ? `${new Date(row.at).toLocaleString("ja-JP")} ` : ""}${resultLine(row)}` }))))]
        : []),
    );
  }
  function clearRecords() {
    clearLabRecords(storage);
    previous.length = 0;
    Object.keys(checks).forEach((key) => delete checks[key]);
    checklist.querySelectorAll("input").forEach((box) => (box.checked = false));
    renderPrevious();
    copyStatus.textContent = "試験の記録（結果・チェック）を消しました。アプリのデータはそのままです。";
  }
  async function copyResults() {
    const text = [...resultLines(), ...(previous.length ? ["（前に開いたときの結果）", ...previous.map(resultLine)] : [])].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      copyStatus.textContent = "コピーしました。";
    } catch {
      copyStatus.textContent = "コピーできませんでした（画面の文字を長押しで選んでください）。";
    }
  }

  const handle = {
    close,
    element: overlay,
    results,
    previous,
    run: (id) => runSequence([MOVIE_LAB_TESTS.find((test) => test.id === id)]).then((rows) => rows[0]),
    runAll: () => runSequence(MOVIE_LAB_TESTS.filter((test) => test.auto)),
    runTests: (ids, extra) => runSequence(ids.map((id) => MOVIE_LAB_TESTS.find((test) => test.id === id) ?? { id, label: id }), extra),
    ready: null,
  };
  current = handle;
  (parent ?? document.body).append(overlay);
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisibility);
  renderLog();
  renderPrevious();
  handle.ready = collectCapabilities(env).then((rows) => {
    capabilities = rows;
    capsBody.replaceChildren(...rows.map((row) => el("tr", { "data-cap": row.id }, el("td", { text: row.label }), el("td", { class: `movie-lab-mark is-${row.ok === true ? "yes" : row.ok === false ? "no" : "info"}`, text: mark(row.ok) }), el("td", { text: row.detail }))));
    return rows;
  });
  overlay.querySelector("#movie-lab-close").focus({ preventScroll: true });
  return handle;
}
