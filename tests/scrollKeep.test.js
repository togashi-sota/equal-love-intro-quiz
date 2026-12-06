// 【v440】スクロールの位置・戻る動線のテスト（本人の iPhone：聖地巡礼の「MV・作品から探す」で［もっと見る］を押すと一番上へ戻った）。
// 原因（WebKit〈Windows 版 Playwright〉の iPhone 13・SE のエミュレーションで再現）：
//   ・［もっと見る］・♡（行きたい）などのたびに、一覧をまるごと作り直していた。WebKit は、見えている要素が新しい要素に
//     入れ替わるとスクロール位置を保たず、上（64px など）へ飛ぶ。Chromium は飛ばないので、ふつうのテストでは見つからなかった。
//   ・一覧 → 詳細 → ［戻る］では、画面の切り替えの動き（screenEnter の縮小・移動）の途中で WebKit がスクロールの「つなぎ止め」を
//     計算して、戻した位置から 20〜170px ずれた。
// ここで確かめること：
//   1. js/scrollKeep.js：作り直しの途中でブラウザが上へ飛ばしても（WebKit のまね）、見ていたカードを同じ画面の位置に戻す
//   2. 聖地巡礼の［もっと見る］（MV 図鑑・すべての聖地・場面）：今のカード（DOM）をそのまま残し、後ろに足すだけ。連打で重複しない。最後まで出したらボタンが消える
//   3. 聖地巡礼で ♡ を押して一覧を作り直すとき、作り直しの瞬間に上へ飛ばされても（WebKit のまね）、押したカードは同じ位置
//   4. css/style.css の screenEnter：動きの間だけ overflow-anchor を止める（詳細から戻ったときのずれの対策）
import { captureScrollAnchor, restoreScrollAnchor, keepScrollAnchor } from "../js/scrollKeep.js";
import { openSeichi, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

// スクロールできる iframe（高さ 600）に、n 個のカードを並べる
async function scrollFrame(count) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:absolute;left:-10000px;top:0;width:390px;height:600px;border:0;";
  frame.srcdoc = '<!doctype html><html><head><style>html{overflow-anchor:none}body{margin:0}.card{height:120px;margin:0 0 10px;background:#fde}</style></head><body><div id="list"></div></body></html>';
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const doc = frame.contentDocument;
  const list = doc.getElementById("list");
  const card = (i) => {
    const element = doc.createElement("div");
    element.className = "card";
    element.dataset.spotId = `spot-${i}`;
    element.textContent = `カード${i}`;
    return element;
  };
  for (let i = 0; i < count; i += 1) list.append(card(i));
  return { frame, win: frame.contentWindow, doc, list, card };
}

async function runHelperTests() {
  console.log("--- v440 スクロール：見ていたカードの位置を保つ部品（js/scrollKeep.js） ---");
  const { frame, win, list, card } = await scrollFrame(40);
  try {
    win.scrollTo(0, 1800);
    const before = list.querySelector('[data-spot-id="spot-14"]').getBoundingClientRect().top;
    // 作り直す（新しい要素）＋上に 3 枚ふえる＋作り直しの瞬間にブラウザが上へ飛ばす（WebKit のまね）
    keepScrollAnchor(list, () => {
      list.replaceChildren();
      win.scrollTo(0, 64);
      for (let i = -3; i < 40; i += 1) list.append(card(i));
    }, { win });
    const after = list.querySelector('[data-spot-id="spot-14"]').getBoundingClientRect().top;
    assertEqual(Math.round(after - before), 0, "作り直して上に3枚ふえ、途中で上へ飛ばされても、見ていたカードは同じ画面の位置");

    // 見ていたカードが消えた（♡ を外して「行きたい」から消えたなど）：前のスクロール位置のまま
    win.scrollTo(0, 1500);
    const y = win.scrollY;
    const snapshot = captureScrollAnchor(list, { win });
    const gone = snapshot.value;
    list.replaceChildren();
    win.scrollTo(0, 0);
    for (let i = 0; i < 40; i += 1) if (`spot-${i}` !== gone) list.append(card(i));
    restoreScrollAnchor(snapshot);
    assertEqual([Boolean(gone), Math.round(win.scrollY) === Math.round(y)], [true, true], "見ていたカードが無くなったときは、前のスクロール位置に戻す（いちばん上へ飛ばない）");

    // 見えていない（hidden）入れ物では、印を探さない（スクロール位置だけ）
    list.hidden = true;
    assertEqual(captureScrollAnchor(list, { win })?.attr ?? null, null, "隠れている一覧では、カードの印を探さない");
    list.hidden = false;
  } finally {
    frame.remove();
  }
}

// 聖地巡礼：［もっと見る］は今の DOM を残して後ろに足す
async function runSeichiMoreTests() {
  console.log("--- v440 スクロール：聖地巡礼の［もっと見る］は作り直さず後ろに足す ---");
  const setup = setupSeichiScreenForTest();
  const { main } = setup;
  try {
    openSeichi({ returnScreen: "start" });
    // MV 図鑑
    main.querySelector("#seichi-mv-hero").click();
    // 前のテストの検索の言葉・表示数が残っていることがある（画面の状態はモジュールの中で続く）：言葉を空にして、はじめの8作品に戻す
    main.querySelector("#seichi-mv-clear")?.click();
    const mvSearch = main.querySelector("#seichi-mv-search");
    mvSearch.value = "";
    mvSearch.dispatchEvent(new Event("input"));
    const firstCard = main.querySelector(".seichi-mv-work");
    const firstMore = main.querySelector("#seichi-mv-more");
    if (!firstMore) {
      assertEqual(Boolean(firstMore), true, "MV 図鑑：はじめは［もっと見る］がある");
      return;
    }
    const total = Number(firstMore.textContent.match(/あと (\d+)作品/)[1]) + main.querySelectorAll(".seichi-mv-work").length;
    firstMore.click();
    firstMore.click(); // 連打
    const ids = [...main.querySelectorAll(".seichi-mv-work")].map((element) => element.dataset.workId);
    assertEqual(
      [main.querySelector(".seichi-mv-work") === firstCard, main.querySelector("#seichi-mv-more") === firstMore, ids.length, new Set(ids).size === ids.length, getSeichiUiStateForTest().view],
      [true, true, 24, true, "works"],
      "MV 図鑑：［もっと見る］を2回押すと 8→24作品。前のカードとボタンは同じ要素のまま（作り直さない）・同じ作品が2回出ない",
    );
    for (let i = 0; i < 20 && main.querySelector("#seichi-mv-more"); i += 1) main.querySelector("#seichi-mv-more").click();
    const all = [...main.querySelectorAll(".seichi-mv-work")].map((element) => element.dataset.workId);
    assertEqual([all.length, new Set(all).size, Boolean(main.querySelector("#seichi-mv-more")), main.querySelector(".seichi-mv-work") === firstCard], [total, total, false, true], "MV 図鑑：最後まで出したらボタンが消える（全部の作品が1回ずつ）");
    // 検索の言葉を入れてから［もっと見る］：言葉はそのまま
    const search = main.querySelector("#seichi-mv-search");
    if (!search) return;
    search.value = "SINGLE";
    search.dispatchEvent(new Event("input"));
    const more = main.querySelector("#seichi-mv-more");
    if (more) {
      more.click();
      assertEqual([main.querySelector("#seichi-mv-search") === search, search.value], [true, "SINGLE"], "MV 図鑑：検索の言葉を入れたまま［もっと見る］を押しても、検索欄（要素・言葉）はそのまま");
    }

    // すべての聖地
    main.querySelector("#seichi-back-button")?.click();
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-show-all")?.click();
    const firstSpot = main.querySelector("#seichi-results .seichi-card");
    const resultsMore = main.querySelector("#seichi-results-more");
    if (resultsMore) {
      const shownBefore = main.querySelectorAll("#seichi-results .seichi-card").length;
      resultsMore.click();
      const spots = [...main.querySelectorAll("#seichi-results .seichi-card")].map((element) => element.dataset.spotId);
      assertEqual(
        [main.querySelector("#seichi-results .seichi-card") === firstSpot, spots.length > shownBefore, new Set(spots).size === spots.length, getSeichiUiStateForTest().view],
        [true, true, true, "results"],
        "すべての聖地：［もっと見る］で後ろに足す（前のカードは同じ要素・重複なし）",
      );
    }
  } finally {
    setup.cleanup();
  }
}

// 聖地巡礼：♡ で一覧を作り直すとき、作り直しの瞬間に上へ飛ばされても（WebKit のまね）、押したカードは同じ位置
async function runSeichiRedrawKeepTests() {
  console.log("--- v440 スクロール：聖地巡礼で ♡ を押して作り直しても、見ていたカードは同じ位置 ---");
  const setup = setupSeichiScreenForTest();
  const { root, main } = setup;
  const startY = window.scrollY;
  root.hidden = false;
  root.style.cssText = "position:relative;width:390px;";
  const html = document.documentElement;
  const anchorBefore = html.style.overflowAnchor;
  html.style.overflowAnchor = "none"; // Chromium の「つなぎ止め」に助けられないように（WebKit と同じ条件）
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-show-all")?.click();
    const body = main.querySelector("#seichi-search-body");
    // 作り直しの瞬間に上へ飛ばす（WebKit で起きていたこと）
    body.replaceChildren = function (...children) {
      HTMLElement.prototype.replaceChildren.apply(this, children);
      window.scrollTo(0, 0);
    };
    const cards = [...main.querySelectorAll("#seichi-results .seichi-card")];
    // 【v441 seichi-sns】場所が増えて 31枚目が「行きたい」を出さない場所（訪問をおすすめしない場所）になったので、31枚目から後で ♡ のあるカードを選ぶ
    const target = cards.slice(Math.min(30, cards.length - 1)).find((card) => card.querySelector(".seichi-wish-toggle"));
    const id = target.dataset.spotId;
    window.scrollTo(0, window.scrollY + target.getBoundingClientRect().top - 100);
    const before = target.getBoundingClientRect().top;
    target.querySelector(".seichi-wish-toggle").click();
    const again = main.querySelector(`#seichi-results .seichi-card[data-spot-id="${id}"]`);
    assertEqual(
      [again !== target, Math.round(again.getBoundingClientRect().top - before), again.querySelector(".seichi-wish-toggle")?.getAttribute("aria-pressed")],
      [true, 0, "true"],
      "すべての聖地で ♡：一覧は作り直す（♡ の状態を出し直す）が、作り直しの瞬間に上へ飛ばされても、押したカードは同じ画面の位置",
    );
  } finally {
    html.style.overflowAnchor = anchorBefore;
    setup.cleanup();
    window.scrollTo(0, startY);
  }
}

async function runCssTests() {
  console.log("--- v440 スクロール：画面の切り替えの動きの間だけ overflow-anchor を止める ---");
  const css = await (await fetch("css/style.css", { cache: "no-store" })).text();
  const block = css.match(/@keyframes screenEnter \{([\s\S]*?)\n\}/)?.[1] ?? "";
  assertEqual(
    [/from \{[^}]*overflow-anchor: none/.test(block), /99% \{[^}]*overflow-anchor: none/.test(block), /to \{[^}]*overflow-anchor: auto/.test(block)],
    [true, true, true],
    "screenEnter：動きの間（from〜99%）は overflow-anchor: none、終わったら auto（詳細から戻ったときに WebKit で 20〜170px ずれた）",
  );
}

export async function runScrollKeepTests() {
  await runHelperTests();
  await runSeichiMoreTests();
  await runSeichiRedrawKeepTests();
  await runCssTests();
}
