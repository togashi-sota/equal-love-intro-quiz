// ホームの文字を大きくしたとき（iPhone SE・html の文字 120%）の折り返しと、ふだんの大きさでホームが長くならないことの再発防止テスト（v457 ui7）。
//
// 本人の依頼（2026-12-18 の 1）：
// - 文字を大きくした SE で、ホームの札（「近くの…」「カレン…」）・メンバー名（「大谷映美…」）が「…」で切れていた。
//   字を小さくせず、自然な所（言葉・姓と名の境目）で2行にする。メンバー名はフルネームが読めること。
// - ふだんの文字の大きさでは、ホームが長くならない・イントロクイズの［スタート］が下がらない。
//
// 測り方：本物の index.html から #start-screen の部分だけを取り出し（スクリプトは動かさない＝通信しない）、
// index.html が読む CSS を全部つけた iframe（幅 320・390・412）に置いて、実際の位置・大きさを getBoundingClientRect で測る。
// メンバーのカードは本物の js/homeMembersSection.js で作る。文字の大きさは iframe の html の font-size（100%・120%）で変える。
import { assertEqual } from "./test-utils.js";
import { MEMBERS } from "../js/data/members.js";
import { buildHomeMemberCardModels, buildHomeMemberCard, splitMemberNameParts } from "../js/homeMembersSection.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let homeSourceCache = null;

// index.html を読み、CSS の一覧と #start-screen の HTML を取り出す（1回だけ）
async function loadHomeSource() {
  if (homeSourceCache) return homeSourceCache;
  const html = await (await fetch("index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const styles = [...doc.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute("href")).filter((href) => href && !/^https?:/.test(href));
  const start = doc.getElementById("start-screen");
  // アイコンの <symbol> の定義（<svg> の中）も持っていく（無くても大きさは CSS で決まるが、本物に近づける）
  const sprites = [...doc.querySelectorAll("svg")].filter((svg) => svg.querySelector("symbol")).map((svg) => svg.outerHTML).join("");
  homeSourceCache = { styles, startHtml: start ? start.outerHTML : "", sprites };
  return homeSourceCache;
}

// 幅 width・文字 fontPercent% のホームを iframe に置く。戻り値：{ frame, doc, win }
async function mountHome(width, fontPercent) {
  const { styles, startHtml, sprites } = await loadHomeSource();
  const base = new URL(".", location.href).href;
  const links = styles.map((href) => `<link rel="stylesheet" href="${href}">`).join("");
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute; left:-10000px; top:0; width:${width}px; height:740px; border:0;`;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.srcdoc = `<!DOCTYPE html><html lang="ja" style="font-size:${fontPercent}%"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${base}">${links}</head>
    <body data-screen="start"><div style="display:none">${sprites}</div><main class="game-frame">${startHtml}</main></body></html>`;
  document.body.appendChild(frame);
  await Promise.race([loaded, wait(10000)]);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  const start = doc.getElementById("start-screen");
  start?.classList.add("is-active");
  start?.removeAttribute("hidden");
  // メンバーのカード（本物の組み立て）
  const grid = doc.getElementById("home-member-grid");
  if (grid) grid.replaceChildren(...buildHomeMemberCardModels(MEMBERS, []).map((model) => doc.adoptNode(buildHomeMemberCard(model, () => {}))));
  // Web フォントの読み込みを待つ（文字の幅が変わるため）
  try {
    await Promise.race([doc.fonts.ready, wait(4000)]);
  } catch {
    /* 古いブラウザ */
  }
  await wait(60);
  return { frame, doc, win };
}

// 要素の文字が何行か（行の箱の数。<wbr> で分けた text node もまとめて数える）
function lineCount(element) {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const tops = [...range.getClientRects()].filter((rect) => rect.width > 0.5 && rect.height > 0.5).map((rect) => Math.round(rect.top));
  return new Set(tops).size;
}

const isCut = (element) => element.scrollWidth > element.clientWidth + 1;

function measureHome(doc) {
  const members = [...doc.querySelectorAll(".home-member")].map((card) => {
    const name = card.querySelector(".home-member-name");
    const texts = [...name.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
    // 2行のとき、2行目の頭が「名」の頭か（姓の途中・名の途中で折れていないか）
    let breakAtFamily = !(lineCount(name) >= 2 && texts.length !== 2); // 2行なのに姓と名に分かれていない＝字の途中で折れた
    if (lineCount(name) >= 2 && texts.length === 2) {
      const range = doc.createRange();
      range.selectNodeContents(texts[0]);
      const familyRects = [...range.getClientRects()];
      range.selectNodeContents(texts[1]);
      const givenRects = [...range.getClientRects()];
      breakAtFamily = new Set(familyRects.map((rect) => Math.round(rect.top))).size === 1 && new Set(givenRects.map((rect) => Math.round(rect.top))).size === 1 && givenRects[0].top > familyRects[0].top + 1;
    }
    return { text: name.textContent, lines: lineCount(name), cut: isCut(name), breakAtFamily, cardHeight: card.getBoundingClientRect().height, widths: `${name.scrollWidth}/${name.clientWidth}` };
  });
  const labels = [...doc.querySelectorAll(".home-info-label")].map((label) => ({ text: label.textContent, lines: lineCount(label), cut: isCut(label) }));
  const infoRow = doc.getElementById("home-quick-row");
  const placeholder = doc.querySelector(".home-search-entry-placeholder");
  const placeholderShown = placeholder && placeholder.getClientRects().length && placeholder.getBoundingClientRect().width > 2;
  const celebration = doc.querySelector("#celebration-archive-home-link small");
  const oshi = doc.getElementById("oshi-summary-chip-text");
  const playerName = doc.getElementById("player-name-chip-text");
  return {
    members,
    labels,
    infoRowHeight: infoRow ? infoRow.getBoundingClientRect().height : 0,
    placeholder: placeholderShown ? { lines: lineCount(placeholder), cut: isCut(placeholder) } : null,
    oshi: oshi ? { lines: lineCount(oshi), lastLineChars: lastLineLength(oshi) } : null,
    playerName: playerName ? { lines: lineCount(playerName), cut: isCut(playerName) } : null,
    celebration: celebration ? { lines: lineCount(celebration), cut: isCut(celebration), linkHeight: celebration.parentElement.getBoundingClientRect().height } : null,
    docOverflow: doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
  };
}

// 最後の行に何文字あるか（1字だけ次の行へ落ちる「登録しよ／う」を見つける）
function lastLineLength(element) {
  const doc = element.ownerDocument;
  const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const tops = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (let i = 0; i < node.nodeValue.length; i += 1) {
      const range = doc.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.height > 0.5) tops.push(Math.round(rect.top));
    }
  }
  if (!tops.length) return 0;
  const last = Math.max(...tops);
  return tops.filter((top) => Math.abs(top - last) <= 2).length;
}

function testSplitMemberNameParts() {
  assertEqual(splitMemberNameParts("大谷映美里", "大谷").join("|"), "大谷|映美里", "v457 ui7：名前を姓と名に分ける");
  assertEqual(splitMemberNameParts("佐々木舞香", "佐々木").join("|"), "佐々木|舞香", "v457 ui7：3文字の姓");
  assertEqual(splitMemberNameParts("大谷映美里", undefined).join("|"), "大谷映美里", "v457 ui7：姓が無いときは分けない");
  assertEqual(splitMemberNameParts("大谷映美里", "山本").join("|"), "大谷映美里", "v457 ui7：姓が名前の頭と合わないときは分けない");
  const active = MEMBERS.filter((member) => member.status === "active");
  assertEqual(active.every((member) => member.familyName && member.name.startsWith(member.familyName) && member.name.length > member.familyName.length), true, "v457 ui7：現役メンバー全員に姓（familyName）がある");
  const card = buildHomeMemberCard(buildHomeMemberCardModels(MEMBERS, [])[0], () => {});
  const name = card.querySelector(".home-member-name");
  assertEqual(name.textContent, active[0].name, "v457 ui7：カードの名前の文字は元のまま（<wbr> は文字を足さない）");
  assertEqual(name.querySelectorAll("wbr").length, 1, "v457 ui7：姓と名の間に折り返してよい所（<wbr>）が1つ");
}

async function testHomeAtNormalSize() {
  // ふだんの文字の大きさ：変えた所はどれも1行のまま（＝ホームの高さ・［スタート］の位置は変わらない）
  for (const width of [320, 390, 412]) {
    const { frame, doc } = await mountHome(width, 100);
    try {
      const m = measureHome(doc);
      assertEqual(m.members.length, 10, `v457 ui7（幅 ${width}・文字 100%）：メンバーのカード 10 枚を置けた`);
      assertEqual(m.members.filter((member) => member.lines !== 1).map((member) => member.text).join("、"), "", `v457 ui7（幅 ${width}・文字 100%）：メンバー名は全員1行（カードが高くならない）`);
      assertEqual(m.members.filter((member) => member.cut).map((member) => member.text).join("、"), "", `v457 ui7（幅 ${width}・文字 100%）：メンバー名は切れない`);
      // カードの高さは今までと同じ最小の高さ（64px）。1行の名前ならこれより高くならない
      assertEqual(m.members.every((member) => Math.abs(member.cardHeight - m.members[0].cardHeight) < 1 && member.cardHeight <= 64.5), true, `v457 ui7（幅 ${width}・文字 100%）：メンバーのカードの高さは今までと同じ（${Math.round(m.members[0].cardHeight)}px）`);
      assertEqual(m.labels.filter((label) => label.lines !== 1).map((label) => label.text).join("、"), "", `v457 ui7（幅 ${width}・文字 100%）：上の4つの札は1行`);
      assertEqual(m.labels.filter((label) => label.cut).map((label) => label.text).join("、"), "", `v457 ui7（幅 ${width}・文字 100%）：上の4つの札は切れない`);
      assertEqual(m.infoRowHeight > 0 && m.infoRowHeight <= 64.5, true, `v457 ui7（幅 ${width}・文字 100%）：上の4つの札の行は 64px のまま（${Math.round(m.infoRowHeight)}px）`);
      if (m.placeholder) assertEqual(m.placeholder.lines, 1, `v457 ui7（幅 ${width}・文字 100%）：検索の案内は1行`);
      assertEqual(m.oshi?.lines, 1, `v457 ui7（幅 ${width}・文字 100%）：「推しメンを登録しよう」は1行`);
      assertEqual(m.playerName?.lines, 1, `v457 ui7（幅 ${width}・文字 100%）：「プレイヤー名を設定」は1行`);
      if (width >= 360) assertEqual(m.celebration?.lines === 1 && m.celebration.linkHeight <= 47.5, true, `v457 ui7（幅 ${width}・文字 100%）：「これまでのお祝いを見返す」は1行・入口の高さは今までと同じ 47px（変更前に測った値）のまま（${Math.round(m.celebration?.linkHeight ?? 0)}px）`);
      assertEqual(m.docOverflow <= 0, true, `v457 ui7（幅 ${width}・文字 100%）：横にはみ出さない（${m.docOverflow}px）`);
    } finally {
      frame.remove();
    }
  }
}

async function testHomeAtLargeText() {
  // 文字 120%（ui6 と同じまね方）：「…」で切らず、言葉・姓と名の境目で2行まで
  for (const width of [320, 390, 412]) {
    const { frame, doc } = await mountHome(width, 120);
    try {
      const m = measureHome(doc);
      assertEqual(m.members.filter((member) => member.cut).map((member) => member.text).join("、"), "", `v457 ui7（幅 ${width}・文字 120%）：メンバー名が「…」で切れない（フルネームが読める。1人目の幅 ${m.members[0]?.widths}）`);
      assertEqual(m.members.filter((member) => member.lines > 2).map((member) => member.text).join("、"), "", `v457 ui7（幅 ${width}・文字 120%）：メンバー名は2行まで`);
      assertEqual(m.members.filter((member) => !member.breakAtFamily).map((member) => member.text).join("、"), "", `v457 ui7（幅 ${width}・文字 120%）：2行になる名前は姓と名の境目で折れる`);
      assertEqual(m.labels.filter((label) => label.cut).map((label) => label.text).join("、"), "", `v457 ui7（幅 ${width}・文字 120%）：上の4つの札が「…」で切れない`);
      assertEqual(m.labels.filter((label) => label.lines > 2).map((label) => label.text).join("、"), "", `v457 ui7（幅 ${width}・文字 120%）：上の4つの札は2行まで`);
      if (m.placeholder) assertEqual(m.placeholder.cut, false, `v457 ui7（幅 ${width}・文字 120%）：検索の案内が「…」で切れない`);
      assertEqual(m.oshi && (m.oshi.lines === 1 || m.oshi.lastLineChars >= 3), true, `v457 ui7（幅 ${width}・文字 120%）：「推しメンを登録しよう」が1字だけ次の行に落ちない（最後の行 ${m.oshi?.lastLineChars} 字）`);
      assertEqual(m.playerName?.cut, false, `v457 ui7（幅 ${width}・文字 120%）：「プレイヤー名を設定」が「…」で切れない`);
      assertEqual(m.celebration?.cut, false, `v457 ui7（幅 ${width}・文字 120%）：「これまでのお祝いを見返す」が「…」で切れない`);
      assertEqual(m.docOverflow <= 0, true, `v457 ui7（幅 ${width}・文字 120%）：横にはみ出さない（${m.docOverflow}px）`);
    } finally {
      frame.remove();
    }
  }
}

// 調べるとき用（テストでは使わない）：幅・文字の大きさごとの測った値
export async function debugMeasureHome(width, fontPercent) {
  const { frame, doc } = await mountHome(width, fontPercent);
  try {
    const m = measureHome(doc);
    const grid = doc.getElementById("home-member-grid");
    return { ...m, gridWidth: grid?.getBoundingClientRect().width, font: doc.defaultView.getComputedStyle(doc.querySelector(".home-member-name")).fontFamily };
  } finally {
    frame.remove();
  }
}

export async function runHomeLargeTextTests() {
  testSplitMemberNameParts();
  await testHomeAtNormalSize();
  await testHomeAtLargeText();
}
