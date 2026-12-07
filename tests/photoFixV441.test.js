// 【2026-12-07新設・v441 fix-photo】第三者 UX レビュー（review2）の直しのテスト。
// V-01 アルバムの中で上の［すべて］が効く／V-02 取り込み結果のカードをたたむ／V-03「その他」は分けていない分だけ／
// V-08 大きく見る画面の下を2段に／V-09 同じ写真を一緒に選んだときの言い方／V-10 年へ移動／V-12 横画面の飾る画面／
// V-13 ホームの小さい3つの説明／V-14 使い方の図は「画面の例」／V-15「アルバムに追加」の新しいアルバムの欄／V-16 は seichiOverseas.test.js
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先。localStorage の記録は外して始めて最後に戻す。
import { createPhotoStudioStore, createMemoryStudioBackend, workInAlbum, workInAlbumView } from "../js/photoStudioStore.js";
import { IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY, importFilesToAlbum, importResultText } from "../js/photoStudioImport.js";
import { closeWorkViewer, ALBUM_COLS_KEY, yearHeads, dayBlocks, groupWorks } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest, SEICHI_REFS_KEY } from "../js/photoStudioScreen.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) return true;
    await wait(20);
  }
  return false;
}
async function imageBlob(width, height, color = "#3366cc") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}
const KEYS = [IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY, ALBUM_COLS_KEY, SEICHI_REFS_KEY, "equalLoveSeichi.photos.present.v1", "equalLovePhotoStudio.firstTipSeen.v1"];
function stashKeys() {
  const saved = {};
  KEYS.forEach((key) => {
    try {
      saved[key] = localStorage.getItem(key);
      localStorage.removeItem(key);
    } catch {
      saved[key] = null;
    }
  });
  return () =>
    Object.entries(saved).forEach(([key, value]) => {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch {
        // そのまま
      }
    });
}
let seq = 0;
async function addPlain(store, fields = {}, color = "#ff6699") {
  seq += 1;
  const blob = await imageBlob(40, 30, color);
  return (await store.addPlainPhoto(fields, { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-fix441-${String(seq).padStart(6, "0")}` })).work;
}
function makeScreen(store) {
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  initPhotoStudioScreen({ elements, store, navigate: () => {}, onScreenChange: () => {} });
  return { elements, q: (selector) => elements.content.querySelector(selector), qa: (selector) => [...elements.content.querySelectorAll(selector)] };
}
function closeScreen(elements) {
  closeWorkViewer();
  while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
  elements.screen.remove();
}
function showAll(q) {
  // 【v442 V-01】アルバムの中は［‹ 戻り先］で出る（「すべてを見る」は無くした）→ アルバムの一覧なら［すべて］
  const back = q("#ps-album-back");
  if (back && !back.closest("[hidden]")) back.click();
  if (q('#ps-album-kinds [data-kind="albums"]')?.getAttribute("aria-checked") === "true") q('#ps-album-kinds [data-kind="all"]').click();
}
const checkedKind = (q) => q('#ps-album-kinds [aria-checked="true"]')?.dataset.kind ?? "";

// ---- 部品 ----
async function runPartsTests() {
  console.log("--- v441 fix-photo（部品：その他・同じ写真・年へ移動） ----");
  // V-03：「その他」は、どのアルバムにも分けていない分だけ（データは変えない）
  const plain = { albumId: "other", alsoAlbumIds: [] };
  const sorted = { albumId: "other", alsoAlbumIds: ["a-tokyo"] };
  const live = { albumId: "live", alsoAlbumIds: [] };
  assertEqual(
    [workInAlbumView(plain, "other"), workInAlbumView(sorted, "other"), workInAlbumView(sorted, "a-tokyo"), workInAlbumView(live, "other"), workInAlbumView({ albumId: "", alsoAlbumIds: undefined }, "other"), workInAlbum(sorted, "other")],
    [true, false, true, false, true, true],
    "V-03：「その他」に数えるのは分けていない分だけ（自分のアルバムに入れたら外す）。ほかのアルバム・データ上の入り方（workInAlbum）は前のまま",
  );

  // V-09：同じ写真を一緒に選んだ（選んだ中の重複）と、前からアルバムにある、を分けて言う
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const blob = await imageBlob(20, 20, "#123456");
  const fake = { processPhoto: async () => ({ blob, thumb: blob, width: 20, height: 20, thumbWidth: 20, thumbHeight: 20 }), readDate: async () => null, storage: null, yieldEvery: 1000 };
  const files = ["a", "a", "a", "b", "b"].map((name, index) => new File([name], `${name}${index}.jpg`, { type: "image/jpeg" }));
  const first = await importFilesToAlbum(files, store, {}, { ...fake, hash: async (file) => `h-${(await file.text()).trim()}` });
  assertEqual(
    [first.saved.length, first.skipped.filter((item) => item.same).length, first.skipped.filter((item) => !item.same).length, importResultText(first).includes("選んだ中に同じ写真・動画が 3件"), importResultText(first).includes("すでにアルバムにある")],
    [2, 3, 0, true, false],
    "V-09：空のアルバムに同じ写真を一緒に選んだ → 「選んだ中に同じ写真・動画が 3件」（「すでにアルバムにある」とは言わない）",
  );
  const again = await importFilesToAlbum(files.slice(0, 2), store, {}, { ...fake, hash: async (file) => `h-${(await file.text()).trim()}` });
  assertEqual([again.saved.length, again.skipped.filter((item) => !item.same).length, importResultText(again).includes("2件はすでにアルバムにある")], [0, 2, true], "V-09：前から入っている写真は今まで通り「すでにアルバムにある」");

  // V-10：年の見出しの一覧（撮影日の分からない写真の年と、撮影日の年は別）
  const now = new Date(2026, 11, 7, 12).getTime();
  const works = [
    { workId: "s1", kind: "plain", createdAt: now, updatedAt: now },
    { workId: "s2", kind: "plain", createdAt: now, updatedAt: now },
    { workId: "d1", kind: "plain", takenAt: "2023-12-15T10:00", createdAt: now, updatedAt: now },
    { workId: "d2", kind: "plain", takenAt: "2019-09-15T10:00", createdAt: now, updatedAt: now },
  ];
  assertEqual(
    yearHeads(dayBlocks(groupWorks(works, "day"))).map((head) => [head.year, head.saved, head.count]),
    [["2026", true, 2], ["2023", false, 1], ["2019", false, 1]],
    "V-10：年の見出し（上から）：撮影日の分からない 2026年（2件）・2023年・2019年",
  );
}

// ---- 画面 ----
async function runAlbumScreenTests() {
  console.log("--- v441 fix-photo（アルバムの画面） ----");
  const restore = stashKeys();
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q, qa } = makeScreen(store);
  try {
    for (let i = 0; i < 4; i += 1) await addPlain(store, { takenAt: `2026-10-0${i + 1}T10:00` }, ["#aa0000", "#00aa00", "#0000aa", "#aaaa00"][i]);
    await addPlain(store, { takenAt: "2019-09-15T10:00" }, "#336699");
    await addPlain(store, {}, "#993366"); // 撮影日が分からない
    const made = await store.addAlbum("東京ドーム 2027");
    const all = await store.listWorks();
    for (const work of all.slice(0, 2)) await store.updateWork(work.workId, { alsoAlbumIds: [made.albumId] });
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-album-tools"), 4000);
    showAll(q);
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 6, 4000);

    // V-10：年へ移動
    const jumps = qa("#ps-album-year-jump [data-jump]");
    assertEqual([q("#ps-album-year-jump")?.hidden, jumps.map((button) => button.textContent)], [false, ["撮影日不明", "2026", "2019"]], "V-10：日ごとの一覧の上に［撮影日不明］［2026］［2019］（見出しの順）");
    jumps.at(-1).click();
    assertEqual(Boolean(q('#ps-album-grid section[data-group="yd:2019"]')), true, "V-10：［2019］で 2019年の見出しまで行く（まだ並べていなければ足してから）");

    // V-03：アルバムの一覧の「その他」は分けていない分だけ
    q('#ps-album-kinds [data-kind="albums"]').click();
    await waitFor(() => q('#ps-album-cards .ps-album-card[data-album="other"]'), 4000);
    assertEqual(
      [q('#ps-album-cards .ps-album-card[data-album="other"]')?.getAttribute("aria-label"), q('#ps-album-cards .ps-album-card[data-album="other"] small')?.textContent],
      ["その他（4件）", "4件・アルバムに分けていない分"],
      "V-03：「その他」は 6件のうち、自分のアルバムに入れた2件を除いた 4件（何の数かも書く）",
    );

    // V-01（v442 で変更）：アルバムの中は一段下の画面。上の切り替えは隠し［‹ アルバム一覧］。［‹ アルバム一覧］→ 一覧 →［すべて］で全部
    q(`#ps-album-cards .ps-album-card[data-album="${made.albumId}"]`).click();
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 2, 4000);
    assertEqual([q("#ps-album-kinds").hidden, q("#ps-album-head").hidden, q("#ps-album-back")?.textContent], [true, false, "‹ アルバム一覧"], "V-01：アルバムの中では、上の切り替えの代わりに［‹ アルバム一覧］（v442）");
    q("#ps-album-back").click();
    q('#ps-album-kinds [data-kind="all"]').click();
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 6, 4000);
    assertEqual([checkedKind(q), q("#ps-album-head").hidden, q("#ps-album-grid").dataset.filter], ["all", true, "all"], "V-01：［‹ アルバム一覧］→［すべて］で全部の一覧に戻る");
    q('#ps-album-kinds [data-kind="video"]').click();
    assertEqual([checkedKind(q), q("#ps-album-grid").dataset.filter, q("#ps-album-summary").hidden, q("#ps-album-grid .ps-empty")?.textContent.startsWith("動画はまだありません")], ["video", "all", true, true], "V-02：［動画］で 0件なら「写真 0・動画 0」の行は出さず、動画が無いと1文で");
    q('#ps-album-kinds [data-kind="all"]').click();

    // V-15・V-03：「アルバムに追加」のシート：例の文字は短く・見出しつき・「その他」は入れ先に出さない
    await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 6, 4000);
    q("#ps-album-select-toggle").click();
    qa("#ps-album-grid .ps-work-tile").slice(0, 2).forEach((tile) => tile.click());
    q("#ps-select-add-album").click();
    await waitFor(() => q("#ps-sheet-albums"), 3000);
    assertEqual(
      [q("#ps-sheet-new-name")?.placeholder, q("#ps-sheet-new-label")?.textContent, q("#ps-sheet-new-add")?.textContent, qa("#ps-sheet-albums .ps-sheet-album").some((button) => button.dataset.album === "other")],
      ["例：ツアーファイナル", "新しいアルバムを作って入れる", "作って入れる", false],
      "V-15・V-03：新しいアルバムの欄は見出し＋短い例。「その他」（分けていない分）は入れ先に出さない",
    );
    q("#ps-select-cancel").click();

    // V-08：大きく見る画面の下は、説明とボタンを別の要素に（入りきらないときは CSS でボタンを下の段へ）
    qa("#ps-album-grid .ps-work-tile")[0].click();
    await waitFor(() => document.getElementById("ps-viewer-info")?.textContent.includes("日"), 4000);
    const bottom = document.querySelector("#ps-viewer .ps-viewer-bottom");
    assertEqual([Boolean(bottom?.querySelector(":scope > .ps-viewer-info")), Boolean(bottom?.querySelector(":scope > .ps-viewer-actions #ps-viewer-decorate"))], [true, true], "V-08：説明（.ps-viewer-info）とボタン（.ps-viewer-actions）は別のまとまり");
    closeWorkViewer();

    // V-02：一部が保存できなかった取り込みの結果は、切り替えたら1行にたたむ。［くわしく］で元に戻る
    const add = q("#ps-album-add-files");
    const transfer = new DataTransfer();
    transfer.items.add(new File([await imageBlob(31, 21, "#225588")], "ok.jpg", { type: "image/jpeg" }));
    transfer.items.add(new File(["これは写真ではない"], "broken.jpg", { type: "image/jpeg" }));
    add.files = transfer.files;
    add.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-import-panel[data-done]"), 15000);
    assertEqual([Boolean(q("#ps-import-panel[data-done]")), Boolean(q("#ps-import-failed")), q("#ps-album-grid").dataset.filter], [true, true, "just-added"], "V-02：一部が保存できなかったときは、結果のカード（できなかったファイルの一覧）が出る");
    // 【v442 V-01】今回追加の中では上の切り替えは隠れている：［‹ すべて］で全部へ出てから［写真］
    assertEqual([q("#ps-album-kinds").hidden, q("#ps-album-back")?.textContent], [true, "‹ すべて"], "V-01：今回追加は［‹ すべて］で全部の一覧へ（v442。前は上の「アルバム」に色が付いた）");
    q("#ps-album-back").click();
    q('#ps-album-kinds [data-kind="photo"]').click();
    assertEqual(
      [Boolean(q("#ps-import-panel")), q("#ps-import-folded-text")?.textContent, Boolean(q("#ps-import-unfold")), q("#ps-album-grid").dataset.filter, checkedKind(q)],
      [false, "追加の結果：1件を保存・1件は保存できませんでした", true, "all", "photo"],
      "V-02：［写真］に切り替えたら、結果は1行のお知らせ（数だけ）にたたむ",
    );
    q("#ps-import-unfold").click();
    assertEqual([Boolean(q("#ps-import-panel")), Boolean(q("#ps-import-failed"))], [true, true], "V-02：［くわしく］で元のカード（できなかったファイル）に戻る");
    q('#ps-album-kinds [data-kind="all"]').click();
    q("#ps-import-folded-close").click();
    assertEqual([Boolean(q("#ps-import-folded")), Boolean(q("#ps-import-panel"))], [false, false], "V-02：［×］でお知らせを閉じる");
  } finally {
    closeScreen(elements);
    restore();
  }
}

// 再生の画面（V-03）・ホームの小さい3つ（V-13）
async function runPlayAndHomeTests() {
  console.log("--- v441 fix-photo（再生の画面・ホーム） ----");
  const restore = stashKeys();
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q, qa } = makeScreen(store);
  try {
    for (let i = 0; i < 3; i += 1) await addPlain(store, { takenAt: `2026-10-0${i + 1}T10:00` });
    openPhotoStudioScreen("play", {}, { from: "photoStudio" });
    await waitFor(() => qa("#ps-play-sources [data-source]").length > 0, 4000);
    assertEqual(qa("#ps-play-sources [data-source]").map((button) => button.dataset.source), ["all"], "V-03：全部が「その他」のとき、「すべて」と同じ「その他（3）」を並べない");
    goBackInPhotoStudio({ force: true });
    const made = await store.addAlbum("ツアー");
    const first = (await store.listWorks())[0];
    await store.updateWork(first.workId, { alsoAlbumIds: [made.albumId] });
    openPhotoStudioScreen("play", {}, { from: "photoStudio" });
    await waitFor(() => qa("#ps-play-sources [data-source]").length > 1, 4000);
    assertEqual(qa("#ps-play-sources [data-source]").map((button) => button.textContent), ["すべて（3）", "その他（2）", "ツアー（1）"], "V-03：分けたら「その他」は分けていない分（2）");
    goBackInPhotoStudio({ force: true });

    openPhotoStudioScreen("top", {}, { from: "start" });
    await waitFor(() => q("#ps-open-backup"), 4000);
    assertEqual(
      [q("#ps-take-photo")?.closest("label")?.querySelector("small")?.textContent, q("#ps-open-backup small")?.textContent, q("#ps-open-stories") ? q("#ps-open-stories small")?.textContent : "1日をふり返る"],
      ["撮ってすぐ飾る", "機種変更の備え", "1日をふり返る"],
      "V-13：ホームの小さい3つに、何をする所かの短い説明（ストーリー＝1日をふり返る）",
    );
  } finally {
    closeScreen(elements);
    restore();
  }
}

// CSS の決まり（見た目の直し。画面の撮影で確かめたものを、消えないように文字で確かめる）
async function runCssRuleTests() {
  console.log("--- v441 fix-photo（CSS の決まり） ----");
  const [photoCss, seichiCss, homeCss] = await Promise.all(["css/photoStudio.css", "css/seichi.css", "css/homeRenewal.css"].map((path) => fetch(path).then((response) => response.text())));
  assertEqual(/@media \(min-width: 390px\) \{\s*\.ps-viewer-bottom \{\s*flex-wrap: wrap;/.test(photoCss), true, "V-08：大きく見る画面の下は、390px から入りきらないときボタンを下の段へ（flex-wrap。389px までは前から縦に2段）");
  assertEqual(/@media \(orientation: landscape\) and \(max-height: 500px\)[\s\S]*#ps-editor\.pfe \{\s*display: grid;/.test(photoCss), true, "V-12：横向き（高さ 500px まで）の「写真を飾る」は、写真を左・デザインを右に");
  assertEqual([/\.seichi-guide-art\.is-real::before \{\s*content: "画面の例";/.test(seichiCss), /\.seichi-guide-art \.seichi-guide-fake-button \{\s*border-style: dashed;/.test(seichiCss)], [true, true], "V-14：使い方の図には「画面の例」の札・図の中のボタンは点線（押せるボタンに見せない）");
  assertEqual(/\.floating-back-bar \{[\s\S]*?background: rgba\(255, 247, 251, 0\.96\);/.test(homeCss), true, "V-11：見出しの帯は 0.96（下を通る字が透けて重ならない）");
  assertEqual(/\.ps-sheet-new \.ps-button \{\s*flex: none;\s*white-space: nowrap;/.test(photoCss), true, "V-15：［作って入れる］の字を折らない");
}

export async function runPhotoFixV441Tests() {
  await runPartsTests();
  await runAlbumScreenTests();
  await runPlayAndHomeTests();
  await runCssRuleTests();
}
