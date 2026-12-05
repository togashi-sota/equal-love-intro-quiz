// 聖地巡礼モードの「写真再現・巡礼アルバム・バックアップ」の入口（2026-12-03新設・第2段階）。main.js が起動時に読み込む小さなファイル。
//
// iPhone で軽くするため、写真の仕組み（画面・IndexedDB・画像の処理・バックアップ・共有）は、本人が開いたときに初めて読み込む
// （import()。js/seichiPhotoScreen.js とその仲間）。起動時に読むのはこのファイルだけ。
// 詳細の「この場所の自分の写真：N枚」も、写真を1枚も保存したことが無い端末では、写真の仕組みを読み込まずに 0 を返す
// （保存したときに localStorage へ「写真がある」の印〈js/seichiPhotoStore.js の PHOTO_PRESENCE_KEY〉を書く）。
//
// つなぎ口（js/seichiPhotoHooks.js）に openCompare・openAlbum・countPhotos・openBackup を登録する。
import { registerSeichiPhotoFeature } from "./seichiPhotoHooks.js";

// js/seichiPhotoStore.js と同じ値（そのファイルを起動時に読まないため、ここにも書く。テストで同じことを確かめる）
export const PHOTO_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";

let context = null;
let screenModulePromise = null;
let screenModule = null;

// ctx：{ elements: { screen, content, title, backButton }, navigate, playClickSound, playBackSound, onScreenChange,
//   getSpot(spotId) → スポットのまとめ（js/seichiScreen.js の getSeichiSpotSummary）, openSpot(spotId),
//   テスト用（省略すると本物）：seichiStore, photoStore, navigatorRef, storage, loadScreen（画面のモジュールを読む関数） }
export function initSeichiPhotoEntry(ctx) {
  context = ctx;
  screenModulePromise = null;
  screenModule = null;
  ctx.elements?.backButton?.addEventListener("click", () => {
    if (screenModule) screenModule.goBackInSeichiPhoto();
    else {
      // 写真の画面を読み込めなかったとき：開いた画面へ戻る
      ctx.playBackSound?.();
      ctx.navigate(context?.returnScreenOnError ?? "seichi");
    }
  });
  registerSeichiPhotoFeature({
    openCompare: (args) => openPhotoMode("compare", args),
    openAlbum: (args) => openPhotoMode("album", args),
    openBackup: () => openPhotoMode("backup", {}),
    countPhotos: (spotId) => countSeichiPhotos(spotId),
    // 【2026-12-03 UX v2】写真を撮る・保存する（比べる〈写真再現〉とは別の、保存だけの流れ）と、全部の枚数
    openSave: (args) => openPhotoMode("save", args),
    countAllPhotos: () => countSeichiPhotos(null),
    listRecentPhotos: (limit) => listRecentSeichiPhotos(limit),
    // 【2026-12-05 v438】自分だけの記録（写真だけ残す・自由に比べる・自分だけの聖地・1件の詳細・その日の写真）
    openMemory: (mode, args) => openMemoryMode(mode, args),
  });
}

// 【v438】ほかの画面（マイ巡礼・聖地巡礼のホームの「思い出を残す」）から開ける写真の画面の段
export const MEMORY_ENTRY_MODES = new Set(["memory-start", "memory-photo", "memory-new", "memory", "compare", "album"]);

// 自分だけの記録の画面を開く。compare は「自由に比べる」（登録済みの聖地を選ばない）、album は「その日の写真」だけ
export function openMemoryMode(mode, args = {}) {
  if (!MEMORY_ENTRY_MODES.has(mode)) return Promise.resolve(false);
  if (mode === "compare") return openPhotoMode("compare", { free: true, memoryId: args?.memoryId ?? null });
  if (mode === "album") return openPhotoMode("album", { spotId: null, date: args?.date ?? null });
  return openPhotoMode(mode, args ?? {});
}

function loadScreenModule() {
  if (!screenModulePromise) {
    const load = context.loadScreen ?? (() => import("./seichiPhotoScreen.js"));
    screenModulePromise = load()
      .then((module) => {
        module.initSeichiPhotoScreen(context);
        screenModule = module;
        return module;
      })
      .catch((error) => {
        screenModulePromise = null; // 次に押したとき、もう一度読み込む
        throw error;
      });
  }
  return screenModulePromise;
}

// 写真の画面を開く（mode：compare ／ album ／ backup）。開いた画面を、［戻る］の行き先として覚える
export async function openPhotoMode(mode, args = {}) {
  if (!context) return false;
  const from = document.body.dataset.screen || "seichi";
  context.playClickSound?.();
  try {
    const module = await loadScreenModule();
    module.openSeichiPhoto(mode, args, { from });
    return true;
  } catch (error) {
    console.error("[聖地巡礼] 写真の機能を読み込めませんでした", error);
    showLoadError(from);
    return false;
  }
}

// 読み込めなかったとき（通信できない・アプリの更新の途中など）：写真の画面に案内だけを出す
function showLoadError(from) {
  const { content, title } = context.elements ?? {};
  if (title) title.textContent = "写真";
  if (content) {
    content.replaceChildren();
    const message = document.createElement("p");
    message.className = "seichi-notice seichi-notice--warn";
    message.textContent = "写真の機能を読み込めませんでした。通信できる所で、もう一度開いてください（保存した写真・記録は消えていません）。";
    content.append(message);
  }
  context.navigate("seichiPhoto");
  if (!screenModule) context.returnScreenOnError = from;
}

function readPresence() {
  try {
    const storage = context?.storage ?? globalThis.localStorage;
    return storage?.getItem(PHOTO_PRESENCE_KEY) === "1";
  } catch {
    return true; // 分からないときは数える
  }
}

// 【2026-12-03 UX v2】新しい写真（一覧用の小さな画像だけ）。写真を保存したことが無い端末では、写真の仕組みを読み込まずに空
export async function listRecentSeichiPhotos(limit = 4) {
  if (!readPresence()) return [];
  try {
    const store = context?.photoStore ?? (await (await import("./seichiPhotoStore.js")).getSharedSeichiPhotoStore());
    const list = await store.list();
    // 【v438】memoryId：自分だけの記録の写真（spotId は null か、関連付けた公開の聖地）
    return list.slice(0, Math.max(0, limit)).map((photo) => ({ photoId: photo.photoId, spotId: photo.spotId, memoryId: photo.memoryId ?? null, date: photo.date, thumb: photo.thumb ?? null }));
  } catch {
    return [];
  }
}

// そのスポットの自分の写真の枚数（写真を保存したことが無い端末では、写真の仕組みを読み込まずに 0）。spotId が null なら全部の枚数
export async function countSeichiPhotos(spotId) {
  if (!readPresence()) return 0;
  try {
    const store = context?.photoStore ?? (await (await import("./seichiPhotoStore.js")).getSharedSeichiPhotoStore());
    if (spotId === null || spotId === undefined) return typeof store.countAll === "function" ? await store.countAll() : 0;
    return await store.count(spotId);
  } catch {
    return 0;
  }
}
