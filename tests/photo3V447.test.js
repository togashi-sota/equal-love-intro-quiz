// 【2026-12-14 v447 photo3】写真のホームの「10/15（木）の50件」と、公演を選ぶ画面の「〇件に付けます」を合わせる・
// 公演を付ける／変える／外すのは「その日」の写真・動画だけ（別の日・別の公演の写真は変えない）のテスト。
// 写真・動画はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。
// IndexedDB はテスト用の別の名前のデータベースだけを使い、最後に消す（利用者のデータベースには触らない）。
// 公演のデータはテストの中の小さな配列（本物のカレンダーのファイルは読まない＝load を差し替える）。
import { assertEqual } from "./test-utils.js";
import { allLiveChoices, linkFields, unlinkFields, openLivePicker, closeLivePicker, pickerLeadText, choiceLabel } from "../js/photoLivePicker.js";
import { memoryDay, memoryGroups, workInLiveFocus, liveLinkTargets, markSameDayShows, workLiveTitle, liveFieldsFor, setlistFor, liveCandidatesForDay } from "../js/photoMemories.js";
import { createPhotoStudioStore, createMemoryStudioBackend, openIndexedDbStudioBackend, hashBlob, STUDIO_DB_NAME } from "../js/photoStudioStore.js";
import { renderMemoryHead } from "../js/photoMemoryPage.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups } from "../js/photoStudioZipBackup.js";
import { buildStudioBackupBlob, restoreStudioBackup } from "../js/photoStudioBackup.js";
import { renderPhotoHome, homeSections, readHomeGroup, memoryTitle, HOME_GROUP_KEY, HOME_GRID_MAX } from "../js/photoStudioHome.js";
import { LIVE_SUGGEST_KEY, LIVE_NOTES_KEY, exportLiveNotes, mergeLiveNotes, readLiveNote, writeLiveNote, noteKey } from "../js/photoMemories.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 選ぶ画面の一覧が並ぶまで待つ（アプリのデータを読むので、端末によって時間が違う）
async function waitItems(limit = 8000) {
  for (let t = 0; t < limit; t += 20) {
    if (document.querySelector("#ps-live-picker .ps-live-picker-item")) return true;
    await wait(20);
  }
  return false;
}
const jpeg = (n = 0) => new Blob([new Uint8Array([0xff, 0xd8, n, n + 1, 0xff, 0xd9])], { type: "image/jpeg" });
const mp4 = (n = 0) => new Blob([new Uint8Array(80).fill(n)], { type: "video/mp4" });

const PERFS = [
  { id: "perf-a1", liveId: "live-a", title: "公演A", date: "2026-10-15", dayLabel: "DAY1", venue: "会場A", items: [] },
  { id: "perf-a2", liveId: "live-a", title: "公演A", date: "2026-10-16", dayLabel: "DAY2", venue: "会場A", items: [] },
  { id: "perf-n1", liveId: "", title: "夏祭り", date: "2023-08-05", dayLabel: "1部", venue: "会場N", items: [{ songId: "s1" }] },
  { id: "perf-n2", liveId: "", title: "夏祭り", date: "2023-08-05", dayLabel: "2部", venue: "会場N", items: [{ songId: "s2" }] },
];
const EVENTS = [{ id: "live-b", title: "公演B", status: "held", venues: [{ name: "会場B", date: "2026-10-15" }] }];
const DATA = { performances: PERFS, events: EVENTS, calendar: null };

// ---- 日の決まり・数え方（計算だけ） ----
function runRuleTests() {
  console.log("--- v447 photo3：日の決まりと、付ける写真の数え方 ---");
  const base = { kind: "plain", createdAt: new Date(2026, 9, 20, 12, 0).getTime() };
  assertEqual(
    [
      memoryDay({ ...base, takenAt: "2026-10-15T23:30" }),
      memoryDay({ ...base, takenAt: "2026-10-16T01:30" }),
      memoryDay({ ...base, takenAt: "" }),
      memoryDay({ ...base, date: "2026-10-15", takenAt: "2026-10-16T01:30" }),
      memoryDay({ ...base, kind: "video", date: "" }),
    ],
    ["2026-10-15", "2026-10-16", "2026-10-20", "2026-10-15", "2026-10-20"],
    "日の決まり（今のまま）：自分で入れた日 → 撮影日（深夜 1:30 は次の日）→ 撮影日時が取れない写真・動画は保存した日",
  );
  const works = [
    ...Array.from({ length: 4 }, (_, i) => ({ workId: `p${i}`, kind: "plain", takenAt: "2026-10-15T19:00" })),
    ...Array.from({ length: 2 }, (_, i) => ({ workId: `v${i}`, kind: "video", date: "2026-10-15" })),
    { workId: "n1", kind: "plain", takenAt: "2026-10-16T01:30" },
    { workId: "o1", kind: "plain", takenAt: "2026-10-15T19:00", eventName: "公演B", liveId: "live-b" },
    { workId: "s1", kind: "plain", takenAt: "2026-10-15T19:00", virtual: "seichi" },
    { workId: "d2", kind: "plain", takenAt: "2026-10-16T19:00", eventName: "公演A", liveId: "live-a" },
  ];
  const day = liveLinkTargets(works, { day: "2026-10-15", current: null });
  assertEqual([day.ids, day.photos, day.videos, day.kept], [["p0", "p1", "p2", "p3", "v0", "v1"], 4, 2, 1], "日の思い出：その日の写真と動画だけ（次の日の深夜の写真・聖地の見るだけの写真は入れない）・別の公演の写真はそのまま（kept）");
  assertEqual(liveLinkTargets(works.filter((w) => w.kind === "video"), { day: "2026-10-15" }).ids, ["v0", "v1"], "動画だけ");
  assertEqual(liveLinkTargets(works.filter((w) => w.kind === "plain" && !w.virtual && !w.liveId), { day: "2026-10-15" }).ids, ["p0", "p1", "p2", "p3"], "写真だけ");
  assertEqual(liveLinkTargets(works, { day: "2026-10-15", current: { title: "公演B", liveId: "live-b" } }).ids.includes("o1"), true, "今の公演が付いた写真は、変える・外す対象に入る");
  assertEqual(liveLinkTargets(works, { day: "" }).ids.length, 7, "日が分からないとき（選んだ写真）：日でしぼらない");

  // ライブの思い出に入る写真：日付が分かればその日だけ
  const focus = { type: "live", id: "live-a", title: "公演A", date: "2026-10-15" };
  const day1 = { workId: "a", takenAt: "2026-10-15T19:00", eventName: "公演A", liveId: "live-a" };
  const day2 = { workId: "b", takenAt: "2026-10-16T19:00", eventName: "公演A", liveId: "live-a" };
  assertEqual([workInLiveFocus(day1, focus), workInLiveFocus(day2, focus), workInLiveFocus(day2, { ...focus, date: "" })], [true, false, true], "DAY1 のページに DAY2（別の日）の写真を入れない（日付の無い呼び方は今までどおり）");
  const undated = { workId: "u", createdAt: new Date(2026, 11, 14, 12).getTime(), eventName: "公演A", liveId: "live-a" };
  assertEqual([workInLiveFocus(undated, focus), workInLiveFocus(undated, { ...focus, strictDay: false }), workInLiveFocus(day2, { ...focus, strictDay: false })], [false, true, true], "ライブ履歴の［この公演のアルバム］（strictDay: false）は日でしぼらない＝前の版で入れた撮影日の無い写真も消えない");
  assertEqual(pickerLeadText({ count: 12, scope: "この公演" }), "この公演の12件に付けます。行った公演だけ選んでください（あとで外せます）。", "この公演のアルバムから：一覧と同じ「この公演の〇件」");
  assertEqual([workInLiveFocus({ workId: "c", takenAt: "2023-08-05T13:00", eventName: "夏祭り 1部" }, { id: "", title: "夏祭り", date: "2023-08-05" }), workInLiveFocus({ workId: "c", takenAt: "2023-08-05T13:00", eventName: "夏祭り 1部" }, { id: "", title: "夏祭り 2部", date: "2023-08-05" })], [true, false], "同じ日に2公演：1部の写真は2部のページに入らない（公演名だけのページには両方）");

  // 選ぶ画面の上の1行
  assertEqual(
    [
      pickerLeadText({ count: 50, day: "2026-10-15" }),
      pickerLeadText({ count: 6, day: "2026-10-15", photos: 4, videos: 2, kept: 1 }),
      pickerLeadText({ count: 3, days: 2 }),
    ],
    [
      "2026年10月15日（木）の50件に付けます。行った公演だけ選んでください（あとで外せます）。",
      "2026年10月15日（木）の6件（写真 4・動画 2）に付けます。別の公演を付けた1件はそのままです。行った公演だけ選んでください（あとで外せます）。",
      "選んだ2日分の3件に付けます。行った公演だけ選んでください（あとで外せます）。",
    ],
    "選ぶ画面の1行：ホームと同じ数（その日の件数）・動画があれば内訳・別の公演のままの数・いくつかの日",
  );

  // 同じ日に2公演（1部・2部）
  const night = liveCandidatesForDay("2023-08-05", { performances: PERFS, events: [] });
  assertEqual(night.map((item) => [item.dayLabel, item.sameDay, liveFieldsFor(item).eventName]), [["1部", true, "夏祭り 1部"], ["2部", true, "夏祭り 2部"]], "同じ日に2公演：候補に両方・写真に入れる名前で分ける");
  const choices = allLiveChoices(DATA);
  assertEqual([choices.filter((item) => item.sameDay).map(choiceLabel), workLiveTitle(choices.find((item) => item.dayLabel === "DAY1"))], [["夏祭り 1部", "夏祭り 2部"], "公演A"], "DAY1・DAY2（別の日）は今までどおりの名前（同じ日のときだけ分ける）");
  assertEqual([setlistFor({ title: "夏祭り 2部", date: "2023-08-05" }, PERFS)?.id, setlistFor({ title: "夏祭り", date: "2023-08-05" }, PERFS)], ["perf-n2", null], "セトリ：2部の写真は2部のセトリ（名前だけでは決めない＝推測しない）");
  assertEqual(markSameDayShows([{ title: "x", date: "d", dayLabel: "" }])[0].sameDay, undefined, "dayLabel の無い公演は印を付けない");
}

// ---- 選ぶ画面：その日の数・選んだ写真だけ ----
async function runPickerTests() {
  console.log("--- v447 photo3：選ぶ画面の数と、付ける写真 ---");
  const calls = [];
  const updateWorks = async (ids, fields) => {
    calls.push([ids, fields]);
    return ids.length;
  };
  const works = [
    { workId: "x1", kind: "plain", takenAt: "2026-10-15T19:00" },
    { workId: "x2", kind: "video", date: "2026-10-16" },
  ];
  openLivePicker({ workIds: ["x1", "x2"], works, day: "", current: null, updateWorks, load: async () => DATA });
  await wait(20);
  assertEqual(document.getElementById("ps-live-picker-lead")?.textContent, "選んだ2日分の2件（写真 1・動画 1）に付けます。行った公演だけ選んでください（あとで外せます）。", "選んだ写真がいくつかの日：そう書く");
  document.querySelector("#ps-live-picker .ps-live-picker-item").click();
  await wait(10);
  assertEqual(calls[0]?.[0], ["x1", "x2"], "選んだ写真・動画だけに付ける");
  closeLivePicker();
}

// ---- 本物の IndexedDB（テスト用）：付ける・一部だけ別の公演・外す・バックアップ・復元で写真を壊さない・増やさない ----
async function snapshot(store, backend) {
  const [works, photos, videos] = await Promise.all([store.listWorks(), store.listPhotos(), store.listVideos()]);
  const sig = [];
  for (const photo of photos.sort((a, b) => (a.photoId < b.photoId ? -1 : 1))) sig.push(`${photo.photoId}:${photo.blob?.size}:${await hashBlob(photo.blob)}`);
  for (const video of videos.sort((a, b) => (a.videoId < b.videoId ? -1 : 1))) sig.push(`${video.videoId}:${video.blob?.size}:${await hashBlob(video.blob)}`);
  const raw = backend?.count ? await Promise.all(["works", "photos", "videos"].map((name) => backend.count(name))) : null;
  return { works: works.length, photos: photos.length, videos: videos.length, raw, sig: sig.join("|") };
}

async function runDataSafetyTests() {
  console.log("--- v447 photo3：付ける・外す・バックアップ・復元で写真を壊さない ---");
  const dbName = `${STUDIO_DB_NAME}-test-v447-${Date.now()}`;
  const dbName2 = `${dbName}-restore`;
  const backend = await openIndexedDbStudioBackend({ dbName });
  if (!backend) {
    assertEqual(true, true, "IndexedDB が使えない環境（確かめを飛ばす）");
    return;
  }
  let backend2 = null;
  try {
    const store = createPhotoStudioStore(backend);
    const add = async (fields, n) => (await store.addPlainPhoto({ albumId: "other", ...fields }, { blob: jpeg(n), thumb: jpeg(200 + n), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 })).work.workId;
    const ids15 = [];
    for (let i = 0; i < 5; i += 1) ids15.push(await add({ takenAt: "2026-10-15T19:00" }, i));
    const night = await add({ takenAt: "2026-10-16T01:30" }, 20);
    const noDate = await add({}, 21);
    const other = await add({ takenAt: "2026-10-15T12:00", eventName: "公演B", liveId: "live-b", placeName: "会場B" }, 22);
    const vid = (await store.addVideoWork({ kind: "video", plain: true, albumId: "other", date: "2026-10-15" }, { blob: mp4(7), type: "video/mp4", width: 10, height: 10, duration: 3 }, { thumb: jpeg(99), thumbWidth: 10, thumbHeight: 10 })).work.workId;
    const before = await snapshot(store, backend);
    assertEqual([before.works, before.photos, before.videos, before.raw], [9, 8, 1, [9, 8, 1]], "準備：作品9・写真8・動画1（IndexedDB の数も同じ）");

    // 1. 日の思い出から付ける（画面の部品で）：10/15 の写真5＋動画1 だけ。深夜（10/16）・日付の無い写真・別の公演（公演B）の写真は変えない
    let works = await store.listWorks();
    const slot = document.createElement("div");
    document.body.append(slot);
    const api = { store: { updateWorks: (list, fields) => store.updateWorks(list, fields) }, push: () => {}, replace: () => {} };
    renderMemoryHead(slot, { focus: { type: "day", id: "2026-10-15", title: "10月15日" }, works: () => works, api, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    slot.querySelector("#ps-memory-link").click();
    await waitItems();
    const lead = document.getElementById("ps-live-picker-lead")?.textContent ?? "";
    assertEqual(lead.startsWith("2026年10月15日（木）の"), true, "日の思い出の［公演を…］：その日の数を出す");
    // 公演B が付いた写真があるので「今の公演＝公演B」になる。公演B を外す前に、日の全部を公演A に、ではなく：
    // 今の公演（公演B）のときは、公演B の写真と、公演が付いていない写真が対象（＝その日の7件）
    assertEqual(/7件（写真 6・動画 1）/.test(lead), true, `その日の写真6・動画1（深夜の次の日・日付の無い写真は入らない）：${lead}`);
    // アプリのデータ（ライブ履歴・セトリ）の、その日の公演の1つ目を選ぶ（画面の部品は本物のデータを読む）
    const dayLink = [...document.querySelectorAll("#ps-live-picker .ps-live-picker-item")].find((item) => item.dataset.date === "2026-10-15" && !/公演B/.test(item.textContent));
    assertEqual(Boolean(dayLink), true, "その日の公演が並ぶ（アプリのデータ）");
    if (!dayLink) return;
    dayLink.click();
    await wait(80);
    works = await store.listWorks();
    const byId = new Map(works.map((work) => [work.workId, work]));
    const L = byId.get(ids15[0]).liveId;
    const A1 = { title: byId.get(ids15[0]).eventName, liveId: L, venue: byId.get(ids15[0]).placeName };
    assertEqual([Boolean(L), [...ids15, vid, other].every((id) => byId.get(id).liveId === L)], [true, true], "その日の写真・動画に付いた");
    assertEqual([byId.get(night).liveId, byId.get(noDate).liveId, byId.get(night).eventName], ["", "", ""], "深夜（次の日）の写真・撮影日時の無い写真には付かない");
    let now = await snapshot(store, backend);
    assertEqual([now.works, now.photos, now.videos, now.raw, now.sig === before.sig], [9, 8, 1, [9, 8, 1], true], "付けても：IndexedDB の数・写真と動画の中身は同じ（複製しない・壊さない）");

    // 2. 一部の写真だけ別の公演に（選んだ写真で）
    const part = [ids15[3], ids15[4]];
    openLivePicker({ workIds: part, works, day: "2026-10-15", current: A1, updateWorks: (list, fields) => store.updateWorks(list, fields), load: async () => DATA });
    await wait(20);
    [...document.querySelectorAll("#ps-live-picker .ps-live-picker-item")].find((item) => /公演B/.test(item.textContent)).click();
    await wait(40);
    works = await store.listWorks();
    const after2 = new Map(works.map((work) => [work.workId, work]));
    assertEqual([...ids15].map((id) => after2.get(id).liveId), [L, L, L, "live-b", "live-b"], "一部の写真だけ別の公演：選んだ2枚だけ変わる");
    assertEqual(memoryGroups(works).find((group) => group.day === "2026-10-15").live.liveId, L, "その日のまとまりの公演は、多い方");

    // 3. 公演A のライブの思い出から［外す］：公演A の写真だけ外れる（公演B にした2枚・別の日の写真は変えない）
    const focusA = { type: "live", id: L, title: A1.title, venue: A1.venue, date: "2026-10-15" };
    renderMemoryHead(slot, { focus: focusA, works: () => works.filter((work) => workInLiveFocus(work, focusA)), api, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    slot.querySelector("#ps-memory-link").click();
    await waitItems();
    assertEqual(/の5件（写真 4・動画 1）/.test(document.getElementById("ps-live-picker-lead")?.textContent ?? ""), true, "公演A のページ：公演A の5件だけ");
    document.getElementById("ps-live-picker-unlink").click();
    await wait(60);
    works = await store.listWorks();
    const after3 = new Map(works.map((work) => [work.workId, work]));
    assertEqual([...ids15, vid, other].map((id) => after3.get(id).liveId), ["", "", "", "live-b", "live-b", "", ""], "外す：公演A の写真だけ（公演B の写真はそのまま）");
    slot.remove();
    now = await snapshot(store, backend);
    assertEqual([now.raw, now.sig === before.sig], [[9, 8, 1], true], "外しても：数・中身は同じ");

    // 4. バックアップ（ZIP・JSON）→ 別のデータベースへ復元 → もう一度復元
    const plan = await planZipBackup(store, { partLimit: 400 });
    const parts = [];
    for (let i = 0; i < plan.parts.length; i += 1) parts.push(new File([await buildZipPart(plan, i)], `part${i + 1}.zip`, { type: "application/zip" }));
    now = await snapshot(store, backend);
    assertEqual([now.raw, now.sig === before.sig], [[9, 8, 1], true], "バックアップを作っても、元の写真は変わらない");
    backend2 = await openIndexedDbStudioBackend({ dbName: dbName2 });
    const target = createPhotoStudioStore(backend2);
    await restoreZipBackups(await inspectZipBackups(parts, target), target);
    const restored = await snapshot(target, backend2);
    assertEqual([restored.raw, restored.sig === before.sig], [[9, 8, 1], true], "復元：同じ数・同じ中身（写真・動画）");
    const restoredWorks = new Map((await target.listWorks()).map((work) => [work.workId, work]));
    assertEqual([ids15[3], ids15[0], night].map((id) => [restoredWorks.get(id).liveId, memoryDay(restoredWorks.get(id))]), [["live-b", "2026-10-15"], ["", "2026-10-15"], ["", "2026-10-16"]], "復元：公演の結び付けと日が同じ");
    await restoreZipBackups(await inspectZipBackups(parts, target), target);
    assertEqual((await snapshot(target, backend2)).raw, [9, 8, 1], "もう一度復元しても増えない（ZIP）");
    await restoreZipBackups(await inspectZipBackups(parts, store), store);
    now = await snapshot(store, backend);
    assertEqual([now.raw, now.sig === before.sig], [[9, 8, 1], true], "元の端末に同じバックアップを戻しても増えない・壊れない");
    const json = await buildStudioBackupBlob(store);
    await restoreStudioBackup(new File([json.blob], "b.json", { type: "application/json" }), store);
    now = await snapshot(store, backend);
    assertEqual([now.raw, now.sig === before.sig], [[9, 8, 1], true], "写真だけの JSON バックアップを戻しても増えない・壊れない");
  } finally {
    closeLivePicker();
    backend.close?.();
    backend2?.close?.();
    for (const name of [dbName, dbName2]) {
      await new Promise((resolve) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = request.onerror = request.onblocked = () => resolve();
      });
    }
  }
}

// メモリーの保存先でも同じ（IndexedDB の無い環境の確かめ）
async function runMemoryStoreTests() {
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const a = (await store.addPlainPhoto({ albumId: "other", takenAt: "2023-08-05T13:00" }, { blob: jpeg(1), thumb: jpeg(2), width: 1, height: 1, thumbWidth: 1, thumbHeight: 1 })).work.workId;
  const b = (await store.addPlainPhoto({ albumId: "other", takenAt: "2023-08-05T18:00" }, { blob: jpeg(3), thumb: jpeg(4), width: 1, height: 1, thumbWidth: 1, thumbHeight: 1 })).work.workId;
  const [part1, part2] = liveCandidatesForDay("2023-08-05", { performances: PERFS, events: [] });
  await store.updateWorks([a], linkFields(part1, null));
  await store.updateWorks([b], linkFields(part2, null));
  const works = await store.listWorks();
  const focus2 = { type: "live", id: "", title: "夏祭り 2部", date: "2023-08-05" };
  assertEqual([works.filter((work) => workInLiveFocus(work, focus2)).map((work) => work.workId), (await store.getWork(a)).eventName], [[b], "夏祭り 1部"], "同じ日に2公演：2部のページは2部の写真だけ");
  await store.updateWorks([b], unlinkFields({ title: "夏祭り 2部", venue: "会場N" }));
  assertEqual([(await store.getWork(a)).eventName, (await store.getWork(b)).eventName, (await store.listPhotos()).length], ["夏祭り 1部", "", 2], "2部だけ外す：1部はそのまま・写真は増えない");
}

// ---- 写真が主役のホーム：最近の思い出は1行・候補は細い帯・まとめ方（日・月・年・公演・追加した順） ----
async function runHomeTests() {
  console.log("--- v447 photo3：写真が主役のホーム ---");
  let seq = 0;
  const thumb = jpeg(1);
  const work = (fields = {}) => ({ workId: `h${(seq += 1)}`, kind: "plain", createdAt: 1_800_000_000_000 + seq, takenAt: "", date: "", thumb, ...fields });
  const works = [
    ...Array.from({ length: 3 }, () => work({ takenAt: "2025-08-05T19:00" })),
    ...Array.from({ length: 4 }, () => work({ takenAt: "2026-10-15T19:00", eventName: "公演A", liveId: "live-a" })),
    ...Array.from({ length: 2 }, () => work({ takenAt: "2026-11-03T12:00" })),
    work({ kind: "video", date: "", createdAt: 1_800_000_000_100 }),
  ];
  const groups = memoryGroups(works);
  const titles = (mode) => homeSections(mode, groups, works).map((section) => [section.title, section.works.length, Boolean(section.open)]);
  assertEqual(titles("month").map((row) => row[0]).at(-1), "2025年8月", "月ごと：見出しは「2025年8月」の形（新しい月から）");
  assertEqual(titles("year").map((row) => [row[0], row[1]]).at(-1), ["2025年", 3], "年ごと：年の見出しと件数");
  assertEqual(titles("live")[0], [`公演A・${memoryTitle({ day: "2026-10-15" })}`, 4, true], "公演ごと：公演の付いた日を先に（押すとその思い出）");
  assertEqual(titles("live").at(-1)[0], "公演が付いていない写真・動画", "公演ごと：付いていない写真は最後にまとめて");
  assertEqual([titles("recent").length, homeSections("recent", groups, works)[0].works[0].workId], [1, works.at(-1).workId], "追加した順：新しく入れたものから");
  assertEqual(titles("day").every((row) => row[2]), true, "日ごと：見出しを押すとその日の思い出");
  assertEqual(readHomeGroup({ getItem: () => "へんな値" }), "day", "覚えた値が壊れていても日ごと");

  const pushed = [];
  const api = {
    videoEnabled: true, storyEnabled: false, nav: {}, isCurrent: () => true, push: (mode, args) => pushed.push([mode, args]), aboutStudio: () => null,
    loadAllWorks: async () => works, listAlbums: async () => [], hasSeichiPhotos: async () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    openViewer: () => {}, openPlayer: () => {}, startFromFiles: () => {}, updateWorks: async (ids) => ids.length, loadCalendar: async () => null,
    pickInput: (label, { id }) => { const box = document.createElement("label"); const inner = document.createElement("input"); inner.id = id; box.append(inner, label); return box; },
  };
  const savedGroup = localStorage.getItem(HOME_GROUP_KEY);
  const savedSuggest = localStorage.getItem(LIVE_SUGGEST_KEY);
  try {
    localStorage.removeItem(HOME_GROUP_KEY);
    const box = document.createElement("div");
    document.body.append(box);
    renderPhotoHome(box, api);
    for (let i = 0; i < 150 && !box.querySelector("#ps-home-group"); i += 1) await wait(20);
    assertEqual([box.querySelector("#ps-home-hero-card")?.classList.contains("ps-home-hero--compact"), Boolean(box.querySelector(".ps-home-gridhead #ps-home-group")), box.querySelector("#ps-home-group")?.value, box.textContent.includes("null")], [true, true, "day", false], "最近の思い出は1行・まとめ方は最初の見出しの右（1行増やさない）");
    assertEqual(Boolean(box.querySelector('#ps-home-kinds:not([hidden]) [data-kind="video"]')), true, "写真と動画の両方があるときは、写真／動画の切り替え");
    const select = box.querySelector("#ps-home-group");
    select.value = "live";
    select.dispatchEvent(new Event("change"));
    assertEqual([box.querySelector(".ps-home-day span")?.textContent, localStorage.getItem(HOME_GROUP_KEY)], [`公演A・${memoryTitle({ day: "2026-10-15" })}`, "live"], "公演ごとに切り替え・この端末に覚える");
    box.querySelector("button.ps-home-day--open").click();
    assertEqual(pushed.at(-1)?.[0], "album", "見出しを押すと、その公演の思い出へ");
    assertEqual(box.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length <= HOME_GRID_MAX, true, "並べるのは今までどおり60件まで");
    box.remove();
  } finally {
    if (savedGroup === null) localStorage.removeItem(HOME_GROUP_KEY);
    else localStorage.setItem(HOME_GROUP_KEY, savedGroup);
    if (savedSuggest === null) localStorage.removeItem(LIVE_SUGGEST_KEY);
    else localStorage.setItem(LIVE_SUGGEST_KEY, savedSuggest);
  }
}

// ---- ライブの思い出の感想を、写真の ZIP バックアップに入れる・足すだけで戻す ----
async function runNotesBackupTests() {
  console.log("--- v447 photo3：感想・メモのバックアップ ---");
  const saved = localStorage.getItem(LIVE_NOTES_KEY);
  try {
    localStorage.removeItem(LIVE_NOTES_KEY);
    const k1 = noteKey("live-a", "公演A", "2026-10-15");
    const k2 = noteKey("", "夏祭り 1部", "2023-08-05");
    writeLiveNote(k1, "最高だった");
    writeLiveNote(k2, "1部のMC");
    const store = createPhotoStudioStore(createMemoryStudioBackend());
    await store.addPlainPhoto({ albumId: "other", takenAt: "2026-10-15T19:00" }, { blob: jpeg(1), thumb: jpeg(2), width: 1, height: 1, thumbWidth: 1, thumbHeight: 1 });
    const plan = await planZipBackup(store);
    const parts = [new File([await buildZipPart(plan, 0)], "p.zip", { type: "application/zip" })];
    assertEqual(Object.keys(plan.liveNotes).sort(), [k1, k2].sort(), "バックアップに感想が入る");
    localStorage.removeItem(LIVE_NOTES_KEY);
    writeLiveNote(k1, "この端末で書き直した感想");
    const target = createPhotoStudioStore(createMemoryStudioBackend());
    await restoreZipBackups(await inspectZipBackups(parts, target), target);
    assertEqual([readLiveNote(k1), readLiveNote(k2)], ["この端末で書き直した感想", "1部のMC"], "戻す：無い感想だけ足す（この端末の感想は上書きしない）");
    assertEqual([mergeLiveNotes({ "壊れた": { note: "x" }, [k2]: { note: "" } }), mergeLiveNotes(null), Object.keys(exportLiveNotes()).length], [0, 0, 2], "形の違う値・空の感想は戻さない");
    localStorage.setItem(LIVE_NOTES_KEY, "{壊れた");
    assertEqual([mergeLiveNotes({ [k1]: { note: "a" } }), localStorage.getItem(LIVE_NOTES_KEY)], [0, "{壊れた"], "端末の値が壊れているときは触らない（消さない）");
  } finally {
    if (saved === null) localStorage.removeItem(LIVE_NOTES_KEY);
    else localStorage.setItem(LIVE_NOTES_KEY, saved);
  }
}

export async function runPhoto3V447Tests() {
  await runNotesBackupTests();
  await runHomeTests();
  runRuleTests();
  await runPickerTests();
  await runDataSafetyTests();
  await runMemoryStoreTests();
}
