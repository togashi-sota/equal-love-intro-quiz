// オンライン対戦の画面を、オンライン対戦を初めて開いたときに読み込む入口（2026-12-24 v463 perf11 起動の軽さ）。
// 対象：js/onlineBattleScreen.js・js/onlineLyricsQuizBattleScreen.js・js/onlineInstantBattleScreen.js・js/onlineInstantCoopBattleScreen.js
//   （と、そこからだけ読む部品。合わせて27ファイル・約970KB。起動で読む JS の約1割）。
//
// 【なぜ】オンライン対戦の画面は、ホームを出すのには要らない。前は起動のときに全部読んでいた。
// 【main.js・招待の画面から見た形は今までと同じ】関数の名前と引数は、元の4つのファイルと同じ（import の行を変えただけ）。
//   - initXxx(elements)：受け取った部品を覚えるだけ。読めたときに、main.js が呼んだ順のまま元の init へ渡す。
//   - 今の状況を聞く関数（getCurrentOnlineRoomId など）：読む前は「ルームに入っていない」ときの答え（元の関数の初めの答えと同じ）。
//     ルームに入るのは、必ずこの入口から読んだ後（作る・入る・招待で入る・前回のルームに戻る、はどれも読んだ画面の中の操作）。
//   - 試合中だけ呼ばれる関数（finishOnlineBattleMatch など）：読む前は何もしない（元の関数もルームが無ければ何もしない）。
//   - 招待で入る（joinRoomFromInvite）・ロビーへ（goToLobby）：読んでから呼ぶ。
// 【いつ読むか】ホーム・ゲームの一覧の［オンライン対戦］を押したとき（openOnlineBattleWhenReady。読めてから画面を移す）。
//   念のため、端末の「戻る・進む」などで読む前にオンライン対戦の画面が出たときも読む（body の data-screen を見張る）。
//   起動の後に勝手に読むことはしない（イントロクイズの最中に重い読み込みを挟まないため）。
// 【オフライン】4つのファイルとその部品は、今までどおり Service Worker の一覧（sw.js の APP_SHELL）に入っている。

// 本物の4つを読む（テストでは偽のモジュールに差し替えられる）
const loadRealModules = () =>
  Promise.all([
    import("./onlineBattleScreen.js"),
    import("./onlineLyricsQuizBattleScreen.js"),
    import("./onlineInstantBattleScreen.js"),
    import("./onlineInstantCoopBattleScreen.js"),
  ]);
const showRealAlert = (message) => globalThis.alert?.(message);
let loadModules = loadRealModules;
let showAlert = showRealAlert;

let loaded = null; // { battle, lyrics, instant, coop }
let loading = null;
const pendingInits = []; // main.js が呼んだ順の [どのファイル, 関数の名前, 引数]

function runInit(key, name, args) {
  if (loaded) {
    loaded[key][name](...args);
    return;
  }
  pendingInits.push([key, name, args]);
}

// 4つを1回だけ読み、覚えていた init を呼んだ順に渡す（続けて呼ばれても読むのは1回）
export function loadOnlineBattleScreens() {
  if (loaded) return Promise.resolve(loaded);
  if (!loading) {
    loading = loadModules()
      .then(([battle, lyrics, instant, coop]) => {
        const modules = { battle, lyrics, instant, coop };
        pendingInits.splice(0).forEach(([key, name, args]) => modules[key][name](...args));
        loaded = modules;
        return modules;
      })
      .catch((error) => {
        loading = null; // 次に開いたとき、もう一度読む
        throw error;
      });
  }
  return loading;
}

export function isOnlineBattleLoaded() {
  return loaded !== null;
}

// ［オンライン対戦］を押したとき：読み込み済みならその場で、まだなら読めてから open を呼ぶ（画面を先に移さない＝ボタンが効かない画面を見せない）。
// 読めなかったときは案内を出し、画面は移さない。
export function openOnlineBattleWhenReady(open) {
  if (loaded) {
    open();
    return;
  }
  loadOnlineBattleScreens().then(
    () => open(),
    () => showAlert("オンライン対戦を読み込めませんでした。電波のよい所で、もう一度開いてください。"),
  );
}

// 読む前にオンライン対戦の画面が出たら読む（端末の「戻る・進む」など。ふつうは openOnlineBattleWhenReady が先に読む）
function watchScreenForOnlineBattle() {
  const body = globalThis.document?.body;
  if (!body || typeof MutationObserver !== "function") return;
  const observer = new MutationObserver(() => {
    if (loaded) {
      observer.disconnect();
      return;
    }
    if (/^online[A-Z]/.test(body.dataset.screen ?? "")) loadOnlineBattleScreens().catch(() => {});
  });
  observer.observe(body, { attributes: true, attributeFilter: ["data-screen"] });
}
watchScreenForOnlineBattle();

// ---- js/onlineBattleScreen.js と同じ名前 ----
export function initOnlineBattleScreens(elements) {
  runInit("battle", "initOnlineBattleScreens", [elements]);
}
export function getCurrentOnlineRoomId() {
  return loaded ? loaded.battle.getCurrentOnlineRoomId() : null;
}
export function isCurrentUserRoomHost() {
  return loaded ? loaded.battle.isCurrentUserRoomHost() : false;
}
export function getCurrentOnlineRoomPlayerUids() {
  return loaded ? loaded.battle.getCurrentOnlineRoomPlayerUids() : new Set();
}
export function canReportOnlineBattleAudioTroubleNow() {
  return loaded ? loaded.battle.canReportOnlineBattleAudioTroubleNow() : false;
}
// 試合中・ルームの中だけで呼ばれる（読む前はルームが無いので、元の関数と同じく何もしない）
export function finishOnlineBattleMatch(result, answeredCount) {
  return loaded ? loaded.battle.finishOnlineBattleMatch(result, answeredCount) : Promise.resolve();
}
export function reportOnlineBattleProgress(answeredCount) {
  if (loaded) loaded.battle.reportOnlineBattleProgress(answeredCount);
}
export function quitOnlineBattleDuringQuiz() {
  return loaded ? loaded.battle.quitOnlineBattleDuringQuiz() : Promise.resolve();
}
export function leaveOnlineBattleRoomView() {
  if (loaded) loaded.battle.leaveOnlineBattleRoomView();
}
export function leaveOnlineBattleRoomCompletely() {
  return loaded ? loaded.battle.leaveOnlineBattleRoomCompletely() : Promise.resolve();
}
export function abortOnlineBattleMatchDueToAudioTrouble() {
  if (loaded) loaded.battle.abortOnlineBattleMatchDueToAudioTrouble();
}
// 招待から入る・ロビーへ移る：読んでから呼ぶ（戻り値は元の関数のもの）
export async function joinRoomFromInvite(options) {
  const modules = await loadOnlineBattleScreens();
  return modules.battle.joinRoomFromInvite(options);
}
export function goToLobby(roomId) {
  if (loaded) return loaded.battle.goToLobby(roomId);
  return loadOnlineBattleScreens().then((modules) => modules.battle.goToLobby(roomId));
}

// ---- js/onlineLyricsQuizBattleScreen.js と同じ名前 ----
export function initOnlineLyricsQuizBattleScreens(elements) {
  runInit("lyrics", "initOnlineLyricsQuizBattleScreens", [elements]);
}
// 歌詞・音源を取り込んだ後に呼ばれる。歌詞クイズのロビーにいないとき（読む前を含む）は、元の関数と同じく何もしない
export function recheckLyricsCoverageAfterImport() {
  return loaded ? loaded.lyrics.recheckLyricsCoverageAfterImport() : Promise.resolve();
}

// ---- js/onlineInstantBattleScreen.js・js/onlineInstantCoopBattleScreen.js と同じ名前 ----
export function initOnlineInstantBattleScreens(elements) {
  runInit("instant", "initOnlineInstantBattleScreens", [elements]);
}
export function initOnlineInstantCoopBattleScreens(elements) {
  runInit("coop", "initOnlineInstantCoopBattleScreens", [elements]);
}

// テスト用：読み込みと案内の出し方を差し替える（本物の画面を読まずに順番を確かめる）。
// 引数を省くと本物に戻す（後のテストが本物の画面を使えるように）
export function setOnlineBattleLazyTestHooks({ load = loadRealModules, alert = showRealAlert } = {}) {
  loadModules = load;
  showAlert = alert;
  loaded = null;
  loading = null;
  pendingInits.length = 0;
}
