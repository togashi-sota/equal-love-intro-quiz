// 推しフォトスタジオの「試験中の機能」の切り替え（2026-12-06 v439 新設）。
// 動画を作る（フレーム付きの動画・推し活ストーリーの動画・写真と動画を混ぜたストーリー）は、端末ごとの差が大きく、
// iPhone の実機でまだ確かめていないため、ふつうの利用者には出さない。次のどちらかで、この端末だけに出す：
//   ・設定・データ管理 →［個別に読み込む（開発者・上級者向け）］の中の切り替え（ホーム画面に追加したアプリでも使える）
//   ・アプリの URL に ?studiolab=movie を付けて開く（?studiolab=off で消える）
//   ・【v441】?studiolab=movie-test：思い出ムービーの試験画面（js/movieLab.js）を開く
//     【v442】movie-test はその1回だけ開く（切り替えは入れたままにしない）。リンクを人から受け取って開いても、
//     ふだんのフォトスタジオに試験中の機能が出続けることはない。
//   ・【v442】アプリ本体と切り離した試験のページ movie-lab.html（MOVIE_LAB_PAGE）。切り替えを入れたときだけ、データ管理にリンクを出す
// 切り替えは localStorage の1つの値だけ。写真・動画・作品のデータには触れない（消しても作品は消えない）。
export const PHOTO_STUDIO_LAB_KEY = "photoStudioLab.movie";
export const MOVIE_LAB_PAGE = "movie-lab.html";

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

// 【v441】?studiolab=movie-test：思い出ムービーの試験画面（js/movieLab.js）を開く（【v442】切り替えは変えない・その1回だけ）
let openLabAfterStart = false;

// ?studiolab=movie ／ movie-test ／ off を読んで切り替え、URL から消す（ほかの URL の働きは変えない）。戻り値：切り替えたか
export function applyMovieLabUrlParam(loc = globalThis.location, hist = globalThis.history, storage = defaultStorage()) {
  if (!loc) return false;
  const params = new URLSearchParams(loc.search ?? "");
  const value = params.get("studiolab");
  if (value !== "movie" && value !== "movie-test" && value !== "off") return false;
  if (value !== "movie-test") setMovieLabEnabled(value === "movie", storage);
  openLabAfterStart = value === "movie-test";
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
// 【v441】切り替えが入っているときだけ［思い出ムービーの試験画面］（#movie-lab-open）を出す。押したときに js/movieLab.js を読む
export function openMovieLabScreen(load = () => import("./movieLab.js")) {
  return load().then((module) => module.openMovieLab());
}

export function initMovieLabToggle(doc = globalThis.document, storage = defaultStorage(), { load } = {}) {
  const input = doc?.getElementById?.("photo-studio-lab-toggle");
  if (!input) return null;
  const openButton = doc.getElementById("movie-lab-open");
  const pageLink = doc.getElementById("movie-lab-page-link");
  const sync = () => {
    if (openButton) openButton.hidden = !input.checked;
    if (pageLink) pageLink.hidden = !input.checked;
  };
  input.checked = isMovieLabEnabled(storage);
  sync();
  input.addEventListener("change", () => {
    setMovieLabEnabled(input.checked, storage);
    sync();
  });
  openButton?.addEventListener("click", () => openMovieLabScreen(load).catch(() => {}));
  if (openLabAfterStart) {
    openLabAfterStart = false;
    // 起動の画面（はじめの案内など）が落ち着いてから開く
    setTimeout(() => openMovieLabScreen(load).catch(() => {}), 1200);
  }
  return input;
}
