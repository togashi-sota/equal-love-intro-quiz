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
import { renderFrameThumb, renderFramePreview, exportFramedImage, loadFrameFonts } from "./photoFrameRender.js";
import { createExportPanel, canShareImages, SNS_RULE_NOTE } from "./photoExport.js";
import { h, put, photoPickButton, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate } from "./photoFrameModel.js";

export const STUDIO_NAME = "推しフォトスタジオ";
const MODE_TITLES = { top: STUDIO_NAME, decorate: "写真を飾る", album: "思い出アルバム", work: "作品", seichiPick: "聖地巡礼の写真から選ぶ" };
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
  ui.session = null;
}

export function initPhotoStudioScreen(ctx) {
  ui.ctx = ctx;
  ui.stack = [];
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
  ui.ctx.playBackSound?.();
  const leaving = ui.stack.pop();
  if (leaving?.mode === "decorate") endSession();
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

function showLeaveConfirm() {
  const content = ui.ctx.elements.content;
  content.querySelector(".ps-confirm-layer")?.remove();
  const layer = h(
    "div",
    { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", "aria-labelledby": "ps-leave-title", id: "ps-leave-confirm" },
    h(
      "div",
      { class: "ps-confirm" },
      h("p", { class: "ps-confirm-title", id: "ps-leave-title", text: ui.session?.workId ? "変更を保存していません" : "まだアルバムに保存していません" }),
      h("p", { class: "ps-confirm-text", text: "保存せずに戻ると、いまの飾りは消えます（元の写真はそのままです）。" }),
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
  if (top.mode !== "decorate") {
    endSession();
  }
  releaseUrls();
  ui.renderToken += 1;
  const { title, content } = ui.ctx.elements;
  if (title) title.textContent = MODE_TITLES[top.mode] ?? STUDIO_NAME;
  content.replaceChildren();
  content.dataset.studioMode = top.mode;
  if (top.mode === "decorate") renderDecorate(top.args);
  else if (top.mode === "album") renderAlbum(top.args);
  else if (top.mode === "work") renderWork(top.args);
  else if (top.mode === "seichiPick") renderSeichiPick();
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
    h(
      "div",
      { class: "ps-top-links" },
      h("button", { type: "button", class: "ps-tile", id: "ps-open-album", onclick: () => push("album", {}) }, lineIcon(ICONS.album), h("span", { class: "ps-tile-texts" }, h("b", { text: "思い出アルバム" }), count)),
      h("button", { type: "button", class: "ps-tile", id: "ps-open-search", onclick: () => push("album", { focusSearch: true }) }, lineIcon(ICONS.search), h("span", { class: "ps-tile-texts" }, h("b", { text: "思い出を振り返る" }), h("small", { text: "公演名・日付・メモで探す" }))),
    ),
    hasSeichiPhotos() ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-seichi-pick", text: "聖地巡礼で保存した写真を飾る", onclick: () => push("seichiPick", {}) }) : null,
    h("p", { class: "ps-note ps-privacy", text: "写真はこの端末の中だけで扱います（アプリの外へ送りません・自動で公開しません）。選んだだけでは保存しません。" }),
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
    status.textContent = error?.code && error.name === "PhotoStudioStoreError" ? studioStoreErrorText(error) : photoErrorText(error);
    put(content, photoPickButton("別の写真を選ぶ", { className: "ps-button", id: "ps-pick-again", onFile: (file) => replaceTop("decorate", { file }) }));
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

async function loadWorkSession(workId) {
  const studio = await store();
  const work = await studio.getWork(workId);
  if (!work) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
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
  const editor = createFrameEditor(
    { source: session.decoded.source, width: session.decoded.width, height: session.decoded.height },
    {
      settings: session.settings,
      date: session.meta?.date || today(),
      idPrefix: "ps-editor",
      actions: [actions, message, panelSlot],
      onChangePhoto: (file) => changePhoto(file),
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
      const thumb = await renderFrameThumb({ source: session.decoded.source, width: session.decoded.width, height: session.decoded.height }, current);
      const result = await studio.addWork(
        { kind: "frame", settings: current, title: title.value, eventName: eventName.value, date: date.value, memo: memo.value, albumId: select.value },
        [session.images],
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
    const thumb = await renderFrameThumb({ source: session.decoded.source, width: session.decoded.width, height: session.decoded.height }, current);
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
          h("span", { class: "ps-work-caption" }, h("b", { text: work.title || work.eventName || albumName.get(work.albumId) || "作品" }), h("small", { text: work.date ? formatFrameDate(work.date) : "" })),
        ),
      ),
    );
    if (works.length === 0) grid.replaceChildren(h("p", { class: "ps-empty", text: "まだ作品がありません。［写真を飾る］で作って、［アルバムに保存］を押すとここに並びます。" }));
    else if (shown.length === 0) grid.replaceChildren(h("p", { class: "ps-empty", text: "見つかりませんでした。言葉を変えるか、「すべて」を選んでください。" }));
  };
  search.addEventListener("input", () => {
    ui.albumQuery = search.value;
    drawGrid();
  });
  drawChips();
  drawGrid();
  put(
    content,
    h("div", { class: "ps-album-tools" }, search, chips),
    summary,
    grid,
    studio.persistent ? null : h("p", { class: "ps-notice ps-notice--warn", text: "この端末のブラウザでは、アプリを閉じると作品が消えます（プライベートブラウズなど）。" }),
    h("p", { class: "ps-note", text: "作品はこの端末の中だけにあります。機種変更・ブラウザのデータ削除で消えるので、残したい作品は［画像を書き出す］で端末の写真にも保存してください。" }),
  );
  if (args.focusSearch) search.focus();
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
  decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }))
    .then(async (image) => {
      decoded = image;
      if (!stillCurrent(token)) return image.release();
      await loadFrameFonts();
      if (stillCurrent(token)) renderFramePreview(canvas, work.settings, image, { maxLong: 1400 });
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
    const image = decoded ?? (await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" })));
    decoded = image;
    return exportFramedImage(image, work.settings, { format });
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
                decoded?.release?.();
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
