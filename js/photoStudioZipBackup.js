// 推しフォトスタジオの「動画も入るバックアップ」（2026-12-05 v438 新設）。使うときだけ読み込む。
//
// 形：圧縮しない ZIP（.zip）。中身は manifest.json（作品・アルバム・ストーリー・写真と動画の情報）と、写真（JPEG）・動画（元のまま）のファイル。
//   ・写真・動画は Blob のままつなぐ（new Blob([...])）。大きなファイルを一度にメモリーへ読み込まない（CRC を計算するときだけ 2MB ずつ読む）
//   ・大きいときは、1つ PART_LIMIT_BYTES までの「それだけで戻せる」ファイルに分ける（作品と、その作品が使う写真・動画を同じファイルに入れる）
//   ・ZIP なので、アプリが無くても端末のファイルアプリで写真・動画を取り出せる
// 戻すとき：足すだけ（同じ写真＝ハッシュ・同じ動画＝id・同じ作品＝id は足さない）。今あるものは消さない・上書きしない。
//   途中で止まっても、同じファイルをもう一度選べば、まだ入っていない分だけが入る（やり直せる）
// v437 までの .json のバックアップ（js/photoStudioBackup.js）も、今までどおり戻せる（読む側は変えていない）。
// どこへも送らない（Firebase を含む）。
// 【v440】作品の「ほかに入れたアルバム」（alsoAlbumIds）・写真の元の大きさ・動画の目印も manifest に入る（作品・写真・動画の記録をそのまま書くため）。
//   形の版（ZIP_BACKUP_VERSION）は上げない：前の版のアプリでも読める（知らない項目は使わないだけ）。
import { DEFAULT_ALBUMS } from "./photoStudioStore.js";
import { exportLiveNotes, mergeLiveNotes } from "./photoMemories.js";

export const ZIP_BACKUP_FORMAT = "equal-love-photo-studio-backup";
export const ZIP_BACKUP_VERSION = 2;
export const PART_LIMIT_BYTES = 400 * 1024 * 1024;
const CHUNK = 2 * 1024 * 1024;

// ---- CRC-32（ZIP の決まり） ----
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
export function crc32Update(crc, bytes) {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// Blob を 2MB ずつ読んで CRC を出す（全部を一度にメモリーへ読まない）
export async function crc32OfBlob(blob, onChunk = () => {}) {
  let crc = 0;
  for (let offset = 0; offset < blob.size; offset += CHUNK) {
    const bytes = new Uint8Array(await blob.slice(offset, Math.min(blob.size, offset + CHUNK)).arrayBuffer());
    crc = crc32Update(crc, bytes);
    onChunk(bytes.length);
  }
  return crc;
}

const encoder = new TextEncoder();
function dosTime(date) {
  return { time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2), date: ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate() };
}

// entries：[{ name, blob }]。戻り値：ZIP の Blob（写真・動画の Blob は参照のまま）
export async function buildStoredZip(entries, { now = new Date(), onProgress = () => {} } = {}) {
  const parts = [];
  const central = [];
  let offset = 0;
  const { time, date } = dosTime(now);
  const total = entries.reduce((sum, entry) => sum + entry.blob.size, 0);
  let done = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = await crc32OfBlob(entry.blob, (n) => {
      done += n;
      onProgress({ done, total });
    });
    const size = entry.blob.size;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // 名前は UTF-8
    local.setUint16(8, 0, true); // 圧縮しない
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, name, entry.blob);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, size, true);
    cd.setUint32(24, size, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(cd.buffer, name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((sum, item) => sum + item.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}

// ZIP の目次を読む（最後の部分だけ読む）。戻り値：Map(name → Blob の切り出し)。読めなければ null
export async function readStoredZip(file) {
  try {
    const tailSize = Math.min(file.size, 65557);
    const tail = new DataView(await file.slice(file.size - tailSize).arrayBuffer());
    let eocd = -1;
    for (let i = tailSize - 22; i >= 0; i -= 1) {
      if (tail.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return null;
    const count = tail.getUint16(eocd + 10, true);
    const cdSize = tail.getUint32(eocd + 12, true);
    const cdOffset = tail.getUint32(eocd + 16, true);
    const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
    const decoder = new TextDecoder();
    const entries = new Map();
    let p = 0;
    for (let n = 0; n < count; n += 1) {
      if (cd.getUint32(p, true) !== 0x02014b50) return null;
      const method = cd.getUint16(p + 10, true);
      const size = cd.getUint32(p + 20, true);
      const nameLength = cd.getUint16(p + 28, true);
      const extraLength = cd.getUint16(p + 30, true);
      const commentLength = cd.getUint16(p + 32, true);
      const localOffset = cd.getUint32(p + 42, true);
      const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLength));
      p += 46 + nameLength + extraLength + commentLength;
      if (method !== 0) continue; // 圧縮されたもの（ほかの道具で作り直した ZIP）は読まない
      const local = new DataView(await file.slice(localOffset, localOffset + 30).arrayBuffer());
      if (local.getUint32(0, true) !== 0x04034b50) return null;
      const start = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
      entries.set(name, file.slice(start, start + size));
    }
    return entries;
  } catch {
    return null;
  }
}

function withoutBlobs(record) {
  const copy = { ...record };
  delete copy.blob;
  delete copy.thumb;
  delete copy.poster;
  return copy;
}
const videoExtension = (type) => (/webm/.test(type) ? "webm" : /quicktime/.test(type) ? "mov" : "mp4");

// 中身の一覧と容量（書き出す前に見せる）。戻り値：{ photos, videos, works, photoBytes, videoBytes, parts: [{ works, photos, videos, bytes }] }
export async function planZipBackup(store, { partLimit = PART_LIMIT_BYTES } = {}) {
  const [works, photos, videos, albums, stories] = await Promise.all([store.listWorks(), store.listPhotos(), store.listVideos(), store.listAlbums(), store.listStories()]);
  const photoById = new Map(photos.map((photo) => [photo.photoId, photo]));
  const videoById = new Map(videos.map((video) => [video.videoId, video]));
  const ordered = [...works].sort((a, b) => a.createdAt - b.createdAt);
  const parts = [];
  let current = null;
  const missing = [];
  const sizeOfPhoto = (photo) => (photo.blob?.size ?? 0) + (photo.thumb?.size ?? 0);
  const sizeOfVideo = (video) => (video.blob?.size ?? 0) + (video.poster?.size ?? 0);
  for (const work of ordered) {
    const needPhotos = (work.photoIds ?? []).map((id) => photoById.get(id));
    const needVideo = work.kind === "video" ? videoById.get(work.videoId) : null;
    if (needPhotos.some((photo) => !photo?.blob) || (work.kind === "video" && !needVideo?.blob)) {
      missing.push(work);
      continue;
    }
    const extra = (part) => needPhotos.filter((photo) => !part.photoIds.has(photo.photoId)).reduce((sum, photo) => sum + sizeOfPhoto(photo), 0) + (needVideo && !part.videoIds.has(needVideo.videoId) ? sizeOfVideo(needVideo) : 0) + (work.thumb?.size ?? 0);
    if (!current || (current.works.length > 0 && current.bytes + extra(current) > partLimit)) {
      current = { works: [], photoIds: new Set(), videoIds: new Set(), bytes: 0 };
      parts.push(current);
    }
    current.bytes += extra(current);
    current.works.push(work);
    needPhotos.forEach((photo) => current.photoIds.add(photo.photoId));
    if (needVideo) current.videoIds.add(needVideo.videoId);
  }
  // 【v440】初めからあるアルバムも、名前・並びを変えていれば入れる（戻す先でまだ変えていないときだけ戻る）
  const defaultIndex = new Map(DEFAULT_ALBUMS.map((album, index) => [album.albumId, { name: album.name, index }]));
  // 【v442】アルバムの表紙（coverWorkId）も入れる（前：表紙はバックアップに入らず、戻すと新しい写真に戻った）。古い版のアプリはこの項目を読まない
  const customAlbums = albums
    .filter((album) => !album.builtIn || album.name !== defaultIndex.get(album.albumId)?.name || Number(album.order) !== defaultIndex.get(album.albumId)?.index || album.coverWorkId)
    .map((album) => ({ albumId: album.albumId, name: album.name, order: album.order, ...(album.builtIn ? { builtIn: true } : { createdAt: album.createdAt }), ...(album.coverWorkId ? { coverWorkId: album.coverWorkId } : {}) }));
  // 【v441】使われている写真・動画の数（作品×写真の総当たりをやめる。2,000件で数秒かかっていた）
  const usedPhotoIds = new Set(works.flatMap((work) => work.photoIds ?? []));
  const usedVideoIds = new Set(works.map((work) => work.videoId).filter(Boolean));
  return {
    works: works.length - missing.length,
    photos: photos.filter((photo) => usedPhotoIds.has(photo.photoId)).length,
    videos: videos.filter((video) => usedVideoIds.has(video.videoId)).length,
    photoBytes: photos.reduce((sum, photo) => sum + sizeOfPhoto(photo), 0),
    videoBytes: videos.reduce((sum, video) => sum + sizeOfVideo(video), 0),
    missing: missing.map((work) => work.title || work.eventName || work.workId),
    parts: parts.map((part) => ({ works: part.works, photos: [...part.photoIds].map((id) => photoById.get(id)), videos: [...part.videoIds].map((id) => videoById.get(id)), bytes: part.bytes })),
    albums: customAlbums,
    stories,
    seichiRefs: readSeichiRefsSafe(),
    liveNotes: exportLiveNotes(), // 【v447 photo3】ライブの思い出の感想・メモ（古い版のアプリは読まない＝そのまま）
  };
}

// 【v442】聖地巡礼の写真に付けた「お気に入り」「入れたアルバム」の印（localStorage equalLovePhotoStudio.seichiRefs.v1）。
// 写真そのものは聖地巡礼のバックアップに入る。ここは印だけ（前：どのバックアップにも入っていなかった）
export const SEICHI_REFS_STORAGE_KEY = "equalLovePhotoStudio.seichiRefs.v1";
function readSeichiRefsSafe(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(SEICHI_REFS_STORAGE_KEY) ?? "null");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}
// 戻すときは足すだけ（この端末に印がある写真はそのまま）。戻した数を返す
export function mergeSeichiRefs(incoming, storage = globalThis.localStorage) {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return 0;
  const current = readSeichiRefsSafe(storage);
  let added = 0;
  for (const [photoId, entry] of Object.entries(incoming)) {
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(photoId) || current[photoId] || !entry || typeof entry !== "object") continue;
    const clean = {};
    if (entry.fav === true) clean.fav = true;
    const albums = Array.isArray(entry.albums) ? entry.albums.filter((id) => typeof id === "string" && /^[a-z0-9-]{2,64}$/.test(id)).slice(0, 20) : [];
    if (albums.length > 0) clean.albums = albums;
    if (Object.keys(clean).length === 0) continue;
    current[photoId] = clean;
    added += 1;
  }
  if (added > 0) {
    try {
      storage?.setItem(SEICHI_REFS_STORAGE_KEY, JSON.stringify(current));
    } catch {
      return 0;
    }
  }
  return added;
}

// 分けたうちの1つのファイルを作る
export async function buildZipPart(plan, index, { now = new Date(), onProgress = () => {} } = {}) {
  const part = plan.parts[index];
  const entries = [];
  const photoMeta = part.photos.map((photo) => {
    entries.push({ name: `photos/${photo.photoId}.jpg`, blob: photo.blob });
    if (photo.thumb) entries.push({ name: `photos/${photo.photoId}-thumb.jpg`, blob: photo.thumb });
    return withoutBlobs(photo);
  });
  const videoMeta = part.videos.map((video) => {
    const file = `videos/${video.videoId}.${videoExtension(video.type)}`;
    entries.push({ name: file, blob: video.blob });
    if (video.poster) entries.push({ name: `videos/${video.videoId}-poster.jpg`, blob: video.poster });
    return { ...withoutBlobs(video), file, hasPoster: Boolean(video.poster) };
  });
  const workMeta = part.works.map((work) => {
    entries.push({ name: `works/${work.workId}-thumb.jpg`, blob: work.thumb });
    return withoutBlobs(work);
  });
  const workIds = new Set(part.works.map((work) => work.workId));
  const manifest = {
    format: ZIP_BACKUP_FORMAT,
    version: ZIP_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    part: index + 1,
    parts: plan.parts.length,
    note: "推しフォトスタジオのバックアップ（写真・動画・作品）。アプリの［バックアップ・復元］で戻せます。写真・動画は photos・videos のフォルダから取り出せます。",
    albums: plan.albums,
    seichiRefs: plan.seichiRefs ?? {},
    liveNotes: plan.liveNotes ?? {},
    stories: plan.stories.map((story) => ({ ...story, items: story.items.filter((item) => workIds.has(item.workId)) })).filter((story) => story.items.length > 0),
    photos: photoMeta,
    videos: videoMeta,
    works: workMeta,
  };
  entries.unshift({ name: "manifest.json", blob: new Blob([JSON.stringify(manifest)], { type: "application/json" }) });
  return buildStoredZip(entries, { now, onProgress });
}

export function zipPartFileName(index, count, now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return count > 1 ? `equal-love-photo-studio-${day}-${index + 1}of${count}.zip` : `equal-love-photo-studio-${day}.zip`;
}

// ---- 戻す ----
// 選んだファイルの中身を確かめる（戻す前に見せる）。戻り値：{ ok, parts: [{ file, manifest, entries }], newWorks, existingWorks, newBytes, errors }
export async function inspectZipBackups(files, store) {
  const parts = [];
  const errors = [];
  for (const file of files) {
    const entries = await readStoredZip(file);
    const manifestBlob = entries?.get("manifest.json");
    let manifest = null;
    try {
      manifest = manifestBlob ? JSON.parse(await manifestBlob.text()) : null;
    } catch {
      manifest = null;
    }
    if (!manifest || manifest.format !== ZIP_BACKUP_FORMAT) {
      errors.push({ name: file.name, reason: "推しフォトスタジオのバックアップではありません" });
      continue;
    }
    if (Number(manifest.version) > ZIP_BACKUP_VERSION) {
      errors.push({ name: file.name, reason: "新しい版のアプリで作られたため読めません" });
      continue;
    }
    parts.push({ file, manifest, entries });
  }
  let newWorks = 0;
  let existingWorks = 0;
  let newBytes = 0;
  const counted = new Set();
  // 【v441】今ある作品・写真・動画の目印を最初に1回だけ読む（1件ずつ IndexedDB に聞かない。2,000件で 20秒ほどかかっていた）。
  // 読めない保存先（古い形・テスト用）では、今までどおり1件ずつ聞く
  const known = await knownIds(store);
  const hasWork = async (workId) => (known ? known.works.has(workId) : Boolean(await store.getWork(workId)));
  const hasPhotoHash = async (hash) => (known ? Boolean(hash) && known.hashes.has(hash) : Boolean(await store.findPhotoByHash(hash)));
  const hasVideo = async (videoId) => (known ? known.videos.has(videoId) : Boolean(await store.getVideo(videoId)));
  for (const part of parts) {
    for (const work of part.manifest.works ?? []) {
      if (counted.has(work.workId)) continue;
      counted.add(work.workId);
      if (await hasWork(work.workId)) existingWorks += 1;
      else newWorks += 1;
    }
    for (const photo of part.manifest.photos ?? []) {
      if (!(await hasPhotoHash(photo.hash))) newBytes += (part.entries.get(`photos/${photo.photoId}.jpg`)?.size ?? 0) + (part.entries.get(`photos/${photo.photoId}-thumb.jpg`)?.size ?? 0);
    }
    for (const video of part.manifest.videos ?? []) {
      if (!(await hasVideo(video.videoId))) newBytes += part.entries.get(video.file)?.size ?? 0;
    }
  }
  return { ok: parts.length > 0, parts, newWorks, existingWorks, newBytes, errors, partNumbers: parts.map((part) => `${part.manifest.part}/${part.manifest.parts}`) };
}

// 【v441】今ある作品・写真（ハッシュ）・動画の目印。読めなければ null
async function knownIds(store) {
  if (typeof store.listWorks !== "function" || typeof store.listPhotos !== "function" || typeof store.listVideos !== "function") return null;
  try {
    const [works, photos, videos] = await Promise.all([store.listWorks(), store.listPhotos(), store.listVideos()]);
    return { works: new Set(works.map((work) => work.workId)), hashes: new Set(photos.map((photo) => photo.hash).filter(Boolean)), videos: new Set(videos.map((video) => video.videoId)) };
  } catch {
    return null;
  }
}

// 戻す（足すだけ）。戻り値：{ worksAdded, worksSkipped, photosAdded, videosAdded, albumsAdded, storiesAdded, failed: [{ name, reason }] }
export async function restoreZipBackups(inspected, store, { onProgress = () => {} } = {}) {
  const result = { worksAdded: 0, worksSkipped: 0, photosAdded: 0, videosAdded: 0, albumsAdded: 0, storiesAdded: 0, failed: [] };
  const fail = (name, error) => {
    result.failed.push({ name, reason: error?.code === "quota" ? "端末の空き容量が足りません" : "読み込めませんでした" });
    if (error?.code === "quota") throw Object.assign(new Error("quota"), { code: "quota", result });
  };
  let step = 0;
  const steps = inspected.parts.reduce((sum, part) => sum + (part.manifest.photos?.length ?? 0) + (part.manifest.videos?.length ?? 0) + (part.manifest.works?.length ?? 0), 0);
  for (const part of inspected.parts) {
    const { manifest, entries } = part;
    const idMap = new Map();
    for (const photo of manifest.photos ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const blob = entries.get(`photos/${photo.photoId}.jpg`);
      if (!blob) {
        result.failed.push({ name: `写真 ${photo.photoId}`, reason: "ファイルの中にありません" });
        continue;
      }
      try {
        const restored = await store.restorePhoto(photo, new Blob([blob], { type: "image/jpeg" }), entries.get(`photos/${photo.photoId}-thumb.jpg`) ? new Blob([entries.get(`photos/${photo.photoId}-thumb.jpg`)], { type: "image/jpeg" }) : null);
        idMap.set(photo.photoId, restored.photoId);
        if (restored.added) result.photosAdded += 1;
      } catch (error) {
        fail(`写真 ${photo.photoId}`, error);
      }
    }
    for (const video of manifest.videos ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const blob = entries.get(video.file);
      if (!blob) {
        result.failed.push({ name: video.file, reason: "ファイルの中にありません" });
        continue;
      }
      try {
        const poster = video.hasPoster ? entries.get(`videos/${video.videoId}-poster.jpg`) : null;
        if ((await store.restoreVideo(video, new Blob([blob], { type: video.type || "video/mp4" }), poster ? new Blob([poster], { type: "image/jpeg" }) : null)) === "added") result.videosAdded += 1;
      } catch (error) {
        fail(video.file, error);
      }
    }
    for (const work of manifest.works ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const thumb = entries.get(`works/${work.workId}-thumb.jpg`);
      try {
        const status = await store.restoreWork(work, thumb ? new Blob([thumb], { type: "image/jpeg" }) : null, idMap);
        if (status === "added") result.worksAdded += 1;
        else result.worksSkipped += 1;
        if (status === "skipped") result.failed.push({ name: work.title || work.eventName || work.workId, reason: "写真・動画が足りないため戻せませんでした" });
      } catch (error) {
        fail(work.title || work.workId, error);
      }
    }
    for (const album of manifest.albums ?? []) {
      try {
        if ((await store.restoreAlbum(album)) === "added") result.albumsAdded += 1;
      } catch (error) {
        fail(`アルバム ${album.name}`, error);
      }
    }
    mergeSeichiRefs(manifest.seichiRefs);
    mergeLiveNotes(manifest.liveNotes); // 【v447 photo3】この端末に無い感想だけ足す
    const workIds = new Set((await store.listWorks()).map((work) => work.workId));
    for (const story of manifest.stories ?? []) {
      try {
        if ((await store.restoreStory(story, workIds)) === "added") result.storiesAdded += 1;
      } catch (error) {
        fail(`ストーリー ${story.title}`, error);
      }
    }
  }
  return result;
}
