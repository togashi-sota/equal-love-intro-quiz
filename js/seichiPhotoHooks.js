// 聖地巡礼モードの「写真再現」「巡礼アルバム」へのつなぎ口（2026-12-03新設）。
//
// 写真再現（元の写真と自分の写真の比較）・巡礼アルバム（写真の端末内保存・バックアップ・復元）は、
// js/seichiPhotoEntry.js が main.js の初期化で登録する（2026-12-03 第2段階。中身は使うときだけ読み込む js/seichiPhotoScreen.js）。
// 何も登録されていない間は、入口を「準備中」と表示して押せないようにする（未実装のものを実装済みのように見せない）。
//
// 【次の担当へ：つなぎ方】
//   1. 新しいファイル（例：js/seichiPhotoCompare.js・js/seichiAlbum.js）を作り、読み込まれたときに
//      registerSeichiPhotoFeature({ ... }) を1回呼ぶ（下の「登録するもの」の形）。
//   2. js/main.js の聖地巡礼の初期化の近く（「聖地巡礼モード」の見出し）で、そのファイルを import する。
//      sw.js の APP_SHELL_FILES にも足す。
//   3. 聖地巡礼の画面（js/seichiScreen.js）は onSeichiPhotoFeatureChange で気づき、入口を押せるようにして描き直す。
//
// 登録するもの（使わないものは省略してよい。省略した入口は「準備中」のまま）：
//   openCompare({ spotId, spotName })  … 写真再現の画面を開く（スポットの詳細の［写真再現］から）
//   openAlbum({ spotId })              … 巡礼アルバムを開く（spotId が null ならアルバム全体。マイ巡礼・詳細から）
//   countPhotos(spotId) → Promise<number> … そのスポットの自分の写真の枚数（詳細の「写真 N 枚」。無ければ出さない）
//   openBackup()                       … 巡礼アルバムのバックアップ・復元の画面を開く（マイ巡礼から）
//   openSave({ spotId, spotName })     … 【2026-12-03 UX v2】写真を撮る・保存する（比べずに、そのままアルバムへ保存する流れ）
//   countAllPhotos() → Promise<number> … 【2026-12-03 UX v2】自分の写真の全部の枚数（モードのトップ・マイ巡礼の「写真 N」）
//   listRecentPhotos(limit) → Promise<[{ photoId, spotId, memoryId, date, thumb }]> … 【UX v2】新しい写真（マイ巡礼の巡礼アルバム・ふり返りに小さく並べる）
//   openMemory(mode, args)             … 【v438】自分だけの記録：memory-start（3つの入口）／memory-photo（{ files }：写真だけ残す）／memory-new（自分だけの聖地を登録）／
//                                         memory（{ memoryId }：1件の詳細）／compare（自由に比べる）／album（{ date }：その日の写真）
// 訪問の記録（日付・メモ）は js/seichiStore.js の getSharedSeichiStore() から読む・書く（同じ記録を2つ持たない）。
// バックアップの復元で訪問の記録を戻すときは、store.mergeFrom(…)（上書きしない・重なりは今の端末の方を残す）。

let feature = null;
const listeners = new Set();

const FEATURE_KEYS = ["openCompare", "openAlbum", "countPhotos", "openBackup", "openSave", "countAllPhotos", "listRecentPhotos", "openMemory"];

export function registerSeichiPhotoFeature(implementation) {
  const next = {};
  FEATURE_KEYS.forEach((key) => {
    if (typeof implementation?.[key] === "function") next[key] = implementation[key];
  });
  feature = Object.keys(next).length > 0 ? next : null;
  listeners.forEach((listener) => listener(feature));
}

export function getSeichiPhotoFeature() {
  return feature;
}

// その入口が使えるか（"openCompare" など）
export function hasSeichiPhotoFeature(key) {
  return typeof feature?.[key] === "function";
}

export function onSeichiPhotoFeatureChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// 【2026-12-03 写真の機能】写真が増えた・消えたことを知らせる（詳細の「この場所の自分の写真：N枚」・マイ巡礼を描き直すため）
const photoChangeListeners = new Set();
export function onSeichiPhotosChanged(listener) {
  photoChangeListeners.add(listener);
  return () => photoChangeListeners.delete(listener);
}
export function notifySeichiPhotosChanged() {
  photoChangeListeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error("[聖地巡礼] 写真の変化の知らせでエラー", error);
    }
  });
}

// テスト用：登録を消す
export function resetSeichiPhotoFeatureForTest() {
  feature = null;
  listeners.clear();
}
