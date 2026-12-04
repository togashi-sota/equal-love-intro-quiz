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
// 切り替えて読み込み直すのは今までどおり js/main.js の決まり（ホームなど安全な画面にいるときだけ）に任せる。
// localStorage・IndexedDB（写真・音源・履歴など）には触れない。電波が無いときの失敗は黙って無視する。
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
// 戻り値：見張りをやめる関数（テスト用）
export function watchForegroundForServiceWorkerUpdate({ checker, doc = globalThis.document, win = globalThis.window } = {}) {
  if (!checker || !doc || !win) return () => {};
  const onVisibilityChange = () => {
    if (doc.visibilityState === "visible") checker.check();
  };
  const onPageShow = (event) => {
    if (event?.persisted) checker.check();
  };
  const onOnline = () => {
    checker.check();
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
