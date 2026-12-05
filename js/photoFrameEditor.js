// 写真フレームの「編集の画面」（2026-12-03新設・推しフォトスタジオ／聖地巡礼の共通部品）。
//
// 最初に見えるのは「写真（大きなプレビュー）・デザイン（下に横に並んだ見本）・保存（呼んだ側のボタン）」だけ。
// 【v437】・デザインの並び・印（おすすめ・前回）は呼んだ側が designs で渡せる（無ければ全部を決まった順で）
//        ・文字（公演名・場所・日付・メモ）は［公演・日付を入れる］などのボタン（文字の欄）を押したときだけ出す（空のままでも完成）
//        ・比率（用途で選ぶ）・色・フチ・余白・文字の位置・写真の位置と大きさは［もっと調整］の中。［最初に戻す］もここ
//        ・プレビューを押すと、押した所に合わせて文字の欄か「写真の位置・大きさ」を開く
// 元の写真は変えない（設定だけを変える）。取り消し・やり直しは設定の写しで行う。
// 写真の位置を指で動かすのは［指で動かす］を押したときだけ（ふだんは画面のスクロールを邪魔しない。touch-action）。
// companion（参考の場面）を渡したときは「並べて見る」ができる。並べた絵は画面で見るだけで、書き出し・保存には使わない。
import {
  FRAMES,
  RATIOS,
  TEXT_POSITIONS,
  TITLE_MAX_LENGTH,
  SUB_MAX_LENGTH,
  PLACE_MAX_LENGTH,
  MEMBER_TEXT_MAX_LENGTH,
  NOTE_MAX_LENGTH,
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
  isPurposeFrame,
  defaultCollageSettings,
  computeCollageLayout,
  templatesFor,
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

// 【v438 I-20】色のボタンの読み上げ名（画面には色だけが見える。読み上げでは「#ff6fa3」ではなく色の名前を言う）
export const SWATCH_COLOR_NAMES = {
  "#ff6fa3": "ピンク",
  "#ffb3d1": "うすいピンク",
  "#c56bff": "むらさき",
  "#9d6fe0": "すみれ色",
  "#7dd3f0": "水色",
  "#c9a063": "金色",
  "#ff9b3d": "オレンジ",
  "#ff5c5c": "赤",
  "#ffffff": "白",
  "#222222": "黒",
  "#fff4f8": "ほんのりピンク",
  "#ffe1ee": "うすいピンク",
  "#f3ecff": "うすいむらさき",
  "#e8f6ff": "うすい水色",
  "#fffaf4": "クリーム色",
  "#1c1a1f": "こい灰色",
  "#170b2e": "こいむらさき",
  "#000000": "黒",
};
export const swatchColorName = (color) => SWATCH_COLOR_NAMES[String(color ?? "").toLowerCase()] ?? "そのほかの色";

function swatches(label, colors, current, onPick, { autoLabel = "自動", id = "" } = {}) {
  const group = h("div", { class: "pfe-swatches", role: "radiogroup", "aria-label": label, id: id || null });
  colors.forEach((color) => {
    group.append(
      h("button", {
        type: "button",
        class: `pfe-swatch${color === "" ? " pfe-swatch--auto" : ""}`,
        role: "radio",
        "aria-checked": color === current ? "true" : "false",
        "aria-label": color === "" ? autoLabel : swatchColorName(color),
        style: color ? `--swatch:${color}` : null,
        dataset: { value: color },
        text: color === "" ? autoLabel : "",
        onclick: () => onPick(color),
      }),
    );
  });
  return group;
}


// 【v437】文字の欄に出す入力（デザインごと）。key は settings.text の名前（livePick・memberPick・show・pos は特別な欄）
// 入れなくても完成できる（空の欄は絵に出ない）。押したときだけ開く
const TEXT_FIELD_SPECS = {
  live: {
    toggle: "公演・日付を入れる",
    fields: [["livePick"], ["title", "公演名", "例：ツアーファイナル", TITLE_MAX_LENGTH], ["place", "会場", "例：〇〇アリーナ", PLACE_MAX_LENGTH], ["date", "参戦日"], ["memberPick", "推しメン"], ["note", "ひとこと・感想", "例：最高の一日！", NOTE_MAX_LENGTH]],
  },
  oshicard: {
    toggle: "推しメン・ひとことを入れる",
    fields: [["memberPick", "推しメン（複数・箱推しも）"], ["title", "タイトル", "例：生誕祭", TITLE_MAX_LENGTH], ["date", "日付"], ["note", "ひとこと", "例：ずっと大好き", NOTE_MAX_LENGTH]],
  },
  seichi: {
    toggle: "場所・日付を入れる",
    fields: [["title", "場所", "例：〇〇海岸", TITLE_MAX_LENGTH], ["sub", "関係する曲・MV・番組", "例：曲名・MV の名前", SUB_MAX_LENGTH], ["date", "訪問日"], ["note", "メモ", "例：同じ景色を見られた！", NOTE_MAX_LENGTH]],
  },
  goods: {
    toggle: "グッズ名・日付を入れる",
    fields: [["title", "グッズの名前", "例：アクリルスタンド", TITLE_MAX_LENGTH], ["sub", "公演・イベント", "例：ツアーの会場で", SUB_MAX_LENGTH], ["date", "買った日"], ["note", "メモ", "", NOTE_MAX_LENGTH]],
  },
  matome: {
    toggle: "タイトル・日付を入れる",
    fields: [["title", "タイトル", "例：今日の推し活", TITLE_MAX_LENGTH], ["date", "日付"], ["sub", "ひとこと", "例：ライブ → カフェ", SUB_MAX_LENGTH]],
  },
  classic: {
    toggle: "文字を入れる",
    fields: [["show"], ["title", "タイトル", "例：ライブに行った日", TITLE_MAX_LENGTH], ["date", "日付"], ["sub", "場所・ひとこと", "例：会場の名前・推しの名前", SUB_MAX_LENGTH], ["pos"]],
  },
};

export function textFieldSpec(frameId) {
  return TEXT_FIELD_SPECS[frameId] ?? TEXT_FIELD_SPECS.classic;
}

// 公演の一覧（js/data/liveHistory.js）。開いたときだけ読む。開催済みだけ・新しい順
let liveEventsPromise = null;
export function loadLiveEventsForPicker() {
  if (!liveEventsPromise) {
    liveEventsPromise = import("./data/liveHistory.js")
      .then((module) => module.LIVE_EVENTS.filter((event) => event.status === module.LIVE_STATUS.HELD).sort((a, b) => (a.startDate < b.startDate ? 1 : -1)))
      .catch(() => {
        liveEventsPromise = null;
        return [];
      });
  }
  return liveEventsPromise;
}

// その日にあった公演（会場の日付・開催の期間に入る）。参加したかどうかは記録しない（入れるかは利用者が決める）
export function liveEventsOnDate(events, date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return [];
  return events.filter((event) => (event.venues ?? []).some((venue) => venue.date === date) || (event.startDate <= date && date <= event.endDate));
}

// 現役メンバー（色のある人）。開いたときだけ読む
let membersPromise = null;
export function loadMembersForPicker() {
  if (!membersPromise) {
    membersPromise = import("./data/members.js")
      .then((module) =>
        module.MEMBERS.filter((member) => member.status === module.MEMBER_STATUS.ACTIVE && member.memberColor?.hex).map((member) => ({
          id: member.id,
          name: member.name,
          color: member.memberColor.hex.toLowerCase(),
          colorName: member.memberColor.name,
        })),
      )
      .catch(() => {
        membersPromise = null;
        return [];
      });
  }
  return membersPromise;
}

// メンバーを選んだときの設定（1人：その人の色・名前。2人以上：色の並び・名前をつなぐ。全員：箱推し）
export function applyMembersToSettings(settings, members, all = []) {
  const next = JSON.parse(JSON.stringify(settings));
  const picked = members.filter(Boolean);
  next.memberIds = picked.map((member) => member.id);
  next.memberId = picked[0]?.id ?? "";
  next.palette = picked.length >= 2 ? picked.map((member) => member.color) : [];
  if (picked[0]) next.color = picked[0].color;
  const everyone = all.length > 0 && picked.length === all.length;
  next.text.member = everyone ? "箱推し" : picked.map((member) => member.name).join("・").slice(0, MEMBER_TEXT_MAX_LENGTH);
  return next;
}

// 複数の写真を選ぶボタン（コラージュ）。同じ写真をもう一度選んでも動くよう、選んだらすぐ空にする
export function multiPhotoPickButton(text, id, onFiles, { className = "pfe-add-photos", accept = "image/*" } = {}) {
  const input = h("input", { type: "file", accept, multiple: true, class: "ps-file-input", id, "aria-label": text });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (files.length > 0) onFiles(files);
  });
  return h("label", { class: `${className} ps-file-button` }, lineIcon(ICONS.collage), h("span", { text }), input);
}

// photo：{ source, width, height }（長い辺 2048px までの、撮影データを消した写真を読み込んだもの）。
// options：settings（前の設定。編集し直すとき）・companion（参考の場面。画面で見るだけ）・onChangePhoto(file)（［写真を変える］）・
//   actions（下に並べるボタンの要素。呼んだ側が作る）・date（文字の日付の初めの値。"" なら日付なし）・idPrefix
//   【第2段階】photos（2〜4枚の写真の配列：コラージュ）・video（<video> 要素：動くフォトカード。photo には動画の1コマ〈ポスター〉を渡す）
//   【v437】designs（[{ frameId, badge }]：並べるデザインと印。無ければ全部）・onAddPhotos(files)（写真を足してコラージュにする）・
//          onReset()（［最初の設定に戻す］の設定を返す）・moreExtras（［最初に戻す］の横に足す要素）
export function createFrameEditor(photo, options = {}) {
  const collageMode = Array.isArray(options.photos) && options.photos.length >= 2;
  const videoMode = Boolean(options.video) && !collageMode;
  const initial = options.settings
    ? sanitizeFrameSettings(options.settings)
    : collageMode
      ? defaultCollageSettings(options.photos.length, "simple", { date: options.date ?? todayText() })
      : defaultFrameSettings("simple", { date: options.date ?? todayText() });
  if (!initial.text.date && !options.settings && options.date !== "") initial.text.date = options.date ?? todayText();
  const history = createEditHistory(initial);
  const state = {
    photo,
    preview: collageMode ? null : scaledImage(photo, 1400),
    small: collageMode ? null : scaledImage(photo, 360),
    photos: collageMode ? options.photos : null,
    previews: collageMode ? options.photos.map((item) => scaledImage(item, 900)) : null,
    smalls: collageMode ? options.photos.map((item) => scaledImage(item, 220)) : null,
    selectedCell: 0,
    savedSettings: initial,
    showMore: false,
    showText: false,
    panMode: false,
    pairView: Boolean(options.companion),
    companionSmall: options.companion ? scaledImage(options.companion, 1000) : null,
    renderQueued: false,
    thumbsQueued: false,
    destroyed: false,
    members: null,
    liveEvents: null,
    designs: null,
  };
  const prefix = options.idPrefix ?? "pfe";

  const canvas = h("canvas", { class: "pfe-canvas", id: `${prefix}-canvas`, role: "img", "aria-label": "できあがりのプレビュー（押すと、文字や写真の位置を直せます）" });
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
  // ［写真を変える］：狭い画面（320px 前後）では「写真」だけを見せて、道具の列を1行にする（CSS の .pfe-label-long ／ short）
  const changePhoto = options.onChangePhoto
    ? (() => {
        const button = photoPickButton("写真を変える", { className: "pfe-tool pfe-tool--change", id: `${prefix}-change-photo`, icon: lineIcon(ICONS.photo), onFile: (file) => options.onChangePhoto(file) });
        [...button.childNodes].filter((node) => node.nodeType === 3).forEach((node) => node.replaceWith(h("span", { class: "pfe-label-long", text: "写真を変える" }), h("span", { class: "pfe-label-short", text: "写真" })));
        return button;
      })()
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
  // デザインの一覧（見本は利用者の写真で描く）
  const frameList = h("div", { class: "pfe-frames", role: "radiogroup", "aria-label": "デザインを選ぶ", id: `${prefix}-frames` });
  let frameButtons = [];
  function defaultDesigns() {
    return FRAMES.filter((frame) => collageMode || frame.id !== "matome").map((frame) => ({ frameId: frame.id, badge: "" }));
  }
  function buildFrameList(designs) {
    state.designs = (designs && designs.length > 0 ? designs : defaultDesigns()).filter((item) => FRAMES.some((frame) => frame.id === item.frameId));
    frameButtons = state.designs.map(({ frameId, badge }) => {
      const frame = frameById(frameId);
      const thumb = h("canvas", { class: "pfe-frame-thumb", "aria-hidden": "true" });
      const button = h(
        "button",
        { type: "button", class: "pfe-frame", role: "radio", "aria-checked": "false", dataset: { frame: frame.id }, onclick: () => pickFrame(frame.id) },
        h("span", { class: "pfe-frame-box" }, thumb, badge ? h("span", { class: `pfe-frame-badge${badge === "前回" ? " is-last" : ""}`, text: badge }) : null),
        h("span", { class: "pfe-frame-label", text: frame.label }),
      );
      return { frame, button, thumb };
    });
    frameList.replaceChildren(...frameButtons.map((item) => item.button));
    queueThumbs();
  }
  // 写真を足してコラージュにする（写真を選んだあとの場所から）
  const addPhotos = options.onAddPhotos && !collageMode && !videoMode ? multiPhotoPickButton("写真を足して並べる（2〜4枚）", `${prefix}-add-photos`, (files) => options.onAddPhotos(files)) : null;
  // 文字の欄（押したときだけ開く）
  const textToggle = h(
    "button",
    { type: "button", class: "pfe-text-toggle", id: `${prefix}-text-toggle`, "aria-expanded": "false", "aria-controls": `${prefix}-text`, onclick: () => toggleText() },
    lineIcon(ICONS.edit),
    h("span", { class: "pfe-text-toggle-label" }),
  );
  const textPanel = h("div", { class: "pfe-text-panel", id: `${prefix}-text`, hidden: true });
  const more = h("div", { class: "pfe-more", id: `${prefix}-more`, hidden: true });
  const actions = h("div", { class: "pfe-actions", id: `${prefix}-actions` });
  if (options.actions) put(actions, options.actions);
  const root = h(
    "div",
    { class: `pfe${collageMode ? " pfe--collage" : ""}${videoMode ? " pfe--video" : ""}`, id: prefix },
    stage,
    options.companion ? pairNote : null,
    toolbar,
    collageBlock,
    h("p", { class: "pfe-step-label", text: "デザイン" }),
    frameList,
    h("div", { class: "pfe-under-frames" }, textToggle, addPhotos),
    textPanel,
    more,
    actions,
  );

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
    if (rebuildMore) refreshText(true);
    else syncTextToggle();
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
    const purposeChanged = isPurposeFrame(frameId) || isPurposeFrame(current().frameId);
    apply(switchFrame(current(), frameId));
    if (state.showMore) refreshMore(true);
    // デザインを変えたら、文字の欄の中身（入れる項目）も変わる
    if (purposeChanged || state.showText) refreshText(true);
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
      if (collageMode) renderCollagePreview(thumb, settings, state.smalls, { maxLong: 220 });
      else renderFramePreview(thumb, settings, state.small, { maxLong: 220 });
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
    cellNote.textContent = `マスを押して選ぶと、入れかえ・位置の調整ができます（いま ${state.selectedCell + 1} 番目）。${used < state.photos.length ? `この並べ方で使うのは ${used} 枚です。` : ""}`;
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

  // ---- 文字の欄（公演名・場所・日付・メモ。押したときだけ） ----
  function hasAnyText(s = current()) {
    const t = s.text;
    return Boolean(t.title || t.sub || t.place || t.note || t.member);
  }
  function syncTextToggle() {
    const spec = textFieldSpec(current().frameId);
    const label = textToggle.querySelector(".pfe-text-toggle-label");
    label.textContent = state.showText ? "文字の欄を閉じる" : hasAnyText() ? spec.toggle.replace("入れる", "直す") : spec.toggle;
    textToggle.setAttribute("aria-expanded", state.showText ? "true" : "false");
    textToggle.classList.toggle("is-filled", hasAnyText());
  }
  function toggleText(force) {
    state.showText = typeof force === "boolean" ? force : !state.showText;
    textPanel.hidden = !state.showText;
    if (state.showText) refreshText(true);
    syncTextToggle();
  }
  function field(label, input) {
    return h("label", { class: "pfe-field" }, h("span", { text: label }), input);
  }
  function textInput(key, label, placeholder, max) {
    const s = current();
    const multi = key === "note";
    const input = h(multi ? "textarea" : "input", {
      type: multi ? null : "text",
      rows: multi ? "2" : null,
      id: `${prefix}-text-${key}`,
      maxlength: String(max),
      value: s.text[key],
      placeholder,
      oninput: (event) =>
        update((next) => {
          next.text[key] = event.target.value;
          // ふつうのフレーム：文字を打ったら「文字を入れる」をオンにする（チェックを探さなくてよい）
          if (!isPurposeFrame(next.frameId) && event.target.value) next.text.show = true;
        }, key),
    });
    if (multi) input.value = s.text[key];
    return field(label, input);
  }
  function dateInput(label) {
    const s = current();
    const input = h("input", { type: "date", id: `${prefix}-text-date`, value: s.text.date, onchange: (event) => update((next) => (next.text.date = event.target.value), "date") });
    const clear = h("button", {
      type: "button",
      class: "pfe-chip pfe-chip--small",
      id: `${prefix}-text-date-clear`,
      text: "日付を出さない",
      onclick: () => {
        update((next) => (next.text.date = ""));
        input.value = "";
      },
    });
    return h("div", { class: "pfe-field-row" }, field(label, input), clear);
  }
  function refreshText(rebuild = true) {
    syncTextToggle();
    if (!state.showText || !rebuild) return;
    const s = current();
    const spec = textFieldSpec(s.frameId);
    const rows = spec.fields.map(([key, label, placeholder, max]) => {
      if (key === "show") {
        return h(
          "label",
          { class: "pfe-check" },
          h("input", { type: "checkbox", id: `${prefix}-text-show`, checked: s.text.show, onchange: (event) => update((next) => (next.text.show = event.target.checked)) }),
          h("span", { text: s.frameId === "film" ? "文字と日付を入れる" : "文字を入れる" }),
        );
      }
      if (key === "pos") {
        return h(
          "div",
          { class: "pfe-field" },
          h("span", { text: "文字の位置" }),
          segment("文字の位置", TEXT_POSITIONS, s.text.pos, (pos) => update((next) => (next.text.pos = pos)), { id: `${prefix}-text-pos`, disabled: (pos) => s.frameId === "card" && pos !== "bottom" }),
        );
      }
      if (key === "date") return dateInput(label);
      if (key === "livePick") return livePicker();
      if (key === "memberPick") return memberPicker(label);
      return textInput(key, label, placeholder ?? "", max ?? SUB_MAX_LENGTH);
    });
    textPanel.replaceChildren(
      h("p", { class: "pfe-note", text: "入れなくても完成します。空の欄は絵に出ません。" }),
      ...rows,
      h("button", { type: "button", class: "ps-text-button", id: `${prefix}-text-close`, text: "閉じる", onclick: () => toggleText(false) }),
    );
  }
  // 入力中の欄を作り直さずに、値だけを今の設定にそろえる
  function refreshTextValues() {
    const t = current().text;
    ["title", "place", "sub", "note", "date"].forEach((key) => {
      const input = textPanel.querySelector(`#${prefix}-text-${key}`);
      if (input && document.activeElement !== input) input.value = t[key] ?? "";
    });
  }
  // 公演から選ぶ（ライブ参戦記念）：選んだら公演名・会場を入れる。日付は「その日にする」を押して決める（勝手に書きかえない）
  function livePicker() {
    const select = h("select", { class: "pfe-select", id: `${prefix}-live-pick`, "aria-label": "公演から選ぶ" }, h("option", { value: "", text: "公演の一覧から選ぶ（入れなくてもOK）" }));
    const venueSlot = h("div", { class: "pfe-live-venue", id: `${prefix}-live-venue` });
    const suggest = h("div", { class: "pfe-live-suggest", id: `${prefix}-live-suggest` });
    const wrap = h("div", { class: "pfe-field" }, h("span", { text: "公演から選ぶ" }), select, venueSlot, suggest);
    const showDateChip = (date) => {
      venueSlot.querySelector(".pfe-date-chip")?.remove();
      if (!date || date === current().text.date) return;
      venueSlot.append(
        h("button", {
          type: "button",
          class: "pfe-chip pfe-date-chip",
          id: `${prefix}-live-date`,
          text: `日付を ${date.replaceAll("-", ".")} にする`,
          onclick: (event) => {
            update((next) => (next.text.date = date));
            event.target.remove();
            refreshTextValues();
          },
        }),
      );
    };
    const setVenue = (venue) => {
      if (venue?.name) update((next) => (next.text.place = String(venue.name).slice(0, PLACE_MAX_LENGTH)));
      showDateChip(venue?.date);
      refreshTextValues();
    };
    function pickLive(liveId) {
      select.value = liveId;
      suggest.replaceChildren();
      venueSlot.replaceChildren();
      const event = (state.liveEvents ?? []).find((item) => item.id === liveId);
      if (!event) {
        update((next) => (next.ref = { ...(next.ref ?? {}), liveId: "" }));
        return;
      }
      update((next) => {
        next.ref = { ...(next.ref ?? {}), liveId: event.id };
        next.text.title = String(event.title).slice(0, TITLE_MAX_LENGTH);
      });
      const venues = (event.venues ?? []).filter((venue) => venue.name || venue.date);
      if (venues.length > 1) {
        const venueSelect = h(
          "select",
          { class: "pfe-select", id: `${prefix}-live-venue-pick`, "aria-label": "会場を選ぶ" },
          h("option", { value: "", text: "会場を選ぶ（入れなくてもOK）" }),
          venues.map((venue, index) => h("option", { value: String(index), text: `${venue.name ?? "会場"}${venue.date ? `（${venue.date.replaceAll("-", ".")}）` : ""}` })),
        );
        venueSelect.addEventListener("change", () => venueSelect.value !== "" && setVenue(venues[Number(venueSelect.value)]));
        venueSlot.append(venueSelect);
      } else setVenue(venues[0]);
      refreshTextValues();
    }
    select.addEventListener("change", () => pickLive(select.value));
    loadLiveEventsForPicker().then((events) => {
      if (state.destroyed) return;
      state.liveEvents = events;
      events.forEach((event) => select.append(h("option", { value: event.id, text: `${event.title}（${event.startDate.slice(0, 4)}）`, selected: event.id === current().ref?.liveId })));
      // 写真の日付にあった公演を「押すと入る」形で出す（参加したと勝手に記録しない）
      const onDate = liveEventsOnDate(events, current().text.date).filter((event) => event.id !== current().ref?.liveId);
      if (onDate.length > 0 && !current().text.title) {
        suggest.replaceChildren(
          h("p", { class: "pfe-mini-label", text: "この日の公演（押すと入ります）" }),
          ...onDate.slice(0, 2).map((event) => h("button", { type: "button", class: "pfe-chip pfe-live-suggest-chip", dataset: { liveId: event.id }, text: event.title, onclick: () => pickLive(event.id) })),
        );
      }
    });
    return wrap;
  }
  // 推しメンを選ぶ（色の付いた札。複数選べる・全員で箱推し）
  function memberPicker(label) {
    const list = h("div", { class: "pfe-members", role: "group", "aria-label": label, id: `${prefix}-member-pick` });
    const wrap = h("div", { class: "pfe-field" }, h("span", { text: label }), list);
    const draw = (members) => {
      const s = current();
      const selected = new Set(s.memberIds.length > 0 ? s.memberIds : s.memberId ? [s.memberId] : []);
      const toggle = (memberId) => {
        const nextIds = selected.has(memberId) ? [...selected].filter((id) => id !== memberId) : [...selected, memberId];
        apply(applyMembersToSettings(current(), nextIds.map((id) => members.find((member) => member.id === id)), members));
        draw(members);
      };
      list.replaceChildren(
        ...members.map((member) =>
          h(
            "button",
            { type: "button", class: "pfe-member-chip", "aria-pressed": selected.has(member.id) ? "true" : "false", dataset: { memberId: member.id }, style: `--member:${member.color}`, onclick: () => toggle(member.id) },
            h("i", { "aria-hidden": "true" }),
            member.name,
          ),
        ),
        h("button", {
          type: "button",
          class: "pfe-member-chip pfe-member-chip--all",
          id: `${prefix}-member-all`,
          "aria-pressed": selected.size === members.length && members.length > 0 ? "true" : "false",
          text: "箱推し（全員）",
          onclick: () => {
            apply(applyMembersToSettings(current(), selected.size === members.length ? [] : members, members));
            draw(members);
          },
        }),
      );
    };
    if (state.members) draw(state.members);
    else
      loadMembersForPicker().then((members) => {
        state.members = members;
        if (!state.destroyed) draw(members);
      });
    return wrap;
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

  // 写真で窓をすき間なく埋める（はみ出た所は切れて見える。元の写真は変わらない）
  function fillSlot() {
    if (collageMode) update((next) => setCrop(next, { zoom: 1 }));
    else {
      const layout = computeFrameLayout(current(), state.photo);
      update((next) => (next.crop = { zoom: Math.round(coverZoom(layout.slot, state.photo) * 1000) / 1000, cx: next.crop.cx, cy: next.crop.cy }));
    }
    if (!videoMode) setPanMode(true);
  }
  // 【v438 I-14】写真が窓より小さく、まわりにすき間があるか（1枚の写真のときだけ。3％までは気にしない）
  function photoHasGap() {
    if (collageMode || videoMode || !state.photo) return false;
    try {
      const layout = computeFrameLayout(current(), state.photo);
      const place = placePhoto(layout.slot, state.photo, current().crop);
      return place.w < layout.slot.w * 0.97 || place.h < layout.slot.h * 0.97;
    } catch {
      return false;
    }
  }
  function refreshMore(rebuild = true) {
    if (!state.showMore) return;
    if (!rebuild) {
      // 入力中の欄は作り直さない：ボタンの選ばれた印だけを直す
      more.querySelectorAll("[role=radiogroup]").forEach((group) => syncRadioGroup(group));
      updateZoomInput();
      const orientation = more.querySelector(`#${prefix}-orientation`);
      if (orientation) orientation.hidden = current().ratio === "original" || current().ratio === "1:1";
      const gapHint = more.querySelector(`#${prefix}-gap-hint`);
      if (gapHint) gapHint.hidden = !photoHasGap();
      return;
    }
    const s = current();
    const decorated = s.frameId !== "simple";
    // 比率は「何に使うか」で選ぶ（数字は小さく）
    const ratioGroup = h("div", { class: "pfe-seg pfe-ratios", role: "radiogroup", "aria-label": "比率", id: `${prefix}-ratio` });
    RATIOS.forEach((ratio) =>
      ratioGroup.append(
        h(
          "button",
          { type: "button", class: "pfe-seg-button pfe-ratio-button", role: "radio", "aria-checked": ratio.id === s.ratio ? "true" : "false", dataset: { value: ratio.id }, onclick: () => update((next) => (next.ratio = ratio.id)) },
          h("b", { text: collageMode && ratio.id === "original" ? "おまかせ" : ratio.label }),
          h("small", { text: collageMode && ratio.id === "original" ? "並べ方に合わせる" : ratio.use }),
        ),
      ),
    );
    const ratioRow = h(
      "div",
      { class: "pfe-row pfe-row--ratio" },
      ratioGroup,
      h("button", {
        type: "button",
        class: "pfe-chip",
        id: `${prefix}-orientation`,
        hidden: s.ratio === "original" || s.ratio === "1:1",
        text: "縦と横を入れかえる",
        onclick: () => update((next) => (next.landscape = !next.landscape)),
      }),
    );
    // 【v438 I-14】比率を変えて写真のまわりにすき間（デザインによっては暗い帯）ができたとき、その場で埋められるように
    // （初めは写真の全部を入れる＝勝手に切らない、は変えない。押した人だけ埋める）
    const gapHint = h(
      "p",
      { class: "pfe-note pfe-gap-hint", id: `${prefix}-gap-hint`, hidden: !photoHasGap() },
      "写真のまわりにすき間があります（写真の全部を入れているため）。",
      h("button", { type: "button", class: "pfe-chip", id: `${prefix}-gap-fill`, text: "すき間なく埋める", onclick: () => fillSlot() }),
    );
    ratioRow.append(gapHint);
    const colorSection = section(
      s.frameId === "oshi" || s.frameId === "oshicard" ? "推しの色" : s.frameId === "simple" ? "フチの色" : "飾りの色",
      swatches("色", COLOR_SWATCHES, s.color, (color) => update((next) => { next.color = color; next.memberId = ""; next.palette = []; }), { id: `${prefix}-color` }),
      h(
        "div",
        { class: "pfe-row" },
        h("label", { class: "pfe-color-input" }, "好きな色", h("input", { type: "color", value: s.color, id: `${prefix}-color-custom`, oninput: (event) => update((next) => { next.color = event.target.value; next.memberId = ""; next.palette = []; }, "color-custom") })),
        memberSelect(s),
      ),
    );
    const bgSection = section("背景の色", swatches("背景の色", BG_SWATCHES, s.bg, (bg) => update((next) => (next.bg = bg)), { id: `${prefix}-bg`, autoLabel: "自動" }));
    const borderSection = section(
      "フチの太さ・余白",
      h("p", { class: "pfe-mini-label", text: "フチの太さ" }),
      segment("フチの太さ", BORDER_LABELS.map((label, index) => ({ id: index, label })), s.border, (value) => update((next) => (next.border = value)), { id: `${prefix}-border` }),
      h("p", { class: "pfe-mini-label", text: decorated ? "余白（飾りのあるデザインは「なし」にできません）" : "余白" }),
      segment("余白", SPACE_LABELS.map((label, index) => ({ id: index, label })), s.space, (value) => update((next) => (next.space = value)), { id: `${prefix}-space`, disabled: (value) => decorated && value === 0 }),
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
    const panButton = videoMode
      ? null
      : h("button", {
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
          ? "マスは初めはすき間なくいっぱいです（はみ出た所は切れて見えます。元の写真は変わりません）。［全体を入れる］で全部を入れられます。"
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
          onclick: () => fillSlot(),
        }),
        h("button", { type: "button", class: "pfe-chip", text: "真ん中へ", onclick: () => update((next) => setCrop(next, { cx: 0.5, cy: 0.5 })) }),
        panButton,
      ),
      h("p", { class: "pfe-note pfe-pan-hint", hidden: !state.panMode, text: "プレビューの写真を指でなぞると動かせます（2本の指で大きさも変えられます）。" }),
    );
    cropSection.id = `${prefix}-crop-section`;
    const resetSection = section(
      "最初に戻す",
      h(
        "div",
        { class: "pfe-row" },
        h("button", {
          type: "button",
          class: "pfe-chip",
          id: `${prefix}-reset`,
          text: "最初の設定に戻す",
          onclick: () => {
            const base =
              options.onReset?.() ??
              (collageMode ? defaultCollageSettings(state.photos.length, "simple", { date: current().text.date }) : defaultFrameSettings("simple", { date: current().text.date }));
            apply(sanitizeFrameSettings(base));
            refreshMore(true);
            refreshText(true);
          },
        }),
        options.moreExtras ?? null,
      ),
      h("p", { class: "pfe-note", text: "戻したあとも［戻す］で元に戻せます。" }),
    );
    more.replaceChildren(section("比率（何に使う？）", ratioRow), colorSection, bgSection, borderSection, cropSection, resetSection);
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
      members.forEach((member) => select.append(h("option", { value: member.id, text: `${member.name}（${member.colorName}）`, selected: member.id === s.memberId })));
      select.value = s.memberId || "";
    };
    if (state.members) fill(state.members);
    else
      loadMembersForPicker().then((members) => {
        state.members = members;
        if (members.length === 0) select.disabled = true;
        fill(members);
      });
    select.addEventListener("change", () => {
      const member = state.members?.find((item) => item.id === select.value);
      if (!member) return;
      update((next) => {
        next.color = member.color;
        next.memberId = member.id;
        next.memberIds = [member.id];
        next.palette = [];
        // 推しカラーのフレームで、文字がまだ空なら、名前を入れる（あとで消せる・戻せる）
        if (next.frameId === "oshi" && !next.text.title) {
          next.text.title = member.name;
          next.text.show = true;
        }
        if ((next.frameId === "oshicard" || next.frameId === "live") && !next.text.member) next.text.member = member.name;
      });
      refreshMore(true);
    });
    return select;
  }

  // ---- 写真を指で動かす（オンのときだけ。touch-action: none で、ページのスクロールと取り合わない） ----
  const pointers = new Map();
  let gesture = null;
  let gestureCount = 0;
  let moved = false;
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
  function currentLayout() {
    return collageMode ? computeCollageLayout(current()) : computeFrameLayout(current(), state.photo);
  }
  function layoutPoint(event) {
    const layout = currentLayout();
    const rect = canvas.getBoundingClientRect();
    return { layout, x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * layout.width, y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * layout.height };
  }
  // 押した所が文字の欄か（用途のデザインは、写真の窓より下〈まとめは上〉の帯全体）
  function hitsText(point) {
    const { layout, x, y } = point;
    const box = layout.textBox;
    if (box && x >= box.x - 2 * layout.u && x <= box.x + box.w + 2 * layout.u && y >= box.y - layout.u && y <= box.y + box.h + layout.u) return true;
    if (isPurposeFrame(current().frameId)) return current().text.pos === "top" ? y < layout.slot.y : y > layout.slot.y + layout.slot.h;
    return false;
  }
  // コラージュ：プレビューのマスを押すと、そのマスを選ぶ
  function cellFromEvent(event) {
    const { layout, x, y } = layoutPoint(event);
    return cellAt(layout, x, y);
  }
  // プレビューを押す：文字の欄 → 文字を開く。写真 → ［もっと調整］の「写真の位置・大きさ」へ（指で動かしている間・並べて見ている間は何もしない）
  canvas.addEventListener("click", (event) => {
    if (moved || state.panMode || (state.pairView && options.companion)) return;
    const point = layoutPoint(event);
    if (hitsText(point)) {
      toggleText(true);
      textPanel.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      return;
    }
    if (collageMode) {
      selectCell(cellFromEvent(event));
      return;
    }
    if (videoMode) return;
    toggleMore(true);
    more.querySelector(`#${prefix}-crop-section`)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  });
  canvas.addEventListener("pointerdown", (event) => {
    moved = false;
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
    moved = true;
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
  buildFrameList(options.designs);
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
      state.small = scaledImage(nextPhoto, 360);
      history.push({ ...current(), crop: { zoom: 1, cx: 0.5, cy: 0.5 } });
      afterChange({ rebuildMore: true });
      renderPreviewNow();
    },
    getPhoto: () => state.photo,
    setSettings(settings) {
      apply(settings);
      refreshMore(true);
      refreshText(true);
    },
    // デザインの並び・印を変える（推しメンの設定などを読み終えたあと）
    setDesigns(designs) {
      buildFrameList(designs);
    },
    getDesigns: () => (state.designs ?? []).map((item) => ({ ...item })),
    canUndo: () => history.canUndo(),
    undo,
    redo,
    toggleMore,
    toggleText,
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
  syncTextToggle();
  loadFrameFonts().then(() => {
    if (!state.destroyed) {
      renderPreviewNow();
      queueThumbs();
    }
  });
  return api;
}
