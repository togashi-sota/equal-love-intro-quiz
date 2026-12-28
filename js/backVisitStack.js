// 【v470 係G2・本人の依頼 2026-12-28「戻る」で元の画面・元の位置へ】
// 画面から画面へ「リンクで飛んだ」ときの控え（訪問の記録）を積み、［戻る］でその画面を離れたら、飛ぶ前の状態に戻すための小さな部品。
//
// 【なぜこのファイルがあるか】
// 楽曲一覧・メンバーのページ・作品のページ・ライブのページは、1つの画面を使い回している（画面は1つずつしかない）。
// たとえば「楽曲一覧（『の』で絞って下の方）→ 歴代センター → 別の曲」と進むと、曲を見せるために楽曲一覧そのものが
// 書き換わる（絞り込みを消して、その曲の所へ）。そのあと［戻る］を2回押して楽曲一覧へ帰っても、絞り込みと位置は戻らなかった。
// メンバーのページ（A さん → 歴代センター → B さん → 戻る → 戻る）では、A さんではなく B さんのページが出て、
// さらに［戻る］でホームではなくメンバー紹介へ行った（「戻り先」の変数も上書きされていたため）。
// 修正前の版（8ddfd93f）で、Playwright で操作して確かめた（C:\EqualLove-ai-lab\v470\back\app\AUDIT.md）。
//
// 【しくみ】
//  1. リンクで飛ぶ直前（main.js の openSearchTarget・"app-navigate"）に begin() で、登録した「控え役」（アダプター）
//     全部から今の状態を写す（絞り込み・開いている欄・見ていた人や作品・戻り先・覚えていたスクロール位置。どれも小さな値）。
//  2. 飛んだあと commit() で、行き先の画面の名前と一緒に1件積む（同じ画面のまま・ホームから＝新しく開く、は積まない）。
//  3. ［戻る］（画面のボタン・端末の戻る・iPhone の戻る。端末の戻るも画面の［戻る］を押す仕組み＝js/appHistory.js）で
//     行き先の画面を離れたら、その記録（とそれより上の記録）を外し、写しておいた状態に戻す。
//     いま見えている画面（戻った先）の中身は触らない（見えている物を描き直すと、ちらつく・位置が動くため）。
//     戻った先の中身は、それより下の記録が外れるときに戻る（＝通った順に、1段ずつ元へ戻る）。
//  4. ホームへ着いたら記録を全部捨てる（ホームから新しく開いた画面は、今までどおりの最初の表示＝本人の区別の B）。
// 端末の中のメモリだけで持つ（保存しない・外へ送らない）。ゲームの画面・オンライン対戦の状態は控え役にしない（戻さない）。

export function createBackVisitStack({ maxFrames = 30 } = {}) {
  const adapters = new Map(); // 名前 → { capture(), restore(snapshot, context) }
  let frames = []; // { from, landing, snapshots: Map(名前 → 写し) }

  function register(name, adapter) {
    if (!name || typeof adapter?.capture !== "function" || typeof adapter?.restore !== "function") return;
    adapters.set(name, adapter);
  }

  // 飛ぶ直前：全部の控え役から写しを取る（失敗した控え役は飛ばす。画面の移動そのものは止めない）
  function begin(fromScreen) {
    const snapshots = new Map();
    adapters.forEach((adapter, name) => {
      try {
        snapshots.set(name, adapter.capture());
      } catch (error) {
        console.warn(`[戻るの控え] ${name} を写せませんでした`, error);
      }
    });
    return { from: fromScreen, snapshots };
  }

  // 【v471 back】ホームから飛んだときに、それでも残す控えだけを選ぶ。
  // ホームの上に開いていたシート（「今日はイコラブの何の日？」・アプリのお知らせ）から飛んだときは、
  // ［戻る］でホームへ帰ったらシートを開き直したい（本人の依頼 §8）。ほかの控え（楽曲一覧の絞り込みなど）は
  // ホームへ帰ったら今までどおり捨てる（ホームから開く画面は最初の表示＝区別 B）ので、keepsFrame が true の控えだけを残す
  function keptFromStart(snapshots) {
    const kept = new Map();
    snapshots.forEach((snapshot, name) => {
      const adapter = adapters.get(name);
      if (typeof adapter?.keepsFrame === "function" && adapter.keepsFrame(snapshot)) kept.set(name, snapshot);
    });
    return kept;
  }

  // 飛んだあと：行き先が今と違う画面なら積む。ホームへの移動は積まない（すべて捨てる）。
  // ホームからの移動は、ホームの上のシートから飛んだときだけ（シートの控えだけを）積む
  function commit(token, landingScreen) {
    if (!token || !landingScreen || landingScreen === token.from) return false;
    if (landingScreen === "start") return false;
    let snapshots = token.snapshots;
    if (token.from === "start") {
      snapshots = keptFromStart(token.snapshots);
      if (snapshots.size === 0) return false;
    }
    frames.push({ from: token.from, landing: landingScreen, snapshots });
    if (frames.length > maxFrames) frames = frames.slice(-maxFrames);
    return true;
  }

  // ［戻る］で screenBefore を離れて screenAfter に着いた：screenBefore を行き先とする一番上の記録まで外して戻す
  function leaveByBack(screenBefore, screenAfter) {
    if (!screenBefore || screenBefore === screenAfter) return 0;
    if (screenAfter === "start") {
      // ホームへ着いた：記録は全部捨てる。ただし、ホームから（シートから）飛んだ記録を通って帰ってきたときは、
      // その記録の控え（シートを開き直す）だけを戻す
      const index = findLanding(screenBefore);
      const fromStart = index >= 0 ? frames.slice(index).filter((frame) => frame.from === "start") : [];
      clear();
      for (let i = fromStart.length - 1; i >= 0; i--) restoreFrame(fromStart[i], screenAfter);
      return fromStart.length;
    }
    const index = findLanding(screenBefore);
    if (index < 0) return 0;
    const removed = frames.splice(index);
    // 上の記録から順に戻す（最後に、いちばん古い＝その段に入る前の写しが残る）
    for (let i = removed.length - 1; i >= 0; i--) restoreFrame(removed[i], screenAfter);
    return removed.length;
  }

  // screenName を行き先とする一番上の記録の番号（無ければ -1）
  function findLanding(screenName) {
    for (let i = frames.length - 1; i >= 0; i--) {
      if (frames[i].landing === screenName) return i;
    }
    return -1;
  }

  function restoreFrame(frame, visibleScreen) {
    frame.snapshots.forEach((snapshot, name) => {
      const adapter = adapters.get(name);
      if (!adapter) return;
      try {
        adapter.restore(snapshot, { visibleScreen });
      } catch (error) {
        console.warn(`[戻るの控え] ${name} を戻せませんでした`, error);
      }
    });
  }

  function clear() {
    frames = [];
  }

  // テスト用：今の記録（行き先の名前の並び）
  function describe() {
    return frames.map((frame) => ({ from: frame.from, landing: frame.landing }));
  }

  return { register, begin, commit, leaveByBack, clear, describe };
}

// アプリで使う1つ
export const backVisitStack = createBackVisitStack();
