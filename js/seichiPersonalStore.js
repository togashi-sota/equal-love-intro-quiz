// 聖地巡礼モードの「自分だけの記録」（写真だけの記録・自分だけの聖地）を、この端末の中だけに持つファイル（2026-12-05 v438 新設）。
//
// 【なぜ別のキーか】
// 公開の聖地の記録（行きたい・行った・ルート）は js/seichiStore.js の "equalLoveSeichi.v1" が持つ。
// そこに項目を足すと、古い版のアプリ（v437 など）が読み直して保存したときに、知らない項目を捨ててしまう（形を確かめて作り直すため）。
// そこで、自分だけの記録は別のキー "equalLoveSeichi.personal.v1" に置く（古い版は読まない・消さない）。
//
// 【守ること】
// ・この端末の中（localStorage）だけ。Firebase・外部のサーバーへは送らない（このファイルは通信しない）。
// ・公開の聖地のデータ（js/data/seichiSpots.js）とは混ぜない。公開の聖地の件数・地図・質問AI の答えには入れない。
// ・必須の入力はない（名前が無ければ画面で「名前未設定の思い出」と出す）。
// ・地図上の位置は、本人が［今いる場所にする］［地図で決める］を押したときだけ持つ。写真の位置情報（GPS）は読まない。
// ・写真そのものは持たない。写真は聖地巡礼の写真の保存（js/seichiPhotoStore.js の IndexedDB）に、memoryId を付けて入れる（同じ写真を2つ持たない）。
//
// 記録の形（1件）：
//   { memoryId: "m-…", kind: "photo"（写真だけの記録）| "place"（自分だけの聖地）,
//     name: "場所の名前（空なら名前未設定）", visitDate: "YYYY-MM-DD" | null（訪問日。本人が決めたときだけ）,
//     songIds: [曲の id], memberIds: [メンバーの id], workTitle: "番組・MV・イベント（自由な文字）", memo: "メモ",
//     favorite: true | false, location: { lat, lng, how: "current" | "map", setAt } | null,
//     linkedSpotId: 公開の聖地の spotId | null（あとから「この場所だった」と関連付けたとき）, createdAt, updatedAt }
export const PERSONAL_STORAGE_KEY = "equalLoveSeichi.personal.v1";
export const PERSONAL_STATE_VERSION = 1;
export const MEMORY_NAME_MAX = 40;
export const MEMORY_MEMO_MAX = 500;
export const MEMORY_WORK_MAX = 80;
export const MEMORY_SONGS_MAX = 10;
export const MEMORY_MEMBERS_MAX = 12;
export const MEMORIES_MAX = 1000;
export const UNNAMED_MEMORY_NAME = "名前未設定の思い出";
export const MEMORY_KINDS = ["photo", "place"];
// 画面の札（マイ巡礼・写真の画面で同じ言葉を使う）
export const MEMORY_KIND_LABELS = { photo: "写真だけの記録", place: "自分だけの聖地" };

const MEMORY_ID_PATTERN = /^m-[a-z0-9-]{4,60}$/;
const SPOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATA_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isMemoryId = (value) => typeof value === "string" && MEMORY_ID_PATTERN.test(value);
const isSpotId = (value) => typeof value === "string" && SPOT_ID_PATTERN.test(value);
const isDataId = (value) => typeof value === "string" && DATA_ID_PATTERN.test(value);
const isTime = (value) => Number.isFinite(value) && value > 0;
export const isMemoryDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "";
}

function cleanIds(list, max) {
  return [...new Set((Array.isArray(list) ? list : []).filter(isDataId))].slice(0, max);
}

// 地図上の位置（本人が決めたときだけ）。おかしな値は null。小数 5 桁（約 1m）に丸める
export function sanitizeLocation(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null; // 位置が取れなかったときの 0,0 を位置として扱わない
  const round = (value) => Math.round(value * 1e5) / 1e5;
  return { lat: round(lat), lng: round(lng), how: raw.how === "current" ? "current" : "map", setAt: isTime(raw.setAt) ? raw.setAt : 1 };
}

// 1件の形を確かめる。正しくなければ null
export function sanitizeMemory(raw) {
  if (!raw || typeof raw !== "object" || !isMemoryId(raw.memoryId)) return null;
  const createdAt = isTime(raw.createdAt) ? raw.createdAt : 1;
  return {
    memoryId: raw.memoryId,
    kind: raw.kind === "place" ? "place" : "photo",
    name: cleanText(typeof raw.name === "string" ? raw.name.trim() : "", MEMORY_NAME_MAX).trim(),
    visitDate: isMemoryDate(raw.visitDate) ? raw.visitDate : null,
    songIds: cleanIds(raw.songIds, MEMORY_SONGS_MAX),
    memberIds: cleanIds(raw.memberIds, MEMORY_MEMBERS_MAX),
    workTitle: cleanText(typeof raw.workTitle === "string" ? raw.workTitle.trim() : "", MEMORY_WORK_MAX).trim(),
    memo: cleanText(raw.memo, MEMORY_MEMO_MAX),
    favorite: raw.favorite === true,
    location: sanitizeLocation(raw.location),
    linkedSpotId: isSpotId(raw.linkedSpotId) ? raw.linkedSpotId : null,
    createdAt,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : createdAt,
  };
}

export function emptyPersonalState() {
  return { version: PERSONAL_STATE_VERSION, memories: [] };
}

// 全体の形を確かめる（JSON の文字・オブジェクトのどちらでも）。壊れた記録は捨てる・同じ id は最初の1件だけ
export function sanitizePersonalState(raw) {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return emptyPersonalState();
    }
  }
  const state = emptyPersonalState();
  if (!value || typeof value !== "object") return state;
  const seen = new Set();
  (Array.isArray(value.memories) ? value.memories : []).forEach((item) => {
    const memory = sanitizeMemory(item);
    if (!memory || seen.has(memory.memoryId)) return;
    seen.add(memory.memoryId);
    state.memories.push(memory);
  });
  state.memories = state.memories.slice(0, MEMORIES_MAX);
  return state;
}

// バックアップから戻すとき：同じ memoryId は今の端末の方を残す（上書きしない）。戻り値 { state, added, skipped }
export function mergePersonalStates(current, incoming) {
  const base = sanitizePersonalState(current);
  const add = sanitizePersonalState(incoming);
  const ids = new Set(base.memories.map((memory) => memory.memoryId));
  let added = 0;
  let skipped = 0;
  add.memories.forEach((memory) => {
    if (ids.has(memory.memoryId) || base.memories.length >= MEMORIES_MAX) skipped += 1;
    else {
      base.memories.push(memory);
      ids.add(memory.memoryId);
      added += 1;
    }
  });
  return { state: sanitizePersonalState(base), added, skipped };
}

// 画面に出す名前（空なら「名前未設定の思い出」）
export function memoryDisplayName(memory) {
  return memory?.name ? memory.name : UNNAMED_MEMORY_NAME;
}

// その記録の「日」（同じ日にまとめるとき）：訪問日 → 無ければ登録した日（日本時間）
export function memoryDay(memory) {
  if (memory?.visitDate) return memory.visitDate;
  const time = isTime(memory?.createdAt) ? memory.createdAt : Date.now();
  return new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function makeMemoryId(now = Date.now(), random = Math.random) {
  return `m-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}

// storage：localStorage と同じ形（getItem・setItem）。テストではにせものを渡す
export function createPersonalStore(storage = null, { now = () => Date.now(), random = Math.random } = {}) {
  let state = emptyPersonalState();
  let lastSaveOk = true;
  const listeners = new Set();

  function load() {
    try {
      state = sanitizePersonalState(storage?.getItem(PERSONAL_STORAGE_KEY) ?? null);
    } catch {
      state = emptyPersonalState();
    }
  }

  function save() {
    try {
      storage?.setItem(PERSONAL_STORAGE_KEY, JSON.stringify(state));
      lastSaveOk = Boolean(storage);
    } catch {
      lastSaveOk = false; // 容量がいっぱい・プライベートモードなど（画面で「保存できませんでした」と出す）
    }
    listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error("[聖地巡礼] 自分だけの記録の知らせでエラー", error);
      }
    });
    return lastSaveOk;
  }

  load();

  const find = (memoryId) => state.memories.find((memory) => memory.memoryId === memoryId) ?? null;
  const copy = (memory) => (memory ? sanitizeMemory(memory) : null);

  // 変更を1件に当てる（形を確かめ直す。memoryId・createdAt は変えない）
  function patch(memoryId, changes) {
    const index = state.memories.findIndex((memory) => memory.memoryId === memoryId);
    if (index < 0) return null;
    const current = state.memories[index];
    const next = sanitizeMemory({ ...current, ...changes, memoryId: current.memoryId, createdAt: current.createdAt, updatedAt: Math.max(now(), current.updatedAt + 1) });
    if (!next) return null;
    const before = state.memories[index];
    state.memories[index] = next;
    if (!save()) {
      state.memories[index] = before; // 保存できなければ、画面の記録も前のまま（成功に見せない）
      return null;
    }
    return copy(next);
  }

  return {
    reload: load,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    lastSaveOk: () => lastSaveOk,
    snapshot: () => sanitizePersonalState(state),
    count: () => state.memories.length,
    get: (memoryId) => copy(find(memoryId)),
    // 新しい日の順（訪問日、無ければ登録した日）。kind：photo ／ place で絞る。favorite：お気に入りだけ
    list({ kind = null, favorite = false } = {}) {
      return state.memories
        .filter((memory) => (!kind || memory.kind === kind) && (!favorite || memory.favorite))
        .map(copy)
        .sort((a, b) => memoryDay(b).localeCompare(memoryDay(a)) || b.createdAt - a.createdAt);
    },
    // 新しい記録。fields はすべて省略可。memoryId を渡したときは、その id で作る（写真だけ残っている記録を作り直すとき）。保存できなければ null
    add(fields = {}) {
      if (state.memories.length >= MEMORIES_MAX) return null;
      const time = now();
      const memoryId = isMemoryId(fields.memoryId) && !find(fields.memoryId) ? fields.memoryId : makeMemoryId(time, random);
      const memory = sanitizeMemory({ ...fields, memoryId, createdAt: time, updatedAt: time });
      if (!memory) return null;
      state.memories.push(memory);
      if (!save()) {
        state.memories = state.memories.filter((item) => item.memoryId !== memoryId);
        return null;
      }
      return copy(memory);
    },
    // 名前・訪問日・曲・メンバー・作品・メモ・お気に入り・種類を直す（渡した項目だけ）
    update(memoryId, changes = {}) {
      const allowed = {};
      ["kind", "name", "visitDate", "songIds", "memberIds", "workTitle", "memo", "favorite"].forEach((key) => {
        if (key in changes) allowed[key] = changes[key];
      });
      return patch(memoryId, allowed);
    },
    setFavorite: (memoryId, favorite) => patch(memoryId, { favorite: favorite === true }),
    // 地図上の位置：本人が決めたときだけ。null で消す
    setLocation(memoryId, location) {
      if (location === null) return patch(memoryId, { location: null });
      const clean = sanitizeLocation({ ...location, setAt: now() });
      return clean ? patch(memoryId, { location: clean }) : null;
    },
    // 公開の聖地に関連付ける（null で外す）。写真のつなぎ直しは呼ぶ側（写真の保存）で行う
    link(memoryId, spotId) {
      if (spotId !== null && !isSpotId(spotId)) return null;
      return patch(memoryId, { linkedSpotId: spotId });
    },
    remove(memoryId) {
      const before = state.memories.length;
      const kept = state.memories;
      state.memories = state.memories.filter((memory) => memory.memoryId !== memoryId);
      if (before === state.memories.length) return false;
      if (!save()) {
        state.memories = kept;
        return false;
      }
      return true;
    },
    // バックアップの復元：今の記録に足すだけ（上書きしない）
    mergeFrom(incoming) {
      const result = mergePersonalStates(state, incoming);
      state = result.state;
      if (result.added > 0) save();
      return { added: result.added, skipped: result.skipped, saved: result.added > 0 ? lastSaveOk : true };
    },
  };
}

// localStorage が使えないときの代わり（起動している間だけ覚える）
function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

// アプリの中で1つだけ使う記録（マイ巡礼と写真の画面が同じ記録を読む・書くため）
let shared = null;
export function getSharedPersonalStore() {
  if (!shared) {
    let storage = null;
    try {
      storage = globalThis.localStorage ?? null;
    } catch {
      storage = null;
    }
    shared = createPersonalStore(storage ?? memoryStorage());
  }
  return shared;
}

// テスト用：共有の記録を差し替える
export function setSharedPersonalStoreForTest(store) {
  shared = store;
}
