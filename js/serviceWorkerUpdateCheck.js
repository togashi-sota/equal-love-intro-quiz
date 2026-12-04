// 【2026-12-04 v437 更新の確かめ】アプリを「裏から戻した」ときにも、新しい版が公開されていないかを確かめる。
//
// 【なぜ要るか】
// ブラウザが Service Worker の新しい版（sw.js）を確かめに行くのは、ふつう「ページを開いた・読み込み直した」ときだけ
// （ほかは前の確認から 24 時間たったとき）。iPhone のホーム画面のアプリは、ほかのアプリから切り替えて戻るだけでは
// ページを読み込み直さないことが多く、その間は何時間でも古い版（例：聖地の数が古い「240か所」）のまま見え続けた
// （v435 → v436 の更新の確かめで、読み込み直さずに戻しただけでは 60 秒待っても sw.js を一度も確かめに行かなかった）。
// そこで、画面が見える状態に戻ったとき（visibilitychange）・ページが戻る・進むで復元されたとき（pageshow の persisted）・
// 電波が戻ったとき（online）に、registration.update() で sw.js を確かめに行く。
//
// 【安全性】update() は sw.js を確かめて、変わっていれば新しい版を「入れる（install）」だけ。
// 切り替えの合図（skipWaiting）を送るのは、js/main.js が「安全な画面にいる」と判断したときだけ（下の sendSkipWaitingIfReady。
// 安全かどうかの判断は main.js の SAFE_SCREENS_FOR_UPDATE のまま）。ページの読み込み直しは main.js の controllerchange が行う。
// このファイルは localStorage・IndexedDB（写真・音源・履歴など）には触れない。電波が無いときの失敗は黙って無視する。
//
// 【下の2つ（2026-12-04 v437 で main.js から移した・直した）】
// - sendSkipWaitingIfReady：待機中の新しい版があるときだけ合図を送る（無いときは「送った」にしない＝あとで送り直せる）
// - watchInstallingWorker：入れている途中の新しい版が「待機中」になったら知らせる（登録の完了より先に入れ始めていた場合にも使う）
// - reloadWhenWorkerActivated：切り替わったあと、新しい版が有効（activated）になってから読み込み直す（最長5秒）
//
// 【回数を抑える】前に確かめてから SW_UPDATE_CHECK_MIN_INTERVAL_MS（1分）たつまでは確かめない
// （ページを開いたときはブラウザ自身が確かめるので、そのときも「確かめた」に数える）。

export const SW_UPDATE_CHECK_MIN_INTERVAL_MS = 60 * 1000;

// getRegistration：今の Service Worker の登録（まだ無ければ null）を返す関数
// now：今の時刻（ミリ秒。テストで差し替える）
export function createServiceWorkerUpdateChecker({ getRegistration, now = () => Date.now(), minIntervalMs = SW_UPDATE_CHECK_MIN_INTERVAL_MS } = {}) {
  let lastCheckedAt = -Infinity;
  let running = null;

  return {
    // ページを開いた（＝ブラウザが確かめた）ときに呼ぶ
    markChecked() {
      lastCheckedAt = now();
    },
    // 確かめる。結果："checked"（確かめた）／"failed"（電波が無いなどで確かめられなかった）／
    // "throttled"（少し前に確かめたので今回はしない）／"running"（確かめている途中）／"no-registration"（まだ登録が無い）
    check() {
      if (running) return Promise.resolve("running");
      if (now() - lastCheckedAt < minIntervalMs) return Promise.resolve("throttled");
      const registration = getRegistration?.();
      if (!registration || typeof registration.update !== "function") return Promise.resolve("no-registration");
      lastCheckedAt = now();
      running = Promise.resolve()
        .then(() => registration.update())
        .then(
          () => "checked",
          () => "failed"
        )
        .finally(() => {
          running = null;
        });
      return running;
    },
  };
}

// 画面が見える状態に戻ったとき・復元されたとき・電波が戻ったときに checker.check() を呼ぶ。
// onForeground：そのたびに（間隔に関係なく）呼ぶ関数。main.js は「すでに待機中の新しい版があれば、安全な画面なら切り替える」に使う
// 戻り値：見張りをやめる関数（テスト用）
export function watchForegroundForServiceWorkerUpdate({ checker, onForeground = null, doc = globalThis.document, win = globalThis.window } = {}) {
  if (!checker || !doc || !win) return () => {};
  const foreground = () => {
    try {
      onForeground?.();
    } catch {
      // 切り替えの試みが失敗しても、確かめることは続ける
    }
    checker.check();
  };
  const onVisibilityChange = () => {
    if (doc.visibilityState === "visible") foreground();
  };
  const onPageShow = (event) => {
    if (event?.persisted) foreground();
  };
  const onOnline = () => {
    foreground();
  };
  doc.addEventListener("visibilitychange", onVisibilityChange);
  win.addEventListener("pageshow", onPageShow);
  win.addEventListener("online", onOnline);
  return () => {
    doc.removeEventListener("visibilitychange", onVisibilityChange);
    win.removeEventListener("pageshow", onPageShow);
    win.removeEventListener("online", onOnline);
  };
}

// 【2026-12-04 v437】待機中の新しい版へ「切り替えて」の合図（skipWaiting）を送る。安全な画面のとき（isSafeNow）だけ。
// 前は、合図を1回送ったら（待機中の版がまだ無くて実際には何も送れなかったときも）「送った」扱いにして、そのページでは二度と送らなかった。
// WebKit のエミュレーションで「お知らせの印は立ったのに、新しい版が待機中のまま切り替わらない」ことがあったため、
// 待機中の版があるときだけ送り、まだ待機中なら次の安全な機会（ホームに戻った・アプリを戻した）にもう一度送る（同じ合図は何度送っても害がない）。
// 戻り値：送ったら true
export function sendSkipWaitingIfReady({ registration, isSafeNow, onBeforeSend = null } = {}) {
  const waitingWorker = registration?.waiting;
  if (!waitingWorker || typeof waitingWorker.postMessage !== "function") return false;
  if (typeof isSafeNow !== "function" || !isSafeNow()) return false;
  onBeforeSend?.();
  waitingWorker.postMessage("skipWaiting");
  return true;
}

// 入れている途中（installing）の新しい版を見張り、待機中（installed）になったら onInstalled を呼ぶ。
// isControlled：今このページを Service Worker が受け持っているか（受け持っていない＝初めて入れたときは、切り替えの必要がないので呼ばない）。
// main.js は、updatefound のときと、登録の完了のとき（ページの準備より先にブラウザが新しい版を入れ始めていて、
// updatefound がもう終わっている場合）の両方で使う。
export function watchInstallingWorker(worker, { isControlled, onInstalled } = {}) {
  if (!worker || typeof worker.addEventListener !== "function" || typeof onInstalled !== "function") return false;
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed" && isControlled?.()) onInstalled();
  });
  return true;
}

// 【2026-12-04 v437】新しい版に切り替わった（controllerchange）あと、新しい Service Worker が「有効（activated）」になってから読み込み直す。
// WebKit のエミュレーションで、有効にしている途中（activating）に読み込み直すと、ページの読み込みが Service Worker を通らず、
// 新しい index.html と、ブラウザの普通のキャッシュ（GitHub Pages は10分）に残っていた古い JS が混ざって開き、
// 古い表示（聖地の数など）が残ることがあった。有効になるのを待つ（ふつうは数十〜数百ミリ秒）。
// 待ちすぎないよう、maxWaitMs（5秒）たったら有効を待たずに読み込み直す（今までと同じ動き）。
export const SW_RELOAD_MAX_WAIT_MS = 5000;

export function reloadWhenWorkerActivated(worker, reload, { maxWaitMs = SW_RELOAD_MAX_WAIT_MS, setTimer = (fn, ms) => setTimeout(fn, ms) } = {}) {
  let done = false;
  const reloadOnce = () => {
    if (done) return;
    done = true;
    reload();
  };
  if (!worker || typeof worker.addEventListener !== "function" || worker.state === "activated" || worker.state === "redundant") {
    reloadOnce();
    return;
  }
  worker.addEventListener("statechange", () => {
    if (worker.state === "activated" || worker.state === "redundant") reloadOnce();
  });
  setTimer(reloadOnce, maxWaitMs);
}
