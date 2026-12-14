// 写真をこの端末（IndexedDB）に保存できる環境かを確かめる共通の部品（2026-12-06 v438 新設）。
//
// なぜ要るか：iPhone の Safari のプライベートブラウズなど一部の環境では、IndexedDB は開けるのに、
// 写真（Blob）を入れるところだけが失敗する（WebKit の一時的な環境。Playwright の WebKit で再現：文字・ArrayBuffer は入る・Blob と File だけ失敗）。
// そのときに「もう一度試してください」と出すと、何度押しても同じ失敗になる。
// そこで、保存に失敗したときだけ、写真とは別の小さなデータベースに 1バイトの Blob を入れてみて、
// 「この画面では保存できない（環境のため）」か「たまたま失敗した（もう一度で入るかもしれない）」かを分ける。
//
// ・調べるのは保存に失敗したときだけ（ふだんの保存を遅くしない）。結果はアプリを開いている間だけ覚える
// ・調べるためのデータベース（equalLoveStorageProbe）は、調べ終わったら消す。利用者の写真・作品のデータベースには触らない
// ・外へは何も送らない

export const PROBE_DB_NAME = "equalLoveStorageProbe";
const PROBE_TIMEOUT_MS = 4000;

let cached = null;

// 結果："ok"（写真を入れられる）／"no-blob"（IndexedDB はあるが写真を入れられない）／"no-idb"（IndexedDB が使えない）／"unknown"（時間切れなど。分からないときは環境のせいにしない）
export function probeBlobStorage({ indexedDB = globalThis.indexedDB, fresh = false, timeoutMs = PROBE_TIMEOUT_MS } = {}) {
  if (!fresh && cached) return cached;
  const run = runProbe(indexedDB, timeoutMs);
  if (!fresh) cached = run;
  return run;
}

export function resetBlobStorageProbeForTest() {
  cached = null;
}

async function runProbe(indexedDB, timeoutMs) {
  if (!indexedDB || typeof indexedDB.open !== "function") return "no-idb";
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve("unknown"), timeoutMs);
  });
  try {
    return await Promise.race([tryBlobWrite(indexedDB), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function tryBlobWrite(indexedDB) {
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(PROBE_DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("s");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked"));
    });
  } catch {
    return "no-idb";
  }
  try {
    const blobOk = await putAndDelete(db, typeof Blob === "function" ? new Blob([new Uint8Array([1])], { type: "image/jpeg" }) : null);
    if (blobOk) return "ok";
    // 写真は入らないが、文字なら入る＝写真（Blob）だけが入らない環境
    return (await putAndDelete(db, "probe")) ? "no-blob" : "no-idb";
  } finally {
    try {
      db.close();
    } catch {
      // 閉じられなくても困らない
    }
    await deleteProbeDatabase(indexedDB);
  }
}

// 調べたデータベースを消し終わるまで待つ（最大1秒。消せなくても困らない：中身は空）
function deleteProbeDatabase(indexedDB) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 1000);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    try {
      const request = indexedDB.deleteDatabase?.(PROBE_DB_NAME);
      if (!request) return done();
      request.onsuccess = done;
      request.onerror = done;
      request.onblocked = done;
    } catch {
      done();
    }
  });
}

function putAndDelete(db, value) {
  return new Promise((resolve) => {
    if (value === null) {
      resolve(false);
      return;
    }
    try {
      const transaction = db.transaction("s", "readwrite");
      const store = transaction.objectStore("s");
      store.put(value, "probe");
      store.delete("probe");
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => resolve(false);
      transaction.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

// 環境のために保存できないと分かったか（"unknown" は分からない＝環境のせいにしない）
export const isStorageUnavailable = (result) => result === "no-blob" || result === "no-idb";

// 画面に出す短い説明（どの画面でも同じ言い方にする）
export const STORAGE_UNAVAILABLE_TEXT = "この画面（プライベートブラウズなど）では、アプリの中に写真を保存できません。何度押しても同じです。";

// 【v451 photo】容量不足（端末の空きが足りない）の失敗か。ブラウザごとに名前・番号が違う
// （QuotaExceededError：Chrome・Safari、NS_ERROR_DOM_QUOTA_REACHED：古い Firefox、番号 22：古い形）
// （error.error.name：要求・まとまりのイベントを包んだ形でも見分ける。unifiedPackImport.js の前の見分け方と同じ）
export function isQuotaExceededError(error) {
  if (!error) return false;
  const name = error.name ?? error.error?.name ?? "";
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || error?.code === 22 || /quota/i.test(String(error?.message ?? ""));
}
// 容量不足のときに利用者へ出す文（保存できた分は残る・壊れたデータは残らない＝1件ずつ全部か何もしないかで書く）
export const STORAGE_FULL_TEXT = "端末の空き容量が足りないため保存できませんでした（保存できた分はそのまま残っています。空きを作ってから、もう一度読み込んでください）";
