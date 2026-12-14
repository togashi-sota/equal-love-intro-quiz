// 聖地巡礼モードの「自分の写真」を、この端末の中（IndexedDB）に保存するファイル（2026-12-03新設・第2段階）。
// 使うときだけ読み込む（js/seichiPhotoEntry.js の import()）。
//
// 保存するもの（1枚ごと）：
//   { photoId, spotId, visitId（訪問の記録につなぐとき。無ければ null）, date（訪問日 YYYY-MM-DD）, memo（200文字まで）,
//     createdAt・updatedAt（登録・変更した時刻）, width, height, size, type: "image/jpeg",
//     blob（長い辺 2048px までの JPEG。撮影データ〈EXIF・位置情報〉なし）, thumb（長い辺 320px までの JPEG）, thumbWidth, thumbHeight }
// 保存しないもの：位置情報（緯度・経度）、元のファイル名、写真再現で比べた「参考の写真」（本人が選んだ元写真・第三者の写真は自動で保存しない）
//
// 【2026-12-05 v438 自分だけの記録】公開の聖地に無い場所の写真（写真だけの記録・自分だけの聖地）も、同じ保存先に入れる（写真を2つ持たない）。
//   memoryId（js/seichiPersonalStore.js の記録の id）を付け、spotId は null（あとで公開の聖地に関連付けたら、その spotId）。
//   dateFrom：date（撮影日）をどこから決めたか（"photo"＝写真の撮影日時・"saved"＝保存した日・"user"＝本人が直した）。自分だけの記録の写真だけに付く。
//   古い形（spotId がある写真）はそのまま読める。memoryId・dateFrom が無い写真は今までと同じ形のまま（項目を足さない）。
//   ※ v437 までの版は spotId の無い写真を「形が正しくない」として一覧に出さない（消しはしない）。DB の版（PHOTO_DB_VERSION）は上げない
//     （上げると古い版のアプリが DB を開けなくなり、写真が全部見えなくなるため）。
//
// どこへも送らない（Firebase のバックアップとは混ぜない）。訪問の記録（日付・メモ）は js/seichiStore.js が持つ（visitId でつなぐ）。
// IndexedDB が使えない端末（プライベートブラウズの一部など）では、アプリを開いている間だけ覚える（persistent: false。画面で知らせる）。
import { notifySeichiPhotosChanged } from "./seichiPhotoHooks.js";
import { probeBlobStorage, isStorageUnavailable, STORAGE_UNAVAILABLE_TEXT } from "./storageProbe.js";

export const PHOTO_DB_NAME = "equalLoveSeichiPhotos";
export const PHOTO_DB_VERSION = 1;
export const PHOTO_STORE_NAME = "photos";
// 写真が1枚でもあるかの印（詳細を開くたびに写真の仕組みを読み込まないため。js/seichiPhotoEntry.js が読む）
export const PHOTO_PRESENCE_KEY = "equalLoveSeichi.photos.present.v1";
export const PHOTO_MEMO_MAX_LENGTH = 200;
export const PHOTOS_MAX = 3000;

const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RECORD_ID_PATTERN = /^[a-z0-9-]{4,64}$/;
// js/seichiPersonalStore.js の memoryId と同じ決まり（そのファイルを読まずに確かめるため、ここにも書く。テストで同じことを確かめる）
const MEMORY_ID_PATTERN = /^m-[a-z0-9-]{4,60}$/;
export const PHOTO_DATE_FROM = ["photo", "saved", "user"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class SeichiPhotoStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SeichiPhotoStoreError";
    this.code = code; // quota ／ unavailable ／ invalid ／ not-found ／ limit ／ failed
  }
}

export function photoStoreErrorText(error) {
  const code = error?.code;
  if (code === "quota") return "この端末の保存できる容量が足りないため、写真を保存できませんでした。いらない写真を消すか、バックアップを取ってから整理してください。";
  if (code === "limit") return `写真は ${PHOTOS_MAX} 枚まで保存できます。いらない写真を消してから、もう一度お試しください。`;
  if (code === "not-found") return "この写真は見つかりませんでした（ほかの画面で消した可能性があります）。";
  if (code === "invalid") return "写真の情報が正しくないため、保存できませんでした。";
  // 【v438 I-22】環境のために写真を入れられない（プライベートブラウズなど）。もう一度を勧めない
  if (code === "unavailable") return `${STORAGE_UNAVAILABLE_TEXT}撮った写真・選んだ写真は、スマホの写真アプリに残っています（カメラで撮った写真は、撮った画面から保存してください）。`;
  return "写真を保存できませんでした。もう一度お試しください。";
}

const isSpotId = (value) => typeof value === "string" && SPOT_ID_PATTERN.test(value);
const isRecordId = (value) => typeof value === "string" && RECORD_ID_PATTERN.test(value);
export const isPhotoMemoryId = (value) => typeof value === "string" && MEMORY_ID_PATTERN.test(value);
export const isPhotoDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};
const isTime = (value) => Number.isFinite(value) && value > 0;
const isBlob = (value) => typeof Blob !== "undefined" && value instanceof Blob;

export function cleanPhotoMemo(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, PHOTO_MEMO_MAX_LENGTH) : "";
}

export function makePhotoId(now = Date.now(), random = Math.random) {
  return `p-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}

// 写真の情報（画像以外）の形を確かめる。正しくなければ null
// 【v438】公開の聖地の写真（spotId あり）か、自分だけの記録の写真（memoryId あり。spotId は null か関連付けた聖地）のどちらか
export function sanitizePhotoMeta(raw) {
  if (!raw || typeof raw !== "object") return null;
  const memoryId = isPhotoMemoryId(raw.memoryId) ? raw.memoryId : null;
  const spotOk = isSpotId(raw.spotId);
  if (!isRecordId(raw.photoId) || (!spotOk && !memoryId) || !isPhotoDate(raw.date)) return null;
  const toSize = (value) => (Number.isFinite(value) && value > 0 ? Math.round(value) : 0);
  return {
    photoId: raw.photoId,
    spotId: spotOk ? raw.spotId : null,
    // 自分だけの記録の写真だけに付ける（古い形の写真は、今までと同じ項目のまま）
    ...(memoryId ? { memoryId, dateFrom: PHOTO_DATE_FROM.includes(raw.dateFrom) ? raw.dateFrom : "saved" } : {}),
    visitId: isRecordId(raw.visitId) ? raw.visitId : null,
    date: raw.date,
    memo: cleanPhotoMemo(raw.memo),
    createdAt: isTime(raw.createdAt) ? raw.createdAt : 1,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : isTime(raw.createdAt) ? raw.createdAt : 1,
    width: toSize(raw.width),
    height: toSize(raw.height),
    thumbWidth: toSize(raw.thumbWidth),
    thumbHeight: toSize(raw.thumbHeight),
    size: toSize(raw.size),
    type: "image/jpeg",
  };
}

// 容量いっぱいのエラーか（ブラウザで名前が違う）
export function isQuotaError(error) {
  const name = error?.name ?? "";
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || error?.code === 22 || /quota/i.test(String(error?.message ?? ""));
}

// ---- 保存先（IndexedDB ／ メモリー）。どちらも同じ形：getAll・get・put・delete・countBySpot ----

export function createMemoryPhotoBackend() {
  const map = new Map();
  return {
    persistent: false,
    async getAll() {
      return [...map.values()];
    },
    async get(photoId) {
      return map.get(photoId) ?? null;
    },
    async put(record) {
      map.set(record.photoId, record);
    },
    async delete(photoId) {
      map.delete(photoId);
    },
    async countBySpot(spotId) {
      let count = 0;
      map.forEach((record) => {
        if (record.spotId === spotId) count += 1;
      });
      return count;
    },
    async count() {
      return map.size;
    },
  };
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// IndexedDB を開く（失敗したら null）。dbName はテストで別の名前を使うため
export async function openIndexedDbPhotoBackend({ indexedDB = globalThis.indexedDB, dbName = PHOTO_DB_NAME } = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") return null;
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, PHOTO_DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(PHOTO_STORE_NAME)) {
          const store = database.createObjectStore(PHOTO_STORE_NAME, { keyPath: "photoId" });
          store.createIndex("spotId", "spotId", { unique: false });
          store.createIndex("visitId", "visitId", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked"));
    });
  } catch {
    return null; // プライベートブラウズ・保存が許されていない など
  }
  // ほかのタブで版が上がったら閉じる（古い形のまま書かない）
  db.onversionchange = () => db.close();

  const run = (mode, work) =>
    new Promise((resolve, reject) => {
      let result;
      let transaction;
      try {
        transaction = db.transaction(PHOTO_STORE_NAME, mode);
      } catch (error) {
        reject(error);
        return;
      }
      const store = transaction.objectStore(PHOTO_STORE_NAME);
      Promise.resolve(work(store))
        .then((value) => {
          result = value;
        })
        .catch(reject);
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error ?? new Error("abort"));
      // 【v451 photo】要求ごとの失敗（容量不足など）は要求の error に入る（js/photoStudioStore.js と同じ）
      transaction.onerror = (event) => reject(event?.target?.error ?? transaction.error ?? new Error("error"));
    });

  return {
    persistent: true,
    dbName,
    getAll: () => run("readonly", (store) => requestToPromise(store.getAll())),
    get: (photoId) => run("readonly", async (store) => (await requestToPromise(store.get(photoId))) ?? null),
    put: (record) => run("readwrite", (store) => requestToPromise(store.put(record))),
    delete: (photoId) => run("readwrite", (store) => requestToPromise(store.delete(photoId))),
    countBySpot: (spotId) => run("readonly", (store) => requestToPromise(store.index("spotId").count(IDBKeyRange.only(spotId)))),
    count: () => run("readonly", (store) => requestToPromise(store.count())),
    close: () => db.close(),
  };
}

// ---- 写真の記録（保存先の上の決まり） ----

// backend：上の保存先。presenceStorage：「写真がある」の印を書く所（localStorage と同じ形。無くてもよい）
// probeStorage：書き込みに失敗したときに「この環境では写真を入れられないか」を調べる（js/storageProbe.js。端末に残る保存先のときだけ）
export function createSeichiPhotoStore(backend, { now = () => Date.now(), random = Math.random, presenceStorage = null, notify = notifySeichiPhotosChanged, probeStorage = backend?.persistent ? () => probeBlobStorage() : null } = {}) {
  const markPresence = (hasAny) => {
    try {
      if (hasAny) presenceStorage?.setItem(PHOTO_PRESENCE_KEY, "1");
      else presenceStorage?.removeItem(PHOTO_PRESENCE_KEY);
    } catch {
      // 印を書けなくても困らない（詳細の枚数が出ないだけ）
    }
  };

  const wrapWrite = async (work) => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof SeichiPhotoStoreError) throw error;
      if (isQuotaError(error)) throw new SeichiPhotoStoreError("quota", "容量が足りない");
      const probe = probeStorage ? await probeStorage().catch(() => "unknown") : "unknown";
      if (isStorageUnavailable(probe)) throw new SeichiPhotoStoreError("unavailable", `この環境では保存できない（${probe}）`);
      throw new SeichiPhotoStoreError("failed", String(error?.message ?? error));
    }
  };

  // 画像の Blob を確かめて、保存する形にする
  function buildRecord(meta, images) {
    const clean = sanitizePhotoMeta(meta);
    if (!clean || !isBlob(images?.blob) || !isBlob(images?.thumb) || images.blob.size === 0) throw new SeichiPhotoStoreError("invalid", "写真の形が正しくない");
    return {
      ...clean,
      width: images.width ?? clean.width,
      height: images.height ?? clean.height,
      thumbWidth: images.thumbWidth ?? clean.thumbWidth,
      thumbHeight: images.thumbHeight ?? clean.thumbHeight,
      size: images.blob.size,
      blob: images.blob,
      thumb: images.thumb,
    };
  }

  // 保存した写真の一覧（画像の Blob も付く。Blob は必要になるまで中身を読まない）。新しい訪問日の順
  // 【v438】memoryId：その自分だけの記録の写真だけ
  async function list({ spotId = null, memoryId = null } = {}) {
    const all = await backend.getAll();
    return all
      .filter((record) => sanitizePhotoMeta(record) && isBlob(record.blob) && (!spotId || record.spotId === spotId) && (!memoryId || record.memoryId === memoryId))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }

  return {
    persistent: Boolean(backend.persistent),
    list,
    get: (photoId) => backend.get(photoId),
    count: (spotId) => backend.countBySpot(spotId),
    countAll: () => backend.count(),
    // 新しい写真。meta：{ spotId, visitId, date, memo }、images：processPhotoFile の結果。戻り値：保存した写真
    async add(meta, images) {
      return wrapWrite(async () => {
        if ((await backend.count()) >= PHOTOS_MAX) throw new SeichiPhotoStoreError("limit", "写真が多すぎる");
        const time = now();
        const record = buildRecord({ ...meta, photoId: makePhotoId(time, random), createdAt: time, updatedAt: time }, images);
        await backend.put(record);
        markPresence(true);
        notify();
        return record;
      });
    },
    // バックアップから戻すとき：同じ photoId がすでにあれば足さない（上書きしない）。戻り値："added" ／ "skipped"
    async addRestored(meta, images) {
      return wrapWrite(async () => {
        const clean = sanitizePhotoMeta(meta);
        if (!clean) throw new SeichiPhotoStoreError("invalid", "写真の形が正しくない");
        if (await backend.get(clean.photoId)) return "skipped";
        if ((await backend.count()) >= PHOTOS_MAX) throw new SeichiPhotoStoreError("limit", "写真が多すぎる");
        await backend.put(buildRecord(clean, images));
        markPresence(true);
        notify();
        return "added";
      });
    },
    // 日付・メモ・訪問の記録へのつなぎを直す（【v438】自分だけの記録の写真は、日付を直したら dateFrom を "user" に）
    async update(photoId, { date, memo, visitId } = {}) {
      return wrapWrite(async () => {
        const record = await backend.get(photoId);
        if (!record) throw new SeichiPhotoStoreError("not-found", "写真が無い");
        const next = { ...record, updatedAt: now() };
        if (isPhotoDate(date)) {
          if (record.memoryId && date !== record.date) next.dateFrom = "user";
          next.date = date;
        }
        if (typeof memo === "string") next.memo = cleanPhotoMemo(memo);
        if (visitId === null || isRecordId(visitId)) next.visitId = visitId;
        await backend.put(next);
        notify();
        return next;
      });
    },
    // 【v438】自分だけの記録を公開の聖地に関連付けた（外した）とき：その記録の写真の spotId をそろえる（写真は複製しない）。
    // spotId が null のときは外す（その記録の写真だけ。もともと公開の聖地で撮った写真〈memoryId なし〉は変えない）。戻り値：変えた枚数
    async relinkMemory(memoryId, spotId) {
      return wrapWrite(async () => {
        if (!isPhotoMemoryId(memoryId) || (spotId !== null && !isSpotId(spotId))) throw new SeichiPhotoStoreError("invalid", "つなぎ先が正しくない");
        const all = await backend.getAll();
        let changed = 0;
        for (const record of all) {
          if (record.memoryId !== memoryId || record.spotId === spotId) continue;
          await backend.put({ ...record, spotId, visitId: spotId === null ? null : record.visitId, updatedAt: now() });
          changed += 1;
        }
        if (changed > 0) notify();
        return changed;
      });
    },
    // 【v438】自分だけの記録を消して、写真は公開の聖地の写真として残すとき：memoryId を外す（spotId がある写真だけ）。戻り値：変えた枚数
    async detachMemory(memoryId) {
      return wrapWrite(async () => {
        const all = await backend.getAll();
        let changed = 0;
        for (const record of all) {
          if (record.memoryId !== memoryId || !isSpotId(record.spotId)) continue;
          const next = { ...record, updatedAt: now() };
          delete next.memoryId;
          delete next.dateFrom;
          await backend.put(next);
          changed += 1;
        }
        if (changed > 0) notify();
        return changed;
      });
    },
    // 写真を入れ替える（日付・メモ・つなぎはそのまま）
    async replaceImage(photoId, images) {
      return wrapWrite(async () => {
        const record = await backend.get(photoId);
        if (!record) throw new SeichiPhotoStoreError("not-found", "写真が無い");
        const next = buildRecord({ ...record, updatedAt: now() }, images);
        await backend.put(next);
        notify();
        return next;
      });
    },
    async remove(photoId) {
      return wrapWrite(async () => {
        await backend.delete(photoId);
        markPresence((await backend.count()) > 0);
        notify();
        return true;
      });
    },
  };
}

// アプリの中で1つだけ使う写真の記録（IndexedDB。使えなければメモリー）
let sharedPromise = null;
export function getSharedSeichiPhotoStore() {
  if (!sharedPromise) {
    sharedPromise = (async () => {
      let presenceStorage = null;
      try {
        presenceStorage = globalThis.localStorage ?? null;
      } catch {
        presenceStorage = null;
      }
      const backend = (await openIndexedDbPhotoBackend()) ?? createMemoryPhotoBackend();
      return createSeichiPhotoStore(backend, { presenceStorage });
    })();
  }
  return sharedPromise;
}

// この端末の保存の容量の目安（分からなければ null）
export async function estimateStorage(nav = globalThis.navigator) {
  try {
    const estimate = await nav?.storage?.estimate?.();
    if (!estimate || !Number.isFinite(estimate.usage)) return null;
    return { usage: estimate.usage, quota: Number.isFinite(estimate.quota) ? estimate.quota : null };
  } catch {
    return null;
  }
}
