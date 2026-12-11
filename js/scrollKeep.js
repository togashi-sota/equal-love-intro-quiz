// 【v440】一覧を描き直しても、見ていたカードの「画面の上の位置」を保つための小さな部品。
//
// 【なぜこのファイルがあるか】
// 本人の iPhone：聖地巡礼の「MV・作品から探す」で下までスクロールして［もっと見る］を押すと、いちばん上へ戻る。
// iPhone 相当（WebKit〈Windows 版 Playwright〉の iPhone 13・SE のエミュレーション）で再現して調べた結果：
//   ・原因は「一覧を全部作り直す」こと。押すたびに一覧の中身を空にして、新しい要素で作り直していた
//     （聖地の renderSearchBody() は画面の中身を、MV 図鑑の renderList() は一覧を、まるごと入れ替える）。
//   ・WebKit は、画面に見えている要素が新しい要素に入れ替わると、スクロール位置を保たない（上の 64px などへ飛ぶ）。
//     同じ要素を入れ直すだけなら飛ばない・CSS の overflow-anchor を切っても飛ぶ。Chromium（Android）は飛ばない。
//   ・scrollTo・focus・scrollIntoView は呼ばれていなかった（呼び出しを全部記録して確かめた）。
// 直し方の基本は「今の DOM を保ち、足りない分だけ後ろに足す」（［もっと見る］はそうした）。
// ただ、♡（行きたい）・絞り込みのように、一覧そのものを作り直すしかない操作もある。そのときは、
// 作り直す前に「画面に見えているカード」（data-spot-id などの印）と、その画面の上の位置を覚え、
// 作り直した直後（同じ処理の中・描画の前）に、同じ印のカードが同じ位置に来るようにスクロールを合わせる。
// setTimeout で後から戻すのではない（描画の前に終わるので、画面が一瞬上へ飛ぶこともない）。

// カードの印（上から順に探す）。同じ印が2つ以上あるときは、何番目かも覚える
const DEFAULT_KEYS = ["data-spot-id", "data-work-id", "data-work-key", "data-scene-key", "data-member-id", "data-area-region", "data-prefecture", "data-result-key", "data-id", "data-song-id", "data-scroll-key", "id"];

// 画面の上の、固定の見出し・浮く［戻る］にかかる所は避けて、少し下の線を基準にする
const LINE_OFFSET = 72;

function keySelector(attr, value) {
  return `[${attr}="${CSS.escape(value)}"]`;
}

// root の中で、画面の基準の線にかかっている（またはそのすぐ下の）いちばん内側の印つきの要素を覚える。
// 見えていない（hidden の中など）・印が無いときは、今のスクロール位置だけを覚える
export function captureScrollAnchor(root, { keys = DEFAULT_KEYS, win = window } = {}) {
  if (!root || !root.isConnected) return null;
  const line = Math.min(LINE_OFFSET, win.innerHeight / 4);
  const snapshot = { root, win, scrollY: win.scrollY, attr: null, value: null, nth: 0, top: 0 };
  const rootRect = root.getBoundingClientRect();
  if (rootRect.height === 0 || rootRect.bottom <= 0 || rootRect.top >= win.innerHeight) return snapshot;
  // 線にかかっている要素のうち、文書の順でいちばん後ろのもの（＝いちばん内側）。
  // 線にかかる物が無ければ、線より下で最初に見えている要素
  let crossing = null;
  let below = null;
  const selector = keys.map((attr) => `[${attr}]`).join(",");
  for (const element of root.querySelectorAll(selector)) {
    const rect = element.getBoundingClientRect();
    if (rect.height === 0) continue;
    // 【v445 ui】画面の下より下から始まる要素は、線にかからず「線より下で最初」にもならない。
    //   文書の順で後ろの要素（普通の並び）はもっと下にあるので、ここで探すのをやめる（一覧の 2,000 近い要素を全部測っていた）
    if (rect.top >= win.innerHeight) {
      if (crossing || below) break;
      continue;
    }
    if (rect.top <= line && rect.bottom > line) crossing = { element, rect };
    else if (!below && rect.top > line && rect.top < win.innerHeight) below = { element, rect };
  }
  const best = crossing ?? below;
  if (!best) return snapshot;
  const attr = keys.find((name) => best.element.hasAttribute(name));
  const value = best.element.getAttribute(attr);
  const same = [...root.querySelectorAll(keySelector(attr, value))];
  snapshot.attr = attr;
  snapshot.value = value;
  snapshot.nth = Math.max(0, same.indexOf(best.element));
  snapshot.top = best.rect.top;
  return snapshot;
}

// 作り直したあと：同じ印の要素を探し、画面の上の位置が前と同じになるようにスクロールを合わせる。
// 見つからないときは、前のスクロール位置のまま（WebKit が上へ飛ばした分を戻す）。合わせた量を返す
export function restoreScrollAnchor(snapshot) {
  if (!snapshot) return 0;
  const { root, win } = snapshot;
  if (snapshot.attr && root.isConnected) {
    const element = root.querySelectorAll(keySelector(snapshot.attr, snapshot.value))[snapshot.nth];
    if (element && element.getBoundingClientRect().height > 0) {
      const delta = element.getBoundingClientRect().top - snapshot.top;
      if (Math.abs(delta) >= 1) win.scrollTo(0, win.scrollY + delta);
      return delta;
    }
  }
  if (Math.abs(win.scrollY - snapshot.scrollY) >= 1) win.scrollTo(0, snapshot.scrollY);
  return win.scrollY - snapshot.scrollY;
}

// 描き直しを包む：前に覚えて、描き直して、合わせる
export function keepScrollAnchor(root, redraw, options) {
  const snapshot = captureScrollAnchor(root, options);
  const result = redraw();
  restoreScrollAnchor(snapshot);
  return result;
}

// 【v440 R-04】詳細から［戻る］で一覧へ戻った直後、少しの間だけ「戻した位置」を見張る。
// 第三者レビュー（WebKit〈Windows 版〉の iPhone 13 のエミュレーション）：MV 図鑑 → 撮影地の詳細 →［戻る］で、
// ほかの重い試験を同時に動かしていた時間帯に 21 回中 3 回、一番上（scrollY 0）へ戻った。戻す処理（scrollTo）は正しい位置を
// 指していたが、そのあと何かが位置を上書きした。条件を変えて 100 回以上試しても、この PC では再現できず原因は確定できていない
// （C:\EqualLove-ai-lab\v440\uxfix-nav\NOTES.md：画面の切り替えの動きの途中で戻る・画像の遅れ・サムネイルの差し替え・
//   戻った直後の作り直し・CPU を全部使う負荷、のどれでも 0 回）。
// そこで、戻した直後の短い間（既定 1.5 秒・画面の切り替えの動き 480ms を含む）だけ、利用者が触っていないのに位置が大きく
// 変わったら、戻した位置へ合わせ直す。利用者が触った（指・ホイール・キー）・見え方が変わった（shouldHold が false）・
// 時間が過ぎた、のどれかで見張りをやめる。ページの高さが足りないとき（中身が本当に短くなった）は合わせない。
// これは「setTimeout で後から位置を戻す」直しではない：何も起きなければ何もしない（ちらつかない）。起きたときだけ、スクロールの
// 知らせ（scroll）を受けたその場で直す
let currentHold = null;
const HOLD_INPUT_EVENTS = ["pointerdown", "touchstart", "wheel", "keydown", "mousedown"];
// 【v441】利用者のスクロールを戻さないための決まり（本人の指示：1.5秒の補正が、利用者が自分でスクロールしたときに位置を戻さないこと）。
//   v440 は、触っていないのに 2px 以上動いたら必ず戻していた。でも、指・ホイール・キーの知らせが来ないスクロールもある：
//   iPhone の画面上端（時刻の所）をタップして一番上へ戻る（大きな動きが数フレーム続く）・VoiceOver・パソコンのスクロールバーのつまみ・
//   上の画像が読めたときにブラウザが内容を保つために動かす分（scroll anchoring）。v440 の見張りはこれらも戻していた
//   （WebKit のエミュレーションで、画面上端のタップのまねを戻したのを確かめた。記録は v441 seichi-ui の NOTES.md）。
//   R-04 で見た失敗は「1回で一番上（scrollY 0）へ飛んで、そのまま止まる」。そこで：
//   ① 1回の知らせで大きく飛んだ（画面の高さ以上・または一番上へ 100px 以上）ときだけ候補にし、
//   ② 2フレーム待って、その間に次のスクロールが来なければ（＝止まったまま）戻す。続けて動いていたら（アニメーション・利用者）見張りをやめる。
//   ③ 少しずつの動きは戻さず、見張りをやめる。④ 何度も飛ばされても、戻すのは3回まで。
//   ⑤ 画面が重いと、画面上端のタップの数フレームのアニメーションが1回の知らせにまとまり、②でも見分けられない
//      （WebKit のエミュレーションで画像を遅くしたとき、22 回中 2 回戻した）。一番上への飛びを戻すのは、戻ってから 0.8 秒の間だけにする
//      （画面の切り替えの動き 480ms と、その直後の作り直しの間。人が戻ってすぐ画面上端を押すことは少ない）。画面の高さ以上の飛びは 1.5 秒まで
const HOLD_TOP_PX = 2;
const HOLD_TOP_WINDOW_MS = 800;
const HOLD_MIN_TOP_JUMP_PX = 100;
const HOLD_MAX_RESTORES = 3;

export function releaseScrollHold() {
  if (currentHold) currentHold();
}

// 1回の知らせでの動き（from → to）が「飛んだ」と言えるか（純粋な関数。テスト用に出す）
export function isScrollJump(from, to, viewHeight) {
  const delta = Math.abs(to - from);
  if (delta >= viewHeight) return true;
  return to <= HOLD_TOP_PX && delta >= HOLD_MIN_TOP_JUMP_PX;
}

export function holdScrollPosition(targetY, { win = window, durationMs = 1500, topWindowMs = HOLD_TOP_WINDOW_MS, shouldHold = () => true, onRestore = null, now = () => Date.now() } = {}) {
  releaseScrollHold();
  if (!(targetY > 0)) return () => {};
  const doc = win.document;
  const startedAt = now();
  const nextFrame = (fn) => (typeof win.requestAnimationFrame === "function" ? win.requestAnimationFrame(fn) : win.setTimeout(fn, 16));
  let timer = null;
  let lastY = targetY;
  let restores = 0;
  let eventCount = 0;
  let pending = false;
  const stop = () => {
    if (currentHold !== stop) return;
    currentHold = null;
    win.removeEventListener("scroll", onScroll, true);
    HOLD_INPUT_EVENTS.forEach((name) => win.removeEventListener(name, stop, true));
    win.clearTimeout(timer);
  };
  // 飛んだあと2フレーム、次の動きが無いかを見てから戻す
  function confirmJump(countAtJump) {
    nextFrame(() =>
      nextFrame(() => {
        pending = false;
        if (currentHold !== stop) return;
        if (eventCount !== countAtJump || !shouldHold()) {
          stop(); // 続けて動いた＝アニメーション・利用者のスクロール（または見え方が変わった）
          return;
        }
        const y = win.scrollY;
        if (Math.abs(y - targetY) < 2) return;
        // ⑤ 一番上への飛び（画面の高さ未満のものも含む）は、戻ってから topWindowMs の間だけ戻す。過ぎていたら利用者の操作とみて、見張りもやめる
        if (y <= HOLD_TOP_PX && now() - startedAt > topWindowMs) {
          stop();
          return;
        }
        const scroller = doc.scrollingElement ?? doc.documentElement;
        const maxY = scroller.scrollHeight - win.innerHeight;
        if (targetY > maxY + 1) return; // 中身が本当に短くなった（合わせると下の端に張り付くだけ）
        restores += 1;
        win.scrollTo(0, targetY);
        lastY = targetY;
        onRestore?.({ from: y, to: targetY });
        if (restores >= HOLD_MAX_RESTORES) stop(); // 何度も飛ばされるなら、戦い続けない
      }),
    );
  }
  function onScroll() {
    if (!shouldHold()) {
      stop();
      return;
    }
    eventCount += 1;
    const y = win.scrollY;
    const from = lastY;
    lastY = y;
    if (pending) return; // 確かめている間の動きは、confirmJump が知らせの数で見る
    if (Math.abs(y - targetY) < 2) return; // 自分で戻した分の知らせ
    if (!isScrollJump(from, y, win.innerHeight)) {
      // 少しずつ動いた：利用者（またはブラウザ）が動かしている。戻さず、見張りもやめる
      stop();
      return;
    }
    pending = true;
    confirmJump(eventCount);
  }
  currentHold = stop;
  win.addEventListener("scroll", onScroll, { passive: true, capture: true });
  HOLD_INPUT_EVENTS.forEach((name) => win.addEventListener(name, stop, { passive: true, capture: true }));
  timer = win.setTimeout(stop, durationMs);
  return stop;
}
