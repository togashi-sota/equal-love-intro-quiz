// 【2026-12-15 v452 backup】バックアップ・復元の監査で直したところ
// 1. 中身全体のハッシュ（分割 SHA-256）：同じ中身なら同じ・1バイトでも違えば別・分け目の前後も確かめる
// 2. 動画の重複：この端末で先に同じ動画を別に入れていても、写真・動画のバックアップ（.zip）を戻して2本にならない
//    ・大きさが同じでも中身が違えば別の動画として足す（大きさだけで決めない）
//    ・飾った動画（加工）は別の作品として足す。動画そのものは共有して複製しない。消すときも、ほかの作品が使う動画は残る
//    ・「そのまま」の作品は2つにせず、アルバム・公演・お気に入りなどの印を今の作品に足す（今の値は変えない）
//    ・バックアップの中にあった重なりは、新しい端末ではそのまま戻す（件数がバックアップと同じ）
// 3. 復元の安全：途中で容量不足 → 前からあるものは残る・やり直すと残りだけ入る・同じバックアップを2回でも増えない
// 4. 戻す前の確認：作った日時・形の版・数・欠けたファイル（読むだけ）。おかしなファイルは理由を出して止める
// 試験のデータはテストの中で作る数字の並びだけ（本物の写真・動画・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, contentHashOfBlob, videoContentHash, CONTENT_HASH_PATTERN } from "../js/photoStudioStore.js";
import { planZipBackup, buildZipPart, buildStoredZip, readStoredZip, inspectZipBackups, restoreZipBackups, safeVideoType, plainMediaKey, describeZipParts, zipContentsText, MANIFEST_MAX_BYTES } from "../js/photoStudioZipBackup.js";

const bytes = (length, seed) => new Uint8Array(length).map((_, i) => (i * 31 + seed * 7 + (i >> 8)) & 255);
const jpeg = (seed) => new Blob([bytes(900 + seed, seed)], { type: "image/jpeg" });
const videoBlob = (data) => new Blob([data], { type: "video/mp4" });
const render = (seed) => ({ thumb: jpeg(seed + 100), thumbWidth: 10, thumbHeight: 10 });

async function zipOf(store, name = "backup.zip") {
  const plan = await planZipBackup(store);
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) files.push(new File([await buildZipPart(plan, i)], plan.parts.length > 1 ? `${i + 1}-${name}` : name, { type: "application/zip" }));
  return files;
}
async function restore(files, store) {
  return restoreZipBackups(await inspectZipBackups(files, store), store);
}
async function counts(store) {
  return [(await store.listWorks()).length, (await store.listPhotos()).length, (await store.listVideos()).length];
}
// 時刻を少しずつ進める（id が重ならないように・作った順が分かるように）
function clockFrom(start) {
  let time = start;
  return () => (time += 1000);
}

async function runContentHashTests() {
  console.log("--- v452 backup 中身全体のハッシュ ---");
  const a = bytes(50000, 1);
  const b = a.slice();
  b[25000] ^= 1; // 真ん中の1ビットだけ違う
  const c = a.slice(0, 49999);
  const ha = await contentHashOfBlob(new Blob([a]), { chunkBytes: 4096 });
  assertEqual(CONTENT_HASH_PATTERN.test(ha), true, "形：c- と 64桁");
  assertEqual(await contentHashOfBlob(new Blob([a.slice()]), { chunkBytes: 4096 }), ha, "同じ中身なら同じ（別の Blob でも）");
  assertEqual((await contentHashOfBlob(new Blob([b]), { chunkBytes: 4096 })) !== ha, true, "真ん中の1ビットが違えば別（先頭と最後が同じでも）");
  assertEqual((await contentHashOfBlob(new Blob([c]), { chunkBytes: 4096 })) !== ha, true, "1バイト短ければ別");
  // 分け目をまたいで入れ替えた並び（同じ分け方の別の中身）も別になる
  const swapped = new Uint8Array([...a.slice(4096, 8192), ...a.slice(0, 4096), ...a.slice(8192)]);
  assertEqual((await contentHashOfBlob(new Blob([swapped]), { chunkBytes: 4096 })) !== ha, true, "分けた塊の順番が違えば別");
  assertEqual(await contentHashOfBlob(new Blob([]), { chunkBytes: 4096 }), await contentHashOfBlob(new Blob([]), { chunkBytes: 4096 }), "空でも計算できる（同じ値）");
  assertEqual(await contentHashOfBlob("not a blob"), "", "Blob でなければ空（比べない）");
  const recorded = { contentHash: ha, blob: new Blob([b]) };
  assertEqual(await videoContentHash(recorded), ha, "記録に正しい形の値があれば、それを使う（読み直さない）");
  assertEqual(await videoContentHash({ contentHash: "c-xyz", blob: new Blob([a]) }), await contentHashOfBlob(new Blob([a])), "形の違う値は使わず、中身から計算する");
}

async function runVideoDedupeTests() {
  console.log("--- v452 backup 動画の重複（復元で2本にしない） ---");
  const clip = bytes(60000, 3);
  // 古い端末：そのままの動画（ライブのアルバム・公演あり）＋そのままの写真
  const oldDevice = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_000_000_000) });
  await oldDevice.addVideoWork({ kind: "video", plain: true, albumId: "live", liveId: "live-2025-test", eventName: "試験の公演", favorite: true, tags: ["DAY1"], duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(1));
  await oldDevice.addPlainPhoto({ albumId: "live", liveId: "live-2025-test", eventName: "試験の公演" }, { blob: jpeg(5), thumb: jpeg(6), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  const backup = await zipOf(oldDevice, "old.zip");

  // 新しい端末：先に写真アプリから同じ動画・同じ写真を入れた（id は違う・アルバムは「その他」・公演なし）
  const newDevice = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_800_000_000_000) });
  const own = await newDevice.addVideoWork({ kind: "video", plain: true, albumId: "other", title: "自分で付けた題", duration: 3 }, { blob: videoBlob(clip.slice()), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(2));
  await newDevice.addPlainPhoto({ albumId: "other" }, { blob: jpeg(5), thumb: jpeg(6), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  assertEqual(await counts(newDevice), [2, 1, 1], "新しい端末：作品2・写真1・動画1（戻す前）");
  const result = await restore(backup, newDevice);
  assertEqual(await counts(newDevice), [2, 1, 1], "戻したあとも 作品2・写真1・動画1（同じ動画が2本にならない・作品も増えない）");
  assertEqual([result.videosAdded, result.videosSame, result.worksAdded, result.worksMerged, result.failed.length], [0, 1, 0, 2, 0], "結果：動画は足さずにまとめた1・作品は印を足した2");
  const merged = await newDevice.getWork(own.work.workId);
  assertEqual([merged.albumId, merged.alsoAlbumIds, merged.liveId, merged.eventName, merged.favorite, merged.tags, merged.title], ["other", ["live"], "live-2025-test", "試験の公演", true, ["DAY1"], "自分で付けた題"], "今の作品に印を足す（主なアルバム・題は今のまま。ライブのアルバム・公演・お気に入り・タグを足す）");
  assertEqual(merged.updatedAt, own.work.updatedAt, "並び（更新の時刻）は変えない");
  const again = await restore(backup, newDevice);
  const mergedAgain = await newDevice.getWork(own.work.workId);
  assertEqual([...(await counts(newDevice)), again.videosAdded, again.worksAdded, JSON.stringify(mergedAgain) === JSON.stringify(merged)], [2, 1, 1, 0, 0, true], "同じバックアップを2回戻しても増えない・変わらない");

  // 大きさが同じでも中身が違う動画は、別の動画として足す
  const other = clip.slice();
  other[30000] ^= 255;
  const sameSize = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_810_000_000_000) });
  await sameSize.addVideoWork({ kind: "video", plain: true, albumId: "other", duration: 3 }, { blob: videoBlob(other), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(3));
  const r2 = await restore(backup, sameSize);
  assertEqual([...(await counts(sameSize)), r2.videosAdded, r2.videosSame], [3, 1, 2, 1, 0], "大きさが同じでも中身が違えば別の動画（足す）");
  const added = (await sameSize.listVideos()).find((video) => video.blob.size === clip.length && video.contentHash);
  assertEqual(added?.contentHash, await contentHashOfBlob(videoBlob(clip)), "比べた動画には、この端末で計算したハッシュを記録する");

  // 加工した動画（飾った作品）は別の作品。動画は今ある1本を共有する（複製しない）
  const framedSrc = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_820_000_000_000) });
  await framedSrc.addVideoWork({ kind: "video", albumId: "live", title: "フレームの動画", settings: { frameId: "simple" }, duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(4));
  const framedTarget = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_830_000_000_000) });
  const plainHere = await framedTarget.addVideoWork({ kind: "video", plain: true, albumId: "other", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(5));
  const r3 = await restore(await zipOf(framedSrc), framedTarget);
  const works3 = await framedTarget.listWorks();
  const framed = works3.find((work) => work.title === "フレームの動画");
  assertEqual([...(await counts(framedTarget)), r3.worksAdded, r3.worksMerged, framed?.plain, framed?.videoId === plainHere.video.videoId], [2, 0, 1, 1, 0, false, true], "飾った動画は別の作品として足す（動画は共有して1本のまま）");
  await framedTarget.removeWork(framed.workId);
  assertEqual([(await counts(framedTarget))[2], Boolean(await framedTarget.getVideo(plainHere.video.videoId))], [1, true], "飾った作品を消しても、そのままの作品が使う動画は残る");

  // 新しい端末（空）：バックアップの中の重なり（前の端末で同じ動画を2回入れた）は、そのまま戻す（件数がバックアップと同じ）
  const dupSrc = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_840_000_000_000) });
  await dupSrc.addVideoWork({ kind: "video", plain: true, albumId: "live", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(6));
  await dupSrc.addVideoWork({ kind: "video", plain: true, albumId: "goods", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 320, height: 240, duration: 3 }, render(7));
  const fresh = createPhotoStudioStore(createMemoryStudioBackend());
  await restore(await zipOf(dupSrc), fresh);
  assertEqual(await counts(fresh), await counts(dupSrc), "空の端末には、バックアップの中身をそのまま戻す（前からの重なりも消さない・件数が同じ）");
  // 中身も同じ（ハッシュで比べる。件数だけで決めない）
  const hashesOf = async (store) => (await Promise.all((await store.listVideos()).map((video) => contentHashOfBlob(video.blob)))).sort();
  assertEqual(await hashesOf(fresh), await hashesOf(dupSrc), "動画の中身（ハッシュ）が戻す前と同じ");
}

async function runPhotoMergeAndLinkTests() {
  console.log("--- v452 backup そのままの写真・ストーリー・表紙・今の値を変えない ---");
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_100_000_000) });
  const work = await src.addPlainPhoto({ albumId: "goods", eventName: "前の端末の公演", liveId: "live-old", memo: "前のメモ", date: "2025-10-16", takenAt: "2025-10-16T19:00" }, { blob: jpeg(20), thumb: jpeg(21), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  const framed = await src.addWork({ albumId: "live", title: "飾った写真" }, [{ blob: jpeg(20), thumb: jpeg(21), width: 10, height: 10 }], { thumb: jpeg(22), thumbWidth: 10, thumbHeight: 10 });
  await src.saveStory({ title: "思い出", items: [{ workId: work.work.workId }, { workId: framed.work.workId }] });
  const dest = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_900_000_000_000) });
  const mine = await dest.addPlainPhoto({ albumId: "live", eventName: "今の公演", memo: "", date: "2025-10-17" }, { blob: jpeg(20), thumb: jpeg(21), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  const mineId = mine.work.workId;
  const r = await restore(await zipOf(src), dest);
  const after = await dest.getWork(mineId);
  assertEqual([after.eventName, after.liveId, after.date, after.takenAt, after.memo, after.albumId, after.alsoAlbumIds], ["今の公演", "", "2025-10-17", "", "前のメモ", "live", ["goods"]], "今の公演・日付は変えない（組で入れるのは両方空のときだけ）・空のメモは埋める・アルバムは足す");
  assertEqual([r.worksMerged, r.worksAdded, (await dest.listWorks()).length, (await dest.listPhotos()).length], [1, 1, 2, 1], "そのままの写真はまとめ、飾った写真は足す（写真は1枚のまま）");
  const story = (await dest.listStories())[0];
  assertEqual([story?.items.length, story?.items.some((item) => item.workId === mineId)], [2, true], "ストーリーの中のまとめた作品は、この端末の作品につなぎ直す（抜け落ちない）");
  assertEqual([plainMediaKey({ kind: "plain", photoIds: ["ph-1"] }), plainMediaKey({ kind: "video", plain: true, videoId: "v-1" }), plainMediaKey({ kind: "video", videoId: "v-1" }), plainMediaKey({ kind: "frame", photoIds: ["ph-1"] })], ["p:ph-1", "v:v-1", null, null], "「そのまま」だけを同じものとして見る（飾った作品は見ない）");
}

// 途中で容量不足（書き込みの N 回目から失敗）になる保存先
function quotaAfter(limit) {
  const backend = createMemoryStudioBackend();
  let writes = 0;
  const original = backend.write.bind(backend);
  backend.write = async (ops) => {
    writes += 1;
    if (writes > limit) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    return original(ops);
  };
  return { backend, release: () => (limit = Infinity) };
}

async function runRestoreSafetyTests() {
  console.log("--- v452 backup 復元の途中の失敗・やり直し ---");
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_200_000_000) });
  for (let i = 0; i < 6; i += 1) await src.addPlainPhoto({ albumId: "live" }, { blob: jpeg(40 + i), thumb: jpeg(60 + i), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  await src.addVideoWork({ kind: "video", plain: true, albumId: "live", duration: 2 }, { blob: videoBlob(bytes(20000, 9)), type: "video/mp4", width: 10, height: 10, duration: 2 }, render(9));
  const files = await zipOf(src);
  const { backend, release } = quotaAfter(4); // 前からある作品1つ（書き込み1回）＋戻す途中で3回書いたら容量不足
  const dest = createPhotoStudioStore(backend, { now: clockFrom(1_950_000_000_000) });
  const before = await dest.addPlainPhoto({ albumId: "other", title: "前からある" }, { blob: jpeg(99), thumb: jpeg(98), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  let stopped = null;
  try {
    await restore(files, dest);
  } catch (error) {
    stopped = error;
  }
  assertEqual([stopped?.code, Boolean(await dest.getWork(before.work.workId))], ["quota", true], "途中で容量不足 → 止まる・前からある作品は残る");
  release();
  const retry = await restore(files, dest);
  const worksAfter = await dest.listWorks();
  assertEqual([worksAfter.length, (await dest.listPhotos()).length, (await dest.listVideos()).length, retry.failed.length], [8, 7, 1, 0], "空きを作ってもう一度 → 残りだけ入る（重複なし）");
  const third = await restore(files, dest);
  assertEqual([third.worksAdded, third.photosAdded, third.videosAdded, (await dest.listWorks()).length], [0, 0, 0, 8], "3回目：何も増えない");
}

async function runInspectTests() {
  console.log("--- v452 backup 戻す前の確認・おかしなファイル ---");
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: () => Date.parse("2026-12-15T05:06:00Z") });
  await src.addPlainPhoto({ albumId: "live" }, { blob: jpeg(1), thumb: jpeg(2), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  await src.addVideoWork({ kind: "video", plain: true, albumId: "live", duration: 2 }, { blob: videoBlob(bytes(3000, 2)), type: "video/mp4", width: 10, height: 10, duration: 2 }, render(2));
  const [file] = await zipOf(src);
  const dest = createPhotoStudioStore(createMemoryStudioBackend());
  const inspected = await inspectZipBackups([file], dest);
  assertEqual([inspected.contents.photos, inspected.contents.videos, inspected.contents.works, inspected.contents.missingFiles, inspected.contents.versions], [1, 1, 2, 0, [2]], "中身：写真1・動画1・作品2・欠け0・形 第2版");
  assertEqual(await counts(dest), [0, 0, 0], "確かめるだけでは何も書かない");
  const text = zipContentsText(inspected.contents, 2);
  assertEqual([/作った日時 \d{4}年\d{1,2}月\d{1,2}日/.test(text), text.includes("このアプリで読めます"), text.includes("写真 1枚・動画 1本・作品 2件")], [true, true, true], "見せる文：作った日時・読めるか・数");
  assertEqual(zipContentsText({ photos: 0, videos: 0, works: 0, versions: [], exportedAt: null }, 2).includes("作った日時 分かりません・形 不明（確かめられません）"), true, "日時・版が分からないときは、そう書く");

  // 動画のファイルが欠けた ZIP（目次にはある）
  const manifest = JSON.parse(await (await readStoredZip(file)).get("manifest.json").text());
  const broken = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify(manifest)]) }, { name: `photos/${manifest.photos[0].photoId}.jpg`, blob: jpeg(1) }]);
  const brokenInspected = await inspectZipBackups([new File([broken], "broken.zip")], dest);
  assertEqual([brokenInspected.ok, brokenInspected.contents.missingFiles], [true, 1], "欠けたファイルを数える（ある分は戻せる）");
  const brokenResult = await restoreZipBackups(brokenInspected, dest);
  assertEqual([brokenResult.photosAdded, brokenResult.videosAdded, brokenResult.failed.length >= 1], [1, 0, true], "欠けた動画は理由つきで飛ばし、写真は戻す");

  // おかしな目次
  const weird = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify({ format: manifest.format, version: 2, works: 5, photos: "x", videos: [null, 3, { videoId: "v-bad", file: "../../etc" }], albums: {}, stories: [[1]] })]) }]);
  let weirdResult = null;
  let weirdError = null;
  try {
    const weirdInspected = await inspectZipBackups([new File([weird], "weird.zip")], dest);
    weirdResult = await restoreZipBackups(weirdInspected, dest);
  } catch (error) {
    weirdError = error;
  }
  assertEqual([weirdError, weirdResult?.worksAdded, weirdResult?.videosAdded], [null, 0, 0], "一覧の形がおかしくても止まらず、何も足さない（パスのような名前は目印として使うだけ）");
  const newer = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify({ ...manifest, version: 99 })]) }]);
  const notJson = await buildStoredZip([{ name: "manifest.json", blob: new Blob(["{ not json"]) }]);
  const arrayManifest = await buildStoredZip([{ name: "manifest.json", blob: new Blob(["[1,2,3]"]) }]);
  const checks = await inspectZipBackups([new File([newer], "newer.zip"), new File([notJson], "notjson.zip"), new File([arrayManifest], "array.zip"), new File(["PK not really"], "fake.zip")], dest);
  assertEqual([checks.ok, checks.errors.length, checks.errors[0].reason.includes("新しい版")], [false, 4, true], "新しい版・壊れた JSON・形の違う目次・ZIP でないファイルは、理由を出して戻さない");
  assertEqual(MANIFEST_MAX_BYTES >= 16 * 1024 * 1024, true, "目次の上限は、ふつうのバックアップには十分大きい");
  assertEqual([safeVideoType("video/quicktime"), safeVideoType("text/html"), safeVideoType("VIDEO/MP4"), safeVideoType("video/mp4<script>"), safeVideoType(undefined)], ["video/quicktime", "video/mp4", "video/mp4", "video/mp4", "video/mp4"], "動画の種類は video/… だけ（ほかは video/mp4）");
  // 種類を書き換えた動画を戻しても、保存する種類は video/…
  const tampered = { ...manifest, videos: manifest.videos.map((video) => ({ ...video, type: "text/html" })) };
  const zipRead = await readStoredZip(file);
  const entries = [...zipRead.entries()].filter(([name]) => name !== "manifest.json").map(([name, blob]) => ({ name, blob }));
  const tamperedZip = await buildStoredZip([{ name: "manifest.json", blob: new Blob([JSON.stringify(tampered)]) }, ...entries]);
  const tdest = createPhotoStudioStore(createMemoryStudioBackend());
  await restoreZipBackups(await inspectZipBackups([new File([tamperedZip], "t.zip")], tdest), tdest);
  const tvideo = (await tdest.listVideos())[0];
  assertEqual([tvideo?.type, tvideo?.blob.type], ["video/mp4", "video/mp4"], "種類を text/html に書き換えたファイルでも、動画として保存する");
  assertEqual(describeZipParts([]).contents.photos, 0, "空でも数えられる");
}

async function runImportVideoTests() {
  console.log("--- v452 backup まとめて追加：目印が同じでも中身が違う動画は保存する ---");
  const { importFilesToAlbum, videoFingerprint } = await import("../js/photoStudioImport.js");
  const big = bytes(3 * 1024 * 1024, 5); // 3MB（目印は先頭と最後の 1MB だけを見る）
  const middle = big.slice();
  middle[1_600_000] ^= 1; // 真ん中だけ違う
  const fileA = new File([big], "a.mp4", { type: "video/mp4" });
  const fileB = new File([middle], "b.mp4", { type: "video/mp4" });
  const fileA2 = new File([big.slice()], "a-copy.mp4", { type: "video/mp4" });
  assertEqual((await videoFingerprint(fileA)) === (await videoFingerprint(fileB)), true, "（前提）真ん中だけ違う2本は、目印が同じ");
  const saveVideo = async (file, st, base, { fingerprint }) => (await st.addVideoWork({ ...base, kind: "video", plain: true, duration: 3 }, { blob: file, type: "video/mp4", width: 64, height: 36, duration: 3, fingerprint }, render(30))).work;
  const store = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_960_000_000_000) });
  const r1 = await importFilesToAlbum([fileA, fileB, fileA2], store, {}, { saveVideo, storage: null, readVideoDate: async () => null });
  assertEqual([r1.saved.length, r1.skipped.length, (await store.listVideos()).length], [2, 1, 2], "同時に選んだとき：中身の違う2本は保存・中身も同じ1本だけ飛ばす");
  const r2 = await importFilesToAlbum([fileB, fileA2], store, {}, { saveVideo, storage: null, readVideoDate: async () => null });
  assertEqual([r2.saved.length, r2.skipped.length, r2.skipped.every((item) => item.reason === "すでにアルバムにあります"), (await store.listVideos()).length], [0, 2, true, 2], "もう一度選ぶと、どちらも「すでにアルバムにあります」（増えない）");
}

async function runSeichiCandidateBackupTests() {
  console.log("--- v452 backup 聖地巡礼のバックアップに「新しい聖地の候補」も入る ---");
  const { buildBackupBlob, previewBackupFile, restoreBackupFile, mergeCandidates } = await import("../js/seichiPhotoBackup.js");
  const { CANDIDATES_MAX } = await import("../js/seichiCandidate.js");
  const candidate = (n, extra = {}) => ({ candidateId: `c-test-${String(n).padStart(4, "0")}`, createdAt: "2026-12-15", sourceUrl: `https://example.com/post/${n}`, placeName: `試験の場所${n}`, prefecture: null, address: null, kind: null, memberIds: [], memo: "", status: "unverified", ...extra });
  const fakeSeichi = { snapshot: () => ({ visits: [], routes: [], wish: {} }), mergeFrom: () => ({ added: { visits: 0, wish: 0, routes: 0 }, skipped: { visits: 0, routes: 0 }, saved: true }) };
  const fakePhotos = { get: async () => null, addRestored: async () => "added" };
  const memory = (list = []) => {
    let saved = list;
    return { load: () => saved.slice(), save: (next) => ((saved = next), true), get list() { return saved; } };
  };
  const built = await buildBackupBlob({ records: { visits: [], routes: [], wish: {} }, candidates: [candidate(1), candidate(2), candidate(3, { sourceUrl: "javascript:alert(1)" }), candidate(4, { placeName: "<img src=x onerror=alert(1)>" })] });
  assertEqual(built.candidates.map((item) => item.candidateId), ["c-test-0001", "c-test-0002", "c-test-0004"], "書き出す：形の正しい候補だけ（https でない URL は入れない）");
  const file = new File([built.blob], "seichi.json", { type: "application/json" });
  const preview = await previewBackupFile(file, { seichiStore: fakeSeichi, existingCandidateIds: new Set(["c-test-0002"]) });
  assertEqual([preview.candidates, preview.duplicateCandidates], [3, 1], "戻す前の確認：候補の数と、この端末に同じ候補がある数");
  const target = memory([candidate(2, { placeName: "この端末で直した名前" })]);
  const restored = await restoreBackupFile(file, { seichiStore: fakeSeichi, candidateStore: target, photoStore: fakePhotos, makeImages: async () => ({}) });
  assertEqual([restored.candidates.added, restored.candidates.skipped, target.list.length, target.list.find((item) => item.candidateId === "c-test-0002").placeName], [2, 1, 3, "この端末で直した名前"], "戻す：足すだけ（同じ候補はこの端末の方を残す）");
  assertEqual(target.list.find((item) => item.candidateId === "c-test-0004").placeName, "<img src=x onerror=alert(1)>", "（名前は文字のまま持つ。画面では textContent で出す）");
  const again = await restoreBackupFile(file, { seichiStore: fakeSeichi, candidateStore: target, photoStore: fakePhotos, makeImages: async () => ({}) });
  assertEqual([again.candidates.added, target.list.length], [0, 3], "同じファイルを2回戻しても増えない");
  const full = memory(Array.from({ length: CANDIDATES_MAX }, (_, i) => candidate(100 + i)));
  assertEqual([mergeCandidates([candidate(1)], full).added, full.list.length], [0, CANDIDATES_MAX], "100件あるときは足さない（上限を超えない）");
  const old = await buildBackupBlob({ records: { visits: [], routes: [], wish: {} } });
  const oldText = await old.blob.text();
  assertEqual(oldText.includes('"candidates"'), false, "候補が無いときは、前と同じ形のファイル（古い版のアプリでも同じに読める）");
  const oldPreview = await previewBackupFile(new File([old.blob], "old.json"), { seichiStore: fakeSeichi });
  assertEqual(oldPreview.candidates, 0, "候補の入っていない古いファイルも読める（候補 0）");
  const failing = { load: () => [], save: () => false };
  assertEqual(mergeCandidates([candidate(1)], failing), { added: 0, skipped: 0, saved: false }, "保存できないときは saved=false（今の候補はそのまま）");
}

async function runReviewR1Tests() {
  console.log("--- v452 backup レビュー R1（S-1〜S-3） ---");
  // S-1：アルバムの無い（初めの値 other の）作品をまとめても、alsoAlbumIds に other を足さない
  const store = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_970_000_000_000) });
  const mine = (await store.addPlainPhoto({ albumId: "live", title: "今の題" }, { blob: jpeg(70), thumb: jpeg(71), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 })).work;
  const raw = await store.getWork(mine.workId);
  const r = await store.mergeRestoredWorkLinks(mine.workId, { workId: "w-incoming-1", kind: "plain", photoIds: raw.photoIds, favorite: true });
  const after = await store.getWork(mine.workId);
  assertEqual([r, after.alsoAlbumIds, after.favorite], ["merged", [], true], "S-1：other を足さない（お気に入りだけ足す）");
  // S-2：足した項目だけを書く（ほかの項目・updatedAt・知らない項目はそのまま）
  const backend = createMemoryStudioBackend();
  const st2 = createPhotoStudioStore(backend, { now: clockFrom(1_971_000_000_000) });
  const w = (await st2.addPlainPhoto({ albumId: "live" }, { blob: jpeg(72), thumb: jpeg(73), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 })).work;
  const stored = await st2.getWork(w.workId);
  await backend.write([{ store: "works", put: { ...stored, futureField: "そのまま", title: "x".repeat(60) } }]); // 整えると変わる値（長い題）・知らない項目
  const before2 = await st2.getWork(w.workId);
  await st2.mergeRestoredWorkLinks(w.workId, { workId: "w-incoming-2", kind: "plain", photoIds: stored.photoIds, albumId: "goods", tags: ["DAY1"] });
  const after2 = await st2.getWork(w.workId);
  assertEqual([after2.futureField, after2.title.length, after2.updatedAt === before2.updatedAt, after2.alsoAlbumIds, after2.tags], ["そのまま", 60, true, ["goods"], ["DAY1"]], "S-2：足した項目だけを書く（知らない項目・題・updatedAt は今のまま）");
  assertEqual(await st2.mergeRestoredWorkLinks(w.workId, { workId: "w-incoming-2", kind: "plain", photoIds: stored.photoIds, albumId: "goods", tags: ["DAY1"] }), "same", "S-2：2回目は足すものが無い（same）");
  // S-3：目印だけの一覧（listVideoFingerprints）でも、前からある動画が比べる相手から抜けない
  const { importFilesToAlbum } = await import("../js/photoStudioImport.js");
  const st3 = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_972_000_000_000) });
  const data = bytes(3 * 1024 * 1024, 8);
  const changed = data.slice();
  changed[1_500_000] ^= 1;
  const saveVideo = async (file, st, base, { fingerprint }) => (await st.addVideoWork({ ...base, kind: "video", plain: true, duration: 3 }, { blob: file, type: "video/mp4", width: 64, height: 36, duration: 3, fingerprint }, render(31))).work;
  await importFilesToAlbum([new File([data], "old.mp4", { type: "video/mp4" })], st3, {}, { saveVideo, storage: null, readVideoDate: async () => null });
  st3.listVideoFingerprints = async () => (await st3.listVideos()).map((video) => video.fingerprint);
  const r3 = await importFilesToAlbum([new File([changed], "b.mp4", { type: "video/mp4" }), new File([data.slice()], "old-copy.mp4", { type: "video/mp4" })], st3, {}, { saveVideo, storage: null, readVideoDate: async () => null });
  assertEqual([r3.saved.length, r3.skipped.length, (await st3.listVideos()).length], [1, 1, 2], "S-3：目印だけの一覧でも、前からある動画と同じものは飛ばす（中身の違う1本だけ保存）");
}

async function runBstressFixTests() {
  console.log("--- v452 backup bstress の依頼（①分割のストーリー・②壊れた ZIP・③感想と印を先に・感想だけ戻す） ---");
  // ① 分割したバックアップでもストーリーの並びが欠けない
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_980_000_000_000) });
  const ids = [];
  for (let i = 0; i < 8; i += 1) ids.push((await src.addPlainPhoto({ albumId: "live" }, { blob: new Blob([bytes(4000, 80 + i)], { type: "image/jpeg" }), thumb: jpeg(90 + i), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 })).work.workId);
  const order = [ids[5], ids[0], ids[7], ids[2], ids[6], ids[1], ids[4], ids[3]];
  await src.saveStory({ title: "ファイルをまたぐ", items: order.map((workId) => ({ workId, seconds: 3 })) });
  const plan = await planZipBackup(src, { partLimit: 12000 });
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) files.push(new File([await buildZipPart(plan, i)], `part${i + 1}.zip`));
  assertEqual(files.length >= 3, true, "（前提）3つ以上に分かれる");
  const storyOrder = async (store) => ((await store.listStories())[0]?.items ?? []).map((item) => item.workId);
  const together = createPhotoStudioStore(createMemoryStudioBackend());
  await restore(files, together);
  assertEqual(await storyOrder(together), order, "① 全部いっしょに：並びが元と同じ");
  const reversed = createPhotoStudioStore(createMemoryStudioBackend());
  await restore([...files].reverse(), reversed);
  assertEqual(await storyOrder(reversed), order, "① 逆の順：並びが元と同じ");
  const oneByOne = createPhotoStudioStore(createMemoryStudioBackend());
  for (const file of files) await restore([file], oneByOne);
  assertEqual([await storyOrder(oneByOne), (await oneByOne.listStories()).length], [order, 1], "① 1つずつ：最後には並びが元と同じ（ストーリーは1つ）");
  // この端末で並べ替えたストーリーは並べ替えない（後ろに足すだけ・今の並びは消さない）
  const edited = createPhotoStudioStore(createMemoryStudioBackend());
  await restore([files[0]], edited);
  const story = (await edited.listStories())[0];
  const mine = [...story.items].reverse();
  await edited.saveStory({ storyId: story.storyId, title: story.title, items: mine });
  for (const file of files.slice(1)) await restore([file], edited);
  const after = await storyOrder(edited);
  assertEqual([after.slice(0, mine.length), after.length], [mine.map((item) => item.workId), 8], "① この端末で並べ替えた分はそのまま・足りない作品を後ろに足す");

  // ② 中の1バイトが壊れた ZIP：その写真だけ飛ばす（理由つき）・ほかは戻す
  const one = await zipOf(src, "whole.zip");
  const raw = new Uint8Array(await one[0].arrayBuffer());
  const entries = await readStoredZip(one[0]);
  const target = [...entries.keys()].find((name) => /^photos\/[^/]+\.jpg$/.test(name) && !name.endsWith("-thumb.jpg"));
  const slice = entries.get(target);
  // 切り出しの位置を探す（中身の先頭の 64バイトで見つける）
  const head = new Uint8Array(await slice.slice(0, 64).arrayBuffer());
  let at = -1;
  for (let i = 0; i < raw.length - 64 && at < 0; i += 1) if (head.every((value, k) => raw[i + k] === value)) at = i;
  const broken = raw.slice();
  broken[at + 100] ^= 0xff;
  const dest = createPhotoStudioStore(createMemoryStudioBackend());
  const r2 = await restore([new File([broken], "broken.zip")], dest);
  const brokenId = target.slice("photos/".length, -".jpg".length);
  assertEqual([r2.photosAdded, Boolean(await dest.getPhoto(brokenId)), r2.failed.some((item) => item.reason.includes("壊れています")), r2.worksAdded], [7, false, true, 7], "② 壊れた写真1枚だけ飛ばし（理由つき）、ほかの7枚と作品は戻す");

  // ③ 感想・聖地の印：作品が全部あっても足せる（確認で数える・戻すと入る）。試験の前の値は最後に戻す
  const keys = ["equalLovePhoto.liveNotes.v1", "equalLovePhotoStudio.seichiRefs.v1"];
  const saved = keys.map((key) => localStorage.getItem(key));
  try {
    keys.forEach((key) => localStorage.removeItem(key));
    const notesSrc = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_990_000_000_000) });
    await notesSrc.addPlainPhoto({ albumId: "live" }, { blob: jpeg(120), thumb: jpeg(121), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
    localStorage.setItem(keys[0], JSON.stringify({ "live-test|2026-10-16": { note: "試験の感想", updatedAt: 1 } }));
    localStorage.setItem(keys[1], JSON.stringify({ "sp-test-photo": { fav: true } }));
    const notesZip = await zipOf(notesSrc, "notes.zip");
    const same = createPhotoStudioStore(createMemoryStudioBackend());
    await restore(notesZip, same); // 作品はもう全部ある状態にする
    keys.forEach((key) => localStorage.removeItem(key)); // 感想・印だけ消えた（強制終了で消えた）状態
    const inspected = await inspectZipBackups(notesZip, same);
    assertEqual([inspected.newWorks, inspected.newLiveNotes, inspected.newSeichiRefs], [0, 1, 1], "③ 作品が全部あっても、足せる感想・印を数える（［この内容で戻す］が押せる）");
    const r3 = await restoreZipBackups(inspected, same);
    assertEqual([r3.liveNotesAdded, r3.seichiRefsAdded, JSON.parse(localStorage.getItem(keys[0]))["live-test|2026-10-16"]?.note], [1, 1, "試験の感想"], "③ 感想・印だけ戻る");
  } finally {
    keys.forEach((key, i) => (saved[i] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[i])));
  }
  // ③ 書く順：感想・印は写真より先（restoreZipBackups の中の順をコードで確かめる）
  const code = await (await fetch(new URL("../js/photoStudioZipBackup.js", import.meta.url))).text();
  const body = code.slice(code.indexOf("export async function restoreZipBackups"));
  assertEqual(body.indexOf("mergeLiveNotes(manifest.liveNotes)") < body.indexOf("store.restorePhoto("), true, "③ 感想・印を写真・動画・作品より先に書く");
}

export async function runBackupV452Tests() {
  await runBstressFixTests();
  await runReviewR1Tests();
  await runSeichiCandidateBackupTests();
  await runImportVideoTests();
  await runContentHashTests();
  await runVideoDedupeTests();
  await runPhotoMergeAndLinkTests();
  await runRestoreSafetyTests();
  await runInspectTests();
}
