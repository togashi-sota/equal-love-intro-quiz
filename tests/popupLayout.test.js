// ポップアップ（モーダル・dialog）の位置・見出し・背景の固定と、写真の4ボタンの横のはみ出しの再発防止テスト（v457 ui6）。
// v457 ui7 で追加：貼り付けた［×］が題名・本文・ボタンを隠さない・押す所を取らない（testStickyCloseDoesNotHideContent）。
//
// 本人の依頼（2026-12-17 の 1・6）：
// - お知らせを下まで読むと、題名と［×］が上へ流れて見えなくなり、閉じるには上まで戻る必要があった。
// - 時計・Dynamic Island・ホームバー（安全領域）にポップアップが重なった件（v456 ui5 で直した）を、再び壊さない。
// - 背景のスクロールの固定が <dialog> にも効き、閉じたら元の位置へ戻ること。
// - 写真の［飾る・楽しむ・そのほか］4つが、320px・390px の幅で横にはみ出さないこと。
//
// どれも「CSS が実際にどう効くか」なので、文字列の比較ではなく、要素を本当に置いて getBoundingClientRect で測る
// （tests.html は css/style.css を読み込んでいる。ほかの CSS はこのテストの中で一時的に読み込み、終わったら外す）。
// 安全領域は --test-safe-top / --test-safe-bottom（css/style.css の :root。アプリは設定しない試験の入口）でまねる。
import { assertEqual } from "./test-utils.js";
import { syncScrollLockState } from "../js/scrollLock.js";

const SAFE_TOP = 47;
const SAFE_BOTTOM = 34;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

// CSS を一時的に読み込む（読み込み終わるまで待つ）。戻り値の関数で外す
function loadCss(href) {
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve(() => link.remove());
    link.onerror = () => resolve(() => link.remove());
    document.head.appendChild(link);
  });
}

function setTestSafeArea(on) {
  const style = document.documentElement.style;
  if (on) {
    style.setProperty("--test-safe-top", `${SAFE_TOP}px`);
    style.setProperty("--test-safe-bottom", `${SAFE_BOTTOM}px`);
  } else {
    style.removeProperty("--test-safe-top");
    style.removeProperty("--test-safe-bottom");
  }
}

// 長い本文（スクロールが必要な長さ）
function longBody(lines = 80) {
  const body = document.createElement("div");
  for (let i = 0; i < lines; i += 1) {
    const p = document.createElement("p");
    p.textContent = `試験の本文 ${i + 1} 行目`;
    body.appendChild(p);
  }
  return body;
}

// 点 (x, y) を押したとき、その要素（か中身）に届くか
function hits(element, x, y) {
  const hit = document.elementFromPoint(x, y);
  return Boolean(hit) && (hit === element || element.contains(hit));
}

function centerOf(element) {
  const rect = element.getBoundingClientRect();
  return [rect.left + rect.width / 2, rect.top + rect.height / 2];
}

// 共通のモーダル（.modal-overlay ＞ .modal-card ＞ 先頭の .modal-close-button）
function buildModalCard() {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.hidden = true;
  const card = document.createElement("div");
  card.className = "modal-card";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "modal-close-button";
  close.textContent = "×";
  const title = document.createElement("h2");
  title.textContent = "試験のモーダル";
  card.append(close, title, longBody());
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  return { overlay, card, close, title };
}

// 「アプリのお知らせ」と同じ形の <dialog>（題名と［×］の帯 .app-updates-head ＋ 本文）
function buildAppUpdatesDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "app-updates-dialog";
  const head = document.createElement("div");
  head.className = "app-updates-head";
  const title = document.createElement("h2");
  title.textContent = "アプリのお知らせ";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "app-updates-close";
  close.textContent = "×";
  head.append(title, close);
  dialog.append(head, longBody());
  document.body.appendChild(dialog);
  return { dialog, head, title, close };
}

async function testModalCard() {
  const { overlay, card, close, title } = buildModalCard();
  setTestSafeArea(true);
  try {
    overlay.hidden = false;
    await frames();
    // 開くときの動き（screenEnter）の途中だと位置が小数でずれ、押した所の判定も定まらないので、動きを終わらせてから測る
    card.getAnimations?.().forEach((animation) => animation.finish());
    await frames();
    const cardRect = card.getBoundingClientRect();
    assertEqual(cardRect.top >= SAFE_TOP, true, `v457 ui6：.modal-card の上は安全領域（${SAFE_TOP}px）より下（上=${Math.round(cardRect.top)}）`);
    assertEqual(cardRect.bottom <= innerHeight - SAFE_BOTTOM, true, `v457 ui6：.modal-card の下は安全領域より上（下=${Math.round(cardRect.bottom)}・画面=${innerHeight}）`);
    assertEqual(card.scrollHeight > card.clientHeight, true, "v457 ui6：試験の本文はカードの中でスクロールする長さ");

    // 開いた直後の［×］の位置は今までと同じ（カードの上から 6px。枠線 1px を含め ±2px）
    const closeTop0 = close.getBoundingClientRect().top - cardRect.top;
    assertEqual(Math.abs(closeTop0 - 7) <= 2, true, `v457 ui6：開いた直後の［×］はカードの上から約 6px（${Math.round(closeTop0)}）`);
    // ［×］は場所を取らない（見出しの位置は今までと同じ：カードの上の余白 26px のすぐ下）
    const titleTop0 = title.getBoundingClientRect().top - cardRect.top;
    assertEqual(titleTop0 >= 26 && titleTop0 <= 50, true, `v457 ui6：見出しの位置は［×］に押し下げられない（${Math.round(titleTop0)}）`);

    // 下まで動かしても［×］はカードの上に見えていて、押せる
    card.scrollTop = card.scrollHeight;
    await frames();
    const closeRect = close.getBoundingClientRect();
    assertEqual(card.scrollTop > 100, true, "v457 ui6：カードを下まで動かした");
    assertEqual(closeRect.top >= cardRect.top - 1 && closeRect.bottom <= cardRect.top + 60, true, `v457 ui6：下まで動かしても［×］はカードの上に残る（上=${Math.round(closeRect.top - cardRect.top)}）`);
    const hitAt = document.elementFromPoint(...centerOf(close));
    assertEqual(hits(close, ...centerOf(close)), true, `v457 ui6：下まで動かしても［×］を押せる（本文に隠れない。押した所＝${hitAt?.tagName}.${hitAt?.className}）`);
  } finally {
    setTestSafeArea(false);
    overlay.remove();
  }
}

async function testAppUpdatesDialog() {
  const removeCss = await loadCss("css/appUpdates.css");
  const { dialog, head, title, close } = buildAppUpdatesDialog();
  setTestSafeArea(true);
  try {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.scrollTop = 0;
    await frames();
    const box = dialog.getBoundingClientRect();
    assertEqual(box.top >= SAFE_TOP, true, `v457 ui6：お知らせ（dialog）の上は安全領域より下（上=${Math.round(box.top)}）`);
    assertEqual(box.bottom <= innerHeight - SAFE_BOTTOM, true, `v457 ui6：お知らせ（dialog）の下は安全領域より上（下=${Math.round(box.bottom)}）`);
    assertEqual(dialog.scrollHeight > dialog.clientHeight, true, "v457 ui6：試験のお知らせは中でスクロールする長さ");
    const headTop0 = head.getBoundingClientRect().top - box.top;

    dialog.scrollTop = dialog.scrollHeight;
    await frames();
    assertEqual(dialog.scrollTop > 100, true, "v457 ui6：お知らせを下まで動かした");
    const headRect = head.getBoundingClientRect();
    assertEqual(Math.abs(headRect.top - box.top - headTop0) <= 1, true, `v457 ui6：下まで動かしても題名と［×］の帯は箱の上に残る（${Math.round(headRect.top - box.top)}）`);
    assertEqual(hits(close, ...centerOf(close)), true, "v457 ui6：下まで動かしても［×］を押せる");
    assertEqual(hits(title, ...centerOf(title)), true, "v457 ui6：下まで動かしても題名が見える（本文が上に重ならない）");
    // 固定の帯は小さく（本文の場所を取りすぎない）：箱の高さの 1/4 以下
    assertEqual(headRect.height <= Math.max(80, box.height / 4), true, `v457 ui6：固定の帯の高さは控えめ（${Math.round(headRect.height)}px）`);
  } finally {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    setTestSafeArea(false);
    dialog.remove();
    removeCss();
  }
}

// 背景のスクロールの固定：<dialog> を開くと固定し、閉じると元の位置へ戻る（js/scrollLock.js の syncScrollLockState）
async function testScrollLockDialog() {
  const spacer = document.createElement("div");
  spacer.style.height = "3000px";
  document.body.appendChild(spacer);
  const originalY = window.scrollY;
  const dialog = document.createElement("dialog");
  dialog.textContent = "試験の dialog";
  document.body.appendChild(dialog);
  try {
    window.scrollTo(0, 321);
    await frames();
    const y0 = Math.round(window.scrollY);
    assertEqual(y0, 321, "v457 ui6：試験の前にページを 321px 動かした");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    syncScrollLockState();
    assertEqual(document.body.style.position, "fixed", "v457 ui6：dialog を開くと背景（body）を固定する");
    assertEqual(document.body.style.top, "-321px", "v457 ui6：固定中も見た目の位置は開く前のまま（top = −321px）");
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    syncScrollLockState();
    await frames();
    assertEqual(document.body.style.position, "", "v457 ui6：dialog を閉じると固定を解く");
    assertEqual(Math.round(window.scrollY), 321, "v457 ui6：閉じたら開く前の位置（321px）へ戻る");

    // open 属性だけの dialog（showModal の無い古い端末の代わりの開き方）も同じ
    dialog.setAttribute("open", "");
    syncScrollLockState();
    assertEqual(document.body.style.position, "fixed", "v457 ui6：open 属性で開いた dialog でも背景を固定する");
    dialog.removeAttribute("open");
    syncScrollLockState();
    await frames();
    assertEqual(document.body.style.position === "" && Math.round(window.scrollY) === 321, true, "v457 ui6：open 属性を外すと固定を解き、元の位置へ戻る");
  } finally {
    if (dialog.open && typeof dialog.close === "function") dialog.close();
    dialog.remove();
    syncScrollLockState(); // 念のため（ほかのテストへ固定を残さない）
    spacer.remove();
    window.scrollTo(0, originalY);
  }
}

// 写真の［飾る・楽しむ・そのほか］4つ（js/photoStudioHome.js と同じ形）を、幅 320・390 の iframe に本物の CSS で置いて測る
const PHOTO_TOOL_LABELS = [
  ["推しフォトスタジオ", "写真をかわいく加工"],
  ["写真を撮る", "撮ってすぐ飾る"],
  ["ストーリー", "1日をふり返る"],
  ["バックアップ", "機種変更の備え"],
];

function photoToolsDoc() {
  const base = new URL(".", location.href).href;
  const tools = PHOTO_TOOL_LABELS.map(
    ([title, sub]) => `<button type="button" class="ps-home-tool"><span class="ps-icon"></span><span class="ps-main-texts"><b>${title}</b><small>${sub}</small></span></button>`
  ).join("");
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${base}">
    <link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="css/photoStudio.css"></head>
    <body><section id="photo-studio-screen" class="screen photo-studio-screen is-active"><section class="ps-home-extra"><p class="ps-home-extra-title">飾る・楽しむ・そのほか</p><div class="ps-home-tools">${tools}</div></section></section></body></html>`;
}

async function measurePhotoTools(width) {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute; left:-10000px; top:0; width:${width}px; height:700px; border:0;`;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.srcdoc = photoToolsDoc();
  document.body.appendChild(frame);
  try {
    await Promise.race([loaded, wait(8000)]);
    await wait(50);
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const grid = doc.querySelector(".ps-home-tools");
    const tools = [...doc.querySelectorAll(".ps-home-tool")];
    const columns = win.getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
    const vw = doc.documentElement.clientWidth;
    const out = tools.filter((tool) => {
      const rect = tool.getBoundingClientRect();
      return rect.left < -0.5 || rect.right > vw + 0.5;
    }).length;
    const clipped = [...doc.querySelectorAll(".ps-home-tool b, .ps-home-tool small")].filter((text) => text.scrollWidth > text.clientWidth + 1).length;
    return { columns, overflow: doc.documentElement.scrollWidth - vw, out, clipped, count: tools.length };
  } finally {
    frame.remove();
  }
}

async function testPhotoTools() {
  for (const width of [320, 390]) {
    const result = await measurePhotoTools(width);
    assertEqual(result.count, 4, `v457 ui6：写真の4ボタン（幅 ${width}px）を置けた`);
    assertEqual(result.columns, 2, `v457 ui6：幅 ${width}px では 2列×2段（4列だと文字が折り返す）`);
    assertEqual(result.overflow <= 0, true, `v457 ui6：幅 ${width}px でページが横にはみ出さない（${result.overflow}px）`);
    assertEqual(result.out, 0, `v457 ui6：幅 ${width}px で4つとも画面の中`);
    assertEqual(result.clipped, 0, `v457 ui6：幅 ${width}px でボタンの文字が途中で切れない`);
  }
}

// ---- v457 ui7：貼り付けた［×］が本文・ボタン・題名を隠さない・押す所を取らない ----
// 幅 320（SE）・390 と、文字 100%・120% の iframe に、本物の css/style.css でモーダルを置いて測る。
// 題名は SE で1行いっぱいになる「タイムアタックについて」（v456 までは右の字が［×］の下に隠れていた）。
function modalDoc(fontPercent) {
  const base = new URL(".", location.href).href;
  const rows = Array.from({ length: 30 }, (_, i) => `<p>本文 ${i + 1} 行目：右の端まで届く長さの文を入れて、［×］の下を通るか確かめる。</p>`).join("");
  return `<!DOCTYPE html><html lang="ja" style="font-size:${fontPercent}%"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${base}">
    <link rel="stylesheet" href="css/style.css"></head><body>
    <div class="modal-overlay" id="t-overlay"><div class="modal-card" id="t-card">
      <button type="button" class="modal-close-button" id="t-close" aria-label="閉じる">×</button>
      <h2 id="t-title">タイムアタック<wbr>について</h2>
      <p class="modal-lead">説明の文</p>
      <button type="button" class="primary-button" id="t-wide-button" style="width:100%">横いっぱいのボタン</button>
      ${rows}
      <button type="button" class="primary-button" id="t-last-button" style="width:100%">いちばん下のボタン</button>
    </div></div></body></html>`;
}

async function mountModal(width, fontPercent) {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute; left:-10000px; top:0; width:${width}px; height:640px; border:0;`;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.srcdoc = modalDoc(fontPercent);
  document.body.appendChild(frame);
  await Promise.race([loaded, wait(8000)]);
  const doc = frame.contentDocument;
  try {
    await Promise.race([doc.fonts.ready, wait(4000)]);
  } catch {
    /* 古いブラウザ */
  }
  // 開くときの動き（screenEnter）を終わらせてから測る（終わりの無い飾りの動きは終わらせられないので除く）
  doc.getAnimations?.().forEach((animation) => {
    try {
      animation.finish();
    } catch {
      /* 無限に続く動き */
    }
  });
  await wait(30);
  return { frame, doc, win: frame.contentWindow };
}

const overlapArea = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

async function testStickyCloseDoesNotHideContent() {
  for (const width of [320, 390]) {
    for (const font of [100, 120]) {
      const { frame, doc, win } = await mountModal(width, font);
      const label = `v457 ui7（幅 ${width}・文字 ${font}%）`;
      try {
        const card = doc.getElementById("t-card");
        const close = doc.getElementById("t-close");
        const title = doc.getElementById("t-title");
        const xRect = close.getBoundingClientRect();
        const inner = { left: xRect.left + 1, right: xRect.right - 1, top: xRect.top + 1, bottom: xRect.bottom - 1 };
        // (0) ［×］はカードの右上の角から約 6px（v455 までの absolute と同じ所）。スクロールバーが場所を取る端末では、その幅の分だけ内側。
        //     v457 ui6 の sticky では、もとの right: 6px が「余白の内側から 6px」として効いて、角から 27px に寄っていた（ui7 で直した）
        {
          const cardBox = card.getBoundingClientRect();
          const cardStyle = win.getComputedStyle(card);
          const scrollbar = card.offsetWidth - card.clientWidth - parseFloat(cardStyle.borderLeftWidth) - parseFloat(cardStyle.borderRightWidth);
          const fromCorner = cardBox.right - xRect.right - scrollbar;
          assertEqual(fromCorner >= 4 && fromCorner <= 9, true, `${label}：［×］はカードの角から約 6px（${Math.round(fromCorner)}px。スクロールバー ${Math.round(scrollbar)}px を除く）`);
          assertEqual(xRect.top - cardBox.top >= 4 && xRect.top - cardBox.top <= 9, true, `${label}：［×］はカードの上から約 6px（${Math.round(xRect.top - cardBox.top)}px）`);
        }
        // (1) いちばん上：題名の字が［×］の下に入らない（字の1行ずつの箱で測る）
        const range = doc.createRange();
        range.selectNodeContents(title);
        const covered = [...range.getClientRects()].reduce((sum, rect) => sum + overlapArea(rect, inner), 0);
        const lineBoxes = [...range.getClientRects()].map((rect) => `${Math.round(rect.left)}-${Math.round(rect.right)}×${Math.round(rect.top)}-${Math.round(rect.bottom)}`).join(" ");
        assertEqual(covered < 4, true, `${label}：題名の字が［×］に隠れない（重なり ${Math.round(covered)}px²。×=${Math.round(xRect.left)}-${Math.round(xRect.right)}×${Math.round(xRect.top)}-${Math.round(xRect.bottom)} 字=${lineBoxes}）`);
        // (1-2) 2行になるときは言葉の境目（<wbr>）で折れる（「タイムアタックについ／て」のように1字だけ落ちない）
        const [firstWord, secondWord] = [...title.childNodes].filter((node) => node.nodeType === 3);
        const topsOf = (node) => {
          const r = doc.createRange();
          r.selectNodeContents(node);
          return new Set([...r.getClientRects()].filter((rect) => rect.width > 0.5).map((rect) => Math.round(rect.top)));
        };
        assertEqual(topsOf(firstWord).size === 1 && topsOf(secondWord).size === 1, true, `${label}：題名は言葉の途中で折れない（「タイムアタック」「について」がそれぞれ1行）`);
        // (2) 題名の真ん中は今までと同じ（カードの中身の真ん中）。左右を同じだけあけたため
        const cardRect = card.getBoundingClientRect();
        const cs = win.getComputedStyle(card);
        const contentCenter = cardRect.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) + card.clientWidth / 2 - (parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) / 2;
        const titleRect = title.getBoundingClientRect();
        assertEqual(Math.abs(titleRect.left + titleRect.width / 2 - contentCenter) <= 1.5, true, `${label}：題名は真ん中のまま（ずれ ${Math.round(titleRect.left + titleRect.width / 2 - contentCenter)}px）`);
        // (3) ［×］は不透明（下を通る本文の字が透けて［×］と混ざらない）
        const bg = win.getComputedStyle(close).backgroundColor;
        assertEqual(!/rgba\(.*,\s*0(\.\d+)?\)$/.test(bg) && bg !== "transparent", true, `${label}：［×］の地は不透明（${bg}）`);
        // (4) 本文の横いっぱいのボタンを［×］の下まで動かしても：［×］は押せる・ボタンの見えている所を押すとボタンに届く
        const wide = doc.getElementById("t-wide-button");
        card.scrollTop += wide.getBoundingClientRect().top - (xRect.top + 4);
        await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        const x2 = close.getBoundingClientRect();
        const w2 = wide.getBoundingClientRect();
        assertEqual(overlapArea(w2, x2) > 0, true, `${label}：試験の形：ボタンが［×］の下を通っている`);
        const hitX = doc.elementFromPoint(x2.left + x2.width / 2, x2.top + x2.height / 2);
        assertEqual(hitX === close || close.contains(hitX), true, `${label}：ボタンの上でも［×］を押せる（本文が［×］の上に出ない）`);
        const hitW = doc.elementFromPoint(w2.left + 20, (Math.max(w2.top, x2.top) + Math.min(w2.bottom, x2.bottom)) / 2);
        assertEqual(hitW === wide || wide.contains(hitW), true, `${label}：［×］の横のボタンの見えている所を押すと、ボタンに届く（［×］が取らない）`);
        // (5) 少し下へ動かすと、ボタン全体が［×］から外れて全部見える（隠れたままにならない）
        card.scrollTop -= x2.bottom - w2.top + 8;
        await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        assertEqual(overlapArea(wide.getBoundingClientRect(), close.getBoundingClientRect()), 0, `${label}：少し動かせばボタン全体が［×］の下から出る`);
        // (6) いちばん下まで動かすと、最後のボタンは［×］と重ならず押せる
        card.scrollTop = card.scrollHeight;
        await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        const last = doc.getElementById("t-last-button");
        const lr = last.getBoundingClientRect();
        assertEqual(overlapArea(lr, close.getBoundingClientRect()) === 0 && lr.bottom <= card.getBoundingClientRect().bottom + 1, true, `${label}：いちばん下のボタンは［×］と重ならず見える`);
      } finally {
        frame.remove();
      }
    }
  }
}

export async function runPopupLayoutTests() {
  await testModalCard();
  await testAppUpdatesDialog();
  await testScrollLockDialog();
  await testPhotoTools();
  await testStickyCloseDoesNotHideContent();
}
