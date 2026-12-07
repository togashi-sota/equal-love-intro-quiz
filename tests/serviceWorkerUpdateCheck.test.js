// 【2026-12-04 v437】アプリを裏から戻したときにも新しい版を確かめる（js/serviceWorkerUpdateCheck.js）のテスト。
// 本物の Service Worker は使わず、にせものの登録（update() を数える）・にせものの document／window で確かめる。
// 実際の更新の流れ（v435 → v436・聖地の数 240 → 260・端末のデータが残る）は、C:\EqualLove-ai-lab\v437\sw\ の
// sw_fresh_test.py（Playwright）で確かめた。
import {
  createServiceWorkerUpdateChecker,
  watchForegroundForServiceWorkerUpdate,
  sendSkipWaitingIfReady,
  watchInstallingWorker,
  reloadWhenWorkerActivated,
  SW_RELOAD_MAX_WAIT_MS,
  SW_UPDATE_CHECK_MIN_INTERVAL_MS,
  isMusicBusyStatus,
  MUSIC_BUSY_STATUSES,
  createStorageWriteTracker,
  createUpdateBlockerLock,
  UPDATE_BLOCKER_LOCK_NAME,
  decideControllerChange,
  askServiceWorkerVersion,
  describeAppVersionLine,
} from "../js/serviceWorkerUpdateCheck.js";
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
      [(code.match(/skipWaiting/g) || []).length, code.includes("location"), code.includes("localStorage"), code.includes("indexedDB"), code.includes("sessionStorage"), code.includes(".put("), code.includes(".delete(")],
      [1, false, false, false, false, false, false],
      "SWU-5: このファイルは、合図（skipWaiting）を sendSkipWaitingIfReady の1か所で送るだけ（読み込み直しは main.js から渡された関数で行う・端末のデータは読み書きしない。IndexedDB の書き込みは数えるだけ）"
    );
    assertEqual(
      [
        main.includes("let hasAppliedPendingUpdate"),
        main.includes('waiting?.postMessage("skipWaiting")'),
        /function tryApplyPendingUpdate\(\) \{[\s\S]*?if \(!isUpdateSafeNow\(\)\) return;[\s\S]*?othersBlocking\(\)[\s\S]*?sendSkipWaitingIfReady\(\{[\s\S]*?isSafeNow: \(\) => isUpdateSafeNow\(\)/.test(main),
        /function isUpdateSafeNow\(\) \{\s*return SAFE_SCREENS_FOR_UPDATE\.has\(document\.body\.dataset\.screen\) && !isMusicPlaybackBusy\(\) && !storageWriteTracker\.isBusy\(\);/.test(main),
        initBody.includes("watchInstallingWorker(registration.installing, workerWatch);"),
        /addEventListener\("updatefound", \(\) => \{\s*watchInstallingWorker\(registration\.installing, workerWatch\);/.test(initBody),
        /onForeground: \(\) => \{\s*if \(serviceWorkerRegistration\?\.waiting\) handleUpdateReady\(serviceWorkerRegistration\);/.test(initBody),
        /function reloadForActivatedUpdate\(\) \{[\s\S]*?reloadWhenWorkerActivated\(navigator\.serviceWorker\.controller, \(\) => window\.location\.reload\(\)\);/.test(main),
      ],
      [false, false, true, true, true, true, true, true],
      "SWU-5: main.js：1回で「適用済み」にしない・合図は安全なとき（安全な画面・音楽が止まっている・保存の途中でない）だけ、ほかのページが安全でないなら送らない・登録の完了の時点で入れている途中の版も見張る・アプリを戻したとき待機中の版を切り替える・切り替わったら有効になってから読み込み直す"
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
      [sw.includes("event.respondWith(respondFromAppShell(event.request));"), sw.includes("return cachedResponse ? withNoCacheHeaders(cachedResponse) : fetch(request);")],
      [true, true],
      "SWU-10: fetch の受け持ちで、キャッシュから返すときだけ withNoCacheHeaders を通す（ネットから取るときはそのまま）"
    );
  }

  // 11. 音楽（連続再生）が鳴っている・読み込み中・一時停止中は、ホームでも切り替えない
  {
    assertEqual(
      ["loading", "playing", "paused", "interrupted"].map(isMusicBusyStatus),
      [true, true, true, true],
      "SWU-11: 音楽が鳴っている・読み込み中・一時停止中（本人の一時停止・ほかの音声・通話など）は、再生キューが残っているので切り替えない"
    );
    assertEqual(
      ["idle", "finished", "empty", "error", undefined, null].map(isMusicBusyStatus),
      [false, false, false, false, false, false],
      "SWU-11: 止めた・最後まで再生した・曲が無い・再生できない（またはまだ何も選んでいない）ときは切り替えてよい"
    );
    assertEqual(MUSIC_BUSY_STATUSES.length, 4, "SWU-11: 切り替えない音楽の状態は4つ");
  }

  // 12. 保存（IndexedDB の書き込み）の途中は切り替えない：readwrite の transaction を、complete か abort まで数える
  {
    const made = [];
    const proto = {
      transaction(storeNames, mode) {
        const target = fakeTarget();
        const tx = { storeNames, mode, addEventListener: target.addEventListener, fire: target.fire };
        made.push(tx);
        return tx;
      },
    };
    const idle = [];
    const tracker = createStorageWriteTracker({ idbDatabasePrototype: proto, onIdle: () => idle.push(tracker.count()) });
    const db = Object.create(proto);
    const read = db.transaction("photos", "readonly");
    const read2 = db.transaction("photos");
    assertEqual([tracker.isBusy(), read.mode, read2.mode], [false, "readonly", undefined], "SWU-12: 読むだけ（readonly・省略）は数えない。元の transaction の結果をそのまま返す");
    const write1 = db.transaction(["photos", "works"], "readwrite");
    const write2 = db.transaction("albums", "readwrite");
    assertEqual([tracker.isBusy(), tracker.count()], [true, 2], "SWU-12: 書き込み（readwrite）の途中は「保存の途中」");
    write1.fire("complete");
    assertEqual([tracker.count(), idle], [1, []], "SWU-12: 1つ終わっても、まだ途中のものがあれば「保存の途中」のまま");
    write2.fire("abort");
    assertEqual([tracker.isBusy(), idle], [false, [0]], "SWU-12: 失敗（abort）でも終わりとして数え、全部終わったら切り替えの取り直し（onIdle）を呼ぶ");
    write2.fire("abort");
    assertEqual([tracker.count(), idle.length], [0, 1], "SWU-12: 同じ書き込みの終わりの知らせが2回来ても、数はずれない");
    const again = createStorageWriteTracker({ idbDatabasePrototype: proto });
    db.transaction("photos", "readwrite");
    assertEqual([tracker.count(), again.count()], [1, 0], "SWU-12: 2回目に作っても、transaction を二重に包まない（最初の見張りだけが数える）");
    const end = tracker.begin();
    assertEqual(tracker.count(), 2, "SWU-12: 外から1件の作業を数えられる");
    end();
    end();
    assertEqual(tracker.count(), 1, "SWU-12: 終わりの関数を2回呼んでも1回だけ減る");
    assertEqual(createStorageWriteTracker({ idbDatabasePrototype: null }).isBusy(), false, "SWU-12: IndexedDB が無い環境でも落ちない（いつも「途中でない」）");
  }

  // 13. ほかのページ（Safari のタブ・ホーム画面のアプリ）との札（Web Locks）
  {
    const held = [];
    const requests = [];
    const locks = {
      request(name, options, callback) {
        const entry = { name, mode: options.mode };
        requests.push(entry);
        held.push(entry);
        return Promise.resolve(callback({ name })).then(() => held.splice(held.indexOf(entry), 1));
      },
      query: async () => ({ held: held.slice(), pending: [] }),
    };
    const settle = async () => {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    };
    const lock = createUpdateBlockerLock({ locks });
    const other = createUpdateBlockerLock({ locks });
    assertEqual([lock.supported, UPDATE_BLOCKER_LOCK_NAME, await lock.othersBlocking()], [true, "equal-love-update-blocker", false], "SWU-13: だれも安全でない画面にいなければ、ほかのページは止めていない");
    other.setBlocking(true);
    await settle();
    assertEqual([requests.map((r) => [r.name, r.mode]), await lock.othersBlocking()], [[["equal-love-update-blocker", "shared"]], true], "SWU-13: ほかのページがクイズ中など（札を持っている）なら「止めている」");
    other.setBlocking(true);
    assertEqual(requests.length, 1, "SWU-13: 同じ状態をもう一度知らせても、札を二重に取らない");
    other.setBlocking(false);
    await settle();
    assertEqual([held.length, await lock.othersBlocking()], [0, false], "SWU-13: ほかのページが安全になったら札を返し、止めていない");
    lock.setBlocking(true);
    await settle();
    assertEqual(await lock.othersBlocking(), false, "SWU-13: 自分が持っている札は「ほかのページ」に数えない");
    other.setBlocking(true);
    await settle();
    other.setBlocking(false);
    assertEqual(await other.othersBlocking(), true, "SWU-13: 札を返した直後に確かめても、自分の返す途中の札は数えない（数えるのはまだ持っているほかのページの札だけ）");
    lock.setBlocking(false);
    assertEqual(await other.othersBlocking(), false, "SWU-13: 返し終わるのを待ってから確かめる（返した直後の確かめで「ほかのページが止めている」と間違えない）");
    lock.setBlocking(false);
    await settle();
    const none = createUpdateBlockerLock({ locks: null });
    none.setBlocking(true);
    assertEqual([none.supported, await none.othersBlocking()], [false, false], "SWU-13: Web Locks が無い端末では、今までどおり（ほかのページを気にせず切り替える）");
    const broken = createUpdateBlockerLock({ locks: { request: () => Promise.reject(new Error("x")), query: () => Promise.reject(new Error("x")) } });
    broken.setBlocking(true);
    assertEqual(await broken.othersBlocking(), false, "SWU-13: 札の確かめに失敗しても落ちない（切り替えは今までどおり）");
  }

  // 14. 切り替わった（controllerchange）ときの動き
  {
    assertEqual(decideControllerChange({ hadPreviousController: false, isSafeNow: () => false }), "none", "SWU-14: 初めて入れたとき（前は受け持つ Service Worker が無かった）は読み込み直さない（ページはもう最新）");
    assertEqual(decideControllerChange({ hadPreviousController: true, isSafeNow: () => true }), "reload", "SWU-14: 前の版から切り替わり、今安全なら読み込み直す");
    assertEqual(decideControllerChange({ hadPreviousController: true, isSafeNow: () => false }), "defer", "SWU-14: ほかのページから切り替えが起き、このページがクイズ中などなら、今は読み込み直さず安全になってから");
    assertEqual(decideControllerChange({ hadPreviousController: true }), "defer", "SWU-14: 安全か分からないときは読み込み直さない");
  }

  // 15. main.js の配線：画面が変わった・音楽が止まった・保存が終わったときに取り直す／切り替えが届いたときの3つの動き
  {
    const main = await (await fetch("js/main.js")).text();
    assertEqual(
      [
        /onScreenChange\(\(\) => \{\s*onUpdateSafetyMayHaveChanged\(\);/.test(main),
        /onContinuousPlaybackStateChange\(\(\) => \{\s*onUpdateSafetyMayHaveChanged\(\);/.test(main),
        main.includes("createStorageWriteTracker({ onIdle: () => setTimeout(onUpdateSafetyMayHaveChanged, 0) })"),
        /function onUpdateSafetyMayHaveChanged\(\) \{\s*refreshUpdateBlocker\(\);\s*if \(backClickScreenBefore !== null \|\| !isUpdateSafeNow\(\)\) return;\s*if \(reloadPendingAfterControllerChange\) \{/.test(main),
        /function refreshUpdateBlocker\(\) \{\s*updateBlockerLock\.setBlocking\(!SAFE_SCREENS_FOR_UPDATE\.has\(document\.body\.dataset\.screen\) \|\| isMusicPlaybackBusy\(\)\);/.test(main),
        /const action = decideControllerChange\(\{\s*hadPreviousController: Boolean\(previousController\),\s*isSafeNow: \(\) => isUpdateSafeNow\(\) && backClickScreenBefore === null,/.test(main),
        /if \(action === "reload"\) reloadForActivatedUpdate\(\);\s*else if \(action === "defer"\) reloadPendingAfterControllerChange = true;/.test(main),
        /const UPDATE_RETRY_WHEN_OTHERS_BUSY_MS = 15 \* 1000;/.test(main) && /if \(othersBusy\) \{\s*if \(!updateRetryTimer\) \{\s*updateRetryTimer = setTimeout\(\(\) => \{\s*updateRetryTimer = null;\s*tryApplyPendingUpdate\(\);/.test(main),
      ],
      [true, true, true, true, true, true, true, true],
      "SWU-15: main.js：画面が変わった・音楽の状態が変わった・保存が終わったら取り直す／ほかのページへ札を見せる／切り替えが届いたら「初めて＝何もしない・安全＝読み込み直す・安全でない＝あとで」／ほかのページが止めている間は15秒ごとに確かめ直す（閉じられた場合も）"
    );
    const sectionStart = main.indexOf("const SAFE_SCREENS_FOR_UPDATE = new Set([");
    const safe = main.slice(sectionStart, main.indexOf("]);", sectionStart));
    assertEqual(
      [...safe.matchAll(/"([A-Za-z]+)"/g)].map((match) => match[1]),
      ["start", "onlineBattleEntry", "onlineBattleLobby", "onlineBattleResult", "onlineInstantBattleResult", "onlineInstantCoopBattleResult", "onlineLyricsBattleResult"],
      "SWU-15: 安全な画面の一覧（本人の決まり）は変えていない"
    );
  }

  // 16. sw.js：この版の箱だけから返す（古い版の箱が残っていても混ざらない）・? 付きでページを開いてもこの版の index.html
  {
    const sw = await (await fetch("sw.js")).text();
    const source = /async function respondFromAppShell\(request\) \{[\s\S]*?\n\}/.exec(sw)?.[0] ?? "";
    assertEqual(Boolean(source), true, "SWU-16: sw.js に respondFromAppShell がある");
    const stored = {
      "http://x/index.html": "new-index",
      "http://x/": "new-root",
      "http://x/js/main.js": "new-main",
    };
    const opened = [];
    const fakeCaches = {
      open: async (name) => {
        opened.push(name);
        return {
          match: async (request, options = {}) => {
            const url = options.ignoreSearch ? request.url.split("?")[0] : request.url;
            return name === "app-v-new" && stored[url] ? new Response(stored[url]) : undefined;
          },
        };
      },
      match: () => {
        throw new Error("caches.match（全部の箱を探す）は使わない");
      },
    };
    const fetched = [];
    const respond = source
      ? new Function("caches", "CACHE_NAME", "withNoCacheHeaders", "fetch", `${source}; return respondFromAppShell;`)(
          fakeCaches,
          "app-v-new",
          (response) => response,
          async (request) => {
            fetched.push(request.url);
            return new Response("network");
          }
        )
      : null;
    if (respond) {
      const text = async (request) => (await respond(request)).text();
      assertEqual(
        [await text({ url: "http://x/js/main.js", mode: "cors" }), await text({ url: "http://x/index.html?seichi=tokyo-dome", mode: "navigate" }), await text({ url: "http://x/?calltext=on", mode: "navigate" }), fetched],
        ["new-main", "new-index", "new-root", []],
        "SWU-16: この版の箱から返す。? 付きでページを開いた（共有リンク・?calltext=on）ときも、この版の index.html（ネットの新しい HTML と箱の古い JS が混ざらない・電波が無くても開ける）"
      );
      assertEqual(
        [await text({ url: "http://x/js/main.js?v=2", mode: "cors" }), await text({ url: "http://x/assets/extra.webp", mode: "no-cors" }), fetched, [...new Set(opened)]],
        ["network", "network", ["http://x/js/main.js?v=2", "http://x/assets/extra.webp"], ["app-v-new"]],
        "SWU-16: ページを開く以外の ? 付き・箱に無いものはネットから取る。見るのはこの版の箱だけ"
      );
    }
    assertEqual(sw.replace(/\/\/[^\n]*/g, "").includes("caches.match("), false, "SWU-16: sw.js は caches.match（全部の箱を、古い版の箱から順に探す）を使わない");
  }

  // 17. sw.js：有効にする（activate）とき、古い版の箱の片付けと claim を最長3秒しか待たない（止まっても新しい版が働ける）
  {
    const sw = await (await fetch("sw.js")).text();
    const waitSource = /function waitAtMost\(promise, ms\) \{[\s\S]*?\n\}/.exec(sw)?.[0] ?? "";
    const waitAtMost = waitSource ? new Function(`${waitSource}; return waitAtMost;`)() : null;
    assertEqual(typeof waitAtMost, "function", "SWU-17: sw.js に waitAtMost がある");
    if (waitAtMost) {
      const started = Date.now();
      const result = await waitAtMost(new Promise(() => {}), 30);
      assertEqual([result, Date.now() - started >= 25], [undefined, true], "SWU-17: 終わらない片付け・claim があっても、決めた時間で有効にする");
      assertEqual(await waitAtMost(Promise.resolve("done"), 1000), "done", "SWU-17: 早く終われば、すぐ有効にする");
    }
    const activateStart = sw.indexOf('self.addEventListener("activate"');
    const activate = sw.slice(activateStart, sw.indexOf("\n});", activateStart));
    assertEqual(
      [
        /const ACTIVATE_WAIT_LIMIT_MS = 3000;/.test(sw),
        activate.includes("event.waitUntil(waitAtMost(Promise.all([cleaning, claiming]), ACTIVATE_WAIT_LIMIT_MS));"),
        activate.includes("deleteOldAppCaches()"),
        activate.includes("self.clients.claim()"),
        /function isOldAppCacheName\(key\) \{\s*return key !== CACHE_NAME && key !== YOUTUBE_DATA_CACHE_NAME && key !== OFFICIAL_NEWS_DATA_CACHE_NAME( && key !== SEICHI_PHOTO_CACHE_NAME && key !== FONT_CACHE_NAME( && key !== FIREBASE_SDK_CACHE_NAME)?)?;/.test(sw), // 【v438 統合】性能の担当の写真・文字の形の箱も残す
      ],
      [true, true, true, true, true],
      "SWU-17: 片付け（この版・YouTube・最新情報の箱は残す。今までと同じ）と claim は続けるが、有効にするのは最長3秒しか待たない"
    );
  }

  // 18. 今動いているアプリの版を確かめる（データの状態を確かめるの1行目）。ブラウザのデータを消さずに「新しい版になったか」が分かる
  {
    const replying = {
      postMessage(message, ports) {
        if (message?.type === "getAppVersion") ports[0].postMessage({ version: "v438" });
      },
    };
    assertEqual(await askServiceWorkerVersion(replying), "v438", "SWU-18: Service Worker に聞くと、その版（CACHE_VERSION）が返る");
    const silent = { postMessage() {} };
    assertEqual(await askServiceWorkerVersion(silent, { timeoutMs: 20 }), null, "SWU-18: 答えない Service Worker（v437 まで）は、少し待って「分からない」");
    assertEqual([await askServiceWorkerVersion(null), await askServiceWorkerVersion({ postMessage() { throw new Error("x"); } })], [null, null], "SWU-18: Service Worker が無い・送れないときも落ちない");
    assertEqual(
      [
        describeAppVersionLine({ running: "v438" }),
        describeAppVersionLine({ running: "v438", waiting: "v439" }),
        describeAppVersionLine({ running: "v438", waiting: true }),
        describeAppVersionLine({}),
      ],
      [
        "アプリの版：v438",
        "アプリの版：v438（新しい版 v439 が届いています。ホームに戻ると切り替わります）",
        "アプリの版：v438（新しい版が届いています。ホームに戻ると切り替わります）",
        "アプリの版：確かめられませんでした",
      ],
      "SWU-18: 画面の1行（新しい版が届いて待っていれば、ホームに戻ると切り替わることも）"
    );
    const [sw, main, guide] = await Promise.all(["sw.js", "js/main.js", "js/data/guideContent.js"].map((path) => fetch(path).then((response) => response.text())));
    assertEqual(
      [
        /if \(event\.data && event\.data\.type === "getAppVersion" && event\.ports && event\.ports\[0\]\) \{\s*event\.ports\[0\]\.postMessage\(\{ version: CACHE_VERSION \}\);/.test(sw),
        main.includes("lines.unshift(await describeRunningAppVersion());"),
        guide.includes('id: "troubleAppUpdate"') && guide.includes("アプリの入れ直しはしないでください"),
      ],
      [true, true, true],
      "SWU-18: sw.js が版を答える・データの状態の1行目に出す・ガイド「困ったとき」に、消去や入れ直しをしない待ち方・確かめ方がある"
    );
  }
}
