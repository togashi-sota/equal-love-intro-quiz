// 「＝LOVEをもっと知る」の図鑑の画面を、初めて開いたときに読み込む入口（2026-12-24 v463 perf11 起動の軽さ）。
// 対象：歴代グッズ図鑑（js/goodsScreen.js）・音楽番組出演（js/tvAppearancesScreen.js）・周年ヒストリー（js/anniversaryScreen.js）。
//
// 【なぜ】この3つの画面のファイルと、その画面だけが使うデータ（グッズ 約140KB・音楽番組 約250KB・周年 約80KB）は、
//   前は起動のときに全部読んでいた。ホームを出すのには要らないので、画面を初めて開いたときに import() で読む。
// 【main.js から見た形は今までと同じ】関数の名前と引数は、元の画面のファイルと同じ（main.js は import の行を変えただけ）。
//   - initXxx(elements, options)：部品と受け口を覚えるだけ（元の init も覚えるだけ）。画面を読めたときに、元の init へそのまま渡す。
//   - openXxx(options) など：読み込み済みなら、今までどおりその場で描く（2回目からは前と全く同じ動き）。
//     初めてなら、読めてから描く（ふつうは端末に保存済みで、すぐ終わる）。そのときは描き終わりを待てる Promise を返す。
//   - 読めなかった（電波が無く、まだ端末に保存されていないなど）ときは、短い案内を出す。次に開いたとき、もう一度読む。
// 【オフライン】画面とデータのファイルは、今までどおり Service Worker の一覧（sw.js の APP_SHELL）に入っている。

// load：モジュールを読む関数。initName：元の init の名前。label：読めなかったときの案内に出す画面の名前。
// テスト用：alert（案内の出し方。省略すると window.alert）
export function createLazyScreen({ load, initName, label, alert: showAlert }) {
  let module = null;
  let loading = null;
  let initArgs = null;

  function ensureLoaded() {
    if (module) return Promise.resolve(module);
    if (!loading) {
      loading = load()
        .then((loadedModule) => {
          if (initArgs) loadedModule[initName](...initArgs);
          module = loadedModule;
          return loadedModule;
        })
        .catch((error) => {
          loading = null; // 次に開いたとき、もう一度読む
          (showAlert ?? globalThis.alert)?.(`${label}を読み込めませんでした。電波のよい所で、もう一度開いてください。`);
          throw error;
        });
    }
    return loading;
  }

  return {
    // 元の init と同じ引数を覚える（読み込み済みなら、その場で元の init を呼ぶ）
    init(...args) {
      initArgs = args;
      if (module) module[initName](...args);
    },
    // 元の関数を呼ぶ。読み込み済みならその場で（戻り値も元のまま）、まだなら読めてから
    call(name, args) {
      if (module) return module[name](...args);
      return ensureLoaded().then((loadedModule) => loadedModule[name](...args), () => undefined);
    },
    // 読み込み済みならその場で open を呼ぶ。まだなら、読めてから呼ぶ（読めなければ案内だけで、open は呼ばない）。
    // 画面を移す前に読んでおきたい所（設定の画面を描いてから移るパーティー対戦など）で使う
    whenReady(open) {
      if (module) {
        open();
        return;
      }
      ensureLoaded().then(
        () => open(),
        () => {},
      );
    },
    isLoaded: () => module !== null,
    // 【v471 back】読み込み済みのときだけ、その場で呼ぶ（まだ読んでいない画面は、写すもの・戻すものが無いので null）
    callIfLoaded(name, args) {
      return module ? module[name](...args) : null;
    },
  };
}

const goods = createLazyScreen({ load: () => import("./goodsScreen.js"), initName: "initGoodsScreen", label: "歴代グッズ図鑑" });
const tvAppearances = createLazyScreen({ load: () => import("./tvAppearancesScreen.js"), initName: "initTvAppearancesScreen", label: "音楽番組出演のページ" });
const anniversary = createLazyScreen({ load: () => import("./anniversaryScreen.js"), initName: "initAnniversaryScreen", label: "＝LOVEの歩み" });

// ---- 歴代グッズ図鑑（js/goodsScreen.js と同じ名前） ----
export function initGoodsScreen(elements, options = {}) {
  goods.init(elements, options);
}
export function openGoodsScreen(options = {}) {
  return goods.call("openGoodsScreen", [options]);
}
export function renderGoodsDetail(itemId) {
  return goods.call("renderGoodsDetail", [itemId]);
}

// ---- 音楽番組出演・披露曲アーカイブ（js/tvAppearancesScreen.js と同じ名前） ----
export function initTvAppearancesScreen(elements, options = {}) {
  tvAppearances.init(elements, options);
}
export function openTvAppearancesScreen(options = {}) {
  return tvAppearances.call("openTvAppearancesScreen", [options]);
}

// 【v471 back】「戻る」で元の表示へ戻すための写し（まだ読んでいなければ null。js/backVisitStack.js の控え役が使う）
export function captureTvAppearancesViewState() {
  return tvAppearances.callIfLoaded("captureTvAppearancesViewState", []);
}
export function restoreTvAppearancesViewState(snapshot) {
  return tvAppearances.callIfLoaded("restoreTvAppearancesViewState", [snapshot]) ?? false;
}

// ---- ＝LOVEの歩み・周年ヒストリー（js/anniversaryScreen.js と同じ名前） ----
export function initAnniversaryScreen(elements, options = {}) {
  anniversary.init(elements, options);
}
export function openAnniversaryScreen(options = {}) {
  return anniversary.call("openAnniversaryScreen", [options]);
}

// テスト用：読み込み済みか
export function isInfoScreenLoaded(name) {
  return { goods, tvAppearances, anniversary }[name]?.isLoaded() ?? false;
}
