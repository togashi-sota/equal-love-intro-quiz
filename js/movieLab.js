// 思い出ムービーの「試験画面」（2026-12-07 v441 新設・試験中。ふつうの利用者には出さない）。
//
// 目的：iPhone の実機で「写真・動画を1本の動画にする」がどこまでできるかを、利用者の写真を使わずに安全に確かめる。
//   ・この端末でできること（WebCodecs・MediaRecorder・共有シートなど）を、開いたときに自動で調べて表にする（選ばせない）。
//   ・試験用の絵（色の四角と番号）と、合成の音（ピーという音。楽曲ではない）だけで、短い動画を作って長さ・大きさ・時間を測る。
//   ・できた動画はこの画面の中で再生できる。［端末に保存］は押したときだけ（共有シート／ダウンロード）。SNS などへの共有は勧めない。
//   ・自分の写真・動画で試すときは、思い出アルバムの再生の［設定］→「思い出動画を作る（試験中）」（この画面からは開き方を案内するだけ）。
// 入口：設定・データ管理 →［個別に読み込む］→「フォトスタジオの試験中の機能を出す」にチェック →［思い出ムービーの試験画面］、
//       または URL の ?studiolab=movie-test（js/photoStudioLab.js）。
// どこへも送らない（Firebase を含む）。アプリのデータ（写真・動画・アルバム・音源）には触れない。覚えるのはチェックリストの印だけ（localStorage）。
import { buildMovie, checkMovieSupport, STORY_MOVIE_SIZE, MUXER_URL, movieErrorText } from "./photoStudioMovieExport.js";
import { planComposition, sourcesFromComposition, DEFAULT_MOVIE_OPTIONS } from "./memoryMovie.js";
import { loadVideoBlob } from "./photoStudioVideo.js";
import { deliverImage, isAppleTouchDevice } from "./photoExport.js";

export const MOVIE_LAB_CHECKLIST_KEY = "movieLab.checklist.v1";
const STYLE_ID = "movie-lab-css";
const OVERLAY_ID = "movie-lab";

// 本人が実機で確かめる項目（画面と NOTES の両方に同じものを出す）
export const MOVIE_LAB_CHECKLIST = Object.freeze([
  { id: "open", text: "この画面が開けた（Safari と、ホーム画面に追加したアプリの両方で）" },
  { id: "table", text: "「この端末でできること」の表を見た（○×をスクリーンショットで残す）" },
  { id: "wc-photos", text: "［写真だけ（WebCodecs）］で 10秒の動画ができ、下のプレビューで最後まで再生できた" },
  { id: "save", text: "できた動画を［端末に保存］→ 共有シートの「ビデオを保存」→ 写真アプリに入った" },
  { id: "mr-photos", text: "［写真だけ（MediaRecorder）］でも動画ができた（長さのずれを見る）" },
  { id: "tone", text: "［音つきの動画］で、ピーという音が聞こえた（音を出して再生）" },
  { id: "mixed", text: "［写真と動画を混ぜる］で、動画の部分が動いていて、途中で止まらなかった" },
  { id: "styled", text: "［タイトル・日付・フレームつき］で、文字とフチが読める大きさだった" },
  { id: "background", text: "作っている途中でホームへ戻る → 戻ったとき「途中で止まりました」などと出て、アプリは落ちなかった" },
  { id: "own", text: "自分の写真で：思い出アルバム →［▶ スライドショー］→［設定］→「思い出動画を作る（試験中）」で作って保存できた（任意）" },
  { id: "heat", text: "作っている間・作った後に、端末が熱くなりすぎない・ほかの画面（クイズ・音楽）が重くならない" },
]);

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadChecklist(storage = defaultStorage()) {
  try {
    const saved = JSON.parse(storage?.getItem(MOVIE_LAB_CHECKLIST_KEY) ?? "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

function saveChecklist(state, storage = defaultStorage()) {
  try {
    storage?.setItem(MOVIE_LAB_CHECKLIST_KEY, JSON.stringify(state));
  } catch {
    // 覚えられないだけ
  }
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
  add("video-decoder", "動画を読む（WebCodecs VideoDecoder）", typeof env.VideoDecoder === "function", typeof env.VideoDecoder === "function" ? "あり（今の試作では使っていない）" : "無い");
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
export function labPicture(index, { width = 720, height = 1280, label = "試験の絵" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, COLORS[index % COLORS.length]);
  gradient.addColorStop(1, "#1a0b24");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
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
export async function makeToneVideo({ seconds = 3, width = 640, height = 360, frequency = 660, env = globalThis } = {}) {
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
    ctx.fillStyle = `hsl(${(i * 6) % 360}, 70%, 55%)`;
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

// 試験のとおりに作る（画面と同じ処理。テストからも呼ぶ）。戻り値：{ blob, expected, ms, method, audio, heapMB?, note? }
export async function runLabTest(kind, { signal = null, onProgress = () => {}, env = globalThis } = {}) {
  const started = performance.now();
  const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
  let heapMax = heap();
  const progress = (value) => {
    const h = heap();
    if (h !== null && h > heapMax) heapMax = h;
    onProgress(value);
  };
  const photoItem = (i) => ({ id: `lab-${i}`, kind: "photo", title: `試験の絵 ${i + 1}`, date: "2026-12-07", loadBlob: () => canvasBlob(labPicture(i, { width: 1080, height: 1440, label: "試験の絵" })) });
  const finish = async (made, extra = {}) => ({ ...made, ms: Math.round(performance.now() - started), heapMB: heapMax, method: extra.method ?? "WebCodecs", ...extra });
  if (kind === "wc-photos") {
    const sources = Array.from({ length: 5 }, (_, i) => ({ kind: "photo", label: `絵${i + 1}`, seconds: 2, render: async () => labPicture(i) }));
    const movie = await buildMovie(sources, { ...STORY_MOVIE_SIZE, withAudio: false, signal, onProgress: ({ done, total }) => progress(total ? done / total : 0), env });
    return finish({ blob: movie.blob, expected: movie.duration, audio: false });
  }
  if (kind === "mr-photos" || kind === "mr-tone") {
    const recorded = await recordWithMediaRecorder({ count: 5, secondsEach: 2, tone: kind === "mr-tone", signal, env });
    return finish({ blob: recorded.blob, expected: recorded.expected, audio: kind === "mr-tone" }, { method: `MediaRecorder（${recorded.mimeType || "形式不明"}）` });
  }
  if (kind === "tone") {
    const tone = await makeToneVideo({ seconds: 6, env });
    return finish({ blob: tone.blob, expected: 6, audio: tone.audio }, { note: tone.audio ? "" : "この端末では音（AAC）を作れないため、映像だけです。" });
  }
  if (kind === "mixed" || kind === "styled") {
    const tone = await makeToneVideo({ seconds: 4, env });
    const items = [photoItem(0), { id: "lab-v", kind: "video", title: "合成の動画", date: "2026-12-07", loadBlob: async () => tone.blob }, photoItem(1), photoItem(2)];
    const options = kind === "styled" ? { ...DEFAULT_MOVIE_OPTIONS, style: "live", photoSeconds: 2, videoLimit: 0 } : { ...DEFAULT_MOVIE_OPTIONS, style: "simple", titleCard: false, showDate: false, fade: false, photoSeconds: 2, videoLimit: 0 };
    const plan = planComposition(items, options);
    const sources = await sourcesFromComposition(plan, options, kind === "styled" ? "試験のタイトル（思い出ムービー）" : "");
    const movie = await buildMovie(sources, { ...STORY_MOVIE_SIZE, withAudio: true, signal, loadVideo: (blob) => loadVideoBlob(blob), onProgress: ({ done, total }) => progress(total ? done / total : 0), env });
    return finish({ blob: movie.blob, expected: movie.duration, audio: movie.audio, skipped: movie.skipped });
  }
  throw new Error(`unknown test ${kind}`);
}

export const MOVIE_LAB_TESTS = Object.freeze([
  { id: "wc-photos", label: "写真だけ（WebCodecs）", note: "試験の絵5枚×2秒＝10秒。いちばん基本の作り方" },
  { id: "mr-photos", label: "写真だけ（MediaRecorder）", note: "同じ10秒を「録る」方式で。10秒かかる・長さがずれることがある" },
  { id: "tone", label: "音つきの動画", note: "合成のピーという音（楽曲ではない）つき 6秒。音を作れるかを見る" },
  { id: "mixed", label: "写真と動画を混ぜる", note: "絵＋合成の動画（音つき）＋絵2枚。動画をつなぐ・音を取り出す" },
  { id: "styled", label: "タイトル・日付・フレームつき", note: "思い出動画と同じ描き方（ライブの夜のフチ・タイトル・日付）" },
  { id: "mr-tone", label: "録る方式＋音（MediaRecorder）", note: "合成の音を一緒に録る。音と絵がずれないか" },
]);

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

let current = null;
export function closeMovieLab() {
  current?.close();
}

export function openMovieLab({ storage = defaultStorage(), env = globalThis } = {}) {
  current?.close();
  ensureStyles();
  const results = [];
  let capabilities = [];
  let made = null; // { url, blob }
  let controller = null;
  const capsBody = el("tbody", { id: "movie-lab-caps" }, el("tr", {}, el("td", { colspan: "3", text: "調べています…" })));
  const status = el("p", { class: "movie-lab-status", id: "movie-lab-status", role: "status", "aria-live": "polite" });
  const resultBox = el("div", { class: "movie-lab-result", id: "movie-lab-result" });
  const logList = el("ul", { class: "movie-lab-log", id: "movie-lab-log" });
  const cancel = el("button", { type: "button", class: "secondary-button", id: "movie-lab-cancel", hidden: true, text: "やめる", onclick: () => controller?.abort() });
  const buttons = MOVIE_LAB_TESTS.map((test) =>
    el("button", { type: "button", class: "movie-lab-test", id: `movie-lab-run-${test.id}`, onclick: () => run(test) }, el("b", { text: test.label }), el("small", { text: test.note })),
  );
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
  const close = () => {
    controller?.abort();
    if (made?.url) URL.revokeObjectURL(made.url);
    made = null;
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    if (current === handle) current = null;
  };
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };
  const overlay = el(
    "div",
    { class: "modal-overlay movie-lab", id: OVERLAY_ID, role: "dialog", "aria-modal": "true", "aria-label": "思い出ムービーの試験画面" },
    el(
      "div",
      { class: "movie-lab-panel" },
      el("div", { class: "movie-lab-head" }, el("h2", { text: "思い出ムービーの試験画面" }), el("button", { type: "button", class: "movie-lab-close", id: "movie-lab-close", "aria-label": "閉じる", text: "×", onclick: () => close() })),
      el("p", { class: "movie-lab-lead", text: "試験中の機能です（ふつうの画面には出していません）。試験用の絵と合成の音だけで短い動画を作り、この端末でどこまでできるかを確かめます。あなたの写真・動画・アルバムは使いません・変えません。どこへも送りません。" }),
      el("h3", { text: "1. この端末でできること（自動で調べました）" }),
      el("table", { class: "movie-lab-table" }, el("thead", {}, el("tr", {}, el("th", { text: "できること" }), el("th", { text: "" }), el("th", { text: "くわしく" }))), capsBody),
      el("h3", { text: "2. 試しに作る（1つずつ。数秒〜20秒ほど）" }),
      el("div", { class: "movie-lab-tests" }, buttons),
      el("div", { class: "movie-lab-actions" }, cancel),
      status,
      resultBox,
      el("h3", { text: "3. 結果" }),
      logList,
      el("div", { class: "movie-lab-actions" }, el("button", { type: "button", class: "secondary-button", id: "movie-lab-copy", text: "結果の文字をコピー（動画は含みません）", onclick: () => copyResults() }), copyStatus),
      el("h3", { text: "4. 実機で確かめること（チェックはこの端末にだけ残ります）" }),
      checklist,
      el("p", { class: "movie-lab-note", text: "自分の写真・動画で試すとき：推しフォトスタジオ → 思い出アルバム →［▶ スライドショー］など → 右上の［設定］→「この写真・動画で思い出動画を作る（試験中）」。作った動画は自動ではアルバムに入りません。アプリの楽曲は動画に入れません。" }),
    ),
  );
  overlay.style.zIndex = "96";

  async function run(test) {
    if (controller) return;
    controller = new AbortController();
    buttons.forEach((button) => (button.disabled = true));
    cancel.hidden = false;
    status.className = "movie-lab-status";
    status.textContent = `「${test.label}」を作っています…（この画面を開いたままにしてください）`;
    if (made?.url) URL.revokeObjectURL(made.url);
    made = null;
    resultBox.replaceChildren();
    try {
      const out = await runLabTest(test.id, {
        signal: controller.signal,
        env,
        onProgress: (value) => {
          status.textContent = `「${test.label}」を作っています… ${Math.min(99, Math.floor(value * 100))}%（この画面を開いたままにしてください）`;
        },
      });
      const probe = await probeMovie(out.blob);
      const row = { test: test.label, ok: probe.playable && out.blob.size > 0, method: out.method, expected: out.expected, duration: probe.duration, size: out.blob.size, ms: out.ms, heapMB: out.heapMB, audio: out.audio, type: out.blob.type, video: `${probe.width}×${probe.height}` };
      results.push(row);
      const url = URL.createObjectURL(out.blob);
      made = { url, blob: out.blob };
      status.className = `movie-lab-status ${row.ok ? "is-ok" : "is-error"}`;
      status.textContent = row.ok
        ? `できました：${row.duration ?? "?"}秒（予定 ${row.expected}秒）・${mb(row.size)}・作るのに ${Math.round(row.ms / 100) / 10}秒${row.audio ? "・音あり" : ""}`
        : `ファイルはできましたが、この端末で再生できませんでした（${probe.reason ?? ""}）。`;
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
      resultBox.replaceChildren(...[preview, out.note ? el("p", { class: "movie-lab-note", text: out.note }) : null, el("div", { class: "movie-lab-actions" }, save), saveStatus].filter(Boolean));
    } catch (error) {
      const text = error?.code === "aborted" ? "やめました。" : error?.code === "no-recorder" ? "この端末では MediaRecorder（録る方式）が使えません。" : movieErrorText(error);
      const code = error?.code || error?.name || "error";
      const message = String(error?.message ?? error).slice(0, 120);
      // 同じ言葉が2回並ばないように（例「no-webcodecs: no-webcodecs」）
      results.push({ test: test.label, ok: false, error: message && message !== code ? `${code}: ${message}` : code });
      status.className = "movie-lab-status is-error";
      status.textContent = text;
    } finally {
      controller = null;
      buttons.forEach((button) => (button.disabled = false));
      cancel.hidden = true;
      renderLog();
    }
  }

  function resultLines() {
    return [
      `思い出ムービーの試験（${new Date().toLocaleString("ja-JP")}）`,
      ...capabilities.map((row) => `${mark(row.ok)} ${row.label}${row.detail ? `：${row.detail}` : ""}`),
      ...results.map((row) =>
        row.ok || row.duration !== undefined
          ? `[${row.ok ? "OK" : "NG"}] ${row.test}：${row.method}・長さ ${row.duration ?? "?"}秒（予定 ${row.expected}秒）・${mb(row.size)}・${row.video}・作るのに ${Math.round(row.ms / 100) / 10}秒${row.heapMB ? `・JS ${row.heapMB}MB` : ""}${row.audio ? "・音あり" : ""}${row.saved ? `・保存：${row.saved}` : ""}`
          : `[NG] ${row.test}：${row.error}`,
      ),
    ];
  }
  function renderLog() {
    logList.replaceChildren(...(results.length ? results : [{ empty: true }]).map((row) => el("li", { text: row.empty ? "まだ何も作っていません。" : resultLines()[capabilities.length + 1 + results.indexOf(row)] })));
  }
  async function copyResults() {
    const text = resultLines().join("\n");
    try {
      await navigator.clipboard.writeText(text);
      copyStatus.textContent = "コピーしました。";
    } catch {
      copyStatus.textContent = "コピーできませんでした（画面の文字を長押しで選んでください）。";
    }
  }

  const handle = { close, element: overlay, results, run: (id) => run(MOVIE_LAB_TESTS.find((test) => test.id === id)), ready: null };
  current = handle;
  document.body.append(overlay);
  document.addEventListener("keydown", onKey);
  renderLog();
  handle.ready = collectCapabilities(env).then((rows) => {
    capabilities = rows;
    capsBody.replaceChildren(...rows.map((row) => el("tr", { "data-cap": row.id }, el("td", { text: row.label }), el("td", { class: `movie-lab-mark is-${row.ok === true ? "yes" : row.ok === false ? "no" : "info"}`, text: mark(row.ok) }), el("td", { text: row.detail }))));
    return rows;
  });
  overlay.querySelector("#movie-lab-close").focus({ preventScroll: true });
  return handle;
}
