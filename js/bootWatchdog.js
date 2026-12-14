// 起動の見張り（2026-12-15 v451 verify）。
//
// 【なぜ必要か】アプリの本体（js/main.js）は ES Modules で、Firebase の部品
// （https://www.gstatic.com/firebasejs/...）を含む約200個のファイルを import してから動き始める。
// このうち1つでも「読めない（圏外・通信の失敗）」「返ってこない（通信が止まったまま）」と、
// main.js は1行も動かず、ホームは HTML のまま（音源の数が「確認中…」のまま、ボタンを押しても
// 何も起きない）で止まり、利用者には理由が何も伝わらなかった。
// Service Worker の登録も main.js の中なので、初めて開いた端末ではオフライン用の保存も始まらない。
// （UX シナリオ U01 が一度だけ 60 秒待っても進まなかった件の切り分けで、Firebase の部品の通信を
// 止める・返さないと、同じ状態になることを確かめた。v451\verify\NOTES.md）
//
// 【何をするか】main.js より前に、普通の script（type="module" ではない）として読み込む。
// これ自体は何も import しないので、ほかの部品が読めなくても必ず動く。
//   - main.js の部品が読めなかった（script 要素に error が来た）→ すぐに案内を出す（電波の案内）
//   - 自分の部品（同じ場所の /js/ のファイル）に、この端末のブラウザが読めない書き方があった
//     （文法エラー・import の名前の不一致など。window に error が来て filename がその部品）→ すぐに
//     「ブラウザを更新して」の案内を出す（電波を直しても直らないので、電波の案内とは分ける）
//   - BOOT_SLOW_NOTICE_MS たっても main.js が動き始めない → 「時間がかかっています」の案内を出す
//   - main.js が動き始めたら（READY_EVENT）案内を消し、見張りをやめる
// 案内には［もう一度読み込む］を付ける（開き直すと直ることを確かめた）。通信はしない。
(function (global) {
  "use strict";

  var BOOT_SLOW_NOTICE_MS = 20000;
  var MAIN_SCRIPT_ID = "app-main-script";
  var READY_EVENT = "equallove:app-boot-ready";
  var NOTICE_ID = "app-boot-notice";

  // 案内の強さ。弱い案内で強い案内を上書きしない（例：「ブラウザを更新して」のあとに「時間がかかっています」を出さない）
  var NOTICE_PRIORITY = { slow: 1, failed: 2, unsupported: 3 };

  // その error が自分の部品（同じ場所の /js/ の下のファイル）から来たか。外の部品（gstatic の Firebase など）は false
  function isOwnAppScriptUrl(filename, baseHref) {
    if (!filename) return false;
    try {
      var url = new URL(filename, baseHref);
      var base = new URL(baseHref);
      return url.origin === base.origin && url.pathname.indexOf("/js/") !== -1;
    } catch (error) {
      return false;
    }
  }

  // window に来た error が「自分の部品をこのブラウザが読めなかった」ものか。
  // WebKit は import の名前の不一致（SyntaxError: Importing binding name ... is not found）で filename を空にする
  // （2026-12-15 に WebKit で確かめた。Chromium は filename に部品の URL が入る）。外（別の場所）の部品の失敗は
  // 中身が隠されて "Script error." になるので、filename が空でも SyntaxError と書かれたものだけを自分の部品の失敗とみなす
  function isOwnAppScriptError(event, baseHref) {
    if (!event) return false;
    if (event.filename) return isOwnAppScriptUrl(event.filename, baseHref);
    return /SyntaxError/.test(String(event.message || ""));
  }

  // 案内の文（kind: "slow"＝時間がかかっている／"failed"＝部品を読めなかった／"unsupported"＝このブラウザでは読めない）
  function bootNoticeText(kind) {
    if (kind === "unsupported") {
      return "この端末のブラウザでは読み込めませんでした。iOS／ブラウザを更新してください（直らないときは作者に知らせてください）。";
    }
    if (kind === "failed") {
      return "アプリの部品を読み込めませんでした。電波の良い所で［もう一度読み込む］を押してください。";
    }
    return "アプリの読み込みに時間がかかっています。電波の良い所で［もう一度読み込む］を押すと直ることがあります。";
  }

  // doc・win を受け取るのは、テストで時計（setTimeout）と再読み込みを差し替えるため
  function createBootWatchdog(doc, win, options) {
    var slowMs = options && typeof options.slowMs === "number" ? options.slowMs : BOOT_SLOW_NOTICE_MS;
    var reload = options && typeof options.reload === "function" ? options.reload : function () { win.location.reload(); };
    var state = { ready: false, kind: null, timerId: null };

    function show(kind) {
      if (state.ready) return;
      if (state.kind && NOTICE_PRIORITY[kind] < NOTICE_PRIORITY[state.kind]) return;
      state.kind = kind;
      var notice = doc.getElementById(NOTICE_ID);
      if (!notice) {
        // CSS も読めていないかもしれないので、見た目はここで直接付ける
        notice = doc.createElement("div");
        notice.id = NOTICE_ID;
        notice.setAttribute("role", "alert");
        // env() を知らない古い iOS では calc(… env() …) の行ごと無視されるので、先に bottom:8px を書いておく
        notice.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;bottom:calc(8px + env(safe-area-inset-bottom, 0px));z-index:2147483647;" +
          "padding:12px 14px;border-radius:12px;background:#fff8e1;color:#4a3b00;border:1px solid #e0b84a;" +
          "box-shadow:0 2px 10px rgba(0,0,0,.18);font-size:15px;line-height:1.5;";
        var text = doc.createElement("p");
        text.className = "app-boot-notice-text";
        text.style.cssText = "margin:0 0 8px;";
        var button = doc.createElement("button");
        button.type = "button";
        button.className = "app-boot-notice-reload";
        button.textContent = "もう一度読み込む";
        button.style.cssText = "min-height:44px;padding:8px 16px;border-radius:999px;border:0;background:#d6487e;color:#fff;font-size:15px;font-weight:bold;";
        button.addEventListener("click", function () { reload(); });
        notice.appendChild(text);
        notice.appendChild(button);
        (doc.body || doc.documentElement).appendChild(notice);
      }
      notice.dataset.kind = kind;
      notice.querySelector(".app-boot-notice-text").textContent = bootNoticeText(kind);
      notice.hidden = false;
    }

    function stopWatching() {
      if (state.timerId !== null) {
        win.clearTimeout(state.timerId);
        state.timerId = null;
      }
      win.removeEventListener("error", onScriptError, true);
      doc.removeEventListener(READY_EVENT, markReady);
    }

    function markReady() {
      state.ready = true;
      stopWatching();
      var notice = doc.getElementById(NOTICE_ID);
      if (notice && notice.parentNode) notice.parentNode.removeChild(notice);
    }

    // script 要素の error は泡立たない（bubble しない）ので、window で「捕まえる段階（capture）」に聞く。
    // 部品の文法エラーなどは script 要素ではなく window に来る（filename がその部品）
    function onScriptError(event) {
      var target = event && event.target;
      if (target && target.id === MAIN_SCRIPT_ID) {
        show("failed");
        return;
      }
      var baseHref = (win.location && win.location.href) || (doc.location && doc.location.href) || "";
      if (isOwnAppScriptError(event, baseHref)) show("unsupported");
    }

    function start() {
      // 見張りより先に main.js が動き終わっていた（同じページで2回読まれた等）なら何もしない
      if (doc.documentElement.dataset.appBoot === "ready") {
        state.ready = true;
        return;
      }
      win.addEventListener("error", onScriptError, true);
      doc.addEventListener(READY_EVENT, markReady);
      state.timerId = win.setTimeout(function () {
        state.timerId = null;
        show("slow");
      }, slowMs);
    }

    return { start: start, markReady: markReady, state: state };
  }

  // main.js が動き始めたときに呼ぶ（js/main.js の import のすぐ後）
  function signalAppBootReady(doc) {
    var d = doc || global.document;
    d.documentElement.dataset.appBoot = "ready";
    d.dispatchEvent(new Event(READY_EVENT));
  }

  global.EqualLoveBootWatchdog = {
    BOOT_SLOW_NOTICE_MS: BOOT_SLOW_NOTICE_MS,
    MAIN_SCRIPT_ID: MAIN_SCRIPT_ID,
    READY_EVENT: READY_EVENT,
    NOTICE_ID: NOTICE_ID,
    bootNoticeText: bootNoticeText,
    isOwnAppScriptUrl: isOwnAppScriptUrl,
    isOwnAppScriptError: isOwnAppScriptError,
    createBootWatchdog: createBootWatchdog,
    signalAppBootReady: signalAppBootReady,
  };

  // 普通の script として読まれたとき（index.html）だけ見張りを始める。
  // テスト（tests.html）から import したときは document.currentScript が null なので始めない。
  if (global.document && global.document.currentScript) {
    createBootWatchdog(global.document, global, null).start();
  }
})(typeof window !== "undefined" ? window : globalThis);
