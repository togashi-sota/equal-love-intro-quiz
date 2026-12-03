// 推しフォトスタジオの「保存」を担当するファイル（2026-12-03新設）。開いたときだけ読み込む。
//
// 保存先：この端末の IndexedDB（データベースの名前 equalLovePhotoStudio）。Firebase・外部のサーバーには送らない。
// 聖地巡礼の写真（equalLoveSeichiPhotos）とは別のデータベース。聖地巡礼の写真は読むだけで、書き換えない。
//
// 分けて持つもの：
//   photos … 写真そのもの（編集に使う、長い辺 2048px までに縮めた JPEG と一覧用の小さな JPEG。撮影データなし）。
//            同じ写真は二重に保存しない（元のファイルの中身のハッシュ〈SHA-256〉で見分ける）
//   works  … 作品（フレームの設定・使う写真の id・できあがりの縮小画像・タイトル・イベント名・日付・メモ・お気に入り・アルバム）
//   albums … 利用者が作ったアルバム（初めからある5つ〈ライブ・イベント・グッズ・聖地巡礼・その他〉は、ここに無くても出す）
// 元の写真（端末の写真アプリ）は変えない・消さない。作品を消したとき、どの作品にも使われなくなった写真だけを消す。
// 容量が足りないとき：書き込みは1つのまとまり（トランザクション）なので途中までは残らない。今あるものは消さない。
// navigator.storage.persist() は呼ばない（聖地巡礼の写真と同じ扱い）。
import { sanitizeFrameSettings } from "./photoFrameModel.js";

export const STUDIO_DB_NAME = "equalLovePhotoStudio";
export const STUDIO_DB_VERSION = 1;
export const STUDIO_STORES = ["photos", "works", "albums"];
export const WORK_TITLE_MAX = 40;
export const WORK_EVENT_MAX = 60;
export const WORK_MEMO_MAX = 400;
export const ALBUM_NAME_MAX = 20;
export const WORKS_MAX = 3000;

export const DEFAULT_ALBUMS = Object.freeze([
  { albumId: "live", name: "ライブ" },
  { albumId: "event", name: "イベント" },
  { albumId: "goods", name: "グッズ" },
  { albumId: "seichi", name: "聖地巡礼" },
  { albumId: "other", name: "その他" },
]);

const ID_PATTERN = /^[a-z0-9-]{2,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class PhotoStudioStoreError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "PhotoStudioStoreError";
    this.code = code;
  }
}

export function studioStoreErrorText(error) {
  const code = error?.code ?? "";
  if (code === "quota") return "端末の空き容量が足りないため、保存できませんでした。今までの作品はそのまま残っています。いらない作品を消すか、バックアップを書き出してから試してください。";
  if (code === "full") return `作品が多すぎるため保存できませんでした（${WORKS_MAX}件まで）。`;
  if (code === "not-found") return "この作品は見つかりませんでした（ほかの画面で消した可能性があります）。";
  if (code === "unavailable") return "この端末のブラウザでは、アルバムに保存できません（プライベートブラウズなど）。";
  return "保存できませんでした。もう一度試してください。";
}

export function isQuotaError(error) {
  const name = error?.name ?? "";
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || error?.code === 22 || /quota/i.test(String(error?.message ?? ""));
}

export function makeStudioId(prefix, now = Date.now(), random = Math.random) {
  return `${prefix}-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

const isBlob = (value) => typeof Blob === "function" && value instanceof Blob;
const isTime = (value) => Number.isFinite(value) && value > 0;
const toSize = (value) => (Number.isFinite(value) && value > 0 ? Math.round(value) : 0);

// ---- 中身のハッシュ（同じ写真を二重に保存しないため） ----
export async function hashBlob(blob) {
  const buffer = await blob.arrayBuffer();
  try {
    if (globalThis.crypto?.subtle?.digest) {
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      return `s-${[...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    }
  } catch {
    // 安全な接続でないなど：下の簡単なハッシュ
  }
  const bytes = new Uint8Array(buffer);
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < bytes.length; i += 1) {
    a = Math.imul(a ^ bytes[i], 0x01000193) >>> 0;
    b = Math.imul(b ^ bytes[bytes.length - 1 - i], 0x85ebca6b) >>> 0;
  }
  return `f-${bytes.length.toString(36)}-${a.toString(16)}-${b.toString(16)}`;
}

// ---- 作品・写真の形を確かめる（ファイルから読んだもの・古い版のものも、この形にそろえる） ----
export function sanitizeWorkMeta(raw) {
  if (!raw || typeof raw !== "object" || !ID_PATTERN.test(raw.workId ?? "")) return null;
  const photoIds = Array.isArray(raw.photoIds) ? raw.photoIds.filter((id) => typeof id === "string" && ID_PATTERN.test(id)).slice(0, 4) : [];
  if (photoIds.length === 0) return null;
  return {
    workId: raw.workId,
    kind: raw.kind === "collage" ? "collage" : "frame",
    photoIds,
    settings: sanitizeFrameSettings(raw.settings),
    title: cleanText(raw.title, WORK_TITLE_MAX),
    eventName: cleanText(raw.eventName, WORK_EVENT_MAX),
    date: typeof raw.date === "string" && DATE_PATTERN.test(raw.date) ? raw.date : "",
    memo: cleanText(raw.memo, WORK_MEMO_MAX),
    favorite: raw.favorite === true,
    albumId: typeof raw.albumId === "string" && ID_PATTERN.test(raw.albumId) ? raw.albumId : "other",
    seichiSpotId: typeof raw.seichiSpotId === "string" && /^[a-z0-9-]{1,80}$/.test(raw.seichiSpotId) ? raw.seichiSpotId : "",
    createdAt: isTime(raw.createdAt) ? raw.createdAt : 1,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : isTime(raw.createdAt) ? raw.createdAt : 1,
    thumbWidth: toSize(raw.thumbWidth),
    thumbHeight: toSize(raw.thumbHeight),
  };
}

export function sanitizePhotoRecordMeta(raw) {
  if (!raw || typeof raw !== "object" || !ID_PATTERN.test(raw.photoId ?? "") || typeof raw.hash !== "string" || !/^[a-z]-[0-9a-z-]{4,80}$/.test(raw.hash)) return null;
  return {
    photoId: raw.photoId,
    hash: raw.hash,
    width: toSize(raw.width),
    height: toSize(raw.height),
    thumbWidth: toSize(raw.thumbWidth),
    thumbHeight: toSize(raw.thumbHeight),
    size: toSize(raw.size),
    source: raw.source === "seichi" ? "seichi" : "device",
    createdAt: isTime(raw.createdAt) ? raw.createdAt : 1,
    type: "image/jpeg",
  };
}

// ---- 保存先（メモリー ／ IndexedDB）。同じ形：get・getAll・getByIndex・write（まとめて書く・消す） ----

// failWrites：テスト用。次の書き込みを「容量不足」で失敗させる回数
export function createMemoryStudioBackend() {
  const stores = Object.fromEntries(STUDIO_STORES.map((name) => [name, new Map()]));
  const keyOf = { photos: "photoId", works: "workId", albums: "albumId" };
  return {
    persistent: false,
    failWrites: 0,
    async get(store, key) {
      return stores[store].get(key) ?? null;
    },
    async getAll(store) {
      return [...stores[store].values()];
    },
    async getByIndex(store, index, value) {
      return [...stores[store].values()].filter((record) => record[index] === value);
    },
    // ops：[{ store, put: record } ／ { store, delete: key }]。全部か、何もしないか
    async write(ops) {
      if (this.failWrites > 0) {
        this.failWrites -= 1;
        const error = new Error("quota");
        error.name = "QuotaExceededError";
        throw error;
      }
      ops.forEach((op) => {
        if (op.put) stores[op.store].set(op.put[keyOf[op.store]], op.put);
        else stores[op.store].delete(op.delete);
      });
    },
  };
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openIndexedDbStudioBackend({ indexedDB = globalThis.indexedDB, dbName = STUDIO_DB_NAME } = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") return null;
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, STUDIO_DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("photos")) database.createObjectStore("photos", { keyPath: "photoId" }).createIndex("hash", "hash", { unique: false });
        if (!database.objectStoreNames.contains("works")) database.createObjectStore("works", { keyPath: "workId" });
        if (!database.objectStoreNames.contains("albums")) database.createObjectStore("albums", { keyPath: "albumId" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked"));
    });
  } catch {
    return null;
  }
  db.onversionchange = () => db.close();
  const read = (store, work) =>
    new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction(store, "readonly");
        Promise.resolve(work(transaction.objectStore(store))).then(resolve, reject);
      } catch (error) {
        reject(error);
      }
    });
  return {
    persistent: true,
    dbName,
    get: (store, key) => read(store, async (objectStore) => (await requestToPromise(objectStore.get(key))) ?? null),
    getAll: (store) => read(store, (objectStore) => requestToPromise(objectStore.getAll())),
    getByIndex: (store, index, value) => read(store, (objectStore) => requestToPromise(objectStore.index(index).getAll(IDBKeyRange.only(value)))),
    write: (ops) =>
      new Promise((resolve, reject) => {
        let transaction;
        try {
          transaction = db.transaction([...new Set(ops.map((op) => op.store))], "readwrite");
          ops.forEach((op) => {
            const objectStore = transaction.objectStore(op.store);
            if (op.put) objectStore.put(op.put);
            else objectStore.delete(op.delete);
          });
        } catch (error) {
          try {
            transaction?.abort();
          } catch {
            // すでに終わっている
          }
          reject(error);
          return;
        }
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error ?? new Error("abort"));
        transaction.onerror = () => reject(transaction.error ?? new Error("error"));
      }),
    close: () => db.close(),
  };
}

// ---- 保存の決まり ----
export function createPhotoStudioStore(backend, { now = () => Date.now(), random = Math.random } = {}) {
  const write = async (ops) => {
    try {
      await backend.write(ops);
    } catch (error) {
      if (isQuotaError(error)) throw new PhotoStudioStoreError("quota", "容量が足りない");
      throw new PhotoStudioStoreError("write", String(error?.message ?? error));
    }
  };

  // 写真の記録を作る（まだ書かない）。同じハッシュの写真があれば、それを使う
  async function preparePhoto(images) {
    if (!isBlob(images?.blob) || !isBlob(images?.thumb) || images.blob.size === 0) throw new PhotoStudioStoreError("invalid", "写真の形が正しくない");
    const hash = images.hash || (await hashBlob(images.blob));
    const same = (await backend.getByIndex("photos", "hash", hash))[0];
    if (same) return { record: same, isNew: false };
    const record = {
      photoId: makeStudioId("ph", now(), random),
      hash,
      blob: images.blob,
      thumb: images.thumb,
      width: toSize(images.width),
      height: toSize(images.height),
      thumbWidth: toSize(images.thumbWidth),
      thumbHeight: toSize(images.thumbHeight),
      size: images.blob.size,
      source: images.source === "seichi" ? "seichi" : "device",
      createdAt: now(),
      type: "image/jpeg",
    };
    return { record, isNew: true };
  }

  function buildWork(base, fields, time) {
    const meta = sanitizeWorkMeta({ ...base, ...fields, updatedAt: time });
    if (!meta) throw new PhotoStudioStoreError("invalid", "作品の形が正しくない");
    return meta;
  }

  const store = {
    persistent: Boolean(backend.persistent),

    async getPhoto(photoId) {
      return backend.get("photos", photoId);
    },
    async listPhotos() {
      return backend.getAll("photos");
    },
    async findPhotoByHash(hash) {
      return (await backend.getByIndex("photos", "hash", hash))[0] ?? null;
    },
    async getWork(workId) {
      return backend.get("works", workId);
    },
    // 新しい順
    async listWorks() {
      const works = await backend.getAll("works");
      return works.sort((a, b) => b.updatedAt - a.updatedAt || (a.workId < b.workId ? 1 : -1));
    },

    // 新しい作品を保存する。photos：[{ blob, thumb, width, height, thumbWidth, thumbHeight, hash?, source? }]（使う順）。
    // render：{ thumb（できあがりの縮小画像 Blob）, thumbWidth, thumbHeight }。戻り値：{ work, reusedPhotos（同じ写真を使い回した数） }
    async addWork(fields, photos, render) {
      const works = await backend.getAll("works");
      if (works.length >= WORKS_MAX) throw new PhotoStudioStoreError("full", "多すぎる");
      if (!isBlob(render?.thumb)) throw new PhotoStudioStoreError("invalid", "縮小画像が無い");
      const prepared = [];
      for (const images of photos) prepared.push(await preparePhoto(images));
      const time = now();
      const work = buildWork(
        { workId: makeStudioId("w", time, random), createdAt: time, photoIds: prepared.map((item) => item.record.photoId), thumbWidth: render.thumbWidth, thumbHeight: render.thumbHeight },
        fields,
        time,
      );
      const ops = prepared.filter((item) => item.isNew).map((item) => ({ store: "photos", put: item.record }));
      ops.push({ store: "works", put: { ...work, thumb: render.thumb } });
      await write(ops);
      return { work: { ...work, thumb: render.thumb }, reusedPhotos: prepared.filter((item) => !item.isNew).length };
    },

    // 作品の情報（タイトル・メモ・お気に入り・アルバム）や、フレームの設定を変える。写真そのものは変えない
    async updateWork(workId, fields = {}, render = null) {
      const current = await backend.get("works", workId);
      if (!current) throw new PhotoStudioStoreError("not-found", "見つからない");
      const allowed = {};
      ["title", "eventName", "date", "memo", "favorite", "albumId", "settings", "seichiSpotId"].forEach((key) => {
        if (key in fields) allowed[key] = fields[key];
      });
      const time = Math.max(now(), (current.updatedAt ?? 0) + 1);
      const meta = buildWork(current, { ...allowed, thumbWidth: render?.thumbWidth ?? current.thumbWidth, thumbHeight: render?.thumbHeight ?? current.thumbHeight }, time);
      const record = { ...meta, thumb: isBlob(render?.thumb) ? render.thumb : current.thumb };
      await write([{ store: "works", put: record }]);
      return record;
    },

    // 作品を消す。どの作品にも使われなくなった写真も消す（ほかの作品が使っている写真は残す）
    async removeWork(workId) {
      const current = await backend.get("works", workId);
      if (!current) return { removed: false, photosRemoved: 0 };
      const others = (await backend.getAll("works")).filter((work) => work.workId !== workId);
      const stillUsed = new Set(others.flatMap((work) => work.photoIds));
      const orphan = current.photoIds.filter((id) => !stillUsed.has(id));
      await write([{ store: "works", delete: workId }, ...orphan.map((id) => ({ store: "photos", delete: id }))]);
      return { removed: true, photosRemoved: orphan.length };
    },

    // ---- アルバム ----
    async listAlbums() {
      const stored = await backend.getAll("albums");
      const byId = new Map(stored.map((album) => [album.albumId, album]));
      const defaults = DEFAULT_ALBUMS.map((album, index) => ({ ...album, order: index, builtIn: true, ...(byId.get(album.albumId) ?? {}) })).filter((album) => !album.hidden);
      const custom = stored.filter((album) => !DEFAULT_ALBUMS.some((item) => item.albumId === album.albumId) && !album.hidden).map((album) => ({ ...album, builtIn: false }));
      return [...defaults, ...custom.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))];
    },
    async addAlbum(name) {
      const clean = cleanText(name, ALBUM_NAME_MAX);
      if (!clean) throw new PhotoStudioStoreError("invalid", "名前が空");
      const album = { albumId: makeStudioId("a", now(), random), name: clean, order: now(), createdAt: now() };
      await write([{ store: "albums", put: album }]);
      return album;
    },
    async renameAlbum(albumId, name) {
      const clean = cleanText(name, ALBUM_NAME_MAX);
      if (!clean) throw new PhotoStudioStoreError("invalid", "名前が空");
      const current = (await backend.get("albums", albumId)) ?? DEFAULT_ALBUMS.find((album) => album.albumId === albumId);
      if (!current) throw new PhotoStudioStoreError("not-found", "見つからない");
      await write([{ store: "albums", put: { ...current, albumId, name: clean } }]);
    },
  };
  return store;
}

let sharedStorePromise = null;
// アプリの中で1つだけ使う保存先。IndexedDB が使えなければ、アプリを開いている間だけ覚える（persistent: false）
export function getSharedPhotoStudioStore() {
  if (!sharedStorePromise) {
    sharedStorePromise = openIndexedDbStudioBackend()
      .then((backend) => createPhotoStudioStore(backend ?? createMemoryStudioBackend()))
      .catch(() => createPhotoStudioStore(createMemoryStudioBackend()));
  }
  return sharedStorePromise;
}
