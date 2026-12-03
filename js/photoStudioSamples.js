// 推しフォトスタジオの「フレームの見本」（2026-12-03新設・第2段階）。開いたときだけ読み込む。
// 写真をまだ選んでいないとき（トップ・空のアルバム・このモードについて）に、本物の写真（Wikimedia Commons の自由な写真。
// js/data/photoStudioSamples.js）でフレームの見本を見せる。写真を選んだあとは、その人の写真で見本を出す（js/photoFrameEditor.js）。
// canvas に入れるのは、アプリの中（assets/samples/）に置いた画像だけ（外のサイトの画像は入れない）。
// 一覧が空・画像が読めない（オフラインで、まだ一度も読んでいない など）ときは、アプリの中で描いたイラストの見本に戻る。
import { PHOTO_STUDIO_SAMPLES } from "./data/photoStudioSamples.js";
import { FRAMES, defaultFrameSettings } from "./photoFrameModel.js";
import { renderFramePreview } from "./photoFrameRender.js";
import { h } from "./photoDom.js";

export function listSamples() {
  return PHOTO_STUDIO_SAMPLES.slice();
}

// ライブ会場ふうのイラスト（図形とグラデーションだけ。写真が使えないときの見本・テスト用）
export function makeLiveSampleCanvas(width = 1080, height = 1440, { seed = 7 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  let state = seed;
  const random = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#1a0b3a");
  sky.addColorStop(0.55, "#3b1460");
  sky.addColorStop(1, "#12061f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  [[0.2, "#ff5fa2"], [0.5, "#b26bff"], [0.8, "#ff5fa2"]].forEach(([fx, color]) => {
    const g = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    g.addColorStop(0, `${color}aa`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(fx * width - 10, 0);
    ctx.lineTo(fx * width + 10, 0);
    ctx.lineTo(fx * width + width * 0.18, height * 0.7);
    ctx.lineTo(fx * width - width * 0.18, height * 0.7);
    ctx.fill();
  });
  ctx.globalCompositeOperation = "source-over";
  const boxY = height * 0.52;
  ctx.fillStyle = "#ff8fbf";
  ctx.fillRect(width * 0.18, boxY, width * 0.64, height * 0.12);
  ctx.fillStyle = "#ffc2dc";
  ctx.fillRect(width * 0.18, boxY, width * 0.64, height * 0.02);
  [0.32, 0.5, 0.68].forEach((fx) => {
    const x = fx * width;
    const top = boxY - height * 0.16;
    ctx.fillStyle = "#f6e9ff";
    ctx.beginPath();
    ctx.arc(x, top, width * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x - width * 0.03, top + width * 0.04);
    ctx.lineTo(x + width * 0.03, top + width * 0.04);
    ctx.lineTo(x + width * 0.055, boxY);
    ctx.lineTo(x - width * 0.055, boxY);
    ctx.fill();
  });
  for (let i = 0; i < 260; i += 1) {
    const x = random() * width;
    const y = height * 0.72 + random() * height * 0.28;
    ctx.fillStyle = ["#ff4d6d", "#b26bff", "#ff8fd0", "#ffffff"][i % 4];
    ctx.globalAlpha = 0.6 + random() * 0.4;
    ctx.beginPath();
    ctx.arc(x, y, 2 + random() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

// アプリの中に置いた見本の写真を読む。戻り値：{ source, width, height, sample（出典の情報。イラストのときは null） }
export async function loadSamplePhoto(index = 0, { samples = PHOTO_STUDIO_SAMPLES, timeout = 6000 } = {}) {
  const sample = samples[index] ?? samples[0];
  if (sample && /^assets\/samples\/[a-z0-9._-]+\.(jpe?g|png|webp)$/i.test(sample.file)) {
    try {
      const image = new Image();
      image.decoding = "async";
      const loaded = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        setTimeout(() => reject(new Error("timeout")), timeout);
      });
      // アプリの中の場所（このファイルの1つ上の assets/samples/）。どのページから使っても同じ場所を読む
      image.src = new URL(`../${sample.file}`, import.meta.url).href;
      await loaded;
      if (image.naturalWidth > 0) return { source: image, width: image.naturalWidth, height: image.naturalHeight, sample };
    } catch {
      // 読めない：下のイラストへ
    }
  }
  const canvas = makeLiveSampleCanvas(900, 1200);
  return { source: canvas, width: 900, height: 1200, sample: null };
}

// 出典の表示（作者・ライセンス・元のページ）。CC BY は作者名とライセンスが必須
export function creditLine(sample) {
  if (!sample) return null;
  const link = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", text });
  return h(
    "span",
    { class: "ps-credit-item" },
    `${sample.title ? `${sample.title}：` : ""}${sample.author}／`,
    sample.licenseUrl ? link(sample.licenseUrl, sample.license) : sample.license,
    "／",
    link(sample.sourceUrl, "元のページ（Wikimedia Commons）"),
    // フレームを付けて見せるのは「改変」にあたるため、そう書き添える（CC BY の決まり。CC0・PD も同じ形で載せる）
    "（フレームを付けて表示）",
  );
}

export function creditsBlock(samples = PHOTO_STUDIO_SAMPLES, { id = "ps-sample-credits" } = {}) {
  if (samples.length === 0) return h("p", { class: "ps-credit", id, text: "見本はアプリの中で描いたイラストです。" });
  return h("p", { class: "ps-credit", id }, "見本の写真の出典：", ...samples.flatMap((sample, index) => [index > 0 ? "　" : null, creditLine(sample)]).filter(Boolean));
}

// 6種類のフレームの見本を横に並べる（本物の写真が使えればそれで、無ければイラストで）。戻り値：要素（あとから描く）
export function frameSampleStrip({ id = "ps-sample-strip", sampleIndex = 0, onPick = null } = {}) {
  const strip = h("div", { class: "ps-sample-strip", id, role: "list", "aria-label": "フレームの見本" });
  const credit = h("div", { class: "ps-sample-credit" });
  const wrap = h("div", { class: "ps-sample" }, strip, credit);
  loadSamplePhoto(sampleIndex).then((photo) => {
    FRAMES.forEach((frame) => {
      const canvas = h("canvas", { class: "ps-sample-canvas", "aria-hidden": "true" });
      const settings = defaultFrameSettings(frame.id, { date: "2026-12-03" });
      if (frame.text) settings.text = { ...settings.text, show: true, title: "思い出の日", sub: "" };
      renderFramePreview(canvas, settings, photo, { maxLong: 260 });
      strip.append(h(onPick ? "button" : "div", { class: "ps-sample-item", role: "listitem", type: onPick ? "button" : null, dataset: { frame: frame.id }, onclick: onPick ? () => onPick(frame.id) : null }, canvas, h("span", { text: frame.label })));
    });
    wrap.dataset.kind = photo.sample ? "photo" : "illustration";
    credit.replaceChildren(photo.sample ? h("p", { class: "ps-credit" }, "見本の写真：", creditLine(photo.sample)) : h("p", { class: "ps-credit", text: "見本はイラストです。あなたの写真を選ぶと、その写真で見本が出ます。" }));
  });
  return wrap;
}
