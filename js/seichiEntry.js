// 聖地巡礼モードの入口（2026-12-03・公開前の直し）。main.js が起動時に読み込む小さなファイル。
//
// 【なぜこのファイルがあるか】
// 聖地巡礼のデータ（js/data/seichiSpots.js・seichiAppearances.js。合わせて約 440KB）と画面のプログラムを、
// 前はアプリの起動時に読み込んでいた。ホームやイントロクイズだけを使う人には要らないので、iPhone で軽くするため、
// 本人が［聖地巡礼］を押したとき（または聖地の共有リンクで開いたとき）に初めて読み込む（import()）。
// 起動時に読むのは、このファイルと、ホームの札に出す件数だけのファイル（js/data/seichiSummary.js）。
//
// 【読み込む順番】
//   1. 画面（js/seichiScreen.js：データ・地図の部品・記録を一緒に読む）と、写真の入口（js/seichiPhotoEntry.js）と、
//      共有リンクの読み取り（js/seichiShare.js）を読み込む
//   2. initSeichiScreen → initSeichiPhotoEntry の順に準備する（前の main.js と同じ順番）
//   3. ホームから開いたときはトップを、共有リンクのときはその場所・ルートを開く
// 読み込みに失敗したとき（電波が無く、まだこの端末に保存されていないなど）は、画面に理由と［もう一度読み込む］を出す。
// 地図の画像（タイル）・位置情報は、ここでは一切取りに行かない（地図を開いたとき・本人がボタンを押したときだけ）。
import { SEICHI_SHOWN_SPOT_COUNT } from "./data/seichiSummary.js";

// 共有リンクの引数の名前（js/seichiShare.js の SEICHI_SHARE_PARAM と同じ値。起動時にそのファイルを読まないため、ここにも書く。テストで同じことを確かめる）
export const SEICHI_ENTRY_SHARE_PARAM = "seichi";

// 聖地巡礼の画面の名前（js/screens.js）
// 【v470】seichiPlanner：巡礼プランナー・新着聖地
const SEICHI_SCREEN_NAMES = new Set(["seichi", "seichiSpot", "seichiRoute", "seichiPhoto", "seichiPlanner"]);

let deps = null;
let loadPromise = null;
let modules = null;
let pendingShareHref = null;

// d：{
//   elements: { mainContainer, spotContainer, routeContainer, mainBackButton, spotBackButton, routeBackButton, homeLink, homeBadge },
//   photoElements: { screen, content, title, backButton },
//   navigate(screenName), playClickSound(), playBackSound(), onScreenChange(listener), appBaseUrl(),
//   テスト用（省略すると本物）：loadModules（3つのモジュールを読む関数）, location, history, currentScreen()
// }
export function initSeichiEntry(d) {
  deps = d;
  loadPromise = null;
  modules = null;
  pendingShareHref = null;

  // ホームの札：登録している場所の数（画面に出す確認済み・ファン調査の推定だけ）
  const badge = d.elements.homeBadge;
  if (badge) {
    badge.textContent = SEICHI_SHOWN_SPOT_COUNT > 0 ? `${SEICHI_SHOWN_SPOT_COUNT}か所` : "";
    badge.hidden = SEICHI_SHOWN_SPOT_COUNT === 0;
  }

  d.elements.homeLink?.addEventListener("click", () => {
    d.playClickSound?.();
    openSeichiFromHome();
  });
  // 【2026-12-03 UX v2】ホームの小さな入口：MV から探す（MV 図鑑）・マイ巡礼
  d.elements.homeMvLink?.addEventListener("click", () => {
    d.playClickSound?.();
    openSeichiFromHome({ view: "works" });
  });
  // 【v438】近くの聖地（現在地から近い順の写真つきの一覧）へ直接（押したときだけ現在地を1回使う。保存・送信しない）
  // 【v438 UX 直し I-03】ホームの上の小さな行の［近くの聖地］（homeQuickNearLink）も同じ行き先
  [d.elements.homeNearLink, d.elements.homeQuickNearLink].forEach((link) =>
    link?.addEventListener("click", () => {
      d.playClickSound?.();
      openSeichiFromHome({ view: "near" });
    }),
  );
  d.elements.homeMyLink?.addEventListener("click", () => {
    d.playClickSound?.();
    openSeichiFromHome({ tab: "my" });
  });

  // 読み込みの途中・失敗したときの［戻る］（読み込めたあとは js/seichiScreen.js の［戻る］が受け持つ）
  d.elements.mainBackButton?.addEventListener("click", () => {
    if (modules) return;
    d.playBackSound?.();
    d.navigate("start");
  });

  // 端末の「戻る・進む」などで、読み込む前に聖地巡礼の画面が出たとき：読み込んでトップを開く
  // 【v438 UX 直し I-05】ホームの入口・ほかの画面からの入口が読み込みを始めたあとは何もしない（前は、入口が画面を移した瞬間に
  //   ここからも行き先なしで開き直し、近くの聖地などへ直接来たのに「初めての使い方」がかぶっていた）
  d.onScreenChange?.((screenName) => {
    if (!modules && !loadPromise && SEICHI_SCREEN_NAMES.has(screenName)) openSeichiFromHome();
  });

  handleShareLinkAtStartup();
}

// 3つのモジュールを1回だけ読み込み、準備する（同時に2回押されても1回だけ）
export function loadSeichiModules() {
  if (modules) return Promise.resolve(modules);
  if (!loadPromise) {
    const load = deps.loadModules ?? (() => Promise.all([import("./seichiScreen.js"), import("./seichiPhotoEntry.js"), import("./seichiShare.js")]));
    loadPromise = load()
      .then(([screen, photo, share]) => {
        const { elements } = deps;
        screen.initSeichiScreen(
          {
            mainContainer: elements.mainContainer,
            spotContainer: elements.spotContainer,
            routeContainer: elements.routeContainer,
            mainBackButton: elements.mainBackButton,
            spotBackButton: elements.spotBackButton,
            routeBackButton: elements.routeBackButton,
            // 【v470】巡礼プランナー・新着聖地の画面
            plannerContainer: elements.plannerContainer,
            plannerBackButton: elements.plannerBackButton,
            plannerTitle: elements.plannerTitle,
          },
          { navigate: deps.navigate, playClickSound: deps.playClickSound, playBackSound: deps.playBackSound, onScreenChange: deps.onScreenChange }
        );
        photo.initSeichiPhotoEntry({
          elements: deps.photoElements,
          navigate: deps.navigate,
          playClickSound: deps.playClickSound,
          playBackSound: deps.playBackSound,
          onScreenChange: deps.onScreenChange,
          getSpot: screen.getSeichiSpotSummary,
          // 【v438】自分だけの記録を公開の聖地に関連付けるとき、名前で探すための一覧（画面に出してよい場所の id）
          listSpotIds: screen.listSeichiSpotIds,
          openSpot: (spotId) => screen.openSpot(spotId, { from: "seichiPhoto" }),
          appBaseUrl: deps.appBaseUrl,
        });
        modules = { screen, photo, share };
        return modules;
      })
      .catch((error) => {
        loadPromise = null; // 次に押したとき、もう一度読み込む
        throw error;
      });
  }
  return loadPromise;
}

// 読み込みを始めるだけ（失敗は、このあと await する側が受け取る。ここでは未処理の失敗にしない）
function startLoading() {
  loadSeichiModules().catch(() => {});
}

export function isSeichiLoaded() {
  return modules !== null;
}

// ホームの［聖地巡礼］：先に画面を移して「読み込んでいます」を出し、読み終えたらトップを描く。
// target：{ tab: "my" } ／ { view: "works" }（ホームの小さな入口。無ければ、さがすのトップ）
export async function openSeichiFromHome(target = {}) {
  if (!deps) return false;
  if (!modules) {
    startLoading(); // 画面を移す前に読み込みを始める（見張りが二重に開かないように）
    const current = deps.currentScreen ? deps.currentScreen() : document.body.dataset.screen;
    if (current !== "seichi") deps.navigate("seichi");
    showLoading();
  }
  try {
    const { screen } = await loadSeichiModules();
    screen.openSeichi({ returnScreen: "start", tab: target.tab ?? null, view: target.view ?? null });
    return true;
  } catch (error) {
    console.warn("[聖地巡礼] 読み込めませんでした", error);
    showLoadError(() => openSeichiFromHome(target));
    return false;
  }
}

// 【2026-12-03 UX v2】全体検索などアプリのほかの画面から、その場所の詳細を開く（［戻る］で元の画面へ）
export async function openSeichiSpotFromOutside(spotId, { returnScreen = "start" } = {}) {
  if (!deps) return false;
  if (!modules) {
    startLoading();
    deps.navigate("seichi");
    showLoading();
  }
  try {
    const { screen } = await loadSeichiModules();
    if (screen.openSpotFromOutside(spotId, { returnScreen })) return true;
    screen.openSeichi({ returnScreen });
    return false;
  } catch (error) {
    console.warn("[聖地巡礼] 読み込めませんでした", error);
    showLoadError(() => openSeichiSpotFromOutside(spotId, { returnScreen }));
    return false;
  }
}

// 【質問AI R24】質問AI の案内から、MV 図鑑のその曲・聖地のさがす（言葉・地域）を開く（［戻る］で元の画面へ）
export async function openSeichiMvFromOutside(target = {}, { returnScreen = "start" } = {}) {
  return openSeichiWith((screen) => screen.openMvFromOutside(target, { returnScreen }), () => openSeichiMvFromOutside(target, { returnScreen }));
}
export async function openSeichiSearchFromOutside(target = {}, { returnScreen = "start" } = {}) {
  return openSeichiWith((screen) => screen.openSearchFromOutside(target, { returnScreen }), () => openSeichiSearchFromOutside(target, { returnScreen }));
}
// 【v438 I-07】質問AI の案内から、近くの聖地の一覧を開く（［戻る］で元の画面へ。現在地は一覧の画面で1回だけ・利用者が許可したときだけ）
export async function openSeichiNearFromOutside({ returnScreen = "start" } = {}) {
  return openSeichiWith((screen) => {
    screen.openSeichi({ returnScreen, view: "near" });
    return true;
  }, () => openSeichiNearFromOutside({ returnScreen }));
}
// 【v470 係F】質問AI の案内から、巡礼プランナー（条件を先に入れた条件の画面）・新着聖地を開く（［戻る］で元の画面へ）。
// target：{ view: "form"|"feed", preset }（js/qaActions.js の qaActionToTarget）。プランは作り始めない（利用者が［プランを作る］を押す）
export async function openSeichiPlannerFromOutside(target = {}, { returnScreen = "start" } = {}) {
  return openSeichiWith((screen) => {
    // 聖地巡礼の中から開いたとき（returnScreen が聖地巡礼の画面）は、今までどおり聖地巡礼のトップへ戻る
    const back = returnScreen && !SEICHI_SCREEN_NAMES.has(returnScreen) ? returnScreen : null;
    if (screen.openPlanner({ view: target.view === "feed" ? "feed" : "form", preset: target.preset ?? null, returnScreen: back })) return true;
    // プランナーの画面を準備できない（古い画面など）ときは、聖地巡礼のトップ
    screen.openSeichi({ returnScreen });
    return false;
  }, () => openSeichiPlannerFromOutside(target, { returnScreen }));
}
async function openSeichiWith(open, retry) {
  if (!deps) return false;
  if (!modules) {
    startLoading();
    deps.navigate("seichi");
    showLoading();
  }
  try {
    const { screen } = await loadSeichiModules();
    return Boolean(open(screen));
  } catch (error) {
    console.warn("[聖地巡礼] 読み込めませんでした", error);
    showLoadError(retry);
    return false;
  }
}

// ---- 共有リンク（?seichi=spot:… ／ route:… ／ list:…）----
// 起動時は引数があるかだけを見て、URL から消す（再読み込みで何度も開かないように）。
// 中身（どの場所か）は、モジュールを読み込んでから js/seichiShare.js で確かめる（知らない id・壊れた値は無視される）
function handleShareLinkAtStartup() {
  const loc = deps.location ?? window.location;
  let hasParam = false;
  try {
    hasParam = new URL(loc.href).searchParams.has(SEICHI_ENTRY_SHARE_PARAM);
  } catch {
    hasParam = false;
  }
  if (!hasParam) return;
  pendingShareHref = loc.href;
  const cleaned = urlWithoutParam(loc.href);
  const hist = deps.history ?? window.history;
  if (cleaned) hist.replaceState(hist.state, "", cleaned);

  const current = deps.currentScreen ? deps.currentScreen() : document.body.dataset.screen;
  if (current === "onboarding") {
    // 初回のセットアップ中：終わってホームに来たときに開く
    let opened = false;
    deps.onScreenChange?.((screenName) => {
      if (opened || screenName !== "start") return;
      opened = true;
      setTimeout(() => openSharedFromPending(), 0);
    });
  } else {
    openSharedFromPending();
  }
}

export async function openSharedFromPending() {
  const href = pendingShareHref;
  pendingShareHref = null;
  if (!href) return false;
  try {
    const { screen, share } = await loadSeichiModules();
    const shared = share.readSeichiShareFromUrl(href, screen.listSeichiSpotIds());
    if (!shared) {
      // 引数はあったが読めない値（壊れたリンク・長すぎるリンクなど）：トップを開いて、そのことを伝える
      screen.openSeichi({ returnScreen: "start" });
      screen.showMainNotice?.("共有リンクを読み取れませんでした（リンクが途中で切れているか、形が違います）。送った人に、もう一度送ってもらってください。");
      return false;
    }
    return screen.openSeichiShared(shared, { returnScreen: "start" });
  } catch (error) {
    console.warn("[聖地巡礼] 共有リンクを開けませんでした", error);
    deps.navigate("seichi");
    showLoadError(() => openSeichiFromHome());
    return false;
  }
}

// js/seichiShare.js の urlWithoutSeichiShare と同じ形（パス＋残りの引数＋#）
function urlWithoutParam(href) {
  try {
    const parsed = new URL(href);
    parsed.searchParams.delete(SEICHI_ENTRY_SHARE_PARAM);
    const rest = parsed.searchParams.toString();
    return `${parsed.pathname}${rest ? `?${rest}` : ""}${parsed.hash}`;
  } catch {
    return null;
  }
}

// ---- 読み込み中・失敗の表示（データの文字は入れない。決まった文だけ） ----
function showLoading() {
  const box = deps.elements.mainContainer;
  if (!box) return;
  const p = document.createElement("p");
  p.className = "seichi-loading";
  p.setAttribute("role", "status");
  p.textContent = "聖地巡礼を読み込んでいます…";
  box.replaceChildren(p);
}

function showLoadError(retry) {
  const box = deps.elements.mainContainer;
  if (!box) return;
  const p = document.createElement("p");
  p.className = "seichi-load-error";
  p.setAttribute("role", "alert");
  p.textContent = "聖地巡礼を読み込めませんでした。電波のよい所で、もう一度試してください（一度開けば、次からは電波が無くても一覧を見られます）。";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "seichi-button";
  button.textContent = "もう一度読み込む";
  button.addEventListener("click", () => {
    deps.playClickSound?.();
    retry();
  });
  box.replaceChildren(p, button);
}

// テスト用：状態を最初に戻す
export function resetSeichiEntryForTest() {
  deps = null;
  loadPromise = null;
  modules = null;
  pendingShareHref = null;
}
