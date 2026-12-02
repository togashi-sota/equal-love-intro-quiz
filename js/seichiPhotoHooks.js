// 聖地巡礼モードの「写真再現」「巡礼アルバム」へのつなぎ口（2026-12-03新設）。
//
// 写真再現（元の写真と自分の写真の比較）・巡礼アルバム（写真の端末内保存・バックアップ・復元）は、
// 別の担当があとで作る。この段階では「画面の入口」と「呼び出し方」だけを用意し、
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
// 訪問の記録（日付・メモ）は js/seichiStore.js の getSharedSeichiStore() から読む・書く（同じ記録を2つ持たない）。
// バックアップの復元で訪問の記録を戻すときは、store.mergeFrom(…)（上書きしない・重なりは今の端末の方を残す）。

let feature = null;
const listeners = new Set();

const FEATURE_KEYS = ["openCompare", "openAlbum", "countPhotos", "openBackup"];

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

// テスト用：登録を消す
export function resetSeichiPhotoFeatureForTest() {
  feature = null;
  listeners.clear();
}
