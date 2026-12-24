// 【2026-12-24 v463 perf11】ホームの起動を軽くするため、ホームに要らない画面・データを「開いたとき（または起動の後）に読む」形にした所の確かめ。
//   A. 図鑑の画面の入口（js/lazyInfoScreens.js の createLazyScreen）：覚えた init を読めたときに渡す・2回目からはその場で動く・読めなければ案内して次に読み直す
//   B. 本物の3つの画面（グッズ図鑑・音楽番組・周年ヒストリー）が、入口から開いて描かれる
//   C. 全体検索：索引を初めて開いたときに読み、カテゴリの札と案内を出す・読む前に入れた言葉もそのまま検索する
//   D. 起動で読むファイル（main.js・homeScreen.js・appSearchScreen.js）が重いデータを静的に import していない／オフラインの一覧に残っている
import { assertEqual } from "./test-utils.js";
import { createLazyScreen, initGoodsScreen, openGoodsScreen, renderGoodsDetail, initTvAppearancesScreen, openTvAppearancesScreen, initAnniversaryScreen, openAnniversaryScreen, isInfoScreenLoaded } from "../js/lazyInfoScreens.js";
import { initAppSearchScreen, openAppSearchScreen } from "../js/appSearchScreen.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const waitFor = async (check, timeoutMs = 5000) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) return false;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return true;
};

// ---- A. 入口の部品（偽のモジュールで） ----
async function runLazyScreenUnitTests() {
  console.log("--- v463 perf11 A：初めて開いたときに読む入口 ---");
  const log = [];
  let loadCount = 0;
  const fakeModule = {
    initFake: (elements, options) => log.push(["init", elements.id, options.flag]),
    openFake: (options) => {
      log.push(["open", options.n]);
      return `opened-${options.n}`;
    },
  };
  const screen = createLazyScreen({
    load: async () => {
      loadCount += 1;
      return fakeModule;
    },
    initName: "initFake",
    label: "テストの画面",
    alert: () => log.push(["alert"]),
  });
  screen.init({ id: "box" }, { flag: true });
  assertEqual([log.length, loadCount, screen.isLoaded()], [0, 0, false], "A: init では読まない（部品と受け口を覚えるだけ）");
  const first = screen.call("openFake", [{ n: 1 }]);
  const second = screen.call("openFake", [{ n: 2 }]);
  assertEqual(first instanceof Promise && second instanceof Promise, true, "A: 初めて開くときは、描き終わりを待てる Promise を返す");
  assertEqual(await first, "opened-1", "A: 読めたら元の関数の戻り値をそのまま返す");
  await second;
  assertEqual(log, [["init", "box", true], ["open", 1], ["open", 2]], "A: 読めたら、覚えた init を先に1回だけ呼び、押した順に開く");
  assertEqual(loadCount, 1, "A: 続けて開いても、読むのは1回だけ");
  assertEqual(screen.call("openFake", [{ n: 3 }]), "opened-3", "A: 2回目からはその場で動く（今までと同じ。Promise を挟まない）");
  screen.init({ id: "box2" }, { flag: false });
  assertEqual(log[log.length - 1], ["init", "box2", false], "A: 読み込み済みなら、init もその場で元へ渡す");

  // 読めなかったとき
  let failTimes = 1;
  const alerts = [];
  const flaky = createLazyScreen({
    load: async () => {
      if (failTimes > 0) {
        failTimes -= 1;
        throw new Error("offline");
      }
      return fakeModule;
    },
    initName: "initFake",
    label: "テストの画面",
    alert: (message) => alerts.push(message),
  });
  flaky.init({ id: "x" }, { flag: 1 });
  const failed = await flaky.call("openFake", [{ n: 9 }]);
  assertEqual([failed, alerts.length, flaky.isLoaded()], [undefined, 1, false], "A: 読めなかったら案内を1回出し、例外を外へ出さない");
  assertEqual(alerts[0], "テストの画面を読み込めませんでした。電波のよい所で、もう一度開いてください。", "A: 案内の文（MV・公式動画図鑑の入口と同じ言い方）");
  assertEqual(await flaky.call("openFake", [{ n: 10 }]), "opened-10", "A: 次に開いたとき、もう一度読む（読めたら開く）");
}

// ---- B. 本物の3つの画面 ----
// 注意：3つの画面は「最初に開いたときに1回だけ部品を作る」作り。tests.html では先に動く goods.test.js・historyPages.test.js が
// 同じモジュールで部品を作るので、ここでは「入口から呼んだ関数が、本物のモジュールへ引数ごと届くこと」を確かめる（描かれ方は各画面のテストが確かめる）
async function runLazyInfoScreensRealTests() {
  console.log("--- v463 perf11 B：グッズ図鑑・音楽番組・周年ヒストリーを入口から開く ---");
  const goodsModule = await import("../js/goodsScreen.js");
  const box = () => {
    const element = document.createElement("div");
    element.style.display = "none";
    document.body.appendChild(element);
    return element;
  };
  const boxes = [box(), box(), box(), box()];
  initGoodsScreen({ listContainer: boxes[0], detailContainer: boxes[1] }, { onOpenDetail: () => {} });
  const goodsOpened = openGoodsScreen({ category: "live" });
  if (goodsOpened instanceof Promise) await goodsOpened;
  assertEqual([isInfoScreenLoaded("goods"), goodsModule.getGoodsFilterState().category], [true, "live"], "B: グッズ図鑑：入口から開くと本物の画面を読み、条件（カテゴリ）もそのまま届く");
  assertEqual(openGoodsScreen({}) instanceof Promise, false, "B: グッズ図鑑：2回目からはその場で開く（Promise を挟まない）");
  assertEqual(goodsModule.getGoodsFilterState().category, "photo", "B: グッズ図鑑：2回目に開くと、今までどおり条件を初め（生写真）に戻す");
  assertEqual(typeof renderGoodsDetail("__no_such_goods__"), "boolean", "B: グッズ図鑑：詳細も本物の関数へそのまま届く（戻り値も同じ）");

  initTvAppearancesScreen({ container: boxes[2] }, { onOpenSong: () => {}, onOpenTvVariety: () => {} });
  const tvOpened = openTvAppearancesScreen({});
  if (tvOpened instanceof Promise) await tvOpened;
  assertEqual(isInfoScreenLoaded("tvAppearances"), true, "B: 音楽番組：入口から開くと本物の画面を読む");

  initAnniversaryScreen({ container: boxes[3] }, { onOpenTarget: () => {} });
  const annOpened = openAnniversaryScreen({});
  if (annOpened instanceof Promise) await annOpened;
  assertEqual(isInfoScreenLoaded("anniversary"), true, "B: 周年ヒストリー：入口から開くと本物の画面を読む");
  boxes.forEach((element) => element.remove());
}

// ---- C. 全体検索 ----
async function runLazySearchTests() {
  console.log("--- v463 perf11 C：全体検索の索引を初めて開いたときに読む ---");
  const root = document.createElement("div");
  root.style.display = "none";
  root.innerHTML = '<input id="t-search-input"><button id="t-search-clear" hidden></button><div id="t-search-cats"></div><p id="t-search-status"></p><ol id="t-search-results"></ol><div id="t-search-more"></div><div id="t-search-sugg" hidden></div>';
  document.body.appendChild(root);
  const get = (id) => root.querySelector(`#${id}`);
  initAppSearchScreen(
    { input: get("t-search-input"), clearButton: get("t-search-clear"), categoryRow: get("t-search-cats"), status: get("t-search-status"), resultList: get("t-search-results"), moreRow: get("t-search-more"), suggestions: get("t-search-sugg") },
    { onOpenTarget: () => {} },
  );
  assertEqual([get("t-search-cats").children.length, get("t-search-status").textContent], [0, ""], "C: 起動（init）では索引を読まず、カテゴリの札・案内はまだ出さない（途中の形を見せない）");
  openAppSearchScreen();
  // 読む間に言葉を入れる（Enter で今すぐ検索）
  get("t-search-input").value = "大場花菜";
  get("t-search-input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  const ready = await waitFor(() => get("t-search-cats").children.length > 0, 30000);
  assertEqual(ready, true, `C: 初めて開くと索引を読み、カテゴリの札を出す（案内：${get("t-search-status").textContent || "なし"}）`);
  assertEqual(get("t-search-results").children.length > 0 && /検索結果/.test(get("t-search-status").textContent), true, "C: 読む前に入れた言葉も、読めたらそのまま検索する");
  // 2回目に開く：その場で描く
  get("t-search-input").value = "";
  get("t-search-input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  openAppSearchScreen();
  assertEqual(get("t-search-status").textContent.startsWith("検索したい言葉を入力してください"), true, "C: 2回目からはその場で描く（空欄なら案内の文）");
  root.remove();
}

// ---- D. 起動で読むファイルの確かめ（ソース） ----
async function runLazySourceTests() {
  console.log("--- v463 perf11 D：起動で読むファイルが重いデータを静的に読んでいない ---");
  const [main, home, search, sw] = await Promise.all(["js/main.js", "js/homeScreen.js", "js/appSearchScreen.js", "sw.js"].map(fetchText));
  const staticImports = (source) => [...source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gm)].map((match) => match[1]);
  const mainImports = staticImports(main);
  assertEqual(["./goodsScreen.js", "./tvAppearancesScreen.js", "./anniversaryScreen.js", "./data/goods.js"].filter((file) => mainImports.includes(file)), [], "D: main.js はグッズ図鑑・音楽番組・周年ヒストリーの画面とグッズのデータを静的に読まない");
  assertEqual(mainImports.filter((file) => file === "./lazyInfoScreens.js").length, 3, "D: main.js は3つの画面を入口（lazyInfoScreens.js）から読む（import の行だけを変えた）");
  assertEqual(["./data/tvAppearances.js", "./data/anniversaryHistory.js"].filter((file) => staticImports(home).includes(file)), [], "D: ホームは音楽番組・周年のデータを静的に読まない（カードの数は起動の後に入れる）");
  assertEqual(home.includes('import("./data/anniversaryHistory.js"), import("./data/tvAppearances.js")'), true, "D: ホームのカードの数は import() で読んでから入れる");
  assertEqual(staticImports(search).includes("./appSearchIndex.js"), false, "D: 全体検索の画面は索引を静的に読まない");
  assertEqual(search.includes('import("./appSearchIndex.js")'), true, "D: 全体検索の索引は開いたときに import() で読む");
  const shell = ["./js/lazyInfoScreens.js", "./js/goodsScreen.js", "./js/data/goods.js", "./js/tvAppearancesScreen.js", "./js/data/tvAppearances.js", "./js/anniversaryScreen.js", "./js/data/anniversaryHistory.js", "./js/appSearchIndex.js", "./js/data/seichiSearchSummary.js", "./js/data/appSearchFeatures.js"];
  assertEqual(shell.filter((file) => !sw.includes(`"${file}"`)), [], "D: 後から読むファイルも、オフライン用の一覧（APP_SHELL）に入っている");
}

export async function runPerfLazyV463Tests() {
  await runLazyScreenUnitTests();
  await runLazyInfoScreensRealTests();
  await runLazySearchTests();
  await runLazySourceTests();
}
