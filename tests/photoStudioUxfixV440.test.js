// 【2026-12-06新設・v440 uxfix】第三者 UX レビュー（アルバム・フォトスタジオ）の直しのテスト。
// R-01 画面に「null」「undefined」の文字を出さない（DOM の replaceChildren・after に null を渡さない。主な画面の文字を調べる）／
// R-02 聖地巡礼の「この場所のアルバム」の写真を思い出アルバムに（写さずに）並べる・二重に並べない／R-03 容量不足で止めたときの残り／
// R-06 「アルバムへ」の入れ先のはじめの選択とボタンの文字／R-09 古い結果の文を消す／R-10 名前の字数／R-11 日ごとの並べ方／
// R-12 全画面の日付／R-13 ホームの入口は1つ／R-14 戻したあと数え直す／R-17 アルバムの整理は1つ1行。
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先（本物の作品・聖地巡礼の写真には触れない）。localStorage の記録は外して始めて最後に戻す。
import { createPhotoStudioStore, createMemoryStudioBackend, workInAlbum } from "../js/photoStudioStore.js";
import { importFilesToAlbum, importResultText, importRetryFiles, IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY } from "../js/photoStudioImport.js";
import { groupWorks, dayBlocks, defaultMoveTarget, viewerDateParts, closeWorkViewer, ALBUM_COLS_KEY } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest, listSeichiAlbumWorks, seichiPhotoWork } from "../js/photoStudioScreen.js";
import { planZipBackup, buildZipPart } from "../js/photoStudioZipBackup.js";
import { presentChildren, setChildren, putAfter, h } from "../js/photoDom.js";
import { playerDateText } from "../js/memoryPlayer.js";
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
const SEICHI_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";
const KEYS = [IMPORT_SESSION_KEY, IMPORT_QUALITY_KEY, ALBUM_COLS_KEY, SEICHI_PRESENCE_KEY, "equalLovePhotoStudio.firstTipSeen.v1"];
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
  return (await store.addPlainPhoto(fields, { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-uxf-${String(seq).padStart(6, "0")}` })).work;
}
// 【v441】アルバムは［アルバム］→ カードで開く。「すべて」へは［すべてを見る］（または種類の「すべて」）
function openCard(q, id) {
  q('#ps-album-kinds [data-kind="albums"]').click();
  q(`#ps-album-cards [data-album="${id}"]`).click();
}
function toAll(q) {
  // 【v442 V-01】アルバムの中は［‹ 戻り先］で出る（「すべてを見る」は無くした）→ アルバムの一覧なら［すべて］
  const back = q("#ps-album-back");
  if (back && !back.closest("[hidden]")) back.click();
  if (q('#ps-album-kinds [data-kind="albums"]')?.getAttribute("aria-checked") === "true") q('#ps-album-kinds [data-kind="all"]').click();
}
// 画面に出ている文字の中の「null」「undefined」（英語の文は無い画面なので、そのまま数える）
const nullWords = (element) => (element.textContent.match(/null|undefined/g) ?? []).length;

// ---- R-01：部品と、ソースの形 ----
// DOM の replaceChildren・append・after・before・prepend・replaceWith に「条件 ? 部品 : null」を直に渡している所を探す
// （h()・put()・setChildren()・putAfter() は null を除くのでよい）
export function findNullChildCalls(text) {
  const found = [];
  const re = /\.(replaceChildren|append|after|before|prepend|replaceWith)\(/g;
  let match;
  while ((match = re.exec(text))) {
    let depth = 1;
    let quote = null;
    let index = match.index + match[0].length;
    const start = index;
    // 1つの呼び出しは長くても 6,000字まで見る（正規表現の中の引用符などで迷っても、ファイル全体を何度も読まない）
    const limit = Math.min(text.length, index + 6000);
    while (index < limit && depth > 0) {
      const char = text[index];
      if (quote) {
        if ((char === quote && text[index - 1] !== "\\") || (char === "\n" && quote !== "`")) quote = null;
      } else if (char === '"' || char === "'" || char === "`") quote = char;
      else if ("([{".includes(char)) depth += 1;
      else if (")]}".includes(char)) depth -= 1;
      index += 1;
    }
    if (depth > 0) continue; // 閉じ括弧が見つからない（読み違い）：数えない
    // 引数のいちばん外側だけを残す（括弧の中＝h() の子などは見ない）
    let top = "";
    let inner = 0;
    let q = null;
    for (const char of text.slice(start, index - 1)) {
      if (q) {
        if (char === q) q = null;
        continue;
      }
      if (char === '"' || char === "'" || char === "`") {
        q = char;
        continue;
      }
      if ("([{".includes(char)) inner += 1;
      else if (")]}".includes(char)) inner -= 1;
      else if (inner === 0) top += char;
    }
    if (/\?[^?.][\s\S]*:\s*(null|undefined|false)\s*(,|$)/.test(top.replace(/\s+/g, " ").trim()) || /&&/.test(top)) found.push(text.slice(0, match.index).split("\n").length);
  }
  return found;
}

async function runPartsTests() {
  console.log("--- v440 uxfix 部品（null を出さない・日付・入れ先・日ごと） ----");
  const box = document.createElement("div");
  setChildren(box, h("p", { text: "a" }), null, undefined, false, [null, "b"]);
  assertEqual([box.textContent, box.childNodes.length], ["ab", 2], "R-01：setChildren は null・undefined・false を入れない（文字「null」にしない）");
  const first = document.createElement("span");
  box.replaceChildren(first);
  putAfter(first, null, h("i", { text: "c" }), false);
  assertEqual(box.textContent, "c", "R-01：putAfter も空の値を足さない");
  assertEqual(presentChildren([null, [undefined, "x"], false, ""]), ["x"], "R-01：空の値を除く");
  assertEqual([findNullChildCalls("el.replaceChildren(a ? h('p') : null, b);"), findNullChildCalls("el.replaceChildren(h('p', {}, a ? x : null));"), findNullChildCalls("setChildren(el, a ? x : null);")], [[1], [], []], "R-01：見つけ方（外側の null だけ・h() の中と setChildren はよい）");
  // アプリの JS（事前保存の一覧にあるもの）に、同じ形が残っていない
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const files = [...new Set([...sw.matchAll(/"\.\/(js\/[^"]+\.js)"/g)].map((m) => m[1]))];
  const bad = [];
  // 24本ずつまとめて読む（1本ずつだと、テストを動かす道具の待ちで遅くなる）
  for (let start = 0; start < files.length; start += 24) {
    await Promise.all(
      files.slice(start, start + 24).map(async (file) => {
        const response = await fetch(`./${file}`, { cache: "no-store" });
        if (!response.ok) return;
        findNullChildCalls(await response.text()).forEach((line) => bad.push(`${file}:${line}`));
      }),
    );
  }
  assertEqual([files.length > 100, bad], [true, []], "R-01：DOM の replaceChildren・after などに「条件 ? 部品 : null」を直に渡している所が無い");

  // R-12：全画面の日付（同じ日付は1回・書き方は「2026年8月3日」でそろえる）
  const created = new Date(2026, 11, 6, 12).getTime();
  assertEqual(
    [
      viewerDateParts({ date: "2026-08-03", takenAt: "2026-08-03T18:00", createdAt: created }),
      viewerDateParts({ date: "2026-08-04", takenAt: "2026-08-03T18:00", createdAt: created }),
      viewerDateParts({ createdAt: created }),
      viewerDateParts({ takenAt: "2026-12-06T09:00", createdAt: created }),
    ],
    // 【v451 photo】「保存日」は「追加した日」に言葉をそろえた（取りまとめ役の判断）
    [["撮影日 2026年8月3日", "追加した日 2026年12月6日"], ["日付 2026年8月4日", "撮影日 2026年8月3日", "追加した日 2026年12月6日"], ["追加した日 2026年12月6日"], ["撮影日 2026年12月6日"]],
    "R-12：全画面の日付は同じ日付を2回出さない",
  );
  assertEqual([playerDateText("2026-12-06"), playerDateText("2026-12-06T10:00"), playerDateText("")], ["2026年12月6日", "2026年12月6日", ""], "R-12：再生画面の日付も同じ書き方");

  // R-06：入れ先のはじめの選択
  const albums = [
    { albumId: "live", builtIn: true },
    { albumId: "goods", builtIn: true },
    { albumId: "a-old", builtIn: false, createdAt: 10 },
    { albumId: "a-new", builtIn: false, createdAt: 20 },
  ];
  assertEqual(
    [defaultMoveTarget(albums, "a-old", [{ albumId: "live" }]), defaultMoveTarget(albums, "a-old", [{ albumId: "a-old" }]), defaultMoveTarget(albums, null, []), defaultMoveTarget(albums.slice(0, 2), null, [])],
    ["a-old", "a-new", "a-new", "live"],
    "R-06：入れ先は 今見ているアルバム（まだ全部は入っていないとき）→ 最後に作ったアルバム → ライブ",
  );

  // R-11：日ごと → 年の見出しの中に日のまとまり（撮影日の年と保存した日の年は分ける）
  const works = [1, 2, 3, 4, 5].map((day) => ({ workId: `w${day}`, takenAt: `2026-10-0${day}T10:00`, createdAt: day, updatedAt: day }));
  works.push({ workId: "w-s", createdAt: new Date(2026, 9, 3, 12).getTime(), updatedAt: 1 });
  const rows = dayBlocks(groupWorks(works, "day"));
  assertEqual(
    [rows.length, [...new Set(rows.map((row) => row.month.key))], rows[0].dayLabel, rows.find((row) => row.key.startsWith("s:"))?.month.note.includes("追加した日"), /* 【v451 photo】言葉を「追加した日」にそろえた */ rows.find((row) => row.month.key === "yd:2026").month.count],
    [6, ["yd:2026", "ys:2026"], "10月5日（月）", true, 5],
    "R-11：日ごとは年の見出しの中に、日のまとまり（小さな日付）を横に並べる",
  );
}

// ---- R-03：容量不足で止めたときの残り ----
async function runImportRestTests() {
  console.log("--- v440 uxfix まとめて追加の残り ----");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const images = { blob: await imageBlob(20, 20), thumb: await imageBlob(10, 10), width: 20, height: 20, thumbWidth: 10, thumbHeight: 10 };
  let calls = 0;
  const quotaStore = Object.create(store);
  quotaStore.addPlainPhoto = async (...args) => {
    calls += 1;
    if (calls === 4) throw Object.assign(new Error("quota"), { name: "PhotoStudioStoreError", code: "quota" });
    return store.addPlainPhoto(...args);
  };
  const files = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => new File([new Uint8Array([n, n])], `p${n}.jpg`, { type: "image/jpeg" }));
  const opts = { processPhoto: async () => images, readDate: async () => null, hash: async (file) => `s-rest-${file.name.replace(/\D/g, "")}00000`, storage: null };
  const result = await importFilesToAlbum(files, quotaStore, {}, opts);
  const text = importResultText(result);
  assertEqual(
    [result.saved.length, result.failed.length, result.notTried.map((item) => item.name), text.includes("8件のうち 3件を思い出アルバムに保存しました"), text.includes("4件はまだ試していません"), text.includes("1件は保存できませんでした")],
    [3, 1, ["p5.jpg", "p6.jpg", "p7.jpg", "p8.jpg"], true, true, true],
    "R-03：容量不足で止めたら、まだ試していない数も知らせる（8件のうち3件・1件は保存できず・4件はまだ）",
  );
  const rest = importRetryFiles(result);
  assertEqual(rest.map((file) => file.name), ["p4.jpg", "p5.jpg", "p6.jpg", "p7.jpg", "p8.jpg"], "R-03：［残りをもう一度］は保存できなかった分＋まだ試していない分（元の順番）");
  const again = await importFilesToAlbum(rest, store, {}, opts);
  const all = await importFilesToAlbum(files, store, {}, opts);
  assertEqual([again.saved.length, all.saved.length, all.skipped.length, (await store.listWorks()).length], [5, 0, 8, 8], "R-03：残りだけが入り、もう一度全部を選んでも重複しない");
  const stopped = await importFilesToAlbum(files.slice(0, 3), createPhotoStudioStore(createMemoryStudioBackend()), {}, { ...opts, shouldStop: () => true });
  assertEqual([stopped.stopped, stopped.notTried.length, importRetryFiles(stopped).length], [true, 3, 3], "R-03：自分で止めたときも、残りを続けて追加できる");
}

// ---- 画面：アルバム・フォトスタジオ ----
function makeScreen(store, extra = {}) {
  const elements = { screen: document.createElement("section"), content: document.createElement("div"), title: document.createElement("h2"), backButton: document.createElement("button") };
  elements.content.className = "ps-content";
  elements.screen.append(elements.title, elements.content);
  elements.screen.style.cssText = "position:fixed;left:-9999px;top:0;width:390px";
  document.body.append(elements.screen);
  const screens = [];
  let listener = null;
  initPhotoStudioScreen({ elements, store, navigate: (name) => { screens.push(name); listener?.(name); }, onScreenChange: (fn) => (listener = fn), ...extra });
  return { elements, screens, q: (selector) => elements.content.querySelector(selector), qa: (selector) => [...elements.content.querySelectorAll(selector)] };
}
function closeScreen(elements) {
  closeWorkViewer();
  while (getPhotoStudioUiStateForTest().stack.length > 0) goBackInPhotoStudio({ force: true });
  elements.screen.remove();
}

async function runAlbumScreenTests() {
  console.log("--- v440 uxfix アルバムの画面 ----");
  const restore = stashKeys();
  const base = createPhotoStudioStore(createMemoryStudioBackend());
  let failFrom = Infinity;
  let photoCalls = 0;
  const store = Object.create(base);
  store.addPlainPhoto = async (...args) => {
    photoCalls += 1;
    if (photoCalls >= failFrom) throw Object.assign(new Error("quota"), { name: "PhotoStudioStoreError", code: "quota" });
    return base.addPlainPhoto(...args);
  };
  const { elements, q, qa } = makeScreen(store);
  const tiles = () => qa("#ps-album-grid .ps-work-tile");
  try {
    // R-13：ホームの入口は帯の1つだけ・説明は切らない
    openPhotoStudioScreen("top", {}, { from: "start" });
    assertEqual([qa("#ps-home-album-open").length, qa("#ps-open-album").length, q("#ps-home-album-count")?.textContent, nullWords(elements.content)], [1, 0, "写真・動画を保存して見る場所", 0], "R-13：思い出アルバムの入口は上の帯の1つだけ・説明は短い文");
    // 写真だけ（動画なし）のアルバム：再生の行に「null」が出ない（R-01）
    for (let i = 0; i < 4; i += 1) await addPlain(base, { takenAt: `2026-10-0${i + 1}T10:00` }, ["#aa0000", "#00aa00", "#0000aa", "#aaaa00"][i]);
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => tiles().length === 4);
    await waitFor(() => q("#ps-album-play-open") && !q("#ps-album-play-open").hidden, 3000);
    q('#ps-album-kinds [data-kind="photo"]').click();
    q("#ps-album-play-open").click(); // 【v441】再生の種類は［▶ 再生］を押したときだけ
    assertEqual([nullWords(elements.content), q("#ps-album-play")?.textContent.includes("null"), Boolean(q("#ps-album-slideshow"))], [0, false, true], "R-01：写真だけのアルバム（再生の種類）に null の文字が出ない");
    q("#ps-album-play-open").click();
    // R-11：日ごとは年の見出し1つに、日のまとまり4つ（1日1枚でも縦に4段にならない）
    assertEqual([qa("#ps-album-grid section.ps-album-section").length, qa("#ps-album-grid .ps-album-day").length, qa("#ps-album-grid .ps-album-day")[0]?.dataset.span], [1, 4, "1"], "R-11：1日1枚の日は、年の見出しの中に横に並ぶ");
    // R-03・R-01：容量不足で止める（3件目から保存できない）
    failFrom = photoCalls + 3;
    const add = q("#ps-album-add-files");
    const transfer = new DataTransfer();
    for (let i = 0; i < 6; i += 1) transfer.items.add(new File([await imageBlob(30 + i, 20, "#3399" + String(i).padStart(2, "0"))], `q${i}.jpg`, { type: "image/jpeg" }));
    add.files = transfer.files;
    add.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-import-retry"), 15000);
    assertEqual(
      [q("#ps-import-status")?.textContent.includes("6件のうち 2件"), q("#ps-import-status")?.textContent.includes("3件はまだ試していません"), q("#ps-import-retry")?.textContent, nullWords(elements.content)],
      [true, true, "残りの 4件をもう一度", 0],
      "R-03：容量不足で止めたら「6件のうち2件・3件はまだ」・［残りの 4件をもう一度］・null の文字なし",
    );
    failFrom = Infinity;
    q("#ps-import-retry").click();
    await waitFor(() => q("#ps-album-message .is-ok"), 15000);
    assertEqual([(await base.listWorks()).length, nullWords(elements.content)], [10, 0], "R-03：残りを全部入れ直す（重複しない）");
    // 同じ写真をもう一度（全部すでにある）：結果の行の後ろに null が出ない（R-01）
    add.files = transfer.files;
    add.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-album-message .ps-status")?.textContent.includes("すでに"), 15000);
    assertEqual(nullWords(elements.content), 0, "R-01：全部すでにあるときの結果に null の文字が出ない");
    // R-09：ほかのアルバムに替えたら、前の結果の文は消える
    q('#ps-album-kinds [data-kind="albums"]').click();
    const current = q("#ps-album-grid")?.dataset.filter;
    qa("#ps-album-cards .ps-album-card[data-album]").find((card) => card.dataset.album !== current)?.click();
    assertEqual(q("#ps-album-message").textContent, "", "R-09：アルバムを替えたら前の結果の文を消す");
    toAll(q);
    // R-17・R-10：アルバムの整理は1つ1行・名前の欄は押したときだけ・字数
    q('#ps-album-kinds [data-kind="albums"]').click();
    q("#ps-album-new-open").click(); // 【v441】［アルバム］→［新しいアルバム］（カードのすぐ下に開く）
    await waitFor(() => q("#ps-album-manager"));
    assertEqual([qa("#ps-album-manage-list .ps-album-row--line").length, qa("#ps-album-manage-list input").length, qa("#ps-album-manage-list [data-rename-album]").length], [5, 0, 0], "R-17：初めは名前の欄と［保存］を出さない（1つ1行）");
    const nameInput = q("#ps-album-new-name");
    nameInput.value = "ツアーファイナル 2026 東京ドーム 2日目 アンコール";
    nameInput.dispatchEvent(new Event("input"));
    assertEqual([nameInput.maxLength, q("#ps-album-new-name-count")?.textContent.includes("多すぎます"), q("#ps-album-new-add").disabled], [-1, true, true], "R-10：20字を超えたら黙って切らず、多すぎると知らせて［作る］を押せない");
    nameInput.value = "ツアーファイナル";
    nameInput.dispatchEvent(new Event("input"));
    assertEqual([q("#ps-album-new-name-count")?.textContent, q("#ps-album-new-add").disabled], ["あと12字（20字まで）", false], "R-10：残りの字数を出す");
    q("#ps-album-new-add").click();
    // 【v441】作ったら、入れる写真を選ぶ状態から（ここでは入れずに［やめる］）→ もう一度［新しいアルバム］で名前を変える
    await waitFor(() => q("#ps-select-fill"));
    const made = (await base.listAlbums()).find((album) => album.name === "ツアーファイナル");
    q("#ps-select-cancel").click();
    q('#ps-album-kinds [data-kind="albums"]').click();
    q("#ps-album-new-open").click();
    await waitFor(() => q('[data-rename-open="live"]'));
    q(`[data-rename-open="live"]`).click();
    const renameInput = q('[data-rename-for="live"] input');
    renameInput.value = "ライブ参戦";
    q('[data-rename-for="live"] [data-rename-album]').click();
    await waitFor(async () => (await base.listAlbums()).find((album) => album.albumId === "live")?.name === "ライブ参戦");
    assertEqual((await base.listAlbums()).find((album) => album.albumId === "live")?.name, "ライブ参戦", "R-17：✎ を押すと名前の欄が出て、保存できる");
    // R-06：入れ先のはじめは、最後に作ったアルバム。ボタンの文字は入れ先の名前つき
    // 【v441】［アルバムに追加］のシートは、はじめの入れ先を先頭に。［移す］は［その他］の中
    toAll(q);
    q("#ps-album-select-toggle").click();
    tiles().slice(0, 2).forEach((tile) => tile.click());
    q("#ps-select-add-album").click();
    const firstSheetAlbum = q("#ps-sheet-albums .ps-sheet-album");
    q("#ps-select-more-open").click();
    q("#ps-select-move-open").click();
    assertEqual([firstSheetAlbum?.dataset.album, firstSheetAlbum?.textContent.startsWith("ツアーファイナル"), q("#ps-select-album").value, q("#ps-select-move").textContent], [made.albumId, true, made.albumId, "「ツアーファイナル」へ移す"], "R-06：入れ先のはじめは作ったばかりのアルバム・ボタンは意味の分かる文");
    q("#ps-select-album").value = "goods";
    q("#ps-select-album").dispatchEvent(new Event("change"));
    tiles()[2].click();
    assertEqual([q("#ps-select-album")?.value, q("#ps-select-move")?.textContent], ["goods", "「グッズ」へ移す"], "R-06：自分で選んだ入れ先は、選び足しても変わらない");
    q("#ps-select-move").click();
    await waitFor(() => q("#ps-album-message .is-ok"));
    toAll(q);
    openCard(q, made.albumId);
    q("#ps-album-select-toggle").click();
    tiles()[0]?.click();
    q("#ps-select-add-album").click();
    assertEqual(qa("#ps-sheet-albums .ps-sheet-album").some((button) => button.dataset.album === made.albumId), false, "R-06（v441）：見ているアルバムは、入れ先に出さない（もう入っている）");
    q("#ps-select-cancel").click();
    // R-12：全画面の日付（2回出さない・塊ごと）
    toAll(q);
    await waitFor(() => tiles().length > 0);
    tiles()[0].click();
    await waitFor(() => document.getElementById("ps-viewer-dates"));
    const dates = document.getElementById("ps-viewer-dates");
    const dateTexts = [...dates.querySelectorAll(".ps-viewer-date-part")].map((part) => part.textContent);
    assertEqual([dateTexts.length >= 1, new Set(dateTexts.map((text) => text.replace(/^\S+ /, ""))).size === dateTexts.length, /日付 /.test(dates.textContent)], [true, true, false], "R-12：全画面の日付は同じ日付を2回出さない（日付ごとの塊）");
    closeWorkViewer();
    assertEqual(nullWords(elements.content), 0, "R-01：アルバムの画面に null の文字が無い（いろいろ押したあと）");
  } finally {
    closeScreen(elements);
    restore();
  }
}

// ---- R-14・R-01：バックアップから戻したあと ----
async function runBackupScreenTests() {
  console.log("--- v440 uxfix バックアップから戻す ----");
  const restore = stashKeys();
  const source = createPhotoStudioStore(createMemoryStudioBackend());
  await addPlain(source, { title: "戻す1" });
  await addPlain(source, { title: "戻す2" });
  const plan = await planZipBackup(source);
  const zipFile = new File([await buildZipPart(plan, 0)], "backup.zip", { type: "application/zip" });
  const target = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q } = makeScreen(target);
  try {
    openPhotoStudioScreen("backup", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-backup-summary"));
    assertEqual(q("#ps-backup-summary").textContent, "まだ作品がありません。", "R-14：はじめは空");
    const input = q("#ps-backup-file");
    const transfer = new DataTransfer();
    transfer.items.add(zipFile);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change"));
    await waitFor(() => q("#ps-backup-restore-go") && !q("#ps-backup-restore-go").disabled, 15000);
    q("#ps-backup-restore-go").click();
    await waitFor(() => q("#ps-backup-restored"), 15000);
    await waitFor(() => q("#ps-backup-summary")?.textContent.startsWith("中身：作品 2件"), 5000);
    assertEqual([q("#ps-backup-summary").textContent.startsWith("中身：作品 2件"), Boolean(q("#ps-backup-part-1")), nullWords(elements.content)], [true, true, 0], "R-14・R-01：戻したら上の中身を数え直す・null の文字なし");
  } finally {
    closeScreen(elements);
    restore();
  }
}

// ---- R-02：聖地巡礼の写真を、思い出アルバムに（写さずに）並べる ----
async function runSeichiLinkTests() {
  console.log("--- v440 uxfix 聖地巡礼の写真を思い出アルバムに ----");
  const restore = stashKeys();
  const blob = await imageBlob(48, 36, "#118866");
  const blob2 = await imageBlob(50, 36, "#661188");
  const photos = [
    { photoId: "sp-test-1", spotId: "uxf-test-spot", date: "2026-11-03", memo: "", blob, thumb: blob, width: 48, height: 36, thumbWidth: 48, thumbHeight: 36, createdAt: 5, updatedAt: 5 },
    { photoId: "sp-test-2", spotId: "uxf-test-spot", date: "2026-11-04", memo: "", blob: blob2, thumb: blob2, width: 50, height: 36, thumbWidth: 50, thumbHeight: 36, createdAt: 6, updatedAt: 6 },
    { photoId: "sp-test-3", spotId: null, memoryId: "m-x", date: "2026-11-05", blob, thumb: blob, createdAt: 7 },
  ];
  const fakeSeichi = async () => ({ getSharedSeichiPhotoStore: async () => ({ list: async () => photos }) });
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  try {
    const listed = await listSeichiAlbumWorks(store, { loadStore: fakeSeichi });
    assertEqual([listed.map((work) => work.workId), listed.every((work) => work.virtual === "seichi" && workInAlbum(work, "seichi")), (await store.listPhotos()).length], [["seichi-photo:sp-test-1", "seichi-photo:sp-test-2"], true, 0], "R-02：聖地の写真（公開の聖地だけ）を「聖地巡礼」に並べる・思い出アルバムの DB へは写さない");
    // 前に［この場所の写真をアルバムへ］で写した写真は、二重に並べない
    await store.addPlainPhoto({ albumId: "seichi", seichiSpotId: "uxf-test-spot" }, { blob, thumb: blob, width: 48, height: 36, thumbWidth: 48, thumbHeight: 36, source: "seichi", hash: await (await import("../js/photoStudioStore.js")).hashBlob(blob) });
    const after = await listSeichiAlbumWorks(store, { loadStore: fakeSeichi });
    assertEqual(after.map((work) => work.workId), ["seichi-photo:sp-test-2"], "R-02：写した写真は二重に並べない");
    assertEqual([seichiPhotoWork(photos[0]).date, seichiPhotoWork(photos[0]).kind], ["2026-11-03", "plain"], "R-02：日付は訪問日");
    // 画面：思い出アルバムに出る・見るだけ（選べない）・全画面で見られる
    localStorage.setItem(SEICHI_PRESENCE_KEY, "1");
    const { elements, q, qa } = makeScreen(store, { loadSeichiPhotoStore: fakeSeichi });
    try {
      openPhotoStudioScreen("top", {}, { from: "start" });
      await waitFor(() => q("#ps-home-album-count")?.textContent.startsWith("写真 2"));
      assertEqual(q("#ps-home-album-count")?.textContent.startsWith("写真 2"), true, "R-02：ホームの帯の数にも入る");
      openPhotoStudioScreen("album", {}, { from: "photoStudio" });
      await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 2);
      assertEqual([Boolean(q('[data-work-id="seichi-photo:sp-test-2"] .ps-kind-badge--seichi'))], [true], "R-02：思い出アルバムに「聖地」の印で出る");
      openCard(q, "seichi");
      assertEqual([q('#ps-album-grid')?.dataset.filter, q("#ps-album-head-name")?.textContent, qa("#ps-album-grid .ps-work-tile").length], ["seichi", "聖地巡礼", 2], "R-02：思い出アルバムの「聖地巡礼」に出る");
      // 【v441】聖地の写真も選べる（再生・お気に入り・アルバムに入れる。写さない）。消すは聖地巡礼の画面で
      q("#ps-album-select-toggle").click();
      q('[data-work-id="seichi-photo:sp-test-2"]').click();
      q("#ps-select-all").click();
      assertEqual([q("#ps-select-count")?.textContent, q('[data-work-id="seichi-photo:sp-test-2"]').getAttribute("aria-disabled")], ["2件を選んでいます", null], "R-02（v441）：聖地の写真も選べる・全部を選ぶにも入る");
      q("#ps-select-cancel").click();
      q('[data-work-id="seichi-photo:sp-test-2"]').click();
      await waitFor(() => document.getElementById("ps-viewer"));
      assertEqual([document.getElementById("ps-viewer-fav").hidden, document.getElementById("ps-viewer-open").hidden, document.getElementById("ps-viewer-seichi").hidden, document.getElementById("ps-viewer-decorate").hidden], [false, true, false, false], "R-02（v441）：全画面で見られる・飾れる・お気に入りにできる（くわしく・編集は聖地巡礼の画面で）");
      closeWorkViewer();
      assertEqual(nullWords(elements.content), 0, "R-01：聖地の写真があるアルバムにも null の文字が無い");
    } finally {
      closeScreen(elements);
    }
  } finally {
    restore();
  }
}

export async function runPhotoStudioUxfixV440Tests() {
  await runPartsTests();
  await runImportRestTests();
  await runAlbumScreenTests();
  await runBackupScreenTests();
  await runSeichiLinkTests();
}
