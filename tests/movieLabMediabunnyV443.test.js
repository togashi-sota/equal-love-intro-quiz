// 【研究・2026-12-07 v443 movie】Mediabunny で作る試作（js/photoStudioMovieExportMb.js）のテスト。research/v443-mediabunny だけ。
// 試験用の絵と合成の音だけを使う（実在の写真・動画・楽曲は使わない）。
// 確かめること：
//   ・?engine=mediabunny のときだけ差し替える（初めは今の方式）
//   ・ライブラリは vendor の写し（LICENSE つき）で、外への通信・Firebase・IndexedDB を開く処理が無い
//   ・音の形をそろえる（モノラル・44.1kHz → ステレオ・48kHz）
//   ・使えない端末（WebCodecs が無い）では今の方式と同じ「no-webcodecs」で止まる
//   ・実際に作る（WebCodecs がある環境だけ）：写真だけ・動画どうしをつなぐ（音あり）・途中でやめる → 長さ・コマが抜けない・止まる
import { assertEqual } from "./test-utils.js";
import { buildMovieMb, normalizeAudioBuffer, MEDIABUNNY_URL, MEDIABUNNY_VERSION } from "../js/photoStudioMovieExportMb.js";
import { labEngineFrom, engineLabel, runLabTest, probeMovie, makeToneVideo } from "../js/movieLab.js";
import { STORY_MOVIE_SIZE } from "../js/photoStudioMovieExport.js";

async function runEngineSwitchTests() {
  console.log("--- v443 研究：作り方の切り替え ---");
  assertEqual([labEngineFrom(""), labEngineFrom("?engine=mediabunny"), labEngineFrom("?engine=other"), labEngineFrom("?studiolab=movie")], ["current", "mediabunny", "current", "current"], "?engine=mediabunny のときだけ Mediabunny・初めは今の方式");
  assertEqual([/mp4-muxer/.test(engineLabel("current")), engineLabel("mediabunny").includes(MEDIABUNNY_VERSION)], [true, true], "画面に作り方と版を出す");
}

async function runLibraryTests() {
  console.log("--- v443 研究：ライブラリの写し ---");
  const lib = await (await fetch(new URL(MEDIABUNNY_URL, new URL("../js/", import.meta.url)).href)).text();
  const license = await (await fetch(new URL("../vendor/mediabunny-1.66.5/LICENSE", import.meta.url).href)).text();
  assertEqual(
    [/^\/\*! Mediabunny 1\.66\.5 .*MPL-2\.0/.test(lib), /Mozilla Public License Version 2\.0/.test(license), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|firebase|indexedDB/i.test(lib)],
    [true, true, false],
    "vendor の Mediabunny：版とライセンスの見出し・LICENSE を添える・外への通信／Firebase／IndexedDB の処理が無い",
  );
  assertEqual(lib.length < 420 * 1024, true, `使う所だけにした大きさ（${Math.round(lib.length / 1024)}KB）`);
}

async function runAudioTests() {
  console.log("--- v443 研究：音の形をそろえる ---");
  if (typeof AudioBuffer !== "function" || typeof OfflineAudioContext !== "function") {
    console.log("（AudioBuffer が無い環境なので飛ばす）");
    return;
  }
  const mono = new AudioBuffer({ length: 44100, numberOfChannels: 1, sampleRate: 44100 });
  mono.getChannelData(0).fill(0.5);
  const out = await normalizeAudioBuffer(mono);
  assertEqual([out.sampleRate, out.numberOfChannels, out.length], [48000, 2, 48000], "モノラル・44.1kHz の1秒 → ステレオ・48kHz の1秒");
  const mono48 = new AudioBuffer({ length: 480, numberOfChannels: 1, sampleRate: 48000 });
  mono48.getChannelData(0).fill(0.25);
  const st = await normalizeAudioBuffer(mono48);
  assertEqual([st.numberOfChannels, st.length, st.getChannelData(1)[10]], [2, 480, 0.25], "48kHz のモノラルは、同じ音を左右に写す");
}

async function runUnsupportedTests() {
  console.log("--- v443 研究：使えない端末 ---");
  let code = null;
  try {
    await buildMovieMb([{ kind: "photo", seconds: 1, render: async () => document.createElement("canvas") }], { ...STORY_MOVIE_SIZE, env: {}, loadMediabunny: async () => ({}) });
  } catch (error) {
    code = error?.code;
  }
  assertEqual(code, "no-webcodecs", "WebCodecs が無い端末では、今の方式と同じ「no-webcodecs」（ライブラリを読む前に止める）");
}

async function runBuildTests() {
  console.log("--- v443 研究：実際に作る（WebCodecs がある環境だけ） ---");
  if (typeof VideoEncoder !== "function") {
    console.log("（VideoEncoder が無い環境なので飛ばす）");
    return;
  }
  const photos = await runLabTest("wc-photos", { engine: "mediabunny" });
  const p1 = await probeMovie(photos.blob);
  assertEqual([photos.engine, p1.playable, Math.abs(p1.duration - 10) < 0.1], ["mediabunny", true, true], `写真だけ 10秒（${p1.duration}秒・${Math.round(photos.blob.size / 1024)}KB）`);
  // 動画どうしをつなぐ（合成の動画2本・1.5秒）
  const parts = [];
  for (const frequency of [440, 880]) parts.push(await makeToneVideo({ seconds: 1.5, frequency }));
  const { createVideoScenePainter, MOVIE_STYLES } = await import("../js/memoryMovie.js");
  const movie = await buildMovieMb(
    parts.map((part, i) => ({ kind: "video", label: `v${i}`, blob: part.blob, createPainter: createVideoScenePainter(MOVIE_STYLES.simple, "", false) })),
    { ...STORY_MOVIE_SIZE, withAudio: true },
  );
  const p2 = await probeMovie(movie.blob);
  const audioExpected = parts.every((part) => part.audio);
  assertEqual(
    [p2.playable, Math.abs(p2.duration - 3) < 0.15, movie.audio === audioExpected, movie.frames >= 85],
    [true, true, true, true],
    `動画どうしをつなぐ：3秒・音 ${movie.audio ? "あり" : "なし"}・コマ ${movie.frames}（再生せずに読むので、コマが抜けない＝約90）`,
  );
  // 途中でやめる
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 300);
  let code = null;
  const t0 = performance.now();
  let stopMs = null;
  controller.signal.addEventListener("abort", () => (stopMs = performance.now()));
  try {
    await buildMovieMb(
      Array.from({ length: 20 }, (_, i) => ({ kind: "photo", seconds: 2, render: async () => Object.assign(document.createElement("canvas"), { width: 72, height: 128 }) })),
      { ...STORY_MOVIE_SIZE, withAudio: false, signal: controller.signal },
    );
  } catch (error) {
    code = error?.code;
  }
  const took = stopMs === null ? null : Math.round(performance.now() - stopMs);
  assertEqual([code, took !== null && took < 3000], ["aborted", true], `途中でやめる：止まった（やめてから ${took}ms・全体 ${Math.round(performance.now() - t0)}ms）`);
}

export async function runMovieLabMediabunnyV443Tests() {
  console.log("=== v443 研究：Mediabunny で作る試作 ===");
  await runEngineSwitchTests();
  await runLibraryTests();
  await runAudioTests();
  await runUnsupportedTests();
  await runBuildTests();
}
