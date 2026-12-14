// 画像を読み込めなかったときに、ブラウザの壊れた画像の印（「？」など）を出さないための共通の部品（2026-12-15 v451 review 新設・本人の指示 §12）。
//
// 【何が起きていたか（事実）】収録曲一覧・＝LOVEについての MV サムネイル（js/youtubeThumbnail.js）は、読み込みに失敗したら
//   入れ物に hidden を付けて隠すつもりだったが、CSS の .track-mv-thumb { display: block } が hidden 属性より強く、隠れなかった。
//   そのため、画像が届かないと 16:9 の箱の中に壊れた画像の印が出ていた。
//   試験の環境（外への通信を止めている）では必ず起きる。本番でも、オフライン・電波が弱い・YouTube の画像が届かないときに起きる。
// 【YouTube の画像が消えたとき】動画が消える・非公開になると、img.youtube.com は 120×90 の灰色の「画像なし」の絵を返す
//   （エラーにならない）。hqdefault・mqdefault の本物は 480×360・320×180 なので、幅 120 以下なら「無い」と見なす。
// 【この部品がすること】
//   1. buildImageFallback：曲名と種類（「公式MV」など）が分かる、代わりの小さな表示を作る
//   2. isYoutubePlaceholderImage：YouTube の「画像なし」の絵かどうか
//   3. installImageErrorGuard：自分で代わりを用意していない画像も、失敗したら印を見せない（最後の守り。CSS で見えなくするだけ）

const FALLBACK_ICON_PATH = "M8 5v14l11-7Z"; // 再生の三角（動画・曲の画像の代わり）

// 曲名（title）と種類（kind。例：「公式MV」）を見せる代わりの表示。読み上げは title・kind をつなげた1つの文
export function buildImageFallback({ title = "", kind = "", doc = globalThis.document } = {}) {
  const box = doc.createElement("span");
  box.className = "image-fallback";
  const icon = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("class", "image-fallback-icon");
  icon.setAttribute("aria-hidden", "true");
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", FALLBACK_ICON_PATH);
  path.setAttribute("fill", "currentColor");
  icon.append(path);
  const text = doc.createElement("span");
  text.className = "image-fallback-text";
  if (title) {
    const titleElement = doc.createElement("span");
    titleElement.className = "image-fallback-title";
    titleElement.textContent = title;
    text.append(titleElement);
  }
  if (kind) {
    const kindElement = doc.createElement("span");
    kindElement.className = "image-fallback-kind";
    kindElement.textContent = kind;
    text.append(kindElement);
  }
  box.append(icon, text);
  return box;
}

// YouTube の「画像なし」の絵（120×90）か。読み込みが終わった img に使う
export function isYoutubePlaceholderImage(img) {
  if (!img || !/^https:\/\/(img\.youtube\.com|i\.ytimg\.com)\//.test(String(img.currentSrc || img.src || ""))) return false;
  return img.naturalWidth > 0 && img.naturalWidth <= 120 && img.naturalHeight <= 90;
}

// img が読み込めなかったら（または YouTube の「画像なし」の絵なら）onFail を1回だけ呼ぶ
export function watchImageFailure(img, onFail) {
  let done = false;
  const fail = () => {
    if (done) return;
    done = true;
    onFail();
  };
  img.addEventListener("error", fail, { once: true });
  img.addEventListener(
    "load",
    () => {
      if (isYoutubePlaceholderImage(img)) fail();
    },
    { once: true }
  );
}

// 最後の守り：ページの中の img が読み込めなかったら印を付け、CSS（css/reviewFlow.css）で見えなくする。
// 自分で代わりの表示に差し替える部品（聖地の写真・サムネイルなど）は、差し替えで img がページから外れるので何もしない。
// error は泡立たないので、捕まえる段階（capture）で見る。戻り値：やめる関数
export function installImageErrorGuard(root = globalThis.document) {
  if (!root?.addEventListener) return () => {};
  const onError = (event) => {
    const img = event.target;
    if (!img || img.tagName !== "IMG") return;
    const failedSrc = img.getAttribute("src");
    // ほかの部品の error の処理（差し替え・別の大きさの画像に替えて読み直す）が先に終わるよう、少し待ってから確かめる。
    // 読み直すために src が変わっていたら印を付けない
    setTimeout(() => {
      if (img.isConnected && img.getAttribute("src") === failedSrc) img.dataset.imageBroken = "true";
    }, 0);
  };
  // 同じ img があとで読み込めたら（src を替えた・電波が戻った）印を外す
  const onLoad = (event) => {
    const img = event.target;
    if (img?.tagName === "IMG" && img.dataset.imageBroken) delete img.dataset.imageBroken;
  };
  root.addEventListener("error", onError, true);
  root.addEventListener("load", onLoad, true);
  return () => {
    root.removeEventListener("error", onError, true);
    root.removeEventListener("load", onLoad, true);
  };
}
