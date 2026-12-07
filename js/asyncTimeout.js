// 【2026-12-07 v442 ux-review3】待ち続けて画面が空のまま止まらないようにする小さな部品。
// 例：初めて開いたときに電波が無くて匿名ログインに失敗すると、authReady（js/firebaseClient.js）は
// そのセッションの間ずっと終わらない。そのまま待つと、ランキング・フレンドの画面が空白のまま、
// オンライン対戦の［ルームを作る］が押せないまま、何も表示されなかった。
// ここでは「決めた時間までに終わらなければ、代わりの値で先へ進む」だけを行う（元の処理は止めない）。
// Firebase を読み込まない純粋な関数なので、自動テストからそのまま呼べる。

// 通信を待つ画面で使う既定の待ち時間（ミリ秒）。電波が弱いときの普通の遅れより長く、
// 利用者が「止まった」と感じる前に案内を出せる長さにしている。
export const NETWORK_WAIT_TIMEOUT_MS = 10000;

// promise が timeoutMs 以内に終われば、その結果を返す。終わらなければ fallbackValue を返す。
// promise が失敗（reject）したときは、そのまま失敗を返す（呼び出し側の try/catch に任せる）。
export function resolveWithin(promise, timeoutMs, fallbackValue) {
  let timerId = null;
  const timeout = new Promise((resolve) => {
    timerId = setTimeout(() => resolve(fallbackValue), timeoutMs);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timerId));
}
