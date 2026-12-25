// 「MV・公式動画図鑑」の入口（2026-12-23 v460 mv9 新設）。main.js が起動時に読む小さなファイル。
//
// 【なぜ分けるか】図鑑のデータ（js/data/officialVideos.js・mvMilestones.js）と画面（js/officialVideosScreen.js・css/officialVideos.css）は、
//   図鑑を開いたときに初めて読み込む（import()）。ホームやイントロクイズだけを使う人の起動を重くしないため。このファイルはデータを読まない。
// 【入口】
//   - 楽曲・歌詞の画面の［MV・公式動画図鑑］（#official-videos-hub-link）。ホームの楽曲のカードの［MV・公式動画］もこのボタンを押す（js/homeScreen.js）
//   - 楽曲一覧の各曲の［この曲の公式動画］：window に "app-navigate"（screen: "officialVideos", songId）を送る（js/songlist.js）。
//     main.js の "app-navigate" の受け口は効果音を鳴らすだけで、この画面を開くのはここ
// 読み込みに失敗したとき（電波が無く、まだ端末に保存されていないなど）は、短い案内を出す。
let deps = {};
let loadPromise = null;

export const OFFICIAL_VIDEOS_NAVIGATE_SCREEN = "officialVideos";

function loadScreenModule() {
  if (!loadPromise) {
    loadPromise = (deps.loadModule ?? (() => import("./officialVideosScreen.js")))().catch((error) => {
      loadPromise = null; // 次に押したとき、もう一度読む
      throw error;
    });
  }
  return loadPromise;
}

// 【2026-12-25 v465 pp12】YouTube の機能を初めて使う前の同意（YouTube API サービスの開発者ポリシー III.A.2）。
//   同意の画面（js/youtubeConsent.js）は、ここで初めて読む（起動では読まない）。同意済みなら何も出さずに true。
//   すべての入口（楽曲・歌詞の画面のボタン・楽曲一覧・質問AI・ホームの楽曲のカード）がこの関数を通る。テストでは deps.ensureConsent で差し替える
async function confirmYoutubeConsent() {
  if (deps.ensureConsent) return deps.ensureConsent();
  const consent = await import("./youtubeConsent.js");
  return consent.ensureYoutubeConsent({ playClickSound: deps.playClickSound, playBackSound: deps.playBackSound });
}

// options：{ songId, tab }
export async function openOfficialVideos(options = {}) {
  try {
    // 同意しなかった（［今は使わない］など）ときは開かない（元の画面のまま。案内は出さない）
    if (!(await confirmYoutubeConsent())) return null;
    const module = await loadScreenModule();
    return module.openOfficialVideosPanel({ ...options, playClickSound: deps.playClickSound, playBackSound: deps.playBackSound });
  } catch (error) {
    (deps.alert ?? globalThis.alert)?.("MV・公式動画図鑑を読み込めませんでした。電波のよい所で、もう一度開いてください。");
    return null;
  }
}

// d：{ hubLink（楽曲・歌詞の画面のボタン）, playClickSound, playBackSound, テスト用：loadModule, alert, target（イベントを受ける window）,
//      ensureConsent（同意の確かめの差し替え。() => Promise<boolean>） }
export function initOfficialVideosEntry(d = {}) {
  deps = d;
  loadPromise = null;
  d.hubLink?.addEventListener("click", () => {
    d.playClickSound?.();
    openOfficialVideos();
  });
  (d.target ?? globalThis.window)?.addEventListener?.("app-navigate", (event) => {
    if (event.detail?.screen !== OFFICIAL_VIDEOS_NAVIGATE_SCREEN) return;
    // 【v461】liveId（公演から探すでその公演へ）・focusVideoId（曲のページでその動画へ）も渡す（link10 の入口）
    openOfficialVideos({ songId: event.detail.songId ?? null, tab: event.detail.tab ?? null, liveId: event.detail.liveId ?? null, focusVideoId: event.detail.focusVideoId ?? null });
  });
}
