// 【2026-12-04 v437】アプリを裏から戻したときにも新しい版を確かめる（js/serviceWorkerUpdateCheck.js）のテスト。
// 本物の Service Worker は使わず、にせものの登録（update() を数える）・にせものの document／window で確かめる。
// 実際の更新の流れ（v435 → v436・聖地の数 240 → 260・端末のデータが残る）は、C:\EqualLove-ai-lab\v437\sw\ の
// sw_fresh_test.py（Playwright）で確かめた。
import { createServiceWorkerUpdateChecker, watchForegroundForServiceWorkerUpdate, sendSkipWaitingIfReady, watchInstallingWorker, reloadWhenWorkerActivated, SW_RELOAD_MAX_WAIT_MS, SW_UPDATE_CHECK_MIN_INTERVAL_MS } from "../js/serviceWorkerUpdateCheck.js";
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
        /watchForegroundForServiceWorkerUpdate\(\{\s*checker: serviceWorkerUpdateChecker,/.test(initBody),
        initBody.includes("serviceWorkerRegistration = registration;"),
        initBody.includes("serviceWorkerUpdateChecker.markChecked();"),
      ],
      [true, true, true, true],
      "SWU-5: main.js の initServiceWorker が、登録を渡し・開いたときを確かめた扱いにし・見張りを始める"
    );
    const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
    assertEqual(shell.includes('"./js/serviceWorkerUpdateCheck.js"'), true, "SWU-5: sw.js の事前保存の一覧に js/serviceWorkerUpdateCheck.js がある（電波が無くても起動できる）");
    const code = source.replace(/\/\/[^\n]*/g, "");
    assertEqual(
      [(code.match(/skipWaiting/g) || []).length, code.includes("location"), code.includes("localStorage"), code.includes("indexedDB"), code.includes("sessionStorage")],
      [1, false, false, false, false],
      "SWU-5: このファイルは、合図（skipWaiting）を sendSkipWaitingIfReady の1か所で送るだけ（読み込み直しは main.js から渡された関数で行う・端末のデータには触れない）"
    );
    assertEqual(
      [
        main.includes("let hasAppliedPendingUpdate"),
        main.includes('waiting?.postMessage("skipWaiting")'),
        /function tryApplyPendingUpdate\(\) \{[\s\S]*?sendSkipWaitingIfReady\(\{[\s\S]*?SAFE_SCREENS_FOR_UPDATE\.has\(document\.body\.dataset\.screen\)/.test(main),
        initBody.includes("watchInstallingWorker(registration.installing, workerWatch);"),
        /addEventListener\("updatefound", \(\) => \{\s*watchInstallingWorker\(registration\.installing, workerWatch\);/.test(initBody),
        /onForeground: \(\) => \{\s*if \(serviceWorkerRegistration\?\.waiting\) handleUpdateReady\(serviceWorkerRegistration\);/.test(initBody),
        initBody.includes("reloadWhenWorkerActivated(navigator.serviceWorker.controller, () => window.location.reload());"),
      ],
      [false, false, true, true, true, true, true],
      "SWU-5: main.js：1回で「適用済み」にしない・合図は安全な画面の判断つきで送る・登録の完了の時点で入れている途中の版も見張る・アプリを戻したとき待機中の版を切り替える・切り替わったら有効になってから読み込み直す"
    );
  }

  // 6. 合図（skipWaiting）を送るのは、待機中の新しい版があって、安全な画面のときだけ。送れなかったときは「送った」にしない
  {
    const sent = [];
    const waiting = { postMessage: (message) => sent.push(message) };
    let safe = false;
    let flags = 0;
    const registration = { waiting: null };
    const args = { registration, isSafeNow: () => safe, onBeforeSend: () => (flags += 1) };
    assertEqual([sendSkipWaitingIfReady(args), sent.length, flags], [false, 0, 0], "SWU-6: 待機中の版が無い（入れている途中・切り替え済み）ときは送らない・お知らせの印も立てない");
    registration.waiting = waiting;
    assertEqual([sendSkipWaitingIfReady(args), sent.length, flags], [false, 0, 0], "SWU-6: 安全な画面でない（クイズ中など）ときは送らない");
    safe = true;
    assertEqual([sendSkipWaitingIfReady(args), sent, flags], [true, ["skipWaiting"], 1], "SWU-6: 待機中の版があり、安全な画面なら skipWaiting を送り、その前にお知らせの印を立てる");
    assertEqual([sendSkipWaitingIfReady(args), sent.length], [true, 2], "SWU-6: まだ待機中なら（前の合図が届かなかった）、次の機会にもう一度送れる");
    assertEqual([sendSkipWaitingIfReady({ registration, isSafeNow: null }), sendSkipWaitingIfReady({}), sent.length], [false, false, 2], "SWU-6: 安全かどうか分からない・登録が無いときは送らない");
  }

  // 7. 入れている途中の版の見張り：待機中（installed）になって、ページが受け持たれているときだけ知らせる
  {
    const make = () => {
      const target = fakeTarget();
      return { state: "installing", addEventListener: target.addEventListener, fire: (state) => { worker.state = state; target.fire("statechange"); } };
    };
    let worker = make();
    let controlled = true;
    const calls = [];
    const watch = { isControlled: () => controlled, onInstalled: () => calls.push(worker.state) };
    assertEqual(watchInstallingWorker(worker, watch), true, "SWU-7: 入れている途中の版を見張れる");
    worker.fire("installing");
    worker.fire("installed");
    assertEqual(calls, ["installed"], "SWU-7: 待機中（installed）になったら知らせる");
    worker = make();
    controlled = false;
    watchInstallingWorker(worker, watch);
    worker.fire("installed");
    assertEqual(calls.length, 1, "SWU-7: 初めて入れたとき（ページがまだ受け持たれていない）は知らせない");
    assertEqual([watchInstallingWorker(null, watch), watchInstallingWorker(make(), {})], [false, false], "SWU-7: 版が無い・知らせ先が無いときは何もしない");
  }

  // 8. アプリを戻したとき：間隔で確かめないときも、待機中の版の切り替えの機会（onForeground）は毎回ある
  {
    const order = [];
    const checker = { check: () => order.push("check") };
    const docTarget = fakeTarget();
    const doc = { visibilityState: "visible", addEventListener: docTarget.addEventListener, removeEventListener: docTarget.removeEventListener };
    const win = fakeTarget();
    const stop = watchForegroundForServiceWorkerUpdate({ checker, onForeground: () => order.push("foreground"), doc, win });
    docTarget.fire("visibilitychange");
    win.fire("online");
    assertEqual(order, ["foreground", "check", "foreground", "check"], "SWU-8: 戻したとき、まず待機中の版の切り替えを試し、それから新しい版を確かめる");
    stop();
    const failing = watchForegroundForServiceWorkerUpdate({ checker, onForeground: () => { throw new Error("x"); }, doc, win });
    docTarget.fire("visibilitychange");
    assertEqual(order.slice(-1), ["check"], "SWU-8: 切り替えの試みが失敗しても、確かめることは続ける");
    failing();
  }

  // 9. 切り替わったら、新しい Service Worker が有効（activated）になってから読み込み直す（最長5秒）
  {
    const target = fakeTarget();
    const worker = { state: "activating", addEventListener: target.addEventListener };
    const timers = [];
    let reloads = 0;
    reloadWhenWorkerActivated(worker, () => (reloads += 1), { setTimer: (fn, ms) => timers.push([fn, ms]) });
    assertEqual([reloads, timers.map(([, ms]) => ms)], [0, [SW_RELOAD_MAX_WAIT_MS]], "SWU-9: 有効にしている途中（activating）は、すぐには読み込み直さない（最長5秒待つ）");
    worker.state = "activated";
    target.fire("statechange");
    assertEqual(reloads, 1, "SWU-9: 有効（activated）になったら読み込み直す");
    timers.forEach(([fn]) => fn());
    target.fire("statechange");
    assertEqual(reloads, 1, "SWU-9: 5秒の見張りが後から来ても、読み込み直しは1回だけ");

    const stuck = { state: "activating", addEventListener: fakeTarget().addEventListener };
    const stuckTimers = [];
    let stuckReloads = 0;
    reloadWhenWorkerActivated(stuck, () => (stuckReloads += 1), { setTimer: (fn, ms) => stuckTimers.push(fn) });
    stuckTimers.forEach((fn) => fn());
    assertEqual(stuckReloads, 1, "SWU-9: 5秒たっても有効にならないときは、待たずに読み込み直す（今までと同じ動き）");

    let immediate = 0;
    reloadWhenWorkerActivated({ state: "activated", addEventListener() {} }, () => (immediate += 1));
    reloadWhenWorkerActivated(null, () => (immediate += 1));
    assertEqual([immediate, SW_RELOAD_MAX_WAIT_MS], [2, 5000], "SWU-9: すでに有効・Service Worker が分からないときは、すぐ読み込み直す");
  }

  // 10. sw.js：キャッシュから返すときは見出しを Cache-Control: no-cache に替える（WebKit のメモリーのキャッシュが古い版の応答を使い回さないように）
  // sw.js はページから import できない（self に見張りを付ける）ので、関数の文だけを取り出して本物の Response で確かめる
  {
    const sw = await (await fetch("sw.js")).text();
    const source = /function withNoCacheHeaders\(response\) \{[\s\S]*?\n\}/.exec(sw)?.[0] ?? "";
    const withNoCacheHeaders = source ? new Function(`${source}; return withNoCacheHeaders;`)() : null;
    assertEqual(typeof withNoCacheHeaders, "function", "SWU-10: sw.js に withNoCacheHeaders がある");
    if (withNoCacheHeaders) {
      const original = new Response("export const SEICHI_SHOWN_SPOT_COUNT = 260;", { status: 200, statusText: "OK", headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "max-age=600", Expires: "Fri, 04 Dec 2026 08:47:36 GMT", ETag: '"6b125cca-234"' } });
      const changed = withNoCacheHeaders(original);
      assertEqual(
        [changed.status, changed.statusText, changed.headers.get("Cache-Control"), changed.headers.get("Expires"), changed.headers.get("Content-Type"), changed.headers.get("ETag"), await changed.text()],
        [200, "OK", "no-cache", null, "application/javascript; charset=utf-8", '"6b125cca-234"', "export const SEICHI_SHOWN_SPOT_COUNT = 260;"],
        "SWU-10: 見出しの Cache-Control だけ no-cache に替え（Expires は外す）、状態・種類・ETag・本文はそのまま"
      );
      const failed = Response.error();
      assertEqual([withNoCacheHeaders(failed) === failed, withNoCacheHeaders(null)], [true, null], "SWU-10: 失敗の応答（状態 0）・応答が無いときは、そのまま返す");
    }
    assertEqual(
      sw.includes("caches.match(event.request).then((cachedResponse) => (cachedResponse ? withNoCacheHeaders(cachedResponse) : fetch(event.request)))"),
      true,
      "SWU-10: fetch の受け持ちで、キャッシュから返すときだけ withNoCacheHeaders を通す（ネットから取るときはそのまま）"
    );
  }
}
