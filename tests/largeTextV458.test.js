// 文字を大きくしたとき（html の文字 120%）の残り5つの再発防止テスト（2026-12-19 v458 ui8）。
//
// 本人の依頼（2026-12-19 の 1）：
// 1. ホームの4つの札の小さな説明（「今日の発表N件」「推しの話題1件」「今週3件」など）が「…」で切れる → 言葉の境目で2行に
// 2. プレイ履歴の「総プレイ回数」が「総プレイ回／数」と1字だけ次の行に落ちる → 境目で折る・入るなら1行
// 3. カレンダーの［週間・月間一覧・カレンダー］の切り替えが右の端に付く → 枠の中に収める・押せる高さ 44px のまま
// 4. 写真の画面の見出し「写真・動画を保存して見る場所」・［＋ 写真・動画を選んで追加］が切れる
// 5. 写真の一覧の日付・思い出の列の日付が「…」で切れる
// ふだんの文字の大きさでは、どれも今までと同じ（1行・同じ高さ・同じ幅）。
//
// 測り方（tests/homeLargeText.test.js と同じ）：本物の index.html から画面の <section> だけを取り出し（スクリプトは動かさない＝通信しない）、
// index.html が読む CSS を全部つけた iframe（幅 320・375・390・412）に置いて、getBoundingClientRect で測る。
// 中身を JS で作る所（カレンダーの切り替え・写真の画面）は、本物の関数で作ってから iframe に移す。
import { assertEqual } from "./test-utils.js";
import { homeInfoMetaParts, setHomeInfoMetaText } from "../js/homeInfoMeta.js";
import { renderCalendarViewSwitchForTest } from "../js/calendarScreen.js";
import { renderPhotoHome } from "../js/photoStudioHome.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let sourceCache = null;

async function loadSource() {
  if (sourceCache) return sourceCache;
  const html = await (await fetch("index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const styles = [...doc.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute("href")).filter((href) => href && !/^https?:/.test(href));
  const sprites = [...doc.querySelectorAll("svg")].filter((svg) => svg.querySelector("symbol")).map((svg) => svg.outerHTML).join("");
  sourceCache = { styles, sprites, doc };
  return sourceCache;
}

// 幅 width・文字 fontPercent% で、index.html の <section id=sectionId> を置く。高さ 740（ホームの札の小さな説明は高さ 620px 以下では出さない決まり）
async function mountSection(sectionId, screenName, width, fontPercent) {
  const { styles, sprites, doc: source } = await loadSource();
  const section = source.getElementById(sectionId);
  const base = new URL(".", location.href).href;
  const links = styles.map((href) => `<link rel="stylesheet" href="${href}">`).join("");
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute; left:-10000px; top:0; width:${width}px; height:740px; border:0;`;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.srcdoc = `<!DOCTYPE html><html lang="ja" style="font-size:${fontPercent}%"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${base}">${links}</head>
    <body data-screen="${screenName}"><div style="display:none">${sprites}</div><main class="game-frame">${section ? section.outerHTML : ""}</main></body></html>`;
  document.body.appendChild(frame);
  await Promise.race([loaded, wait(10000)]);
  const doc = frame.contentDocument;
  const screen = doc.getElementById(sectionId);
  screen?.classList.add("is-active");
  screen?.removeAttribute("hidden");
  try {
    await Promise.race([doc.fonts.ready, wait(4000)]);
  } catch {
    /* 古いブラウザ */
  }
  await wait(60);
  finishAnimations(doc);
  return { frame, doc };
}

// 後から入れた字の Web フォント（字の範囲ごとに分かれていて、使った字の分だけ後から読む）を待つ。
// 待たないと、代わりの細い字の幅で測ってしまい、本物では切れる字を「切れない」と見誤る
async function waitFonts(doc) {
  void doc.body.offsetHeight; // 字の配置を先に決めさせ、必要なフォントの読み込みを始めさせる
  await wait(30);
  try {
    await Promise.race([doc.fonts.ready, wait(4000)]);
  } catch {
    /* 古いブラウザ */
  }
  await wait(30);
}

// 画面が出るときの動き（少し小さい所から大きくなる等）を終わらせてから測る（途中だと高さが 43.5px のように小さく測れる）
function finishAnimations(doc) {
  for (const animation of doc.getAnimations()) {
    try {
      animation.finish();
    } catch {
      /* 終わらない動き（無限のくり返し）はそのまま */
    }
  }
}

// 文字の行の数（<wbr> で分けた text node もまとめて数える）
function lineCount(element) {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  return new Set([...range.getClientRects()].filter((rect) => rect.width > 0.5 && rect.height > 0.5).map((rect) => Math.round(rect.top))).size;
}

// 1つの text node（＝言葉の境目で分けた1つ）が2行に分かれていないか（言葉の途中で折れていないか）
function brokenInsideWord(element) {
  const doc = element.ownerDocument;
  const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const broken = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.nodeValue.trim()) continue;
    const range = doc.createRange();
    range.selectNodeContents(node);
    const tops = new Set([...range.getClientRects()].filter((rect) => rect.width > 0.5 && rect.height > 0.5).map((rect) => Math.round(rect.top)));
    if (tops.size > 1) broken.push(node.nodeValue);
  }
  return broken;
}

// 「…」で切れている・はみ出している（横・縦。line-clamp で打ち切られたときは縦の scrollHeight が大きい）
const isCut = (element) => element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 2;
// 字が箱の外へはみ出していないか（overflow: visible のボタンは「切れ」ではなく「はみ出し」になる）
function textOverflowsBox(element) {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const box = element.getBoundingClientRect();
  return [...range.getClientRects()].some((rect) => rect.width > 0.5 && (rect.right > box.right + 0.5 || rect.left < box.left - 0.5));
}

// ---- 1. ホームの札の小さな説明 ----
const META_SETS = [
  ["今日の発表12件", "今週13件"],
  ["推しの話題1件", "11/24時点"],
  ["新曲・発売の話題", "今日2件"],
  ["まだ取得なし", "週間・月間"],
  ["ライブ情報あり", "公式で確認"],
];

function testHomeInfoMetaParts() {
  assertEqual(homeInfoMetaParts("今日の発表12件").join("|"), "今日の発表|12件", "v458 ui8：「今日の発表／12件」（数の前で折る）");
  assertEqual(homeInfoMetaParts("推しの話題1件").join("|"), "推しの話題|1件", "v458 ui8：「推しの話題／1件」");
  assertEqual(homeInfoMetaParts("今週3件").join("|"), "今週|3件", "v458 ui8：「今週／3件」");
  assertEqual(homeInfoMetaParts("11/24時点").join("|"), "11/24|時点", "v458 ui8：「11/24／時点」");
  assertEqual(homeInfoMetaParts("まだ取得なし").join("|"), "まだ|取得なし", "v458 ui8：決まった文は決まった境目");
  assertEqual(homeInfoMetaParts("公式NEWS").join("|"), "公式NEWS", "v458 ui8：短い文・知らない文は分けない");
  assertEqual(homeInfoMetaParts(undefined).join("|"), "", "v458 ui8：空でも止まらない");
  const element = document.createElement("small");
  setHomeInfoMetaText(element, "今日の発表12件");
  assertEqual([element.textContent, element.querySelectorAll("wbr").length], ["今日の発表12件", 1], "v458 ui8：字は元の文のまま（<wbr> は字を足さない）・境目は1つ");
  setHomeInfoMetaText(element, "公式NEWS");
  assertEqual([element.textContent, element.querySelectorAll("wbr").length], ["公式NEWS", 0], "v458 ui8：入れ直すと前の境目は残らない");
}

async function testHomeInfoMeta() {
  for (const width of [320, 375, 390, 412]) {
    for (const font of [100, 120]) {
      const { frame, doc } = await mountSection("start-screen", "start", width, font);
      try {
        const metas = () => [...doc.querySelectorAll(".home-info-meta")].filter((meta) => meta.getClientRects().length);
        const row = doc.getElementById("home-quick-row");
        // 初めの文（index.html）：ふだんの大きさでは4つとも1行・札の行は今までと同じ 64px
        if (font === 100) {
          assertEqual(metas().filter((meta) => lineCount(meta) !== 1).map((meta) => meta.textContent).join("、"), "", `v458 ui8（幅 ${width}・文字 100%）：札の小さな説明（初めの文）は1行`);
          assertEqual(row.getBoundingClientRect().height <= 64.5, true, `v458 ui8（幅 ${width}・文字 100%）：札の行の高さは今までと同じ 64px（${Math.round(row.getBoundingClientRect().height)}px）`);
        }
        for (const [news, calendar] of META_SETS) {
          setHomeInfoMetaText(doc.getElementById("official-news-home-sub"), news);
          setHomeInfoMetaText(doc.getElementById("calendar-home-sub"), calendar);
          await waitFonts(doc);
          const label = `v458 ui8（幅 ${width}・文字 ${font}%・「${news}」「${calendar}」）`;
          assertEqual(metas().length, 4, `${label}：小さな説明が4つ見える`);
          assertEqual(metas().filter(isCut).map((meta) => meta.textContent).join("、"), "", `${label}：小さな説明が「…」で切れない`);
          assertEqual(metas().filter((meta) => lineCount(meta) > 2).map((meta) => meta.textContent).join("、"), "", `${label}：2行まで`);
          assertEqual(metas().flatMap(brokenInsideWord).join("、"), "", `${label}：2行になるときは言葉の境目で折れる（「今日の発表／12件」）`);
        }
        assertEqual(doc.documentElement.scrollWidth - doc.documentElement.clientWidth <= 0, true, `v458 ui8（幅 ${width}・文字 ${font}%）：横にはみ出さない`);
        // iPhone の WebKit では、homeRenewal.css の text-wrap-style: pretty が「新曲・／発売の／話題」と3行にして切れた（uxrun の iPhone 13 で測った）。
        // 折る所は <wbr> で決めてあるので pretty は外す。このテスト（Chromium）では幅だけでは見つからないので、形で確かめる
        const wrapStyle = doc.defaultView.getComputedStyle(metas()[0]).textWrapStyle;
        if (wrapStyle !== undefined) assertEqual(wrapStyle !== "pretty", true, `v458 ui8（幅 ${width}・文字 ${font}%）：札の小さな説明は「最後の行を長く」の調整をしない（${wrapStyle}）`);
        assertEqual(metas().some((meta) => doc.defaultView.getComputedStyle(meta).display === "-webkit-box"), false, `v458 ui8（幅 ${width}・文字 ${font}%）：札の小さな説明は -webkit-box にしない（WebKit のボタンの中で字の幅を狭く取る）`);
      } finally {
        frame.remove();
      }
    }
  }
}

// ---- 2. プレイ履歴の「総プレイ回数」 ----
async function testHistorySummaryLabel() {
  for (const width of [320, 375, 390, 412]) {
    for (const font of [100, 120]) {
      const { frame, doc } = await mountSection("history-screen", "history", width, font);
      try {
        const labels = [...doc.querySelectorAll(".history-summary-label")];
        const total = labels.find((label) => label.textContent === "総プレイ回数");
        const label = `v458 ui8（幅 ${width}・文字 ${font}%）`;
        assertEqual(Boolean(total) && total.querySelectorAll("wbr").length === 1, true, `${label}：「総プレイ回数」の字は同じ・境目（<wbr>）が1つ`);
        assertEqual(labels.flatMap(brokenInsideWord).join("、"), "", `${label}：サマリーの札は言葉の途中で折れない（前は「総プレイ回／数」）`);
        if (font === 100) assertEqual(labels.filter((item) => lineCount(item) !== 1).map((item) => item.textContent).join("、"), "", `${label}：ふだんの大きさでは3つとも1行`);
        // 幅 320 の SE（文字 120%）：札の左右の余白を詰めたので1行に入る
        if (width === 320 && font === 120) assertEqual(lineCount(total), 1, `${label}：「総プレイ回数」が1行に入る`);
      } finally {
        frame.remove();
      }
    }
  }
}

// ---- 3. カレンダーの切り替え ----
async function testCalendarViewSwitch() {
  const normalWidths = {};
  for (const width of [320, 375, 390, 412]) {
    for (const font of [100, 120]) {
      const { frame, doc } = await mountSection("calendar-screen", "calendar", width, font);
      try {
        const content = doc.getElementById("calendar-content");
        content.append(renderCalendarViewSwitchForTest());
        await waitFonts(doc);
        finishAnimations(doc);
        const group = content.querySelector(".cal-views");
        const buttons = [...group.querySelectorAll(".cal-view-button")];
        const groupRect = group.getBoundingClientRect();
        const contentRect = content.getBoundingClientRect();
        const label = `v458 ui8（幅 ${width}・文字 ${font}%）`;
        assertEqual(buttons.map((button) => button.textContent).join("・"), "週間・月間一覧・カレンダー", `${label}：3つのボタンの字は同じ`);
        assertEqual(buttons.filter((button) => textOverflowsBox(button) || button.scrollWidth > button.clientWidth + 1).map((button) => button.textContent).join("、"), "", `${label}：ボタンの字がボタンからはみ出さない（前は「カレンダー」がはみ出して右の端に付いた）`);
        assertEqual(groupRect.right <= contentRect.right + 0.5 && group.scrollWidth <= group.clientWidth, true, `${label}：切り替えの枠が画面の中身の幅に収まる（右の余白 ${Math.round(width - groupRect.right)}px）`);
        assertEqual(width - groupRect.right >= 12, true, `${label}：画面の右の端から 12px 以上あく（${Math.round(width - groupRect.right)}px）`);
        assertEqual(buttons.every((button) => button.getBoundingClientRect().height >= 44), true, `${label}：押せる高さは 44px 以上（${buttons.map((button) => button.getBoundingClientRect().height.toFixed(1)).join("・")}px）`);
        assertEqual(buttons.flatMap(brokenInsideWord).join("、"), "", `${label}：折れるなら言葉の境目（「月間／一覧」）`);
        if (font === 100) {
          const widths = buttons.map((button) => button.getBoundingClientRect().width);
          normalWidths[width] = widths;
          assertEqual(Math.max(...widths) - Math.min(...widths) < 1, true, `${label}：ふだんの大きさでは今までどおり3等分（${widths.map(Math.round).join("・")}px）`);
          assertEqual(buttons.filter((button) => lineCount(button) !== 1).length, 0, `${label}：ふだんの大きさでは3つとも1行`);
        }
      } finally {
        frame.remove();
      }
    }
  }
}

// ---- 4・5. 写真の画面（見出し・［追加］・一覧の日付・思い出の列の日付） ----
const blob = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
let seq = 0;
const work = (fields = {}) => ({ workId: `ui8w${(seq += 1)}`, kind: "plain", createdAt: 1_900_000_000_000 + seq, takenAt: "", date: "", thumb: blob(), ...fields });

// 写真の画面の本物の関数で中身を作る（tests/photoV444.test.js と同じ形の仮の api。ファイルを選ぶボタンは js/photoStudioScreen.js の pickInput と同じ形）
function fakePhotoApi(works) {
  return {
    videoEnabled: true, storyEnabled: true, nav: {}, isCurrent: () => true, push: () => {}, aboutStudio: () => null,
    loadAllWorks: async () => works, listAlbums: async () => [], hasSeichiPhotos: async () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    openViewer: () => {}, openPlayer: () => {}, startFromFiles: () => {}, updateWorks: async () => 0,
    pickInput: (text, { id, className, icon = null }) => {
      const label = document.createElement("label");
      label.className = `${className} ps-file-button`;
      const span = document.createElement("span");
      span.textContent = text;
      const input = document.createElement("input");
      input.type = "file";
      input.id = id;
      input.className = "ps-file-input";
      label.append(...[icon, span, input].filter(Boolean));
      return label;
    },
  };
}

async function mountPhotoHome(width, font, works, until) {
  const box = document.createElement("div");
  renderPhotoHome(box, fakePhotoApi(works));
  for (let i = 0; i < 100 && !until(box); i += 1) await wait(20);
  const mounted = await mountSection("photo-studio-screen", "photoStudio", width, font);
  mounted.doc.getElementById("photo-studio-content").append(...[...box.childNodes].map((node) => mounted.doc.adoptNode(node)));
  await waitFonts(mounted.doc);
  finishAnimations(mounted.doc);
  return mounted;
}

// 写真の画面の見出し・日付は、折り返してよい形（nowrap で1行に固めていない）か。
// Chromium（このテスト）と WebKit（iPhone）で字の幅が少し違い、WebKit の方が広い（同じ説明が 179px と 194px）。
// 幅だけを見ると Chromium では切れずに通ってしまうので、形でも確かめる
function wrapStyleProblems(doc, elements) {
  return elements.filter(Boolean).filter((element) => {
    const style = doc.defaultView.getComputedStyle(element);
    return style.whiteSpace === "nowrap" || style.wordBreak !== "keep-all";
  }).map((element) => element.textContent);
}

async function testPhotoHeadings() {
  const year = new Date().getFullYear();
  const dated = [
    ...Array.from({ length: 2 }, () => work({ takenAt: `${year - 1}-12-24T15:00` })),
    ...Array.from({ length: 3 }, () => work({ takenAt: "2019-04-11T19:00" })),
    ...Array.from({ length: 2 }, () => work({ takenAt: `${year}-12-13T11:00` })),
  ];
  // 幅 320 は 130% も（WebKit の広い字の幅のかわりに、もう一段大きい文字で確かめる）
  for (const [width, fonts] of [[320, [100, 120, 130]], [375, [100, 120]], [390, [100, 120]], [412, [100, 120]]]) {
    for (const font of fonts) {
      const label = `v458 ui8（幅 ${width}・文字 ${font}%）`;
      // 写真が無いとき：見出し・説明・大きな［＋ 写真・動画を選んで追加］
      let mounted = await mountPhotoHome(width, font, [], (box) => box.querySelector("#ps-hub-play-empty"));
      try {
        const { doc } = mounted;
        const title = doc.getElementById("ps-hub-keep-title");
        const count = doc.getElementById("ps-home-album-count");
        const add = doc.querySelector("label:has(#ps-home-add-files)");
        const addText = add.querySelector(":scope > span:not(.ps-hub-plus)");
        assertEqual([title.textContent, count.textContent, addText.textContent], ["思い出アルバム", "写真・動画を保存して見る場所", "写真・動画を選んで追加"], `${label}：見出し・説明・［追加］の字は同じ（<wbr> は字を足さない）`);
        assertEqual([title, count].filter(isCut).map((node) => node.textContent).join("、"), "", `${label}：見出し「思い出アルバム」・説明「写真・動画を保存して見る場所」が「…」で切れない`);
        assertEqual(textOverflowsBox(addText) || add.scrollWidth > add.clientWidth + 1 || textOverflowsBox(add), false, `${label}：［＋ 写真・動画を選んで追加］の字がボタンからはみ出さない（前は右が切れた）`);
        assertEqual([title, count, addText].flatMap(brokenInsideWord).join("、"), "", `${label}：折れるなら言葉の境目（「写真・動画を／保存して／見る場所」「写真・動画を／選んで追加」）`);
        if (font === 100 && width >= 375) assertEqual([title, count, addText].filter((node) => lineCount(node) !== 1).map((node) => node.textContent).join("、"), "", `${label}：ふだんの大きさでは1行（今までと同じ）`);
        assertEqual(add.getBoundingClientRect().height >= 44, true, `${label}：［追加］の押せる高さは 44px 以上`);
        assertEqual(wrapStyleProblems(doc, [title, count, add]).join("、"), "", `${label}：見出し・説明・［追加］は言葉の境目で折り返せる形（1行に固めない）`);
      } finally {
        mounted.frame.remove();
      }
      // 写真があるとき：上の見出し・一覧の日付・思い出の列の日付
      mounted = await mountPhotoHome(width, font, dated, (box) => box.querySelector("#ps-home-memory-row") && box.querySelector(".ps-home-day"));
      try {
        const { doc } = mounted;
        const top = [doc.getElementById("ps-hub-keep-title"), doc.getElementById("ps-home-album-count")];
        assertEqual(top.filter(isCut).map((node) => node.textContent).join("、"), "", `${label}・写真あり：上の見出し「思い出アルバム」・件数が「…」で切れない（前は「思い出ア…」）`);
        const days = [...doc.querySelectorAll(".ps-home-day .ps-home-day-text")];
        assertEqual(days.length >= 1, true, `${label}・写真あり：一覧の日付の見出しがある（${days.length}）`);
        assertEqual(wrapStyleProblems(doc, [...top, ...days, ...doc.querySelectorAll(".ps-home-memory b.is-date")]).join("、"), "", `${label}・写真あり：上の見出し・一覧の日付・思い出の列の日付は折り返せる形`);
        assertEqual(days.filter(isCut).map((node) => node.textContent).join("、"), "", `${label}・写真あり：一覧の日付が「…」で切れない（前は「12月13…」）`);
        assertEqual(days.flatMap(brokenInsideWord).join("、"), "", `${label}・写真あり：一覧の日付は折れるなら曜日の前（「12月13日／（日）」）`);
        const tiles = [...doc.querySelectorAll(".ps-home-memory b.is-date")];
        assertEqual(tiles.length >= 1, true, `${label}・写真あり：思い出の列に日付のカードがある（${tiles.length}）`);
        assertEqual(tiles.filter(isCut).map((node) => node.textContent).join("、"), "", `${label}・写真あり：思い出の列の日付が「…」で切れない（前は「${year - 1}年／12月24／日（…」）`);
        const weeks = [...doc.querySelectorAll(".ps-home-memory b.is-date .ps-date-week, .ps-home-day .ps-date-week")];
        assertEqual(weeks.length >= tiles.length && weeks.every((node) => /^（.）$/.test(node.textContent) && doc.defaultView.getComputedStyle(node).display === "inline-block"), true, `${label}・写真あり：「（曜日）」はひとかたまり（inline-block。iPhone の WebKit は「（」の前の <wbr> で折らず「12月24日（／水）」になった）`);
        assertEqual(tiles.flatMap(brokenInsideWord).join("、"), "", `${label}・写真あり：思い出の列の日付は「年」の後・曜日の前でだけ折れる`);
        assertEqual(doc.documentElement.scrollWidth - doc.documentElement.clientWidth <= 0, true, `${label}・写真あり：横にはみ出さない`);
      } finally {
        mounted.frame.remove();
      }
    }
  }
}

export async function runLargeTextV458Tests() {
  testHomeInfoMetaParts();
  await testHomeInfoMeta();
  await testHistorySummaryLabel();
  await testCalendarViewSwitch();
  await testPhotoHeadings();
}

// 調べるとき用（テストでは使わない）：写真の画面（空）の見出し・説明・［追加］の幅
export async function debugPhotoEmpty(width, font) {
  const mounted = await mountPhotoHome(width, font, [], (box) => box.querySelector("#ps-hub-play-empty"));
  try {
    const q = (sel) => mounted.doc.querySelector(sel);
    const m = (el) => (el ? { w: Math.round(el.getBoundingClientRect().width), sw: el.scrollWidth, cw: el.clientWidth, fs: mounted.doc.defaultView.getComputedStyle(el).fontSize, ws: mounted.doc.defaultView.getComputedStyle(el).whiteSpace } : null);
    return { content: m(q("#photo-studio-content")), top: m(q(".ps-home-top")), title: m(q("#ps-hub-keep-title")), count: m(q("#ps-home-album-count")), add: m(q("label:has(#ps-home-add-files)")), addText: m(q("label:has(#ps-home-add-files) > span:not(.ps-hub-plus)")), html: q(".ps-home-top")?.outerHTML.slice(0, 600) };
  } finally {
    mounted.frame.remove();
  }
}
