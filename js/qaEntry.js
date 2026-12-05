// 質問AI の入口（2026-12-05 v438 軽さの見直しで新設）。main.js が起動時に読み込む小さなファイル。
//
// 【なぜこのファイルがあるか】
// 質問AI の画面（js/qaScreen.js）は、答えを探す仕組み（js/qaEngine.js と 50 個ほどの qa*.js・データ）を一緒に読む。
// 起動時に読む JS の約 2 割（gzip で約 550KB・55 ファイル）が質問AI の分だった。4G・5G の現地で開くとき、
// ホームが使えるようになるまでの時間をのばしていたので、［質問AIに聞く］を押したときに初めて読み込む（import()）。
// オフライン：ファイルは今までどおり Service Worker の事前保存（sw.js の一覧）に入っているので、電波が無くても開ける。
//
// 【読み込む順番】画面を先に移して「準備しています」を出す → 読み終えたら、今までと同じ initQaScreen → openQaScreen → focusQaInput。
// 読み込みに失敗したとき（電波が無く、まだこの端末に保存されていないなど）は、理由と［もう一度読み込む］を出す（白い画面のままにしない）。

let deps = null;
let loadPromise = null;
let loaded = null;
let opening = false;

// d：{ container, onOpenTarget(target), newsProvider()（質問AI の「最新情報」の読み口）, onScreenChange(listener), playClickSound(),
//   テスト用（省略すると本物）：loadModules（2つのモジュールを読む関数） }
export function initQaEntry(d) {
  deps = d;
  loadPromise = null;
  loaded = null;
  // 端末の「戻る・進む」などで、読み込む前に質問AI の画面が出たとき：読み込んで開く
  // （［質問AIに聞く］は画面を移したすぐ後に自分で開くので、少し待ってから、まだ誰も開いていないときだけ）
  d.onScreenChange?.((screenName) => {
    if (loaded || screenName !== "qa") return;
    setTimeout(() => {
      if (!loaded && !opening && document.body.dataset.screen === "qa") openQaFromEntry({ focus: false });
    }, 0);
  });
}

export function isQaLoaded() {
  return loaded !== null;
}

// 2つのモジュールを1回だけ読み込み、準備する（続けて2回押されても1回だけ）
export function loadQaModules() {
  if (loaded) return Promise.resolve(loaded);
  if (!loadPromise) {
    const load = deps.loadModules ?? (() => Promise.all([import("./qaScreen.js"), import("./qaNewsBridge.js")]));
    loadPromise = load()
      .then(([screen, bridge]) => {
        if (deps.newsProvider) bridge.setQaNewsProvider(deps.newsProvider);
        screen.initQaScreen({ container: deps.container }, { onOpenTarget: deps.onOpenTarget });
        loaded = { screen, bridge };
        return loaded;
      })
      .catch((error) => {
        loadPromise = null; // 次に押したとき、もう一度読み込む
        throw error;
      });
  }
  return loadPromise;
}

// 画面を開く（main.js の［質問AIに聞く］から。画面の切り替えは main.js が先に行う）。
// options.question：その質問で答える（今の openQaScreen と同じ）。focus：入力欄にカーソルを置く
export async function openQaFromEntry({ question, focus = true } = {}) {
  if (!deps) return false;
  if (!loaded) showLoading();
  opening = true;
  try {
    const { screen } = await loadQaModules();
    screen.openQaScreen(typeof question === "string" ? { question } : {});
    if (focus && document.body.dataset.screen === "qa") screen.focusQaInput();
    return true;
  } catch (error) {
    console.warn("[質問AI] 読み込めませんでした", error);
    showLoadError(() => openQaFromEntry({ question, focus }));
    return false;
  } finally {
    opening = false;
  }
}

// ---- 読み込み中・失敗の表示（決まった文だけ） ----
function showLoading() {
  const box = deps.container;
  if (!box) return;
  const p = document.createElement("p");
  p.className = "qa-loading";
  p.setAttribute("role", "status");
  p.textContent = "質問AIを準備しています…";
  box.replaceChildren(p);
}

function showLoadError(retry) {
  const box = deps.container;
  if (!box) return;
  const p = document.createElement("p");
  p.className = "qa-load-error";
  p.setAttribute("role", "alert");
  p.textContent = "質問AIを読み込めませんでした。電波のよい所で、もう一度試してください（一度開けば、次からは電波が無くても使えます）。";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "qa-load-retry";
  button.textContent = "もう一度読み込む";
  button.addEventListener("click", () => {
    deps.playClickSound?.();
    retry();
  });
  box.replaceChildren(p, button);
}

// テスト用：状態を最初に戻す
export function resetQaEntryForTest() {
  deps = null;
  loadPromise = null;
  loaded = null;
  opening = false;
}
