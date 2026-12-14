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

// ===== 【2026-12-05 v438】「今、読み込み直してよいか」の追加の決まり =====
// 安全な画面（main.js の SAFE_SCREENS_FOR_UPDATE）にいても、次のときは新しい版へ切り替えない・読み込み直さない：
// ① 音楽（連続再生）が鳴っている・読み込み中・一時停止中（再生キューが残っている）… ホームで音楽を聞いている人の再生と、
//    画面ロック中の再生（電波が戻った合図で更新が見つかることがある）を止めない
// ② この端末への保存（IndexedDB の書き込み）の途中 … 写真・動画・アルバム・音源・歌詞・コール・バックアップの復元など
// ③ 同じアプリのほかのページ（Safari のタブ・ホーム画面のアプリ）が、クイズ中などの安全でない画面にいる
//    （新しい版に切り替えると、全部のページが一度に切り替わるため。Web Locks で知らせ合う）
// どれも「切り替えを遅らせる」だけで、端末のデータには触れない。

// ① 音楽の状態（js/continuousPlayEngine.js の PLAYBACK_STATUS）。止めた（idle）・最後まで（finished）・曲が無い（empty）・
// 再生できない（error）のときだけ切り替えてよい
export const MUSIC_BUSY_STATUSES = Object.freeze(["loading", "playing", "paused", "interrupted"]);
export function isMusicBusyStatus(status) {
  return MUSIC_BUSY_STATUSES.includes(status);
}

// ② IndexedDB の書き込み（readwrite の transaction）の数を数える。どの画面・どの機能の保存も、最後はここを通る
// （写真・動画・音源などの機能のファイルを1つずつ書き換えずに、保存の途中かどうかが分かる）。
// 書き込みの transaction は、必ず complete か abort で終わる。数え終わって 0 になったら onIdle を呼ぶ（切り替えの取り直し）。
// idbDatabasePrototype：IDBDatabase.prototype（テストでは偽物を渡す）
export function createStorageWriteTracker({ idbDatabasePrototype = globalThis.IDBDatabase?.prototype, onIdle = null } = {}) {
  let active = 0;
  const tracker = {
    isBusy: () => active > 0,
    count: () => active,
    // テスト・診断用：外から1件の書き込みを数える（終わったら返した関数を呼ぶ）
    begin() {
      active += 1;
      let ended = false;
      return () => {
        if (ended) return;
        ended = true;
        active = Math.max(0, active - 1);
        if (active === 0) {
          try {
            onIdle?.();
          } catch {
            // 取り直しが失敗しても、数えることは続ける
          }
        }
      };
    },
  };
  const proto = idbDatabasePrototype;
  if (proto && typeof proto.transaction === "function" && !proto.__equalLoveWriteTracked) {
    const original = proto.transaction;
    proto.transaction = function (...args) {
      const transaction = original.apply(this, args);
      const mode = typeof args[1] === "string" ? args[1] : "readonly";
      if (mode === "readwrite" && transaction && typeof transaction.addEventListener === "function") {
        const end = tracker.begin();
        transaction.addEventListener("complete", end);
        transaction.addEventListener("abort", end);
      }
      return transaction;
    };
    Object.defineProperty(proto, "__equalLoveWriteTracked", { value: true });
  }
  return tracker;
}

// ③ ほかのページに「今は切り替えないで」と知らせる札（Web Locks の shared の lock）。
// 安全でない画面にいる間・音楽の再生中は札を持つ（setBlocking(true)）。切り替えの合図を送る前に、ほかのページが札を持っていないかを見る。
// iPhone の Safari 15.4 以降・Chrome にある。無い端末では「ほかのページは無い」と同じ扱い（今までどおり）。
export const UPDATE_BLOCKER_LOCK_NAME = "equal-love-update-blocker";

export function createUpdateBlockerLock({ locks = globalThis.navigator?.locks, name = UPDATE_BLOCKER_LOCK_NAME } = {}) {
  const supported = Boolean(locks && typeof locks.request === "function" && typeof locks.query === "function");
  let blocking = false;
  let release = null;
  let abort = null;
  // 札を返し終わるまでの約束（返した直後に「ほかのページが持っているか」を見ると、自分の返す途中の札を数えてしまうため、これを待ってから見る）
  let request = Promise.resolve();
  let releasing = Promise.resolve();
  return {
    supported,
    isBlocking: () => blocking,
    setBlocking(next) {
      if (!supported || Boolean(next) === blocking) return;
      blocking = Boolean(next);
      if (blocking) {
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        abort = controller;
        const options = controller ? { mode: "shared", signal: controller.signal } : { mode: "shared" };
        request = Promise.resolve()
          .then(() =>
            locks.request(name, options, () =>
              new Promise((resolve) => {
                // 札を持った。setBlocking(false) まで持ち続ける（その前にやめていたら、すぐ返す）
                if (!blocking || abort !== controller) resolve();
                else release = resolve;
              })
            )
          )
          .catch(() => {
            // やめた（abort）・使えない：何もしない
          });
      } else {
        const r = release;
        release = null;
        releasing = request;
        r?.();
        try {
          abort?.abort();
        } catch {
          // すでに持っている札の abort は効かない（上で返している）
        }
        abort = null;
      }
    },
    // ほかのページが札を持っている（または持とうとしている）か。分からないときは false（今までどおり切り替える）
    async othersBlocking() {
      if (!supported) return false;
      try {
        await Promise.race([releasing, new Promise((resolve) => setTimeout(resolve, 1000))]);
        const snapshot = await locks.query();
        const count = [...(snapshot?.held ?? []), ...(snapshot?.pending ?? [])].filter((lock) => lock?.name === name).length;
        return count - (blocking ? 1 : 0) > 0;
      } catch {
        return false;
      }
    },
  };
}

// 新しい版に切り替わった（controllerchange）ときにどうするか。
// - 初めて入れたとき（切り替わる前は Service Worker が受け持っていなかった）：ページはもうネットから取った最新の版なので、読み込み直さない
//   （前は、初めて開いて数秒〜数十秒後に1回読み込み直していた。はじめての案内・最初のクイズの途中でも）
// - 安全なとき（安全な画面・音楽が止まっている・保存の途中でない）：有効になるのを待って読み込み直す（reloadWhenWorkerActivated）
// - 安全でないとき（ほかのページから切り替えが起きた・クイズ中など）：今は読み込み直さず、安全になったときに読み込み直す
// 戻り値："none"／"reload"／"defer"
export function decideControllerChange({ hadPreviousController, isSafeNow }) {
  if (!hadPreviousController) return "none";
  return typeof isSafeNow === "function" && isSafeNow() ? "reload" : "defer";
}

// ===== 【2026-12-05 v438】今動いているアプリの版を確かめる（データ管理の［データの状態を確かめる］に1行出す） =====
// 本人が iPhone で「新しい版になったか」を、ブラウザのデータを消したり入れ直したりせずに確かめられるように。
// Service Worker に「版は？」と聞き、sw.js の CACHE_VERSION を返してもらう（v437 までの Service Worker は答えない → null）。
export function askServiceWorkerVersion(worker, { timeoutMs = 1500, MessageChannelClass = globalThis.MessageChannel, setTimer = (fn, ms) => setTimeout(fn, ms) } = {}) {
  if (!worker || typeof worker.postMessage !== "function" || typeof MessageChannelClass !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    try {
      const channel = new MessageChannelClass();
      channel.port1.onmessage = (event) => finish(typeof event?.data?.version === "string" ? event.data.version : null);
      worker.postMessage({ type: "getAppVersion" }, [channel.port2]);
    } catch {
      finish(null);
      return;
    }
    setTimer(() => finish(null), timeoutMs);
  });
}

// 画面に出す1行（running：今動いている版、waiting：届いて待っている新しい版の番号。番号が分からないが待っている版があるときは true）
export function describeAppVersionLine({ running, waiting } = {}) {
  const now = running ? `アプリの版：${running}` : "アプリの版：確かめられませんでした";
  if (typeof waiting === "string" && waiting !== running) return `${now}（新しい版 ${waiting} が届いています。ホームに戻ると切り替わります）`;
  if (waiting) return `${now}（新しい版が届いています。ホームに戻ると切り替わります）`;
  return now;
}
