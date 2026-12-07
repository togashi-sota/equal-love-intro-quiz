// localStorage への書き込みの「安全な入口」（2026-12-08 v444 data-safety 新設）。
//
// 【困っていたこと】
// 端末の保存の空き（localStorage の上限。ブラウザ・端末で違う。5MB とは決めつけない）が無くなると、
// プレイ履歴・称号・苦手曲・音量などの新しい分が「黙って」保存されなかった（前のデータは壊れない）。
// アプリの約75ファイルが、それぞれ直接 localStorage.setItem を呼び、失敗を try/catch で捨てていたため、
// 利用者に「保存できなかった」と知らせる場所が無かった（v443 photo-tech の残る問題 1）。
//
// 【しくみ】
// 1. installStorageSafety()：Storage.prototype.setItem を1か所で包む。localStorage への書き込みは全部ここを通る。
//    ・成功したときは何もしない（ふだんの保存を遅くしない。数えるだけ）
//    ・空き不足（QuotaExceededError など）で失敗したら、どのデータか（キーの名前から分類）を覚えて、知らせを出す
//    ・失敗は今までどおり呼んだ側へ投げ直す（各ファイルの try/catch・巻き戻し・案内の動きを変えない＝既存のデータを壊さない）
//    ・sessionStorage・ほかの Storage には何もしない
// 2. 知らせ（toast）：画面の上に短く出す。押しても下のボタンを邪魔しない（pointer-events: none。クイズを止めない）。
//    同じ分類は1回の起動で1回だけ。別の分類が続いたときも、前の知らせから 60秒は出さず、次に出すときにまとめる。
//    キャッシュ・表示の印など、失っても困らないキーは知らせない（数えるだけ）。
// 3. safeSetItem()：新しく書くコード用の「投げない」書き込み。戻り値 { ok, quota }。
// 4. withStorageWarningsSuppressed()：呼んだ側が自分で詳しい案内を出す場面（バックアップの復元など）で、知らせを重ねない。
// どこへも送らない。知らせの状態は端末に保存しない（空きが無いときに保存しようとしない）。

const LOCAL_PREFIXES = ["equalLoveIntroQuiz.", "equalLoveSeichi.", "equalLovePhotoStudio.", "equalLoveBackup."];
export const STORAGE_TOAST_INTERVAL_MS = 60 * 1000;
const TOAST_SHOW_MS = 9000;

// 分類：[名前, 知らせるか, 当てはまるか（接頭辞と「player.<id>.」を外した名前で見る）]
export const STORAGE_CATEGORIES = Object.freeze([
  { key: "history", label: "プレイ履歴", notify: true, test: /^(playHistory|unifiedPlayHistory|timeAttackHistory)$/ },
  { key: "achievements", label: "称号", notify: true, test: /^(achievements|titles\.)/ },
  { key: "best", label: "自己ベスト", notify: true, test: /^(highScore\.|normalQuizTimeBest\.|outroQuizTimeBest\.|timeAttackBest|randomPlaybackBest|lyricsQuizBest\.|rankingCandidateBest)/ },
  { key: "weak", label: "苦手曲・チャレンジの記録", notify: true, test: /(WeakSongStats|^weakSongStats|^instantChallengeClears)$/ },
  { key: "favorites", label: "お気に入り・プレイリスト", notify: true, test: /^(favoriteSongs|playlists|pickedSongs|customQuizPresets)$/ },
  { key: "oshi", label: "推しメン", notify: true, test: /^oshiMembers$/ },
  { key: "calendarFavorites", label: "気になる予定（☆）", notify: true, test: /^calendarFavorites\./ },
  { key: "seichi", label: "聖地巡礼の記録", notify: true, test: /^seichi:(v1|personal\.v1|candidates\.v1|compareBoard\.v1|photos\.present\.v1)$/ },
  { key: "settings", label: "設定（音量・表示など）", notify: true, test: /^(sfx|musicVolumePercent|lyricsDisplayMode|liveCallPrefs|karaoke|quizSetupMemory|homeQuickPlaySelection|centersViewMode|revealAudioEnabled|musicTrackSwitchStrategy)/ },
]);
const OTHER = Object.freeze({ key: "other", label: "アプリのデータ", notify: false });

// キーの名前 → 分類
export function classifyStorageKey(fullKey) {
  const key = String(fullKey ?? "");
  let logical = null;
  if (key.startsWith("equalLoveSeichi.")) logical = `seichi:${key.slice("equalLoveSeichi.".length)}`;
  else if (key.startsWith("equalLoveIntroQuiz.")) logical = key.slice("equalLoveIntroQuiz.".length).replace(/^player\.[^.]+\./, "");
  if (logical === null) return OTHER;
  return STORAGE_CATEGORIES.find((category) => category.test.test(logical)) ?? OTHER;
}

// 端末の保存の空きが足りないときの失敗か（ブラウザで名前が違う。js/backupSync.js の isStorageQuotaError と同じ判定）
export function isQuotaError(error) {
  if (!error) return false;
  const name = String(error.name ?? "");
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || error.code === 22 || error.code === 1014;
}

// ---- 失敗の記録（この起動の間だけ。端末には保存しない） ----
const failures = new Map(); // 分類 key → { label, count, lastAt, notify }
let suppressDepth = 0;
let notifiedCategories = new Set();
let pendingLabels = [];
let lastToastAt = -Infinity;
let toastTimer = null;
let flushTimer = null;
let toastElement = null;
let clock = () => Date.now();
let notifier = null; // テストで差し替える（文字を受け取る）
const listeners = new Set();

export function getStorageFailures() {
  return [...failures.entries()].map(([key, value]) => ({ key, ...value }));
}

export function onStorageFailure(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function storageWarningText(labels) {
  const list = [...new Set(labels)].join("・");
  return `この端末の保存の空きが足りず、${list}を保存できませんでした。今までのデータは消えていません。設定の「この端末の保存容量」で、何が大きいか確かめられます。`;
}

export function recordStorageFailure(fullKey, error) {
  if (!isQuotaError(error)) return null;
  const category = classifyStorageKey(fullKey);
  const entry = failures.get(category.key) ?? { label: category.label, count: 0, lastAt: 0, notify: category.notify };
  entry.count += 1;
  entry.lastAt = clock();
  failures.set(category.key, entry);
  listeners.forEach((listener) => {
    try {
      listener(category);
    } catch {
      // 知らせの受け手の失敗で、保存の流れを止めない
    }
  });
  if (category.notify && suppressDepth === 0 && !notifiedCategories.has(category.key)) {
    notifiedCategories.add(category.key);
    pendingLabels.push(category.label);
    scheduleToast();
  }
  return category;
}

function scheduleToast() {
  const wait = lastToastAt + STORAGE_TOAST_INTERVAL_MS - clock();
  if (wait <= 0) {
    flushToast();
    return;
  }
  if (flushTimer === null) flushTimer = setTimeout(flushToast, wait);
}

function flushToast() {
  flushTimer = null;
  if (!pendingLabels.length) return;
  const text = storageWarningText(pendingLabels);
  pendingLabels = [];
  lastToastAt = clock();
  if (notifier) {
    notifier(text);
    return;
  }
  showToast(text);
}

function showToast(text) {
  const doc = globalThis.document;
  if (!doc?.body) return;
  if (!toastElement) {
    toastElement = doc.createElement("div");
    toastElement.className = "storage-warning-toast";
    toastElement.id = "storage-warning-toast";
    toastElement.setAttribute("role", "status");
    toastElement.setAttribute("aria-live", "polite");
    doc.body.appendChild(toastElement);
  }
  toastElement.textContent = text;
  toastElement.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toastElement) toastElement.hidden = true;
  }, TOAST_SHOW_MS);
}

// 呼んだ側が自分で詳しい案内を出す場面では、知らせを重ねない（記録は残す）
export function withStorageWarningsSuppressed(fn) {
  suppressDepth += 1;
  try {
    return fn();
  } finally {
    suppressDepth -= 1;
  }
}

// ---- 新しいコード用の「投げない」書き込み ----
export function safeSetItem(key, value, storage = defaultStorage()) {
  if (!storage) return { ok: false, quota: false };
  try {
    storage.setItem(key, value);
    return { ok: true, quota: false };
  } catch (error) {
    // installStorageSafety 済みなら、包んだ setItem の中で記録済み。まだなら、ここで記録する
    if (!installedOn(storage)) recordStorageFailure(key, error);
    return { ok: false, quota: isQuotaError(error) };
  }
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// ---- 1か所で包む ----
const WRAPPED = Symbol.for("equalLove.storageSafety.wrapped");
let installedTarget = null;

function installedOn(storage) {
  return Boolean(installedTarget) && storage === installedTarget && Boolean(Object.getPrototypeOf(storage)?.setItem?.[WRAPPED]);
}

// proto：包む setItem を持つもの（既定は Storage.prototype）。target：記録する Storage（既定は localStorage。sessionStorage は数えない）
export function installStorageSafety({ proto = globalThis.Storage?.prototype, target = defaultStorage() } = {}) {
  if (!proto || typeof proto.setItem !== "function" || !target) return false;
  installedTarget = target;
  if (proto.setItem[WRAPPED]) return true; // 2回目は何もしない
  const original = proto.setItem;
  const wrapped = function setItem(key, value) {
    try {
      return original.call(this, key, value);
    } catch (error) {
      if (this === installedTarget) recordStorageFailure(key, error);
      throw error; // 呼んだ側の動き（try/catch・巻き戻し・案内）は今までどおり
    }
  };
  wrapped[WRAPPED] = original;
  proto.setItem = wrapped;
  return true;
}

// テスト用：元に戻す・記録を消す・時計と知らせの受け手を差し替える
export function uninstallStorageSafetyForTest(proto = globalThis.Storage?.prototype) {
  if (proto?.setItem?.[WRAPPED]) proto.setItem = proto.setItem[WRAPPED];
  installedTarget = null;
}

export function resetStorageSafetyForTest({ now = null, notify = null } = {}) {
  failures.clear();
  notifiedCategories = new Set();
  pendingLabels = [];
  lastToastAt = -Infinity;
  suppressDepth = 0;
  clearTimeout(toastTimer);
  clearTimeout(flushTimer);
  flushTimer = null;
  clock = now ?? (() => Date.now());
  notifier = notify;
}

// テスト用：待たせている知らせを今出す
export function flushStorageToastForTest() {
  clearTimeout(flushTimer);
  flushToast();
}

// ---- どのキーが大きいか（設定の「この端末の保存容量」で使う。読むだけ） ----
// 戻り値：{ totalChars, keys: [{ key, chars, category }] }（大きい順）。文字数（UTF-16 の数）で数える＝ブラウザの数え方に近い
export function measureLocalStorage(storage = defaultStorage(), { top = 8 } = {}) {
  const keys = [];
  let totalChars = 0;
  if (!storage) return { totalChars, keys };
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key === null) continue;
      const chars = key.length + (storage.getItem(key)?.length ?? 0);
      totalChars += chars;
      keys.push({ key, chars, category: classifyStorageKey(key).label });
    }
  } catch {
    // 読めないブラウザでは数えない
  }
  keys.sort((a, b) => b.chars - a.chars);
  return { totalChars, keys: keys.slice(0, top) };
}

export function isAppStorageKey(key) {
  return LOCAL_PREFIXES.some((prefix) => String(key).startsWith(prefix));
}
