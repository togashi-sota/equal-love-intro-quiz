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
// 【v447 movie2】判定を「書き出しの入口」へ前倒し（preflightMovieExport）：
//   ・入口を押したらすぐ、軽い検査（WebCodecs の VideoEncoder・H.264 の isConfigSupported・AudioEncoder の AAC・VideoDecoder／AudioDecoder の
//     isConfigSupported・絵を描く canvas）→ だめならその場で「この端末では動画の書き出しは使えません」（写真を選ぶ前。重い試しはしない）。
//   ・軽い検査が通り、覚えた結果が無い（または確かめ直しが要る）ときだけ、重い試しの書き出し（2秒）を1回。
//   ・覚えた結果は、確かめ方・部品の版・OS とブラウザの版（UA の版の部分＋分かる端末は userAgentData）・アプリの版（Service Worker の CACHE_VERSION）・
//     軽い検査の結果（ブラウザの設定〈ハードウェアの使い方など〉が変わると変わる）のどれかが変わったら確かめ直す。
//   ・前回が一時的な失敗（時間切れ・途中でアプリから離れた・途中で落ちた・思わぬ例外・メモリー不足）なら、次に入口を開いたときに確かめ直す（回数に上限）。
//   ・今までの方式（mp4-muxer）は「写真だけ」の動画に限る（動画をつなぐとコマが抜けることを v444・v446 で測ったため）。
//   ・保存の形は format: 2。古い形（v446：stamp だけ）も読める。新しい形にも古い形の stamp を入れておく（前の版のアプリに戻しても読める）。
// 【v448 photo4】本人の指示（12/14 昼）：アプリの版が変わるたびに確かめ直すのをやめる（2〜4秒の確かめが更新のたびに入っていた）。
//   ・確かめ直すのは、判定に関わる条件が変わったとき：確かめ方の版・動画エンジンの版（Mediabunny・mp4-muxer）・OS とブラウザの版・
//     軽い検査の印（使える H.264・AAC・復号など）・30日。アプリの版（env.app）は記録には残すが、比べない（形は format 2 のまま）。
//   ・実際の書き出しが失敗したら（やめた・読めない動画・中身が空 を除く）、その作り方を「一時的な失敗（export-failed）」として覚え、
//     次に入口を開いたときに確かめ直す（noteMovieExportFailure）。
//   ・古い形（v446）は、stamp が同じなら確かめ直さずに使い、新しい形に書き直す（前はアプリの版が分かると確かめ直していた）。
import { buildMovie, checkMovieSupport, closeCodec, MovieExportError, MOVIE_MAX_SECONDS, MOVIE_FPS, MUXER_URL, movieBitrate, isMemoryError, STORY_MOVIE_SIZE } from "./photoStudioMovieExport.js";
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
// v446 の印（古い形。新しい形にも同じ値を入れておく＝前の版のアプリでも読める）
export function movieCheckStamp(env = globalThis) {
  return `${MOVIE_CHECK_VERSION}|mb${MEDIABUNNY_VERSION}|mux${MUXER_VERSION}|${String(env.navigator?.userAgent ?? "")}`;
}

export const MOVIE_CHECK_FORMAT = 2;
// 一時的な失敗（次に入口を開いたときに確かめ直す）と、その回数の上限（くり返し落ちる端末で何度も落とさない）
export const TRANSIENT_REASONS = Object.freeze(["timeout", "hidden", "crashed", "error", "encode", "memory", "stalled", "aborted", "export-failed"]);
// 【v448 photo4】確かめ直しの条件にする項目（アプリの版 app は入れない＝アプリの更新だけでは確かめ直さない）
export const RECHECK_ENV_KEYS = Object.freeze(["check", "mb", "mux", "ua", "quick"]);
export const TRANSIENT_MAX_ATTEMPTS = Object.freeze({ crashed: 2, default: 3 });

// UA の「版の部分」だけを取り出す（例：「iPhone OS 18_6」「Version/26.0」「Safari/604.1」「Chrome/131.0.0.0」「Android 14」）
export function uaVersionPart(userAgent = "") {
  const tokens = String(userAgent).match(/[A-Za-z][A-Za-z]*(?: [A-Za-z]+)*[\/ ]\d+(?:[._]\d+)*/g) ?? [];
  return tokens.map((token) => token.replace(/^(?:like |CPU )/, "")).join(" ");
}

// OS・ブラウザの版の印。分かる端末（Chrome 系）は userAgentData の詳しい版も足す（UA が固定された端末でも OS の更新が分かる）
export async function uaVersionSignature(env = globalThis, { timeoutMs = 500 } = {}) {
  const base = uaVersionPart(env.navigator?.userAgent ?? "");
  const data = env.navigator?.userAgentData;
  if (typeof data?.getHighEntropyValues !== "function") return base;
  try {
    const high = await Promise.race([data.getHighEntropyValues(["platformVersion", "fullVersionList"]), new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs))]);
    if (!high) return base;
    const list = Array.isArray(high.fullVersionList) ? high.fullVersionList.map((row) => `${row.brand}/${row.version}`).join(",") : "";
    return `${base}|${high.platform ?? data.platform ?? ""} ${high.platformVersion ?? ""}|${list}`;
  } catch {
    return base;
  }
}

// アプリの版（sw.js の CACHE_VERSION を Service Worker に聞く。分からなければ ""）
export async function getAppVersion(env = globalThis, { timeoutMs = 800 } = {}) {
  const worker = env.navigator?.serviceWorker?.controller;
  if (!worker) return "";
  try {
    const { askServiceWorkerVersion } = await import("./serviceWorkerUpdateCheck.js");
    return (await askServiceWorkerVersion(worker, { timeoutMs })) ?? "";
  } catch {
    return "";
  }
}

// 軽い検査の結果の印（ブラウザの設定・OS の更新で、使える部品が変わったら確かめ直す）
export function quickFingerprint(quick) {
  if (!quick) return "";
  return [quick.codec ?? "-", quick.audioCodec ?? "-", quick.videoDecode ? "vd" : "-", quick.audioDecode ? "ad" : "-", quick.hevcDecode ? "hevc" : "-", quick.offscreen ? "oc" : "-"].join("|");
}

// 今の端末の印。context：{ app, ua, quick }（分からない・渡されないものは比べない）
function currentEnvSignature(env, context = {}) {
  return {
    check: MOVIE_CHECK_VERSION,
    mb: MEDIABUNNY_VERSION,
    mux: MUXER_VERSION,
    ua: context.ua ?? uaVersionPart(env.navigator?.userAgent ?? ""),
    ...(typeof context.app === "string" ? { app: context.app } : {}),
    ...(typeof context.quick === "string" ? { quick: context.quick } : {}),
  };
}

// 前に覚えた印と比べて、確かめ直しが要るか。戻り値：変わった項目の名前（無ければ []）
export function changedEnvParts(saved, current) {
  const changed = [];
  for (const key of RECHECK_ENV_KEYS) {
    if (!(key in current)) continue;
    if ((saved?.[key] ?? null) !== current[key]) changed.push(key);
  }
  return changed;
}

// 端末に覚えられないとき（容量がいっぱい・プライベート）のための、この画面を開いている間だけの控え
const memoryFallback = new WeakMap();
const NULL_STORAGE = {};
function fallbackKey(storage) {
  return storage && (typeof storage === "object" || typeof storage === "function") ? storage : NULL_STORAGE;
}

// 戻り値：{ stamp, env, at, engines: { mediabunny?: result, current?: result }, changed: [変わった項目] }（無い・版が違う・古い・壊れている → 空の記録）
// 試しの書き出しの途中で落ちた印（running）が残っていれば、その作り方は「途中で落ちた（crashed・一時的な失敗）」にする
export function readMovieCheck(storage = defaultStorage(), env = globalThis, now = Date.now(), context = {}) {
  const signature = currentEnvSignature(env, context);
  const empty = { stamp: movieCheckStamp(env), env: signature, at: now, engines: {}, changed: [] };
  let saved = null;
  try {
    saved = JSON.parse(storage?.getItem(PHOTO_MOVIE_CHECK_KEY) ?? "null");
  } catch {
    saved = null;
  }
  if (!saved) {
    const kept = memoryFallback.get(fallbackKey(storage));
    if (kept) saved = JSON.parse(kept);
  }
  if (!saved || typeof saved !== "object") return empty;
  if (!(now - Number(saved.at) < MOVIE_CHECK_MAX_AGE_MS) || Number(saved.at) > now + 60000) return { ...empty, changed: ["age"] };
  if (saved.format === MOVIE_CHECK_FORMAT && saved.env && typeof saved.env === "object") {
    const changed = changedEnvParts(saved.env, signature);
    if (changed.length) return { ...empty, changed };
  } else {
    // 古い形（v446）：stamp（確かめ方・部品の版・UA 全体）が同じときだけ使う。
    // 【v448 photo4】アプリの版では確かめ直さない（前：今の版が分かると「アプリが更新された」として確かめ直した）。次に書くとき新しい形にする（migrate）
    if (saved.stamp !== empty.stamp) return { ...empty, changed: ["legacy"] };
  }
  const migrate = saved.format !== MOVIE_CHECK_FORMAT;
  const engines = {};
  for (const engine of MOVIE_ENGINES) {
    const row = saved.engines?.[engine];
    if (row && typeof row.ok === "boolean") engines[engine] = row;
  }
  if (MOVIE_ENGINES.includes(saved.running)) {
    const before = engines[saved.running];
    const attempts = before && !before.ok && before.transient ? (Number(before.attempts) || 1) + 1 : 1;
    engines[saved.running] = { ok: false, reason: "crashed", transient: true, attempts, features: {}, reasons: [], at: Number(saved.runningAt) || now };
  }
  return { stamp: empty.stamp, env: signature, at: Number(saved.at), engines, changed: [], ...(migrate ? { migrate: true } : {}) };
}

function writeMovieCheck(record, storage, running = null, now = Date.now()) {
  const text = JSON.stringify({ format: MOVIE_CHECK_FORMAT, stamp: record.stamp, env: record.env, at: record.at, engines: record.engines, ...(running ? { running, runningAt: now } : {}) });
  try {
    if (!storage) throw new Error("no-storage");
    storage.setItem(PHOTO_MOVIE_CHECK_KEY, text);
    memoryFallback.delete(fallbackKey(storage));
  } catch {
    // 保存できない端末（容量がいっぱい・プライベート）：この画面を開いている間だけ覚える（ほかは変わらない）
    memoryFallback.set(fallbackKey(storage), text);
  }
}

// 覚えた結果を、もう一度確かめるべきか（一時的な失敗で、回数の上限に届いていない）
export function needsRecheck(row) {
  if (!row) return true;
  if (row.ok || !row.transient) return false;
  const limit = TRANSIENT_MAX_ATTEMPTS[row.reason] ?? TRANSIENT_MAX_ATTEMPTS.default;
  return (Number(row.attempts) || 1) < limit;
}

// やり直す（［もう一度確かめる］）：この1つの値だけを消す
export function forgetMovieCheck(storage = defaultStorage()) {
  memoryFallback.delete(fallbackKey(storage));
  try {
    storage?.removeItem(PHOTO_MOVIE_CHECK_KEY);
  } catch {
    // そのまま
  }
}

// ---- 部品があるか（すぐ分かること。試しの書き出しはしない） ----
// 【v447 movie2】Mediabunny の公式資料（Supported formats & codecs）で、符号化・復号は WebCodecs 次第（canEncode／canDecode が
// VideoEncoder／AudioEncoder／VideoDecoder／AudioDecoder の isConfigSupported を使う）とされているので、同じことを入口で軽く確かめる。
// 読み込みが要らない（Mediabunny 本体を読まない）ように、WebCodecs を直接呼ぶ。
const AVC_DECODE_CONFIG = Object.freeze({ codec: "avc1.640028", codedWidth: 1920, codedHeight: 1080 });
const HEVC_DECODE_CONFIG = Object.freeze({ codec: "hvc1.1.6.L120.B0", codedWidth: 1920, codedHeight: 1080 });
const AAC_DECODE_CONFIG = Object.freeze({ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2 });

async function supportedBy(api, config) {
  if (typeof api?.isConfigSupported !== "function") return false;
  try {
    return (await api.isConfigSupported({ ...config }))?.supported === true;
  } catch {
    return false;
  }
}

export async function quickMovieCapabilities(env = globalThis, size = CHECK_SIZE) {
  const support = await checkMovieSupport(size, env).catch(() => ({ ok: false, reason: "no-webcodecs", codec: null, audioCodec: null }));
  const doc = env.document ?? globalThis.document;
  let playMp4 = "";
  try {
    playMp4 = doc?.createElement?.("video")?.canPlayType?.('video/mp4; codecs="avc1.42E01E"') ?? "";
  } catch {
    playMp4 = "";
  }
  let canvas2d = false;
  try {
    canvas2d = Boolean(doc?.createElement?.("canvas")?.getContext?.("2d"));
  } catch {
    canvas2d = false;
  }
  const decoder = typeof env.VideoDecoder === "function";
  const [videoDecode, hevcDecode, audioDecode] = support.ok
    ? await Promise.all([supportedBy(env.VideoDecoder, AVC_DECODE_CONFIG), supportedBy(env.VideoDecoder, HEVC_DECODE_CONFIG), supportedBy(env.AudioDecoder, AAC_DECODE_CONFIG)])
    : [false, false, false];
  return {
    encoder: support.ok && canvas2d !== false,
    reason: support.ok ? (canvas2d ? null : "no-canvas") : support.reason,
    codec: support.codec,
    audioCodec: support.audioCodec,
    decoder,
    videoDecode,
    hevcDecode,
    audioDecode,
    canvas2d,
    offscreen: typeof env.OffscreenCanvas === "function",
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
  // 【v450 movie】途中で失敗しても（encode が例外・メモリー不足など）、コマと符号化の部品を必ず閉じる（閉じないと、次の書き出しの部品が足りなくなることがある）
  try {
    for (let i = 0; i < frames; i += 1) {
      // 左上の小さな印だけ毎回変える（同じ絵が続いても、コマとして数えられるように）
      ctx.fillStyle = `rgb(${(i * 8) % 256}, 0, 0)`;
      ctx.fillRect(0, 0, 8, 8);
      const frame = new env.VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / MOVIE_FPS), duration: Math.round(1e6 / MOVIE_FPS) });
      try {
        video.encode(frame, { keyFrame: i === 0 });
      } finally {
        frame.close();
      }
      while (video.encodeQueueSize > 6 && !failure) await new Promise((resolve) => setTimeout(resolve, 4));
    }
    await video.flush();
  } finally {
    closeCodec(video);
  }
  if (withAudio) {
    const audio = new env.AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (error) => (failure = error) });
    try {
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
        try {
          audio.encode(chunk);
        } finally {
          chunk.close();
        }
      }
      await audio.flush();
    } finally {
      closeCodec(audio);
    }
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
const SAMPLE_POINTS = Object.freeze(["center", "left", "right", "top", "bottom"]);
// 2つの読み取りが、どの場所でもほとんど同じ色か（前の位置の絵がまだ出ている、を見分ける）
export function sameSample(a, b, gap = 24) {
  if (!a || !b) return false;
  return SAMPLE_POINTS.every((point) => a[point] && b[point] && colorGap(a[point], b[point]) <= gap);
}

// 【v450 movie】新しいコマが画面に出るのを待つ（requestVideoFrameCallback があれば、それで。無い端末・来ないときは ms で先へ）。
// 「seeked」の直後は、まだ前の位置の絵が出ていることがある（Chromium のヘッドレスで、30回中8回。前の <video> が残っていると 30回中21回）
// 時間で先へ進んだときは、登録した呼び出しを cancelVideoFrameCallback で外す（止まった動画では呼ばれないまま残るため）
function nextPresentedFrame(video, ms) {
  return new Promise((resolve) => {
    let handle = null;
    const timer = setTimeout(() => {
      if (handle !== null && typeof video.cancelVideoFrameCallback === "function") {
        try {
          video.cancelVideoFrameCallback(handle);
        } catch {
          // 外せなくても困らない（動画はこのあと捨てる）
        }
      }
      resolve();
    }, ms);
    if (typeof video.requestVideoFrameCallback !== "function") return;
    try {
      handle = video.requestVideoFrameCallback(() => {
        clearTimeout(timer);
        resolve();
      });
    } catch {
      // 待てない端末：ms で先へ
    }
  });
}

// 再生の確かめ（<video>）：長さ・大きさ・写真の区切りの色・動画の区切りの向き・少し再生して進むか
// 【v450 movie】位置を変えたあと、新しいコマが出るのを待ってから色を読む。読んだ色が「前の位置」とまったく同じなら、
//   前の絵が残っているかもしれないので、少し待って読み直す（STALE_RETRIES 回まで）。本当に同じ絵の動画（動画の区切りが入っていない）なら、
//   読み直しても同じなので、判定は変わらない（数百ミリ秒の待ちが増えるだけ）。
export const STALE_RETRIES = 3;
export async function inspectPlayback(blob, { doc = globalThis.document, photoAt = CHECK_PHOTO_SECONDS / 2, videoAt = CHECK_PHOTO_SECONDS + CHECK_CLIP_SECONDS / 2, frameWaitMs = 250 } = {}) {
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
    const seekTo = async (time, previous = null) => {
      // 新しいコマを待つ約束は、位置を変える前に用意する（seeked より先にコマが出ても取りこぼさない）
      const presented = nextPresentedFrame(video, frameWaitMs);
      video.currentTime = time;
      await waitFor(video, "seeked", 5000);
      await presented;
      let colors = sampleColors(video, doc);
      for (let retry = 0; retry < STALE_RETRIES && sameSample(colors, previous); retry += 1) {
        out.staleRetries = (out.staleRetries ?? 0) + 1;
        await nextPresentedFrame(video, Math.round(frameWaitMs / 2));
        colors = sampleColors(video, doc);
      }
      return colors;
    };
    out.photo = await seekTo(photoAt);
    out.clip = await seekTo(videoAt, out.photo);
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

// 【v450 movie】だめだった所が「<video> で読んだ結果」（再生・写真の色・動画の色・向き）だけか。
// 長さ・コマの数（入れ物の中身）がだめなら false（読み直しても変わらない）
const PLAYBACK_FEATURES = Object.freeze(["playback", "photo", "video", "orientation"]);
export function playbackOnlyFailure(features = {}) {
  const failed = ["playback", "length", "frames", "photo", "video", "orientation"].filter((key) => features[key] === false);
  return failed.length > 0 && failed.every((key) => PLAYBACK_FEATURES.includes(key));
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
  if (engine === "mediabunny" && !(quick.decoder && (quick.videoDecode || typeof env.VideoDecoder?.isConfigSupported !== "function"))) return { ok: false, audio: false, reason: "no-decoder", features: {}, reasons: ["動画を読む部品（VideoDecoder の H.264）が無い"], ms: 0 };
  const controller = new AbortController();
  // 【v447 movie2】確かめている途中でアプリから離れた（画面が隠れた）ら、やめて「一時的な失敗」にする（次に開いたときに確かめ直す）
  let hidden = false;
  const onHidden = () => {
    if (doc?.visibilityState !== "hidden") return;
    hidden = true;
    controller.abort();
  };
  doc?.addEventListener?.("visibilitychange", onHidden);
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
    let verdict = judgeMovieCheck({ playback, container, beep, cancel, audioExpected: Boolean(material.audio) });
    // 【v450 movie】「使えない」はこの端末に長く覚える（版が変わるか30日まで確かめ直さない）ので、読み直しで変わりうる所
    // （<video> で再生して読んだ色・向き・再生が進むか）だけがだめなときは、同じ動画をもう一度読み直して決める（作り直さない・1回だけ）。
    // 入れ物の中身（長さ・コマの数）がだめなときは、読み直しても変わらないので、そのまま。
    let reinspected = false;
    if (!verdict.ok && playbackOnlyFailure(verdict.features) && !controller.signal.aborted) {
      reinspected = true;
      const again = await (inspect.playback ?? inspectPlayback)(movie.blob, { doc });
      verdict = judgeMovieCheck({ playback: again, container, beep, cancel, audioExpected: Boolean(material.audio) });
    }
    // 【v450 movie】読み直している途中でアプリから離れた（画面が隠れると <video> の再生が止まり、「再生しても進まない」になりうる）：
    // 測った結果で「使えない」と決めず、一時的な失敗（hidden）にする（次に開いたときに確かめ直す）。前は書き出しの途中だけを見ていた
    if (hidden && !verdict.ok) return { ok: false, audio: false, reason: "hidden", features: {}, reasons: ["確かめている途中で、アプリから離れた"], ms: Math.round(performance.now() - started) };
    return { ...verdict, reason: verdict.ok ? null : "check-failed", ms: Math.round(performance.now() - started), measures: { duration: container?.duration ?? playback.duration, packets: container?.packets ?? null, beep: beep?.onset ?? null, cancelMs: cancel.ms, ...(reinspected ? { reinspected: true } : {}) } };
  } catch (error) {
    if (hidden) return { ok: false, audio: false, reason: "hidden", features: {}, reasons: ["確かめている途中で、アプリから離れた"], ms: Math.round(performance.now() - started) };
    const code = error?.code || (isMemoryError(error) ? "memory" : "error");
    return { ok: false, audio: false, reason: code, features: {}, reasons: [`試しの書き出しで失敗した（${String(error?.message ?? error).slice(0, 80)}）`], ms: Math.round(performance.now() - started) };
  } finally {
    doc?.removeEventListener?.("visibilitychange", onHidden);
  }
}

// ---- 確かめて覚える（覚えた結果があれば、試しの書き出しはしない） ----
// engines：確かめる作り方の順（例：["mediabunny"]）。前の作り方が使えれば、後ろは確かめない（firstOk）
// context：{ app, ua, quick }（【v447】アプリの版・OS とブラウザの版・軽い検査の印。変わったら確かめ直す）
// 【v447】前回が一時的な失敗（needsRecheck）なら、もう一度確かめる。onStatus(engine, { retry, changed })
// 戻り値：記録（readMovieCheck の形）
export async function ensureMovieChecks(engines, { env = globalThis, storage = defaultStorage(), firstOk = true, run = runEngineCheck, onStatus = () => {}, now = () => Date.now(), context = {} } = {}) {
  const record = readMovieCheck(storage, env, now(), context);
  let wrote = false;
  for (const [index, engine] of engines.entries()) {
    // 【v448 photo4】前の順の作り方が使えれば、後ろは確かめない（前：どれか1つでも使えれば止めたため、Mediabunny が書き出しに失敗したあと
    // 今までの方式〈写真だけ〉に黙って切り替わり、Mediabunny を確かめ直さなかった）
    if (firstOk && engines.slice(0, index).some((other) => record.engines[other]?.ok)) break;
    const before = record.engines[engine];
    if (before && !needsRecheck(before)) continue;
    onStatus(engine, { retry: Boolean(before), changed: record.changed ?? [], reason: before?.reason ?? null });
    // 落ちたときに分かるように、始める前に「確かめている途中」の印を残す
    writeMovieCheck(record, storage, engine, now());
    const result = await run(engine, { env });
    const transient = !result.ok && TRANSIENT_REASONS.includes(result.reason);
    const attempts = transient ? (before && !before.ok && before.transient ? (Number(before.attempts) || 1) + 1 : 1) : undefined;
    record.engines[engine] = {
      ok: result.ok,
      audio: Boolean(result.audio),
      reason: result.reason ?? null,
      ...(transient ? { transient: true, attempts } : {}),
      features: result.features ?? {},
      reasons: (result.reasons ?? []).slice(0, 4),
      measures: result.measures ?? null,
      ms: result.ms ?? null,
      at: now(),
    };
    writeMovieCheck(record, storage, null, now());
    wrote = true;
  }
  // 古い形（v446）を確かめ直さずに使ったときは、新しい形で書き直す（結果・確かめた時刻はそのまま）
  if (record.migrate && !wrote) writeMovieCheck(record, storage, null, now());
  delete record.migrate;
  return record;
}

// 【v448 photo4】実際の書き出しが失敗した：その作り方を「一時的な失敗（export-failed）」として覚え、次に入口を開いたときに確かめ直す。
// 利用者がやめた（aborted）・読めない動画（video-read）・中身が空（empty）・使えないと分かっている（unverified）は端末の問題ではないので覚えない。
// 覚えた結果が無い・その作り方が使えると覚えていないときは何もしない。戻り値：覚えたか
export const EXPORT_FAILURE_IGNORED = Object.freeze(["aborted", "video-read", "empty", "unverified"]);
export function noteMovieExportFailure(engine, code, { storage = defaultStorage(), env = globalThis, now = Date.now() } = {}) {
  if (!MOVIE_ENGINES.includes(engine) || EXPORT_FAILURE_IGNORED.includes(code)) return false;
  let saved = null;
  try {
    saved = JSON.parse(storage?.getItem(PHOTO_MOVIE_CHECK_KEY) ?? "null");
  } catch {
    saved = null;
  }
  if (!saved) {
    const kept = memoryFallback.get(fallbackKey(storage));
    if (kept) saved = JSON.parse(kept);
  }
  if (!saved || typeof saved !== "object" || !saved.engines?.[engine]?.ok) return false;
  const record = { stamp: saved.stamp ?? movieCheckStamp(env), env: saved.env && typeof saved.env === "object" ? saved.env : currentEnvSignature(env), at: Number(saved.at) || now, engines: { ...saved.engines } };
  record.engines[engine] = { ...saved.engines[engine], ok: false, reason: "export-failed", transient: true, attempts: 1, failedCode: String(code || "error").slice(0, 20), reasons: ["書き出しに失敗しました"], at: now };
  writeMovieCheck(record, storage, null, now);
  return true;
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
  // 【v447】一時的な失敗（まだ確かめ直せる）だけ：使えないと決めつけない
  const pending = rows.length > 0 && rows.every((row) => !row.ok && row.transient && needsRecheck(row));
  const reason = pending
    ? "確かめ終わる前に止まりました（途中でアプリから離れた・時間がかかった など）。もう一度確かめられます。"
    : crashed
    ? "前に確かめたとき、途中で止まりました（端末のメモリーが足りない可能性があります）。"
    : rows.length
      ? `この端末では、正しい動画を作れませんでした（${[...new Set(rows.flatMap((row) => row.reasons ?? []).map((text) => text.replace(/（.*$/, "")))].slice(0, 2).join("・") || "確かめに失敗"}）。`
      : "この端末では、動画を作れるか確かめられませんでした。";
  return { primary: null, audio: false, reason };
}

// 【v447 movie2】今までの方式（mp4-muxer）は「写真だけ」の動画に限る：
//   v444・v446 の測定で、写真だけ（10秒・300/300コマ）は正しく作れたが、動画を3本つなぐと各動画で 5〜8コマ抜けた（NG）。
//   試しの書き出し（2秒）が通っても、長い・重い動画をつなぐとコマが抜けることがあるので、動画を入れる書き出しには使わない。
// hasVideo：true（動画を入れる）／false（写真だけ）／null（入口ではまだ分からない）
// 戻り値：{ primary, audio, photoOnly（写真だけなら作れる）, reason }
export function pickMovieEngineFor(record, { forceCurrent = false, hasVideo = null } = {}) {
  const base = pickMovieEngine(record, { forceCurrent });
  if (base.primary !== "current") return { ...base, photoOnly: false };
  if (hasVideo === true) return { primary: null, audio: false, photoOnly: true, reason: PHOTO_ONLY_REASON };
  return { ...base, audio: false, photoOnly: true };
}
export const PHOTO_ONLY_REASON = "この端末では、写真だけの動画なら作れます（動画をつなぐと、コマが抜けることがあるため）。";

// 使えない端末に出す文（本人の指示の文）
export const MOVIE_UNSUPPORTED_TEXT = "この端末では動画の書き出しは使えません。写真と動画の再生・スライドショーは使えます。";

// 軽い検査の結果を、利用者に見せる短い理由にする
export function quickReasonText(reason) {
  if (reason === "no-webcodecs") return "動画を作る仕組み（WebCodecs）がありません。";
  if (reason === "no-h264") return "MP4（H.264）の動画を作れません。";
  if (reason === "no-canvas") return "絵を描く仕組み（canvas）が使えません。";
  return "";
}

// ---- 【v447 movie2】書き出しの入口で判定する（写真を選ぶ前） ----
// 1. 軽い検査（すぐ終わる）→ だめなら、試しの書き出しはせずに「使えない」
// 2. 覚えた結果があり、確かめ直しが要らなければ、それを使う（試しの書き出しはしない）
// 3. 無い・版が変わった・前回が一時的な失敗 → 試しの書き出しを1回（数秒）
// options：{ env, storage, size, hasVideo, onStatus(engine, info), run, appVersion, uaSignature, quick }（後ろの4つはテスト用）
// 戻り値：{ ok, primary, audio, photoOnly, reason, code, recheckable, quick, record, ran（試しの書き出しをしたか） }
export async function preflightMovieExport({ env = globalThis, storage = defaultStorage(), size = STORY_MOVIE_SIZE, hasVideo = null, onStatus = () => {}, run = runEngineCheck, appVersion, uaSignature, quick: givenQuick } = {}) {
  const quick = givenQuick ?? (await quickMovieCapabilities(env, size));
  if (!quick.encoder) return { ok: false, primary: null, audio: false, photoOnly: false, code: quick.reason, reason: quickReasonText(quick.reason), recheckable: false, quick, record: null, ran: false };
  const [app, ua] = await Promise.all([appVersion ?? getAppVersion(env), uaSignature ?? uaVersionSignature(env)]);
  const forceCurrent = new URLSearchParams(env.location?.search ?? "").get("engine") === "current";
  const order = forceCurrent ? ["current"] : ["mediabunny", "current"];
  let ran = false;
  const record = await ensureMovieChecks(order, {
    env,
    storage,
    run,
    context: { app, ua, quick: quickFingerprint(quick) },
    onStatus: (engine, info) => {
      ran = true;
      onStatus(engine, info);
    },
  });
  const choice = pickMovieEngineFor(record, { forceCurrent, hasVideo });
  const audio = Boolean(choice.audio && quick.audioCodec);
  return { ok: Boolean(choice.primary), primary: choice.primary, audio, photoOnly: choice.photoOnly, code: choice.primary ? null : "unverified", reason: choice.primary ? (choice.photoOnly ? PHOTO_ONLY_REASON : null) : choice.reason, recheckable: !choice.primary, quick, record, ran };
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

// 【v448 photo4】試しの書き出しをしている間の文（なぜ今確かめるのか）。info：ensureMovieChecks の onStatus の2つ目
export function checkStatusText(info = {}) {
  const tail = "（数秒。写真・動画は使いません）…";
  if (info.reason === "export-failed") return `前回の書き出しがうまくいかなかったので、この端末で正しく作れるかを確かめ直しています${tail}`;
  if (info.retry) return `前回は確かめ終わらなかったので、もう一度確かめています${tail}`;
  const changed = info.changed ?? [];
  if (changed.includes("ua") || changed.includes("quick")) return `ブラウザまたは OS が更新されたので、この端末で正しく作れるかを確かめ直しています${tail}`;
  if (changed.includes("mb") || changed.includes("mux") || changed.includes("check")) return `動画を作る部品が新しくなったので、確かめ直しています${tail}`;
  if (changed.includes("age")) return `前に確かめてから日がたったので、確かめ直しています${tail}`;
  return "初めてなので、この端末で正しく作れるかを、短い試しの動画で確かめています（数秒・1回だけ。写真・動画は使いません）…";
}
