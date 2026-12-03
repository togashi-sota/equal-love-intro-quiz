// 推しフォトスタジオの画面（2026-12-03新設）。開いたときだけ読み込む（js/photoStudioEntry.js の import()）。
//
// 1つの画面（#photo-studio-screen）の中で、中身を切り替える：
//   top      … いちばん上（［写真を飾る］がいちばん目立つ。押すとすぐ写真を選ぶ）
//   decorate … 写真を飾る（フレームの編集：js/photoFrameEditor.js）→ アルバムに保存・画像を書き出す・共有する
//   album    … 思い出アルバム（作品の一覧・アルバムで分ける・探す）
//   work     … 作品1つ（大きく見る・情報を直す・編集し直す・書き出す・消す）
// 決まり：写真は端末の中だけ（IndexedDB：js/photoStudioStore.js）。選んだだけでは保存しない（［アルバムに保存］を押したときだけ）。
// 元の写真は変えない（作品はフレームの設定を別に持つ）。書き出しは canvas で描き直す（撮影データなし）。
import { getSharedPhotoStudioStore, studioStoreErrorText, hashBlob, WORK_TITLE_MAX, WORK_EVENT_MAX, WORK_MEMO_MAX } from "./photoStudioStore.js";
import { processPhotoFile, decodeImage, photoErrorText } from "./seichiPhotoImage.js";
import { createFrameEditor } from "./photoFrameEditor.js";
import { renderFrameThumb, renderFramePreview, exportFramedImage, loadFrameFonts, renderCollageThumb, renderCollagePreview, exportCollageImage } from "./photoFrameRender.js";
import { createExportPanel, canShareImages, SNS_RULE_NOTE, deliverImage } from "./photoExport.js";
import { PHOTO_STUDIO_FEATURES } from "./photoStudioFeatures.js";
import { frameSampleStrip, creditsBlock } from "./photoStudioSamples.js";
import { h, put, photoPickButton, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate } from "./photoFrameModel.js";

export const STUDIO_NAME = "推しフォトスタジオ";
const MODE_TITLES = {
  top: STUDIO_NAME,
  decorate: "写真を飾る",
  album: "思い出アルバム",
  work: "作品",
  seichiPick: "聖地巡礼の写真から選ぶ",
  backup: "バックアップ・復元",
  video: "動画を飾る",
  stories: "推し活ストーリー",
  storyEdit: "ストーリーを作る",
};
export const COLLAGE_MAX_PHOTOS = 4;
// 聖地巡礼の写真が1枚でもある端末の印（js/seichiPhotoStore.js の PHOTO_PRESENCE_KEY と同じ）。無ければ聖地巡礼の DB を開かない（空の DB を作らない）
const SEICHI_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";

function hasSeichiPhotos() {
  try {
    return globalThis.localStorage?.getItem(SEICHI_PRESENCE_KEY) === "1";
  } catch {
    return false;
  }
}

const ui = {
  ctx: null,
  storePromise: null,
  stack: [],
  from: "start",
  urls: new Set(),
  renderToken: 0,
  session: null, // 写真を飾っている途中：{ images, hash, decoded, editor, workId, saved, source }
  albumFilter: "all",
  albumQuery: "",
  away: false,
};

function store() {
  if (!ui.storePromise) ui.storePromise = ui.ctx.store ? Promise.resolve(ui.ctx.store) : getSharedPhotoStudioStore();
  return ui.storePromise;
}

function objectUrl(blob) {
  const url = URL.createObjectURL(blob);
  ui.urls.add(url);
  return url;
}

function releaseUrls() {
  ui.urls.forEach((url) => URL.revokeObjectURL(url));
  ui.urls.clear();
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function endSession() {
  const session = ui.session;
  if (!session) return;
  session.editor?.destroy();
  session.decoded?.release?.();
  session.collage?.decoded.forEach((item) => item.release?.());
  ui.session = null;
}

export function initPhotoStudioScreen(ctx) {
  ui.ctx = ctx;
  ui.stack = [];
  ui.storePromise = null; // 保存先は ctx ごとに選び直す（テストで別の保存先を渡したとき、前の保存先を使わない）
  ctx.onScreenChange?.((screenName) => {
    if (screenName === "photoStudio") {
      if (ui.away && ui.stack.length > 0 && !ui.session) {
        ui.away = false;
        render();
      }
      return;
    }
    ui.away = true;
    endSession();
    endVideoSession();
    releaseUrls();
  });
}

export function openPhotoStudioScreen(mode = "top", args = {}, { from = "start" } = {}) {
  if (from !== "photoStudio" || ui.stack.length === 0) {
    ui.from = from === "photoStudio" ? "start" : from;
    endSession();
    ui.stack = mode === "top" ? [{ mode: "top", args: {} }] : [{ mode: "top", args: {} }, { mode, args }];
  } else ui.stack.push({ mode, args });
  ui.away = false;
  ui.ctx.navigate("photoStudio");
  window.scrollTo?.(0, 0);
  render();
}

function push(mode, args = {}) {
  ui.ctx.playClickSound?.();
  ui.stack.push({ mode, args });
  window.scrollTo?.(0, 0);
  render();
}

// ［戻る］：保存していない変更があれば、先に確かめる
export function goBackInPhotoStudio({ force = false } = {}) {
  const top = ui.stack.at(-1);
  if (!force && top?.mode === "decorate" && hasUnsavedWork()) {
    showLeaveConfirm();
    return;
  }
  if (!force && top?.mode === "video" && ui.video?.editor && !ui.video.workId) {
    // 一時的に表示している動画（まだ保存していない）：飾りは消えることを確かめる
    showLeaveConfirm({ video: true });
    return;
  }
  ui.ctx.playBackSound?.();
  const leaving = ui.stack.pop();
  if (leaving?.mode === "decorate") endSession();
  if (leaving?.mode === "video") endVideoSession();
  if (ui.stack.length === 0) {
    releaseUrls();
    ui.ctx.navigate(ui.from || "start");
    return;
  }
  window.scrollTo?.(0, 0);
  render();
}

function hasUnsavedWork() {
  const session = ui.session;
  if (!session?.editor) return false;
  if (!session.workId) return true; // まだ一度も保存していない写真
  return session.editor.isDirty();
}

function showLeaveConfirm({ video = false } = {}) {
  const content = ui.ctx.elements.content;
  content.querySelector(".ps-confirm-layer")?.remove();
  const layer = h(
    "div",
    { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", "aria-labelledby": "ps-leave-title", id: "ps-leave-confirm" },
    h(
      "div",
      { class: "ps-confirm" },
      h("p", { class: "ps-confirm-title", id: "ps-leave-title", text: ui.session?.workId ? "変更を保存していません" : "まだアルバムに保存していません" }),
      h("p", { class: "ps-confirm-text", text: video ? "この動画は一時的に表示しているだけです。戻ると、飾りも動画の表示も消えます（元の動画は端末にそのままです）。" : "保存せずに戻ると、いまの飾りは消えます（元の写真はそのままです）。" }),
      h(
        "div",
        { class: "ps-confirm-buttons" },
        h("button", { type: "button", class: "ps-button", id: "ps-leave-stay", text: "編集を続ける", onclick: () => layer.remove() }),
        h("button", {
          type: "button",
          class: "ps-button ps-button--ghost",
          id: "ps-leave-discard",
          text: "保存せずに戻る",
          onclick: () => {
            layer.remove();
            goBackInPhotoStudio({ force: true });
          },
        }),
      ),
    ),
  );
  content.append(layer);
  layer.querySelector("#ps-leave-stay")?.focus();
}

function render() {
  const top = ui.stack.at(-1);
  if (!top) return;
  if (top.mode !== "decorate") endSession();
  if (top.mode !== "video") endVideoSession();
  releaseUrls();
  ui.renderToken += 1;
  const { title, content } = ui.ctx.elements;
  if (title) title.textContent = top.mode === "decorate" && (top.args?.files || top.args?.collage) ? "コラージュを作る" : MODE_TITLES[top.mode] ?? STUDIO_NAME;
  content.replaceChildren();
  content.dataset.studioMode = top.mode;
  if (top.mode === "decorate") renderDecorate(top.args);
  else if (top.mode === "album") renderAlbum(top.args);
  else if (top.mode === "work") renderWork(top.args);
  else if (top.mode === "seichiPick") renderSeichiPick();
  else if (top.mode === "backup") renderBackup();
  else if (top.mode === "video" && PHOTO_STUDIO_FEATURES.video) renderVideo(top.args);
  else if (top.mode === "stories" && PHOTO_STUDIO_FEATURES.story) renderStories();
  else if (top.mode === "storyEdit" && PHOTO_STUDIO_FEATURES.story) renderStoryEditMode(top.args);
  else renderTop();
}

const stillCurrent = (token) => token === ui.renderToken;

// ---- いちばん上 ----
function renderTop() {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const count = h("span", { class: "ps-top-count", id: "ps-top-count" });
  const hero = photoPickButton("写真を飾る", {
    className: "ps-hero",
    id: "ps-pick-photo",
    sub: "写真を選んで、フレームでかわいく",
    icon: heroArt(),
    onFile: (file) => push("decorate", { file }),
  });
  put(
    content,
    h("p", { class: "ps-lead", text: "ライブ・イベント・グッズ・聖地巡礼の写真を、好きなデザインで飾って残せます。" }),
    hero,
    h("p", { class: "pfe-step-label", text: "こんなふうに飾れます（6種類のフレーム）" }),
    frameSampleStrip({ id: "ps-top-samples" }),
    h(
      "div",
      { class: "ps-top-links" },
      PHOTO_STUDIO_FEATURES.video
        ? photoPickButton("動画を飾る", { className: "ps-tile", id: "ps-pick-video", accept: "video/*", icon: lineIcon(ICONS.video), sub: "動くフォトカードに", onFile: (file) => push("video", { file }) })
        : null,
      collagePickButton(),
      h("button", { type: "button", class: "ps-tile", id: "ps-open-album", onclick: () => push("album", {}) }, lineIcon(ICONS.album), h("span", { class: "ps-tile-texts" }, h("b", { text: "思い出アルバム" }), count)),
      PHOTO_STUDIO_FEATURES.story
        ? h("button", { type: "button", class: "ps-tile", id: "ps-open-stories", onclick: () => push("stories", {}) }, lineIcon(ICONS.star), h("span", { class: "ps-tile-texts" }, h("b", { text: "推し活ストーリー" }), h("small", { text: "1日の思い出を順番に" })))
        : null,
    ),
    h(
      "div",
      { class: "ps-top-more" },
      h("button", { type: "button", class: "ps-text-button", id: "ps-open-search", onclick: () => push("album", { focusSearch: true }) }, lineIcon(ICONS.search), "思い出を振り返る（公演名・日付・メモで探す）"),
      h("button", { type: "button", class: "ps-text-button", id: "ps-open-backup", onclick: () => push("backup", {}) }, lineIcon(ICONS.download), "バックアップ・復元"),
    ),
    hasSeichiPhotos() ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-seichi-pick", text: "聖地巡礼で保存した写真を飾る", onclick: () => push("seichiPick", {}) }) : null,
    h("p", { class: "ps-note ps-privacy", text: "写真はこの端末の中だけで扱います（アプリの外へ送りません・自動で公開しません）。選んだだけでは保存しません。" }),
    aboutStudio(),
  );
  store()
    .then((studio) => studio.listWorks())
    .then((works) => {
      if (stillCurrent(token)) count.textContent = works.length > 0 ? `${works.length}件の作品` : "まだありません";
    })
    .catch(() => {
      if (stillCurrent(token)) count.textContent = "";
    });
}

// このモードについて（使い方・データの扱い・見本の写真の出典）
function aboutStudio() {
  return h(
    "details",
    { class: "ps-about", id: "ps-about" },
    h("summary", { text: "このモードについて（使い方・データ・画像の出典）" }),
    h("p", { class: "ps-note", text: "［写真を飾る］で写真を選ぶ → 下に並んだフレームを選ぶ → ［アルバムに保存］（アプリの中）か［画像を書き出す］（端末の写真へ）。細かい調整は［もっと調整］から。" }),
    h("p", { class: "ps-note", text: "写真・動画はこの端末の中だけで扱い、外へ送りません。書き出した画像には位置情報などの撮影データが入りません。元の写真・動画は変えません。" }),
    h("p", { class: "ps-note", text: "フレームの絵はこのアプリのオリジナルです（公式のロゴ・デザインは使っていません）。" }),
    creditsBlock(undefined, { id: "ps-about-credits" }),
  );
}

// コラージュ：2〜4枚の写真を選ぶ（複数選べる <input>）
function collagePickButton() {
  const input = h("input", { type: "file", accept: "image/*", multiple: true, class: "ps-file-input", id: "ps-pick-collage", "aria-label": "コラージュを作る" });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (files.length > 0) push("decorate", { files });
  });
  return h("label", { class: "ps-tile ps-file-button" }, lineIcon(ICONS.collage), h("span", { class: "ps-tile-texts" }, h("b", { text: "コラージュを作る" }), h("small", { text: "2〜4枚を並べる" })), input);
}

// フォトスタジオの絵（ポラロイド風の写真2枚とハート。オリジナル）
function heroArt() {
  const span = document.createElement("span");
  span.className = "ps-hero-art";
  span.setAttribute("aria-hidden", "true");
  span.innerHTML =
    '<svg viewBox="0 0 120 96" focusable="false"><g transform="rotate(-8 40 52)"><rect x="12" y="18" width="52" height="62" rx="4" fill="#fff" stroke="#f2c6d9" stroke-width="2"/><rect x="18" y="24" width="40" height="38" rx="2" fill="#c9a8e8"/><path d="M18 56l12-12 10 9 6-5 12 10v4H18Z" fill="#9d6fe0"/></g><g transform="rotate(7 80 50)"><rect x="56" y="12" width="52" height="64" rx="4" fill="#fff" stroke="#f2c6d9" stroke-width="2"/><rect x="62" y="18" width="40" height="40" rx="2" fill="#ff8fbf"/><circle cx="74" cy="32" r="5" fill="#fff4f8"/><path d="M62 52l14-10 10 8 16-10v18H62Z" fill="#ff6fa3"/></g><path d="M98 78c-4-3-9-6-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5-5 8-9 11Z" fill="#ff6fa3" stroke="#fff" stroke-width="1.6"/><path d="M20 10l1.6 3.6L25 15l-3.4 1.4L20 20l-1.6-3.6L15 15l3.4-1.4Z" fill="#ffd1e6"/></svg>';
  return span;
}

// ---- 写真を飾る ----
async function renderDecorate(args) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const status = h("p", { class: "ps-status", role: "status", text: "写真を読み込んでいます（撮影データを消しています）…" });
  put(content, status);
  try {
    if (ui.session?.editor && ui.session.token === args) {
      // 同じ写真の編集へ戻ってきた（画面を描き直しただけ）：同じ編集の画面をそのまま出す（取り消しの記録も残る）
      content.replaceChildren(ui.session.editor.element);
      return;
    }
    endSession();
    let session;
    if (args.workId) session = await loadWorkSession(args.workId);
    else if (args.files) session = await loadCollageSession(args.files, status);
    else session = await loadFileSession(args.file, args.source);
    if (!stillCurrent(token)) {
      session.decoded?.release?.();
      return;
    }
    session.token = args;
    ui.session = session;
    content.replaceChildren();
    mountDecorate(session);
  } catch (error) {
    if (!stillCurrent(token)) return;
    status.className = "ps-status is-error";
    status.textContent = error?.code === "collage-few" ? "コラージュは 2〜4枚の写真を選んでください（写真を選ぶ画面で、複数を選べます）。" : error?.code && error.name === "PhotoStudioStoreError" ? studioStoreErrorText(error) : photoErrorText(error);
    put(content, args.files ? collagePickButton() : photoPickButton("別の写真を選ぶ", { className: "ps-button", id: "ps-pick-again", onFile: (file) => replaceTop("decorate", { file }) }));
  }
}

function replaceTop(mode, args) {
  ui.stack[ui.stack.length - 1] = { mode, args };
  endSession();
  render();
}

async function loadFileSession(file, source = "device") {
  if (!file) throw Object.assign(new Error("no file"), { code: "decode" });
  if (source === "seichi" && file.seichiRecord) {
    // 聖地巡礼の写真（すでに撮影データを消して縮めた JPEG）：描き直さずに使う。聖地巡礼の写真は変えない
    const record = file.seichiRecord;
    const decoded = await decodeImage(new File([record.blob], "photo.jpg", { type: "image/jpeg" }));
    const images = { blob: record.blob, thumb: record.thumb, width: decoded.width, height: decoded.height, thumbWidth: record.thumbWidth, thumbHeight: record.thumbHeight, hash: await hashBlob(record.blob), source: "seichi" };
    return { images, decoded, workId: null, settings: null, meta: { date: record.date } };
  }
  const [images, hash] = await Promise.all([processPhotoFile(file), hashBlob(file).catch(() => "")]);
  const decoded = await decodeImage(new File([images.blob], "photo.jpg", { type: "image/jpeg" }));
  return { images: { ...images, hash, source }, decoded, workId: null, settings: null, meta: null };
}

// コラージュ：2〜4枚。1枚しか選ばなかったときは、選び直してもらう。5枚以上は先頭の4枚
async function loadCollageSession(files, status) {
  if (files.length < 2) throw Object.assign(new Error("few"), { name: "PhotoStudioStoreError", code: "collage-few" });
  const picked = files.slice(0, COLLAGE_MAX_PHOTOS);
  const images = [];
  const decoded = [];
  try {
    for (let index = 0; index < picked.length; index += 1) {
      if (status) status.textContent = `写真を読み込んでいます（${index + 1}／${picked.length}枚。撮影データを消しています）…`;
      const loaded = await loadFileSession(picked[index]);
      images.push(loaded.images);
      decoded.push(loaded.decoded);
    }
  } catch (error) {
    decoded.forEach((item) => item.release?.());
    throw error;
  }
  return { images: images[0], decoded: null, collage: { images, decoded }, workId: null, settings: null, meta: null, skipped: files.length - picked.length };
}

async function loadWorkSession(workId) {
  const studio = await store();
  const work = await studio.getWork(workId);
  if (!work) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
  if (work.kind === "collage") {
    const photos = await Promise.all(work.photoIds.map((id) => studio.getPhoto(id)));
    if (photos.some((item) => !item)) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
    const decoded = [];
    for (const item of photos) decoded.push(await decodeImage(new File([item.blob], "photo.jpg", { type: "image/jpeg" })));
    return { images: photos[0], decoded: null, collage: { images: photos, decoded }, workId, settings: work.settings, meta: work };
  }
  const photo = await studio.getPhoto(work.photoIds[0]);
  if (!photo) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
  const decoded = await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
  return { images: photo, decoded, workId, settings: work.settings, meta: work };
}

function mountDecorate(session) {
  const content = ui.ctx.elements.content;
  const message = h("div", { class: "ps-message-slot", id: "ps-decorate-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "ps-decorate-panel" });
  const saveButton = h("button", { type: "button", class: "ps-button", id: "ps-save-album" }, lineIcon(ICONS.heart), session.workId ? "変更を保存" : "アルバムに保存");
  const exportButton = h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-export" }, lineIcon(ICONS.download), "画像を書き出す");
  const shareButton = canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-share" }, lineIcon(ICONS.share), "共有する") : null;
  const actions = h("div", { class: "ps-actions" }, saveButton, h("div", { class: "ps-actions-sub" }, exportButton, shareButton));
  const collage = session.collage;
  const first = collage ? collage.decoded[0] : session.decoded;
  const editor = createFrameEditor(
    { source: first.source, width: first.width, height: first.height },
    {
      settings: session.settings,
      photos: collage ? collage.decoded.map((item) => ({ source: item.source, width: item.width, height: item.height })) : null,
      date: session.meta?.date || today(),
      idPrefix: "ps-editor",
      actions: [collage && session.skipped > 0 ? h("p", { class: "ps-notice", text: `コラージュは4枚までです。選んだ写真のうち、先頭の4枚を使っています。` }) : null, actions, message, panelSlot].filter(Boolean),
      onChangePhoto: collage ? null : (file) => changePhoto(file),
      onChange: () => {
        if (session.saved) message.replaceChildren();
        session.saved = false;
      },
    },
  );
  session.editor = editor;
  saveButton.addEventListener("click", () => (session.workId ? saveChanges(session, message) : openSavePanel(session, panelSlot, message)));
  exportButton.addEventListener("click", () => openExport(session, panelSlot, "export"));
  shareButton?.addEventListener("click", () => openExport(session, panelSlot, "share"));
  put(content, editor.element);
}

async function changePhoto(file) {
  const session = ui.session;
  if (!session) return;
  const message = document.getElementById("ps-decorate-message");
  message?.replaceChildren(h("p", { class: "ps-status", text: "写真を読み込んでいます…" }));
  try {
    const next = await loadFileSession(file);
    if (ui.session !== session) {
      next.decoded.release?.();
      return;
    }
    session.decoded.release?.();
    session.decoded = next.decoded;
    session.images = next.images;
    // 作品を編集し直している途中で写真を変えたら、新しい作品として保存する（前の作品の写真は上書きしない）
    session.workId = null;
    session.meta = null;
    session.editor.setPhoto({ source: next.decoded.source, width: next.decoded.width, height: next.decoded.height });
    const save = document.getElementById("ps-save-album");
    if (save) save.lastChild.textContent = "アルバムに保存";
    message?.replaceChildren();
  } catch (error) {
    message?.replaceChildren(h("p", { class: "ps-status is-error", text: photoErrorText(error) }));
  }
}

function openExport(session, slot, intent) {
  ui.ctx.playClickSound?.();
  const panel = createExportPanel({
    intent,
    idPrefix: "ps-export",
    getImage: (format) => session.editor.exportImage(format),
    onClose: () => slot.replaceChildren(),
  });
  slot.replaceChildren(panel.element);
  panel.element.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

async function albumOptions(selected) {
  const studio = await store();
  const albums = await studio.listAlbums();
  return h("select", { class: "pfe-select", id: "ps-save-album-select", "aria-label": "アルバム" }, albums.map((album) => h("option", { value: album.albumId, text: album.name, selected: album.albumId === selected })));
}

async function openSavePanel(session, slot, message) {
  ui.ctx.playClickSound?.();
  const settings = session.editor.getSettings();
  const select = await albumOptions(session.images.source === "seichi" ? "seichi" : "live");
  const title = h("input", { type: "text", id: "ps-save-title", maxlength: WORK_TITLE_MAX, value: settings.text.title, placeholder: "例：ライブに行った日" });
  const eventName = h("input", { type: "text", id: "ps-save-event", maxlength: WORK_EVENT_MAX, placeholder: "例：公演名・イベント名（あとで探せます）" });
  const date = h("input", { type: "date", id: "ps-save-date", value: settings.text.date || today() });
  const memo = h("textarea", { id: "ps-save-memo", maxlength: WORK_MEMO_MAX, rows: "2", placeholder: "メモ（なくてもよい）" });
  const go = h("button", { type: "button", class: "ps-button", id: "ps-save-confirm", text: "この内容で保存する" });
  const panel = h(
    "div",
    { class: "ps-save-panel", id: "ps-save-panel", role: "group", "aria-label": "アルバムに保存" },
    h("p", { class: "px-title", text: "アルバムに保存（この端末の中）" }),
    h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), select),
    h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
    h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
    h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
    h("label", { class: "pfe-field" }, h("span", { text: "メモ" }), memo),
    h("div", { class: "px-buttons" }, go, h("button", { type: "button", class: "ps-text-button", text: "やめる", onclick: () => slot.replaceChildren() })),
  );
  go.addEventListener("click", async () => {
    go.disabled = true;
    go.textContent = "保存しています…";
    try {
      const studio = await store();
      const current = session.editor.getSettings();
      const thumb = await sessionThumb(session, current);
      const result = await studio.addWork(
        { kind: session.collage ? "collage" : "frame", settings: current, title: title.value, eventName: eventName.value, date: date.value, memo: memo.value, albumId: select.value },
        session.collage ? session.collage.images : [session.images],
        thumb,
      );
      if (ui.session !== session) return;
      session.workId = result.work.workId;
      session.meta = result.work;
      session.saved = true;
      session.editor.markSaved();
      slot.replaceChildren();
      const save = document.getElementById("ps-save-album");
      if (save) save.lastChild.textContent = "変更を保存";
      showSaved(message, result.reusedPhotos > 0 ? "アルバムに保存しました（同じ写真がすでにあったので、写真は1枚分だけ持っています）。" : "アルバムに保存しました（この端末の中）。");
    } catch (error) {
      console.warn("[フォトスタジオ] 保存できませんでした", error);
      go.disabled = false;
      go.textContent = "この内容で保存する";
      message.replaceChildren(h("p", { class: "ps-status is-error", id: "ps-save-error", text: studioStoreErrorText(error) }));
    }
  });
  slot.replaceChildren(panel);
  panel.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

// アルバムの一覧の縮小画像（できあがり）
function sessionThumb(session, settings) {
  if (session.collage) return renderCollageThumb(session.collage.decoded, settings);
  return renderFrameThumb({ source: session.decoded.source, width: session.decoded.width, height: session.decoded.height }, settings);
}

function showSaved(message, text) {
  message.replaceChildren(
    h(
      "div",
      { class: "ps-saved", id: "ps-saved" },
      h("p", { class: "ps-status is-ok", text }),
      h(
        "div",
        { class: "px-buttons" },
        h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", id: "ps-saved-open-album", text: "アルバムを見る", onclick: () => push("album", {}) }),
        photoPickButton("続けてほかの写真を飾る", { className: "ps-text-button", id: "ps-saved-next", onFile: (file) => replaceTop("decorate", { file }) }),
      ),
    ),
  );
}

async function saveChanges(session, message) {
  try {
    const studio = await store();
    const current = session.editor.getSettings();
    const thumb = await sessionThumb(session, current);
    const record = await studio.updateWork(session.workId, { settings: current }, thumb);
    if (ui.session !== session) return;
    session.meta = record;
    session.saved = true;
    session.editor.markSaved();
    showSaved(message, "変更を保存しました。");
  } catch (error) {
    message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
  }
}

// ---- 思い出アルバム ----
function matchesQuery(work, query, albumName) {
  if (!query) return true;
  const haystack = [work.title, work.eventName, work.memo, work.date, formatFrameDate(work.date), work.settings?.text?.title, work.settings?.text?.sub, albumName].join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/[\s　]+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

async function renderAlbum(args = {}) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  let studio;
  let works = [];
  let albums = [];
  try {
    studio = await store();
    [works, albums] = await Promise.all([studio.listWorks(), studio.listAlbums()]);
  } catch (error) {
    if (stillCurrent(token)) put(content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (!stillCurrent(token)) return;
  if (!PHOTO_STUDIO_FEATURES.video) works = works.filter((work) => work.kind !== "video");
  const albumName = new Map(albums.map((album) => [album.albumId, album.name]));
  const search = h("input", { type: "search", class: "ps-search", id: "ps-album-search", placeholder: "公演名・日付・メモで探す", value: ui.albumQuery, "aria-label": "アルバムを探す" });
  const chips = h("div", { class: "ps-chips", role: "radiogroup", "aria-label": "アルバムを選ぶ", id: "ps-album-chips" });
  const grid = h("div", { class: "ps-grid", id: "ps-album-grid" });
  const summary = h("p", { class: "ps-note", id: "ps-album-summary" });
  const filters = [{ id: "all", name: "すべて" }, { id: "fav", name: "お気に入り" }, ...albums.map((album) => ({ id: album.albumId, name: album.name }))];
  const drawChips = () => {
    chips.replaceChildren(
      ...filters.map((filter) =>
        h("button", {
          type: "button",
          class: "ps-chip",
          role: "radio",
          "aria-checked": ui.albumFilter === filter.id ? "true" : "false",
          dataset: { album: filter.id },
          text: filter.name,
          onclick: () => {
            ui.albumFilter = filter.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
    );
  };
  const drawGrid = () => {
    releaseUrls();
    const shown = works.filter((work) => (ui.albumFilter === "all" ? true : ui.albumFilter === "fav" ? work.favorite : work.albumId === ui.albumFilter)).filter((work) => matchesQuery(work, ui.albumQuery.trim(), albumName.get(work.albumId)));
    summary.textContent = works.length === 0 ? "" : `${shown.length}件${shown.length !== works.length ? `（全部で ${works.length}件）` : ""}`;
    grid.replaceChildren(
      ...shown.map((work) =>
        h(
          "button",
          { type: "button", class: "ps-work-tile", dataset: { workId: work.workId }, onclick: () => push("work", { workId: work.workId }) },
          h("img", { src: objectUrl(work.thumb), alt: work.title || work.eventName || "作品", loading: "lazy", decoding: "async", width: String(work.thumbWidth || 300), height: String(work.thumbHeight || 300) }),
          work.favorite ? h("span", { class: "ps-work-fav", "aria-label": "お気に入り" }, lineIcon(ICONS.heart)) : null,
          // 動画：再生マークと長さ（一覧では再生しない。押したときだけ）
          work.kind === "video" ? h("span", { class: "ps-video-badge", "aria-label": work.duration > 0 ? `動画 ${formatClock(work.duration)}` : "動画" }, "▶ ", work.duration > 0 ? formatClock(work.duration) : "動画") : null,
          work.kind === "collage" ? h("span", { class: "ps-kind-badge", text: `${work.photoIds.length}枚` }) : null,
          h("span", { class: "ps-work-caption" }, h("b", { text: work.title || work.eventName || albumName.get(work.albumId) || "作品" }), h("small", { text: work.date ? formatFrameDate(work.date) : "" })),
        ),
      ),
    );
    if (works.length === 0) grid.replaceChildren(h("div", { class: "ps-empty" }, h("p", { text: "まだ作品がありません。［写真を飾る］で作って、［アルバムに保存］を押すとここに並びます。" }), frameSampleStrip({ id: "ps-album-samples", sampleIndex: 1 })));
    else if (shown.length === 0) grid.replaceChildren(h("p", { class: "ps-empty", text: "見つかりませんでした。言葉を変えるか、「すべて」を選んでください。" }));
  };
  search.addEventListener("input", () => {
    ui.albumQuery = search.value;
    drawGrid();
  });
  drawChips();
  drawGrid();
  const manageSlot = h("div", { class: "ps-panel-slot", id: "ps-album-manage" });
  const manageButton = h("button", { type: "button", class: "ps-text-button", id: "ps-album-manage-toggle", text: "アルバムを整理する（足す・名前を変える・消す）", onclick: () => (manageSlot.childElementCount ? manageSlot.replaceChildren() : renderAlbumManager(manageSlot)) });
  put(
    content,
    h("div", { class: "ps-album-tools" }, search, chips),
    summary,
    grid,
    manageButton,
    manageSlot,
    studio.persistent ? null : h("p", { class: "ps-notice ps-notice--warn", text: "この端末のブラウザでは、アプリを閉じると作品が消えます（プライベートブラウズなど）。" }),
    h("p", { class: "ps-note", text: "作品はこの端末の中だけにあります。機種変更・ブラウザのデータ削除で消えるので、残したい作品は［画像を書き出す］で端末の写真にも保存してください。" }),
  );
  if (args.focusSearch) search.focus();
}

function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// アルバムの整理：足す・名前を変える・消す（自分で作ったアルバムだけ。中の作品は「その他」へ移す。作品は消さない）
async function renderAlbumManager(slot) {
  const studio = await store();
  const albums = await studio.listAlbums();
  const message = h("p", { class: "ps-status", role: "status", id: "ps-album-manage-message" });
  const nameInput = h("input", { type: "text", id: "ps-album-new-name", maxlength: "20", placeholder: "新しいアルバムの名前（例：推しの誕生日）" });
  const rows = albums.map((album) => {
    const input = h("input", { type: "text", maxlength: "20", value: album.name, "aria-label": `${album.name}の名前`, dataset: { albumId: album.albumId } });
    return h(
      "div",
      { class: "ps-album-row", dataset: { albumId: album.albumId } },
      input,
      h("button", {
        type: "button",
        class: "pfe-chip",
        text: "名前を保存",
        onclick: async () => {
          try {
            await studio.renameAlbum(album.albumId, input.value);
            message.textContent = "名前を変えました。";
            render();
          } catch (error) {
            message.textContent = studioStoreErrorText(error);
          }
        },
      }),
      album.builtIn
        ? null
        : h("button", {
            type: "button",
            class: "pfe-chip ps-chip-danger",
            text: "消す",
            dataset: { deleteAlbum: album.albumId },
            onclick: async (event) => {
              const count = await studio.countWorksInAlbum(album.albumId);
              const confirmBox = h(
                "div",
                { class: "ps-confirm ps-confirm--inline", id: "ps-album-delete-confirm" },
                h("p", { class: "ps-confirm-title", text: `アルバム「${album.name}」を消しますか？` }),
                h("p", { class: "ps-confirm-text", text: count > 0 ? `中の作品 ${count}件は消さずに「その他」へ移します。` : "中に作品はありません。" }),
                h(
                  "div",
                  { class: "ps-confirm-buttons" },
                  h("button", {
                    type: "button",
                    class: "ps-button ps-button--danger",
                    id: "ps-album-delete-yes",
                    text: "アルバムを消す",
                    onclick: async () => {
                      try {
                        const moved = await studio.deleteAlbum(album.albumId);
                        if (ui.albumFilter === album.albumId) ui.albumFilter = "all";
                        render();
                        document.getElementById("ps-album-summary")?.after(h("p", { class: "ps-status is-ok", text: `アルバムを消しました（作品 ${moved}件は「その他」へ移しました）。` }));
                      } catch (error) {
                        message.textContent = studioStoreErrorText(error);
                      }
                    },
                  }),
                  h("button", { type: "button", class: "ps-button ps-button--ghost", text: "やめる", onclick: () => confirmBox.remove() }),
                ),
              );
              event.target.closest(".ps-album-row").after(confirmBox);
            },
          }),
    );
  });
  slot.replaceChildren(
    h(
      "div",
      { class: "ps-save-panel ps-album-manager" },
      h("p", { class: "px-title", text: "アルバムを整理する" }),
      h(
        "div",
        { class: "ps-album-row" },
        nameInput,
        h("button", {
          type: "button",
          class: "pfe-chip",
          id: "ps-album-add",
          text: "足す",
          onclick: async () => {
            try {
              await studio.addAlbum(nameInput.value);
              render();
            } catch (error) {
              message.textContent = studioStoreErrorText(error);
            }
          },
        }),
      ),
      rows,
      h("p", { class: "ps-note", text: "初めからあるアルバム（ライブ・イベント・グッズ・聖地巡礼・その他）は、名前だけ変えられます。" }),
      message,
    ),
  );
}

// ---- バックアップ・復元（写真・作品・アルバム・ストーリー。動画は入らない） ----
async function renderBackup() {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const studio = await store();
  const works = await studio.listWorks();
  if (!stillCurrent(token)) return;
  const videoCount = works.filter((work) => work.kind === "video").length;
  const exportStatus = h("p", { class: "ps-status", role: "status", id: "ps-backup-export-status" });
  const restoreStatus = h("div", { class: "ps-message-slot", role: "status", "aria-live": "polite", id: "ps-backup-restore-status" });
  const exportButton = h("button", {
    type: "button",
    class: "ps-button",
    id: "ps-backup-export",
    text: "バックアップを書き出す",
    onclick: async () => {
      exportButton.disabled = true;
      exportStatus.textContent = "ファイルを作っています…";
      try {
        const backup = await import("./photoStudioBackup.js");
        const built = await backup.buildStudioBackupBlob(studio, { onProgress: ({ done, total }) => (exportStatus.textContent = `写真を入れています（${done}／${total}）…`) });
        const result = await deliverImage(built.blob, { fileName: backup.studioBackupFileName() });
        exportStatus.className = `ps-status${result.method === "failed" ? " is-error" : " is-ok"}`;
        exportStatus.textContent =
          result.method === "failed"
            ? "書き出せませんでした。"
            : `${result.method === "shared" ? "共有シートを開きました" : result.method === "cancelled" ? "共有シートを閉じました（保存していません）" : "ダウンロードを始めました"}：写真 ${built.photoCount}枚・作品 ${built.workCount}件${built.videoWorks > 0 ? `（動画の作品 ${built.videoWorks}件は入っていません）` : ""}。`;
      } catch (error) {
        exportStatus.className = "ps-status is-error";
        exportStatus.textContent = "バックアップを作れませんでした（端末のメモリーが足りない可能性があります）。";
      }
      exportButton.disabled = false;
    },
  });
  const restoreInput = h("input", { type: "file", accept: "application/json,.json", class: "ps-file-input", id: "ps-backup-file", "aria-label": "バックアップのファイルを選ぶ" });
  restoreInput.addEventListener("change", async () => {
    const file = restoreInput.files?.[0];
    restoreInput.value = "";
    if (!file) return;
    restoreStatus.replaceChildren(h("p", { class: "ps-status", text: "読み込んでいます（今の作品は消しません）…" }));
    const backup = await import("./photoStudioBackup.js");
    try {
      const result = await backup.restoreStudioBackup(file, studio);
      restoreStatus.replaceChildren(
        h("p", {
          class: "ps-status is-ok",
          id: "ps-backup-restored",
          text: `戻しました：作品 ${result.worksAdded}件・写真 ${result.photosAdded}枚${result.albumsAdded ? `・アルバム ${result.albumsAdded}` : ""}${result.storiesAdded ? `・ストーリー ${result.storiesAdded}` : ""}。すでにあった ${result.worksSkipped}件・${result.photosSkipped}枚は足していません（重ねて作らない）。`,
        }),
        result.videoWorksNotIncluded > 0 ? h("p", { class: "ps-note", text: `このファイルには動画が入っていません（動画の作品 ${result.videoWorksNotIncluded}件は戻りません）。` }) : null,
      );
    } catch (error) {
      restoreStatus.replaceChildren(h("p", { class: "ps-status is-error", text: backup.studioBackupErrorText(error) }));
    }
  });
  put(
    content,
    h(
      "section",
      { class: "ps-save-panel" },
      h("p", { class: "px-title", text: "バックアップを書き出す" }),
      h("p", { class: "ps-note", text: "フォトスタジオの写真・作品（フレームの設定・コラージュ）・アルバム・ストーリー・メモを、1つのファイル（.json）にします。機種変更やブラウザのデータ削除に備えて、ときどき書き出して、端末のファイル・クラウドに残してください。" }),
      h("p", { class: "ps-notice ps-notice--warn", id: "ps-backup-video-note", text: `動画はこのファイルに入りません${videoCount > 0 ? `（いま動画の作品が ${videoCount}件あります）` : ""}。動画は、動画の画面の［元の動画を書き出す］で1本ずつ端末に戻せます。元の動画は端末の写真アプリに残してください。` }),
      exportButton,
      exportStatus,
    ),
    h(
      "section",
      { class: "ps-save-panel" },
      h("p", { class: "px-title", text: "バックアップから戻す" }),
      h("p", { class: "ps-note", text: "足すだけです。今の作品は消さず、同じ写真・同じ作品は重ねて作りません。聖地巡礼のバックアップは、聖地巡礼の「バックアップ・復元」から戻してください。" }),
      h("label", { class: "ps-button ps-button--ghost ps-file-button" }, "ファイルを選んで戻す", restoreInput),
      restoreStatus,
    ),
  );
}

// ---- 動画を飾る（第2段階）。中身は js/photoStudioVideo.js（開いたときだけ読む） ----
function endVideoSession() {
  const session = ui.video;
  if (!session) return;
  session.editor?.destroy();
  session.loaded?.release();
  session.poster?.release?.();
  ui.video = null;
}

async function renderVideo(args = {}) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const status = h("p", { class: "ps-status", role: "status", text: "動画を読み込んでいます…" });
  put(content, status);
  endVideoSession();
  let videoModule;
  let session;
  try {
    videoModule = await import("./photoStudioVideo.js");
    const studio = await store();
    let blob = args.file;
    let work = null;
    if (args.workId) {
      work = await studio.getWork(args.workId);
      const record = work ? await studio.getVideo(work.videoId) : null;
      if (!record) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
      blob = record.blob;
    }
    const loaded = await videoModule.loadVideoBlob(blob);
    session = { loaded, file: args.file ?? null, workId: work?.workId ?? null, work, blob, size: blob.size };
    if (!stillCurrent(token)) {
      loaded.release();
      return;
    }
    session.poster = (await videoModule.capturePoster(loaded.video)) ?? videoModule.placeholderPoster(loaded.width, loaded.height);
    loaded.video.currentTime = 0;
  } catch (error) {
    if (!stillCurrent(token)) return;
    status.className = "ps-status is-error";
    status.textContent = error?.name === "PhotoStudioStoreError" ? studioStoreErrorText(error) : videoModule ? videoModule.videoErrorText(error) : "動画の機能を読み込めませんでした。";
    put(content, photoPickButton("別の動画を選ぶ", { className: "ps-button", accept: "video/*", id: "ps-pick-video-again", onFile: (file) => replaceTop("video", { file }) }));
    return;
  }
  if (!stillCurrent(token)) {
    session.loaded.release();
    return;
  }
  ui.video = session;
  const message = h("div", { class: "ps-message-slot", id: "ps-video-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "ps-video-panel" });
  const badge = h("p", { class: `ps-video-state${session.workId ? " is-saved" : ""}`, id: "ps-video-state", text: session.workId ? "アルバムに保存してある動画です（この端末の中）。" : "一時的に表示しています（まだ保存していません。アプリを閉じると消えます）。" });
  const saveButton = h("button", { type: "button", class: "ps-button", id: "ps-video-save" }, lineIcon(ICONS.heart), session.workId ? "フレームの変更を保存" : "アルバムに保存（動画も保存）");
  const grabButton = h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-video-grab" }, lineIcon(ICONS.photo), "この場面を写真にする");
  const exportOriginal = session.workId ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-video-export-original" }, lineIcon(ICONS.download), "元の動画を書き出す") : null;
  const remove = session.workId ? h("button", { type: "button", class: "ps-text-button ps-text-button--danger", id: "ps-video-delete" }, lineIcon(ICONS.trash), "この動画の作品を消す") : null;
  const actions = h(
    "div",
    { class: "ps-actions" },
    badge,
    saveButton,
    h("div", { class: "ps-actions-sub" }, grabButton, exportOriginal),
    h("p", { class: "ps-note", id: "ps-video-export-note", text: videoModule.VIDEO_EXPORT_NOTE }),
  );
  const editor = createFrameEditor(
    { source: session.poster.source, width: session.loaded.width, height: session.loaded.height },
    { video: session.loaded.video, settings: session.work?.settings ?? null, date: session.work?.date || today(), idPrefix: "ps-video-editor", actions: [actions, message, panelSlot, remove] },
  );
  session.editor = editor;
  grabButton.addEventListener("click", async () => {
    try {
      const file = await videoModule.grabFrameAsFile(session.loaded.video);
      push("decorate", { file });
    } catch (error) {
      message.replaceChildren(h("p", { class: "ps-status is-error", text: videoModule.videoErrorText(error) }));
    }
  });
  exportOriginal?.addEventListener("click", async () => {
    const extension = /webm/.test(session.blob.type) ? "webm" : /quicktime/.test(session.blob.type) ? "mov" : "mp4";
    const result = await deliverImage(session.blob, { fileName: `equal-love-video-${Date.now().toString(36)}.${extension}` });
    message.replaceChildren(
      h("p", { class: `ps-status${result.method === "failed" ? " is-error" : " is-ok"}`, text: result.method === "failed" ? "書き出せませんでした。" : result.method === "downloaded" ? "元の動画のダウンロードを始めました（フレームは付きません）。" : result.method === "shared" ? "共有シートを開きました（元の動画。フレームは付きません）。" : "共有シートを閉じました（保存していません）。" }),
      h("p", { class: "ps-note", text: videoModule.VIDEO_SHARE_NOTE }),
    );
  });
  remove?.addEventListener("click", () => {
    panelSlot.replaceChildren(
      h(
        "div",
        { class: "ps-confirm ps-confirm--inline", id: "ps-video-delete-confirm" },
        h("p", { class: "ps-confirm-title", text: "この動画の作品を消しますか？" }),
        h("p", { class: "ps-confirm-text", text: "アプリの中の動画のコピーとフレームの設定が消えます。元に戻せません。端末の写真アプリの元の動画は消えません。" }),
        h(
          "div",
          { class: "ps-confirm-buttons" },
          h("button", {
            type: "button",
            class: "ps-button ps-button--danger",
            id: "ps-video-delete-yes",
            text: "消す",
            onclick: async () => {
              try {
                await (await store()).removeWork(session.workId);
                goBackInPhotoStudio({ force: true });
              } catch (error) {
                message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
              }
            },
          }),
          h("button", { type: "button", class: "ps-button ps-button--ghost", text: "やめる", onclick: () => panelSlot.replaceChildren() }),
        ),
      ),
    );
  });
  saveButton.addEventListener("click", async () => {
    const studio = await store();
    const settings = editor.getSettings();
    const poster = { source: session.poster.source, width: session.loaded.width, height: session.loaded.height };
    if (session.workId) {
      try {
        const thumb = await renderFrameThumb(poster, settings);
        await studio.updateWork(session.workId, { settings }, thumb);
        editor.markSaved();
        message.replaceChildren(h("p", { class: "ps-status is-ok", text: "フレームの変更を保存しました。" }));
      } catch (error) {
        message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
      }
      return;
    }
    // 保存の前に、空きを見積もる（見積もりは目安。実際の失敗も正しく出す）
    const estimate = await videoModule.estimateVideoSave(session.size);
    const go = h("button", { type: "button", class: `ps-button${estimate.verdict === "tight" ? " ps-button--ghost" : ""}`, id: "ps-video-save-confirm", text: estimate.verdict === "tight" ? "それでも保存する" : "保存する", hidden: estimate.verdict === "too-large" });
    const select = await albumOptions("live");
    const title = h("input", { type: "text", id: "ps-video-title", maxlength: WORK_TITLE_MAX, placeholder: "例：ライブの帰り道" });
    const eventName = h("input", { type: "text", id: "ps-video-event", maxlength: WORK_EVENT_MAX, placeholder: "公演名・イベント名" });
    panelSlot.replaceChildren(
      h(
        "div",
        { class: "ps-save-panel", id: "ps-video-save-panel", dataset: { verdict: estimate.verdict } },
        h("p", { class: "px-title", text: "動画をアルバムに保存（この端末の中）" }),
        h("p", { class: `ps-notice${estimate.verdict === "ok" || estimate.verdict === "unknown" ? "" : " ps-notice--warn"}`, id: "ps-video-estimate", text: videoModule.estimateText(estimate) }),
        estimate.verdict === "too-large" ? null : h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), select),
        estimate.verdict === "too-large" ? null : h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
        estimate.verdict === "too-large" ? null : h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
        h("div", { class: "px-buttons" }, estimate.verdict === "tight" ? h("button", { type: "button", class: "ps-button", text: "保存しない", id: "ps-video-save-cancel", onclick: () => panelSlot.replaceChildren() }) : null, go, estimate.verdict === "tight" ? null : h("button", { type: "button", class: "ps-text-button", text: estimate.verdict === "too-large" ? "閉じる" : "やめる", onclick: () => panelSlot.replaceChildren() })),
      ),
    );
    go.addEventListener("click", async () => {
      go.disabled = true;
      go.textContent = "保存しています…";
      try {
        const thumb = await renderFrameThumb(poster, editor.getSettings());
        const posterBlob = session.poster.blob ?? null;
        const result = await studio.addVideoWork(
          { settings: editor.getSettings(), title: title.value, eventName: eventName.value, date: editor.getSettings().text.date || today(), albumId: select.value, duration: session.loaded.duration },
          { blob: session.blob, type: session.blob.type, width: session.loaded.width, height: session.loaded.height, duration: session.loaded.duration, poster: posterBlob },
          thumb,
        );
        // 本当に入ったかを読み直して確かめてから「保存しました」と出す
        const check = await studio.getVideo(result.video.videoId);
        if (!check || check.size !== session.size) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "write" });
        session.workId = result.work.workId;
        session.work = result.work;
        editor.markSaved();
        panelSlot.replaceChildren();
        badge.className = "ps-video-state is-saved";
        badge.textContent = "アルバムに保存しました（この端末の中に動画のコピーがあります。元の動画はそのまま）。";
        saveButton.lastChild.textContent = "フレームの変更を保存";
        message.replaceChildren(h("p", { class: "ps-status is-ok", id: "ps-video-saved", text: "動画をアルバムに保存しました。" }));
      } catch (error) {
        go.disabled = false;
        go.textContent = "もう一度保存する";
        message.replaceChildren(h("p", { class: "ps-status is-error", id: "ps-video-save-error", text: `${studioStoreErrorText(error)}（動画は保存されていません）` }));
      }
    });
  });
  content.replaceChildren(editor.element);
}

// ---- 推し活ストーリー（第2段階）。中身は js/photoStudioStory.js（開いたときだけ読む） ----
async function storyApi(token) {
  const studio = await store();
  return {
    store: studio,
    push,
    objectUrl,
    isCurrent: () => stillCurrent(token),
    videoEnabled: PHOTO_STUDIO_FEATURES.video,
    errorText: studioStoreErrorText,
    back: () => goBackInPhotoStudio({ force: true }),
  };
}

async function renderStories() {
  const token = ui.renderToken;
  const module = await import("./photoStudioStory.js");
  if (stillCurrent(token)) await module.renderStoryList(ui.ctx.elements.content, await storyApi(token));
}

async function renderStoryEditMode(args) {
  const token = ui.renderToken;
  const module = await import("./photoStudioStory.js");
  if (stillCurrent(token)) await module.renderStoryEdit(ui.ctx.elements.content, await storyApi(token), args);
}

// ---- 作品1つ ----
async function renderWork(args) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  let studio;
  let work;
  let photo;
  let albums;
  try {
    studio = await store();
    work = await studio.getWork(args.workId);
    if (work?.kind === "video") {
      // 動画の作品は、動くフォトカードの画面で見る
      ui.stack[ui.stack.length - 1] = { mode: "video", args: { workId: work.workId } };
      render();
      return;
    }
    photo = work ? await studio.getPhoto(work.photoIds[0]) : null;
    albums = await studio.listAlbums();
  } catch (error) {
    if (stillCurrent(token)) put(content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (!stillCurrent(token)) return;
  if (!work || !photo) {
    put(content, h("p", { class: "ps-empty", text: "この作品は見つかりませんでした（ほかの画面で消した可能性があります）。" }));
    return;
  }
  const canvas = h("canvas", { class: "ps-work-canvas", id: "ps-work-canvas", role: "img", "aria-label": work.title || "作品" });
  const stage = h("div", { class: "ps-work-stage" }, canvas);
  let decoded = null;
  let decodedList = null;
  const decodeAll = async () => {
    if (work.kind !== "collage") return [await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }))];
    const photos = await Promise.all(work.photoIds.map((id) => studio.getPhoto(id)));
    const list = [];
    for (const item of photos) list.push(await decodeImage(new File([item.blob], "photo.jpg", { type: "image/jpeg" })));
    return list;
  };
  decodeAll()
    .then(async (images) => {
      decodedList = images;
      decoded = images[0];
      if (!stillCurrent(token)) return images.forEach((image) => image.release());
      await loadFrameFonts();
      if (stillCurrent(token)) {
        if (work.kind === "collage") renderCollagePreview(canvas, work.settings, images, { maxLong: 1400 });
        else renderFramePreview(canvas, work.settings, images[0], { maxLong: 1400 });
      }
      canvas.dataset.ready = "1";
    })
    .catch(() => {
      if (stillCurrent(token)) stage.replaceChildren(h("img", { class: "ps-work-image", src: objectUrl(work.thumb), alt: work.title || "作品" }));
    });
  const message = h("div", { class: "ps-message-slot", id: "ps-work-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "ps-work-panel" });
  const fav = h("button", {
    type: "button",
    class: "ps-chip ps-fav-toggle",
    id: "ps-work-fav",
    "aria-pressed": work.favorite ? "true" : "false",
    text: work.favorite ? "♥ お気に入り" : "♡ お気に入りにする",
    onclick: async () => {
      try {
        work = await studio.updateWork(work.workId, { favorite: !work.favorite });
        fav.setAttribute("aria-pressed", work.favorite ? "true" : "false");
        fav.textContent = work.favorite ? "♥ お気に入り" : "♡ お気に入りにする";
      } catch (error) {
        message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
      }
    },
  });
  const title = h("input", { type: "text", id: "ps-work-title", maxlength: WORK_TITLE_MAX, value: work.title, placeholder: "タイトル" });
  const eventName = h("input", { type: "text", id: "ps-work-event", maxlength: WORK_EVENT_MAX, value: work.eventName, placeholder: "公演名・イベント名" });
  const date = h("input", { type: "date", id: "ps-work-date", value: work.date });
  const memo = h("textarea", { id: "ps-work-memo", maxlength: WORK_MEMO_MAX, rows: "2", value: work.memo, placeholder: "メモ" });
  const album = h("select", { class: "pfe-select", id: "ps-work-album", "aria-label": "アルバム" }, albums.map((item) => h("option", { value: item.albumId, text: item.name, selected: item.albumId === work.albumId })));
  const saveInfo = h("button", {
    type: "button",
    class: "ps-button ps-button--ghost ps-button--small",
    id: "ps-work-save-info",
    text: "情報を保存",
    onclick: async () => {
      try {
        work = await studio.updateWork(work.workId, { title: title.value, eventName: eventName.value, date: date.value, memo: memo.value, albumId: album.value });
        message.replaceChildren(h("p", { class: "ps-status is-ok", text: "情報を保存しました。" }));
      } catch (error) {
        message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
      }
    },
  });
  const getImage = async (format) => {
    if (!decodedList) {
      decodedList = await decodeAll();
      decoded = decodedList[0];
    }
    if (work.kind === "collage") return exportCollageImage(decodedList, work.settings, { format });
    return exportFramedImage(decoded, work.settings, { format });
  };
  const openPanel = (intent) => {
    const panel = createExportPanel({ intent, idPrefix: "ps-work-export", getImage, onClose: () => panelSlot.replaceChildren() });
    panelSlot.replaceChildren(panel.element);
  };
  const remove = h("button", { type: "button", class: "ps-text-button ps-text-button--danger", id: "ps-work-delete" }, lineIcon(ICONS.trash), "この作品を消す");
  remove.addEventListener("click", () => {
    panelSlot.replaceChildren(
      h(
        "div",
        { class: "ps-confirm ps-confirm--inline", id: "ps-work-delete-confirm", role: "group", "aria-label": "消す確認" },
        h("p", { class: "ps-confirm-title", text: "この作品を消しますか？" }),
        h("p", { class: "ps-confirm-text", text: "アプリの中の作品（フレームの設定・写真のコピー）が消えます。元に戻せません。端末の写真アプリの元の写真は消えません。" }),
        h(
          "div",
          { class: "ps-confirm-buttons" },
          h("button", {
            type: "button",
            class: "ps-button ps-button--danger",
            id: "ps-work-delete-yes",
            text: "消す",
            onclick: async () => {
              try {
                await studio.removeWork(work.workId);
                decodedList?.forEach((image) => image.release?.());
                goBackInPhotoStudio({ force: true });
              } catch (error) {
                message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
              }
            },
          }),
          h("button", { type: "button", class: "ps-button ps-button--ghost", text: "やめる", onclick: () => panelSlot.replaceChildren() }),
        ),
      ),
    );
  });
  put(
    content,
    stage,
    h(
      "div",
      { class: "ps-actions" },
      h("button", { type: "button", class: "ps-button", id: "ps-work-edit", onclick: () => push("decorate", { workId: work.workId }) }, lineIcon(ICONS.edit), "フレームを編集し直す"),
      h(
        "div",
        { class: "ps-actions-sub" },
        h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-export", onclick: () => openPanel("export") }, lineIcon(ICONS.download), "画像を書き出す"),
        canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-share", onclick: () => openPanel("share") }, lineIcon(ICONS.share), "共有する") : null,
      ),
    ),
    message,
    panelSlot,
    h(
      "details",
      { class: "ps-work-info", id: "ps-work-info" },
      h("summary", { text: "タイトル・公演・メモ・アルバム" }),
      fav,
      h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
      h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
      h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
      h("label", { class: "pfe-field" }, h("span", { text: "メモ" }), memo),
      h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), album),
      saveInfo,
    ),
    h("p", { class: "ps-note", text: `作った日：${new Date(work.createdAt).toLocaleDateString("ja-JP")}・この端末だけに保存` }),
    remove,
  );
}

// ---- 聖地巡礼の写真から選ぶ（読むだけ。聖地巡礼の DB は書き換えない） ----
async function renderSeichiPick() {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  if (!hasSeichiPhotos()) {
    put(content, h("p", { class: "ps-empty", text: "聖地巡礼で保存した写真はまだありません。" }));
    return;
  }
  let photos = [];
  try {
    const module = ui.ctx.loadSeichiPhotoStore ? await ui.ctx.loadSeichiPhotoStore() : await import("./seichiPhotoStore.js");
    photos = await (await module.getSharedSeichiPhotoStore()).list();
  } catch {
    if (stillCurrent(token)) put(content, h("p", { class: "ps-status is-error", text: "聖地巡礼の写真を読み込めませんでした。" }));
    return;
  }
  if (!stillCurrent(token)) return;
  put(
    content,
    h("p", { class: "ps-note", text: "聖地巡礼で保存した写真です。飾っても、聖地巡礼の写真はそのまま残ります。" }),
    h(
      "div",
      { class: "ps-grid", id: "ps-seichi-grid" },
      photos.length === 0
        ? h("p", { class: "ps-empty", text: "聖地巡礼で保存した写真はまだありません。" })
        : photos.map((photo) =>
            h(
              "button",
              { type: "button", class: "ps-work-tile", dataset: { photoId: photo.photoId }, onclick: () => push("decorate", { file: { seichiRecord: photo }, source: "seichi" }) },
              h("img", { src: objectUrl(photo.thumb ?? photo.blob), alt: `${formatFrameDate(photo.date)}の写真`, loading: "lazy", decoding: "async" }),
              h("span", { class: "ps-work-caption" }, h("small", { text: formatFrameDate(photo.date) })),
            ),
          ),
    ),
  );
}

// テスト用：今の状態
export function getPhotoStudioUiStateForTest() {
  return { stack: ui.stack.map((item) => item.mode), hasSession: Boolean(ui.session), workId: ui.session?.workId ?? null, editor: ui.session?.editor ?? null };
}
export { SNS_RULE_NOTE };
