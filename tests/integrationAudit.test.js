// 【2026-12-05 v437 総点検】担当をまたぐ所（質問AI の案内・最近追加された情報 → 聖地巡礼、フォトスタジオのアルバム）の直しのテスト。
// ・質問AI の案内（CONTRACTS C の mvBook・seichiSearch）や「最近追加された情報」の［MV 図鑑で見る］から聖地巡礼を開いたとき、
//   ［戻る］1回で元の画面へ（前は MV の曲 → 作品 → 作品の一覧 → さがすのトップ と1つずつ上がり、4回押さないと戻れなかった）
// ・開いたあと自分でほかの見え方へ移ったら、ふつうの［戻る］（1つずつ上へ）のまま
// ・思い出アルバムの石垣（CSS の段組み）は、1枚を inline-block にする（WebKit で片寄らないため）
import { openMvFromOutside, openSearchFromOutside, openSeichi, getSeichiUiStateForTest } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

async function runSeichiOutsideBackTests() {
  const screen = setupSeichiScreenForTest();
  const { main, back, navigations, callbacks } = screen;
  const last = () => navigations[navigations.length - 1];
  try {
    // 1. 質問AI → MV 図鑑のその曲 →［戻る］1回で質問AI
    callbacks.navigate("qa");
    assertEqual(openMvFromOutside({ songId: "heroines" }, { returnScreen: "qa" }), true, "質問AI の案内：MV 図鑑のヒロインズを開ける");
    assertEqual([last(), getSeichiUiStateForTest().view], ["seichi", "mvSong"], "開いた先は MV の曲のシーン一覧");
    back.click();
    assertEqual(last(), "qa", "MV の曲から［戻る］1回で質問AI へ");

    // 2. 曲の無い作品・見つからない作品でも1回で戻る
    callbacks.navigate("qa");
    assertEqual(openMvFromOutside({ songId: "no-such-song" }, { returnScreen: "qa" }), false, "知らない曲は開けない（MV 図鑑のトップのまま）");
    assertEqual(getSeichiUiStateForTest().view, "works", "見つからないときは MV 図鑑のトップ");
    back.click();
    assertEqual(last(), "qa", "MV 図鑑のトップからも［戻る］1回で元の画面へ");

    // 3. 質問AI → 聖地のさがす（千葉県）→［戻る］1回で質問AI。絞り込みは次にホームから開いたときに残らない
    callbacks.navigate("qa");
    assertEqual(openSearchFromOutside({ area: "千葉県" }, { returnScreen: "qa" }), true, "質問AI の案内：千葉県で絞ったさがすを開ける");
    assertEqual([getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.prefecture], ["results", "千葉県"], "開いた先は千葉県の一覧");
    back.click();
    assertEqual(last(), "qa", "絞った一覧から［戻る］1回で質問AI へ");
    callbacks.navigate("start");
    openSeichi({ returnScreen: "start" });
    assertEqual([getSeichiUiStateForTest().view, getSeichiUiStateForTest().filters.prefecture], ["hub", ""], "ホームから開き直すと、さがすのトップ・条件なし");

    // 4. 開いたあと、自分で作品の一覧へ移ったら、ふつうの［戻る］（1つずつ上へ）
    callbacks.navigate("qa");
    openMvFromOutside({ songId: "heroines" }, { returnScreen: "qa" });
    const up = main.querySelector(".seichi-up-link");
    assertEqual(Boolean(up), true, "MV の曲のシーン一覧に、作品へ戻るリンクがある");
    up.click();
    assertEqual(getSeichiUiStateForTest().view, "mvWork", "リンクで作品の画面へ移った");
    back.click();
    assertEqual([last(), getSeichiUiStateForTest().view], ["seichi", "works"], "自分で移ったあとは、［戻る］でモードの中を1つ上へ（作品の一覧）");
    back.click();
    back.click();
    assertEqual(last(), "qa", "さがすのトップからの［戻る］で元の画面へ");

    // 5. ホームから開いた聖地巡礼は、今までどおり1つずつ上へ
    callbacks.navigate("start");
    openSeichi({ returnScreen: "start", view: "works" });
    back.click();
    assertEqual([last(), getSeichiUiStateForTest().view], ["seichi", "hub"], "ホームから開いた MV・作品から探すは、［戻る］でさがすのトップへ（今までどおり）");
    back.click();
    assertEqual(last(), "start", "さがすのトップからの［戻る］でホームへ");
  } finally {
    screen.cleanup();
  }
}

async function runPhotoAlbumMasonryCssTests() {
  const css = await (await fetch("./css/photoStudio.css")).text();
  const rule = css.match(/\.ps-masonry \.ps-work-tile \{([^}]*)\}/)?.[1] ?? "";
  assertEqual([/display:\s*inline-block/.test(rule), /vertical-align:\s*top/.test(rule), /break-inside:\s*avoid/.test(rule)], [true, true, true],
    "思い出アルバムの石垣：1枚は inline-block・上揃え・途中で分けない（WebKit で 3枚と1枚に片寄らない）");
}

export async function runIntegrationAuditTests() {
  await runSeichiOutsideBackTests();
  await runPhotoAlbumMasonryCssTests();
}
