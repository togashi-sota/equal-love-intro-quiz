// 【v450 movie】動画の書き出しの「試しの書き出し」がときどき失敗した原因の直しのテスト（2026-12-15）。
// 原因：できた動画を <video> で読み直すとき、位置を変えた合図（seeked）の直後に色を読むと、まだ前の位置の絵が出ていることがある
//   （Chromium のヘッドレスで 30回中8回、前の <video> が残っていると 30回中21回）。すると「動画の区切りが入っていない」と判定し、
//   その端末に「Mediabunny は使えない」と長く覚えてしまう（思い出動画が写真だけになる・今までの方式に切り替わる）。
// 直し：①新しいコマが出るのを待ってから読む（requestVideoFrameCallback・無ければ時間）②前の位置と同じ色なら少し待って読み直す
//   ③<video> で読んだ所だけがだめなときは、同じ動画をもう一度読み直して決める ④途中で失敗しても、コマと符号化の部品を必ず閉じる。
// ここでは偽の <video>（色の出方を決められる）と偽の作り方を使う。本物の書き出しは movieCapabilityV446 のテストが確かめる。
import { assertEqual } from "./test-utils.js";
import { inspectPlayback, sameSample, playbackOnlyFailure, judgeMovieCheck, runEngineCheck, STALE_RETRIES } from "../js/movieCapability.js";
import { closeCodec, MovieExportError } from "../js/photoStudioMovieExport.js";

const GREEN = [0, 192, 64];
const RED = [224, 0, 0];
const BLUE = [0, 0, 224];

// 試しの動画の絵：0〜1秒は緑の一面（写真）、1〜2秒は左が赤・右が青（正しく回った縦向きの動画）
function frameAt(time, { brokenClip = false } = {}) {
  if (time < 1 || brokenClip) return () => GREEN;
  return (x) => (x <= 18 ? RED : BLUE);
}

// 偽の <video>：位置を変えると seeked はすぐ来るが、新しい絵が出るのは presentDelay ミリ秒あと（そのとき requestVideoFrameCallback を呼ぶ）
class FakeVideo extends EventTarget {
  constructor({ presentDelay = 40, rvfc = true, brokenClip = false } = {}) {
    super();
    this.presentDelay = presentDelay;
    this.brokenClip = brokenClip;
    this.time = 0;
    this.shown = frameAt(0);
    this.callbacks = [];
    this.duration = 2.005;
    this.videoWidth = 360;
    this.videoHeight = 640;
    if (!rvfc) this.requestVideoFrameCallback = undefined;
  }
  set src(value) {
    this._src = value;
    setTimeout(() => this.dispatchEvent(new Event("loadeddata")), 1);
  }
  get currentTime() {
    return this.time;
  }
  set currentTime(value) {
    this.time = value;
    setTimeout(() => this.dispatchEvent(new Event("seeked")), 1);
    setTimeout(() => {
      this.shown = frameAt(value, { brokenClip: this.brokenClip });
      const list = this.callbacks.splice(0);
      list.forEach((callback) => callback(performance.now(), {}));
    }, this.presentDelay);
  }
  requestVideoFrameCallback(callback) {
    this.nextHandle = (this.nextHandle ?? 0) + 1;
    callback.handle = this.nextHandle;
    this.callbacks.push(callback);
    return this.nextHandle;
  }
  cancelVideoFrameCallback(handle) {
    this.cancelled = (this.cancelled ?? 0) + 1;
    this.callbacks = this.callbacks.filter((callback) => callback.handle !== handle);
  }
  async play() {
    setTimeout(() => (this.time += 0.3), 50);
  }
  pause() {}
  removeAttribute() {}
  load() {}
}

// 偽の文書：<video> は上の偽物、<canvas> は「描いた <video> の今の絵」の色を返す
function fakeDoc(videoOptions) {
  const videos = [];
  return {
    videos,
    createElement(tag) {
      if (tag === "video") {
        const video = new FakeVideo(videoOptions);
        videos.push(video);
        return video;
      }
      let drawn = () => [0, 0, 0];
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: (video) => (drawn = video.shown),
          getImageData: (x, y) => ({ data: [...drawn(x, y), 255] }),
        }),
      };
    },
  };
}

const color = ([r, g, b]) => ({ r, g, b });

function runPureTests() {
  console.log("--- v450 movie：前の位置の絵が残っているかの見分け ---");
  const green = { center: color(GREEN), left: color(GREEN), right: color(GREEN), top: color(GREEN), bottom: color(GREEN) };
  const clip = { center: color(RED), left: color(RED), right: color(BLUE), top: color(RED), bottom: color(RED) };
  assertEqual([sameSample(green, { ...green }), sameSample(green, clip), sameSample(green, null), sameSample(null, null)], [true, false, false, false], "同じ色か：どの場所もほぼ同じときだけ（分からないときは同じと言わない）");
  assertEqual(
    [
      playbackOnlyFailure({ playback: true, length: true, frames: true, photo: true, video: false, orientation: false }),
      playbackOnlyFailure({ playback: false, length: true, frames: null, photo: true, video: true, orientation: true }),
      playbackOnlyFailure({ playback: true, length: false, frames: true, photo: true, video: false, orientation: false }),
      playbackOnlyFailure({ playback: true, length: true, frames: false, photo: true, video: true, orientation: true }),
      playbackOnlyFailure({ playback: true, length: true, frames: true, photo: true, video: true, orientation: true }),
    ],
    [true, true, false, false, false],
    "読み直してよいのは、<video> で読んだ所（再生・色・向き）だけがだめなとき（長さ・コマ落ちは読み直さない）",
  );
  const closed = [];
  closeCodec({ state: "configured", close: () => closed.push("a") });
  closeCodec({ state: "closed", close: () => closed.push("b") });
  closeCodec({ state: "configured", close: () => { throw new Error("x"); } });
  closeCodec(null);
  assertEqual(closed, ["a"], "符号化の部品を閉じる：閉じていないものだけ・閉じられなくても例外にしない");
}

async function runInspectTests() {
  console.log("--- v450 movie：位置を変えたあと、新しい絵が出てから色を読む ---");
  // requestVideoFrameCallback がある端末：新しい絵が 40ms 遅れて出ても、待ってから読む
  let doc = fakeDoc({ presentDelay: 40, rvfc: true });
  let out = await inspectPlayback(new Blob(["x"]), { doc });
  let verdict = judgeMovieCheck({ playback: out, container: { videoTrack: true, packets: 60, duration: 2.005 } });
  assertEqual([out.photo.center.g > 120, out.clip.left.r > 140, out.clip.right.b > 140, verdict.ok, out.staleRetries ?? 0], [true, true, true, true, 0], "新しい絵が遅れて出る（requestVideoFrameCallback あり）：待ってから読むので、写真も動画も正しく読める");
  // requestVideoFrameCallback が無い端末：時間で待ち、前の位置と同じ色なら読み直す
  doc = fakeDoc({ presentDelay: 300, rvfc: false });
  out = await inspectPlayback(new Blob(["x"]), { doc, frameWaitMs: 120 });
  verdict = judgeMovieCheck({ playback: out, container: { videoTrack: true, packets: 60, duration: 2.005 } });
  assertEqual([verdict.ok, out.staleRetries > 0, out.staleRetries <= STALE_RETRIES * 2], [true, true, true], "requestVideoFrameCallback が無い端末：前の位置と同じ色なら、少し待って読み直す");
  // 本当に動画の区切りが入っていない動画：読み直しても同じなので「入っていない」のまま（判定をゆるめない）
  doc = fakeDoc({ presentDelay: 5, rvfc: true, brokenClip: true });
  out = await inspectPlayback(new Blob(["x"]), { doc, frameWaitMs: 60 });
  verdict = judgeMovieCheck({ playback: out, container: { videoTrack: true, packets: 60, duration: 2.005 } });
  assertEqual([verdict.ok, verdict.features.video, out.staleRetries], [false, false, STALE_RETRIES], "本当に動画が入っていない：読み直しても「動画の区切りが入っていない」（使えると間違えない）");
  // 新しいコマが来ない（止まった動画）：時間で先へ進み、登録した呼び出しは cancelVideoFrameCallback で外す（残さない）
  doc = fakeDoc({ presentDelay: 5000, rvfc: true });
  out = await inspectPlayback(new Blob(["x"]), { doc, frameWaitMs: 30 });
  assertEqual([doc.videos[0].callbacks.length, doc.videos[0].cancelled > 0], [0, true], "新しいコマが来ないとき：待つための呼び出しを外して、残さない");
  // 変更前の読み方（待たない）だと、遅れて出る絵を読み違えることの確かめ（この偽物で原因を再現できている）
  doc = fakeDoc({ presentDelay: 300, rvfc: false });
  out = await inspectPlayback(new Blob(["x"]), { doc, frameWaitMs: 0 });
  assertEqual(out.clip.center.g > 120, true, "（原因の再現）待たずに読むと、前の位置の緑の絵を読んでしまう");
}

// 偽の端末（WebCodecs の H.264 がある）と、偽の作り方（中身は関係ない。やめる合図で止まる）
function fakeEnv() {
  const supported = { isConfigSupported: async () => ({ supported: true }) };
  return {
    VideoEncoder: Object.assign(function () {}, supported),
    VideoFrame: function () {},
    VideoDecoder: Object.assign(function () {}, supported),
    document,
    location: { search: "" },
    navigator: {},
  };
}
const fakeBuild = async (sources, { signal }) => {
  for (const source of sources) {
    if (source.render) await source.render();
    if (signal?.aborted) throw new MovieExportError("aborted");
  }
  return { blob: new Blob(["movie"], { type: "video/mp4" }), audio: false };
};
const GOOD_PLAYBACK = { playable: true, advanced: true, width: 360, height: 640, duration: 2.005, photo: { center: color(GREEN) }, clip: { center: color(RED), left: color(RED), right: color(BLUE), top: color(RED), bottom: color(RED) } };
const STALE_PLAYBACK = { ...GOOD_PLAYBACK, clip: { center: color(GREEN), left: color(GREEN), right: color(GREEN), top: color(GREEN), bottom: color(GREEN) } };

async function runReinspectTests() {
  console.log("--- v450 movie：<video> で読んだ所だけがだめなら、同じ動画をもう一度読む（覚える前に） ---");
  const clip = { blob: new Blob(["clip"]), audio: false };
  const sequence = (list) => {
    const calls = [];
    return { calls, playback: async () => (calls.push(1), list[Math.min(calls.length - 1, list.length - 1)]) };
  };
  const goodContainer = async () => ({ videoTrack: true, packets: 60, duration: 2.005, audioTrack: false });
  let seq = sequence([STALE_PLAYBACK, GOOD_PLAYBACK]);
  let result = await runEngineCheck("mediabunny", { env: fakeEnv(), builders: { mediabunny: fakeBuild }, clip, inspect: { playback: seq.playback, container: goodContainer } });
  assertEqual([result.ok, seq.calls.length, result.measures.reinspected], [true, 2, true], "1回目の読み取りが古い絵（動画の区切りが緑）：読み直して正しければ「使える」（作り直さない）");
  seq = sequence([STALE_PLAYBACK, STALE_PLAYBACK]);
  result = await runEngineCheck("mediabunny", { env: fakeEnv(), builders: { mediabunny: fakeBuild }, clip, inspect: { playback: seq.playback, container: goodContainer } });
  assertEqual([result.ok, result.reason, seq.calls.length, result.features.video], [false, "check-failed", 2, false], "読み直してもだめ：「使えない」（読み直しは1回だけ）");
  seq = sequence([GOOD_PLAYBACK]);
  result = await runEngineCheck("mediabunny", { env: fakeEnv(), builders: { mediabunny: fakeBuild }, clip, inspect: { playback: seq.playback, container: async () => ({ videoTrack: true, packets: 40, duration: 2.005 }) } });
  assertEqual([result.ok, seq.calls.length, "reinspected" in result.measures], [false, 1, false], "コマが抜ける（入れ物の中身がだめ）：読み直さない");
  seq = sequence([GOOD_PLAYBACK]);
  result = await runEngineCheck("mediabunny", { env: fakeEnv(), builders: { mediabunny: fakeBuild }, clip, inspect: { playback: seq.playback, container: goodContainer } });
  assertEqual([result.ok, seq.calls.length], [true, 1], "1回目で正しく読めた：読み直さない（時間を増やさない）");

  // 読み直しの途中でアプリから離れた：「使えない」と覚えず、一時的な失敗（次に開いたときに確かめ直す）
  const hiddenDoc = Object.assign(new EventTarget(), { visibilityState: "visible", createElement: (tag) => document.createElement(tag) });
  const goHidden = async () => {
    hiddenDoc.visibilityState = "hidden";
    hiddenDoc.dispatchEvent(new Event("visibilitychange"));
    return STALE_PLAYBACK;
  };
  result = await runEngineCheck("mediabunny", { env: { ...fakeEnv(), document: hiddenDoc }, builders: { mediabunny: fakeBuild }, clip, inspect: { playback: goHidden, container: goodContainer } });
  assertEqual([result.ok, result.reason], [false, "hidden"], "確かめている途中でアプリから離れて読めなかった：「使えない」ではなく一時的な失敗（hidden）");
}

// 途中で失敗した書き出し（encode が例外）でも、コマを閉じる（今までの方式 buildMovie）
async function runCloseTests() {
  console.log("--- v450 movie：途中で失敗しても、コマと符号化の部品を閉じる ---");
  const { buildMovie } = await import("../js/photoStudioMovieExport.js");
  let framesMade = 0;
  let framesClosed = 0;
  let encoderClosed = 0;
  class FakeFrame {
    constructor() {
      framesMade += 1;
    }
    close() {
      framesClosed += 1;
    }
  }
  class FakeEncoder {
    constructor() {
      this.state = "unconfigured";
      this.encodeQueueSize = 0;
      this.count = 0;
    }
    configure() {
      this.state = "configured";
    }
    encode() {
      this.count += 1;
      if (this.count > 5) throw new DOMException("simulated", "QuotaExceededError");
    }
    async flush() {}
    close() {
      this.state = "closed";
      encoderClosed += 1;
    }
  }
  FakeEncoder.isConfigSupported = async () => ({ supported: true });
  const env = { VideoEncoder: FakeEncoder, VideoFrame: FakeFrame, location: { search: "" } };
  const photo = { kind: "photo", label: "絵", seconds: 1, render: async () => Object.assign(document.createElement("canvas"), { width: 36, height: 64 }) };
  let code = "";
  try {
    await buildMovie([photo], { width: 36, height: 64, withAudio: false, env, doc: document, loadMuxer: async () => ({ Muxer: class { addVideoChunk() {} finalize() {} }, ArrayBufferTarget: class {} }) });
  } catch (error) {
    code = error.code;
  }
  assertEqual([code, framesMade > 5, framesMade === framesClosed, encoderClosed], ["memory", true, true, 1], "メモリー不足で止まった：作ったコマは全部閉じ、符号化の部品も1回閉じる（次の書き出しの部品を残す）");
}

export async function runMovieV450Tests() {
  runPureTests();
  await runInspectTests();
  await runReinspectTests();
  await runCloseTests();
}
