// 【2026-12-24 v463 perf11】ホームの起動を軽くするため、ホームに要らない画面・データを「開いたとき（または起動の後）に読む」形にした所の確かめ。
//   A. 図鑑の画面の入口（js/lazyInfoScreens.js の createLazyScreen）：覚えた init を読めたときに渡す・2回目からはその場で動く・読めなければ案内して次に読み直す
//   B. 本物の3つの画面（グッズ図鑑・音楽番組・周年ヒストリー）が、入口から開いて描かれる
//   C. 全体検索：索引を初めて開いたときに読み、カテゴリの札と案内を出す・読む前に入れた言葉もそのまま検索する
//   D. 起動で読むファイル（main.js・homeScreen.js・appSearchScreen.js）が重いデータを静的に import していない／オフラインの一覧に残っている
//   E. オンライン対戦の入口（js/onlineBattleLazy.js）：偽のモジュールで、init の順番・読む前の答え・押したときに読んでから移る・読めないときの案内
//      ＋ 起動で読むファイル（main.js・招待の2つ・フレンドの画面）が4つの画面を静的に読んでいない／入口が渡す名前が元のファイルにある
//   F. パーティー対戦の入口（js/partyBattleLazy.js）：whenReady（読めてから画面を移す・読めなければ移さない）／本物の画面を押したときに読む／ソースの確かめ
import { assertEqual } from "./test-utils.js";
import { createLazyScreen, initGoodsScreen, openGoodsScreen, renderGoodsDetail, initTvAppearancesScreen, openTvAppearancesScreen, initAnniversaryScreen, openAnniversaryScreen, isInfoScreenLoaded } from "../js/lazyInfoScreens.js";
import { initAppSearchScreen, openAppSearchScreen } from "../js/appSearchScreen.js";
import * as onlineLazy from "../js/onlineBattleLazy.js";
import { initPartyBattleScreens, openPartyBattleSetup, abortPartyBattle, openPartyBattleWhenReady, isPartyBattleLoaded } from "../js/partyBattleLazy.js";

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

// ---- E. オンライン対戦の入口（偽のモジュールで。本物の画面は Firebase を使うので、ここでは読まない） ----
function makeFakeOnlineModules(log) {
  return {
    battle: {
      initOnlineBattleScreens: (elements) => log.push(`init:battle:${elements.id}`),
      getCurrentOnlineRoomId: () => "room-1",
      isCurrentUserRoomHost: () => true,
      getCurrentOnlineRoomPlayerUids: () => new Set(["uid-a"]),
      canReportOnlineBattleAudioTroubleNow: () => true,
      finishOnlineBattleMatch: (result, count) => {
        log.push(`finish:${result}:${count}`);
        return Promise.resolve("finished");
      },
      reportOnlineBattleProgress: (count) => log.push(`progress:${count}`),
      joinRoomFromInvite: async (options) => {
        log.push(`join:${options.roomId}`);
        return "joined";
      },
      goToLobby: (roomId) => {
        log.push(`lobby:${roomId}`);
        return "lobby";
      },
    },
    lyrics: {
      initOnlineLyricsQuizBattleScreens: (elements) => log.push(`init:lyrics:${elements.id}`),
      recheckLyricsCoverageAfterImport: () => {
        log.push("recheck");
        return Promise.resolve();
      },
    },
    instant: { initOnlineInstantBattleScreens: (elements) => log.push(`init:instant:${elements.id}`) },
    coop: { initOnlineInstantCoopBattleScreens: (elements) => log.push(`init:coop:${elements.id}`) },
  };
}

async function runOnlineBattleLazyUnitTests() {
  console.log("--- v463 perf11 E：オンライン対戦の入口（初めて［オンライン対戦］を押したときに読む） ---");
  const log = [];
  const alerts = [];
  let loadCount = 0;
  const fake = makeFakeOnlineModules(log);
  const loadFake = async () => {
    loadCount += 1;
    return [fake.battle, fake.lyrics, fake.instant, fake.coop];
  };
  try {
    onlineLazy.setOnlineBattleLazyTestHooks({ load: loadFake, alert: (message) => alerts.push(message) });

    // 起動のとき：main.js が init を呼んでも、まだ読まない
    onlineLazy.initOnlineBattleScreens({ id: "b" });
    onlineLazy.initOnlineLyricsQuizBattleScreens({ id: "l" });
    onlineLazy.initOnlineInstantBattleScreens({ id: "i" });
    onlineLazy.initOnlineInstantCoopBattleScreens({ id: "c" });
    assertEqual(loadCount, 0, "E: 起動で init を呼んでも、オンライン対戦の画面はまだ読まない");
    assertEqual(log, [], "E: 読む前は、元の init を呼ばない（受け取った部品を覚えるだけ）");
    assertEqual(onlineLazy.isOnlineBattleLoaded(), false, "E: 読む前は「まだ読んでいない」");

    // 読む前の答え（ルームに入っていないときの、元の関数の答えと同じ）
    assertEqual(onlineLazy.getCurrentOnlineRoomId(), null, "E: 読む前は、今いるルームは無い（null）");
    assertEqual(onlineLazy.isCurrentUserRoomHost(), false, "E: 読む前は、ルームのホストではない");
    const uids = onlineLazy.getCurrentOnlineRoomPlayerUids();
    assertEqual(uids instanceof Set && uids.size === 0, true, "E: 読む前は、同じルームの人は空の Set（元と同じ形）");
    assertEqual(onlineLazy.canReportOnlineBattleAudioTroubleNow(), false, "E: 読む前は、対戦中の音の不具合の報告はできない");
    assertEqual(onlineLazy.finishOnlineBattleMatch("win", 3) instanceof Promise, true, "E: 読む前の試合の終わりは、何もしない Promise");
    onlineLazy.reportOnlineBattleProgress(2);
    onlineLazy.leaveOnlineBattleRoomView();
    onlineLazy.abortOnlineBattleMatchDueToAudioTrouble();
    assertEqual(onlineLazy.recheckLyricsCoverageAfterImport() instanceof Promise, true, "E: 歌詞の取り込みの後の数え直しは、読む前は何もしない Promise（await できる）");
    assertEqual(log, [], "E: 読む前の試合中だけの関数は、何もしない");
    assertEqual(loadCount, 0, "E: 状況を聞くだけでは、読まない");

    // ［オンライン対戦］を押した：読めてから画面を移す（2回続けて押しても読むのは1回）
    let openCount = 0;
    onlineLazy.openOnlineBattleWhenReady(() => {
      openCount += 1;
      log.push("open");
    });
    onlineLazy.openOnlineBattleWhenReady(() => {
      openCount += 1;
      log.push("open");
    });
    assertEqual(openCount, 0, "E: 初めて押したときは、読めるまで画面を移さない（ボタンの効かない画面を見せない）");
    assertEqual(await waitFor(() => openCount === 2), true, "E: 読めたら画面を移す");
    assertEqual(loadCount, 1, "E: 続けて押しても、読むのは1回");
    assertEqual(log, ["init:battle:b", "init:lyrics:l", "init:instant:i", "init:coop:c", "open", "open"], "E: 覚えていた init を main.js が呼んだ順に渡してから、画面を移す");
    assertEqual(onlineLazy.isOnlineBattleLoaded(), true, "E: 読めた後は「読んだ」");

    // 読んだ後は、元の関数そのもの（その場で）
    log.length = 0;
    onlineLazy.openOnlineBattleWhenReady(() => log.push("open-sync"));
    assertEqual(log, ["open-sync"], "E: 2回目からは、その場で画面を移す");
    assertEqual(onlineLazy.getCurrentOnlineRoomId(), "room-1", "E: 読んだ後は、元の関数の答えを返す（ルーム）");
    assertEqual(onlineLazy.isCurrentUserRoomHost(), true, "E: 読んだ後は、元の関数の答えを返す（ホスト）");
    assertEqual([...onlineLazy.getCurrentOnlineRoomPlayerUids()], ["uid-a"], "E: 読んだ後は、元の関数の答えを返す（同じルームの人）");
    assertEqual(await onlineLazy.finishOnlineBattleMatch("win", 3), "finished", "E: 読んだ後の試合の終わりは、元の関数へ引数をそのまま渡す");
    onlineLazy.reportOnlineBattleProgress(4);
    assertEqual(onlineLazy.goToLobby("room-2"), "lobby", "E: 読んだ後のロビーへは、その場で元の関数を呼ぶ");
    assertEqual(log, ["open-sync", "finish:win:3", "progress:4", "lobby:room-2"], "E: 読んだ後は、元の関数へそのまま渡す");
    onlineLazy.initOnlineBattleScreens({ id: "again" });
    assertEqual(log[log.length - 1], "init:battle:again", "E: 読んだ後の init は、その場で元の init を呼ぶ");
    assertEqual(alerts, [], "E: 読めたときは、案内を出さない");

    // 招待から入る・ロビーへ：読む前に呼ばれても、読んでから呼ぶ
    log.length = 0;
    onlineLazy.setOnlineBattleLazyTestHooks({ load: loadFake, alert: (message) => alerts.push(message) });
    assertEqual(await onlineLazy.joinRoomFromInvite({ roomId: "room-9" }), "joined", "E: 招待から入るのは、読んでから元の関数を呼ぶ（戻り値も同じ）");
    assertEqual(log, ["join:room-9"], "E: 招待から入る：元の関数へ引数をそのまま渡す");
    onlineLazy.setOnlineBattleLazyTestHooks({ load: loadFake, alert: (message) => alerts.push(message) });
    const lobbyResult = onlineLazy.goToLobby("room-3");
    assertEqual(lobbyResult instanceof Promise, true, "E: 読む前のロビーへは、読んでから呼ぶ（Promise）");
    assertEqual(await lobbyResult, "lobby", "E: 読む前のロビーへも、元の関数の戻り値を返す");

    // 読めなかったとき：案内を1回出し、画面は移さない。次に押したら、もう一度読む
    let failNext = true;
    let failLoadCount = 0;
    onlineLazy.setOnlineBattleLazyTestHooks({
      load: async () => {
        failLoadCount += 1;
        if (failNext) throw new Error("offline");
        return [fake.battle, fake.lyrics, fake.instant, fake.coop];
      },
      alert: (message) => alerts.push(message),
    });
    let opened = false;
    onlineLazy.openOnlineBattleWhenReady(() => {
      opened = true;
    });
    assertEqual(await waitFor(() => alerts.length === 1), true, "E: 読めなかったら案内を出す");
    assertEqual(alerts[0], "オンライン対戦を読み込めませんでした。電波のよい所で、もう一度開いてください。", "E: 読めなかったときの案内の文");
    assertEqual(opened, false, "E: 読めなかったら、画面は移さない");
    assertEqual(onlineLazy.isOnlineBattleLoaded(), false, "E: 読めなかったら「まだ読んでいない」のまま");
    failNext = false;
    onlineLazy.openOnlineBattleWhenReady(() => {
      opened = true;
    });
    assertEqual(await waitFor(() => opened), true, "E: 次に押したら、もう一度読んで画面を移す");
    assertEqual(failLoadCount, 2, "E: 読み直しは、押したときに1回");
    assertEqual(alerts.length, 1, "E: 読めたときは、案内を重ねて出さない");
  } finally {
    // 後のテストが本物の画面を使えるように、本物の読み込みへ戻す
    onlineLazy.setOnlineBattleLazyTestHooks();
  }
}

async function runOnlineBattleLazySourceTests() {
  console.log("--- v463 perf11 E：起動で読むファイルが、オンライン対戦の画面を静的に読んでいない ---");
  const files = ["js/main.js", "js/roomInviteUi.js", "js/playInviteUi.js", "js/fanProfilesScreen.js", "js/onlineBattleLazy.js", "sw.js"];
  const sourceList = await Promise.all(files.map(fetchText));
  const [main, roomInvite, playInvite, fanProfiles, lazy, sw] = sourceList;
  const onlineScreens = ["./onlineBattleScreen.js", "./onlineLyricsQuizBattleScreen.js", "./onlineInstantBattleScreen.js", "./onlineInstantCoopBattleScreen.js"];
  const staticImports = (source) => [...source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gm)].map((match) => match[1]);
  [
    ["main.js", main],
    ["roomInviteUi.js", roomInvite],
    ["playInviteUi.js", playInvite],
    ["fanProfilesScreen.js", fanProfiles],
  ].forEach(([name, source]) => {
    assertEqual(onlineScreens.filter((file) => staticImports(source).includes(file)), [], `E: ${name} はオンライン対戦の4つの画面を静的に読まない`);
  });
  assertEqual(staticImports(main).filter((file) => file === "./onlineBattleLazy.js").length, 4, "E: main.js は4つの画面の関数を入口（onlineBattleLazy.js）から読む（import の行だけを変えた）");
  assertEqual(main.includes('openOnlineBattleWhenReady(() => navigateWithScrollMemory("onlineBattleEntry"));'), true, "E: ［オンライン対戦］を押したら、読めてから入口の画面へ移る");
  assertEqual(staticImports(lazy), [], "E: 入口のファイルは、何も静的に読まない（起動で増やさない）");
  onlineScreens.forEach((file) => {
    assertEqual(lazy.includes(`import("${file}")`), true, `E: 入口は ${file} を import() で読む`);
  });

  // 入口が渡す名前が、元のファイルに本当にある（名前の書き間違いを防ぐ）
  const [battle, lyrics, instant, coop] = await Promise.all(onlineScreens.map((file) => fetchText(`js/${file.slice(2)}`)));
  const exportsOf = (source) => new Set([...source.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/gm)].map((match) => match[1]));
  const forwarded = (key) => [...new Set([...lazy.matchAll(new RegExp(`(?:loaded|modules)\\.${key}\\.([A-Za-z0-9_]+)\\(`, "g"))].map((match) => match[1]))];
  const modulesByKey = { battle, lyrics, instant, coop };
  ["battle", "lyrics"].forEach((key) => {
    const names = forwarded(key);
    assertEqual(names.length > 0, true, `E: 入口が ${key} の関数を渡している（前提）`);
    assertEqual(names.filter((name) => !exportsOf(modulesByKey[key]).has(name)), [], `E: 入口が渡す ${key} の関数は、すべて元のファイルにある`);
  });
  const initNames = { battle: "initOnlineBattleScreens", lyrics: "initOnlineLyricsQuizBattleScreens", instant: "initOnlineInstantBattleScreens", coop: "initOnlineInstantCoopBattleScreens" };
  Object.entries(initNames).forEach(([key, name]) => {
    assertEqual(exportsOf(modulesByKey[key]).has(name), true, `E: 元のファイルに ${name} がある`);
    assertEqual(lazy.includes(`runInit("${key}", "${name}"`), true, `E: 入口は ${name} を覚えて、読めたときに渡す`);
  });
  // main.js・招待・フレンドの画面が入口から読む名前は、すべて入口にある
  const lazyExports = exportsOf(lazy);
  const importedNames = (source) =>
    [...source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").matchAll(/import\s*\{([^}]*)\}\s*from\s+"\.\/onlineBattleLazy\.js"/g)]
      .flatMap((match) => match[1].split(","))
      .map((name) => name.trim())
      .filter(Boolean);
  const wanted = [main, roomInvite, playInvite, fanProfiles].flatMap(importedNames);
  assertEqual(wanted.length >= 20, true, "E: 入口から読む名前を数えられた（前提）");
  assertEqual(wanted.filter((name) => !lazyExports.has(name)), [], "E: main.js・招待・フレンドの画面が入口から読む名前は、すべて入口にある");

  const shell = ["./js/onlineBattleLazy.js", "./js/onlineBattleScreen.js", "./js/onlineLyricsQuizBattleScreen.js", "./js/onlineInstantBattleScreen.js", "./js/onlineInstantCoopBattleScreen.js"];
  assertEqual(shell.filter((file) => !sw.includes(`"${file}"`)), [], "E: 入口と4つの画面は、オフライン用の一覧（APP_SHELL）に入っている");
}

// ---- F. パーティー対戦の入口 ----
async function runPartyBattleLazyTests() {
  console.log("--- v463 perf11 F：パーティー対戦の入口（初めて［パーティー対戦］を押したときに読む） ---");
  // whenReady（偽のモジュールで）：読めてから open・読めなければ案内だけで open しない・次はもう一度読む
  let failNext = true;
  const alerts = [];
  const log = [];
  const fakeModule = { initFake: (elements) => log.push(`init:${elements.id}`) };
  const screen = createLazyScreen({
    load: async () => {
      if (failNext) throw new Error("offline");
      return fakeModule;
    },
    initName: "initFake",
    label: "テストの画面",
    alert: (message) => alerts.push(message),
  });
  screen.init({ id: "p" });
  screen.whenReady(() => log.push("open-1"));
  assertEqual(await waitFor(() => alerts.length === 1), true, "F: whenReady：読めなかったら案内を出す");
  await new Promise((resolve) => setTimeout(resolve, 30));
  assertEqual(log, [], "F: whenReady：読めなかったら open を呼ばない（画面を移さない）");
  failNext = false;
  screen.whenReady(() => log.push("open-2"));
  assertEqual(log, [], "F: whenReady：まだ読めていないうちは open を呼ばない");
  assertEqual(await waitFor(() => log.length === 2), true, "F: whenReady：次に押したら、もう一度読んで open を呼ぶ");
  assertEqual(log, ["init:p", "open-2"], "F: whenReady：覚えた init を先に渡してから open を呼ぶ");
  screen.whenReady(() => log.push("open-3"));
  assertEqual(log[log.length - 1], "open-3", "F: whenReady：読み込み済みなら、その場で open を呼ぶ");
  assertEqual(alerts.length, 1, "F: whenReady：読めたときは案内を重ねない");

  // 本物の入口：読む前は「まだ読んでいない」・試合の中断は何もしない。
  // 本物の画面を読むところは、ここでは試さない（js/partyBattleScreen.js は songlist.js などアプリの画面の部品を読み、
  // tests.html には無い #preview-audio などが要るため。実際の画面で開く確かめは perf11 の tools/party_check.py で行った）
  assertEqual(isPartyBattleLoaded(), false, "F: 起動しただけでは、パーティー対戦の画面を読まない");
  abortPartyBattle(); // 例外を出さない
  assertEqual(isPartyBattleLoaded(), false, "F: 試合の中断（読む前）では、画面を読まない");
  assertEqual(typeof initPartyBattleScreens === "function" && typeof openPartyBattleSetup === "function" && typeof openPartyBattleWhenReady === "function", true, "F: 入口は元と同じ名前の関数を出す");

  // ソース：main.js は静的に読まない／押したときは読めてから設定を描いて移る／オフラインの一覧に入っている
  const [main, lazy, original, sw] = await Promise.all(["js/main.js", "js/partyBattleLazy.js", "js/partyBattleScreen.js", "sw.js"].map(fetchText));
  const staticImports = (source) => [...source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gm)].map((match) => match[1]);
  assertEqual(staticImports(main).includes("./partyBattleScreen.js"), false, "F: main.js はパーティー対戦の画面を静的に読まない");
  assertEqual(staticImports(main).includes("./partyBattleLazy.js"), true, "F: main.js はパーティー対戦の関数を入口（partyBattleLazy.js）から読む");
  assertEqual(staticImports(lazy), ["./lazyInfoScreens.js"], "F: 入口が静的に読むのは、共通の部品（lazyInfoScreens.js、もともと起動で読む）だけ");
  assertEqual(lazy.includes('import("./partyBattleScreen.js")'), true, "F: 入口はパーティー対戦の画面を import() で読む");
  const block = main.slice(main.indexOf('} else if (modeId === "partyBattle") {'), main.indexOf('} else if (modeId === "onlineBattle") {'));
  assertEqual(/openPartyBattleWhenReady\(\(\) => \{\s*openPartyBattleSetup\(\);\s*navigateWithScrollMemory\("partyBattleSetup"\);\s*\}\);/.test(block), true, "F: ［パーティー対戦］を押したら、読めてから設定を描いて画面を移る（順番は前と同じ）");
  const exportsOf = (source) => new Set([...source.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/gm)].map((match) => match[1]));
  const forwarded = [...lazy.matchAll(/party\.call\("([A-Za-z0-9_]+)"/g)].map((match) => match[1]).concat(["initPartyBattleScreens"]);
  assertEqual(forwarded.filter((name) => !exportsOf(original).has(name)), [], "F: 入口が渡す関数は、すべて js/partyBattleScreen.js にある");
  const files = ["./js/partyBattleLazy.js", "./js/partyBattleScreen.js", "./js/partyBattleEngine.js", "./js/partyBattleVoice.js", "./js/songNameMatcher.js", "./js/partyBattleStorage.js", "./js/permissionMemory.js", "./js/songGroupSelectList.js"];
  assertEqual(files.filter((file) => !sw.includes(`"${file}"`)), [], "F: 入口とパーティー対戦の部品は、オフライン用の一覧（APP_SHELL）に入っている");
}

export async function runPerfLazyV463Tests() {
  await runLazyScreenUnitTests();
  await runLazyInfoScreensRealTests();
  await runLazySearchTests();
  await runLazySourceTests();
  await runOnlineBattleLazyUnitTests();
  await runOnlineBattleLazySourceTests();
  await runPartyBattleLazyTests();
}
