// 【2026-12-04 v437】アプリを裏から戻したときにも新しい版を確かめる（js/serviceWorkerUpdateCheck.js）のテスト。
// 本物の Service Worker は使わず、にせものの登録（update() を数える）・にせものの document／window で確かめる。
// 実際の更新の流れ（v435 → v436・聖地の数 240 → 260・端末のデータが残る）は、C:\EqualLove-ai-lab\v437\sw\ の
// sw_fresh_test.py（Playwright）で確かめた。
import { createServiceWorkerUpdateChecker, watchForegroundForServiceWorkerUpdate, SW_UPDATE_CHECK_MIN_INTERVAL_MS } from "../js/serviceWorkerUpdateCheck.js";
import { assertEqual } from "./test-utils.js";

function fakeRegistration({ fail = false } = {}) {
  const registration = {
    updates: 0,
    update() {
      registration.updates += 1;
      return fail ? Promise.reject(new Error("offline")) : Promise.resolve(registration);
    },
  };
  return registration;
}

function fakeTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    fire(type, event = {}) {
      [...(listeners.get(type) ?? [])].forEach((listener) => listener(event));
    },
    count() {
      return [...listeners.values()].reduce((sum, set) => sum + set.size, 0);
    },
  };
}

export async function runServiceWorkerUpdateCheckTests() {
  console.log("--- 裏から戻したときにも新しい版を確かめる（js/serviceWorkerUpdateCheck.js） ---");

  // 1. 回数を抑える：開いた直後（markChecked）は確かめない。1分たったら確かめる
  {
    let clock = 1_000_000;
    const registration = fakeRegistration();
    const checker = createServiceWorkerUpdateChecker({ getRegistration: () => registration, now: () => clock });
    assertEqual(SW_UPDATE_CHECK_MIN_INTERVAL_MS, 60 * 1000, "SWU-1: 確かめる間隔は 1分");
    checker.markChecked();
    assertEqual([await checker.check(), registration.updates], ["throttled", 0], "SWU-1: ページを開いた直後（ブラウザが確かめた直後）は、もう一度は確かめない");
    clock += 59 * 1000;
    assertEqual([await checker.check(), registration.updates], ["throttled", 0], "SWU-1: 59秒後もまだ確かめない");
    clock += 1000;
    assertEqual([await checker.check(), registration.updates], ["checked", 1], "SWU-1: 1分たったら registration.update() で確かめる");
    assertEqual([await checker.check(), registration.updates], ["throttled", 1], "SWU-1: 確かめた直後は、続けて確かめない");
  }

  // 2. 途中のときは重ねない・電波が無くて失敗しても黙って続ける
  {
    let clock = 0;
    const registration = fakeRegistration();
    const checker = createServiceWorkerUpdateChecker({ getRegistration: () => registration, now: () => clock });
    const first = checker.check();
    clock += 120 * 1000;
    const second = await checker.check();
    assertEqual([await first, second, registration.updates], ["checked", "running", 1], "SWU-2: 確かめている途中にもう一度呼ばれても、重ねて確かめない");

    const offline = fakeRegistration({ fail: true });
    const offlineChecker = createServiceWorkerUpdateChecker({ getRegistration: () => offline, now: () => clock });
    assertEqual([await offlineChecker.check(), offline.updates], ["failed", 1], "SWU-2: 電波が無くて update() が失敗しても、エラーを外に出さない（\"failed\"）");
    clock += 60 * 1000;
    assertEqual([await offlineChecker.check(), offline.updates], ["failed", 2], "SWU-2: 失敗しても、1分たったらまた確かめる");
  }

  // 3. 登録がまだ無いときは何もしない（あとで登録できたら確かめる）
  {
    let registration = null;
    const checker = createServiceWorkerUpdateChecker({ getRegistration: () => registration, now: () => 0 });
    assertEqual(await checker.check(), "no-registration", "SWU-3: Service Worker の登録がまだ無いときは何もしない");
    registration = fakeRegistration();
    assertEqual([await checker.check(), registration.updates], ["checked", 1], "SWU-3: 登録が無かったときは間隔に数えない（登録できたらすぐ確かめられる）");
    assertEqual(await createServiceWorkerUpdateChecker({ getRegistration: () => ({}) }).check(), "no-registration", "SWU-3: update を持たない登録（古いブラウザ）では何もしない");
  }

  // 4. 見張り：見える状態に戻った・戻る／進むで復元された・電波が戻ったときだけ確かめる
  {
    const calls = [];
    const checker = { check: () => calls.push("check") };
    const docTarget = fakeTarget();
    const doc = { visibilityState: "hidden", addEventListener: docTarget.addEventListener, removeEventListener: docTarget.removeEventListener };
    const win = fakeTarget();
    const stop = watchForegroundForServiceWorkerUpdate({ checker, doc, win });
    docTarget.fire("visibilitychange");
    assertEqual(calls.length, 0, "SWU-4: 裏に回ったとき（hidden）は確かめない");
    doc.visibilityState = "visible";
    docTarget.fire("visibilitychange");
    assertEqual(calls.length, 1, "SWU-4: 見える状態に戻ったとき（visible）に確かめる（iPhone のホーム画面のアプリを切り替えて戻ったとき）");
    win.fire("pageshow", { persisted: false });
    assertEqual(calls.length, 1, "SWU-4: ふつうに開いたときの pageshow では確かめない（ブラウザが確かめるため）");
    win.fire("pageshow", { persisted: true });
    assertEqual(calls.length, 2, "SWU-4: 戻る・進むでページが復元されたとき（persisted）に確かめる");
    win.fire("online");
    assertEqual(calls.length, 3, "SWU-4: 電波が戻ったときに確かめる");
    stop();
    assertEqual([docTarget.count(), win.count()], [0, 0], "SWU-4: やめる関数で、見張りを全部外せる");
    assertEqual(typeof watchForegroundForServiceWorkerUpdate({ checker: null }), "function", "SWU-4: checker が無くても落ちない");
  }

  // 5. 配線：main.js が使っている・sw.js の事前保存の一覧にある・切り替えや読み込み直しはこのファイルではしない
  {
    const [main, sw, source] = await Promise.all(["js/main.js", "sw.js", "js/serviceWorkerUpdateCheck.js"].map((path) => fetch(path).then((response) => response.text())));
    const initBody = main.slice(main.indexOf("function initServiceWorker()"), main.indexOf("// 安全な画面（SAFE_SCREENS_FOR_UPDATE）に来るたびに"));
    assertEqual(
      [
        main.includes('from "./serviceWorkerUpdateCheck.js"'),
        initBody.includes("watchForegroundForServiceWorkerUpdate({ checker: serviceWorkerUpdateChecker })"),
        initBody.includes("serviceWorkerRegistration = registration;"),
        initBody.includes("serviceWorkerUpdateChecker.markChecked();"),
      ],
      [true, true, true, true],
      "SWU-5: main.js の initServiceWorker が、登録を渡し・開いたときを確かめた扱いにし・見張りを始める"
    );
    const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
    assertEqual(shell.includes('"./js/serviceWorkerUpdateCheck.js"'), true, "SWU-5: sw.js の事前保存の一覧に js/serviceWorkerUpdateCheck.js がある（電波が無くても起動できる）");
    const code = source.replace(/\/\/[^\n]*/g, "");
    assertEqual([code.includes("skipWaiting"), code.includes("reload("), code.includes("localStorage"), code.includes("indexedDB")], [false, false, false, false], "SWU-5: このファイルは確かめるだけ（切り替え・読み込み直し・端末のデータには触れない）");
  }
}
