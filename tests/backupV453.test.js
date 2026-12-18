// 【2026-12-16 v453 backup2】写真・動画のバックアップ（.zip）と、称号の復元の残りの課題
// 1. ④ 古い → 新しいの順で戻す：あとで直した作品の情報・アルバムの名前が入る。この端末であとから直した値は変えない
// 2. 戻す前の確認：写真・動画が全部この端末にあっても、アルバム・ストーリー・あとで直した作品の情報だけが足りない場合を数える
// 3. 重複の判定：ファイルの分け目（どのファイルに入るか）が違っても同じ動画は1本・先頭と最後が同じでも真ん中が違えば別・
//    同じ動画の別の作品（別アルバム・別公演・飾った作品）の関連付けは残る
// 4. 境界：分ける直前と直後の大きさ・ファイルの数での分割・同じバックアップを何度も・別の時期の混合・ファイルの欠け・
//    途中で止まる（強制終了のまね）→ 開き直し・容量不足・戻した直後に開き直す
// 5. 称号：バックアップ（引き継ぎ・復旧）を戻しても、この端末で取った称号が消えない（両方の和集合・取得日は早い方）
// 試験のデータはテストの中で作る数字の並びだけ（本物の写真・動画・利用者のデータは使わない）。
import { assertEqual } from "./test-utils.js";
import { createPhotoStudioStore, createMemoryStudioBackend, newerRestoredWorkChanges, albumRenameFromBackup, sanitizeWorkMeta } from "../js/photoStudioStore.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups, metadataChangesText, PART_ENTRY_LIMIT } from "../js/photoStudioZipBackup.js";
import { mergeRestoredAchievementsText } from "../js/identityDataComparison.js";
import { writeRestoredEntries } from "../js/backupSync.js";

const bytes = (length, seed) => new Uint8Array(length).map((_, i) => (i * 31 + seed * 7 + (i >> 8)) & 255);
const jpeg = (seed, length = 900) => new Blob([bytes(length + seed, seed)], { type: "image/jpeg" });
const videoBlob = (data) => new Blob([data], { type: "video/mp4" });
const render = (seed) => ({ thumb: jpeg(seed + 100), thumbWidth: 10, thumbHeight: 10 });
const photo = (seed, length) => ({ blob: jpeg(seed, length), thumb: jpeg(seed + 500), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });

function clockFrom(start) {
  let time = start;
  return () => (time += 1000);
}
async function zipOf(store, { partLimit, name = "backup.zip" } = {}) {
  const plan = await planZipBackup(store, partLimit ? { partLimit } : {});
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) files.push(new File([await buildZipPart(plan, i)], `${i + 1}-${name}`, { type: "application/zip" }));
  return files;
}
async function restore(files, store) {
  return restoreZipBackups(await inspectZipBackups(files, store), store);
}
async function counts(store) {
  return [(await store.listWorks()).length, (await store.listPhotos()).length, (await store.listVideos()).length];
}
// 作品の中身（並べ替えて比べる。縮小画像は大きさだけ）
async function worksSnapshot(store) {
  return JSON.stringify((await store.listWorks()).map(({ thumb, ...work }) => ({ ...work, thumb: thumb?.size ?? 0 })).sort((a, b) => (a.workId < b.workId ? -1 : 1)));
}

async function runNewerWorkTests() {
  console.log("--- v453 backup2 ④ 古い → 新しいの順で戻す ---");
  // 端末A：作品を作る → 古いバックアップ → 直す（題・お気に入り・公演・アルバムの名前）→ 新しいバックアップ
  const deviceA = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_000_000_000) });
  const album = await deviceA.addAlbum("ツアー");
  const w = await deviceA.addPlainPhoto({ albumId: album.albumId, title: "前の題", takenAt: "2025-10-16T19:00", date: "2025-10-16" }, photo(1));
  const framed = await deviceA.addWork({ albumId: "live", title: "飾った写真" }, [photo(2)], render(2));
  const oldZip = await zipOf(deviceA, { name: "old.zip" });
  await deviceA.updateWork(w.work.workId, { title: "直した題", favorite: true, eventName: "試験の公演 DAY2", liveId: "live-test-day2", memo: "あとで書いたメモ", tags: ["DAY2"] });
  await deviceA.renameAlbum(album.albumId, "ツアー2025");
  await deviceA.updateWork(framed.work.workId, { albumId: "event" });
  const newZip = await zipOf(deviceA, { name: "new.zip" });

  // 端末B：古い → 新しい
  const deviceB = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_800_000_000_000) });
  await restore(oldZip, deviceB);
  const inspected = await inspectZipBackups(newZip, deviceB);
  assertEqual([inspected.newWorks, inspected.newBytes, inspected.metadata.worksUpdated, inspected.metadata.albumsRenamed], [0, 0, 2, 1], "確認：新しい作品 0・必要な空き 0B でも、あとで直した作品 2件・アルバムの名前 1つを数える");
  const r = await restoreZipBackups(inspected, deviceB);
  const after = await deviceB.getWork(w.work.workId);
  assertEqual([after.title, after.favorite, after.eventName, after.liveId, after.memo, after.tags, after.takenAt, after.date], ["直した題", true, "試験の公演 DAY2", "live-test-day2", "あとで書いたメモ", ["DAY2"], "2025-10-16T19:00", "2025-10-16"], "新しいバックアップで直した題・お気に入り・公演・メモ・タグが入る（撮影日時は元のまま）");
  const framedAfter = await deviceB.getWork(framed.work.workId);
  assertEqual([framedAfter.albumId, framedAfter.alsoAlbumIds], ["event", ["live"]], "主なアルバムは新しい方。前に入っていたアルバムの関連付けは「ほかのアルバム」として残す（消さない）");
  assertEqual((await deviceB.listAlbums()).find((item) => item.albumId === album.albumId)?.name, "ツアー2025", "あとで直したアルバムの名前が入る");
  assertEqual([r.worksUpdated, r.albumsRenamed, r.worksAdded, (await counts(deviceB)).join(",")], [2, 1, 0, "2,2,0"], "結果：作品の情報を新しくした 2・名前 1・作品も写真も増えない");

  // 同じ新しいバックアップをもう一度：何も変わらない
  const before = await worksSnapshot(deviceB);
  const again = await inspectZipBackups(newZip, deviceB);
  assertEqual(again.metadata.total, 0, "もう一度確かめると、情報の変更も 0");
  await restoreZipBackups(again, deviceB);
  assertEqual(await worksSnapshot(deviceB), before, "同じバックアップを2回戻しても変わらない");

  // 新しい → 古いの順（端末C）：古い方で上書きしない
  const deviceC = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_810_000_000_000) });
  await restore(newZip, deviceC);
  const newFirst = await worksSnapshot(deviceC);
  const backToOld = await inspectZipBackups(oldZip, deviceC);
  assertEqual([backToOld.metadata.worksUpdated, backToOld.metadata.albumsRenamed], [0, 0], "新しい → 古い：古い方の情報は「新しくするもの」に数えない");
  await restoreZipBackups(backToOld, deviceC);
  assertEqual([await worksSnapshot(deviceC), (await deviceC.listAlbums()).find((item) => item.albumId === album.albumId)?.name], [newFirst, "ツアー2025"], "新しい → 古い：作品・アルバムの名前は変わらない（今までどおり）");

  // この端末であとから直した作品は、バックアップで変えない
  const deviceD = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_900_000_000_000) });
  await restore(oldZip, deviceD);
  await deviceD.updateWork(w.work.workId, { title: "この端末で直した題" });
  await deviceD.renameAlbum(album.albumId, "この端末の名前");
  const rd = await restore(newZip, deviceD);
  // 【v457 merge7】決まりの変更：前は作品全体の時刻で比べたので、この端末で題を直した作品には、別の端末であとで直したお気に入り・公演・メモ・タグも入らなかった
  //   （黙って入らない＝消える）。今は項目のまとまりごとに比べるので、題はこの端末のまま、ほかの項目は新しいバックアップの値が入る（数も 1 → 2）
  const dWork = await deviceD.getWork(w.work.workId);
  assertEqual([dWork.title, (await deviceD.listAlbums()).find((item) => item.albumId === album.albumId)?.name, rd.worksUpdated], ["この端末で直した題", "この端末の名前", 2], "この端末であとから直した題・アルバムの名前は変えない（題を直した作品も、ほかの項目は新しくする［v457 merge7］）");
  assertEqual([dWork.favorite, dWork.eventName, dWork.memo, dWork.tags], [true, "試験の公演 DAY2", "あとで書いたメモ", ["DAY2"]], "[v457 merge7] 題を直した作品にも、別の端末であとで直したお気に入り・公演・メモ・タグは入る");

  // 純粋な関数の境目
  const base = sanitizeWorkMeta({ workId: "w-1", kind: "plain", photoIds: ["ph-1"], title: "a", updatedAt: 10, tags: ["x"], albumId: "live" });
  assertEqual(newerRestoredWorkChanges(base, { ...base, title: "b", updatedAt: 10 }), null, "同じ時刻なら変えない");
  assertEqual(newerRestoredWorkChanges(base, { ...base, title: "b", updatedAt: 9 }), null, "バックアップの方が古ければ変えない");
  assertEqual(newerRestoredWorkChanges(base, { ...base, updatedAt: 11 }), null, "時刻だけ新しくて中身が同じなら変えない");
  assertEqual(newerRestoredWorkChanges(base, { ...base, tags: [], takenAt: "2020-01-01T00:00", updatedAt: 11 }), null, "タグは消さない・撮影日時は変えない（ほかに変わるものが無ければ何もしない）");
  assertEqual(newerRestoredWorkChanges(base, { ...base, workId: "w-2", title: "b", updatedAt: 11 }), null, "別の作品には使わない");
  assertEqual([albumRenameFromBackup({ name: "a" }, { name: "b" }), albumRenameFromBackup({ name: "a", nameUpdatedAt: 5 }, { name: "b", nameUpdatedAt: 5 }), albumRenameFromBackup({ name: "a" }, { name: "b", nameUpdatedAt: 7 })], [null, null, { name: "b", nameUpdatedAt: 7 }], "アルバムの名前：時刻の無い古いバックアップ・同じ時刻では変えない");
}

async function runMetadataOnlyTests() {
  console.log("--- v453 backup2 戻す前の確認：写真・動画は全部あるが、情報だけが足りない ---");
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_300_000_000) });
  const a = await src.addPlainPhoto({ albumId: "live" }, photo(11));
  const b = await src.addPlainPhoto({ albumId: "live" }, photo(12));
  const firstZip = await zipOf(src);
  // 写真はそのまま。アルバムを作って入れる・表紙・ストーリー（作品は増えない）
  const album = await src.addAlbum("思い出の公演");
  await src.updateWorks([a.work.workId, b.work.workId], { addAlbum: album.albumId });
  await src.setAlbumCover("live", a.work.workId);
  await src.saveStory({ title: "2日間", items: [{ workId: a.work.workId }, { workId: b.work.workId }] });
  const laterZip = await zipOf(src);

  const dest = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_400_000_000) });
  await restore(firstZip, dest);
  const inspected = await inspectZipBackups(laterZip, dest);
  assertEqual([inspected.newWorks, inspected.newBytes, inspected.metadata.albumsAdded, inspected.metadata.coversAdded, inspected.metadata.storiesAdded, inspected.metadata.worksUpdated], [0, 0, 1, 1, 1, 2], "作品・写真は全部ある（必要な空き 0B）が、アルバム 1・表紙 1・ストーリー 1・アルバムに入れた作品 2件が足りないと数える");
  assertEqual(metadataChangesText(inspected.metadata).includes("アルバム 1個"), true, "確認の1行に「アルバム 1個」");
  await restoreZipBackups(inspected, dest);
  const works = await dest.listWorks();
  assertEqual([works.every((work) => work.albumId === album.albumId || (work.alsoAlbumIds ?? []).includes(album.albumId)), (await dest.listStories()).length, (await dest.listAlbums()).find((item) => item.albumId === "live")?.coverWorkId], [true, 1, a.work.workId], "戻したあと：作品がアルバムに入り、ストーリー・表紙もある");
  assertEqual((await inspectZipBackups(laterZip, dest)).metadata.total, 0, "もう一度確かめると、足りないものは無い（「全部あります」と出せる）");
  assertEqual(metadataChangesText({ total: 0 }), "", "変更が無ければ1行を出さない");

  // ストーリーの並びにだけ足りない作品がある
  const src2 = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_500_000_000) });
  const x = await src2.addPlainPhoto({ albumId: "live" }, photo(21));
  const y = await src2.addPlainPhoto({ albumId: "live" }, photo(22));
  const story = await src2.saveStory({ title: "並び", items: [{ workId: x.work.workId }] });
  const zip1 = await zipOf(src2);
  await src2.saveStory({ storyId: story.storyId, title: "並び", items: [{ workId: x.work.workId }, { workId: y.work.workId }] });
  const zip2 = await zipOf(src2);
  const dest2 = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_600_000_000) });
  await restore(zip1, dest2);
  assertEqual((await inspectZipBackups(zip2, dest2)).metadata.storiesExtended, 1, "この端末のストーリーの並びに足りない作品があれば数える");
}

async function runDedupeTests() {
  console.log("--- v453 backup2 重複の判定（分け目・一部だけ違う動画・関連付け） ---");
  const clip = bytes(120000, 5);
  // 同じ動画を、分け目の違う2つのバックアップへ（1つ目のファイル／3つ目のファイル）
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_700_000_000) });
  for (let i = 0; i < 4; i += 1) await src.addPlainPhoto({ albumId: "live" }, photo(30 + i, 60000));
  await src.addVideoWork({ kind: "video", plain: true, albumId: "live", liveId: "live-test-day1", eventName: "DAY1", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(40));
  const whole = await zipOf(src);
  const split = await zipOf(src, { partLimit: 130000 });
  const videoPart = (files) => Promise.all(files.map(async (file) => (await inspectZipBackups([file], createPhotoStudioStore(createMemoryStudioBackend()))).contents.videos));
  assertEqual([whole.length, split.length > 2, (await videoPart(split)).findIndex((n) => n > 0) > 0], [1, true, true], "前提：分けると動画は1つ目より後ろのファイルに入る（分け目の位置が違う）");
  for (const [label, files] of [["分けない", whole], ["分けた（逆の順）", [...split].reverse()]]) {
    const dest = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_800_000_000) });
    await dest.addVideoWork({ kind: "video", plain: true, albumId: "other", duration: 3 }, { blob: videoBlob(clip.slice()), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(41));
    const r = await restore(files, dest);
    assertEqual([(await counts(dest))[2], r.videosSame], [1, 1], `${label}：この端末に前からある同じ動画は1本のまま（どのファイルに入っていても同じと分かる）`);
  }
  // 先頭と最後の 1MB が同じで、真ん中だけ違う（取り込みの目印＝大きさ＋先頭と最後は同じ）→ 別の動画
  const big = bytes(2_400_000, 6);
  const middle = big.slice();
  middle[1_200_000] ^= 1;
  const srcBig = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_700_900_000_000) });
  await srcBig.addVideoWork({ kind: "video", plain: true, albumId: "live", duration: 3 }, { blob: videoBlob(big), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(42));
  const destBig = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_000_000_000) });
  await destBig.addVideoWork({ kind: "video", plain: true, albumId: "other", duration: 3 }, { blob: videoBlob(middle), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(43));
  const rb = await restore(await zipOf(srcBig), destBig);
  assertEqual([(await counts(destBig))[2], rb.videosSame, rb.videosAdded], [2, 0, 1], "先頭と最後が同じでも、真ん中の1ビットが違えば別の動画として足す（同じと誤って決めない）");

  // 同じ動画を使う別の作品：別アルバム・別公演の「そのまま」＋飾った作品。戻したあとも関連付けが残る
  const srcLinks = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_100_000_000) });
  const tour = await srcLinks.addAlbum("ツアー");
  const plainVideo = await srcLinks.addVideoWork({ kind: "video", plain: true, albumId: "live", liveId: "live-test-day1", eventName: "DAY1", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(44));
  await srcLinks.updateWorks([plainVideo.work.workId], { addAlbum: tour.albumId });
  await srcLinks.addVideoWork({ kind: "video", albumId: "event", liveId: "live-test-day2", eventName: "DAY2", title: "飾った動画", settings: { frameId: "simple" }, duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(45));
  const destLinks = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_200_000_000) });
  const mine = await destLinks.addVideoWork({ kind: "video", plain: true, albumId: "other", duration: 3 }, { blob: videoBlob(clip.slice()), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(46));
  await restore(await zipOf(srcLinks), destLinks);
  const linked = await destLinks.getWork(mine.work.workId);
  const decorated = (await destLinks.listWorks()).find((work) => work.title === "飾った動画");
  assertEqual([(await counts(destLinks))[2], linked.alsoAlbumIds.includes("live"), linked.alsoAlbumIds.includes(tour.albumId), linked.liveId, decorated?.liveId, decorated?.albumId, decorated?.videoId === mine.video.videoId], [1, true, true, "live-test-day1", "live-test-day2", "event", true], "動画は1本のまま・そのままの作品に2つのアルバムと DAY1・飾った作品は DAY2 と別のアルバムのまま（関連付けが残る）");
}

async function runBoundaryTests() {
  console.log("--- v453 backup2 境界の条件 ---");
  // 分ける直前と直後：中身の合計がちょうど上限なら1つ、1バイト少ない上限なら2つ
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_300_000_000) });
  for (let i = 0; i < 3; i += 1) await src.addPlainPhoto({ albumId: "live" }, photo(50 + i, 5000));
  const plan = await planZipBackup(src);
  const total = plan.parts.reduce((sum, part) => sum + part.bytes, 0);
  assertEqual([(await planZipBackup(src, { partLimit: total })).parts.length, (await planZipBackup(src, { partLimit: total - 1 })).parts.length], [1, 2], "分ける直前（ちょうど上限）は1つ・直後（1バイト超え）は2つ");
  const tiny = await planZipBackup(src, { partLimit: 1 });
  assertEqual([tiny.parts.length, tiny.parts.every((part) => part.works.length === 1)], [3, true], "上限より大きな1件は、その1件だけのファイルにする（空のファイルを作らない）");
  const byEntries = await planZipBackup(src, { entryLimit: 3 });
  assertEqual([byEntries.parts.length, PART_ENTRY_LIMIT < 65535], [3, true], "ファイルの数でも分ける（ZIP の目次は 65,535件まで。上限は余裕を残す）");
  const entryFiles = [];
  for (let i = 0; i < byEntries.parts.length; i += 1) entryFiles.push(new File([await buildZipPart(byEntries, i)], `e${i}.zip`));
  const destEntries = createPhotoStudioStore(createMemoryStudioBackend());
  await restore(entryFiles, destEntries);
  assertEqual(await counts(destEntries), [3, 3, 0], "ファイルの数で分けたバックアップも全部戻る");

  // 別の時期のバックアップの混合（同じ端末の古い分割の一部＋新しい分割）：重ならず、新しい情報が入る
  const files1 = await zipOf(src, { partLimit: 6000, name: "old.zip" });
  const later = await src.addPlainPhoto({ albumId: "goods", title: "あとで足した" }, photo(60, 5000));
  await src.updateWork(later.work.workId, { favorite: true });
  const files2 = await zipOf(src, { partLimit: 6000, name: "new.zip" });
  const mixed = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_400_000_000) });
  await restore([files1[0], files2[1], files2[3]], mixed);
  await restore([files1[1], files1[2], ...files2], mixed);
  assertEqual([...(await counts(mixed)), (await mixed.getWork(later.work.workId))?.favorite], [4, 4, 0, true], "古い分割と新しい分割を混ぜて何回かに分けて戻す → 4件・重なり無し・新しい情報");
  assertEqual(await worksSnapshot(mixed), await worksSnapshot(src), "混ぜて戻した結果は、元の端末と同じ作品の中身");

  // ファイルが欠けている（3つのうち2つ目だけ無い）→ ある分だけ。あとで足りない分を選ぶとそろう
  const parts3 = await zipOf(src, { partLimit: 6000 });
  const partial = createPhotoStudioStore(createMemoryStudioBackend());
  const ins = await inspectZipBackups([parts3[0], parts3[2]], partial);
  await restoreZipBackups(ins, partial);
  assertEqual((await counts(partial))[0] < 4, true, "欠けたファイルの分は入らない（作品の写真が無いものは作らない）");
  await restore([parts3[1], parts3[3]], partial);
  assertEqual(await worksSnapshot(partial), await worksSnapshot(src), "あとで残りのファイルを選ぶと全部そろう");

  // 同じバックアップを3回・戻した直後に開き直す（同じ保存先を新しく開く）
  const backend = createMemoryStudioBackend();
  const dest = createPhotoStudioStore(backend, { now: clockFrom(1_701_500_000_000) });
  for (let i = 0; i < 3; i += 1) await restore(parts3, dest);
  const reopened = createPhotoStudioStore(backend, { now: clockFrom(1_701_600_000_000) });
  assertEqual([...(await counts(reopened)), (await worksSnapshot(reopened)) === (await worksSnapshot(src))], [4, 4, 0, true], "同じバックアップを3回戻しても4件・開き直しても同じ中身");

  // 途中で止まる（強制終了のまね：N回目の書き込みのあと、それ以降は届かない）→ 開き直してもう一度
  for (const stopAfter of [1, 3, 5, 7]) {
    const killedBackend = createMemoryStudioBackend();
    const original = killedBackend.write.bind(killedBackend);
    let writes = 0;
    killedBackend.write = async (ops) => {
      writes += 1;
      if (writes > stopAfter) throw Object.assign(new Error("closed"), { name: "InvalidStateError" });
      return original(ops);
    };
    const dying = createPhotoStudioStore(killedBackend, { now: clockFrom(1_701_700_000_000) });
    try {
      await restore(parts3, dying);
    } catch {
      // 止まったときの失敗は無視（強制終了のまね）
    }
    killedBackend.write = original;
    const restarted = createPhotoStudioStore(killedBackend, { now: clockFrom(1_701_800_000_000) });
    const works = await restarted.listWorks();
    const photoIds = new Set((await restarted.listPhotos()).map((item) => item.photoId));
    const broken = works.filter((work) => (work.photoIds ?? []).some((id) => !photoIds.has(id))).length;
    await restore(parts3, restarted);
    assertEqual([broken, (await worksSnapshot(restarted)) === (await worksSnapshot(src)), (await counts(restarted)).join(",")], [0, true, "4,4,0"], `${stopAfter}回書いたところで止まる → 開き直す：写真の欠けた作品 0・もう一度戻すと元と同じ（重なり無し）`);
  }

  // 情報だけを直している途中で容量不足：止まる・今ある作品は消えない・やり直すと入る
  const srcQ = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_701_900_000_000) });
  const q1 = await srcQ.addPlainPhoto({ albumId: "live", title: "前" }, photo(70));
  const q2 = await srcQ.addPlainPhoto({ albumId: "live", title: "前" }, photo(71));
  const oldQ = await zipOf(srcQ);
  await srcQ.updateWorks([q1.work.workId, q2.work.workId], { favorite: true });
  const newQ = await zipOf(srcQ);
  const qBackend = createMemoryStudioBackend();
  const destQ = createPhotoStudioStore(qBackend, { now: clockFrom(1_702_000_000_000) });
  await restore(oldQ, destQ);
  const keep = qBackend.write.bind(qBackend);
  let qWrites = 0;
  qBackend.write = async (ops) => {
    qWrites += 1;
    if (qWrites > 1) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    return keep(ops);
  };
  let stopped = null;
  try {
    await restore(newQ, destQ);
  } catch (error) {
    stopped = error;
  }
  const favs = (await destQ.listWorks()).filter((work) => work.favorite).length;
  assertEqual([stopped?.code ?? stopped?.name ?? "なし", (await destQ.listWorks()).length, favs <= 1], ["quota", 2, true], "情報を直している途中で容量不足 → 止まる・作品は2件のまま（消えない）");
  qBackend.write = keep;
  await restore(newQ, destQ);
  assertEqual((await destQ.listWorks()).filter((work) => work.favorite).length, 2, "空きを作ってもう一度 → 残りの情報も入る");
}

// 本物のブラウザで見つけた：戻す途中で止まる → もう一度戻す と、バックアップの中の「同じ写真・動画のそのままの作品」が2つあるとき、
// 前回までに戻した方に、もう1つがまとめられて1件欠けた（最初から全部戻したときと結果が違った）
async function runInterruptedDuplicateTests() {
  console.log("--- v453 backup2 途中で止まった復元のやり直し（バックアップの中の重なり） ---");
  const clip = bytes(40000, 8);
  const src = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockFrom(1_702_100_000_000) });
  const p1 = await src.addPlainPhoto({ albumId: "live", title: "1枚目" }, photo(80));
  await src.addPlainPhoto({ albumId: "goods", title: "同じ写真をもう1回" }, photo(80));
  await src.addVideoWork({ kind: "video", plain: true, albumId: "live", title: "ライブの動画", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(81));
  await src.addVideoWork({ kind: "video", plain: true, albumId: "goods", title: "同じ動画をグッズにも", duration: 3 }, { blob: videoBlob(clip), type: "video/mp4", width: 10, height: 10, duration: 3 }, render(82));
  const files = await zipOf(src);
  const whole = createPhotoStudioStore(createMemoryStudioBackend());
  await restore(files, whole);
  for (const stopAfter of [1, 2, 3, 4, 5]) {
    const backend = createMemoryStudioBackend();
    const original = backend.write.bind(backend);
    let writes = 0;
    backend.write = async (ops) => {
      writes += 1;
      if (writes > stopAfter) throw Object.assign(new Error("closed"), { name: "InvalidStateError" });
      return original(ops);
    };
    try {
      await restore(files, createPhotoStudioStore(backend));
    } catch {
      // 止まったときの失敗は無視
    }
    backend.write = original;
    const again = createPhotoStudioStore(backend);
    const r = await restore(files, again);
    assertEqual([await worksSnapshot(again) === (await worksSnapshot(whole)), r.worksMerged, (await counts(again)).join(",")], [true, 0, (await counts(whole)).join(",")], `${stopAfter}回書いたところで止まる → もう一度戻す：最初から全部戻したときと同じ（同じ写真・同じ動画の2つずつの作品が両方ある）`);
  }
  assertEqual([(await whole.listWorks()).filter((work) => work.kind === "video").length, (await whole.listWorks()).filter((work) => work.kind === "plain").length, (await whole.listPhotos()).length], [2, 2, 1], "前提：バックアップの中の同じ写真・同じ動画の2つずつの作品は、両方戻る（写真は1枚）");
  assertEqual(Boolean(p1), true, "前提：写真の作品もある");
}

function runAchievementMergeTests() {
  console.log("--- v453 backup2 称号：バックアップを戻しても、この端末の称号を消さない ---");
  const text = (ids, at) => JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ids, unlockedAtById: at });
  const backup = text(["a", "b"], { a: "2026-10-01T00:00:00.000Z", b: "2026-10-05T00:00:00.000Z" });
  const device = text(["b", "c"], { b: "2026-09-30T00:00:00.000Z", c: "2026-11-01T00:00:00.000Z" });
  const merged = JSON.parse(mergeRestoredAchievementsText(backup, device));
  assertEqual([[...merged.unlockedAchievementIds].sort(), Object.fromEntries(Object.entries(merged.unlockedAtById).sort())], [["a", "b", "c"], { a: "2026-10-01T00:00:00.000Z", b: "2026-09-30T00:00:00.000Z", c: "2026-11-01T00:00:00.000Z" }], "両方の称号の和集合・取得日は早い方（重ならない）");
  assertEqual(mergeRestoredAchievementsText(backup, null), backup, "この端末に称号が無ければ、バックアップの値のまま");
  assertEqual(mergeRestoredAchievementsText(backup, "{壊れた"), backup, "この端末の値が読めなければ、バックアップの値");
  assertEqual(mergeRestoredAchievementsText("{壊れた", device), device, "バックアップの値が読めなければ、この端末の値のまま（壊れた値で上書きしない）");
  assertEqual(mergeRestoredAchievementsText(text(["b"], { b: "2026-10-05T00:00:00.000Z" }), device), device, "この端末に全部あり取得日も早ければ、この端末の値のまま");
  const unknown = JSON.parse(mergeRestoredAchievementsText(text(["future_title"], { future_title: "2026-12-01T00:00:00.000Z" }), device));
  assertEqual(unknown.unlockedAchievementIds.includes("future_title"), true, "この版の知らない称号の id も消さない（新しい版で取った称号）");

  // 古い → 新しいの順で戻す（引き継ぎ・復旧と同じ書き戻し writeRestoredEntries）。テストの前の値は最後に戻す
  const key = "equalLoveIntroQuiz.achievements";
  const saved = localStorage.getItem(key);
  try {
    localStorage.setItem(key, text(["here"], { here: "2026-12-10T00:00:00.000Z" }));
    writeRestoredEntries({ achievements: text(["old"], { old: "2026-09-01T00:00:00.000Z" }) });
    writeRestoredEntries({ achievements: text(["old", "new"], { old: "2026-09-01T00:00:00.000Z", new: "2026-11-20T00:00:00.000Z" }) });
    const result = JSON.parse(localStorage.getItem(key));
    assertEqual([...result.unlockedAchievementIds].sort(), ["here", "new", "old"], "古い → 新しいの順で戻す：この端末の称号・古い方・新しい方の称号が全部残る");
    writeRestoredEntries({ achievements: text(["old"], { old: "2026-09-01T00:00:00.000Z" }) });
    assertEqual([...JSON.parse(localStorage.getItem(key)).unlockedAchievementIds].sort(), ["here", "new", "old"], "そのあと古い方をもう一度戻しても、新しい称号は消えない");
  } finally {
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
  }
}

export async function runBackupV453Tests() {
  await runNewerWorkTests();
  await runMetadataOnlyTests();
  await runDedupeTests();
  await runBoundaryTests();
  await runInterruptedDuplicateTests();
  runAchievementMergeTests();
}
