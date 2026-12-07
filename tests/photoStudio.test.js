// 【2026-12-03新設】推しフォトスタジオ・写真フレーム（共通の部品）のテスト。
// 画像は、テストの中で canvas に描いた色の四角・グラデーションだけを使う（実在の写真・公式の画像は使わない）。
// 本物の IndexedDB は、テスト用の別の名前のデータベースで確かめ、最後に消す（アプリの作品には触れない）。
// 共有・ダウンロードは、にせものの navigator・document で確かめる（本当には送らない・保存しない）。
import {
  FRAMES,
  FRAME_IDS,
  RATIOS,
  defaultFrameSettings,
  sanitizeFrameSettings,
  switchFrame,
  computeFrameLayout,
  placePhoto,
  coverZoom,
  exportSize,
  createEditHistory,
  textLines,
  frameMargins,
  resolvedBackground,
  EXPORT_MAX_EDGE,
  EXPORT_MAX_PIXELS,
} from "../js/photoFrameModel.js";
import { renderFramePreview, exportFramedImage, renderFrameThumb, pngHasMetadata, pairLayout, drawFramedPhoto } from "../js/photoFrameRender.js";
import { createFrameEditor } from "../js/photoFrameEditor.js";
import { createExportPanel, deliverImage, isAppleTouchDevice, exportFileName } from "../js/photoExport.js";
import {
  createPhotoStudioStore,
  createMemoryStudioBackend,
  openIndexedDbStudioBackend,
  hashBlob,
  sanitizeWorkMeta,
  DEFAULT_ALBUMS,
  STUDIO_DB_NAME,
} from "../js/photoStudioStore.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest } from "../js/photoStudioScreen.js";
import { initPhotoStudioEntry, openPhotoStudio } from "../js/photoStudioEntry.js";
import { hasJpegMetadata, decodeImage } from "../js/seichiPhotoImage.js";
import { PHOTO_DB_NAME } from "../js/seichiPhotoStore.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

// 1色の写真（真ん中の色を確かめやすい）
function solidImage(width, height, color = "#3366cc") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return { source: canvas, width, height };
}

async function imageBlob(width, height, color = "#3366cc", type = "image/jpeg") {
  const { source } = solidImage(width, height, color);
  return new Promise((resolve) => source.toBlob(resolve, type, 0.9));
}

function pixelAt(canvas, x, y) {
  const data = canvas.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return [data[0], data[1], data[2]];
}

const near = (a, b, tolerance = 24) => a.every((value, index) => Math.abs(value - b[index]) <= tolerance);
const BLUE = [0x33, 0x66, 0xcc];

async function blobToCanvas(blob) {
  const decoded = await decodeImage(blob);
  const canvas = document.createElement("canvas");
  canvas.width = decoded.width;
  canvas.height = decoded.height;
  canvas.getContext("2d").drawImage(decoded.source, 0, 0);
  decoded.release();
  return canvas;
}

// ---- 決まりと計算 ----
function runModelTests() {
  // 【v437】用途のデザイン5種（ライブ参戦記念・推しメンカード・聖地巡礼の記念・グッズの記録・推し活まとめ）＋今までの6種類
  assertEqual(FRAMES.length, 11, "フォト：デザインは11種類（用途5＋フレーム6）");
  assertEqual(FRAME_IDS, ["live", "oshicard", "seichi", "goods", "matome", "simple", "pink", "stage", "oshi", "film", "card"], "フォト：デザインの並び（用途のデザイン → 今までの6種類）");
  assertEqual(RATIOS.map((ratio) => ratio.id), ["original", "9:16", "4:5", "1:1", "16:9"], "フォト：比率は用途で選ぶ（元の比率・ストーリー・投稿・正方形・横長。id は今までと同じ）");
  assertEqual(RATIOS.map((ratio) => ratio.label), ["元の比率", "ストーリー", "投稿", "正方形", "横長"], "フォト：比率の名前は用途");
  const broken = sanitizeFrameSettings({ frameId: "nope", ratio: "3:2", color: "red", border: 99, crop: { zoom: 50, cx: -3 }, text: { title: "a".repeat(100), date: "2026/1/1" } });
  assertEqual([broken.frameId, broken.ratio, broken.color, broken.border, broken.crop.zoom, broken.crop.cx, broken.text.title.length, broken.text.date], ["simple", "original", "#f2c6d9", 4, 4, 0, 40, ""], "フォト：おかしな設定は正しい形に直す（タイトルは40文字まで）");

  // 元の写真の比率：写真の窓は写真と同じ比率（勝手に切らない）
  FRAME_IDS.forEach((frameId) => {
    [[1080, 1440], [1600, 900], [1000, 1000]].forEach(([w, h]) => {
      const layout = computeFrameLayout(defaultFrameSettings(frameId), { width: w, height: h });
      assertEqual(Math.abs(layout.slot.w / layout.slot.h - w / h) < 0.01, true, `フォト：${frameId}・元の写真 ${w}×${h}：写真の窓が写真と同じ比率`);
      const place = placePhoto(layout.slot, { width: w, height: h }, { zoom: 1, cx: 0.5, cy: 0.5 });
      assertEqual(place.x >= layout.slot.x - 0.5 && place.y >= layout.slot.y - 0.5 && place.w <= layout.slot.w + 0.5 && place.h <= layout.slot.h + 0.5, true, `フォト：${frameId}・${w}×${h}：最初は写真の全体が入る（切れない）`);
    });
  });
  // 決まった比率：できあがりの全体がその比率。縦横の入れかえ
  [["1:1", 1], ["4:5", 0.8], ["9:16", 9 / 16], ["16:9", 16 / 9]].forEach(([ratio, value]) => {
    const layout = computeFrameLayout({ ...defaultFrameSettings("card"), ratio }, { width: 1080, height: 1440 });
    assertEqual(Math.abs(layout.aspect - value) < 0.005, true, `フォト：比率 ${ratio} のできあがり`);
  });
  const flipped = computeFrameLayout({ ...defaultFrameSettings("simple"), ratio: "4:5", landscape: true }, { width: 1080, height: 1440 });
  assertEqual(Math.abs(flipped.aspect - 1.25) < 0.005, true, "フォト：横長にすると 5:4");
  // 1:1 の窓に縦長の写真：全体が入る（左右にすき間）→ すき間なく埋める拡大率で窓いっぱい
  const square = computeFrameLayout({ ...defaultFrameSettings("simple"), ratio: "1:1", space: 0 }, { width: 600, height: 1200 });
  const contain = placePhoto(square.slot, { width: 600, height: 1200 }, { zoom: 1 });
  assertEqual([Math.round(contain.h) === Math.round(square.slot.h), contain.w < square.slot.w], [true, true], "フォト：1:1 に縦長の写真は、上下ぴったり・左右にすき間（切らない）");
  const zoom = coverZoom(square.slot, { width: 600, height: 1200 });
  const cover = placePhoto(square.slot, { width: 600, height: 1200 }, { zoom, cx: 0.5, cy: 0.1 });
  assertEqual([Math.round(cover.w) >= Math.round(square.slot.w), cover.y <= square.slot.y + 0.01, cover.y + cover.h >= square.slot.y + square.slot.h - 0.01], [true, true, true], "フォト：すき間なく埋める・上へ動かしても窓の外へはみ出さない");
  // 余白「なし」（シンプル）：写真の窓＝全体
  const noSpace = computeFrameLayout({ ...defaultFrameSettings("simple"), space: 0 }, { width: 800, height: 600 });
  assertEqual([Math.round(noSpace.slot.x), Math.round(noSpace.slot.w), Math.round(noSpace.width)], [0, 1000, 1000], "フォト：シンプル・余白なしは写真だけ");
  // 飾りのあるフレームは余白を「なし」にできない
  assertEqual(frameMargins({ ...defaultFrameSettings("pink"), space: 0 }).margins.l > 0, true, "フォト：飾りのあるフレームは余白が残る");
  // 文字：下に置くと下の余白が広がる。写真の上に置くと広がらない
  const withText = { ...defaultFrameSettings("pink"), text: { show: true, title: "ライブ", sub: "", date: "2026-12-03", pos: "bottom" } };
  const below = computeFrameLayout(withText, { width: 1000, height: 1000 });
  const over = computeFrameLayout({ ...withText, text: { ...withText.text, pos: "over" } }, { width: 1000, height: 1000 });
  assertEqual([below.textBox.y >= below.slot.y + below.slot.h, below.margins.b > over.margins.b, over.textBox.over === true], [true, true, true], "フォト：文字の欄は写真に重ならない（写真の上を選んだときだけ重ねる）");
  assertEqual(textLines(withText).map((line) => line.text), ["ライブ", "2026年12月3日"], "フォト：文字の行（タイトル・日付）");
  // 書き出しの大きさの上限
  const big = computeFrameLayout(defaultFrameSettings("stage"), { width: 8000, height: 6000 });
  const size = exportSize(big, { width: 8000, height: 6000 });
  assertEqual([Math.max(size.width, size.height) <= EXPORT_MAX_EDGE, size.width * size.height <= EXPORT_MAX_PIXELS], [true, true], "フォト：大きな写真でも書き出しは長い辺 2048px・420万画素まで");
  const small = exportSize(computeFrameLayout(defaultFrameSettings("simple"), { width: 300, height: 200 }), { width: 300, height: 200 });
  assertEqual(Math.max(small.width, small.height), 1080, "フォト：小さな写真は 1080px にして文字をぼやけさせない");
  const tallSize = exportSize(computeFrameLayout({ ...defaultFrameSettings("simple"), ratio: "9:16" }, { width: 4000, height: 4000 }), { width: 4000, height: 4000 });
  assertEqual(tallSize.width * tallSize.height <= EXPORT_MAX_PIXELS && tallSize.height <= EXPORT_MAX_EDGE, true, "フォト：9:16 でも上限を守る");

  // フレームを変える：文字・比率・写真の位置は引き継ぐ
  const before = { ...defaultFrameSettings("simple"), ratio: "4:5", text: { show: true, title: "推し", sub: "", date: "", pos: "bottom" }, crop: { zoom: 2, cx: 0.3, cy: 0.6 } };
  const after = switchFrame(before, "stage");
  assertEqual([after.frameId, after.ratio, after.text.title, after.crop.zoom, after.color], ["stage", "4:5", "推し", 2, "#c56bff"], "フォト：フレームを変えても文字・比率・位置はそのまま");
  assertEqual(resolvedBackground({ ...defaultFrameSettings("oshi"), color: "#ff0000" }) !== "#ffffff", true, "フォト：推しカラーの背景（自動）は選んだ色の淡い色");

  // 取り消し・やり直し
  const history = createEditHistory(defaultFrameSettings("simple"));
  history.push(switchFrame(history.current, "pink"));
  history.push({ ...history.current, text: { ...history.current.text, title: "あ" } }, { merge: "title" });
  history.push({ ...history.current, text: { ...history.current.text, title: "あい" } }, { merge: "title" });
  assertEqual([history.current.frameId, history.current.text.title], ["pink", "あい"], "フォト：変更を積む");
  history.undo();
  assertEqual([history.current.frameId, history.current.text.title], ["pink", ""], "フォト：続けて打った文字は1回で戻る");
  history.undo();
  assertEqual(history.current.frameId, "simple", "フォト：もう1つ戻す");
  assertEqual(history.canUndo(), false, "フォト：最初より前へは戻せない");
  history.redo();
  history.redo();
  assertEqual([history.current.frameId, history.current.text.title, history.canRedo()], ["pink", "あい", false], "フォト：やり直し");
  assertEqual(history.push(history.current), false, "フォト：同じ設定は積まない");
}

// ---- 描く ----
async function runRenderTests() {
  const portrait = solidImage(600, 800);
  const landscape = solidImage(800, 450);
  for (const frame of FRAMES) {
    for (const [name, image] of [["縦", portrait], ["横", landscape]]) {
      const canvas = document.createElement("canvas");
      const settings = { ...defaultFrameSettings(frame.id, { date: "2026-12-03" }), text: { show: true, title: "ライブの日", sub: "会場", date: "2026-12-03", pos: "bottom" } };
      const layout = renderFramePreview(canvas, settings, image, { maxLong: 600 });
      const k = canvas.width / layout.width;
      const center = pixelAt(canvas, (layout.slot.x + layout.slot.w / 2) * k, (layout.slot.y + layout.slot.h / 2) * k);
      assertEqual(near(center, BLUE, frame.id === "film" ? 30 : 12), true, `フォト描画：${frame.label}（${name}）：写真の真ん中に飾りがかからない`);
      const marginPixel = pixelAt(canvas, 2, canvas.height / 2);
      assertEqual(near(marginPixel, BLUE, 12), false, `フォト描画：${frame.label}（${name}）：まわりにフレームがある`);
      assertEqual(Math.abs(canvas.width / canvas.height - layout.aspect) < 0.01, true, `フォト描画：${frame.label}（${name}）：縦横比のとおりの大きさ`);
      // 文字の欄に何か描かれている（日本語の文字）
      if (layout.textBox && !layout.textBox.over) {
        const box = layout.textBox;
        const data = canvas.getContext("2d").getImageData(Math.round(box.x * k), Math.round(box.y * k), Math.max(1, Math.round(box.w * k)), Math.max(1, Math.round(box.h * k))).data;
        const colors = new Set();
        for (let i = 0; i < data.length; i += 16) colors.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
        assertEqual(colors.size > 2, true, `フォト描画：${frame.label}（${name}）：文字の欄に文字が描かれている`);
      }
    }
  }
  // シンプル・余白なし：端まで写真
  const plain = document.createElement("canvas");
  renderFramePreview(plain, { ...defaultFrameSettings("simple"), space: 0 }, portrait, { maxLong: 300 });
  assertEqual(near(pixelAt(plain, 1, 1), BLUE, 12), true, "フォト描画：シンプル・余白なしは端まで写真");
  // 同じ設定なら、何回描いても同じ（飾りの位置が変わらない）
  const a = document.createElement("canvas");
  const b = document.createElement("canvas");
  renderFramePreview(a, defaultFrameSettings("stage"), portrait, { maxLong: 200 });
  renderFramePreview(b, defaultFrameSettings("stage"), portrait, { maxLong: 200 });
  assertEqual(a.toDataURL() === b.toDataURL(), true, "フォト描画：飾りの位置は毎回同じ");

  // 書き出し：JPEG（撮影データなし）・PNG（文の区切りなし）・上限
  const jpeg = await exportFramedImage(portrait, defaultFrameSettings("pink"), { format: "jpeg" });
  const jpegBytes = new Uint8Array(await jpeg.blob.arrayBuffer());
  assertEqual([jpeg.type, jpeg.blob.type, jpegBytes[0], jpegBytes[1], hasJpegMetadata(jpegBytes)], ["image/jpeg", "image/jpeg", 0xff, 0xd8, false], "フォト書き出し：JPEG・撮影データの区切りなし");
  const png = await exportFramedImage(landscape, defaultFrameSettings("card"), { format: "png" });
  assertEqual([png.blob.type, await pngHasMetadata(png.blob)], ["image/png", false], "フォト書き出し：PNG・文や撮影データの区切りなし");
  const huge = solidImage(4000, 3000);
  const hugeOut = await exportFramedImage(huge, { ...defaultFrameSettings("film"), ratio: "16:9" }, { format: "jpeg" });
  assertEqual([Math.max(hugeOut.width, hugeOut.height) <= 2048, hugeOut.width * hugeOut.height <= EXPORT_MAX_PIXELS], [true, true], "フォト書き出し：大きな画像も上限の中");
  const hugeCanvas = await blobToCanvas(hugeOut.blob);
  assertEqual([hugeCanvas.width, hugeCanvas.height], [hugeOut.width, hugeOut.height], "フォト書き出し：できた画像を読み直せる");
  huge.source.width = 0;
  // 元の写真（source）は変わらない
  assertEqual(near(pixelAt(portrait.source, 300, 400), BLUE, 2), true, "フォト：書き出しても元の写真の画素は変わらない");
  const thumb = await renderFrameThumb(portrait, defaultFrameSettings("oshi"));
  assertEqual([thumb.thumb.type, Math.max(thumb.thumbWidth, thumb.thumbHeight)], ["image/jpeg", 480], "フォト：アルバムの縮小画像（長い辺 480px）");

  // 左右に並べたプレビュー：2枚の窓が重ならない
  const pair = pairLayout(defaultFrameSettings("pink"), { width: 1200, height: 900 }, { width: 600, height: 800 });
  assertEqual(pair.rects[0].x + pair.rects[0].w < pair.rects[1].x, true, "フォト：並べたプレビューの2枚は重ならない");
  // drawFramedPhoto は写真が無くても描ける（動画を飾るときの背景・前景のため）
  const empty = document.createElement("canvas");
  empty.width = 100;
  empty.height = 100;
  drawFramedPhoto(empty.getContext("2d"), computeFrameLayout(defaultFrameSettings("stage"), { width: 1, height: 1 }), [{ width: 1, height: 1 }], 100);
  assertEqual(empty.width, 100, "フォト：写真なしでもフレームを描ける");
}

// ---- 編集の画面（共通の部品） ----
async function runEditorTests() {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(host);
  const editor = createFrameEditor(solidImage(600, 800), { date: "2026-12-03", idPrefix: "t-pfe" });
  host.append(editor.element);
  editor.renderNowForTest();
  const frames = [...editor.element.querySelectorAll(".pfe-frame")];
  assertEqual(frames.length, 10, "フォト編集：デザインの見本が並ぶ（1枚の写真では「推し活まとめ」以外の10種類）");
  assertEqual(editor.element.querySelector("#t-pfe-more").hidden, true, "フォト編集：最初は細かい設定を隠す（写真・フレーム・保存だけ）");
  assertEqual([editor.isDirty(), editor.canUndo()], [false, false], "フォト編集：最初は変更なし");
  frames.find((button) => button.dataset.frame === "stage").click();
  await wait(30);
  assertEqual([editor.getSettings().frameId, editor.isDirty()], ["stage", true], "フォト編集：フレームを押すとすぐ変わる");
  assertEqual(editor.element.querySelector("#t-pfe-canvas").dataset.frame, "stage", "フォト編集：プレビューも変わる");
  editor.element.querySelector("#t-pfe-more-toggle").click();
  assertEqual(editor.element.querySelector("#t-pfe-more").hidden, false, "フォト編集：［もっと調整］で開く");
  editor.element.querySelector('#t-pfe-ratio [data-value="1:1"]').click();
  assertEqual(editor.getSettings().ratio, "1:1", "フォト編集：比率を変える");
  // 【v437】文字は［もっと調整］ではなく、デザインの下の［文字を入れる］の欄（押したときだけ開く）
  assertEqual([editor.element.querySelector("#t-pfe-text").hidden, editor.element.querySelector("#t-pfe-more #t-pfe-text-title")], [true, null], "フォト編集：文字の欄は最初は閉じている");
  editor.element.querySelector("#t-pfe-text-toggle").click();
  editor.element.querySelector("#t-pfe-text-show").click();
  const title = editor.element.querySelector("#t-pfe-text-title");
  title.value = "推しの日";
  title.dispatchEvent(new Event("input"));
  assertEqual([editor.getSettings().text.show, editor.getSettings().text.title], [true, "推しの日"], "フォト編集：文字を入れる");
  editor.element.querySelector("#t-pfe-fill").click();
  assertEqual(editor.getSettings().crop.zoom > 1, true, "フォト編集：すき間なく埋める");
  assertEqual(editor.element.querySelector("#t-pfe-stage").classList.contains("is-panning"), true, "フォト編集：埋めると指で動かせるようになる");
  editor.undo();
  assertEqual(editor.getSettings().crop.zoom, 1, "フォト編集：取り消し");
  editor.redo();
  assertEqual(editor.getSettings().crop.zoom > 1, true, "フォト編集：やり直し");
  editor.markSaved();
  assertEqual(editor.isDirty(), false, "フォト編集：保存したら変更なし");
  // 写真を変える：設定は残り、位置だけ真ん中に
  editor.setPhoto(solidImage(800, 400, "#cc3366"));
  assertEqual([editor.getSettings().frameId, editor.getSettings().text.title, editor.getSettings().crop.zoom], ["stage", "推しの日", 1], "フォト編集：写真を変えても飾りはそのまま");
  editor.destroy();
  host.remove();

  // 参考の場面と並べて見る：画面では並ぶが、書き出しには入らない
  const host2 = document.createElement("div");
  host2.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(host2);
  const green = solidImage(800, 600, "#00c853");
  const pairEditor = createFrameEditor(solidImage(600, 800), { companion: green, idPrefix: "t-pair" });
  host2.append(pairEditor.element);
  pairEditor.renderNowForTest();
  const previewCanvas = pairEditor.element.querySelector("#t-pair-canvas");
  assertEqual(previewCanvas.dataset.pair, "1", "フォト比較：画面では参考の場面と並べて見せる");
  assertEqual(Boolean(pairEditor.element.querySelector("#t-pair-pair-note")?.textContent.includes("スクリーンショット")), true, "フォト比較：並べた画面はスクリーンショットで、と案内する");
  let greenInPreview = false;
  const pd = previewCanvas.getContext("2d").getImageData(0, 0, previewCanvas.width, previewCanvas.height).data;
  for (let i = 0; i < pd.length; i += 40) if (pd[i] < 40 && pd[i + 1] > 170 && pd[i + 2] < 120) greenInPreview = true;
  assertEqual(greenInPreview, true, "フォト比較：プレビューには参考の場面が見える");
  const exported = await pairEditor.exportImage("png");
  const out = await blobToCanvas(exported.blob);
  const od = out.getContext("2d").getImageData(0, 0, out.width, out.height).data;
  let greenInExport = 0;
  for (let i = 0; i < od.length; i += 16) if (od[i] < 40 && od[i + 1] > 170 && od[i + 2] < 120) greenInExport += 1;
  assertEqual(greenInExport, 0, "フォト比較：書き出した画像に参考の場面は入らない（自分の写真だけ）");
  assertEqual(Math.abs(out.width / out.height - computeFrameLayout(pairEditor.getSettings(), { width: 600, height: 800 }).aspect) < 0.01, true, "フォト比較：書き出しは自分の写真1枚のフレーム");
  pairEditor.destroy();
  host2.remove();
}

// ---- 書き出し・共有（にせものの navigator） ----
async function runExportTests() {
  const blob = await imageBlob(40, 40);
  const shared = [];
  const fakeShareNav = { userAgent: "iPhone", canShare: () => true, share: async (data) => shared.push(data) };
  const downloads = [];
  const fakeDoc = {
    createElement: () => ({ click() { downloads.push(this.download); }, remove() {}, style: {} }),
    body: { append() {} },
  };
  const viaShare = await deliverImage(blob, { nav: fakeShareNav, doc: fakeDoc, preferShare: true });
  assertEqual([viaShare.method, shared.length, shared[0].files[0].type], ["shared", 1, "image/jpeg"], "フォト書き出し：iPhone は共有シート（画像を保存）");
  const viaDownload = await deliverImage(blob, { nav: { userAgent: "Windows" }, doc: fakeDoc, preferShare: false });
  assertEqual([viaDownload.method, downloads.length, /^equal-love-photo-[0-9a-z]+\.jpg$/.test(downloads[0])], ["downloaded", 1, true], "フォト書き出し：ほかはダウンロード（ファイル名に日付・場所なし）");
  const cancelNav = { userAgent: "iPhone", canShare: () => true, share: async () => { const error = new Error("x"); error.name = "AbortError"; throw error; } };
  assertEqual((await deliverImage(blob, { nav: cancelNav, doc: fakeDoc, preferShare: true })).method, "cancelled", "フォト書き出し：共有シートを閉じたら「保存していない」");
  assertEqual([isAppleTouchDevice({ userAgent: "Mozilla (iPhone)" }), isAppleTouchDevice({ userAgent: "Windows" }), isAppleTouchDevice({ userAgent: "Mac", platform: "MacIntel", maxTouchPoints: 5 })], [true, false, true], "フォト書き出し：iPhone・iPad の見分け");
  assertEqual(exportFileName("image/png", 0), "equal-love-photo-0.png", "フォト書き出し：PNG のファイル名");
  // 共有できない端末：［共有する］を出さない
  const noShare = createExportPanel({ getImage: async () => ({ blob, width: 40, height: 40, type: "image/jpeg" }), nav: { userAgent: "Windows" }, idPrefix: "t-px" });
  await waitFor(() => noShare.element.dataset.ready === "1");
  assertEqual([noShare.element.querySelector("#t-px-share"), noShare.element.querySelector("#t-px-sns-note")], [null, null], "フォト書き出し：共有できない端末には［共有する］を出さない");
  const withShare = createExportPanel({ getImage: async () => ({ blob, width: 40, height: 40, type: "image/jpeg" }), nav: fakeShareNav, idPrefix: "t-px2", intent: "share" });
  await waitFor(() => withShare.element.dataset.ready === "1");
  assertEqual([Boolean(withShare.element.querySelector("#t-px2-share")), withShare.element.querySelector("#t-px2-sns-note")?.textContent.includes("撮影と公開のルール")], [true, true], "フォト書き出し：共有の近くに撮影・公開のルールの注意");
  const failing = createExportPanel({ getImage: async () => { throw Object.assign(new Error("x"), { code: "encode" }); }, nav: { userAgent: "Windows" }, idPrefix: "t-px3" });
  await waitFor(() => failing.element.querySelector("#t-px3-status").classList.contains("is-error"));
  assertEqual([failing.element.querySelector("#t-px3-save").disabled, failing.element.querySelector("#t-px3-status").textContent.includes("作れませんでした")], [true, true], "フォト書き出し：作れなかったら失敗と出す（保存ボタンは押せない）");
}

// ---- 保存（メモリー・IndexedDB） ----
async function photoImages(color = "#3366cc") {
  const blob = await imageBlob(120, 90, color);
  const thumb = await imageBlob(32, 24, color);
  return { blob, thumb, width: 120, height: 90, thumbWidth: 32, thumbHeight: 24 };
}

async function runStoreTests() {
  let time = 1_000_000;
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend, { now: () => (time += 1000) });
  const images = await photoImages();
  const render = { thumb: images.thumb, thumbWidth: 32, thumbHeight: 24 };
  const first = await store.addWork({ settings: defaultFrameSettings("pink"), title: "ライブ", eventName: "スタジアム公演", date: "2026-12-03", albumId: "live" }, [{ ...images, hash: "s-aaaa1111" }], render);
  const second = await store.addWork({ settings: defaultFrameSettings("film"), title: "もう1枚" }, [{ ...images, hash: "s-aaaa1111" }], render);
  assertEqual([(await store.listWorks()).length, (await store.listPhotos()).length, second.reusedPhotos], [2, 1, 1], "フォト保存：同じ写真は二重に保存しない（作品は2つ・写真は1枚）");
  assertEqual((await store.listWorks())[0].workId, second.work.workId, "フォト保存：新しい順");
  const updated = await store.updateWork(first.work.workId, { title: "直した", favorite: true, memo: "メモ", photoIds: ["x"] });
  assertEqual([updated.title, updated.favorite, updated.memo, updated.photoIds[0] === first.work.photoIds[0]], ["直した", true, "メモ", true], "フォト保存：情報を直す（写真は変えない）");
  // 容量不足：失敗を知らせ、今あるものは消さない
  backend.failWrites = 1;
  let quotaCode = "";
  try {
    await store.addWork({ settings: defaultFrameSettings("simple") }, [await photoImages("#cc3366")], render);
  } catch (error) {
    quotaCode = error.code;
  }
  assertEqual([quotaCode, (await store.listWorks()).length, (await store.listPhotos()).length], ["quota", 2, 1], "フォト保存：容量不足は失敗と知らせ、今までの作品は残る");
  // 消す：ほかの作品が使っている写真は残す
  const removedOne = await store.removeWork(first.work.workId);
  assertEqual([removedOne.photosRemoved, (await store.listPhotos()).length], [0, 1], "フォト保存：ほかの作品が使っている写真は消さない");
  const removedTwo = await store.removeWork(second.work.workId);
  assertEqual([removedTwo.photosRemoved, (await store.listPhotos()).length, (await store.listWorks()).length], [1, 0, 0], "フォト保存：どの作品も使わなくなった写真は消す");
  // アルバム
  const albums = await store.listAlbums();
  assertEqual(albums.map((album) => album.name), DEFAULT_ALBUMS.map((album) => album.name), "フォト保存：初めからあるアルバム（ライブ・イベント・グッズ・聖地巡礼・その他）");
  await store.addAlbum("推しの誕生日");
  await store.renameAlbum("goods", "グッズ・うちわ");
  const renamed = await store.listAlbums();
  assertEqual([renamed.length, renamed.find((album) => album.albumId === "goods").name, renamed.at(-1).name], [6, "グッズ・うちわ", "推しの誕生日"], "フォト保存：アルバムを足す・名前を変える");
  assertEqual(sanitizeWorkMeta({ workId: "w-1", photoIds: [] }), null, "フォト保存：写真の無い作品は受け付けない");
  // ハッシュ：同じ中身は同じ・違う中身は違う
  const blobA = await imageBlob(20, 20, "#112233");
  const blobB = await imageBlob(20, 20, "#332211");
  assertEqual([(await hashBlob(blobA)) === (await hashBlob(blobA)), (await hashBlob(blobA)) === (await hashBlob(blobB))], [true, false], "フォト保存：中身のハッシュ");

  // 本物の IndexedDB（テスト用の別の名前）：保存して、開き直しても残る
  const dbName = `${STUDIO_DB_NAME}-test-${Date.now()}`;
  const idb = await openIndexedDbStudioBackend({ dbName });
  if (!idb) {
    assertEqual(true, true, "フォト保存：IndexedDB が使えない環境（確かめを飛ばす）");
    return;
  }
  const real = createPhotoStudioStore(idb);
  const saved = await real.addWork({ settings: defaultFrameSettings("card"), title: "残る？" }, [await photoImages()], render);
  idb.close();
  const reopened = createPhotoStudioStore(await openIndexedDbStudioBackend({ dbName }));
  const again = await reopened.getWork(saved.work.workId);
  const photo = await reopened.getPhoto(again.photoIds[0]);
  assertEqual([again.title, again.settings.frameId, photo.blob instanceof Blob, photo.blob.size > 0], ["残る？", "card", true, true], "フォト保存：開き直しても作品と写真が残る（IndexedDB）");
  assertEqual(dbName !== PHOTO_DB_NAME && STUDIO_DB_NAME !== PHOTO_DB_NAME, true, "フォト保存：聖地巡礼の写真とは別のデータベース");
  await new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(dbName);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

// ---- 画面（いちばん上 → 写真を飾る → 保存 → アルバム → 作品 → 消す） ----
async function runScreenTests() {
  const screenNames = [];
  let listener = null;
  const elements = {
    screen: document.createElement("section"),
    content: document.createElement("div"),
    title: document.createElement("h2"),
    backButton: document.createElement("button"),
    homeLink: document.createElement("button"),
  };
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const ctx = {
    elements,
    store,
    navigate: (name) => {
      screenNames.push(name);
      listener?.(name);
    },
    onScreenChange: (fn) => (listener = fn),
  };
  initPhotoStudioScreen(ctx);
  // 【v437】前回のデザイン・初めての案内の記録は、この端末の本当の記録を汚さないよう、外して始めて最後に戻す
  const savedKeys = {};
  ["equalLovePhotoStudio.lastDesign.v1", "equalLovePhotoStudio.firstTipSeen.v1", "equalLovePhotoStudio.lastAlbum.v1"].forEach((key) => {
    try {
      savedKeys[key] = localStorage.getItem(key);
      localStorage.removeItem(key);
    } catch {
      savedKeys[key] = null;
    }
  });
  openPhotoStudioScreen("top", {}, { from: "start" });
  // 【v441】いちばん上は「残す（アルバム・追加）・飾る・再生」の入口。［写真・動画を選んで飾る］は「飾る」の画面
  assertEqual([screenNames.at(-1), Boolean(elements.content.querySelector("#ps-home-add-files")), Boolean(elements.content.querySelector("#ps-hub-decorate")), elements.title.textContent], ["photoStudio", true, true, "思い出の写真・動画"], "フォト画面：いちばん上に［写真・動画を追加］と［写真をかわいく飾る］");
  elements.content.querySelector("#ps-hub-decorate").click();
  assertEqual(elements.content.querySelector("#ps-pick-photo")?.getAttribute("type"), "file", "フォト画面：［写真をかわいく飾る］→［写真・動画を選んで飾る］を押すとすぐ写真を選ぶ");
  goBackInPhotoStudio({ force: true });
  const file = new File([await imageBlob(800, 600)], "live.jpg", { type: "image/jpeg" });
  openPhotoStudioScreen("decorate", { file }, { from: "photoStudio" });
  await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
  assertEqual([Boolean(elements.content.querySelector("#ps-editor-canvas")), Boolean(elements.content.querySelector("#ps-save-album"))], [true, true], "フォト画面：写真を選ぶとフレームの編集と［アルバムに保存］");
  assertEqual((await store.listWorks()).length, 0, "フォト画面：選んだだけでは保存しない");
  // 保存せずに戻ろうとすると確かめる
  goBackInPhotoStudio();
  assertEqual(Boolean(elements.content.querySelector("#ps-leave-confirm")), true, "フォト画面：保存していないときは、戻る前に確かめる");
  elements.content.querySelector("#ps-leave-stay").click();
  assertEqual(getPhotoStudioUiStateForTest().stack.at(-1), "decorate", "フォト画面：［編集を続ける］でそのまま");
  elements.content.querySelector('.pfe-frame[data-frame="film"]').click();
  // 【v437】［保存］は押したらすぐ保存（入力は要らない）。保存してから、公演名などを任意で入れる
  elements.content.querySelector("#ps-save-album").click();
  await waitFor(() => elements.content.querySelector("#ps-saved"));
  assertEqual((await store.listWorks()).length, 1, "フォト画面：［保存］1回で保存できる（入力なし）");
  elements.content.querySelector("#ps-saved-details").click();
  await waitFor(() => elements.content.querySelector("#ps-save-confirm"));
  elements.content.querySelector("#ps-save-event").value = "ドームツアー";
  elements.content.querySelector("#ps-save-confirm").click();
  await waitFor(() => elements.content.querySelector("#ps-details-saved"));
  const works = await store.listWorks();
  assertEqual([works.length, works[0].eventName, works[0].settings.frameId, works[0].albumId], [1, "ドームツアー", "film", "other"], "フォト画面：アルバムに保存（デザインの設定・あとから入れたイベント名。v438：ふつうの写真は「その他」）");
  assertEqual(getPhotoStudioUiStateForTest().workId, works[0].workId, "フォト画面：保存したら、この作品の編集になる（二重に作らない）");
  goBackInPhotoStudio();
  assertEqual([Boolean(elements.content.querySelector("#ps-leave-confirm")), getPhotoStudioUiStateForTest().stack.at(-1)], [false, "top"], "フォト画面：保存したあとは、確かめずに戻る");
  // アルバム → 探す
  openPhotoStudioScreen("album", {}, { from: "photoStudio" });
  await waitFor(() => elements.content.querySelector(".ps-work-tile"));
  const search = elements.content.querySelector("#ps-album-search");
  search.value = "ドーム";
  search.dispatchEvent(new Event("input"));
  assertEqual(elements.content.querySelectorAll(".ps-work-tile").length, 1, "フォト画面：公演名で探せる");
  search.value = "見つからない言葉";
  search.dispatchEvent(new Event("input"));
  assertEqual(elements.content.querySelectorAll(".ps-work-tile").length, 0, "フォト画面：無い言葉では出ない");
  search.value = "";
  search.dispatchEvent(new Event("input"));
  // 【v441】アルバムで分ける：［アルバム］→ アルバムのカード（中身のあるアルバムだけカードになる）。空のアルバムは「グッズ」を直に開いて確かめる
  elements.content.querySelector('#ps-album-kinds [data-kind="albums"]').click();
  elements.content.querySelector('#ps-album-cards [data-album="other"]').click();
  assertEqual(elements.content.querySelectorAll(".ps-work-tile").length, 1, "フォト画面：アルバムで分ける（「その他」に1件）");
  openPhotoStudioScreen("album", { albumId: "goods" }, { from: "photoStudio" });
  await waitFor(() => elements.content.querySelector("#ps-album-grid"));
  assertEqual(elements.content.querySelectorAll(".ps-work-tile").length, 0, "フォト画面：アルバムで分ける（「グッズ」は0件）");
  // 【v442 V-01】アルバムの中は［‹ アルバム一覧］で出て、［すべて］（前：「すべてを見る」）
  elements.content.querySelector("#ps-album-back").click();
  elements.content.querySelector('#ps-album-kinds [data-kind="all"]').click();
  // 【v437】押すと全画面で見る → ［くわしく・編集］で作品の画面
  elements.content.querySelector(".ps-work-tile").click();
  await waitFor(() => document.getElementById("ps-viewer"));
  assertEqual(Boolean(document.getElementById("ps-viewer")), true, "フォト画面：アルバムの写真を押すと全画面で見る");
  document.getElementById("ps-viewer-open").click();
  await waitFor(() => elements.content.querySelector("#ps-work-delete"));
  assertEqual(document.getElementById("ps-viewer"), null, "フォト画面：全画面は閉じて作品の画面へ");
  elements.content.querySelector("#ps-work-fav").click();
  await waitFor(() => elements.content.querySelector("#ps-work-fav").getAttribute("aria-pressed") === "true");
  assertEqual((await store.listWorks())[0].favorite, true, "フォト画面：お気に入り");
  // 編集し直す → 戻す
  elements.content.querySelector("#ps-work-edit").click();
  await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
  assertEqual(elements.content.querySelector('.pfe-frame[aria-checked="true"]')?.dataset.frame, "film", "フォト画面：編集し直すと前の設定から");
  goBackInPhotoStudio();
  await waitFor(() => elements.content.querySelector("#ps-work-delete"));
  // 消す（確かめてから）
  elements.content.querySelector("#ps-work-delete").click();
  assertEqual((await store.listWorks()).length, 1, "フォト画面：消す前に確かめる");
  elements.content.querySelector("#ps-work-delete-yes").click();
  await waitFor(() => getPhotoStudioUiStateForTest().stack.at(-1) === "album");
  assertEqual([(await store.listWorks()).length, (await store.listPhotos()).length], [0, 0], "フォト画面：消すと作品と写真のコピーが消える");
  // 聖地巡礼の写真から選ぶ（読むだけ）：写真が無い端末では聖地巡礼の DB を開かない
  const presenceKey = "equalLoveSeichi.photos.present.v1";
  let savedPresence = null;
  try {
    savedPresence = localStorage.getItem(presenceKey);
  } catch {
    savedPresence = null;
  }
  let opened = 0;
  const seichiBlob = await imageBlob(300, 400, "#3366cc");
  const seichiRecord = { photoId: "p-test-1", spotId: "mt-moiwa", date: "2026-11-01", blob: seichiBlob, thumb: seichiBlob, thumbWidth: 300, thumbHeight: 400 };
  ctx.loadSeichiPhotoStore = async () => {
    opened += 1;
    return { getSharedSeichiPhotoStore: async () => ({ list: async () => [seichiRecord], add: () => { throw new Error("書いてはいけない"); } }) };
  };
  try {
    localStorage.removeItem(presenceKey);
    openPhotoStudioScreen("top", {}, { from: "photoStudio" });
    assertEqual([Boolean(elements.content.querySelector("#ps-open-seichi-pick")), opened], [false, 0], "フォト画面：聖地巡礼の写真が無い端末では入口を出さない・DB を開かない");
    localStorage.setItem(presenceKey, "1");
    openPhotoStudioScreen("seichiPick", {}, { from: "photoStudio" });
    await waitFor(() => elements.content.querySelector("#ps-seichi-grid .ps-work-tile"));
    elements.content.querySelector("#ps-seichi-grid .ps-work-tile").click();
    await waitFor(() => elements.content.querySelector("#ps-editor-canvas"));
    assertEqual(elements.content.querySelector('.pfe-frame[aria-checked="true"]')?.dataset.frame, "seichi", "フォト画面：聖地巡礼の写真は「聖地巡礼の記念」のデザインから");
    elements.content.querySelector("#ps-save-album").click();
    await waitFor(() => elements.content.querySelector("#ps-saved"));
    const seichiWork = (await store.listWorks())[0];
    const seichiPhoto = await store.getPhoto(seichiWork.photoIds[0]);
    // 【v441】ホームの数・小さな写真にも聖地の写真を並べる（読むだけ）ので、読む回数は1回より多いことがある。書かないことは add が投げることで確かめる
    assertEqual([seichiWork.albumId, seichiPhoto.source, seichiPhoto.blob === seichiBlob, opened >= 1], ["seichi", "seichi", true, true], "フォト画面：聖地巡礼の写真を描き直さずに使い、フォトスタジオに保存（聖地巡礼の DB には書かない）");
    await store.removeWork(seichiWork.workId);
  } finally {
    try {
      if (savedPresence === null) localStorage.removeItem(presenceKey);
      else localStorage.setItem(presenceKey, savedPresence);
    } catch {
      // そのまま
    }
  }
  // いちばん上から［戻る］：開いた画面（ホーム）へ
  while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
  assertEqual(screenNames.at(-1), "start", "フォト画面：最後の［戻る］でホームへ");
  Object.entries(savedKeys).forEach(([key, value]) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // そのまま
    }
  });
  elements.screen.remove();
}

// ---- 入口・配線（起動を重くしない・Service Worker・ホーム・聖地巡礼） ----
async function runWiringTests() {
  const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
  const [main, sw, html, seichiScreen, entry] = await Promise.all([fetchText("./js/main.js"), fetchText("./sw.js"), fetchText("./index.html"), fetchText("./js/seichiPhotoScreen.js"), fetchText("./js/photoStudioEntry.js")]);
  assertEqual(/import \{ initPhotoStudioEntry \} from "\.\/photoStudioEntry\.js";/.test(main) && !/from "\.\/photoStudioScreen\.js"/.test(main), true, "フォト配線：起動時は入口だけを読み込む（画面は開いたときに import()）");
  assertEqual(/import\("\.\/photoStudioScreen\.js"\)/.test(entry), true, "フォト配線：画面は import() で読む");
  // 【v437 統合】聖地巡礼の［フォトスタジオで飾る］は、この印があるときだけ "create"（入力済み）で開く
  assertEqual(/export const PHOTO_STUDIO_CREATE_READY = true;/.test(entry) && /PHOTO_STUDIO_CREATE_READY === true/.test(seichiScreen), true, "フォト配線：入力済みで開く印（PHOTO_STUDIO_CREATE_READY）を入口が出し、聖地巡礼が見ている");
  ["photoStudioEntry", "photoStudioScreen", "photoStudioStore", "photoFrameModel", "photoFrameRender", "photoFrameEditor", "photoExport", "photoDom", "photoStudioFeatures", "photoStudioVideo", "photoStudioStory", "photoStudioBackup", "photoStudioSamples", "data/photoStudioSamples", "photoFrameShapes", "photoFrameCards", "photoStudioDesigns", "photoExif", "photoStudioImport", "photoStudioAlbum"].forEach((name) => assertEqual(sw.includes(`"./js/${name}.js"`), true, `フォト配線：sw.js に ${name}.js`));
  assertEqual(sw.includes('"./css/photoStudio.css"'), true, "フォト配線：sw.js に photoStudio.css");
  const doc = new DOMParser().parseFromString(html, "text/html");
  assertEqual([Boolean(doc.querySelector("#home-card-photo #photo-studio-home-link")), Boolean(doc.querySelector('#home-category-nav [data-home-jump="home-card-photo"]')), Boolean(doc.querySelector("#photo-studio-screen .back-link"))], [true, true, true], "フォト配線：ホームの入口・目次・画面の［戻る］");
  assertEqual(["seichi-viewer-frame", "seichi-cmp-frame", "seichi-save-frame"].every((id) => seichiScreen.includes(`id: "${id}"`)), true, "フォト配線：聖地巡礼（写真1枚・比べる・保存したあと）から［フレームで飾る］");
  assertEqual(/参考の画像はアプリでは保存・書き出しをしません/.test(await fetchText("./js/photoFrameEditor.js")), true, "フォト配線：並べた画面の権利の案内");
  // 写真の仕組みは外へ送らない（fetch・Firebase を使わない）
  const sources = await Promise.all(["photoStudioScreen", "photoStudioStore", "photoFrameModel", "photoFrameRender", "photoFrameEditor", "photoExport", "photoStudioVideo", "photoStudioStory", "photoStudioBackup", "photoStudioSamples"].map((name) => fetchText(`./js/${name}.js`)));
  // コメント（「Firebase には送らない」などの説明）は除いて調べる
  const code = sources.map((text) => text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""));
  assertEqual(code.some((text) => /\bfetch\(|firebase|XMLHttpRequest|sendBeacon|WebSocket/i.test(text)), false, "フォト配線：写真を外へ送る処理が無い");
  // 入口：読み込めなかったときは案内を出す
  const elements = { content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button"), homeLink: document.createElement("button") };
  const navigated = [];
  initPhotoStudioEntry({ elements, navigate: (name) => navigated.push(name), loadScreen: () => Promise.reject(new Error("offline")) });
  const originalError = console.error;
  console.error = () => {};
  const ok = await openPhotoStudio("top");
  console.error = originalError;
  assertEqual([ok, navigated.at(-1), elements.content.textContent.includes("読み込めませんでした")], [false, "photoStudio", true], "フォト配線：読み込めないときは案内を出す");
}

export async function runPhotoStudioTests() {
  runModelTests();
  await runRenderTests();
  await runEditorTests();
  await runExportTests();
  await runStoreTests();
  await runScreenTests();
  await runWiringTests();
}
