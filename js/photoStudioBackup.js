// 推しフォトスタジオの「バックアップ・復元」（2026-12-03新設・第2段階）。使うときだけ読み込む。
// アプリのバックアップ（Firebase）・聖地巡礼のバックアップ（js/seichiPhotoBackup.js。形は変えていない）とは別のファイル。どこへも送らない。
//
// ファイルの形（ふつうの JSON。1つのファイル。写真は1枚ずつ1行に置き、読むときは1行ずつ読む＝大きなファイルでも一度に全部をメモリーに持たない）：
//   {"format":"equal-love-photo-studio-backup","version":1,"exportedAt":"…","videosIncluded":false,"note":"…","albums":[…],"stories":[…],"photos":[
//   {"photoId":…,"hash":…,"width":…,"height":…,"createdAt":…,"source":…,"data":"（JPEG の base64）","thumb":"（小さな JPEG の base64）"},
//   …
//   ],"works":[
//   {"workId":…,"kind":…,"photoIds":[…],"settings":{…},"title":…,…,"thumb":"（できあがりの小さな JPEG の base64）"},
//   …
//   ]}
// 入るもの：写真（編集用のコピー）・作品（フレームの設定・コラージュの並び・タイトル・メモ・お気に入り・アルバム）・アルバム・ストーリー。
// 入らないもの：動画（大きすぎるため）。動画の作品は［動画を書き出す］で1本ずつ端末に戻す。元の動画は端末の写真アプリに残しておく。
// 復元は「足すだけ」：同じ写真（ハッシュ）・同じ作品（id）・同じアルバム・ストーリーは足さない。今あるものは消さない・上書きしない。
import { blobToBase64, forEachLine } from "./seichiPhotoBackup.js";
import { base64ToBlob } from "./seichiPhotoImage.js";

export const STUDIO_BACKUP_FORMAT = "equal-love-photo-studio-backup";
export const STUDIO_BACKUP_VERSION = 1;
export const STUDIO_BACKUP_NOTE = "動画はこのファイルに入りません。元の動画は端末の写真アプリに残してください。";
const MAX_WHOLE_JSON_BYTES = 80 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

export class StudioBackupError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "StudioBackupError";
    this.code = code; // not-backup ／ version ／ broken ／ too-large
  }
}

export function studioBackupErrorText(error) {
  const code = error?.code;
  if (code === "version") return "このバックアップは新しい版のアプリで作られたため読めません。アプリを新しくしてから試してください。今の作品は変わっていません。";
  if (code === "too-large") return "このファイルは大きすぎるため読み込めませんでした。今の作品は変わっていません。";
  if (code === "not-backup") return "このファイルは、推しフォトスタジオのバックアップではありません（聖地巡礼のバックアップは、聖地巡礼の「バックアップ・復元」から戻せます）。今の作品は変わっていません。";
  if (code === "quota") return "端末の空き容量が足りないため、途中で止めました。戻せた分は残り、今までの作品も変わっていません。";
  return "バックアップを読み込めませんでした（ファイルが壊れている可能性があります）。今の作品は変わっていません。";
}

export function studioBackupFileName(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `equal-love-photo-studio-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`;
}

function withoutBlobs(record) {
  const copy = { ...record };
  delete copy.blob;
  delete copy.thumb;
  delete copy.poster;
  return copy;
}

// バックアップのファイル（Blob）を作る。動画の作品は入れない（数だけ数えて知らせる）
export async function buildStudioBackupBlob(store, { now = new Date(), onProgress = () => {} } = {}) {
  const [photos, works, albums, stories] = await Promise.all([store.listPhotos(), store.listWorks(), store.listAlbums(), store.listStories()]);
  const photoWorks = works.filter((work) => work.kind !== "video");
  const videoWorks = works.length - photoWorks.length;
  const usedPhotoIds = new Set(photoWorks.flatMap((work) => work.photoIds));
  const keptPhotos = photos.filter((photo) => usedPhotoIds.has(photo.photoId));
  const customAlbums = albums.filter((album) => !album.builtIn).map((album) => ({ albumId: album.albumId, name: album.name, order: album.order, createdAt: album.createdAt }));
  const photoWorkIds = new Set(photoWorks.map((work) => work.workId));
  const keptStories = stories.map((story) => ({ ...story, items: story.items.filter((item) => photoWorkIds.has(item.workId)) })).filter((story) => story.items.length > 0);
  const header = {
    format: STUDIO_BACKUP_FORMAT,
    version: STUDIO_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    videosIncluded: false,
    videoWorksNotIncluded: videoWorks,
    note: STUDIO_BACKUP_NOTE,
    albums: customAlbums,
    stories: keptStories,
    photoCount: keptPhotos.length,
    workCount: photoWorks.length,
  };
  const parts = [`${JSON.stringify(header).slice(0, -1)},"photos":[\n`];
  for (let index = 0; index < keptPhotos.length; index += 1) {
    const photo = keptPhotos[index];
    const line = { ...withoutBlobs(photo), data: await blobToBase64(photo.blob), thumb: await blobToBase64(photo.thumb ?? photo.blob) };
    parts.push(`${JSON.stringify(line)}${index < keptPhotos.length - 1 ? "," : ""}\n`);
    onProgress({ step: "photos", done: index + 1, total: keptPhotos.length });
  }
  parts.push(`],"works":[\n`);
  for (let index = 0; index < photoWorks.length; index += 1) {
    const work = photoWorks[index];
    parts.push(`${JSON.stringify({ ...withoutBlobs(work), thumb: await blobToBase64(work.thumb) })}${index < photoWorks.length - 1 ? "," : ""}\n`);
  }
  parts.push("]}\n");
  return { blob: new Blob(parts, { type: "application/json" }), photoCount: keptPhotos.length, workCount: photoWorks.length, videoWorks };
}

function checkHeader(header) {
  if (!header || header.format !== STUDIO_BACKUP_FORMAT) throw new StudioBackupError("not-backup", "形が違う");
  if (Number(header.version) > STUDIO_BACKUP_VERSION) throw new StudioBackupError("version", "新しい版");
}

const toBlob = (base64) => (typeof base64 === "string" && base64.length > 0 && BASE64_PATTERN.test(base64) ? base64ToBlob(base64, "image/jpeg") : null);

// ファイルを読む（1行ずつ）。onPhoto(item)・onWork(item) を1つずつ呼ぶ。戻り値：header
export async function readStudioBackup(file, { onPhoto = async () => {}, onWork = async () => {} } = {}) {
  let header = null;
  let section = "head";
  let lineFormat = true;
  try {
    await forEachLine(file, async (rawLine) => {
      const line = rawLine.trim();
      if (!line) return true;
      if (section === "head") {
        if (!line.endsWith(`"photos":[`)) {
          lineFormat = false;
          return false;
        }
        header = JSON.parse(`${line.slice(0, -`,"photos":[`.length)}}`);
        checkHeader(header);
        section = "photos";
        return true;
      }
      if (line === `],"works":[`) {
        section = "works";
        return true;
      }
      if (line === "]}") {
        section = "end";
        return false;
      }
      const item = JSON.parse(line.endsWith(",") ? line.slice(0, -1) : line);
      if (section === "photos") await onPhoto(item);
      else if (section === "works") await onWork(item);
      return true;
    });
  } catch (error) {
    if (error instanceof StudioBackupError || error?.name === "PhotoStudioStoreError") throw error;
    if (!header) lineFormat = false;
    else throw new StudioBackupError("broken", String(error?.message ?? error));
  }
  if (lineFormat && header) return header;
  // 1行ずつでない形（ほかの道具で整形した など）：丸ごと読む（大きすぎるときは読まない）
  if (file.size > MAX_WHOLE_JSON_BYTES) throw new StudioBackupError("too-large", "大きすぎる");
  let whole;
  try {
    whole = JSON.parse(await file.text());
  } catch {
    throw new StudioBackupError("not-backup", "JSON ではない");
  }
  checkHeader(whole);
  for (const item of whole.photos ?? []) await onPhoto(item);
  for (const item of whole.works ?? []) await onWork(item);
  const copy = { ...whole };
  delete copy.photos;
  delete copy.works;
  return copy;
}

// 復元する（足すだけ）。戻り値：{ photosAdded, photosSkipped, worksAdded, worksSkipped, albumsAdded, storiesAdded, videoWorksNotIncluded }
export async function restoreStudioBackup(file, store, { onProgress = () => {} } = {}) {
  const idMap = new Map();
  const result = { photosAdded: 0, photosSkipped: 0, worksAdded: 0, worksSkipped: 0, albumsAdded: 0, storiesAdded: 0, videoWorksNotIncluded: 0 };
  const quota = (error) => {
    if (error?.code === "quota") throw new StudioBackupError("quota", "容量");
  };
  const header = await readStudioBackup(file, {
    onPhoto: async (item) => {
      const blob = toBlob(item?.data);
      if (!blob) {
        result.photosSkipped += 1;
        return;
      }
      try {
        const restored = await store.restorePhoto(item, blob, toBlob(item.thumb));
        idMap.set(item.photoId, restored.photoId);
        if (restored.added) result.photosAdded += 1;
        else result.photosSkipped += 1;
      } catch (error) {
        quota(error);
        result.photosSkipped += 1;
      }
      onProgress({ ...result });
    },
    onWork: async (item) => {
      try {
        const status = await store.restoreWork(item, toBlob(item?.thumb), idMap);
        if (status === "added") result.worksAdded += 1;
        else result.worksSkipped += 1;
      } catch (error) {
        quota(error);
        result.worksSkipped += 1;
      }
    },
  });
  for (const album of header.albums ?? []) {
    try {
      if ((await store.restoreAlbum(album)) === "added") result.albumsAdded += 1;
    } catch (error) {
      quota(error);
    }
  }
  const workIds = new Set((await store.listWorks()).map((work) => work.workId));
  for (const story of header.stories ?? []) {
    try {
      if ((await store.restoreStory(story, workIds)) === "added") result.storiesAdded += 1;
    } catch (error) {
      quota(error);
    }
  }
  result.videoWorksNotIncluded = Number(header.videoWorksNotIncluded) || 0;
  return result;
}
