// 【2026-12-07新設・v442 photo-ux】名前（思い出の写真・動画／思い出アルバム／推しフォトスタジオ）・バックアップの入口を1つに・
// V-01（アルバムは一段下の画面。アルバムの中の［すべて・写真・動画］・［戻る］で1つ上へ）・過去の今ごろ・ランダム再生・
// 容量が足りなくなる前の案内・バックアップの表紙と聖地写真の印・書き出した日時 のテスト。
// 画像はテストの中で canvas に描いた色だけ。保存はメモリーの保存先。localStorage の記録は外して始めて最後に戻す。
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { closeWorkViewer, ALBUM_COLS_KEY } from "../js/photoStudioAlbum.js";
import { initPhotoStudioScreen, openPhotoStudioScreen, goBackInPhotoStudio, getPhotoStudioUiStateForTest, SEICHI_REFS_KEY, HUB_NAME, STUDIO_NAME } from "../js/photoStudioScreen.js";
import { isOnThisDay, shuffled, randomMode, storageLow, STORAGE_LOW_BYTES } from "../js/photoStudioHome.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups, mergeSeichiRefs } from "../js/photoStudioZipBackup.js";
import { BACKUP_EXPORT_KEY, readBackupExports, recordBackupExport, formatBackupTime, fillBackupTimes } from "../js/backupRecord.js";
import { APP_SEARCH_FEATURES } from "../js/data/appSearchFeatures.js";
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
const KEYS = [ALBUM_COLS_KEY, SEICHI_REFS_KEY, BACKUP_EXPORT_KEY, "equalLoveSeichi.photos.present.v1", "equalLovePhotoStudio.firstTipSeen.v1"];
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
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => (data.has(key) ? data.get(key) : null), setItem: (key, value) => data.set(key, String(value)), removeItem: (key) => data.delete(key), data };
}
let seq = 0;
async function addPlain(store, fields = {}, color = "#ff6699") {
  seq += 1;
  const blob = await imageBlob(40, 30, color);
  return (await store.addPlainPhoto(fields, { blob, thumb: blob, width: 40, height: 30, thumbWidth: 40, thumbHeight: 30, hash: `s-ux442-${String(seq).padStart(6, "0")}` })).work;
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

// ---- 部品 ----
async function runPartsTests() {
  console.log("--- v442 photo-ux（部品：過去の今ごろ・ランダム・容量・書き出した日時） ----");
  const now = new Date(2026, 11, 7, 12);
  const day = (date) => ({ workId: date, kind: "plain", takenAt: `${date}T10:00`, createdAt: now.getTime() });
  assertEqual(
    [day("2025-12-07"), day("2025-12-01"), day("2025-12-14"), day("2025-12-15"), day("2019-12-03"), day("2026-12-06"), { workId: "s", kind: "plain", createdAt: new Date(2025, 11, 7).getTime() }, { workId: "u", kind: "plain", date: "2024-12-10", createdAt: now.getTime() }].map((work) => isOnThisDay(work, { now })),
    [true, true, true, false, true, false, false, true],
    "過去の今ごろ：前の年の前後1週間（7日まで）。今年の写真・撮影日が分からない（保存した日）写真は入れない。自分で入れた日付は入れる",
  );
  const newYear = new Date(2026, 0, 2, 12);
  assertEqual([isOnThisDay(day("2024-12-30"), { now: newYear }), isOnThisDay(day("2025-12-30"), { now: newYear })], [true, false], "過去の今ごろ：年をまたぐ（2024-12-30 は 2025-01-02 の3日前）。3日前（今年の今ごろ）の写真は入れない");

  const works = Array.from({ length: 10 }, (_, index) => ({ workId: `w${index}`, kind: index < 2 ? "video" : "plain" }));
  let r = 0;
  const fixed = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const mixed = shuffled(works, fixed);
  assertEqual([mixed.length, new Set(mixed.map((work) => work.workId)).size, works.map((work) => work.workId).join(), mixed.map((work) => work.workId).join() !== works.map((work) => work.workId).join()], [10, 10, "w0,w1,w2,w3,w4,w5,w6,w7,w8,w9", true], "ランダム再生：全部が1回ずつ入る・元の並びは変えない・順番は変わる");
  assertEqual([randomMode(works), randomMode(works.slice(2)), randomMode(works.slice(0, 2))], ["mixed", "slideshow", "videos"], "ランダム再生：写真と動画＝まぜて／写真だけ＝スライドショー／動画だけ＝動画を続けて");

  const nav = (quota, usage) => ({ storage: { estimate: async () => ({ quota, usage }) } });
  assertEqual(
    [Boolean(await storageLow(nav(10 * 1024 ** 3, 1024 ** 3))), (await storageLow(nav(2 * 1024 ** 3, 2 * 1024 ** 3 - 100 * 1048576)))?.free, Boolean(await storageLow(nav(100 * 1024 ** 3, 95 * 1024 ** 3))), await storageLow({}), await storageLow({ storage: { estimate: async () => { throw new Error("x"); } } }), STORAGE_LOW_BYTES],
    [false, 100 * 1048576, true, null, null, 500 * 1048576],
    "容量の案内：使える残りが 500MB 未満か、9割以上を使っているときだけ。測れない端末では出さない",
  );

  const storage = memoryStorage();
  assertEqual([readBackupExports(storage), recordBackupExport("photos", { now: new Date(2026, 11, 7, 14, 5), storage }), recordBackupExport("nope", { storage })], [{}, true, false], "書き出した日時：初めは空。決まった種類（photos・seichi・calls）だけ覚える");
  assertEqual(
    [formatBackupTime(readBackupExports(storage).photos, { now }), formatBackupTime("2025-03-01T01:02:00+09:00", { now }), formatBackupTime(undefined, { now }), Object.keys(JSON.parse(storage.data.get(BACKUP_EXPORT_KEY)))],
    ["12月7日 14:05", "2025年3月1日 1:02", "まだ書き出していません", ["photos"]],
    "書き出した日時の表示：今年は月日と時刻、前の年は年も。無ければ「まだ書き出していません」。覚えるのは日時だけ",
  );
  storage.setItem(BACKUP_EXPORT_KEY, "{壊れた");
  assertEqual(readBackupExports(storage), {}, "書き出した日時：壊れた記録は空として読む（画面は止まらない）");

  const root = document.createElement("div");
  root.innerHTML = '<p data-backup-last="photos"></p><p data-backup-last="seichi"></p><p data-backup-last="cloud"></p>';
  const filled = fillBackupTimes(root, { cloudIso: null, now, storage: memoryStorage({ [BACKUP_EXPORT_KEY]: JSON.stringify({ seichi: new Date(2026, 10, 30, 9, 0).toISOString() }) }) });
  assertEqual(
    [filled, ...[...root.children].map((element) => [element.textContent, element.dataset.state])],
    [3, ["前回の書き出し：まだ書き出していません", "none"], ["前回の書き出し：11月30日 9:00", "done"], ["自動保存：まだ確認できていません（通信できるときに自動で保存します）", "none"]],
    "設定の「バックアップの種類を選ぶ」：種類ごとに前回の書き出し・自動保存の時刻を埋める",
  );
}

// ---- バックアップ：表紙・聖地写真の印も入る（足すだけ・上書きしない） ----
async function runBackupTests() {
  console.log("--- v442 photo-ux（バックアップ：表紙・聖地写真の印） ----");
  const restoreKeys = stashKeys();
  try {
    const source = createPhotoStudioStore(createMemoryStudioBackend());
    const first = await addPlain(source, {}, "#aa3300");
    const second = await addPlain(source, {}, "#0033aa");
    const album = await source.addAlbum("ツアーファイナル");
    await source.updateWorks([first.workId, second.workId], { addAlbum: album.albumId });
    await source.setAlbumCover(album.albumId, first.workId);
    await source.setAlbumCover("live", second.workId); // 初めからあるアルバム（名前は変えていない）にも表紙
    localStorage.setItem(SEICHI_REFS_KEY, JSON.stringify({ "seichi-photo-1": { fav: true, albums: [album.albumId] } }));
    const plan = await planZipBackup(source);
    assertEqual(
      [plan.albums.find((item) => item.albumId === album.albumId)?.coverWorkId, plan.albums.find((item) => item.albumId === "live")?.coverWorkId, plan.seichiRefs["seichi-photo-1"]?.fav],
      [first.workId, second.workId, true],
      "バックアップの中身：アルバムの表紙（初めからあるアルバムも）と、聖地巡礼の写真の印（お気に入り・アルバム）",
    );
    const blob = await buildZipPart(plan, 0);
    const file = new File([blob], "equal-love-photo-studio-test.zip", { type: "application/zip" });

    // 新しい端末（空）へ戻す
    localStorage.removeItem(SEICHI_REFS_KEY);
    const target = createPhotoStudioStore(createMemoryStudioBackend());
    const restored = await restoreZipBackups(await inspectZipBackups([file], target), target);
    const albums = await target.listAlbums();
    assertEqual(
      [restored.worksAdded, albums.find((item) => item.albumId === album.albumId)?.coverWorkId, albums.find((item) => item.albumId === "live")?.coverWorkId, JSON.parse(localStorage.getItem(SEICHI_REFS_KEY) ?? "{}")["seichi-photo-1"]],
      [2, first.workId, second.workId, { fav: true, albums: [album.albumId] }],
      "戻す：表紙と聖地巡礼の写真の印も戻る（前：表紙は新しい写真に戻り、聖地の写真のお気に入りは消えていた）",
    );

    // この端末で決めた表紙・印は上書きしない（足すだけ）
    const local = createPhotoStudioStore(createMemoryStudioBackend());
    const mine = await addPlain(local, {}, "#00aa55");
    await local.restoreAlbum({ albumId: album.albumId, name: "ツアーファイナル", order: 5, createdAt: 1 });
    await local.setAlbumCover(album.albumId, mine.workId);
    localStorage.setItem(SEICHI_REFS_KEY, JSON.stringify({ "seichi-photo-1": { fav: true } }));
    await restoreZipBackups(await inspectZipBackups([file], local), local);
    assertEqual(
      [(await local.listAlbums()).find((item) => item.albumId === album.albumId)?.coverWorkId, JSON.parse(localStorage.getItem(SEICHI_REFS_KEY))["seichi-photo-1"]],
      [mine.workId, { fav: true }],
      "戻す：この端末で決めた表紙・聖地の写真の印はそのまま（上書きしない）",
    );
    const storage = memoryStorage();
    assertEqual(
      [mergeSeichiRefs({ "ok-1": { fav: true, albums: ["a-x", "BAD ID"] }, "bad id!": { fav: true }, "empty-1": {} }, storage), JSON.parse(storage.data.get(SEICHI_REFS_KEY)), mergeSeichiRefs(null, storage), mergeSeichiRefs([1], storage)],
      [1, { "ok-1": { fav: true, albums: ["a-x"] } }, 0, 0],
      "聖地の写真の印を戻す：おかしな id・空の印は入れない。壊れた値は何もしない",
    );
    // 古い版のバックアップ（表紙・印の項目が無い）もそのまま戻せる
    const old = createPhotoStudioStore(createMemoryStudioBackend());
    assertEqual([await old.restoreAlbum({ albumId: "a-old-1", name: "前の版", order: 1, createdAt: 1 }), (await old.listAlbums()).find((item) => item.albumId === "a-old-1")?.coverWorkId], ["added", undefined], "前の版のバックアップ（表紙の項目なし）も今までどおり戻る");
  } finally {
    restoreKeys();
  }
}

// ---- 画面：名前・V-01・過去の今ごろ・ランダム ----
async function runScreenTests() {
  console.log("--- v442 photo-ux（画面：名前・V-01） ----");
  const restoreKeys = stashKeys();
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const { elements, q, qa } = makeScreen(store);
  try {
    const lastYear = new Date();
    lastYear.setFullYear(lastYear.getFullYear() - 1);
    const pad = (value) => String(value).padStart(2, "0");
    await addPlain(store, { takenAt: `${lastYear.getFullYear()}-${pad(lastYear.getMonth() + 1)}-${pad(lastYear.getDate())}T10:00` }, "#aa0000");
    for (let i = 0; i < 4; i += 1) await addPlain(store, {}, ["#00aa00", "#0000aa", "#aaaa00", "#00aaaa"][i]);
    // 動画の作品（V-01 の［写真・動画］の内訳を見るため。中身は再生しない）
    const poster = await imageBlob(20, 20, "#111111");
    const video = (await store.addVideoWork({}, { blob: new Blob(["v"], { type: "video/mp4" }), width: 20, height: 20, duration: 3, fingerprint: "ux442-v1" }, { thumb: poster, thumbWidth: 20, thumbHeight: 20 })).work;
    const made = await store.addAlbum("東京ドーム 2027");
    const photos = (await store.listWorks()).filter((work) => work.kind === "plain");
    await store.updateWorks([...photos.slice(0, 3).map((work) => work.workId), video.workId], { addAlbum: made.albumId });

    // 名前：ホーム＝思い出の写真・動画、飾る＝推しフォトスタジオ、保存して見る＝思い出アルバム
    openPhotoStudioScreen("top", {}, { from: "start" });
    await waitFor(() => q("#ps-hub-keep-title"), 4000);
    await waitFor(() => q("#ps-hub-onthisday"), 4000);
    assertEqual(
      [HUB_NAME, STUDIO_NAME, elements.title.textContent, q("#ps-hub-keep-title")?.textContent, q("#ps-hub-decorate-title")?.textContent, Boolean(q("#ps-about-names")), q("#ps-hub-onthisday")?.textContent],
      ["思い出の写真・動画", "推しフォトスタジオ", "思い出の写真・動画", "思い出アルバム", "推しフォトスタジオ", true, "過去の今ごろ（1件）を見る ›"],
      "名前：全体＝思い出の写真・動画／保存して見る＝思い出アルバム／写真の加工＝推しフォトスタジオ。去年の今日の写真があるときだけ「過去の今ごろ」",
    );
    q("#ps-hub-decorate").click();
    await waitFor(() => elements.title.textContent === STUDIO_NAME, 3000);
    assertEqual(elements.title.textContent, "推しフォトスタジオ", "名前：写真をかわいく加工する画面の見出しは「推しフォトスタジオ」");
    goBackInPhotoStudio();

    // 過去の今ごろ → そのまとまりを開く
    await waitFor(() => q("#ps-hub-onthisday"), 4000);
    q("#ps-hub-onthisday").click();
    await waitFor(() => q("#ps-album-grid")?.dataset.filter === "on-this-day", 4000);
    assertEqual([q("#ps-album-head-name")?.textContent, qa("#ps-album-grid .ps-work-tile").length], ["過去の今ごろ", 1], "過去の今ごろ：ホームから押すと、そのまとまり（1件）");
    goBackInPhotoStudio(); // ホームから直接開いた → ホームへ
    await waitFor(() => q("#ps-home-album-open"), 4000);
    assertEqual(Boolean(q("#ps-home-album-open")), true, "過去の今ごろ：［戻る］で写真のホームへ（開いた所へ）");

    // V-01：アルバムは一段下の画面
    q("#ps-home-album-open").click();
    await waitFor(() => q("#ps-album-tools"), 4000);
    q('#ps-album-kinds [data-kind="albums"]').click();
    await waitFor(() => q(`#ps-album-cards .ps-album-card[data-album="${made.albumId}"]`), 4000);
    q(`#ps-album-cards .ps-album-card[data-album="${made.albumId}"]`).click();
    await waitFor(() => q("#ps-album-grid")?.dataset.filter === made.albumId, 4000);
    assertEqual(
      [q("#ps-album-kinds").hidden, q("#ps-album-head").hidden, q("#ps-album-back")?.textContent, q("#ps-album-head-name")?.textContent, q("#ps-album-head-count")?.textContent, Boolean(q("#ps-album-show-all")), q("#ps-album-summary").hidden],
      [true, false, "‹ アルバム一覧", "東京ドーム 2027", "4件", false, true],
      "V-01：アルバムの中では上の［すべて・写真・動画・アルバム］を隠し、同じ行に［‹ アルバム一覧］名前・件数（「すべてを見る」は無くした）",
    );
    // 画面の［戻る］（端末の戻るも同じボタン）→ アルバムの一覧（写真のホームまで出ない）
    goBackInPhotoStudio();
    assertEqual([getPhotoStudioUiStateForTest().stack.at(-1), q('#ps-album-kinds [aria-checked="true"]')?.dataset.kind, q("#ps-album-kinds").hidden], ["album", "albums", false], "V-01：アルバムの中で［戻る］→ アルバムの一覧（前：写真のホームまで出た）");
    goBackInPhotoStudio();
    assertEqual(getPhotoStudioUiStateForTest().stack.at(-1), "top", "V-01：アルバムの一覧で［戻る］→ 写真のホーム");

    // アルバムの中の［すべて・写真・動画］：写真と動画の両方があるときだけ。押してもアルバムを出ない
    {
      openPhotoStudioScreen("album", { albumId: made.albumId }, { from: "photoStudio" });
      await waitFor(() => q("#ps-album-grid")?.dataset.filter === made.albumId, 4000);
      await waitFor(() => q("#ps-album-inkinds") && !q("#ps-album-inkinds").hidden, 4000);
      const chips = qa("#ps-album-inkinds [data-inkind]").map((button) => button.textContent);
      q('#ps-album-inkinds [data-inkind="video"]').click();
      await waitFor(() => qa("#ps-album-grid .ps-work-tile").length === 1, 3000);
      assertEqual([chips, q("#ps-album-grid").dataset.filter, qa("#ps-album-grid .ps-work-tile").map((tile) => tile.dataset.kind)], [["すべて 4", "写真 3", "動画 1"], made.albumId, ["video"]], "V-01：アルバムの中の［動画］→ このアルバムの動画だけ（前：アルバムを出て全部の動画へ移った）");
      goBackInPhotoStudio();
    }

    // 選んでいる途中の［戻る］は、まず選ぶのをやめる
    openPhotoStudioScreen("album", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-album-select-toggle"), 4000);
    q("#ps-album-select-toggle").click();
    assertEqual(document.body.classList.contains("ps-selecting"), true, "選ぶ：選ぶ状態になる");
    goBackInPhotoStudio();
    assertEqual([document.body.classList.contains("ps-selecting"), getPhotoStudioUiStateForTest().stack.at(-1)], [false, "album"], "選んでいる途中の［戻る］（端末の戻る）は、選ぶのをやめるだけ（画面は出ない）");

    // ランダム再生のカード（再生の画面。3件以上のとき）
    openPhotoStudioScreen("play", {}, { from: "photoStudio" });
    await waitFor(() => q("#ps-play-list .ps-play-card"), 4000);
    assertEqual([Boolean(q("#ps-play-random")), q("#ps-play-random b")?.textContent], [true, "ランダムに思い出を再生"], "ランダム思い出再生：再生の画面に1つだけ（毎回ちがう順番。設定のランダムは変えない）");
  } finally {
    closeScreen(elements);
    restoreKeys();
  }
}

// ---- 入口：ホームのカード・設定の「バックアップの種類を選ぶ」・全体検索 ----
async function runEntryTests() {
  console.log("--- v442 photo-ux（入口：名前・バックアップの種類・全体検索） ----");
  const html = await fetch("index.html").then((response) => response.text());
  const doc = new DOMParser().parseFromString(html, "text/html");
  assertEqual(
    [doc.getElementById("home-card-photo-title")?.textContent.trim(), doc.querySelector("#photo-studio-home-link b")?.textContent.trim(), doc.getElementById("photo-studio-title")?.textContent.trim()],
    ["思い出の写真・動画", "思い出アルバム・推しフォトスタジオ", "思い出の写真・動画"],
    "名前：ホームのカード・写真の画面の見出しは「思い出の写真・動画」。中の2つ（思い出アルバム・推しフォトスタジオ）をカードに書く",
  );
  const hub = doc.getElementById("backup-hub");
  assertEqual(
    [
      doc.querySelector("#device-transfer-section > summary")?.textContent.trim(),
      [...(hub?.querySelectorAll(".backup-hub-item") ?? [])].map((item) => item.id),
      ["device-transfer-photo-backup", "device-transfer-seichi-backup", "backup-hub-transfer", "backup-hub-calls-export"].every((id) => hub?.querySelector(`#${id}`)),
      [...(hub?.querySelectorAll("[data-backup-last]") ?? [])].map((element) => element.dataset.backupLast),
      doc.querySelector('[data-home-action="data-transfer"] b')?.textContent,
    ],
    ["バックアップ・機種変更（引き継ぎ）", ["backup-hub-photos", "backup-hub-seichi", "backup-hub-records", "backup-hub-calls", "backup-hub-audio"], true, ["photos", "seichi", "cloud", "calls"], "バックアップ・引き継ぎ"],
    "バックアップの入口を1つに：ホームの［バックアップ・引き継ぎ］→ 種類（写真・動画／聖地巡礼／称号など／コール／音源・歌詞）を選ぶ。種類ごとに前回の書き出し",
  );
  const rows = Object.fromEntries([...(hub?.querySelectorAll("#backup-hub-table tbody tr") ?? [])].map((row) => [row.querySelector("th").textContent, row.querySelector("td").textContent]));
  assertEqual(
    [rows["音源"]?.startsWith("どれにも入りません"), rows["歌詞"]?.startsWith("どれにも入りません"), rows["コール"]?.startsWith("コールの書き出し"), rows["称号"], rows["写真（思い出アルバム）"]?.includes("引き継ぎコードには入りません"), rows["聖地巡礼で撮った写真"]?.includes(".zip には入りません"), rows["聖地巡礼の記録（行きたい・訪問・メモ・お気に入り）"]],
    [true, true, true, "自動のクラウド保存・引き継ぎコード", true, true, "聖地巡礼のバックアップ（.json）"],
    "バックアップの一覧：音源・歌詞・コール・プレイ履歴・称号・写真・動画・アルバム・聖地の写真と記録が、どれに入り・どれに入らないか",
  );
  const photo = APP_SEARCH_FEATURES.find((item) => item.id === "feature-photo");
  const transfer = APP_SEARCH_FEATURES.find((item) => item.id === "setting-device-transfer");
  assertEqual(
    [photo?.title, ["推しフォトスタジオ", "思い出アルバム", "スライドショー"].every((word) => photo?.aliases.includes(word)), photo?.action, transfer?.title, transfer?.aliases.includes("写真のバックアップ")],
    ["思い出の写真・動画", true, { type: "click", selector: "#photo-studio-home-link" }, "バックアップ・機種変更（引き継ぎ）", true],
    "全体検索：「推しフォトスタジオ」「思い出アルバム」「写真」で思い出の写真・動画が見つかる（前：写真の項目が無かった）。「写真のバックアップ」でバックアップの欄",
  );
  const css = await fetch("css/photoStudio.css").then((response) => response.text());
  assertEqual(/\.ps-album-toprow > \.ps-album-head \{[\s\S]*?min-height: 42px;/.test(css), true, "V-01：アルバムの中の見出しは、上の切り替えと同じ行・同じ高さ（切り替えで一覧が上下にずれない）");
}

export async function runPhotoUxV442Tests() {
  await runPartsTests();
  await runBackupTests();
  await runScreenTests();
  await runEntryTests();
}
