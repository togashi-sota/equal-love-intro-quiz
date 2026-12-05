// 【2026-12-06 v438】聖地巡礼の画面の UX の直し（第三者 UX レビュー C:\EqualLove-ai-lab\v438\uxreview\ISSUES.md の I-01・I-03〜I-10・I-12・I-13・I-16・I-18）のテスト。
// ・I-01：マイ巡礼の「思い出を残す」の3つのボタンが、本物の CSS の中で押した所にある（見えない写真の入力がかぶらない）・押すと画面が開く
//   原因は css/seichi.css の統合のときの衝突の跡（「=======」と閉じていない「{」）で、後ろのスタイルが効いていなかった。CSS の形も確かめる
import { buildMemoryEntryCard } from "../js/seichiPersonalSection.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

// 本物の CSS の iframe（幅 width）に要素を置いて、measure(doc, frameWindow) を呼ぶ
async function inRealCss(node, width, measure) {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:absolute;left:-10000px;top:0;width:${width}px;height:844px;border:0;visibility:hidden;`;
  frame.srcdoc =
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="css/seichi.css">' +
    '<style>.screen.is-active{animation:none!important}</style></head>' +
    '<body data-screen="seichi"><main class="game-frame"><section class="screen seichi-screen is-active"><div class="seichi-content" id="frame-content"></div></section></main></body></html>';
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const doc = frame.contentDocument;
  await waitFor(() => [...doc.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet));
  doc.getElementById("frame-content").append(doc.adoptNode(node));
  await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => frame.contentWindow.requestAnimationFrame(resolve)));
  try {
    return await measure(doc, frame.contentWindow);
  } finally {
    frame.remove();
  }
}

// CSS の文字の形：衝突の跡が無い・コメントを除いた「{」と「}」の数が合う
function cssShape(text) {
  const markers = text.split("\n").filter((line) => /^(<<<<<<<|=======|>>>>>>>)( |$)/.test(line)).length;
  const body = text.replace(/\/\*[\s\S]*?\*\//g, "");
  let depth = 0;
  let negative = false;
  for (const ch of body) {
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    if (depth < 0) negative = true;
  }
  return { markers, depth, negative };
}

async function runCssShapeTests() {
  console.log("--- v438 UX 直し：CSS に統合の衝突の跡が残っていない（I-01 の原因） ---");
  for (const file of ["css/style.css", "css/seichi.css", "css/photoStudio.css"]) {
    const response = await fetch(file, { cache: "no-store" });
    if (!response.ok) continue; // 無いファイルは飛ばす（photoStudio.css は版によって無い）
    const shape = cssShape(await response.text());
    assertEqual(shape, { markers: 0, depth: 0, negative: false }, `${file}：「=======」などの跡が無く、括弧の数が合う（閉じていない「{」があると後ろのスタイルが全部効かない）`);
  }
}

async function runMemoryEntryTests() {
  console.log("--- v438 UX 直し（I-01）：マイ巡礼の「思い出を残す」の3つのボタン ---");
  for (const width of [320, 390]) {
    const calls = [];
    const feature = { openMemory: (mode, args) => calls.push([mode, args]) };
    const card = buildMemoryEntryCard({ feature, idPrefix: "seichi-my-memory-entry", compact: true });
    const result = await inRealCss(card, width, (doc, win) => {
      const report = {};
      for (const id of ["compare", "place"]) {
        const button = doc.getElementById(`seichi-my-memory-entry-${id}`);
        const rect = button.getBoundingClientRect();
        const top = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const style = win.getComputedStyle(button);
        report[id] = { onTop: button.contains(top), radius: style.borderTopLeftRadius !== "0px", surface: style.backgroundColor !== "rgb(240, 240, 240)" };
        // 本物の利用者と同じように、見えている所の要素を押す
        top?.click();
      }
      const photo = doc.getElementById("seichi-my-memory-entry-photo");
      const input = doc.getElementById("seichi-my-memory-entry-photo-input");
      const photoRect = photo.getBoundingClientRect();
      const inputRect = input.getBoundingClientRect();
      report.inputInsidePhotoRow = inputRect.width <= photoRect.width + 1 && inputRect.height <= photoRect.height + 1;
      return report;
    });
    assertEqual(
      result,
      { compare: { onTop: true, radius: true, surface: true }, place: { onTop: true, radius: true, surface: true }, inputInsidePhotoRow: true },
      `幅 ${width}px：［参考写真と比べる］［自分だけの聖地を登録］は押した所にボタンがあり（写真の入力がかぶらない）、ほかの入口と同じ角丸・白の見た目`,
    );
    assertEqual(calls.map(([mode]) => mode), ["compare", "memory-new"], `幅 ${width}px：見えている所を押すと、自由に比べる・自分だけの聖地の画面を開く`);
  }
}

export async function runSeichiUxFix438Tests() {
  await runCssShapeTests();
  await runMemoryEntryTests();
}
