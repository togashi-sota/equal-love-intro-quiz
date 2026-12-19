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
import { DEFAULT_ALBUMS, contentHashOfBlob, videoContentHash, sanitizeWorkMeta, newerRestoredWorkChanges, albumRenameFromBackup } from "./photoStudioStore.js";
import { exportLiveNotes, mergeLiveNotes, planLiveNoteMerge, LIVE_NOTES_KEY } from "./photoMemories.js";

export const ZIP_BACKUP_FORMAT = "equal-love-photo-studio-backup";
export const ZIP_BACKUP_VERSION = 2;
export const PART_LIMIT_BYTES = 400 * 1024 * 1024;
// 【v452 backup】目次（manifest.json）の上限。作品 3,000件・写真 12,000枚でも数 MB なので、十分に余裕がある
export const MANIFEST_MAX_BYTES = 64 * 1024 * 1024;
// 【v453 backup2】1つの ZIP に入れるファイルの数の上限。この ZIP は ZIP64 を使わない形なので、目次の件数は 65,535 まで（それを超えると件数が回って読めない ZIP になる）。
//   今の作品の上限（3,000件）では届かないが、小さな写真がとても多いときや、将来上限を上げたときのために、件数でも分ける（manifest.json などの分の余裕を残す）
export const PART_ENTRY_LIMIT = 60000;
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

// 【v455 photo4】小さな Blob（写真・縮小画像。CHUNK 以下）は、先の数件を同時に読み始めておく（読む順・CRC を出す順は今までどおり1件ずつ）。
// 測った結果（C:\EqualLove-ai-lab\v455\photo4\NOTES.md）：WebKit では IndexedDB の Blob を1件読むたびに待ち時間があり、
// 作品 3,000件の書き出し（1つ目の ZIP）に約200秒かかっていた。待ち時間を重ねると短くなる。
// 同時に持つのは多くても ZIP_READ_AHEAD 件 × 2MB（大きな動画は今までどおり 2MB ずつ順に読む＝メモリーに全部を載せない）
export const ZIP_READ_AHEAD = 6;
const readSmall = (blob) => blob.arrayBuffer().then((buffer) => new Uint8Array(buffer));

// entries：[{ name, blob }]。戻り値：ZIP の Blob（写真・動画の Blob は参照のまま）
export async function buildStoredZip(entries, { now = new Date(), onProgress = () => {}, readAhead = ZIP_READ_AHEAD } = {}) {
  const parts = [];
  const central = [];
  let offset = 0;
  const { time, date } = dosTime(now);
  const total = entries.reduce((sum, entry) => sum + entry.blob.size, 0);
  let done = 0;
  // 先読み：index → 読んでいる途中の Promise（小さな Blob だけ）
  const ahead = new Map();
  const startRead = (index) => {
    const blob = entries[index]?.blob;
    if (!blob || ahead.has(index) || blob.size > CHUNK) return;
    const job = readSmall(blob);
    job.catch(() => {}); // 使うときに受け取る（ここでは「処理されなかった失敗」にしない）
    ahead.set(index, job);
  };
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    for (let next = index; next < Math.min(entries.length, index + Math.max(1, readAhead)); next += 1) startRead(next);
    const name = encoder.encode(entry.name);
    let crc;
    if (ahead.has(index)) {
      const bytes = await ahead.get(index);
      ahead.delete(index);
      crc = crc32Update(0, bytes);
      done += bytes.length;
      onProgress({ done, total });
    } else {
      crc = await crc32OfBlob(entry.blob, (n) => {
        done += n;
        onProgress({ done, total });
      });
    }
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
    // 【v452 backup・bstress ②】目次に書かれた CRC-32（戻すときに中身と照らして、壊れた1件を見分ける）
    entries.crcOf = new Map();
    let p = 0;
    for (let n = 0; n < count; n += 1) {
      if (cd.getUint32(p, true) !== 0x02014b50) return null;
      const method = cd.getUint16(p + 10, true);
      const crc = cd.getUint32(p + 16, true);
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
      entries.crcOf.set(name, crc);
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
export async function planZipBackup(store, { partLimit = PART_LIMIT_BYTES, entryLimit = PART_ENTRY_LIMIT } = {}) {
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
    // ファイルの数：作品の縮小画像1・新しい写真ごとに2（写真と縮小）・新しい動画ごとに2（動画と見本）
    const extraEntries = (part) => 1 + needPhotos.filter((photo) => !part.photoIds.has(photo.photoId)).length * 2 + (needVideo && !part.videoIds.has(needVideo.videoId) ? 2 : 0);
    if (!current || (current.works.length > 0 && (current.bytes + extra(current) > partLimit || current.entries + extraEntries(current) > entryLimit))) {
      current = { works: [], photoIds: new Set(), videoIds: new Set(), bytes: 0, entries: 0 };
      parts.push(current);
    }
    current.entries += extraEntries(current);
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
    .map((album) => ({ albumId: album.albumId, name: album.name, order: album.order, ...(album.builtIn ? { builtIn: true } : { createdAt: album.createdAt }), ...(album.coverWorkId ? { coverWorkId: album.coverWorkId } : {}), ...(Number(album.nameUpdatedAt) > 0 ? { nameUpdatedAt: Number(album.nameUpdatedAt) } : {}) }));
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
    // 【v452 backup・bstress ①】このファイルの作品を1つでも使うストーリーを、並び全部のまま入れる（前は、このファイルの作品だけに絞っていたため、
    //   分けたファイルを戻すと並びが最初のファイルの分だけになった）。この端末に無い作品は、戻すときに飛ばす（前の版のアプリも同じ）
    stories: plan.stories.filter((story) => story.items.some((item) => workIds.has(item.workId))),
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
// 【v457 merge7】途中で切れた ZIP（書き出し・ダウンロード・コピーが途中で止まった）の見分け。
//   ZIP の目次（最後の部分）が無いのに、頭が ZIP の始まり（PK\x03\x04）か、中身が空（0 バイト）なら「途中で切れた」とみなす。
//   このときも、この端末のデータには何も書かない（読むだけ）。
export const TRUNCATED_ZIP_REASON = "ファイルが途中で切れています（保存やダウンロードが途中で止まった可能性があります）。この端末のデータは何も変えていません。もとの端末でバックアップを作り直してから、もう一度選んでください";
async function looksLikeTruncatedZip(file) {
  try {
    if (!(file?.size > 0)) return true;
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    return head.length === 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
  } catch {
    return false;
  }
}

export async function inspectZipBackups(files, store) {
  const parts = [];
  const errors = [];
  for (const file of files) {
    const entries = await readStoredZip(file);
    const manifestBlob = entries?.get("manifest.json");
    // 【v452 backup】目次（manifest.json）が大きすぎるファイルは読まない（作り直したファイル・壊れたファイルでメモリーを使い切らないように）
    if (manifestBlob && manifestBlob.size > MANIFEST_MAX_BYTES) {
      errors.push({ name: file.name, reason: "中身の一覧が大きすぎるため読めません（このアプリで作ったバックアップではない可能性があります）" });
      continue;
    }
    let manifest = null;
    try {
      manifest = manifestBlob ? JSON.parse(await manifestBlob.text()) : null;
    } catch {
      manifest = null;
    }
    if (manifest && (typeof manifest !== "object" || Array.isArray(manifest))) manifest = null;
    if (!manifest || manifest.format !== ZIP_BACKUP_FORMAT) {
      // 【v457 merge7】保存（書き出し・ダウンロード・コピー）が途中で止まったファイルは「バックアップではない」ではなく、途中で切れていると伝える
      const truncated = !entries && (await looksLikeTruncatedZip(file));
      errors.push({ name: file.name, reason: truncated ? TRUNCATED_ZIP_REASON : "推しフォトスタジオのバックアップではありません" });
      continue;
    }
    if (Number(manifest.version) > ZIP_BACKUP_VERSION) {
      errors.push({ name: file.name, reason: "新しい版のアプリで作られたため読めません" });
      continue;
    }
    // 【v452 backup】一覧の形がおかしい（配列でない）ものは空として読む（戻す処理の途中で止まらないように）
    for (const key of ["photos", "videos", "works", "albums", "stories"]) if (!Array.isArray(manifest[key])) manifest[key] = [];
    for (const key of ["photos", "videos", "works", "albums", "stories"]) manifest[key] = manifest[key].filter((item) => item && typeof item === "object" && !Array.isArray(item));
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
  // 【v452 backup・bstress ③】作品が全部あっても、感想・聖地の印に足すものがあれば戻せるように数える（読むだけ）
  // 【v455 merge4】同じ公演の感想が両方にあり文が違うときも数える（あとで直した方を使い、もう片方は控えに残すため）
  const notesHere = readLiveNotesRaw();
  const refsHere = readSeichiRefsSafe();
  const newNotes = new Set();
  // 【v457 merge7・v455 レビュー R-5】表の文は変わらず、控えに入るだけの感想は別に数える（前は「足す」の数に入っていた）
  const heldNotes = new Set();
  const newRefs = new Set();
  for (const part of parts) {
    const notes = part.manifest.liveNotes;
    if (notes && typeof notes === "object" && !Array.isArray(notes))
      for (const [key, value] of Object.entries(notes)) {
        if (typeof value?.note !== "string" || !value.note.trim()) continue;
        const action = planLiveNoteMerge(notesHere[key], value).action;
        if (action === "add" || action === "replace") newNotes.add(key);
        else if (action === "hold-incoming") heldNotes.add(key);
      }
    const refs = part.manifest.seichiRefs;
    if (refs && typeof refs === "object" && !Array.isArray(refs)) for (const key of Object.keys(refs)) if (!refsHere[key]) newRefs.add(key);
  }
  const metadata = await inspectMetadataChanges(parts, store);
  const adding = await countAddedWorks(parts, store, known);
  return { ok: parts.length > 0, parts, newWorks, existingWorks, ...adding, newBytes, errors, newLiveNotes: newNotes.size, heldLiveNotes: [...heldNotes].filter((key) => !newNotes.has(key)).length, newSeichiRefs: newRefs.size, metadata, partNumbers: parts.map((part) => `${part.manifest.part}/${part.manifest.parts}`), ...describeZipParts(parts) };
}

// 【v458 photo8】戻す前の確認：「このバックアップから写真・動画が N件 追加されます（この端末で削除したものも含まれます：M件）」の数（読むだけ）。
// 消した写真・動画が古いバックアップから戻る決まりはそのまま（取り戻せるように）。戻す前に、増える数と、そのうち消したものの数を見せる。
// 戻す処理（restoreZipBackups）と同じ決まりで数える：
//   ・この端末に同じ作品（同じ id）があれば増えない
//   ・「そのまま」の作品で、同じ写真（中身のハッシュ）・同じ動画の「そのまま」の作品が前からあれば、まとめるので増えない（mergedWorks）
//   ・縮小画像や写真・動画がファイルの中にも端末にも無い作品は戻せないので数えない（「無い写真・動画」は別の行で知らせる）
//   ・分けたファイルの両方に同じ作品があっても1件
// 戻り値：{ addedWorks（N）, deletedBack（M：N のうち、この端末で消した記録があるもの）, mergedWorks }。
// 読めない保存先（古い形・テスト用の簡単なもの）では null（画面は今までどおりの文だけ）
async function countAddedWorks(parts, store, known) {
  const empty = { addedWorks: null, deletedBack: null, mergedWorks: null };
  if (!known?.photoIdByHash || !known.workList || !known.videoList) return empty;
  const deleted = typeof store.deletedWorkIds === "function" ? store.deletedWorkIds() : new Set();
  // 前からある「そのまま」の作品の目印（戻すときの snapshotForDedupe と同じ作り方）
  // （バックアップの中にもある作品・動画は、まとめる相手にしない＝戻すときの excludeWorkIds・excludeVideoIds と同じ）
  const backupWorkIds = new Set(parts.flatMap((part) => part.manifest.works.map((work) => work.workId)));
  const backupVideoIds = new Set(parts.flatMap((part) => part.manifest.videos.map((video) => video.videoId)));
  const plainBefore = new Set(known.workList.filter((work) => !backupWorkIds.has(work.workId)).map((work) => plainMediaKey(work)).filter(Boolean));
  const videosBySize = new Map();
  for (const video of known.videoList) {
    const size = video.blob?.size ?? 0;
    if (size <= 0 || backupVideoIds.has(video.videoId)) continue;
    if (!videosBySize.has(size)) videosBySize.set(size, []);
    videosBySize.get(size).push(video);
  }
  const snapshot = { videosBySize, hashCache: new Map() };
  const counted = new Set();
  let addedWorks = 0;
  let deletedBack = 0;
  let mergedWorks = 0;
  for (const part of parts) {
    const { manifest, entries } = part;
    const photoById = new Map(manifest.photos.map((photo) => [photo.photoId, photo]));
    const videoById = new Map(manifest.videos.map((video) => [video.videoId, video]));
    const videoMap = new Map(); // ファイルの中の動画の id → この端末の同じ中身の動画の id
    // 写真：ファイルの中の id → 戻したあとの id（同じ中身が端末にあればその id。無ければ新しく入る＝前からの作品は使っていない）
    const photoAfter = (photoId) => {
      const photo = photoById.get(photoId);
      if (!photo || !entries.get(`photos/${photoId}.jpg`)) return null;
      return known.photoIdByHash.get(photo.hash) ?? `new:${photoId}`;
    };
    const videoAfter = async (videoId) => {
      if (known.videos.has(videoId)) return videoId;
      if (videoMap.has(videoId)) return videoMap.get(videoId);
      const video = videoById.get(videoId);
      const blob = video ? entries.get(video.file) : null;
      if (!blob) return null;
      const same = (await findSameVideo(blob, snapshot, { incoming: "" }).catch(() => "")) || `new:${videoId}`;
      videoMap.set(videoId, same);
      return same;
    };
    for (const work of manifest.works) {
      if (typeof work.workId !== "string" || counted.has(work.workId) || known.works.has(work.workId)) continue;
      counted.add(work.workId);
      if (!entries.get(`works/${work.workId}-thumb.jpg`)) continue;
      let key = null;
      if (work.kind === "video") {
        const after = await videoAfter(work.videoId);
        if (!after) continue;
        key = plainMediaKey({ ...work, videoId: after });
      } else {
        const after = (Array.isArray(work.photoIds) ? work.photoIds : []).map(photoAfter);
        if (after.length === 0 || after.some((id) => !id)) continue;
        key = plainMediaKey({ ...work, photoIds: after });
      }
      if (key && plainBefore.has(key)) {
        mergedWorks += 1;
        continue;
      }
      addedWorks += 1;
      if (deleted.has(work.workId)) deletedBack += 1;
    }
  }
  return { addedWorks, deletedBack, mergedWorks };
}

// 【v458 photo8】戻す前の確認の1行（N が 0 なら null）
export function addedWorksText({ addedWorks, deletedBack } = {}) {
  if (!(addedWorks > 0)) return null;
  return `このバックアップから写真・動画が ${addedWorks}件 追加されます${deletedBack > 0 ? `（この端末で削除したものも含まれます：${deletedBack}件）` : "。"}`;
}

// 【v455 merge4】この端末の感想（控えも含む生の形）。読めなければ空
function readLiveNotesRaw() {
  try {
    const all = JSON.parse(globalThis.localStorage?.getItem(LIVE_NOTES_KEY) ?? "null");
    return all && typeof all === "object" && !Array.isArray(all) ? all : {};
  } catch {
    return {};
  }
}

// 【v453 backup2】戻す前の確認：写真・動画（容量）は増えないが、情報だけが変わる・足されるもの（読むだけ。書かない）。
//   worksUpdated：同じ作品で、バックアップの方があとで直したもの（タイトル・お気に入り・アルバム・公演など。④）
//   albumsAdded：この端末に無いアルバム（中の作品が全部この端末にあっても、アルバムそのものは足りないことがある）
//   albumsRenamed：バックアップの方があとで直したアルバムの名前／coversAdded：この端末でまだ決めていない表紙
//   storiesAdded：この端末に無いストーリー／storiesExtended：この端末のストーリーの並びに足りない作品があるもの
//   読めない保存先（古い形・テスト用）では全部 0（今までどおり）
export async function inspectMetadataChanges(parts, store) {
  const empty = { worksUpdated: 0, albumsAdded: 0, albumsRenamed: 0, coversAdded: 0, storiesAdded: 0, storiesExtended: 0, total: 0 };
  if (typeof store.listWorks !== "function" || typeof store.listAlbums !== "function" || typeof store.listStories !== "function") return empty;
  let works;
  let albums;
  let stories;
  try {
    [works, albums, stories] = await Promise.all([store.listWorks(), store.listAlbums(), store.listStories()]);
  } catch {
    return empty;
  }
  const workById = new Map(works.map((work) => [work.workId, work]));
  const albumById = new Map(albums.map((album) => [album.albumId, album]));
  const storyById = new Map(stories.map((story) => [story.storyId, story]));
  const result = { ...empty };
  const seenWorks = new Set();
  const seenAlbums = new Set();
  const backupWorkIds = new Set();
  const storiesById = new Map();
  for (const { manifest } of parts) {
    for (const raw of manifest.works ?? []) {
      if (typeof raw?.workId === "string") backupWorkIds.add(raw.workId);
      if (seenWorks.has(raw?.workId)) continue;
      seenWorks.add(raw?.workId);
      const current = workById.get(raw?.workId);
      const incoming = current ? sanitizeWorkMeta(raw) : null;
      if (current && incoming && newerRestoredWorkChanges(current, incoming)) result.worksUpdated += 1;
    }
    for (const album of manifest.albums ?? []) {
      if (typeof album?.albumId !== "string" || seenAlbums.has(album.albumId)) continue;
      seenAlbums.add(album.albumId);
      const current = albumById.get(album.albumId);
      if (!current) {
        if (album.name) result.albumsAdded += 1;
        continue;
      }
      if (albumRenameFromBackup(current, album)) result.albumsRenamed += 1;
      if (album.coverWorkId && !current.coverWorkId) result.coversAdded += 1;
    }
    for (const story of manifest.stories ?? []) collectStory(storiesById, story);
  }
  // ストーリー：戻したあとにある作品（今ある作品＋このファイルの作品）だけで数える
  const willHave = (workId) => workById.has(workId) || backupWorkIds.has(workId);
  for (const story of storiesById.values()) {
    const items = story.items.filter((item) => willHave(item.workId));
    if (items.length === 0) continue;
    const current = storyById.get(story.storyId);
    if (!current) result.storiesAdded += 1;
    else {
      const have = new Set((current.items ?? []).map((item) => item.workId));
      if (items.some((item) => !have.has(item.workId))) result.storiesExtended += 1;
    }
  }
  result.total = result.worksUpdated + result.albumsAdded + result.albumsRenamed + result.coversAdded + result.storiesAdded + result.storiesExtended;
  return result;
}

// 【v453 backup2】確認の画面の1行：情報だけの変更（無ければ ""）
export function metadataChangesText(metadata) {
  if (!metadata || !(metadata.total > 0)) return "";
  const list = [
    metadata.worksUpdated ? `あとで直した作品の情報（タイトル・お気に入り・アルバム・公演など） ${metadata.worksUpdated}件` : "",
    metadata.albumsAdded ? `アルバム ${metadata.albumsAdded}個` : "",
    metadata.albumsRenamed ? `アルバムの名前 ${metadata.albumsRenamed}個` : "",
    metadata.coversAdded ? `アルバムの表紙 ${metadata.coversAdded}個` : "",
    metadata.storiesAdded ? `ストーリー ${metadata.storiesAdded}個` : "",
    metadata.storiesExtended ? `ストーリーの並び ${metadata.storiesExtended}個` : "",
  ].filter(Boolean);
  return list.join("・");
}

// 【v452 backup】戻す前に見せる「ファイルの中身」の1行（作った日時・形の版・数）
export function zipContentsText(contents, supportedVersion = ZIP_BACKUP_VERSION) {
  const time = contents.exportedAt ? new Date(contents.exportedAt) : null;
  const pad = (value) => String(value).padStart(2, "0");
  const made = time && !Number.isNaN(time.getTime()) ? `${time.getFullYear()}年${time.getMonth() + 1}月${time.getDate()}日 ${time.getHours()}:${pad(time.getMinutes())}` : "分かりません";
  const versions = contents.versions?.length ? contents.versions.map((v) => `第${v}版`).join("・") : "不明";
  const ok = contents.versions?.length && contents.versions.every((v) => v <= supportedVersion);
  return `ファイルの中身：作った日時 ${made}・形 ${versions}（${ok ? "このアプリで読めます" : "確かめられません"}）・写真 ${contents.photos}枚・動画 ${contents.videos}本・作品 ${contents.works}件。`;
}

// 【v452 backup】戻す前に見せる「ファイルの中身」（読むだけ。この端末のデータは見ない・変えない）：
//   作った日時（いちばん新しいもの）・形の版・写真・動画・作品の数・ファイルの中に無い写真・動画（壊れた・欠けたファイル）
export function describeZipParts(parts) {
  let photos = 0;
  let videos = 0;
  let works = 0;
  let missingFiles = 0;
  let exportedAt = null;
  const versions = new Set();
  for (const { manifest, entries } of parts) {
    const list = (value) => (Array.isArray(value) ? value : []);
    photos += list(manifest.photos).length;
    videos += list(manifest.videos).length;
    works += list(manifest.works).length;
    missingFiles += list(manifest.photos).filter((photo) => !entries.has(`photos/${photo?.photoId}.jpg`)).length;
    missingFiles += list(manifest.videos).filter((video) => typeof video?.file !== "string" || !entries.has(video.file)).length;
    const time = typeof manifest.exportedAt === "string" ? Date.parse(manifest.exportedAt) : NaN;
    if (Number.isFinite(time) && (exportedAt === null || time > Date.parse(exportedAt))) exportedAt = new Date(time).toISOString();
    if (Number.isFinite(Number(manifest.version))) versions.add(Number(manifest.version));
  }
  return { contents: { photos, videos, works, missingFiles, exportedAt, versions: [...versions].sort() } };
}

// 【v441】今ある作品・写真（ハッシュ）・動画の目印。読めなければ null
async function knownIds(store) {
  if (typeof store.listWorks !== "function" || typeof store.listPhotos !== "function" || typeof store.listVideos !== "function") return null;
  try {
    const [works, photos, videos] = await Promise.all([store.listWorks(), store.listPhotos(), store.listVideos()]);
    // 【v458 photo8】photoIdByHash・workList・videoList：戻すと一覧に増える数（countAddedWorks）を、戻すときと同じ決まりで数えるため
    const photoIdByHash = new Map(photos.filter((photo) => photo.hash).map((photo) => [photo.hash, photo.photoId]));
    return { works: new Set(works.map((work) => work.workId)), hashes: new Set(photoIdByHash.keys()), videos: new Set(videos.map((video) => video.videoId)), photoIdByHash, workList: works, videoList: videos };
  } catch {
    return null;
  }
}

// ---- 【v452 backup】復元で同じ動画・同じ「そのまま」の作品を2つにしない ----
// 困っていたこと：動画は id でしか比べていなかったため、この端末で先に同じ動画を別に入れていると（新しい端末で写真アプリから入れた、など）、
//   バックアップを戻すと同じ動画が2本になった（写真は中身のハッシュで比べていたので写真そのものは増えないが、「そのまま」の作品は2つになった）。
// 直し方：
//   ・動画：id が無いとき、この端末に「戻す前からあった」動画のうち大きさが同じものだけを候補にし、中身全体のハッシュ（contentHashOfBlob）で比べる。
//     同じなら新しく保存せず、バックアップの作品をその動画につなぐ。大きさは候補を絞るためだけ（大きさだけでは決めない）。
//   ・作品：飾っていない「そのまま」の作品（写真1枚の plain・plain の動画）で、同じ写真・動画の「そのまま」の作品が戻す前からあれば、
//     作品を足さずに、アルバム・公演・お気に入りなどの印を今の作品に足す（store.mergeRestoredWorkLinks）。
//     飾った作品（フレーム・コラージュ・飾った動画）は別の作品として足す（元の動画と加工した動画を区別する。動画そのものは共有して複製しない）。
//   ・比べる相手は「戻す前からあったもの」だけ。バックアップの中で前の端末が持っていた重なりは、そのまま戻す（件数をバックアップと合わせる）。
//   ・今ある写真・動画・作品は消さない。前からある重なりも消さない（これから増えないようにするだけ）。
// 【v453 backup2】excludeWorkIds：これから戻すバックアップの中にある作品の id。途中で止まった復元をやり直すとき、前回の途中までに戻した作品を
//   「戻す前からあったそのままの作品」と見なさない（見なすと、バックアップの中の同じ写真・動画の別の作品が、その作品にまとめられて1件欠けた。
//   本物のブラウザで戻す途中に強制終了 → もう一度戻す、で見つけた。最初から全部戻したときと同じ結果にする）
//   excludeVideoIds：同じく、バックアップの中にある動画の id（前回の途中までに戻した動画に、バックアップの中の別の動画をまとめない）
async function snapshotForDedupe(store, excludeWorkIds = new Set(), excludeVideoIds = new Set()) {
  const empty = { videosBySize: new Map(), plainWorkByMedia: new Map(), hashCache: new Map() };
  if (typeof store.listVideos !== "function" || typeof store.listWorks !== "function") return empty;
  try {
    const [videos, works] = await Promise.all([store.listVideos(), store.listWorks()]);
    const videosBySize = new Map();
    for (const video of videos) {
      const size = video.blob?.size ?? 0;
      if (size <= 0 || excludeVideoIds.has(video.videoId)) continue;
      if (!videosBySize.has(size)) videosBySize.set(size, []);
      videosBySize.get(size).push(video);
    }
    const plainWorkByMedia = new Map();
    for (const work of [...works].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))) {
      const key = plainMediaKey(work);
      if (key && !plainWorkByMedia.has(key) && !excludeWorkIds.has(work.workId)) plainWorkByMedia.set(key, work.workId);
    }
    return { videosBySize, plainWorkByMedia, hashCache: new Map() };
  } catch {
    return empty;
  }
}

// 動画の種類（MIME）。video/… の形だけを使い、ほかは video/mp4 にする（ファイルの中の書き換えで別の種類として開かれないように）
export function safeVideoType(type) {
  const text = String(type ?? "").toLowerCase();
  return /^video\/[a-z0-9.+-]{1,40}$/.test(text) ? text : "video/mp4";
}

// 「そのまま」の作品の写真・動画の目印（飾った作品は null）
export function plainMediaKey(work) {
  if (!work) return null;
  if (work.kind === "video" && work.plain === true && work.videoId) return `v:${work.videoId}`;
  if (work.kind === "plain" && Array.isArray(work.photoIds) && work.photoIds.length === 1) return `p:${work.photoIds[0]}`;
  return null;
}

// 中身が同じ動画が、戻す前からこの端末にあれば、その videoId。無ければ ""
async function findSameVideo(blob, snapshot, hashes) {
  const candidates = snapshot.videosBySize.get(blob.size) ?? [];
  if (candidates.length === 0) return "";
  if (!hashes.incoming) hashes.incoming = await contentHashOfBlob(blob);
  if (!hashes.incoming) return "";
  for (const video of candidates) {
    if (!snapshot.hashCache.has(video.videoId)) snapshot.hashCache.set(video.videoId, await videoContentHash(video));
    if (snapshot.hashCache.get(video.videoId) === hashes.incoming) return video.videoId;
  }
  return "";
}

// 【v452 backup・bstress ①】ファイルごとのストーリーをまとめる。新しい形（並び全部）はどのファイルも同じ並び。
// 前の版で作った分割（ファイルごとに絞った並び）は、ファイルの順につないで、重なりを除く
function collectStory(storiesById, story) {
  if (!story || typeof story.storyId !== "string" || !Array.isArray(story.items)) return;
  const items = story.items.filter((item) => item && typeof item.workId === "string");
  const current = storiesById.get(story.storyId);
  if (!current) {
    storiesById.set(story.storyId, { ...story, items });
    return;
  }
  const have = new Set(current.items.map((item) => item.workId));
  if (items.length > current.items.length && current.items.every((item) => items.some((other) => other.workId === item.workId))) current.items = items;
  else current.items.push(...items.filter((item) => !have.has(item.workId)));
}

// 戻す（足すだけ）。戻り値：{ worksAdded, worksSkipped, photosAdded, videosAdded, albumsAdded, storiesAdded, failed: [{ name, reason }] }
// 【v452 backup】videosSame：同じ中身の動画がこの端末にあったので新しく保存しなかった数。worksMerged：同じ「そのまま」の作品に印を足した数
export async function restoreZipBackups(inspected, store, { onProgress = () => {} } = {}) {
  const result = { worksAdded: 0, worksSkipped: 0, photosAdded: 0, videosAdded: 0, videosSame: 0, worksMerged: 0, albumsAdded: 0, albumsRenamed: 0, worksUpdated: 0, storiesAdded: 0, storiesExtended: 0, liveNotesAdded: 0, seichiRefsAdded: 0, failed: [] };
  const backupWorkIds = new Set(inspected.parts.flatMap((part) => (part.manifest.works ?? []).map((work) => work?.workId).filter((id) => typeof id === "string")));
  const backupVideoIds = new Set(inspected.parts.flatMap((part) => (part.manifest.videos ?? []).map((video) => video?.videoId).filter((id) => typeof id === "string")));
  const snapshot = await snapshotForDedupe(store, backupWorkIds, backupVideoIds);
  const videoIdMap = new Map(); // バックアップの中の動画の id → この端末の id（同じ中身の動画があったときだけ）
  const workIdMap = new Map(); // バックアップの中の作品の id → この端末の作品の id（同じ「そのまま」の作品にまとめたときだけ）
  const fail = (name, error) => {
    result.failed.push({ name, reason: error?.code === "quota" ? "端末の空き容量が足りません" : "読み込めませんでした" });
    if (error?.code === "quota") throw Object.assign(new Error("quota"), { code: "quota", result });
  };
  let step = 0;
  const steps = inspected.parts.reduce((sum, part) => sum + (part.manifest.photos?.length ?? 0) + (part.manifest.videos?.length ?? 0) + (part.manifest.works?.length ?? 0), 0);
  const storiesById = new Map(); // 【v452 backup・bstress ①】全部のファイルのストーリーをまとめて、最後に1回だけ戻す
  for (const part of inspected.parts) {
    const { manifest, entries } = part;
    const idMap = new Map();
    // 【v452 backup・bstress ③】感想・聖地の印（localStorage）を先に書く（写真・動画を書いている間に、ブラウザが端末へ保存する時間をかせぐ。
    //   前は最後に書いていたので、戻し終わった直後に強制終了されると消えることがあった）
    result.seichiRefsAdded = (result.seichiRefsAdded ?? 0) + mergeSeichiRefs(manifest.seichiRefs);
    result.liveNotesAdded = (result.liveNotesAdded ?? 0) + mergeLiveNotes(manifest.liveNotes); // 【v447 photo3】この端末に無い感想だけ足す
    // 【v452 backup・bstress ②】目次の CRC と中身を照らす。合わなければ null（その1件だけ飛ばす）。CRC の無い読み方（テスト用）は確かめない
    const intact = async (name) => {
      const blob = entries.get(name);
      if (!blob) return { blob: null, broken: false };
      const expected = entries.crcOf?.get(name);
      if (expected === undefined) return { blob, broken: false };
      return (await crc32OfBlob(blob)) === expected ? { blob, broken: false } : { blob: null, broken: true };
    };
    const BROKEN = "ファイルが壊れています（中身が作ったときと違います）。この1件は戻していません";
    for (const photo of manifest.photos ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const main = await intact(`photos/${photo.photoId}.jpg`);
      const blob = main.blob;
      if (!blob) {
        result.failed.push({ name: `写真 ${photo.photoId}`, reason: main.broken ? BROKEN : "ファイルの中にありません" });
        continue;
      }
      const thumbBlob = (await intact(`photos/${photo.photoId}-thumb.jpg`)).blob;
      try {
        const restored = await store.restorePhoto(photo, new Blob([blob], { type: "image/jpeg" }), thumbBlob ? new Blob([thumbBlob], { type: "image/jpeg" }) : null);
        idMap.set(photo.photoId, restored.photoId);
        if (restored.added) result.photosAdded += 1;
      } catch (error) {
        fail(`写真 ${photo.photoId}`, error);
      }
    }
    for (const video of manifest.videos ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const checked = await intact(video.file);
      const blob = checked.blob;
      if (!blob) {
        result.failed.push({ name: video.file, reason: checked.broken ? BROKEN : "ファイルの中にありません" });
        continue;
      }
      try {
        const poster = video.hasPoster ? (await intact(`videos/${video.videoId}-poster.jpg`)).blob : null;
        // 【v452 backup】同じ id が無いときだけ、中身の同じ動画を探す（同じ id があれば今までどおり「すでにある」）
        const hashes = { incoming: "" };
        if (typeof store.getVideo === "function" && !(await store.getVideo(video.videoId))) {
          const same = await findSameVideo(blob, snapshot, hashes);
          if (same) {
            videoIdMap.set(video.videoId, same);
            result.videosSame += 1;
            continue;
          }
        }
        if ((await store.restoreVideo(video, new Blob([blob], { type: safeVideoType(video.type) }), poster ? new Blob([poster], { type: "image/jpeg" }) : null, { contentHash: hashes.incoming })) === "added") result.videosAdded += 1;
      } catch (error) {
        fail(video.file, error);
      }
    }
    for (const rawWork of manifest.works ?? []) {
      step += 1;
      onProgress({ done: step, total: steps });
      const thumbChecked = await intact(`works/${rawWork.workId}-thumb.jpg`);
      const thumb = thumbChecked.blob;
      // 【v452 backup】同じ中身の動画につないだ作品は、この端末の動画の id で戻す
      const work = rawWork?.kind === "video" && videoIdMap.has(rawWork.videoId) ? { ...rawWork, videoId: videoIdMap.get(rawWork.videoId) } : rawWork;
      try {
        // 【v452 backup】同じ写真・動画の「そのまま」の作品が戻す前からあれば、作品は足さずに印を足す（同じ作品 id があれば今までどおり「すでにある」）
        const mappedKey = plainMediaKey({ ...work, photoIds: (work?.photoIds ?? []).map((id) => idMap.get(id) ?? "") });
        const sameWorkId = mappedKey ? snapshot.plainWorkByMedia.get(mappedKey) : null;
        if (sameWorkId && sameWorkId !== work.workId && typeof store.mergeRestoredWorkLinks === "function" && !(await store.getWork(work.workId))) {
          await store.mergeRestoredWorkLinks(sameWorkId, { ...work, photoIds: (work.photoIds ?? []).map((id) => idMap.get(id) ?? "") });
          workIdMap.set(work.workId, sameWorkId);
          result.worksMerged += 1;
          continue;
        }
        const status = await store.restoreWork(work, thumb ? new Blob([thumb], { type: "image/jpeg" }) : null, idMap);
        if (status === "added") result.worksAdded += 1;
        else result.worksSkipped += 1;
        // 【v453 backup2・④】同じ作品がもうあるとき：バックアップの方があとで直した作品なら、新しい方の情報に合わせる（この端末で直した方が新しければ変えない）
        if (status === "exists" && typeof store.applyNewerRestoredWork === "function" && (await store.applyNewerRestoredWork(work, idMap)) === "updated") result.worksUpdated += 1;
        if (status === "skipped") result.failed.push({ name: work.title || work.eventName || work.workId, reason: thumbChecked.broken ? BROKEN : "写真・動画が足りないため戻せませんでした" });
      } catch (error) {
        fail(work.title || work.workId, error);
      }
    }
    for (const album of manifest.albums ?? []) {
      try {
        // 【v452 backup】表紙が「まとめた作品」なら、この端末の作品の id にする
        const cover = album?.coverWorkId && workIdMap.has(album.coverWorkId) ? { ...album, coverWorkId: workIdMap.get(album.coverWorkId) } : album;
        const albumStatus = await store.restoreAlbum(cover);
        if (albumStatus === "added") result.albumsAdded += 1;
        if (albumStatus === "renamed") result.albumsRenamed += 1; // 【v453 backup2・④】
      } catch (error) {
        fail(`アルバム ${album.name}`, error);
      }
    }
    for (const story of manifest.stories ?? []) collectStory(storiesById, story);
  }
  // 【v452 backup・bstress ①】ストーリーは全部のファイルの作品を戻したあとで1回だけ。同じストーリーが前からあれば、並びに足りない作品を足す（今の並びは消さない）
  const workIds = new Set((await store.listWorks()).map((work) => work.workId));
  result.storiesExtended = 0;
  for (const story of storiesById.values()) {
    try {
      // 【v452 backup】ストーリーの中の「まとめた作品」も、この端末の作品の id にする
      const mapped = { ...story, items: story.items.map((item) => (workIdMap.has(item?.workId) ? { ...item, workId: workIdMap.get(item.workId) } : item)) };
      const status = await store.restoreStory(mapped, workIds);
      if (status === "added") result.storiesAdded += 1;
      if (status === "extended") result.storiesExtended += 1;
    } catch (error) {
      fail(`ストーリー ${story.title}`, error);
    }
  }
  return result;
}
