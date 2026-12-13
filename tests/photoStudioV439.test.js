// 推しフォトスタジオ v439 のテスト（2026-12-06）：試験中の「動画を作る」（フレーム付きの動画・ストーリーの動画・写真と動画を混ぜる）。
// 切り替え（js/photoStudioLab.js）・並べ方・対応の確かめ・使えない端末の案内・実際に MP4 を作って長さを測る（WebCodecs がある環境だけ）・
// 既存の写真・アルバム・動画・ストーリーのデータを変えないこと・画面の入口（既定では出さない）
import { assertEqual } from "./test-utils.js";
import { PHOTO_STUDIO_LAB_KEY, isMovieLabEnabled, setMovieLabEnabled, applyMovieLabUrlParam, initMovieLabToggle } from "../js/photoStudioLab.js";
import {
  planMovie,
  containRect,
  evenSize,
  framedVideoSize,
  checkMovieSupport,
  movieErrorText,
  buildMovie,
  sourcesFromWorks,
  openMovieExportPanel,
  movieFileName,
  MOVIE_MAX_SECONDS,
  STORY_MOVIE_SIZE,
} from "../js/photoStudioMovieExport.js";
import { loadVideoBlob } from "../js/photoStudioVideo.js";
import { defaultFrameSettings } from "../js/photoFrameModel.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map };
}

async function imageBlob(width, height, color) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

async function waitFor(check, timeout = 20000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 30));
  }
  return false;
}

// 再生できる本当の長さ（秒）
async function realDuration(blob) {
  const video = document.createElement("video");
  video.muted = true;
  const url = URL.createObjectURL(blob);
  video.src = url;
  try {
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error("load"));
      setTimeout(resolve, 8000);
    });
    return { duration: Math.round(video.duration * 100) / 100, width: video.videoWidth, height: video.videoHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function pictureSource(color, seconds, width = 600, height = 800) {
  return {
    kind: "photo",
    seconds,
    label: color,
    render: async () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      return canvas;
    },
  };
}

function runLabFlagTests() {
  console.log("--- v439 試験中の機能の切り替え ---");
  const storage = memoryStorage();
  assertEqual(isMovieLabEnabled(storage), false, "既定では出さない");
  setMovieLabEnabled(true, storage);
  assertEqual([isMovieLabEnabled(storage), storage.map.get(PHOTO_STUDIO_LAB_KEY)], [true, "on"], "出す");
  setMovieLabEnabled(false, storage);
  assertEqual([isMovieLabEnabled(storage), storage.map.has(PHOTO_STUDIO_LAB_KEY)], [false, false], "消す（値ごと消す）");
  const replaced = [];
  const hist = { replaceState: (a, b, url) => replaced.push(url) };
  assertEqual(applyMovieLabUrlParam({ search: "?studiolab=movie&calltext=on", pathname: "/app/", hash: "#x" }, hist, storage), true, "?studiolab=movie を読む");
  assertEqual([isMovieLabEnabled(storage), replaced[0]], [true, "/app/?calltext=on#x"], "出す・URL から studiolab だけ消す（ほかの URL の働きは残す）");
  applyMovieLabUrlParam({ search: "?studiolab=off", pathname: "/app/", hash: "" }, hist, storage);
  assertEqual([isMovieLabEnabled(storage), replaced[1]], [false, "/app/"], "?studiolab=off で消える");
  assertEqual(applyMovieLabUrlParam({ search: "?studiolab=xyz", pathname: "/", hash: "" }, hist, storage), false, "ほかの値は無視");
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
  setMovieLabEnabled(true, broken);
  assertEqual(isMovieLabEnabled(broken), false, "保存できない環境でも例外にしない（出ないだけ）");
  const doc = document.implementation.createHTMLDocument("t");
  const input = doc.createElement("input");
  input.type = "checkbox";
  input.id = "photo-studio-lab-toggle";
  doc.body.append(input);
  storage.setItem(PHOTO_STUDIO_LAB_KEY, "on");
  initMovieLabToggle(doc, storage);
  assertEqual(input.checked, true, "データ管理の切り替え：今の状態を出す");
  input.checked = false;
  input.dispatchEvent(new Event("change"));
  assertEqual(isMovieLabEnabled(storage), false, "データ管理の切り替え：外すと消える");
  assertEqual(initMovieLabToggle(document.implementation.createHTMLDocument("n"), storage), null, "切り替えの無い画面では何もしない");
}

function runPlanTests() {
  console.log("--- v439 動画の並べ方・大きさ ---");
  const plan = planMovie([{ kind: "photo", seconds: 4 }, { kind: "video", duration: 5.5 }, { kind: "photo", seconds: 3 }]);
  assertEqual([plan.segments.map((s) => [s.kind, s.start, s.duration]), plan.total, plan.cut], [[["photo", 0, 4], ["video", 4, 5.5], ["photo", 9.5, 3]], 12.5, 0], "写真は決めた秒数・動画は動画の長さで、順に並べる（混ぜられる）");
  const long = planMovie([{ kind: "video", duration: 100 }, { kind: "video", duration: 50 }, { kind: "photo", seconds: 4 }]);
  assertEqual([long.total, long.segments[1].duration, long.segments[1].clipped, long.cut], [MOVIE_MAX_SECONDS, 20, true, 1], `最大${MOVIE_MAX_SECONDS}秒：はみ出す動画は短く・入らない作品は数える`);
  assertEqual(planMovie([{ kind: "video", duration: 0 }, { kind: "photo", seconds: 99 }]).segments.map((s) => s.duration), [10], "長さの分からない動画は入れない・写真は10秒まで");
  assertEqual(containRect(1000, 500, 720, 1280), { x: 0, y: 460, w: 720, h: 360 }, "縦長の中に横長を真ん中に（比を変えない）");
  assertEqual(evenSize(1000, 1251), { width: 1024, height: 1280 }, "長い辺 1280・縦横とも偶数");
  const size = framedVideoSize({ ...defaultFrameSettings("live"), ratio: "4:5" }, 1920, 1080);
  assertEqual([size.width % 2, size.height % 2, Math.max(size.width, size.height)], [0, 0, 1280], "フレーム付きの動画の大きさは偶数・長い辺 1280");
  assertEqual(/^equal-love-story-[0-9a-z]+\.mp4$/.test(movieFileName("story", 12345)), true, "ファイル名（日本語・個人の情報を入れない）");
}

async function runSupportTests() {
  console.log("--- v439 使える端末かの確かめ ---");
  assertEqual((await checkMovieSupport({}, {})).reason, "no-webcodecs", "WebCodecs が無い（古い iPhone の Safari など）");
  const noH264 = { VideoEncoder: Object.assign(function () {}, { isConfigSupported: async () => ({ supported: false }) }), VideoFrame: function () {} };
  assertEqual((await checkMovieSupport({}, noH264)).reason, "no-h264", "H.264 を作れない");
  const videoOnly = { VideoEncoder: Object.assign(function () {}, { isConfigSupported: async (c) => ({ supported: c.codec === "avc1.42E01F" }) }), VideoFrame: function () {} };
  const support = await checkMovieSupport({}, videoOnly);
  assertEqual([support.ok, support.codec, support.audioCodec], [true, "avc1.42E01F", null], "映像だけ作れる（音の符号化が無い端末は映像だけ）");
  assertEqual(movieErrorText({ code: "no-webcodecs" }).includes("この端末"), true, "使えない端末の文");
  assertEqual(movieErrorText({ code: "aborted" }).includes("そのまま"), true, "やめたときも元の写真・動画はそのまま");
  // 画面：使えない端末では［動画を作る］を出さず、分かりやすい文だけ
  const slot = document.createElement("div");
  document.body.append(slot);
  const result = await openMovieExportPanel(slot, { kind: "story", title: "テスト", size: STORY_MOVIE_SIZE, env: {}, getSources: async () => [] });
  assertEqual([result.supported, Boolean(slot.querySelector("#ps-movie-unsupported")), Boolean(slot.querySelector("#ps-movie-make")), slot.textContent.includes("写真と動画の再生・スライドショーは使えます")], [false, true, false, true], "使えない端末：「この端末では動画の書き出しは使えません」・作るボタンは出さない（【v447】文は本人の指示の文に変更）");
  slot.remove();
  let code = "";
  try {
    await buildMovie([pictureSource("#f00", 1)], { width: 720, height: 1280, env: {} });
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "no-webcodecs", "使えない端末で作ろうとしても、例外の種類が分かる");
}

async function runBuildTests() {
  console.log("--- v439 MP4 を作る（WebCodecs がある環境だけ） ---");
  const support = await checkMovieSupport(STORY_MOVIE_SIZE);
  if (!support.ok) {
    console.log(`（この環境には WebCodecs の H.264 が無いため、作るテストは飛ばす：${support.reason}）`);
    return null;
  }
  // 写真だけのストーリー（1秒＋1.5秒）
  const photoMovie = await buildMovie([pictureSource("#ff7fb0", 1), pictureSource("#7dd3f0", 1.5)], { width: 360, height: 640 });
  const photoInfo = await realDuration(photoMovie.blob);
  assertEqual([photoMovie.blob.type, photoMovie.duration, Math.abs(photoInfo.duration - 2.5) < 0.1, photoInfo.width, photoInfo.height, photoMovie.audio], ["video/mp4", 2.5, true, 360, 640, false], `写真のストーリー：長さが正確（${photoInfo.duration}秒）・縦長 360×640`);
  // 写真と動画を混ぜる（動画は上で作った MP4 を使う。フレーム付き）
  const settings = { ...defaultFrameSettings("live", { date: "2026-12-06" }), ratio: "4:5" };
  const mixed = await buildMovie([pictureSource("#ffd93d", 1), { kind: "video", label: "動画", blob: photoMovie.blob, settings }], { width: 360, height: 640, loadVideo: (blob) => loadVideoBlob(blob) });
  const mixedInfo = await realDuration(mixed.blob);
  assertEqual([Math.abs(mixed.duration - 3.5) < 0.05, Math.abs(mixedInfo.duration - mixed.duration) < 0.12, mixed.skipped, mixed.frames > 30], [true, true, [], true], `写真と動画を混ぜる：長さ ${mixedInfo.duration}秒（写真1秒＋動画2.5秒）`);
  // 読めない動画は飛ばして、名前を知らせる（ほかは作る）
  const skipped = await buildMovie([pictureSource("#ccc", 1), { kind: "video", label: "壊れた動画", blob: new Blob([new Uint8Array(50)], { type: "video/mp4" }), settings }], { width: 360, height: 640, loadVideo: (blob) => loadVideoBlob(blob, { timeout: 4000 }) });
  assertEqual([skipped.skipped, skipped.duration], [["壊れた動画"], 1], "読めない動画は飛ばす・名前を知らせる");
  // やめる
  const controller = new AbortController();
  controller.abort();
  let code = "";
  try {
    await buildMovie([pictureSource("#000", 2)], { width: 360, height: 640, signal: controller.signal });
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "aborted", "やめる");
  return photoMovie.blob;
}

// 既存の写真・アルバム・動画・ストーリーのデータを、動画を作っても変えない
async function runDataSafetyTests(sampleVideo) {
  console.log("--- v439 既存のデータを変えない ---");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const photo = await imageBlob(400, 300, "#3366cc");
  const image = { blob: photo, thumb: photo, width: 400, height: 300, thumbWidth: 400, thumbHeight: 300 };
  const frame = await store.addWork({ settings: defaultFrameSettings("pink"), title: "写真" }, [image], { thumb: photo, thumbWidth: 400, thumbHeight: 300 });
  let video = null;
  if (sampleVideo) video = await store.addVideoWork({ settings: defaultFrameSettings("live"), title: "動画" }, { blob: sampleVideo, width: 360, height: 640, duration: 2.5 }, { thumb: photo, thumbWidth: 400, thumbHeight: 300 });
  const works = await store.listWorks();
  const story = await store.saveStory({ title: "ライブの日", items: works.map((work) => ({ workId: work.workId, seconds: 2 })) });
  const snapshot = async () => ({
    works: (await store.listWorks()).map((work) => [work.workId, work.kind, work.title, work.updatedAt]).sort(),
    photos: (await store.listPhotos()).map((item) => [item.photoId, item.size]).sort(),
    videos: (await store.listVideos()).map((item) => [item.videoId, item.size]).sort(),
    stories: (await store.listStories()).map((item) => [item.storyId, item.items.length, item.updatedAt]),
  });
  const before = await snapshot();
  const sources = sourcesFromWorks(works.map((work) => ({ work, seconds: 1 })), store);
  for (const source of sources) if (source.kind === "video") source.blob = (await store.getVideo(source.videoId)).blob;
  const support = await checkMovieSupport({ width: 360, height: 640 });
  if (support.ok) await buildMovie(sources, { width: 360, height: 640, loadVideo: (blob) => loadVideoBlob(blob) });
  else await sources.find((s) => s.kind === "photo")?.render();
  const after = await snapshot();
  assertEqual(after, before, `動画を作っても、作品・写真・動画・ストーリーは変わらない（作品 ${before.works.length}件・動画 ${before.videos.length}件・ストーリー 1件）`);
  assertEqual([Boolean(frame), Boolean(story.storyId), video ? video.video.size === sampleVideo.size : true], [true, true, true], "前提：写真の作品・ストーリー・動画を用意できた");
}

// 画面：既定では出さない／切り替えで出す（動画の作品・ストーリーの一覧）
async function runScreenTests(sampleVideo) {
  console.log("--- v439 画面の入口（既定では出さない） ---");
  const savedFlag = localStorage.getItem(PHOTO_STUDIO_LAB_KEY);
  const elements = { screen: document.createElement("section"), title: document.createElement("h2"), content: document.createElement("div") };
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  initPhotoStudioScreen({ elements, store, navigate: () => {}, onScreenChange: () => {} });
  const q = (selector) => elements.content.querySelector(selector);
  try {
    // ストーリーの一覧
    localStorage.removeItem(PHOTO_STUDIO_LAB_KEY);
    const photo = await imageBlob(400, 300, "#aa3366");
    const work = (await store.addWork({ settings: defaultFrameSettings("pink"), title: "写真" }, [{ blob: photo, thumb: photo, width: 400, height: 300, thumbWidth: 400, thumbHeight: 300 }], { thumb: photo, thumbWidth: 400, thumbHeight: 300 })).work;
    await store.saveStory({ title: "ライブの日", items: [{ workId: work.workId, seconds: 2 }] });
    openPhotoStudioScreen("stories", {}, { from: "start" });
    await waitFor(() => q(".ps-story-card") || q(".ps-empty"));
    assertEqual(Boolean(q("[data-movie]")), false, "既定：ストーリーに［動画にする］を出さない");
    goBackInPhotoStudio({ force: true });
    localStorage.setItem(PHOTO_STUDIO_LAB_KEY, "on");
    openPhotoStudioScreen("stories", {}, { from: "start" });
    await waitFor(() => q(".ps-story-card") || q(".ps-empty"));
    assertEqual(Boolean(q("[data-movie]")), Boolean(work), "切り替えで出す：ストーリーに［動画にする］");
    goBackInPhotoStudio({ force: true });
    if (!sampleVideo) return;
    // 動画の作品
    localStorage.removeItem(PHOTO_STUDIO_LAB_KEY);
    const file = new File([sampleVideo], "sample.mp4", { type: "video/mp4" });
    openPhotoStudioScreen("video", { file }, { from: "start" });
    await waitFor(() => q("#ps-video-save"));
    assertEqual([Boolean(q("#ps-video-make-movie")), Boolean(q("#ps-video-export-note"))], [false, true], "既定：動画の画面は今までどおり（書き出しは未対応の説明）");
    goBackInPhotoStudio({ force: true });
    localStorage.setItem(PHOTO_STUDIO_LAB_KEY, "on");
    openPhotoStudioScreen("video", { file }, { from: "start" });
    await waitFor(() => q("#ps-video-save"));
    assertEqual([Boolean(q("#ps-video-make-movie")), Boolean(q("#ps-video-export-note"))], [true, false], "切り替えで出す：［フレーム付きの動画を作る（試験中）］");
    q("#ps-video-make-movie").click();
    await waitFor(() => q("#ps-video-movie-make") || q("#ps-video-movie-unsupported"));
    if (q("#ps-video-movie-make")) {
      // 連打しても1本だけ作る
      q("#ps-video-movie-make").click();
      q("#ps-video-movie-make").click();
      await waitFor(() => q("#ps-video-movie-done") || q("#ps-video-movie-error"), 120000);
      if (!q("#ps-video-movie-done")) console.log(`（動画を作る欄の状態：${q(".ps-movie-panel .ps-status")?.textContent ?? "なし"}）`);
      assertEqual([Boolean(q("#ps-video-movie-done")), Boolean(q("#ps-video-movie-preview")), Boolean(q("#ps-video-movie-save")), (await store.listVideos()).length], [true, true, true, 0], "フレーム付きの動画ができる・見られる・［保存する］（アルバムには勝手に入れない）");
    }
  } finally {
    while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
    elements.screen.remove();
    if (savedFlag === null) localStorage.removeItem(PHOTO_STUDIO_LAB_KEY);
    else localStorage.setItem(PHOTO_STUDIO_LAB_KEY, savedFlag);
  }
}

export async function runPhotoStudioV439Tests() {
  runLabFlagTests();
  runPlanTests();
  await runSupportTests();
  const sampleVideo = await runBuildTests();
  await runDataSafetyTests(sampleVideo);
  await runScreenTests(sampleVideo);
}
