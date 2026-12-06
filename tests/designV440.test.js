// 【2026-12-06 v440】デザインの統一のテスト（本人が v438 を iPhone で確かめた後の指示 3章）
// ・メンバーから探す：12枚のカードの高さがそろう・名前が1行（1文字ずつ縦に並ばない）・一覧に「・卒業」が無い（卒業はメンバーの画面で分かる）
// ・MV の撮影地のリンク：長い施設名でも、矢印「→」が名前の1行目と同じ行にある（矢印だけが別の行にならない）
// ・撮影地が無い曲の説明で「MV はありません」を重ねない
// 測るのは本物の CSS（style.css・seichi.css）を読んだ iframe の中（幅 320〜1024px）
import { openSeichi } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest, measureInFrame } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const WIDTHS = [320, 375, 390, 393, 430, 768, 1024];

function memberChipReport(doc) {
  return [...doc.querySelectorAll(".seichi-member-chip")].map((chip) => {
    const name = chip.querySelector(".seichi-member-name");
    const style = doc.defaultView.getComputedStyle(name);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
    const range = doc.createRange();
    range.selectNodeContents(name);
    const tops = new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)));
    return {
      name: name.textContent,
      height: Math.round(chip.getBoundingClientRect().height),
      nameLines: tops.size,
      nameHeightOk: name.getBoundingClientRect().height <= lineHeight * 1.2,
      overflow: chip.scrollWidth > chip.clientWidth + 1,
    };
  });
}

async function runMemberCardTests() {
  console.log("--- v440 デザイン：メンバーから探すのカード（12枚を同じ形に） ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-tile="members"]').click();
    const chips = [...main.querySelectorAll(".seichi-member-chip")];
    assertEqual(chips.length, 12, "メンバーから探す：12人のカード");
    assertEqual(chips.filter((chip) => chip.textContent.includes("卒業")).map((chip) => chip.dataset.memberId), [], "一覧のカードに「・卒業」を出さない（件数だけ）");
    assertEqual(chips.every((chip) => /^\d+か所$/.test(chip.querySelector(".seichi-member-count").textContent)), true, "件数は「Nか所」だけ");
    for (const width of WIDTHS) {
      const rows = await measureInFrame(main, width, (doc) => memberChipReport(doc));
      const heights = [...new Set(rows.map((row) => row.height))];
      const bad = rows.filter((row) => row.nameLines !== 1 || !row.nameHeightOk || row.overflow).map((row) => row.name);
      assertEqual([rows.length, heights.length, bad], [12, 1, []], `幅 ${width}px：12枚の高さが同じ・名前は1行（縦に並ばない・はみ出さない）`);
    }
    // 卒業の情報は、メンバーの画面に残す
    main.querySelector('.seichi-member-chip[data-member-id="saito-nagisa"]').click();
    assertEqual(main.textContent.includes("卒業メンバー"), true, "卒業メンバーの画面には「卒業メンバー」と出る（情報は消さない）");
  } finally {
    screen.cleanup();
  }
}

function mvLocationReport(doc) {
  return [...doc.querySelectorAll(".seichi-mv-loc")].map((link) => {
    const arrow = link.querySelector(".seichi-mv-loc-arrow").getBoundingClientRect();
    const first = link.querySelector(".seichi-mv-loc-name").getClientRects()[0];
    return { name: link.querySelector(".seichi-mv-loc-name").textContent, sameLine: Boolean(first) && Math.abs(arrow.top - first.top) < 4, overflow: link.getBoundingClientRect().right > doc.documentElement.clientWidth + 1 };
  });
}

async function runMvLocationTests() {
  console.log("--- v440 デザイン：MV の撮影地のリンク（長い施設名でも矢印が1行目に付く） ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-mv-hero").click();
    // ほかのテストが残した MV 図鑑の絞り込み（検索の言葉・状態）を外す
    main.querySelector("#seichi-mv-clear")?.click();
    // 全部の作品を出す（［もっと見る］を押し切る）
    for (let i = 0; i < 30; i += 1) {
      const more = main.querySelector(".seichi-mv-more");
      if (!more) break;
      more.click();
    }
    const links = main.querySelectorAll(".seichi-mv-loc");
    assertEqual(links.length > 20, true, "MV 図鑑：撮影地のリンクがある");
    for (const width of [320, 375, 390, 430]) {
      const rows = await measureInFrame(main, width, (doc) => mvLocationReport(doc));
      assertEqual(rows.filter((row) => !row.sameLine || row.overflow).map((row) => row.name), [], `幅 ${width}px：どのリンクも矢印が名前の1行目と同じ行（はみ出さない）`);
    }
    const doubled = [...main.querySelectorAll(".seichi-mv-none")].map((item) => item.textContent).filter((text) => /MV はありません\s*MV はありません/.test(text));
    assertEqual(doubled, [], "撮影地が無い曲の説明で「MV はありません」を2回続けない");
  } finally {
    screen.cleanup();
  }
}

export async function runDesignV440Tests() {
  await runMemberCardTests();
  await runMvLocationTests();
}
