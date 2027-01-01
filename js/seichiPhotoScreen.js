// 聖地巡礼モードの「写真再現・巡礼アルバム・写真の共有・バックアップと復元」の画面（2026-12-03新設・第2段階）。
// 本人が開いたときに初めて読み込む（js/seichiPhotoEntry.js の import()）。画面は1つ（#seichi-photo-screen）で、中身を切り替える：
//   compare … 写真再現：自分の写真と「比べる写真」を、左右・スライダー・重ねる（透明度）で比べる。拡大・移動・回転・グリッド線
//   album   … 巡礼アルバム：自分の写真を聖地ごとに（サムネイル）。spotId があればその場所だけ
//   viewer  … 写真1枚：大きく見る・共有・比べる・日付とメモを直す・入れ替える・削除（確かめてから）
//   backup  … バックアップ（ファイルに書き出す）・復元（足すだけ。上書きしない）
//   save    … 【2026-12-03 UX v2】写真を撮る・保存する（比べずに、そのままアルバムへ。①写真を選ぶ → ②アルバムに保存 → ③保存しました）
//   memory-… … 【2026-12-05 v438】自分だけの記録（写真だけ残す・自分だけの聖地・1件の詳細・関連付け・地図で位置）。中身は js/seichiMemoryScreen.js
//   compare に free: true … 【v438】登録済みの聖地を選ばずに比べる（同じ比べる画面。保存すると「写真だけの記録」になる）
//
// 【守ること（本人の依頼 13〜15・18・19・21・26）】
// ・公式の写真・MV の画面は、アプリに入っていない・ダウンロードしない・出さない。場面は公式の動画へのリンク（再生位置は確かめたときだけ）で見る
// ・「比べる写真」は、前に撮った自分の写真（アルバム）か、本人が端末から選んだ写真。端末から選んだものは、この画面の中だけで使い、
//   保存しない・共有しない・アルバムに自動で入れない（画面を出たら忘れる）
// ・保存・共有するのは「自分の写真」だけ。2枚を重ねた画像は作らない（保存・共有しない）
// ・写真は、この端末の中（IndexedDB）だけ。位置情報は保存しない（描き直して撮影データ〈EXIF〉を消してから保存する）
// ・共有は、先に内容（画像・文・入るもの・入らないもの）を見せ、本人が押したときだけ。文に場所・メモを入れるのは選んだときだけ
// ・データの文字は textContent で入れる（innerHTML にデータを入れない）
import { getSharedSeichiStore, todayInJapan } from "./seichiStore.js";
import { getSharedSeichiPhotoStore, estimateStorage, photoStoreErrorText, PHOTO_MEMO_MAX_LENGTH } from "./seichiPhotoStore.js";
import { processPhotoFile, reencodeForShare, photoErrorText, formatBytes, COMPARE_MAX_EDGE, decodeImage } from "./seichiPhotoImage.js";
import { buildBackupBlob, backupFileName, previewBackupFile, restoreBackupFile, backupErrorText } from "./seichiPhotoBackup.js";
import { loadCandidates, saveCandidates } from "./seichiCandidate.js"; // 【v452 backup】新しい聖地の候補もバックアップへ
import { loadPlannerRun } from "./seichiPlannerRun.js"; // 【v471 resume】巡礼中の進み具合もバックアップへ（場所の id と時刻だけ）
import { buildPhotoShareText, preparePhotoShareFile, sharePhotoFile, canShareFile, downloadBlob, SHARE_PHOTO_FILE_NAME } from "./seichiPhotoShare.js";
import { buildSeichiShareUrl } from "./seichiShare.js";
import { iconSvg } from "./seichiArt.js";
import { canUseOverlayCamera, openOverlayCamera, closeOverlayCamera } from "./seichiOverlayCamera.js";
import { recreateGuideBox, recreateTipsBox, recreateHowtoFigure } from "./seichiRecreateHelp.js";
// 【v438】自分だけの記録（写真だけの記録・自分だけの聖地）
import { getSharedPersonalStore, memoryDisplayName } from "./seichiPersonalStore.js";
import { renderMemoryMode, MEMORY_MODE_TITLES, MEMORY_MODES, clearMemoryDraft, studioFieldsOf, KIND_LABELS } from "./seichiMemoryScreen.js";
import { readPhotoTakenDate } from "./photoExif.js";
import { spotPhotoOf, spotPhotoCreditElement, spotPhotoSceneBadge } from "./seichiPlacePhoto.js";

// 【2026-12-03 UX v2】「比べる」と「保存する」を名前で分ける（前の「写真再現」は「参考写真と比べる」）
// 【2026-12-03 フォトスタジオ】frame：自分の写真をフレームで飾る（共通の部品 js/photoFrameEditor.js。開いたときだけ読み込む）
const MODE_TITLES = { compare: "参考写真と比べる", album: "巡礼アルバム", viewer: "写真", backup: "バックアップ・復元", save: "写真を撮る・保存する", frame: "フレームで飾る", ...MEMORY_MODE_TITLES };
const LAYOUTS = [
  { id: "side", label: "左右" },
  { id: "slider", label: "スライダー" },
  { id: "overlay", label: "重ねる" },
];
const SCALE_MIN = 0.2;
const SCALE_MAX = 8;

// ---- 小さな DOM の部品（js/seichiScreen.js と同じ書き方。文字はいつも textContent） ----
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === false) return;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else if (key === "hidden") element.hidden = true;
    else if (value === true) element.setAttribute(key, "");
    else element.setAttribute(key, String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return element;
}

function put(parent, ...children) {
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child);
  });
}

function formatDate(date) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

// 短い日付（12月4日）。保存しました の1行を折らないため
function shortDate(date) {
  if (!date) return "";
  const [, m, d] = date.split("-").map(Number);
  return `${m}月${d}日`;
}

function externalLink(url, text) {
  return h("a", { class: "seichi-ext-link", href: url, target: "_blank", rel: "noopener noreferrer" }, text, h("span", { class: "seichi-ext-mark", "aria-hidden": "true", text: "↗" }));
}

// 写真を選ぶボタン（<label> の中に <input type="file">。iPhone で確実にファイル選択・カメラが開くように、label を押す形にする）
// 【v440 uxfix R-02】onFiles を渡すと複数を選べる（この場所のアルバムの［写真を追加］）
function fileButton(text, { capture = false, accept = "image/*", className = "seichi-button seichi-button--ghost seichi-button--small", onFile, onFiles = null, id = null, icon = null }) {
  const input = h("input", { type: "file", accept, class: "seichi-file-input", capture: capture ? "environment" : null, multiple: Boolean(onFiles), id, "aria-label": text });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = ""; // 同じファイルをもう一度選んでも change が来るように
    if (onFiles && files.length > 0) onFiles(files);
    else if (files[0]) onFile(files[0]);
  });
  return h("label", { class: `${className} seichi-file-button` }, icon ? iconSvg(icon, "seichi-button-icon") : null, text, input);
}

// 【v440 uxfix R-02】この場所のアルバムの［写真を追加］で一度に選べる枚数（1枚ずつ読み込むが、確認の絵を出すので多すぎないように）
const SPOT_ALBUM_ADD_MAX = 20;

// ---- 状態（この画面の中だけ） ----
const ui = {
  ctx: null,
  seichiStore: null,
  personalStore: null, // 【v438】自分だけの記録（js/seichiPersonalStore.js）
  photoStorePromise: null,
  from: "seichi",
  stack: [], // [{ mode, args }]
  urls: new Set(), // 作った object URL（画面を描き直す・出るときに手放す）
  renderToken: 0,
  away: false,
  opening: false,
  compare: null,
  save: null, // 写真を撮る・保存するの途中の状態（{ spotId, images, saved, message, loading }）
  refreshBackupSummary: null, // バックアップの画面の「入るもの」を数え直す（復元のあと）
  frame: null, // 【フォトスタジオ】フレームで飾っている途中（{ editor, decoded, refDecoded }）
  keepCompareForStudio: false, // 【v437 仕上げ】［フォトスタジオで飾る］で出ている間、比べている2枚をメモリーに残す
};

function emptyCompare(spotId, { free = false, memoryId = null } = {}) {
  return {
    spotId,
    // 【v438】登録済みの聖地を選ばずに比べる（spotId は null）。保存すると自分だけの記録（memoryId）に入る
    free,
    memoryId,
    mine: null, // { blob, url, width, height, thumb?, thumbWidth?, thumbHeight?, source: "file"|"album", photoId?, date? }
    ref: null, // { blob, url, width, height, source: "album"|"device", photoId?, date? }
    // 【v437】［詳しく比べる］の中の比べ方。左右は上の大きな枠で見られるので、最初はスライダー
    layout: "slider",
    board: null, // 上の大きな枠の並べ方（side ／ stack。null は写真の向きで自動）
    moreOpen: false, // ［詳しく比べる］を開いているか
    saveDetailOpen: false, // ［日付・メモを書いて保存］を開いているか
    saving: false,
    saveError: "",
    slider: 50,
    opacity: 50,
    grid: false,
    active: "ref",
    transforms: { mine: identity(), ref: identity() },
    picker: null, // "mine" ／ "ref"（アルバムから選ぶ一覧を出している所）
    message: "",
    recreate: null, // 【第3段階】この場面を再現する：{ appearanceId, work }
    cameraMessage: "", // 重ねて撮るカメラが使えなかったときの案内
  };
}

function identity() {
  return { x: 0, y: 0, scale: 1, rotate: 0 };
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

// 写真再現で選んだ画像を手放す（比べる写真は、画面を出たら忘れる）。重ねて撮るカメラも止める
function clearCompareMemory() {
  closeOverlayCamera("leave");
  closeCompareZoom();
  if (ui.compare) {
    [ui.compare.mine?.url, ui.compare.ref?.url].filter(Boolean).forEach((url) => URL.revokeObjectURL(url));
  }
  ui.compare = null;
}

function photoStore() {
  return ui.photoStorePromise;
}

// ---- 初期化・開く・戻る ----

export function initSeichiPhotoScreen(ctx) {
  ui.ctx = ctx;
  ui.seichiStore = ctx.seichiStore ?? getSharedSeichiStore();
  ui.personalStore = ctx.personalStore ?? getSharedPersonalStore();
  ui.photoStorePromise = ctx.photoStore ? Promise.resolve(ctx.photoStore) : getSharedSeichiPhotoStore();
  ui.stack = [];
  ui.compare = null;
  ctx.onScreenChange?.((screenName) => {
    if (screenName === "seichiPhoto") {
      // ほかの画面（スポットの詳細など）から［戻る］で戻ってきたとき：描き直す（画像の URL は出たときに手放している）
      if (ui.away && !ui.opening && ui.stack.length > 0) {
        ui.away = false;
        renderTop();
      }
      ui.keepCompareForStudio = false;
      return;
    }
    ui.away = true;
    // 【v437 仕上げ】［フォトスタジオで飾る］でフォトスタジオへ行っている間だけ、比べている2枚をメモリーの中に残す
    // （端末には保存しない。参考写真は今までどおり保存も送信もしない）。［戻る］で帰ると同じ2枚のまま。
    // フォトスタジオからほかの画面へ移ったら、今までどおり忘れる
    if (screenName === "photoStudio" && ui.keepCompareForStudio && ui.compare) {
      closeOverlayCamera("leave");
      closeCompareZoom();
    } else {
      ui.keepCompareForStudio = false;
      clearCompareMemory();
    }
    clearFrameSession();
    ui.save = null; // 保存の途中の写真も手放す（メモリーを早めに空ける）
    // 【v438】自分だけの聖地の登録の途中の写真も手放す（地図で位置を決める画面はこの画面の中なので、出たときだけ）
    clearMemoryDraft();
    releaseUrls();
  });
}

// mode：compare ／ album ／ viewer ／ backup。from：開いた画面（［戻る］の行き先）
export function openSeichiPhoto(mode, args = {}, { from = "seichi" } = {}) {
  ui.opening = true;
  try {
    if (from === "seichiPhoto" && ui.stack.length > 0) ui.stack.push({ mode, args });
    else {
      ui.from = from === "seichiPhoto" ? "seichi" : from;
      ui.stack = [{ mode, args }];
      clearCompareMemory();
      ui.save = null;
    }
    ui.away = false;
    ui.ctx.navigate("seichiPhoto");
    window.scrollTo?.(0, 0);
    renderTop();
  } finally {
    ui.opening = false;
  }
}

// この画面の中で次へ進む（アルバム → 写真1枚 など）
function pushMode(mode, args = {}) {
  ui.ctx.playClickSound?.();
  // 【v473 back 本人の依頼 §8】進む前の段の位置を控える（［戻る］でこの段へ帰ったら同じ所へ。captureReturnScroll の説明）
  const current = ui.stack.at(-1);
  if (current) current.returnScroll = captureReturnScroll();
  ui.stack.push({ mode, args });
  // 【v437】比べる画面から写真1枚・アルバム・フレームへ進んでも、戻ったら同じ2枚のまま（選び直さなくてよい）。
  // カメラと拡大表示だけ閉じる。比べている写真は、比べる画面の段を［戻る］で出るとき（goBackInSeichiPhoto）・この画面を出るときに忘れる
  if (mode !== "compare") {
    closeOverlayCamera("leave");
    closeCompareZoom();
  }
  window.scrollTo?.(0, 0);
  renderTop();
}

// ［戻る］：この画面の中で1つ前へ。最初の画面なら、開いた画面へ
export function goBackInSeichiPhoto({ force = false } = {}) {
  if (!force && ui.stack.at(-1)?.mode === "frame" && ui.frame?.editor?.isDirty()) {
    showFrameLeaveConfirm();
    return;
  }
  ui.ctx.playBackSound?.();
  const leaving = ui.stack.pop();
  if (leaving?.mode === "frame") clearFrameSession();
  if (leaving?.mode === "compare") clearCompareMemory();
  if (leaving?.mode === "memory-new") clearMemoryDraft();
  if (ui.stack.length === 0) {
    clearCompareMemory();
    releaseUrls();
    ui.ctx.navigate(ui.from || "seichi");
    return;
  }
  // 【v473 back】帰った段の、進む前の位置へ戻す（アルバムは写真を読み終えてから。restoreReturnScroll の説明）
  const back = ui.stack.at(-1);
  const saved = back.returnScroll ?? null;
  back.returnScroll = null;
  renderTop();
  if (saved) restoreReturnScroll(saved, ui.renderToken);
}

// ---- 【v473 back 本人の依頼 §8】写真の段から［戻る］で帰ったときの位置 ----
// 前（v472 まで）は、巡礼アルバム → 写真1枚 → ［戻る］で、アルバムがいちばん上から出た（描き直すだけで、位置を控えていなかった）。
// アルバムは写真を IndexedDB から読み終えてから並ぶ（非同期。iPhone の WebKit ではとくに遅い）ので、数値の位置だけをすぐ戻すと、
// まだ高さの無い画面に対して戻すことになり、いちばん上のままになる。そこで、
//   ・進む前に、画面の上に見えていた写真（data-photo-id）と、その画面の上からの位置・ページの位置を控える
//   ・戻ったら、その写真が並ぶまで待ち（最大 3 秒。描き直しや画面の移動があればやめる）、同じ写真を同じ高さに置く。写真が無ければページの位置へ
// 写真の原本・記録には触らない（位置を読むだけ）。控えはメモリーの中だけ（保存しない）
const RETURN_HEADER_PX = 72; // 上に浮かぶ［戻る］の帯の高さの目安（その下に見えている最初の写真を目印にする）
const RETURN_WAIT_MS = 3000;

function captureReturnScroll() {
  const body = globalThis.document?.body;
  if (!body) return null;
  // 写真を大きく見る重ね表示などで後ろの画面を止めているとき（body の position: fixed。js/scrollLock.js）は、止めた位置を読む
  const fixed = body.style.position === "fixed";
  const y = fixed ? Math.max(0, -parseFloat(body.style.top || "0") || 0) : globalThis.scrollY || 0;
  const items = ui.ctx?.elements?.content?.querySelectorAll?.("[data-photo-id]") ?? [];
  const anchor = [...items].find((node) => node.getBoundingClientRect().bottom > RETURN_HEADER_PX);
  return { y: Math.round(y), anchorId: anchor?.dataset.photoId ?? null, anchorTop: anchor ? Math.round(anchor.getBoundingClientRect().top) : null };
}

function restoreReturnScroll(saved, token, { now = () => Date.now(), frame = (fn) => (globalThis.requestAnimationFrame ?? ((f) => setTimeout(f, 16)))(fn) } = {}) {
  const started = now();
  const content = ui.ctx?.elements?.content;
  const onScreen = () => document.body.dataset.screen === "seichiPhoto";
  const findAnchor = () => (saved.anchorId ? [...(content?.querySelectorAll?.("[data-photo-id]") ?? [])].find((node) => node.dataset.photoId === saved.anchorId) ?? null : null);
  const place = (anchor) => {
    if (anchor && Number.isFinite(saved.anchorTop)) window.scrollTo?.(0, Math.max(0, (globalThis.scrollY || 0) + anchor.getBoundingClientRect().top - saved.anchorTop));
    else window.scrollTo?.(0, saved.y);
  };
  const step = () => {
    if (!stillCurrent(token) || !onScreen()) return;
    const anchor = findAnchor();
    const tall = (document.documentElement?.scrollHeight ?? 0) >= saved.y + (globalThis.innerHeight || 0) * 0.5;
    const timedOut = now() - started >= RETURN_WAIT_MS;
    if (anchor || (!saved.anchorId && tall) || timedOut) {
      place(anchor);
      // 画像の後読みで高さが少し変わっても合うように、次の描画のあとにもう一度
      frame(() => {
        if (stillCurrent(token) && onScreen()) place(findAnchor());
      });
      ui.returnScrollRestores = (ui.returnScrollRestores ?? 0) + 1;
      return;
    }
    frame(step);
  };
  step();
}

function renderTop() {
  const top = ui.stack.at(-1);
  if (!top) return;
  releaseUrls();
  ui.renderToken += 1;
  const { title, content } = ui.ctx.elements;
  if (title) title.textContent = top.mode === "album" && top.args?.spotId ? "この場所のアルバム" : top.mode === "album" && top.args?.date ? `${shortDate(top.args.date)}の写真` : MODE_TITLES[top.mode] ?? "写真";
  content.replaceChildren();
  content.dataset.photoMode = top.mode;
  if (top.mode !== "frame") clearFrameSession();
  if (top.mode === "frame") renderFrameMode(top.args);
  else if (top.mode === "compare") renderCompare(top.args);
  else if (top.mode === "album") renderAlbum(top.args);
  else if (top.mode === "viewer") renderViewer(top.args);
  else if (top.mode === "save") renderSave(top.args);
  else if (MEMORY_MODES.has(top.mode)) renderMemoryMode(top.mode, top.args ?? {}, memoryApi());
  else renderBackup();
}

// ---- 【v438】自分だけの記録の画面（js/seichiMemoryScreen.js）に渡すもの ----
// 今の段を別の段に置き換える（［戻る］で、置き換える前の段には戻らない。例：写真を選んだら「写真だけ残す」の結果へ）
function replaceTop(mode, args = {}) {
  ui.ctx.playClickSound?.();
  if (ui.stack.length > 0 && ui.stack.at(-1).mode === "memory-new" && mode !== "memory-new") clearMemoryDraft();
  ui.stack[Math.max(0, ui.stack.length - 1)] = { mode, args };
  window.scrollTo?.(0, 0);
  renderTop();
}

// 1つ戻って、戻った先に一言（「保存しました」など）を出す。いちばん上なら開いた画面へ
function popWithFlash(flash) {
  const leaving = ui.stack.pop();
  if (leaving?.mode === "memory-new") clearMemoryDraft();
  if (ui.stack.length === 0) {
    releaseUrls();
    ui.ctx.navigate(ui.from || "seichi");
    return;
  }
  const top = ui.stack.at(-1);
  if (flash && top.args) top.args.flash = flash;
  window.scrollTo?.(0, 0);
  renderTop();
}

function memoryApi() {
  return {
    ctx: ui.ctx,
    content: ui.ctx.elements.content,
    personalStore: ui.personalStore,
    seichiStore: ui.seichiStore,
    photoStore,
    pushMode,
    replaceTop,
    popWithFlash,
    rerender: () => renderTop(),
    rerenderWithFlash: (flash) => {
      const top = ui.stack.at(-1);
      if (top?.args) top.args.flash = flash;
      renderTop();
    },
    objectUrl,
    token: () => ui.renderToken,
    stillCurrent,
    isTop: (args) => ui.stack.at(-1)?.args === args,
    spotOf,
    showPhotoShareConfirm,
    openStudioForPhoto,
  };
}

// 【v438】保存してある写真（聖地巡礼の写真の id）を、フォトスタジオで「入力済み」で開く（CONTRACTS A）。
// フォトスタジオが "create" に対応していない・開けないときは、この画面のフレームで飾る（今までの動き。保存はフォトスタジオのアルバムへ）
async function openStudioForPhoto(photoId, fields = {}) {
  if (!photoId) return;
  ui.ctx.playClickSound?.();
  const entry = await loadPhotoStudioEntry();
  if (entry && typeof entry.openPhotoStudio === "function" && entry.PHOTO_STUDIO_CREATE_READY === true) {
    try {
      const opened = await entry.openPhotoStudio("create", { source: "seichi", template: "seichi-card", photo: { kind: "seichi-photo", id: photoId }, fields });
      if (opened !== false) return;
    } catch {
      // 開けなかったときは、下のフレームへ
    }
  }
  try {
    const photo = await (await photoStore()).get(photoId);
    if (photo) pushMode("frame", { blob: photo.blob, thumb: photo.thumb, width: photo.width, height: photo.height, spotId: photo.spotId ?? null });
  } catch {
    // 写真が読めない：何もしない
  }
}

// 【v438 UX 直し I-09】公開の聖地の写真をフォトスタジオで飾るときの入力済みの欄（比べる画面の studioFieldsFor と同じ形）
function spotStudioFields(spotId, date) {
  const spot = spotOf(spotId);
  return { title: spot?.name ?? "", placeName: spot?.name ?? "", spotId: spotId ?? "", workTitle: spot?.works?.[0]?.title ?? "", date: date ?? todayInJapan() };
}

// 【v438 UX 直し I-12】保存のあと：行った記録につながっていなければ［✓ 行ったにも記録する（日付）］を1つ
function renderSaveVisitOffer(box, state) {
  box.replaceChildren();
  const saved = state.saved;
  if (!saved || !state.spotId || !spotOf(state.spotId)) return;
  if (saved.visitId) {
    put(box, h("p", { class: "seichi-note", id: "seichi-save-visit-linked", text: `✓ ${formatDate(saved.date)}の［行った］の記録にもつないでいます。` }));
    return;
  }
  put(
    box,
    h(
      "button",
      {
        class: "seichi-button seichi-button--small seichi-button--ghost",
        type: "button",
        id: "seichi-save-visit-add",
        onclick: async () => {
          ui.ctx.playClickSound?.();
          const visitId = sameDayVisitId(state.spotId, saved.date) ?? ui.seichiStore.addVisit(state.spotId, { date: saved.date, method: "manual" })?.visitId ?? null;
          if (!visitId) return;
          try {
            await (await photoStore()).update(saved.photoId, { visitId });
          } catch {
            // 写真と記録のつながりを書けなくても、行った記録は残っている（写真は消えない）
          }
          if (ui.save !== state) return;
          saved.visitId = visitId;
          renderSaveVisitOffer(box, state);
        },
      },
      iconSvg("check", "seichi-button-icon"),
      `［行った］にも記録する（${formatDate(saved.date)}）`,
    ),
  );
}

// 自分だけの記録の見出し（写真1枚・比べる画面で、どの記録の写真かを出す）
function memoryHeader(memoryId, { lead = null } = {}) {
  const memory = memoryId ? ui.personalStore.get(memoryId) : null;
  return h(
    "div",
    { class: "seichi-photo-spot seichi-photo-memory", id: "seichi-photo-memory-head" },
    h("span", { class: `seichi-badge seichi-memory-kind seichi-memory-kind--${memory?.kind ?? "photo"}`, text: KIND_LABELS[memory?.kind ?? "photo"] }),
    h("p", { class: "seichi-photo-spot-name", text: memory ? memoryDisplayName(memory) : lead ?? "自由に比べる" }),
    memory ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-photo-open-memory", text: "この思い出を見る", onclick: () => pushMode("memory", { memoryId }) }) : null,
  );
}

// 描いている途中で別の画面に変わっていないか
function stillCurrent(token) {
  return token === ui.renderToken;
}

function spotOf(spotId) {
  return spotId ? ui.ctx.getSpot?.(spotId) ?? null : null;
}

function spotHeader(spot, spotId) {
  return h(
    "div",
    { class: "seichi-photo-spot" },
    h("p", { class: "seichi-photo-spot-name", text: spot?.name ?? "このアプリの版に無い場所" }),
    spot?.place ? h("p", { class: "seichi-note", text: spot.place }) : null,
    spot && ui.ctx.openSpot ? h("button", { class: "seichi-text-button", type: "button", text: "この場所の詳細を見る", onclick: () => ui.ctx.openSpot(spotId) }) : null,
  );
}

// ======================================================================
// 写真を撮る・保存する（2026-12-03 UX v2）
// ======================================================================
// 本人の感想：「自分の写真とかもどうやって保存するのか、自分で探さないといけない」。
// そこで、比べる（写真再現）とは別に、保存だけの短い流れを作る：
//   ① 写真を選ぶ（カメラで撮る／写真を選ぶ） → ② アルバムに保存（訪問日・メモ） → ③ 保存しました（アルバムを見る・比べる・端末の写真にも保存・もう1枚）
// 保存に失敗したら成功に見せない（理由と、もう一度の操作を出す。buildSaveForm）。
// 保存先：この端末のアプリの中（IndexedDB）だけ。撮影データ（位置情報など）は描き直して消してから保存する（js/seichiPhotoImage.js）。
// ［カメラで撮る］は <input type="file" capture>：iPhone では、撮った写真は「写真」アプリには入らない（アプリに渡されるだけ）。

function renderSave(args) {
  const spotId = args?.spotId ?? null;
  const content = ui.ctx.elements.content;
  const spot = spotOf(spotId);
  if (isNoVisitPlace(spot)) {
    renderNoVisitNotice(content, spot, spotId);
    return;
  }
  // アルバム・比べるから［戻る］で戻ったときは、保存できた状態のまま（同じ場所なら）
  if (!(ui.save && ui.save.spotId === spotId)) ui.save = { spotId, images: null, saved: null, message: "", loading: false };
  // 【v438 UX 直し I-10】前は3行の説明の枠が小さい画面（iPhone SE）の上半分を占め、［カメラで撮る］［写真を選ぶ］が画面の下の端だった。
  //   主な操作（撮る・選ぶ）を先に、説明は1行＋［くわしく］（閉じた状態。中身は前と同じ）にして後ろへ
  put(
    content,
    spotHeader(spot, spotId),
    h("div", { class: "seichi-save-steps", id: "seichi-save-steps" }),
    h(
      "details",
      { class: "seichi-save-where", id: "seichi-save-where" },
      h("summary", { class: "seichi-save-where-title", text: "保存先：この端末のアプリの中だけ（くわしく）" }),
      h("ul", { class: "seichi-save-where-list" },
        h("li", { text: "写真はこの端末のアプリの中だけに保存します。サーバーには送りません。位置情報などの撮影データは消してから保存します。" }),
        h("li", { text: "［カメラで撮る］で撮った写真は、スマホの「写真」アプリには自動では入りません。スマホにも残したいときは、保存のあとの［スマホの写真にも保存］で。" }),
        h("li", { text: "保存した写真は「マイ巡礼」の巡礼アルバムで、いつでも見返せます。" }),
      ),
    ),
  );
  renderSaveStep();
}

function saveStepHead(number, text, state) {
  return h("p", { class: `seichi-save-step-head is-${state}` }, h("span", { class: "seichi-save-step-number", text: number }), text);
}

function renderSaveStep() {
  const box = document.getElementById("seichi-save-steps");
  const state = ui.save;
  if (!box || !state) return;
  box.replaceChildren();
  const pick = async (file) => {
    state.loading = true;
    state.message = "";
    renderSaveStep();
    try {
      const images = await processPhotoFile(file);
      if (ui.save !== state) return;
      state.images = images;
    } catch (error) {
      if (ui.save !== state) return;
      state.message = `${photoErrorText(error)}（ほかの写真を選ぶか、もう一度撮ってください）`;
    } finally {
      state.loading = false;
      renderSaveStep();
    }
    // 【v438 UX 直し I-10】選んだら、保存のボタンまで自動で見せる（前は小さい画面で下へ払う必要があった）
    //   選んだ写真を描き終えてから動かす（先に動かすと、写真が出た分だけボタンが下へずれる）
    if (ui.save === state && state.images) {
      await document.getElementById("seichi-save-preview")?.decode?.().catch(() => {});
      if (ui.save === state) document.getElementById("seichi-photo-save-button")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  };

  // ③ 保存できた
  if (state.saved) {
    const shareSlot = h("div", { class: "seichi-share-slot", id: "seichi-save-share-slot" });
    put(
      box,
      h(
        "div",
        { class: "seichi-save-done", role: "status", id: "seichi-save-done" },
        h("img", { class: "seichi-save-done-image", src: objectUrl(state.images.thumb ?? state.images.blob), alt: "保存した写真" }),
        h("div", {}, h("p", { class: "seichi-save-done-title", text: "✓ アルバムに保存しました" }), h("p", { class: "seichi-note", text: `${formatDate(state.saved.date)}・この端末のアプリの中に保存しました。` })),
      ),
      h(
        "div",
        { class: "seichi-save-next" },
        h("button", { class: "seichi-button", type: "button", id: "seichi-save-open-album", text: "アルバムを見る", onclick: () => pushMode("album", { spotId: state.spotId }) }),
        h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "seichi-save-compare", text: "参考写真と比べる", onclick: () => pushMode("compare", { spotId: state.spotId, minePhotoId: state.saved.photoId }) }),
        // 【v438 UX 直し I-09】保存した写真を、比べる画面と同じくフォトスタジオで「入力済み」で開く（聖地巡礼の記念のデザイン・場所の名前・日付。
        //   保存の完了・スマホへの書き出しはフォトスタジオの保存後の画面）。前はこの画面の中の別の「フレームで飾る」で、完了の表示が画面の外だった。
        //   フォトスタジオが開けないときだけ、今までのフレーム（openStudioForPhoto の中）
        h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "seichi-save-frame", text: "フォトスタジオで飾る", onclick: () => openStudioForPhoto(state.saved.photoId, spotStudioFields(state.spotId, state.saved.date)) }),
        h("button", {
          class: "seichi-button seichi-button--ghost",
          type: "button",
          id: "seichi-save-to-device",
          text: "スマホの写真にも保存",
          onclick: () => showPhotoShareConfirm(shareSlot, { blob: state.images.blob, spotId: state.spotId, memo: state.saved.memo ?? "" }),
        }),
        h("button", {
          class: "seichi-text-button",
          type: "button",
          id: "seichi-save-another",
          text: "もう1枚保存する",
          onclick: () => {
            ui.ctx.playClickSound?.();
            ui.save = { spotId: state.spotId, images: null, saved: null, message: "", loading: false };
            renderSaveStep();
          },
        }),
      ),
      h("p", { class: "seichi-note", text: "［スマホの写真にも保存］：共有の画面で「画像を保存」を選ぶと、スマホの写真アプリにも入ります（撮影データは消した画像です）。アプリの中のアルバムに保存しただけでは、写真アプリには入りません。" }),
      shareSlot,
    );
    // 【v438 UX 直し I-12】保存のとき行った記録につながなかったら、1回で［✓ 行った］にも記録できる（自動では付けない：あとで家で保存する人もいるため）
    const visitBox = h("div", { class: "seichi-save-visit", id: "seichi-save-visit" });
    box.querySelector("#seichi-save-done")?.after(visitBox);
    renderSaveVisitOffer(visitBox, state);
    return;
  }

  // ① 写真を選ぶ
  put(box, saveStepHead("1", "写真を選ぶ", state.images ? "done" : "current"));
  if (!state.images) {
    put(
      box,
      h(
        "div",
        { class: "seichi-save-pick" },
        fileButton("カメラで撮る", { capture: true, id: "seichi-save-camera", className: "seichi-button seichi-save-pick-button", onFile: pick, icon: "camera" }),
        fileButton("写真を選ぶ", { id: "seichi-save-file", className: "seichi-button seichi-button--ghost seichi-save-pick-button", onFile: pick, icon: "photo" }),
      ),
      state.loading ? h("p", { class: "seichi-inline-message", role: "status", text: "写真を読み込んでいます…" }) : null,
      state.message ? h("p", { class: "seichi-inline-message is-warn", role: "alert", id: "seichi-save-pick-error", text: state.message }) : null,
    );
    put(box, saveStepHead("2", "アルバムに保存する", "todo"));
    return;
  }
  put(
    box,
    h(
      "div",
      { class: "seichi-save-preview" },
      h("img", { class: "seichi-save-preview-image", src: objectUrl(state.images.blob), alt: "保存する写真", id: "seichi-save-preview" }),
      h("button", { class: "seichi-text-button", type: "button", id: "seichi-save-repick", text: "写真を選び直す", onclick: () => { state.images = null; renderSaveStep(); } }),
    ),
  );

  // ② アルバムに保存（訪問日・行った記録・メモ）
  put(box, saveStepHead("2", "アルバムに保存する", "current"));
  put(
    box,
    buildSaveForm({
      spotId: state.spotId,
      images: state.images,
      title: "この写真をアルバムに保存",
      onSaved: (record) => {
        if (ui.save !== state) return;
        state.saved = record;
        renderSaveStep();
        document.getElementById("seichi-save-done")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      },
    }),
  );
}

// ======================================================================
// 写真再現
// ======================================================================

// 【v437 仕上げ】訪問をおすすめしない場所（学校など。詳細の注意は「訪問・撮影はしないでください」）では、
// 比べる・場面の再現・撮る の案内を出さない（ほかの画面・古いリンクから来ても）。場所の詳細とアルバムへは行ける
function isNoVisitPlace(spot) {
  return spot?.visit === "no-visit";
}

function renderNoVisitNotice(content, spot, spotId) {
  put(
    content,
    spotHeader(spot, spotId),
    h(
      "div",
      { class: "seichi-banner seichi-banner--warn", role: "note", id: "seichi-photo-no-visit" },
      h("b", { text: "訪問はおすすめしません" }),
      h("p", { text: "一般の人が自由に入れるとは限らない場所のため、この場所での撮影・場面の再現の案内は出していません。作品の情報と公式の動画は、場所の詳細で見られます。" }),
    ),
  );
}

function renderCompare(args) {
  const spotId = args?.spotId ?? null;
  // 【v438】登録済みの聖地を選ばずに比べる（spotId が無いときも、こちら）
  const free = !spotId;
  if (isNoVisitPlace(spotOf(spotId))) {
    clearCompareMemory();
    renderNoVisitNotice(ui.ctx.elements.content, spotOf(spotId), spotId);
    return;
  }
  const sameFree = free && ui.compare?.free && (!args?.memoryId || args.memoryId === ui.compare.memoryId);
  if (!ui.compare || ui.compare.spotId !== spotId || (free && !sameFree)) {
    clearCompareMemory();
    ui.compare = emptyCompare(spotId, { free, memoryId: args?.memoryId ?? null });
  }
  // 写真1枚の画面から「比べる」で来たとき：その写真を自分の写真にする
  if (args?.minePhotoId && !ui.compare.mine) {
    loadAlbumPhotoInto("mine", args.minePhotoId);
  }
  // 【v438 UX 直し I-13】場所から来たとき：左（参考写真）が空で始まっていたので、その場所の写真（Wikimedia Commons の自由なライセンス・出典つき）を最初から入れる。
  //   場面を再現する（参考は MV の場面）・自由に比べる（場所が無い）では入れない。外したら、また自動では入れない（［この場所の写真を使う］で戻せる）
  if (!free && !args?.appearanceId && !ui.compare.ref && !ui.compare.placeRefDeclined && spotPhotoOf(spotId)) loadPlacePhotoAsRef(spotPhotoOf(spotId));
  const content = ui.ctx.elements.content;
  const spot = spotOf(spotId);
  if (free) {
    put(
      content,
      ui.compare.memoryId ? memoryHeader(ui.compare.memoryId) : null,
      h("p", { class: "seichi-note seichi-cmp-free-lead", id: "seichi-cmp-free-lead", text: "アプリに載っていない場所でも比べられます。左に参考写真、右に自分の写真を選んでください。" }),
    );
  } else put(content, spotHeader(spot, spotId));

  // 【第3段階】この場面を再現する（場面〈出演記録〉を選んで来たとき）：①〜⑤の流れを上に出す
  // 【v437 仕上げ】広い範囲しか分からない場所（spot.recreatable が false）は、再現の流れを出さず、ふつうの「参考写真と比べる」にする
  const work = args?.appearanceId && spot?.recreatable !== false ? (spot?.works ?? []).find((item) => item.appearanceId === args.appearanceId) ?? null : null;
  ui.compare.recreate = work ? { appearanceId: work.appearanceId, work } : null;
  const title = ui.ctx.elements.title;
  if (title && ui.compare.recreate) title.textContent = "この場面を再現する";

  // 【v437】本人の指示：「普通に左と右に写真を貼って、同じ場所で撮影した写真を比べられればよい」。
  // 開いたらすぐ、左＝参考写真・右＝自分の写真の大きな枠2つ（まだ選んでいなくても、完成の形が分かる空の枠）。
  // 枠を押すと写真を選ぶ（iPhone・Android は、その場で「写真を撮る／写真を選ぶ」を選べる）。選んだらすぐ枠に出る。写真を押すと大きく見る。
  // 細かい機能（重ねる・スライダー・拡大縮小・位置・回転・グリッド線・重ねて撮るカメラ）は消さず、［詳しく比べる］の中（最初は閉じる）。
  // 公式の動画へのリンクは［参考になる動画・投稿］にまとめ、枠より下に短く（最初は閉じる）。長い説明は置かない。
  const slots = h("div", { class: "seichi-cmp-slots", id: "seichi-cmp-slots" });
  const board = h("div", { class: "seichi-cmp-board-box", id: "seichi-cmp-board-box" });
  const saveBox = h("div", { class: "seichi-cmp-save", id: "seichi-cmp-save", "aria-live": "polite" });
  const stageBox = h("div", { class: "seichi-cmp-stage-box", id: "seichi-cmp-stage-box" });
  const controls = h("div", { class: "seichi-cmp-controls", id: "seichi-cmp-controls" });
  const cameraSlot = h("div", { class: "seichi-cmp-camera-slot", id: "seichi-cmp-camera-slot" });
  const more = h(
    "details",
    { class: "seichi-cmp-more", id: "seichi-cmp-more" },
    h("summary", { text: "詳しく比べる（重ねる・スライダーなど）" }),
    cameraSlot,
    stageBox,
    controls,
  );
  if (ui.compare.moreOpen) more.open = true;
  more.addEventListener("toggle", () => {
    if (!ui.compare || ui.compare.moreOpen === more.open) return;
    ui.compare.moreOpen = more.open;
    // 【v438 軽く】開いたら中の写真を作る・閉じたら外す（閉じている間は写真をデコードしない）
    renderCompareStage();
  });
  // この場面を再現する：手順（①〜⑤）が上、比べる枠はその下。参考写真と比べる：比べる枠がいちばん上
  if (ui.compare.recreate) put(content, slots, board, saveBox, more);
  else put(content, board, slots, saveBox, more, compareRefLinks(spot));
  put(
    content,
    h(
      "p",
      { class: "seichi-note seichi-cmp-rule" },
      "参考写真はこの画面の中だけで使い、保存・送信しません（2枚を重ねた画像も作りません）。保存できるのは自分の写真だけです。撮影は、通行のじゃまにならない所で、ほかの人が写らないように。",
    ),
  );
  renderCompareParts();
}

// 参考になる動画・投稿（公式の動画・投稿へのリンクだけ。画像は出さない）。最初は閉じる
function compareRefLinks(spot) {
  const works = (spot?.works ?? []).filter((work) => work.videoUrl || work.postUrl);
  if (works.length === 0) return null;
  return h(
    "details",
    { class: "seichi-photo-ref-links", id: "seichi-cmp-refs" },
    h("summary", { text: `参考になる動画・投稿（${works.length}件）` }),
    h("p", { class: "seichi-note", text: "見たい場面で止めてスクリーンショットを撮り、左の枠で選べます。" }),
    h(
      "ul",
      { class: "seichi-photo-ref-list" },
      works.map((work) =>
        h(
          "li",
          {},
          h("span", { class: "seichi-photo-ref-title", text: work.title }),
          work.videoUrl ? externalLink(work.videoUrl, work.timeLabel ? `動画を見る（${work.timeLabel} 付近から）` : "動画を見る（場面の時刻は確かめていません）") : null,
          work.postUrl ? externalLink(work.postUrl, "元の投稿を見る") : null,
        ),
      ),
    ),
  );
}

function renderCompareParts() {
  renderCompareSlots();
  renderCompareBoard();
  renderCompareCameraSlot();
  renderCompareStage();
  renderCompareControls();
  renderCompareSave();
}

// ---- 【v437】比べる枠（左＝参考写真・右＝自分の写真） ----
const FRAME_TEXTS = {
  ref: { label: "参考写真", empty: "参考写真を選ぶ", hint: "端末の写真から", icon: "photo", album: "前に撮った写真から" },
  mine: { label: "自分の写真", empty: "撮る・選ぶ", hint: "カメラ・写真から", icon: "camera", album: "アルバムから" },
};

// 枠の縦横比：自分の写真（無ければ参考写真）に合わせる。どちらも無ければ 3:4（スマホの縦の写真）
function boardRatio(state) {
  const base = state.mine?.width ? state.mine : state.ref?.width ? state.ref : null;
  if (!base) return { width: 3, height: 4 };
  const ratio = Math.min(16 / 9, Math.max(9 / 16, base.width / base.height));
  return { width: Math.round(ratio * 1000), height: 1000 };
}

// 並べ方：【v438 ⑦】基本は左右（2枚が1画面に並んで見比べやすい）。上下を選んだ人だけ、その選択を端末に覚える（左右に戻すと消える＝元に戻る）。
// v437 は横長の写真で自動で上下にしていたが、320〜430px で測ると、上下では 2枚がページの上から1画面に収まる組み合わせが無く
// （保存のボタンも 1.6〜1.7画面ぶん下）、左右はどの幅・どの縦横比でも2枚が最初の画面に入った（NOTES ⑦）。狭い画面でも初めは左右
export const COMPARE_BOARD_KEY = "equalLoveSeichi.compareBoard.v1";
function storageRef() {
  try {
    return ui.ctx?.storage ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
// 【v471 resume】バックアップに入る巡礼中の進み具合（そのプランがこの記録のルートにあるときだけ。js/seichiPhotoBackup.js と同じ決まり）
function backupRunOfRecords(records) {
  const run = loadPlannerRun(storageRef());
  return run && (records?.routes ?? []).some((route) => route.routeId === run.routeId) ? run : null;
}
function rememberedBoard() {
  try {
    return storageRef()?.getItem(COMPARE_BOARD_KEY) === "stack" ? "stack" : "side";
  } catch {
    return "side";
  }
}
function rememberBoard(layout) {
  try {
    if (layout === "stack") storageRef()?.setItem(COMPARE_BOARD_KEY, "stack");
    else storageRef()?.removeItem(COMPARE_BOARD_KEY);
  } catch {
    // 保存できない端末（プライベートブラウズなど）：この画面の中だけで切り替える
  }
}
function boardLayout(state) {
  if (state.board === "side" || state.board === "stack") return state.board;
  return rememberedBoard();
}

function frameFileInput(role) {
  const texts = FRAME_TEXTS[role];
  // capture を付けない：iPhone・Android は「写真を撮る／写真を選ぶ」をその場で選べる（PC はファイルを選ぶ）
  const input = h("input", { type: "file", accept: "image/*", class: "seichi-file-input", id: `seichi-cmp-${role}-file`, "aria-label": `${texts.label}を${role === "mine" ? "撮る・選ぶ" : "選ぶ"}` });
  input.addEventListener("change", () => {
    const file = input.files?.[0] ?? null;
    input.value = "";
    if (file) selectDeviceImage(role, file);
  });
  return input;
}

function compareFrame(role) {
  const state = ui.compare;
  const slot = state[role];
  const texts = FRAME_TEXTS[role];
  const ratio = boardRatio(state);
  const recreate = Boolean(state.recreate);
  const figure = h("figure", { class: `seichi-cmp-frame seichi-cmp-frame--${role}${slot?.url ? " has-image" : ""}`, dataset: { frame: role } });
  const faceStyle = `aspect-ratio: ${ratio.width} / ${ratio.height};`;
  let face;
  if (slot?.url) {
    face = h("button", { class: "seichi-cmp-frame-face", type: "button", style: faceStyle, "aria-label": `${texts.label}を大きく見る`, onclick: () => openCompareZoom(role) }, h("img", { src: slot.url, alt: texts.label, draggable: "false" }));
  } else if (slot?.loading) {
    face = h("span", { class: "seichi-cmp-frame-face is-empty is-loading", style: faceStyle }, h("span", { class: "seichi-cmp-frame-empty-text", text: "読み込んでいます…" }));
  } else if (recreate) {
    // この場面を再現する：選ぶ・撮るボタンは上の手順（②・③）にある。枠は完成の形を見せるだけ
    face = h("span", { class: "seichi-cmp-frame-face is-empty", style: faceStyle }, iconSvg(texts.icon, "seichi-cmp-frame-icon"), h("span", { class: "seichi-cmp-frame-empty-text", text: role === "ref" ? "②で選んだ参考の場面" : "③で撮った写真" }));
  } else {
    // 枠そのものを押すと、写真を選ぶ（label の中に input。iPhone でも確実に選ぶ画面が開く）
    face = h(
      "label",
      { class: "seichi-cmp-frame-face is-empty", style: faceStyle },
      iconSvg(texts.icon, "seichi-cmp-frame-icon"),
      h("b", { class: "seichi-cmp-frame-empty-text", text: texts.empty }),
      h("small", { class: "seichi-cmp-frame-empty-hint", text: texts.hint }),
      frameFileInput(role),
    );
  }
  const caption = h("figcaption", { class: "seichi-cmp-frame-caption" }, h("span", { class: "seichi-cmp-frame-label", text: role === "ref" ? "左：参考写真" : "右：自分の写真" }));
  if (!recreate) {
    // 状態の1行（端末から選んだ参考写真は「保存しません」と分かるように）
    put(caption, h("span", { class: "seichi-cmp-slot-status", id: `seichi-cmp-${role}-status`, text: frameStatusText(slot, role) }));
    const actions = h("span", { class: "seichi-cmp-frame-actions" });
    if (slot?.url) put(actions, fileButton("写真を変える", { id: `seichi-cmp-${role}-file`, className: "seichi-button seichi-button--ghost seichi-button--small seichi-cmp-change", onFile: (file) => selectDeviceImage(role, file) }));
    // 【v438 UX 直し I-13】この場所の写真があるのに、参考写真が別の写真・空のとき：1回で戻せる
    const placePhoto = role === "ref" && !state.free && !state.recreate ? spotPhotoOf(state.spotId) : null;
    if (placePhoto && slot?.source !== "place" && !slot?.loading) put(actions, h("button", { class: "seichi-text-button seichi-cmp-place-ref", type: "button", id: "seichi-cmp-use-place", text: "この場所の写真を使う", onclick: () => { ui.ctx.playClickSound?.(); loadPlacePhotoAsRef(placePhoto); } }));
    // 前に撮った写真（この場所のアルバム）があるときだけ
    if (state.albumCount > 0) put(actions, h("button", { class: "seichi-text-button seichi-cmp-album-pick", type: "button", dataset: { picker: role }, text: texts.album, "aria-expanded": String(state.picker === role), onclick: () => togglePicker(role) }));
    if (actions.childElementCount > 0) put(caption, actions);
  }
  put(figure, face, caption);
  return figure;
}

function frameStatusText(slot, role) {
  if (!slot) return role === "ref" ? "選ばなくても大丈夫" : "まだありません";
  if (slot.loading) return "読み込んでいます…";
  // 【v438 本人の確認 3】左の写真が何の写真かを区別する（MV の場面そのものと誤解させない）：
  //   場面の場所の写真／場面の近くの写真（sceneMatch）／場所・施設の写真（場面との対応なし）／自分で選んだ参考写真
  if (slot.source === "place") {
    const badge = spotPhotoSceneBadge(spotPhotoOf(ui.compare?.spotId));
    return badge ? `${badge}（MV の画面ではありません）` : "場所・施設の写真（MV の場面ではありません）";
  }
  if (slot.source === "album") return role === "ref" ? `自分で選んだ参考写真（アルバム・${formatDate(slot.date)}）` : `アルバムの写真（${formatDate(slot.date)}）`;
  if (slot.source === "device") return role === "ref" ? "自分で選んだ参考写真（保存しません）" : "端末の写真（保存しません）";
  return slot.savedPhotoId ? "保存しました" : "まだ保存していません";
}

function renderCompareBoard() {
  const box = document.getElementById("seichi-cmp-board-box");
  const state = ui.compare;
  if (!box || !state) return;
  box.replaceChildren();
  // 前に撮った写真がこの場所にあるかを1回だけ数える（あれば「前に撮った写真から」を出す）
  if (state.albumCount === undefined) {
    state.albumCount = 0;
    const token = ui.renderToken;
    photoStore()
      .then((store) => store.list({ spotId: state.spotId }))
      .then((photos) => {
        if (ui.compare !== state || !stillCurrent(token)) return;
        state.albumCount = photos.length;
        if (photos.length > 0) renderCompareBoard();
      })
      .catch(() => {});
  }
  const layout = boardLayout(state);
  const hasAny = Boolean(state.ref?.url || state.mine?.url);
  put(
    box,
    // 浮く［戻る］を写真の上に重ねない（js/floatingBack.js）
    h("div", { class: `seichi-cmp-board is-${layout}`, id: "seichi-cmp-board", role: "group", "aria-label": "参考写真と自分の写真", "data-floating-back-avoid": "" }, compareFrame("ref"), compareFrame("mine")),
  );
  if (hasAny) {
    // 【v438 ⑦】切り替えは小さなボタン1つ（押すたびに 左右 ⇄ 上下。文字は「押すとどうなるか」）＋［全画面］。設定の画面は増やさない
    const next = layout === "side" ? "stack" : "side";
    const tools = h("div", { class: "seichi-cmp-board-tools", role: "group", "aria-label": "並べ方" });
    put(
      tools,
      h("button", {
        class: "seichi-chip seichi-cmp-toggle",
        type: "button",
        id: "seichi-cmp-layout-toggle",
        dataset: { board: next, current: layout },
        "aria-label": next === "stack" ? "上下に並べる（今は左右）" : "左右に並べる（今は上下）",
        text: next === "stack" ? "⇅ 上下にする" : "⇆ 左右にする",
        onclick: () => {
          ui.ctx.playClickSound?.();
          state.board = next;
          rememberBoard(next);
          renderCompareBoard();
        },
      }),
      h("button", { class: "seichi-chip seichi-cmp-full", type: "button", id: "seichi-cmp-fullscreen", text: "⛶ 全画面", "aria-label": "全画面で比べる", onclick: () => openCompareZoom("both") }),
    );
    put(box, tools);
  }
  // 【v438 UX 直し I-13】この場所の写真を参考にしているとき：出典（作者・ライセンス・元のページ）を枠のすぐ下に
  if (state.ref?.source === "place" && state.ref.placePhoto) put(box, spotPhotoCreditElement(state.ref.placePhoto, { id: "seichi-cmp-place-credit" }));
}

// ---- 写真を大きく見る・全画面で比べる（アプリ共通のモーダルの形：端末の「戻る」で閉じる＝閉じるボタンの id が -close で終わる） ----
let zoomState = null;

function closeCompareZoom() {
  if (!zoomState) return;
  zoomState.overlay.remove();
  document.removeEventListener("keydown", zoomState.onKey);
  const back = zoomState.previousFocus;
  zoomState = null;
  if (back?.isConnected) back.focus?.({ preventScroll: true });
}

function openCompareZoom(target) {
  const state = ui.compare;
  if (!state) return;
  ui.ctx.playClickSound?.();
  closeCompareZoom();
  const choices = [
    state.ref?.url ? { id: "ref", label: "参考写真" } : null,
    state.mine?.url ? { id: "mine", label: "自分の写真" } : null,
    state.ref?.url && state.mine?.url ? { id: "both", label: "2枚を並べる" } : null,
  ].filter(Boolean);
  if (choices.length === 0) return;
  let current = choices.some((choice) => choice.id === target) ? target : choices[0].id;
  const overlay = h("div", { class: "modal-overlay seichi-cmp-zoom", id: "seichi-cmp-zoom", role: "dialog", "aria-modal": "true", "aria-label": "写真を大きく見る" });
  const tabs = h("div", { class: "seichi-cmp-zoom-tabs", role: "group", "aria-label": "見る写真" });
  const body = h("div", { class: "seichi-cmp-zoom-body", id: "seichi-cmp-zoom-body" });
  const close = h("button", { class: "seichi-cmp-zoom-close", id: "seichi-cmp-zoom-close", type: "button", "aria-label": "閉じる" }, iconSvg("close"), h("span", { text: "閉じる" }));
  const draw = () => {
    tabs.replaceChildren(
      ...choices.map((choice) =>
        h("button", {
          class: "seichi-cmp-zoom-tab",
          type: "button",
          dataset: { zoom: choice.id },
          "aria-pressed": String(current === choice.id),
          text: choice.label,
          onclick: () => {
            current = choice.id;
            draw();
          },
        }),
      ),
    );
    const figure = (role) => h("figure", { class: "seichi-cmp-zoom-figure" }, h("img", { src: state[role].url, alt: role === "ref" ? "参考写真" : "自分の写真", draggable: "false" }), h("figcaption", { text: role === "ref" ? "参考写真" : "自分の写真" }));
    body.className = `seichi-cmp-zoom-body is-${current}`;
    body.replaceChildren(...(current === "both" ? [figure("ref"), figure("mine")] : [figure(current)]));
  };
  draw();
  put(overlay, h("div", { class: "seichi-cmp-zoom-head" }, tabs, close), body);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay || event.target === body) closeCompareZoom();
  });
  close.addEventListener("click", () => {
    ui.ctx.playBackSound?.();
    closeCompareZoom();
  });
  const onKey = (event) => {
    if (event.key === "Escape") closeCompareZoom();
  };
  document.addEventListener("keydown", onKey);
  zoomState = { overlay, onKey, previousFocus: document.activeElement };
  document.body.append(overlay);
  close.focus({ preventScroll: true });
}

// ［詳しく比べる］の中の「参考を重ねて撮る」（参考写真と比べる のとき。この場面を再現する では手順③にある）
function renderCompareCameraSlot() {
  const box = document.getElementById("seichi-cmp-camera-slot");
  const state = ui.compare;
  if (!box || !state) return;
  box.replaceChildren();
  if (state.recreate) return;
  const cameraReady = canUseOverlayCamera(ui.ctx.mediaDevices ?? globalThis.navigator?.mediaDevices);
  if (!cameraReady) return;
  put(
    box,
    h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", id: "seichi-cmp-overlay-camera", onclick: () => { ui.ctx.playClickSound?.(); openRecreateCamera(state); } }, iconSvg("camera", "seichi-button-icon"), state.ref ? "参考写真を重ねて撮る" : "カメラで撮る（3分割の線つき）"),
    state.cameraMessage ? h("p", { class: "seichi-inline-message is-warn", role: "status", text: state.cameraMessage }) : null,
  );
}

function slotStatusText(slot, role) {
  if (!slot) return role === "mine" ? "まだ選んでいません" : "まだ選んでいません（選ばなくても、自分の写真だけで構図を確かめられます）";
  if (slot.loading) return "写真を読み込んでいます…";
  if (slot.source === "album") return `アルバムの写真（${formatDate(slot.date)}）`;
  if (slot.source === "device") return "端末から選んだ写真（この画面の中だけ。保存しません）";
  return "選んだ写真（まだ保存していません）";
}

function renderCompareSlots() {
  const box = document.getElementById("seichi-cmp-slots");
  if (!box || !ui.compare) return;
  box.replaceChildren();
  const state = ui.compare;
  if (state.recreate) {
    renderRecreateSteps(box, state);
    return;
  }
  // 【v437】参考写真と比べる：選ぶ・撮るは上の大きな枠（compareFrame）で。ここは読めなかったときの案内と、前に撮った写真の一覧だけ
  if (state.message) put(box, h("p", { class: "seichi-inline-message is-warn", role: "status", id: "seichi-cmp-message", text: state.message }));
  if (state.picker) put(box, buildAlbumPicker(state.picker));
}

// ---- 【第3段階】この場面を再現する：①参考の場面を用意 → ②選ぶ → ③撮る（重ねるカメラ）→ ④比べる → ⑤保存 ----
function recreateStep(number, title, ...children) {
  return h("li", { class: "seichi-recreate-step" }, h("p", { class: "seichi-recreate-step-title" }, h("span", { class: "seichi-save-step-number", text: number }), title), ...children);
}

// 【v3】「この場面の撮り方（確かめた情報）」と「撮り方のコツ（一般的な助言）」は js/seichiRecreateHelp.js の部品
function recreateHints(recreate) {
  return recreateGuideBox(recreate, { id: "seichi-recreate-hints" });
}

export function recreateTipsDetails() {
  return recreateTipsBox();
}

function openRecreateCamera(state) {
  const mediaDevices = ui.ctx.mediaDevices ?? globalThis.navigator?.mediaDevices;
  state.cameraMessage = "";
  openOverlayCamera({
    refUrl: state.ref?.url ?? null,
    mediaDevices,
    playClickSound: ui.ctx.playClickSound,
    onCapture: (file) => {
      if (ui.compare !== state) return;
      selectDeviceImage("mine", file);
    },
    onFallback: (message) => {
      if (ui.compare !== state) return;
      // 【v437】参考写真と比べる には［カメラで撮る（標準のカメラ）］のボタンが無い（右の枠を押すと端末のカメラ・写真を選べる）ので、案内の行き先を合わせる
      state.cameraMessage = state.recreate ? message : String(message).replace("［カメラで撮る（標準のカメラ）］で撮ってください", "右の枠（撮る・選ぶ）から端末のカメラで撮れます");
      renderCompareSlots();
      renderCompareCameraSlot();
    },
  });
}

function renderRecreateSteps(box, state) {
  const work = state.recreate.work;
  const cameraReady = canUseOverlayCamera(ui.ctx.mediaDevices ?? globalThis.navigator?.mediaDevices);
  const steps = h("ol", { class: "seichi-recreate-steps", id: "seichi-recreate-steps" });
  put(
    steps,
    recreateStep(
      "1",
      "参考の場面を用意する",
      work.videoUrl
        ? externalLink(work.videoUrl, work.timeLabel ? `公式の動画でこの場面を見る（${work.timeLabel} 付近）` : "公式の動画でこの場面を見る")
        : work.postUrl
          ? externalLink(work.postUrl, "元の投稿でこの場面を見る")
          : h("p", { class: "seichi-note", text: "この場面には、リンクできる公式の動画・投稿がありません。" }),
      h("p", { class: "seichi-note", text: "見たい所で止めて、スマホのスクリーンショットを撮り、このアプリに戻ります。" }),
    ),
    recreateStep(
      "2",
      "参考の場面を選ぶ",
      h("p", { class: "seichi-cmp-slot-status", id: "seichi-cmp-ref-status", text: slotStatusText(state.ref, "ref") }),
      h(
        "div",
        { class: "seichi-inline-actions" },
        fileButton(state.ref ? "参考の場面を選び直す" : "参考の場面を選ぶ", { id: "seichi-cmp-ref-file", className: "seichi-button seichi-button--small", icon: "photo", onFile: (file) => selectDeviceImage("ref", file) }),
        state.ref ? h("button", { class: "seichi-text-button", type: "button", text: "外す", onclick: () => clearSlot("ref") }) : null,
      ),
      h("p", { class: "seichi-note", text: "端末の写真から選びます。この画面の中だけで使い、保存も送信もしません。" }),
    ),
    recreateStep(
      "3",
      "同じ構図で撮る",
      recreateHowtoFigure(work),
      h("p", { class: "seichi-cmp-slot-status", id: "seichi-cmp-mine-status", text: slotStatusText(state.mine, "mine") }),
      h(
        "div",
        { class: "seichi-inline-actions" },
        cameraReady ? h("button", { class: "seichi-button seichi-button--small", type: "button", id: "seichi-recreate-camera", onclick: () => { ui.ctx.playClickSound?.(); openRecreateCamera(state); } }, iconSvg("camera", "seichi-button-icon"), state.ref ? "参考を重ねて撮る" : "カメラで撮る") : null,
        fileButton("カメラで撮る（標準のカメラ）", { capture: true, id: "seichi-cmp-mine-camera", className: cameraReady ? "seichi-button seichi-button--ghost seichi-button--small" : "seichi-button seichi-button--small", onFile: (file) => selectDeviceImage("mine", file) }),
        fileButton("写真を選ぶ", { id: "seichi-cmp-mine-file", onFile: (file) => selectDeviceImage("mine", file) }),
      ),
      state.cameraMessage ? h("p", { class: "seichi-inline-message is-warn", role: "status", id: "seichi-recreate-camera-message", text: state.cameraMessage }) : null,
      h("p", { class: "seichi-note", text: cameraReady ? "［参考を重ねて撮る］：参考の場面を半透明で重ねて、3分割の線を見ながら撮れます。保存するのはカメラの写真だけです。" : "この端末では、重ねて撮るカメラは使えません。標準のカメラで撮ってから比べられます。" }),
    ),
    recreateStep("4", "比べる", h("p", { class: "seichi-note", text: "下の2つの枠に並びます（写真を押すと大きく見られます）。重ねる・スライダーは［詳しく比べる］の中です。" })),
    recreateStep("5", "自分の写真をアルバムに保存", h("p", { class: "seichi-note", text: "下の［マイ巡礼に保存］で、自分の写真だけを保存します（この端末の中だけ）。" })),
  );
  put(
    box,
    h(
      "section",
      { class: "seichi-recreate", "aria-label": "この場面を再現する" },
      h("p", { class: "seichi-recreate-work" }, h("b", { text: work.title }), work.sceneTitle ? h("span", { class: "seichi-recreate-scene-title", text: `場面：${work.sceneTitle}` }) : null, work.scene ? h("span", { text: work.scene }) : null),
      recreateHints(work.recreate),
      steps,
      recreateTipsDetails(),
    ),
  );
  if (state.message) put(box, h("p", { class: "seichi-inline-message is-warn", role: "status", id: "seichi-cmp-message", text: state.message }));
}

// アルバムから選ぶ一覧（この場所の自分の写真）
function buildAlbumPicker(role) {
  const box = h("div", { class: "seichi-cmp-picker", id: "seichi-cmp-picker", role: "group", "aria-label": role === "mine" ? "自分の写真をアルバムから選ぶ" : "比べる写真をアルバムから選ぶ" });
  put(box, h("p", { class: "seichi-note", text: "読み込んでいます…" }));
  const token = ui.renderToken;
  photoStore()
    .then((store) => store.list({ spotId: ui.compare?.spotId }))
    .then((photos) => {
      if (!stillCurrent(token) || !box.isConnected) return;
      box.replaceChildren();
      if (photos.length === 0) {
        put(box, h("p", { class: "seichi-empty", text: "この場所の写真は、まだアルバムにありません。" }));
        return;
      }
      put(box, h("p", { class: "seichi-note", text: role === "mine" ? "自分の写真にする写真を選んでください。" : "比べる写真にする写真を選んでください（前に来たときの写真など）。" }));
      const grid = h("div", { class: "seichi-album-grid" });
      photos.forEach((photo) => {
        put(
          grid,
          h(
            "button",
            { class: "seichi-album-thumb", type: "button", "aria-label": `${formatDate(photo.date)}の写真を選ぶ`, dataset: { photoId: photo.photoId }, onclick: () => loadAlbumPhotoInto(role, photo.photoId) },
            h("img", { src: objectUrl(photo.thumb), alt: "", width: String(photo.thumbWidth || 160), height: String(photo.thumbHeight || 160), loading: "lazy", decoding: "async" }),
            h("span", { class: "seichi-album-thumb-date", text: formatDate(photo.date) }),
          ),
        );
      });
      put(box, grid);
    })
    .catch(() => {
      if (box.isConnected) box.replaceChildren(h("p", { class: "seichi-inline-message is-warn", text: "アルバムを読み込めませんでした。" }));
    });
  return box;
}

function togglePicker(role) {
  if (!ui.compare) return;
  ui.ctx.playClickSound?.();
  ui.compare.picker = ui.compare.picker === role ? null : role;
  renderCompareSlots();
  renderCompareBoard();
}

function setSlot(role, value) {
  const state = ui.compare;
  if (!state) return;
  const old = state[role];
  if (old?.url) URL.revokeObjectURL(old.url);
  state[role] = value;
  state.transforms[role] = identity();
}

function clearSlot(role) {
  ui.ctx.playClickSound?.();
  if (role === "ref" && ui.compare?.ref?.source === "place") ui.compare.placeRefDeclined = true;
  setSlot(role, null);
  renderCompareParts();
}

// 【v438 UX 直し I-13】この場所の写真（同じオリジンの assets/seichi-photos/。保存・送信しない）を参考写真に
async function loadPlacePhotoAsRef(photo) {
  const state = ui.compare;
  if (!state || !photo?.file) return;
  // 読み終わるまで枠は空のまま（その間も自分で選べる）。その間に利用者が選んだら、そちらを優先する
  const before = state.ref;
  try {
    const blob = await placePhotoBlob(photo.file);
    if (ui.compare !== state || state.ref !== before) return;
    setSlot("ref", { blob, url: URL.createObjectURL(blob), width: photo.width, height: photo.height, source: "place", placePhoto: photo });
    state.message = "";
  } catch {
    return; // 電波が無いなど：今までどおり（壊れた画像を出さない）
  }
  if (stillCurrentCompare(state)) renderCompareParts();
}

// 場所の写真（アプリの中の画像ファイル）を、画像の要素で読んで、比べる大きさ（COMPARE_MAX_EDGE）の画像にする（通信の関数は使わない）
async function placePhotoBlob(src) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  const scale = Math.min(1, COMPARE_MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  canvas.width = 0;
  if (!blob) throw new Error("place-photo");
  return blob;
}

function stillCurrentCompare(state) {
  return ui.compare === state && Boolean(document.getElementById("seichi-cmp-board-box"));
}

async function loadAlbumPhotoInto(role, photoId) {
  const state = ui.compare;
  if (!state) return;
  state.picker = null;
  try {
    const store = await photoStore();
    const photo = await store.get(photoId);
    if (!photo || ui.compare !== state) return;
    setSlot(role, { blob: photo.blob, url: URL.createObjectURL(photo.blob), width: photo.width, height: photo.height, source: "album", photoId: photo.photoId, date: photo.date, memo: photo.memo });
    state.message = "";
  } catch {
    state.message = "アルバムの写真を読み込めませんでした。";
  }
  if (ui.compare === state) renderCompareParts();
}

// 端末から選んだ写真：描き直して（撮影データを消して）小さくしてから使う（大きな写真でメモリーが足りなくならないように）
async function selectDeviceImage(role, file) {
  const state = ui.compare;
  if (!state) return;
  ui.ctx.playClickSound?.();
  setSlot(role, { loading: true });
  state.message = "";
  renderCompareSlots();
  renderCompareBoard();
  try {
    if (role === "mine") {
      // 【v438】撮影日（写真の撮影日時だけ。位置情報は読まない）。自由に比べる で保存するときの撮影日に使う
      const taken = state.free ? await readPhotoTakenDate(file) : null;
      const images = await processPhotoFile(file);
      if (ui.compare !== state) return;
      setSlot("mine", { ...images, url: URL.createObjectURL(images.blob), source: "file", takenDate: taken?.date ?? null });
    } else {
      const image = await reencodeForShare(file, COMPARE_MAX_EDGE);
      if (ui.compare !== state) return;
      setSlot("ref", { blob: image.blob, url: URL.createObjectURL(image.blob), width: image.width, height: image.height, source: "device" });
    }
  } catch (error) {
    if (ui.compare !== state) return;
    setSlot(role, null);
    state.message = photoErrorText(error);
  }
  renderCompareParts();
}

// ---- 比べる所（ステージ） ----

// 比べる所の縦横比（自分の写真に合わせる。無ければ比べる写真、どちらも無ければ 3:4）。
// 高さは画面の 70%（左右のときは 60%）までにし、横幅もその比で狭める（PC の横長の画面でも縦横比を崩さない）
function paneStyle(state, maxHeightVh) {
  const base = state.mine?.width ? state.mine : state.ref?.width ? state.ref : { width: 3, height: 4 };
  const ratio = base.width / base.height;
  return `aspect-ratio: ${base.width} / ${base.height}; max-width: min(100%, calc(${maxHeightVh}vh * ${ratio.toFixed(4)}));`;
}

function layerElement(role, slot) {
  const layer = h("div", { class: `seichi-cmp-layer seichi-cmp-layer--${role}`, dataset: { layer: role } });
  // 【v438 軽く】［詳しく比べる］が閉じている間は、中の写真（img）を作らない。上の大きな枠と同じ写真（長い辺 2048px）を
  // 見えない所でもう2枚デコードしていた（12MP の写真2枚で 4枚・約 12.6MP 分 → 2枚・約 6.3MP 分）。開いたときに作り、閉じたら外す
  if (slot?.url && !ui.compare?.moreOpen) return layer;
  if (slot?.url) put(layer, h("img", { src: slot.url, alt: role === "mine" ? "自分の写真" : "比べる写真", draggable: "false" }));
  else put(layer, h("span", { class: "seichi-cmp-placeholder", text: role === "mine" ? (slot?.loading ? "読み込んでいます…" : "自分の写真") : slot?.loading ? "読み込んでいます…" : "比べる写真" }));
  return layer;
}

function renderCompareStage() {
  const box = document.getElementById("seichi-cmp-stage-box");
  const state = ui.compare;
  if (!box || !state) return;
  box.replaceChildren();
  const tabs = h("div", { class: "seichi-cmp-layouts", role: "group", "aria-label": "比べ方", "data-floating-back-avoid": "" }); // 【v3】浮く［戻る］を重ねない
  LAYOUTS.forEach((layout) => {
    put(
      tabs,
      h("button", {
        class: "seichi-chip",
        type: "button",
        "aria-pressed": String(state.layout === layout.id),
        dataset: { layout: layout.id },
        text: layout.label,
        onclick: () => {
          ui.ctx.playClickSound?.();
          state.layout = layout.id;
          renderCompareStage();
          renderCompareControls();
        },
      }),
    );
  });
  const stage = h("div", { class: `seichi-cmp-stage seichi-cmp-stage--${state.layout}${state.grid ? " has-grid" : ""}`, id: "seichi-cmp-stage", dataset: { layout: state.layout, floatingBackAvoid: "" } }); // 浮く［戻る］を写真の上に重ねない（js/floatingBack.js）
  if (state.layout === "side") {
    const refPane = h("div", { class: "seichi-cmp-pane", dataset: { pane: "ref" }, style: paneStyle(state, 60) }, layerElement("ref", state.ref), h("span", { class: "seichi-cmp-label", text: "比べる写真" }), h("div", { class: "seichi-cmp-grid", "aria-hidden": "true" }));
    const minePane = h("div", { class: "seichi-cmp-pane", dataset: { pane: "mine" }, style: paneStyle(state, 60) }, layerElement("mine", state.mine), h("span", { class: "seichi-cmp-label", text: "自分の写真" }), h("div", { class: "seichi-cmp-grid", "aria-hidden": "true" }));
    attachGestures(refPane, () => "ref");
    attachGestures(minePane, () => "mine");
    put(stage, refPane, minePane);
  } else {
    const top = h("div", { class: "seichi-cmp-top", id: "seichi-cmp-top" }, layerElement("mine", state.mine));
    const pane = h("div", { class: "seichi-cmp-pane seichi-cmp-pane--full", dataset: { pane: "both" }, style: paneStyle(state, 70) }, layerElement("ref", state.ref), top, h("div", { class: "seichi-cmp-grid", "aria-hidden": "true" }));
    if (state.layout === "slider") {
      const handle = h("div", { class: "seichi-cmp-handle", id: "seichi-cmp-handle", "aria-hidden": "true" }, h("span", { class: "seichi-cmp-handle-knob" }));
      attachSliderHandle(handle, pane);
      put(pane, handle, h("span", { class: "seichi-cmp-label seichi-cmp-label--left", text: "比べる" }), h("span", { class: "seichi-cmp-label seichi-cmp-label--right", text: "自分" }));
    }
    attachGestures(pane, () => ui.compare?.active ?? "ref");
    put(stage, pane);
  }
  put(box, tabs, stage);
  applyCompareView();
}

// 拡大・移動・回転・スライダー・透明度を、画面に反映する
function applyCompareView() {
  const state = ui.compare;
  const stage = document.getElementById("seichi-cmp-stage");
  if (!state || !stage) return;
  stage.querySelectorAll("[data-layer]").forEach((layer) => {
    const t = state.transforms[layer.dataset.layer];
    layer.style.transform = `translate(${t.x}px, ${t.y}px) scale(${t.scale}) rotate(${t.rotate}deg)`;
    layer.classList.toggle("is-moving", layer.dataset.layer === state.active); // 【v3】いま動かしている写真に色の枠
  });
  const top = document.getElementById("seichi-cmp-top");
  if (top) {
    top.style.clipPath = state.layout === "slider" ? `inset(0 0 0 ${state.slider}%)` : "none";
    top.style.opacity = state.layout === "overlay" ? String(state.opacity / 100) : "1";
  }
  const handle = document.getElementById("seichi-cmp-handle");
  if (handle) handle.style.left = `${state.slider}%`;
  stage.classList.toggle("has-grid", state.grid);
}

// 指・マウスで動かす（1本：移動、2本：拡大・縮小、ホイール：拡大・縮小）
function attachGestures(pane, roleOf) {
  const pointers = new Map();
  pane.addEventListener("pointerdown", (event) => {
    if (event.target.closest?.(".seichi-cmp-handle")) return;
    if (!ui.compare) return;
    const role = roleOf();
    if (ui.compare.layout === "side" && ui.compare.active !== role) {
      ui.compare.active = role;
      renderCompareControls();
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      pane.setPointerCapture(event.pointerId);
    } catch {
      // テストの合成イベントなど
    }
  });
  pane.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || !ui.compare) return;
    const t = ui.compare.transforms[roleOf()];
    const before = [...pointers.values()].map((point) => ({ ...point }));
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      t.x += event.clientX - previous.x;
      t.y += event.clientY - previous.y;
    } else if (pointers.size >= 2) {
      const after = [...pointers.values()];
      const distance = (points) => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const ratio = distance(before) > 0 ? distance(after) / distance(before) : 1;
      t.scale = Math.min(SCALE_MAX, Math.max(SCALE_MIN, t.scale * ratio));
    }
    applyCompareView();
    event.preventDefault();
  });
  const end = (event) => pointers.delete(event.pointerId);
  pane.addEventListener("pointerup", end);
  pane.addEventListener("pointercancel", end);
  pane.addEventListener(
    "wheel",
    (event) => {
      if (!ui.compare) return;
      event.preventDefault();
      const t = ui.compare.transforms[roleOf()];
      t.scale = Math.min(SCALE_MAX, Math.max(SCALE_MIN, t.scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
      applyCompareView();
    },
    { passive: false },
  );
}

// スライダーの境界を指で動かす
function attachSliderHandle(handle, pane) {
  let dragging = false;
  const move = (event) => {
    const rect = pane.getBoundingClientRect();
    if (!rect.width || !ui.compare) return;
    ui.compare.slider = Math.round(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)));
    const range = document.getElementById("seichi-cmp-slider");
    if (range) range.value = String(ui.compare.slider);
    applyCompareView();
  };
  handle.addEventListener("pointerdown", (event) => {
    dragging = true;
    event.stopPropagation();
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // テストの合成イベントなど
    }
  });
  handle.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    event.preventDefault();
    move(event);
  });
  handle.addEventListener("pointerup", () => (dragging = false));
  handle.addEventListener("pointercancel", () => (dragging = false));
}

function renderCompareControls() {
  const box = document.getElementById("seichi-cmp-controls");
  const state = ui.compare;
  if (!box || !state) return;
  box.replaceChildren();
  const target = h("div", { class: "seichi-cmp-target", role: "group", "aria-label": "動かす写真" });
  [
    { id: "ref", label: "参考を動かす" },
    { id: "mine", label: "自分を動かす" }, // 【v437】320px でチップの文字が切れないよう短く
  ].forEach((item) =>
    put(
      target,
      h("button", {
        class: "seichi-chip",
        type: "button",
        "aria-pressed": String(state.active === item.id),
        dataset: { target: item.id },
        text: item.label,
        onclick: () => {
          state.active = item.id;
          renderCompareControls();
          applyCompareView();
        },
      }),
    ),
  );
  const t = () => state.transforms[state.active];
  const buttons = h(
    "div",
    { class: "seichi-inline-actions" },
    h("button", { class: "seichi-icon-button", type: "button", "aria-label": "大きくする", text: "＋", onclick: () => { t().scale = Math.min(SCALE_MAX, t().scale * 1.2); applyCompareView(); } }),
    h("button", { class: "seichi-icon-button", type: "button", "aria-label": "小さくする", text: "－", onclick: () => { t().scale = Math.max(SCALE_MIN, t().scale / 1.2); applyCompareView(); } }),
    h("button", { class: "seichi-icon-button", type: "button", "aria-label": "右へ90度回す", text: "⟳", dataset: { action: "rotate" }, onclick: () => { t().rotate = (t().rotate + 90) % 360; applyCompareView(); } }),
    // 【v3】角度の細かい調整（2度ずつ）と、位置の細かい調整（矢印）
    h("button", { class: "seichi-icon-button", type: "button", "aria-label": "左へ2度回す", text: "↺2°", dataset: { action: "rotate-left" }, onclick: () => { t().rotate = (t().rotate + 358) % 360; applyCompareView(); } }),
    h("button", { class: "seichi-icon-button", type: "button", "aria-label": "右へ2度回す", text: "↻2°", dataset: { action: "rotate-right" }, onclick: () => { t().rotate = (t().rotate + 2) % 360; applyCompareView(); } }),
    ...[["←", "左へ動かす", -6, 0], ["↑", "上へ動かす", 0, -6], ["↓", "下へ動かす", 0, 6], ["→", "右へ動かす", 6, 0]].map(([text, label, dx, dy]) =>
      h("button", { class: "seichi-icon-button seichi-nudge", type: "button", "aria-label": label, text, dataset: { action: "nudge" }, onclick: () => { t().x += dx; t().y += dy; applyCompareView(); } }),
    ),
    h("button", {
      class: "seichi-button seichi-button--ghost seichi-button--small",
      type: "button",
      text: "元に戻す",
      dataset: { action: "reset" },
      onclick: () => {
        state.transforms = { mine: identity(), ref: identity() };
        state.slider = 50;
        state.opacity = 50;
        renderCompareControls();
        applyCompareView();
      },
    }),
  );
  const grid = h("input", { type: "checkbox", id: "seichi-cmp-grid-toggle", checked: state.grid });
  grid.addEventListener("change", () => {
    state.grid = grid.checked;
    applyCompareView();
  });
  // 【2026-12-03 公開前の直し】境界の位置・濃さのつまみは、写真のすぐ下に置く（iPhone の狭い画面でも、写真を見ながら動かせるように）
  const rangeSlot = h("div", { class: "seichi-cmp-range-slot" });
  put(box, rangeSlot, target, h("p", { class: "seichi-note", text: "写真を指でなぞると動き、2本の指で広げると大きくなります（PC はホイール）。" }), buttons, h("label", { class: "seichi-check", for: grid.id }, grid, h("span", { text: "グリッド線（3×3）を出す" })));
  if (state.layout === "slider") {
    const range = h("input", { type: "range", min: "0", max: "100", value: String(state.slider), id: "seichi-cmp-slider", class: "seichi-range", "aria-label": "境界の位置" });
    range.addEventListener("input", () => {
      state.slider = Number(range.value);
      applyCompareView();
    });
    put(rangeSlot, h("label", { class: "seichi-field", for: range.id }, h("span", { class: "seichi-field-label", text: "境界の位置（左：比べる写真／右：自分の写真）" }), range));
  }
  if (state.layout === "overlay") {
    const range = h("input", { type: "range", min: "0", max: "100", value: String(state.opacity), id: "seichi-cmp-opacity", class: "seichi-range", "aria-label": "自分の写真の濃さ" });
    range.addEventListener("input", () => {
      state.opacity = Number(range.value);
      applyCompareView();
    });
    put(rangeSlot, h("label", { class: "seichi-field", for: range.id }, h("span", { class: "seichi-field-label", text: "自分の写真の濃さ（0：比べる写真だけ／100：自分の写真だけ）" }), range));
  }
}

// ---- 比べたあと：自分の写真だけを保存・飾る・共有する（2026-12-04 v437 で作り直し） ----
// ［マイ巡礼に保存］は1回押すだけ（日付は今日・同じ日の行った記録があればつなぐ・メモなし。直したいときは保存のあとで）。
// ［フォトスタジオで飾る］は CONTRACTS A（openPhotoStudio("create", { source: "seichi", template: "seichi-card", photo, fields })）。
//   聖地の写真は id で渡すので、まだ保存していなければ先に1回だけ保存する（同じ写真を2回保存しない＝不要な複製をしない）。
//   フォトスタジオがまだ "create" に対応していない（PHOTO_STUDIO_CREATE_READY が無い）・開けないときは、今までの動き（この画面のフレーム）。
// 参考写真は渡さない・保存しない（フォトスタジオに渡すのは自分の写真だけ）。

// その日の行った記録（あればつなぐ）
function sameDayVisitId(spotId, date) {
  return ui.seichiStore.visitsOf(spotId).find((visit) => visit.date === date)?.visitId ?? null;
}

// 自分の写真を1回だけ保存する（もう保存してあれば、その id を返す）。失敗したら null（理由は state.saveError）
async function quickSaveMine(state) {
  const mine = state.mine;
  if (!mine || mine.loading) return null;
  if (mine.source === "album") return mine.photoId ?? null;
  if (mine.savedPhotoId) return mine.savedPhotoId;
  if (state.savingPromise) return state.savingPromise;
  state.saving = true;
  state.saveError = "";
  renderCompareSave();
  state.savingPromise = (async () => {
    try {
      const store = await photoStore();
      const today = todayInJapan();
      // 【v438】自由に比べる：自分の写真を「写真だけの記録」（または開いていた自分だけの記録）に入れる。撮影日は写真の撮影日時から（無ければ今日）
      if (state.free) {
        let memoryId = state.memoryId && ui.personalStore.get(state.memoryId) ? state.memoryId : null;
        let created = false;
        if (!memoryId) {
          const memory = ui.personalStore.add({ kind: "photo" });
          if (!memory) throw Object.assign(new Error("personal"), { code: "failed" });
          memoryId = memory.memoryId;
          created = true;
        }
        const takenOk = mine.takenDate && mine.takenDate <= today;
        let record;
        try {
          record = await store.add({ spotId: null, memoryId, visitId: null, date: takenOk ? mine.takenDate : today, dateFrom: takenOk ? "photo" : "saved", memo: "" }, mine);
        } catch (error) {
          // 写真を保存できなかった：今作った空の記録は残さない（成功に見せない）
          if (created) ui.personalStore.remove(memoryId);
          throw error;
        }
        state.memoryId = memoryId;
        const top = [...ui.stack].reverse().find((item) => item.mode === "compare") ?? null;
        if (top?.args) top.args.memoryId = memoryId; // ［戻る］で戻っても同じ記録のまま
        mine.savedPhotoId = record.photoId;
        mine.date = record.date;
        mine.memo = record.memo;
        return record.photoId;
      }
      const record = await store.add({ spotId: state.spotId, visitId: sameDayVisitId(state.spotId, today), date: today, memo: "" }, mine);
      mine.savedPhotoId = record.photoId;
      mine.date = record.date;
      mine.memo = record.memo;
      return record.photoId;
    } catch (error) {
      state.saveError = photoStoreErrorText(error);
      return null;
    } finally {
      state.saving = false;
      state.savingPromise = null;
      if (ui.compare === state) {
        renderCompareSave();
        renderCompareBoard();
      }
    }
  })();
  return state.savingPromise;
}

// フォトスタジオの入口（テストでは ctx.loadPhotoStudioEntry で差し替える）
async function loadPhotoStudioEntry() {
  try {
    return await (ui.ctx.loadPhotoStudioEntry ? ui.ctx.loadPhotoStudioEntry() : import("./photoStudioEntry.js"));
  } catch {
    return null;
  }
}

// フォトスタジオに渡す、入力済みの欄（すべて省略可。利用者がフォトスタジオで変えられる）
function studioFieldsFor(state) {
  if (state.free) return studioFieldsOf(state.memoryId ? ui.personalStore.get(state.memoryId) : null, { date: state.mine?.date ?? todayInJapan() });
  const spot = spotOf(state.spotId);
  const work = state.recreate?.work ?? spot?.works?.[0] ?? null;
  return {
    title: spot?.name ?? "",
    placeName: spot?.name ?? "",
    spotId: state.spotId,
    workTitle: work?.title ?? "",
    date: state.mine?.date ?? todayInJapan(),
  };
}

async function decorateMine(state) {
  const mine = state.mine;
  if (!mine || mine.loading) return;
  ui.ctx.playClickSound?.();
  const entry = await loadPhotoStudioEntry();
  if (entry && typeof entry.openPhotoStudio === "function" && entry.PHOTO_STUDIO_CREATE_READY === true) {
    const photoId = await quickSaveMine(state);
    if (photoId && ui.compare === state) {
      // 【v437 仕上げ】フォトスタジオから戻ったとき、比べる画面が空にならないように（メモリーの中だけ。initSeichiPhotoScreen を参照）
      ui.keepCompareForStudio = true;
      try {
        const opened = await entry.openPhotoStudio("create", { source: "seichi", template: "seichi-card", photo: { kind: "seichi-photo", id: photoId }, fields: studioFieldsFor(state) });
        if (opened !== false) return;
      } catch {
        // 開けなかったときは、今までの動きへ
      }
      ui.keepCompareForStudio = false;
    }
    if (ui.compare !== state) return;
  }
  // 今までの動き：この画面の中のフレーム（参考写真は並べて見るだけ。書き出せるのは自分の写真だけ）
  pushMode("frame", { blob: mine.blob, thumb: mine.thumb ?? null, width: mine.width, height: mine.height, spotId: state.spotId, refBlob: state.ref?.blob ?? null });
}

function renderCompareSave() {
  const box = document.getElementById("seichi-cmp-save");
  const state = ui.compare;
  if (!box || !state) return;
  box.replaceChildren();
  const mine = state.mine;
  // 自分の写真がまだ無いときは、ボタンを出さない（最初の画面を簡単に）
  if (!mine || mine.loading) return;
  const fromAlbum = mine.source === "album";
  const saved = Boolean(mine.savedPhotoId) || fromAlbum;
  if (saved) {
    put(
      box,
      h(
        "p",
        { class: "seichi-inline-message is-ok seichi-cmp-saved", id: "seichi-cmp-save-message", role: "status" },
        iconSvg("check", "seichi-button-icon"),
        fromAlbum ? `アルバムの写真です（${shortDate(mine.date)}）` : state.free ? `マイ巡礼に保存しました（写真だけの記録・${shortDate(mine.date)}）` : `マイ巡礼に保存しました（${shortDate(mine.date)}）`,
      ),
    );
  }
  if (state.saveError) put(box, h("p", { class: "seichi-inline-message is-warn", role: "status", id: "seichi-cmp-save-error", text: state.saveError }));
  const row = h("div", { class: "seichi-cmp-actions" });
  if (!saved) {
    put(
      row,
      h(
        "button",
        { class: "seichi-button seichi-cmp-save-quick", type: "button", id: "seichi-cmp-save-quick", disabled: state.saving, onclick: () => { ui.ctx.playClickSound?.(); quickSaveMine(state); } },
        iconSvg("journal", "seichi-button-icon"),
        state.saving ? "保存しています…" : "マイ巡礼に保存",
      ),
    );
  }
  put(row, h("button", { class: `seichi-button${saved ? "" : " seichi-button--ghost"}`, type: "button", id: "seichi-cmp-frame", disabled: state.saving, onclick: () => decorateMine(state) }, iconSvg("frame", "seichi-button-icon"), "フォトスタジオで飾る"));
  put(box, row);
  const shareSlot = h("div", { class: "seichi-share-slot", id: "seichi-cmp-share-slot" });
  const sub = h("div", { class: "seichi-inline-actions seichi-cmp-sub-actions" });
  if (!saved && state.free) {
    // 【v438】自由に比べる：名前・日付などは保存したあとで（入力なしで保存できるように）
  } else if (state.free) {
    if (state.memoryId) {
      put(sub, h("button", { class: "seichi-text-button", type: "button", id: "seichi-cmp-open-memory", text: "この思い出を見る", onclick: () => pushMode("memory", { memoryId: state.memoryId }) }));
      put(sub, h("button", { class: "seichi-text-button", type: "button", id: "seichi-cmp-memory-details", text: "名前・日付などを書く（任意）", onclick: () => pushMode("memory-edit", { memoryId: state.memoryId }) }));
    }
  } else if (!saved) {
    put(sub, h("button", { class: "seichi-text-button", type: "button", id: "seichi-cmp-save-detail", "aria-expanded": String(state.saveDetailOpen), text: state.saveDetailOpen ? "日付・メモを閉じる" : "日付・メモを書いて保存", onclick: () => { state.saveDetailOpen = !state.saveDetailOpen; renderCompareSave(); } }));
  } else {
    const photoId = mine.savedPhotoId ?? mine.photoId;
    if (photoId) put(sub, h("button", { class: "seichi-text-button", type: "button", id: "seichi-cmp-edit-saved", text: "日付・メモを直す", onclick: () => pushMode("viewer", { photoId }) }));
    put(sub, h("button", { class: "seichi-text-button", type: "button", id: "seichi-cmp-open-album", text: "アルバムを見る", onclick: () => pushMode("album", { spotId: state.spotId }) }));
  }
  put(sub, h("button", { class: "seichi-text-button", type: "button", text: "自分の写真を共有する", id: "seichi-cmp-share", onclick: () => showPhotoShareConfirm(shareSlot, { blob: mine.blob, spotId: state.spotId, memo: mine.memo ?? "" }) }));
  put(box, sub);
  // 細かく残したい人だけ：日付・行った記録・メモを決めて保存（前からある保存のフォーム）
  if (!saved && state.saveDetailOpen && !state.free) {
    put(
      box,
      buildSaveForm({
        spotId: state.spotId,
        images: mine,
        title: "日付・メモを書いて保存",
        onSaved: (record) => {
          mine.savedPhotoId = record.photoId;
          mine.date = record.date;
          mine.memo = record.memo;
          state.saveDetailOpen = false;
          renderCompareSave();
          renderCompareBoard();
        },
      }),
    );
  }
  put(box, shareSlot);
}

// ---- 保存のフォーム（写真再現・アルバムの［写真を追加］で同じものを使う） ----
function buildSaveForm({ spotId, images, title, onSaved }) {
  const list = Array.isArray(images) ? images : [images];
  const visits = ui.seichiStore.visitsOf(spotId);
  const today = todayInJapan();
  const form = h("div", { class: "seichi-photo-save", role: "group", "aria-label": title });
  const date = h("input", { type: "date", class: "seichi-input seichi-input--date", id: "seichi-photo-save-date", value: visits[0]?.date ?? today, max: today });
  const visitSelect = h("select", { class: "seichi-select", id: "seichi-photo-save-visit" });
  // 【v438 UX 直し I-12】前は最初の値が「訪問の記録につなげない」で、撮れば行った記録になると思う人が迷った。
  //   自動で行った記録は付けない（あとで家で保存する人もいるため）。言葉を「付けない（保存のあとでも付けられる）」に
  put(visitSelect, h("option", { value: "", text: "付けない（あとでも可）" }));
  visits.forEach((visit) => put(visitSelect, h("option", { value: visit.visitId, text: `${formatDate(visit.date)}の訪問${visit.method === "gps" ? "（GPS）" : ""}` })));
  put(visitSelect, h("option", { value: "new", text: "この日の訪問として新しく記録する" }));
  const matchDate = () => {
    const same = visits.find((visit) => visit.date === date.value);
    if (visitSelect.value !== "new") visitSelect.value = same ? same.visitId : "";
  };
  matchDate();
  date.addEventListener("change", matchDate);
  const memo = h("textarea", { class: "seichi-textarea", id: "seichi-photo-save-memo", rows: "2", maxlength: String(PHOTO_MEMO_MAX_LENGTH), placeholder: "メモ（この端末だけ。共有には、選んだときだけ入ります）" });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true });
  const button = h("button", {
    class: "seichi-button",
    type: "button",
    id: "seichi-photo-save-button",
    text: "アルバムに保存する",
    onclick: async () => {
      ui.ctx.playClickSound?.();
      button.disabled = true;
      status.hidden = false;
      status.className = "seichi-inline-message";
      status.textContent = "保存しています…";
      try {
        const store = await photoStore();
        let visitId = visitSelect.value || null;
        if (visitId === "new") {
          const visit = ui.seichiStore.addVisit(spotId, { date: date.value, method: "manual" });
          visitId = visit?.visitId ?? null;
        }
        // 1枚ずつ保存（途中で失敗したら、保存できた枚数を言って止める）
        let record = null;
        let saved = 0;
        try {
          for (const item of list) {
            record = await store.add({ spotId, visitId, date: date.value || today, memo: memo.value }, item);
            saved += 1;
          }
        } catch (error) {
          if (saved === 0) throw error;
          status.className = "seichi-inline-message is-warn";
          status.textContent = `${saved}枚を保存しました。残りの ${list.length - saved}枚は保存できませんでした（${photoStoreErrorText(error)}）`;
          onSaved?.(record);
          return;
        }
        status.className = "seichi-inline-message is-ok";
        // 【v440 uxfix R-02】推しフォトスタジオの思い出アルバム（「聖地巡礼」）にも、そのまま出る（写さない）
        status.textContent = `${list.length > 1 ? `${list.length}枚を` : ""}アルバムに保存しました（この端末だけ）。「思い出の写真・動画」の思い出アルバムにも出ます。`;
        onSaved?.(record);
      } catch (error) {
        button.disabled = false;
        status.className = "seichi-inline-message is-warn";
        status.textContent = photoStoreErrorText(error);
        // 【v438 再テスト N-1】失敗の文と［スマホに保存］は保存のボタンの下（小さい画面では画面の外）に出るので、見える所まで動かす
        const reveal = (element) => element?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        if (error?.code === "unavailable") {
          import("./photoExport.js").then((m) => reveal(m.attachPhoneSaveFallback(status, list[0].blob, "seichi-photo-save-fallback") ?? status)); // 【v438 I-22・uxfix-other】この画面では保存できないとき、スマホへ渡すボタン（共通の部品）
        } else {
          reveal(status);
        }
      }
    },
  });
  put(
    form,
    h("p", { class: "seichi-manual-title", text: title }),
    h("p", { class: "seichi-note", text: "保存するのは自分の写真だけです（比べる写真は保存しません）。写真の位置情報などの撮影データは消してから保存します。" }),
    h("label", { class: "seichi-field", for: date.id }, h("span", { class: "seichi-field-label", text: "訪問日" }), date),
    h("label", { class: "seichi-field", for: visitSelect.id }, h("span", { class: "seichi-field-label", text: "行った記録（任意）" }), visitSelect),
    h("label", { class: "seichi-field", for: memo.id }, h("span", { class: "seichi-field-label", text: "メモ" }), memo),
    button,
    status,
  );
  return form;
}

// ======================================================================
// 写真の共有（自分の写真だけ）
// ======================================================================

// slot：確認を出す所。photo：{ blob, spotId, memo }
async function showPhotoShareConfirm(slot, photo) {
  ui.ctx.playClickSound?.();
  slot.replaceChildren(h("p", { class: "seichi-inline-message", role: "status", text: "共有する画像を準備しています（撮影データを消しています）…" }));
  let prepared;
  try {
    prepared = await preparePhotoShareFile(photo.blob);
  } catch (error) {
    slot.replaceChildren(h("p", { class: "seichi-inline-message is-warn", text: photoErrorText(error) }));
    return;
  }
  if (!slot.isConnected) return;
  const spot = spotOf(photo.spotId);
  const nav = ui.ctx.navigatorRef ?? navigator;
  const spotUrl = spot && ui.ctx.appBaseUrl ? buildSeichiShareUrl(ui.ctx.appBaseUrl(), "spot", [photo.spotId]) : "";
  const options = { includeSpot: false, includeMemo: false };
  const preview = h("pre", { class: "seichi-share-preview", id: "seichi-photo-share-text" });
  const contents = h("p", { class: "seichi-share-meta", id: "seichi-photo-share-contents" });
  const excluded = h("p", { class: "seichi-share-meta", id: "seichi-photo-share-excluded" });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true });
  const text = () => buildPhotoShareText({ spotName: spot?.name ?? "", url: spotUrl, memo: photo.memo ?? "", ...options });
  const refresh = () => {
    const value = text();
    preview.textContent = value || "（文は入りません。写真だけを共有します）";
    contents.textContent = `入るもの：写真1枚（撮影データを消した画像・${prepared.width}×${prepared.height}）${options.includeSpot ? "・スポットの名前と共有リンク" : ""}${options.includeMemo ? "・メモ" : ""}`;
    excluded.textContent = `入らないもの：位置情報（GPS）・撮影日時などの撮影データ・比べた写真・訪問の記録・現在地${options.includeSpot ? "" : "・スポットの名前"}${options.includeMemo ? "" : "・メモ"}`;
  };
  const check = (label, key, id) => {
    const input = h("input", { type: "checkbox", id });
    input.addEventListener("change", () => {
      options[key] = input.checked;
      refresh();
    });
    return h("label", { class: "seichi-check", for: id }, input, h("span", { text: label }));
  };
  const imageUrl = objectUrl(prepared.blob);
  const canShare = canShareFile(prepared.file, nav);
  const box = h(
    "div",
    { class: "seichi-share-confirm seichi-photo-share", role: "group", "aria-label": "共有する写真の確認" },
    h("p", { class: "seichi-share-heading", text: "共有する内容を確かめてください" }),
    h("img", { class: "seichi-photo-share-image", src: imageUrl, alt: "共有する写真", id: "seichi-photo-share-image" }),
    h("p", { class: "seichi-share-meta", id: "seichi-photo-share-clean", text: prepared.clean ? "撮影データの確認：位置情報（GPS）・撮影日時などは入っていません（画像を描き直して確かめました）。" : "撮影データを確かめられませんでした。" }),
    spot ? check(`文にスポットの名前「${spot.name}」と共有リンクを入れる`, "includeSpot", "seichi-photo-share-spot") : null,
    photo.memo ? check("文にメモを入れる", "includeMemo", "seichi-photo-share-memo") : null,
    preview,
    contents,
    excluded,
    h("p", { class: "seichi-notice seichi-notice--warn", text: "ほかの人の顔・車のナンバー・家の表札など、写ってはいけないものが写っていないか確かめてから共有してください。" }),
    h(
      "div",
      { class: "seichi-inline-actions" },
      canShare
        ? h("button", {
            class: "seichi-button",
            type: "button",
            text: "共有する",
            id: "seichi-photo-share-go",
            onclick: async () => {
              const result = await sharePhotoFile({ file: prepared.file, text: text() }, nav);
              status.hidden = false;
              if (result.method === "shared") status.textContent = "共有しました。";
              else if (result.method === "cancelled") status.textContent = "共有をやめました（何も送っていません）。";
              else status.textContent = "共有できませんでした。［画像を保存する］で保存してから送ってください。";
            },
          })
        : null,
      h("button", {
        class: canShare ? "seichi-button seichi-button--ghost" : "seichi-button",
        type: "button",
        text: "画像を保存する",
        id: "seichi-photo-share-save",
        onclick: () => {
          const ok = downloadBlob(prepared.blob, SHARE_PHOTO_FILE_NAME);
          status.hidden = false;
          status.textContent = ok ? "画像を保存しました（ダウンロード）。見つからないときは、上の画像を長押しして保存してください。" : "上の画像を長押しして保存してください。";
        },
      }),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => slot.replaceChildren() }),
    ),
    canShare ? null : h("p", { class: "seichi-note", text: "この端末のブラウザでは共有の画面が使えないため、画像を保存してから送ってください。" }),
    status,
  );
  refresh();
  slot.replaceChildren(box);
  box.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

// ======================================================================
// 巡礼アルバム
// ======================================================================

async function renderAlbum(args) {
  const token = ui.renderToken;
  const spotId = args?.spotId ?? null;
  // 【v438】date：その日の写真だけ（公開の聖地の写真と、自分だけの記録の写真をまとめて）
  const day = typeof args?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : null;
  const content = ui.ctx.elements.content;
  const loading = h("p", { class: "seichi-note", text: "アルバムを読み込んでいます…" });
  put(content, loading);
  let store;
  let photos;
  try {
    store = await photoStore();
    photos = await store.list(spotId ? { spotId } : {});
    if (day) photos = photos.filter((photo) => photo.date === day);
  } catch {
    if (stillCurrent(token)) loading.replaceWith(h("p", { class: "seichi-notice seichi-notice--warn", text: "アルバムを読み込めませんでした。アプリを開き直してから、もう一度お試しください。" }));
    return;
  }
  const estimate = await estimateStorage(ui.ctx.navigatorRef ?? navigator);
  if (!stillCurrent(token)) return;
  loading.remove();
  const spotCount = new Set(photos.filter((photo) => photo.spotId).map((photo) => photo.spotId)).size;
  const memoryCount = new Set(photos.filter((photo) => !photo.spotId && photo.memoryId).map((photo) => photo.memoryId)).size;
  if (spotId) put(content, spotHeader(spotOf(spotId), spotId));
  put(
    content,
    h(
      "div",
      { class: "seichi-album-summary" },
      h("p", { class: "seichi-summary-count", id: "seichi-album-count" }, h("b", { text: `写真 ${photos.length}枚` }), spotId ? "" : `（${spotCount}か所${memoryCount > 0 ? `・自分だけの記録 ${memoryCount}件` : ""}）`),
      h("p", { class: "seichi-note", text: `この端末だけに保存しています（サーバーには送りません）${estimate ? `。この端末でアプリが使っている容量：${formatBytes(estimate.usage)}${estimate.quota ? `（目安の上限 ${formatBytes(estimate.quota)}）` : ""}` : ""}。` }),
      store.persistent ? null : h("p", { class: "seichi-notice seichi-notice--warn", text: "この端末のブラウザでは写真を保存し続けられません（プライベートブラウズなど）。アプリを閉じると消えます。" }),
      h("p", { class: "seichi-note", text: "ブラウザのサイトデータを消すと、写真も消えます。ときどきバックアップを取ってください。" }),
      h("button", { class: "seichi-text-button", type: "button", text: "バックアップ・復元", onclick: () => pushMode("backup") }),
    ),
  );

  // この場所に写真を足す
  if (spotId) {
    const addBox = h("div", { class: "seichi-album-add", id: "seichi-album-add" });
    const showForm = async (file) => showFormMany([file]);
    // 【v440 uxfix R-02】複数を選んだとき：1枚ずつ読み込んで（大きな画像は1枚ずつ）、まとめて1つのフォームで保存。一度に SPOT_ALBUM_ADD_MAX 枚まで
    const showFormMany = async (files) => {
      ui.ctx.playClickSound?.();
      const chosen = files.slice(0, SPOT_ALBUM_ADD_MAX);
      const progress = h("p", { class: "seichi-inline-message", role: "status", text: "写真を読み込んでいます…" });
      addBox.replaceChildren(progress);
      const list = [];
      const failed = [];
      for (const [index, file] of chosen.entries()) {
        if (chosen.length > 1) progress.textContent = `写真を読み込んでいます…（${index + 1}／${chosen.length}）`;
        try {
          list.push(await processPhotoFile(file));
        } catch (error) {
          failed.push(`${file.name || `${index + 1}枚目`}：${photoErrorText(error)}`);
        }
        if (!addBox.isConnected) return;
      }
      if (list.length === 0) {
        addBox.replaceChildren(h("p", { class: "seichi-inline-message is-warn", text: failed[0] ?? "写真を読み込めませんでした。" }));
        return;
      }
      const notes = [
        files.length > chosen.length ? `一度に追加できるのは ${SPOT_ALBUM_ADD_MAX}枚までです（残りの ${files.length - chosen.length}枚は、もう一度選んでください）。` : "",
        failed.length > 0 ? `読み込めなかった写真：${failed.join("／")}` : "",
      ].filter(Boolean);
      addBox.replaceChildren();
      put(
        addBox,
        list.length === 1
          ? h("img", { class: "seichi-album-add-preview", src: objectUrl(list[0].blob), alt: "追加する写真" })
          : h("div", { class: "seichi-album-add-strip", id: "seichi-album-add-strip" }, list.map((images, index) => h("img", { src: objectUrl(images.thumb ?? images.blob), alt: `追加する写真 ${index + 1}` }))),
        notes.map((text) => h("p", { class: "seichi-note", text })),
        buildSaveForm({ spotId, images: list.length === 1 ? list[0] : list, title: list.length === 1 ? "この写真をアルバムに保存" : `${list.length}枚をアルバムに保存`, onSaved: () => setTimeout(() => renderTop(), 600) }),
      );
    };
    put(
      content,
      h(
        "div",
        { class: "seichi-inline-actions" },
        fileButton("カメラで撮る", { capture: true, className: "seichi-button seichi-button--small", id: "seichi-album-camera", onFile: showForm }),
        fileButton("写真を追加", { id: "seichi-album-file", onFile: showForm, onFiles: showFormMany }),
        h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", text: "参考写真と比べる", onclick: () => pushMode("compare", { spotId }) }),
      ),
      addBox,
    );
  }

  if (photos.length === 0) {
    put(content, h("p", { class: "seichi-empty", text: spotId ? "この場所の写真はまだありません。上の［カメラで撮る］［写真を追加］で保存できます。" : day ? "この日の写真はありません。" : "写真はまだありません。場所のページの［写真を撮る・保存］か、マイ巡礼の［写真だけ残す］で保存すると、ここに並びます。" }));
    if (!spotId) put(content, h("p", { class: "seichi-note", text: "公式の写真や、比べるために選んだ写真は、アルバムに自動では入りません。" }));
    return;
  }

  // 場所ごと（新しい写真のある場所から）。【v438】公開の聖地に無い写真は、自分だけの記録ごと
  const groups = new Map();
  photos.forEach((photo) => {
    const key = photo.spotId ? photo.spotId : `memory:${photo.memoryId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(photo);
  });
  groups.forEach((items, groupSpotId) => {
    if (groupSpotId.startsWith("memory:")) {
      put(content, memoryAlbumGroup(groupSpotId.slice("memory:".length), items));
      return;
    }
    const spot = spotOf(groupSpotId);
    const works = (spot?.works ?? []).slice(0, 2).map((work) => work.title);
    const section = h(
      "section",
      { class: "seichi-album-group", dataset: { spotId: groupSpotId }, "aria-label": spot?.name ?? "このアプリの版に無い場所" },
      spotId
        ? null
        : h(
            "div",
            { class: "seichi-album-group-head" },
            h("h3", { class: "seichi-section-title", text: `${spot?.name ?? "このアプリの版に無い場所"}（${items.length}枚）` }),
            works.length > 0 ? h("p", { class: "seichi-note", text: `関係する作品：${works.join("・")}${(spot?.works?.length ?? 0) > 2 ? " ほか" : ""}` }) : null,
            spot?.memberNames?.length ? h("p", { class: "seichi-note", text: `メンバー：${spot.memberNames.slice(0, 4).join("・")}${spot.memberNames.length > 4 ? " ほか" : ""}` }) : null,
            h("button", { class: "seichi-text-button", type: "button", text: "この場所の写真だけを見る", onclick: () => pushMode("album", { spotId: groupSpotId }) }),
          ),
    );
    const grid = h("div", { class: "seichi-album-grid" });
    items.forEach((photo) => {
      put(
        grid,
        h(
          "button",
          { class: "seichi-album-thumb", type: "button", "aria-label": `${formatDate(photo.date)}の写真を大きく見る`, dataset: { photoId: photo.photoId }, onclick: () => pushMode("viewer", { photoId: photo.photoId }) },
          h("img", { src: objectUrl(photo.thumb), alt: "", width: String(photo.thumbWidth || 160), height: String(photo.thumbHeight || 160), loading: "lazy", decoding: "async" }),
          h("span", { class: "seichi-album-thumb-date", text: formatDate(photo.date) }),
          photo.memo ? h("span", { class: "seichi-album-thumb-memo", text: photo.memo }) : null,
        ),
      );
    });
    put(section, grid);
    put(content, section);
  });
}

// 【v438】巡礼アルバムの中の「自分だけの記録」のまとまり（公開の聖地とは札で分ける）
function memoryAlbumGroup(memoryId, items) {
  const memory = ui.personalStore.get(memoryId);
  const name = memory ? memoryDisplayName(memory) : "名前未設定の思い出";
  const grid = h("div", { class: "seichi-album-grid" });
  items.forEach((photo) =>
    put(
      grid,
      h(
        "button",
        { class: "seichi-album-thumb", type: "button", "aria-label": `${formatDate(photo.date)}の写真を大きく見る`, dataset: { photoId: photo.photoId }, onclick: () => pushMode("viewer", { photoId: photo.photoId }) },
        h("img", { src: objectUrl(photo.thumb), alt: "", width: String(photo.thumbWidth || 160), height: String(photo.thumbHeight || 160), loading: "lazy", decoding: "async" }),
        h("span", { class: "seichi-album-thumb-date", text: formatDate(photo.date) }),
      ),
    ),
  );
  return h(
    "section",
    { class: "seichi-album-group seichi-album-group--memory", dataset: { memoryId }, "aria-label": name },
    h(
      "div",
      { class: "seichi-album-group-head" },
      h("h3", { class: "seichi-section-title" }, h("span", { class: `seichi-badge seichi-memory-kind seichi-memory-kind--${memory?.kind ?? "photo"}`, text: KIND_LABELS[memory?.kind ?? "photo"] }), ` ${name}（${items.length}枚）`),
      h("button", { class: "seichi-text-button", type: "button", text: "この思い出を見る", onclick: () => pushMode("memory", { memoryId }) }),
    ),
    grid,
  );
}

// ======================================================================
// 写真1枚
// ======================================================================

async function renderViewer(args) {
  const token = ui.renderToken;
  const content = ui.ctx.elements.content;
  let photo;
  try {
    photo = await (await photoStore()).get(args?.photoId);
  } catch {
    photo = null;
  }
  if (!stillCurrent(token)) return;
  if (!photo) {
    put(content, h("p", { class: "seichi-empty", text: "この写真は見つかりませんでした（ほかの画面で消した可能性があります）。" }));
    return;
  }
  const spot = spotOf(photo.spotId);
  const visit = photo.visitId && photo.spotId ? ui.seichiStore.visitsOf(photo.spotId).find((item) => item.visitId === photo.visitId) : null;
  // 【v438】自分だけの記録の写真：見出しは記録の名前、日付は「撮影日」と「保存日」を分けて出す
  const personal = Boolean(photo.memoryId);
  const dateFromText = { photo: "（写真の撮影日時から）", saved: "（撮影日が分からないため、保存した日）", user: "（自分で直した日）" };
  const image = h("img", { class: "seichi-viewer-image", src: objectUrl(photo.blob), alt: `${formatDate(photo.date)}の写真`, id: "seichi-viewer-image" });
  const frame = h("div", { class: "seichi-viewer-frame" }, image);
  const zoom = h("button", {
    class: "seichi-text-button",
    type: "button",
    text: "拡大して見る",
    onclick: () => {
      const zoomed = frame.classList.toggle("is-zoomed");
      zoom.textContent = zoomed ? "画面に合わせる" : "拡大して見る";
    },
  });
  const shareSlot = h("div", { class: "seichi-share-slot", id: "seichi-viewer-share-slot" });
  const editSlot = h("div", { class: "seichi-viewer-edit", id: "seichi-viewer-edit-slot" });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-viewer-status" });
  put(
    content,
    personal ? memoryHeader(photo.memoryId) : spotHeader(spot, photo.spotId),
    personal && spot ? h("p", { class: "seichi-note", id: "seichi-viewer-linked", text: `公開の聖地「${spot.name}」に関連付けています。` }) : null,
    frame,
    zoom,
    h(
      "div",
      { class: "seichi-viewer-info" },
      personal
        ? [
            h("p", { id: "seichi-viewer-taken" }, h("b", { text: "撮影日：" }), formatDate(photo.date), h("small", { class: "seichi-note", text: dateFromText[photo.dateFrom] ?? "" })),
            h("p", { id: "seichi-viewer-saved" }, h("b", { text: "保存日：" }), formatDate(todayInJapan(new Date(photo.createdAt || Date.now())))),
          ]
        : h("p", {}, h("b", { text: "訪問日：" }), formatDate(photo.date)),
      photo.memo ? h("p", { class: "seichi-visit-memo", text: photo.memo }) : null,
      visit ? h("p", { class: "seichi-note", text: `巡礼の記録（${formatDate(visit.date)}・${visit.method === "gps" ? "GPS で確認" : "手動"}）につないでいます。` }) : null,
      h("p", { class: "seichi-note", text: `${photo.width}×${photo.height}・${formatBytes(photo.size)}・この端末だけに保存` }),
    ),
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", { class: "seichi-button seichi-button--small", type: "button", text: "共有する", id: "seichi-viewer-share", onclick: () => showPhotoShareConfirm(shareSlot, { blob: photo.blob, spotId: photo.spotId, memo: photo.memo }) }),
      h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", text: "写真再現で比べる", id: "seichi-viewer-compare", onclick: () => pushMode("compare", photo.spotId ? { spotId: photo.spotId, minePhotoId: photo.photoId } : { free: true, memoryId: photo.memoryId, minePhotoId: photo.photoId }) }),
      // 【フォトスタジオ】この写真をフレームで飾る（聖地巡礼の写真は変えない）
      // 【v438】自分だけの記録の写真は、フォトスタジオを入力済みで開く（CONTRACTS A。開けないときはこの画面のフレーム）
      personal
        ? h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", text: "フォトスタジオで飾る", id: "seichi-viewer-studio", onclick: () => openStudioForPhoto(photo.photoId, studioFieldsOf(ui.personalStore.get(photo.memoryId), photo)) })
        : h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", text: "フォトスタジオで飾る", id: "seichi-viewer-frame", onclick: () => openStudioForPhoto(photo.photoId, spotStudioFields(photo.spotId, photo.date)) }),
    ),
    shareSlot,
    h(
      "div",
      { class: "seichi-inline-actions" },
      h("button", { class: "seichi-text-button", type: "button", text: personal ? "撮影日・メモを直す" : "日付・メモを直す", id: "seichi-viewer-edit", onclick: () => showEdit() }),
      fileButton("写真を入れ替える", {
        className: "seichi-text-button",
        id: "seichi-viewer-replace",
        onFile: async (file) => {
          status.hidden = false;
          status.className = "seichi-inline-message";
          status.textContent = "写真を入れ替えています…";
          try {
            const images = await processPhotoFile(file);
            await (await photoStore()).replaceImage(photo.photoId, images);
            renderTop();
          } catch (error) {
            status.className = "seichi-inline-message is-warn";
            status.textContent = error?.name === "SeichiPhotoStoreError" ? photoStoreErrorText(error) : photoErrorText(error);
          }
        },
      }),
      h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", text: "削除", id: "seichi-viewer-delete", onclick: () => showDeleteConfirm() }),
    ),
    editSlot,
    status,
  );

  function showEdit() {
    editSlot.replaceChildren();
    const date = h("input", { type: "date", class: "seichi-input seichi-input--date", value: photo.date, max: todayInJapan(), "aria-label": personal ? "撮影日" : "訪問日" });
    const memo = h("textarea", { class: "seichi-textarea", rows: "2", maxlength: String(PHOTO_MEMO_MAX_LENGTH), "aria-label": "メモ" });
    memo.value = photo.memo;
    put(
      editSlot,
      date,
      memo,
      h(
        "div",
        { class: "seichi-inline-actions" },
        h("button", {
          class: "seichi-button seichi-button--small",
          type: "button",
          text: "保存",
          onclick: async () => {
            try {
              await (await photoStore()).update(photo.photoId, { date: date.value, memo: memo.value });
              renderTop();
            } catch (error) {
              status.hidden = false;
              status.className = "seichi-inline-message is-warn";
              status.textContent = photoStoreErrorText(error);
            }
          },
        }),
        h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => editSlot.replaceChildren() }),
      ),
    );
  }

  function showDeleteConfirm() {
    ui.ctx.playClickSound?.();
    editSlot.replaceChildren(
      h(
        "div",
        { class: "seichi-delete-confirm", role: "group", "aria-label": "写真の削除の確認" },
        h("p", { class: "seichi-visit-confirm", text: "この写真を削除しますか？（元に戻せません。バックアップのファイルに入っていれば、復元できます）" }),
        // 【v438】フォトスタジオの作品は別に保存しているので、ここで消しても残る（別のアルバムの写真が知らないうちに消えない）
        h("p", { class: "seichi-note", text: "フォトスタジオで作った作品（思い出アルバム）は、この写真を消しても残ります。" }),
        h(
          "div",
          { class: "seichi-inline-actions" },
          h("button", {
            class: "seichi-button seichi-button--small seichi-button--danger",
            type: "button",
            text: "削除する",
            id: "seichi-viewer-delete-confirm",
            onclick: async () => {
              try {
                await (await photoStore()).remove(photo.photoId);
                ui.stack.pop();
                if (ui.stack.length === 0) {
                  ui.ctx.navigate(ui.from || "seichi");
                  return;
                }
                renderTop();
              } catch (error) {
                status.hidden = false;
                status.className = "seichi-inline-message is-warn";
                status.textContent = photoStoreErrorText(error);
              }
            },
          }),
          h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => editSlot.replaceChildren() }),
        ),
      ),
    );
  }
}

// ======================================================================
// バックアップ・復元
// ======================================================================

async function renderBackup() {
  const token = ui.renderToken;
  const content = ui.ctx.elements.content;
  const loading = h("p", { class: "seichi-note", text: "読み込んでいます…" });
  put(content, loading);
  let store;
  let photos;
  try {
    store = await photoStore();
    photos = await store.list();
  } catch {
    photos = null;
  }
  if (!stillCurrent(token)) return;
  loading.remove();
  let records = ui.seichiStore.snapshot();
  let photoBytes = (photos ?? []).reduce((sum, photo) => sum + (photo.size || 0), 0);
  put(
    content,
    h(
      "div",
      { class: "seichi-backup-intro", id: "seichi-backup-intro" },
      h("p", { class: "seichi-backup-intro-title", text: "バックアップは、写真と記録を「ファイル」にして守るためのものです" }),
      h(
        "ul",
        { class: "seichi-backup-intro-list" },
        h("li", {}, h("b", { text: "入るもの：" }), "行きたい場所・行った記録・巡礼ルート・自分だけの記録（写真だけの記録・自分だけの聖地）・新しい聖地の候補・写真（写真は入れないこともできます）"),
        h("li", {}, h("b", { text: "保存先：" }), "この端末のファイル（iPhone は「ファイル」アプリ）。サーバーには送りません"),
        h("li", {}, h("b", { text: "別のもの：" }), "アプリのバックアップ（Firebase）とは別です"),
        h("li", {}, h("b", { text: "復元：" }), "今の写真・記録は消えません（無いものを足すだけ）"),
        h("li", {}, h("b", { text: "注意：" }), "写真・メモが入るので、ほかの人には送らないでください"),
      ),
      h("p", { class: "seichi-note", text: "写真をアルバムに保存するだけなら、バックアップは要りません。機種変更の前や、ブラウザのデータを消す前に使ってください。" }),
    ),
  );

  // ---- 書き出す ----
  const exportBox = h("section", { class: "seichi-spot-section", "aria-labelledby": "seichi-backup-export-title" }, h("h3", { class: "seichi-section-title", id: "seichi-backup-export-title", text: "ファイルに保存する" }));
  const includePhotos = h("input", { type: "checkbox", id: "seichi-backup-include-photos", checked: true });
  const summary = h("p", { class: "seichi-share-meta", id: "seichi-backup-summary" });
  const updateSummary = () => {
    const photoPart = includePhotos.checked ? `・写真 ${(photos ?? []).length}枚` : "（写真は入れない）";
    const size = 2000 + JSON.stringify(records).length + (includePhotos.checked ? Math.round(photoBytes * 1.34) : 0);
    summary.textContent = `入るもの：訪問の記録 ${records.visits.length}件・行きたい場所 ${Object.keys(records.wish).length}か所・巡礼ルート ${records.routes.length}件・自分だけの記録 ${ui.personalStore.count()}件${loadCandidates().length > 0 ? `・新しい聖地の候補 ${loadCandidates().length}件` : ""}${backupRunOfRecords(records) ? "・巡礼中の進み具合" : ""}${photoPart}（${formatBytes(size)}）`;
  };
  includePhotos.addEventListener("change", updateSummary);
  updateSummary();
  // 復元したあと：入るものの数を新しくする（この画面を開き直さなくてよいように）
  ui.refreshBackupSummary = async () => {
    try {
      photos = await (await photoStore()).list();
    } catch {
      return;
    }
    records = ui.seichiStore.snapshot();
    photoBytes = photos.reduce((sum, photo) => sum + (photo.size || 0), 0);
    if (summary.isConnected) updateSummary();
  };
  const exportStatus = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-backup-export-status" });
  const exportResult = h("div", { class: "seichi-inline-actions", id: "seichi-backup-export-result" });
  const makeButton = h("button", {
    class: "seichi-button",
    type: "button",
    id: "seichi-backup-make",
    text: "バックアップのファイルを作る",
    onclick: async () => {
      ui.ctx.playClickSound?.();
      makeButton.disabled = true;
      exportResult.replaceChildren();
      exportStatus.hidden = false;
      exportStatus.className = "seichi-inline-message";
      exportStatus.textContent = "ファイルを作っています…";
      try {
        const list = includePhotos.checked ? await (await photoStore()).list() : [];
        const built = await buildBackupBlob({
          records: ui.seichiStore.snapshot(),
          personal: ui.personalStore.snapshot(), // 【v438】自分だけの記録
          candidates: loadCandidates(), // 【v452 backup】新しい聖地の候補（前はどのバックアップにも入らなかった）
          plannerRun: loadPlannerRun(storageRef()), // 【v471 resume】巡礼中の進み具合（そのプランがルートにあるときだけ入る）
          photos: list,
          onProgress: (done, total) => {
            exportStatus.textContent = `ファイルを作っています…（写真 ${done}／${total}）`;
          },
        });
        const name = backupFileName();
        const file = typeof File === "function" ? new File([built.blob], name, { type: "application/json" }) : built.blob;
        const nav = ui.ctx.navigatorRef ?? navigator;
        exportStatus.className = "seichi-inline-message is-ok";
        exportStatus.textContent = `ファイルを作りました（${name}・${formatBytes(built.blob.size)}・写真 ${built.photoCount}枚）。下のボタンで保存してください。`;
        const canShare = typeof nav?.share === "function" && (() => {
          try {
            return nav.canShare?.({ files: [file] }) === true;
          } catch {
            return false;
          }
        })();
        put(
          exportResult,
          canShare
            ? h("button", {
                class: "seichi-button",
                type: "button",
                text: "ファイルに保存・送る",
                id: "seichi-backup-share",
                onclick: async () => {
                  try {
                    await nav.share({ files: [file] });
                    import("./backupRecord.js").then((record) => record.recordBackupExport("seichi")).catch(() => {}); // 【v442】書き出した日時だけを覚える
                    exportStatus.textContent = "保存の画面を開きました。iPhone では「ファイルに保存」を選ぶと、ファイル アプリに残せます。";
                  } catch (error) {
                    exportStatus.textContent = error?.name === "AbortError" ? "保存をやめました。" : "保存の画面を開けませんでした。［ダウンロードする］をお試しください。";
                  }
                },
              })
            : null,
          h("button", {
            class: canShare ? "seichi-button seichi-button--ghost" : "seichi-button",
            type: "button",
            text: "ダウンロードする",
            id: "seichi-backup-download",
            onclick: () => {
              downloadBlob(built.blob, name);
              import("./backupRecord.js").then((record) => record.recordBackupExport("seichi")).catch(() => {}); // 【v442】書き出した日時だけを覚える
              // 【v452 backup】ダウンロードを「始めた」ことだけを言う（保存できたかは、このアプリからは確かめられない）
              exportStatus.textContent = "ダウンロードを始めました。ブラウザのダウンロードの場所に、ファイルがあるか確かめてください。";
            },
          }),
        );
      } catch (error) {
        exportStatus.className = "seichi-inline-message is-warn";
        exportStatus.textContent = "ファイルを作れませんでした（メモリー・容量が足りない可能性があります）。写真を入れずに作るか、ほかのアプリを閉じてからお試しください。";
        console.error("[聖地巡礼] バックアップを作れませんでした", error);
      } finally {
        makeButton.disabled = false;
      }
    },
  });
  put(
    exportBox,
    summary,
    h("label", { class: "seichi-check", for: includePhotos.id }, includePhotos, h("span", { text: "写真を入れる（入れないと、ファイルが小さくなります）" })),
    h("p", { class: "seichi-notice seichi-notice--warn", text: "このファイルには、写真・メモ・訪問日が入ります。ほかの人に送らないでください（自分の保存用です）。" }),
    makeButton,
    exportStatus,
    exportResult,
  );
  put(content, exportBox);

  // ---- 戻す ----
  const restoreBox = h("section", { class: "seichi-spot-section", "aria-labelledby": "seichi-backup-restore-title" }, h("h3", { class: "seichi-section-title", id: "seichi-backup-restore-title", text: "ファイルから戻す（復元）" }));
  const restoreSlot = h("div", { class: "seichi-backup-restore", id: "seichi-backup-restore-slot" });
  put(
    restoreBox,
    h("p", { class: "seichi-note", text: "今の記録・写真は消えません。ファイルの中で、この端末にまだ無い記録・写真だけを足します（同じものは今の端末の方を残します）。" }),
    fileButton("バックアップのファイルを選ぶ", { accept: "application/json,.json", className: "seichi-button seichi-button--ghost", id: "seichi-backup-file", onFile: (file) => showRestorePreview(restoreSlot, file) }),
    restoreSlot,
  );
  put(content, restoreBox);
  if (photos === null) put(content, h("p", { class: "seichi-notice seichi-notice--warn", text: "アルバムを読み込めなかったため、写真の数は分かりません。" }));
}

// バックアップを作った日（日本時間）。読めなければ ""
function exportedDateText(iso) {
  const time = Date.parse(iso ?? "");
  return Number.isFinite(time) ? formatDate(todayInJapan(new Date(time))) : "";
}

async function showRestorePreview(slot, file) {
  ui.ctx.playClickSound?.();
  slot.replaceChildren(h("p", { class: "seichi-inline-message", role: "status", text: "ファイルを確かめています…" }));
  let preview;
  let store;
  try {
    store = await photoStore();
    const existing = new Set((await store.list()).map((photo) => photo.photoId));
    preview = await previewBackupFile(file, { seichiStore: ui.seichiStore, personalStore: ui.personalStore, existingPhotoIds: existing, existingCandidateIds: new Set(loadCandidates().map((candidate) => candidate.candidateId)) });
  } catch (error) {
    slot.replaceChildren(h("p", { class: "seichi-inline-message is-warn", id: "seichi-backup-restore-error", text: backupErrorText(error) }));
    return;
  }
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-backup-restore-status" });
  const go = h("button", {
    class: "seichi-button",
    type: "button",
    text: "復元する（足すだけ）",
    id: "seichi-backup-restore-go",
    onclick: async () => {
      ui.ctx.playClickSound?.();
      go.disabled = true;
      status.hidden = false;
      status.className = "seichi-inline-message";
      status.textContent = "復元しています…";
      try {
        const result = await restoreBackupFile(file, {
          seichiStore: ui.seichiStore,
          personalStore: ui.personalStore, // 【v438】自分だけの記録も足す（上書きしない）
          candidateStore: { load: () => loadCandidates(), save: (list) => saveCandidates(list) }, // 【v452 backup】新しい聖地の候補も足す
          plannerRunStorage: storageRef(), // 【v471 resume】巡礼中の進み具合（この端末に無いときだけ）
          photoStore: store,
          makeImages: (blob) => processPhotoFile(blob),
          onProgress: (done, total) => {
            status.textContent = `復元しています…（写真 ${done}／${total}）`;
          },
        });
        const added = result.records.added;
        const lines = [
          `訪問の記録を ${added.visits}件・行きたい場所を ${added.wish}か所・ルートを ${added.routes}件・自分だけの記録を ${result.personal?.added ?? 0}件・写真を ${result.photos.added}枚 足しました。`,
          result.candidates?.added > 0 ? `新しい聖地の候補を ${result.candidates.added}件 足しました。` : "",
          result.plannerRun?.restored ? "巡礼中の進み具合を戻しました（聖地巡礼のトップの「巡礼の途中のプラン」から続けられます）。" : result.plannerRun?.skipped === "exists" ? "巡礼中の進み具合は、この端末の今の方を残しました。" : "",
          result.records.skipped.visits + result.records.skipped.routes + result.photos.skipped > 0 ? `同じものがすでにあったため、今の端末の方を残しました（訪問の記録 ${result.records.skipped.visits}件・ルート ${result.records.skipped.routes}件・写真 ${result.photos.skipped}枚）。` : "",
          result.photos.failed > 0 ? `読めなかった写真が ${result.photos.failed}枚ありました（飛ばしました）。` : "",
          result.photos.stopped ? "途中で保存できる容量（または枚数）が足りなくなったため、そこで止めました。今ある写真は消えていません。" : "",
          result.records.saved === false || result.personal?.saved === false || result.candidates?.saved === false ? "記録をこの端末に保存できませんでした（容量がいっぱいなど）。" : "",
        ].filter(Boolean);
        status.className = result.photos.stopped || result.records.saved === false ? "seichi-inline-message is-warn" : "seichi-inline-message is-ok";
        status.textContent = lines.join("");
        ui.refreshBackupSummary?.();
      } catch (error) {
        status.className = "seichi-inline-message is-warn";
        status.textContent = error?.name === "SeichiBackupError" ? backupErrorText(error) : "復元できませんでした。今の記録・写真は消えていません。";
        go.disabled = false;
      }
    },
  });
  slot.replaceChildren(
    h(
      "div",
      { class: "seichi-share-confirm", role: "group", "aria-label": "復元する内容の確認" },
      h("p", { class: "seichi-share-heading", text: "復元する内容を確かめてください" }),
      h(
        "ul",
        { class: "seichi-cautions", id: "seichi-backup-preview" },
        exportedDateText(preview.exportedAt) ? h("li", { text: `ファイルを作った日：${exportedDateText(preview.exportedAt)}` }) : null,
        h("li", { text: `訪問の記録 ${preview.visits}件（この端末に同じ記録 ${preview.duplicateVisits}件）` }),
        h("li", { text: `行きたい場所 ${preview.wish}か所・巡礼ルート ${preview.routes}件（同じルート ${preview.duplicateRoutes}件）` }),
        preview.memories > 0 ? h("li", { text: `自分だけの記録 ${preview.memories}件（この端末に同じ記録 ${preview.duplicateMemories}件）` }) : null,
        preview.candidates > 0 ? h("li", { id: "seichi-backup-preview-candidates", text: `新しい聖地の候補 ${preview.candidates}件（この端末に同じ候補 ${preview.duplicateCandidates}件）` }) : null,
        preview.plannerRun ? h("li", { id: "seichi-backup-preview-run", text: "巡礼中の進み具合（この端末に巡礼の途中のプランが無いときだけ戻します）" }) : null,
        h("li", { text: `写真 ${preview.photos}枚（この端末に同じ写真 ${preview.duplicatePhotos}枚）` }),
        preview.invalidPhotos > 0 ? h("li", { text: `形が正しくない写真 ${preview.invalidPhotos}枚（足しません）` }) : null,
      ),
      h("p", { class: "seichi-note", text: "復元しても、今の記録・写真は消えません・書き換えません。同じものは今の端末の方を残します。" }),
      h("div", { class: "seichi-inline-actions" }, go, h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => slot.replaceChildren() })),
      status,
    ),
  );
}

// テスト用：今の状態
// ---- 【2026-12-03 フォトスタジオ】フレームで飾る ----
// 共通の部品（js/photoFrameEditor.js・js/photoExport.js・js/photoStudioStore.js）を開いたときだけ読み込む。
// 書き出し・共有・フォトスタジオのアルバムに入れるのは「自分の写真だけ（フレーム付き）」。
// 参考の場面（refBlob）は、左右に並べたプレビューを画面で見せるだけ（書き出し・保存・共有・合成した画像には入れない）。
// 聖地巡礼の写真（equalLoveSeichiPhotos）は読むだけで、書き換えない。
function clearFrameSession() {
  const session = ui.frame;
  if (!session) return;
  session.editor?.destroy();
  session.decoded?.release?.();
  session.refDecoded?.release?.();
  ui.frame = null;
}

function showFrameLeaveConfirm() {
  const content = ui.ctx.elements.content;
  content.querySelector(".ps-confirm-layer")?.remove();
  const layer = h(
    "div",
    { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", "aria-labelledby": "seichi-frame-leave-title", id: "seichi-frame-leave" },
    h(
      "div",
      { class: "ps-confirm" },
      h("p", { class: "ps-confirm-title", id: "seichi-frame-leave-title", text: "飾りを保存していません" }),
      h("p", { class: "ps-confirm-text", text: "戻ると、いまのフレームの設定は消えます（聖地巡礼の写真はそのままです）。" }),
      h(
        "div",
        { class: "ps-confirm-buttons" },
        h("button", { type: "button", class: "ps-button", id: "seichi-frame-stay", text: "編集を続ける", onclick: () => layer.remove() }),
        h("button", {
          type: "button",
          class: "ps-button ps-button--ghost",
          id: "seichi-frame-discard",
          text: "保存せずに戻る",
          onclick: () => {
            layer.remove();
            goBackInSeichiPhoto({ force: true });
          },
        }),
      ),
    ),
  );
  content.append(layer);
}

async function renderFrameMode(args = {}) {
  const content = ui.ctx.elements.content;
  const token = ui.renderToken;
  put(content, h("p", { class: "seichi-inline-message", role: "status", text: "フレームの編集を準備しています…" }));
  let modules;
  let decoded;
  let refDecoded = null;
  try {
    modules = await Promise.all([import("./photoFrameEditor.js"), import("./photoExport.js"), import("./photoFrameRender.js")]);
    decoded = await decodeImage(new File([args.blob], "photo.jpg", { type: "image/jpeg" }));
    if (args.refBlob) {
      try {
        refDecoded = await decodeImage(new File([args.refBlob], "ref.jpg", { type: args.refBlob.type || "image/jpeg" }));
      } catch {
        refDecoded = null; // 参考の場面が読めなくても、自分の写真は飾れる
      }
    }
  } catch (error) {
    if (!stillCurrent(token)) return;
    content.replaceChildren(h("p", { class: "seichi-inline-message is-error", text: error?.code ? photoErrorText(error) : "フレームの機能を読み込めませんでした。通信できる所で開き直してください。" }));
    return;
  }
  if (!stillCurrent(token)) {
    decoded.release?.();
    refDecoded?.release?.();
    return;
  }
  const [{ createFrameEditor }, { createExportPanel, canShareImages }, { renderFrameThumb }] = modules;
  clearFrameSession();
  const spot = spotOf(args.spotId);
  const message = h("div", { class: "ps-message-slot", id: "seichi-frame-message", role: "status", "aria-live": "polite" });
  const panelSlot = h("div", { class: "ps-panel-slot", id: "seichi-frame-panel" });
  let editor = null;
  const openPanel = (intent) => {
    const panel = createExportPanel({ intent, idPrefix: "seichi-frame-export", getImage: (format) => editor.exportImage(format), onClose: () => panelSlot.replaceChildren() });
    panelSlot.replaceChildren(panel.element);
  };
  const saveStudio = h("button", { type: "button", class: "ps-button", id: "seichi-frame-save-studio", text: "思い出アルバムに保存" });
  const actions = h(
    "div",
    { class: "ps-actions" },
    h("p", { class: "seichi-note", text: refDecoded ? "書き出し・共有・保存は「自分の写真だけ（フレーム付き）」です。" : "聖地巡礼の写真はそのままです。飾った写真は別に保存・書き出しできます。" }),
    saveStudio,
    h(
      "div",
      { class: "ps-actions-sub" },
      h("button", { type: "button", class: "ps-button ps-button--ghost", id: "seichi-frame-export", text: "スマホに保存", "aria-label": "スマホに保存（写真アプリ・ファイルへ）", onclick: () => openPanel("export") }),
      canShareImages() ? h("button", { type: "button", class: "ps-button ps-button--ghost", id: "seichi-frame-share", text: "共有する", onclick: () => openPanel("share") }) : null,
    ),
  );
  editor = createFrameEditor(
    { source: decoded.source, width: decoded.width, height: decoded.height },
    {
      idPrefix: "seichi-frame",
      companion: refDecoded ? { source: refDecoded.source, width: refDecoded.width, height: refDecoded.height } : null,
      actions: [actions, message, panelSlot],
    },
  );
  // 文字の初めの値：スポットの名前（文字は出さない設定のまま。［もっと調整］の「文字を入れる」で出せる）
  if (spot?.name) {
    const first = editor.getSettings();
    editor.setSettings({ ...first, text: { ...first.text, sub: String(spot.name).slice(0, 40) } });
  }
  editor.markSaved();
  ui.frame = { editor, decoded, refDecoded };
  saveStudio.addEventListener("click", async () => {
    saveStudio.disabled = true;
    message.replaceChildren(h("p", { class: "ps-status", text: "保存しています…" }));
    let storeModule = null;
    try {
      storeModule = await import("./photoStudioStore.js");
      const studio = await storeModule.getSharedPhotoStudioStore();
      const settings = editor.getSettings();
      const thumb = await renderFrameThumb({ source: decoded.source, width: decoded.width, height: decoded.height }, settings);
      const photoThumb = args.thumb instanceof Blob ? args.thumb : thumb.blob;
      await studio.addWork(
        { kind: "frame", settings, title: spot?.name ? String(spot.name).slice(0, 40) : "聖地巡礼", date: settings.text.date, albumId: "seichi", seichiSpotId: args.spotId ?? "" },
        [{ blob: args.blob, thumb: photoThumb, width: decoded.width, height: decoded.height, hash: await storeModule.hashBlob(args.blob), source: "seichi" }],
        thumb,
      );
      editor.markSaved();
      message.replaceChildren(h("p", { class: "ps-status is-ok", id: "seichi-frame-saved", text: "✓ 思い出アルバムの「聖地巡礼」に保存しました（この端末のアプリの中）。スマホの写真アプリにはまだ入っていません（入れたいときは［スマホに保存］）。聖地巡礼の写真はそのままです。" }));
    } catch (error) {
      message.replaceChildren(h("p", { class: "ps-status is-error", text: storeModule ? storeModule.studioStoreErrorText(error) : "フォトスタジオを読み込めませんでした。" }));
    }
    saveStudio.disabled = false;
    // 【v438 UX 直し I-09】結果（成功・失敗）を、押した直後に見える所へ（前はボタンの下に小さく出るだけで、画面の外のことがあった）
    message.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  });
  content.replaceChildren(...[spot ? spotHeader(spot, args.spotId) : null, editor.element].filter(Boolean));
}

export function getSeichiPhotoUiStateForTest() {
  return {
    mode: ui.stack.at(-1)?.mode ?? null,
    stackDepth: ui.stack.length,
    from: ui.from,
    compare: ui.compare
      ? { free: ui.compare.free, memoryId: ui.compare.memoryId, board: boardLayout(ui.compare), moreOpen: ui.compare.moreOpen, savedPhotoId: ui.compare.mine?.savedPhotoId ?? null, layout: ui.compare.layout, active: ui.compare.active, hasMine: Boolean(ui.compare.mine?.blob), hasRef: Boolean(ui.compare.ref?.blob), refSource: ui.compare.ref?.source ?? null, transforms: JSON.parse(JSON.stringify(ui.compare.transforms)), slider: ui.compare.slider, opacity: ui.compare.opacity }
      : null,
    urlCount: ui.urls.size,
  };
}
