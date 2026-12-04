// 推しフォトスタジオの画面（2026-12-03新設 → 2026-12-04 v437 で作り直し）。開いたときだけ読み込む（js/photoStudioEntry.js の import()）。
//
// コンセプト：「今日の推し活を、かわいく残そう。」——ライブ・聖地巡礼・推しメン・グッズ・イベントの思い出を、簡単に残せる専用の場所。
// 簡単に使いたい人は簡単に（写真を選ぶ → おすすめのデザインですぐ完成 → 下の［保存］）、こだわりたい人は［もっと調整］で細かく。
//
// 1つの画面（#photo-studio-screen）の中で、中身を切り替える：
//   top      … いちばん上（完成例を大きく。主な操作は ①写真・動画を選んで作る ②写真を撮る ③思い出アルバム の3つだけ）
//   create   … 呼んだ所（聖地巡礼・ライブの情報・質問AI）が決めたデザインで「写真を選ぶ」（CONTRACTS A。写真が渡されていれば飛ばす）
//   decorate … 写真を飾る（js/photoFrameEditor.js）。下に固定の［保存］。保存してから、タイトル・公演名などを任意で入れる
//   album    … 思い出アルバム（js/photoStudioAlbum.js：大きな写真・全画面・振り返り・まとめて整理・そのまま保存）
//   work     … 作品1つ（大きく見る・情報を直す・編集し直す・書き出す・消す）
//   video・stories・storyEdit・backup・seichiPick … 動画・ストーリー・バックアップ・聖地巡礼の写真から選ぶ（ふさわしい場所から開く）
// 決まり：写真は端末の中だけ（IndexedDB：js/photoStudioStore.js）。選んだだけでは保存しない（［保存］を押したときだけ）。
// 元の写真は変えない（作品はフレームの設定を別に持つ）。書き出しは canvas で描き直す（撮影データなし）。共有は押したときだけ。
import { getSharedPhotoStudioStore, studioStoreErrorText, hashBlob, cleanTags, WORK_TITLE_MAX, WORK_EVENT_MAX, WORK_MEMO_MAX, WORK_PLACE_MAX } from "./photoStudioStore.js";
import { processPhotoFile, decodeImage, photoErrorText } from "./seichiPhotoImage.js";
import { createFrameEditor, loadMembersForPicker } from "./photoFrameEditor.js";
import { renderFrameThumb, renderFramePreview, exportFramedImage, loadFrameFonts, renderCollageThumb, renderCollagePreview, exportCollageImage } from "./photoFrameRender.js";
import { createExportPanel, canShareImages, SNS_RULE_NOTE, deliverImage } from "./photoExport.js";
import { PHOTO_STUDIO_FEATURES } from "./photoStudioFeatures.js";
import { creditsBlock, designShowcase } from "./photoStudioSamples.js";
import { h, put, photoPickButton, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate, frameById, defaultFrameSettings } from "./photoFrameModel.js";
import { readPhotoTakenDate } from "./photoExif.js";
import {
  recommendDesigns,
  initialDesignSettings,
  loadLastDesign,
  saveLastDesign,
  clearLastDesign,
  loadOshiProfile,
  analyzePhotoTone,
  frameIdForTemplate,
  albumForSettings,
  workFieldsFromSettings,
} from "./photoStudioDesigns.js";
import { renderAlbumView, closeWorkViewer } from "./photoStudioAlbum.js";

export const STUDIO_NAME = "推しフォトスタジオ";
export const STUDIO_CONCEPT = "今日の推し活を、かわいく残そう。";
const MODE_TITLES = {
  top: STUDIO_NAME,
  create: "写真を選ぶ",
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
// 初めての案内を見たかどうか（1回だけ出す）・前回保存したアルバム（デザインで決まらないときの初めの値）
export const FIRST_TIP_KEY = "equalLovePhotoStudio.firstTipSeen.v1";
const LAST_ALBUM_KEY = "equalLovePhotoStudio.lastAlbum.v1";
// CONTRACTS A：呼んだ所の名前（戻り先・初めのおすすめに使う）
const SOURCES = ["seichi", "live", "qa", "album", "home"];

function storageGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function storageSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // 覚えられなくても困らない
  }
}

function hasSeichiPhotos() {
  return storageGet(SEICHI_PRESENCE_KEY) === "1";
}

const ui = {
  ctx: null,
  storePromise: null,
  stack: [],
  from: "start",
  urls: new Set(),
  renderToken: 0,
  session: null, // 写真を飾っている途中：{ images, decoded, editor, workId, saved, source, collage, meta, taken }
  albumFilter: "all",
  albumQuery: "",
  albumGroup: "recent",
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
    closeWorkViewer();
    endSession();
    endVideoSession();
    releaseUrls();
  });
}

// 古い呼び方（top ／ album ／ decorate ／ work）も、CONTRACTS A の create も、ここで受ける
export function openPhotoStudioScreen(mode = "top", args = {}, { from = "start" } = {}) {
  closeWorkViewer();
  const next = normalizeOpen(mode, args);
  if (from !== "photoStudio" || ui.stack.length === 0) {
    ui.from = from === "photoStudio" ? "start" : from;
    endSession();
    // ほかの画面から「入力済みで作る」（create）ときは、スタジオのトップを下に置かない（［戻る］で呼んだ画面へ帰る）
    ui.stack = next.mode === "top" ? [{ mode: "top", args: {} }] : next.mode === "create" ? [next] : [{ mode: "top", args: {} }, next];
  } else ui.stack.push(next);
  ui.away = false;
  ui.ctx.navigate("photoStudio");
  window.scrollTo?.(0, 0);
  render();
}

// CONTRACTS A：openPhotoStudio("create", { source, template, photo, fields })。おかしな値は使わない（空として扱う）
export function normalizeOpen(mode, args = {}) {
  if (mode !== "create") return { mode, args };
  const source = SOURCES.includes(args?.source) ? args.source : "home";
  const template = frameIdForTemplate(args?.template ?? "") ? args.template : null;
  const fields = args?.fields && typeof args.fields === "object" ? { ...args.fields } : {};
  const photo = args?.photo?.kind === "seichi-photo" && typeof args.photo.id === "string" ? { kind: "seichi-photo", id: args.photo.id } : null;
  return { mode: "create", args: { source, template, fields, photo } };
}

function push(mode, args = {}) {
  ui.ctx.playClickSound?.();
  ui.stack.push({ mode, args });
  window.scrollTo?.(0, 0);
  render();
}

// ［戻る］：全画面の写真を開いていれば閉じる。保存していない変更があれば、先に確かめる
export function goBackInPhotoStudio({ force = false } = {}) {
  if (closeWorkViewer()) return;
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
  document.getElementById("ps-leave-confirm")?.remove();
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
  // 画面の枠（.game-frame）の backdrop-filter は css/photoStudio.css で外してあるので、長いページでも見えている所に出る
  ui.ctx.elements.content.append(layer);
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
  if (title) title.textContent = titleFor(top);
  content.replaceChildren();
  content.classList.remove("is-selecting");
  content.dataset.studioMode = top.mode;
  if (top.mode === "decorate") renderDecorate(top.args);
  else if (top.mode === "create") renderCreate(top.args);
  else if (top.mode === "album") renderAlbum(top.args);
  else if (top.mode === "work") renderWork(top.args);
  else if (top.mode === "seichiPick") renderSeichiPick();
  else if (top.mode === "backup") renderBackup();
  else if (top.mode === "video" && PHOTO_STUDIO_FEATURES.video) renderVideo(top.args);
  else if (top.mode === "stories" && PHOTO_STUDIO_FEATURES.story) renderStories();
  else if (top.mode === "storyEdit" && PHOTO_STUDIO_FEATURES.story) renderStoryEditMode(top.args);
  else renderTop();
}

function titleFor(top) {
  if (top.mode === "decorate" && (top.args?.files || top.args?.collage)) return "写真を並べる";
  if (top.mode === "create") {
    const frameId = frameIdForTemplate(top.args?.template ?? "");
    return frameId ? `${frameById(frameId).label}を作る` : "写真を選ぶ";
  }
  return MODE_TITLES[top.mode] ?? STUDIO_NAME;
}

const stillCurrent = (token) => token === ui.renderToken;

// ---- いちばん上 ----
// 完成例を大きく（横にスワイプ）→ 主な操作は3つだけ → 最近の作品 → そのほか（ストーリー・聖地巡礼の写真・バックアップ）は小さく下に
function renderTop() {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const count = h("small", { class: "ps-top-count", id: "ps-top-count" });
  const albumIcon = h("span", { class: "ps-main-icon", id: "ps-album-cover" }, lineIcon(ICONS.book));
  const recent = h("div", { class: "ps-recent", id: "ps-recent", hidden: true });
  const showcase = designShowcase({
    date: today(),
    oshi: loadOshiProfile(),
    makeUseButton: (item, frame) =>
      item.photos.length >= 2
        ? pickInput("この形で作る", { id: `ps-use-${item.frameId}`, className: "ps-showcase-use", multiple: true, onFiles: (files) => startFromFiles(files, { template: item.frameId }) })
        : pickInput("この形で作る", { id: `ps-use-${item.frameId}`, className: "ps-showcase-use", onFiles: (files) => startFromFiles(files, { template: item.frameId }) }),
  });
  const firstTip =
    storageGet(FIRST_TIP_KEY) === "1"
      ? null
      : h(
          "p",
          { class: "ps-first-tip", id: "ps-first-tip" },
          "写真を選ぶだけで、すぐにかわいく完成します。文字や色は、あとから自由に。",
          h("button", {
            type: "button",
            class: "ps-first-tip-close",
            "aria-label": "案内を閉じる",
            text: "×",
            onclick: (event) => {
              storageSet(FIRST_TIP_KEY, "1");
              event.target.closest(".ps-first-tip")?.remove();
            },
          }),
        );
  put(
    content,
    h("p", { class: "ps-lead ps-concept", id: "ps-concept", text: STUDIO_CONCEPT }),
    showcase.element,
    firstTip,
    h(
      "div",
      { class: "ps-main-actions", id: "ps-main-actions" },
      // ① 写真・動画を選んで作る（1枚：飾る／2〜4枚：並べる／動画：動くフォトカード）
      pickInput("写真・動画を選んで作る", {
        id: "ps-pick-photo",
        className: "ps-main ps-main--primary",
        accept: PHOTO_STUDIO_FEATURES.video ? "image/*,video/*" : "image/*",
        multiple: true,
        icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.images)),
        sub: "1枚でも、2〜4枚を並べても",
        onFiles: (files) => startFromFiles(files),
      }),
      h(
        "div",
        { class: "ps-main-row" },
        // ② 写真を撮る（端末のカメラ。撮った写真はアプリの外へ送らない）
        pickInput("写真を撮る", { id: "ps-take-photo", className: "ps-main ps-main--sub", capture: "environment", icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.photo)), onFiles: (files) => startFromFiles(files) }),
        // ③ 思い出アルバム
        h("button", { type: "button", class: "ps-main ps-main--sub", id: "ps-open-album", onclick: () => push("album", {}) }, albumIcon, h("span", { class: "ps-main-texts" }, h("b", { text: "思い出アルバム" }), count)),
      ),
    ),
    recent,
    h(
      "div",
      { class: "ps-top-more", id: "ps-top-more" },
      PHOTO_STUDIO_FEATURES.story ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-stories", onclick: () => push("stories", {}) }, lineIcon(ICONS.star), "推し活ストーリー") : null,
      hasSeichiPhotos() ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-seichi-pick", onclick: () => push("seichiPick", {}) }, lineIcon(ICONS.photo), "聖地巡礼で撮った写真を飾る") : null,
      h("button", { type: "button", class: "ps-text-button", id: "ps-open-backup", onclick: () => push("backup", {}) }, lineIcon(ICONS.download), "バックアップ"),
    ),
    aboutStudio(),
  );
  // 自分の作品があれば「最近の作品」・アルバムの表紙
  store()
    .then((studio) => studio.listWorks())
    .then((works) => {
      if (!stillCurrent(token)) return;
      const shown = PHOTO_STUDIO_FEATURES.video ? works : works.filter((work) => work.kind !== "video");
      count.textContent = shown.length > 0 ? `${shown.length}件の思い出` : "そのまま保存も";
      if (shown[0]?.thumb) albumIcon.replaceChildren(h("img", { src: objectUrl(shown[0].thumb), alt: "" }));
      if (shown.length > 0) {
        recent.hidden = false;
        recent.replaceChildren(
          h("p", { class: "pfe-step-label", text: "最近の作品" }),
          h(
            "div",
            { class: "ps-recent-strip", id: "ps-recent-strip" },
            shown.slice(0, 8).map((work) =>
              h(
                "button",
                { type: "button", class: "ps-recent-item", dataset: { workId: work.workId }, "aria-label": work.title || work.eventName || "作品", onclick: () => push("work", { workId: work.workId }) },
                h("img", { src: objectUrl(work.thumb), alt: "", loading: "lazy" }),
                work.kind === "video" ? h("span", { class: "ps-video-badge", text: "▶" }) : null,
              ),
            ),
          ),
        );
      }
    })
    .catch(() => {
      if (stillCurrent(token)) count.textContent = "";
    });
}

// 写真・動画を選ぶボタン（<label> の中に見えない <input type="file">）。id は input に付ける（テスト・押した数の数え方で使う）
function pickInput(text, { id, className, accept = "image/*", multiple = false, capture = null, icon = null, sub = "", onFiles }) {
  const input = h("input", { type: "file", accept, multiple, capture, class: "ps-file-input", id, "aria-label": text });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (files.length > 0) onFiles(files);
  });
  return h("label", { class: `${className} ps-file-button` }, icon, sub ? h("span", { class: "ps-main-texts" }, h("b", { text }), h("small", { text: sub })) : h("span", { text }), input);
}

// 選んだファイルで始める：動画1本 → 動くフォトカード。写真1枚 → 飾る。写真2枚以上 → 並べる（4枚まで）
function startFromFiles(files, { template = null, fields = null, source = "device", replace = false } = {}) {
  storageSet(FIRST_TIP_KEY, "1");
  const images = files.filter((file) => !String(file.type).startsWith("video/"));
  const video = files.find((file) => String(file.type).startsWith("video/"));
  let next;
  if (images.length === 0 && video && PHOTO_STUDIO_FEATURES.video) next = { mode: "video", args: { file: video } };
  else if (images.length >= 2) next = { mode: "decorate", args: { files: images, template: template ?? "matome", fields, source, mixedVideo: Boolean(video) } };
  else next = { mode: "decorate", args: { file: images[0] ?? files[0], template, fields, source, mixedVideo: Boolean(video) && images.length > 0 } };
  if (replace) replaceTop(next.mode, next.args);
  else push(next.mode, next.args);
}

// このモードについて（使い方・データの扱い・見本の写真の出典）
function aboutStudio() {
  return h(
    "details",
    { class: "ps-about", id: "ps-about" },
    h("summary", { text: "このモードについて（使い方・データ・画像の出典）" }),
    h("p", { class: "ps-note", text: "写真を選ぶ → おすすめのデザインですぐ完成 → 好きなデザインを押す → 下の［保存］。文字（公演名・場所・日付）や比率・色は、入れたい人だけ。" }),
    h("p", { class: "ps-note", text: "写真・動画はこの端末の中だけで扱い、外へ送りません（自動で公開しません）。選んだだけでは保存しません。書き出した画像には位置情報などの撮影データが入りません。元の写真・動画は変えません。" }),
    h("p", { class: "ps-note", text: "デザインはこのアプリのオリジナルです（公式のロゴ・グッズのデザイン・メンバーの画像は使っていません）。" }),
    creditsBlock(undefined, { id: "ps-about-credits" }),
  );
}

// ---- 呼んだ所が決めたデザインで「写真を選ぶ」（CONTRACTS A） ----
async function renderCreate(args) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  // 聖地巡礼の写真が渡されたとき：読むだけ（保存するまで複製しない）。そのまま飾る画面へ
  if (args.photo?.kind === "seichi-photo") {
    put(content, h("p", { class: "ps-status", role: "status", text: "聖地巡礼の写真を読み込んでいます…" }));
    try {
      const module = ui.ctx.loadSeichiPhotoStore ? await ui.ctx.loadSeichiPhotoStore() : await import("./seichiPhotoStore.js");
      const record = await (await module.getSharedSeichiPhotoStore()).get(args.photo.id);
      if (!stillCurrent(token)) return;
      if (record?.blob) {
        replaceTop("decorate", { file: { seichiRecord: record }, source: "seichi", template: args.template ?? "seichi-card", fields: { date: record.date, spotId: record.spotId, ...args.fields } });
        return;
      }
    } catch {
      // 読めない：下の「写真を選ぶ」へ
    }
    if (!stillCurrent(token)) return;
    content.replaceChildren(h("p", { class: "ps-status is-error", text: "聖地巡礼の写真を読み込めませんでした。端末の写真から選んでください。" }));
  }
  const frameId = frameIdForTemplate(args.template ?? "") || (args.source === "seichi" ? "seichi" : args.source === "live" ? "live" : "");
  const frame = frameById(frameId || "live");
  const multiple = frameId === "matome";
  const preview = h("canvas", { class: "ps-create-canvas", id: "ps-create-canvas", role: "img", "aria-label": `${frame.label}の見本` });
  put(
    content,
    h("p", { class: "ps-lead", text: multiple ? "1日の写真を 2〜4枚 選ぶと、この形ですぐ並びます。" : "写真を選ぶと、この形ですぐ完成します。" }),
    h("div", { class: "ps-create-stage" }, preview),
    h(
      "div",
      { class: "ps-main-actions" },
      pickInput(multiple ? "写真を選ぶ（2〜4枚）" : "写真を選ぶ", { id: "ps-create-pick", className: "ps-main ps-main--primary", multiple, icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.images)), onFiles: (files) => startFromFiles(files, { template: frameId || null, fields: args.fields, source: args.source, replace: true }) }),
      multiple ? null : pickInput("写真を撮る", { id: "ps-create-take", className: "ps-main ps-main--sub", capture: "environment", icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.photo)), onFiles: (files) => startFromFiles(files, { template: frameId || null, fields: args.fields, source: args.source, replace: true }) }),
    ),
    h("p", { class: "ps-note", text: "入っている文字は、あとで直したり消したりできます。写真はこの端末の中だけで扱います。" }),
  );
  // 見本：アプリの中の写真に、渡された文字を入れて描く
  const { loadSamplePhoto, listSamples } = await import("./photoStudioSamples.js");
  const index = Math.max(0, listSamples().findIndex((item) => item.use === (frameId === "seichi" ? "seichi" : "live")));
  const [photo, oshi, members] = await Promise.all([loadSamplePhoto(index), loadOshiProfile(), loadMembersForPicker()]);
  if (!stillCurrent(token)) return;
  await loadFrameFonts();
  renderFramePreview(preview, initialDesignSettings(frameId || "live", { date: args.fields?.date || today(), oshi, fields: args.fields, members }), photo, { maxLong: 1000 });
  preview.dataset.ready = "1";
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
    else if (args.photoId) session = await loadStoredPhotoSession(args.photoId);
    else if (args.files) session = await loadCollageSession(args.files, status);
    else session = await loadFileSession(args.file, args.source);
    if (!stillCurrent(token)) {
      releaseSession(session);
      return;
    }
    session.token = args;
    session.source = args.source ?? session.images?.source ?? "device";
    const design = await prepareDesign(session, args);
    if (!stillCurrent(token)) {
      releaseSession(session);
      return;
    }
    ui.session = session;
    content.replaceChildren();
    mountDecorate(session, design, args);
  } catch (error) {
    if (!stillCurrent(token)) return;
    status.className = "ps-status is-error";
    status.textContent = error?.code === "collage-few" ? "並べるときは 2〜4枚の写真を選んでください（写真を選ぶ画面で、複数を選べます）。" : error?.code && error.name === "PhotoStudioStoreError" ? studioStoreErrorText(error) : photoErrorText(error);
    put(content, pickInput("別の写真を選ぶ", { id: "ps-pick-again", className: "ps-button", multiple: Boolean(args.files), onFiles: (files) => startFromFiles(files, { template: args.template, fields: args.fields, source: args.source, replace: true }) }));
  }
}

function releaseSession(session) {
  session?.decoded?.release?.();
  session?.collage?.decoded.forEach((item) => item.release?.());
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
    return { images, decoded, workId: null, settings: null, meta: null, taken: record.date ? { date: record.date, takenAt: "" } : null };
  }
  // 撮影日は元のファイルから読む（撮影データを消す前に。位置情報は読まない）。読めなくても止めない
  const [images, hash, taken] = await Promise.all([processPhotoFile(file), hashBlob(file).catch(() => ""), readPhotoTakenDate(file)]);
  const decoded = await decodeImage(new File([images.blob], "photo.jpg", { type: "image/jpeg" }));
  return { images: { ...images, hash, source }, decoded, workId: null, settings: null, meta: null, taken };
}

// 2〜4枚。1枚しか選ばなかったときは、選び直してもらう。5枚以上は先頭の4枚
async function loadCollageSession(files, status) {
  if (files.length < 2) throw Object.assign(new Error("few"), { name: "PhotoStudioStoreError", code: "collage-few" });
  const picked = files.slice(0, COLLAGE_MAX_PHOTOS);
  const images = [];
  const decoded = [];
  let taken = null;
  try {
    for (let index = 0; index < picked.length; index += 1) {
      if (status) status.textContent = `写真を読み込んでいます（${index + 1}／${picked.length}枚。撮影データを消しています）…`;
      const loaded = await loadFileSession(picked[index]);
      images.push(loaded.images);
      decoded.push(loaded.decoded);
      taken = taken ?? loaded.taken;
    }
  } catch (error) {
    decoded.forEach((item) => item.release?.());
    throw error;
  }
  return { images: images[0], decoded: null, collage: { images, decoded }, workId: null, settings: null, meta: null, skipped: files.length - picked.length, taken };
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
    return { images: photos[0], decoded: null, collage: { images: photos, decoded }, workId, settings: work.settings, meta: work, source: photos[0].source };
  }
  const photo = await studio.getPhoto(work.photoIds[0]);
  if (!photo) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
  const decoded = await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
  return { images: photo, decoded, workId, settings: work.settings, meta: work, source: photo.source };
}

// そのまま保存した写真（アルバムの写真）を飾る：新しい作品として作る（そのままの写真は残す。写真は二重に持たない）
async function loadStoredPhotoSession(photoId) {
  const studio = await store();
  const photo = await studio.getPhoto(photoId);
  if (!photo) throw Object.assign(new Error("not found"), { name: "PhotoStudioStoreError", code: "not-found" });
  const decoded = await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
  return { images: photo, decoded, workId: null, settings: null, meta: null, source: photo.source };
}

// デザインの準備：おすすめの並び・最初の設定・［最初に戻す］の設定
async function prepareDesign(session, args) {
  const [oshi, members] = await Promise.all([loadOshiProfile(), loadMembersForPicker()]);
  const last = loadLastDesign();
  const first = session.collage ? session.collage.decoded[0] : session.decoded;
  const collageCount = session.collage ? Math.min(COLLAGE_MAX_PHOTOS, session.collage.images.length) : 0;
  const designs = recommendDesigns({ template: args.template ?? "", source: session.source, collage: collageCount >= 2, tone: analyzePhotoTone(first), last, hasOshi: Boolean(oshi) });
  const date = args.fields?.date || session.taken?.date || today();
  const make = (frameId, useLast) => initialDesignSettings(frameId, { date, oshi, fields: args.fields ?? {}, last: useLast ? last : null, collageCount, members });
  const recommended = designs.find((item) => item.badge === "おすすめ")?.frameId ?? designs[0].frameId;
  return {
    designs,
    settings: session.settings ?? make(designs[0].frameId, true),
    reset: () => make(recommended, false),
    last,
    date,
  };
}

function mountDecorate(session, design, args = {}) {
  const content = ui.ctx.elements.content;
  const message = h("div", { class: "ps-message-slot", id: "ps-decorate-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "ps-decorate-panel" });
  // 下に固定の帯：［保存］（アプリの中のアルバムへ）・［書き出す］（端末の写真へ）・［共有］（押したときだけ）
  const saveLabel = h("span", { text: session.workId ? "変更を保存" : "保存" });
  const saveButton = h("button", { type: "button", class: "ps-button ps-save-main", id: "ps-save-album" }, lineIcon(ICONS.heart), saveLabel);
  const exportButton = h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-export", "aria-label": "画像を書き出す（端末の写真へ）" }, lineIcon(ICONS.download), h("span", { text: "書き出す" }));
  const shareButton = canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-share" }, lineIcon(ICONS.share), h("span", { text: "共有" })) : null;
  const bar = h("div", { class: "ps-save-bar", id: "ps-save-bar" }, saveButton, exportButton, shareButton);
  const collage = session.collage;
  const first = collage ? collage.decoded[0] : session.decoded;
  const notices = [
    collage && session.skipped > 0 ? h("p", { class: "ps-notice", text: "並べられるのは4枚までです。選んだ写真のうち、先頭の4枚を使っています（たくさんの写真をそのまま残すときは、アルバムの［＋ 追加］）。" }) : null,
    args.mixedVideo ? h("p", { class: "ps-notice", text: "動画は写真と一緒に並べられないので、写真だけを使っています（動画は1本ずつ選ぶと、動くフォトカードにできます）。" }) : null,
  ].filter(Boolean);
  const forgetLast = design.last
    ? h("button", {
        type: "button",
        class: "pfe-chip",
        id: "ps-forget-last",
        text: "前回のデザインを使わない",
        onclick: (event) => {
          clearLastDesign();
          event.target.disabled = true;
          event.target.textContent = "次からはおすすめで始めます";
        },
      })
    : null;
  const editor = createFrameEditor(
    { source: first.source, width: first.width, height: first.height },
    {
      settings: design.settings,
      photos: collage ? collage.decoded.map((item) => ({ source: item.source, width: item.width, height: item.height })) : null,
      date: design.date,
      idPrefix: "ps-editor",
      designs: design.designs,
      onReset: design.reset,
      moreExtras: forgetLast,
      actions: [...notices, message, panelSlot],
      onChangePhoto: collage ? null : (file) => changePhoto(file),
      onAddPhotos: collage ? null : (files) => addPhotosToCollage(session, files),
      onChange: () => {
        if (session.saved) message.replaceChildren();
        session.saved = false;
      },
    },
  );
  // 保存の帯は編集の画面の最後の子（画面の下に貼り付く。position: sticky は親の中でだけ動くので、高い親に入れる）
  editor.element.append(bar);
  session.editor = editor;
  session.saveLabel = saveLabel;
  saveButton.addEventListener("click", () => (session.workId ? saveChanges(session, message) : quickSave(session, message, panelSlot)));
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
    session.taken = next.taken;
    // 作品を編集し直している途中で写真を変えたら、新しい作品として保存する（前の作品の写真は上書きしない）
    session.workId = null;
    session.meta = null;
    session.editor.setPhoto({ source: next.decoded.source, width: next.decoded.width, height: next.decoded.height });
    if (session.saveLabel) session.saveLabel.textContent = "保存";
    message?.replaceChildren();
  } catch (error) {
    message?.replaceChildren(h("p", { class: "ps-status is-error", text: photoErrorText(error) }));
  }
}

// 写真を足して並べる（いまの写真＋選んだ写真で 2〜4枚）
function addPhotosToCollage(session, files) {
  const currentFile = new File([session.images.blob], "photo.jpg", { type: "image/jpeg" });
  const settings = session.editor.getSettings();
  replaceTop("decorate", { files: [currentFile, ...files.filter((file) => !String(file.type).startsWith("video/"))], template: settings.frameId === "matome" ? "matome" : null, source: session.source, fields: { date: settings.text.date } });
}

function openExport(session, slot, intent) {
  ui.ctx.playClickSound?.();
  saveLastDesign(session.editor.getSettings());
  const panel = createExportPanel({
    intent,
    idPrefix: "ps-export",
    getImage: (format) => session.editor.exportImage(format),
    onClose: () => slot.replaceChildren(),
  });
  slot.replaceChildren(panel.element);
  panel.element.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

async function albumOptions(selected, id = "ps-save-album-select") {
  const studio = await store();
  const albums = await studio.listAlbums();
  return h("select", { class: "pfe-select", id, "aria-label": "アルバム" }, albums.map((album) => h("option", { value: album.albumId, text: album.name, selected: album.albumId === selected })));
}

// ［保存］：押したらすぐアルバムに保存する（入力は要らない）。アルバムはデザインで決まる（あとで変えられる）。
// 公演名・場所・日付は、デザインに入れた文字から作品の情報に写す（あとで探せる）
async function quickSave(session, message, panelSlot) {
  const button = document.getElementById("ps-save-album");
  if (button) button.disabled = true;
  try {
    const studio = await store();
    const current = session.editor.getSettings();
    const thumb = await sessionThumb(session, current);
    const albumId = albumForSettings(current, { source: session.source, fallback: storageGet(LAST_ALBUM_KEY) || "live" });
    const result = await studio.addWork(
      { kind: session.collage ? "collage" : "frame", settings: current, albumId, takenAt: session.taken?.takenAt ?? "", ...workFieldsFromSettings(current) },
      session.collage ? session.collage.images : [session.images],
      thumb,
    );
    if (ui.session !== session) return;
    saveLastDesign(current);
    session.workId = result.work.workId;
    session.meta = result.work;
    session.saved = true;
    session.editor.markSaved();
    panelSlot.replaceChildren();
    if (session.saveLabel) session.saveLabel.textContent = "変更を保存";
    const albums = await studio.listAlbums();
    const name = albums.find((album) => album.albumId === albumId)?.name ?? "アルバム";
    showSaved(session, message, panelSlot, result.reusedPhotos > 0 ? `「${name}」に保存しました（同じ写真がすでにあったので、写真は1枚分だけ持っています）。` : `「${name}」に保存しました（この端末の中）。`);
  } catch (error) {
    console.warn("[フォトスタジオ] 保存できませんでした", error);
    message.replaceChildren(h("p", { class: "ps-status is-error", id: "ps-save-error", text: studioStoreErrorText(error) }));
  } finally {
    if (button) button.disabled = false;
  }
}

// 保存したあとに、タイトル・公演・日付・メモ・タグ・アルバム・お気に入りを入れる（全部任意）
async function openDetailsPanel(session, slot, message) {
  const work = session.meta;
  if (!work) return;
  const select = await albumOptions(work.albumId);
  const title = h("input", { type: "text", id: "ps-save-title", maxlength: String(WORK_TITLE_MAX), value: work.title, placeholder: "例：ライブに行った日" });
  const eventName = h("input", { type: "text", id: "ps-save-event", maxlength: String(WORK_EVENT_MAX), value: work.eventName, placeholder: "例：公演名・イベント名（あとで探せます）" });
  const place = h("input", { type: "text", id: "ps-save-place", maxlength: String(WORK_PLACE_MAX), value: work.placeName, placeholder: "例：会場・聖地の名前" });
  const date = h("input", { type: "date", id: "ps-save-date", value: work.date });
  const memo = h("textarea", { id: "ps-save-memo", maxlength: String(WORK_MEMO_MAX), rows: "2", placeholder: "メモ（なくてもよい）" });
  memo.value = work.memo ?? "";
  const tags = h("input", { type: "text", id: "ps-save-tags", value: (work.tags ?? []).join(" "), placeholder: "例：遠征 生誕祭（空白で区切る）" });
  const fav = h("input", { type: "checkbox", id: "ps-save-fav", checked: work.favorite });
  const go = h("button", { type: "button", class: "ps-button", id: "ps-save-confirm", text: "この内容にする" });
  const panel = h(
    "div",
    { class: "ps-save-panel", id: "ps-save-panel", role: "group", "aria-label": "作品の情報" },
    h("p", { class: "px-title", text: "作品の情報（どれも入れなくてOK）" }),
    h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), select),
    h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
    h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
    h("label", { class: "pfe-field" }, h("span", { text: "場所" }), place),
    h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
    h("label", { class: "pfe-field" }, h("span", { text: "メモ" }), memo),
    h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
    h("label", { class: "pfe-check" }, fav, h("span", { text: "お気に入り" })),
    h("div", { class: "px-buttons" }, go, h("button", { type: "button", class: "ps-text-button", text: "閉じる", onclick: () => slot.replaceChildren() })),
  );
  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      const studio = await store();
      const record = await studio.updateWork(work.workId, { albumId: select.value, title: title.value, eventName: eventName.value, placeName: place.value, date: date.value, memo: memo.value, tags: cleanTags(tags.value), favorite: fav.checked });
      if (select.value !== work.albumId) storageSet(LAST_ALBUM_KEY, select.value);
      session.meta = record;
      slot.replaceChildren();
      message.replaceChildren(h("p", { class: "ps-status is-ok", id: "ps-details-saved", text: "作品の情報を保存しました。" }));
    } catch (error) {
      go.disabled = false;
      message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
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

function showSaved(session, message, panelSlot, text) {
  message.replaceChildren(
    h(
      "div",
      { class: "ps-saved", id: "ps-saved" },
      h("p", { class: "ps-status is-ok", text }),
      h(
        "div",
        { class: "px-buttons" },
        h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", id: "ps-saved-details", text: "タイトル・メモを入れる", onclick: () => openDetailsPanel(session, panelSlot, message) }),
        h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", id: "ps-saved-open-album", text: "アルバムを見る", onclick: () => push("album", {}) }),
        pickInput("続けてほかの写真", { id: "ps-saved-next", className: "ps-text-button", multiple: true, onFiles: (files) => startFromFiles(files, { replace: true }) }),
      ),
    ),
  );
  message.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

async function saveChanges(session, message) {
  try {
    const studio = await store();
    const current = session.editor.getSettings();
    const thumb = await sessionThumb(session, current);
    // デザインの文字から作る情報は、作品の情報がまだ空の所にだけ入れる（あとで入れた情報を上書きしない）
    const derived = workFieldsFromSettings(current);
    const fill = {};
    Object.entries(derived).forEach(([key, value]) => {
      const now = session.meta?.[key];
      if (value && (now === undefined || now === "" || (Array.isArray(now) && now.length === 0))) fill[key] = value;
    });
    const record = await studio.updateWork(session.workId, { settings: current, ...fill }, thumb);
    if (ui.session !== session) return;
    saveLastDesign(current);
    session.meta = record;
    session.saved = true;
    session.editor.markSaved();
    message.replaceChildren(h("div", { class: "ps-saved", id: "ps-saved" }, h("p", { class: "ps-status is-ok", text: "変更を保存しました。" })));
  } catch (error) {
    message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
  }
}

// ---- 思い出アルバム（中身は js/photoStudioAlbum.js） ----
function albumApi(token) {
  return store().then((studio) => ({
    store: studio,
    push,
    objectUrl,
    releaseUrls,
    isCurrent: () => stillCurrent(token),
    state: ui,
    videoEnabled: PHOTO_STUDIO_FEATURES.video,
    storyEnabled: PHOTO_STUDIO_FEATURES.story,
    renderAlbumManager,
    renderWorkImage: (work) => renderWorkImage(studio, work),
  }));
}

async function renderAlbum(args = {}) {
  const token = ui.renderToken;
  let api;
  try {
    api = await albumApi(token);
  } catch (error) {
    if (stillCurrent(token)) put(ui.ctx.elements.content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (stillCurrent(token)) await renderAlbumView(ui.ctx.elements.content, api, args);
}

// 全画面で見るときの大きな画像（そのまま保存した写真は写真そのもの。飾った作品はフレームを付けて描く）
async function renderWorkImage(studio, work) {
  if (work.kind === "video") return null;
  if (work.kind === "plain") {
    const photo = await studio.getPhoto(work.photoIds[0]);
    if (!photo?.blob) return null;
    const image = h("img", { src: objectUrl(photo.blob), alt: work.title || "写真", decoding: "async" });
    await image.decode?.().catch(() => {});
    return image;
  }
  const photos = await Promise.all(work.photoIds.map((id) => studio.getPhoto(id)));
  if (photos.some((item) => !item?.blob)) return null;
  const decoded = [];
  try {
    for (const item of photos) decoded.push(await decodeImage(new File([item.blob], "photo.jpg", { type: "image/jpeg" })));
    await loadFrameFonts();
    const canvas = h("canvas", { role: "img", "aria-label": work.title || "作品" });
    if (work.kind === "collage") renderCollagePreview(canvas, work.settings, decoded, { maxLong: 1600 });
    else renderFramePreview(canvas, work.settings, decoded[0], { maxLong: 1600 });
    return canvas;
  } finally {
    decoded.forEach((item) => item.release?.());
  }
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
    const select = await albumOptions("live", "ps-video-album");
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
  const plain = work.kind === "plain";
  const canvas = h("canvas", { class: "ps-work-canvas", id: "ps-work-canvas", role: "img", "aria-label": work.title || "作品" });
  const stage = h("div", { class: "ps-work-stage" }, plain ? h("img", { class: "ps-work-image", id: "ps-work-photo", src: objectUrl(photo.blob), alt: work.title || "写真" }) : canvas);
  let decoded = null;
  let decodedList = null;
  const decodeAll = async () => {
    if (work.kind !== "collage") return [await decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }))];
    const photos = await Promise.all(work.photoIds.map((id) => studio.getPhoto(id)));
    const list = [];
    for (const item of photos) list.push(await decodeImage(new File([item.blob], "photo.jpg", { type: "image/jpeg" })));
    return list;
  };
  if (!plain) {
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
  }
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
  const title = h("input", { type: "text", id: "ps-work-title", maxlength: String(WORK_TITLE_MAX), value: work.title, placeholder: "タイトル" });
  const eventName = h("input", { type: "text", id: "ps-work-event", maxlength: String(WORK_EVENT_MAX), value: work.eventName, placeholder: "公演名・イベント名" });
  const place = h("input", { type: "text", id: "ps-work-place", maxlength: String(WORK_PLACE_MAX), value: work.placeName, placeholder: "会場・聖地の名前" });
  const date = h("input", { type: "date", id: "ps-work-date", value: work.date });
  const memo = h("textarea", { id: "ps-work-memo", maxlength: String(WORK_MEMO_MAX), rows: "2", placeholder: "メモ" });
  memo.value = work.memo ?? "";
  const tags = h("input", { type: "text", id: "ps-work-tags", value: (work.tags ?? []).join(" "), placeholder: "タグ（空白で区切る）" });
  const album = h("select", { class: "pfe-select", id: "ps-work-album", "aria-label": "アルバム" }, albums.map((item) => h("option", { value: item.albumId, text: item.name, selected: item.albumId === work.albumId })));
  const saveInfo = h("button", {
    type: "button",
    class: "ps-button ps-button--ghost ps-button--small",
    id: "ps-work-save-info",
    text: "情報を保存",
    onclick: async () => {
      try {
        work = await studio.updateWork(work.workId, { title: title.value, eventName: eventName.value, placeName: place.value, date: date.value, memo: memo.value, tags: cleanTags(tags.value), albumId: album.value });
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
    // そのまま保存した写真：フレームを付けずに書き出す（撮影データを消した写真を、同じように描き直す）
    if (plain) return exportFramedImage(decoded, { ...defaultFrameSettings("simple"), space: 0 }, { format });
    return exportFramedImage(decoded, work.settings, { format });
  };
  const openPanel = (intent) => {
    const panel = createExportPanel({ intent, idPrefix: "ps-work-export", getImage, onClose: () => panelSlot.replaceChildren() });
    panelSlot.replaceChildren(panel.element);
  };
  const remove = h("button", { type: "button", class: "ps-text-button ps-text-button--danger", id: "ps-work-delete" }, lineIcon(ICONS.trash), plain ? "この写真をアルバムから消す" : "この作品を消す");
  remove.addEventListener("click", () => {
    panelSlot.replaceChildren(
      h(
        "div",
        { class: "ps-confirm ps-confirm--inline", id: "ps-work-delete-confirm", role: "group", "aria-label": "消す確認" },
        h("p", { class: "ps-confirm-title", text: plain ? "この写真をアルバムから消しますか？" : "この作品を消しますか？" }),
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
  const day = work.date || work.takenAt?.slice(0, 10) || "";
  put(
    content,
    stage,
    h("div", { class: "ps-work-head" }, h("p", { class: "ps-work-heading" }, h("b", { text: work.title || work.eventName || work.placeName || (plain ? "写真" : "作品") }), day ? h("small", { text: formatFrameDate(day) }) : null), fav),
    h(
      "div",
      { class: "ps-actions" },
      plain
        ? h("button", { type: "button", class: "ps-button", id: "ps-work-decorate", onclick: () => push("decorate", { photoId: photo.photoId, fields: { date: work.date || work.takenAt?.slice(0, 10) || "" } }) }, lineIcon(ICONS.heart), "この写真を飾る")
        : h("button", { type: "button", class: "ps-button", id: "ps-work-edit", onclick: () => push("decorate", { workId: work.workId }) }, lineIcon(ICONS.edit), "デザインを編集し直す"),
      h(
        "div",
        { class: "ps-actions-sub" },
        h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-export", onclick: () => openPanel("export") }, lineIcon(ICONS.download), "書き出す"),
        canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-share", onclick: () => openPanel("share") }, lineIcon(ICONS.share), "共有") : null,
      ),
    ),
    message,
    panelSlot,
    h(
      "details",
      { class: "ps-work-info", id: "ps-work-info" },
      h("summary", { text: "タイトル・公演・場所・メモ・タグ・アルバム" }),
      h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
      h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
      h("label", { class: "pfe-field" }, h("span", { text: "場所" }), place),
      h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
      h("label", { class: "pfe-field" }, h("span", { text: "メモ" }), memo),
      h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
      h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), album),
      saveInfo,
    ),
    h("p", { class: "ps-note", id: "ps-work-dates", text: `${work.takenAt ? `撮影日：${formatFrameDate(work.takenAt.slice(0, 10))}・` : ""}保存した日：${new Date(work.createdAt).toLocaleDateString("ja-JP")}・この端末だけに保存` }),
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
  return { stack: ui.stack.map((item) => item.mode), hasSession: Boolean(ui.session), workId: ui.session?.workId ?? null, editor: ui.session?.editor ?? null, from: ui.from, args: ui.stack.at(-1)?.args ?? null };
}
export { SNS_RULE_NOTE };
