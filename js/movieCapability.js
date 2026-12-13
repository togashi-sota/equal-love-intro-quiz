// 【v446】「動画を作る」が、この端末で本当に使えるかを確かめる（端末ごとの判定）。
//
// なぜ要るか：
//   ・部品（WebCodecs など）が「ある」だけでは、正しい動画ができるとは限らない（v444 の試験：今までの方式は混んだ端末でコマが抜けた）。
//   ・そこで、初めて［動画を作る］の画面を開いたときに、合成の短い素材（色の絵 1秒＋回転の情報つきの動画 1秒〈ピッという音つき〉）で
//     「試しの書き出し」を1回だけして、できた動画を読み直して確かめる（長さ・コマの数・向き・音の位置・再生できるか・途中でやめられるか）。
//   ・結果は端末に覚える（localStorage の1つの値）。ブラウザの版・作り方の部品の版・この確かめ方の版が変わったら、やり直す。30日でもやり直す。
//   ・試しの書き出しの途中でアプリが落ちたとき（メモリー不足など）は、次に開いたときに「その作り方は使えない」として扱う（同じことをくり返さない）。
// 決まり：
//   ・使う素材は合成の絵と音だけ（利用者の写真・動画・アプリの楽曲は使わない）。どこへも送らない。写真・動画・アルバムのデータに触れない。
//   ・保存するのは PHOTO_MOVIE_CHECK_KEY の1つだけ（ほかの localStorage の名前を読まない・消さない）。
//   ・作り方は2つ：Mediabunny（js/photoStudioMovieExportMb.js）と今までの方式（mp4-muxer・js/photoStudioMovieExport.js の buildMovie）。
//     今までの方式は、このファイルの確かめで「正しく作れる」と分かったときだけ、代わりに使う（buildMovieAuto）。
import { buildMovie, checkMovieSupport, MovieExportError, MOVIE_MAX_SECONDS, MOVIE_FPS, MUXER_URL, movieBitrate } from "./photoStudioMovieExport.js";
import { MEDIABUNNY_URL, MEDIABUNNY_VERSION } from "./photoStudioMovieExportMb.js";

export const PHOTO_MOVIE_CHECK_KEY = "photoStudioMovie.deviceCheck.v1";
// この確かめ方の版（判定の目安・素材を変えたら上げる。上がると全部の端末でやり直す）
export const MOVIE_CHECK_VERSION = 1;
export const MOVIE_CHECK_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const MUXER_VERSION = "5.2.2";
export const MOVIE_ENGINES = Object.freeze(["mediabunny", "current"]);
export const ENGINE_LABELS = Object.freeze({ mediabunny: `Mediabunny ${MEDIABUNNY_VERSION}`, current: `今までの方式（mp4-muxer ${MUXER_VERSION}）` });

// 試しの書き出しの大きさと中身（小さく・短く。1回 数秒）
export const CHECK_SIZE = Object.freeze({ width: 360, height: 640 });
export const CHECK_PHOTO_SECONDS = 1;
export const CHECK_CLIP_SECONDS = 1;
export const CHECK_BEEP_AT = 0.4; // 素材の動画の中で「ピッ」が始まる時刻（秒）
export const CHECK_TOTAL_SECONDS = CHECK_PHOTO_SECONDS + CHECK_CLIP_SECONDS;
export const CHECK_TIMEOUT_MS = 30000;
// 判定の目安（v444 の試験サイトの考え方。OK の目安をそのまま使う）
export const CHECK_LIMITS = Object.freeze({
  durationSeconds: 0.12, // 長さのずれ
  frameRatio: 0.95, // 入ったコマ ÷ 入るはずのコマ（これより少なければコマ落ち）
  audioOffsetSeconds: 0.06, // 音ずれ（±60ms）
  cancelMs: 2000, // やめてから止まるまで（これより遅いと「要確認」の印。使う・使わないは cancelFailMs で決める）
  cancelFailMs: 5000, // これより遅い・止まらない → 使わない（v444 の NG の目安）
});

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// ---- 覚えておく結果（版が変わったらやり直す） ----
export function movieCheckStamp(env = globalThis) {
  return `${MOVIE_CHECK_VERSION}|mb${MEDIABUNNY_VERSION}|mux${MUXER_VERSION}|${String(env.navigator?.userAgent ?? "")}`;
}

// 戻り値：{ stamp, at, engines: { mediabunny?: result, current?: result } }（無い・版が違う・古い・壊れている → 空の記録）
// 試しの書き出しの途中で落ちた印（running）が残っていれば、その作り方は「使えない（crashed）」にする
export function readMovieCheck(storage = defaultStorage(), env = globalThis, now = Date.now()) {
  const empty = { stamp: movieCheckStamp(env), at: now, engines: {} };
  let saved = null;
  try {
    saved = JSON.parse(storage?.getItem(PHOTO_MOVIE_CHECK_KEY) ?? "null");
  } catch {
    saved = null;
  }
  if (!saved || typeof saved !== "object" || saved.stamp !== empty.stamp || !(now - Number(saved.at) < MOVIE_CHECK_MAX_AGE_MS) || Number(saved.at) > now + 60000) return empty;
  const engines = {};
  for (const engine of MOVIE_ENGINES) {
    const row = saved.engines?.[engine];
    if (row && typeof row.ok === "boolean") engines[engine] = row;
  }
  if (MOVIE_ENGINES.includes(saved.running)) engines[saved.running] = { ok: false, reason: "crashed", features: {}, at: Number(saved.runningAt) || now };
  return { stamp: empty.stamp, at: Number(saved.at), engines };
}

function writeMovieCheck(record, storage, running = null, now = Date.now()) {
  try {
    storage?.setItem(PHOTO_MOVIE_CHECK_KEY, JSON.stringify({ stamp: record.stamp, at: record.at, engines: record.engines, ...(running ? { running, runningAt: now } : {}) }));
  } catch {
    // 保存できない端末（容量がいっぱい・プライベート）：毎回確かめるだけで、ほかは変わらない
  }
}

// やり直す（［もう一度確かめる］）：この1つの値だけを消す
export function forgetMovieCheck(storage = defaultStorage()) {
  try {
    storage?.removeItem(PHOTO_MOVIE_CHECK_KEY);
  } catch {
    // そのまま
  }
}

// ---- 部品があるか（すぐ分かること。試しの書き出しはしない） ----
export async function quickMovieCapabilities(env = globalThis, size = CHECK_SIZE) {
  const support = await checkMovieSupport(size, env).catch(() => ({ ok: false, reason: "no-webcodecs", codec: null, audioCodec: null }));
  const doc = env.document ?? globalThis.document;
  let playMp4 = "";
  try {
    playMp4 = doc?.createElement?.("video")?.canPlayType?.('video/mp4; codecs="avc1.42E01E"') ?? "";
  } catch {
    playMp4 = "";
  }
  return {
    encoder: support.ok,
    reason: support.ok ? null : support.reason,
    codec: support.codec,
    audioCodec: support.audioCodec,
    decoder: typeof env.VideoDecoder === "function",
    frameCallback: typeof env.HTMLVideoElement?.prototype?.requestVideoFrameCallback === "function",
    playMp4: playMp4 === "probably" || playMp4 === "maybe",
  };
}

// ---- メモリー・空き容量の目安（作る前に知らせるだけ。止めない） ----
// 戻り値：{ bytes（できる動画の大きさの目安）, warnings: [文] }
export async function movieResourceGuide({ width, height, seconds = MOVIE_MAX_SECONDS, withAudio = true } = {}, env = globalThis) {
  const bytes = Math.round(((movieBitrate(width, height) + (withAudio ? 128000 : 0)) * seconds) / 8);
  const warnings = [];
  const memory = Number(env.navigator?.deviceMemory);
  if (memory > 0 && memory <= 2) warnings.push("この端末はメモリーが少なめです。途中で止まるときは、写真・動画を減らして短くしてください。");
  try {
    const estimate = await env.navigator?.storage?.estimate?.();
    if (estimate && Number.isFinite(estimate.quota)) {
      const free = Math.max(0, estimate.quota - (Number(estimate.usage) || 0));
      // 作った動画は保存（ダウンロード・共有）のときに端末の空きを使う。少なくとも2倍の空きがほしい
      if (free < bytes * 2) warnings.push(`端末の空きが少ないようです（目安：あと約${Math.max(1, Math.round(free / 1048576))}MB）。保存できないときは、空きを増やしてください。`);
    }
  } catch {
    // 分からない（iPhone の Safari など）：何も出さない
  }
  return { bytes, warnings };
}

// ---- 試しの素材（合成の絵と音。楽曲・利用者の写真ではない） ----
function makeCanvas(doc, width, height) {
  const canvas = doc.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// 写真の代わり：緑の一面（読み直したとき、写真の区切りに入っているかを色で見分ける）
export function checkPhotoSource(doc = globalThis.document, seconds = CHECK_PHOTO_SECONDS) {
  return {
    kind: "photo",
    label: "試しの絵",
    seconds,
    render: async () => {
      const canvas = makeCanvas(doc, 360, 640);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#00c040";
      ctx.fillRect(0, 0, 360, 640);
      return canvas;
    },
  };
}

// 動画の代わり：符号化した絵は横長（上が赤・下が青）で、「90度回して見せる」情報つき → 正しく回せば縦長で、左右が赤と青になる。
// 音は CHECK_BEEP_AT 秒から 0.1秒だけ「ピッ」（ほかは無音）。音を作れない端末では映像だけ
export async function makeCheckClip(env = globalThis, { seconds = CHECK_CLIP_SECONDS, rotation = 90, loadMuxer = () => import(MUXER_URL) } = {}) {
  const doc = env.document ?? globalThis.document;
  const width = 320;
  const height = 180;
  const support = await checkMovieSupport({ width, height }, env);
  if (!support.ok) throw new MovieExportError(support.reason);
  const { Muxer, ArrayBufferTarget } = await loadMuxer();
  const rate = 48000;
  const withAudio = Boolean(support.audioCodec);
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height, frameRate: MOVIE_FPS, rotation },
    ...(withAudio ? { audio: { codec: "aac", sampleRate: rate, numberOfChannels: 1 } } : {}),
    fastStart: "in-memory",
  });
  let failure = null;
  const video = new env.VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (error) => (failure = error) });
  video.configure({ codec: support.codec, width, height, bitrate: 800_000, framerate: MOVIE_FPS, avc: { format: "avc" } });
  const canvas = makeCanvas(doc, width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#e00000";
  ctx.fillRect(0, 0, width, height / 2);
  ctx.fillStyle = "#0000e0";
  ctx.fillRect(0, height / 2, width, height / 2);
  const frames = Math.round(seconds * MOVIE_FPS);
  for (let i = 0; i < frames; i += 1) {
    // 左上の小さな印だけ毎回変える（同じ絵が続いても、コマとして数えられるように）
    ctx.fillStyle = `rgb(${(i * 8) % 256}, 0, 0)`;
    ctx.fillRect(0, 0, 8, 8);
    const frame = new env.VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / MOVIE_FPS), duration: Math.round(1e6 / MOVIE_FPS) });
    video.encode(frame, { keyFrame: i === 0 });
    frame.close();
    while (video.encodeQueueSize > 6 && !failure) await new Promise((resolve) => setTimeout(resolve, 4));
  }
  await video.flush();
  video.close();
  if (withAudio) {
    const audio = new env.AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (error) => (failure = error) });
    audio.configure({ codec: support.audioCodec, sampleRate: rate, numberOfChannels: 1, bitrate: 96000 });
    const total = Math.round(seconds * rate);
    const from = Math.round(CHECK_BEEP_AT * rate);
    const to = Math.round((CHECK_BEEP_AT + 0.1) * rate);
    for (let start = 0; start < total; start += 1024) {
      const length = Math.min(1024, total - start);
      const data = new Float32Array(length);
      for (let i = 0; i < length; i += 1) {
        const at = start + i;
        if (at >= from && at < to) data[i] = 0.5 * Math.sin((2 * Math.PI * 1000 * at) / rate);
      }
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

// 動画の区切りの描き方（フレームなし・そのまま枠いっぱいに）
const plainPainter = (width, height) => ({
  width,
  height,
  draw(ctx, video, x, y, w, h) {
    ctx.drawImage(video, x, y, w, h);
  },
  release() {},
});

// ---- できた動画を読み直す ----
function waitFor(target, name, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    target.addEventListener(name, () => (clearTimeout(timer), resolve()), { once: true });
    target.addEventListener("error", () => (clearTimeout(timer), reject(new Error("unplayable"))), { once: true });
  });
}

// 小さく縮めて描き、決まった場所の色（赤・緑・青の平均）を読む
function sampleColors(video, doc) {
  const canvas = makeCanvas(doc, 36, 64);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, 36, 64);
  const at = (x, y) => {
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    return { r, g, b };
  };
  return { center: at(18, 32), left: at(6, 32), right: at(30, 32), top: at(18, 10), bottom: at(18, 54) };
}

const colorGap = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);

// 再生の確かめ（<video>）：長さ・大きさ・写真の区切りの色・動画の区切りの向き・少し再生して進むか
export async function inspectPlayback(blob, { doc = globalThis.document, photoAt = CHECK_PHOTO_SECONDS / 2, videoAt = CHECK_PHOTO_SECONDS + CHECK_CLIP_SECONDS / 2 } = {}) {
  const video = doc.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(blob);
  const out = { playable: false, duration: null, width: 0, height: 0, photo: null, clip: null, advanced: false };
  try {
    video.src = url;
    await waitFor(video, "loadeddata", 8000);
    out.playable = true;
    out.duration = Number.isFinite(video.duration) ? Math.round(video.duration * 1000) / 1000 : null;
    out.width = video.videoWidth;
    out.height = video.videoHeight;
    const seekTo = async (time) => {
      video.currentTime = time;
      await waitFor(video, "seeked", 5000);
      return sampleColors(video, doc);
    };
    out.photo = await seekTo(photoAt);
    out.clip = await seekTo(videoAt);
    video.currentTime = 0;
    await waitFor(video, "seeked", 5000);
    try {
      await video.play();
      await new Promise((resolve) => setTimeout(resolve, 400));
      out.advanced = video.currentTime > 0.05;
    } catch {
      out.advanced = false;
    }
    video.pause();
  } catch (error) {
    out.reason = String(error?.message ?? error);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
  return out;
}

// 入れ物の中身（Mediabunny の読み取り。符号を戻さないので WebCodecs が無くても動く）：長さ・コマの数・大きさ・音があるか
export async function inspectContainer(blob, { loadMediabunny = () => import(MEDIABUNNY_URL) } = {}) {
  let MB;
  try {
    MB = await loadMediabunny();
  } catch {
    return null;
  }
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: [MB.MP4, MB.QTFF] });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) return { videoTrack: false };
    const stats = await video.computePacketStats();
    const audio = await input.getPrimaryAudioTrack();
    return { videoTrack: true, packets: stats.packetCount, duration: Math.round((await input.computeDuration()) * 1000) / 1000, width: video.displayWidth, height: video.displayHeight, audioTrack: Boolean(audio) };
  } catch (error) {
    return { videoTrack: false, reason: String(error?.message ?? error) };
  } finally {
    input.dispose?.();
  }
}

// 音の始まり（「ピッ」）の時刻を読む
export async function findBeepOnset(blob, env = globalThis) {
  if (typeof env.OfflineAudioContext !== "function") return null;
  try {
    const context = new env.OfflineAudioContext(1, 48000, 48000);
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const data = buffer.getChannelData(0);
    let peak = 0;
    let onset = -1;
    for (let i = 0; i < data.length; i += 1) {
      const value = Math.abs(data[i]);
      if (value > peak) peak = value;
      if (onset < 0 && value > 0.1) onset = i;
    }
    return { onset: onset < 0 ? null : Math.round((onset / buffer.sampleRate) * 1000) / 1000, peak: Math.round(peak * 1000) / 1000, duration: Math.round(buffer.duration * 1000) / 1000 };
  } catch {
    return { onset: null, peak: 0, duration: null };
  }
}

// ---- 判定（画面に触れない。テストで確かめる） ----
// measures：{ playback, container, beep, cancel: { ok, ms }, audioExpected }
// 戻り値：{ ok（この作り方で正しく作れる）, audio（音も入れられる）, features: { 名前: true／false／null（分からない） }, reasons: [文] }
export function judgeMovieCheck(measures, { size = CHECK_SIZE, total = CHECK_TOTAL_SECONDS, beepAt = CHECK_PHOTO_SECONDS + CHECK_BEEP_AT, limits = CHECK_LIMITS } = {}) {
  const reasons = [];
  const { playback = {}, container = null, beep = null, cancel = null, audioExpected = false } = measures ?? {};
  const features = {};
  const lengthOf = container?.duration ?? playback.duration;
  features.playback = Boolean(playback.playable && playback.advanced && playback.width === size.width && playback.height === size.height);
  if (!features.playback) reasons.push(playback.playable ? (playback.advanced ? `大きさが違う（${playback.width}×${playback.height}）` : "再生しても進まない") : "できた動画を再生できない");
  features.length = Number.isFinite(lengthOf) ? Math.abs(lengthOf - total) <= limits.durationSeconds : false;
  if (!features.length) reasons.push(`長さがずれる（${lengthOf ?? "不明"}秒・${total}秒のはず）`);
  const expectedFrames = Math.round(total * MOVIE_FPS);
  if (container?.videoTrack) {
    features.frames = container.packets / expectedFrames >= limits.frameRatio;
    if (!features.frames) reasons.push(`コマが抜ける（${container.packets}/${expectedFrames}コマ）`);
  } else features.frames = container === null ? null : false;
  if (container && !container.videoTrack) reasons.push("映像が入っていない");
  const isGreen = (c) => c && c.g > 120 && c.r < 90 && c.b < 110;
  const isRed = (c) => c && c.r > 140 && c.g < 90 && c.b < 90;
  const isBlue = (c) => c && c.b > 140 && c.r < 90 && c.g < 90;
  features.photo = Boolean(isGreen(playback.photo?.center));
  if (!features.photo) reasons.push("写真の区切りが入っていない");
  const clip = playback.clip;
  features.video = Boolean(clip && (isRed(clip.left) || isBlue(clip.left) || isRed(clip.right) || isBlue(clip.right) || isRed(clip.top) || isBlue(clip.top)));
  if (!features.video) reasons.push("動画の区切りが入っていない");
  // 回転の情報どおりなら左右が赤と青（上下は同じ色）。回していなければ上下が赤と青
  features.orientation = features.video ? colorGap(clip.left, clip.right) > 200 && colorGap(clip.top, clip.bottom) < 120 : false;
  if (features.video && !features.orientation) reasons.push("縦向きの動画の向きが違う");
  features.mix = features.photo && features.video;
  if (audioExpected) {
    features.audio = Boolean(container ? container.audioTrack && beep?.onset !== null : beep?.onset !== null);
    features.audioSync = features.audio && beep?.onset !== null ? Math.abs(beep.onset - beepAt) <= limits.audioOffsetSeconds : false;
    if (!features.audio) reasons.push("動画の音が入らない");
    else if (!features.audioSync) reasons.push(`音がずれる（${beep.onset}秒・${beepAt}秒のはず）`);
  } else {
    features.audio = false;
    features.audioSync = null;
  }
  features.cancel = cancel ? Boolean(cancel.ok && cancel.ms <= limits.cancelMs) : null;
  const cancelFailed = cancel ? !(cancel.ok && cancel.ms <= limits.cancelFailMs) : false;
  if (cancelFailed) reasons.push(`途中でやめられない（${cancel.ms ?? "?"}ms）`);
  // 正しく作れる＝再生できる・長さ・写真・動画・向き・コマ落ちなし（分からないは可）・5秒以内にやめられる（分からないは可）
  const ok = features.playback && features.length && features.photo && features.video && features.orientation && features.frames !== false && !cancelFailed;
  // 音：音がずれるときは音を入れない（映像だけにする）
  return { ok, audio: ok && features.audio && features.audioSync === true, features, reasons };
}

// ---- 1つの作り方を、試しの書き出しで確かめる ----
async function defaultEngineBuilders() {
  return {
    mediabunny: async (sources, options) => (await import("./photoStudioMovieExportMb.js")).buildMovieMb(sources, options),
    current: async (sources, options) => {
      const videoModule = await import("./photoStudioVideo.js");
      return buildMovie(sources, { loadVideo: (blob) => videoModule.loadVideoBlob(blob, { timeout: 8000 }), ...options });
    },
  };
}

function withTimeout(promise, ms, onTimeout) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => (timer = setTimeout(() => (onTimeout?.(), reject(new MovieExportError("timeout"))), ms)))]).finally(() => clearTimeout(timer));
}

export async function runEngineCheck(engine, { env = globalThis, builders = null, clip = null, inspect = {} } = {}) {
  const doc = env.document ?? globalThis.document;
  const started = performance.now();
  const build = (builders ?? (await defaultEngineBuilders()))[engine];
  const quick = await quickMovieCapabilities(env);
  if (!quick.encoder) return { ok: false, audio: false, reason: quick.reason, features: {}, reasons: ["この端末には動画を作る部品（WebCodecs の H.264）が無い"], ms: 0 };
  if (engine === "mediabunny" && !quick.decoder) return { ok: false, audio: false, reason: "no-decoder", features: {}, reasons: ["動画を読む部品（VideoDecoder）が無い"], ms: 0 };
  const controller = new AbortController();
  try {
    const material = clip ?? (await makeCheckClip(env));
    const sources = [checkPhotoSource(doc), { kind: "video", label: "試しの動画", blob: material.blob, createPainter: plainPainter }];
    const movie = await withTimeout(build(sources, { ...CHECK_SIZE, withAudio: material.audio, env, doc, signal: controller.signal }), CHECK_TIMEOUT_MS, () => controller.abort());
    const [playback, container, beep] = await Promise.all([
      (inspect.playback ?? inspectPlayback)(movie.blob, { doc }),
      (inspect.container ?? inspectContainer)(movie.blob),
      material.audio && movie.audio ? (inspect.beep ?? findBeepOnset)(movie.blob, env) : Promise.resolve(null),
    ]);
    // 途中でやめる：作り始めた（絵を描きに来た）ところでやめて、止まるまでの時間を測る
    const stop = new AbortController();
    let stoppedAt = 0;
    const cancelSource = { ...checkPhotoSource(doc, 3), render: async () => {
      stoppedAt = performance.now();
      stop.abort();
      return checkPhotoSource(doc).render();
    } };
    let cancel;
    try {
      await withTimeout(build([cancelSource], { ...CHECK_SIZE, withAudio: false, env, doc, signal: stop.signal }), 10000, () => stop.abort());
      cancel = { ok: false, ms: null };
    } catch (error) {
      cancel = { ok: error?.code === "aborted", ms: stoppedAt ? Math.round(performance.now() - stoppedAt) : null };
    }
    const verdict = judgeMovieCheck({ playback, container, beep, cancel, audioExpected: Boolean(material.audio) });
    return { ...verdict, reason: verdict.ok ? null : "check-failed", ms: Math.round(performance.now() - started), measures: { duration: container?.duration ?? playback.duration, packets: container?.packets ?? null, beep: beep?.onset ?? null, cancelMs: cancel.ms } };
  } catch (error) {
    return { ok: false, audio: false, reason: error?.code || "error", features: {}, reasons: [`試しの書き出しで失敗した（${String(error?.message ?? error).slice(0, 80)}）`], ms: Math.round(performance.now() - started) };
  }
}

// ---- 確かめて覚える（覚えた結果があれば、試しの書き出しはしない） ----
// engines：確かめる作り方の順（例：["mediabunny"]）。前の作り方が使えれば、後ろは確かめない（firstOk）
// 戻り値：記録（readMovieCheck の形）
export async function ensureMovieChecks(engines, { env = globalThis, storage = defaultStorage(), firstOk = true, run = runEngineCheck, onStatus = () => {}, now = () => Date.now() } = {}) {
  const record = readMovieCheck(storage, env, now());
  for (const engine of engines) {
    if (firstOk && engines.some((other) => record.engines[other]?.ok)) break;
    if (record.engines[engine]) continue;
    onStatus(engine);
    // 落ちたときに分かるように、始める前に「確かめている途中」の印を残す
    writeMovieCheck(record, storage, engine, now());
    const result = await run(engine, { env });
    record.engines[engine] = { ok: result.ok, audio: Boolean(result.audio), reason: result.reason ?? null, features: result.features ?? {}, reasons: (result.reasons ?? []).slice(0, 4), measures: result.measures ?? null, ms: result.ms ?? null, at: now() };
    writeMovieCheck(record, storage, null, now());
  }
  return record;
}

// どの作り方で作るか。戻り値：{ primary: "mediabunny"／"current"／null, audio, reason（使えないときの短い理由） }
// forceCurrent：?engine=current（切り分け用）。そのときも、今までの方式が正しく作れると分かったときだけ
export function pickMovieEngine(record, { forceCurrent = false } = {}) {
  const order = forceCurrent ? ["current"] : MOVIE_ENGINES;
  for (const engine of order) {
    const row = record?.engines?.[engine];
    if (row?.ok) return { primary: engine, audio: Boolean(row.audio), reason: null };
  }
  const rows = order.map((engine) => record?.engines?.[engine]).filter(Boolean);
  const crashed = rows.some((row) => row.reason === "crashed");
  const reason = crashed
    ? "前に確かめたとき、途中で止まりました（端末のメモリーが足りない可能性があります）。"
    : rows.length
      ? `この端末では、正しい動画を作れませんでした（${[...new Set(rows.flatMap((row) => row.reasons ?? []).map((text) => text.replace(/（.*$/, "")))].slice(0, 2).join("・") || "確かめに失敗"}）。`
      : "この端末では、動画を作れるか確かめられませんでした。";
  return { primary: null, audio: false, reason };
}

// 画面に出す「この端末で確かめた結果」（短い行）
export const FEATURE_LABELS = Object.freeze([
  ["photo", "写真から動画"],
  ["video", "動画をつなぐ"],
  ["mix", "写真と動画を混ぜる"],
  ["orientation", "縦向きの動画の向き"],
  ["frames", "コマ落ちなし"],
  ["length", "長さが正確"],
  ["audio", "動画の音"],
  ["audioSync", "音ずれなし"],
  ["cancel", "途中でやめる"],
  ["playback", "できた動画の再生"],
]);

export function checkSummaryLines(record) {
  const lines = [];
  for (const engine of MOVIE_ENGINES) {
    const row = record?.engines?.[engine];
    if (!row) continue;
    const marks = FEATURE_LABELS.map(([key, label]) => `${label}${row.features?.[key] === true ? "○" : row.features?.[key] === false ? "×" : "－"}`).join("・");
    lines.push(`${ENGINE_LABELS[engine]}：${row.ok ? "使える" : row.reason === "crashed" ? "途中で止まった" : "使えない"}${row.features && Object.keys(row.features).length ? `（${marks}）` : row.reasons?.length ? `（${row.reasons[0]}）` : ""}`);
  }
  return lines;
}
