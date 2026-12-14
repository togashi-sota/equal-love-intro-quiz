// 思い出動画（2026-12-06 v440 新設・試験中）：選ぶ → おすすめの構成でプレビュー → 完成。
// 入口は思い出の再生（js/memoryPlayer.js）の［設定］の中だけで、試験中の切り替え（js/photoStudioLab.js）を入れた端末にだけ出す。
// iPhone の実機で確かめるまでは、ふつうの機能にしない（既定では出さない）。
//
// 決まり：
//   ・作るのは端末の中だけ（js/photoStudioMovieExport.js の WebCodecs ＋ mp4-muxer）。写真・動画を外へ送らない。
//   ・元の写真・動画は変えない。作った動画は自動ではアルバムに入れない（［保存する］で端末へ渡すだけ）。
//   ・音：入れられるのは利用者の動画の音だけ（入れる・入れないを選べる）。アプリの中の楽曲は入れない
//     （楽曲を動画に入れて外へ共有できるようにはしない＝権利を守る）。
//   ・細かい設定（見た目・タイトル・日付・切り替え・秒数）は［くわしく決める］を開いたときだけ。
import { selectItems, itemLabel, openMemoryPlayer, ensureMemoryPlayerStyles } from "./memoryPlayer.js";

export const MOVIE_STYLES = Object.freeze({
  simple: { label: "シンプル", top: "#000000", bottom: "#000000", frame: null, text: "#ffffff", sub: "rgba(255,255,255,0.75)" },
  soft: { label: "やわらか", top: "#ffe3ef", bottom: "#fff7fb", frame: { color: "#ffffff", width: 16, radius: 26, shadow: "rgba(194,37,92,0.28)" }, text: "#c2255c", sub: "#7a5a6e" },
  night: { label: "ライブの夜", top: "#3b1460", bottom: "#0e0410", frame: { color: "#ff7fb0", width: 5, radius: 18, shadow: "rgba(255,79,150,0.85)" }, text: "#ffffff", sub: "#ffc6dc" },
});
export const MOVIE_PHOTO_SECONDS = Object.freeze([2, 3, 5]);
export const MOVIE_VIDEO_LIMITS = Object.freeze([5, 10, 20, 0]); // 0 = 全部（全体で最大2分）
export const DEFAULT_MOVIE_OPTIONS = Object.freeze({ style: "soft", titleCard: true, showDate: true, fade: true, photoSeconds: 3, videoLimit: 10 });
export const TITLE_CARD_SECONDS = 2.5;
export const FADE_SECONDS = 0.4;
const SIZE = Object.freeze({ width: 720, height: 1280 });

// ---- 構成（画面に触れない。テストで確かめる） ----
function dateText(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10).replace(/-/g, "/") : "";
}

// 日付の幅（例：2026/11/14〜2026/11/15）。日付が無ければ ""
export function dateRangeText(items) {
  const dates = items.map((item) => dateText(item.date)).filter(Boolean).sort();
  if (dates.length === 0) return "";
  return dates[0] === dates.at(-1) ? dates[0] : `${dates[0]}〜${dates.at(-1)}`;
}

// おすすめの構成：タイトル →（選んだ順の）写真・動画。写真は決めた秒数・動画は上限の秒数まで
// 戻り値：{ steps: [{ type: "title" } ／ { type: "photo"|"video", item, seconds?, limit? }], estimate（動画の長さが分からないので目安の秒数）, photos, videos }
export function planComposition(items, options = DEFAULT_MOVIE_OPTIONS) {
  const steps = [];
  if (options.titleCard) steps.push({ type: "title", seconds: TITLE_CARD_SECONDS });
  let estimate = options.titleCard ? TITLE_CARD_SECONDS : 0;
  let photos = 0;
  let videos = 0;
  items.forEach((item) => {
    if (item.kind === "photo") {
      steps.push({ type: "photo", item, seconds: options.photoSeconds });
      estimate += options.photoSeconds;
      photos += 1;
    } else if (item.kind === "video") {
      steps.push({ type: "video", item, limit: options.videoLimit });
      estimate += options.videoLimit > 0 ? options.videoLimit : 15;
      videos += 1;
    }
  });
  return { steps, estimate, photos, videos };
}

export function compositionSummary(plan, options) {
  const parts = [];
  if (options.titleCard) parts.push("タイトル");
  if (plan.photos) parts.push(`写真${plan.photos}枚（各${options.photoSeconds}秒）`);
  if (plan.videos) parts.push(`動画${plan.videos}本（${options.videoLimit > 0 ? `各${options.videoLimit}秒まで` : "最後まで"}）`);
  const minutes = Math.floor(plan.estimate / 60);
  const seconds = Math.round(plan.estimate % 60);
  const length = minutes > 0 ? `${minutes}分${seconds}秒` : `${seconds}秒`;
  return `${parts.join(" → ")}。長さの目安：約${length}${plan.estimate > 120 ? "（2分より後は入りません）" : ""}`;
}

// ---- 絵を描く（プレビューと完成で同じ描き方） ----
function canvasOf(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function paintBackground(ctx, style, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, style.top);
  gradient.addColorStop(1, style.bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (r > 0 && typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

// 写真・動画を置く枠（下に日付の行を空ける）
export function mediaBox(style, width = SIZE.width, height = SIZE.height, withCaption = true) {
  const pad = style.frame ? 56 : 0;
  const top = style.frame ? 120 : 0;
  const bottom = withCaption ? 170 : style.frame ? 120 : 0;
  return { x: pad, y: top, w: width - pad * 2, h: height - top - bottom };
}

function fitInto(sourceWidth, sourceHeight, box) {
  const scale = Math.min(box.w / sourceWidth, box.h / sourceHeight);
  const w = Math.round(sourceWidth * scale);
  const h = Math.round(sourceHeight * scale);
  return { x: Math.round(box.x + (box.w - w) / 2), y: Math.round(box.y + (box.h - h) / 2), w, h };
}

// 1つの場面：背景・枠・写真（または動画のコマ）・日付
function paintScene(ctx, style, source, sourceWidth, sourceHeight, caption, alpha = 1) {
  paintBackground(ctx, style, SIZE.width, SIZE.height);
  const box = mediaBox(style, SIZE.width, SIZE.height, Boolean(caption));
  const rect = fitInto(sourceWidth, sourceHeight, box);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (style.frame) {
    ctx.shadowColor = style.frame.shadow;
    ctx.shadowBlur = 28;
    roundedPath(ctx, rect.x - style.frame.width, rect.y - style.frame.width, rect.w + style.frame.width * 2, rect.h + style.frame.width * 2, style.frame.radius + style.frame.width);
    ctx.fillStyle = style.frame.color;
    ctx.fill();
    ctx.shadowBlur = 0;
    roundedPath(ctx, rect.x, rect.y, rect.w, rect.h, style.frame.radius);
    ctx.clip();
  }
  ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
  if (caption) {
    ctx.fillStyle = style.text;
    ctx.font = '800 40px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(caption, SIZE.width / 2, SIZE.height - 95, SIZE.width - 80);
  }
}

export function renderTitleCard(title, dates, style) {
  const canvas = canvasOf(SIZE.width, SIZE.height);
  const ctx = canvas.getContext("2d");
  paintBackground(ctx, style, SIZE.width, SIZE.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = style.text;
  ctx.font = '800 64px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
  // 長いタイトルは2行まで（字を縮めすぎない）
  const lines = wrapText(ctx, title || "思い出", SIZE.width - 120).slice(0, 2);
  lines.forEach((line, i) => ctx.fillText(line, SIZE.width / 2, SIZE.height / 2 - 40 + (i - (lines.length - 1) / 2) * 84));
  if (dates) {
    ctx.fillStyle = style.sub;
    ctx.font = '700 38px "Zen Maru Gothic", "Hiragino Sans", sans-serif';
    ctx.fillText(dates, SIZE.width / 2, SIZE.height / 2 + 40 + lines.length * 40);
  }
  return canvas;
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  for (const char of String(text)) {
    if (ctx.measureText(line + char).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else line += char;
  }
  if (line) lines.push(line);
  return lines;
}

async function decodeBlob(blob) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close?.() };
    } catch {
      // <img> で読む
    }
  }
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
}

export async function renderPhotoScene(item, style, showDate) {
  const decoded = await decodeBlob(await item.loadBlob());
  try {
    const canvas = canvasOf(SIZE.width, SIZE.height);
    paintScene(canvas.getContext("2d"), style, decoded.source, decoded.width, decoded.height, showDate ? dateText(item.date) : "");
    return canvas;
  } finally {
    decoded.release();
  }
}

// 動画のコマを描く道具（js/photoStudioMovieExport.js の createPainter の形）
export function createVideoScenePainter(style, caption, fade) {
  return (videoWidth, videoHeight) => ({
    width: SIZE.width,
    height: SIZE.height,
    draw(ctx, video, x = 0, y = 0, w = SIZE.width, h = SIZE.height) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w / SIZE.width, h / SIZE.height);
      const alpha = fade ? Math.min(1, Math.max(0.05, (video.currentTime || 0) / FADE_SECONDS)) : 1;
      paintScene(ctx, style, video, videoWidth, videoHeight, caption, alpha);
      ctx.restore();
    },
    release() {},
  });
}

// 完成用の材料（buildMovie の sources）。動画は「作る」を押したときに読む
export async function sourcesFromComposition(plan, options, title) {
  const style = MOVIE_STYLES[options.style] ?? MOVIE_STYLES.soft;
  const dates = options.showDate ? dateRangeText(plan.steps.filter((step) => step.item).map((step) => step.item)) : "";
  const sources = [];
  for (const step of plan.steps) {
    if (step.type === "title") sources.push({ kind: "photo", label: "タイトル", seconds: step.seconds, render: async () => renderTitleCard(title, dates, style) });
    else if (step.type === "photo") sources.push({ kind: "photo", label: step.item.title || "写真", seconds: step.seconds, fadeIn: options.fade ? FADE_SECONDS : 0, render: () => renderPhotoScene(step.item, style, options.showDate) });
    else {
      let blob;
      try {
        blob = await step.item.loadBlob();
      } catch {
        blob = new Blob([]);
      }
      sources.push({ kind: "video", label: step.item.title || "動画", blob, limit: step.limit, createPainter: createVideoScenePainter(style, options.showDate ? dateText(step.item.date) : "", options.fade) });
    }
  }
  return sources;
}

// プレビュー用（思い出の再生で、同じ描き方の場面を順に見せる）
export function previewItemsFromComposition(plan, options, title) {
  const style = MOVIE_STYLES[options.style] ?? MOVIE_STYLES.soft;
  const dates = options.showDate ? dateRangeText(plan.steps.filter((step) => step.item).map((step) => step.item)) : "";
  return plan.steps.map((step, index) => {
    if (step.type === "title") {
      return { id: `title-${index}`, kind: "photo", title: "タイトル", seconds: step.seconds, render: async (holder) => mountCanvas(holder, renderTitleCard(title, dates, style)) };
    }
    if (step.type === "photo") {
      return { id: step.item.id, kind: "photo", title: step.item.title, date: step.item.date, seconds: step.seconds, render: async (holder) => mountCanvas(holder, await renderPhotoScene(step.item, style, options.showDate)) };
    }
    return {
      id: step.item.id,
      kind: "video",
      title: step.item.title,
      date: step.item.date,
      render: async (holder) => {
        const blob = await step.item.loadBlob();
        const url = URL.createObjectURL(blob);
        const video = document.createElement("video");
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.preload = "auto";
        video.src = url;
        const canvas = canvasOf(SIZE.width, SIZE.height);
        canvas.className = "mp-photo";
        const painter = createVideoScenePainter(style, options.showDate ? dateText(step.item.date) : "", options.fade);
        let frame = 0;
        let paint = null;
        const draw = () => {
          if (!paint && video.videoWidth) paint = painter(video.videoWidth, video.videoHeight);
          if (paint) paint.draw(canvas.getContext("2d"), video);
          // 上限の秒数まで（それより後は使わない＝完成と同じ）
          if (step.limit > 0 && video.currentTime >= step.limit && !video.paused) {
            video.pause();
            video.dispatchEvent(new Event("ended"));
          }
          frame = requestAnimationFrame(draw);
        };
        frame = requestAnimationFrame(draw);
        // <video> は見せずに、絵（canvas）だけ見せる。操作は <video> に効く
        // （display:none にすると、端末によってはコマを描かないので、見えない大きさで置く）
        Object.assign(video.style, { position: "absolute", width: "1px", height: "1px", opacity: "0", pointerEvents: "none" });
        holder.replaceChildren(canvas, video);
        return {
          video,
          release: () => {
            cancelAnimationFrame(frame);
            video.pause();
            video.removeAttribute("src");
            video.load();
            URL.revokeObjectURL(url);
            canvas.width = 0;
            canvas.height = 0;
          },
        };
      },
    };
  });
}

function mountCanvas(holder, canvas) {
  canvas.className = "mp-photo";
  holder.replaceChildren(canvas);
  return { release: () => ((canvas.width = 0), (canvas.height = 0)) };
}

// ---- 画面 ----
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== "string") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  });
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

let openPanel = null;

// options：{ items（思い出の再生と同じ形）, title, onClose, storage, env, checkMovie（テスト用：判定の代わり） }
// 【v447 movie2】開いたらすぐ（写真を選ぶ前に）、この端末で書き出せるかを確かめる。使えない端末には選ぶ画面を出さず、
//   「この端末では動画の書き出しは使えません。写真と動画の再生・スライドショーは使えます」と［スライドショーで見る］を出す。
export function openMemoryMovie({ items, title = "", onClose, storage, env = globalThis, checkMovie } = {}) {
  openPanel?.close();
  ensureMemoryPlayerStyles();
  const { list } = selectItems(items, "mixed", 0);
  const allUsable = list.filter((item) => typeof item.loadBlob === "function");
  // 写真だけなら作れる端末では、動画を選べないようにする（下で決める）
  let usable = allUsable;
  let preflight = null;
  const options = { ...DEFAULT_MOVIE_OPTIONS };
  const chosen = new Set(usable.map((item) => item.id ?? item));
  const titleInput = el("input", { type: "text", id: "mm-title", maxlength: "30", value: title || "", placeholder: "例：ツアーファイナルの思い出" });
  const summary = el("p", { class: "mm-summary", id: "mm-summary", "aria-live": "polite" });
  const exportSlot = el("div", { class: "mm-export", id: "mm-export" });
  const selectedItems = () => usable.filter((item) => chosen.has(item.id ?? item));
  const currentPlan = () => planComposition(selectedItems(), options);
  const refresh = () => {
    const plan = currentPlan();
    summary.textContent = plan.photos + plan.videos === 0 ? "写真・動画を1つ以上選んでください。" : compositionSummary(plan, options);
    preview.disabled = plan.photos + plan.videos === 0;
    make.disabled = preview.disabled;
    exportSlot.replaceChildren(); // 選び直したら、作った動画は作り直す
  };
  const pickList = el("ul", { class: "mm-pick", id: "mm-pick" });
  const rebuildPickList = () => {
    chosen.clear();
    usable.forEach((item) => chosen.add(item.id ?? item));
    pickList.replaceChildren(...pickItems());
  };
  const pickItems = () =>
    usable.map((item, index) => {
      const box = el("input", { type: "checkbox", checked: true, dataset: undefined });
      box.addEventListener("change", () => {
        if (box.checked) chosen.add(item.id ?? item);
        else chosen.delete(item.id ?? item);
        refresh();
      });
      return el("li", {}, el("label", { class: "mp-check" }, box, el("span", { text: itemLabel(item, index) })));
    });
  const chipGroup = (values, key, format) => {
    const chips = values.map((value) =>
      el("button", {
        type: "button",
        class: "mp-chip",
        text: format(value),
        "aria-pressed": options[key] === value ? "true" : "false",
        onclick: () => {
          options[key] = value;
          chips.forEach((chip, i) => chip.setAttribute("aria-pressed", values[i] === value ? "true" : "false"));
          refresh();
        },
      }),
    );
    return el("div", { class: "mp-chips" }, chips);
  };
  const check = (key, label) => {
    const box = el("input", { type: "checkbox", checked: options[key] });
    box.addEventListener("change", () => {
      options[key] = box.checked;
      refresh();
    });
    return el("label", { class: "mp-check" }, box, el("span", { text: label }));
  };
  const details = el(
    "details",
    { class: "mm-details", id: "mm-details" },
    el("summary", { text: "くわしく決める（見た目・タイトル・秒数）" }),
    el("div", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "見た目（背景とフレーム）" }), chipGroup(Object.keys(MOVIE_STYLES), "style", (key) => MOVIE_STYLES[key].label)),
    el("label", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "タイトル" }), titleInput),
    el("div", { class: "mp-field" }, check("titleCard", "はじめにタイトルの画面を入れる"), check("showDate", "日付を入れる"), check("fade", "ふわっと切り替える")),
    el("div", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "写真1枚の時間" }), chipGroup(MOVIE_PHOTO_SECONDS, "photoSeconds", (s) => `${s}秒`)),
    el("div", { class: "mp-field" }, el("span", { class: "mp-field-label", text: "動画1本の長さ" }), chipGroup(MOVIE_VIDEO_LIMITS, "videoLimit", (s) => (s > 0 ? `${s}秒まで` : "最後まで"))),
  );
  titleInput.addEventListener("input", () => (exportSlot.replaceChildren()));
  const preview = el("button", {
    type: "button",
    class: "mp-chip mm-main",
    id: "mm-preview",
    text: "▶ プレビュー",
    onclick: () => {
      const plan = currentPlan();
      openMemoryPlayer({ items: previewItemsFromComposition(plan, options, titleInput.value.trim()), mode: "mixed", title: "思い出動画のプレビュー", idPrefix: "mm-preview", labEnabled: false, resume: false });
    },
  });
  const make = el("button", {
    type: "button",
    class: "mp-chip mm-main",
    id: "mm-make",
    text: "完成させる",
    onclick: async () => {
      const plan = currentPlan();
      const [movie, videoModule] = await Promise.all([import("./photoStudioMovieExport.js"), import("./photoStudioVideo.js")]);
      const name = titleInput.value.trim();
      await movie.openMovieExportPanel(exportSlot, {
        kind: "story",
        title: "思い出動画",
        idPrefix: "mm-export",
        storage,
        preflight: preflight ?? undefined,
        alternatives: [{ label: "スライドショーで見る", onClick: () => openSlideshow() }],
        size: movie.STORY_MOVIE_SIZE,
        hasVideo: plan.videos > 0,
        loadVideo: (blob) => videoModule.loadVideoBlob(blob),
        getSources: () => sourcesFromComposition(plan, options, name),
      });
      exportSlot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    },
  });
  const closeButton = el("button", { type: "button", class: "mp-sheet-close", id: "mm-close", text: "閉じる" });
  // 書き出しの代わりに、選んだ写真・動画をそのまま再生する（スライドショー）。書き出しの部品を使わない
  const openSlideshow = () => {
    const chosenItems = allUsable.length ? allUsable : list;
    close();
    openMemoryPlayer({ items: chosenItems, mode: "mixed", title: title || "思い出", labEnabled: false });
  };
  const checkStatus = el("p", { class: "mp-note mm-check", id: "mm-check", role: "status", "aria-live": "polite", text: "この端末で動画を書き出せるか確かめています…" });
  const body = el("div", { class: "mm-body", id: "mm-body" }, checkStatus);
  const fillEditor = () => {
    const photoOnlyNote = preflight?.photoOnly && allUsable.some((item) => item.kind === "video")
      ? el("p", { class: "mp-note mm-photo-only", id: "mm-photo-only", text: "この端末では、写真だけの動画なら作れます。動画は入れられません（つなぐとコマが抜けることがあるため）。動画は［スライドショーで見る］で再生できます。" })
      : null;
    body.replaceChildren(
      ...[
        el("p", { class: "mp-note", text: "選んだ写真・動画を、この端末の中で1本の動画（MP4）にします。元の写真・動画は変わりません。音は、動画に入っている音だけ使えます（アプリの曲は入りません）。" }),
        photoOnlyNote,
        el("p", { class: "mp-field-label", text: "1. 入れる写真・動画を選ぶ" }),
        pickList,
        el("p", { class: "mp-field-label", text: "2. おすすめの構成で見てみる" }),
        summary,
        details,
        el("div", { class: "mm-buttons" }, preview),
        el("p", { class: "mp-field-label", text: "3. 完成させる" }),
        el("div", { class: "mm-buttons" }, make),
        exportSlot,
      ].filter(Boolean),
    );
    refresh();
  };
  const fillUnsupported = (result) => {
    const retry = result.recheckable
      ? el("button", {
          type: "button",
          class: "mp-chip",
          id: "mm-recheck",
          text: "もう一度確かめる",
          onclick: async () => {
            const capability = await import("./movieCapability.js");
            capability.forgetMovieCheck(storage ?? undefined);
            runCheck();
          },
        })
      : null;
    body.replaceChildren(
      ...[
        el("p", { class: "mm-unsupported", id: "mm-unsupported", role: "status", text: "この端末では動画の書き出しは使えません。写真と動画の再生・スライドショーは使えます。" }),
        // 【v450 movie】代わりに使える［スライドショーで見る］を先に、理由はその下に小さく
        el("div", { class: "mm-buttons" }, el("button", { type: "button", class: "mp-chip mm-main", id: "mm-slideshow", text: "▶ スライドショーで見る", onclick: openSlideshow })),
        result.reason ? el("p", { class: "mp-note", id: "mm-unsupported-reason", text: `理由：${result.reason}` }) : null,
        // 【v450 movie】［閉じる］は上（見出しの横）にあるので、ここには出さない（同じボタンが2つ並んでいた）
        retry ? el("div", { class: "mm-buttons mm-sub-buttons" }, retry) : null,
      ].filter(Boolean),
    );
  };
  const runCheck = async () => {
    body.replaceChildren(checkStatus);
    checkStatus.textContent = "この端末で動画を書き出せるか確かめています…";
    let result;
    try {
      const check =
        checkMovie ??
        (async (opts) => (await import("./movieCapability.js")).preflightMovieExport(opts));
      result = await check({
        env,
        storage: storage ?? undefined,
        size: SIZE,
        hasVideo: null,
        onStatus: (engine, info) => {
          // 【v448 photo4】なぜ今確かめるのか（初めて・ブラウザの更新・前回の書き出しの失敗など）を1文で
          checkStatus.textContent = "この端末で正しく作れるかを、短い試しの動画で確かめています（数秒。写真・動画は使いません）…";
          import("./movieCapability.js").then((module) => {
            if (module.checkStatusText && checkStatus.isConnected) checkStatus.textContent = module.checkStatusText(info ?? {});
          }).catch(() => {});
        },
      });
    } catch (error) {
      console.warn("動画の書き出しの判定に失敗しました", error);
      result = { ok: false, reason: "確かめる途中で失敗しました。", recheckable: true };
    }
    if (!overlay.isConnected) return;
    preflight = result;
    if (!result.ok) {
      fillUnsupported(result);
      return;
    }
    usable = result.photoOnly ? allUsable.filter((item) => item.kind !== "video") : allUsable;
    if (usable.length === 0 && allUsable.length > 0) {
      fillUnsupported({ ...result, reason: "この端末では写真だけの動画なら作れますが、選んだものは動画だけでした（動画をつなぐと、コマが抜けることがあるため）。" });
      return;
    }
    rebuildPickList();
    fillEditor();
  };
  const overlay = el(
    "div",
    { class: "modal-overlay mm-movie", id: "mm-movie", role: "dialog", "aria-modal": "true", "aria-label": "思い出動画を作る（試験中）" },
    el("div", { class: "mm-card" }, el("div", { class: "mp-sheet-head" }, el("b", { text: "思い出動画を作る（試験中）" }), closeButton), body),
  );
  const close = () => {
    if (!overlay.isConnected) return;
    overlay.remove(); // 作っている途中なら、画面から外れたことでやめる（photoStudioMovieExport の決まり）
    document.removeEventListener("keydown", onKey);
    if (openPanel === handle) openPanel = null;
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key === "Escape" && !document.querySelector(".mp-player")) close();
  };
  closeButton.addEventListener("click", close);
  document.addEventListener("keydown", onKey);
  document.body.append(overlay);
  runCheck();
  const handle = { close, element: overlay, getOptions: () => ({ ...options }), getPlan: currentPlan };
  openPanel = handle;
  return handle;
}
