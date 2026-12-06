// 推しフォトスタジオの「試験中の機能」の切り替え（2026-12-06 v439 新設）。
// 動画を作る（フレーム付きの動画・推し活ストーリーの動画・写真と動画を混ぜたストーリー）は、端末ごとの差が大きく、
// iPhone の実機でまだ確かめていないため、ふつうの利用者には出さない。次のどちらかで、この端末だけに出す：
//   ・設定・データ管理 →［個別に読み込む（開発者・上級者向け）］の中の切り替え（ホーム画面に追加したアプリでも使える）
//   ・アプリの URL に ?studiolab=movie を付けて開く（?studiolab=off で消える）
// 切り替えは localStorage の1つの値だけ。写真・動画・作品のデータには触れない（消しても作品は消えない）。
export const PHOTO_STUDIO_LAB_KEY = "photoStudioLab.movie";

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function isMovieLabEnabled(storage = defaultStorage()) {
  try {
    return storage?.getItem(PHOTO_STUDIO_LAB_KEY) === "on";
  } catch {
    return false;
  }
}

export function setMovieLabEnabled(enabled, storage = defaultStorage()) {
  try {
    if (enabled) storage?.setItem(PHOTO_STUDIO_LAB_KEY, "on");
    else storage?.removeItem(PHOTO_STUDIO_LAB_KEY);
  } catch {
    // 保存できない環境では何もしない（試験中の機能が出ないだけ）
  }
}

// ?studiolab=movie ／ ?studiolab=off を読んで切り替え、URL から消す（ほかの URL の働きは変えない）。戻り値：切り替えたか
export function applyMovieLabUrlParam(loc = globalThis.location, hist = globalThis.history, storage = defaultStorage()) {
  if (!loc) return false;
  const params = new URLSearchParams(loc.search ?? "");
  const value = params.get("studiolab");
  if (value !== "movie" && value !== "off") return false;
  setMovieLabEnabled(value === "movie", storage);
  params.delete("studiolab");
  const rest = params.toString();
  try {
    hist?.replaceState?.(null, "", `${loc.pathname}${rest ? `?${rest}` : ""}${loc.hash ?? ""}`);
  } catch {
    // URL を直せなくても、切り替えは済んでいる
  }
  return true;
}

// 設定・データ管理の切り替え（index.html の #photo-studio-lab-toggle）。無ければ何もしない
export function initMovieLabToggle(doc = globalThis.document, storage = defaultStorage()) {
  const input = doc?.getElementById?.("photo-studio-lab-toggle");
  if (!input) return null;
  input.checked = isMovieLabEnabled(storage);
  input.addEventListener("change", () => setMovieLabEnabled(input.checked, storage));
  return input;
}
