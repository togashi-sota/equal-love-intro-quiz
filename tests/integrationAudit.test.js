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

    // 5. 【2026-12-06 v438 UX 直し I-06】ホームの小さな入口（MV から探す・近くの聖地・マイ巡礼）から直接開いたときも、その見え方のままなら［戻る］1回でホームへ
    //   （前は「今までどおり1つずつ上へ」＝見たことのない「さがす」のトップへ行っていた。第三者 UX レビューの I-06）。中で別の見え方へ進んだら1つずつ上へ
    callbacks.navigate("start");
    openSeichi({ returnScreen: "start", view: "works" });
    back.click();
    assertEqual(last(), "start", "ホームから開いた MV・作品から探すは、［戻る］1回でホームへ（v438 UX 直し I-06）");
    // 中で別の見え方（作品）へ進んだら、今までどおり1つずつ上へ（作品 → MV 図鑑 → さがすのトップ → ホーム）
    openSeichi({ returnScreen: "start", view: "works" });
    main.querySelector(".seichi-mv-work-head")?.click();
    assertEqual(getSeichiUiStateForTest().view, "mvWork", "MV 図鑑の作品を開く");
    back.click();
    assertEqual([last(), getSeichiUiStateForTest().view], ["seichi", "works"], "中で進んだあとは、［戻る］でモードの中を1つ上へ（作品 → MV 図鑑）");
  } finally {
    screen.cleanup();
  }
}

// 【v440】思い出アルバムは石垣（段組み）から、写真アプリに近い正方形のグリッドに変えた。
// 段組みの WebKit の片寄り（v437 で直した件）は起きない形：grid・正方形・はみ出しを切る
async function runPhotoAlbumMasonryCssTests() {
  const css = await (await fetch("./css/photoStudio.css")).text();
  const gridRule = css.match(/\.ps-grid\.ps-album-grid \{([^}]*)\}/)?.[1] ?? "";
  const tileRule = css.match(/\.ps-album-grid \.ps-work-tile \{([^}]*)\}/)?.[1] ?? "";
  const twoCols = css.match(/\.ps-album-sections\[data-cols="2"\] \.ps-grid\.ps-album-grid \{([^}]*)\}/)?.[1] ?? "";
  assertEqual([/display:\s*grid/.test(gridRule), /repeat\(3,/.test(gridRule), /repeat\(2,/.test(twoCols), /aspect-ratio:\s*1 \/ 1/.test(tileRule), /overflow:\s*hidden/.test(tileRule)], [true, true, true, true, true],
    "思い出アルバムの一覧：正方形のグリッド（3列が基本・2列にも）。1枚ははみ出さない");
}

// 推しフォトスタジオの「聖地巡礼で撮った写真を飾る」：訪問日と場所の名前を最初から入れる（聖地の画面から開いたとき〈CONTRACTS A〉と同じ）
async function runSeichiPhotoFieldsTests() {
  const { seichiPhotoFields } = await import("../js/photoStudioScreen.js");
  assertEqual(seichiPhotoFields({ photoId: "p1", spotId: "otaru-canal", date: "2026-12-05" }), { date: "2026-12-05", spotId: "otaru-canal", placeName: "小樽運河（中央橋付近）" },
    "聖地巡礼の写真から飾る：訪問日・場所の名前が入る");
  assertEqual(seichiPhotoFields({ photoId: "p2", spotId: "no-such-spot", date: "2026-12-01" }), { date: "2026-12-01", spotId: "no-such-spot" },
    "索引に無い場所（画面に出さない場所など）は名前を入れない（日付だけ）");
}

export async function runIntegrationAuditTests() {
  await runSeichiOutsideBackTests();
  await runPhotoAlbumMasonryCssTests();
  await runSeichiPhotoFieldsTests();
}
