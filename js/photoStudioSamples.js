// 推しフォトスタジオの「フレームの見本」（2026-12-03新設・第2段階）。開いたときだけ読み込む。
// 写真をまだ選んでいないとき（トップ・空のアルバム・このモードについて）に、本物の写真（Wikimedia Commons の自由な写真。
// js/data/photoStudioSamples.js）でフレームの見本を見せる。写真を選んだあとは、その人の写真で見本を出す（js/photoFrameEditor.js）。
// canvas に入れるのは、アプリの中（assets/samples/）に置いた画像だけ（外のサイトの画像は入れない）。
// 一覧が空・画像が読めない（オフラインで、まだ一度も読んでいない など）ときは、アプリの中で描いたイラストの見本に戻る。
import { PHOTO_STUDIO_SAMPLES } from "./data/photoStudioSamples.js";
import { FRAMES, CLASSIC_FRAME_IDS, defaultFrameSettings, defaultCollageSettings, frameById } from "./photoFrameModel.js";
import { renderFramePreview, renderCollagePreview, loadFrameFonts } from "./photoFrameRender.js";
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
export function creditLine(sample, { short = false } = {}) {
  if (!sample) return null;
  if (short) {
    // 完成例の下の短い出典（作者・ライセンス・元のページ・改変）。題名は「このモードについて」の出典に出す
    const link = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", text });
    return h("span", { class: "ps-credit-item" }, `${sample.author}／`, sample.licenseUrl ? link(sample.licenseUrl, sample.license) : sample.license, "／", link(sample.sourceUrl, "元のページ"), "（縮小・デザインを付けて表示）");
  }
  const link = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", text });
  return h(
    "span",
    { class: "ps-credit-item" },
    `${sample.title ? `${sample.title}：` : ""}${sample.author}／`,
    sample.licenseUrl ? link(sample.licenseUrl, sample.license) : sample.license,
    "／",
    link(sample.sourceUrl, "元のページ（Wikimedia Commons）"),
    // フレームを付けて見せるのは「改変」にあたるため、そう書き添える（CC BY の決まり。CC0・PD も同じ形で載せる）
    "（縮小・フレームを付けて表示）",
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
    FRAMES.filter((frame) => CLASSIC_FRAME_IDS.includes(frame.id)).forEach((frame) => {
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

// ---- 【v437】トップの「完成例」：大きく・横にスワイプで切りかえる ----
// どれもアプリの中の自由な写真（出典は各スライドの下）に、アプリのオリジナルのデザインを付けたもの。
// 推しメンを登録していれば、その人の名前と推しの色で見せる（自分の推しで「こうなる」が分かる）
export const SHOWCASE = Object.freeze([
  { frameId: "live", label: "ライブ参戦記念カード", tab: "ライブ", photos: ["stage_warm_crowd.jpg"], text: { title: "ツアーファイナル", place: "アリーナ公演", note: "一生の思い出！" }, oshi: true },
  { frameId: "oshicard", label: "推しメンカード", tab: "推しメン", photos: ["stage_pink_purple_waiting.jpg"], text: { note: "ずっと応援してるよ" }, oshi: true },
  { frameId: "seichi", label: "聖地巡礼の記念カード", tab: "聖地巡礼", photos: ["seichi_haraoka_pier.jpg"], text: { title: "海辺の聖地めぐり", sub: "好きな曲の景色", note: "同じ景色を見られた！" } },
  { frameId: "matome", label: "推し活まとめ（2〜4枚）", tab: "まとめ", photos: ["stage_warm_crowd.jpg", "stage_blue_smoke.jpg", "venue_k_arena_yokohama_night.jpg"], text: { title: "今日の推し活", sub: "ライブ → 夜の会場" } },
  { frameId: "stage", label: "ステージライト", tab: "ステージ", photos: ["stage_blue_smoke.jpg"], text: { show: true, title: "LIVE NIGHT" } },
]);

function sampleByFile(name) {
  return PHOTO_STUDIO_SAMPLES.find((item) => item.file.endsWith(`/${name}`)) ?? null;
}

const photoCache = new Map();
function loadSampleByFile(name) {
  if (!photoCache.has(name)) {
    const index = PHOTO_STUDIO_SAMPLES.findIndex((item) => item.file.endsWith(`/${name}`));
    photoCache.set(name, index >= 0 ? loadSamplePhoto(index) : loadSamplePhoto(-1, { samples: [] }));
  }
  return photoCache.get(name);
}

// 完成例の設定（日付は今日。推しメンがいればその名前と色）
export function showcaseSettings(item, { oshi = null, date = "" } = {}) {
  const base = item.photos.length >= 2 ? defaultCollageSettings(item.photos.length, item.frameId, { date }) : defaultFrameSettings(item.frameId, { date });
  const text = { ...base.text, ...item.text };
  const settings = { ...base, text };
  if (item.oshi) {
    if (oshi) {
      settings.color = oshi.color;
      settings.memberId = oshi.id;
      text.member = oshi.name;
    } else text.member = item.frameId === "oshicard" ? "わたしの推し" : "";
  }
  return settings;
}

// onUse(frameId)：［このデザインで作る］（写真を選ぶ）。makeUseButton(item, label) で呼んだ側がボタン（写真を選ぶ input）を作る
export function designShowcase({ id = "ps-showcase", oshi = null, date = "", makeUseButton = null } = {}) {
  const track = h("div", { class: "ps-showcase-track", role: "list", id: `${id}-track` });
  const dots = h("div", { class: "ps-showcase-dots", role: "tablist", "aria-label": "完成例を切りかえる" });
  const credit = h("p", { class: "ps-credit ps-showcase-credit", id: `${id}-credit` });
  const prev = h("button", { type: "button", class: "ps-showcase-arrow ps-showcase-arrow--prev", "aria-label": "前の完成例", text: "‹" });
  const next = h("button", { type: "button", class: "ps-showcase-arrow ps-showcase-arrow--next", "aria-label": "次の完成例", text: "›" });
  const wrap = h("div", { class: "ps-showcase", id }, h("div", { class: "ps-showcase-viewport" }, track, prev, next), dots, credit);
  const slides = SHOWCASE.map((item, index) => {
    const frame = frameById(item.frameId);
    const canvas = h("canvas", { class: "ps-showcase-canvas", role: "img", "aria-label": `完成例：${frame.label}` });
    const slide = h(
      "figure",
      { class: "ps-showcase-slide", role: "listitem", dataset: { frame: item.frameId, index: String(index) } },
      h("div", { class: "ps-showcase-art" }, canvas),
      h("figcaption", { class: "ps-showcase-caption" }, h("span", { class: "ps-showcase-texts" }, h("b", { text: item.label }), h("small", { text: frame.hint })), makeUseButton ? makeUseButton(item, frame) : null),
    );
    track.append(slide);
    // 点ではなく短い名前の札にする（スワイプしなくても「何を作れるか」が一目で分かる）
    dots.append(h("button", { type: "button", class: "ps-showcase-dot", role: "tab", "aria-label": `${index + 1}枚目：${item.label}`, "aria-selected": index === 0 ? "true" : "false", text: item.tab, onclick: () => scrollToSlide(index) }));
    return { item, slide, canvas, drawn: false };
  });
  let current = 0;
  // oshi は Promise でもよい（推しメンの設定を読み終えてから描く。読めなければ「わたしの推し」）
  const oshiReady = Promise.resolve(oshi).catch(() => null);
  const showCredit = () => {
    const names = slides[current].item.photos;
    const samples = [...new Set(names)].map(sampleByFile).filter(Boolean);
    credit.replaceChildren(...(samples.length > 0 ? ["見本の写真：", ...samples.flatMap((sample, index) => [index > 0 ? "　" : null, creditLine(sample, { short: true })]).filter(Boolean)] : ["見本はイラストです。"]));
  };
  function scrollToSlide(index) {
    const target = slides[Math.max(0, Math.min(slides.length - 1, index))].slide;
    track.scrollTo?.({ left: target.offsetLeft - track.offsetLeft, behavior: "smooth" });
  }
  prev.addEventListener("click", () => scrollToSlide(current - 1));
  next.addEventListener("click", () => scrollToSlide(current + 1));
  const setCurrent = (index) => {
    if (index === current || index < 0 || index >= slides.length) return;
    current = index;
    [...dots.children].forEach((dot, dotIndex) => dot.setAttribute("aria-selected", dotIndex === current ? "true" : "false"));
    prev.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    showCredit();
    drawSlide(current + 1);
  };
  track.addEventListener("scroll", () => {
    const width = track.clientWidth || 1;
    setCurrent(Math.round(track.scrollLeft / width));
  }, { passive: true });
  prev.disabled = true;
  // 見えている完成例と、その次だけを先に描く（画面を開いただけで全部を読まない）
  async function drawSlide(index) {
    const entry = slides[index];
    if (!entry || entry.drawn) return;
    entry.drawn = true;
    const [photos, oshiValue] = await Promise.all([Promise.all(entry.item.photos.map(loadSampleByFile)), oshiReady]);
    await loadFrameFonts();
    const settings = showcaseSettings(entry.item, { oshi: oshiValue, date });
    if (photos.length >= 2) renderCollagePreview(entry.canvas, settings, photos, { maxLong: 1000 });
    else renderFramePreview(entry.canvas, settings, photos[0], { maxLong: 1000 });
    entry.slide.dataset.ready = "1";
    entry.slide.dataset.kind = photos.every((photo) => photo.sample) ? "photo" : "illustration";
  }
  showCredit();
  drawSlide(0).then(() => drawSlide(1));
  return { element: wrap, drawSlide, scrollToSlide, getCurrent: () => current };
}
