// 【2026-12-15 v452 bstress】写真・動画のバックアップ（ZIP）の「壊れた・おかしなファイル」と「戻す条件」の軽い自動テスト。
// 大きな試験（写真 5,000枚・数GB の分割など）は C:\EqualLove-ai-lab\v452\bstress\work の道具で、本物のブラウザで行う（このテストは軽いものだけ）。
// ここで確かめること（今の作りで守られていること。アプリのコードは変えていない）：
// 1. 戻す前の確認（inspectZipBackups）だけでは、端末のデータを1件も書かない
// 2. バックアップではないファイル（でたらめ・PNG・圧縮した ZIP・途中で切れた ZIP・目次の嘘・新しい版・形の違う manifest）は断り、何も書かない
// 3. 同じファイルを2回戻しても増えない。分けたファイルを逆の順に選んでも、作品・写真・動画は同じになる
// 4. ZIP の中の ../ や絶対パスの名前は、ただの名前として無視される（アプリはファイルを書き出さない）
// 5. 端末にすでにある作品（同じ id）は、バックアップの中身で上書きしない
// 6. HTML の入った題は、文字として（長さの上限で切って）入るだけ
// 写真・動画はテストの中で作る小さなバイト列だけ（本物の写真・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, WORK_TITLE_MAX } from "../js/photoStudioStore.js";
import { planZipBackup, buildZipPart, buildStoredZip, readStoredZip, inspectZipBackups, restoreZipBackups, ZIP_BACKUP_FORMAT } from "../js/photoStudioZipBackup.js";

// 書き込みを数える保存先（メモリー）
function countingStore() {
  const backend = createMemoryStudioBackend();
  const original = backend.write.bind(backend);
  backend.writes = 0;
  backend.write = async (ops) => {
    backend.writes += 1;
    return original(ops);
  };
  let t = 1_700_000_000_000;
  let r = 0;
  return { backend, store: createPhotoStudioStore(backend, { now: () => (t += 1000), random: () => ((r += 0.137) % 1) }) };
}

// 1枚ずつ違う小さな「写真」（中身はただのバイト列。保存先は中身を画像として読まない）
const fakeImage = (index) => {
  const bytes = new Uint8Array(64 + index).map((_, i) => (i * 31 + index * 7) & 255);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  const blob = new Blob([bytes], { type: "image/jpeg" });
  return { blob, thumb: new Blob([bytes.slice(0, 32)], { type: "image/jpeg" }), width: 40, height: 30, thumbWidth: 10, thumbHeight: 8 };
};

async function seededStore(count = 6, { video = true, title = "" } = {}) {
  const made = countingStore();
  for (let i = 0; i < count; i += 1) await made.store.addPlainPhoto({ title: i === 0 ? title : `写真${i}`, takenAt: i % 2 ? "2026-10-15T19:00:00" : "" }, fakeImage(i));
  if (video) {
    const blob = new Blob([new Uint8Array(3000).map((_, i) => i & 255)], { type: "video/mp4" });
    await made.store.addVideoWork({ title: "動画" }, { blob, type: "video/mp4", width: 32, height: 24, duration: 2, fingerprint: "bs-test" }, { thumb: fakeImage(99).thumb, thumbWidth: 10, thumbHeight: 8 });
  }
  return made;
}

async function zipFiles(store, partLimit) {
  const plan = await planZipBackup(store, partLimit ? { partLimit } : {});
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) {
    const blob = await buildZipPart(plan, i, { now: new Date(2026, 11, 15) });
    files.push(new File([blob], `part${i + 1}.zip`, { type: "application/zip" }));
  }
  return files;
}

const counts = async (store) => ({ works: (await store.listWorks()).length, photos: (await store.listPhotos()).length, videos: (await store.listVideos()).length });

export async function runBackupStressV452Tests() {
  console.log("=== v452 bstress：写真・動画のバックアップの壊れたファイルと戻す条件 ===");
  const source = await seededStore(6);
  const [good] = await zipFiles(source.store);

  // 1. 確認だけでは書かない
  {
    const target = countingStore();
    const inspected = await inspectZipBackups([good], target.store);
    assertEqual([inspected.ok, inspected.newWorks, target.backend.writes], [true, 7, 0], "v452 bstress 1：戻す前の確認だけでは、端末に1件も書かない");
  }

  // 2. 断るべきファイル
  {
    const target = countingStore();
    const bytes = new Uint8Array(await good.arrayBuffer());
    const eocd = bytes.length - 22;
    const lie = (offset, value, size) => {
      const copy = bytes.slice();
      const view = new DataView(copy.buffer);
      if (size === 2) view.setUint16(eocd + offset, value, true);
      else view.setUint32(eocd + offset, value, true);
      return copy;
    };
    const otherFormat = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify({ format: "something-else", version: 2, works: [] })]) }]);
    const future = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify({ format: ZIP_BACKUP_FORMAT, version: 99, works: [] })]) }]);
    const brokenJson = await buildStoredZip([{ name: "manifest.json", blob: new Blob(['{"format":"equal-love-photo-studio-backup","works":['] ) }]);
    const cases = {
      random: new Uint8Array(4000).map((_, i) => (i * 97) & 255),
      png: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Uint8Array(200)]),
      empty: new Uint8Array(0),
      tailCut: bytes.slice(0, Math.floor(bytes.length * 0.7)),
      headCut: bytes.slice(Math.floor(bytes.length * 0.3)),
      countLie: lie(10, 65535, 2),
      offsetLie: lie(16, bytes.length + 1000, 4),
      otherFormat: new Uint8Array(await otherFormat.arrayBuffer()),
      future: new Uint8Array(await future.arrayBuffer()),
      brokenJson: new Uint8Array(await brokenJson.arrayBuffer()),
    };
    const verdicts = {};
    for (const [name, data] of Object.entries(cases)) {
      const inspected = await inspectZipBackups([new File([data], `${name}.zip`)], target.store);
      verdicts[name] = inspected.ok;
      if (inspected.ok) await restoreZipBackups(inspected, target.store);
    }
    assertEqual(Object.values(verdicts).every((ok) => ok === false), true, `v452 bstress 2：バックアップではない・壊れた ZIP は断る（${JSON.stringify(verdicts)}）`);
    assertEqual([target.backend.writes, (await counts(target.store)).works], [0, 0], "v452 bstress 2：断ったファイルでは何も書かない");
  }

  // 3. 2回戻しても増えない・分けたファイルを逆の順でも同じ
  {
    const target = countingStore();
    await restoreZipBackups(await inspectZipBackups([good], target.store), target.store);
    const once = await counts(target.store);
    const again = await restoreZipBackups(await inspectZipBackups([good], target.store), target.store);
    assertEqual([once, again.worksAdded, again.photosAdded, again.videosAdded, await counts(target.store)], [{ works: 7, photos: 6, videos: 1 }, 0, 0, 0, once], "v452 bstress 3：同じファイルを2回戻しても増えない");
    const parts = await zipFiles(source.store, 400);
    const reversed = countingStore();
    await restoreZipBackups(await inspectZipBackups([...parts].reverse(), reversed.store), reversed.store);
    const key = async (store) => (await store.listWorks()).map((work) => `${work.workId}|${work.kind}|${work.title}|${work.takenAt}`).sort().join(",");
    assertEqual([parts.length > 2, await counts(reversed.store), await key(reversed.store)], [true, once, await key(target.store)], "v452 bstress 3：分けたファイルを逆の順に選んでも、作品・写真・動画は同じ");
  }

  // 4. ZIP の中の ../ や絶対パスの名前は無視される
  {
    const target = countingStore();
    const original = await readStoredZip(good);
    const entries = [...original].map(([name, blob]) => ({ name, blob }));
    entries.push({ name: "../../../../evil.jpg", blob: new Blob(["x"]) }, { name: "/abs/evil.jpg", blob: new Blob(["x"]) }, { name: "C:\\evil.jpg", blob: new Blob(["x"]) });
    const zip = await buildStoredZip(entries);
    const result = await restoreZipBackups(await inspectZipBackups([new File([zip], "paths.zip")], target.store), target.store);
    assertEqual([result.worksAdded, result.failed.length, await counts(target.store)], [7, 0, { works: 7, photos: 6, videos: 1 }], "v452 bstress 4：../ や絶対パスの名前のファイルは使われず、ほかは今までどおり戻る");
  }

  // 5. 端末にある作品（同じ id）は上書きしない
  {
    const target = countingStore();
    await restoreZipBackups(await inspectZipBackups([good], target.store), target.store);
    const first = (await target.store.listWorks()).find((work) => work.kind === "plain");
    await target.store.updateWork(first.workId, { title: "この端末で直した", memo: "新しいメモ" });
    await restoreZipBackups(await inspectZipBackups([good], target.store), target.store);
    const after = await target.store.getWork(first.workId);
    assertEqual([after.title, after.memo], ["この端末で直した", "新しいメモ"], "v452 bstress 5：古いバックアップを戻しても、この端末で直した作品は上書きしない");
  }

  // 6. HTML の入った題は、文字として（上限で切って）入るだけ
  {
    const html = '<img src=x onerror="window.__pwned=1">'.repeat(5);
    const made = await seededStore(1, { video: false, title: html });
    const [file] = await zipFiles(made.store);
    const target = countingStore();
    await restoreZipBackups(await inspectZipBackups([file], target.store), target.store);
    const work = (await target.store.listWorks())[0];
    assertEqual([work.title.length <= WORK_TITLE_MAX, work.title.startsWith("<img src=x"), globalThis.__pwned ?? 0], [true, true, 0], "v452 bstress 6：HTML の題は文字のまま・上限で切って入る（ここではまだ描かない）");
  }
}
