// 【v470 係G2】「戻る」で元の画面・元の位置へ（本人の依頼 2026-12-28 §3・§4・§6）のテスト。
// 記録：C:\EqualLove-ai-lab\v470\back\app\AUDIT.md
//   1. 控え（js/backVisitStack.js）の決まり：積む・積まない（同じ画面・ホームから・ホームへ）、［戻る］で離れたら写しへ戻す、
//      見えている画面は描き直さない、通った順に1段ずつ戻る、ホームで全部捨てる、数の上限
//   2. 修正前に Playwright で見つけた3つの流れ（楽曲一覧の絞り込み・作品一覧の位置・メンバーのページの人と戻り先）を、
//      main.js と同じ形の控え役で再現して、最後に元の状態へ戻ること
//   3. ライブのページの写し（表示の積み重ね）を、本物の部品（js/liveHubScreen.js）で写して戻す
//   4. つなぎ込み（main.js・sw.js・各画面の部品）が入っていること（ソースの確認）
import { createBackVisitStack, backVisitStack } from "../js/backVisitStack.js";
import { initLiveHubScreen, openLiveHubScreen, captureLiveHubState, restoreLiveHubState } from "../js/liveHubScreen.js";
import { assertEqual } from "./test-utils.js";

async function source(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// ---- 1. 控えの決まり ----
function testStackRules() {
  console.log("--- v470 戻る：控えの決まり ---");
  const stack = createBackVisitStack();
  let value = "A";
  const restored = [];
  stack.register("value", {
    capture: () => value,
    restore: (snapshot, context) => {
      restored.push([snapshot, context.visibleScreen]);
      value = snapshot;
    },
  });
  // 同じ画面のまま・ホームから・ホームへは積まない
  assertEqual(stack.commit(stack.begin("songlist"), "songlist"), false, "控え：同じ画面のまま（図鑑の上に開くなど）は積まない");
  assertEqual(stack.commit(stack.begin("start"), "songlist"), false, "控え：ホームから開いた（新しく開く＝区別 B）は積まない");
  assertEqual(stack.commit(stack.begin("centers"), "start"), false, "控え：ホームへ移るものは積まない");
  assertEqual(stack.describe(), [], "控え：ここまで何も積まれていない");
  // 積む → 行き先で書き換わる → ［戻る］で行き先を離れると写しへ戻る
  const token = stack.begin("centers");
  value = "B";
  assertEqual(stack.commit(token, "songlist"), true, "控え：別の画面へ飛んだら積む");
  assertEqual(stack.leaveByBack("centers", "songlist"), 0, "控え：行き先ではない画面を離れても何もしない");
  assertEqual(stack.leaveByBack("songlist", "songlist"), 0, "控え：画面が変わらない［戻る］（画面の中の戻る）では何もしない");
  assertEqual(stack.leaveByBack("songlist", "centers"), 1, "控え：行き先を［戻る］で離れたら1件外す");
  assertEqual([value, restored], ["A", [["A", "centers"]]], "控え：飛ぶ前の写しへ戻す（戻った先の画面の名前を控え役に渡す）");
  // 通った順に1段ずつ：2段積んで、上の段から外す
  value = "1";
  const t1 = stack.begin("discography");
  value = "2";
  stack.commit(t1, "workDetail");
  const t2 = stack.begin("workDetail");
  value = "3";
  stack.commit(t2, "cdSales");
  assertEqual(stack.describe().map((frame) => frame.landing), ["workDetail", "cdSales"], "控え：2段積む");
  stack.leaveByBack("cdSales", "workDetail");
  assertEqual([value, stack.describe().length], ["2", 1], "控え：上の段を外すと、その段に入る前（2）へ");
  stack.leaveByBack("workDetail", "discography");
  assertEqual([value, stack.describe().length], ["1", 0], "控え：下の段を外すと、さらに前（1）へ");
  // 途中を飛ばして下の段の行き先を離れたら、その上の段もまとめて外し、いちばん古い写しが残る
  value = "x";
  const u1 = stack.begin("liveHub");
  value = "y";
  stack.commit(u1, "songlist");
  const u2 = stack.begin("songlist");
  value = "z";
  stack.commit(u2, "centers");
  stack.leaveByBack("songlist", "liveHub");
  assertEqual([value, stack.describe().length], ["x", 0], "控え：下の段の行き先を離れたら、上の段もまとめて外して一番古い写しへ");
  // ホームへ戻ったら全部捨てる（写しへは戻さない）
  value = "p";
  const h = stack.begin("liveHub");
  value = "q";
  stack.commit(h, "songlist");
  stack.leaveByBack("songlist", "start");
  assertEqual([value, stack.describe().length], ["q", 0], "控え：［戻る］でホームに着いたら全部捨てる");
  const c = stack.begin("liveHub");
  stack.commit(c, "songlist");
  stack.clear();
  assertEqual(stack.describe(), [], "控え：clear で全部捨てる");
  // 上限（古いものから捨てる）
  const small = createBackVisitStack({ maxFrames: 3 });
  ["a", "b", "c", "d", "e"].forEach((name, index) => small.commit(small.begin(`from${index}`), name));
  assertEqual(small.describe().map((frame) => frame.landing), ["c", "d", "e"], "控え：上限を超えたら古い記録から捨てる");
  // 写せない・戻せない控え役があっても、ほかの控え役と画面の移動は止めない
  const sturdy = createBackVisitStack();
  let ok = "before";
  sturdy.register("broken", { capture: () => { throw new Error("写せない"); }, restore: () => {} });
  sturdy.register("brokenRestore", { capture: () => 1, restore: () => { throw new Error("戻せない"); } });
  sturdy.register("ok", { capture: () => ok, restore: (snapshot) => (ok = snapshot) });
  const s = sturdy.begin("centers");
  ok = "after";
  sturdy.commit(s, "songlist");
  sturdy.leaveByBack("songlist", "centers");
  assertEqual(ok, "before", "控え：壊れた控え役があっても、ほかの控え役は戻す");
  assertEqual(typeof backVisitStack.begin, "function", "控え：アプリで使う1つ（backVisitStack）がある");
}

// ---- 2. 修正前に見つけた流れを、main.js と同じ形の控え役で ----
// 画面の模型：楽曲一覧（検索語・開いている欄）・メンバーのページ（人）・戻り先・覚えていた位置
function createAppModel() {
  const app = {
    screen: "start",
    scroll: new Map(),
    songlist: { query: "", open: [0] },
    memberId: null,
    memberDetailReturnScreen: "members",
    discographyScrollY: 0,
    workId: null,
  };
  const stack = createBackVisitStack();
  stack.register("scrollPositions", {
    capture: () => new Map(app.scroll),
    restore: (snapshot, { visibleScreen }) => snapshot.forEach((y, name) => name !== visibleScreen && app.scroll.set(name, y)),
  });
  stack.register("returnTargets", {
    capture: () => ({ memberDetailReturnScreen: app.memberDetailReturnScreen, discographyScrollY: app.discographyScrollY }),
    restore: (s) => Object.assign(app, s),
  });
  stack.register("songlist", {
    capture: () => ({ ...app.songlist, open: [...app.songlist.open] }),
    restore: (s, { visibleScreen }) => visibleScreen !== "songlist" && (app.songlist = { ...s, open: [...s.open] }),
  });
  stack.register("memberDetail", {
    capture: () => app.memberId,
    restore: (id, { visibleScreen }) => visibleScreen !== "memberDetail" && id && (app.memberId = id),
  });
  stack.register("workDetail", {
    capture: () => app.workId,
    restore: (id, { visibleScreen }) => visibleScreen !== "workDetail" && id && (app.workId = id),
  });
  // navigateWithScrollMemory と同じ：離れる画面の位置を覚え、行き先の覚えていた位置へ
  app.go = (to, y = null) => {
    app.scroll.set(app.screen, app.y ?? 0);
    app.screen = to;
    app.y = y ?? app.scroll.get(to) ?? 0;
  };
  // openSearchTarget・"app-navigate" と同じ：写す → 行き先を書き換える → 積む
  app.link = (to, change, y = 0) => {
    const token = stack.begin(app.screen);
    change();
    app.go(to, y);
    stack.commit(token, app.screen);
  };
  // ［戻る］：行き先の画面の戻る処理のあと、離れた画面の控えを外す
  app.back = (to) => {
    const before = app.screen;
    app.go(to);
    stack.leaveByBack(before, app.screen);
  };
  app.stack = stack;
  return app;
}

function testFoundFlows() {
  console.log("--- v470 戻る：修正前に見つけた流れ ---");
  // M1 楽曲一覧（「の」で絞って下の方）→ 歴代センター → 別の曲 → 戻る → 戻る
  {
    const app = createAppModel();
    app.go("songlist", 0);
    app.songlist = { query: "の", open: [0, 3] };
    app.y = 1200;
    app.link("centers", () => {});
    app.link("songlist", () => (app.songlist = { query: "", open: [0, 7] }), 2400); // revealSongInList と同じく絞り込みを消して曲の所へ
    app.back("centers");
    app.back("songlist");
    assertEqual([app.screen, app.songlist, app.y], ["songlist", { query: "の", open: [0, 3] }, 1200], "M1：楽曲一覧の検索語・開いた欄・位置が戻る");
  }
  // M2 作品一覧（下の方）→ 作品 → CD売上 → 作品のページへ → 戻る×3
  {
    const app = createAppModel();
    app.go("discography", 0);
    app.y = 1800;
    app.discographyScrollY = 1800; // 作品のカードを押したとき（onSelectWork）
    app.workId = "work-a";
    app.screen = "workDetail";
    app.y = 0;
    app.link("cdSales", () => {});
    app.link("workDetail", () => {
      app.discographyScrollY = 0; // openSearchTarget の作品：一覧の位置を 0 にしていた
      app.workId = "work-a";
    });
    app.back("cdSales");
    app.back("workDetail");
    assertEqual(app.discographyScrollY, 1800, "M2：作品一覧へ戻す位置（discographyScrollY）が 0 にならない");
  }
  // M3 ホームのメンバー（A さん）→ センター曲 → 歴代センターで B さん → 戻る → 戻る → 戻る
  {
    const app = createAppModel();
    app.memberDetailReturnScreen = "start";
    app.memberId = "member-a";
    app.go("memberDetail", 900);
    app.link("centers", () => {});
    app.link("memberDetail", () => {
      app.memberDetailReturnScreen = "members";
      app.memberId = "member-b";
    });
    app.back("centers");
    app.back("memberDetail");
    assertEqual([app.screen, app.memberId, app.y, app.memberDetailReturnScreen], ["memberDetail", "member-a", 900, "start"], "M3：A さんのページ・位置・戻り先（ホーム）が戻る");
    app.back(app.memberDetailReturnScreen);
    assertEqual([app.screen, app.stack.describe().length], ["start", 0], "M3：最後の［戻る］でホームへ（控えは全部捨てる）");
  }
  // 新しい条件のリンク（区別 E）：戻る前は新しい条件が出ている（飛んだ先は書き換えたまま）
  {
    const app = createAppModel();
    app.go("centers", 0);
    app.link("songlist", () => (app.songlist = { query: "", open: [5] }));
    assertEqual(app.songlist, { query: "", open: [5] }, "E：リンクで開いた先は新しい条件（その曲の所）で出る");
  }
}

// ---- 3. ライブのページの写し（本物の部品） ----
function testLiveHubSnapshot() {
  console.log("--- v470 戻る：ライブのページの写し ---");
  const container = document.createElement("div");
  initLiveHubScreen({ container }, { onOpenSong: () => {}, onOpenAction: () => {}, onRevealTarget: () => {} });
  openLiveHubScreen({ view: "setlists" });
  const snapshot = captureLiveHubState();
  assertEqual(snapshot.map((entry) => entry.view), ["setlists"], "ライブ：表示の積み重ねを写す");
  snapshot[0].scrollY = 999; // 写しは別の物（あとで中を変えても今の表示は変わらない）
  assertEqual(captureLiveHubState()[0].scrollY, 0, "ライブ：写しは今の積み重ねと別の物");
  openLiveHubScreen({ view: "history" });
  assertEqual(container.dataset.activeView, "history", "ライブ：外から別の表示で開き直した（積み重ねが入れ替わる）");
  restoreLiveHubState([{ view: "setlists", scrollY: 120 }]);
  assertEqual([container.dataset.activeView, captureLiveHubState()[0].scrollY], ["setlists", 120], "ライブ：写しへ戻すと、前の表示と覚えていた位置に戻る");
  restoreLiveHubState(null);
  restoreLiveHubState([]);
  assertEqual(container.dataset.activeView, "setlists", "ライブ：空の写しでは何も変えない");
}

// ---- 4. つなぎ込み（ソースの確認） ----
async function testWiring() {
  console.log("--- v470 戻る：つなぎ込み ---");
  const [main, sw, songlist, members, discography, guide] = await Promise.all(
    ["js/main.js", "sw.js", "js/songlist.js", "js/membersScreen.js", "js/discographyScreen.js", "js/guideScreen.js"].map(source)
  );
  const openSearch = main.slice(main.indexOf("async function openSearchTarget("), main.indexOf("initAppSearchScreen("));
  assertEqual(
    [openSearch.includes("backVisitStack.begin(searchScreen)"), openSearch.includes("backVisitStack.commit(backVisit, landingScreen)")],
    [true, true],
    "つなぎ：openSearchTarget（全体検索・質問AI・カレンダー・歴代センターなどのリンク）で写して積む"
  );
  assertEqual(
    [main.includes("appNavigateVisit = backVisitStack.begin("), main.includes("backVisitStack.commit(appNavigateVisit,")],
    [true, true],
    "つなぎ：\"app-navigate\"（楽曲一覧・作品・メンバーのページからのリンク）でも写して積む"
  );
  assertEqual(main.includes("backVisitStack.leaveByBack(before, document.body.dataset.screen)"), true, "つなぎ：［戻る］で画面を離れたら控えを外す");
  const searchReturnAt = main.indexOf("searchReturn = searchReturn.previous ?? null;");
  const leaveAt = main.indexOf("backVisitStack.leaveByBack(before");
  assertEqual(searchReturnAt > 0 && leaveAt > searchReturnAt, true, "つなぎ：控えを外すのは searchReturn の移動のあと（最後に着いた画面で判断）");
  const names = [...main.matchAll(/backVisitStack\.register\("([^"]+)"/g)].map((match) => match[1]);
  // 【v471 back】v471 で控え役を後ろに足した（シート・カレンダー・図鑑。tests/backNavigationV471.test.js）。v470 の7つが最初に並ぶことを確かめる
  assertEqual(names.slice(0, 7), ["scrollPositions", "returnTargets", "songlist", "memberDetail", "workDetail", "discographyTab", "liveHub"], "つなぎ：控え役（位置・戻り先・楽曲一覧・メンバー・作品・タブ・ライブ）");
  const returnTargets = main.slice(main.indexOf('backVisitStack.register("returnTargets"'), main.indexOf('backVisitStack.register("songlist"'));
  assertEqual(
    ["karaokeReturnScreen", "timeAttackLeaderboardReturnScreen", "continuousPlayReturnScreen", "gameState"].some((name) => returnTargets.includes(name)),
    false,
    "つなぎ：ゲーム・再生の戻り先は控えに入れない（ゲームの進行は戻さない）"
  );
  assertEqual(
    returnTargets.includes("    searchReturn,") && returnTargets.includes("searchReturn = s.searchReturn;"),
    true,
    "つなぎ：検索・質問AI からの「戻る先」（searchReturn）も写して戻す（全体検索 → A さん → 歴代センター → B さん → 戻る×3 で全体検索へ）"
  );
  assertEqual(sw.includes('"./js/backVisitStack.js"'), true, "つなぎ：sw.js の APP_SHELL_FILES に js/backVisitStack.js");
  assertEqual(Number(/const CACHE_VERSION = "v(\d+)";/.exec(sw)?.[1]) >= 470, true, "つなぎ：CACHE_VERSION は v470 以降（版を上げるのは取りまとめ役）");
  assertEqual(
    [
      songlist.includes("export function captureSongListViewState"),
      songlist.includes("export function restoreSongListViewState"),
      members.includes("export function getOpenedMemberId"),
      discography.includes("export function getOpenedWorkId"),
      discography.includes("export function getActiveDiscographyTab"),
      guide.includes("export function setGuideReturnScreenId"),
    ],
    [true, true, true, true, true, true],
    "つなぎ：各画面の写し・戻しの口"
  );
  assertEqual(/localStorage|indexedDB|sessionStorage|fetch\(/.test(await source("js/backVisitStack.js")), false, "つなぎ：控えはメモリの中だけ（保存しない・送らない）");
}


// ---- 5. 端末の「戻る」の記録（js/appHistory.js）：リンクで前に通った画面へ飛んでも、記録を縮めない ----
// 偽物の履歴（go() の結果が後から popstate で届く。tests/homeRenewal.test.js と同じ形）と、小さな画面の上で動かす
function createFakeHistory() {
  const target = new EventTarget();
  const entries = [{ state: null }];
  let index = 0;
  const api = {
    scrollRestoration: "auto",
    get state() {
      return entries[index].state;
    },
    get length() {
      return entries.length;
    },
    pushState(state) {
      entries.splice(index + 1);
      entries.push({ state: JSON.parse(JSON.stringify(state)) });
      index = entries.length - 1;
    },
    replaceState(state) {
      entries[index] = { state: JSON.parse(JSON.stringify(state)) };
    },
    go(delta) {
      const next = index + delta;
      if (delta === 0 || next < 0 || next >= entries.length) return;
      setTimeout(() => {
        index = next;
        target.dispatchEvent(new PopStateEvent("popstate", { state: entries[index].state }));
      }, 5);
    },
    back() {
      api.go(-1);
    },
  };
  return { api, target, getIndex: () => index };
}
const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

async function testSystemBackAfterLinks() {
  console.log("--- v470 戻る：端末の戻る（リンクで前に通った画面へ飛んだあと） ---");
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;left:-3000px;top:0;width:390px;";
  root.innerHTML = `
    <section id="bn-s-start"></section>
    <section id="bn-s-songlist" hidden><button class="back-link" id="bn-songlist-back">戻る</button></section>
    <section id="bn-s-centers" hidden><button class="back-link" id="bn-centers-back">戻る</button></section>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector(`#${id}`);
  const listeners = [];
  let current = "start";
  let fromCenters = false; // 歴代センターから曲を開いた（main.js の searchReturn と同じ役）
  const show = (name) => {
    ["start", "songlist", "centers"].forEach((screen) => ($(`bn-s-${screen}`).hidden = screen !== name));
    current = name;
    listeners.forEach((listener) => listener(name));
  };
  // 楽曲一覧の［戻る］：歴代センターから開いていれば、いったんホーム → 歴代センター（本物と同じ二段の動き）
  $("bn-songlist-back").addEventListener("click", () => {
    show("start");
    if (fromCenters) {
      fromCenters = false;
      show("centers");
    }
  });
  $("bn-centers-back").addEventListener("click", () => show("songlist"));
  const fake = createFakeHistory();
  const appHistory = await import(`../js/appHistory.js?test=bn${Date.now()}`);
  appHistory.initAppHistory({
    initialScreen: "start",
    onScreenChange: (listener) => listeners.push(listener),
    navigate: (screen) => show(screen),
    getScreenElement: (name) => $(`bn-s-${name}`),
    historyApi: fake.api,
    popStateTarget: fake.target,
    domRoot: root,
    singleHistoryEntry: false,
  });
  const entries = () => appHistory.getNavStackSnapshot().entries;
  show("songlist");
  await wait();
  show("centers");
  await wait();
  // 歴代センターの曲名 → 楽曲一覧（リンクで飛ぶ：main.js の openSearchTarget と同じく begin/end で包む）
  appHistory.beginForwardLinkNavigation();
  fromCenters = true;
  show("songlist");
  appHistory.endForwardLinkNavigation();
  await wait();
  assertEqual(entries(), ["start", "songlist", "centers", "songlist"], "端末の戻る：リンクで前に通った画面へ飛んでも、記録を縮めずに積む");
  fake.api.back();
  await wait(150);
  assertEqual(current, "centers", "端末の戻る：1回目で歴代センターへ（前はホームへ飛んでいた）");
  fake.api.back();
  await wait(150);
  assertEqual([current, fake.getIndex() >= 1], ["songlist", true], "端末の戻る：2回目で元の楽曲一覧へ（アプリの外へ出ない）");
  // リンクで飛ぶ間でなければ、今までどおり「前に通った画面」は戻る扱い
  show("start");
  await wait();
  assertEqual(entries().slice(0, appHistory.getNavStackSnapshot().index + 1), ["start"], "端末の戻る：ふつうの移動でホームへ戻るのは今までどおり（記録を戻す）");
  // ホームへのリンクは積まない（ホームが2回入らない）
  appHistory.beginForwardLinkNavigation();
  show("start");
  appHistory.endForwardLinkNavigation();
  await wait();
  assertEqual(appHistory.getNavStackSnapshot().index, 0, "端末の戻る：リンクでもホームへは積まない");
  root.remove();
}

export async function runBackNavigationV470Tests() {
  testStackRules();
  testFoundFlows();
  testLiveHubSnapshot();
  await testWiring();
  await testSystemBackAfterLinks();
}
