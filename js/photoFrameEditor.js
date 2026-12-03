// 写真フレームの「編集の画面」（2026-12-03新設・推しフォトスタジオ／聖地巡礼の共通部品）。
//
// 最初に見えるのは「写真（大きなプレビュー）・フレーム（下に横に並んだ見本）・保存（呼んだ側のボタン）」だけ。
// 細かい設定（比率・色・フチ・余白・文字・写真の位置と大きさ）は［もっと調整］を開いたときだけ出す。
// 元の写真は変えない（設定だけを変える）。取り消し・やり直しは設定の写しで行う。
// 写真の位置を指で動かすのは［指で動かす］を押したときだけ（ふだんは画面のスクロールを邪魔しない。touch-action）。
// companion（参考の場面）を渡したときは「並べて見る」ができる。並べた絵は画面で見るだけで、書き出し・保存には使わない。
import {
  FRAMES,
  RATIOS,
  TEXT_POSITIONS,
  TITLE_MAX_LENGTH,
  SUB_MAX_LENGTH,
  ZOOM_MAX,
  defaultFrameSettings,
  switchFrame,
  sanitizeFrameSettings,
  sameSettings,
  createEditHistory,
  computeFrameLayout,
  placePhoto,
  coverZoom,
  frameById,
  defaultCollageSettings,
  computeCollageLayout,
  templatesFor,
  collageTemplate,
  placeInCell,
  containZoomInCell,
  cellAt,
  COLLAGE_ZOOM_MIN,
} from "./photoFrameModel.js";
import { renderFramePreview, scaledImage, exportFramedImage, loadFrameFonts, renderCollagePreview, exportCollageImage, renderFrameLayer, slotRadius } from "./photoFrameRender.js";
import { h, put, photoPickButton, lineIcon, ICONS } from "./photoDom.js";

export const COLOR_SWATCHES = ["#ff6fa3", "#ffb3d1", "#c56bff", "#9d6fe0", "#7dd3f0", "#c9a063", "#ff9b3d", "#ff5c5c", "#ffffff", "#222222"];
export const BG_SWATCHES = ["", "#ffffff", "#fff4f8", "#ffe1ee", "#f3ecff", "#e8f6ff", "#fffaf4", "#1c1a1f", "#170b2e", "#000000"];
const BORDER_LABELS = ["なし", "細い", "ふつう", "太い", "とても太い"];
const SPACE_LABELS = ["なし", "せまい", "ふつう", "広い", "とても広い"];

function todayText() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function segment(label, options, current, onPick, { id = "", disabled = () => false } = {}) {
  const group = h("div", { class: "pfe-seg", role: "radiogroup", "aria-label": label, id: id || null });
  options.forEach((option) => {
    const selected = option.id === current;
    group.append(
      h("button", {
        type: "button",
        class: "pfe-seg-button",
        role: "radio",
        "aria-checked": selected ? "true" : "false",
        disabled: disabled(option.id),
        dataset: { value: String(option.id) },
        text: option.label,
        onclick: () => onPick(option.id),
      }),
    );
  });
  return group;
}

function swatches(label, colors, current, onPick, { autoLabel = "自動", id = "" } = {}) {
  const group = h("div", { class: "pfe-swatches", role: "radiogroup", "aria-label": label, id: id || null });
  colors.forEach((color) => {
    group.append(
      h("button", {
        type: "button",
        class: `pfe-swatch${color === "" ? " pfe-swatch--auto" : ""}`,
        role: "radio",
        "aria-checked": color === current ? "true" : "false",
        "aria-label": color === "" ? autoLabel : color,
        style: color ? `--swatch:${color}` : null,
        dataset: { value: color },
        text: color === "" ? autoLabel : "",
        onclick: () => onPick(color),
      }),
    );
  });
  return group;
}

// photo：{ source, width, height }（長い辺 2048px までの、撮影データを消した写真を読み込んだもの）。
// options：settings（前の設定。編集し直すとき）・companion（参考の場面。画面で見るだけ）・onChangePhoto(file)（［写真を変える］）・
//   actions（下に並べるボタンの要素。呼んだ側が作る）・date（文字の日付の初めの値）・idPrefix
//   【第2段階】photos（2〜4枚の写真の配列：コラージュ）・video（<video> 要素：動くフォトカード。photo には動画の1コマ〈ポスター〉を渡す）
export function createFrameEditor(photo, options = {}) {
  const collageMode = Array.isArray(options.photos) && options.photos.length >= 2;
  const videoMode = Boolean(options.video) && !collageMode;
  const initial = options.settings
    ? sanitizeFrameSettings(options.settings)
    : collageMode
      ? defaultCollageSettings(options.photos.length, "simple", { date: options.date ?? todayText() })
      : defaultFrameSettings("simple", { date: options.date ?? todayText() });
  if (!initial.text.date && !options.settings) initial.text.date = options.date ?? todayText();
  const history = createEditHistory(initial);
  const state = {
    photo,
    preview: collageMode ? null : scaledImage(photo, 1400),
    small: collageMode ? null : scaledImage(photo, 320),
    photos: collageMode ? options.photos : null,
    previews: collageMode ? options.photos.map((item) => scaledImage(item, 900)) : null,
    smalls: collageMode ? options.photos.map((item) => scaledImage(item, 200)) : null,
    selectedCell: 0,
    savedSettings: initial,
    showMore: false,
    panMode: false,
    pairView: Boolean(options.companion),
    companionSmall: options.companion ? scaledImage(options.companion, 1000) : null,
    renderQueued: false,
    thumbsQueued: false,
    destroyed: false,
    members: null,
  };
  const prefix = options.idPrefix ?? "pfe";

  const canvas = h("canvas", { class: "pfe-canvas", id: `${prefix}-canvas`, role: "img", "aria-label": "フレームを付けた写真のプレビュー" });
  // data-floating-back-avoid：浮く［戻る］（js/floatingBack.js）が写真にかかる間は出さない（写真を隠さない・指の操作の邪魔をしない）
  // 動くフォトカード：背景の canvas（写真の下）→ 動画 → 前景の canvas（飾り・文字）の3枚を重ねる。動画そのものは加工しない
  const fgCanvas = videoMode ? h("canvas", { class: "pfe-canvas-front", id: `${prefix}-front`, "aria-hidden": "true" }) : null;
  const videoBox = videoMode ? h("div", { class: "pfe-video-box", id: `${prefix}-video-box` }, options.video) : null;
  const canvasWrap = h("div", { class: "pfe-canvas-wrap" }, canvas, videoBox, fgCanvas);
  const stage = h("div", { class: `pfe-stage${videoMode ? " pfe-stage--video" : ""}`, id: `${prefix}-stage`, "data-floating-back-avoid": true }, canvasWrap);
  const pairNote = h("p", {
    class: "pfe-pair-note",
    id: `${prefix}-pair-note`,
    text: "並べた画面を残したいときは、スマホのスクリーンショットで。参考の画像はアプリでは保存・書き出しをしません（ほかの人の写真や番組の画面には権利があるため）。",
  });
  const undoButton = h("button", { type: "button", class: "pfe-tool pfe-tool--icon", id: `${prefix}-undo`, "aria-label": "1つ戻す", title: "1つ戻す", onclick: () => undo() }, lineIcon(ICONS.undoShort), h("span", { text: "戻す" }));
  const redoButton = h("button", { type: "button", class: "pfe-tool pfe-tool--icon", id: `${prefix}-redo`, "aria-label": "やり直す", title: "やり直す", onclick: () => redo() }, lineIcon(ICONS.redo), h("span", { text: "やり直す" }));
  const moreButton = h(
    "button",
    { type: "button", class: "pfe-tool pfe-tool--more", id: `${prefix}-more-toggle`, "aria-expanded": "false", "aria-controls": `${prefix}-more`, onclick: () => toggleMore() },
    lineIcon(ICONS.sliders),
    h("span", { text: "もっと調整" }),
  );
  const changePhoto = options.onChangePhoto
    ? photoPickButton("写真を変える", { className: "pfe-tool", id: `${prefix}-change-photo`, icon: lineIcon(ICONS.photo), onFile: (file) => options.onChangePhoto(file) })
    : null;
  const pairToggle = options.companion
    ? h("button", {
        type: "button",
        class: "pfe-tool pfe-tool--pair",
        id: `${prefix}-pair-toggle`,
        "aria-pressed": "true",
        text: "参考と並べて見る",
        onclick: () => {
          state.pairView = !state.pairView;
          pairToggle.setAttribute("aria-pressed", state.pairView ? "true" : "false");
          pairNote.hidden = !state.pairView;
          queueRender();
        },
      })
    : null;
  const toolbar = h("div", { class: "pfe-toolbar" }, h("div", { class: "pfe-toolbar-group" }, undoButton, redoButton), h("div", { class: "pfe-toolbar-group" }, pairToggle, changePhoto, moreButton));
  // コラージュ：並べ方・マスの写真の入れかえ
  const templateList = collageMode ? h("div", { class: "pfe-seg pfe-templates", role: "radiogroup", "aria-label": "並べ方", id: `${prefix}-templates` }) : null;
  const cellNote = collageMode ? h("p", { class: "pfe-note", id: `${prefix}-cell-note` }) : null;
  const cellControls = collageMode
    ? h(
        "div",
        { class: "pfe-row pfe-cell-controls" },
        h("button", { type: "button", class: "pfe-chip", id: `${prefix}-swap-prev`, text: "◀ 前と入れかえ", onclick: () => swapCell(-1) }),
        h("button", { type: "button", class: "pfe-chip", id: `${prefix}-swap-next`, text: "次と入れかえ ▶", onclick: () => swapCell(1) }),
      )
    : null;
  const collageBlock = collageMode ? h("div", { class: "pfe-collage" }, h("p", { class: "pfe-step-label", text: "並べ方" }), templateList, cellNote, cellControls) : null;
  const frameList = h("div", { class: "pfe-frames", role: "radiogroup", "aria-label": "フレームを選ぶ", id: `${prefix}-frames` });
  const frameButtons = FRAMES.map((frame) => {
    const thumb = h("canvas", { class: "pfe-frame-thumb", "aria-hidden": "true" });
    const button = h(
      "button",
      { type: "button", class: "pfe-frame", role: "radio", "aria-checked": "false", dataset: { frame: frame.id }, onclick: () => pickFrame(frame.id) },
      h("span", { class: "pfe-frame-box" }, thumb),
      h("span", { class: "pfe-frame-label", text: frame.label }),
    );
    frameList.append(button);
    return { frame, button, thumb };
  });
  const more = h("div", { class: "pfe-more", id: `${prefix}-more`, hidden: true });
  const actions = h("div", { class: "pfe-actions", id: `${prefix}-actions` });
  if (options.actions) put(actions, options.actions);
  const root = h("div", { class: `pfe${collageMode ? " pfe--collage" : ""}${videoMode ? " pfe--video" : ""}`, id: prefix }, stage, options.companion ? pairNote : null, toolbar, collageBlock, h("p", { class: "pfe-step-label", text: "フレームを選ぶ" }), frameList, more, actions);

  // ---- 変更 ----
  function current() {
    return history.current;
  }
  function apply(next, merge = "") {
    if (history.push(next, { merge })) {
      afterChange();
      return true;
    }
    return false;
  }
  function afterChange({ rebuildMore = false } = {}) {
    queueRender();
    queueThumbs();
    updateToolbar();
    if (rebuildMore || state.showMore) refreshMore(rebuildMore);
    options.onChange?.(current());
  }
  function undo() {
    if (history.undo()) afterChange({ rebuildMore: true });
  }
  function redo() {
    if (history.redo()) afterChange({ rebuildMore: true });
  }
  function pickFrame(frameId) {
    if (current().frameId === frameId) return;
    apply(switchFrame(current(), frameId));
    if (state.showMore) refreshMore(true);
  }
  function update(mutator, merge = "") {
    const next = JSON.parse(JSON.stringify(current()));
    mutator(next);
    return apply(next, merge);
  }

  // ---- 描く ----
  function queueRender() {
    if (state.renderQueued || state.destroyed) return;
    state.renderQueued = true;
    const run = () => {
      state.renderQueued = false;
      if (state.destroyed) return;
      renderPreviewNow();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 0);
  }
  function renderPreviewNow() {
    const companion = state.pairView && state.companionSmall ? state.companionSmall : null;
    if (collageMode) {
      renderCollagePreview(canvas, current(), state.previews, { maxLong: 1400, selected: state.selectedCell });
      updateCollageControls();
    } else if (videoMode) {
      renderVideoCard();
    } else renderFramePreview(canvas, current(), state.preview, { maxLong: 1400, companion });
    canvas.dataset.frame = current().frameId;
    canvas.dataset.pair = companion ? "1" : "0";
    stage.classList.toggle("is-landscape", canvas.width > canvas.height);
  }
  // 動くフォトカード：背景と前景を描き、動画を写真の窓の位置に置く（位置と大きさは％なので、画面の幅が変わってもずれない）
  function renderVideoCard() {
    const s = current();
    const media = { ...state.preview, poster: state.preview.source };
    const layout = renderFrameLayer(canvas, s, media, "back", { maxLong: 1400 });
    renderFrameLayer(fgCanvas, s, media, "front", { maxLong: 1400 });
    const slot = layout.slot;
    const place = placePhoto(slot, media, s.crop);
    const pct = (value, total) => `${(value / total) * 100}%`;
    Object.assign(videoBox.style, { left: pct(slot.x, layout.width), top: pct(slot.y, layout.height), width: pct(slot.w, layout.width), height: pct(slot.h, layout.height) });
    videoBox.style.borderRadius = `${(slotRadius(s.frameId, layout.u) / slot.w) * 100}% / ${(slotRadius(s.frameId, layout.u) / slot.h) * 100}%`;
    Object.assign(options.video.style, { left: pct(place.x - slot.x, slot.w), top: pct(place.y - slot.y, slot.h), width: pct(place.w, slot.w), height: pct(place.h, slot.h) });
  }
  function queueThumbs() {
    if (state.thumbsQueued || state.destroyed) return;
    state.thumbsQueued = true;
    setTimeout(() => {
      state.thumbsQueued = false;
      if (state.destroyed) return;
      renderThumbs();
    }, 120);
  }
  function renderThumbs() {
    const s = current();
    frameButtons.forEach(({ frame, button, thumb }) => {
      const selected = frame.id === s.frameId;
      button.setAttribute("aria-checked", selected ? "true" : "false");
      const settings = selected ? s : switchFrame(s, frame.id);
      if (collageMode) renderCollagePreview(thumb, settings, state.smalls, { maxLong: 168 });
      else renderFramePreview(thumb, settings, state.small, { maxLong: 168 });
    });
  }

  // ---- コラージュ：並べ方・マスを選ぶ・入れかえ ----
  function updateCollageControls() {
    const s = current();
    const layout = computeCollageLayout(s);
    if (state.selectedCell >= layout.cells.length) state.selectedCell = 0;
    templateList.replaceChildren(
      ...templatesFor(state.photos.length).map((template) =>
        h("button", {
          type: "button",
          class: "pfe-seg-button",
          role: "radio",
          "aria-checked": template.id === s.collage.template ? "true" : "false",
          dataset: { value: template.id },
          text: template.label,
          onclick: () => update((next) => (next.collage.template = template.id)),
        }),
      ),
    );
    const used = layout.cells.length;
    cellNote.textContent = `プレビューのマスを押して選ぶと、写真の入れかえ・位置の調整ができます（いま ${state.selectedCell + 1} 番目のマス）。${used < state.photos.length ? `この並べ方で使うのは ${used} 枚です。` : ""}`;
    cellControls.querySelector(`#${prefix}-swap-prev`).disabled = state.selectedCell <= 0;
    cellControls.querySelector(`#${prefix}-swap-next`).disabled = state.selectedCell >= state.photos.length - 1;
  }
  function selectedPhotoIndex() {
    return current().collage.order[state.selectedCell] ?? 0;
  }
  function selectCell(index) {
    if (index === state.selectedCell || index < 0) return;
    state.selectedCell = index;
    queueRender();
    if (state.showMore) refreshMore(true);
  }
  function swapCell(direction) {
    const target = state.selectedCell + direction;
    if (target < 0 || target >= current().collage.order.length) return;
    update((next) => {
      const order = next.collage.order;
      [order[state.selectedCell], order[target]] = [order[target], order[state.selectedCell]];
    });
    state.selectedCell = target;
    queueRender();
  }
  // 選んでいる写真の位置（コラージュはマスごと、1枚のときは写真の位置）
  function getCrop(s = current()) {
    return collageMode ? s.collage.crops[s.collage.order[state.selectedCell] ?? 0] : s.crop;
  }
  function setCrop(next, crop) {
    if (collageMode) next.collage.crops[next.collage.order[state.selectedCell] ?? 0] = { ...getCrop(next), ...crop };
    else next.crop = { ...next.crop, ...crop };
  }
  function updateToolbar() {
    undoButton.disabled = !history.canUndo();
    redoButton.disabled = !history.canRedo();
    root.dataset.dirty = isDirty() ? "1" : "0";
  }

  // ---- もっと調整 ----
  function toggleMore(force) {
    state.showMore = typeof force === "boolean" ? force : !state.showMore;
    more.hidden = !state.showMore;
    moreButton.setAttribute("aria-expanded", state.showMore ? "true" : "false");
    root.classList.toggle("is-adjusting", state.showMore);
    if (state.showMore) refreshMore(true);
    else setPanMode(false);
  }

  function section(title, ...children) {
    return h("section", { class: "pfe-section" }, h("h3", { class: "pfe-section-title", text: title }), ...children);
  }

  function refreshMore(rebuild = true) {
    if (!state.showMore) return;
    if (!rebuild) {
      // 入力中の欄（文字）は作り直さない：ボタンの選ばれた印だけを直す
      more.querySelectorAll("[role=radiogroup]").forEach((group) => syncRadioGroup(group));
      updateZoomInput();
      const orientation = more.querySelector(`#${prefix}-orientation`);
      if (orientation) {
        orientation.disabled = current().ratio === "original" || current().ratio === "1:1";
        orientation.textContent = current().landscape ? "縦長にする" : "横長にする";
      }
      return;
    }
    const s = current();
    const frame = frameById(s.frameId);
    const decorated = s.frameId !== "simple";
    const ratioRow = h(
      "div",
      { class: "pfe-row" },
      segment("比率", collageMode ? RATIOS.map((ratio) => (ratio.id === "original" ? { ...ratio, label: "おまかせ" } : ratio)) : RATIOS, s.ratio, (ratio) => update((next) => (next.ratio = ratio)), { id: `${prefix}-ratio` }),
      h("button", {
        type: "button",
        class: "pfe-chip",
        id: `${prefix}-orientation`,
        disabled: s.ratio === "original" || s.ratio === "1:1",
        hidden: collageMode && s.ratio === "original",
        text: s.landscape ? "縦長にする" : "横長にする",
        onclick: () => update((next) => (next.landscape = !next.landscape)),
      }),
    );
    const colorSection = section(
      s.frameId === "oshi" ? "推しの色" : s.frameId === "simple" ? "フチの色" : "飾りの色",
      swatches("色", COLOR_SWATCHES, s.color, (color) => update((next) => { next.color = color; next.memberId = ""; }), { id: `${prefix}-color` }),
      h(
        "div",
        { class: "pfe-row" },
        h("label", { class: "pfe-color-input" }, "好きな色", h("input", { type: "color", value: s.color, id: `${prefix}-color-custom`, oninput: (event) => update((next) => { next.color = event.target.value; next.memberId = ""; }, "color-custom") })),
        memberSelect(s),
      ),
    );
    const bgSection = section("背景の色", swatches("背景の色", BG_SWATCHES, s.bg, (bg) => update((next) => (next.bg = bg)), { id: `${prefix}-bg`, autoLabel: "自動" }));
    const borderSection = section(
      "フチの太さ・余白",
      h("p", { class: "pfe-mini-label", text: "フチの太さ" }),
      segment("フチの太さ", BORDER_LABELS.map((label, index) => ({ id: index, label })), s.border, (value) => update((next) => (next.border = value)), { id: `${prefix}-border` }),
      h("p", { class: "pfe-mini-label", text: decorated ? "余白（飾りのあるフレームは「なし」にできません）" : "余白" }),
      segment("余白", SPACE_LABELS.map((label, index) => ({ id: index, label })), s.space, (value) => update((next) => (next.space = value)), { id: `${prefix}-space`, disabled: (value) => decorated && value === 0 }),
    );
    const textInputs = h(
      "div",
      { class: "pfe-text-fields", hidden: !s.text.show },
      h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), h("input", { type: "text", id: `${prefix}-text-title`, maxlength: TITLE_MAX_LENGTH, value: s.text.title, placeholder: "例：ライブに行った日", oninput: (event) => update((next) => (next.text.title = event.target.value), "title") })),
      h("label", { class: "pfe-field" }, h("span", { text: "日付" }), h("input", { type: "date", id: `${prefix}-text-date`, value: s.text.date, onchange: (event) => update((next) => (next.text.date = event.target.value), "date") })),
      h("label", { class: "pfe-field" }, h("span", { text: "場所・ひとこと" }), h("input", { type: "text", id: `${prefix}-text-sub`, maxlength: SUB_MAX_LENGTH, value: s.text.sub, placeholder: "例：会場の名前・推しの名前", oninput: (event) => update((next) => (next.text.sub = event.target.value), "sub") })),
      h("p", { class: "pfe-mini-label", text: "文字の位置" }),
      segment("文字の位置", TEXT_POSITIONS, s.text.pos, (pos) => update((next) => (next.text.pos = pos)), { id: `${prefix}-text-pos`, disabled: (pos) => s.frameId === "card" && pos !== "bottom" }),
    );
    const textSection = section(
      "文字",
      h(
        "label",
        { class: "pfe-check" },
        h("input", {
          type: "checkbox",
          id: `${prefix}-text-show`,
          checked: s.text.show,
          onchange: (event) => {
            update((next) => (next.text.show = event.target.checked));
            textInputs.hidden = !event.target.checked;
          },
        }),
        h("span", { text: frame.id === "film" ? "文字と日付を入れる" : "文字を入れる" }),
      ),
      textInputs,
    );
    const zoomInput = h("input", {
      type: "range",
      min: collageMode ? String(COLLAGE_ZOOM_MIN) : "1",
      max: String(ZOOM_MAX),
      step: "0.01",
      value: String(getCrop(s).zoom),
      id: `${prefix}-zoom`,
      "aria-label": "写真の大きさ",
      oninput: (event) => {
        update((next) => setCrop(next, { zoom: Number(event.target.value) }), `zoom-${state.selectedCell}`);
        if (!videoMode && Number(event.target.value) > 1.001) setPanMode(true);
      },
    });
    const panButton = videoMode ? null : h("button", {
      type: "button",
      class: "pfe-chip",
      id: `${prefix}-pan-toggle`,
      "aria-pressed": state.panMode ? "true" : "false",
      text: state.panMode ? "指で動かす：オン" : "指で動かす",
      onclick: () => setPanMode(!state.panMode),
    });
    const cropSection = section(
      collageMode ? `選んだマス（${state.selectedCell + 1} 番目）の写真の位置・大きさ` : videoMode ? "動画の大きさ" : "写真の位置・大きさ",
      h("p", {
        class: "pfe-note",
        text: collageMode
          ? "コラージュのマスは、すき間が出ないよう初めはマスいっぱいです（はみ出た所は切れて見えます。元の写真は変わりません）。［全体を入れる］で全部を入れられます。"
          : videoMode
            ? "初めは動画の全部が入る大きさです。大きくすると、はみ出た所が見えなくなります（動画そのものは変わりません）。"
            : "初めは写真の全部が入る大きさです（勝手に切りません）。大きくすると、はみ出た所が切れます。",
      }),
      h("div", { class: "pfe-row pfe-row--zoom" }, h("span", { class: "pfe-mini-label", text: "大きさ" }), zoomInput),
      h(
        "div",
        { class: "pfe-row" },
        h("button", {
          type: "button",
          class: "pfe-chip",
          id: `${prefix}-fit-all`,
          text: "全体を入れる",
          onclick: () => {
            if (collageMode) {
              const cell = computeCollageLayout(current()).cells[state.selectedCell];
              update((next) => setCrop(next, { zoom: Math.round(containZoomInCell(cell.inner ?? cell, state.photos[selectedPhotoIndex()]) * 1000) / 1000, cx: 0.5, cy: 0.5 }));
            } else update((next) => (next.crop = { zoom: 1, cx: 0.5, cy: 0.5 }));
          },
        }),
        h("button", {
          type: "button",
          class: "pfe-chip",
          id: `${prefix}-fill`,
          text: "すき間なく埋める",
          onclick: () => {
            if (collageMode) update((next) => setCrop(next, { zoom: 1 }));
            else {
              const layout = computeFrameLayout(current(), state.photo);
              update((next) => (next.crop = { zoom: Math.round(coverZoom(layout.slot, state.photo) * 1000) / 1000, cx: next.crop.cx, cy: next.crop.cy }));
            }
            if (!videoMode) setPanMode(true);
          },
        }),
        h("button", { type: "button", class: "pfe-chip", text: "真ん中へ", onclick: () => update((next) => setCrop(next, { cx: 0.5, cy: 0.5 })) }),
        panButton,
      ),
      h("p", { class: "pfe-note pfe-pan-hint", hidden: !state.panMode, text: "プレビューの写真を指でなぞると動かせます（2本の指で大きさも変えられます）。" }),
    );
    more.replaceChildren(section("比率・向き", ratioRow), colorSection, bgSection, borderSection, textSection, cropSection);
    updateZoomInput();
  }

  function syncRadioGroup(group) {
    const s = current();
    const id = group.id.replace(`${prefix}-`, "");
    const value = { ratio: s.ratio, color: s.color, bg: s.bg, border: String(s.border), space: String(s.space), "text-pos": s.text.pos }[id];
    if (value === undefined) return;
    group.querySelectorAll("[role=radio]").forEach((button) => button.setAttribute("aria-checked", button.dataset.value === value ? "true" : "false"));
  }
  function updateZoomInput() {
    const input = more.querySelector(`#${prefix}-zoom`);
    if (input && document.activeElement !== input) input.value = String(getCrop().zoom);
  }

  function memberSelect(s) {
    const select = h("select", { class: "pfe-select", id: `${prefix}-member`, "aria-label": "メンバーの色を使う" }, h("option", { value: "", text: "メンバーの色を使う" }));
    const fill = (members) => {
      members.forEach((member) => select.append(h("option", { value: member.id, text: `${member.name}（${member.memberColor.name}）`, selected: member.id === s.memberId })));
      select.value = s.memberId || "";
    };
    if (state.members) fill(state.members);
    else
      import("./data/members.js")
        .then((module) => {
          state.members = module.MEMBERS.filter((member) => member.status === module.MEMBER_STATUS.ACTIVE && member.memberColor?.hex);
          fill(state.members);
        })
        .catch(() => (select.disabled = true));
    select.addEventListener("change", () => {
      const member = state.members?.find((item) => item.id === select.value);
      if (!member) return;
      update((next) => {
        next.color = member.memberColor.hex.toLowerCase();
        next.memberId = member.id;
        // 推しカラーのフレームで、文字がまだ空なら、名前を入れる（あとで消せる・戻せる）
        if (next.frameId === "oshi" && !next.text.title) {
          next.text.title = member.name;
          next.text.show = true;
        }
      });
      refreshMore(true);
    });
    return select;
  }

  // ---- 写真を指で動かす（オンのときだけ。touch-action: none で、ページのスクロールと取り合わない） ----
  const pointers = new Map();
  let gesture = null;
  let gestureCount = 0;
  function setPanMode(on) {
    state.panMode = Boolean(on);
    stage.classList.toggle("is-panning", state.panMode);
    const button = more.querySelector(`#${prefix}-pan-toggle`);
    if (button) {
      button.setAttribute("aria-pressed", state.panMode ? "true" : "false");
      button.textContent = state.panMode ? "指で動かす：オン" : "指で動かす";
    }
    const hint = more.querySelector(".pfe-pan-hint");
    if (hint) hint.hidden = !state.panMode;
  }
  function photoScreenSize() {
    if (collageMode) {
      const layout = computeCollageLayout(current());
      const cell = layout.cells[state.selectedCell];
      const place = placeInCell(cell.inner ?? cell, state.photos[selectedPhotoIndex()], getCrop());
      const scale = canvas.getBoundingClientRect().width / layout.width;
      return { w: place.w * scale, h: place.h * scale };
    }
    const layout = computeFrameLayout(current(), state.photo);
    const place = placePhoto(layout.slot, state.photo, current().crop);
    const scale = canvas.getBoundingClientRect().width / layout.width;
    return { w: place.w * scale, h: place.h * scale };
  }
  // コラージュ：プレビューのマスを押すと、そのマスを選ぶ
  function cellFromEvent(event) {
    const layout = computeCollageLayout(current());
    const rect = canvas.getBoundingClientRect();
    return cellAt(layout, ((event.clientX - rect.left) / rect.width) * layout.width, ((event.clientY - rect.top) / rect.height) * layout.height);
  }
  if (collageMode) canvas.addEventListener("click", (event) => selectCell(cellFromEvent(event)));
  canvas.addEventListener("pointerdown", (event) => {
    if (collageMode) {
      const index = cellFromEvent(event);
      if (index >= 0 && index !== state.selectedCell) selectCell(index);
    }
    if (videoMode || !state.panMode || (state.pairView && options.companion)) return;
    canvas.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gestureCount += 1;
    gesture = { id: `pan-${gestureCount}`, start: JSON.parse(JSON.stringify(getCrop())), points: new Map([...pointers].map(([key, value]) => [key, { ...value }])) };
    event.preventDefault();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!gesture || !pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const ids = [...pointers.keys()];
    const size = photoScreenSize();
    const start = gesture.start;
    if (ids.length >= 2 && gesture.points.size >= 2) {
      const [a, b] = ids;
      const before = gesture.points;
      const d0 = Math.hypot(before.get(a).x - before.get(b).x, before.get(a).y - before.get(b).y);
      const d1 = Math.hypot(pointers.get(a).x - pointers.get(b).x, pointers.get(a).y - pointers.get(b).y);
      if (d0 > 10) update((next) => setCrop(next, { zoom: Math.min(ZOOM_MAX, Math.max(collageMode ? COLLAGE_ZOOM_MIN : 1, start.zoom * (d1 / d0))) }), gesture.id);
    } else {
      const origin = gesture.points.get(event.pointerId);
      if (!origin) return;
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      update((next) => {
        const cx = Math.min(1, Math.max(0, start.cx - dx / Math.max(1, size.w)));
        const cy = Math.min(1, Math.max(0, start.cy - dy / Math.max(1, size.h)));
        // 動かせない所まで行った値は、計算した位置にそろえる（次に動かしたとき、すぐ動くように）
        if (collageMode) {
          const cell = computeCollageLayout(next).cells[state.selectedCell];
          const place = placeInCell(cell.inner ?? cell, state.photos[selectedPhotoIndex()], { ...getCrop(next), cx, cy });
          setCrop(next, { cx: place.cx, cy: place.cy });
        } else {
          const layout = computeFrameLayout({ ...next, crop: { ...next.crop, cx, cy } }, state.photo);
          const place = placePhoto(layout.slot, state.photo, { ...next.crop, cx, cy });
          next.crop.cx = place.cx;
          next.crop.cy = place.cy;
        }
      }, gesture.id);
    }
  });
  const endPointer = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size === 0) gesture = null;
    else if (gesture) gesture = { ...gesture, start: JSON.parse(JSON.stringify(getCrop())), points: new Map([...pointers].map(([key, value]) => [key, { ...value }])) };
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  // ---- 外から使うこと ----
  function isDirty() {
    return !sameSettings(current(), state.savedSettings);
  }
  const api = {
    element: root,
    actions,
    getSettings: () => sanitizeFrameSettings(current()),
    isDirty,
    // 保存したら、今の設定を「保存した設定」にする（［戻る］で確かめなくてよくなる）
    markSaved() {
      state.savedSettings = sanitizeFrameSettings(current());
      updateToolbar();
    },
    // 写真を変える（設定はそのまま。写真の位置だけ真ん中に戻す）
    setPhoto(nextPhoto) {
      state.preview.release?.();
      state.small.release?.();
      state.photo = nextPhoto;
      state.preview = scaledImage(nextPhoto, 1400);
      state.small = scaledImage(nextPhoto, 320);
      history.push({ ...current(), crop: { zoom: 1, cx: 0.5, cy: 0.5 } });
      afterChange({ rebuildMore: true });
      renderPreviewNow();
    },
    getPhoto: () => state.photo,
    setSettings(settings) {
      apply(settings);
      refreshMore(true);
    },
    canUndo: () => history.canUndo(),
    undo,
    redo,
    toggleMore,
    setPanMode,
    // 書き出す（自分の写真だけ。参考の場面は入れない）
    exportImage(format = "jpeg") {
      if (collageMode) return exportCollageImage(state.photos, current(), { format });
      return exportFramedImage(state.photo, current(), { format });
    },
    isCollage: () => collageMode,
    getSelectedCell: () => state.selectedCell,
    selectCell,
    destroy() {
      state.destroyed = true;
      state.preview?.release?.();
      state.small?.release?.();
      state.previews?.forEach((item) => item.release?.());
      state.smalls?.forEach((item) => item.release?.());
      state.companionSmall?.release?.();
      try {
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        // そのまま
      }
    },
    renderNowForTest() {
      renderPreviewNow();
      renderThumbs();
    },
  };
  renderPreviewNow();
  renderThumbs();
  updateToolbar();
  loadFrameFonts().then(() => {
    if (!state.destroyed) {
      renderPreviewNow();
      queueThumbs();
    }
  });
  return api;
}
