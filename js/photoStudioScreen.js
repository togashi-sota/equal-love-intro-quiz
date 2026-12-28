// 推しフォトスタジオの画面（2026-12-03新設 → 2026-12-04 v437 で作り直し）。開いたときだけ読み込む（js/photoStudioEntry.js の import()）。
//
// コンセプト：「今日の推し活を、かわいく残そう。」——ライブ・聖地巡礼・推しメン・グッズ・イベントの思い出を、簡単に残せる専用の場所。
// 簡単に使いたい人は簡単に（写真を選ぶ → おすすめのデザインですぐ完成 → 下の［保存］）、こだわりたい人は［もっと調整］で細かく。
//
// 1つの画面（#photo-studio-screen）の中で、中身を切り替える：
//   top      … いちばん上（思い出アルバムの帯 → 完成例を大きく → ①写真・動画を選んで作る ②写真を撮る。【v440 uxfix】アルバムの入口は帯の1つだけ）
//   create   … 呼んだ所（聖地巡礼・ライブの情報・質問AI）が決めたデザインで「写真を選ぶ」（CONTRACTS A。写真が渡されていれば飛ばす）
//   decorate … 写真を飾る（js/photoFrameEditor.js）。下に固定の［保存］。保存してから、タイトル・公演名などを任意で入れる
//   album    … 思い出アルバム（js/photoStudioAlbum.js：大きな写真・全画面・振り返り・まとめて整理・そのまま保存）
//   work     … 作品1つ（大きく見る・情報を直す・編集し直す・書き出す・消す）
//   video・stories・storyEdit・backup・seichiPick … 動画・ストーリー・バックアップ・聖地巡礼の写真から選ぶ（ふさわしい場所から開く）
// 決まり：写真は端末の中だけ（IndexedDB：js/photoStudioStore.js）。選んだだけでは保存しない（［保存］を押したときだけ）。
// 元の写真は変えない（作品はフレームの設定を別に持つ）。書き出しは canvas で描き直す（撮影データなし）。共有は押したときだけ。
import { getSharedPhotoStudioStore, studioStoreErrorText, hashBlob, cleanTags, workInAlbumView, ALBUM_NAME_MAX, WORK_TITLE_MAX, WORK_EVENT_MAX, WORK_MEMO_MAX, WORK_PLACE_MAX, WORK_TEXT_FIELDS } from "./photoStudioStore.js";
import { processPhotoFile, decodeImage, photoErrorText } from "./seichiPhotoImage.js";
import { renderFrameThumb, renderFramePreview, exportFramedImage, loadFrameFonts, renderCollageThumb, renderCollagePreview, exportCollageImage } from "./photoFrameRender.js";
import { createExportPanel, canShareImages, SNS_RULE_NOTE, deliverImage, phoneResultText } from "./photoExport.js";
import { PHOTO_STUDIO_FEATURES } from "./photoStudioFeatures.js";
import { isMovieLabEnabled } from "./photoStudioLab.js";
import { creditsBlock, designShowcase } from "./photoStudioSamples.js";
import { h, put, setChildren, photoPickButton, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate, frameById, defaultFrameSettings } from "./photoFrameModel.js";
// 【v437 総点検】聖地巡礼の写真から飾るとき、場所の名前を入れておくための小さな索引（起動のときに全体検索で読み込み済みのファイル）
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
// 【v441】写真のホーム・飾る・楽しむ（小さいので一緒に読む。押した直後に白い画面を出さない）
import { renderPhotoHome, renderDecorateHome, renderPlayHome, HOME_PREVIEW_LIMIT, HOME_PREVIEW_FROM } from "./photoStudioHome.js";
import {
  recommendDesigns,
  initialDesignSettings,
  loadDesignMemory,
  rememberDesign,
  forgetDesign,
  useOfFrame,
  USE_LABELS,
  USE_START_FRAME,
  loadOshiProfile,
  analyzePhotoTone,
  frameIdForTemplate,
  designUseOf,
  albumForSettings,
  workFieldsFromSettings,
} from "./photoStudioDesigns.js";
// 【v438】トップを出すのに要らない部品（編集 55KB・アルバム 32KB・撮影日の読み取り 5KB）は、使うときに読む。
// トップを出したあと、手の空いたときに先に読んでおく（写真を選んだときに待たない。4G・5G でもトップが早く出る）
let editorModulePromise = null;
let albumModule = null;
let albumModulePromise = null;
function loadEditorModule() {
  if (!editorModulePromise) editorModulePromise = import("./photoFrameEditor.js").catch((error) => {
    editorModulePromise = null;
    throw error;
  });
  return editorModulePromise;
}
function loadAlbumModule() {
  if (!albumModulePromise) albumModulePromise = import("./photoStudioAlbum.js").then((module) => (albumModule = module)).catch((error) => {
    albumModulePromise = null;
    throw error;
  });
  return albumModulePromise;
}
const loadMembersForPicker = () => loadEditorModule().then((module) => module.loadMembersForPicker());
const readPhotoTakenDate = (file) => import("./photoExif.js").then((module) => module.readPhotoTakenDate(file)).catch(() => null);
// 全画面の写真（アルバムの部品が作る）を閉じる。アルバムをまだ読んでいなければ、開いている全画面は無い
function closeWorkViewer() {
  return albumModule ? albumModule.closeWorkViewer() : false;
}
// 手の空いたときに先読み（失敗しても、使うときにもう一度読む）
function prefetchLater() {
  const run = () => {
    loadEditorModule().catch(() => {});
    loadAlbumModule().catch(() => {});
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 2500 });
  else setTimeout(run, 1200);
}

// 【v442】名前：全体（この画面のホーム）＝「思い出の写真・動画」。写真の加工（飾る）＝「推しフォトスタジオ」。保存・鑑賞＝「思い出アルバム」
export const HUB_NAME = "思い出の写真・動画";
export const STUDIO_NAME = "推しフォトスタジオ";
export const STUDIO_CONCEPT = "今日の推し活を、かわいく残そう。";
const MODE_TITLES = {
  top: HUB_NAME,
  create: "写真を選ぶ",
  decorate: "写真を飾る",
  album: "思い出アルバム",
  work: "作品",
  seichiPick: "聖地巡礼の写真から選ぶ",
  backup: "バックアップ・復元",
  // 【v441】飾る・楽しむ（再生）の画面
  decorateHome: STUDIO_NAME,
  play: "思い出を再生する",
  video: "動画を飾る",
  stories: "推し活ストーリー",
  storyEdit: "ストーリーを作る",
  yearReview: "1年のふり返り", // 【v445 photo】年間のまとめ（js/photoYearReview.js）
};
export const COLLAGE_MAX_PHOTOS = 4;
// 聖地巡礼の写真が1枚でもある端末の印（js/seichiPhotoStore.js の PHOTO_PRESENCE_KEY と同じ）。無ければ聖地巡礼の DB を開かない（空の DB を作らない）
const SEICHI_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";
// 初めての案内を見たかどうか（1回だけ出す）・前回保存したアルバム（デザインで決まらないときの初めの値）
export const FIRST_TIP_KEY = "equalLovePhotoStudio.firstTipSeen.v1";
// CONTRACTS A：呼んだ所の名前（戻り先・初めのおすすめに使う）
// 【v438 ⑧】goods（グッズ図鑑）・member（メンバーのページ）を足した（用途で始まりのデザインが決まる）
const SOURCES = ["seichi", "live", "goods", "member", "qa", "album", "home"];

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
  albumGroup: "day", // 【v440】はじめは日ごと（写真アプリと同じ）
  albumKind: "all",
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

// 【v440】1つだけ手放す（アルバムの一覧で、見えない所へ離れた縮小画像）
function revokeUrl(url) {
  if (!ui.urls.has(url)) return;
  URL.revokeObjectURL(url);
  ui.urls.delete(url);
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
    closeSavedSheet();
    endSession();
    endVideoSession();
    releaseUrls();
    // 【v446 photo2】ほかの画面へ移ったら、思い出の再生（と、曲を流して見ている曲）も閉じる（戻っても勝手に再開しない）
    if (albumModule) albumModule.probeMemoryPlayer().then((player) => player?.closeMemoryPlayer?.()).catch(() => {});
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
    // 【v440 11章】ライブ履歴・聖地から「その公演・場所のアルバム」を開いたときも、［戻る］で呼んだ画面へ帰る
    const direct = next.mode === "create" || (next.mode === "album" && (next.args?.live || next.args?.spot)) || (next.mode === "seichiPick" && next.args?.spotId);
    ui.stack = next.mode === "top" ? [{ mode: "top", args: {} }] : direct ? [next] : [{ mode: "top", args: {} }, next];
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

// 【v471 back・本人の依頼 §8 D】次の段へ進む前に、今の段の位置を控える（［戻る］でこの段へ帰ったら同じ所へ）。
// 思い出アルバムの一覧は、写真のタイルを下へ見ていくほど足していく形なので、数値の位置だけでは足りない（戻ったときは最初の数だけ）。
// 画面のいちばん上に見えていたタイル（の作品）と、その画面の上からの位置も控え、戻ったらそのタイルまで足して同じ高さに置く。
// 写真を大きく見ている間は後ろの画面を止めている（body の position: fixed。js/scrollLock.js）ので、そのときは止めた位置を読む
function captureReturnScroll() {
  const body = globalThis.document?.body;
  if (!body) return null;
  const fixed = body.style.position === "fixed";
  const y = fixed ? Math.max(0, -parseFloat(body.style.top || "0") || 0) : globalThis.scrollY || 0;
  const tiles = ui.ctx?.elements?.content?.querySelectorAll?.(".ps-work-tile[data-work-id]") ?? [];
  const tile = [...tiles].find((node) => node.getBoundingClientRect().bottom > FLOATING_HEADER_PX);
  return { y: Math.round(y), anchorId: tile?.dataset.workId ?? null, anchorTop: tile ? Math.round(tile.getBoundingClientRect().top) : null };
}
const FLOATING_HEADER_PX = 72; // 上に浮かぶ［戻る］の帯の高さの目安（その下に見えている最初のタイルを目印にする）

// 控えた位置へ戻す（アルバム以外の段。描いた直後と、次の描画の後の2回。画像の後読みで高さが少し変わっても合うように）
function restoreReturnScroll(saved) {
  if (!saved) return;
  const apply = () => window.scrollTo?.(0, saved.y);
  apply();
  globalThis.requestAnimationFrame?.(apply);
}

function push(mode, args = {}) {
  ui.ctx.playClickSound?.();
  const current = ui.stack.at(-1);
  if (current) current.returnScroll = captureReturnScroll();
  ui.stack.push({ mode, args });
  window.scrollTo?.(0, 0);
  render();
}

// ［戻る］：全画面の写真を開いていれば閉じる。保存していない変更があれば、先に確かめる
export function goBackInPhotoStudio({ force = false } = {}) {
  if (closeWorkViewer()) return;
  // 【v438】保存の完了の欄が出ていれば、まず閉じる（編集の画面に戻る）
  if (!force && closeSavedSheet()) return;
  if (force) closeSavedSheet();
  const top = ui.stack.at(-1);
  if (!force && top?.mode === "decorate" && hasUnsavedWork()) {
    showLeaveConfirm();
    return;
  }
  // 【v442 V-01】思い出アルバムの中（アルバム・今回追加など）・選んでいる途中は、まず1つ上へ（端末の戻るも同じ）
  if (!force && top?.mode === "album" && ui.albumInnerBack?.()) {
    ui.ctx.playBackSound?.();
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
  // 【v440】アルバムから出たら「今回追加」「この公演・この場所」の絞り込みは解く（次に開いたときは「すべて」から）。今回追加の印は残す
  if (leaving?.mode === "album" && ["just-added", "focus"].includes(ui.albumFilter)) ui.albumFilter = "all";
  if (ui.stack.length === 0) {
    releaseUrls();
    ui.ctx.navigate(ui.from || "start");
    return;
  }
  // 【v471 back】帰った段の、進む前の位置へ戻す（アルバムは描き終えたときに、目印のタイルの所へ。photoStudioAlbum.js の returnScroll）
  const back = ui.stack.at(-1);
  const saved = back.returnScroll ?? null;
  back.returnScroll = null;
  window.scrollTo?.(0, 0);
  if (saved && back.mode === "album") back.args.returnScroll = saved;
  render();
  if (saved && back.mode !== "album") restoreReturnScroll(saved);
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
  closeSavedSheet();
  if (top.mode !== "decorate") endSession();
  if (top.mode !== "video") endVideoSession();
  releaseUrls();
  ui.renderToken += 1;
  const { title, content } = ui.ctx.elements;
  if (title) title.textContent = titleFor(top);
  // 【v440】アルバムの一覧の見張り（縮小画像の読み込み）をやめる
  content.__albumCleanup?.();
  content.__albumCleanup = null;
  content.replaceChildren();
  content.classList.remove("is-selecting");
  content.dataset.studioMode = top.mode;
  if (top.mode === "decorate") renderDecorate(top.args);
  else if (top.mode === "create") renderCreate(top.args);
  else if (top.mode === "album") renderAlbum(top.args);
  else if (top.mode === "work") renderWork(top.args);
  else if (top.mode === "seichiPick") renderSeichiPick(top.args);
  else if (top.mode === "backup") renderBackup();
  else if (top.mode === "decorateHome") renderDecorateHomeMode();
  else if (top.mode === "play") renderPlayMode(top.args);
  else if (top.mode === "yearReview") renderYearReviewMode(top.args);
  else if (top.mode === "video" && PHOTO_STUDIO_FEATURES.video) renderVideo(top.args);
  else if (top.mode === "stories" && PHOTO_STUDIO_FEATURES.story) renderStories();
  else if (top.mode === "storyEdit" && PHOTO_STUDIO_FEATURES.story) renderStoryEditMode(top.args);
  else renderTop();
}

function titleFor(top) {
  if (top.mode === "decorate" && (top.args?.files || top.args?.collage)) return "写真を並べる";
  if (top.mode === "create") return CREATE_TITLES[designUseOf(top.args?.template ?? "", top.args?.source ?? "")] ?? "写真を選ぶ";
  return MODE_TITLES[top.mode] ?? HUB_NAME;
}

const stillCurrent = (token) => token === ui.renderToken;
// 【v438 ⑧】呼んだ所から開いたときの見出し（用途で決める。前回のデザインが用途のデザインと違っても合うように）
const CREATE_TITLES = { live: "ライブの思い出を残す", seichi: "聖地巡礼の思い出を残す", goods: "グッズの記録を残す", oshi: "推しメンの写真を残す", matome: "1日の写真をまとめる", free: "写真を選ぶ" };

// ---- いちばん上 ----
// 【v441】「残す・飾る・楽しむ」のホーム（js/photoStudioHome.js）。案 A・B・C を試作して比べ、A を採用した（比べた記録：C:\EqualLove-ai-lab\v441\photo-ux\NOTES.md）
// 思い出アルバムの写真・動画（聖地巡礼の写真も。新しい順）
async function loadAllWorks() {
  const studio = await store();
  const works = await studio.listWorks();
  const studioShown = PHOTO_STUDIO_FEATURES.video ? works : works.filter((work) => work.kind !== "video");
  const seichiShown = hasSeichiPhotos() ? await listSeichiAlbumWorks(studio).catch(() => []) : [];
  return [...studioShown, ...seichiShown].sort((a, b) => b.createdAt - a.createdAt);
}
// 【v457 photo7】ホームで先に描く分：新しく追加した作品（最大 limit 件・新しい順）と全部の数。少ないとき・控えがあるときは null（loadAllWorks だけで描く）。
// 聖地巡礼の写真（別の保存先）は入れない（全部を読んだあとの描き直しで並ぶ）
// 【v458 photo8】seichiLater：聖地巡礼の写真があり、全部の数（total）にまだ入っていない（ホームは途中の数を出さない）
async function loadPreviewWorks(limit, minTotal) {
  const preview = await (await store()).listRecentWorks(limit, { minTotal });
  if (!preview) return null;
  const works = PHOTO_STUDIO_FEATURES.video ? preview.works : preview.works.filter((work) => work.kind !== "video");
  return { works: works.sort((a, b) => b.createdAt - a.createdAt), total: preview.total, seichiLater: hasSeichiPhotos() };
}
// 再生（js/memoryPlayer.js）。アルバムと同じ並びの作り方（photoStudioAlbum.js の playerItemsFromWorks）
async function openPlayerFor(works, mode, title) {
  if (works.length === 0) return false;
  const [albumModuleLoaded, studio] = await Promise.all([loadAlbumModule(), store()]);
  const player = await albumModuleLoaded.probeMemoryPlayer();
  if (!player) return false;
  player.openMemoryPlayer({ items: albumModuleLoaded.playerItemsFromWorks(works, { store: studio, renderWorkImage: (work) => renderWorkImage(studio, work) }), mode, startIndex: 0, title });
  return true;
}
async function openViewerFor(list, index) {
  const [albumModuleLoaded, api] = await Promise.all([loadAlbumModule(), albumApi(ui.renderToken)]);
  albumModuleLoaded.openWorkViewer(list, index, { ...api, albumName: () => "" });
}
function homeApi(token) {
  return {
    push,
    pickInput,
    startFromFiles,
    objectUrl,
    isCurrent: () => stillCurrent(token),
    loadAllWorks,
    loadPreviewWorks: () => loadPreviewWorks(HOME_PREVIEW_LIMIT, HOME_PREVIEW_FROM),
    loadStudioWorks: () => store().then((studio) => studio.listWorks()),
    listAlbums: () => store().then((studio) => studio.listAlbums()),
    // 【v444 photo】同じ日の公演の思い出にまとめる（作品の公演名・公演の id・会場を入れる。前からある項目）
    updateWorks: (ids, fields) => store().then((studio) => studio.updateWorks(ids, fields)),
    workInAlbum: workInAlbumView, // 【v441 fix-photo V-03】「その他」は分けていない分だけ
    videoEnabled: PHOTO_STUDIO_FEATURES.video,
    storyEnabled: PHOTO_STUDIO_FEATURES.story,
    hasSeichiPhotos,
    openPlayer: openPlayerFor,
    openViewer: openViewerFor,
    aboutStudio,
    makeShowcase: () =>
      designShowcase({
        date: today(),
        oshi: loadOshiProfile(),
        makeUseButton: (item) => pickInput("この形で作る", { id: `ps-use-${item.frameId}`, className: "ps-showcase-use", multiple: item.photos.length >= 2, onFiles: (files) => startFromFiles(files, { template: item.frameId, explicit: true }) }),
      }),
  };
}
function renderTop() {
  prefetchLater();
  renderPhotoHome(ui.ctx.elements.content, homeApi(ui.renderToken));
}
function renderDecorateHomeMode() {
  prefetchLater();
  renderDecorateHome(ui.ctx.elements.content, homeApi(ui.renderToken));
}
function renderPlayMode(args = {}) {
  renderPlayHome(ui.ctx.elements.content, homeApi(ui.renderToken), args);
}
// 【v445 photo】1年のふり返り：開いたときだけ読む
function renderYearReviewMode(args = {}) {
  const token = ui.renderToken;
  import("./photoYearReview.js")
    .then((module) => {
      if (stillCurrent(token)) return module.renderYearReview(ui.ctx.elements.content, homeApi(token), args);
    })
    .catch(() => {
      if (stillCurrent(token)) ui.ctx.elements.content.replaceChildren(h("p", { class: "ps-status is-error", text: "ふり返りを開けませんでした。もう一度お試しください。" }));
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
function startFromFiles(files, { template = null, fields = null, source = "device", replace = false, explicit = false } = {}) {
  storageSet(FIRST_TIP_KEY, "1");
  const images = files.filter((file) => !String(file.type).startsWith("video/"));
  const video = files.find((file) => String(file.type).startsWith("video/"));
  let next;
  if (images.length === 0 && video && PHOTO_STUDIO_FEATURES.video) next = { mode: "video", args: { file: video } };
  else if (images.length >= 2) next = { mode: "decorate", args: { files: images, template: template ?? "matome", fields, source, explicit, mixedVideo: Boolean(video) } };
  else next = { mode: "decorate", args: { file: images[0] ?? files[0], template, fields, source, explicit, mixedVideo: Boolean(video) && images.length > 0 } };
  if (replace) replaceTop(next.mode, next.args);
  else push(next.mode, next.args);
}

// このモードについて（使い方・データの扱い・見本の写真の出典）
function aboutStudio() {
  return h(
    "details",
    { class: "ps-about", id: "ps-about" },
    h("summary", { text: "このモードについて（使い方・データ・画像の出典）" }),
    // 【v442】3つの名前の関係を1文で
    h("p", { class: "ps-note", id: "ps-about-names", text: "「思い出の写真・動画」の中に、写真・動画を保存して見る「思い出アルバム」と、写真をかわいく加工する「推しフォトスタジオ」があります。" }),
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
  // 【v438 ⑧】見本は「写真を選んだら始まるデザイン」で描く（用途の記録があればそのデザイン）
  const use = designUseOf(args.template ?? "", args.source ?? "");
  const frameId = frameIdForTemplate(args.template ?? "") || (USE_START_FRAME[use] !== "pink" ? USE_START_FRAME[use] : "");
  const remembered = loadDesignMemory()[use];
  const previewFrame = remembered?.frameId && remembered.frameId !== "matome" ? remembered.frameId : frameId || "pink";
  const frame = frameById(previewFrame);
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
  // 【v451 photo・レビュー#4】撮影日の分からない写真に今日の日付を入れない（下の飾りの画面とそろえる）
  renderFramePreview(preview, initialDesignSettings(previewFrame, { date: args.fields?.date || "", oshi, fields: args.fields, members, last: remembered ?? null }), photo, { maxLong: 1000 });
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
    session.templateArg = args.template ?? null;
    session.fields = args.fields ?? {};
    // 【v437 仕上げ】前回のデザインは同じ用途のときだけ引き継ぐ（用途＝呼んだ画面・テンプレート。js/photoStudioDesigns.js）
    // 保存してある作品を直すときは、その作品のデザインを用途にする（直しただけで、ほかの用途の始まりを変えない）
    session.designUse = designUseOf(args.template ?? (args.workId ? session.settings?.frameId ?? "" : ""), session.source, { collage: Boolean(session.collage) });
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
  const [oshi, members, editorModule] = await Promise.all([loadOshiProfile(), loadMembersForPicker(), loadEditorModule()]);
  // 【v438 ⑧】用途で始まりを決める。前回の記録は用途ごと（ほかの用途の記録は使わない）
  const memory = loadDesignMemory();
  const use = session.designUse;
  const first = session.collage ? session.collage.decoded[0] : session.decoded;
  const collageCount = session.collage ? Math.min(COLLAGE_MAX_PHOTOS, session.collage.images.length) : 0;
  const designs = recommendDesigns({ template: args.template ?? "", source: session.source, collage: collageCount >= 2, tone: analyzePhotoTone(first), memory, explicit: Boolean(args.explicit) });
  // 【v451 photo・レビュー#4】撮影日が無いときは今日の日付を入れない（前は今日の日付が飾りに入り、そのまま作品の日付＝撮影日として保存された）。
  // 日付は飾りの［日付］で自分で入れられる。保存してある作品は変えない
  const date = args.fields?.date || session.taken?.date || "";
  // 始まりのデザインと同じデザインの記録があれば、比率・色もその記録から
  const memoryFor = (frameId) => [memory[use], memory[useOfFrame(frameId)]].find((entry) => entry?.frameId === frameId) ?? null;
  const make = (frameId, useMemory) => initialDesignSettings(frameId, { date, oshi, fields: args.fields ?? {}, last: useMemory ? memoryFor(frameId) : null, collageCount, members });
  const resetFrame = designs.find((item) => item.badge === "おすすめ")?.frameId ?? designs[0].frameId;
  return {
    designs,
    settings: session.settings ?? make(designs[0].frameId, true),
    reset: () => make(resetFrame, false),
    last: memory[use] ?? null,
    use,
    date,
    editorModule,
  };
}

function mountDecorate(session, design, args = {}) {
  const content = ui.ctx.elements.content;
  const message = h("div", { class: "ps-message-slot", id: "ps-decorate-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "ps-decorate-panel" });
  // 下に固定の帯：［アルバムに保存］（このアプリの中）・［スマホに保存］（端末の写真・ファイルへ。共有もこの中）。
  // 【v438】保存先の違いが初めてでも分かるように、ボタンに小さく「アプリの中」「写真・ファイルへ」と書く（v437 は［保存］［書き出す］［共有］）。
  // iPhone では［書き出す］も［共有］も同じ共有シートを開いていたので、［共有］は［スマホに保存］の欄の中にまとめた
  const saveTitle = h("b", {});
  const saveSub = h("small", {});
  const saveLabel = h("span", { class: "ps-bar-texts" }, saveTitle, saveSub);
  const saveButton = h("button", { type: "button", class: "ps-button ps-save-main", id: "ps-save-album" }, lineIcon(ICONS.heart), saveLabel);
  const exportButton = h(
    "button",
    { type: "button", class: "ps-button ps-button--ghost ps-save-phone", id: "ps-export", "aria-label": "スマホに保存（写真アプリ・ファイルへ書き出す・共有）" },
    lineIcon(ICONS.download),
    h("span", { class: "ps-bar-texts" }, h("b", { text: "スマホに保存" }), h("small", { text: "写真・ファイルへ" })),
  );
  // 保存の途中・失敗・完了を、いつも見えている帯の中に出す（v437 は編集の画面の途中に出していたので、画面によっては見えなかった）
  const barStatus = h("p", { class: "ps-save-bar-status", id: "ps-save-bar-status", role: "status", "aria-live": "polite", hidden: true });
  const bar = h("div", { class: "ps-save-bar", id: "ps-save-bar" }, barStatus, saveButton, exportButton);
  session.bar = { saveButton, exportButton, status: barStatus, setLabel: (title, sub) => {
    saveTitle.textContent = title;
    saveSub.textContent = sub;
  } };
  const collage = session.collage;
  const first = collage ? collage.decoded[0] : session.decoded;
  const notices = [
    collage && session.skipped > 0 ? h("p", { class: "ps-notice", text: "並べられるのは4枚までです。選んだ写真のうち、先頭の4枚を使っています（たくさんの写真をそのまま残すときは、アルバムの［＋ 追加］）。" }) : null,
    args.mixedVideo ? h("p", { class: "ps-notice", text: "動画は写真と一緒に並べられないので、写真だけを使っています（動画は1本ずつ選ぶと、動くフォトカードにできます）。" }) : null,
  ].filter(Boolean);
  // 【v438 ⑧】この用途の記録だけを忘れる（ほかの用途の記録はそのまま）
  const forgetLast = design.last
    ? h("button", {
        type: "button",
        class: "pfe-chip",
        id: "ps-forget-last",
        text: `「${USE_LABELS[design.use] ?? "この用途"}」の前回のデザインを忘れる`,
        onclick: (event) => {
          forgetDesign(design.use);
          event.target.disabled = true;
          event.target.textContent = `次から「${USE_LABELS[design.use] ?? "この用途"}」はおすすめで始めます`;
        },
      })
    : null;
  const editor = design.editorModule.createFrameEditor(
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
        refreshSaveBar(session);
      },
    },
  );
  // 保存の帯は編集の画面の最後の子（画面の下に貼り付く。position: sticky は親の中でだけ動くので、高い親に入れる）
  editor.element.append(bar);
  session.editor = editor;
  session.message = message;
  session.panelSlot = panelSlot;
  refreshSaveBar(session);
  saveButton.addEventListener("click", () => {
    // 【v438】二重に保存しない：保存の途中は何もしない。保存済みで変更が無いときは、保存完了の欄をもう一度出すだけ
    if (session.saving) return;
    if (session.workId && !session.editor.isDirty()) {
      showSavedSheet(session);
      return;
    }
    if (session.workId) saveChanges(session, message);
    else quickSave(session, message, panelSlot);
  });
  exportButton.addEventListener("click", () => openExport(session, panelSlot, "export"));
  put(content, editor.element);
}

// 【v438】［アルバムに保存］の文字：まだ保存していない／保存の途中／保存済み（変更なし）／保存済みで変更あり
function refreshSaveBar(session) {
  const bar = session?.bar;
  if (!bar) return;
  if (session.saving) bar.setLabel("保存しています…", "閉じずにお待ちください");
  else if (!session.workId) bar.setLabel("アルバムに保存", "アプリの中");
  else if (session.editor?.isDirty?.()) bar.setLabel("変更を保存", "アルバムの作品を直す");
  else bar.setLabel("保存済み ✓", "アルバムの中");
  bar.saveButton.classList.toggle("is-saved", Boolean(session.workId) && !session.saving && !session.editor?.isDirty?.());
  bar.saveButton.setAttribute("aria-busy", session.saving ? "true" : "false");
  bar.saveButton.disabled = Boolean(session.saving);
  bar.exportButton.disabled = Boolean(session.saving);
}

function setBarStatus(session, text, kind = "") {
  const status = session?.bar?.status;
  if (!status) return;
  status.hidden = !text;
  status.className = `ps-save-bar-status${kind ? ` is-${kind}` : ""}`;
  status.textContent = text;
}

// 【v438】本当に入ったかを読み直して確かめる（作品と、使う写真の全部）。IndexedDB の書き込みが終わったと言われても、読めなければ成功としない
async function verifySavedWork(studio, workId) {
  const record = await studio.getWork(workId);
  if (!record?.thumb) return null;
  const photos = await Promise.all((record.photoIds ?? []).map((id) => studio.getPhoto(id)));
  if (photos.length === 0 || photos.some((photo) => !photo?.blob || photo.blob.size === 0)) return null;
  return record;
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
    refreshSaveBar(session);
    setBarStatus(session, "");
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
  rememberDesign(session.editor.getSettings(), session.designUse);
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
// 【v438】保存の流れ：押す → 「保存しています…」（ボタンは押せない＝二重に保存しない）→ 書く → 読み直して確かめる →
// 確かめられたときだけ「保存しました」の欄（保存した作品の絵・保存した作品を見る・スマホにも保存・続けて作る・編集に戻る）。
// 失敗したら「保存しました」とは出さず、作っていた作品はそのまま（もう一度［アルバムに保存］を押せる）
async function quickSave(session, message, panelSlot) {
  if (session.saving) return;
  session.saving = true;
  refreshSaveBar(session);
  setBarStatus(session, "アルバムに保存しています…");
  try {
    const studio = await store();
    const current = session.editor.getSettings();
    const thumb = await sessionThumb(session, current);
    // 【v438 ⑧】アルバムはデザイン → 用途で決める（前にほかの用途で選んだアルバムを使わない）
    const albumId = albumForSettings(current, { source: session.source, use: session.designUse, fallback: "other" });
    const result = await studio.addWork(
      { kind: session.collage ? "collage" : "frame", settings: current, albumId, takenAt: session.taken?.takenAt ?? "", ...workFieldsFromSettings(current) },
      session.collage ? session.collage.images : [session.images],
      thumb,
    );
    const verified = await verifySavedWork(studio, result.work.workId);
    if (!verified) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
    if (ui.session !== session) return;
    rememberDesign(current, session.designUse);
    session.workId = verified.workId;
    session.meta = verified;
    session.saved = true;
    session.reusedPhotos = result.reusedPhotos;
    session.editor.markSaved();
    // 画面の記録を「保存した作品の編集」に替える（ほかの画面へ行って戻ってきても、新しい作品として二重に保存しない）
    rememberSavedWork(session);
    panelSlot.replaceChildren();
    const albums = await studio.listAlbums();
    session.albumName = albums.find((album) => album.albumId === albumId)?.name ?? "アルバム";
    session.saving = false;
    refreshSaveBar(session);
    session.albumId = albumId;
    setBarStatus(session, `思い出アルバム${albumPhrase(albumId, session.albumName)}に保存しました（このアプリの中）`, "ok");
    showSavedSheet(session);
  } catch (error) {
    console.warn("[フォトスタジオ] 保存できませんでした", error);
    session.saving = false;
    refreshSaveBar(session);
    const text = `${studioStoreErrorText(error)}`;
    // 【v438 I-22】この画面では保存できない（プライベートブラウズなど）：何度押しても同じなので、帯には短く・すぐ下に［スマホに保存］を出す
    const unavailable = error?.code === "unavailable";
    setBarStatus(session, unavailable ? "この画面ではアプリの中に保存できません。右の［スマホに保存］なら残せます。" : text, "error");
    setChildren(message,
      h("p", { class: "ps-status is-error", id: "ps-save-error", text }),
      unavailable ? h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-save-error-export", onclick: () => openExport(session, panelSlot, "export") }, lineIcon(ICONS.download), "スマホに保存する（写真・ファイルへ）") : null,
    );
  } finally {
    session.saving = false;
    refreshSaveBar(session);
  }
}

// 【v438 I-15】アルバムの名前の言い方。初めからある「その他」は、何の分け方か分かるように言い足す
// （名前を変えてあるときは、その名前だけ）
function albumPhrase(albumId, name) {
  if (albumId === "other" && name === "その他") return "の「その他」（ライブ・イベント・グッズ・聖地巡礼のどれにも分けていない写真）";
  return `「${name}」`;
}

function rememberSavedWork(session) {
  const top = ui.stack.at(-1);
  if (top?.mode !== "decorate" || !session.workId) return;
  const args = { workId: session.workId, source: session.source, template: top.args?.template ?? null };
  ui.stack[ui.stack.length - 1] = { mode: "decorate", args };
  session.token = args;
}

// 呼んだ画面の名前（保存したあとに「〇〇に戻る」と出す）
const FROM_LABELS = {
  start: "ホーム",
  seichi: "聖地巡礼",
  seichiSpot: "聖地の詳細",
  seichiPhoto: "聖地巡礼の写真",
  qa: "質問AI",
  appSearch: "検索",
  liveHub: "ライブ",
  goods: "グッズ図鑑",
  goodsDetail: "グッズ",
  members: "メンバー",
  memberDetail: "メンバー",
  calendar: "カレンダー",
};
function returnLabel() {
  if (ui.stack[0]?.mode === "top") return "思い出の写真・動画のホームへ";
  const name = FROM_LABELS[ui.from];
  return name ? `${name}に戻る` : "元の画面に戻る";
}
// スタジオのトップへ戻る（トップから来たとき）／呼んだ画面へ帰る（聖地巡礼・質問AI などから来たとき）
function leaveToHomeOrCaller() {
  closeSavedSheet();
  if (ui.stack[0]?.mode === "top") {
    ui.ctx.playBackSound?.();
    ui.stack = [ui.stack[0]];
    window.scrollTo?.(0, 0);
    render();
    return;
  }
  ui.ctx.playBackSound?.();
  endSession();
  ui.stack = [];
  releaseUrls();
  ui.ctx.navigate(ui.from || "start");
}

function closeSavedSheet() {
  const layer = document.getElementById("ps-saved");
  if (!layer) return false;
  layer.cleanup?.();
  layer.remove();
  return true;
}

// 【v438】保存の完了の欄（下から出る）。毎回アルバムへ移らない（編集の画面のまま。必要な人だけ次へ）
function showSavedSheet(session) {
  closeSavedSheet();
  const work = session.meta;
  if (!work) return;
  const thumbUrl = work.thumb ? URL.createObjectURL(work.thumb) : "";
  const phoneStatus = h("p", { class: "ps-status", id: "ps-saved-phone-status", role: "status", "aria-live": "polite" });
  // iPhone の共有シートは「押してすぐ」でないと開かないので、スマホへ保存する画像は欄を出したときに先に作っておく
  let phoneImage = null;
  const toPhone = h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-saved-to-phone", disabled: true }, lineIcon(ICONS.download), h("span", { text: "スマホの写真にも保存" }));
  const preparing = session.editor
    .exportImage("jpeg")
    .then((image) => {
      phoneImage = image;
      toPhone.disabled = false;
    })
    .catch(() => {
      phoneStatus.className = "ps-status is-error";
      phoneStatus.textContent = "スマホに保存する画像を作れませんでした。編集の画面の［スマホに保存］から試してください。";
    });
  toPhone.addEventListener("click", async () => {
    if (!phoneImage) return;
    toPhone.disabled = true;
    const result = await deliverImage(phoneImage.blob);
    toPhone.disabled = false;
    phoneStatus.className = `ps-status${result.method === "failed" ? " is-error" : ""}`;
    phoneStatus.textContent = phoneResultText(result);
  });
  const nextInput = pickInput("別の写真で作る", {
    id: "ps-saved-next",
    className: "ps-button ps-button--ghost ps-button--small",
    multiple: true,
    onFiles: (files) => {
      closeSavedSheet();
      const top = ui.stack.at(-1);
      const fields = { ...(top?.args?.fields ?? session.fields ?? {}) };
      delete fields.date; // 日付は次の写真の撮影日から（前の写真の日付を勝手に使わない）
      startFromFiles(files, { replace: true, template: session.templateArg ?? null, source: session.source === "seichi" ? "device" : session.source, fields });
    },
  });
  const layer = h(
    "div",
    { class: "ps-confirm-layer ps-saved-layer", id: "ps-saved", role: "dialog", "aria-modal": "true", "aria-labelledby": "ps-saved-title" },
    h(
      "div",
      { class: "ps-confirm ps-saved-sheet" },
      h("p", { class: "ps-saved-title", id: "ps-saved-title" }, h("span", { class: "ps-saved-check", "aria-hidden": "true", text: "✓" }), "保存しました！"),
      // 【v438 本人の確認 2】完了の文は短く（「保存しました！」「思い出アルバムに追加されました」＋大きな作品の絵）。細かい説明は［くわしく］の中へ
      h("p", { class: "ps-saved-where", id: "ps-saved-where", text: `思い出アルバム「${session.albumName ?? "アルバム"}」に追加されました` }),
      thumbUrl ? h("img", { class: "ps-saved-thumb", id: "ps-saved-thumb", src: thumbUrl, alt: "保存した作品", decoding: "async" }) : null,
      h(
        "div",
        { class: "ps-saved-main" },
        h("button", { type: "button", class: "ps-button", id: "ps-saved-open-work", onclick: () => openSavedWork(session) }, lineIcon(ICONS.images), "保存した作品を見る"),
        toPhone,
        phoneStatus,
      ),
      h("div", { class: "ps-saved-row" }, nextInput, h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", id: "ps-saved-close", text: "編集に戻る", onclick: () => closeSavedSheet() })),
      h(
        "div",
        { class: "ps-saved-links" },
        h("button", { type: "button", class: "ps-text-button", id: "ps-saved-details", text: "タイトル・メモを入れる", onclick: () => {
          closeSavedSheet();
          openDetailsPanel(session, session.panelSlot, session.message);
        } }),
        h("button", { type: "button", class: "ps-text-button", id: "ps-saved-home", text: returnLabel(), onclick: () => leaveToHomeOrCaller() }),
      ),
      h(
        "details",
        { class: "ps-saved-more", id: "ps-saved-more" },
        h("summary", { text: "くわしく（保存した場所）" }),
        h("p", { class: "ps-note ps-saved-explain", id: "ps-saved-explain", text: `このアプリの中に保存しました。アルバムの作品は、この端末のこのアプリだけで見られます。スマホの写真アプリにはまだ入っていません（入れたいときは［スマホの写真にも保存］）。機種変更に備えるときは、トップの「バックアップ」でファイルにします。${session.albumId === "other" ? "「その他」は、ライブ・グッズなどに分けていない写真の置き場です。あとで［タイトル・メモを入れる］から変えられます。" : ""}${session.reusedPhotos > 0 ? "同じ写真はすでにあったので、写真は1枚分だけ持っています。" : ""}` }),
      ),
    ),
  );
  layer.cleanup = () => {
    if (thumbUrl) URL.revokeObjectURL(thumbUrl);
    preparing.catch(() => {});
  };
  // 外側（暗い所）を押したら閉じる（編集に戻る）
  layer.addEventListener("click", (event) => {
    if (event.target === layer) closeSavedSheet();
  });
  ui.ctx.elements.content.append(layer);
  layer.querySelector("#ps-saved-open-work")?.focus();
}

// 保存した作品をそのまま開く（アルバムの一覧から探さない）。［戻る］ではアルバムの一覧へ（保存先が分かるように）
function openSavedWork(session) {
  if (!session.workId) return;
  closeSavedSheet();
  ui.ctx.playClickSound?.();
  const workId = session.workId;
  ui.stack.splice(ui.stack.length - 1, 1, { mode: "album", args: { highlight: workId } }, { mode: "work", args: { workId } });
  window.scrollTo?.(0, 0);
  render();
}

// 端末へ渡した結果の文。iPhone の共有シートは、写真アプリに入ったかをアプリから確かめられないので「保存しました」と言い切らない
// 【v438】結果の文は js/photoExport.js へ移した（聖地巡礼の写真の画面と同じ言い方にするため）。前の名前でも使えるようにする
export { phoneResultText };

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

// 保存した作品を直したとき（2回目からの保存）：帯に知らせるだけ（完了の欄は［保存済み ✓］を押すと、もう一度出る）
async function saveChanges(session, message) {
  if (session.saving) return;
  session.saving = true;
  refreshSaveBar(session);
  setBarStatus(session, "変更を保存しています…");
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
    await studio.updateWork(session.workId, { settings: current, ...fill }, thumb);
    const verified = await verifySavedWork(studio, session.workId);
    if (!verified || verified.thumb?.size !== thumb.thumb?.size) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
    if (ui.session !== session) return;
    rememberDesign(current, session.designUse);
    session.meta = verified;
    session.saved = true;
    session.editor.markSaved();
    session.saving = false;
    setBarStatus(session, "変更を保存しました（アルバムの作品を直しました）", "ok");
    message.replaceChildren(h("div", { class: "ps-saved-inline", id: "ps-changes-saved" }, h("p", { class: "ps-status is-ok", text: "変更を保存しました。" })));
  } catch (error) {
    session.saving = false;
    setBarStatus(session, studioStoreErrorText(error), "error");
    message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
  } finally {
    session.saving = false;
    refreshSaveBar(session);
  }
}

// ---- 思い出アルバム（中身は js/photoStudioAlbum.js） ----
function albumApi(token) {
  return store().then((studio) => ({
    store: studio,
    push,
    replace: replaceTop, // 【v446 photo2】今の画面を別の画面に置きかえる（公演を付けた・外したあと、［戻る］で空の画面に戻らないように）
    objectUrl,
    revokeUrl,
    releaseUrls,
    isCurrent: () => stillCurrent(token),
    state: ui,
    videoEnabled: PHOTO_STUDIO_FEATURES.video,
    storyEnabled: PHOTO_STUDIO_FEATURES.story,
    movieLab: isMovieLabEnabled(),
    renderAlbumManager,
    renderWorkImage: (work) => renderWorkImage(studio, work),
    // 【v440 uxfix R-02】聖地巡礼の「この場所のアルバム」に保存した写真も、思い出アルバムに出す（写さない＝複製しない・聖地巡礼の DB は読むだけ）
    listSeichiWorks: () => listSeichiAlbumWorks(studio),
    seichiDecorate: (work) => push("decorate", { file: { seichiRecord: work.seichiPhoto }, source: "seichi", fields: seichiPhotoFields(work.seichiPhoto) }),
    updateSeichiRefs: (photoIds, change) => updateSeichiRefs(photoIds, change),
  }));
}

// ---- 【v440 uxfix R-02】聖地巡礼で保存した写真を、思い出アルバムの一覧に「見るだけ」で並べる ----
// ・聖地巡礼の写真の DB（js/seichiPhotoStore.js）を読むだけ。思い出アルバムの DB へは写さない（容量を2倍にしない・移し替えない・消さない）
// ・公開の聖地の写真（spotId あり）だけ。自分だけの記録の写真は聖地巡礼の中だけ
// ・前に［この場所の写真をアルバムへ］で写した写真（思い出アルバムに同じ中身がある）は、二重に並べない（中身のハッシュで見分ける）
const seichiHashCache = new Map(); // `${photoId}:${size}` → ハッシュ（開いている間だけ）
// 【v441】聖地巡礼の写真の「お気に入り」「入れたアルバム」（写真は写さず、印だけを覚える）。
// 形：{ [photoId]: { fav?: true, albums?: [albumId...] } }。古い版のアプリはこの印を読まない（聖地巡礼の写真そのものには触れない）
export const SEICHI_REFS_KEY = "equalLovePhotoStudio.seichiRefs.v1";
export function readSeichiRefs(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(SEICHI_REFS_KEY) ?? "null");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}
// change：{ favorite?: boolean, addAlbum?: albumId, removeAlbum?: albumId }
export function updateSeichiRefs(photoIds, change = {}, storage = globalThis.localStorage) {
  const refs = readSeichiRefs(storage);
  const validId = (id) => typeof id === "string" && /^[a-z0-9-]{2,64}$/.test(id);
  photoIds.filter((id) => typeof id === "string" && /^[A-Za-z0-9_-]{2,80}$/.test(id)).forEach((photoId) => {
    const entry = { ...(refs[photoId] ?? {}) };
    if (change.favorite === true) entry.fav = true;
    if (change.favorite === false) delete entry.fav;
    const list = new Set(Array.isArray(entry.albums) ? entry.albums.filter(validId) : []);
    if (validId(change.addAlbum) && change.addAlbum !== "seichi") list.add(change.addAlbum);
    if (validId(change.removeAlbum)) list.delete(change.removeAlbum);
    if (list.size > 0) entry.albums = [...list].slice(0, 20);
    else delete entry.albums;
    if (Object.keys(entry).length > 0) refs[photoId] = entry;
    else delete refs[photoId];
  });
  try {
    storage?.setItem(SEICHI_REFS_KEY, JSON.stringify(refs));
  } catch {
    // 覚えられなくても、写真はそのまま
  }
  return refs;
}
export function seichiPhotoWork(photo, refs = {}) {
  const fields = seichiPhotoFields(photo);
  const ref = refs[photo.photoId] ?? {};
  return {
    workId: `seichi-photo:${photo.photoId}`,
    virtual: "seichi",
    seichiPhoto: photo,
    kind: "plain",
    photoIds: [],
    albumId: "seichi",
    alsoAlbumIds: Array.isArray(ref.albums) ? ref.albums.filter((id) => typeof id === "string") : [],
    seichiSpotId: photo.spotId,
    placeName: fields.placeName ?? "",
    title: "",
    eventName: "",
    memo: photo.memo ?? "",
    date: photo.date ?? "",
    takenAt: "",
    tags: [],
    memberIds: [],
    favorite: ref.fav === true,
    thumb: photo.thumb ?? photo.blob,
    thumbWidth: photo.thumbWidth || photo.width || 300,
    thumbHeight: photo.thumbHeight || photo.height || 300,
    createdAt: photo.createdAt || 1,
    updatedAt: photo.updatedAt || photo.createdAt || 1,
  };
}
export async function listSeichiAlbumWorks(studio, { loadStore = null } = {}) {
  if (!loadStore && !hasSeichiPhotos()) return [];
  let photos = [];
  try {
    const module = loadStore ? await loadStore() : ui.ctx?.loadSeichiPhotoStore ? await ui.ctx.loadSeichiPhotoStore() : await import("./seichiPhotoStore.js");
    photos = (await (await module.getSharedSeichiPhotoStore()).list()).filter((photo) => photo.spotId && photo.blob);
  } catch {
    return [];
  }
  if (photos.length === 0) return [];
  // 思い出アルバムに写した聖地の写真のハッシュ（写したことが無ければ、ハッシュは数えない）
  let copied = new Set();
  try {
    copied = new Set((await studio.listPhotos()).filter((photo) => photo.source === "seichi" && photo.hash).map((photo) => photo.hash));
  } catch {
    copied = new Set();
  }
  const shown = [];
  const refs = readSeichiRefs();
  for (const photo of photos) {
    if (copied.size > 0) {
      const key = `${photo.photoId}:${photo.blob.size}`;
      if (!seichiHashCache.has(key)) seichiHashCache.set(key, await hashBlob(photo.blob).catch(() => ""));
      if (copied.has(seichiHashCache.get(key))) continue;
    }
    shown.push(seichiPhotoWork(photo, refs));
  }
  return shown;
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
  const { renderAlbumView } = await loadAlbumModule();
  if (stillCurrent(token)) await renderAlbumView(ui.ctx.elements.content, api, args);
}

// 全画面で見るときの大きな画像（そのまま保存した写真は写真そのもの。飾った作品はフレームを付けて描く）
async function renderWorkImage(studio, work) {
  if (work.kind === "video") return null;
  if (work.virtual === "seichi") {
    if (!work.seichiPhoto?.blob) return null;
    const image = h("img", { src: objectUrl(work.seichiPhoto.blob), alt: work.placeName || "聖地巡礼の写真", decoding: "async" });
    await image.decode?.().catch(() => {});
    return image;
  }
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

// 【v440 uxfix R-10】アルバムの名前の字数（保存のときと同じ数え方：前後の空白を除いた長さ）
function albumNameLength(value) {
  return String(value ?? "").trim().length;
}
function updateNameCount(input, counter, button) {
  const length = albumNameLength(input.value);
  const over = length > ALBUM_NAME_MAX;
  counter.textContent = over ? `${length - ALBUM_NAME_MAX}字多すぎます（${ALBUM_NAME_MAX}字まで）` : `あと${ALBUM_NAME_MAX - length}字（${ALBUM_NAME_MAX}字まで）`;
  counter.classList.toggle("is-over", over);
  input.setAttribute("aria-invalid", over ? "true" : "false");
  button.disabled = over;
}

// アルバムの整理：作る・名前を変える・並べ替える・消す（【v440】並べ替え・作ったらそのアルバムを開く。
// 消せるのは自分で作ったアルバムだけ。中の作品は消さない：ほかのアルバムにも入っていればそのまま、どこにも無ければ「その他」へ）
// options.onChange({ added?, deleted? })：アルバムの一覧を描き直す（無ければ画面ごと描き直す）
async function renderAlbumManager(slot, { onChange = null } = {}) {
  const studio = await store();
  const changed = async (change = {}) => {
    if (onChange) await onChange(change);
    else render();
  };
  const message = h("p", { class: "ps-status", role: "status", id: "ps-album-manage-message" });
  // 【v440 uxfix R-10】名前は ALBUM_NAME_MAX 字まで。黙って切らない：残りの字数を出し、多すぎるときは［作る］［保存］を押せなくする
  const nameInput = h("input", { type: "text", id: "ps-album-new-name", placeholder: "新しいアルバムの名前（例：ツアーファイナル）", "aria-describedby": "ps-album-new-name-count" });
  const nameCount = h("small", { class: "ps-name-count", id: "ps-album-new-name-count", "aria-live": "polite" });
  const list = h("div", { class: "ps-album-manage-list", id: "ps-album-manage-list" });
  const addButton = h("button", {
    type: "button",
    class: "pfe-chip",
    id: "ps-album-new-add",
    text: "作る",
    onclick: async () => {
      if (albumNameLength(nameInput.value) > ALBUM_NAME_MAX) return;
      try {
        const album = await studio.addAlbum(nameInput.value);
        nameInput.value = "";
        updateNameCount(nameInput, nameCount, addButton);
        message.textContent = `アルバム「${album.name}」を作りました。［選ぶ］→［アルバムへ］で写真・動画を入れられます。`;
        await draw();
        await changed({ added: album.albumId });
      } catch (error) {
        message.textContent = studioStoreErrorText(error);
      }
    },
  });
  nameInput.addEventListener("input", () => updateNameCount(nameInput, nameCount, addButton));
  updateNameCount(nameInput, nameCount, addButton);
  const draw = async () => {
    const albums = await studio.listAlbums();
    const counts = new Map(await Promise.all(albums.map(async (album) => [album.albumId, await studio.countWorksInAlbum(album.albumId)])));
    const move = async (index, step) => {
      const ids = albums.map((album) => album.albumId);
      const target = index + step;
      if (target < 0 || target >= ids.length) return;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      try {
        await studio.reorderAlbums(ids);
        message.textContent = "並びを変えました。";
        await draw();
        await changed({});
        list.querySelector(`[data-album-id="${CSS.escape(ids[target])}"] [data-move="${step < 0 ? "up" : "down"}"]`)?.focus();
      } catch (error) {
        message.textContent = studioStoreErrorText(error);
      }
    };
    // 【v440 uxfix R-17】1つのアルバムは1行（↑↓・名前と件数・✎ 名前を変える・消す）。名前の欄と［保存］は ✎ を押したときだけ出す
    const renameBox = (album, row, opener) => {
      const input = h("input", { type: "text", value: album.name, "aria-label": `${album.name}の新しい名前`, dataset: { albumId: album.albumId }, "aria-describedby": `ps-album-rename-count-${album.albumId}` });
      const count = h("small", { class: "ps-name-count", id: `ps-album-rename-count-${album.albumId}`, "aria-live": "polite" });
      const close = () => {
        box.remove();
        opener.setAttribute("aria-expanded", "false");
        opener.focus();
      };
      const save = h("button", {
        type: "button",
        class: "pfe-chip",
        text: "保存",
        dataset: { renameAlbum: album.albumId },
        onclick: async () => {
          if (albumNameLength(input.value) > ALBUM_NAME_MAX) return;
          try {
            await studio.renameAlbum(album.albumId, input.value);
            message.textContent = "名前を変えました。";
            await draw();
            await changed({});
          } catch (error) {
            message.textContent = studioStoreErrorText(error);
          }
        },
      });
      input.addEventListener("input", () => updateNameCount(input, count, save));
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") save.click();
        if (event.key === "Escape") close();
      });
      const box = h("div", { class: "ps-album-row ps-album-rename", dataset: { renameFor: album.albumId } }, input, save, h("button", { type: "button", class: "ps-text-button", text: "やめる", onclick: close }), count);
      updateNameCount(input, count, save);
      return box;
    };
    list.replaceChildren(
      ...albums.map((album, index) => {
        const row = h("div", { class: "ps-album-row ps-album-row--line", dataset: { albumId: album.albumId } });
        const edit = h(
          "button",
          {
            type: "button",
            class: "ps-icon-chip ps-album-row-edit",
            "aria-label": `${album.name}の名前を変える`,
            "aria-expanded": "false",
            dataset: { renameOpen: album.albumId },
            onclick: () => {
              const open = list.querySelector(`[data-rename-for="${CSS.escape(album.albumId)}"]`);
              if (open) {
                open.remove();
                edit.setAttribute("aria-expanded", "false");
                return;
              }
              const box = renameBox(album, row, edit);
              row.after(box);
              edit.setAttribute("aria-expanded", "true");
              box.querySelector("input")?.focus();
            },
          },
          lineIcon(ICONS.edit),
        );
        put(
          row,
          h("span", { class: "ps-album-row-order" }, h("button", { type: "button", class: "ps-icon-chip", "aria-label": `${album.name}を上へ`, dataset: { move: "up" }, disabled: index === 0, text: "↑", onclick: () => move(index, -1) }), h("button", { type: "button", class: "ps-icon-chip", "aria-label": `${album.name}を下へ`, dataset: { move: "down" }, disabled: index === albums.length - 1, text: "↓", onclick: () => move(index, 1) })),
          h("span", { class: "ps-album-row-name" }, h("b", { text: album.name }), h("small", { class: "ps-album-row-count", text: `${counts.get(album.albumId) ?? 0}件` })),
          edit,
          album.builtIn
            ? null
            : h(
                "button",
                {
                  type: "button",
                  class: "ps-icon-chip ps-chip-danger ps-album-row-delete",
                  "aria-label": `アルバム「${album.name}」を消す`,
                  dataset: { deleteAlbum: album.albumId },
                  onclick: () => {
                    document.getElementById("ps-album-delete-confirm")?.remove();
                    const count = counts.get(album.albumId) ?? 0;
                    const confirmBox = h(
                      "div",
                      { class: "ps-confirm ps-confirm--inline", id: "ps-album-delete-confirm" },
                      h("p", { class: "ps-confirm-title", text: `アルバム「${album.name}」を消しますか？` }),
                      h("p", { class: "ps-confirm-text", text: count > 0 ? `中の写真・動画 ${count}件は消しません（ほかのアルバムにも入っているものはそのまま、どこにも入っていないものは「その他」へ移します）。` : "中に写真・動画はありません。" }),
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
                              message.textContent = `アルバムを消しました（「その他」へ移したもの ${moved}件）。写真・動画は消していません。`;
                              await draw();
                              await changed({ deleted: album.albumId });
                            } catch (error) {
                              message.textContent = studioStoreErrorText(error);
                            }
                          },
                        }),
                        h("button", { type: "button", class: "ps-button ps-button--ghost", text: "やめる", onclick: () => confirmBox.remove() }),
                      ),
                    );
                    row.after(confirmBox);
                  },
                },
                lineIcon(ICONS.trash),
              ),
        );
        return row;
      }),
    );
  };
  await draw();
  slot.replaceChildren(
    h(
      "div",
      { class: "ps-save-panel ps-album-manager", id: "ps-album-manager" },
      h("div", { class: "ps-album-manager-head" }, h("p", { class: "px-title", text: "アルバムを作る・整理する" }), h("button", { type: "button", class: "ps-text-button", id: "ps-album-manage-close", text: "閉じる", onclick: () => slot.replaceChildren() })),
      h("div", { class: "ps-album-row ps-album-row--new" }, nameInput, addButton, nameCount),
      message,
      list,
      h("p", { class: "ps-note", text: "↑↓で並べ替え、✎で名前を変えられます。初めからあるアルバム（ライブ・イベント・グッズ・聖地巡礼・その他）は消せません。1枚の写真を複数のアルバムに入れても、写真はコピーしません。" }),
    ),
  );
}

// ---- バックアップ・復元（【v438】写真・動画・作品・アルバム・ストーリー。大きいときは分けて、ファイルごとに保存） ----
async function renderBackup() {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  const studio = await store();
  const zip = await import("./photoStudioZipBackup.js");
  const { formatSize } = await import("./storageUsage.js");
  const record = await import("./backupRecord.js").catch(() => null);
  let plan;
  try {
    plan = await zip.planZipBackup(studio);
  } catch (error) {
    if (stillCurrent(token)) put(content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (!stillCurrent(token)) return;
  let totalBytes = plan.parts.reduce((sum, part) => sum + part.bytes, 0);
  const partList = h("div", { class: "ps-backup-parts", id: "ps-backup-parts" });
  const exportStatus = h("p", { class: "ps-status", role: "status", id: "ps-backup-export-status" });
  // 【v442】前回の書き出し（この端末で［保存する］を押した日時）
  const lastLine = h("p", { class: "ps-note ps-backup-last", id: "ps-backup-last", text: `前回の書き出し：${record ? record.formatBackupTime(record.readBackupExports().photos) : "—"}` });
  // 1つのファイル：［作る］（中身を確かめながらつなぐ）→［保存する］（iPhone は共有シート。押してすぐ開くように、作ってから押す）
  const partRow = (part, index) => {
    const status = h("p", { class: "ps-status", id: `ps-backup-part-status-${index + 1}` });
    let built = null;
    const button = h("button", { type: "button", class: "ps-button ps-button--small", id: `ps-backup-part-${index + 1}`, text: plan.parts.length > 1 ? `${index + 1}つ目を作る` : "バックアップを作る" });
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        if (!built) {
          status.className = "ps-status";
          status.textContent = "作っています（写真・動画を確かめています）…";
          const blob = await zip.buildZipPart(plan, index, { onProgress: ({ done, total }) => (status.textContent = `作っています… ${Math.round((done / Math.max(1, total)) * 100)}%`) });
          built = { blob, name: zip.zipPartFileName(index, plan.parts.length) };
          status.textContent = `できました（${formatSize(blob.size)}）。［保存する］で端末のファイルへ。`;
          button.textContent = "保存する";
          button.disabled = false;
          return;
        }
        const result = await deliverImage(built.blob, { fileName: built.name });
        // 【v442】書き出した日時を覚える（日時だけ。共有シートで保存した・ダウンロードを始めたとき）
        if (result.method === "shared" || result.method === "downloaded") {
          const record = await import("./backupRecord.js").catch(() => null);
          record?.recordBackupExport("photos");
          if (lastLine) lastLine.textContent = `前回の書き出し：${record?.formatBackupTime(record.readBackupExports().photos) ?? ""}`;
        }
        status.className = `ps-status${result.method === "failed" ? " is-error" : " is-ok"}`;
        status.textContent =
          result.method === "shared"
            ? `共有シートでの操作が終わりました（${built.name}）。「ファイルに保存」を選んだときは、ファイルアプリで確かめてください。`
            : result.method === "cancelled"
              ? "共有シートを閉じました（保存していません）。もう一度［保存する］を押せます。"
              : result.method === "downloaded"
                ? `ダウンロードを始めました（${built.name}）。ファイル・ダウンロードの中を確かめてください。`
                : "保存できませんでした。もう一度［保存する］を押してください。";
      } catch (error) {
        status.className = "ps-status is-error";
        status.textContent = "作れませんでした（端末の空きやメモリーが足りない可能性があります）。もう一度押すと、やり直します。";
        built = null;
        button.textContent = plan.parts.length > 1 ? `${index + 1}つ目を作る` : "バックアップを作る";
      }
      button.disabled = false;
    });
    return h(
      "div",
      { class: "ps-backup-part", dataset: { part: String(index + 1) } },
      h("p", { class: "ps-backup-part-title", text: `${plan.parts.length > 1 ? `${index + 1}／${plan.parts.length}：` : ""}作品 ${part.works.length}件・写真 ${part.photos.length}枚・動画 ${part.videos.length}本・約 ${formatSize(part.bytes)}` }),
      button,
      status,
    );
  };
  partList.replaceChildren(...plan.parts.map(partRow));
  const restoreStatus = h("div", { class: "ps-message-slot", role: "status", "aria-live": "polite", id: "ps-backup-restore-status" });
  const restoreInput = h("input", { type: "file", accept: ".zip,application/zip,application/json,.json", multiple: true, class: "ps-file-input", id: "ps-backup-file", "aria-label": "バックアップのファイルを選ぶ" });
  restoreInput.addEventListener("change", async () => {
    const files = [...(restoreInput.files ?? [])];
    restoreInput.value = "";
    if (files.length === 0) return;
    restoreStatus.replaceChildren(h("p", { class: "ps-status", text: "中身を確かめています（まだ何も変えていません）…" }));
    const jsonFiles = files.filter((file) => /\.json$/i.test(file.name) || file.type === "application/json");
    const zipFiles = files.filter((file) => !jsonFiles.includes(file));
    const results = [];
    // v437 までの .json：今までどおり（足すだけ）
    if (jsonFiles.length > 0) {
      const backup = await import("./photoStudioBackup.js");
      for (const file of jsonFiles) {
        try {
          const result = await backup.restoreStudioBackup(file, studio);
          results.push(h("p", { class: "ps-status is-ok", id: "ps-backup-restored", text: `${file.name}：作品 ${result.worksAdded}件・写真 ${result.photosAdded}枚を戻しました（すでにあった ${result.worksSkipped}件は足していません）。${result.videoWorksNotIncluded > 0 ? `このファイルには動画が入っていません（動画の作品 ${result.videoWorksNotIncluded}件）。` : ""}` }));
        } catch (error) {
          results.push(h("p", { class: "ps-status is-error", text: `${file.name}：${backup.studioBackupErrorText(error)}` }));
        }
      }
    }
    if (zipFiles.length === 0) {
      restoreStatus.replaceChildren(...results);
      await refreshExport();
      return;
    }
    let inspected;
    try {
      inspected = await zip.inspectZipBackups(zipFiles, studio);
    } catch {
      // 【v452 backup】読めないファイルで「確かめています…」のまま止まらないように（何も変えていない）
      restoreStatus.replaceChildren(...results, h("p", { class: "ps-status is-error", id: "ps-backup-restore-unreadable", text: "このファイルを読めませんでした。今の作品は変わっていません。" }));
      return;
    }
    let free = null;
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (Number.isFinite(estimate?.quota)) free = Math.max(0, estimate.quota - estimate.usage);
    } catch {
      free = null;
    }
    const expected = Math.max(0, ...inspected.parts.map((part) => Number(part.manifest.parts) || 1));
    const got = new Set(inspected.parts.map((part) => part.manifest.part));
    const tooBig = free !== null && inspected.newBytes > free;
    // 【v453 backup2】作品（写真・動画）が全部この端末にあっても、アルバム・ストーリー・あとで直した作品の情報だけが足りないことがある（必要な空きは 0B でも戻す意味がある）
    const metaText = zip.metadataChangesText(inspected.metadata);
    const addedText = zip.addedWorksText(inspected);
    const nothingNew = inspected.newWorks === 0 && !(inspected.newLiveNotes > 0) && !(inspected.heldLiveNotes > 0) && !(inspected.newSeichiRefs > 0) && !metaText;
    const go = h("button", { type: "button", class: "ps-button", id: "ps-backup-restore-go", text: tooBig ? "それでも戻す" : "この内容で戻す", disabled: !inspected.ok || nothingNew });
    const summary = h(
      "div",
      { class: "ps-save-panel", id: "ps-backup-restore-summary" },
      h("p", { class: "px-title", text: "戻す前の確認（まだ何も変えていません）" }),
      // 【v458 photo8】増える写真・動画の数を先に、目立つ形で（この端末で削除したものが戻る数も）。消したものが戻る決まりは変えない（取り戻せるように）
      // SE でも読みやすいように、太字の1行目（何件増えるか）と、2行目（そのうち削除したもの）に分ける。読み上げは1つの文（aria-label）
      inspected.ok && addedText
        ? h(
            "p",
            { class: "ps-notice ps-restore-added", id: "ps-backup-restore-added", "aria-label": addedText },
            h("b", { text: `このバックアップから写真・動画が ${inspected.addedWorks}件 追加されます` }),
            // 折り返しは言葉の切れ目で（SE で「削除したも／のも」と切れたため、2つのまとまりに分ける）
            inspected.deletedBack > 0 ? h("small", { id: "ps-backup-restore-deleted-back" }, h("span", { text: "この端末で削除したものも" }), h("span", { text: `含まれます：${inspected.deletedBack}件` })) : null,
          )
        : null,
      inspected.ok
        ? h("p", { class: "ps-note", id: "ps-backup-restore-files", text: Number.isFinite(inspected.addedWorks) ? `選んだファイル：${inspected.partNumbers.join("・")}。この端末にもうある ${inspected.existingWorks + inspected.mergedWorks}件は増やしません。` : `選んだファイル：${inspected.partNumbers.join("・")}。新しく足す作品 ${inspected.newWorks}件・すでにある ${inspected.existingWorks}件（足しません）。` })
        : null,
      // 【v452 backup】ファイルの中身（作った日時・形の版・数・欠けているファイル）。読むだけ
      inspected.ok && inspected.contents ? h("p", { class: "ps-note", id: "ps-backup-restore-contents", text: zip.zipContentsText(inspected.contents) }) : null,
      inspected.ok && inspected.contents?.missingFiles > 0 ? h("p", { class: "ps-notice ps-notice--warn", id: "ps-backup-restore-broken", text: `このファイルの中に無い写真・動画が ${inspected.contents.missingFiles}件あります（ファイルが途中で切れた・壊れた可能性があります）。ある分だけ戻せます。` }) : null,
      inspected.ok ? h("p", { class: `ps-note${tooBig ? " ps-notice ps-notice--warn" : ""}`, id: "ps-backup-restore-space", text: `必要な空き：約 ${formatSize(inspected.newBytes)}${free !== null ? `（このアプリがまだ使える量の目安：約 ${formatSize(free)}）` : "（空きの目安はこの端末では分かりません）"}${tooBig ? "。空きが足りない可能性があります。足りなくなったら途中で止まり、戻せた分は残ります。" : ""}` }) : null,
      inspected.ok && got.size < expected ? h("p", { class: "ps-notice", id: "ps-backup-restore-missing", text: `このバックアップは ${expected}個に分かれています。いま選んだのは ${got.size}個です（選んだ分だけでも戻せます。残りはあとで選べます）。` }) : null,
      inspected.errors.length > 0 ? h("ul", { class: "ps-import-failed" }, inspected.errors.map((item) => h("li", { text: `${item.name}：${item.reason}` }))) : null,
      inspected.ok && nothingNew ? h("p", { class: "ps-status is-ok", id: "ps-backup-restore-nothing", text: "このファイルの写真・動画・作品と、アルバム・ストーリー・感想などの情報は、もう全部この端末にあります（足すもの・直すものはありません）。" }) : null,
      // 【v452 backup・bstress ③】作品は全部あっても、感想・聖地の印だけ足せる
      inspected.ok && inspected.newWorks === 0 && (inspected.newLiveNotes > 0 || inspected.newSeichiRefs > 0) ? h("p", { class: "ps-note", id: "ps-backup-restore-notes-only", text: `作品は全部この端末にあります。ライブの感想 ${inspected.newLiveNotes ?? 0}件・聖地の写真の印 ${inspected.newSeichiRefs ?? 0}件を足せます。` }) : null,
      // 【v457 merge7・v455 レビュー R-5】どちらが新しいか決められない感想は、表の文を変えずに控えへ（数を分けて伝える）
      inspected.ok && inspected.heldLiveNotes > 0 ? h("p", { class: "ps-note", id: "ps-backup-restore-notes-held", text: `ライブの感想 ${inspected.heldLiveNotes}件は、どちらが新しいか決められないため、今の文のままにして、このファイルの文を感想の欄の下の控えに残します。` }) : null,
      // 【v453 backup2】情報だけの変更（作品が全部あるときは「写真・動画は増えない」ことも添える）
      inspected.ok && metaText ? h("p", { class: "ps-note", id: "ps-backup-restore-metadata", text: `${inspected.newWorks === 0 ? "写真・動画は全部この端末にあります（増えません）。" : ""}情報だけを足す・新しくするもの：${metaText}。この端末であとから直した情報は変えません。` }) : null,
      h("div", { class: "px-buttons" }, go, h("button", { type: "button", class: "ps-text-button", text: "やめる", onclick: () => restoreStatus.replaceChildren(...results) })),
    );
    const runRestore = async () => {
      go.disabled = true;
      const progress = h("p", { class: "ps-status", id: "ps-backup-restore-progress", text: "戻しています…（今の作品は消しません）" });
      summary.append(progress);
      let result;
      try {
        result = await zip.restoreZipBackups(inspected, studio, { onProgress: ({ done, total }) => (progress.textContent = `戻しています… ${done}／${total}`) });
      } catch (error) {
        result = error?.result ?? { worksAdded: 0, photosAdded: 0, videosAdded: 0, failed: [] };
        result.stopped = true;
      }
      const retry = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-backup-restore-retry", text: "もう一度戻す（まだ入っていない分だけ）", onclick: () => restoreInput.click() });
      setChildren(restoreStatus,
        ...results,
        h("p", { class: `ps-status ${result.failed.length > 0 || result.stopped ? "is-error" : "is-ok"}`, id: "ps-backup-restored", text: `戻しました：作品 ${result.worksAdded}件・写真 ${result.photosAdded}枚・動画 ${result.videosAdded}本${result.albumsAdded ? `・アルバム ${result.albumsAdded}` : ""}${result.albumsRenamed ? `・アルバムの名前を新しくした ${result.albumsRenamed}` : ""}${result.worksUpdated ? `・作品の情報を新しくした ${result.worksUpdated}件` : ""}${result.storiesAdded ? `・ストーリー ${result.storiesAdded}` : ""}${result.storiesExtended ? `・ストーリーの並びに足した ${result.storiesExtended}` : ""}${result.liveNotesAdded ? `・ライブの感想 ${result.liveNotesAdded}件` : ""}${result.seichiRefsAdded ? `・聖地の写真の印 ${result.seichiRefsAdded}件` : ""}。${result.stopped ? "端末の空きが足りないため途中で止めました（戻せた分は残っています）。" : ""}` }),
        // 【v452 backup】同じ写真・動画が前からあったときは、増やさずにまとめた（アルバム・公演などの印は今の作品に足した）
        (result.worksMerged ?? 0) > 0 || (result.videosSame ?? 0) > 0 ? h("p", { class: "ps-note", id: "ps-backup-restore-merged", text: `この端末に前からあった同じ写真・動画は増やしていません（${result.worksMerged ? `作品 ${result.worksMerged}件` : ""}${result.worksMerged && result.videosSame ? "・" : ""}${result.videosSame ? `動画 ${result.videosSame}本` : ""}）。アルバム・公演などの印は、今ある作品に足しました。` }) : null,
        result.failed.length > 0 ? h("ul", { class: "ps-import-failed", id: "ps-backup-restore-failed" }, result.failed.slice(0, 20).map((item) => h("li", { text: `${item.name}：${item.reason}` }))) : null,
        result.failed.length > 0 || result.stopped ? h("p", { class: "ps-note", text: "空きを作ってから、同じファイルをもう一度選ぶと、まだ入っていない分だけが入ります。" }) : null,
        result.failed.length > 0 || result.stopped ? retry : null,
      );
      if ((result.worksAdded ?? 0) > 0) await refreshExport();
    };
    go.addEventListener("click", runRestore);
    restoreStatus.replaceChildren(...results, summary);
  });
  const exportSection = () =>
    h(
      "section",
      { class: "ps-save-panel", id: "ps-backup-export" },
      h("p", { class: "px-title", text: "バックアップを作る（写真・動画・作品）" }),
      lastLine,
      h("p", { class: "ps-note", id: "ps-backup-summary", text: plan.works === 0 ? "まだ作品がありません。" : `中身：作品 ${plan.works}件・写真 ${plan.photos}枚（約 ${formatSize(plan.photoBytes)}）・動画 ${plan.videos}本${plan.videos > 0 ? `（約 ${formatSize(plan.videoBytes)}）` : ""}。合計 約 ${formatSize(totalBytes)}。` }),
      plan.parts.length > 1 ? h("p", { class: "ps-notice", id: "ps-backup-split-note", text: `大きいので ${plan.parts.length}個のファイルに分けます（1つ ${formatSize(zip.PART_LIMIT_BYTES)} まで。どのファイルもそれだけで戻せます）。1つずつ作って保存してください。` }) : null,
      plan.missing.length > 0 ? h("p", { class: "ps-notice ps-notice--warn", id: "ps-backup-missing", text: `写真・動画が見つからないため入らない作品：${plan.missing.slice(0, 5).join("、")}${plan.missing.length > 5 ? ` ほか${plan.missing.length - 5}件` : ""}` }) : null,
      h("p", { class: "ps-note", text: "ファイル（.zip）は、端末のファイル・クラウドに残してください。写真・動画は、ファイルの中の photos・videos からも取り出せます。このアプリはどこにも送りません。" }),
      plan.works > 0 ? partList : null,
      exportStatus,
    );
  // 【v440 uxfix R-14】戻したあと、上の「バックアップを作る」の中身（件数・ファイルの分け方）を数え直す（前は開き直すまで「まだ作品がありません。」のままだった）
  const refreshExport = async () => {
    try {
      plan = await zip.planZipBackup(studio);
    } catch {
      return;
    }
    if (!stillCurrent(token)) return;
    totalBytes = plan.parts.reduce((sum, part) => sum + part.bytes, 0);
    partList.replaceChildren(...plan.parts.map(partRow));
    content.querySelector("#ps-backup-export")?.replaceWith(exportSection());
  };
  // 【v442】ここに入るもの・入らないもの（コードで確かめた事実）と、ほかのバックアップの入口（設定の1か所）
  const scope = h(
    "div",
    { class: "ps-backup-scope", id: "ps-backup-scope" },
    h("p", { class: "ps-note" }, h("b", { text: "入るもの：" }), "思い出アルバムの写真・動画・飾った作品・アルバム（表紙も）・お気に入り・公演名・タグ・ライブの思い出の感想"),
    h("p", { class: "ps-note" }, h("b", { text: "入らないもの：" }), "聖地巡礼で撮った写真と巡礼の記録（聖地巡礼のバックアップへ）・称号やプレイ履歴（引き継ぎコードへ）・音源・歌詞・コール"),
    h("button", { type: "button", class: "ps-text-button", id: "ps-backup-other", text: "ほかのバックアップ（聖地巡礼・称号など）を見る", onclick: () => globalThis.dispatchEvent?.(new CustomEvent("equal-love-open-backup-hub")) }),
  );
  put(
    content,
    scope,
    exportSection(),
    h(
      "section",
      { class: "ps-save-panel" },
      h("p", { class: "px-title", text: "バックアップから戻す" }),
      h("p", { class: "ps-note", text: "足すだけです。今の作品は消さず、同じ写真・動画・作品は重ねて作りません（バックアップの方があとで直した題・アルバムなどの情報は、新しい方にします）。分けたファイルは、まとめて選べます。前の版の .json のバックアップも戻せます。聖地巡礼のバックアップは、聖地巡礼の「バックアップ・復元」から。" }),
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
  // 【v439 試験中】フレーム付きの動画を作る（js/photoStudioLab.js で出した端末だけ。押したときに部品を読む）
  const movieLab = isMovieLabEnabled();
  const makeMovie = movieLab ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-video-make-movie" }, lineIcon(ICONS.star), "フレーム付きの動画を作る（試験中）") : null;
  const remove = session.workId ? h("button", { type: "button", class: "ps-text-button ps-text-button--danger", id: "ps-video-delete" }, lineIcon(ICONS.trash), "この動画の作品を消す") : null;
  const actions = h(
    "div",
    { class: "ps-actions" },
    badge,
    saveButton,
    h("div", { class: "ps-actions-sub" }, grabButton, exportOriginal, makeMovie),
    movieLab ? null : h("p", { class: "ps-note", id: "ps-video-export-note", text: videoModule.VIDEO_EXPORT_NOTE }),
  );
  const { createFrameEditor } = await loadEditorModule();
  if (!stillCurrent(token)) {
    session.loaded.release();
    return;
  }
  const editor = createFrameEditor(
    { source: session.poster.source, width: session.loaded.width, height: session.loaded.height },
    { video: session.loaded.video, settings: session.work?.settings ?? null, date: session.work?.date || session.work?.takenAt?.slice(0, 10) || "", idPrefix: "ps-video-editor", actions: [actions, message, panelSlot, remove] },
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
  makeMovie?.addEventListener("click", async () => {
    const movie = await import("./photoStudioMovieExport.js");
    const settings = editor.getSettings();
    await movie.openMovieExportPanel(panelSlot, {
      kind: "video",
      title: "フレーム付きの動画を作る",
      idPrefix: "ps-video-movie",
      // 【v447 movie2】書き出しが使えない端末：上の画面で、フレーム付きのまま再生して見られる
      alternatives: [{ label: "▶ この画面で再生する", onClick: () => (panelSlot.replaceChildren(), session.loaded.video?.play?.().catch?.(() => {}), session.loaded.video?.scrollIntoView?.({ block: "nearest" })) }],
      size: movie.framedVideoSize(settings, session.loaded.width, session.loaded.height),
      hasVideo: true,
      // 作るときは、画面の動画とは別にもう一度開く（画面の再生・一時停止の状態を変えない）
      loadVideo: (blob) => videoModule.loadVideoBlob(blob),
      getSources: async () => [{ kind: "video", label: session.work?.title || "動画", settings: editor.getSettings(), blob: session.blob }],
    });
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
          { settings: editor.getSettings(), title: title.value, eventName: eventName.value, date: editor.getSettings().text.date || "", albumId: select.value, duration: session.loaded.duration },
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
    movieLab: isMovieLabEnabled(),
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
  // 【v446 photo2】公演・イベントを一覧から選ぶ・外す（ライブ履歴・セトリ・公式の予定。［ちがう］を押したあとでも）
  const liveName = (work.eventName || "").trim();
  const liveRow = h(
    "p",
    { class: "ps-work-live", id: "ps-work-live" },
    h("span", { class: "ps-work-live-name", text: liveName ? `公演：${liveName}` : "公演：まだ選んでいません" }),
    h("button", {
      type: "button",
      class: "ps-text-button",
      id: "ps-work-live-pick",
      text: liveName ? "変える・外す" : "公演を選ぶ",
      onclick: () =>
        import("./photoLivePicker.js")
          .then((module) => module.openLivePicker({ workIds: [work.workId], day, current: liveName ? { title: liveName, liveId: work.liveId || "", venue: work.placeName || "" } : null, updateWorks: (ids, fields) => studio.updateWorks(ids, fields), onDone: () => render() }))
          .catch(() => message.replaceChildren(h("p", { class: "ps-status is-error", text: "公演を選ぶ画面を開けませんでした。" }))),
    }),
  );
  put(
    content,
    stage,
    h("div", { class: "ps-work-head" }, h("p", { class: "ps-work-heading" }, h("b", { text: work.title || work.eventName || work.placeName || (plain ? "写真" : "作品") }), day ? h("small", { text: formatFrameDate(day) }) : null), fav),
    liveRow,
    h(
      "div",
      { class: "ps-actions" },
      plain
        ? h("button", { type: "button", class: "ps-button", id: "ps-work-decorate", onclick: () => push("decorate", { photoId: photo.photoId, fields: { date: work.date || work.takenAt?.slice(0, 10) || "" } }) }, lineIcon(ICONS.heart), "この写真を飾る")
        : h("button", { type: "button", class: "ps-button", id: "ps-work-edit", onclick: () => push("decorate", { workId: work.workId }) }, lineIcon(ICONS.edit), "デザインを編集し直す"),
      h(
        "div",
        { class: "ps-actions-sub" },
        h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-export", "aria-label": "スマホに保存（写真アプリ・ファイルへ）", onclick: () => openPanel("export") }, lineIcon(ICONS.download), "スマホに保存"),
        canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-work-share", onclick: () => openPanel("share") }, lineIcon(ICONS.share), "共有") : null,
      ),
    ),
    message,
    panelSlot,
    h(
      "details",
      { class: "ps-work-info", id: "ps-work-info" },
      // 【v453 backup2】日付もここで直せることが分かるように（撮影日時〈takenAt〉は変えない。並びと振り返りに使う「日付」だけ）
      h("summary", { text: "タイトル・公演・場所・日付・メモ・タグ・アルバム" }),
      h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
      h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
      h("label", { class: "pfe-field" }, h("span", { text: "場所" }), place),
      h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
      h("label", { class: "pfe-field" }, h("span", { text: "メモ" }), memo),
      h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
      h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), album),
      saveInfo,
      workTextHoldBox(work, { title, eventName, place, memo }, message),
    ),
    // 【v438】どこに保存してあるかを1行で（アプリの中のアルバム。スマホの写真アプリとは別）
    h("p", { class: "ps-note", id: "ps-work-dates", text: `保存先：思い出アルバム「${albums.find((item) => item.albumId === work.albumId)?.name ?? "その他"}」（このアプリの中・この端末だけ）・${work.takenAt ? `撮影日：${formatFrameDate(work.takenAt.slice(0, 10))}・` : "撮影日：分かりません・"}追加した日：${new Date(work.createdAt).toLocaleDateString("ja-JP")}${work.takenAt ? "" : "（上の［日付］で、並べる日を自分で決められます）"}` }),
    remove,
  );
}

// 【v455 merge4】作品の文の控え（バックアップで置き換える前の文・入れなかった別の端末の文）。あるときだけ、閉じた折りたたみで出す。
// ［この文を入れる］は入力欄に入れるだけ（保存は今までどおり［情報を保存］。押すまで何も変わらない）
export function workTextHoldBox(work, inputs, message) {
  const hold = Array.isArray(work?.textHold) ? work.textHold : [];
  if (hold.length === 0) return null;
  const reasonText = { replaced: "バックアップのあとで直した文に置き換える前の、この端末の文", other: "入れなかった別の端末（バックアップ）の文" };
  const fieldNames = { title: "タイトル", eventName: "公演・イベント", placeName: "場所", memo: "メモ" };
  return h(
    "details",
    { class: "ps-work-text-hold", id: "ps-work-text-hold" },
    h("summary", { text: `前の文・別の端末の文（${hold.length}件）` }),
    ...hold.map((item) =>
      h(
        "div",
        { class: "ps-work-text-hold-item" },
        h("small", { text: `${reasonText[item.reason] ?? "控えの文"}${item.updatedAt ? `（${new Date(item.updatedAt).toLocaleDateString("ja-JP")} に直した文）` : ""}` }),
        ...WORK_TEXT_FIELDS.filter((field) => item[field]).map((field) => h("p", { class: "ps-work-text-hold-line", text: `${fieldNames[field]}：${item[field]}` })),
        h("button", {
          type: "button",
          class: "ps-button ps-button--ghost ps-button--small",
          text: "この文を入力欄に入れる",
          onclick: () => {
            inputs.title.value = item.title ?? "";
            inputs.eventName.value = item.eventName ?? "";
            inputs.place.value = item.placeName ?? "";
            inputs.memo.value = item.memo ?? "";
            message.replaceChildren(h("p", { class: "ps-status", text: "入力欄に入れました。［情報を保存］を押すと、この文になります。" }));
          },
        }),
      ),
    ),
  );
}

// 【v437 総点検】聖地巡礼の写真から飾るときも、聖地の画面から開いたとき（CONTRACTS A）と同じく、訪問日と場所の名前を最初から入れる
// （前は日付だけで、聖地巡礼の記念の場所の欄が空だった）。名前は画面に出してよい場所の索引にあるときだけ（変えたり消したりできる）
export function seichiPhotoFields(photo) {
  const row = SEICHI_SEARCH_SPOTS.find((item) => item[0] === photo?.spotId);
  return { date: photo?.date ?? "", spotId: photo?.spotId ?? "", ...(row ? { placeName: row[1] } : {}) };
}

// ---- 聖地巡礼の写真から選ぶ（読むだけ。聖地巡礼の DB は書き換えない） ----
// 【v440 11章】場所ごとにまとめ、［この場所の写真をアルバムへ］で思い出アルバムにもそのまま入れられる（場所の名前・聖地との関連つき。
// 同じ写真は二重に入らない。聖地巡礼の写真はそのまま残る）。args.spotId：その場所の写真だけ（聖地の画面などから開いたとき）
async function renderSeichiPick(args = {}) {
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
  if (args.spotId) photos = photos.filter((photo) => photo.spotId === args.spotId);
  const groups = new Map();
  photos.forEach((photo) => {
    const key = photo.spotId || "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(photo);
  });
  const message = h("div", { class: "ps-message-slot", id: "ps-seichi-message", role: "status", "aria-live": "polite" });
  const addToAlbum = async (list, button) => {
    button.disabled = true;
    button.textContent = "アルバムに入れています…";
    try {
      const [studio, importer] = await Promise.all([store(), import("./photoStudioImport.js")]);
      const fields = seichiPhotoFields(list[0]);
      // 聖地巡礼の写真は、撮影データを消して縮めたもの（seichiPhotoImage.js）。描き直さずにそのまま使う（画質を落とさない）
      const byFile = new Map();
      const files = list.map((photo, index) => {
        const file = new File([photo.blob], `seichi-${index + 1}.jpg`, { type: photo.blob?.type || "image/jpeg" });
        byFile.set(file, photo);
        return file;
      });
      const result = await importer.importFilesToAlbum(files, studio, { albumId: "seichi", placeName: fields.placeName ?? "", seichiSpotId: fields.spotId ?? "", source: "seichi" }, {
        readDate: async (file) => (byFile.get(file)?.date ? { date: byFile.get(file).date, takenAt: byFile.get(file).date } : null),
        processPhoto: async (file) => {
          const photo = byFile.get(file);
          return { blob: photo.blob, thumb: photo.thumb ?? photo.blob, width: photo.width || 0, height: photo.height || 0, thumbWidth: photo.thumbWidth || 0, thumbHeight: photo.thumbHeight || 0 };
        },
      });
      if (!stillCurrent(token)) return;
      setChildren(message,
        h("p", { class: `ps-status ${result.failed.length > 0 || result.unavailable ? "is-error" : "is-ok"}`, id: "ps-seichi-added", text: importer.importResultText(result) }),
        result.saved.length > 0 ? h("button", { type: "button", class: "ps-text-button", id: "ps-seichi-open-album", text: "思い出アルバムで見る", onclick: () => { ui.albumJustAdded = result.saved; ui.albumFilter = "just-added"; push("album", {}); } }) : null,
      );
      button.textContent = result.saved.length + result.skipped.length >= list.length ? "アルバムに入っています ✓" : "もう一度アルバムへ";
      button.disabled = result.saved.length + result.skipped.length >= list.length;
      message.scrollIntoView?.({ block: "nearest" });
    } catch (error) {
      button.disabled = false;
      button.textContent = "もう一度アルバムへ";
      message.replaceChildren(h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    }
  };
  put(
    content,
    h("p", { class: "ps-note", text: "聖地巡礼で保存した写真です。押すと飾れます。思い出アルバムの「聖地巡礼」にも、そのまま並んでいます（見るだけ）。［この場所の写真をアルバムへ］で写すと、お気に入りやほかのアルバムにも入れて整理できます（聖地巡礼の写真はそのまま残ります。同じ写真は二重に並びません）。" }),
    message,
    photos.length === 0
      ? h("p", { class: "ps-empty", text: "聖地巡礼で保存した写真はまだありません。" })
      : [...groups.entries()].map(([spotId, list]) => {
          const name = seichiPhotoFields(list[0]).placeName || "場所の名前なし";
          return h(
            "section",
            { class: "ps-seichi-group", dataset: { spotId } },
            h(
              "div",
              { class: "ps-seichi-group-head" },
              h("h3", { class: "ps-album-section-title" }, h("span", { text: name }), h("small", { text: `${list.length}枚` })),
              h("button", { type: "button", class: "pfe-chip ps-seichi-to-album", dataset: { spotId }, text: "この場所の写真をアルバムへ", onclick: (event) => addToAlbum(list, event.currentTarget) }),
            ),
            h(
              "div",
              { class: "ps-grid", id: spotId === (photos[0]?.spotId || "") ? "ps-seichi-grid" : null },
              list.map((photo) =>
                h(
                  "button",
                  { type: "button", class: "ps-work-tile", dataset: { photoId: photo.photoId }, onclick: () => push("decorate", { file: { seichiRecord: photo }, source: "seichi", fields: seichiPhotoFields(photo) }) },
                  h("img", { src: objectUrl(photo.thumb ?? photo.blob), alt: `${formatFrameDate(photo.date)}の写真`, loading: "lazy", decoding: "async" }),
                  h("span", { class: "ps-work-caption" }, h("small", { text: formatFrameDate(photo.date) })),
                ),
              ),
            ),
          );
        }),
  );
}

// テスト用：今の状態
export function getPhotoStudioUiStateForTest() {
  return { stack: ui.stack.map((item) => item.mode), hasSession: Boolean(ui.session), workId: ui.session?.workId ?? null, editor: ui.session?.editor ?? null, from: ui.from, args: ui.stack.at(-1)?.args ?? null };
}
export { SNS_RULE_NOTE };
