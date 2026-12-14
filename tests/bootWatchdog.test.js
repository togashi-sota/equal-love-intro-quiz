// js/bootWatchdog.js（起動の見張り）のテスト（2026-12-15 v451 verify）。
// main.js の部品が読めない・返ってこないと、ホームが「音源の数を確認中…」のまま何も起きなかった
// （UX シナリオ U01 の切り分けで、Firebase の部品の通信を止める・返さないと再現）。
// 見張りが「読めなかった」「時間がかかっている」を案内し、main.js が動き始めたら消えることを確かめる。
// 時計（setTimeout）と再読み込みは差し替え、本物のページを読み直したり待ったりしない。
import "../js/bootWatchdog.js";
import { assertEqual } from "./test-utils.js";

// 時計を手で進める、window の代わり（addEventListener は本物の window に渡さず、ここに記録する）
function createFakeWindow() {
  const listeners = [];
  const timers = new Map();
  let nextId = 1;
  return {
    listeners,
    timers,
    addEventListener(type, fn, capture) { listeners.push({ type, fn, capture }); },
    removeEventListener(type, fn, capture) {
      const i = listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture);
      if (i >= 0) listeners.splice(i, 1);
    },
    setTimeout(fn, ms) { const id = nextId++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fireTimers() { const all = [...timers.values()]; timers.clear(); all.forEach((t) => t.fn()); },
    fireError(target) { listeners.filter((l) => l.type === "error").forEach((l) => l.fn({ target })); },
    // 部品の文法エラーなど：script 要素ではなく window に来る（filename がその部品）
    fireWindowError(filename) { listeners.filter((l) => l.type === "error").forEach((l) => l.fn({ target: this, filename, message: "SyntaxError" })); },
    location: { href: "https://example.github.io/equal-love-intro-quiz/index.html" },
  };
}

// 本物の document を使うが、印（data-app-boot）は試験の前後で元に戻す
function withCleanBootMark(run) {
  const before = document.documentElement.dataset.appBoot;
  delete document.documentElement.dataset.appBoot;
  try {
    run();
  } finally {
    document.getElementById(window.EqualLoveBootWatchdog.NOTICE_ID)?.remove();
    if (before === undefined) delete document.documentElement.dataset.appBoot;
    else document.documentElement.dataset.appBoot = before;
  }
}

export async function runBootWatchdogTests() {
  const api = window.EqualLoveBootWatchdog;
  assertEqual(typeof api?.createBootWatchdog, "function", "BOOT-1: 起動の見張りは import しただけで window.EqualLoveBootWatchdog を用意する");
  if (!api) return;
  assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-2: テストから import しただけでは見張りを始めない（案内を出さない）");

  // 時間がかかっている → 案内 → main.js が動き始めたら消える
  withCleanBootMark(() => {
    const win = createFakeWindow();
    let reloads = 0;
    const watchdog = api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => { reloads++; } });
    watchdog.start();
    assertEqual([...win.timers.values()].map((t) => t.ms), [20000], "BOOT-3: 始めると、決まった時間（20秒）の時計を1つだけ置く");
    assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-4: 時間が来るまでは案内を出さない");
    win.fireTimers();
    const notice = document.getElementById(api.NOTICE_ID);
    assertEqual(notice?.dataset.kind, "slow", "BOOT-5: 時間が来ても main.js が動いていなければ「時間がかかっています」の案内を出す");
    assertEqual(notice?.getAttribute("role"), "alert", "BOOT-6: 案内は読み上げに伝わる（role=alert）");
    assertEqual(/時間がかかっています/.test(notice?.textContent || ""), true, "BOOT-7: 案内の文は「時間がかかっています」");
    notice.querySelector("button").click();
    assertEqual(reloads, 1, "BOOT-8: ［もう一度読み込む］で読み直す");
    api.signalAppBootReady(document);
    assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-9: main.js が動き始めたら（READY_EVENT）案内を消す");
    assertEqual(document.documentElement.dataset.appBoot, "ready", "BOOT-10: main.js が動き始めた印（data-app-boot=ready）が付く");
    assertEqual(win.listeners.length, 0, "BOOT-11: 動き始めたら見張りをやめる（聞き手を外す）");
  });

  // 部品が読めなかった（main.js の script に error）→ すぐに案内。あとから「時間がかかっている」で上書きしない
  withCleanBootMark(() => {
    const win = createFakeWindow();
    api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => {} }).start();
    assertEqual(win.listeners.some((l) => l.type === "error" && l.capture === true), true, "BOOT-12: script の error は泡立たないので、capture で聞く");
    win.fireError({ id: "some-other-image" });
    assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-13: ほかの要素（画像など）の error では案内を出さない");
    win.fireError({ id: api.MAIN_SCRIPT_ID });
    assertEqual(document.getElementById(api.NOTICE_ID)?.dataset.kind, "failed", "BOOT-14: main.js の部品が読めなかったら、時間を待たずに「読み込めませんでした」を出す");
    win.fireTimers();
    assertEqual(document.getElementById(api.NOTICE_ID)?.dataset.kind, "failed", "BOOT-15: そのあと時間が来ても「時間がかかっています」で上書きしない");
    assertEqual(document.querySelectorAll(`#${api.NOTICE_ID}`).length, 1, "BOOT-16: 案内は1つだけ");
  });

  // 普通に起動した（時間内に動き始めた）→ 何も出さない
  withCleanBootMark(() => {
    const win = createFakeWindow();
    api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => {} }).start();
    api.signalAppBootReady(document);
    assertEqual(win.timers.size, 0, "BOOT-17: 時間内に動き始めたら時計を止める");
    win.fireTimers();
    win.fireError({ id: api.MAIN_SCRIPT_ID });
    assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-18: 動き始めたあとは何も出さない");
  });

  // 見張りより先に動き終わっていた
  withCleanBootMark(() => {
    document.documentElement.dataset.appBoot = "ready";
    const win = createFakeWindow();
    api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => {} }).start();
    assertEqual(win.timers.size + win.listeners.length, 0, "BOOT-19: 既に動き始めていたら見張りを始めない");
  });

  assertEqual(/部品を読み込めませんでした/.test(api.bootNoticeText("failed")), true, "BOOT-20: 読めなかったときの文");

  // 自分の部品（/js/）の文法エラー・import 名の不一致 → 電波の案内ではなく「ブラウザを更新して」
  const BASE = "https://example.github.io/equal-love-intro-quiz/index.html";
  assertEqual(
    [
      api.isOwnAppScriptUrl("https://example.github.io/equal-love-intro-quiz/js/previewBuild.js", BASE),
      api.isOwnAppScriptUrl("https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js", BASE),
      api.isOwnAppScriptUrl("https://example.github.io/equal-love-intro-quiz/index.html", BASE),
      api.isOwnAppScriptUrl("", BASE),
      api.isOwnAppScriptUrl(undefined, BASE),
    ],
    [true, false, false, false, false],
    "BOOT-21: 自分の部品＝同じ場所の /js/ の下だけ（外の部品・ページ自身・filename なしは違う）"
  );
  assertEqual(
    [
      api.isOwnAppScriptError({ filename: "", message: "SyntaxError: Importing binding name 'x' is not found." }, BASE),
      api.isOwnAppScriptError({ filename: "", message: "Script error." }, BASE),
      api.isOwnAppScriptError({ filename: "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js", message: "SyntaxError: x" }, BASE),
      api.isOwnAppScriptError(null, BASE),
    ],
    [true, false, false, false],
    "BOOT-21b: filename が空の SyntaxError（WebKit の import 名の不一致）は自分の部品の失敗、外の部品の隠された \"Script error.\" は違う"
  );
  assertEqual(/ブラウザを更新/.test(api.bootNoticeText("unsupported")) && /作者に知らせて/.test(api.bootNoticeText("unsupported")), true, "BOOT-22: ブラウザで読めないときの文（更新・作者に知らせる）");
  withCleanBootMark(() => {
    const win = createFakeWindow();
    api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => {} }).start();
    win.fireWindowError("https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js");
    assertEqual(document.getElementById(api.NOTICE_ID), null, "BOOT-23: 外の部品（gstatic）からの window の error では「ブラウザを更新して」を出さない");
    win.fireWindowError("https://example.github.io/equal-love-intro-quiz/js/previewBuild.js");
    assertEqual(document.getElementById(api.NOTICE_ID)?.dataset.kind, "unsupported", "BOOT-24: 自分の部品の文法エラーなどは、時間を待たずに「ブラウザを更新して」を出す");
    win.fireError({ id: api.MAIN_SCRIPT_ID });
    win.fireTimers();
    assertEqual(document.getElementById(api.NOTICE_ID)?.dataset.kind, "unsupported", "BOOT-25: そのあと電波の案内・時間の案内で上書きしない");
  });
  withCleanBootMark(() => {
    const win = createFakeWindow();
    api.createBootWatchdog(document, win, { slowMs: 20000, reload: () => {} }).start();
    win.fireTimers();
    win.fireWindowError("https://example.github.io/equal-love-intro-quiz/js/main.js");
    assertEqual(document.getElementById(api.NOTICE_ID)?.dataset.kind, "unsupported", "BOOT-26: 「時間がかかっています」のあとでも、自分の部品の失敗なら「ブラウザを更新して」に変える");
  });
  // env() を知らない古い iOS でも見えるよう、bottom:8px を calc(env()) より前に書く（文で確かめる）
  const source = await fetch("./js/bootWatchdog.js", { cache: "no-store" }).then((r) => r.text());
  assertEqual(/bottom:8px;bottom:calc\(8px \+ env\(safe-area-inset-bottom/.test(source), true, "BOOT-27: 案内の位置は bottom:8px を先に書き、そのあと env() つきで上書きする");
}

// index.html・main.js・sw.js のつながり（文字で確かめる）
export async function runBootWatchdogWiringTests() {
  const [html, main, sw] = await Promise.all(["./index.html", "./js/main.js", "./sw.js"].map((u) => fetch(u, { cache: "no-store" }).then((r) => r.text())));
  const watchdogAt = html.indexOf('<script src="js/bootWatchdog.js"></script>');
  const mainAt = html.indexOf('<script type="module" src="js/main.js" id="app-main-script"></script>');
  assertEqual(watchdogAt > 0 && mainAt > watchdogAt, true, "BOOT-W1: index.html は見張り（普通の script）を main.js より前に読み、main.js に id=app-main-script を付ける");
  const firstStatement = main.split("\n").find((line) => line && !/^(import |\/\/|\s|\}|\)|"|')/.test(line));
  assertEqual(firstStatement, 'document.documentElement.dataset.appBoot = "ready";', "BOOT-W2: main.js が最初にすることは「動き始めた」印を付けること");
  assertEqual(main.includes('document.dispatchEvent(new Event("equallove:app-boot-ready"));'), true, "BOOT-W3: main.js は見張りと同じ名前のイベントを出す");
  assertEqual(window.EqualLoveBootWatchdog?.READY_EVENT, "equallove:app-boot-ready", "BOOT-W4: 見張りが聞くイベントの名前が main.js と同じ");
  assertEqual(sw.includes('"./js/bootWatchdog.js"'), true, "BOOT-W5: 見張りはオフラインでも読めるよう sw.js の APP_SHELL に入っている");
}

// ホームの音源の数：IndexedDB から読めなかったとき、「確認中…」のまま出し続けない（文で確かめる）。
// getImportedSongIds() を失敗させる仕組みがテストに無いため、ここではつながりだけを確かめる（本物の失敗は未確認）。
export async function runHomeAudioCountFailureWiringTests() {
  const home = await fetch("./js/homeScreen.js", { cache: "no-store" }).then((r) => r.text());
  const refresh = home.slice(home.indexOf("export async function refreshHomeDeviceData()"), home.indexOf("// ---- 目次 ----"));
  assertEqual(/catch \{\s*importedSongIds = null;\s*importedSongIdsLoadFailed = true;/.test(refresh), true, "BOOT-H1: 音源の数を読めなかったら、読めなかった印を付ける（握りつぶさない）");
  assertEqual(/importedSongIds = await getImportedSongIds\(\);\s*importedSongIdsLoadFailed = false;/.test(refresh), true, "BOOT-H2: 読み直して読めたら印を外す");
  assertEqual(home.includes('importedSongIdsLoadFailed ? "音源の数を読めませんでした（ホームに戻ると読み直します）" : "音源の数を確認中…"'), true, "BOOT-H3: 読めなかったときは「確認中…」ではなく、読めなかったことを出す");
}
