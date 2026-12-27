// 【2026-12-03 公開前の直し】聖地巡礼モードの入口（js/seichiEntry.js）のテスト。
// 聖地のデータ・画面のプログラムは、［聖地巡礼］を押したとき・共有リンクで開いたときに初めて読み込む（起動時は読まない）。
// ここでは、読み込む関数をにせもの（loadModules）に差し替えて、順番・1回だけ読むこと・失敗したときの表示・共有リンクを確かめる。
// 本物の画面は tests/seichiScreen.test.js が確かめる。
import { initSeichiEntry, openSeichiFromHome, isSeichiLoaded, resetSeichiEntryForTest, SEICHI_ENTRY_SHARE_PARAM } from "../js/seichiEntry.js";
import { SEICHI_SHOWN_SPOT_COUNT } from "../js/data/seichiSummary.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import * as realShare from "../js/seichiShare.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

// にせものの画面・写真の入口（呼ばれた順番を記録する）
function fakeModules(log, { spotIds = ["tokyo-dome", "k-arena-yokohama"] } = {}) {
  const screen = {
    initSeichiScreen: (elements, callbacks) => log.push(["initScreen", Object.keys(elements).length, typeof callbacks.navigate]),
    openSeichi: (options) => log.push(["openSeichi", options.returnScreen]),
    showMainNotice: (text) => log.push(["notice", text.includes("読み取れませんでした")]),
    openSeichiShared: (shared, options) => {
      log.push(["openShared", shared.type, shared.spotIds, options.returnScreen]);
      return true;
    },
    listSeichiSpotIds: () => spotIds,
    getSeichiSpotSummary: () => null,
    openSpot: () => {},
  };
  const photo = { initSeichiPhotoEntry: (ctx) => log.push(["initPhoto", typeof ctx.getSpot, typeof ctx.openSpot]) };
  return [screen, photo, realShare];
}

function makeEnv({ href = "https://example.test/app/index.html", screen = "start", loadModules } = {}) {
  const log = [];
  const navigations = [];
  const listeners = [];
  const replaced = [];
  const el = (tag = "div") => document.createElement(tag);
  const elements = {
    mainContainer: el(),
    spotContainer: el(),
    routeContainer: el(),
    mainBackButton: el("button"),
    spotBackButton: el("button"),
    routeBackButton: el("button"),
    homeLink: el("button"),
    homeBadge: el("span"),
  };
  let current = screen;
  let loads = 0;
  const deps = {
    elements,
    photoElements: { screen: el("section"), content: el(), title: el("h2"), backButton: el("button") },
    navigate: (name) => {
      navigations.push(name);
      current = name;
      listeners.forEach((listener) => listener(name));
    },
    playClickSound: () => {},
    playBackSound: () => {},
    onScreenChange: (listener) => listeners.push(listener),
    appBaseUrl: () => "https://example.test/app/index.html",
    currentScreen: () => current,
    location: { href },
    history: { state: null, replaceState: (_state, _title, url) => replaced.push(url) },
    loadModules: async () => {
      loads++;
      await wait(5);
      return (loadModules ?? (() => fakeModules(log)))();
    },
  };
  return { deps, log, navigations, replaced, elements, loadCount: () => loads, setScreen: (name) => (current = name), fire: (name) => listeners.forEach((listener) => listener(name)) };
}

export async function runSeichiEntryTests() {
  console.log("--- 聖地巡礼：入口（開いたときにデータを読み込む） ---");

  // 件数だけのファイルが、データ本体から数えた「画面に出す場所」の数と同じ
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  assertEqual(SEICHI_SHOWN_SPOT_COUNT, index.entries.length, "ホームの札の件数（js/data/seichiSummary.js）＝データ本体から数えた画面に出す場所の数");
  assertEqual(SEICHI_ENTRY_SHARE_PARAM, realShare.SEICHI_SHARE_PARAM, "共有リンクの引数の名前が js/seichiShare.js と同じ");

  try {
    // 1. 起動時：札だけを出し、何も読み込まない
    let env = makeEnv();
    initSeichiEntry(env.deps);
    assertEqual([env.elements.homeBadge.textContent, env.elements.homeBadge.hidden, env.loadCount(), isSeichiLoaded()], [`${SEICHI_SHOWN_SPOT_COUNT}か所`, false, 0, false], "起動時：ホームの札に件数を出すだけで、データ・画面は読み込まない");

    // 2. ［聖地巡礼］を押す：先に画面を移して「読み込んでいます」→ 読み終えたら準備してトップを開く。2回押しても読み込みは1回
    env.elements.homeLink.click();
    env.elements.homeLink.click();
    assertEqual([env.navigations[0], env.elements.mainContainer.textContent.includes("読み込んでいます")], ["seichi", true], "押したらすぐ画面を移し、読み込み中と出す");
    await wait(40);
    assertEqual(env.loadCount(), 1, "続けて押しても、読み込みは1回だけ");
    assertEqual(env.log.filter((item) => item[0] !== "openSeichi"), [["initScreen", 9, "function"], ["initPhoto", "function", "function"]], "読み終えたら：画面 → 写真の入口の順に準備する（前の main.js と同じ順番。【v470】画面の入れ物は6つ＋プランナーの3つ）");
    assertEqual(env.log.filter((item) => item[0] === "openSeichi").length >= 1 && isSeichiLoaded(), true, "トップを開く");
    const opensBefore = env.log.length;
    env.elements.homeLink.click();
    await wait(10);
    assertEqual([env.loadCount(), env.log.slice(opensBefore)], [1, [["openSeichi", "start"]]], "2回目からは読み込まずに開く");

    // 3. 読み込めない（電波が無いなど）：理由と［もう一度読み込む］。もう一度で開ける
    resetSeichiEntryForTest();
    let fail = true;
    const log3 = [];
    env = makeEnv({
      loadModules: () => {
        if (fail) throw new Error("offline");
        return fakeModules(log3);
      },
    });
    initSeichiEntry(env.deps);
    const warn = console.warn;
    console.warn = () => {};
    try {
      env.elements.homeLink.click();
      await wait(30);
    } finally {
      console.warn = warn;
    }
    const retry = env.elements.mainContainer.querySelector("button");
    assertEqual([env.elements.mainContainer.querySelector("[role=alert]")?.textContent.includes("読み込めませんでした"), retry?.textContent, isSeichiLoaded()], [true, "もう一度読み込む", false], "読み込めないとき：理由と［もう一度読み込む］を出す（壊れた画面を出さない）");
    env.elements.mainBackButton.click();
    assertEqual(env.navigations.at(-1), "start", "読み込めない間の［戻る］はホームへ");
    fail = false;
    env.setScreen("seichi");
    retry.click();
    await wait(30);
    assertEqual([isSeichiLoaded(), log3.map((item) => item[0])], [true, ["initScreen", "initPhoto", "openSeichi"]], "［もう一度読み込む］で開ける");

    // 4. 共有リンク：起動時に URL から消し（ほかの引数・# は残す）、読み込んでから中身を確かめて開く
    resetSeichiEntryForTest();
    env = makeEnv({ href: "https://example.test/app/index.html?seichi=spot:tokyo-dome&from=x#top" });
    initSeichiEntry(env.deps);
    assertEqual(env.replaced, ["/app/index.html?from=x#top"], "共有の引数だけを URL から消す（再読み込みで何度も開かない）");
    await wait(40);
    assertEqual(env.log.filter((item) => item[0] === "openShared"), [["openShared", "spot", ["tokyo-dome"], "start"]], "読み込んでから、その場所を開く");

    // 5. 壊れた共有リンク：画面を壊さず、トップを開く
    resetSeichiEntryForTest();
    env = makeEnv({ href: "https://example.test/app/index.html?seichi=%%%bad" });
    initSeichiEntry(env.deps);
    await wait(40);
    assertEqual([env.log.some((item) => item[0] === "openShared"), env.log.filter((item) => item[0] === "openSeichi").length, env.log.some((item) => item[0] === "notice" && item[1])], [false, 1, true], "壊れた値の共有リンク：トップを開き、読み取れなかったことを伝える（落ちない）");

    // 6. 初回のセットアップ中：ホームに来るまで開かない
    resetSeichiEntryForTest();
    env = makeEnv({ href: "https://example.test/app/index.html?seichi=route:tokyo-dome,k-arena-yokohama", screen: "onboarding" });
    initSeichiEntry(env.deps);
    await wait(30);
    assertEqual(env.loadCount(), 0, "初回のセットアップ中は、共有リンクを開かない（読み込みもしない）");
    env.fire("start");
    await wait(40);
    assertEqual(env.log.filter((item) => item[0] === "openShared").map((item) => item[1]), ["route"], "ホームに来たら、共有されたルートを開く");

    // 7. 引数が無ければ URL を変えない
    resetSeichiEntryForTest();
    env = makeEnv({ href: "https://example.test/app/index.html?mode=intro" });
    initSeichiEntry(env.deps);
    await wait(20);
    assertEqual([env.replaced.length, env.loadCount()], [0, 0], "共有の引数が無いとき：URL を変えず、何も読み込まない");

    // 8. 端末の「進む」などで、読み込む前に聖地の画面が出た：読み込んでトップを開く
    resetSeichiEntryForTest();
    env = makeEnv();
    initSeichiEntry(env.deps);
    env.fire("seichiSpot");
    await wait(40);
    assertEqual([isSeichiLoaded(), env.log.some((item) => item[0] === "openSeichi")], [true, true], "読み込む前に聖地の画面が出たら、読み込んでトップを開く（空の画面にしない）");
  } finally {
    resetSeichiEntryForTest();
  }
}
