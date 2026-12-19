// 【2026-12-19 v458 photo8・本人の依頼 3】バックアップ（ZIP）を戻す前の確認：「このバックアップから写真・動画が N件 追加されます（この端末で削除したものも含まれます：M件）」の数。
//   ・消した写真・動画が古いバックアップから戻る決まりは変えない（取り戻せるように）。戻す前に、増える数とそのうち消したものの数を見せるだけ
//   ・数は戻す処理（restoreZipBackups）と同じ決まり：同じ作品（id）・同じ写真や動画の「そのまま」の作品は増えない。分けたファイルの重なりは1件
//   ・消した作品の記録（DELETED_WORKS_KEY）：消すと覚え、戻すと忘れる。テスト用のメモリーの保存先では書かない
// 試験のデータはテストの中で作る（本物の写真・利用者のデータ・Firebase は使わない）。node でも動く。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, readDeletedWorks, DELETED_WORKS_KEY, DELETED_WORKS_MAX } from "../js/photoStudioStore.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups, addedWorksText } from "../js/photoStudioZipBackup.js";

const bytes = (length, seed) => new Uint8Array(length).map((_, i) => (i * 37 + seed * 11 + (i >> 6)) & 255);
const jpeg = (seed, length = 640) => new Blob([bytes(length + seed, seed)], { type: "image/jpeg" });
const photo = (seed) => ({ blob: jpeg(seed), thumb: jpeg(seed + 500), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
const render = (seed) => ({ thumb: jpeg(seed + 900), thumbWidth: 10, thumbHeight: 10 });
const videoBlob = (seed, length = 3000) => new Blob([bytes(length, seed)], { type: "video/mp4" });
function fakeStorage() {
  const map = new Map();
  return { map, getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}
function clockFrom(start) {
  let time = start;
  return () => (time += 1000);
}
// 端末のまね：メモリーの保存先＋消した記録の置き場（本物の端末では localStorage）
function device(start = Date.UTC(2026, 11, 1)) {
  const deleted = fakeStorage();
  const store = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(start), probeStorage: null, stampStorage: null, deletedStorage: deleted });
  return { store, deleted };
}
async function zipOf(store, name = "b.zip") {
  const plan = await planZipBackup(store);
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) files.push(new File([await buildZipPart(plan, i)], `${i + 1}-${name}`, { type: "application/zip" }));
  return files;
}
const counts = (inspected) => [inspected.addedWorks, inspected.deletedBack, inspected.mergedWorks];

export async function runPhotoRestoreNoticeV458Tests() {
  console.log("--- v458 photo8 戻す前の確認：追加される数・この端末で削除したもの ---");

  // ① 消した記録：消すと覚える・戻すと忘れる
  {
    const { store, deleted } = device();
    const a = (await store.addPlainPhoto({ title: "A" }, photo(1))).work.workId;
    const b = (await store.addPlainPhoto({ title: "B" }, photo(2))).work.workId;
    const c = (await store.addPlainPhoto({ title: "C" }, photo(3))).work.workId;
    const zip = await zipOf(store);
    await store.removeWork(a);
    await store.removeWorks([b]);
    assertEqual([...store.deletedWorkIds()].sort(), [a, b].sort(), "[v458 photo8] 消した作品（1件ずつ・まとめて）を覚える");
    assertEqual(readDeletedWorks(deleted).size, 2, "[v458 photo8] 記録は DELETED_WORKS_KEY に入る");
    // ② 古いバックアップ：消した2件が戻る。戻す前に N=2・M=2
    const inspected = await inspectZipBackups(zip, store);
    assertEqual(counts(inspected), [2, 2, 0], "[v458 photo8] 消した2件を含む古い ZIP：追加 2件・そのうち削除したもの 2件");
    assertEqual(addedWorksText(inspected), "このバックアップから写真・動画が 2件 追加されます（この端末で削除したものも含まれます：2件）", "[v458 photo8] 確認の文（削除したものあり）");
    const result = await restoreZipBackups(inspected, store);
    assertEqual(result.worksAdded, inspected.addedWorks, "[v458 photo8] 確認の数と、本当に戻った数が同じ");
    assertEqual((await store.listWorks()).length, 3, "[v458 photo8] 消した写真は戻る（取り戻せる決まりはそのまま）");
    assertEqual(store.deletedWorkIds().size, 0, "[v458 photo8] 戻した作品は「消したもの」から外す");
    // ③ 同じ ZIP をもう一度：増えるものは無い（N=0 なら文は出さない）
    const again = await inspectZipBackups(zip, store);
    assertEqual(counts(again), [0, 0, 0], "[v458 photo8] 何も新しくない ZIP：追加 0件");
    assertEqual(addedWorksText(again), null, "[v458 photo8] 追加 0件なら確認の文は出さない");
    assertEqual(again.existingWorks, 3, "[v458 photo8] 何も新しくない ZIP：すでにある 3件");
    void c;
  }

  // ④ 別の端末のバックアップ（消したものなし）：N だけ・「。」で終わる
  {
    const src = device(Date.UTC(2026, 10, 1)).store;
    for (let i = 0; i < 4; i += 1) await src.addPlainPhoto({ title: `別${i}` }, photo(10 + i));
    const { store } = device();
    await store.addPlainPhoto({ title: "自分の" }, photo(30));
    const inspected = await inspectZipBackups(await zipOf(src), store);
    assertEqual(counts(inspected), [4, 0, 0], "[v458 photo8] 別の端末の ZIP：追加 4件・削除したもの 0件");
    assertEqual(addedWorksText(inspected), "このバックアップから写真・動画が 4件 追加されます。", "[v458 photo8] 確認の文（削除したものなし）");
  }

  // ⑤ 重なり：この端末に同じ写真の「そのまま」の作品が前からある（id は違う）→ 増やさずにまとめる。同じ id は数えない
  {
    const src = device(Date.UTC(2026, 10, 1)).store;
    await src.addPlainPhoto({ title: "同じ写真" }, photo(40));
    await src.addPlainPhoto({ title: "新しい写真" }, photo(41));
    await src.addWork({ kind: "frame", title: "飾った作品" }, [photo(40)], render(42)); // 飾った作品は同じ写真でも別の作品として足す
    const { store } = device();
    await store.addPlainPhoto({ title: "前から（同じ中身）" }, photo(40));
    const zip = await zipOf(src);
    const inspected = await inspectZipBackups(zip, store);
    assertEqual(counts(inspected), [2, 0, 1], "[v458 photo8] 同じ写真のそのままの作品は増えない（まとめる 1件）・新しい写真と飾った作品は 2件");
    const result = await restoreZipBackups(inspected, store);
    assertEqual([result.worksAdded, result.worksMerged], [inspected.addedWorks, inspected.mergedWorks], "[v458 photo8] 重なりの数も、戻した結果と同じ");
  }

  // ⑥ 分けたファイル（2つ）の両方を選んでも、同じ作品は1件。消した記録の一部だけが入っている
  {
    const { store } = device();
    const ids = [];
    for (let i = 0; i < 5; i += 1) ids.push((await store.addPlainPhoto({ title: `分${i}` }, photo(50 + i))).work.workId);
    const zip = await zipOf(store);
    const doubled = [...zip, ...zip.map((file) => new File([file], `copy-${file.name}`, { type: file.type }))];
    await store.removeWorks(ids.slice(0, 3));
    const inspected = await inspectZipBackups(doubled, store);
    assertEqual(counts(inspected), [3, 3, 0], "[v458 photo8] 同じファイルを2回選んでも：追加 3件・削除したもの 3件（重ねて数えない）");
  }

  // ⑦ 動画：消した動画の作品も数える。同じ中身の動画のそのままの作品が前からあれば増えない
  {
    const { store } = device();
    const v1 = (await store.addVideoWork({ kind: "video", plain: true, duration: 3 }, { blob: videoBlob(1), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(60))).work.workId;
    await store.addVideoWork({ kind: "video", plain: true, duration: 3 }, { blob: videoBlob(2), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(61));
    const zip = await zipOf(store);
    await store.removeWork(v1);
    const inspected = await inspectZipBackups(zip, store);
    assertEqual(counts(inspected), [1, 1, 0], "[v458 photo8] 消した動画：追加 1件・削除したもの 1件");
    const other = device().store;
    await other.addVideoWork({ kind: "video", plain: true, duration: 3 }, { blob: videoBlob(1), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(62));
    const onOther = await inspectZipBackups(zip, other);
    assertEqual(counts(onOther), [1, 0, 1], "[v458 photo8] 同じ中身の動画が別の端末に前からある：まとめる 1件・追加 1件");
    const result = await restoreZipBackups(onOther, other);
    assertEqual([result.worksAdded, result.worksMerged], [1, 1], "[v458 photo8] 動画の重なりの数も、戻した結果と同じ");
  }

  // ⑧ 記録の形：壊れた記録・上限・メモリーの保存先では書かない
  {
    const broken = fakeStorage();
    broken.setItem(DELETED_WORKS_KEY, "{こわれた");
    assertEqual(readDeletedWorks(broken).size, 0, "[v458 photo8] 壊れた記録は空として読む");
    broken.setItem(DELETED_WORKS_KEY, JSON.stringify({ "w-ok-1": 5, "BAD ID": 6, "w-ok-2": "x" }));
    assertEqual([...readDeletedWorks(broken).keys()], ["w-ok-1"], "[v458 photo8] 形の正しい記録だけを読む");
    const many = fakeStorage();
    const s = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1), probeStorage: null, stampStorage: null, deletedStorage: many });
    many.setItem(DELETED_WORKS_KEY, JSON.stringify(Object.fromEntries(Array.from({ length: DELETED_WORKS_MAX }, (_, i) => [`w-old-${i}`, i + 1]))));
    const id = (await s.addPlainPhoto({}, photo(70))).work.workId;
    await s.removeWork(id);
    const kept = readDeletedWorks(many);
    assertEqual([kept.size, kept.has(id), kept.has("w-old-0")], [DELETED_WORKS_MAX, true, false], "[v458 photo8] 上限を超えたら古い記録から捨てる（新しく消したものは残る）");
    const plain = createPhotoStudioStore(createMemoryStudioBackend(), { probeStorage: null, stampStorage: null });
    const pid = (await plain.addPlainPhoto({}, photo(71))).work.workId;
    await plain.removeWork(pid);
    assertEqual(plain.deletedWorkIds().size, 0, "[v458 photo8] テスト用のメモリーの保存先では記録を書かない（既定）");
  }

  // ⑨ 簡単な保存先（一覧を読めない古い形）：数は null・文は出さない（今までどおりの文だけ）
  {
    const { store } = device();
    await store.addPlainPhoto({}, photo(80));
    const zip = await zipOf(store);
    const minimal = { getWork: store.getWork, findPhotoByHash: store.findPhotoByHash, getVideo: store.getVideo };
    const inspected = await inspectZipBackups(zip, minimal);
    assertEqual([inspected.addedWorks, addedWorksText(inspected)], [null, null], "[v458 photo8] 一覧を読めない保存先では数えない（前と同じ画面）");
  }
}
