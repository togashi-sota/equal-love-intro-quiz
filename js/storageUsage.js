// この端末の保存容量（2026-12-05 v438 新設）。「設定・データ管理」の［この端末の保存容量］を開いたときだけ読む。
// ・navigator.storage.estimate()：ブラウザが見積もる使用量と上限の目安（上限は約束ではない。保存が失敗することはある）
// ・写真・動画・音源などの内訳：各 IndexedDB の中の Blob の大きさを足す（Blob の中身は読まない＝メモリーを使わない）
// ・まだ無いデータベースは作らない（開いたときに「新しく作る」になったら、すぐ取り消す）。何も書かない・消さない
// ・navigator.storage.persist()：利用者が押したときだけ頼む。許可されても、端末の設定でのデータ削除・アプリの削除では消える
//   （Safari 17 から対応。WebKit は「ホーム画面のアプリとして開いているか」などで判断する：https://webkit.org/blog/14403/updates-to-storage-policy/）
// どこへも送らない（写真・動画を Firebase に送らない）。

// 数える場所：［データベース名, 保存場所, 分類, その記録の中の Blob の欄］
export const USAGE_SOURCES = Object.freeze([
  { db: "equalLovePhotoStudio", store: "photos", kind: "studioPhotos", fields: ["blob", "thumb"] },
  { db: "equalLovePhotoStudio", store: "works", kind: "studioPhotos", fields: ["thumb"] },
  { db: "equalLovePhotoStudio", store: "videos", kind: "studioVideos", fields: ["blob", "poster"] },
  { db: "equalLoveSeichiPhotos", store: "photos", kind: "seichiPhotos", fields: ["blob", "thumb"] },
  { db: "equalLoveIntroQuizAudio", store: "audioFiles", kind: "audio", fields: ["blob"] },
]);
export const USAGE_LABELS = Object.freeze({
  studioPhotos: "思い出アルバムの写真・作品",
  studioVideos: "思い出アルバムの動画",
  seichiPhotos: "聖地巡礼の写真",
  audio: "音源",
  other: "そのほか（歌詞・コール・アプリの部品など）",
});

export function formatSize(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(1)}GB`;
  if (value >= 1024 ** 2) return `${(value / 1024 ** 2).toFixed(value >= 100 * 1024 ** 2 ? 0 : 1)}MB`;
  if (value >= 1024) return `${Math.round(value / 1024)}KB`;
  return `${value}B`;
}

// 既にあるデータベースだけを開く（無ければ null。作らない）
function openExisting(idb, name) {
  return new Promise((resolve) => {
    let created = false;
    let request;
    try {
      request = idb.open(name);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      created = true;
      try {
        request.transaction.abort();
      } catch {
        // そのまま
      }
    };
    request.onsuccess = () => {
      if (created) {
        request.result.close();
        resolve(null);
      } else resolve(request.result);
    };
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function sumStore(db, source) {
  return new Promise((resolve) => {
    if (!db.objectStoreNames.contains(source.store)) {
      resolve({ bytes: 0, count: 0 });
      return;
    }
    let bytes = 0;
    let count = 0;
    try {
      const request = db.transaction(source.store, "readonly").objectStore(source.store).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) {
          resolve({ bytes, count });
          return;
        }
        count += 1;
        source.fields.forEach((field) => {
          const value = cursor.value?.[field];
          if (value && typeof value.size === "number") bytes += value.size;
        });
        cursor.continue();
      };
      request.onerror = () => resolve({ bytes, count, error: true });
    } catch {
      resolve({ bytes: 0, count: 0, error: true });
    }
  });
}

// 戻り値：{ supported, usage, quota, free, persisted, persistSupported, parts: { kind: { bytes, count } } }
export async function collectStorageUsage({ nav = globalThis.navigator, idb = globalThis.indexedDB } = {}) {
  const result = { supported: false, usage: null, quota: null, free: null, persisted: null, persistSupported: false, parts: {} };
  try {
    if (typeof nav?.storage?.estimate === "function") {
      const estimate = await nav.storage.estimate();
      if (Number.isFinite(estimate?.usage) && Number.isFinite(estimate?.quota)) {
        result.supported = true;
        result.usage = estimate.usage;
        result.quota = estimate.quota;
        result.free = Math.max(0, estimate.quota - estimate.usage);
      }
    }
  } catch {
    // 見積もれない
  }
  try {
    if (typeof nav?.storage?.persisted === "function") {
      result.persistSupported = typeof nav.storage.persist === "function";
      result.persisted = await nav.storage.persisted();
    }
  } catch {
    result.persisted = null;
  }
  if (idb && typeof idb.open === "function") {
    const opened = new Map();
    for (const source of USAGE_SOURCES) {
      if (!opened.has(source.db)) opened.set(source.db, await openExisting(idb, source.db));
      const db = opened.get(source.db);
      const part = result.parts[source.kind] ?? (result.parts[source.kind] = { bytes: 0, count: 0 });
      if (!db) continue;
      const sum = await sumStore(db, source);
      part.bytes += sum.bytes;
      // 作品の縮小画像は写真の数に足さない（数は写真・動画・曲の数）
      if (source.store !== "works") part.count += sum.count;
    }
    opened.forEach((db) => db?.close());
  }
  return result;
}

// 画面に出す行（数えた事実だけ。「消えません」と言い切らない）
export function describeStorageUsage(usage) {
  const lines = [];
  if (usage.supported) {
    lines.push({ key: "total", text: `使っている量：約 ${formatSize(usage.usage)}（ブラウザの見積もり）` });
    lines.push({ key: "free", text: `このアプリがまだ使える量の目安：約 ${formatSize(usage.free)}（目安です。端末の空きが少ないと、これより前に保存できなくなることがあります）` });
  } else {
    lines.push({ key: "total", text: "この端末のブラウザでは、使っている量を見積もれません（保存はふつうにできます）。" });
  }
  let counted = 0;
  ["studioPhotos", "studioVideos", "seichiPhotos", "audio"].forEach((kind) => {
    const part = usage.parts[kind];
    if (!part) return;
    counted += part.bytes;
    const unit = kind === "audio" ? "曲" : kind === "studioVideos" ? "本" : "枚";
    lines.push({ key: kind, text: part.bytes > 0 ? `${USAGE_LABELS[kind]}：${formatSize(part.bytes)}${part.count ? `（${part.count}${unit}）` : ""}` : `${USAGE_LABELS[kind]}：なし` });
  });
  if (usage.supported && usage.usage > counted) lines.push({ key: "other", text: `${USAGE_LABELS.other}：約 ${formatSize(usage.usage - counted)}` });
  return lines;
}

export function persistenceText(usage) {
  if (!usage.persistSupported || usage.persisted === null) return "この端末のブラウザは「データを消さないように頼む」機能に対応していません。大事な写真・動画はバックアップでファイルにしてください。";
  if (usage.persisted) return "データの保護：有効（空き容量が少ないときに、ブラウザが自動で消しにくくなっています）。ただし、端末の設定でサイトのデータを消したとき・アプリを消したときは消えます。";
  return "データの保護：まだです（空き容量が少ないとき、ブラウザが自動で消すことがあります）。下のボタンで頼めますが、許可するかはブラウザが決めます。";
}
